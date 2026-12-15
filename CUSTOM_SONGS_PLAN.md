# Milestone 57: Custom Song Studio & ABC Notation Importer Plan

## Objective
Add full custom song authoring, importing, persistence, and playback across Piano Practice Lab — featuring native **ABC 2.1 Notation** support (100% offline, zero external CDN dependencies, compatible with scores tested in `abcjs-editor`) alongside direct manual editing and full integration with the SVG Grand Staff renderer, Wait-for-Me Practice Mode, Tempo Flow, Left-Hand Styles, Harmonies, Lyrics, Vocal Studio Sing-Along, and Tune Test.

## Architecture & Core Components

### 1. Pure-JS ABC 2.1 Parser, Chord Voicer & Exporter (`theory.js`)
- **`parseChordSymbolToPitches(symbol, bassOctave)`**:
  - Parses standard chord symbols including slash bass notes (e.g., `Am7`, `Dm7/A`, `Cmaj7`, `F#m`, `Bb/D`, `Gsus4`, `Adim7`, `E7`).
  - Generates clean, clash-free bass-clef voicings (MIDI `36..84`, no minor-2nd clashes) suitable for `lh` and bass-root extraction via `lhStyle`.
- **`generateAutoFingerings(trackStr, hand)`**:
  - Generates valid `1`–`5` single-note and chord fingerings (`1+3`, `1+3+5`) and `-` for rests so custom songs satisfy `validateSongEncoding`.
- **`parseAbcNotation(abcText, options)`**:
  - **Headers**: `X:`, `T:`, `C:`, `M:` (`4/4`, `3/4`, `6/8`, `C`, `C|`, etc.), `L:` (explicit or ABC 2.1 meter-derived default), `Q:` (`1/4=94`, `94`, `3/8=60`, quoted tempo labels), `K:` (all major/minor/modal key signatures + `clef=`/`octave=`), `V:` (multi-voice RH + LH support), `N:`.
  - **Music Body**:
    - Pitches `C..B` (oct 4), `c..b` (oct 5), `,` (-1 oct), `'` (+1 oct).
    - Accidentals `^`, `^^`, `_`, `__`, `=` with key signature defaults and bar-scoped accidental memory that resets at barlines.
    - Durations (`2`, `4`, `3`, `/`, `/2`, `3/2`, etc.), broken rhythms (`>`, `<`), triplets `(3...`, chords `[CEG]`, rests `z`/`x`/`Z`, ties `-` -> `~`, grace notes `{...}`, decorations `!f!`/`.`, barlines `|`, `||`, `|]`, `|:`, `:|`.
    - Quantizes/splits non-standard durations into valid tied score durations (`0.25`, `0.33`, `0.34`, `0.5`, `0.75`, `1`, `1.5`, `2`, `3`, `4`).
    - Chord symbols `"Am7"`, `"Dm7/A"` captured with exact measure + beat positions (`chordEvents`), driving automatic Left-Hand chord/root accompaniment and above-staff chord symbols.
  - **Lyrics (`w:` lines)**:
    - Standard ABC syllable splitting (`-`), word spacing, `*` skip, `_` melisma, `~` joined words, `|` bar advance; rests never consume syllables (automatically receive `_`).
    - **Resilient Wrapped-Line Recovery**: Detects plain-text lyric lines accidentally wrapped after a `w:` line without a repeated `w:` prefix (e.g., pasting from chat/notes) and seamlessly stitches them onto the preceding lyric line.
- **`exportSongToAbc(song)`**:
  - Converts any built-in or custom song back to clean ABC 2.1 notation (or returns stored `abcSource` when present).
- **`normalizeCustomSong(input)`**:
  - Produces a complete, `validateSongEncoding`-verified custom song object (`isCustom: true`, unique `custom-...` ID, default `"Custom Songs"` category, auto-filled LH/dyads/fingerings when omitted).

### 2. Score Renderer Enhancements (`js/score-renderer.js`)
- Authentic **16th-rest SVG vector glyph** (double-hook rest) for durations `<= 0.30` beats.
- Explicit **chord symbol annotations** (`Am7`, `Dm7/A`, etc.) rendered cleanly above the treble staff at their exact beat offsets whenever a song supplies `chordEvents`.

### 3. Custom Song Storage, Studio Modal & Cross-Module Sync (`js/custom-songs.js`, `index.html`, `styles.css`, `js/catalog.js`, `js/app.js`, `vocal-studio/js/vocal-app.js`, `js/tune-test.js`)
- **`localStorage` persistence** under `piano_custom_songs_v1`, hydrated at startup and merged cleanly into runtime `songDatabase` without altering the 107 built-in songs in `songs.js`.
- **Custom Song Studio Modal (`#customSongModal`)**:
  - Accessible via **`+ Add Custom Song`** buttons in Repertoire Lab (beside song dropdown & catalog bar), plus **`✏️ Edit`** / **`📋 Fork`** / **`🗑️ Delete`** controls on custom cards and the sheet music toolbar.
  - **Tab 1 — ABC Notation Editor (`abcjs` compatible)**: Live parser diagnostics (Title, Key, Meter, Tempo, Measures, Notes, Chords, Lyrics, Warnings), **Live Interactive SVG Sheet Music Preview**, **▶ Audition Preview / ■ Stop**, Sample ABC templates, `.abc` file import, and LH/Harmony generation controls.
  - **Tab 2 — Manual / Token Editor**: Direct editing of all Piano Practice Lab fields (`rh`, `lh`, `dyads`, `lyrics`, `tempo`, `timeSig`, `instrument`, `category`, `tip`) with two-way sync to/from ABC.
  - **Saved Custom Songs Manager**: Quick Load, Edit, Export `.abc`, Delete, Export All JSON, and Import JSON/ABC.
- **Cross-Module Live Sync**:
  - Automatically refreshes Repertoire Lab dropdown, filter pills (`Custom Songs`), catalog grid, keyboard compatibility counts, Vocal Studio Sing-Along (`refreshSongs`), and Tune Test (`refreshSongs`).

### 4. Automated Verification
- `tests/test_education.js` (Test 27): Exhaustive ABC parser, chord voicer, lyric alignment (including wrapped-line recovery on *Belly, Belly, Belly (Hypnotize-Style Hook)*), key signatures, bar-scoped accidentals, multi-voice ABC, broken rhythms, triplets, ties, chords, and ABC round-trip export tests.
- `tests/test_score_engine.js` (Test 51): DOM & modal integrity, `js/custom-songs.js` syntax & VM lifecycle simulation (ABC import -> save -> `localStorage` persistence -> score rendering with 16th rests & chord labels -> edit -> delete -> Vocal Studio / Tune Test sync).
