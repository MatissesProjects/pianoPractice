const assert = require("assert");
const VocalTheory = require("../js/vocal-theory.js");
const PitchEngine = require("../js/pitch-engine.js");

const SAMPLE_RATE = 48000;
const FRAME_SIZE = 4096;

function synthSine(freq, amplitude = 0.5, sampleRate = SAMPLE_RATE, len = FRAME_SIZE) {
  const buf = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    buf[i] = amplitude * Math.sin(2 * Math.PI * freq * (i / sampleRate));
  }
  return buf;
}

function synthHarmonicVocal(freq, sampleRate = SAMPLE_RATE, len = FRAME_SIZE) {
  // Simulates vowel with strong 2nd & 3rd harmonics (classic autocorrelation octave trap!)
  const buf = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    buf[i] =
      0.32 * Math.sin(2 * Math.PI * freq * t) +
      0.48 * Math.sin(2 * Math.PI * freq * 2 * t + 0.4) +
      0.28 * Math.sin(2 * Math.PI * freq * 3 * t + 1.1) +
      0.12 * Math.sin(2 * Math.PI * freq * 4 * t + 0.2);
  }
  return buf;
}

console.log("=== Running Vocal Studio DSP Pitch Engine Tests ===");

// Test 1: Sub-2-cent YIN precision across Bass E2 to Soprano C6
{
  const testNotes = ["E2", "A2", "C3", "G3", "C4", "A4", "F5", "C6"];
  testNotes.forEach(pitch => {
    const targetMidi = VocalTheory.pitchToMidi(pitch);
    const expectedFreq = VocalTheory.midiToFreq(targetMidi, 440);
    const frame = synthSine(expectedFreq);
    const det = PitchEngine.detectPitchYIN(frame, SAMPLE_RATE);
    assert.strictEqual(det.voiced, true, `${pitch} (${expectedFreq.toFixed(1)} Hz) must be detected as voiced`);
    const centErr = Math.abs(1200 * Math.log2(det.freq / expectedFreq));
    assert.ok(centErr < 2.0, `${pitch} YIN error must be < 2.0¢ (got ${centErr.toFixed(2)}¢, freq=${det.freq})`);
    assert.ok(det.clarity > 0.95, `${pitch} pure sine clarity must be > 0.95 (got ${det.clarity})`);
  });
  console.log("✔ DSP Test 1: Sub-2-cent YIN accuracy across Bass E2 -> Soprano C6 passed");
}

// Test 2: Formant-heavy vocal waveform octave-trap immunity
{
  const trapNotes = ["G2", "D3", "A3", "E4", "B4"];
  trapNotes.forEach(pitch => {
    const targetMidi = VocalTheory.pitchToMidi(pitch);
    const expectedFreq = VocalTheory.midiToFreq(targetMidi, 440);
    const frame = synthHarmonicVocal(expectedFreq);
    const det = PitchEngine.detectPitchYIN(frame, SAMPLE_RATE);
    assert.strictEqual(det.voiced, true, `Harmonic vocal ${pitch} must be voiced`);
    const centErr = Math.abs(1200 * Math.log2(det.freq / expectedFreq));
    assert.ok(centErr < 2.5, `Harmonic vocal ${pitch} must lock fundamental without octave jump (err=${centErr.toFixed(2)}¢)`);
  });
  console.log("✔ DSP Test 2: Harmonic vowel octave-trap immunity passed");
}

// Test 3: Noisy vocal resilience & Silence / Unvoiced breath gating
{
  // Deterministic PRNG for repeatable noise test
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return ((seed - 1) / 2147483646) * 2 - 1;
  };

  // Noisy A4 (~18 dB SNR)
  const noisy = synthSine(440, 0.45);
  for (let i = 0; i < noisy.length; i++) noisy[i] += 0.05 * rand();
  const noisyDet = PitchEngine.detectPitchYIN(noisy, SAMPLE_RATE);
  assert.strictEqual(noisyDet.voiced, true, "Noisy vocal tone must remain voiced");
  const noisyErr = Math.abs(1200 * Math.log2(noisyDet.freq / 440));
  assert.ok(noisyErr < 3.0, `Noisy A4 error must stay < 3¢ (got ${noisyErr.toFixed(2)}¢)`);

  // Silence
  const silent = new Float32Array(FRAME_SIZE);
  assert.strictEqual(PitchEngine.detectPitchYIN(silent, SAMPLE_RATE).voiced, false, "Silence must be unvoiced");

  // Unvoiced breath / white noise
  const hiss = new Float32Array(FRAME_SIZE);
  for (let i = 0; i < hiss.length; i++) hiss[i] = 0.25 * rand();
  assert.strictEqual(PitchEngine.detectPitchYIN(hiss, SAMPLE_RATE).voiced, false, "Unvoiced white noise must be rejected by clarity gate");

  console.log("✔ DSP Test 3: Noisy signal precision & silence/breath rejection passed");
}

