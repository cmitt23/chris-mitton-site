// Ballpark's scoring rules. The app's Scoring.swift, Numbers.swift, Awards.swift and RevealPlan.swift
// do the same thing, and its tests compare them, so keep them in sync.

/** Format a number for display; years have no comma. */
export function fmtNum(v, yr) {
  if (v == null || !isFinite(v)) return '—';
  if (yr) return String(Math.round(v));
  return Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/** Parse a typed guess: "1,234", "300m", "1.3 million", "2k", "$40". Returns a number or null. */
export function parseGuess(s) {
  const t = String(s ?? '').trim().toLowerCase().replace(/[,\s$]/g, '');
  const m = t.match(/^(\d*\.?\d+)(k|thousand|m|mil|million|b|bn|billion|t|trillion)?$/);
  if (!m) return null;
  const mult = { k: 1e3, thousand: 1e3, m: 1e6, mil: 1e6, million: 1e6, b: 1e9, bn: 1e9, billion: 1e9, t: 1e12, trillion: 1e12 }[m[2]] || 1;
  const v = parseFloat(m[1]) * mult;
  return isFinite(v) && v < 1e16 ? Math.round(v * 100) / 100 : null;
}

/** Guesses → board slots, sorted smallest → biggest. Equal guesses share a slot.
    With "no going over", an "all too high" slot comes first. */
export function buildSlots(guesses, noOver) {
  const by = new Map();
  for (const [pid, v] of Object.entries(guesses)) { if (!by.has(v)) by.set(v, []); by.get(v).push(pid); }
  const slots = [...by.entries()].sort((a, b) => a[0] - b[0]).map(([v, pids]) => ({ key: 'v' + v, value: v, pids }));
  if (noOver && slots.length) slots.unshift({ key: 'high', value: null, pids: [] });
  return slots;
}

/** Decide the round. Returns {winKeys, guessW, betW, gains}. */
export function scoreRound(slots, bets, answer, noOver, pts) {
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

/** Adds one round to the stats used for the end-of-game awards. */
export function trackStats(r, players, st){
  const q = r.q;
  const counts = {}; Object.values(r.bets).forEach(k => counts[k] = (counts[k] || 0) + 1);
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  const gv = Object.values(r.guesses), gmin = Math.min(...gv), gmax = Math.max(...gv), spread = gv.length > 1 && gmin !== gmax;
  players.forEach(p => {
    const s = st[p.id] || (st[p.id] = {gw:0, bw:0, exact:0, over:0, under:0, n:0, err:0, rn:0, wild:0, minOver:null, own:0, crowd:0, low:0, high:0, backed:0, first:0});
    ['low','high','backed','first'].forEach(k => s[k] = s[k] || 0);
    const g = r.guesses[p.id];
    if(g != null){
      s.n++; if(g === q.a) s.exact++;
      if(spread && g === gmin) s.low++; if(spread && g === gmax) s.high++;
      s.backed += Object.entries(r.bets).filter(([bp, k]) => bp !== p.id && k === 'v' + g).length;
      if(g > q.a) s.over++; else s.under++;
      if(!q.yr && g > 0 && q.a > 0){
        s.err += Math.abs(Math.log10(g / q.a)); s.rn++;
        if(g > q.a){ s.wild = Math.max(s.wild, g / q.a); const ov = (g - q.a) / q.a; if(s.minOver == null || ov < s.minOver) s.minOver = ov; }
      }
    }
    const b = r.bets[p.id];
    if(b){ const slot = (r.slots || []).find(x => x.key === b); if(slot && slot.pids.includes(p.id)) s.own++; if(top && b === top[0] && top[1] > 1) s.crowd++; }
    if(r.first === p.id) s.first++;
    if(r.res.guessW.includes(p.id)) s.gw++;
    if(r.res.betW.includes(p.id)) s.bw++;
  });
}
const pctTxt = x => x < 0.01 ? 'less than 1%' : Math.round(x * 100) + '%';
const AWARDS = [
  {e:'🎯', n:'Sharpshooter', v:s => s.gw, d:s => `${s.gw} winning guess${s.gw > 1 ? 'es' : ''}`},
  {e:'🪙', n:'Smart Money', v:s => s.bw, d:s => `${s.bw} bet${s.bw > 1 ? 's' : ''} cashed in`},
  {e:'💯', n:'Bullseye', v:s => s.exact, d:s => s.exact > 1 ? `Nailed ${s.exact} answers exactly` : 'Guessed an answer exactly!'},
  {e:'🧠', n:'Big Brain', v:s => s.rn >= 3 ? 1 / (s.err / s.rn + .01) : 0, d:() => 'Closest guesses on average'},
  {e:'😅', n:'Heartbreaker', v:s => s.minOver != null && s.minOver < .2 ? 1 / (s.minOver + 1e-6) : 0, d:s => `Went over by just ${pctTxt(s.minOver)}`},
  {e:'🚀', n:'Shoot for the Moon', v:s => s.wild >= 2 ? s.wild : 0, d:s => `Once guessed ${s.wild >= 10 ? Math.round(s.wild).toLocaleString('en-US') : s.wild.toFixed(1)}× too high`},
  {e:'🧲', n:'Fan Favorite', v:s => s.backed, d:s => `Others bet on their guesses ${s.backed}×`},
  {e:'⚡', n:'Quick Draw', v:s => s.first, d:s => `First guess in ${s.first} time${s.first > 1 ? 's' : ''}`},
  {e:'🤏', n:'Lowballer', v:s => s.low, d:s => `Lowest guess on the board ${s.low}×`},
  {e:'📈', n:'Highballer', v:s => s.high, d:s => `Highest guess on the board ${s.high}×`},
  {e:'🐺', n:'Lone Wolf', v:s => s.own, d:s => `Bet on their own guess ${s.own}×`},
  {e:'🐑', n:'Follow the Herd', v:s => s.crowd, d:s => `Bet with the crowd ${s.crowd}×`},
  {e:'🎲', n:'Daredevil', v:s => s.over, d:s => `Went over ${s.over} time${s.over > 1 ? 's' : ''}`},
  {e:'🐢', n:'Slow and Steady', v:s => s.under, d:s => `Stayed under ${s.under} time${s.under > 1 ? 's' : ''}`},
];
export function computeAwards(players, st){
  const out = {}, free = new Set(players.map(p => p.id));
  for(const a of AWARDS){
    let best = null, bv = 0;
    for(const id of free){ const s = st[id]; if(!s) continue; const v = a.v(s); if(v > bv){ bv = v; best = id; } }
    if(best){ out[best] = {e:a.e, n:a.n, d:a.d(st[best])}; free.delete(best); }
  }
  for(const id of free) out[id] = {e:'🎉', n:'Good Sport', d:'Brought the fun'};
  return out;
}

/** The big reveal: a number climbs past each guess in order, then lands on the answer.
    The TV, the sounds and the phones all follow this one timeline. Times are in seconds. */
export class RevealPlan {
  static INTRO = 1.3;
  static FINALE = 1.7;
  /** Celebration, then the fun fact, before the scoreboard. */
  static CELEBRATION = 5;
  static FACT = 7;

  constructor(slots, q) {
    this.answer = q.a;
    /** Guesses the number climbs past, smallest first. */
    this.stops = slots.filter(s => s.value != null && s.value <= q.a).map(s => s.value).sort((a, b) => a - b);
    this.start = q.yr ? (this.stops[0] ?? q.a) - 40 : Math.min(0, q.a);
    this.hop = this.stops.length ? Math.min(0.8, 4.8 / this.stops.length) : 0;
  }
  /** When the answer slams into place. */
  get landing() { return RevealPlan.INTRO + this.hop * this.stops.length + RevealPlan.FINALE; }
  /** How many guesses the number has climbed past so far. */
  passed(t) { return this.hop <= 0 || t < RevealPlan.INTRO ? 0 : Math.min(this.stops.length, Math.floor((t - RevealPlan.INTRO) / this.hop + 1e-6)); }
  value(t) {
    if (t >= this.landing) return this.answer;
    if (t <= RevealPlan.INTRO) return this.start;
    const n = this.passed(t), from = n ? this.stops[n - 1] : this.start, into = t - RevealPlan.INTRO - n * this.hop;
    if (n < this.stops.length) return from + (this.stops[n] - from) * (1 - (1 - Math.min(1, Math.max(0, into / this.hop))) ** 3);
    const k = Math.min(1, Math.max(0, into / RevealPlan.FINALE));
    return from + (this.answer - from) * (k * k * (3 - 2 * k)) * 0.97;
  }
}
