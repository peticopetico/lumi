/**
 * Secciones de Lumi y franjas de edad: el catálogo que comparten todas las pantallas y rutas.
 * Lumi's sections and age bands: the catalogue shared by every screen and API route.
 */
import type { AgeBand, SectionKey } from "./types";
import type { Lang } from "./i18n";

/** ES: Las 7 secciones, en el orden en que se muestran. / EN: The 7 sections, in display order. */
export const SECTION_KEYS: SectionKey[] = ["L", "U", "M", "I", "P", "E", "J"];

/** ES: ¿Es una sección válida? (valida lo que llega a la API). / EN: Is it a valid section? (validates API input). */
export const isSection = (v: unknown): v is SectionKey => SECTION_KEYS.includes(v as SectionKey);

export interface Section {
  letter: SectionKey;
  name: string;
  emoji: string;
  tagline: string;
  /** Clases Tailwind de la etiqueta del formulario. / Tailwind classes for the form label. */
  color: string;
  /** Color de la barra del resumen semanal. / Colour of the weekly summary bar. */
  hex: string;
}

/** ES: Secciones en castellano (los colores son comunes). / EN: Sections in Spanish (colours are shared). */
const SECTIONS_ES: Record<SectionKey, Section> = {
  L: {
    letter: "L",
    name: "Lectura",
    emoji: "📚",
    tagline: "Historias, cuentos interactivos y palabras nuevas para descubrir juntos.",
    color: "bg-amber-400/10 border-amber-300/40 text-amber-100",
    hex: "#fbbf24",
  },
  U: {
    letter: "U",
    name: "Universo",
    emoji: "🪐",
    tagline: "Preguntas curiosas sobre el espacio, la naturaleza y cómo funciona el mundo.",
    color: "bg-sky-400/10 border-sky-300/40 text-sky-100",
    hex: "#38bdf8",
  },
  M: {
    letter: "M",
    name: "Magia",
    emoji: "✨",
    tagline: "Imaginación, juegos creativos y respuestas que despiertan la fantasía.",
    color: "bg-fuchsia-400/10 border-fuchsia-300/40 text-fuchsia-100",
    hex: "#e879f9",
  },
  I: {
    letter: "I",
    name: "Ingenio",
    emoji: "🧩",
    tagline: "Acertijos, retos sencillos y ayuda para pensar por sí mismos.",
    color: "bg-emerald-400/10 border-emerald-300/40 text-emerald-100",
    hex: "#34d399",
  },
  P: {
    letter: "P",
    name: "Idiomas",
    emoji: "🌍",
    tagline: "Practicar inglés y otros idiomas jugando y conversando, a su ritmo.",
    color: "bg-rose-400/10 border-rose-300/40 text-rose-100",
    hex: "#fb7185",
  },
  E: {
    letter: "E",
    name: "Educación",
    emoji: "🎓",
    tagline: "Trivias del cole por edades: ciencias, geografía, historia, mates y más, con explicación en cada respuesta.",
    color: "bg-indigo-400/10 border-indigo-300/40 text-indigo-100",
    hex: "#818cf8",
  },
  J: {
    letter: "J",
    name: "Juegos",
    emoji: "🎮",
    tagline: "Minijuegos por turnos con puntos: adivina el animal, ahorcado, verdadero o falso, adivinanzas con emojis…",
    color: "bg-orange-400/10 border-orange-300/40 text-orange-100",
    hex: "#fb923c",
  },
};

/** ES: Nombre y descripción en inglés. / EN: English name and description. */
const SECTIONS_EN: Record<SectionKey, Pick<Section, "name" | "tagline">> = {
  L: { name: "Reading", tagline: "Stories, interactive tales and new words to discover together." },
  U: { name: "Universe", tagline: "Curious questions about space, nature and how the world works." },
  M: { name: "Magic", tagline: "Imagination, creative games and answers that spark fantasy." },
  I: { name: "Wits", tagline: "Riddles, simple challenges and help to think for themselves." },
  P: { name: "Languages", tagline: "Practise Spanish and other languages by playing and chatting, at their own pace." },
  E: { name: "School quiz", tagline: "School trivia by age: science, geography, history, maths and more, with an explanation for every answer." },
  J: { name: "Games", tagline: "Turn-based mini-games with points: guess the animal, hangman, true or false, emoji riddles…" },
};

/** ES: Ambos idiomas, calculados una sola vez. / EN: Both languages, computed once. */
const SECTIONS_BY_LANG: Record<Lang, Record<SectionKey, Section>> = {
  es: SECTIONS_ES,
  en: Object.fromEntries(SECTION_KEYS.map((k) => [k, { ...SECTIONS_ES[k], ...SECTIONS_EN[k] }])) as Record<SectionKey, Section>,
};

/** ES: Las secciones en el idioma pedido. / EN: The sections in the requested language. */
export function sectionsIn(lang: Lang): Record<SectionKey, Section> {
  return SECTIONS_BY_LANG[lang];
}

/** ES: Configuración que depende de la edad. / EN: Settings that depend on age. */
interface AgeBandConfig {
  label: Record<Lang, string>;
  /** Tokens máximos de una respuesta escrita. / Max tokens of a written reply. */
  maxOutputTokens: number;
  /** Tope de palabras que se garantiza al recortar. / Word cap enforced when trimming. */
  wordCap: number;
  /** Tokens máximos de un turno de voz (texto + audio). / Max tokens of a voice turn (text + audio). */
  voiceMaxTokens: number;
}

/** ES: Todo lo que depende de la edad, en un solo sitio. / EN: Everything that depends on age, in one place. */
export const AGE_BANDS: Record<AgeBand, AgeBandConfig> = {
  "6-9": { label: { es: "6 a 9 años", en: "ages 6 to 9" }, maxOutputTokens: 160, wordCap: 55, voiceMaxTokens: 700 },
  "10-13": { label: { es: "10 a 13 años", en: "ages 10 to 13" }, maxOutputTokens: 300, wordCap: 110, voiceMaxTokens: 1000 },
  "14-17": { label: { es: "14 a 17 años", en: "ages 14 to 17" }, maxOutputTokens: 450, wordCap: 190, voiceMaxTokens: 1200 },
};

/** ES: Las franjas de edad, de menor a mayor. / EN: The age bands, youngest first. */
export const AGE_BAND_KEYS = Object.keys(AGE_BANDS) as AgeBand[];

/** ES: Etiqueta de una franja («6 a 9 años»). / EN: Label of an age band ("ages 6 to 9"). */
export const ageLabel = (band: AgeBand, lang: Lang) => AGE_BANDS[band].label[lang];
