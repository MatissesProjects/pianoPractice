# Tune Match & Recall Test — Architecture & Implementation Plan (Milestone 50)

## 1. Vision & Core Purpose
**Tune Match & Recall Test (`🔍 Tune Test`)** adds an 8th dedicated tab to Piano Practice Lab that lets pianists play any melody on their MIDI keyboard or on-screen piano keys and immediately measure **how close their tune is to existing songs in the 80+ song catalog** — both in **Free Tune Matcher** mode and in structured **Recall Test** mode.

### Two Complementary Modes
1. **🔍 Free Tune Matcher**:
   - Play any melody freely — starting from the beginning or the chorus, in any key or octave, at any tempo.
   - As you play (3+ notes), the engine ranks the closest matching songs across the entire `songDatabase` in real time.
   - Shows overall closeness %, Melody %, Interval Contour %, Rhythm Similarity % (optional), Key/Transposition badge (`Exact Key +5` vs `Transposed ±N st`), matched measure range, and a color-coded **Note-by-Note Alignment Diff**.
   - One-click actions to **🔊 Hear Matched Phrase**, **🧪 Test Me on This Song**, or **🎼 Practice in Repertoire**.
2. **🧪 Recall Test (Play-by-Ear / Memory Test)**:
   - Pick any catalog song (or roll **🎲 Random Song** filtered by category) and select phrase scope (`First 4 Bars`, `First 8 Bars`, or `Full Song`).
   - Optional non-spoiler study aids: **🔊 Hear Preview** (audition the target phrase) and **🎹 Show Starting Note** (briefly reveals/lights the opening key without exposing the sheet music).
   - Play the tune from memory, then click **✅ Finish & Grade Test** to receive a full **Test Report Card** (`S/A/B/C/D` grade, breakdown metrics, note-by-note diff with lyrics/measures, side-by-side "Hear Your Take" vs "Hear Real Song" audition, and persisted `localStorage` best scores & history).

---

## 2. Melody Matching & Scoring Engine (`theory.js`)

All matching math lives as pure, deterministic, UMD-exported functions in `theory.js`:

- **`extractSongMelodySequence(song)`**:
  - Parses `song.rh` (falling back to `song.lh`) via `parseToken()`.
  - Merges tied continuations (`~`) into the preceding attack rather than double-counting them.
  - Folds rests (`-`) into the previous note's inter-onset interval (`ioiBeats`) so rhythmic spacing stays authentic.
  - Extracts the soprano (highest MIDI) voice from polyphonic chords/dyads (`C4+E4:1`).
  - Attaches measure number, beat offset, and optional aligned lyric syllable.
- **`extractSongPhrase(song, scope)`**:
  - Slices `extractSongMelodySequence(song)` to `opening_4` (bars 1–4), `opening_8` (bars 1–8), or `full`.
- **`compareMelodyToSong(playedNotes, songOrSeq, options)`**:
  - **Transposition Discovery**: Histogram voting across `(playedMidi - targetMidi)` weighted by local interval agreement discovers the optimal semitone shift `k ∈ [-24, +24]` (always testing `0` and `±12`). Respects `strictKey: true` when exact-key testing is requested.
  - **Sequence Alignment (DP)**:
    - Semi-global alignment (free target prefix/suffix gaps) in Free Match mode so playing a chorus or opening hook matches cleanly.
    - Global phrase alignment in Recall Test mode so skipping half the test phrase scores accurately.
    - Pitch-proximity substitution scores: Exact `0 st` (`+1.00`), Close `±1 st` (`+0.55`), Close `±2 st` (`+0.25`), Wrong `≥3 st` (`-0.55`), Gap/Skip/Extra (`-0.50`), plus stepwise interval continuity bonus.
  - **Tempo-Independent Rhythm Similarity (Optional)**:
    - Compares log-ratios of consecutive aligned Inter-Onset Intervals (IOIs) normalized by median duration, yielding `rhythmScore (0..100)` and `estimatedBpm`.
  - **Exact-Key Bonus & Grading**:
    - `exact_pitch` (`shift === 0`): `+5` bonus points (capped at 100).
    - `exact_key_octave` (`shift % 12 === 0 && shift !== 0`): `+3` bonus points.
    - `transposed`: `0` bonus (with interval label such as `+7 st (Up P5)`).
    - Grades: `S ≥ 95`, `A ≥ 85`, `B ≥ 72`, `C ≥ 55`, `D < 55`.
- **`rankMatchingSongs(playedNotes, songs, options)`**:
  - Ranks all songs in `songDatabase` using cached extracted melody sequences for instant `<5ms` keystroke updates.

---

## 3. File Architecture & Integration

| File | Responsibility |
| :--- | :--- |
| `theory.js` | Pure melody extraction, transposition-aware DP alignment, tempo-independent rhythm scoring, ranking, and phrase slicing exports |
| `js/tune-test.js` | Self-contained `window.TuneTestLab` controller for Free Tune Matcher, Recall Test, SVG melody contour plot, audio playback audition, Repertoire handoff, and `localStorage` test history |
| `index.html` | 8th nav tab (`data-mode="tune-test"`), `#panelTuneTest` workspace markup, and `<script src="js/tune-test.js"></script>` |
| `styles.css` | Scoped `.tune-test-*` responsive styles matching Piano Practice Lab's visual design system |
| `js/edu-modes.js` | Register `#panelTuneTest` in `initModeNavigation()` and route `activeEducationalMode === "tune-test"` in `handleEducationalNoteInput()` |
| `js/app.js` | Call `window.TuneTestLab.init()` during application bootstrap |
| `tests/test_education.js` | Test 26: Comprehensive unit tests for melody extraction, exact/transposed/partial/imperfect matching, rhythm ratios, strict-key mode, and ranking |
| `tests/test_score_engine.js` | Test 48: DOM integrity, syntax/CSS checks, and headless VM simulation of Free Tune Matcher + Recall Test grading |

---

## 4. Implementation Milestones (Milestone 50)
- [x] **50.1 Plan & Architecture (`TUNE_TEST_PLAN.md`, `PLAN_TRACKING.md`)**: Document melody matching algorithm, Recall Test flow, and file boundaries.
- [x] **50.2 Core Melody Matching Engine (`theory.js`)**: Implement & export `extractSongMelodySequence`, `extractSongPhrase`, `formatTranspositionLabel`, `compareMelodyToSong`, and `rankMatchingSongs`.
- [x] **50.3 Dedicated Tab UI & Styles (`index.html`, `styles.css`)**: Add 8th navigation tab `🔍 Tune Test` (`#panelTuneTest`) with Free Tune Matcher & Recall Test views, SVG contour chart, match leaderboard, and grading report card.
- [x] **50.4 Interactive Controller & App Wiring (`js/tune-test.js`, `js/edu-modes.js`, `js/app.js`)**: Wire live MIDI/piano note capture, live ranking, Recall Test flow, audition playback, Repertoire Lab handoff, and `localStorage` test history.
- [x] **50.5 Automated Tests & Verification (`tests/test_education.js` Test 26, `tests/test_score_engine.js` Test 48, `PLAN_TRACKING.md`)**: Add comprehensive unit & VM integration tests, verify 100% pass rate (74/74), and update tracking.
