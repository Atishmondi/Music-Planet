import * as THREE from 'three';

// Race track: one lap around the planet, built from the song. Longitude is song time (the same
// mapping the terrain uses), so the lap runs from the song's start, through every section, back to the start.
export const SAMPLES = 600, GATES = 40, HALF = 0.07, RING = 0.03, PENALTY = 2;
const TAU = Math.PI * 2, SIN_HALF = Math.sin(HALF);

// Unit direction for song position u (0..1) at latitude lat (radians); matches dirToUv in planet.js.
export function dirAt(u, lat) {
  const phi = u * TAU, c = Math.cos(lat);
  return new THREE.Vector3(-Math.cos(phi) * c, Math.sin(lat), Math.sin(phi) * c);
}

// Latitude along the lap. Each section swings to its own side (louder ones wider), every drop adds
// a quick S-bend, and a gentle weave paced by the tempo keeps even one-section songs curvy.
export function trackLats(d, n = SAMPLES) {
  const dur = d.duration || d.sections?.at(-1)?.end || 1, secs = d.sections?.length ? d.sections : [{ start: 0, end: dur, energy: 0.5 }];
  const weave = 2 + Math.round((d.tempo || 100) / 50), lat = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const t = (k / n) * dur, i = Math.max(0, secs.findIndex((s) => t >= s.start && t < s.end));
    const s = secs[i] || secs[secs.length - 1];
    lat[k] = (i % 2 ? -1 : 1) * (0.12 + 0.3 * (s.energy ?? 0.5)) * (secs.length > 1 ? 1 : 0) + 0.08 * Math.sin((k / n) * TAU * weave);
    for (const dt of d.drops || []) { const x = (t - dt) / Math.max(2, dur * 0.012); lat[k] += 0.18 * x * Math.exp(-x * x); }
  }
  // Circular smoothing: the lap joins up at the seam and section changes become curves, not steps.
  let a = lat, w = Math.max(2, Math.round(n / 40));
  for (let pass = 0; pass < 3; pass++) {
    const b = new Float64Array(n);
    for (let k = 0; k < n; k++) { let s = 0; for (let j = -w; j <= w; j++) s += a[(k + j + n) % n]; b[k] = s / (2 * w + 1); }
    a = b;
  }
  return Array.from(a, (v) => Math.max(-0.6, Math.min(0.6, v)));
}

// Centre line, its frame and safe heights. groundAt(dirs) -> radii, up to 8 at a time (like planet.groundAt).
export function buildTrack(d, groundAt) {
  const n = SAMPLES, lats = trackLats(d, n);
  const c = lats.map((lat, k) => dirAt(k / n, lat));
  const t = c.map((_, k) => c[(k + 1) % n].clone().sub(c[(k - 1 + n) % n]).normalize());
  const s = c.map((ck, k) => new THREE.Vector3().crossVectors(t[k], ck).normalize()); // to the right
  // Highest ground across the track's width at each sample (left edge, middle, right edge).
  const probes = c.flatMap((ck, k) => [ck, ck.clone().addScaledVector(s[k], -SIN_HALF).normalize(), ck.clone().addScaledVector(s[k], SIN_HALF).normalize()]);
  const hs = [];
  for (let i = 0; i < probes.length; i += 8) hs.push(...groundAt(probes.slice(i, i + 8)));
  const ground = c.map((_, k) => Math.max(hs[k * 3], hs[k * 3 + 1], hs[k * 3 + 2]));
  // Gate height: clear of everything within a gate's spacing, so a ring never sits in a tower.
  const span = Math.ceil(n / GATES / 2), alt = ground.map((_, k) => {
    let m = 0;
    for (let j = -span; j <= span; j++) m = Math.max(m, ground[(k + j + n) % n]);
    return m + RING + 0.012;
  });
  // Gates 1..GATES-1 along the lap, then the finish back at the start line.
  const gates = [];
  for (let g = 1; g <= GATES; g++) { const k = (g * n / GATES) % n; gates.push({ k, pos: c[k].clone().multiplyScalar(alt[k]), tan: t[k].clone() }); }
  return { c, t, s, alt, gates, start: { pos: c[0].clone().multiplyScalar(alt[0]), fwd: t[0].clone() } };
}