// Test 4: Octave-jump hysteresis & Vibrato-aware pitch center + rate/depth extraction
{
  const tracker = new PitchEngine.VocalPitchTracker({ a4Hz: 440 });
  let t = 1000;

  // Establish steady A4 (440 Hz = MIDI 69)
  for (let i = 0; i < 6; i++) {
    tracker.processDetection({ voiced: true, freq: 440, clarity: 0.98, rms: 0.2, db: -14 }, t);
    t += 20;
  }
  // Inject a 1-frame +12 semitone harmonic glitch (880 Hz)
  const glitched = tracker.processDetection({ voiced: true, freq: 880, clarity: 0.90, rms: 0.2, db: -14 }, t);
  assert.ok(Math.abs(glitched.rawMidi - 69) < 0.3, `Single-frame octave glitch must be suppressed (got MIDI ${glitched.rawMidi})`);

  // Vibrato simulation: 5.5 Hz vibrato with ±32¢ excursion around A4 (440 Hz)
  tracker.reset();
  t = 2000;
  let lastVibFrame = null;
  for (let i = 0; i < 28; i++) {
    const sec = i * 0.018; // ~55 FPS, total ~500 ms (~2.75 vibrato cycles)
    const centsOffset = 32 * Math.sin(2 * Math.PI * 5.5 * sec);
    const f = 440 * Math.pow(2, centsOffset / 1200);
    lastVibFrame = tracker.processDetection({ voiced: true, freq: f, clarity: 0.97, rms: 0.22, db: -13 }, t + Math.round(sec * 1000));
  }
  assert.strictEqual(lastVibFrame.voiced, true);
  const centerErr = Math.abs(1200 * Math.log2(lastVibFrame.centerFreq / 440));
  assert.ok(centerErr < 5.0, `Vibrato pitch center must stay near 440 Hz (err=${centerErr.toFixed(2)}¢)`);
  assert.strictEqual(lastVibFrame.hasVibrato, true, "5.5 Hz ±32¢ vibrato must be detected");
  assert.ok(lastVibFrame.vibratoRateHz >= 4.0 && lastVibFrame.vibratoRateHz <= 7.0, `Vibrato rate must estimate ~5.5 Hz (got ${lastVibFrame.vibratoRateHz})`);
  assert.ok(lastVibFrame.vibratoDepthCents >= 20 && lastVibFrame.vibratoDepthCents <= 45, `Vibrato depth must estimate ~±32¢ (got ±${lastVibFrame.vibratoDepthCents}¢)`);

  console.log("✔ DSP Test 4: Octave-jump hysteresis & vibrato pitch-center/rate/depth passed");
}

// Test 5: VocalNoteSegmenter (vibrato tolerance, glide rejection & repeated-note re-articulation)
{
  const seg = new PitchEngine.VocalNoteSegmenter({ minNoteMs: 100, hysteresisCents: 65, silenceGapMs: 50 });
  const emitted = [];

  // 1) Sing E4 (MIDI 64) for 260ms with ±30¢ vibrato -> must emit ONLY 1 note
  let t = 1000;
  for (let i = 0; i < 14; i++) {
    const vib = 0.3 * Math.sin(i * 0.9);
    const ev = seg.process({ voiced: true, centerMidi: 64 + vib, rms: 0.15, timestampMs: t });
    if (ev) emitted.push(ev);
    t += 20;
  }
  assert.strictEqual(emitted.length, 1, `Vibrato-sustained E4 must emit exactly 1 note (got ${emitted.length})`);
  assert.strictEqual(emitted[0].pitch, "E4");

  // 2) Re-articulate same pitch E4 via RMS dip + re-attack ("la-la" without full silence)
  seg.process({ voiced: true, centerMidi: 64, rms: 0.04, timestampMs: t }); t += 20;
  seg.process({ voiced: true, centerMidi: 64, rms: 0.03, timestampMs: t }); t += 20;
  const reEv = seg.process({ voiced: true, centerMidi: 64, rms: 0.16, timestampMs: t }); t += 20;
  if (reEv) emitted.push(reEv);
  assert.strictEqual(emitted.length, 2, "RMS dip + re-attack on same pitch must emit repeated E4");
  assert.strictEqual(emitted[1].rearticulated, true);

  // 3) Brief 40ms pitch glide through F4 (MIDI 65) on the way to G4 (MIDI 67) -> F4 must NOT emit
  seg.process({ voiced: true, centerMidi: 65, rms: 0.14, timestampMs: t }); t += 20;
  seg.process({ voiced: true, centerMidi: 65, rms: 0.14, timestampMs: t }); t += 20;
  for (let i = 0; i < 8; i++) {
    const ev = seg.process({ voiced: true, centerMidi: 67, rms: 0.15, timestampMs: t });
    if (ev) emitted.push(ev);
    t += 20;
  }
  assert.strictEqual(emitted.length, 3, `Short glide through F4 must be ignored, landing cleanly on G4 (got ${emitted.map(e => e.pitch).join(",")})`);
  assert.strictEqual(emitted[2].pitch, "G4");

  console.log("✔ DSP Test 5: VocalNoteSegmenter vibrato hold, glide filtering & repeated-note re-articulation passed");
}

console.log("=== ALL VOCAL STUDIO DSP TESTS PASSED! ===");
