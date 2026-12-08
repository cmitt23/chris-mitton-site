// Golf's phone screens, used by couchcrowd/join/. The host (the iPhone app) decides everything:
// this page shows your six cards, the deck and the discard pile, and sends taps. Keep it in sync with GolfGame.swift.
//
// The host's state has `phase` ("peek": everyone flips two, "playing", "tally": the hole's scores), `hole`/`holes`,
// `current` (whose turn), `step` ("draw", "place", "flip" or "done"), `hands` (six card numbers each, null if face down),
// `top` (the discard pile's top card), `deck` (cards left), `drawn` (the card being held) and `fromDiscard`, and `card`
// (everyone's score on each hole). Moves carry `move`, so a tap meant for an earlier moment is ignored.
import { esc } from '../kit/room.js';
import { label, symbol, isRed, points, paired, showing } from './rules.js';

let pending = null;   // {move, at}: a move we sent that the host hasn't answered yet
let peeked = {};      // slots tapped in the flip-two phase, until the host shows them
let seenEvent = null;

const nameOf = (st, id) => { const p = st.players.find(x => x.id === id); return p ? (p.name || '').trim() || 'Someone' : 'Someone'; };
const strokes = n => n < 0 ? '−' + -n : String(n);
const myTurn = (st, me) => st.phase === 'playing' && st.current === me;
function busy(st) {
  if (!pending) return false;
  if (Date.now() - pending.at > 2500 || st.move !== pending.move) { pending = null; return false; }
  return true;
}

/** One card: its face, or the back if `c` is null. */
export function card(c, cls = '') {
  if (c == null) return `<span class="gcard back ${cls}"><i></i></span>`;
  const pts = points(c);
  return `<span class="gcard ${isRed(c) ? 'red' : ''} ${cls}"><b>${label(c)}</b><em>${symbol(c)}</em><small class="${pts < 0 ? 'neg' : pts === 0 ? 'zero' : ''}">${strokes(pts)}</small></span>`;
}
const say = c => c == null ? 'face-down card' : `${label(c)} of ${['spades', 'hearts', 'diamonds', 'clubs'][Math.floor(c / 13) % 4]}`;

// ---- Screens ----

export function playScreen(st, me) {
  const hand = st.hands?.[me];
  const turn = myTurn(st, me), who = st.current ? nameOf(st, st.current) : '';
  const total = st.players.find(x => x.id === me)?.score ?? 0;
  if (st.phase === 'peek') for (const s of Object.keys(peeked)) if (hand?.[s] != null || Date.now() - peeked[s] > 3000) delete peeked[s];
  const title = st.phase === 'peek' ? 'Flip two cards' : st.phase === 'tally' ? `Hole ${st.hole} done!` : turn ? 'Your turn' : esc(who) + '’s turn';
  const holeScore = st.phase === 'tally' ? st.card?.[me]?.[st.hole - 1] : null;
  const head = `<div class="ghead">
      <div><b>${title}</b><span>Hole ${st.hole} of ${st.holes}</span></div>
      ${hand ? `<div class="gme"><small>${holeScore != null ? 'This hole' : 'Showing'}</small><b>${strokes(holeScore ?? showing(hand))}</b><small>Total ${strokes(total)}</small></div>` : ''}
    </div>`;
  if (!hand) return `${head}<div class="say">You’ll be dealt in next hole!</div>`;

  let piles = '';
  if (st.phase === 'playing') {
    const drawing = turn && st.step === 'draw' && !busy(st);
    const tossable = turn && st.step === 'place' && !st.fromDiscard && !busy(st);
    piles = `<div class="gpiles">
      <button class="gpile" data-a="gdeck" ${drawing ? '' : 'disabled'} aria-label="Deck, ${st.deck} cards">${card(null, drawing ? 'glow' : '')}<span>Deck</span></button>
      <button class="gpile" data-a="gpile" ${(drawing && st.top != null) || tossable ? '' : 'disabled'} aria-label="${tossable ? 'Toss it onto the discard pile' : 'Discard pile: ' + (st.top == null ? 'empty' : say(st.top))}">${st.top == null ? '<span class="gcard empty"></span>' : card(st.top, drawing || tossable ? 'glow' : '')}<span>Discard</span></button>
      <span class="garrow" aria-hidden="true">→</span>
      <div class="gpile held ${st.drawn == null ? 'none' : ''}">${st.drawn == null ? '<span class="gcard empty"></span>' : card(st.drawn, turn ? 'glow float' : 'float')}<span>${st.drawn == null ? 'Holding' : turn ? 'You hold' : 'They hold'}</span></div>
    </div>`;
  }

  const flips = Object.keys(peeked).length + hand.filter(c => c != null).length;
  const grid = `<div class="ghand">${hand.map((c, s) => {
    const shown = c ?? null;
    const can = st.phase === 'peek' ? c == null && !peeked[s] && flips < 2
      : turn && !busy(st) && (st.step === 'place' || (st.step === 'flip' && c == null));
    const cls = (can ? 'glow ' : '') + (paired(hand, s) ? 'pair ' : '') + (peeked[s] ? 'turning' : '');
    return can ? `<button class="gslot" data-a="gslot" data-v="${s}" aria-label="${say(shown)}">${card(shown, cls)}</button>`
      : `<span class="gslot">${card(shown, cls)}</span>`;
  }).join('')}</div>`;

  let hint = '', buttons = '';
  if (st.phase === 'peek') hint = flips < 2 ? 'Tap any two of your cards to turn them over.' : 'Waiting for everyone to flip…';
  else if (st.phase === 'tally') hint = 'Watch the TV for the scorecard!';
  else if (!turn) hint = 'Lowest score wins. Two of a kind in a column score zero.';
  else if (st.step === 'draw') hint = 'Take the deck’s top card, or the discard.';
  else if (st.step === 'place') hint = st.fromDiscard ? 'Tap one of your cards to swap it in.' : 'Tap one of your cards to swap, or toss it.';
  else if (st.step === 'flip') hint = 'Now flip one of your face-down cards.';
  if (turn && st.step === 'place' && !st.fromDiscard) buttons = `<button class="btn fairway" data-a="gtoss" ${busy(st) ? 'disabled' : ''}>Toss it</button>`;
  const out = st.wentOut && st.phase === 'playing' ? `<p class="gout">${st.wentOut === me ? 'You’re out!' : esc(nameOf(st, st.wentOut)) + ' is out!'} Last turns.</p>` : '';
  return `${head}${out}${piles}${grid}<p class="ghint">${hint}</p>${buttons}`;
}