// Index of the centre sample nearest to direction p.
function nearest(track, p) {
  let best = -2, bi = 0;
  for (let k = 0; k < track.c.length; k++) { const v = track.c[k].dot(p); if (v > best) { best = v; bi = k; } }
  return bi;
}

// Side walls: pushes unit direction p back inside the track's width. Height is left free.
export function keepOnTrack(track, p) {
  const k = nearest(track, p), side = p.dot(track.s[k]);
  if (Math.abs(side) > SIN_HALF) {
    // Keep the along-and-up part, set the sideways part to exactly the wall.
    p.addScaledVector(track.s[k], -side).normalize().multiplyScalar(Math.cos(HALF)).addScaledVector(track.s[k], Math.sign(side) * SIN_HALF);
  }
  return p;
}

// Lap state: timer, gates in order. A gate counts when you cross its plane; outside the ring is a miss (+PENALTY s).
export function createLap(track) {
  const lap = { next: 0, time: 0, missed: 0, done: false, prev: null };
  lap.update = (dt, P) => {
    if (lap.done) return null;
    lap.time += dt;
    const g = track.gates[lap.next], rel = P.clone().sub(g.pos), along = rel.dot(g.tan);
    let ev = null;
    if (lap.prev !== null && lap.prev < 0 && along >= 0 && rel.length() < 0.4) {
      const off = rel.addScaledVector(g.tan, -along).length();
      ev = off < RING ? 'pass' : 'miss';
      if (ev === 'miss') lap.missed++;
      lap.next++;
      lap.prev = null;
      if (lap.next === track.gates.length) { lap.done = true; return 'finish'; }
      return ev;
    }
    lap.prev = along;
    return ev;
  };
  lap.total = () => lap.time + lap.missed * PENALTY;
  return lap;
}

// Gold rings and the two see-through side walls, in the planet's own frame.
export function trackMeshes(track) {
  const group = new THREE.Group(), z = new THREE.Vector3(0, 0, 1);
  const ringGeo = new THREE.TorusGeometry(RING, 0.0022, 8, 40);
  const rings = track.gates.map((g, i) => {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: i === track.gates.length - 1 ? 0xffffff : 0xffc53d, transparent: true }));
    m.position.copy(g.pos);
    m.quaternion.setFromUnitVectors(z, g.tan);
    group.add(m);
    return m;
  });
  const n = track.c.length;
  for (const sign of [-1, 1]) {
    const wall = new Float32Array((n + 1) * 6), edge = new Float32Array((n + 1) * 3);
    for (let k = 0; k <= n; k++) {
      const i = k % n, dir = track.c[i].clone().addScaledVector(track.s[i], sign * SIN_HALF).normalize(), top = track.alt[i] + 0.05;
      wall.set([...dir.clone().multiplyScalar(1).toArray(), ...dir.clone().multiplyScalar(top).toArray()], k * 6);
      edge.set(dir.clone().multiplyScalar(top).toArray(), k * 3);
    }
    const idx = [];
    for (let k = 0; k < n; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(wall, 3));
    g.setIndex(idx);
    group.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x5fd4ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })));
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(edge, 3));
    group.add(new THREE.Line(eg, new THREE.LineBasicMaterial({ color: 0x9fe6ff })));
  }
  // Next gate bright and big, passed ones faint.
  const show = (next) => rings.forEach((m, i) => { m.material.opacity = i < next ? 0.15 : 1; m.scale.setScalar(i === next ? 1.15 : 1); });
  show(0);
  return { group, show, dispose() { group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); } };
}
