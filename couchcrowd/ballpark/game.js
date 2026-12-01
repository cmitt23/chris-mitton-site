// The whole Ballpark game. It has no timers of its own: call tick() often.
// Same rules and message format as the app's BallparkGame.swift, so keep them in sync.
// Things for the page to do (sounds, notices, reporting a play) collect in `effects`.
import { MAX_PLAYERS, newCode } from '../kit/room.js';
import { CAST } from '../kit/cast.js';
import { GENRE_KEYS } from './data.js';
import { RevealPlan, buildSlots, scoreRound, trackStats, computeAwards } from './rules.js';

const ALL_IN_DELAY = 1400, TIME_UP_DELAY = 1500;
export const isLibrary = id => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(String(id));
export const defaultSettings = () => ({ target: 22, targetTouched: false, timer: 45, betTimer: 30, bonus: true, noOver: true, ai: true, auto: true, genres: GENRE_KEYS.slice() });
const rate = n => 1 / (0.45 * n + 0.6) + 0.6;

export class Game {
  constructor(saved = {}) {
    Object.assign(this, {
      code: newCode(), phase: 'lobby', settings: defaultSettings(), players: [], queue: [], usedIds: [], usedTexts: [], recentGenres: [],
      pos: 0, round: null, previousScores: {}, stats: {}, awards: {}, endStage: 'podium', paused: false, pausedAt: null, phaseStarted: 0,
      autoAt: null, autoLeft: null, advanceAt: null,
      revealed: false, // whether the answer has landed on the TV. Phones aren't told it before then.
      hops: 0, lastBeep: 0,
      seq: 0, // phones ignore older numbers within a phase, so this has to survive a refresh
    }, saved);
    this.online = new Set(saved.online ?? []);
    this.effects = [];
  }
  toJSON() { const { online, effects, ...rest } = this; return rest; }
  /** A copy for the scene-change animation. */
  snapshot() { const g = new Game(JSON.parse(JSON.stringify({ ...this.toJSON(), queue: [] }))); g.online = new Set(this.online); return g; }
  sound(cue) { this.effects.push({ sound: cue }); }
  notice(to, code) { this.effects.push({ notice: { to, code } }); }

  // ---- Reading ----

  get scene() { return this.phase === 'lobby' || this.phase === 'scores' ? this.phase : this.phase === 'end' ? this.endStage : 'play' + this.pos; }
  player(id) { return this.players.find(p => p.id === id); }
  isOnline(id) { return this.online.has(id); }
  get isBonus() { return this.settings.bonus && (this.pos + 1) % 5 === 0; }
  get points() { return this.isBonus ? 2 : 1; }
  /** Highest score first; ties keep join order. */
  get ranked() { return [...this.players].sort((a, b) => b.score - a.score); }
  rank(p) { return 1 + this.players.filter(x => x.score > p.score).length; }
  get winner() { const r = this.ranked; return r.length && r[0].score >= this.settings.target && (r.length < 2 || r[1].score < r[0].score) ? r[0] : null; }
  get isTiedAtTop() { const r = this.ranked; return r.length > 1 && r[0].score >= this.settings.target && r[1].score === r[0].score; }
  get estimate() { const rounds = Math.round(this.settings.target / rate(Math.max(this.players.length, 2))); return { rounds, minutes: Math.round(rounds * 2 / 5) * 5 }; }
  get canStart() { return this.players.length >= 2; }
  get timed() { return this.phase === 'question' || this.phase === 'bet'; }
  /** Seconds into this phase. Pausing stops this clock too, so the show freezes. */
  phaseTime(now = Date.now()) { return ((this.paused ? this.pausedAt ?? now : now) - this.phaseStarted) / 1000; }
  get revealPlan() { return this.phase === 'reveal' && this.round ? new RevealPlan(this.round.slots ?? [], this.round.q) : null; }
  /** New points stay hidden until the answer lands. */
  shownScore(p) { return this.phase === 'reveal' && !this.revealed ? this.previousScores[p.id] ?? p.score : p.score; }
  isOpen(now = Date.now()) { const r = this.round; return !!r && this.timed && !r.timeUp && (!r.ends || now < r.ends); }
  /** Milliseconds left, or null if there's no timer. */
  timeLeft(now = Date.now()) {
    if (!this.timed || !this.round) return null;
    return this.round.ends ? Math.max(0, this.round.ends - now) : this.round.pausedLeft ?? null;
  }

  // ---- Messages from phones ----

