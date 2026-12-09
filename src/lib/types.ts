/**
 * Tipos del dominio de Lumi, comunes al servidor y al navegador (reflejan las tablas de migrations/).
 * Lumi's domain types, shared by server and browser (they mirror the tables in migrations/).
 */

/** ES: Franja de edad del perfil. / EN: Profile age band. */
export type AgeBand = "6-9" | "10-13" | "14-17";

/**
 * ES: Sección: L Lectura, U Universo, M Magia, I Ingenio, P Idiomas, E Educación, J Juegos.
 * EN: Section: L Reading, U Universe, M Magic, I Wits, P Languages, E School quiz, J Games.
 */
export type SectionKey = "L" | "U" | "M" | "I" | "P" | "E" | "J";

/** ES: Perfil infantil (tabla children). / EN: Child profile (children table). */
export interface Child {
  id: number;
  nickname: string;
  age_band: AgeBand;
  sections: SectionKey[];
  daily_message_limit: number;
  voice_enabled?: boolean;
}

/** ES: Columnas de Child, para los select. / EN: Child's columns, for selects. */
export const CHILD_COLUMNS = "id, nickname, age_band, sections, daily_message_limit, voice_enabled";

/** ES: Mensaje del historial (tabla messages). / EN: History message (messages table). */
export interface Message {
  id: number;
  child_id: number;
  section: SectionKey;
  role: "child" | "lumi";
  content: string;
  blocked: boolean;
  via: "text" | "voice";
  created_at: string;
}
