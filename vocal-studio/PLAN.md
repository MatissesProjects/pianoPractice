# Vocal Pitch & Intonation Studio — Master Architecture & Implementation Plan

> **Status**: Planning Complete — Ready for Milestone 1 Implementation  
> **Location**: `vocal-studio/` (100% self-contained, zero upward dependencies, pull-out ready)  
> **Stack**: Zero-dependency Vanilla HTML5, CSS3, ES6+ JavaScript, Web Audio API (`getUserMedia` + YIN/MPM DSP), Canvas 2D / SVG, Node.js automated test suite

---

## 1. Vision & Standalone / Modular Contract

**Vocal Pitch & Intonation Studio** is a standalone, browser-based singing precision & vocal training workstation designed around two core engineering goals:

1. **Pull-Out & Plug-In Ready Architecture**
   - Runs **100% standalone** by opening `vocal-studio/index.html` (works over `http://localhost` and `file://` with automatic `AnalyserNode` fallback if `AudioWorklet` is unavailable).
   - **Zero upward dependencies**: Never imports `../js/*`, `../theory.js`, or `../songs.js` directly. Moving the `vocal-studio/` folder into its own repository works with zero broken paths.
   - **Clean Embed / Host API (`window.VocalStudio`)**: Any future unified music suite (such as Piano Practice Lab or a multi-tool launcher) can embed it with:
     ```js
     const instance = VocalStudio.mount(containerElement, {
       audioContext: optionalSharedAudioCtx,   // optional shared AudioContext
       songs: optionalExternalSongDatabase,    // accepts pianoPractice songs.js format natively
       theme: "dark",                          // matches CSS variable tokens
       onSessionComplete: (report) => {},
       onPitchFrame: (telemetry) => {}
     });
     instance.unmount(); // clean teardown of mic stream, RAF loops, and event listeners
     ```
   - All CSS rules are scoped inside `.vocal-studio-root` using CSS custom properties (`--vs-*` with fallback to host variables like `--bg-main`, `--rh-color`, etc.) so styles never bleed into or clash with a host app.

