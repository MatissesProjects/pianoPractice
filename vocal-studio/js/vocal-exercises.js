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

  function parseTrackEvents(trackStr) {
    if (typeof trackStr !== "string" || !trackStr.trim()) return [];
    const measures = trackStr.split("|");
    const events = [];
    let onsetBeat = 0;
    for (let mIdx = 0; mIdx < measures.length; mIdx++) {
      const tokens = measures[mIdx].trim().split(/\s+/).filter(Boolean);
      for (let tIdx = 0; tIdx < tokens.length; tIdx++) {
        const parsed = parseScoreToken(tokens[tIdx]);
        const beats = (typeof parsed.beats === "number" && isFinite(parsed.beats) && parsed.beats > 0)
          ? parsed.beats
          : 1.0;
        if (!parsed.pitch || parsed.pitch === "-") {
          onsetBeat += beats;
          continue;
        }
        const midis = parsed.pitch.split("+")
          .filter(Boolean)
          .map(p => VocalTheory.pitchToMidi(p))
          .filter(m => m !== null && isFinite(m));
        if (midis.length) {
          events.push({
            measure: mIdx + 1,
            onsetBeat: +onsetBeat.toFixed(4),
            beats: +beats.toFixed(4),
            endBeat: +(onsetBeat + beats).toFixed(4),
            origMidis: midis
          });
        }
        onsetBeat += beats;
      }
    }
    return events;
  }

  function parseBeatsPerMeasure(timeSig) {
    if (typeof timeSig !== "string") return 4;
    const parts = timeSig.split("/");
    const num = parseInt(parts[0], 10);
    const den = parseInt(parts[1], 10) || 4;
    if (!num || !isFinite(num)) return 4;
    return den === 8 ? Math.max(2, num / 2) : num;
  }

  function evaluateRangeFit(minMidi, maxMidi, rangeLowMidi, rangeHighMidi) {
    const lo = Math.min(rangeLowMidi, rangeHighMidi);
    const hi = Math.max(rangeLowMidi, rangeHighMidi);
    const outLowSt = Math.max(0, lo - minMidi);
    const outHighSt = Math.max(0, maxMidi - hi);
    const maxOut = Math.max(outLowSt, outHighSt);
    let status = "comfortable";
    let label = "Fits your range comfortably";
    if (maxOut > 3) {
      status = "out_of_range";
      label = outHighSt >= outLowSt
        ? `${outHighSt} st above your high note — shift down`
        : `${outLowSt} st below your low note — shift up`;
    } else if (maxOut > 0) {
      status = "stretch";
      label = outHighSt >= outLowSt
        ? `Light stretch (+${outHighSt} st at top)`
        : `Light stretch (-${outLowSt} st at bottom)`;
    }
    return { status, outLowSt, outHighSt, label };
  }

  function joinLyricTokens(tokens) {
    const clean = tokens.filter(Boolean);
    if (!clean.length) return "";
    let out = "";
    for (let i = 0; i < clean.length; i++) {
      const tok = clean[i];
      if (!out) {
        out = tok;
      } else if (out.endsWith("-")) {
        out = out.slice(0, -1) + tok;
      } else {
        out += " " + tok;
      }
    }
    return out.replace(/\s+/g, " ").trim();
  }

  /**
   * Parses any song in `pianoPractice/songs.js` format (or built-in vocal song) into
   * a full multi-track vocal timeline (melody, shifted bass/dyad accompaniment, 2-bar lyric phrases,
   * melodic climax flags, and vocal range-fit diagnostics).
   *
   * @param {Object} song
   * @param {Object} [options={}]
   * @param {number} [options.rangeLowMidi=48]
   * @param {number} [options.rangeHighMidi=72]
   * @param {number|null} [options.transposeSemitones=null] - Explicit shift (-24..+24), or null for auto-fit
   * @param {number} [options.detuneCents=0] - Fine pitch shift in cents (-50..+50)
   * @returns {Object}
   */
  function parseVocalSong(song, options = {}) {
    if (!song || typeof song !== "object") {
      return {
        id: "", title: "", tempo: 96, timeSig: "4/4", beatsPerMeasure: 4, totalMeasures: 0,
        totalBeats: 0, transposeShift: 0, autoTransposeShift: 0, detuneCents: 0,
        minMidi: 60, maxMidi: 72, originalMinMidi: 60, originalMaxMidi: 72,
        rangeFit: { status: "comfortable", outLowSt: 0, outHighSt: 0, label: "" },
        notes: [], accompaniment: [], phrases: []
      };
    }

    const trackStr = (typeof song.rh === "string" && song.rh.trim())
      ? song.rh
      : ((typeof song.lh === "string" && song.lh.trim()) ? song.lh : "");
    if (!trackStr) {
      return {
        id: song.id || "", title: song.title || "", tempo: song.tempo || 96, timeSig: song.timeSig || "4/4",
        beatsPerMeasure: parseBeatsPerMeasure(song.timeSig), totalMeasures: 0,
        totalBeats: 0, transposeShift: 0, autoTransposeShift: 0, detuneCents: 0,
        minMidi: 60, maxMidi: 72, originalMinMidi: 60, originalMaxMidi: 72,
        rangeFit: { status: "comfortable", outLowSt: 0, outHighSt: 0, label: "" },
        notes: [], accompaniment: [], phrases: []
      };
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
    const preferSweetSpot = options.preferSweetSpot !== false;
    const origMidis = rawNotes.map(n => n.origMidi);
    const autoShift = VocalTheory.computeAutoTransposeSemitones(origMidis, rangeLow, rangeHigh, { preferSweetSpot });
    const shift = (typeof options.transposeSemitones === "number" && isFinite(options.transposeSemitones))
      ? Math.max(-24, Math.min(24, Math.round(options.transposeSemitones)))
      : autoShift;
    const detuneCents = (typeof options.detuneCents === "number" && isFinite(options.detuneCents))
      ? Math.max(-50, Math.min(50, Math.round(options.detuneCents)))
      : 0;

    const origMin = origMidis.length ? Math.min(...origMidis) : 60;
    const origMax = origMidis.length ? Math.max(...origMidis) : 72;
    const climaxOrigThreshold = origMin + (origMax - origMin) * 0.78;

    const notes = rawNotes.map(n => {
      const midi = n.origMidi + shift;
      return {
        ...n,
        midi,
        pitch: VocalTheory.midiToPitch(midi),
        endBeat: +(n.onsetBeat + n.beats).toFixed(4),
        isClimax: (origMax - origMin >= 4) && n.origMidi >= climaxOrigThreshold
      };
    });

    // Build synchronized backing accompaniment events from `lh` (bass) + `dyads` (inner harmony)
    const accompanimentMap = new Map();
    const pushAccomp = (ev, voiceKind) => {
      const key = `${ev.onsetBeat.toFixed(3)}`;
      if (!accompanimentMap.has(key)) {
        accompanimentMap.set(key, {
          onsetBeat: ev.onsetBeat,
          beats: ev.beats,
          endBeat: ev.endBeat,
          measure: ev.measure,
          midis: [],
          bassMidis: [],
          harmonyMidis: []
        });
      }
      const bucket = accompanimentMap.get(key);
      bucket.beats = Math.max(bucket.beats, ev.beats);
      bucket.endBeat = Math.max(bucket.endBeat, ev.endBeat);
      for (let i = 0; i < ev.origMidis.length; i++) {
        const shifted = Math.max(24, Math.min(96, ev.origMidis[i] + shift));
        if (!bucket.midis.includes(shifted)) bucket.midis.push(shifted);
        if (voiceKind === "bass") {
          if (!bucket.bassMidis.includes(shifted)) bucket.bassMidis.push(shifted);
        } else {
          if (!bucket.harmonyMidis.includes(shifted)) bucket.harmonyMidis.push(shifted);
        }
      }
    };

    const lhEvents = (typeof song.lh === "string" && song.lh.trim() && song.lh !== song.rh)
      ? parseTrackEvents(song.lh)
      : [];
    lhEvents.forEach(ev => pushAccomp(ev, "bass"));

    const dyadEvents = (typeof song.dyads === "string" && song.dyads.trim())
      ? parseTrackEvents(song.dyads)
      : [];
    // Keep inner harmony tones (exclude top soprano voice if melody guide is separate so chords support cleanly)
    dyadEvents.forEach(ev => {
      const inner = ev.origMidis.length > 1
        ? ev.origMidis.slice().sort((a, b) => a - b).slice(0, -1)
        : ev.origMidis;
      pushAccomp({ ...ev, origMidis: inner }, "harmony");
    });

    // Fallback simple root chord pad on bar downbeats if song has neither `lh` nor `dyads` (e.g. built-in starter songs)
    if (accompanimentMap.size === 0 && notes.length > 0) {
      const seenMeasures = new Set();
      notes.forEach(n => {
        if (!seenMeasures.has(n.measure)) {
          seenMeasures.add(n.measure);
          const root = Math.max(36, n.midi - 12);
          const fifth = root + 7;
          accompanimentMap.set(`${n.onsetBeat.toFixed(3)}`, {
            onsetBeat: n.onsetBeat,
            beats: parseBeatsPerMeasure(song.timeSig),
            endBeat: +(n.onsetBeat + parseBeatsPerMeasure(song.timeSig)).toFixed(4),
            measure: n.measure,
            midis: [root, fifth],
            bassMidis: [root],
            harmonyMidis: [fifth]
          });
        }
      });
    }

    const accompaniment = Array.from(accompanimentMap.values())
      .sort((a, b) => a.onsetBeat - b.onsetBeat)
      .map((ev, idx) => ({ ...ev, index: idx }));

    // Group into 2-bar musical phrases for karaoke teleprompter, A-B loop & phrase-by-phrase emotion breakdown
    const totalMeasures = measures.length;
    const phrases = [];
    const phraseSpanBars = totalMeasures < 4 ? 1 : 2;
    for (let mStart = 1; mStart <= totalMeasures; mStart += phraseSpanBars) {
      const mEnd = Math.min(totalMeasures, mStart + phraseSpanBars - 1);
      const phNotes = notes.filter(n => n.measure >= mStart && n.measure <= mEnd);
      if (!phNotes.length) continue;
      const lyricLine = joinLyricTokens(phNotes.map(n => n.lyric));
      phrases.push({
        index: phrases.length,
        measureStart: mStart,
        measureEnd: mEnd,
        startBeat: phNotes[0].onsetBeat,
        endBeat: phNotes[phNotes.length - 1].endBeat,
        lyricLine: lyricLine || `Measures ${mStart}–${mEnd}`,
        noteIndices: phNotes.map(n => n.index)
      });
    }

    const midis = notes.map(n => n.midi);
    const minMidi = midis.length ? Math.min(...midis) : 60;
    const maxMidi = midis.length ? Math.max(...midis) : 72;
    const rangeFit = evaluateRangeFit(minMidi, maxMidi, rangeLow, rangeHigh);

    return {
      id: song.id || "custom-song",
      title: song.title || "Untitled Melody",
      category: song.category || "Vocal",
      tempo: song.tempo || 96,
      timeSig: song.timeSig || "4/4",
      beatsPerMeasure: parseBeatsPerMeasure(song.timeSig),
      totalMeasures,
      tip: song.tip || "",
      lyricPreview: joinLyricTokens(notes.slice(0, 12).map(n => n.lyric)),
      totalBeats: +onsetBeat.toFixed(4),
      transposeShift: shift,
      autoTransposeShift: autoShift,
      detuneCents,
      originalMinMidi: origMin,
      originalMaxMidi: origMax,
      minMidi,
      maxMidi,
      rangeFit,
      notes,
      accompaniment,
      phrases
    };
  }

  const DEEP_VOICE_FAVORITE_KEYWORDS = [
    "wonderful world", "lean on me", "can't help falling", "cant help falling",
    "fly me to the moon", "moon river", "house of the rising sun", "dream a little dream",
    "red river valley", "edelweiss", "unchained melody", "yesterday", "autumn leaves",
    "greensleeves", "scarborough fair", "amazing grace", "stand by me", "hallelujah",
    "summertime", "my way", "blue moon", "belly"
  ];

  /**
   * Evaluates how well a song matches the singer's vocal range & sweet spot after automatic key fitting.
   */
  function scoreSongForVoice(song, options = {}) {
    const rangeLow = typeof options.rangeLowMidi === "number" ? options.rangeLowMidi : 48;
    const rangeHigh = typeof options.rangeHighMidi === "number" ? options.rangeHighMidi : 72;
    const parsed = parseVocalSong(song, {
      rangeLowMidi: rangeLow,
      rangeHighMidi: rangeHigh,
      transposeSemitones: null,
      preferSweetSpot: true
    });

    const sweet = VocalTheory.computeSweetSpotBounds(rangeLow, rangeHigh);
    const span = Math.max(0, parsed.maxMidi - parsed.minMidi);
    const voiceSpan = Math.max(12, rangeHigh - rangeLow);
    const shift = parsed.autoTransposeShift;
    const absShift = Math.abs(shift);
    const isDeepVoice = rangeHigh <= 69; // Deep Bass, Bass, or Baritone

    // 1. Range & Sweet-Spot Comfort (0..45 pts)
    let rangePts = 45;
    if (parsed.rangeFit.status === "out_of_range") {
      rangePts = Math.max(8, 26 - Math.max(parsed.rangeFit.outLowSt, parsed.rangeFit.outHighSt) * 4);
    } else if (parsed.rangeFit.status === "stretch") {
      rangePts = 36;
    } else {
      // Bonus if the peak stays inside the effortless sweet-spot ceiling
      const aboveSweet = Math.max(0, parsed.maxMidi - sweet.sweetHighMidi);
      const belowSweet = Math.max(0, sweet.sweetLowMidi - parsed.minMidi);
      rangePts = Math.max(34, 45 - aboveSweet * 2 - belowSweet * 1.5);
    }
    // Slight penalty for extreme >16 semitone spans
    if (span > Math.min(17, voiceSpan - 4)) {
      rangePts = Math.max(10, rangePts - (span - 16) * 2);
    }

    // 2. Transposition Naturalness (0..25 pts) — 0 st or clean ±12 st octave sounds 100% native
    let shiftPts = 18;
    if (absShift === 0) shiftPts = 25;
    else if (absShift === 12) shiftPts = 24;
    else if (absShift <= 4) shiftPts = 22;
    else if (absShift <= 7) shiftPts = 20;
    else if (absShift <= 15) shiftPts = 17;
    else shiftPts = 13;

    // 3. Vocal Singability & Lyrics (0..15 pts)
    const hasLyrics = typeof song.lyrics === "string" && song.lyrics.trim().length > 0;
    const isScaleDrill = /scale|hanon|arpeggio|exercise/i.test(`${song.category || ""} ${song.title || ""}`);
    let singPts = hasLyrics ? 15 : 8;
    if (isScaleDrill) singPts = 2;
    if (song.isCustom) singPts = Math.min(15, singPts + 3);

    // 4. Voice-Character Affinity (0..15 pts)
    const hay = `${song.title || ""} ${song.category || ""} ${song.tip || ""}`.toLowerCase();
    const isDeepFav = DEEP_VOICE_FAVORITE_KEYWORDS.some(kw => hay.includes(kw))
      || /minor|modal|blues|jazz|gospel|soul|folk|ballad|custom/i.test(song.category || "");
    let charPts = 8;
    if (isDeepVoice) {
      if (isDeepFav) charPts = 15;
      else if (span <= 12 && hasLyrics) charPts = 12;
      else if (isScaleDrill) charPts = 3;
    } else if (hasLyrics) {
      charPts = 12;
    }

    const matchScore = Math.max(0, Math.min(100, Math.round(rangePts + shiftPts + singPts + charPts)));
    const matchTier = matchScore >= 88 ? "perfect" : (matchScore >= 76 ? "great" : (matchScore >= 62 ? "good" : "stretch"));
    const shiftStr = shift === 0 ? "Original Key" : `Auto ${shift > 0 ? "+" : ""}${shift} st`;
    const shiftedMinPitch = VocalTheory.midiToPitch(parsed.minMidi);
    const shiftedMaxPitch = VocalTheory.midiToPitch(parsed.maxMidi);

    let reason = `${shiftStr} → ${shiftedMinPitch}–${shiftedMaxPitch}`;
    if (isDeepVoice && isDeepFav && matchScore >= 85) {
      reason = `Deep-Voice Gem • ${reason}`;
    } else if (absShift === 12) {
      reason = `Clean -1 Oct Drop → ${shiftedMinPitch}–${shiftedMaxPitch}`;
    }

    return {
      song,
      songId: song.id,
      matchScore,
      matchTier,
      recommendedShift: shift,
      shiftedMinMidi: parsed.minMidi,
      shiftedMaxMidi: parsed.maxMidi,
      shiftedMinPitch,
      shiftedMaxPitch,
      span,
      rangeFit: parsed.rangeFit,
      isDeepVoiceFavorite: isDeepFav,
      hasLyrics,
      isScaleDrill,
      reason
    };
  }

  /**
   * Ranks a song catalog for the singer's calibrated range & sweet spot.
   */
  function rankSongsForVoice(catalog, options = {}) {
    if (!Array.isArray(catalog)) return [];
    const scored = catalog
      .filter(Boolean)
      .map(song => scoreSongForVoice(song, options));

    const sortMode = options.sortMode || "best_match";
    if (sortMode === "deep_voice") {
      scored.sort((a, b) => {
        if (b.isDeepVoiceFavorite !== a.isDeepVoiceFavorite) return b.isDeepVoiceFavorite ? 1 : -1;
        if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
        return (a.song.title || "").localeCompare(b.song.title || "");
      });
    } else if (sortMode === "az") {
      scored.sort((a, b) => (a.song.title || "").localeCompare(b.song.title || ""));
    } else if (sortMode === "best_match") {
      scored.sort((a, b) => {
        if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
        if (b.hasLyrics !== a.hasLyrics) return b.hasLyrics ? 1 : -1;
        return (a.song.title || "").localeCompare(b.song.title || "");
      });
    }
    return scored;
  }

  /**
   * Filters (and optionally ranks) the vocal song catalog by text search, category, comfort fit, and voice-match sort.
   */
  function filterVocalSongs(catalog, options = {}) {
    if (!Array.isArray(catalog)) return [];
    const query = String(options.query || "").trim().toLowerCase();
    const category = String(options.category || "all").trim();
    const rangeLow = typeof options.rangeLowMidi === "number" ? options.rangeLowMidi : 48;
    const rangeHigh = typeof options.rangeHighMidi === "number" ? options.rangeHighMidi : 72;
    const comfortOnly = Boolean(options.comfortOnly);
    const sortMode = options.sortMode || "default";

    const filtered = catalog.filter(song => {
      if (!song) return false;
      if (category && category !== "all" && (song.category || "Vocal") !== category) {
        return false;
      }
      if (query) {
        const hay = `${song.title || ""} ${song.category || ""} ${song.lyrics || ""} ${song.tip || ""}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      if (comfortOnly) {
        const parsed = parseVocalSong(song, { rangeLowMidi: rangeLow, rangeHighMidi: rangeHigh, transposeSemitones: 0 });
        if (parsed.rangeFit.status === "out_of_range") return false;
      }
      return true;
    });

    if (sortMode && sortMode !== "default") {
      return rankSongsForVoice(filtered, { rangeLowMidi: rangeLow, rangeHighMidi: rangeHigh, sortMode })
        .map(entry => ({ ...entry.song, _voiceMatch: entry }));
    }
    return filtered;
  }

  /**
   * Returns the beat window `{ startBeat, endBeat, measureStart, measureEnd }` for a chosen practice section.
   */
  function getSongSectionBounds(parsedSong, startMeasure = 1, endMeasure = null) {
    if (!parsedSong || !Array.isArray(parsedSong.notes) || !parsedSong.notes.length) {
      return { startBeat: 0, endBeat: 0, measureStart: 1, measureEnd: 1 };
    }
    const maxM = parsedSong.totalMeasures || Math.max(...parsedSong.notes.map(n => n.measure || 1));
    const mStart = Math.max(1, Math.min(maxM, Math.round(startMeasure || 1)));
    const mEnd = endMeasure ? Math.max(mStart, Math.min(maxM, Math.round(endMeasure))) : maxM;
    const inSection = parsedSong.notes.filter(n => n.measure >= mStart && n.measure <= mEnd);
    if (!inSection.length) {
      return { startBeat: 0, endBeat: parsedSong.totalBeats || 0, measureStart: 1, measureEnd: maxM };
    }
    return {
      startBeat: inSection[0].onsetBeat,
      endBeat: inSection[inSection.length - 1].endBeat,
      measureStart: mStart,
      measureEnd: mEnd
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
    scoreSongForVoice,
    rankSongsForVoice,
    filterVocalSongs,
    getSongSectionBounds,
    evaluateRangeFit,
    buildWarmupExercise,
    buildIntervalDrill,
    pickTargetDrillNote,
    mergeVocalSongCatalog
  };
});
