// Ballpark's board: questions, guesses on retro TVs, coin bets, the big reveal and cushion scores.
// The lobby, couch, join code, podium and awards come from ../kit/crowd.js.
// Ported from the app's BallparkShow.swift.
import * as E from '../kit/motion.js';
import { INK, mix, css, layer, stand } from '../kit/pixel.js';
import { animal, character, colorOf } from '../kit/cast.js';
import { block, blockWidth, HEIGHT } from '../kit/block.js';
import { words, wordWidth } from '../kit/words.js';
import * as P from '../kit/props.js';
import * as S from '../kit/scenery.js';
import { CrowdShow, cheer, nameOf } from '../kit/crowd.js';
import { CATS } from './data.js';
import { RevealPlan, fmtNum } from './rules.js';

const WORDS_IN = 2.15; // when the question replaces the round title
const gainsOf = g => g.round?.res?.gains ?? {};

export class BallparkShow extends CrowdShow {
  constructor(log) { super('BALLPARK', 'Guess the number. Bet on the closest.', log); }

  play(ctx, g, t) {
    if (!g.round) return;
    if (g.phase === 'question') this.question(ctx, g, t);
    else if (g.phase === 'bet') this.betting(ctx, g, t);
    else if (g.phase === 'reveal') this.reveal(ctx, g, t);
    else this.scores(ctx, g, t - S.WIPE_COVER);
  }

  /** Seconds left and the round's length, or null if there's no timer. */
  time(g) {
    const left = g.timeLeft(this.now), total = g.round?.total;
    return left === null || !total ? null : { left: left / 1000, total };
  }
  /** How far the sun has set. With no timer, it stays up. */
  dusk(g) { const c = this.time(g); return c ? Math.min(1, Math.max(0, 1 - c.left / c.total)) : 0.1; }
  timer(ctx, g) {
    const c = this.time(g);
    if (!c) return;
    const hurry = c.left <= 5, beat = 1 - (c.left - Math.floor(c.left)), scale = hurry && c.left > 0 ? 1 + 0.45 * Math.exp(-beat * 7) : 1;
    block(ctx, Math.min(c.total, Math.ceil(c.left)), 150, 130, hurry ? 170 : 130, hurry ? 'pink' : 'white', { maxWidth: 220, motion: () => ({ scale }) });
  }

  // ---- Question ----

  card(ctx, p, x, top, k, t) {
    const s = E.back(E.ramp(t, 0, 0.35)), w = 15 * k, h = 12 * k;
    if (s <= 0) return;
    layer(ctx, { x, y: top + 5 * k + Math.sin(this.clock * 3 + x) * 3, sx: s, angle: Math.sin(this.clock * 2 + x) * 0.05 }, c => {
      for (const [pad, color] of [[k, css(INK)], [0, colorOf(p.av)], [-k, '#fff4dc']]) { c.fillStyle = color; c.fillRect(-w / 2 - pad, -h - pad, w + pad * 2, h + pad * 2); }
      block(c, '?', 0, -h / 2 - k * 0.4, h * 0.68, 'pink');
    });
  }

  question(ctx, g, t) {
    const r = g.round, dusk = this.dusk(g), clock = this.time(g), late = clock && clock.left <= 5, c = this.couch(g, 9), s = t - S.WIPE_COVER, head = this.headTop(c);
    S.sky(ctx, this.clock, dusk, [960, 620 + dusk * 560], 260);
    if (t < WORDS_IN) S.rays(ctx, 960, 330, 1200, this.clock * 2, g.isBonus ? 0xFF3D81 : 0xFFE066, 0.55 * E.ramp(s, 0, 0.3) * (1 - E.ramp(s, 1.4, 0.25)));
    const guessed = this.log.guessed, jump = p => E.hop(E.ramp(this.since(guessed[p.id]), 0, 0.5));
    this.crowd(ctx, g, c, { act: (p, i) => {
      if (p.id in guessed) { const up = jump(p); return { face: this.since(guessed[p.id]) < 1.2 ? 'happy' : undefined, pose: 'up', jump: up * 110, sx: 1 - up * 0.08, sy: 1 + up * 0.12 }; }
      // As time runs out, anyone still thinking starts to panic.
      return late && !r.timeUp ? { face: 'wow', angle: Math.sin(this.clock * 22 + i) * 0.035 } : {};
    } });
    for (const p of g.players) {
      const x = c.xs[p.id];
      if (!(p.id in guessed) || x === undefined) continue;
      this.card(ctx, p, x, head - jump(p) * 110, c.k, this.since(guessed[p.id]) - 0.05);
      S.sparks(ctx, x, head - 40, this.since(guessed[p.id]) - 0.1, [animal(p.av).main, 0xFFFFFF], { count: 10, reach: 120 });
    }
    if (t < WORDS_IN) return this.roundIntro(ctx, g, s);
    words(ctx, r.q.q, [270, 50, 1390, Math.min(590, head - 140)], { max: 150, min: 60, motion: i => {
      const k = E.ramp(t - WORDS_IN, i * 0.05, 0.28);
      return { dy: (1 - E.out(k)) * 60, scale: E.back(k), alpha: Math.min(1, k * 4) };
    } });
    this.timer(ctx, g);
    if (r.timeUp) this.banner(ctx, "TIME'S UP!", this.since(r.ends ?? this.now), 'pink');
  }

