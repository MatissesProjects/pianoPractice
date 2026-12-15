// ============================================================================
// SONG CATALOG, KEYBOARD RANGE FILTERING, THEORY DNA & CURRICULUM CONTROLS
// ============================================================================

function getActiveHandOptions() {
  const scopeSelect = document.getElementById("catalogKbScopeSelect");
  const scope = scopeSelect ? scopeSelect.value : keyboardFilterScope;
  if (scope === "full_song") {
    return { rh: true, lh: true, dyads: true };
  }
  const rhOn = document.getElementById("toggleRH") ? document.getElementById("toggleRH").checked : true;
  const lhOn = document.getElementById("toggleLH") ? document.getElementById("toggleLH").checked : false;
  const dyadOn = document.getElementById("toggleDyads") ? document.getElementById("toggleDyads").checked : false;
  return { rh: rhOn, lh: lhOn, dyads: dyadOn };
}

function doesSongFitKeyboard(compat) {
  return Boolean(compat && (compat.fitsExact || compat.fitsSpan));
}

function getSongKeyboardCompatibility(song) {
  const config = { startMidi: currentStartMidi, keyCount: currentKeyCount };
  const handOpts = getActiveHandOptions();
  if (typeof evaluateSongKeyboardCompatibility === "function") {
    return evaluateSongKeyboardCompatibility(song, config, handOpts);
  }
  if (window.MusicTheory && window.MusicTheory.evaluateSongKeyboardCompatibility) {
    return window.MusicTheory.evaluateSongKeyboardCompatibility(song, config, handOpts);
  }
  return {
    fitsExact: true,
    fitsSpan: true,
    fitsKeyboard: true,
    fitsSingleOctaveShift: false,
    fitsStaticOctaveShift: false,
    singleOctaveShift: 0,
    singleOctaveDirection: null,
    octaveShiftSemitones: 0,
    status: "fits",
    statusMessage: "Fits",
    range: { minPitch: "C4", maxPitch: "C4", span: 1 },
    recommendedPreset: "37",
    recommendedPresetName: "37 Keys"
  };
}

function autoFitKeyboardToSong(song) {
  if (!song) return;
  const handOpts = getActiveHandOptions();
  const range = (typeof getSongPitchRange === "function")
    ? getSongPitchRange(song, handOpts)
    : (window.MusicTheory && window.MusicTheory.getSongPitchRange ? window.MusicTheory.getSongPitchRange(song, handOpts) : null);
  if (!range) return;

  const targetPreset = range.minExactPreset || { count: 88, startMidi: 21, id: "88", name: "88 Keys" };
  currentKeyCount = targetPreset.count;
  currentStartMidi = targetPreset.startMidi;
  updateKeyboardControlsUI();
  buildPianoKeyboard();
  updateKeyboardRangeWarning();
  renderFilterPills();
  applyCatalogFilters();
  if (currentKeyCount > 37) {
    setTimeout(() => centerMiddleCView(false), 50);
  }
}

function shiftKeyboardToFitSong(song, preferOctaveShift = false) {
  if (!song) return;
  const compat = getSongKeyboardCompatibility(song);
  if (!compat) return;

  let delta = 0;
  if (preferOctaveShift && compat.fitsSingleOctaveShift && compat.octaveShiftSemitones) {
    delta = compat.octaveShiftSemitones;
  } else if (compat.fitsStaticOctaveShift && compat.octaveShiftSemitones) {
    delta = compat.octaveShiftSemitones;
  } else if (compat.shiftNeeded) {
    delta = compat.shiftNeeded;
  } else if (compat.fitsSingleOctaveShift && compat.octaveShiftSemitones) {
    delta = compat.octaveShiftSemitones;
  }

  if (delta !== 0) {
    shiftKeyboardStart(delta);
    updateKeyboardRangeWarning();
    renderFilterPills();
    applyCatalogFilters();
  }
}

