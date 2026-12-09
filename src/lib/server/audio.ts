/**
 * Análisis de la grabación del niño (PCM 16 bits mono a 16 kHz).
 * Analysis of the child's recording (16-bit mono PCM at 16 kHz).
 */

export const IN_RATE = 16000;
/** ES: Duración máxima de una grabación. / EN: Maximum recording length. */
export const MAX_SECONDS = 15;
/** ES: Bytes de una grabación de `s` segundos. / EN: Bytes of a recording `s` seconds long. */
export const pcmBytes = (s: number) => Math.round(IN_RATE * 2 * s);

/** ES: Energía (RMS) a partir de la cual un tramo cuenta como voz. / EN: Energy (RMS) above which a frame counts as voice. */
const VOICE_RMS = 500;
const FRAME = 320; // 20 ms

/**
 * ES: Milisegundos con voz de verdad, en tramos de 20 ms. Un tramo cuenta si su energía supera la de
 *     un silencio o un ruido de fondo normal. Sirve para no llamar al modelo con una grabación vacía
 *     (si no, «oye» una respuesta y la felicita).
 * EN: Milliseconds of real voice, in 20 ms frames. A frame counts if its energy is above normal
 *     silence or background noise. Used to avoid calling the model with an empty recording
 *     (otherwise it "hears" an answer and praises it).
 */
export function voicedMs(pcm: Buffer): number {
  const samples = Math.floor(pcm.length / 2);
  let voiced = 0;
  for (let start = 0; start + FRAME <= samples; start += FRAME) {
    let sum = 0;
    for (let i = start; i < start + FRAME; i++) {
      const s = pcm.readInt16LE(i * 2);
      sum += s * s;
    }
    if (Math.sqrt(sum / FRAME) > VOICE_RMS) voiced++;
  }
  return voiced * 20;
}
