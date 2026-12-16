import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { analyze } from './analyze.js';
import { createPlanet } from './planet.js';
import { createFlyer } from './fly.js';
import { buildTrack, trackMeshes, keepOnTrack, createLap, createRecorder, ghostAt, ghostMesh, songKey, PENALTY } from './race.js';
import { makeDemo, toWav, DEMO_RATE } from './demo.js';
import { encodePlanet, decodePlanet } from './share.js';
import './style.css';

const MAX_SECONDS = 600, RATE = 22050;
const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, alpha: true });
} catch (e) {
  $('status').textContent = "Your browser can't show 3D graphics (WebGL is off).";
  throw e; // nothing else can run without a renderer
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100);
camera.position.set(0, 0.9, 3.7);
const sunDir = new THREE.Vector3();
const controls = new OrbitControls(camera, renderer.domElement);
Object.assign(controls, { enablePan: false, enableDamping: true, dampingFactor: 0.08, rotateSpeed: 0.6, zoomSpeed: 0.8, minDistance: 1.45, maxDistance: 8 });
// Idle auto-spin rests while the user drags and for 3 s after, then eases back in over 2 s.
let dragging = false, lastDrag = -1e9;
controls.addEventListener('start', () => { dragging = true; });
controls.addEventListener('end', () => { dragging = false; lastDrag = performance.now(); });

const stars = new THREE.BufferGeometry();
stars.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 4500 }, () => (Math.random() - 0.5) * 80), 3));
scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ size: 0.07, color: 0xdfe6ff, transparent: true, opacity: 0.8 })));

const planet = createPlanet();
scene.add(planet.group);
if (import.meta.env.DEV) window.planet = planet; // test handle, dev server only

// Looks: colour and mood only, the planet's shape stays the same.
// Worlds: the same planet drawn as blocks or as the classic smooth toy planet.
for (const b of document.querySelectorAll('[data-world]')) b.onclick = () => {
  planet.setWorld(b.dataset.world);
  document.body.dataset.world = b.dataset.world;
  for (const o of document.querySelectorAll('[data-world]')) o.setAttribute('aria-pressed', o === b);
};
for (const b of document.querySelectorAll('[data-look]')) b.onclick = () => {
  planet.setLook(b.dataset.look);
  document.body.dataset.look = b.dataset.look;
  for (const o of document.querySelectorAll('[data-look]')) o.setAttribute('aria-pressed', o === b);
};

// Keyboard flying: F or the Fly button starts, Esc lands back in orbit.
const fly = createFlyer({ camera, group: planet.group, groundAt: (dirs) => planet.groundAt(renderer, dirs) });
function setFlying(on) {
  if (on === fly.on) return;
  if (!on) endRace();
  on ? fly.enter() : fly.exit();
  controls.enabled = !on;
  if (!on) controls.update();
  if (on) document.activeElement?.blur(); // so arrows and Space fly instead of moving the slider or pressing buttons
  else if (document.activeElement === document.body) $('fly').focus(); // keyboard users land where they took off
  $('fly').textContent = on ? 'Land' : 'Fly';
  $('climb').hidden = $('steer').hidden = $('crosshair').hidden = !on;
  $('flykeys').hidden = !on; $('keys').hidden = on;
  if (!on && document.pointerLockElement) document.exitPointerLock();
}
// Looking around while flying: click the scene to grab the mouse; touch and pen drag instead.
const canvas = renderer.domElement;
let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  if (!fly.on) return;
  if (e.pointerType === 'mouse' && canvas.requestPointerLock) canvas.requestPointerLock();
  else drag = { x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', (e) => {
  if (!fly.on) return;
  if (document.pointerLockElement === canvas) fly.look(e.movementX, e.movementY);
  else if (drag) { fly.look((e.clientX - drag.x) * 1.5, (e.clientY - drag.y) * 1.5); drag = { x: e.clientX, y: e.clientY }; }
});
addEventListener('pointerup', () => { drag = null; });
let unlockedAt = -1e9;
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) unlockedAt = performance.now(); });
$('fly').onclick = () => setFlying(!fly.on);

