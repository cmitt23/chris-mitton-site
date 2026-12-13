// Scribble Chain phone screens, used by couchcrowd/join/. The host (the iPhone app) decides everything:
// this page lets you draw on a sketch pad, guess the drawing you're handed, and pick a favorite page in your own book.
// Keep it in sync with ScribbleGame.swift and ScribbleInk.swift.
//
// The host's state has `round`/`rounds`, `seats`, `step`/`steps`, `kind` ("draw" or "guess"), `clock` (seconds left), `running`, `closing`
// (time's up: this page hands in whatever is on it, and the host waits a few seconds for it), `done` (who has finished this page), and during the flipbook `book`/`books`, `page`
// and `current` ({owner, prompt, pages:[{kind, by, text}], favorite, survived}).
// Private messages: {t:"secret", to, code, data:{step, kind, book, rd, text?, drawing?, prompt?}} is your page to work on.
// (`rd` is the round. It isn't called `round` because Lost Tourist takes any secret with one.)
// A drawing is [[color, width, x0, y0, x1, y1, ...], ...] on a 1000 × 750 page.
import { esc } from '../kit/room.js';

export const COLORS = ['#2B2D42', '#E84A5F', '#FF9F43', '#FFD23F', '#3FAE6A', '#3F7FE0', '#9B5DE5', '#FFFCF2'];
const PAPER = '#FFFCF2';
const WIDTHS = [6, 13, 28];
const MAX_POINTS = 3900;

let task = null;      // {code, step, kind, book, text, drawing, prompt}
const pad = { key: null, strokes: [], live: null, color: 0, width: 1, guess: '', sent: null, sentAt: 0, payload: null, finger: null };
let changed = null;    // redraws the page
let seenEvent = null;
let buzzed = '';       // the last countdown second this phone buzzed for
let clockAt = { at: 0, clock: 0, seq: -1 };

const nameOf = (st, id) => { const p = st.players.find(x => x.id === id); return p ? (p.name || '').trim() || 'Someone' : 'Someone'; };
const avOf = (st, id) => st.players.find(x => x.id === id)?.av ?? 0;

export function message(m, me, code) {
  if (m.t !== 'secret' || m.to !== me || m.code !== code || !m.data || typeof m.data.step !== 'number' || !m.data.kind) return false;
  task = { code, ...m.data };
  return true;
}

function keyOf(st, code) { return task && task.code === code && task.step === st.step && task.rd === st.round ? `${code}-${st.round}-${st.step}-${task.book}` : null; }

/** A new page (or a new game) starts with a clean pad. */
function fresh(st, code) {
  if (st.phase !== 'sketch') { if (pad.key) Object.assign(pad, { key: null, strokes: [], live: null, guess: '', sent: null, payload: null }); return; }
  const k = keyOf(st, code);
  if (k && k !== pad.key) Object.assign(pad, { key: k, strokes: [], live: null, guess: '', sent: null, payload: null });
}

export function secondsLeft(st) {
  if (clockAt.clock !== st.clock || clockAt.seq !== st.seq) clockAt = { at: Date.now(), clock: st.clock, seq: st.seq };
  return st.running ? Math.max(0, st.clock - Math.floor((Date.now() - clockAt.at) / 1000)) : st.clock;
}

const points = () => pad.strokes.reduce((n, s) => n + s.pts.length, 0) + (pad.live?.pts.length || 0);
const finished = (st, me) => st.done?.includes(me) || (pad.sent && pad.sent === pad.key);
const waitText = (st) => { const left = st.seats.length - (st.done?.length || 0); return left > 0 ? `Waiting for ${left} more…` : 'Everyone’s done!'; };

// ---- Screens ----

export function playScreen(st, me, code) {
  fresh(st, code);
  if (!st.seats.includes(me)) return `<cc-char class="big" av="${avOf(st, me)}" mood="happy"></cc-char><div class="say">Watch the TV!</div><div class="say small">You’ll be in the next ${st.rounds && st.round < st.rounds ? 'round' : 'game'}.</div>`;
  if (st.phase === 'sketch') return sketchScreen(st, me, code);
  if (st.phase === 'reveal') {
    const owner = st.current?.owner;
    return `<cc-char class="big" av="${avOf(st, owner)}" mood="${owner === me ? 'wow' : 'happy'}"></cc-char>
      <div class="say">${owner === me ? 'Your book is up!' : `${esc(nameOf(st, owner))}’s book`}</div>
      <div class="say small">Watch the TV!</div>`;
  }
  if (st.phase === 'pick') return pickScreen(st, me);
  if (st.phase === 'scores') {
    const mine = st.players.find(p => p.id === me)?.score ?? 0, place = 1 + st.players.filter(p => p.score > mine).length;
    return `<cc-char class="big" av="${avOf(st, me)}" mood="happy"></cc-char><cc-block text="${mine} POINT${mine === 1 ? '' : 'S'}" look="gold"></cc-block>
      <div class="say small">${place === 1 ? 'You’re in the lead!' : `You’re in place ${place}.`} Round ${st.round + 1} is next.</div>`;
  }
  return `<div class="say">Watch the TV!</div>`;
}

