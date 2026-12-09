import { randomUUID } from "node:crypto";
import {
  BedrockRuntimeClient,
  InvokeModelWithBidirectionalStreamCommand,
  type InvokeModelWithBidirectionalStreamInput,
} from "@aws-sdk/client-bedrock-runtime";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { NodeHttp2Handler } from "@smithy/node-http-handler";

/**
 * Un turno de conversación por voz con Amazon Nova 2 Sonic, en Estocolmo.
 *
 * Se envía la grabación completa del niño y se reciben, en este orden:
 * la transcripción de lo que ha dicho, y por cada frase de Lumi su texto y
 * después su audio. Quien llama decide con `onText` si cada frase es segura
 * ANTES de recibir su audio; si devuelve false, el turno se corta en seco.
 */

const REGION = process.env.BEDROCK_REGION ?? "eu-north-1";
const MODEL_ID = process.env.SONIC_MODEL_ID ?? "amazon.nova-2-sonic-v1:0";
/** Voz femenina de Lumi en cada idioma. */
export const SONIC_VOICE = {
  es: process.env.SONIC_VOICE_ID ?? "lupe",
  en: process.env.SONIC_VOICE_ID_EN ?? "tiffany",
} as const;
const IN_RATE = 16000;
export const OUT_RATE = 24000;
const CHUNK_BYTES = 1024; // 32 ms de audio a 16 kHz y 16 bits
const TURN_TIMEOUT_MS = 40000;

let client: BedrockRuntimeClient | null = null;
function bedrock() {
  client ??= new BedrockRuntimeClient({
    region: REGION,
    credentials: fromNodeProviderChain(),
    // El streaming bidireccional necesita HTTP/2.
    requestHandler: new NodeHttp2Handler({ requestTimeout: TURN_TIMEOUT_MS, sessionTimeout: TURN_TIMEOUT_MS }),
  });
  return client;
}

export interface HistoryItem {
  role: "USER" | "ASSISTANT";
  text: string;
}

export interface SonicUsage {
  speechIn: number;
  speechOut: number;
  textIn: number;
  textOut: number;
}

export interface SonicHandlers {
  /** Lo que ha dicho el niño. Devuelve false para cortar el turno. */
  onTranscript: (text: string) => boolean;
  /** Texto de una frase de Lumi, antes de su audio. Devuelve false para cortar el turno. */
  onText: (text: string) => boolean | "skip";
  /** Audio de la frase ya aprobada: PCM 16 bits mono a 24 kHz. */
  onAudio: (pcm: Buffer) => void;
}

export interface SonicResult {
  transcript: string;
  /** Lo que Lumi ha dicho de verdad (frases aprobadas). */
  reply: string;
  /** true si el turno se cortó por el filtro. */
  stopped: boolean;
  usage: SonicUsage;
}

