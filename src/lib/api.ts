"use client";

/**
 * Llamadas del navegador a las rutas /api de Lumi, con la sesión del adulto.
 * Browser calls to Lumi's /api routes, with the adult's session.
 */
import { sessionToken } from "./backend";

/** ES: No hay sesión: la pantalla debe volver al acceso. / EN: No session: the screen must go back to sign-in. */
export class NoSessionError extends Error {}

/**
 * ES: Llama a una ruta /api con el JWT de la sesión. Lanza NoSessionError si no hay sesión.
 * EN: Calls an /api route with the session JWT. Throws NoSessionError if there is no session.
 */
export async function callApi(path: string, body?: unknown, method = "POST"): Promise<Response> {
  const token = await sessionToken();
  if (!token) throw new NoSessionError();
  return fetch(path, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

/** ES: Un evento de una respuesta en streaming. / EN: One event of a streamed response. */
export interface StreamEvent {
  type: "start" | "transcript" | "text" | "audio" | "done" | "error";
  text?: string;
  data?: string;
  reply?: string;
  blocked?: boolean;
  stopped?: boolean;
  error?: string;
}

/**
 * ES: Lee una respuesta NDJSON (una línea JSON por evento) y llama a `onEvent` con cada evento según llega.
 * EN: Reads an NDJSON response (one JSON line per event) and calls `onEvent` with each event as it arrives.
 */
export async function readEvents(res: Response, onEvent: (e: StreamEvent) => void): Promise<void> {
  if (!res.body) return;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line) onEvent(JSON.parse(line) as StreamEvent);
    }
  }
}
