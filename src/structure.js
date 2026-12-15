// Song structure from per-frame features: sections (verse/chorus/...), tempo and drops.
// Pure functions, so node can test them.

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const KINDS_ORDER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

// Tempo from the onset-strength curve: the beat period with the strongest self-match,
// gently preferring 90-140 BPM where pop lives (so we don't report double or half time).
export function findTempo(flux, frameRate) {
  const n = flux.length;
  if (n < frameRate * 4) return 0;
  // Light smoothing so a beat that falls between frames still lines up with itself.
  const sm = Array.from(flux, (_, i) => ((flux[i - 1] ?? flux[i]) + 2 * flux[i] + (flux[i + 1] ?? flux[i])) / 4);
  const mean = sm.reduce((a, b) => a + b, 0) / n;
  const z = sm.map((v) => v - mean);
  let c0 = 0;
  for (const v of z) c0 += v * v;
  if (c0 < 1e-12) return 0;
  const lo = Math.round(frameRate * 60 / 200), hi = Math.round(frameRate * 60 / 60);
  const maxL = hi * 4 + 2, ac = new Float64Array(maxL + 1);
  for (let L = 1; L <= maxL && L < n; L++) {
    let c = 0;
    for (let i = 0; i + L < n; i++) c += z[i] * z[i + L];
    ac[L] = c / c0;
  }
  // Pick the beat by how well every beat lines up (comb over 1-4 beats), not one repeat:
  // a kick-snare pattern repeats every 2 beats and would otherwise win at half speed.
  const at = (x) => { const i = Math.floor(x), f = x - i; return i + 1 <= maxL ? ac[i] * (1 - f) + ac[i + 1] * f : 0; };
  let best = -Infinity, bl = 0;
  for (let L = lo; L <= hi; L += 0.25) {
    let comb = 0;
    for (let k = 1; k <= 4; k++) comb += at(L * k);
    const bpm = 60 * frameRate / L, prior = Math.exp(-0.5 * (Math.log2(bpm / 125) / 0.7) ** 2);
    const sc = comb / 4 * (0.5 + 0.5 * prior);
    if (sc > best) { best = sc; bl = L; }
  }
  if (best <= 0.02) return 0;
  return Math.round(60 * frameRate / bl * 10) / 10;
}

