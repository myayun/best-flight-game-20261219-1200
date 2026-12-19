// Software 3D on a 2D canvas: projected terrain mesh, runway, town, rings,
// and a hand-drawn saffron courier plane in chase and cockpit views.
import { terrainHeight, groundColor, RUNWAY, RINGS, TREES, HOUSES, CLOUDS, LIGHTHOUSE } from './world.js';

let W = 1280, H = 720, focal = 900;
let cam = { x: 0, y: 300, z: -1500 }, F = [0, 0, 1], R = [1, 0, 0], U = [0, 1, 0], rollTilt = 0;

function setCamera(s) {
  const back = s.camera === 'cockpit' ? 2 : 118;
  const up = s.camera === 'cockpit' ? 7 : 34;
  const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
  cam = { x: s.x - fx * back, y: s.y + up, z: s.z - fz * back };
  const cp = s.pitch * 0.55 - 0.055;
  F = [fx * Math.cos(cp), Math.sin(cp), fz * Math.cos(cp)];
  R = [Math.cos(s.heading), 0, -Math.sin(s.heading)];
  U = [F[1] * R[2] - F[2] * R[1], F[2] * R[0] - F[0] * R[2], F[0] * R[1] - F[1] * R[0]];
  rollTilt = -s.roll * 0.62;
}

function project(x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const cz = dx * F[0] + dy * F[1] + dz * F[2];
  if (cz < 6) return null;
  let sx = (dx * R[0] + dy * R[1] + dz * R[2]) / cz * focal;
  let sy = -(dx * U[0] + dy * U[1] + dz * U[2]) / cz * focal;
  const c = Math.cos(rollTilt), sn = Math.sin(rollTilt);
  return { x: W / 2 + sx * c - sy * sn, y: H / 2 + sx * sn + sy * c, z: cz };
}

function poly(ctx, pts, fill, alpha = 1) {
  if (pts.some(p => !p)) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
}

function sky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2e6fb7'); g.addColorStop(0.42, '#7db8dd');
  g.addColorStop(0.62, '#cfe8ef'); g.addColorStop(0.72, '#f7dfae'); g.addColorStop(1, '#f2c98d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Low sun, west of the course.
  const sun = project(cam.x - 5200, 1150, cam.z + 6800);
  if (sun) {
    const sg = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 190);
    sg.addColorStop(0, 'rgba(255,246,200,0.95)'); sg.addColorStop(0.18, 'rgba(255,214,120,0.55)');
    sg.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sun.x, sun.y, 190, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(sun.x, sun.y, 34, 0, 7); ctx.fill();
  }
  // Haze band at the horizon so sea tiles melt into the sky.
  const sea = ctx.createLinearGradient(0, H * 0.5, 0, H * 0.72);
  sea.addColorStop(0, 'rgba(207,232,239,0)'); sea.addColorStop(1, 'rgba(47,127,168,0.55)');
  ctx.fillStyle = sea; ctx.fillRect(0, H * 0.5, W, H * 0.5);
}

function terrain(ctx, s) {
  const step = 128, rad = 3450;
  const gx = Math.round(cam.x / step) * step, gz = Math.round(cam.z / step) * step;
  const cells = [];
  for (let ix = -rad; ix < rad; ix += step) {
    for (let iz = -rad; iz < rad; iz += step) {
      const x = gx + ix, z = gz + iz;
      const h00 = terrainHeight(x, z), h10 = terrainHeight(x + step, z);
      const h11 = terrainHeight(x + step, z + step), h01 = terrainHeight(x, z + step);
      const hAvg = (h00 + h10 + h11 + h01) / 4;
      const slope = Math.max(Math.abs(h10 - h00), Math.abs(h01 - h00)) / step;
      const cx = x + step / 2, cz = z + step / 2;
      const dist = Math.hypot(cx - cam.x, cz - cam.z);
      if (hAvg < -2) {
        // Sea tile with a little sun glitter near the shore.
        const glint = ((x * 31 + z * 17) % 89 + 89) % 89 < 7;
        cells.push({ d: dist, pts: [[x, 0, z], [x + step, 0, z], [x + step, 0, z + step], [x, 0, z + step]],
          c: glint ? '#4b9ec4' : (dist > 1900 ? '#3583ad' : '#2e7fae') });
      } else {
        const shade = Math.max(0.72, Math.min(1.12, 1 + (h10 - h01) / 260));
        cells.push({ d: dist, pts: [[x, Math.max(h00, 0), z], [x + step, Math.max(h10, 0), z],
          [x + step, Math.max(h11, 0), z + step], [x, Math.max(h01, 0), z + step]],
          c: shadeColor(groundColor(hAvg, slope, x, z), shade) });
      }
    }
  }
  cells.sort((a, b) => b.d - a.d);
  for (const cell of cells) poly(ctx, cell.pts.map(p => project(p[0], p[1], p[2])), cell.c);
}

