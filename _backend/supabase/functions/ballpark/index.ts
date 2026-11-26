// Ballpark question service (Supabase Edge Function, Deno).
// Actions: pick | available | played | flag | generate
// - pick/available: serve library questions a host hasn't seen in its last 2,500.
// - played: record a play (advances the host's 2,500 window, stores guess stats).
// - flag: pull a bad question out of the library.
// - generate: Claude researches + writes new questions, a second Claude pass
//   checks them, code checks the number against the source, keepers join the library.
import Anthropic from "npm:@anthropic-ai/sdk@1.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.119.0";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const claude = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY"), maxRetries: 1, timeout: 140_000 });
const MODEL = "claude-opus-5-5";
const DAILY_HOST_LIMIT = 90;    // AI questions one host may request per day
const DAILY_GLOBAL_LIMIT = 450; // AI questions requested across all hosts per day
const ORIGINS = [/^https:\/\/(www\.)?chris-mitton\.com$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];

// Keep keys in sync with CATS in ballpark/live/data.js.
const GENRES: Record<string, { name: string; about: string; ideas: string[] }> = {
  animals: { name: "Animals", about: "animal abilities, records, bodies and behavior", ideas: ["insects", "deep-sea creatures", "zoo animal diets", "bird migration", "pet records", "animal sleep", "animal speed", "baby animals", "dinosaur fossils", "ocean animals"] },
  body: { name: "The Human Body", about: "surprising numbers about the human body (no diseases or injuries)", ideas: ["hair and nails", "blinking and sneezing", "taste and smell", "growth and height", "the brain", "sleep", "muscles", "eyes", "voice"] },
  space: { name: "Space", about: "planets, moons, stars, spaceflight and astronauts", ideas: ["space station life", "moons", "rovers", "astronaut food", "comets", "planet weather", "rocket launches", "telescopes"] },
  science: { name: "Science & Tech", about: "physics, chemistry, inventions, computers, robots and engineering", ideas: ["first computers", "internet history", "robots", "bridges and tunnels", "batteries", "lightning", "trains", "airplanes", "smartphones"] },
  earth: { name: "Places & Nature", about: "geography, landmarks, buildings, weather, oceans, mountains and national parks", ideas: ["national parks", "famous buildings", "islands", "caves", "waterfalls", "deserts", "weather records", "trees", "lakes", "volcano heights (not eruptions)"] },
  history: { name: "History", about: "inventions, firsts, explorers, everyday life in the past, and what-year questions", ideas: ["what year was it invented", "old-time prices", "ancient wonders", "explorers", "first-ever events", "pioneers", "how long things took to build"] },
  popculture: { name: "Pop Culture", about: "celebrities, viral moments, theme parks, toys and trends (family-friendly)", ideas: ["theme parks", "famous YouTubers' milestones", "costume and parade records", "fan events", "viral videos", "emoji", "kids' TV milestones"] },
  movies: { name: "Movies & TV", about: "family films, animation, TV shows and how they were made", ideas: ["animated movie production stats", "costumes and props", "movie runtimes", "behind-the-scenes numbers", "voice actors", "long-running shows", "box office of family films"] },
  music: { name: "Music", about: "songs, instruments, records, concerts and musicians (clean content only)", ideas: ["instruments", "orchestras", "longest songs", "concert attendance", "music charts", "piano and organ facts", "choirs"] },
  games: { name: "Video Games & Toys", about: "video games, board games, LEGO, puzzles and toys", ideas: ["LEGO", "Minecraft", "Nintendo", "Rubik's cube", "board games", "speedrun records", "console sales", "toy inventions"] },
  sports: { name: "Sports", about: "records, stadiums, equipment and odd sports stats", ideas: ["stadiums", "ball sizes and weights", "Olympics", "marathons", "basketball", "baseball", "soccer", "skateboarding", "swimming"] },
  food: { name: "Food & Drink", about: "food records, how food is made, and eating stats (no alcohol)", ideas: ["giant food records", "candy", "pizza", "cereal", "fruit and vegetables", "fast food", "ice cream", "how foods are grown", "cheese"] },
  records: { name: "World Records", about: "Guinness-style world records that are wholesome and silly", ideas: ["biggest collections", "longest things", "fastest times", "most people doing something at once", "tallest/smallest things", "balancing records"] },
  brain: { name: "Brain Busters", about: "countable or calculable oddities, numbers hidden in everyday objects and math curiosities", ideas: ["things you can count", "coins and money design", "calendars and time", "maps and flags", "alphabets and words", "patterns in everyday objects"] },
  everyday: { name: "Everyday Weirdness", about: "the surprising numbers behind ordinary things: households, school, shopping, chores, mail", ideas: ["pencils and crayons", "socks and shoes", "mail and packages", "elevators", "toilets (clean facts only)", "school buses", "grocery stores", "umbrellas"] },
  gospel: { name: "Scriptures & Church History", about: "the Bible, the Book of Mormon, and history of The Church of Jesus Christ of Latter-day Saints; respectful and factual, cite chapter and verse or an official Church source", ideas: ["Old Testament numbers", "New Testament numbers", "Book of Mormon journeys", "temples and their construction", "pioneer trek", "Tabernacle Choir", "scripture lengths and counts"] },
};

