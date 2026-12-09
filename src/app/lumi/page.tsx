"use client";

/**
 * Pantalla de Lumi para el niño: primero, Lumi rodeada de las secciones como globos de luz;
 * después, la conversación de la sección elegida (escrita, con respuestas tocables, o por voz).
 * Lumi's screen for the child: first, Lumi surrounded by the sections as orbs of light;
 * then, the conversation in the chosen section (written, with tappable answers, or by voice).
 *
 * La voz vive en useLumiVoice; el micrófono, en useTalk. / Voice lives in useLumiVoice; the microphone, in useTalk.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import LumiAvatar from "@/components/LumiAvatar";
import { useLang } from "@/components/LangProvider";
import { callApi, NoSessionError } from "@/lib/api";
import { backend, CHILD_KEY } from "@/lib/backend";
import { SECTION_KEYS, sectionsIn } from "@/lib/sections";
import { suggestionsFor } from "@/lib/suggestions";
import type { Child, SectionKey } from "@/lib/types";
import { place, type Bubble } from "./bubbles";
import { LIGHTS_PER_STAR, SkyMeter } from "./SkyMeter";
import { T } from "./texts";
import { useLumiVoice } from "./useLumiVoice";
import { useTalk } from "./useTalk";

/** ES: Duración del aviso «¡Ha nacido una estrella!». / EN: How long the "A star was born!" notice stays. */
const CHEER_MS = 3800;

/** ES: El perfil elegido en el panel (sessionStorage; en el servidor no existe). / EN: Profile chosen in the dashboard (sessionStorage; absent on the server). */
function useChosenChild(): Child | null {
  const raw = useSyncExternalStore(
    () => () => {},
    () => sessionStorage.getItem(CHILD_KEY),
    () => null,
  );
  return useMemo(() => (raw ? (JSON.parse(raw) as Child) : null), [raw]);
}

