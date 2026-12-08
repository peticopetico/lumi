import type { AgeBand, SectionKey } from "./backend";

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
