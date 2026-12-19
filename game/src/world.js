// Saffron Skies world: one hand-tuned island, drawn from a height function.
// Everything is procedural and deterministic — no assets, no network.

// The runway runs north–south on the island's south meadow.
export const RUNWAY = { x: 0, z0: 250, z1: 1250, width: 64, y: 26 };

// The courier course: eight glowing rings, then home to the runway.
export const RINGS = [
  { x: 0,     y: 365, z: -1150, r: 80 },
  { x: 520,   y: 360, z: 260,   r: 74 },
  { x: 1150,  y: 470, z: 980,   r: 72 },
  { x: 980,   y: 620, z: 1900,  r: 70 },
  { x: 120,   y: 700, z: 2480,  r: 68 },
  { x: -900,  y: 600, z: 2050,  r: 68 },
  { x: -1280, y: 430, z: 1150,  r: 72 },
  { x: -620,  y: 320, z: 420,   r: 76 },
];

function ridge(x, z) {
  // Layered sine ridges: cheap, smooth, and the same on every machine.
  let h = 0;
  h += Math.sin(x * 0.0016 + 1.7) * Math.cos(z * 0.0013 - 0.6) * 150;
  h += Math.sin(x * 0.0042 - z * 0.0028) * 62;
  h += Math.sin((x + z) * 0.0091) * 20;
  h += Math.cos(x * 0.017 - z * 0.013) * 7;
  return h;
}

export function terrainHeight(x, z) {
  // Island dome centred a little north of the runway, falling into the sea.
  const dx = x / 2400, dz = (z - 900) / 2700;
  const d = Math.sqrt(dx * dx + dz * dz);
  let h = 252 * Math.max(0, 1 - d * d) + ridge(x, z) * 0.72 * Math.max(0, 1 - d * 0.85) - 46;
  // A second, smaller islet to the north-east with the lighthouse on it.
  const ex = (x - 2050) / 620, ez = (z - 2650) / 620;
  const ed = Math.sqrt(ex * ex + ez * ez);
  h = Math.max(h, 120 * Math.max(0, 1 - ed * ed) - 30);
  // Flatten the airfield meadow so the runway sits on honest ground.
  const fx = Math.max(0, 1 - Math.abs(x - RUNWAY.x) / 760);
  // Flatten the whole approach corridor south of the threshold too, so the
  // final descent crosses meadow and shore, never a surprise hillside.
  const dzSeg = z < -950 ? -950 - z : z > RUNWAY.z1 + 350 ? z - (RUNWAY.z1 + 350) : 0;
  const fz = Math.max(0, 1 - dzSeg / 520);
  const flat = Math.min(1, fx * fz * 1.9);
  h = h * (1 - flat) + RUNWAY.y * flat;
  return h;
}

export function groundColor(h, slope, x, z) {
  // Palette by altitude: wet sand, meadow, pine forest, rock, snowcap.
  if (h < 4) return '#d9c08a';
  if (h < 26) return '#a8b96a';
  if (h < 120) return ((x * 7 + z * 13) % 97 + 97) % 97 < 34 ? '#5d9455' : '#6fae5e';
  if (h < 200) return slope > 0.62 ? '#7d7a6d' : '#3f7d4e';
  if (h < 300) return slope > 0.5 ? '#8a8578' : '#5b7a5c';
  if (h < 390) return '#9b968b';
  return '#f4f1e8';
}

// Deterministic scatter: pines on the green, houses by the airfield.
function hash(n) { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }

export const TREES = [];
for (let i = 0; i < 900; i++) {
  const x = (hash(i * 3 + 1) - 0.5) * 4600;
  const z = 900 + (hash(i * 3 + 2) - 0.5) * 5200;
  const h = terrainHeight(x, z);
  if (h > 30 && h < 300 && Math.abs(x) > 150) TREES.push({ x, z, h, s: 0.7 + hash(i * 3 + 3) * 0.9 });
}

export const HOUSES = [];
for (let i = 0; i < 46; i++) {
  const side = i % 2 ? 1 : -1;
  const x = side * (260 + hash(i * 5 + 1) * 320);
  const z = 180 + hash(i * 5 + 2) * 1250;
  HOUSES.push({
    x, z, h: terrainHeight(x, z),
    w: 26 + hash(i * 5 + 3) * 22, d: 24 + hash(i * 5 + 4) * 20,
    tall: 15 + hash(i * 5 + 5) * 18,
    wall: ['#f2e3c6', '#e8b4a0', '#cfe0ea', '#f6f0dc', '#e6cfa8'][i % 5],
    roof: ['#b5523c', '#8c4a3a', '#5d7a8c', '#a85f3f'][i % 4],
  });
}

export const CLOUDS = [];
for (let i = 0; i < 42; i++) {
  CLOUDS.push({
    x: (hash(i * 7 + 1) - 0.5) * 7000,
    y: 920 + hash(i * 7 + 2) * 460,
    z: 900 + (hash(i * 7 + 3) - 0.5) * 7600,
    s: 95 + hash(i * 7 + 4) * 170,
  });
}

export const LIGHTHOUSE = { x: 2050, z: 2650 };
