import type { AgeBand, SectionKey } from "./backend";
import type { Lang } from "./i18n";

export const SECTIONS: Record<
  SectionKey,
  { letter: SectionKey; name: string; emoji: string; tagline: string; color: string; hex: string }
> = {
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

export const AGE_BANDS: Record<AgeBand, { label: string; maxOutputTokens: number }> = {
  "6-9": { label: "6 a 9 años", maxOutputTokens: 160 },
  "10-13": { label: "10 a 13 años", maxOutputTokens: 300 },
  "14-17": { label: "14 a 17 años", maxOutputTokens: 450 },
};

/** Nombre y descripción de cada sección en inglés (la letra y los colores no cambian). */
const SECTIONS_EN: Record<SectionKey, { name: string; tagline: string }> = {
  L: { name: "Reading", tagline: "Stories, interactive tales and new words to discover together." },
  U: { name: "Universe", tagline: "Curious questions about space, nature and how the world works." },
  M: { name: "Magic", tagline: "Imagination, creative games and answers that spark fantasy." },
  I: { name: "Wits", tagline: "Riddles, simple challenges and help to think for themselves." },
  P: { name: "Languages", tagline: "Practise Spanish and other languages by playing and chatting, at their own pace." },
  E: { name: "School quiz", tagline: "School trivia by age: science, geography, history, maths and more, with an explanation for every answer." },
  J: { name: "Games", tagline: "Turn-based mini-games with points: guess the animal, hangman, true or false, emoji riddles…" },
};

/** Las secciones en el idioma pedido. */
export function sectionsIn(lang: Lang): typeof SECTIONS {
  if (lang === "es") return SECTIONS;
  return Object.fromEntries(
    (Object.keys(SECTIONS) as SectionKey[]).map((k) => [k, { ...SECTIONS[k], ...SECTIONS_EN[k] }]),
  ) as typeof SECTIONS;
}

const AGE_LABEL_EN: Record<AgeBand, string> = { "6-9": "ages 6 to 9", "10-13": "ages 10 to 13", "14-17": "ages 14 to 17" };

export const ageLabel = (band: AgeBand, lang: Lang) => (lang === "en" ? AGE_LABEL_EN[band] : AGE_BANDS[band].label);
