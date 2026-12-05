// Lost Tourist phone screens, used by couchcrowd/join/. The host (the iPhone app) decides everything:
// this page shows your card and sends accusations, votes and guesses. Keep it in sync with LostTouristGame.swift.
//
// The host's state has `seats`, `places` ([{name, icon}], this game's destinations), `round`, `rounds`, `asker`, `clock`
// (seconds left) and `running`, `accusedBy` (who has used their accusation), `accusation` ({by, target, votes}),
// `finalVotes` ({voter: suspect}), `lastChance` (a caught tourist's id) and `result` (at the reveal).
// Your card arrives in a private message: {t:"secret", to, code, data:{round, tourist, place, name, icon, role}}.
import { esc } from '../kit/room.js';

let card = null;      // {code, round, ...data}
let ui = { round: -1, hidden: false, crossed: new Set(), guessing: false, accusing: false };
let pending = null;   // {what, phase, round, at}
let seenEvent = null;
let clockAt = { at: 0, clock: 0 };

const nameOf = (st, id) => { const p = st.players.find(x => x.id === id); return p ? (p.name || '').trim() || 'Someone' : 'Someone'; };
const avOf = (st, id) => st.players.find(x => x.id === id)?.av ?? 0;
const seated = (st, me) => (st.seats || []).includes(me);
const myCard = (st, code) => card && card.code === code && card.round === st.round ? card : null;
const isTourist = (st, me, code) => !!myCard(st, code)?.tourist;

export function message(m, me, code) {
  if (m.t === 'secret' && m.to === me && m.code === code && m.data && typeof m.data.round === 'number') {
    if (!card || card.code !== code || m.data.round >= card.round) card = { code, ...m.data };
    return true;
  }
  return false;
}

function fresh(st) {
  if (ui.round === st.round) return;
  ui = { round: st.round, hidden: false, crossed: new Set(), guessing: false, accusing: false };
}
function busy(st) {
  if (!pending) return false;
  if (Date.now() - pending.at > 2500 || pending.phase !== st.phase || pending.round !== st.round) { pending = null; return false; }
  return true;
}

/** Seconds left, counting down between host updates. */
export function secondsLeft(st) {
  if (clockAt.clock !== st.clock || clockAt.seq !== st.seq) clockAt = { at: Date.now(), clock: st.clock, seq: st.seq };
  return st.running ? Math.max(0, st.clock - Math.floor((Date.now() - clockAt.at) / 1000)) : st.clock;
}
const fmtTime = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const avatar = (st, id) => `<cc-char class="lt-av" av="${avOf(st, id)}" mood="idle"></cc-char>`;

// ---- Screens ----

function cardView(st, me, code) {
  const c = myCard(st, code);
  let inner;
  if (ui.hidden) inner = '<span class="lt-icon">✉️</span><b>Tap to look at your card</b>';
  else if (!c) inner = '<span class="lt-icon">✉️</span><b>Getting your card…</b>';
  else if (c.tourist) inner = '<span class="lt-icon">🗺️</span><b class="red">You’re the LOST TOURIST</b><small>Blend in, and work out where you are.</small>';
  else inner = `<span class="lt-icon">${esc(c.icon)}</span><b class="blue">${esc(c.name)}</b><small>You’re the ${esc(c.role)}</small>`;
  return `<button class="lt-card" data-a="lthide" aria-label="${ui.hidden ? 'Show your card' : 'Hide your card'}">${inner}</button>`;
}

function placesView(st, guessing) {
  return `<p class="fhint">${guessing ? 'Tap where you think you are' : 'Tap to cross off places'}</p>
    <div class="lt-places">${st.places.map((p, i) => {
      const off = ui.crossed.has(i);
      return `<button class="lt-place${off ? ' off' : ''}${guessing ? ' pick' : ''}" data-a="${guessing ? 'ltguess' : 'ltcross'}" data-v="${i}" aria-label="${esc(p.name)}${off ? ', crossed off' : ''}">
        <span>${esc(p.icon)}</span><small>${esc(p.name)}</small></button>`;
    }).join('')}</div>`;
}