// Race: one lap through gates built from this song's world, with the song playing. Side walls keep you on the track.
let race = null;
const COUNT = 3, clock2 = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
function raceMsg(text, ms) {
  $('racemsg').textContent = text; $('racemsg').hidden = !text;
  clearTimeout(raceMsg.t);
  if (ms) raceMsg.t = setTimeout(() => { $('racemsg').hidden = true; }, ms);
}
function startRace() {
  if (!data) return;
  endRace();
  if (!fly.on) setFlying(true);
  planet.uniforms.uProgress.value = 1; // probe the finished world
  const track = buildTrack(data, (dirs) => planet.groundAt(renderer, dirs)), meshes = trackMeshes(track);
  planet.group.add(meshes.group);
  planet.atmo.visible = false; // its edge sits at ring height and slices through the gates
  fly.place(track.start.pos, track.start.fwd);
  fly.bound = (p) => keepOnTrack(track, p);
  // Best lap for this song, flown again as a ghost.
  const key = 'mp-best:' + songKey(data);
  let best = null;
  try { best = JSON.parse(localStorage.getItem(key)); } catch {}
  if (!(best?.pts?.length && best.splits)) best = null;
  const ghost = ghostMesh();
  meshes.group.add(ghost);
  race = { data, track, meshes, lap: createLap(track), count: COUNT, key, best, ghost, rec: createRecorder() };
  $('racebest').textContent = best ? `Best ${clock2(best.total)}` : '';
  $('racedelta').textContent = '';
  audio.pause(); audio.currentTime = 0;
  $('racehud').hidden = false; $('race').textContent = 'Restart';
  raceMsg(String(COUNT));
}
function endRace() {
  if (!race) return;
  planet.group.remove(race.meshes.group); race.meshes.dispose();
  planet.atmo.visible = true;
  fly.bound = null; race = null;
  audio.pause();
  $('racehud').hidden = true; $('ringarrow').hidden = true; $('race').textContent = 'Race'; raceMsg('');
}
const Z = new THREE.Vector3(0, 0, 1), GHOST_LOOK = 0.15, ringV = new THREE.Vector3();
// Arrow at the screen edge toward the next ring when it's off screen or behind you.
function pointToRing(localPos, on) {
  const el = $('ringarrow');
  if (on) {
    ringV.copy(localPos); planet.group.localToWorld(ringV);
    const behind = ringV.clone().sub(camera.position).dot(camera.getWorldDirection(new THREE.Vector3())) < 0;
    ringV.project(camera);
    let { x, y } = ringV;
    if (behind) { x = -x; y = -y; }
    on = behind || Math.abs(x) > 0.92 || Math.abs(y) > 0.92;
    if (on) {
      const a = Math.atan2(y, x), k = 0.85 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      el.style.left = `${50 + Math.cos(a) * k * 50}%`; el.style.top = `${50 - Math.sin(a) * k * 50}%`;
      el.style.transform = `translate(-50%, -50%) rotate(${-a}rad)`;
    }
  }
  if (el.hidden === on) el.hidden = !on;
}
function updateRace(dt) {
  if (race.data !== data) return endRace(); // a new song was loaded
  const { lap, track } = race;
  if (race.count > 0) {
    race.count -= dt;
    if (race.count <= 0) { raceMsg('GO!', 700); audio.currentTime = 0; audio.play().catch(() => {}); }
    else raceMsg(String(Math.ceil(race.count)));
  } else {
    const done = lap.done, ev = lap.update(dt, fly.where()), { best, ghost } = race;
    if (!done) race.rec.add(lap.time, fly.where());
    if (ev === 'miss') raceMsg(`Missed +${PENALTY}s`, 900);
    if (ev) race.meshes.show(lap.next);
    // Gap to your best at each ring: green when ahead.
    if (ev && best?.splits[lap.next - 1] != null) {
      const gap = lap.splits[lap.next - 1] - best.splits[lap.next - 1];
      $('racedelta').textContent = `${gap > 0 ? '+' : '−'}${Math.abs(gap).toFixed(2)}s`;
      $('racedelta').className = gap > 0 ? 'behind' : 'ahead';
    }
    if (ev === 'finish') {
      const total = lap.total(), record = !best || total < best.total;
      if (record) try { localStorage.setItem(race.key, JSON.stringify({ total, splits: lap.splits, pts: race.rec.pts })); } catch {}
      raceMsg(`${record ? (best ? 'New best! ' : 'Finished ') : 'Finished '}${clock2(total)}${lap.missed ? ` (${lap.missed} missed, +${lap.missed * PENALTY}s)` : ''}. R to race again, F to land`);
    }
    // Ghost flies your best lap on the same clock; nose along where it's heading.
    const gp = best && ghostAt(best.pts, lap.time), ahead = gp && ghostAt(best.pts, lap.time + GHOST_LOOK);
    ghost.visible = !!gp;
    if (gp) {
      ghost.position.copy(gp);
      if (ahead && ahead.distanceToSquared(gp) > 1e-10) ghost.quaternion.setFromUnitVectors(Z, ahead.sub(gp).normalize());
    }
  }
  pointToRing(track.gates[Math.min(lap.next, track.gates.length - 1)].pos, !lap.done);
  $('racetime').textContent = clock2(lap.total());
  $('racegates').textContent = `${lap.next}/${track.gates.length}`;
}
$('race').onclick = (e) => { startRace(); e.currentTarget.blur(); };
// Hold-to-fly buttons for mouse and touch (climb on the right, steer on the left).
for (const b of document.querySelectorAll('#climb button, #steer button')) {
  b.onpointerdown = (e) => { fly.key(b.dataset.key, true); try { b.setPointerCapture(e.pointerId); } catch {} }; // capture: release still lands if the finger slides off
  b.onpointerup = b.onpointercancel = () => fly.key(b.dataset.key, false);
  b.oncontextmenu = (e) => e.preventDefault(); // long press on phones
}
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'Escape' && fly.on) {
    // Esc that frees the mouse (browser releases pointer lock) only frees the mouse; the next one lands.
    if (!document.pointerLockElement && performance.now() - unlockedAt > 400) setFlying(false);
    e.preventDefault(); return;
  }
  const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  // A control the user moved focus to (Tab, or a click on Play mid-flight) keeps its own keys.
  if (/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName) && !e.target.closest('#climb, #steer') && e.code !== 'KeyF') return;
  if (fly.key(e.code, true)) { e.preventDefault(); return; }
  if (e.code === 'KeyR' && !e.repeat && !typing && fly.on && data) { startRace(); return; }
  if (e.code === 'KeyF' && !e.repeat && !typing) setFlying(!fly.on);
});
addEventListener('keyup', (e) => { if (fly.key(e.code, false)) e.preventDefault(); }); // Firefox presses a focused button on Space keyup
addEventListener('blur', () => fly.release());

