// Couch Crowd's own chunky lettering, for titles, numbers and big moments.
// Each letter is its own sprite, so letters can bounce, slam or wave separately.
// It has no lowercase and few symbols. Use wordart.js for questions and people's names.
// Ported from the app (App/Stage/BlockFont.swift).
import { Grid, INK, mix, sprite, layer } from './pixel.js';

const GLYPHS = {
  'A': ['111', '101', '111', '101', '101'], 'B': ['110', '101', '110', '101', '110'], 'C': ['111', '100', '100', '100', '111'], 'D': ['1110', '1001', '1001', '1001', '1110'],
  'E': ['111', '100', '110', '100', '111'], 'F': ['111', '100', '110', '100', '100'], 'G': ['1111', '1000', '1011', '1001', '1111'], 'H': ['101', '101', '111', '101', '101'],
  'I': ['1', '1', '1', '1', '1'], 'J': ['001', '001', '001', '101', '111'], 'K': ['101', '101', '110', '101', '101'], 'L': ['100', '100', '100', '100', '111'],
  'M': ['11111', '10101', '10101', '10101', '10101'], 'N': ['1001', '1101', '1011', '1001', '1001'], 'O': ['111', '101', '101', '101', '111'], 'P': ['111', '101', '111', '100', '100'],
  'Q': ['1110', '1010', '1010', '1010', '1111'], 'R': ['111', '101', '110', '101', '101'], 'S': ['111', '100', '111', '001', '111'], 'T': ['111', '010', '010', '010', '010'],
  'U': ['101', '101', '101', '101', '111'], 'V': ['101', '101', '101', '101', '010'], 'W': ['10101', '10101', '10101', '10101', '11111'], 'X': ['101', '101', '010', '101', '101'],
  'Y': ['101', '101', '111', '010', '010'], 'Z': ['1111', '0001', '0110', '1000', '1111'], '0': ['111', '101', '101', '101', '111'], '1': ['110', '010', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'], '3': ['111', '001', '111', '001', '111'], '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '001', '001', '001'], '8': ['111', '101', '111', '101', '111'], '9': ['111', '101', '111', '001', '111'],
  '!': ['1', '1', '1', '0', '1'], '?': ['111', '001', '011', '000', '010'], '.': ['0', '0', '0', '0', '1'], ',': ['00', '00', '00', '00', '11', '01'],
  '+': ['000', '010', '111', '010', '000'], '-': ['00', '00', '11', '00', '00'], "'": ['1', '1', '0', '0', '0'], ':': ['0', '1', '0', '1', '0'],
  '&': ['0110', '1000', '0101', '1010', '0111'], '/': ['001', '001', '010', '100', '100'], '—': ['000', '000', '111', '000', '000'],
};

export const LOOKS = {
  gold: { top: 0xFFF3A3, bottom: 0xFFB020, side: 0xC2452D },
  white: { top: 0xFFFFFF, bottom: 0xFFE9C7, side: 0x7A3FA0 },
  teal: { top: 0xB9FFF3, bottom: 0x16CDBF, side: 0x08667E },
  pink: { top: 0xFFB3CB, bottom: 0xFF3D81, side: 0x8F1858 },
};

const UNIT = 4, PAD = 1, DEPTH = 3, GAP = 2, SPACE = 8;
/** Letter height in art pixels, not counting the 3D side. */
export const HEIGHT = 5 * UNIT + PAD * 2;

function glyph(ch, look) {
  return sprite(`glyph-${ch}-${look}`, () => {
    const rows = GLYPHS[ch], cols = rows[0].length, tall = rows.length, style = LOOKS[look];
    const on = (c, r) => r >= 0 && r < tall && c >= 0 && c < cols && rows[r][c] === '1';
    const face = new Grid(cols * UNIT, tall * UNIT);
    for (let r = 0; r < tall; r++) for (let c = 0; c < cols; c++) {
      if (!on(c, r)) continue;
      for (let y = 0; y < UNIT; y++) for (let x = 0; x < UNIT; x++) {
        // Trim outside corners by one pixel so letters feel molded, not like plain blocks.
        const cx = x === 0 ? -1 : x === UNIT - 1 ? 1 : 0, cy = y === 0 ? -1 : y === UNIT - 1 ? 1 : 0;
        if (cx && cy && !on(c + cx, r) && !on(c, r + cy) && !on(c + cx, r + cy)) continue;
        const gy = r * UNIT + y;
        const band = Math.min(1, Math.floor(gy / 2) * 2 / (5 * UNIT - 2)); // stepped gradient, like the sunset
        face.set(c * UNIT + x, gy, gy < 2 ? mix(style.top, 0xFFFFFF, 0.5) : mix(style.top, style.bottom, band));
      }
    }
    const g = new Grid(face.w, face.h + DEPTH);
    for (let d = DEPTH; d >= 0; d--) for (let y = 0; y < face.h; y++) for (let x = 0; x < face.w; x++) {
      const c = face.get(x, y);
      if (c) g.set(x, y + d, d ? style.side : c);
    }
    return g.outlined();
  });
}

const advance = ch => GLYPHS[ch] ? GLYPHS[ch][0].length * UNIT + GAP : SPACE;
export function blockWidth(text) {
  let w = -GAP;
  for (const ch of String(text).toUpperCase()) w += advance(ch);
  return Math.max(0, w) + PAD * 2;
}

/** Draws centered on (x, y), as tall as `size`, shrinking only if it would be wider than `maxWidth`.
    `motion(i)` can return {dx, dy, scale, angle, alpha} to move letter `i`. */
export function block(ctx, text, x, y, size, look = 'gold', { maxWidth = Infinity, motion } = {}) {
  text = String(text).toUpperCase();
  const px = Math.min(size / HEIGHT, maxWidth / Math.max(1, blockWidth(text)));
  let left = x - blockWidth(text) * px / 2, i = 0;
  for (const ch of text) {
    if (GLYPHS[ch]) {
      const s = glyph(ch, look), m = motion ? motion(i) : {};
      layer(ctx, { x: left + s.width * px / 2 + (m.dx ?? 0), y: y - HEIGHT * px / 2 + s.height * px / 2 + (m.dy ?? 0), angle: m.angle ?? 0, sx: m.scale ?? 1, alpha: m.alpha ?? 1 }, c => {
        c.imageSmoothingEnabled = false;
        c.drawImage(s, -s.width * px / 2, -s.height * px / 2, s.width * px, s.height * px);
      });
    }
    left += advance(ch) * px;
    i++;
  }
}
