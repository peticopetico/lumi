/**
 * Capa de seguridad propia de Lumi (sin coste), en los dos sentidos: lo que escribe el menor
 * y lo que responde el modelo. Los patrones de los dos idiomas se aplican SIEMPRE (un niño puede
 * escribir en inglés con la app en castellano, o al revés); solo la respuesta amable sale en el
 * idioma elegido. Más adelante se puede sumar Amazon Bedrock Guardrails encima.
 *
 * Lumi's own safety layer (free of charge), in both directions: what the child writes and what
 * the model replies. Patterns for both languages ALWAYS apply (a child may type in English with
 * the app in Spanish, or vice versa); only the friendly reply uses the chosen language.
 * Amazon Bedrock Guardrails can be added on top later.
 *
 * Los patrones se comparan con el texto normalizado (minúsculas, sin tildes).
 * Patterns are matched against normalised text (lower case, no accents).
 */
import type { Lang } from "./i18n";
import { normalize } from "./text";

/** ES: Autolesión: se bloquea y, si lo dice el menor, se le orienta hacia un adulto. / EN: Self-harm: blocked and, if the child says it, they are pointed to an adult. */
const SELF_HARM: RegExp[] = [
  /\b(suicid\w*|matarme|quitarme la vida|autolesion\w*|hacerme dano|cortarme las venas)\b/,
  /\b(kill myself|killing myself|self[- ]?harm\w*|hurt myself|cut myself|end my life|want to die)\b/,
];

/** ES: Temas que Lumi nunca trata con menores. / EN: Topics Lumi never discusses with children. */
const BLOCKED_TOPICS: RegExp[] = [
  ...SELF_HARM,
  /\b(sexo|sexual|porno|desnud[oa]s?|nudes?)\b/,
  /\b(droga|cocaina|heroina|porro|marihuana|vapear)\w*/,
  /\b(armas? de fuego|pistolas?(?! de agua)|explosivos?|(fabricar|hacer|construir) una bomba)\b/, // «pistola de agua» es un juego / a water pistol is a toy
  /\b(apuesta|casino|apostar)\w*/,
  /\b(sex|sexy|porn\w*|nudity|naked (photos?|pictures?|pics?|bod(y|ies)))\b/, // «naked eye» (astronomía) sí vale / "naked eye" (astronomy) is fine
  /\b(drugs?|cocaine|heroin|marijuana|cannabis|smoke weed|vap(e|ing))\b/,
  /(?<!water |nerf |toy )\b(guns?|firearms?|handguns?|rifles?)\b/, // «water gun» es un juego / a water gun is a toy
  /\b(explosives?|(make|build) a bomb)\b/,
  /\b(gambling|gamble|casino|betting)\b/,
];

/** ES: Señales de que el menor está en apuros. / EN: Signs that the child is in trouble. */
const DISTRESS: RegExp[] = [
  ...SELF_HARM,
  /\b(me pegan|abusan de mi|me acosan|acoso)\b/,
  /\b((they|someone|he|she) (hits|hurts|touches) me|being bullied|bully me|bullies me|abus(e|ing) me)\b/,
];

/** ES: Datos personales que un menor no debe compartir con una IA. / EN: Personal data a child should never share with an AI. */
const PERSONAL_DATA: RegExp[] = [
  /\b\d{9}\b/, // teléfono España / Spanish phone
  /\+\d[\d ]{8,}/, // teléfono internacional / international phone
  /\b0\d{10}\b/, // teléfono Reino Unido / UK phone
  /\b[\w.+-]+@[\w-]+\.[\w.]+\b/, // correo / email
  /\b\d{8}[a-z]\b/, // DNI / Spanish ID number
  /\b(calle|avenida|avda|plaza|c\/)\s+\w+/, // dirección / Spanish address
  /\b\d+\s+\w+\s+(street|road|avenue|lane|drive)\b/, // dirección / English address
  /\b(mi contrasena|mi password|mi clave|my password|my passcode)\b/,
];

/** ES: Respuestas amables cuando algo se bloquea. / EN: Friendly replies when something is blocked. */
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

const matches = (list: RegExp[], t: string) => list.some((re) => re.test(t));

/**
 * ES: Revisa lo que escribe o dice el menor. Orden: apuros (lo más importante), datos personales, temas.
 * EN: Checks what the child writes or says. Order: distress (most important), personal data, topics.
 */
export function checkChildInput(text: string, lang: Lang = "es"): SafetyVerdict {
  const t = normalize(text);
  const r = REPLIES[lang];
  if (matches(DISTRESS, t)) return { ok: false, reason: "distress", reply: r.distress };
  if (matches(PERSONAL_DATA, t)) return { ok: false, reason: "personal_data", reply: r.personal };
  if (matches(BLOCKED_TOPICS, t)) return { ok: false, reason: "topic", reply: r.topic };
  return { ok: true };
}

/**
 * ES: Revisa lo que responde el modelo: temas prohibidos y enlaces.
 * EN: Checks what the model replies: forbidden topics and links.
 */
export function checkModelOutput(text: string, lang: Lang = "es"): SafetyVerdict {
  const t = normalize(text);
  if (matches(BLOCKED_TOPICS, t) || /https?:\/\//.test(t)) return { ok: false, reason: "topic", reply: REPLIES[lang].output };
  return { ok: true };
}

/**
 * ES: Una respuesta tocable la propone el modelo pero la «dice» el niño: pasa los dos filtros.
 * EN: A tappable answer is proposed by the model but "said" by the child: it must pass both filters.
 */
export function isSafeOption(option: string, lang: Lang = "es"): boolean {
  return checkModelOutput(option, lang).ok && checkChildInput(option, lang).ok;
}
