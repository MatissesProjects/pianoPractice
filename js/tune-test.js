// ============================================================================
// TUNE MATCH & RECALL TEST CONTROLLER (Milestone 50)
// Free Tune Matcher (rank closest catalog songs) + Blind Recall Test (graded)
// ============================================================================

(function (global) {
  const HISTORY_STORAGE_KEY = "piano_tune_test_history";
  const MAX_HISTORY_ENTRIES = 15;
  const MAX_CAPTURED_NOTES = 120;

  const state = {
    initialized: false,
    subMode: "free",          // "free" | "recall"
    strictKey: false,
    includeRhythm: true,

    // Free Tune Matcher state
    freeListening: true,
    freeNotes: [],            // [{ midi, pitch, timeMs }]
    freeResults: [],          // ranked matches from MusicTheory.rankMatchingSongs
    selectedMatchSongId: null,
    autoResetQuietMs: 2500,   // Quiet duration before locking match & arming auto-reset (0 = Off)
    freeLastActivityMs: null,
    freePendingAutoReset: false,
    quietPollTimer: null,

    // Visible Song Catalog browser state
    catalogSearch: "",
    catalogCategory: "all",

    // Recall Test state
    recallCategory: "all",
    recallSongId: null,
    recallScope: "opening_4", // "opening_4" | "opening_8" | "full"
    recallNotes: [],          // [{ midi, pitch, timeMs }]
    recallLastReport: null,
    recallHintShown: false,

    // Active audition timers
    auditionTimers: [],

    // Live Singing / Humming Microphone state
    micActive: false,
    micAudio: null,
    micTracker: null,
    micSegmenter: null,
    micRafId: null,
    micBoost: 1.6
  };

  function getSongs() {
    return Array.isArray(global.songDatabase) ? global.songDatabase : [];
  }

  function findSongById(songId) {
    if (!songId) return null;
    return getSongs().find(s => s && s.id === songId) || null;
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadHistoryData() {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === "object") {
        return {
          bestBySong: parsed.bestBySong && typeof parsed.bestBySong === "object" ? parsed.bestBySong : {},
          entries: Array.isArray(parsed.entries) ? parsed.entries : []
        };
      }
    } catch (e) {}
    return { bestBySong: {}, entries: [] };
  }

  function saveHistoryData(data) {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function recordRecallResult(song, scope, report) {
    if (!song || !report) return loadHistoryData();
    const data = loadHistoryData();
    const prevBest = typeof data.bestBySong[song.id] === "number" ? data.bestBySong[song.id] : 0;
    const isNewBest = report.overallScore > prevBest;
    data.bestBySong[song.id] = Math.max(prevBest, report.overallScore);

    data.entries.unshift({
      songId: song.id,
      title: song.title,
      scope,
      overallScore: report.overallScore,
      melodyScore: report.melodyScore,
      rhythmScore: report.rhythmScore,
      grade: report.grade,
      transpositionLabel: report.transpositionLabel,
      timestamp: Date.now(),
      isNewBest
    });
    if (data.entries.length > MAX_HISTORY_ENTRIES) {
      data.entries.length = MAX_HISTORY_ENTRIES;
    }
    saveHistoryData(data);
    return { data, isNewBest };
  }

  function stopAudition() {
    state.auditionTimers.forEach(id => clearTimeout(id));
    state.auditionTimers = [];
  }

  /**
   * Plays back a melody sequence (`[{ midi, pitch, beats, ioiBeats }]` or played notes with `timeMs`).
   */
  function playSequenceAudition(items, options = {}) {
    stopAudition();
    if (!Array.isArray(items) || !items.length) return;
    if (typeof isSynthAudioEnabled === "function" && !isSynthAudioEnabled()) return;
    if (typeof initAudio === "function") initAudio();
    if (typeof playTone !== "function") return;

    const MT = global.MusicTheory;
    const bpm = options.bpm || 104;
    const secPerBeat = 60 / Math.max(40, Math.min(220, bpm));
    const useTimestamps = Boolean(options.useTimestamps);

    let offsetMs = 0;
    const firstTs = useTimestamps && typeof items[0].timeMs === "number" ? items[0].timeMs : 0;

    items.forEach((item, idx) => {
      const midi = typeof item.midi === "number"
        ? item.midi
        : (MT && item.pitch ? MT.pitchToMidi(item.pitch) : null);
      if (midi === null || isNaN(midi)) return;

      const freq = MT && typeof MT.midiToFreq === "function"
        ? MT.midiToFreq(midi)
        : 440 * Math.pow(2, (midi - 69) / 12);
      const pitch = item.pitch || (MT && MT.midiToPitch ? MT.midiToPitch(midi) : "");

      let delayMs = offsetMs;
      let durSec = 0.36;

      if (useTimestamps && typeof item.timeMs === "number") {
        delayMs = Math.max(0, Math.min(18000, item.timeMs - firstTs));
        const nextItem = items[idx + 1];
        if (nextItem && typeof nextItem.timeMs === "number") {
          const gapSec = Math.max(0.14, Math.min(1.4, (nextItem.timeMs - item.timeMs) / 1000));
          durSec = gapSec * 0.9;
        }
      } else {
        const beats = typeof item.beats === "number" && item.beats > 0 ? item.beats : 1;
        const ioiBeats = typeof item.ioiBeats === "number" && item.ioiBeats > 0 ? item.ioiBeats : beats;
        durSec = Math.max(0.14, Math.min(1.8, beats * secPerBeat * 0.9));
        offsetMs += Math.round(ioiBeats * secPerBeat * 1000);
      }

      const timerId = setTimeout(() => {
        playTone(freq, durSec, 82, "rh");
        if (pitch && typeof highlightPlaybackKey === "function") {
          highlightPlaybackKey(pitch, "rh", Math.max(180, Math.round(durSec * 900)));
        }
      }, delayMs);
      state.auditionTimers.push(timerId);
    });
  }

  function openSongInRepertoire(songId) {
    const song = findSongById(songId);
    if (!song) return;
    stopAudition();
    const repBtn = document.querySelector('.mode-nav-btn[data-mode="repertoire"]');
    if (repBtn) repBtn.click();
    if (typeof loadSong === "function") {
      loadSong(song);
    }
  }

  function jumpToRecallWithSong(songId) {
    const song = findSongById(songId);
    if (!song) return;
    stopAudition();
    state.recallCategory = "all";
    const catSelect = document.getElementById("tuneRecallCategorySelect");
    if (catSelect) catSelect.value = "all";
    populateRecallSongDropdown();
    selectRecallSong(song.id);
    setSubMode("recall");
  }

  // --------------------------------------------------------------------------
  // RENDER HELPERS
  // --------------------------------------------------------------------------

  function renderNoteRibbon(containerEl, notes, placeholderText) {
    if (!containerEl) return;
    if (!notes || !notes.length) {
      containerEl.innerHTML = `<span class="tune-ribbon-placeholder">${escapeHtml(placeholderText)}</span>`;
      return;
    }
    containerEl.innerHTML = notes.map((n, idx) =>
      `<span class="tune-note-chip"><span class="chip-idx">${idx + 1}</span>${escapeHtml(n.pitch)}</span>`
    ).join("");
  }

  function renderFreeContourSvg() {
    const svg = document.getElementById("tuneFreeContourSvg");
    if (!svg) return;
    const notes = state.freeNotes;
    const W = 640;
    const H = 84;
    if (!notes.length) {
      svg.innerHTML = `<line x1="16" y1="42" x2="${W - 16}" y2="42" stroke="#2d3f66" stroke-dasharray="4 4" stroke-width="1"/>` +
        `<text x="${W / 2}" y="46" text-anchor="middle" fill="#64748b" font-size="12" font-weight="600">Melody Pitch Contour will plot here as you play</text>`;
      return;
    }

    const midis = notes.map(n => n.midi);
    const minM = Math.min(...midis) - 2;
    const maxM = Math.max(...midis) + 2;
    const span = Math.max(6, maxM - minM);

    const padX = 24;
    const padY = 14;
    const innerW = W - padX * 2;
    const innerH = H - padY * 2;

    const coords = notes.map((n, idx) => {
      const x = notes.length === 1
        ? W / 2
        : padX + (idx / (notes.length - 1)) * innerW;
      const y = padY + (1 - (n.midi - minM) / span) * innerH;
      return { x: +x.toFixed(1), y: +y.toFixed(1), pitch: n.pitch };
    });

    const polyPoints = coords.map(c => `${c.x},${c.y}`).join(" ");
    const gridLines = [0.25, 0.5, 0.75].map(frac => {
      const gy = (padY + frac * innerH).toFixed(1);
      return `<line x1="${padX}" y1="${gy}" x2="${W - padX}" y2="${gy}" stroke="#1e293b" stroke-width="1"/>`;
    }).join("");

    const showLabels = notes.length <= 20;
    const dots = coords.map(c => {
      const lbl = showLabels
        ? `<text x="${c.x}" y="${Math.max(11, c.y - 7)}" text-anchor="middle" fill="#bae6fd" font-size="9.5" font-weight="700">${escapeHtml(c.pitch)}</text>`
        : "";
      return `<circle cx="${c.x}" cy="${c.y}" r="4" fill="#38bdf8" stroke="#0b1120" stroke-width="1.5"/>${lbl}`;
    }).join("");

    svg.innerHTML = `${gridLines}` +
      (coords.length > 1 ? `<polyline points="${polyPoints}" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>` : "") +
      dots;
  }

  function buildAlignmentDiffHtml(alignment, shift) {
    if (!Array.isArray(alignment) || !alignment.length) {
      return `<div class="tune-leaderboard-empty">No aligned notes to display.</div>`;
    }
    const shiftNote = shift === 0 ? "" : ` (transposed ${shift > 0 ? "+" : ""}${shift} st)`;
    const cells = alignment.map(step => {
      const cls = `tune-diff-cell tune-diff-${step.type}`;
      let top = "--";
      let sub = "";
      let title = "";

      if (step.type === "exact") {
        top = step.targetPitch;
        sub = shift === 0 ? "✓ exact" : `✓ ${step.playedPitch}`;
        title = `Exact match at Bar ${step.targetMeasure || "?"}${shiftNote}`;
      } else if (step.type === "close") {
        const sign = step.semitoneError > 0 ? "+" : "";
        top = step.targetPitch;
        sub = `${step.playedPitch} (${sign}${step.semitoneError}st)`;
        title = `Close note (${sign}${step.semitoneError} semitones from ${step.targetPitch})`;
      } else if (step.type === "wrong") {
        top = step.targetPitch;
        sub = `✗ ${step.playedPitch}`;
        title = `Played ${step.playedPitch}, expected ${step.targetPitch}${shiftNote}`;
      } else if (step.type === "missed") {
        top = step.targetPitch;
        sub = "skipped";
        title = `Skipped target note ${step.targetPitch} (Bar ${step.targetMeasure || "?"})`;
      } else if (step.type === "extra") {
        top = `+${step.playedPitch}`;
        sub = "extra";
        title = `Extra played note ${step.playedPitch}`;
      }

      const lyricHtml = step.targetLyric
        ? `<span class="diff-lyric">${escapeHtml(step.targetLyric)}</span>`
        : "";

      return `<div class="${cls}" title="${escapeHtml(title)}">` +
        `<span class="diff-target">${escapeHtml(top)}</span>` +
        `<span class="diff-played">${escapeHtml(sub)}</span>` +
        `${lyricHtml}</div>`;
    }).join("");

    return `
      <div class="tune-diff-heading">
        <span>🎼 Note-by-Note Alignment Diff</span>
        <div class="tune-diff-legend">
          <span>🟢 Exact</span>
          <span>🟡 Close (±1–2st)</span>
          <span>🔴 Wrong</span>
          <span>⬜ Skipped</span>
          <span>🔵 Extra</span>
        </div>
      </div>
      <div class="tune-diff-strip">${cells}</div>
    `;
  }

  function buildMetricsGridHtml(result) {
    const rhythmDisplay = !state.includeRhythm
      ? "Off"
      : (result.rhythmAvailable && typeof result.rhythmScore === "number"
        ? `${result.rhythmScore}%${result.estimatedBpm ? ` (~${result.estimatedBpm} BPM)` : ""}`
        : "Need 3+ notes");
    const keyDisplay = result.keyBonus > 0
      ? `+${result.keyBonus} Bonus`
      : (result.transpositionShift === 0 ? "Exact" : `${result.transpositionShift > 0 ? "+" : ""}${result.transpositionShift} st`);

    const notesSrc = state.subMode === "recall" ? state.recallNotes : state.freeNotes;
    const vocalNotes = notesSrc.filter(n => typeof n.vocalAbsCents === "number");
    const avgVocalCents = vocalNotes.length
      ? +(vocalNotes.reduce((s, n) => s + n.vocalAbsCents, 0) / vocalNotes.length).toFixed(1)
      : null;

    return `
      <div class="tune-metrics-grid">
        <div class="tune-metric-box">
          <span class="tune-metric-label">Melody Match</span>
          <span class="tune-metric-val">${result.melodyScore}%</span>
        </div>
        <div class="tune-metric-box">
          <span class="tune-metric-label">Intervals</span>
          <span class="tune-metric-val">${result.intervalScore}%</span>
        </div>
        <div class="tune-metric-box">
          <span class="tune-metric-label">Rhythm</span>
          <span class="tune-metric-val">${escapeHtml(rhythmDisplay)}</span>
        </div>
        <div class="tune-metric-box">
          <span class="tune-metric-label">${avgVocalCents !== null ? "Vocal Tuning" : "Key Bonus"}</span>
          <span class="tune-metric-val">${escapeHtml(avgVocalCents !== null ? `±${avgVocalCents}¢` : keyDisplay)}</span>
        </div>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // FREE TUNE MATCHER LOGIC & UI
  // --------------------------------------------------------------------------

  function updateFreeMatcherAnalysis() {
    const MT = global.MusicTheory;
    const countBadge = document.getElementById("tuneFreeNoteCountBadge");
    if (countBadge) {
      countBadge.textContent = `${state.freeNotes.length} note${state.freeNotes.length === 1 ? "" : "s"} played`;
    }

    renderNoteRibbon(
      document.getElementById("tuneFreeNoteRibbon"),
      state.freeNotes,
      "Play 3+ notes on your MIDI keyboard or the on-screen piano dock below to start matching against all 80+ catalog songs…"
    );
    renderFreeContourSvg();

    const confNote = document.getElementById("tuneMatchConfidenceNote");
    if (state.freeNotes.length < 3 || !MT || typeof MT.rankMatchingSongs !== "function") {
      state.freeResults = [];
      state.selectedMatchSongId = null;
      if (confNote) {
        confNote.textContent = state.freeNotes.length === 0
          ? "Waiting for notes…"
          : `Play ${3 - state.freeNotes.length} more note${3 - state.freeNotes.length === 1 ? "" : "s"} to match…`;
      }
      renderFreeLeaderboard();
      renderFreeSpotlight();
      return;
    }

    state.freeResults = MT.rankMatchingSongs(state.freeNotes, getSongs(), {
      limit: 8,
      strictKey: state.strictKey,
      includeRhythm: state.includeRhythm
    });

    // Keep user's manually clicked match if it's still in top 8, otherwise spotlight #1
    if (!state.selectedMatchSongId || !state.freeResults.some(r => r.songId === state.selectedMatchSongId)) {
      state.selectedMatchSongId = state.freeResults[0] ? state.freeResults[0].songId : null;
    }

    if (confNote) {
      confNote.textContent = state.freeNotes.length < 5
        ? "Early estimate — play 5+ notes for full confidence"
        : `Ranked across ${getSongs().length} songs`;
    }

    renderFreeLeaderboard();
    renderFreeSpotlight();
  }

  function renderFreeLeaderboard() {
    const listEl = document.getElementById("tuneLeaderboardList");
    if (!listEl) return;

    // Highlight current top match inside the visible catalog browser too
    renderTuneCatalog();

    if (!state.freeResults.length) {
      listEl.innerHTML = `<div class="tune-leaderboard-empty">Matches will appear here as soon as you play at least 3 notes.</div>`;
      return;
    }

    listEl.innerHTML = state.freeResults.map((res, idx) => {
      const isSelected = res.songId === state.selectedMatchSongId;
      const gradeCls = `tune-grade-${res.grade}`;
      const subParts = [res.transpositionLabel];
      if (res.matchedMeasureRange) subParts.push(res.matchedMeasureRange);
      if (res.category) subParts.push(res.category);

      return `
        <button type="button" class="tune-match-row${isSelected ? " is-selected" : ""}" data-match-song-id="${escapeHtml(res.songId)}">
          <span class="tune-match-rank">#${idx + 1}</span>
          <div class="tune-match-info">
            <div class="tune-match-title">${escapeHtml(res.title)}</div>
            <div class="tune-match-sub">${escapeHtml(subParts.join(" • "))}</div>
          </div>
          <span class="tune-match-score-pill ${gradeCls}">${res.overallScore}%</span>
        </button>
      `;
    }).join("");

    listEl.querySelectorAll(".tune-match-row").forEach(btn => {
      btn.addEventListener("click", () => {
        state.selectedMatchSongId = btn.dataset.matchSongId;
        renderFreeLeaderboard();
        renderFreeSpotlight();
      });
    });
  }

  function renderFreeSpotlight() {
    const cardEl = document.getElementById("tuneSpotlightCard");
    if (!cardEl) return;

    const match = state.freeResults.find(r => r.songId === state.selectedMatchSongId) || state.freeResults[0];
    if (!match) {
      cardEl.innerHTML = `
        <div class="tune-empty-state">
          <div class="tune-empty-icon">🎹</div>
          <h3>Play a melody to discover your closest match</h3>
          <p>Try playing a recognizable hook — like <strong>Ode to Joy</strong> (<code>E4 E4 F4 G4 G4 F4 E4 D4</code>), <strong>Mary Had a Little Lamb</strong>, or <strong>Jingle Bells</strong> — in <em>any</em> key or octave!</p>
        </div>
      `;
      return;
    }

    const isExactKey = match.keyMatchType === "exact_pitch" || match.keyMatchType === "exact_key_octave";
    const keyPillText = match.keyBonus > 0
      ? `🎯 ${match.transpositionLabel} (+${match.keyBonus} bonus)`
      : `🔄 ${match.transpositionLabel}`;

    cardEl.innerHTML = `
      <div class="tune-spotlight-head">
        <div class="tune-spotlight-title-wrap">
          <h3>${escapeHtml(match.title)}</h3>
          <div class="tune-spotlight-meta">
            ${match.category ? `<span>${escapeHtml(match.category)}</span>` : ""}
            ${match.matchedMeasureRange ? `<span>• Matched ${escapeHtml(match.matchedMeasureRange)}</span>` : ""}
            <span class="tune-key-pill${isExactKey ? " is-exact" : ""}">${escapeHtml(keyPillText)}</span>
          </div>
        </div>
        <div class="tune-score-cluster">
          <div class="tune-grade-circle tune-grade-${escapeHtml(match.grade)}">${escapeHtml(match.grade)}</div>
          <div>
            <div class="tune-score-big">${match.overallScore}%</div>
            <div class="tune-score-sub">Closeness</div>
          </div>
        </div>
      </div>

      <div class="tune-verdict-line">${escapeHtml(match.verdict)}</div>

      ${buildMetricsGridHtml(match)}
      ${buildAlignmentDiffHtml(match.alignment, match.transpositionShift)}

      <div class="tune-spotlight-actions">
        <button type="button" class="play-btn tune-action-hear-match" data-song-id="${escapeHtml(match.songId)}">🔊 Hear Matched Phrase</button>
        <button type="button" class="range-shift-btn tune-action-sing-song" data-song-id="${escapeHtml(match.songId)}">🎤 Sing in Vocal Studio</button>
        <button type="button" class="range-shift-btn tune-action-test-song" data-song-id="${escapeHtml(match.songId)}">🧪 Test Me on This Song</button>
        <button type="button" class="range-shift-btn tune-action-open-rep" data-song-id="${escapeHtml(match.songId)}">🎼 Practice in Repertoire</button>
      </div>
    `;

    cardEl.querySelector(".tune-action-hear-match")?.addEventListener("click", () => {
      const song = findSongById(match.songId);
      if (!song || !global.MusicTheory) return;
      const fullSeq = global.MusicTheory.extractSongMelodySequence(song);
      const slice = fullSeq.slice(match.matchedStartIndex, Math.min(fullSeq.length, match.matchedEndIndex + 1));
      playSequenceAudition(slice.length ? slice : fullSeq.slice(0, 12), { bpm: song.tempo || 100 });
    });

    cardEl.querySelector(".tune-action-sing-song")?.addEventListener("click", () => {
      if (typeof window.openSongInVocalStudio === "function") {
        window.openSongInVocalStudio(match.songId);
      }
    });

    cardEl.querySelector(".tune-action-test-song")?.addEventListener("click", () => {
      jumpToRecallWithSong(match.songId);
    });

    cardEl.querySelector(".tune-action-open-rep")?.addEventListener("click", () => {
      openSongInRepertoire(match.songId);
    });
  }

  function stopQuietWatcher() {
    if (state.quietPollTimer !== null) {
      clearInterval(state.quietPollTimer);
      state.quietPollTimer = null;
    }
  }

  function startQuietWatcher() {
    stopQuietWatcher();
    if (!state.autoResetQuietMs || state.autoResetQuietMs <= 0) return;
    if (typeof setInterval !== "function") return;
    state.quietPollTimer = setInterval(() => {
      const now = (typeof performance !== "undefined" && typeof performance.now === "function")
        ? performance.now()
        : Date.now();
      checkQuietAutoReset(now);
    }, 120);
  }

  function updateQuietBadgeUI(text) {
    const badge = document.getElementById("tuneQuietStatusBadge");
    if (!badge) return;
    if (!text) {
      badge.style.display = "none";
      badge.textContent = "";
    } else {
      badge.style.display = "inline-flex";
      badge.textContent = text;
    }
  }

  /**
   * Checks whether sufficient quiet has elapsed after playing/singing in Free Tune Matcher.
   * - When >= 3 notes were played/sung: locks & highlights the found songs and arms
   *   auto-reset so the very next note starts a brand-new song search automatically!
   * - When 1-2 stray notes were played/sung: clears them cleanly.
   */
  function checkQuietAutoReset(nowMs) {
    const now = typeof nowMs === "number" && isFinite(nowMs)
      ? nowMs
      : ((typeof performance !== "undefined" && typeof performance.now === "function") ? performance.now() : Date.now());

    if (
      state.subMode !== "free" ||
      !state.freeListening ||
      !state.autoResetQuietMs ||
      state.autoResetQuietMs <= 0 ||
      state.freePendingAutoReset ||
      !state.freeNotes.length ||
      state.freeLastActivityMs === null
    ) {
      if (!state.freePendingAutoReset) updateQuietBadgeUI("");
      return false;
    }

    const quietElapsed = now - state.freeLastActivityMs;
    if (quietElapsed >= state.autoResetQuietMs) {
      stopQuietWatcher();
      if (state.freeNotes.length >= 3) {
        updateFreeMatcherAnalysis();
        state.freePendingAutoReset = true;
        if (state.micActive && state.micAudio && state.micAudio.isRecordingVoice) {
          state.micAudio.stopVoiceRecording();
        }
        updateFreePauseUI();
        updateQuietBadgeUI("✨ Ready for next tune");
      } else {
        // Clear stray 1-2 note taps after quiet
        state.freeNotes = [];
        state.freeResults = [];
        state.selectedMatchSongId = null;
        state.freeLastActivityMs = null;
        if (state.micSegmenter) state.micSegmenter.reset();
        updateFreePauseUI();
        updateQuietBadgeUI("");
        updateFreeMatcherAnalysis();
      }
      return true;
    }

    if (quietElapsed >= 450) {
      const remSec = Math.max(0.1, (state.autoResetQuietMs - quietElapsed) / 1000).toFixed(1);
      updateQuietBadgeUI(
        state.freeNotes.length >= 3
          ? `⏳ Locking match in ${remSec}s…`
          : `⏳ Auto-clearing in ${remSec}s…`
      );
    } else {
      updateQuietBadgeUI("");
    }
    return false;
  }

  // --------------------------------------------------------------------------
  // VISIBLE SONG CATALOG BROWSER INSIDE TUNE TEST
  // --------------------------------------------------------------------------

  function populateTuneCatalogCategories() {
    const catSelect = document.getElementById("tuneCatalogCategorySelect");
    if (!catSelect) return;
    const cats = Array.from(new Set(getSongs().map(s => s.category || "Other")));
    catSelect.innerHTML = `<option value="all">All Categories (${getSongs().length})</option>` +
      cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    catSelect.value = state.catalogCategory;
  }

  function renderTuneCatalog() {
    const gridEl = document.getElementById("tuneCatalogGrid");
    const countEl = document.getElementById("tuneCatalogCountBadge");
    if (!gridEl) return;

    const MT = global.MusicTheory;
    const query = (state.catalogSearch || "").trim().toLowerCase();
    const catFilter = state.catalogCategory || "all";
    const topMatchId = state.freeResults[0] ? state.freeResults[0].songId : null;

    const filtered = getSongs().filter(song => {
      if (!song) return false;
      if (catFilter !== "all" && (song.category || "Other") !== catFilter) return false;
      if (!query) return true;
      const hay = `${song.title || ""} ${song.category || ""} ${song.lyrics || ""}`.toLowerCase();
      return hay.includes(query);
    });

    if (countEl) {
      countEl.textContent = `${filtered.length} song${filtered.length === 1 ? "" : "s"}`;
    }

    if (!filtered.length) {
      gridEl.innerHTML = `<div class="tune-leaderboard-empty">No catalog songs match “${escapeHtml(state.catalogSearch)}”.</div>`;
      return;
    }

    gridEl.innerHTML = filtered.map(song => {
      const seq = MT && typeof MT.extractSongMelodySequence === "function"
        ? MT.extractSongMelodySequence(song)
        : [];
      const hookNotes = seq.slice(0, 8).map(n => n.pitch).join(" ");
      const lyricWords = seq.map(n => n.lyric).filter(Boolean).slice(0, 7).join(" ");
      const isTop = topMatchId && song.id === topMatchId;

      return `
        <div class="tune-catalog-item${isTop ? " is-top-match" : ""}">
          <div class="tune-catalog-item-head">
            <span class="tune-catalog-item-title">${isTop ? "🏆 " : ""}${escapeHtml(song.title)}</span>
            <span class="tune-catalog-item-cat">${escapeHtml(song.category || "Song")}</span>
          </div>
          ${hookNotes ? `<div class="tune-catalog-notes" title="Opening melody notes">${escapeHtml(hookNotes)}${seq.length > 8 ? " …" : ""}</div>` : ""}
          ${lyricWords ? `<div class="tune-catalog-lyrics">“${escapeHtml(lyricWords)}…”</div>` : ""}
          <div class="tune-catalog-item-actions">
            <button type="button" class="tune-catalog-mini-btn tune-cat-hear" data-cat-song-id="${escapeHtml(song.id)}">🔊 Hear Hook</button>
            <button type="button" class="tune-catalog-mini-btn tune-cat-test" data-cat-song-id="${escapeHtml(song.id)}">🧪 Test Me</button>
            <button type="button" class="tune-catalog-mini-btn tune-cat-sing" data-cat-song-id="${escapeHtml(song.id)}">🎤 Sing</button>
            <button type="button" class="tune-catalog-mini-btn tune-cat-rep" data-cat-song-id="${escapeHtml(song.id)}">🎼 Sheet</button>
          </div>
        </div>
      `;
    }).join("");

    gridEl.querySelectorAll(".tune-cat-hear").forEach(btn => {
      btn.addEventListener("click", () => {
        const song = findSongById(btn.dataset.catSongId);
        if (!song || !MT) return;
        const phrase = MT.extractSongPhrase(song, "opening_4");
        playSequenceAudition(phrase.notes, { bpm: song.tempo || 100 });
      });
    });

    gridEl.querySelectorAll(".tune-cat-test").forEach(btn => {
      btn.addEventListener("click", () => {
        jumpToRecallWithSong(btn.dataset.catSongId);
      });
    });

    gridEl.querySelectorAll(".tune-cat-sing").forEach(btn => {
      btn.addEventListener("click", () => {
        if (typeof window.openSongInVocalStudio === "function") {
          window.openSongInVocalStudio(btn.dataset.catSongId);
        }
      });
    });

    gridEl.querySelectorAll(".tune-cat-rep").forEach(btn => {
      btn.addEventListener("click", () => {
        openSongInRepertoire(btn.dataset.catSongId);
      });
    });
  }

  function updateFreePauseUI() {
    const pill = document.getElementById("tuneFreeStatusPill");
    const btn = document.getElementById("tuneFreePauseBtn");
    if (pill) {
      pill.classList.toggle("is-listening", state.freeListening && !state.freePendingAutoReset);
      pill.classList.toggle("is-paused", !state.freeListening);
      pill.classList.toggle("is-found", state.freeListening && state.freePendingAutoReset);
      if (!state.freeListening) {
        pill.textContent = "⏸ Capture Paused — click Resume to keep adding notes";
      } else if (state.freePendingAutoReset) {
        const top = state.freeResults[0];
        pill.textContent = top
          ? `✅ Found: ${top.title} (${top.overallScore}%) — sing/play a new tune to reset!`
          : "✅ Tune complete — sing or play a new tune to auto-reset!";
      } else {
        pill.textContent = "🎙️ Listening — play or sing notes!";
      }
    }
    if (btn) {
      btn.textContent = state.freeListening ? "⏸ Pause" : "▶ Resume";
    }
  }

  function toggleFreePause() {
    state.freeListening = !state.freeListening;
    if (!state.freeListening) {
      stopQuietWatcher();
      updateQuietBadgeUI("");
    } else if (state.freeNotes.length && !state.freePendingAutoReset) {
      state.freeLastActivityMs = (typeof performance !== "undefined" && typeof performance.now === "function") ? performance.now() : Date.now();
      startQuietWatcher();
    }
    updateFreePauseUI();
  }

  function clearFreeNotes() {
    stopAudition();
    stopQuietWatcher();
    state.freeNotes = [];
    state.freeResults = [];
    state.selectedMatchSongId = null;
    state.freeListening = true;
    state.freePendingAutoReset = false;
    state.freeLastActivityMs = null;
    updateQuietBadgeUI("");
    if (state.micSegmenter) state.micSegmenter.reset();
    if (state.micActive && state.micAudio) state.micAudio.startVoiceRecording();
    updateFreePauseUI();
    updateFreeMatcherAnalysis();
  }

  function undoFreeNote() {
    if (!state.freeNotes.length) return;
    state.freeNotes.pop();
    updateFreeMatcherAnalysis();
  }

  // --------------------------------------------------------------------------
  // RECALL TEST LOGIC & UI
  // --------------------------------------------------------------------------

  function getFilteredRecallSongs() {
    const all = getSongs();
    if (!state.recallCategory || state.recallCategory === "all") return all;
    return all.filter(s => (s.category || "Other") === state.recallCategory);
  }

  function populateRecallCategories() {
    const catSelect = document.getElementById("tuneRecallCategorySelect");
    if (!catSelect) return;
    const cats = Array.from(new Set(getSongs().map(s => s.category || "Other")));
    catSelect.innerHTML = `<option value="all">All Catalog Songs (${getSongs().length})</option>` +
      cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    catSelect.value = state.recallCategory;
  }

  function populateRecallSongDropdown() {
    const songSelect = document.getElementById("tuneRecallSongSelect");
    if (!songSelect) return;
    const filtered = getFilteredRecallSongs();
    songSelect.innerHTML = filtered.map(s =>
      `<option value="${escapeHtml(s.id)}">${escapeHtml(s.title)} (${escapeHtml(s.category || "Song")})</option>`
    ).join("");

    if (!filtered.length) {
      state.recallSongId = null;
      return;
    }
    if (!state.recallSongId || !filtered.some(s => s.id === state.recallSongId)) {
      // Default to Ode to Joy if present, else first song
      const preferred = filtered.find(s => s.id === "ode-to-joy") || filtered[0];
      state.recallSongId = preferred.id;
    }
    songSelect.value = state.recallSongId;
  }

  function getCurrentRecallPhrase() {
    const song = findSongById(state.recallSongId);
    if (!song || !global.MusicTheory || typeof global.MusicTheory.extractSongPhrase !== "function") {
      return { song: null, phrase: { notes: [], measureCount: 0, totalMeasures: 0, startPitch: null, bpm: 100 } };
    }
    return {
      song,
      phrase: global.MusicTheory.extractSongPhrase(song, state.recallScope)
    };
  }

  function selectRecallSong(songId) {
    stopAudition();
    state.recallSongId = songId;
    state.recallNotes = [];
    state.recallLastReport = null;
    state.recallHintShown = false;

    const songSelect = document.getElementById("tuneRecallSongSelect");
    if (songSelect && songSelect.value !== songId) {
      songSelect.value = songId;
    }
    renderRecallStage();
  }

  function pickRandomRecallSong() {
    const pool = getFilteredRecallSongs();
    if (!pool.length) return;
    const candidates = pool.length > 1 ? pool.filter(s => s.id !== state.recallSongId) : pool;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    if (picked) selectRecallSong(picked.id);
  }

  function resetRecallAttempt() {
    stopAudition();
    state.recallNotes = [];
    state.recallLastReport = null;
    state.recallHintShown = false;
    if (state.micSegmenter) state.micSegmenter.reset();
    if (state.micActive && state.micAudio) state.micAudio.startVoiceRecording();
    renderRecallStage();
  }

  function undoRecallNote() {
    if (!state.recallNotes.length) return;
    state.recallNotes.pop();
    renderRecallStage();
  }

  function showRecallStartHint() {
    const { phrase } = getCurrentRecallPhrase();
    if (!phrase || !phrase.startPitch) return;
    state.recallHintShown = true;
    const banner = document.getElementById("tuneRecallHintBanner");
    if (banner) {
      banner.style.display = "block";
      banner.textContent = `💡 Starting Note Hint: This phrase begins on ${phrase.startPitch} (the first note is lit on the piano dock!).`;
    }
    if (typeof highlightPlaybackKey === "function") {
      highlightPlaybackKey(phrase.startPitch, "rh", 1600);
    }
    if (typeof playTone === "function" && global.MusicTheory && phrase.startMidi !== null) {
      if (typeof isSynthAudioEnabled !== "function" || isSynthAudioEnabled()) {
        if (typeof initAudio === "function") initAudio();
        playTone(global.MusicTheory.midiToFreq(phrase.startMidi), 0.5, 80, "rh");
      }
    }
  }

  function previewRecallTarget() {
    const { song, phrase } = getCurrentRecallPhrase();
    if (!song || !phrase.notes.length) return;
    playSequenceAudition(phrase.notes, { bpm: song.tempo || 100 });
  }

  function renderRecallStage() {
    const { song, phrase } = getCurrentRecallPhrase();
    const titleEl = document.getElementById("tuneRecallTargetTitle");
    const metaEl = document.getElementById("tuneRecallTargetMeta");
    const progTextEl = document.getElementById("tuneRecallProgressText");
    const progFillEl = document.getElementById("tuneRecallProgressFill");
    const bestEl = document.getElementById("tuneRecallBestBadge");
    const hintBanner = document.getElementById("tuneRecallHintBanner");
    const reportCard = document.getElementById("tuneRecallReportCard");

    const targetLen = phrase.notes.length;
    const playedLen = state.recallNotes.length;

    if (titleEl) {
      titleEl.textContent = song ? song.title : "Select a song to begin";
    }
    if (metaEl) {
      metaEl.textContent = song
        ? `${song.category || "Repertoire"} • Testing Bars 1–${phrase.measureCount} (${targetLen} melody notes, ${song.tempo || 100} BPM) — sheet music hidden!`
        : "Pick a song to test your memory.";
    }
    if (progTextEl) {
      progTextEl.textContent = `${playedLen} / ${targetLen} notes`;
    }
    if (progFillEl) {
      const pct = targetLen > 0 ? Math.min(100, Math.round((playedLen / targetLen) * 100)) : 0;
      progFillEl.style.width = `${pct}%`;
    }
    if (bestEl) {
      const hist = loadHistoryData();
      const best = song && typeof hist.bestBySong[song.id] === "number" ? hist.bestBySong[song.id] : null;
      bestEl.textContent = best !== null ? `Best: ${best}%` : "Best: --";
    }
    if (hintBanner && !state.recallHintShown) {
      hintBanner.style.display = "none";
    }

    renderNoteRibbon(
      document.getElementById("tuneRecallNoteRibbon"),
      state.recallNotes,
      "Start playing on your piano or MIDI keyboard when ready — then click “Finish & Grade Test”!"
    );

    if (reportCard) {
      if (!state.recallLastReport) {
        reportCard.style.display = "none";
        reportCard.innerHTML = "";
      } else {
        renderRecallReportCard(state.recallLastReport);
      }
    }
  }

  function gradeRecallAttempt() {
    const MT = global.MusicTheory;
    const { song, phrase } = getCurrentRecallPhrase();
    if (!song || !phrase.notes.length || !MT || typeof MT.compareMelodyToSong !== "function") return null;

    if (!state.recallNotes.length) {
      const reportCard = document.getElementById("tuneRecallReportCard");
      if (reportCard) {
        reportCard.style.display = "block";
        reportCard.innerHTML = `<div class="tune-verdict-line">Play at least a few notes of <strong>${escapeHtml(song.title)}</strong> on your keyboard first, then click <strong>Finish &amp; Grade Test</strong>!</div>`;
      }
      return null;
    }

    const report = MT.compareMelodyToSong(state.recallNotes, phrase.notes, {
      strictKey: state.strictKey,
      includeRhythm: state.includeRhythm,
      alignmentMode: "global"
    });
    report.songId = song.id;
    report.title = song.title;
    report.category = song.category || "";
    report.scope = state.recallScope;
    report.measureCount = phrase.measureCount;

    const saved = recordRecallResult(song, state.recallScope, report);
    report.isNewBest = saved.isNewBest;

    state.recallLastReport = report;
    renderRecallStage();
    renderHistoryList();
    return report;
  }

  function renderRecallReportCard(report) {
    const card = document.getElementById("tuneRecallReportCard");
    if (!card || !report) return;
    card.style.display = "block";

    const isExactKey = report.keyMatchType === "exact_pitch" || report.keyMatchType === "exact_key_octave";
    const keyPillText = report.keyBonus > 0
      ? `🎯 ${report.transpositionLabel} (+${report.keyBonus} bonus)`
      : `🔄 ${report.transpositionLabel}`;
    const bestTag = report.isNewBest ? `<span class="tune-key-pill is-exact">🏆 New Personal Best!</span>` : "";

    card.innerHTML = `
      <div class="tune-spotlight-head">
        <div class="tune-spotlight-title-wrap">
          <h3>🧪 Test Report: ${escapeHtml(report.title)}</h3>
          <div class="tune-spotlight-meta">
            <span>Bars 1–${report.measureCount || "?"}</span>
            <span>• ${report.exactCount} exact, ${report.closeCount} close, ${report.wrongCount} wrong, ${report.missedCount} skipped</span>
            <span class="tune-key-pill${isExactKey ? " is-exact" : ""}">${escapeHtml(keyPillText)}</span>
            ${bestTag}
          </div>
        </div>
        <div class="tune-score-cluster">
          <div class="tune-grade-circle tune-grade-${escapeHtml(report.grade)}">${escapeHtml(report.grade)}</div>
          <div>
            <div class="tune-score-big">${report.overallScore}%</div>
            <div class="tune-score-sub">Test Score</div>
          </div>
        </div>
      </div>

      <div class="tune-verdict-line">${escapeHtml(report.verdict)}</div>

      ${buildMetricsGridHtml(report)}
      ${buildAlignmentDiffHtml(report.alignment, report.transpositionShift)}

      <div class="tune-spotlight-actions">
        <button type="button" class="play-btn tune-report-hear-mine">🔊 Hear Your Take</button>
        <button type="button" class="range-shift-btn tune-report-hear-real">🎵 Hear Real Song</button>
        <button type="button" class="range-shift-btn tune-report-retest">🔄 Retest Same Song</button>
        <button type="button" class="range-shift-btn tune-report-next-random">🎲 Next Random Song</button>
        <button type="button" class="range-shift-btn tune-report-open-rep">🎼 Practice in Repertoire</button>
      </div>
    `;

    card.querySelector(".tune-report-hear-mine")?.addEventListener("click", () => {
      playSequenceAudition(state.recallNotes, { useTimestamps: true });
    });
    card.querySelector(".tune-report-hear-real")?.addEventListener("click", () => {
      previewRecallTarget();
    });
    card.querySelector(".tune-report-retest")?.addEventListener("click", () => {
      resetRecallAttempt();
    });
    card.querySelector(".tune-report-next-random")?.addEventListener("click", () => {
      pickRandomRecallSong();
    });
    card.querySelector(".tune-report-open-rep")?.addEventListener("click", () => {
      openSongInRepertoire(report.songId);
    });
  }

  function renderHistoryList() {
    const listEl = document.getElementById("tuneHistoryList");
    if (!listEl) return;
    const hist = loadHistoryData();
    if (!hist.entries.length) {
      listEl.innerHTML = `<div class="tune-leaderboard-empty">No completed recall tests yet — finish a test above to track your accuracy!</div>`;
      return;
    }

    const scopeLabels = {
      opening_4: "4 Bars",
      opening_8: "8 Bars",
      full: "Full Song"
    };

    listEl.innerHTML = hist.entries.map(entry => {
      const gradeCls = `tune-grade-${entry.grade || "D"}`;
      const scopeTxt = scopeLabels[entry.scope] || entry.scope;
      return `
        <div class="tune-history-row">
          <div class="tune-history-main">
            <span class="tune-history-grade ${gradeCls}">${escapeHtml(entry.grade)} • ${entry.overallScore}%</span>
            <strong>${escapeHtml(entry.title)}</strong>
          </div>
          <div class="tune-history-meta">
            ${escapeHtml(scopeTxt)} • Melody ${entry.melodyScore}% • ${escapeHtml(entry.transpositionLabel || "Exact Key")}
          </div>
        </div>
      `;
    }).join("");
  }

  // --------------------------------------------------------------------------
  // SUB-MODE & INPUT HANDLING
  // --------------------------------------------------------------------------

  function setSubMode(mode) {
    stopAudition();
    stopQuietWatcher();
    state.subMode = mode === "recall" ? "recall" : "free";

    const freeBtn = document.getElementById("tuneTabFreeBtn");
    const recallBtn = document.getElementById("tuneTabRecallBtn");
    const freeSec = document.getElementById("tuneFreeSection");
    const recallSec = document.getElementById("tuneRecallSection");

    const isFree = state.subMode === "free";
    if (freeBtn) {
      freeBtn.classList.toggle("active", isFree);
      freeBtn.setAttribute("aria-selected", String(isFree));
    }
    if (recallBtn) {
      recallBtn.classList.toggle("active", !isFree);
      recallBtn.setAttribute("aria-selected", String(!isFree));
    }
    if (freeSec) freeSec.classList.toggle("active", isFree);
    if (recallSec) recallSec.classList.toggle("active", !isFree);

    if (!isFree) {
      renderRecallStage();
      renderHistoryList();
    } else {
      updateFreeMatcherAnalysis();
    }
  }

  // --------------------------------------------------------------------------
  // SINGING / HUMMING MICROPHONE INPUT (Powered by VocalStudio DSP)
  // --------------------------------------------------------------------------

  function showVocalError(msg) {
    const el = document.getElementById("tuneVocalErrorBanner");
    if (!el) return;
    if (!msg) {
      el.style.display = "none";
      el.textContent = "";
    } else {
      el.style.display = "block";
      el.textContent = msg;
    }
  }

  function updateMicToggleUI() {
    const btn = document.getElementById("tuneMicToggleBtn");
    const monitor = document.getElementById("tuneVocalMonitorBar");
    if (btn) {
      btn.classList.toggle("is-mic-live", state.micActive);
      btn.textContent = state.micActive ? "🔴 Stop Singing Mic" : "🎙️ Sing / Hum (Mic)";
    }
    if (monitor) {
      monitor.style.display = state.micActive ? "flex" : "none";
    }
  }

  function ensureVocalPipeline() {
    const mods = global.VocalStudioModules;
    if (!mods || !mods.PitchEngine) return false;
    if (!state.micTracker) {
      state.micTracker = new mods.PitchEngine.VocalPitchTracker({ rmsGate: 0.005 });
    }
    if (!state.micSegmenter) {
      state.micSegmenter = new mods.PitchEngine.VocalNoteSegmenter({ minNoteMs: 110 });
    }
    if (!state.micAudio && mods.VocalAudio && mods.VocalAudio.VocalAudioEngine) {
      state.micAudio = new mods.VocalAudio.VocalAudioEngine();
      state.micAudio.setMicGain(state.micBoost);
    }
    return true;
  }

  function ingestVocalTelemetry(telemetry) {
    if (!ensureVocalPipeline()) return null;
    const nowMs = (telemetry && typeof telemetry.timestampMs === "number") ? telemetry.timestampMs : Date.now();

    const noteEl = document.getElementById("tuneVocalLiveNote");
    const centsEl = document.getElementById("tuneVocalLiveCents");
    const levelFill = document.getElementById("tuneVocalLevelFill");
    const lockFill = document.getElementById("tuneVocalLockFill");

    if (levelFill) {
      const pct = telemetry && telemetry.rms ? Math.min(100, Math.round(telemetry.rms * 500)) : 0;
      levelFill.style.width = `${pct}%`;
    }

    if (telemetry && telemetry.voiced && telemetry.centerNoteInfo) {
      if (noteEl) noteEl.textContent = telemetry.centerNoteInfo.pitch;
      if (centsEl) {
        const c = telemetry.centerNoteInfo.cents;
        centsEl.textContent = `${c > 0 ? "+" : ""}${c.toFixed(0)}¢`;
      }
    } else {
      if (noteEl) noteEl.textContent = "--";
      if (centsEl) centsEl.textContent = "-- ¢";
    }

    const committed = state.micSegmenter.process(telemetry);
    if (lockFill) {
      const p = committed ? 1 : state.micSegmenter.getPendingProgress(nowMs);
      lockFill.style.width = `${Math.round(p * 100)}%`;
    }

    // While actively holding a sung note, keep quiet timer fresh so long notes never auto-reset mid-hold
    if (telemetry && telemetry.voiced && state.subMode === "free" && state.freeNotes.length && !state.freePendingAutoReset) {
      state.freeLastActivityMs = nowMs;
    }

    if (committed && committed.pitch) {
      handleNoteInput(committed.pitch, committed.timeMs, {
        vocalCents: committed.avgCents,
        vocalAbsCents: committed.avgAbsCents,
        source: "voice"
      });
    } else if (state.subMode === "free" && state.freeNotes.length && !state.freePendingAutoReset) {
      checkQuietAutoReset(nowMs);
    }
    return committed;
  }

  function micTickLoop(nowMs) {
    if (!state.micActive || !state.micAudio || !state.micTracker) return;
    const read = state.micAudio.readMicBuffer();
    if (read) {
      const telemetry = state.micTracker.processFrame(read.buffer, read.sampleRate, nowMs);
      ingestVocalTelemetry(telemetry);
    }
    if (typeof requestAnimationFrame === "function") {
      state.micRafId = requestAnimationFrame(micTickLoop);
    }
  }

  async function startMic() {
    if (!ensureVocalPipeline() || !state.micAudio) {
      showVocalError("Vocal microphone engine is unavailable. Reload the page to initialize Vocal Studio DSP.");
      return false;
    }
    try {
      showVocalError("");
      await state.micAudio.startMicrophone({ rawMusicMode: true });
      state.micAudio.setMicGain(state.micBoost);
      state.micTracker.reset();
      state.micSegmenter.reset();
      state.micAudio.startVoiceRecording();
      state.micActive = true;
      updateMicToggleUI();
      if (typeof requestAnimationFrame === "function") {
        state.micRafId = requestAnimationFrame(micTickLoop);
      }
      return true;
    } catch (err) {
      state.micActive = false;
      updateMicToggleUI();
      showVocalError(`Microphone error: ${err && err.message ? err.message : "Allow mic permission (localhost or HTTPS required)."}`);
      return false;
    }
  }

  function stopMic() {
    state.micActive = false;
    stopQuietWatcher();
    if (state.micRafId !== null && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(state.micRafId);
      state.micRafId = null;
    }
    if (state.micAudio) {
      state.micAudio.stopMicrophone();
    }
    if (state.micTracker) state.micTracker.reset();
    if (state.micSegmenter) state.micSegmenter.reset();
    updateMicToggleUI();
  }

  function toggleMic() {
    if (state.micActive) {
      stopMic();
      return Promise.resolve(false);
    }
    return startMic();
  }

  function handleNoteInput(pitchName, timestampMs, meta = {}) {
    if (!pitchName || !global.MusicTheory) return;
    const midi = global.MusicTheory.pitchToMidi(pitchName);
    if (typeof midi !== "number" || isNaN(midi)) return;

    const nowMs = typeof timestampMs === "number" && isFinite(timestampMs)
      ? timestampMs
      : (typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now());

    if (typeof highlightPlaybackKey === "function") {
      highlightPlaybackKey(pitchName, "rh", 240);
    }

    const noteObj = {
      midi: Math.round(midi),
      pitch: pitchName,
      timeMs: nowMs,
      vocalCents: typeof meta.vocalCents === "number" ? meta.vocalCents : null,
      vocalAbsCents: typeof meta.vocalAbsCents === "number" ? meta.vocalAbsCents : null,
      source: meta.source || "piano"
    };

    if (state.subMode === "free") {
      if (!state.freeListening) return;
      // If quiet auto-reset was armed after finding the previous tune, reset cleanly on this fresh note!
      if (state.freePendingAutoReset) {
        state.freeNotes = [];
        state.freeResults = [];
        state.selectedMatchSongId = null;
        state.freePendingAutoReset = false;
        updateQuietBadgeUI("");
        if (state.micActive && state.micAudio) state.micAudio.startVoiceRecording();
      }
      state.freeNotes.push(noteObj);
      if (state.freeNotes.length > MAX_CAPTURED_NOTES) {
        state.freeNotes.shift();
      }
      state.freeLastActivityMs = nowMs;
      updateFreePauseUI();
      startQuietWatcher();
      updateFreeMatcherAnalysis();
    } else {
      state.recallNotes.push(noteObj);
      if (state.recallNotes.length > MAX_CAPTURED_NOTES) {
        state.recallNotes.shift();
      }
      renderRecallStage();
    }
  }

  function init() {
    if (state.initialized) return;
    state.initialized = true;

    // Global matching option listeners
    document.getElementById("tuneMicToggleBtn")?.addEventListener("click", toggleMic);
    const boostSlider = document.getElementById("tuneVocalBoostSlider");
    boostSlider?.addEventListener("input", () => {
      state.micBoost = Number(boostSlider.value) / 10;
      const valEl = document.getElementById("tuneVocalBoostVal");
      if (valEl) valEl.textContent = `${state.micBoost.toFixed(1)}x`;
      if (state.micAudio) state.micAudio.setMicGain(state.micBoost);
    });
    document.getElementById("tuneHearVoiceBtn")?.addEventListener("click", () => {
      if (!state.micAudio || !state.micAudio.hasVoiceRecording()) {
        showVocalError("Sing a tune with the microphone active first to hear your recording back.");
        return;
      }
      showVocalError("");
      state.micAudio.playLastVoiceRecording();
    });
    document.getElementById("tuneDownloadVoiceBtn")?.addEventListener("click", async () => {
      if (!state.micAudio || !state.micAudio.hasVoiceRecording()) {
        showVocalError("Sing a tune with the microphone active first before downloading your recording.");
        return;
      }
      showVocalError("");
      const activeSong = state.subMode === "recall" ? findSongById(state.recallSongId) : null;
      const baseName = activeSong ? `${activeSong.title}-singing` : "tune-test-singing";
      const res = await state.micAudio.downloadLastRecording({
        mode: "voice",
        filenameBase: baseName
      });
      if (!res || !res.ok) {
        showVocalError((res && res.error) || "Unable to export singing recording.");
      }
    });

    const keyModeSelect = document.getElementById("tuneKeyModeSelect");
    keyModeSelect?.addEventListener("change", () => {
      state.strictKey = keyModeSelect.value === "exact";
      if (state.subMode === "free") {
        updateFreeMatcherAnalysis();
      } else if (state.recallLastReport && state.recallNotes.length) {
        gradeRecallAttempt();
      }
    });

    const rhythmToggle = document.getElementById("tuneIncludeRhythmToggle");
    rhythmToggle?.addEventListener("change", () => {
      state.includeRhythm = Boolean(rhythmToggle.checked);
      if (state.subMode === "free") {
        updateFreeMatcherAnalysis();
      } else if (state.recallLastReport && state.recallNotes.length) {
        gradeRecallAttempt();
      }
    });

    // Sub-mode buttons
    document.getElementById("tuneTabFreeBtn")?.addEventListener("click", () => setSubMode("free"));
    document.getElementById("tuneTabRecallBtn")?.addEventListener("click", () => setSubMode("recall"));

    // Free Tune Matcher controls
    const autoResetSel = document.getElementById("tuneAutoResetSelect");
    autoResetSel?.addEventListener("change", () => {
      state.autoResetQuietMs = Math.max(0, parseInt(autoResetSel.value, 10) || 0);
      if (state.autoResetQuietMs === 0) {
        stopQuietWatcher();
        state.freePendingAutoReset = false;
        updateQuietBadgeUI("");
        updateFreePauseUI();
      } else if (state.freeNotes.length && !state.freePendingAutoReset && state.freeListening) {
        state.freeLastActivityMs = (typeof performance !== "undefined" && typeof performance.now === "function") ? performance.now() : Date.now();
        startQuietWatcher();
      }
    });

    document.getElementById("tuneFreePauseBtn")?.addEventListener("click", toggleFreePause);
    document.getElementById("tuneFreeUndoBtn")?.addEventListener("click", undoFreeNote);
    document.getElementById("tuneFreeClearBtn")?.addEventListener("click", clearFreeNotes);
    document.getElementById("tuneFreePlayMineBtn")?.addEventListener("click", () => {
      playSequenceAudition(state.freeNotes, { useTimestamps: true });
    });

    // Visible Song Catalog browser controls
    populateTuneCatalogCategories();
    const catSearchInput = document.getElementById("tuneCatalogSearchInput");
    catSearchInput?.addEventListener("input", () => {
      state.catalogSearch = catSearchInput.value || "";
      renderTuneCatalog();
    });
    const catFilterSelect = document.getElementById("tuneCatalogCategorySelect");
    catFilterSelect?.addEventListener("change", () => {
      state.catalogCategory = catFilterSelect.value || "all";
      renderTuneCatalog();
    });
    renderTuneCatalog();

    // Recall Test controls
    populateRecallCategories();
    populateRecallSongDropdown();

    const catSelect = document.getElementById("tuneRecallCategorySelect");
    catSelect?.addEventListener("change", () => {
      state.recallCategory = catSelect.value || "all";
      populateRecallSongDropdown();
      selectRecallSong(state.recallSongId);
    });

    const songSelect = document.getElementById("tuneRecallSongSelect");
    songSelect?.addEventListener("change", () => {
      selectRecallSong(songSelect.value);
    });

    const scopeSelect = document.getElementById("tuneRecallScopeSelect");
    scopeSelect?.addEventListener("change", () => {
      state.recallScope = scopeSelect.value || "opening_4";
      resetRecallAttempt();
    });

    document.getElementById("tuneRecallRandomBtn")?.addEventListener("click", pickRandomRecallSong);
    document.getElementById("tuneRecallPreviewBtn")?.addEventListener("click", previewRecallTarget);
    document.getElementById("tuneRecallHintBtn")?.addEventListener("click", showRecallStartHint);
    document.getElementById("tuneRecallGradeBtn")?.addEventListener("click", gradeRecallAttempt);
    document.getElementById("tuneRecallUndoBtn")?.addEventListener("click", undoRecallNote);
    document.getElementById("tuneRecallResetBtn")?.addEventListener("click", resetRecallAttempt);
    document.getElementById("tuneRecallPlayMineBtn")?.addEventListener("click", () => {
      playSequenceAudition(state.recallNotes, { useTimestamps: true });
    });
    document.getElementById("tuneRecallOpenRepBtn")?.addEventListener("click", () => {
      openSongInRepertoire(state.recallSongId);
    });
    document.getElementById("tuneClearHistoryBtn")?.addEventListener("click", () => {
      saveHistoryData({ bestBySong: {}, entries: [] });
      renderRecallStage();
      renderHistoryList();
    });

    updateFreePauseUI();
    updateFreeMatcherAnalysis();
    renderRecallStage();
    renderHistoryList();
  }

  global.TuneTestLab = {
    init,
    handleNoteInput,
    setSubMode,
    toggleFreePause,
    clearFreeNotes,
    undoFreeNote,
    selectRecallSong,
    pickRandomRecallSong,
    gradeRecallAttempt,
    resetRecallAttempt,
    undoRecallNote,
    showRecallStartHint,
    previewRecallTarget,
    stopAudition,
    startMic,
    stopMic,
    toggleMic,
    ingestVocalTelemetry,
    checkQuietAutoReset,
    renderTuneCatalog,
    refreshSongs: () => {
      populateTuneCatalogCategories();
      renderTuneCatalog();
      populateRecallCategories();
      populateRecallSongDropdown();
    },
    openSongInRepertoire,
    getState: () => ({
      ...state,
      freeNotes: [...state.freeNotes],
      recallNotes: [...state.recallNotes],
      freeResults: [...state.freeResults]
    })
  };
})(typeof window !== "undefined" ? window : globalThis);
