import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildTrack, keepOnTrack, createLap, trackLats, HALF, GATES, SAMPLES } from '../src/race.js';
import { createFlyer } from '../src/fly.js';

const ground = (d) => 1.15 + 0.1 * Math.sin(d.x * 40) * Math.cos(d.z * 33);
const groundAt = (dirs) => dirs.map(ground);
const song = (secs, drops = []) => ({ duration: 180, tempo: 120, drops, sections: secs });
const A = song([{ start: 0, end: 40, energy: 0.2 }, { start: 40, end: 90, energy: 1 }, { start: 90, end: 180, energy: 0.5 }], [88]);
const B = song([{ start: 0, end: 100, energy: 0.9 }, { start: 100, end: 180, energy: 0.1 }]);

test('same song gives the same track, different songs differ', () => {
  assert.deepEqual(trackLats(A), trackLats(A));
  const a = trackLats(A), b = trackLats(B);
  assert.ok(a.some((v, i) => Math.abs(v - b[i]) > 0.05));
  assert.ok(Math.abs(a[0] - a[SAMPLES - 1]) < 0.02, 'lap joins at the seam');
});

test('every gate floats above the ground', () => {
  const tr = buildTrack(A, groundAt);
  assert.equal(tr.gates.length, GATES);
  for (const g of tr.gates) assert.ok(g.pos.length() > ground(g.pos.clone().normalize()) + 0.03);
});

test('side walls hold, height stays free', () => {
  const tr = buildTrack(A, groundAt);
  const p = tr.c[100].clone().addScaledVector(tr.s[100], 0.3).normalize();
  keepOnTrack(tr, p);
  assert.ok(Math.abs(p.dot(tr.s[100])) <= Math.sin(HALF) + 1e-6);
  // Strafing hard right forever while flying forward never leaves the track.
  const camera = new THREE.PerspectiveCamera(), group = new THREE.Group();
  group.updateMatrixWorld(true);
  const fly = createFlyer({ camera, group, groundAt });
  fly.enter(); fly.place(tr.start.pos, tr.start.fwd); fly.bound = (q) => keepOnTrack(tr, q);
  fly.key('KeyW', true); fly.key('KeyD', true); fly.key('KeyE', true);
  let maxR = 0;
  for (let i = 0; i < 600; i++) {
    fly.update(1 / 60, false);
    const q = fly.where().normalize();
    const k = tr.c.reduce((bi, c, j) => (c.dot(q) > tr.c[bi].dot(q) ? j : bi), 0);
    assert.ok(Math.abs(q.dot(tr.s[k])) <= Math.sin(HALF) + 0.002, `frame ${i}: off the track`);
    maxR = Math.max(maxR, fly.where().length());
  }
  assert.ok(maxR > tr.start.pos.length() + 0.1, 'still free to climb');
});

test('flying the centre line passes every gate and finishes', () => {
  const tr = buildTrack(A, groundAt), lap = createLap(tr);
  let ev, passes = 0;
  for (let k = 0; k <= SAMPLES * 4 && !lap.done; k++) {
    const i = Math.floor(k / 4) % SAMPLES, j = (i + 1) % SAMPLES, f = (k % 4) / 4;
    const P = tr.c[i].clone().lerp(tr.c[j], f).normalize().multiplyScalar(tr.alt[i] * (1 - f) + tr.alt[j] * f);
    ev = lap.update(0.01, P);
    if (ev === 'pass' || ev === 'finish') passes++;
  }
  assert.equal(ev, 'finish');
  assert.equal(lap.missed, 0);
  assert.equal(passes, GATES);
});

test('flying beside a ring is a miss with a time penalty', () => {
  const tr = buildTrack(A, groundAt), lap = createLap(tr), g = tr.gates[0];
  lap.update(1, g.pos.clone().addScaledVector(g.tan, -0.01).multiplyScalar(1.2));
  assert.equal(lap.update(1, g.pos.clone().addScaledVector(g.tan, 0.01).multiplyScalar(1.2)), 'miss');
  assert.equal(lap.total(), 2 + 2);
});
