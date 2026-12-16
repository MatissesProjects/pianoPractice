# Vocal Studio — Music Retiming & Automatic Vocal Alignment Plan (Milestones 60–61)

## Objective
Give singers in Vocal Studio's Multi-Track Vocal Studio complete **automatic timing alignment** and **manual retiming tools** so re-sung takes, harmonies, doubles, and the piano accompaniment itself lock tightly together even when takes start early/late, drift in tempo, or breathe differently phrase-by-phrase.

## Architecture (100% Standalone inside `vocal-studio/`, Zero Upward Dependencies)

### 1. Pure-JS Timing Analysis, Auto-Alignment & Pitch-Preserving WSOLA Engine (`vocal-studio/js/vocal-multitrack.js`)
- **Acoustic Envelope & Onset Extraction (`extractEnergyEnvelope`)**:
  - Computes 10ms-hop normalized RMS loudness and positive attack/onset-flux envelopes so vocal takes match reliably even when singing harmonies or octaves at different pitches.
- **Song Melody Activity Reference (`buildSongActivityEnvelope`)**:
  - Synthesizes a 10ms-hop expected vocal activity + note-onset curve from `parsedSong.notes` so takes can align directly to the song's piano grid — and the piano backing can align directly to a human vocal take.
- **Automatic Alignment Modes**:
  1. **Shift Sync (`estimateBestOffsetMs`)**: Normalized cross-correlation across RMS + onset flux with parabolic sub-frame peak refinement to find exact millisecond start offset (`offsetMs`).
  2. **Tempo + Shift Match (`estimateTempoAndOffset`)**: Joint coarse-to-fine tempo ratio (`0.80x–1.25x`) and lag search to correct steady speed drift plus start latency.
  3. **Elastic VocALign-Style Phrase Match (`computeElasticWarpMap`)**: Sakoe-Chiba banded Dynamic Time Warping (DTW) after bulk-offset centering, extracting smooth monotonic warp anchor points `[{ timelineSec, srcSec }]` with before/after correlation metrics.
  4. **Auto-Match Music to Vocal (`estimateBackingRetimeForTrack`)**: Analyzes a recorded vocal take against the song's melody activity envelope and calculates optimal `backingTiming` (`offsetMs` + `tempoScale`) so the piano accompaniment follows the singer's natural tempo & start time.
- **Pitch-Preserving WSOLA Time-Stretcher & Piece-Wise Elastic Warper (`warpPcmWSOLA`, `timeStretchPcmWSOLA`)**:
  - 75% overlapping Hann windows (~40ms) with phase-aligned WSOLA cross-correlation search.
  - Supports both uniform `tempoScale` (`0.65x–1.50x`) and multi-anchor elastic `warpPoints` without altering vocal pitch.
- **Unified Track Retime Pipeline (`renderProcessedTrackPcm`)**:
  - Single deterministic DSP pipeline used by live playback, stereo mixdown, and WAV export: resample → WSOLA elastic warp / tempo stretch → OLA pitch shift → millisecond offset trim/pad with anti-click fade.
- **Session State (`MultiTrackSession`)**:
  - Per-track timing fields: `offsetMs`, `tempoScale`, `warpPoints`, `alignMode`, `alignSummary`, `isReference`.
  - Session music timing state: `backingTiming: { offsetMs, tempoScale, mode, summary }`.
  - Session methods: `setReferenceTrack`, `getReferenceTrack`, `updateTrackTiming`, `nudgeTrackOffset`, `resetTrackTiming`, `addWarpPoint`, `removeWarpPoint`, `autoAlignTrackToReference`, `autoAlignAllTracks`, `updateBackingTiming`, `resetBackingTiming`, `autoMatchBackingToTrack`, `computeTimelineMetrics`.

### 2. Synchronized Retimed Playback & Offline WAV Export (`vocal-studio/js/vocal-audio.js`, `vocal-studio/js/vocal-multitrack.js`)
- `playMultiTrackMix`: renders each track through WSOLA time-stretch/warp + OLA pitch-shift, schedules positive `offsetMs` accurately on `AudioContext.currentTime`, trims negative `offsetMs` with anti-click fade-in, and applies `backingTiming` (`offsetMs` + `tempoScale`) to live piano accompaniment chords.
- `synthesizeBackingTrackPcm` & `exportMultiTrackWav`: honors `backingOffsetMs`, `backingTempoScale`, and every track's `offsetMs`, `tempoScale`, and `warpPoints` so exported `.wav` mixes match browser playback sample-for-sample.

### 3. DAW Shared Timeline & Retiming Studio UI (`vocal-studio/js/vocal-app.js`, `vocal-studio/styles.css`)
- **Master Retime & Auto-Match Bar**:
  - Sync Target selector (`Reference Track` vs `Song Piano Grid`), Alignment Mode selector (`Elastic Match`, `Tempo + Shift`, `Shift Only`), **`✨ Auto-Match All Takes`**, and **`🎹 Match Music to Lead`**.
- **Music / Piano Backing Retime Strip**:
  - Visual piano activity bar on the shared timeline + `-50ms / -10ms / +10ms / +50ms` nudge buttons, direct `offsetMs` readout, `Tempo` stretch slider (`0.75x–1.25x`), and Reset.
- **Per-Track Draggable Timeline & Retime Tools**:
  - Shared time-axis waveform clips: drag clips left/right with pointer/mouse to visually align `offsetMs`, with live millisecond feedback and warp anchor dots overlaid on the waveform.
  - Per-track controls: `★ Guide` toggle, `✨ Auto-Sync`, `-50/-10/+10/+50ms` nudges + editable ms field, pitch-preserving `Speed` slider (`0.75x–1.35x`), `⚓ Warp Anchors` inline editor (add/remove `Source s → Target s` points), and `↺ Reset Timing`.

### 4. Automated Verification & Tracking
- `vocal-studio/tests/test_multitrack.js` (registered in `vocal-studio/tests/run_all.js`):
  - Full Milestone 60 Multi-Track CRUD, Mute/Solo/Overdub, Stereo Panning, OLA Pitch-Shift Mixdown, Anti-Clipping, Stereo WAV Export.
  - Full Milestone 61 Retiming & Auto-Alignment tests: synthetic delayed takes (`+240ms`, `-180ms`), tempo-drifted takes (`1.12x` / `0.90x`), non-linear rubato elastic DTW warp recovery, WSOLA pitch preservation check via `PitchEngine`, Music Backing auto-retime to a slower/delayed vocal take, and retimed WAV export verification.
- Update `vocal-studio/tests/test_bounds_and_theory.js` portability audit to include `js/vocal-multitrack.js`.
- Update `tests/test_score_engine.js` integration test and `PLAN_TRACKING.md`.
