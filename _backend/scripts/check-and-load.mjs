// Check hand-researched Ballpark questions and build a SQL file to load the keepers.
// Usage: node check-and-load.mjs <folder with <genre>.json files + existing.json> <out.sql>
// Same rules as the `ballpark` Edge Function: answer number must be in the quote and
// (when the page can be read) on the source page; banned words; no "in millions";
// difficulty >= 3; no near-duplicates of each other or of the existing library.
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2], outSql = process.argv[3];
const GENRES = ["animals","body","space","science","earth","history","popculture","movies","music","games","sports","food","records","brain","everyday","gospel"];

const UNITS = { zero: 0, one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, threescore: 60, fourscore: 80 };
const MULT = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12, quadrillion: 1e15, quintillion: 1e18 };
function numbersIn(text) {
  const out = [];
  const t = String(text).replace(/ /g, " ");
  for (const m of t.matchAll(/\b\d{1,3}(?:[ \u202f\u2009]\d{3})+\b/g)) out.push(parseFloat(m[0].replace(/[ \u202f\u2009]/g, ""))); // spaced thousands, e.g. "267 570"
  for (const m of t.matchAll(/(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?(?:\s*(thousand|million|billion|trillion|quadrillion|quintillion))?/gi)) {
    const v = parseFloat(m[1].replace(/,/g, "") + (m[2] ? "." + m[2] : ""));
    out.push(v); if (m[3]) out.push(v * MULT[m[3].toLowerCase()]);
  }
  const words = t.toLowerCase().replace(/-/g, " ").match(/[a-z]+/g) || [];
  let total = 0, cur = 0, any = false;
  const flush = () => { if (any) out.push(total + cur); total = 0; cur = 0; any = false; };
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if ((w === "a" || w === "an") && !["hundred", "thousand", "million", "dozen", "score"].includes(words[i + 1] || "")) { flush(); continue; }
    if (w in UNITS) { cur += UNITS[w]; any = true; }
    else if (w === "hundred" || w === "score" || w === "dozen") { cur = (cur || 1) * (w === "hundred" ? 100 : w === "score" ? 20 : 12); any = true; }
    else if (w in MULT) { total += (cur || 1) * MULT[w]; cur = 0; any = true; }
    else if (w === "and" && any) continue;
    else flush();
  }
  flush();
  return out;
}
const same = (x, a) => x === a || (a !== 0 && Math.abs(x - a) / Math.abs(a) < 0.002);
const mentions = (text, a) => numbersIn(text).some(x => same(x, a));
const BANNED = /\b(kill(s|ed|ing)?|murder|death|deaths|died|dies|dead(ly)?|(?<!star )wars?|battle|weapon|gun|guns|bomb|bullet|army|military|soldier|beer|wine|whisk(e)?y|vodka|alcohol|drunk|cigarette|tobacco|vape|vaping|drug|drugs|cocaine|marijuana|sex|sexy|kiss|dating|casino|gambl\w*|lottery|blood|bloody|disaster|earthquake|tsunami|hurricane|tornado|terror\w*|suicide|cancer|disease|virus|crash|crime|criminal|prison|jail|poison\w*|injur\w*|attack)\b/i;

// trigram similarity (close to Postgres pg_trgm)
const tri = s => { const set = new Set(); for (const w of String(s).toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean)) { const p = "  " + w + " "; for (let i = 0; i < p.length - 2; i++) set.add(p.slice(i, i + 3)); } return set; };
const sim = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n || 1); };

async function pageMentions(url, a) {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 9000);
    const r = await fetch(url, { signal: ctl.signal, redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36", Accept: "text/html,application/xhtml+xml" } });
    clearTimeout(t);
    if (!r.ok || !(r.headers.get("content-type") || "").includes("html")) return "unknown";
    const html = (await r.text()).slice(0, 3_000_000);
    const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&#8217;|&rsquo;/g, "'").replace(/\s+/g, " ");
    if (text.length < 800) return "unknown";
    return mentions(text, a) ? "yes" : "no";
  } catch { return "unknown"; }
}

