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
