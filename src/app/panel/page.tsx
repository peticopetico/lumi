"use client";

/**
 * Panel familiar: el adulto crea perfiles, decide secciones, voz y límites, ve el resumen semanal
 * y el historial completo, y puede borrar su cuenta. Todo pasa por RLS: solo ve lo suyo.
 * Family dashboard: the adult creates profiles, chooses sections, voice and limits, sees the weekly
 * summary and the full history, and can delete their account. Everything goes through RLS.
 */
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/components/LangProvider";
import { callApi } from "@/lib/api";
import { backend, CHILD_KEY } from "@/lib/backend";
import { SECTION_KEYS } from "@/lib/sections";
import { CHILD_COLUMNS, type Child, type Message, type SectionKey } from "@/lib/types";
import { ChildCard } from "./ChildCard";
import { HistoryPanel } from "./HistoryPanel";
import { NewChildForm, type NewChild } from "./NewChildForm";
import { T } from "./texts";
import { summarizeWeek, WEEK_COLUMNS, weekStart, type Week, type WeekRow } from "./week";

/** ES: Mensajes que se muestran del historial. / EN: History messages shown. */
const HISTORY_LIMIT = 200;

export default function Panel() {
  const router = useRouter();
  const { lang } = useLang();
  const t = T[lang];
  const [ready, setReady] = useState(false);
  const [guardian, setGuardian] = useState("");
  const [children, setChildren] = useState<Child[]>([]);
  const [week, setWeek] = useState<Record<number, Week>>({});
  const [history, setHistory] = useState<{ child: Child; msgs: Message[] } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  /** ES: Carga perfiles y resumen semanal. / EN: Loads profiles and the weekly summary. */
  const load = useCallback(async () => {
    const [kids, rows] = await Promise.all([
      backend().from("children").select(CHILD_COLUMNS).order("created_at"),
      backend().from("messages").select(WEEK_COLUMNS).gte("created_at", weekStart()).limit(10000),
    ]);
    setChildren((kids.data as Child[]) ?? []);
    setWeek(summarizeWeek((rows.data as WeekRow[]) ?? []));
  }, []);

  // Sin sesión, al acceso; con sesión, saludo y datos. / No session: to sign-in; with a session: greeting and data.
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

  /**
   * ES: Cambia un perfil y recarga; si falla, muestra `failMsg`.
   * EN: Updates a profile and reloads; on failure, shows `failMsg`.
   */
  async function updateChild(c: Child, changes: Partial<Child>, failMsg: string) {
    const { error } = await backend().from("children").update(changes).eq("id", c.id);
    if (error) return setError(failMsg);
    setError("");
    await load();
  }

  /** ES: Crea un perfil. / EN: Creates a profile. */
  async function addChild(c: NewChild): Promise<boolean> {
    setError("");
    setBusy(true);
    const { error } = await backend().from("children").insert(c);
    setBusy(false);
    if (error) {
      setError(t.errCreate);
      return false;
    }
    await load();
    return true;
  }

  /** ES: Activa o desactiva la voz (con el aviso de privacidad al activarla). / EN: Turns voice on or off (with the privacy notice when turning it on). */
  async function toggleVoice(c: Child) {
    const on = !c.voice_enabled;
    if (on && !window.confirm(t.confirmVoice(c.nickname))) return;
    await updateChild(c, { voice_enabled: on }, t.errVoice);
  }

  /** ES: Activa o quita una sección (siempre queda al menos una). / EN: Turns a section on or off (at least one always remains). */
  async function toggleSection(c: Child, k: SectionKey) {
    const sections = SECTION_KEYS.filter((x) => (x === k ? !c.sections.includes(k) : c.sections.includes(x)));
    if (sections.length === 0) return setError(t.errNeedOne);
    await updateChild(c, { sections }, t.errSections);
  }

  /** ES: Borra un perfil y su historial. / EN: Deletes a profile and its history. */
  async function removeChild(c: Child) {
    if (!window.confirm(t.confirmRemove(c.nickname))) return;
    await backend().from("children").delete().eq("id", c.id);
    if (history?.child.id === c.id) setHistory(null);
    await load();
  }

  /** ES: Muestra los últimos mensajes de un niño. / EN: Shows a child's latest messages. */
  async function showHistory(c: Child) {
    const { data } = await backend()
      .from("messages")
      .select("id, child_id, section, role, content, blocked, via, created_at")
      .eq("child_id", c.id)
      .order("created_at", { ascending: false })
      .limit(HISTORY_LIMIT);
    setHistory({ child: c, msgs: ((data as Message[]) ?? []).reverse() });
  }

  /** ES: Borra todo el historial de un niño. / EN: Deletes all of a child's history. */
  async function clearHistory(c: Child) {
    if (!window.confirm(t.confirmClear(c.nickname))) return;
    await backend().from("messages").delete().eq("child_id", c.id);
    await showHistory(c);
  }

  /** ES: Abre Lumi con este perfil. / EN: Opens Lumi with this profile. */
  function openLumi(c: Child) {
    sessionStorage.setItem(CHILD_KEY, JSON.stringify(c));
    router.push("/lumi");
  }

  /** ES: Borra la cuenta (art. 17 RGPD) y vuelve a la portada. / EN: Deletes the account (GDPR art. 17) and goes home. */
  async function deleteAccount() {
    if (!window.confirm(t.confirmAccount)) return;
    const res = await callApi("/api/account", undefined, "DELETE").catch(() => null);
    if (!res?.ok) return setError(t.errDelete);
    sessionStorage.removeItem(CHILD_KEY);
    await backend().auth.signOut().catch(() => undefined);
    router.replace("/");
  }

  /** ES: Cierra la sesión. / EN: Signs out. */
  async function signOut() {
    await backend().auth.signOut();
    router.replace("/");
  }

  if (!ready) return <p className="p-10 text-center text-slate-400">{t.loading}</p>;

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-aurora">{t.title}</h1>
          <p className="text-slate-300">{t.hello(guardian)}</p>
        </div>
        <button onClick={signOut} className="btn-ghost">{t.signOut}</button>
      </div>

      <section className="mt-8 grid gap-4 md:grid-cols-2">
        {children.length === 0 && <p className="card text-slate-300">{t.none}</p>}
        {children.map((c) => (
          <ChildCard
            key={c.id}
            c={c}
            week={week[c.id]}
            t={t}
            lang={lang}
            onToggleVoice={toggleVoice}
            onToggleSection={toggleSection}
            onOpen={openLumi}
            onHistory={showHistory}
            onRemove={removeChild}
          />
        ))}
      </section>

      <NewChildForm t={t} lang={lang} busy={busy} error={error} onCreate={addChild} onError={setError} />

      {history && (
        <HistoryPanel
          child={history.child}
          msgs={history.msgs}
          t={t}
          lang={lang}
          onClear={() => clearHistory(history.child)}
          onClose={() => setHistory(null)}
        />
      )}

      <section className="mt-12 border-t border-white/10 pt-6 text-sm text-slate-400">
        <h2 className="font-bold text-slate-300">{t.data}</h2>
        <p className="mt-1">{t.dataText}</p>
        <button onClick={deleteAccount} className="btn-ghost mt-3 text-rose-300">{t.deleteAccount}</button>
      </section>
    </div>
  );
}
