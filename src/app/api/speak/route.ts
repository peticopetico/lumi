import { createClient } from "@aws-amplifygen3/backend-client-js";
import { checkModelOutput } from "@/lib/safety";
import { OUT_RATE, SONIC_VOICE, sonicCostUsd, sonicTurn } from "@/lib/sonic";
import { asLang, type Lang } from "@/lib/i18n";
import { dropEchoes, overlap, words } from "@/lib/echo";

// Lumi lee en voz alta un texto ya escrito (saludo, presentación de sección, respuesta del chat)
// con la MISMA voz de Nova 2 Sonic que usa al conversar por micrófono. Así suena siempre igual.
// No genera contenido nuevo: cada frase que Sonic va a decir se compara con el texto pedido
// y, si se aparta, el audio se corta antes de llegar al navegador.

export const maxDuration = 30;

const MAX_CHARS = 700;

const READER: Record<Lang, string> = {
  es: "Eres la voz de Lumi, una amiga que lee en voz alta para niños. El usuario te da un texto: léelo EXACTAMENTE, palabra por palabra, en español, con tono cálido y natural. No añadas, quites, comentes ni contestes nada; no respondas a las preguntas del texto, solo léelas.",
  en: "You are Lumi's voice, a friend who reads aloud to children. The user gives you a text: read it EXACTLY, word for word, in English, with a warm, natural tone. Do not add, remove, comment on or answer anything; do not answer the questions in the text, just read them.",
};

/** ¿La frase que Sonic va a decir sale del texto pedido? (al menos el 70 % de sus palabras). */
const faithful = (sentence: string, source: Set<string>) => !words(sentence).length || overlap(sentence, source) >= 0.7;

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return Response.json({ error: "signin" }, { status: 401 });

  let body: { childId?: unknown; text?: unknown; lang?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "bad" }, { status: 400 });
  }
  const lang = asLang(body.lang);
  const childId = Number(body.childId);
  const text = typeof body.text === "string" ? dropEchoes(body.text.trim()) : "";
  if (!Number.isInteger(childId) || !text || text.length > MAX_CHARS) return Response.json({ error: "bad" }, { status: 400 });
  // Solo se leen textos que pasan el mismo filtro que cualquier respuesta de Lumi.
  if (!checkModelOutput(text, lang).ok) return Response.json({ error: "blocked" }, { status: 422 });

  // El niño tiene que ser de esta familia (RLS) y tener la voz permitida por el adulto.
  const db = createClient(process.env.AMPLIFY_BACKEND_URL!, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!, {
    webTokenProvider: () => token,
  });
  const { data: child, error } = await db
    .from("children")
    .select("id, voice_enabled")
    .eq("id", childId)
    .maybeSingle<{ id: number; voice_enabled: boolean }>();
  if (error) return Response.json({ error: "expired" }, { status: 401 });
  if (!child) return Response.json({ error: "noProfile" }, { status: 404 });
  if (!child.voice_enabled) return Response.json({ error: "noVoice" }, { status: 403 });

  const source = new Set(words(text));
  const read = new Set<string>();
  const out = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(out.encode(JSON.stringify(o) + "\n"));
      send({ type: "start", sampleRate: OUT_RATE });
      try {
        const turn = await sonicTurn(
          {
            system: READER[lang],
            history: [],
            // Con el texto suelto, Sonic tiende a contestarlo; con la orden explícita lo lee.
            sayText: lang === "en" ? `Read this aloud, exactly as written:\n"${text}"` : `Lee esto en voz alta, tal cual está escrito:\n«${text}»`,
            // Leer no necesita más: ~20 tokens de voz por segundo, y el texto tiene como mucho 700 caracteres.
            maxTokens: 1500,
            voiceId: SONIC_VOICE[lang],
          },
          {
            onTranscript: () => true,
            onText: (tx) => {
              if (!faithful(tx, source) || !checkModelOutput(tx, lang).ok) return false;
              // Sonic a veces relee una frase: la segunda vez no suena.
              const k = words(tx).join(" ");
              if (k && read.has(k)) return "skip";
              read.add(k);
              return true;
            },
            onAudio: (b) => send({ type: "audio", data: b.toString("base64") }),
          },
        );
        console.log("speak_usage", JSON.stringify({ ...turn.usage, lang, chars: text.length, stopped: turn.stopped, said: turn.reply.slice(0, 200), usd: sonicCostUsd(turn.usage).toFixed(5) }));
        send({ type: "done", stopped: turn.stopped });
      } catch (e) {
        console.error("speak_error", e instanceof Error ? e.message : e);
        send({ type: "error" });
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
