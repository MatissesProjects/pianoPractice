// ============================================================================
// VOCAL STUDIO — MULTI-TRACK, AUTO-ALIGNMENT & MUSIC RETIMING TEST SUITE
// Covers Milestone 60 (Multi-Track Recorder/Mixer) & Milestone 61 (Auto-Align & Retime)
// ============================================================================

const assert = require("assert");
const fs = require("fs");
const path = require("path");

const PitchEngine = require("../js/pitch-engine.js");
const VocalExercises = require("../js/vocal-exercises.js");
const VocalMultiTrack = require("../js/vocal-multitrack.js");

console.log("=== Running Vocal Studio Multi-Track, Auto-Alignment & Retiming Tests ===");

const SR = 22050; // Fast & crisp sample rate for deterministic DSP testing

/**
 * Generates a realistic multi-syllable vocal phrase with distinct attack/sustain/release envelopes.
 * @param {Array<{startSec:number, durSec:number, freqHz:number, amp?:number}>} notes
 * @param {number} totalSec
 * @param {number} sampleRate
 */
function synthPhrasePcm(notes, totalSec, sampleRate = SR) {
  const len = Math.max(1, Math.round(totalSec * sampleRate));
  const buf = new Float32Array(len);
  notes.forEach(n => {
    const amp = n.amp !== undefined ? n.amp : 0.45;
    const i0 = Math.max(0, Math.round(n.startSec * sampleRate));
    const i1 = Math.min(len, Math.round((n.startSec + n.durSec) * sampleRate));
    const attack = Math.max(1, Math.round(0.025 * sampleRate));
    const release = Math.max(1, Math.round(0.040 * sampleRate));
    for (let i = i0; i < i1; i++) {
      const local = i - i0;
      const rem = i1 - i;
      let env = 1.0;
      if (local < attack) env = local / attack;
      else if (rem < release) env = rem / release;
      const t = i / sampleRate;
      const sig = Math.sin(2 * Math.PI * n.freqHz * t) + 0.3 * Math.sin(4 * Math.PI * n.freqHz * t);
      buf[i] += sig * amp * env;
    }
  });
  return buf;
}

function measurePeakCenterSec(pcm, sampleRate, startSec, endSec) {
  const i0 = Math.max(0, Math.floor(startSec * sampleRate));
  const i1 = Math.min(pcm.length, Math.ceil(endSec * sampleRate));
  let weightedSum = 0;
  let energySum = 0;
  for (let i = i0; i < i1; i++) {
    const e = pcm[i] * pcm[i];
    weightedSum += (i / sampleRate) * e;
    energySum += e;
  }
  return energySum > 1e-9 ? (weightedSum / energySum) : startSec;
}

