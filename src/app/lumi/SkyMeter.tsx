import { STAR_PATH } from "@/components/LumiLogo";
import type { LumiTexts } from "./texts";

/** ES: Luces que hacen una estrella. / EN: Lights that make one star. */
export const LIGHTS_PER_STAR = 5;

/**
 * ES: «Mi cielo»: progreso que solo suma (sin rachas ni castigos). Cada pregunta enciende una luz.
 * EN: "My sky": progress that only adds up (no streaks or penalties). Every question lights one light.
 */
export function SkyMeter({ lights, t }: { lights: number; t: LumiTexts }) {
  const stars = Math.floor(lights / LIGHTS_PER_STAR);
  const toNext = lights % LIGHTS_PER_STAR;
  return (
    <div className="glass mx-auto mt-4 flex max-w-md items-center gap-4 rounded-2xl px-5 py-3 text-left">
      <svg viewBox="0 0 24 24" className="h-10 w-10 shrink-0 drop-shadow-[0_0_8px_rgba(251,191,36,0.8)]" aria-hidden>
        <path d={STAR_PATH} fill="#fbbf24" stroke="#fff7d6" strokeWidth="0.8" strokeLinejoin="round" />
      </svg>
      <div className="flex-1">
        <div className="text-sm font-extrabold text-white">{stars === 0 ? t.skyFirst : t.sky(stars)}</div>
        <div className="mt-1.5 flex gap-1.5" aria-label={t.skyDots(toNext)}>
          {Array.from({ length: LIGHTS_PER_STAR }, (_, i) => (
            <span key={i} className={`sky-dot ${i < toNext ? "sky-on" : ""}`} />
          ))}
        </div>
        <div className="mt-1 text-xs text-slate-400">{t.skyHow}</div>
      </div>
    </div>
  );
}