const enc = new TextEncoder();
const ev = (event: unknown) => ({ chunk: { bytes: enc.encode(JSON.stringify({ event })) } });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function sonicTurn(
  opts: {
    system: string;
    history: HistoryItem[];
    /** Grabación del niño. Sin ella (modo lectura), se usa `sayText`. */
    pcm16k?: Buffer;
    /** Modo lectura: texto que Lumi debe decir en voz alta tal cual. */
    sayText?: string;
    maxTokens: number;
    voiceId?: string;
  },
  h: SonicHandlers,
): Promise<SonicResult> {
  const promptName = randomUUID();
  let done = false;

  async function* input(): AsyncGenerator<InvokeModelWithBidirectionalStreamInput> {
    yield ev({
      sessionStart: {
        inferenceConfiguration: { maxTokens: opts.maxTokens, topP: 0.9, temperature: 0.7 },
        turnDetectionConfiguration: { endpointingSensitivity: "HIGH" },
      },
    });
    yield ev({
      promptStart: {
        promptName,
        textOutputConfiguration: { mediaType: "text/plain" },
        audioOutputConfiguration: {
          mediaType: "audio/lpcm",
          sampleRateHertz: OUT_RATE,
          sampleSizeBits: 16,
          channelCount: 1,
          voiceId: opts.voiceId ?? SONIC_VOICE.es,
          encoding: "base64",
          audioType: "SPEECH",
        },
      },
    });

    const text = (role: "SYSTEM" | "USER" | "ASSISTANT", content: string, interactive = false) => {
      const contentName = randomUUID();
      return [
        ev({
          contentStart: {
            promptName,
            contentName,
            type: "TEXT",
            interactive,
            role,
            textInputConfiguration: { mediaType: "text/plain" },
          },
        }),
        ev({ textInput: { promptName, contentName, content } }),
        ev({ contentEnd: { promptName, contentName } }),
      ];
    };
    yield* text("SYSTEM", opts.system);
    for (const item of opts.history) yield* text(item.role, item.text);
    // Modo lectura: el texto entra como turno del usuario y la entrada de audio solo lleva silencio.
    if (opts.sayText) yield* text("USER", opts.sayText, true);

    // Audio del niño, seguido de silencio para que Sonic detecte que ha terminado.
    const audioName = randomUUID();
    yield ev({
      contentStart: {
        promptName,
        contentName: audioName,
        type: "AUDIO",
        interactive: true,
        role: "USER",
        audioInputConfiguration: {
          mediaType: "audio/lpcm",
          sampleRateHertz: IN_RATE,
          sampleSizeBits: 16,
          channelCount: 1,
          audioType: "SPEECH",
          encoding: "base64",
        },
      },
    });
    const all = Buffer.concat([opts.pcm16k ?? Buffer.alloc(0), Buffer.alloc(IN_RATE * 2)]); // + 1 s de silencio
    for (let i = 0; i < all.length && !done; i += CHUNK_BYTES) {
      yield ev({ audioInput: { promptName, contentName: audioName, content: all.subarray(i, i + CHUNK_BYTES).toString("base64") } });
      // Algo más rápido que el tiempo real: Sonic espera audio "en directo".
      if ((i / CHUNK_BYTES) % 8 === 7) await sleep(40);
    }
    // Silencio de relleno (lento, para no pagar tokens de más) hasta que acabe la respuesta.
    const quiet = Buffer.alloc(CHUNK_BYTES * 8).toString("base64");
    const started = Date.now();
    while (!done && Date.now() - started < TURN_TIMEOUT_MS) {
      yield ev({ audioInput: { promptName, contentName: audioName, content: quiet } });
      await sleep(256);
    }
    yield ev({ contentEnd: { promptName, contentName: audioName } });
    yield ev({ promptEnd: { promptName } });
    yield ev({ sessionEnd: {} });
  }

  const res = await bedrock().send(new InvokeModelWithBidirectionalStreamCommand({ modelId: MODEL_ID, body: input() }));

  const dec = new TextDecoder();
  const contents = new Map<string, { type: string; role: string; stage?: string }>();
  let transcript = "";
  let transcriptChecked = false;
  const approved: string[] = [];
  let audioAllowed = false;
  let stopped = false;
  let audioEnded = false;
  let finishBy = 0;
  const usage: SonicUsage = { speechIn: 0, speechOut: 0, textIn: 0, textOut: 0 };
  const deadline = Date.now() + TURN_TIMEOUT_MS;

  const stop = () => {
    stopped = true;
    done = true;
  };

  try {
    for await (const part of res.body ?? []) {
      if (part.chunk?.bytes) {
        const e = (JSON.parse(dec.decode(part.chunk.bytes)) as { event?: Record<string, Record<string, unknown>> }).event ?? {};
        if (e.contentStart) {
          const c = e.contentStart as { contentId: string; type: string; role: string; additionalModelFields?: string };
          let stage: string | undefined;
          try {
            stage = c.additionalModelFields ? JSON.parse(c.additionalModelFields).generationStage : undefined;
          } catch {}
          contents.set(c.contentId, { type: c.type, role: c.role, stage });
          // Antes del primer texto de Lumi, revisar lo que ha dicho el niño.
          if (c.role === "ASSISTANT" && !transcriptChecked) {
            transcriptChecked = true;
            if (!h.onTranscript(transcript.trim())) stop();
          }
        } else if (e.textOutput) {
          const t = e.textOutput as { contentId: string; content: string };
          const c = contents.get(t.contentId);
          if (c?.role === "USER") transcript += (transcript ? " " : "") + t.content;
          else if (c?.role === "ASSISTANT" && c.stage !== "FINAL") {
            // Texto previo de una frase: se aprueba (o no) antes de dejar pasar su audio.
            const verdict = h.onText(t.content);
            if (verdict === true) {
              approved.push(t.content.trim());
              audioAllowed = true;
            } else if (verdict === "skip") {
              // Frase que sobra (p. ej. repetida): no suena, pero el turno sigue.
              audioAllowed = false;
            } else {
              audioAllowed = false;
              stop();
            }
          }
        } else if (e.audioOutput) {
          if (audioAllowed && !stopped) h.onAudio(Buffer.from((e.audioOutput as { content: string }).content, "base64"));
        } else if (e.contentEnd) {
          const c = e.contentEnd as { contentId: string; type: string; stopReason?: string };
          const meta = contents.get(c.contentId);
          if (c.type === "AUDIO" && meta?.role === "ASSISTANT" && c.stopReason !== "PARTIAL_TURN") {
            audioEnded = true;
            finishBy = Date.now() + 800;
          }
        } else if (e.usageEvent) {
          const t = (e.usageEvent as { details?: { total?: { input?: Record<string, number>; output?: Record<string, number> } } })
            .details?.total;
          if (t) {
            usage.speechIn = t.input?.speechTokens ?? usage.speechIn;
            usage.textIn = t.input?.textTokens ?? usage.textIn;
            usage.speechOut = t.output?.speechTokens ?? usage.speechOut;
            usage.textOut = t.output?.textTokens ?? usage.textOut;
          }
        } else if (e.completionEnd) {
          done = true;
        }
      } else {
        const err = Object.entries(part).find(([k]) => k !== "chunk");
        if (err) throw new Error(`sonic_stream_${err[0]}: ${JSON.stringify(err[1]).slice(0, 300)}`);
      }
      if ((audioEnded && Date.now() > finishBy) || Date.now() > deadline) done = true;
      if (done) break;
    }
  } finally {
    done = true;
  }

  if (!transcriptChecked && transcript.trim() && !h.onTranscript(transcript.trim())) stopped = true;
  return { transcript: transcript.trim(), reply: approved.join(" ").trim(), stopped, usage };
}

/** Coste aproximado en USD con los precios de Nova 2 Sonic en eu-north-1 (diciembre 2026). */
export function sonicCostUsd(u: SonicUsage) {
  return (u.speechIn * 0.00291 + u.speechOut * 0.01165 + u.textIn * 0.000363 + u.textOut * 0.002992) / 1000;
}
