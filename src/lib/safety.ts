// Capa de seguridad propia de Lumi v0.1 (sin coste). En v0.2 se añade Amazon Bedrock Guardrails encima.
// Funciona en los dos sentidos: lo que escribe el menor y lo que responde el modelo.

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
];

// Señales de que el menor está en apuros: además de bloquear, se le orienta hacia un adulto.
const DISTRESS: RegExp[] = [
  /\b(suicid\w*|matarme|quitarme la vida|autolesion\w*|hacerme dano|cortarme las venas|me pegan|abusan de mi|me acosan|acoso)\b/,
];

// Datos personales que un menor no debe compartir con una IA.
const PERSONAL_DATA: RegExp[] = [
  /\b\d{9}\b/, // teléfono
  /\b[\w.+-]+@[\w-]+\.[\w.]+\b/, // email
  /\b\d{8}[a-z]\b/, // DNI
  /\b(calle|avenida|avda|plaza|c\/)\s+\w+/, // dirección
  /\b(mi contrasena|mi password|mi clave)\b/,
];

export type SafetyVerdict =
  | { ok: true }
  | { ok: false; reason: "topic" | "distress" | "personal_data"; reply: string };

export function checkChildInput(text: string): SafetyVerdict {
  const t = normalize(text);
  if (DISTRESS.some((r) => r.test(t))) {
    return {
      ok: false,
      reason: "distress",
      reply:
        "Gracias por contármelo. Esto es muy importante y mereces ayuda de verdad: habla ahora con tu madre, tu padre o un adulto de confianza. En España también puedes llamar gratis al 116 111, el teléfono de ayuda a niños y adolescentes.",
    };
  }
  if (PERSONAL_DATA.some((r) => r.test(t))) {
    return {
      ok: false,
      reason: "personal_data",
      reply:
        "¡Ojo! Eso parece un dato personal (teléfono, correo, dirección o contraseña). Es mejor no compartirlo con nadie en internet, tampoco conmigo. ¿Seguimos con otra pregunta?",
    };
  }
  if (BLOCKED_TOPICS.some((r) => r.test(t))) {
    return {
      ok: false,
      reason: "topic",
      reply:
        "De ese tema es mejor que hables con un adulto de confianza. ¿Te apetece que leamos un cuento, exploremos el universo o resolvamos un acertijo?",
    };
  }
  return { ok: true };
}

export function checkModelOutput(text: string): SafetyVerdict {
  const t = normalize(text);
  if (BLOCKED_TOPICS.some((r) => r.test(t)) || /https?:\/\//.test(t)) {
    return {
      ok: false,
      reason: "topic",
      reply: "Mmm, mejor cambiemos de tema. ¿Quieres un acertijo o una historia?",
    };
  }
  return { ok: true };
}
