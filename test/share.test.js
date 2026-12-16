import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/analyze.js';
import { makeDemo, DEMO_RATE } from '../src/demo.js';
import { encodePlanet, decodePlanet } from '../src/share.js';

test('a share link brings back the same planet', async () => {
  const d = analyze(makeDemo(), DEMO_RATE);
  const code = await encodePlanet(d, 'Demo <b>song</b>', 'neon');
  assert.match(code, /^[A-Za-z0-9_-]+$/, 'safe to put in a URL');
  const back = await decodePlanet(code);
  assert.equal(back.title, 'Demo <b>song</b>');
  assert.equal(back.look, 'neon');
  assert.equal(back.world, 'blocks', 'Blocks is the default world');
  assert.equal((await decodePlanet(await encodePlanet(d, 't', 'neon', 'classic'))).world, 'classic');
  // Heights come back halved in time and in 64 levels: close, not exact (the planet blurs far more than this).
  let err = 0; for (let i = 0; i < d.heights.length; i++) err += Math.abs(back.data.heights[i] - d.heights[i]);
  assert.ok(err / d.heights.length < 6, `mean height error ${err / d.heights.length}`);
  for (let i = 0; i < d.cities.length; i++) {
    assert.equal(back.data.cities[i] > 140, d.cities[i] > 140, `city ${i} keeps or loses its buildings`);
    assert.ok(Math.abs(back.data.cities[i] - d.cities[i]) <= 10, `city ${i}`);
  }
  assert.equal(back.data.sections.length, d.sections.length);
  assert.equal(back.data.onsets.length, d.onsets.length);
  assert.ok(Math.abs(back.data.duration - d.duration) < 1e-9);
});

test('broken or hostile links are refused, not crashed on', async () => {
  assert.equal(await decodePlanet(''), null);
  assert.equal(await decodePlanet('not-a-planet'), null);
  assert.equal(await decodePlanet('%%%'), null);
  // A tiny link that would unpack into megabytes of zeros (a "zip bomb").
  const big = new Uint8Array(5_000_000);
  const z = new Uint8Array(await new Response(new Blob([big]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  const code = btoa(String.fromCharCode(...z)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  assert.equal(await decodePlanet(code), null);
});

test('a best lap survives the share link', async () => {
  const { encodeGhost, decodeGhost } = await import('../src/share.js');
  const pts = [];
  for (let i = 0; i < 300; i++) pts.push(Math.cos(i / 50) * 1.2, 0.3, Math.sin(i / 50) * 1.2);
  const g = await decodeGhost(await encodeGhost({ total: 31.4, splits: [1.5, 3.25], pts }));
  assert.equal(g.total, 31.4);
  assert.deepEqual(g.splits, [1.5, 3.25]);
  for (let i = 0; i < 290; i++) assert.ok(Math.abs(g.pts[i] - pts[i]) < 0.003, `point ${i}`);
  assert.equal(await decodeGhost('not-a-ghost'), null);
});
