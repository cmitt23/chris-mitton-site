# Ballpark question-writing brief

You are writing questions for **Ballpark**, a party game played by families, church youth groups (ages 11–13 and up, Latter-day Saint audience) and friends. Each round everyone secretly types a number on their phone, the guesses are lined up smallest to largest, everyone bets on the guess they think is **closest without going over**, then the real answer is revealed with a fun fact and the source's website name.

## What makes a great question
- **One correct number**, taken from a reliable page you actually read with WebSearch/WebFetch in this task. Never rely on memory alone. Prefer encyclopedias, museums, universities, government or official organization sites, Guinness World Records, reputable news. Avoid quiz/trivia sites and fan wikis as sources when a better source exists.
- **Unit in the question** ("in feet", "in seconds", "how many ..."). Ask in the **same unit the source uses** — don't convert — so the exact number appears in your quote.
- **Ask for the full number.** Never "in millions/thousands/billions" (players can type 3.5m themselves).
- **Hard.** Almost nobody should know the exact number, but anyone can make a sensible guess. Skip famous trivia (spider legs, bones in the body, height of Everest, speed of light, number of US states…).
- **Fun.** Oddly specific, surprising, and at least a third of them **ridiculous or funny**: weird records, absurd measurements, hidden numbers behind everyday things, behind-the-scenes stats — "a fact you'd text a friend".
- **Clear.** One reasonable reading, no trick wording, no ranges. Only use "about" when the source itself gives an estimate (then approximate = true).
- **Stable.** Prefer facts that won't change. If a figure can change (records, counts, prices, populations, sales), anchor it to a year in the question ("As of 2023, …", "In 2019, …").
- **Original wording.** Don't copy questions from trivia games (e.g. Wits & Wagers), quiz sites or books.
- **Variety.** Every question is about a different subject — never two on the same thing (not two about pipe organs, not two about the same movie). Mix answer sizes: some under 50, some in the thousands, some huge. A few "In what year…" questions per genre are welcome (is_year = true, unit = "").
- **Don't duplicate** anything in `existing.json` (same folder) for your genres — also avoid near-duplicates of the same fact.

## Family-friendly rules (strict — when in doubt, pick another fact)
- No violence, injuries, deaths or death tolls, disasters, crime, weapons, war or military topics.
- No alcohol, drugs, tobacco, vaping, gambling.
- No romance, dating, kissing, anything sexual.
- No politics, elections, controversial social issues; nothing critical of any religion. Scripture/church-history questions must be respectful and factual and cite chapter/verse or an official Church source (churchofjesuschrist.org, thetabernaclechoir.org, BYU, Church History Library, etc.).
- No diseases, surgery, parasites, scary medical topics; mild silly gross (burps, sneezes) is fine.
- Nothing mean about real people, brands or places.
- Also avoid these words entirely in question and fun fact (an automatic filter drops them): kill, murder, death, died, dead, war, battle, weapon, gun, bomb, army, military, soldier, beer, wine, alcohol, drunk, cigarette, tobacco, drug, sex, kiss, dating, casino, gamble, lottery, blood, disaster, earthquake, tsunami, hurricane, tornado, terror, suicide, cancer, disease, virus, crash, crime, prison, jail, poison, injury, attack.

## Method
1. Brainstorm candidate facts (you probably already know many obscure ones), then **verify each with WebSearch** (and WebFetch the page when the search snippet doesn't show the number). Use the source's exact number; reword the question to match exactly what the source states.
2. Copy a **short verbatim quote** from the page that contains the answer number written exactly as on the page (e.g. "13,171 miles", "two thousand"). The checker will fetch the page and look for the number, so the URL must be the page that states it.
3. Drop anything you can't confirm and find another.

## Output
Write a JSON array to `<GENRE>.json` in this folder (one file per genre). **Save the file after every ~8 questions** so work isn't lost. Each item:

```json
{
  "genre": "animals",
  "question": "How many …?",
  "answer": 1306,
  "unit": "legs",
  "approximate": false,
  "is_year": false,
  "fun_fact": "One or two short sentences with a surprising follow-up from the source.",
  "source_url": "https://…",
  "source_quote": "…verbatim text containing 1,306…",
  "difficulty": 4,
  "fun": 4
}
```
- `unit`: short label shown under the big number on the TV ("feet", "seconds", "hot dogs"); empty string for years.
- `difficulty` 1–5 (5 = almost nobody knows; keep only 3+). `fun` 1–5.
- Question under ~140 characters; fun_fact under ~200 characters.

When finished, reply with just: per-genre counts written, and anything you couldn't do.
