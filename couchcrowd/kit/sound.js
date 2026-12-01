// Original 8-bit sounds and music, made in code so there are no audio files to license.
// Ported from the app (App/Shared/SoundFX.swift).
const RATE = 22050;
const hz = midi => 440 * 2 ** ((midi - 69) / 12);

class Tape {
  constructor(seconds) { this.s = new Float32Array(Math.floor(seconds * RATE)); }
  add(wave, freq, at, length, volume, { slide = 0, decay = 1.6 } = {}) {
    const first = Math.floor(at * RATE), count = Math.floor(length * RATE), every = Math.max(1, Math.floor(RATE / Math.max(freq, 100) / 4));
    let phase = 0, noise = 0x5EED, held = 0;
    for (let i = 0; i < count && first + i < this.s.length; i++) {
      const k = i / count;
      phase += Math.max(20, freq + slide * k) / RATE;
      const p = phase - Math.floor(phase);
      let v;
      if (wave === 'square') v = p < 0.5 ? 0.7 : -0.7;
      else if (wave === 'pulse') v = p < 0.25 ? 0.8 : -0.4;
      else if (wave === 'triangle') v = 4 * Math.abs(p - 0.5) - 1;
      else {
        if (i % every === 0) { noise ^= noise << 13; noise ^= noise >>> 17; noise ^= noise << 5; held = (noise >>> 0) % 2000 / 1000 - 1; }
        v = held;
      }
      this.s[first + i] += v * volume * Math.min(1, i / RATE * 250) * (1 - k) ** decay;
    }
  }
  /** Evens out the volume and softens the harsh top end. */
  mastered(peak) {
    let last = 0, top = 0;
    for (let i = 0; i < this.s.length; i++) { last += (this.s[i] - last) * 0.75; this.s[i] = last; top = Math.max(top, Math.abs(last)); }
    if (top > 0) for (let i = 0; i < this.s.length; i++) this.s[i] *= peak / top;
    return this.s;
  }
}

/** Each guess the number passes sounds one step higher. */
function hopSound(n) {
  const note = 64 + [0, 2, 4, 7, 9][(n - 1) % 5] + Math.floor((n - 1) / 5) * 12, t = new Tape(0.3);
  t.add('square', hz(note), 0, 0.09, 0.4);
  t.add('pulse', hz(note + 12), 0.07, 0.2, 0.35);
  return t.mastered(0.45);
}

const CUES = {
  pop: [0.9, 0.4, t => t.add('square', 300, 0, 0.13, 0.5, { slide: 620 })],
  coin: [0.9, 0.38, t => { t.add('pulse', hz(83), 0, 0.07, 0.4); t.add('pulse', hz(88), 0.07, 0.35, 0.4); }],
  whoosh: [0.9, 0.5, t => { t.add('noise', 900, 0, 0.4, 0.4, { slide: 5000 }); [60, 67, 72, 79].forEach((n, i) => t.add('square', hz(n), 0.3 + i * 0.07, 0.16, 0.35)); }],
  tick: [0.9, 0.35, t => t.add('square', hz(84), 0, 0.07, 0.5)],
  drum: [1.4, 0.5, t => { for (let i = 0; i < 14; i++) { t.add('noise', 1600, i * 0.085, 0.07, 0.12 + i * 0.022); t.add('triangle', 120, i * 0.085, 0.08, 0.3, { slide: -50 }); } }],
  slam: [0.9, 0.8, t => { t.add('triangle', 170, 0, 0.5, 1, { slide: -140 }); t.add('noise', 700, 0, 0.35, 0.7, { decay: 3 }); t.add('square', hz(48), 0, 0.25, 0.3); }],
  score: [1.4, 0.5, t => [67, 72, 76, 79, 84].forEach((n, i) => { t.add('square', hz(n), 0.35 + i * 0.085, i === 4 ? 0.55 : 0.12, 0.35); t.add('triangle', hz(n - 12), 0.35 + i * 0.085, 0.2, 0.35); })],
  sad: [0.9, 0.5, t => { [67, 66, 65].forEach((n, i) => t.add('pulse', hz(n - 5), 0.1 + i * 0.19, 0.2, 0.35)); t.add('pulse', hz(59), 0.67, 0.23, 0.35, { slide: -60 }); }],
  buzz: [0.9, 0.42, t => { t.add('square', 130, 0, 0.55, 0.4, { decay: 0.5 }); t.add('square', 138, 0, 0.55, 0.4, { decay: 0.5 }); }],
  fanfare: [2.4, 0.6, t => {
    for (const [at, n, len] of [[0, 67, 0.14], [0.15, 67, 0.14], [0.3, 67, 0.14], [0.45, 72, 0.4], [0.85, 70, 0.2], [1.05, 72, 0.2], [1.25, 76, 1.1]]) {
      t.add('square', hz(n), at, len, 0.35); t.add('pulse', hz(n + 4), at, len, 0.22); t.add('triangle', hz(n - 24), at, len, 0.45);
    }
    t.add('noise', 5000, 1.25, 1, 0.2, { decay: 3 });
  }],
};