const audio = new Audio();
let fresh = false, flash = 0, data = null, url = null, grown = true, pulse = 0, spin = 0;

const UNREADABLE = "Couldn't read that file. Try an MP3, M4A or WAV.";
let busy = false;
function status(text) { $('status').textContent = text; }
function setBusy(b) {
  busy = b;
  $('play').disabled = b;
  $('file').disabled = b;
  $('choose').classList.toggle('disabled', b);
  $('spin').hidden = !b;
  $('time').disabled = b || !data;
}
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

const KIND = { chorus: '#ff6fae', verse: '#7fb2ff', bridge: '#b79bff', intro: '#8a90b0', outro: '#8a90b0', break: '#4fd1c5' };
function seekTo(t) {
  if (!data) return;
  grown = false; // same as the slider
  audio.currentTime = t;
  $('time').value = t;
}
function clearInsights() { $('marks').replaceChildren(); $('marks').hidden = true; $('heardList').replaceChildren(); $('heard').hidden = true; }
function showInsights(d) {
  const dur = d.duration > 0 ? d.duration : audio.duration;
  const list = (a) => (Array.isArray(a) ? a : []);
  const secs = list(d.sections).filter((s) => s && s.end > s.start && s.start >= 0);
  const drops = list(d.drops).filter((t) => t >= 0 && t <= dur);
  const marks = $('marks');
  if (secs.length && dur > 0) {
    const seen = {};
    for (const s of secs) {
      const k = KIND[s.kind] ? s.kind : 'break';
      const n = (seen[k] = (seen[k] || 0) + 1);
      const name = `${k[0].toUpperCase()}${k.slice(1)} ${n}, ${mmss(s.start)}`;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = k;
      b.style.cssText = `--c:${KIND[k]};left:${(s.start / dur) * 100}%;width:calc(${((s.end - s.start) / dur) * 100}% - 2px)`;
      b.title = name;
      b.setAttribute('aria-label', name);
      b.onclick = () => seekTo(s.start);
      marks.append(b);
    }
    for (const t of drops) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dropmark';
      b.style.left = `${(t / dur) * 100}%`;
      b.textContent = '\u25B2';
      b.title = `Drop, ${mmss(t)}`;
      b.setAttribute('aria-label', b.title);
      b.onclick = () => seekTo(t);
      marks.append(b);
    }
    marks.hidden = false;
  }
  const rows = [];
  if (d.tempo > 0) rows.push(['Tempo', `${Math.round(d.tempo)} BPM`]);
  if (Array.isArray(d.onsets)) rows.push(['Drum hits', String(d.onsets.length)]);
  const e = d.character && d.character.energy;
  if (typeof e === 'number') rows.push(['Energy', e < 0.3 ? 'laid-back' : e < 0.6 ? 'lively' : 'intense']); // relative to pop songs, which are all fairly energetic
  if (Array.isArray(d.sections)) rows.push(['Choruses', String(secs.filter((s) => s.kind === 'chorus').length)]);
  if (Array.isArray(d.drops)) rows.push(['First drop', drops.length ? mmss(Math.min(...drops)) : 'none']);
  for (const [k, v] of rows) {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = k;
    dd.textContent = v;
    $('heardList').append(dt, dd);
  }
  $('heard').hidden = !rows.length;
}

