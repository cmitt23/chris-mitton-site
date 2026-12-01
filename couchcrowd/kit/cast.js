// The couch crowd: 15 original characters, with 7 faces and 2 poses each.
// Same art and order as the app (App/Stage/Characters.swift). Phones identify characters by
// position, so only add new ones to the end, and add them in both places.
import { Grid, INK, mix, css, sprite } from './pixel.js';

/** Each has rows for the left half of the head, which gets mirrored. `main` is also the player's color. */
export const CAST = [
  { name: 'Fox', main: 0xFF7A2F, colors: { a: 0xFF7A2F, c: 0x5B2A1A, w: 0xFFF4DC, k: INK }, eyeRow: 5,
    rows: ['..a.....', '.aaa....', '.aca....', '.acaa...', '.aaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'wwaaaaaa', 'wwwwaaaa', '.wwwwwwk', '..wwwwww', '....wwww'] },
  { name: 'Frog', main: 0x35D07F, colors: { a: 0x35D07F, b: 0xD4FFCF, p: 0xFF9DBD }, eyeRow: 1, mouthRow: 8, belly: 0xD4FFCF,
    rows: ['..aaaa..', '.aaaaaa.', '.aaaaaa.', '.aaaaaa.', '.aaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'appaaaaa', 'appaaaaa', 'aaaaaaaa', 'abbbbbbb', '.bbbbbbb', '..bbbbbb'] },
  { name: 'Unicorn', main: 0xB07CFF, colors: { a: 0xF6EFFF, b: 0xB07CFF, d: 0xFF7AC6, c: 0xFFD23F, p: 0xFFB8DC, k: INK }, eyeRow: 6, belly: 0xFFB8DC,
    rows: ['.......c', '.......c', '.a....cc', '.aa.bbcc', '.apabbbb', '.aaabbdd', 'baaaaaad', 'baaaaaaa', 'bbaaaaaa', 'dbaaaaaa', 'dbaaaaaa', 'd.appppp', '...ppkpp', '....pppp'] },
  { name: 'Octopus', main: 0xFF4F6D, colors: { a: 0xFF4F6D, b: 0xFF9DB0 }, eyeRow: 5, mouthRow: 10, belly: 0xFF9DB0,
    rows: ['....aaaa', '..aaaaaa', '.aabbaaa', '.aabaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', '.aaaaaaa', 'aaaaaaaa', 'aa.aa.aa', 'a..a..aa'] },
  { name: 'Whale', main: 0x3F97FF, colors: { a: 0x3F97FF, b: 0xE3F3FF, c: 0x9FF0FF }, eyeRow: 5, mouthRow: 10, belly: 0xE3F3FF,
    rows: ['....cc.c', '.....c.c', '......cc', '...aaaaa', '.aaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'abbbbbbb', 'bbbbbbbb', '.bbbbbbb', '...bbbbb'] },
  { name: 'Bee', main: 0xFFC629, colors: { a: 0xFFC629, c: 0x43270F }, eyeRow: 4, mouthRow: 9, belly: 0x43270F,
    rows: ['.cc.....', '...c....', '....c...', '...aaaaa', '.aaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', '.ccccccc', '..aaaaaa', '...ccccc'] },
  { name: 'Dino', main: 0x1FC7B4, colors: { a: 0x1FC7B4, b: 0xFFD23F, c: 0x0B7F8F, w: 0xFFFFFF }, eyeRow: 4, belly: 0xC9FFF0,
    rows: ['.......b', '......bb', '...aaabb', '..aaaaaa', '.aaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaca', 'aaaaaaaa', 'cccccccc', '.wcwcwcw', '..aaaaaa'] },
  { name: 'Penguin', main: 0x7C8DB5, colors: { a: 0x46557F, w: 0xFFFFFF, c: 0xFFA02E, p: 0xFFB8C8 }, eyeRow: 5, belly: 0xFFFFFF,
    rows: ['....aaaa', '..aaaaaa', '.aaaaaaa', '.aaaaaaa', 'aaawwwaa', 'aawwwwwa', 'aawwwwww', 'aawwwwww', 'aawwwwww', 'aappwwcc', 'aawwwwwc', '.aaawwww', '..aaaaaa'] },
  { name: 'Lion', main: 0xF59E0B, colors: { a: 0xFFCF70, b: 0xC9601A, w: 0xFFF4DC, k: INK }, eyeRow: 5, mouthRow: 11, belly: 0xFFF4DC,
    rows: ['..b.bb.b', '.bbbbbbb', 'bbbbbbbb', '.bbaaaaa', 'bbbaaaaa', 'bbaaaaaa', 'bbaaaaaa', 'bbaaaaaa', 'bbaaaaaa', 'bbaaawwk', 'bbbawwww', '.bbbawww', 'bbbbbbbb', '.bbbbbb.'] },
  { name: 'Flamingo', main: 0xF472B6, colors: { a: 0xF472B6, w: 0xFFF4DC, k: INK, b: 0xFFB3DA }, eyeRow: 4, belly: 0xFFB3DA,
    rows: ['....bb.b', '.....bbb', '...aaaaa', '..aaaaaa', '.aaaaaaa', '.aaaaaaa', '.aaaaaaa', '.aaaaaaa', '..aaaaww', '..aaawww', '...aawww', '....awwk', '.....akk'] },
  { name: 'Turtle', main: 0x8FD62B, colors: { a: 0xA9E84A, b: 0x3F8F3A, d: 0x7CC96A }, eyeRow: 5, mouthRow: 10, belly: 0xF3E6A4,
    rows: ['....bbbb', '..bbddbb', '.bbbddbb', 'bbddbbbb', 'bbbbbbbb', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', '.aaaaaaa', '..aaaaaa'] },
  { name: 'Owl', main: 0xC08457, colors: { a: 0xA8683C, b: 0xF6DDB5, c: 0xFFA02E }, eyeRow: 5, belly: 0xF6DDB5,
    rows: ['a.......', 'aaa....a', 'aaaaaaaa', 'aaaaaaaa', 'aabbbbaa', 'abbbbbba', 'abbbbbba', 'abbbbbba', 'abbbbbba', 'aabbbbcc', 'aaabbaac', '.aaaaaaa', '..aaaaaa'] },
  { name: 'Panda', main: 0xDDE4F0, colors: { a: 0xFAFBFF, c: 0x2C2A40, k: INK }, eyeRow: 5, mouthRow: 11, belly: 0x2C2A40,
    rows: ['.cc.....', 'cccc.aaa', 'cccaaaaa', '.caaaaaa', '.aaaaaaa', 'aaccccaa', 'acccccaa', 'acccccaa', 'accccaaa', 'aaaaaaaa', 'aaaaaaak', '.aaaaaaa', '..aaaaaa'] },
  { name: 'Ladybug', main: 0xEF3B3B, colors: { a: 0xEF3B3B, c: 0x33203F }, eyeRow: 6, mouthRow: 11, mouth: 0xFFFFFF, belly: 0xEF3B3B,
    rows: ['.cc.....', '...c....', '....aaaa', '..aaaaac', '.aaccaac', 'aaaccaac', 'cccccccc', 'cccccccc', 'cccccccc', 'cccccccc', 'cccccccc', '.ccccccc', '..cccccc'] },
  { name: 'Shark', main: 0x5B6BF5, colors: { a: 0x5B6BF5, b: 0xE6EAFF, w: 0xFFFFFF, k: 0x8A1F4B }, eyeRow: 5, belly: 0xE6EAFF,
    rows: ['.......a', '......aa', '.....aaa', '...aaaaa', '..aaaaaa', '.aaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaabbbbb', 'abbwkwkw', 'abbkkkkk', '.bbbwkwk', '..bbbbbb'] },
];
export const animal = i => CAST[Math.min(Math.max(i | 0, 0), CAST.length - 1)];
export const colorOf = i => css(animal(i).main);

/** Faces: open, left, right, blink, happy, sad, wow. Poses: rest, up. All are 22x25 art pixels. */
export const character = (i, face = 'open', pose = 'rest') => sprite(`cast-${i}-${face}-${pose}`, () => draw(animal(i), face, pose));

function draw(a, face, pose) {
  let g = new Grid(20, 23);
  const body = a.colors.a ?? a.main, belly = a.belly ?? 0xFFF4DC, mouth = a.mouth ?? INK, top = 14 - a.rows.length;
  // body, belly, feet and arms
  g.rect(5, 13, 10, 8, body).rect(7, 15, 6, 5, belly);
  g.rect(5, 21, 4, 1, mix(body, INK, 0.35)).rect(11, 21, 4, 1, mix(body, INK, 0.35));
  if (pose === 'rest') g.rect(3, 15, 2, 4, body).rect(15, 15, 2, 4, body);
  g.art(a.rows, 2, top, a.colors);
  g = g.shaded();
  if (pose === 'up') { // raised arms go in front of the head
    const arm = mix(body, 0xFFFFFF, 0.12);
    for (const [x, dx] of [[0, 1], [18, -1]]) g.rect(x, 8, 2, 5, arm).rect(x + dx, 12, 2, 3, arm).rect(x + dx * 3, 14, 2, 2, arm);
  }
  const y = top + a.eyeRow;
  for (const [x, inner] of [[5, 1], [12, 0]]) { // left and right eyes, each 3 wide
    if (face === 'blink') g.rect(x, y + 2, 3, 1, INK);
    else if (face === 'happy') {
      const c = mouth !== INK || a.name === 'Panda' ? 0xFFFFFF : INK;
      g.set(x, y + 2, c); g.set(x + 1, y + 1, c); g.set(x + 2, y + 2, c);
    } else if (face === 'sad') {
      g.rect(x, y + 1, 3, 3, 0xFFFFFF).rect(x + inner, y + 2, 2, 2, INK).rect(x, y, 3, 1, INK);
      g.set(inner ? x : x + 2, y + 1, INK);
    } else if (face === 'wow') g.rect(x - 1 + inner, y - 1, 3, 5, 0xFFFFFF).rect(x + inner, y + 1, 1, 2, INK);
    else {
      const px = face === 'left' ? x : face === 'right' ? x + 1 : x + inner;
      g.rect(x, y, 3, 4, 0xFFFFFF).rect(px, y + 1, 2, 3, INK);
      g.set(px, y + 1, 0xFFFFFF);
    }
  }
  if (a.mouthRow !== undefined) {
    const m = top + a.mouthRow;
    if (face === 'happy' || face === 'wow') g.rect(8, m, 4, 1, mouth).rect(8, m + 1, 4, 1, 0xFF5D7E).rect(9, m + 2, 2, 1, mouth);
    else if (face === 'sad') { g.rect(9, m, 2, 1, mouth); g.set(8, m + 1, mouth); g.set(11, m + 1, mouth); }
    else { g.set(8, m, mouth); g.set(11, m, mouth); g.rect(9, m + 1, 2, 1, mouth); }
  }
  return g.outlined();
}