  receive(m, now = Date.now()) {
    const pid = m?.pid;
    if (typeof pid !== 'string' || !pid || pid.length > 40 || pid in {}) return; // IDs like "constructor" would break lookups
    if (m.t === 'join') return this.join(pid, m.name, m.av);
    if (!this.player(pid)) return this.notice(pid, 'gone');
    const r = this.round;
    if (m.round !== this.pos + 1 || !this.isOpen(now)) return;
    if (m.t === 'guess' && this.phase === 'question') {
      const v = Number(m.value);
      if (m.value == null || !isFinite(v) || v < 0 || v >= 1e16) return;
      const first = !(pid in r.guesses);
      r.first ??= pid;
      r.guesses[pid] = v;
      if (first) this.sound('pop');
      this.checkAllIn(now);
    } else if (m.t === 'bet' && this.phase === 'bet' && r.slots.some(s => s.key === m.key)) {
      const first = !(pid in r.bets);
      r.bets[pid] = m.key;
      if (first) this.sound('coin');
      this.checkAllIn(now);
    }
  }

  join(id, rawName, rawAv) {
    const name = String(rawName ?? '').trim().slice(0, 14), taken = i => this.players.some(p => p.av === i && p.id !== id);
    let av = Math.max(0, Math.min(CAST.length - 1, parseInt(rawAv) || 0));
    const p = this.player(id);
    if (p) {
      if (taken(av)) { this.notice(id, 'avTaken'); av = p.av; }
      Object.assign(p, { name, av });
    } else {
      if (this.players.length >= MAX_PLAYERS) return this.notice(id, 'full');
      if (taken(av)) { av = CAST.findIndex((_, i) => !taken(i)); this.notice(id, 'avSwapped'); }
      // Latecomers start level with last place, so joining mid-game is still fun.
      const score = ['lobby', 'end'].includes(this.phase) || !this.players.length ? 0 : Math.min(...this.players.map(x => this.shownScore(x)));
      this.players.push({ id, name, av, score });
      if (this.phase === 'reveal') this.previousScores[id] = score;
      this.sound('pop');
      this.autoTarget();
      if (!this.round?.timeUp) this.advanceAt = null; // let the newcomer answer
    }
    this.online.add(id);
  }

  checkAllIn(now = Date.now()) {
    const r = this.round;
    if (!r || this.paused || r.timeUp || !this.timed) return;
    this.advanceAt = null;
    const active = this.players.filter(p => this.isOnline(p.id)), answers = this.phase === 'question' ? r.guesses : r.bets;
    if (active.length && active.every(p => p.id in answers)) this.advanceAt = now + ALL_IN_DELAY;
  }

  // ---- Host actions ----

  kick(id) {
    this.players = this.players.filter(p => p.id !== id);
    this.online.delete(id);
    this.notice(id, 'kicked');
    this.autoTarget();
    this.checkAllIn();
  }
  autoTarget() {
    if (this.phase === 'lobby' && !this.settings.targetTouched) this.settings.target = Math.max(5, Math.min(40, Math.round(25 * rate(Math.max(this.players.length, 2)))));
  }
  changeTarget(d) { this.settings.target = Math.max(3, Math.min(60, this.settings.target + d)); this.settings.targetTouched = true; }
  adjustScore(id, d) { const p = this.player(id); if (p) p.score = Math.max(0, p.score + d); }
  addTime(seconds, now = Date.now()) {
    const r = this.round;
    if (this.paused || !r?.ends || r.timeUp) return;
    r.ends = Math.max(now + 3000, r.ends + seconds * 1000);
    r.total = Math.max(3, Math.round((r.ends - now) / 1000), r.total + seconds);
  }
  /** Moves to a new question without scoring this one. */
  skip(now = Date.now()) { if (this.timed) { const q = this.takeNext(); if (q) { this.pos++; this.begin(q, now); } } }

  /** Returns false and stays put if there are no questions to ask. */
  start(now = Date.now()) {
    if (!this.canStart || !['lobby', 'end'].includes(this.phase)) return false;
    const used = [this.usedIds, this.usedTexts];
    [this.usedIds, this.usedTexts] = [[], []];
    const q = this.takeNext();
    if (!q) { [this.usedIds, this.usedTexts] = used; return false; }
    for (const p of this.players) p.score = 0;
    Object.assign(this, { pos: 0, previousScores: {}, stats: {}, awards: {}, paused: false });
    this.begin(q, now);
    return true;
  }

  /** The big button: whatever comes next. */
  primary(now = Date.now()) {
    if (this.phase === 'lobby') this.start(now);
    else if (this.phase === 'question') this.toBet(now);
    else if (this.phase === 'bet') this.toReveal(now);
    else if (this.phase === 'reveal') {
      if (this.revealed) return this.toScores(now);
      this.phaseStarted = now - this.revealPlan.landing * 1000; // first press skips to the answer
      if (this.paused) this.pausedAt = now;
      this.scheduleAuto(RevealPlan.CELEBRATION + RevealPlan.FACT, now);
      this.land();
    } else if (this.phase === 'scores') this.next(now);
    else if (this.endStage === 'podium') this.showAwards(now);
    else this.start(now);
  }

