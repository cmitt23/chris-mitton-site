/* Ballpark Live — shared helpers for the TV (host) and phone (player) pages.
   The TV is the source of truth. Everyone talks over one Supabase Realtime
   broadcast channel per room ("bp-<CODE>"); every message is event "m" with
   payload {t: <type>, ...}. */

const SB_URL = 'https://ngqszundkzgfjzybxoey.supabase.co';
const SB_KEY = 'sb_publishable_LbOwXiTSW624JK01LeGYBw_dWge6qS0'; // public, browser-safe key
const MAX_PLAYERS = 12;
const CODE_ABC = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels → no accidental words

const sbClient = window.supabase.createClient(SB_URL, SB_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
  realtime: { params: { eventsPerSecond: 30 } }
});

/** Join a room channel. Returns {send, close}. */
function openRoom(code, { presenceKey, presenceMeta, onMsg, onPresence, onStatus }) {
  const ch = sbClient.channel('bp-' + code, {
    config: { broadcast: { self: false, ack: false }, presence: { key: presenceKey } }
  });
  ch.on('broadcast', { event: 'm' }, ({ payload }) => { try { onMsg && onMsg(payload); } catch (e) { console.error(e); } });
  ch.on('presence', { event: 'sync' }, () => { try { onPresence && onPresence(ch.presenceState()); } catch (e) { console.error(e); } });
  ch.subscribe(async status => {
    onStatus && onStatus(status);
    if (status === 'SUBSCRIBED' && presenceMeta) { try { await ch.track(presenceMeta); } catch (e) {} }
  });
  return {
    send: payload => ch.send({ type: 'broadcast', event: 'm', payload }),
    close: () => sbClient.removeChannel(ch),
    ch
  };
}

/** Call the ballpark question service (Supabase Edge Function). Never throws; returns {error} on failure. */
async function bpApi(body, timeoutMs = 180000) {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
    const r = await fetch(SB_URL + '/functions/v1/ballpark', { method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }, body: JSON.stringify(body) });
    clearTimeout(t);
    const j = await r.json().catch(() => ({}));
    return r.ok ? j : { error: j.error || ('Server error ' + r.status), limited: !!j.limited };
  } catch (e) { return { error: 'Could not reach the question server.' }; }
}

const newId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const newCode = () => Array.from({ length: 4 }, () => CODE_ABC[Math.floor(Math.random() * CODE_ABC.length)]).join('');
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Format a number for display; years have no comma. */
function fmtNum(v, yr) {
  if (v == null || !isFinite(v)) return '—';
  if (yr) return String(Math.round(v));
  return Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/** Parse a typed guess: "1,234", "300m", "1.3 million", "2k", "$40". Returns a number or null. */
function parseGuess(s) {
  const t = String(s ?? '').trim().toLowerCase().replace(/[,\s$]/g, '');
  const m = t.match(/^(\d*\.?\d+)(k|thousand|m|mil|million|b|bn|billion|t|trillion)?$/);
  if (!m) return null;
  const mult = { k: 1e3, thousand: 1e3, m: 1e6, mil: 1e6, million: 1e6, b: 1e9, bn: 1e9, billion: 1e9, t: 1e12, trillion: 1e12 }[m[2]] || 1;
  const v = parseFloat(m[1]) * mult;
  return isFinite(v) && v < 1e16 ? Math.round(v * 100) / 100 : null;
}

/** Guesses → board slots, sorted smallest → biggest. Equal guesses share a slot.
    With "no going over", an "all too high" slot comes first. */
function buildSlots(guesses, noOver) {
  const by = new Map();
  for (const [pid, v] of Object.entries(guesses)) { if (!by.has(v)) by.set(v, []); by.get(v).push(pid); }
  const slots = [...by.entries()].sort((a, b) => a[0] - b[0]).map(([v, pids]) => ({ key: 'v' + v, value: v, pids }));
  if (noOver && slots.length) slots.unshift({ key: 'high', value: null, pids: [] });
  return slots;
}

/** Decide the round. Returns {winKeys, guessW, betW, gains}. */
function scoreRound(slots, bets, answer, noOver, pts) {
  const real = slots.filter(s => s.key !== 'high');
  let winKeys = [];
  if (real.length) {
    if (noOver) {
      const under = real.filter(s => s.value <= answer);
      winKeys = under.length ? [under[under.length - 1].key] : ['high'];
    } else {
      const best = Math.min(...real.map(s => Math.abs(s.value - answer)));
      winKeys = real.filter(s => Math.abs(s.value - answer) === best).map(s => s.key);
    }
  }
  const guessW = slots.filter(s => winKeys.includes(s.key)).flatMap(s => s.pids);
  const betW = Object.entries(bets).filter(([, k]) => winKeys.includes(k)).map(([pid]) => pid);
  const gains = {};
  [...guessW, ...betW].forEach(pid => { gains[pid] = (gains[pid] || 0) + pts; });
  return { winKeys, guessW, betW, gains };
}
