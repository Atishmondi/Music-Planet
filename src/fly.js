import * as THREE from 'three';

// Keyboard flying low over the planet. Everything is kept in the planet's own frame,
// so you ride along while it spins and pulses.
const KEYS = {
  KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'up', KeyE: 'up', ShiftLeft: 'down', ShiftRight: 'down', KeyQ: 'down',
};
const SPEED = 0.3, TURN = 1.5, CLIMB = 0.12, MIN_ALT = 0.012, MAX_ALT = 0.5, CLEAR = 0.012, ORBIT = 3.7;
const ease = (k, dt) => 1 - Math.exp(-k * dt);

export function createFlyer({ camera, group, groundAt }) {
  const held = new Set(), p = new THREE.Vector3(), f = new THREE.Vector3(), side = new THREE.Vector3();
  const q = new THREE.Quaternion(), look = new THREE.Vector3();
  let speed = 0, turn = 0, alt = 0.06, r = ORBIT, back = ORBIT; // back: orbit distance to return to on landing
  const has = (a) => held.has(a);
  const ahead = (arc) => p.clone().applyAxisAngle(side.crossVectors(p, f).normalize(), arc);

  const fly = {
    on: false,
    enter() {
      group.updateMatrixWorld(true);
      const local = group.worldToLocal(camera.position.clone());
      r = back = local.length();
      p.copy(local).normalize();
      // Head "up the screen", so you swoop down facing the way the view already pointed.
      group.getWorldQuaternion(q).invert();
      f.copy(camera.up).applyQuaternion(q).addScaledVector(p, -camera.up.clone().applyQuaternion(q).dot(p));
      if (f.lengthSq() < 1e-6) f.set(Math.abs(p.y) < 0.9 ? 0 : 1, Math.abs(p.y) < 0.9 ? 1 : 0, 0).addScaledVector(p, -(Math.abs(p.y) < 0.9 ? p.y : p.x)); // any axis not along p
      f.normalize();
      speed = turn = 0; alt = 0.06;
      camera.near = 0.003; camera.updateProjectionMatrix();
      fly.on = true;
    },
    exit() {
      held.clear();
      group.updateMatrixWorld(true);
      camera.position.copy(group.localToWorld(p.clone())).normalize().multiplyScalar(back);
      camera.up.set(0, 1, 0);
      camera.near = 0.01; camera.updateProjectionMatrix();
      camera.lookAt(0, 0, 0);
      fly.on = false;
    },
    // Returns true when the key was used, so the page can stop it scrolling or pressing buttons.
    key(code, down) {
      if (!fly.on) return false;
      if (code === 'Escape') { if (down) fly.exit(); return true; }
      if (!KEYS[code]) return false;
      down ? held.add(KEYS[code]) : held.delete(KEYS[code]);
      return true;
    },
    release() { held.clear(); },
    update(dt, calm) {
      if (!fly.on) return;
      dt = Math.min(dt, 0.1);
      const gentle = calm ? 0.5 : 1;
      speed += ((has('fwd') - has('back')) * SPEED * gentle - speed) * ease(2.5, dt);
      turn += ((has('left') - has('right')) * TURN * gentle - turn) * ease(6, dt);
      alt = THREE.MathUtils.clamp(alt + (has('up') - has('down')) * CLIMB * gentle * dt * (0.4 + alt * 4), MIN_ALT, MAX_ALT);
      f.applyAxisAngle(p, turn * dt);
      const axis = side.crossVectors(p, f).normalize(), step = speed * dt;
      p.applyAxisAngle(axis, step).normalize();
      f.applyAxisAngle(axis, step).addScaledVector(p, -f.dot(p)).normalize();
      // Ground here and a little ahead, so hills are climbed before you reach them.
      const dir = Math.sign(speed) || 1;
      const g = groundAt([p.clone(), ahead(0.006 * dir), ahead(0.015 * dir), ahead(0.03 * dir)]);
      const target = Math.max(g[0], g[1], g[2], g[3] - 0.01) + alt;
      r += (target - r) * ease(r < target ? 10 : 2.5, dt);
      r = Math.max(r, Math.max(g[0], g[1]) + CLEAR);

      camera.position.copy(group.localToWorld(p.clone().multiplyScalar(r)));
      look.copy(p).multiplyScalar(r).addScaledVector(f, 1).addScaledVector(p, -0.2);
      group.getWorldQuaternion(q);
      camera.up.copy(p).applyQuaternion(q);
      if (!calm) camera.up.applyAxisAngle(f.clone().applyQuaternion(q), -turn * 0.12); // lean into turns
      camera.lookAt(group.localToWorld(look));
    },
  };
  return fly;
}
