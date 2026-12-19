// Saffron Skies — Ring Courier.
// Fly the saffron SK-7 through eight glowing rings over a procedural island,
// then bring her home to the runway before the clock runs out.
import { terrainHeight, RINGS, RUNWAY } from './world.js';
import { renderScene } from './render.js';
import { drawHud, drawOverlay } from './hud.js';
import { initAudio, setEngine, chime, fanfare, thump, toggleMute } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
let W = 1280, H = 720;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const START = { x: 0, y: 385, z: -2150, heading: 0, pitch: 0.02, roll: 0, speed: 74, throttle: 0.62 };

function freshState() {
  return {
    ...START, mode: 'title', camera: 'chase',
    ringsDone: 0, score: 0, timeLeft: 240, elapsed: 0,
    vspeed: 0, agl: 999, flash: '', flashT: 0,
    endTitle: '', endLine: '', titleT: 0,
  };
}
let s = freshState();

const keys = new Set();
let mouseSteer = null;

window.addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  keys.add(e.key.toLowerCase());
  initAudio();
  if (e.key === 'Enter') {
    if (s.mode === 'title') startPlay();
    else if (s.mode === 'pause') s.mode = 'play';
    else if (s.mode === 'done') restart();
  }
  if (e.key.toLowerCase() === 'p') {
    if (s.mode === 'play') s.mode = 'pause';
    else if (s.mode === 'pause') s.mode = 'play';
  }
  if (e.key.toLowerCase() === 'c' && (s.mode === 'play' || s.mode === 'title')) {
    s.camera = s.camera === 'chase' ? 'cockpit' : 'chase';
    flash(s.camera === 'cockpit' ? 'COCKPIT VIEW' : 'CHASE VIEW');
  }
  if (e.key.toLowerCase() === 'm') flash(toggleMute() ? 'SOUND OFF' : 'SOUND ON');
  if (e.key.toLowerCase() === 'r' && s.mode !== 'title') restart();
});
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));

canvas.addEventListener('pointerdown', e => {
  initAudio();
  if (s.mode === 'title') { startPlay(); return; }
  if (s.mode === 'done') { restart(); return; }
  mouseSteer = { x: e.clientX, y: e.clientY };
});
window.addEventListener('pointermove', e => {
  if (mouseSteer) { mouseSteer.dx = e.clientX - mouseSteer.x; mouseSteer.dy = e.clientY - mouseSteer.y; }
});
window.addEventListener('pointerup', () => { mouseSteer = null; });

function flash(text) { s.flash = text; s.flashT = 1.6; }

function startPlay() {
  const keepCamera = s.camera;
  s = freshState();
  s.camera = keepCamera;
  s.mode = 'play';
  flash('THROUGH THE GOLD RINGS!');
}

function restart() { startPlay(); }

function finish(title, line, bonus) {
  s.mode = 'done';
  s.endTitle = title;
  s.endLine = line;
  s.score += bonus;
  setEngine(0, 0, false);
}

