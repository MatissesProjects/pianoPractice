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
    "js/vocal-multitrack.js",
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

// Test 5: Deep-Voice Auto-Detection, Sweet-Spot Tessitura Auto-Tuning & Automated Song Recommender
{
  // 5.1 Deep Bass profile (D2–D4) & Sweet-Spot Tessitura calculation
  const deepBass = VocalTheory.classifyVoiceRange(38, 62);
  assert.strictEqual(deepBass.id, "deep_bass", "D2–D4 (38..62) must classify as deep_bass");
  const bassSweet = VocalTheory.computeSweetSpotBounds(40, 64); // Bass E2–E4
  assert.ok(bassSweet.sweetLowMidi > 40 && bassSweet.sweetHighMidi < 64, "Sweet spot must stay comfortably inside full Bass bounds");

  // 5.2 Sweet-spot auto-tuning drops songs that sit near the upper ceiling for Bass / Baritone
  // Baritone (A2=45 .. A4=69) singing Ode to Joy (C4=60 .. G4=67): should drop down into chest sweet spot, NOT stay at 0 st!
  const bariOdeShift = VocalTheory.computeAutoTransposeSemitones([60, 62, 64, 65, 67], 45, 69, { preferSweetSpot: true });
  assert.ok(bariOdeShift <= -5, `Baritone Ode to Joy must auto-drop into sweet spot instead of straining at G4 (got ${bariOdeShift} st)`);

  // Bass (E2=40 .. E4=64) singing Belly/Hypnotize hook (E4=64 .. C5=72): clean -12 st octave drop -> E3..C4!
  const bassHookShift = VocalTheory.computeAutoTransposeSemitones([64, 67, 69, 72], 40, 64, { preferSweetSpot: true });
  assert.strictEqual(bassHookShift, -12, `Bass hook (E4..C5) must auto-drop cleanly by -12 st (got ${bassHookShift})`);

  // Bass singing wide high melody (C4=60 .. F5=77): drops below -12 st so top F5 never exceeds E4 ceiling!
  const bassHighShift = VocalTheory.computeAutoTransposeSemitones([60, 64, 67, 72, 77], 40, 64, { preferSweetSpot: true });
  assert.ok(77 + bassHighShift <= 64 && bassHighShift <= -13, `Bass high melody must auto-shift below -12 st so F5 fits under E4 (got ${bassHighShift})`);

  // 5.3 Live 4s Auto-Detect My Voice estimator from deep hum/singing samples around A2–C3 (MIDI 45–48)
  const deepSamples = [45.1, 46.0, 47.2, 47.8, 48.0, 46.5, 47.1, 48.2, 46.9, 47.5];
  const estDeep = VocalTheory.estimateVoiceRangeFromSamples(deepSamples);
  assert.strictEqual(estDeep.ok, true);
  assert.ok(["deep_bass", "bass"].includes(estDeep.profile.id), `Hum around A2–C3 must auto-detect Bass/Deep Bass (got ${estDeep.profile.id})`);
  assert.ok(estDeep.rangeHighMidi <= 64, "Detected deep voice ceiling must stay <= E4");

  // 5.4 Automated Song Recommender ranks singable deep-voice songs above pure instrumental scales
  const sampleCatalog = [
    {
      id: "what-a-wonderful-world",
      title: "What a Wonderful World",
      category: "Harmonic / Dyads",
      tempo: 72,
      timeSig: "4/4",
      rh: "C4:1 E4:1 F4:1 A4:1 | G4:2 E4:2",
      lh: "F2:4 | C3:4",
      lyrics: "I see trees of | green, red"
    },
    {
      id: "scale-drill-extreme",
      title: "C Major 2-Octave Scale Exercise",
      category: "Scales & Exercises",
      tempo: 110,
      timeSig: "4/4",
      rh: "C4:1 E4:1 G4:1 C5:1 | E5:1 G5:1 C6:2",
      lh: "C3:4 | C3:4"
    }
  ];
  const rankedBass = VocalExercises.rankSongsForVoice(sampleCatalog, { rangeLowMidi: 40, rangeHighMidi: 64, sortMode: "best_match" });
  assert.strictEqual(rankedBass[0].songId, "what-a-wonderful-world", "Singable deep-voice ballad must rank #1 over 2-octave scale drill");
  assert.ok(rankedBass[0].matchScore >= 85, `Expected high deep-voice match score (got ${rankedBass[0].matchScore})`);
  assert.ok(rankedBass[0].recommendedShift <= -5, `What a Wonderful World must auto-transpose down for Bass (got ${rankedBass[0].recommendedShift})`);

  // 5.5 Verify vocal-app.js includes all automated voice-matching controls
  const appSrc = fs.readFileSync(path.join(__dirname, "..", "js", "vocal-app.js"), "utf8");
  ["quickVoiceProfileSelect", "quickAutoVoiceBtn", "pickBestTuneBtn", "quickSweetSpotPill", "songSortSelect"].forEach(ctrl => {
    assert.ok(appSrc.includes(`data-vs="${ctrl}"`), `vocal-app.js must include automated voice control ${ctrl}`);
  });

  console.log("✔ Deep-Voice Automation Test 5: Deep Bass DSP, sweet-spot tessitura auto-tuning, voice auto-detect & song recommender passed");
}

