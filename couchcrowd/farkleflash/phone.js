// Farkle Flash's phone screens, used by couchcrowd/join/. Everyone rolls at the same time, in rounds.
// The host (the iPhone app) decides everything: this page shows your own dice and sends taps.
// Keep it in sync with FarkleFlashGame.swift.
//
// The host's state has `round`, `seats` (by player id: `step` "roll", "choose", "busted", "banked" or "sitting",
// `rolled`, `picked`, `kept`, `turnTotal`, `rollID`, `banked`, `pickedValue`), `before` (scores when the round
// started), `lastRound`, `target`, `seconds` and `left` (milliseconds on the round clock).
// The host sends the room four times a second at most, so this page shows its own taps right away.
// Every move carries `roll: rollID`, so a tap meant for an older roll is ignored.
import { esc } from '../kit/room.js';
import { value } from '../farkle/rules.js';
import { die } from '../farkle/phone.js';

let local = null;     // {roll, dice, at}: picks tapped here that the host hasn't confirmed yet
let pending = null;   // {roll, step, at}: a roll or bank we're waiting on
let seenEvent = null;
let shakeOn = false;

const fmt = n => Number(n).toLocaleString('en-US');
const nameOf = (st, id) => { const p = st.players.find(x => x.id === id); return p ? (p.name || '').trim() || 'Someone' : 'Someone'; };
const seatOf = (st, me) => st.seats?.[me];
const live = (st, me) => { const s = seatOf(st, me); return st.phase === 'round' && !!s && !['busted', 'banked', 'sitting'].includes(s.step); };
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

function picks(s) {
  if (local && local.roll === s.rollID && Date.now() - local.at < 2500) {
    if (same(local.dice, s.picked)) local = null; else return local.dice;
  }
  return s.picked || [];
}
const pickValue = (s, p) => p.length ? value(p.map(i => s.rolled[i])) : null;
function busy(s) {
  if (!pending) return false;
  if (Date.now() - pending.at > 2500 || s.rollID !== pending.roll || s.step !== pending.step) { pending = null; return false; }
  return true;
}

/** Your place among everyone, ties sharing a place. */
const place = (st, me) => { const mine = st.players.find(p => p.id === me)?.score ?? 0; return 1 + st.players.filter(p => p.score > mine).length; };
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

// ---- Screens ----

export function playScreen(st, me) {
  const s = seatOf(st, me), myScore = st.players.find(x => x.id === me)?.score ?? 0;
  // The countdown is filled in by tickClock, so the screen isn't redrawn (and taps lost) every second.
  const clock = st.phase === 'round' && st.seconds > 0 ? '<b id="fxclock" class="fxclock" aria-label="Seconds left"></b>' : '';
  const head = `<div class="fhead">
      <div><b>${st.phase === 'recap' ? `Round ${st.round} done` : `Round ${st.round}`}</b>${status(st, s)}</div>
      ${clock}
      <div class="fme"><small>You</small><b>${fmt(myScore)}</b></div>
    </div>${st.lastRound && st.phase === 'round' ? '<p class="fxlast">Last round!</p>' : ''}`;
  if (st.phase === 'recap') return head + recap(st, me, s);
  if (!s) return `${head}<div class="fwait">${die(5, 'huge bob')}<p>You’ll roll next round!</p></div>`;

  let middle;
  if (s.step === 'roll') {
    const left = s.kept.length ? 6 - s.kept.length : 6;
    middle = `<div class="fwait">${die(5, 'huge bob')}<p>${s.kept.length ? `Roll ${left} dice, or bank` : (shakeOn ? 'Shake your phone or tap Roll!' : 'Tap Roll!')}</p></div>`;
  } else if (s.step === 'sitting') {
    middle = `<div class="fwait">${die(5, 'huge')}<p>Out of time this round</p></div>`;
  } else {
    const can = live(st, me) && s.step === 'choose', busted = s.step === 'busted', banked = s.step === 'banked';
    const p = can ? picks(s) : s.picked || [], pv = pickValue(s, p);
    middle = `<div class="fdice">${s.rolled.map((v, i) => {
      const on = p.includes(i) && !banked;
      return can
        ? `<button class="fpick" data-a="fxpick" data-v="${i}" aria-pressed="${on}" aria-label="Die showing ${v}">${die(v, on ? 'on' : '')}</button>`
        : `<span class="fpick${banked ? ' dim' : ''}">${die(v, (on ? 'on ' : '') + (busted ? 'burnt' : ''))}</span>`;
    }).join('')}</div>
    ${busted ? '<cc-block text="FARKLE!" look="pink"></cc-block>'
      : banked ? `<cc-block text="+${fmt(s.banked)}" look="gold"></cc-block>`
      : pv != null ? `<p class="fval">Picked +${fmt(pv)}</p>`
      : p.length ? '<p class="fhint bad">Every picked die has to score</p>'
      : '<p class="fhint">Tap the dice to keep: 1s, 5s, three of a kind…</p>'}`;
  }
  const kept = s.kept.length && s.step !== 'banked' ? `<div class="fkept"><small>Kept</small>${s.kept.map(v => die(v, 'small')).join('')}</div>` : '';
  return `${head}${middle}${kept}${buttons(st, me, s)}`;
}

function status(st, s) {
  if (!s) return '';
  if (s.step === 'busted') return `<span class="lost">Farkle! Lost ${fmt(s.turnTotal)}</span>`;
  if (s.step === 'banked') return `<span class="stake">Banked +${fmt(s.banked)}</span>`;
  if (s.step === 'sitting') return `<span class="stake">${st.phase === 'recap' ? 'No points this round' : 'Sitting this one out'}</span>`;
  const pv = pickValue(s, picks(s));
  return `<span class="stake">${fmt(s.turnTotal + (pv ?? 0))} at stake</span>`;
}