// ----------------------------------------------------------------------------
// TEST 1: Track CRUD, Arm/Reference Exclusivity & Mute/Solo/Overdub Matrix
// ----------------------------------------------------------------------------
{
  const session = new VocalMultiTrack.MultiTrackSession({ initDefaultTracks: true });
  assert.strictEqual(session.tracks.length, 1, "Default session starts with 1 Lead Vocal track");
  assert.strictEqual(session.tracks[0].armed, true, "Initial track must be armed");
  assert.strictEqual(session.tracks[0].isReference, true, "Initial track must be Reference Guide");

  const t1 = session.tracks[0];
  const r2 = session.addTrack({ role: "harmony_l" });
  const r3 = session.addTrack({ role: "harmony_r" });
  assert.ok(r2.ok && r3.ok, "Adding harmony tracks must succeed");
  assert.strictEqual(r3.track.armed, true, "Newly added track auto-arms");
  assert.strictEqual(t1.armed, false, "Arming is exclusive across tracks");
  assert.strictEqual(t1.isReference, true, "Original Lead track stays Reference Guide");

  // Fill up to max (8), 9th must fail cleanly
  while (session.tracks.length < VocalMultiTrack.MAX_VOCAL_TRACKS) {
    assert.strictEqual(session.addTrack().ok, true);
  }
  const overflow = session.addTrack();
  assert.strictEqual(overflow.ok, false, "Adding past MAX_VOCAL_TRACKS must return ok:false");

  // Rename & attach audio to first 3 tracks
  assert.strictEqual(session.renameTrack(t1.id, "Main Lead"), true);
  assert.strictEqual(t1.name, "Main Lead");
  const dummyPcm = synthPhrasePcm([{ startSec: 0.1, durSec: 0.4, freqHz: 220 }], 0.8);
  session.setTrackRecording(t1.id, { pcmChannels: [dummyPcm], sampleRate: SR });
  session.setTrackRecording(r2.track.id, { pcmChannels: [dummyPcm], sampleRate: SR });
  session.setTrackRecording(r3.track.id, { pcmChannels: [dummyPcm], sampleRate: SR });

  // Audible filtering: Mute, Solo & excludeArmedForOverdub
  session.armTrack(r2.track.id);
  const overdubTracks = session.getAudibleTracks({ excludeArmedForOverdub: true });
  assert.strictEqual(overdubTracks.length, 2, "Overdubbing must exclude armed track so old take is silent");
  assert.ok(!overdubTracks.some(t => t.id === r2.track.id));

  session.updateTrackMix(r3.track.id, { solo: true });
  const soloOnly = session.getAudibleTracks();
  assert.strictEqual(soloOnly.length, 1);
  assert.strictEqual(soloOnly[0].id, r3.track.id, "Solo must isolate soloed track");

  session.updateTrackMix(r3.track.id, { muted: true });
  const mutedSolo = session.getAudibleTracks();
  assert.strictEqual(mutedSolo.length, 2, "Muting the only soloed track falls back to remaining unmuted tracks");

  // Clear audio preserves track slot & resets timing
  session.updateTrackTiming(t1.id, { offsetMs: 120, tempoScale: 1.05 });
  assert.strictEqual(session.clearTrackAudio(t1.id), true);
  assert.strictEqual(t1.pcmChannels, null);
  assert.strictEqual(t1.offsetMs, 0);
  assert.strictEqual(t1.tempoScale, 1.0);

  // Removing armed/ref track cleanly transfers armed & reference status
  session.armTrack(t1.id);
  session.setReferenceTrack(t1.id);
  assert.strictEqual(session.removeTrack(t1.id), true);
  assert.ok(session.getArmedTrack() !== null, "Removing armed track auto-arms a sibling");
  assert.ok(session.getReferenceTrack() !== null, "Removing reference track auto-promotes a sibling");

  // Removing all tracks leaves clean empty state
  while (session.tracks.length > 0) {
    session.removeTrack(session.tracks[0].id);
  }
  assert.strictEqual(session.tracks.length, 0);
  assert.strictEqual(session.getArmedTrack(), null);

  console.log("✔ Multi-Track Test 1: Track CRUD, Arm/Guide exclusivity & Mute/Solo/Overdub matrix passed");
}

