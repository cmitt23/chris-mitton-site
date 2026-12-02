// Bippity's phone screens, used by couchcrowd/join/. The host (the iPhone app) decides everything:
// this page only shows your cards and sends your taps. Keep it in sync with BippityGame.swift.
//
// Cards in the host's `hands`: a number is face up, null is face down, "x" is a bipped (empty) spot.
// Spot i is column Math.floor(i / 3), row i % 3.
import { esc } from '../kit/room.js';

export const cardSrc = v => `../bippity/cards/${v == null ? 'back' : 'card' + (v < 0 ? 'm' + -v : v)}.svg`;
const COLS = 4, ROWS = 3;
const UNDO = { draw: 'draw', pickup: 'pick-up', swap: 'swap', toss: 'toss', flip: 'flip', flips: 'flips', move: 'turn' };

let pending = null;      // the tap we're waiting on, so it can't be sent twice
let lastHand = [];       // what each spot showed last time, to animate changes
let seenEvent = 0;

const up = c => typeof c === 'number';
const sum = cards => cards.filter(up).reduce((a, b) => a + b, 0);
const nameOf = (st, id) => { const p = st.players.find(x => x.id === id); return p ? (p.name || '').trim() || 'Someone' : 'Someone'; };

function waiting(st) {
  if (!pending) return false;
  const t = st.turn;
  if (Date.now() - pending.at > 2500) { pending = null; return false; }
  if (st.phase === 'opening') return pending.phase === 'opening' && (st.hands[pending.pid] || []).filter(up).length === pending.up;
  if (!t || t.id !== pending.turn || t.step !== pending.step) { pending = null; return false; }
  return true;
}

function words(st, me, mine) {
  const t = st.turn, last = st.finisher ? 'Last turn! ' : '';
  if (st.phase === 'opening') {
    const left = 2 - (st.hands[me] || []).filter(up).length;
    return left > 0 ? [`Flip ${left} card${left === 1 ? '' : 's'}`, 'Tap any face-down card'] : ['Nice!', 'Waiting for everyone else'];
  }
  if (st.phase === 'roundOver') {
    const s = st.scores?.[me];
    return s == null ? ['Round over', ''] : [`${s >= 0 ? '+' : ''}${s} this round`, st.doubled === me ? 'Doubled! Someone matched or beat you.' : 'Lowest score wins'];
  }
  if (!t) return st.next ? [st.next === me ? 'You’re up next!' : `${nameOf(st, st.next)}’s turn`, st.finisher ? 'Last turns!' : ''] : st.finisher ? ['Time to flip!', 'Watch the TV for the big reveal'] : ['', ''];
  if (!mine) return [`${nameOf(st, t.pid)}’s turn`, st.finisher ? 'Last turns! Watch the TV' : st.tv === false ? '' : 'Watch the TV'];
  switch (t.step) {
    case 'choose': return ['Your turn!', last + 'Draw a card, or take the discard'];
    case 'holding': return [`Where does your ${t.drawn} go?`, last + 'Tap a card to swap, or toss it'];
    case 'taking': return [`Where does your ${t.drawn} go?`, last + 'Tap a card to swap it in'];
    default: return ['Flip a card', last + (t.tossed != null ? 'Changed your mind? Take it back' : 'Tap a face-down card')];
  }
}

/** The main card screen: your 12 cards, the piles, and what to do next. */
export function handScreen(st, me) {
  const t = st.turn, mine = t?.pid === me, step = mine ? t.step : null;
  const cards = st.hands[me] || [], busy = waiting(st);
  const opening = st.phase === 'opening', flipped = cards.filter(up).length;
  const can = c => !busy && !st.paused && (opening ? c === null && flipped < 2
    : step === 'holding' || step === 'taking' ? c !== 'x' : step === 'flipping' ? c === null : false);
  const [title, sub] = words(st, me, mine);
  let grid = '';
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const i = col * ROWS + row, c = cards[i] === undefined ? 'x' : cards[i], before = lastHand[i];
      const anim = before !== undefined && before !== c ? (before === null && up(c) ? ' flipin' : up(c) ? ' swapin' : '') : '';
      if (c === 'x') { grid += `<div class="bcard gone${before !== undefined && before !== 'x' ? ' poof' : ''}" aria-label="Bipped"></div>`; continue; }
      const ok = can(c), dim = !ok && step && !opening, swap = ok && (step === 'holding' || step === 'taking');
      grid += `<button class="bcard${ok ? ' lit' : ''}${dim ? ' dim' : ''}${anim}" data-a="bcard" data-v="${i}" data-fly="slot${i}" ${ok ? '' : 'disabled'} aria-label="${up(c) ? c : 'Face-down card'}, column ${col + 1}${swap ? ', swap here' : ''}">
        <img src="${cardSrc(up(c) ? c : null)}" alt="" draggable="false">${swap ? '<i class="swap" aria-hidden="true">⇄</i>' : ''}</button>`;
    }
  }
  lastHand = cards.slice();
  const choose = step === 'choose' && !busy;
  const held = mine && t.drawn != null;
  const canToss = step === 'holding' && !busy && cards.some(c => c === null);
  const canTakeBack = step === 'flipping' && !busy && t.tossed != null && st.discard === t.tossed;
  return `<div class="bstatus"><div class="btitle${mine || opening ? ' gold' : ''}">${esc(title)}</div>${sub ? `<div class="bsub">${esc(sub)}</div>` : ''}</div>
    <div class="bpiles${held ? ' holding' : ''}">
      <div><button class="bcard${choose ? ' lit' : ''}${held ? ' dim' : ''}" data-a="bdraw" data-v="deck" data-fly="deck" ${choose ? '' : 'disabled'} aria-label="Draw from the deck"><img src="${cardSrc(null)}" alt="" draggable="false"></button><span>Draw</span></div>
      <div><button class="bcard${choose && st.discard != null || canTakeBack ? ' lit' : ''}${held ? ' dim' : ''}" data-a="${canTakeBack ? 'bback' : 'bdraw'}" data-v="discard" data-fly="discard" ${choose && st.discard != null || canTakeBack ? '' : 'disabled'} aria-label="${canTakeBack ? `Take back the ${st.discard}` : `Take the ${st.discard ?? ''} from the discard pile`}">${st.discard == null ? '' : `<img src="${cardSrc(st.discard)}" alt="" draggable="false">`}</button>${canTakeBack ? '<button class="fbtn back" data-a="bback">Take it back</button>' : '<span>Take</span>'}</div>
      ${held ? `<div class="held"><span class="gold">YOUR CARD</span><div class="bcard lit float" data-fly="held"><img src="${cardSrc(t.drawn)}" alt="Your card: ${t.drawn}" draggable="false"></div>${canToss ? '<button class="fbtn" data-a="btoss">↙ Toss it</button>' : '<span>Swap it in</span>'}</div>` : ''}
    </div>
    <div class="bgrid">${grid}</div>
    <div class="bfoot"><span>Shows ${sum(cards)}</span><span>Total ${st.players.find(p => p.id === me)?.score ?? 0}</span></div>`;
}