function pickPlayers(st, me, action, chosen) {
  return `<div class="lt-people">${st.seats.filter(id => id !== me).map(id =>
    `<button class="lt-person${chosen === id ? ' on' : ''}" data-a="${action}" data-v="${esc(id)}" ${busy(st) ? 'disabled' : ''}>${avatar(st, id)}<b>${esc(nameOf(st, id))}</b></button>`).join('')}</div>`;
}

export function playScreen(st, me, code) {
  fresh(st);
  const head = `<div class="fhead"><div><b>Round ${st.round} of ${st.rounds}</b>
      <span class="stake" id="ltclock">${st.phase === 'play' ? fmtTime(secondsLeft(st)) + ' left' : ''}</span></div>
      <div class="fme"><small>You</small><b>${st.players.find(p => p.id === me)?.score ?? 0}</b></div></div>`;
  if (!seated(st, me)) return `${head}<div class="say">You’re in next round!</div><div class="say small">Watch the TV</div>`;
  const tourist = isTourist(st, me, code);

  if (st.phase === 'play') {
    if (ui.accusing) return `${head}<div class="say">Who’s the Lost Tourist?</div>${pickPlayers(st, me, 'ltaccuse')}
      <button class="btn cream" data-a="ltcancel">Never mind</button>`;
    const canAccuse = !(st.accusedBy || []).includes(me);
    const buttons = ui.guessing ? '<button class="btn cream" data-a="ltcancel">Never mind</button>'
      : `<div class="frow">${canAccuse ? '<button class="btn pink" data-a="ltaccusing">Accuse!</button>' : '<button class="btn cream" disabled>Accused already</button>'}
        ${tourist ? '<button class="btn" data-a="ltguessing">I know where I am!</button>' : ''}</div>`;
    const asker = st.asker && st.round > 0 ? `<p class="fhint">${st.asker === me ? 'You ask the first question!' : esc(nameOf(st, st.asker)) + ' asks the first question'}</p>` : '';
    return `${head}${cardView(st, me, code)}${tourist || ui.guessing ? placesView(st, ui.guessing) : asker}${buttons}`;
  }

  if (st.phase === 'vote' && st.accusation) {
    const a = st.accusation, target = nameOf(st, a.target), mine = a.votes?.[me];
    let body;
    if (a.target === me) body = `<div class="say">Everyone’s voting on you!</div><div class="say small">Act natural.</div>`;
    else if (mine != null) body = `<div class="say">You voted ${mine ? 'YES' : 'NO'}</div><div class="say small">Waiting for everyone…</div>`;
    else body = `<div class="say">Is ${esc(target)} the Lost Tourist?</div><p class="fhint">It takes every vote to convict.</p>
      <div class="frow"><button class="btn teal" data-a="ltvote" data-v="yes" ${busy(st) ? 'disabled' : ''}>Yes</button>
      <button class="btn pink" data-a="ltvote" data-v="no" ${busy(st) ? 'disabled' : ''}>No</button></div>`;
    return `${head}<cc-char class="big" av="${avOf(st, a.target)}" mood="wow"></cc-char>${body}`;
  }

  if (st.phase === 'final') {
    const mine = st.finalVotes?.[me];
    return `${head}<cc-block text="TIME'S UP!" look="gold"></cc-block><div class="say small">Who’s the Lost Tourist?</div>
      ${pickPlayers(st, me, 'ltsuspect', mine)}${mine ? '<p class="fhint">You can change your vote until everyone has voted.</p>' : ''}`;
  }

  if (st.phase === 'lastChance') {
    if (st.lastChance === me) return `${head}<cc-block text="CAUGHT!" look="pink"></cc-block><div class="say small">One last guess: where are you?</div>${placesView(st, true)}`;
    return `${head}<cc-char class="big" av="${avOf(st, st.lastChance)}" mood="wow"></cc-char>
      <div class="say">${esc(nameOf(st, st.lastChance))} was the Lost Tourist!</div><div class="say small">They get one last guess…</div>`;
  }

  if (st.phase === 'reveal' && st.result) {
    const r = st.result, p = st.places[r.place], n = r.gains?.[me] ?? 0;
    return `${head}<span class="lt-icon big">${esc(p?.icon || '📮')}</span><div class="say">It was ${esc(p?.name || '?')}</div>
      <div class="say ${n > 0 ? 'gold' : 'small'}">${n > 0 ? `+${n} point${n === 1 ? '' : 's'}` : 'No points this round'}</div><div class="say small">Watch the TV!</div>`;
  }
  return `${head}<div class="say">Watch the TV!</div>`;
}