export default function LumiScreen() {
  const router = useRouter();
  const { lang } = useLang();
  const t = T[lang];
  const SECTIONS = sectionsIn(lang);
  const child = useChosenChild();

  const [section, setSection] = useState<SectionKey | null>(null);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [tall, setTall] = useState(false);
  /** ES: Luces encendidas: una por mensaje del niño (null = cargando). / EN: Lights on: one per child message (null = loading). */
  const [lights, setLights] = useState<number | null>(null);
  const [cheer, setCheer] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const lumiBox = useRef<HTMLElement>(null);
  const greeted = useRef(false);

  const voice = useLumiVoice(child, lang, voiceOn);
  const goSignIn = () => router.replace("/acceso");
  const { talk, micLevel, talkStart, talkEnd } = useTalk({ child, section, lang, t, voice, setBubbles, addLight, onNoSession: goSignIn });

  /** ES: Suma una luz y celebra cuando nace una estrella. / EN: Adds a light and celebrates when a star is born. */
  function addLight() {
    setLights((n) => {
      const next = (n ?? 0) + 1;
      if (next % LIGHTS_PER_STAR === 0) {
        setCheer(t.star(next / LIGHTS_PER_STAR));
        setTimeout(() => setCheer(""), CHEER_MS);
      }
      return next;
    });
  }

  /** ES: Entra en una sección: Lumi la presenta. / EN: Enters a section: Lumi introduces it. */
  function pick(s: SectionKey) {
    setSection(s);
    setBubbles([{ from: "lumi", text: t.open[s] }]);
    voice.speak(t.open[s]);
  }

  /** ES: Vuelve a los globos de secciones. / EN: Goes back to the section orbs. */
  function leaveSection() {
    voice.hush();
    voice.setMood("idle");
    setSection(null);
  }

  /** ES: Activa o silencia la voz de Lumi. / EN: Turns Lumi's voice on or off. */
  function toggleVoice() {
    if (voiceOn) voice.hush();
    setVoiceOn(!voiceOn);
  }

  /** ES: Envía un mensaje escrito (o una respuesta tocada) a /api/chat. / EN: Sends a written message (or a tapped answer) to /api/chat. */
  async function ask(msg: string) {
    if (!msg || !child || !section || busy || talk !== "off") return;
    setText("");
    setBubbles((b) => [...b, { from: "child", text: msg }]);
    setBusy(true);
    voice.stopTimers();
    voice.setMood("thinking");
    try {
      const res = await callApi("/api/chat", { childId: child.id, section, text: msg, lang });
      const data = (await res.json()) as { reply?: string; error?: string; blocked?: boolean; options?: string[] };
      const reply = data.reply ?? data.error ?? t.oops;
      setBubbles((b) => [...b, { from: "lumi", text: reply, blocked: data.blocked, options: data.options }]);
      if (data.blocked || !data.reply) voice.moodFor("surprised", 1600);
      else {
        addLight();
        voice.speak(reply);
      }
    } catch (e) {
      if (e instanceof NoSessionError) return goSignIn();
      setBubbles((b) => [...b, { from: "lumi", text: t.offline }]);
      voice.moodFor("surprised", 1600);
    } finally {
      setBusy(false);
    }
  }

  // Sin perfil elegido, al panel. / No chosen profile: back to the dashboard.
  useEffect(() => {
    if (!sessionStorage.getItem(CHILD_KEY)) router.replace("/panel");
  }, [router]);

  // Luces del cielo: mensajes que el niño ha enviado en total. / Sky lights: messages the child has sent in total.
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

  // Lumi llena el hueco de su columna. Dos formas del anillo, ancha (globos a los lados) o alta
  // (globos sobre los hombros): se elige la que deja a Lumi más grande.
  // Lumi fills her column. Two ring shapes, wide (orbs at the sides) or tall (orbs over the
  // shoulders): whichever makes Lumi biggest is used.
  useEffect(() => {
    const box = lumiBox.current;
    if (!box) return;
    const fit = () => {
      const wide = Math.min(box.clientWidth / 360, box.clientHeight / 470);
      const high = Math.min(box.clientWidth / 290, box.clientHeight / 500);
      setTall(high > wide);
      box.style.setProperty("--fit", Math.max(0.45, Math.min(1.75, Math.max(wide, high))).toFixed(3));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, [section]);

  // Lumi se presenta una sola vez, en la pantalla de los globos. / Lumi introduces herself once, on the orbs screen.
  useEffect(() => {
    if (!child || section || greeted.current) return;
    greeted.current = true;
    voice.speak(t.greet(child.nickname));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [child, section]);

  // Baja al último mensaje desplazando SOLO la lista. / Scrolls to the last message moving ONLY the list.
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [bubbles, busy]);

  if (!child) return null;

  const avatar = (
    <LumiAvatar
      band={child.age_band}
      mood={busy ? "thinking" : voice.mood}
      wordTick={voice.wordTick}
      mouthOpen={voice.mouthOpen}
      onTap={() => voice.moodFor("happy", 1200)}
    />
  );

  // Inicio: Lumi en el centro y las secciones flotando alrededor. / Home: Lumi in the centre with the sections floating around.
  if (!section) {
    const allowed = SECTION_KEYS.filter((k) => child.sections.includes(k));
    // Repartidos en elipse; con número impar, uno queda arriba en el centro. / Spread on an ellipse; with an odd count, one sits top centre.
    const start = allowed.length % 2 ? -90 : -90 + 180 / allowed.length;
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-8 text-center">
        <h1 className="text-3xl font-extrabold text-aurora sm:text-4xl">{t.hi(child.nickname)}</h1>
        <p className="mt-1 text-lg text-slate-300">{t.sub}</p>
        <div className="orbit orbit-home mt-2">
          <div className="orbit-center">{avatar}</div>
          {allowed.map((k, i) => {
            const sec = SECTIONS[k];
            return (
              <button
                key={k}
                onClick={() => pick(k)}
                aria-label={`${sec.name}: ${sec.tagline}`}
                className={`orb orb-${k}`}
                style={{ ...place(start + (360 * i) / allowed.length, 245, 215), ["--delay" as string]: `${i * -0.8}s`, ["--dur" as string]: `${3.8 + (i % 3) * 0.5}s` }}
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

  // Conversación: ocupa justo la pantalla; solo se desplaza la lista. / Conversation: fills the screen exactly; only the list scrolls.
  const s = SECTIONS[section];
  const canTalk = !!child.voice_enabled;
  const last = bubbles.at(-1);
  return (
    <div className="chat-shell mx-auto flex w-full max-w-6xl flex-col gap-3 px-3 py-3 md:flex-row md:gap-6 md:px-4">
      <aside ref={lumiBox} className="chat-lumi">
        <div className={`orbit orbit-chat ${tall ? "orbit-tall" : ""}`}>
          <div className="orbit-center">{avatar}</div>
          <button
            onClick={leaveSection}
            title={t.changeTitle}
            aria-label={t.changeAria(s.name)}
            className={`orb orb-sm orb-${section}`}
            style={{ ...(tall ? place(240, 200, 202) : place(205, 135, 135)), ["--delay" as string]: "-0.6s", ["--dur" as string]: "3.8s" }}
          >
            <span className="orb-emoji">{s.emoji}</span>
            <span className="orb-name">{t.change}</span>
          </button>
          <button
            onClick={toggleVoice}
            title={voiceOn ? t.mute : t.unmute}
            aria-pressed={voiceOn}
            className="orb orb-sm orb-voice"
            style={{ ...(tall ? place(-60, 200, 202) : place(-25, 135, 135)), ["--delay" as string]: "-1.7s", ["--dur" as string]: "4.3s" }}
          >
            <span className="orb-emoji">{voiceOn ? "🔊" : "🔇"}</span>
            <span className="orb-name">{voiceOn ? t.voiceOn : t.voiceOff}</span>
          </button>
          {canTalk && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                if (!busy) void talkStart();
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
                  <button onClick={() => voice.speak(b.text, true)} className="ml-2 align-middle text-base" aria-label={t.listen}>
                    🔊
                  </button>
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
        {!busy && talk === "off" && last?.from === "lumi" && (
          <div className="mt-3 flex flex-wrap gap-2" aria-label={t.quick}>
            {suggestionsFor(section, child.age_band, bubbles.length > 1, last.text, last.options, lang).map((q) => (
              <button key={q} type="button" onClick={() => void ask(q)} className={`chip chip-${section}`}>
                {q}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask(text.trim());
          }}
          className="mt-3 flex gap-2"
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            placeholder={canTalk ? t.typeMic : t.type}
            className="input text-lg"
            aria-label={t.yourMsg}
          />
          <button type="submit" disabled={busy || talk !== "off" || !text.trim()} className="btn-primary">
            {t.send}
          </button>
        </form>
        {talk === "recording" && <p className="mt-1 text-center text-xs text-slate-400">{t.recHint}</p>}
      </div>
    </div>
  );
}
