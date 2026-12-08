// How rooms work. The app's Room.swift and RoomChannel.swift do the same thing, so keep them in sync.
// The host is the source of truth. Everyone in a room passes messages {t: <type>, ...} through a relay.
// There are two relays:
//  - Cloudflare (CouchCrowd/server/rooms): wss://couchcrowd.tv/api/room/<CODE>. App build 14 and later, and web hosts.
//  - Supabase Realtime broadcast channel "bp-<CODE>", event "m". App builds 1–13, which people may still have.
// A player's phone can't tell which one the host uses, so it listens on both until the host turns up on one.
export const SB_URL = 'https://ngqszundkzgfjzybxoey.supabase.co';
export const SB_KEY = 'sb_publishable_LbOwXiTSW624JK01LeGYBw_dWge6qS0'; // public, browser-safe key
export const MAX_PLAYERS = 12;
const CODE_ABC = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels → no accidental words

/** Where these pages live: '/couchcrowd' on chris-mitton.com, '' on couchcrowd.tv (its own domain). */
export const BASE = location.pathname.startsWith('/couchcrowd') ? '/couchcrowd' : '';
/** What people type in, and where the QR code goes. */
export const JOIN_HOST = location.host.replace(/^www\./, '') + BASE;
export const joinURL = code => `${location.origin}${BASE}/join/?r=${code}`;

export const newId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const newCode = () => Array.from({ length: 4 }, () => CODE_ABC[Math.floor(Math.random() * CODE_ABC.length)]).join('');
export const cleanCode = s => String(s ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Saved data that never throws, such as in private windows. */
export const store = (area = 'localStorage') => ({
  get(k) { try { return JSON.parse(window[area].getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { window[area].setItem(k, JSON.stringify(v)); } catch (e) {} },
});

/** The Cloudflare relay. A page opened from this Mac can point at a local copy with ?rooms=ws://localhost:8799 */
const ROOMS = (q => q && /^ws:\/\/localhost:\d+$/.test(q) ? q : 'wss://couchcrowd.tv')(new URLSearchParams(location.search).get('rooms'));
/** Couch Crowd's server (same place): POST {API}/ballpark is Ballpark's question library. */
export const API = ROOMS.replace(/^ws/, 'http') + '/api';

/**
 * Join a room. Returns {send, close, presence}.
 * onStatus gets 'SUBSCRIBED' when connected (again each time one more relay connects, before the host is found).
 * onPresence gets {presenceKey: [{role}], ...}.
 */
export function openRoom(code, opts) {
  if (opts.presenceMeta?.role === 'host') return cloudflareRoom(code, opts);
  let pinned = null;
  const up = {};
  const relays = {};
  const pin = name => {
    if (pinned) return;
    pinned = name;
    for (const [other, r] of Object.entries(relays)) if (other !== name) r.close();
    if (!up[name]) safely(opts.onStatus, 'CLOSED');
  };
  const hooks = name => ({
    ...opts,
    onMsg: m => { if (!pinned || pinned === name) safely(opts.onMsg, m); },
    onPresence: state => {
      if (!pinned && Object.values(state).some(metas => metas.some(x => x.role === 'host'))) pin(name);
      if (pinned === name) safely(opts.onPresence, state);
    },
    onStatus: s => {
      const was = Object.values(up).some(Boolean);
      up[name] = s === 'SUBSCRIBED';
      if (pinned) { if (pinned === name) safely(opts.onStatus, s); return; }
      if (up[name]) safely(opts.onStatus, 'SUBSCRIBED');              // say hello on this relay too
      else if (was && !Object.values(up).some(Boolean)) safely(opts.onStatus, s);
    },
  });
  relays.cf = cloudflareRoom(code, hooks('cf'));
  relays.sb = supabaseRoom(code, hooks('sb'));
  const live = () => pinned ? [relays[pinned]] : Object.values(relays);
  return {
    send: payload => { for (const r of live()) r.send(payload); },
    close: () => { for (const r of Object.values(relays)) r.close(); },
    presence: () => pinned ? relays[pinned].presence() : {},
  };
}

const safely = (fn, x) => { try { fn?.(x); } catch (e) { console.error(e); } };

function cloudflareRoom(code, { presenceKey, presenceMeta, onMsg, onPresence, onStatus }) {
  let ws = null, closed = false, delay = 1000, retry = null, state = {};
  const go = () => {
    retry = null;
    if (closed || ws) return;
    const role = presenceMeta?.role || 'player';
    const s = ws = new WebSocket(`${ROOMS}/api/room/${code}?key=${encodeURIComponent(presenceKey)}&role=${role}`);
    let waiting = false, beat = null;
    s.onopen = () => {
      delay = 1000;
      safely(onStatus, 'SUBSCRIBED');
      // If a ping goes unanswered for 20 seconds the connection is dead: start again.
      beat = setInterval(() => { if (waiting) return s.close(); waiting = true; try { s.send('ping'); } catch (e) {} }, 20000);
    };
    s.onmessage = e => {
      if (e.data === 'pong') { waiting = false; return; }
      let f; try { f = JSON.parse(e.data); } catch (err) { return; }
      if ('m' in f) safely(onMsg, f.m);
      else if (f.p) { state = Object.fromEntries(Object.entries(f.p).map(([k, r]) => [k, [{ role: r }]])); safely(onPresence, state); }
    };
    s.onclose = () => {
      clearInterval(beat);
      if (ws !== s) return;
      ws = null; state = {};
      if (closed) return;
      safely(onStatus, 'CLOSED');
      retry = setTimeout(go, delay);
      delay = Math.min(delay * 1.7, 10000);
    };
  };
  // Phones drop sockets in the background; reconnect as soon as the page is back.
  const back = () => { if (document.visibilityState === 'visible' && !ws && !closed) { clearTimeout(retry); go(); } };
  document.addEventListener('visibilitychange', back);
  go();
  return {
    send: payload => { if (ws?.readyState === 1) ws.send(JSON.stringify({ m: payload })); },
    close: () => { closed = true; clearTimeout(retry); document.removeEventListener('visibilitychange', back); const s = ws; ws = null; s?.close(); },
    presence: () => state,
  };
}

let client;
function supabaseRoom(code, { presenceKey, presenceMeta, onMsg, onPresence, onStatus }) {
  client ??= window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: false, autoRefreshToken: false }, realtime: { params: { eventsPerSecond: 30 } } });
  const ch = client.channel('bp-' + code, { config: { broadcast: { self: false, ack: false }, presence: { key: presenceKey } } });
  ch.on('broadcast', { event: 'm' }, ({ payload }) => safely(onMsg, payload));
  ch.on('presence', { event: 'sync' }, () => safely(onPresence, ch.presenceState()));
  ch.subscribe(async status => {
    safely(onStatus, status);
    if (status === 'SUBSCRIBED' && presenceMeta) { try { await ch.track(presenceMeta); } catch (e) {} }
  });
  return {
    send: payload => ch.send({ type: 'broadcast', event: 'm', payload }),
    close: () => client.removeChannel(ch),
    presence: () => ch.presenceState(),
  };
}

/** Keeps the screen on while the page is visible. Browsers want this to start from a click or key press. */
export function keepAwake() {
  let lock = null;
  const ask = async () => {
    if (lock || !navigator.wakeLock || document.visibilityState !== 'visible') return;
    try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch (e) {}
  };
  for (const ev of ['click', 'keydown', 'visibilitychange']) document.addEventListener(ev, ask);
}