  backToLobby(now = Date.now()) {
    for (const p of this.players) p.score = 0;
    Object.assign(this, { round: null, paused: false, pos: 0 });
    this.go('lobby', now);
    this.autoTarget();
  }

  setPaused(on, now = Date.now()) {
    if (this.phase === 'lobby' || on === this.paused) return;
    const r = this.round;
    this.paused = on;
    if (on) {
      this.pausedAt = now;
      if (r?.ends && this.timed) { r.pausedLeft = Math.max(2000, r.ends - now); r.ends = null; }
      if (!r?.timeUp) this.advanceAt = null; // time already ran out: the round moves on normally after resuming
      if (this.autoAt) { this.autoLeft = (this.autoAt - now) / 1000; this.autoAt = null; }
    } else {
      if (this.pausedAt) this.phaseStarted += now - this.pausedAt;
      this.pausedAt = null;
      if (r?.pausedLeft) Object.assign(r, { ends: now + r.pausedLeft, pausedLeft: null, timeUp: false }), this.advanceAt = null;
      if (this.autoLeft !== null) { if (this.settings.auto) this.autoAt = now + Math.max(2, this.autoLeft) * 1000; this.autoLeft = null; }
      this.checkAllIn(now);
    }
  }
  setHandsFree(on, now = Date.now()) {
    this.settings.auto = on;
    if (!on) { this.autoAt = null; this.autoLeft = null; }
    else if (!this.paused && !this.autoAt && (['reveal', 'scores'].includes(this.phase) || (this.phase === 'end' && this.endStage === 'podium'))) this.scheduleAuto(8, now);
  }

  // ---- Clock ----

  /** Returns true if something changed. */
  tick(now = Date.now()) {
    if (this.paused) return false;
    const r = this.round;
    if (this.advanceAt && now >= this.advanceAt) {
      this.advanceAt = null;
      if (this.phase === 'question') { this.toBet(now); return true; }
      if (this.phase === 'bet') { this.toReveal(now); return true; }
    }
    if (this.timed && r?.ends && now >= r.ends && !r.timeUp) {
      r.timeUp = true;
      this.advanceAt = now + TIME_UP_DELAY;
      this.sound('buzz');
      return true;
    }
    if (this.phase === 'reveal' && !this.revealed && r) {
      const t = this.phaseTime(now), plan = this.revealPlan;
      if (t >= plan.landing) { this.land(); return true; }
      const n = plan.passed(t);
      if (n > this.hops) { this.hops = n; this.effects.push({ hop: n }); return true; }
    }
    const left = this.timeLeft(now);
    if (left !== null && !r.timeUp && left > 0 && left <= 5000 && Math.ceil(left / 1000) !== this.lastBeep) {
      this.lastBeep = Math.ceil(left / 1000);
      this.sound('tick');
      return true;
    }
    if (this.autoAt && now >= this.autoAt) {
      this.autoAt = null;
      if (this.phase === 'reveal') this.toScores(now);
      else if (this.phase === 'scores') this.next(now);
      else if (this.phase === 'end' && this.endStage === 'podium') this.showAwards(now);
      return true;
    }
    return false;
  }
  land() {
    this.revealed = true;
    this.sound('slam');
    this.sound(Object.keys(this.round.res.gains).length ? 'score' : 'sad');
  }
  scheduleAuto(seconds, now) {
    this.autoLeft = this.paused ? seconds : null;
    this.autoAt = this.settings.auto && !this.paused ? now + seconds * 1000 : null;
  }

  // ---- Flow ----