  roundIntro(ctx, g, s) {
    const genre = CATS[g.round.q.c] ?? { n: '', c: '#FFD23F' }, out = E.ramp(s, 1.4, 0.25);
    layer(ctx, { x: 960, y: 330, sx: 1 + out * 0.6, alpha: 1 - out }, c => {
      c.translate(-960, -330);
      block(c, `ROUND ${g.pos + 1}`, 960, g.isBonus ? 200 : 270, 230, 'gold', { maxWidth: 1300, motion: i => this.slam(s, i) });
      if (g.isBonus) block(c, 'DOUBLE POINTS!', 960, 395, 130, 'pink', { maxWidth: 1400, motion: i => this.slam(s - 0.35, i, 0.03) });
      words(c, genre.n, [260, g.isBonus ? 480 : 420, 1400, 120], { max: 92, color: mix(parseInt(genre.c.slice(1), 16), 0xFFFFFF, 0.35),
        motion: i => ({ scale: E.back(E.ramp(s, 0.5 + i * 0.08, 0.3)) }) });
    });
  }

  // ---- TVs ----

  /** Where each TV stands (bottom center), and how big they are. */
  shelf(slots, bottom) {
    const n = Math.max(1, slots.length), rows = n <= 6 ? 1 : 2, cols = Math.ceil(n / rows), top = 262;
    const cellW = Math.min(1780 / cols, 520), cellH = (bottom - top) / rows, half = v => Math.floor(v * 2) / 2;
    const u = Math.max(3, Math.min(9, half(cellW / 43), half((cellH - 70) / 40))), spots = {};
    slots.forEach((s, i) => {
      const row = Math.floor(i / cols), inRow = row === rows - 1 ? n - cols * row : cols;
      spots[s.key] = { x: 960 + (i % cols - (inRow - 1) / 2) * cellW, y: top + row * cellH + (cellH - 70 + 40 * u) / 2 };
    });
    return { u, spots };
  }
  couchForTVs(g) { return this.couch(g, (g.round.slots?.length ?? 0) > 6 ? 5 : 9); }

  tv(ctx, g, slot, at, u, look) {
    const { state = 'on', scale = 1, alpha = 1, angle = 0, dx = 0, dy = 0, flicker = false } = look;
    if (scale <= 0) return;
    layer(ctx, { x: at.x + dx, y: at.y + dy, angle, sx: scale, alpha }, c => {
      // Whoever made this guess peeks out from behind their TV.
      const owners = slot.pids.map(id => g.player(id)).filter(Boolean), k = Math.max(2, Math.round(u * 0.75));
      owners.forEach((o, i) => {
        const x = (i - (owners.length - 1) / 2) * Math.min(17 * k, 28 * u / Math.max(1, owners.length));
        const face = state === 'dead' ? 'sad' : state === 'win' ? 'happy' : this.idleFace(o.av);
        stand(c, character(o.av, face), x, -31 * u + 9 * k + Math.sin(this.clock * 3 + i + at.x) * u * 0.5, k);
      });
      stand(c, P.tv(state), 0, 0, u);
      const gx = (P.SCREEN.x - 21) * u, gy = (P.SCREEN.y - 38) * u, gw = P.SCREEN.w * u, gh = P.SCREEN.h * u;
      if (flicker) { // static
        const f = Math.floor(this.clock * 18);
        for (let i = 0; i < 70; i++) {
          c.fillStyle = css(0xFFFFFF, 0.25 + E.rand(i, f + 3) * 0.6);
          c.fillRect(gx + E.rand(i, f) * (gw - u * 1.6), gy + E.rand(i, f + 7) * (gh - u), u * 1.6, u);
        }
        return;
      }
      const high = slot.value == null, color = { off: 0x8E84B8, on: high ? 0xFFD93B : 0xFFFFFF, win: 0xFFF3A3, dead: 0x6A5C80 }[state];
      words(c, high ? 'ALL TOO HIGH' : fmtNum(slot.value, g.round.q.yr), [gx + u * 0.3, gy + u * 0.5, gw - u * 0.6, gh - u], { max: u * (high ? 8 : 14), min: u * 3, color });
    });
  }

