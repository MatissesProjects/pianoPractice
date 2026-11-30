// ============================================================================
// POLYPHONIC CHORD & CROSS-OCTAVE REACTIVE AUDIO-VISUAL FX ENGINE (Milestone 46)
// ============================================================================

const CHORD_FX_KEY_CLASSES = [
  "chord-fx-major",
  "chord-fx-minor",
  "chord-fx-dominant",
  "chord-fx-diminished",
  "chord-fx-suspended",
  "chord-fx-octave",
  "chord-fx-dyad",
  "chord-fx-cluster",
  "chord-fx-spread"
];

const chordFxState = {
  enabled: true,
  chordMode: "harmonic_bloom",   // "harmonic_bloom" | "chord_arp" | "power_swell" | "visual_only"
  octaveMode: "stereo_shimmer",  // "stereo_shimmer" | "octave_cascade" | "split_timbre" | "off"
  currentVoicing: null,
  lastPolyMidis: [],
  lastSignature: "",
  padVoices: [],
  arpTimerId: null,
  arpStepIdx: 0,
  cascadeTimers: [],
  audioDebounceTimer: null
};

function initChordOctaveFx() {
  try {
    const savedEnabled = localStorage.getItem("piano_chord_fx_enabled");
    if (savedEnabled !== null) chordFxState.enabled = (savedEnabled === "true");
    const savedChordMode = localStorage.getItem("piano_chord_fx_mode");
    if (savedChordMode) chordFxState.chordMode = savedChordMode;
    const savedOctaveMode = localStorage.getItem("piano_octave_fx_mode");
    if (savedOctaveMode) chordFxState.octaveMode = savedOctaveMode;
  } catch (e) {}

  const masterToggle = document.getElementById("toggleChordOctaveFx");
  if (masterToggle) {
    masterToggle.checked = chordFxState.enabled;
    masterToggle.addEventListener("change", () => {
      chordFxState.enabled = masterToggle.checked;
      try { localStorage.setItem("piano_chord_fx_enabled", chordFxState.enabled ? "true" : "false"); } catch (e) {}
      if (!chordFxState.enabled) {
        stopChordFxAudio();
        clearChordFxVisuals();
      } else {
        updateActiveChordRecognizer();
      }
    });
  }

  const chordSelect = document.getElementById("chordFxModeSelect");
  if (chordSelect) {
    chordSelect.value = chordFxState.chordMode;
    chordSelect.addEventListener("change", () => {
      chordFxState.chordMode = chordSelect.value;
      try { localStorage.setItem("piano_chord_fx_mode", chordFxState.chordMode); } catch (e) {}
      chordFxState.lastSignature = "";
      if (chordFxState.currentVoicing) {
        applyChordAndOctaveReaction(chordFxState.currentVoicing);
      }
    });
  }

  const octaveSelect = document.getElementById("octaveFxModeSelect");
  if (octaveSelect) {
    octaveSelect.value = chordFxState.octaveMode;
    octaveSelect.addEventListener("change", () => {
      chordFxState.octaveMode = octaveSelect.value;
      try { localStorage.setItem("piano_octave_fx_mode", chordFxState.octaveMode); } catch (e) {}
      chordFxState.lastSignature = "";
      if (chordFxState.currentVoicing) {
        applyChordAndOctaveReaction(chordFxState.currentVoicing);
      }
    });
  }

  const arpBtn = document.getElementById("chordFxArpBtn");
  if (arpBtn) {
    arpBtn.addEventListener("click", () => triggerChordFxArpStrum());
  }

  const echoBtn = document.getElementById("chordFxOctaveEchoBtn");
  if (echoBtn) {
    echoBtn.addEventListener("click", () => triggerChordFxOctaveEcho());
  }

  const invertBtn = document.getElementById("chordFxInvertBtn");
  if (invertBtn) {
    invertBtn.addEventListener("click", () => triggerChordFxInvert());
  }
}

function clearChordFxKeyClasses() {
  document.querySelectorAll(".piano-key").forEach(k => {
    k.classList.remove(...CHORD_FX_KEY_CLASSES);
  });
}

function clearChordFxVisuals() {
  clearChordFxKeyClasses();
  const stage = document.getElementById("sustainStage");
  if (stage) {
    stage.setAttribute("data-voicing-mode", "idle");
    stage.style.removeProperty("--voicing-accent");
    stage.style.removeProperty("--voicing-glow");
    stage.style.removeProperty("--voicing-border");
    stage.style.removeProperty("--voicing-tint");
  }
  const card = document.getElementById("chordVoicingCard");
  if (card) card.style.display = "none";

  const spanBar = document.getElementById("octaveSpanBar");
  if (spanBar) spanBar.style.display = "none";
}