/** Sends a tap to the host. Returns false if it wasn't a Bippity tap. */
export function act(action, v, st, me, send) {
  const t = st.turn;
  if (action === 'bdraw') send({ t: 'draw', pid: me, turn: t?.id, from: v });
  else if (action === 'btoss') send({ t: 'toss', pid: me, turn: t?.id });
  else if (action === 'bback') send({ t: 'takeBack', pid: me, turn: t?.id });
  else if (action === 'bcard') {
    const slot = Number(v);
    send({ t: st.phase === 'opening' || t?.step === 'flipping' ? 'flip' : 'place', pid: me, turn: t?.id, slot });
  } else return false;
  pending = { at: Date.now(), turn: t?.id, step: t?.step, phase: st.phase, pid: me, up: (st.hands[me] || []).filter(up).length };
  return true;
}

/** New bips and turns, for a toast or a buzz on this phone. */
export function news(st, me) {
  const out = [];
  for (const e of st.events || []) {
    if (e.id <= seenEvent) continue;
    seenEvent = e.id;
    if (e.ago > 4000) continue; // old news from before we arrived
    if (e.k === 'bip') out.push({ text: e.pid === me ? (e.v < 0 ? 'You bipped the negs!' : `You bipped the ${e.v}’s!`) : (e.v < 0 ? `${nameOf(st, e.pid)} just bipped the negs!` : `${nameOf(st, e.pid)} just bipped the ${e.v}’s!`), mine: e.pid === me, party: e.pid === me });
    if (e.k === 'out') out.push({ text: e.pid === me ? 'You flipped them all! Last turns!' : `${nameOf(st, e.pid)} flipped them all! Last turns!` });
    if (e.k === 'undo') { pending = null; out.push({ text: `The host undid ${e.pid === me ? 'your' : nameOf(st, e.pid) + '’s'} last ${UNDO[e.note] ?? 'move'}` }); }
  }
  return out;
}

export function reset() { pending = null; lastHand = []; flown = null; }

// ---- Flying cards: your own moves glide between the piles, your hand and your spots ----

let flown = null; // the newest event already animated; null until the first state arrives
/** Where each card spot is right now. Call before the screen is redrawn. */
export function rects() {
  const out = {};
  for (const el of document.querySelectorAll('[data-fly]')) out[el.dataset.fly] = el.getBoundingClientRect();
  return out;
}

/** After a redraw: send a card flying for each of your new moves. */
export function fly(before, st, me) {
  const events = st.events || [], latest = events.reduce((m, e) => Math.max(m, e.id), 0);
  if (flown === null) { flown = latest; return; } // nothing replays when the page first opens
  const now = rects(), trips = [];
  for (const e of events) {
    if (e.id <= flown || e.pid !== me || e.v == null || e.ago > 1500) continue;
    if (e.k === 'draw') trips.push([e.v, before.deck, now.held]);
    if (e.k === 'take' || e.k === 'takeBack') trips.push([e.v, before.discard, now.held]);
    if (e.k === 'toss') trips.push([e.v, before.held, now.discard]);
    if (e.k === 'swap') { trips.push([e.v, before.held, now['slot' + e.slot]]); if (e.old != null) trips.push([e.old, before['slot' + e.slot], now.discard]); }
  }
  flown = Math.max(flown, latest);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const [v, from, to] of trips) {
    if (!from || !to) continue;
    const img = Object.assign(document.createElement('img'), { src: cardSrc(v), className: 'flying', alt: '' });
    Object.assign(img.style, { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px', transform: 'rotate(-6deg) scale(1.06)' });
    document.body.append(img);
    requestAnimationFrame(() => requestAnimationFrame(() => Object.assign(img.style, { left: to.left + 'px', top: to.top + 'px', width: to.width + 'px', height: to.height + 'px', transform: 'none' })));
    setTimeout(() => img.remove(), 520);
  }
}