// Test 6: Direct Output Channel Dropdown, Multi-Channel Gain Matrix & Output Router
{
  const VocalAudio = require(path.join(__dirname, "..", "js", "vocal-audio.js"));
  assert.strictEqual(typeof VocalAudio.computeVocalChannelGains, "function");
  assert.strictEqual(typeof VocalAudio.getVocalChannelOptions, "function");

  // 6.1 Stereo & Discrete L/R gain vectors on 2-channel hardware
  const st = VocalAudio.computeVocalChannelGains("stereo", 2);
  assert.deepStrictEqual(st.leftBusGains.slice(0, 2), [1, 0]);
  assert.deepStrictEqual(st.rightBusGains.slice(0, 2), [0, 1]);
  assert.strictEqual(st.exceedsHardware, false);

  const ch1 = VocalAudio.computeVocalChannelGains("ch1", 2);
  assert.ok(ch1.leftBusGains[0] > 0 && ch1.rightBusGains[0] > 0 && ch1.leftBusGains[1] === 0 && ch1.rightBusGains[1] === 0);

  const ch2 = VocalAudio.computeVocalChannelGains("ch2", 2);
  assert.ok(ch2.leftBusGains[1] > 0 && ch2.rightBusGains[1] > 0 && ch2.leftBusGains[0] === 0 && ch2.rightBusGains[0] === 0);

  // 6.2 Multi-channel routing on 8-channel interface vs honest exceedsHardware flag on 2-channel device
  const ch34On8 = VocalAudio.computeVocalChannelGains("ch3_4", 8);
  assert.strictEqual(ch34On8.exceedsHardware, false);
  assert.strictEqual(ch34On8.leftBusGains[2], 1.0);
  assert.strictEqual(ch34On8.rightBusGains[3], 1.0);

  const ch34On2 = VocalAudio.computeVocalChannelGains("ch3_4", 2);
  assert.strictEqual(ch34On2.exceedsHardware, true, "Selecting Ch 3+4 on 2-channel hardware must honestly report exceedsHardware=true");

  // 6.3 Dynamic >8 channel options generation for 12-channel interface
  const opts12 = VocalAudio.getVocalChannelOptions(12);
  assert.ok(opts12.some(o => o.id === "ch9_10"), "12-channel interface must dynamically expose Ch 9+10");
  assert.ok(opts12.some(o => o.id === "ch12"), "12-channel interface must dynamically expose Ch 12");

  // 6.4 VocalAudioEngine channel mode state & summary
  const eng = new VocalAudio.VocalAudioEngine();
  const resCh2 = eng.setOutputChannelMode("ch2");
  assert.strictEqual(resCh2.channelMode, "ch2");
  assert.strictEqual(resCh2.exceedsHardware, false);
  assert.ok(resCh2.channelSummary.includes("Ch 2"));

  const resCh56 = eng.setOutputChannelMode("ch5_6");
  assert.strictEqual(resCh56.channelMode, "ch5_6");
  assert.strictEqual(resCh56.exceedsHardware, true);
  assert.ok(resCh56.channelSummary.includes("→ 2ch"));

  // 6.5 Verify UI controls in vocal-app.js
  const appSrc = fs.readFileSync(path.join(__dirname, "..", "js", "vocal-app.js"), "utf8");
  ["audioOutputSelect", "audioChannelSelect", "audioChannelMultiGroup", "scanOutputsBtn", "testOutputBtn", "hwChannelBadge"].forEach(ctrl => {
    assert.ok(appSrc.includes(`data-vs="${ctrl}"`), `vocal-app.js must include audio routing UI control ${ctrl}`);
  });

  console.log("✔ Channel Routing Test 6: Direct Output Channel dropdown, multi-channel gain matrix & honest HW status passed");
}

console.log("=== ALL VOCAL STUDIO THEORY, BOUNDS & PORTABILITY TESTS PASSED! ===");