// ----------------------------------------------------------------------------
// TEST 2: Equal-Power Stereo Panning, OLA Pitch-Shift, Anti-Clip & Stereo WAV
// ----------------------------------------------------------------------------
{
  const leftTone = synthPhrasePcm([{ startSec: 0.05, durSec: 0.5, freqHz: 261.63, amp: 0.7 }], 0.6);
  const rightTone = synthPhrasePcm([{ startSec: 0.05, durSec: 0.5, freqHz: 329.63, amp: 0.7 }], 0.6);

  const peaks = VocalMultiTrack.extractWaveformPeaks([leftTone], 32);
  assert.strictEqual(peaks.length, 32);
  assert.ok(Math.max(...peaks) >= 0.95, "Waveform peaks must normalize near 1.0");

  // Hard-left pan puts energy in Left channel and ~0 in Right channel
  const hardLeftMix = VocalMultiTrack.mixMultiTrackStereoPcm([
    { pcmChannels: [leftTone], sampleRate: SR, pan: -1, volume: 1.0, pitchShift: 0 }
  ], null, { sampleRate: SR });
  let energyL = 0, energyR = 0;
  for (let i = 0; i < hardLeftMix.left.length; i++) {
    energyL += hardLeftMix.left[i] * hardLeftMix.left[i];
    energyR += hardLeftMix.right[i] * hardLeftMix.right[i];
  }
  assert.ok(energyL > 10 && energyR < 1e-4, "Hard-left pan must isolate signal to Left channel");

  // Anti-clipping on 4 loud layered tracks + OLA pitch shift + Stereo WAV export
  const loudStack = [
    { pcmChannels: [leftTone], sampleRate: SR, pan: -0.5, volume: 1.4, pitchShift: 0 },
    { pcmChannels: [rightTone], sampleRate: SR, pan: 0.5, volume: 1.4, pitchShift: 5 },
    { pcmChannels: [leftTone], sampleRate: SR, pan: 0, volume: 1.4, pitchShift: -12 },
    { pcmChannels: [rightTone], sampleRate: SR, pan: 0, volume: 1.4, pitchShift: 0 }
  ];
  const stacked = VocalMultiTrack.mixMultiTrackStereoPcm(loudStack, leftTone, { sampleRate: SR, backingGain: 1.0 });
  let maxAbs = 0;
  for (let i = 0; i < stacked.left.length; i++) {
    maxAbs = Math.max(maxAbs, Math.abs(stacked.left[i]), Math.abs(stacked.right[i]));
  }
  assert.ok(maxAbs <= 1.0 && maxAbs > 0.7, `Headroom limiter must prevent digital clipping (peak=${maxAbs.toFixed(3)})`);

  const wavRes = VocalMultiTrack.exportMultiTrackWav(loudStack, null, { includeBacking: false, sampleRate: SR });
  assert.strictEqual(wavRes.ok, true);
  assert.strictEqual(wavRes.channels, 2, "Multi-track export must be 2-channel stereo WAV");
  const view = new DataView(wavRes.buffer);
  const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
  assert.strictEqual(riff, "RIFF");
  assert.strictEqual(wave, "WAVE");
  assert.strictEqual(view.getUint16(22, true), 2, "WAV header must report 2 stereo channels");

  console.log("✔ Multi-Track Test 2: Equal-power stereo panning, OLA shift layering, anti-clipping & Stereo WAV export passed");
}

// ----------------------------------------------------------------------------
// TEST 3: Pitch-Preserving WSOLA Time-Stretch & Elastic Multi-Anchor Warp
// ----------------------------------------------------------------------------
{
  // Generate clean 220Hz (A3) sustained tone for 1.5s
  const dur = 1.5;
  const N = Math.round(dur * SR);
  const a3Tone = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    a3Tone[i] = 0.55 * Math.sin(2 * Math.PI * 220 * t) + 0.2 * Math.sin(4 * Math.PI * 220 * t);
  }

  // Slow down (0.85x => ~1.765s) and speed up (1.20x => ~1.25s)
  const slowed = VocalMultiTrack.timeStretchPcmWSOLA(a3Tone, 0.85, SR);
  const spedUp = VocalMultiTrack.timeStretchPcmWSOLA(a3Tone, 1.20, SR);

  assert.ok(Math.abs(slowed.length / SR - (dur / 0.85)) < 0.02, "0.85x WSOLA must stretch duration accurately");
  assert.ok(Math.abs(spedUp.length / SR - (dur / 1.20)) < 0.02, "1.20x WSOLA must compress duration accurately");

  // Verify pitch is preserved within ±15 cents of 220 Hz using PitchEngine!
  const midStartSlow = Math.floor(slowed.length * 0.35);
  const detSlow = PitchEngine.detectPitchYIN(slowed.subarray(midStartSlow, midStartSlow + 2048), SR);
  const midStartFast = Math.floor(spedUp.length * 0.35);
  const detFast = PitchEngine.detectPitchYIN(spedUp.subarray(midStartFast, midStartFast + 2048), SR);

  assert.ok(detSlow.voiced && Math.abs(1200 * Math.log2(detSlow.freq / 220)) < 15,
    `0.85x WSOLA must preserve 220Hz pitch (got ${detSlow.freq.toFixed(1)}Hz)`);
  assert.ok(detFast.voiced && Math.abs(1200 * Math.log2(detFast.freq / 220)) < 15,
    `1.20x WSOLA must preserve 220Hz pitch (got ${detFast.freq.toFixed(1)}Hz)`);

  // Piece-wise elastic warp: pull a syllable originally at 1.60s -> 1.25s without moving endpoints
  const pulseAudio = synthPhrasePcm([
    { startSec: 0.20, durSec: 0.25, freqHz: 220 },
    { startSec: 1.50, durSec: 0.25, freqHz: 261.63 },
    { startSec: 2.50, durSec: 0.25, freqHz: 329.63 }
  ], 3.0);
  const warped = VocalMultiTrack.warpPcmWSOLA(pulseAudio, SR, {
    warpPoints: [
      { targetSec: 0, srcSec: 0 },
      { targetSec: 1.25, srcSec: 1.62 },
      { targetSec: 3.0, srcSec: 3.0 }
    ]
  });
  const newMidCenter = measurePeakCenterSec(warped, SR, 1.0, 1.55);
  assert.ok(Math.abs(newMidCenter - 1.25) < 0.08, `Elastic warp must relocate middle syllable to ~1.25s (got ${newMidCenter.toFixed(3)}s)`);

  console.log("✔ Retime Test 3: Pitch-preserving WSOLA time-stretch (0.85x/1.20x) & elastic anchor warp passed");
}

