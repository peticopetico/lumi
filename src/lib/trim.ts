/**
 * Recorte de respuestas por edad: un niño de 7 años no lee cuatro párrafos.
 * Trimming replies by age: a 7-year-old won't read four paragraphs.
 */
import type { AgeBand } from "./types";
import { AGE_BANDS } from "./sections";
import { wordCount } from "./text";

/** ES: ¿Termina en pregunta? (admite comillas o paréntesis de cierre). / EN: Does it end in a question? (closing quotes or brackets allowed). */
const isQuestion = (s: string) => /\?["»”)]*\s*$/.test(s);

/**
 * ES: Garantiza la longitud aunque el modelo no obedezca. Conserva las primeras frases hasta el tope
 *     y, si recorta, mantiene la última pregunta para que la conversación siga viva.
 *     En la trivia, la pregunta y sus opciones «A) …» se conservan enteras.
 * EN: Enforces the length even if the model disobeys. Keeps the first sentences up to the cap and,
 *     when trimming, keeps the last question so the conversation carries on.
 *     In the quiz, the question and its "A) …" options are always kept whole.
 */
export function trimForAge(reply: string, band: AgeBand): string {
  const cap = AGE_BANDS[band].wordCap;
  if (wordCount(reply) <= cap) return reply;

  const quiz = reply.match(/(?:^|\n)[^\n]*\n\s*A\)[\s\S]*$/);
  if (quiz?.index) {
    const tail = quiz[0].trim();
    const head = trimToCap(reply.slice(0, quiz.index), Math.max(12, cap - wordCount(tail)));
    return `${head}\n\n${tail}`.trim();
  }
  return trimToCap(reply, cap);
}

/**
 * ES: Corta por frases hasta `cap` palabras, reservando sitio para la pregunta principal del final.
 * EN: Cuts by sentences down to `cap` words, saving room for the main closing question.
 */
function trimToCap(reply: string, cap: number): string {
  if (wordCount(reply) <= cap) return reply.trim();

  // Frases con su separador (mantiene los saltos de párrafo). / Sentences with their separator (keeps paragraph breaks).
  const parts = reply.match(/[^.!?…]+[.!?…]+["»”)]*\s*|[^.!?…]+$/g) ?? [reply];
  // De las preguntas seguidas del final, la primera suele ser la principal («¿Qué crees que pasará?»).
  // Of the trailing run of questions, the first is usually the main one ("What do you think happens?").
  let qi = parts.findLastIndex(isQuestion);
  while (qi > 0 && isQuestion(parts[qi - 1])) qi--;
  const lastQ = qi >= 0 ? parts[qi] : undefined;
  const budget = cap - (lastQ ? wordCount(lastQ) : 0);

  let out = "";
  let used = 0;
  for (const p of parts) {
    if (p === lastQ) break;
    const w = wordCount(p);
    if (used + w > budget && used > 0) break;
    out += p;
    used += w;
  }
  if (lastQ) out = out.trimEnd() + (out.trimEnd().endsWith("\n") ? "" : " ") + lastQ.trim();
  return out.replace(/\n{3,}/g, "\n\n").trim();
}
