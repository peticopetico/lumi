import type { Lang } from "@/lib/i18n";
import { SECTION_KEYS, sectionsIn } from "@/lib/sections";
import type { PanelTexts } from "./texts";
import type { Week } from "./week";

/**
 * ES: Tarjeta del resumen semanal: preguntas, días activos, reparto por sección, voz y filtro.
 * EN: Weekly summary card: questions, active days, split by section, voice and filter.
 */
export function WeekSummary({ w, t, lang }: { w?: Week; t: PanelTexts; lang: Lang }) {
  if (!w || w.total === 0) return <p className="mt-4 text-sm text-slate-400">{t.weekNone}</p>;

  const SECTIONS = sectionsIn(lang);
  const keys = SECTION_KEYS.filter((k) => w.by[k]);
  const pct = (k: (typeof keys)[number]) => ((w.by[k] ?? 0) / w.total) * 100;
  const [count, rest] = t.weekCount(w.total, w.days);
  return (
    <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-widest text-slate-400">{t.week}</span>
        <span className="text-sm text-slate-300">
          <b className="text-white">{count}</b>
          {rest}
        </span>
      </div>
      <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
        {keys.map((k) => (
          <span key={k} style={{ width: `${pct(k)}%`, background: SECTIONS[k].hex }} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-300">
        {keys.map((k) => (
          <span key={k}>
            <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: SECTIONS[k].hex }} />
            {SECTIONS[k].name} {Math.round(pct(k))}%
          </span>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-400">
        {w.voice > 0 && <span>{t.weekVoice(w.voice)}</span>}
        <span className={w.blocked ? "text-amber-300" : ""}>{w.blocked ? t.weekBlocked(w.blocked) : t.weekClean}</span>
      </div>
    </div>
  );
}
