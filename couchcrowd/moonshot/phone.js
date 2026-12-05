// Moonshot phone screens, used by couchcrowd/join/. The host (the iPhone app) decides everything:
// this page shows your hand, sends your secret bid and the card you play. Keep it in sync with MoonshotGame.swift.
//
// Cards are numbers 0–69:
//   0–13 Red 1–14 · 14–27 Blue 1–14 · 28–41 Gold 1–14 · 42–55 Comet 1–14 (trump)
//   56–60 Escape Pods · 61–65 Captains · 66 Ace Pilot · 67 the Admiral · 68–69 Stowaways
// The host's state has `seats`, `round`, `rounds`, `trickNo`, `turn`, `leader`, `bidIn` (who has bid), `bids` (only after the
// launch), `won`, `cards` (how many each player holds), `trick` ([{pid, c, mode}]), `lead` (suit to follow, 0–3) and,
// at the right moments, `taken` ({winner, bonus, note}) and `report` ({pid: {bid, won, base, bonus, total}}).
// Your hand arrives in a private message, {t:"secret", to, code, data:{round, hand, bid?}}.
import { esc } from '../kit/room.js';

export const SUITS = ['Red', 'Blue', 'Gold', 'Comet'];
export const CAPTAINS = ['Vega', 'Orion', 'Nova', 'Lyra', 'Juno'];
export const STOWAWAYS = ['Pip', 'Dot'];
const FACES = { captain: ['👩🏻‍✈️', '👨🏾‍✈️', '👩🏼‍✈️', '👩🏿‍✈️', '🧑🏽‍✈️'], admiral: '👴🏼', ace: '🧑🏽‍🚀', stowaway: ['👧🏼', '👦🏾'] };

/** Same as MoonCard in Swift. */
export function card(c) {
  if (c < 56) return { kind: 'number', suit: Math.floor(c / 14), rank: c % 14 + 1, name: `${SUITS[Math.floor(c / 14)]} ${c % 14 + 1}` };
  if (c < 61) return { kind: 'pod', name: 'Escape Pod' };
  if (c < 66) return { kind: 'captain', name: 'Captain ' + CAPTAINS[c - 61] };
  if (c === 66) return { kind: 'ace', name: 'Ace Pilot' };
  if (c === 67) return { kind: 'admiral', name: 'The Admiral' };
  return { kind: 'stowaway', name: 'Stowaway ' + STOWAWAYS[c - 68] };
}

/** Same as MoonshotGame.canPlay: crew and pods always; a number must follow the lead suit if you have it. */
export function canPlay(c, hand, lead) {
  if (!hand.includes(c)) return false;
  const k = card(c);
  if (k.kind !== 'number' || lead == null || k.suit === lead) return true;
  return !hand.some(h => h < 56 && Math.floor(h / 14) === lead);
}

let secret = null;     // {code, round, hand, bid}
let pending = null;    // {what, key, at}: a move we're waiting on
let draft = { bid: null, round: -1, card: null, trick: '' };
let seenEvent = null;

const nameOf = (st, id) => { const p = st.players.find(x => x.id === id); return p ? (p.name || '').trim() || 'Someone' : 'Someone'; };

/** Your private hand. Returns true when the message was for this game. */
export function message(m, me, code) {
  if (m.t === 'secret' && m.to === me && m.code === code && Array.isArray(m.data?.hand)) {
    if (!secret || secret.code !== code || m.data.round >= secret.round) secret = { code, round: m.data.round, hand: m.data.hand, bid: m.data.bid ?? null };
    return true;
  }
  return false;
}
const myHand = (st, code) => secret && secret.code === code && secret.round === st.round ? secret.hand : null;
const myBid = (st, me, code) => st.bids?.[me] ?? (secret && secret.code === code && secret.round === st.round ? secret.bid : null);
const trickKey = st => `${st.round}-${st.trickNo}-${(st.trick || []).length}`;

function busy(st) {
  if (!pending) return false;
  if (Date.now() - pending.at > 2500 || pending.key !== `${st.phase}-${trickKey(st)}`) { pending = null; return false; }
  return true;
}

// ---- Cards ----