function stopChordFxAudio() {
  if (chordFxState.audioDebounceTimer) {
    clearTimeout(chordFxState.audioDebounceTimer);
    chordFxState.audioDebounceTimer = null;
  }
  if (chordFxState.arpTimerId) {
    clearInterval(chordFxState.arpTimerId);
    chordFxState.arpTimerId = null;
  }
  chordFxState.arpStepIdx = 0;

  if (chordFxState.cascadeTimers.length > 0) {
    chordFxState.cascadeTimers.forEach(t => clearTimeout(t));
    chordFxState.cascadeTimers = [];
  }

  if (chordFxState.padVoices.length > 0) {
    const now = (typeof audioCtx !== "undefined" && audioCtx) ? audioCtx.currentTime : 0;
    const rel = 0.14;
    chordFxState.padVoices.forEach(v => {
      try {
        if (v.gain && v.gain.gain && audioCtx) {
          if (typeof smoothReleaseGainParam === "function") {
            smoothReleaseGainParam(v.gain.gain, now, rel);
          } else if (typeof v.gain.gain.cancelAndHoldAtTime === "function") {
            v.gain.gain.cancelAndHoldAtTime(now);
            v.gain.gain.setTargetAtTime(0, now, rel / 5);
          } else {
            v.gain.gain.cancelScheduledValues(now);
            v.gain.gain.setTargetAtTime(0, now, rel / 5);
          }
        }
        if (v.osc) {
          const stopAt = Math.max(now, v.startTime || now) + rel * 1.4 + 0.04;
          try { v.osc.stop(stopAt); } catch (e) {}
        }
      } catch (e) {}
    });
    chordFxState.padVoices = [];
  }
  chordFxState.lastSignature = "";
}

function spawnChordFxPadOsc(freq, targetGain, panValue = 0, waveType = "triangle", detuneCents = 0, attackSec = 0.18) {
  if (typeof audioCtx === "undefined" || !audioCtx) {
    if (typeof initAudio === "function") initAudio();
  }
  if (!audioCtx || typeof masterGainNode === "undefined" || !masterGainNode) return null;
  if (audioCtx.state === "suspended") {
    try { audioCtx.resume(); } catch (e) {}
  }

  const t0 = audioCtx.currentTime + 0.004;
  const osc = audioCtx.createOscillator();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();
  gain.gain.value = 0;

  osc.type = waveType;
  osc.frequency.setValueAtTime(freq, t0);
  if (detuneCents !== 0) osc.detune.setValueAtTime(detuneCents, t0);

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(Math.min(3600, Math.max(900, freq * 3.5)), t0);
  filter.Q.setValueAtTime(0.7, t0);

  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(Math.max(0.0005, targetGain), t0 + Math.max(0.02, attackSec));

  osc.connect(filter);
  filter.connect(gain);

  let panner = null;
  if (typeof audioCtx.createStereoPanner === "function") {
    panner = audioCtx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, panValue)), t0);
    gain.connect(panner);
    panner.connect(masterGainNode);
  } else {
    gain.connect(masterGainNode);
  }

  osc.onended = () => {
    try { osc.disconnect(); } catch (e) {}
    try { filter.disconnect(); } catch (e) {}
    try { gain.disconnect(); } catch (e) {}
    if (panner) { try { panner.disconnect(); } catch (e) {} }
  };

  osc.start(t0);
  const voice = { osc, filter, gain, panner, startTime: t0 };
  chordFxState.padVoices.push(voice);
  return voice;
}

function getChordFxActionLabel(voicing) {
  if (!voicing || !voicing.isPolyphonic) return "";
  const parts = [];
  if (chordFxState.chordMode === "harmonic_bloom") parts.push("🌸 Bloom Pad");
  else if (chordFxState.chordMode === "chord_arp") parts.push("🎹 Live Arp");
  else if (chordFxState.chordMode === "power_swell") parts.push("⚡ Chorus Swell");
  else parts.push("🎨 Visual Mode");

  if (voicing.spansOctaves && chordFxState.octaveMode !== "off") {
    if (chordFxState.octaveMode === "stereo_shimmer") parts.push("🌌 Wide Shimmer");
    else if (chordFxState.octaveMode === "octave_cascade") parts.push("🌊 Oct Cascade");
    else if (chordFxState.octaveMode === "split_timbre") parts.push("🎭 Split Layer");
  }
  return parts.join(" + ");
}

