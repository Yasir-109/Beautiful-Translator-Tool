# Beautiful Translator — future features

Living list of work that is **wanted** and **not yet built**. The live product
is still: one sentence in, interlinear breakdown out. These items grow a
library and review loop around that, then ways to get a sentence into the
composer without typing.

Status: `wanted` · `shaped` · `building` · `shipped` · `parked`

When a feature ships, move it to **Shipped** at the bottom. Do not delete
history — mark the date and the surface that owns it.

---

## Sequence

Capture and review both depend on a personal library. Voice layers onto
words the user is already looking at. Build in this order unless a later
item is unblocked on its own:

```
Saved Translations ──► Saved Words ──┬──► Quiz on saved words
                                     └──► Anki-like review
OCR ──► Screen capture (still) ──► Screen capture (live / recording)
Saved Words / breakdown ──► Voice (transcription display, then playback)
```

OCR and the library can proceed in parallel. Live capture is last: it is a
platform decision, not a UI tweak. Voice can start once word cards exist;
playback can follow transcription display.

---

## Library

The existing `translations` table in libSQL is an **engine cache** (hash of
text + languages + engine). It is not a user’s library. Saved items must be
a separate store, keyed by the person (or this browser) and never evicted
because a cache version bumped.

Default assumption until we decide otherwise: **no accounts**. Persist
locally (IndexedDB or the same libSQL file behind new tables). Sync /
multi-device is a later question, not a blocker for v1.

### Saved translations

**Status:** wanted

Keep a sentence the user actually cares about, with the full breakdown
attached: word cards, lexical notes, interpretation, language pair, date.

- Save from the current result (pin / bookmark), not from every request.
- Re-open a saved line into the same desk: cards, notes, `fin.`
- List / search / filter by source language and date.
- Distinct from `GET /cache` — that endpoint is for the engine, not the learner.

**Open:** tags or folders? Export (JSON / Anki package) in this slice or later?

### Saved words

**Status:** wanted

Lift a token (or an idiom span) off a breakdown into a personal lexicon.

- Capture: source form, gloss, POS / tags, language pair, and a pointer back
  to the parent sentence when one exists.
- Saving an idiom saves the **span**, not only the last word.
- Blank glosses stay blank. Do not invent a card to make the deck look full.
- The list is the source of truth for Quiz and Anki-like review.

**Open:** one card per surface form, or merge inflections under a lemma?

---

## Review

### Anki-like review

**Status:** wanted  
**Depends on:** Saved words (and optionally saved translations as extra context)

Spaced repetition over the saved lexicon: due cards, again / hard / good /
easy (or equivalent), interval growth. The point is *returning* to a word
days later, not drilling it in one sitting.

- Show source, ask for gloss — or the reverse.
- Where a word was saved from a sentence, offer that sentence as a hint
  (the interlinear is the product; isolated flashcards are the fallback).
- Honest empty states: nothing due is a quiet desk, not a streak counter.
- Compatible with Anki export is useful; cloning Anki’s UI is not the goal.

**Open:** SM-2 vs FSRS; keep scheduling on-device.

### Quiz on saved words

**Status:** wanted  
**Depends on:** Saved words

A finite session over the current deck: multiple choice, type-the-gloss,
or “which word belongs in this sentence.” Immediate feedback, then stop.

This is **not** the same as Anki-like review. Quiz is practice *now*; Anki
is what comes back *later*. They can share cards and differ only in
scheduling.

**Open:** mix words from several languages in one quiz, or one language per run?

---

## Capture

The composer stays the place a sentence is analyzed. Capture features only
have to **produce text** (and maybe a crop) and drop it into that input.

### OCR

**Status:** wanted

Image → text → existing `POST /translate` pipeline.

- Still image: upload or paste.
- Prefer a path that still works with zero API keys (on-device / Tesseract-class)
  and an optional cloud upgrade, matching the LLM router pattern.
- User must be able to edit the recognized line before it is analyzed.
  OCR errors must not silently become “translations.”

