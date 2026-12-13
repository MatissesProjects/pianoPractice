const assert = require("assert");
const VocalExpression = require("../js/vocal-expression.js");
const VocalExercises = require("../js/vocal-exercises.js");
const VocalBounds = require("../js/vocal-bounds.js");
const PitchEngine = require("../js/pitch-engine.js");

console.log("=== Running Vocal Studio Expression, Emotion & Pitch-Shift Tests ===");

function synthTone(freqsAndAmps, sampleRate = 48000, durationSec = 0.25, noiseAmp = 0) {
  const N = Math.round(sampleRate * durationSec);
  const buf = new Float32Array(N);
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };
  for (let i = 0; i < N; i++) {
    const t = i / sampleRate;
    let v = 0;
    for (let k = 0; k < freqsAndAmps.length; k++) {
      const [f, a] = freqsAndAmps[k];
      v += a * Math.sin(2 * Math.PI * f * t);
    }
    if (noiseAmp > 0) v += noiseAmp * rand();
    buf[i] = v;
  }
  return buf;
}

// Test 1: Real-Time Acoustic Timbre, Warmth, Presence & Breathiness Extraction
{
  const sr = 48000;
  // Warm chest fundamental tone (220 Hz + 360 Hz)
  const warmBuf = synthTone([[220, 0.35], [360, 0.18]], sr, 0.05);
  const warmFrame = VocalExpression.extractAcousticExpressionFrame(warmBuf, sr, { clarity: 0.95 });
  assert.ok(warmFrame.warmthRatio >= 0.7, `Warm low-mid tone must report high warmthRatio (got ${warmFrame.warmthRatio})`);
  assert.strictEqual(warmFrame.toneColor, "warm");

  // Resonant tone with singer's formant presence (~3000 Hz ring + warm body)
  const resBuf = synthTone([[360, 0.25], [3000, 0.22]], sr, 0.05);
  const resFrame = VocalExpression.extractAcousticExpressionFrame(resBuf, sr, { clarity: 0.94 });
  assert.ok(resFrame.presenceRatio >= 0.2, `Singer's formant tone must report elevated presenceRatio (got ${resFrame.presenceRatio})`);
  assert.strictEqual(resFrame.toneColor, "resonant");

  // Soft intimate airy tone (quiet + high-band breath noise + lower clarity)
  const airyBuf = synthTone([[260, 0.04], [6800, 0.045]], sr, 0.05, 0.02);
  const airyFrame = VocalExpression.extractAcousticExpressionFrame(airyBuf, sr, { clarity: 0.75 });
  assert.ok(airyFrame.breathiness >= 0.42, `Soft airy signal must report elevated breathiness (got ${airyFrame.breathiness})`);
  assert.strictEqual(airyFrame.toneColor, "intimate");

  console.log("✔ Expression Test 1: Acoustic warmth, singer's formant presence & intimate breathiness passed");
}

