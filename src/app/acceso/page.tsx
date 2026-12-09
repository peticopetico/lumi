"use client";

/**
 * Acceso de la familia: entrar, o crear cuenta con un código de invitación y el consentimiento del adulto.
 * Family sign-in: sign in, or create an account with an invite code and the adult's consent.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { backend } from "@/lib/backend";
import { useLang } from "@/components/LangProvider";
import { T } from "./texts";

/** ES: Versión del texto de consentimiento que acepta el adulto (se guarda con la cuenta). / EN: Version of the consent text the adult accepts (stored with the account). */
const CONSENT_VERSION = "beta-2026-12";

export default function Acceso() {
  const router = useRouter();
  const { lang } = useLang();
  const t = T[lang];
  // Por defecto, entrar; «?registro» abre el alta. / Sign-in by default; "?registro" opens sign-up.
  // Empieza en «Comprobando sesión…»: leer la URL no cambia lo pintado en el servidor. / Starts at "Checking session…": reading the URL does not change the server render.
  const [mode, setMode] = useState<"signin" | "signup">(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).has("registro") ? "signup" : "signin",
  );
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  /** ES: Error del backend a frase para la familia. / EN: Backend error to a family-friendly sentence. */
  const message = (err: { code?: string; status?: number } | null) => {
    if (!err) return "";
    if (err.status === 0) return t.offline;
    return (err.code && t.errors[err.code]) || t.generic;
  };

  // Con sesión abierta, directo al panel. / With an open session, straight to the dashboard.
  useEffect(() => {
    backend()
      .auth.getSession()
      .then(({ data }) => (data.session ? router.replace("/panel") : setChecking(false)));
  }, [router]);

  /** ES: Entra o crea la cuenta (alta vía /api/signup, que valida el código). / EN: Signs in or creates the account (sign-up via /api/signup, which checks the code). */
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim();
    const password = String(f.get("password"));
    const name = String(f.get("name") ?? "").trim();
    setBusy(true);
    try {
      if (mode === "signup") {
        if (f.get("adult") !== "on" || f.get("privacy") !== "on") {
          setError(t.checks);
          return;
        }
        // Beta privada: el alta la hace el servidor y solo con un código de invitación válido.
        const res = await fetch("/api/signup", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password, name, code: String(f.get("code") ?? "") }),
        }).catch(() => null);
        if (!res) return setError(message({ status: 0 }));
        if (!res.ok) {
          const d = (await res.json().catch(() => ({}))) as { error?: string };
          return setError(message({ code: d.error }));
        }
        const inn = await backend().auth.signIn.email({ email, password });
        if (inn.error) return setError(message(inn.error));
        const g = await backend()
          .from("guardians")
          .upsert({ display_name: name, is_adult_guardian: true, consent_version: CONSENT_VERSION });
        if (g.error) return setError(t.consent);
      } else {
        const inn = await backend().auth.signIn.email({ email, password });
        if (inn.error) return setError(message(inn.error));
      }
      router.replace("/panel");
    } finally {
      setBusy(false);
    }
  }

  if (checking) return <p className="p-10 text-center text-slate-400">{t.checking}</p>;

  return (
    <div className="mx-auto w-full max-w-md px-6 py-12">
      <h1 className="text-3xl font-extrabold text-aurora">{mode === "signup" ? t.titleUp : t.titleIn}</h1>
      <p className="mt-1 text-slate-300">{t.lead}</p>

      <form onSubmit={submit} className="card mt-6 space-y-4">
        {mode === "signup" && (
          <label className="block">
            <span className="text-sm font-semibold">{t.code}</span>
            <input
              name="code"
              required
              maxLength={32}
              placeholder="LUMI-XXXX-XXXX-XXXX-XXXX"
              className="input mt-1 font-mono uppercase tracking-wider"
              autoComplete="off"
              spellCheck={false}
            />
            <span className="mt-1 block text-xs text-slate-400">{t.codeNote}</span>
          </label>
        )}
        {mode === "signup" && (
          <label className="block">
            <span className="text-sm font-semibold">{t.name}</span>
            <input name="name" required maxLength={60} className="input mt-1" autoComplete="name" />
          </label>
        )}
        <label className="block">
          <span className="text-sm font-semibold">{t.email}</span>
          <input name="email" type="email" required className="input mt-1" autoComplete="email" />
        </label>
        <label className="block">
          <span className="text-sm font-semibold">{t.password}</span>
          <input
            name="password"
            type="password"
            required
            minLength={8}
            className="input mt-1"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
          />
        </label>

        {mode === "signup" && (
          <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.05] p-4 text-sm">
            <label className="flex gap-2">
              <input type="checkbox" name="adult" className="mt-1" />
              <span>{t.adult}</span>
            </label>
            <label className="flex gap-2">
              <input type="checkbox" name="privacy" className="mt-1" />
              <span>
                {t.privacyA}
                <Link href="/privacidad" className="underline" target="_blank">{t.privacyLink}</Link>
                {t.privacyB}
              </span>
            </label>
          </div>
        )}

        {error && <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}

        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? t.wait : mode === "signup" ? t.create : t.enter}
        </button>
      </form>

      <p className="mt-4 text-center text-sm">
        {mode === "signup" ? t.haveAccount : t.haveCode}
        <button
          type="button"
          className="font-bold text-aurora underline"
          onClick={() => {
            setError("");
            setMode(mode === "signup" ? "signin" : "signup");
          }}
        >
          {mode === "signup" ? t.enter : t.create}
        </button>
      </p>
    </div>
  );
}