export function cardHtml(c, { mode = null, cls = '', action = null, off = false, picked = false } = {}) {
  const k = card(c);
  let face;
  if (k.kind === 'number') {
    face = `<span class="mc-corner">${k.rank}</span><span class="mc-icon">${k.suit === 3 ? '☄' : '★'}</span><b>${k.rank}</b><small>${SUITS[k.suit]}</small>`;
  } else if (k.kind === 'pod') {
    face = `<span class="mc-role">Escape</span><span class="mc-who">🪂</span><small>Pod</small>`;
  } else {
    const who = k.kind === 'captain' ? FACES.captain[c - 61] : k.kind === 'stowaway' ? FACES.stowaway[c - 68] : FACES[k.kind];
    const role = { captain: 'Captain', admiral: 'Admiral', ace: 'Ace Pilot', stowaway: 'Stowaway' }[k.kind];
    const tag = k.kind === 'captain' ? CAPTAINS[c - 61] : k.kind === 'stowaway' ? STOWAWAYS[c - 68]
      : k.kind === 'ace' ? (mode === 'pod' ? 'as a pod' : mode === 'captain' ? 'as captain' : 'captain or pod') : 'beats captains';
    face = `<span class="mc-role">${role}</span><span class="mc-who${k.kind === 'stowaway' ? ' crate' : ''}">${who}</span><small>${tag}</small>`;
  }
  const kindCls = k.kind === 'number' ? 's' + k.suit : k.kind;
  const attrs = action ? `data-a="${action}" data-v="${c}" aria-pressed="${picked}"` : '';
  const tag = action ? 'button' : 'div';
  return `<${tag} class="mc ${kindCls} ${cls}${off ? ' off' : ''}${picked ? ' on' : ''}" ${attrs} ${off && action ? 'disabled' : ''} aria-label="${esc(k.name)}">${face}</${tag}>`;
}

// ---- Screens ----

export function playScreen(st, me, code) {
  const hand = myHand(st, code), bid = myBid(st, me, code), won = st.won?.[me] ?? 0;
  const seated = st.seats.includes(me);
  const head = `<div class="fhead">
      <div><b>Round ${st.round} of ${st.rounds}</b><span class="stake">${['play', 'trick'].includes(st.phase) ? `Trick ${st.trickNo} of ${st.round}` : `${st.round} card${st.round === 1 ? '' : 's'} each`}</span></div>
      ${seated && bid != null && st.bids ? `<div class="fme"><small>Bid ${bid}</small><b>Won ${won}</b></div>` : ''}
    </div>`;
  if (!seated) return `${head}<div class="fwait"><span class="mshot">🚀</span><p>You’re in next game. Watch the TV!</p></div>`;
  const cards = (action, ok) => hand
    ? `<div class="mhand">${hand.map(c => cardHtml(c, { action, off: action && !ok(c), picked: action && draft.card === c })).join('')}</div>`
    : `<div class="say small">Getting your cards…</div>`;

  if (st.phase === 'bidding') {
    if (draft.round !== st.round) { draft.round = st.round; draft.bid = null; }
    const locked = bid != null, shown = locked ? bid : draft.bid, wait = busy(st);
    const nums = Array.from({ length: st.round + 1 }, (_, n) =>
      `<button class="btn ${shown === n ? '' : 'cream'} small mnum" data-a="mbid" data-v="${n}" aria-pressed="${shown === n}">${n}</button>`).join('');
    return `${head}${cards(null)}
      <div class="say small">${locked ? `Locked in: ${bid}. Tap another number to change it.` : 'How many tricks will you win?'}</div>
      <div class="mnums">${nums}</div>
      ${locked ? `<div class="say small gold">Waiting for ${st.seats.length - (st.bidIn || []).length} more…</div>`
        : `<button class="btn space" data-a="mlock" ${shown == null || wait ? 'disabled' : ''}>${shown == null ? 'Pick a number' : 'Lock in ' + shown}</button>`}`;
  }
  if (st.phase === 'launch') return `${head}<div class="fwait"><span class="mshot">🚀</span><cc-block text="3… 2… 1…" look="white"></cc-block><p>Watch the TV!</p></div>`;
  if (st.phase === 'score') {
    const line = st.report?.[me];
    if (!line) return `${head}<div class="say">Mission report on the TV!</div>`;
    return `${head}<cc-block text="${line.bid === line.won ? 'NAILED IT!' : 'OFF COURSE!'}" look="${line.bid === line.won ? 'gold' : 'pink'}"></cc-block>
      <div class="say">Bid ${line.bid} · won ${line.won}</div><div class="say huge gold">${line.total >= 0 ? '+' : ''}${line.total}</div>
      ${line.bonus ? `<div class="say small">includes +${line.bonus} bonus</div>` : ''}`;
  }

  // Playing a trick.
  const key = trickKey(st);
  if (draft.trick !== key) { draft.trick = key; draft.card = null; }
  const trick = (st.trick || []).length ? `<div class="mtrick">${st.trick.map(p => `<div>${cardHtml(p.c, { mode: p.mode, cls: 'mini' })}<small>${esc(p.pid === me ? 'You' : nameOf(st, p.pid))}</small></div>`).join('')}</div>` : '';
  let status;
  if (st.phase === 'trick' && st.taken) status = `<div class="say gold">${st.taken.winner === me ? 'You take the trick!' : esc(nameOf(st, st.taken.winner)) + ' takes it'}</div>`;
  else if (st.turn === me) status = `<div class="say small gold">${st.lead != null ? `Your turn · follow ${SUITS[st.lead]} if you can` : 'Your turn · play any card'}</div>`;
  else status = `<div class="say small">${esc(nameOf(st, st.turn))} is playing…</div>`;
  const mine = st.phase === 'play' && st.turn === me && hand;
  let button = '';
  if (mine) {
    const wait = busy(st), pick = draft.card != null && canPlay(draft.card, hand, st.lead) ? draft.card : null;
    if (pick == null) button = '<button class="btn space" disabled>Tap a card</button>';
    else if (card(pick).kind === 'ace') button = `<div class="frow"><button class="btn" data-a="mplay" data-v="captain" ${wait ? 'disabled' : ''}>As Captain</button><button class="btn teal" data-a="mplay" data-v="pod" ${wait ? 'disabled' : ''}>As Escape Pod</button></div>`;
    else button = `<button class="btn space" data-a="mplay" ${wait ? 'disabled' : ''}>Play ${esc(card(pick).name)}</button>`;
  }
  return `${head}${trick}${status}${cards(mine ? 'mcard' : null, c => canPlay(c, hand, st.lead))}${button}`;
}