/** Lowest total wins in golf. */
export function placeScreen(st, p, title, char, say) {
  const rank = 1 + st.players.filter(x => x.score < p.score).length, champ = rank === 1;
  return `${title(champ ? 'CHAMPION!' : rank + (['', 'ST', 'ND', 'RD'][rank] ?? 'TH'), champ ? 'gold' : 'white', champ ? 'pop' : 'place pop')}
    ${char(p.av, champ ? 'cheer' : 'idle')}${say(`${strokes(p.score)} stroke${Math.abs(p.score) === 1 ? '' : 's'}`)}`;
}

// ---- Moves ----

export function act(action, v, st, me, send) {
  if (action === 'gslot' && st.phase === 'peek') {
    const s = Number(v), hand = st.hands?.[me];
    if (!hand || hand[s] != null || peeked[s] || Object.keys(peeked).length + hand.filter(c => c != null).length >= 2) return false;
    peeked[s] = Date.now();
    send({ t: 'peek', pid: me, slot: s });
    return true;
  }
  if (!myTurn(st, me) || busy(st)) return false;
  const go = m => { pending = { move: st.move, at: Date.now() }; send({ ...m, pid: me, move: st.move }); return true; };
  if (action === 'gdeck' && st.step === 'draw') return go({ t: 'draw', from: 'deck' });
  if (action === 'gpile' && st.step === 'draw' && st.top != null) return go({ t: 'draw', from: 'discard' });
  if ((action === 'gpile' || action === 'gtoss') && st.step === 'place' && !st.fromDiscard) return go({ t: 'toss' });
  if (action === 'gslot') {
    const s = Number(v);
    if (st.step === 'place') return go({ t: 'swap', slot: s });
    if (st.step === 'flip' && st.hands[me][s] == null) return go({ t: 'flip', slot: s });
  }
  return false;
}

// ---- What just happened ----

/** Moments worth a toast on this phone. `{text, good, party}` each. */
export function news(st, me) {
  const events = st.events || [];
  const top = events.reduce((m, e) => Math.max(m, e.id), 0);
  if (seenEvent == null || top < seenEvent) { seenEvent = top; return []; }
  const out = [];
  for (const e of events) {
    if (e.id <= seenEvent || e.ago > 5000) continue;
    const name = e.pid ? (e.pid === me ? 'You' : nameOf(st, e.pid)) : '';
    if (e.k === 'turn' && e.pid === me) out.push({ text: 'Your turn! Take a card.', good: true });
    if (e.k === 'pair' && e.pid === me) out.push({ text: 'A pair! That column scores zero.', party: true });
    if (e.k === 'out') out.push({ text: e.pid === me ? 'All your cards are up! Everyone else gets one last turn.' : `${name} is out! You get one last turn.` });
    if (e.k === 'hole' && st.card?.[me]) { const s = st.card[me][e.n - 1]; if (s != null) out.push({ text: `Hole ${e.n}: you scored ${strokes(s)}.`, good: s <= 5 }); }
    if (e.k === 'shuffle') out.push({ text: 'Out of cards! The pile was shuffled into a new deck.' });
    if (e.k === 'undo') out.push({ text: `The host undid ${e.pid === me ? 'your' : name + '’s'} ${e.note || 'move'}.` });
  }
  seenEvent = top;
  return out;
}

export function reset() { pending = null; peeked = {}; seenEvent = null; }