const _ = null;
const SONGS = {
  /** A bouncy eight-bar loop for the lobby, scores and finale. */
  party: { bpm: 118, peak: 0.4, bar(t, bar, at, beat) {
    const [root, chord] = [[48, [0, 4, 7]], [53, [0, 4, 7]], [50, [0, 3, 7]], [55, [0, 4, 7]], [48, [0, 4, 7]], [45, [0, 3, 7]], [53, [0, 4, 7]], [55, [0, 4, 7]]][bar];
    const tune = [[76, _, 79, 76, _, 72, 74, _], [77, _, 81, _, 79, 77, _, 76], [74, _, 77, 74, _, 72, 69, _], [71, _, 74, _, 79, _, _, _],
      [79, _, 76, 79, _, 84, 83, _], [81, _, 79, _, 76, _, 72, _], [77, 76, 74, _, 72, _, 74, 77], [79, _, 74, _, 71, _, 74, _]][bar];
    for (const [step, up] of [[0, 0], [3, 0], [4, 7], [6, 12], [7, 7]]) t.add('triangle', hz(root - 12 + up), at + step * beat / 2, beat * 0.46, 0.5, { decay: 0.7 });
    for (let step = 1; step < 8; step += 2) for (const n of chord) t.add('pulse', hz(root + 12 + n), at + step * beat / 2, beat * 0.2, 0.08);
    tune.forEach((note, step) => { if (note) t.add('square', hz(note), at + step * beat / 2, beat * 0.44, 0.17, { decay: 1 }); });
    for (let b = 0; b < 4; b++) {
      const x = at + b * beat;
      if (b % 2) t.add('noise', 3000, x, 0.12, 0.17, { decay: 2.5 }); else t.add('triangle', 150, x, 0.14, 0.6, { slide: -110 });
      t.add('noise', 9000, x + beat / 2, 0.04, 0.07);
    }
  } },
  /** Quiet and sneaky, with a tick-tock, for thinking. */
  thinking: { bpm: 100, peak: 0.3, bar(t, bar, at, beat) {
    const root = [45, 45, 41, 43, 45, 48, 41, 40][bar], major = [41, 43, 48, 40].includes(root);
    for (const step of [0, 3, 6]) t.add('triangle', hz(root), at + step * beat / 2, beat * 0.4, 0.45);
    [0, 12, 7, 15, 12, 7, 10, 7].forEach((up, step) => {
      if ((step + bar) % 3 !== 2) t.add('pulse', hz(root + 24 + (major && up === 15 ? 16 : up)), at + step * beat / 2, 0.16, 0.11, { decay: 2.2 });
    });
    for (let b = 0; b < 4; b++) t.add('square', b % 2 ? 940 : 1250, at + b * beat, 0.03, 0.1, { decay: 3 });
  } },
};

export class Sound {
  constructor() { this.muted = false; this.cache = {}; this.track = null; this.player = null; }

  /** Browsers only allow sound after a click or key press, so call this from one. */
  unlock() {
    try {
      this.ac ??= new (window.AudioContext || window.webkitAudioContext)();
      if (this.ac.state !== 'running') this.ac.resume();
      if (this.track && !this.player) this.start(this.track);
    } catch (e) {}
  }
  buffer(samples) {
    const b = this.ac.createBuffer(1, samples.length, RATE);
    b.getChannelData(0).set(samples);
    return b;
  }
  play(cue) { this.fire(cue, () => { const [len, peak, fill] = CUES[cue], t = new Tape(len); fill(t); return t.mastered(peak); }); }
  hop(n) { this.fire('hop' + n, () => hopSound(n)); }
  fire(key, make) {
    if (this.muted || !this.ac || this.ac.state !== 'running') return;
    const s = this.ac.createBufferSource();
    s.buffer = this.cache[key] ??= this.buffer(make());
    s.connect(this.ac.destination);
    s.start();
  }

  /** 'party', 'thinking' or null. */
  music(track) {
    if (track === this.track) return;
    this.track = track;
    try { this.player?.stop(); } catch (e) {}
    this.player = null;
    if (track && this.ac) this.start(track);
  }
  async start(name) {
    this.cache['song-' + name] ??= this.compose(name);
    const buffer = await this.cache['song-' + name];
    if (this.track !== name || this.player) return;
    const s = this.player = this.ac.createBufferSource(), v = this.ac.createGain();
    s.buffer = buffer; s.loop = true; v.gain.value = 0.5;
    s.connect(v).connect(this.ac.destination);
    s.start();
  }
  /** Writing a song takes a moment, so it's done a bar at a time to keep the screen moving. */
  async compose(name) {
    const { bpm, peak, bar } = SONGS[name], beat = 60 / bpm, t = new Tape(beat * 32);
    for (let i = 0; i < 8; i++) { bar(t, i, i * 4 * beat, beat); await new Promise(r => setTimeout(r, 10)); }
    return this.buffer(t.mastered(peak));
  }
}
