// Farkle's phone screens, used by couchcrowd/join/. The host (the iPhone app) decides everything:
// this page shows your dice and sends taps. Keep it in sync with FarkleGame.swift.
//
// The host's state has `current` (whose turn), `step` ("roll", "choose" or "busted"), `rolled` (dice values),
// `picked` (indexes into rolled), `kept` (dice set aside this turn), `turnTotal`, `pickedValue` and `rollID`.
// Every move carries `roll: rollID`, so a tap meant for an older roll is ignored.
import { esc } from '../kit/room.js';
import { value } from './rules.js';

let local = null;     // {roll, dice, at}: picks tapped here that the host hasn't confirmed yet
let pending = null;   // {roll, step, at}: a roll or bank we're waiting on
let seenEvent = null;
let shakeOn = false, lastShake = 0, shakeHandler = null;

const nameOf = (st, id) => { const p = st.players.find(x => x.id === id); return p ? (p.name || '').trim() || 'Someone' : 'Someone'; };
const fmt = n => Number(n).toLocaleString('en-US');
const mineTurn = (st, me) => st.phase === 'playing' && st.current === me;

/** The picks to show: ours while the host catches up, then the host's. */
function picks(st) {
  if (local && local.roll === st.rollID && Date.now() - local.at < 2500) {
    if (same(local.dice, st.picked)) local = null; else return local.dice;
  }
  return st.picked || [];
}
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const pickValue = (st, p) => p.length ? value(p.map(i => st.rolled[i])) : null;
function busy(st) {
  if (!pending) return false;
  if (Date.now() - pending.at > 2500 || st.rollID !== pending.roll || st.step !== pending.step || st.current !== pending.who) { pending = null; return false; }
  return true;
}