  go(phase, now) {
    Object.assign(this, { advanceAt: null, autoAt: null, autoLeft: null, hops: 0, lastBeep: 0, revealed: phase !== 'reveal', phase, phaseStarted: now, pausedAt: this.paused ? now : null });
  }
  begin(q, now) {
    this.usedIds.push(q.id);
    this.usedTexts.push(q.q);
    this.round = { q, guesses: {}, bets: {}, slots: null, res: null, first: null, flagged: false };
    this.startClock(this.settings.timer, 1500, now);
    this.go('question', now);
    this.sound('whoosh');
  }
  /** If the host skips ahead while paused, the new countdown starts out paused too. */
  startClock(seconds, grace, now) {
    const length = seconds > 0 ? seconds * 1000 + grace : null;
    Object.assign(this.round, { total: seconds, timeUp: false, ends: this.paused || !length ? null : now + length, pausedLeft: this.paused ? length : null });
  }
  toBet(now) {
    const r = this.round;
    r.slots = buildSlots(r.guesses, this.settings.noOver);
    if (!r.slots.length) return this.toReveal(now);
    this.startClock(this.settings.betTimer, 1000, now);
    this.go('bet', now);
    this.sound('coin');
  }
  toReveal(now) {
    const r = this.round;
    r.slots ??= buildSlots(r.guesses, this.settings.noOver);
    r.res = scoreRound(r.slots, r.bets, r.q.a, this.settings.noOver, this.points);
    r.ends = r.pausedLeft = null;
    this.previousScores = Object.fromEntries(this.players.map(p => [p.id, p.score]));
    for (const p of this.players) p.score += r.res.gains[p.id] ?? 0;
    trackStats(r, this.players, this.stats);
    this.go('reveal', now);
    this.scheduleAuto(this.revealPlan.landing + RevealPlan.CELEBRATION + RevealPlan.FACT, now);
    this.sound('drum');
    if (isLibrary(r.q.id)) this.effects.push({ played: { questionId: r.q.id, guesses: Object.values(r.guesses) } });
  }
  toScores(now) {
    this.go('scores', now);
    this.scheduleAuto(8, now);
    this.sound(this.winner ? 'fanfare' : Object.keys(this.round.res.gains).length ? 'score' : 'sad');
  }
  next(now) {
    const q = this.winner ? null : this.takeNext();
    if (q) { this.pos++; return this.begin(q, now); }
    this.awards = computeAwards(this.players, this.stats);
    this.endStage = 'podium';
    this.go('end', now);
    this.scheduleAuto(10, now);
    this.sound('fanfare');
  }
  showAwards(now) { this.go('end', now); this.endStage = 'awards'; this.sound('fanfare'); }

  // ---- Questions ----

  get wantedQueue() { return ['lobby', 'end'].includes(this.phase) ? Math.min(this.estimate.rounds + 3, 40) : 8; }
  enqueue(questions) {
    const seen = new Set([...this.queue.map(q => q.id), ...this.usedIds]);
    for (const q of questions) if (this.settings.genres.includes(q.c) && isFinite(q.a) && !seen.has(q.id)) { seen.add(q.id); this.queue.splice(Math.floor(Math.random() * (this.queue.length + 1)), 0, q); }
  }
  setGenres(genres) { this.settings.genres = genres; this.queue = this.queue.filter(q => genres.includes(q.c)); }
  takeNext() {
    const ok = q => this.settings.genres.includes(q.c) && !this.usedTexts.includes(q.q), recent = this.recentGenres.slice(-2);
    let i = this.queue.findIndex(q => ok(q) && !recent.includes(q.c));
    if (i < 0) i = this.queue.findIndex(ok);
    const q = i >= 0 ? this.queue.splice(i, 1)[0] : this.backup?.();
    if (q) this.recentGenres = [...this.recentGenres, q.c].slice(-3);
    return q ?? null;
  }

  // ---- What phones see ----

  /** Guesses stay secret until betting. The answer and new scores stay secret until the answer lands. */
  publicState(now = Date.now()) {
    const r = ['lobby', 'end'].includes(this.phase) ? null : this.round;
    // Until then, phones stay on the locked guess or bet screen.
    const hiding = this.phase === 'reveal' && !this.revealed, phase = hiding ? (r.slots.length ? 'bet' : 'question') : this.phase;
    const after = phase === 'reveal' || phase === 'scores', asking = phase === 'question', q = r?.q;
    const left = this.paused ? null : hiding ? 0 : this.timeLeft(now);
    return {
      t: 'state', seq: ++this.seq, code: this.code, phase, round: this.pos + 1, pts: this.points, bonus: this.isBonus,
      target: this.settings.target, noOver: this.settings.noOver,
      tv: true, // the board is on a big screen, so phones don't need to repeat the question
      players: this.players.map(p => ({ id: p.id, name: p.name, av: p.av, score: this.shownScore(p) })),
      answered: asking ? Object.keys(r.guesses) : [], betted: phase === 'bet' ? Object.keys(r.bets) : [],
      q: q ? { text: q.q, c: q.c, u: q.u, yr: !!q.yr } : null,
      left, total: left === null ? null : r.total * 1000 + (asking ? 1500 : 1000),
      slots: r && !asking ? r.slots : null, guesses: r && !asking ? r.guesses : null, bets: r && !asking ? r.bets : null,
      answer: q && after ? { a: q.a, ab: !!q.ab, yr: !!q.yr, u: q.u, f: q.f, src: q.src || '' } : null,
      res: after && r ? r.res : null,
      champ: phase === 'end' ? (this.winner ?? this.ranked[0])?.id ?? null : null,
      endStage: phase === 'end' ? this.endStage : null, awards: phase === 'end' && this.endStage === 'awards' ? this.awards : null,
      paused: this.paused,
    };
  }
}
