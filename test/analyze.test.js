import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, COLS, BANDS } from '../src/analyze.js';

const SR = 22050;
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

function clicks(sec, every) {
  const s = new Float32Array(sec * SR);
  for (let t = 0.25; t < sec; t += every)
    for (let i = 0; i < 0.03 * SR; i++) s[Math.floor(t * SR) + i] = rnd() * 0.8 * Math.exp(-i / (0.006 * SR));
  return s;
}
const sine = (sec, f, a) => Float32Array.from({ length: sec * SR }, (_, i) => a * Math.sin(2 * Math.PI * f * i / SR));
const colMean = (d, c0, c1) => { let s = 0; for (let c = Math.floor(c0); c < c1; c++) for (let b = 0; b < BANDS; b++) s += d.heights[c * BANDS + b]; return s / ((c1 - c0) * BANDS); };

test('silence gives a flat planet with no cities', () => {
  const d = analyze(new Float32Array(5 * SR), SR);
  assert.equal(Math.max(...d.heights), 0);
  assert.equal(d.onsets.length, 0);
});

test('a steady beat gives evenly spaced cities', () => {
  const d = analyze(clicks(10, 0.5), SR);
  assert.ok(d.onsets.length >= 18 && d.onsets.length <= 21, `onsets ${d.onsets.length}`);
  const gaps = d.onsets.slice(1).map((t, i) => t - d.onsets[i]);
  for (const g of gaps) assert.ok(Math.abs(g - 0.5) < 0.05, `gap ${g}`);
});

test('mountains rise where the song gets loud', () => {
  const s = new Float32Array(10 * SR).map((_, i) => rnd() * (i < 5 * SR ? 0.05 : 0.8));
  const d = analyze(s, SR);
  assert.ok(colMean(d, COLS * 0.6, COLS * 0.9) > colMean(d, COLS * 0.1, COLS * 0.4) + 60);
});

test('the end meets the start with no cliff', () => {
  const s = new Float32Array(10 * SR).map((_, i) => rnd() * (i < 5 * SR ? 0.05 : 0.8));
  const d = analyze(s, SR);
  for (let b = 0; b < BANDS; b++)
    assert.ok(Math.abs(d.heights[(COLS - 1) * BANDS + b] - d.heights[b]) <= 3);
});

test('a soft tone scores calmer than drums', () => {
  const soft = analyze(sine(10, 440, 0.3), SR).character.rough;
  const drums = analyze(clicks(10, 0.25), SR).character.rough;
  // Margin is 0.15: scales are set from real songs, where a bare click track counts as fairly calm.
  assert.ok(soft < drums - 0.15, `soft ${soft} drums ${drums}`);
});

test('bass envelope and drum hits are per frame, 0 to 1', () => {
  const d = analyze(clicks(4, 0.5), SR);
  assert.equal(d.bass.length, d.drums.length);
  assert.ok(Math.max(...d.drums) <= 1 && Math.min(...d.bass) >= 0);
});

test('the demo song grows a varied planet with cities', async () => {
  const { makeDemo, DEMO_RATE } = await import('../src/demo.js');
  const d = analyze(makeDemo(), DEMO_RATE);
  assert.ok(d.duration > 60 && d.duration < 90);
  assert.ok(d.onsets.length > 80, `onsets ${d.onsets.length}`);
  // Bridge (46-56 s) is calmer than the final chorus (56-75 s).
  const at = (s) => Math.floor(s / d.duration * COLS);
  assert.ok(colMean(d, at(62), at(72)) > colMean(d, at(48), at(54)) + 20);
});


test('a very short clip gives finite numbers, not NaN', () => {
  const c = analyze(sine(0.03, 440, 0.5), SR).character;
  for (const [k, v] of Object.entries(c)) assert.ok(Number.isFinite(v), `${k} is ${v}`);
});