const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
export const die = (v, cls = '') => `<span class="fdie v${v} ${cls}">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<i${PIPS[v]?.includes(i) ? ' class="on"' : ''}></i>`).join('')}</span>`;

// ---- Screens ----

export function playScreen(st, me) {
  const turn = mineTurn(st, me), who = st.current ? nameOf(st, st.current) : '';
  const p = picks(st), pv = pickValue(st, p), busted = st.step === 'busted';
  const stake = st.turnTotal + (pv ?? 0), myScore = st.players.find(x => x.id === me)?.score ?? 0;
  const head = `<div class="fhead">
      <div><b>${turn ? 'Your turn' : esc(who) + '’s turn'}</b>
      <span class="${busted ? 'lost' : 'stake'}">${busted ? 'Lost ' + fmt(st.turnTotal) : fmt(stake) + ' at stake'}</span></div>
      <div class="fme"><small>You</small><b>${fmt(myScore)}</b></div>
    </div>`;
  let middle;
  if (st.step === 'roll') {
    const left = st.kept.length === 6 || !st.kept.length ? 6 : 6 - st.kept.length;
    middle = `<div class="fwait">${die(5, 'huge bob')}<p>${turn ? (st.kept.length ? `Roll ${left} dice, or bank` : (shakeOn ? 'Shake your phone or tap Roll!' : 'Tap Roll!')) : 'Waiting for the roll…'}</p></div>`;
  } else {
    middle = `<div class="fdice">${st.rolled.map((v, i) => {
      const on = p.includes(i);
      return turn && !busted
        ? `<button class="fpick" data-a="fpick" data-v="${i}" aria-pressed="${on}" aria-label="Die showing ${v}">${die(v, on ? 'on' : '')}</button>`
        : `<span class="fpick">${die(v, (on ? 'on ' : '') + (busted ? 'burnt' : ''))}</span>`;
    }).join('')}</div>
    ${busted ? '<cc-block text="FARKLE!" look="pink"></cc-block>'
      : pv != null ? `<p class="fval">Picked +${fmt(pv)}</p>`
      : p.length ? '<p class="fhint bad">Every picked die has to score</p>'
      : turn ? '<p class="fhint">Tap the dice to keep: 1s, 5s, three of a kind…</p>' : ''}`;
  }
  const kept = st.kept.length ? `<div class="fkept"><small>Kept</small>${st.kept.map(v => die(v, 'small')).join('')}</div>` : '';
  let buttons = '';
  if (turn && st.step === 'roll') {
    buttons = `<button class="btn lava" data-a="froll" ${busy(st) ? 'disabled' : ''}>Roll!</button>`;
  } else if (turn && st.step === 'choose') {
    const left = 6 - st.kept.length - p.length;
    const needs = myScore === 0 && st.opening > 0 && stake < st.opening;
    buttons = `<div class="frow">
      <button class="btn lava" data-a="froll" ${pv == null || busy(st) ? 'disabled' : ''}>${left === 0 ? 'Hot dice! Roll 6' : 'Roll ' + left}</button>
      <button class="btn teal" data-a="fbank" ${pv == null || needs || busy(st) ? 'disabled' : ''}>${needs ? 'Need ' + fmt(st.opening) : 'Bank ' + fmt(stake)}</button>
    </div>`;
  } else if (!turn) {
    buttons = '<div class="say small">Watch the TV</div>';
  }
  const shake = turn && !busted && !shakeOn && canAskShake() ? '<button class="link" data-a="fshake">Shake to roll</button>' : '';
  return `${head}${middle}${kept}${buttons}${shake}`;
}

// ---- Moves ----

export function act(action, v, st, me, send) {
  if (!mineTurn(st, me)) return false;
  if (action === 'fpick') {
    if (st.step !== 'choose') return false;
    const i = Number(v), p = [...picks(st)];
    const at = p.indexOf(i);
    if (at >= 0) p.splice(at, 1); else p.push(i);
    p.sort((a, b) => a - b);
    local = { roll: st.rollID, dice: p, at: Date.now() };
    send({ t: 'pick', pid: me, dice: p, roll: st.rollID });
    return true;
  }
  if (busy(st)) return false;
  if (action === 'froll') {
    if (st.step === 'choose') {
      const p = picks(st);
      if (pickValue(st, p) == null) return false;
      // Make sure the host has our final pick before the roll.
      if (!same(p, st.picked || [])) send({ t: 'pick', pid: me, dice: p, roll: st.rollID });
    } else if (st.step !== 'roll') return false;
    pending = { roll: st.rollID, step: st.step, who: me, at: Date.now() };
    send({ t: 'roll', pid: me, roll: st.rollID });
    return true;
  }
  if (action === 'fbank') {
    const p = picks(st);
    if (st.step !== 'choose' || pickValue(st, p) == null) return false;
    if (!same(p, st.picked || [])) send({ t: 'pick', pid: me, dice: p, roll: st.rollID });
    pending = { roll: st.rollID, step: st.step, who: me, at: Date.now() };
    send({ t: 'bank', pid: me, roll: st.rollID });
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
  shakeHandler = e => {
    const a = e.accelerationIncludingGravity || e.acceleration;
    if (!a) return;
    const force = Math.hypot(a.x || 0, a.y || 0, a.z || 0);
    if (force > 24 && Date.now() - lastShake > 1200) { lastShake = Date.now(); onShake(); }
  };
  addEventListener('devicemotion', shakeHandler);
  shakeOn = true;
  return true;
}

/** A shake rolls when a roll is allowed. */
export const shakeRolls = (st, me) => mineTurn(st, me) && (st.step === 'roll' || (st.step === 'choose' && pickValue(st, picks(st)) != null));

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
    if (e.k === 'turn' && e.pid === me) out.push({ text: 'Your turn! Roll the dice.', good: true });
    if (e.k === 'farkle' && e.pid === me) out.push({ text: e.n ? `Farkle! You lost ${fmt(e.n)}.` : 'Farkle!' });
    if (e.k === 'hot' && e.pid === me) out.push({ text: 'Hot dice! Roll all six again.', good: true });
    if (e.k === 'bank' && e.pid === me) out.push({ text: `Banked ${fmt(e.n)}!`, party: true });
    if (e.k === 'final') out.push({ text: e.pid === me ? 'You reached the summit! Everyone gets one last turn.' : `${name} reached the summit! One last turn to beat ${fmt(e.n)}.` });
    if (e.k === 'strikes' && e.pid === me) out.push({ text: 'Three farkles in a row: minus 1,000.' });
    if (e.k === 'undo') out.push({ text: `The host undid ${e.pid === me ? 'your' : name + '’s'} ${e.note || 'move'}.` });
  }
  seenEvent = top;
  return out;
}

export function reset() { local = null; pending = null; seenEvent = null; }
