// Checks the web page's Farkle scoring against the app's.
// In CouchCrowd/Packages/PartyCore: FARKLE_TABLE=/tmp/farkle.txt swift test --filter writeScoreTable
// then: node couchcrowd/farkle/test.mjs /tmp/farkle.txt
import { readFileSync } from 'node:fs';
import { value, best } from './rules.js';

const rows = readFileSync(process.argv[2], 'utf8').trim().split('\n');
let bad = 0;
for (const row of rows) {
  const [d, v, b] = row.split(' ');
  const dice = [...d].map(Number);
  const mine = value(dice), want = v === '-' ? null : Number(v);
  if (mine !== want || best(dice).score !== Number(b)) { bad++; if (bad < 10) console.log('differs:', d, { want, mine, wantBest: b, best: best(dice).score }); }
}
console.log(`${rows.length} rolls checked, ${bad} differ`);
process.exit(bad ? 1 : 0);