// Test 2: Expressive Emotional Take vs Flat Robotic Take Discrimination
{
  const song = {
    id: "test-emotional-ballad",
    title: "Emotional Ballad",
    category: "Vocal Classic",
    tempo: 80,
    timeSig: "4/4",
    rh: "C4:2 E4:2 | G4:2 A4:2 | C5:3 B4:1 | G4:4",
    lh: "C3:4 | F2:4 | G2:4 | C3:4",
    dyads: "C4+E4:4 | F4+A4:4 | G4+C5:4 | E4+G4:4",
    lyrics: "Soft- ly | now we | rise up | high!"
  };
  const parsed = VocalExercises.parseVocalSong(song, { rangeLowMidi: 48, rangeHighMidi: 72, transposeSemitones: 0 });
  const bounds = VocalBounds.resolveBoundsConfig("intermediate");

  // Build expressive performance samples: dynamic swell from -26 dB -> -12 dB on climax C5, warm resonance, vibrato bloom on sustains
  const expressiveSamples = [];
  const roboticSamples = [];
  let tMs = 1000;
  parsed.notes.forEach(note => {
    const frames = Math.max(6, Math.round(note.beats * 6));
    for (let f = 0; f < frames; f++) {
      const frac = f / Math.max(1, frames - 1);
      const beat = note.onsetBeat + frac * note.beats;
      const isLateHalf = frac >= 0.45;
      const isHighClimax = note.isClimax;

      // Expressive: organic soft-to-loud swell (+8 dB on climax) + vibrato bloom on sustained notes
      const expDb = isHighClimax ? (-14 + Math.sin(frac * Math.PI) * 3.5) : (-25 + frac * 4.5);
      const expRms = Math.pow(10, expDb / 20);
      expressiveSamples.push({
        timeMs: tMs,
        beat,
        measure: note.measure,
        targetMidi: note.midi,
        targetNoteIndex: note.index,
        isClimax: isHighClimax,
        voiced: true,
        cents: (f % 2 === 0 ? 4 : -4),
        absCents: 4,
        inBounds: true,
        isPerfect: true,
        rms: expRms,
        db: +expDb.toFixed(1),
        clarity: 0.94,
        isOnset: f === 0,
        stabilityCents: 6,
        vibratoRateHz: (note.beats >= 2 && isLateHalf) ? 5.6 : 0,
        vibratoDepthCents: (note.beats >= 2 && isLateHalf) ? 28 : 0,
        warmthRatio: 0.50,
        presenceRatio: 0.22,
        breathiness: 0.16,
        toneLabel: "Resonant Ring"
      });

      // Flat robotic take: identical accurate pitch, but flat -22 dB loudness everywhere, no climax lift, no vibrato, drops last 30% of notes
      const roboVoiced = frac < 0.72;
      roboticSamples.push({
        timeMs: tMs,
        beat,
        measure: note.measure,
        targetMidi: note.midi,
        targetNoteIndex: note.index,
        isClimax: isHighClimax,
        voiced: roboVoiced,
        cents: roboVoiced ? 4 : null,
        absCents: roboVoiced ? 4 : null,
        inBounds: roboVoiced,
        isPerfect: roboVoiced,
        rms: roboVoiced ? Math.pow(10, -22 / 20) : 0,
        db: roboVoiced ? -22.0 : -100,
        clarity: roboVoiced ? 0.90 : 0,
        isOnset: f === 0,
        stabilityCents: 3,
        vibratoRateHz: 0,
        vibratoDepthCents: 0,
        warmthRatio: 0.50,
        presenceRatio: 0.08,
        breathiness: 0.12,
        toneLabel: "Balanced"
      });

      tMs += 30;
    }
  });

  const expReport = VocalExpression.analyzePerformanceExpression(expressiveSamples, parsed, bounds);
  const roboReport = VocalExpression.analyzePerformanceExpression(roboticSamples, parsed, bounds);

  assert.strictEqual(expReport.hasEnoughData, true);
  assert.ok(expReport.emotionScore >= 82, `Expressive take must achieve high emotionScore (got ${expReport.emotionScore})`);
  assert.ok(expReport.pillars.dynamics >= 80, `Expressive take must achieve high dynamicsScore (got ${expReport.pillars.dynamics})`);
  assert.ok(expReport.dynamicsSummary.climaxLiftDb >= 4.0, `Expressive take must detect strong climax lift (got ${expReport.dynamicsSummary.climaxLiftDb} dB)`);
  assert.ok(expReport.vibratoBloomPct >= 50, `Expressive take must detect vibrato bloom (got ${expReport.vibratoBloomPct}%)`);
  assert.ok(expReport.emotionScore >= roboReport.emotionScore + 15, `Expressive take (${expReport.emotionScore}) must score >=15 pts higher on emotion than flat robotic take (${roboReport.emotionScore})`);
  assert.ok(expReport.pillars.dynamics >= roboReport.pillars.dynamics + 30, `Expressive dynamics (${expReport.pillars.dynamics}) must greatly beat flat robotic dynamics (${roboReport.pillars.dynamics})`);
  assert.ok(expReport.phrases.length >= 2, "Report must include phrase-by-phrase breakdown");
  assert.ok(expReport.bestMoment !== null, "Report must identify Best Emotional Moment");
  assert.ok(expReport.timeline.length >= 6, "Report must produce timeline points for Emotional Arc visualizer");
  assert.ok(roboReport.emotionalTips.some(t => t.toLowerCase().includes("dynamic")), "Flat robotic take must receive dynamic expression coaching");

  console.log("✔ Expression Test 2: 6-pillar emotion analysis distinguishes expressive vs flat robotic singing passed");
}

