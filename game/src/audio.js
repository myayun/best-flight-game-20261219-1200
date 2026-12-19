// Synthesized sound: a puttering engine, ring chimes, wind and a landing thump.
// No audio files — everything is oscillators and filtered noise.
let ctx = null, engine = null, engineGain = null, windGain = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass'; low.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
    engine.connect(low).connect(engineGain).connect(ctx.destination);
    engine.start();
    // Wind: looping noise through a bandpass.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 700;
    windGain = ctx.createGain(); windGain.gain.value = 0.0;
    src.connect(band).connect(windGain).connect(ctx.destination);
    src.start();
  } catch { ctx = null; }
}

export function setEngine(throttle, speed, flying) {
  if (!ctx || !engine) return;
  const t = ctx.currentTime;
  engine.frequency.setTargetAtTime(52 + throttle * 88 + speed * 0.12, t, 0.08);
  engineGain.gain.setTargetAtTime(muted || !flying ? 0 : 0.028 + throttle * 0.05, t, 0.1);
  windGain.gain.setTargetAtTime(muted || !flying ? 0 : Math.min(0.05, speed / 2600), t, 0.15);
}

function tone(freq, dur, type = 'sine', vol = 0.16, when = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

export function chime(step) {
  const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
  tone(scale[Math.min(step, scale.length - 1)], 0.55, 'sine', 0.2);
  tone(scale[Math.min(step, scale.length - 1)] * 2, 0.35, 'triangle', 0.08, 0.03);
}

export function fanfare() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.7, 'triangle', 0.18, i * 0.14));
}

export function thump(hard) {
  tone(hard ? 62 : 84, 0.4, 'sine', 0.3);
  if (hard) tone(48, 0.7, 'sawtooth', 0.14, 0.05);
}

export function toggleMute() { muted = !muted; return muted; }
