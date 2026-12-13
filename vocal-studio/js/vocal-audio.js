// ============================================================================
// VOCAL STUDIO — MICROPHONE CAPTURE, PRE-FILTERING, NOISE CALIBRATION,
// WARM REFERENCE SYNTH & AUDIO I/O ROUTING (VoiceMeeter VAIO Ready)
// ============================================================================

(function (root, factory) {
  const theory = (typeof module === "object" && module.exports)
    ? require("./vocal-theory.js")
    : (root.VocalStudioModules && root.VocalStudioModules.VocalTheory);
  const pitchEngine = (typeof module === "object" && module.exports)
    ? require("./pitch-engine.js")
    : (root.VocalStudioModules && root.VocalStudioModules.PitchEngine);
  const expression = (typeof module === "object" && module.exports)
    ? require("./vocal-expression.js")
    : (root.VocalStudioModules && root.VocalStudioModules.VocalExpression);
  const api = factory(theory, pitchEngine, expression);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (typeof window !== "undefined") {
    window.VocalStudioModules = window.VocalStudioModules || {};
    window.VocalStudioModules.VocalAudio = api;
  } else if (root) {
    root.VocalStudioModules = root.VocalStudioModules || {};
    root.VocalStudioModules.VocalAudio = api;
  }
})(typeof self !== "undefined" ? self : this, function (VocalTheory, PitchEngine, VocalExpression) {

  class VocalAudioEngine {
    constructor(options = {}) {
      this.externalAudioCtx = options.audioContext || null;
      this.audioCtx = null;
      this.ownsAudioCtx = false;

      // Mic graph nodes
      this.mediaStream = null;
      this.micSourceNode = null;
      this.micGainNode = null;
      this.hpfNode = null;
      this.lpfNode = null;
      this.analyserNode = null;
      this.timeDomainBuffer = null;
      this.rawAnalyserNode = null;
      this.rawTimeDomainBuffer = null;

      // Voice recording state ("Hear Yourself" + Pitch-Shifted Replay)
      this.mediaRecorder = null;
      this.recordedChunks = [];
      this.lastRecordingBlob = null;
      this.lastRecordingUrl = null;
      this.playbackAudioEl = null;
      this.activeBufferSource = null;
      this.backingReplayTimers = [];
      this.isRecordingVoice = false;

      // Synth output bus
      this.synthMasterGain = null;
      this.synthLimiter = null;
      this.synthVolume = 0.55;
      this.backingVolume = 0.65;
      this.activeSynthVoices = new Set();

      // Capture & I/O state
      this.isMicActive = false;
      this.selectedInputId = "";
      this.selectedOutputId = "";
      this.rawMusicMode = true; // echoCancellation/noiseSuppression/autoGainControl OFF for singing!
      this.micGain = 1.6;       // Gentle pre-boost for Raw Vocal Mode quiet mics (1.0x - 4.0x)
      this.noiseGateRms = 0.005;
      this.hardwareChannelCount = 2;
      this.sinkBridgeAudioEl = null;
      this.mediaStreamDest = null;
    }

    ensureAudioContext() {
      if (!this.audioCtx) {
        if (this.externalAudioCtx) {
          this.audioCtx = this.externalAudioCtx;
          this.ownsAudioCtx = false;
        } else {
          const Ctx = (typeof window !== "undefined") && (window.AudioContext || window.webkitAudioContext);
          if (!Ctx) throw new Error("Web Audio API is not supported in this browser.");
          this.audioCtx = new Ctx();
          this.ownsAudioCtx = true;
        }

        this.synthMasterGain = this.audioCtx.createGain();
        this.synthMasterGain.gain.value = this.synthVolume;

        if (typeof this.audioCtx.createDynamicsCompressor === "function") {
          this.synthLimiter = this.audioCtx.createDynamicsCompressor();
          this.synthLimiter.threshold.value = -6;
          this.synthLimiter.knee.value = 12;
          this.synthLimiter.ratio.value = 12;
          this.synthLimiter.attack.value = 0.002;
          this.synthLimiter.release.value = 0.08;
          this.synthMasterGain.connect(this.synthLimiter);
          this.synthLimiter.connect(this.audioCtx.destination);
        } else {
          this.synthMasterGain.connect(this.audioCtx.destination);
        }

        this.hardwareChannelCount = (this.audioCtx.destination && this.audioCtx.destination.maxChannelCount) || 2;
      }

      if (this.audioCtx.state === "suspended" && typeof this.audioCtx.resume === "function") {
        this.audioCtx.resume().catch(() => {});
      }
      return this.audioCtx;
    }

    async enumerateDevices() {
      if (typeof navigator === "undefined" || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
        return { inputs: [], outputs: [] };
      }
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const inputs = devices.filter(d => d.kind === "audioinput").map((d, i) => ({
          deviceId: d.deviceId,
          label: d.label || `Microphone ${i + 1}`
        }));
        const outputs = devices.filter(d => d.kind === "audiooutput").map((d, i) => ({
          deviceId: d.deviceId,
          label: d.label || `Audio Output ${i + 1}`
        }));
        return { inputs, outputs };
      } catch (e) {
        return { inputs: [], outputs: [] };
      }
    }

    async startMicrophone(options = {}) {
      if (typeof options.deviceId === "string") this.selectedInputId = options.deviceId;
      if (typeof options.rawMusicMode === "boolean") this.rawMusicMode = options.rawMusicMode;

      this.stopMicrophone();
      const ctx = this.ensureAudioContext();

      if (typeof navigator === "undefined" || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Microphone capture (getUserMedia) is unavailable. Open via localhost or HTTPS.");
      }

      const audioConstraints = {
        echoCancellation: !this.rawMusicMode,
        noiseSuppression: !this.rawMusicMode,
        autoGainControl: !this.rawMusicMode
      };
      if (this.selectedInputId) {
        audioConstraints.deviceId = { exact: this.selectedInputId };
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints, video: false });
      this.mediaStream = stream;
      this.micSourceNode = ctx.createMediaStreamSource(stream);

      // Gentle pre-boost gain node so quiet mics in Raw Vocal Mode track effortlessly
      this.micGainNode = ctx.createGain();
      this.micGainNode.gain.value = this.micGain;

      // Vocal Pre-Conditioning Chain: 65 Hz HPF + 1400 Hz LPF (never connected to speakers -> zero feedback!)
      this.hpfNode = ctx.createBiquadFilter();
      this.hpfNode.type = "highpass";
      this.hpfNode.frequency.value = 65;
      this.hpfNode.Q.value = 0.707;

      this.lpfNode = ctx.createBiquadFilter();
      this.lpfNode.type = "lowpass";
      this.lpfNode.frequency.value = 1400;
      this.lpfNode.Q.value = 0.707;

      this.analyserNode = ctx.createAnalyser();
      this.analyserNode.fftSize = 4096;
      this.analyserNode.smoothingTimeConstant = 0;
      this.timeDomainBuffer = new Float32Array(this.analyserNode.fftSize);

      // Full-bandwidth raw analyser for expressive timbre, warmth, singer's formant & breathiness
      this.rawAnalyserNode = ctx.createAnalyser();
      this.rawAnalyserNode.fftSize = 2048;
      this.rawAnalyserNode.smoothingTimeConstant = 0;
      this.rawTimeDomainBuffer = new Float32Array(this.rawAnalyserNode.fftSize);

      this.micSourceNode.connect(this.micGainNode);
      this.micGainNode.connect(this.rawAnalyserNode);
      this.micGainNode.connect(this.hpfNode);
      this.hpfNode.connect(this.lpfNode);
      this.lpfNode.connect(this.analyserNode);

      this.isMicActive = true;
      return { sampleRate: ctx.sampleRate, fftSize: this.analyserNode.fftSize };
    }

    setMicGain(gainMultiplier) {
      this.micGain = Math.max(0.5, Math.min(4.0, Number(gainMultiplier) || 1.6));
      if (this.micGainNode && this.audioCtx) {
        this.micGainNode.gain.setTargetAtTime(this.micGain, this.audioCtx.currentTime, 0.015);
      }
    }

    startVoiceRecording() {
      this.stopVoiceRecording();
      if (!this.isMicActive || !this.mediaStream || typeof MediaRecorder === "undefined") return false;
      try {
        this.recordedChunks = [];
        this.mediaRecorder = new MediaRecorder(this.mediaStream);
        this.mediaRecorder.ondataavailable = (e) => {
          if (e && e.data && e.data.size > 0) this.recordedChunks.push(e.data);
        };
        this.mediaRecorder.onstop = () => {
          this.isRecordingVoice = false;
          if (this.recordedChunks.length && typeof Blob !== "undefined") {
            const blob = new Blob(this.recordedChunks, { type: this.mediaRecorder.mimeType || "audio/webm" });
            this.lastRecordingBlob = blob;
            if (typeof URL !== "undefined" && URL.createObjectURL) {
              if (this.lastRecordingUrl && URL.revokeObjectURL) {
                try { URL.revokeObjectURL(this.lastRecordingUrl); } catch (e) {}
              }
              this.lastRecordingUrl = URL.createObjectURL(blob);
            }
          }
        };
        this.mediaRecorder.start(250);
        this.isRecordingVoice = true;
        return true;
      } catch (e) {
        this.isRecordingVoice = false;
        return false;
      }
    }

    stopVoiceRecording() {
      if (this.mediaRecorder && this.mediaRecorder.state && this.mediaRecorder.state !== "inactive") {
        try { this.mediaRecorder.stop(); } catch (e) {}
      }
      this.isRecordingVoice = false;
    }

    hasVoiceRecording() {
      return Boolean(this.lastRecordingUrl || (this.recordedChunks && this.recordedChunks.length));
    }

    stopVoicePlayback() {
      if (this.playbackAudioEl) {
        try { this.playbackAudioEl.pause(); this.playbackAudioEl.currentTime = 0; } catch (e) {}
      }
      if (this.activeBufferSource) {
        try { this.activeBufferSource.stop(); this.activeBufferSource.disconnect(); } catch (e) {}
        this.activeBufferSource = null;
      }
      if (this.backingReplayTimers && this.backingReplayTimers.length) {
        this.backingReplayTimers.forEach(t => clearTimeout(t));
        this.backingReplayTimers = [];
      }
    }

    async playLastVoiceRecording(options = {}) {
      if (this.isRecordingVoice) this.stopVoiceRecording();
      this.stopVoicePlayback();
      const semitones = typeof options.semitones === "number" && isFinite(options.semitones)
        ? Math.max(-12, Math.min(12, Math.round(options.semitones)))
        : 0;

      if (!this.lastRecordingBlob && this.recordedChunks.length && typeof Blob !== "undefined") {
        this.lastRecordingBlob = new Blob(this.recordedChunks, { type: "audio/webm" });
      }
      if (!this.lastRecordingUrl && this.lastRecordingBlob && typeof URL !== "undefined" && URL.createObjectURL) {
        this.lastRecordingUrl = URL.createObjectURL(this.lastRecordingBlob);
      }

      // If pitch shift is requested (or Web Audio decoding is available for shifted playback), use OLA Pitch Shifter!
      if (semitones !== 0 && this.lastRecordingBlob && VocalExpression && typeof VocalExpression.pitchShiftPcmOLA === "function") {
        try {
          const ctx = this.ensureAudioContext();
          const arrayBuf = await this.lastRecordingBlob.arrayBuffer();
          const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
          const chCount = Math.min(2, decoded.numberOfChannels || 1);
          const shiftedBuf = ctx.createBuffer(chCount, decoded.length, decoded.sampleRate);
          for (let c = 0; c < chCount; c++) {
            const inputData = decoded.getChannelData(c);
            const shifted = VocalExpression.pitchShiftPcmOLA(inputData, semitones, decoded.sampleRate);
            shiftedBuf.copyToChannel(shifted, c);
          }
          const src = ctx.createBufferSource();
          src.buffer = shiftedBuf;
          const outBus = this.synthLimiter || ctx.destination;
          const replayGain = ctx.createGain();
          replayGain.gain.value = 0.95;
          src.connect(replayGain);
          replayGain.connect(outBus);
          src.onended = () => {
            if (this.activeBufferSource === src) this.activeBufferSource = null;
            try { src.disconnect(); replayGain.disconnect(); } catch (e) {}
          };
          this.activeBufferSource = src;
          src.start(ctx.currentTime + 0.01);
          return true;
        } catch (e) {
          // Fall back to standard playback if codec cannot be decoded in this environment
        }
      }

      if (!this.lastRecordingUrl || typeof Audio === "undefined") return false;
      try {
        this.playbackAudioEl = new Audio(this.lastRecordingUrl);
        if (this.selectedOutputId && typeof this.playbackAudioEl.setSinkId === "function") {
          await this.playbackAudioEl.setSinkId(this.selectedOutputId).catch(() => {});
        }
        await this.playbackAudioEl.play();
        return true;
      } catch (e) {
        return false;
      }
    }

    /**
     * Replays the last vocal take synced alongside the song's backing piano chords.
     */
    async playLastVoiceWithBacking(parsedSong, options = {}) {
      if (!this.hasVoiceRecording()) return false;
      const semitones = typeof options.semitones === "number" ? options.semitones : 0;
      const bpm = Math.max(40, options.bpm || (parsedSong && parsedSong.tempo) || 96);
      const startBeat = typeof options.startBeat === "number" ? options.startBeat : 0;
      const endBeat = typeof options.endBeat === "number" ? options.endBeat : (parsedSong ? parsedSong.totalBeats : 0);
      const a4Hz = options.a4Hz || 440;
      const detuneCents = options.detuneCents || 0;

      const ok = await this.playLastVoiceRecording({ semitones });
      if (!ok) return false;

      if (parsedSong && Array.isArray(parsedSong.accompaniment)) {
        const msPerBeat = 60000 / bpm;
        parsedSong.accompaniment.forEach(ev => {
          if (ev.onsetBeat < startBeat - 0.01 || ev.onsetBeat > endBeat + 0.05) return;
          const delayMs = Math.max(0, Math.round((ev.onsetBeat - startBeat) * msPerBeat));
          const durSec = Math.max(0.25, (ev.beats * 60) / bpm * 0.92);
          const shiftedMidis = ev.midis.map(m => m + semitones);
          const tId = setTimeout(() => {
            this.playAccompanimentChord(shiftedMidis, durSec, { a4Hz, detuneCents });
          }, delayMs);
          this.backingReplayTimers.push(tId);
        });
      }
      return true;
    }

    stopMicrophone() {
      this.stopVoiceRecording();
      this.isMicActive = false;
      try { if (this.micSourceNode) this.micSourceNode.disconnect(); } catch (e) {}
      try { if (this.micGainNode) this.micGainNode.disconnect(); } catch (e) {}
      try { if (this.hpfNode) this.hpfNode.disconnect(); } catch (e) {}
      try { if (this.lpfNode) this.lpfNode.disconnect(); } catch (e) {}
      try { if (this.analyserNode) this.analyserNode.disconnect(); } catch (e) {}
      try { if (this.rawAnalyserNode) this.rawAnalyserNode.disconnect(); } catch (e) {}
      if (this.mediaStream) {
        this.mediaStream.getTracks().forEach(t => { try { t.stop(); } catch (e) {} });
      }
      this.mediaStream = null;
      this.micSourceNode = null;
      this.micGainNode = null;
      this.hpfNode = null;
      this.lpfNode = null;
      this.analyserNode = null;
      this.timeDomainBuffer = null;
      this.rawAnalyserNode = null;
      this.rawTimeDomainBuffer = null;
    }

    /**
     * Reads the current time-domain PCM buffer from the active microphone analyser.
     */
    readMicBuffer() {
      if (!this.isMicActive || !this.analyserNode || !this.timeDomainBuffer) return null;
      this.analyserNode.getFloatTimeDomainData(this.timeDomainBuffer);
      return {
        buffer: this.timeDomainBuffer,
        sampleRate: this.audioCtx ? this.audioCtx.sampleRate : 48000
      };
    }

    /**
     * Reads BOTH the filtered vocal fundamental buffer (for YIN pitch tracking)
     * and the full-bandwidth raw mic buffer (for expressive timbre, brightness & breathiness).
     */
    readExpressionMicBuffers() {
      if (!this.isMicActive || !this.analyserNode || !this.timeDomainBuffer) return null;
      this.analyserNode.getFloatTimeDomainData(this.timeDomainBuffer);
      if (this.rawAnalyserNode && this.rawTimeDomainBuffer) {
        this.rawAnalyserNode.getFloatTimeDomainData(this.rawTimeDomainBuffer);
      }
      return {
        filteredBuffer: this.timeDomainBuffer,
        rawBuffer: this.rawTimeDomainBuffer || this.timeDomainBuffer,
        sampleRate: this.audioCtx ? this.audioCtx.sampleRate : 48000
      };
    }

    /**
     * Measures ambient room noise over `durationMs` (default 1500ms) and sets an optimal noise gate.
     */
    calibrateNoiseFloor(durationMs = 1500) {
      return new Promise((resolve) => {
        if (!this.isMicActive) {
          resolve({ ambientRms: this.noiseGateRms * 0.4, recommendedGate: this.noiseGateRms, ok: false });
          return;
        }
        const rmsSamples = [];
        const startTime = Date.now();
        const poll = () => {
          const read = this.readMicBuffer();
          if (read) {
            const { rms } = PitchEngine.computeFrameRms(read.buffer);
            rmsSamples.push(rms);
          }
          if (Date.now() - startTime < durationMs && this.isMicActive) {
            setTimeout(poll, 45);
          } else {
            if (!rmsSamples.length) {
              resolve({ ambientRms: 0.005, recommendedGate: 0.012, ok: false });
              return;
            }
            rmsSamples.sort((a, b) => a - b);
            const p90 = rmsSamples[Math.min(rmsSamples.length - 1, Math.floor(rmsSamples.length * 0.9))];
            const recommended = Math.max(0.006, Math.min(0.12, +(p90 * 2.2 + 0.003).toFixed(4)));
            this.noiseGateRms = recommended;
            resolve({
              ambientRms: +p90.toFixed(4),
              ambientDb: p90 > 1e-7 ? +(20 * Math.log10(p90)).toFixed(1) : -100,
              recommendedGate: recommended,
              ok: true
            });
          }
        };
        poll();
      });
    }

    /**
     * Routes reference synth output to a chosen speaker / VoiceMeeter VAIO device via `setSinkId`
     * and reports the actual exposed hardware channel count honestly.
     */
    async setOutputDevice(deviceId) {
      this.selectedOutputId = deviceId || "";
      const ctx = this.ensureAudioContext();
      let routedVia = "default";

      try {
        if (typeof ctx.setSinkId === "function") {
          await ctx.setSinkId(this.selectedOutputId);
          routedVia = "AudioContext.setSinkId";
        } else if (typeof Audio !== "undefined" && typeof ctx.createMediaStreamDestination === "function") {
          if (!this.mediaStreamDest) {
            this.mediaStreamDest = ctx.createMediaStreamDestination();
            const outNode = this.synthLimiter || this.synthMasterGain;
            try { outNode.disconnect(ctx.destination); } catch (e) {}
            outNode.connect(this.mediaStreamDest);
          }
          if (!this.sinkBridgeAudioEl) {
            this.sinkBridgeAudioEl = new Audio();
            this.sinkBridgeAudioEl.srcObject = this.mediaStreamDest.stream;
            this.sinkBridgeAudioEl.autoplay = true;
          }
          if (typeof this.sinkBridgeAudioEl.setSinkId === "function") {
            await this.sinkBridgeAudioEl.setSinkId(this.selectedOutputId);
            await this.sinkBridgeAudioEl.play().catch(() => {});
            routedVia = "HTMLAudioElement.setSinkId";
          }
        }
      } catch (e) {
        routedVia = "fallback";
      }

      this.hardwareChannelCount = (ctx.destination && ctx.destination.maxChannelCount) || 2;
      return {
        deviceId: this.selectedOutputId,
        routedVia,
        maxChannelCount: this.hardwareChannelCount,
        channelSummary: this.hardwareChannelCount > 2
          ? `${this.hardwareChannelCount} HW Ch — Multi-Channel`
          : `${this.hardwareChannelCount} HW Ch — Stereo`
      };
    }

    setSynthVolume(vol) {
      this.synthVolume = Math.max(0, Math.min(1, Number(vol) || 0));
      if (this.synthMasterGain && this.audioCtx) {
        const now = this.audioCtx.currentTime;
        this.synthMasterGain.gain.setTargetAtTime(this.synthVolume, now, 0.015);
      }
    }

    setBackingVolume(vol) {
      this.backingVolume = Math.max(0, Math.min(1, Number(vol) || 0));
    }

    /**
     * Plays a warm, click-free vocal reference pitch (blended fundamental + soft harmonic piano/pad).
     */
    playReferenceNote(midiOrFreq, durationSec = 0.85, options = {}) {
      const ctx = this.ensureAudioContext();
      const isFreq = Boolean(options.isFreq);
      const a4Hz = options.a4Hz || 440;
      const detuneCents = typeof options.detuneCents === "number" && isFinite(options.detuneCents) ? options.detuneCents : 0;
      const baseFreq = isFreq ? midiOrFreq : VocalTheory.midiToFreq(midiOrFreq, a4Hz);
      const freq = baseFreq ? baseFreq * Math.pow(2, detuneCents / 1200) : 0;
      if (!freq || !isFinite(freq)) return;

      const now = ctx.currentTime + 0.004;
      const dur = Math.max(0.12, Math.min(4.0, durationSec));
      const gainPeak = (typeof options.gain === "number" ? options.gain : 0.34);

      const voiceGain = ctx.createGain();
      voiceGain.gain.setValueAtTime(0, now);
      voiceGain.gain.linearRampToValueAtTime(gainPeak, now + 0.025);
      voiceGain.gain.exponentialRampToValueAtTime(Math.max(0.001, gainPeak * 0.55), now + dur * 0.72);
      voiceGain.gain.linearRampToValueAtTime(0, now + dur);

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(Math.min(3600, freq * 4.5), now);

      const osc1 = ctx.createOscillator();
      osc1.type = "triangle";
      osc1.frequency.setValueAtTime(freq, now);

      const osc2 = ctx.createOscillator();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(freq * 2, now);
      const osc2Gain = ctx.createGain();
      osc2Gain.gain.value = 0.14;

      osc1.connect(filter);
      osc2.connect(osc2Gain);
      osc2Gain.connect(filter);
      filter.connect(voiceGain);
      voiceGain.connect(this.synthMasterGain);

      const voice = { osc1, osc2, osc2Gain, filter, voiceGain };
      this.activeSynthVoices.add(voice);

      osc1.onended = () => {
        this.activeSynthVoices.delete(voice);
        try { osc1.disconnect(); osc2.disconnect(); osc2Gain.disconnect(); filter.disconnect(); voiceGain.disconnect(); } catch (e) {}
      };

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + dur + 0.02);
      osc2.stop(now + dur + 0.02);
    }

    /**
     * Plays a warm polyphonic piano accompaniment chord (bass + inner harmony) scaled by `backingVolume`.
     */
    playAccompanimentChord(midiList, durationSec = 1.4, options = {}) {
      if (!Array.isArray(midiList) || !midiList.length || this.backingVolume <= 0.01) return;
      const ctx = this.ensureAudioContext();
      const a4Hz = options.a4Hz || 440;
      const detuneCents = typeof options.detuneCents === "number" && isFinite(options.detuneCents) ? options.detuneCents : 0;
      const now = ctx.currentTime + 0.005;
      const dur = Math.max(0.18, Math.min(4.5, durationSec));
      const perVoicePeak = Math.min(0.20, (0.24 * this.backingVolume) / Math.sqrt(midiList.length));

      midiList.forEach((midi, idx) => {
        const baseFreq = VocalTheory.midiToFreq(midi, a4Hz);
        if (!baseFreq || !isFinite(baseFreq)) return;
        const freq = baseFreq * Math.pow(2, detuneCents / 1200);
        const startAt = now + idx * 0.009; // subtle warm pianistic roll

        const voiceGain = ctx.createGain();
        voiceGain.gain.setValueAtTime(0, startAt);
        voiceGain.gain.linearRampToValueAtTime(perVoicePeak, startAt + 0.018);
        voiceGain.gain.exponentialRampToValueAtTime(Math.max(0.001, perVoicePeak * 0.42), startAt + dur * 0.72);
        voiceGain.gain.linearRampToValueAtTime(0, startAt + dur);

        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(Math.min(2200, freq * 3.2), startAt);

        const osc1 = ctx.createOscillator();
        osc1.type = "sine";
        osc1.frequency.setValueAtTime(freq, startAt);

        const osc2 = ctx.createOscillator();
        osc2.type = "triangle";
        osc2.frequency.setValueAtTime(freq * 2, startAt);
        const osc2Gain = ctx.createGain();
        osc2Gain.gain.value = 0.09;

        osc1.connect(filter);
        osc2.connect(osc2Gain);
        osc2Gain.connect(filter);
        filter.connect(voiceGain);
        voiceGain.connect(this.synthMasterGain);

        const voice = { osc1, osc2, osc2Gain, filter, voiceGain };
        this.activeSynthVoices.add(voice);
        osc1.onended = () => {
          this.activeSynthVoices.delete(voice);
          try { osc1.disconnect(); osc2.disconnect(); osc2Gain.disconnect(); filter.disconnect(); voiceGain.disconnect(); } catch (e) {}
        };

        osc1.start(startAt);
        osc2.start(startAt);
        osc1.stop(startAt + dur + 0.02);
        osc2.stop(startAt + dur + 0.02);
      });
    }

    /**
     * Plays a crisp acoustic wood-block click for count-in bars.
     */
    playCountInClick(isDownbeat = false) {
      const ctx = this.ensureAudioContext();
      const now = ctx.currentTime + 0.004;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(isDownbeat ? 1180 : 860, now);
      osc.frequency.exponentialRampToValueAtTime(isDownbeat ? 620 : 460, now + 0.045);

      const peak = isDownbeat ? 0.28 : 0.18;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

      osc.connect(gain);
      gain.connect(this.synthMasterGain);
      osc.onended = () => {
        try { osc.disconnect(); gain.disconnect(); } catch (e) {}
      };
      osc.start(now);
      osc.stop(now + 0.075);
    }

    stopAllSynthVoices() {
      if (!this.audioCtx) return;
      const now = this.audioCtx.currentTime;
      this.activeSynthVoices.forEach(v => {
        try {
          if (typeof v.voiceGain.gain.cancelAndHoldAtTime === "function") {
            v.voiceGain.gain.cancelAndHoldAtTime(now);
          }
          v.voiceGain.gain.setTargetAtTime(0, now, 0.015);
          v.osc1.stop(now + 0.06);
          v.osc2.stop(now + 0.06);
        } catch (e) {}
      });
      this.activeSynthVoices.clear();
    }

    destroy() {
      this.stopMicrophone();
      this.stopVoicePlayback();
      this.stopAllSynthVoices();
      if (this.playbackAudioEl) {
        try { this.playbackAudioEl.pause(); } catch (e) {}
        this.playbackAudioEl = null;
      }
      if (this.lastRecordingUrl && typeof URL !== "undefined" && URL.revokeObjectURL) {
        try { URL.revokeObjectURL(this.lastRecordingUrl); } catch (e) {}
        this.lastRecordingUrl = null;
      }
      if (this.sinkBridgeAudioEl) {
        try { this.sinkBridgeAudioEl.pause(); this.sinkBridgeAudioEl.srcObject = null; } catch (e) {}
        this.sinkBridgeAudioEl = null;
      }
      if (this.ownsAudioCtx && this.audioCtx && typeof this.audioCtx.close === "function") {
        this.audioCtx.close().catch(() => {});
      }
      this.audioCtx = null;
    }
  }

  return {
    VocalAudioEngine
  };
});
