# Vocal Studio Expansion Plan — Deep Song Sing-Along, Pitch Shifting & Vocal Emotion Analysis

> **Status**: Complete — Milestones 6–9 Implemented & Verified (13/13 Vocal Studio + 76/76 Host Tests Passing)  
> **Scope**: `vocal-studio/` (100% standalone, zero `../` upward dependencies) + lightweight Piano Practice Lab host script/handoff wiring  
> **Core Goal**: Transform Mode 4 (*Song Sing-Along*) and vocal feedback into a full interactive singing workstation where users can browse & sing along with any of the 96+ existing songs, shift pitch freely (song + backing + recorded voice playback), and receive deep, acoustically-grounded analysis of **how emotional and how good** their performance was.

---

## 1. Pillar 1 — Deep Vocal Expression & Emotion Analysis (`vocal-studio/js/vocal-expression.js`)

Traditional pitch tuners only measure cent error. Truly compelling, emotional singing comes from **six measurable acoustic and musical dimensions**:

1. **🎯 Pitch & Intonation Mastery (0–100)**: Mean absolute cent error, in-bounds %, bull's-eye %, sharp/flat bias, and qualified tier.
2. **🌊 Dynamic Expression & Contrast (0–100)**:
   - Vocal dynamic range (`p95 - p10` in dBFS) — detects expressive soft-to-loud contrast vs robotic flat loudness.
   - Crescendo / decrescendo swell activity (frame-to-frame smoothed dB slopes).
   - **Climax Alignment**: Checks whether the singer lifted vocal intensity organically on the song's highest melodic peak notes.
   - **Phrase Tapering**: Rewards graceful volume shaping at phrase boundaries.
3. **✨ Tone, Warmth & Resonance (0–100)**:
   - Extracted from an unfiltered full-bandwidth mic analyser (`rawAnalyserNode`) alongside the YIN-filtered pitch analyser (`65–1400 Hz`):
     - **Warmth Ratio** (low-mid fundamental/body `< 1000 Hz` vs mid-high `1000–4000 Hz`).
     - **Singer's Formant Presence** (`2200–3600 Hz` ringing projection).
     - **Breathiness / Intimacy** (high-frequency noise vs harmonic clarity — differentiates intimate breathy ballad phrasing from strained/thin sound).
     - **Breath Support Steadiness** (sustained airflow control).
4. **🎻 Vibrato & Phrasing Nuance (0–100)**:
   - **Vibrato Bloom**: Detects healthy `4.5–7.0 Hz` vibrato blooming on sustained notes (`>= 1.25` beats) after a clean straight-tone onset.
   - **Legato Continuity**: Smooth connected phrasing inside lyrical lines vs choppy drop-outs.
   - **Clean / Expressive Attack**: Distinguishes tasteful artistic glides into pitch center from sloppy flat scoops.
5. **⏱️ Timing, Pocket & Sustain Follow-Through (0–100)**:
   - Measures phrase entry alignment, rhythmic pocket consistency (with gentle rubato forgiveness on slower ballads), and whether sustained notes are held through their full emotional duration.
6. **❤️ Emotional Impact & Connection (0–100)**:
   - Dedicated composite score weighting dynamic arc & storytelling (`30%`), climax lift (`20%`), vibrato bloom & phrasing nuance (`20%`), tonal warmth/resonance/intimacy (`15%`), and pitch/sustain conviction (`15%`).

### Outputs Delivered to the Singer
- **Emotional Delivery Archetype**: e.g. `🔥 Passionate & Powerful`, `🌙 Intimate & Soulful`, `🌊 Lyric & Expressive`, `💎 Pure & Poised`, `🎤 Steady & Developing`, or `🌱 Guarded / Holding Back` — with tailored musical narrative.
- **6-Axis Expression Radar Chart** (`renderExpressionRadar`) & **Song Emotional/Dynamic Arc Timeline** (`renderEmotionalArc`).
- **Phrase-by-Phrase Breakdown** (grouped 2-bar lyric phrases) highlighting the **🌟 Best Emotional Moment** and **🎯 Biggest Growth Opportunity**, each with a 1-click **"🔁 Drill This Phrase"** loop button.
- **Split Coaching**: Actionable *Technical Vocal Tips* + *Emotional Storytelling Tips*.

---

## 2. Pillar 2 — Full Song Sing-Along & Multi-Track Accompaniment (`vocal-studio/js/vocal-exercises.js`, `vocal-audio.js`)

- **Full 3-Track Song Parsing (`parseVocalSong`)**:
  - Parses `rh` (melody), `lh` (bass accompaniment), `dyads` (rich chordal harmony), and `lyrics` (measure-aligned syllables) from all 96 `songs.js` tracks + 5 built-in vocal starters.
  - Groups songs into lyrical **2-bar phrases** (`phrases[]`), detects melodic **climax notes** (`isClimax`), and computes **vocal range comfort diagnostics** (`rangeFit: comfortable | stretch | out_of_range` + `recommendedShift`).