// A song made of named parts, each with its own chords, beat and loudness, so the structure is known.
function song(parts, sec = 12) {
  const kinds = {
    A: { chord: [220, 277, 330], beat: 0.5, hat: false, amp: 0.35 }, // verse-like
    B: { chord: [294, 370, 440], beat: 0.25, hat: true, amp: 0.7 },  // chorus-like, louder and busier
    C: { chord: [196, 247, 311], beat: 1.0, hat: false, amp: 0.25 }, // bridge
  };
  const out = new Float32Array(parts.length * sec * SR);
  parts.forEach((p, k) => {
    const { chord, beat, hat, amp } = kinds[p], o = k * sec * SR;
    for (let i = 0; i < sec * SR; i++) {
      const t = i / SR, tb = t % beat;
      let v = 0;
      for (const f of chord) v += Math.sin(2 * Math.PI * f * t) / 3;
      v += Math.sin(2 * Math.PI * 55 * tb * (1 + 4 * Math.exp(-tb * 30))) * Math.exp(-tb * 12);
      if (hat && (t % 0.125) < 0.02) v += rnd() * 0.4 * Math.exp(-(t % 0.125) * 200);
      out[o + i] = v * amp;
    }
  });
  return out;
}

test('finds the parts of a song and labels repeats alike', () => {
  const d = analyze(song(['A', 'B', 'A', 'B', 'C', 'B']), SR);
  const starts = d.sections.map((s) => s.start);
  for (const t of [12, 24, 36, 48, 60]) assert.ok(starts.some((s) => Math.abs(s - t) < 2), `no boundary near ${t}: ${starts.map((s) => s.toFixed(1))}`);
  const at = (t) => d.sections.find((s) => s.start <= t && t < s.end);
  assert.equal(at(6).label, at(30).label, 'both A parts share a label');
  assert.equal(at(18).label, at(42).label, 'B parts share a label');
  assert.equal(at(18).label, at(66).label, 'last B too');
  assert.notEqual(at(6).label, at(18).label);
  assert.notEqual(at(54).label, at(18).label, 'bridge differs from chorus');
  assert.equal(at(18).kind, 'chorus', 'the loud repeated part is the chorus');
  assert.equal(at(54).kind, 'bridge');
});

test('finds the tempo of a steady beat', () => {
  const d = analyze(clicks(20, 0.5), SR);
  assert.ok(Math.abs(d.tempo - 120) < 3, `tempo ${d.tempo}`);
});

test('finds drops where the chorus lands after a build-up', () => {
  // Twice: 10 s quiet pad, 6 s rising high hiss (a riser, thin like real ones), then 14 s of loud beat (the chorus).
  const s = new Float32Array(60 * SR);
  let last = 0;
  for (let i = 0; i < s.length; i++) {
    const t = i / SR, u = t % 30;
    s[i] = 0.1 * Math.sin(2 * Math.PI * 220 * t);
    if (u >= 10 && u < 16) { const w = rnd(); s[i] += (w - last) * 0.25 * ((u - 10) / 6) ** 2; last = w; }
    if (u >= 16) { const tb = t % 0.5; s[i] += 0.8 * Math.sin(2 * Math.PI * 50 * tb * (1 + 4 * Math.exp(-tb * 30))) * Math.exp(-tb * 10) + (rnd() - 0.5) * 0.5 * Math.exp(-(t % 0.25) * 25); } // kick plus full-band hats, like a real chorus
  }
  const d = analyze(s, SR);
  // Section edges are only good to a few seconds: the drop must land between the riser starting and the beat (10-17 s or 40-47 s).
  assert.ok(d.drops.length && d.drops.every((t) => (t >= 10 && t <= 17) || (t >= 40 && t <= 47)), `drops ${d.drops}`);
  assert.ok(d.drops.length <= 2, `too many drops ${d.drops}`);
  for (const t of d.drops) assert.ok(d.sections.some((x) => x.kind === 'chorus' && x.start === t), `drop ${t} is not at a chorus start`);
});
