// Things every game can use: the couch, TVs, coins, cushions, crowns and the mascot.
// Ported from the app (App/Stage/Props.swift).
import { Grid, INK, mix, sprite } from './pixel.js';
import { animal } from './cast.js';

export const SEAT = 26, ARM = 12;
/** Art pixels from the bottom of the couch up to where players sit. */
export const SIT = 10;
export const couchWidth = seats => seats * SEAT + ARM * 2 + 2;

export const couch = seats => sprite(`couch-${seats}`, () => {
  const main = 0x16C4BB, hi = 0x8DF7EA, lo = 0x0A8C98, deep = 0x076679, w = seats * SEAT + ARM * 2;
  const g = new Grid(w, 30);
  g.rect(ARM - 3, 1, w - ARM * 2 + 6, 20, main);
  for (let i = 0; i < seats; i++) { // back cushions with a button in the middle
    const x = ARM + i * SEAT;
    g.rect(x, 0, SEAT - 1, 19, main).rect(x, 0, SEAT - 1, 2, hi).rect(x, 2, 1, 16, mix(hi, main, 0.5));
    g.rect(x + SEAT - 3, 2, 2, 17, lo).rect(x + SEAT - 1, 1, 1, 19, INK).rect(x + SEAT / 2 - 1, 8, 2, 2, lo);
  }
  for (let i = 0; i < seats; i++) { // seat cushions
    const x = ARM + i * SEAT;
    g.rect(x, 18, SEAT, 9, INK).rect(x, 19, SEAT - 1, 7, main).rect(x, 19, SEAT - 1, 2, hi).rect(x, 24, SEAT - 1, 2, lo);
  }
  g.rect(2, 26, w - 4, 2, deep).rect(2, 25, w - 4, 1, INK);
  for (const x of [0, w - ARM]) { // rounded arms
    g.rect(x, 9, ARM, 19, INK).rect(x + 1, 8, ARM - 2, 19, main).rect(x + 1, 10, ARM - 2, 17, main);
    g.rect(x + 2, 8, ARM - 4, 2, hi).rect(x + 1, 10, 2, 8, hi).rect(x + ARM - 4, 11, 3, 16, lo);
  }
  for (const x of [4, w - 9]) g.rect(x, 28, 5, 2, 0x8A4B2A);
  return g.outlined();
});

/** A 42x38 retro TV that's 'off', 'on', 'win' or 'dead'. Its screen starts at (5, 11). */
export const SCREEN = { x: 5, y: 11, w: 30, h: 19 };
export const tv = state => sprite(`tv-${state}`, () => {
  const g = new Grid(40, 36), dead = state === 'dead';
  const shell = dead ? 0x8C7F8F : state === 'win' ? 0xFFE08A : 0xF6E7C8;
  const pole = dead ? 0x8C7F8F : 0xFFF4D6, ball = dead ? 0x5E5068 : state === 'off' ? 0xC8A34A : 0xFFD23F;
  for (let i = 0; i < 5; i++) g.rect(16 - i, 6 - i, 2, 1, pole).rect(22 + i, 6 - i, 2, 1, pole);
  g.rect(10, 0, 3, 3, ball).rect(27, 0, 3, 3, ball).rect(1, 7, 38, 26, shell).rect(0, 8, 40, 24, shell);
  g.rect(2, 7, 36, 1, mix(shell, 0xFFFFFF, 0.7)).rect(1, 31, 38, 2, mix(shell, INK, 0.3)).rect(38, 9, 2, 22, mix(shell, INK, 0.15));
  g.rect(3, 9, 32, 21, INK);
  const glass = { off: 0x1D1740, on: 0x0C5675, win: 0xD4451F, dead: 0x100820 }[state];
  g.rect(4, 10, 30, 19, glass);
  if (!dead) {
    for (let y = 11; y < 29; y += 2) g.rect(4, y, 30, 1, mix(glass, 0xFFFFFF, state === 'off' ? 0.04 : 0.1));
    g.rect(5, 11, 4, 1, mix(glass, 0xFFFFFF, 0.5)).rect(5, 12, 1, 2, mix(glass, 0xFFFFFF, 0.5));
  } else { // cracked glass
    for (const [x, y] of [[18, 13], [19, 14], [19, 15], [20, 16], [21, 16], [22, 17], [18, 17], [17, 18], [16, 19], [20, 18], [20, 19], [21, 20]]) g.set(x, y, 0x8C7FA8);
  }
  g.rect(36, 12, 2, 2, dead ? 0x5E5068 : 0xFF3D81).rect(36, 16, 2, 2, dead ? 0x5E5068 : 0xFF9F1C);
  for (const y of [21, 23, 25]) g.rect(36, y, 2, 1, mix(shell, INK, 0.45));
  return g.rect(6, 33, 5, 3, 0x8A4B2A).rect(29, 33, 5, 3, 0x8A4B2A).outlined();
});