/** Keeps the clock ticking between updates without redrawing the page. */
export function tickClock(st) {
  const el = document.getElementById('ltclock');
  if (el && st?.phase === 'play') el.textContent = fmtTime(secondsLeft(st)) + ' left';
}

// ---- Moves ----

export function act(action, v, st, me, code, send) {
  fresh(st);
  const go = (what, m) => { if (busy(st)) return false; pending = { what, phase: st.phase, round: st.round, at: Date.now() }; send({ pid: me, round: st.round, ...m }); return true; };
  switch (action) {
    case 'lthide': ui.hidden = !ui.hidden; return true;
    case 'ltcross': { const i = Number(v); ui.crossed.has(i) ? ui.crossed.delete(i) : ui.crossed.add(i); return true; }
    case 'ltaccusing': if (st.phase !== 'play' || (st.accusedBy || []).includes(me)) return false; ui.accusing = true; ui.guessing = false; return true;
    case 'ltguessing': if (st.phase !== 'play' || !isTourist(st, me, code)) return false; ui.guessing = true; ui.accusing = false; return true;
    case 'ltcancel': ui.accusing = false; ui.guessing = false; return true;
    case 'ltaccuse':
      if (st.phase !== 'play' || v === me || !st.seats.includes(v)) return false;
      ui.accusing = false;
      return go('accuse', { t: 'accuse', target: v });
    case 'ltvote':
      if (st.phase !== 'vote' || !st.accusation || st.accusation.target === me || st.accusation.votes?.[me] != null) return false;
      return go('vote', { t: 'vote', yes: v === 'yes' });
    case 'ltsuspect':
      if (st.phase !== 'final' || v === me || !st.seats.includes(v)) return false;
      pending = null; // changing your mind is fine
      return go('suspect', { t: 'suspect', target: v });
    case 'ltguess': {
      const i = Number(v);
      if (!(i >= 0 && i < st.places.length)) return false;
      if (!(st.phase === 'play' && isTourist(st, me, code)) && !(st.phase === 'lastChance' && st.lastChance === me)) return false;
      ui.guessing = false;
      return go('guess', { t: 'guess', place: i });
    }
  }
  return false;
}

// ---- What just happened ----

export function news(st, me) {
  const events = st.events || [];
  const top = events.reduce((m, e) => Math.max(m, e.id), 0);
  if (seenEvent == null || top < seenEvent) { seenEvent = top; return []; }
  const out = [];
  for (const e of events) {
    if (e.id <= seenEvent || e.ago > 5000) continue;
    const name = e.pid ? (e.pid === me ? 'You' : nameOf(st, e.pid)) : '';
    if (e.k === 'round') out.push({ text: 'New destination! Check your card.', good: true });
    if (e.k === 'accuse') out.push({ text: `${name} accused ${e.note === me ? 'you' : nameOf(st, e.note)}!`, good: e.note !== me });
    if (e.k === 'acquit') out.push({ text: 'Not unanimous. Keep asking questions!' });
    if (e.k === 'timeup') out.push({ text: 'Time’s up! Vote for the Lost Tourist.', good: true });
    if (e.k === 'result') {
      const r = st.result, n = r?.gains?.[me] ?? 0;
      if (n > 0) out.push({ text: `+${n} point${n === 1 ? '' : 's'}!`, party: true });
    }
    if (e.k === 'undo') out.push({ text: `The host undid ${e.pid === me ? 'your' : name + '’s'} ${e.note || 'move'}.` });
  }
  seenEvent = top;
  return out;
}

export function reset() { pending = null; seenEvent = null; }
