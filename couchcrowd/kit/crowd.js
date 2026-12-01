// The Couch Crowd wrapper, which is the same for every game: the title, lobby, couch full of
// characters, join code, invite and pause screens, scene changes, podium and awards.
// A game extends CrowdShow and draws its own board in play(), in any style it likes.
// Ported from the shared parts of the app's BallparkShow.swift.
import * as E from './motion.js';
import { INK, mix, css, layer, stand } from './pixel.js';
import { animal, character } from './cast.js';
import { block } from './block.js';
import { words } from './words.js';
import * as P from './props.js';
import * as S from './scenery.js';
import { MAX_PLAYERS, JOIN_HOST, joinURL } from './room.js';

export const nameOf = p => (p.name || '').trim() || animal(p.av).name;
/** How long each award gets the spotlight, in seconds. */
export const AWARD_SECONDS = 3.6;

export function cheer(t, seed, height = 90) {
  const beat = E.mod(t * 1.9 + seed, 1), up = E.hop(beat), squash = beat < 0.1 || beat > 0.9 ? 0.12 : 0;
  return { face: 'happy', pose: 'up', jump: up * height, sx: 1 + squash, sy: 1 - squash + up * 0.06, angle: Math.sin(t * 5 + seed * 6) * 0.07 };
}

/** Remembers when things happened, so the TV can animate them. Times are in milliseconds. */
export class ShowLog {
  constructor() { Object.assign(this, { previous: null, wipedAt: -1e15, joined: {}, guessed: {}, bets: {}, oldSeats: [], seatsChanged: -1e15, inviting: false, inviteChanged: -1e15, pausedAt: null, current: null, started: false }); }

  /** Call after every change. `g` is the game, or null on the title screen. */
  observe(g, now = Date.now()) {
    const old = this.current;
    this.current = g ? g.snapshot() : null;
    if (this.started && (old?.scene ?? 'title') !== (g?.scene ?? 'title')) {
      Object.assign(this, { previous: old, wipedAt: now, guessed: {}, bets: {} });
    }
    this.started = true;
    if (!g) { Object.assign(this, { joined: {}, oldSeats: [], pausedAt: null }); return; }
    const ids = g.players.map(p => p.id), before = old ? old.players.map(p => p.id) : [];
    if (ids.join() !== before.join()) {
      // A resumed game's players are already seated. Only new arrivals drop in.
      for (const id of ids) this.joined[id] ??= old ? now : -1e15;
      for (const id of Object.keys(this.joined)) if (!ids.includes(id)) delete this.joined[id];
      this.oldSeats = before;
      this.seatsChanged = old ? now : -1e15;
    }
    for (const id of Object.keys(g.round?.guesses ?? {})) this.guessed[id] ??= now;
    for (const [id, key] of Object.entries(g.round?.bets ?? {})) if (this.bets[id]?.key !== key) this.bets[id] = { key, at: now };
    this.pausedAt = g.paused ? this.pausedAt ?? now : null;
  }
  setInviting(on, now = Date.now()) { if (on !== this.inviting) Object.assign(this, { inviting: on, inviteChanged: now }); }
}

const qrs = new Map();
function qrCode(text) {
  if (!qrs.has(text)) {
    const qr = window.qrcode(0, 'M');
    qr.addData(text); qr.make();
    const n = qr.getModuleCount(), cv = document.createElement('canvas'), c = cv.getContext('2d');
    cv.width = cv.height = n;
    c.fillStyle = css(INK);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) c.fillRect(x, y, 1, 1);
    qrs.set(text, cv);
  }
  return qrs.get(text);
}

export class CrowdShow {
  constructor(title, tagline, log) { Object.assign(this, { title, tagline, log, game: null, now: 0, clock: 0 }); }

  /** Draws one frame. It depends only on the game, the log and the time. */
  frame(ctx, game, now, connected = true) {
    Object.assign(this, { game, now, clock: now / 1000 % 10000 });
    const wipe = this.since(this.log.wipedAt);
    this.scene(ctx, wipe >= 0 && wipe < S.WIPE_COVER ? this.log.previous : game);
    if (game) this.overlays(ctx, game, connected);
    S.wipe(ctx, wipe);
  }