/** The TV from the app icon: 'smile', 'blink', 'wow' or 'sleep'. */
export const mascot = mood => sprite(`mascot-${mood}`, () => {
  const g = new Grid(22, 24), c = 0x8DFFF0;
  for (let i = 0; i < 4; i++) g.rect(8 - i, 5 - i, 2, 1, 0xFFF4D6).rect(12 + i, 5 - i, 2, 1, 0xFFF4D6);
  g.rect(3, 0, 3, 2, 0xFFD23F).rect(16, 0, 3, 2, 0xFFD23F).rect(1, 6, 20, 16, 0xF6EAD0).rect(0, 7, 22, 14, 0xF6EAD0);
  g.rect(2, 6, 18, 1, 0xFFFFFF).rect(1, 21, 20, 1, 0xC7B184).rect(21, 8, 1, 12, 0xDCCBA0);
  g.rect(3, 8, 16, 10, INK).rect(2, 9, 18, 8, INK).rect(3, 9, 16, 8, 0x0A3F5C);
  for (let y = 10; y < 17; y += 2) g.rect(3, y, 16, 1, 0x0F5672);
  if (mood === 'smile' || mood === 'blink') {
    for (const x of [6, 13]) mood === 'smile' ? g.rect(x, 10, 3, 3, c) : g.rect(x, 12, 3, 1, c);
    g.set(7, 14, c); g.rect(8, 15, 6, 1, c); g.set(14, 14, c);
  } else if (mood === 'wow') {
    for (const x of [6, 13]) { g.rect(x, 10, 3, 3, c); g.set(x + 1, 11, 0x0A3F5C); }
    g.rect(10, 14, 2, 3, c);
  } else {
    for (const x of [5, 13]) { g.set(x, 12, c); g.rect(x + 1, 13, 2, 1, c); g.set(x + 3, 12, c); }
    g.rect(10, 15, 2, 1, c);
  }
  g.rect(14, 19, 2, 1, 0xFF3D81).rect(17, 19, 2, 1, 0xFF9F1C);
  for (const x of [4, 6, 8]) g.set(x, 19, 0xA08A5C);
  return g.rect(4, 22, 3, 2, 0x8A4B2A).rect(15, 22, 3, 2, 0x8A4B2A).outlined();
});

/** A coin in the player's color with their face on it. */
export const token = av => sprite(`token-${av}`, () => {
  const a = animal(av), g = new Grid(22, 22), from = (x, y) => Math.hypot(x - 10.5, y - 10.5);
  for (let y = 0; y < 22; y++) for (let x = 0; x < 22; x++) {
    const d = from(x, y);
    if (d <= 10.9) g.set(x, y, d > 8.8 ? 0xFFD23F : mix(a.main, INK, 0.35));
  }
  g.art(a.rows, 3, 4, a.colors);
  for (const x of [6, 13]) g.rect(x, 4 + a.eyeRow, 3, 3, 0xFFFFFF).rect(x === 6 ? 7 : 13, 5 + a.eyeRow, 2, 2, INK);
  for (let y = 0; y < 22; y++) for (let x = 0; x < 22; x++) if (from(x, y) > 10.9) g.set(x, y, 0);
  return g.outlined();
});

export const cushion = av => sprite(`cushion-${av}`, () => {
  const c = animal(av).main, g = new Grid(24, 7);
  g.rect(1, 0, 22, 7, c).rect(0, 1, 24, 5, c).rect(2, 0, 20, 1, mix(c, 0xFFFFFF, 0.55));
  g.rect(1, 5, 22, 2, mix(c, INK, 0.32)).rect(0, 5, 24, 1, mix(c, INK, 0.2)).rect(11, 2, 2, 2, mix(c, INK, 0.4));
  return g.outlined();
});

export const crown = () => sprite('crown', () => new Grid(14, 10)
  .art(['y......', 'yy....y', 'yyy..yy', 'yyyyyyy', 'yyyyyyy', 'yyyyyyy', 'ooooooo', 'rooboor'], 0, 1, { y: 0xFFD93B, o: 0xF59E0B, r: 0xFF3D81, b: 0x38E1D3 })
  .shaded().outlined());

export const cloud = kind => sprite(`cloud-${kind % 2}`, () => {
  const g = new Grid(40, 10);
  for (const p of kind % 2 ? [[2, 6, 34, 3], [8, 4, 18, 3], [12, 2, 8, 3]] : [[4, 5, 32, 4], [10, 2, 12, 4], [20, 3, 12, 3]]) g.rect(...p, 0xFFFFFF);
  return g;
});
