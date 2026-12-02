// Double Agent's phone screens, used by couchcrowd/join/. The host (the iPhone app) decides everything:
// this page shows the board and sends taps. Keep it in sync with DoubleAgentGame.swift.
//
// The host's state has `words` (25), `seen` (what each revealed word was, or null), `teams` (pid → "pink"/"teal")
// and `handlers` (team → pid). Handlers also get a private {t:"key"} message with the whole map.
import { esc } from '../kit/room.js';

const NAME = { pink: 'Pink', teal: 'Teal' };
const KIND = { pink: 'Pink agent', teal: 'Teal agent', civilian: 'Civilian', double: 'Double Agent' };
let key = null;          // {code, words, map} for this phone's handler, if it is one
let pending = null;      // the tap we're waiting on
let seenEvent = 0;
export const draft = { word: '', count: 1 };

const nameOf = (st, id) => { const p = st.players.find(x => x.id === id); return p ? (p.name || '').trim() || 'Someone' : 'Someone'; };
const myTeam = (st, me) => st.teams?.[me];
const isHandler = (st, me) => Object.values(st.handlers || {}).includes(me);
const countText = n => n === -1 ? '∞' : String(n);

/** Messages meant for this phone that aren't the shared state. Returns true if it was one. */
export function message(m, me, code) {
  if (m.t === 'key' && m.to === me && m.code === code) { key = { code: m.code, words: m.words, map: m.map }; return true; }
  return false;
}