// Test 3: Pure-JS WSOLA/OLA Pitch Shifter Frequency Accuracy & Exact Duration Preservation
{
  const sr = 48000;
  const baseFreq = 220; // A3
  const input = synthTone([[baseFreq, 0.5]], sr, 0.55);

  const cases = [
    { st: 0, expectedHz: 220 },
    { st: 12, expectedHz: 440 },
    { st: 5, expectedHz: 220 * Math.pow(2, 5 / 12) },
    { st: -5, expectedHz: 220 * Math.pow(2, -5 / 12) }
  ];

  cases.forEach(c => {
    const shifted = VocalExpression.pitchShiftPcmOLA(input, c.st, sr);
    assert.strictEqual(shifted.length, input.length, `OLA shift (${c.st} st) must preserve exact sample duration`);
    // Analyze middle steady slice (4096 samples) with YIN pitch detector
    const midStart = Math.floor(shifted.length * 0.4);
    const slice = shifted.subarray(midStart, midStart + 4096);
    const det = PitchEngine.detectPitchYIN(slice, sr, { rmsGate: 0.005 });
    assert.strictEqual(det.voiced, true, `Shifted ${c.st} st tone must remain cleanly voiced`);
    const centErr = Math.abs(1200 * Math.log2(det.freq / c.expectedHz));
    assert.ok(centErr < 35, `OLA pitch shift (${c.st} st) must match target ${c.expectedHz.toFixed(1)} Hz within 35¢ (got ${det.freq} Hz, err ${centErr.toFixed(1)}¢)`);
  });

  console.log("✔ Pitch Shift Test 3: Pure-JS OLA pitch shifter (+12/-5/+5/0 st) preserves duration & exact pitch passed");
}

// Test 4: Multi-Track Song Parser, Synchronized Accompaniment Shift, Range Fit & Catalog Filtering
{
  const sampleSong = {
    id: "shift-sync-test",
    title: "Lean On Test",
    category: "C 5-Finger",
    tempo: 88,
    timeSig: "4/4",
    rh: "C4:2 E4:2 | G4:2 C5:2 | G4:2 E4:2 | C4:4",
    lh: "C3:4 | F2:4 | G2:4 | C3:4",
    dyads: "C4+E4:4 | F4+A4:4 | G4+B4:4 | C4+E4:4",
    lyrics: "Lean on | me when | you're not | strong"
  };

  const orig = VocalExercises.parseVocalSong(sampleSong, { rangeLowMidi: 48, rangeHighMidi: 72, transposeSemitones: 0 });
  const up5 = VocalExercises.parseVocalSong(sampleSong, { rangeLowMidi: 48, rangeHighMidi: 72, transposeSemitones: 5, detuneCents: -15 });

  assert.strictEqual(orig.accompaniment.length, 4, "Must parse all 4 chordal accompaniment events");
  assert.strictEqual(orig.phrases.length, 2, "4-bar song must group into two 2-bar lyric phrases");
  assert.strictEqual(orig.rangeFit.status, "comfortable", "C4..C5 sits comfortably inside C3..C5");
  assert.ok(orig.notes.some(n => n.isClimax && n.pitch === "C5"), "Highest peak C5 must be flagged as melodic climax");

  assert.strictEqual(up5.transposeShift, 5);
  assert.strictEqual(up5.detuneCents, -15);
  assert.strictEqual(up5.notes[0].midi - orig.notes[0].midi, 5, "Melody must shift +5 semitones");
  assert.strictEqual(up5.accompaniment[0].midis[0] - orig.accompaniment[0].midis[0], 5, "Backing chords must shift +5 semitones in exact lockstep");
  assert.strictEqual(up5.rangeFit.status, "out_of_range", "F4..F5 exceeds C3..C5 top by 5 st -> out_of_range");

  const sec = VocalExercises.getSongSectionBounds(orig, 2, 3);
  assert.strictEqual(sec.measureStart, 2);
  assert.strictEqual(sec.measureEnd, 3);
  assert.strictEqual(sec.startBeat, 4);
  assert.strictEqual(sec.endBeat, 12);

  const catalog = VocalExercises.mergeVocalSongCatalog([sampleSong]);
  const byLyric = VocalExercises.filterVocalSongs(catalog, { query: "strong" });
  assert.ok(byLyric.some(s => s.id === "shift-sync-test"), "filterVocalSongs must search inside lyrics");
  const byCat = VocalExercises.filterVocalSongs(catalog, { category: "C 5-Finger" });
  assert.strictEqual(byCat.length, 1);

  console.log("✔ Sing-Along Test 4: Multi-track accompaniment pitch shift, climax, range-fit, section slice & search passed");
}

console.log("=== ALL VOCAL EXPRESSION & PITCH-SHIFT TESTS PASSED! ===");
