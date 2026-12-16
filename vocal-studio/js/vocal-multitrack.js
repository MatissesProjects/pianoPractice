// ============================================================================
// VOCAL STUDIO — MULTI-TRACK VOCAL SESSION MANAGER, AUTO-ALIGNMENT & RETIMING ENGINE
// 100% standalone, zero upward dependencies (UMD: Browser + Node.js)
// ============================================================================

(function (root, factory) {
  const expression = (typeof module === "object" && module.exports)
    ? require("./vocal-expression.js")
    : (root.VocalStudioModules && root.VocalStudioModules.VocalExpression);
  const audioMod = (typeof module === "object" && module.exports)
    ? require("./vocal-audio.js")
    : (root.VocalStudioModules && root.VocalStudioModules.VocalAudio);
  const api = factory(expression, audioMod);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (typeof window !== "undefined") {
    window.VocalStudioModules = window.VocalStudioModules || {};
    window.VocalStudioModules.VocalMultiTrack = api;
  } else if (root) {
    root.VocalStudioModules = root.VocalStudioModules || {};
    root.VocalStudioModules.VocalMultiTrack = api;
  }
})(typeof self !== "undefined" ? self : this, function (VocalExpression, VocalAudio) {

  const MAX_VOCAL_TRACKS = 8;
  const MIN_TEMPO_SCALE = 0.65;
  const MAX_TEMPO_SCALE = 1.50;
  const MAX_OFFSET_MS = 10000;

  const TRACK_ROLE_PRESETS = [
    { role: "lead", name: "Lead Vocal", color: "#38bdf8", defaultPan: 0, defaultVolume: 1.0, defaultPitchShift: 0 },
    { role: "harmony_l", name: "Harmony Left", color: "#a78bfa", defaultPan: -0.45, defaultVolume: 0.85, defaultPitchShift: 0 },
    { role: "harmony_r", name: "Harmony Right", color: "#34d399", defaultPan: 0.45, defaultVolume: 0.85, defaultPitchShift: 0 },
    { role: "bass_oct", name: "Deep Bass / Octave", color: "#fbbf24", defaultPan: 0, defaultVolume: 0.9, defaultPitchShift: 0 },
    { role: "adlib", name: "Ad-Lib / Backing", color: "#fb7185", defaultPan: 0.25, defaultVolume: 0.8, defaultPitchShift: 0 },
    { role: "double", name: "Vocal Double", color: "#22d3ee", defaultPan: -0.25, defaultVolume: 0.8, defaultPitchShift: 0 },
    { role: "layer_7", name: "Vocal Layer 7", color: "#c084fc", defaultPan: -0.6, defaultVolume: 0.78, defaultPitchShift: 0 },
    { role: "layer_8", name: "Vocal Layer 8", color: "#4ade80", defaultPan: 0.6, defaultVolume: 0.78, defaultPitchShift: 0 }
  ];

  function clamp(val, min, max) {
    const n = Number(val);
    if (!isFinite(n)) return min;
    return Math.max(min, Math.min(max, n));
  }

  /**
   * Computes a compact normalized peak envelope (0..1) from PCM channels for visual waveform strips.
   */
  function extractWaveformPeaks(channelsInput, barCount = 48) {
    const bars = Math.max(8, Math.min(128, Math.round(barCount || 48)));
    const channels = Array.isArray(channelsInput) ? channelsInput : (channelsInput ? [channelsInput] : []);
    const primary = channels[0];
    if (!primary || !primary.length) {
      return new Array(bars).fill(0);
    }

    const total = primary.length;
    const raw = new Array(bars).fill(0);
    let maxPeak = 0;

    for (let b = 0; b < bars; b++) {
      const start = Math.floor((b * total) / bars);
      const end = Math.min(total, Math.max(start + 1, Math.floor(((b + 1) * total) / bars)));
      const stride = Math.max(1, Math.floor((end - start) / 64));
      let peak = 0;
      for (let i = start; i < end; i += stride) {
        let s = Math.abs(primary[i] || 0);
        if (channels.length > 1 && channels[1]) {
          s = Math.max(s, Math.abs(channels[1][i] || 0));
        }
        if (s > peak) peak = s;
      }
      raw[b] = peak;
      if (peak > maxPeak) maxPeak = peak;
    }

    const norm = maxPeak > 0.005 ? maxPeak : 1;
    return raw.map(p => +(Math.min(1, p / norm)).toFixed(3));
  }

  function resampleMonoLinear(input, fromRate, toRate) {
    if (!input || !input.length || !fromRate || !toRate || fromRate === toRate) {
      return input;
    }
    const ratio = fromRate / toRate;
    const outLen = Math.max(1, Math.round(input.length / ratio));
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const srcPos = i * ratio;
      const idx0 = Math.floor(srcPos);
      const idx1 = Math.min(input.length - 1, idx0 + 1);
      const frac = srcPos - idx0;
      out[i] = input[idx0] * (1 - frac) + input[idx1] * frac;
    }
    return out;
  }

  function mixChannelsToMono(channelsInput) {
    if (!channelsInput) return new Float32Array(0);
    if (!Array.isArray(channelsInput)) return channelsInput;
    if (!channelsInput.length || !channelsInput[0]) return new Float32Array(0);
    if (channelsInput.length === 1) return channelsInput[0];
    const ch0 = channelsInput[0];
    const ch1 = channelsInput[1];
    const len = ch0.length;
    const mono = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      mono[i] = 0.5 * ((ch0[i] || 0) + (ch1[i] || 0));
    }
    return mono;
  }

  /**
   * Computes equal-power stereo gains `{ left, right }` for pan in `[-1, +1]`.
   */
  function computeStereoPanGains(pan = 0) {
    const p = clamp(pan, -1, 1);
    const angle = ((p + 1) * Math.PI) / 4; // 0 (hard left) .. pi/2 (hard right)
    return {
      left: Math.cos(angle),
      right: Math.sin(angle)
    };
  }

  // ==========================================================================
  // TIMING ANALYSIS, AUTOMATIC ALIGNMENT & PITCH-PRESERVING WSOLA RETIMING DSP
  // ==========================================================================

  /**
   * Sanitizes and sorts elastic warp anchor points `[{ targetSec, srcSec }]`,
   * guaranteeing strict monotonic progression within natural vocal stretch bounds.
   */
  function normalizeWarpPoints(points, srcDurationSec = 0) {
    if (!Array.isArray(points) || points.length < 2) return [];
    const cleaned = points
      .filter(p => p && isFinite(Number(p.targetSec)) && isFinite(Number(p.srcSec)))
      .map(p => ({
        targetSec: Math.max(0, Number(p.targetSec)),
        srcSec: Math.max(0, srcDurationSec > 0 ? Math.min(srcDurationSec, Number(p.srcSec)) : Number(p.srcSec))
      }))
      .sort((a, b) => a.targetSec - b.targetSec);

    if (cleaned.length < 2) return [];

    // Deduplicate near-identical target timestamps & enforce monotonic srcSec
    const mono = [cleaned[0]];
    for (let i = 1; i < cleaned.length; i++) {
      const prev = mono[mono.length - 1];
      const cur = cleaned[i];
      if (cur.targetSec - prev.targetSec < 0.02) {
        continue;
      }
      const safeSrc = Math.max(prev.srcSec + 0.005, cur.srcSec);
      mono.push({
        targetSec: +(cur.targetSec.toFixed(4)),
        srcSec: +(srcDurationSec > 0 ? Math.min(srcDurationSec, safeSrc) : safeSrc).toFixed(4)
      });
    }
    return mono.length >= 2 ? mono : [];
  }

  /**
   * Pure-JS Pitch-Preserving WSOLA Time-Stretcher & Elastic Multi-Anchor Time-Warper.
   * Changes timing/tempo (either uniform `tempoScale` or piecewise-linear `warpPoints`)
   * WITHOUT changing vocal pitch!
   *
   * Convention:
   * - `tempoScale = 1.10` => 10% faster playback (output is shorter: `dur / 1.10`).
   * - `tempoScale = 0.90` => 10% slower playback (output is longer: `dur / 0.90`).
   * - `warpPoints = [{ targetSec, srcSec }, ...]` => maps output time `targetSec` to original `srcSec`.
   */
  function warpPcmWSOLA(inputSamples, sampleRate = 44100, options = {}) {
    if (!inputSamples || !inputSamples.length) return new Float32Array(0);
    const N = inputSamples.length;
    const sr = Math.max(8000, Math.round(sampleRate || 44100));
    const srcDur = N / sr;

    const warpPoints = normalizeWarpPoints(options.warpPoints, srcDur);
    const tempoScale = clamp(options.tempoScale !== undefined ? options.tempoScale : 1.0, MIN_TEMPO_SCALE, MAX_TEMPO_SCALE);

    // Fast path: identity timing
    if (!warpPoints.length && Math.abs(tempoScale - 1.0) < 0.002) {
      return Float32Array.from(inputSamples);
    }

    let outLen = 0;
    if (warpPoints.length >= 2) {
      const lastTargetSec = warpPoints[warpPoints.length - 1].targetSec;
      outLen = Math.max(1, Math.round(lastTargetSec * sr));
    } else {
      outLen = Math.max(1, Math.round(N / tempoScale));
    }

    // Check if warpPoints are effectively identity (within 3ms everywhere)
    if (warpPoints.length >= 2 && Math.abs(outLen - N) <= Math.round(sr * 0.003)) {
      let maxDev = 0;
      for (let i = 0; i < warpPoints.length; i++) {
        maxDev = Math.max(maxDev, Math.abs(warpPoints[i].targetSec - warpPoints[i].srcSec));
      }
      if (maxDev < 0.003) {
        return Float32Array.from(inputSamples);
      }
    }

    // 40ms Hann window with 75% overlap (smooth, artifact-free speech/singing)
    let winSize = Math.max(512, Math.min(4096, Math.round(sr * 0.040)));
    if (winSize % 2 !== 0) winSize++;
    const halfWin = winSize >> 1;
    const hop = winSize >> 2;
    // Search window ~13ms so even Deep Bass down to 75Hz phase-locks cleanly
    const maxSearchLag = Math.min(halfWin >> 1, Math.round(sr / 75));

    const hann = new Float32Array(winSize);
    for (let i = 0; i < winSize; i++) {
      hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (winSize - 1));
    }

    const out = new Float32Array(outLen);
    const norm = new Float32Array(outLen);

    let wpCursor = 0;
    const mapOutSampleToSrcSample = (outSample) => {
      if (!warpPoints.length) {
        return outSample * tempoScale;
      }
      const t = outSample / sr;
      while (wpCursor < warpPoints.length - 2 && warpPoints[wpCursor + 1].targetSec < t) {
        wpCursor++;
      }
      const p0 = warpPoints[wpCursor];
      const p1 = warpPoints[wpCursor + 1];
      if (t <= p0.targetSec) return p0.srcSec * sr;
      if (t >= p1.targetSec) return p1.srcSec * sr;
      const frac = (t - p0.targetSec) / Math.max(1e-6, p1.targetSec - p0.targetSec);
      return (p0.srcSec + (p1.srcSec - p0.srcSec) * frac) * sr;
    };

    for (let outCenter = 0; outCenter < outLen; outCenter += hop) {
      const nomSrc = Math.round(mapOutSampleToSrcSample(outCenter));
      let bestLag = 0;

      if (outCenter >= hop) {
        let bestCorr = -Infinity;
        const overlapStart = Math.max(0, outCenter - halfWin);
        const compareLen = Math.min(hop, outLen - overlapStart);
        for (let lag = -maxSearchLag; lag <= maxSearchLag; lag += 4) {
          const candBase = nomSrc + lag - halfWin;
          let corr = 0;
          let energy = 1e-9;
          for (let j = 0; j < compareLen; j += 4) {
            const outIdx = overlapStart + j;
            const refVal = norm[outIdx] > 1e-4 ? (out[outIdx] / norm[outIdx]) : 0;
            const srcIdx = candBase + j;
            const candVal = (srcIdx >= 0 && srcIdx < N) ? inputSamples[srcIdx] : 0;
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

      const srcCenter = nomSrc + bestLag;
      const srcStart = srcCenter - halfWin;
      const writeStart = outCenter - halfWin;

      // Read grain at 1:1 sample rate so vocal pitch is preserved 100%
      for (let j = 0; j < winSize; j++) {
        const outIdx = writeStart + j;
        if (outIdx < 0 || outIdx >= outLen) continue;
        const srcIdx = srcStart + j;
        const sample = (srcIdx >= 0 && srcIdx < N) ? inputSamples[srcIdx] : 0;
        const w = hann[j];
        out[outIdx] += sample * w;
        norm[outIdx] += w;
      }
    }

    for (let i = 0; i < outLen; i++) {
      let v = norm[i] > 1e-4 ? out[i] / norm[i] : out[i];
      if (v > 0.98) v = 0.98;
      else if (v < -0.98) v = -0.98;
      out[i] = v;
    }

    return out;
  }

  /**
   * Convenience wrapper for uniform pitch-preserving time-stretching (`tempoScale`).
   */
  function timeStretchPcmWSOLA(inputSamples, tempoScale = 1.0, sampleRate = 44100) {
    return warpPcmWSOLA(inputSamples, sampleRate, { tempoScale });
  }

  /**
   * Extracts 10ms-resolution normalized RMS energy & positive attack/onset-flux envelopes.
   * Pitch-agnostic so harmonies/octaves align cleanly with Lead Vocals or Song Melody Grids!
   */
  function extractEnergyEnvelope(pcmInput, sampleRate = 44100, hopMs = 10) {
    const mono = mixChannelsToMono(pcmInput);
    const sr = Math.max(8000, Math.round(sampleRate || 44100));
    const hopSamples = Math.max(1, Math.round((sr * Math.max(4, hopMs)) / 1000));
    const winSamples = Math.max(hopSamples, Math.round(sr * 0.025));
    const halfWin = winSamples >> 1;
    const hopSec = hopSamples / sr;

    if (!mono || !mono.length) {
      return {
        rms: new Float32Array(0),
        onset: new Float32Array(0),
        hopSec,
        durationSec: 0,
        firstVoiceSec: 0,
        lastVoiceSec: 0,
        hasVoice: false
      };
    }

    const numFrames = Math.max(1, Math.ceil(mono.length / hopSamples));
    const rmsRaw = new Float32Array(numFrames);
    const compressed = new Float32Array(numFrames);
    const stride = winSamples > 512 ? 2 : 1;
    let maxComp = 0;
    let maxRawRms = 0;

    for (let f = 0; f < numFrames; f++) {
      const center = f * hopSamples;
      const start = Math.max(0, center - halfWin);
      const end = Math.min(mono.length, center + halfWin);
      let sumSq = 0;
      let count = 0;
      for (let i = start; i < end; i += stride) {
        const s = mono[i];
        sumSq += s * s;
        count++;
      }
      const r = count > 0 ? Math.sqrt(sumSq / count) : 0;
      rmsRaw[f] = r;
      if (r > maxRawRms) maxRawRms = r;
      const c = Math.log1p(r * 45);
      compressed[f] = c;
      if (c > maxComp) maxComp = c;
    }

    const rms = new Float32Array(numFrames);
    const onset = new Float32Array(numFrames);
    const hasVoice = maxRawRms >= 0.005;

    if (hasVoice && maxComp > 1e-6) {
      let maxOnset = 0;
      for (let f = 0; f < numFrames; f++) {
        rms[f] = compressed[f] / maxComp;
        const diff = f === 0 ? rms[0] : Math.max(0, rms[f] - rms[f - 1]);
        onset[f] = diff;
        if (diff > maxOnset) maxOnset = diff;
      }
      if (maxOnset > 1e-6) {
        for (let f = 0; f < numFrames; f++) {
          onset[f] /= maxOnset;
        }
      }
    }

    let firstVoiceFrame = -1;
    let lastVoiceFrame = -1;
    if (hasVoice) {
      const rawThresh = Math.max(0.006, maxRawRms * 0.08);
      for (let f = 0; f < numFrames; f++) {
        if (rms[f] >= 0.14 && rmsRaw[f] >= rawThresh) {
          if (firstVoiceFrame < 0) firstVoiceFrame = f;
          lastVoiceFrame = f;
        }
      }
    }

    return {
      rms,
      onset,
      hopSec,
      durationSec: mono.length / sr,
      firstVoiceSec: firstVoiceFrame >= 0 ? +(firstVoiceFrame * hopSec).toFixed(3) : 0,
      lastVoiceSec: lastVoiceFrame >= 0 ? +(lastVoiceFrame * hopSec).toFixed(3) : 0,
      hasVoice
    };
  }

  /**
   * Builds a synthetic vocal-activity & note-onset envelope from a parsed song's melody
   * so recordings can auto-align to the song grid OR the piano backing can auto-retime to a vocal take!
   */
  function buildSongActivityEnvelope(parsedSong, options = {}) {
    const hopMs = Math.max(4, options.hopMs || 10);
    const hopSec = hopMs / 1000;
    if (!parsedSong || !Array.isArray(parsedSong.notes) || !parsedSong.notes.length) {
      return {
        rms: new Float32Array(0),
        onset: new Float32Array(0),
        hopSec,
        durationSec: 0,
        firstVoiceSec: 0,
        lastVoiceSec: 0,
        hasVoice: false
      };
    }

    const bpm = Math.max(30, Number(options.bpm) || parsedSong.tempo || 96);
    const secPerBeat = 60 / bpm;
    const startBeat = typeof options.startBeat === "number" ? options.startBeat : 0;
    const endBeat = typeof options.endBeat === "number" && options.endBeat > startBeat
      ? options.endBeat
      : (parsedSong.totalBeats || 0);

    const activeNotes = parsedSong.notes.filter(n => {
      if (!n || n.isRest) return false;
      if (n.onsetBeat < startBeat - 0.01) return false;
      if (endBeat > startBeat && n.onsetBeat >= endBeat + 0.05) return false;
      return true;
    });

    if (!activeNotes.length) {
      return {
        rms: new Float32Array(0),
        onset: new Float32Array(0),
        hopSec,
        durationSec: 0,
        firstVoiceSec: 0,
        lastVoiceSec: 0,
        hasVoice: false
      };
    }

    let maxSec = Math.max(0, (endBeat - startBeat) * secPerBeat, Number(options.minDurationSec) || 0);
    activeNotes.forEach(n => {
      const tEnd = (n.onsetBeat - startBeat + Math.max(0.25, n.beats || 1)) * secPerBeat;
      if (tEnd > maxSec) maxSec = tEnd;
    });

    const numFrames = Math.max(1, Math.ceil(maxSec / hopSec));
    const rms = new Float32Array(numFrames);
    const onset = new Float32Array(numFrames);

    let firstVoiceSec = Infinity;
    let lastVoiceSec = 0;

    activeNotes.forEach(n => {
      const t0 = Math.max(0, (n.onsetBeat - startBeat) * secPerBeat);
      const dur = Math.max(0.08, (n.beats || 1) * secPerBeat * 0.90);
      const t1 = t0 + dur;
      if (t0 < firstVoiceSec) firstVoiceSec = t0;
      if (t1 > lastVoiceSec) lastVoiceSec = t1;

      const f0 = Math.max(0, Math.floor(t0 / hopSec));
      const f1 = Math.min(numFrames - 1, Math.ceil(t1 / hopSec));
      const attackFrames = Math.max(1, Math.round(0.03 / hopSec));
      const releaseFrames = Math.max(1, Math.round(0.05 / hopSec));

      for (let f = f0; f <= f1; f++) {
        let envVal = 0.82;
        if (f - f0 < attackFrames) {
          envVal = 0.35 + 0.65 * ((f - f0 + 1) / attackFrames);
        } else if (f1 - f < releaseFrames) {
          envVal = 0.82 * ((f1 - f + 1) / releaseFrames);
        }
        if (envVal > rms[f]) rms[f] = envVal;
      }

      if (f0 < numFrames) onset[f0] = Math.max(onset[f0], 1.0);
      if (f0 + 1 < numFrames) onset[f0 + 1] = Math.max(onset[f0 + 1], 0.65);
      if (f0 + 2 < numFrames) onset[f0 + 2] = Math.max(onset[f0 + 2], 0.25);
    });

    return {
      rms,
      onset,
      hopSec,
      durationSec: numFrames * hopSec,
      firstVoiceSec: isFinite(firstVoiceSec) ? +firstVoiceSec.toFixed(3) : 0,
      lastVoiceSec: +lastVoiceSec.toFixed(3),
      hasVoice: true
    };
  }

  function combineEnvelopeFeature(env) {
    const n = env && env.rms ? env.rms.length : 0;
    const feat = new Float32Array(n);
    let normSq = 0;
    for (let i = 0; i < n; i++) {
      const v = 0.62 * env.rms[i] + 0.38 * (env.onset ? env.onset[i] : 0);
      feat[i] = v;
      normSq += v * v;
    }
    return { feat, norm: Math.sqrt(normSq) };
  }

  function resampleEnvelopeByTempoScale(env, tempoScale) {
    if (!env || !env.rms || !env.rms.length || Math.abs(tempoScale - 1.0) < 1e-4) {
      return env;
    }
    const srcLen = env.rms.length;
    const outLen = Math.max(1, Math.round(srcLen / tempoScale));
    const rms = new Float32Array(outLen);
    const onset = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const srcPos = i * tempoScale;
      const idx0 = Math.floor(srcPos);
      const idx1 = Math.min(srcLen - 1, idx0 + 1);
      const frac = srcPos - idx0;
      rms[i] = env.rms[idx0] * (1 - frac) + env.rms[idx1] * frac;
      onset[i] = env.onset[idx0] * (1 - frac) + env.onset[idx1] * frac;
    }
    return {
      rms,
      onset,
      hopSec: env.hopSec,
      durationSec: outLen * env.hopSec,
      firstVoiceSec: +(env.firstVoiceSec / tempoScale).toFixed(3),
      lastVoiceSec: +(env.lastVoiceSec / tempoScale).toFixed(3),
      hasVoice: env.hasVoice
    };
  }

  /**
   * Finds the exact millisecond start offset (`offsetMs`) that maximizes envelope correlation
   * between `targetEnv` and `refEnv`.
   * Positive `offsetMs` = delay target later on timeline; negative = pull target earlier.
   */
  function estimateBestOffsetMs(refEnv, targetEnv, options = {}) {
    if (!refEnv || !targetEnv || !refEnv.hasVoice || !targetEnv.hasVoice) {
      return {
        ok: false,
        offsetMs: 0,
        correlation: 0,
        beforeCorrelation: 0,
        confidence: 0,
        firstVoiceDeltaMs: 0
      };
    }

    const hopSec = refEnv.hopSec || 0.01;
    const refC = combineEnvelopeFeature(refEnv);
    const tgtC = combineEnvelopeFeature(targetEnv);
    const denom = refC.norm * tgtC.norm;
    if (denom < 1e-6) {
      return { ok: false, offsetMs: 0, correlation: 0, beforeCorrelation: 0, confidence: 0, firstVoiceDeltaMs: 0 };
    }

    const rFeat = refC.feat;
    const tFeat = tgtC.feat;
    const nR = rFeat.length;
    const nT = tFeat.length;

    const defaultMaxMs = Math.min(6000, Math.max(2500, Math.round(Math.max(refEnv.durationSec, targetEnv.durationSec) * 450)));
    const maxShiftMs = Math.max(100, Math.min(MAX_OFFSET_MS, Number(options.maxShiftMs) || defaultMaxMs));
    const maxLag = Math.min(Math.max(nR, nT) - 1, Math.round((maxShiftMs / 1000) / hopSec));

    const scoreAtLag = (lag) => {
      // target[j] lands at ref[j + lag]
      const jStart = Math.max(0, -lag);
      const jEnd = Math.min(nT, nR - lag);
      if (jEnd - jStart < 4) return 0;
      let dot = 0;
      for (let j = jStart; j < jEnd; j++) {
        dot += rFeat[j + lag] * tFeat[j];
      }
      return dot / denom;
    };

    const beforeCorr = scoreAtLag(0);
    let bestLag = 0;
    let bestScore = beforeCorr;

    for (let lag = -maxLag; lag <= maxLag; lag++) {
      const s = scoreAtLag(lag);
      if (s > bestScore) {
        bestScore = s;
        bestLag = lag;
      }
    }

    // Parabolic sub-frame refinement around peak lag
    let refinedLag = bestLag;
    if (bestLag > -maxLag && bestLag < maxLag) {
      const sL = scoreAtLag(bestLag - 1);
      const sC = bestScore;
      const sR = scoreAtLag(bestLag + 1);
      const parDen = (sL - 2 * sC + sR);
      if (Math.abs(parDen) > 1e-7) {
        const delta = clamp(0.5 * (sL - sR) / parDen, -0.5, 0.5);
        refinedLag = bestLag + delta;
      }
    }

    const offsetMs = Math.round(clamp(refinedLag * hopSec * 1000, -MAX_OFFSET_MS, MAX_OFFSET_MS));
    const firstVoiceDeltaMs = Math.round((refEnv.firstVoiceSec - targetEnv.firstVoiceSec) * 1000);
    const confidence = clamp(Math.round(bestScore * 100), 0, 100);

    return {
      ok: true,
      offsetMs,
      correlation: +bestScore.toFixed(4),
      beforeCorrelation: +beforeCorr.toFixed(4),
      confidence,
      firstVoiceDeltaMs
    };
  }

  /**
   * Jointly estimates the best uniform pitch-preserving `tempoScale` AND `offsetMs`
   * to match `targetEnv` onto `refEnv` (works both for Vocal->Reference AND Backing->Vocal!).
   */
  function estimateTempoAndOffset(refEnv, targetEnv, options = {}) {
    if (!refEnv || !targetEnv || !refEnv.hasVoice || !targetEnv.hasVoice) {
      return {
        ok: false,
        tempoScale: 1.0,
        offsetMs: 0,
        correlation: 0,
        beforeCorrelation: 0,
        confidence: 0
      };
    }

    const minScale = clamp(options.minScale !== undefined ? options.minScale : 0.80, MIN_TEMPO_SCALE, 0.98);
    const maxScale = clamp(options.maxScale !== undefined ? options.maxScale : 1.25, 1.02, MAX_TEMPO_SCALE);
    const identityRes = estimateBestOffsetMs(refEnv, targetEnv, options);
    const beforeCorr = identityRes.beforeCorrelation;

    let best = {
      tempoScale: 1.0,
      offsetMs: identityRes.offsetMs,
      correlation: identityRes.correlation,
      penalized: identityRes.correlation
    };

    const evalScale = (scale) => {
      const stretched = resampleEnvelopeByTempoScale(targetEnv, scale);
      const res = estimateBestOffsetMs(refEnv, stretched, options);
      // Tiny tie-breaker favoring 1.0x when correlation is indistinguishable
      const penalized = res.correlation - 0.012 * Math.abs(scale - 1.0);
      if (penalized > best.penalized) {
        best = {
          tempoScale: +scale.toFixed(4),
          offsetMs: res.offsetMs,
          correlation: res.correlation,
          penalized
        };
      }
    };

    // Coarse sweep (step 0.02)
    for (let s = minScale; s <= maxScale + 1e-6; s += 0.02) {
      evalScale(s);
    }
    // Fine sweep around coarse winner (step 0.0025)
    const fineLow = Math.max(minScale, best.tempoScale - 0.025);
    const fineHigh = Math.min(maxScale, best.tempoScale + 0.025);
    for (let s = fineLow; s <= fineHigh + 1e-6; s += 0.0025) {
      evalScale(s);
    }

    const finalScale = Math.abs(best.tempoScale - 1.0) < 0.008 ? 1.0 : +best.tempoScale.toFixed(3);
    const finalRes = finalScale === 1.0
      ? identityRes
      : estimateBestOffsetMs(refEnv, resampleEnvelopeByTempoScale(targetEnv, finalScale), options);

    return {
      ok: true,
      tempoScale: finalScale,
      offsetMs: finalRes.offsetMs,
      correlation: +finalRes.correlation.toFixed(4),
      beforeCorrelation: +beforeCorr.toFixed(4),
      confidence: clamp(Math.round(finalRes.correlation * 100), 0, 100)
    };
  }

  /**
   * VocALign-style Elastic Phrase Alignment using Sakoe-Chiba Banded Dynamic Time Warping (DTW).
   * First removes bulk start offset (`offsetMs`), then computes smooth phrase-by-phrase
   * monotonic warp anchor points `[{ targetSec, srcSec }]` so local rushing/dragging locks into the pocket!
   */
  function computeElasticWarpMap(refEnv, targetEnv, options = {}) {
    if (!refEnv || !targetEnv || !refEnv.hasVoice || !targetEnv.hasVoice) {
      return {
        ok: false,
        offsetMs: 0,
        warpPoints: [],
        beforeCorrelation: 0,
        afterCorrelation: 0,
        confidence: 0,
        avgShiftMs: 0,
        maxShiftMs: 0
      };
    }

    // 1. Bulk start offset first so DTW operates centered around the aligned diagonal
    const bulk = estimateBestOffsetMs(refEnv, targetEnv, options);
    const baseOffsetMs = bulk.offsetMs;
    const baseOffsetSec = baseOffsetMs / 1000;

    // 2. Build 20ms-hop aligned feature sequences over target's track-local span [0 .. targetDur]
    const hopSec = 0.02;
    const srcDur = Math.max(0.1, targetEnv.durationSec);
    const N = Math.max(4, Math.round(srcDur / hopSec));

    const sampleEnvFeat = (env, tSec) => {
      if (!env || !env.rms || !env.rms.length || tSec < 0 || tSec > env.durationSec) return 0;
      const pos = tSec / (env.hopSec || 0.01);
      const i0 = Math.max(0, Math.min(env.rms.length - 1, Math.floor(pos)));
      const i1 = Math.min(env.rms.length - 1, i0 + 1);
      const f = pos - i0;
      const r = env.rms[i0] * (1 - f) + env.rms[i1] * f;
      const o = env.onset[i0] * (1 - f) + env.onset[i1] * f;
      return 0.62 * r + 0.38 * o;
    };

    const refSeq = new Float32Array(N);
    const tgtSeq = new Float32Array(N);
    let activeCount = 0;
    for (let i = 0; i < N; i++) {
      const localSec = i * hopSec;
      const timelineSec = localSec + baseOffsetSec;
      refSeq[i] = sampleEnvFeat(refEnv, timelineSec);
      tgtSeq[i] = sampleEnvFeat(targetEnv, localSec);
      if (refSeq[i] > 0.08 && tgtSeq[i] > 0.08) activeCount++;
    }

    if (N < 8 || activeCount < 3) {
      return {
        ok: true,
        offsetMs: baseOffsetMs,
        warpPoints: [],
        beforeCorrelation: bulk.beforeCorrelation,
        afterCorrelation: bulk.correlation,
        confidence: bulk.confidence,
        avgShiftMs: 0,
        maxShiftMs: 0
      };
    }

    // 3. Banded DTW: find monotonic mapping j(i) where refSeq[i] matches tgtSeq[j]
    const maxDriftSec = clamp(options.maxLocalDriftSec !== undefined ? options.maxLocalDriftSec : 0.85, 0.15, 2.0);
    const band = Math.max(4, Math.min(Math.floor(N * 0.4), Math.round(maxDriftSec / hopSec)));
    const width = 2 * band + 1;
    const INF = 1e12;
    const dp = new Float32Array(N * width);
    const ptr = new Uint8Array(N * width); // 1=diag, 2=up(i-1,j), 3=left(i,j-1)
    dp.fill(INF);

    const idxOf = (i, j) => {
      const off = j - i + band;
      if (off < 0 || off >= width) return -1;
      return i * width + off;
    };

    const stretchPenalty = 0.065;
    dp[idxOf(0, 0)] = Math.abs(refSeq[0] - tgtSeq[0]);

    for (let i = 0; i < N; i++) {
      const jMin = Math.max(0, i - band);
      const jMax = Math.min(N - 1, i + band);
      for (let j = jMin; j <= jMax; j++) {
        if (i === 0 && j === 0) continue;
        const curIdx = idxOf(i, j);
        // Local difference + tiny diagonal preference so silences don't wander
        const dist = Math.abs(refSeq[i] - tgtSeq[j]) + 0.0025 * (Math.abs(i - j) / band);

        let bestPrev = INF;
        let bestMove = 1;

        if (i > 0 && j > 0) {
          const pDiag = idxOf(i - 1, j - 1);
          if (pDiag >= 0 && dp[pDiag] < bestPrev) {
            bestPrev = dp[pDiag];
            bestMove = 1;
          }
        }
        if (i > 0) {
          const pUp = idxOf(i - 1, j);
          if (pUp >= 0 && dp[pUp] + stretchPenalty < bestPrev) {
            bestPrev = dp[pUp] + stretchPenalty;
            bestMove = 2;
          }
        }
        if (j > 0) {
          const pLeft = idxOf(i, j - 1);
          if (pLeft >= 0 && dp[pLeft] + stretchPenalty < bestPrev) {
            bestPrev = dp[pLeft] + stretchPenalty;
            bestMove = 3;
          }
        }

        dp[curIdx] = bestPrev + dist;
        ptr[curIdx] = bestMove;
      }
    }

    // 4. Backtrack optimal path (pick best end within end tolerance)
    let curI = N - 1;
    let curJ = N - 1;
    const sumJ = new Float32Array(N);
    const cntJ = new Uint16Array(N);
    let safety = N * 4;

    while ((curI > 0 || curJ > 0) && safety-- > 0) {
      sumJ[curI] += curJ;
      cntJ[curI] += 1;
      const k = idxOf(curI, curJ);
      const move = k >= 0 ? ptr[k] : 1;
      if (move === 1 && curI > 0 && curJ > 0) {
        curI--; curJ--;
      } else if (move === 2 && curI > 0) {
        curI--;
      } else if (move === 3 && curJ > 0) {
        curJ--;
      } else if (curI > 0 && curJ > 0) {
        curI--; curJ--;
      } else if (curI > 0) {
        curI--;
      } else {
        curJ--;
      }
    }
    sumJ[0] += 0;
    cntJ[0] += 1;

    const rawMap = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      rawMap[i] = cntJ[i] > 0 ? (sumJ[i] / cntJ[i]) : i;
    }

    // 5. Smooth warp curve (~180ms radius) so vocal syllables never jitter
    const smoothRadius = Math.max(2, Math.min(9, Math.round(0.16 / hopSec)));
    const smoothMap = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      let acc = 0;
      let c = 0;
      const a = Math.max(0, i - smoothRadius);
      const b = Math.min(N - 1, i + smoothRadius);
      for (let k = a; k <= b; k++) {
        acc += rawMap[k];
        c++;
      }
      smoothMap[i] = acc / Math.max(1, c);
    }

    // Enforce natural slope bounds [0.62 .. 1.55] and exact boundaries
    const clampedSrc = new Float32Array(N);
    clampedSrc[0] = 0;
    for (let i = 1; i < N; i++) {
      const desired = smoothMap[i] * hopSec;
      const minNext = clampedSrc[i - 1] + hopSec * 0.62;
      const maxNext = clampedSrc[i - 1] + hopSec * 1.55;
      clampedSrc[i] = clamp(desired, minNext, Math.min(srcDur, maxNext));
    }
    clampedSrc[N - 1] = srcDur;

    // 6. Measure post-warp envelope correlation & shift statistics
    let dotAfter = 0;
    let normRefSq = 0;
    let normWarpedSq = 0;
    let sumAbsShiftMs = 0;
    let maxShiftMs = 0;

    for (let i = 0; i < N; i++) {
      const r = refSeq[i];
      const wVal = sampleEnvFeat(targetEnv, clampedSrc[i]);
      dotAfter += r * wVal;
      normRefSq += r * r;
      normWarpedSq += wVal * wVal;

      const deltaMs = Math.abs((clampedSrc[i] - i * hopSec) * 1000);
      sumAbsShiftMs += deltaMs;
      if (deltaMs > maxShiftMs) maxShiftMs = deltaMs;
    }

    const afterCorr = (normRefSq > 1e-6 && normWarpedSq > 1e-6)
      ? dotAfter / Math.sqrt(normRefSq * normWarpedSq)
      : bulk.correlation;

    // 7. Sample compact, human-editable warp anchors (~every 0.45s, max 32 anchors)
    const desiredAnchors = Math.max(4, Math.min(32, Math.round(srcDur / 0.45) + 1));
    const warpPoints = [];
    for (let a = 0; a < desiredAnchors; a++) {
      const idx = Math.round((a * (N - 1)) / (desiredAnchors - 1));
      const targetSec = a === desiredAnchors - 1 ? srcDur : idx * hopSec;
      const srcSec = a === desiredAnchors - 1 ? srcDur : clampedSrc[idx];
      warpPoints.push({
        targetSec: +targetSec.toFixed(3),
        srcSec: +srcSec.toFixed(3)
      });
    }

    const normalizedPoints = normalizeWarpPoints(warpPoints, srcDur);

    return {
      ok: true,
      offsetMs: baseOffsetMs,
      warpPoints: normalizedPoints,
      beforeCorrelation: bulk.beforeCorrelation,
      afterCorrelation: +Math.max(afterCorr, bulk.correlation).toFixed(4),
      confidence: clamp(Math.round(Math.max(afterCorr, bulk.correlation) * 100), 0, 100),
      avgShiftMs: Math.round(sumAbsShiftMs / N),
      maxShiftMs: Math.round(maxShiftMs)
    };
  }

  /**
   * Computes optimal piano backing retiming (`offsetMs` + `tempoScale`) so the song's
   * accompaniment automatically locks to a human singer's natural vocal take!
   */
  function estimateBackingRetimeForTrack(track, parsedSong, options = {}) {
    if (!track || !Array.isArray(track.pcmChannels) || !track.pcmChannels.length || !parsedSong) {
      return { ok: false, offsetMs: 0, tempoScale: 1.0, confidence: 0, error: "Need a recorded vocal track and active song." };
    }
    const sr = track.sampleRate || 44100;
    const vocalEnv = extractEnergyEnvelope(track.pcmChannels, sr, 10);
    if (!vocalEnv.hasVoice) {
      return { ok: false, offsetMs: 0, tempoScale: 1.0, confidence: 0, error: "Vocal track is too quiet to detect phrasing." };
    }

    const songEnv = buildSongActivityEnvelope(parsedSong, {
      bpm: options.bpm || parsedSong.tempo || 96,
      startBeat: typeof options.startBeat === "number" ? options.startBeat : 0,
      endBeat: typeof options.endBeat === "number" ? options.endBeat : (parsedSong.totalBeats || 0),
      hopMs: 10
    });
    if (!songEnv.hasVoice) {
      return { ok: false, offsetMs: 0, tempoScale: 1.0, confidence: 0, error: "Active song has no melody notes to align." };
    }

    // Match Song (target) -> Vocal (reference)!
    const match = estimateTempoAndOffset(vocalEnv, songEnv, {
      minScale: options.minScale !== undefined ? options.minScale : 0.75,
      maxScale: options.maxScale !== undefined ? options.maxScale : 1.30,
      maxShiftMs: options.maxShiftMs || 5000
    });

    // Account for any existing track.offsetMs so backing locks to the track's timeline position
    const trackOffsetMs = Math.round(clamp(track.offsetMs || 0, -MAX_OFFSET_MS, MAX_OFFSET_MS));
    const finalOffsetMs = Math.round(clamp(match.offsetMs + trackOffsetMs, -MAX_OFFSET_MS, MAX_OFFSET_MS));

    return {
      ok: Boolean(match.ok),
      offsetMs: finalOffsetMs,
      tempoScale: match.tempoScale,
      correlation: match.correlation,
      beforeCorrelation: match.beforeCorrelation,
      confidence: match.confidence
    };
  }

  /**
   * Unified per-track DSP rendering pipeline shared by Live Playback, Mixdown & WAV Export:
   * 1. Resample to target sample rate
   * 2. Apply Elastic Warp (`warpPoints`) or uniform WSOLA Time-Stretch (`tempoScale`)
   * 3. Apply OLA Pitch Shift (`pitchShift`)
   * 4. Apply Start Offset (`offsetMs` — negative trims front w/ anti-click fade; positive returns `startOffsetSamples`)
   */
  function renderProcessedTrackPcm(trk, targetSampleRate = 44100, options = {}) {
    if (!trk || !Array.isArray(trk.pcmChannels) || !trk.pcmChannels.length || !trk.pcmChannels[0]) {
      return null;
    }
    const sr = trk.sampleRate || targetSampleRate;
    const outSr = Math.max(8000, Math.round(targetSampleRate || sr));

    let chL = resampleMonoLinear(trk.pcmChannels[0], sr, outSr);
    let chR = trk.pcmChannels.length > 1
      ? resampleMonoLinear(trk.pcmChannels[1], sr, outSr)
      : chL;
    const isMonoSource = (chR === chL);

    // Step 2: Pitch-preserving WSOLA warp / time-stretch
    const warpPoints = normalizeWarpPoints(trk.warpPoints, chL.length / outSr);
    const tempoScale = clamp(trk.tempoScale !== undefined ? trk.tempoScale : 1.0, MIN_TEMPO_SCALE, MAX_TEMPO_SCALE);
    const needsWarp = warpPoints.length >= 2 || Math.abs(tempoScale - 1.0) >= 0.002;
    if (needsWarp) {
      const warpCfg = warpPoints.length >= 2 ? { warpPoints } : { tempoScale };
      chL = warpPcmWSOLA(chL, outSr, warpCfg);
      chR = isMonoSource ? chL : warpPcmWSOLA(chR, outSr, warpCfg);
    }

    // Step 3: OLA pitch shift
    const shift = Math.round(clamp(trk.pitchShift || 0, -12, 12));
    if (shift !== 0 && VocalExpression && typeof VocalExpression.pitchShiftPcmOLA === "function") {
      chL = VocalExpression.pitchShiftPcmOLA(chL, shift, outSr);
      chR = isMonoSource ? chL : VocalExpression.pitchShiftPcmOLA(chR, shift, outSr);
    }

    // Step 4: Timeline offset handling
    const offsetMs = Math.round(clamp(trk.offsetMs || 0, -MAX_OFFSET_MS, MAX_OFFSET_MS));
    const offsetSamples = Math.round((offsetMs / 1000) * outSr);
    let startDelaySamples = 0;

    if (offsetSamples < 0) {
      const trim = Math.min(chL.length, Math.abs(offsetSamples));
      const rem = Math.max(0, chL.length - trim);
      const trimmedL = new Float32Array(rem);
      const trimmedR = isMonoSource ? trimmedL : new Float32Array(rem);
      const fadeLen = Math.min(rem, Math.round(outSr * 0.006));
      for (let i = 0; i < rem; i++) {
        const env = i < fadeLen ? (i / Math.max(1, fadeLen)) : 1;
        trimmedL[i] = chL[trim + i] * env;
        if (!isMonoSource) trimmedR[i] = chR[trim + i] * env;
      }
      chL = trimmedL;
      chR = trimmedR;
    } else if (offsetSamples > 0) {
      if (options.bakePositiveOffset) {
        const paddedLen = offsetSamples + chL.length;
        const padL = new Float32Array(paddedLen);
        padL.set(chL, offsetSamples);
        chL = padL;
        if (isMonoSource) {
          chR = chL;
        } else {
          const padR = new Float32Array(paddedLen);
          padR.set(chR, offsetSamples);
          chR = padR;
        }
      } else {
        startDelaySamples = offsetSamples;
      }
    }

    return {
      left: chL,
      right: chR,
      isStereo: !isMonoSource,
      sampleRate: outSr,
      startDelaySamples,
      startDelaySec: startDelaySamples / outSr,
      durationSec: (startDelaySamples + chL.length) / outSr,
      clippedDurationSec: chL.length / outSr
    };
  }

  // ==========================================================================
  // MULTI-TRACK SESSION MANAGER (TRACKS, TIMING, AUTO-ALIGN & BACKING RETIME)
  // ==========================================================================

  class MultiTrackSession {
    constructor(options = {}) {
      this.tracks = [];
      this._seq = 1;
      this.maxTracks = Math.max(1, Math.min(12, options.maxTracks || MAX_VOCAL_TRACKS));
      this.backingTiming = {
        offsetMs: 0,
        tempoScale: 1.0,
        mode: "song",
        summary: ""
      };
      if (options.initDefaultTracks !== false) {
        this.addTrack({ role: "lead", armed: true, isReference: true });
      }
    }

    _nextPresetForCount() {
      return TRACK_ROLE_PRESETS[this.tracks.length % TRACK_ROLE_PRESETS.length] || TRACK_ROLE_PRESETS[0];
    }

    addTrack(options = {}) {
      if (this.tracks.length >= this.maxTracks) {
        return { ok: false, error: `Maximum of ${this.maxTracks} vocal tracks reached.`, track: null };
      }

      const rolePreset = options.role
        ? (TRACK_ROLE_PRESETS.find(p => p.role === options.role) || this._nextPresetForCount())
        : this._nextPresetForCount();

      const id = options.id || `vtrk_${this._seq++}`;
      const existingNames = new Set(this.tracks.map(t => t.name));
      let baseName = (typeof options.name === "string" && options.name.trim()) ? options.name.trim() : rolePreset.name;
      if (existingNames.has(baseName)) {
        let n = 2;
        while (existingNames.has(`${baseName} ${n}`)) n++;
        baseName = `${baseName} ${n}`;
      }

      const shouldArm = options.armed !== undefined ? Boolean(options.armed) : true;
      if (shouldArm) {
        this.tracks.forEach(t => { t.armed = false; });
      }

      const hasExistingRef = this.tracks.some(t => t.isReference);
      const isReference = options.isReference !== undefined ? Boolean(options.isReference) : !hasExistingRef;
      if (isReference) {
        this.tracks.forEach(t => { t.isReference = false; });
      }

      const track = {
        id,
        name: baseName,
        role: rolePreset.role,
        color: options.color || rolePreset.color,
        armed: shouldArm,
        isReference,
        muted: false,
        solo: false,
        volume: clamp(options.volume !== undefined ? options.volume : rolePreset.defaultVolume, 0, 1.5),
        pan: clamp(options.pan !== undefined ? options.pan : rolePreset.defaultPan, -1, 1),
        pitchShift: Math.round(clamp(options.pitchShift !== undefined ? options.pitchShift : rolePreset.defaultPitchShift, -12, 12)),
        // Timing & Retime fields (Milestone 61)
        offsetMs: Math.round(clamp(options.offsetMs || 0, -MAX_OFFSET_MS, MAX_OFFSET_MS)),
        tempoScale: +clamp(options.tempoScale !== undefined ? options.tempoScale : 1.0, MIN_TEMPO_SCALE, MAX_TEMPO_SCALE).toFixed(3),
        warpPoints: Array.isArray(options.warpPoints) ? normalizeWarpPoints(options.warpPoints) : [],
        alignMode: "none",
        alignSummary: "",
        // Audio payload
        blob: null,
        mimeType: "audio/webm",
        pcmChannels: null,
        sampleRate: 44100,
        durationSec: 0,
        waveformPeaks: [],
        recordedAt: null,
        songId: null,
        songTitle: ""
      };

      this.tracks.push(track);
      return { ok: true, track };
    }

    getTrack(trackId) {
      return this.tracks.find(t => t.id === trackId) || null;
    }

    getArmedTrack() {
      const armed = this.tracks.find(t => t.armed);
      if (armed) return armed;
      if (this.tracks.length > 0) {
        this.tracks[0].armed = true;
        return this.tracks[0];
      }
      return null;
    }

    armTrack(trackId) {
      const target = this.getTrack(trackId);
      if (!target) return false;
      this.tracks.forEach(t => { t.armed = (t.id === trackId); });
      return true;
    }

    getReferenceTrack() {
      const explicit = this.tracks.find(t => t.isReference);
      if (explicit) return explicit;
      const firstRecorded = this.tracks.find(t => Boolean(t.pcmChannels && t.pcmChannels.length));
      if (firstRecorded) {
        firstRecorded.isReference = true;
        return firstRecorded;
      }
      if (this.tracks.length > 0) {
        this.tracks[0].isReference = true;
        return this.tracks[0];
      }
      return null;
    }

    setReferenceTrack(trackId) {
      const target = this.getTrack(trackId);
      if (!target) return false;
      this.tracks.forEach(t => { t.isReference = (t.id === trackId); });
      return true;
    }

    renameTrack(trackId, newName) {
      const target = this.getTrack(trackId);
      const clean = String(newName || "").trim();
      if (!target || !clean) return false;
      target.name = clean.slice(0, 36);
      return true;
    }

    updateTrackMix(trackId, patch = {}) {
      const target = this.getTrack(trackId);
      if (!target) return null;
      if (patch.volume !== undefined) target.volume = clamp(patch.volume, 0, 1.5);
      if (patch.pan !== undefined) target.pan = clamp(patch.pan, -1, 1);
      if (patch.pitchShift !== undefined) target.pitchShift = Math.round(clamp(patch.pitchShift, -12, 12));
      if (patch.muted !== undefined) target.muted = Boolean(patch.muted);
      if (patch.solo !== undefined) target.solo = Boolean(patch.solo);
      return target;
    }

    updateTrackTiming(trackId, patch = {}) {
      const target = this.getTrack(trackId);
      if (!target) return null;
      if (patch.offsetMs !== undefined) {
        target.offsetMs = Math.round(clamp(patch.offsetMs, -MAX_OFFSET_MS, MAX_OFFSET_MS));
      }
      if (patch.tempoScale !== undefined) {
        target.tempoScale = +clamp(patch.tempoScale, MIN_TEMPO_SCALE, MAX_TEMPO_SCALE).toFixed(3);
      }
      if (patch.warpPoints !== undefined) {
        target.warpPoints = normalizeWarpPoints(patch.warpPoints, target.durationSec || 0);
      }
      if (patch.alignMode !== undefined) {
        target.alignMode = String(patch.alignMode || "manual");
      } else if (patch.offsetMs !== undefined || patch.tempoScale !== undefined || patch.warpPoints !== undefined) {
        if (target.alignMode === "none") target.alignMode = "manual";
      }
      if (patch.alignSummary !== undefined) {
        target.alignSummary = String(patch.alignSummary || "");
      } else if (target.alignMode === "manual") {
        const parts = [];
        if (target.offsetMs !== 0) parts.push(`${target.offsetMs > 0 ? "+" : ""}${target.offsetMs}ms`);
        if (Math.abs(target.tempoScale - 1.0) >= 0.005) parts.push(`${target.tempoScale.toFixed(2)}x`);
        if (target.warpPoints.length >= 2) parts.push(`${target.warpPoints.length} warp anchors`);
        target.alignSummary = parts.length ? `Manual (${parts.join(", ")})` : "";
        if (!parts.length) target.alignMode = "none";
      }
      return target;
    }

    nudgeTrackOffset(trackId, deltaMs = 0) {
      const target = this.getTrack(trackId);
      if (!target) return null;
      return this.updateTrackTiming(trackId, {
        offsetMs: (target.offsetMs || 0) + Math.round(Number(deltaMs) || 0),
        alignMode: target.warpPoints && target.warpPoints.length >= 2 ? target.alignMode : "manual"
      });
    }

    addWarpPoint(trackId, targetSec, srcSec) {
      const target = this.getTrack(trackId);
      if (!target) return null;
      const dur = target.durationSec || Math.max(Number(targetSec) || 1, Number(srcSec) || 1);
      const base = target.warpPoints && target.warpPoints.length >= 2
        ? [...target.warpPoints]
        : [{ targetSec: 0, srcSec: 0 }, { targetSec: +dur.toFixed(3), srcSec: +dur.toFixed(3) }];
      base.push({ targetSec: Number(targetSec), srcSec: Number(srcSec) });
      return this.updateTrackTiming(trackId, {
        warpPoints: base,
        tempoScale: 1.0,
        alignMode: "manual"
      });
    }

    removeWarpPoint(trackId, index) {
      const target = this.getTrack(trackId);
      if (!target || !Array.isArray(target.warpPoints)) return null;
      const next = target.warpPoints.filter((_, i) => i !== index);
      return this.updateTrackTiming(trackId, {
        warpPoints: next.length >= 2 ? next : [],
        alignMode: next.length >= 2 ? "manual" : (target.offsetMs !== 0 ? "manual" : "none")
      });
    }

    resetTrackTiming(trackId) {
      const target = this.getTrack(trackId);
      if (!target) return null;
      target.offsetMs = 0;
      target.tempoScale = 1.0;
      target.warpPoints = [];
      target.alignMode = "none";
      target.alignSummary = "";
      return target;
    }

    updateBackingTiming(patch = {}) {
      if (patch.offsetMs !== undefined) {
        this.backingTiming.offsetMs = Math.round(clamp(patch.offsetMs, -MAX_OFFSET_MS, MAX_OFFSET_MS));
      }
      if (patch.tempoScale !== undefined) {
        this.backingTiming.tempoScale = +clamp(patch.tempoScale, MIN_TEMPO_SCALE, MAX_TEMPO_SCALE).toFixed(3);
      }
      if (patch.mode !== undefined) {
        this.backingTiming.mode = String(patch.mode || "manual");
      }
      if (patch.summary !== undefined) {
        this.backingTiming.summary = String(patch.summary || "");
      }
      return { ...this.backingTiming };
    }

    resetBackingTiming() {
      this.backingTiming = { offsetMs: 0, tempoScale: 1.0, mode: "song", summary: "" };
      return { ...this.backingTiming };
    }

    /**
     * Automatically matches a vocal track's timing to either:
     * - Another vocal track (the Reference Guide Track, e.g., Lead Vocal), OR
     * - The Song's Piano / Melody Grid (`syncTarget: "song"`).
     * Modes: `"offset"` (shift only), `"tempo"` (shift + uniform WSOLA speed), `"elastic"` (VocALign DTW).
     */
    autoAlignTrackToReference(trackId, options = {}) {
      const target = this.getTrack(trackId);
      if (!target || !Array.isArray(target.pcmChannels) || !target.pcmChannels.length) {
        return { ok: false, error: "Record audio on this track first before auto-aligning." };
      }

      const mode = ["offset", "tempo", "elastic"].includes(options.mode) ? options.mode : "elastic";
      const syncTarget = options.syncTarget === "song" ? "song" : "reference";
      const tgtEnv = extractEnergyEnvelope(target.pcmChannels, target.sampleRate || 44100, 10);
      if (!tgtEnv.hasVoice) {
        return { ok: false, error: `"${target.name}" is too quiet to detect vocal phrasing.` };
      }

      let refEnv = null;
      let refLabel = "";
      let refExtraOffsetMs = 0;

      if (syncTarget === "song" && options.parsedSong) {
        const effBpm = Math.max(30, (Number(options.bpm) || options.parsedSong.tempo || 96) * (this.backingTiming.tempoScale || 1.0));
        refEnv = buildSongActivityEnvelope(options.parsedSong, {
          bpm: effBpm,
          startBeat: typeof options.startBeat === "number" ? options.startBeat : 0,
          endBeat: typeof options.endBeat === "number" ? options.endBeat : (options.parsedSong.totalBeats || 0),
          hopMs: 10
        });
        refExtraOffsetMs = this.backingTiming.offsetMs || 0;
        refLabel = "Song Piano Grid";
      } else {
        const refTrack = options.referenceTrackId
          ? this.getTrack(options.referenceTrackId)
          : this.getReferenceTrack();
        if (!refTrack || refTrack.id === target.id || !Array.isArray(refTrack.pcmChannels) || !refTrack.pcmChannels.length) {
          return { ok: false, error: "Need a different recorded Reference Guide track (or switch Sync Target to Song Piano Grid)." };
        }
        // Render reference track with its own timing so target locks to what you actually hear!
        const renderedRef = renderProcessedTrackPcm(refTrack, refTrack.sampleRate || 44100, { bakePositiveOffset: true });
        refEnv = extractEnergyEnvelope(renderedRef ? [renderedRef.left] : refTrack.pcmChannels, refTrack.sampleRate || 44100, 10);
        refLabel = refTrack.name;
      }

      if (!refEnv || !refEnv.hasVoice) {
        return { ok: false, error: `Reference "${refLabel}" has no detectable notes or vocals.` };
      }

      if (mode === "offset") {
        const res = estimateBestOffsetMs(refEnv, tgtEnv, options);
        const totalOffsetMs = Math.round(clamp(res.offsetMs + refExtraOffsetMs, -MAX_OFFSET_MS, MAX_OFFSET_MS));
        const sign = totalOffsetMs >= 0 ? "+" : "";
        this.updateTrackTiming(target.id, {
          offsetMs: totalOffsetMs,
          tempoScale: 1.0,
          warpPoints: [],
          alignMode: "offset",
          alignSummary: `Auto-Shift ${sign}${totalOffsetMs}ms → ${refLabel} (${res.confidence}% lock)`
        });
        return { ok: true, mode, trackId: target.id, offsetMs: totalOffsetMs, tempoScale: 1.0, warpPoints: [], confidence: res.confidence, refLabel };
      }

      if (mode === "tempo") {
        const res = estimateTempoAndOffset(refEnv, tgtEnv, options);
        const totalOffsetMs = Math.round(clamp(res.offsetMs + refExtraOffsetMs, -MAX_OFFSET_MS, MAX_OFFSET_MS));
        const sign = totalOffsetMs >= 0 ? "+" : "";
        this.updateTrackTiming(target.id, {
          offsetMs: totalOffsetMs,
          tempoScale: res.tempoScale,
          warpPoints: [],
          alignMode: "tempo",
          alignSummary: `Auto-Tempo ${res.tempoScale.toFixed(2)}x, ${sign}${totalOffsetMs}ms → ${refLabel} (${res.confidence}% lock)`
        });
        return { ok: true, mode, trackId: target.id, offsetMs: totalOffsetMs, tempoScale: res.tempoScale, warpPoints: [], confidence: res.confidence, refLabel };
      }

      // Default: Elastic VocALign-style DTW alignment
      const res = computeElasticWarpMap(refEnv, tgtEnv, options);
      const totalOffsetMs = Math.round(clamp(res.offsetMs + refExtraOffsetMs, -MAX_OFFSET_MS, MAX_OFFSET_MS));
      const sign = totalOffsetMs >= 0 ? "+" : "";
      this.updateTrackTiming(target.id, {
        offsetMs: totalOffsetMs,
        tempoScale: 1.0,
        warpPoints: res.warpPoints,
        alignMode: "elastic",
        alignSummary: `Auto-Elastic ${sign}${totalOffsetMs}ms (avg Δ${res.avgShiftMs}ms) → ${refLabel} (${res.confidence}% lock)`
      });
      return {
        ok: true,
        mode,
        trackId: target.id,
        offsetMs: totalOffsetMs,
        tempoScale: 1.0,
        warpPoints: res.warpPoints,
        avgShiftMs: res.avgShiftMs,
        maxShiftMs: res.maxShiftMs,
        confidence: res.confidence,
        refLabel
      };
    }

    /**
     * Auto-aligns ALL recorded non-reference tracks (or all recorded tracks if syncing to Song Grid).
     */
    autoAlignAllTracks(options = {}) {
      const syncTarget = options.syncTarget === "song" ? "song" : "reference";
      const refTrack = syncTarget === "reference"
        ? (options.referenceTrackId ? this.getTrack(options.referenceTrackId) : this.getReferenceTrack())
        : null;

      const results = [];
      this.tracks.forEach(trk => {
        if (!Array.isArray(trk.pcmChannels) || !trk.pcmChannels.length) return;
        if (syncTarget === "reference" && refTrack && trk.id === refTrack.id) return;
        const r = this.autoAlignTrackToReference(trk.id, {
          ...options,
          syncTarget,
          referenceTrackId: refTrack ? refTrack.id : undefined
        });
        results.push({ trackId: trk.id, trackName: trk.name, ...r });
      });

      const alignedCount = results.filter(r => r.ok).length;
      return {
        ok: alignedCount > 0,
        alignedCount,
        results,
        error: alignedCount > 0 ? "" : "Need at least 2 recorded vocal tracks (or select Song Piano Grid with 1+ track)."
      };
    }

    /**
     * Automatically retimes the Piano Accompaniment backing (`offsetMs` + `tempoScale`)
     * to lock onto the specified vocal track (defaults to Reference Guide track).
     */
    autoMatchBackingToTrack(trackId, parsedSong, options = {}) {
      const target = trackId ? this.getTrack(trackId) : this.getReferenceTrack();
      if (!target || !Array.isArray(target.pcmChannels) || !target.pcmChannels.length) {
        return { ok: false, error: "Record a vocal track first so the piano music can match your singing!" };
      }
      const res = estimateBackingRetimeForTrack(target, parsedSong, options);
      if (!res.ok) return res;
      const sign = res.offsetMs >= 0 ? "+" : "";
      this.updateBackingTiming({
        offsetMs: res.offsetMs,
        tempoScale: res.tempoScale,
        mode: "auto",
        summary: `Matched to ${target.name} (${res.tempoScale.toFixed(2)}x, ${sign}${res.offsetMs}ms, ${res.confidence}% lock)`
      });
      return {
        ok: true,
        trackId: target.id,
        trackName: target.name,
        ...this.backingTiming,
        confidence: res.confidence
      };
    }

    /**
     * Computes shared timeline metrics so the UI renders every track clip & piano backing
     * on the same proportional millisecond ruler!
     */
    computeTimelineMetrics(parsedSong = null, bpm = 96) {
      let maxEndSec = 4.0;
      const backingScale = this.backingTiming.tempoScale || 1.0;
      const backingOffsetSec = (this.backingTiming.offsetMs || 0) / 1000;
      let backingDurSec = 0;

      if (parsedSong && parsedSong.totalBeats > 0) {
        const effBpm = Math.max(30, (bpm || parsedSong.tempo || 96) * backingScale);
        backingDurSec = (parsedSong.totalBeats * 60) / effBpm;
        maxEndSec = Math.max(maxEndSec, Math.max(0, backingOffsetSec + backingDurSec));
      }

      const clips = this.tracks.map(trk => {
        const rawDur = trk.durationSec || 0;
        const offsetSec = (trk.offsetMs || 0) / 1000;
        let effectiveDur = rawDur;
        if (trk.warpPoints && trk.warpPoints.length >= 2) {
          effectiveDur = trk.warpPoints[trk.warpPoints.length - 1].targetSec;
        } else if (rawDur > 0) {
          effectiveDur = rawDur / (trk.tempoScale || 1.0);
        }
        const visibleStartSec = Math.max(0, offsetSec);
        const visibleDurSec = offsetSec < 0 ? Math.max(0, effectiveDur + offsetSec) : effectiveDur;
        const endSec = visibleStartSec + visibleDurSec;
        if (endSec > maxEndSec) maxEndSec = endSec;
        return {
          trackId: trk.id,
          rawDurSec: rawDur,
          effectiveDurSec: effectiveDur,
          offsetSec,
          visibleStartSec,
          visibleDurSec,
          endSec
        };
      });

      const timelineDurationSec = Math.max(4.0, +(maxEndSec * 1.04).toFixed(2));
      return {
        timelineDurationSec,
        backing: {
          startSec: Math.max(0, backingOffsetSec),
          offsetSec: backingOffsetSec,
          durationSec: backingOffsetSec < 0 ? Math.max(0, backingDurSec + backingOffsetSec) : backingDurSec,
          leftPct: +clamp((Math.max(0, backingOffsetSec) / timelineDurationSec) * 100, 0, 98).toFixed(2),
          widthPct: +clamp(((backingOffsetSec < 0 ? Math.max(0, backingDurSec + backingOffsetSec) : backingDurSec) / timelineDurationSec) * 100, 0, 100).toFixed(2)
        },
        clips: clips.map(c => ({
          ...c,
          leftPct: +clamp((c.visibleStartSec / timelineDurationSec) * 100, 0, 98).toFixed(2),
          widthPct: +clamp((c.visibleDurSec / timelineDurationSec) * 100, c.rawDurSec > 0 ? 3 : 0, 100).toFixed(2)
        }))
      };
    }

    setTrackRecording(trackId, payload = {}) {
      const target = this.getTrack(trackId);
      if (!target) return null;
      target.blob = payload.blob || null;
      target.mimeType = payload.mimeType || (payload.blob && payload.blob.type) || "audio/webm";
      target.pcmChannels = Array.isArray(payload.pcmChannels) && payload.pcmChannels.length
        ? payload.pcmChannels
        : null;
      target.sampleRate = payload.sampleRate || 44100;
      target.durationSec = typeof payload.durationSec === "number" && isFinite(payload.durationSec)
        ? payload.durationSec
        : (target.pcmChannels && target.pcmChannels[0] ? target.pcmChannels[0].length / target.sampleRate : 0);
      target.waveformPeaks = target.pcmChannels
        ? extractWaveformPeaks(target.pcmChannels, 48)
        : (target.blob ? new Array(48).fill(0.35) : []);
      target.recordedAt = new Date().toISOString();
      if (payload.songId !== undefined) target.songId = payload.songId;
      if (payload.songTitle !== undefined) target.songTitle = payload.songTitle;
      // Reset stale warp anchors when a brand-new recording overwrites the slot
      if (!payload.preserveTiming) {
        target.offsetMs = 0;
        target.tempoScale = 1.0;
        target.warpPoints = [];
        target.alignMode = "none";
        target.alignSummary = "";
      }
      return target;
    }

    clearTrackAudio(trackId) {
      const target = this.getTrack(trackId);
      if (!target) return false;
      target.blob = null;
      target.pcmChannels = null;
      target.durationSec = 0;
      target.waveformPeaks = [];
      target.recordedAt = null;
      target.offsetMs = 0;
      target.tempoScale = 1.0;
      target.warpPoints = [];
      target.alignMode = "none";
      target.alignSummary = "";
      return true;
    }

    removeTrack(trackId) {
      const idx = this.tracks.findIndex(t => t.id === trackId);
      if (idx < 0) return false;
      const wasArmed = this.tracks[idx].armed;
      const wasRef = this.tracks[idx].isReference;
      this.tracks.splice(idx, 1);
      if (wasArmed && this.tracks.length > 0) {
        const nextIdx = Math.min(idx, this.tracks.length - 1);
        this.tracks[nextIdx].armed = true;
      }
      if (wasRef && this.tracks.length > 0) {
        this.tracks[0].isReference = true;
      }
      return true;
    }

    hasAnyRecordedTrack() {
      return this.tracks.some(t => Boolean(t.blob || (t.pcmChannels && t.pcmChannels.length)));
    }

    /**
     * Resolves which tracks should be heard (respecting Solo & Mute, and optionally excluding
     * the currently armed track during overdubbing so its old take isn't replayed while replacing it).
     */
    getAudibleTracks(options = {}) {
      const excludeArmed = Boolean(options.excludeArmedForOverdub);
      const candidates = this.tracks.filter(t => {
        if (!t.blob && !(t.pcmChannels && t.pcmChannels.length)) return false;
        if (excludeArmed && t.armed) return false;
        return true;
      });
      const anySolo = candidates.some(t => t.solo && !t.muted);
      return candidates.filter(t => {
        if (t.muted) return false;
        if (anySolo) return Boolean(t.solo);
        return true;
      });
    }

    getSummary() {
      const recordedCount = this.tracks.filter(t => Boolean(t.blob || (t.pcmChannels && t.pcmChannels.length))).length;
      const armed = this.getArmedTrack();
      const ref = this.getReferenceTrack();
      return {
        totalTracks: this.tracks.length,
        recordedTracks: recordedCount,
        armedTrackId: armed ? armed.id : null,
        armedTrackName: armed ? armed.name : "",
        referenceTrackId: ref ? ref.id : null,
        referenceTrackName: ref ? ref.name : "",
        backingTiming: { ...this.backingTiming }
      };
    }
  }

  /**
   * Mixes multiple recorded vocal tracks (with per-track WSOLA retiming/elastic warp,
   * millisecond offset, OLA pitch-shift, volume, and equal-power stereo pan) together
   * with an optional mono piano backing track (also supporting `backingOffsetMs`) into `{ left, right }`.
   */
  function mixMultiTrackStereoPcm(tracks, backingMono = null, options = {}) {
    const validTracks = (Array.isArray(tracks) ? tracks : [])
      .filter(t => t && Array.isArray(t.pcmChannels) && t.pcmChannels.length && t.pcmChannels[0] && t.pcmChannels[0].length);

    const targetSampleRate = Math.max(8000, Math.round(
      options.sampleRate || (validTracks[0] && validTracks[0].sampleRate) || 44100
    ));
    const backingGain = typeof options.backingGain === "number" ? options.backingGain : 1.0;
    const backingOffsetMs = Math.round(clamp(options.backingOffsetMs || 0, -MAX_OFFSET_MS, MAX_OFFSET_MS));
    const backingOffsetSamples = Math.round((backingOffsetMs / 1000) * targetSampleRate);

    // Prepare retimed, pitch-shifted & offset-positioned track channels
    const prepared = validTracks.map(trk => {
      const rendered = renderProcessedTrackPcm(trk, targetSampleRate, { bakePositiveOffset: false });
      const panGains = computeStereoPanGains(trk.pan || 0);
      const vol = clamp(trk.volume !== undefined ? trk.volume : 1.0, 0, 1.5);
      return {
        left: rendered.left,
        right: rendered.right,
        startDelaySamples: rendered.startDelaySamples,
        gainL: panGains.left * vol,
        gainR: panGains.right * vol
      };
    });

    let outLen = 0;
    if (backingMono && backingMono.length) {
      const bEnd = Math.max(0, backingMono.length + backingOffsetSamples);
      if (bEnd > outLen) outLen = bEnd;
    }
    prepared.forEach(p => {
      const end = p.startDelaySamples + p.left.length;
      if (end > outLen) outLen = end;
    });

    const outL = new Float32Array(outLen);
    const outR = new Float32Array(outLen);

    // Sum all vocal layers with equal-power stereo placement at their exact retimed offsets
    prepared.forEach(p => {
      const len = p.left.length;
      const start = p.startDelaySamples;
      for (let i = 0; i < len; i++) {
        const dst = start + i;
        outL[dst] += p.left[i] * p.gainL;
        outR[dst] += p.right[i] * p.gainR;
      }
    });

    // Mix centered piano accompaniment backing track honoring backingOffsetMs
    if (backingMono && backingMono.length && backingGain > 0) {
      const bScale = backingGain * 0.7071;
      const srcStart = backingOffsetSamples < 0 ? Math.min(backingMono.length, -backingOffsetSamples) : 0;
      const dstStart = backingOffsetSamples > 0 ? backingOffsetSamples : 0;
      const count = Math.min(backingMono.length - srcStart, outLen - dstStart);
      for (let i = 0; i < count; i++) {
        const s = backingMono[srcStart + i] * bScale;
        outL[dstStart + i] += s;
        outR[dstStart + i] += s;
      }
    }

    // Studio soft-clip headroom protection if layered tracks push peak > 0.94
    let peak = 0;
    for (let i = 0; i < outLen; i++) {
      const aL = Math.abs(outL[i]);
      const aR = Math.abs(outR[i]);
      if (aL > peak) peak = aL;
      if (aR > peak) peak = aR;
    }

    if (peak > 0.94) {
      const scale = 0.92 / peak;
      const denom = Math.tanh(1.15);
      for (let i = 0; i < outLen; i++) {
        outL[i] = Math.tanh(outL[i] * scale * 1.15) / denom;
        outR[i] = Math.tanh(outR[i] * scale * 1.15) / denom;
      }
    }

    return {
      left: outL,
      right: outR,
      sampleRate: targetSampleRate,
      durationSec: outLen / targetSampleRate,
      activeTrackCount: prepared.length
    };
  }

  /**
   * Canonical stereo master mix renderer used by BOTH live "Play All + Piano" playback
   * AND "Download Full Mix (.wav)" so playback and download produce the exact same sample!
   */
  function renderMultiTrackMix(audibleTracks, parsedSong = null, options = {}) {
    const tracksWithPcm = (Array.isArray(audibleTracks) ? audibleTracks : [])
      .filter(t => t && Array.isArray(t.pcmChannels) && t.pcmChannels.length && t.pcmChannels[0] && t.pcmChannels[0].length);

    if (!tracksWithPcm.length) {
      return { ok: false, error: "Record at least one vocal track first." };
    }

    const sr = Math.max(8000, Math.round(options.sampleRate || tracksWithPcm[0].sampleRate || 44100));
    const includeBacking = options.includeBacking !== false && Boolean(parsedSong);
    const backingTiming = options.backingTiming || {};
    const backingTempoScale = clamp(
      options.backingTempoScale !== undefined ? options.backingTempoScale : (backingTiming.tempoScale || 1.0),
      MIN_TEMPO_SCALE,
      MAX_TEMPO_SCALE
    );
    const backingOffsetMs = Math.round(clamp(
      options.backingOffsetMs !== undefined ? options.backingOffsetMs : (backingTiming.offsetMs || 0),
      -MAX_OFFSET_MS,
      MAX_OFFSET_MS
    ));

    let maxVocalLen = 0;
    tracksWithPcm.forEach(t => {
      const baseLen = t.pcmChannels[0] ? t.pcmChannels[0].length : 0;
      let effLen = Math.round(baseLen / (t.tempoScale || 1.0));
      if (Array.isArray(t.warpPoints) && t.warpPoints.length >= 2) {
        effLen = Math.round(t.warpPoints[t.warpPoints.length - 1].targetSec * sr);
      }
      const total = effLen + Math.max(0, Math.round(((t.offsetMs || 0) / 1000) * sr));
      if (total > maxVocalLen) maxVocalLen = total;
    });

    let backingMono = null;
    if (includeBacking && VocalAudio && typeof VocalAudio.synthesizeBackingTrackPcm === "function") {
      const effectiveBpm = Math.max(30, (options.bpm || parsedSong.tempo || 96) * backingTempoScale);
      backingMono = VocalAudio.synthesizeBackingTrackPcm(parsedSong, {
        sampleRate: sr,
        bpm: effectiveBpm,
        startBeat: typeof options.startBeat === "number" ? options.startBeat : 0,
        endBeat: typeof options.endBeat === "number" ? options.endBeat : (parsedSong.totalBeats || 0),
        semitones: typeof options.backingSemitones === "number" ? options.backingSemitones : 0,
        detuneCents: options.detuneCents || 0,
        a4Hz: options.a4Hz || 440,
        backingVolume: typeof options.backingVolume === "number" ? options.backingVolume : 0.65,
        synthVolume: typeof options.synthVolume === "number" ? options.synthVolume : 1.0,
        minLengthSamples: maxVocalLen
      });
    }

    const mixed = mixMultiTrackStereoPcm(tracksWithPcm, backingMono, {
      sampleRate: sr,
      backingOffsetMs
    });

    return {
      ok: true,
      left: mixed.left,
      right: mixed.right,
      sampleRate: sr,
      durationSec: mixed.durationSec,
      activeTrackCount: mixed.activeTrackCount,
      trackCount: tracksWithPcm.length,
      includeBacking
    };
  }

  /**
   * Renders a full multi-track stereo mixdown (or encodes a pre-rendered Play All + Piano sample)
   * into a 16-bit Stereo WAV Blob.
   */
  function exportMultiTrackWav(audibleTracks, parsedSong = null, options = {}) {
    const rendered = (options.renderedMix && options.renderedMix.ok && options.renderedMix.left && options.renderedMix.right)
      ? options.renderedMix
      : renderMultiTrackMix(audibleTracks, parsedSong, options);

    if (!rendered || !rendered.ok) {
      return { ok: false, error: (rendered && rendered.error) || "Record at least one vocal track before exporting your multi-track mix." };
    }

    const wavBuffer = VocalAudio && typeof VocalAudio.encodePcmToWav === "function"
      ? VocalAudio.encodePcmToWav([rendered.left, rendered.right], rendered.sampleRate)
      : null;

    if (!wavBuffer) {
      return { ok: false, error: "WAV encoder unavailable." };
    }

    const trackCount = rendered.trackCount || (Array.isArray(audibleTracks) ? audibleTracks.length : 1);
    const includeBacking = Boolean(rendered.includeBacking);
    const baseName = options.filenameBase || (parsedSong && parsedSong.title) || "multitrack-vocal-session";
    const suffix = includeBacking
      ? `multitrack-${trackCount}trk-mix`
      : `multitrack-${trackCount}trk-vocals`;
    const filename = (VocalAudio && typeof VocalAudio.sanitizeDownloadFilename === "function")
      ? VocalAudio.sanitizeDownloadFilename(baseName, suffix, "wav")
      : `${baseName}-${suffix}.wav`;
    const blob = typeof Blob !== "undefined" ? new Blob([wavBuffer], { type: "audio/wav" }) : null;

    return {
      ok: true,
      blob,
      buffer: wavBuffer,
      filename,
      mimeType: "audio/wav",
      format: "wav",
      sampleRate: rendered.sampleRate,
      channels: 2,
      trackCount,
      durationSec: rendered.durationSec,
      sizeBytes: wavBuffer.byteLength,
      renderedMix: rendered
    };
  }

  return {
    MAX_VOCAL_TRACKS,
    MIN_TEMPO_SCALE,
    MAX_TEMPO_SCALE,
    MAX_OFFSET_MS,
    TRACK_ROLE_PRESETS,
    MultiTrackSession,
    extractWaveformPeaks,
    computeStereoPanGains,
    normalizeWarpPoints,
    warpPcmWSOLA,
    timeStretchPcmWSOLA,
    extractEnergyEnvelope,
    buildSongActivityEnvelope,
    estimateBestOffsetMs,
    estimateTempoAndOffset,
    computeElasticWarpMap,
    estimateBackingRetimeForTrack,
    renderProcessedTrackPcm,
    mixMultiTrackStereoPcm,
    renderMultiTrackMix,
    exportMultiTrackWav
  };
});
