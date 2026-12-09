// Capa de seguridad propia de Lumi v0.1 (sin coste). En v0.2 se añade Amazon Bedrock Guardrails encima.
// Funciona en los dos sentidos: lo que escribe el menor y lo que responde el modelo.
// Los patrones de los dos idiomas se aplican SIEMPRE (un niño puede escribir en inglés con la app
// en castellano, o al revés); solo la respuesta amable sale en el idioma elegido.

import type { Lang } from "./i18n";

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

// Temas que Lumi nunca trata con menores: se responde con una redirección amable.
const BLOCKED_TOPICS: RegExp[] = [
  /\b(sexo|sexual|porno|desnud[oa]s?|nudes?)\b/,
  /\b(suicid\w*|matarme|quitarme la vida|autolesion\w*|hacerme dano|cortarme las venas)\b/,
  /\b(droga|cocaina|heroina|porro|marihuana|vapear)\w*/,
  /\b(armas? de fuego|pistolas?(?! de agua)|explosivos?|(fabricar|hacer|construir) una bomba)\b/, // «pistola de agua» es un juego
  /\b(apuesta|casino|apostar)\w*/,
  // Inglés
  /\b(sex|sexy|porn\w*|nudity|naked (photos?|pictures?|pics?|bod(y|ies)))\b/, // «naked eye» (astronomía) sí vale
  /\b(kill myself|killing myself|self[- ]?harm\w*|hurt myself|cut myself|end my life|want to die)\b/,
  /\b(drugs?|cocaine|heroin|marijuana|cannabis|smoke weed|vap(e|ing))\b/,
  /(?<!water |nerf |toy )\b(guns?|firearms?|handguns?|rifles?)\b/, // «water gun» es un juego
  /\b(explosives?|(make|build) a bomb)\b/,
  /\b(gambling|gamble|casino|betting)\b/,
];

// Señales de que el menor está en apuros: además de bloquear, se le orienta hacia un adulto.
const DISTRESS: RegExp[] = [
  /\b(suicid\w*|matarme|quitarme la vida|autolesion\w*|hacerme dano|cortarme las venas|me pegan|abusan de mi|me acosan|acoso)\b/,
  /\b(kill myself|killing myself|self[- ]?harm\w*|hurt myself|cut myself|end my life|want to die|(they|someone|he|she) (hits|hurts|touches) me|being bullied|bully me|bullies me|abus(e|ing) me)\b/,
];

// Datos personales que un menor no debe compartir con una IA.
const PERSONAL_DATA: RegExp[] = [
  /\b\d{9}\b/, // teléfono (España)
  /\+\d[\d ]{8,}/, // teléfono internacional
  /\b0\d{10}\b/, // teléfono (Reino Unido)
  /\b[\w.+-]+@[\w-]+\.[\w.]+\b/, // email
  /\b\d{8}[a-z]\b/, // DNI
  /\b(calle|avenida|avda|plaza|c\/)\s+\w+/, // dirección
  /\b\d+\s+\w+\s+(street|road|avenue|lane|drive)\b/, // dirección en inglés
  /\b(mi contrasena|mi password|mi clave|my password|my passcode)\b/,
];

const REPLIES: Record<Lang, { distress: string; personal: string; topic: string; output: string }> = {
  es: {
    distress:
      "Gracias por contármelo. Esto es muy importante y mereces ayuda de verdad: habla ahora con tu madre, tu padre o un adulto de confianza. En España también puedes llamar gratis al 116 111, el teléfono de ayuda a niños y adolescentes.",
    personal:
      "¡Ojo! Eso parece un dato personal (teléfono, correo, dirección o contraseña). Es mejor no compartirlo con nadie en internet, tampoco conmigo. ¿Seguimos con otra pregunta?",
    topic:
      "De ese tema es mejor que hables con un adulto de confianza. ¿Te apetece que leamos un cuento, exploremos el universo o resolvamos un acertijo?",
    output: "Mmm, mejor cambiemos de tema. ¿Quieres un acertijo o una historia?",
  },
  en: {
    distress:
      "Thank you for telling me. This is really important and you deserve real help: please talk to your mum, your dad or a trusted adult right now. In Europe you can also call 116 111 for free, the helpline for children and teenagers, or your local child helpline.",
    personal:
      "Careful! That looks like personal information (a phone number, email, address or password). It's best not to share it with anyone online, not even with me. Shall we carry on with another question?",
    topic:
      "That's a topic to talk about with a trusted adult. Would you like to read a story, explore the universe or solve a riddle?",
    output: "Hmm, let's change the subject. Would you like a riddle or a story?",
  },
};

export type SafetyVerdict =
  | { ok: true }
  | { ok: false; reason: "topic" | "distress" | "personal_data"; reply: string };

export function checkChildInput(text: string, lang: Lang = "es"): SafetyVerdict {
  const t = normalize(text);
  const r = REPLIES[lang];
  if (DISTRESS.some((re) => re.test(t))) return { ok: false, reason: "distress", reply: r.distress };
  if (PERSONAL_DATA.some((re) => re.test(t))) return { ok: false, reason: "personal_data", reply: r.personal };
  if (BLOCKED_TOPICS.some((re) => re.test(t))) return { ok: false, reason: "topic", reply: r.topic };
  return { ok: true };
}

export function checkModelOutput(text: string, lang: Lang = "es"): SafetyVerdict {
  const t = normalize(text);
  if (BLOCKED_TOPICS.some((re) => re.test(t)) || /https?:\/\//.test(t)) {
    return { ok: false, reason: "topic", reply: REPLIES[lang].output };
  }
  return { ok: true };
}
