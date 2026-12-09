import { LOCALE, type Lang } from "@/lib/i18n";
import { sectionsIn } from "@/lib/sections";
import type { Child, Message } from "@/lib/types";
import type { PanelTexts } from "./texts";

interface Props {
  child: Child;
  msgs: Message[];
  t: PanelTexts;
  lang: Lang;
  onClear: () => void;
  onClose: () => void;
}

/**
 * ES: Historial completo de un niño: cada mensaje con fecha, sección, si fue por voz y si lo cortó el filtro.
 * EN: A child's full history: each message with date, section, whether it was by voice and whether the filter cut it.
 */
export function HistoryPanel({ child, msgs, t, lang, onClear, onClose }: Props) {
  const SECTIONS = sectionsIn(lang);
  return (
    <section className="card mt-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">{t.historyOf(child.nickname)}</h2>
        <div className="flex gap-2">
          <button onClick={onClear} className="btn-ghost text-rose-300">{t.clear}</button>
          <button onClick={onClose} className="btn-ghost">{t.close}</button>
        </div>
      </div>
      {msgs.length === 0 ? (
        <p className="mt-4 text-slate-400">{t.empty}</p>
      ) : (
        <ul className="mt-4 max-h-[28rem] space-y-2 overflow-y-auto">
          {msgs.map((m) => (
            <li
              key={m.id}
              className={`rounded-2xl p-3 text-sm ${m.role === "child" ? "bg-white/[0.06]" : "bg-violet-400/10"} ${m.blocked ? "ring-2 ring-amber-300/70" : ""}`}
            >
              <div className="text-xs text-slate-400">
                {new Date(m.created_at).toLocaleString(LOCALE[lang])} · {SECTIONS[m.section].emoji}{" "}
                {m.role === "child" ? child.nickname : "Lumi"}
                {m.via === "voice" && t.byVoice}
                {m.blocked && t.filtered}
              </div>
              <p className="whitespace-pre-wrap">{m.content}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
