"use client";

/**
 * Cliente del backend de Amplify en el navegador (rol anónimo + sesión del adulto, siempre con RLS).
 * Amplify backend client in the browser (anonymous role + the adult's session, always under RLS).
 */
import { createClient } from "@aws-amplifygen3/backend-client-js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- sin tipos generados del esquema / no generated schema types yet
let client: ReturnType<typeof createClient<any>> | undefined;

/**
 * ES: Cliente único del backend. Llamar solo desde efectos o manejadores de eventos.
 * EN: Single backend client. Call only from effects or event handlers.
 */
export function backend() {
  client ??= createClient(process.env.AMPLIFY_BACKEND_URL!, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!, {
    auth: { locale: "es" },
  });
  return client;
}

/** ES: JWT de la sesión actual, o null. / EN: JWT of the current session, or null. */
export async function sessionToken(): Promise<string | null> {
  const { data } = await backend().auth.getSession();
  return data.session?.access_token ?? null;
}

/**
 * ES: Clave de sessionStorage con el perfil elegido en el panel (se borra al cerrar la pestaña).
 * EN: sessionStorage key holding the profile chosen in the dashboard (cleared when the tab closes).
 */
export const CHILD_KEY = "lumi.child";
