// The world behind Couch Crowd: sunset, hills, light beams, confetti and the striped scene change.
// Positions use a 1920x1080 stage. Ported from the app (App/Stage/Scenery.swift).
import * as E from './motion.js';
import { INK, mix, css, layer } from './pixel.js';
import { cloud } from './props.js';

export const W = 1920, H = 1080, FLOOR = 940;
const DAY = [0x24105E, 0x3A1679, 0x5A1F92, 0x8A289C, 0xBB2F93, 0xE23F80, 0xFB5B68, 0xFF8148, 0xFFAD3D, 0xFFD45C];
const NIGHT = [0x0B0630, 0x100940, 0x170E52, 0x1F1465, 0x291B78, 0x34228A, 0x432A9A, 0x5733A6, 0x6E3CAD, 0x8846AE];
export const PARTY = [0xFFD23F, 0xFF3D81, 0x38E1D3, 0xFF7A2F, 0xB07CFF, 0xFFFFFF];

const box = (ctx, x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };

/** `dusk` runs from 0 (sunset) to 1 (night). `sun` is [x, y] for the middle of the sun, or null. */
export function sky(ctx, t, dusk, sun, radius = 230) {
  const h = FLOOR / DAY.length;
  DAY.forEach((c, i) => box(ctx, 0, i * h, W, h + 1, css(mix(c, NIGHT[i], dusk))));
  for (let i = 0; i < 46; i++) { // stars come out as the sun goes down
    const x = Math.round(E.rand(i, 1) * W / 6) * 6, y = Math.round(E.rand(i, 2) * 560 / 6) * 6, s = i % 5 ? 6 : 9;
    const glow = (i < 14 ? 0.7 : dusk) * (0.55 + 0.45 * Math.sin(t * (0.8 + E.rand(i, 3) * 2) + i));
    if (glow > 0.05) box(ctx, x, y, s, s, css(0xFFFFFF, Math.min(glow, 0.99)));
  }
  if (sun) drawSun(ctx, t, sun[0], sun[1], radius);
  for (let i = 0; i < 6; i++) {
    const s = cloud(i), k = i % 3 ? 6 : 9, span = W + s.width * k * 2;
    const x = E.mod(E.rand(i, 7) * span + t * (7 + i % 3 * 6), span) - s.width * k;
    layer(ctx, { x, y: 250 + i * 92, alpha: 0.10 + 0.05 * (i % 3) }, c => {
      c.imageSmoothingEnabled = false;
      c.drawImage(s, 0, 0, s.width * k, s.height * k);
    });
  }
  hills(ctx, 830, 70, 24, 3, css(mix(0xA22F86, 0x2A1A70, dusk)));
  hills(ctx, 880, 64, 18, 9, css(mix(0x5F1F78, 0x1A1055, dusk)));
  let y = FLOOR;
  [[20, 0x7B2F63], [30, 0x6C2860], [40, 0x5C215B], [50, 0x4C1B54]].forEach(([tall, wood]) => { // floorboards get wider toward the viewer
    const c = mix(wood, 0x1B1050, dusk * 0.7);
    box(ctx, 0, y, W, tall + 1, css(c));
    box(ctx, 0, y, W, 4, css(mix(c, 0xFFFFFF, 0.16)));
    y += tall;
  });
}

function drawSun(ctx, t, cx, cy, radius) {
  const colors = [0xFFF7A8, 0xFFE566, 0xFFC93D, 0xFFA236, 0xFF7846, 0xFF4F72], px = 10, rows = Math.floor(radius * 2 / px);
  for (let r = 0; r < rows; r++) {
    const y = (r + 0.5) * px - radius, half = Math.round(Math.sqrt(Math.max(0, radius * radius - y * y)) / px) * px, f = r / rows;
    // Gaps slide slowly down the lower half of the sun and get wider.
    if (f > 0.5 && E.mod(f * 9 - t * 0.22, 1) < (f - 0.5) * 0.95) continue;
    box(ctx, cx - half, cy + y - px / 2, half * 2, px + 0.5, css(colors[Math.min(5, Math.floor(f * 6))]));
  }
}