  scene(ctx, g) {
    if (!g) return this.drawTitle(ctx);
    const t = g.phaseTime(this.now);
    if (g.phase === 'lobby') return this.lobby(ctx, g);
    if (g.phase === 'end') g.endStage === 'podium' ? this.podium(ctx, g, t - S.WIPE_COVER) : this.awards(ctx, g, t - S.WIPE_COVER);
    else this.play(ctx, g, t);
    this.ticket(ctx, g);
  }

  /** The game's own board. Each game draws this its own way. */
  play(ctx, g, t) {}

  since(at) { return at === undefined ? 99 : (this.now - at) / 1000; }

  // ---- Lettering moves ----

  /** Letters slam down one after another. */
  slam(t, i, step = 0.045) {
    const k = E.ramp(t, i * step, 0.3);
    return { dy: (1 - E.out(k)) * -140, scale: 1 + (1 - E.back(k)) * 1.2, alpha: Math.min(1, k * 5) };
  }
  /** Letters ride a gentle wave. */
  wave(i, height = 10) { return { dy: Math.sin(this.clock * 2.6 - i * 0.55) * height }; }
  slamWave(t, i, height = 8) {
    const m = this.slam(t, i);
    m.dy += this.wave(i, height).dy * E.ramp(t, 0.6, 0.5);
    return m;
  }

  /** A striped ribbon whips across the screen with a big call-out. */
  banner(ctx, text, t, look, hold = 1.1, y = 430) {
    if (t < 0 || t >= hold + 0.5) return;
    const open = E.out(E.ramp(t, 0, 0.22)), close = E.ramp(t, hold, 0.25);
    [0x3A1679, 0xE23F80, 0xFF8148, 0xFFD45C, 0x16C4BB].forEach((c, i) => {
      ctx.fillStyle = css(c);
      ctx.fillRect((i % 2 ? -1 : 1) * (-1920 * (1 - open) + 1920 * close * close), y - 130 + i * 52, 1920, 53);
    });
    block(ctx, text, 960, y, 200, look, { maxWidth: 1640, motion: i => { const m = this.slam(t - 0.1, i, 0.025); m.alpha *= 1 - close; return m; } });
  }

  // ---- The couch ----

  seating(ids, maxK) {
    const n = Math.max(1, ids.length), k = Math.min(maxK, Math.floor(1830 / P.couchWidth(n))), xs = {};
    ids.forEach((id, i) => { xs[id] = 960 + (i - (n - 1) / 2) * P.SEAT * k; });
    return { k, width: P.couchWidth(n) * k, bottom: n > 8 ? 984 : 1012, xs, seats: n };
  }
  /** It stretches or shrinks when someone joins or leaves. */
  couch(g, maxK) {
    const ids = g.players.map(p => p.id), c = this.seating(ids, maxK), k = E.ramp(this.since(this.log.seatsChanged), 0, 0.5);
    if (k >= 1 || !this.log.oldSeats.length) return c;
    const old = this.seating(this.log.oldSeats, maxK);
    const e = E.back(k, 1.2), xs = { ...c.xs };
    for (const id of ids) if (id in old.xs) xs[id] = E.lerp(old.xs[id], c.xs[id], e);
    return { ...c, k: E.lerp(old.k, c.k, e), width: E.lerp(old.width, c.width, e), xs };
  }
  blend(a, b, e) {
    const xs = {};
    for (const id in b.xs) xs[id] = E.lerp(a.xs[id] ?? b.xs[id], b.xs[id], e);
    return { ...b, k: E.lerp(a.k, b.k, e), width: E.lerp(a.width, b.width, e), xs };
  }
  headTop(c) { return c.bottom - (P.SIT + 25) * c.k; }

  idleFace(seed) {
    const loop = 3.1 + E.rand(seed, 1) * 2.4;
    if (E.mod(this.clock + E.rand(seed, 2) * 9, loop) < 0.13) return 'blink';
    const glance = Math.floor(this.clock / 2.3 + E.rand(seed, 3) * 10) % 7;
    return glance === 1 ? 'left' : glance === 4 ? 'right' : 'open';
  }