function updateChordFxActionButtons(hasPolyNotes) {
  const canPlay = Boolean(hasPolyNotes || chordFxState.lastPolyMidis.length >= 2);
  const arpBtn = document.getElementById("chordFxArpBtn");
  const echoBtn = document.getElementById("chordFxOctaveEchoBtn");
  const invertBtn = document.getElementById("chordFxInvertBtn");
  if (arpBtn) arpBtn.disabled = !canPlay;
  if (echoBtn) echoBtn.disabled = !canPlay;
  if (invertBtn) invertBtn.disabled = !canPlay;
}

function applyChordAndOctaveVisuals(voicing) {
  clearChordFxKeyClasses();

  const stage = document.getElementById("sustainStage");
  const card = document.getElementById("chordVoicingCard");
  const spanBar = document.getElementById("octaveSpanBar");

  if (!voicing || !chordFxState.enabled) {
    clearChordFxVisuals();
    updateChordFxActionButtons(false);
    return;
  }

  const theme = voicing.moodTheme || {
    id: "single",
    accentColor: "#fbbf24",
    glowColor: "rgba(251, 191, 36, 0.45)",
    borderColor: "rgba(251, 191, 36, 0.45)",
    bgTint: "rgba(251, 191, 36, 0.06)"
  };

  if (stage) {
    stage.setAttribute("data-voicing-mode", voicing.fxPlan.mode);
    stage.style.setProperty("--voicing-accent", theme.accentColor);
    stage.style.setProperty("--voicing-glow", theme.glowColor);
    stage.style.setProperty("--voicing-border", theme.borderColor);
    stage.style.setProperty("--voicing-tint", theme.bgTint);
  }

  // Single note: keep crisp standard amber single-note visual, hide chord card & octave bridge
  if (!voicing.isPolyphonic) {
    if (card) card.style.display = "none";
    if (spanBar) spanBar.style.display = "none";
    updateChordFxActionButtons(false);
    return;
  }

  // Remember latest polyphonic voicing for quick-play buttons (Arp / +1 Oct / Invert)
  chordFxState.lastPolyMidis = voicing.notes.map(n => n.num);
  updateChordFxActionButtons(true);

  // Distinct keyboard key aura for chords / octaves / dyads vs single notes
  const moodKeyClass = `chord-fx-${theme.id}`;
  voicing.notes.forEach(n => {
    const keyEl = findPianoKeyElement(n.pitch);
    if (keyEl) {
      keyEl.classList.add(moodKeyClass);
      if (voicing.spansOctaves) {
        keyEl.classList.add("chord-fx-spread");
      }
    }
  });

  // Live Voicing & Octave-Span Inspector Card
  if (card) {
    card.style.display = "flex";
    const badgeEl = document.getElementById("voicingCardBadge");
    const titleEl = document.getElementById("voicingCardTitle");
    const subEl = document.getElementById("voicingCardSubtitle");
    const metricsEl = document.getElementById("voicingCardMetrics");

    let badgeText = "CHORD";
    if (voicing.category === "octave") badgeText = voicing.octaveSpan >= 2 ? "MULTI-OCTAVE" : "OCTAVE";
    else if (voicing.category === "dyad") badgeText = voicing.spansOctaves ? "WIDE DYAD" : "DYAD";
    else if (voicing.category === "cluster") badgeText = voicing.spansOctaves ? "WIDE CLUSTER" : "CLUSTER";
    else if (voicing.spansOctaves) badgeText = voicing.octaveSpan >= 2 ? "WIDE CHORD" : "OPEN CHORD";

    if (badgeEl) badgeEl.textContent = badgeText;
    if (titleEl) titleEl.textContent = voicing.chord ? voicing.chord.name : voicing.notes.map(n => n.pitch).join(" + ");
    if (subEl) {
      const chordType = voicing.chord ? voicing.chord.type : "Polyphonic";
      subEl.textContent = `${chordType} • ${voicing.voicingSpread}`;
    }

    if (metricsEl) {
      const chips = [];
      chips.push(`<span class="voicing-metric-chip ${voicing.spansOctaves ? "is-octave-highlight" : ""}">↔ ${voicing.spanLabel}</span>`);
      if (voicing.octavesTouched.length >= 2) {
        chips.push(`<span class="voicing-metric-chip is-octave-highlight">🎹 Oct ${voicing.octavesTouched[0]}–${voicing.octavesTouched[voicing.octavesTouched.length - 1]}</span>`);
      }
      if (voicing.hasOctaveDoubling) {
        chips.push(`<span class="voicing-metric-chip is-octave-highlight">×2 ${voicing.doubledPitchClasses.join(", ")}</span>`);
      }
      if (voicing.handSplit && voicing.handSplit.isTwoHandSplit) {
        chips.push(`<span class="voicing-metric-chip">🖐️ Bass + Treble</span>`);
      }
      const fxLabel = getChordFxActionLabel(voicing);
      if (fxLabel) {
        chips.push(`<span class="voicing-metric-chip is-fx-active">${fxLabel}</span>`);
      }
      metricsEl.innerHTML = chips.join("");
    }
  }

  // Cross-Octave Span Bridge Bar above the Piano Keyboard
  if (spanBar) {
    if (voicing.spansOctaves) {
      spanBar.style.display = "flex";
      spanBar.style.setProperty("--voicing-accent", theme.accentColor);
      spanBar.style.setProperty("--voicing-glow", theme.glowColor);
      spanBar.style.setProperty("--voicing-border", theme.borderColor);

      const titleEl = document.getElementById("octaveSpanTitle");
      const detailEl = document.getElementById("octaveSpanDetail");
      const badgeEl = document.getElementById("octaveSpanBadge");
      const fillEl = document.getElementById("octaveSpanFill");

      if (titleEl) titleEl.textContent = voicing.octaveSpan >= 2 ? "Multi-Octave Spread" : "Cross-Octave Span";
      if (detailEl) detailEl.textContent = `${voicing.lowestPitch} ↔ ${voicing.highestPitch} • ${voicing.spanLabel}`;
      if (badgeEl) badgeEl.textContent = voicing.voicingSpread;

      if (fillEl) {
        const minVis = (typeof currentStartMidi === "number") ? currentStartMidi : 36;
        const countVis = (typeof currentKeyCount === "number" && currentKeyCount > 1) ? currentKeyCount - 1 : 36;
        const leftPct = Math.max(0, Math.min(95, ((voicing.lowestMidi - minVis) / countVis) * 100));
        const rightPct = Math.max(leftPct + 5, Math.min(100, ((voicing.highestMidi - minVis) / countVis) * 100));
        fillEl.style.left = `${leftPct.toFixed(1)}%`;
        fillEl.style.width = `${Math.max(5, rightPct - leftPct).toFixed(1)}%`;
      }
    } else {
      spanBar.style.display = "none";
    }
  }
}

