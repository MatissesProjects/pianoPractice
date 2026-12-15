// ============================================================================
// CUSTOM SONG STUDIO, ABC 2.1 IMPORTER & LOCALSTORAGE PERSISTENCE (Milestone 57)
// ============================================================================

const CUSTOM_SONGS_STORAGE_KEY = "piano_custom_songs_v1";

(function initCustomSongsNamespace(global) {
  let editingSongId = null;
  let activeTab = "abc"; // "abc" | "manual"
  let currentParsedResult = null;
  let previewTimers = [];
  let isPreviewPlaying = false;
  let parseDebounceTimer = null;

  function getTheory() {
    return (typeof MusicTheory !== "undefined" ? MusicTheory : global.MusicTheory) || {};
  }

  function getSongDb() {
    if (typeof songDatabase !== "undefined" && Array.isArray(songDatabase)) return songDatabase;
    if (Array.isArray(global.songDatabase)) return global.songDatabase;
    return [];
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadCustomSongsFromStorage() {
    try {
      const raw = localStorage.getItem(CUSTOM_SONGS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveCustomSongsToStorage(list) {
    try {
      localStorage.setItem(CUSTOM_SONGS_STORAGE_KEY, JSON.stringify(Array.isArray(list) ? list : []));
      return true;
    } catch (e) {
      return false;
    }
  }

  function ensureUniqueCustomId(baseId, existingIdToKeep = null) {
    const db = getSongDb();
    const cleaned = String(baseId || "custom-song")
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "custom-song";
    const prefixed = cleaned.startsWith("custom-") ? cleaned : `custom-${cleaned}`;
    if (existingIdToKeep && prefixed === existingIdToKeep) return existingIdToKeep;
    const usedIds = new Set(db.filter(s => s && s.id !== existingIdToKeep).map(s => s.id));
    if (!usedIds.has(prefixed)) return prefixed;
    let counter = 2;
    while (usedIds.has(`${prefixed}-${counter}`)) counter++;
    return `${prefixed}-${counter}`;
  }

  function hydrateCustomSongsIntoDatabase() {
    const db = getSongDb();
    const T = getTheory();
    const stored = loadCustomSongsFromStorage();

    // Remove any previously injected custom songs from runtime array in-place
    for (let i = db.length - 1; i >= 0; i--) {
      if (db[i] && db[i].isCustom) {
        db.splice(i, 1);
      }
    }

    const builtInIds = new Set(db.map(s => s.id));
    stored.forEach(rawSong => {
      if (!rawSong || typeof rawSong !== "object") return;
      const norm = typeof T.normalizeCustomSong === "function"
        ? T.normalizeCustomSong(rawSong)
        : { valid: true, song: { ...rawSong, isCustom: true } };
      if (norm && norm.song) {
        const song = norm.song;
        song.isCustom = true;
        if (builtInIds.has(song.id)) {
          song.id = ensureUniqueCustomId(song.id);
        }
        db.push(song);
      }
    });

    if (typeof window !== "undefined") {
      window.songDatabase = db;
    }
    return db.filter(s => s && s.isCustom);
  }

  function syncAllModulesWithSongDatabase() {
    const db = getSongDb();
    if (typeof renderFilterPills === "function") renderFilterPills();
    if (typeof applyCatalogFilters === "function") applyCatalogFilters();
    else {
      if (typeof populateDropdown === "function") populateDropdown(db);
      if (typeof renderCatalog === "function") renderCatalog(db);
    }

    // Sync Vocal Studio if mounted
    if (global._pianoVocalStudioInstance && typeof global._pianoVocalStudioInstance.refreshSongs === "function") {
      global._pianoVocalStudioInstance.refreshSongs(db);
    }

    // Sync Tune Test if initialized
    if (global.TuneTestLab && typeof global.TuneTestLab.refreshSongs === "function") {
      global.TuneTestLab.refreshSongs();
    } else if (global.TuneTestLab && typeof global.TuneTestLab.renderTuneCatalog === "function") {
      global.TuneTestLab.renderTuneCatalog();
    }
  }

  function getCustomSongs() {
    return getSongDb().filter(s => s && s.isCustom);
  }

  function upsertCustomSong(songInput, existingId = null) {
    const T = getTheory();
    const norm = typeof T.normalizeCustomSong === "function"
      ? T.normalizeCustomSong(songInput)
      : { valid: true, errors: [], song: { ...songInput, isCustom: true } };

    if (!norm || !norm.song) {
      return { ok: false, errors: (norm && norm.errors) || ["Invalid custom song."], song: null };
    }

    const nowIso = new Date().toISOString();
    const savedSong = {
      ...norm.song,
      isCustom: true,
      id: existingId ? existingId : ensureUniqueCustomId(norm.song.id, null),
      createdAt: norm.song.createdAt || nowIso,
      updatedAt: nowIso
    };

    const stored = loadCustomSongsFromStorage();
    const idx = stored.findIndex(s => s && s.id === savedSong.id);
    if (idx >= 0) {
      savedSong.createdAt = stored[idx].createdAt || savedSong.createdAt;
      stored[idx] = savedSong;
    } else {
      stored.push(savedSong);
    }

    saveCustomSongsToStorage(stored);
    hydrateCustomSongsIntoDatabase();
    syncAllModulesWithSongDatabase();
    renderSavedCustomSongsList();

    return { ok: true, errors: [], song: savedSong };
  }

  function deleteCustomSong(songId) {
    if (!songId) return false;
    const stored = loadCustomSongsFromStorage();
    const next = stored.filter(s => s && s.id !== songId);
    if (next.length === stored.length) return false;

    saveCustomSongsToStorage(next);
    hydrateCustomSongsIntoDatabase();

    // If the currently loaded song was deleted, safely switch to first built-in song
    const db = getSongDb();
    if (typeof currentSong !== "undefined" && currentSong && currentSong.id === songId && db.length > 0) {
      if (typeof loadSong === "function") loadSong(db[0]);
    }

    syncAllModulesWithSongDatabase();
    renderSavedCustomSongsList();
    return true;
  }

  function stopPreviewAudio() {
    previewTimers.forEach(t => clearTimeout(t));
    previewTimers = [];
    isPreviewPlaying = false;
    const btn = document.getElementById("csStudioPreviewPlayBtn");
    if (btn) {
      btn.textContent = "▶ Audition Preview";
      btn.classList.remove("is-playing");
    }
  }

  function playPreviewAudio(song) {
    if (!song) return;
    if (isPreviewPlaying) {
      stopPreviewAudio();
      return;
    }
    const T = getTheory();
    if (typeof T.buildScoreModel !== "function") return;
    const showLH = Boolean(song.lh && song.lh.trim());
    const model = T.buildScoreModel(song, true, showLH, false, "song", "song");
    const steps = model.steps || [];
    if (steps.length === 0) return;

    if (typeof initAudio === "function") initAudio();
    const bpm = Math.max(30, Math.min(240, Number(song.tempo) || 100));
    const secPerBeat = 60 / bpm;
    const inst = song.instrument || "grand_piano";

    isPreviewPlaying = true;
    const btn = document.getElementById("csStudioPreviewPlayBtn");
    if (btn) {
      btn.textContent = "■ Stop Preview";
      btn.classList.add("is-playing");
    }

    let cursorMs = 0;
    steps.forEach(step => {
      const stepMs = (step.beats || 1) * secPerBeat * 1000;
      const tid = setTimeout(() => {
        if (!isPreviewPlaying) return;
        const playList = [];
        if (step.rh && step.rh.pitch && step.rh.pitch !== "-") {
          step.rh.pitch.split("+").forEach(p => playList.push({ pitch: p, dur: (step.rh.beats || 1) * secPerBeat, vel: 0.78 }));
        }
        if (step.lh && step.lh.pitch && step.lh.pitch !== "-") {
          step.lh.pitch.split("+").forEach(p => playList.push({ pitch: p, dur: (step.lh.beats || 1) * secPerBeat, vel: 0.56 }));
        }
        playList.forEach(n => {
          const freq = typeof T.pitchToFreq === "function" ? T.pitchToFreq(n.pitch) : null;
          if (freq && typeof playTone === "function") {
            playTone(freq, Math.max(0.14, n.dur * 0.92), n.vel, inst, "center");
          }
        });
      }, cursorMs);
      previewTimers.push(tid);
      cursorMs += stepMs;
    });

    const endTimer = setTimeout(() => {
      stopPreviewAudio();
    }, cursorMs + 250);
    previewTimers.push(endTimer);
  }

  function getAbcOptionsFromUI() {
    const instSel = document.getElementById("csStudioInstrumentSelect");
    const catSel = document.getElementById("csStudioCategoryInput");
    const bassSel = document.getElementById("csStudioBassStyleSelect");
    const opts = {
      instrument: instSel ? instSel.value : undefined,
      category: (catSel && catSel.value.trim()) ? catSel.value.trim() : "Custom Songs",
      bassStyle: bassSel ? bassSel.value : "chords"
    };
    if (opts.instrument === "auto") delete opts.instrument;
    if (editingSongId) opts.id = editingSongId;
    return opts;
  }

  function renderPreviewDiagnostics(result) {
    const statusBox = document.getElementById("csStudioStatusBanner");
    const metaRow = document.getElementById("csStudioMetaPills");
    const svgEl = document.getElementById("csStudioPreviewSvg");
    const saveBtn = document.getElementById("csStudioSaveBtn");
    const playBtn = document.getElementById("csStudioPreviewPlayBtn");

    if (!result || !result.song) {
      if (statusBox) {
        statusBox.className = "cs-studio-status is-error";
        statusBox.textContent = (result && result.errors && result.errors.length > 0)
          ? `⚠️ ${result.errors.join(" • ")}`
          : "Paste or write ABC notation (or switch to Manual Editor) to see live sheet music.";
      }
      if (metaRow) metaRow.innerHTML = "";
      if (svgEl) svgEl.innerHTML = "";
      if (saveBtn) saveBtn.disabled = true;
      if (playBtn) playBtn.disabled = true;
      return;
    }

    const song = result.song;
    const meta = result.meta || {};
    const hasErrors = Array.isArray(result.errors) && result.errors.length > 0;
    const hasWarnings = Array.isArray(result.warnings) && result.warnings.length > 0;

    if (statusBox) {
      if (hasErrors) {
        statusBox.className = "cs-studio-status is-error";
        statusBox.textContent = `⚠️ Issues: ${result.errors.slice(0, 3).join(" • ")}`;
      } else if (hasWarnings) {
        statusBox.className = "cs-studio-status is-warn";
        statusBox.textContent = `✓ Parsed cleanly! Note: ${result.warnings.slice(0, 2).join(" • ")}`;
      } else {
        statusBox.className = "cs-studio-status is-valid";
        statusBox.textContent = `✓ Valid score ready to save & practice — "${song.title}"`;
      }
    }

    if (metaRow) {
      const pills = [
        `🎵 ${song.title}`,
        `🎼 Key: ${song.keySignature || meta.key || "C"}`,
        `⏱️ ${song.timeSig} @ ${song.tempo} BPM`,
        `📏 ${meta.measureCount || (song.rh.split("|").length)} Bars`
      ];
      if (meta.chords && meta.chords.length > 0) {
        pills.push(`🎹 Chords: ${meta.chords.join(", ")}`);
      }
      if (song.lyrics) {
        pills.push("🎤 Lyrics Synced");
      }
      metaRow.innerHTML = pills.map(p => `<span class="cs-studio-meta-pill">${escapeHtml(p)}</span>`).join("");
    }

    if (svgEl && typeof renderSongPreviewSvg === "function") {
      renderSongPreviewSvg(svgEl, song, { showLH: true, showLyrics: Boolean(song.lyrics) });
    }

    if (saveBtn) saveBtn.disabled = hasErrors;
    if (playBtn) playBtn.disabled = false;
  }

  function runLiveAbcParse() {
    const T = getTheory();
    const textarea = document.getElementById("csStudioAbcInput");
    if (!textarea || typeof T.parseAbcNotation !== "function") return;
    const text = textarea.value;
    if (!text.trim()) {
      currentParsedResult = null;
      renderPreviewDiagnostics(null);
      return;
    }
    const opts = getAbcOptionsFromUI();
    currentParsedResult = T.parseAbcNotation(text, opts);
    renderPreviewDiagnostics(currentParsedResult);
  }

  function runLiveManualParse() {
    const T = getTheory();
    if (typeof T.normalizeCustomSong !== "function") return;
    const raw = {
      id: editingSongId || undefined,
      title: (document.getElementById("csManualTitle")?.value || "").trim() || "Untitled Custom Song",
      category: (document.getElementById("csManualCategory")?.value || "").trim() || "Custom Songs",
      tempo: parseInt(document.getElementById("csManualTempo")?.value || "100", 10) || 100,
      timeSig: (document.getElementById("csManualTimeSig")?.value || "4/4").trim() || "4/4",
      instrument: document.getElementById("csManualInstrument")?.value || "grand_piano",
      rh: (document.getElementById("csManualRh")?.value || "").trim(),
      lh: (document.getElementById("csManualLh")?.value || "").trim(),
      dyads: (document.getElementById("csManualDyads")?.value || "").trim(),
      lyrics: (document.getElementById("csManualLyrics")?.value || "").trim(),
      tip: (document.getElementById("csManualTip")?.value || "").trim()
    };
    const res = T.normalizeCustomSong(raw);
    currentParsedResult = {
      valid: res.valid,
      errors: res.errors || [],
      warnings: [],
      song: res.song,
      meta: res.song ? {
        title: res.song.title,
        timeSig: res.song.timeSig,
        tempo: res.song.tempo,
        measureCount: res.song.rh.split("|").length,
        hasLyrics: Boolean(res.song.lyrics)
      } : null
    };
    renderPreviewDiagnostics(currentParsedResult);
  }

  function populateManualFormFromSong(song) {
    if (!song) return;
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v == null ? "" : String(v); };
    setVal("csManualTitle", song.title || "");
    setVal("csManualCategory", song.category || "Custom Songs");
    setVal("csManualTempo", song.tempo || 100);
    setVal("csManualTimeSig", song.timeSig || "4/4");
    setVal("csManualInstrument", song.instrument || "grand_piano");
    setVal("csManualRh", song.rh || "");
    setVal("csManualLh", song.lh || "");
    setVal("csManualDyads", song.dyads || "");
    setVal("csManualLyrics", song.lyrics || "");
    setVal("csManualTip", song.tip || "");
  }

  function switchStudioTab(tab) {
    activeTab = tab === "manual" ? "manual" : "abc";
    document.querySelectorAll(".cs-studio-tab-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.tab === activeTab);
    });
    const abcPane = document.getElementById("csStudioAbcPane");
    const manualPane = document.getElementById("csStudioManualPane");
    if (abcPane) abcPane.style.display = activeTab === "abc" ? "block" : "none";
    if (manualPane) manualPane.style.display = activeTab === "manual" ? "block" : "none";

    if (activeTab === "manual") {
      // Sync current parsed ABC song into manual form if manual RH is empty or just switched from ABC
      if (currentParsedResult && currentParsedResult.song) {
        populateManualFormFromSong(currentParsedResult.song);
      }
      runLiveManualParse();
    } else {
      runLiveAbcParse();
    }
  }

  function renderSavedCustomSongsList() {
    const listEl = document.getElementById("csStudioSavedList");
    const countEl = document.getElementById("csStudioSavedCount");
    const customs = getCustomSongs();
    if (countEl) countEl.textContent = String(customs.length);
    if (!listEl) return;

    if (customs.length === 0) {
      listEl.innerHTML = `<div class="cs-studio-empty-saved">No custom songs saved yet. Paste any ABC score above and click <strong>Save &amp; Practice</strong>!</div>`;
      return;
    }

    listEl.innerHTML = customs.map(song => `
      <div class="cs-saved-row" data-song-id="${escapeHtml(song.id)}">
        <div class="cs-saved-info">
          <strong class="cs-saved-title">${escapeHtml(song.title)}</strong>
          <span class="cs-saved-meta">${escapeHtml(song.timeSig || "4/4")} · ${song.tempo || 100} BPM · ${escapeHtml(song.category || "Custom Songs")}${song.lyrics ? " · 🎤 Lyrics" : ""}</span>
        </div>
        <div class="cs-saved-actions">
          <button type="button" class="cs-mini-btn cs-mini-load" data-cs-act="load" data-id="${escapeHtml(song.id)}" title="Load onto main score">▶ Load</button>
          <button type="button" class="cs-mini-btn cs-mini-edit" data-cs-act="edit" data-id="${escapeHtml(song.id)}" title="Edit this custom song">✏️ Edit</button>
          <button type="button" class="cs-mini-btn cs-mini-export" data-cs-act="export-abc" data-id="${escapeHtml(song.id)}" title="Download as .abc file">⬇ .abc</button>
          <button type="button" class="cs-mini-btn cs-mini-delete" data-cs-act="delete" data-id="${escapeHtml(song.id)}" title="Delete custom song">🗑️</button>
        </div>
      </div>
    `).join("");

    listEl.querySelectorAll("[data-cs-act]").forEach(btn => {
      btn.addEventListener("click", () => {
        const act = btn.dataset.csAct;
        const id = btn.dataset.id;
        const found = getCustomSongs().find(s => s.id === id);
        if (act === "load" && found) {
          closeModal();
          loadAndActivateCustomSong(found);
        } else if (act === "edit" && found) {
          openModal({ song: found, isEdit: true });
        } else if (act === "export-abc" && found) {
          downloadSongAsAbc(found);
        } else if (act === "delete" && found) {
          deleteCustomSong(id);
        }
      });
    });
  }

  function downloadTextFile(filename, content, mime = "text/plain;charset=utf-8") {
    try {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {}
  }

  function downloadSongAsAbc(song) {
    const T = getTheory();
    const abc = typeof T.exportSongToAbc === "function" ? T.exportSongToAbc(song) : (song.abcSource || "");
    const safeName = (song.title || "custom-song").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "custom-song";
    downloadTextFile(`${safeName}.abc`, abc, "text/plain;charset=utf-8");
  }

  function loadAndActivateCustomSong(song) {
    if (!song) return;
    // Automatically enable Lyrics if the custom song includes lyrics
    const lyricsToggle = document.getElementById("toggleLyrics");
    if (song.lyrics && lyricsToggle && !lyricsToggle.checked) {
      lyricsToggle.checked = true;
      try { localStorage.setItem("piano_show_lyrics", "true"); } catch (e) {}
      const lbl = document.getElementById("toggleLabelLyrics");
      if (lbl) lbl.classList.add("active-lyrics");
    }
    // Use Song Arrangement LH style when custom song has explicit chord voicings
    const lhStyleSel = document.getElementById("lhStyleSelect");
    if (song.chordEvents && song.chordEvents.length > 0 && lhStyleSel) {
      lhStyleSel.value = "song";
    }
    if (typeof loadSong === "function") {
      loadSong(song);
    }
  }

  function openModal(opts = {}) {
    const modal = document.getElementById("customSongModal");
    if (!modal) return;
    stopPreviewAudio();

    const T = getTheory();
    const titleEl = document.getElementById("csStudioModalTitle");
    const saveBtn = document.getElementById("csStudioSaveBtn");
    const abcInput = document.getElementById("csStudioAbcInput");
    const catInput = document.getElementById("csStudioCategoryInput");
    const instSelect = document.getElementById("csStudioInstrumentSelect");

    editingSongId = (opts.isEdit && opts.song && opts.song.isCustom) ? opts.song.id : null;

    if (titleEl) {
      titleEl.textContent = editingSongId
        ? `Edit Custom Song — ${opts.song.title}`
        : (opts.song ? `Fork & Customize — ${opts.song.title}` : "Add Custom Song (ABC Notation & Manual Studio)");
    }
    if (saveBtn) {
      saveBtn.textContent = editingSongId ? "💾 Update & Practice Song" : "💾 Save & Practice Song";
    }

    if (opts.song) {
      const abcText = opts.song.abcSource || (typeof T.exportSongToAbc === "function" ? T.exportSongToAbc(opts.song) : "");
      if (abcInput) abcInput.value = abcText;
      if (catInput) catInput.value = opts.song.isCustom ? (opts.song.category || "Custom Songs") : "Custom Songs";
      if (instSelect) instSelect.value = opts.song.instrument || "auto";
      populateManualFormFromSong({
        ...opts.song,
        title: opts.isEdit ? opts.song.title : `${opts.song.title} (Custom)`,
        category: opts.song.isCustom ? (opts.song.category || "Custom Songs") : "Custom Songs"
      });
      switchStudioTab(opts.tab || (opts.song.abcSource || abcText ? "abc" : "manual"));
    } else if (typeof opts.abcText === "string") {
      if (abcInput) abcInput.value = opts.abcText;
      if (catInput) catInput.value = "Custom Songs";
      if (instSelect) instSelect.value = "auto";
      switchStudioTab("abc");
    } else {
      if (catInput) catInput.value = "Custom Songs";
      if (instSelect) instSelect.value = "auto";
      switchStudioTab(opts.tab || "abc");
    }

    renderSavedCustomSongsList();
    modal.style.display = "flex";
    if (activeTab === "abc" && abcInput) {
      setTimeout(() => abcInput.focus(), 40);
    }
  }

  function closeModal() {
    stopPreviewAudio();
    const modal = document.getElementById("customSongModal");
    if (modal) modal.style.display = "none";
  }

  function handleSaveCurrentSong() {
    if (activeTab === "abc") runLiveAbcParse();
    else runLiveManualParse();

    if (!currentParsedResult || !currentParsedResult.song || (currentParsedResult.errors && currentParsedResult.errors.length > 0)) {
      return null;
    }

    const res = upsertCustomSong(currentParsedResult.song, editingSongId);
    if (!res.ok) {
      renderPreviewDiagnostics({ ...currentParsedResult, errors: res.errors });
      return null;
    }

    closeModal();
    loadAndActivateCustomSong(res.song);
    return res.song;
  }

  function handleImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || "");
      const nameLower = (file.name || "").toLowerCase();
      if (nameLower.endsWith(".json")) {
        try {
          const parsed = JSON.parse(content);
          const list = Array.isArray(parsed) ? parsed : [parsed];
          let importedCount = 0;
          list.forEach(item => {
            const r = upsertCustomSong(item, null);
            if (r.ok) importedCount++;
          });
          renderSavedCustomSongsList();
          const statusBox = document.getElementById("csStudioStatusBanner");
          if (statusBox) {
            statusBox.className = "cs-studio-status is-valid";
            statusBox.textContent = `✓ Imported ${importedCount} custom song${importedCount === 1 ? "" : "s"} from JSON!`;
          }
        } catch (err) {
          const statusBox = document.getElementById("csStudioStatusBanner");
          if (statusBox) {
            statusBox.className = "cs-studio-status is-error";
            statusBox.textContent = `⚠️ Invalid JSON file: ${err.message}`;
          }
        }
      } else {
        // Treat as ABC notation file (.abc / .txt)
        const abcInput = document.getElementById("csStudioAbcInput");
        if (abcInput) abcInput.value = content;
        switchStudioTab("abc");
      }
    };
    reader.readAsText(file);
  }

  function initCustomSongStudio() {
    hydrateCustomSongsIntoDatabase();

    // Populate ABC sample presets dropdown
    const T = getTheory();
    const presetSel = document.getElementById("csStudioSampleSelect");
    if (presetSel && Array.isArray(T.ABC_SAMPLE_PRESETS)) {
      presetSel.innerHTML = `<option value="">✨ Load Sample ABC...</option>` +
        T.ABC_SAMPLE_PRESETS.map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.label)}</option>`).join("");
      presetSel.addEventListener("change", () => {
        const chosen = T.ABC_SAMPLE_PRESETS.find(p => p.id === presetSel.value);
        if (chosen) {
          const abcInput = document.getElementById("csStudioAbcInput");
          if (abcInput) abcInput.value = chosen.abc;
          editingSongId = null;
          runLiveAbcParse();
          presetSel.value = "";
        }
      });
    }

    // Modal launch buttons
    document.getElementById("openCustomSongModalBtn")?.addEventListener("click", () => openModal());
    document.getElementById("catalogAddCustomSongBtn")?.addEventListener("click", () => openModal());
    document.getElementById("sheetEditCustomSongBtn")?.addEventListener("click", () => {
      if (typeof currentSong !== "undefined" && currentSong) {
        openModal({ song: currentSong, isEdit: Boolean(currentSong.isCustom) });
      } else {
        openModal();
      }
    });

    // Close modal controls
    document.getElementById("csStudioCloseBtn")?.addEventListener("click", closeModal);
    document.getElementById("csStudioCancelBtn")?.addEventListener("click", closeModal);
    document.getElementById("customSongModal")?.addEventListener("click", (e) => {
      if (e.target && e.target.id === "customSongModal") closeModal();
    });

    // Tabs
    document.querySelectorAll(".cs-studio-tab-btn").forEach(btn => {
      btn.addEventListener("click", () => switchStudioTab(btn.dataset.tab));
    });

    // Live ABC input listeners
    const abcInput = document.getElementById("csStudioAbcInput");
    abcInput?.addEventListener("input", () => {
      clearTimeout(parseDebounceTimer);
      parseDebounceTimer = setTimeout(runLiveAbcParse, 110);
    });
    document.getElementById("csStudioInstrumentSelect")?.addEventListener("change", runLiveAbcParse);
    document.getElementById("csStudioBassStyleSelect")?.addEventListener("change", runLiveAbcParse);
    document.getElementById("csStudioCategoryInput")?.addEventListener("input", () => {
      clearTimeout(parseDebounceTimer);
      parseDebounceTimer = setTimeout(runLiveAbcParse, 150);
    });

    // Manual inputs live parse
    ["csManualTitle", "csManualCategory", "csManualTempo", "csManualTimeSig", "csManualInstrument",
      "csManualRh", "csManualLh", "csManualDyads", "csManualLyrics", "csManualTip"].forEach(id => {
      const el = document.getElementById(id);
      el?.addEventListener("input", () => {
        clearTimeout(parseDebounceTimer);
        parseDebounceTimer = setTimeout(runLiveManualParse, 140);
      });
      el?.addEventListener("change", runLiveManualParse);
    });

    // Clear ABC button
    document.getElementById("csStudioClearBtn")?.addEventListener("click", () => {
      stopPreviewAudio();
      editingSongId = null;
      if (abcInput) abcInput.value = "";
      currentParsedResult = null;
      renderPreviewDiagnostics(null);
    });

    // Convert Manual -> ABC button
    document.getElementById("csManualToAbcBtn")?.addEventListener("click", () => {
      runLiveManualParse();
      if (currentParsedResult && currentParsedResult.song && typeof T.exportSongToAbc === "function") {
        const copy = { ...currentParsedResult.song };
        delete copy.abcSource;
        const abcStr = T.exportSongToAbc(copy);
        if (abcInput) abcInput.value = abcStr;
        switchStudioTab("abc");
      }
    });

    // Audition preview & save buttons
    document.getElementById("csStudioPreviewPlayBtn")?.addEventListener("click", () => {
      if (currentParsedResult && currentParsedResult.song) {
        playPreviewAudio(currentParsedResult.song);
      }
    });
    document.getElementById("csStudioSaveBtn")?.addEventListener("click", handleSaveCurrentSong);

    // File import (.abc / .json) & Export All JSON
    const fileInput = document.getElementById("csStudioFileInput");
    document.getElementById("csStudioImportFileBtn")?.addEventListener("click", () => fileInput?.click());
    fileInput?.addEventListener("change", (e) => {
      const f = e.target && e.target.files && e.target.files[0];
      if (f) handleImportFile(f);
      if (fileInput) fileInput.value = "";
    });

    document.getElementById("csStudioExportJsonBtn")?.addEventListener("click", () => {
      const customs = getCustomSongs();
      if (customs.length === 0) return;
      downloadTextFile("piano-practice-custom-songs.json", JSON.stringify(customs, null, 2), "application/json");
    });

    renderSavedCustomSongsList();
  }

  global.initCustomSongStudio = initCustomSongStudio;
  global.CustomSongStudio = {
    STORAGE_KEY: CUSTOM_SONGS_STORAGE_KEY,
    init: initCustomSongStudio,
    open: openModal,
    close: closeModal,
    getCustomSongs,
    loadCustomSongsFromStorage,
    hydrateCustomSongsIntoDatabase,
    upsertCustomSong,
    deleteCustomSong,
    syncAllModulesWithSongDatabase,
    loadAndActivateCustomSong,
    downloadSongAsAbc,
    runLiveAbcParse,
    runLiveManualParse,
    handleSaveCurrentSong,
    stopPreviewAudio
  };
})(typeof window !== "undefined" ? window : globalThis);
