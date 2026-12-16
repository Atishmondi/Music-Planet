// View-only share links: the planet (not the song) packed into the part of the URL after '#',
// which browsers never send to a server. Layout before compression:
// [meta length u32][meta JSON][heights: per band, every 2nd column, 64 levels, as steps from the previous one]
// [cities: one byte per cell, 16 steps: 0-7 paving only, 8-15 buildings (over 140), so the building cut stays exact]
// The planet blurs heights over ~12 columns, so the halved, coarser copy looks the same and packs 4x smaller.
import { COLS, BANDS, CITY_COLS, CITY_ROWS } from './analyze.js';

const HC = COLS / 2, H = HC * BANDS, CN = CITY_COLS * CITY_ROWS, MAX_BYTES = 200_000;
const KINDS = ['verse', 'chorus', 'bridge', 'break', 'intro', 'outro'];
const num = (x, lo, hi) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : lo);

async function pipe(bytes, stream) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream)).body.getReader();
  const parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await out.read();
    if (done) break;
    n += value.length;
    if (n > MAX_BYTES) { out.cancel(); throw new Error('too big'); } // a crafted link can't unpack into a huge blob
    parts.push(value);
  }
  const all = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { all.set(p, o); o += p.length; }
  return all;
}
const fromB64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function encodePlanet(d, title, look, world = 'blocks') {
  const meta = new TextEncoder().encode(JSON.stringify({
    v: 1, t: String(title || '').slice(0, 120), l: look, w: world, du: d.duration, te: d.tempo, on: d.onsets.length,
    c: { energy: d.character.energy, rough: d.character.rough, density: d.character.density },
    s: d.sections.map((x) => [+x.start.toFixed(1), +x.end.toFixed(1), x.kind]), dr: d.drops.map((t) => +t.toFixed(1)),
  }));
  const buf = new Uint8Array(4 + meta.length + H + CN), dv = new DataView(buf.buffer);
  dv.setUint32(0, meta.length, true);
  buf.set(meta, 4);
  let o = 4 + meta.length;
  for (let b = 0; b < BANDS; b++) {
    let prev = 0;
    for (let c = 0; c < HC; c++) {
      const v = Math.round((d.heights[2 * c * BANDS + b] + d.heights[(2 * c + 1) * BANDS + b]) / 8); // 0-63
      buf[o++] = (v - prev) & 255; prev = v;
    }
  }
  for (let i = 0; i < CN; i++) { const v = d.cities[i]; buf[o++] = v > 140 ? 8 + Math.round((v - 141) / 114 * 7) : Math.round(v / 20); }
  // Spreading 100k+ bytes into fromCharCode can overflow the call stack: encode in chunks.
  const z = await pipe(buf, new CompressionStream('deflate-raw'));
  let s = '';
  for (let i = 0; i < z.length; i += 0x8000) s += String.fromCharCode(...z.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Returns planet data shaped like analyze()'s output, or null if the link is broken or not ours.
export async function decodePlanet(code) {
  try {
    const buf = await pipe(fromB64(code), new DecompressionStream('deflate-raw')), dv = new DataView(buf.buffer);
    const ml = dv.getUint32(0, true);
    if (ml > 20_000 || 4 + ml + H + CN !== buf.length) return null;
    const m = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + ml)));
    if (m.v !== 1) return null;
    const duration = num(m.du, 1, 600);
    const heights = new Uint8Array(COLS * BANDS), cities = new Uint8Array(CN), lvl = new Float32Array(HC);
    let o = 4 + ml;
    for (let b = 0; b < BANDS; b++) {
      let v = 0;
      for (let c = 0; c < HC; c++) { v = (v + buf[o++]) & 255; lvl[c] = Math.min(63, v) * 4; }
      for (let c = 0; c < COLS; c++) { // back to full width, blending between the stored columns (the lap wraps)
        const x = (c - 0.5) / 2, i = Math.floor(x), f = x - i;
        heights[c * BANDS + b] = Math.round(lvl[(i + HC) % HC] * (1 - f) + lvl[(i + 1) % HC] * f);
      }
    }
    for (let i = 0; i < CN; i++) { const q = Math.min(15, buf[o++]); cities[i] = q >= 8 ? Math.round(141 + (q - 8) * 114 / 7) : q * 20; }
    const sections = (Array.isArray(m.s) ? m.s : []).slice(0, 64)
      .map(([a, b, k]) => ({ start: num(a, 0, duration), end: num(b, 0, duration), kind: KINDS.includes(k) ? k : 'verse' }))
      .filter((x) => x.end > x.start);
    const c = m.c || {};
    return {
      title: typeof m.t === 'string' ? m.t.slice(0, 120) : '',
      world: m.w === 'classic' ? 'classic' : 'blocks', // links from before worlds existed open in Blocks
      look: ['natural', 'neon', 'candy', 'persona', 'sekiro', 'wuwa', 'fortnite'].includes(m.l) ? m.l : 'natural',
      data: {
        heights, cities, duration, sections,
        drops: (Array.isArray(m.dr) ? m.dr : []).slice(0, 8).map((t) => num(t, 0, duration)),
        tempo: num(m.te, 0, 300), onsets: new Array(Math.round(num(m.on, 0, 100_000))).fill(0),
        character: { energy: num(c.energy, 0, 1), rough: num(c.rough, 0, 1), density: num(c.density, 0, 1) },
      },
    };
  } catch {
    return null;
  }
}