function sketchScreen(st, me, code) {
  // tickClock fills in the seconds. They can't be in here, or the pad would be rebuilt every time they change.
  const head = `<div class="fhead sc-head"><div><b>Page ${st.step + 1} of ${st.steps}</b>${st.rounds ? `<small>Round ${st.round} of ${st.rounds}</small>` : ''}</div>
    <div class="fme"><small>${st.closing ? 'Time’s up!' : 'Time'}</small><b id="scclock"></b></div></div>`;
  if (finished(st, me)) {
    return `${head}<cc-char class="big" av="${avOf(st, me)}" mood="happy"></cc-char><cc-block text="PASSED IT ON!" look="gold"></cc-block>
      <div class="say small" id="scwait">${waitText(st)}</div>`;
  }
  const t = keyOf(st, code) ? task : null;
  if (!t) return `${head}<div class="say">Turning the page…</div>`;
  if (t.kind === 'draw') {
    return `${head}<p class="fhint">${t.prompt ? 'Your secret prompt. Draw it!' : 'Draw this guess'}</p>
      <div class="sc-word">${esc(t.text || '???')}</div>
      <canvas id="scpad" class="sc-pad" width="1000" height="750" data-edit="1" aria-label="Sketch pad. Draw with your finger."></canvas>
      <div class="sc-colors">${COLORS.map((c, i) => `<button class="sc-color${pad.color === i ? ' on' : ''}${i === 7 ? ' eraser' : ''}" style="--ink:${c}" data-a="sccolor" data-v="${i}" aria-label="${i === 7 ? 'Eraser' : 'Color ' + (i + 1)}"></button>`).join('')}</div>
      <div class="sc-tools">${WIDTHS.map((w, i) => `<button class="sc-width${pad.width === i ? ' on' : ''}" data-a="scwidth" data-v="${i}" aria-label="${['Thin', 'Medium', 'Thick'][i]}"><i style="width:${[6, 11, 18][i]}px;height:${[6, 11, 18][i]}px"></i></button>`).join('')}
        <button class="sc-width" data-a="scundo" aria-label="Undo">↩︎</button><button class="sc-width" data-a="scclear" aria-label="Clear">🗑</button></div>
      <button class="btn" data-a="scdone" ${pad.strokes.length ? '' : 'disabled'}>Done! Pass it on</button>`;
  }
  return `${head}<div class="say">What is this?</div>
    <canvas id="scview" class="sc-pad" width="1000" height="750" aria-label="The drawing to guess"></canvas>
    <input class="field sc-guess" id="scguess" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Your guess" enterkeyhint="send">
    <button class="btn" data-a="scsend">Send my guess</button>`;
}

function pickScreen(st, me) {
  const b = st.current;
  if (!b) return `<div class="say">Watch the TV!</div>`;
  if (b.favorite != null && b.favorite >= 0) {
    const pg = b.pages[b.favorite];
    return `<cc-char class="big" av="${avOf(st, pg?.by)}" mood="happy"></cc-char><div class="say">⭐️ ${esc(nameOf(st, pg?.by))} gets +2!</div>
      ${b.survived ? '<div class="say small">It made it home! Everyone in this chain gets +1.</div>' : ''}`;
  }
  if (b.owner !== me) {
    return `<cc-char class="big" av="${avOf(st, b.owner)}" mood="wow"></cc-char><div class="say">${esc(nameOf(st, b.owner))} is picking a favorite…</div>
      ${b.survived ? '<div class="say small">It made it home! Everyone in this chain gets +1.</div>' : ''}`;
  }
  return `<div class="say">Pick your favorite page</div><p class="fhint">Its maker gets 2 points. The TV shows them all.</p>
    <div class="sc-pages">${b.pages.map((p, i) => {
      const mine = p.by === me;
      return `<button class="sc-page${p.kind === 'guess' ? ' guess' : ''}" data-a="scfav" data-v="${i}" ${mine ? 'disabled' : ''}>
        <b>${i + 1}</b><span>${p.kind === 'draw' ? `✏️ ${esc(nameOf(st, p.by))}’s drawing` : `💭 ${esc(nameOf(st, p.by))}: “${esc(p.text || '???')}”`}</span></button>`;
    }).join('')}</div>`;
}

