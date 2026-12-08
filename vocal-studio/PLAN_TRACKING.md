# Vocal Pitch & Intonation Studio — Progress Tracker

> Master plan: [PLAN.md](./PLAN.md)

## Milestones

- [x] **Milestone 0: Project Planning & Architecture Specification**
  - [x] Inspect host workspace (`pianoPractice`) conventions, design tokens, and `songs.js` format
  - [x] Diagnose VoiceMeeter VAIO output channel routing behavior in Web Audio
  - [x] Define pull-out-ready standalone structure & `VocalStudio.mount()` contract
  - [x] Author master architecture blueprint (`vocal-studio/PLAN.md`)
  - [x] Create milestone tracker (`vocal-studio/PLAN_TRACKING.md`)

- [x] **Milestone 1: Vocal Theory, YIN DSP Pitch Engine & Novice→Pro Bounds Core**
  - [x] Implement `vocal-studio/js/vocal-theory.js` (Hz ↔ MIDI ↔ Note ↔ Cents, A4 calibration, voice classifications, scales, intervals, range auto-transposition)
  - [x] Implement `vocal-studio/js/pitch-engine.js` (YIN CMNDF + parabolic interpolation, RMS/clarity gating, octave-jump hysteresis, vibrato-aware pitch center & rate/depth detector)
  - [x] Implement `vocal-studio/js/vocal-bounds.js` (Novice → Pro presets + Custom bounds, hold-lock state machine, session intonation report & adaptive tier qualification)
  - [x] Build & pass Node.js DSP & bounds tests (`tests/test_pitch_engine.js`, `tests/test_bounds_and_theory.js`)

- [x] **Milestone 2: Vocal Exercises, `songs.js` Compatibility Adapter & Audio I/O Engine**
  - [x] Implement `vocal-studio/js/vocal-exercises.js` (target drills, warmups, scales, intervals, built-in melodies, native `pianoPractice/songs.js` parser & auto-transposer)
  - [x] Implement `vocal-studio/js/vocal-audio.js` (raw music-mode mic capture, HPF/LPF pre-filtering, auto noise-floor calibration, reference tone synth, mic & output device pickers with honest HW channel capability readout)
  - [x] Expand automated tests for exercises, auto-transposition, and `songs.js` parsing (`tests/run_all.js`)

- [x] **Milestone 3: High-DPI Visualizers & Scoped Studio Theme**
  - [x] Implement `vocal-studio/js/vocal-visualizer.js` (60 FPS scrolling pitch ribbon with dynamic Novice–Pro corridor, precision cents gauge, hold-lock ring, melody piano-roll lane, input level meter)
  - [x] Author scoped stylesheet `vocal-studio/styles.css` (`.vocal-studio-root`, dark studio theme compatible with host tokens)
  - [x] Author standalone entry point `vocal-studio/index.html`

- [x] **Milestone 4: 5-Mode App Controller & Embeddable `VocalStudio.mount()` API**
  - [x] Implement `vocal-studio/js/vocal-app.js` with `VocalStudio.mount(container, options)` / `unmount()` lifecycle
  - [x] Wire Mode 1: Precision Tuner & Scrolling Pitch Ribbon (+ mini reference keyboard & A4 calibration)
  - [x] Wire Mode 2: Target Note & Hold Drills
  - [x] Wire Mode 3: Vocal Warmups, Scales & Intervals (Wait-for-Voice & Guided Tempo Flow)
  - [x] Wire Mode 4: Melody / Song Sing-Along (+ Post-Song Intonation Report & Tier Mastery)
  - [x] Wire Mode 5: Voice Range Finder & Mic Calibration Wizard
  - [x] Persist settings, custom bounds, and vocal range in `localStorage`

- [x] **Milestone 5: Verification, Pull-Out Audit, Host Integration & Clean Local Commits**
  - [x] Run full Node.js test suite (`node vocal-studio/tests/run_all.js`) — 100% pass (9/9)
  - [x] Verify zero upward relative dependencies (`../`) for clean pull-out portability
  - [x] Embed cleanly as the `🎤 Vocal Studio` tab inside Piano Practice Lab (`index.html`, `js/edu-modes.js`) passing all 80 catalog songs (`Test 49` passing — 75/75 host tests + 9/9 Vocal Studio tests)
  - [x] Add `VocalNoteSegmenter`, singing-tuned DSP thresholds, Mic Boost (`1.0x–4.0x`), `MediaRecorder` "Hear My Voice" playback, Breath Support & Clean Attack coaching, and Sing/Hum Mic mode inside Tune Test
  - [x] Update `PLAN_TRACKING.md` and commit changes in clean logical chunks (local only, no push)
