/**
 * Idiomas de Lumi. Se eligen con el botón ES / EN y se recuerdan en una cookie.
 * Lumi's languages. Chosen with the ES / EN button and remembered in a cookie.
 */
export type Lang = "es" | "en";

export const LANGS: Lang[] = ["es", "en"];
export const LANG_COOKIE = "lumi_lang";

/**
 * ES: Valor de la cookie o, la primera vez, el idioma preferido del navegador (Accept-Language).
 * EN: The cookie value or, the first time, the browser's preferred language (Accept-Language).
 */
export function pickLang(cookie?: string | null, acceptLanguage?: string | null): Lang {
  if (cookie === "es" || cookie === "en") return cookie;
  const first = (acceptLanguage ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  return first.startsWith("en") ? "en" : "es";
}

/** ES: Valida el idioma que llega a la API: cualquier otro valor es castellano. / EN: Validates the language sent to the API: any other value means Spanish. */
export const asLang = (v: unknown): Lang => (v === "en" ? "en" : "es");

/** ES: Formato de fecha y hora por idioma. / EN: Date and time format per language. */
export const LOCALE: Record<Lang, string> = { es: "es-ES", en: "en-GB" };