**Open:** which languages at v1 (German / Japanese / Arabic / English first,
same as the rest of the product)?

### Screen capture — still

**Status:** wanted  
**Depends on:** OCR

Grab a region of the screen (or a picked window), run OCR, land in the
composer.

- Browser: Screen Capture API + crop, or a small extension if the page
  cannot see other windows.
- Desktop shell (later) if the browser cannot reach other apps.
- Always a confirmation of the crop and the recognized text.

### Screen capture — live / recording

**Status:** wanted  
**Depends on:** still capture + OCR

Watch a region or a recording and surface new sentences as they appear
(subtitles, UI chrome, a lecture slide).

- Harder than a snapshot: permissions, performance, “what is a sentence,”
  and not flooding the desk with every frame.
- Treat as a **separate product surface** (overlay, extension, or desktop
  companion), not a mode of the current page.
- Privacy: capture stays on-device unless the user has opted into a cloud
  OCR/LLM path. Do not send a live desktop stream to a provider by default.

**Open:** browser extension vs Electron/Tauri vs “record then OCR the file.”

---

## Voice

Hear and read how a line sounds. This sits on the interlinear desk — under
or beside each token, not on a separate “audio settings” page.

The API already carries an optional `phonetic` field per word (deterministic
romanization for Japanese kana and Arabic script on the free path; IPA or
romaji from the LLM when a key is set). The web UI does not show or speak it
yet. Voice features must respect the honesty rule: no invented readings.

### Transcriptions

**Status:** wanted

Show pronunciation metadata where it exists and leave it blank where it does
not.

- Per-token line under the gloss or tags: IPA, romaji, or Arabic
  transliteration — whatever the engine returned for that language.
- Sentence-level transcription when the whole line has a useful reading (e.g.
  Japanese with mixed kanana).
- Distinguish **transliteration** (spelling in Latin letters) from **IPA**
  (phonetic symbols) in the UI when both could appear; do not merge them into
  one ambiguous string.
- Kanji without a known reading, unpointed Arabic vowels, and failed LLM
  phonetics stay empty — same as blank gloss cells.
- Saved words and saved translations should store the transcription that was
  on screen when saved, not re-guess later.

**Open:** user preference for IPA vs friendly romanization when both are
available? Show transcription for function words or only content words?

### Pronunciation help

**Status:** wanted  
**Depends on:** Transcriptions (for “what we’re saying”); optional without them

Let the learner **hear** source text at word, phrase, or sentence scope.

- Tap a word card → hear that token. Tap the sentence row → hear the full line.
- Idiom spans: hear the phrase as one utterance, not letter-by-letter.
- Prefer a free-first path: browser **Web Speech API** / on-device TTS where
  quality is acceptable; optional cloud TTS (same router idea as LLM) for
  languages or voices the free layer handles poorly.
- Playback controls stay minimal: play, stop, maybe slow — no karaoke scrubber
  unless lip-sync becomes a deliberate feature later.
- Rate and voice follow the **source language** of the token, not the UI locale.

**Open:** record-and-compare (user speaks, we score) — useful but a later
slice; start with listen-only. Offline voice packs vs always-network?

### Voice input (later)

**Status:** wanted (parked until transcription + playback exist)

Speak a sentence into the composer instead of typing or OCR.

- Speech-to-text → editable text in the pill → existing translate pipeline.
- Same confirmation step as OCR: the recognized line must be visible and
  editable before analysis runs.
- Not the same as pronunciation help (output vs input). List here so the
  roadmap stays in one file; build after listen + display are solid.

**Open:** push-to-talk vs always-on; browser-only vs native mic APIs.

---

## Out of scope until asked

These are likely to come up; they are **not** committed:

- User accounts, cloud sync, sharing decks
- Full Anki add-on / `.apkg` round-trip as v1
- Teaching a whole textbook, not one sentence
- Changing the cream / lime desk to fit a “study app” chrome

---

## Shipped

_(none yet)_
