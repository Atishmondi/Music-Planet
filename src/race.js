import * as THREE from 'three';

// Race track: one lap around the planet, built from the song. Longitude is song time (the same
// mapping the terrain uses), so the lap runs from the song's start, through every section, back to the start.
export const SAMPLES = 600, GATES = 24, HALF = 0.07, RING = 0.03, PENALTY = 2;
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
  // Highest ground across the track's width at each sample (5 probes edge to edge).
  const across = [-1, -0.5, 0, 0.5, 1], probes = c.flatMap((ck, k) => across.map((a) => ck.clone().addScaledVector(s[k], a * SIN_HALF).normalize()));
  const hs = [];
  for (let i = 0; i < probes.length; i += 8) hs.push(...groundAt(probes.slice(i, i + 8)));
  const ground = c.map((_, k) => Math.max(...hs.slice(k * 5, k * 5 + 5)));
  // Track height: the highest ground nearby, then smoothed so rails and rings glide instead of stepping.
  // Smoothing over no more than the max window keeps every point at or above its own ground.
  const w = Math.ceil(n / GATES), wrap = (a, k) => a[(k + n) % n];
  const peak = ground.map((_, k) => { let m = 0; for (let j = -w; j <= w; j++) m = Math.max(m, wrap(ground, k + j)); return m; });
  const alt = peak.map((_, k) => { let sum = 0; for (let j = -w; j <= w; j++) sum += wrap(peak, k + j); return sum / (2 * w + 1) + RING + 0.015; });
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
  const lap = { next: 0, time: 0, missed: 0, done: false, prev: null, splits: [] }; // splits: total time at each gate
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
      lap.splits.push(lap.time + lap.missed * PENALTY);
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

// Ghost: your position every GHOST_DT seconds of lap time, as a flat [x, y, z, ...] list.
export const GHOST_DT = 0.1;
export function createRecorder() {
  const pts = [];
  return { pts, add(t, P) { while (pts.length / 3 * GHOST_DT <= t) pts.push(+P.x.toFixed(5), +P.y.toFixed(5), +P.z.toFixed(5)); } };
}
// Ghost position at lap time t (null once its lap is over).
export function ghostAt(pts, t, out = new THREE.Vector3()) {
  const n = pts.length / 3, x = t / GHOST_DT;
  if (!n || x > n - 1) return null;
  const i = Math.floor(x), f = x - i, j = Math.min(i + 1, n - 1);
  return out.set(pts[i * 3] + (pts[j * 3] - pts[i * 3]) * f, pts[i * 3 + 1] + (pts[j * 3 + 1] - pts[i * 3 + 1]) * f, pts[i * 3 + 2] + (pts[j * 3 + 2] - pts[i * 3 + 2]) * f);
}
// Short id for a song's world, so each song keeps its own best lap.
export function songKey(d) {
  let h = 2166136261;
  const mix = (v) => { h = Math.imul(h ^ (v & 0xffff), 16777619) >>> 0; };
  for (let i = 0; i < d.heights.length; i += 7) mix(d.heights[i]);
  mix(Math.round((d.duration || 0) * 100));
  return h.toString(36);
}

// Gold rings and the two see-through side walls, in the planet's own frame.
export function trackMeshes(track) {
  const group = new THREE.Group(), z = new THREE.Vector3(0, 0, 1);
  // Gates: a flat ring facing the way you fly, a thin bright line with a soft warm halo.
  const W = 0.007, ringGeo = new THREE.RingGeometry(RING - W, RING + W, 96, 1);
  const rings = track.gates.map((g, i) => {
    const m = new THREE.Mesh(ringGeo, new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(i === track.gates.length - 1 ? 0xffffff : 0xf3c873) }, uFade: { value: 1 } },
      vertexShader: 'varying float vD; void main() { vD = (length(position.xy) - ' + RING.toFixed(4) + ') / ' + W.toFixed(4) + '; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying float vD; uniform vec3 uColor; uniform float uFade;
        void main() {
          float d = abs(vD), core = smoothstep(0.22, 0.05, d), halo = pow(1.0 - d, 3.0) * 0.4;
          gl_FragColor = vec4(mix(uColor, vec3(1.0), core * 0.5), (core + halo) * uFade);
        }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    }));
    m.position.copy(g.pos);
    m.quaternion.setFromUnitVectors(z, g.tan);
    group.add(m);
    return m;
  });
  // Side rails: a slim glowing band at ring height on each edge, two bright lines with a faint haze between.
  // Only a band is drawn; the wall itself holds at any height.
  const n = track.c.length, railMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x5fd4ff) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform vec3 uColor;
      void main() {
        float y = vUv.y, mid = smoothstep(0.0, 0.3, y) * smoothstep(1.0, 0.7, y);
        float rails = smoothstep(0.09, 0.0, abs(y - 0.1)) + smoothstep(0.09, 0.0, abs(y - 0.9));
        float a = rails * 0.9 + mid * 0.035;
        gl_FragColor = vec4(uColor, a);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  for (const sign of [-1, 1]) {
    const pos = new Float32Array((n + 1) * 6), uv = new Float32Array((n + 1) * 4), idx = [];
    for (let k = 0; k <= n; k++) {
      const i = k % n, dir = track.c[i].clone().addScaledVector(track.s[i], sign * SIN_HALF).normalize(), r = track.alt[i];
      pos.set([...dir.clone().multiplyScalar(r - RING - 0.006).toArray(), ...dir.clone().multiplyScalar(r + RING + 0.006).toArray()], k * 6);
      uv.set([k * 0.25, 0, k * 0.25, 1], k * 4);
    }
    for (let k = 0; k < n; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    group.add(new THREE.Mesh(g, railMat));
  }
  // Next gate bright and big, passed ones faint.
  // Next gate full and breathing with the bass, later ones softer. A passed gate swells and fades;
  // a missed one flashes red as it goes.
  let next = 0;
  const pops = new Map(), RED = new THREE.Color(0xff5a4f);
  const show = (n, ev) => {
    if (ev && next < rings.length) { pops.set(next, 1); if (ev === 'miss') rings[next].material.uniforms.uColor.value.copy(RED); }
    next = n;
    rings.forEach((m, i) => { if (!pops.has(i)) { m.visible = i >= next; m.material.uniforms.uFade.value = i === next ? 1 : 0.45; m.scale.setScalar(1); } });
  };
  const tick = (dt, beat = 0) => {
    for (const [i, p] of pops) {
      const v = p - dt * 2.2, m = rings[i];
      if (v <= 0) { pops.delete(i); m.visible = false; continue; }
      pops.set(i, v);
      m.scale.setScalar(1 + (1 - v) * 0.9);
      m.material.uniforms.uFade.value = v * v;
    }
    if (rings[next] && !pops.has(next)) rings[next].scale.setScalar(1.1 + 0.12 * beat);
  };
  show(0);
  return { group, show, tick, dispose() { group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); } };
}

