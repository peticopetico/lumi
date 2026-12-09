/**
 * Globos de la conversación y sus operaciones (funciones puras, sin estado).
 * Conversation bubbles and their operations (pure functions, no state).
 */

export interface Bubble {
  from: "child" | "lumi";
  text: string;
  /** ES: Lo cortó el filtro de seguridad. / EN: Cut by the safety filter. */
  blocked?: boolean;
  /** ES: Llegó por voz (se va completando en streaming). / EN: Arrived by voice (filled in while streaming). */
  voice?: boolean;
  /** ES: Respuestas tocables que Lumi propone para su pregunta. / EN: Tappable answers Lumi proposes for her question. */
  options?: string[];
}

/**
 * ES: Sustituye el último globo del niño (el «🎤 …» provisional) por lo que ha dicho.
 * EN: Replaces the child's last bubble (the temporary "🎤 …") with what they said.
 */
export function replaceLastChild(b: Bubble[], text: string): Bubble[] {
  const i = b.findLastIndex((x) => x.from === "child");
  return i < 0 ? b : b.map((x, j) => (j === i ? { ...x, text } : x));
}

/**
 * ES: Crea o actualiza el globo de Lumi de este turno de voz.
 * EN: Creates or updates Lumi's bubble for this voice turn.
 */
export function upsertVoiceReply(b: Bubble[], text: string, blocked: boolean): Bubble[] {
  const last = b.at(-1);
  if (last?.from === "lumi" && last.voice) return [...b.slice(0, -1), { ...last, text, blocked }];
  return [...b, { from: "lumi", text, blocked, voice: true }];
}

/**
 * ES: Posición de un globo en la elipse alrededor de Lumi (grados: 0 = derecha, 90 = abajo).
 * EN: Position of an orb on the ellipse around Lumi (degrees: 0 = right, 90 = down).
 */
export function place(deg: number, rx: number, ry: number): React.CSSProperties {
  const r = (deg * Math.PI) / 180;
  return { ["--x" as string]: `${Math.round(Math.cos(r) * rx)}px`, ["--y" as string]: `${Math.round(Math.sin(r) * ry)}px` };
}
