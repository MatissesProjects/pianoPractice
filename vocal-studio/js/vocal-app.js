// ============================================================================
// VOCAL PITCH & INTONATION STUDIO — 5-MODE APP CONTROLLER & MOUNT API
// Exposes window.VocalStudio.mount(containerElement, options) -> { unmount, ... }
// 100% self-contained, zero upward dependencies (UMD: Browser + Node.js)
// ============================================================================

(function (root, factory) {
  const mods = (typeof module === "object" && module.exports)
    ? {
        VocalTheory: require("./vocal-theory.js"),
        PitchEngine: require("./pitch-engine.js"),
        VocalBounds: require("./vocal-bounds.js"),
        VocalExpression: require("./vocal-expression.js"),
        VocalExercises: require("./vocal-exercises.js"),
        VocalAudio: require("./vocal-audio.js"),
        VocalMultiTrack: require("./vocal-multitrack.js"),
        VocalVisualizer: require("./vocal-visualizer.js")
      }
    : (root.VocalStudioModules || {});

  const api = factory(mods);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (typeof window !== "undefined") {
    window.VocalStudio = api;
  } else if (root) {
    root.VocalStudio = api;
  }
})(typeof self !== "undefined" ? self : this, function (M) {
  const SETTINGS_KEY = "vocal_studio_settings_v1";
  const SONG_HISTORY_KEY = "vocal_studio_song_history_v1";

  function loadSongHistory() {
    try {
      const raw = localStorage.getItem(SONG_HISTORY_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === "object") ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveSongHistory(history) {
    try {
      localStorage.setItem(SONG_HISTORY_KEY, JSON.stringify(history));
    } catch (e) {}
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadSettings() {
    const defaults = {
      tierId: "beginner",
      customBounds: {
        inBoundsCents: 25,
        holdMs: 400,
        octaveForgiving: false,
        useVibratoCenter: true
      },
      a4Hz: 440,
      rangeLowMidi: 48,   // C3
      rangeHighMidi: 72,  // C5
      noiseGateRms: 0.005,
      micGain: 1.6,
      rawMusicMode: true,
      synthVolume: 0.55,
      outputDeviceId: "",
      outputChannelMode: "stereo"
    };
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        ...defaults,
        ...parsed,
        customBounds: { ...defaults.customBounds, ...(parsed.customBounds || {}) }
      };
    } catch (e) {
      return defaults;
    }
  }

  function saveSettings(settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (e) {}
  }

  function buildMarkup() {
    return `
      <div class="vocal-studio-root">
        <div class="vs-header">
          <div>
            <h2 class="vs-title">🎤 Vocal Pitch &amp; Intonation Studio</h2>
            <p class="vs-subtitle">Train pitch accuracy, breath stability, warmups, intervals, and songs with sub-cent YIN vocal tracking and Novice → Pro tolerance corridors.</p>
          </div>
          <div class="vs-mic-cluster">
            <button type="button" class="vs-btn vs-btn-primary" data-vs="micToggleBtn">🎙️ Start Microphone</button>
            <button type="button" class="vs-btn" data-vs="refreshDevicesBtn" title="Refresh audio input & output devices">🔄 Devices</button>
            <span class="vs-hw-pill" data-vs="rangeSummaryPill">Range: C3 – C5</span>
          </div>
        </div>

        <div class="vs-alert-banner" data-vs="alertBanner"></div>

        <!-- Audio I/O & Noise Gate Bar -->
        <div class="vs-io-bar">
          <div class="vs-io-group">
            <span>Mic:</span>
            <select class="vs-select" data-vs="micInputSelect" aria-label="Microphone Input">
              <option value="">Default Microphone</option>
            </select>
            <label title="Disables browser echoCancellation, noiseSuppression, and autoGainControl so sustained singing notes are never muted">
              <input type="checkbox" data-vs="rawModeCheck" checked> Raw Vocal Mode
            </label>
            <span title="Microphone pre-boost for quiet mics in Raw Vocal Mode">Boost <strong data-vs="micGainLabel">1.6x</strong>:</span>
            <input type="range" min="10" max="40" value="16" data-vs="micGainSlider" style="width:68px;" aria-label="Microphone Gain Boost">
            <span title="Noise gate threshold — lower if soft singing drops out">Gate:</span>
            <input type="range" min="2" max="35" value="5" data-vs="noiseGateSlider" style="width:62px;" aria-label="Noise Gate Sensitivity">
            <div class="vs-level-track" title="Live Microphone Input Level (red line = Noise Gate)">
              <div class="vs-level-fill" data-vs="levelFill"></div>
              <div class="vs-level-gate-mark" data-vs="levelGateMark" style="left:5%;"></div>
            </div>
          </div>
          <div class="vs-io-group">
            <span>Output:</span>
            <select class="vs-select vs-output-select" data-vs="audioOutputSelect" aria-label="Audio Output Device">
              <option value="">Default Output</option>
            </select>
            <span>Channel:</span>
            <select class="vs-select vs-channel-select" data-vs="audioChannelSelect" aria-label="Audio Output Channel Routing" title="Select output channel directly (Stereo, Left, Right, or Multi-Channel Interface outputs)">
              <option value="stereo">🔊 Stereo (Ch 1+2 Both)</option>
              <option value="ch1">◀️ Channel 1 Only (Left / Out 1)</option>
              <option value="ch2">▶️ Channel 2 Only (Right / Out 2)</option>
              <option value="mono">⏺️ Mono Sum (Ch 1+2 Equal)</option>
              <optgroup label="─── Multi-Channel Interface ───" data-vs="audioChannelMultiGroup">
                <option value="ch3_4">🎛️ Channels 3+4 (Aux Pair 2)</option>
                <option value="ch5_6">🎛️ Channels 5+6 (Aux Pair 3)</option>
                <option value="ch7_8">🎛️ Channels 7+8 (Aux Pair 4)</option>
                <option value="ch3">3️⃣ Channel 3 Only (Out 3)</option>
                <option value="ch4">4️⃣ Channel 4 Only (Out 4)</option>
                <option value="ch5">5️⃣ Channel 5 Only (Out 5)</option>
                <option value="ch6">6️⃣ Channel 6 Only (Out 6)</option>
                <option value="ch7">7️⃣ Channel 7 Only (Out 7)</option>
                <option value="ch8">8️⃣ Channel 8 Only (Out 8)</option>
                <option value="all_multi">📡 All Hardware Channels (1..N)</option>
              </optgroup>
            </select>
            <button type="button" class="vs-btn vs-io-btn" data-vs="scanOutputsBtn" title="Unlock & scan all PC audio outputs (VoiceMeeter, VB-Cable, Audio Interface)">🔍 Scan</button>
            <button type="button" class="vs-btn vs-io-btn" data-vs="testOutputBtn" title="Play test chime through selected Vocal Studio output & channel">🔔 Test</button>
            <span class="vs-hw-pill" data-vs="hwChannelBadge" title="Detected hardware channels on selected output">2 HW Ch • Ch 1+2</span>
            <span>Guide Vol:</span>
            <input type="range" min="0" max="100" value="55" data-vs="synthVolSlider" style="width:74px;" aria-label="Reference Guide Volume">
            <span>A4:</span>
            <input type="number" min="432" max="446" step="1" value="440" data-vs="a4Input" class="vs-select" style="width:66px;" aria-label="A4 Reference Pitch Hz">
          </div>
        </div>

        <!-- Novice -> Pro Intonation Corridor Bar -->
        <div class="vs-tier-bar">
          <div class="vs-tier-pills" data-vs="tierPills">
            <button type="button" class="vs-tier-btn" data-tier="novice">🌱 Novice (±50¢)</button>
            <button type="button" class="vs-tier-btn active" data-tier="beginner">🎵 Beginner (±35¢)</button>
            <button type="button" class="vs-tier-btn" data-tier="intermediate">🎤 Intermediate (±20¢)</button>
            <button type="button" class="vs-tier-btn" data-tier="advanced">🎧 Advanced (±12¢)</button>
            <button type="button" class="vs-tier-btn" data-tier="pro">🏆 Pro (±6¢)</button>
            <button type="button" class="vs-tier-btn" data-tier="custom">🎛️ Custom</button>
          </div>
          <span style="font-size:0.76rem; color:var(--vs-muted);" data-vs="tierDescText"></span>
          <div class="vs-custom-bounds" data-vs="customBoundsPanel">
            <label>Pass Band: ±<strong data-vs="customPassVal">25</strong>¢
              <input type="range" min="3" max="80" value="25" data-vs="customPassSlider">
            </label>
            <label>Hold: <strong data-vs="customHoldVal">400</strong>ms
              <input type="range" min="150" max="1500" step="50" value="400" data-vs="customHoldSlider">
            </label>
            <label><input type="checkbox" data-vs="customOctaveCheck"> Octave-Forgiving</label>
            <label><input type="checkbox" data-vs="customVibratoCheck" checked> Vibrato Pitch Center</label>
          </div>
        </div>

        <!-- 5 Vocal Training Mode Tabs -->
        <div class="vs-mode-tabs" role="tablist">
          <button type="button" class="vs-mode-tab active" data-mode="tuner"><span>🎙️</span><span>Precision Tuner</span></button>
          <button type="button" class="vs-mode-tab" data-mode="drills"><span>🎯</span><span>Target &amp; Hold</span></button>
          <button type="button" class="vs-mode-tab" data-mode="warmups"><span>🎶</span><span>Warmups &amp; Intervals</span></button>
          <button type="button" class="vs-mode-tab" data-mode="songs"><span>🎼</span><span>Song Sing-Along</span></button>
          <button type="button" class="vs-mode-tab" data-mode="wizard"><span>🧭</span><span>Range &amp; Mic Setup</span></button>
        </div>

        <!-- Main Live Stage: Scrolling Pitch Ribbon + Precision Telemetry -->
        <div class="vs-stage-grid">
          <div class="vs-card" style="margin-bottom:0;">
            <canvas class="vs-ribbon-canvas" data-vs="ribbonCanvas"></canvas>
          </div>

          <div class="vs-card" style="margin-bottom:0;">
            <div class="vs-readout-row">
              <div>
                <div class="vs-note-big" data-vs="detectedNote">--</div>
                <div class="vs-freq-sub" data-vs="detectedFreq">Mic idle — click Start Microphone</div>
              </div>
              <div class="vs-cents-badge" data-vs="centsBadge">-- ¢</div>
            </div>

            <canvas class="vs-gauge-canvas" data-vs="gaugeCanvas"></canvas>
            <div class="vs-coach-cue" data-vs="coachCue">Click “Start Microphone” and sing a steady “Ah” or “Oo” vowel to see live pitch tracking.</div>

            <div class="vs-telemetry-grid">
              <div class="vs-stat-tile">
                <span class="vs-stat-lbl">Target</span>
                <span class="vs-stat-val" data-vs="targetReadout">Free</span>
              </div>
              <div class="vs-stat-tile">
                <span class="vs-stat-lbl">Stability</span>
                <span class="vs-stat-val" data-vs="stabilityReadout">--</span>
              </div>
              <div class="vs-stat-tile">
                <span class="vs-stat-lbl">Vibrato</span>
                <span class="vs-stat-val" data-vs="vibratoReadout">Straight</span>
              </div>
              <div class="vs-stat-tile">
                <span class="vs-stat-lbl">Clarity</span>
                <span class="vs-stat-val" data-vs="clarityReadout">0%</span>
              </div>
            </div>
          </div>
        </div>

        <!-- MODE 1: PRECISION TUNER & REFERENCE KEYBOARD -->
        <div class="vs-mode-panel active" data-panel="tuner">
          <div class="vs-card">
            <div class="vs-controls-row" style="justify-content:space-between;">
              <div>
                <strong>🎹 Vocal Reference Keyboard</strong>
                <span style="font-size:0.78rem; color:var(--vs-muted); margin-left:0.4rem;">Tap any note to hear it and lock your voice onto that target corridor (or click Free Mode).</span>
              </div>
              <button type="button" class="vs-btn" data-vs="tunerFreeTargetBtn">Clear Target (Free Tuner)</button>
            </div>
            <div class="vs-ref-keys" data-vs="refKeysContainer"></div>
          </div>
        </div>

        <!-- MODE 2: TARGET NOTE & HOLD DRILLS -->
        <div class="vs-mode-panel" data-panel="drills">
          <div class="vs-card">
            <div class="vs-drill-box">
              <div style="flex:1; min-width:240px;">
                <div class="vs-controls-row">
                  <select class="vs-select" data-vs="drillPoolSelect">
                    <option value="diatonic" selected>Diatonic Notes (White Keys)</option>
                    <option value="chromatic">All Chromatic Notes</option>
                  </select>
                  <label style="font-size:0.8rem; color:var(--vs-muted);">
                    <input type="checkbox" data-vs="drillAutoPlayCheck" checked> Auto-Play Reference
                  </label>
                  <button type="button" class="vs-btn vs-btn-primary" data-vs="drillHearBtn">🔊 Hear Target</button>
                  <button type="button" class="vs-btn" data-vs="drillNextBtn">⏭ Next Note</button>
                  <button type="button" class="vs-btn" data-vs="drillFinishBtn">📊 Finish &amp; Report</button>
                </div>
                <div style="font-size:0.86rem; color:#e2e8f0;" data-vs="drillStatusText">Sing and hold the target note inside the shaded corridor until the ring locks!</div>
                <div style="font-size:0.78rem; color:var(--vs-muted); margin-top:0.35rem;" data-vs="drillStatsLine">Locked: 0 • Streak: 0 • Avg Error: --</div>
              </div>
              <canvas class="vs-hold-canvas" data-vs="drillHoldCanvas"></canvas>
            </div>
            <div class="vs-report-box" data-vs="drillReportBox" style="display:none;"></div>
          </div>
        </div>

        <!-- MODE 3: VOCAL WARMUPS, SCALES & INTERVALS -->
        <div class="vs-mode-panel" data-panel="warmups">
          <div class="vs-card">
            <div class="vs-controls-row">
              <select class="vs-select" data-vs="warmupTypeSelect">
                <option value="scale" selected>🎶 Vocal Warmups &amp; Scales</option>
                <option value="interval">🎯 Interval Singing Trainer</option>
              </select>
              <select class="vs-select" data-vs="warmupPresetSelect"></select>
              <select class="vs-select" data-vs="intervalSelect" style="display:none;"></select>
              <select class="vs-select" data-vs="intervalDirSelect" style="display:none;">
                <option value="ascending" selected>Ascending ↑</option>
                <option value="descending">Descending ↓</option>
              </select>
              <select class="vs-select" data-vs="warmupPacingSelect">
                <option value="wait" selected>Wait-for-Voice (Lock Each Note)</option>
                <option value="flow">Guided Tempo Flow</option>
              </select>
              <label style="font-size:0.78rem; color:var(--vs-muted);">
                <input type="checkbox" data-vs="warmupGuideCheck" checked> Guide Piano
              </label>
              <button type="button" class="vs-btn vs-btn-primary" data-vs="warmupStartBtn">▶ Start Exercise</button>
              <button type="button" class="vs-btn" data-vs="warmupStopBtn">■ Stop</button>
              <button type="button" class="vs-btn" data-vs="warmupHearVoiceBtn" title="Listen back to your recorded singing take">🎧 Hear My Voice</button>
              <button type="button" class="vs-btn vs-btn-download" data-vs="warmupDownloadVoiceBtn" title="Download your recorded warmup vocal take as .wav">⬇️ Download Take</button>
              <button type="button" class="vs-btn" data-vs="warmupShiftUpBtn" title="Shift exercise up 1 semitone">Key +1</button>
              <button type="button" class="vs-btn" data-vs="warmupShiftDownBtn" title="Shift exercise down 1 semitone">Key -1</button>
            </div>
            <div style="font-size:0.84rem; color:#bae6fd; margin-bottom:0.35rem;" data-vs="warmupCueText"></div>
            <div style="font-size:0.78rem; color:var(--vs-muted);" data-vs="warmupProgressText">Ready — click Start Exercise to warm up your voice!</div>
            <div class="vs-report-box" data-vs="warmupReportBox" style="display:none;"></div>
          </div>
        </div>

        <!-- MODE 4: MELODY / SONG SING-ALONG STUDIO -->
        <div class="vs-mode-panel" data-panel="songs">
          <div class="vs-card">
            <!-- Live Karaoke Teleprompter & Active Expression Strip -->
            <div class="vs-karaoke-banner" data-vs="karaokeBanner">
              <div class="vs-karaoke-top">
                <span class="vs-karaoke-badge" data-vs="karaokeSongBadge">🎼 Select a song below &amp; hit Sing Along</span>
                <div class="vs-karaoke-live-pills">
                  <span class="vs-hw-pill" data-vs="liveDynPill">Dyn: -- dB</span>
                  <span class="vs-hw-pill" data-vs="liveTonePill">Tone: --</span>
                  <span class="vs-hw-pill" data-vs="livePhrasePill">Bar --</span>
                </div>
              </div>
              <div class="vs-karaoke-line" data-vs="karaokeCurrentLine">Pick any song from your repertoire, shift the key to fit your voice, and sing with full piano accompaniment!</div>
              <div class="vs-karaoke-next" data-vs="karaokeNextLine"></div>
            </div>

            <!-- Transport & Mix Row -->
            <div class="vs-controls-row">
              <select class="vs-select" data-vs="songSelect" style="min-width:210px; max-width:280px;" aria-label="Selected Song"></select>
              <button type="button" class="vs-btn vs-btn-primary" data-vs="songStartBtn">▶ Sing Along</button>
              <button type="button" class="vs-btn" data-vs="songStopBtn">■ Stop &amp; Analyze</button>
              <button type="button" class="vs-btn" data-vs="songHearVoiceBtn" title="Play back your last recorded vocal take">🎧 Hear My Voice</button>
              <button type="button" class="vs-btn" data-vs="songHearMixBtn" title="Replay your vocal take synced with the piano backing track">🎹 Voice + Piano</button>
              <button type="button" class="vs-btn vs-btn-download" data-vs="songDownloadMixBtn" title="Download your recorded singing mixed with the piano accompaniment (.wav)">⬇️ Download Mix (.wav)</button>
              <button type="button" class="vs-btn vs-btn-download" data-vs="songDownloadVoiceBtn" title="Download your isolated recorded singing track (.wav)">⬇️ Vocals (.wav)</button>
              <select class="vs-select" data-vs="songSpeedSelect" title="Song Tempo">
                <option value="0.65">65% Slow</option>
                <option value="0.8">80% Practice</option>
                <option value="0.9">90% Relaxed</option>
                <option value="1" selected>100% Tempo</option>
                <option value="1.1">110% Upbeat</option>
                <option value="1.2">120% Brisk</option>
              </select>
            </div>

            <!-- Studio Pitch Shifter & Voice Auto-Tuner Deck (-24..+12 st + Voice Profile + Auto-Detect) -->
            <div class="vs-pitch-shift-deck">
              <div class="vs-pitch-shift-row vs-voice-auto-row">
                <strong style="font-size:0.8rem; color:#e2e8f0;">🎙️ My Voice:</strong>
                <select class="vs-select" data-vs="quickVoiceProfileSelect" aria-label="Quick Voice Range Profile" title="Choose your voice type — all songs automatically auto-tune into your sweet spot and rank best matches" style="padding:0.28rem 0.55rem; font-size:0.78rem;"></select>
                <button type="button" class="vs-btn vs-btn-sm vs-btn-accent" data-vs="quickAutoVoiceBtn" title="Hum or sing naturally for 4 seconds to auto-detect your vocal range and tune every song automatically">✨ Auto-Detect My Voice (4s)</button>
                <button type="button" class="vs-btn vs-btn-sm vs-btn-primary" data-vs="pickBestTuneBtn" title="Automatically pick a top-matched tune for your voice and shift it into your sweet spot">🎲 Pick Best Tune for Me</button>
                <span class="vs-hw-pill" data-vs="quickSweetSpotPill" title="Your effortless resonant vocal sweet spot">Sweet Spot: --</span>
              </div>
              <div class="vs-pitch-shift-row" style="margin-top:0.45rem;">
                <strong style="font-size:0.8rem; color:#e2e8f0;">🎚️ Pitch Shifter:</strong>
                <button type="button" class="vs-btn vs-btn-sm" data-vs="shiftOctDownBtn" title="Shift song down 1 octave (-12 st)">-Oct</button>
                <button type="button" class="vs-btn vs-btn-sm" data-vs="shiftDownBtn" title="Shift song down 1 semitone">-1 st</button>
                <input type="range" min="-24" max="12" step="1" value="0" data-vs="songPitchShiftSlider" style="width:145px;" aria-label="Song Pitch Shift Semitones">
                <button type="button" class="vs-btn vs-btn-sm" data-vs="shiftUpBtn" title="Shift song up 1 semitone">+1 st</button>
                <button type="button" class="vs-btn vs-btn-sm" data-vs="shiftOctUpBtn" title="Shift song up 1 octave (+12 st)">+Oct</button>
                <button type="button" class="vs-btn vs-btn-sm" data-vs="shiftOrigBtn" title="Reset to Original Key (0 st)">Original</button>
                <button type="button" class="vs-btn vs-btn-sm vs-btn-accent" data-vs="shiftAutoFitBtn" title="Automatically shift key to sit comfortably inside your vocal sweet spot">🎯 Auto-Fit Sweet Spot</button>
                <span class="vs-hw-pill" data-vs="shiftReadoutPill">Auto (0 st)</span>
              </div>
              <div class="vs-pitch-shift-row" style="margin-top:0.45rem;">
                <label style="font-size:0.76rem; color:var(--vs-muted); display:inline-flex; align-items:center; gap:0.35rem;">
                  Fine Tune: <strong data-vs="songDetuneVal">0¢</strong>
                  <input type="range" min="-50" max="50" step="5" value="0" data-vs="songDetuneSlider" style="width:86px;" aria-label="Fine Pitch Shift Cents">
                </label>
                <span class="vs-range-fit-badge" data-vs="songRangeFitBadge">Range Fit: --</span>
                <label style="font-size:0.76rem; color:var(--vs-muted); display:inline-flex; align-items:center; gap:0.25rem;">
                  <input type="checkbox" data-vs="songBackingCheck" checked> 🎹 Piano Chords
                </label>
                <input type="range" min="0" max="100" value="65" data-vs="songBackingVolSlider" style="width:62px;" title="Backing Piano Volume" aria-label="Backing Piano Volume">
                <select class="vs-select" data-vs="songGuideModeSelect" title="Vocal Melody Guide Level" style="padding:0.28rem 0.5rem; font-size:0.76rem;">
                  <option value="full" selected>🎵 Melody Guide: Full</option>
                  <option value="soft">🎵 Melody Guide: Soft</option>
                  <option value="off">🎤 Melody Guide: Off (Karaoke)</option>
                </select>
                <label style="font-size:0.76rem; color:var(--vs-muted); display:inline-flex; align-items:center; gap:0.25rem;">
                  <input type="checkbox" data-vs="songCountInCheck" checked> ⏱️ Count-In
                </label>
              </div>
              <div class="vs-pitch-shift-row" style="margin-top:0.45rem;">
                <span style="font-size:0.76rem; color:var(--vs-muted);">Section:</span>
                <select class="vs-select" data-vs="songSectionSelect" style="padding:0.26rem 0.5rem; font-size:0.76rem;">
                  <option value="full" selected>Full Song</option>
                  <option value="bars4">Opening 4 Bars</option>
                  <option value="bars8">Opening 8 Bars</option>
                  <option value="custom">Custom Measures (A–B)</option>
                </select>
                <span class="vs-section-ab-wrap" data-vs="songAbWrap" style="display:none; align-items:center; gap:0.35rem; font-size:0.76rem; color:var(--vs-muted);">
                  Bars
                  <input type="number" min="1" max="64" value="1" data-vs="songStartBarInput" class="vs-select" style="width:54px; padding:0.22rem 0.4rem;">
                  to
                  <input type="number" min="1" max="64" value="4" data-vs="songEndBarInput" class="vs-select" style="width:54px; padding:0.22rem 0.4rem;">
                </span>
                <label style="font-size:0.76rem; color:var(--vs-muted); display:inline-flex; align-items:center; gap:0.25rem;">
                  <input type="checkbox" data-vs="songLoopCheck"> 🔁 Loop Section
                </label>
              </div>
            </div>

            <div style="font-size:0.8rem; color:var(--vs-muted); margin-bottom:0.55rem;" data-vs="songMetaText">Pick a song and click Sing Along — blocks scroll toward the playhead!</div>

            <!-- MULTI-TRACK VOCAL RECORDER & LAYERED HARMONY MIXER (Milestone 60) -->
            <div class="vs-mt-rack" data-vs="mtRack">
              <div class="vs-mt-header">
                <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                  <strong style="font-size:0.86rem; color:#f8fafc;">🎛️ Multi-Track Vocal Studio</strong>
                  <span class="vs-hw-pill" data-vs="mtSummaryPill">1 / 8 Tracks • Armed: Lead Vocal</span>
                </div>
                <div class="vs-controls-row" style="margin-bottom:0; gap:0.4rem;">
                  <select class="vs-select" data-vs="mtRoleSelect" style="padding:0.26rem 0.5rem; font-size:0.75rem;" aria-label="New Track Role Preset">
                    <option value="harmony_l">Harmony Left</option>
                    <option value="harmony_r">Harmony Right</option>
                    <option value="bass_oct">Deep Bass / Octave</option>
                    <option value="double">Vocal Double</option>
                    <option value="adlib">Ad-Lib / Backing</option>
                    <option value="lead">Lead Vocal</option>
                  </select>
                  <button type="button" class="vs-btn vs-btn-sm vs-btn-primary" data-vs="mtAddTrackBtn" title="Add a new vocal track layer (up to 8)">➕ Add Track</button>
                  <button type="button" class="vs-btn vs-btn-sm vs-btn-record" data-vs="mtRecordArmedBtn" title="Record / overdub directly onto the armed track while listening to other layers">⏺ Overdub Armed</button>
                  <button type="button" class="vs-btn vs-btn-sm" data-vs="mtPlayAllMixBtn" title="Play all unmuted vocal tracks synced with piano backing">▶ Play All + Piano</button>
                  <button type="button" class="vs-btn vs-btn-sm" data-vs="mtPlayVocalsBtn" title="Play all unmuted vocal tracks together (a cappella)">🎤 Vocals Only</button>
                  <button type="button" class="vs-btn vs-btn-sm" data-vs="mtStopAllBtn" title="Stop multi-track playback or overdub">⏹ Stop</button>
                  <button type="button" class="vs-btn vs-btn-sm vs-btn-download" data-vs="mtDownloadMixBtn" title="Download all unmuted vocal tracks + piano backing as a stereo .wav mix">⬇️ Full Mix (.wav)</button>
                  <button type="button" class="vs-btn vs-btn-sm vs-btn-download" data-vs="mtDownloadVocalsBtn" title="Download all unmuted vocal tracks mixed together (vocals only .wav)">⬇️ Vocals Mix (.wav)</button>
                </div>
              </div>
              <div class="vs-mt-subbar">
                <label style="font-size:0.74rem; color:var(--vs-muted); display:inline-flex; align-items:center; gap:0.3rem;">
                  <input type="checkbox" data-vs="mtOverdubMonitorCheck" checked> 🎧 Hear other unmuted tracks while recording / singing along
                </label>
                <span style="font-size:0.72rem; color:#94a3b8;">Tip: Click <strong>🔴 Arm</strong> to overdub, drag waveforms left/right to nudge timing, or click <strong>✨ Auto-Match All</strong>!</span>
              </div>
              <!-- MUSIC RETIMING & AUTOMATIC VOCAL ALIGNMENT BAR (Milestone 61) -->
              <div class="vs-mt-retime-bar" data-vs="mtRetimeBar">
                <div class="vs-mt-retime-group">
                  <strong style="font-size:0.75rem; color:#e2e8f0;">⏱️ Auto-Align & Retime:</strong>
                  <select class="vs-select vs-mt-compact-sel" data-vs="mtSyncTargetSelect" title="What to align your vocal takes against" aria-label="Timing Sync Target">
                    <option value="reference">Match to Guide Track (★)</option>
                    <option value="song">Match to Song Piano Grid</option>
                  </select>
                  <select class="vs-select vs-mt-compact-sel" data-vs="mtAlignModeSelect" title="Automatic alignment algorithm" aria-label="Alignment Mode">
                    <option value="elastic">Elastic Match (Phrase Warp)</option>
                    <option value="tempo">Tempo + Shift Match</option>
                    <option value="offset">Shift Offset Only</option>
                  </select>
                  <button type="button" class="vs-btn vs-btn-sm vs-mt-auto-btn" data-vs="mtAutoAlignAllBtn" title="Automatically align all recorded vocal tracks to match the Guide Track or Song Piano Grid">✨ Auto-Match All</button>
                  <button type="button" class="vs-btn vs-btn-sm" data-vs="mtAutoMatchMusicBtn" title="Automatically retime the piano backing track (offset + tempo) to follow your Guide Vocal's natural timing">🎹 Match Music to Guide</button>
                  <button type="button" class="vs-btn vs-btn-sm" data-vs="mtResetAllTimingBtn" title="Reset timing offsets, tempo stretches, and warp anchors on all tracks and piano backing">↺ Reset Timing</button>
                </div>
                <div class="vs-mt-backing-row" data-vs="mtBackingStrip">
                  <div class="vs-mt-backing-left">
                    <span class="vs-mt-backing-badge">🎹 Music / Piano</span>
                    <span class="vs-mt-dur-pill" data-vs="mtBackingBpmPill">96 BPM</span>
                  </div>
                  <div class="vs-mt-backing-lane">
                    <div class="vs-mt-backing-clip" data-vs="mtBackingClip" style="left:0%; width:100%;">
                      <span data-vs="mtBackingClipText">Song Accompaniment Grid</span>
                    </div>
                  </div>
                  <div class="vs-mt-backing-controls">
                    <button type="button" class="vs-mt-nudge-btn" data-vs="mtBackingNudgeM50" title="Pull piano backing 50ms earlier">-50</button>
                    <button type="button" class="vs-mt-nudge-btn" data-vs="mtBackingNudgeM10" title="Pull piano backing 10ms earlier">-10</button>
                    <input type="number" class="vs-mt-ms-input" data-vs="mtBackingOffsetInput" value="0" step="10" min="-10000" max="10000" title="Piano backing offset in milliseconds" aria-label="Piano Backing Offset Milliseconds">
                    <span class="vs-mt-unit">ms</span>
                    <button type="button" class="vs-mt-nudge-btn" data-vs="mtBackingNudgeP10" title="Delay piano backing 10ms later">+10</button>
                    <button type="button" class="vs-mt-nudge-btn" data-vs="mtBackingNudgeP50" title="Delay piano backing 50ms later">+50</button>
                    <label class="vs-mt-slider-lbl" title="Retime Piano Accompaniment Tempo (0.75x - 1.25x)">
                      <span data-vs="mtBackingTempoVal">1.00x</span>
                      <input type="range" min="75" max="125" step="1" value="100" data-vs="mtBackingTempoSlider" style="width:62px;">
                    </label>
                    <button type="button" class="vs-mt-nudge-btn" data-vs="mtBackingResetBtn" title="Reset Piano Backing Timing">↺</button>
                  </div>
                </div>
                <div class="vs-mt-ruler" data-vs="mtTimelineRuler"></div>
              </div>
              <div class="vs-mt-track-list" data-vs="mtTrackList"></div>
            </div>

            <!-- Deep Post-Song Performance & Emotion Report -->
            <div class="vs-report-box" data-vs="songReportBox" style="display:none;"></div>

            <!-- Searchable Repertoire Song Browser -->
            <div class="vs-song-browser">
              <div class="vs-song-browser-head">
                <strong style="font-size:0.86rem; color:#e2e8f0;">📚 Smart Library — Ranked for Your Voice</strong>
                <div class="vs-controls-row" style="margin-bottom:0; gap:0.45rem;">
                  <input type="search" class="vs-select vs-search-input" data-vs="songSearchInput" placeholder="Search songs or lyrics…" aria-label="Search Vocal Songs">
                  <select class="vs-select" data-vs="songSortSelect" aria-label="Sort Songs">
                    <option value="best_match" selected>🎯 Best Match for My Voice</option>
                    <option value="deep_voice">🎻 Deep-Voice Favorites</option>
                    <option value="az">🔤 A–Z</option>
                    <option value="default">🎼 Catalog Order</option>
                  </select>
                  <select class="vs-select" data-vs="songCategoryFilter" aria-label="Filter Songs by Category">
                    <option value="all">All Categories</option>
                  </select>
                  <label style="font-size:0.75rem; color:var(--vs-muted); display:inline-flex; align-items:center; gap:0.25rem;">
                    <input type="checkbox" data-vs="songComfortOnlyCheck"> Fits Range (0 st)
                  </label>
                  <span class="vs-hw-pill" data-vs="songCountPill">0 songs</span>
                </div>
              </div>
              <div class="vs-song-grid" data-vs="songBrowserGrid"></div>
            </div>
          </div>
        </div>

        <!-- MODE 5: VOICE RANGE FINDER & MIC CALIBRATION WIZARD -->
        <div class="vs-mode-panel" data-panel="wizard">
          <div class="vs-card">
            <div class="vs-wizard-steps">
              <div class="vs-wizard-card">
                <h4>1. Room Noise Floor Calibration</h4>
                <p>Stay quiet for 1.5 seconds so the studio sets an exact RMS noise gate for your room &amp; mic.</p>
                <button type="button" class="vs-btn vs-btn-primary" data-vs="wizNoiseBtn">🔇 Scan Room (1.5s)</button>
                <div style="font-size:0.75rem; color:#7dd3fc; margin-top:0.45rem;" data-vs="wizNoiseStatus">Current gate: 0.012 RMS</div>
              </div>
              <div class="vs-wizard-card">
                <h4>2. Lowest Comfortable Note</h4>
                <p>Sing and sustain your lowest clear, relaxed note (don't force vocal fry), then click Capture.</p>
                <button type="button" class="vs-btn vs-btn-primary" data-vs="wizLowBtn">⬇ Capture Low Note</button>
                <div style="font-size:0.75rem; color:#6ee7b7; margin-top:0.45rem;" data-vs="wizLowStatus">Low: C3</div>
              </div>
              <div class="vs-wizard-card">
                <h4>3. Highest Comfortable Note</h4>
                <p>Sing and sustain your highest clear note without strain, then click Capture.</p>
                <button type="button" class="vs-btn vs-btn-primary" data-vs="wizHighBtn">⬆ Capture High Note</button>
                <div style="font-size:0.75rem; color:#6ee7b7; margin-top:0.45rem;" data-vs="wizHighStatus">High: C5</div>
              </div>
            </div>

            <div class="vs-controls-row" style="justify-content:space-between;">
              <div>
                <strong data-vs="wizProfileTitle">Voice Profile: Tenor (C3 – C5)</strong>
                <div style="font-size:0.8rem; color:var(--vs-muted); margin-top:0.2rem;" data-vs="wizProfileTip"></div>
              </div>
              <div class="vs-controls-row" style="margin-bottom:0;" data-vs="wizPresetBtns"></div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderReportHtml(report, title = "Session Intonation Report") {
    if (!report) return "";
    const tipsHtml = (report.coachingTips || []).map(t => `<li>${escapeHtml(t)}</li>`).join("");
    return `
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:0.75rem; margin-bottom:0.6rem;">
        <div>
          <strong style="font-size:1.02rem; color:#f8fafc;">🏆 ${escapeHtml(title)}</strong>
          <div style="font-size:0.78rem; color:#94a3b8; margin-top:0.15rem;">
            ${escapeHtml(report.biasLabel)} • Qualified Tier: <strong style="color:#6ee7b7;">${escapeHtml(report.qualifiedTier ? report.qualifiedTier.badge : "Novice")}</strong>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:0.6rem;">
          <span style="font-size:1.45rem; font-weight:900; color:#34d399;">${escapeHtml(report.grade)}</span>
          <span style="font-size:1.35rem; font-weight:900; color:#f8fafc;">${report.overallScore}%</span>
        </div>
      </div>
      <div class="vs-telemetry-grid" style="grid-template-columns:repeat(3, minmax(0,1fr)); margin-bottom:0.55rem;">
        <div class="vs-stat-tile"><span class="vs-stat-lbl">Mean Error</span><span class="vs-stat-val">±${report.meanAbsCents}¢</span></div>
        <div class="vs-stat-tile"><span class="vs-stat-lbl">In-Bounds</span><span class="vs-stat-val">${report.inBoundsPct}%</span></div>
        <div class="vs-stat-tile"><span class="vs-stat-lbl">Bull's-Eye</span><span class="vs-stat-val">${report.perfectPct}%</span></div>
        <div class="vs-stat-tile"><span class="vs-stat-lbl">Stability</span><span class="vs-stat-val">±${report.avgStabilityCents}¢</span></div>
        <div class="vs-stat-tile"><span class="vs-stat-lbl">Breath Support</span><span class="vs-stat-val">${report.breathSupportScore !== null && report.breathSupportScore !== undefined ? report.breathSupportScore + "%" : "--"}</span></div>
        <div class="vs-stat-tile"><span class="vs-stat-lbl">Clean Attack</span><span class="vs-stat-val">${report.attackScore !== null && report.attackScore !== undefined ? report.attackScore + "%" : "--"}</span></div>
      </div>
      <div style="font-size:0.78rem; font-weight:700; color:#7dd3fc;">🎯 Coaching Tips to Sound Even Better:</div>
      <ul class="vs-tips-list">${tipsHtml}</ul>
    `;
  }

  function renderDeepSongReportHtml(report, songTitle, playbackShift = 0) {
    if (!report) return "";
    if (!report.hasEnoughData) {
      return renderReportHtml(report, `${songTitle || "Song"} Performance Report`);
    }

    const p = report.pillars || {};
    const arch = report.archetype || { icon: "🎤", title: "Vocal Take", tagline: "", narrative: "" };
    const dyn = report.dynamicsSummary || { dynamicRangeDb: 0, climaxLiftDb: 0 };
    const tone = report.toneSummary || { dominantColor: "Balanced" };
    const techTipsHtml = (report.technicalTips || []).map(t => `<li>${escapeHtml(t)}</li>`).join("");
    const emoTipsHtml = (report.emotionalTips || []).map(t => `<li>${escapeHtml(t)}</li>`).join("");

    const momentsHtml = (report.bestMoment || report.focusMoment) ? `
      <div class="vs-moments-grid">
        ${report.bestMoment ? `
          <div class="vs-moment-card vs-moment-best">
            <div class="vs-moment-hdr">🌟 Best Emotional Moment • Bars ${report.bestMoment.measureStart}–${report.bestMoment.measureEnd}</div>
            <div class="vs-moment-lyric">"${escapeHtml(report.bestMoment.lyricLine)}"</div>
            <div class="vs-moment-meta">Emotion <strong>${report.bestMoment.emotionScore}%</strong> • Pitch <strong>${report.bestMoment.pitchScore}%</strong> • Sweep ${report.bestMoment.dynamicRangeDb} dB</div>
          </div>
        ` : ""}
        ${report.focusMoment ? `
          <div class="vs-moment-card vs-moment-focus">
            <div class="vs-moment-hdr">🎯 Biggest Growth Opportunity • Bars ${report.focusMoment.measureStart}–${report.focusMoment.measureEnd}</div>
            <div class="vs-moment-lyric">"${escapeHtml(report.focusMoment.lyricLine)}"</div>
            <div class="vs-moment-meta">${escapeHtml(report.focusMoment.verdict)} (Pitch ${report.focusMoment.pitchScore}% • Emotion ${report.focusMoment.emotionScore}%)
              <button type="button" class="vs-btn vs-btn-sm" data-drill-phrase="${report.focusMoment.measureStart}-${report.focusMoment.measureEnd}" style="margin-left:0.4rem;">🔁 Drill These Bars</button>
            </div>
          </div>
        ` : ""}
      </div>
    ` : "";

    const phrasesHtml = (report.phrases && report.phrases.length) ? `
      <div style="margin-top:0.8rem;">
        <div style="font-size:0.78rem; font-weight:700; color:#cbd5e1; margin-bottom:0.4rem;">📜 Phrase-by-Phrase Storytelling Breakdown (click Drill to loop any phrase)</div>
        <div class="vs-phrase-grid">
          ${report.phrases.map(ph => `
            <div class="vs-phrase-card">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:0.4rem;">
                <span style="font-size:0.7rem; font-weight:800; color:#7dd3fc;">Bars ${ph.measureStart}–${ph.measureEnd}</span>
                <span style="font-size:0.72rem; font-weight:800; color:${ph.emotionScore >= 78 ? "#f472b6" : "#94a3b8"};">❤️ ${ph.emotionScore}% • 🎯 ${ph.pitchScore}%</span>
              </div>
              <div class="vs-phrase-lyric">"${escapeHtml(ph.lyricLine)}"</div>
              <div style="display:flex; justify-content:space-between; align-items:center; gap:0.35rem; margin-top:0.35rem;">
                <span style="font-size:0.7rem; color:#94a3b8;">${escapeHtml(ph.verdict)}</span>
                <button type="button" class="vs-btn vs-btn-sm" data-drill-phrase="${ph.measureStart}-${ph.measureEnd}">🔁 Drill</button>
              </div>
            </div>
          `).join("")}
        </div>
      </div>
    ` : "";

    const shiftLabel = playbackShift === 0 ? "Original (0 st)" : `${playbackShift > 0 ? "+" : ""}${playbackShift} st`;

    return `
      <div class="vs-deep-report-head">
        <div>
          <strong style="font-size:1.08rem; color:#f8fafc;">🏆 ${escapeHtml(songTitle || "Song")} — Deep Performance &amp; Emotion Analysis</strong>
          <div style="font-size:0.78rem; color:#94a3b8; margin-top:0.18rem;">
            ${escapeHtml(report.biasLabel)} • Mean Error ±${report.meanAbsCents}¢ • Qualified Tier: <strong style="color:#6ee7b7;">${escapeHtml(report.qualifiedTier ? report.qualifiedTier.badge : "Novice")}</strong>
          </div>
        </div>
        <div class="vs-score-badges">
          <div class="vs-score-pill vs-score-overall">
            <span class="vs-score-lbl">OVERALL</span>
            <span class="vs-score-num">${escapeHtml(report.performanceGrade)} · ${report.performanceScore}%</span>
          </div>
          <div class="vs-score-pill vs-score-emotion">
            <span class="vs-score-lbl">❤️ EMOTION</span>
            <span class="vs-score-num">${report.emotionScore}%</span>
          </div>
        </div>
      </div>

      <!-- Emotional Delivery Archetype Banner -->
      <div class="vs-archetype-card">
        <div class="vs-archetype-icon">${arch.icon}</div>
        <div>
          <div class="vs-archetype-title">${escapeHtml(arch.title)} — <span style="font-weight:600; color:#cbd5e1;">${escapeHtml(arch.tagline)}</span></div>
          <div class="vs-archetype-desc">${escapeHtml(arch.narrative)}</div>
        </div>
      </div>

      <!-- Visualizers: 6-Axis Expression Radar + Emotional/Dynamic Arc Timeline -->
      <div class="vs-report-charts-grid">
        <div class="vs-chart-box">
          <div class="vs-chart-title">🕸️ 6-Axis Vocal &amp; Expression Radar</div>
          <canvas class="vs-radar-canvas" data-vs="songRadarCanvas"></canvas>
        </div>
        <div class="vs-chart-box">
          <div class="vs-chart-title">📈 Song Emotional &amp; Dynamic Energy Arc</div>
          <canvas class="vs-arc-canvas" data-vs="songArcCanvas"></canvas>
        </div>
      </div>

      <!-- 6 Core Performance Pillars -->
      <div class="vs-telemetry-grid" style="grid-template-columns:repeat(6, minmax(0,1fr)); margin-bottom:0.65rem;">
        <div class="vs-stat-tile"><span class="vs-stat-lbl">🎯 Pitch</span><span class="vs-stat-val" style="color:#34d399;">${p.pitch}%</span></div>
        <div class="vs-stat-tile"><span class="vs-stat-lbl">🌊 Dynamics</span><span class="vs-stat-val" style="color:#38bdf8;">${p.dynamics}%</span></div>
        <div class="vs-stat-tile"><span class="vs-stat-lbl">✨ Tone</span><span class="vs-stat-val" style="color:#fbbf24;">${p.tone}%</span></div>
        <div class="vs-stat-tile"><span class="vs-stat-lbl">🎻 Nuance</span><span class="vs-stat-val" style="color:#c084fc;">${p.nuance}%</span></div>
        <div class="vs-stat-tile"><span class="vs-stat-lbl">⏱️ Timing</span><span class="vs-stat-val" style="color:#60a5fa;">${p.timing}%</span></div>
        <div class="vs-stat-tile"><span class="vs-stat-lbl">❤️ Emotion</span><span class="vs-stat-val" style="color:#f472b6;">${p.emotion}%</span></div>
      </div>

      <!-- Deep Acoustic Detail Pills -->
      <div class="vs-acoustic-pills">
        <span class="vs-hw-pill">Dynamic Sweep: ${dyn.dynamicRangeDb} dB</span>
        <span class="vs-hw-pill">Climax Lift: ${dyn.climaxLiftDb >= 0 ? "+" : ""}${dyn.climaxLiftDb} dB</span>
        <span class="vs-hw-pill">Dominant Tone: ${escapeHtml(tone.dominantColor)}</span>
        <span class="vs-hw-pill">Vibrato Bloom: ${report.vibratoBloomPct || 0}%</span>
        <span class="vs-hw-pill">In-Bounds: ${report.inBoundsPct}% (Bull's-Eye ${report.perfectPct}%)</span>
        <span class="vs-hw-pill">Breath Support: ${report.breathSupportScore != null ? report.breathSupportScore + "%" : "--"}</span>
      </div>

      <!-- Recorded Take Pitch-Shifted Playback Studio -->
      <div class="vs-replay-studio">
        <strong style="font-size:0.78rem; color:#e2e8f0;">🎧 Review &amp; Pitch-Shift Your Recording:</strong>
        <label style="font-size:0.75rem; color:#94a3b8; display:inline-flex; align-items:center; gap:0.35rem;">
          Voice Shift: <strong data-vs="replayShiftLabel" style="color:#7dd3fc;">${escapeHtml(shiftLabel)}</strong>
          <input type="range" min="-12" max="12" step="1" value="${playbackShift}" data-vs="replayShiftSlider" style="width:115px;" aria-label="Recorded Voice Playback Pitch Shift">
        </label>
        <button type="button" class="vs-btn vs-btn-sm vs-btn-primary" data-vs="replayShiftedVoiceBtn">🎚️ Hear Voice</button>
        <button type="button" class="vs-btn vs-btn-sm" data-vs="replayWithBackingBtn">🎹 Hear Voice + Piano</button>
        <button type="button" class="vs-btn vs-btn-sm vs-btn-download" data-vs="replayDownloadMixBtn" title="Download your singing mixed with piano backing (.wav)">⬇️ Download Mix (.wav)</button>
        <button type="button" class="vs-btn vs-btn-sm vs-btn-download" data-vs="replayDownloadVoiceBtn" title="Download your pitch-shifted or original vocal track (.wav)">⬇️ Download Vocal (.wav)</button>
        <button type="button" class="vs-btn vs-btn-sm" data-vs="replayStopBtn">⏹ Stop</button>
      </div>

      ${momentsHtml}

      <!-- Split Emotional & Technical Coaching -->
      <div class="vs-coaching-split">
        <div>
          <div style="font-size:0.78rem; font-weight:700; color:#f472b6;">❤️ Emotional Storytelling &amp; Expression Coaching:</div>
          <ul class="vs-tips-list">${emoTipsHtml}</ul>
        </div>
        <div>
          <div style="font-size:0.78rem; font-weight:700; color:#7dd3fc;">🎯 Technical Vocal Craft Coaching:</div>
          <ul class="vs-tips-list">${techTipsHtml}</ul>
        </div>
      </div>

      ${phrasesHtml}
    `;
  }

  /**
   * Mounts a complete, isolated Vocal Studio instance inside `containerElement`.
   *
   * @param {HTMLElement} containerElement
   * @param {Object} [options={}]
   * @param {AudioContext} [options.audioContext]
   * @param {Array<Object>} [options.songs] - Optional external `songs.js` catalog
   * @param {Function} [options.onSessionComplete]
   * @param {Function} [options.onPitchFrame]
   */
  function mount(containerElement, options = {}) {
    if (!containerElement) {
      throw new Error("VocalStudio.mount requires a valid containerElement.");
    }

    const settings = loadSettings();
    const songHistory = loadSongHistory();
    const audio = new M.VocalAudio.VocalAudioEngine({ audioContext: options.audioContext });
    const multiTrack = (M.VocalMultiTrack && typeof M.VocalMultiTrack.MultiTrackSession === "function")
      ? new M.VocalMultiTrack.MultiTrackSession({ initDefaultTracks: true })
      : null;
    audio.noiseGateRms = settings.noiseGateRms;
    audio.rawMusicMode = settings.rawMusicMode;
    audio.setMicGain(settings.micGain || 1.6);
    audio.setSynthVolume(settings.synthVolume);
    audio.setBackingVolume(typeof settings.backingVolume === "number" ? settings.backingVolume : 0.65);

    const tracker = new M.PitchEngine.VocalPitchTracker({
      a4Hz: settings.a4Hz,
      rmsGate: settings.noiseGateRms
    });

    const getBounds = () => M.VocalBounds.resolveBoundsConfig(settings.tierId, settings.customBounds);
    const holdLock = new M.VocalBounds.HoldLockTracker(getBounds());
    let songCatalog = M.VocalExercises.mergeVocalSongCatalog(options.songs);

    containerElement.innerHTML = buildMarkup();
    const rootEl = containerElement.querySelector(".vocal-studio-root");
    const q = (sel) => rootEl.querySelector(`[data-vs="${sel}"]`);

    const state = {
      mounted: true,
      mode: "tuner",            // "tuner" | "drills" | "warmups" | "songs" | "wizard"
      rafId: null,
      trace: [],                // [{ timeMs, voiced, rawMidi, centerMidi, zone }]
      lastTelemetry: null,

      // Mode 1: Tuner
      tunerTargetMidi: null,

      // Mode 2: Target Drills
      drillNote: null,
      drillLockedCount: 0,
      drillStreak: 0,
      drillSamples: [],

      // Mode 3: Warmups & Intervals
      warmupActive: false,
      warmupType: "scale",
      warmupPresetId: "five_tone_major",
      intervalId: "P5",
      intervalDir: "ascending",
      warmupPacing: "wait",
      warmupShiftOffset: 0,
      warmupExercise: null,
      warmupStepIdx: 0,
      warmupStartMs: 0,
      warmupLastPlayedIdx: -1,
      warmupSamples: [],

      // Mode 4: Song Sing-Along Studio
      songId: songCatalog[0] ? songCatalog[0].id : "",
      songSpeed: 1,
      songTransposeMode: "auto",   // "auto" | integer semitones
      songTransposeSemitones: 0,
      songDetuneCents: 0,
      songGuideMode: "full",       // "full" | "soft" | "off"
      songBackingEnabled: true,
      songCountInEnabled: true,
      songSectionMode: "full",     // "full" | "bars4" | "bars8" | "custom"
      songStartBar: 1,
      songEndBar: 4,
      songLoopEnabled: false,
      songSearchQuery: "",
      songCategoryFilter: "all",
      songSortMode: "best_match",
      songComfortOnly: false,
      quickRecommendCursor: 0,
      autoVoiceScanActive: false,
      autoVoiceScanEndMs: 0,
      autoVoiceScanSamples: [],
      parsedSong: null,
      songPlaying: false,
      songStartMs: 0,
      songSectionStartBeat: 0,
      songSectionEndBeat: 0,
      songCountInBeats: 0,
      songLastCountClick: -999,
      songCurrentBeat: 0,
      songLastGuideIdx: -1,
      songLastAccompIdx: -1,
      songSamples: [],
      songLastReport: null,
      replayVoiceShift: 0,
      lastExpression: null,

      // Multi-Track Vocal Recorder, Auto-Align & Retime state
      mtOverdubMonitor: true,
      mtOverdubRecording: false,
      mtRecordingTargetId: null,
      mtSyncTarget: "reference",
      mtAlignMode: "elastic",
      mtOpenWarpTrackId: null,
      mtLastRenderedCache: null
    };

    function showAlert(msg) {
      const el = q("alertBanner");
      if (!el) return;
      if (!msg) {
        el.classList.remove("visible");
        el.textContent = "";
      } else {
        el.textContent = msg;
        el.classList.add("visible");
      }
    }

    function updateRangeSummaryUI() {
      const profile = M.VocalTheory.classifyVoiceRange(settings.rangeLowMidi, settings.rangeHighMidi);
      const sweet = M.VocalTheory.computeSweetSpotBounds(settings.rangeLowMidi, settings.rangeHighMidi);
      const pill = q("rangeSummaryPill");
      if (pill) pill.textContent = `Range: ${profile.measuredLowPitch} – ${profile.measuredHighPitch} (${profile.name})`;

      const sweetPill = q("quickSweetSpotPill");
      if (sweetPill) {
        sweetPill.textContent = `Sweet Spot: ${sweet.sweetLowPitch}–${sweet.sweetHighPitch}`;
      }

      const quickSel = q("quickVoiceProfileSelect");
      if (quickSel) {
        const exactPreset = M.VocalTheory.VOICE_TYPES.find(
          vt => vt.lowMidi === settings.rangeLowMidi && vt.highMidi === settings.rangeHighMidi
        );
        if (!quickSel.options.length) {
          quickSel.innerHTML = M.VocalTheory.VOICE_TYPES.map(vt =>
            `<option value="${vt.id}">${vt.icon} ${escapeHtml(vt.name)} (${vt.lowPitch}–${vt.highPitch})</option>`
          ).join("") + `<option value="custom">🎯 Custom Range</option>`;
        }
        const customOpt = quickSel.querySelector('option[value="custom"]');
        if (customOpt) {
          customOpt.textContent = `🎯 Custom (${profile.measuredLowPitch}–${profile.measuredHighPitch})`;
        }
        quickSel.value = exactPreset ? exactPreset.id : "custom";
      }

      const wizLow = q("wizLowStatus");
      if (wizLow) wizLow.textContent = `Low: ${profile.measuredLowPitch}`;
      const wizHigh = q("wizHighStatus");
      if (wizHigh) wizHigh.textContent = `High: ${profile.measuredHighPitch}`;
      const wizTitle = q("wizProfileTitle");
      if (wizTitle) wizTitle.textContent = `${profile.icon} Voice Profile: ${profile.name} (${profile.measuredLowPitch} – ${profile.measuredHighPitch}, ${profile.spanOctaves} octaves)`;
      const wizTip = q("wizProfileTip");
      if (wizTip) wizTip.textContent = profile.tip;
      const wizNoise = q("wizNoiseStatus");
      if (wizNoise) wizNoise.textContent = `Current gate: ${settings.noiseGateRms.toFixed(4)} RMS`;

      const gateMark = q("levelGateMark");
      if (gateMark) {
        const pct = Math.max(4, Math.min(85, Math.round(settings.noiseGateRms * 500)));
        gateMark.style.left = `${pct}%`;
      }

      renderRefKeyboard();
      rebuildActiveWarmup(false);
      rebuildParsedSong();
    }

    function updateTierUI() {
      const bounds = getBounds();
      holdLock.setBounds(bounds);
      rootEl.querySelectorAll(".vs-tier-btn").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.tier === settings.tierId);
      });
      const desc = q("tierDescText");
      if (desc) desc.textContent = `${bounds.badge} — Hold ${bounds.holdMs}ms • ${bounds.description}`;
      const customPanel = q("customBoundsPanel");
      if (customPanel) customPanel.classList.toggle("open", settings.tierId === "custom");

      const passVal = q("customPassVal");
      if (passVal) passVal.textContent = String(settings.customBounds.inBoundsCents);
      const holdVal = q("customHoldVal");
      if (holdVal) holdVal.textContent = String(settings.customBounds.holdMs);
    }

    function renderRefKeyboard() {
      const wrap = q("refKeysContainer");
      if (!wrap) return;
      const lo = Math.max(36, Math.min(settings.rangeLowMidi, settings.rangeHighMidi));
      const hi = Math.min(90, Math.max(settings.rangeLowMidi, settings.rangeHighMidi));
      const sharpPCs = new Set([1, 3, 6, 8, 10]);
      let html = "";
      for (let m = lo; m <= hi; m++) {
        const pitch = M.VocalTheory.midiToPitch(m);
        const isSharp = sharpPCs.has(((m % 12) + 12) % 12);
        const isActive = state.tunerTargetMidi === m;
        html += `<button type="button" class="vs-ref-key-btn${isSharp ? " is-sharp" : ""}" data-ref-midi="${m}" style="${isActive ? "border-color:#34d399; color:#6ee7b7;" : ""}">${escapeHtml(pitch)}</button>`;
      }
      wrap.innerHTML = html;
      wrap.querySelectorAll("[data-ref-midi]").forEach(btn => {
        btn.addEventListener("click", () => {
          const midi = parseInt(btn.dataset.refMidi, 10);
          state.tunerTargetMidi = midi;
          audio.playReferenceNote(midi, 1.0, { a4Hz: settings.a4Hz });
          renderRefKeyboard();
        });
      });
    }

    function pickNextDrillNote(autoPlay = true) {
      const poolSel = q("drillPoolSelect");
      const poolType = poolSel ? poolSel.value : "diatonic";
      state.drillNote = M.VocalExercises.pickTargetDrillNote(settings.rangeLowMidi, settings.rangeHighMidi, {
        poolType,
        excludeMidi: state.drillNote ? state.drillNote.midi : null,
        a4Hz: settings.a4Hz
      });
      holdLock.reset();
      const statusEl = q("drillStatusText");
      if (statusEl) {
        statusEl.textContent = `Target: ${state.drillNote.pitch} (${Math.round(state.drillNote.freq)} Hz) — sing and hold inside the green corridor!`;
      }
      const autoCheck = q("drillAutoPlayCheck");
      if (autoPlay && (!autoCheck || autoCheck.checked)) {
        audio.playReferenceNote(state.drillNote.midi, 0.9, { a4Hz: settings.a4Hz });
      }
    }

    function populateWarmupControls() {
      const presetSel = q("warmupPresetSelect");
      if (presetSel) {
        presetSel.innerHTML = M.VocalExercises.WARMUP_PRESETS.map(p =>
          `<option value="${escapeHtml(p.id)}">${escapeHtml(p.title)}</option>`
        ).join("");
        presetSel.value = state.warmupPresetId;
      }
      const ivSel = q("intervalSelect");
      if (ivSel) {
        ivSel.innerHTML = M.VocalTheory.VOCAL_INTERVALS.map(iv =>
          `<option value="${escapeHtml(iv.id)}">${escapeHtml(iv.name)} (${iv.id}) — ${escapeHtml(iv.cue)}</option>`
        ).join("");
        ivSel.value = state.intervalId;
      }
    }

    function rebuildActiveWarmup(resetActive = true) {
      if (resetActive) {
        state.warmupActive = false;
        state.warmupStepIdx = 0;
        state.warmupLastPlayedIdx = -1;
        state.warmupSamples = [];
      }
      if (state.warmupType === "interval") {
        const drill = M.VocalExercises.buildIntervalDrill(state.intervalId, state.intervalDir, settings.rangeLowMidi, settings.rangeHighMidi);
        state.warmupExercise = {
          title: `${drill.interval.name} (${drill.direction})`,
          vowelCue: `Reference song cue: "${drill.interval.cue}" — Root ${drill.rootPitch} → ${drill.targetPitch}`,
          coaching: "Hear the root clearly, visualize the exact leap, and lock cleanly onto the target.",
          tempo: 78,
          totalBeats: 4.5,
          notes: drill.notes
        };
      } else {
        state.warmupExercise = M.VocalExercises.buildWarmupExercise(
          state.warmupPresetId,
          settings.rangeLowMidi,
          settings.rangeHighMidi,
          state.warmupShiftOffset
        );
      }
      const cueEl = q("warmupCueText");
      if (cueEl && state.warmupExercise) {
        cueEl.textContent = `${state.warmupExercise.vowelCue} — ${state.warmupExercise.coaching}`;
      }
    }

    function populateSongDropdown() {
      const sel = q("songSelect");
      if (sel) {
        sel.innerHTML = songCatalog.map(s =>
          `<option value="${escapeHtml(s.id)}">${escapeHtml(s.title)} (${escapeHtml(s.category || "Vocal")})</option>`
        ).join("");
        sel.value = state.songId;
      }

      const catSel = q("songCategoryFilter");
      if (catSel) {
        const cats = [...new Set(songCatalog.map(s => s.category || "Vocal"))];
        catSel.innerHTML = `<option value="all">All Categories (${songCatalog.length})</option>` +
          cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
        catSel.value = state.songCategoryFilter;
      }
      renderSongBrowserGrid();
    }

    function renderSongBrowserGrid() {
      const grid = q("songBrowserGrid");
      const countPill = q("songCountPill");
      if (!grid) return;
      const filtered = M.VocalExercises.filterVocalSongs(songCatalog, {
        query: state.songSearchQuery,
        category: state.songCategoryFilter,
        rangeLowMidi: settings.rangeLowMidi,
        rangeHighMidi: settings.rangeHighMidi,
        comfortOnly: state.songComfortOnly,
        sortMode: state.songSortMode || "best_match"
      });
      if (countPill) countPill.textContent = `${filtered.length} song${filtered.length === 1 ? "" : "s"}`;

      if (!filtered.length) {
        grid.innerHTML = `<div style="grid-column:1/-1; padding:0.9rem; text-align:center; color:var(--vs-muted); font-size:0.8rem;">No songs match your filter — try clearing the search or unchecking "Fits Range (0 st)".</div>`;
        return;
      }

      grid.innerHTML = filtered.map(song => {
        const isSelected = song.id === state.songId;
        const hist = songHistory[song.id];
        const match = song._voiceMatch || (typeof M.VocalExercises.scoreSongForVoice === "function"
          ? M.VocalExercises.scoreSongForVoice(song, { rangeLowMidi: settings.rangeLowMidi, rangeHighMidi: settings.rangeHighMidi })
          : null);
        const previewLyrics = (typeof song.lyrics === "string" && song.lyrics.trim())
          ? song.lyrics.replace(/\|/g, " / ").replace(/_/g, "").replace(/\s+/g, " ").trim().slice(0, 56)
          : (song.tip || "").slice(0, 56);
        const bestBadge = hist
          ? `<span class="vs-song-best-badge">${escapeHtml(hist.grade || "B")} ${hist.bestOverall}% · ❤️${hist.bestEmotion}%</span>`
          : (match ? `<span class="vs-song-match-badge vs-match-${match.matchTier}">${match.matchScore}% Match</span>` : "");
        const autoTuneTag = match
          ? `<span class="vs-song-autotune-pill" title="${escapeHtml(match.reason)}">${escapeHtml(match.reason)}</span>`
          : "";
        return `
          <button type="button" class="vs-song-card${isSelected ? " active" : ""}" data-pick-song="${escapeHtml(song.id)}">
            <div class="vs-song-card-top">
              <span class="vs-song-card-title">${escapeHtml(song.title)}</span>
              ${bestBadge}
            </div>
            <div class="vs-song-card-meta">
              <span>${escapeHtml(song.category || "Vocal")}</span>
              <span>• ${song.tempo || 96} BPM</span>
              <span>• ${escapeHtml(song.timeSig || "4/4")}</span>
            </div>
            ${autoTuneTag}
            <div class="vs-song-card-lyrics">${escapeHtml(previewLyrics || "Melody ready to sing")}</div>
          </button>
        `;
      }).join("");

      grid.querySelectorAll("[data-pick-song]").forEach(card => {
        card.addEventListener("click", () => {
          selectSongById(card.dataset.pickSong, { openSongsTab: false });
        });
      });
    }

    function applyVoiceProfileById(profileId, opts = {}) {
      const vt = M.VocalTheory.VOICE_TYPES.find(v => v.id === profileId);
      if (!vt) return null;
      settings.rangeLowMidi = vt.lowMidi;
      settings.rangeHighMidi = vt.highMidi;
      saveSettings(settings);
      state.songTransposeMode = "auto";
      state.quickRecommendCursor = 0;
      updateRangeSummaryUI();
      renderSongBrowserGrid();
      if (opts.autoPickTopSong) {
        pickBestTuneForVoice({ notify: false });
      } else {
        rebuildParsedSong();
      }
      return vt;
    }

    function pickBestTuneForVoice(opts = {}) {
      const ranked = M.VocalExercises.rankSongsForVoice(songCatalog, {
        rangeLowMidi: settings.rangeLowMidi,
        rangeHighMidi: settings.rangeHighMidi,
        sortMode: state.songSortMode === "deep_voice" ? "deep_voice" : "best_match"
      }).filter(r => !r.isScaleDrill);
      if (!ranked.length) return null;

      const topPool = ranked.slice(0, Math.min(18, ranked.length));
      // Pick next unseen top match so repeated clicks cycle cleanly through the best songs for their voice
      let picked = topPool[state.quickRecommendCursor % topPool.length];
      if (picked && picked.song.id === state.songId && topPool.length > 1) {
        state.quickRecommendCursor = (state.quickRecommendCursor + 1) % topPool.length;
        picked = topPool[state.quickRecommendCursor];
      }
      state.quickRecommendCursor = (state.quickRecommendCursor + 1) % topPool.length;

      state.songTransposeMode = "auto";
      selectSongById(picked.song.id, { openSongsTab: Boolean(opts.openSongsTab), keepManualShift: false });
      if (opts.notify !== false) {
        const shiftText = picked.recommendedShift === 0
          ? "Original Key"
          : `Auto-shifted ${picked.recommendedShift > 0 ? "+" : ""}${picked.recommendedShift} st`;
        showAlert(`🎯 Picked "${picked.song.title}" (${picked.matchScore}% match • ${shiftText} → ${picked.shiftedMinPitch}–${picked.shiftedMaxPitch})!`);
      }
      return picked;
    }

    function selectSongById(songId, opts = {}) {
      const found = songCatalog.find(s => s.id === songId);
      if (!found) return false;
      state.songId = found.id;
      state.songPlaying = false;
      if (!opts.keepManualShift) {
        state.songTransposeMode = "auto";
      }
      audio.stopAllSynthVoices();
      const sel = q("songSelect");
      if (sel) sel.value = found.id;
      if (opts.openSongsTab) {
        const tab = rootEl.querySelector('.vs-mode-tab[data-mode="songs"]');
        if (tab) tab.click();
      }
      rebuildParsedSong();
      renderSongBrowserGrid();
      return true;
    }

    function updatePitchShiftDeckUI() {
      const ps = state.parsedSong;
      if (!ps) return;
      const slider = q("songPitchShiftSlider");
      if (slider) slider.value = String(Math.max(-24, Math.min(12, ps.transposeShift)));

      const readout = q("shiftReadoutPill");
      if (readout) {
        const sign = ps.transposeShift > 0 ? "+" : "";
        const prefix = state.songTransposeMode === "auto" ? "Auto: " : "Manual: ";
        readout.textContent = `${prefix}${sign}${ps.transposeShift} st`;
      }

      const detuneLbl = q("songDetuneVal");
      if (detuneLbl) detuneLbl.textContent = `${state.songDetuneCents > 0 ? "+" : ""}${state.songDetuneCents}¢`;

      const fitBadge = q("songRangeFitBadge");
      if (fitBadge) {
        const origSpan = `${M.VocalTheory.midiToPitch(ps.originalMinMidi)}–${M.VocalTheory.midiToPitch(ps.originalMaxMidi)}`;
        const shiftedSpan = `${M.VocalTheory.midiToPitch(ps.minMidi)}–${M.VocalTheory.midiToPitch(ps.maxMidi)}`;
        const icon = ps.rangeFit.status === "comfortable" ? "✅" : (ps.rangeFit.status === "stretch" ? "⚠️" : "🔴");
        fitBadge.textContent = `${icon} ${origSpan} → ${shiftedSpan} (${ps.rangeFit.label})`;
        fitBadge.className = `vs-range-fit-badge vs-fit-${ps.rangeFit.status}`;
      }
    }

    function updateKaraokeBanner(currentBeat = null, activeNote = null) {
      const ps = state.parsedSong;
      const badge = q("karaokeSongBadge");
      const curLineEl = q("karaokeCurrentLine");
      const nextLineEl = q("karaokeNextLine");
      const barPill = q("livePhrasePill");
      if (!ps) return;

      if (badge) {
        const shiftStr = ps.transposeShift === 0 ? "Orig Key" : `${ps.transposeShift > 0 ? "+" : ""}${ps.transposeShift} st`;
        badge.textContent = `🎼 ${ps.title} • ${Math.round(ps.tempo * state.songSpeed)} BPM • ${shiftStr}`;
      }

      if (currentBeat === null || !state.songPlaying) {
        const firstPhrase = ps.phrases && ps.phrases[0] ? ps.phrases[0].lyricLine : (ps.lyricPreview || "Ready to sing!");
        const secondPhrase = ps.phrases && ps.phrases[1] ? ps.phrases[1].lyricLine : "";
        if (curLineEl) curLineEl.textContent = firstPhrase;
        if (nextLineEl) nextLineEl.textContent = secondPhrase ? `Next: ${secondPhrase}` : "";
        if (barPill) barPill.textContent = `${ps.totalMeasures || 1} Bars`;
        return;
      }

      if (currentBeat < state.songSectionStartBeat) {
        const beatsLeft = Math.ceil(state.songSectionStartBeat - currentBeat);
        if (curLineEl) curLineEl.innerHTML = `<span class="vs-karaoke-active">Get ready… ${beatsLeft}</span>`;
        if (nextLineEl) nextLineEl.textContent = ps.phrases && ps.phrases[0] ? `Coming up: ${ps.phrases[0].lyricLine}` : "";
        if (barPill) barPill.textContent = `Count-In`;
        return;
      }

      const activePhraseIdx = ps.phrases.findIndex(ph => currentBeat >= ph.startBeat - 0.15 && currentBeat <= ph.endBeat + 0.15);
      const phrase = activePhraseIdx >= 0 ? ps.phrases[activePhraseIdx] : (ps.phrases[0] || null);
      const nextPhrase = activePhraseIdx >= 0 && ps.phrases[activePhraseIdx + 1] ? ps.phrases[activePhraseIdx + 1] : null;

      if (barPill) {
        barPill.textContent = activeNote ? `Bar ${activeNote.measure} / ${ps.totalMeasures}` : (phrase ? `Bars ${phrase.measureStart}–${phrase.measureEnd}` : "Singing");
      }

      if (curLineEl && phrase) {
        // Highlight active lyric word inside the phrase!
        const phraseNotes = phrase.noteIndices.map(idx => ps.notes[idx]).filter(Boolean);
        const tokensHtml = phraseNotes.map(n => {
          const text = n.lyric || n.pitch;
          const isCur = activeNote && activeNote.index === n.index;
          const isPast = currentBeat >= n.endBeat;
          const cls = isCur ? "vs-karaoke-active" : (isPast ? "vs-karaoke-past" : "");
          return `<span class="${cls}">${escapeHtml(text)}</span>`;
        }).join(" ");
        curLineEl.innerHTML = tokensHtml || escapeHtml(phrase.lyricLine);
      }
      if (nextLineEl) {
        nextLineEl.textContent = nextPhrase ? `Next: ${nextPhrase.lyricLine}` : "Final phrase — hold with feeling!";
      }
    }

    function getActiveSongSection() {
      const ps = state.parsedSong;
      if (!ps) return { startBeat: 0, endBeat: 0, measureStart: 1, measureEnd: 1 };
      if (state.songSectionMode === "bars4") return M.VocalExercises.getSongSectionBounds(ps, 1, 4);
      if (state.songSectionMode === "bars8") return M.VocalExercises.getSongSectionBounds(ps, 1, 8);
      if (state.songSectionMode === "custom") return M.VocalExercises.getSongSectionBounds(ps, state.songStartBar, state.songEndBar);
      return { startBeat: 0, endBeat: ps.totalBeats, measureStart: 1, measureEnd: ps.totalMeasures || 1 };
    }

    function rebuildParsedSong() {
      const song = songCatalog.find(s => s.id === state.songId) || songCatalog[0];
      if (!song) return;
      const transposeVal = state.songTransposeMode === "auto" ? null : state.songTransposeSemitones;
      state.parsedSong = M.VocalExercises.parseVocalSong(song, {
        rangeLowMidi: settings.rangeLowMidi,
        rangeHighMidi: settings.rangeHighMidi,
        transposeSemitones: transposeVal,
        detuneCents: state.songDetuneCents
      });
      if (state.songTransposeMode === "auto") {
        state.songTransposeSemitones = state.parsedSong.transposeShift;
      }

      const startIn = q("songStartBarInput");
      const endIn = q("songEndBarInput");
      const maxBar = Math.max(1, state.parsedSong.totalMeasures || 1);
      if (startIn) startIn.max = String(maxBar);
      if (endIn) {
        endIn.max = String(maxBar);
        if (state.songEndBar > maxBar) {
          state.songEndBar = maxBar;
          endIn.value = String(maxBar);
        }
      }

      const metaEl = q("songMetaText");
      if (metaEl && state.parsedSong) {
        const shiftLabel = state.parsedSong.transposeShift === 0
          ? "Original Key"
          : `Shifted ${state.parsedSong.transposeShift > 0 ? "+" : ""}${state.parsedSong.transposeShift} st`;
        const detuneLabel = state.songDetuneCents ? ` (${state.songDetuneCents > 0 ? "+" : ""}${state.songDetuneCents}¢)` : "";
        const chordInfo = state.parsedSong.accompaniment.length ? `${state.parsedSong.accompaniment.length} piano chords` : "melody guide";
        metaEl.textContent = `${state.parsedSong.title} • ${state.parsedSong.notes.length} vocal notes • ${chordInfo} • ${Math.round(state.parsedSong.tempo * state.songSpeed)} BPM • ${shiftLabel}${detuneLabel}${state.parsedSong.tip ? ` — ${state.parsedSong.tip}` : ""}`;
      }
      updatePitchShiftDeckUI();
      updateKaraokeBanner(null, null);
      if (typeof renderMultiTrackRack === "function") renderMultiTrackRack();
    }

    function populateWizardPresets() {
      const wrap = q("wizPresetBtns");
      if (!wrap) return;
      wrap.innerHTML = M.VocalTheory.VOICE_TYPES.map(vt =>
        `<button type="button" class="vs-tier-btn" data-voice-preset="${vt.id}">${vt.icon} ${escapeHtml(vt.name)}</button>`
      ).join("");
      wrap.querySelectorAll("[data-voice-preset]").forEach(btn => {
        btn.addEventListener("click", () => {
          const vt = M.VocalTheory.VOICE_TYPES.find(v => v.id === btn.dataset.voicePreset);
          if (!vt) return;
          settings.rangeLowMidi = vt.lowMidi;
          settings.rangeHighMidi = vt.highMidi;
          saveSettings(settings);
          updateRangeSummaryUI();
        });
      });
    }

    function formatOutputDeviceIcon(label = "") {
      const l = String(label || "").toLowerCase();
      if (/cable|virtual|voicemeeter|vb-audio|blackhole|obs/i.test(l)) return "🔀";
      if (/focusrite|scarlett|motu|steinberg|behringer|rode|yamaha|apollo|interface|dac|usb audio/i.test(l)) return "🎛️";
      if (/headphone|headset|earphone|airpod|buds|iem/i.test(l)) return "🎧";
      if (/hdmi|displayport|monitor|tv/i.test(l)) return "🖥️";
      return "🔊";
    }

    function syncVocalChannelDropdown(maxHwCh = 2, info = null) {
      const chSel = q("audioChannelSelect");
      const multiGroup = q("audioChannelMultiGroup");
      const badge = q("hwChannelBadge");
      const hwCount = Math.max(2, Math.min(32, parseInt(maxHwCh, 10) || audio.hardwareChannelCount || 2));

      if (multiGroup && chSel) {
        multiGroup.label = hwCount > 2
          ? `─── Multi-Channel Interface (${hwCount} HW Ch Active) ───`
          : `─── Multi-Channel Interface (${hwCount} HW Ch Detected) ───`;
        multiGroup.querySelectorAll('option[data-dynamic-ch="1"]').forEach(el => el.remove());
        if (hwCount > 8 && M.VocalAudio && typeof M.VocalAudio.getVocalChannelOptions === "function") {
          const existing = new Set(Array.from(chSel.options).map(o => o.value));
          const allOpt = multiGroup.querySelector('option[value="all_multi"]');
          M.VocalAudio.getVocalChannelOptions(hwCount).forEach(optDef => {
            if (!existing.has(optDef.id)) {
              const o = document.createElement("option");
              o.value = optDef.id;
              o.dataset.dynamicCh = "1";
              o.textContent = optDef.label;
              if (allOpt) multiGroup.insertBefore(o, allOpt);
              else multiGroup.appendChild(o);
            }
          });
        }
        const activeMode = audio.selectedChannelMode || settings.outputChannelMode || "stereo";
        if (Array.from(chSel.options).some(o => o.value === activeMode)) {
          chSel.value = activeMode;
        }
      }

      if (badge) {
        const res = info || audio.setOutputChannelMode(audio.selectedChannelMode || settings.outputChannelMode || "stereo");
        badge.textContent = res.channelSummary || `${hwCount} HW Ch • Stereo`;
        badge.classList.toggle("is-folded", Boolean(res.exceedsHardware));
        badge.title = res.exceedsHardware
          ? `Requested ${res.label}, but browser detects ${hwCount} HW Ch (mirrored onto Ch 1..${hwCount}). Select a multi-channel output device for discrete routing.`
          : `Active Vocal Studio Route: ${res.label} (${hwCount} HW Ch max)`;
      }
    }

    async function refreshDevices(unlock = false) {
      const result = unlock ? await audio.unlockAndEnumerateDevices() : await audio.enumerateDevices();
      const { inputs, outputs, restricted } = result;
      if (unlock && restricted) {
        showAlert("Audio output listing is restricted on file:// — open via http://localhost (e.g. npx serve .) to unlock VoiceMeeter, VB-Cable & Audio Interface outputs.");
      }
      const inSel = q("micInputSelect");
      if (inSel) {
        const prev = audio.selectedInputId || inSel.value;
        inSel.innerHTML = `<option value="">Default Microphone</option>` +
          inputs.map(d => `<option value="${escapeHtml(d.deviceId)}">${escapeHtml(d.label)}</option>`).join("");
        if (prev && inputs.some(d => d.deviceId === prev)) inSel.value = prev;
      }
      const outSel = q("audioOutputSelect");
      if (outSel) {
        const prev = audio.selectedOutputId || settings.outputDeviceId || outSel.value;
        outSel.innerHTML = `<option value="">💻 Default Output</option>` +
          outputs.map(d => {
            const icon = formatOutputDeviceIcon(d.label);
            return `<option value="${escapeHtml(d.deviceId)}">${icon} ${escapeHtml(d.label)}</option>`;
          }).join("");
        if (prev && outputs.some(d => d.deviceId === prev)) {
          outSel.value = prev;
          audio.selectedOutputId = prev;
        }
      }
      syncVocalChannelDropdown(audio.hardwareChannelCount);
    }

    async function toggleMic() {
      const btn = q("micToggleBtn");
      if (audio.isMicActive) {
        audio.stopMicrophone();
        tracker.reset();
        if (btn) {
          btn.textContent = "🎙️ Start Microphone";
          btn.classList.remove("vs-btn-live");
          btn.classList.add("vs-btn-primary");
        }
        showAlert("");
        return;
      }
      try {
        showAlert("");
        const inSel = q("micInputSelect");
        const rawCheck = q("rawModeCheck");
        await audio.startMicrophone({
          deviceId: inSel ? inSel.value : "",
          rawMusicMode: rawCheck ? rawCheck.checked : true
        });
        await refreshDevices();
        if (btn) {
          btn.textContent = "🔴 Stop Microphone";
          btn.classList.remove("vs-btn-primary");
          btn.classList.add("vs-btn-live");
        }
      } catch (err) {
        showAlert(`Microphone error: ${err && err.message ? err.message : "Permission denied or no microphone detected."}`);
      }
    }

    function finishWarmupSession() {
      state.warmupActive = false;
      audio.stopVoiceRecording();
      const report = M.VocalBounds.summarizeVocalSession(state.warmupSamples, getBounds());
      const box = q("warmupReportBox");
      if (box) {
        box.style.display = "block";
        box.innerHTML = renderReportHtml(report, `${state.warmupExercise ? state.warmupExercise.title : "Warmup"} Report`);
      }
      if (typeof options.onSessionComplete === "function") options.onSessionComplete(report);
    }

    function bindSongReportActions(box, report) {
      if (!box) return;
      if (report && report.hasEnoughData) {
        M.VocalVisualizer.renderExpressionRadar(box.querySelector('[data-vs="songRadarCanvas"]'), report.pillars);
        M.VocalVisualizer.renderEmotionalArc(box.querySelector('[data-vs="songArcCanvas"]'), report.timeline, report.bestMoment);
      }

      const replaySlider = box.querySelector('[data-vs="replayShiftSlider"]');
      const replayLbl = box.querySelector('[data-vs="replayShiftLabel"]');
      if (replaySlider) {
        replaySlider.addEventListener("input", (e) => {
          state.replayVoiceShift = parseInt(e.target.value, 10) || 0;
          if (replayLbl) {
            replayLbl.textContent = state.replayVoiceShift === 0
              ? "Original (0 st)"
              : `${state.replayVoiceShift > 0 ? "+" : ""}${state.replayVoiceShift} st`;
          }
        });
      }

      box.querySelector('[data-vs="replayShiftedVoiceBtn"]')?.addEventListener("click", () => {
        if (!audio.hasVoiceRecording()) {
          showAlert("Sing a take with your microphone active first so we can replay & pitch-shift your voice.");
          return;
        }
        showAlert("");
        audio.playLastVoiceRecording({ semitones: state.replayVoiceShift });
      });

      box.querySelector('[data-vs="replayWithBackingBtn"]')?.addEventListener("click", () => {
        if (!audio.hasVoiceRecording()) {
          showAlert("Sing a take with your microphone active first to hear your voice with the piano accompaniment.");
          return;
        }
        showAlert("");
        audio.playLastVoiceWithBacking(state.parsedSong, {
          semitones: state.replayVoiceShift,
          bpm: Math.max(40, (state.parsedSong ? state.parsedSong.tempo : 96) * state.songSpeed),
          startBeat: state.songSectionStartBeat,
          endBeat: state.songSectionEndBeat,
          a4Hz: settings.a4Hz,
          detuneCents: state.songDetuneCents
        });
      });

      box.querySelector('[data-vs="replayStopBtn"]')?.addEventListener("click", () => {
        audio.stopVoicePlayback();
        audio.stopAllSynthVoices();
      });

      box.querySelector('[data-vs="replayDownloadVoiceBtn"]')?.addEventListener("click", async () => {
        await triggerSongRecordingDownload("voice");
      });

      box.querySelector('[data-vs="replayDownloadMixBtn"]')?.addEventListener("click", async () => {
        await triggerSongRecordingDownload("mix");
      });

      // Phrase-level 1-click A-B Drill loop buttons
      box.querySelectorAll("[data-drill-phrase]").forEach(btn => {
        btn.addEventListener("click", () => {
          const [sBar, eBar] = String(btn.dataset.drillPhrase || "1-4").split("-").map(x => parseInt(x, 10));
          if (!sBar || !eBar) return;
          state.songSectionMode = "custom";
          state.songStartBar = sBar;
          state.songEndBar = eBar;
          state.songLoopEnabled = true;
          if (q("songSectionSelect")) q("songSectionSelect").value = "custom";
          if (q("songAbWrap")) q("songAbWrap").style.display = "inline-flex";
          if (q("songStartBarInput")) q("songStartBarInput").value = String(sBar);
          if (q("songEndBarInput")) q("songEndBarInput").value = String(eBar);
          if (q("songLoopCheck")) q("songLoopCheck").checked = true;
          showAlert(`Looping Bars ${sBar}–${eBar}! Click ▶ Sing Along to practice this phrase.`);
        });
      });
    }

    function finishSongSession() {
      state.songPlaying = false;
      audio.stopMultiTrackPlayback();
      audio.stopAllSynthVoices();
      captureRecordingIntoArmedTrack();
      const report = (M.VocalExpression && typeof M.VocalExpression.analyzePerformanceExpression === "function")
        ? M.VocalExpression.analyzePerformanceExpression(state.songSamples, state.parsedSong, getBounds())
        : M.VocalBounds.summarizeVocalSession(state.songSamples, getBounds());
      state.songLastReport = report;

      // Save personal bests to localStorage if meaningful singing was captured
      if (state.parsedSong && report && report.hasEnoughData) {
        const prev = songHistory[state.parsedSong.id] || { bestOverall: 0, bestEmotion: 0, takes: 0 };
        songHistory[state.parsedSong.id] = {
          bestOverall: Math.max(prev.bestOverall || 0, report.performanceScore || 0),
          bestEmotion: Math.max(prev.bestEmotion || 0, report.emotionScore || 0),
          grade: (report.performanceScore || 0) >= (prev.bestOverall || 0) ? (report.performanceGrade || "B") : (prev.grade || "B"),
          archetype: report.archetype ? report.archetype.title : "",
          takes: (prev.takes || 0) + 1
        };
        saveSongHistory(songHistory);
        renderSongBrowserGrid();
      }

      const box = q("songReportBox");
      if (box) {
        box.style.display = "block";
        box.innerHTML = renderDeepSongReportHtml(report, state.parsedSong ? state.parsedSong.title : "Song", state.replayVoiceShift);
        bindSongReportActions(box, report);
      }
      updateKaraokeBanner(null, null);
      if (typeof options.onSessionComplete === "function") options.onSessionComplete(report);
    }

    // ------------------------------------------------------------------------
    // MAIN 60 FPS ANALYSIS & RENDER LOOP
    // ------------------------------------------------------------------------
    function tickFrame(nowMs) {
      if (!state.mounted) return;
      const bounds = getBounds();

      // 1. Read microphone (filtered pitch + raw full-spectrum tone) & run YIN + Expression DSP
      let telemetry = null;
      let exprFrame = null;
      if (audio.isMicActive) {
        const read = typeof audio.readExpressionMicBuffers === "function"
          ? audio.readExpressionMicBuffers()
          : audio.readMicBuffer();
        if (read) {
          const pitchBuf = read.filteredBuffer || read.buffer;
          const rawBuf = read.rawBuffer || pitchBuf;
          telemetry = tracker.processFrame(pitchBuf, read.sampleRate, nowMs);
          if (M.VocalExpression && typeof M.VocalExpression.extractAcousticExpressionFrame === "function") {
            exprFrame = M.VocalExpression.extractAcousticExpressionFrame(rawBuf, read.sampleRate, telemetry);
          }
        }
      }
      state.lastTelemetry = telemetry;
      state.lastExpression = exprFrame;

      // Live 4-second Auto-Detect My Voice sampling
      if (state.autoVoiceScanActive) {
        if (telemetry && telemetry.voiced && typeof telemetry.centerMidi === "number" && isFinite(telemetry.centerMidi)) {
          state.autoVoiceScanSamples.push(telemetry.centerMidi);
        }
        const scanBtn = q("quickAutoVoiceBtn");
        const remainingSec = Math.max(0, Math.ceil((state.autoVoiceScanEndMs - nowMs) / 1000));
        if (nowMs < state.autoVoiceScanEndMs) {
          if (scanBtn) scanBtn.textContent = `🎤 Listening… ${remainingSec}s`;
        } else {
          state.autoVoiceScanActive = false;
          if (scanBtn) scanBtn.textContent = "✨ Auto-Detect My Voice (4s)";
          const est = M.VocalTheory.estimateVoiceRangeFromSamples(state.autoVoiceScanSamples);
          if (est && est.ok) {
            settings.rangeLowMidi = est.rangeLowMidi;
            settings.rangeHighMidi = est.rangeHighMidi;
            saveSettings(settings);
            state.songTransposeMode = "auto";
            updateRangeSummaryUI();
            rebuildParsedSong();
            renderSongBrowserGrid();
            showAlert(`✨ ${est.summary} — songs auto-tuned & ranked for your voice!`);
          } else {
            showAlert((est && est.reason) || "Could not hear steady singing. Try humming a comfortable note closer to your mic!");
          }
        }
      }

      // Update live Dynamics & Tone pills in Song Sing-Along
      const dynPill = q("liveDynPill");
      if (dynPill) {
        dynPill.textContent = (telemetry && telemetry.voiced && exprFrame)
          ? `Dyn: ${exprFrame.db} dB`
          : "Dyn: -- dB";
      }
      const tonePill = q("liveTonePill");
      if (tonePill) {
        tonePill.textContent = (telemetry && telemetry.voiced && exprFrame)
          ? `Tone: ${exprFrame.toneLabel}`
          : "Tone: --";
      }

      // Update live input level meter
      const levelFill = q("levelFill");
      if (levelFill) {
        const rmsPct = telemetry ? Math.min(100, Math.round(telemetry.rms * 500)) : 0;
        levelFill.style.width = `${rmsPct}%`;
      }

      // 2. Determine active target note & melody blocks based on mode
      let targetMidi = null;
      let activeSongBlock = null;
      let melodyBlocks = null;
      let currentBeat = 0;
      let ribbonBpm = 96;
      let countInLabel = "";

      if (state.mode === "tuner") {
        targetMidi = state.tunerTargetMidi;
      } else if (state.mode === "drills") {
        if (!state.drillNote) pickNextDrillNote(false);
        targetMidi = state.drillNote ? state.drillNote.midi : null;
      } else if (state.mode === "warmups" && state.warmupActive && state.warmupExercise) {
        const notes = state.warmupExercise.notes;
        ribbonBpm = state.warmupExercise.tempo || 88;
        if (state.warmupPacing === "flow") {
          melodyBlocks = notes;
          currentBeat = ((nowMs - state.warmupStartMs) / 1000) * (ribbonBpm / 60);
          const activeBlock = notes.find(n => currentBeat >= n.onsetBeat && currentBeat < n.endBeat);
          if (activeBlock) {
            targetMidi = activeBlock.midi;
            if (activeBlock.index !== state.warmupLastPlayedIdx) {
              state.warmupLastPlayedIdx = activeBlock.index;
              const guideCheck = q("warmupGuideCheck");
              if (!guideCheck || guideCheck.checked) {
                audio.playReferenceNote(activeBlock.midi, (activeBlock.beats * 60) / ribbonBpm * 0.85, { a4Hz: settings.a4Hz, gain: 0.24 });
              }
            }
          }
          if (currentBeat > state.warmupExercise.totalBeats + 0.5) {
            finishWarmupSession();
          }
        } else {
          // Wait-for-Voice pacing
          const step = notes[state.warmupStepIdx];
          if (step) {
            targetMidi = step.midi;
            if (state.warmupLastPlayedIdx !== state.warmupStepIdx) {
              state.warmupLastPlayedIdx = state.warmupStepIdx;
              const guideCheck = q("warmupGuideCheck");
              if (!guideCheck || guideCheck.checked) {
                audio.playReferenceNote(step.midi, 0.85, { a4Hz: settings.a4Hz, gain: 0.28 });
              }
            }
          }
        }
      } else if (state.mode === "songs" && state.songPlaying && state.parsedSong) {
        melodyBlocks = state.parsedSong.notes;
        ribbonBpm = Math.max(40, state.parsedSong.tempo * state.songSpeed);
        const elapsedBeats = ((nowMs - state.songStartMs) / 1000) * (ribbonBpm / 60);
        currentBeat = state.songSectionStartBeat - state.songCountInBeats + elapsedBeats;
        state.songCurrentBeat = currentBeat;

        // Count-in bar clicks & visual banner before entering section start beat
        if (currentBeat < state.songSectionStartBeat) {
          const beatsToGo = state.songSectionStartBeat - currentBeat;
          const countStep = Math.ceil(beatsToGo);
          countInLabel = `Count-In: ${countStep}`;
          if (countStep !== state.songLastCountClick && countStep >= 1) {
            state.songLastCountClick = countStep;
            audio.playCountInClick(countStep === state.songCountInBeats);
          }
          updateKaraokeBanner(currentBeat, null);
        } else {
          // Start voice recording right when singing begins (so replay aligns cleanly with backing chords!)
          if (audio.isMicActive && !audio.isRecordingVoice && !state.songLoopEnabled) {
            beginArmedTrackRecording({ startOverdubPlayback: true, withPianoBacking: false });
          }

          // Trigger warm piano accompaniment chords (`lh` + `dyads`)
          if (state.songBackingEnabled && Array.isArray(state.parsedSong.accompaniment)) {
            const accomp = state.parsedSong.accompaniment;
            for (let ai = state.songLastAccompIdx + 1; ai < accomp.length; ai++) {
              const ev = accomp[ai];
              if (ev.onsetBeat < state.songSectionStartBeat - 0.01) {
                state.songLastAccompIdx = ai;
                continue;
              }
              if (ev.onsetBeat <= currentBeat + 0.03 && ev.onsetBeat <= state.songSectionEndBeat + 0.05) {
                state.songLastAccompIdx = ai;
                const durSec = Math.max(0.25, (ev.beats * 60) / ribbonBpm * 0.92);
                audio.playAccompanimentChord(ev.midis, durSec, {
                  a4Hz: settings.a4Hz,
                  detuneCents: state.songDetuneCents
                });
              } else {
                break;
              }
            }
          }

          // Trigger optional vocal melody guide (`full`, `soft`, or `off`)
          activeSongBlock = melodyBlocks.find(n => currentBeat >= n.onsetBeat && currentBeat < n.endBeat) || null;
          if (activeSongBlock) {
            targetMidi = activeSongBlock.midi + (state.songDetuneCents / 100);
            if (activeSongBlock.index !== state.songLastGuideIdx) {
              state.songLastGuideIdx = activeSongBlock.index;
              if (state.songGuideMode !== "off") {
                const guideGain = state.songGuideMode === "soft" ? 0.11 : 0.24;
                audio.playReferenceNote(activeSongBlock.midi, (activeSongBlock.beats * 60) / ribbonBpm * 0.88, {
                  a4Hz: settings.a4Hz,
                  detuneCents: state.songDetuneCents,
                  gain: guideGain
                });
              }
            }
          }
          updateKaraokeBanner(currentBeat, activeSongBlock);

          // Check end of section or song
          if (currentBeat > state.songSectionEndBeat + 0.65) {
            if (state.songLoopEnabled) {
              state.songStartMs = nowMs;
              state.songCountInBeats = 0;
              state.songLastGuideIdx = -1;
              state.songLastAccompIdx = -1;
              audio.stopAllSynthVoices();
            } else {
              finishSongSession();
            }
          }
        }
      }

      // 3. Evaluate pitch against target (or nearest note in free tuner)
      let evalRes = null;
      if (telemetry && telemetry.voiced) {
        const evalTarget = targetMidi !== null
          ? targetMidi
          : (telemetry.centerNoteInfo ? telemetry.centerNoteInfo.midi : telemetry.noteInfo.midi);
        evalRes = M.VocalBounds.evaluatePitchFrame(telemetry, evalTarget, bounds, { a4Hz: settings.a4Hz });
      }

      // Record scrolling pitch trace (with RMS for loudness-reactive expressive ribbon)
      state.trace.push({
        timeMs: nowMs,
        voiced: Boolean(telemetry && telemetry.voiced),
        rawMidi: telemetry ? telemetry.rawMidi : null,
        centerMidi: telemetry ? telemetry.centerMidi : null,
        rms: telemetry ? telemetry.rms : 0,
        zone: evalRes ? evalRes.zone : "silent"
      });
      while (state.trace.length > 360 || (state.trace.length > 2 && nowMs - state.trace[0].timeMs > 6000)) {
        state.trace.shift();
      }

      // 4. Mode-specific hold-lock & sample collection
      if (state.mode === "drills" && state.drillNote) {
        const lockState = holdLock.update(evalRes, nowMs);
        M.VocalVisualizer.renderHoldRing(q("drillHoldCanvas"), lockState.progress, lockState.locked);
        if (evalRes && evalRes.voiced) {
          state.drillSamples.push({
            cents: evalRes.cents,
            absCents: evalRes.absCents,
            inBounds: evalRes.inBounds,
            isPerfect: evalRes.isPerfect,
            rms: telemetry.rms,
            isOnset: telemetry.voicedDurationMs < 140,
            stabilityCents: telemetry.stabilityCents,
            vibratoRateHz: telemetry.vibratoRateHz,
            vibratoDepthCents: telemetry.vibratoDepthCents
          });
        }
        if (lockState.justLocked) {
          state.drillLockedCount++;
          state.drillStreak++;
          const statsLine = q("drillStatsLine");
          if (statsLine) {
            statsLine.textContent = `Locked: ${state.drillLockedCount} • Streak: ${state.drillStreak} • Last Lock: ±${lockState.lockResult.meanAbsCents}¢ (${lockState.lockResult.quality === "perfect" ? "Bull's-Eye!" : "In-Bounds"})`;
          }
          setTimeout(() => {
            if (state.mounted && state.mode === "drills") pickNextDrillNote(true);
          }, 550);
        }
      } else if (state.mode === "warmups" && state.warmupActive && state.warmupExercise) {
        if (evalRes && evalRes.voiced && targetMidi !== null) {
          state.warmupSamples.push({
            cents: evalRes.cents,
            absCents: evalRes.absCents,
            inBounds: evalRes.inBounds,
            isPerfect: evalRes.isPerfect,
            rms: telemetry.rms,
            isOnset: telemetry.voicedDurationMs < 140,
            stabilityCents: telemetry.stabilityCents,
            vibratoRateHz: telemetry.vibratoRateHz,
            vibratoDepthCents: telemetry.vibratoDepthCents
          });
        }
        if (state.warmupPacing === "wait") {
          const lockState = holdLock.update(evalRes, nowMs);
          const progEl = q("warmupProgressText");
          const step = state.warmupExercise.notes[state.warmupStepIdx];
          if (progEl && step) {
            progEl.textContent = `Note ${state.warmupStepIdx + 1} / ${state.warmupExercise.notes.length}: ${step.pitch} (${step.lyric || ""}) — Hold lock ${Math.round(lockState.progress * 100)}%`;
          }
          if (lockState.justLocked) {
            state.warmupStepIdx++;
            holdLock.reset();
            if (state.warmupStepIdx >= state.warmupExercise.notes.length) {
              finishWarmupSession();
            }
          }
        }
      } else if (state.mode === "songs" && state.songPlaying && currentBeat >= state.songSectionStartBeat && activeSongBlock) {
        const isVoicedFrame = Boolean(evalRes && evalRes.voiced && telemetry);
        state.songSamples.push({
          timeMs: nowMs,
          beat: currentBeat,
          measure: activeSongBlock.measure,
          targetMidi,
          targetNoteIndex: activeSongBlock.index,
          isClimax: Boolean(activeSongBlock.isClimax),
          voiced: isVoicedFrame,
          cents: isVoicedFrame ? evalRes.cents : null,
          absCents: isVoicedFrame ? evalRes.absCents : null,
          inBounds: isVoicedFrame ? evalRes.inBounds : false,
          isPerfect: isVoicedFrame ? evalRes.isPerfect : false,
          rms: telemetry ? telemetry.rms : 0,
          db: exprFrame ? exprFrame.db : (telemetry ? telemetry.db : -100),
          clarity: telemetry ? telemetry.clarity : 0,
          isOnset: isVoicedFrame ? telemetry.voicedDurationMs < 140 : false,
          stabilityCents: isVoicedFrame ? telemetry.stabilityCents : 0,
          vibratoRateHz: isVoicedFrame ? telemetry.vibratoRateHz : 0,
          vibratoDepthCents: isVoicedFrame ? telemetry.vibratoDepthCents : 0,
          warmthRatio: exprFrame ? exprFrame.warmthRatio : 0.5,
          presenceRatio: exprFrame ? exprFrame.presenceRatio : 0.15,
          breathiness: exprFrame ? exprFrame.breathiness : 0.15,
          toneLabel: exprFrame ? exprFrame.toneLabel : "Balanced"
        });
      }

      // 5. Update Telemetry DOM + Canvas Visualizers
      const detNoteEl = q("detectedNote");
      const detFreqEl = q("detectedFreq");
      const centsEl = q("centsBadge");
      const cueEl = q("coachCue");
      const targetEl = q("targetReadout");
      const stabEl = q("stabilityReadout");
      const vibEl = q("vibratoReadout");
      const clarEl = q("clarityReadout");

      if (targetEl) {
        targetEl.textContent = targetMidi !== null ? M.VocalTheory.midiToPitch(targetMidi) : "Free";
      }

      if (telemetry && telemetry.voiced && telemetry.noteInfo) {
        const disp = bounds.useVibratoCenter && telemetry.centerNoteInfo ? telemetry.centerNoteInfo : telemetry.noteInfo;
        const col = M.VocalVisualizer.zoneColor(evalRes ? evalRes.zone : "in_bounds");
        if (detNoteEl) {
          detNoteEl.textContent = disp.pitch;
          detNoteEl.style.color = col;
        }
        if (detFreqEl) detFreqEl.textContent = `${telemetry.centerFreq.toFixed(1)} Hz (raw ${telemetry.rawFreq.toFixed(1)} Hz)`;
        if (centsEl && evalRes) {
          const sign = evalRes.cents > 0 ? "+" : "";
          centsEl.textContent = `${sign}${evalRes.cents.toFixed(1)}¢`;
          centsEl.style.color = col;
        }
        if (cueEl && evalRes) cueEl.textContent = evalRes.coachingCue;
        if (stabEl) stabEl.textContent = telemetry.stabilityCents ? `±${telemetry.stabilityCents}¢` : "Steady";
        if (vibEl) {
          vibEl.textContent = telemetry.hasVibrato
            ? `${telemetry.vibratoRateHz} Hz • ±${telemetry.vibratoDepthCents}¢`
            : "Straight";
        }
        if (clarEl) clarEl.textContent = `${Math.round(telemetry.clarity * 100)}%`;
      } else {
        if (detNoteEl) {
          detNoteEl.textContent = "--";
          detNoteEl.style.color = "#f8fafc";
        }
        if (detFreqEl) detFreqEl.textContent = audio.isMicActive ? "Listening — sing clearly…" : "Mic idle — click Start Microphone";
        if (centsEl) {
          centsEl.textContent = "-- ¢";
          centsEl.style.color = "#94a3b8";
        }
        if (clarEl) clarEl.textContent = "0%";
      }

      // Compute dynamic Y-axis viewport for pitch ribbon
      let viewMin = settings.rangeLowMidi - 2;
      let viewMax = settings.rangeHighMidi + 2;
      if (state.mode === "songs" && state.parsedSong) {
        viewMin = Math.min(viewMin, state.parsedSong.minMidi - 3);
        viewMax = Math.max(viewMax, state.parsedSong.maxMidi + 3);
      } else if (targetMidi !== null && !melodyBlocks) {
        viewMin = Math.min(viewMin, targetMidi - 6);
        viewMax = Math.max(viewMax, targetMidi + 6);
      }

      M.VocalVisualizer.renderPitchRibbon(q("ribbonCanvas"), {
        nowMs,
        trace: state.trace,
        targetMidi,
        bounds,
        melodyBlocks,
        currentBeat,
        bpm: ribbonBpm,
        countInLabel,
        viewMinMidi: viewMin,
        viewMaxMidi: viewMax
      });

      M.VocalVisualizer.renderCentsGauge(q("gaugeCanvas"), {
        voiced: Boolean(telemetry && telemetry.voiced),
        cents: evalRes ? evalRes.cents : 0,
        zone: evalRes ? evalRes.zone : "silent",
        bounds
      });

      if (typeof options.onPitchFrame === "function" && telemetry) {
        options.onPitchFrame({ telemetry, evalRes, targetMidi });
      }

      if (typeof requestAnimationFrame === "function") {
        state.rafId = requestAnimationFrame(tickFrame);
      }
    }

    // ------------------------------------------------------------------------
    // EVENT BINDINGS
    // ------------------------------------------------------------------------
    q("micToggleBtn")?.addEventListener("click", toggleMic);
    q("refreshDevicesBtn")?.addEventListener("click", () => refreshDevices(true));

    q("micInputSelect")?.addEventListener("change", async (e) => {
      audio.selectedInputId = e.target.value;
      if (audio.isMicActive) {
        await audio.startMicrophone({ deviceId: audio.selectedInputId, rawMusicMode: settings.rawMusicMode }).catch(() => {});
      }
    });

    q("rawModeCheck")?.addEventListener("change", async (e) => {
      settings.rawMusicMode = Boolean(e.target.checked);
      saveSettings(settings);
      if (audio.isMicActive) {
        await audio.startMicrophone({ deviceId: audio.selectedInputId, rawMusicMode: settings.rawMusicMode }).catch(() => {});
      }
    });

    q("micGainSlider")?.addEventListener("input", (e) => {
      const gain = Number(e.target.value) / 10;
      settings.micGain = gain;
      audio.setMicGain(gain);
      const lbl = q("micGainLabel");
      if (lbl) lbl.textContent = `${gain.toFixed(1)}x`;
      saveSettings(settings);
    });

    q("noiseGateSlider")?.addEventListener("input", (e) => {
      const gate = Number(e.target.value) / 1000;
      settings.noiseGateRms = gate;
      audio.noiseGateRms = gate;
      tracker.setOptions({ rmsGate: gate });
      saveSettings(settings);
      updateRangeSummaryUI();
    });

    q("audioOutputSelect")?.addEventListener("change", async (e) => {
      settings.outputDeviceId = e.target.value || "";
      saveSettings(settings);
      const res = await audio.setOutputDevice(settings.outputDeviceId);
      syncVocalChannelDropdown(res && res.maxChannelCount, res);
    });

    q("audioChannelSelect")?.addEventListener("change", (e) => {
      const mode = e.target.value || "stereo";
      settings.outputChannelMode = mode;
      saveSettings(settings);
      audio.ensureAudioContext();
      const res = audio.setOutputChannelMode(mode);
      syncVocalChannelDropdown(res && res.maxChannelCount, res);
      audio.playTestOutputChime();
    });

    q("scanOutputsBtn")?.addEventListener("click", async () => {
      await refreshDevices(true);
    });

    q("testOutputBtn")?.addEventListener("click", () => {
      audio.playTestOutputChime();
    });

    // Optional host header sync (zero upward imports — pure DOM CustomEvent)
    const handleHostAudioRoutingSync = async (ev) => {
      if (!state.mounted || !ev || !ev.detail) return;
      const { deviceId, channelMode } = ev.detail;
      if (typeof deviceId === "string") {
        settings.outputDeviceId = deviceId;
        const outSel = q("audioOutputSelect");
        if (outSel && Array.from(outSel.options).some(o => o.value === deviceId)) {
          outSel.value = deviceId;
        }
        await audio.setOutputDevice(deviceId);
      }
      if (typeof channelMode === "string") {
        const normalized = (channelMode === "split_hands") ? "stereo" : channelMode;
        settings.outputChannelMode = normalized;
        const res = audio.setOutputChannelMode(normalized);
        syncVocalChannelDropdown(res && res.maxChannelCount, res);
      }
      saveSettings(settings);
    };
    if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
      window.addEventListener("piano-audio-routing-changed", handleHostAudioRoutingSync);
    }

    q("synthVolSlider")?.addEventListener("input", (e) => {
      settings.synthVolume = Number(e.target.value) / 100;
      audio.setSynthVolume(settings.synthVolume);
      saveSettings(settings);
    });

    q("a4Input")?.addEventListener("change", (e) => {
      const val = Math.max(432, Math.min(446, parseInt(e.target.value, 10) || 440));
      settings.a4Hz = val;
      e.target.value = String(val);
      tracker.setOptions({ a4Hz: val });
      saveSettings(settings);
    });

    // Tier pills & Custom sliders
    rootEl.querySelectorAll(".vs-tier-btn[data-tier]").forEach(btn => {
      btn.addEventListener("click", () => {
        settings.tierId = btn.dataset.tier;
        saveSettings(settings);
        updateTierUI();
      });
    });

    q("customPassSlider")?.addEventListener("input", (e) => {
      settings.customBounds.inBoundsCents = parseInt(e.target.value, 10);
      saveSettings(settings);
      updateTierUI();
    });
    q("customHoldSlider")?.addEventListener("input", (e) => {
      settings.customBounds.holdMs = parseInt(e.target.value, 10);
      saveSettings(settings);
      updateTierUI();
    });
    q("customOctaveCheck")?.addEventListener("change", (e) => {
      settings.customBounds.octaveForgiving = Boolean(e.target.checked);
      saveSettings(settings);
      updateTierUI();
    });
    q("customVibratoCheck")?.addEventListener("change", (e) => {
      settings.customBounds.useVibratoCenter = Boolean(e.target.checked);
      saveSettings(settings);
      updateTierUI();
    });

    // Mode tabs
    rootEl.querySelectorAll(".vs-mode-tab").forEach(tab => {
      tab.addEventListener("click", () => {
        state.mode = tab.dataset.mode;
        state.warmupActive = false;
        state.songPlaying = false;
        audio.stopAllSynthVoices();
        holdLock.reset();

        rootEl.querySelectorAll(".vs-mode-tab").forEach(t => t.classList.toggle("active", t === tab));
        rootEl.querySelectorAll(".vs-mode-panel").forEach(p => p.classList.toggle("active", p.dataset.panel === state.mode));
        if (state.mode === "drills" && !state.drillNote) pickNextDrillNote(false);
      });
    });

    // Mode 1 controls
    q("tunerFreeTargetBtn")?.addEventListener("click", () => {
      state.tunerTargetMidi = null;
      renderRefKeyboard();
    });

    // Mode 2 controls
    q("drillPoolSelect")?.addEventListener("change", () => pickNextDrillNote(true));
    q("drillHearBtn")?.addEventListener("click", () => {
      if (state.drillNote) audio.playReferenceNote(state.drillNote.midi, 0.95, { a4Hz: settings.a4Hz });
    });
    q("drillNextBtn")?.addEventListener("click", () => pickNextDrillNote(true));
    q("drillFinishBtn")?.addEventListener("click", () => {
      const report = M.VocalBounds.summarizeVocalSession(state.drillSamples, getBounds());
      const box = q("drillReportBox");
      if (box) {
        box.style.display = "block";
        box.innerHTML = renderReportHtml(report, "Target Drill Intonation Report");
      }
      if (typeof options.onSessionComplete === "function") options.onSessionComplete(report);
    });

    // Mode 3 controls
    q("warmupTypeSelect")?.addEventListener("change", (e) => {
      state.warmupType = e.target.value;
      const isInterval = state.warmupType === "interval";
      const presetSel = q("warmupPresetSelect");
      const ivSel = q("intervalSelect");
      const dirSel = q("intervalDirSelect");
      if (presetSel) presetSel.style.display = isInterval ? "none" : "";
      if (ivSel) ivSel.style.display = isInterval ? "" : "none";
      if (dirSel) dirSel.style.display = isInterval ? "" : "none";
      rebuildActiveWarmup(true);
    });
    q("warmupPresetSelect")?.addEventListener("change", (e) => {
      state.warmupPresetId = e.target.value;
      rebuildActiveWarmup(true);
    });
    q("intervalSelect")?.addEventListener("change", (e) => {
      state.intervalId = e.target.value;
      rebuildActiveWarmup(true);
    });
    q("intervalDirSelect")?.addEventListener("change", (e) => {
      state.intervalDir = e.target.value;
      rebuildActiveWarmup(true);
    });
    q("warmupPacingSelect")?.addEventListener("change", (e) => {
      state.warmupPacing = e.target.value;
    });
    q("warmupStartBtn")?.addEventListener("click", async () => {
      if (!audio.isMicActive) {
        await toggleMic();
      }
      rebuildActiveWarmup(true);
      state.warmupActive = true;
      state.warmupStartMs = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      state.warmupStepIdx = 0;
      state.warmupLastPlayedIdx = -1;
      state.warmupSamples = [];
      holdLock.reset();
      if (audio.isMicActive) audio.startVoiceRecording();
      const box = q("warmupReportBox");
      if (box) box.style.display = "none";
    });
    q("warmupStopBtn")?.addEventListener("click", () => {
      if (state.warmupSamples.length) finishWarmupSession();
      else {
        state.warmupActive = false;
        audio.stopVoiceRecording();
      }
      audio.stopAllSynthVoices();
    });
    q("warmupHearVoiceBtn")?.addEventListener("click", () => {
      if (!audio.hasVoiceRecording()) {
        showAlert("Record a warmup take with your microphone first to hear your voice back.");
        return;
      }
      showAlert("");
      audio.playLastVoiceRecording();
    });
    q("warmupDownloadVoiceBtn")?.addEventListener("click", async () => {
      if (!audio.hasVoiceRecording()) {
        showAlert("Record a warmup take with your microphone first to download your vocal track.");
        return;
      }
      showAlert("Preparing your vocal track download…");
      const res = await audio.downloadLastRecording({
        mode: "voice",
        filenameBase: state.warmupExercise ? state.warmupExercise.title : "vocal-warmup"
      });
      if (res && res.ok) {
        showAlert(`✓ Downloaded ${res.filename}`);
      } else {
        showAlert((res && res.error) || "Unable to export recording.");
      }
    });
    q("warmupShiftUpBtn")?.addEventListener("click", () => {
      state.warmupShiftOffset = Math.min(12, state.warmupShiftOffset + 1);
      rebuildActiveWarmup(false);
    });
    q("warmupShiftDownBtn")?.addEventListener("click", () => {
      state.warmupShiftOffset = Math.max(-12, state.warmupShiftOffset - 1);
      rebuildActiveWarmup(false);
    });

    // Mode 4 controls: Sing-Along Studio, Full Pitch Shifter & Song Browser
    function setManualPitchShift(semitones) {
      const clamped = Math.max(-24, Math.min(12, Math.round(semitones)));
      state.songTransposeMode = "manual";
      state.songTransposeSemitones = clamped;
      rebuildParsedSong();
    }

    q("quickVoiceProfileSelect")?.addEventListener("change", (e) => {
      const val = e.target.value;
      if (val && val !== "custom") {
        const vt = applyVoiceProfileById(val);
        if (vt) {
          showAlert(`🎙️ Voice set to ${vt.name} (${vt.lowPitch}–${vt.highPitch}) — songs auto-tuned to your sweet spot!`);
        }
      }
    });

    q("quickAutoVoiceBtn")?.addEventListener("click", async () => {
      if (state.autoVoiceScanActive) {
        state.autoVoiceScanActive = false;
        const btn = q("quickAutoVoiceBtn");
        if (btn) btn.textContent = "✨ Auto-Detect My Voice (4s)";
        return;
      }
      if (!audio.isMicActive) {
        await toggleMic();
      }
      if (!audio.isMicActive) return;
      const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      state.autoVoiceScanSamples = [];
      state.autoVoiceScanEndMs = now + 4000;
      state.autoVoiceScanActive = true;
      showAlert("🎤 Hum or sing a relaxed, comfortable note for 4 seconds — we'll detect your voice depth & auto-tune every song!");
    });

    q("pickBestTuneBtn")?.addEventListener("click", () => {
      pickBestTuneForVoice({ notify: true });
    });

    q("songSortSelect")?.addEventListener("change", (e) => {
      state.songSortMode = e.target.value || "best_match";
      renderSongBrowserGrid();
    });

    q("songSelect")?.addEventListener("change", (e) => {
      selectSongById(e.target.value, { openSongsTab: false });
    });
    q("songSpeedSelect")?.addEventListener("change", (e) => {
      state.songSpeed = parseFloat(e.target.value) || 1;
      rebuildParsedSong();
    });
    q("songPitchShiftSlider")?.addEventListener("input", (e) => {
      setManualPitchShift(parseInt(e.target.value, 10) || 0);
    });
    q("shiftDownBtn")?.addEventListener("click", () => {
      const cur = state.parsedSong ? state.parsedSong.transposeShift : state.songTransposeSemitones;
      setManualPitchShift(cur - 1);
    });
    q("shiftUpBtn")?.addEventListener("click", () => {
      const cur = state.parsedSong ? state.parsedSong.transposeShift : state.songTransposeSemitones;
      setManualPitchShift(cur + 1);
    });
    q("shiftOctDownBtn")?.addEventListener("click", () => {
      const cur = state.parsedSong ? state.parsedSong.transposeShift : state.songTransposeSemitones;
      setManualPitchShift(cur - 12);
    });
    q("shiftOctUpBtn")?.addEventListener("click", () => {
      const cur = state.parsedSong ? state.parsedSong.transposeShift : state.songTransposeSemitones;
      setManualPitchShift(cur + 12);
    });
    q("shiftOrigBtn")?.addEventListener("click", () => {
      setManualPitchShift(0);
    });
    q("shiftAutoFitBtn")?.addEventListener("click", () => {
      state.songTransposeMode = "auto";
      rebuildParsedSong();
    });
    q("songDetuneSlider")?.addEventListener("input", (e) => {
      state.songDetuneCents = parseInt(e.target.value, 10) || 0;
      rebuildParsedSong();
    });
    q("songBackingCheck")?.addEventListener("change", (e) => {
      state.songBackingEnabled = Boolean(e.target.checked);
    });
    q("songBackingVolSlider")?.addEventListener("input", (e) => {
      const vol = Number(e.target.value) / 100;
      settings.backingVolume = vol;
      audio.setBackingVolume(vol);
      saveSettings(settings);
    });
    q("songGuideModeSelect")?.addEventListener("change", (e) => {
      state.songGuideMode = e.target.value || "full";
    });
    q("songCountInCheck")?.addEventListener("change", (e) => {
      state.songCountInEnabled = Boolean(e.target.checked);
    });
    q("songSectionSelect")?.addEventListener("change", (e) => {
      state.songSectionMode = e.target.value || "full";
      const wrap = q("songAbWrap");
      if (wrap) wrap.style.display = state.songSectionMode === "custom" ? "inline-flex" : "none";
    });
    q("songStartBarInput")?.addEventListener("change", (e) => {
      state.songStartBar = Math.max(1, parseInt(e.target.value, 10) || 1);
      if (state.songEndBar < state.songStartBar) {
        state.songEndBar = state.songStartBar;
        if (q("songEndBarInput")) q("songEndBarInput").value = String(state.songEndBar);
      }
    });
    q("songEndBarInput")?.addEventListener("change", (e) => {
      state.songEndBar = Math.max(state.songStartBar, parseInt(e.target.value, 10) || state.songStartBar);
    });
    q("songLoopCheck")?.addEventListener("change", (e) => {
      state.songLoopEnabled = Boolean(e.target.checked);
    });

    q("songSearchInput")?.addEventListener("input", (e) => {
      state.songSearchQuery = e.target.value || "";
      renderSongBrowserGrid();
    });
    q("songCategoryFilter")?.addEventListener("change", (e) => {
      state.songCategoryFilter = e.target.value || "all";
      renderSongBrowserGrid();
    });
    q("songComfortOnlyCheck")?.addEventListener("change", (e) => {
      state.songComfortOnly = Boolean(e.target.checked);
      renderSongBrowserGrid();
    });

    q("songStartBtn")?.addEventListener("click", async () => {
      showAlert("");
      audio.stopVoicePlayback();
      if (!audio.isMicActive) {
        await toggleMic();
      }
      rebuildParsedSong();
      const sec = getActiveSongSection();
      state.songSectionStartBeat = sec.startBeat;
      state.songSectionEndBeat = sec.endBeat;
      state.songCountInBeats = state.songCountInEnabled ? (state.parsedSong ? state.parsedSong.beatsPerMeasure || 4 : 4) : 0;
      state.songLastCountClick = -999;
      state.songPlaying = true;
      state.songStartMs = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      state.songCurrentBeat = sec.startBeat - state.songCountInBeats;
      state.songLastGuideIdx = -1;
      state.songLastAccompIdx = -1;
      state.songSamples = [];
      state.replayVoiceShift = 0;
      if (audio.isMicActive && state.songCountInBeats === 0) {
        beginArmedTrackRecording({ startOverdubPlayback: true, withPianoBacking: false });
      }
      const box = q("songReportBox");
      if (box) box.style.display = "none";
    });
    q("songStopBtn")?.addEventListener("click", () => {
      audio.stopVoicePlayback();
      if (state.songPlaying || state.songSamples.length) finishSongSession();
      else {
        state.songPlaying = false;
        if (audio.isRecordingVoice || state.mtOverdubRecording) {
          state.mtOverdubRecording = false;
          captureRecordingIntoArmedTrack();
        }
        audio.stopAllSynthVoices();
      }
    });

    // ------------------------------------------------------------------------
    // MULTI-TRACK VOCAL RECORDER & LAYERED HARMONY MIXER CONTROLLER
    // ------------------------------------------------------------------------
    function formatPanLabel(pan) {
      const pct = Math.round((Number(pan) || 0) * 100);
      if (Math.abs(pct) < 5) return "C";
      return pct < 0 ? `L${Math.abs(pct)}` : `R${pct}`;
    }

    function formatOffsetMsLabel(ms) {
      const n = Math.round(Number(ms) || 0);
      if (n === 0) return "0ms";
      return `${n > 0 ? "+" : ""}${n}ms`;
    }

    function renderWaveformSvgHtml(peaks, color, warpPoints, effectiveDurSec) {
      const bars = (Array.isArray(peaks) && peaks.length) ? peaks : [];
      if (!bars.length) {
        return `<div class="vs-mt-wave-empty">Empty slot — click <strong>▶ Sing Along</strong> or <strong>⏺ Overdub</strong> to record</div>`;
      }
      const w = 240;
      const h = 28;
      const step = w / bars.length;
      const rects = bars.map((p, i) => {
        const bh = Math.max(2, Math.round(p * (h - 4)));
        const y = Math.round((h - bh) / 2);
        return `<rect x="${(i * step + 0.6).toFixed(1)}" y="${y}" width="${Math.max(1.8, step - 1.4).toFixed(1)}" height="${bh}" rx="1" fill="${escapeHtml(color || "#38bdf8")}" opacity="0.88" />`;
      }).join("");
      let anchorDots = "";
      if (Array.isArray(warpPoints) && warpPoints.length >= 2 && effectiveDurSec > 0) {
        anchorDots = warpPoints.map(wp => {
          const cx = Math.max(2, Math.min(w - 2, (wp.targetSec / effectiveDurSec) * w));
          return `<circle cx="${cx.toFixed(1)}" cy="4" r="2.2" fill="#fbbf24" stroke="#0f172a" stroke-width="0.7" />`;
        }).join("");
      }
      return `<svg class="vs-mt-wave-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${rects}${anchorDots}</svg>`;
    }

    async function ensureTracksPcmDecoded(tracks) {
      const list = Array.isArray(tracks) ? tracks : [];
      for (let i = 0; i < list.length; i++) {
        const trk = list[i];
        if (trk && (!trk.pcmChannels || !trk.pcmChannels.length) && trk.blob) {
          const decoded = await audio.decodeBlobToPcm(trk.blob);
          if (decoded && decoded.channels && decoded.channels.length) {
            trk.pcmChannels = decoded.channels;
            trk.sampleRate = decoded.sampleRate;
            trk.durationSec = decoded.durationSec;
            if (M.VocalMultiTrack && typeof M.VocalMultiTrack.extractWaveformPeaks === "function") {
              trk.waveformPeaks = M.VocalMultiTrack.extractWaveformPeaks(decoded.channels, 48);
            }
          }
        }
      }
    }

    function getActiveSongBpm() {
      return Math.max(40, (state.parsedSong ? state.parsedSong.tempo : 96) * state.songSpeed);
    }

    function beginArmedTrackRecording(opts = {}) {
      if (!audio.isMicActive) return false;
      let targetTrack = multiTrack ? multiTrack.getArmedTrack() : null;
      if (multiTrack && !targetTrack) {
        const added = multiTrack.addTrack({ role: "lead", armed: true });
        targetTrack = added && added.track ? added.track : null;
      }
      state.mtRecordingTargetId = targetTrack ? targetTrack.id : null;

      if (opts.startOverdubPlayback && state.mtOverdubMonitor && multiTrack) {
        const otherTracks = multiTrack.getAudibleTracks({ excludeArmedForOverdub: true });
        const bt = multiTrack.backingTiming || { offsetMs: 0, tempoScale: 1.0 };
        if (otherTracks.length > 0) {
          audio.playMultiTrackMix(otherTracks, opts.withPianoBacking ? state.parsedSong : null, {
            keepRecording: true,
            includeBacking: Boolean(opts.withPianoBacking && state.songBackingEnabled),
            bpm: getActiveSongBpm(),
            startBeat: state.songSectionStartBeat,
            endBeat: state.songSectionEndBeat,
            a4Hz: settings.a4Hz,
            detuneCents: state.songDetuneCents,
            backingTiming: bt,
            multiTrackApi: M.VocalMultiTrack
          });
        } else if (opts.withPianoBacking && state.songBackingEnabled && state.parsedSong) {
          const effBpm = Math.max(30, getActiveSongBpm() * (bt.tempoScale || 1.0));
          const msPerBeat = 60000 / effBpm;
          const bOff = bt.offsetMs || 0;
          (state.parsedSong.accompaniment || []).forEach(ev => {
            if (ev.onsetBeat < state.songSectionStartBeat - 0.01 || ev.onsetBeat > state.songSectionEndBeat + 0.05) return;
            const rawDelayMs = Math.round((ev.onsetBeat - state.songSectionStartBeat) * msPerBeat) + bOff;
            if (rawDelayMs < -120) return;
            const delayMs = Math.max(0, rawDelayMs);
            const durSec = Math.max(0.22, (ev.beats * 60) / effBpm * 0.92);
            const tId = setTimeout(() => {
              audio.playAccompanimentChord(ev.midis, durSec, { a4Hz: settings.a4Hz, detuneCents: state.songDetuneCents });
            }, delayMs);
            audio.backingReplayTimers.push(tId);
          });
        }
      }

      const started = audio.startVoiceRecording();
      renderMultiTrackRack();
      return started;
    }

    async function captureRecordingIntoArmedTrack() {
      const blob = await audio.ensureRecordingFinalized();
      if (!blob || !multiTrack) {
        renderMultiTrackRack();
        return null;
      }
      let target = state.mtRecordingTargetId ? multiTrack.getTrack(state.mtRecordingTargetId) : multiTrack.getArmedTrack();
      if (!target) {
        const added = multiTrack.addTrack({ role: "lead", armed: true });
        target = added && added.track ? added.track : null;
      }
      if (!target) return null;

      const decoded = await audio.decodeBlobToPcm(blob);
      multiTrack.setTrackRecording(target.id, {
        blob,
        mimeType: blob.type || audio.lastRecordingMimeType || "audio/webm",
        pcmChannels: decoded ? decoded.channels : null,
        sampleRate: decoded ? decoded.sampleRate : 44100,
        durationSec: decoded ? decoded.durationSec : 0,
        songId: state.parsedSong ? state.parsedSong.id : null,
        songTitle: state.parsedSong ? state.parsedSong.title : ""
      });
      renderMultiTrackRack();
      return target;
    }

    function buildMultiTrackMixOptions(includeBacking = true) {
      const sec = (state.songSectionEndBeat > state.songSectionStartBeat)
        ? { startBeat: state.songSectionStartBeat, endBeat: state.songSectionEndBeat }
        : getActiveSongSection();
      const withPiano = Boolean(includeBacking && state.parsedSong && state.songBackingEnabled);
      return {
        includeBacking: withPiano,
        parsedSong: withPiano ? state.parsedSong : null,
        filenameBase: state.parsedSong ? state.parsedSong.title : "multitrack-vocals",
        bpm: getActiveSongBpm(),
        startBeat: sec.startBeat,
        endBeat: sec.endBeat,
        a4Hz: settings.a4Hz,
        detuneCents: state.songDetuneCents,
        backingVolume: withPiano ? audio.backingVolume : 0,
        synthVolume: audio.synthVolume,
        backingTiming: multiTrack && multiTrack.backingTiming
          ? { offsetMs: multiTrack.backingTiming.offsetMs || 0, tempoScale: multiTrack.backingTiming.tempoScale || 1.0 }
          : { offsetMs: 0, tempoScale: 1.0 }
      };
    }

    function computeMultiTrackMixSignature(audibleTracks, mixOpts) {
      const trkSig = (audibleTracks || []).map(t => [
        t.id,
        t.recordedAt || "",
        t.sampleRate || 44100,
        t.pcmChannels && t.pcmChannels[0] ? t.pcmChannels[0].length : 0,
        t.volume,
        t.pan,
        t.pitchShift || 0,
        t.offsetMs || 0,
        t.tempoScale || 1,
        Array.isArray(t.warpPoints) ? t.warpPoints.map(w => `${w.targetSec}:${w.srcSec}`).join(",") : ""
      ].join("|")).join(";;");
      const songSig = mixOpts.parsedSong
        ? `${mixOpts.parsedSong.id}|${mixOpts.parsedSong.transposeShift}|${mixOpts.bpm}|${mixOpts.startBeat}|${mixOpts.endBeat}|${mixOpts.a4Hz}|${mixOpts.detuneCents}|${mixOpts.backingVolume}|${mixOpts.synthVolume}|${mixOpts.backingTiming.offsetMs}|${mixOpts.backingTiming.tempoScale}`
        : "none";
      return `${mixOpts.includeBacking ? 1 : 0}::${songSig}::${trkSig}`;
    }

    async function getOrRenderMultiTrackMix(audibleTracks, includeBacking = true) {
      if (!M.VocalMultiTrack || typeof M.VocalMultiTrack.renderMultiTrackMix !== "function") {
        return { ok: false, error: "Multi-track engine unavailable." };
      }
      await ensureTracksPcmDecoded(audibleTracks);
      const mixOpts = buildMultiTrackMixOptions(includeBacking);
      const sig = computeMultiTrackMixSignature(audibleTracks, mixOpts);
      if (state.mtLastRenderedCache && state.mtLastRenderedCache.signature === sig && state.mtLastRenderedCache.renderedMix) {
        return { ok: true, renderedMix: state.mtLastRenderedCache.renderedMix, mixOpts, fromCache: true };
      }
      const renderedMix = M.VocalMultiTrack.renderMultiTrackMix(audibleTracks, mixOpts.parsedSong, mixOpts);
      if (!renderedMix || !renderedMix.ok) {
        return { ok: false, error: (renderedMix && renderedMix.error) || "Unable to render multi-track mix.", mixOpts };
      }
      state.mtLastRenderedCache = { signature: sig, renderedMix, includeBacking: mixOpts.includeBacking };
      return { ok: true, renderedMix, mixOpts, fromCache: false };
    }

    async function playRenderedMultiTrackMix(includeBacking = true) {
      if (!multiTrack) return { ok: false };
      const audible = multiTrack.getAudibleTracks();
      if (!audible.length) {
        showAlert(includeBacking
          ? "Record at least one vocal track first to play your multi-track mix!"
          : "Record at least one vocal track first to hear your vocal stack!");
        return { ok: false };
      }
      const built = await getOrRenderMultiTrackMix(audible, includeBacking);
      if (!built.ok || !built.renderedMix) {
        showAlert(built.error || "Unable to play multi-track mix.");
        return { ok: false };
      }
      showAlert(built.mixOpts.includeBacking
        ? `▶ Playing ${audible.length} vocal track${audible.length === 1 ? "" : "s"} + piano accompaniment…`
        : `🎤 Playing ${audible.length} vocal track${audible.length === 1 ? "" : "s"} (a cappella)…`);
      return audio.playMultiTrackMix(audible, built.mixOpts.parsedSong, {
        ...built.mixOpts,
        renderedMix: built.renderedMix,
        multiTrackApi: M.VocalMultiTrack
      });
    }

    async function triggerMultiTrackDownload(includeBacking = true) {
      if (!multiTrack || !M.VocalMultiTrack) return { ok: false, error: "Multi-track engine unavailable." };
      const audible = multiTrack.getAudibleTracks();
      if (!audible.length) {
        showAlert("Record at least one unmuted vocal track first before downloading your multi-track mix.");
        return { ok: false, error: "No audible tracks." };
      }

      showAlert(includeBacking ? `Preparing Play All + Piano mix (.wav)…` : `Preparing ${audible.length} vocal track(s) (.wav)…`);
      const built = await getOrRenderMultiTrackMix(audible, includeBacking);
      if (!built.ok || !built.renderedMix) {
        showAlert(built.error || "Unable to render multi-track WAV.");
        return { ok: false, error: built.error };
      }

      const exported = M.VocalMultiTrack.exportMultiTrackWav(audible, built.mixOpts.parsedSong, {
        ...built.mixOpts,
        renderedMix: built.renderedMix
      });

      if (!exported.ok || !exported.blob) {
        showAlert(exported.error || "Unable to export multi-track WAV.");
        return exported;
      }

      if (typeof document !== "undefined" && typeof URL !== "undefined" && URL.createObjectURL) {
        const url = URL.createObjectURL(exported.blob);
        try {
          const a = document.createElement("a");
          a.href = url;
          a.download = exported.filename;
          a.style.display = "none";
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        } finally {
          setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 1500);
        }
      }
      showAlert(`✓ Downloaded ${exported.filename} (${exported.trackCount} track${exported.trackCount === 1 ? "" : "s"}, ${exported.durationSec.toFixed(1)}s stereo WAV — exact Play All${built.mixOpts.includeBacking ? " + Piano" : ""} mix)`);
      return exported;
    }

    async function runAutoAlignForTrack(trackId) {
      if (!multiTrack) return { ok: false, error: "Multi-track engine unavailable." };
      await ensureTracksPcmDecoded(multiTrack.tracks);
      const res = multiTrack.autoAlignTrackToReference(trackId, {
        mode: state.mtAlignMode,
        syncTarget: state.mtSyncTarget,
        parsedSong: state.parsedSong,
        bpm: getActiveSongBpm(),
        startBeat: state.songSectionStartBeat,
        endBeat: state.songSectionEndBeat
      });
      if (res && res.ok) {
        const trk = multiTrack.getTrack(trackId);
        showAlert(`✨ Aligned "${trk ? trk.name : "Track"}": ${trk ? trk.alignSummary : "Synced!"}`);
      } else {
        showAlert((res && res.error) || "Unable to auto-align track.");
      }
      renderMultiTrackRack();
      return res;
    }

    async function runAutoAlignAllTracks() {
      if (!multiTrack) return { ok: false, error: "Multi-track engine unavailable." };
      await ensureTracksPcmDecoded(multiTrack.tracks);
      const res = multiTrack.autoAlignAllTracks({
        mode: state.mtAlignMode,
        syncTarget: state.mtSyncTarget,
        parsedSong: state.parsedSong,
        bpm: getActiveSongBpm(),
        startBeat: state.songSectionStartBeat,
        endBeat: state.songSectionEndBeat
      });
      if (res && res.ok) {
        const modeLabel = state.mtAlignMode === "elastic" ? "Elastic Phrase Warp" : (state.mtAlignMode === "tempo" ? "Tempo + Shift" : "Shift Offset");
        showAlert(`✨ Auto-matched ${res.alignedCount} vocal track${res.alignedCount === 1 ? "" : "s"} (${modeLabel})!`);
      } else {
        showAlert((res && res.error) || "Record at least 2 vocal tracks (or pick Song Piano Grid) to auto-match.");
      }
      renderMultiTrackRack();
      return res;
    }

    async function runAutoMatchBackingToGuide() {
      if (!multiTrack) return { ok: false, error: "Multi-track engine unavailable." };
      if (!state.parsedSong) {
        showAlert("Select a song first to retime the piano backing track.");
        return { ok: false, error: "No song selected." };
      }
      await ensureTracksPcmDecoded(multiTrack.tracks);
      const refTrk = multiTrack.getReferenceTrack();
      const res = multiTrack.autoMatchBackingToTrack(refTrk ? refTrk.id : null, state.parsedSong, {
        bpm: getActiveSongBpm(),
        startBeat: state.songSectionStartBeat,
        endBeat: state.songSectionEndBeat
      });
      if (res && res.ok) {
        showAlert(`🎹 Retimed Piano Backing: ${res.summary}`);
      } else {
        showAlert((res && res.error) || "Unable to match piano backing to vocal track.");
      }
      renderMultiTrackRack();
      return res;
    }

    function renderMultiTrackRack() {
      if (!multiTrack) return;
      const listEl = q("mtTrackList");
      const summaryPill = q("mtSummaryPill");
      const recBtn = q("mtRecordArmedBtn");
      const summary = multiTrack.getSummary();
      const baseBpm = getActiveSongBpm();
      const metrics = typeof multiTrack.computeTimelineMetrics === "function"
        ? multiTrack.computeTimelineMetrics(state.parsedSong, baseBpm)
        : { timelineDurationSec: 12, backing: { leftPct: 0, widthPct: 100 }, clips: [] };

      if (summaryPill) {
        const armedText = summary.armedTrackName ? ` • Armed: ${summary.armedTrackName}` : " • No Track Armed";
        const refText = summary.referenceTrackName ? ` • ★ Guide: ${summary.referenceTrackName}` : "";
        summaryPill.textContent = `${summary.recordedTracks}/${summary.totalTracks} Recorded${armedText}${refText}`;
      }
      if (recBtn) {
        const isRec = Boolean(state.mtOverdubRecording || (audio.isRecordingVoice && !state.songPlaying));
        recBtn.textContent = isRec ? "⏹ Stop Overdub" : "⏺ Overdub Armed";
        recBtn.classList.toggle("is-recording", isRec);
      }

      // Sync Backing Timing Strip & Shared Time Ruler
      const bt = multiTrack.backingTiming || { offsetMs: 0, tempoScale: 1.0, summary: "" };
      const bBpmPill = q("mtBackingBpmPill");
      if (bBpmPill) {
        const effBpm = Math.round(baseBpm * (bt.tempoScale || 1.0));
        bBpmPill.textContent = Math.abs((bt.tempoScale || 1.0) - 1.0) >= 0.005
          ? `${effBpm} BPM (${bt.tempoScale.toFixed(2)}x)`
          : `${effBpm} BPM`;
      }
      const bOffInput = q("mtBackingOffsetInput");
      if (bOffInput && document.activeElement !== bOffInput) {
        bOffInput.value = String(Math.round(bt.offsetMs || 0));
      }
      const bTempoSlider = q("mtBackingTempoSlider");
      if (bTempoSlider) bTempoSlider.value = String(Math.round((bt.tempoScale || 1.0) * 100));
      const bTempoVal = q("mtBackingTempoVal");
      if (bTempoVal) bTempoVal.textContent = `${(bt.tempoScale || 1.0).toFixed(2)}x`;
      const bClip = q("mtBackingClip");
      if (bClip) {
        bClip.style.left = `${metrics.backing.leftPct}%`;
        bClip.style.width = `${Math.max(8, metrics.backing.widthPct)}%`;
      }
      const bClipText = q("mtBackingClipText");
      if (bClipText) {
        const songName = state.parsedSong ? state.parsedSong.title : "Song Piano Backing";
        bClipText.textContent = bt.summary ? `${songName} — ${bt.summary}` : `${songName} (${formatOffsetMsLabel(bt.offsetMs)}, ${(bt.tempoScale || 1.0).toFixed(2)}x)`;
      }

      const rulerEl = q("mtTimelineRuler");
      if (rulerEl) {
        const total = metrics.timelineDurationSec || 10;
        const marks = [0, 0.25, 0.5, 0.75, 1.0].map(f => `<span>${(total * f).toFixed(1)}s</span>`).join("");
        rulerEl.innerHTML = `<span class="vs-mt-ruler-lbl">Timeline (${total.toFixed(1)}s)</span><div class="vs-mt-ruler-ticks">${marks}</div><span class="vs-mt-ruler-hint">↔ Drag clips to slide timing</span>`;
      }

      if (!listEl) return;
      if (!multiTrack.tracks.length) {
        listEl.innerHTML = `<div class="vs-mt-empty-rack">All vocal tracks removed. Click <strong>➕ Add Track</strong> above to create a new vocal track!</div>`;
        return;
      }

      const shiftOptionsHtml = (curShift) => {
        const opts = [];
        for (let s = -12; s <= 12; s++) {
          const lbl = s === 0 ? "0 st" : `${s > 0 ? "+" : ""}${s} st`;
          opts.push(`<option value="${s}"${s === curShift ? " selected" : ""}>${lbl}</option>`);
        }
        return opts.join("");
      };

      const clipMap = {};
      (metrics.clips || []).forEach(c => { clipMap[c.trackId] = c; });

      listEl.innerHTML = multiTrack.tracks.map((trk, idx) => {
        const hasAudio = Boolean(trk.blob || (trk.pcmChannels && trk.pcmChannels.length));
        const clip = clipMap[trk.id] || { leftPct: 0, widthPct: 100, effectiveDurSec: trk.durationSec || 0 };
        const durText = hasAudio ? `${(clip.effectiveDurSec || trk.durationSec || 0).toFixed(1)}s` : (trk.armed ? "Armed" : "Empty");
        const isActivelyRec = Boolean(trk.armed && audio.isRecordingVoice);
        const offsetMs = Math.round(trk.offsetMs || 0);
        const tempoScale = Number(trk.tempoScale || 1.0);
        const warpPts = Array.isArray(trk.warpPoints) ? trk.warpPoints : [];
        const hasTimingEdits = offsetMs !== 0 || Math.abs(tempoScale - 1.0) >= 0.005 || warpPts.length >= 2;
        const warpOpen = state.mtOpenWarpTrackId === trk.id;

        const waveInner = hasAudio
          ? `<div class="vs-mt-clip${hasTimingEdits ? " is-retimed" : ""}" data-mt-drag-clip="${escapeHtml(trk.id)}" style="left:${clip.leftPct}%; width:${clip.widthPct}%; border-color:${escapeHtml(trk.color)};" title="Drag left/right to retime start offset (${formatOffsetMsLabel(offsetMs)})">
               ${renderWaveformSvgHtml(trk.waveformPeaks, trk.color, warpPts, clip.effectiveDurSec || trk.durationSec || 1)}
             </div>`
          : `<div class="vs-mt-wave-empty">Empty slot — click <strong>▶ Sing Along</strong> or <strong>⏺ Overdub</strong> to record</div>`;

        let warpDrawerHtml = "";
        if (warpOpen) {
          const anchorRows = warpPts.length
            ? warpPts.map((wp, wi) => `
                <span class="vs-mt-warp-chip">
                  <span>${wp.srcSec.toFixed(2)}s → ${wp.targetSec.toFixed(2)}s</span>
                  <button type="button" class="vs-mt-warp-del" data-mt-warp-del="${escapeHtml(trk.id)}" data-mt-warp-idx="${wi}" title="Remove anchor">✕</button>
                </span>`).join("")
            : `<span style="font-size:0.7rem; color:#94a3b8;">No elastic warp anchors yet. Click <strong>✨ Sync</strong> above or add a manual anchor below!</span>`;
          const midSec = ((trk.durationSec || 4) / 2).toFixed(2);
          warpDrawerHtml = `
            <div class="vs-mt-warp-drawer">
              <div class="vs-mt-warp-head">
                <strong>⚓ Elastic Warp Anchors (${warpPts.length})</strong>
                <div class="vs-mt-warp-add">
                  <label>Source (s) <input type="number" step="0.05" min="0" value="${midSec}" class="vs-mt-ms-input" data-mt-warp-src="${escapeHtml(trk.id)}"></label>
                  <span>→</span>
                  <label>Target (s) <input type="number" step="0.05" min="0" value="${midSec}" class="vs-mt-ms-input" data-mt-warp-tgt="${escapeHtml(trk.id)}"></label>
                  <button type="button" class="vs-btn vs-btn-sm" data-mt-warp-add="${escapeHtml(trk.id)}">➕ Add Anchor</button>
                  <button type="button" class="vs-btn vs-btn-sm" data-mt-warp-clear="${escapeHtml(trk.id)}"${warpPts.length ? "" : " disabled"}>🧹 Clear Warps</button>
                </div>
              </div>
              <div class="vs-mt-warp-chips">${anchorRows}</div>
            </div>
          `;
        }

        return `
          <div class="vs-mt-strip${trk.armed ? " is-armed" : ""}${trk.muted ? " is-muted" : ""}${isActivelyRec ? " is-recording" : ""}${trk.isReference ? " is-reference" : ""}" style="border-left-color:${escapeHtml(trk.color)};" data-mt-strip="${escapeHtml(trk.id)}">
            <div class="vs-mt-strip-main">
              <div class="vs-mt-strip-left">
                <span class="vs-mt-track-num">${idx + 1}</span>
                <button type="button" class="vs-mt-arm-btn${trk.armed ? " active" : ""}" data-mt-arm="${escapeHtml(trk.id)}" title="Arm this track for the next recording / Sing Along take">🔴</button>
                <button type="button" class="vs-mt-ref-btn${trk.isReference ? " active" : ""}" data-mt-ref="${escapeHtml(trk.id)}" title="Set as Master Timing Guide Track (★)">★</button>
                <input type="text" class="vs-mt-name-input" value="${escapeHtml(trk.name)}" data-mt-name="${escapeHtml(trk.id)}" aria-label="Track Name" maxlength="36">
                <span class="vs-mt-dur-pill">${escapeHtml(durText)}</span>
              </div>
              <div class="vs-mt-wave-wrap" data-mt-lane="${escapeHtml(trk.id)}">
                ${waveInner}
              </div>
              <div class="vs-mt-controls">
                <button type="button" class="vs-mt-ms-btn vs-mt-mute-btn${trk.muted ? " active" : ""}" data-mt-mute="${escapeHtml(trk.id)}" title="Mute track">M</button>
                <button type="button" class="vs-mt-ms-btn vs-mt-solo-btn${trk.solo ? " active" : ""}" data-mt-solo="${escapeHtml(trk.id)}" title="Solo track">S</button>
                <label class="vs-mt-slider-lbl" title="Track Volume">
                  <span>Vol</span>
                  <input type="range" min="0" max="150" step="5" value="${Math.round(trk.volume * 100)}" data-mt-vol="${escapeHtml(trk.id)}" style="width:54px;">
                </label>
                <label class="vs-mt-slider-lbl" title="Stereo Pan (Left / Center / Right)">
                  <span data-mt-pan-lbl="${escapeHtml(trk.id)}">${formatPanLabel(trk.pan)}</span>
                  <input type="range" min="-100" max="100" step="5" value="${Math.round(trk.pan * 100)}" data-mt-pan="${escapeHtml(trk.id)}" style="width:50px;">
                </label>
                <select class="vs-select vs-mt-shift-sel" data-mt-shift="${escapeHtml(trk.id)}" title="Per-Track Pitch Shift (semitones)">
                  ${shiftOptionsHtml(trk.pitchShift || 0)}
                </select>
                <button type="button" class="vs-btn vs-btn-sm" data-mt-play="${escapeHtml(trk.id)}" title="Audition just this track"${hasAudio ? "" : " disabled"}>▶</button>
                <button type="button" class="vs-btn vs-btn-sm vs-btn-download" data-mt-dl="${escapeHtml(trk.id)}" title="Download this individual vocal track (.wav)"${hasAudio ? "" : " disabled"}>⬇️</button>
                <button type="button" class="vs-btn vs-btn-sm" data-mt-clear="${escapeHtml(trk.id)}" title="Clear recorded audio (keep track slot)"${hasAudio ? "" : " disabled"}>🧹</button>
                <button type="button" class="vs-btn vs-btn-sm vs-mt-remove-btn" data-mt-remove="${escapeHtml(trk.id)}" title="Remove this vocal track">🗑️</button>
              </div>
            </div>
            <div class="vs-mt-timing-row">
              <div class="vs-mt-timing-left">
                <button type="button" class="vs-btn vs-btn-sm vs-mt-sync-btn" data-mt-autosync="${escapeHtml(trk.id)}" title="Automatically match this track's timing to the active Guide Track or Song Piano Grid"${hasAudio ? "" : " disabled"}>✨ Auto-Sync</button>
                <button type="button" class="vs-mt-nudge-btn" data-mt-nudge="${escapeHtml(trk.id)}" data-mt-delta="-50" title="Shift 50ms earlier"${hasAudio ? "" : " disabled"}>-50</button>
                <button type="button" class="vs-mt-nudge-btn" data-mt-nudge="${escapeHtml(trk.id)}" data-mt-delta="-10" title="Shift 10ms earlier"${hasAudio ? "" : " disabled"}>-10</button>
                <input type="number" class="vs-mt-ms-input" value="${offsetMs}" step="10" min="-10000" max="10000" data-mt-offset-input="${escapeHtml(trk.id)}" aria-label="Track Offset Milliseconds" title="Track start offset (ms)"${hasAudio ? "" : " disabled"}>
                <span class="vs-mt-unit">ms</span>
                <button type="button" class="vs-mt-nudge-btn" data-mt-nudge="${escapeHtml(trk.id)}" data-mt-delta="10" title="Shift 10ms later"${hasAudio ? "" : " disabled"}>+10</button>
                <button type="button" class="vs-mt-nudge-btn" data-mt-nudge="${escapeHtml(trk.id)}" data-mt-delta="50" title="Shift 50ms later"${hasAudio ? "" : " disabled"}>+50</button>
                <label class="vs-mt-slider-lbl" title="Pitch-Preserving WSOLA Speed / Time-Stretch (0.75x - 1.35x)">
                  <span>Speed</span>
                  <input type="range" min="75" max="135" step="1" value="${Math.round(tempoScale * 100)}" data-mt-tempo="${escapeHtml(trk.id)}" style="width:62px;"${hasAudio ? "" : " disabled"}>
                  <span data-mt-tempo-lbl="${escapeHtml(trk.id)}">${tempoScale.toFixed(2)}x</span>
                </label>
                <button type="button" class="vs-mt-nudge-btn${warpOpen || warpPts.length >= 2 ? " active" : ""}" data-mt-warp-toggle="${escapeHtml(trk.id)}" title="Inspect or manually add/remove elastic warp anchor points"${hasAudio ? "" : " disabled"}>⚓ Warp${warpPts.length >= 2 ? ` (${warpPts.length})` : ""}</button>
                <button type="button" class="vs-mt-nudge-btn" data-mt-reset-timing="${escapeHtml(trk.id)}" title="Reset this track's timing to 0ms / 1.00x"${hasTimingEdits ? "" : " disabled"}>↺</button>
              </div>
              <div class="vs-mt-timing-status">
                ${trk.alignSummary ? `<span class="vs-mt-align-pill">${escapeHtml(trk.alignSummary)}</span>` : (trk.isReference ? `<span class="vs-mt-guide-pill">★ Timing Guide</span>` : `<span style="font-size:0.68rem; color:#64748b;">Original timing</span>`)}
              </div>
            </div>
            ${warpDrawerHtml}
          </div>
        `;
      }).join("");

      listEl.querySelectorAll("[data-mt-arm]").forEach(btn => {
        btn.addEventListener("click", () => {
          multiTrack.armTrack(btn.dataset.mtArm);
          renderMultiTrackRack();
        });
      });
      listEl.querySelectorAll("[data-mt-ref]").forEach(btn => {
        btn.addEventListener("click", () => {
          multiTrack.setReferenceTrack(btn.dataset.mtRef);
          renderMultiTrackRack();
        });
      });
      listEl.querySelectorAll("[data-mt-name]").forEach(inp => {
        inp.addEventListener("change", () => {
          multiTrack.renameTrack(inp.dataset.mtName, inp.value);
          renderMultiTrackRack();
        });
      });
      listEl.querySelectorAll("[data-mt-mute]").forEach(btn => {
        btn.addEventListener("click", () => {
          const t = multiTrack.getTrack(btn.dataset.mtMute);
          if (t) multiTrack.updateTrackMix(t.id, { muted: !t.muted });
          renderMultiTrackRack();
        });
      });
      listEl.querySelectorAll("[data-mt-solo]").forEach(btn => {
        btn.addEventListener("click", () => {
          const t = multiTrack.getTrack(btn.dataset.mtSolo);
          if (t) multiTrack.updateTrackMix(t.id, { solo: !t.solo });
          renderMultiTrackRack();
        });
      });
      listEl.querySelectorAll("[data-mt-vol]").forEach(sl => {
        sl.addEventListener("input", () => {
          multiTrack.updateTrackMix(sl.dataset.mtVol, { volume: Number(sl.value) / 100 });
        });
      });
      listEl.querySelectorAll("[data-mt-pan]").forEach(sl => {
        sl.addEventListener("input", () => {
          const panVal = Number(sl.value) / 100;
          multiTrack.updateTrackMix(sl.dataset.mtPan, { pan: panVal });
          const lbl = listEl.querySelector(`[data-mt-pan-lbl="${sl.dataset.mtPan}"]`);
          if (lbl) lbl.textContent = formatPanLabel(panVal);
        });
      });
      listEl.querySelectorAll("[data-mt-shift]").forEach(sel => {
        sel.addEventListener("change", () => {
          multiTrack.updateTrackMix(sel.dataset.mtShift, { pitchShift: parseInt(sel.value, 10) || 0 });
        });
      });
      listEl.querySelectorAll("[data-mt-autosync]").forEach(btn => {
        btn.addEventListener("click", async () => {
          await runAutoAlignForTrack(btn.dataset.mtAutosync);
        });
      });
      listEl.querySelectorAll("[data-mt-nudge]").forEach(btn => {
        btn.addEventListener("click", () => {
          const delta = parseInt(btn.dataset.mtDelta, 10) || 0;
          multiTrack.nudgeTrackOffset(btn.dataset.mtNudge, delta);
          renderMultiTrackRack();
        });
      });
      listEl.querySelectorAll("[data-mt-offset-input]").forEach(inp => {
        inp.addEventListener("change", () => {
          multiTrack.updateTrackTiming(inp.dataset.mtOffsetInput, { offsetMs: parseInt(inp.value, 10) || 0 });
          renderMultiTrackRack();
        });
      });
      listEl.querySelectorAll("[data-mt-tempo]").forEach(sl => {
        sl.addEventListener("input", () => {
          const sc = Number(sl.value) / 100;
          multiTrack.updateTrackTiming(sl.dataset.mtTempo, { tempoScale: sc, warpPoints: [], alignMode: "manual" });
          const lbl = listEl.querySelector(`[data-mt-tempo-lbl="${sl.dataset.mtTempo}"]`);
          if (lbl) lbl.textContent = `${sc.toFixed(2)}x`;
        });
        sl.addEventListener("change", () => {
          renderMultiTrackRack();
        });
      });
      listEl.querySelectorAll("[data-mt-warp-toggle]").forEach(btn => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.mtWarpToggle;
          state.mtOpenWarpTrackId = (state.mtOpenWarpTrackId === id) ? null : id;
          renderMultiTrackRack();
        });
      });
      listEl.querySelectorAll("[data-mt-warp-add]").forEach(btn => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.mtWarpAdd;
          const srcInp = listEl.querySelector(`[data-mt-warp-src="${id}"]`);
          const tgtInp = listEl.querySelector(`[data-mt-warp-tgt="${id}"]`);
          const srcSec = parseFloat(srcInp ? srcInp.value : "0") || 0;
          const tgtSec = parseFloat(tgtInp ? tgtInp.value : "0") || 0;
          multiTrack.addWarpPoint(id, tgtSec, srcSec);
          renderMultiTrackRack();
        });
      });
      listEl.querySelectorAll("[data-mt-warp-del]").forEach(btn => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.mtWarpDel;
          const idx = parseInt(btn.dataset.mtWarpIdx, 10);
          if (!isNaN(idx)) multiTrack.removeWarpPoint(id, idx);
          renderMultiTrackRack();
        });
      });
      listEl.querySelectorAll("[data-mt-warp-clear]").forEach(btn => {
        btn.addEventListener("click", () => {
          multiTrack.updateTrackTiming(btn.dataset.mtWarpClear, { warpPoints: [], alignMode: "manual" });
          renderMultiTrackRack();
        });
      });
      listEl.querySelectorAll("[data-mt-reset-timing]").forEach(btn => {
        btn.addEventListener("click", () => {
          multiTrack.resetTrackTiming(btn.dataset.mtResetTiming);
          renderMultiTrackRack();
        });
      });
      // Drag-to-slide waveform clips horizontally on the shared timeline!
      listEl.querySelectorAll("[data-mt-drag-clip]").forEach(clipEl => {
        clipEl.addEventListener("pointerdown", (e) => {
          const trackId = clipEl.dataset.mtDragClip;
          const trk = multiTrack.getTrack(trackId);
          const laneEl = clipEl.parentElement;
          if (!trk || !laneEl || typeof window === "undefined") return;
          const laneRect = laneEl.getBoundingClientRect ? laneEl.getBoundingClientRect() : { width: 240 };
          const laneW = Math.max(80, laneRect.width || 240);
          const startX = e.clientX;
          const initialOffsetMs = Math.round(trk.offsetMs || 0);
          const timelineDurMs = (metrics.timelineDurationSec || 10) * 1000;
          clipEl.classList.add("is-dragging");

          const onMove = (ev) => {
            const dx = ev.clientX - startX;
            const deltaMs = Math.round((dx / laneW) * timelineDurMs / 5) * 5;
            const nextOffset = Math.max(-10000, Math.min(10000, initialOffsetMs + deltaMs));
            multiTrack.updateTrackTiming(trackId, { offsetMs: nextOffset });
            const offInp = listEl.querySelector(`[data-mt-offset-input="${trackId}"]`);
            if (offInp) offInp.value = String(nextOffset);
            const nextLeftPct = Math.max(0, Math.min(96, (Math.max(0, nextOffset) / timelineDurMs) * 100));
            clipEl.style.left = `${nextLeftPct.toFixed(2)}%`;
          };
          const onUp = () => {
            clipEl.classList.remove("is-dragging");
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            renderMultiTrackRack();
          };
          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onUp);
        });
      });
      listEl.querySelectorAll("[data-mt-play]").forEach(btn => {
        btn.addEventListener("click", async () => {
          const t = multiTrack.getTrack(btn.dataset.mtPlay);
          if (!t) return;
          showAlert("");
          await audio.playMultiTrackMix([t], null, { includeBacking: false, multiTrackApi: M.VocalMultiTrack });
        });
      });
      listEl.querySelectorAll("[data-mt-dl]").forEach(btn => {
        btn.addEventListener("click", async () => {
          const t = multiTrack.getTrack(btn.dataset.mtDl);
          if (!t || !M.VocalMultiTrack) return;
          await ensureTracksPcmDecoded([t]);
          const exp = M.VocalMultiTrack.exportMultiTrackWav([t], null, {
            includeBacking: false,
            filenameBase: `${state.parsedSong ? state.parsedSong.title : "vocal"}-${t.name}`
          });
          if (exp && exp.ok && exp.blob && typeof document !== "undefined" && typeof URL !== "undefined" && URL.createObjectURL) {
            const url = URL.createObjectURL(exp.blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = exp.filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 1500);
            showAlert(`✓ Downloaded ${exp.filename}`);
          }
        });
      });
      listEl.querySelectorAll("[data-mt-clear]").forEach(btn => {
        btn.addEventListener("click", () => {
          multiTrack.clearTrackAudio(btn.dataset.mtClear);
          renderMultiTrackRack();
        });
      });
      listEl.querySelectorAll("[data-mt-remove]").forEach(btn => {
        btn.addEventListener("click", () => {
          multiTrack.removeTrack(btn.dataset.mtRemove);
          if (state.mtOpenWarpTrackId === btn.dataset.mtRemove) state.mtOpenWarpTrackId = null;
          renderMultiTrackRack();
        });
      });
    }

    q("mtSyncTargetSelect")?.addEventListener("change", (e) => {
      state.mtSyncTarget = e.target.value === "song" ? "song" : "reference";
    });
    q("mtAlignModeSelect")?.addEventListener("change", (e) => {
      state.mtAlignMode = e.target.value || "elastic";
    });
    q("mtAutoAlignAllBtn")?.addEventListener("click", async () => {
      await runAutoAlignAllTracks();
    });
    q("mtAutoMatchMusicBtn")?.addEventListener("click", async () => {
      await runAutoMatchBackingToGuide();
    });
    q("mtResetAllTimingBtn")?.addEventListener("click", () => {
      if (!multiTrack) return;
      multiTrack.tracks.forEach(t => multiTrack.resetTrackTiming(t.id));
      multiTrack.resetBackingTiming();
      showAlert("↺ Reset all vocal track and piano backing timing to original.");
      renderMultiTrackRack();
    });
    const nudgeBacking = (deltaMs) => {
      if (!multiTrack) return;
      const cur = multiTrack.backingTiming ? multiTrack.backingTiming.offsetMs : 0;
      multiTrack.updateBackingTiming({ offsetMs: cur + deltaMs, mode: "manual", summary: "" });
      renderMultiTrackRack();
    };
    q("mtBackingNudgeM50")?.addEventListener("click", () => nudgeBacking(-50));
    q("mtBackingNudgeM10")?.addEventListener("click", () => nudgeBacking(-10));
    q("mtBackingNudgeP10")?.addEventListener("click", () => nudgeBacking(10));
    q("mtBackingNudgeP50")?.addEventListener("click", () => nudgeBacking(50));
    q("mtBackingOffsetInput")?.addEventListener("change", (e) => {
      if (!multiTrack) return;
      multiTrack.updateBackingTiming({ offsetMs: parseInt(e.target.value, 10) || 0, mode: "manual", summary: "" });
      renderMultiTrackRack();
    });
    q("mtBackingTempoSlider")?.addEventListener("input", (e) => {
      if (!multiTrack) return;
      const sc = Number(e.target.value) / 100;
      multiTrack.updateBackingTiming({ tempoScale: sc, mode: "manual", summary: "" });
      const valEl = q("mtBackingTempoVal");
      if (valEl) valEl.textContent = `${sc.toFixed(2)}x`;
      renderMultiTrackRack();
    });
    q("mtBackingResetBtn")?.addEventListener("click", () => {
      if (!multiTrack) return;
      multiTrack.resetBackingTiming();
      renderMultiTrackRack();
    });

    q("mtAddTrackBtn")?.addEventListener("click", () => {
      if (!multiTrack) return;
      const roleSel = q("mtRoleSelect");
      const role = roleSel ? roleSel.value : undefined;
      const res = multiTrack.addTrack({ role, armed: true });
      if (!res.ok) {
        showAlert(res.error || "Maximum track limit reached.");
      } else {
        showAlert(`➕ Added & armed "${res.track.name}" — ready to record or overdub!`);
      }
      renderMultiTrackRack();
    });

    q("mtOverdubMonitorCheck")?.addEventListener("change", (e) => {
      state.mtOverdubMonitor = Boolean(e.target.checked);
    });

    q("mtRecordArmedBtn")?.addEventListener("click", async () => {
      if (!multiTrack) return;
      if (state.mtOverdubRecording || (audio.isRecordingVoice && !state.songPlaying)) {
        state.mtOverdubRecording = false;
        audio.stopVoicePlayback();
        audio.stopAllSynthVoices();
        const savedTrk = await captureRecordingIntoArmedTrack();
        if (savedTrk) {
          showAlert(`✓ Recorded ${savedTrk.durationSec.toFixed(1)}s onto "${savedTrk.name}"!`);
        }
        return;
      }

      if (!audio.isMicActive) {
        await toggleMic();
      }
      if (!audio.isMicActive) return;

      const sec = getActiveSongSection();
      state.songSectionStartBeat = sec.startBeat;
      state.songSectionEndBeat = sec.endBeat;
      state.mtOverdubRecording = true;
      const armed = multiTrack.getArmedTrack();
      showAlert(`⏺ Recording onto "${armed ? armed.name : "Track"}"… click ⏹ Stop Overdub when finished!`);
      beginArmedTrackRecording({ startOverdubPlayback: true, withPianoBacking: true });
    });

    q("mtPlayAllMixBtn")?.addEventListener("click", async () => {
      await playRenderedMultiTrackMix(true);
    });

    q("mtPlayVocalsBtn")?.addEventListener("click", async () => {
      await playRenderedMultiTrackMix(false);
    });

    q("mtStopAllBtn")?.addEventListener("click", async () => {
      audio.stopVoicePlayback();
      audio.stopAllSynthVoices();
      if (state.mtOverdubRecording) {
        state.mtOverdubRecording = false;
        await captureRecordingIntoArmedTrack();
      }
      showAlert("");
      renderMultiTrackRack();
    });

    q("mtDownloadMixBtn")?.addEventListener("click", async () => {
      await triggerMultiTrackDownload(true);
    });

    q("mtDownloadVocalsBtn")?.addEventListener("click", async () => {
      await triggerMultiTrackDownload(false);
    });
    q("songHearVoiceBtn")?.addEventListener("click", () => {
      if (!audio.hasVoiceRecording()) {
        showAlert("Sing a song take with your microphone first to hear your recorded voice back.");
        return;
      }
      showAlert("");
      audio.playLastVoiceRecording({ semitones: state.replayVoiceShift });
    });
    async function triggerSongRecordingDownload(mode = "mix") {
      // Whenever Multi-Track has recorded audible tracks, download the EXACT Play All + Piano
      // (or Vocals Only) rendered stereo mix so Download always matches Play All + Piano!
      if (multiTrack && M.VocalMultiTrack) {
        const audible = multiTrack.getAudibleTracks();
        if (audible.length > 0 && !(state.replayVoiceShift && audible.length === 1)) {
          return triggerMultiTrackDownload(mode === "mix");
        }
      }

      if (!audio.hasVoiceRecording()) {
        showAlert("Sing a song take with your microphone first before downloading your recorded track.");
        return { ok: false, error: "No recording available." };
      }
      showAlert(mode === "mix" ? "Rendering Voice + Piano mix (.wav)…" : "Rendering Vocal track (.wav)…");
      const res = await audio.downloadLastRecording({
        mode,
        parsedSong: state.parsedSong,
        filenameBase: state.parsedSong ? state.parsedSong.title : "sing-along-track",
        semitones: state.replayVoiceShift || 0,
        bpm: getActiveSongBpm(),
        startBeat: state.songSectionStartBeat,
        endBeat: state.songSectionEndBeat,
        a4Hz: settings.a4Hz,
        detuneCents: state.songDetuneCents,
        backingVolume: state.songBackingEnabled ? audio.backingVolume : 0
      });
      if (res && res.ok) {
        showAlert(`✓ Downloaded ${res.filename}`);
      } else {
        showAlert((res && res.error) || "Could not export recorded track.");
      }
      return res;
    }

    q("songHearMixBtn")?.addEventListener("click", async () => {
      if (multiTrack && multiTrack.getAudibleTracks().length > 0 && !state.replayVoiceShift) {
        await playRenderedMultiTrackMix(true);
        return;
      }
      if (!audio.hasVoiceRecording()) {
        showAlert("Sing a song take with your microphone first to hear your voice mixed with the piano accompaniment.");
        return;
      }
      showAlert("");
      audio.playLastVoiceWithBacking(state.parsedSong, {
        semitones: state.replayVoiceShift,
        bpm: getActiveSongBpm(),
        startBeat: state.songSectionStartBeat,
        endBeat: state.songSectionEndBeat,
        a4Hz: settings.a4Hz,
        detuneCents: state.songDetuneCents
      });
    });
    q("songDownloadMixBtn")?.addEventListener("click", async () => {
      await triggerSongRecordingDownload("mix");
    });
    q("songDownloadVoiceBtn")?.addEventListener("click", async () => {
      await triggerSongRecordingDownload("voice");
    });

    // Mode 5: Range & Mic Wizard controls
    q("wizNoiseBtn")?.addEventListener("click", async () => {
      if (!audio.isMicActive) {
        showAlert("Start your microphone first, then stay silent while running Room Noise Calibration.");
        return;
      }
      const status = q("wizNoiseStatus");
      if (status) status.textContent = "Scanning room silence (1.5s)…";
      const res = await audio.calibrateNoiseFloor(1500);
      settings.noiseGateRms = res.recommendedGate;
      tracker.setOptions({ rmsGate: res.recommendedGate });
      saveSettings(settings);
      updateRangeSummaryUI();
      if (status) status.textContent = `Calibrated! Ambient ${res.ambientDb || -60} dB → Gate ${res.recommendedGate.toFixed(4)} RMS`;
    });

    q("wizLowBtn")?.addEventListener("click", () => {
      if (!state.lastTelemetry || !state.lastTelemetry.voiced || !state.lastTelemetry.centerNoteInfo) {
        showAlert("Sing and hold your lowest clear note with the microphone active, then click Capture Low Note.");
        return;
      }
      showAlert("");
      const midi = state.lastTelemetry.centerNoteInfo.midi;
      settings.rangeLowMidi = Math.min(midi, settings.rangeHighMidi - 6);
      saveSettings(settings);
      updateRangeSummaryUI();
    });

    q("wizHighBtn")?.addEventListener("click", () => {
      if (!state.lastTelemetry || !state.lastTelemetry.voiced || !state.lastTelemetry.centerNoteInfo) {
        showAlert("Sing and hold your highest clear note with the microphone active, then click Capture High Note.");
        return;
      }
      showAlert("");
      const midi = state.lastTelemetry.centerNoteInfo.midi;
      settings.rangeHighMidi = Math.max(midi, settings.rangeLowMidi + 6);
      saveSettings(settings);
      updateRangeSummaryUI();
    });

    // Sync initial control values from saved settings
    if (q("rawModeCheck")) q("rawModeCheck").checked = settings.rawMusicMode;
    if (q("micGainSlider")) q("micGainSlider").value = String(Math.round((settings.micGain || 1.6) * 10));
    if (q("micGainLabel")) q("micGainLabel").textContent = `${(settings.micGain || 1.6).toFixed(1)}x`;
    if (q("noiseGateSlider")) q("noiseGateSlider").value = String(Math.max(2, Math.min(35, Math.round((settings.noiseGateRms || 0.005) * 1000))));
    if (q("synthVolSlider")) q("synthVolSlider").value = String(Math.round(settings.synthVolume * 100));
    if (q("songBackingVolSlider")) q("songBackingVolSlider").value = String(Math.round((typeof settings.backingVolume === "number" ? settings.backingVolume : 0.65) * 100));
    if (q("a4Input")) q("a4Input").value = String(settings.a4Hz);
    if (q("customPassSlider")) q("customPassSlider").value = String(settings.customBounds.inBoundsCents);
    if (q("customHoldSlider")) q("customHoldSlider").value = String(settings.customBounds.holdMs);
    if (q("customOctaveCheck")) q("customOctaveCheck").checked = settings.customBounds.octaveForgiving;
    if (q("customVibratoCheck")) q("customVibratoCheck").checked = settings.customBounds.useVibratoCenter;
    audio.selectedChannelMode = settings.outputChannelMode || "stereo";
    if (q("audioChannelSelect")) q("audioChannelSelect").value = audio.selectedChannelMode;
    syncVocalChannelDropdown(audio.hardwareChannelCount);

    populateWarmupControls();
    populateSongDropdown();
    populateWizardPresets();
    updateTierUI();
    updateRangeSummaryUI();
    renderMultiTrackRack();
    refreshDevices();

    if (typeof requestAnimationFrame === "function") {
      state.rafId = requestAnimationFrame(tickFrame);
    }

    return {
      stopMic: () => {
        if (audio.isMicActive) toggleMic();
      },
      setMode: (modeId) => {
        const tab = rootEl.querySelector(`.vs-mode-tab[data-mode="${modeId}"]`);
        if (tab) tab.click();
      },
      setTier: (tierId) => {
        settings.tierId = tierId;
        saveSettings(settings);
        updateTierUI();
      },
      selectSong: (songId, opts = { openSongsTab: true }) => selectSongById(songId, opts),
      refreshSongs: (newSongs) => {
        songCatalog = M.VocalExercises.mergeVocalSongCatalog(newSongs);
        populateSongDropdown();
        rebuildParsedSong();
      },
      setPitchShift: (semitones) => setManualPitchShift(semitones),
      setVoiceProfile: (profileId, opts = {}) => applyVoiceProfileById(profileId, opts),
      pickBestTune: (opts = {}) => pickBestTuneForVoice(opts),
      downloadRecording: (mode = "mix") => triggerSongRecordingDownload(mode),
      getMultiTrackSession: () => multiTrack,
      autoAlignTrack: (trackId) => runAutoAlignForTrack(trackId),
      autoAlignAllTracks: () => runAutoAlignAllTracks(),
      autoMatchBackingToGuide: () => runAutoMatchBackingToGuide(),
      getState: () => ({ ...state, settings: { ...settings }, bounds: getBounds() }),
      unmount: () => {
        state.mounted = false;
        if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
          window.removeEventListener("piano-audio-routing-changed", handleHostAudioRoutingSync);
        }
        if (state.rafId !== null && typeof cancelAnimationFrame === "function") {
          cancelAnimationFrame(state.rafId);
        }
        audio.destroy();
        containerElement.innerHTML = "";
      }
    };
  }

  return {
    mount
  };
});