// ---- Moves ----

export function act(action, v, st, me, code, send) {
  if (!st.seats.includes(me)) return false;
  if (action === 'mbid') {
    if (st.phase !== 'bidding') return false;
    const n = Number(v);
    if (!(n >= 0 && n <= st.round)) return false;
    draft.bid = n; draft.round = st.round;
    if (myBid(st, me, code) != null && myBid(st, me, code) !== n) {
      if (secret) secret.bid = n;
      send({ t: 'bid', pid: me, round: st.round, n });
    }
    return true;
  }
  if (action === 'mlock') {
    if (st.phase !== 'bidding' || draft.bid == null || busy(st)) return false;
    pending = { what: 'bid', key: `${st.phase}-${trickKey(st)}`, at: Date.now() };
    if (secret && secret.round === st.round) secret.bid = draft.bid;
    send({ t: 'bid', pid: me, round: st.round, n: draft.bid });
    return true;
  }
  const hand = myHand(st, code);
  if (st.phase !== 'play' || st.turn !== me || !hand) return false;
  if (action === 'mcard') {
    const c = Number(v);
    if (!canPlay(c, hand, st.lead)) return false;
    draft.card = draft.card === c ? null : c;
    return true;
  }
  if (action === 'mplay') {
    const c = draft.card;
    if (c == null || !canPlay(c, hand, st.lead) || busy(st)) return false;
    const mode = card(c).kind === 'ace' ? (v === 'pod' ? 'pod' : 'captain') : undefined;
    pending = { what: 'play', key: `${st.phase}-${trickKey(st)}`, at: Date.now() };
    send({ t: 'play', pid: me, round: st.round, trick: st.trickNo, c, ...(mode ? { mode } : {}) });
    return true;
  }
  return false;
}

// ---- What just happened ----

/** Moments worth a toast on this phone. `{text, good, party}` each. */
export function news(st, me) {
  const out = [];
  const events = st.events || [];
  const top = events.reduce((m, e) => Math.max(m, e.id), 0);
  if (seenEvent == null || top < seenEvent) { seenEvent = top; return out; }
  for (const e of events) {
    if (e.id <= seenEvent || e.ago > 5000) continue;
    if (e.k === 'lead' && e.pid === me) out.push({ text: 'You lead this trick!', good: true });
    if (e.k === 'play' && st.turn === me && st.phase === 'play') out.push({ text: 'Your turn!', good: true });
    if (e.k === 'trick' && e.pid === me) {
      const note = { stowaway: 'You caught the Admiral!', admiral: 'The Admiral strikes!', captain: 'You nabbed a stowaway!' }[e.note];
      out.push({ text: note ? `${note} +${e.n} bonus` : e.n ? `Trick won! +${e.n} bonus if your bid comes true` : 'You won the trick!', party: !!note });
    }
    if (e.k === 'score' && st.report?.[me]?.bid === st.report?.[me]?.won) out.push({ text: 'You hit your bid!', party: true });
    if (e.k === 'undo') out.push({ text: `The host undid ${e.pid === me ? 'your' : nameOf(st, e.pid) + '’s'} ${e.note || 'move'}.` });
  }
  seenEvent = top;
  return out;
}

export function reset() { pending = null; seenEvent = null; draft = { bid: null, round: -1, card: null, trick: '' }; }