const existing = JSON.parse(fs.readFileSync(path.join(dir, "existing.json"), "utf8"));
const seenTri = Object.values(existing).flat().map(q => ({ q, t: tri(q) }));
const kept = [], dropped = [];
const all = [];
for (const g of GENRES) {
  const f = path.join(dir, g + ".json");
  if (!fs.existsSync(f)) continue;
  let arr; try { arr = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { dropped.push({ genre: g, q: "(file)", why: "bad JSON: " + e.message }); continue; }
  for (const c of arr) all.push({ ...c, genre: g });
}
for (const c of all) {
  const q = String(c.question || "").trim(), a = Number(c.answer), fact = String(c.fun_fact || "");
  const why = q.length < 15 || q.length > 230 ? "length" : !isFinite(a) || a < 0 ? "answer"
    : c.is_year && (!Number.isInteger(a) || a < 1000 || a > 2026) ? "year"
    : /\bin (millions|thousands|billions|trillions)\b/i.test(q) || /^(million|thousand|billion|trillion)/i.test(String(c.unit || "").trim()) ? "scaled unit"
    : BANNED.test(q + " " + fact) ? "banned word"
    : !/^https?:\/\//.test(c.source_url || "") ? "no source"
    : !mentions(String(c.source_quote || ""), a) ? "quote doesn't contain answer"
    : (Number(c.difficulty) || 3) < 3 ? "too easy" : "";
  if (why) { dropped.push({ genre: c.genre, q, why }); continue; }
  const t = tri(q);
  const dup = seenTri.find(x => sim(t, x.t) >= 0.5);
  if (dup) { dropped.push({ genre: c.genre, q, why: "near-duplicate of: " + dup.q }); continue; }
  seenTri.push({ q, t });
  kept.push({ ...c, question: q, answer: a });
}
// page checks, 8 at a time
let i = 0; const page = new Array(kept.length);
await Promise.all(Array.from({ length: 8 }, async () => { while (i < kept.length) { const k = i++; page[k] = await pageMentions(kept[k].source_url, kept[k].answer); } }));
const final = [];
kept.forEach((c, k) => { if (page[k] === "no") dropped.push({ genre: c.genre, q: c.question, why: "number not on source page" }); else final.push({ ...c, page: page[k] }); });

const lit = s => "'" + String(s ?? "").replace(/'/g, "''") + "'";
const rows = final.map(c => `(${lit(c.genre)}, ${lit(c.question)}, ${c.answer}, ${lit(c.is_year ? "" : String(c.unit || "").slice(0, 40))}, ${!!c.approximate}, ${!!c.is_year}, ${lit(String(c.fun_fact || "").slice(0, 400))}, ${lit(c.source_url)}, ${lit(String(c.source_quote || "").slice(0, 600))}, 'curated', 'claude-code-session', ${Math.min(5, Math.max(3, Number(c.difficulty) || 3))}, ${Math.min(5, Math.max(1, Number(c.fun) || 3))})`);
const sql = rows.length ? `insert into public.bp_questions (genre, q, a, u, ab, yr, f, source_url, source_quote, origin, model, difficulty, fun)
select * from (values
${rows.join(",\n")}
) v(genre, q, a, u, ab, yr, f, source_url, source_quote, origin, model, difficulty, fun)
where not exists (select 1 from public.bp_questions e where e.status <> 'retired' and similarity(e.q, v.q) >= 0.5);
` : "-- nothing to insert\n";
fs.writeFileSync(outSql, sql);
fs.writeFileSync(path.join(dir, "_report.json"), JSON.stringify({ kept: final, dropped }, null, 1));
const by = {}; for (const c of final) by[c.genre] = (by[c.genre] || 0) + 1;
const why = {}; for (const d of dropped) { const k = d.why.replace(/:.*/, ""); why[k] = (why[k] || 0) + 1; }
console.log(JSON.stringify({ submitted: all.length, kept: final.length, pageUnknown: final.filter(c => c.page === "unknown").length, byGenre: by, droppedBy: why }, null, 1));
