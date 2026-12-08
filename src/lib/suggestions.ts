import type { AgeBand, SectionKey } from "./backend";

/**
 * Respuestas tocables: el niño no depende del teclado (clave de 6 a 9 años).
 * `start` se ofrece al entrar en la sección; `next`, después de cada respuesta de Lumi.
 */
type Set = { start: string[]; next: string[] };

const BY_SECTION: Record<SectionKey, Record<AgeBand, Set>> = {
  L: {
    "6-9": { start: ["Un dragón en el mar 🐉", "Una gata astronauta 🐱", "Un robot que no sabe bailar 🤖"], next: ["¿Y qué pasó después?", "¡Que aparezca un amigo!", "Otro cuento"] },
    "10-13": { start: ["Un misterio en el colegio", "Una aventura en el espacio", "Enséñame una palabra rara"], next: ["Sigue la historia", "Elijo yo el final", "¿Qué significa esa palabra?"] },
    "14-17": { start: ["Un relato de ciencia ficción corto", "Recomiéndame un libro", "Ayúdame a escribir un relato"], next: ["Continúa", "Dale un giro inesperado", "Analiza el personaje"] },
  },
  U: {
    "6-9": { start: ["¿Por qué el cielo es azul?", "¿Cómo duermen los peces?", "¿Qué hay en la Luna?"], next: ["¡Cuéntame más!", "¿Y eso por qué?", "Otra curiosidad"] },
    "10-13": { start: ["¿Cómo nace una estrella?", "¿Por qué hay estaciones?", "¿Cómo funcionan los volcanes?"], next: ["Explícamelo con un ejemplo", "¿Y si…?", "Otra pregunta curiosa"] },
    "14-17": { start: ["¿Qué es un agujero negro?", "¿Cómo funciona la evolución?", "¿Qué es el cambio climático?"], next: ["Profundiza más", "¿Cómo lo sabemos?", "¿Qué dicen otras teorías?"] },
  },
  M: {
    "6-9": { start: ["Inventemos un animal mágico", "Un castillo de nubes ☁️", "Mi superpoder sería…"], next: ["¡Más magia!", "¿Cómo se llama?", "Otra idea"] },
    "10-13": { start: ["Creemos un mundo fantástico", "Inventa un hechizo", "Diseñemos un superhéroe"], next: ["Añade un villano", "¿Qué reglas tiene?", "Sorpréndeme"] },
    "14-17": { start: ["Construyamos un mundo de fantasía", "Ideas para un juego de rol", "Un poema surrealista"], next: ["Más detalle", "Dale un giro oscuro (apto)", "Otra versión"] },
  },
  I: {
    "6-9": { start: ["¡Un acertijo!", "Una adivinanza de animales", "Un reto de sumar"], next: ["Dame una pista", "¡Ya lo sé!", "Otro reto"] },
    "10-13": { start: ["Un acertijo de lógica", "Un reto de matemáticas", "Un enigma de detectives"], next: ["Una pista, porfa", "Dime si voy bien", "Más difícil"] },
    "14-17": { start: ["Un problema de lógica difícil", "Un reto de programación", "Una paradoja famosa"], next: ["Pista", "Explícame el razonamiento", "Otro más difícil"] },
  },
  P: {
    "6-9": { start: ["Colores en inglés 🎨", "Animales en inglés 🐶", "¿Cómo se dice hola?"], next: ["Repeat, please!", "Otra palabra", "¡Juguemos!"] },
    "10-13": { start: ["Practiquemos inglés", "Frases para viajar", "Quiero practicar francés"], next: ["¿Lo he dicho bien?", "Más difícil", "Otra frase"] },
    "14-17": { start: ["Let's chat in English", "Prepárame para un examen oral", "Expresiones útiles"], next: ["Corrígeme", "Explícame la gramática", "Keep going"] },
  },
  E: {
    "6-9": { start: ["Trivia de animales 🐾", "Trivia del cuerpo humano", "¡De todo un poco!"], next: ["Dame una pista", "Otra pregunta", "Cambiar de tema"] },
    "10-13": { start: ["Trivia de ciencias 🔬", "Trivia de geografía 🗺️", "Trivia de historia"], next: ["Una pista", "Otra pregunta", "Cambiar de tema"] },
    "14-17": { start: ["Trivia de historia", "Trivia de ciencia", "Mezcla difícil"], next: ["Pista", "Otra pregunta", "Más difícil"] },
  },
  J: {
    "6-9": { start: ["Adivina el animal 🐾", "Veo, veo 👀", "¿Verdadero o falso?"], next: ["Otra pista", "Me rindo", "Otro juego"] },
    "10-13": { start: ["Adivina con emojis 🤔", "Ahorcado", "Cadena de palabras"], next: ["Una pista", "Me rindo", "Otro juego"] },
    "14-17": { start: ["20 preguntas", "Emojis: adivina la peli 🎬", "Verdadero o falso exprés"], next: ["Pista", "Más difícil", "Otro juego"] },
  },
};

/** Opciones «A) …» de la última pregunta de Lumi, tal cual las escribió. */
export function optionsIn(reply: string): string[] {
  return [...reply.matchAll(/^\s*([A-D])\)\s*(.+?)\s*$/gm)].map((m) => `${m[1]}) ${m[2]}`);
}

/**
 * Respuestas tocables según lo que Lumi acaba de decir: en un quiz son las opciones reales
 * de la pregunta; en un verdadero o falso, esos dos botones; si no, las de la sección y edad.
 */
export function suggestionsFor(
  section: SectionKey,
  band: AgeBand,
  started: boolean,
  lastReply = "",
  proposed: string[] = [],
): string[] {
  const set = BY_SECTION[section][band];
  if (!started) return set.start;

  const opts = optionsIn(lastReply);
  if (opts.length >= 2) return [...opts, band === "14-17" ? "Pista" : "Dame una pista"];
  // Lo que Lumi propone para su propia pregunta: siempre hay algo que tocar sin escribir ni hablar.
  if (proposed.length >= 2) return proposed;
  if (section === "J" && /verdadero|falso/i.test(lastReply)) return ["Verdadero", "Falso", "Otro juego"];
  return set.next;
}