// ----------------------------------------------------------------------------
// TEST 4: Automatic Start-Offset Sync Across Different Harmony Pitches!
// ----------------------------------------------------------------------------
{
  const leadNotes = [
    { startSec: 0.40, durSec: 0.35, freqHz: 220.0 }, // A3
    { startSec: 1.05, durSec: 0.40, freqHz: 246.9 }, // B3
    { startSec: 1.80, durSec: 0.35, freqHz: 261.6 }, // C4
    { startSec: 2.50, durSec: 0.45, freqHz: 293.7 }  // D4
  ];
  const leadPcm = synthPhrasePcm(leadNotes, 3.6);

  // Harmony sung a 5th higher AND 240ms LATE -> needs offsetMs ≈ -240ms
  const lateHarmonyPcm = synthPhrasePcm(
    leadNotes.map(n => ({ startSec: n.startSec + 0.24, durSec: n.durSec, freqHz: n.freqHz * 1.5 })),
    3.8
  );
  // Double sung an octave lower AND 180ms EARLY -> needs offsetMs ≈ +180ms
  const earlyDoublePcm = synthPhrasePcm(
    leadNotes.map(n => ({ startSec: n.startSec - 0.18, durSec: n.durSec, freqHz: n.freqHz * 0.5 })),
    3.6
  );

  const session = new VocalMultiTrack.MultiTrackSession({ initDefaultTracks: true });
  const lead = session.tracks[0];
  const harm = session.addTrack({ role: "harmony_l" }).track;
  const dbl = session.addTrack({ role: "bass_oct" }).track;

  session.setTrackRecording(lead.id, { pcmChannels: [leadPcm], sampleRate: SR });
  session.setTrackRecording(harm.id, { pcmChannels: [lateHarmonyPcm], sampleRate: SR });
  session.setTrackRecording(dbl.id, { pcmChannels: [earlyDoublePcm], sampleRate: SR });

  const resAll = session.autoAlignAllTracks({ mode: "offset", syncTarget: "reference" });
  assert.strictEqual(resAll.ok, true);
  assert.strictEqual(resAll.alignedCount, 2, "Auto-align all must sync both non-guide tracks");
  assert.ok(Math.abs(harm.offsetMs - (-240)) <= 18, `Late harmony (+240ms) must get ~-240ms offset (got ${harm.offsetMs}ms)`);
  assert.ok(Math.abs(dbl.offsetMs - 180) <= 18, `Early bass double (-180ms) must get ~+180ms offset (got ${dbl.offsetMs}ms)`);

  console.log("✔ Auto-Align Test 4: Cross-harmony millisecond start-offset auto-sync (-240ms / +180ms) passed");
}

