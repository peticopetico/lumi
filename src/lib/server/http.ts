/**
 * Ayudas HTTP comunes a todas las rutas /api.
 * HTTP helpers shared by every /api route.
 */
import { LANG_COOKIE, pickLang, type Lang } from "../i18n";

/** ES: Respuesta JSON con su código. / EN: JSON response with its status code. */
export const json = (body: unknown, status = 200) => Response.json(body, { status });

/** ES: JWT de la cabecera «Authorization: Bearer …», o null. / EN: JWT from the "Authorization: Bearer …" header, or null. */
export function bearer(request: Request): string | null {
  return request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || null;
}

/** ES: Idioma de la petición, por la cookie o el navegador. / EN: Request language, from the cookie or the browser. */
export function requestLang(request: Request): Lang {
  const cookie = request.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${LANG_COOKIE}=(\\w+)`))?.[1];
  return pickLang(cookie, request.headers.get("accept-language"));
}

/** ES: Cuerpo JSON como objeto, o null si no es JSON válido. / EN: JSON body as an object, or null if it isn't valid JSON. */
export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * ES: Respuesta en streaming, una línea JSON por evento (NDJSON). Así la primera frase de Lumi
 *     suena en ~2 s, sin esperar a la respuesta entera.
 * EN: Streaming response, one JSON line per event (NDJSON). This way Lumi's first sentence plays
 *     in ~2 s, without waiting for the whole reply.
 */
export function ndjson(run: (send: (event: unknown) => void) => Promise<void>): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: unknown) => controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      try {
        await run(send);
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
