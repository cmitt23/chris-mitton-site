// A tiny canvas for drawing original pixel art in code. 0 is transparent; colors are 0xRRGGBB.
// Ported from the app (App/Stage/PixelArt.swift).
export const INK = 0x1A0B33;

/** Blends toward another color. Never returns 0, which means "transparent". */
export function mix(a, b, t) {
  t = Math.min(1, Math.max(0, t));
  const ch = s => { const x = a >> s & 255, y = b >> s & 255; return Math.round(x + (y - x) * t) << s; };
  return Math.max(1, ch(16) | ch(8) | ch(0));
}
export const css = (c, alpha = 1) => alpha >= 1 ? '#' + c.toString(16).padStart(6, '0')
  : `rgba(${c >> 16 & 255},${c >> 8 & 255},${c & 255},${Math.max(0, alpha)})`;

export class Grid {
  constructor(w, h) { this.w = w; this.h = h; this.px = new Uint32Array(w * h); }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.px[y * this.w + x] : 0; }
  set(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c; }
  rect(x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c); return this; }

  /** Draws rows of art where each letter is a color. The art is the left half and gets mirrored. */
  art(rows, x, y, colors) {
    rows.forEach((row, j) => [...row].forEach((letter, i) => {
      const c = colors[letter];
      if (c === undefined) return;
      this.set(x + i, y + j, c);
      this.set(x + row.length * 2 - 1 - i, y + j, c);
    }));
    return this;
  }

  /** Light on top edges and shade on bottom edges, so flat shapes look solid. */
  shaded() {
    const o = new Grid(this.w, this.h);
    o.px.set(this.px);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = this.get(x, y);
      if (!c || c === INK) continue;
      if (!this.get(x, y + 1)) o.set(x, y, mix(c, INK, 0.28));
      else if (!this.get(x, y - 1)) o.set(x, y, mix(c, 0xFFFFFF, 0.34));
      else if (!this.get(x + 1, y)) o.set(x, y, mix(c, INK, 0.16));
    }
    return o;
  }

  outlined(color = INK) {
    const o = new Grid(this.w + 2, this.h + 2);
    for (let y = -1; y <= this.h; y++) for (let x = -1; x <= this.w; x++) {
      const c = this.get(x, y);
      if (c) o.set(x + 1, y + 1, c);
      else if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) o.set(x + 1, y + 1, color);
    }
    return o;
  }

  canvas() {
    const cv = document.createElement('canvas');
    cv.width = this.w; cv.height = this.h;
    const c = cv.getContext('2d'), img = c.createImageData(this.w, this.h);
    this.px.forEach((p, i) => { if (p) { img.data[i * 4] = p >> 16 & 255; img.data[i * 4 + 1] = p >> 8 & 255; img.data[i * 4 + 2] = p & 255; img.data[i * 4 + 3] = 255; } });
    c.putImageData(img, 0, 0);
    return cv;
  }
}

/** Drawn once, then reused for every frame. Sprites are ordinary canvases. */
const bank = new Map();
export function sprite(key, make) {
  let s = bank.get(key);
  if (!s) bank.set(key, s = make().canvas());
  return s;
}

/** Runs `draw` with its own position, turn, size and see-through level, then puts everything back. */
export function layer(ctx, { x = 0, y = 0, angle = 0, sx = 1, sy = sx, alpha = 1 }, draw) {
  if (alpha <= 0 || sx === 0 || sy === 0) return;
  ctx.save();
  if (alpha < 1) ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (angle) ctx.rotate(angle);
  if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
  draw(ctx);
  ctx.restore();
}

/** Draws a sprite standing on (x, y), `k` screen points per art pixel. */
export function stand(ctx, s, x, y, k, m = {}) {
  layer(ctx, { ...m, x, y }, c => {
    c.imageSmoothingEnabled = false;
    c.drawImage(s, -s.width * k / 2, -s.height * k, s.width * k, s.height * k);
  });
}
