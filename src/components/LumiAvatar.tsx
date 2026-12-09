"use client";

/**
 * Lumi animada: flota, parpadea, se inclina hacia el dedo o el ratón, mueve la boca al hablar
 * y salta al tocarla. Cambia de aspecto con la edad del niño.
 * Animated Lumi: floats, blinks, leans towards the finger or mouse, moves her mouth when talking
 * and hops when tapped. Her look changes with the child's age.
 */
import { useEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/i18n";
import type { AgeBand } from "@/lib/types";
import { useLang } from "./LangProvider";

/** ES: Qué está haciendo Lumi (lo decide la pantalla). / EN: What Lumi is doing (the screen decides). */
export type LumiMood = "idle" | "thinking" | "speaking" | "happy" | "surprised";

/** ES: Imágenes de una edad: base, ojos cerrados y boca abierta (design/recortar.py). / EN: One age's images: base, eyes closed and mouth open (design/recortar.py). */
const images = (band: AgeBand, ratio: number) => ({
  base: `/lumi/lumi-${band}.webp`,
  blink: `/lumi/lumi-${band}-blink.webp`,
  talk: `/lumi/lumi-${band}-talk.webp`,
  ratio,
});
const ASSETS: Record<AgeBand, ReturnType<typeof images>> = {
  "6-9": images("6-9", 632 / 356),
  "10-13": images("10-13", 916 / 365),
  "14-17": images("14-17", 946 / 362),
};

/**
 * ES: Cuanto más pequeños, más saltarina; cuanto más mayores, más calmada. `grow` escala la altura
 *     (la base la pone el contenedor con --lumi-h; el ancho sale de la proporción de la imagen).
 * EN: The younger the child, the bouncier; the older, the calmer. `grow` scales the height (the
 *     container sets the base with --lumi-h; the width comes from the image's ratio).
 */
const TEMPO: Record<AgeBand, { grow: number; float: string; hop: number }> = {
  "6-9": { grow: 0.86, float: "2.6s", hop: 14 },
  "10-13": { grow: 0.95, float: "3.4s", hop: 10 },
  "14-17": { grow: 1, float: "4.2s", hop: 6 },
};

/** ES: Lo que dice Lumi al tocarla. / EN: What Lumi says when tapped. */
const TAP_LINES: Record<Lang, string[]> = {
  es: ["¡Hola! ✨", "¡Jiji, cosquillas!", "¿Jugamos?", "¡Estoy aquí!", "💡 ¡Tengo una idea!"],
  en: ["Hi! ✨", "Hee hee, that tickles!", "Shall we play?", "I'm here!", "💡 I've got an idea!"],
};

const ARIA: Record<Lang, string> = {
  es: "Lumi, tu compañera digital. Tócala para saludar.",
  en: "Lumi, your digital companion. Tap her to say hello.",
};

interface Props {
  band: AgeBand;
  mood: LumiMood;
  /** ES: Sube con cada palabra de la voz: mueve la boca. / EN: Increases with each spoken word: moves the mouth. */
  wordTick?: number;
  /** ES: Si llega, manda sobre wordTick: boca según el volumen real. / EN: If given, overrides wordTick: mouth by real volume. */
  mouthOpen?: boolean;
  onTap?: (line: string) => void;
}

export default function LumiAvatar({ band, mood, wordTick = 0, mouthOpen, onTap }: Props) {
  const { lang } = useLang();
  const a = ASSETS[band];
  const t = TEMPO[band];
  const [blink, setBlink] = useState(false);
  // Boca: con Sonic sigue el volumen real (mouthOpen); con el navegador, alterna con cada palabra.
  // Mouth: with Sonic it follows real volume (mouthOpen); with the browser, it alternates per word.
  const mouth = mood === "speaking" && (mouthOpen ?? wordTick % 2 === 1);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [bubble, setBubble] = useState<string | null>(null);
  const [hop, setHop] = useState(0);
  const box = useRef<HTMLButtonElement>(null);

  // Parpadeo a intervalos irregulares, como una persona. / Blinks at irregular intervals, like a person.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(() => {
        setBlink(true);
        setTimeout(() => setBlink(false), 140);
        next();
      }, 2200 + Math.random() * 3200);
    };
    next();
    return () => clearTimeout(timer);
  }, []);

  // Se inclina un poco hacia el ratón o el dedo. / Leans slightly towards the mouse or finger.
  useEffect(() => {
    function move(e: PointerEvent) {
      const r = box.current?.getBoundingClientRect();
      if (!r) return;
      const dx = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
      const dy = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
      setTilt({ x: Math.max(-1, Math.min(1, dx * 2)), y: Math.max(-1, Math.min(1, dy * 2)) });
    }
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);

  /** ES: Al tocarla: salta y dice algo. / EN: When tapped: hops and says something. */
  function tap() {
    const lines = TAP_LINES[lang];
    const line = lines[Math.floor(Math.random() * lines.length)];
    setHop((h) => h + 1);
    setBubble(line);
    setTimeout(() => setBubble(null), 1800);
    onTap?.(line);
  }

  const src = blink && a.blink ? a.blink : mouth && a.talk ? a.talk : a.base;

  return (
    <div
      className="lumi-stage relative select-none"
      style={{
        width: `calc(var(--lumi-h, 380px) * ${t.grow} / ${a.ratio.toFixed(3)})`,
        ["--float" as string]: t.float,
        ["--hop" as string]: `${t.hop}px`,
      }}
    >
      {bubble && <div className="lumi-bubble">{bubble}</div>}
      {mood === "thinking" && (
        <div className="lumi-dots" aria-hidden>
          <span /><span /><span />
        </div>
      )}
      <button
        ref={box}
        type="button"
        onClick={tap}
        aria-label={ARIA[lang]}
        className={`lumi-float block w-full cursor-pointer bg-transparent p-0 lumi-${mood}`}
      >
        <div
          key={hop}
          className={hop ? "lumi-hop" : undefined}
          style={{ transform: `perspective(600px) rotateY(${tilt.x * 10}deg) rotateX(${-tilt.y * 6}deg)` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" draggable={false} className="lumi-img w-full" />
        </div>
        <div className="lumi-halo" aria-hidden />
        <div className="lumi-pixels" aria-hidden>
          {Array.from({ length: 10 }, (_, i) => (
            <i key={i} style={{ left: `${8 + ((i * 37) % 84)}%`, animationDelay: `${(i * 0.53) % 4}s` }} />
          ))}
        </div>
      </button>
    </div>
  );
}
