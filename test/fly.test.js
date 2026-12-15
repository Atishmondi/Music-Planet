import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFlyer } from '../src/fly.js';

// Bumpy fake ground: radius 1.05 to 1.25, changing fast with direction.
const ground = (d) => 1.15 + 0.1 * Math.sin(d.x * 40) * Math.cos(d.z * 33);

function setup() {
  const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100);
  camera.position.set(0, 0.9, 3.7);
  const group = new THREE.Group();
  group.updateMatrixWorld(true);
  const fly = createFlyer({ camera, group, groundAt: (dirs) => dirs.map(ground) });
  return { camera, group, fly };
}

test('flying low never goes under the ground', () => {
  const { camera, group, fly } = setup();
  fly.enter();
  fly.key('KeyW', true);
  fly.key('KeyQ', true); // hold "down" the whole time
  for (let i = 0; i < 1200; i++) {
    if (i === 300) fly.key('KeyA', true);
    if (i === 600) fly.key('KeyA', false);
    fly.update(1 / 60, false);
    const local = group.worldToLocal(camera.position.clone());
    assert.ok(local.length() > ground(local.clone().normalize()) + 0.005, `frame ${i}: under the ground`);
  }
});

test('the flyer moves forward and Esc returns to orbit', () => {
  const { camera, fly } = setup();
  fly.enter();
  for (let i = 0; i < 60; i++) fly.update(1 / 60, false);
  const before = camera.position.clone();
  fly.key('KeyW', true);
  for (let i = 0; i < 120; i++) fly.update(1 / 60, false);
  assert.ok(camera.position.distanceTo(before) > 0.05, 'did not move');
  assert.equal(fly.key('Escape', true), true);
  assert.equal(fly.on, false);
  assert.ok(Math.abs(camera.position.length() - Math.hypot(0.9, 3.7)) < 1e-6, 'lands back at the distance it took off from');
});
