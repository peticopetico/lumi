import type { Lang } from "@/lib/i18n";
import { AGE_BAND_KEYS, ageLabel, SECTION_KEYS, sectionsIn } from "@/lib/sections";
import type { AgeBand, SectionKey } from "@/lib/types";
import type { PanelTexts } from "./texts";

/** ES: Datos de un perfil nuevo. / EN: Data for a new profile. */
export interface NewChild {
  nickname: string;
  age_band: AgeBand;
  sections: SectionKey[];
  daily_message_limit: number;
}

interface Props {
  t: PanelTexts;
  lang: Lang;
  busy: boolean;
  error: string;
  /** ES: Devuelve true si el perfil se creó (el formulario se vacía). / EN: Returns true if the profile was created (the form is cleared). */
  onCreate: (c: NewChild) => Promise<boolean>;
  onError: (msg: string) => void;
}

/**
 * ES: Formulario de perfil infantil: alias, edad, secciones permitidas y mensajes al día.
 * EN: Child profile form: nickname, age, allowed sections and messages per day.
 */
export function NewChildForm({ t, lang, busy, error, onCreate, onError }: Props) {
  const SECTIONS = sectionsIn(lang);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const sections = SECTION_KEYS.filter((k) => f.get(`s_${k}`) === "on");
    if (sections.length === 0) return onError(t.errOneSection);
    const ok = await onCreate({
      nickname: String(f.get("nickname")).trim(),
      age_band: f.get("age_band") as AgeBand,
      sections,
      daily_message_limit: Number(f.get("limit")),
    });
    if (ok) form.reset();
  }

  return (
    <form onSubmit={submit} className="card mt-8 grid gap-4 md:grid-cols-2">
      <h2 className="text-xl font-bold md:col-span-2">{t.newProfile}</h2>
      <label className="block">
        <span className="text-sm font-semibold">{t.nick}</span>
        <input name="nickname" required maxLength={30} className="input mt-1" placeholder={t.nickPh} />
      </label>
      <label className="block">
        <span className="text-sm font-semibold">{t.age}</span>
        <select name="age_band" className="input mt-1" defaultValue="6-9">
          {AGE_BAND_KEYS.map((k) => (
            <option key={k} value={k}>{ageLabel(k, lang)}</option>
          ))}
        </select>
      </label>
      <fieldset className="md:col-span-2">
        <legend className="text-sm font-semibold">{t.allowed}</legend>
        <div className="mt-2 flex flex-wrap gap-3">
          {SECTION_KEYS.map((k) => (
            <label key={k} className={`flex items-center gap-2 rounded-full border-2 px-4 py-1.5 ${SECTIONS[k].color}`}>
              <input type="checkbox" name={`s_${k}`} defaultChecked />
              {SECTIONS[k].emoji} {SECTIONS[k].name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block">
        <span className="text-sm font-semibold">{t.limit}</span>
        <input name="limit" type="number" min={5} max={200} defaultValue={40} className="input mt-1" />
      </label>
      <div className="flex items-end">
        <button type="submit" disabled={busy} className="btn-primary w-full">{t.create}</button>
      </div>
      {error && <p role="alert" className="text-sm text-rose-300 md:col-span-2">{error}</p>}
    </form>
  );
}
