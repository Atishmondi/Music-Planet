// A 75-second K-pop-shaped demo made in code (no music rights to clear).
// Intro, verse, pre-chorus build, chorus drop, quiet bridge, final chorus.
export const DEMO_RATE = 32000;
const BPM = 128, BEAT = 60 / BPM, BAR = BEAT * 4, LEN = 75;
const CHORDS = [[220, 261.63, 329.63], [174.61, 220, 261.63], [261.63, 329.63, 392], [196, 246.94, 293.66]];
const ROOTS = [55, 43.65, 65.41, 49];
const LEAD = [659.25, 587.33, 523.25, 587.33, 659.25, 783.99, 659.25, 523.25];

export function makeDemo() {
  const sr = DEMO_RATE, out = new Float32Array(LEN * sr);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  // 0 intro, 1 verse, 2 pre-chorus, 3 chorus, 4 bridge, 5 final chorus
  const section = (t) => (t < 8 ? 0 : t < 22 ? 1 : t < 30 ? 2 : t < 46 ? 3 : t < 56 ? 4 : 5);
  const add = (start, sec, fn) => {
    const s0 = Math.floor(start * sr);
    for (let i = 0; i < sec * sr && s0 + i < out.length; i++) out[s0 + i] += fn(i / sr);
  };

  // Synth pad: bright chord per bar, louder in the choruses.
  for (let i = 0; i < out.length; i++) {
    const t = i / sr, bar = Math.floor(t / BAR), inBar = t - bar * BAR;
    const env = Math.min(1, inBar / 0.05) * Math.exp(-inBar * 0.6);
    const lvl = [0.1, 0.06, 0.08, 0.1, 0.12, 0.11][section(t)] * Math.min(1, t / 2);
    let v = 0;
    for (const f of CHORDS[bar % 4]) v += Math.sin(2 * Math.PI * f * t) + 0.4 * Math.sin(4 * Math.PI * f * t) + 0.2 * Math.sin(6 * Math.PI * f * t);
    out[i] = v * env * lvl;
  }

  for (let t = 0; t < LEN; t += BEAT / 2) {
    const sec = section(t), step = Math.round(t / (BEAT / 2)) % 8, onBeat = step % 2 === 0;
    const root = ROOTS[Math.floor(t / BAR) % 4], chorus = sec === 3 || sec === 5, loud = sec === 5 ? 1.25 : 1;
    if (sec === 0 || sec === 4) continue;
    // Pre-chorus: snare roll that speeds up into the drop.
    if (sec === 2) {
      const rate = t < 26 ? 2 : 4;
      for (let k = 0; k < rate / 2; k++) add(t + k * BEAT / rate, 0.12, (x) => 0.3 * (t - 22) / 8 * rnd() * Math.exp(-x * 30));
      if (onBeat) add(t, 0.25, (x) => 0.5 * Math.sin(2 * Math.PI * (50 * x + 250 * (1 - Math.exp(-x * 30)) / 30)) * Math.exp(-x * 10));
      continue;
    }
    if (onBeat) {
      add(t, 0.3, (x) => 0.75 * loud * Math.sin(2 * Math.PI * (45 * x + 320 * (1 - Math.exp(-x * 28)) / 28)) * Math.exp(-x * 9));
      if (chorus) add(t, BEAT * 0.9, (x) => 0.3 * loud * Math.exp(-x * 3) * Math.tanh(3 * Math.sin(2 * Math.PI * root * x)));
    }
    if (step === 2 || step === 6) add(t, 0.18, (x) => loud * (0.45 * rnd() + 0.25 * Math.sin(2 * Math.PI * 200 * x)) * Math.exp(-x * 20));
    // Hats on every 8th, open hat off-beat in choruses.
    let last = 0;
    add(t, chorus && !onBeat ? 0.15 : 0.04, (x) => { const n = rnd(), v = n - last; last = n; return 0.13 * loud * v * Math.exp(-x * (chorus && !onBeat ? 25 : 80)); });
    // Chorus hook: plucky bright lead on every 8th.
    if (chorus) { const f = LEAD[step]; add(t, BEAT / 2, (x) => 0.12 * loud * Math.exp(-x * 9) * Math.sign(Math.sin(2 * Math.PI * f * x))); }
  }

  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < out.length; i++) out[i] *= 0.9 / peak;
  return out;
}

// 16-bit mono WAV, so the demo plays through the same path as a dropped file.
export function toWav(samples, sr) {
  const buf = new ArrayBuffer(44 + samples.length * 2), v = new DataView(buf);
  const str = (o, s) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
  return buf;
}