function buttons(st, me, s) {
  if (!live(st, me)) return `<div class="say small">${s.step === 'banked' || s.step === 'busted' ? 'Waiting for everyone else…' : 'Watch the TV'}</div>`;
  if (s.step === 'roll') return `<button class="btn lava" data-a="fxroll" ${busy(s) ? 'disabled' : ''}>Roll!</button>${shakeLink()}`;
  const p = picks(s), pv = pickValue(s, p), left = 6 - s.kept.length - p.length;
  return `<div class="frow">
      <button class="btn lava" data-a="fxroll" ${pv == null || busy(s) ? 'disabled' : ''}>${left === 0 ? 'Hot dice! Roll 6' : 'Roll ' + left}</button>
      <button class="btn teal" data-a="fxbank" ${pv == null || busy(s) ? 'disabled' : ''}>Bank ${fmt(s.turnTotal + (pv ?? 0))}</button>
    </div>${shakeLink()}`;
}
const shakeLink = () => !shakeOn && typeof DeviceMotionEvent !== 'undefined' ? '<button class="link" data-a="fxshake">Shake to roll</button>' : '';

function recap(st, me, s) {
  const n = place(st, me), lead = st.players.reduce((m, p) => Math.max(m, p.score), 0);
  const mine = st.players.find(p => p.id === me)?.score ?? 0;
  const line = s?.step === 'banked' ? `+${fmt(s.banked)} this round` : s?.step === 'busted' ? 'Farkle this round' : 'No points this round';
  return `<div class="fwait">
      <cc-block text="${ordinal(n).toUpperCase()}" look="${n === 1 ? 'gold' : 'white'}"></cc-block>
      <p>${esc(line)}</p>
      <p class="fhint">${n === 1 ? (st.lastRound ? 'You’re in the lead!' : `${fmt(st.target - mine > 0 ? st.target - mine : 0)} to go`) : `${fmt(lead - mine)} behind the leader`}</p>
    </div>
    <div class="say small">${st.lastRound ? 'That was the last round!' : 'Next round coming up…'}</div>`;
}

/** Keeps the round clock counting down between host updates. */
export function tickClock(leftMs) {
  const el = document.getElementById('fxclock');
  if (!el || leftMs == null) return;
  const sec = Math.ceil(leftMs / 1000);
  if (el.textContent !== String(sec)) el.textContent = sec;
  el.classList.toggle('low', leftMs <= 10000);
}

// ---- Moves ----

export function act(action, v, st, me, send) {
  if (!live(st, me)) return false;
  const s = seatOf(st, me);
  if (action === 'fxpick') {
    if (s.step !== 'choose') return false;
    const i = Number(v), p = [...picks(s)];
    const at = p.indexOf(i);
    if (at >= 0) p.splice(at, 1); else p.push(i);
    p.sort((a, b) => a - b);
    local = { roll: s.rollID, dice: p, at: Date.now() };
    send({ t: 'pick', pid: me, dice: p, roll: s.rollID });
    return true;
  }
  if (busy(s)) return false;
  if (action === 'fxroll') {
    if (s.step === 'choose') {
      const p = picks(s);
      if (pickValue(s, p) == null) return false;
      if (!same(p, s.picked || [])) send({ t: 'pick', pid: me, dice: p, roll: s.rollID });
    } else if (s.step !== 'roll') return false;
    pending = { roll: s.rollID, step: s.step, at: Date.now() };
    send({ t: 'roll', pid: me, roll: s.rollID });
    return true;
  }
  if (action === 'fxbank') {
    const p = picks(s);
    if (s.step !== 'choose' || pickValue(s, p) == null) return false;
    if (!same(p, s.picked || [])) send({ t: 'pick', pid: me, dice: p, roll: s.rollID });
    pending = { roll: s.rollID, step: s.step, at: Date.now() };
    send({ t: 'bank', pid: me, roll: s.rollID });
    return true;
  }
  return false;
}

/** Shake-to-roll uses Farkle's motion listener; this just remembers it's on. */
export const setShake = on => { shakeOn = on; };
export const shakeRolls = (st, me) => {
  if (!live(st, me)) return false;
  const s = seatOf(st, me);
  return s.step === 'roll' || (s.step === 'choose' && pickValue(s, picks(s)) != null);
};

// ---- What just happened ----

/** Moments worth a toast on this phone. `{text, good, party}` each. */
export function news(st, me) {
  const events = st.events || [];
  const top = events.reduce((m, e) => Math.max(m, e.id), 0);
  if (seenEvent == null || top < seenEvent) { seenEvent = top; return []; }
  const out = [];
  for (const e of events) {
    if (e.id <= seenEvent || e.ago > 5000) continue;
    if (e.k === 'round') out.push({ text: `Round ${e.n ?? st.round}: roll!`, good: true });
    if (e.k === 'hot' && e.pid === me) out.push({ text: 'Hot dice! Roll all six again.', good: true });
    if (e.k === 'bank' && e.pid === me) out.push({ text: `Banked ${fmt(e.n)}!`, party: true });
    if (e.k === 'time') out.push({ text: 'Time! Anyone still rolling banks what they have.' });
    if (e.k === 'final') out.push({ text: e.pid === me ? `You reached ${fmt(st.target)}! This is the last round.` : `${nameOf(st, e.pid)} reached ${fmt(st.target)}! This is the last round.` });
  }
  seenEvent = top;
  return out;
}

export function reset() { local = null; pending = null; seenEvent = null; }
