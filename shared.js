// Shared by Stack Racer (index.html) and Times Table Town (town.html).
// Both pages need <main> with a #c canvas, a #msg and a #mute button.
const $ = id => document.getElementById(id);
const ctx = $('c').getContext('2d');
const H = 200;
let W = 320; // follows the screen shape, see resize()
const PITCH = 0.6; // vertical squash: 1 = straight down, lower = flatter view

// --- Sprite stacking -------------------------------------------------------
// A model is a list of horizontal slices, ground first. voxel(x, y, z) returns [r,g,b] or nothing.
function makeStack(w, d, h, voxel) {
  return Array.from({ length: h }, (_, z) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: d });
    const g = c.getContext('2d');
    const light = 0.65 + 0.35 * z / (h - 1); // darker near the ground
    for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) {
      const rgb = voxel(x, y, z);
      if (!rgb) continue;
      g.fillStyle = `rgb(${rgb.map(v => v * light)})`;
      g.fillRect(x, y, 1, 1);
    }
    return c;
  });
}

// The whole trick: same rotation for every slice, squash Y, lift each slice by 1px.
// `gap` pulls the slices apart (0 = solid), scattering and twisting each one a little.
// `lean` slides each slice sideways in proportion to its height.
function drawStack(slices, sx, sy, angle, gap = 0, lean = 0) {
  slices.forEach((s, z) => {
    ctx.setTransform(1, 0, 0, PITCH, Math.round(sx + Math.sin(z * 2.4) * gap * 5), Math.round(sy) - Math.round(z * (1 + gap)));
    ctx.rotate(angle + Math.sin(z * 1.7) * gap * 0.25);
    ctx.drawImage(s, -s.width / 2, -s.height / 2 + z * lean);
  });
}

// --- Models (all face +x) --------------------------------------------------
// Detailed models come from a PNG strip of slices, ground first (see tools/draw_views.py).
function loadStack(src, count) {
  const slices = [], strip = new Image();
  strip.onload = () => {
    const w = strip.width / count, d = strip.height;
    for (let z = 0; z < count; z++) {
      const c = Object.assign(document.createElement('canvas'), { width: d, height: w });
      const g = c.getContext('2d');
      g.translate(0, w); g.rotate(-Math.PI / 2); // strip's front points down, ours points +x
      g.drawImage(strip, z * w, 0, w, d, 0, 0, w, d);
      slices.push(c);
    }
  };
  strip.onerror = () => { $('msg').textContent = `Could not load ${src}`; };
  strip.src = src;
  return slices;
}
const CAR = loadStack('car.png', 13);

const TREE = makeStack(21, 21, 30, (x, y, z) => {
  const r = Math.hypot(x - 10, y - 10);
  if (z < 7) return r < 2.5 ? [135, 90, 55] : undefined;
  const tier = (z - 7) % 8; // three stacked cones
  if (r > 10.5 - (z - 7) * 0.28 - tier * 0.55) return;
  return (x * 7 + y * 13 + z * 5) % 5 ? [70, 165, 85] : [95, 190, 95];
});

const ROCK = makeStack(17, 15, 9, (x, y, z) => {
  const bump = Math.sin(x * 1.3 + z) + Math.cos(y * 1.7 - z * 0.6);
  if (Math.hypot((x - 8) / 8, (y - 7) / 7, z / 9) + bump * 0.05 > 0.95) return;
  return z > 6 && bump > 0 ? [125, 165, 95] : (x * 3 + y * 5 + z * 7) % 6 ? [165, 165, 175] : [145, 145, 158]; // a little moss
});

let playing = false;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// --- Sound (all synthesised, starts on the first key press) -----------------
let audio;
function startAudio() {
  if (audio) return;
  const ac = new AudioContext(), master = ac.createGain();
  master.connect(ac.destination);
  master.gain.value = muted ? 0 : 1;
  const buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  // source -> filter -> gain -> master
  const voice = (src, type, freq, vol) => {
    const f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = type; f.frequency.value = freq; g.gain.value = vol;
    src.connect(f).connect(g).connect(master);
    src.start();
    return g.gain;
  };
  const noise = () => Object.assign(ac.createBufferSource(), { buffer: buf, loop: true });
  const osc = type => Object.assign(ac.createOscillator(), { type });
  const engine = osc('sawtooth');
  audio = { ac, master, voice, noise, osc, engine, engineVol: voice(engine, 'lowpass', 400, 0), skidVol: voice(noise(), 'bandpass', 1400, 0) };
}
function hum(speed, drift) { // continuous engine + tyre noise
  if (!audio) return;
  const t = audio.ac.currentTime;
  audio.engine.frequency.setTargetAtTime(45 + speed * 0.7, t, 0.05);
  audio.engineVol.setTargetAtTime(playing ? 0.08 : 0, t, 0.05);
  audio.skidVol.setTargetAtTime(playing && drift ? 0.07 : 0, t, 0.05);
}
function blip(src, type, freq, vol, secs) { // one-shot that fades out
  const t = audio.ac.currentTime;
  audio.voice(src, type, freq, vol).setTargetAtTime(0, t, secs / 4);
  src.stop(t + secs);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) letGo();
  audio?.ac[document.hidden ? 'suspend' : 'resume']().catch(() => {}); // iOS may refuse until the next tap
});

// --- Input -----------------------------------------------------------------
const keys = new Set();
const touches = new Map(); // pointer id -> 'left' or 'right'
const letGo = () => { keys.clear(); touches.clear(); };
let touchy = matchMedia('(pointer: coarse)').matches;
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => {
  touches.delete(e.pointerId);
  if (audio && audio.ac.state !== 'running') audio.ac.resume().catch(() => {}); // iOS only allows sound after a tap ends
});
addEventListener('contextmenu', e => e.preventDefault()); // long press while steering
addEventListener('blur', letGo);

let muted = false;
function toggleMute() {
  muted = !muted;
  if (audio) audio.master.gain.value = muted ? 0 : 1;
  $('mute').textContent = $('mute').dataset[muted ? 'off' : 'on'];
  $('mute').setAttribute('aria-pressed', muted);
}
$('mute').onclick = () => { toggleMute(); $('mute').blur(); }; // blur so Space can't press it again

// Fit the screen: always 200 pixels tall, as wide as the screen's shape allows.
// iOS can't lock a web app to landscape, so on an upright phone we turn the game instead.
let turned = false;
function resize() {
  const { width, height } = document.body.getBoundingClientRect(), main = document.querySelector('main');
  if (!width || !height) return;
  turned = matchMedia('(pointer: coarse)').matches && height > width;
  const long = turned ? height : width, short = turned ? width : height;
  const shape = Math.max(1.6, Math.min(2.2, long / short));
  W = $('c').width = Math.round(H * shape);
  const size = Math.min(long, short * W / H);
  main.classList.toggle('turned', turned);
  main.style.width = `${size}px`;
  main.style.height = `${size * H / W}px`;
  main.style.fontSize = `${Math.max(12, Math.min(20, size * 0.032))}px`;
  touches.clear(); // sides may have swapped
}
new ResizeObserver(resize).observe(document.body);
resize();

if (location.protocol.startsWith('http')) navigator.serviceWorker?.register('sw.js').catch(() => {}); // offline play
