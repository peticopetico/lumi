"use client";

/**
 * Voz de Lumi con la síntesis del navegador: es el respaldo gratuito cuando Nova Sonic no está
 * disponible (o el niño no tiene permiso de voz). No envía nada a AWS.
 * Lumi's voice with the browser's speech synthesis: the free fallback when Nova Sonic is not
 * available (or the child has no voice permission). Nothing is sent to AWS.
 *
 * Elige la voz más natural que haya: las «Natural» de Edge, luego las de Google y, como último
 * recurso, las clásicas de Windows o macOS. Lumi es una chica: solo voces femeninas.
 * It picks the most natural voice available: Edge "Natural" voices, then Google's and, as a last
 * resort, the classic Windows or macOS ones. Lumi is a girl: female voices only.
 */
import type { Lang } from "./i18n";
import { stripEmoji } from "./text";
import type { AgeBand } from "./types";

/** ES: Voces preferidas por orden y voces masculinas que nunca se usan. / EN: Preferred voices in order, and male voices never used. */
const VOICES: Record<Lang, { prefer: RegExp[]; male: RegExp }> = {
  es: {
    prefer: [
      /Natural.*(Ximena|Elvira|Abril|Irene|Lia|Triana|Vera|Estrella|Dalia|Paloma|Elena)/i,
      /Google español de Estados Unidos/i, // mismo acento que Lupe (Sonic) / same accent as Lupe (Sonic)
      /(Helena|Laura|Sabina|Paulina|Monica|Mónica|Lupe|Penelope|Conchita|Lucia|Lucía)/i,
    ],
    male: /(^Google español$|Pablo|Jorge|Alvaro|Álvaro|Raul|Raúl|Enrique|Diego|Carlos|Miguel|Dario|Darío|Gerardo|Jose|José)/i,
  },
  en: {
    prefer: [
      /Natural.*(Aria|Jenny|Ava|Emma|Michelle|Ana|Sonia|Libby|Maisie|Natasha|Clara)/i,
      /Google (US|UK) English Female|Google US English/i,
      /(Samantha|Zira|Hazel|Susan|Karen|Moira|Tessa|Serena|Victoria|Fiona)/i,
    ],
    male: /(Google UK English Male|David|Mark|George|Guy|Ryan|Thomas|Daniel|Alex|Fred|Oliver|Arthur|Christopher|Eric|Roger|Steffan)/i,
  },
};

/** ES: Más aguda y alegre de pequeña; natural de mayor. / EN: Higher and brighter when younger; natural when older. */
const TONE: Record<AgeBand, { pitch: number; rate: number }> = {
  "6-9": { pitch: 1.2, rate: 1.15 },
  "10-13": { pitch: 1.1, rate: 1.22 },
  "14-17": { pitch: 1.0, rate: 1.26 },
};

/** ES: ¿Tiene el navegador síntesis de voz? / EN: Does the browser have speech synthesis? */
export function voiceSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

// Las voces se cargan tarde en algunos navegadores: se guardan cuando llegan.
// Voices load late in some browsers: they are stored when they arrive.
let voices: SpeechSynthesisVoice[] = [];
if (voiceSupported()) {
  const load = () => (voices = window.speechSynthesis.getVoices());
  load();
  window.speechSynthesis.addEventListener("voiceschanged", load);
}

/** ES: La mejor voz femenina disponible para el idioma. / EN: The best female voice available for the language. */
function bestVoice(lang: Lang): SpeechSynthesisVoice | undefined {
  const { prefer, male } = VOICES[lang];
  const mine = voices.filter((v) => v.lang.toLowerCase().startsWith(lang) && !male.test(v.name));
  for (const re of prefer) {
    const v = mine.find((x) => re.test(x.name));
    if (v) return v;
  }
  return mine[0];
}

/**
 * ES: Deja el texto listo para leerlo con naturalidad: sin enlaces, emojis ni marcas de formato.
 * EN: Makes the text ready to be read naturally: no links, emojis or formatting marks.
 */
