// How rooms work. The app's Room.swift and RoomChannel.swift do the same thing, so keep them in sync.
// The host is the source of truth. Everyone talks over one Supabase Realtime broadcast channel
// per room ("bp-<CODE>"). Every message is event "m" with payload {t: <type>, ...}.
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

let client;
/** Join a room channel. Returns {send, close, presence}. */
export function openRoom(code, { presenceKey, presenceMeta, onMsg, onPresence, onStatus }) {
  client ??= window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: false, autoRefreshToken: false }, realtime: { params: { eventsPerSecond: 30 } } });
  const ch = client.channel('bp-' + code, { config: { broadcast: { self: false, ack: false }, presence: { key: presenceKey } } });
  const safely = (fn, x) => { try { fn?.(x); } catch (e) { console.error(e); } };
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
