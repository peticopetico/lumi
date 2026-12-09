"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { backend, CHILD_KEY, sessionToken, type Child, type SectionKey } from "@/lib/backend";
import { suggestionsFor } from "@/lib/suggestions";
import { sectionsIn } from "@/lib/sections";
import LumiAvatar, { type LumiMood } from "@/components/LumiAvatar";
import { speakAs, stopSpeaking, voiceSupported } from "@/lib/voice";
import { pcmToBase64, startRecording, StreamPlayer, type Recording } from "@/lib/talk";
import { useLang } from "@/components/LangProvider";
import type { Lang } from "@/lib/i18n";

const T = {
  es: {
    hi: (n: string) => `¡Hola, ${n}! 🌟`,
    greet: (n: string) => `¡Hola, ${n}! Soy Lumi. ¿Qué quieres hacer hoy?`,
    sub: "Soy Lumi. ¿Qué quieres hacer hoy?",
    open: { L: "¡A leer! 📚", U: "¡A explorar! 🪐", M: "¡A imaginar! ✨", I: "¡A pensar! 🧩", P: "¡A practicar idiomas! 🌍", E: "¡A estudiar! 🎓", J: "¡A jugar! 🎮" } as Record<SectionKey, string>,
    panel: "Panel familiar",
    mic: "Necesito permiso para usar el micrófono. Pídeselo a un adulto. 🎤",
    cantTalk: "No puedo hablar ahora.",
    unheard: "🎤 (no te he oído bien)",
    oops: "Ups, algo ha fallado.",
    offline: "No puedo conectarme ahora. Prueba otra vez.",
    star: (n: number) => `✨ ¡Ha nacido una estrella en tu cielo! Ya tienes ${n}.`,
    skyFirst: "Mi cielo: ¡tu primera estrella te espera!",
    sky: (n: number) => `Mi cielo: ${n} ${n === 1 ? "estrella" : "estrellas"}`,
    skyDots: (n: number) => `${n} de 5 luces para la próxima estrella`,
    skyHow: "Cada pregunta enciende una luz. Con 5 luces nace una estrella.",
    change: "Cambiar",
    changeTitle: "Cambiar de sección",
    changeAria: (s: string) => `Sección ${s}. Tocar para cambiar de sección`,
    mute: "Silenciar a Lumi",
    unmute: "Activar la voz de Lumi",
    voiceOn: "Voz sí",
    voiceOff: "Voz no",
    holdAria: "Mantén pulsado para hablar con Lumi",
    holdTitle: "Mantén pulsado para hablar",
    listening: "Te escucho",
    hold: "Mantén y habla",
    listen: "Escuchar",
    thinking: "Lumi está pensando… 💭",
    quick: "Respuestas rápidas",
    typeMic: "Escribe aquí… o mantén 🎤",
    type: "Escribe aquí…",
    yourMsg: "Tu mensaje",
    send: "Enviar",
    recHint: "Te escucho… suelta cuando acabes (máx. 15 s)",
  },
  en: {
    hi: (n: string) => `Hi, ${n}! 🌟`,
    greet: (n: string) => `Hi, ${n}! I'm Lumi. What would you like to do today?`,
    sub: "I'm Lumi. What would you like to do today?",
    open: { L: "Let's read! 📚", U: "Let's explore! 🪐", M: "Let's imagine! ✨", I: "Let's think! 🧩", P: "Let's practise languages! 🌍", E: "Let's learn! 🎓", J: "Let's play! 🎮" } as Record<SectionKey, string>,
    panel: "Family dashboard",
    mic: "I need permission to use the microphone. Ask an adult. 🎤",
    cantTalk: "I can't talk right now.",
    unheard: "🎤 (I couldn't hear you well)",
    oops: "Oops, something went wrong.",
    offline: "I can't connect right now. Try again.",
    star: (n: number) => `✨ A star was born in your sky! You have ${n} now.`,
    skyFirst: "My sky: your first star is waiting!",
    sky: (n: number) => `My sky: ${n} ${n === 1 ? "star" : "stars"}`,
    skyDots: (n: number) => `${n} of 5 lights until the next star`,
    skyHow: "Every question lights up a light. 5 lights make a star.",
    change: "Change",
    changeTitle: "Change section",
    changeAria: (s: string) => `${s} section. Tap to change section`,
    mute: "Mute Lumi",
    unmute: "Turn Lumi's voice on",
    voiceOn: "Voice on",
    voiceOff: "Voice off",
    holdAria: "Press and hold to talk to Lumi",
    holdTitle: "Press and hold to talk",
    listening: "Listening",
    hold: "Hold and talk",
    listen: "Listen",
    thinking: "Lumi is thinking… 💭",
    quick: "Quick replies",
    typeMic: "Type here… or hold 🎤",
    type: "Type here…",
    yourMsg: "Your message",
    send: "Send",
    recHint: "I'm listening… let go when you're done (15 s max)",
  },
} satisfies Record<Lang, unknown>;

