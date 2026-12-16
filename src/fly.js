import * as THREE from 'three';

// Keyboard flying low over the planet. Everything is kept in the planet's own frame,
// so you ride along while it spins and pulses.
const KEYS = {
  KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', KeyD: 'right', ArrowLeft: 'turnL', ArrowRight: 'turnR',
  Space: 'fast', KeyE: 'up', KeyQ: 'down',
};
// Creative-style flight: first person, mouse (or drag) to look, WASD to move and strafe, E/Q straight up and down, Space to boost.
const SPEED = 0.2, FAST = 2.5, CLIMB = 0.08, EYE = 0.006, MAX_ALT = 0.5, LOOK = 0.0025, TURN = 1.6;
const ease = (k, dt) => 1 - Math.exp(-k * dt);

export function createFlyer({ camera, group, groundAt }) {
  const held = new Set(), p = new THREE.Vector3(), f = new THREE.Vector3(), side = new THREE.Vector3();
  const q = new THREE.Quaternion(), look = new THREE.Vector3(), vel = new THREE.Vector3(), want = new THREE.Vector3();
  let pitch = 0, r = 1, back = 1, vr = 0, turnV = 0, yawQ = 0, pitchQ = 0; // yawQ/pitchQ: mouse look still to apply, eased in // back: orbit distance to return to on landing
  const has = (a) => held.has(a);

  const fly = {
    on: false,
    speed: 1, // multiplier the race sets from the music
    bound: null, // optional fn(p): keeps the unit position inside limits (race side walls)
    enter() {
      group.updateMatrixWorld(true);
      const local = group.worldToLocal(camera.position.clone());
      back = local.length();
      p.copy(local).normalize();
      // Head "up the screen", so you swoop down facing the way the view already pointed.
      group.getWorldQuaternion(q).invert();
      f.copy(camera.up).applyQuaternion(q).addScaledVector(p, -camera.up.clone().applyQuaternion(q).dot(p));
      if (f.lengthSq() < 1e-6) f.set(Math.abs(p.y) < 0.9 ? 0 : 1, Math.abs(p.y) < 0.9 ? 1 : 0, 0).addScaledVector(p, -(Math.abs(p.y) < 0.9 ? p.y : p.x)); // any axis not along p
      f.normalize();
      vel.set(0, 0, 0); vr = 0; turnV = yawQ = pitchQ = 0; pitch = -0.25;
      r = groundAt([p.clone()])[0] + 0.04;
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
      if (code === 'Escape') { if (down) fly.exit(); return true; } // the page filters Esc that only frees the mouse
      if (!KEYS[code]) return false;
      down ? held.add(KEYS[code]) : held.delete(KEYS[code]);
      return true;
    },
    release() { held.clear(); },
    // Put the flyer at a local point, facing along fwd (race start line).
    place(pos, fwd) {
      p.copy(pos).normalize(); r = pos.length();
      f.copy(fwd).addScaledVector(p, -fwd.dot(p)).normalize();
      vel.set(0, 0, 0); vr = 0; turnV = yawQ = pitchQ = 0; pitch = 0;
    },
    where() { return p.clone().multiplyScalar(r); }, // local position
    // Mouse or drag movement in pixels: turn left/right, tilt up/down.
    look(dx, dy) {
      if (!fly.on) return;
      yawQ -= dx * LOOK; pitchQ -= dy * LOOK;
    },
    update(dt, calm) {
      if (!fly.on) return;
      dt = Math.min(dt, 0.1);
      const gentle = calm ? 0.5 : 1, fast = has('fast') ? FAST : 1;
      // Mouse look lands over a few frames instead of in one jump; arrow turns ramp up and down.
      const lk = ease(18, dt), yaw = yawQ * lk, tilt = pitchQ * lk;
      yawQ -= yaw; pitchQ -= tilt;
      pitch = THREE.MathUtils.clamp(pitch + tilt, -1.5, 1.5);
      turnV += ((has('turnL') - has('turnR')) * TURN * gentle - turnV) * ease(6, dt);
      f.applyAxisAngle(p, yaw + turnV * dt);
      side.crossVectors(f, p).normalize(); // right
      // Steady speed with a quick start and stop, the way creative flight feels.
      want.copy(f).multiplyScalar(has('fwd') - has('back')).addScaledVector(side, has('right') - has('left'));
      if (want.lengthSq() > 0) want.normalize().multiplyScalar(SPEED * gentle * fast * fly.speed);
      vel.lerp(want, ease(4, dt)); // gentle start and glide to a stop
      vr += ((has('up') - has('down')) * CLIMB * gentle * fast - vr) * ease(5, dt);
      const step = vel.length() * dt;
      if (step > 0) {
        const axis = new THREE.Vector3().crossVectors(p, vel).normalize();
        p.applyAxisAngle(axis, step).normalize();
        f.applyAxisAngle(axis, step);
      }
      if (fly.bound) fly.bound(p);
      f.addScaledVector(p, -f.dot(p)).normalize();
      vel.addScaledVector(p, -vel.dot(p));
      // Ground here and a moment ahead: start rising before a block instead of popping up at its edge.
      const ahead = vel.lengthSq() > 1e-8 ? p.clone().applyAxisAngle(new THREE.Vector3().crossVectors(p, vel).normalize(), vel.length() * 0.3) : p.clone();
      const [g, gAhead] = groundAt([p.clone(), ahead]), floor = Math.max(g, gAhead) + EYE;
      r += vr * dt;
      if (r < floor) r += (floor - r) * ease(10, dt);
      r = THREE.MathUtils.clamp(r, g + EYE, 1 + MAX_ALT); // never inside a block

      camera.position.copy(group.localToWorld(p.clone().multiplyScalar(r)));
      look.copy(p).multiplyScalar(r).addScaledVector(f, Math.cos(pitch)).addScaledVector(p, Math.sin(pitch));
      group.getWorldQuaternion(q);
      camera.up.copy(p).applyQuaternion(q);
      camera.lookAt(group.localToWorld(look));
    },
  };
  return fly;
}
