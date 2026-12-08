// Golf card rules, the same as GolfCards in the app (PartyCore/GolfGame.swift). Keep the two in sync.
//
// A card is a number: rank = c % 13 + 1 (1 = ace … 13 = king), suit = floor(c / 13) % 4 (♠ ♥ ♦ ♣).
// Big rooms shuffle two or three decks together, so numbers run past 51.
// Ace = 1, 2 = −2, 3–10 = face value, jack and queen = 10, king = 0. Two of a kind in a column score zero.
// Slots 0–2 are the top row, 3–5 the bottom; column c is slots c and c + 3.

export const rank = c => c % 13 + 1;
export const suit = c => Math.floor(c / 13) % 4;
export const isRed = c => suit(c) === 1 || suit(c) === 2;
export const label = c => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' })[rank(c)] ?? String(rank(c));
export const symbol = c => ['♠', '♥', '♦', '♣'][suit(c)];
export function points(c) {
  const r = rank(c);
  return r === 2 ? -2 : r === 13 ? 0 : r >= 11 ? 10 : r;
}

/** Whether this slot's column is a pair of face-up cards. `hand` holds card numbers, or null for face down. */
export function paired(hand, slot) {
  const other = slot < 3 ? slot + 3 : slot - 3;
  return hand[slot] != null && hand[other] != null && rank(hand[slot]) === rank(hand[other]);
}

/** The score of what's face up (face-down cards are null and count for nothing). */
export function showing(hand) {
  let total = 0;
  for (let col = 0; col < 3; col++) {
    if (paired(hand, col)) continue;
    for (const s of [col, col + 3]) if (hand[s] != null) total += points(hand[s]);
  }
  return total;
}
