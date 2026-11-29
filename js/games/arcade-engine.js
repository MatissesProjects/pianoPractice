// ============================================================================
// PIANO PRACTICE ARCADE — EXTENSIBLE MUSICAL GAME HOST & PLUGIN REGISTRY
// Add new games by dropping a self-contained script into js/games/<name>.js
// that calls window.PianoArcade.registerGame({ id, title, ..., createInstance }).
// ============================================================================

(function (global) {
  const registeredGames = [];
  const HIGH_SCORE_STORAGE_KEY = "piano_arcade_high_scores";

  const state = {
    initialized: false,
    activeGameId: null,
    activeInstance: null,
    isRunning: false,
    currentTarget: null,
    poolId: "c_major",
    promptMode: "staff_name", // "staff_name" | "staff_only" | "ear_only"
    difficulty: "normal",     // "easy" | "normal" | "hard"
    showKeyHint: false,
    score: 0,
    level: 1,
    streak: 0,
    attempts: 0,
    qualitySum: 0,
    perfectCount: 0
  };

  function loadHighScores() {
    try {
      const raw = localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveHighScore(gameId, score) {
    if (!gameId || typeof score !== "number" || isNaN(score)) return 0;
    const scores = loadHighScores();
    const prev = typeof scores[gameId] === "number" ? scores[gameId] : 0;
    const best = Math.max(prev, Math.round(score));
    scores[gameId] = best;
    try {
      localStorage.setItem(HIGH_SCORE_STORAGE_KEY, JSON.stringify(scores));
    } catch (e) {}
    return best;
  }

  function getHighScore(gameId) {
    const scores = loadHighScores();
    return typeof scores[gameId] === "number" ? scores[gameId] : 0;
  }

  function clearArcadeKeyHints() {
    document.querySelectorAll(".piano-key.arcade-target-hint").forEach(k => {
      k.classList.remove("arcade-target-hint");
    });
  }

  function applyArcadeKeyHint(targetNote) {
    clearArcadeKeyHints();
    if (!state.showKeyHint || !targetNote || !targetNote.pitch) return;
    if (typeof findPianoKeyElement === "function") {
      const keyEl = findPianoKeyElement(targetNote.pitch);
      if (keyEl) keyEl.classList.add("arcade-target-hint");
    }
  }

  function playArcadeSfx(type) {
    if (typeof isSynthAudioEnabled === "function" && !isSynthAudioEnabled()) return;
    if (typeof initAudio === "function") initAudio();
    if (typeof playTone !== "function") return;

    const seqs = {
      perfect:  [[523.25, 0.14, 0], [659.25, 0.16, 70], [783.99, 0.22, 140]],
      good:     [[523.25, 0.14, 0], [659.25, 0.16, 80]],
      miss:     [[220.0, 0.18, 0], [185.0, 0.24, 90]],
      bounce:   [[440.0, 0.08, 0]],
      drop:     [[392.0, 0.10, 0], [523.25, 0.12, 60]],
      lineclear:[[523.25, 0.14, 0], [659.25, 0.14, 65], [783.99, 0.14, 130], [1046.5, 0.28, 195]],
      win:      [[523.25, 0.16, 0], [659.25, 0.16, 100], [783.99, 0.16, 200], [1046.5, 0.4, 300]],
      gameover: [[392.0, 0.2, 0], [349.23, 0.2, 140], [311.13, 0.22, 280], [261.63, 0.42, 420]]
    };

    const notes = seqs[type] || seqs.good;
    notes.forEach(([freq, dur, delay]) => {
      if (delay === 0) {
        playTone(freq, dur, 78, "rh");
      } else {
        setTimeout(() => playTone(freq, dur, 78, "rh"), delay);
      }
    });
  }

  function renderArcadeTargetStaff(noteObj) {
    const svg = document.getElementById("arcadeTargetStaffSvg");
    if (!svg) return;
    svg.innerHTML = "";

    const width = 260;
    const height = 136;

    if (!noteObj || state.promptMode === "ear_only") {
      const earTxt = document.createElementNS("http://www.w3.org/2000/svg", "text");
      earTxt.setAttribute("x", String(width / 2));
      earTxt.setAttribute("y", "62");
      earTxt.setAttribute("text-anchor", "middle");
      earTxt.setAttribute("font-size", "34");
      earTxt.textContent = noteObj ? "👂" : "🎹";
      svg.appendChild(earTxt);

      const sub = document.createElementNS("http://www.w3.org/2000/svg", "text");
      sub.setAttribute("x", String(width / 2));
      sub.setAttribute("y", "96");
      sub.setAttribute("text-anchor", "middle");
      sub.setAttribute("font-size", "12");
      sub.setAttribute("font-weight", "700");
      sub.setAttribute("fill", "#64748b");
      sub.textContent = noteObj ? "Listen & match the target pitch!" : "Press Start to begin!";
      svg.appendChild(sub);
      return;
    }

    const midY = 68;
    const spacing = 11;
    const staffTop = midY - 2 * spacing;
    const staffBottom = midY + 2 * spacing;

    for (let i = 0; i < 5; i++) {
      const y = staffTop + i * spacing;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", "26");
      line.setAttribute("y1", String(y));
      line.setAttribute("x2", String(width - 26));
      line.setAttribute("y2", String(y));
      line.setAttribute("stroke", "#334155");
      line.setAttribute("stroke-width", "1.4");
      svg.appendChild(line);
    }

    const isBass = noteObj.clef === "bass";
    const clef = document.createElementNS("http://www.w3.org/2000/svg", "text");
    clef.setAttribute("x", "36");
    clef.setAttribute("class", "clef-text");
    clef.setAttribute("fill", "#0f172a");
    if (isBass) {
      clef.setAttribute("y", String(staffTop + 31));
      clef.setAttribute("font-size", "40");
      clef.textContent = "𝄢";
    } else {
      clef.setAttribute("y", String(staffBottom - 2));
      clef.setAttribute("font-size", "48");
      clef.textContent = "𝄞";
    }
    svg.appendChild(clef);

    const noteX = 162;
    const refStep = isBass ? -10 : 2;
    const step = (typeof noteObj.diatonicStep === "number") ? noteObj.diatonicStep : refStep;
    const halfStepPx = spacing / 2;
    const noteY = staffBottom - (step - refStep) * halfStepPx;

    // Ledger lines
    const drawLedger = (s) => {
      const ly = staffBottom - (s - refStep) * halfStepPx;
      const ll = document.createElementNS("http://www.w3.org/2000/svg", "line");
      ll.setAttribute("x1", String(noteX - 15));
      ll.setAttribute("y1", String(ly));
      ll.setAttribute("x2", String(noteX + 15));
      ll.setAttribute("y2", String(ly));
      ll.setAttribute("stroke", "#475569");
      ll.setAttribute("stroke-width", "1.5");
      svg.appendChild(ll);
    };
    if (!isBass && step <= 0) {
      for (let s = 0; s >= step; s -= 2) drawLedger(s);
    } else if (!isBass && step >= 12) {
      for (let s = 12; s <= step; s += 2) drawLedger(s);
    } else if (isBass && step >= 0) {
      for (let s = 0; s <= step; s += 2) drawLedger(s);
    } else if (isBass && step <= -12) {
      for (let s = -12; s >= step; s -= 2) drawLedger(s);
    }

    if (noteObj.pitch && noteObj.pitch.includes("#")) {
      const acc = document.createElementNS("http://www.w3.org/2000/svg", "text");
      acc.setAttribute("x", String(noteX - 22));
      acc.setAttribute("y", String(noteY + 6));
      acc.setAttribute("font-size", "22");
      acc.setAttribute("fill", "#0284c7");
      acc.textContent = "♯";
      svg.appendChild(acc);
    } else if (noteObj.pitch && noteObj.pitch.includes("b")) {
      const acc = document.createElementNS("http://www.w3.org/2000/svg", "text");
      acc.setAttribute("x", String(noteX - 20));
      acc.setAttribute("y", String(noteY + 5));
      acc.setAttribute("font-size", "22");
      acc.setAttribute("fill", "#0284c7");
      acc.textContent = "♭";
      svg.appendChild(acc);
    }

    const noteColor = (window.MusicTheory && window.MusicTheory.getCheatSheetNoteColor)
      ? window.MusicTheory.getCheatSheetNoteColor(noteObj.pitch)
      : "#0284c7";

    const head = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
    head.setAttribute("cx", String(noteX));
    head.setAttribute("cy", String(noteY));
    head.setAttribute("rx", "7.5");
    head.setAttribute("ry", "5.3");
    head.setAttribute("transform", `rotate(-20, ${noteX}, ${noteY})`);
    head.setAttribute("fill", state.promptMode === "staff_name" ? noteColor : "#0f172a");
    svg.appendChild(head);

    const stem = document.createElementNS("http://www.w3.org/2000/svg", "line");
    const stemUp = step < (refStep + 4);
    stem.setAttribute("x1", String(stemUp ? noteX + 6.5 : noteX - 6.5));
    stem.setAttribute("y1", String(noteY));
    stem.setAttribute("x2", String(stemUp ? noteX + 6.5 : noteX - 6.5));
    stem.setAttribute("y2", String(stemUp ? noteY - 32 : noteY + 32));
    stem.setAttribute("stroke", "#0f172a");
    stem.setAttribute("stroke-width", "1.9");
    svg.appendChild(stem);
  }

  function updateHudStats() {
    const scoreEl = document.getElementById("arcadeScoreVal");
    const highEl = document.getElementById("arcadeHighScoreVal");
    const accEl = document.getElementById("arcadeAccuracyVal");
    const streakEl = document.getElementById("arcadeStreakVal");

    if (scoreEl) scoreEl.textContent = String(Math.round(state.score));
    if (highEl) highEl.textContent = String(Math.max(Math.round(state.score), getHighScore(state.activeGameId)));
    const avgPct = state.attempts > 0 ? Math.round((state.qualitySum / state.attempts) * 100) : 100;
    if (accEl) accEl.textContent = `${avgPct}%`;
    if (streakEl) {
      streakEl.textContent = String(state.streak);
      streakEl.classList.toggle("hud-streak-hot", state.streak >= 3);
    }
  }

  function updateProximityMeter(prox) {
    const fill = document.getElementById("arcadeProximityFill");
    const gradeEl = document.getElementById("arcadeProximityGrade");
    const fbEl = document.getElementById("arcadeProximityFeedback");
    if (!prox) {
      if (fill) {
        fill.style.width = "0%";
        fill.style.background = "#38bdf8";
      }
      if (gradeEl) {
        gradeEl.textContent = "READY";
        gradeEl.style.color = "#94a3b8";
      }
      if (fbEl) fbEl.textContent = "Hit any piano or MIDI key — closer notes play stronger moves!";
      return;
    }

    if (fill) {
      fill.style.width = `${Math.max(4, prox.accuracyPct)}%`;
      fill.style.background = prox.color;
    }
    if (gradeEl) {
      gradeEl.textContent = `${prox.grade} (${prox.accuracyPct}%)`;
      gradeEl.style.color = prox.color;
    }
    if (fbEl) {
      fbEl.textContent = prox.feedback;
      fbEl.style.color = prox.color;
    }
  }

  function hideResultOverlay() {
    const overlay = document.getElementById("arcadeResultOverlay");
    if (overlay) overlay.style.display = "none";
  }

  function showResultOverlay({ won, score, summary }) {
    const overlay = document.getElementById("arcadeResultOverlay");
    const titleEl = document.getElementById("arcadeResultTitle");
    const bodyEl = document.getElementById("arcadeResultBody");
    if (!overlay) return;
    const best = saveHighScore(state.activeGameId, score);
    const avgPct = state.attempts > 0 ? Math.round((state.qualitySum / state.attempts) * 100) : 100;
    if (titleEl) {
      titleEl.textContent = won ? "🏆 Victory!" : "🎮 Match Complete";
    }
    if (bodyEl) {
      bodyEl.innerHTML = `${summary || ""}<br><strong>Score:</strong> ${Math.round(score)} · <strong>Best:</strong> ${best} · <strong>Pitch Accuracy:</strong> ${avgPct}% (${state.perfectCount} Perfects)`;
    }
    overlay.style.display = "flex";
    renderGamePickerCards();
  }

  function createHostBridge() {
    return {
      getDifficulty: () => state.difficulty,
      getPoolId: () => state.poolId,
      getPromptMode: () => state.promptMode,
      pickTargetNote(excludeMidi = null) {
        const kbCfg = {
          startMidi: typeof currentStartMidi === "number" ? currentStartMidi : 36,
          keyCount: typeof currentKeyCount === "number" ? currentKeyCount : 37
        };
        if (window.MusicTheory && typeof window.MusicTheory.pickArcadeTargetNote === "function") {
          return window.MusicTheory.pickArcadeTargetNote(state.poolId, kbCfg, excludeMidi);
        }
        return { midi: 60, pitch: "C4", noteLetter: "C", freq: 261.63, clef: "treble", diatonicStep: 0 };
      },
      setTargetNote(noteObj, promptLabel = "Hit the target note!") {
        state.currentTarget = noteObj || null;
        const promptEl = document.getElementById("arcadeTargetPrompt");
        const badgeEl = document.getElementById("arcadeTargetPitchBadge");
        if (promptEl) promptEl.textContent = promptLabel;
        if (badgeEl) {
          if (!noteObj) {
            badgeEl.textContent = "--";
          } else if (state.promptMode === "staff_name") {
            badgeEl.textContent = noteObj.pitch.replace("#", "♯").replace("b", "♭");
          } else if (state.promptMode === "staff_only") {
            badgeEl.textContent = "🎼 Read Staff";
          } else {
            badgeEl.textContent = "👂 Match By Ear";
          }
        }
        renderArcadeTargetStaff(noteObj);
        applyArcadeKeyHint(noteObj);
        if (noteObj && state.promptMode === "ear_only" && typeof playTone === "function") {
          if (typeof initAudio === "function") initAudio();
          playTone(noteObj.freq, 0.55, 85, "rh");
        }
      },
      evaluateNote(playedPitchOrMidi, targetPitchOrMidi = null) {
        const tgt = targetPitchOrMidi !== null ? targetPitchOrMidi : (state.currentTarget ? state.currentTarget.midi : 60);
        const prox = (window.MusicTheory && typeof window.MusicTheory.evaluateNoteProximity === "function")
          ? window.MusicTheory.evaluateNoteProximity(playedPitchOrMidi, tgt)
          : { quality: 1, accuracyPct: 100, grade: "PERFECT", semitoneDelta: 0, absDistance: 0, color: "#10b981", direction: "exact", feedback: "Exact!" };

        state.attempts++;
        state.qualitySum += prox.quality;
        if (prox.grade === "PERFECT") {
          state.perfectCount++;
          state.streak++;
        } else if (prox.quality >= 0.6) {
          state.streak++;
        } else {
          state.streak = 0;
        }

        updateProximityMeter(prox);
        updateHudStats();
        return prox;
      },
      updateScore({ score, level, streak, statusText } = {}) {
        if (typeof score === "number") {
          state.score = score;
          saveHighScore(state.activeGameId, score);
        }
        if (typeof level === "number") state.level = level;
        if (typeof streak === "number") state.streak = streak;
        if (typeof statusText === "string") {
          const banner = document.getElementById("arcadeStatusBanner");
          if (banner) banner.textContent = statusText;
        }
        updateHudStats();
      },
      playSfx: playArcadeSfx,
      endGame({ won = false, score = state.score, summary = "" } = {}) {
        state.isRunning = false;
        state.score = score;
        clearArcadeKeyHints();
        updateHudStats();
        playArcadeSfx(won ? "win" : "gameover");
        const startBtn = document.getElementById("arcadeStartBtn");
        if (startBtn) startBtn.textContent = "▶ Play Again";
        showResultOverlay({ won, score, summary });
      }
    };
  }

  function renderGamePickerCards() {
    const grid = document.getElementById("arcadeGameGrid");
    if (!grid) return;
    grid.innerHTML = "";

    registeredGames.forEach(game => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "arcade-game-card" + (state.activeGameId === game.id ? " is-active" : "");
      card.dataset.gameId = game.id;
      const best = getHighScore(game.id);
      card.innerHTML = `
        <div class="arcade-card-head">
          <span class="arcade-card-icon">${game.icon || "🎮"}</span>
          <span class="arcade-card-cat">${game.category || "Arcade"}</span>
        </div>
        <div class="arcade-card-title">${game.title}</div>
        <div class="arcade-card-tagline">${game.tagline || ""}</div>
        <div class="arcade-card-footer">
          <span>🏆 Best: <strong>${best}</strong></span>
          <span class="arcade-card-play">${state.activeGameId === game.id ? "Selected ✓" : "Select →"}</span>
        </div>
      `;
      card.addEventListener("click", () => selectGame(game.id, false));
      grid.appendChild(card);
    });
  }

  function selectGame(gameId, autoStart = false) {
    const def = registeredGames.find(g => g.id === gameId) || registeredGames[0];
    if (!def) return;

    if (state.activeInstance) {
      try {
        if (typeof state.activeInstance.stop === "function") state.activeInstance.stop();
        if (typeof state.activeInstance.unmount === "function") state.activeInstance.unmount();
      } catch (e) {}
      state.activeInstance = null;
    }

    state.activeGameId = def.id;
    state.isRunning = false;
    state.currentTarget = null;
    state.score = 0;
    state.level = 1;
    state.streak = 0;
    state.attempts = 0;
    state.qualitySum = 0;
    state.perfectCount = 0;
    clearArcadeKeyHints();
    hideResultOverlay();
    updateProximityMeter(null);

    const titleEl = document.getElementById("arcadeActiveGameTitle");
    const howEl = document.getElementById("arcadeHowToPlayText");
    const statusEl = document.getElementById("arcadeStatusBanner");
    const startBtn = document.getElementById("arcadeStartBtn");
    const stageEl = document.getElementById("arcadeGameStage");

    if (titleEl) titleEl.textContent = `${def.icon || "🎮"} ${def.title}`;
    if (howEl) howEl.textContent = def.howToPlay || def.tagline || "";
    if (statusEl) statusEl.textContent = `Press "Start Game" and play the target notes on your keyboard!`;
    if (startBtn) startBtn.textContent = "▶ Start Game";

    if (stageEl) {
      stageEl.innerHTML = "";
      const host = createHostBridge();
      const instance = def.createInstance(host);
      state.activeInstance = instance;
      if (instance && typeof instance.mount === "function") {
        instance.mount(stageEl);
      }
    }

    renderArcadeTargetStaff(null);
    const badgeEl = document.getElementById("arcadeTargetPitchBadge");
    if (badgeEl) badgeEl.textContent = "--";
    updateHudStats();
    renderGamePickerCards();

    if (autoStart) startActiveGame();
  }

  function startActiveGame() {
    if (!state.activeInstance && registeredGames.length > 0) {
      selectGame(registeredGames[0].id, false);
    }
    if (!state.activeInstance) return;

    hideResultOverlay();
    state.isRunning = true;
    state.score = 0;
    state.level = 1;
    state.streak = 0;
    state.attempts = 0;
    state.qualitySum = 0;
    state.perfectCount = 0;
    updateProximityMeter(null);
    updateHudStats();

    const startBtn = document.getElementById("arcadeStartBtn");
    if (startBtn) startBtn.textContent = "↺ Restart Game";

    if (typeof state.activeInstance.start === "function") {
      state.activeInstance.start();
    }
  }

  function stopActiveGame() {
    state.isRunning = false;
    clearArcadeKeyHints();
    if (state.activeInstance && typeof state.activeInstance.stop === "function") {
      state.activeInstance.stop();
    }
    const startBtn = document.getElementById("arcadeStartBtn");
    if (startBtn) startBtn.textContent = "▶ Start Game";
  }

  function handleNoteInput(pitchName) {
    if (!state.activeInstance) return;
    if (!state.isRunning) {
      // Friendly auto-start if user starts hitting notes on an idle mounted game!
      startActiveGame();
      return;
    }

    const midi = (window.MusicTheory && typeof window.MusicTheory.pitchToMidi === "function")
      ? window.MusicTheory.pitchToMidi(pitchName)
      : null;
    if (midi === null) return;

    const freq = (window.MusicTheory && typeof window.MusicTheory.midiToFreq === "function")
      ? window.MusicTheory.midiToFreq(midi)
      : 440;

    if (typeof highlightPlaybackKey === "function") {
      highlightPlaybackKey(pitchName, "rh", 240);
    }

    if (typeof state.activeInstance.onNoteInput === "function") {
      state.activeInstance.onNoteInput({
        pitch: pitchName,
        midi,
        freq
      });
    }
  }

  function handleKeyDown(e) {
    if (!state.isRunning || !state.activeInstance) return;
    if (typeof state.activeInstance.onKeyDown === "function") {
      state.activeInstance.onKeyDown(e);
    }
  }

  function registerGame(gameDef) {
    if (!gameDef || !gameDef.id || typeof gameDef.createInstance !== "function") {
      throw new Error("PianoArcade.registerGame requires { id, title, createInstance }");
    }
    const existingIdx = registeredGames.findIndex(g => g.id === gameDef.id);
    if (existingIdx >= 0) {
      registeredGames[existingIdx] = gameDef;
    } else {
      registeredGames.push(gameDef);
    }
    if (state.initialized) {
      renderGamePickerCards();
    }
    return gameDef;
  }

  function init() {
    if (state.initialized) return;
    state.initialized = true;

    const poolSel = document.getElementById("arcadePoolSelect");
    const promptSel = document.getElementById("arcadePromptModeSelect");
    const diffSel = document.getElementById("arcadeDifficultySelect");
    const hintToggle = document.getElementById("arcadeKeyHintToggle");
    const startBtn = document.getElementById("arcadeStartBtn");
    const stopBtn = document.getElementById("arcadeStopBtn");
    const hearBtn = document.getElementById("arcadeHearNoteBtn");
    const replayBtn = document.getElementById("arcadeResultReplayBtn");

    if (poolSel) {
      poolSel.value = state.poolId;
      poolSel.addEventListener("change", (e) => {
        state.poolId = e.target.value || "c_major";
      });
    }
    if (promptSel) {
      promptSel.value = state.promptMode;
      promptSel.addEventListener("change", (e) => {
        state.promptMode = e.target.value || "staff_name";
        if (state.currentTarget) {
          const badgeEl = document.getElementById("arcadeTargetPitchBadge");
          if (badgeEl) {
            badgeEl.textContent = state.promptMode === "staff_name"
              ? state.currentTarget.pitch.replace("#", "♯").replace("b", "♭")
              : (state.promptMode === "staff_only" ? "🎼 Read Staff" : "👂 Match By Ear");
          }
          renderArcadeTargetStaff(state.currentTarget);
        }
      });
    }
    if (diffSel) {
      diffSel.value = state.difficulty;
      diffSel.addEventListener("change", (e) => {
        state.difficulty = e.target.value || "normal";
      });
    }
    if (hintToggle) {
      hintToggle.checked = state.showKeyHint;
      hintToggle.addEventListener("change", (e) => {
        state.showKeyHint = Boolean(e.target.checked);
        applyArcadeKeyHint(state.currentTarget);
      });
    }
    if (startBtn) startBtn.addEventListener("click", startActiveGame);
    if (stopBtn) stopBtn.addEventListener("click", stopActiveGame);
    if (replayBtn) replayBtn.addEventListener("click", startActiveGame);
    if (hearBtn) {
      hearBtn.addEventListener("click", () => {
        if (state.currentTarget && typeof playTone === "function") {
          if (typeof initAudio === "function") initAudio();
          playTone(state.currentTarget.freq, 0.55, 88, "rh");
        }
      });
    }

    window.addEventListener("keydown", (e) => {
      if (typeof activeEducationalMode !== "undefined" && activeEducationalMode === "arcade") {
        if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT")) return;
        handleKeyDown(e);
      }
    });

    renderGamePickerCards();
    if (registeredGames.length > 0 && !state.activeGameId) {
      selectGame(registeredGames[0].id, false);
    }
  }

  global.PianoArcade = {
    registerGame,
    getGames: () => [...registeredGames],
    getGameById: (id) => registeredGames.find(g => g.id === id) || null,
    selectGame,
    startActiveGame,
    stopActiveGame,
    handleNoteInput,
    handleKeyDown,
    init,
    getState: () => ({ ...state })
  };
})(typeof window !== "undefined" ? window : globalThis);