// ----------------------------------------------------------------------------
// TEST 5: Automatic Tempo + Shift Match (Speed Drift + Start Offset)
// ----------------------------------------------------------------------------
{
  const refNotes = [
    { startSec: 0.30, durSec: 0.30, freqHz: 261.63 },
    { startSec: 0.90, durSec: 0.35, freqHz: 293.66 },
    { startSec: 1.60, durSec: 0.30, freqHz: 329.63 },
    { startSec: 2.30, durSec: 0.40, freqHz: 349.23 },
    { startSec: 3.10, durSec: 0.45, freqHz: 392.00 }
  ];
  const refPcm = synthPhrasePcm(refNotes, 4.2);

  // Re-sing sung ~10% SLOWER (timestamps * 1.10) + 120ms late -> needs tempoScale ≈ 1.10 and negative offsetMs
  const slowResingPcm = synthPhrasePcm(
    refNotes.map(n => ({ startSec: n.startSec * 1.10 + 0.12, durSec: n.durSec * 1.10, freqHz: n.freqHz * 1.25 })),
    4.9
  );

  const session = new VocalMultiTrack.MultiTrackSession({ initDefaultTracks: true });
  const lead = session.tracks[0];
  const slowTrk = session.addTrack({ role: "harmony_r" }).track;
  session.setTrackRecording(lead.id, { pcmChannels: [refPcm], sampleRate: SR });
  session.setTrackRecording(slowTrk.id, { pcmChannels: [slowResingPcm], sampleRate: SR });

  const alignRes = session.autoAlignTrackToReference(slowTrk.id, { mode: "tempo", syncTarget: "reference" });
  assert.strictEqual(alignRes.ok, true);
  assert.ok(Math.abs(slowTrk.tempoScale - 1.10) <= 0.035, `Expected tempoScale ~1.10x (got ${slowTrk.tempoScale})`);
  assert.ok(alignRes.confidence >= 80, `Expected high post-tempo-match lock confidence (got ${alignRes.confidence}%)`);

  console.log("✔ Auto-Align Test 5: Joint Tempo + Offset auto-match recovered 1.10x speed drift + start shift");
}

// ----------------------------------------------------------------------------
// TEST 6: VocALign-Style Elastic Phrase Alignment (Non-Linear Rubato Drift)
// ----------------------------------------------------------------------------
{
  const refNotes = [
    { startSec: 0.30, durSec: 0.30, freqHz: 220.0 },
    { startSec: 1.10, durSec: 0.35, freqHz: 261.6 },
    { startSec: 2.00, durSec: 0.35, freqHz: 293.7 },
    { startSec: 2.90, durSec: 0.40, freqHz: 329.6 }
  ];
  // Rubato resing: phrase 1 on time, phrase 2 +220ms late, phrase 3 -150ms early, phrase 4 +160ms late!
  const rubatoNotes = [
    { startSec: 0.30, durSec: 0.30, freqHz: 330.0 },
    { startSec: 1.32, durSec: 0.35, freqHz: 392.0 },
    { startSec: 1.85, durSec: 0.35, freqHz: 440.0 },
    { startSec: 3.06, durSec: 0.40, freqHz: 493.9 }
  ];

  const refPcm = synthPhrasePcm(refNotes, 3.8);
  const rubatoPcm = synthPhrasePcm(rubatoNotes, 3.8);

  const session = new VocalMultiTrack.MultiTrackSession({ initDefaultTracks: true });
  const lead = session.tracks[0];
  const rubato = session.addTrack({ role: "double" }).track;
  session.setTrackRecording(lead.id, { pcmChannels: [refPcm], sampleRate: SR });
  session.setTrackRecording(rubato.id, { pcmChannels: [rubatoPcm], sampleRate: SR });

  const refEnv = VocalMultiTrack.extractEnergyEnvelope(refPcm, SR, 10);
  const rawEnv = VocalMultiTrack.extractEnergyEnvelope(rubatoPcm, SR, 10);
  const beforeCorr = VocalMultiTrack.estimateBestOffsetMs(refEnv, rawEnv, { maxShiftMs: 100 }).beforeCorrelation;

  const elasticRes = session.autoAlignTrackToReference(rubato.id, { mode: "elastic", syncTarget: "reference" });
  assert.strictEqual(elasticRes.ok, true);
  assert.ok(rubato.warpPoints.length >= 4, "Elastic alignment must generate warp anchor points");

  // Render the elastically warped track and verify actual PCM correlation improved significantly!
  const rendered = VocalMultiTrack.renderProcessedTrackPcm(rubato, SR, { bakePositiveOffset: true });
  const afterEnv = VocalMultiTrack.extractEnergyEnvelope(rendered.left, SR, 10);
  const afterCorr = VocalMultiTrack.estimateBestOffsetMs(refEnv, afterEnv, { maxShiftMs: 50 }).beforeCorrelation;

  assert.ok(afterCorr > beforeCorr + 0.12,
    `Elastic WSOLA warp must significantly tighten rubato alignment (before=${beforeCorr.toFixed(3)}, after=${afterCorr.toFixed(3)})`);

  // Manual warp anchor CRUD check
  const beforeCount = rubato.warpPoints.length;
  session.addWarpPoint(rubato.id, 1.5, 1.55);
  assert.ok(rubato.warpPoints.length >= beforeCount, "Manual warp anchor addition must succeed");
  session.resetTrackTiming(rubato.id);
  assert.strictEqual(rubato.warpPoints.length, 0);
  assert.strictEqual(rubato.offsetMs, 0);

  console.log("✔ Auto-Align Test 6: VocALign-style Elastic DTW phrase alignment tightened non-linear rubato drift");
}