function updateKeyboardRangeWarning() {
  const banner = document.getElementById("keyboardRangeWarningBanner");
  if (!banner || !currentSong) return;

  if (isKbWarningDismissedForSong) {
    banner.style.display = "none";
    return;
  }

  const compat = getSongKeyboardCompatibility(currentSong);
  const titleEl = document.getElementById("kbWarningTitle");
  const descEl = document.getElementById("kbWarningDesc");
  const autoFitBtn = document.getElementById("kbWarningAutoFitBtn");
  const octShiftBtn = document.getElementById("kbWarningOctaveShiftBtn");
  const shiftBtn = document.getElementById("kbWarningShiftBtn");

  if (compat.status === "exceeds") {
    banner.style.display = "flex";
    if (titleEl) {
      titleEl.textContent = compat.fitsSingleOctaveShift && compat.singleOctaveDirection
        ? `↕ Single ${compat.singleOctaveDirection} Reach Needed: "${currentSong.title}"`
        : `⚠️ Song Exceeds Keyboard Size: "${currentSong.title}"`;
    }
    if (descEl) {
      descEl.textContent = compat.fitsSingleOctaveShift && compat.singleOctaveDirection
        ? `Requires ${compat.range.span} keys (${compat.range.minPitch} to ${compat.range.maxPitch}). Out-of-range notes are within 1 octave (${compat.singleOctaveDirection}) of your ${currentKeyCount}-key keyboard (${midiNumberToPitch(currentStartMidi)} to ${midiNumberToPitch(currentStartMidi + currentKeyCount - 1)}).`
        : `Requires ${compat.range.span} keys (${compat.range.minPitch} to ${compat.range.maxPitch}). Current keyboard has ${currentKeyCount} keys (${midiNumberToPitch(currentStartMidi)} to ${midiNumberToPitch(currentStartMidi + currentKeyCount - 1)}).`;
    }
    if (autoFitBtn) {
      autoFitBtn.style.display = "inline-flex";
      autoFitBtn.textContent = `⚡ Auto-Fit to ${compat.recommendedPresetName || (compat.recommendedPreset + ' Keys')}`;
    }
    if (octShiftBtn) {
      if (compat.fitsSingleOctaveShift && compat.singleOctaveDirection) {
        octShiftBtn.style.display = "inline-flex";
        octShiftBtn.textContent = `↕ Shift ${compat.singleOctaveDirection}`;
      } else {
        octShiftBtn.style.display = "none";
      }
    }
    if (shiftBtn) shiftBtn.style.display = "none";
  } else if (compat.status === "shift_needed") {
    banner.style.display = "flex";
    if (titleEl) {
      titleEl.textContent = compat.fitsStaticOctaveShift && compat.singleOctaveDirection
        ? `↕ Press ${compat.singleOctaveDirection} to Fit: "${currentSong.title}"`
        : `↔ Keyboard Shift Recommended: "${currentSong.title}"`;
    }
    if (descEl) {
      descEl.textContent = compat.fitsStaticOctaveShift && compat.singleOctaveDirection
        ? `Notes span ${compat.range.span} keys (${compat.range.minPitch} to ${compat.range.maxPitch}) — a single ${compat.singleOctaveDirection} button press fits the entire piece on your ${currentKeyCount}-key keyboard.`
        : `Notes span ${compat.range.span} keys (${compat.range.minPitch} to ${compat.range.maxPitch}), which fits your ${currentKeyCount}-key keyboard if shifted.`;
    }
    if (octShiftBtn) {
      if (compat.fitsStaticOctaveShift && compat.singleOctaveDirection) {
        octShiftBtn.style.display = "inline-flex";
        octShiftBtn.textContent = `↕ Shift ${compat.singleOctaveDirection}`;
      } else {
        octShiftBtn.style.display = "none";
      }
    }
    if (shiftBtn) {
      if (!compat.fitsStaticOctaveShift) {
        shiftBtn.style.display = "inline-flex";
        shiftBtn.textContent = `↔ Shift ${compat.shiftNeeded > 0 ? '+' : ''}${compat.shiftNeeded} Semitones`;
      } else {
        shiftBtn.style.display = "none";
      }
    }
    if (autoFitBtn) autoFitBtn.style.display = "none";
  } else {
    banner.style.display = "none";
  }
}

function updateFilterHeaderBadges() {
  const currentConfig = { startMidi: currentStartMidi, keyCount: currentKeyCount };
  const handOpts = getActiveHandOptions();
  let exactCount = 0;
  let playableCount = 0;
  songDatabase.forEach(s => {
    const c = evaluateSongKeyboardCompatibility(s, currentConfig, handOpts);
    if (c.fitsExact) exactCount++;
    if (doesSongFitKeyboard(c)) playableCount++;
  });

  const badge = document.getElementById("keyboardFilterStatsBadge");
  if (badge) {
    const shiftCount = playableCount - exactCount;
    const shiftNote = shiftCount > 0 ? ` · ${shiftCount} shiftable` : "";
    badge.textContent = `${playableCount} / ${songDatabase.length} Fit (${currentKeyCount}k${shiftNote})`;
  }

  const dockLabel = document.getElementById("kbDockFilterLabel");
  if (dockLabel) {
    dockLabel.textContent = `🎹 Fit Keyboard (${playableCount}/${songDatabase.length})`;
  }

  const toggleCheckbox = document.getElementById("catalogKbFilterToggle");
  if (toggleCheckbox) toggleCheckbox.checked = filterByKeyboard;

  const dockCheckbox = document.getElementById("kbDockFilterCheckbox");
  if (dockCheckbox) dockCheckbox.checked = filterByKeyboard;

  const scopeSelect = document.getElementById("catalogKbScopeSelect");
  if (scopeSelect) scopeSelect.value = keyboardFilterScope;
}

function handleFilterByKeyboardToggle(checked) {
  filterByKeyboard = checked;
  try {
    localStorage.setItem("piano_filter_by_keyboard", filterByKeyboard.toString());
  } catch (err) {}
  const c1 = document.getElementById("catalogKbFilterToggle");
  const c2 = document.getElementById("kbDockFilterCheckbox");
  if (c1) c1.checked = filterByKeyboard;
  if (c2) c2.checked = filterByKeyboard;

  // If enabling keyboard filter leaves the current category with 0 songs, switch to Fits My Keyboard
  if (filterByKeyboard && activeCategory !== "all" && activeCategory !== "fits_keyboard" && activeCategory !== "single_octave_shift") {
    const currentConfig = { startMidi: currentStartMidi, keyCount: currentKeyCount };
    const handOpts = getActiveHandOptions();
    const catMatches = songDatabase.filter(s => s.category === activeCategory && doesSongFitKeyboard(evaluateSongKeyboardCompatibility(s, currentConfig, handOpts))).length;
    if (catMatches === 0) {
      activeCategory = "fits_keyboard";
    }
  }

  renderFilterPills();
  applyCatalogFilters();
}

