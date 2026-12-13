// Liar's Dice phone screens, used by couchcrowd/join/. The host (the iPhone app) decides everything:
// this page shows your own dice and sends your rolls, bids and calls. Keep it in sync with LiarsDiceGame.swift.
//
// The host's state has `seats`, `dice` (how many each player has), `rolled` (who has rolled), `turn`, `bid` ({pid, qty, face}),
// `bids` (how many bids this round), `round`, `total`, `wild`, `spotOn` and `showdown` (only while the cups are up).
// Your own dice arrive in a private message, {t:"secret", to, code, data:{round, dice}}.
// Bids and calls carry `after: bids`, so a tap meant for an older bid is ignored.
import { esc } from '../kit/room.js';
import { die } from '../farkle/phone.js';

let hand = null;       // {code, round, dice}: your dice for this round
let pending = null;    // {what, bids, round, at}: a move we're waiting on
let draft = { qty: 1, face: 2, forBids: -1, round: -1 };
let seenEvent = null, lastDice = null;
let shakeOn = false, lastShake = 0;

const nameOf = (st, id) => { const p = st.players.find(x => x.id === id); return p ? (p.name || '').trim() || 'Someone' : 'Someone'; };
const FACES = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
const PLURAL = ['', 'ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];
export const bidText = (qty, face) => `${qty} ${qty === 1 ? FACES[face] : PLURAL[face]}`;

const myDice = (st, me) => st.dice?.[me] ?? 0;
const hasRolled = (st, me) => (st.rolled || []).includes(me);
const myTurn = (st, me) => st.phase === 'bidding' && st.turn === me;
const faces = st => st.wild ? [2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6];

/** Same as the host's canBid. */
export function canBid(st, qty, face) {
  if (!(face >= 1 && face <= 6) || qty < 1 || qty > st.total) return false;
  if (st.wild && face === 1) return false;
  const b = st.bid;
  return !b || qty > b.qty || (qty === b.qty && face > b.face);
}
export function lowestBid(st, face) {
  for (let q = 1; q <= Math.max(1, st.total); q++) if (canBid(st, q, face)) return q;
  return null;
}

/** Your private dice. Returns true when the message was for this game. */
export function message(m, me, code) {
  if (m.t === 'secret' && m.to === me && m.code === code && Array.isArray(m.data?.dice)) {
    // A late copy from an earlier round mustn't replace this round's dice.
    if (!hand || hand.code !== code || m.data.round >= hand.round) hand = { code, round: m.data.round, dice: m.data.dice };
    return true;
  }
  return false;
}
const shownDice = (st, me, code) => hand && hand.code === code && hand.round === st.round && hasRolled(st, me) ? hand.dice : null;

function busy(st) {
  if (!pending) return false;
  if (Date.now() - pending.at > 2500 || pending.round !== st.round || pending.bids !== st.bids || pending.phase !== st.phase) { pending = null; return false; }
  return true;
}

/** Start the picker on the face you hold most of (wild 1s help every face), at the lowest legal amount. */
function freshDraft(st, dice) {
  if (draft.forBids === st.bids && draft.round === st.round) return;
  draft.forBids = st.bids; draft.round = st.round;
  const fs = faces(st);
  let best = fs[0], most = -1;
  for (const f of fs) {
    const n = (dice || []).filter(v => v === f).length;
    if (n > most || (n === most && f > best)) { best = f; most = n; }
  }
  draft.face = best;
  draft.qty = lowestBid(st, best) ?? 1;
}

const matches = (st, v) => st.bid && (v === st.bid.face || (st.wild && st.bid.face !== 1 && v === 1));

// ---- Screens ----

export function playScreen(st, me, code) {
  const n = myDice(st, me), dice = shownDice(st, me, code);
  const head = `<div class="fhead">
      <div><b>Round ${st.round}</b><span class="stake">${st.total} dice on the table</span></div>
      <div class="fme"><small>You</small><b>${n} ${n === 1 ? 'die' : 'dice'}</b></div>
    </div>`;
  if (n === 0) return `${head}<div class="fwait">${die(6, 'huge burnt')}<p>You’re out. Watch the bluffing!</p></div>`;

  const cup = dice
    ? `<div class="lhand"><small>Your dice (only you can see these)</small><div>${dice.map(v => die(v, 'mid' + (st.phase === 'bidding' && matches(st, v) ? ' on' : ''))).join('')}</div></div>`
    : `<div class="lhand"><small>${hasRolled(st, me) ? 'Getting your dice…' : 'Your cup'}</small><div>${Array.from({ length: n }, () => '<span class="lcup">?</span>').join('')}</div></div>`;

  if (st.phase === 'rolling') {
    if (!hasRolled(st, me)) {
      return `${head}${cup}<div class="fwait"><span class="lshaker">🎲</span><p>${shakeOn ? 'Shake your phone to roll!' : 'Roll your dice!'}</p></div>
        <button class="btn sand" data-a="lroll" ${busy(st) ? 'disabled' : ''}>Roll!</button>
        ${!shakeOn && canAskShake() ? '<button class="link" data-a="lshake">Shake to roll</button>' : ''}`;
    }
    const waiting = st.seats.filter(id => (st.dice[id] ?? 0) > 0 && !hasRolled(st, id)).map(id => nameOf(st, id));
    return `${head}${cup}<div class="say small">${waiting.length ? 'Waiting for ' + esc(listOf(waiting)) + '…' : 'Here we go!'}</div>`;
  }

  if (st.phase === 'showdown' && st.showdown) {
    const sd = st.showdown, caller = nameOf(st, sd.caller), bidder = nameOf(st, sd.bid.pid);
    const line = sd.kind === 'liar' ? `${caller} called ${bidder} a liar!` : `${caller} says ${bidder}’s bid is spot on!`;
    return `${head}${cup}<cc-block text="${sd.kind === 'liar' ? 'LIAR!' : 'SPOT ON?'}" look="pink"></cc-block>
      <div class="say">${esc(line)}</div><div class="say small gold">Watch the TV!</div>`;
  }

  // Bidding.
  const b = st.bid;
  const current = b ? `<div class="lbid"><small>${esc(nameOf(st, b.pid))} bids</small><div><b>${b.qty} ×</b>${die(b.face, 'mid')}</div></div>`
    : `<div class="say small">${myTurn(st, me) ? 'You open the bidding!' : esc(nameOf(st, st.turn)) + ' opens the bidding'}</div>`;
  if (!myTurn(st, me)) return `${head}${cup}${current}<div class="say small">${esc(nameOf(st, st.turn))} is thinking…</div>`;

  freshDraft(st, dice);
  const ok = canBid(st, draft.qty, draft.face), wait = busy(st);
  const picker = `<div class="lfaces">${faces(st).map(f => `<button class="fpick" data-a="lface" data-v="${f}" aria-pressed="${draft.face === f}" aria-label="Bid on ${PLURAL[f]}">${die(f, 'mid' + (draft.face === f ? ' on' : ''))}</button>`).join('')}</div>
    <div class="lqty"><button class="btn cream small" data-a="lqty" data-v="-1" aria-label="Fewer">−</button><b aria-live="polite">${draft.qty}</b><button class="btn cream small" data-a="lqty" data-v="1" aria-label="More">+</button></div>
    <p class="fhint">${st.total} dice on the table${st.wild ? ' · 1s are wild' : ''}</p>`;
  const calls = b ? `<div class="frow">
      <button class="btn pink" data-a="lliar" ${wait ? 'disabled' : ''}>Liar!</button>
      ${st.spotOn ? `<button class="btn teal" data-a="lspot" ${wait ? 'disabled' : ''}>Spot on!</button>` : ''}
    </div>` : '';
  return `${head}${cup}${current}${picker}
    <button class="btn sand" data-a="lbid" ${!ok || wait ? 'disabled' : ''}>${ok ? 'Bid ' + bidText(draft.qty, draft.face) : 'Bid higher'}</button>${calls}`;
}

const listOf = names => names.length <= 1 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];

