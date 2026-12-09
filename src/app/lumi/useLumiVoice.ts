"use client";

/**
 * Todo lo que Lumi dice en voz alta y cómo se mueve mientras habla.
 * Everything Lumi says aloud and how she moves while speaking.
 *
 * Orden de preferencia / Order of preference:
 *  1. Nova Sonic (/api/speak): la misma voz que en las conversaciones por micrófono.
 *     Nova Sonic (/api/speak): the same voice as in microphone conversations.
 *  2. Voz del navegador, si Sonic no está disponible (sin red, sin permiso de voz…).
 *     Browser voice, if Sonic is unavailable (no network, no voice permission…).
 *  3. Sin voz: la boca se mueve a ritmo de lectura.
 *     No voice: the mouth moves at reading pace.
 */
import { useEffect, useRef, useState } from "react";
import type { LumiMood } from "@/components/LumiAvatar";
import { callApi, readEvents } from "@/lib/api";
import type { Lang } from "@/lib/i18n";
import { StreamPlayer } from "@/lib/talk";
import { stripEmoji, wordCount } from "@/lib/text";
import type { Child } from "@/lib/types";
import { speakAs, stopSpeaking, voiceSupported } from "@/lib/voice";

/** ES: Frases leídas que se recuerdan (las presentaciones de sección se repiten mucho). / EN: Read sentences kept in memory (section intros repeat a lot). */
const CACHE_SIZE = 60;
/** ES: Ritmo de la boca sin voz. / EN: Mouth pace without voice. */
const SILENT_WORD_MS = 220;

export function useLumiVoice(child: Child | null, lang: Lang, voiceOn: boolean) {
  const [mood, setMood] = useState<LumiMood>("idle");
  /** ES: Sube con cada palabra de la voz del navegador (mueve la boca). / EN: Increases with each browser-voice word (moves the mouth). */
  const [wordTick, setWordTick] = useState(0);
  /** ES: Con Sonic, boca abierta según el volumen real. / EN: With Sonic, mouth open by real volume. */
  const [mouthOpen, setMouthOpen] = useState<boolean | undefined>(undefined);
  const player = useRef<StreamPlayer | null>(null);
  /** ES: Turno de habla actual: una frase nueva invalida las anteriores. / EN: Current speech turn: a new sentence invalidates older ones. */
  const sayId = useRef(0);
  const cache = useRef(new Map<string, string[]>());
  const moodTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flapTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  /** ES: Para los temporizadores de gesto y de boca. / EN: Stops the mood and mouth timers. */
  function stopTimers() {
    if (moodTimer.current) clearTimeout(moodTimer.current);
    if (flapTimer.current) clearInterval(flapTimer.current);
  }

  /** ES: Pone a Lumi en un estado un rato y luego la devuelve a reposo. / EN: Puts Lumi in a mood for a while, then back to idle. */
  function moodFor(m: LumiMood, ms: number) {
    stopTimers();
    setMood(m);
    moodTimer.current = setTimeout(() => setMood("idle"), ms);
  }

  /** ES: Calla a Lumi del todo (cualquier voz y lo que estuviera por llegar). / EN: Silences Lumi completely (any voice and anything still on its way). */
  function hush() {
    sayId.current++;
    stopSpeaking();
    player.current?.stop();
    stopTimers();
  }

  /**
   * ES: Reproductor nuevo para el audio de Sonic, con la boca y el gesto conectados.
   * EN: New player for Sonic audio, with mouth and mood wired up.
   */
  function newPlayer(onEnd?: () => void): StreamPlayer {
    player.current?.stop();
    const p = new StreamPlayer();
    player.current = p;
    p.onSyllable = setMouthOpen;
    p.onEnd = () => {
      setMouthOpen(undefined);
      setMood("idle");
      onEnd?.();
    };
    return p;
  }

  /**
   * ES: Dice una frase con la voz de Sonic. Devuelve false si no ha podido (para usar otra voz).
   * EN: Says a sentence with Sonic's voice. Returns false if it couldn't (so another voice is used).
   */
  async function sonicSay(said: string): Promise<boolean> {
    if (!child?.voice_enabled) return false;
    const id = ++sayId.current;
    const stale = () => id !== sayId.current;
    const key = `${lang}|${said}`;

    const cached = cache.current.get(key);
    if (cached) {
      const p = newPlayer();
      setMood("speaking");
      cached.forEach((c) => p.push(c));
      p.finish();
      return true;
    }

    let res: Response;
    try {
      res = await callApi("/api/speak", { childId: child.id, text: said.slice(0, 700), lang });
    } catch {
      return stale();
    }
    if (!res.ok) return stale();
    if (stale()) return true; // ya habla otra frase / another sentence is already playing

    const p = newPlayer();
    const chunks: string[] = [];
    let complete = true;
    try {
      await readEvents(res, (e) => {
        if (e.type === "audio" && e.data && !stale()) {
          if (!chunks.length) setMood("speaking");
          chunks.push(e.data);
          p.push(e.data);
        } else if (e.type === "error" || (e.type === "done" && e.stopped)) complete = false;
      });
    } catch {
      complete = false;
    }
    p.finish();
    if (!chunks.length) return stale();
    // Solo se recuerda una lectura completa. / Only a complete reading is remembered.
    if (complete) {
      if (cache.current.size >= CACHE_SIZE) cache.current.clear();
      cache.current.set(key, chunks);
    }
    return true;
  }

  /**
   * ES: Dice una frase con la voz del navegador, o sin voz moviendo la boca a ritmo de lectura.
   * EN: Says a sentence with the browser voice, or silently moving the mouth at reading pace.
   */
  function speakBrowser(said: string, withVoice: boolean) {
    if (withVoice && child && voiceSupported()) {
      speakAs(
        child.age_band,
        said,
        { onStart: () => setMood("speaking"), onWord: () => setWordTick((n) => n + 1), onEnd: () => setMood("idle") },
        lang,
      );
      return;
    }
    stopSpeaking();
    const total = Math.min(wordCount(said), 30);
    let n = 0;
    setMood("speaking");
    flapTimer.current = setInterval(() => {
      setWordTick((x) => x + 1);
      if (++n >= total) {
        stopTimers();
        setMood("idle");
      }
    }, SILENT_WORD_MS);
  }

  /**
   * ES: Lumi dice un texto: con Sonic si el niño tiene voz; si falla, con el navegador.
   * EN: Lumi says a text: with Sonic if the child has voice; if that fails, with the browser.
   */
  function speak(text: string, withVoice = voiceOn) {
    stopTimers();
    const said = stripEmoji(text).trim();
    if (!said) return;
    if (withVoice && child?.voice_enabled) {
      stopSpeaking();
      setMood("thinking");
      void sonicSay(said).then((ok) => ok || speakBrowser(said, withVoice));
      return;
    }
    speakBrowser(said, withVoice);
  }

  // Al salir de la pantalla, silencio total. / On leaving the screen, total silence.
  useEffect(
    () => () => {
      sayId.current++;
      stopSpeaking();
      player.current?.stop();
      if (moodTimer.current) clearTimeout(moodTimer.current);
      if (flapTimer.current) clearInterval(flapTimer.current);
    },
    [],
  );

  return { mood, setMood, wordTick, mouthOpen, speak, hush, moodFor, newPlayer, stopTimers };
}