- **Searchable Song Browser (`filterVocalSongs`)**:
  - Instant search across title, category, and lyrics; category filter; range-fit indicator; personal best Overall & Emotion badges.
- **Live Accompaniment & Karaoke Controls**:
  - **Backing Piano Chords (`lh` + `dyads`)** with independent volume toggle so singers perform *with* musical harmony.
  - **Melody Guide Mode**: `Full`, `Soft`, or `Off (Pure Karaoke)`.
  - **1-Bar Count-In** with crisp wood-block clicks + visual countdown overlay (`4 - 3 - 2 - 1`).
  - **Section / A-B Measure Loop**: Sing Full Song, Opening 4 Bars, Opening 8 Bars, or loop any specific phrase/measure range.
  - **Live Karaoke Teleprompter**: Real-time syllable highlight + upcoming phrase preview.

---

## 3. Pillar 3 — Complete Pitch Shifting (Song Key + Accompaniment + Voice Take Playback)

1. **Continuous Song Pitch Shifter (`-12` to `+12` semitones + `±50¢` fine detune)**:
   - Interactive semitone slider + `-Oct`, `-1 st`, `Original (0)`, `+1 st`, `+Oct`, and `🎯 Auto-Fit My Range` controls.
   - Shifts melody blocks, backing piano chords/bass, guide synth, and live grading targets in exact lockstep — displaying live shifted note span & comfort badge (`Original C4–F5 → Shifted A3–D5 ✅`).
2. **Recorded Vocal Take Pitch-Shifter (`pitchShiftPcmOLA`)**:
   - Pure-JS Hann-windowed Overlap-Add (OLA) time-domain pitch shifter (`-12` to `+12` semitones) that preserves original vocal tempo/duration!
   - Lets singers audition their recorded take at original pitch, shifted up/down in semitones (`🎚️ Hear Pitch-Shifted Voice`), or **mixed alongside the backing piano track** (`🎹 Play With Backing`).

---

## 4. Phased Implementation Milestones

- **Milestone 6 — Acoustic Expression & Emotion Engine + OLA Pitch-Shift DSP**
  - Implement `vocal-studio/js/vocal-expression.js` (spectral warmth/presence/breathiness, 6-pillar scoring, emotional archetypes, phrase breakdown, standout/focus moment detection, split technical + emotional coaching).
  - Add pure-JS `pitchShiftPcmOLA()` in `vocal-studio/js/vocal-audio.js` (or `vocal-expression.js`) and verify frequency shift accuracy & duration preservation in Node.js.
- **Milestone 7 — Multi-Track Song Parser, Backing Accompaniment & Dual Mic Analyser**
  - Expand `vocal-studio/js/vocal-exercises.js` (`accompaniment`, `phrases`, `isClimax`, `rangeFit`, `filterVocalSongs`, arbitrary `-12..+12` semitone + `detuneCents`).
  - Expand `vocal-studio/js/vocal-audio.js` (dual `rawAnalyserNode` + filtered `analyserNode`, warm chordal `playAccompanimentChord`, `playCountInClick`, pitch-shifted voice recording playback & voice+backing replay).
- **Milestone 8 — Deep Visualizers, Sing-Along Studio UI & Host Handoff**
  - Expand `vocal-studio/js/vocal-visualizer.js` (dynamic loudness glow on pitch ribbon, climax stars, count-in overlay, `renderExpressionRadar`, `renderEmotionalArc`).
  - Upgrade `vocal-studio/js/vocal-app.js` & `vocal-studio/styles.css` with searchable song browser, full pitch-shift deck, karaoke lyric teleprompter, live tone/dynamics strip, A-B phrase looping, deep emotion/performance report, pitch-shifted voice playback, and `localStorage` song history.
  - Wire `vocal-expression.js` in `vocal-studio/index.html` and root `index.html`, plus `VocalStudio.selectSong()` handoff from Tune Test catalog.
- **Milestone 9 — Automated Test Suite, Portability Audit & Clean Local Commits**
  - Add unit tests in `vocal-studio/tests/test_expression_and_shift.js` (wired into `run_all.js`) covering expressive vs flat-robotic singing discrimination, OLA pitch-shift frequency accuracy, multi-track accompaniment transposition, range-fit diagnostics, and phrase breakdown.
  - Update host tests (`tests/test_score_engine.js`), run all test suites (`100%` pass), verify zero `../` upward dependencies, update `PLAN_TRACKING.md` files, and commit cleanly locally (no push).
