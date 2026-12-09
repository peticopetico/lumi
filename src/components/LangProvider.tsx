"use client";

import { createContext, useContext, useState } from "react";
import { useRouter } from "next/navigation";
import { LANG_COOKIE, type Lang } from "@/lib/i18n";

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: "es", setLang: () => {} });

/**
 * ES: Idioma de la interfaz. El servidor lo decide (cookie) y aquí se cambia sin recargar la página:
 *     se guarda la cookie y se vuelven a pintar las páginas de servidor (portada, privacidad).
 * EN: Interface language. The server decides it (cookie) and here it changes without reloading:
 *     the cookie is saved and server pages (home, privacy) are re-rendered.
 */
export function LangProvider({ initial, children }: { initial: Lang; children: React.ReactNode }) {
  const router = useRouter();
  const [lang, set] = useState<Lang>(initial);
  const setLang = (l: Lang) => {
    if (l === lang) return;
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = l;
    set(l);
    router.refresh();
  };
  return <Ctx.Provider value={{ lang, setLang }}>{children}</Ctx.Provider>;
}

/** ES: Idioma actual y cómo cambiarlo. / EN: Current language and how to change it. */
export const useLang = () => useContext(Ctx);