// Read length first so very long files are refused before decoding (which can use lots of memory).
function probe(src) {
  const a = new Audio();
  let timer;
  const read = new Promise((ok, fail) => {
    a.preload = 'metadata';
    a.onloadedmetadata = () => ok(a.duration);
    a.onerror = () => fail(new Error(UNREADABLE));
    a.src = src;
  });
  const timeout = new Promise((_, fail) => { timer = setTimeout(() => fail(new Error(UNREADABLE)), 10000); });
  return Promise.race([read, timeout]).finally(() => {
    clearTimeout(timer);
    a.onloadedmetadata = a.onerror = null;
    a.removeAttribute('src');
    a.load();
  });
}

async function loadSong(blob, name, autoplay) {
  if (busy) {
    status('Still reading the last song, try again in a moment.');
    document.body.classList.remove('dragging');
    return;
  }
  setBusy(true);
  clearInsights();
  audio.pause(); // a bad file must not leave the old song playing with controls disabled
  fresh = true;
  status('Reading your song…');
  const src = URL.createObjectURL(blob);
  try {
    const seconds = await probe(src);
    if (!(seconds > 0)) throw new Error(UNREADABLE);
    if (seconds > MAX_SECONDS) throw new Error('That song is over 10 minutes. Try a shorter one.');
    const ctx = new OfflineAudioContext(1, Math.ceil(seconds * RATE) + RATE, RATE);
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer()).catch(() => {
      throw new Error(UNREADABLE); // includes copy-protected files
    });
    const mono = new Float32Array(buf.length);
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < d.length; i++) mono[i] += d[i] / buf.numberOfChannels;
    }
    const next = analyze(mono, buf.sampleRate);
    if (!next.onsets.length && next.heights.every((v) => v === 0)) throw new Error("That song is silent, so there's nothing to grow.");
    data = next;
    planet.setData(data);
    if (url) URL.revokeObjectURL(url);
    url = src;
    audio.src = src;
    $('title').textContent = name;
    status('');
    showInsights(next);
    grown = true;
    if (document.body.classList.contains('viewing')) { // a song dropped on a shared planet: back to the normal app
      document.body.classList.remove('viewing'); $('own').hidden = true; $('intro').textContent = INTRO;
      history.replaceState(null, '', location.pathname);
    }
    setBusy(false);
    if (autoplay) play(); else syncButton();
  } catch (e) {
    URL.revokeObjectURL(src);
    status(e.message); // current planet stays
    setBusy(false);
  }
}

function play() {
  grown = false;
  audio.play().catch((e) => {
    if (e.name === 'AbortError') return; // interrupted by a pause or a new load
    grown = true;
    status(e.name === 'NotAllowedError' ? 'Press Play to start.' : UNREADABLE);
  });
}
function syncButton() { $('play').textContent = audio.paused ? 'Play' : 'Pause'; }
audio.addEventListener('play', () => { if (fresh) { status(''); fresh = false; } syncButton(); });
audio.addEventListener('error', () => { if (audio.getAttribute('src')) { grown = true; status(UNREADABLE); syncButton(); } });
audio.addEventListener('pause', syncButton);
audio.addEventListener('ended', () => { grown = true; syncButton(); });

