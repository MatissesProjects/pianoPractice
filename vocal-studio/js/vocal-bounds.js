// ============================================================================
// VOCAL STUDIO — NOVICE -> PRO INTONATION BOUNDS & HOLD-LOCK ENGINE
// Dynamic tolerance corridors, hold-lock state machine, session grading,
// sharp/flat bias diagnostics, and adaptive tier qualification.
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
    window.VocalStudioModules.VocalBounds = api;
  } else if (root) {
    root.VocalStudioModules = root.VocalStudioModules || {};
    root.VocalStudioModules.VocalBounds = api;
  }
})(typeof self !== "undefined" ? self : this, function (VocalTheory) {

  const SKILL_TIERS = {
    novice: {
      id: "novice",
      name: "Novice",
      icon: "🌱",
      badge: "🌱 Novice (±50¢)",
      perfectCents: 25,
      inBoundsCents: 50,
      closeCents: 85,
      holdMs: 250,
      onsetGraceMs: 400,
      octaveForgiving: true,
      useVibratoCenter: true,
      maxJitterCents: 45,
      breathGraceMs: 90,
      description: "Wide half-semitone landing zone with octave forgiveness — ideal for building vocal confidence."
    },
    beginner: {
      id: "beginner",
      name: "Beginner",
      icon: "🎵",
      badge: "🎵 Beginner (±35¢)",
      perfectCents: 18,
      inBoundsCents: 35,
      closeCents: 60,
      holdMs: 350,
      onsetGraceMs: 300,
      octaveForgiving: false,
      useVibratoCenter: true,
      maxJitterCents: 32,
      breathGraceMs: 75,
      description: "Focused third-semitone accuracy with steady vowel sustains."
    },
    intermediate: {
      id: "intermediate",
      name: "Intermediate",
      icon: "🎤",
      badge: "🎤 Intermediate (±20¢)",
      perfectCents: 10,
      inBoundsCents: 20,
      closeCents: 35,
      holdMs: 450,
      onsetGraceMs: 220,
      octaveForgiving: false,
      useVibratoCenter: true,
      maxJitterCents: 20,
      breathGraceMs: 55,
      description: "Live performance standard — clean pitch center and reliable interval locks."
    },
    advanced: {
      id: "advanced",
      name: "Advanced",
      icon: "🎧",
      badge: "🎧 Advanced (±12¢)",
      perfectCents: 6,
      inBoundsCents: 12,
      closeCents: 22,
      holdMs: 550,
      onsetGraceMs: 160,
      octaveForgiving: false,
      useVibratoCenter: true,
      maxJitterCents: 12,
      breathGraceMs: 35,
      description: "Recording studio vocal precision — tight bull's-eye and controlled pitch drift."
    },
    pro: {
      id: "pro",
      name: "Pro",
      icon: "🏆",
      badge: "🏆 Pro (±6¢)",
      perfectCents: 3,
      inBoundsCents: 6,
      closeCents: 12,
      holdMs: 650,
      onsetGraceMs: 120,
      octaveForgiving: false,
      useVibratoCenter: true,
      maxJitterCents: 7,
      breathGraceMs: 15,
      description: "Session-master intonation — razor-sharp ±6¢ corridor and instant clean onsets."
    }
  };

  const TIER_ORDER = ["novice", "beginner", "intermediate", "advanced", "pro"];

  /**
   * Resolves active bounds config from a tier ID plus optional custom overrides.
   */
  function resolveBoundsConfig(tierId = "beginner", customOverrides = null) {
    if (tierId === "custom" && customOverrides && typeof customOverrides === "object") {
      const pass = Math.max(3, Math.min(80, Math.round(Number(customOverrides.inBoundsCents) || 25)));
      const perf = Math.max(1.5, Math.min(pass * 0.75, Number(customOverrides.perfectCents) || +(pass * 0.5).toFixed(1)));
      const close = Math.max(pass + 4, Math.round(Number(customOverrides.closeCents) || pass * 1.7));
      const holdMs = Math.max(150, Math.min(1500, Math.round(Number(customOverrides.holdMs) || 400)));
      const onsetGraceMs = Math.max(80, Math.min(500, Math.round(Number(customOverrides.onsetGraceMs) || 250)));
      return {
        id: "custom",
        name: "Custom",
        icon: "🎛️",
        badge: `🎛️ Custom (±${pass}¢)`,
        perfectCents: perf,
        inBoundsCents: pass,
        closeCents: close,
        holdMs,
        onsetGraceMs,
        octaveForgiving: Boolean(customOverrides.octaveForgiving),
        useVibratoCenter: customOverrides.useVibratoCenter !== false,
        maxJitterCents: Math.max(5, Math.min(60, Math.round(Number(customOverrides.maxJitterCents) || pass * 0.9))),
        breathGraceMs: 50,
        description: "User-tuned intonation corridor and sustain threshold."
      };
    }

    const base = SKILL_TIERS[tierId] || SKILL_TIERS.beginner;
    if (customOverrides && typeof customOverrides === "object") {
      return {
        ...base,
        octaveForgiving: customOverrides.octaveForgiving !== undefined ? Boolean(customOverrides.octaveForgiving) : base.octaveForgiving,
        useVibratoCenter: customOverrides.useVibratoCenter !== undefined ? Boolean(customOverrides.useVibratoCenter) : base.useVibratoCenter
      };
    }
    return { ...base };
  }

  /**
   * Evaluates a single vocal pitch telemetry frame against a target MIDI note and bounds config.
   */
  function evaluatePitchFrame(telemetry, targetMidi, boundsConfig, options = {}) {
    const cfg = boundsConfig || SKILL_TIERS.beginner;
    if (!telemetry || !telemetry.voiced || targetMidi === null || targetMidi === undefined) {
      return {
        voiced: false,
        zone: "silent",
        inBounds: false,
        isPerfect: false,
        cents: null,
        absCents: null,
        direction: "none",
        octaveOffset: 0,
        coachingCue: "Sing the target pitch clearly"
      };
    }

    const midiToCheck = (cfg.useVibratoCenter && typeof telemetry.centerMidi === "number")
      ? telemetry.centerMidi
      : telemetry.rawMidi;

    const diff = VocalTheory.centsFromTarget(midiToCheck, targetMidi, {
      inputIsMidi: true,
      octaveForgiving: cfg.octaveForgiving,
      a4Hz: options.a4Hz || 440
    });

    if (!diff) {
      return {
        voiced: false,
        zone: "silent",
        inBounds: false,
        isPerfect: false,
        cents: null,
        absCents: null,
        direction: "none",
        octaveOffset: 0,
        coachingCue: "Sing the target pitch clearly"
      };
    }

    const absCents = diff.absCents;
    let zone = "off";
    if (absCents <= cfg.perfectCents) zone = "perfect";
    else if (absCents <= cfg.inBoundsCents) zone = "in_bounds";
    else if (absCents <= cfg.closeCents) zone = "close";

    let direction = "on_pitch";
    let coachingCue = "Dead center! Hold steady.";
    if (zone === "in_bounds") {
      direction = diff.cents > 0 ? "slightly_sharp" : "slightly_flat";
      coachingCue = diff.cents > 0 ? "In bounds — relax just a hair down" : "In bounds — lift breath just a hair";
    } else if (zone === "close" || zone === "off") {
      direction = diff.cents > 0 ? "sharp" : "flat";
      const amt = Math.round(absCents);
      coachingCue = diff.cents > 0
        ? `Too high (+${amt}¢) — lower pitch gently ↓`
        : `Too low (-${amt}¢) — lift pitch with breath support ↑`;
    }

    return {
      voiced: true,
      zone,
      inBounds: zone === "perfect" || zone === "in_bounds",
      isPerfect: zone === "perfect",
      cents: diff.cents,
      rawCents: diff.rawCents,
      absCents,
      direction,
      octaveOffset: diff.octaveOffset,
      coachingCue
    };
  }

  /**
   * Stateful Hold-Lock Machine for Target Note Drills & Wait-for-Voice Exercises.
   */
  class HoldLockTracker {
    constructor(boundsConfig) {
      this.bounds = boundsConfig || SKILL_TIERS.beginner;
      this.reset();
    }

    setBounds(boundsConfig) {
      this.bounds = boundsConfig || SKILL_TIERS.beginner;
    }

    reset() {
      this.accumulatedMs = 0;
      this.lastTimestampMs = null;
      this.outOfBoundsMs = 0;
      this.inBoundsSamples = [];
      this.locked = false;
      this.lockResult = null;
    }

    update(evalResult, timestampMs) {
      const now = typeof timestampMs === "number" && isFinite(timestampMs) ? timestampMs : Date.now();
      const dtMs = this.lastTimestampMs === null ? 16 : Math.max(0, Math.min(120, now - this.lastTimestampMs));
      this.lastTimestampMs = now;

      if (this.locked) {
        return {
          progress: 1,
          locked: true,
          justLocked: false,
          lockResult: this.lockResult
        };
      }

      if (evalResult && evalResult.inBounds) {
        this.accumulatedMs += dtMs;
        this.outOfBoundsMs = 0;
        if (typeof evalResult.cents === "number") {
          this.inBoundsSamples.push(evalResult.cents);
        }
      } else {
        this.outOfBoundsMs += dtMs;
        // Forgive brief consonant / breath micro-dips according to skill tier
        if (this.outOfBoundsMs > (this.bounds.breathGraceMs || 40)) {
          this.accumulatedMs = Math.max(0, this.accumulatedMs - dtMs * 1.8);
          if (this.accumulatedMs === 0) this.inBoundsSamples = [];
        }
      }

      const holdMs = Math.max(100, this.bounds.holdMs || 350);
      const progress = Math.max(0, Math.min(1, this.accumulatedMs / holdMs));

      if (progress >= 1) {
        this.locked = true;
        const avgAbs = this.inBoundsSamples.length
          ? this.inBoundsSamples.reduce((s, c) => s + Math.abs(c), 0) / this.inBoundsSamples.length
          : 0;
        const avgSigned = this.inBoundsSamples.length
          ? this.inBoundsSamples.reduce((s, c) => s + c, 0) / this.inBoundsSamples.length
          : 0;
        const quality = avgAbs <= this.bounds.perfectCents ? "perfect" : "in_bounds";
        this.lockResult = {
          quality,
          meanAbsCents: +avgAbs.toFixed(1),
          meanSignedCents: +avgSigned.toFixed(1),
          holdMs
        };
        return {
          progress: 1,
          locked: true,
          justLocked: true,
          lockResult: this.lockResult
        };
      }

      return {
        progress: +progress.toFixed(3),
        locked: false,
        justLocked: false,
        lockResult: null
      };
    }
  }

  /**
   * Determines the highest skill tier that a singer's measured MAE + stability qualifies for.
   */
  function computeQualifiedTier(meanAbsCents, inBoundsPct = 80) {
    if (typeof meanAbsCents !== "number" || !isFinite(meanAbsCents)) return SKILL_TIERS.novice;
    // Walk from Pro down to Novice
    for (let i = TIER_ORDER.length - 1; i >= 0; i--) {
      const t = SKILL_TIERS[TIER_ORDER[i]];
      if (meanAbsCents <= t.inBoundsCents && inBoundsPct >= 75) {
        return t;
      }
    }
    return SKILL_TIERS.novice;
  }

  /**
   * Generates a complete Session Intonation Report with coaching feedback on how to sound better.
   *
   * @param {Array<Object>} samples - Array of `{ cents, absCents, inBounds, isPerfect, stabilityCents, vibratoRateHz, vibratoDepthCents }`
   * @param {Object} boundsConfig
   * @returns {Object}
   */
  function summarizeVocalSession(samples, boundsConfig) {
    const cfg = boundsConfig || SKILL_TIERS.beginner;
    const valid = Array.isArray(samples)
      ? samples.filter(s => s && typeof s.cents === "number" && isFinite(s.cents))
      : [];

    if (!valid.length) {
      return {
        sampleCount: 0,
        meanAbsCents: 0,
        signedBiasCents: 0,
        biasLabel: "No voiced notes captured",
        inBoundsPct: 0,
        perfectPct: 0,
        avgStabilityCents: 0,
        avgVibratoRateHz: 0,
        avgVibratoDepthCents: 0,
        overallScore: 0,
        grade: "D",
        qualifiedTier: SKILL_TIERS.novice,
        coachingTips: ["Turn on your microphone and sing a sustained vowel (\"Ah\" or \"Oo\") to receive precision coaching."]
      };
    }

    let absSum = 0;
    let signedSum = 0;
    let inBoundsCount = 0;
    let perfectCount = 0;
    let stabSum = 0;
    let stabCount = 0;
    let vibRateSum = 0;
    let vibDepthSum = 0;
    let vibCount = 0;
    const rmsList = [];
    const onsetErrors = [];

    for (let i = 0; i < valid.length; i++) {
      const s = valid[i];
      const absC = typeof s.absCents === "number" ? s.absCents : Math.abs(s.cents);
      absSum += absC;
      signedSum += s.cents;
      if (s.inBounds || absC <= cfg.inBoundsCents) inBoundsCount++;
      if (s.isPerfect || absC <= cfg.perfectCents) perfectCount++;
      if (typeof s.stabilityCents === "number" && s.stabilityCents > 0) {
        stabSum += s.stabilityCents;
        stabCount++;
      }
      if (s.vibratoRateHz > 0 && s.vibratoDepthCents > 0) {
        vibRateSum += s.vibratoRateHz;
        vibDepthSum += s.vibratoDepthCents;
        vibCount++;
      }
      if (typeof s.rms === "number" && s.rms > 0) {
        rmsList.push(s.rms);
      }
      if (s.isOnset) {
        onsetErrors.push(s.cents);
      }
    }

    // Breath Support Steadiness (coefficient of variation of RMS volume during sustained notes)
    let breathSupportScore = null;
    if (rmsList.length >= 4) {
      const rmsMean = rmsList.reduce((a, b) => a + b, 0) / rmsList.length;
      if (rmsMean > 1e-5) {
        const rmsVar = rmsList.reduce((acc, v) => acc + Math.pow(v - rmsMean, 2), 0) / rmsList.length;
        const cv = Math.sqrt(rmsVar) / rmsMean; // lower CV = steadier airflow
        breathSupportScore = Math.max(0, Math.min(100, Math.round((1 - Math.min(1, cv * 0.9)) * 100)));
      }
    }

    // Clean Attack / Anti-Scoop Score
    let attackScore = null;
    if (onsetErrors.length >= 2) {
      const avgOnsetAbs = onsetErrors.reduce((a, c) => a + Math.abs(c), 0) / onsetErrors.length;
      attackScore = Math.max(0, Math.min(100, Math.round((1 - Math.min(1, avgOnsetAbs / 80)) * 100)));
    }

    const n = valid.length;
    const meanAbsCents = +(absSum / n).toFixed(1);
    const signedBiasCents = +(signedSum / n).toFixed(1);
    const inBoundsPct = Math.round((inBoundsCount / n) * 100);
    const perfectPct = Math.round((perfectCount / n) * 100);
    const avgStabilityCents = stabCount ? +(stabSum / stabCount).toFixed(1) : 0;
    const avgVibratoRateHz = vibCount ? +(vibRateSum / vibCount).toFixed(1) : 0;
    const avgVibratoDepthCents = vibCount ? +(vibDepthSum / vibCount).toFixed(1) : 0;

    // Composite session score blending in-bounds %, bull's-eye %, and cent error ratio
    const errorScore = Math.max(0, Math.min(100, Math.round((1 - meanAbsCents / (cfg.closeCents * 1.35)) * 100)));
    const overallScore = Math.max(0, Math.min(100, Math.round(0.55 * inBoundsPct + 0.25 * perfectPct + 0.20 * errorScore)));

    let grade = "D";
    if (overallScore >= 94) grade = "S";
    else if (overallScore >= 84) grade = "A";
    else if (overallScore >= 72) grade = "B";
    else if (overallScore >= 56) grade = "C";

    let biasLabel = "Centered (neutral bias)";
    if (signedBiasCents <= -6) biasLabel = `Tends flat (${signedBiasCents}¢)`;
    else if (signedBiasCents >= 6) biasLabel = `Tends sharp (+${signedBiasCents}¢)`;

    const qualifiedTier = computeQualifiedTier(meanAbsCents, inBoundsPct);

    // Actionable vocal coaching tips to help the user sound noticeably better
    const coachingTips = [];
    if (signedBiasCents <= -6) {
      coachingTips.push(`You averaged ${Math.abs(signedBiasCents)}¢ flat — engage steady diaphragmatic breath support and think slightly "over" the top of each note.`);
    } else if (signedBiasCents >= 6) {
      coachingTips.push(`You averaged +${signedBiasCents}¢ sharp — relax jaw/neck tension and keep the larynx neutral rather than pushing air too hard.`);
    } else {
      coachingTips.push("Great pitch center balance — minimal sharp/flat bias!");
    }

    if (avgStabilityCents > cfg.maxJitterCents) {
      coachingTips.push(`Pitch steadiness averaged ±${avgStabilityCents}¢ — practice holding long "Oo" or "Ee" tones at comfortable volume to smooth out breath pressure.`);
    }
    if (breathSupportScore !== null && breathSupportScore < 70) {
      coachingTips.push(`Breath airflow fluctuated (${breathSupportScore}% steadiness) — keep lower ribs gently expanded through phrase endings so volume doesn't sag.`);
    }
    if (attackScore !== null && attackScore < 72) {
      coachingTips.push(`Note attacks scooped slightly (${attackScore}% clean attack) — hear the pitch mentally before exhaling so you land right on center.`);
    }
    if (avgVibratoRateHz > 0) {
      if (avgVibratoRateHz >= 4.5 && avgVibratoRateHz <= 7.0 && avgVibratoDepthCents <= 65) {
        coachingTips.push(`Healthy natural vibrato detected (${avgVibratoRateHz} Hz, ±${avgVibratoDepthCents}¢)!`);
      } else if (avgVibratoRateHz > 7.2) {
        coachingTips.push(`Fast vibrato/tremolo (${avgVibratoRateHz} Hz) — relax throat tension and let airflow stay smooth.`);
      } else if (avgVibratoDepthCents > 70) {
        coachingTips.push(`Wide vibrato swing (±${avgVibratoDepthCents}¢) — try starting sustained notes straight-tone before letting vibrato bloom.`);
      }
    }
    if (inBoundsPct >= 88 && cfg.id !== "pro") {
      const nextIdx = TIER_ORDER.indexOf(cfg.id) + 1;
      if (nextIdx > 0 && nextIdx < TIER_ORDER.length) {
        const nextTier = SKILL_TIERS[TIER_ORDER[nextIdx]];
        coachingTips.push(`Ready to level up! Try tightening your corridor to ${nextTier.badge}.`);
      }
    }

    return {
      sampleCount: n,
      meanAbsCents,
      signedBiasCents,
      biasLabel,
      inBoundsPct,
      perfectPct,
      avgStabilityCents,
      avgVibratoRateHz,
      avgVibratoDepthCents,
      breathSupportScore,
      attackScore,
      overallScore,
      grade,
      qualifiedTier,
      coachingTips
    };
  }

  return {
    SKILL_TIERS,
    TIER_ORDER,
    resolveBoundsConfig,
    evaluatePitchFrame,
    HoldLockTracker,
    computeQualifiedTier,
    summarizeVocalSession
  };
});
