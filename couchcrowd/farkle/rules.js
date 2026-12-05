// Farkle scoring, the same as FarkleScore in the app (PartyCore/FarkleGame.swift). Keep the two in sync:
// farkle/test.mjs checks this file against a table the app's tests write out.
//
// 1 = 100, 5 = 50. Three of a kind = face × 100 (three 1s = 1,000). Four of a kind = 1,000, five = 2,000,
// six = 3,000. A straight (1–6), three pairs, or four of a kind with a pair = 1,500. Two triples = 2,500.

/** What these dice are worth if every one of them scores, or null if any die doesn't. */
export function value(dice) {
  const n = dice.length;
  if (!n) return null;
  const c = [0, 0, 0, 0, 0, 0, 0];
  for (const d of dice) c[d]++;
  if (n === 6) {
    if (c.slice(1).every(x => x === 1)) return 1500;
    const groups = c.slice(1).filter(x => x > 0).sort((a, b) => a - b);
    if (groups.length === 3 && groups.every(x => x === 2)) return 1500;
    if (groups.length === 2 && groups[0] === 2 && groups[1] === 4) return 1500;
    if (groups.length === 2 && groups[0] === 3 && groups[1] === 3) return 2500;
  }
  let total = 0;
  for (let f = 1; f <= 6; f++) {
    let k = c[f];
    if (k >= 3) {
      total += k === 3 ? (f === 1 ? 1000 : f * 100) : k === 4 ? 1000 : k === 5 ? 2000 : 3000;
      k = 0;
    }
    if (k > 0) {
      if (f === 1) total += 100 * k;
      else if (f === 5) total += 50 * k;
      else return null;
    }
  }
  return total;
}

/** The best-scoring set of dice (indexes), preferring fewer dice on a tie. */
export function best(dice) {
  let out = { score: 0, keep: [] };
  for (let mask = 1; mask < 1 << dice.length; mask++) {
    const idx = dice.map((_, i) => i).filter(i => mask & (1 << i));
    const v = value(idx.map(i => dice[i]));
    if (v != null && (v > out.score || (v === out.score && idx.length < out.keep.length))) out = { score: v, keep: idx };
  }
  return out;
}

export const scores = dice => best(dice).score > 0;
