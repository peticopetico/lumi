/**
 * Utilidades de texto compartidas por el servidor y el navegador.
 * Shared text utilities, used by both the server and the browser.
 *
 * Todo lo que compara palabras (filtros, ecos, lectura fiel) usa la misma normalización,
 * para que «Inglés», «ingles» e «INGLÉS» cuenten como la misma palabra.
 * Everything that compares words (filters, echoes, faithful reading) uses the same
 * normalisation, so "Inglés", "ingles" and "INGLÉS" count as the same word.
 */

import type { Lang } from "./i18n";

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

/**
 * ES: Repara la puntuación del texto que Sonic escribe mientras habla (no la cuida): quita comillas
 *     «» o "" sin pareja, espacios de más y, en castellano, añade el ¿ o ¡ de apertura que falte.
 * EN: Repairs the punctuation of the text Sonic writes while speaking (it doesn't care for it):
 *     removes unpaired «» or "" quotes and extra spaces and, in Spanish, adds any missing opening ¿ or ¡.
 */
export function tidySpoken(text: string, lang: Lang): string {
  let out = pairGuillemets(text);
  if ((out.match(/"/g) ?? []).length % 2) out = out.replace(/"/g, "");
  out = out
    .replace(/(\p{L})\(/gu, "$1 (") // «happy(feliz)» → «happy (feliz)»
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+([?!.,;:»])/g, "$1");
  return (lang === "es" ? openingMarks(out) : out).trim();
}

/**
 * ES: Quita las comillas «» y “” que no tienen pareja (una apertura sin cierre o un cierre sin apertura).
 * EN: Removes «» and “” quotes that have no partner (an opening without a closing one, or vice versa).
 */
function pairGuillemets(text: string): string {
  const chars = [...text];
  for (const [opener, closer] of [["«", "»"], ["“", "”"]]) {
    const open: number[] = [];
    chars.forEach((c, i) => {
      if (c === opener) open.push(i);
      else if (c === closer && open.pop() === undefined) chars[i] = "";
    });
    for (const i of open) chars[i] = "";
  }
  return chars.join("");
}

/** ES: Palabras muy frecuentes de cada idioma (ya normalizadas). / EN: Very frequent words in each language (already normalised). */
const COMMON: Record<Lang, Set<string>> = {
  es: new Set("el la los las de del que y en un una es por para con se lo como mas pero muy esta este eres tu puedes vamos palabra dime sabes cual".split(" ")),
  en: new Set("the an and of to is are you your it in on for with that this what how can let do does my we be word say".split(" ")),
};

/**
 * ES: Idioma que parece tener un texto por sus palabras más frecuentes, o null si no está claro
 *     (textos cortos o mezclados). Solo decide con al menos 2 pistas y el doble que el otro idioma.
 * EN: The language a text seems to be in from its most frequent words, or null when unclear (short
 *     or mixed texts). It only decides with at least 2 clues and twice as many as the other language.
 */
export function guessLang(text: string): Lang | null {
  let es = 0;
  let en = 0;
  for (const w of words(text)) {
    if (COMMON.es.has(w)) es++;
    if (COMMON.en.has(w)) en++;
  }
  if (es >= 2 && es >= en * 2) return "es";
  if (en >= 2 && en >= es * 2) return "en";
  return null;
}

/**
 * ES: Cada frase que acaba en ? o ! sin su signo de apertura lo recibe al principio de la frase.
 * EN: Each sentence ending in ? or ! without its opening mark gets one at the start of the sentence.
 */
function openingMarks(text: string): string {
  return text.replace(/(?<=^|[.!?…]["»”]?\s+|\n)(["«“]?)([^.!?…\n]+?)([?!])/g, (m, quote: string, body: string, mark: string) => {
    const opening = mark === "?" ? "¿" : "¡";
    // Ya lo tiene, o es una frase en inglés (lo que se practica en Idiomas). / Already has it, or it's an English sentence (Languages practice).
    if (body.includes(opening) || guessLang(body) === "en") return m;
    // «Dime, ¿cómo…?»: tras la coma si ahí empieza la pregunta. / "Dime, ¿cómo…?": after the comma if the question starts there.
    const comma = body.lastIndexOf(", ");
    if (mark === "?" && comma > 0 && QUESTION_START.test(body.slice(comma + 2))) {
      return `${quote}${body.slice(0, comma + 2)}¿${body.slice(comma + 2)}?`;
    }
    return `${quote}${opening}${body}${mark}`;
  });
}

/** ES: Palabras con las que suele empezar una pregunta. / EN: Words a Spanish question usually starts with. */
const QUESTION_START = /^(qu[eé]|c[oó]mo|cu[aá]l|cu[aá]nd|cu[aá]nt|d[oó]nde|qui[eé]n|por qu[eé]|puedes|sabes|quieres|conoces|recuerdas|te gustar)/i;
