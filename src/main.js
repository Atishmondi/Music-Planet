import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { analyze } from './analyze.js';
import { createPlanet } from './planet.js';
import { makeDemo, toWav, DEMO_RATE } from './demo.js';
import './style.css';

const MAX_SECONDS = 600, RATE = 22050;
const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100);
camera.position.set(0, 0.9, 3.7);
const controls = new OrbitControls(camera, renderer.domElement);
Object.assign(controls, { enablePan: false, enableDamping: true, minDistance: 1.6, maxDistance: 8 });

const stars = new THREE.BufferGeometry();
stars.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 4500 }, () => (Math.random() - 0.5) * 80), 3));
scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ size: 0.07, color: 0xdfe6ff, transparent: true, opacity: 0.8 })));

const planet = createPlanet();
scene.add(planet.group);
if (import.meta.env.DEV) window.planet = planet; // test handle, dev server only

const audio = new Audio();
let data = null, url = null, grown = true, pulse = 0, spin = 0;

function status(text) { $('status').textContent = text; }

// Read length first so very long files are refused before decoding (which can use lots of memory).
function probe(src) {
  return new Promise((ok, fail) => {
    const a = new Audio();
    a.preload = 'metadata';
    a.onloadedmetadata = () => ok(a.duration);
    a.onerror = () => fail(new Error("That file isn't a song this browser can play. Try an MP3, M4A or WAV."));
    a.src = src;
  });
}

async function loadSong(blob, name, autoplay) {
  status('Reading your song…');
  const src = URL.createObjectURL(blob);
  try {
    const seconds = await probe(src);
    if (!(seconds > 0)) throw new Error("That file doesn't seem to have any sound in it.");
    if (seconds > MAX_SECONDS) throw new Error('That song is over 10 minutes. Try a shorter one.');
    const ctx = new OfflineAudioContext(1, Math.ceil(seconds * RATE) + RATE, RATE);
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer()).catch(() => {
      throw new Error("That file couldn't be read. Copy-protected songs (like Apple Music downloads) won't work.");
    });
    const mono = new Float32Array(buf.length);
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < d.length; i++) mono[i] += d[i] / buf.numberOfChannels;
    }
    data = analyze(mono, buf.sampleRate);
    planet.setData(data);
    audio.pause();
    if (url) URL.revokeObjectURL(url);
    url = src;
    audio.src = src;
    $('title').textContent = name;
    status('');
    if (autoplay) play(); else { grown = true; syncButton(); }
  } catch (e) {
    URL.revokeObjectURL(src);
    status(e.message); // current planet stays
  }
}

function play() {
  grown = false;
  audio.play().catch(() => status('Press Play to start.'));
}
function syncButton() { $('play').textContent = audio.paused ? 'Play' : 'Pause'; }
audio.addEventListener('play', () => { status(''); syncButton(); });
audio.addEventListener('pause', syncButton);
audio.addEventListener('ended', () => { grown = true; syncButton(); });

$('play').onclick = () => {
  if (!data) return;
  if (audio.paused) { if (grown) audio.currentTime = 0; play(); } else audio.pause();
};
$('file').onchange = (e) => { const f = e.target.files[0]; if (f) loadSong(f, f.name, true); e.target.value = ''; };
addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('dragging'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('dragging');
  const f = e.dataTransfer.files[0];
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
  if (data && !grown && audio.duration) {
    const p = Math.min(1, audio.currentTime / audio.duration), fi = Math.floor(audio.currentTime * data.frameRate);
    u.uProgress.value = p;
    // Turn the planet so the part now playing faces the camera.
    spin = Math.PI / 2 - p * Math.PI * 2;
    const target = audio.paused ? 0 : data.bass[fi] || 0;
    pulse += (target - pulse) * 0.35;
    u.uFlash.value = audio.paused ? 0 : (data.drums[fi] || 0) * motion;
  } else {
    u.uProgress.value = 1;
    spin += dt * 0.08 * motion;
    pulse *= 0.9;
    u.uFlash.value = 0;
  }
  planet.group.rotation.y = spin;
  planet.group.scale.setScalar(1 + 0.035 * pulse * motion);
  controls.update();
  renderer.render(scene, camera);
});

// Open on the demo planet, already grown.
const demoBlob = new Blob([toWav(makeDemo(), DEMO_RATE)], { type: 'audio/wav' });
loadSong(demoBlob, 'Demo song', false);
