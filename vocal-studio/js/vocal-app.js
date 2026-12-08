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
        VocalExercises: require("./vocal-exercises.js"),
        VocalAudio: require("./vocal-audio.js"),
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
      synthVolume: 0.55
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
            <select class="vs-select" data-vs="audioOutputSelect" aria-label="Audio Output Device">
              <option value="">Default Output</option>
            </select>
            <span class="vs-hw-pill" data-vs="hwChannelBadge">2 HW Ch — Stereo</span>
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
              <button type="button" class="vs-btn" data-vs="warmupShiftUpBtn" title="Shift exercise up 1 semitone">Key +1</button>
              <button type="button" class="vs-btn" data-vs="warmupShiftDownBtn" title="Shift exercise down 1 semitone">Key -1</button>
            </div>
            <div style="font-size:0.84rem; color:#bae6fd; margin-bottom:0.35rem;" data-vs="warmupCueText"></div>
            <div style="font-size:0.78rem; color:var(--vs-muted);" data-vs="warmupProgressText">Ready — click Start Exercise to warm up your voice!</div>
            <div class="vs-report-box" data-vs="warmupReportBox" style="display:none;"></div>
          </div>
        </div>

        <!-- MODE 4: MELODY / SONG SING-ALONG -->
        <div class="vs-mode-panel" data-panel="songs">
          <div class="vs-card">
            <div class="vs-controls-row">
              <select class="vs-select" data-vs="songSelect" style="min-width:230px;"></select>
              <select class="vs-select" data-vs="songSpeedSelect" title="Song Tempo">
                <option value="0.65">65% Slow</option>
                <option value="0.8">80% Practice</option>
                <option value="1" selected>100% Tempo</option>
                <option value="1.15">115% Brisk</option>
              </select>
              <select class="vs-select" data-vs="songTransposeSelect" title="Key Transposition">
                <option value="auto" selected>Auto-Fit My Range</option>
                <option value="0">Original Key (0 st)</option>
                <option value="-12">-12 st (1 Oct Down)</option>
                <option value="-7">-7 st</option>
                <option value="-5">-5 st</option>
                <option value="-2">-2 st</option>
                <option value="2">+2 st</option>
                <option value="5">+5 st</option>
                <option value="7">+7 st</option>
                <option value="12">+12 st (1 Oct Up)</option>
              </select>
              <label style="font-size:0.78rem; color:var(--vs-muted);">
                <input type="checkbox" data-vs="songGuideCheck" checked> Piano Guide
              </label>
              <button type="button" class="vs-btn vs-btn-primary" data-vs="songStartBtn">▶ Sing Along</button>
              <button type="button" class="vs-btn" data-vs="songStopBtn">■ Stop &amp; Grade</button>
              <button type="button" class="vs-btn" data-vs="songHearVoiceBtn" title="Play back your last recorded vocal take">🎧 Hear My Voice</button>
            </div>
            <div style="font-size:0.82rem; color:var(--vs-muted);" data-vs="songMetaText">Pick a song and click Sing Along — blocks scroll toward the playhead!</div>
            <div class="vs-report-box" data-vs="songReportBox" style="display:none;"></div>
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
    const audio = new M.VocalAudio.VocalAudioEngine({ audioContext: options.audioContext });
    audio.noiseGateRms = settings.noiseGateRms;
    audio.rawMusicMode = settings.rawMusicMode;
    audio.setMicGain(settings.micGain || 1.6);
    audio.setSynthVolume(settings.synthVolume);

    const tracker = new M.PitchEngine.VocalPitchTracker({
      a4Hz: settings.a4Hz,
      rmsGate: settings.noiseGateRms
    });

    const getBounds = () => M.VocalBounds.resolveBoundsConfig(settings.tierId, settings.customBounds);
    const holdLock = new M.VocalBounds.HoldLockTracker(getBounds());
    const songCatalog = M.VocalExercises.mergeVocalSongCatalog(options.songs);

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

      // Mode 4: Song Sing-Along
      songId: songCatalog[0] ? songCatalog[0].id : "",
      songSpeed: 1,
      songTransposeMode: "auto",
      parsedSong: null,
      songPlaying: false,
      songStartMs: 0,
      songCurrentBeat: 0,
      songLastGuideIdx: -1,
      songSamples: []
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
      const pill = q("rangeSummaryPill");
      if (pill) pill.textContent = `Range: ${profile.measuredLowPitch} – ${profile.measuredHighPitch} (${profile.name})`;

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
      if (!sel) return;
      sel.innerHTML = songCatalog.map(s =>
        `<option value="${escapeHtml(s.id)}">${escapeHtml(s.title)} (${escapeHtml(s.category || "Vocal")})</option>`
      ).join("");
      sel.value = state.songId;
    }

    function rebuildParsedSong() {
      const song = songCatalog.find(s => s.id === state.songId) || songCatalog[0];
      if (!song) return;
      const transposeVal = state.songTransposeMode === "auto" ? null : parseInt(state.songTransposeMode, 10);
      state.parsedSong = M.VocalExercises.parseVocalSong(song, {
        rangeLowMidi: settings.rangeLowMidi,
        rangeHighMidi: settings.rangeHighMidi,
        transposeSemitones: transposeVal
      });
      const metaEl = q("songMetaText");
      if (metaEl && state.parsedSong) {
        const shiftLabel = state.parsedSong.transposeShift === 0
          ? "Original Key"
          : `Transposed ${state.parsedSong.transposeShift > 0 ? "+" : ""}${state.parsedSong.transposeShift} st to fit range`;
        metaEl.textContent = `${state.parsedSong.title} • ${state.parsedSong.notes.length} vocal notes • ${Math.round(state.parsedSong.tempo * state.songSpeed)} BPM • ${shiftLabel}${state.parsedSong.tip ? ` — ${state.parsedSong.tip}` : ""}`;
      }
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

    async function refreshDevices() {
      const { inputs, outputs } = await audio.enumerateDevices();
      const inSel = q("micInputSelect");
      if (inSel) {
        const prev = audio.selectedInputId || inSel.value;
        inSel.innerHTML = `<option value="">Default Microphone</option>` +
          inputs.map(d => `<option value="${escapeHtml(d.deviceId)}">${escapeHtml(d.label)}</option>`).join("");
        if (prev) inSel.value = prev;
      }
      const outSel = q("audioOutputSelect");
      if (outSel) {
        const prev = audio.selectedOutputId || outSel.value;
        outSel.innerHTML = `<option value="">Default Output</option>` +
          outputs.map(d => `<option value="${escapeHtml(d.deviceId)}">${escapeHtml(d.label)}</option>`).join("");
        if (prev) outSel.value = prev;
      }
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

    function finishSongSession() {
      state.songPlaying = false;
      audio.stopVoiceRecording();
      audio.stopAllSynthVoices();
      const report = M.VocalBounds.summarizeVocalSession(state.songSamples, getBounds());
      const box = q("songReportBox");
      if (box) {
        box.style.display = "block";
        box.innerHTML = renderReportHtml(report, `${state.parsedSong ? state.parsedSong.title : "Song"} Intonation Report`);
      }
      if (typeof options.onSessionComplete === "function") options.onSessionComplete(report);
    }

    // ------------------------------------------------------------------------
    // MAIN 60 FPS ANALYSIS & RENDER LOOP
    // ------------------------------------------------------------------------
    function tickFrame(nowMs) {
      if (!state.mounted) return;
      const bounds = getBounds();

      // 1. Read microphone & run YIN DSP
      let telemetry = null;
      if (audio.isMicActive) {
        const read = audio.readMicBuffer();
        if (read) {
          telemetry = tracker.processFrame(read.buffer, read.sampleRate, nowMs);
        }
      }
      state.lastTelemetry = telemetry;

      // Update live input level meter
      const levelFill = q("levelFill");
      if (levelFill) {
        const rmsPct = telemetry ? Math.min(100, Math.round(telemetry.rms * 500)) : 0;
        levelFill.style.width = `${rmsPct}%`;
      }

      // 2. Determine active target note & melody blocks based on mode
      let targetMidi = null;
      let melodyBlocks = null;
      let currentBeat = 0;
      let ribbonBpm = 96;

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
        currentBeat = ((nowMs - state.songStartMs) / 1000) * (ribbonBpm / 60);
        state.songCurrentBeat = currentBeat;
        const activeBlock = melodyBlocks.find(n => currentBeat >= n.onsetBeat && currentBeat < n.endBeat);
        if (activeBlock) {
          targetMidi = activeBlock.midi;
          if (activeBlock.index !== state.songLastGuideIdx) {
            state.songLastGuideIdx = activeBlock.index;
            const guideCheck = q("songGuideCheck");
            if (!guideCheck || guideCheck.checked) {
              audio.playReferenceNote(activeBlock.midi, (activeBlock.beats * 60) / ribbonBpm * 0.88, { a4Hz: settings.a4Hz, gain: 0.22 });
            }
          }
        }
        if (currentBeat > state.parsedSong.totalBeats + 1.0) {
          finishSongSession();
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

      // Record scrolling pitch trace
      state.trace.push({
        timeMs: nowMs,
        voiced: Boolean(telemetry && telemetry.voiced),
        rawMidi: telemetry ? telemetry.rawMidi : null,
        centerMidi: telemetry ? telemetry.centerMidi : null,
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
      } else if (state.mode === "songs" && state.songPlaying && evalRes && evalRes.voiced && targetMidi !== null) {
        state.songSamples.push({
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
      if (targetMidi !== null && !melodyBlocks) {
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
    q("refreshDevicesBtn")?.addEventListener("click", refreshDevices);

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
      const res = await audio.setOutputDevice(e.target.value);
      const badge = q("hwChannelBadge");
      if (badge && res && res.channelSummary) badge.textContent = res.channelSummary;
    });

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
    q("warmupShiftUpBtn")?.addEventListener("click", () => {
      state.warmupShiftOffset = Math.min(12, state.warmupShiftOffset + 1);
      rebuildActiveWarmup(false);
    });
    q("warmupShiftDownBtn")?.addEventListener("click", () => {
      state.warmupShiftOffset = Math.max(-12, state.warmupShiftOffset - 1);
      rebuildActiveWarmup(false);
    });

    // Mode 4 controls
    q("songSelect")?.addEventListener("change", (e) => {
      state.songId = e.target.value;
      state.songPlaying = false;
      rebuildParsedSong();
    });
    q("songSpeedSelect")?.addEventListener("change", (e) => {
      state.songSpeed = parseFloat(e.target.value) || 1;
      rebuildParsedSong();
    });
    q("songTransposeSelect")?.addEventListener("change", (e) => {
      state.songTransposeMode = e.target.value;
      rebuildParsedSong();
    });
    q("songStartBtn")?.addEventListener("click", async () => {
      if (!audio.isMicActive) {
        await toggleMic();
      }
      rebuildParsedSong();
      state.songPlaying = true;
      state.songStartMs = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      state.songCurrentBeat = 0;
      state.songLastGuideIdx = -1;
      state.songSamples = [];
      if (audio.isMicActive) audio.startVoiceRecording();
      const box = q("songReportBox");
      if (box) box.style.display = "none";
    });
    q("songStopBtn")?.addEventListener("click", () => {
      if (state.songPlaying || state.songSamples.length) finishSongSession();
      else {
        state.songPlaying = false;
        audio.stopVoiceRecording();
      }
    });
    q("songHearVoiceBtn")?.addEventListener("click", () => {
      if (!audio.hasVoiceRecording()) {
        showAlert("Sing a song take with your microphone first to hear your recorded voice back.");
        return;
      }
      showAlert("");
      audio.playLastVoiceRecording();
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
    if (q("a4Input")) q("a4Input").value = String(settings.a4Hz);
    if (q("customPassSlider")) q("customPassSlider").value = String(settings.customBounds.inBoundsCents);
    if (q("customHoldSlider")) q("customHoldSlider").value = String(settings.customBounds.holdMs);
    if (q("customOctaveCheck")) q("customOctaveCheck").checked = settings.customBounds.octaveForgiving;
    if (q("customVibratoCheck")) q("customVibratoCheck").checked = settings.customBounds.useVibratoCenter;

    populateWarmupControls();
    populateSongDropdown();
    populateWizardPresets();
    updateTierUI();
    updateRangeSummaryUI();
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
      getState: () => ({ ...state, settings: { ...settings }, bounds: getBounds() }),
      unmount: () => {
        state.mounted = false;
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