// ---- Drawing ----

function paint(canvas, strokes) {
  const c = canvas.getContext('2d');
  c.fillStyle = PAPER; c.fillRect(0, 0, 1000, 750);
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const s of strokes) {
    const pts = s.pts;
    if (!pts.length) continue;
    c.strokeStyle = c.fillStyle = COLORS[s.c] || COLORS[0];
    c.lineWidth = WIDTHS[s.w] ?? WIDTHS[1];
    if (pts.length === 1) { c.beginPath(); c.arc(pts[0][0], pts[0][1], c.lineWidth / 2, 0, Math.PI * 2); c.fill(); continue; }
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.quadraticCurveTo(pts[i - 1][0], pts[i - 1][1], (pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2);
    const l = pts[pts.length - 1]; c.lineTo(l[0], l[1]); c.stroke();
  }
}

function parse(json) {
  try { return (JSON.parse(json || '[]') || []).filter(a => Array.isArray(a) && a.length >= 4).map(a => {
    const pts = []; for (let k = 2; k + 1 < a.length; k += 2) pts.push([a[k], a[k + 1]]);
    return { c: a[0], w: a[1], pts };
  }); } catch (e) { return []; }
}
const encode = (strokes) => strokes.map(s => [s.c, s.w, ...s.pts.flatMap(p => [Math.round(p[0]), Math.round(p[1])])]);

/** After the page redraws: paint the pads, hook up the finger, and put a half-typed guess back. */
export function mount(root, st, onChange, guessAt) {
  const view = root.querySelector('#scview');
  if (view) paint(view, parse(task?.drawing));
  const guess = root.querySelector('#scguess');
  if (guess && guess.value !== pad.guess) guess.value = pad.guess;
  if (guess && guessAt != null) { guess.focus(); try { guess.setSelectionRange(guessAt, guessAt); } catch (e) {} }
  changed = onChange;
  const cv = root.querySelector('#scpad');
  if (!cv) return;
  paint(cv, pad.strokes.concat(pad.live ? [pad.live] : []));
  // Stop the phone's own long-press (text selection, magnifier, menus) from taking over a finger that's holding still.
  cv.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    // One finger draws at a time: a second finger or a resting palm must not join its line.
    if (pad.live || points() >= MAX_POINTS) return;
    const p = spot(cv, e);
    if (!p) return;
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    pad.finger = e.pointerId;
    pad.live = { c: pad.color, w: pad.width, pts: [p] };
    paint(cv, pad.strokes.concat([pad.live]));
  });
  listen();
}

/** Where a touch is on the 1000 × 750 page, or null if the pad isn't on the screen (it has no size then). */
function spot(cv, e) {
  const r = cv.getBoundingClientRect();
  if (!cv.isConnected || r.width < 1 || r.height < 1) return null;
  return [Math.max(0, Math.min(1000, (e.clientX - r.left) / r.width * 1000)), Math.max(0, Math.min(750, (e.clientY - r.top) / r.height * 750))];
}

/** Moves and lifts are heard on the whole page, so a stroke always finishes, even off the edge of the pad. */
let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  window.addEventListener('pointermove', e => {
    const cv = document.getElementById('scpad');
    if (!pad.live || e.pointerId !== pad.finger || !cv) return;
    const p = spot(cv, e), l = pad.live.pts[pad.live.pts.length - 1];
    if (!p || points() >= MAX_POINTS || Math.hypot(p[0] - l[0], p[1] - l[1]) < 5) return;
    pad.live.pts.push(p);
    paint(cv, pad.strokes.concat([pad.live]));
  });
  const end = e => {
    if (!pad.live || e.pointerId !== pad.finger) return;
    pad.strokes.push(pad.live);
    pad.live = null;
    changed?.(); // catch up on anything that waited for the finger to lift
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
}

/** A finger is on the pad. Redrawing the page now would pull the pad out from under it, so the page waits. */
export function drawing(st, me, code) {
  return !!pad.live && st?.phase === 'sketch' && keyOf(st, code) === pad.key && !finished(st, me) && !!document.getElementById('scpad');
}

