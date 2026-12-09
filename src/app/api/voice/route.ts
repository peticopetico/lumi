import { createClient } from "@aws-amplifygen3/backend-client-js";
import { systemPrompt } from "@/lib/ai";
import { checkChildInput, checkModelOutput } from "@/lib/safety";
import { OUT_RATE, SONIC_VOICE, sonicCostUsd, sonicTurn, type HistoryItem } from "@/lib/sonic";
import type { Child, SectionKey } from "@/lib/backend";
import { asLang, type Lang } from "@/lib/i18n";
import { dropEchoes, overlap, words } from "@/lib/echo";

// Conversación por voz con Amazon Nova 2 Sonic (eu-north-1).
// Mismas reglas que /api/chat + permiso parental de voz + revisión antes de reproducir.

export const maxDuration = 60;

const SECTION_KEYS: SectionKey[] = ["L", "U", "M", "I", "P", "E", "J"];
const MAX_SECONDS = 15;
const MAX_BYTES = 16000 * 2 * MAX_SECONDS; // PCM 16 kHz, 16 bits

// Tokens de salida máximos por turno (texto + voz) según la edad.
const MAX_TOKENS: Record<Child["age_band"], number> = { "6-9": 700, "10-13": 1000, "14-17": 1200 };

const VOICE_STYLE: Record<Lang, string> = {
  es: "\nEstás hablando EN VOZ ALTA: responde en 2 a 4 frases cortas y naturales, sin emojis, sin listas, sin símbolos ni enlaces. Habla en español con tono cálido. Lo que dice el menor te llega transcrito y a veces se oye mal: si su respuesta está vacía, es solo ruido o no tiene sentido, no la evalúes ni la felicites; di que no le has oído bien y pídele que lo repita.",
  en: "\nYou are speaking OUT LOUD: reply in 2 to 4 short, natural sentences, with no emojis, lists, symbols or links. Speak in English with a warm tone. What the child says reaches you as a transcript and is sometimes misheard: if their answer is empty, just noise or makes no sense, do not assess or praise it; say you didn't hear them properly and ask them to repeat it.",
};

// Idiomas por voz: el niño escucha y repite, así que cada turno es corto y acaba en una sola pregunta.
const VOICE_LANGUAGES: Record<Lang, string> = {
  es: "\nEn IDIOMAS por voz: sin paréntesis. Di la palabra o frase nueva despacio y con claridad, después di una vez qué significa en español, y termina con UNA sola pregunta corta (por ejemplo, que la repita o que conteste algo). Después calla y espera. No enseñes más de una cosa por turno.",
  en: "\nIn LANGUAGES by voice: no brackets. Say the new word or phrase slowly and clearly, then say once what it means in English, and end with ONE short question (for example, asking them to repeat it or answer something). Then stop and wait. Never teach more than one thing per turn.",
};

const MSG: Record<Lang, Record<string, string>> = {
  es: {
    signin: "Inicia sesión de nuevo.",
    bad: "Petición no válida.",
    unheard: "No te he oído. Mantén pulsado el botón mientras hablas.",
    tooLong: `Habla como mucho ${MAX_SECONDS} segundos seguidos.`,
    expired: "Tu sesión ha caducado. Vuelve a entrar.",
    noProfile: "Perfil no encontrado.",
    noVoice: "La voz no está activada. Tus padres pueden activarla en su panel.",
    noSection: "Esta sección no está activada por tus padres.",
    limit: "¡Hoy ya hemos hablado un montón! Descansa y mañana seguimos. Tus padres pueden cambiar este límite.",
    notUnderstood: "No te he entendido bien. ¿Me lo repites un poco más alto?",
    retry: "Mmm, déjame pensarlo otra vez. ¿Me lo repites?",
    cannot: "Lumi no puede hablar ahora mismo. Prueba a escribirle.",
  },
  en: {
    signin: "Please sign in again.",
    bad: "Invalid request.",
    unheard: "I couldn't hear you. Keep the button pressed while you talk.",
    tooLong: `Talk for ${MAX_SECONDS} seconds at most in one go.`,
    expired: "Your session has expired. Please sign in again.",
    noProfile: "Profile not found.",
    noVoice: "Voice isn't turned on. Your parents can turn it on in their dashboard.",
    noSection: "Your parents haven't turned this section on.",
    limit: "We've talked loads today! Have a rest and we'll carry on tomorrow. Your parents can change this limit.",
    notUnderstood: "I didn't quite catch that. Could you say it again a bit louder?",
    retry: "Hmm, let me think again. Could you repeat that?",
    cannot: "Lumi can't talk right now. Try writing to her instead.",
  },
};

/**
 * Milisegundos con voz de verdad en la grabación (PCM 16 bits, 16 kHz), en tramos de 20 ms.
 * Un tramo cuenta si su energía supera la de un silencio o un ruido de fondo normal.
 */
function voicedMs(pcm: Buffer): number {
  const FRAME = 320; // 20 ms
  const samples = Math.floor(pcm.length / 2);
  let voiced = 0;
  for (let start = 0; start + FRAME <= samples; start += FRAME) {
    let sum = 0;
    for (let i = start; i < start + FRAME; i++) {
      const s = pcm.readInt16LE(i * 2);
      sum += s * s;
    }
    if (Math.sqrt(sum / FRAME) > 500) voiced++;
  }
  return voiced * 20;
}

