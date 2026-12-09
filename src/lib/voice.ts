"use client";

import type { AgeBand } from "./backend";
import type { Lang } from "./i18n";

/**
 * Voz de Lumi con la síntesis del navegador (gratis, sin enviar texto a AWS).
 * Elige la voz más natural que haya: las "Natural" de Edge, luego las de Google
 * y, como último recurso, las clásicas de Windows (las más robóticas).
 */
// Lumi es una chica: solo voces femeninas. "Google español de Estados Unidos"
// tiene además el mismo acento que Lupe, la voz de Nova Sonic del modo micrófono.
const PREFERENCIA = [
  /Natural.*(Ximena|Elvira|Abril|Irene|Lia|Triana|Vera|Estrella|Dalia|Paloma|Elena)/i,
  /Google español de Estados Unidos/i,
  /(Helena|Laura|Sabina|Paulina|Monica|Mónica|Lupe|Penelope|Conchita|Lucia|Lucía)/i,
];

// Voces masculinas conocidas que nunca deben usarse para Lumi.
const MASCULINAS = /(^Google español$|Pablo|Jorge|Alvaro|Álvaro|Raul|Raúl|Enrique|Diego|Carlos|Miguel|Dario|Darío|Gerardo|Jose|José)/i;

// En inglés: las "Natural" de Edge, luego las de Google y las de Windows o macOS.
const PREFERENCIA_EN = [
  /Natural.*(Aria|Jenny|Ava|Emma|Michelle|Ana|Sonia|Libby|Maisie|Natasha|Clara)/i,
  /Google (US|UK) English Female|Google US English/i,
  /(Samantha|Zira|Hazel|Susan|Karen|Moira|Tessa|Serena|Victoria|Fiona)/i,
];
const MASCULINAS_EN = /(Google UK English Male|David|Mark|George|Guy|Ryan|Thomas|Daniel|Alex|Fred|Oliver|Arthur|Christopher|Eric|Roger|Steffan)/i;

/** Más aguda y alegre de pequeña; natural de mayor. */
const TONO: Record<AgeBand, { pitch: number; rate: number }> = {
  "6-9": { pitch: 1.2, rate: 1.15 },
  "10-13": { pitch: 1.1, rate: 1.22 },
  "14-17": { pitch: 1.0, rate: 1.26 },
};

let voices: SpeechSynthesisVoice[] = [];

function loadVoices() {
  voices = window.speechSynthesis.getVoices();
}

export function voiceSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

if (voiceSupported()) {
  loadVoices();
  window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
}

function bestVoice(lang: Lang): SpeechSynthesisVoice | undefined {
  const male = lang === "en" ? MASCULINAS_EN : MASCULINAS;
  const mine = voices.filter((v) => v.lang.toLowerCase().startsWith(lang) && !male.test(v.name));
  for (const re of lang === "en" ? PREFERENCIA_EN : PREFERENCIA) {
    const v = mine.find((x) => re.test(x.name));
    if (v) return v;
  }
  return mine[0];
}

/**
 * Convierte el texto escrito en algo que se pueda leer en voz alta con
 * naturalidad: quita marcas de formato (asteriscos, almohadillas, viñetas,
 * enlaces) y convierte comillas y rayas de diálogo en pausas.
 */
export function speakableText(text: string) {
  return text
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "")
    .replace(/^\s*(#{1,6}|[-*•·]|\d+[.)])\s+/gm, "") // títulos y viñetas
    .replace(/[*_~`#|<>[\]{}\\^]+/g, "") // marcas de formato
    .replace(/\s*\.{3}\s*/g, "… ")
    .replace(/[ \t]+/g, " ")
    .trim();
}

interface Segment {
  text: string;
  /** Diálogo de un personaje (entre comillas o tras raya): otro tono. */
  dialog: boolean;
  /** Pausa tras el segmento, en ms. */
  pause: number;
}

/** Trocea en frases (las voces en línea de Chrome se cortan con textos largos) y marca los diálogos. */
function segments(raw: string): Segment[] {
  const text = speakableText(raw);
  const out: Segment[] = [];
  // Partes de diálogo: «...», "...", “...”, o líneas que empiezan con raya —.
  const re = /«([^»]+)»|"([^"]+)"|“([^”]+)”|(?:^|\n)\s*[—–]\s*([^\n—–]+)/g;
  let last = 0;
  const pushText = (t: string, dialog: boolean) => {
    const paragraphs = t.split(/\n\s*\n/);
    paragraphs.forEach((para, pi) => {
      const sentences = para.replace(/\n/g, " ").match(/[^.!?…]+[.!?…]*["»”]?/g) ?? [];
      sentences.forEach((s, si) => {
        const clean = s.replace(/["«»“”'‘’—–]/g, "").replace(/\s+/g, " ").trim();
        if (!/[\p{L}\p{N}]/u.test(clean)) return;
        const endOfPara = si === sentences.length - 1 && pi < paragraphs.length - 1;
        out.push({ text: clean, dialog, pause: endOfPara ? 420 : /[…]$/.test(clean) ? 320 : 160 });
      });
    });
  };
  for (const m of text.matchAll(re)) {
    if (m.index! > last) pushText(text.slice(last, m.index), false);
    pushText(m[1] ?? m[2] ?? m[3] ?? m[4] ?? "", true);
    last = m.index! + m[0].length;
  }
  if (last < text.length) pushText(text.slice(last), false);
  return out.length ? out : [{ text: speakableText(raw) || raw, dialog: false, pause: 0 }];
}

interface SpeakHandlers {
  onStart?: () => void;
  /** Una vez por palabra (real si la voz lo avisa; estimada si no). */
  onWord?: () => void;
  onEnd?: () => void;
}

let session = 0;

export function stopSpeaking() {
  session++;
  if (voiceSupported()) window.speechSynthesis.cancel();
}

export function speakAs(band: AgeBand, text: string, h: SpeakHandlers = {}, lang: Lang = "es") {
  stopSpeaking();
  const id = session;
  const voice = bestVoice(lang);
  const { pitch, rate } = TONO[band];
  const parts = segments(text);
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
      h.onEnd?.();
      return;
    }
    const seg = parts[i];
    const u = new SpeechSynthesisUtterance(seg.text);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? (lang === "en" ? "en-GB" : "es-ES");
    // Entonación: algo más alta en preguntas y exclamaciones, otra voz en los
    // diálogos de los cuentos, y un ritmo que varía un poco entre frases.
    const asks = /[?!]$/.test(seg.text) || /^[¿¡]/.test(seg.text);
    u.pitch = Math.min(2, pitch + (seg.dialog ? 0.18 : 0) + (asks ? 0.06 : 0));
    u.rate = rate * (seg.dialog ? 1.03 : 1) * (0.97 + ((i * 7) % 5) * 0.015);
    u.onstart = () => {
      if (i === 0) h.onStart?.();
      // Si la voz no avisa de cada palabra, movemos la boca a un ritmo natural.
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
      // Pausa natural entre frases (más larga entre párrafos).
      setTimeout(() => sayPart(i + 1), seg.pause);
    };
    u.onerror = () => {
      stopFlap();
      if (id === session) h.onEnd?.();
    };
    window.speechSynthesis.speak(u);
  };
  sayPart(0);
}
