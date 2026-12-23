# Milestone 62: Enhanced UI Audio Output & Direct Channel Routing Plan

## Goals
Make selecting audio output devices and routing channels (e.g., for Ableton Live via VoiceMeeter, VB-Cable, or multi-channel audio interfaces) effortless directly from the UI in both **Piano Practice Lab** and **Vocal Studio**, with honest hardware channel feedback and zero silent failures.

## Issues Addressed
1. **Vocal Studio had no channel dropdown**: Only a static, non-interactive `2 HW Ch — Stereo` badge existed next to `Output:`, and `vocal-audio.js` had no multi-channel Web Audio splitter/merger router.
2. **Vocal Studio device discovery was hidden until mic start**: Clicking `🔄 Devices` never requested permission/unlocked output labels unless the microphone was already started.
3. **Piano Lab header dropdowns were cramped and gave silent/misleading feedback**:
   - Small inline selects (`135–210px`) with tiny unlabeled emoji buttons (`✨`, `🔄`, `🔔`).
   - Opening via `file://` left `#audioOutputSelect` stuck on `"Default Audio Device"` with zero explanation when `navigator.mediaDevices` is unavailable.
   - Selecting multi-channel routes (`Ch 3+4`, `Ch 5+6`, etc.) on a 2-channel WDM endpoint silently folded back onto `Ch 1+2` while still showing a blue `Ch 3+4` badge.
   - `#audioOutputChannelSelect` never dynamically updated for `> 8` hardware channels or showed the active device's detected hardware channel count.
4. **No easy visual routing picker or cross-app sync toggle**: Users had to squint at narrow native selects and manually configure Piano Lab and Vocal Studio separately.

## Implementation Plan
1. **Piano Practice Lab UI & Audio Engine (`index.html`, `styles.css`, `js/audio-engine.js`)**:
   - Widen and polish `#audioOutputSelect` and `#audioOutputChannelSelect` with crisp typography and clear labeled action buttons (`🔄 Scan`, `✨ Pick`, `🔔 Test`, `🎛️ Route`).
   - Add an interactive **Visual Audio & Channel Routing Popover (`#audioRoutingPopover`)** with clickable output device cards, a visual channel routing tile grid (matching the MIDI Channel picker's ergonomics), honest hardware channel count badges (`Native` vs `2-Ch Mirror`), an inline `file://` localhost hint when `navigator.mediaDevices` is blocked, and a **Sync to Vocal Studio** toggle (`#syncVocalOutputToggle`).
   - Dynamically update `#audioOutputChannelSelect` optgroup labels and extra `Ch 9..N` options based on `audioCtx.destination.maxChannelCount`, and show an amber indicator on `#audioOutputRouteBadge` when the selected channel exceeds detected hardware channels.
   - Configure `mediaStreamDestNode.channelCount` when MediaStream fallback bridge is used, and ensure MIDI channel dropdown (`#midiChannelMenu`) never clips off-screen.
2. **Vocal Studio Direct Channel Dropdown & Router (`vocal-studio/js/vocal-audio.js`, `vocal-studio/js/vocal-app.js`, `vocal-studio/styles.css`)**:
   - Add a self-contained multi-channel Web Audio router (`ChannelSplitter` → gain matrix → `ChannelMerger`) and `setOutputChannelMode()`, `unlockAndEnumerateDevices()`, and `playTestOutputChime()` to `vocal-audio.js` (zero upward dependencies).
   - Add a directly selectable **Channel dropdown** (`data-vs="audioChannelSelect"`), **🔍 Scan** (`data-vs="scanOutputsBtn"`), and **🔔 Test** (`data-vs="testOutputBtn"`) right inside Vocal Studio's I/O bar alongside the honest `hwChannelBadge`.
   - Support optional `piano-audio-routing-changed` DOM event syncing from the host header without coupling `vocal-studio/` to parent files.
3. **Tests & Documentation (`tests/test_score_engine.js`, `vocal-studio/tests/test_bounds_and_theory.js`, `PLAN_TRACKING.md`)**:
   - Add automated tests covering Piano Lab routing popover/dynamic channel dropdown and Vocal Studio direct channel routing, gain matrix, and zero-upward-dependency portability.
   - Run all test suites and update `PLAN_TRACKING.md`.