// Sections: split where the sound changes (novelty in the self-similarity matrix),
// then give parts that sound alike the same label, and name them by loudness and position.
export function findSections({ chroma, bandDb, bands, frames, frameRate, duration }) {
  const per = Math.max(1, Math.round(frameRate * 0.5)); // half-second blocks
  const n = Math.floor(frames / per);
  if (n < 16) return [{ start: 0, end: duration, label: 'A', kind: 'verse', energy: 0.5 }];
  const T = 6; // coarse timbre bands
  const dim = 12 + T + 1, feat = [], loud = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const v = new Float64Array(dim);
    for (let f = i * per; f < (i + 1) * per; f++) {
      let cs = 1e-9;
      for (let k = 0; k < 12; k++) cs += chroma[f * 12 + k];
      for (let k = 0; k < 12; k++) v[k] += chroma[f * 12 + k] / cs / per;
      for (let b = 0; b < bands; b++) v[12 + Math.floor(b * T / bands)] += bandDb[f * bands + b] / per / (bands / T);
    }
    for (let k = 12; k < 12 + T; k++) loud[i] += v[k] / T;
    v[dim - 1] = loud[i];
    feat.push(v);
  }
  // Smooth over 2 s, then standardise each feature over the song so differences stand out.
  const sm = feat.map((_, i) => {
    const v = new Float64Array(dim);
    let c = 0;
    for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++, c++) for (let k = 0; k < dim; k++) v[k] += feat[j][k];
    return v.map((x) => x / c);
  });
  const W = [...Array(12).fill(1), ...Array(T).fill(0.8), 0.8]; // chords, then timbre, then loudness
  for (let k = 0; k < dim; k++) {
    let m = 0, s = 0;
    for (const v of sm) m += v[k] / n;
    for (const v of sm) s += (v[k] - m) ** 2 / n;
    s = Math.sqrt(s) || 1;
    for (const v of sm) v[k] = (v[k] - m) / s * W[k];
  }
  const unit = sm.map((v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); });
  const sim = (a, b) => { let s = 0; for (let k = 0; k < dim; k++) s += a[k] * b[k]; return s; };

  // Novelty: a checkerboard kernel slid along the diagonal of the self-similarity matrix.
  const L = 8, nov = new Float64Array(n);
  for (let i = L; i < n - L; i++) {
    let s = 0;
    for (let a = -L; a < L; a++) for (let b = -L; b < L; b++) {
      const g = Math.exp(-((a + 0.5) ** 2 + (b + 0.5) ** 2) / (2 * (L / 2) ** 2));
      s += ((a < 0) === (b < 0) ? 1 : -1) * g * sim(unit[i + a], unit[i + b]);
    }
    nov[i] = s;
  }
  const nm = nov.reduce((a, b) => a + b, 0) / n, nsd = Math.sqrt(nov.reduce((a, b) => a + (b - nm) ** 2, 0) / n);
  const minGap = Math.round(8 / 0.5), cuts = [0];
  const cand = [];
  for (let i = L; i < n - L; i++) {
    let isMax = true;
    for (let j = Math.max(0, i - 6); j <= Math.min(n - 1, i + 6); j++) if (nov[j] > nov[i]) { isMax = false; break; }
    if (isMax && nov[i] > nm + 0.6 * nsd) cand.push(i);
  }
  cand.sort((a, b) => nov[b] - nov[a]);
  for (const i of cand) if (cuts.every((c) => Math.abs(c - i) >= minGap) && n - i >= minGap) cuts.push(i);
  cuts.sort((a, b) => a - b);
  cuts.push(n);

  // Label: parts whose average sound matches an earlier part share its letter.
  const segs = [];
  for (let s = 0; s + 1 < cuts.length; s++) {
    const a = cuts[s], b = cuts[s + 1], v = new Float64Array(dim);
    let e = 0;
    for (let i = a; i < b; i++) { for (let k = 0; k < dim; k++) v[k] += sm[i][k]; e += loud[i] / (b - a); }
    const l = Math.hypot(...v) || 1;
    segs.push({ a, b, v: v.map((x) => x / l), loud: e });
  }
  const protos = [];
  for (const g of segs) {
    let best = -1, bi = -1;
    protos.forEach((p, k) => { const s = sim(g.v, p.v); if (s > best) { best = s; bi = k; } });
    if (bi >= 0 && best > 0.55) { g.label = bi; protos[bi].count++; }
    else { g.label = protos.length; protos.push({ v: g.v, count: 1 }); }
  }

  // Back-to-back parts with the same letter are one longer part.
  for (let i = segs.length - 1; i > 0; i--) if (segs[i].label === segs[i - 1].label) {
    const a = segs[i - 1], b = segs[i], wa = a.b - a.a, wb = b.b - b.a;
    a.loud = (a.loud * wa + b.loud * wb) / (wa + wb); a.b = b.b; segs.splice(i, 1);
    protos[a.label].count--;
  }
  // Names: the loudest repeated part is the chorus, other repeats are verses; a one-off late, quieter
  // part is the bridge, a one-off as loud as the chorus is a dance break; quiet ends are intro/outro.
  const lo = Math.min(...segs.map((g) => g.loud)), hi = Math.max(...segs.map((g) => g.loud));
  for (const g of segs) g.energy = clamp01((g.loud - lo) / ((hi - lo) || 1));
  const labelEnergy = protos.map((_, k) => { const gs = segs.filter((g) => g.label === k); return gs.reduce((s, g) => s + g.energy, 0) / gs.length; });
  const repeated = protos.map((p, k) => k).filter((k) => protos[k].count >= 2);
  // No part repeats (short clip, through-composed song): there is no chorus to name.
  const chorus = repeated.length ? repeated.reduce((a, b) => (labelEnergy[b] > labelEnergy[a] ? b : a)) : -1;
  const firstChorus = chorus >= 0 ? segs.find((g) => g.label === chorus).a : 0;
  const chorusE = chorus >= 0 ? labelEnergy[chorus] : Infinity;
  segs.forEach((g, i) => {
    const once = protos[g.label].count === 1;
    if (g.label === chorus) g.kind = 'chorus';
    else if (i === 0 && once && g.energy < chorusE) g.kind = 'intro';
    else if (i === segs.length - 1 && once && g.energy < chorusE) g.kind = 'outro';
    else if (once && g.energy >= chorusE * 0.9) g.kind = 'break';
    else if (once && g.a > firstChorus && !segs.some((h) => h.kind === 'bridge')) g.kind = 'bridge'; // one bridge per song
    else g.kind = 'verse';
  });
  // K-pop dance breaks lead into a final chorus: a chorus-loud one-off with no chorus after it is that final chorus.
  const lastChorus = segs.reduce((m, g, i) => (g.kind === 'chorus' ? i : m), -1);
  segs.forEach((g, i) => { if (g.kind === 'break' && lastChorus >= 0 && i > lastChorus && !segs.slice(i + 1).some((h) => h.kind === 'break')) g.kind = 'chorus'; });
  const sec = (i) => Math.min(duration, i * per / frameRate);
  return segs.map((g, i) => ({ start: i ? sec(g.a) : 0, end: i === segs.length - 1 ? duration : sec(g.b), label: KINDS_ORDER[g.label] || '?', kind: g.kind, energy: Math.round(g.energy * 100) / 100 }));
}

// Drops: the bass and loudness come back hard after a lighter stretch (a build-up or a breakdown).
export function findDrops({ bandDb, bands, frames, frameRate, duration }) {
  const per = Math.max(1, Math.round(frameRate * 0.25)), n = Math.floor(frames / per);
  const lowB = Math.max(1, Math.round(bands * 0.15));
  const bass = new Float64Array(n), loud = new Float64Array(n);
  for (let i = 0; i < n; i++) for (let f = i * per; f < (i + 1) * per; f++) {
    for (let b = 0; b < bands; b++) {
      const v = bandDb[f * bands + b] / per;
      loud[i] += v / bands;
      if (b < lowB) bass[i] += v / lowB;
    }
  }
  const W = Math.round(3 / 0.25), score = new Float64Array(n);
  const mean = (a, i0, i1) => { let s = 0; for (let i = i0; i < i1; i++) s += a[i]; return s / (i1 - i0); };
  for (let i = W; i < n - W; i++) {
    // Mostly bass: risers are loud but thin, the drop is where the low end lands.
    score[i] = (mean(bass, i, i + W) - mean(bass, i - W, i)) + 0.15 * (mean(loud, i, i + W) - mean(loud, i - W, i));
  }
  const drops = [];
  const order = Array.from(score.keys()).sort((a, b) => score[b] - score[a]);
  for (const i of order) {
    if (score[i] < 10 || drops.length >= 3) break;
    if (i * 0.25 >= 8 && drops.every((d) => Math.abs(d - i) * 0.25 >= 20)) drops.push(i); // not the song's opening
  }
  return drops.sort((a, b) => a - b).map((i) => Math.round(i * 0.25 * 10) / 10).filter((t) => t < duration);
}
