"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { backend } from "@/lib/backend";
import { useLang } from "@/components/LangProvider";
import type { Lang } from "@/lib/i18n";

const CONSENT_VERSION = "beta-2026-12";

const T = {
  es: {
    errors: {
      INVALID_EMAIL_OR_PASSWORD: "Correo o contraseña incorrectos.",
      USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Ya existe una cuenta con ese correo. Inicia sesión.",
      PASSWORD_TOO_SHORT: "La contraseña debe tener al menos 8 caracteres.",
      INVALID_INVITE: "Ese código de invitación no es válido o ya se ha usado.",
      BAD_REQUEST: "Revisa los datos: correo, contraseña de 8 caracteres o más, nombre y código.",
    } as Record<string, string>,
    offline: "No se puede conectar con el servidor. Inténtalo de nuevo.",
    generic: "Algo ha fallado. Inténtalo de nuevo.",
    checks: "Para crear la cuenta tienes que confirmar las dos casillas.",
    consent: "No se pudo guardar el consentimiento. Inténtalo de nuevo.",
    checking: "Comprobando sesión…",
    titleUp: "Crear cuenta familiar",
    titleIn: "Entrar",
    lead: "Solo para personas adultas. Los menores usan Lumi desde el perfil que les crees.",
    code: "Código de invitación",
    codeNote: "Lumi está en beta privada: de momento solo se entra con invitación.",
    name: "Tu nombre",
    email: "Correo electrónico",
    password: "Contraseña (mínimo 8 caracteres)",
    adult: "Soy mayor de edad y madre, padre o tutor legal de los menores que usarán Lumi.",
    privacyA: "He leído la ",
    privacyLink: "política de privacidad",
    privacyB: " y autorizo el uso de Lumi por mis hijos/as bajo mi supervisión.",
    wait: "Un momento…",
    create: "Crear cuenta",
    enter: "Entrar",
    haveAccount: "¿Ya tienes cuenta? ",
    haveCode: "¿Tienes un código de invitación? ",
  },
  en: {
    errors: {
      INVALID_EMAIL_OR_PASSWORD: "Wrong email or password.",
      USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "There's already an account with that email. Please sign in.",
      PASSWORD_TOO_SHORT: "The password must have at least 8 characters.",
      INVALID_INVITE: "That invitation code isn't valid or has already been used.",
      BAD_REQUEST: "Please check your details: email, a password of 8 characters or more, name and code.",
    } as Record<string, string>,
    offline: "Can't connect to the server. Please try again.",
    generic: "Something went wrong. Please try again.",
    checks: "To create the account you need to tick both boxes.",
    consent: "Your consent couldn't be saved. Please try again.",
    checking: "Checking your session…",
    titleUp: "Create a family account",
    titleIn: "Sign in",
    lead: "For adults only. Children use Lumi from the profile you create for them.",
    code: "Invitation code",
    codeNote: "Lumi is in private beta: for now you can only join with an invitation.",
    name: "Your name",
    email: "Email",
    password: "Password (at least 8 characters)",
    adult: "I am an adult and the mother, father or legal guardian of the children who will use Lumi.",
    privacyA: "I have read the ",
    privacyLink: "privacy policy",
    privacyB: " and I allow my children to use Lumi under my supervision.",
    wait: "Just a moment…",
    create: "Create account",
    enter: "Sign in",
    haveAccount: "Already have an account? ",
    haveCode: "Have an invitation code? ",
  },
} satisfies Record<Lang, unknown>;

export default function Acceso() {
  const router = useRouter();
  const { lang } = useLang();
  const t = T[lang];
  // Por defecto, entrar: quien vuelve no tiene que buscar el acceso. «?registro» abre el alta.
  // La pantalla empieza en «Comprobando sesión…», así que leer la URL al iniciar no cambia lo pintado en el servidor.
  const [mode, setMode] = useState<"signin" | "signup">(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).has("registro") ? "signup" : "signin",
  );
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const message = (err: { code?: string; status?: number } | null) => {
    if (!err) return "";
    if (err.status === 0) return t.offline;
    return (err.code && t.errors[err.code]) || t.generic;
  };

  useEffect(() => {
    backend()
      .auth.getSession()
      .then(({ data }) => (data.session ? router.replace("/panel") : setChecking(false)));
  }, [router]);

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