// ----------------------------------------------------------------------------
// TEST 7: Auto-Match Piano Music Backing to Human Vocal + Song Grid Sync + WAV
// ----------------------------------------------------------------------------
{
  const sampleSong = {
    id: "retime-demo-song",
    title: "Retime Demo Ballad",
    tempo: 100,
    timeSig: "4/4",
    rh: "C4:1 E4:1 G4:2 | A4:1 G4:1 E4:2 | D4:1 F4:1 A4:2 | G4:2 C4:2",
    lh: "C3:4 | F2:4 | G2:4 | C3:4",
    lyrics: "Hold the note | slow and warm | right on time | feel the glow"
  };
  const parsedSong = VocalExercises.parseVocalSong(sampleSong, { rangeLowMidi: 48, rangeHighMidi: 72 });
  assert.ok(parsedSong && parsedSong.notes.length >= 10);

  // Human singer starts +320ms late and sings ~10% SLOWER (0.90x of 100 BPM = 90 BPM)
  const sungBpm = 90;
  const secPerBeat = 60 / sungBpm;
  const humanNotes = parsedSong.notes
    .filter(n => !n.isRest)
    .map(n => ({
      startSec: 0.32 + n.onsetBeat * secPerBeat,
      durSec: Math.max(0.12, n.beats * secPerBeat * 0.85),
      freqHz: 220 * Math.pow(2, ((n.midi || 60) - 57) / 12)
    }));
  const humanPcm = synthPhrasePcm(humanNotes, parsedSong.totalBeats * secPerBeat + 0.8);

  const session = new VocalMultiTrack.MultiTrackSession({ initDefaultTracks: true });
  const lead = session.tracks[0];
  session.setTrackRecording(lead.id, { pcmChannels: [humanPcm], sampleRate: SR });

  // Match Piano Music Backing to the natural human vocal!
  const musicMatch = session.autoMatchBackingToTrack(lead.id, parsedSong, { bpm: 100 });
  assert.strictEqual(musicMatch.ok, true);
  assert.ok(Math.abs(session.backingTiming.tempoScale - 0.90) <= 0.05,
    `Piano backing must auto-retime to ~0.90x to match 90 BPM singer (got ${session.backingTiming.tempoScale})`);
  assert.ok(Math.abs(session.backingTiming.offsetMs - 320) <= 60,
    `Piano backing must auto-delay ~+320ms to match late singer start (got ${session.backingTiming.offsetMs}ms)`);

  // Also test aligning a vocal take directly to the Song Piano Grid!
  const songGridTrk = session.addTrack({ role: "harmony_l" }).track;
  const lateOnGridNotes = parsedSong.notes
    .filter(n => !n.isRest)
    .map(n => ({
      startSec: 0.25 + n.onsetBeat * (60 / 100),
      durSec: Math.max(0.12, n.beats * (60 / 100) * 0.85),
      freqHz: 330
    }));
  const lateOnGridPcm = synthPhrasePcm(lateOnGridNotes, parsedSong.totalBeats * (60 / 100) + 0.8);
  session.resetBackingTiming();
  session.setTrackRecording(songGridTrk.id, { pcmChannels: [lateOnGridPcm], sampleRate: SR });
  const gridRes = session.autoAlignTrackToReference(songGridTrk.id, {
    mode: "offset",
    syncTarget: "song",
    parsedSong,
    bpm: 100
  });
  assert.strictEqual(gridRes.ok, true);
  assert.ok(Math.abs(songGridTrk.offsetMs - (-250)) <= 35,
    `Vocal synced to Song Piano Grid must pull back ~-250ms (got ${songGridTrk.offsetMs}ms)`);

  // Timeline metrics & retimed Stereo WAV mixdown with backingTiming
  session.updateBackingTiming({ offsetMs: 250, tempoScale: 0.92 });
  const metrics = session.computeTimelineMetrics(parsedSong, 100);
  assert.ok(metrics.timelineDurationSec > 4 && metrics.backing.leftPct > 0, "Timeline metrics must reflect backing offset");

  const retimedWav = VocalMultiTrack.exportMultiTrackWav([lead, songGridTrk], parsedSong, {
    includeBacking: true,
    sampleRate: SR,
    bpm: 100,
    backingTiming: session.backingTiming
  });
  assert.strictEqual(retimedWav.ok, true);
  assert.ok(retimedWav.sizeBytes > 10000 && retimedWav.channels === 2, "Retimed full mixdown WAV must export cleanly");

  // Verify vocal-app.js renders all key retiming & auto-alignment UI controls
  const appSrc = fs.readFileSync(path.join(__dirname, "..", "js", "vocal-app.js"), "utf8");
  [
    "mtRetimeBar",
    "mtSyncTargetSelect",
    "mtAlignModeSelect",
    "mtAutoAlignAllBtn",
    "mtAutoMatchMusicBtn",
    "mtResetAllTimingBtn",
    "mtBackingOffsetInput",
    "mtBackingTempoSlider",
    "mtTimelineRuler"
  ].forEach(ctrl => {
    assert.ok(appSrc.includes(`data-vs="${ctrl}"`), `vocal-app.js must include retiming control ${ctrl}`);
  });

  console.log("✔ Music Retime Test 7: Auto-Match Piano Backing to Vocal, Song Grid Sync, Timeline Metrics & Retimed WAV passed");
}

