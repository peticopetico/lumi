/**
 * Quita las repeticiones de Lumi. Los modelos pequeños, al pedirles una traducción entre
 * paréntesis, a veces copian la frase entera otra vez: «¿Sabes decir "red"? (¿Sabes decir "red"?)».
 * Leído en voz alta, Lumi lo dice todo dos veces.
 */

export const words = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .match(/[a-z0-9ñ]+/g) ?? [];

/** Parte de `part` que ya está en `seen` (0 a 1). */
export function overlap(part: string, seen: Set<string> | string) {
  const s = typeof seen === "string" ? new Set(words(seen)) : seen;
  const w = words(part);
  if (!w.length) return 0;
  return w.filter((x) => s.has(x)).length / w.length;
}

/**
 * Quita los paréntesis que repiten lo que ya se ha dicho y las frases duplicadas.
 * Un paréntesis corto de verdad útil (una traducción: «(rojo)», «(Me gustan las manzanas)») se queda.
 */
export function dropEchoes(text: string) {
  let out = text.replace(/\s*\(([^()\n]{12,})\)/g, (m, inner: string, at: number) => {
    const before = text.slice(0, at);
    // Paréntesis de 4 palabras o más que repite en su mayor parte lo anterior: eco.
    return words(inner).length >= 4 && overlap(inner, before) >= 0.6 ? "" : m;
  });
  // Frases repetidas (misma frase dos veces, aunque cambie la puntuación).
  const seen = new Set<string>();
  out = out
    .split(/(?<=[.!?…])\s+/)
    .filter((s) => {
      const k = words(s).join(" ");
      if (!k) return true;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .join(" ");
  return out.replace(/[ \t]{2,}/g, " ").trim();
}
