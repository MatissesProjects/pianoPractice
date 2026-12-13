const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const VocalTheory = require("../js/vocal-theory.js");
const VocalBounds = require("../js/vocal-bounds.js");
const VocalExercises = require("../js/vocal-exercises.js");

console.log("=== Running Vocal Studio Theory, Bounds, Exercises & Portability Tests ===");

// Test 1: Vocal Theory (Hz <-> MIDI, A4 calibration, Octave-Forgiving Cents, Voice Classification, Auto-Transpose)
{
  assert.strictEqual(VocalTheory.pitchToMidi("A4"), 69);
  assert.strictEqual(VocalTheory.pitchToMidi("C4"), 60);
  assert.strictEqual(VocalTheory.midiToPitch(69), "A4");
  assert.strictEqual(VocalTheory.midiToPitch(61, true), "Db4");

  const a440 = VocalTheory.freqToNoteInfo(440, 440);
  assert.strictEqual(a440.pitch, "A4");
  assert.ok(Math.abs(a440.cents) < 0.01);

  const a432 = VocalTheory.freqToNoteInfo(432, 432);
  assert.strictEqual(a432.pitch, "A4");
  assert.ok(Math.abs(a432.cents) < 0.01);

  // Octave forgiveness: singing A3 (220 Hz) for target A4 (MIDI 69)
  const strictDiff = VocalTheory.centsFromTarget(220, 69, { octaveForgiving: false });
  const forgivingDiff = VocalTheory.centsFromTarget(220, 69, { octaveForgiving: true });
  assert.strictEqual(strictDiff.absCents, 1200);
  assert.strictEqual(forgivingDiff.absCents, 0);
  assert.strictEqual(forgivingDiff.octaveOffset, -1);

  // Voice range classification
  const bassProfile = VocalTheory.classifyVoiceRange(40, 64);
  assert.strictEqual(bassProfile.id, "bass");
  const sopranoProfile = VocalTheory.classifyVoiceRange(60, 84);
  assert.strictEqual(sopranoProfile.id, "soprano");

  // Auto-transposition: high soprano melody (C5..G5) shifted down an octave for Tenor (C3..C5)
  const shift = VocalTheory.computeAutoTransposeSemitones([72, 74, 76, 79], 48, 72);
  assert.strictEqual(shift, -12, "Prefer exact -12 octave shift when it fits cleanly inside vocal range");

  console.log("✔ Theory Test 1: Hz/MIDI, A4 calibration, octave forgiveness, voice profile & auto-transpose passed");
}

// Test 2: Novice -> Pro Bounds, Custom Clamping, Hold-Lock State Machine & Session Coaching Report
{
  const novice = VocalBounds.resolveBoundsConfig("novice");
  const pro = VocalBounds.resolveBoundsConfig("pro");
  assert.strictEqual(novice.inBoundsCents, 50);
  assert.strictEqual(novice.octaveForgiving, true);
  assert.strictEqual(pro.inBoundsCents, 6);
  assert.strictEqual(pro.octaveForgiving, false);

  const custom = VocalBounds.resolveBoundsConfig("custom", { inBoundsCents: 15, holdMs: 500, octaveForgiving: true });
  assert.strictEqual(custom.id, "custom");
  assert.strictEqual(custom.inBoundsCents, 15);
  assert.strictEqual(custom.holdMs, 500);
  assert.strictEqual(custom.octaveForgiving, true);

  // Hold-lock accumulation + lock firing
  const hold = new VocalBounds.HoldLockTracker(VocalBounds.resolveBoundsConfig("beginner")); // holdMs = 350
  const goodFrame = { voiced: true, centerMidi: 69.05, rawMidi: 69.05 }; // +5¢ sharp
  const evalGood = VocalBounds.evaluatePitchFrame(goodFrame, 69, hold.bounds);
  assert.strictEqual(evalGood.zone, "perfect");
  assert.strictEqual(evalGood.inBounds, true);

  let lockState = null;
  for (let t = 1000; t <= 1450; t += 25) {
    lockState = hold.update(evalGood, t);
    if (lockState.justLocked) break;
  }
  assert.strictEqual(lockState.locked, true, "Steady in-bounds hold must lock after holdMs");
  assert.strictEqual(lockState.lockResult.quality, "perfect");

  // Session Report & Flat Bias + Breath Support + Clean Attack Coaching
  const flatSamples = Array.from({ length: 20 }, (_, i) => ({
    cents: -14,
    absCents: 14,
    inBounds: true,
    isPerfect: false,
    rms: 0.18 + (i % 2 === 0 ? 0.01 : -0.01),
    isOnset: i < 4,
    stabilityCents: 6,
    vibratoRateHz: 5.4,
    vibratoDepthCents: 26
  }));
  const report = VocalBounds.summarizeVocalSession(flatSamples, VocalBounds.resolveBoundsConfig("intermediate"));
  assert.strictEqual(report.meanAbsCents, 14);
  assert.strictEqual(report.signedBiasCents, -14);
  assert.ok(report.biasLabel.includes("flat"), "Report must detect flat singing tendency");
  assert.strictEqual(report.qualifiedTier.id, "intermediate", "14¢ MAE with 100% in-bounds qualifies for Intermediate");
  assert.ok(typeof report.breathSupportScore === "number" && report.breathSupportScore >= 85, `Steady RMS must yield high breathSupportScore (got ${report.breathSupportScore})`);
  assert.ok(typeof report.attackScore === "number" && report.attackScore >= 75, `Clean onsets must yield high attackScore (got ${report.attackScore})`);
  assert.ok(report.coachingTips.some(t => t.toLowerCase().includes("flat")), "Coaching must advise on flat bias");

  console.log("✔ Bounds Test 2: Novice->Pro tiers, Custom bounds, hold-lock & session coaching report passed");
}