// ---- Moves ----

export function act(action, v, st, me, send) {
  if (action === 'lroll') {
    if (st.phase !== 'rolling' || hasRolled(st, me) || myDice(st, me) === 0 || busy(st)) return false;
    pending = { what: 'roll', bids: st.bids, round: st.round, phase: st.phase, at: Date.now() };
    send({ t: 'roll', pid: me, round: st.round });
    return true;
  }
  if (!myTurn(st, me)) return false;
  if (action === 'lface') {
    const f = Number(v);
    if (!faces(st).includes(f)) return false;
    draft.face = f;
    const low = lowestBid(st, f);
    if (low != null && draft.qty < low) draft.qty = low;
    return true;
  }
  if (action === 'lqty') {
    draft.qty = Math.max(1, Math.min(st.total, draft.qty + Number(v)));
    return true;
  }
  if (busy(st)) return false;
  if (action === 'lbid') {
    if (!canBid(st, draft.qty, draft.face)) return false;
    pending = { what: 'bid', bids: st.bids, round: st.round, phase: st.phase, at: Date.now() };
    send({ t: 'bid', pid: me, round: st.round, qty: draft.qty, face: draft.face, after: st.bids });
    return true;
  }
  if (action === 'lliar' || action === 'lspot') {
    if (!st.bid || st.bid.pid === me || (action === 'lspot' && !st.spotOn)) return false;
    pending = { what: action, bids: st.bids, round: st.round, phase: st.phase, at: Date.now() };
    send({ t: action === 'lliar' ? 'liar' : 'spot', pid: me, round: st.round, after: st.bids });
    return true;
  }
  return false;
}

