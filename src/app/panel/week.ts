/**
 * Resumen de los últimos 7 días por niño: lo que de verdad quiere saber una familia sin leer
 * cada mensaje. Función pura: recibe filas de messages y devuelve el resumen.
 * Summary of the last 7 days per child: what a family really wants to know without reading
 * every message. Pure function: takes messages rows and returns the summary.
 */
import type { Message, SectionKey } from "@/lib/types";

export interface Week {
  /** ES: Mensajes del niño. / EN: The child's messages. */
  total: number;
  /** ES: Mensajes por sección. / EN: Messages per section. */
  by: Partial<Record<SectionKey, number>>;
  /** ES: Cuántos fueron por voz. / EN: How many were by voice. */
  voice: number;
  /** ES: Intervenciones del filtro. / EN: Safety filter interventions. */
  blocked: number;
  /** ES: Días distintos con actividad. / EN: Distinct active days. */
  days: number;
}

/** ES: Columnas que necesita el resumen. / EN: Columns the summary needs. */
export const WEEK_COLUMNS = "child_id, section, role, blocked, via, created_at";
export type WeekRow = Pick<Message, "child_id" | "section" | "role" | "blocked" | "via" | "created_at">;

/** ES: Inicio de la ventana de 7 días, en ISO. / EN: Start of the 7-day window, as ISO. */
export const weekStart = () => new Date(Date.now() - 7 * 86_400_000).toISOString();

/**
 * ES: Agrupa las filas por niño. El filtro marca siempre la respuesta de Lumi (corte de entrada o de
 *     salida), así que las intervenciones se cuentan ahí, una vez por turno.
 * EN: Groups the rows by child. The filter always flags Lumi's reply (input or output cut), so
 *     interventions are counted there, once per turn.
 */
export function summarizeWeek(rows: WeekRow[]): Record<number, Week> {
  const out: Record<number, Week> = {};
  const days: Record<number, Set<string>> = {};
  for (const m of rows) {
    const w = (out[m.child_id] ??= { total: 0, by: {}, voice: 0, blocked: 0, days: 0 });
    if (m.role === "lumi") {
      if (m.blocked) w.blocked++;
      continue;
    }
    w.total++;
    w.by[m.section] = (w.by[m.section] ?? 0) + 1;
    if (m.via === "voice") w.voice++;
    (days[m.child_id] ??= new Set()).add(m.created_at.slice(0, 10));
  }
  for (const id in out) out[id].days = days[id]?.size ?? 0;
  return out;
}
