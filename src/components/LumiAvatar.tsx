"use client";

import { useEffect, useRef, useState } from "react";
import type { AgeBand } from "@/lib/backend";
import { useLang } from "./LangProvider";

/** Qué está haciendo Lumi. Lo decide la página del chat. */
export type LumiMood = "idle" | "thinking" | "speaking" | "happy" | "surprised";

/**
 * Imágenes por franja de edad (recortadas con design/recortar.py).
 * `blink` y `talk` son opcionales: si existen, Lumi parpadea y mueve la boca.
 */
const ASSETS: Record<AgeBand, { base: string; blink?: string; talk?: string; ratio: number }> = {
  "6-9": { base: "/lumi/lumi-6-9.webp", blink: "/lumi/lumi-6-9-blink.webp", talk: "/lumi/lumi-6-9-talk.webp", ratio: 632 / 356 },
  "10-13": { base: "/lumi/lumi-10-13.webp", blink: "/lumi/lumi-10-13-blink.webp", talk: "/lumi/lumi-10-13-talk.webp", ratio: 916 / 365 },
  "14-17": { base: "/lumi/lumi-14-17.webp", blink: "/lumi/lumi-14-17-blink.webp", talk: "/lumi/lumi-14-17-talk.webp", ratio: 946 / 362 },
};

/**
 * Cuanto más pequeños, más saltarina; cuanto más mayores, más calmada.
 * `grow` escala la altura: Lumi es más alta en cada etapa. La altura base la pone el
 * contenedor con --lumi-h; el ancho sale de la proporción de cada imagen.
 */
const TEMPO: Record<AgeBand, { grow: number; float: string; hop: number }> = {
  "6-9": { grow: 0.86, float: "2.6s", hop: 14 },
  "10-13": { grow: 0.95, float: "3.4s", hop: 10 },
  "14-17": { grow: 1, float: "4.2s", hop: 6 },
};

const TAP_LINES = ["¡Hola! ✨", "¡Jiji, cosquillas!", "¿Jugamos?", "¡Estoy aquí!", "💡 ¡Tengo una idea!"];

interface Props {
  band: AgeBand;
  mood: LumiMood;
  /** Se incrementa con cada palabra que dice la voz: mueve la boca. */
  wordTick?: number;
  /** Si se indica, manda sobre wordTick: boca abierta según el volumen real. */
  mouthOpen?: boolean;
  onTap?: (line: string) => void;
}

export default function LumiAvatar({ band, mood, wordTick = 0, mouthOpen, onTap }: Props) {
  const { lang } = useLang();
  const a = ASSETS[band];
  const t = TEMPO[band];
  const [blink, setBlink] = useState(false);
  // Boca: con la voz de Sonic sigue el volumen real (mouthOpen); con la del
  // navegador abre y cierra alternando con cada palabra.
  const mouth = mood === "speaking" && (mouthOpen ?? wordTick % 2 === 1);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [bubble, setBubble] = useState<string | null>(null);
  const [hop, setHop] = useState(0);
  const box = useRef<HTMLButtonElement>(null);

  // Parpadeo a intervalos irregulares, como una persona.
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

  // Se inclina un poco hacia el ratón o el dedo.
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

  function tap() {
    const line = TAP_LINES[Math.floor(Math.random() * TAP_LINES.length)];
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
        aria-label={lang === "en" ? "Lumi, your digital companion. Tap her to say hello." : "Lumi, tu compañera digital. Tócala para saludar."}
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