/** Keeps the clock and the waiting count fresh without redrawing the pad, and sends a page again if the host missed it. */
export function tickClock(st, me, send) {
  if (st?.game !== 'scribble' || st.phase !== 'sketch') return;
  const el = document.getElementById('scclock');
  const left = st.closing ? 0 : secondsLeft(st), mine = st.seats.includes(me) && !finished(st, me);
  if (el) { const s = left + 's'; if (el.textContent !== s) el.textContent = s; el.classList.toggle('sc-hurry', mine && left <= 5); }
  // The TV beeps through the last five seconds. A phone that still has the page buzzes along.
  if (mine && st.running && left > 0 && left <= 5) { const b = `${st.round}-${st.step}-${left}`; if (b !== buzzed) { buzzed = b; try { navigator.vibrate?.(20); } catch (e) {} } }
  if (mine && !st.paused && (st.closing || (st.running && left === 0))) handIn(st, me, send);
  const w = document.getElementById('scwait');
  if (w) w.textContent = waitText(st);
  if (pad.sent && pad.sent === pad.key && pad.payload && !st.done?.includes(me) && Date.now() - pad.sentAt > (st.closing ? 1000 : 3000) && st.step === pad.payload.step && st.round === pad.payload.round) {
    pad.sentAt = Date.now();
    send(pad.payload);
  }
}

/** Time's up: whatever is drawn or typed goes in as it is, so an unfinished page is never swapped for a blank one. */
function handIn(st, me, send) {
  const k = keyOf(st, st.code);
  if (!k || k !== pad.key) return;
  const el = document.getElementById('scguess');
  if (el) pad.guess = el.value;
  if (pad.live) { pad.strokes.push(pad.live); pad.live = null; } // a line the finger is still drawing counts too
  pad.payload = { t: 'page', pid: me, step: st.step, round: st.round, ...(task.kind === 'draw' ? { draw: encode(pad.strokes) } : { text: pad.guess.trim().slice(0, 40) }) };
  pad.sent = k; pad.sentAt = Date.now();
  send(pad.payload);
  changed?.();
}

export function typed(el) { if (el.id === 'scguess') { pad.guess = el.value; return true; } return false; }

// ---- Moves ----

export function act(action, v, st, me, code, send, toast) {
  fresh(st, code);
  const k = keyOf(st, code);
  switch (action) {
    case 'sccolor': pad.color = Math.max(0, Math.min(7, Number(v) || 0)); return true;
    case 'scwidth': pad.width = Math.max(0, Math.min(2, Number(v) || 0)); return true;
    case 'scundo': pad.strokes.pop(); repaint(); return pad.strokes.length === 0;
    case 'scclear': pad.strokes = []; repaint(); return true;
    case 'scdone': {
      if (st.phase !== 'sketch' || !k || task.kind !== 'draw' || !pad.strokes.length || finished(st, me)) return false;
      pad.payload = { t: 'page', pid: me, step: st.step, round: st.round, draw: encode(pad.strokes) };
      pad.sent = k; pad.sentAt = Date.now();
      send(pad.payload);
      return true;
    }
    case 'scsend': {
      const el = document.getElementById('scguess');
      if (el) pad.guess = el.value;
      const text = pad.guess.trim();
      if (st.phase !== 'sketch' || !k || task.kind !== 'guess' || finished(st, me)) return false;
      if (!text) { toast?.('Type a guess first.'); return false; }
      pad.payload = { t: 'page', pid: me, step: st.step, round: st.round, text: text.slice(0, 40) };
      pad.sent = k; pad.sentAt = Date.now();
      send(pad.payload);
      return true;
    }
    case 'scfav': {
      const b = st.current, i = Number(v);
      if (st.phase !== 'pick' || !b || b.owner !== me || b.favorite != null || !b.pages[i] || b.pages[i].by === me) return false;
      send({ t: 'fav', pid: me, page: i });
      return true;
    }
  }
  return false;
}

function repaint() { const cv = document.getElementById('scpad'); if (cv) paint(cv, pad.strokes); }

// ---- What just happened ----

export function news(st, me) {
  const events = st.events || [];
  const top = events.reduce((m, e) => Math.max(m, e.id), 0);
  if (seenEvent == null || top < seenEvent) { seenEvent = top; return []; }
  const out = [];
  for (const e of events) {
    if (e.id <= seenEvent || e.ago > 5000) continue;
    if (e.k === 'timeup' && st.seats.includes(me) && !st.done?.includes(me)) out.push({ text: 'Time’s up! Passing on what you’ve got.' });
    if (e.k === 'fav' && e.pid === me) out.push({ text: 'Your page got picked! +2', good: true, party: true });
    if (e.k === 'survived' && st.current?.pages?.some(p => p.by === me)) out.push({ text: 'Your chain made it home! +1', good: true });
  }
  seenEvent = top;
  return out;
}

export function reset() { seenEvent = null; }