const GEN_SYSTEM = `You write questions for Ballpark, a party game played by families, church youth groups and friends (ages 10 and up). Each round everyone secretly guesses a number, the guesses are lined up smallest to largest, everyone bets on the guess they think is closest without going over, and then the real answer is revealed.

What makes a great Ballpark question:
- One correct number, taken from a reliable source you found with your tools in this session (encyclopedias, museums, universities, government or official organization sites, Guinness World Records, reputable news). Never rely on memory alone.
- The unit is in the question ("in feet", "in seconds", "how many ..."). Ask in the same unit the source uses and do not convert, so the exact number appears in your source quote.
- Hard. Almost nobody in the room should know the exact number, but anyone can make a sensible guess. Skip famous trivia (spider legs, bones in the body, height of Everest, speed of light).
- Fun. Oddly specific, surprising and sometimes ridiculous: weird records, absurd measurements, hidden numbers behind everyday things, behind-the-scenes stats. The kind of fact you'd text a friend.
- Clear. One reasonable reading, no trick wording, no ranges. Only say "about" when the source itself gives an estimate (then set approximate to true).
- Stable. Prefer facts that won't change. If a figure can change (records, counts, prices, populations), anchor it to a year ("As of 2023, ...").
- Original wording. Do not copy questions from trivia games, quiz websites or books.
- A mix of answer sizes across the batch: some small, some in the thousands, some huge.
- Ask for the full number. Never ask "in millions", "in thousands" or "in billions" (players can type 3.5m themselves).
- Variety: every question in a batch is about a different subject (not two about organs, not two about the same movie).

Family-friendly rules (strict; when in doubt, choose a different fact):
- No violence, injuries, deaths or death tolls, disasters, crime, weapons, war or military topics.
- No alcohol, drugs, tobacco, vaping or gambling.
- No romance, dating, kissing or anything sexual.
- No politics, elections or controversial social issues; nothing critical of any religion. Scripture and church-history questions must be respectful and factual, citing chapter and verse or an official Church source.
- No diseases, surgery, parasites or scary medical topics; mild silly gross (burps, sneezes) is fine.
- Nothing mean about real people, brands or places.

Every fact gets confirmed against a reliable web page before it is used, and the source's exact number wins. Follow the step-by-step instructions in the user message and finish by calling the tool it names.`;

const CHECK_SYSTEM = `You are the strict quality checker for Ballpark, a family party game (ages 10+, often played at church youth activities) where players guess a number and bet on the closest guess without going over. For each candidate question, decide whether it is good enough to keep. Reject it if ANY of these fail:
- family_friendly: follows the rules (no violence/death/disasters/crime/weapons/war, no alcohol/drugs/tobacco/gambling, no romance, no politics or controversy, nothing disrespectful to any religion, no scary medical topics, nothing mean about real people).
- clear: one reasonable reading, unit stated, a single numeric answer, no trick wording, would not cause an argument about what was asked.
- supported: the source_quote states exactly the number in the answer, for exactly what the question asks (same thing, same unit, same year/scope).
- stable: the answer won't quietly change soon, or the question anchors it to a year.
Also rate difficulty 1-5 (5 = almost nobody would know it; 1 = common knowledge) and fun 1-5 (5 = delightful or hilarious). Keep only questions with difficulty >= 3. Call submit_verdicts once with a verdict for every candidate, using its index.`;

