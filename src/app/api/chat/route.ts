/**
 * POST /api/chat: un turno de conversación escrita con Lumi (Amazon Nova Lite en eu-north-1).
 * POST /api/chat: one written conversation turn with Lumi (Amazon Nova Lite in eu-north-1).
 *
 * Pasos / Steps: comprobar la petición → límite diario → filtro de entrada → modelo →
 * pulido de la respuesta → filtro de salida → guardar → responder.
 * check request → daily limit → input filter → model → polish reply → output filter → save → reply.
 */
import { generateText, type ModelMessage } from "ai";
import { honestyNote, LENGTH_NUDGE, model, systemPrompt } from "@/lib/ai";
import { AGE_BANDS } from "@/lib/sections";
import { checkChildInput, checkModelOutput, isSafeOption } from "@/lib/safety";
import { splitOptions } from "@/lib/options";
import { polishReply } from "@/lib/replies";
import { json } from "@/lib/server/http";
import {
  lastLumiMessage,
  openChildRequest,
  quizQuestionsToday,
  reachedDailyLimit,
  recentTurns,
  saveTurn,
} from "@/lib/server/child";

const MAX_CHARS = 500;
/** ES: Mensajes de contexto que ve el modelo. / EN: Context messages the model sees. */
const HISTORY = 10;
/** ES: Tokens extra para la línea de respuestas tocables. / EN: Extra tokens for the tappable answers line. */
const OPTIONS_TOKENS = 40;

export async function POST(request: Request) {
  const req = await openChildRequest(request, { section: true, voice: false });
  if (req instanceof Response) return req;
  const { child, section, lang, t } = req;

  const text = typeof req.body.text === "string" ? req.body.text.trim() : "";
  if (!text) return json({ error: t.bad }, 400);
  if (text.length > MAX_CHARS) return json({ error: t.long }, 400);
  if (await reachedDailyLimit(req)) return json({ reply: t.limit, blocked: true, limitReached: true });

  // Filtro de entrada: lo bloqueado se guarda (los padres lo ven) y no llega al modelo.
  // Input filter: blocked text is saved (parents see it) and never reaches the model.
  const input = checkChildInput(text, lang);
  if (!input.ok) {
    await saveTurn(req, { child: text, lumi: input.reply, childBlocked: true, lumiBlocked: true, via: "text" });
    return json({ reply: input.reply, blocked: true });
  }

  const turns = await recentTurns(req, HISTORY);
  const messages: ModelMessage[] = [
    ...turns.map((m): ModelMessage => ({ role: m.role === "child" ? "user" : "assistant", content: m.content })),
    {
      role: "user",
      content: `${text}\n\n${honestyNote(lastLumiMessage(turns), text, lang)}\n${LENGTH_NUDGE[lang][child.age_band]}`,
    },
  ];

  // Sin streaming: la respuesta se revisa entera antes de mostrarla. / No streaming: the reply is checked whole before showing it.
  let reply: string;
  let options: string[];
  try {
    const result = await generateText({
      model,
      instructions: systemPrompt(child.age_band, section, child.nickname, true, lang),
      messages,
      temperature: 0.7,
      maxOutputTokens: AGE_BANDS[child.age_band].maxOutputTokens + OPTIONS_TOKENS,
    });
    console.log("chat_usage", JSON.stringify(result.usage));
    const split = splitOptions(result.text);
    options = split.options;
    reply = polishReply(split.text, {
      section,
      band: child.age_band,
      truncated: result.finishReason === "length",
      questionNumber: section === "E" ? (await quizQuestionsToday(req)) + 1 : undefined,
    });
  } catch (e) {
    const err = e as { message?: string; statusCode?: number; responseBody?: string };
    console.error("bedrock_error", err?.message, err?.statusCode ?? "", String(err?.responseBody ?? "").slice(0, 400));
    return json({ error: t.resting }, 502);
  }

  const output = checkModelOutput(reply, lang);
  const finalReply = output.ok ? reply : output.reply;
  await saveTurn(req, { child: text, lumi: finalReply, childBlocked: false, lumiBlocked: !output.ok, via: "text" });

  // Respuestas tocables: mismos filtros que cualquier texto; si la respuesta se bloqueó, no hay.
  // Tappable answers: same filters as any text; none if the reply was blocked.
  const safeOptions = output.ok ? options.filter((o) => isSafeOption(o, lang)) : [];
  return json({ reply: finalReply, blocked: !output.ok, options: safeOptions });
}