  tokens(ctx, g, slot, shelf, from, { dx = 0, dy = 0, alpha = 1 } = {}) {
    const spot = shelf.spots[slot.key], bets = this.log.bets, placed = p => bets[p.id]?.at ?? -1e15;
    const bettors = g.players.filter(p => g.round.bets[p.id] === slot.key).sort((a, b) => placed(a) - placed(b));
    const k = Math.max(2, Math.min(4, Math.round(shelf.u * 0.5))), size = 24 * k, gap = Math.min(size * 0.9, 42 * shelf.u / Math.max(1, bettors.length));
    bettors.forEach((p, i) => {
      const age = this.since(bets[p.id]?.at), e = E.ramp(age, 0, 0.65);
      const tx = spot.x + (i - (bettors.length - 1) / 2) * gap + dx, ty = spot.y + 14 * k + dy;
      const x = E.lerp(from.xs[p.id] ?? 960, tx, E.inOut(e)), y = E.lerp(this.headTop(from) + 30, ty, E.inOut(e)) - E.hop(e) * 220;
      const spin = e < 1 ? Math.cos(e * Math.PI * 5) : 1, land = E.hop(E.ramp(age, 0.65, 0.22));
      stand(ctx, P.token(p.av), x, y, k, { sx: Math.max(0.12, Math.abs(spin)) + land * 0.25, sy: 1 - land * 0.25, alpha });
      if (e >= 1) S.sparks(ctx, tx, ty - size / 2, age - 0.65, [0xFFD23F, 0xFFF3A3], { count: 8, reach: 80 });
    });
  }

  // ---- Betting ----

  betting(ctx, g, t) {
    const r = g.round, dusk = this.dusk(g), slots = r.slots ?? [];
    S.sky(ctx, this.clock, 0.25 + dusk * 0.75, [960, 700 + dusk * 480], 260);
    const big = this.couch(g, 9), small = this.couchForTVs(g), c = this.blend(big, small, E.inOut(E.ramp(t, 0, 0.6)));
    const s = this.shelf(slots, this.headTop(small) - 14);
    // The big question flies away, then comes back smaller at the top.
    if (t < 0.35) {
      words(ctx, r.q.q, [270, 50, 1390, Math.min(590, this.headTop(big) - 140)], { max: 150, min: 60, motion: i => {
        const k = E.ramp(t, i * 0.008, 0.25);
        return { dy: -(k ** 2) * 900, scale: 1 - k * 0.4 };
      } });
    } else words(ctx, r.q.q, [290, 34, 1370, 166], { max: 80, min: 34, motion: () => ({ dy: (1 - E.back(E.ramp(t, 1.25, 0.35), 1.2)) * -260 }) });
    this.crowd(ctx, g, c, { act: p => {
      const b = this.log.bets[p.id];
      if (!b) return {};
      const k = E.ramp(this.since(b.at), 0, 0.4), up = E.hop(k); // a little throw
      return { face: this.since(b.at) < 1 ? 'happy' : undefined, pose: k < 1 ? 'up' : 'rest', jump: up * 50, angle: up * 0.16 };
    } });
    slots.forEach((slot, i) => {
      // Each guess flies out of its owner's hands and lands as a TV.
      const spot = s.spots[slot.key], e = E.ramp(t, 1.05 + i * 0.09, 0.6), x0 = c.xs[slot.pids[0]] ?? 960, away = 1 - E.inOut(e), hit = 1.65 + i * 0.09;
      this.tv(ctx, g, slot, spot, s.u, { scale: E.out(e) * (1 + E.hop(E.ramp(t, hit, 0.25)) * 0.1), angle: away * (x0 < spot.x ? -0.9 : 0.9),
        dx: (x0 - spot.x) * away, dy: (this.headTop(small) - spot.y) * away - E.hop(e) * 190 });
      S.sparks(ctx, spot.x, spot.y, t - hit, [0xFFFFFF, 0xFFD23F], { count: 10, reach: 110, seed: i });
    });
    for (const slot of slots) this.tokens(ctx, g, slot, s, c);
    if (t > 1.3) this.timer(ctx, g);
    this.banner(ctx, 'PLACE YOUR BETS!', t - 0.1, 'white', 0.95);
    if (r.timeUp) this.banner(ctx, 'BETS ARE IN!', this.since(r.ends ?? this.now), 'white');
  }

