import { createClient } from "@aws-amplifygen3/backend-client-js";
import { systemPrompt } from "@/lib/ai";
import { checkChildInput, checkModelOutput } from "@/lib/safety";
import { OUT_RATE, sonicCostUsd, sonicTurn, type HistoryItem } from "@/lib/sonic";
import type { Child, SectionKey } from "@/lib/backend";

// Conversación por voz con Amazon Nova 2 Sonic (eu-north-1).
// Mismas reglas que /api/chat + permiso parental de voz + revisión antes de reproducir.

export const maxDuration = 60;

const SECTION_KEYS: SectionKey[] = ["L", "U", "M", "I", "P", "E", "J"];
const MAX_SECONDS = 15;
const MAX_BYTES = 16000 * 2 * MAX_SECONDS; // PCM 16 kHz, 16 bits

// Tokens de salida máximos por turno (texto + voz) según la edad.
const MAX_TOKENS: Record<Child["age_band"], number> = { "6-9": 700, "10-13": 1000, "14-17": 1200 };

const VOICE_STYLE =
  "\nEstás hablando EN VOZ ALTA: responde en 2 a 4 frases cortas y naturales, sin emojis, sin listas, sin símbolos ni enlaces. Habla en español con tono cálido.";

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Inicia sesión de nuevo." }, 401);

  let body: { childId?: unknown; section?: unknown; audio?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Petición no válida." }, 400);
  }
  const childId = Number(body.childId);
  const section = body.section as SectionKey;
  if (!Number.isInteger(childId) || !SECTION_KEYS.includes(section) || typeof body.audio !== "string") {
    return json({ error: "Petición no válida." }, 400);
  }
  const pcm = Buffer.from(body.audio, "base64");
  if (pcm.length < 16000 * 2 * 0.3) return json({ error: "No te he oído. Mantén pulsado el botón mientras hablas." }, 400);
  if (pcm.length > MAX_BYTES + 32000) return json({ error: `Habla como mucho ${MAX_SECONDS} segundos seguidos.` }, 400);

  const db = createClient(process.env.AMPLIFY_BACKEND_URL!, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!, {
    webTokenProvider: () => token,
  });

  const { data: child, error: childError } = await db
    .from("children")
    .select("id, nickname, age_band, sections, daily_message_limit, voice_enabled")
    .eq("id", childId)
    .maybeSingle<Child>();
  if (childError) return json({ error: "Tu sesión ha caducado. Vuelve a entrar." }, 401);
  if (!child) return json({ error: "Perfil no encontrado." }, 404);
  if (!child.voice_enabled) return json({ error: "La voz no está activada. Tus padres pueden activarla en su panel." }, 403);
  if (!child.sections.includes(section)) return json({ error: "Esta sección no está activada por tus padres." }, 403);

  // Límite diario: cada turno de voz cuenta como un mensaje.
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const { count } = await db
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("child_id", childId)
    .eq("role", "child")
    .gte("created_at", today.toISOString());
  if ((count ?? 0) >= child.daily_message_limit) {
    return json({
      reply: "¡Hoy ya hemos hablado un montón! Descansa y mañana seguimos. Tus padres pueden cambiar este límite.",
      blocked: true,
      limitReached: true,
    });
  }

  const { data: rows } = await db
    .from("messages")
    .select("role, content")
    .eq("child_id", childId)
    .eq("section", section)
    .eq("blocked", false)
    .gte("created_at", today.toISOString())
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(8);
  const history: HistoryItem[] = ((rows ?? []) as { role: string; content: string }[])
    .reverse()
    .map((m) => ({ role: m.role === "child" ? "USER" : "ASSISTANT", text: m.content.slice(0, 1000) }));
  // Sonic exige que el historial empiece por el usuario.
  while (history.length && history[0].role !== "USER") history.shift();

  // Respuesta en streaming (una línea JSON por evento): la primera frase suena en ~2 s.
  // Cada frase de Lumi pasa el filtro ANTES de que su audio salga hacia el navegador.
  const system = systemPrompt(child.age_band, section, child.nickname) + VOICE_STYLE;
  const out = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(out.encode(JSON.stringify(o) + "\n"));
      let blockedReply: string | null = null;
      let childBlocked = false;
      send({ type: "start", sampleRate: OUT_RATE });
      try {
        const turn = await sonicTurn(
          { system, history, pcm16k: pcm, maxTokens: MAX_TOKENS[child.age_band] },
          {
            onTranscript: (t) => {
              send({ type: "transcript", text: t });
              const v = checkChildInput(t);
              if (!v.ok) {
                blockedReply = v.reply;
                childBlocked = true;
              }
              return v.ok;
            },
            onText: (t) => {
              const v = checkModelOutput(t);
              if (!v.ok) blockedReply = v.reply;
              else send({ type: "text", text: t });
              return v.ok;
            },
            onAudio: (b) => send({ type: "audio", data: b.toString("base64") }),
          },
        );
        console.log("voice_usage", JSON.stringify({ ...turn.usage, usd: sonicCostUsd(turn.usage).toFixed(5) }));

        if (!turn.transcript) {
          send({ type: "done", reply: "No te he entendido bien. ¿Me lo repites un poco más alto?", blocked: false });
        } else {
          const finalReply = blockedReply ?? (turn.reply || "Mmm, déjame pensarlo otra vez. ¿Me lo repites?");
          const { error: saveError } = await db.from("messages").insert([
            { child_id: childId, section, role: "child", content: turn.transcript.slice(0, 4000), blocked: childBlocked, via: "voice" },
            { child_id: childId, section, role: "lumi", content: finalReply.slice(0, 4000), blocked: !!blockedReply, via: "voice" },
          ]);
          if (saveError) console.error("save_error", saveError.code, saveError.message);
          send({ type: "done", reply: finalReply, blocked: !!blockedReply });
        }
      } catch (e) {
        console.error("sonic_error", e instanceof Error ? e.message : e);
        send({ type: "error", error: "Lumi no puede hablar ahora mismo. Prueba a escribirle." });
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