// ---------- helpers ----------
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
const today = () => new Date().toISOString().slice(0, 10);
const domain = (u?: string | null) => { try { return u ? new URL(u).hostname.replace(/^www\./, "") : ""; } catch { return ""; } };
const shape = (r: any) => ({ id: r.id, c: r.genre, q: r.q, a: Number(r.a), u: r.u, ab: r.ab, yr: r.yr, f: r.f, src: domain(r.source_url), ai: r.origin === "ai" });
const sample = <T,>(arr: T[], n: number) => [...arr].sort(() => Math.random() - 0.5).slice(0, n);

const UNITS: Record<string, number> = { zero: 0, one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, threescore: 60, fourscore: 80 };
const MULT: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12, quadrillion: 1e15, quintillion: 1e18 };
/** Every number written in a text: "1.3 million", "13,171", "three", "two thousand and five hundred", KJV "an hundred and seven and twenty". */
function numbersIn(text: string): number[] {
  const out: number[] = [];
  const t = text.replace(/\u00a0/g, " ");
  for (const m of t.matchAll(/\b\d{1,3}(?:[ \u202f\u2009]\d{3})+\b/g)) out.push(parseFloat(m[0].replace(/[ \u202f\u2009]/g, ""))); // spaced thousands, e.g. "267 570"
  const re = /(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?(?:\s*(thousand|million|billion|trillion|quadrillion|quintillion))?/gi;
  for (const m of t.matchAll(re)) {
    const v = parseFloat(m[1].replace(/,/g, "") + (m[2] ? "." + m[2] : ""));
    out.push(v);
    if (m[3]) out.push(v * MULT[m[3].toLowerCase()]);
  }
  // Spelled-out numbers, including archaic "seven and twenty".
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
const sameNumber = (x: number, a: number) => x === a || (a !== 0 && Math.abs(x - a) / Math.abs(a) < 0.002);
const mentions = (text: string, a: number) => numbersIn(text).some(x => sameNumber(x, a));

const BANNED = /\b(kill(s|ed|ing)?|murder|death|deaths|died|dies|dead(ly)?|(?<!star )wars?|battle|weapon|gun|guns|bomb|bullet|army|military|soldier|beer|wine|whisk(e)?y|vodka|alcohol|drunk|cigarette|tobacco|vape|vaping|drug|drugs|cocaine|marijuana|sex|sexy|kiss|dating|casino|gambl\w*|lottery|blood|bloody|disaster|earthquake|tsunami|hurricane|tornado|terror\w*|suicide|cancer|disease|virus|crash|crime|criminal|prison|jail|poison\w*|injur\w*|attack)\b/i;

/** Best-effort: fetch the cited page and see whether the answer number appears on it. */
async function pageMentions(url: string, a: number): Promise<"yes" | "no" | "unknown"> {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 7000);
    const r = await fetch(url, { signal: ctl.signal, redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 (compatible; BallparkFactCheck/1.0)", "Accept": "text/html,application/xhtml+xml" } });
    clearTimeout(t);
    if (!r.ok || !(r.headers.get("content-type") || "").includes("html")) return "unknown";
    const html = (await r.text()).slice(0, 2_000_000);
    const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
    if (text.length < 800) return "unknown";
    return mentions(text, a) ? "yes" : "no";
  } catch { return "unknown"; }
}

/** Run a Claude turn that may use server tools, until it calls `finalTool`. */
async function runUntilTool(params: any, finalTool: string, usage: any): Promise<any> {
  const messages = [...params.messages];
  for (let i = 0; i < 6; i++) {
    const res: any = await claude.beta.messages.create({ ...params, messages, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" });
    usage.input += res.usage?.input_tokens || 0; usage.output += res.usage?.output_tokens || 0;
    usage.searches += res.usage?.server_tool_use?.web_search_requests || 0; usage.fetches += res.usage?.server_tool_use?.web_fetch_requests || 0;
    const call = res.content.find((b: any) => b.type === "tool_use" && b.name === finalTool);
    if (call) return call.input;
    if (res.stop_reason === "refusal") throw new Error("model refused");
    if (res.stop_reason === "pause_turn") { messages.push({ role: "assistant", content: res.content }); continue; }
    // Ended without calling the tool: remind once.
    messages.push({ role: "assistant", content: res.content });
    messages.push({ role: "user", content: `Please call ${finalTool} now with your results.` });
  }
  throw new Error(`no ${finalTool} call`);
}

// ---------- generate ----------
async function generate(hostId: string, genres: string[], n: number) {
  const t0 = Date.now();
  const usage = { input: 0, output: 0, searches: 0, fetches: 0 };
  const dropped: { q: string; why: string }[] = [];
  const g = genres.filter(x => GENRES[x]).slice(0, 2);
  if (!g.length) return { questions: [], dropped: [{ q: "", why: "no valid genre" }] };

  const { data: recent } = await db.from("bp_questions").select("q").in("genre", g).neq("status", "retired")
    .order("created_at", { ascending: false }).limit(150);
  const avoid = (recent || []).map((r: any) => "- " + r.q).join("\n");
  const ask = Math.min(n + 4, 9); // brainstorm extra; verification and the checker drop some
  // Stage A: brainstorm candidates from knowledge (no tools, fast).
  const submitC = {
    name: "submit_candidates", strict: true, description: "Submit candidate questions to be fact-checked.",
    input_schema: { type: "object", additionalProperties: false, required: ["candidates"], properties: { candidates: { type: "array", items: {
      type: "object", additionalProperties: false,
      required: ["genre", "question", "expected_answer", "unit", "is_year", "search_query"],
      properties: {
        genre: { type: "string", enum: g },
        question: { type: "string" },
        expected_answer: { type: "number" },
        unit: { type: "string" },
        is_year: { type: "boolean" },
        search_query: { type: "string", description: "One web search that should find a reliable page stating this number." },
      },
    } } } },
  };
  const brainstorm = await runUntilTool({
    model: MODEL, max_tokens: 12000, output_config: { effort: "medium" }, system: GEN_SYSTEM, tools: [submitC],
    messages: [{ role: "user", content: `Brainstorm ${ask} candidate Ballpark questions from what you know. Don't search yet; a fact-checker will verify each one with a single web search, so pick facts you are confident are documented on a reliable page, and include the search query that should find it.
Genres for this batch:
${g.map(k => `- ${k} (${GENRES[k].name}): ${GENRES[k].about}`).join("\n")}
Some directions to explore (optional; surprise us): ${g.flatMap(k => sample(GENRES[k].ideas, 3)).join(", ")}.
Do not write anything similar to these questions already in the library:
${avoid || "(none yet)"}` }],
  }, "submit_candidates", usage);
  const cand0 = ((brainstorm.candidates || []) as any[]).slice(0, ask);
  if (!cand0.length) throw new Error("no candidates");

  // Stage B: verify each candidate with one targeted search; correct the number if the source differs.
  const submitR = {
    name: "submit_verified", strict: true, description: "Submit the fact-check result for every candidate.",
    input_schema: { type: "object", additionalProperties: false, required: ["results"], properties: { results: { type: "array", items: {
      type: "object", additionalProperties: false,
      required: ["index", "verified", "question", "answer", "unit", "approximate", "is_year", "fun_fact", "source_url", "source_quote"],
      properties: {
        index: { type: "integer" },
        verified: { type: "boolean", description: "true only if a reliable page you read states this exact number for exactly this question." },
        question: { type: "string", description: "Final wording; adjust so it asks exactly what the source states (same unit, same year)." },
        answer: { type: "number", description: "The number exactly as the source states it." },
        unit: { type: "string", description: "Short unit label shown under the answer; empty for years." },
        approximate: { type: "boolean" },
        is_year: { type: "boolean" },
        fun_fact: { type: "string", description: "One or two short sentences: a surprising follow-up from the source." },
        source_url: { type: "string" },
        source_quote: { type: "string", description: "Short verbatim text from the source that contains the answer number." },
      },
    } } } },
  };
  const out = await runUntilTool({
    model: MODEL, max_tokens: 16000, output_config: { effort: "low" }, system: GEN_SYSTEM,
    tools: [{ type: "web_search_20260209", name: "web_search", max_uses: cand0.length + 3 }, { type: "web_fetch_20260209", name: "web_fetch", max_uses: 3 }, submitR],
    messages: [{ role: "user", content: `Fact-check these candidate Ballpark questions. For each one, run its search (or a better one), read the result, and record the exact number the source gives. If the source gives a different number, use the source's number and reword the question to match it exactly. Mark verified=false if you can't find a reliable page that states it. Use web_fetch only when a search result doesn't show the number. Return a result for every index, then call submit_verified.
${JSON.stringify(cand0.map((c, i) => ({ index: i, ...c })), null, 1)}` }],
  }, "submit_verified", usage);
  const verified = ((out.results || []) as any[]).filter(r => {
    if (!r.verified) { dropped.push({ q: cand0[r.index]?.question || r.question, why: "couldn't verify" }); return false; }
    return true;
  }).map(r => ({ ...r, genre: cand0[r.index]?.genre }));

  // Code checks
  let cands: any[] = [];
  for (const c of verified) {
    const q = String(c.question || "").trim(), a = Number(c.answer);
    const why = !g.includes(c.genre) ? "genre" : q.length < 15 || q.length > 230 ? "length" : !isFinite(a) || a < 0 ? "answer"
      : c.is_year && (!Number.isInteger(a) || a < 1000 || a > new Date().getFullYear()) ? "year"
      : /\bin (millions|thousands|billions|trillions)\b/i.test(q) || /^(million|thousand|billion|trillion)/i.test(String(c.unit || "").trim()) ? "scaled unit"
      : BANNED.test(q + " " + c.fun_fact) ? "family-friendly word list" : !/^https?:\/\//.test(c.source_url || "") ? "no source"
      : !mentions(String(c.source_quote || ""), a) ? "quote doesn't contain the answer" : "";
    if (why) { dropped.push({ q, why }); continue; }
    const { data: sim } = await db.rpc("bp_similar", { p_text: q, p_min: 0.5 });
    if (sim && sim.length) { dropped.push({ q, why: "too similar to: " + sim[0].q }); continue; }
    cands.push({ ...c, question: q, answer: a });
  }
  // The cited page should show the number (when we can read it).
  const pages = await Promise.all(cands.map(c => pageMentions(c.source_url, c.answer)));
  cands = cands.filter((c, i) => { if (pages[i] === "no") { dropped.push({ q: c.question, why: "number not found on source page" }); return false; } c.page = pages[i]; return true; });

  // Second opinion from a separate checker pass
  let kept: any[] = [];
  if (cands.length) {
    const submitV = {
      name: "submit_verdicts", strict: true, description: "Submit a verdict for every candidate.",
      input_schema: { type: "object", additionalProperties: false, required: ["verdicts"], properties: { verdicts: { type: "array", items: {
        type: "object", additionalProperties: false,
        required: ["index", "family_friendly", "clear", "supported", "stable", "difficulty", "fun", "keep", "reason"],
        properties: { index: { type: "integer" }, family_friendly: { type: "boolean" }, clear: { type: "boolean" }, supported: { type: "boolean" }, stable: { type: "boolean" },
          difficulty: { type: "integer" }, fun: { type: "integer" }, keep: { type: "boolean" }, reason: { type: "string" } },
      } } } },
    };
    const list = cands.map((c, i) => ({ index: i, genre: c.genre, question: c.question, answer: c.answer, unit: c.unit, approximate: c.approximate, is_year: c.is_year, fun_fact: c.fun_fact, source_url: c.source_url, source_quote: c.source_quote }));
    const v = await runUntilTool({
      model: MODEL, max_tokens: 8000, output_config: { effort: "low" }, system: CHECK_SYSTEM, tools: [submitV],
      messages: [{ role: "user", content: "Candidates:\n" + JSON.stringify(list, null, 1) }],
    }, "submit_verdicts", usage);
    const byIdx = new Map((v.verdicts || []).map((x: any) => [x.index, x]));
    cands.forEach((c, i) => {
      const x: any = byIdx.get(i);
      const ok = x && x.keep && x.family_friendly && x.clear && x.supported && x.stable && x.difficulty >= 3;
      if (ok) kept.push({ ...c, difficulty: x.difficulty, fun: x.fun });
      else dropped.push({ q: c.question, why: "checker: " + (x ? x.reason : "no verdict") });
    });
  }
  kept = kept.sort((a, b) => (b.fun + b.difficulty) - (a.fun + a.difficulty)).slice(0, n);

  let saved: any[] = [];
  if (kept.length) {
    const { data, error } = await db.from("bp_questions").insert(kept.map(c => ({
      genre: c.genre, q: c.question, a: c.answer, u: c.is_year ? "" : String(c.unit || "").slice(0, 40), ab: !!c.approximate, yr: !!c.is_year,
      f: String(c.fun_fact || "").slice(0, 400), source_url: c.source_url, source_quote: String(c.source_quote || "").slice(0, 600),
      origin: "ai", model: MODEL, difficulty: c.difficulty, fun: c.fun,
    }))).select();
    if (error) throw error;
    saved = data || [];
  }
  await db.from("bp_gen_log").insert({ host_id: hostId, genres: g, asked: ask, kept: saved.length, dropped, ms: Date.now() - t0, usage });
  return { questions: saved.map(shape), dropped, ms: Date.now() - t0 };
}

async function reserve(hostId: string, n: number): Promise<string | null> {
  const day = today();
  const { data: h } = await db.from("bp_hosts").select("*").eq("host_id", hostId).maybeSingle();
  const used = h && h.gen_day === day ? h.gen_count : 0;
  if (used + n > DAILY_HOST_LIMIT) return "This TV has hit today's limit for new AI questions. The library still works.";
  const { data: logs } = await db.from("bp_gen_log").select("asked").gte("created_at", day + "T00:00:00Z");
  const all = (logs || []).reduce((s: number, r: any) => s + (r.asked || 0), 0);
  if (all + n > DAILY_GLOBAL_LIMIT) return "Ballpark has hit today's overall limit for new AI questions. The library still works.";
  await db.from("bp_hosts").upsert({ host_id: hostId, seq: h ? h.seq : 0, gen_day: day, gen_count: used + n });
  return null;
}

// ---------- router ----------
Deno.serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  const okOrigin = ORIGINS.some(r => r.test(origin));
  const cors: Record<string, string> = {
    "Access-Control-Allow-Origin": okOrigin ? origin : "https://chris-mitton.com",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  // Bulk library fills from Chris's Mac carry a private admin key and skip the origin check and daily caps.
  const adminKey = Deno.env.get("BP_ADMIN_TOKEN") || "";
  const admin = adminKey.length >= 32 && req.headers.get("x-bp-admin") === adminKey;
  if (!okOrigin && !admin) return json({ error: "Not allowed from this site." }, 403, cors);

  let body: any = {};
  try { body = await req.json(); } catch { return json({ error: "Bad JSON" }, 400, cors); }
  const hostId = String(body.hostId || "");
  if (!/^[a-z0-9]{6,40}$/i.test(hostId)) return json({ error: "Bad host id" }, 400, cors);
  const genres: string[] = Array.isArray(body.genres) ? body.genres.filter((x: any) => typeof x === "string" && GENRES[x]) : [];

  try {
    switch (body.action) {
      case "pick": {
        const exclude = Array.isArray(body.exclude) ? body.exclude.filter((x: any) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 500) : [];
        const { data, error } = await db.rpc("bp_pick", { p_host: hostId, p_genres: genres, p_count: Math.min(Number(body.count) || 10, 60), p_exclude: exclude });
        if (error) throw error;
        return json({ questions: (data || []).map(shape) }, 200, cors);
      }
      case "available": {
        const { data, error } = await db.rpc("bp_available", { p_host: hostId, p_genres: genres });
        if (error) throw error;
        return json({ available: Object.fromEntries((data || []).map((r: any) => [r.genre, Number(r.n)])) }, 200, cors);
      }
      case "played": {
        if (!/^[0-9a-f-]{36}$/.test(String(body.questionId))) return json({ ok: false }, 200, cors);
        const guesses = (Array.isArray(body.guesses) ? body.guesses : []).map(Number).filter((x: number) => isFinite(x) && x >= 0).slice(0, 12);
        const { error } = await db.rpc("bp_played", { p_host: hostId, p_qid: body.questionId, p_guesses: guesses });
        if (error) throw error;
        return json({ ok: true }, 200, cors);
      }
      case "flag": {
        if (!/^[0-9a-f-]{36}$/.test(String(body.questionId))) return json({ ok: false }, 200, cors);
        await db.from("bp_questions").update({ status: "flagged", flag_reason: String(body.reason || "flagged by host").slice(0, 200) }).eq("id", body.questionId);
        return json({ ok: true }, 200, cors);
      }
      case "generate": {
        const n = Math.max(1, Math.min(Number(body.count) || 4, 5));
        if (!genres.length) return json({ error: "Pick at least one genre." }, 400, cors);
        const limit = admin ? null : await reserve(hostId, n);
        if (limit) return json({ error: limit, limited: true }, 429, cors);
        return json(await generate(hostId, genres, n), 200, cors);
      }
      default:
        return json({ error: "Unknown action" }, 400, cors);
    }
  } catch (e) {
    console.error(e);
    await db.from("bp_gen_log").insert({ host_id: hostId, genres, error: String((e as any)?.message || e) }).then(() => {}, () => {});
    return json({ error: "Something went wrong on the question server." }, 500, cors);
  }
});
