"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LANGS } from "@/lib/i18n";
import { useLang } from "./LangProvider";
import { LumiLogo } from "./LumiLogo";

/** ES: Textos de la barra. / EN: Bar texts. */
const T = {
  es: { beta: "Versión beta: Lumi es una IA y puede equivocarse. Uso siempre con supervisión de un adulto.", signin: "Entrar", lang: "Idioma", home: "Inicio de Lumi" },
  en: { beta: "Beta version: Lumi is an AI and can make mistakes. Always use it with adult supervision.", signin: "Sign in", lang: "Language", home: "Lumi home" },
};

/** ES: Barra superior en todas las páginas: aviso de beta, logo, acceso directo e idioma. / EN: Top bar on every page: beta notice, logo, sign-in shortcut and language. */
export function TopBar() {
  const { lang, setLang } = useLang();
  const path = usePathname();
  const t = T[lang];
  // En la pantalla de Lumi el niño no necesita el botón de entrar (ya hay sesión).
  const showSignIn = path === "/" || path === "/privacidad";
  return (
    <header>
      {/* Una sola línea siempre: la pantalla de chat descuenta su altura exacta. */}
      <div className="truncate border-b border-white/10 bg-white/[0.04] px-2 py-1 text-center text-xs leading-4 text-indigo-200/80 backdrop-blur" title={t.beta}>
        {t.beta}
      </div>
      <nav className="mx-auto flex h-12 w-full max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" aria-label={t.home} className="text-2xl font-black">
          <LumiLogo />
        </Link>
        <div className="flex items-center gap-2">
          {showSignIn && (
            <Link href="/acceso" className="btn-ghost !px-4 !py-1.5 text-sm">
              {t.signin}
            </Link>
          )}
          <div role="group" aria-label={t.lang} className="flex overflow-hidden rounded-full border border-white/20 text-xs font-extrabold">
            {LANGS.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                aria-pressed={lang === l}
                lang={l}
                title={l === "es" ? "Castellano" : "English"}
                className={`px-3 py-1.5 transition ${lang === l ? "bg-white/90 text-indigo-950" : "text-slate-300 hover:bg-white/10"}`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </nav>
    </header>
  );
}
