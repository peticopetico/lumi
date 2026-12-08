import type { AgeBand } from "./backend";

/** Tope de palabras por edad: un niño de 7 años no lee cuatro párrafos. */
export const WORD_CAP: Record<AgeBand, number> = { "6-9": 55, "10-13": 110, "14-17": 190 };

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

/**
 * Garantiza la longitud aunque el modelo no obedezca: conserva las primeras frases hasta el
 * tope y, si se recorta, mantiene la última pregunta para que la conversación siga viva.
 */
export function trimForAge(reply: string, band: AgeBand): string {
  const cap = WORD_CAP[band];
  if (words(reply) <= cap) return reply;

  // Trivia: la pregunta y sus opciones («A) …») van juntas y se conservan enteras.
  const opts = reply.match(/(?:^|\n)[^\n]*\n\s*A\)[\s\S]*$/);
  if (opts && opts.index !== undefined && opts.index > 0) {
    const tail = opts[0].trim();
    const head = trimForAgeCap(reply.slice(0, opts.index), Math.max(12, cap - words(tail)));
    return `${head}\n\n${tail}`.trim();
  }
  return trimForAgeCap(reply, cap);
}

function trimForAgeCap(reply: string, cap: number): string {
  if (words(reply) <= cap) return reply.trim();

  // Frases con su separador (mantiene los saltos de párrafo).
  const parts = reply.match(/[^.!?…]+[.!?…]+["»”)]*\s*|[^.!?…]+$/g) ?? [reply];
  const isQuestion = (s: string) => /\?["»”)]*\s*$/.test(s);
  // De las preguntas seguidas del final, la primera: suele ser la principal («¿Qué crees que pasará?»).
  let qi = parts.findLastIndex(isQuestion);
  while (qi > 0 && isQuestion(parts[qi - 1])) qi--;
  const lastQ = qi >= 0 ? parts[qi] : undefined;
  const budget = cap - (lastQ ? words(lastQ) : 0);

  let out = "";
  let used = 0;
  for (const p of parts) {
    if (p === lastQ) break;
    const w = words(p);
    if (used + w > budget && used > 0) break;
    out += p;
    used += w;
  }
  if (lastQ) out = out.trimEnd() + (out.trimEnd().endsWith("\n") ? "" : " ") + lastQ.trim();
  return out.replace(/\n{3,}/g, "\n\n").trim();
}
