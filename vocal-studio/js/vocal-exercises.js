// ============================================================================
// VOCAL STUDIO — WARMUPS, SCALES, INTERVALS & SONGS.JS ADAPTER
// Built-in vocal workouts + standalone parser for pianoPractice songs.js format
// Zero upward dependencies (UMD: Browser + Node.js)
// ============================================================================

(function (root, factory) {
  const theory = (typeof module === "object" && module.exports)
    ? require("./vocal-theory.js")
    : (root.VocalStudioModules && root.VocalStudioModules.VocalTheory);
  const api = factory(theory);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (typeof window !== "undefined") {
    window.VocalStudioModules = window.VocalStudioModules || {};
    window.VocalStudioModules.VocalExercises = api;
  } else if (root) {
    root.VocalStudioModules = root.VocalStudioModules || {};
    root.VocalStudioModules.VocalExercises = api;
  }
})(typeof self !== "undefined" ? self : this, function (VocalTheory) {

  const BUILTIN_VOCAL_SONGS = [
    {
      id: "vs-ode-to-joy",
      title: "Ode to Joy (Vocal Etude)",
      category: "Vocal Starter",
      tempo: 96,
      timeSig: "4/4",
      tip: "Sing on warm 'Ah' or lyrics — keep every repeated note connected with steady airflow.",
      rh: "E4:1 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1 | C4:1 C4:1 D4:1 E4:1 | E4:1.5 D4:0.5 D4:2 | E4:1 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1 | C4:1 C4:1 D4:1 E4:1 | D4:1.5 C4:0.5 C4:2",
      lyrics: "Joy- ful, joy- ful, | we a- dore Thee, | God of glo- ry, | Lord of love! | Hearts un- fold like | flow'rs be- fore Thee, | O- p'ning to the | sun a- bove."
    },
    {
      id: "vs-amazing-grace",
      title: "Amazing Grace (Breath & Legato)",
      category: "Vocal Classic",
      tempo: 78,
      timeSig: "3/4",
      tip: "Ideal for resonant leaps (P4 & M3) — breathe deeply before the pickup note and float the top notes.",
      rh: "-:2 D4:1 | G4:2 B4:0.5 G4:0.5 | B4:2 A4:1 | G4:2 E4:1 | D4:2 D4:1 | G4:2 B4:0.5 G4:0.5 | B4:2 A4:1 | D5:3",
      lyrics: "_ A- | ma- zing _ | grace! How | sweet the | sound That | saved a _ | wretch like | me!"
    },
    {
      id: "vs-twinkle-vowel",
      title: "Twinkle Star (Perfect 5th Pitch Lock)",
      category: "Vocal Starter",
      tempo: 92,
      timeSig: "4/4",
      tip: "Focus on nailing the clean Perfect 5th leap from C4 to G4 without scooping underneath.",
      rh: "C4:1 C4:1 G4:1 G4:1 | A4:1 A4:1 G4:2 | F4:1 F4:1 E4:1 E4:1 | D4:1 D4:1 C4:2",
      lyrics: "Twin- kle twin- kle | lit- tle star, | How I won- der | what you are!"
    },
    {
      id: "vs-scarborough-fair",
      title: "Scarborough Fair (Dorian Line)",
      category: "Vocal Folk",
      tempo: 88,
      timeSig: "3/4",
      tip: "Sustain the dotted half notes with gentle, relaxed vibrato and crisp vowel transitions.",
      rh: "D4:2 D4:1 | A4:2 A4:1 | E4:1.5 F4:0.5 E4:1 | D4:3 | -:1 A4:1 C5:1 | D5:2 C5:1 | A4:1 B4:1 G4:1 | A4:3",
      lyrics: "Are you | go- ing | to Scar- bo- rough | Fair? | _ Pars- ley, | sage, rose- | ma- ry and | thyme."
    },
    {
      id: "vs-happy-birthday",
      title: "Happy Birthday (Octave Leap Trainer)",
      category: "Vocal Essential",
      tempo: 94,
      timeSig: "3/4",
      tip: "One of the most famously sung tunes — nail the big octave leap on bar 5 cleanly!",
      rh: "-:2 C4:0.5 C4:0.5 | D4:1 C4:1 F4:1 | E4:2 C4:0.5 C4:0.5 | D4:1 C4:1 G4:1 | F4:2 C4:0.5 C4:0.5 | C5:1 A4:1 F4:1 | E4:1 D4:2 | Bb4:0.5 Bb4:0.5 A4:1 F4:1 | G4:1 F4:2",
      lyrics: "_ Hap- py | birth- day to | you, Hap- py | birth- day to | you, Hap- py | birth- day dear | friend, _ | Hap- py birth- day to | you! _"
    }
  ];

  const WARMUP_PRESETS = [
    {
      id: "five_tone_major",
      title: "5-Tone Lip Trill / 'Mah' Warmup",
      patternKey: "five_tone_major",
      vowelCue: "Sing on 'Mah' or gentle lip trill (Brrr)",
      tempo: 92,
      coaching: "Keep jaw loose and eyebrows relaxed as you climb Do–Re–Mi–Fa–So and glide back down."
    },
    {
      id: "major",
      title: "Full 1-Octave Major Scale",
      patternKey: "major",
      vowelCue: "Sing 'Do Re Mi Fa So La Ti Do' or open 'Ah'",
      tempo: 88,
      coaching: "Support the top 3 notes (La–Ti–Do) with steady lower-rib expansion instead of throat squeeze."
    },
    {
      id: "natural_minor",
      title: "Natural Minor Scale (Expressive)",
      patternKey: "natural_minor",
      vowelCue: "Sing on warm 'Ooh' or 'Moh'",
      tempo: 86,
      coaching: "Listen carefully to the lowered 3rd, 6th, and 7th scale degrees so they don't drift sharp."
    },
    {
      id: "major_arpeggio",
      title: "Major Triad Arpeggio (1–3–5–8–5–3–1)",
      patternKey: "major_arpeggio",
      vowelCue: "Sing 'Nee-Nah-Nah-Nee' or 'Vee'",
      tempo: 84,
      coaching: "Think of the top octave note BEFORE you leap — land cleanly on pitch center without scooping."
    },
    {
      id: "minor_arpeggio",
      title: "Minor Triad Arpeggio (1–♭3–5–8)",
      patternKey: "minor_arpeggio",
      vowelCue: "Sing on resonant 'Loo'",
      tempo: 84,
      coaching: "Anchor the minor 3rd solidly — singers often drift sharp on minor 3rds when ascending."
    },
    {
      id: "pentatonic_major",
      title: "Pop & Soul Pentatonic Riff",
      patternKey: "pentatonic_major",
      vowelCue: "Sing on nimble 'Yah' or 'Hey'",
      tempo: 96,
      coaching: "Great for agile pop phrasing — keep each note crisp and distinct without smearing."
    },
    {
      id: "fifth_siren",
      title: "Perfect 5th Bridge Smoothness (1–5–1)",
      patternKey: "fifth_siren",
      vowelCue: "Sing on 'Gee' or 'Nay' (gentle twang)",
      tempo: 78,
      coaching: "Builds chest-to-mix coordination cleanly across a 5th without breaking or pushing volume."
    },
    {
      id: "octave_leap",
      title: "Octave Leap Bull's-Eye (1–8–5–1)",
      patternKey: "octave_leap",
      vowelCue: "Sing on tall 'Oh' -> 'Ooh' at the top",
      tempo: 74,
      coaching: "Round the vowel slightly on the high octave note to keep resonance ringing effortlessly."
    }
  ];

  function parseScoreToken(tokenStr) {
    if (!tokenStr || tokenStr === "|") return { pitch: tokenStr, beats: 0, tied: false };
    const tied = tokenStr.includes("~");
    const clean = tokenStr.replace(/~/g, "");
    const parts = clean.split(":");
    return {
      pitch: parts[0],
      beats: parts[1] ? parseFloat(parts[1]) : 1.0,
      tied
    };
  }

  function formatLyric(raw) {
    if (typeof raw !== "string") return "";
    const t = raw.trim();
    if (!t || t === "_" || t === "-") return "";
    return t.replace(/_/g, " ");
  }

  /**
   * Parses any song in `pianoPractice/songs.js` format (or built-in vocal song) into
   * a vocal timeline ready for the piano-roll sing-along lane and automatic range transposition.
   *
   * @param {Object} song
   * @param {Object} [options={}]
   * @param {number} [options.rangeLowMidi=48]
   * @param {number} [options.rangeHighMidi=72]
   * @param {number|null} [options.transposeSemitones=null] - Explicit shift, or null for auto-fit
   * @returns {Object}
   */
  function parseVocalSong(song, options = {}) {
    if (!song || typeof song !== "object") {
      return { id: "", title: "", tempo: 96, totalBeats: 0, transposeShift: 0, notes: [] };
    }

    const trackStr = (typeof song.rh === "string" && song.rh.trim())
      ? song.rh
      : ((typeof song.lh === "string" && song.lh.trim()) ? song.lh : "");
    if (!trackStr) {
      return { id: song.id || "", title: song.title || "", tempo: song.tempo || 96, totalBeats: 0, transposeShift: 0, notes: [] };
    }

    const measures = trackStr.split("|");
    const lyricMeasures = (typeof song.lyrics === "string" && song.lyrics.trim())
      ? song.lyrics.split("|").map(m => m.trim().split(/\s+/).filter(Boolean))
      : [];

    const rawNotes = [];
    let onsetBeat = 0;
    let prevWasTied = false;

    for (let mIdx = 0; mIdx < measures.length; mIdx++) {
      const tokens = measures[mIdx].trim().split(/\s+/).filter(Boolean);
      const barLyrics = lyricMeasures[mIdx] || [];
      for (let tIdx = 0; tIdx < tokens.length; tIdx++) {
        const parsed = parseScoreToken(tokens[tIdx]);
        const beats = (typeof parsed.beats === "number" && isFinite(parsed.beats) && parsed.beats > 0)
          ? parsed.beats
          : 1.0;

        if (!parsed.pitch || parsed.pitch === "-") {
          onsetBeat += beats;
          prevWasTied = false;
          continue;
        }

        // Extract top (soprano) voice from dyads/chords
        const parts = parsed.pitch.split("+").filter(Boolean);
        let topMidi = -Infinity;
        for (let p = 0; p < parts.length; p++) {
          const m = VocalTheory.pitchToMidi(parts[p]);
          if (m !== null && m > topMidi) topMidi = m;
        }
        if (!isFinite(topMidi)) {
          onsetBeat += beats;
          prevWasTied = false;
          continue;
        }

        if (prevWasTied && rawNotes.length > 0 && rawNotes[rawNotes.length - 1].origMidi === topMidi) {
          rawNotes[rawNotes.length - 1].beats = +(rawNotes[rawNotes.length - 1].beats + beats).toFixed(4);
          prevWasTied = !!parsed.tied;
          onsetBeat += beats;
          continue;
        }

        rawNotes.push({
          index: rawNotes.length,
          measure: mIdx + 1,
          onsetBeat: +onsetBeat.toFixed(4),
          beats: +beats.toFixed(4),
          origMidi: topMidi,
          lyric: formatLyric(barLyrics[tIdx] || "")
        });

        prevWasTied = !!parsed.tied;
        onsetBeat += beats;
      }
    }

    const rangeLow = typeof options.rangeLowMidi === "number" ? options.rangeLowMidi : 48;
    const rangeHigh = typeof options.rangeHighMidi === "number" ? options.rangeHighMidi : 72;
    const autoShift = VocalTheory.computeAutoTransposeSemitones(rawNotes.map(n => n.origMidi), rangeLow, rangeHigh);
    const shift = (typeof options.transposeSemitones === "number" && isFinite(options.transposeSemitones))
      ? Math.round(options.transposeSemitones)
      : autoShift;

    const notes = rawNotes.map(n => {
      const midi = n.origMidi + shift;
      return {
        ...n,
        midi,
        pitch: VocalTheory.midiToPitch(midi),
        endBeat: +(n.onsetBeat + n.beats).toFixed(4)
      };
    });

    const midis = notes.map(n => n.midi);
    return {
      id: song.id || "custom-song",
      title: song.title || "Untitled Melody",
      category: song.category || "Vocal",
      tempo: song.tempo || 96,
      timeSig: song.timeSig || "4/4",
      tip: song.tip || "",
      totalBeats: +onsetBeat.toFixed(4),
      transposeShift: shift,
      autoTransposeShift: autoShift,
      minMidi: midis.length ? Math.min(...midis) : 60,
      maxMidi: midis.length ? Math.max(...midis) : 72,
      notes
    };
  }

  /**
   * Builds a warmup/scale exercise transposed cleanly into the singer's vocal range.
   */
  function buildWarmupExercise(presetId, rangeLowMidi = 48, rangeHighMidi = 72, rootOffsetSemi = 0) {
    const preset = WARMUP_PRESETS.find(p => p.id === presetId) || WARMUP_PRESETS[0];
    const pattern = VocalTheory.SCALE_PATTERNS[preset.patternKey] || VocalTheory.SCALE_PATTERNS.five_tone_major;
    const maxInterval = Math.max(...pattern.intervals);

    const lo = Math.min(rangeLowMidi, rangeHighMidi);
    const hi = Math.max(rangeLowMidi, rangeHighMidi);

    // Choose a comfortable starting root sitting ~2-3 semitones above bottom of range
    let baseRoot = lo + 2 + Math.round(rootOffsetSemi || 0);
    if (baseRoot + maxInterval > hi) {
      baseRoot = Math.max(lo, hi - maxInterval);
    }
    baseRoot = Math.max(lo, Math.min(hi, baseRoot));

    const seq = VocalTheory.buildScaleMidiSequence(baseRoot, preset.patternKey);
    const notes = seq.map((step, idx) => ({
      index: idx,
      midi: step.midi,
      pitch: step.pitch,
      solfege: step.solfege,
      lyric: step.solfege,
      onsetBeat: idx * 1.5,
      beats: 1.5,
      endBeat: (idx + 1) * 1.5
    }));

    return {
      ...preset,
      rootMidi: baseRoot,
      rootPitch: VocalTheory.midiToPitch(baseRoot),
      totalBeats: notes.length * 1.5,
      notes
    };
  }

  /**
   * Builds a 2-note interval singing drill (root -> interval -> root) inside the singer's range.
   */
  function buildIntervalDrill(intervalId, direction = "ascending", rangeLowMidi = 48, rangeHighMidi = 72) {
    const info = VocalTheory.VOCAL_INTERVALS.find(iv => iv.id === intervalId) || VocalTheory.VOCAL_INTERVALS[5]; // P5 default
    const lo = Math.min(rangeLowMidi, rangeHighMidi);
    const hi = Math.max(rangeLowMidi, rangeHighMidi);
    const semi = info.semitones;

    const minStart = direction === "descending" ? Math.min(hi, lo + semi + 1) : lo + 2;
    const maxStart = direction === "descending" ? Math.max(minStart, hi - 2) : Math.max(minStart, hi - semi - 1);
    const rootMidi = Math.round(minStart + Math.random() * Math.max(0, maxStart - minStart));
    const targetMidi = direction === "descending" ? rootMidi - semi : rootMidi + semi;

    return {
      interval: info,
      direction,
      rootMidi,
      rootPitch: VocalTheory.midiToPitch(rootMidi),
      targetMidi,
      targetPitch: VocalTheory.midiToPitch(targetMidi),
      notes: [
        { index: 0, midi: rootMidi, pitch: VocalTheory.midiToPitch(rootMidi), lyric: "Root", onsetBeat: 0, beats: 2, endBeat: 2 },
        { index: 1, midi: targetMidi, pitch: VocalTheory.midiToPitch(targetMidi), lyric: info.id, onsetBeat: 2, beats: 2.5, endBeat: 4.5 }
      ]
    };
  }

  /**
   * Picks a random target note inside the singer's vocal range (diatonic or chromatic).
   */
  function pickTargetDrillNote(rangeLowMidi = 48, rangeHighMidi = 72, options = {}) {
    const lo = Math.min(rangeLowMidi, rangeHighMidi);
    const hi = Math.max(rangeLowMidi, rangeHighMidi);
    const poolType = options.poolType || "diatonic"; // "diatonic" | "chromatic"
    const excludeMidi = options.excludeMidi;
    const whitePCs = new Set([0, 2, 4, 5, 7, 9, 11]);

    const pool = [];
    // Keep 1 semitone margin from absolute vocal extremes when range is wide enough
    const safeLo = (hi - lo >= 10) ? lo + 1 : lo;
    const safeHi = (hi - lo >= 10) ? hi - 1 : hi;

    for (let m = safeLo; m <= safeHi; m++) {
      const pc = ((m % 12) + 12) % 12;
      if (poolType === "chromatic" || whitePCs.has(pc)) {
        pool.push(m);
      }
    }

    let candidates = pool.length ? pool : [Math.round((lo + hi) / 2)];
    if (typeof excludeMidi === "number" && candidates.length > 1) {
      const filtered = candidates.filter(m => m !== excludeMidi);
      if (filtered.length) candidates = filtered;
    }

    const midi = candidates[Math.floor(Math.random() * candidates.length)];
    return {
      midi,
      pitch: VocalTheory.midiToPitch(midi),
      freq: VocalTheory.midiToFreq(midi, options.a4Hz || 440)
    };
  }

  /**
   * Merges built-in vocal starter songs with an optional external `songs.js` catalog.
   */
  function mergeVocalSongCatalog(externalSongs) {
    const list = [...BUILTIN_VOCAL_SONGS];
    const seenIds = new Set(list.map(s => s.id));
    if (Array.isArray(externalSongs)) {
      externalSongs.forEach(s => {
        if (!s || !s.id || (!s.rh && !s.lh)) return;
        const id = seenIds.has(s.id) ? `ext-${s.id}` : s.id;
        seenIds.add(id);
        list.push({ ...s, id });
      });
    }
    return list;
  }

  return {
    BUILTIN_VOCAL_SONGS,
    WARMUP_PRESETS,
    parseVocalSong,
    buildWarmupExercise,
    buildIntervalDrill,
    pickTargetDrillNote,
    mergeVocalSongCatalog
  };
});
