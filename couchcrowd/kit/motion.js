// Animation curves. Everything on the TV is drawn from the current time, so any frame can be checked.
// Ported from the app (App/Stage/Motion.swift). Times are in seconds.
export const ramp = (t, start, length) => length <= 0 ? (t >= start ? 1 : 0) : Math.min(1, Math.max(0, (t - start) / length));
export const out = k => 1 - (1 - k) ** 3;
export const inOut = k => k * k * (3 - 2 * k);
/** Overshoots, then settles. */
export const back = (k, a = 1.9) => k >= 1 ? 1 : k <= 0 ? 0 : 1 + (a + 1) * (k - 1) ** 3 + a * (k - 1) ** 2;
/** Falls and bounces. */
export function bounce(k) {
  const n = 7.5625, d = 2.75;
  if (k < 1 / d) return n * k * k;
  if (k < 2 / d) { const x = k - 1.5 / d; return n * x * x + 0.75; }
  if (k < 2.5 / d) { const x = k - 2.25 / d; return n * x * x + 0.9375; }
  const x = k - 2.625 / d;
  return Math.min(1, n * x * x + 0.984375);
}
export const lerp = (a, b, k) => a + (b - a) * k;
/** One hop: up and back down. */
export const hop = k => k <= 0 || k >= 1 ? 0 : 4 * k * (1 - k);
/** A repeatable "random" number from 0 to 1. */
export function rand(a, b = 0) {
  let x = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + 1274126177) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x = Math.imul(x ^ (x >>> 15), 1103515245);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
/** Always positive, unlike %. */
export const mod = (a, n) => ((a % n) + n) % n;
