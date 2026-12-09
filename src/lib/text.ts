/**
 * Utilidades de texto compartidas por el servidor y el navegador.
 * Shared text utilities, used by both the server and the browser.
 *
 * Todo lo que compara palabras (filtros, ecos, lectura fiel) usa la misma normalización,
 * para que «Inglés», «ingles» e «INGLÉS» cuenten como la misma palabra.
 * Everything that compares words (filters, echoes, faithful reading) uses the same
 * normalisation, so "Inglés", "ingles" and "INGLÉS" count as the same word.
 */

/** Combinación de tildes tras descomponer (NFD). / Combining accents after NFD decomposition. */
const ACCENTS = /[̀-ͯ]/g;

/** Emojis y símbolos gráficos. / Emojis and pictographic symbols. */
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu;

/**
 * ES: Minúsculas y sin tildes («Canción» → «cancion»). Base de todos los filtros.
 * EN: Lower case without accents ("Canción" → "cancion"). Basis of every filter.
 */
export function normalize(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(ACCENTS, "");
}

/**
 * ES: Lista de palabras normalizadas, sin signos ni emojis.
 * EN: List of normalised words, without punctuation or emojis.
 */
export function words(s: string): string[] {
  return normalize(s).match(/[\p{L}\p{N}]+/gu) ?? [];
}

/**
 * ES: Número de palabras tal como se escriben (para límites de longitud).
 * EN: Number of words as written (for length limits).
 */
export function wordCount(s: string): number {
  return s.split(/\s+/).filter(Boolean).length;
}

/**
 * ES: Quita emojis y símbolos gráficos (para leer en voz alta o comparar).
 * EN: Removes emojis and pictographic symbols (for reading aloud or comparing).
 */
export function stripEmoji(s: string): string {
  return s.replace(EMOJI, "");
}

/**
 * ES: Parte de las palabras de `part` que ya aparecen en `seen` (de 0 a 1).
 * EN: Share of the words in `part` that already appear in `seen` (0 to 1).
 */
export function overlap(part: string, seen: Set<string> | string): number {
  const known = typeof seen === "string" ? new Set(words(seen)) : seen;
  const w = words(part);
  if (!w.length) return 0;
  return w.filter((x) => known.has(x)).length / w.length;
}

/**
 * ES: ¿Es una transcripción sin respuesta real? (vacía, solo muletillas como «mmm» o «eh», o sin letras).
 * EN: Is this a transcript with no real answer? (empty, only fillers such as "mmm" or "uh", or no letters).
 */
export function isEmptyTranscript(t: string): boolean {
  const FILLER = /^(m+|e+h*|a+h*|u+h*m*|h+m+|o+h*|e+m+)$/;
  return words(t).every((w) => FILLER.test(w));
}

/**
 * ES: Quita las repeticiones de un texto de Lumi. Al pedir una traducción entre paréntesis, los modelos
 *     pequeños a veces copian la frase entera: «¿Sabes decir "red"? (¿Sabes decir "red"?)».
 *     Se quitan los paréntesis de 4 palabras o más que repiten lo anterior, y las frases duplicadas.
 *     Una traducción corta de verdad útil («(rojo)», «(Me gustan las manzanas)») se queda.
 * EN: Removes repetitions from a Lumi text. When asked for a translation in brackets, small models
 *     sometimes copy the whole sentence: «Can you say "rojo"? (Can you say "rojo"?)».
 *     Brackets of 4+ words that repeat what came before are removed, and so are duplicated sentences.
 *     A genuinely useful short translation ("(red)", "(I like apples)") stays.
 */
export function dropEchoes(text: string): string {
  const noEchoBrackets = text.replace(/\s*\(([^()\n]{12,})\)/g, (m, inner: string, at: number) =>
    words(inner).length >= 4 && overlap(inner, text.slice(0, at)) >= 0.6 ? "" : m,
  );
  // Frases y separadores alternos: se conservan los saltos de línea originales (las opciones A), B)… de la trivia).
  // Sentences and separators alternate: original line breaks are kept (the quiz's A), B)… options).
  const parts = noEchoBrackets.split(/((?<=[.!?…])\s+)/);
  const seen = new Set<string>();
  let out = "";
  for (let i = 0; i < parts.length; i += 2) {
    const sentence = parts[i];
    const key = words(sentence).join(" ");
    if (key && seen.has(key)) continue; // frase repetida: fuera, con su separador / repeated sentence: dropped
    if (key) seen.add(key);
    out += (out ? (parts[i - 1] ?? " ") : "") + sentence;
  }
  return out.replace(/[ \t]{2,}/g, " ").trim();
}
