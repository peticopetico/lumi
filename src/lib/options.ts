/**
 * ES: Separa la línea «OPCIONES: a | b | c» que Lumi añade al final de su respuesta. El texto vuelve
 *     limpio (sin esa línea) y las opciones, saneadas: cortas, sin repetir y como mucho 3.
 * EN: Splits off the "OPTIONS: a | b | c" line Lumi adds at the end of her reply. The text comes back
 *     clean (without that line) and the options sanitised: short, no repeats and 3 at most.
 */
export function splitOptions(raw: string): { text: string; options: string[] } {
  // A veces la pega a la última frase en vez de ponerla en su línea: vale en cualquier sitio.
  // Sometimes it's glued to the last sentence instead of its own line: accepted anywhere.
  const m = raw.match(/\**\s*(?:OPCIONES|OPTIONS)\s*\**\s*:\s*([^\n]*)\s*$/i);
  if (!m || m.index === undefined) return { text: raw.replace(/\**\s*(?:OPCIONES|OPTIONS)\s*\**\s*:?\s*$/i, "").trim(), options: [] };
  const seen = new Set<string>();
  const options = m[1]
    .split("|")
    .map((o) => o.replace(/^[\s\d.)\-–•"«“]+|[\s"»”]+$/g, "").trim())
    .filter((o) => {
      const k = o.toLowerCase();
      if (!o || o.length > 40 || seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 3);
  return { text: raw.slice(0, m.index).trim(), options };
}
