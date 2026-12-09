import type { Lang } from "@/lib/i18n";
import { ageLabel, SECTION_KEYS, sectionsIn } from "@/lib/sections";
import type { Child, SectionKey } from "@/lib/types";
import type { PanelTexts } from "./texts";
import type { Week } from "./week";
import { WeekSummary } from "./WeekSummary";

interface Props {
  c: Child;
  week?: Week;
  t: PanelTexts;
  lang: Lang;
  onToggleVoice: (c: Child) => void;
  onToggleSection: (c: Child, k: SectionKey) => void;
  onOpen: (c: Child) => void;
  onHistory: (c: Child) => void;
  onRemove: (c: Child) => void;
}

/**
 * ES: Tarjeta de un perfil: nombre y ajustes arriba, secciones (tocar para activar o quitar) en una
 *     fila que no se parte, resumen semanal y acciones.
 * EN: One profile's card: name and settings on top, sections (tap to turn on or off) in a row that
 *     never splits, weekly summary and actions.
 */
export function ChildCard({ c, week, t, lang, onToggleVoice, onToggleSection, onOpen, onHistory, onRemove }: Props) {
  const SECTIONS = sectionsIn(lang);
  return (
    <div className="card">
      <div>
        <h2 className="text-xl font-bold">{c.nickname}</h2>
        <p className="text-sm text-slate-400">
          {ageLabel(c.age_band, lang)} · {t.perDay(c.daily_message_limit)}
        </p>
        <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={!!c.voice_enabled} onChange={() => onToggleVoice(c)} />
          {t.allowVoice}
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" aria-label={t.sectionsAria}>
        {SECTION_KEYS.map((k) => {
          const on = c.sections.includes(k);
          const label = on ? t.secOn(SECTIONS[k].name) : t.secOff(SECTIONS[k].name);
          return (
            <button
              key={k}
              onClick={() => onToggleSection(c, k)}
              title={label}
              aria-label={label}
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
      <WeekSummary w={week} t={t} lang={lang} />
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => onOpen(c)} className="btn-primary">{t.open}</button>
        <button onClick={() => onHistory(c)} className="btn-ghost">{t.history}</button>
        <button onClick={() => onRemove(c)} className="btn-ghost text-rose-300">{t.removeProfile}</button>
      </div>
    </div>
  );
}
