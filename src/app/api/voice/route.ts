/**
 * POST /api/voice: un turno de conversación por voz con Lumi (Amazon Nova 2 Sonic en eu-north-1).
 * POST /api/voice: one spoken conversation turn with Lumi (Amazon Nova 2 Sonic in eu-north-1).
 *
 * Mismas reglas que /api/chat, más el permiso parental de voz. La respuesta llega en streaming
 * (NDJSON) y cada frase de Lumi pasa el filtro ANTES de que su audio salga hacia el navegador.
 * Same rules as /api/chat, plus parental voice permission. The reply is streamed (NDJSON) and each
 * of Lumi's sentences passes the filter BEFORE its audio is sent to the browser.
 *
 * Eventos / Events: start · transcript · text · audio · done · error
 */
import { voiceSystemPrompt } from "@/lib/ai";
import { AGE_BANDS } from "@/lib/sections";
import { checkChildInput, checkModelOutput } from "@/lib/safety";
import { isEmptyTranscript, overlap, tidySpoken, words } from "@/lib/text";
import { json, ndjson } from "@/lib/server/http";
import { lastLumiMessage, openChildRequest, reachedDailyLimit, recentTurns, saveTurn } from "@/lib/server/child";
import { MAX_SECONDS, pcmBytes, voicedMs } from "@/lib/server/audio";
import { OUT_RATE, SONIC_VOICE, sonicCostUsd, sonicTurn, type SentenceVerdict } from "@/lib/server/sonic";

export const maxDuration = 60;

/** ES: Mensajes de contexto que oye el modelo. / EN: Context messages the model hears. */
const HISTORY = 8;
/** ES: Grabación mínima y voz real mínima. / EN: Minimum recording and minimum real voice. */
const MIN_SECONDS = 0.3;
const MIN_VOICED_MS = 250;

export async function POST(request: Request) {
  const req = await openChildRequest(request, { section: true, voice: true });
  if (req instanceof Response) return req;
  const { child, section, lang, t } = req;

  if (typeof req.body.audio !== "string") return json({ error: t.bad }, 400);
  const pcm = Buffer.from(req.body.audio, "base64");
  if (pcm.length < pcmBytes(MIN_SECONDS)) return json({ error: t.unheard }, 400);
  if (pcm.length > pcmBytes(MAX_SECONDS + 1)) return json({ error: t.tooLong }, 400);
  // Sin voz real no se llama al modelo: si no, «oye» una respuesta y la felicita.
  // No real voice, no model call: otherwise it "hears" an answer and praises it.
  if (voicedMs(pcm) < MIN_VOICED_MS) return json({ reply: t.notUnderstood, silent: true }, 422);

  const limited = await reachedDailyLimit(req);
  const turns = limited ? [] : await recentTurns(req, HISTORY);

  return ndjson(async (send) => {
    send({ type: "start", sampleRate: OUT_RATE });
    if (limited) return send({ type: "done", reply: t.limit, blocked: true });

    // Lo que pasa durante el turno. / What happens during the turn.
    let blockedReply: string | null = null;
    let childBlocked = false;
    let heardNothing = false;
    let asked = false; // Idiomas: tras la primera pregunta, Lumi calla. / Languages: after the first question, Lumi stops.
    const said = new Set<string>(); // palabras ya dichas en el turno / words already said this turn

    /** ES: Revisa la transcripción del niño. / EN: Checks the child's transcript. */
    const onTranscript = (tx: string) => {
      send({ type: "transcript", text: tx });
      if (isEmptyTranscript(tx)) {
        heardNothing = true;
        return false;
      }
      const v = checkChildInput(tx, lang);
      if (!v.ok) {
        blockedReply = v.reply;
        childBlocked = true;
      }
      return v.ok;
    };

    /** ES: Decide si una frase de Lumi puede sonar. / EN: Decides whether one of Lumi's sentences may play. */
    const onText = (tx: string): SentenceVerdict => {
      if (section === "P" && asked) return false;
      if (words(tx).length >= 3 && overlap(tx, said) >= 0.8) return "skip"; // repetida / repeated
      words(tx).forEach((w) => said.add(w));
      const v = checkModelOutput(tx, lang);
      if (!v.ok) {
        blockedReply = v.reply;
        return false;
      }
      send({ type: "text", text: tidySpoken(tx, lang) });
      if (tx.includes("?")) asked = true;
      return true;
    };

    try {
      const turn = await sonicTurn(
        {
          system: voiceSystemPrompt(child.age_band, section, child.nickname, lang, lastLumiMessage(turns)),
          history: turns.map((m) => ({ role: m.role === "child" ? "USER" : "ASSISTANT", text: m.content })),
          pcm16k: pcm,
          maxTokens: AGE_BANDS[child.age_band].voiceMaxTokens,
          voiceId: SONIC_VOICE[lang],
        },
        { onTranscript, onText, onAudio: (b) => send({ type: "audio", data: b.toString("base64") }) },
      );
      console.log("voice_usage", JSON.stringify({ ...turn.usage, lang, usd: sonicCostUsd(turn.usage).toFixed(5) }));

      if (!turn.transcript || heardNothing || isEmptyTranscript(turn.transcript)) {
        return send({ type: "done", reply: t.notUnderstood, blocked: false });
      }
      const finalReply = blockedReply ?? (turn.reply ? tidySpoken(turn.reply, lang) : t.retry);
      await saveTurn(req, { child: turn.transcript, lumi: finalReply, childBlocked, lumiBlocked: !!blockedReply, via: "voice" });
      send({ type: "done", reply: finalReply, blocked: !!blockedReply });
    } catch (e) {
      console.error("sonic_error", e instanceof Error ? e.message : e);
      send({ type: "error", error: t.cannot });
    }
  });
}