function applyChordAndOctaveAudioFx(voicing) {
  if (!voicing || !chordFxState.enabled || !voicing.isPolyphonic) {
    stopChordFxAudio();
    return;
  }
  if (typeof isSynthAudioEnabled === "function" && !isSynthAudioEnabled()) {
    stopChordFxAudio();
    return;
  }
  if (typeof isMasterMuted !== "undefined" && isMasterMuted) {
    stopChordFxAudio();
    return;
  }

  const sig = `${voicing.notes.map(n => n.num).join(",")}|${chordFxState.chordMode}|${chordFxState.octaveMode}`;
  if (sig === chordFxState.lastSignature) return;

  stopChordFxAudio();

  // Short 70ms settle debounce prevents fast single-note legato runs (e.g. rapid C-D-E-F-G)
  // from spawning & immediately tearing down chord FX pad oscillators on brief finger overlap.
  chordFxState.audioDebounceTimer = setTimeout(() => {
    chordFxState.audioDebounceTimer = null;
    if (!chordFxState.enabled || !chordFxState.currentVoicing || !chordFxState.currentVoicing.isPolyphonic) return;
    const liveSig = `${chordFxState.currentVoicing.notes.map(n => n.num).join(",")}|${chordFxState.chordMode}|${chordFxState.octaveMode}`;
    if (liveSig !== sig) return;
    startChordAndOctaveAudioFxNow(voicing, sig);
  }, 70);
}