/** Transcripción que no es una respuesta real: vacía, solo muletillas («mmm», «eh») o sin letras. */
function emptyTranscript(t: string): boolean {
  const words = t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    .filter((w) => !/^(m+|e+h*|a+h*|u+h*m*|h+m+|o+h*|e+m+)$/.test(w));
  return words.length === 0;
}

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: MSG.es.signin }, 401);

  let body: { childId?: unknown; section?: unknown; audio?: unknown; lang?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: MSG.es.bad }, 400);
  }
  const lang = asLang(body.lang);
  const t = MSG[lang];
  const childId = Number(body.childId);
  const section = body.section as SectionKey;
  if (!Number.isInteger(childId) || !SECTION_KEYS.includes(section) || typeof body.audio !== "string") {
    return json({ error: t.bad }, 400);
  }
  const pcm = Buffer.from(body.audio, "base64");
  if (pcm.length < 16000 * 2 * 0.3) return json({ error: t.unheard }, 400);
  if (pcm.length > MAX_BYTES + 32000) return json({ error: t.tooLong }, 400);
  // Sin voz real (silencio o ruido): no se llama al modelo, que si no «oye» una respuesta y la felicita.
  if (voicedMs(pcm) < 250) return json({ reply: t.notUnderstood, silent: true }, 422);

  const db = createClient(process.env.AMPLIFY_BACKEND_URL!, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!, {
    webTokenProvider: () => token,
  });

  const { data: child, error: childError } = await db
    .from("children")
    .select("id, nickname, age_band, sections, daily_message_limit, voice_enabled")
    .eq("id", childId)
    .maybeSingle<Child>();
  if (childError) return json({ error: t.expired }, 401);
  if (!child) return json({ error: t.noProfile }, 404);
  if (!child.voice_enabled) return json({ error: t.noVoice }, 403);
  if (!child.sections.includes(section)) return json({ error: t.noSection }, 403);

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
    return json({ reply: t.limit, blocked: true, limitReached: true });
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
    // Sin ecos: si el modelo ve sus repeticiones antiguas, las imita.
    .map((m) => ({ role: m.role === "child" ? "USER" : "ASSISTANT", text: (m.role === "child" ? m.content : dropEchoes(m.content)).slice(0, 1000) }));
  // Sonic exige que el historial empiece por el usuario.
  while (history.length && history[0].role !== "USER") history.shift();

  // Respuesta en streaming (una línea JSON por evento): la primera frase suena en ~2 s.
  // Cada frase de Lumi pasa el filtro ANTES de que su audio salga hacia el navegador.
  // Igual que en el chat escrito: recordarle qué preguntó, para que juzgue la respuesta con honestidad.
  const lastLumi = [...history].reverse().find((m) => m.role === "ASSISTANT")?.text ?? "";
  const lastQ = lastLumi.match(/[^.!?…\n]*\?[^\n]*/g)?.pop()?.trim().slice(0, 300);
  const check = lastQ
    ? lang === "en"
      ? `\nYour last question was: "${lastQ}". Compare what the child says with what you asked; praise only if it is really correct.`
      : `\nTu última pregunta fue: «${lastQ}». Compara lo que diga el niño con lo que pediste; felicita solo si es correcto de verdad.`
    : "";
  const system =
    systemPrompt(child.age_band, section, child.nickname, false, lang) +
    VOICE_STYLE[lang] +
    (section === "P" ? VOICE_LANGUAGES[lang] : "") +
    check;
  const out = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(out.encode(JSON.stringify(o) + "\n"));
      let blockedReply: string | null = null;
      let childBlocked = false;
      let heardNothing = false;
      // Idiomas: tras la primera frase que pregunta, Lumi calla y espera la respuesta del niño.
      let asked = false;
      const said = new Set<string>();
      send({ type: "start", sampleRate: OUT_RATE });
      try {
        const turn = await sonicTurn(
          { system, history, pcm16k: pcm, maxTokens: MAX_TOKENS[child.age_band], voiceId: SONIC_VOICE[lang] },
          {
            onTranscript: (tx) => {
              send({ type: "transcript", text: tx });
              // Nada que responder: se corta antes de que Lumi diga nada.
              if (emptyTranscript(tx)) {
                heardNothing = true;
                return false;
              }
              const v = checkChildInput(tx, lang);
              if (!v.ok) {
                blockedReply = v.reply;
                childBlocked = true;
              }
              return v.ok;
            },
            onText: (tx) => {
              if (section === "P" && asked) return false; // corta el turno sin marcarlo como bloqueado
              // Lo que ya ha dicho en este turno no se repite en voz alta.
              if (words(tx).length >= 3 && overlap(tx, said) >= 0.8) return "skip";
              words(tx).forEach((w) => said.add(w));
              const v = checkModelOutput(tx, lang);
              if (!v.ok) blockedReply = v.reply;
              else send({ type: "text", text: tx });
              if (v.ok && tx.includes("?")) asked = true;
              return v.ok;
            },
            onAudio: (b) => send({ type: "audio", data: b.toString("base64") }),
          },
        );
        console.log("voice_usage", JSON.stringify({ ...turn.usage, lang, usd: sonicCostUsd(turn.usage).toFixed(5) }));

        if (!turn.transcript || heardNothing || emptyTranscript(turn.transcript)) {
          send({ type: "done", reply: t.notUnderstood, blocked: false });
        } else {
          const finalReply = blockedReply ?? (turn.reply || t.retry);
          const { error: saveError } = await db.from("messages").insert([
            { child_id: childId, section, role: "child", content: turn.transcript.slice(0, 4000), blocked: childBlocked, via: "voice" },
            { child_id: childId, section, role: "lumi", content: finalReply.slice(0, 4000), blocked: !!blockedReply, via: "voice" },
          ]);
          if (saveError) console.error("save_error", saveError.code, saveError.message);
          send({ type: "done", reply: finalReply, blocked: !!blockedReply });
        }
      } catch (e) {
        console.error("sonic_error", e instanceof Error ? e.message : e);
        send({ type: "error", error: t.cannot });
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
