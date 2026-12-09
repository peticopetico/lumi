/**
 * Respuestas tocables: el niño no depende del teclado (clave de 6 a 9 años).
 * Tappable answers: the child doesn't depend on the keyboard (key for ages 6 to 9).
 */
import type { Lang } from "./i18n";
import type { AgeBand, SectionKey } from "./types";

/**
 * ES: `start` se ofrece al entrar en la sección; `next`, tras cada respuesta de Lumi.
 * EN: `start` is offered when entering the section; `next`, after each of Lumi's replies.
 */
type Chips = { start: string[]; next: string[] };

/** ES: Botones por sección y edad, en castellano. / EN: Buttons by section and age, in Spanish. */
const BY_SECTION_ES: Record<SectionKey, Record<AgeBand, Chips>> = {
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

/** ES: Los mismos, en inglés. / EN: The same, in English. */
const BY_SECTION_EN: Record<SectionKey, Record<AgeBand, Chips>> = {
  L: {
    "6-9": { start: ["A dragon in the sea 🐉", "A cat astronaut 🐱", "A robot who can't dance 🤖"], next: ["What happened next?", "Add a new friend!", "Another story"] },
    "10-13": { start: ["A mystery at school", "A space adventure", "Teach me a strange word"], next: ["Keep the story going", "I'll choose the ending", "What does that word mean?"] },
    "14-17": { start: ["A short sci-fi story", "Recommend me a book", "Help me write a story"], next: ["Continue", "Add a plot twist", "Analyse the character"] },
  },
  U: {
    "6-9": { start: ["Why is the sky blue?", "How do fish sleep?", "What's on the Moon?"], next: ["Tell me more!", "Why is that?", "Another fun fact"] },
    "10-13": { start: ["How is a star born?", "Why are there seasons?", "How do volcanoes work?"], next: ["Explain with an example", "What if…?", "Another curious question"] },
    "14-17": { start: ["What is a black hole?", "How does evolution work?", "What is climate change?"], next: ["Go deeper", "How do we know?", "What do other theories say?"] },
  },
  M: {
    "6-9": { start: ["Let's invent a magic animal", "A castle in the clouds ☁️", "My superpower would be…"], next: ["More magic!", "What's its name?", "Another idea"] },
    "10-13": { start: ["Let's create a fantasy world", "Invent a spell", "Let's design a superhero"], next: ["Add a villain", "What are its rules?", "Surprise me"] },
    "14-17": { start: ["Let's build a fantasy world", "Ideas for a role-playing game", "A surreal poem"], next: ["More detail", "Give it a darker twist (kid-safe)", "Another version"] },
  },
  I: {
    "6-9": { start: ["A riddle!", "An animal riddle", "An adding challenge"], next: ["Give me a hint", "I know it!", "Another challenge"] },
    "10-13": { start: ["A logic puzzle", "A maths challenge", "A detective mystery"], next: ["A hint, please", "Am I on the right track?", "Harder"] },
    "14-17": { start: ["A hard logic problem", "A coding challenge", "A famous paradox"], next: ["Hint", "Explain the reasoning", "A harder one"] },
  },
  P: {
    "6-9": { start: ["Colours in Spanish 🎨", "Animals in Spanish 🐶", "How do you say hello?"], next: ["¡Otra vez, por favor!", "Another word", "Let's play!"] },
    "10-13": { start: ["Let's practise Spanish", "Phrases for travelling", "I want to practise French"], next: ["Did I say it right?", "Harder", "Another phrase"] },
    "14-17": { start: ["Hablemos en español", "Prepare me for a speaking exam", "Useful expressions"], next: ["Correct me", "Explain the grammar", "Sigue, por favor"] },
  },
  E: {
    "6-9": { start: ["Animal quiz 🐾", "Human body quiz", "A bit of everything!"], next: ["Give me a hint", "Another question", "Change topic"] },
    "10-13": { start: ["Science quiz 🔬", "Geography quiz 🗺️", "History quiz"], next: ["A hint", "Another question", "Change topic"] },
    "14-17": { start: ["History quiz", "Science quiz", "Hard mixed quiz"], next: ["Hint", "Another question", "Harder"] },
  },
  J: {
    "6-9": { start: ["Guess the animal 🐾", "I spy 👀", "True or false?"], next: ["Another clue", "I give up", "Another game"] },
    "10-13": { start: ["Guess from emojis 🤔", "Hangman", "Word chain"], next: ["A clue", "I give up", "Another game"] },
    "14-17": { start: ["20 questions", "Emojis: guess the film 🎬", "Quick true or false"], next: ["Hint", "Harder", "Another game"] },
  },
};

const BY_SECTION: Record<Lang, Record<SectionKey, Record<AgeBand, Chips>>> = { es: BY_SECTION_ES, en: BY_SECTION_EN };

/** ES: Botones fijos según el idioma. / EN: Fixed buttons per language. */
const FIXED: Record<Lang, { hint: string; hintShort: string; trueFalse: string[] }> = {
  es: { hint: "Dame una pista", hintShort: "Pista", trueFalse: ["Verdadero", "Falso", "Otro juego"] },
  en: { hint: "Give me a hint", hintShort: "Hint", trueFalse: ["True", "False", "Another game"] },
};

/** ES: ¿Plantea Lumi un verdadero o falso? (en cualquier idioma). / EN: Is Lumi asking true or false? (in either language). */
const TRUE_FALSE = /verdadero|falso|\btrue\b[\s\S]*\bfalse\b|\bfalse\b[\s\S]*\btrue\b/i;

/**
 * ES: Opciones «A) …» de la última pregunta de Lumi, tal cual las escribió.
 * EN: The "A) …" options of Lumi's last question, exactly as written.
 */
export function optionsIn(reply: string): string[] {
  return [...reply.matchAll(/^\s*([A-D])\)\s*(.+?)\s*$/gm)].map((m) => `${m[1]}) ${m[2]}`);
}

/**
 * ES: Respuestas tocables según lo que Lumi acaba de decir, por prioridad: las opciones reales de la
 *     trivia; las que Lumi propone para su pregunta; verdadero o falso; y, si no, las de la sección y edad.
 * EN: Tappable answers based on what Lumi just said, by priority: the quiz's real options; the ones
 *     Lumi proposes for her question; true or false; otherwise, the section and age defaults.
 */
export function suggestionsFor(
  section: SectionKey,
  band: AgeBand,
  started: boolean,
  lastReply = "",
  proposed: string[] = [],
  lang: Lang = "es",
): string[] {
  const chips = BY_SECTION[lang][section][band];
  if (!started) return chips.start;

  const fixed = FIXED[lang];
  const opts = optionsIn(lastReply);
  if (opts.length >= 2) return [...opts, band === "14-17" ? fixed.hintShort : fixed.hint];
  if (proposed.length >= 2) return proposed;
  if (section === "J" && TRUE_FALSE.test(lastReply)) return fixed.trueFalse;
  return chips.next;
}
