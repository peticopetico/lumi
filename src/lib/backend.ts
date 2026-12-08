"use client";

import { createClient } from "@aws-amplifygen3/backend-client-js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- sin tipos generados del esquema todavía
let client: ReturnType<typeof createClient<any>> | undefined;

/** Cliente del backend para el navegador. Llamar solo desde efectos o manejadores de eventos. */
export function backend() {
  if (!client) {
    client = createClient(
      process.env.AMPLIFY_BACKEND_URL!,
      process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!,
      { auth: { locale: "es" } },
    );
  }
  return client;
}

/** JWT de la sesión actual, para llamar a las rutas /api del propio servidor. */
export async function sessionToken(): Promise<string | null> {
  const { data } = await backend().auth.getSession();
  return data.session?.access_token ?? null;
}

export type AgeBand = "6-9" | "10-13" | "14-17";
export type SectionKey = "L" | "U" | "M" | "I" | "P" | "E" | "J";

export interface Child {
  id: number;
  nickname: string;
  age_band: AgeBand;
  sections: SectionKey[];
  daily_message_limit: number;
  voice_enabled?: boolean;
}

export const CHILD_KEY = "lumi.child";