interface Bubble {
  from: "child" | "lumi";
  text: string;
  blocked?: boolean;
  voice?: boolean;
  /** Respuestas tocables que Lumi propone para su propia pregunta. */
  options?: string[];
}

type TalkState = "off" | "recording" | "waiting" | "playing";

const clean = (text: string) => text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "");

/** Sustituye el último globo del niño (el "🎤 …" provisional) por lo que ha dicho. */
function replaceLastChild(b: Bubble[], text: string): Bubble[] {
  const i = b.findLastIndex((x) => x.from === "child");
  return i < 0 ? b : b.map((x, j) => (j === i ? { ...x, text } : x));
}

/** Crea o actualiza el globo de Lumi de este turno de voz. */
function upsertLumi(b: Bubble[], text: string, blocked: boolean): Bubble[] {
  const last = b[b.length - 1];
  if (last?.from === "lumi" && last.voice) return [...b.slice(0, -1), { ...last, text, blocked }];
  return [...b, { from: "lumi", text, blocked, voice: true }];
}

/** Posición de un globo en la elipse alrededor de Lumi (grados: 0 = derecha, 90 = abajo). */
function place(deg: number, rx: number, ry: number): React.CSSProperties {
  const r = (deg * Math.PI) / 180;
  return { ["--x" as string]: `${Math.round(Math.cos(r) * rx)}px`, ["--y" as string]: `${Math.round(Math.sin(r) * ry)}px` };
}

/** Mi cielo: progreso que solo suma (sin rachas ni castigos). */
function SkyMeter({ lights, t }: { lights: number; t: (typeof T)[Lang] }) {
  const stars = Math.floor(lights / 5);
  const toNext = lights % 5;
  return (
    <div className="glass mx-auto mt-4 flex max-w-md items-center gap-4 rounded-2xl px-5 py-3 text-left">
      <svg viewBox="0 0 24 24" className="h-10 w-10 shrink-0 drop-shadow-[0_0_8px_rgba(251,191,36,0.8)]" aria-hidden>
        <path d="M12 1.5l2.9 6.6 7.1.7-5.4 4.8 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 8.8l7.1-.7z" fill="#fbbf24" stroke="#fff7d6" strokeWidth="0.8" strokeLinejoin="round" />
      </svg>
      <div className="flex-1">
        <div className="text-sm font-extrabold text-white">
          {stars === 0 ? t.skyFirst : t.sky(stars)}
        </div>
        <div className="mt-1.5 flex gap-1.5" aria-label={t.skyDots(toNext)}>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className={`sky-dot ${i < toNext ? "sky-on" : ""}`} />
          ))}
        </div>
        <div className="mt-1 text-xs text-slate-400">{t.skyHow}</div>
      </div>
    </div>
  );
}

