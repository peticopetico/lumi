"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { backend } from "@/lib/backend";

const CONSENT_VERSION = "beta-2026-12";

const ERRORS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Correo o contraseña incorrectos.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Ya existe una cuenta con ese correo. Inicia sesión.",
  PASSWORD_TOO_SHORT: "La contraseña debe tener al menos 8 caracteres.",
  INVALID_INVITE: "Ese código de invitación no es válido o ya se ha usado.",
  BAD_REQUEST: "Revisa los datos: correo, contraseña de 8 caracteres o más, nombre y código.",
};

function message(err: { code?: string; status?: number } | null) {
  if (!err) return "";
  if (err.status === 0) return "No se puede conectar con el servidor. Inténtalo de nuevo.";
  return (err.code && ERRORS[err.code]) || "Algo ha fallado. Inténtalo de nuevo.";
}

export default function Acceso() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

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
          setError("Para crear la cuenta tienes que confirmar las dos casillas.");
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
        if (g.error) return setError("No se pudo guardar el consentimiento. Inténtalo de nuevo.");
      } else {
        const inn = await backend().auth.signIn.email({ email, password });
        if (inn.error) return setError(message(inn.error));
      }
      router.replace("/panel");
    } finally {
      setBusy(false);
    }
  }

  if (checking) return <p className="p-10 text-center text-slate-400">Comprobando sesión…</p>;

  return (
    <div className="mx-auto w-full max-w-md px-6 py-12">
      <h1 className="text-3xl font-extrabold text-aurora">
        {mode === "signup" ? "Crear cuenta familiar" : "Entrar"}
      </h1>
      <p className="mt-1 text-slate-300">
        Solo para personas adultas. Los menores usan Lumi desde el perfil que les crees.
      </p>

      <form onSubmit={submit} className="card mt-6 space-y-4">
        {mode === "signup" && (
          <label className="block">
            <span className="text-sm font-semibold">Código de invitación</span>
            <input
              name="code"
              required
              maxLength={32}
              placeholder="LUMI-XXXX-XXXX-XXXX-XXXX"
              className="input mt-1 font-mono uppercase tracking-wider"
              autoComplete="off"
              spellCheck={false}
            />
            <span className="mt-1 block text-xs text-slate-400">Lumi está en beta privada: de momento solo se entra con invitación.</span>
          </label>
        )}
        {mode === "signup" && (
          <label className="block">
            <span className="text-sm font-semibold">Tu nombre</span>
            <input name="name" required maxLength={60} className="input mt-1" autoComplete="name" />
          </label>
        )}
        <label className="block">
          <span className="text-sm font-semibold">Correo electrónico</span>
          <input name="email" type="email" required className="input mt-1" autoComplete="email" />
        </label>
        <label className="block">
          <span className="text-sm font-semibold">Contraseña (mínimo 8 caracteres)</span>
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
              <span>Soy mayor de edad y madre, padre o tutor legal de los menores que usarán Lumi.</span>
            </label>
            <label className="flex gap-2">
              <input type="checkbox" name="privacy" className="mt-1" />
              <span>
                He leído la <Link href="/privacidad" className="underline" target="_blank">política de privacidad</Link> y
                autorizo el uso de Lumi por mis hijos/as bajo mi supervisión.
              </span>
            </label>
          </div>
        )}

        {error && <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}

        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? "Un momento…" : mode === "signup" ? "Crear cuenta" : "Entrar"}
        </button>
      </form>

      <p className="mt-4 text-center text-sm">
        {mode === "signup" ? "¿Ya tienes cuenta? " : "¿Aún no tienes cuenta? "}
        <button
          type="button"
          className="font-bold text-aurora underline"
          onClick={() => {
            setError("");
            setMode(mode === "signup" ? "signin" : "signup");
          }}
        >
          {mode === "signup" ? "Entrar" : "Crear cuenta"}
        </button>
      </p>
    </div>
  );
}
