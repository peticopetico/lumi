"use client";

/**
 * Hablar con Lumi: grabación del micrófono (PCM 16 kHz) y reproducción en
 * streaming de la voz de Nova 2 Sonic (PCM 24 kHz), con detección de sílabas
 * para mover la boca del avatar.
 */

const WORKLET = `
class Rec extends AudioWorkletProcessor {
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) this.port.postMessage(ch.slice(0));
    return true;
  }
}
registerProcessor("lumi-rec", Rec);
`;

export interface Recording {
  stop: () => Promise<Int16Array>;
  cancel: () => void;
}

/** Empieza a grabar. Pide permiso de micrófono la primera vez. */
export async function startRecording(maxSeconds = 15, onLevel?: (v: number) => void): Promise<Recording> {
  const media = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const ctx = new AudioContext({ sampleRate: 16000 });
  const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
  await ctx.audioWorklet.addModule(url);
  URL.revokeObjectURL(url);
  const src = ctx.createMediaStreamSource(media);
  const node = new AudioWorkletNode(ctx, "lumi-rec");
  const parts: Float32Array[] = [];
  let samples = 0;
  const max = maxSeconds * 16000;
  node.port.onmessage = (e: MessageEvent<Float32Array>) => {
    if (samples >= max) return;
    parts.push(e.data);
    samples += e.data.length;
    if (onLevel) {
      let s = 0;
      for (const v of e.data) s += v * v;
      onLevel(Math.min(1, Math.sqrt(s / e.data.length) * 6));
    }
  };
  src.connect(node);

  const close = () => {
    media.getTracks().forEach((t) => t.stop());
    void ctx.close();
  };
  return {
    cancel: close,
    stop: async () => {
      close();
      const pcm = new Int16Array(samples);
      let o = 0;
      for (const p of parts) {
        for (let i = 0; i < p.length && o < samples; i++) {
          const v = Math.max(-1, Math.min(1, p[i]));
          pcm[o++] = v < 0 ? v * 0x8000 : v * 0x7fff;
        }
      }
      return pcm;
    },
  };
}

export function pcmToBase64(pcm: Int16Array) {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Reproduce trozos PCM 16 bits mono uno detrás de otro, sin huecos. */
export class StreamPlayer {
  private ctx: AudioContext;
  private analyser: AnalyserNode;
  private at = 0;
  private sources = new Set<AudioBufferSourceNode>();
  private raf = 0;
  private open = false;
  private finished = false;
  onSyllable?: (open: boolean) => void;
  onEnd?: () => void;

  constructor(
    private rate = 24000,
    /** Un 3 % más rápida: suena más ágil sin cambiar apenas el tono. */
    private speed = 1.03,
  ) {
    this.ctx = new AudioContext();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 512;
    this.analyser.connect(this.ctx.destination);
    this.watch();
  }

  push(base64: string) {
    const bin = atob(base64);
    const n = bin.length >> 1;
    const buf = this.ctx.createBuffer(1, n, this.rate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8);
      ch[i] = (v >= 0x8000 ? v - 0x10000 : v) / 0x8000;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = this.speed;
    src.connect(this.analyser);
    this.at = Math.max(this.at, this.ctx.currentTime + 0.05);
    src.start(this.at);
    this.at += buf.duration / this.speed;
    this.sources.add(src);
    src.onended = () => {
      this.sources.delete(src);
      this.maybeEnd();
    };
  }

  /** No llegarán más trozos: avisa con onEnd cuando acabe de sonar. */
  finish() {
    this.finished = true;
    this.maybeEnd();
  }

  stop() {
    this.sources.forEach((s) => {
      try {
        s.stop();
      } catch {}
    });
    this.sources.clear();
    this.finished = true;
    this.maybeEnd();
  }

  private maybeEnd() {
    if (!this.finished || this.sources.size) return;
    cancelAnimationFrame(this.raf);
    void this.ctx.close();
    this.onEnd?.();
    this.onEnd = undefined;
  }

  /** Abre la boca al subir el volumen y la cierra al bajar: una "sílaba". */
  private watch() {
    const data = new Uint8Array(this.analyser.fftSize);
    const tick = () => {
      this.analyser.getByteTimeDomainData(data);
      let s = 0;
      for (const v of data) s += (v - 128) * (v - 128);
      const rms = Math.sqrt(s / data.length) / 128;
      if (!this.open && rms > 0.06) {
        this.open = true;
        this.onSyllable?.(this.open);
      } else if (this.open && rms < 0.03) {
        this.open = false;
        this.onSyllable?.(this.open);
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
}