export default function LumiChat() {
  const router = useRouter();
  const { lang } = useLang();
  const t = T[lang];
  const SECTIONS = sectionsIn(lang);
  // El perfil elegido en el panel vive en sessionStorage (solo existe en el navegador: en el servidor es null).
  const rawChild = useSyncExternalStore(
    () => () => {},
    () => sessionStorage.getItem(CHILD_KEY),
    () => null,
  );
  const child = useMemo(() => (rawChild ? (JSON.parse(rawChild) as Child) : null), [rawChild]);
  const [section, setSection] = useState<SectionKey | null>(null);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState(true);
  const [mood, setMood] = useState<LumiMood>("idle");
  const [wordTick, setWordTick] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const lumiBox = useRef<HTMLElement>(null);
  const [tall, setTall] = useState(false);
  const greeted = useRef(false);
  const moodTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flapTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const [talk, setTalk] = useState<TalkState>("off");
  const [micLevel, setMicLevel] = useState(0);
  const [mouthOpen, setMouthOpen] = useState<boolean | undefined>(undefined);
  const rec = useRef<Recording | null>(null);
  const player = useRef<StreamPlayer | null>(null);
  const sayId = useRef(0);
  const sayCache = useRef(new Map<string, string[]>());
  const recStart = useRef(0);
  /** Luces encendidas: una por cada mensaje del niño. Cada 5 luces nace una estrella. Solo suma: nunca castiga. */
  const [lights, setLights] = useState<number | null>(null);
  const [cheer, setCheer] = useState("");

  /** Mantener pulsado: empieza a grabar. */
  async function talkStart() {
    if (!child || !section || busy || talk !== "off") return;
    sayId.current++;
    stopSpeaking();
    player.current?.stop();
    try {
      recStart.current = Date.now();
      setTalk("recording");
      setMood("idle");
      rec.current = await startRecording(15, setMicLevel);
    } catch {
      setTalk("off");
      setBubbles((b) => [...b, { from: "lumi", text: t.mic }]);
    }
  }

  /** Soltar: envía la grabación y reproduce la respuesta de Lumi según llega. */
  async function talkEnd() {
    const r = rec.current;
    rec.current = null;
    setMicLevel(0);
    if (!r || !child || !section) return setTalk("off");
    const pcm = await r.stop();
    if (Date.now() - recStart.current < 400 || pcm.length < 16000 * 0.4) {
      setTalk("off");
      return moodFor("surprised", 900);
    }
    setTalk("waiting");
    setMood("thinking");
    setBubbles((b) => [...b, { from: "child", text: "🎤 …", voice: true }]);
    try {
      const token = await sessionToken();
      if (!token) return router.replace("/acceso");
      const res = await fetch("/api/voice", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ childId: child.id, section, audio: pcmToBase64(pcm), lang }),
      });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => ({}))) as { error?: string; reply?: string; silent?: boolean };
        // No se oyó voz: el globo del niño lo dice, y Lumi pide que lo repita (sin inventarse una respuesta).
        if (data.silent) setBubbles((b) => replaceLastChild(b, t.unheard));
        throw new Error(data.reply ?? data.error ?? t.cantTalk);
      }
      const p = new StreamPlayer(24000);
      player.current = p;
      p.onSyllable = (open) => setMouthOpen(open);
      p.onEnd = () => {
        setMouthOpen(undefined);
        setMood("idle");
        setTalk("off");
      };
      let lumiText = "";
      let gotAudio = false;
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl);
          buf = buf.slice(nl + 1);
          if (!line) continue;
          const m = JSON.parse(line) as { type: string; text?: string; data?: string; reply?: string; blocked?: boolean; error?: string };
          if (m.type === "transcript") {
            setBubbles((b) => replaceLastChild(b, m.text ? `🎤 ${m.text}` : t.unheard));
          } else if (m.type === "text" && m.text) {
            lumiText += (lumiText ? " " : "") + m.text.trim();
            setBubbles((b) => upsertLumi(b, lumiText, false));
          } else if (m.type === "audio" && m.data) {
            if (!gotAudio) {
              gotAudio = true;
              setMood("speaking");
              setTalk("playing");
            }
            p.push(m.data);
          } else if (m.type === "done") {
            setBubbles((b) => upsertLumi(b, m.reply ?? lumiText, !!m.blocked));
            if (!m.blocked && m.reply) addLight();
            // Sin audio aprobado (filtro, no entendido...): lo dice la voz del navegador.
            if (!gotAudio && m.reply) {
              p.stop();
              if (m.blocked) moodFor("surprised", 1400);
              setTalk("off");
              speak(m.reply);
            }
          } else if (m.type === "error") {
            throw new Error(m.error);
          }
        }
      }
      p.finish();
    } catch (e) {
      player.current?.stop();
      const msg = e instanceof Error ? e.message : t.cantTalk;
      setBubbles((b) => [...b, { from: "lumi", text: msg }]);
      setTalk("off");
      // El niño está hablando, no leyendo: Lumi también lo dice en voz alta.
      speak(msg);
    }
  }

  useEffect(() => {
    if (!sessionStorage.getItem(CHILD_KEY)) router.replace("/panel");
  }, [router]);

  const childId = child?.id;
  useEffect(() => {
    if (childId === undefined) return;
    void backend()
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("child_id", childId)
      .eq("role", "child")
      .then(({ count }) => setLights(count ?? 0));
  }, [childId]);

  /** Suma una luz y celebra cuando nace una estrella. */
  function addLight() {
    setLights((n) => {
      const next = (n ?? 0) + 1;
      if (next % 5 === 0) {
        setCheer(t.star(next / 5));
        setTimeout(() => setCheer(""), 3800);
      }
      return next;
    });
  }

  // Lumi llena todo el hueco que tiene: se escala según el espacio libre de su columna
  // (tableta, móvil o escritorio), sin cortar los globos que la rodean.
  useEffect(() => {
    const box = lumiBox.current;
    if (!box) return;
    // Dos formas del anillo: ancha (globos a los lados) o alta (globos sobre los hombros).
    // Se elige la que deja a Lumi más grande en el hueco disponible.
    const fit = () => {
      const w = box.clientWidth;
      const h = box.clientHeight;
      const wide = Math.min(w / 360, h / 470);
      const high = Math.min(w / 290, h / 500);
      setTall(high > wide);
      box.style.setProperty("--fit", Math.max(0.45, Math.min(1.75, Math.max(wide, high))).toFixed(3));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, [section]);

  // Lumi se presenta una sola vez, en la pantalla de los globos; dentro de cada sección ya no repite «Hola, soy Lumi».
  useEffect(() => {
    if (!child || section || greeted.current) return;
    greeted.current = true;
    speak(t.greet(child.nickname));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [child, section]);

  // Baja hasta el último mensaje desplazando SOLO la lista (la página no se mueve).
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [bubbles, busy]);

  useEffect(
    () => () => {
      if (moodTimer.current) clearTimeout(moodTimer.current);
      if (flapTimer.current) clearInterval(flapTimer.current);
      sayId.current++;
      stopSpeaking();
      rec.current?.cancel();
      player.current?.stop();
    },
    [],
  );

  function stopTimers() {
    if (moodTimer.current) clearTimeout(moodTimer.current);
    if (flapTimer.current) clearInterval(flapTimer.current);
  }

  /** Pone a Lumi en un estado un rato y luego la devuelve a reposo. */
  function moodFor(m: LumiMood, ms: number) {
    stopTimers();
    setMood(m);
    moodTimer.current = setTimeout(() => setMood("idle"), ms);
  }

  /**
   * Lumi habla con su voz de Nova Sonic, la misma de las conversaciones por micrófono, para que
   * no cambie entre el saludo y las respuestas. Las frases ya leídas se guardan en memoria
   * (las presentaciones de sección se repiten mucho) y no vuelven a pedirse.
   * Devuelve false si no ha podido (sin red, sin permiso de voz...).
   */
  async function sonicSay(said: string): Promise<boolean> {
    if (!child?.voice_enabled) return false;
    const id = ++sayId.current;
    const key = `${lang}|${said}`;
    let chunks = sayCache.current.get(key);
    let res: Response | null = null;
    if (!chunks) {
      try {
        const token = await sessionToken();
        if (!token || id !== sayId.current) return id !== sayId.current;
        res = await fetch("/api/speak", {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
          body: JSON.stringify({ childId: child.id, text: said.slice(0, 700), lang }),
        });
      } catch {
        return false;
      }
      if (!res.ok || !res.body) return false;
    }
    if (id !== sayId.current) return true; // ya habla otra frase
    player.current?.stop();
    const p = new StreamPlayer(24000);
    player.current = p;
    p.onSyllable = (open) => setMouthOpen(open);
    p.onEnd = () => {
      setMouthOpen(undefined);
      setMood("idle");
    };
    const start = () => {
      setMood("speaking");
    };
    if (chunks) {
      start();
      chunks.forEach((c) => p.push(c));
      p.finish();
      return true;
    }
    chunks = [];
    const reader = res!.body!.getReader();
    const dec = new TextDecoder();
    let buf = "";
    let ok = true;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl);
          buf = buf.slice(nl + 1);
          if (!line) continue;
          const m = JSON.parse(line) as { type: string; data?: string; stopped?: boolean };
          if (m.type === "audio" && m.data) {
            if (id !== sayId.current) continue;
            if (!chunks.length) start();
            chunks.push(m.data);
            p.push(m.data);
          } else if (m.type === "error") ok = false;
          else if (m.type === "done" && m.stopped) ok = false; // lectura incompleta: no se guarda
        }
      }
    } catch {
      ok = false;
    }
    p.finish();
    if (!chunks.length) return id !== sayId.current;
    if (ok) {
      if (sayCache.current.size > 60) sayCache.current.clear();
      sayCache.current.set(key, chunks);
    }
    return true;
  }

  /** Lumi habla: con voz mueve la boca en cada palabra; sin voz lo simula. */
  function speak(text: string, withVoice = voice) {
    stopTimers();
    const said = clean(text).trim();
    if (withVoice && child?.voice_enabled && said) {
      stopSpeaking();
      setMood("thinking");
      void sonicSay(said).then((done) => {
        // Sin Sonic (red, permiso...): la voz del navegador, para que no se quede muda.
        if (!done) speakBrowser(said);
      });
      return;
    }
    speakBrowser(said, withVoice);
  }

  function speakBrowser(said: string, withVoice = voice) {
    if (withVoice && child && voiceSupported()) {
      speakAs(
        child.age_band,
        said,
        {
          onStart: () => setMood("speaking"),
          onWord: () => setWordTick((n) => n + 1),
          onEnd: () => setMood("idle"),
        },
        lang,
      );
      return;
    }
    stopSpeaking();
    const words = Math.min(said.split(/\s+/).filter(Boolean).length, 30);
    let n = 0;
    setMood("speaking");
    flapTimer.current = setInterval(() => {
      setWordTick((t) => t + 1);
      if (++n >= words) {
        stopTimers();
        setMood("idle");
      }
    }, 220);
  }

  function pick(s: SectionKey) {
    setSection(s);
    setBubbles([{ from: "lumi", text: t.open[s] }]);
    speak(t.open[s]);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    await ask(text.trim());
  }

  async function ask(msg: string) {
    if (!msg || !child || !section || busy || talk !== "off") return;
    setText("");
    setBubbles((b) => [...b, { from: "child", text: msg }]);
    setBusy(true);
    stopTimers();
    setMood("thinking");
    try {
      const token = await sessionToken();
      if (!token) return router.replace("/acceso");
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ childId: child.id, section, text: msg, lang }),
      });
      const data = (await res.json()) as { reply?: string; error?: string; blocked?: boolean; options?: string[] };
      const reply = data.reply ?? data.error ?? t.oops;
      setBubbles((b) => [...b, { from: "lumi", text: reply, blocked: data.blocked, options: data.options }]);
      if (data.blocked || !data.reply) moodFor("surprised", 1600);
      else {
        addLight();
        speak(reply);
      }
    } catch {
      setBubbles((b) => [...b, { from: "lumi", text: t.offline }]);
      moodFor("surprised", 1600);
    } finally {
      setBusy(false);
    }
  }

  if (!child) return null;

  const avatar = (
    <LumiAvatar
      band={child.age_band}
      mood={busy ? "thinking" : mood}
      wordTick={wordTick}
      mouthOpen={mouthOpen}
      onTap={() => moodFor("happy", 1200)}
    />
  );

  // Pantalla de inicio: Lumi en el centro y las secciones flotando a su alrededor como globos de luz.
  if (!section) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-8 text-center">
        <h1 className="text-3xl font-extrabold text-aurora sm:text-4xl">{t.hi(child.nickname)}</h1>
        <p className="mt-1 text-lg text-slate-300">{t.sub}</p>
        <div className="orbit orbit-home mt-2">
          <div className="orbit-center">{avatar}</div>
          {(Object.keys(SECTIONS) as SectionKey[]).filter((k) => child.sections.includes(k)).map((k, i, all) => {
            const sec = SECTIONS[k];
            // Repartidos en elipse; con número impar, uno queda arriba en el centro.
            const n = all.length;
            const start = n % 2 ? -90 : -90 + 180 / n;
            return (
              <button
                key={k}
                onClick={() => pick(k)}
                aria-label={`${sec.name}: ${sec.tagline}`}
                className={`orb orb-${k}`}
                style={{ ...place(start + (360 * i) / n, 245, 215), ["--delay" as string]: `${i * -0.8}s`, ["--dur" as string]: `${3.8 + (i % 3) * 0.5}s` }}
              >
                <span className="orb-emoji">{sec.emoji}</span>
                <span className="orb-name orb-card">
                  <b>{sec.name}</b>
                  <span className="orb-desc">{sec.tagline}</span>
                </span>
              </button>
            );
          })}
        </div>
        {lights !== null && <SkyMeter lights={lights} t={t} />}
        <Link href="/panel" className="mt-6 inline-block text-sm text-slate-400 underline">
          {t.panel}
        </Link>
      </div>
    );
  }

  const s = SECTIONS[section];
  const canTalk = !!child.voice_enabled;
  return (
    // Ocupa justo la altura de la pantalla: solo se desplaza la lista de mensajes y Lumi siempre se ve.
    <div className="chat-shell mx-auto flex w-full max-w-6xl flex-col gap-3 px-3 py-3 md:flex-row md:gap-6 md:px-4">
      <aside ref={lumiBox} className="chat-lumi">
        <div className={`orbit orbit-chat ${tall ? "orbit-tall" : ""}`}>
          <div className="orbit-center">{avatar}</div>
          <button
            onClick={() => {
              sayId.current++;
              stopSpeaking();
              player.current?.stop();
              stopTimers();
              setMood("idle");
              setSection(null);
            }}
            title={t.changeTitle}
            aria-label={t.changeAria(s.name)}
            className={`orb orb-sm orb-${section}`}
            style={{ ...(tall ? place(240, 200, 202) : place(205, 135, 135)), ["--delay" as string]: "-0.6s", ["--dur" as string]: "3.8s" }}
          >
            <span className="orb-emoji">{s.emoji}</span>
            <span className="orb-name">{t.change}</span>
          </button>
          <button
            onClick={() => {
              if (voice) {
                sayId.current++;
                stopSpeaking();
                player.current?.stop();
              }
              setVoice(!voice);
            }}
            title={voice ? t.mute : t.unmute}
            aria-pressed={voice}
            className="orb orb-sm orb-voice"
            style={{ ...(tall ? place(-60, 200, 202) : place(-25, 135, 135)), ["--delay" as string]: "-1.7s", ["--dur" as string]: "4.3s" }}
          >
            <span className="orb-emoji">{voice ? "🔊" : "🔇"}</span>
            <span className="orb-name">{voice ? t.voiceOn : t.voiceOff}</span>
          </button>
          {canTalk && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                void talkStart();
              }}
              onPointerUp={() => void talkEnd()}
              onPointerCancel={() => void talkEnd()}
              onContextMenu={(e) => e.preventDefault()}
              disabled={busy || talk === "waiting" || talk === "playing"}
              aria-label={t.holdAria}
              title={t.holdTitle}
              className={`orb orb-lg orb-mic ${talk === "recording" ? "orb-rec" : ""}`}
              style={{ ...place(90, 0, tall ? 215 : 200), ["--lvl" as string]: micLevel, ["--delay" as string]: "-1.1s", ["--dur" as string]: "3.4s" }}
            >
              <span className="orb-emoji">{talk === "waiting" ? "⏳" : talk === "playing" ? "🔊" : "🎤"}</span>
              <span className="orb-name">{talk === "recording" ? t.listening : t.hold}</span>
            </button>
          )}
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1" aria-live="polite">
          {bubbles.map((b, i) => (
            <div key={i} className={`flex ${b.from === "child" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[92%] whitespace-pre-wrap rounded-3xl px-4 py-2.5 text-base leading-relaxed xl:px-5 xl:py-3 xl:text-lg ${
                  b.from === "child" ? "bubble-child" : "bubble-lumi"
                } ${b.blocked ? "ring-2 ring-amber-300/70" : ""}`}
              >
                {b.text.replace(/[*#_`]+/g, "")}
                {b.from === "lumi" && (
                  <button onClick={() => speak(b.text, true)} className="ml-2 align-middle text-base" aria-label={t.listen}>🔊</button>
                )}
              </div>
            </div>
          ))}
          {busy && <div className="text-slate-400">{t.thinking}</div>}
        </div>

        {cheer && (
          <div role="status" className="cheer mt-2 self-center rounded-full px-4 py-1.5 text-sm font-extrabold">
            {cheer}
          </div>
        )}
        {!busy && talk === "off" && bubbles[bubbles.length - 1]?.from === "lumi" && (
          <div className="mt-3 flex flex-wrap gap-2" aria-label={t.quick}>
            {suggestionsFor(section, child.age_band, bubbles.length > 1, bubbles[bubbles.length - 1]?.text, bubbles[bubbles.length - 1]?.options, lang).map((q) => (
              <button key={q} type="button" onClick={() => void ask(q)} className={`chip chip-${section}`}>
                {q}
              </button>
            ))}
          </div>
        )}
        <form onSubmit={send} className="mt-3 flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            placeholder={canTalk ? t.typeMic : t.type}
            className="input text-lg"
            aria-label={t.yourMsg}
          />
          <button type="submit" disabled={busy || talk !== "off" || !text.trim()} className="btn-primary">{t.send}</button>
        </form>
        {talk === "recording" && (
          <p className="mt-1 text-center text-xs text-slate-400">{t.recHint}</p>
        )}
      </div>
    </div>
  );
}