function shadeColor(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * f), g = Math.min(255, ((n >> 8) & 255) * f), b = Math.min(255, (n & 255) * f);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function runway(ctx) {
  const { x, z0, z1, width, y } = RUNWAY, hw = width / 2;
  poly(ctx, [project(x - hw - 26, y - 1, z0 - 60), project(x + hw + 26, y - 1, z0 - 60),
    project(x + hw + 26, y - 1, z1 + 60), project(x - hw - 26, y - 1, z1 + 60)], '#8fae62');
  poly(ctx, [project(x - hw, y + 1, z0), project(x + hw, y + 1, z0),
    project(x + hw, y + 1, z1), project(x - hw, y + 1, z1)], '#3c4148');
  // Threshold bars, centreline dashes and edge lights.
  for (let i = 0; i < 6; i++) {
    const bx = x - hw + 8 + i * (width - 16) / 5;
    poly(ctx, [project(bx - 3, y + 2, z0 + 14), project(bx + 3, y + 2, z0 + 14),
      project(bx + 3, y + 2, z0 + 86), project(bx - 3, y + 2, z0 + 86)], '#f5f2e4');
  }
  for (let z = z0 + 130; z < z1 - 60; z += 110) {
    poly(ctx, [project(x - 3.4, y + 2, z), project(x + 3.4, y + 2, z),
      project(x + 3.4, y + 2, z + 56), project(x - 3.4, y + 2, z + 56)], '#ffd166');
  }
  ctx.fillStyle = '#ffe9a8';
  for (let z = z0; z <= z1; z += 100) {
    for (const sx of [x - hw - 7, x + hw + 7]) {
      const p = project(sx, y + 5, z);
      if (p && p.z < 3200) { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, 260 / p.z), 0, 7); ctx.fill(); }
    }
  }
  // Hangar + windsock beside the threshold.
  box(ctx, x + 150, y, z0 + 180, 110, 46, 130, '#d8e2e8', '#5d7a8c');
  const sockBase = project(x - 120, y, z0 + 60), sockTop = project(x - 120, y + 52, z0 + 60);
  if (sockBase && sockTop) {
    ctx.strokeStyle = '#e8e8e8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sockBase.x, sockBase.y); ctx.lineTo(sockTop.x, sockTop.y); ctx.stroke();
    ctx.fillStyle = '#ff7b3c';
    ctx.beginPath(); ctx.moveTo(sockTop.x, sockTop.y);
    ctx.lineTo(sockTop.x + 34, sockTop.y + 6); ctx.lineTo(sockTop.x, sockTop.y + 13); ctx.closePath(); ctx.fill();
  }
}

function box(ctx, x, y, z, w, hgt, d, wall, roof) {
  const hw = w / 2, hd = d / 2;
  const c = [
    project(x - hw, y, z - hd), project(x + hw, y, z - hd), project(x + hw, y, z + hd), project(x - hw, y, z + hd),
    project(x - hw, y + hgt, z - hd), project(x + hw, y + hgt, z - hd),
    project(x + hw, y + hgt, z + hd), project(x - hw, y + hgt, z + hd),
  ];
  if (c.some(p => !p)) return;
  poly(ctx, [c[0], c[1], c[5], c[4]], shadeColor(wall.startsWith('#') ? wall : '#cccccc', 0.82));
  poly(ctx, [c[1], c[2], c[6], c[5]], shadeColor(wall.startsWith('#') ? wall : '#cccccc', 0.95));
  poly(ctx, [c[3], c[2], c[6], c[7]], shadeColor(wall.startsWith('#') ? wall : '#cccccc', 0.7));
  poly(ctx, [c[4], c[5], c[6], c[7]], roof);
}

