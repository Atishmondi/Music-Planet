import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { analyze } from './analyze.js';
import { createPlanet } from './planet.js';
import { makeDemo, toWav, DEMO_RATE } from './demo.js';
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
    grown = true;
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
  if (data && !grown && audio.duration) {
    const p = Math.min(1, audio.currentTime / audio.duration), fi = Math.floor(audio.currentTime * data.frameRate);
    u.uProgress.value = p;
    // Turn the planet so the part now playing faces the camera.
    spin = Math.PI / 2 - p * Math.PI * 2;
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
  controls.update();
  // Sun sits over the viewer's right shoulder, so whatever side you orbit to is lit.
  sunDir.copy(camera.position).normalize().applyAxisAngle(camera.up, 0.6).add(camera.up.clone().multiplyScalar(0.35)).normalize();
  planet.uniforms.uSun.value.copy(sunDir);
  renderer.render(scene, camera);
});

// Open on the demo planet, already grown.
const demoBlob = new Blob([toWav(makeDemo(), DEMO_RATE)], { type: 'audio/wav' });
loadSong(demoBlob, 'Demo song', false);

// Save or share a picture of the planet (just the image; the song is never included).
$('save').addEventListener('click', async () => {
  renderer.render(scene, camera); // read the canvas in the same task, before the browser clears it
  // Put the planet on a space background with a small caption, so the shared picture stands alone.
  const src = renderer.domElement, out = document.createElement('canvas');
  out.width = src.width; out.height = src.height;
  const g = out.getContext('2d'), bg = g.createRadialGradient(out.width * 0.2, out.height, 0, out.width * 0.5, out.height * 0.5, out.width * 0.8);
  bg.addColorStop(0, '#1d4f6e'); bg.addColorStop(1, '#241a4d');
  g.fillStyle = bg; g.fillRect(0, 0, out.width, out.height);
  g.drawImage(src, 0, 0);
  const fs = Math.round(out.height * 0.03);
  g.font = `600 ${fs}px ui-rounded, system-ui, sans-serif`; g.fillStyle = '#ffffffcc';
  g.fillText(`Music Planet · ${$('title').textContent || ''}`, fs, out.height - fs);
  const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
  if (!blob) return;
  const name = `music-planet-${($('title').textContent || 'planet').replace(/\.[a-z0-9]+$/i, '').replace(/[^\w]+/g, '-').toLowerCase()}.png`;
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'My Music Planet' }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