// Test 3: Warmups, Intervals, Target Drills & songs.js Compatibility Adapter
{
  VocalExercises.WARMUP_PRESETS.forEach(p => {
    const ex = VocalExercises.buildWarmupExercise(p.id, 48, 72);
    assert.ok(ex.notes.length >= 4, `Warmup ${p.id} must build >= 4 notes`);
    ex.notes.forEach(n => {
      assert.ok(n.midi >= 48 && n.midi <= 72, `Warmup ${p.id} note ${n.pitch} must sit inside C3..C5 range`);
    });
  });

  const ivDrill = VocalExercises.buildIntervalDrill("P5", "ascending", 48, 72);
  assert.strictEqual(ivDrill.targetMidi - ivDrill.rootMidi, 7, "Ascending P5 interval must be +7 semitones");

  // Parse external pianoPractice songs.js-compatible format (ties, rests, dyads, lyrics)
  const externalSong = {
    id: "ext-test-song",
    title: "External Catalog Song",
    category: "Pop",
    tempo: 100,
    rh: "-:1 C5+E5:1~ | E5:1 G5:2",
    lyrics: "_ Hold _ high!"
  };
  const parsed = VocalExercises.parseVocalSong(externalSong, { rangeLowMidi: 48, rangeHighMidi: 72 });
  assert.strictEqual(parsed.notes.length, 2, "Tied E5 must merge, rest must not create note");
  assert.strictEqual(parsed.transposeShift, -12, "High melody (E5..G5) must auto-transpose -12 st for C3..C5 singer");
  assert.strictEqual(parsed.notes[0].pitch, "E4", "Dyad C5+E5 transposed -12 must yield soprano E4");
  assert.strictEqual(parsed.notes[0].beats, 2, "Tied duration must sum to 2 beats");
  assert.strictEqual(parsed.notes[0].lyric, "Hold");

  const merged = VocalExercises.mergeVocalSongCatalog([externalSong]);
  assert.strictEqual(merged.length, VocalExercises.BUILTIN_VOCAL_SONGS.length + 1);

  console.log("✔ Exercises Test 3: Warmups, intervals & songs.js adapter passed");
}

// Test 4: Standalone Pull-Out Audit (Zero Upward ../ Dependencies, Valid JS, Clean CSS)
{
  const vsRoot = path.join(__dirname, "..");
  const filesToAudit = [
    "index.html",
    "styles.css",
    "js/vocal-theory.js",
    "js/pitch-engine.js",
    "js/vocal-bounds.js",
    "js/vocal-expression.js",
    "js/vocal-exercises.js",
    "js/vocal-audio.js",
    "js/vocal-visualizer.js",
    "js/vocal-app.js"
  ];

  filesToAudit.forEach(rel => {
    const full = path.join(vsRoot, rel);
    assert.ok(fs.existsSync(full), `Expected standalone file ${rel}`);
    const content = fs.readFileSync(full, "utf8");
    assert.ok(!content.includes("../"), `${rel} must have ZERO upward ../ dependencies for pull-out portability`);
    if (rel.endsWith(".js")) {
      assert.doesNotThrow(() => new vm.Script(content, { filename: rel }), `${rel} must be syntactically valid JS`);
    }
  });

  // CSS brace balance check
  const css = fs.readFileSync(path.join(vsRoot, "styles.css"), "utf8");
  let depth = 0;
  for (const ch of css) {
    if (ch === "{") depth++;
    else if (ch === "}") depth--;
    assert.ok(depth >= 0, "vocal-studio/styles.css must never close more braces than opened");
  }
  assert.strictEqual(depth, 0, "vocal-studio/styles.css must have balanced braces");

  console.log("✔ Portability Test 4: Zero upward dependencies, syntax & CSS hygiene passed");
}

console.log("=== ALL VOCAL STUDIO THEORY, BOUNDS & PORTABILITY TESTS PASSED! ===");
