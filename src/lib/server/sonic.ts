/**
 * Un turno de voz con Amazon Nova 2 Sonic, en Estocolmo (streaming bidireccional por HTTP/2).
 * One voice turn with Amazon Nova 2 Sonic, in Stockholm (bidirectional streaming over HTTP/2).
 *
 * Dos modos / Two modes:
 *  - Conversación: se envía la grabación del niño y llegan, por orden, su transcripción y, por cada
 *    frase de Lumi, primero su texto y después su audio.
 *    Conversation: the child's recording is sent; back come their transcript and, for each of
 *    Lumi's sentences, first its text and then its audio.
 *  - Lectura (`sayText`): Lumi lee en voz alta un texto ya escrito.
 *    Reading (`sayText`): Lumi reads an already written text aloud.
 *
 * Quien llama decide con `onText` si cada frase puede sonar ANTES de recibir su audio.
 * The caller decides with `onText` whether each sentence may play BEFORE its audio arrives.
 */
import { randomUUID } from "node:crypto";
import {
  BedrockRuntimeClient,
  InvokeModelWithBidirectionalStreamCommand,
  type InvokeModelWithBidirectionalStreamInput,
} from "@aws-sdk/client-bedrock-runtime";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { NodeHttp2Handler } from "@smithy/node-http-handler";
import type { Lang } from "../i18n";
import { IN_RATE } from "./audio";

const REGION = process.env.BEDROCK_REGION ?? "eu-north-1";
const MODEL_ID = process.env.SONIC_MODEL_ID ?? "amazon.nova-2-sonic-v1:0";

/** ES: Voz femenina de Lumi en cada idioma. / EN: Lumi's female voice in each language. */
export const SONIC_VOICE: Record<Lang, string> = {
  es: process.env.SONIC_VOICE_ID ?? "lupe",
  en: process.env.SONIC_VOICE_ID_EN ?? "tiffany",
};

/** ES: Frecuencia del audio de Lumi. / EN: Sample rate of Lumi's audio. */
export const OUT_RATE = 24000;
const CHUNK_BYTES = 1024; // 32 ms a 16 kHz y 16 bits / 32 ms at 16 kHz, 16-bit
const TURN_TIMEOUT_MS = 40000;
/** ES: Tras el último audio, margen para recibir el uso y cerrar. / EN: After the last audio, time to receive usage and close. */
const TAIL_MS = 800;

