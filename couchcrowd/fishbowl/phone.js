// Fishbowl Frenzy phone screens, used by couchcrowd/join/. The host (the iPhone app) decides everything:
// this page lets you write your names, start your turn, and clue the names it sends you. Keep it in sync with FishbowlGame.swift.
//
// The host's state has `seats`, `teams` ({id: 0|1}), `teamNames`, `scores`, `round` (1–3) with `roundName`/`roundRule`,
// `giver` (whose turn), `turnTeam`, `turn` (counts turns), `clock` (seconds left) and `running`, `carry` (time left over),
// `bowl` (slips left), `got` (this turn's catches, [{id, text}]), `roundOver`, `slipsEach`, `skipsOn` and `wrote` (who has written).
// Private messages: {t:"secret", to, code, data:{turn, slip, text}} is the slip you're cluing; data:{wrote:[...]} is what you wrote.
import { esc } from '../kit/room.js';

const TEAM_COLORS = ['#FF7A59', '#2EC4B6'];
export const draft = { texts: ['', '', '', '', ''], editing: false, code: null };
let card = null;      // {code, turn, slip, text}
let wrote = null;     // {code, list}
let pending = null;   // {slip, at}: a Got it / Skip we sent, until the next slip arrives
let seenEvent = null;
let clockAt = { at: 0, clock: 0 };

const nameOf = (st, id) => { const p = st.players.find(x => x.id === id); return p ? (p.name || '').trim() || 'Someone' : 'Someone'; };
const avOf = (st, id) => st.players.find(x => x.id === id)?.av ?? 0;
const teamOf = (st, id) => st.teams?.[id];
const teamName = (st, t) => { const s = st.teamNames?.[t] || (t ? 'LAGOON' : 'CORAL'); return s[0] + s.slice(1).toLowerCase(); };

export function message(m, me, code) {
  if (m.t !== 'secret' || m.to !== me || m.code !== code || !m.data) return false;
  if (typeof m.data.turn === 'number') {
    if (!card || card.code !== code || m.data.turn > card.turn || (m.data.turn === card.turn && m.data.slip !== card.slip)) {
      if (card && m.data.slip !== card.slip) pending = null;
      card = { code, ...m.data };
    }
    return true;
  }
  if (Array.isArray(m.data.wrote)) { wrote = { code, list: m.data.wrote }; return true; }
  return false;
}

function fresh(code) {
  if (draft.code === code) return;
  draft.code = code; draft.texts = ['', '', '', '', '']; draft.editing = false;
  card = null; wrote = null; pending = null;
}

export function secondsLeft(st) {
  if (clockAt.clock !== st.clock || clockAt.seq !== st.seq) clockAt = { at: Date.now(), clock: st.clock, seq: st.seq };
  return st.running ? Math.max(0, st.clock - Math.floor((Date.now() - clockAt.at) / 1000)) : st.clock;
}
const myCard = (st, me, code) => st.phase === 'turn' && st.giver === me && card && card.code === code && card.turn === st.turn ? card : null;

// ---- Screens ----

function head(st, me) {
  const t = teamOf(st, me);
  if (t == null) return '';
  return `<div class="fhead fb-head"><div><b><i class="fb-dot" style="background:${TEAM_COLORS[t]}"></i>Team ${esc(teamName(st, t))}</b>
      <span class="stake" id="fbclock">${st.phase === 'turn' ? secondsLeft(st) + 's' : st.round ? `Round ${st.round} of 3` : ''}</span></div>
    <div class="fme"><small>Score</small><b>${st.scores[t]} – ${st.scores[1 - t]}</b></div></div>`;
}

