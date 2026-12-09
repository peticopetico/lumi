/** Idiomas de Lumi. Se elige con el botón ES / EN y se recuerda en una cookie. */
export type Lang = "es" | "en";

export const LANGS: Lang[] = ["es", "en"];
export const LANG_COOKIE = "lumi_lang";

/** Valor de la cookie, o el idioma preferido del navegador (cabecera Accept-Language) la primera vez. */
export function pickLang(cookie?: string | null, acceptLanguage?: string | null): Lang {
  if (cookie === "es" || cookie === "en") return cookie;
  const first = (acceptLanguage ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  return first.startsWith("en") ? "en" : "es";
}

/** Valida el idioma que envía el navegador a la API: cualquier otro valor se trata como castellano. */
export const asLang = (v: unknown): Lang => (v === "en" ? "en" : "es");

/** Formato de fecha y hora por idioma. */
export const LOCALE: Record<Lang, string> = { es: "es-ES", en: "en-GB" };