// Dropdown Population & Filter Pills
function populateDropdown(songsToUse = songDatabase) {
  const select = document.getElementById("songDropdown");
  if (!select) return;
  select.innerHTML = "";

  const currentConfig = { startMidi: currentStartMidi, keyCount: currentKeyCount };
  const handOpts = getActiveHandOptions();

  // If a custom generated scale is currently loaded, surface it cleanly at the top
  if (currentSong && currentSong.isGeneratedScale) {
    const customGroup = document.createElement("optgroup");
    customGroup.label = "🎹 Active Custom Scale";
    customGroup.dataset.customScale = "true";
    const customOpt = document.createElement("option");
    customOpt.value = currentSong.id;
    customOpt.textContent = currentSong.title;
    customGroup.appendChild(customOpt);
    select.appendChild(customGroup);
  }

  // If filterByKeyboard is active, include exact & shiftable songs (plus ±1 Oct when in that view)
  const songsAllowed = filterByKeyboard
    ? songsToUse.filter(s => {
        const c = evaluateSongKeyboardCompatibility(s, currentConfig, handOpts);
        return activeCategory === "single_octave_shift" ? Boolean(c.fitsSingleOctaveShift) : doesSongFitKeyboard(c);
      })
    : songsToUse;

  const categories = [...new Set(songDatabase.map(s => s.category))];
  categories.forEach(cat => {
    const matching = songsAllowed.filter(s => s.category === cat);
    if (matching.length > 0) {
      const group = document.createElement("optgroup");
      group.label = `${cat} (${matching.length})`;
      matching.forEach(song => {
        const opt = document.createElement("option");
        opt.value = song.id;
        const compat = evaluateSongKeyboardCompatibility(song, currentConfig, handOpts);
        let tag = "";
        if (compat.fitsStaticOctaveShift && compat.singleOctaveDirection) {
          tag = ` [↕ ${compat.singleOctaveDirection}]`;
        } else if (compat.status === "shift_needed") {
          tag = ` [↔ Shift ${compat.shiftNeeded > 0 ? '+' : ''}${compat.shiftNeeded}]`;
        } else if (!filterByKeyboard && compat.fitsSingleOctaveShift && compat.singleOctaveDirection) {
          tag = ` [↕ ${compat.singleOctaveDirection}]`;
        } else if (!filterByKeyboard && compat.status === "exceeds") {
          tag = ` [⚠️ Needs ${compat.recommendedPreset}k]`;
        }
        opt.textContent = `${song.title}${tag}`;
        group.appendChild(opt);
      });
      select.appendChild(group);
    }
  });

  if (currentSong && (currentSong.isGeneratedScale || songsAllowed.some(s => s.id === currentSong.id))) {
    select.value = currentSong.id;
  } else if (songsAllowed.length > 0) {
    select.value = songsAllowed[0].id;
  }
}

function loadSong(song) {
  if (typeof clearWaitPracticeTimer === "function") clearWaitPracticeTimer();
  stopPlayback(false);
  currentSong = song;
  currentPracticeStep = 0;
  if (typeof transportState !== "undefined") {
    transportState.currentStepIndex = 0;
    transportState.loopPassCount = 0;
    transportState.activeSpeedPct = 100;
  }
  isPracticeSessionStarted = false;
  isKbWarningDismissedForSong = false;
  const scoreContainer = document.getElementById("sheetMusicSection");
  if (scoreContainer) scoreContainer.scrollTop = 0;
  lastScoreScrollTarget = 0;
  lastScoreScrollTime = 0;
  const songDropdownEl = document.getElementById("songDropdown");
  if (songDropdownEl) {
    if (!song.isGeneratedScale) {
      const oldCustom = songDropdownEl.querySelector('optgroup[data-custom-scale="true"]');
      if (oldCustom) oldCustom.remove();
    }
    if (song.isGeneratedScale || !Array.from(songDropdownEl.options).some(o => o.value === song.id)) {
      populateDropdown(songDatabase);
    }
    songDropdownEl.value = song.id;
  }
  syncScaleBuilderFromSong(song);
  document.getElementById("tempoSlider").value = song.tempo;
  document.getElementById("tempoText").textContent = `Tempo: ${song.tempo} BPM`;
  document.querySelectorAll(".speed-pct-btn").forEach(btn => {
    btn.classList.toggle("active", parseInt(btn.dataset.pct, 10) === 100);
  });

  parseSongSteps();
  renderSheetMusicScore();
  highlightActiveCard();
  updateKeyboardRangeWarning();
  renderSongTheoryDnaBar(song);
  if (typeof applyAutoSongInstrument === "function") {
    applyAutoSongInstrument(song);
  } else {
    updateSongInstrumentUI();
  }
  if (typeof updateTransportUI === "function") updateTransportUI();

  const editCustomBtn = document.getElementById("sheetEditCustomSongBtn");
  if (editCustomBtn) {
    editCustomBtn.textContent = song && song.isCustom ? "✏️ Edit Custom Song" : "📝 Fork / Edit in ABC";
  }
}