2. **Studio-Grade Vocal Pitch Accuracy & Novice-to-Pro Bounds**
   - Measures vocal pitch to **sub-cent resolution** (`±1–2¢` on steady vocal tones) using a custom **YIN (CMNDF) + Parabolic Interpolation** pitch tracker with vocal pre-filtering, octave-error suppression, and vibrato-aware pitch-center extraction.
   - Adapts dynamically from **Novice (`±50¢`, octave-forgiving)** to **Pro (`±6¢` bull's-eye, strict onset & jitter analysis)** plus **Custom Bounds**, visually resizing target corridors in real time.

---

## 2. Directory & Module Structure

```text
vocal-studio/
├── index.html                  # Standalone shell (mounts VocalStudio into #app)
├── styles.css                  # Scoped dark studio theme (.vocal-studio-root)
├── PLAN.md                     # This architectural plan
├── PLAN_TRACKING.md            # Live milestone & checklist tracker
├── js/
│   ├── vocal-theory.js         # Hz ↔ MIDI ↔ Note ↔ Cents math, scales, intervals, voice ranges, transposition
│   ├── pitch-engine.js         # Pure-JS YIN/CMNDF DSP, parabolic interp, octave guard, vibrato center tracker
│   ├── vocal-bounds.js         # Novice → Pro + Custom tolerance engine, hold-lock state machine, session grading
│   ├── vocal-exercises.js      # Target drills, warmups, scales, intervals, starter songs + songs.js adapter
│   ├── vocal-audio.js          # Mic capture (raw music mode: AGC/NS/EC off), noise gate, reference synth, I/O devices
│   ├── vocal-visualizer.js     # High-DPI Canvas scrolling pitch ribbon, precision cents gauge, hold ring, waveform
│   └── vocal-app.js            # UI controller, 5 modes, localStorage persistence, VocalStudio.mount() API
└── tests/
    ├── test_pitch_engine.js    # Synthetic sine, formant harmonic, noisy, octave-trap & vibrato DSP accuracy tests
    ├── test_bounds_and_theory.js # Novice→Pro bounds, hold lock, octave forgiveness, range transposition, songs.js adapter
    └── run_all.js              # Single-command Node.js test runner
```

Every `js/*.js` module uses a clean dual browser/Node UMD pattern (`typeof module !== "undefined" && module.exports` + `window.VocalStudioModules`) so the exact browser code is directly unit-tested in Node.js without mocks drifting from production logic.

---

## 3. Pitch Detection DSP Design (`js/pitch-engine.js`)

### Why Naive Pitch Detection Fails on Voice
- **FFT peak picking** has ~`10–20 Hz` bin spacing at `44.1/48 kHz` (`2048` buffer) — at `C3 (130.8 Hz)`, one FFT bin is over **1.5 semitones (150¢)** wide!
- **Browser speech DSP** (`echoCancellation`, `noiseSuppression`, `autoGainControl`) actively filters out sustained singing notes because it mistakes long vowels for background hum!
- **Raw autocorrelation** jumps octaves on vowels with strong 2nd/3rd harmonics.

### Our Precision Vocal Pipeline
1. **Raw Music-Mode Microphone Constraints**:
   ```js
   navigator.mediaDevices.getUserMedia({
     audio: {
       deviceId: selectedMicId ? { exact: selectedMicId } : undefined,
       echoCancellation: false,   // user-toggleable (off by default for singing!)
       noiseSuppression: false,   // off by default so sustained vowels aren't gated away
       autoGainControl: false     // off by default for consistent RMS noise gate
     }
   })
   ```
2. **Pre-Conditioning Filter Chain** (Web Audio BiquadFilters before analysis):
   - High-pass filter at `65 Hz` (`Q = 0.707`) — strips desk rumble, AC hum, plosives.
   - Low-pass filter at `1400 Hz` (`Q = 0.707`) — attenuates harsh sibilance (`s/sh/t`) and upper formants while preserving vocal fundamentals (`~73 Hz D2` to `~1175 Hz D6`).
   - Analysis buffer: `4096` samples (at `48 kHz` = `85.3 ms` window, capturing >6 full cycles even at bass `E2 = 82.4 Hz`, polled at 60 FPS for low-latency visual tracking).
3. **YIN Algorithm (de Cheveigné & Kawahara, 2002) + Parabolic Interpolation**:
   - Compute difference function $d(\tau)$ over lags covering vocal range (`65 Hz` – `1200 Hz`).
   - Compute Cumulative Mean Normalized Difference Function (CMNDF) $d'(\tau)$.
   - Absolute threshold search (`threshold = 0.12`–`0.15`) picking the **first local minimum** below threshold (inherently rejects subharmonic octave-down errors!).
   - **Parabolic interpolation** around $(d'(\tau-1), d'(\tau), d'(\tau+1))$ for fractional-sample period $\hat{\tau}$, achieving `< 1¢` precision across the full vocal range.
   - **Confidence / Clarity score**: `clarity = 1 - d'(\hat{\tau})` (`0.0` to `1.0`). Frames below clarity threshold (default `0.82`) or below RMS noise gate are treated as unvoiced/silent.
   - **Octave-Jump Hysteresis**: Compares new candidate against short history; rejects single-frame `±12 semitone` glitches unless sustained for ≥3 consecutive frames with high clarity.
4. **Dual-Track Output: Raw Pitch + Vibrato-Aware Pitch Center**:
   - **Raw trace (`rawFreq`, `rawCents`)**: Unsmoothed frame pitch (after 3-frame median spike filter) — draws the authentic vibrato sine wave and attack scoop on the scrolling ribbon.
   - **Pitch Center (`centerFreq`, `centerCents`)**: Rolling ~`180 ms` window (covers ~1 full vibrato cycle at 5–6 Hz) computing the mean pitch center, **vibrato rate (Hz)** via zero-crossing / peak periodicity of the detrended cent curve, and **vibrato depth (±¢)** via RMS/peak excursion!
   - **Stability / Jitter**: Standard deviation in cents over recent voiced frames (separating periodic vibrato from erratic pitch drift).

---

## 4. Novice → Pro Intonation Bounds System (`js/vocal-bounds.js`)

| Tier Key | Display Name | Perfect (`Bull's-Eye`) | In-Bounds (`Pass`) | Warm / Close | Hold Required | Onset Grace | Octave Forgiving | Vibrato Center | Max Drift/Jitter |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `novice` | 🌱 Novice | `±25¢` | `±50¢` | `±85¢` | `250 ms` | `400 ms` | ✅ Default On | ✅ On | `±45¢` |
| `beginner` | 🎵 Beginner | `±18¢` | `±35¢` | `±60¢` | `350 ms` | `300 ms` | ⚙️ Optional | ✅ On | `±32¢` |
| `intermediate` | 🎤 Intermediate | `±10¢` | `±20¢` | `±35¢` | `450 ms` | `220 ms` | ❌ Exact | ✅ On | `±20¢` |
| `advanced` | 🎧 Advanced | `±6¢` | `±12¢` | `±22¢` | `550 ms` | `160 ms` | ❌ Exact | ✅ On | `±12¢` |
| `pro` | 🏆 Pro | `±3¢` | `±6¢` | `±12¢` | `650 ms` | `120 ms` | ❌ Exact | ⚙️ Toggle | `±7¢` |
| `custom` | 🎛️ Custom | `0.5× Pass` | `±3¢` – `±80¢` | `1.7× Pass` | `150`–`1500ms` | `80`–`500ms` | User toggle | User toggle | User slider |

### Scoring & Visual Behavior
- **Dynamic Visual Corridor**: The scrolling pitch ribbon & cents gauge draw shaded bands matching the exact `perfectCents`, `inBoundsCents`, and `closeCents` of the active tier.
- **Hold-Lock State Machine**:
  - Entering `inBoundsCents` accumulates hold progress smoothly (`0% → 100%`).
  - Brief consonant/breath micro-dips (`< 80 ms`) pause rather than instantly wiping progress on Novice/Beginner; Pro requires clean continuous lock.
  - When hold reaches `100%`, note registers as **Locked** (`Perfect` if average error ≤ `perfectCents`, `Good/In-Bounds` if ≤ `inBoundsCents`).
- **Session Intonation Report & Adaptive Tier Qualification**:
  - Tracks: Mean Absolute Error (`MAE` in cents), Signed Bias (e.g. `Avg -6.4¢ flat` vs `+3.1¢ sharp`), `% Time In-Bounds`, `% Time Perfect`, Stability (`±¢`), Average Vibrato (`Hz / ±¢`), Letter Grade (`S / A / B / C / D`), and **"Qualified Tier"** badge showing which skill tier your measured accuracy meets!

---

## 5. Five Interactive Vocal Modes

1. **🎙️ Precision Tuner & Scrolling Pitch Ribbon (Free Practice)**
   - Big target/detected note readout (`A4`), exact frequency (`440.2 Hz`), precision cents readout (`+0.8¢`), sharp/flat directional cue.
   - High-precision **Cents Needle Gauge** (`-50¢` to `+50¢`) with tier-scaled green/amber corridors.
   - **60 FPS Scrolling Pitch Ribbon** (Canvas 2D) with semitone piano-roll grid, live glowing vocal curve (color-coded by tier accuracy), optional pitch-center line, and vibrato HUD (`5.6 Hz • ±28¢`).
   - Reference Pitch (`A4 = 440 Hz`, adjustable `432–446 Hz`) + clickable mini vocal keyboard to play reference notes.

2. **🎯 Target Note & Hold Drills**
   - Picks single notes inside the user's calibrated vocal range (chromatic, diatonic key, or trouble-note focus).
   - Auto-plays reference tone (toggleable), displays target band + tier corridor on the pitch ribbon, and drives a live **Hold-Lock Ring** until the singer holds the note within bounds.
   - Tracks streak, mean cent error, sharp/flat bias, and speed to lock.

3. **🎶 Vocal Warmups, Scales & Intervals**
   - Built-in vocal workout library:
     - *5-Tone Major Scale (Do-Re-Mi-Fa-So-Fa-Mi-Re-Do)*
     - *Full Major & Natural Minor Scales*
     - *Major & Minor Triads / Arpeggios*
     - *Octave Leap & Fifth Sirens*
     - *Interval Singing Trainer (m2, M2, m3, M3, P4, P5, M6, P8 — ascending & descending)*
   - Auto-transposes every pattern to sit cleanly inside the user's vocal range.
   - Supports **Wait-for-Voice** (advances as each note locks) and **Guided Tempo Flow** (steady metronome pacing with optional guide piano voice).

4. **🎼 Melody / Song Sing-Along**
   - Piano-roll vocal lane showing upcoming target melody blocks (with lyric/solfège labels & beat grid) scrolling toward the playhead, with the singer's real-time pitch ribbon overlaid directly on the note blocks!
   - Includes built-in classic vocal melodies AND natively parses `pianoPractice`'s `songs.js` format (treble RH melody extraction + measure timing + automatic octave/key transposition to vocal range!).
   - Controls: Tempo (`50%`–`125%`), Transpose (`-12` to `+12` semitones or *Auto-Fit Range*), Piano Guide Synth volume/toggle, Count-In, and Post-Song Intonation Review modal.

5. **🧭 Voice Range Finder & Mic Calibration Wizard**
   - **Step 1 — Mic & Room Noise Floor**: Select microphone, toggle raw vocal mode (AEC/NS/AGC off), run 1.5s silent room scan to auto-calibrate the RMS noise gate.
   - **Step 2 — Lowest Comfortable Note**: Sing & sustain your lowest clear note → locks `rangeLowMidi`.
   - **Step 3 — Highest Comfortable Note**: Sing & sustain your highest clear note → locks `rangeHighMidi`.
   - **Step 4 — Voice Profile**: Classifies range (Bass / Baritone / Tenor / Alto / Mezzo-Soprano / Soprano) + allows manual preset selection & fine-tuning, persisted in `localStorage`.

---

## 6. Audio I/O & VoiceMeeter VAIO Routing Design

- **Input (`audioinput`)**: Device selector + refresh + raw vocal capture toggles + live input level meter + noise-gate threshold line.
- **Output (`audiooutput`)**: Device selector (`setSinkId` on `AudioContext` with `MediaStreamAudioDestinationNode` fallback) so users with **VoiceMeeter VAIO / VAIO Aux / VAIO3** can route reference tones and guide audio cleanly to any specific virtual VAIO device.
- **Honest Channel Capability Reporting**: Reads `audioCtx.destination.maxChannelCount` after sink selection and displays the actual exposed hardware channel count (e.g. `2 HW Ch — Stereo` vs `8 HW Ch — Multi-Channel`), disabling/annotating channels beyond `maxChannelCount` rather than silently folding `Ch 3+4` back onto `Ch 1+2`.

---

## 7. Phased Execution Milestones

- **Milestone 1 — Core Math, DSP Pitch Engine & Bounds Engine (Tested in Node.js)**
  - Build `js/vocal-theory.js`, `js/pitch-engine.js`, `js/vocal-bounds.js`, and automated Node.js tests (`tests/test_pitch_engine.js`, `tests/test_bounds_and_theory.js`).
  - Verify `< 2¢` pitch accuracy across vocal range, octave-error rejection, vibrato center extraction, and Novice→Pro bounds logic.
- **Milestone 2 — Exercises, Song Adapter, Audio I/O & Calibration Engine**
  - Build `js/vocal-exercises.js` (warmups, scales, intervals, starter melodies + `songs.js` compatibility adapter) and `js/vocal-audio.js` (mic capture, pre-filter chain, noise calibration, reference synth, output device routing).
  - Add automated tests for exercises, range auto-transposition, and `songs.js` ingestion.
- **Milestone 3 — High-DPI Visualizers & Standalone UI Shell**
  - Build `js/vocal-visualizer.js` (scrolling pitch ribbon with dynamic Novice–Pro corridor, precision cents gauge, hold-lock ring, waveform/level meter, melody piano-roll lane), `styles.css`, and `index.html`.
- **Milestone 4 — Full 5-Mode App Controller & `VocalStudio.mount()` API**
  - Build `js/vocal-app.js` wiring all 5 modes (Tuner, Target Drills, Warmups/Scales/Intervals, Song Sing-Along, Range/Mic Wizard), tier switcher + custom sliders, session review modal, `localStorage` persistence, and clean `mount()`/`unmount()` lifecycle.
- **Milestone 5 — End-to-End Verification, Browser Smoke Test & Pull-Out Audit**
  - Run full Node.js test suite, verify zero upward dependencies (`../`), verify standalone rendering & live mic/synth smoke test, update `PLAN_TRACKING.md`, and commit cleanly in logical chunks.
