// Song -> planet data. Pure (no browser APIs) so node can test it.
// Around the planet = time (COLS), equator to pole = low to high notes (BANDS).
import { findSections, findTempo, findDrops } from './structure.js';
export const COLS = 1024, BANDS = 32, CITY_COLS = 256, CITY_ROWS = 64;
const FFT = 1024, HOP = 512;

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const p = i + k, q = p + len / 2;
        const tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
        re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
        [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr];
      }
    }
  }
}

const clamp01 = (x) => Math.min(1, Math.max(0, x));
function pct(arr, p) {
  const s = Float32Array.from(arr).sort();
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
}

export function analyze(samples, sampleRate) {
  const frames = Math.max(1, Math.floor((samples.length - FFT) / HOP) + 1);
  const frameRate = sampleRate / HOP;
  const duration = samples.length / sampleRate;
  const heights = new Uint8Array(COLS * BANDS), cities = new Uint8Array(CITY_COLS * CITY_ROWS);
  const bass = new Float32Array(frames), drums = new Float32Array(frames);
  const flat = { cols: COLS, bands: BANDS, cityCols: CITY_COLS, cityRows: CITY_ROWS, heights, cities, bass, drums, frameRate, duration, onsets: [], character: { density: 0, brightness: 0, punch: 0, energy: 0, rough: 0 }, tempo: 0, sections: [], drops: [] };
  let peak = 0;
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  if (peak < 1e-4) return { ...flat, sections: duration > 0 ? [{ start: 0, end: duration, label: 'A', kind: 'verse', energy: 0 }] : [] };

  // Log-spaced band edges in FFT bins, 40 Hz up to 10 kHz (or near Nyquist).
  const fMax = Math.min(10000, sampleRate * 0.45), edges = [];
  for (let i = 0; i <= BANDS; i++) edges.push(Math.round(40 * (fMax / 40) ** (i / BANDS) * FFT / sampleRate));
  for (let i = 1; i <= BANDS; i++) edges[i] = Math.max(edges[i], edges[i - 1] + 1);
  const bassBin = Math.max(1, Math.round(150 * FFT / sampleRate));

  const win = Float32Array.from({ length: FFT }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / FFT));
  const re = new Float32Array(FFT), im = new Float32Array(FFT);
  let mag = new Float32Array(FFT / 2), prev = new Float32Array(FFT / 2);
  const bandDb = new Float32Array(frames * BANDS), flux = new Float32Array(frames), magSum = new Float32Array(frames);
  let cNum = 0, cDen = 0;
  // Pitch class (C, C#, ... B) of each FFT bin from 80 Hz to 5 kHz, for chord/melody matching.
  const chroma = new Float32Array(frames * 12), pcOf = new Int8Array(FFT / 2).fill(-1);
  for (let k = 1; k < FFT / 2; k++) {
    const f = k * sampleRate / FFT;
    if (f >= 80 && f <= 5000) pcOf[k] = ((Math.round(12 * Math.log2(f / 440)) % 12) + 12 + 9) % 12;
  }

  for (let f = 0; f < frames; f++) {
    const off = f * HOP;
    for (let i = 0; i < FFT; i++) { re[i] = (samples[off + i] || 0) * win[i]; im[i] = 0; }
    fft(re, im);
    let fl = 0, ms = 0, bp = 0;
    for (let k = 0; k < FFT / 2; k++) {
      const m = Math.hypot(re[k], im[k]);
      mag[k] = m; ms += m; cNum += k * m;
      if (pcOf[k] >= 0) chroma[f * 12 + pcOf[k]] += m;
      if (m > prev[k]) fl += m - prev[k];
      if (k <= bassBin) bp += m * m;
    }
    cDen += ms; flux[f] = f ? fl : 0; magSum[f] = ms;
    bass[f] = 10 * Math.log10(bp + 1e-12);
    for (let b = 0; b < BANDS; b++) {
      let s = 0;
      for (let k = edges[b]; k < edges[b + 1]; k++) s += mag[k] * mag[k];
      bandDb[f * BANDS + b] = 10 * Math.log10(s / (edges[b + 1] - edges[b]) + 1e-12);
    }
    [mag, prev] = [prev, mag];
  }

  // Onsets (drum hits): flux above a local average, at least 100 ms apart,
  // and a real change (>5% of the spectrum) so steady tones make none.
  const w = Math.round(frameRate * 0.5), pre = new Float64Array(frames + 1);
  for (let f = 0; f < frames; f++) pre[f + 1] = pre[f] + flux[f];
  const fluxP95 = pct(flux, 0.95) || 1;
  const onsetFrames = [];
  for (let f = 1; f < frames - 1; f++) {
    const a = Math.max(0, f - w), b = Math.min(frames, f + w + 1);
    const local = (pre[b] - pre[a]) / (b - a);
    if (flux[f] > local * 1.5 && flux[f] >= flux[f - 1] && flux[f] > flux[f + 1] && flux[f] > 0.05 * magSum[f]
      && (!onsetFrames.length || f - onsetFrames.at(-1) >= frameRate * 0.1)) onsetFrames.push(f);
  }
  for (let f = 0; f < frames; f++) drums[f] = clamp01(flux[f] / fluxP95);
  const lo = pct(bass, 0.1), hi = pct(bass, 0.98);
  for (let f = 0; f < frames; f++) bass[f] = clamp01((bass[f] - lo) / Math.max(hi - lo, 6));

  // Song character: busy drums and bright sound make a rough, city-filled planet.
  // Ranges set from 52 real pop songs (3.3-4.6 onsets/s), so busy songs still differ from each other.
  const density = clamp01((onsetFrames.length / duration - 2.5) / 2.5);
  const brightness = clamp01((cNum / cDen * sampleRate / FFT - 1800) / 1800);
  const punch = clamp01((fluxP95 / (pct(flux, 0.5) || 1e-9) - 2) / 8);
  // Energy, as published energy is defined: loudness and steadiness, plus onset rate and bright timbre.
  // Checked on 44 K-pop songs (14 calm, 30 intense): rank corr 0.93 with published energy, calm below intense 97%.
  const W = Math.round(sampleRate * 0.05), rms = [];
  for (let i = 0; i + W <= samples.length; i += W) { let e = 0; for (let j = i; j < i + W; j++) e += samples[j] * samples[j]; rms.push(Math.sqrt(e / W)); }
  if (!rms.length) rms.push(0); // clip shorter than one 50 ms window
  // Relative to the song's own loud moments, so a quietly recorded file is not marked calm.
  const loudDb = 20 * Math.log10(rms.reduce((x, y) => x + y, 0) / rms.length / (pct(rms, 0.99) + 1e-9) + 1e-9);
  const swingDb = 20 * Math.log10((pct(rms, 0.9) + 1e-9) / (pct(rms, 0.3) + 1e-9));
  // Dense (average near the peaks) and steady = energetic; gated by drum activity so a held tone stays calm.
  const loudness = (0.5 * clamp01((loudDb + 8) / 5) + 0.5 * clamp01((10 - swingDb) / 7)) * clamp01(onsetFrames.length / duration / 2);
  const energy = clamp01(0.55 * loudness + 0.3 * density + 0.15 * brightness);
  const rough = energy; // the planet's ruggedness follows the song's energy

  // Heights: average each column's frames, then scale within the song
  // (per band, so bass doesn't always win, mixed with the whole song).
  const col = new Float32Array(COLS * BANDS);
  for (let c = 0; c < COLS; c++) {
    const f0 = Math.floor(c * frames / COLS), f1 = Math.max(f0 + 1, Math.floor((c + 1) * frames / COLS));
    for (let b = 0; b < BANDS; b++) {
      let s = 0;
      for (let f = f0; f < f1; f++) s += bandDb[Math.min(f, frames - 1) * BANDS + b];
      col[c * BANDS + b] = s / (f1 - f0);
    }
  }
  // The low end ignores anything far below the song's typical level (median), so long quiet stretches
  // (MV intros, skits, fades) can't stretch the scale and push all the music up into one snowy block.
  const GATE = 15; // dB below the median, like broadcast loudness gating: quiet non-music parts are left out
  const low = (a) => Math.max(pct(a, 0.1), pct(a, 0.5) - GATE);
  const gLo = low(col), gHi = pct(col, 0.98);
  const h = new Float32Array(COLS * BANDS), band = new Float32Array(COLS);
  for (let b = 0; b < BANDS; b++) {
    for (let c = 0; c < COLS; c++) band[c] = col[c * BANDS + b];
    const bLo = low(band), bHi = pct(band, 0.98);
    for (let c = 0; c < COLS; c++) {
      const v = band[c];
      h[c * BANDS + b] = 0.65 * clamp01((v - bLo) / Math.max(bHi - bLo, 12)) + 0.35 * clamp01((v - gLo) / Math.max(gHi - gLo, 12));
    }
  }
  // Smooth over ~1-2 s so song sections become mountain ranges, not one ridge per beat.
  // Soft songs get smoother, wider hills.
  // Capped at a quarter lap: a very short clip would otherwise ask for a huge radius and hang.
  const r = Math.min(COLS / 4, Math.max(1, Math.round((0.6 + (1 - rough) * 1.2) / (duration / COLS))));
  let sm = h;
  for (let pass = 0; pass < 2; pass++) {
    const out = new Float32Array(h.length);
    for (let b = 0; b < BANDS; b++) {
      for (let c = 0; c < COLS; c++) {
        let s = 0, n = 0;
        for (let dc = -r; dc <= r; dc++) for (let db = -1; db <= 1; db++) {
          const bb = b + db;
          if (bb < 0 || bb >= BANDS) continue;
          s += sm[(((c + dc) % COLS + COLS) % COLS) * BANDS + bb]; n++;
        }
        out[c * BANDS + b] = s / n;
      }
    }
    sm = out;
  }
  // Leave the quietest parts as flat sea.
  for (let i = 0; i < sm.length; i++) sm[i] = clamp01((sm[i] - 0.15) / 0.85) ** 1.3;
  // Seam: fade the last 3% into the start so the end meets it without a cliff.
  const nb = Math.round(COLS * 0.03);
  for (let k = 0; k < nb; k++) {
    const t = (k + 1) / nb, c = COLS - nb + k;
    for (let b = 0; b < BANDS; b++) sm[c * BANDS + b] += (sm[b] - sm[c * BANDS + b]) * t;
  }
  for (let i = 0; i < h.length; i++) heights[i] = Math.round(sm[i] * 255);

  // Cities: one cluster per drum hit, at the latitude of the band that jumped most (south = bass, north = highs).
  const cluster = 1 + Math.round(density * 3);
  for (const f of onsetFrames) {
    let best = 0, bv = -Infinity;
    for (let b = 0; b < BANDS; b++) {
      const d = bandDb[f * BANDS + b] - bandDb[(f - 1) * BANDS + b];
      if (d > bv) { bv = d; best = b; }
    }
    const strength = Math.round(clamp01(0.35 + flux[f] / fluxP95 * 0.65) * 255);
    for (let k = 0; k < cluster; k++) {
      const hash = Math.sin(f * 12.9898 + k * 78.233) * 43758.5453, rr = hash - Math.floor(hash);
      const row = Math.round((0.1 + 0.8 * clamp01((best + rr) / BANDS)) * (CITY_ROWS - 1));
      const c = (Math.floor(f / frames * CITY_COLS) + k) % CITY_COLS;
      cities[row * CITY_COLS + c] = Math.max(cities[row * CITY_COLS + c], strength - k * 40);
    }
  }

  const feats = { chroma, bandDb, bands: BANDS, frames, frameRate, duration };
  const sections = findSections(feats);
  // In K-pop the drop is the chorus landing: keep a bass return only near a chorus start and snap it there
  // (checked on synced-lyric repeats of 26 songs: 85% inside a repeated block, was 57%; chance 48%).
  const drops = [...new Set(findDrops(feats).map((t) => sections.find((x) => x.start > 0 && x.kind === 'chorus' && Math.abs(x.start - t) < 8)?.start).filter((t) => t !== undefined))];
  return {
    ...flat, onsets: onsetFrames.map((f) => (f * HOP + FFT / 2) / sampleRate), character: { density, brightness, punch, energy, rough },
    tempo: findTempo(flux, frameRate), sections, drops,
  };
}
