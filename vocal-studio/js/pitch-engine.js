// ============================================================================
// VOCAL STUDIO — STUDIO-GRADE YIN (CMNDF) VOCAL PITCH & VIBRATO ENGINE
// Pure JavaScript DSP: < 1-2 cent accuracy, parabolic interpolation,
// octave-jump hysteresis, and vibrato-aware pitch center extraction.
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
    window.VocalStudioModules.PitchEngine = api;
  } else if (root) {
    root.VocalStudioModules = root.VocalStudioModules || {};
    root.VocalStudioModules.PitchEngine = api;
  }
})(typeof self !== "undefined" ? self : this, function (VocalTheory) {

  /**
   * Computes RMS amplitude and dBFS level of a PCM Float32Array frame.
   */
  function computeFrameRms(buffer) {
    if (!buffer || !buffer.length) return { rms: 0, peak: 0, db: -100 };
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < buffer.length; i++) {
      const s = buffer[i];
      const abs = s < 0 ? -s : s;
      if (abs > peak) peak = abs;
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / buffer.length);
    const db = rms > 1e-7 ? +(20 * Math.log10(rms)).toFixed(1) : -100;
    return { rms, peak, db };
  }

  /**
   * Core YIN Pitch Detector (de Cheveigné & Kawahara, 2002) with Parabolic Interpolation.
   *
   * @param {Float32Array|Array<number>} buffer - Time-domain PCM audio frame (recommended 2048–4096 samples)
   * @param {number} sampleRate - Sample rate in Hz (e.g. 44100 or 48000)
   * @param {Object} [options={}]
   * @returns {Object} `{ voiced, freq, clarity, rms, db, lag }`
   */
  function detectPitchYIN(buffer, sampleRate, options = {}) {
    const minFreq = options.minFreq || 55;      // ~A1 (full Deep Bass coverage)
    const maxFreq = options.maxFreq || 1250;    // ~D#6
    const yinThreshold = typeof options.yinThreshold === "number" ? options.yinThreshold : 0.20;
    const minClarity = typeof options.minClarity === "number" ? options.minClarity : 0.72;
    const rmsGate = typeof options.rmsGate === "number" ? options.rmsGate : 0.005;

    const { rms, peak, db } = computeFrameRms(buffer);
    if (!buffer || buffer.length < 256 || !sampleRate || rms < rmsGate) {
      return { voiced: false, freq: null, clarity: 0, rms, peak, db, lag: null };
    }

    const N = buffer.length;
    const halfN = Math.floor(N / 2);
    const minLag = Math.max(2, Math.floor(sampleRate / maxFreq));
    const maxLag = Math.min(halfN - 2, Math.ceil(sampleRate / minFreq));
    if (maxLag <= minLag + 2) {
      return { voiced: false, freq: null, clarity: 0, rms, peak, db, lag: null };
    }

    // Remove DC offset to prevent bias in difference function
    let mean = 0;
    for (let i = 0; i < N; i++) mean += buffer[i];
    mean /= N;

    const centered = new Float32Array(N);
    for (let i = 0; i < N; i++) centered[i] = buffer[i] - mean;

    // Window length fixed across all lags so difference values are directly comparable
    const windowSize = Math.min(halfN, N - maxLag - 2);
    const diff = new Float32Array(maxLag + 2);
    const cmndf = new Float32Array(maxLag + 2);
    cmndf[0] = 1;

    let runningSum = 0;
    for (let tau = 1; tau <= maxLag + 1; tau++) {
      let sum = 0;
      for (let j = 0; j < windowSize; j++) {
        const delta = centered[j] - centered[j + tau];
        sum += delta * delta;
      }
      diff[tau] = sum;
      runningSum += sum;
      cmndf[tau] = runningSum > 1e-12 ? (sum * tau) / runningSum : 1;
    }

    // Step 1: Absolute threshold search picking the FIRST local minimum below yinThreshold
    // (inherently rejects octave-down subharmonic traps!)
    let bestTau = -1;
    for (let tau = minLag; tau <= maxLag; tau++) {
      if (cmndf[tau] < yinThreshold) {
        while (tau + 1 <= maxLag && cmndf[tau + 1] < cmndf[tau]) {
          tau++;
        }
        bestTau = tau;
        break;
      }
    }

    // Step 2: Fallback to global minimum in vocal band if noisy but still periodic
    if (bestTau === -1) {
      let minVal = Infinity;
      for (let tau = minLag; tau <= maxLag; tau++) {
        if (cmndf[tau] < minVal) {
          minVal = cmndf[tau];
          bestTau = tau;
        }
      }
    }

    if (bestTau < minLag || bestTau > maxLag) {
      return { voiced: false, freq: null, clarity: 0, rms, peak, db, lag: null };
    }

    const cmndfVal = cmndf[bestTau];
    const clarity = Math.max(0, Math.min(1, 1 - cmndfVal));
    if (clarity < minClarity) {
      return { voiced: false, freq: null, clarity: +clarity.toFixed(3), rms, peak, db, lag: bestTau };
    }

    // Step 3: Parabolic interpolation around bestTau for sub-sample (<1 cent) accuracy
    let refinedTau = bestTau;
    if (bestTau > 1 && bestTau <= maxLag) {
      const s0 = cmndf[bestTau - 1];
      const s1 = cmndf[bestTau];
      const s2 = cmndf[bestTau + 1];
      const denom = 2 * (s0 - 2 * s1 + s2);
      if (Math.abs(denom) > 1e-12) {
        const shift = (s0 - s2) / denom;
        if (Math.abs(shift) <= 1.0) {
          refinedTau = bestTau + shift;
        }
      }
    }

    const freq = sampleRate / refinedTau;
    if (!isFinite(freq) || freq < minFreq * 0.9 || freq > maxFreq * 1.1) {
      return { voiced: false, freq: null, clarity: +clarity.toFixed(3), rms, peak, db, lag: refinedTau };
    }

    return {
      voiced: true,
      freq: +freq.toFixed(3),
      clarity: +clarity.toFixed(3),
      rms,
      peak,
      db,
      lag: +refinedTau.toFixed(4)
    };
  }

  /**
   * Stateful vocal pitch tracker that wraps `detectPitchYIN` with:
   * - 3-frame median spike suppression
   * - Octave-jump hysteresis (rejects brief ±12 semitone harmonic glitches)
   * - Rolling vibrato-aware pitch center (~240ms window)
   * - Vibrato rate (Hz), vibrato depth (±¢), and stability/jitter (±¢) telemetry
   */
  class VocalPitchTracker {
    constructor(options = {}) {
      this.a4Hz = options.a4Hz || 440;
      this.minFreq = options.minFreq || 65;
      this.maxFreq = options.maxFreq || 1250;
      this.rmsGate = typeof options.rmsGate === "number" ? options.rmsGate : 0.005;
      this.yinThreshold = typeof options.yinThreshold === "number" ? options.yinThreshold : 0.20;
      this.minClarity = typeof options.minClarity === "number" ? options.minClarity : 0.72;
      this.vibratoWindowMs = options.vibratoWindowMs || 260;

      this.reset();
    }

    reset() {
      this._recentRawMidis = [];
      this._history = []; // [{ timeMs, midiFloat, freq, clarity }]
      this._lastAcceptedMidi = null;
      this._pendingOctaveJump = null; // { midiFloat, count }
      this._voicedSinceMs = null;
    }

    setOptions(opts = {}) {
      if (typeof opts.a4Hz === "number" && isFinite(opts.a4Hz)) this.a4Hz = opts.a4Hz;
      if (typeof opts.rmsGate === "number" && isFinite(opts.rmsGate)) this.rmsGate = opts.rmsGate;
      if (typeof opts.minClarity === "number" && isFinite(opts.minClarity)) this.minClarity = opts.minClarity;
      if (typeof opts.yinThreshold === "number" && isFinite(opts.yinThreshold)) this.yinThreshold = opts.yinThreshold;
    }

    /**
     * Processes one audio frame (or pre-detected frequency for deterministic testing).
     */
    processFrame(buffer, sampleRate, timestampMs) {
      const now = typeof timestampMs === "number" && isFinite(timestampMs) ? timestampMs : Date.now();
      const raw = detectPitchYIN(buffer, sampleRate, {
        minFreq: this.minFreq,
        maxFreq: this.maxFreq,
        rmsGate: this.rmsGate,
        yinThreshold: this.yinThreshold,
        minClarity: this.minClarity
      });
      return this.processDetection(raw, now);
    }

    /**
     * Processes a `{ voiced, freq, clarity, rms, db }` frame through hysteresis & vibrato analysis.
     */
    processDetection(det, timestampMs) {
      const now = typeof timestampMs === "number" && isFinite(timestampMs) ? timestampMs : Date.now();

      if (!det || !det.voiced || !det.freq) {
        // Clear short-term state after >140ms of silence
        const lastFrame = this._history[this._history.length - 1];
        if (!lastFrame || (now - lastFrame.timeMs) > 140) {
          this._recentRawMidis = [];
          this._history = [];
          this._lastAcceptedMidi = null;
          this._pendingOctaveJump = null;
          this._voicedSinceMs = null;
        }
        return {
          voiced: false,
          timestampMs: now,
          rms: det ? det.rms : 0,
          db: det ? det.db : -100,
          clarity: det ? det.clarity : 0,
          rawFreq: null,
          rawMidi: null,
          centerFreq: null,
          centerMidi: null,
          noteInfo: null,
          centerNoteInfo: null,
          vibratoRateHz: 0,
          vibratoDepthCents: 0,
          hasVibrato: false,
          stabilityCents: 0,
          voicedDurationMs: 0
        };
      }

      let candidateMidi = VocalTheory.freqToMidi(det.freq, this.a4Hz);

      // Octave-jump hysteresis: reject sudden ±12 semitone jumps unless sustained >= 3 frames
      if (this._lastAcceptedMidi !== null) {
        const diffSemi = candidateMidi - this._lastAcceptedMidi;
        const absDiff = Math.abs(diffSemi);
        if (absDiff >= 10.5 && absDiff <= 13.5) {
          if (this._pendingOctaveJump && Math.abs(candidateMidi - this._pendingOctaveJump.midiFloat) <= 1.5) {
            this._pendingOctaveJump.count++;
            this._pendingOctaveJump.midiFloat = candidateMidi;
          } else {
            this._pendingOctaveJump = { midiFloat: candidateMidi, count: 1 };
          }
          if (this._pendingOctaveJump.count < 3) {
            // Fold back into current octave to suppress single-frame harmonic glitch
            candidateMidi -= Math.sign(diffSemi) * 12;
          } else {
            this._pendingOctaveJump = null;
          }
        } else {
          this._pendingOctaveJump = null;
        }
      }

      // 3-frame median spike filter
      this._recentRawMidis.push(candidateMidi);
      if (this._recentRawMidis.length > 3) this._recentRawMidis.shift();
      let filteredMidi = candidateMidi;
      if (this._recentRawMidis.length === 3) {
        const sorted = [...this._recentRawMidis].sort((a, b) => a - b);
        filteredMidi = sorted[1];
      }

      this._lastAcceptedMidi = filteredMidi;
      if (this._voicedSinceMs === null) this._voicedSinceMs = now;

      const rawFreq = VocalTheory.midiToFreq(filteredMidi, this.a4Hz);

      // Update rolling vibrato window (prune stale frames or large intentional note changes > 2.5 st)
      const prev = this._history[this._history.length - 1];
      if (prev && Math.abs(filteredMidi - prev.midiFloat) > 2.5) {
        this._history = [];
        this._voicedSinceMs = now;
      }
      this._history.push({ timeMs: now, midiFloat: filteredMidi, freq: rawFreq, clarity: det.clarity });
      const cutoff = now - Math.max(this.vibratoWindowMs, 420);
      while (this._history.length > 2 && this._history[0].timeMs < cutoff) {
        this._history.shift();
      }

      // Compute vibrato-aware pitch center over recent `vibratoWindowMs`
      const centerCutoff = now - this.vibratoWindowMs;
      const centerFrames = this._history.filter(f => f.timeMs >= centerCutoff);
      let midiSum = 0;
      for (let i = 0; i < centerFrames.length; i++) midiSum += centerFrames[i].midiFloat;
      const centerMidi = centerFrames.length ? (midiSum / centerFrames.length) : filteredMidi;
      const centerFreq = VocalTheory.midiToFreq(centerMidi, this.a4Hz);

      // Stability (std dev in cents) & Vibrato Rate / Depth analysis over full rolling history
      let stabilityCents = 0;
      let vibratoRateHz = 0;
      let vibratoDepthCents = 0;
      let hasVibrato = false;

      if (this._history.length >= 6) {
        let histMean = 0;
        for (let i = 0; i < this._history.length; i++) histMean += this._history[i].midiFloat;
        histMean /= this._history.length;

        const deviations = this._history.map(f => (f.midiFloat - histMean) * 100);
        let sqSum = 0;
        let minDev = Infinity;
        let maxDev = -Infinity;
        for (let i = 0; i < deviations.length; i++) {
          const d = deviations[i];
          sqSum += d * d;
          if (d < minDev) minDev = d;
          if (d > maxDev) maxDev = d;
        }
        const rmsDev = Math.sqrt(sqSum / deviations.length);
        stabilityCents = +rmsDev.toFixed(1);

        const spanSec = (this._history[this._history.length - 1].timeMs - this._history[0].timeMs) / 1000;
        if (spanSec >= 0.22 && (maxDev - minDev) >= 16) {
          // Count upward zero-crossings with a small deadband to avoid micro-jitter false counts
          let upwardCrossings = 0;
          let wasBelow = deviations[0] < -3;
          for (let i = 1; i < deviations.length; i++) {
            if (deviations[i] < -3) {
              wasBelow = true;
            } else if (wasBelow && deviations[i] > 3) {
              upwardCrossings++;
              wasBelow = false;
            }
          }
          const estRate = upwardCrossings / spanSec;
          if (estRate >= 3.2 && estRate <= 8.8 && upwardCrossings >= 1) {
            vibratoRateHz = +estRate.toFixed(1);
            vibratoDepthCents = +(rmsDev * Math.SQRT2).toFixed(1);
            hasVibrato = true;
          }
        }
      }

      return {
        voiced: true,
        timestampMs: now,
        rms: det.rms,
        db: det.db,
        clarity: det.clarity,
        rawFreq: +rawFreq.toFixed(3),
        rawMidi: +filteredMidi.toFixed(4),
        centerFreq: +centerFreq.toFixed(3),
        centerMidi: +centerMidi.toFixed(4),
        noteInfo: VocalTheory.freqToNoteInfo(rawFreq, this.a4Hz),
        centerNoteInfo: VocalTheory.freqToNoteInfo(centerFreq, this.a4Hz),
        vibratoRateHz,
        vibratoDepthCents,
        hasVibrato,
        stabilityCents,
        voicedDurationMs: Math.max(0, now - (this._voicedSinceMs || now))
      };
    }
  }

  /**
   * Converts continuous 60 FPS vocal pitch telemetry into clean, discrete sung notes.
   * - Filters out brief glides/scoops (`minNoteMs`)
   * - Absorbs normal vocal vibrato without splitting sustained notes (`hysteresisCents`)
   * - Detects repeated identical sung notes (e.g. "E4 E4" in Ode to Joy) via either
   *   a brief silence/consonant gap OR an RMS volume dip + re-attack envelope!
   */
  class VocalNoteSegmenter {
    constructor(options = {}) {
      this.minNoteMs = typeof options.minNoteMs === "number" ? options.minNoteMs : 110;
      this.hysteresisCents = typeof options.hysteresisCents === "number" ? options.hysteresisCents : 65;
      this.silenceGapMs = typeof options.silenceGapMs === "number" ? options.silenceGapMs : 50;
      this.reattackDipRatio = typeof options.reattackDipRatio === "number" ? options.reattackDipRatio : 0.55;
      this.reattackRiseRatio = typeof options.reattackRiseRatio === "number" ? options.reattackRiseRatio : 1.45;
      this.minReattackMs = typeof options.minReattackMs === "number" ? options.minReattackMs : 140;
      this.reset();
    }

    reset() {
      this._candidateMidi = null;
      this._candidateStartMs = null;
      this._candidateCentErrors = [];
      this._candidateRmsPeak = 0;

      this._activeMidi = null;
      this._activeStartMs = null;
      this._activeEmitted = false;
      this._activeRmsPeak = 0;
      this._activeRmsDip = Infinity;
      this._activeSawDip = false;
      this._silenceSinceMs = null;
    }

    /**
     * Feeds one `VocalPitchTracker` telemetry frame and returns a newly committed note event
     * `{ midi, pitch, timeMs, avgCents, avgAbsCents, stabilityCents }` when a sung note locks,
     * or `null` while sustaining / silent.
     */
    process(telemetry) {
      const now = (telemetry && typeof telemetry.timestampMs === "number") ? telemetry.timestampMs : Date.now();

      if (!telemetry || !telemetry.voiced || typeof telemetry.centerMidi !== "number") {
        if (this._silenceSinceMs === null) this._silenceSinceMs = now;
        if ((now - this._silenceSinceMs) >= this.silenceGapMs) {
          this._candidateMidi = null;
          this._candidateStartMs = null;
          this._candidateCentErrors = [];
          this._activeMidi = null;
          this._activeEmitted = false;
          this._activeSawDip = false;
          this._activeRmsPeak = 0;
          this._activeRmsDip = Infinity;
        }
        return null;
      }

      this._silenceSinceMs = null;
      const midiFloat = telemetry.centerMidi;
      const nearestMidi = Math.round(midiFloat);
      const rms = typeof telemetry.rms === "number" ? telemetry.rms : 0.05;

      // Case 1: Currently sustaining an already-emitted note
      if (this._activeMidi !== null && this._activeEmitted) {
        const centsFromActive = Math.abs((midiFloat - this._activeMidi) * 100);
        if (centsFromActive <= this.hysteresisCents) {
          // Track RMS envelope to catch repeated-note re-articulations ("la-la" on same pitch)
          if (rms > this._activeRmsPeak) this._activeRmsPeak = rms;
          if (rms < this._activeRmsPeak * this.reattackDipRatio) {
            this._activeSawDip = true;
            if (rms < this._activeRmsDip) this._activeRmsDip = rms;
          } else if (
            this._activeSawDip &&
            (now - this._activeStartMs) >= this.minReattackMs &&
            rms >= this._activeRmsDip * this.reattackRiseRatio
          ) {
            // Re-articulated same pitch! Emit a fresh note event
            this._activeStartMs = now;
            this._activeRmsPeak = rms;
            this._activeRmsDip = Infinity;
            this._activeSawDip = false;
            const cErr = +((midiFloat - this._activeMidi) * 100).toFixed(1);
            return {
              midi: this._activeMidi,
              pitch: VocalTheory.midiToPitch(this._activeMidi),
              timeMs: now,
              avgCents: cErr,
              avgAbsCents: Math.abs(cErr),
              stabilityCents: telemetry.stabilityCents || 0,
              rearticulated: true
            };
          }
          // Still sustaining same note; reset any tentative new-note candidate
          this._candidateMidi = null;
          this._candidateStartMs = null;
          this._candidateCentErrors = [];
          return null;
        }
      }

      // Case 2: Accumulate candidate pitch until sustained for `minNoteMs`
      if (this._candidateMidi === nearestMidi && this._candidateStartMs !== null) {
        const centErr = (midiFloat - nearestMidi) * 100;
        this._candidateCentErrors.push(centErr);
        if (rms > this._candidateRmsPeak) this._candidateRmsPeak = rms;

        if ((now - this._candidateStartMs) >= this.minNoteMs) {
          const avgCents = this._candidateCentErrors.length
            ? +(this._candidateCentErrors.reduce((s, c) => s + c, 0) / this._candidateCentErrors.length).toFixed(1)
            : 0;
          const avgAbsCents = this._candidateCentErrors.length
            ? +(this._candidateCentErrors.reduce((s, c) => s + Math.abs(c), 0) / this._candidateCentErrors.length).toFixed(1)
            : 0;

          const committedMidi = this._candidateMidi;
          const onsetTimeMs = this._candidateStartMs;

          this._activeMidi = committedMidi;
          this._activeStartMs = now;
          this._activeEmitted = true;
          this._activeRmsPeak = this._candidateRmsPeak || rms;
          this._activeRmsDip = Infinity;
          this._activeSawDip = false;

          this._candidateMidi = null;
          this._candidateStartMs = null;
          this._candidateCentErrors = [];
          this._candidateRmsPeak = 0;

          return {
            midi: committedMidi,
            pitch: VocalTheory.midiToPitch(committedMidi),
            timeMs: onsetTimeMs,
            avgCents,
            avgAbsCents,
            stabilityCents: telemetry.stabilityCents || 0,
            rearticulated: false
          };
        }
      } else {
        this._candidateMidi = nearestMidi;
        this._candidateStartMs = now;
        this._candidateCentErrors = [(midiFloat - nearestMidi) * 100];
        this._candidateRmsPeak = rms;
      }

      return null;
    }

    getPendingProgress(nowMs) {
      if (this._candidateMidi === null || this._candidateStartMs === null) return 0;
      const now = typeof nowMs === "number" ? nowMs : Date.now();
      return Math.max(0, Math.min(1, (now - this._candidateStartMs) / Math.max(40, this.minNoteMs)));
    }
  }

  return {
    computeFrameRms,
    detectPitchYIN,
    VocalPitchTracker,
    VocalNoteSegmenter
  };
});