function writeScreen(st, me, code) {
  const n = st.slipsEach || 4;
  const mine = wrote && wrote.code === code ? wrote.list : null;
  if (st.wrote?.includes(me) && !draft.editing) {
    const left = st.seats.filter(id => !st.wrote.includes(id)).length;
    return `<div class="say">🐟 In the bowl!</div>
      ${mine ? `<div class="fb-slips">${mine.map(s => `<div class="fb-slip">${esc(s)}</div>`).join('')}</div>` : ''}
      <div class="say small">${left ? `Waiting for ${left} more…` : 'Everyone’s done!'}</div>
      <button class="btn cream" data-a="fbedit">Change my names</button>`;
  }
  return `<div class="say">Write ${n} names</div>
    <p class="fhint">People, characters, animals, places, things. Anything your friends might know!</p>
    <div class="fb-inputs">${Array.from({ length: n }, (_, i) =>
      `<input class="field fbin" data-i="${i}" maxlength="40" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Name ${i + 1}" aria-label="Name ${i + 1}" enterkeyhint="${i === n - 1 ? 'done' : 'next'}">`).join('')}</div>
    <button class="btn" data-a="fbsend">Drop them in the bowl</button>`;
}

export function playScreen(st, me, code) {
  fresh(code);
  const t = teamOf(st, me);
  if (t == null) return `<div class="say">You’re joining a team…</div><div class="say small">Watch the TV</div>`;
  const top = head(st, me);
  if (st.phase === 'write') return top + writeScreen(st, me, code);
  if (st.phase === 'intro') {
    return `${top}<p class="fhint">Round ${st.round} of 3</p><cc-block text="${esc(st.roundName)}" look="gold"></cc-block>
      <div class="say">${esc(st.roundRule)}</div>`;
  }
  const giver = st.giver, mineTurn = giver === me, ourTurn = st.turnTeam === t;
  if (st.phase === 'ready') {
    if (mineTurn) {
      return `${top}<cc-char class="big" av="${avOf(st, me)}" mood="happy"></cc-char><cc-block text="YOU'RE UP!" look="gold"></cc-block>
        <div class="say small">Get your team to say the names. ${esc(st.roundRule)}.</div>
        ${st.carry ? `<div class="say gold">${st.carry} seconds left over</div>` : ''}
        <button class="btn fb-go" data-a="fbgo" style="--c:${TEAM_COLORS[t]}">Start!</button>`;
    }
    return `${top}<cc-char class="big" av="${avOf(st, giver)}" mood="happy"></cc-char><div class="say">${esc(nameOf(st, giver))} is up</div>
      <div class="say small">${ourTurn ? 'Your team guesses. Get ready to shout!' : 'The other team is guessing. Shh!'}</div>`;
  }
  if (st.phase === 'turn') {
    if (mineTurn) {
      const c = myCard(st, me, code), waiting = !c || (pending && pending.slip === c.slip);
      return `${top}<div class="fb-card${waiting ? ' wait' : ''}">${waiting ? '🐟…' : esc(c.text)}</div>
        <p class="fhint">${esc(st.roundRule)}</p>
        <div class="frow">${st.skipsOn ? `<button class="btn cream" data-a="fbskip" ${waiting || st.bowl < 2 ? 'disabled' : ''}>Skip</button>` : ''}
          <button class="btn fb-got" data-a="fbgot" ${waiting ? 'disabled' : ''}>Got it!</button></div>
        <div class="say small">Caught ${st.got.length} so far</div>`;
    }
    return `${top}<cc-char class="big" av="${avOf(st, giver)}" mood="wow"></cc-char>
      <div class="say">${ourTurn ? 'Guess! Shout it out!' : 'Other team’s turn. No helping!'}</div>
      <div class="say small">${st.got.length} caught · ${st.bowl} left in the bowl</div>`;
  }
  if (st.phase === 'turnEnd') {
    return `${top}<div class="say">${st.roundOver ? 'The bowl’s empty!' : `${esc(nameOf(st, giver))} caught ${st.got.length}`}</div>
      <div class="fb-slips">${st.got.map(s => `<div class="fb-slip">${esc(s.text)}</div>`).join('')}</div>
      <div class="say small">Watch the TV!</div>`;
  }
  return `${top}<div class="say">Watch the TV!</div>`;
}

/** Keeps the clock ticking between updates without redrawing the page. */
export function tickClock(st) {
  const el = document.getElementById('fbclock');
  if (el && st?.phase === 'turn') el.textContent = secondsLeft(st) + 's';
}

/** After the page redraws: put typed names back in their boxes. */
export function restore(focusIndex, caret) {
  document.querySelectorAll('.fbin').forEach(el => { el.value = draft.texts[Number(el.dataset.i)] || ''; });
  if (focusIndex != null) {
    const el = document.querySelector(`.fbin[data-i="${focusIndex}"]`);
    if (el) { el.focus(); try { el.setSelectionRange(caret, caret); } catch (e) {} }
  }
}
export function typed(el) { if (el.classList.contains('fbin')) { draft.texts[Number(el.dataset.i)] = el.value; return true; } return false; }

// ---- Moves ----

export function act(action, v, st, me, code, send, toast) {
  fresh(code);
  switch (action) {
    case 'fbsend': {
      if (st.phase !== 'write') return false;
      document.querySelectorAll('.fbin').forEach(el => { draft.texts[Number(el.dataset.i)] = el.value; });
      const list = draft.texts.slice(0, st.slipsEach || 4).map(s => s.trim()).filter(Boolean);
      if (list.length < (st.slipsEach || 4)) { toast?.(`Fill in all ${st.slipsEach || 4} names first.`); return false; }
      if (new Set(list.map(s => s.toLowerCase())).size < list.length) { toast?.('Those names need to be different.'); return false; }
      send({ t: 'slips', pid: me, slips: list });
      wrote = { code, list };
      draft.editing = false;
      return true;
    }
    case 'fbedit': if (st.phase !== 'write') return false; draft.editing = true; if (wrote?.code === code) wrote.list.forEach((s, i) => { draft.texts[i] = s; }); return true;
    case 'fbgo': if (st.phase !== 'ready' || st.giver !== me) return false; send({ t: 'go', pid: me }); return true;
    case 'fbgot':
    case 'fbskip': {
      const c = myCard(st, me, code);
      if (!c || (pending && pending.slip === c.slip && Date.now() - pending.at < 2500)) return false;
      pending = { slip: c.slip, at: Date.now() };
      send({ t: action === 'fbgot' ? 'got' : 'skip', pid: me, slip: c.slip });
      return true;
    }
  }
  return false;
}

// ---- What just happened ----

export function news(st, me) {
  const events = st.events || [];
  const top = events.reduce((m, e) => Math.max(m, e.id), 0);
  if (seenEvent == null || top < seenEvent) { seenEvent = top; return []; }
  const out = [], t = teamOf(st, me);
  for (const e of events) {
    if (e.id <= seenEvent || e.ago > 5000) continue;
    if (e.k === 'round' && e.n > 1) out.push({ text: `Round ${e.n}: ${st.roundName}!`, good: true });
    if (e.k === 'ready' && e.pid === me) out.push({ text: 'You’re up! Tap Start when you’re ready.', good: true });
    if (e.k === 'got' && e.pid !== me && st.turnTeam === t) out.push({ text: `Got it: ${e.note}!`, good: true });
    if (e.k === 'empty') out.push({ text: 'The bowl’s empty!', party: st.turnTeam === t });
    if (e.k === 'undo') out.push({ text: `The host undid ${e.pid === me ? 'your' : nameOf(st, e.pid) + '’s'} ${e.note || 'move'}.` });
  }
  seenEvent = top;
  return out;
}

export function reset() { pending = null; seenEvent = null; }