export function speakableText(text: string) {
  return stripEmoji(text)
    .replace(/https?:\/\/\S+/g, "")
    .replace(/^\s*(#{1,6}|[-*•·]|\d+[.)])\s+/gm, "") // títulos y viñetas / headings and bullets
    .replace(/[*_~`#|<>[\]{}\\^]+/g, "") // marcas de formato / formatting marks
    .replace(/\s*\.{3}\s*/g, "… ")
    .replace(/[ \t]+/g, " ")
    .trim();
}

interface Segment {
  text: string;
  /** ES: Diálogo de un personaje: otro tono. / EN: A character's dialogue: a different tone. */
  dialog: boolean;
  /** ES: Pausa tras el segmento, en ms. / EN: Pause after the segment, in ms. */
  pause: number;
}

/**
 * ES: Trocea en frases (las voces en línea de Chrome se cortan con textos largos) y marca los diálogos
 *     («…», "…", “…” o líneas que empiezan con raya).
 * EN: Splits into sentences (Chrome's online voices cut off long texts) and marks dialogue
 *     («…», "…", “…” or lines starting with a dash).
 */
function segments(raw: string): Segment[] {
  const text = speakableText(raw);
  const out: Segment[] = [];
  const pushText = (t: string, dialog: boolean) => {
    const paragraphs = t.split(/\n\s*\n/);
    paragraphs.forEach((para, pi) => {
      const sentences = para.replace(/\n/g, " ").match(/[^.!?…]+[.!?…]*["»”]?/g) ?? [];
      sentences.forEach((s, si) => {
        const clean = s.replace(/["«»“”'‘’—–]/g, "").replace(/\s+/g, " ").trim();
        if (!/[\p{L}\p{N}]/u.test(clean)) return;
        const endOfPara = si === sentences.length - 1 && pi < paragraphs.length - 1;
        out.push({ text: clean, dialog, pause: endOfPara ? 420 : /…$/.test(clean) ? 320 : 160 });
      });
    });
  };
  let last = 0;
  for (const m of text.matchAll(/«([^»]+)»|"([^"]+)"|“([^”]+)”|(?:^|\n)\s*[—–]\s*([^\n—–]+)/g)) {
    if (m.index > last) pushText(text.slice(last, m.index), false);
    pushText(m[1] ?? m[2] ?? m[3] ?? m[4] ?? "", true);
    last = m.index + m[0].length;
  }
  if (last < text.length) pushText(text.slice(last), false);
  return out.length ? out : [{ text: text || raw, dialog: false, pause: 0 }];
}

interface SpeakHandlers {
  onStart?: () => void;
  /** ES: Una vez por palabra (real si la voz lo avisa; estimada si no). / EN: Once per word (real if the voice reports it; estimated otherwise). */
  onWord?: () => void;
  onEnd?: () => void;
}

/** ES: Lectura en curso: una nueva cancela las anteriores. / EN: Current reading: a new one cancels older ones. */
let session = 0;

/** ES: Calla la voz del navegador. / EN: Silences the browser voice. */
export function stopSpeaking() {
  session++;
  if (voiceSupported()) window.speechSynthesis.cancel();
}

/**
 * ES: Lee un texto frase a frase con la mejor voz, el tono de su edad, entonación en preguntas y
 *     diálogos, y pausas naturales. Avisa al empezar, en cada palabra y al terminar.
 * EN: Reads a text sentence by sentence with the best voice, the tone for their age, intonation for
 *     questions and dialogue, and natural pauses. Reports start, each word and end.
 */
export function speakAs(band: AgeBand, text: string, h: SpeakHandlers = {}, lang: Lang = "es") {
  stopSpeaking();
  const id = session;
  const voice = bestVoice(lang);
  const parts = segments(text);
  // Si la voz no avisa de cada palabra, la boca se mueve a ritmo natural. / If the voice doesn't report words, the mouth moves at a natural pace.
  let flap: ReturnType<typeof setInterval> | null = null;
  let gotBoundary = false;
  const stopFlap = () => {
    if (flap) clearInterval(flap);
    flap = null;
  };

  const sayPart = (i: number) => {
    if (id !== session) return stopFlap();
    if (i >= parts.length) {
      stopFlap();
      return h.onEnd?.();
    }
    const u = utterance(parts[i], i, band, lang, voice);
    u.onstart = () => {
      if (i === 0) h.onStart?.();
      if (!gotBoundary && !flap) flap = setInterval(() => h.onWord?.(), 190);
    };
    u.onboundary = (e) => {
      if (e.name && e.name !== "word") return;
      gotBoundary = true;
      stopFlap();
      h.onWord?.();
    };
    u.onend = () => {
      stopFlap();
      setTimeout(() => sayPart(i + 1), parts[i].pause);
    };
    u.onerror = () => {
      stopFlap();
      if (id === session) h.onEnd?.();
    };
    window.speechSynthesis.speak(u);
  };
  sayPart(0);
}

/**
 * ES: Una frase lista para sonar: algo más aguda en preguntas y exclamaciones, otra voz en los diálogos
 *     y un ritmo que varía un poco entre frases para no sonar mecánica.
 * EN: One sentence ready to play: slightly higher for questions and exclamations, a different voice
 *     for dialogue, and a pace that varies a little between sentences so it doesn't sound mechanical.
 */
function utterance(seg: Segment, i: number, band: AgeBand, lang: Lang, voice?: SpeechSynthesisVoice) {
  const { pitch, rate } = TONE[band];
  const u = new SpeechSynthesisUtterance(seg.text);
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? (lang === "en" ? "en-GB" : "es-ES");
  const asks = /[?!]$/.test(seg.text) || /^[¿¡]/.test(seg.text);
  u.pitch = Math.min(2, pitch + (seg.dialog ? 0.18 : 0) + (asks ? 0.06 : 0));
  u.rate = rate * (seg.dialog ? 1.03 : 1) * (0.97 + ((i * 7) % 5) * 0.015);
  return u;
}