// ---- Shake to roll ----

const canAskShake = () => typeof DeviceMotionEvent !== 'undefined';

/** Turns on shake-to-roll. iPhones ask permission, which needs a tap, so this runs from a button. */
export async function enableShake(onShake) {
  // Inside the app, iOS spots the shake and the app passes it on (App/Join/JoinView.swift).
  if (!shakeOn && window.couchCrowdApp) { addEventListener('couchshake', onShake); return shakeOn = true; }
  if (shakeOn || !canAskShake()) return shakeOn;
  try {
    if (typeof DeviceMotionEvent.requestPermission === 'function' && await DeviceMotionEvent.requestPermission() !== 'granted') return false;
  } catch (e) { return false; }
  addEventListener('devicemotion', e => {
    const a = e.accelerationIncludingGravity || e.acceleration;
    if (!a) return;
    if (Math.hypot(a.x || 0, a.y || 0, a.z || 0) > 24 && Date.now() - lastShake > 1200) { lastShake = Date.now(); onShake(); }
  });
  shakeOn = true;
  return true;
}
export const shakeRolls = (st, me) => st.phase === 'rolling' && !hasRolled(st, me) && myDice(st, me) > 0;

// ---- What just happened ----

/** Moments worth a toast on this phone. `{text, good, party}` each. */
export function news(st, me) {
  const out = [];
  // Your dice count changing between rounds says how your showdown went (the TV tells everyone else).
  const n = myDice(st, me);
  if (lastDice != null && st.phase === 'rolling' && n !== lastDice && st.seats.includes(me)) {
    if (n < lastDice && n > 0) out.push({ text: `You lost a die. ${n} left.` });
    if (n > lastDice) out.push({ text: 'Spot on! You won a die back.', party: true });
  }
  if (['rolling', 'bidding', 'showdown'].includes(st.phase)) lastDice = n;
  const events = st.events || [];
  const top = events.reduce((m, e) => Math.max(m, e.id), 0);
  if (seenEvent == null || top < seenEvent) { seenEvent = top; return out; }
  for (const e of events) {
    if (e.id <= seenEvent || e.ago > 5000) continue;
    const name = e.pid ? (e.pid === me ? 'You' : nameOf(st, e.pid)) : '';
    if (e.k === 'bidding' && e.pid === me) out.push({ text: 'You open the bidding!', good: true });
    if (e.k === 'bid' && st.turn === me && st.phase === 'bidding') out.push({ text: `${name} bid ${bidText(e.n, Number(e.note))}. Your turn!`, good: true });
    if (e.k === 'out') out.push({ text: e.pid === me ? 'You’re out of dice!' : `${name} is out of dice!` });
    if (e.k === 'undo') out.push({ text: `The host undid ${e.pid === me ? 'your' : name + '’s'} ${e.note || 'move'}.` });
  }
  seenEvent = top;
  return out;
}

export function reset() { pending = null; seenEvent = null; lastDice = null; draft.forBids = -1; }