function objects(ctx, s, t) {
  const items = [];
  for (const tr of TREES) {
    const d = Math.hypot(tr.x - cam.x, tr.z - cam.z);
    if (d < 2400) items.push({ d, kind: 'tree', o: tr });
  }
  for (const hs of HOUSES) {
    const d = Math.hypot(hs.x - cam.x, hs.z - cam.z);
    if (d < 3000) items.push({ d, kind: 'house', o: hs });
  }
  for (const cl of CLOUDS) {
    const d = Math.hypot(cl.x - cam.x, cl.z - cam.z);
    if (d < 6500) items.push({ d: d + 4000, kind: 'cloud', o: cl });
  }
  items.sort((a, b) => b.d - a.d);
  for (const it of items) {
    const o = it.o;
    if (it.kind === 'cloud') {
      const p = project(o.x, o.y, o.z);
      if (!p) continue;
      const wdt = o.s / p.z * focal;
      ctx.fillStyle = 'rgba(255,252,246,0.82)';
      for (const [ox, oy, rr] of [[-0.42, 0.05, 0.34], [0, -0.1, 0.46], [0.44, 0.04, 0.36], [0.12, 0.14, 0.4]]) {
        ctx.beginPath(); ctx.ellipse(p.x + ox * wdt, p.y + oy * wdt * 0.4, rr * wdt, rr * wdt * 0.42, 0, 0, 7); ctx.fill();
      }
    } else if (it.kind === 'tree') {
      const base = project(o.x, o.h, o.z), top = project(o.x, o.h + 44 * o.s, o.z);
      if (!base || !top) continue;
      const wdt = Math.max(2, 30 * o.s / base.z * focal);
      ctx.fillStyle = '#2e6b3e';
      ctx.beginPath(); ctx.moveTo(top.x, top.y);
      ctx.lineTo(base.x - wdt / 2, base.y); ctx.lineTo(base.x + wdt / 2, base.y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3c8550';
      ctx.beginPath(); ctx.moveTo(top.x, top.y + (base.y - top.y) * 0.34);
      ctx.lineTo(base.x - wdt * 0.36, base.y); ctx.lineTo(base.x + wdt * 0.1, base.y); ctx.closePath(); ctx.fill();
    } else {
      box(ctx, o.x, Math.max(o.h, 4), o.z, o.w, o.tall, o.d, o.wall, o.roof);
    }
  }
  // Lighthouse on its islet, lamp sweeping.
  const lh = terrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.z);
  const lb = project(LIGHTHOUSE.x, lh, LIGHTHOUSE.z), lt = project(LIGHTHOUSE.x, lh + 150, LIGHTHOUSE.z);
  if (lb && lt) {
    const wdt = Math.max(3, 34 / lb.z * focal);
    ctx.fillStyle = '#f6f0dc';
    ctx.beginPath(); ctx.moveTo(lb.x - wdt / 2, lb.y); ctx.lineTo(lb.x + wdt / 2, lb.y);
    ctx.lineTo(lt.x + wdt * 0.32, lt.y); ctx.lineTo(lt.x - wdt * 0.32, lt.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(lt.x - wdt * 0.4, lt.y - wdt * 0.5, wdt * 0.8, wdt * 0.5);
    const glow = 0.5 + 0.5 * Math.sin(t * 1.7);
    ctx.fillStyle = `rgba(255,240,170,${0.35 + glow * 0.6})`;
    ctx.beginPath(); ctx.arc(lt.x, lt.y - wdt * 0.25, Math.max(3, wdt * 0.55), 0, 7); ctx.fill();
  }
}

function rings(ctx, s, t) {
  // Faint dotted guide to the next ring so the course always reads.
  const next = RINGS[s.ringsDone];
  const draw = [];
  RINGS.forEach((ring, i) => {
    const d = Math.hypot(ring.x - cam.x, ring.z - cam.z);
    draw.push({ ring, i, d });
  });
  draw.sort((a, b) => b.d - a.d);
  for (const { ring, i } of draw) {
    const done = i < s.ringsDone, isNext = i === s.ringsDone;
    const prev = i === 0 ? { x: 0, y: 385, z: -2150 } : RINGS[i - 1];
    let nx = ring.x - prev.x, ny = ring.y - prev.y, nz = ring.z - prev.z;
    const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
    // Two axes spanning the ring's plane.
    let ax = -nz, ay = 0, az = nx;
    const al = Math.hypot(ax, ay, az) || 1; ax /= al; az /= al;
    const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax;
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const a = k / 40 * Math.PI * 2;
      pts.push(project(
        ring.x + (ax * Math.cos(a) + bx * Math.sin(a)) * ring.r,
        ring.y + (ay * Math.cos(a) + by * Math.sin(a)) * ring.r,
        ring.z + (az * Math.cos(a) + bz * Math.sin(a)) * ring.r));
    }
    if (pts.some(p => !p)) continue;
    const pulse = isNext ? 1 + Math.sin(t * 4) * 0.16 : 1;
    const col = done ? 'rgba(120,220,160,0.35)' : isNext ? '#ffb703' : 'rgba(255,183,3,0.45)';
    for (const [wdt, alpha] of [[13 * pulse, 0.22], [6.5 * pulse, 0.95]]) {
      ctx.globalAlpha = alpha; ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1.4, wdt * 260 / Math.max(260, pts[0].z));
      ctx.beginPath();
      pts.forEach((p, k) => k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    // Chevrons on the live ring, pointing the way through.
    if (isNext) {
      const c = project(ring.x, ring.y, ring.z);
      if (c) {
        ctx.fillStyle = '#fff3c4';
        ctx.font = `bold ${Math.max(13, 5200 / c.z)}px Verdana`;
        ctx.textAlign = 'center';
        ctx.fillText(`▼ ${i + 1}`, c.x, c.y - ring.r / c.z * focal - 12);
      }
    }
  }
  if (next) {
    const p = project(next.x, next.y, next.z);
    if (p && p.z > 500) {
      ctx.strokeStyle = 'rgba(255,243,196,0.5)'; ctx.lineWidth = 2; ctx.setLineDash([3, 9]);
      ctx.beginPath(); ctx.moveTo(W / 2, H * 0.52); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.setLineDash([]);
    }
  }
}

// ---------- the plane ----------

function shape(ctx, pts, fill) {
  ctx.fillStyle = fill; ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fill();
}

export function drawChasePlane(ctx, s, t) {
  const cx = W / 2, cy = H * 0.585 + Math.sin(t * 2.1) * 3 - s.pitch * 60;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(s.roll * 0.92);
  const bob = Math.sin(t * 7) * 1.2;
  ctx.translate(0, bob);
  // Soft shadow blob is skipped in the air; exhaust shimmer instead.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath(); ctx.ellipse(0, 52, 46, 10, 0, 0, 7); ctx.fill();
  // Main wing (behind fuselage), saffron with teal tips.
  shape(ctx, [[-238, 26], [-196, 2], [-30, -16], [30, -16], [196, 2], [238, 26], [206, 44], [34, 26], [-34, 26], [-206, 44]], '#f4a259');
  shape(ctx, [[-238, 26], [-196, 2], [-168, 6], [-196, 40], [-206, 44]], '#177e89');
  shape(ctx, [[238, 26], [196, 2], [168, 6], [196, 40], [206, 44]], '#177e89');
  // Aileron hinge lines.
  ctx.strokeStyle = 'rgba(90,45,10,0.45)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-196, 34); ctx.lineTo(-70, 20); ctx.moveTo(196, 34); ctx.lineTo(70, 20); ctx.stroke();
  // Tailplane + fin.
  shape(ctx, [[-92, 66], [-30, 52], [30, 52], [92, 66], [78, 80], [-78, 80]], '#e07a3f');
  shape(ctx, [[-9, 30], [0, -34], [13, 30], [8, 74], [-8, 74]], '#177e89');
  shape(ctx, [[-4, -6], [2, -30], [8, -4], [5, 26], [-3, 26]], '#ffd166');
  // Fuselage, seen from behind-above: spine, canopy, cowling.
  shape(ctx, [[-30, 78], [-38, 6], [-24, -64], [0, -92], [24, -64], [38, 6], [30, 78], [0, 90]], '#f7ede2');
  shape(ctx, [[-30, 78], [-38, 6], [-30, -30], [-14, 40], [-12, 82]], '#e8d9c4');
  shape(ctx, [[30, 78], [38, 6], [30, -30], [14, 40], [12, 82]], '#fffaf0');
  // Canopy glass with a sky glint.
  shape(ctx, [[-19, -18], [-13, -58], [0, -70], [13, -58], [19, -18], [10, 8], [-10, 8]], '#274b63');
  shape(ctx, [[-13, -54], [-4, -64], [2, -30], [-6, -14], [-12, -30]], 'rgba(170,225,255,0.75)');
  // Courier stripe + registration.
  shape(ctx, [[-27, 34], [27, 34], [29, 50], [-29, 50]], '#c0392b');
  ctx.fillStyle = '#274b63'; ctx.font = 'bold 17px Verdana'; ctx.textAlign = 'center';
  ctx.fillText('SK-7', 0, 72);
  // Wheel spats tucked under the wing.
  shape(ctx, [[-86, 34], [-62, 34], [-66, 62], [-84, 62]], '#5d4037');
  shape(ctx, [[62, 34], [86, 34], [84, 62], [66, 62]], '#5d4037');
  // Navigation lights: red port, green starboard, white tail strobe.
  const blink = Math.sin(t * 6) > 0.55;
  ctx.fillStyle = '#ff3b30'; ctx.beginPath(); ctx.arc(-232, 28, 6, 0, 7); ctx.fill();
  ctx.fillStyle = '#2ee66b'; ctx.beginPath(); ctx.arc(232, 28, 6, 0, 7); ctx.fill();
  if (blink) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(0, 88, 7, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.arc(0, 88, 20, 0, 7); ctx.fill();
  }
  ctx.restore();
}

export function drawCockpit(ctx, s, t) {
  // Nose + spinning prop disc ahead, wings sweeping in from the sides.
  const cx = W / 2, horizonY = H * 0.52;
  ctx.save();
  ctx.translate(cx, horizonY);
  ctx.rotate(s.roll * 0.1);
  shape(ctx, [[-W / 2, 210], [-330, 118], [-120, 150], [-120, 260], [-W / 2, 300]], '#f4a259');
  shape(ctx, [[W / 2, 210], [330, 118], [120, 150], [120, 260], [W / 2, 300]], '#e8944f');
  shape(ctx, [[-64, 170], [-40, 40], [0, 18], [40, 40], [64, 170], [40, 250], [-40, 250]], '#f7ede2');
  shape(ctx, [[-40, 60], [0, 24], [40, 60], [30, 120], [-30, 120]], '#e07a3f');
  // Propeller blur.
  ctx.fillStyle = 'rgba(40,40,48,0.20)';
  ctx.beginPath(); ctx.ellipse(0, 34, 96, 96, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(40,40,48,0.35)'; ctx.lineWidth = 5;
  for (let i = 0; i < 3; i++) {
    const a = t * 38 + i * Math.PI * 2 / 3;
    ctx.beginPath(); ctx.moveTo(0, 34);
    ctx.lineTo(Math.cos(a) * 92, 34 + Math.sin(a) * 92); ctx.stroke();
  }
  ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(0, 34, 15, 0, 7); ctx.fill();
  ctx.restore();
  // Instrument panel: dark glareshield, lit gauges (drawn in hud.js).
  const py = H - 196;
  const g = ctx.createLinearGradient(0, py, 0, H);
  g.addColorStop(0, '#2b3440'); g.addColorStop(0.12, '#1c232e'); g.addColorStop(1, '#12181f');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, py + 34);
  ctx.quadraticCurveTo(W / 2, py - 44, W, py + 34);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, py + 34);
  ctx.quadraticCurveTo(W / 2, py - 44, W, py + 34); ctx.stroke();
  // Yoke that moves with the controls.
  const yx = cx + s.roll * 130, yy = H - 66 - s.pitch * 90;
  ctx.strokeStyle = '#0d1117'; ctx.lineWidth = 17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, H - 6); ctx.lineTo(yx, yy + 16); ctx.stroke();
  ctx.strokeStyle = '#39424f'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(yx - 74, yy - 22); ctx.quadraticCurveTo(yx, yy + 30, yx + 74, yy - 22); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(yx, yy + 8, 13, 0, 7); ctx.fill();
}

export function renderScene(ctx, w, h, s, t) {
  W = w; H = h; focal = h * 1.28;
  setCamera(s);
  sky(ctx, t);
  terrain(ctx, s);
  runway(ctx);
  objects(ctx, s, t);
  rings(ctx, s, t);
  if (s.camera === 'cockpit') drawCockpit(ctx, s, t);
  else drawChasePlane(ctx, s, t);
}