let client: BedrockRuntimeClient | null = null;
/** ES: Cliente único (el streaming bidireccional necesita HTTP/2). / EN: Single client (bidirectional streaming needs HTTP/2). */
function bedrock() {
  client ??= new BedrockRuntimeClient({
    region: REGION,
    credentials: fromNodeProviderChain(),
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

/** ES: Veredicto sobre una frase: suena, se salta (sin cortar el turno) o corta el turno. / EN: Verdict on a sentence: plays, is skipped (turn continues) or stops the turn. */
export type SentenceVerdict = true | "skip" | false;

export interface SonicHandlers {
  /** ES: Lo que ha dicho el niño. false corta el turno. / EN: What the child said. false stops the turn. */
  onTranscript: (text: string) => boolean;
  /** ES: Texto de una frase de Lumi, antes de su audio. / EN: Text of one of Lumi's sentences, before its audio. */
  onText: (text: string) => SentenceVerdict;
  /** ES: Audio de una frase aprobada (PCM 16 bits mono, 24 kHz). / EN: Audio of an approved sentence (16-bit mono PCM, 24 kHz). */
  onAudio: (pcm: Buffer) => void;
}

export interface SonicOptions {
  system: string;
  history: HistoryItem[];
  /** ES: Grabación del niño (modo conversación). / EN: The child's recording (conversation mode). */
  pcm16k?: Buffer;
  /** ES: Texto que Lumi debe decir (modo lectura). / EN: Text Lumi must say (reading mode). */
  sayText?: string;
  maxTokens: number;
  voiceId: string;
}

export interface SonicResult {
  transcript: string;
  /** ES: Lo que Lumi ha dicho de verdad (frases aprobadas). / EN: What Lumi actually said (approved sentences). */
  reply: string;
  /** ES: true si el turno se cortó. / EN: true if the turn was stopped. */
  stopped: boolean;
  usage: SonicUsage;
}

/** ES: Estado compartido entre el envío y la recepción. / EN: State shared by the sending and receiving sides. */
interface TurnState {
  done: boolean;
  stopped: boolean;
  transcript: string;
  transcriptChecked: boolean;
  approved: string[];
  audioAllowed: boolean;
  /** Momento en que ya se puede cerrar tras el último audio (0 = aún no). / When we may close after the last audio (0 = not yet). */
  finishBy: number;
  usage: SonicUsage;
  /** Tipo y rol de cada bloque de contenido recibido. / Type and role of each received content block. */
  contents: Map<string, { type: string; role: string; stage?: string }>;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** ES: Envuelve un evento como trozo del stream. / EN: Wraps an event as a stream chunk. */
const event = (e: unknown) => ({ chunk: { bytes: encoder.encode(JSON.stringify({ event: e })) } });

/**
 * ES: Hace un turno completo: envía la petición, procesa las respuestas y devuelve el resultado.
 * EN: Runs a whole turn: sends the request, processes the replies and returns the result.
 */
export async function sonicTurn(opts: SonicOptions, h: SonicHandlers): Promise<SonicResult> {
  const s: TurnState = {
    done: false,
    stopped: false,
    transcript: "",
    transcriptChecked: false,
    approved: [],
    audioAllowed: false,
    finishBy: 0,
    usage: { speechIn: 0, speechOut: 0, textIn: 0, textOut: 0 },
    contents: new Map(),
  };
  const deadline = Date.now() + TURN_TIMEOUT_MS;
  const res = await bedrock().send(
    new InvokeModelWithBidirectionalStreamCommand({ modelId: MODEL_ID, body: requestEvents(opts, s) }),
  );
  try {
    for await (const part of res.body ?? []) {
      if (part.chunk?.bytes) {
        const e = (JSON.parse(decoder.decode(part.chunk.bytes)) as { event?: Record<string, Record<string, unknown>> }).event;
        if (e) handleEvent(e, s, h);
      } else {
        const err = Object.entries(part).find(([k]) => k !== "chunk");
        if (err) throw new Error(`sonic_stream_${err[0]}: ${JSON.stringify(err[1]).slice(0, 300)}`);
      }
      if ((s.finishBy && Date.now() > s.finishBy) || Date.now() > deadline) s.done = true;
      if (s.done) break;
    }
  } finally {
    s.done = true;
  }
  if (!s.transcriptChecked && s.transcript.trim() && !h.onTranscript(s.transcript.trim())) s.stopped = true;
  return { transcript: s.transcript.trim(), reply: s.approved.join(" ").trim(), stopped: s.stopped, usage: s.usage };
}

/**
 * ES: Eventos que se envían a Sonic: sesión, instrucciones, historial, (texto a leer), audio del niño
 *     y, mientras Lumi responde, silencio (Sonic espera audio «en directo» hasta el final).
 * EN: Events sent to Sonic: session, instructions, history, (text to read), the child's audio and,
 *     while Lumi replies, silence (Sonic expects "live" audio until the end).
 */
async function* requestEvents(opts: SonicOptions, s: TurnState): AsyncGenerator<InvokeModelWithBidirectionalStreamInput> {
  const promptName = randomUUID();
  yield event({
    sessionStart: {
      inferenceConfiguration: { maxTokens: opts.maxTokens, topP: 0.9, temperature: 0.7 },
      turnDetectionConfiguration: { endpointingSensitivity: "HIGH" },
    },
  });
  yield event({
    promptStart: {
      promptName,
      textOutputConfiguration: { mediaType: "text/plain" },
      audioOutputConfiguration: {
        mediaType: "audio/lpcm",
        sampleRateHertz: OUT_RATE,
        sampleSizeBits: 16,
        channelCount: 1,
        voiceId: opts.voiceId,
        encoding: "base64",
        audioType: "SPEECH",
      },
    },
  });

  const text = (role: "SYSTEM" | "USER" | "ASSISTANT", content: string, interactive = false) => {
    const contentName = randomUUID();
    return [
      event({
        contentStart: { promptName, contentName, type: "TEXT", interactive, role, textInputConfiguration: { mediaType: "text/plain" } },
      }),
      event({ textInput: { promptName, contentName, content } }),
      event({ contentEnd: { promptName, contentName } }),
    ];
  };
  yield* text("SYSTEM", opts.system);
  for (const item of opts.history) yield* text(item.role, item.text);
  if (opts.sayText) yield* text("USER", opts.sayText, true);

  const audioName = randomUUID();
  yield event({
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
  // Grabación + 1 s de silencio para que Sonic detecte el final. / Recording + 1 s of silence so Sonic detects the end.
  const all = Buffer.concat([opts.pcm16k ?? Buffer.alloc(0), Buffer.alloc(IN_RATE * 2)]);
  for (let i = 0; i < all.length && !s.done; i += CHUNK_BYTES) {
    yield event({ audioInput: { promptName, contentName: audioName, content: all.subarray(i, i + CHUNK_BYTES).toString("base64") } });
    if ((i / CHUNK_BYTES) % 8 === 7) await sleep(40); // algo más rápido que el tiempo real / slightly faster than real time
  }
  // Silencio de relleno, lento para no pagar tokens de más. / Padding silence, slow so as not to pay extra tokens.
  const quiet = Buffer.alloc(CHUNK_BYTES * 8).toString("base64");
  const started = Date.now();
  while (!s.done && Date.now() - started < TURN_TIMEOUT_MS) {
    yield event({ audioInput: { promptName, contentName: audioName, content: quiet } });
    await sleep(256);
  }
  yield event({ contentEnd: { promptName, contentName: audioName } });
  yield event({ promptEnd: { promptName } });
  yield event({ sessionEnd: {} });
}

/**
 * ES: Procesa un evento recibido: transcripción del niño, texto previo de cada frase (se aprueba o no
 *     antes de su audio), audio, fin de bloque y uso de tokens.
 * EN: Handles one received event: the child's transcript, each sentence's preview text (approved or
 *     not before its audio), audio, end of block and token usage.
 */
function handleEvent(e: Record<string, Record<string, unknown>>, s: TurnState, h: SonicHandlers) {
  const stop = () => {
    s.stopped = true;
    s.done = true;
  };

  if (e.contentStart) {
    const c = e.contentStart as { contentId: string; type: string; role: string; additionalModelFields?: string };
    let stage: string | undefined;
    try {
      stage = c.additionalModelFields ? JSON.parse(c.additionalModelFields).generationStage : undefined;
    } catch {}
    s.contents.set(c.contentId, { type: c.type, role: c.role, stage });
    // Antes del primer texto de Lumi, se revisa lo que ha dicho el niño. / Before Lumi's first text, check what the child said.
    if (c.role === "ASSISTANT" && !s.transcriptChecked) {
      s.transcriptChecked = true;
      if (!h.onTranscript(s.transcript.trim())) stop();
    }
  } else if (e.textOutput) {
    const t = e.textOutput as { contentId: string; content: string };
    const c = s.contents.get(t.contentId);
    if (c?.role === "USER") s.transcript += (s.transcript ? " " : "") + t.content;
    // Solo el texto previo (especulativo): el FINAL repite lo mismo. / Only the speculative preview: FINAL repeats it.
    else if (c?.role === "ASSISTANT" && c.stage !== "FINAL") {
      const verdict = h.onText(t.content);
      s.audioAllowed = verdict === true;
      if (verdict === true) s.approved.push(t.content.trim());
      else if (verdict === false) stop();
    }
  } else if (e.audioOutput) {
    if (s.audioAllowed && !s.stopped) h.onAudio(Buffer.from((e.audioOutput as { content: string }).content, "base64"));
  } else if (e.contentEnd) {
    const c = e.contentEnd as { contentId: string; type: string; stopReason?: string };
    const meta = s.contents.get(c.contentId);
    if (c.type === "AUDIO" && meta?.role === "ASSISTANT" && c.stopReason !== "PARTIAL_TURN") s.finishBy = Date.now() + TAIL_MS;
  } else if (e.usageEvent) {
    const t = (e.usageEvent as { details?: { total?: { input?: Record<string, number>; output?: Record<string, number> } } }).details?.total;
    if (t) {
      s.usage.speechIn = t.input?.speechTokens ?? s.usage.speechIn;
      s.usage.textIn = t.input?.textTokens ?? s.usage.textIn;
      s.usage.speechOut = t.output?.speechTokens ?? s.usage.speechOut;
      s.usage.textOut = t.output?.textTokens ?? s.usage.textOut;
    }
  } else if (e.completionEnd) {
    s.done = true;
  }
}

/**
 * ES: Coste aproximado en USD con los precios de Nova 2 Sonic en eu-north-1 (diciembre de 2026).
 * EN: Approximate cost in USD at Nova 2 Sonic prices in eu-north-1 (December 2026).
 */
export function sonicCostUsd(u: SonicUsage): number {
  return (u.speechIn * 0.00291 + u.speechOut * 0.01165 + u.textIn * 0.000363 + u.textOut * 0.002992) / 1000;
}