function hills(ctx, base, height, step, seed, color) {
  ctx.beginPath();
  ctx.moveTo(0, FLOOR);
  for (let x = 0; x < W; x += step) {
    const w = x / W, up = Math.sin(w * 7 + seed) * 0.5 + Math.sin(w * 17 + seed * 2) * 0.28 + Math.sin(w * 31) * 0.14;
    const y = Math.round((base - up * height) / 12) * 12;
    ctx.lineTo(x, y); ctx.lineTo(x + step, y);
  }
  ctx.lineTo(W, FLOOR);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function dim(ctx, amount) { if (amount > 0) box(ctx, -100, -100, W + 200, H + 200, css(INK, Math.min(amount, 0.99))); }

/** Slowly spinning light beams behind a winner. */
export function rays(ctx, x, y, radius, t, color, opacity, count = 14) {
  if (opacity <= 0) return;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const a = i / count * 2 * Math.PI + t * 0.35, w = Math.PI / count * 0.95;
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
    ctx.lineTo(x + Math.cos(a + w) * radius, y + Math.sin(a + w) * radius);
    ctx.closePath();
  }
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, css(color, Math.min(opacity, 0.99)));
  g.addColorStop(1, css(color, 0));
  ctx.fillStyle = g;
  ctx.fill();
}

/** Confetti cannons from both bottom corners, or a gentle fall with `rain`. */
export function confetti(ctx, t, count = 150, rain = false) {
  if (t <= 0) return;
  for (let i = 0; i < count; i++) {
    const r1 = E.rand(i, 11), r2 = E.rand(i, 12), r3 = E.rand(i, 13);
    let x, y;
    if (rain) {
      const loop = 5 + r3 * 4, age = E.mod(t + r2 * loop, loop);
      if (t < age) continue; // this piece hasn't started falling yet
      x = r1 * W + Math.sin(t * 2 + r3 * 9) * 40; y = -40 + age / loop * 1200;
    } else {
      const side = i % 2 ? -1 : 1, age = t - r3 * 0.25;
      if (age < 0) continue;
      const drag = 1 - Math.exp(-age * 1.9);
      x = (side > 0 ? -20 : 1940) + side * (250 + r1 * 1300) * drag + Math.sin(age * 3 + r2 * 9) * 30 * drag;
      y = 1060 - (500 + r2 * 900) * drag + 95 * age * age;
    }
    if (y > 1110) continue;
    const s = 12 + r2 * 14, spin = Math.abs(Math.cos(t * (3 + r1 * 5) + r3 * 6));
    box(ctx, x - s / 2, y - s * spin / 2, s, Math.max(4, s * spin), css(PARTY[i % PARTY.length]));
  }
}

/** A short burst of square sparks. */
export function sparks(ctx, x, y, t, colors, { count = 16, reach = 170, seed = 0 } = {}) {
  if (t <= 0 || t >= 0.9) return;
  for (let i = 0; i < count; i++) {
    const a = i / count * 2 * Math.PI + E.rand(i, seed) * 0.5;
    const d = reach * (0.5 + E.rand(i, seed + 5) * 0.5) * E.out(t / 0.9), s = 20 * (1 - t / 0.9);
    box(ctx, x + Math.cos(a) * d - s / 2, y + Math.sin(a) * d + 130 * t * t - s / 2, s, s, css(colors[i % colors.length]));
  }
}

/** Sunset stripes sweep across between scenes. The screen is fully covered from 0.42 to 0.5 seconds. */
export const WIPE_COVER = 0.46, WIPE_LENGTH = 1.05;
export function wipe(ctx, t) {
  if (!(t >= 0 && t < WIPE_LENGTH)) return;
  const colors = [0x3A1679, 0x8A289C, 0xE23F80, 0xFF8148, 0xFFD45C, 0x16C4BB], h = H / colors.length, w = W + 300;
  colors.forEach((c, i) => {
    const delay = i * 0.035, enter = E.out(E.ramp(t, delay, 0.24)), leave = E.ramp(t, 0.5 + delay, 0.36) ** 2;
    const x = -150 + (i % 2 ? -1 : 1) * (-w * (1 - enter) + w * leave), y = i * h;
    box(ctx, x, y, w, h + 1, css(c));
    box(ctx, x, y, w, 10, css(mix(c, 0xFFFFFF, 0.3)));
    box(ctx, x, y + h - 10, w, 11, css(mix(c, INK, 0.25)));
  });
}