function startChordAndOctaveAudioFxNow(voicing, sig) {
  chordFxState.lastSignature = sig;

  const spread = voicing.fxPlan.stereoSpread || 0.4;
  const padGainBase = voicing.fxPlan.padGain || 0.14;
  const notes = voicing.notes;

  // 1. Chord Reaction Audio Layer (distinct from single note)
  if (chordFxState.chordMode === "harmonic_bloom") {
    const perNoteGain = Math.min(0.055, padGainBase / Math.max(2, notes.length));
    notes.forEach((n, idx) => {
      const freq = 440 * Math.pow(2, (n.num - 69) / 12);
      const pan = notes.length === 1 ? 0 : (-spread + (2 * spread * idx) / (notes.length - 1));
      spawnChordFxPadOsc(freq, perNoteGain, pan, "triangle", idx % 2 === 0 ? -4 : 4, 0.22);
    });
  } else if (chordFxState.chordMode === "power_swell") {
    const perNoteGain = Math.min(0.048, padGainBase / Math.max(2, notes.length));
    notes.forEach((n, idx) => {
      const freq = 440 * Math.pow(2, (n.num - 69) / 12);
      const pan = notes.length === 1 ? 0 : (-spread + (2 * spread * idx) / (notes.length - 1));
      spawnChordFxPadOsc(freq, perNoteGain, pan, "sine", -7, 0.14);
      spawnChordFxPadOsc(freq, perNoteGain * 0.75, -pan, "triangle", 7, 0.18);
    });
    // Sparkle overtone chime on the top note when a full chord lands
    if (voicing.isChord && typeof playTone === "function") {
      const topMidi = Math.min(108, voicing.highestMidi + 12);
      const topFreq = 440 * Math.pow(2, (topMidi - 69) / 12);
      playTone(topFreq, 0.55, 58, "rh", "celesta");
    }
  } else if (chordFxState.chordMode === "chord_arp") {
    // Tempo-synced live arpeggiator across held notes (and +1 octave if spanning octaves)
    const tempoSlider = document.getElementById("tempoSlider");
    const bpm = tempoSlider ? (parseInt(tempoSlider.value, 10) || 96) : 96;
    const stepMs = Math.max(95, Math.min(320, Math.round((60000 / bpm) / 2)));

    const arpMidis = notes.map(n => n.num);
    if (voicing.spansOctaves && arpMidis.length >= 2) {
      const topEcho = Math.min(108, arpMidis[arpMidis.length - 1] + 12);
      if (!arpMidis.includes(topEcho)) arpMidis.push(topEcho);
    }
    const sequence = arpMidis.length > 2
      ? [...arpMidis, ...arpMidis.slice(1, -1).reverse()]
      : [...arpMidis];

    chordFxState.arpStepIdx = 0;
    chordFxState.arpTimerId = setInterval(() => {
      if (!chordFxState.enabled || sequence.length === 0) {
        stopChordFxAudio();
        return;
      }
      const midiNum = sequence[chordFxState.arpStepIdx % sequence.length];
      chordFxState.arpStepIdx++;
      const freq = 440 * Math.pow(2, (midiNum - 69) / 12);
      if (typeof playTone === "function") {
        playTone(freq, (stepMs / 1000) * 1.15, 68, midiNum < 60 ? "lh" : "rh", "celesta");
      }
    }, stepMs);
  }

  // 2. Cross-Octave Audio Layer (active when notes span >= 12 semitones across octaves)
  if (voicing.spansOctaves && chordFxState.octaveMode !== "off") {
    if (chordFxState.octaveMode === "stereo_shimmer") {
      // Crystalline +1 octave shimmer on highest note + warm sub-bass anchor when crossing Middle C
      const shimmerMidi = Math.min(108, voicing.highestMidi + 12);
      const shimmerFreq = 440 * Math.pow(2, (shimmerMidi - 69) / 12);
      spawnChordFxPadOsc(shimmerFreq, 0.032, spread, "sine", 5, 0.28);

      if (voicing.fxPlan.subBassReinforce) {
        const subMidi = Math.max(24, voicing.lowestMidi - 12);
        const subFreq = 440 * Math.pow(2, (subMidi - 69) / 12);
        spawnChordFxPadOsc(subFreq, 0.045, -spread * 0.5, "sine", 0, 0.2);
      }
    } else if (chordFxState.octaveMode === "octave_cascade") {
      // Rising shimmering echo across the spanned octaves
      const cascadeNotes = [
        Math.min(108, voicing.lowestMidi + 12),
        Math.min(108, Math.round((voicing.lowestMidi + voicing.highestMidi) / 2) + 12),
        Math.min(108, voicing.highestMidi + 12)
      ];
      cascadeNotes.forEach((m, i) => {
        const tid = setTimeout(() => {
          const freq = 440 * Math.pow(2, (m - 69) / 12);
          if (typeof playTone === "function") {
            playTone(freq, 0.45, Math.max(40, 62 - i * 8), "rh", "celesta");
          }
        }, 85 + i * 95);
        chordFxState.cascadeTimers.push(tid);
      });
    } else if (chordFxState.octaveMode === "split_timbre") {
      // Deep warm bass pad under lowest octave + airy high strings shimmer on highest octave
      const bassFreq = 440 * Math.pow(2, (Math.max(24, voicing.lowestMidi - 12) - 69) / 12);
      spawnChordFxPadOsc(bassFreq, 0.055, -0.65, "sine", 0, 0.18);
      const highFreq = 440 * Math.pow(2, (Math.min(108, voicing.highestMidi + 12) - 69) / 12);
      spawnChordFxPadOsc(highFreq, 0.035, 0.65, "triangle", 6, 0.25);
    }
  }
}

