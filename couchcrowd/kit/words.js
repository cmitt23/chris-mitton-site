// Bold outlined text for questions, names and anything else the block lettering can't spell.
// Lines are balanced and sized to fill the space, and each word can be animated on its own.
// Ported from the app (App/Stage/WordArt.swift). The app uses Avenir Next Condensed, which only
// Apple devices have, so the web uses Barlow Condensed.
import { INK, css, layer } from './pixel.js';

const FONT = '"Barlow Condensed", "Avenir Next Condensed", "Arial Narrow", sans-serif', WEIGHT = 800;
const layouts = new Map(), images = new Map();
const pen = document.createElement('canvas').getContext('2d');

/** Call before drawing. Without this, the first frames could use and remember the wrong font. */
export async function loadWords() {
  try { await Promise.race([document.fonts.load(`${WEIGHT} 100px "Barlow Condensed"`), new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
  // If the font turns up late, throw away anything drawn with the backup.
  document.fonts?.addEventListener?.('loadingdone', () => { layouts.clear(); images.clear(); });
  layouts.clear(); images.clear();
}

export function wordWidth(text, size) {
  pen.font = `${WEIGHT} 100px ${FONT}`;
  return pen.measureText(text).width * size / 100;
}

/** Word positions are centers, measured from the middle of the whole block of text. */
function layout(text, w, h, max, min, oneLine) {
  const key = `${oneLine}|${text}|${Math.round(w)}|${Math.round(h)}|${Math.round(max)}`;
  if (layouts.has(key)) return layouts.get(key);
  if (layouts.size > 300) layouts.clear();
  const words = oneLine ? [text] : text.split(/\s+/).filter(Boolean), unit = words.map(x => wordWidth(x, 1)), gap = 0.24, leading = 1.06;
  const widest = Math.max(0, ...unit);
  const wrap = limit => { // limit is in multiples of the font size
    const lines = [];
    let used = 0;
    words.forEach((_, i) => {
      if (!lines.length || used + gap + unit[i] > limit) { lines.push([i]); used = unit[i]; }
      else { lines[lines.length - 1].push(i); used += gap + unit[i]; }
    });
    return lines;
  };
  let size = max;
  while (size > min && (wrap(w / size).length * size * leading > h || widest * size > w)) size -= 2;
  if (widest * size > w && widest > 0) size = w / widest; // one very long word still has to fit
  // Narrow the lines as much as possible without adding one, so there's no lonely last word.
  let lo = widest, hi = w / size;
  const count = wrap(hi).length;
  for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (wrap(mid).length <= count) hi = mid; else lo = mid; }
  const out = { size, words: [] }, lines = wrap(hi);
  lines.forEach((line, row) => {
    let x = -(line.reduce((s, i) => s + unit[i], 0) + gap * (line.length - 1)) / 2;
    for (const i of line) { out.words.push({ text: words[i], x: (x + unit[i] / 2) * size, y: (row - (lines.length - 1) / 2) * leading * size }); x += unit[i] + gap; }
  });
  layouts.set(key, out);
  return out;
}

function image(text, size, color) {
  const key = `${text}|${Math.round(size * 4)}|${color}`;
  if (images.has(key)) return images.get(key);
  if (images.size > 400) images.clear();
  const stroke = Math.max(3, size * 0.15), drop = size * 0.07, pad = stroke + drop;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(wordWidth(text, size) + pad * 2); cv.height = Math.ceil(size * 1.25 + pad * 2);
  const c = cv.getContext('2d'), x = cv.width / 2, y = cv.height / 2 + size * 0.34;
  Object.assign(c, { font: `${WEIGHT} ${size}px ${FONT}`, textAlign: 'center', lineJoin: 'round', lineWidth: stroke, strokeStyle: css(INK), fillStyle: css(INK) });
  c.strokeText(text, x, y + drop); c.fillText(text, x, y + drop);
  c.strokeText(text, x, y);
  c.fillStyle = css(color);
  c.fillText(text, x, y);
  images.set(key, cv);
  return cv;
}

/** Draws text centered in the box. `motion(i)` moves word `i`, like it does for block letters. */
export function words(ctx, text, [x, y, w, h], { max, min = 24, color = 0xFFFFFF, oneLine = false, motion } = {}) {
  if (!text || w <= 0 || h <= 0) return;
  const l = layout(String(text), w, h, max, Math.min(min, max), oneLine);
  l.words.forEach((word, i) => {
    const m = motion ? motion(i) : {};
    if ((m.scale ?? 1) <= 0) return;
    const s = image(word.text, l.size, color);
    layer(ctx, { x: x + w / 2 + word.x + (m.dx ?? 0), y: y + h / 2 + word.y + (m.dy ?? 0), angle: m.angle ?? 0, sx: m.scale ?? 1, alpha: m.alpha ?? 1 }, c => {
      c.imageSmoothingEnabled = true;
      c.drawImage(s, -s.width / 2, -s.height / 2);
    });
  });
}