$('play').onclick = () => {
  if (!data) return;
  if (audio.paused) { if (grown) audio.currentTime = 0; play(); } else audio.pause();
};
$('time').oninput = () => {
  if (!data) return;
  grown = false; // loop now follows currentTime, even while paused
  audio.currentTime = +$('time').value;
};
$('file').onchange = (e) => { const f = e.target.files[0]; if (f) loadSong(f, f.name, true); e.target.value = ''; };
addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('dragging'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('dragging');
  const f = e.dataTransfer.files[0]; // any file type: non-audio gets the "couldn't read" message
  if (f) loadSong(f, f.name, true);
});

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // Tall screens: widen the view so the planet fits across, not just top to bottom.
  camera.fov = w < h ? Math.min(75, 2 * Math.atan(Math.tan(Math.PI / 8) * h / w) * 180 / Math.PI) : 45;
  // Narrow screens: the panel sits at the bottom, so draw the planet higher up.
  if (w < 600) camera.setViewOffset(w, h, 0, h * 0.18, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta(), motion = calm.matches ? 0.3 : 1;
  const u = planet.uniforms;
  u.uTime.value += dt * motion;
  planet.cloudUniforms.uTime.value += dt * motion;
  let flashTarget = 0;
  if (data && (!grown || race) && audio.duration) {
    const p = Math.min(1, audio.currentTime / audio.duration), fi = Math.floor(audio.currentTime * data.frameRate);
    u.uProgress.value = race ? 1 : p; // racing keeps the finished world while the song plays
    // Turn the planet so the part now playing faces the camera.
    if (!race) spin = Math.PI / 2 - p * Math.PI * 2;
    const target = audio.paused ? 0 : data.bass[fi] || 0;
    pulse += (target - pulse) * 0.35;
    flashTarget = audio.paused || calm.matches ? 0 : data.drums[fi] || 0;
  } else {
    u.uProgress.value = 1;
    const rest = dragging ? 0 : Math.min(1, Math.max(0, (performance.now() - lastDrag - 3000) / 2000));
    spin += dt * 0.08 * motion * rest;
    pulse *= 0.9;
  }
  // Smooth and cap so cities glow and fade instead of strobing.
  flash += (Math.min(0.6, flashTarget) - flash) * (1 - Math.exp(-dt * 5));
  u.uFlash.value = flash;
  if (data && audio.duration) {
    const t = grown ? audio.duration : audio.currentTime, sl = $('time');
    if (sl.max != audio.duration) sl.max = audio.duration;
    if (document.activeElement !== sl || !grown) sl.value = t;
    const label = `${mmss(t)} / ${mmss(audio.duration)}`;
    if ($('clock').textContent !== label) $('clock').textContent = label;
  }
  planet.group.rotation.y = spin;
  planet.group.scale.setScalar(1 + 0.035 * pulse * motion);
  planet.group.updateMatrixWorld(true);
  if (fly.on) fly.update(race?.count > 0 ? 0 : dt, calm.matches); else controls.update(); // frozen during the countdown
  if (race) updateRace(dt);
  const canRace = fly.on && !!data && (grown || !!race); // only once the world has finished growing
  if ($('race').hidden === canRace) $('race').hidden = !canRace;
  // Sun sits over the viewer's right shoulder, so whatever side you orbit to is lit.
  sunDir.copy(camera.position).normalize().applyAxisAngle(camera.up, 0.6).add(camera.up.clone().multiplyScalar(0.35)).normalize();
  planet.uniforms.uSun.value.copy(sunDir);
  renderer.render(scene, camera);
});

// Open on the demo planet, already grown, or on a planet someone shared (#p=... links).
const demoBlob = new Blob([toWav(makeDemo(), DEMO_RATE)], { type: 'audio/wav' });
const INTRO = $('intro').textContent;
async function openShared(code) {
  const s = await decodePlanet(code);
  if (!s) { loadSong(demoBlob, 'Demo song', false).then(() => status("That share link is broken, so here's the demo planet.")); return; }
  document.body.classList.add('viewing');
  data = s.data; grown = true;
  planet.setData(data);
  document.querySelector(`[data-look="${s.look}"]`).click();
  document.querySelector(`[data-world="${s.world}"]`).click();
  $('title').textContent = s.title;
  $('intro').textContent = 'Someone shared their Music Planet with you. Drag to spin it, or fly over it.';
  $('own').hidden = false;
  showInsights(data);
}
if (location.hash.startsWith('#p=')) openShared(location.hash.slice(3));
else loadSong(demoBlob, 'Demo song', false);
addEventListener('hashchange', () => location.reload()); // another shared link pasted into this tab

// Share link: the planet packed into the link (after #, so no server sees it), never the song.
$('link').addEventListener('click', async () => {
  if (!data || busy) return;
  const link = encodePlanet(data, $('title').textContent, document.body.dataset.look || 'natural', document.body.dataset.world || 'blocks')
    .then((code) => `${location.origin}${location.pathname}#p=${code}`);
  const done = 'Link copied. Anyone who opens it can spin your planet in 3D. The song itself is not in it.';
  try { // Safari only allows a copy started right in the click, so hand it the link as a promise
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': link.then((t) => new Blob([t], { type: 'text/plain' })) })]);
    status(done);
  } catch {
    try { await navigator.clipboard.writeText(await link); status(done); }
    catch { history.replaceState(null, '', await link); status('Copy the address bar to share your planet.'); }
  }
});

