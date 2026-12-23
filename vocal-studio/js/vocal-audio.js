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

      // Voice recording state ("Hear Yourself", Pitch-Shifted Replay & WAV Download)
      this.mediaRecorder = null;
      this.recordedChunks = [];
      this.lastRecordingBlob = null;
      this.lastRecordingUrl = null;
      this.lastRecordingMimeType = "audio/webm";
      this._recordingStopResolvers = [];
      this.playbackAudioEl = null;
      this.activeBufferSource = null;
      this.activeMultiTrackSources = [];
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
      this.selectedChannelMode = "stereo";
      this.rawMusicMode = true; // echoCancellation/noiseSuppression/autoGainControl OFF for singing!
      this.micGain = 1.6;       // Gentle pre-boost for Raw Vocal Mode quiet mics (1.0x - 4.0x)
      this.noiseGateRms = 0.005;
      this.hardwareChannelCount = 2;
      this.sinkBridgeAudioEl = null;
      this.mediaStreamDest = null;
      this.isUsingMediaStreamBridge = false;
      this.channelSplitter = null;
      this.channelMerger = null;
      this.channelRouteNodes = [];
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
        try {
          this.synthMasterGain.channelCount = 2;
          this.synthMasterGain.channelCountMode = "explicit";
          this.synthMasterGain.channelInterpretation = "speakers";
        } catch (e) {}

        if (typeof this.audioCtx.createDynamicsCompressor === "function") {
          this.synthLimiter = this.audioCtx.createDynamicsCompressor();
          this.synthLimiter.threshold.value = -6;
          this.synthLimiter.knee.value = 12;
          this.synthLimiter.ratio.value = 12;
          this.synthLimiter.attack.value = 0.002;
          this.synthLimiter.release.value = 0.08;
          this.synthMasterGain.connect(this.synthLimiter);
        }

        this.hardwareChannelCount = (this.audioCtx.destination && this.audioCtx.destination.maxChannelCount) || 2;
        this.setupOutputChannelRouter();
      }

      if (this.audioCtx.state === "suspended" && typeof this.audioCtx.resume === "function") {
        this.audioCtx.resume().catch(() => {});
      }
      return this.audioCtx;
    }

    setupOutputChannelRouter() {
      if (!this.audioCtx) return;
      const ctx = this.audioCtx;
      const postNode = this.synthLimiter || this.synthMasterGain;
      if (!postNode) return;

      try { postNode.disconnect(); } catch (e) {}
      if (this.channelSplitter) { try { this.channelSplitter.disconnect(); } catch (e) {} }
      if (this.channelMerger) { try { this.channelMerger.disconnect(); } catch (e) {} }
      this.channelRouteNodes.forEach(pair => {
        try { pair.leftGain.disconnect(); } catch (e) {}
        try { pair.rightGain.disconnect(); } catch (e) {}
      });
      this.channelRouteNodes = [];

      const maxHwCh = Math.max(2, Math.min(32, (ctx.destination && ctx.destination.maxChannelCount) || 2));
      this.hardwareChannelCount = maxHwCh;
      const routing = computeVocalChannelGains(this.selectedChannelMode, maxHwCh);
      const targetMergerChannels = Math.max(2, Math.min(maxHwCh, routing.activeChannelCount || 2));

      if (ctx.destination) {
        try {
          ctx.destination.channelCount = targetMergerChannels;
          ctx.destination.channelCountMode = "explicit";
          ctx.destination.channelInterpretation = targetMergerChannels > 2 ? "discrete" : "speakers";
        } catch (e) {}
      }

      const finalDest = (this.isUsingMediaStreamBridge && this.mediaStreamDest) ? this.mediaStreamDest : ctx.destination;

      if (typeof ctx.createChannelSplitter === "function" && typeof ctx.createChannelMerger === "function") {
        try {
          this.channelSplitter = ctx.createChannelSplitter(2);
          this.channelMerger = ctx.createChannelMerger(targetMergerChannels);
          postNode.connect(this.channelSplitter);

          for (let ch = 0; ch < targetMergerChannels; ch++) {
            const leftGain = ctx.createGain();
            const rightGain = ctx.createGain();
            leftGain.gain.value = 0;
            rightGain.gain.value = 0;
            this.channelSplitter.connect(leftGain, 0);
            this.channelSplitter.connect(rightGain, 1);
            leftGain.connect(this.channelMerger, 0, ch);
            rightGain.connect(this.channelMerger, 0, ch);
            this.channelRouteNodes.push({ leftGain, rightGain });
          }

          this.channelMerger.connect(finalDest);
          this.applyOutputChannelGainsMatrix();
          return;
        } catch (e) {}
      }

      try { postNode.connect(finalDest); } catch (e) {}
    }

    applyOutputChannelGainsMatrix() {
      if (!this.audioCtx || !this.channelRouteNodes.length) return;
      const maxHwCh = Math.max(2, Math.min(32, (this.audioCtx.destination && this.audioCtx.destination.maxChannelCount) || 2));
      const routing = computeVocalChannelGains(this.selectedChannelMode, maxHwCh);
      const numMergerCh = this.channelRouteNodes.length;
      const now = this.audioCtx.currentTime;

      for (let c = 0; c < numMergerCh; c++) {
        this.channelRouteNodes[c].leftGain.gain.setValueAtTime(0, now);
        this.channelRouteNodes[c].leftGain.gain.value = 0;
        this.channelRouteNodes[c].rightGain.gain.setValueAtTime(0, now);
        this.channelRouteNodes[c].rightGain.gain.value = 0;
      }

      for (let i = 0; i < routing.leftBusGains.length; i++) {
        const lVal = routing.leftBusGains[i] || 0;
        const rVal = routing.rightBusGains[i] || 0;
        if (lVal > 0 || rVal > 0) {
          const targetIdx = i < numMergerCh ? i : (i % numMergerCh);
          const nextL = Math.min(1.0, (this.channelRouteNodes[targetIdx].leftGain.gain.value || 0) + lVal);
          const nextR = Math.min(1.0, (this.channelRouteNodes[targetIdx].rightGain.gain.value || 0) + rVal);
          this.channelRouteNodes[targetIdx].leftGain.gain.setValueAtTime(nextL, now);
          this.channelRouteNodes[targetIdx].leftGain.gain.value = nextL;
          this.channelRouteNodes[targetIdx].rightGain.gain.setValueAtTime(nextR, now);
          this.channelRouteNodes[targetIdx].rightGain.gain.value = nextR;
        }
      }
    }

    async unlockAndEnumerateDevices() {
      if (typeof navigator === "undefined" || !navigator.mediaDevices) {
        return { inputs: [], outputs: [], restricted: true };
      }
      let unlocked = false;
      if (typeof navigator.mediaDevices.getUserMedia === "function") {
        try {
          const tempStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          tempStream.getTracks().forEach(t => t.stop());
          unlocked = true;
        } catch (e) {}
      }
      if (!unlocked && typeof navigator.mediaDevices.selectAudioOutput === "function") {
        try {
          const picked = await navigator.mediaDevices.selectAudioOutput();
          if (picked && picked.deviceId) {
            this.selectedOutputId = picked.deviceId;
          }
        } catch (e) {}
      }
      const res = await this.enumerateDevices();
      return { ...res, restricted: false };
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

      // Vocal Pre-Conditioning Chain: 50 Hz HPF (full Deep Bass D2/C2 clarity) + 1400 Hz LPF
      this.hpfNode = ctx.createBiquadFilter();
      this.hpfNode.type = "highpass";
      this.hpfNode.frequency.value = 50;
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
            const mime = (this.mediaRecorder && this.mediaRecorder.mimeType) || "audio/webm";
            const blob = new Blob(this.recordedChunks, { type: mime });
            this.lastRecordingBlob = blob;
            this.lastRecordingMimeType = mime;
            if (typeof URL !== "undefined" && URL.createObjectURL) {
              if (this.lastRecordingUrl && URL.revokeObjectURL) {
                try { URL.revokeObjectURL(this.lastRecordingUrl); } catch (e) {}
              }
              this.lastRecordingUrl = URL.createObjectURL(blob);
            }
          }
          const pending = this._recordingStopResolvers.splice(0, this._recordingStopResolvers.length);
          pending.forEach(fn => { try { fn(this.lastRecordingBlob); } catch (e) {} });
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
      return Boolean(this.lastRecordingBlob || this.lastRecordingUrl || (this.recordedChunks && this.recordedChunks.length) || this.isRecordingVoice);
    }

    /**
     * Stops an active MediaRecorder if still running and resolves once the final audio Blob is assembled.
     */
    ensureRecordingFinalized(timeoutMs = 450) {
      if (this.mediaRecorder && this.mediaRecorder.state && this.mediaRecorder.state !== "inactive") {
        return new Promise((resolve) => {
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            if (!this.lastRecordingBlob && this.recordedChunks.length && typeof Blob !== "undefined") {
              this.lastRecordingBlob = new Blob(this.recordedChunks, { type: this.lastRecordingMimeType || "audio/webm" });
            }
            resolve(this.lastRecordingBlob);
          };
          this._recordingStopResolvers.push(finish);
          try { this.mediaRecorder.stop(); } catch (e) { finish(); }
          this.isRecordingVoice = false;
          setTimeout(finish, timeoutMs);
        });
      }
      if (!this.lastRecordingBlob && this.recordedChunks.length && typeof Blob !== "undefined") {
        this.lastRecordingBlob = new Blob(this.recordedChunks, { type: this.lastRecordingMimeType || "audio/webm" });
      }
      return Promise.resolve(this.lastRecordingBlob);
    }

    async decodeBlobToPcm(blob) {
      if (!blob || typeof blob.arrayBuffer !== "function") return null;
      try {
        const ctx = this.ensureAudioContext();
        const arrayBuf = await blob.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        const chCount = Math.min(2, decoded.numberOfChannels || 1);
        const channels = [];
        for (let c = 0; c < chCount; c++) {
          channels.push(new Float32Array(decoded.getChannelData(c)));
        }
        return {
          channels,
          sampleRate: decoded.sampleRate || 44100,
          durationSec: decoded.duration || (decoded.length / (decoded.sampleRate || 44100))
        };
      } catch (e) {
        return null;
      }
    }

    async decodeLastRecordingPcm() {
      const blob = await this.ensureRecordingFinalized();
      return this.decodeBlobToPcm(blob);
    }

    /**
     * Renders the last recorded singing take (alone or mixed with the song's piano accompaniment)
     * into a universal 16-bit PCM WAV Blob (with raw Blob fallback if codec decoding is unavailable).
     */
    async exportLastRecordingWav(options = {}) {
      const blob = await this.ensureRecordingFinalized();
      if (!blob) {
        return { ok: false, error: "No recorded singing take available yet." };
      }

      const mode = options.mode === "mix" ? "mix" : "voice";
      const semitones = typeof options.semitones === "number" && isFinite(options.semitones)
        ? Math.max(-12, Math.min(12, Math.round(options.semitones)))
        : 0;
      const baseTitle = options.filenameBase || (options.parsedSong && options.parsedSong.title) || "vocal-recording";
      const shiftTag = semitones !== 0 ? `${semitones > 0 ? "+" : ""}${semitones}st` : "";
      const suffix = [mode === "mix" ? "mix" : "vocals", shiftTag].filter(Boolean).join("-");

      const decoded = await this.decodeLastRecordingPcm();
      if (decoded && decoded.channels && decoded.channels.length) {
        const sr = decoded.sampleRate || 44100;
        let voiceChannels = decoded.channels;

        if (semitones !== 0 && VocalExpression && typeof VocalExpression.pitchShiftPcmOLA === "function") {
          voiceChannels = voiceChannels.map(ch => VocalExpression.pitchShiftPcmOLA(ch, semitones, sr));
        }

        let finalChannels = voiceChannels;
        if (mode === "mix" && options.parsedSong) {
          const backingMono = synthesizeBackingTrackPcm(options.parsedSong, {
            sampleRate: sr,
            bpm: Math.max(40, options.bpm || options.parsedSong.tempo || 96),
            startBeat: typeof options.startBeat === "number" ? options.startBeat : 0,
            endBeat: typeof options.endBeat === "number" ? options.endBeat : (options.parsedSong.totalBeats || 0),
            semitones,
            detuneCents: options.detuneCents || 0,
            a4Hz: options.a4Hz || 440,
            backingVolume: typeof options.backingVolume === "number" ? options.backingVolume : this.backingVolume,
            minLengthSamples: voiceChannels[0].length
          });
          finalChannels = mixVoiceAndBackingPcm(voiceChannels, backingMono, {
            voiceGain: typeof options.voiceGain === "number" ? options.voiceGain : 1.0,
            backingGain: 1.0
          });
        } else {
          // Gentle anti-clip normalization on isolated vocal export
          finalChannels = mixVoiceAndBackingPcm(voiceChannels, null, {
            voiceGain: typeof options.voiceGain === "number" ? options.voiceGain : 1.0
          });
        }

        const wavBuffer = encodePcmToWav(finalChannels, sr);
        const wavBlob = typeof Blob !== "undefined" ? new Blob([wavBuffer], { type: "audio/wav" }) : null;
        const filename = sanitizeDownloadFilename(baseTitle, suffix, "wav");
        return {
          ok: true,
          blob: wavBlob,
          buffer: wavBuffer,
          filename,
          mimeType: "audio/wav",
          format: "wav",
          sampleRate: sr,
          durationSec: finalChannels[0].length / sr,
          sizeBytes: wavBuffer.byteLength
        };
      }

      // Fallback: download the raw recorded MediaRecorder blob cleanly if decodeAudioData isn't available
      const mime = blob.type || this.lastRecordingMimeType || "audio/webm";
      const rawExt = mime.includes("ogg") ? "ogg" : (mime.includes("mp4") || mime.includes("m4a") ? "m4a" : "webm");
      const filename = sanitizeDownloadFilename(baseTitle, mode === "mix" ? "vocals-raw" : "vocals", rawExt);
      return {
        ok: true,
        blob,
        buffer: null,
        filename,
        mimeType: mime,
        format: "raw",
        sampleRate: null,
        durationSec: null,
        sizeBytes: blob.size || 0
      };
    }

    /**
     * Exports and triggers a browser file download for the user's current recorded singing track.
     */
    async downloadLastRecording(options = {}) {
      const exported = await this.exportLastRecordingWav(options);
      if (!exported.ok || !exported.blob) return exported;

      if (typeof document !== "undefined" && typeof URL !== "undefined" && URL.createObjectURL) {
        const url = URL.createObjectURL(exported.blob);
        try {
          const a = document.createElement("a");
          a.href = url;
          a.download = exported.filename;
          a.style.display = "none";
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        } finally {
          setTimeout(() => {
            try { URL.revokeObjectURL(url); } catch (e) {}
          }, 1500);
        }
      }
      return exported;
    }

    stopMultiTrackPlayback() {
      if (this.activeMultiTrackSources && this.activeMultiTrackSources.length) {
        this.activeMultiTrackSources.forEach(entry => {
          try { entry.src.stop(); } catch (e) {}
          try { entry.src.disconnect(); } catch (e) {}
          try { if (entry.gain) entry.gain.disconnect(); } catch (e) {}
          try { if (entry.panner) entry.panner.disconnect(); } catch (e) {}
        });
        this.activeMultiTrackSources = [];
      }
    }

    stopVoicePlayback() {
      this.stopMultiTrackPlayback();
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

    /**
     * Plays a pre-rendered stereo Float32Array PCM mix through a single sample-accurate
     * Web Audio BufferSource (zero setTimeout jitter, bit-for-bit identical to WAV export!).
     */
    playStereoPcmBuffer(left, right, sampleRate = 44100, options = {}) {
      if (!options.keepRecording) {
        if (this.isRecordingVoice) this.stopVoiceRecording();
      }
      this.stopVoicePlayback();
      if (!left || !left.length) return { ok: false, durationSec: 0 };

      const ctx = this.ensureAudioContext();
      const outBus = this.synthLimiter || ctx.destination;
      const sr = Math.max(8000, Math.round(sampleRate || ctx.sampleRate || 44100));
      const isStereo = Boolean(right && right.length === left.length);
      const audioBuf = ctx.createBuffer(isStereo ? 2 : 1, left.length, sr);
      audioBuf.copyToChannel(left, 0);
      if (isStereo) audioBuf.copyToChannel(right, 1);

      const src = ctx.createBufferSource();
      src.buffer = audioBuf;
      src.connect(outBus);

      const entry = { src, gain: null, panner: null, trackId: "__master_mix__" };
      this.activeMultiTrackSources.push(entry);
      src.onended = () => {
        const idx = this.activeMultiTrackSources.indexOf(entry);
        if (idx >= 0) this.activeMultiTrackSources.splice(idx, 1);
        try { src.disconnect(); } catch (e) {}
      };
      src.start(ctx.currentTime + 0.02);
      return { ok: true, durationSec: left.length / sr };
    }

    /**
     * Plays back multiple recorded vocal tracks simultaneously in tight Web Audio sync.
     * When `VocalMultiTrack.renderMultiTrackMix` is available, plays the EXACT same
     * rendered stereo PCM sample that Download (.wav) exports (zero jitter, 100% parity!).
     */
    async playMultiTrackMix(tracks, parsedSong = null, options = {}) {
      if (!options.keepRecording) {
        if (this.isRecordingVoice) this.stopVoiceRecording();
      }
      this.stopVoicePlayback();

      const list = Array.isArray(tracks) ? tracks.filter(Boolean) : [];
      if (!list.length) return { ok: false, startedCount: 0, maxDurationSec: 0 };

      const ctx = this.ensureAudioContext();
      const outBus = this.synthLimiter || ctx.destination;
      const mtApi = options.multiTrackApi || (typeof window !== "undefined" && window.VocalStudioModules && window.VocalStudioModules.VocalMultiTrack) || null;

      // Ensure PCM is decoded for every track before rendering/scheduling
      const prepared = [];
      for (let i = 0; i < list.length; i++) {
        const trk = list[i];
        let channels = trk.pcmChannels;
        let sr = trk.sampleRate || ctx.sampleRate || 44100;
        if ((!channels || !channels.length) && trk.blob) {
          const decoded = await this.decodeBlobToPcm(trk.blob);
          if (decoded && decoded.channels && decoded.channels.length) {
            channels = decoded.channels;
            sr = decoded.sampleRate || sr;
            trk.pcmChannels = channels;
            trk.sampleRate = sr;
            trk.durationSec = decoded.durationSec;
          }
        }
        if (channels && channels.length && channels[0] && channels[0].length) {
          prepared.push({ trk, channels, sr });
        }
      }

      if (!prepared.length) return { ok: false, startedCount: 0, maxDurationSec: 0 };

      // Unified sample-accurate master render path (guarantees Play All + Piano === Download WAV!)
      if (options.renderedMix && options.renderedMix.left && options.renderedMix.left.length) {
        const rm = options.renderedMix;
        this.lastRenderedMultiTrackMix = rm;
        const played = this.playStereoPcmBuffer(rm.left, rm.right, rm.sampleRate, { keepRecording: options.keepRecording });
        return { ok: played.ok, startedCount: rm.activeTrackCount || prepared.length, maxDurationSec: rm.durationSec, renderedMix: rm };
      }

      if (mtApi && typeof mtApi.renderMultiTrackMix === "function") {
        const rendered = mtApi.renderMultiTrackMix(prepared.map(p => p.trk), parsedSong, {
          ...options,
          backingVolume: options.backingVolume !== undefined ? options.backingVolume : this.backingVolume,
          synthVolume: options.synthVolume !== undefined ? options.synthVolume : this.synthVolume
        });
        if (rendered && rendered.ok && rendered.left && rendered.left.length) {
          this.lastRenderedMultiTrackMix = rendered;
          const played = this.playStereoPcmBuffer(rendered.left, rendered.right, rendered.sampleRate, { keepRecording: options.keepRecording });
          return { ok: played.ok, startedCount: rendered.activeTrackCount || prepared.length, maxDurationSec: rendered.durationSec, renderedMix: rendered };
        }
      }

      const startAt = ctx.currentTime + 0.04;
      let maxDurationSec = 0;

      prepared.forEach(({ trk, channels, sr }) => {
        let chL = null;
        let chR = null;
        let isStereo = false;
        let startDelaySec = 0;

        if (mtApi && typeof mtApi.renderProcessedTrackPcm === "function") {
          const rendered = mtApi.renderProcessedTrackPcm(trk, sr, { bakePositiveOffset: false });
          if (rendered && rendered.left && rendered.left.length) {
            chL = rendered.left;
            chR = rendered.right;
            isStereo = rendered.isStereo;
            startDelaySec = rendered.startDelaySec || 0;
          }
        }

        if (!chL) {
          const shift = typeof trk.pitchShift === "number" && isFinite(trk.pitchShift)
            ? Math.max(-12, Math.min(12, Math.round(trk.pitchShift)))
            : 0;
          chL = channels[0];
          chR = channels.length > 1 ? channels[1] : chL;
          isStereo = (chR !== chL);
          if (shift !== 0 && VocalExpression && typeof VocalExpression.pitchShiftPcmOLA === "function") {
            chL = VocalExpression.pitchShiftPcmOLA(chL, shift, sr);
            chR = isStereo ? VocalExpression.pitchShiftPcmOLA(chR, shift, sr) : chL;
          }
          const offsetSec = (Number(trk.offsetMs) || 0) / 1000;
          if (offsetSec > 0) {
            startDelaySec = offsetSec;
          } else if (offsetSec < 0) {
            const trim = Math.min(chL.length, Math.round(Math.abs(offsetSec) * sr));
            chL = chL.subarray(trim);
            chR = isStereo ? chR.subarray(trim) : chL;
          }
        }

        if (!chL || !chL.length) return;

        const chCount = isStereo ? 2 : 1;
        const frameLen = chL.length;
        const audioBuf = ctx.createBuffer(chCount, frameLen, sr);
        audioBuf.copyToChannel(chL, 0);
        if (isStereo) audioBuf.copyToChannel(chR, 1);

        const src = ctx.createBufferSource();
        src.buffer = audioBuf;

        const gainNode = ctx.createGain();
        const vol = typeof trk.volume === "number" && isFinite(trk.volume) ? Math.max(0, Math.min(1.5, trk.volume)) : 1.0;
        gainNode.gain.value = vol;

        let panner = null;
        if (typeof ctx.createStereoPanner === "function") {
          panner = ctx.createStereoPanner();
          panner.pan.value = typeof trk.pan === "number" && isFinite(trk.pan) ? Math.max(-1, Math.min(1, trk.pan)) : 0;
          src.connect(gainNode);
          gainNode.connect(panner);
          panner.connect(outBus);
        } else {
          src.connect(gainNode);
          gainNode.connect(outBus);
        }

        const entry = { src, gain: gainNode, panner, trackId: trk.id };
        this.activeMultiTrackSources.push(entry);
        src.onended = () => {
          const idx = this.activeMultiTrackSources.indexOf(entry);
          if (idx >= 0) this.activeMultiTrackSources.splice(idx, 1);
          try { src.disconnect(); gainNode.disconnect(); if (panner) panner.disconnect(); } catch (e) {}
        };
        src.start(startAt + startDelaySec);
        maxDurationSec = Math.max(maxDurationSec, startDelaySec + frameLen / sr);
      });

      if (options.includeBacking && parsedSong && Array.isArray(parsedSong.accompaniment)) {
        const backingTiming = options.backingTiming || {};
        const backingTempoScale = Math.max(0.65, Math.min(1.5, Number(
          options.backingTempoScale !== undefined ? options.backingTempoScale : (backingTiming.tempoScale || 1.0)
        ) || 1.0));
        const backingOffsetMs = Math.round(Number(
          options.backingOffsetMs !== undefined ? options.backingOffsetMs : (backingTiming.offsetMs || 0)
        ) || 0);
        const bpm = Math.max(30, (options.bpm || parsedSong.tempo || 96) * backingTempoScale);
        const startBeat = typeof options.startBeat === "number" ? options.startBeat : 0;
        const endBeat = typeof options.endBeat === "number" ? options.endBeat : (parsedSong.totalBeats || 0);
        const a4Hz = options.a4Hz || 440;
        const detuneCents = options.detuneCents || 0;
        const backingSemitones = typeof options.backingSemitones === "number" ? options.backingSemitones : 0;
        const msPerBeat = 60000 / bpm;

        parsedSong.accompaniment.forEach(ev => {
          if (ev.onsetBeat < startBeat - 0.01 || (endBeat > startBeat && ev.onsetBeat > endBeat + 0.05)) return;
          const rawDelayMs = Math.round((ev.onsetBeat - startBeat) * msPerBeat) + backingOffsetMs + 40;
          if (rawDelayMs < -120) return; // Chord already passed due to negative backing offset
          const delayMs = Math.max(0, rawDelayMs);
          const durSec = Math.max(0.22, (ev.beats * 60) / bpm * 0.92);
          const shiftedMidis = ev.midis.map(m => m + backingSemitones);
          const tId = setTimeout(() => {
            this.playAccompanimentChord(shiftedMidis, durSec, { a4Hz, detuneCents });
          }, delayMs);
          this.backingReplayTimers.push(tId);
        });
      }

      return { ok: true, startedCount: prepared.length, maxDurationSec };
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
      const needsChannelRoute = (this.selectedChannelMode && this.selectedChannelMode !== "stereo");
      if ((semitones !== 0 || needsChannelRoute) && this.lastRecordingBlob) {
        try {
          const ctx = this.ensureAudioContext();
          const arrayBuf = await this.lastRecordingBlob.arrayBuffer();
          const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
          const chCount = Math.min(2, decoded.numberOfChannels || 1);
          const playBuf = ctx.createBuffer(chCount, decoded.length, decoded.sampleRate);
          for (let c = 0; c < chCount; c++) {
            const inputData = decoded.getChannelData(c);
            const processed = (semitones !== 0 && VocalExpression && typeof VocalExpression.pitchShiftPcmOLA === "function")
              ? VocalExpression.pitchShiftPcmOLA(inputData, semitones, decoded.sampleRate)
              : inputData;
            playBuf.copyToChannel(processed, c);
          }
          const src = ctx.createBufferSource();
          src.buffer = playBuf;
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
     * Routes reference synth & playback output to a chosen speaker / VoiceMeeter VAIO device via `setSinkId`
     * and reports the actual exposed hardware channel count honestly.
     */
    async setOutputDevice(deviceId) {
      this.selectedOutputId = deviceId || "";
      const ctx = this.ensureAudioContext();
      let routedVia = "default";

      try {
        if (typeof ctx.setSinkId === "function") {
          await ctx.setSinkId(this.selectedOutputId);
          if (this.isUsingMediaStreamBridge) {
            this.isUsingMediaStreamBridge = false;
            if (this.sinkBridgeAudioEl) {
              try { this.sinkBridgeAudioEl.pause(); } catch (e) {}
            }
          }
          routedVia = "AudioContext.setSinkId";
        } else if (typeof Audio !== "undefined" && typeof ctx.createMediaStreamDestination === "function") {
          if (!this.selectedOutputId) {
            this.isUsingMediaStreamBridge = false;
            if (this.sinkBridgeAudioEl) {
              try { this.sinkBridgeAudioEl.pause(); } catch (e) {}
            }
            routedVia = "default";
          } else {
            if (!this.mediaStreamDest) {
              this.mediaStreamDest = ctx.createMediaStreamDestination();
            }
            if (!this.sinkBridgeAudioEl) {
              this.sinkBridgeAudioEl = new Audio();
              this.sinkBridgeAudioEl.autoplay = true;
            }
            if (this.sinkBridgeAudioEl.srcObject !== this.mediaStreamDest.stream) {
              this.sinkBridgeAudioEl.srcObject = this.mediaStreamDest.stream;
            }
            if (typeof this.sinkBridgeAudioEl.setSinkId === "function") {
              await this.sinkBridgeAudioEl.setSinkId(this.selectedOutputId);
              this.isUsingMediaStreamBridge = true;
              await this.sinkBridgeAudioEl.play().catch(() => {});
              routedVia = "HTMLAudioElement.setSinkId";
            }
          }
        }
      } catch (e) {
        routedVia = "fallback";
      }

      this.setupOutputChannelRouter();
      const chInfo = computeVocalChannelGains(this.selectedChannelMode, this.hardwareChannelCount);
      return {
        deviceId: this.selectedOutputId,
        routedVia,
        channelMode: this.selectedChannelMode,
        maxChannelCount: this.hardwareChannelCount,
        exceedsHardware: chInfo.exceedsHardware,
        channelSummary: chInfo.exceedsHardware
          ? `${this.hardwareChannelCount} HW Ch • ${chInfo.shortLabel} → ${this.hardwareChannelCount}ch`
          : `${this.hardwareChannelCount} HW Ch • ${chInfo.shortLabel}`
      };
    }

    setOutputChannelMode(channelMode = "stereo") {
      this.selectedChannelMode = String(channelMode || "stereo").toLowerCase();
      if (this.audioCtx) {
        this.setupOutputChannelRouter();
      }
      const maxHwCh = Math.max(2, Math.min(32, (this.audioCtx && this.audioCtx.destination && this.audioCtx.destination.maxChannelCount) || this.hardwareChannelCount || 2));
      this.hardwareChannelCount = maxHwCh;
      const chInfo = computeVocalChannelGains(this.selectedChannelMode, maxHwCh);
      return {
        channelMode: this.selectedChannelMode,
        shortLabel: chInfo.shortLabel,
        label: chInfo.label,
        maxChannelCount: maxHwCh,
        exceedsHardware: chInfo.exceedsHardware,
        channelSummary: chInfo.exceedsHardware
          ? `${maxHwCh} HW Ch • ${chInfo.shortLabel} → ${maxHwCh}ch`
          : `${maxHwCh} HW Ch • ${chInfo.shortLabel}`
      };
    }

    playTestOutputChime() {
      try {
        this.ensureAudioContext();
        const notes = [60, 64, 67];
        notes.forEach((midi, idx) => {
          setTimeout(() => {
            this.playReferenceNote(midi, 0.34, { gain: 0.3 });
          }, idx * 115);
        });
        return true;
      } catch (e) {
        return false;
      }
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

  /**
   * Produces a clean, cross-platform filename such as `belly-belly-belly-mix.wav`.
   */
  function sanitizeDownloadFilename(baseName, suffix = "vocals", ext = "wav") {
    const slug = String(baseName || "vocal-recording")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "vocal-recording";
    const cleanSuffix = String(suffix || "").replace(/[^a-z0-9+-]+/gi, "-").replace(/^-+|-+$/g, "");
    const cleanExt = String(ext || "wav").replace(/[^a-z0-9]/gi, "") || "wav";
    return cleanSuffix ? `${slug}-${cleanSuffix}.${cleanExt}` : `${slug}.${cleanExt}`;
  }

  /**
   * Encodes mono or stereo Float32Array PCM channels into a standard 16-bit RIFF WAVE ArrayBuffer.
   */
  function encodePcmToWav(channelsInput, sampleRate = 44100) {
    const channels = Array.isArray(channelsInput) ? channelsInput : [channelsInput];
    const numChannels = Math.max(1, Math.min(2, channels.length));
    const sr = Math.max(8000, Math.round(Number(sampleRate) || 44100));
    const numFrames = channels[0] ? channels[0].length : 0;
    const bytesPerSample = 2;
    const blockAlign = numChannels * bytesPerSample;
    const byteRate = sr * blockAlign;
    const dataByteLength = numFrames * blockAlign;
    const buffer = new ArrayBuffer(44 + dataByteLength);
    const view = new DataView(buffer);

    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeStr(0, "RIFF");
    view.setUint32(4, 36 + dataByteLength, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true); // PCM chunk size
    view.setUint16(20, 1, true);  // AudioFormat = 1 (PCM)
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sr, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true); // BitsPerSample
    writeStr(36, "data");
    view.setUint32(40, dataByteLength, true);

    let offset = 44;
    for (let i = 0; i < numFrames; i++) {
      for (let c = 0; c < numChannels; c++) {
        const ch = channels[c];
        const raw = (ch && i < ch.length && isFinite(ch[i])) ? ch[i] : 0;
        const clamped = Math.max(-1, Math.min(1, raw));
        const int16 = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
        view.setInt16(offset, int16, true);
        offset += 2;
      }
    }
    return buffer;
  }

  /**
   * Pure-JS offline piano accompaniment synthesizer matching VocalAudioEngine's warm backing chords.
   */
  function synthesizeBackingTrackPcm(parsedSong, options = {}) {
    const sr = Math.max(8000, Math.round(Number(options.sampleRate) || 44100));
    const bpm = Math.max(30, Number(options.bpm) || (parsedSong && parsedSong.tempo) || 96);
    const startBeat = typeof options.startBeat === "number" ? options.startBeat : 0;
    const endBeat = typeof options.endBeat === "number" && options.endBeat > startBeat
      ? options.endBeat
      : ((parsedSong && parsedSong.totalBeats) || 0);
    const semitones = typeof options.semitones === "number" && isFinite(options.semitones) ? Math.round(options.semitones) : 0;
    const detuneCents = typeof options.detuneCents === "number" && isFinite(options.detuneCents) ? options.detuneCents : 0;
    const a4Hz = options.a4Hz || 440;
    const backingVol = typeof options.backingVolume === "number" ? Math.max(0, Math.min(1, options.backingVolume)) : 0.65;
    const synthVol = typeof options.synthVolume === "number" ? Math.max(0, Math.min(1.5, options.synthVolume)) : 1.0;

    const secPerBeat = 60 / bpm;
    const sectionDurationSec = Math.max(0, (endBeat - startBeat) * secPerBeat + 0.6);
    const totalSamples = Math.max(
      Math.round(sectionDurationSec * sr),
      Math.round(Number(options.minLengthSamples) || 0)
    );
    const out = new Float32Array(totalSamples);
    if (!parsedSong || !Array.isArray(parsedSong.accompaniment) || backingVol <= 0.01 || synthVol <= 0.01) {
      return out;
    }

    const twoPi = Math.PI * 2;
    const detuneMult = Math.pow(2, detuneCents / 1200);

    parsedSong.accompaniment.forEach(ev => {
      if (!ev || !Array.isArray(ev.midis) || !ev.midis.length) return;
      if (ev.onsetBeat < startBeat - 0.01 || (endBeat > startBeat && ev.onsetBeat > endBeat + 0.05)) return;

      const onsetSec = Math.max(0, (ev.onsetBeat - startBeat) * secPerBeat);
      const durSec = Math.max(0.18, Math.min(4.5, (ev.beats || 1) * secPerBeat * 0.92));
      const perVoicePeak = Math.min(0.20, (0.24 * backingVol) / Math.sqrt(ev.midis.length)) * synthVol;

      ev.midis.forEach((rawMidi, idx) => {
        const midi = rawMidi + semitones;
        const baseFreq = VocalTheory && typeof VocalTheory.midiToFreq === "function"
          ? VocalTheory.midiToFreq(midi, a4Hz)
          : a4Hz * Math.pow(2, (midi - 69) / 12);
        const freq = baseFreq * detuneMult;
        if (!freq || !isFinite(freq)) return;

        const startIdx = Math.floor((onsetSec + idx * 0.009) * sr);
        const noteSamples = Math.floor(durSec * sr);
        const attackSamples = Math.max(1, Math.floor(0.018 * sr));
        const releaseStart = Math.floor(noteSamples * 0.72);
        const releaseLen = Math.max(1, noteSamples - releaseStart);

        for (let n = 0; n < noteSamples; n++) {
          const outIdx = startIdx + n;
          if (outIdx < 0 || outIdx >= totalSamples) continue;
          const t = n / sr;
          let env;
          if (n < attackSamples) {
            env = n / attackSamples;
          } else if (n < releaseStart) {
            const decayFrac = (n - attackSamples) / Math.max(1, releaseStart - attackSamples);
            env = 1.0 * Math.pow(0.42, decayFrac);
          } else {
            const relFrac = (n - releaseStart) / releaseLen;
            env = 0.42 * (1 - relFrac);
          }
          const sample = (Math.sin(twoPi * freq * t) + 0.12 * Math.sin(twoPi * freq * 2 * t)) * env * perVoicePeak;
          out[outIdx] += sample;
        }
      });
    });

    return out;
  }

  /**
   * Mixes recorded vocal channels with an optional mono piano backing track, applying soft-clip headroom protection.
   */
  function mixVoiceAndBackingPcm(voiceChannelsInput, backingMono = null, options = {}) {
    const voiceChannels = Array.isArray(voiceChannelsInput) ? voiceChannelsInput : [voiceChannelsInput];
    const numCh = Math.max(1, Math.min(2, voiceChannels.length));
    const voiceLen = voiceChannels[0] ? voiceChannels[0].length : 0;
    const backingLen = backingMono ? backingMono.length : 0;
    const outLen = Math.max(voiceLen, backingLen);
    const voiceGain = typeof options.voiceGain === "number" ? options.voiceGain : 1.0;
    const backingGain = typeof options.backingGain === "number" ? options.backingGain : 1.0;

    const mixed = [];
    let peak = 0;

    for (let c = 0; c < numCh; c++) {
      const vCh = voiceChannels[c] || voiceChannels[0];
      const buf = new Float32Array(outLen);
      for (let i = 0; i < outLen; i++) {
        const v = (vCh && i < vCh.length) ? vCh[i] * voiceGain : 0;
        const b = (backingMono && i < backingLen) ? backingMono[i] * backingGain : 0;
        const sum = v + b;
        buf[i] = sum;
        const abs = Math.abs(sum);
        if (abs > peak) peak = abs;
      }
      mixed.push(buf);
    }

    // Smooth headroom protection if peak exceeds 0.94
    if (peak > 0.94) {
      const scale = 0.92 / peak;
      for (let c = 0; c < numCh; c++) {
        const buf = mixed[c];
        for (let i = 0; i < outLen; i++) {
          buf[i] = Math.tanh(buf[i] * scale * 1.15) / Math.tanh(1.15);
        }
      }
    }

    return mixed;
  }

  // ============================================================================
  // SELF-CONTAINED MULTI-CHANNEL AUDIO OUTPUT ROUTING MATRIX
  // ============================================================================
  const VOCAL_OUTPUT_CHANNEL_MODES = {
    stereo: { id: "stereo", label: "🔊 Stereo (Ch 1+2 Both)", shortLabel: "Ch 1+2", channels: [1, 2] },
    ch1: { id: "ch1", label: "◀️ Channel 1 Only (Left / Out 1)", shortLabel: "Ch 1 (L)", channels: [1] },
    ch2: { id: "ch2", label: "▶️ Channel 2 Only (Right / Out 2)", shortLabel: "Ch 2 (R)", channels: [2] },
    mono: { id: "mono", label: "⏺️ Mono Sum (Ch 1+2 Equal)", shortLabel: "Mono 1+2", channels: [1, 2] },
    ch3_4: { id: "ch3_4", label: "🎛️ Channels 3+4 (Aux Pair 2)", shortLabel: "Ch 3+4", channels: [3, 4] },
    ch5_6: { id: "ch5_6", label: "🎛️ Channels 5+6 (Aux Pair 3)", shortLabel: "Ch 5+6", channels: [5, 6] },
    ch7_8: { id: "ch7_8", label: "🎛️ Channels 7+8 (Aux Pair 4)", shortLabel: "Ch 7+8", channels: [7, 8] },
    ch3: { id: "ch3", label: "3️⃣ Channel 3 Only (Out 3)", shortLabel: "Ch 3", channels: [3] },
    ch4: { id: "ch4", label: "4️⃣ Channel 4 Only (Out 4)", shortLabel: "Ch 4", channels: [4] },
    ch5: { id: "ch5", label: "5️⃣ Channel 5 Only (Out 5)", shortLabel: "Ch 5", channels: [5] },
    ch6: { id: "ch6", label: "6️⃣ Channel 6 Only (Out 6)", shortLabel: "Ch 6", channels: [6] },
    ch7: { id: "ch7", label: "7️⃣ Channel 7 Only (Out 7)", shortLabel: "Ch 7", channels: [7] },
    ch8: { id: "ch8", label: "8️⃣ Channel 8 Only (Out 8)", shortLabel: "Ch 8", channels: [8] },
    all_multi: { id: "all_multi", label: "📡 All Hardware Channels (1..N)", shortLabel: "All Ch", channels: [1, 2] }
  };

  function getVocalChannelOptions(maxChannelCount = 2) {
    const hwMax = Math.max(2, Math.min(32, parseInt(maxChannelCount, 10) || 2));
    const list = Object.keys(VOCAL_OUTPUT_CHANNEL_MODES).map(k => {
      const m = VOCAL_OUTPUT_CHANNEL_MODES[k];
      const maxReq = Math.max(...m.channels);
      return {
        ...m,
        group: ["stereo", "ch1", "ch2", "mono"].includes(k) ? "primary" : "multi",
        isHardwareNative: k === "all_multi" ? true : maxReq <= hwMax
      };
    });
    for (let ch = 9; ch <= hwMax; ch += 2) {
      if (ch + 1 <= hwMax) {
        list.push({
          id: `ch${ch}_${ch + 1}`,
          label: `🎛️ Channels ${ch}+${ch + 1} (Aux Pair)`,
          shortLabel: `Ch ${ch}+${ch + 1}`,
          channels: [ch, ch + 1],
          group: "multi",
          isHardwareNative: true
        });
      }
    }
    for (let ch = 9; ch <= hwMax; ch++) {
      list.push({
        id: `ch${ch}`,
        label: `🎛️ Channel ${ch} Only (Out ${ch})`,
        shortLabel: `Ch ${ch}`,
        channels: [ch],
        group: "multi",
        isHardwareNative: true
      });
    }
    return list;
  }

  function computeVocalChannelGains(channelMode = "stereo", hardwareChannelCount = 2) {
    const modeStr = String(channelMode || "stereo").toLowerCase();
    const hwCount = Math.max(2, Math.min(32, parseInt(hardwareChannelCount, 10) || 2));
    let targetChannels = [1, 2];

    if (modeStr === "ch1") targetChannels = [1];
    else if (modeStr === "ch2") targetChannels = [2];
    else if (modeStr === "stereo" || modeStr === "mono") targetChannels = [1, 2];
    else if (modeStr === "all_multi") targetChannels = Array.from({ length: hwCount }, (_, i) => i + 1);
    else {
      const pairMatch = modeStr.match(/^ch(\d+)_(\d+)$/);
      const singleMatch = modeStr.match(/^ch(\d+)$/);
      if (pairMatch) targetChannels = [parseInt(pairMatch[1], 10), parseInt(pairMatch[2], 10)];
      else if (singleMatch) targetChannels = [parseInt(singleMatch[1], 10)];
    }

    const maxTarget = Math.max(...targetChannels, 2);
    const activeChannelCount = Math.min(32, Math.max(hwCount, maxTarget));
    const leftBusGains = new Array(activeChannelCount).fill(0);
    const rightBusGains = new Array(activeChannelCount).fill(0);

    if (modeStr === "stereo") {
      leftBusGains[0] = 1.0;
      rightBusGains[1] = 1.0;
    } else if (modeStr === "mono") {
      leftBusGains[0] = 0.7; rightBusGains[0] = 0.7;
      leftBusGains[1] = 0.7; rightBusGains[1] = 0.7;
    } else if (modeStr === "all_multi") {
      for (let i = 0; i < activeChannelCount; i++) {
        if (i % 2 === 0) { leftBusGains[i] = 0.85; rightBusGains[i] = 0.35; }
        else { leftBusGains[i] = 0.35; rightBusGains[i] = 0.85; }
      }
    } else if (targetChannels.length === 2) {
      leftBusGains[targetChannels[0] - 1] = 1.0;
      rightBusGains[targetChannels[1] - 1] = 1.0;
    } else if (targetChannels.length === 1) {
      leftBusGains[targetChannels[0] - 1] = 0.85;
      rightBusGains[targetChannels[0] - 1] = 0.85;
    }

    const info = VOCAL_OUTPUT_CHANNEL_MODES[modeStr] || {
      id: modeStr,
      label: `Channels ${targetChannels.join("+")}`,
      shortLabel: `Ch ${targetChannels.join("+")}`
    };

    return {
      channelMode: modeStr,
      activeChannelCount,
      hardwareChannelCount: hwCount,
      targetChannels,
      leftBusGains,
      rightBusGains,
      exceedsHardware: modeStr !== "all_multi" && maxTarget > hwCount,
      shortLabel: info.shortLabel,
      label: info.label
    };
  }

  return {
    VocalAudioEngine,
    VOCAL_OUTPUT_CHANNEL_MODES,
    getVocalChannelOptions,
    computeVocalChannelGains,
    encodePcmToWav,
    synthesizeBackingTrackPcm,
    mixVoiceAndBackingPcm,
    sanitizeDownloadFilename
  };
});