function applyChordAndOctaveReaction(voicing) {
  chordFxState.currentVoicing = voicing || null;
  applyChordAndOctaveVisuals(voicing);
  applyChordAndOctaveAudioFx(voicing);
}

function getActiveOrLastPolyMidis() {
  if (chordFxState.currentVoicing && chordFxState.currentVoicing.isPolyphonic) {
    return chordFxState.currentVoicing.notes.map(n => n.num);
  }
  return chordFxState.lastPolyMidis.length >= 2 ? [...chordFxState.lastPolyMidis] : [];
}

function triggerChordFxArpStrum() {
  const midis = getActiveOrLastPolyMidis();
  if (midis.length < 2) return;
  if (typeof initAudio === "function") initAudio();

  // Build an expressive cross-octave arpeggio sweep
  const sweep = [...midis];
  const topOct = Math.min(108, midis[0] + 12 * (Math.floor((midis[midis.length - 1] - midis[0]) / 12) + 1));
  if (!sweep.includes(topOct)) sweep.push(topOct);

  sweep.forEach((m, idx) => {
    setTimeout(() => {
      const pitch = midiNumberToPitch(m);
      const freq = 440 * Math.pow(2, (m - 69) / 12);
      if (typeof playTone === "function") {
        playTone(freq, 0.65, 84, m < 60 ? "lh" : "rh");
      }
      if (typeof highlightPlaybackKey === "function" && pitch) {
        highlightPlaybackKey(pitch, m < 60 ? "lh" : "dyad", 420);
      }
    }, idx * 85);
  });
}

function triggerChordFxOctaveEcho() {
  const midis = getActiveOrLastPolyMidis();
  if (midis.length < 2) return;
  if (typeof initAudio === "function") initAudio();

  const shifted = midis.map(m => (m + 12 <= 108 ? m + 12 : m));
  shifted.forEach((m, idx) => {
    setTimeout(() => {
      const pitch = midiNumberToPitch(m);
      const freq = 440 * Math.pow(2, (m - 69) / 12);
      if (typeof playTone === "function") {
        playTone(freq, 0.85, 80, m < 60 ? "lh" : "rh", "celesta");
      }
      if (typeof highlightPlaybackKey === "function" && pitch) {
        highlightPlaybackKey(pitch, "dyad", 650);
      }
    }, idx * 30);
  });
}

function triggerChordFxInvert() {
  const midis = getActiveOrLastPolyMidis();
  if (midis.length < 2) return;
  if (typeof initAudio === "function") initAudio();

  const inverted = (window.MusicTheory && typeof window.MusicTheory.invertPlayedVoicing === "function")
    ? window.MusicTheory.invertPlayedVoicing(midis, 1)
    : midis;

  chordFxState.lastPolyMidis = [...inverted];

  inverted.forEach((m, idx) => {
    setTimeout(() => {
      const pitch = midiNumberToPitch(m);
      const freq = 440 * Math.pow(2, (m - 69) / 12);
      if (typeof playTone === "function") {
        playTone(freq, 0.9, 86, m < 60 ? "lh" : "rh");
      }
      if (typeof highlightPlaybackKey === "function" && pitch) {
        highlightPlaybackKey(pitch, m < 60 ? "lh" : "rh", 700);
      }
    }, idx * 25);
  });

  if (window.MusicTheory && typeof window.MusicTheory.analyzePlayedVoicing === "function") {
    const invVoicing = window.MusicTheory.analyzePlayedVoicing(inverted);
    if (invVoicing) {
      applyChordAndOctaveVisuals(invVoicing);
    }
  }
}
