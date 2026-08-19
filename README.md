# Beautiful Translator

Paste a sentence in any of 30 languages and get it taken apart rather than
replaced: every word glossed with its part of speech and Leipzig grammatical
tags, phrases flagged where their meaning is not the sum of their parts, idioms
and slang explained with the cultural context that makes them land, and the free
translation underneath.

The interface is **interlinear glossed text** — the notation descriptive
linguists actually use — rendered live, with a critical apparatus keyed by
siglum to the words each entry explains.

```
  Ich            verstehe      nur         Bahnhof
  I              to understand only        –
  PRON.1.SG.NOM  WORD          ADV.FOC     NOUN
      └──────────────── a ────────────────┘
  a  nur Bahnhof verstehen  [idiom]
     literally, "to understand only train station"
     To not understand anything at all; it is complete gibberish to me.
```

## Running it

Requires [Bun](https://bun.sh) 1.2+. No API keys, no accounts, no Docker.

```bash
# Terminal 1 — API
cd server && bun install && bun run dev

# Terminal 2 — web
cd web && bun install && bun run dev
```

Open <http://localhost:5173>. The API listens on port 3000 and writes its cache
to `server/data/translations.db`.

Check that the whole pipeline works across the four target languages:

```bash
cd server && bun scripts/smoke.ts
```

## How the analysis is produced

Everything runs through a **provider router**. Providers are tried in the order
given by `PROVIDER_ORDER`, and any provider whose configuration is missing is
skipped, so the same code path serves both the keyless and the upgraded setup.

| Layer | Free default | With `LLM_API_KEY` set |
|---|---|---|
| Sentence translation | MyMemory (keyless) | The model, in one call |
| Word glosses | Bundled closed-class tables, then MyMemory for open-class words | The model |
| Parts of speech and tags | Closed-class lookup plus morphological cues | The model |
| Phrases | Compositionality probe: translate the n-gram, compare against the joined word glosses | The model |
| Idioms, slang, cultural context | Bundled dictionary, ~45 hand-written entries | Dictionary entries first, model entries for anything it does not cover |
| Pronunciation | Kana and Arabic script romanized deterministically | The model, as IPA |

To turn on the LLM route, point it at any OpenAI-compatible endpoint:

```bash
cd server
cp .env.example .env
# OpenRouter, OpenAI, Groq, Together, or a local Ollama at :11434/v1
echo 'LLM_API_KEY=sk-...' >> .env
```

Nothing else changes. The router puts the model in front, the bundled dictionary
still wins for idioms it covers, and the app keeps working if the model is down
because MyMemory is still behind it in the chain.

### Why function words are never sent to a translation memory

Asking MyMemory to translate a bare `ist` returns whatever segment happened to
contain it — in testing, *"is the following authority:"*. Closed classes are
finite, so they are tagged and glossed from `server/src/data/grammar.ts` instead,
which is both more accurate and fewer network calls. Open-class words still go
out to the engine, and anything that comes back echoing its source, running to a
clause, or arriving punctuated is dropped.

**A blank gloss cell is deliberate.** Unrecoverable phonetics (kanji readings,
unpointed Arabic vowels) and untrustworthy translations are shown as absent
rather than guessed, and the interface is built so an empty cell reads as a
decision instead of a bug.

## Stack

| | |
|---|---|
| Runtime | Bun |
| API | Elysia |
| Storage | libSQL — a local file by default, Turso by changing `DATABASE_URL` |
| Segmentation | `Intl.Segmenter`, which splits Japanese and Thai without a dictionary |
| Detection | Unicode script tests first, `franc-min` for Latin scripts |
| Frontend | SvelteKit 2 · Svelte 5 runes |
| Styling | Tailwind CSS 4, CSS-first tokens |
| Motion | Anime.js 4, dynamically imported so it stays out of first paint |

## Configuration

Every value has a working default; see [`server/.env.example`](server/.env.example)
for the full list. The ones worth knowing:

| Variable | Default | Notes |
|---|---|---|
| `PROVIDER_ORDER` | `llm,libretranslate,mymemory` | Tried left to right |
| `LLM_BASE_URL` | OpenRouter | Any OpenAI-compatible endpoint |
| `LIBRETRANSLATE_URL` | *(off)* | `docker run -p 5000:5000 libretranslate/libretranslate` |
| `MYMEMORY_EMAIL` | *(none)* | Raises the anonymous quota from 5k to 50k words/day |
| `DATABASE_URL` | `file:./data/translations.db` | Use a `libsql://` URL for Turso |
| `RATE_LIMIT_MAX` | `20` per minute | Per IP, fixed window |
| `MAX_CHARS` | `500` | Keeps responses fast |

## API

```http
POST /translate   { "text": "...", "target": "en" }
GET  /languages
GET  /cache?limit=12
```

`POST /translate` returns the source and target languages (with RTL flags), the
full translation and alternatives, `wordByWord` with per-token `pos`, `tags`,
`root` and `phonetic`, `phrases` and `idioms` carrying inclusive `[start, end]`
token spans, plus `engine`, `confidence` and timing.

## Deploying

The web app builds with `adapter-auto`, so Vercel and Netlify need no
configuration; set `VITE_API_URL` to the deployed API. The API is a single Bun
process — Railway, Fly or a small VPS all work. Point `DATABASE_URL` at Turso to
share the cache across instances, and move the rate limiter to Redis if you ever
run more than one.

## Repository

```
server/   Bun + Elysia API, provider router, analysis, cache
  src/data/idioms.ts    hand-written idiom dictionary
  src/data/grammar.ts   closed-class tables per language
  scripts/smoke.ts      end-to-end check across four languages
  scripts/mock-llm.ts   fake OpenAI endpoint for testing the LLM route
web/      SvelteKit frontend
DESIGN.md Visual system and the direction it was built to
PRODUCT.md What the product is and what it refuses to do
FEATURES.md Wanted work that is not built yet (library, review, capture)
```
