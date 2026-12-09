/**
 * Clientes del backend para el servidor (nunca se importan desde el navegador).
 * Backend clients for the server (never imported from the browser).
 */
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { createServerAdmin } from "@aws-amplifygen3/auth-js/server";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";

const URL = () => process.env.AMPLIFY_BACKEND_URL!;

/**
 * ES: Cliente con la sesión del adulto: cada consulta pasa por RLS, así que solo ve lo suyo.
 * EN: Client with the adult's session: every query goes through RLS, so it only sees their own data.
 */
export function userDb(token: string) {
  return createClient(URL(), process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!, { webTokenProvider: () => token });
}

/**
 * ES: Cliente service_role (firma SigV4 con el rol del servidor): se salta RLS. Solo para invitaciones.
 * EN: service_role client (SigV4-signed with the server role): bypasses RLS. Only for invitations.
 */
export function serviceDb() {
  return createClient(URL(), { awsCredentialsProvider: fromNodeProviderChain() });
}

/** ES: Administración de usuarios (alta y baja de cuentas). / EN: User administration (creating and deleting accounts). */
export function authAdmin() {
  return createServerAdmin({ baseUrl: `${URL()}/auth` });
}

export type UserDb = ReturnType<typeof userDb>;
