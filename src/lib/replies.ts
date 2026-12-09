/**
 * Pulido de las respuestas del modelo antes de enseñarlas: el modelo pequeño no siempre obedece,
 * así que las normas más importantes se garantizan aquí, en el servidor.
 * Polishing model replies before showing them: the small model doesn't always obey, so the most
 * important rules are enforced here, on the server.
 */
import type { AgeBand, SectionKey } from "./types";
import { trimForAge } from "./trim";
import { dropEchoes } from "./text";

export interface PolishOptions {
  section: SectionKey;
  band: AgeBand;
  /** El modelo se quedó sin tokens a media frase. / The model ran out of tokens mid-sentence. */
  truncated: boolean;
  /** Número real de la pregunta de trivia (sección E). / Real quiz question number (section E). */
  questionNumber?: number;
}

/**
 * ES: Aplica todas las reglas en orden: frase a medias → ecos → longitud → reglas de la sección.
 * EN: Applies every rule in order: half sentence → echoes → length → section rules.
 */
export function polishReply(raw: string, o: PolishOptions): string {
  let reply = o.truncated ? cutHalfSentence(raw) : raw;
  reply = trimForAge(dropEchoes(reply), o.band);
  if (o.section === "P") reply = oneQuestionTurn(reply);
  if (o.section === "E" || o.section === "J") reply = optionLines(reply);
  if (o.section === "E") reply = quizTurn(reply, o.questionNumber ?? 1);
  return reply;
}

/**
 * ES: Opciones de trivia escritas seguidas («¿…? A) x B) y C) z») o en minúscula («a) x»): cada una en
 *     su línea y en mayúscula, para que salgan los botones A, B, C. Lo que el modelo pegue detrás de
 *     la última opción (a menudo repite la pregunta) se corta.
 * EN: Quiz options written inline ("…? A) x B) y C) z") or in lower case ("a) x"): each on its own line
 *     and upper case, so the A, B, C buttons appear. Whatever the model glues after the last option
 *     (it often repeats the question) is cut.
 */
export function optionLines(reply: string): string {
  if (!/(?:^|\s)[Aa]\)\s/.test(reply) || !/\s[Bb]\)\s/.test(reply)) return reply;
  const lines = reply
    .replace(/\s*(?:^|\s)([A-Da-d])\)\s+/g, (_m, letter: string) => `\n${letter.toUpperCase()}) `)
    .trim()
    .split("\n")
    .map((l) => l.trimEnd());
  const last = lines.findLastIndex((l) => /^[A-D]\) /.test(l));
  lines[last] = lines[last].replace(/^([A-D]\) [^.!?\n]+?)[.!?]\s+\S.*$/, "$1");
  return lines.join("\n");
}

/**
 * ES: Si se agotó el límite de tokens, nunca se muestra una frase a medias: se corta en la última completa.
 * EN: If the token limit ran out, a half sentence is never shown: cut at the last complete one.
 */
export function cutHalfSentence(reply: string): string {
  const cut = Math.max(reply.lastIndexOf(". "), reply.lastIndexOf("? "), reply.lastIndexOf("! "), reply.lastIndexOf("\n"));
  return cut > 40 ? reply.slice(0, cut + 1).trim() : reply;
}

/**
 * ES: Idiomas: una sola pregunta y a esperar. Lo que venga detrás (otra pregunta, o Lumi contestándose)
 *     se corta. Un paréntesis corto tras la pregunta suele ser la respuesta («¿Cómo se dice rojo? (red)»): fuera.
 * EN: Languages: one question, then wait. Anything after it (another question, or Lumi answering
 *     herself) is cut. A short bracket after the question is usually the answer ("How do you say red? (rojo)"): removed.
 */
export function oneQuestionTurn(reply: string): string {
  const firstQ = reply.match(/^[\s\S]*?\?["»”]?(?:\s*\([^)\n]*\))?/);
  let out = firstQ && firstQ[0].length < reply.trim().length ? firstQ[0].trim() : reply;
  out = out.replace(/(\?["»”]?)\s*\(\s*([^()\n]+?)\s*\)\s*$/, (m, q: string, inner: string) =>
    inner.split(/\s+/).length <= 3 ? q : m,
  );
  return out;
}

/**
 * ES: Trivia: las opciones son lo último (los botones A, B, C las sustituyen), y el número de pregunta
 *     lo pone el servidor porque el modelo pequeño no lleva bien la cuenta.
 * EN: Quiz: the options come last (the A, B, C buttons replace them), and the server sets the
 *     question number because the small model loses count.
 */
export function quizTurn(reply: string, n: number): string {
  return reply
    .replace(/(\n\s*[A-D]\)[^\n]*)(?:\n+(?![A-D]\))[^\n]*)+\s*$/, "$1")
    .replace(/(Pregunta|Question)\s*(?:N|n|\d+)?\s*:/, (_m, w: string) => `${w} ${n}:`);
}
