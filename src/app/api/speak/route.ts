/**
 * POST /api/speak: Lumi lee en voz alta un texto ya escrito (saludo, presentación de sección,
 * respuesta del chat) con la MISMA voz de Nova 2 Sonic que usa al conversar por micrófono.
 * POST /api/speak: Lumi reads an already written text aloud (greeting, section intro, chat reply)
 * with the SAME Nova 2 Sonic voice she uses in microphone conversations.
 *
 * No genera contenido nuevo: cada frase que Sonic va a decir se compara con el texto pedido y,
 * si se aparta, el audio se corta antes de llegar al navegador.
 * It creates no new content: each sentence Sonic is about to say is compared with the requested
 * text and, if it strays, the audio is cut before it reaches the browser.
 *
 * Eventos / Events: start · audio · done · error
 */
import { READER_PROMPT, readAloudRequest } from "@/lib/ai";
import { checkModelOutput } from "@/lib/safety";
import { dropEchoes, overlap, words } from "@/lib/text";
import { json, ndjson } from "@/lib/server/http";
import { openChildRequest } from "@/lib/server/child";
import { OUT_RATE, SONIC_VOICE, sonicCostUsd, sonicTurn, type SentenceVerdict } from "@/lib/server/sonic";

export const maxDuration = 30;

const MAX_CHARS = 700;
/** ES: Parte mínima de cada frase que debe salir del texto pedido. / EN: Minimum share of each sentence that must come from the requested text. */
const FIDELITY = 0.7;
/** ES: Leer 700 caracteres cabe de sobra (~20 tokens de voz por segundo). / EN: Reading 700 characters fits easily (~20 speech tokens per second). */
const MAX_TOKENS = 1500;

export async function POST(request: Request) {
  const req = await openChildRequest(request, { section: false, voice: true });
  if (req instanceof Response) return req;
  const { lang, t } = req;

  const text = typeof req.body.text === "string" ? dropEchoes(req.body.text.trim()) : "";
  if (!text || text.length > MAX_CHARS) return json({ error: t.bad }, 400);
  // Solo se lee lo que pasaría el filtro de cualquier respuesta. / Only text that would pass any reply's filter is read.
  if (!checkModelOutput(text, lang).ok) return json({ error: t.bad }, 422);

  const source = new Set(words(text));
  const read = new Set<string>();

  /** ES: Una frase suena si sale del texto, es segura y no se ha leído ya. / EN: A sentence plays if it comes from the text, is safe and hasn't been read already. */
  const onText = (tx: string): SentenceVerdict => {
    const w = words(tx);
    if (w.length && overlap(tx, source) < FIDELITY) return false;
    if (!checkModelOutput(tx, lang).ok) return false;
    const key = w.join(" ");
    if (key && read.has(key)) return "skip";
    read.add(key);
    return true;
  };

  return ndjson(async (send) => {
    send({ type: "start", sampleRate: OUT_RATE });
    try {
      const turn = await sonicTurn(
        {
          system: READER_PROMPT[lang],
          history: [],
          sayText: readAloudRequest(text, lang),
          maxTokens: MAX_TOKENS,
          voiceId: SONIC_VOICE[lang],
        },
        { onTranscript: () => true, onText, onAudio: (b) => send({ type: "audio", data: b.toString("base64") }) },
      );
      console.log(
        "speak_usage",
        JSON.stringify({ ...turn.usage, lang, chars: text.length, stopped: turn.stopped, usd: sonicCostUsd(turn.usage).toFixed(5) }),
      );
      send({ type: "done", stopped: turn.stopped });
    } catch (e) {
      console.error("speak_error", e instanceof Error ? e.message : e);
      send({ type: "error" });
    }
  });
}