  // ---- The big reveal ----

  reveal(ctx, g, t) {
    const r = g.round, res = r.res, plan = g.revealPlan;
    if (!res || !plan) return;
    const after = t - plan.landing, slots = r.slots ?? [], c = this.couchForTVs(g), head = this.headTop(c), s = this.shelf(slots, head - 14);
    const winners = new Set(Object.keys(res.gains)), celebrating = after > 1.1, inFact = !!r.q.f && after > RevealPlan.CELEBRATION;
    const shake = after > 0 && after < 0.7 ? Math.exp(-after * 6) * 30 : 0; // the answer lands hard enough to shake the room
    layer(ctx, { x: Math.sin(after * 75) * shake, y: Math.cos(after * 62) * shake }, ctx => {
      S.sky(ctx, this.clock, after > 0 ? Math.max(0.15, 1 - after * 2) : 1, after > 0 ? [960, 1180 - E.out(E.ramp(after, 0, 1.2)) * 560] : null, 280);
      S.dim(ctx, 0.35 * (1 - E.ramp(after, 0, 0.3)) * E.ramp(t, 0, 0.5));
      if (celebrating && !inFact && res.winKeys.length) S.dim(ctx, 0.3 * E.ramp(after, 1.1, 0.3));
      this.crowd(ctx, g, c, { gold: celebrating ? winners : undefined, act: (p, i) => {
        if (celebrating && winners.has(p.id)) return cheer(after, i * 0.17, inFact ? 34 : 80);
        if (celebrating) return inFact ? {} : { face: 'sad', sy: 0.95 };
        if (after > 0) return { face: 'wow', jump: E.hop(E.ramp(after, 0, 0.4)) * 60 };
        return { face: t > RevealPlan.INTRO ? 'wow' : undefined, angle: Math.sin(this.clock * 3 + i) * 0.02 };
      } });

      // TVs switch off, then turn on one by one as the climbing number passes them. Winners are drawn last, on top.
      const values = slots.filter(x => x.value != null), won = x => res.winKeys.includes(x.key);
      for (const slot of [...slots.filter(x => !won(x)), ...slots.filter(won)]) {
        const i = slots.indexOf(slot), order = values.indexOf(slot), spot = s.spots[slot.key];
        const passedAt = order >= 0 && order < plan.stops.length ? RevealPlan.INTRO + plan.hop * (order + 1) : null;
        const look = { state: t > 0.15 + i * 0.05 ? 'off' : 'on', scale: 1, alpha: 1, angle: 0, dx: 0, dy: 0 };
        let sparkAt = null;
        if (passedAt !== null && t >= passedAt) { look.state = 'on'; look.scale = 1 + E.hop(E.ramp(t, passedAt, 0.3)) * 0.22; sparkAt = passedAt; }
        if (after > 0 && g.settings.noOver && slot.value != null && slot.value > r.q.a) {
          const dies = 0.6 + (values.length - 1 - order) * 0.1;
          if (after >= dies) {
            look.state = 'dead';
            look.angle = (i % 2 ? -1 : 1) * 0.07 * E.bounce(E.ramp(after, dies, 0.6));
            sparkAt = plan.landing + dies;
          } else { look.flicker = true; look.dx = Math.sin(after * 90 + i) * 5; }
        }
        if (celebrating && won(slot)) {
          look.state = 'win'; look.flicker = false;
          look.scale = 1 + 0.2 * E.back(E.ramp(after, 1.1, 0.45)) + Math.sin(this.clock * 6) * 0.02;
          look.angle = Math.sin(this.clock * 4) * 0.035;
          if (!inFact) S.rays(ctx, spot.x, spot.y - 20 * s.u, 620, this.clock * 2, 0xFFE066, 0.75 * E.ramp(after, 1.1, 0.3));
          sparkAt = plan.landing + 1.1;
        } else if (celebrating) look.alpha = 1 - 0.45 * E.ramp(after, 1.1, 0.4);
        if (inFact) look.dy += E.ramp(after, RevealPlan.CELEBRATION + i * 0.03, 0.45) ** 2 * 1200;
        this.tv(ctx, g, slot, spot, s.u, look);
        this.tokens(ctx, g, slot, s, c, look);
        if (sparkAt !== null) S.sparks(ctx, spot.x, spot.y - 18 * s.u, t - sparkAt, look.state === 'dead' ? [0x8C7FA8, 0xFFD23F, 0xFF7846] : [0x8DFFF0, 0xFFFFFF, 0xFFD23F], { reach: 60 + 16 * s.u, seed: i });
      }

      this.answer(ctx, r.q, plan, t, after);
      if (after > 0 && after < 0.25) { ctx.fillStyle = css(0xFFFFFF, 0.55 * (1 - after / 0.25)); ctx.fillRect(-100, -100, 2120, 1280); }
      if (celebrating) {
        if (winners.size) S.confetti(ctx, after - 1.1);
        else if (!inFact) this.banner(ctx, 'NOBODY GOT IT!', after - 1.2, 'white', 2.2, 560);
        for (const [id, gain] of Object.entries(res.gains)) {
          const x = c.xs[id], k = E.ramp(after, 1.35, 0.4);
          if (x !== undefined && !inFact) block(ctx, `+${gain}`, x, head - 60 - E.out(k) * 40 + Math.sin(this.clock * 5 + x) * 6, Math.min(110, 17 * c.k), 'gold', { motion: () => ({ scale: E.back(k) }) });
        }
      }
      if (inFact) {
        const f = after - RevealPlan.CELEBRATION;
        block(ctx, 'TRUE STORY', 960, 310, 84, 'teal', { motion: i => this.slam(f - 0.35, i, 0.03) });
        words(ctx, r.q.f, [170, 376, 1580, head - 420], { max: 96, min: 38, motion: i => { const k = E.ramp(f, 0.55 + i * 0.025, 0.25); return { dy: (1 - E.out(k)) * 40, alpha: k }; } });
      }
    });
  }