function renderSongTheoryDnaBar(song) {
  if (!song || !window.MusicTheory || !window.MusicTheory.analyzeSongTheoryDNA) return;
  const handOpts = {
    rh: document.getElementById("toggleRH") ? document.getElementById("toggleRH").checked : true,
    lh: document.getElementById("toggleLH") ? document.getElementById("toggleLH").checked : false,
    dyads: document.getElementById("toggleDyads") ? document.getElementById("toggleDyads").checked : false,
    harmonyType: document.getElementById("harmonyTypeSelect") ? document.getElementById("harmonyTypeSelect").value : "song",
    lhStyle: document.getElementById("lhStyleSelect") ? document.getElementById("lhStyleSelect").value : "roots"
  };
  const dna = window.MusicTheory.analyzeSongTheoryDNA(song, handOpts);
  if (!dna) return;

  const keyEl = document.getElementById("dnaKeyText");
  if (keyEl) keyEl.textContent = `${dna.keySignature} (${dna.accidentalSummary})`;

  const meterEl = document.getElementById("dnaMeterText");
  if (meterEl) meterEl.textContent = `${dna.timeSignature} (${dna.beatsPerMeasure} beats/bar)`;

  const rangeEl = document.getElementById("dnaRangeText");
  if (rangeEl) rangeEl.textContent = `${dna.handSpanSummary} · ${dna.totalNotes} notes`;

  const chordsContainer = document.getElementById("dnaChordsContainer");
  if (chordsContainer) {
    chordsContainer.innerHTML = "";
    if (dna.primaryChords && dna.primaryChords.length > 0) {
      dna.primaryChords.forEach(ch => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "dna-chord-chip";
        chip.title = "Click to hear & see this chord on the piano";
        chip.textContent = `🎹 ${ch.label}`;
        chip.addEventListener("click", () => {
          initAudio();
          document.querySelectorAll(".piano-key").forEach(k => k.classList.remove("active-rh", "active-lh", "active-dyad"));
          (ch.pitches || []).forEach(p => {
            playTone(window.MusicTheory.pitchToFreq(p), 0.75);
            highlightPlaybackKey(p, "dyad", 850);
          });
        });
        chordsContainer.appendChild(chip);
      });
    } else {
      chordsContainer.innerHTML = `<span class="dna-value" style="font-size:0.78rem;">Single-Line Melody</span>`;
    }
  }

  const warmupBtn = document.getElementById("dnaPlayScaleWarmupBtn");
  if (warmupBtn) {
    warmupBtn.onclick = () => {
      if (!dna.warmupScale || !dna.warmupScale.notes) return;
      initAudio();
      let delay = 0;
      dna.warmupScale.notes.forEach(n => {
        setTimeout(() => {
          playTone(n.freq, 0.32);
          highlightPlaybackKey(n.pitch, "rh", 300);
        }, delay);
        delay += 260;
      });
    };
  }

  const bootcampBtn = document.getElementById("repLaunchBootcampBtn");
  if (bootcampBtn && !bootcampBtn.dataset.wired) {
    bootcampBtn.dataset.wired = "true";
    bootcampBtn.addEventListener("click", () => {
      const theoryNav = document.querySelector('.mode-nav-btn[data-mode="theory"]');
      if (theoryNav) theoryNav.click();
      const sec = document.getElementById("beginnerBootcampSection");
      if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }
}

function highlightActiveCard() {
  document.querySelectorAll(".catalog-card").forEach(c => {
    if (currentSong && c.dataset.id === currentSong.id) c.classList.add("active-card");
    else c.classList.remove("active-card");
  });
}

function renderCatalog(songsToRender) {
  const grid = document.getElementById("catalogGrid");
  if (!grid) return;
  grid.innerHTML = "";

  if (songsToRender.length === 0) {
    grid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 3rem;">No songs match your filter or keyboard size.</div>`;
    return;
  }

  const currentConfig = { startMidi: currentStartMidi, keyCount: currentKeyCount };
  const handOpts = getActiveHandOptions();

  songsToRender.forEach(song => {
    const compat = evaluateSongKeyboardCompatibility(song, currentConfig, handOpts);
    const card = document.createElement("div");
    const isSingleOctReachOnly = (compat.status === "exceeds" && compat.fitsSingleOctaveShift);
    const isDisallowed = (compat.status === "exceeds") && !(activeCategory === "single_octave_shift" && isSingleOctReachOnly);
    card.className = "catalog-card"
      + (currentSong && song.id === currentSong.id ? " active-card" : "")
      + (isDisallowed ? " disallowed-song" : "");
    card.dataset.id = song.id;
    card.dataset.compat = compat.status;
    if (compat.fitsSingleOctaveShift && compat.singleOctaveDirection) {
      card.dataset.octaveShift = compat.singleOctaveDirection;
    }

    let compatTagHtml = "";
    if (compat.status === "fits") {
      compatTagHtml = `<span class="compat-tag compat-fits" title="Fits current ${currentKeyCount}-key keyboard">✓ Fits ${currentKeyCount}k</span>`;
    } else if (compat.status === "shift_needed" && compat.fitsStaticOctaveShift && compat.singleOctaveDirection) {
      compatTagHtml = `<span class="compat-tag compat-oct-shift" title="${compat.statusMessage}">↕ ${compat.singleOctaveDirection} Shift</span>`;
    } else if (compat.status === "shift_needed") {
      compatTagHtml = `<span class="compat-tag compat-shift" title="${compat.statusMessage}">↔ Shift (${compat.shiftNeeded > 0 ? '+' : ''}${compat.shiftNeeded})</span>`;
    } else if (isSingleOctReachOnly && compat.singleOctaveDirection) {
      compatTagHtml = `<span class="compat-tag compat-oct-shift" title="${compat.statusMessage}">↕ ${compat.singleOctaveDirection} Reach</span>`;
    } else {
      compatTagHtml = `<span class="compat-tag compat-exceeds" title="${compat.statusMessage}">🚫 Needs ${compat.recommendedPreset}k</span>`;
    }

    let actionRight = `<span>Load Piece →</span>`;
    if (compat.status === "shift_needed") {
      if (compat.fitsStaticOctaveShift && compat.singleOctaveDirection) {
        actionRight = `<span class="card-action-shift-load" data-action="shiftload" title="Shift keyboard ${compat.singleOctaveDirection} and load">↕ ${compat.singleOctaveDirection} & Load</span>`;
      } else {
        actionRight = `<span class="card-action-shift-load" data-action="shiftload" title="Shift keyboard by ${compat.shiftNeeded > 0 ? '+' : ''}${compat.shiftNeeded} semitones and load">↔ Shift & Load</span>`;
      }
    } else if (compat.status === "exceeds") {
      actionRight = `<span class="card-action-auto-fit" data-action="autofit" title="Auto-expand keyboard to ${compat.recommendedPreset} keys and load">⚡ Auto-Fit (${compat.recommendedPreset}k) & Load</span>`;
    }

    const songInstId = (window.MusicTheory && window.MusicTheory.getSongDefaultInstrument)
      ? window.MusicTheory.getSongDefaultInstrument(song)
      : (song.instrument || "grand_piano");
    const songInstParams = (window.MusicTheory && window.MusicTheory.getInstrumentParameters)
      ? window.MusicTheory.getInstrumentParameters(songInstId)
      : { icon: "🎹", shortName: "Piano" };
    const instBadgeHtml = `<span class="card-inst-badge" title="Authentic Instrument: ${songInstParams.name || songInstParams.shortName}">${songInstParams.icon} ${songInstParams.shortName}</span>`;
    const customBadgeHtml = song.isCustom ? `<span class="card-custom-badge" title="User Custom Song">✨ Custom</span>` : "";
    const customActionsHtml = song.isCustom
      ? `<span class="card-custom-actions">
           <button type="button" class="card-custom-icon-btn" data-action="edit-custom" title="Edit this custom song">✏️</button>
           <button type="button" class="card-custom-icon-btn card-custom-del-btn" data-action="delete-custom" title="Delete this custom song">🗑️</button>
         </span>`
      : "";

    card.innerHTML = `
      <div>
        <div class="card-top">
          <span class="card-title">${song.title}</span>
          <div style="display:inline-flex; align-items:center; gap:0.35rem; flex-shrink:0;">
            ${customBadgeHtml}
            <span class="card-badge">${song.category}</span>
          </div>
        </div>
        <div class="card-meta-row">
          <span class="card-range-badge" title="Pitch Range">${compat.range.minPitch || 'C4'} – ${compat.range.maxPitch || 'C4'} (${compat.range.span}k)</span>
          ${compatTagHtml}
          ${instBadgeHtml}
        </div>
        <div class="card-preview">Score: ${song.rh.slice(0, 36)}...</div>
      </div>
      <div class="card-action">
        <div style="display:inline-flex; align-items:center; gap:0.45rem;">
          <span>Staff Notation ✓</span>
          ${customActionsHtml}
        </div>
        ${actionRight}
      </div>
    `;

    card.addEventListener("click", (e) => {
      if (e.target.dataset.action === "edit-custom" || e.target.closest("[data-action='edit-custom']")) {
        e.stopPropagation();
        if (window.CustomSongStudio && typeof window.CustomSongStudio.open === "function") {
          window.CustomSongStudio.open({ song, isEdit: true });
        }
        return;
      }
      if (e.target.dataset.action === "delete-custom" || e.target.closest("[data-action='delete-custom']")) {
        e.stopPropagation();
        if (window.CustomSongStudio && typeof window.CustomSongStudio.deleteCustomSong === "function") {
          window.CustomSongStudio.deleteCustomSong(song.id);
        }
        return;
      }
      if (e.target.dataset.action === "autofit" || e.target.closest("[data-action='autofit']")) {
        autoFitKeyboardToSong(song);
        loadSong(song);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (e.target.dataset.action === "shiftload" || e.target.closest("[data-action='shiftload']")) {
        shiftKeyboardToFitSong(song);
        loadSong(song);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      loadSong(song);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    grid.appendChild(card);
  });
}

function renderFilterPills() {
  const container = document.getElementById("filterPillsContainer");
  if (!container) return;
  container.innerHTML = "";

  const currentConfig = { startMidi: currentStartMidi, keyCount: currentKeyCount };
  const handOpts = getActiveHandOptions();
  const compatibleCount = songDatabase.filter(s => {
    const c = evaluateSongKeyboardCompatibility(s, currentConfig, handOpts);
    return doesSongFitKeyboard(c);
  }).length;
  const singleOctaveCount = songDatabase.filter(s => {
    const c = evaluateSongKeyboardCompatibility(s, currentConfig, handOpts);
    return Boolean(c.fitsSingleOctaveShift);
  }).length;

  const uniqueCats = [...new Set(songDatabase.map(s => s.category).filter(Boolean))];
  const categories = [
    { key: "all", label: `All (${songDatabase.length})` },
    { key: "fits_keyboard", label: `🎹 Fits My Keyboard (${compatibleCount})` },
    { key: "single_octave_shift", label: `↕ ±1 Octave Shift (${singleOctaveCount})`, extraClass: "filter-octave-shift" },
    ...uniqueCats.map(cat => {
      let count = songDatabase.filter(s => s.category === cat).length;
      if (filterByKeyboard) {
        count = songDatabase.filter(s => s.category === cat && doesSongFitKeyboard(evaluateSongKeyboardCompatibility(s, currentConfig, handOpts))).length;
      }
      return {
        key: cat,
        label: `${cat} (${count})`
      };
    })
  ];

  categories.forEach(cat => {
    const btn = document.createElement("button");
    btn.className = "catalog-filter"
      + (cat.extraClass ? ` ${cat.extraClass}` : "")
      + (activeCategory === cat.key ? " active" : "");
    btn.dataset.filter = cat.key;
    btn.textContent = cat.label;

    btn.addEventListener("click", () => {
      activeCategory = cat.key;
      document.querySelectorAll(".catalog-filter").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      applyCatalogFilters();
    });

    container.appendChild(btn);
  });

  updateFilterHeaderBadges();
}

function applyCatalogFilters() {
  const query = document.getElementById("catalogSearch") ? document.getElementById("catalogSearch").value.toLowerCase().trim() : "";
  const currentConfig = { startMidi: currentStartMidi, keyCount: currentKeyCount };
  const handOpts = getActiveHandOptions();

  const filtered = songDatabase.filter(s => {
    const compat = evaluateSongKeyboardCompatibility(s, currentConfig, handOpts);
    const fitsKb = doesSongFitKeyboard(compat);
    const matchesKb = !filterByKeyboard || fitsKb || (activeCategory === "single_octave_shift" && Boolean(compat.fitsSingleOctaveShift));

    let matchesCat = false;
    if (activeCategory === "all") {
      matchesCat = true;
    } else if (activeCategory === "fits_keyboard") {
      matchesCat = fitsKb;
    } else if (activeCategory === "single_octave_shift") {
      matchesCat = Boolean(compat.fitsSingleOctaveShift);
    } else {
      matchesCat = (s.category === activeCategory);
    }

    const matchesSearch = !query
      || s.title.toLowerCase().includes(query)
      || s.rh.toLowerCase().includes(query)
      || (s.category && s.category.toLowerCase().includes(query));
    return matchesCat && matchesSearch && matchesKb;
  });

  if (activeCategory === "fits_keyboard") {
    filtered.sort((a, b) => {
      const ca = evaluateSongKeyboardCompatibility(a, currentConfig, handOpts);
      const cb = evaluateSongKeyboardCompatibility(b, currentConfig, handOpts);
      const rank = c => c.fitsExact ? 0 : (c.fitsStaticOctaveShift ? 1 : 2);
      return rank(ca) - rank(cb);
    });
  } else if (activeCategory === "single_octave_shift") {
    filtered.sort((a, b) => {
      const ca = evaluateSongKeyboardCompatibility(a, currentConfig, handOpts);
      const cb = evaluateSongKeyboardCompatibility(b, currentConfig, handOpts);
      const rank = c => c.fitsStaticOctaveShift ? 0 : 1;
      return rank(ca) - rank(cb);
    });
  }

  renderCatalog(filtered);
  populateDropdown(filtered);
  updateFilterHeaderBadges();
}

function updateLayerToggleClasses() {
  if (typeof clearWaitPracticeTimer === "function") clearWaitPracticeTimer();
  if (typeof stopPlayback === "function") stopPlayback(false);
  if (typeof isTempoFlowActive !== "undefined" && isTempoFlowActive && typeof stopTempoFlow === "function") {
    stopTempoFlow();
  }

  const prevStepObj = (typeof songNoteSteps !== "undefined" && songNoteSteps[currentPracticeStep]) ? songNoteSteps[currentPracticeStep] : null;
  const prevMeasure = prevStepObj ? (prevStepObj.measure || 1) : 1;

  document.getElementById("toggleLabelRH").classList.toggle("active-rh", document.getElementById("toggleRH").checked);
  document.getElementById("toggleLabelLH").classList.toggle("active-lh", document.getElementById("toggleLH").checked);
  document.getElementById("toggleLabelDyads").classList.toggle("active-dyad", document.getElementById("toggleDyads").checked);
  document.getElementById("toggleLabelCheat").classList.toggle("active-cheat", document.getElementById("toggleCheat").checked);
  document.getElementById("toggleLabelFingers").classList.toggle("active-fingers", document.getElementById("toggleFingers").checked);
  const toggleLyricsEl = document.getElementById("toggleLyrics");
  const toggleLabelLyricsEl = document.getElementById("toggleLabelLyrics");
  if (toggleLyricsEl && toggleLabelLyricsEl) {
    toggleLabelLyricsEl.classList.toggle("active-lyrics", toggleLyricsEl.checked);
  }

  const lhWrap = document.getElementById("lhStyleSelectWrap");
  if (lhWrap) {
    lhWrap.classList.toggle("active-lh-style", document.getElementById("toggleLH").checked);
  }

  const harmWrap = document.getElementById("harmonySelectWrap");
  if (harmWrap) {
    harmWrap.classList.toggle("active-harmony", document.getElementById("toggleDyads").checked);
  }

  parseSongSteps();
  if (typeof songNoteSteps !== "undefined" && songNoteSteps.length > 0) {
    const matchedStep = songNoteSteps.find(s => (s.measure || 1) >= prevMeasure);
    currentPracticeStep = matchedStep ? matchedStep.index : 0;
  } else {
    currentPracticeStep = 0;
  }
  if (typeof transportState !== "undefined") {
    transportState.currentStepIndex = currentPracticeStep;
  }

  renderSheetMusicScore();
  if (typeof updateTransportUI === "function") updateTransportUI();
  if (currentSong) renderSongTheoryDnaBar(currentSong);
  if (typeof onKeyboardLayoutChanged === "function") {
    onKeyboardLayoutChanged();
  }
}

function initCatalogAndLayerControls() {
  const searchInput = document.getElementById("catalogSearch");
  const toggleRH = document.getElementById("toggleRH");
  const toggleLH = document.getElementById("toggleLH");
  const toggleDyads = document.getElementById("toggleDyads");
  const toggleCheat = document.getElementById("toggleCheat");
  const toggleFingers = document.getElementById("toggleFingers");
  const toggleLyrics = document.getElementById("toggleLyrics");
  const toggleLabelLyrics = document.getElementById("toggleLabelLyrics");
  const harmonyTypeSelect = document.getElementById("harmonyTypeSelect");
  const lhStyleSelect = document.getElementById("lhStyleSelect");

  if (toggleLyrics) {
    try {
      const savedLyrics = localStorage.getItem("piano_show_lyrics");
      if (savedLyrics !== null) {
        toggleLyrics.checked = (savedLyrics === "true");
      }
    } catch (err) {}
    if (toggleLabelLyrics) {
      toggleLabelLyrics.classList.toggle("active-lyrics", toggleLyrics.checked);
    }
    toggleLyrics.addEventListener("change", () => {
      try {
        localStorage.setItem("piano_show_lyrics", toggleLyrics.checked.toString());
      } catch (err) {}
      if (toggleLabelLyrics) {
        toggleLabelLyrics.classList.toggle("active-lyrics", toggleLyrics.checked);
      }
      renderSheetMusicScore();
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", applyCatalogFilters);
  }
  
  const catalogKbFilterToggle = document.getElementById("catalogKbFilterToggle");
  if (catalogKbFilterToggle) {
    catalogKbFilterToggle.addEventListener("change", (e) => handleFilterByKeyboardToggle(e.target.checked));
  }
  
  const kbDockFilterCheckbox = document.getElementById("kbDockFilterCheckbox");
  if (kbDockFilterCheckbox) {
    kbDockFilterCheckbox.addEventListener("change", (e) => handleFilterByKeyboardToggle(e.target.checked));
  }
  
  const catalogKbScopeSelect = document.getElementById("catalogKbScopeSelect");
  if (catalogKbScopeSelect) {
    catalogKbScopeSelect.value = keyboardFilterScope;
    catalogKbScopeSelect.addEventListener("change", (e) => {
      keyboardFilterScope = e.target.value;
      try {
        localStorage.setItem("piano_keyboard_filter_scope", keyboardFilterScope);
      } catch (err) {}
      renderFilterPills();
      applyCatalogFilters();
      updateKeyboardRangeWarning();
    });
  }
  
  const kbWarningAutoFitBtn = document.getElementById("kbWarningAutoFitBtn");
  if (kbWarningAutoFitBtn) {
    kbWarningAutoFitBtn.addEventListener("click", () => autoFitKeyboardToSong(currentSong));
  }

  const kbWarningOctaveShiftBtn = document.getElementById("kbWarningOctaveShiftBtn");
  if (kbWarningOctaveShiftBtn) {
    kbWarningOctaveShiftBtn.addEventListener("click", () => shiftKeyboardToFitSong(currentSong, true));
  }
  
  const kbWarningShiftBtn = document.getElementById("kbWarningShiftBtn");
  if (kbWarningShiftBtn) {
    kbWarningShiftBtn.addEventListener("click", () => shiftKeyboardToFitSong(currentSong, false));
  }
  
  const kbWarningDismissBtn = document.getElementById("kbWarningDismissBtn");
  if (kbWarningDismissBtn) {
    kbWarningDismissBtn.addEventListener("click", () => {
      isKbWarningDismissedForSong = true;
      const banner = document.getElementById("keyboardRangeWarningBanner");
      if (banner) banner.style.display = "none";
    });
  }
  
  // Curriculum Tier Listener
  document.querySelectorAll(".level-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".level-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const lvl = parseInt(btn.dataset.level, 10);
      activeCurriculumLevel = lvl;
      const data = curriculumLevels[lvl];
  
      document.getElementById("curriculumBriefing").innerHTML = data.briefing;
  
      document.getElementById("toggleRH").checked = data.config.rh;
      document.getElementById("toggleLH").checked = data.config.lh;
      document.getElementById("toggleDyads").checked = data.config.dyads;
      document.getElementById("toggleCheat").checked = data.config.cheat;
      document.getElementById("toggleFingers").checked = data.config.fingers;
      if (data.config.harmonyType && harmonyTypeSelect) {
        harmonyTypeSelect.value = data.config.harmonyType;
        localStorage.setItem("piano_harmony_type", data.config.harmonyType);
      }
      if (data.config.lhStyle) {
        const lhSel = document.getElementById("lhStyleSelect");
        if (lhSel) {
          lhSel.value = data.config.lhStyle;
          localStorage.setItem("piano_lh_style", data.config.lhStyle);
        }
      }
  
      updateLayerToggleClasses();
  
      if (data.config.filter !== "all") {
        activeCategory = data.config.filter;
        document.querySelectorAll(".catalog-filter").forEach(b => {
          b.classList.toggle("active", b.dataset.filter === activeCategory);
        });
        applyCatalogFilters();
      }
    });
  });

  if (harmonyTypeSelect) {
    const savedHarmony = localStorage.getItem("piano_harmony_type");
    if (savedHarmony && Array.from(harmonyTypeSelect.options).some(o => o.value === savedHarmony)) {
      harmonyTypeSelect.value = savedHarmony;
    }
    harmonyTypeSelect.addEventListener("change", (e) => {
      localStorage.setItem("piano_harmony_type", e.target.value);
      if (!toggleDyads.checked) {
        toggleDyads.checked = true;
      }
      updateLayerToggleClasses();
    });
  }
  
  if (lhStyleSelect) {
    const savedLhStyle = localStorage.getItem("piano_lh_style");
    const activeCurrBtn = document.querySelector(".curr-btn.active");
    const initLvl = activeCurrBtn ? parseInt(activeCurrBtn.dataset.level, 10) : 1;
    if (initLvl <= 5) {
      lhStyleSelect.value = "roots";
    } else if (savedLhStyle && Array.from(lhStyleSelect.options).some(o => o.value === savedLhStyle)) {
      lhStyleSelect.value = savedLhStyle;
    }
    lhStyleSelect.addEventListener("change", (e) => {
      localStorage.setItem("piano_lh_style", e.target.value);
      if (!toggleLH.checked) {
        toggleLH.checked = true;
      }
      updateLayerToggleClasses();
    });
  }

  [toggleRH, toggleLH, toggleDyads, toggleCheat, toggleFingers].forEach(t => {
    t.addEventListener("change", () => {
      if (!toggleRH.checked && !toggleLH.checked && !toggleDyads.checked) toggleRH.checked = true;
      updateLayerToggleClasses();
    });
  });
  
  // Paper Theme (uses shared global isDarkPaper from js/state.js)
  document.getElementById("paperThemeBtn").addEventListener("click", () => {
    isDarkPaper = !isDarkPaper;
    const sheetSec = document.getElementById("sheetMusicSection");
    sheetSec.classList.toggle("dark-theme", isDarkPaper);
    document.getElementById("paperThemeBtn").textContent = isDarkPaper ? "🎨 Paper Theme: Studio Dark" : "🎨 Paper Theme: Vintage";
    renderSheetMusicScore();
  });

  const instBadge = document.getElementById("currentSongInstrumentBadge");
  if (instBadge) {
    instBadge.addEventListener("click", () => {
      if (typeof currentSynthInstrument !== "undefined" && currentSynthInstrument !== "auto") {
        setSynthInstrument("auto", true);
      } else {
        if (typeof initAudio === "function") initAudio();
        if (typeof playTone === "function") playTone(523.25, 0.45, 95, "rh");
      }
    });
  }
  
  document.getElementById("songDropdown").addEventListener("change", (e) => {
    const found = songDatabase.find(s => s.id === e.target.value);
    if (found) loadSong(found);
  });

  initRepertoireScaleBuilder();
}

function syncScaleBuilderFromSong(song) {
  if (!song || !song.scaleMeta) return;
  const rootEl = document.getElementById("repScaleRootSelect");
  const typeEl = document.getElementById("repScaleTypeSelect");
  const octEl = document.getElementById("repScaleOctavesSelect");
  const dirEl = document.getElementById("repScaleDirectionSelect");
  const handEl = document.getElementById("repScaleHandsSelect");
  if (rootEl && song.scaleMeta.root) rootEl.value = song.scaleMeta.root;
  if (typeEl && song.scaleMeta.scaleType) typeEl.value = song.scaleMeta.scaleType;
  if (octEl && song.scaleMeta.octaves) octEl.value = String(song.scaleMeta.octaves);
  if (dirEl && song.scaleMeta.direction) dirEl.value = song.scaleMeta.direction;
  if (handEl && song.scaleMeta.handMode) handEl.value = song.scaleMeta.handMode;
}

function loadCustomRepertoireScale() {
  if (!window.MusicTheory || typeof window.MusicTheory.buildScalePracticeSong !== "function") return;
  const root = document.getElementById("repScaleRootSelect")?.value || "C";
  const scaleType = document.getElementById("repScaleTypeSelect")?.value || "major";
  const octaves = parseInt(document.getElementById("repScaleOctavesSelect")?.value || "1", 10);
  const direction = document.getElementById("repScaleDirectionSelect")?.value || "asc_desc";
  const handMode = document.getElementById("repScaleHandsSelect")?.value || "both_parallel";

  const scaleSong = window.MusicTheory.buildScalePracticeSong({
    root,
    scaleType,
    octaves,
    direction,
    handMode,
    tempo: 96,
    isGeneratedScale: true
  });
  if (!scaleSong) return;

  const toggleRH = document.getElementById("toggleRH");
  const toggleLH = document.getElementById("toggleLH");
  const toggleDyads = document.getElementById("toggleDyads");
  const toggleFingers = document.getElementById("toggleFingers");
  const lhStyleSelect = document.getElementById("lhStyleSelect");

  if (toggleRH && toggleLH) {
    if (handMode === "rh_only") {
      toggleRH.checked = true;
      toggleLH.checked = false;
    } else if (handMode === "lh_only") {
      toggleRH.checked = false;
      toggleLH.checked = true;
    } else {
      toggleRH.checked = true;
      toggleLH.checked = true;
    }
  }
  if (toggleDyads) toggleDyads.checked = false;
  if (toggleFingers) toggleFingers.checked = true;
  if (lhStyleSelect) lhStyleSelect.value = "song";

  loadSong(scaleSong);
  updateLayerToggleClasses();
}

function openScaleStudioFromRepertoire() {
  const root = document.getElementById("repScaleRootSelect")?.value || "C";
  const scaleType = document.getElementById("repScaleTypeSelect")?.value || "major";
  const direction = document.getElementById("repScaleDirectionSelect")?.value || "asc_desc";
  const handMode = document.getElementById("repScaleHandsSelect")?.value || "both_parallel";

  if (typeof currentTonic !== "undefined") currentTonic = root;
  if (typeof currentScaleFormula !== "undefined") currentScaleFormula = scaleType;
  if (typeof currentScaleHand !== "undefined") currentScaleHand = (handMode === "lh_only") ? "lh" : "rh";
  if (typeof currentScaleDirection !== "undefined") currentScaleDirection = (direction === "asc") ? "asc" : "asc_desc";

  document.querySelectorAll("#tonicSelectorRow .tonic-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.tonic === root);
  });
  document.querySelectorAll("#scaleFormulaPills .scale-pill-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.scale === scaleType);
  });
  const studioHandSel = document.getElementById("scaleHandSelect");
  if (studioHandSel) studioHandSel.value = (handMode === "lh_only") ? "lh" : "rh";
  const studioDirSel = document.getElementById("scaleDirectionSelect");
  if (studioDirSel) studioDirSel.value = (direction === "asc") ? "asc" : "asc_desc";

  const scalesNav = document.querySelector('.mode-nav-btn[data-mode="scales"]');
  if (scalesNav) scalesNav.click();
}

function initRepertoireScaleBuilder() {
  const loadBtn = document.getElementById("repLoadScaleBtn");
  if (loadBtn) {
    loadBtn.addEventListener("click", loadCustomRepertoireScale);
  }
  const studioBtn = document.getElementById("repOpenScaleStudioBtn");
  if (studioBtn) {
    studioBtn.addEventListener("click", openScaleStudioFromRepertoire);
  }
}