/** Same rules as the host: one word, and not (part of) a word still on the board. Returns a problem or null. */
export function problem(st, word) {
  const w = word.trim().toLowerCase();
  if (!w) return 'Type a clue first';
  if (/\s/.test(w)) return 'Clues are just one word';
  if (w.length > 24) return 'That clue is too long';
  if (!/^[\p{L}\p{N}'-]+$/u.test(w)) return 'Letters only, please';
  for (let i = 0; i < st.words.length; i++) {
    if (st.seen[i]) continue;
    const b = st.words[i];
    if (w === b) return `${b.toUpperCase()} is on the board`;
    if (b.length >= 3 && (w.includes(b) || (w.length >= 3 && b.includes(w)))) return `Too close to ${b.toUpperCase()}, which is on the board`;
  }
  return null;
}

function waiting(st) {
  if (!pending) return false;
  if (Date.now() - pending.at > 2500) { pending = null; return false; }
  const revealed = st.seen.filter(Boolean).length;
  if (revealed !== pending.revealed || st.clues !== pending.clues || st.phase !== pending.phase || st.turn !== pending.turn) { pending = null; return false; }
  return true;
}

// ---- Screens ----

export function teamsScreen(st, me) {
  const mine = myTeam(st, me), handler = mine && st.handlers?.[mine] === me;
  const col = t => {
    const members = st.players.filter(p => st.teams?.[p.id] === t);
    return `<div class="dacol ${t}">
      <button class="dateam ${t}${mine === t ? ' on' : ''}" data-a="dteam" data-v="${t}" aria-pressed="${mine === t}">${mine === t ? NAME[t] + ' ✓' : 'Join ' + NAME[t]}</button>
      ${members.map(p => `<div class="damember">${esc(nameOf(st, p.id))}${st.handlers?.[t] === p.id ? '<small>HANDLER</small>' : ''}</div>`).join('')}
    </div>`;
  };
  return `<div class="dahead">PICK YOUR TEAM</div><p class="dasub">Each team has one Handler, who gives the clues.</p>
    <div class="dacols">${col('pink')}${col('teal')}</div>
    ${mine ? `<button class="fbtn da ${mine}" data-a="dhandler" data-v="${handler ? 0 : 1}">${handler ? `You're the ${NAME[mine]} Handler` : `Be the ${NAME[mine]} Handler`}</button>` : ''}`;
}

export function playScreen(st, me) {
  const mine = myTeam(st, me), handler = isHandler(st, me), team = st.turn, busy = waiting(st);
  const guessing = st.phase === 'guess' && mine === team && !handler;
  const map = st.map || (handler && key && key.code === st.code && key.words?.join() === st.words.join() ? key.map : null);
  const clue = st.clue ? `${st.clue.word} · ${countText(st.clue.count)}` : '';
  let title, sub = '';
  if (st.phase === 'over' && st.winner) {
    title = !mine ? `${NAME[st.winner]} wins!` : mine === st.winner ? 'Your team wins!' : `${NAME[st.winner]} wins`;
    sub = st.reason === 'double' ? 'Someone found the Double Agent' : 'Every agent found';
  } else if (handler) {
    if (st.phase === 'clue' && mine === team) { title = 'Your clue, Handler'; sub = map ? 'Your agents are in your team’s color' : 'Getting your secret map…'; }
    else if (st.phase === 'guess' && mine === team) { title = 'Your team is guessing'; sub = clue + ' — stay quiet!'; }
    else { title = `${NAME[team]}’s turn`; sub = `You’re the ${NAME[mine]} Handler. Keep it secret!`; }
  } else if (st.phase === 'clue') { title = `${NAME[team]}’s Handler is thinking`; sub = mine === team ? 'Get ready to guess' : 'Watch the TV'; }
  else if (guessing) { title = clue; sub = (st.guessesLeft == null ? 'As many as you dare' : `${st.guessesLeft} guess${st.guessesLeft === 1 ? '' : 'es'} left`) + ' · tap a word, it locks in'; }
  else { title = `${NAME[team]} is guessing`; sub = clue; }

  const tiles = st.words.map((w, i) => {
    const seen = st.seen[i], kind = seen || (map ? map[i] : null), can = guessing && !seen && !busy && !st.paused;
    return `<button class="datile${kind ? ' ' + kind : ''}${seen ? ' seen' : ''}${can ? ' lit' : ''}" data-a="dguess" data-v="${i}" ${can ? '' : 'disabled'}
      aria-label="${esc(w)}${kind ? ', ' + KIND[kind] : ''}${seen ? ', found' : ''}">${esc(w.toUpperCase())}</button>`;
  }).join('');

  const entry = handler && st.phase === 'clue' && mine === team ? `<div class="daclue">
      <input class="field" id="clueIn" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="One-word clue" aria-label="Clue" enterkeyhint="send">
      <div class="danums">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0, -1].map(n => `<button class="danum${draft.count === n ? ' on' : ''}" data-a="dcount" data-v="${n}" aria-pressed="${draft.count === n}" aria-label="${n === -1 ? 'Unlimited' : 'For ' + n}">${countText(n)}</button>`).join('')}</div>
      <p class="daerr" id="clueErr" role="alert"></p>
      <button class="fbtn da ${team}" data-a="dclue" id="clueGo">Send clue</button></div>` : '';
  const pass = guessing ? `<button class="fbtn da ${team}" data-a="dpass" ${st.guessed > 0 && !busy ? '' : 'disabled'}>${st.guessed > 0 ? 'End turn' : 'Tap a word to guess'}</button>` : '';
  return `<div class="dastatus"><div class="dahead ${team}">${esc(title)}</div>${sub ? `<div class="dasub">${esc(sub)}</div>` : ''}</div>
    <div class="dagrid">${tiles}</div>${entry}${pass}`;
}

export function endScreen(st, me, char, say, title) {
  const p = st.players.find(x => x.id === me);
  const won = st.winner && st.teams?.[me] === st.winner;
  if (st.endStage === 'awards') {
    const a = st.awards?.[me] ?? { n: 'Good Sport', d: 'Kept the secret' };
    return `${char(p.av, 'cheer')}${say(a.n, 'gold huge pop')}${say(a.d, 'small')}`;
  }
  return `${title(won ? 'YOU WON!' : 'SO CLOSE!', won ? 'gold' : 'white', 'place pop')}${char(p.av, won ? 'cheer' : 'idle')}`;
}

// ---- Taps ----

/** Sends a tap to the host. Returns false if it wasn't a Double Agent tap. */
export function act(action, v, st, me, send, toast) {
  if (action === 'dteam') send({ t: 'team', pid: me, team: v });
  else if (action === 'dhandler') send({ t: 'handler', pid: me, on: v === '1' });
  else if (action === 'dcount') { draft.count = Number(v); return true; }
  else if (action === 'dclue') {
    const word = (document.querySelector('#clueIn')?.value || draft.word).trim();
    const p = problem(st, word);
    if (p) { const e = document.querySelector('#clueErr'); if (e) e.textContent = p; return true; }
    send({ t: 'clue', pid: me, word, count: draft.count });
    draft.word = ''; draft.count = 1;
    pending = { at: Date.now(), revealed: st.seen.filter(Boolean).length, clues: st.clues, phase: st.phase, turn: st.turn };
  } else if (action === 'dguess') {
    send({ t: 'guess', pid: me, spot: Number(v), clues: st.clues });
    pending = { at: Date.now(), revealed: st.seen.filter(Boolean).length, clues: st.clues, phase: st.phase, turn: st.turn };
  } else if (action === 'dpass') {
    send({ t: 'pass', pid: me, clues: st.clues });
    pending = { at: Date.now(), revealed: st.seen.filter(Boolean).length, clues: st.clues, phase: st.phase, turn: st.turn };
  } else return false;
  return true;
}

/** New moments worth a toast on this phone. */
export function news(st, me) {
  const out = [];
  for (const e of st.events || []) {
    if (e.id <= seenEvent) continue;
    seenEvent = e.id;
    if (e.ago > 4000) continue;
    if (e.k === 'reveal' && e.spot != null) {
      const kind = st.seen[e.spot], word = (st.words[e.spot] || '').toUpperCase();
      if (kind === 'double') out.push({ text: `${word} was the Double Agent!` });
      else if (kind && kind !== e.team) out.push({ text: `${word}: ${KIND[kind]}. Turn over.` });
      else if (kind === e.team && st.teams?.[me] === e.team) out.push({ text: `${word}: agent found!`, good: true });
    }
    if (e.k === 'undo') { pending = null; out.push({ text: `The host undid ${e.pid === me ? 'your' : nameOf(st, e.pid) + '’s'} last ${e.note || 'move'}` }); }
    if (e.k === 'timeUp') out.push({ text: 'Time’s up! The turn passes.' });
  }
  return out;
}
