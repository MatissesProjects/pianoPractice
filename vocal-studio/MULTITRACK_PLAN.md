# Vocal Studio — Multi-Track Vocal Recorder & Layered Mixer Plan (Milestone 60)

## Objective
Add a full, intuitive **Multi-Track Vocal Recorder & Layered Harmony Mixer** inside Vocal Studio so singers can set up multiple vocal tracks (Lead, Harmonies, Low Octave / Bass Doubles, Ad-Libs, etc.), overdub new layers while hearing existing tracks + piano accompaniment in sync, adjust per-track Volume, Stereo Pan, Pitch Shift, Mute, and Solo, remove or clear tracks at any time, and download either individual tracks or the complete Stereo Multi-Track Mix as `.wav`.

## Architecture (100% Standalone inside `vocal-studio/`, Zero Upward Dependencies)

### 1. Multi-Track Session & Stereo Mixdown Engine (`vocal-studio/js/vocal-multitrack.js`)
- **`TRACK_ROLE_PRESETS`**: Lead Vocal (sky), Harmony L (violet), Harmony R (emerald), Deep Bass / Octave (amber), Ad-Lib / Backing (rose), Double Track (cyan), Extra Layer 1–2.
- **`MultiTrackSession` class**:
  - `addTrack(options)` — creates a new track (up to 8 tracks) with default role name, color, pan suggestion, volume `1.0`, pitchShift `0`, `armed`, `muted`, `solo`, `pcmChannels`, `sampleRate`, `durationSec`, `waveformPeaks`, `blob`. Auto-arms newly added track so recording immediately targets it.
  - `removeTrack(trackId)` — deletes any track cleanly (maintains at least 1 track OR allows empty state + automatic arm fallback to another track if the armed track was removed).
  - `clearTrackAudio(trackId)` — wipes recorded take while preserving the track slot & mixer settings.
  - `renameTrack(trackId, name)` & `updateTrackMix(trackId, patch)` — updates `volume` (`0..1.5`), `pan` (`-1..1`), `pitchShift` (`-12..+12`), `muted`, `solo`.
  - `armTrack(trackId)` — arms one track for recording/overdubbing.
  - `setTrackRecording(trackId, { blob, pcmChannels, sampleRate, durationSec, meta })` — stores decoded PCM + computes 48-bar visual `waveformPeaks`.
  - `getAudibleTracks({ excludeArmedForOverdub })` — resolves Solo & Mute logic cleanly (if any track has `solo: true`, only soloed non-muted tracks play; during overdubbing, excludes the currently armed track so you don't hear its old take while replacing it!).
- **Pure-JS Stereo PCM Mixer & Waveform Analyzer**:
  - `extractWaveformPeaks(channels, barCount = 48)`: computes normalized peak envelope bars for compact track strip rendering.
  - `mixMultiTrackStereoPcm(tracks, backingMono, options)`:
    - Resamples (linear interpolation if a track's sample rate differs from target SR) and optionally OLA pitch-shifts (`VocalExpression.pitchShiftPcmOLA`) each audible track.
    - Applies equal-power stereo panning (`L = cos((pan+1)*pi/4)`, `R = sin((pan+1)*pi/4)`) and per-track `volume`.
    - Mixes in optional synthesized piano backing track centered across L+R, applies smooth headroom soft-limiting (`Math.tanh` if peak > 0.94) so layered stacks NEVER digitally clip!
    - Returns `{ left: Float32Array, right: Float32Array, sampleRate, durationSec, activeTrackCount }`.
  - `exportMultiTrackWav(tracks, parsedSong, options)` — encodes the stereo mixdown into a standard 16-bit Stereo RIFF WAVE ArrayBuffer + Blob!

### 2. Synchronized Multi-Track Web Audio Playback & Overdub (`vocal-studio/js/vocal-audio.js`)
- `decodeBlobToPcm(blob)` — reusable Web Audio decoder returning `{ channels, sampleRate, durationSec }`.
- `playMultiTrackMix(tracks, parsedSong, options)` — schedules all audible recorded tracks on a single shared `AudioContext.currentTime + 0.04` anchor (with per-track `GainNode`, `StereoPannerNode`, and OLA pitch-shift), synced in lockstep with `parsedSong.accompaniment` piano chords!
- `stopMultiTrackPlayback()` — stops all scheduled multi-track buffer sources and backing timers cleanly.

### 3. DAW-Style Multi-Track Vocal Rack UI (`vocal-studio/js/vocal-app.js`, `vocal-studio/styles.css`, `vocal-studio/index.html`, `index.html`)
- Placed directly inside **Song Sing-Along Studio** (collapsible/compact studio rack right below the Pitch Shifter deck):
  - **Rack Header & Master Controls**:
    - Track count & armed indicator
    - **`+ Add Vocal Track`** button (plus quick role picker: Lead, Harmony L, Harmony R, Bass/Octave, Ad-Lib)
    - **`⏺ Record / Overdub`** button (records onto the currently armed track while playing back all other unmuted vocal layers + optional piano backing!)
    - **`▶ Play Full Mix`** (all audible vocal tracks + piano), **`▶ Vocals Only`**, **`⏹ Stop`**
    - **`⬇️ Download Full Mix (.wav)`** & **`⬇️ Vocals Mix (.wav)`**
    - Overdub monitor checkbox: `🎧 Hear Other Tracks While Recording` (checked by default!)
  - **Per-Track Channel Strips**:
    - Color stripe + **🔴 Arm** button + editable track name
    - Mini SVG waveform bar preview (or `"Ready to record — click Sing Along or ⏺ Overdub"`)
    - **M** (Mute) / **S** (Solo) toggle pills
    - **Vol** slider (`0–150%`), **Pan** slider (`L–C–R`), **Shift** selector (`-12..+12 st`)
    - Quick actions: **▶ Solo Audition**, **⬇️ .wav**, **🧹 Clear**, **🗑️ Remove**
- Seamless **▶ Sing Along** integration:
  - Starting **▶ Sing Along** automatically records into the currently **Armed** track AND plays back all other unmuted vocal tracks in sync (when Overdub Monitor is ON)!
  - Stopping **■ Stop & Analyze** finalizes the recording, decodes PCM + waveform peaks straight into the Armed track, and updates the rack immediately!

### 4. Automated Verification
- `vocal-studio/tests/test_multitrack.js` (registered in `vocal-studio/tests/run_all.js`):
  - Track CRUD: add, rename, arm exclusivity, clear audio, remove track (including removing armed track auto-arms sibling, removing all tracks leaves clean empty state).
  - Mute & Solo matrix + `excludeArmedForOverdub` filtering.
  - Waveform peak extraction, equal-power stereo panning verification (hard-left vs hard-right energy!), OLA pitch-shifted layer mixdown, anti-clipping headroom protection on 4 loud layered tracks + piano backing, and Stereo 16-bit RIFF WAVE export verification.
- Update `vocal-studio/tests/test_bounds_and_theory.js` portability audit to include `js/vocal-multitrack.js` (zero upward `../` deps!) and `tests/test_score_engine.js` to verify host integration & script loading.