const SHOT_POSE = new URLSearchParams(location.search).has('shot');
function step(dt) {
  if (s.flashT > 0) s.flashT -= dt;
  if (SHOT_POSE) { s.agl = s.y - Math.max(terrainHeight(s.x, s.z), 0); return; }
  const ground = Math.max(terrainHeight(s.x, s.z), 0);
  s.agl = s.y - ground;

  if (s.mode === 'title') {
    // Gentle autopilot so the opening frame already shows the whole game:
    // plane, lit HUD, gold ring ahead and the runway beyond it.
    s.titleT += dt;
    s.roll = Math.sin(s.titleT * 0.55) * 0.14;
    s.pitch = 0.02 + Math.sin(s.titleT * 0.8) * 0.015;
    s.heading = Math.sin(s.titleT * 0.3) * 0.05;
    s.speed = 74;
    move(dt);
    if (s.z > 1500) { const cam = s.camera; s = freshState(); s.camera = cam; }
    setEngine(s.throttle, s.speed, false);
    return;
  }
  if (s.mode !== 'play') { setEngine(0, 0, false); return; }

  s.elapsed += dt;
  s.timeLeft -= dt;
  if (s.timeLeft <= 0) {
    s.timeLeft = 0;
    finish('OUT OF TIME', 'The courier clock ran out over the island.', 0);
    thump(true);
    return;
  }

  // Controls: bank and pitch ease toward the pilot's input, then settle.
  let rollIn = 0, pitchIn = 0;
  if (keys.has('arrowleft') || keys.has('a')) rollIn -= 1;
  if (keys.has('arrowright') || keys.has('d')) rollIn += 1;
  if (keys.has('arrowup') || keys.has('w')) pitchIn += 1;
  if (keys.has('arrowdown') || keys.has('s')) pitchIn -= 1;
  if (mouseSteer && mouseSteer.dx !== undefined) {
    rollIn = Math.max(-1, Math.min(1, mouseSteer.dx / 160));
    pitchIn = Math.max(-1, Math.min(1, -mouseSteer.dy / 160));
  }
  const ease = 1 - Math.exp(-dt * 3.2);
  s.roll += (rollIn * 0.95 - s.roll) * ease;
  s.pitch += (pitchIn * 0.42 - s.pitch) * (1 - Math.exp(-dt * 2.4));
  if (keys.has('shift')) s.throttle = Math.min(1, s.throttle + dt * 0.55);
  if (keys.has('control')) s.throttle = Math.max(0, s.throttle - dt * 0.55);

  // Flight model: bank turns her, pitch trades speed for height, stall bites.
  const stalled = s.speed < 34;
  s.heading += s.roll * dt * (0.55 + s.speed / 260) * (stalled ? 0.4 : 1);
  const targetSpeed = 26 + s.throttle * 98 - Math.sin(s.pitch) * 46 - Math.abs(s.roll) * 7;
  s.speed += (targetSpeed - s.speed) * (1 - Math.exp(-dt * 0.55));
  if (keys.has('f')) s.speed = Math.max(24, s.speed - dt * 34);
  if (stalled) s.pitch -= dt * 0.5; // nose drops on its own
  s.pitch = Math.max(-0.62, Math.min(0.55, s.pitch));
  move(dt);
  setEngine(s.throttle, s.speed, true);

  // Soft edge of the world: nudge her back toward the island.
  const distHome = Math.hypot(s.x, s.z - 900);
  if (distHome > 4300) {
    const home = Math.atan2(-s.x, 900 - s.z);
    let diff = home - s.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    s.heading += diff * dt * 0.7;
    if (s.flashT <= 0) flash('TURN BACK — OPEN SEA');
  }

  // Ring capture.
  const ring = RINGS[s.ringsDone];
  if (ring) {
    const d = Math.hypot(s.x - ring.x, s.y - ring.y, s.z - ring.z);
    if (d < ring.r * 0.94) {
      const centreBonus = Math.round((1 - d / ring.r) * 120);
      s.score += 250 + centreBonus;
      s.ringsDone++;
      chime(s.ringsDone - 1);
      flash(s.ringsDone < RINGS.length
        ? `RING ${s.ringsDone} CLEAR  +${250 + centreBonus}`
        : 'ALL RINGS CLEAR — LAND HOME!');
    }
  }

  // Ground contact: a landing on the runway, or a very bad day.
  if (s.y <= ground + 5) {
    const onRunway = Math.abs(s.x - RUNWAY.x) < RUNWAY.width / 2 + 6 &&
      s.z > RUNWAY.z0 - 30 && s.z < RUNWAY.z1 + 30;
    let hdgDiff = Math.abs(((s.heading * 180 / Math.PI) % 360 + 360) % 360);
    if (hdgDiff > 180) hdgDiff = 360 - hdgDiff;
    const gentle = s.vspeed > -13 && s.speed < 82 && Math.abs(s.roll) < 0.34;
    if (onRunway && gentle && hdgDiff < 26) {
      const timeBonus = Math.round(s.timeLeft) * 4;
      const ringBonus = s.ringsDone === RINGS.length ? 500 : 0;
      thump(false); fanfare();
      finish('TOUCHDOWN — HOME SAFE',
        `Landed on the runway with ${Math.ceil(s.timeLeft)}s to spare (+${timeBonus} time, +${ringBonus} full course).`,
        timeBonus + ringBonus);
    } else if (onRunway) {
      thump(true);
      finish('ROUGH ARRIVAL', 'That landing bent more than the landing gear. Slower, flatter, wings level.', 0);
    } else {
      thump(true);
      finish(ground <= 1 ? 'DITCHED IN THE SEA' : 'INTO THE HILLSIDE',
        'The SK-7 is fine. The courier schedule is not.', 0);
    }
  }
}

function move(dt) {
  const cp = Math.cos(s.pitch);
  s.x += Math.sin(s.heading) * cp * s.speed * dt;
  s.z += Math.cos(s.heading) * cp * s.speed * dt;
  s.vspeed = Math.sin(s.pitch) * s.speed;
  s.y += s.vspeed * dt;
  s.y = Math.min(s.y, 1650);
}

// Deterministic poses for the hand-in screenshots (?shot=1..4): real renders
// of this same code, parked at four moments of the course.
const shot = new URLSearchParams(location.search).get('shot');
if (shot === '2') {
  Object.assign(s, { mode: 'play', x: 760, y: 430, z: 520, heading: 0.62, pitch: 0.05, roll: 0.52,
    speed: 88, throttle: 0.74, ringsDone: 2, score: 640, timeLeft: 196 });
} else if (shot === '3') {
  Object.assign(s, { mode: 'play', camera: 'cockpit', x: 500, y: 505, z: 880, heading: 0.43,
    pitch: 0.03, roll: 0.22, speed: 92, throttle: 0.8, ringsDone: 3, score: 1040, timeLeft: 172 });
} else if (shot === '4') {
  Object.assign(s, { mode: 'play', x: 14, y: 185, z: -560, heading: 0.03, pitch: -0.07, roll: 0.05,
    speed: 58, throttle: 0.34, ringsDone: 8, score: 2480, timeLeft: 74 });
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  renderScene(ctx, W, H, s, now / 1000);
  drawHud(ctx, W, H, s, now / 1000);
  drawOverlay(ctx, W, H, s);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