  /** The climbing number, then the landed answer with its unit. */
  answer(ctx, q, plan, t, after) {
    if (t < RevealPlan.INTRO) {
      block(ctx, 'THE ANSWER IS', 960, 130, 150, 'white', { maxWidth: 1300, motion: i => { const m = this.slam(t, i, 0.04); m.alpha *= 1 - E.ramp(t, RevealPlan.INTRO - 0.2, 0.2); return m; } });
      return;
    }
    const landed = after >= 0, value = landed ? plan.answer : plan.value(t), final = fmtNum(plan.answer, q.yr);
    const text = fmtNum(!landed && Number.isInteger(plan.answer) ? Math.round(value) : value, q.yr);
    const unit = after > 0 ? q.u || '' : '', about = after > 0 && q.ab ? 'about' : '', size = 72, gap = 26;
    const unitW = unit ? Math.min(520, wordWidth(unit, size) + 24) + gap : 0, aboutW = about ? wordWidth(about, size) + 24 + gap : 0;
    // Size the number for the final answer, so it doesn't shrink as it gains digits.
    const px = Math.min(176 / HEIGHT, (1360 - unitW - aboutW) / blockWidth(final)), numberW = blockWidth(text) * px;
    const left = 960 - (aboutW + numberW + unitW) / 2, mid = left + aboutW + numberW / 2;
    const hit = landed ? 1 + 1.1 * (1 - E.bounce(E.ramp(after, 0, 0.5))) : 1 + 0.03 * Math.sin(t * 40);
    layer(ctx, { x: mid, y: 128 + Math.max(0, hit - 1) * 130, sx: hit }, c =>
      block(c, text, 0, 0, px * HEIGHT, landed ? 'gold' : 'white', { motion: i => ({ dy: landed ? this.wave(i, 5).dy * E.ramp(after, 0.8, 0.5) : 0 }) }));
    const motion = () => ({ scale: E.back(E.ramp(after, 0.35, 0.3)) });
    if (about) words(ctx, about, [left, 80, aboutW - gap, 100], { max: size, motion });
    if (unit) words(ctx, unit, [mid + numberW / 2 + gap, 50, unitW - gap, 160], { max: size, min: 26, motion });
  }

  // ---- Scores ----