  /** Everyone on the couch. `act(player, i)` can return {face, pose, jump, sx, sy, angle}. */
  crowd(ctx, g, c, { gold = new Set(), act = () => ({}) } = {}) {
    const couch = P.couch(c.seats), head = this.headTop(c), seated = c.bottom - P.SIT * c.k;
    const last = Math.min(99, ...g.players.map(p => this.since(this.log.joined[p.id])));
    const thud = last > 0.5 ? Math.exp(-(last - 0.5) * 7) * Math.sin((last - 0.5) * 26) * 0.05 : 0;
    stand(ctx, couch, 960, c.bottom, c.k, { sx: c.width / (couch.width * c.k) * (1 + thud * 0.3), sy: 1 - thud });
    g.players.forEach((p, i) => {
      const x = c.xs[p.id];
      if (x === undefined) return;
      const a = { pose: 'rest', jump: 0, sx: 1, sy: 1, angle: 0, ...act(p, i) }, away = !g.isOnline(p.id), age = this.since(this.log.joined[p.id]);
      let y = seated;
      if (age < 1.3) { // new arrivals fall from the sky and bounce
        y -= (1 - E.bounce(E.ramp(age, 0.1, 0.95))) * 1000;
        a.face = age < 0.5 ? 'wow' : 'happy'; a.pose = 'up';
        const hit = E.hop(E.ramp(age, 0.42, 0.18));
        a.sx += hit * 0.3; a.sy -= hit * 0.3;
      }
      const breathe = Math.sin(this.clock * 2.2 + i * 1.3) * 0.014;
      stand(ctx, character(p.av, away ? 'blink' : a.face ?? this.idleFace(i + p.av * 31), away ? 'rest' : a.pose), x, y - a.jump, c.k,
        { sx: a.sx - breathe, sy: a.sy + breathe, angle: away ? 0.1 + Math.sin(this.clock) * 0.03 : a.angle });
      if (away) this.snore(ctx, x + 8 * c.k, head + 6 * c.k, 5 * c.k, i);
      if (age < 1.6) S.sparks(ctx, x, seated, age - 0.45, [animal(p.av).main, 0xFFFFFF, 0xFFD23F], { seed: i });
      if (age < 3 && g.phase !== 'lobby') {
        const scale = E.back(E.ramp(age, 0.7, 0.35)) * (1 - E.ramp(age, 2.6, 0.3));
        words(ctx, `${nameOf(p)} joins!`, [x - 300, head - 80, 600, 70], { max: 60, color: 0xFFD93B, motion: () => ({ scale }) });
      }
      // Big groups get two staggered rows, so long names stay readable.
      const two = c.seats > 8, w = P.SEAT * c.k * (two ? 1.9 : 1), alpha = E.ramp(age, 0.6, 0.3);
      words(ctx, nameOf(p), [x - w / 2, two ? 984 + i % 2 * 40 : 1014, w, two ? 42 : 54],
        { max: two ? 34 : 42, min: 16, color: gold.has(p.id) ? 0xFFD93B : 0xFFFFFF, oneLine: true, motion: () => ({ alpha }) });
    });
  }

  /** Players whose phones disconnect fall asleep until they're back. */
  snore(ctx, x, y, size, seed) {
    for (let j = 0; j < 2; j++) {
      const z = E.mod(this.clock * 0.5 + j / 2 + seed * 0.37, 1);
      block(ctx, 'Z', x + z * size * 1.6, y - z * size * 2.4, size * (0.7 + z * 0.6), 'teal', { motion: () => ({ alpha: E.hop(z) }) });
    }
  }
  drawMascot(ctx, x, y, k) {
    const b = Math.sin(this.clock * 3) * 0.025;
    stand(ctx, P.mascot(this.clock % 3.7 < 0.14 ? 'blink' : 'smile'), x, y, k, { sx: 1 - b, sy: 1 + b, angle: Math.sin(this.clock * 1.5) * 0.03 });
  }
  /** Every few seconds, a wave of hops rolls along the couch. */
  hopWave(i, every, height) {
    const up = E.hop(E.ramp(this.clock % every, i * 0.12, 0.45));
    return up > 0 ? { face: 'happy', pose: 'up', jump: up * height, sy: 1 + up * 0.05 } : {};
  }

