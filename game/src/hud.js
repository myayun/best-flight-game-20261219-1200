// HUD: compass tape, altitude/speed/heading readouts, lit cockpit gauges,
// a course minimap, and the title / pause / finish cards.
import { RINGS, RUNWAY } from './world.js';

const INK = '#eaf6ff', AMBER = '#ffd166', PANEL = 'rgba(7,26,40,0.66)';

function box(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(140,220,255,0.4)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}

function headingDeg(s) {
  let d = Math.round(s.heading * 180 / Math.PI) % 360;
  if (d < 0) d += 360;
  return d;
}

export function drawHud(ctx, W, H, s, t) {
  const altFt = Math.max(0, Math.round(s.y * 3.28));
  const spdKt = Math.round(s.speed * 1.94);
  const hdg = headingDeg(s);

  // Compass tape across the top centre.
  const cw = 430, cx0 = W / 2 - cw / 2;
  box(ctx, cx0, 14, cw, 46);
  ctx.save();
  ctx.beginPath(); ctx.rect(cx0 + 4, 16, cw - 8, 42); ctx.clip();
  ctx.font = 'bold 17px Verdana'; ctx.textAlign = 'center';
  for (let d = -62; d <= 62; d += 1) {
    const deg = ((hdg + d) % 360 + 360) % 360;
    const x = W / 2 + d * 3.4;
    if (deg % 5 !== 0) continue;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? AMBER : 'rgba(220,240,255,0.65)';
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(x, 46); ctx.lineTo(x, major ? 30 : 38); ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[deg] ?? String(deg / 10).padStart(2, '0');
      ctx.fillStyle = deg % 90 === 0 ? AMBER : INK;
      ctx.fillText(label, x, 27);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ff7b3c';
  ctx.beginPath(); ctx.moveTo(W / 2 - 8, 60); ctx.lineTo(W / 2 + 8, 60); ctx.lineTo(W / 2, 70); ctx.closePath(); ctx.fill();

  // Altitude (left) and speed (right) tapes with big digital readouts.
  tape(ctx, 26, H * 0.30, 'ALT', altFt, 'ft', altFt / 100, s.vspeed);
  tape(ctx, W - 126, H * 0.30, 'SPD', spdKt, 'kt', spdKt / 10, null);

  // Heading + throttle + objective strip under the compass.
  box(ctx, W / 2 - 215, 72, 430, 40);
  ctx.font = 'bold 19px Verdana'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
  const obj = s.ringsDone < RINGS.length
    ? `RING ${s.ringsDone + 1} / ${RINGS.length}` : 'LAND ON THE RUNWAY';
  ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}°   ·   ${obj}`, W / 2, 99);

  // Score, clock, throttle.
  box(ctx, 26, 14, 196, 74);
  ctx.textAlign = 'left'; ctx.fillStyle = AMBER; ctx.font = 'bold 15px Verdana';
  ctx.fillText('SCORE', 42, 38);
  ctx.fillStyle = INK; ctx.font = 'bold 30px Verdana';
  ctx.fillText(String(s.score), 42, 72);
  ctx.font = 'bold 15px Verdana'; ctx.fillStyle = s.timeLeft < 30 ? '#ff6b5e' : INK;
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.floor(s.timeLeft / 60)}:${String(Math.floor(s.timeLeft % 60)).padStart(2, '0')}`, 206, 38);

  box(ctx, W - 222, 14, 196, 74);
  ctx.textAlign = 'left'; ctx.fillStyle = AMBER; ctx.font = 'bold 15px Verdana';
  ctx.fillText('THROTTLE', W - 206, 38);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(W - 206, 50, 164, 16, 8); ctx.fill();
  const tg = ctx.createLinearGradient(W - 206, 0, W - 42, 0);
  tg.addColorStop(0, '#2ee66b'); tg.addColorStop(0.7, AMBER); tg.addColorStop(1, '#ff7b3c');
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.roundRect(W - 206, 50, 164 * s.throttle, 16, 8); ctx.fill();
  ctx.fillStyle = INK; ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(s.throttle * 100)}%`, W - 42, 38);

  minimap(ctx, W, H, s);
  warnings(ctx, W, H, s, t);
  if (s.camera === 'cockpit') gauges(ctx, W, H, s, altFt, spdKt, hdg);
  if (s.flash && s.flashT > 0) {
    ctx.globalAlpha = Math.min(1, s.flashT);
    ctx.font = 'bold 40px Verdana'; ctx.textAlign = 'center';
    ctx.fillStyle = AMBER; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 6;
    ctx.strokeText(s.flash, W / 2, H * 0.24);
    ctx.fillText(s.flash, W / 2, H * 0.24);
    ctx.globalAlpha = 1;
  }
}

function tape(ctx, x, y, label, value, unit, ticks, vspeed) {
  box(ctx, x, y, 100, 190);
  ctx.textAlign = 'center';
  ctx.fillStyle = AMBER; ctx.font = 'bold 15px Verdana';
  ctx.fillText(label, x + 50, y + 26);
  ctx.fillStyle = INK; ctx.font = 'bold 31px Verdana';
  ctx.fillText(String(value), x + 50, y + 64);
  ctx.font = 'bold 14px Verdana'; ctx.fillStyle = 'rgba(220,240,255,0.8)';
  ctx.fillText(unit, x + 50, y + 84);
  // Scrolling tick ladder.
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 8, y + 94, 84, 84); ctx.clip();
  const base = Math.floor(ticks);
  for (let i = -3; i <= 3; i++) {
    const ty = y + 136 - (base + i - ticks) * 26;
    ctx.strokeStyle = i === 0 ? AMBER : 'rgba(220,240,255,0.55)';
    ctx.lineWidth = i === 0 ? 2.6 : 1.4;
    ctx.beginPath(); ctx.moveTo(x + 22, ty); ctx.lineTo(x + 78, ty); ctx.stroke();
  }
  ctx.restore();
  if (vspeed !== null && vspeed !== undefined) {
    ctx.fillStyle = vspeed >= 0 ? '#2ee66b' : '#ff9d5c';
    ctx.font = 'bold 14px Verdana';
    ctx.fillText(`${vspeed >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(vspeed * 197))} fpm`, x + 50, y + 184);
  }
}

function minimap(ctx, W, H, s) {
  const mw = 168, mh = 168, x0 = W - mw - 26, y0 = H - mh - 58;
  box(ctx, x0, y0, mw, mh, 14);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x0, y0, mw, mh, 14); ctx.clip();
  const px = wx => x0 + mw / 2 + wx / 3600 * mw;
  const pz = wz => y0 + mh / 2 - (wz - 900) / 3600 * mh;
  // Island blob.
  ctx.fillStyle = 'rgba(111,174,94,0.75)';
  ctx.beginPath(); ctx.ellipse(px(0), pz(900), mw * 0.34, mh * 0.38, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(217,192,138,0.9)';
  ctx.beginPath(); ctx.ellipse(px(2050), pz(2650), 9, 9, 0, 0, 7); ctx.fill();
  // Runway.
  ctx.strokeStyle = '#f5f2e4'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(px(RUNWAY.x), pz(RUNWAY.z0)); ctx.lineTo(px(RUNWAY.x), pz(RUNWAY.z1)); ctx.stroke();
  // Rings.
  RINGS.forEach((r, i) => {
    ctx.fillStyle = i < s.ringsDone ? '#2ee66b' : i === s.ringsDone ? AMBER : 'rgba(255,183,3,0.45)';
    ctx.beginPath(); ctx.arc(px(r.x), pz(r.z), i === s.ringsDone ? 6 : 4, 0, 7); ctx.fill();
    if (i === s.ringsDone) {
      ctx.strokeStyle = AMBER; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px(r.x), pz(r.z), 10, 0, 7); ctx.stroke();
    }
  });
  // The plane, as a heading arrow.
  ctx.save();
  ctx.translate(px(s.x), pz(s.z));
  ctx.rotate(s.heading);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(6, 8); ctx.lineTo(0, 4); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(220,240,255,0.85)'; ctx.font = 'bold 11px Verdana'; ctx.textAlign = 'left';
  ctx.fillText('N ↑', x0 + 10, y0 + 18);
  ctx.restore();
}

function warnings(ctx, W, H, s, t) {
  const msgs = [];
  if (s.mode === 'play' && s.speed < 34) msgs.push(['STALL — nose down, add throttle!', '#ff6b5e']);
  if (s.mode === 'play' && s.agl < 90 && s.vspeed < -9) msgs.push(['PULL UP — terrain!', '#ff6b5e']);
  if (s.mode === 'play' && s.ringsDone >= RINGS.length) msgs.push(['Gear down: land gently on the runway, heading north', '#bfe9c8']);
  msgs.forEach(([m, c], i) => {
    if (Math.sin(t * 7) < -0.4 && c === '#ff6b5e') return;
    ctx.font = 'bold 21px Verdana'; ctx.textAlign = 'center';
    const wdt = ctx.measureText(m).width + 36;
    box(ctx, W / 2 - wdt / 2, H * 0.155 + i * 44, wdt, 36, 10);
    ctx.fillStyle = c; ctx.fillText(m, W / 2, H * 0.155 + i * 44 + 25);
  });
}

// Lit round gauges on the cockpit panel.
function gauge(ctx, x, y, r, label, frac, text, color = AMBER) {
  ctx.fillStyle = '#0e141c';
  ctx.strokeStyle = 'rgba(255,209,102,0.75)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(220,240,255,0.7)'; ctx.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * (r - 13), y + Math.sin(a) * (r - 13)); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
  ctx.fillStyle = INK; ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'center';
  ctx.font = 'bold 12px Verdana'; ctx.fillText(label, x, y - 26);
  ctx.font = 'bold 16px Verdana'; ctx.fillStyle = AMBER;
  ctx.fillText(text, x, y + 22);
}

function horizon(ctx, x, y, r, s) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  ctx.translate(x, y); ctx.rotate(-s.roll); ctx.translate(0, s.pitch * r * 1.6);
  ctx.fillStyle = '#4a90c4'; ctx.fillRect(-r * 1.6, -r * 1.6, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a6b45'; ctx.fillRect(-r * 1.6, 0, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, 0); ctx.lineTo(r * 1.6, 0); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,209,102,0.75)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x, y + 8);
  ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.62, y); ctx.stroke();
  ctx.fillStyle = INK; ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'center';
  ctx.fillText('HORIZON', x, y + r - 12);
}

function gauges(ctx, W, H, s, altFt, spdKt, hdg) {
  const y = H - 104, r = 50;
  gauge(ctx, W / 2 - 330, y, r, 'AIRSPEED kt', spdKt / 220, String(spdKt), '#7be0a3');
  horizon(ctx, W / 2 - 168, y, r, s);
  gauge(ctx, W / 2 + 168, y, r, 'ALTIMETER ft', (altFt % 1000) / 1000, String(altFt));
  gauge(ctx, W / 2 + 330, y, r, 'HEADING °', hdg / 360, String(hdg).padStart(3, '0'), '#8fd0ff');
  // Annunciator lights.
  const lights = [
    ['RING', s.ringsDone < RINGS.length, AMBER],
    ['GEAR', s.ringsDone >= RINGS.length, '#2ee66b'],
    ['STALL', s.speed < 34, '#ff6b5e'],
    ['FUEL', s.timeLeft < 45, '#ff9d5c'],
  ];
  lights.forEach(([label, on, c], i) => {
    const x = W / 2 - 132 + i * 88, ly = H - 182;
    ctx.fillStyle = on ? c : 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.roundRect(x - 38, ly - 14, 76, 28, 7); ctx.fill();
    ctx.fillStyle = on ? '#14202c' : 'rgba(220,240,255,0.5)';
    ctx.font = 'bold 14px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(label, x, ly + 5);
  });
}

// ---------- cards ----------

function card(ctx, W, H, lines, accent = AMBER) {
  const wdt = 560, hgt = 84 + lines.length * 32;
  const x = W / 2 - wdt / 2, y = H * 0.145;
  ctx.fillStyle = 'rgba(6,24,40,0.78)';
  ctx.strokeStyle = accent; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.roundRect(x, y, wdt, hgt, 18); ctx.fill(); ctx.stroke();
  lines.forEach(([text, size, color, bold], i) => {
    ctx.font = `${bold ? 'bold ' : ''}${size}px Verdana`;
    ctx.fillStyle = color; ctx.textAlign = 'center';
    ctx.fillText(text, W / 2, y + 52 + i * 32);
  });
}

export function drawOverlay(ctx, W, H, s) {
  if (s.mode === 'title') {
    const wdt = 700, x = W / 2 - wdt / 2, y = 122;
    ctx.fillStyle = 'rgba(6,24,40,0.72)';
    ctx.strokeStyle = AMBER; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.roundRect(x, y, wdt, 104, 16); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = 'bold 38px Verdana'; ctx.fillStyle = AMBER;
    ctx.fillText('✈  SAFFRON SKIES — Ring Courier', W / 2, y + 44);
    ctx.font = '17px Verdana'; ctx.fillStyle = INK;
    ctx.fillText('Eight gold rings over the island, then land home on the runway', W / 2, y + 72);
    ctx.font = 'bold 18px Verdana'; ctx.fillStyle = '#2ee66b';
    ctx.fillText('Press ENTER or click to take the controls', W / 2, y + 96);
  } else if (s.mode === 'pause') {
    card(ctx, W, H, [
      ['PAUSED', 40, AMBER, true],
      ['P or Enter to keep flying · R to restart the course', 18, INK, false],
    ]);
  } else if (s.mode === 'done') {
    const stars = s.score >= 2600 ? '★★★' : s.score >= 1700 ? '★★☆' : s.score >= 800 ? '★☆☆' : '☆☆☆';
    card(ctx, W, H, [
      [s.endTitle, 40, AMBER, true],
      [s.endLine, 19, INK, false],
      [`Score ${s.score}   ·   Rings ${s.ringsDone}/${RINGS.length}   ·   ${stars}`, 24, '#2ee66b', true],
      ['Press R or Enter to fly the course again', 18, INK, false],
    ], '#2ee66b');
  }
}
