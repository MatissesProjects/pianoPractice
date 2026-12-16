// ============================================================================
// VOCAL STUDIO — VOCAL THEORY & INTONATION MATH ENGINE
// 100% standalone, zero upward dependencies (UMD: Browser + Node.js)
// ============================================================================

(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (typeof window !== "undefined") {
    window.VocalStudioModules = window.VocalStudioModules || {};
    window.VocalStudioModules.VocalTheory = api;
  } else if (root) {
    root.VocalStudioModules = root.VocalStudioModules || {};
    root.VocalStudioModules.VocalTheory = api;
  }
})(typeof self !== "undefined" ? self : this, function () {
  const NOTE_NAMES_SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const NOTE_NAMES_FLAT = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
  const SOLFEGE_CHROMATIC = ["Do", "Di", "Re", "Ri", "Mi", "Fa", "Fi", "So", "Si", "La", "Li", "Ti"];

  const NOTE_OFFSETS = {
    C: 0, "C#": 1, Db: 1,
    D: 2, "D#": 3, Eb: 3,
    E: 4, Fb: 4, "E#": 5,
    F: 5, "F#": 6, Gb: 6,
    G: 7, "G#": 8, Ab: 8,
    A: 9, "A#": 10, Bb: 10,
    B: 11, Cb: 11, "B#": 0
  };

  const VOICE_TYPES = [
    { id: "deep_bass", name: "Deep Bass", icon: "🎻", lowMidi: 38, highMidi: 62, lowPitch: "D2", highPitch: "D4", tip: "Deep resonant bass voice; keep jaw loose and chest open — songs auto-drop into your rich D2–D4 core." },
    { id: "bass", name: "Bass", icon: "🎻", lowMidi: 40, highMidi: 64, lowPitch: "E2", highPitch: "E4", tip: "Rich low chest resonance; keep throat open and relaxed on bottom notes." },
    { id: "baritone", name: "Baritone", icon: "🎙️", lowMidi: 45, highMidi: 69, lowPitch: "A2", highPitch: "A4", tip: "Warm middle register; smooth out the E4–F4 passagio bridge with steady breath." },
    { id: "tenor", name: "Tenor", icon: "🔥", lowMidi: 48, highMidi: 72, lowPitch: "C3", highPitch: "C5", tip: "Bright upper ring; avoid pushing chest weight above F4 — lighten into mix." },
    { id: "alto", name: "Alto / Contralto", icon: "🌙", lowMidi: 53, highMidi: 77, lowPitch: "F3", highPitch: "F5", tip: "Grounded warm low-mid tone; lift the soft palate as you ascend past C5." },
    { id: "mezzo", name: "Mezzo-Soprano", icon: "✨", lowMidi: 57, highMidi: 81, lowPitch: "A3", highPitch: "A5", tip: "Flexible middle & upper belt; balance head resonance across the E5 bridge." },
    { id: "soprano", name: "Soprano", icon: "🌟", lowMidi: 60, highMidi: 84, lowPitch: "C4", highPitch: "C6", tip: "Floating head resonance; keep jaw loose and vowels tall above F5." }
  ];

  const SCALE_PATTERNS = {
    five_tone_major: { name: "5-Tone Major (Do–So–Do)", intervals: [0, 2, 4, 5, 7, 5, 4, 2, 0] },
    major: { name: "Major Scale (1 Octave)", intervals: [0, 2, 4, 5, 7, 9, 11, 12, 11, 9, 7, 5, 4, 2, 0] },
    natural_minor: { name: "Natural Minor Scale", intervals: [0, 2, 3, 5, 7, 8, 10, 12, 10, 8, 7, 5, 3, 2, 0] },
    major_arpeggio: { name: "Major Triad Arpeggio (1–3–5–8)", intervals: [0, 4, 7, 12, 7, 4, 0] },
    minor_arpeggio: { name: "Minor Triad Arpeggio (1–♭3–5–8)", intervals: [0, 3, 7, 12, 7, 3, 0] },
    pentatonic_major: { name: "Major Pentatonic Warmup", intervals: [0, 2, 4, 7, 9, 12, 9, 7, 4, 2, 0] },
    fifth_siren: { name: "Fifth Glide & Reset (1–5–1)", intervals: [0, 7, 0, 7, 0] },
    octave_leap: { name: "Octave Leap Precision (1–8–5–1)", intervals: [0, 12, 7, 0] }
  };

  const VOCAL_INTERVALS = [
    { id: "m2", semitones: 1, name: "Minor 2nd", cue: "Jaws theme" },
    { id: "M2", semitones: 2, name: "Major 2nd", cue: "Happy Birthday (Hap-py)" },
    { id: "m3", semitones: 3, name: "Minor 3rd", cue: "Greensleeves / Lullaby" },
    { id: "M3", semitones: 4, name: "Major 3rd", cue: "Oh When the Saints" },
    { id: "P4", semitones: 5, name: "Perfect 4th", cue: "Here Comes the Bride" },
    { id: "P5", semitones: 7, name: "Perfect 5th", cue: "Twinkle Twinkle / Star Wars" },
    { id: "M6", semitones: 9, name: "Major 6th", cue: "My Bonnie Lies Over the Ocean" },
    { id: "P8", semitones: 12, name: "Octave", cue: "Somewhere Over the Rainbow" }
  ];

  function pitchToMidi(pitchStr, defaultOct = 4) {
    if (typeof pitchStr === "number" && isFinite(pitchStr)) return pitchStr;
    if (typeof pitchStr !== "string") return null;
    const m = pitchStr.trim().match(/^([A-Ga-g])([#b]?)(-?\d)?$/);
    if (!m) return null;
    const key = m[1].toUpperCase() + (m[2] || "");
    const offset = NOTE_OFFSETS[key];
    if (offset === undefined) return null;
    const oct = m[3] !== undefined ? parseInt(m[3], 10) : defaultOct;
    // Handle B# / Cb octave boundary cleanly
    let midi = (oct + 1) * 12 + offset;
    if (key === "B#") midi += 12;
    if (key === "Cb") midi -= 12;
    return midi;
  }

  function midiToPitch(midiNum, useFlat = false) {
    if (typeof midiNum !== "number" || !isFinite(midiNum)) return "--";
    const rounded = Math.round(midiNum);
    const oct = Math.floor(rounded / 12) - 1;
    const pc = ((rounded % 12) + 12) % 12;
    const table = useFlat ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP;
    return `${table[pc]}${oct}`;
  }

  function midiToFreq(midiNum, a4Hz = 440) {
    if (typeof midiNum !== "number" || !isFinite(midiNum)) return 0;
    const ref = (typeof a4Hz === "number" && isFinite(a4Hz) && a4Hz > 200) ? a4Hz : 440;
    return ref * Math.pow(2, (midiNum - 69) / 12);
  }

  function freqToMidi(freq, a4Hz = 440) {
    if (typeof freq !== "number" || !isFinite(freq) || freq <= 0) return null;
    const ref = (typeof a4Hz === "number" && isFinite(a4Hz) && a4Hz > 200) ? a4Hz : 440;
    return 69 + 12 * Math.log2(freq / ref);
  }

  /**
   * Converts frequency in Hz to nearest note, continuous MIDI float, and signed cent offset (-50..+50).
   */
  function freqToNoteInfo(freq, a4Hz = 440, useFlat = false) {
    const midiFloat = freqToMidi(freq, a4Hz);
    if (midiFloat === null) return null;
    const nearestMidi = Math.round(midiFloat);
    const cents = (midiFloat - nearestMidi) * 100;
    const pc = ((nearestMidi % 12) + 12) % 12;
    return {
      freq,
      midiFloat,
      midi: nearestMidi,
      pitch: midiToPitch(nearestMidi, useFlat),
      noteName: (useFlat ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP)[pc],
      octave: Math.floor(nearestMidi / 12) - 1,
      cents: +cents.toFixed(2),
      targetFreq: midiToFreq(nearestMidi, a4Hz)
    };
  }

  /**
   * Computes signed cent difference between a sung frequency/MIDI and a target MIDI note.
   * When `octaveForgiving` is true, folds octave multiples (±12 semitones) to the closest pitch-class distance.
   */
  function centsFromTarget(sungFreqOrMidi, targetMidi, options = {}) {
    const a4Hz = options.a4Hz || 440;
    const octaveForgiving = Boolean(options.octaveForgiving);
    const isMidi = Boolean(options.inputIsMidi);

    const sungMidi = isMidi ? sungFreqOrMidi : freqToMidi(sungFreqOrMidi, a4Hz);
    if (sungMidi === null || !isFinite(sungMidi) || typeof targetMidi !== "number" || !isFinite(targetMidi)) {
      return null;
    }

    const rawCents = (sungMidi - targetMidi) * 100;
    if (!octaveForgiving) {
      return {
        cents: +rawCents.toFixed(2),
        rawCents: +rawCents.toFixed(2),
        absCents: +Math.abs(rawCents).toFixed(2),
        octaveOffset: 0
      };
    }

    // Fold to [-600, +600] cents around any octave of the target pitch class
    const octaveOffset = Math.round((sungMidi - targetMidi) / 12);
    const foldedCents = (sungMidi - (targetMidi + octaveOffset * 12)) * 100;
    return {
      cents: +foldedCents.toFixed(2),
      rawCents: +rawCents.toFixed(2),
      absCents: +Math.abs(foldedCents).toFixed(2),
      octaveOffset
    };
  }

  function getSolfegeForOffset(semitonesFromRoot) {
    const pc = ((Math.round(semitonesFromRoot) % 12) + 12) % 12;
    return SOLFEGE_CHROMATIC[pc] || "Do";
  }

  /**
   * Classifies a singer's measured MIDI range into the closest standard voice type.
   */
  function classifyVoiceRange(lowMidi, highMidi) {
    const lo = Math.min(lowMidi, highMidi);
    const hi = Math.max(lowMidi, highMidi);
    const center = (lo + hi) / 2;

    let best = VOICE_TYPES[1]; // Baritone default
    let bestDist = Infinity;
    for (let i = 0; i < VOICE_TYPES.length; i++) {
      const vt = VOICE_TYPES[i];
      const vtCenter = (vt.lowMidi + vt.highMidi) / 2;
      const dist = Math.abs(center - vtCenter) + 0.35 * Math.abs(lo - vt.lowMidi) + 0.35 * Math.abs(hi - vt.highMidi);
      if (dist < bestDist) {
        bestDist = dist;
        best = vt;
      }
    }

    const semitones = Math.max(0, Math.round(hi - lo));
    const octaves = +(semitones / 12).toFixed(2);
    return {
      ...best,
      measuredLowMidi: Math.round(lo),
      measuredHighMidi: Math.round(hi),
      measuredLowPitch: midiToPitch(lo),
      measuredHighPitch: midiToPitch(hi),
      spanSemitones: semitones,
      spanOctaves: octaves
    };
  }

  /**
   * Computes the comfortable core tessitura ("sweet spot") inside `[rangeLowMidi, rangeHighMidi]`
   * where the voice stays warm and effortless without straining at the upper passagio ceiling.
   */
  function computeSweetSpotBounds(rangeLowMidi = 48, rangeHighMidi = 72) {
    const lo = Math.min(rangeLowMidi, rangeHighMidi);
    const hi = Math.max(rangeLowMidi, rangeHighMidi);
    const span = Math.max(4, hi - lo);
    const lowMargin = Math.min(4, Math.round(span * 0.14));
    const highMargin = Math.min(5, Math.round(span * 0.22));
    const sweetLow = Math.min(hi - 2, lo + lowMargin);
    const sweetHigh = Math.max(sweetLow + 2, hi - highMargin);
    return {
      lowMidi: lo,
      highMidi: hi,
      sweetLowMidi: sweetLow,
      sweetHighMidi: sweetHigh,
      sweetCenterMidi: +((sweetLow + sweetHigh) / 2).toFixed(2),
      sweetLowPitch: midiToPitch(sweetLow),
      sweetHighPitch: midiToPitch(sweetHigh)
    };
  }

  /**
   * Automatically estimates a singer's vocal profile and comfortable range from a short
   * sample of naturally sung or hummed MIDI pitches (e.g., 3–5 seconds of relaxed singing).
   */
  function estimateVoiceRangeFromSamples(midiSamples = []) {
    const valid = (Array.isArray(midiSamples) ? midiSamples : [])
      .filter(m => typeof m === "number" && isFinite(m) && m >= 33 && m <= 90)
      .sort((a, b) => a - b);

    if (valid.length < 3) {
      return { ok: false, reason: "Sing or hum a steady note for a few seconds so we can hear your natural voice." };
    }

    // Trim top & bottom 10% outlier frames
    const trim = Math.floor(valid.length * 0.10);
    const core = valid.slice(trim, Math.max(trim + 1, valid.length - trim));
    const p15 = core[Math.floor(core.length * 0.15)];
    const median = core[Math.floor(core.length * 0.50)];
    const p85 = core[Math.min(core.length - 1, Math.floor(core.length * 0.85))];

    // Natural humming/speaking center sits roughly ~35-42% up a singer's full comfortable range
    const estimatedLow = Math.max(36, Math.min(62, Math.round(Math.min(p15 - 4, median - 9))));
    const estimatedHigh = Math.max(estimatedLow + 18, Math.min(86, Math.round(Math.max(p85 + 7, estimatedLow + 22))));
    const profile = classifyVoiceRange(estimatedLow, estimatedHigh);

    return {
      ok: true,
      sampleCount: valid.length,
      centerMidi: Math.round(median),
      centerPitch: midiToPitch(median),
      rangeLowMidi: profile.lowMidi,
      rangeHighMidi: profile.highMidi,
      measuredLowMidi: estimatedLow,
      measuredHighMidi: estimatedHigh,
      profile,
      summary: `Detected ${profile.name} (${profile.lowPitch}–${profile.highPitch}) from your ${midiToPitch(median)} vocal center`
    };
  }

  /**
   * Computes the optimal semitone transposition to fit a list of MIDI notes comfortably
   * inside `[rangeLowMidi, rangeHighMidi]`. Prefers exact octave shifts when possible,
   * and when `options.preferSweetSpot` is true avoids leaving songs pinned at the singer's upper ceiling.
   */
  function computeAutoTransposeSemitones(midiList, rangeLowMidi = 48, rangeHighMidi = 72, options = {}) {
    if (!Array.isArray(midiList) || !midiList.length) return 0;
    const valid = midiList.filter(m => typeof m === "number" && isFinite(m));
    if (!valid.length) return 0;

    const lo = Math.min(rangeLowMidi, rangeHighMidi);
    const hi = Math.max(rangeLowMidi, rangeHighMidi);
    const songMin = Math.min(...valid);
    const songMax = Math.max(...valid);
    const sorted = [...valid].sort((a, b) => a - b);
    const songMedian = sorted[Math.floor(sorted.length / 2)];
    const preferSweetSpot = Boolean(options && options.preferSweetSpot);

    if (!preferSweetSpot) {
      // Classic full-range fit behavior
      if (songMin >= lo && songMax <= hi) return 0;
      for (const octShift of [-12, 12, -24, 24]) {
        if (songMin + octShift >= lo && songMax + octShift <= hi) {
          return octShift;
        }
      }
      const songMid = (songMin + songMax) / 2;
      const rangeMid = (lo + hi) / 2;
      let shift = Math.round(rangeMid - songMid);
      if (songMin + shift < lo && (songMax - songMin) <= (hi - lo)) {
        shift = lo - songMin;
      } else if (songMax + shift > hi && (songMax - songMin) <= (hi - lo)) {
        shift = hi - songMax;
      }
      return Math.max(-24, Math.min(24, shift));
    }

    // Sweet-Spot Tessitura Auto-Tuning: keep songs rich, resonant & strain-free (especially for deeper voices!)
    const sweet = computeSweetSpotBounds(lo, hi);

    // 1. If already sitting comfortably inside sweet spot (or fits range without crowding the upper ceiling), keep original key
    const fitsSweet = (songMin >= lo && songMax <= sweet.sweetHighMidi && songMedian >= sweet.sweetLowMidi && songMedian <= sweet.sweetHighMidi);
    if (fitsSweet) return 0;

    // 2. Strongly prefer the smallest exact octave shift (-12 / +12 before -24 / +24) that lands comfortably in the sweet spot!
    for (const octShift of [-12, 12, -24, 24]) {
      const sMin = songMin + octShift;
      const sMax = songMax + octShift;
      if (sMin >= lo && sMax <= hi && sMax <= sweet.sweetHighMidi + 2) {
        return octShift;
      }
    }

    // 3. Otherwise choose the shift that centers the song's median & peak cleanly in the singer's sweet spot
    let shift = Math.round(sweet.sweetCenterMidi - songMedian);
    // Keep top climax note under the upper ceiling (preferring <= sweetHigh + 2 when span permits)
    const ceilingTarget = (songMax - songMin) <= (sweet.sweetHighMidi - lo) ? sweet.sweetHighMidi : hi;
    if (songMax + shift > ceilingTarget) {
      shift = ceilingTarget - songMax;
    }
    if (songMin + shift < lo && (songMax - songMin) <= (hi - lo)) {
      shift = lo - songMin;
    }
    return Math.max(-24, Math.min(24, Math.round(shift)));
  }

  function buildScaleMidiSequence(rootMidi, patternKey = "five_tone_major") {
    const pattern = SCALE_PATTERNS[patternKey] || SCALE_PATTERNS.five_tone_major;
    return pattern.intervals.map(semi => ({
      midi: rootMidi + semi,
      pitch: midiToPitch(rootMidi + semi),
      solfege: getSolfegeForOffset(semi),
      intervalFromRoot: semi
    }));
  }

  return {
    NOTE_NAMES_SHARP,
    NOTE_NAMES_FLAT,
    SOLFEGE_CHROMATIC,
    NOTE_OFFSETS,
    VOICE_TYPES,
    SCALE_PATTERNS,
    VOCAL_INTERVALS,
    pitchToMidi,
    midiToPitch,
    midiToFreq,
    freqToMidi,
    freqToNoteInfo,
    centsFromTarget,
    getSolfegeForOffset,
    classifyVoiceRange,
    computeSweetSpotBounds,
    estimateVoiceRangeFromSamples,
    computeAutoTransposeSemitones,
    buildScaleMidiSequence
  };
});