  // ---- Joining ----

  qr(ctx, code, x, y, size) {
    const edge = Math.max(8, size * 0.028), quiet = size * 0.07;
    ctx.fillStyle = css(INK);
    ctx.fillRect(x - edge, y - edge, size + edge * 2, size + edge * 3.2);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x, y, size, size);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qrCode(joinURL(code)), x + quiet, y + quiet, size - quiet * 2, size - quiet * 2);
  }
  /** Room codes use the clear font because people type them. In block letters, K looks like H and Q looks like A. */
  code(ctx, code, box, max) { words(ctx, [...code].join(' '), box, { max, oneLine: true }); }
  /** Always on screen during a game, so anyone can walk up and join. */
  ticket(ctx, g) {
    this.qr(ctx, g.code, 1708, 36, 170);
    this.code(ctx, g.code, [1690, 220, 206, 62], 62);
  }

  // ---- Title and lobby ----

  drawTitle(ctx) {
    S.sky(ctx, this.clock, 0.1, [960, 690], 300);
    block(ctx, this.title, 960, 200, 250, 'gold', { maxWidth: 1700, motion: i => this.wave(i, 14) });
    words(ctx, this.tagline, [260, 395, 1400, 90], { max: 70 });
    const spots = ['a', 'b', 'm', 'c', 'd'], c = this.seating(spots, 9), seat = c.bottom - P.SIT * c.k;
    stand(ctx, P.couch(5), 960, c.bottom, c.k);
    const shift = Math.floor(this.clock / 6), beat = this.clock % 6;
    ['a', 'b', 'c', 'd'].forEach((id, i) => {
      const av = (shift * 4 + i * 4) % 15, fall = (1 - E.bounce(E.ramp(beat, i * 0.12, 0.8))) * 1000 + E.ramp(beat, 5.4 + i * 0.08, 0.35) ** 2 * 1000;
      const a = beat > 1.6 && beat < 3.4 ? cheer(beat, i * 0.25, 60) : { jump: 0 };
      stand(ctx, character(av, a.face ?? this.idleFace(av), a.pose ?? 'rest'), c.xs[id], seat - fall - a.jump, c.k, { sx: a.sx ?? 1, sy: a.sy ?? 1, angle: a.angle ?? 0 });
    });
    this.drawMascot(ctx, 960, seat, c.k);
  }

  lobby(ctx, g) {
    S.sky(ctx, this.clock, 0, [1230, 660], 270);
    this.qr(ctx, g.code, 125, 56, 450);
    this.code(ctx, g.code, [90, 534, 520, 130], 132);
    block(ctx, this.title, 1260, 170, 230, 'gold', { maxWidth: 1180, motion: i => this.wave(i, 12) });
    words(ctx, 'Scan to hop on the couch!', [680, 305, 1160, 100], { max: 84 });
    words(ctx, JOIN_HOST, [680, 402, 1160, 66], { max: 52, color: 0xFFE08A });
    const c = this.couch(g, 9);
    if (g.players.length) this.crowd(ctx, g, c, { act: (p, i) => this.hopWave(i, 5, 46) });
    else {
      stand(ctx, P.couch(3), 960, c.bottom, 9);
      this.drawMascot(ctx, 960, c.bottom - P.SIT * 9, 9);
    }
  }

  // ---- Finale ----

  podium(ctx, g, t) {
    const ranked = g.ranked, leaders = ranked.filter(p => p.score === ranked[0]?.score), crownAt = 3, rest = ranked.slice(3);
    S.sky(ctx, this.clock, 0.55, [960, 560], 400);
    S.rays(ctx, 960, 520, 1300, this.clock * 1.5, 0xFFE066, 0.6 * E.ramp(t, crownAt, 0.5), 18);
    rest.forEach((p, i) => { // everyone else cheers from the sides
      const left = i % 2 === 0, per = (rest.length + 1) / 2, j = Math.floor(i / 2), up = t > crownAt;
      const x = (left ? 70 : 1850) + (left ? 1 : -1) * j * Math.min(120, 260 / Math.max(1, per - 1)), a = cheer(t, i * 0.21, up ? 60 : 0);
      stand(ctx, character(p.av, up ? 'happy' : this.idleFace(i), up ? 'up' : 'rest'), x, 1000 - j % 2 * 26 - a.jump, 5);
    });
    for (const [spot, at] of [[2, 0.4], [1, 1.1], [0, 2]]) {
      const p = ranked[spot];
      if (!p) continue;
      const rank = g.rank(p), x = [960, 575, 1345][spot], height = [0, 5, 3, 2][Math.min(3, rank)], won = rank === 1 && t > crownAt;
      for (let j = 0; j < height; j++) {
        const fall = (1 - E.bounce(E.ramp(t, at - 0.3 + j * 0.07, 0.5))) * 1100;
        stand(ctx, P.cushion(p.av), x, 990 - j * 70 - fall, 12, { alpha: E.ramp(t, at - 0.3, 0.1) });
      }
      const land = at + 0.45, drop = (1 - E.bounce(E.ramp(t, at, 0.9))) * 1200;
      const a = won ? cheer(t - crownAt, spot * 0.3, 50) : { face: t > land ? 'happy' : 'wow', pose: t > at + 1 ? 'rest' : 'up', jump: 0 };
      const feet = 990 - height * 70 - 14 - drop - a.jump;
      stand(ctx, character(p.av, a.face, a.pose), x, feet, 11, { sx: a.sx ?? 1, sy: a.sy ?? 1, angle: a.angle ?? 0 });
      S.sparks(ctx, x, 990 - height * 70, t - land, [animal(p.av).main, 0xFFFFFF, 0xFFD23F], { count: 22, reach: 260, seed: spot });
      if (won) stand(ctx, P.crown(), x, feet - 250 - (1 - E.bounce(E.ramp(t, crownAt, 0.7))) * 600, 9);
      words(ctx, nameOf(p), [x - 190, 1004, 380, 60], { max: 52, oneLine: true, motion: () => ({ alpha: E.ramp(t, at + 0.6, 0.3) }) });
    }
    words(ctx, leaders.length > 1 ? "It's a tie!" : `${ranked[0] ? nameOf(ranked[0]) : ''} wins!`, [180, 20, 1480, 190], { max: 168, color: 0xFFE14D, motion: i => {
      const m = this.slam(t - crownAt, i, 0.14);
      m.dy += this.wave(i, 8).dy * E.ramp(t - crownAt, 0.8, 0.5);
      return m;
    } });
    S.confetti(ctx, t - crownAt, 180);
    S.confetti(ctx, t - crownAt - 2, 80, true);
  }

  /** Everyone gets their own spotlight, ending with the champion. Then the whole crowd takes a bow. */
  awards(ctx, g, t) {
    const order = [...g.ranked].reverse(), i = Math.floor(Math.max(0, t) / AWARD_SECONDS);
    S.sky(ctx, this.clock, 0.8, [960, 720], 320);
    if (i >= order.length) {
      const f = t - order.length * AWARD_SECONDS;
      this.crowd(ctx, g, this.couch(g, 9), { gold: new Set(g.ranked.slice(0, 1).map(p => p.id)), act: (p, j) => cheer(this.clock, j * 0.14, 70) });
      block(ctx, 'PLAY AGAIN?', 960, 250, 230, 'gold', { maxWidth: 1400, motion: j => this.slamWave(f, j, 14) });
      S.confetti(ctx, f + 4, 90, true);
      return;
    }
    const p = order[i], u = Math.max(0, t) - i * AWARD_SECONDS, award = g.awards[p.id] ?? { n: 'Good Sport', d: 'Brought the fun' };
    const color = animal(p.av).main, leave = E.ramp(u, AWARD_SECONDS - 0.25, 0.25) ** 2 * 2100;
    S.dim(ctx, 0.25);
    S.rays(ctx, 500, 560, 1500, this.clock * 1.6, mix(color, 0xFFFFFF, 0.3), 0.75 * E.ramp(u, 0, 0.3), 16);
    layer(ctx, { x: -leave }, c => {
      const drop = (1 - E.bounce(E.ramp(u, 0, 0.8))) * 1200, a = u > 0.9 ? cheer(u, 0.1, 60) : { face: 'wow', pose: 'up', jump: 0 };
      stand(c, character(p.av, a.face, a.pose), 500, 900 - drop - a.jump, 25, { sx: a.sx ?? 1, sy: a.sy ?? 1, angle: a.angle ?? 0 });
      S.sparks(c, 500, 890, u - 0.35, [color, 0xFFFFFF, 0xFFD23F], { count: 26, reach: 420, seed: i });
    });
    layer(ctx, { x: leave }, c => {
      words(c, nameOf(p), [900, 270, 900, 110], { max: 96, color: mix(color, 0xFFFFFF, 0.45), motion: j => ({ scale: E.back(E.ramp(u, 0.3 + j * 0.06, 0.3)) }) });
      const w = award.n.split(' '), split = w.length > 2 ? Math.floor(w.length / 2) : 1;
      const lines = w.length === 1 ? [award.n] : [w.slice(0, split).join(' '), w.slice(split).join(' ')];
      lines.forEach((line, row) => block(c, line, 1350, lines.length === 1 ? 500 : 455 + row * 160, 144, 'gold', { maxWidth: 960, motion: j => this.slam(u - 0.55 - row * 0.2, j, 0.03) }));
      words(c, award.d, [900, 715, 900, 160], { max: 68, motion: j => ({ alpha: E.ramp(u, 1.15 + j * 0.04, 0.25) }) });
    });
    S.confetti(ctx, i === order.length - 1 ? u - 0.5 : 0);
  }

  // ---- Over the top of everything ----

  overlays(ctx, g, connected) {
    const log = this.log, changed = this.since(log.inviteChanged), k = log.inviting ? E.ramp(changed, 0, 0.3) : 1 - E.ramp(changed, 0, 0.25);
    if (k > 0 && g.phase !== 'lobby') {
      S.dim(ctx, 0.86 * k);
      layer(ctx, { y: (1 - E.back(k, 1.1)) * 1150 }, c => {
        const full = g.players.length >= MAX_PLAYERS;
        block(c, full ? 'COUCH IS FULL!' : 'HOP ON!', full ? 960 : 1330, full ? 350 : 170, 210, 'gold', { maxWidth: full ? 1600 : 980, motion: i => this.wave(i, 12) });
        if (!full) {
          this.qr(c, g.code, 170, 60, 590);
          words(c, JOIN_HOST, [860, 300, 940, 80], { max: 58 });
          this.code(c, g.code, [880, 385, 900, 230], 230);
        }
        this.crowd(c, g, this.couch(g, full ? 9 : 8), { act: (p, i) => this.hopWave(i, 4, 40) });
      });
    } else if (log.pausedAt !== null && g.phase !== 'lobby') {
      const t = this.since(log.pausedAt);
      S.dim(ctx, 0.62 * E.ramp(t, 0, 0.3));
      stand(ctx, P.mascot('sleep'), 960, 520 + (1 - E.bounce(E.ramp(t, 0, 0.7))) * -700, 15, { sy: 1 + Math.sin(this.clock * 1.6) * 0.025 });
      for (let i = 0; i < 3; i++) {
        const z = E.mod(this.clock * 0.45 + i / 3, 1);
        block(ctx, 'Z', 1150 + z * 120 + Math.sin(z * 7) * 18, 250 - z * 190, 44 + z * 46, 'teal', { motion: () => ({ alpha: E.hop(z) * E.ramp(t, 0.6, 0.4) }) });
      }
      block(ctx, 'PAUSED', 960, 660, 190, 'white', { motion: i => this.slamWave(t, i, 10) });
    }
    if (!connected) words(ctx, 'Reconnecting…', [40, 6, 420, 50], { max: 36, color: 0xFFD93B });
  }
}