// Ghost of your best lap: a see-through dart with a short fading trail, flown from recorded points.
const TRAIL = 14, TRAIL_DT = 0.04;
export function createGhost() {
  const group = new THREE.Group();
  const dart = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.026, 4).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  const tp = new Float32Array(TRAIL * 3), tc = new Float32Array(TRAIL * 3), tg = new THREE.BufferGeometry();
  for (let i = 0; i < TRAIL; i++) { const k = (1 - i / TRAIL) ** 2; tc.set([0.55 * k, 0.8 * k, k], i * 3); } // additive: dark = see-through
  tg.setAttribute('position', new THREE.BufferAttribute(tp, 3));
  tg.setAttribute('color', new THREE.BufferAttribute(tc, 3));
  const trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  trail.frustumCulled = false;
  group.add(dart, trail);
  group.visible = false;
  const Z = new THREE.Vector3(0, 0, 1), a = new THREE.Vector3(), b = new THREE.Vector3();
  return {
    group,
    update(pts, t) {
      const at = pts && ghostAt(pts, t, a);
      group.visible = !!at;
      if (!at) return;
      dart.position.copy(at);
      if (ghostAt(pts, t + 0.15, b) && b.distanceToSquared(a) > 1e-10) dart.quaternion.setFromUnitVectors(Z, b.sub(a).normalize());
      for (let i = 0; i < TRAIL; i++) (ghostAt(pts, Math.max(0, t - i * TRAIL_DT), b) || a).toArray(tp, i * 3);
      tg.attributes.position.needsUpdate = true;
    },
  };
}

// Speed from the music at song time t: louder sections fly faster, and each drop gives a surge that
// fades over 2 s. About 0.85x (quiet) to 1.2x (loudest), up to 1.7x right on a drop.
export function musicSpeed(d, t) {
  const s = (d.sections || []).find((x) => t >= x.start && t < x.end);
  let v = 0.85 + 0.35 * (s?.energy ?? 0.5);
  for (const dt of d.drops || []) if (t >= dt && t < dt + 2) v += 0.5 * (1 - (t - dt) / 2);
  return v;
}

// Is song time t on a beat? Uses the song's real hits when we have them (local songs),
// else the tempo grid (shared links carry the tempo but not the hits).
export function onBeat(d, t, win = 0.09) {
  const on = d.onsets;
  if (on?.length > 1 && on[1] > 0) {
    let lo = 0, hi = on.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (on[m] < t) lo = m + 1; else hi = m; }
    return Math.min(Math.abs(on[lo] - t), Math.abs((on[lo - 1] ?? -1e9) - t)) <= win;
  }
  if (!(d.tempo > 0)) return false;
  const beat = 60 / d.tempo, x = t % beat;
  return Math.min(x, beat - x) <= win;
}

// Lap time spent in each part of the song (runs of the same section merged), from the gate splits.
// A gate's stretch belongs to the section playing at that point of the lap.
export function sectionTimes(track, splits, d) {
  const n = track.c.length, dur = d.duration || 1, out = [], seen = {};
  track.gates.forEach((g, i) => {
    if (splits[i] == null) return;
    const k = (g.k || n) - n / track.gates.length / 2, t = (k / n) * dur;
    const si = Math.max(0, (d.sections || []).findIndex((x) => t >= x.start && t < x.end)), s = d.sections?.[si];
    const dt = splits[i] - (splits[i - 1] ?? 0);
    if (out.length && out.at(-1).si === si) out.at(-1).time += dt;
    else { const kind = s?.kind || 'verse'; seen[kind] = (seen[kind] || 0) + 1; out.push({ si, kind, n: seen[kind], time: dt }); }
  });
  return out;
}
