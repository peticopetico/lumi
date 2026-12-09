"use client";

/**
 * Hablar con Lumi manteniendo pulsado el micrófono: graba, envía a /api/voice y reproduce la
 * respuesta según llega, mostrando lo que se ha oído y lo que dice Lumi.
 * Talking to Lumi by holding the microphone: records, sends to /api/voice and plays the reply as
 * it arrives, showing what was heard and what Lumi says.
 */
import { useEffect, useRef, useState } from "react";
import { callApi, NoSessionError, readEvents } from "@/lib/api";
import type { Lang } from "@/lib/i18n";
import { pcmToBase64, startRecording, type Recording } from "@/lib/talk";
import type { Child, SectionKey } from "@/lib/types";
import { replaceLastChild, upsertVoiceReply, type Bubble } from "./bubbles";
import type { LumiTexts } from "./texts";
import type { useLumiVoice } from "./useLumiVoice";

/** ES: Estado del micrófono. / EN: Microphone state. */
export type TalkState = "off" | "recording" | "waiting" | "playing";

/** ES: Una grabación más corta se toma como toque accidental. / EN: A shorter recording counts as an accidental tap. */
const MIN_SECONDS = 0.4;
const MAX_SECONDS = 15;
const MIC_RATE = 16000;

interface TalkDeps {
  child: Child | null;
  section: SectionKey | null;
  lang: Lang;
  t: LumiTexts;
  voice: ReturnType<typeof useLumiVoice>;
  setBubbles: React.Dispatch<React.SetStateAction<Bubble[]>>;
  /** ES: Suma una luz al cielo del niño. / EN: Adds a light to the child's sky. */
  addLight: () => void;
  /** ES: Sin sesión: volver al acceso. / EN: No session: back to sign-in. */
  onNoSession: () => void;
}

export function useTalk({ child, section, lang, t, voice, setBubbles, addLight, onNoSession }: TalkDeps) {
  const [talk, setTalk] = useState<TalkState>("off");
  const [micLevel, setMicLevel] = useState(0);
  const rec = useRef<Recording | null>(null);

  /** ES: Mantener pulsado: empieza a grabar. / EN: Press and hold: starts recording. */
  async function talkStart() {
    if (!child || !section || talk !== "off") return;
    voice.hush();
    try {
      setTalk("recording");
      voice.setMood("idle");
      rec.current = await startRecording(MAX_SECONDS, setMicLevel);
    } catch {
      setTalk("off");
      setBubbles((b) => [...b, { from: "lumi", text: t.mic }]);
    }
  }

  /** ES: Soltar: envía la grabación y reproduce la respuesta según llega. / EN: Release: sends the recording and plays the reply as it arrives. */
  async function talkEnd() {
    const r = rec.current;
    rec.current = null;
    setMicLevel(0);
    if (!r || !child || !section) return setTalk("off");
    const pcm = await r.stop();
    if (pcm.length < MIC_RATE * MIN_SECONDS) {
      setTalk("off");
      return voice.moodFor("surprised", 900);
    }
    setTalk("waiting");
    voice.setMood("thinking");
    setBubbles((b) => [...b, { from: "child", text: "🎤 …", voice: true }]);
    try {
      const res = await callApi("/api/voice", { childId: child.id, section, audio: pcmToBase64(pcm), lang });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string; reply?: string; silent?: boolean };
        // No se oyó voz: el globo del niño lo dice y Lumi pide que lo repita. / No voice heard: the child's bubble says so and Lumi asks again.
        if (data.silent) setBubbles((b) => replaceLastChild(b, t.unheard));
        throw new Error(data.reply ?? data.error ?? t.cantTalk);
      }
      await playReply(res);
    } catch (e) {
      if (e instanceof NoSessionError) return onNoSession();
      voice.hush();
      const msg = e instanceof Error && e.message ? e.message : t.cantTalk;
      setBubbles((b) => [...b, { from: "lumi", text: msg }]);
      setTalk("off");
      // El niño está hablando, no leyendo: Lumi también lo dice en voz alta. / The child is talking, not reading: Lumi says it aloud too.
      voice.speak(msg);
    }
  }

  /**
   * ES: Muestra y reproduce la respuesta en streaming de /api/voice.
   * EN: Shows and plays the streamed reply from /api/voice.
   */
  async function playReply(res: Response) {
    const p = voice.newPlayer(() => setTalk("off"));
    let lumiText = "";
    let gotAudio = false;
    await readEvents(res, (e) => {
      if (e.type === "transcript") {
        setBubbles((b) => replaceLastChild(b, e.text ? `🎤 ${e.text}` : t.unheard));
      } else if (e.type === "text" && e.text) {
        lumiText += (lumiText ? " " : "") + e.text.trim();
        setBubbles((b) => upsertVoiceReply(b, lumiText, false));
      } else if (e.type === "audio" && e.data) {
        if (!gotAudio) {
          gotAudio = true;
          voice.setMood("speaking");
          setTalk("playing");
        }
        p.push(e.data);
      } else if (e.type === "done") {
        setBubbles((b) => upsertVoiceReply(b, e.reply ?? lumiText, !!e.blocked));
        if (!e.blocked && e.reply) addLight();
        // Sin audio aprobado (filtro, no entendido, límite…): se lee el texto. / No approved audio (filter, not understood, limit…): the text is read.
        if (!gotAudio && e.reply) {
          p.stop();
          setTalk("off");
          if (e.blocked) voice.moodFor("surprised", 1400);
          voice.speak(e.reply);
        }
      } else if (e.type === "error") {
        throw new Error(e.error);
      }
    });
    p.finish();
  }

  // Al salir de la pantalla, se suelta el micrófono. / On leaving the screen, the microphone is released.
  useEffect(() => () => rec.current?.cancel(), []);

  return { talk, micLevel, talkStart, talkEnd };
}