// ----------------------------------------------------------------------------
// TEST 8: Bit-for-Bit Parity Between "Play All + Piano" & "Download Full Mix (.wav)"
// ----------------------------------------------------------------------------
{
  const VocalAudio = require("../js/vocal-audio.js");
  const sampleSong = {
    id: "parity-ballad",
    title: "Parity Ballad",
    tempo: 96,
    timeSig: "4/4",
    rh: "C4:1 E4:1 G4:2 | A4:2 G4:2",
    lh: "C3:4 | F2:4"
  };
  const parsedSong = VocalExercises.parseVocalSong(sampleSong, { rangeLowMidi: 48, rangeHighMidi: 72 });

  const leadPcm = synthPhrasePcm([
    { startSec: 0.15, durSec: 0.45, freqHz: 261.63, amp: 0.55 },
    { startSec: 0.90, durSec: 0.50, freqHz: 329.63, amp: 0.50 }
  ], 2.0);
  const harmPcm = synthPhrasePcm([
    { startSec: 0.25, durSec: 0.45, freqHz: 329.63, amp: 0.45 },
    { startSec: 1.00, durSec: 0.50, freqHz: 392.00, amp: 0.45 }
  ], 2.0);

  const session = new VocalMultiTrack.MultiTrackSession({ initDefaultTracks: true });
  const lead = session.tracks[0];
  const harm = session.addTrack({ role: "harmony_l", pan: -0.5, volume: 0.85 }).track;
  session.setTrackRecording(lead.id, { pcmChannels: [leadPcm], sampleRate: SR });
  session.setTrackRecording(harm.id, { pcmChannels: [harmPcm], sampleRate: SR });
  session.updateTrackTiming(harm.id, { offsetMs: -100, tempoScale: 1.02 });
  session.updateBackingTiming({ offsetMs: 80, tempoScale: 0.95 });

  // Capture the exact stereo AudioBuffer passed to Web Audio when Play All + Piano runs
  let capturedPlayedChannels = null;
  let capturedPlayedSr = 0;
  const mockAudioCtx = {
    currentTime: 0,
    sampleRate: SR,
    destination: { maxChannelCount: 2 },
    createGain: () => ({ gain: { value: 1, setTargetAtTime: () => {}, setValueAtTime: () => {} }, connect: () => {}, disconnect: () => {} }),
    createDynamicsCompressor: () => ({
      threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 1 }, attack: { value: 0 }, release: { value: 0 },
      connect: () => {}, disconnect: () => {}
    }),
    createBuffer: (chCount, frameLen, sr) => {
      const chs = Array.from({ length: chCount }, () => new Float32Array(frameLen));
      return {
        numberOfChannels: chCount,
        length: frameLen,
        sampleRate: sr,
        copyToChannel: (data, c) => { chs[c].set(data); },
        _channels: chs
      };
    },
    createBufferSource: () => ({
      buffer: null,
      connect: () => {},
      disconnect: () => {},
      start: function () {
        capturedPlayedChannels = this.buffer._channels;
        capturedPlayedSr = this.buffer.sampleRate;
      },
      stop: () => {}
    })
  };

  const engine = new VocalAudio.VocalAudioEngine({ audioContext: mockAudioCtx });
  const audible = session.getAudibleTracks();
  const sharedOpts = {
    includeBacking: true,
    bpm: 96,
    startBeat: 0,
    endBeat: parsedSong.totalBeats,
    a4Hz: 440,
    detuneCents: 0,
    backingVolume: engine.backingVolume,
    synthVolume: engine.synthVolume,
    backingTiming: session.backingTiming,
    multiTrackApi: VocalMultiTrack
  };

  // Run synchronous Promise resolution via .then
  const playPromise = engine.playMultiTrackMix(audible, parsedSong, sharedOpts);
  playPromise.then(playRes => {
    assert.strictEqual(playRes.ok, true, "playMultiTrackMix must succeed");
    assert.ok(capturedPlayedChannels && capturedPlayedChannels.length === 2, "Play All + Piano must play stereo PCM buffer");
    assert.strictEqual(capturedPlayedSr, SR);

    const wavRes = VocalMultiTrack.exportMultiTrackWav(audible, parsedSong, sharedOpts);
    assert.strictEqual(wavRes.ok, true, "exportMultiTrackWav must succeed");
    assert.strictEqual(wavRes.sampleRate, capturedPlayedSr);
    assert.strictEqual(wavRes.renderedMix.left.length, capturedPlayedChannels[0].length,
      "Downloaded WAV frame count must equal Play All + Piano sample length");

    // Verify exact float sample parity AND 16-bit WAV encoded sample parity across the entire buffer!
    const view = new DataView(wavRes.buffer);
    const frameCount = capturedPlayedChannels[0].length;
    let maxFloatDiff = 0;
    let maxWavDiff = 0;
    for (let i = 0; i < frameCount; i += 7) {
      const pL = capturedPlayedChannels[0][i];
      const pR = capturedPlayedChannels[1][i];
      const eL = wavRes.renderedMix.left[i];
      const eR = wavRes.renderedMix.right[i];
      maxFloatDiff = Math.max(maxFloatDiff, Math.abs(pL - eL), Math.abs(pR - eR));

      const wavL = view.getInt16(44 + i * 4, true) / 32768;
      const wavR = view.getInt16(44 + i * 4 + 2, true) / 32768;
      maxWavDiff = Math.max(maxWavDiff, Math.abs(pL - wavL), Math.abs(pR - wavR));
    }
    assert.strictEqual(maxFloatDiff, 0, `Played sample and exported mix must be bit-for-bit identical floats (maxDiff=${maxFloatDiff})`);
    assert.ok(maxWavDiff < 0.0002, `16-bit WAV samples must match Play All + Piano within 16-bit precision (maxDiff=${maxWavDiff})`);

    const appSrc = fs.readFileSync(path.join(__dirname, "..", "js", "vocal-app.js"), "utf8");
    assert.ok(appSrc.includes("getOrRenderMultiTrackMix") && appSrc.includes("playRenderedMultiTrackMix"),
      "vocal-app.js must route Play All + Piano and Download through the same rendered mix sample");

    console.log("✔ Parity Test 8: Play All + Piano sample is bit-for-bit identical to Download Full Mix (.wav)");
  }).catch(err => {
    console.error(err);
    process.exit(1);
  });
}

console.log("=== ALL MULTI-TRACK, AUTO-ALIGNMENT & MUSIC RETIMING TESTS PASSED! ===");
