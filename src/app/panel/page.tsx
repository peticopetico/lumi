"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { backend, CHILD_KEY, type AgeBand, type Child, type SectionKey } from "@/lib/backend";
import { AGE_BANDS, SECTIONS } from "@/lib/sections";

interface Msg {
  id: number;
  child_id: number;
  section: SectionKey;
  role: "child" | "lumi";
  content: string;
  blocked: boolean;
  via: "text" | "voice";
  created_at: string;
}

interface Week {
  total: number;
  by: Partial<Record<SectionKey, number>>;
  voice: number;
  blocked: number;
  days: number;
}

/** Resumen de los últimos 7 días: lo que de verdad quiere saber una familia, sin leer cada mensaje. */
function WeekSummary({ w }: { w?: Week }) {
  if (!w || w.total === 0) {
    return <p className="mt-4 text-sm text-slate-400">Esta semana todavía no ha hablado con Lumi.</p>;
  }
  const keys = (Object.keys(SECTIONS) as SectionKey[]).filter((k) => w.by[k]);
  return (
    <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Últimos 7 días</span>
        <span className="text-sm text-slate-300">
          <b className="text-white">{w.total}</b> preguntas · {w.days} {w.days === 1 ? "día" : "días"} activo
        </span>
      </div>
      <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
        {keys.map((k) => (
          <span key={k} style={{ width: `${((w.by[k] ?? 0) / w.total) * 100}%`, background: SECTIONS[k].hex }} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-300">
        {keys.map((k) => (
          <span key={k}>
            <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: SECTIONS[k].hex }} />
            {SECTIONS[k].name} {Math.round(((w.by[k] ?? 0) / w.total) * 100)}%
          </span>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-400">
        {w.voice > 0 && <span>🎤 {w.voice} por voz</span>}
        <span className={w.blocked ? "text-amber-300" : ""}>
          🛡️ {w.blocked ? `${w.blocked} ${w.blocked === 1 ? "intervención" : "intervenciones"} del filtro (míralas en el historial)` : "Sin intervenciones del filtro"}
        </span>
      </div>
    </div>
  );
}

export default function Panel() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [guardian, setGuardian] = useState("");
  const [children, setChildren] = useState<Child[]>([]);
  const [history, setHistory] = useState<{ child: Child; msgs: Msg[] } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [week, setWeek] = useState<Record<number, Week>>({});

  const load = useCallback(async () => {
    const { data } = await backend()
      .from("children")
      .select("id, nickname, age_band, sections, daily_message_limit, voice_enabled")
      .order("created_at");
    setChildren((data as Child[]) ?? []);
    const since = new Date(Date.now() - 7 * 86400000).toISOString();
    const { data: rows } = await backend()
      .from("messages")
      .select("child_id, section, role, blocked, via, created_at")
      .gte("created_at", since)
      .limit(10000);
    const out: Record<number, Week> = {};
    const days: Record<number, Set<string>> = {};
    for (const m of (rows as Pick<Msg, "child_id" | "section" | "role" | "blocked" | "via" | "created_at">[]) ?? []) {
      const w = (out[m.child_id] ??= { total: 0, by: {}, voice: 0, blocked: 0, days: 0 });
      // El filtro marca siempre la respuesta de Lumi (corte de entrada o de salida): se cuenta ahí, una vez.
      if (m.role === "lumi") {
        if (m.blocked) w.blocked++;
        continue;
      }
      w.total++;
      w.by[m.section] = (w.by[m.section] ?? 0) + 1;
      if (m.via === "voice") w.voice++;
      (days[m.child_id] ??= new Set()).add(m.created_at.slice(0, 10));
    }
    for (const id in out) out[id].days = days[id].size;
    setWeek(out);
  }, []);

  useEffect(() => {
    (async () => {
      const { data } = await backend().auth.getSession();
      if (!data.session) return router.replace("/acceso");
      const g = await backend().from("guardians").select("display_name").maybeSingle();
      setGuardian((g.data as { display_name: string } | null)?.display_name ?? data.session.user.name ?? "");
      await load();
      setReady(true);
    })();
  }, [router, load]);

  async function addChild(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const form = e.currentTarget;
    const f = new FormData(form);
    const sections = (Object.keys(SECTIONS) as SectionKey[]).filter((k) => f.get(`s_${k}`) === "on");
    if (sections.length === 0) return setError("Activa al menos una sección.");
    setBusy(true);
    const { error } = await backend()
      .from("children")
      .insert({
        nickname: String(f.get("nickname")).trim(),
        age_band: f.get("age_band") as AgeBand,
        sections,
        daily_message_limit: Number(f.get("limit")),
      });
    setBusy(false);
    if (error) return setError("No se pudo crear el perfil. Revisa los datos.");
    form.reset();
    await load();
  }

  async function removeChild(c: Child) {
    if (!window.confirm(`¿Borrar el perfil de ${c.nickname} y todo su historial? No se puede deshacer.`)) return;
    await backend().from("children").delete().eq("id", c.id);
    if (history?.child.id === c.id) setHistory(null);
    await load();
  }

  async function showHistory(c: Child) {
    const { data } = await backend()
      .from("messages")
      .select("id, child_id, section, role, content, blocked, via, created_at")
      .eq("child_id", c.id)
      .order("created_at", { ascending: false })
      .limit(200);
    setHistory({ child: c, msgs: ((data as Msg[]) ?? []).reverse() });
  }

  async function clearHistory(c: Child) {
    if (!window.confirm(`¿Borrar todo el historial de ${c.nickname}? No se puede deshacer.`)) return;
    await backend().from("messages").delete().eq("child_id", c.id);
    await showHistory(c);
  }

  async function toggleVoice(c: Child) {
    const on = !c.voice_enabled;
    if (
      on &&
      !window.confirm(
        [
          `¿Permitir que ${c.nickname} hable con Lumi por voz?`,
          "",
          "• Su voz se envía a Amazon Bedrock (servidores en la UE, Estocolmo) solo para entenderla y responder.",
          "• El audio NO se guarda: solo queda el texto de la conversación en este historial.",
          "• Las respuestas pasan el mismo filtro de seguridad que el chat escrito.",
          "• Puedes desactivarlo cuando quieras.",
        ].join("\n"),
      )
    )
      return;
    const { error } = await backend().from("children").update({ voice_enabled: on }).eq("id", c.id);
    if (error) return setError("No se pudo cambiar el permiso de voz.");
    await load();
  }

  async function toggleSection(c: Child, k: SectionKey) {
    const next = c.sections.includes(k) ? c.sections.filter((x) => x !== k) : [...c.sections, k];
    if (next.length === 0) return setError("Cada perfil necesita al menos una sección.");
    const order = Object.keys(SECTIONS) as SectionKey[];
    const sections = order.filter((x) => next.includes(x));
    const { error } = await backend().from("children").update({ sections }).eq("id", c.id);
    if (error) return setError("No se pudieron cambiar las secciones.");
    setError("");
    await load();
  }

  function openLumi(c: Child) {
    sessionStorage.setItem(CHILD_KEY, JSON.stringify(c));
    router.push("/lumi");
  }

  async function deleteAccount() {
    const ok = window.confirm(
      [
        "¿Borrar tu cuenta de Lumi para siempre?",
        "",
        "Se eliminarán al momento tu cuenta, todos los perfiles y todos los historiales.",
        "No se puede deshacer.",
      ].join("\n"),
    );
    if (!ok) return;
    const { data } = await backend().auth.getSession();
    const res = await fetch("/api/account", {
      method: "DELETE",
      headers: { authorization: `Bearer ${data.session?.access_token ?? ""}` },
    });
    if (!res.ok) return setError("No se pudo borrar la cuenta. Inténtalo de nuevo.");
    sessionStorage.removeItem(CHILD_KEY);
    await backend().auth.signOut().catch(() => undefined);
    router.replace("/");
  }

  async function signOut() {
    await backend().auth.signOut();
    router.replace("/");
  }

  if (!ready) return <p className="p-10 text-center text-slate-400">Cargando tu panel…</p>;

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-aurora">Panel familiar</h1>
          <p className="text-slate-300">Hola{guardian ? `, ${guardian}` : ""}. Aquí decides cómo usan Lumi.</p>
        </div>
        <button onClick={signOut} className="btn-ghost">Cerrar sesión</button>
      </div>

      <section className="mt-8 grid gap-4 md:grid-cols-2">
        {children.length === 0 && (
          <p className="card text-slate-300">Todavía no hay perfiles. Crea el primero con el formulario.</p>
        )}
        {children.map((c) => (
          <div key={c.id} className="card">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold">{c.nickname}</h2>
                <p className="text-sm text-slate-400">
                  {AGE_BANDS[c.age_band].label} · {c.daily_message_limit} mensajes al día
                </p>
                <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm">
                  <input type="checkbox" checked={!!c.voice_enabled} onChange={() => toggleVoice(c)} />
                  🎤 Permitir hablar por voz
                </label>
              </div>
              <div className="flex flex-wrap justify-end gap-1" aria-label="Secciones (toca para activar o desactivar)">
                {(Object.keys(SECTIONS) as SectionKey[]).map((k) => {
                  const on = c.sections.includes(k);
                  return (
                    <button
                      key={k}
                      onClick={() => toggleSection(c, k)}
                      title={`${SECTIONS[k].name}: ${on ? "activada (tocar para quitar)" : "desactivada (tocar para activar)"}`}
                      aria-pressed={on}
                      className={`grid h-9 w-9 place-items-center rounded-full border text-lg transition ${
                        on ? "border-white/30 bg-white/10" : "border-transparent opacity-30 grayscale hover:opacity-60"
                      }`}
                    >
                      {SECTIONS[k].emoji}
                    </button>
                  );
                })}
              </div>
            </div>
            <WeekSummary w={week[c.id]} />
            <div className="mt-4 flex flex-wrap gap-2">
              <button onClick={() => openLumi(c)} className="btn-primary">Abrir Lumi</button>
              <button onClick={() => showHistory(c)} className="btn-ghost">Ver historial</button>
              <button onClick={() => removeChild(c)} className="btn-ghost text-rose-300">Borrar perfil</button>
            </div>
          </div>
        ))}
      </section>

      <form onSubmit={addChild} className="card mt-8 grid gap-4 md:grid-cols-2">
        <h2 className="text-xl font-bold md:col-span-2">Nuevo perfil infantil</h2>
        <label className="block">
          <span className="text-sm font-semibold">Alias (no uses su nombre real completo)</span>
          <input name="nickname" required maxLength={30} className="input mt-1" placeholder="Ej.: Estrellita" />
        </label>
        <label className="block">
          <span className="text-sm font-semibold">Edad</span>
          <select name="age_band" className="input mt-1" defaultValue="6-9">
            {Object.entries(AGE_BANDS).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
        </label>
        <fieldset className="md:col-span-2">
          <legend className="text-sm font-semibold">Secciones permitidas</legend>
          <div className="mt-2 flex flex-wrap gap-3">
            {Object.values(SECTIONS).map((s) => (
              <label key={s.letter} className={`flex items-center gap-2 rounded-full border-2 px-4 py-1.5 ${s.color}`}>
                <input type="checkbox" name={`s_${s.letter}`} defaultChecked />
                {s.emoji} {s.name}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block">
          <span className="text-sm font-semibold">Mensajes al día</span>
          <input name="limit" type="number" min={5} max={200} defaultValue={40} className="input mt-1" />
        </label>
        <div className="flex items-end">
          <button type="submit" disabled={busy} className="btn-primary w-full">Crear perfil</button>
        </div>
        {error && <p role="alert" className="text-sm text-rose-300 md:col-span-2">{error}</p>}
      </form>

      {history && (
        <section className="card mt-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold">Historial de {history.child.nickname}</h2>
            <div className="flex gap-2">
              <button onClick={() => clearHistory(history.child)} className="btn-ghost text-rose-300">Borrar historial</button>
              <button onClick={() => setHistory(null)} className="btn-ghost">Cerrar</button>
            </div>
          </div>
          {history.msgs.length === 0 ? (
            <p className="mt-4 text-slate-400">Sin conversaciones.</p>
          ) : (
            <ul className="mt-4 max-h-[28rem] space-y-2 overflow-y-auto">
              {history.msgs.map((m) => (
                <li
                  key={m.id}
                  className={`rounded-2xl p-3 text-sm ${m.role === "child" ? "bg-white/[0.06]" : "bg-violet-400/10"} ${m.blocked ? "ring-2 ring-amber-300/70" : ""}`}
                >
                  <div className="text-xs text-slate-400">
                    {new Date(m.created_at).toLocaleString("es-ES")} · {SECTIONS[m.section].emoji}{" "}
                    {m.role === "child" ? history.child.nickname : "Lumi"}
                    {m.via === "voice" && " · 🎤 por voz"}
                    {m.blocked && " · ⚠️ filtro de seguridad"}
                  </div>
                  <p className="whitespace-pre-wrap">{m.content}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="mt-12 border-t border-white/10 pt-6 text-sm text-slate-400">
        <h2 className="font-bold text-slate-300">Tus datos</h2>
        <p className="mt-1">
          Puedes borrar tu cuenta cuando quieras: se eliminan al momento todos los perfiles e historiales.
        </p>
        <button onClick={deleteAccount} className="btn-ghost mt-3 text-rose-300">Borrar mi cuenta</button>
      </section>
    </div>
  );
}
