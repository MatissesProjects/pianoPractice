// ============================================================================
// VOCAL STUDIO — DEEP VOCAL EXPRESSION, EMOTION & OLA PITCH-SHIFT ENGINE
// Acoustically-grounded 6-pillar vocal evaluation (Pitch, Dynamics, Tone/Warmth,
// Vibrato/Nuance, Timing/Sustain, Emotional Impact) + WSOLA/OLA Pitch Shifter.
// 100% standalone, zero upward dependencies (UMD: Browser + Node.js)
// ============================================================================

(function (root, factory) {
  const theory = (typeof module === "object" && module.exports)
    ? require("./vocal-theory.js")
    : (root.VocalStudioModules && root.VocalStudioModules.VocalTheory);
  const bounds = (typeof module === "object" && module.exports)
    ? require("./vocal-bounds.js")
    : (root.VocalStudioModules && root.VocalStudioModules.VocalBounds);
  const api = factory(theory, bounds);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (typeof window !== "undefined") {
    window.VocalStudioModules = window.VocalStudioModules || {};
    window.VocalStudioModules.VocalExpression = api;
  } else if (root) {
    root.VocalStudioModules = root.VocalStudioModules || {};
    root.VocalStudioModules.VocalExpression = api;
  }
})(typeof self !== "undefined" ? self : this, function (VocalTheory, VocalBounds) {

  const BAND_PROBES = {
    warmth: [220, 360, 540],
    mid: [850, 1250, 1650],
    presence: [2450, 3000, 3550],
    air: [5200, 6800, 8200]
  };

  function clamp(val, lo, hi) {
    return Math.max(lo, Math.min(hi, val));
  }

  function percentile(sortedArr, p) {
    if (!sortedArr.length) return 0;
    const idx = clamp((sortedArr.length - 1) * p, 0, sortedArr.length - 1);
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    if (lo === hi) return sortedArr[lo];
    return sortedArr[lo] + (sortedArr[hi] - sortedArr[lo]) * (idx - lo);
  }

  /**
   * Fast Goertzel power probe at a target frequency (Hz) over a Hann-windowed slice.
   */
  function goertzelPower(buffer, startIdx, length, sampleRate, targetFreq) {
    if (targetFreq >= sampleRate * 0.48 || length < 32) return 0;
    const omega = (2 * Math.PI * targetFreq) / sampleRate;
    const coeff = 2 * Math.cos(omega);
    let s0 = 0;
    let s1 = 0;
    let s2 = 0;
    const invLen = 1 / (length - 1);
    for (let i = 0; i < length; i++) {
      const win = 0.5 - 0.5 * Math.cos(2 * Math.PI * i * invLen);
      s0 = buffer[startIdx + i] * win + coeff * s1 - s2;
      s2 = s1;
      s1 = s0;
    }
    const power = s1 * s1 + s2 * s2 - coeff * s1 * s2;
    return power > 0 ? power / (length * length) : 0;
  }

  /**
   * Extracts real-time expressive acoustic tone descriptors from an unfiltered PCM mic frame.
   * Safe to run at 60 FPS (~12 Goertzel probes over 1024 samples).
   *
   * @param {Float32Array|Array<number>} rawBuffer
   * @param {number} sampleRate
   * @param {Object} [pitchTelemetry]
   * @returns {Object}
   */
  function extractAcousticExpressionFrame(rawBuffer, sampleRate = 48000, pitchTelemetry = null) {
    if (!rawBuffer || rawBuffer.length < 128) {
      return {
        rms: 0,
        db: -100,
        zcr: 0,
        warmthRatio: 0.5,
        presenceRatio: 0.15,
        airRatio: 0.05,
        breathiness: 0,
        spectralCentroidHz: 0,
        toneColor: "neutral",
        toneLabel: "Quiet"
      };
    }

    const sliceLen = Math.min(1024, rawBuffer.length);
    const startIdx = rawBuffer.length - sliceLen;

    let sumSq = 0;
    let zeroCrossings = 0;
    let prev = rawBuffer[startIdx];
    for (let i = 0; i < sliceLen; i++) {
      const s = rawBuffer[startIdx + i];
      sumSq += s * s;
      if ((s >= 0 && prev < 0) || (s < 0 && prev >= 0)) zeroCrossings++;
      prev = s;
    }
    const rms = Math.sqrt(sumSq / sliceLen);
    const db = rms > 1e-7 ? +(20 * Math.log10(rms)).toFixed(1) : -100;
    const zcr = +(zeroCrossings / sliceLen).toFixed(4);

    if (rms < 1e-4) {
      return {
        rms,
        db,
        zcr,
        warmthRatio: 0.5,
        presenceRatio: 0.15,
        airRatio: 0.05,
        breathiness: 0,
        spectralCentroidHz: 0,
        toneColor: "neutral",
        toneLabel: "Quiet"
      };
    }

    let warmthE = 0;
    let midE = 0;
    let presenceE = 0;
    let airE = 0;
    let weightedFreqSum = 0;
    let totalProbeE = 0;

    for (let i = 0; i < BAND_PROBES.warmth.length; i++) {
      const f = BAND_PROBES.warmth[i];
      const p = goertzelPower(rawBuffer, startIdx, sliceLen, sampleRate, f);
      warmthE += p;
      weightedFreqSum += p * f;
      totalProbeE += p;
    }
    for (let i = 0; i < BAND_PROBES.mid.length; i++) {
      const f = BAND_PROBES.mid[i];
      const p = goertzelPower(rawBuffer, startIdx, sliceLen, sampleRate, f);
      midE += p;
      weightedFreqSum += p * f;
      totalProbeE += p;
    }
    for (let i = 0; i < BAND_PROBES.presence.length; i++) {
      const f = BAND_PROBES.presence[i];
      const p = goertzelPower(rawBuffer, startIdx, sliceLen, sampleRate, f);
      presenceE += p;
      weightedFreqSum += p * f;
      totalProbeE += p;
    }
    for (let i = 0; i < BAND_PROBES.air.length; i++) {
      const f = BAND_PROBES.air[i];
      const p = goertzelPower(rawBuffer, startIdx, sliceLen, sampleRate, f);
      airE += p;
      weightedFreqSum += p * f;
      totalProbeE += p;
    }

    const denom = totalProbeE > 1e-12 ? totalProbeE : 1;
    const warmthRatio = +clamp((warmthE + midE * 0.35) / denom, 0, 1).toFixed(3);
    const presenceRatio = +clamp(presenceE / denom, 0, 1).toFixed(3);
    const airRatio = +clamp(airE / denom, 0, 1).toFixed(3);
    const spectralCentroidHz = totalProbeE > 1e-12 ? Math.round(weightedFreqSum / totalProbeE) : 0;

    const clarity = (pitchTelemetry && typeof pitchTelemetry.clarity === "number") ? pitchTelemetry.clarity : 0.85;
    const breathiness = +clamp(airRatio * 1.9 + zcr * 1.4 + Math.max(0, 0.92 - clarity) * 0.65, 0, 1).toFixed(3);

    let toneColor = "balanced";
    let toneLabel = "Balanced";
    if (breathiness >= 0.42 && db < -16) {
      toneColor = "intimate";
      toneLabel = "Intimate & Airy";
    } else if (presenceRatio >= 0.14 && warmthRatio >= 0.28) {
      toneColor = "resonant";
      toneLabel = "Resonant Ring";
    } else if (warmthRatio >= 0.56) {
      toneColor = "warm";
      toneLabel = "Warm & Rich";
    } else if (presenceRatio >= 0.28 && warmthRatio < 0.24) {
      toneColor = "bright";
      toneLabel = "Bright Edge";
    }

    return {
      rms,
      db,
      zcr,
      warmthRatio,
      presenceRatio,
      airRatio,
      breathiness,
      spectralCentroidHz,
      toneColor,
      toneLabel
    };
  }

  /**
   * Classifies a singer's delivery into a meaningful emotional archetype based on
   * their measured 6-pillar scores and acoustic signature.
   */
  function classifyEmotionalArchetype(metrics) {
    const {
      pitchScore,
      dynamicsScore,
      toneScore,
      nuanceScore,
      emotionScore,
      dynamicRangeDb,
      avgWarmth,
      avgPresence,
      avgBreathiness,
      vibratoBloomPct,
      climaxLiftDb
    } = metrics;

    if (emotionScore >= 78 && dynamicsScore >= 76 && (climaxLiftDb >= 2.2 || avgPresence >= 0.15)) {
      return {
        id: "passionate_powerful",
        icon: "🔥",
        title: "Passionate & Powerful",
        tagline: "Commanding dynamic arc with heartfelt climax lift and resonant projection.",
        narrative: `You shaped the song with a ${dynamicRangeDb.toFixed(1)} dB dynamic sweep and lifted into the melodic peaks (+${Math.max(0, climaxLiftDb).toFixed(1)} dB climax lift), giving the performance genuine goosebump energy.`
      };
    }
    if (emotionScore >= 74 && (avgWarmth >= 0.46 || avgBreathiness >= 0.26) && nuanceScore >= 68) {
      return {
        id: "intimate_soulful",
        icon: "🌙",
        title: "Intimate & Soulful",
        tagline: "Warm, tender vocal storytelling with delicate phrasing and emotional vulnerability.",
        narrative: `Your warm tonal color and tender phrasing gave the melody an unhurried, close-up ballad feel — drawing the listener in rather than overpowering the song.`
      };
    }
    if (emotionScore >= 72 && (vibratoBloomPct >= 25 || nuanceScore >= 74)) {
      return {
        id: "lyric_expressive",
        icon: "🌊",
        title: "Lyric & Expressive",
        tagline: "Flowing legato lines with organic vibrato bloom and graceful musical shaping.",
        narrative: `Your phrases flowed smoothly from syllable to syllable with expressive sustain nuance, turning individual notes into cohesive musical sentences.`
      };
    }
    if (pitchScore >= 84 && toneScore >= 74) {
      return {
        id: "pure_poised",
        icon: "💎",
        title: "Pure & Poised",
        tagline: "Clean, centered intonation and silky vocal clarity — ready for bolder dynamic storytelling.",
        narrative: `Your technical pitch accuracy (${pitchScore}%) and clarity are super clean. Pushing slightly more soft-to-loud contrast on the chorus/climax will unlock an even deeper emotional punch!`
      };
    }
    if (dynamicsScore < 48 && dynamicRangeDb < 4.5) {
      return {
        id: "guarded_reserved",
        icon: "🌱",
        title: "Guarded / Holding Back",
        tagline: "Safe, even volume throughout — let yourself lean into the story and swell on peak words!",
        narrative: `Your loudness stayed inside a narrow ${dynamicRangeDb.toFixed(1)} dB band, which can make even accurate notes feel restrained. Try starting verses softer and blooming on high notes.`
      };
    }
    return {
      id: "heartfelt_developing",
      icon: "🎤",
      title: "Heartfelt & Growing",
      tagline: "Authentic vocal effort with clear sparks of expression — keep sculpting pitch lock and phrase swells.",
      narrative: `You're connecting with the song's flow. Focusing on locking pitch center on key held words and shaping each phrase ending will elevate both emotion and polish fast.`
    };
  }

  /**
   * Deep multi-dimensional performance & emotion analyzer for Song Sing-Along takes.
   *
   * @param {Array<Object>} samples - Recorded frame telemetry during the song
   * @param {Object|null} parsedSong - Parsed song from `VocalExercises.parseVocalSong()`
   * @param {Object} boundsConfig - Active bounds from `VocalBounds.resolveBoundsConfig()`
   * @param {Object} [options={}]
   * @returns {Object} Full 6-pillar report, emotional archetype, phrase breakdown, timeline & split coaching
   */
  function analyzePerformanceExpression(samples, parsedSong, boundsConfig, options = {}) {
    const cfg = boundsConfig || (VocalBounds && VocalBounds.SKILL_TIERS ? VocalBounds.SKILL_TIERS.beginner : {
      id: "beginner",
      perfectCents: 18,
      inBoundsCents: 35,
      closeCents: 60,
      maxJitterCents: 32
    });

    const allSamples = Array.isArray(samples) ? samples : [];
    const voicedSamples = allSamples.filter(s => s && s.voiced !== false && typeof s.cents === "number" && isFinite(s.cents));
    const baseReport = VocalBounds && typeof VocalBounds.summarizeVocalSession === "function"
      ? VocalBounds.summarizeVocalSession(voicedSamples, cfg)
      : {
          sampleCount: voicedSamples.length,
          meanAbsCents: 0,
          signedBiasCents: 0,
          biasLabel: "No voiced notes captured",
          inBoundsPct: 0,
          perfectPct: 0,
          avgStabilityCents: 0,
          avgVibratoRateHz: 0,
          avgVibratoDepthCents: 0,
          breathSupportScore: null,
          attackScore: null,
          overallScore: 0,
          grade: "D",
          qualifiedTier: null,
          coachingTips: []
        };

    if (voicedSamples.length < 3) {
      return {
        ...baseReport,
        hasEnoughData: false,
        pillars: {
          pitch: 0,
          dynamics: 0,
          tone: 0,
          nuance: 0,
          timing: 0,
          emotion: 0
        },
        emotionScore: 0,
        performanceScore: 0,
        performanceGrade: "D",
        archetype: {
          id: "no_data",
          icon: "🎙️",
          title: "Ready to Perform",
          tagline: "Sing at least a phrase with your microphone active to unlock deep emotional & vocal scoring.",
          narrative: "We didn't capture enough voiced singing frames yet. Start your mic, hit Sing Along, and sing clearly through a few bars!"
        },
        dynamicsSummary: {
          dynamicRangeDb: 0,
          swellActivity: 0,
          climaxLiftDb: 0,
          taperScore: 0
        },
        toneSummary: {
          avgWarmth: 0.5,
          avgPresence: 0.15,
          avgBreathiness: 0,
          dominantColor: "Quiet"
        },
        phrases: [],
        bestMoment: null,
        focusMoment: null,
        timeline: [],
        technicalTips: baseReport.coachingTips || [],
        emotionalTips: ["Sing through at least 2–4 measures so the studio can analyze your dynamic arc, vibrato bloom, and phrase storytelling."]
      };
    }

    // ------------------------------------------------------------------------
    // 1. PITCH & INTONATION PILLAR
    // ------------------------------------------------------------------------
    const pitchScore = baseReport.overallScore;

    // ------------------------------------------------------------------------
    // 2. DYNAMICS, SWELLS & CLIMAX ALIGNMENT PILLAR
    // ------------------------------------------------------------------------
    const dbs = voicedSamples.map(s => {
      if (typeof s.db === "number" && isFinite(s.db) && s.db > -95) return s.db;
      const r = typeof s.rms === "number" && s.rms > 1e-6 ? s.rms : 0.05;
      return 20 * Math.log10(r);
    });
    const sortedDbs = [...dbs].sort((a, b) => a - b);
    const p10Db = percentile(sortedDbs, 0.10);
    const p95Db = percentile(sortedDbs, 0.95);
    const dynamicRangeDb = +(Math.max(0, p95Db - p10Db)).toFixed(1);

    // Ideal expressive singing dynamic range is ~6 to 16 dB (too flat <3 dB sounds robotic, extreme >26 dB may be mic distance chaos)
    let rangeScore = 0;
    if (dynamicRangeDb <= 1.5) rangeScore = 24;
    else if (dynamicRangeDb < 6) rangeScore = 24 + ((dynamicRangeDb - 1.5) / 4.5) * 52;
    else if (dynamicRangeDb <= 16) rangeScore = 76 + ((dynamicRangeDb - 6) / 10) * 24;
    else rangeScore = Math.max(62, 100 - (dynamicRangeDb - 16) * 2.2);

    // Smooth dB curve (3-point moving avg) & measure organic swells (crescendo/decrescendo movement)
    const smoothDb = dbs.map((v, i) => {
      const a = dbs[Math.max(0, i - 1)];
      const c = dbs[Math.min(dbs.length - 1, i + 1)];
      return (a + v + c) / 3;
    });
    let swellSteps = 0;
    let totalAbsSlope = 0;
    for (let i = 1; i < smoothDb.length; i++) {
      const d = Math.abs(smoothDb[i] - smoothDb[i - 1]);
      totalAbsSlope += d;
      if (d >= 0.35 && d <= 4.5) swellSteps++;
    }
    const swellRatio = smoothDb.length > 1 ? swellSteps / (smoothDb.length - 1) : 0;
    const swellScore = clamp(Math.round(swellRatio * 145 + Math.min(25, (totalAbsSlope / Math.max(1, smoothDb.length)) * 18)), 20, 100);

    // Climax Alignment: Did the singer lift intensity on the song's highest / climax notes?
    const notes = parsedSong && Array.isArray(parsedSong.notes) ? parsedSong.notes : [];
    const maxSongMidi = notes.length ? Math.max(...notes.map(n => n.midi)) : null;
    const minSongMidi = notes.length ? Math.min(...notes.map(n => n.midi)) : null;
    const highThresholdMidi = (maxSongMidi !== null && minSongMidi !== null)
      ? minSongMidi + (maxSongMidi - minSongMidi) * 0.72
      : null;

    const climaxDbs = [];
    const nonClimaxDbs = [];
    for (let i = 0; i < voicedSamples.length; i++) {
      const s = voicedSamples[i];
      const dbVal = dbs[i];
      const isPeak = Boolean(s.isClimax) || (highThresholdMidi !== null && typeof s.targetMidi === "number" && s.targetMidi >= highThresholdMidi);
      if (isPeak) climaxDbs.push(dbVal);
      else nonClimaxDbs.push(dbVal);
    }

    let climaxLiftDb = 0;
    let climaxScore = 70; // neutral baseline if song has narrow pitch span
    if (climaxDbs.length >= 2 && nonClimaxDbs.length >= 2) {
      const avgClimax = climaxDbs.reduce((a, b) => a + b, 0) / climaxDbs.length;
      const avgBase = nonClimaxDbs.reduce((a, b) => a + b, 0) / nonClimaxDbs.length;
      climaxLiftDb = +(avgClimax - avgBase).toFixed(1);
      // Lifting +1.5 to +6 dB on climax notes feels musically uplifting
      if (climaxLiftDb >= 1.5 && climaxLiftDb <= 8.0) {
        climaxScore = clamp(Math.round(78 + (climaxLiftDb - 1.5) * 5), 78, 100);
      } else if (climaxLiftDb >= 0) {
        climaxScore = Math.round(58 + climaxLiftDb * 13);
      } else {
        climaxScore = clamp(Math.round(55 + climaxLiftDb * 8), 25, 55);
      }
    }

    const dynamicsScore = clamp(Math.round(0.45 * rangeScore + 0.30 * swellScore + 0.25 * climaxScore), 0, 100);

    // ------------------------------------------------------------------------
    // 3. TONE, WARMTH & RESONANCE PILLAR
    // ------------------------------------------------------------------------
    let warmthSum = 0;
    let presenceSum = 0;
    let breathySum = 0;
    let claritySum = 0;
    let toneCount = 0;
    const colorCounts = {};

    for (let i = 0; i < voicedSamples.length; i++) {
      const s = voicedSamples[i];
      const w = typeof s.warmthRatio === "number" ? s.warmthRatio : 0.48;
      const p = typeof s.presenceRatio === "number" ? s.presenceRatio : 0.16;
      const b = typeof s.breathiness === "number" ? s.breathiness : 0.18;
      const cl = typeof s.clarity === "number" ? s.clarity : 0.85;
      warmthSum += w;
      presenceSum += p;
      breathySum += b;
      claritySum += cl;
      toneCount++;
      const lbl = s.toneLabel || "Balanced";
      colorCounts[lbl] = (colorCounts[lbl] || 0) + 1;
    }

    const avgWarmth = +(warmthSum / toneCount).toFixed(3);
    const avgPresence = +(presenceSum / toneCount).toFixed(3);
    const avgBreathiness = +(breathySum / toneCount).toFixed(3);
    const avgClarity = claritySum / toneCount;

    // Healthy vocal tone has strong pitch clarity, warm body (0.35-0.75), pleasant ring presence (0.10-0.30), and controlled breath support
    const clarityScore = clamp(Math.round(((avgClarity - 0.65) / 0.32) * 100), 25, 100);
    const warmthBalance = clamp(Math.round(100 - Math.abs(avgWarmth - 0.52) * 135), 40, 100);
    const presenceBonus = (avgPresence >= 0.10 && avgPresence <= 0.34) ? 92 : clamp(Math.round(68 + avgPresence * 90), 50, 88);
    const breathSupport = baseReport.breathSupportScore !== null && baseReport.breathSupportScore !== undefined
      ? baseReport.breathSupportScore
      : 75;
    const toneScore = clamp(Math.round(0.35 * clarityScore + 0.25 * warmthBalance + 0.20 * presenceBonus + 0.20 * breathSupport), 0, 100);

    let dominantColor = "Balanced";
    let topColorCount = -1;
    Object.keys(colorCounts).forEach(k => {
      if (colorCounts[k] > topColorCount) {
        topColorCount = colorCounts[k];
        dominantColor = k;
      }
    });

    // ------------------------------------------------------------------------
    // 4. VIBRATO & PHRASING NUANCE PILLAR
    // ------------------------------------------------------------------------
    // Group voiced samples by targetNoteIndex to inspect sustain vibrato bloom & legato
    const byNoteIdx = new Map();
    for (let i = 0; i < voicedSamples.length; i++) {
      const s = voicedSamples[i];
      const key = typeof s.targetNoteIndex === "number" ? s.targetNoteIndex : -1;
      if (!byNoteIdx.has(key)) byNoteIdx.set(key, []);
      byNoteIdx.get(key).push(s);
    }

    let healthyVibFrames = 0;
    let bloomNotes = 0;
    let sustainedNotesChecked = 0;
    for (let i = 0; i < voicedSamples.length; i++) {
      const s = voicedSamples[i];
      if (s.vibratoRateHz >= 4.2 && s.vibratoRateHz <= 7.2 && s.vibratoDepthCents >= 10 && s.vibratoDepthCents <= 68) {
        healthyVibFrames++;
      }
    }

    byNoteIdx.forEach((arr, nIdx) => {
      if (nIdx < 0 || arr.length < 4) return;
      const songNote = notes[nIdx];
      const isLongNote = songNote ? songNote.beats >= 1.25 : arr.length >= 8;
      if (!isLongNote) return;
      sustainedNotesChecked++;
      const half = Math.floor(arr.length / 2);
      const lateVib = arr.slice(half).some(f => f.vibratoRateHz >= 4.2 && f.vibratoRateHz <= 7.4 && f.vibratoDepthCents >= 10);
      if (lateVib) bloomNotes++;
    });

    const vibratoPct = Math.round((healthyVibFrames / voicedSamples.length) * 100);
    const vibratoBloomPct = sustainedNotesChecked > 0
      ? Math.round((bloomNotes / sustainedNotesChecked) * 100)
      : vibratoPct;

    // Straight-tone singing can still be expressive if steady & clean; vibrato bloom boosts nuance further
    const vibratoNuanceScore = vibratoBloomPct > 0
      ? clamp(Math.round(62 + Math.min(38, vibratoBloomPct * 0.55)), 62, 100)
      : clamp(Math.round(52 + Math.max(0, 32 - baseReport.avgStabilityCents) * 0.8), 42, 78);

    // Expressive onset/attack quality (clean land or artistic smooth glide that settles within bounds)
    const attackScore = baseReport.attackScore !== null && baseReport.attackScore !== undefined
      ? baseReport.attackScore
      : 74;

    // Legato continuity: % of consecutive frames in allSamples that stay connected while a target note is active
    let activeTargetFrames = 0;
    let connectedTransitions = 0;
    for (let i = 1; i < allSamples.length; i++) {
      const prev = allSamples[i - 1];
      const cur = allSamples[i];
      if (prev && cur && prev.targetMidi !== null && prev.targetMidi !== undefined && cur.targetMidi !== null && cur.targetMidi !== undefined) {
        activeTargetFrames++;
        if (prev.voiced !== false && cur.voiced !== false) connectedTransitions++;
      }
    }
    const legatoScore = activeTargetFrames >= 4
      ? clamp(Math.round((connectedTransitions / activeTargetFrames) * 108), 30, 100)
      : 74;

    const nuanceScore = clamp(Math.round(0.40 * vibratoNuanceScore + 0.30 * attackScore + 0.30 * legatoScore), 0, 100);

    // ------------------------------------------------------------------------
    // 5. TIMING, POCKET & SUSTAIN FOLLOW-THROUGH PILLAR
    // ------------------------------------------------------------------------
    let noteCoveragePct = 0;
    let sustainFollowThroughScore = 75;
    let onsetPocketScore = 78;

    if (notes.length > 0) {
      let coveredNotes = 0;
      const sustainRatios = [];
      const onsetOffsetBeats = [];
      const playedNoteIndices = new Set();

      // Determine active beat window actually performed (supports partial stops & A-B loops)
      const beatsSeen = allSamples
        .map(s => (typeof s.beat === "number" && isFinite(s.beat) ? s.beat : null))
        .filter(b => b !== null);
      const minBeatSeen = beatsSeen.length ? Math.min(...beatsSeen) : 0;
      const maxBeatSeen = beatsSeen.length ? Math.max(...beatsSeen) : (parsedSong.totalBeats || 0);

      const attemptedNotes = notes.filter(n => n.endBeat > minBeatSeen + 0.1 && n.onsetBeat <= maxBeatSeen - 0.05);
      const evalNotes = attemptedNotes.length ? attemptedNotes : notes;

      for (let i = 0; i < evalNotes.length; i++) {
        const n = evalNotes[i];
        const noteAll = allSamples.filter(s => s && s.targetNoteIndex === n.index);
        const noteVoiced = noteAll.filter(s => s.voiced !== false);
        if (noteVoiced.length > 0) {
          coveredNotes++;
          playedNoteIndices.add(n.index);
          if (noteAll.length > 0) {
            sustainRatios.push(noteVoiced.length / noteAll.length);
          }
          const firstVoicedBeat = noteVoiced[0].beat;
          if (typeof firstVoicedBeat === "number" && isFinite(firstVoicedBeat)) {
            onsetOffsetBeats.push(Math.abs(firstVoicedBeat - n.onsetBeat));
          }
        }
      }

      noteCoveragePct = evalNotes.length ? Math.round((coveredNotes / evalNotes.length) * 100) : 0;
      if (sustainRatios.length) {
        const avgSus = sustainRatios.reduce((a, b) => a + b, 0) / sustainRatios.length;
        sustainFollowThroughScore = clamp(Math.round(avgSus * 112), 25, 100);
      }
      if (onsetOffsetBeats.length) {
        const avgOff = onsetOffsetBeats.reduce((a, b) => a + b, 0) / onsetOffsetBeats.length;
        // <= 0.15 beats is tight pocket; gentle ballad rubato up to 0.35 beats still scores well
        onsetPocketScore = clamp(Math.round((1 - Math.min(1, avgOff / 0.85)) * 100), 30, 100);
      }
    } else {
      noteCoveragePct = 100;
    }

    const timingScore = clamp(Math.round(0.40 * noteCoveragePct + 0.35 * sustainFollowThroughScore + 0.25 * onsetPocketScore), 0, 100);

    // ------------------------------------------------------------------------
    // 6. EMOTIONAL IMPACT & STORYTELLING SCORE ("How Emotional Was It?")
    // ------------------------------------------------------------------------
    const convictionScore = clamp(Math.round(0.60 * pitchScore + 0.40 * sustainFollowThroughScore), 0, 100);
    const emotionScore = clamp(
      Math.round(
        0.30 * dynamicsScore +
        0.20 * climaxScore +
        0.20 * nuanceScore +
        0.15 * toneScore +
        0.15 * convictionScore
      ),
      0,
      100
    );

    // Composite Overall Performance Score blending Technical Craft + Emotional Impact
    const performanceScore = clamp(
      Math.round(
        0.34 * pitchScore +
        0.22 * emotionScore +
        0.14 * dynamicsScore +
        0.12 * toneScore +
        0.10 * nuanceScore +
        0.08 * timingScore
      ),
      0,
      100
    );

    let performanceGrade = "D";
    if (performanceScore >= 93) performanceGrade = "S";
    else if (performanceScore >= 83) performanceGrade = "A";
    else if (performanceScore >= 71) performanceGrade = "B";
    else if (performanceScore >= 56) performanceGrade = "C";

    const archetype = classifyEmotionalArchetype({
      pitchScore,
      dynamicsScore,
      toneScore,
      nuanceScore,
      emotionScore,
      dynamicRangeDb,
      avgWarmth,
      avgPresence,
      avgBreathiness,
      vibratoBloomPct,
      climaxLiftDb
    });

    // ------------------------------------------------------------------------
    // 7. PHRASE-BY-PHRASE STORYTELLING BREAKDOWN & STANDOUT/FOCUS MOMENTS
    // ------------------------------------------------------------------------
    const phrases = [];
    const sourcePhrases = (parsedSong && Array.isArray(parsedSong.phrases) && parsedSong.phrases.length)
      ? parsedSong.phrases
      : [];

    for (let i = 0; i < sourcePhrases.length; i++) {
      const ph = sourcePhrases[i];
      const phAll = allSamples.filter(s => s && typeof s.beat === "number" && s.beat >= ph.startBeat && s.beat < ph.endBeat);
      const phVoiced = phAll.filter(s => s.voiced !== false && typeof s.cents === "number");
      if (!phAll.length && !phVoiced.length) continue;

      let phPitch = 0;
      let phAvgCents = 0;
      let phDynDb = 0;
      let phVibPct = 0;
      let phEmotion = 0;

      if (phVoiced.length > 0) {
        const phAbsAvg = phVoiced.reduce((a, s) => a + Math.abs(s.cents), 0) / phVoiced.length;
        phAvgCents = +(phVoiced.reduce((a, s) => a + s.cents, 0) / phVoiced.length).toFixed(1);
        const phInBounds = phVoiced.filter(s => s.inBounds || Math.abs(s.cents) <= cfg.inBoundsCents).length / phVoiced.length;
        phPitch = clamp(Math.round(phInBounds * 75 + Math.max(0, 1 - phAbsAvg / (cfg.closeCents * 1.3)) * 25), 0, 100);

        const phDbs = phVoiced.map(s => (typeof s.db === "number" && s.db > -95 ? s.db : 20 * Math.log10(Math.max(1e-6, s.rms || 0.05)))).sort((a, b) => a - b);
        phDynDb = +(Math.max(0, percentile(phDbs, 0.92) - percentile(phDbs, 0.12))).toFixed(1);
        const phVibCount = phVoiced.filter(s => s.vibratoRateHz >= 4.2 && s.vibratoRateHz <= 7.2).length;
        phVibPct = Math.round((phVibCount / phVoiced.length) * 100);

        const phDynScore = clamp(Math.round(35 + phDynDb * 7.5), 25, 100);
        phEmotion = clamp(Math.round(0.45 * phDynScore + 0.35 * phPitch + 0.20 * Math.min(100, 55 + phVibPct)), 0, 100);
      }

      const coveragePct = phAll.length ? Math.round((phVoiced.length / phAll.length) * 100) : 0;
      let verdict = "Solid phrasing";
      if (phEmotion >= 84 && phPitch >= 80) verdict = "🌟 Goosebump moment!";
      else if (phPitch >= 85 && phDynDb < 3.0) verdict = "In-tune — add more swell";
      else if (phPitch < 65 && phAvgCents < -8) verdict = "Sagged flat — lift breath";
      else if (phPitch < 65 && phAvgCents > 8) verdict = "Pushed sharp — relax throat";
      else if (coveragePct < 45) verdict = "Tentative / cut short";

      phrases.push({
        index: i,
        measureStart: ph.measureStart,
        measureEnd: ph.measureEnd,
        startBeat: ph.startBeat,
        endBeat: ph.endBeat,
        lyricLine: ph.lyricLine || `Measures ${ph.measureStart}–${ph.measureEnd}`,
        pitchScore: phPitch,
        emotionScore: phEmotion,
        avgCents: phAvgCents,
        dynamicRangeDb: phDynDb,
        vibratoPct: phVibPct,
        coveragePct,
        verdict
      });
    }

    const sungPhrases = phrases.filter(p => p.coveragePct >= 15);
    let bestMoment = null;
    let focusMoment = null;
    if (sungPhrases.length > 0) {
      bestMoment = sungPhrases.reduce((best, p) => (p.emotionScore + p.pitchScore > best.emotionScore + best.pitchScore ? p : best), sungPhrases[0]);
      if (sungPhrases.length > 1) {
        focusMoment = sungPhrases.reduce((worst, p) => (p.emotionScore + p.pitchScore < worst.emotionScore + worst.pitchScore ? p : worst), sungPhrases[0]);
        if (focusMoment.index === bestMoment.index) focusMoment = null;
      }
    }

    // ------------------------------------------------------------------------
    // 8. EMOTIONAL TIMELINE SERIES (FOR CANVAS EMOTIONAL ARC VISUALIZER)
    // ------------------------------------------------------------------------
    const timeline = [];
    const bucketSize = Math.max(1, Math.floor(allSamples.length / 48));
    for (let i = 0; i < allSamples.length; i += bucketSize) {
      const slice = allSamples.slice(i, i + bucketSize);
      const vSlice = slice.filter(s => s && s.voiced !== false && typeof s.cents === "number");
      const beat = slice[0] && typeof slice[0].beat === "number" ? slice[0].beat : i;
      if (!vSlice.length) {
        timeline.push({ beat: +beat.toFixed(2), voiced: false, energy: 0, pitchAcc: 0, emotion: 0 });
        continue;
      }
      const avgDb = vSlice.reduce((a, s) => a + (typeof s.db === "number" && s.db > -95 ? s.db : -24), 0) / vSlice.length;
      const energy = clamp((avgDb - Math.min(-42, p10Db - 4)) / Math.max(8, (p95Db - p10Db) + 8), 0.08, 1);
      const absErr = vSlice.reduce((a, s) => a + Math.abs(s.cents), 0) / vSlice.length;
      const pitchAcc = clamp(1 - absErr / (cfg.closeCents * 1.4), 0, 1);
      const vibBoost = vSlice.some(s => s.vibratoRateHz >= 4.2 && s.vibratoRateHz <= 7.2) ? 0.14 : 0;
      const emotion = clamp(0.48 * energy + 0.38 * pitchAcc + vibBoost, 0, 1);
      timeline.push({
        beat: +beat.toFixed(2),
        voiced: true,
        energy: +energy.toFixed(3),
        pitchAcc: +pitchAcc.toFixed(3),
        emotion: +emotion.toFixed(3)
      });
    }

    // ------------------------------------------------------------------------
    // 9. SPLIT COACHING: TECHNICAL CRAFT + EMOTIONAL STORYTELLING
    // ------------------------------------------------------------------------
    const technicalTips = [...(baseReport.coachingTips || [])];
    if (noteCoveragePct < 75 && notes.length > 0) {
      technicalTips.push(`You sang ${noteCoveragePct}% of the melody notes — try slowing the tempo to 80% or enabling the Soft Melody Guide while learning the phrases.`);
    }
    if (sustainFollowThroughScore < 68) {
      technicalTips.push(`Longer notes dropped off early (${sustainFollowThroughScore}% sustain follow-through) — take a deeper belly breath before phrases and hold every long note all the way to the barline.`);
    }

    const emotionalTips = [];
    if (dynamicRangeDb < 5.0) {
      emotionalTips.push(`Dynamic range was narrow (${dynamicRangeDb} dB) — try singing the opening phrase softly and intimately, then blooming noticeably fuller on the chorus or highest word!`);
    } else if (dynamicRangeDb >= 7.5) {
      emotionalTips.push(`Beautiful dynamic contrast (${dynamicRangeDb} dB sweep)! Your soft-to-loud shaping really brings the melody alive.`);
    }
    if (climaxDbs.length >= 2 && climaxLiftDb < 1.0) {
      emotionalTips.push(`Your volume stayed flat or dipped on the song's highest climax notes (${climaxLiftDb} dB) — lean into the emotional peak of the melody with energized airflow and lifted soft palate!`);
    } else if (climaxLiftDb >= 2.0) {
      emotionalTips.push(`Inspiring climax lift (+${climaxLiftDb} dB on peak notes) — you naturally guided the listener to the emotional high point!`);
    }
    if (vibratoBloomPct === 0 && sustainedNotesChecked > 0) {
      emotionalTips.push(`Sustained notes stayed straight-tone — try starting a held word pure and letting gentle natural vibrato bloom in the second half for extra warmth.`);
    } else if (vibratoBloomPct >= 30) {
      emotionalTips.push(`Gorgeous vibrato bloom on ${vibratoBloomPct}% of held notes — adds genuine warmth and human vulnerability.`);
    }
    if (bestMoment) {
      emotionalTips.push(`🌟 Standout moment: Measures ${bestMoment.measureStart}–${bestMoment.measureEnd} ("${bestMoment.lyricLine}") hit ${bestMoment.emotionScore}% emotional impact — recreate that same relaxed freedom across the whole song!`);
    }
    if (focusMoment) {
      emotionalTips.push(`🎯 Next level focus: Loop Measures ${focusMoment.measureStart}–${focusMoment.measureEnd} ("${focusMoment.lyricLine}") — ${focusMoment.verdict}.`);
    }

    return {
      ...baseReport,
      hasEnoughData: true,
      pillars: {
        pitch: pitchScore,
        dynamics: dynamicsScore,
        tone: toneScore,
        nuance: nuanceScore,
        timing: timingScore,
        emotion: emotionScore
      },
      emotionScore,
      performanceScore,
      performanceGrade,
      archetype,
      dynamicsSummary: {
        dynamicRangeDb,
        swellScore,
        climaxLiftDb,
        climaxScore
      },
      toneSummary: {
        avgWarmth,
        avgPresence,
        avgBreathiness,
        dominantColor
      },
      timingSummary: {
        noteCoveragePct,
        sustainFollowThroughScore,
        onsetPocketScore
      },
      vibratoBloomPct,
      phrases,
      bestMoment,
      focusMoment,
      timeline,
      technicalTips,
      emotionalTips
    };
  }

  /**
   * Pure-JS WSOLA / Phase-Aligned Overlap-Add (OLA) Pitch Shifter.
   * Shifts a mono PCM `Float32Array` by `semitones` (-12 to +12) while preserving exact duration!
   * Works 100% offline in both Browser AudioBuffers and Node.js tests.
   *
   * @param {Float32Array|Array<number>} inputSamples
   * @param {number} semitones
   * @param {number} [sampleRate=48000]
   * @returns {Float32Array}
   */
  function pitchShiftPcmOLA(inputSamples, semitones, sampleRate = 48000) {
    if (!inputSamples || !inputSamples.length) return new Float32Array(0);
    const N = inputSamples.length;
    const st = clamp(Number(semitones) || 0, -24, 24);
    if (Math.abs(st) < 0.01) {
      return Float32Array.from(inputSamples);
    }

    const ratio = Math.pow(2, st / 12);
    // ~42ms Hann window (even length, minimum 512)
    let winSize = Math.max(512, Math.min(4096, Math.round(sampleRate * 0.042)));
    if (winSize % 2 !== 0) winSize++;
    const halfWin = winSize >> 1;
    const hop = winSize >> 2; // 75% overlap -> smooth Hann crossfade
    const maxSearchLag = Math.min(hop, Math.round(sampleRate / 110));

    // Precompute Hann window
    const hann = new Float32Array(winSize);
    for (let i = 0; i < winSize; i++) {
      hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (winSize - 1));
    }

    const out = new Float32Array(N);
    const norm = new Float32Array(N);
    const grain = new Float32Array(winSize);

    const sampleLinear = (pos) => {
      if (pos < 0 || pos >= N - 1) return 0;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      return inputSamples[idx] + (inputSamples[idx + 1] - inputSamples[idx]) * frac;
    };

    for (let outCenter = 0; outCenter < N; outCenter += hop) {
      // Phase-align the resampled grain start to the existing overlap tail in `out`
      let bestLag = 0;
      if (outCenter >= hop) {
        let bestCorr = -Infinity;
        const overlapStart = Math.max(0, outCenter - halfWin);
        const compareLen = Math.min(hop, N - overlapStart);
        // Coarse step search (stride 4) for fast real-time synthesis
        for (let lag = -maxSearchLag; lag <= maxSearchLag; lag += 4) {
          let corr = 0;
          let energy = 1e-9;
          for (let j = 0; j < compareLen; j += 4) {
            const outIdx = overlapStart + j;
            const refVal = norm[outIdx] > 1e-4 ? (out[outIdx] / norm[outIdx]) : 0;
            const srcPos = outCenter + lag + (j - halfWin) * ratio;
            const candVal = sampleLinear(srcPos);
            corr += refVal * candVal;
            energy += candVal * candVal;
          }
          const score = corr / Math.sqrt(energy);
          if (score > bestCorr) {
            bestCorr = score;
            bestLag = lag;
          }
        }
      }

      // Resample grain at stride `ratio` centered on `outCenter + bestLag`
      const centerSrc = outCenter + bestLag;
      for (let j = 0; j < winSize; j++) {
        const srcPos = centerSrc + (j - halfWin) * ratio;
        grain[j] = sampleLinear(srcPos) * hann[j];
      }

      // Overlap-add into output
      const writeStart = outCenter - halfWin;
      for (let j = 0; j < winSize; j++) {
        const idx = writeStart + j;
        if (idx >= 0 && idx < N) {
          out[idx] += grain[j];
          norm[idx] += hann[j];
        }
      }
    }

    // Normalize by window sum and gently soft-clip to prevent any digital overs
    for (let i = 0; i < N; i++) {
      let v = norm[i] > 1e-4 ? out[i] / norm[i] : out[i];
      if (v > 0.98) v = 0.98;
      else if (v < -0.98) v = -0.98;
      out[i] = v;
    }
    return out;
  }

  return {
    extractAcousticExpressionFrame,
    analyzePerformanceExpression,
    classifyEmotionalArchetype,
    pitchShiftPcmOLA
  };
});