  scores(ctx, g, t) {
    S.sky(ctx, this.clock, 0.35, [870, 800], 330);
    const n = Math.max(1, g.players.length), target = Math.max(1, g.settings.target), gains = gainsOf(g), winner = g.winner;
    const ground = 926, colW = Math.min(330, 1620 / n), k = Math.max(4, Math.min(8, Math.floor(colW / 26)));
    // Cushions stretch or squash so that the goal is always near the top of the screen.
    const pitch = Math.min(90, 520 / target), plump = Math.min(1.7, Math.max(0.55, pitch / (7 * k))), goal = ground - target * pitch - 4;
    for (let x = 60; x < 1680; x += 48) { // the finish line
      ctx.fillStyle = css(0xFFD93B, 0.74 + 0.25 * Math.sin(this.clock * 5 + x / 90));
      ctx.fillRect(x, goal, 28, 8);
    }
    block(ctx, target, 1740, goal + 4, 70, 'gold');
    const top = g.ranked[0]?.score ?? 0, settle = 0.9 + Math.max(0, ...Object.values(gains)) * 0.5;
    g.players.forEach((p, i) => {
      const x = 870 + (i - (n - 1) / 2) * colW, gain = gains[p.id] ?? 0, base = Math.max(0, p.score - gain), rise = E.out(E.ramp(t, 0.05 + i * 0.03, 0.5));
      let stack = base * rise, jump = 0, a = {};
      for (let j = 0; j < p.score - base; j++) { // each point: hop up, and a cushion slides in underneath
        const at = 0.8 + j * 0.5 + i * 0.04, h = E.ramp(t, at, 0.45), up = E.hop(h);
        if (up > 0) { jump = up * 130; a = { face: 'happy', pose: 'up', sx: 1 - up * 0.1, sy: 1 + up * 0.14 }; }
        if (h >= 0.5) stack += 1;
        S.sparks(ctx, x, ground - (base + j + 1) * pitch, t - at - 0.45, [animal(p.av).main, 0xFFFFFF, 0xFFD23F], { count: 12, reach: 120, seed: i + j });
      }
      const full = Math.ceil(stack), swing = Math.sin(this.clock * 1.6 + i) * 0.35;
      for (let j = 0; j < full; j++) stand(ctx, P.cushion(p.av), x + swing * j, ground - j * pitch + (j === full - 1 ? (full - stack) * pitch : 0), k, { sy: plump });
      const leader = p.score === top && top > 0 && t > settle, champ = winner?.id === p.id;
      if (leader && !jump) a = champ ? cheer(t, 0, 60) : { face: 'happy' };
      const sway = swing * stack, feet = ground - stack * pitch - jump - (a.jump ?? 0) - (stack > 0 ? k : 0), away = !g.isOnline(p.id);
      if (champ && t > settle) S.rays(ctx, x, feet - 80, 620, this.clock * 2, 0xFFE066, 0.7 * E.ramp(t, settle, 0.4));
      stand(ctx, character(p.av, away ? 'blink' : a.face ?? this.idleFace(i + p.av), away ? 'rest' : a.pose ?? 'rest'), x + sway, feet, k, { sx: a.sx ?? 1, sy: a.sy ?? 1, angle: a.angle ?? 0 });
      if (away) this.snore(ctx, x + sway + 8 * k, feet - 20 * k, 5 * k, i);
      if (leader) stand(ctx, P.crown(), x + sway, feet - 23 * k - (1 - E.bounce(E.ramp(t, settle, 0.7))) * 500 + Math.sin(this.clock * 3) * 3, Math.max(3, k * 0.75));
      const pop = gain > 0 ? E.hop(E.ramp(t, 1.05, 0.3)) * 0.4 : 0, two = n > 8, w = two ? colW * 1.9 : colW - 6;
      block(ctx, base + Math.round(stack - base * rise), x, 966, Math.min(60, colW * 0.4), gain > 0 && t > 1 ? 'gold' : 'white', { motion: () => ({ scale: 1 + pop }) });
      words(ctx, nameOf(p), [x - w / 2, two ? 1000 + i % 2 * 36 : 1012, w, two ? 38 : 54], { max: two ? 32 : 42, min: 16, oneLine: true });
    });
    if (winner) { S.confetti(ctx, t - settle); this.banner(ctx, 'WE HAVE A WINNER!', t - settle - 0.5, 'gold', 2.2, 330); }
    else if (g.isTiedAtTop) this.banner(ctx, 'TIEBREAKER!', t - settle - 0.2, 'pink', 2, 330);
  }
}
