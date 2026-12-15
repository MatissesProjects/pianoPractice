/**
 * theory.js - Educational Music Theory, Scales, Intervals, and Drill Engine
 * Compatible with both browser environments (window.MusicTheory) and Node.js.
 */

(function (root, factory) {
  const exp = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = exp;
  }
  if (root) {
    root.MusicTheory = exp;
  }
})(typeof self !== "undefined" ? self : (typeof global !== "undefined" ? global : this), function () {

  const NOTE_NAMES_SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const NOTE_NAMES_FLAT = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

  const NOTE_OFFSETS = {
    'C': 0, 'C#': 1, 'Db': 1,
    'D': 2, 'D#': 3, 'Eb': 3,
    'E': 4,
    'F': 5, 'F#': 6, 'Gb': 6,
    'G': 7, 'G#': 8, 'Ab': 8,
    'A': 9, 'A#': 10, 'Bb': 10,
    'B': 11
  };

  const INTERVAL_NAMES = {
    0: "Unison",
    1: "Minor 2nd (Half Step)",
    2: "Major 2nd (Whole Step)",
    3: "Minor 3rd",
    4: "Major 3rd",
    5: "Perfect 4th",
    6: "Tritone (Dim 5th / Aug 4th)",
    7: "Perfect 5th",
    8: "Minor 6th",
    9: "Major 6th",
    10: "Minor 7th",
    11: "Major 7th",
    12: "Octave"
  };

  const INTERVAL_PEDAGOGY = {
    0: { semitones: 0, name: "Unison", shortName: "P1", consonance: "Perfect Consonance", feeling: "Identical pitch anchor", songAsc: "Same Note Repeated (One Note Samba)", songDesc: "Same Note Repeated", mnemonicAsc: "Same Note Repeated (One Note Samba)", mnemonicDesc: "Same Note Repeated", example: ["C4", "C4"] },
    1: { semitones: 1, name: "Minor 2nd (Half Step)", shortName: "m2", consonance: "Sharp Dissonance", feeling: "Tense, suspenseful, adjacent keys", songAsc: "Jaws Theme / Pink Panther", songDesc: "Für Elise (Opening E–D♯)", mnemonicAsc: "Jaws Theme / Pink Panther", mnemonicDesc: "Für Elise (Opening E–D♯)", example: ["E4", "F4"] },
    2: { semitones: 2, name: "Major 2nd (Whole Step)", shortName: "M2", consonance: "Mild Dissonance", feeling: "Stepping forward along a scale", songAsc: "Happy Birthday / Silent Night", songDesc: "Mary Had a Little Lamb (E–D)", mnemonicAsc: "Happy Birthday / Silent Night", mnemonicDesc: "Mary Had a Little Lamb (E–D)", example: ["C4", "D4"] },
    3: { semitones: 3, name: "Minor 3rd", shortName: "m3", consonance: "Imperfect Consonance", feeling: "Melancholic, soulful, minor triad core", songAsc: "Greensleeves / Brahms Lullaby", songDesc: "Hey Jude (Opening)", mnemonicAsc: "Greensleeves / Brahms Lullaby", mnemonicDesc: "Hey Jude (Opening)", example: ["A4", "C5"] },
    4: { semitones: 4, name: "Major 3rd", shortName: "M3", consonance: "Imperfect Consonance", feeling: "Bright, warm, joyful major triad core", songAsc: "When the Saints Go Marching In / Oh When the Saints", songDesc: "Swing Low, Sweet Chariot / Beethoven 5th", mnemonicAsc: "When the Saints Go Marching In / Oh When the Saints", mnemonicDesc: "Swing Low, Sweet Chariot / Beethoven 5th", example: ["C4", "E4"] },
    5: { semitones: 5, name: "Perfect 4th", shortName: "P4", consonance: "Perfect Consonance", feeling: "Heraldic, open, suspended anticipation", songAsc: "Here Comes the Bride / Amazing Grace", songDesc: "O Come, All Ye Faithful", mnemonicAsc: "Here Comes the Bride / Amazing Grace", mnemonicDesc: "O Come, All Ye Faithful", example: ["C4", "F4"] },
    6: { semitones: 6, name: "Tritone (Dim 5th / Aug 4th)", shortName: "TT", consonance: "Restless Dissonance", feeling: "Unstable, dramatic, splits octave in half", songAsc: "The Simpsons / Maria (West Side Story)", songDesc: "YYZ (Rush)", mnemonicAsc: "The Simpsons / Maria (West Side Story)", mnemonicDesc: "YYZ (Rush)", example: ["C4", "F#4"] },
    7: { semitones: 7, name: "Perfect 5th", shortName: "P5", consonance: "Perfect Consonance", feeling: "Powerful, heroic, rock-solid harmonic pillar", songAsc: "Twinkle, Twinkle, Little Star / Star Wars Theme", songDesc: "Flintstones Theme", mnemonicAsc: "Twinkle, Twinkle, Little Star / Star Wars Theme", mnemonicDesc: "Flintstones Theme", example: ["C4", "G4"] },
    8: { semitones: 8, name: "Minor 6th", shortName: "m6", consonance: "Imperfect Consonance", feeling: "Bittersweet, romantic, yearning leap", songAsc: "The Entertainer (Main Leap)", songDesc: "Love Story Theme", mnemonicAsc: "The Entertainer (Main Leap)", mnemonicDesc: "Love Story Theme", example: ["E4", "C5"] },
    9: { semitones: 9, name: "Major 6th", shortName: "M6", consonance: "Imperfect Consonance", feeling: "Lyrical, pastoral, open warmth", songAsc: "My Bonnie Lies Over the Ocean / NBC Chimes", songDesc: "Nobody Knows the Trouble I've Seen", mnemonicAsc: "My Bonnie Lies Over the Ocean / NBC Chimes", mnemonicDesc: "Nobody Knows the Trouble I've Seen", example: ["C4", "A4"] },
    10: { semitones: 10, name: "Minor 7th", shortName: "m7", consonance: "Mild Dissonance", feeling: "Bluesy, jazzy dominant tension", songAsc: "Star Trek Original Theme / Somewhere", songDesc: "Watermelon Man", mnemonicAsc: "Star Trek Original Theme / Somewhere", mnemonicDesc: "Watermelon Man", example: ["C4", "Bb4"] },
    11: { semitones: 11, name: "Major 7th", shortName: "M7", consonance: "Sharp Dissonance", feeling: "Dreamy jazz shimmer pulling up to the octave", songAsc: "Take On Me (Chorus Leap)", songDesc: "I Love You (Cole Porter)", mnemonicAsc: "Take On Me (Chorus Leap)", mnemonicDesc: "I Love You (Cole Porter)", example: ["C4", "B4"] },
    12: { semitones: 12, name: "Octave", shortName: "P8", consonance: "Perfect Consonance", feeling: "Complete register doubling, soaring fullness", songAsc: "Somewhere Over the Rainbow", songDesc: "Singing in the Rain", mnemonicAsc: "Somewhere Over the Rainbow", mnemonicDesc: "Singing in the Rain", example: ["C4", "C5"] }
  };

  const SCALE_FORMULAS = {
    major: {
      name: "Major (Ionian)",
      intervals: [0, 2, 4, 5, 7, 9, 11, 12],
      stepFormula: "W - W - H - W - W - W - H",
      degrees: ["1", "2", "3", "4", "5", "6", "7", "8"],
      solfege: ["Do", "Re", "Mi", "Fa", "Sol", "La", "Ti", "Do"],
      harmonicRoles: ["Tonic (Home)", "Supertonic", "Mediant", "Subdominant", "Dominant", "Submediant", "Leading Tone", "Octave Tonic"],
      description: "Bright and uplifting; the bedrock foundation of Western music harmony. Built with Whole steps except between degrees 3–4 (Mi–Fa) and 7–8 (Ti–Do).",
      rhFinger: [1, 2, 3, 1, 2, 3, 4, 5],
      lhFinger: [5, 4, 3, 2, 1, 3, 2, 1]
    },
    natural_minor: {
      name: "Natural Minor (Aeolian)",
      intervals: [0, 2, 3, 5, 7, 8, 10, 12],
      stepFormula: "W - H - W - W - H - W - W",
      degrees: ["1", "2", "♭3", "4", "5", "♭6", "♭7", "8"],
      solfege: ["Do", "Re", "Me", "Fa", "Sol", "Le", "Te", "Do"],
      harmonicRoles: ["Tonic (Home)", "Supertonic", "Minor Mediant", "Subdominant", "Dominant", "Submediant", "Subtonic", "Octave Tonic"],
      description: "Somber, melancholic, and introspective mood. Lowering the 3rd, 6th, and 7th degrees creates dark emotional depth.",
      rhFinger: [1, 2, 3, 1, 2, 3, 4, 5],
      lhFinger: [5, 4, 3, 2, 1, 3, 2, 1]
    },
    harmonic_minor: {
      name: "Harmonic Minor",
      intervals: [0, 2, 3, 5, 7, 8, 11, 12],
      stepFormula: "W - H - W - W - H - W+H - H",
      degrees: ["1", "2", "♭3", "4", "5", "♭6", "7", "8"],
      solfege: ["Do", "Re", "Me", "Fa", "Sol", "Le", "Ti", "Do"],
      harmonicRoles: ["Tonic (Home)", "Supertonic", "Minor Mediant", "Subdominant", "Dominant", "Submediant", "Leading Tone (Raised 7th)", "Octave Tonic"],
      description: "Distinctive 1.5-step (3 semitones) skip between ♭6 and natural 7, creating a strong Leading Tone that pulls into the minor tonic.",
      rhFinger: [1, 2, 3, 1, 2, 3, 4, 5],
      lhFinger: [5, 4, 3, 2, 1, 3, 2, 1]
    },
    major_pentatonic: {
      name: "Major Pentatonic",
      intervals: [0, 2, 4, 7, 9, 12],
      stepFormula: "W - W - m3 - W - m3",
      degrees: ["1", "2", "3", "5", "6", "8"],
      solfege: ["Do", "Re", "Mi", "Sol", "La", "Do"],
      harmonicRoles: ["Tonic", "Supertonic", "Mediant", "Dominant", "Submediant", "Octave"],
      description: "5-note scale omitting the tense half-steps (degrees 4 and 7); impossible to play a 'wrong' note—folk, gospel, and country staple.",
      rhFinger: [1, 2, 3, 1, 2, 3],
      lhFinger: [5, 4, 3, 2, 1, 1]
    },
    minor_pentatonic: {
      name: "Minor Pentatonic",
      intervals: [0, 3, 5, 7, 10, 12],
      stepFormula: "m3 - W - W - m3 - W",
      degrees: ["1", "♭3", "4", "5", "♭7", "8"],
      solfege: ["Do", "Me", "Fa", "Sol", "Te", "Do"],
      harmonicRoles: ["Tonic", "Minor 3rd", "Subdominant", "Dominant", "Flat 7th", "Octave"],
      description: "Essential rock, blues, and pop improvisation framework using 5 soulful notes.",
      rhFinger: [1, 2, 3, 4, 5, 5],
      lhFinger: [5, 4, 3, 2, 1, 1]
    },
    blues: {
      name: "Blues Scale",
      intervals: [0, 3, 5, 6, 7, 10, 12],
      stepFormula: "m3 - W - H - H - m3 - W",
      degrees: ["1", "♭3", "4", "♭5", "5", "♭7", "8"],
      solfege: ["Do", "Me", "Fa", "Fi/Se", "Sol", "Te", "Do"],
      harmonicRoles: ["Tonic", "Minor 3rd", "Subdominant", "Blue Note (♭5)", "Dominant", "Flat 7th", "Octave"],
      description: "Minor pentatonic injected with the expressive chromatic 'blue note' (♭5 / tritone) for soulful tension and release.",
      rhFinger: [1, 2, 3, 4, 1, 2, 3],
      lhFinger: [5, 4, 3, 2, 1, 3, 1]
    },
    dorian: {
      name: "Dorian Mode",
      intervals: [0, 2, 3, 5, 7, 9, 10, 12],
      stepFormula: "W - H - W - W - W - H - W",
      degrees: ["1", "2", "♭3", "4", "5", "6", "♭7", "8"],
      solfege: ["Do", "Re", "Me", "Fa", "Sol", "La", "Te", "Do"],
      harmonicRoles: ["Tonic", "Supertonic", "Minor 3rd", "Subdominant", "Dominant", "Raised 6th (Dorian Color)", "Subtonic", "Octave"],
      description: "Minor scale with a bright raised 6th degree; hallmark of Scarborough Fair, Celtic folk, funk, and modal jazz.",
      rhFinger: [1, 2, 3, 1, 2, 3, 4, 5],
      lhFinger: [5, 4, 3, 2, 1, 3, 2, 1]
    },
    mixolydian: {
      name: "Mixolydian Mode",
      intervals: [0, 2, 4, 5, 7, 9, 10, 12],
      stepFormula: "W - W - H - W - W - H - W",
      degrees: ["1", "2", "3", "4", "5", "6", "♭7", "8"],
      solfege: ["Do", "Re", "Mi", "Fa", "Sol", "La", "Te", "Do"],
      harmonicRoles: ["Tonic", "Supertonic", "Major 3rd", "Subdominant", "Dominant", "Submediant", "Bluesy Flat 7th", "Octave"],
      description: "Major scale with a lowered ♭7th degree; staple of classic rock, blues-rock, and upbeat folk tunes.",
      rhFinger: [1, 2, 3, 1, 2, 3, 4, 5],
      lhFinger: [5, 4, 3, 2, 1, 3, 2, 1]
    }
  };

  const CHORD_TYPES = {
    "major": { name: "Major Triad", intervals: [0, 4, 7], symbol: "", recipe: "Root (0) + Major 3rd (+4 st) + Perfect 5th (+7 st)", stepMath: "4 half-steps + 3 half-steps", mood: "Bright, happy, confident, and resolved", rhFingers: [[1, 3, 5], [1, 2, 5], [1, 3, 5]], lhFingers: [[5, 3, 1], [5, 3, 1], [5, 2, 1]] },
    "minor": { name: "Minor Triad", intervals: [0, 3, 7], symbol: "m", recipe: "Root (0) + Minor 3rd (+3 st) + Perfect 5th (+7 st)", stepMath: "3 half-steps + 4 half-steps", mood: "Thoughtful, melancholic, and emotional", rhFingers: [[1, 3, 5], [1, 2, 5], [1, 3, 5]], lhFingers: [[5, 3, 1], [5, 3, 1], [5, 2, 1]] },
    "diminished": { name: "Diminished Triad", intervals: [0, 3, 6], symbol: "dim", recipe: "Root (0) + Minor 3rd (+3 st) + Diminished 5th (+6 st)", stepMath: "3 half-steps + 3 half-steps (stacked minor 3rds)", mood: "Suspenseful, unstable leading-tone tension", rhFingers: [[1, 3, 5], [1, 2, 5], [1, 3, 5]], lhFingers: [[5, 3, 1], [5, 3, 1], [5, 2, 1]] },
    "augmented": { name: "Augmented Triad", intervals: [0, 4, 8], symbol: "aug", recipe: "Root (0) + Major 3rd (+4 st) + Augmented 5th (+8 st)", stepMath: "4 half-steps + 4 half-steps (stacked major 3rds)", mood: "Dreamlike, mysterious, floating", rhFingers: [[1, 3, 5], [1, 2, 5], [1, 3, 5]], lhFingers: [[5, 3, 1], [5, 3, 1], [5, 2, 1]] },
    "sus4": { name: "Suspended 4th", intervals: [0, 5, 7], symbol: "sus4", recipe: "Root (0) + Perfect 4th (+5 st) + Perfect 5th (+7 st)", stepMath: "5 half-steps + 2 half-steps (replaces 3rd with 4th)", mood: "Open, floating, wants to resolve down to the 3rd", rhFingers: [[1, 4, 5], [1, 2, 5], [1, 3, 5]], lhFingers: [[5, 2, 1], [5, 3, 1], [5, 2, 1]] },
    "sus2": { name: "Suspended 2nd", intervals: [0, 2, 7], symbol: "sus2", recipe: "Root (0) + Major 2nd (+2 st) + Perfect 5th (+7 st)", stepMath: "2 half-steps + 5 half-steps (replaces 3rd with 2nd)", mood: "Modern, airy, cinematic openness", rhFingers: [[1, 2, 5], [1, 4, 5], [1, 2, 5]], lhFingers: [[5, 4, 1], [5, 2, 1], [5, 3, 1]] },
    "dom7": { name: "Dominant 7th", intervals: [0, 4, 7, 10], symbol: "7", recipe: "Major Triad (0, 4, 7) + Minor 7th (+10 st)", stepMath: "4 + 3 + 3 half-steps", mood: "Bluesy & classical V7 magnet pulling strongly home to I", rhFingers: [[1, 2, 3, 5], [1, 2, 4, 5], [1, 2, 3, 5], [1, 2, 4, 5]], lhFingers: [[5, 3, 2, 1], [5, 3, 2, 1], [5, 3, 2, 1], [5, 4, 2, 1]] },
    "maj7": { name: "Major 7th", intervals: [0, 4, 7, 11], symbol: "maj7", recipe: "Major Triad (0, 4, 7) + Major 7th (+11 st)", stepMath: "4 + 3 + 4 half-steps", mood: "Lush, warm, jazz & lo-fi sophistication", rhFingers: [[1, 2, 3, 5], [1, 2, 4, 5], [1, 2, 3, 5], [1, 2, 4, 5]], lhFingers: [[5, 3, 2, 1], [5, 3, 2, 1], [5, 3, 2, 1], [5, 4, 2, 1]] },
    "min7": { name: "Minor 7th", intervals: [0, 3, 7, 10], symbol: "m7", recipe: "Minor Triad (0, 3, 7) + Minor 7th (+10 st)", stepMath: "3 + 4 + 3 half-steps", mood: "Smooth, soulful, R&B and jazz ii7 staple", rhFingers: [[1, 2, 3, 5], [1, 2, 4, 5], [1, 2, 3, 5], [1, 2, 4, 5]], lhFingers: [[5, 3, 2, 1], [5, 3, 2, 1], [5, 3, 2, 1], [5, 4, 2, 1]] }
  };

  // Diatonic letter steps for staff geometry
  const DIATONIC_BASE = { 'C': 0, 'D': 1, 'E': 2, 'F': 3, 'G': 4, 'A': 5, 'B': 6 };
  const DIATONIC_LETTERS = ["C", "D", "E", "F", "G", "A", "B"];

  // Conservatory Authentic 12-Key Standard Fingerings (RH: 1=Thumb..5=Pinky, LH: 5=Pinky..1=Thumb)
  const MAJOR_SCALE_FINGERINGS = {
    "C":  { rh: [1, 2, 3, 1, 2, 3, 4, 5], lh: [5, 4, 3, 2, 1, 3, 2, 1] },
    "G":  { rh: [1, 2, 3, 1, 2, 3, 4, 5], lh: [5, 4, 3, 2, 1, 3, 2, 1] },
    "D":  { rh: [1, 2, 3, 1, 2, 3, 4, 5], lh: [5, 4, 3, 2, 1, 3, 2, 1] },
    "A":  { rh: [1, 2, 3, 1, 2, 3, 4, 5], lh: [5, 4, 3, 2, 1, 3, 2, 1] },
    "E":  { rh: [1, 2, 3, 1, 2, 3, 4, 5], lh: [5, 4, 3, 2, 1, 3, 2, 1] },
    "B":  { rh: [1, 2, 3, 1, 2, 3, 4, 5], lh: [4, 3, 2, 1, 4, 3, 2, 1] },
    "F#": { rh: [2, 3, 4, 1, 2, 3, 1, 2], lh: [4, 3, 2, 1, 3, 2, 1, 4] },
    "Gb": { rh: [2, 3, 4, 1, 2, 3, 1, 2], lh: [4, 3, 2, 1, 3, 2, 1, 4] },
    "Db": { rh: [2, 3, 1, 2, 3, 4, 1, 2], lh: [3, 2, 1, 4, 3, 2, 1, 3] },
    "C#": { rh: [2, 3, 1, 2, 3, 4, 1, 2], lh: [3, 2, 1, 4, 3, 2, 1, 3] },
    "Ab": { rh: [3, 4, 1, 2, 3, 1, 2, 3], lh: [3, 2, 1, 4, 3, 2, 1, 3] },
    "G#": { rh: [3, 4, 1, 2, 3, 1, 2, 3], lh: [3, 2, 1, 4, 3, 2, 1, 3] },
    "Eb": { rh: [3, 1, 2, 3, 4, 1, 2, 3], lh: [3, 2, 1, 4, 3, 2, 1, 3] },
    "D#": { rh: [3, 1, 2, 3, 4, 1, 2, 3], lh: [3, 2, 1, 4, 3, 2, 1, 3] },
    "Bb": { rh: [4, 1, 2, 3, 1, 2, 3, 4], lh: [3, 2, 1, 4, 3, 2, 1, 3] },
    "A#": { rh: [4, 1, 2, 3, 1, 2, 3, 4], lh: [3, 2, 1, 4, 3, 2, 1, 3] },
    "F":  { rh: [1, 2, 3, 4, 1, 2, 3, 4], lh: [5, 4, 3, 2, 1, 3, 2, 1] }
  };

  const MINOR_SCALE_FINGERINGS = {
    "C":  { rh: [1, 2, 3, 1, 2, 3, 4, 5], lh: [5, 4, 3, 2, 1, 3, 2, 1] },
    "G":  { rh: [1, 2, 3, 1, 2, 3, 4, 5], lh: [5, 4, 3, 2, 1, 3, 2, 1] },
    "D":  { rh: [1, 2, 3, 1, 2, 3, 4, 5], lh: [5, 4, 3, 2, 1, 3, 2, 1] },
    "A":  { rh: [1, 2, 3, 1, 2, 3, 4, 5], lh: [5, 4, 3, 2, 1, 3, 2, 1] },
    "E":  { rh: [1, 2, 3, 1, 2, 3, 4, 5], lh: [5, 4, 3, 2, 1, 3, 2, 1] },
    "B":  { rh: [1, 2, 3, 1, 2, 3, 4, 5], lh: [4, 3, 2, 1, 4, 3, 2, 1] },
    "F#": { rh: [2, 3, 1, 2, 3, 1, 2, 3], lh: [4, 3, 2, 1, 3, 2, 1, 4] },
    "Gb": { rh: [2, 3, 1, 2, 3, 1, 2, 3], lh: [4, 3, 2, 1, 3, 2, 1, 4] },
    "Db": { rh: [3, 4, 1, 2, 3, 1, 2, 3], lh: [3, 2, 1, 4, 3, 2, 1, 3] },
    "C#": { rh: [3, 4, 1, 2, 3, 1, 2, 3], lh: [3, 2, 1, 4, 3, 2, 1, 3] },
    "Ab": { rh: [3, 4, 1, 2, 3, 1, 2, 3], lh: [3, 2, 1, 3, 2, 1, 4, 3] },
    "G#": { rh: [3, 4, 1, 2, 3, 1, 2, 3], lh: [3, 2, 1, 3, 2, 1, 4, 3] },
    "Eb": { rh: [2, 1, 2, 3, 4, 1, 2, 3], lh: [2, 1, 4, 3, 2, 1, 3, 2] },
    "D#": { rh: [2, 1, 2, 3, 4, 1, 2, 3], lh: [2, 1, 4, 3, 2, 1, 3, 2] },
    "Bb": { rh: [2, 1, 2, 3, 1, 2, 3, 4], lh: [2, 1, 3, 2, 1, 4, 3, 2] },
    "A#": { rh: [2, 1, 2, 3, 1, 2, 3, 4], lh: [2, 1, 3, 2, 1, 4, 3, 2] },
    "F":  { rh: [1, 2, 3, 4, 1, 2, 3, 4], lh: [5, 4, 3, 2, 1, 3, 2, 1] }
  };

  function spellPitchOnLetter(targetMidi, targetLetter) {
    const naturalSemi = NOTE_OFFSETS[targetLetter];
    for (let oct = 0; oct <= 8; oct++) {
      const baseMidi = (oct + 1) * 12 + naturalSemi;
      const diff = targetMidi - baseMidi;
      if (Math.abs(diff) <= 2) {
        const acc = diff === 1 ? "#" : diff === -1 ? "b" : diff === 2 ? "##" : diff === -2 ? "bb" : "";
        return `${targetLetter}${acc}${oct}`;
      }
    }
    return midiToPitch(targetMidi, false);
  }

  function pitchToMidi(pitchStr, defaultOct = 4) {
    if (!pitchStr || pitchStr === "-") return null;
    const clean = pitchStr.trim();
    const match = clean.match(/^([A-G])([#b]?)([0-8])?$/);
    if (!match) return null;
    const letter = match[1];
    const acc = match[2] || "";
    const oct = match[3] !== undefined ? parseInt(match[3], 10) : defaultOct;
    const key = letter + acc;
    const semi = NOTE_OFFSETS[key];
    if (semi === undefined) return null;
    return (oct + 1) * 12 + semi;
  }

  function midiToPitch(midiNum, useFlat = false) {
    if (typeof midiNum !== "number" || isNaN(midiNum) || midiNum < 12 || midiNum > 127) return null;
    const oct = Math.floor(midiNum / 12) - 1;
    const semi = midiNum % 12;
    const names = useFlat ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP;
    return `${names[semi]}${oct}`;
  }

  function midiToFreq(midiNum) {
    if (typeof midiNum !== "number" || isNaN(midiNum)) return 0;
    return 440 * Math.pow(2, (midiNum - 69) / 12);
  }

  function pitchToFreq(pitchStr, defaultOct = 4) {
    const midi = pitchToMidi(pitchStr, defaultOct);
    return midi !== null ? midiToFreq(midi) : null;
  }

  function getDiatonicStep(pitchStr, defaultOct = 4) {
    if (!pitchStr || pitchStr === "-") return null;
    const clean = pitchStr.trim();
    const match = clean.match(/^([A-G])([#b]?)([0-8])?$/);
    if (!match) return null;
    const letter = match[1];
    const oct = match[3] !== undefined ? parseInt(match[3], 10) : defaultOct;
    return (oct - 4) * 7 + DIATONIC_BASE[letter];
  }

  function areEnharmonicEquivalent(pitchA, pitchB) {
    const midiA = pitchToMidi(pitchA);
    const midiB = pitchToMidi(pitchB);
    return midiA !== null && midiB !== null && midiA === midiB;
  }

  function generateScale(rootPitch, scaleType = "major", octave = 4) {
    const rootSemi = NOTE_OFFSETS[rootPitch];
    if (rootSemi === undefined) return null;
    const formula = SCALE_FORMULAS[scaleType] || SCALE_FORMULAS.major;

    const baseMidi = (octave + 1) * 12 + rootSemi;
    const useFlat = rootPitch.includes("b") || ["F", "Bb", "Eb", "Ab", "Db"].includes(rootPitch);

    const isHeptatonic = formula.intervals.length === 8; // 7 degrees + octave
    const rootLetter = rootPitch.charAt(0);
    const rootLetterIdx = DIATONIC_LETTERS.indexOf(rootLetter);

    const isMinorFamily = ["natural_minor", "harmonic_minor", "dorian"].includes(scaleType);
    const keyFingers = isHeptatonic
      ? (isMinorFamily ? MINOR_SCALE_FINGERINGS[rootPitch] : MAJOR_SCALE_FINGERINGS[rootPitch])
      : null;

    const rhArr = keyFingers ? keyFingers.rh : formula.rhFinger;
    const lhArr = keyFingers ? keyFingers.lh : formula.lhFinger;

    const notes = formula.intervals.map((interval, idx) => {
      const noteMidi = baseMidi + interval;
      let pitch;
      if (isHeptatonic && rootLetterIdx !== -1) {
        const targetLetter = DIATONIC_LETTERS[(rootLetterIdx + idx) % 7];
        pitch = spellPitchOnLetter(noteMidi, targetLetter);
      } else {
        pitch = midiToPitch(noteMidi, useFlat);
      }

      const rhF = rhArr[idx] || 1;
      const lhF = lhArr[idx] || 5;
      const prevRhF = idx > 0 ? (rhArr[idx - 1] || 1) : null;
      const prevLhF = idx > 0 ? (lhArr[idx - 1] || 5) : null;

      let rhTransition = null;
      if (idx > 0 && idx < formula.intervals.length - 1 && rhF === 1 && prevRhF > 1) {
        rhTransition = `Thumb Tuck (1 under ${prevRhF})`;
      } else if (idx > 0 && rhF > 1 && prevRhF === 1 && (rhF - prevRhF > 1)) {
        rhTransition = `Finger Cross (${rhF} over 1)`;
      }

      let lhTransition = null;
      if (idx > 0 && idx < formula.intervals.length - 1 && prevLhF === 1 && lhF > 1) {
        lhTransition = `Finger Cross (${lhF} over 1)`;
      } else if (idx > 0 && lhF === 1 && prevLhF > 2) {
        lhTransition = `Thumb Tuck (1 under ${prevLhF})`;
      }

      return {
        step: idx + 1,
        degreeIndex: idx,
        degree: (formula.degrees && formula.degrees[idx]) ? formula.degrees[idx] : String(idx + 1),
        solfege: (formula.solfege && formula.solfege[idx]) ? formula.solfege[idx] : "",
        harmonicRole: (formula.harmonicRoles && formula.harmonicRoles[idx]) ? formula.harmonicRoles[idx] : "",
        semitonesFromRoot: interval,
        midi: noteMidi,
        pitch: pitch,
        freq: midiToFreq(noteMidi),
        rhFinger: rhF,
        lhFinger: lhF,
        rhTransition: rhTransition,
        lhTransition: lhTransition
      };
    });

    return {
      root: rootPitch,
      scaleType: scaleType,
      name: `${rootPitch} ${formula.name}`,
      stepFormula: formula.stepFormula || "W - W - H - W - W - W - H",
      description: formula.description,
      notes: notes
    };
  }

  function getScalePedagogyInfo(rootPitch = "C", scaleType = "major", octave = 4) {
    const scale = generateScale(rootPitch, scaleType, octave);
    if (!scale) return null;
    const rhTucks = scale.notes.filter(n => n.rhTransition).map(n => ({ pitch: n.pitch, step: n.step, label: n.rhTransition }));
    const lhCrosses = scale.notes.filter(n => n.lhTransition).map(n => ({ pitch: n.pitch, step: n.step, label: n.lhTransition }));
    return {
      ...scale,
      rhTransitions: rhTucks,
      lhTransitions: lhCrosses,
      thumbTucksRH: rhTucks,
      fingerCrossesLH: lhCrosses
    };
  }

  function toPlayableScalePitch(pitchStr, midiNum, useFlat = false) {
    if (pitchStr && pitchToMidi(pitchStr) !== null) return pitchStr;
    return midiToPitch(midiNum, useFlat) || "C4";
  }

  function buildScalePracticeSong(options = {}) {
    const rawRoot = (options && options.root) ? String(options.root).trim() : "C";
    const root = NOTE_OFFSETS[rawRoot] !== undefined ? rawRoot : "C";
    const scaleType = (options && options.scaleType && SCALE_FORMULAS[options.scaleType]) ? options.scaleType : "major";
    const octaves = (options && Number(options.octaves) === 2) ? 2 : 1;
    const direction = (options && ["asc_desc", "asc", "desc"].includes(options.direction)) ? options.direction : "asc_desc";
    const handMode = (options && ["both_parallel", "rh_bass", "rh_only", "lh_only"].includes(options.handMode)) ? options.handMode : "both_parallel";
    const tempo = (options && typeof options.tempo === "number" && options.tempo >= 40 && options.tempo <= 200) ? Math.round(options.tempo) : 96;

    const formula = SCALE_FORMULAS[scaleType] || SCALE_FORMULAS.major;
    const rootSemi = NOTE_OFFSETS[root];
    const useFlat = root.includes("b") || ["F", "Bb", "Eb", "Ab", "Db", "Gb"].includes(root);

    // Choose safe starting octaves guaranteed to stay within 49-key range (C2=36 .. C6=84)
    const rhStartOct = (octaves === 2 && rootSemi > 0) ? 3 : 4;
    const lhStartOct = (octaves === 2) ? 2 : 3;

    function buildMultiOctaveNotes(startOct, isLH) {
      const oct1 = generateScale(root, scaleType, startOct);
      if (!oct1 || !oct1.notes || oct1.notes.length === 0) return [];
      const baseLen = oct1.notes.length;
      const result = [];

      if (octaves === 1) {
        oct1.notes.forEach(n => {
          result.push({
            ...n,
            playablePitch: toPlayableScalePitch(n.pitch, n.midi, useFlat)
          });
        });
      } else {
        const oct2 = generateScale(root, scaleType, startOct + 1);
        // First octave degrees 0..baseLen-2
        for (let i = 0; i < baseLen - 1; i++) {
          const n = oct1.notes[i];
          result.push({
            ...n,
            playablePitch: toPlayableScalePitch(n.pitch, n.midi, useFlat)
          });
        }
        // Second octave degrees 0..baseLen-1 (smooth conservatory turnaround)
        for (let i = 0; i < baseLen; i++) {
          const n = oct2.notes[i];
          let lhF = n.lhFinger;
          if (isLH && i === 0 && oct1.notes[0].lhFinger === 5 && oct1.notes[baseLen - 1].lhFinger === 1) {
            lhF = 1;
          }
          result.push({
            ...n,
            lhFinger: lhF,
            playablePitch: toPlayableScalePitch(n.pitch, n.midi, useFlat)
          });
        }
      }
      return result;
    }

    const rhAsc = buildMultiOctaveNotes(rhStartOct, false);
    const lhAsc = buildMultiOctaveNotes(lhStartOct, true);

    // Build extended ascending pitch pool for consonant diatonic 3rds dyads
    const rhExtOct = generateScale(root, scaleType, rhStartOct + octaves);
    const rhDyadPool = [
      ...rhAsc.map(n => ({ midi: n.midi, pitch: n.playablePitch })),
      ...(rhExtOct ? rhExtOct.notes.slice(1).map(n => ({ midi: n.midi, pitch: toPlayableScalePitch(n.pitch, n.midi, useFlat) })) : [])
    ];

    function applyDirection(arr) {
      if (direction === "asc") return [...arr];
      if (direction === "desc") return [...arr].reverse();
      return [...arr, ...[...arr].reverse().slice(1)];
    }

    const rhSeq = applyDirection(rhAsc);
    const lhSeq = applyDirection(lhAsc);

    // Pack N notes into exact 4/4 measures where all leading notes are quarter notes (:1)
    // and the final tonic note rings out for 1, 2, 3, or 4 beats to complete the final bar cleanly.
    const totalNotes = rhSeq.length;
    const remBeforeLast = (totalNotes - 1) % 4;
    const lastBeats = 4 - remBeforeLast; // Guaranteed in {1, 2, 3, 4}

    const rhMeasures = [];
    const rhFMeasures = [];
    const lhMeasures = [];
    const lhFMeasures = [];
    const dyadMeasures = [];
    const dyadFMeasures = [];
    const lyricMeasures = [];

    let curRh = [], curRhF = [], curLh = [], curLhF = [], curDyad = [], curDyadF = [], curLyr = [];
    let barBeats = 0;

    for (let i = 0; i < totalNotes; i++) {
      const isLast = (i === totalNotes - 1);
      const beats = isLast ? lastBeats : 1;
      const rn = rhSeq[i];
      const ln = lhSeq[i] || rn;

      // RH token & fingering
      curRh.push(`${rn.playablePitch}:${beats}`);
      curRhF.push(String(rn.rhFinger || 1));

      // LH parallel token & fingering (used for both_parallel and lh_only)
      curLh.push(`${ln.playablePitch}:${beats}`);
      curLhF.push(String(ln.lhFinger || 5));

      // Consonant scale-diatonic dyad (>= 3 semitones apart, <= C6=84, >= C2=36)
      const poolIdx = rhDyadPool.findIndex(p => p.midi === rn.midi);
      let partner = null;
      if (poolIdx !== -1) {
        for (let stepOffset = 2; stepOffset <= 4; stepOffset++) {
          const cand = rhDyadPool[poolIdx + stepOffset];
          if (cand && cand.midi <= 84 && (cand.midi - rn.midi) >= 3 && (cand.midi - rn.midi) <= 9) {
            partner = cand;
            break;
          }
        }
        if (!partner) {
          for (let stepOffset = 2; stepOffset <= 4; stepOffset++) {
            const cand = rhDyadPool[poolIdx - stepOffset];
            if (cand && cand.midi >= 36 && (rn.midi - cand.midi) >= 3 && (rn.midi - cand.midi) <= 9) {
              partner = cand;
              break;
            }
          }
        }
      }
      if (!partner) {
        const fallbackMidi = (rn.midi + 4 <= 84) ? rn.midi + 4 : rn.midi - 5;
        partner = { midi: fallbackMidi, pitch: midiToPitch(fallbackMidi, useFlat) };
      }
      const lowP = partner.midi < rn.midi ? partner.pitch : rn.playablePitch;
      const highP = partner.midi < rn.midi ? rn.playablePitch : partner.pitch;
      const spread = Math.abs(partner.midi - rn.midi);
      curDyad.push(`${lowP}+${highP}:${beats}`);
      curDyadF.push(spread >= 7 ? "1+5" : "1+3");

      // Solfege / scale degree lyric marker
      const cleanSolfege = (rn.solfege || "").split("/")[0] || rn.degree || "Do";
      const degTag = rn.degree ? `(${rn.degree})` : "";
      curLyr.push(`${cleanSolfege}${degTag}`);

      barBeats += beats;
      if (barBeats >= 4 || isLast) {
        rhMeasures.push(curRh.join(" "));
        rhFMeasures.push(curRhF.join(" "));
        lhMeasures.push(curLh.join(" "));
        lhFMeasures.push(curLhF.join(" "));
        dyadMeasures.push(curDyad.join(" "));
        dyadFMeasures.push(curDyadF.join(" "));
        lyricMeasures.push(curLyr.join(" "));
        curRh = []; curRhF = []; curLh = []; curLhF = []; curDyad = []; curDyadF = []; curLyr = [];
        barBeats = 0;
      }
    }

    // For rh_bass / rh_only, build harmonic bass root whole-note accompaniment per measure
    let finalLhStr = lhMeasures.join(" | ");
    let finalLhFStr = lhFMeasures.join(" | ");
    if (handMode === "rh_bass" || handMode === "rh_only") {
      const mCount = rhMeasures.length;
      const tonicMidi = lhAsc[0] ? lhAsc[0].midi : (48 + rootSemi);
      const safeDomMidi = (tonicMidi - 5 >= 36) ? (tonicMidi - 5) : (tonicMidi + 7);
      const tonicPitch = toPlayableScalePitch(lhAsc[0] ? lhAsc[0].pitch : null, tonicMidi, useFlat);
      const domPitch = midiToPitch(safeDomMidi, useFlat);
      const bassM = [];
      const bassFM = [];
      for (let m = 0; m < mCount; m++) {
        const useDom = (m > 0 && m < mCount - 1 && m % 2 === 1);
        bassM.push(`${useDom ? domPitch : tonicPitch}:4`);
        bassFM.push(useDom ? "1" : "5");
      }
      finalLhStr = bassM.join(" | ");
      finalLhFStr = bassFM.join(" | ");
    }

    const dirLabel = direction === "asc" ? "Ascending" : (direction === "desc" ? "Descending" : "Asc & Desc");
    const octLabel = octaves === 2 ? "2-Octave" : "1-Octave";
    const handLabel = handMode === "rh_bass" ? "RH + Bass" : (handMode === "rh_only" ? "RH Focus" : (handMode === "lh_only" ? "LH Focus" : "Both Hands"));
    const safeRootId = root.toLowerCase().replace("#", "sharp").replace("b", "flat");
    const generatedId = options.id || `scale-${safeRootId}-${scaleType.replace(/_/g, "-")}-${octaves}oct-${direction}-${handMode}`;
    const generatedTitle = options.title || `${root} ${formula.name} Scale (${octLabel} ${dirLabel})`;

    // Build thumb-tuck coaching tip
    const rhTucks = rhAsc.filter(n => n.rhTransition);
    const tuckHint = rhTucks.length > 0
      ? `Key transition: ${rhTucks[0].rhTransition} onto ${rhTucks[0].playablePitch}.`
      : "Keep wrists loose and fingers curved evenly across every key.";

    return {
      id: generatedId,
      title: generatedTitle,
      instrument: "grand_piano",
      category: "Scales",
      tempo,
      timeSig: "4/4",
      rh: rhMeasures.join(" | "),
      rhF: rhFMeasures.join(" | "),
      lh: finalLhStr,
      lhF: finalLhFStr,
      dyads: dyadMeasures.join(" | "),
      dyadsF: dyadFMeasures.join(" | "),
      tip: `${root} ${formula.name} (${formula.stepFormula}) — ${octLabel} ${dirLabel} (${handLabel}). ${tuckHint}`,
      lyrics: lyricMeasures.join(" | "),
      isGeneratedScale: Boolean(options.isGeneratedScale),
      scaleMeta: {
        root,
        scaleType,
        octaves,
        direction,
        handMode
      }
    };
  }

  function generateChord(rootPitch, chordType = "major", octave = 4, inversion = 0) {
    const rootSemi = NOTE_OFFSETS[rootPitch];
    if (rootSemi === undefined) return null;
    const typeDef = CHORD_TYPES[chordType] || CHORD_TYPES.major;

    const baseMidi = (octave + 1) * 12 + rootSemi;
    const useFlat = rootPitch.includes("b") || ["F", "Bb", "Eb", "Ab", "Db"].includes(rootPitch);

    let midiNotes = typeDef.intervals.map(intVal => baseMidi + intVal);

    // Apply inversion: shift bottom notes up an octave
    for (let inv = 0; inv < inversion && inv < midiNotes.length; inv++) {
      midiNotes[inv] += 12;
    }
    midiNotes.sort((a, b) => a - b);

    const pitchArray = midiNotes.map(m => midiToPitch(m, useFlat));

    let invLabel = "Root Position";
    if (inversion === 1) invLabel = "1st Inversion";
    if (inversion === 2) invLabel = "2nd Inversion";
    if (inversion === 3) invLabel = "3rd Inversion";

    const invIdx = Math.min(inversion, (typeDef.rhFingers ? typeDef.rhFingers.length - 1 : 0));
    const rhFingers = typeDef.rhFingers ? typeDef.rhFingers[invIdx] : [1, 3, 5];
    const lhFingers = typeDef.lhFingers ? typeDef.lhFingers[invIdx] : [5, 3, 1];

    return {
      root: rootPitch,
      chordType: chordType,
      typeName: typeDef.name,
      symbol: `${rootPitch}${typeDef.symbol}`,
      fullName: `${rootPitch}${typeDef.symbol} (${invLabel})`,
      inversion: inversion,
      inversionLabel: invLabel,
      midiNotes: midiNotes,
      pitches: pitchArray,
      freqs: midiNotes.map(midiToFreq),
      intervals: typeDef.intervals,
      recipe: typeDef.recipe || "",
      stepMath: typeDef.stepMath || "",
      mood: typeDef.mood || "",
      rhFingers: rhFingers,
      lhFingers: lhFingers
    };
  }

  function getChordConstructionRecipe(rootPitch = "C", chordType = "major", octaveOrInv = 4, invOrOctave = 0) {
    const isThirdArgOctave = octaveOrInv >= 3 && invOrOctave <= 3;
    const octave = isThirdArgOctave ? octaveOrInv : invOrOctave;
    const inversion = isThirdArgOctave ? invOrOctave : octaveOrInv;

    const chord = generateChord(rootPitch, chordType, octave, inversion);
    if (!chord) return null;
    const lhBassOct = (NOTE_OFFSETS[rootPitch] || 0) < 5 ? 3 : 2;
    const lhBassPitch = `${rootPitch}${lhBassOct}`;
    const roleLabelsByType = {
      major: ["Root (1)", "Major 3rd (3)", "Perfect 5th (5)"],
      minor: ["Root (1)", "Minor 3rd (♭3)", "Perfect 5th (5)"],
      diminished: ["Root (1)", "Minor 3rd (♭3)", "Dim 5th (♭5)"],
      augmented: ["Root (1)", "Major 3rd (3)", "Aug 5th (♯5)"],
      sus2: ["Root (1)", "Major 2nd (2)", "Perfect 5th (5)"],
      sus4: ["Root (1)", "Perfect 4th (4)", "Perfect 5th (5)"],
      dom7: ["Root (1)", "Major 3rd (3)", "Perfect 5th (5)", "Minor 7th (♭7)"],
      maj7: ["Root (1)", "Major 3rd (3)", "Perfect 5th (5)", "Major 7th (7)"],
      min7: ["Root (1)", "Minor 3rd (♭3)", "Perfect 5th (5)", "Minor 7th (♭7)"]
    };
    const baseRoles = roleLabelsByType[chordType] || roleLabelsByType.major;

    const intervalBreakdown = chord.intervals.map(semi => {
      const ped = INTERVAL_PEDAGOGY[semi % 12] || { name: `${semi} st`, shortName: `${semi}st` };
      return { semitones: semi, name: ped.name, shortName: ped.shortName };
    });

    const tones = chord.pitches.map((pitch, idx) => {
      const origIdx = (idx + inversion) % chord.intervals.length;
      const semi = chord.intervals[origIdx];
      const ped = INTERVAL_PEDAGOGY[semi % 12] || { name: `${semi} st`, shortName: `${semi}st` };
      return {
        roleLabel: baseRoles[origIdx] || `Tone ${idx + 1}`,
        pitch,
        midi: chord.midiNotes[idx],
        freq: chord.freqs[idx],
        semitonesFromRoot: semi,
        intervalName: ped.name,
        rhFinger: chord.rhFingers[idx] || 1,
        lhFinger: chord.lhFingers[idx] || 5
      };
    });

    return {
      ...chord,
      lhBassPitch,
      lhBassMidi: pitchToMidi(lhBassPitch),
      lhBassFreq: pitchToFreq(lhBassPitch),
      intervalBreakdown,
      tones,
      semitoneFormula: chord.intervals.join(" – ")
    };
  }

  function getInterval(pitch1, pitch2) {
    const m1 = pitchToMidi(pitch1);
    const m2 = pitchToMidi(pitch2);
    if (m1 === null || m2 === null) return null;
    const semitones = Math.abs(m2 - m1);
    let name = INTERVAL_NAMES[semitones];
    if (!name) {
      const mod = semitones % 12;
      if (mod === 0) {
        name = `${Math.floor(semitones / 12)} Octaves`;
      } else {
        name = INTERVAL_NAMES[mod] ? `${INTERVAL_NAMES[mod]} (+${Math.floor(semitones / 12)} oct)` : `${semitones} semitones`;
      }
    }
    return {
      semitones: semitones,
      name: name,
      octaves: Math.floor(semitones / 12)
    };
  }

  // Sight Reading Flashcard Generator
  const FLASHCARD_PRESETS = {
    treble_basic: {
      name: "Treble Clef Primer (C4 – G5)",
      clef: "treble",
      pitches: ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5", "D5", "E5", "F5", "G5"]
    },
    bass_basic: {
      name: "Bass Clef Primer (C3 – C4)",
      clef: "bass",
      pitches: ["C3", "D3", "E3", "F3", "G3", "A3", "B3", "C4"]
    },
    grand_staff: {
      name: "Grand Staff (Bass & Treble)",
      clef: "grand",
      pitches: ["F2", "G2", "A2", "B2", "C3", "D3", "E3", "F3", "G3", "A3", "B3", "C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5", "D5", "E5"]
    },
    accidentals: {
      name: "Black Keys & Accidentals (♯ / ♭)",
      clef: "treble",
      pitches: ["C#4", "D#4", "F#4", "G#4", "A#4", "Db4", "Eb4", "Gb4", "Ab4", "Bb4", "C#5", "D#5", "F#5"]
    },
    ledger_lines: {
      name: "Ledger Line Master (High & Low Extremes)",
      clef: "grand",
      pitches: ["C2", "D2", "E2", "F2", "A5", "B5", "C6", "D6"]
    }
  };

  // ==========================================
  // ADAPTIVE SPACED-REPETITION SYSTEM (SRS)
  // ==========================================
  const SRS_STORAGE_KEY = "piano_srs_stats";

  function getSRSStorage() {
    if (typeof localStorage === "undefined") return {};
    try {
      const data = localStorage.getItem(SRS_STORAGE_KEY);
      return data ? JSON.parse(data) : {};
    } catch (e) {
      return {};
    }
  }

  function saveSRSStorage(data) {
    if (typeof localStorage === "undefined") return;
    try {
      localStorage.setItem(SRS_STORAGE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function recordSRSAttempt(pitchOrId, isCorrect, responseTimeMs = 1500) {
    if (!pitchOrId) return;
    const stats = getSRSStorage();
    const cur = stats[pitchOrId] || { attempts: 0, errors: 0, correct: 0, avgResponseMs: 1500, streak: 0 };
    cur.attempts++;
    if (isCorrect) {
      cur.correct++;
      cur.streak++;
    } else {
      cur.errors++;
      cur.streak = 0;
    }
    const cleanTime = Math.max(200, Math.min(10000, responseTimeMs));
    cur.avgResponseMs = Math.round(cur.avgResponseMs * 0.65 + cleanTime * 0.35);
    stats[pitchOrId] = cur;
    saveSRSStorage(stats);
    return cur;
  }

  function getSRSItemStats(pitchOrId) {
    const stats = getSRSStorage();
    return stats[pitchOrId] || { attempts: 0, errors: 0, correct: 0, avgResponseMs: 1500, streak: 0 };
  }

  function getAllSRSStats() {
    return getSRSStorage();
  }

  function clearSRSStats() {
    if (typeof localStorage !== "undefined") {
      try { localStorage.removeItem(SRS_STORAGE_KEY); } catch (e) {}
    }
  }

  function getSRSMasteryLevel(pitchOrId) {
    const item = getSRSItemStats(pitchOrId);
    if (!item || item.attempts < 2) return "new"; // Not enough data
    const errorRate = item.errors / item.attempts;
    if (errorRate <= 0.15 && item.avgResponseMs < 1400 && item.streak >= 2) return "mastered";
    if (errorRate > 0.35 || item.avgResponseMs > 2000) return "needs_practice";
    return "learning";
  }

  function getRandomFlashcard(presetKey = "treble_basic", excludePitch = null, useSRS = true) {
    const preset = FLASHCARD_PRESETS[presetKey] || FLASHCARD_PRESETS.treble_basic;
    let pool = [...preset.pitches];
    if (excludePitch && pool.length > 1) {
      pool = pool.filter(p => p !== excludePitch);
    }

    let targetPitch;
    if (useSRS && pool.length > 1) {
      // Weight selection so difficult notes (needs_practice) appear 3.5x more often
      const weights = pool.map(pitch => {
        const mastery = getSRSMasteryLevel(pitch);
        if (mastery === "needs_practice") return 3.5;
        if (mastery === "new") return 2.2;
        if (mastery === "learning") return 1.8;
        return 1.0; // mastered
      });
      const totalWeight = weights.reduce((sum, w) => sum + w, 0);
      let randVal = Math.random() * totalWeight;
      for (let i = 0; i < pool.length; i++) {
        randVal -= weights[i];
        if (randVal <= 0) {
          targetPitch = pool[i];
          break;
        }
      }
      if (!targetPitch) targetPitch = pool[pool.length - 1];
    } else {
      const randomIndex = Math.floor(Math.random() * pool.length);
      targetPitch = pool[randomIndex];
    }

    const midi = pitchToMidi(targetPitch);

    let clef = preset.clef;
    if (clef === "grand") {
      // Notes >= C4 drawn in treble, notes < C4 drawn in bass
      clef = midi >= 60 ? "treble" : "bass";
    }

    // Determine distractor multiple-choice options
    const allNoteLetters = ["C", "D", "E", "F", "G", "A", "B"];
    const targetLetter = targetPitch.replace(/[0-9]/g, "");
    const distractors = allNoteLetters
      .filter(l => l !== targetLetter)
      .sort(() => 0.5 - Math.random())
      .slice(0, 3);
    const options = [targetLetter, ...distractors].sort(() => 0.5 - Math.random());

    return {
      pitch: targetPitch,
      noteLetter: targetLetter,
      clef: clef,
      midi: midi,
      freq: midiToFreq(midi),
      diatonicStep: getDiatonicStep(targetPitch),
      options: options,
      presetName: preset.name,
      srsMastery: getSRSMasteryLevel(targetPitch),
      srsStats: getSRSItemStats(targetPitch)
    };
  }

  function pickSRSWeightedItem(items, getKeyFn, useSRS = true) {
    if (!items || items.length === 0) return null;
    if (!useSRS || items.length === 1) {
      return items[Math.floor(Math.random() * items.length)];
    }
    const weights = items.map(item => {
      const key = getKeyFn(item);
      const mastery = getSRSMasteryLevel(key);
      if (mastery === "needs_practice") return 3.5;
      if (mastery === "new") return 2.2;
      if (mastery === "learning") return 1.8;
      return 1.0; // mastered
    });
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    let randVal = Math.random() * totalWeight;
    for (let i = 0; i < items.length; i++) {
      randVal -= weights[i];
      if (randVal <= 0) {
        return items[i];
      }
    }
    return items[items.length - 1];
  }

  // Ear Training Quiz Generator (with Adaptive Spaced-Repetition weighting)
  function generateEarTrainingChallenge(type = "pitch_match", useSRS = true) {
    if (type === "pitch_match") {
      const pitches = ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"];
      const target = pickSRSWeightedItem(pitches, p => p, useSRS);
      return {
        type: "pitch_match",
        prompt: "Listen to the note and play it back!",
        targetPitch: target,
        midi: pitchToMidi(target),
        freq: pitchToFreq(target),
        srsKey: target,
        srsMastery: getSRSMasteryLevel(target),
        srsStats: getSRSItemStats(target)
      };
    } else if (type === "interval_recognition") {
      const rootPitches = ["C4", "D4", "E4", "F4", "G4"];
      const testIntervals = [
        { semitones: 2, label: "Major 2nd" },
        { semitones: 4, label: "Major 3rd" },
        { semitones: 5, label: "Perfect 4th" },
        { semitones: 7, label: "Perfect 5th" },
        { semitones: 12, label: "Octave" }
      ];
      const root = rootPitches[Math.floor(Math.random() * rootPitches.length)];
      const chosenInterval = pickSRSWeightedItem(testIntervals, i => i.label, useSRS);
      const rootMidi = pitchToMidi(root);
      const targetMidi = rootMidi + chosenInterval.semitones;

      const distractors = testIntervals
        .filter(i => i.label !== chosenInterval.label)
        .sort(() => 0.5 - Math.random())
        .slice(0, 3)
        .map(i => i.label);

      const options = [chosenInterval.label, ...distractors].sort(() => 0.5 - Math.random());
      const ped = INTERVAL_PEDAGOGY[chosenInterval.semitones] || {};

      return {
        type: "interval_recognition",
        prompt: "Listen to the two notes. Which interval is it?",
        rootPitch: root,
        rootMidi: rootMidi,
        targetPitch: midiToPitch(targetMidi),
        targetMidi: targetMidi,
        semitones: chosenInterval.semitones,
        correctInterval: chosenInterval.label,
        mnemonicAsc: ped.songAsc || "",
        mnemonicDesc: ped.songDesc || "",
        feeling: ped.feeling || "",
        consonance: ped.consonance || "",
        options: options,
        srsKey: chosenInterval.label,
        srsMastery: getSRSMasteryLevel(chosenInterval.label),
        srsStats: getSRSItemStats(chosenInterval.label)
      };
    } else if (type === "chord_quality") {
      const roots = ["C4", "D4", "E4", "F4", "G4", "A4"];
      const qualities = ["major", "minor"];
      const root = roots[Math.floor(Math.random() * roots.length)];
      const quality = pickSRSWeightedItem(qualities, q => q === "major" ? "Major Triad" : "Minor Triad", useSRS);
      const srsKey = quality === "major" ? "Major Triad" : "Minor Triad";
      const chord = generateChord(root.replace("4", ""), quality, 4);

      return {
        type: "chord_quality",
        prompt: "Listen to the triad. Is it Major or Minor?",
        chord: chord,
        correctQuality: srsKey,
        options: ["Major Triad", "Minor Triad"],
        srsKey: srsKey,
        srsMastery: getSRSMasteryLevel(srsKey),
        srsStats: getSRSItemStats(srsKey)
      };
    }
  }

  // Circle of Fifths Key Signatures Reference
  const CIRCLE_OF_FIFTHS = [
    { key: "C", sharps: 0, flats: 0, relativeMinor: "Am", accidentalsList: [] },
    { key: "G", sharps: 1, flats: 0, relativeMinor: "Em", accidentalsList: ["F#"] },
    { key: "D", sharps: 2, flats: 0, relativeMinor: "Bm", accidentalsList: ["F#", "C#"] },
    { key: "A", sharps: 3, flats: 0, relativeMinor: "F#m", accidentalsList: ["F#", "C#", "G#"] },
    { key: "E", sharps: 4, flats: 0, relativeMinor: "C#m", accidentalsList: ["F#", "C#", "G#", "D#"] },
    { key: "B", sharps: 5, flats: 0, relativeMinor: "G#m", accidentalsList: ["F#", "C#", "G#", "D#", "A#"] },
    { key: "F#", sharps: 6, flats: 0, relativeMinor: "D#m", accidentalsList: ["F#", "C#", "G#", "D#", "A#", "E#"] },
    { key: "Db", sharps: 0, flats: 5, relativeMinor: "Bbm", accidentalsList: ["Bb", "Eb", "Ab", "Db", "Gb"] },
    { key: "Ab", sharps: 0, flats: 4, relativeMinor: "Fm", accidentalsList: ["Bb", "Eb", "Ab", "Db"] },
    { key: "Eb", sharps: 0, flats: 3, relativeMinor: "Cm", accidentalsList: ["Bb", "Eb", "Ab"] },
    { key: "Bb", sharps: 0, flats: 2, relativeMinor: "Gm", accidentalsList: ["Bb", "Eb"] },
    { key: "F", sharps: 0, flats: 1, relativeMinor: "Dm", accidentalsList: ["Bb"] }
  ];

  // Multi-Level Harmony Generation Engine
  function diatonicStepToPitch(step, accidentalMap = {}) {
    if (typeof step !== "number" || isNaN(step)) return null;
    const base = ((step % 7) + 7) % 7;
    const oct = Math.floor(step / 7) + 4;
    const letter = DIATONIC_LETTERS[base];
    const acc = accidentalMap[letter] || "";
    return `${letter}${acc}${oct}`;
  }

  function detectKeyAccidentals(song) {
    const map = {};
    if (!song) return map;
    const allNotes = ((song.rh || "") + " " + (song.lh || "")).match(/[A-G][#b]?[0-8]/g) || [];
    allNotes.forEach(n => {
      const m = n.match(/^([A-G])([#b]?)/);
      if (m && m[2]) {
        map[m[1]] = m[2];
      }
    });
    return map;
  }

  function harmonizePitch(pitchStr, harmonyType = "thirds", accidentalMap = {}) {
    if (!pitchStr || pitchStr === "-") return "-";
    const subPitches = pitchStr.split("+").filter(p => p !== "-");
    if (subPitches.length === 0) return "-";
    const root = subPitches[0];
    const step = getDiatonicStep(root);
    if (step === null) return pitchStr;

    let harmPitches = [root];

    if (harmonyType === "thirds") {
      const p3 = diatonicStepToPitch(step + 2, accidentalMap);
      harmPitches = [root, p3];
    } else if (harmonyType === "thirds_below") {
      const p3b = diatonicStepToPitch(step - 2, accidentalMap);
      harmPitches = [p3b, root];
    } else if (harmonyType === "fifths") {
      const p5 = diatonicStepToPitch(step + 4, accidentalMap);
      harmPitches = [root, p5];
    } else if (harmonyType === "sixths") {
      const p6 = diatonicStepToPitch(step + 5, accidentalMap);
      harmPitches = [root, p6];
    } else if (harmonyType === "octaves") {
      const p8 = diatonicStepToPitch(step + 7, accidentalMap);
      harmPitches = [root, p8];
    } else if (harmonyType === "triads") {
      const p3 = diatonicStepToPitch(step + 2, accidentalMap);
      const p5 = diatonicStepToPitch(step + 4, accidentalMap);
      harmPitches = [root, p3, p5];
    }

    const valid = harmPitches.filter(Boolean);
    const sorted = [...new Set(valid)].sort((a, b) => {
      const mA = pitchToMidi(a) ?? 0;
      const mB = pitchToMidi(b) ?? 0;
      return mA - mB;
    });

    return sorted.join("+");
  }

  function harmonizeToken(tokenStr, harmonyType = "thirds", accidentalMap = {}, fingerStr = "1") {
    if (!tokenStr || tokenStr === "-" || tokenStr === "|") return { token: tokenStr, finger: "-" };
    const parts = tokenStr.split(":");
    const pitch = parts[0];
    const beatsPart = parts[1] ? `:${parts[1]}` : "";
    if (pitch === "-") return { token: `-${beatsPart}`, finger: "-" };

    const harmonizedPitch = harmonizePitch(pitch, harmonyType, accidentalMap);

    let finger = "1+3";
    if (harmonyType === "fifths" || harmonyType === "sixths" || harmonyType === "octaves") {
      finger = "1+5";
    } else if (harmonyType === "triads") {
      finger = "1+3+5";
    }

    return {
      token: `${harmonizedPitch}${beatsPart}`,
      finger: finger
    };
  }

  function generateSongHarmonies(song, harmonyType = "thirds") {
    if (!song) return { dyads: "", dyadsF: "" };
    if (harmonyType === "song" && song.dyads) {
      return { dyads: song.dyads, dyadsF: song.dyadsF || "" };
    }

    const accMap = detectKeyAccidentals(song);
    const rhMeasures = (song.rh || "").split("|").map(m => m.trim().split(/\s+/).filter(Boolean));
    const rhFMeasures = (song.rhF || "").split("|").map(m => m.trim().split(/\s+/).filter(Boolean));

    const dyadMeasures = [];
    const dyadFMeasures = [];

    rhMeasures.forEach((measureTokens, mIdx) => {
      const fTokens = rhFMeasures[mIdx] || [];
      const mDyad = [];
      const mDyadF = [];

      measureTokens.forEach((tok, tIdx) => {
        const res = harmonizeToken(tok, harmonyType, accMap, fTokens[tIdx]);
        mDyad.push(res.token);
        mDyadF.push(res.finger);
      });

      dyadMeasures.push(mDyad.join(" "));
      dyadFMeasures.push(mDyadF.join(" "));
    });

    return {
      dyads: dyadMeasures.join(" | "),
      dyadsF: dyadFMeasures.join(" | ")
    };
  }

  // ==========================================
  // LEFT-HAND ACCOMPANIMENT & HARMONY ENGINE
  // ==========================================
  const LH_ACCOMPANIMENT_STYLES = [
    { id: "song", label: "Song Arrangement (Default)", description: "Play the authentic left-hand bass arrangement as written in repertoire." },
    { id: "roots", label: "Single Roots (1-Note Primer)", description: "Simplifies chords to single root notes with finger 5. Ideal for Level 1/2 beginners." },
    { id: "fifths", label: "Open 5ths (Root + 5th)", description: "Rich, resonant open-fifth power chords (1-5) for rock, pop, and classical." },
    { id: "octaves", label: "Bass Octaves (8ves)", description: "Powerful acoustic bass octaves (1-8) providing orchestral weight and anchor." },
    { id: "triads", label: "Full Triads (1-3-5)", description: "Diatonic root-position triads (1-3-5) for rich harmonic accompaniment." },
    { id: "thirds", label: "Thirds (3rds Above)", description: "Warm harmonic dyad intervals of a third (1-3) above the bass root." }
  ];

  function extractBassRoot(pitchStr) {
    if (!pitchStr || pitchStr === "-") return "-";
    const subPitches = pitchStr.split("+").filter(p => p !== "-");
    if (subPitches.length === 0) return "-";
    if (subPitches.length === 1) return subPitches[0];

    const sorted = [...subPitches].sort((a, b) => {
      const mA = pitchToMidi(a) ?? 0;
      const mB = pitchToMidi(b) ?? 0;
      return mA - mB;
    });
    return sorted[0];
  }

  function transformLeftHandPitch(pitchStr, lhStyle = "song", accidentalMap = {}) {
    if (!pitchStr || pitchStr === "-") return "-";
    if (lhStyle === "song") return pitchStr;

    const root = extractBassRoot(pitchStr);
    if (root === "-") return "-";
    if (lhStyle === "roots") return root;

    const step = getDiatonicStep(root);
    if (step === null) return root;

    let resultPitches = [root];

    if (lhStyle === "fifths") {
      const p5 = diatonicStepToPitch(step + 4, accidentalMap);
      resultPitches = [root, p5];
    } else if (lhStyle === "octaves") {
      const p8 = diatonicStepToPitch(step + 7, accidentalMap);
      resultPitches = [root, p8];
    } else if (lhStyle === "triads") {
      const p3 = diatonicStepToPitch(step + 2, accidentalMap);
      const p5 = diatonicStepToPitch(step + 4, accidentalMap);
      resultPitches = [root, p3, p5];
    } else if (lhStyle === "thirds") {
      const p3 = diatonicStepToPitch(step + 2, accidentalMap);
      resultPitches = [root, p3];
    }

    const valid = resultPitches.filter(Boolean);
    const sorted = [...new Set(valid)].sort((a, b) => {
      const mA = pitchToMidi(a) ?? 0;
      const mB = pitchToMidi(b) ?? 0;
      return mA - mB;
    });

    return sorted.join("+");
  }

  function transformLeftHandToken(tokenStr, lhStyle = "song", accidentalMap = {}, fingerStr = "5") {
    if (!tokenStr || tokenStr === "-" || tokenStr === "|") return { token: tokenStr, finger: "-" };
    if (lhStyle === "song") return { token: tokenStr, finger: fingerStr };

    const tied = tokenStr.includes("~");
    const clean = tokenStr.replace(/~/g, "");
    const parts = clean.split(":");
    const pitch = parts[0];
    const beatsPart = parts[1] ? `:${parts[1]}` : "";
    if (pitch === "-") return { token: `-${beatsPart}${tied ? "~" : ""}`, finger: "-" };

    const transformedPitch = transformLeftHandPitch(pitch, lhStyle, accidentalMap);

    let finger = "5";
    if (lhStyle === "fifths" || lhStyle === "octaves") {
      finger = "5+1";
    } else if (lhStyle === "triads") {
      finger = "5+3+1";
    } else if (lhStyle === "thirds") {
      finger = "5+3";
    }

    return {
      token: `${transformedPitch}${beatsPart}${tied ? "~" : ""}`,
      finger: finger
    };
  }

  function generateLeftHandAccompaniment(song, lhStyle = "song") {
    if (!song) return { lh: "", lhF: "" };
    if (lhStyle === "song") {
      return { lh: song.lh || "", lhF: song.lhF || "" };
    }

    const accMap = detectKeyAccidentals(song);
    let lhSource = song.lh || "";
    let lhFSource = song.lhF || "";

    // If song has no LH at all, synthesize baseline from RH
    if (!lhSource.trim() && song.rh) {
      const rhM = (song.rh || "").split("|").map(m => m.trim().split(/\s+/).filter(Boolean));
      const synthM = [];
      const synthFM = [];
      let expBeats = 4;
      if (song.timeSig) {
        const [n, d] = song.timeSig.split("/");
        expBeats = (parseFloat(n) || 4) * (4 / (parseFloat(d) || 4));
      }
      rhM.forEach(measureTokens => {
        const firstMelody = measureTokens.find(t => !t.startsWith("-"));
        let bassPitch = "C3";
        if (firstMelody) {
          const rawP = firstMelody.split(":")[0].split("+")[0];
          const m = rawP.match(/^([A-G])([#b]?)([0-8])?$/);
          if (m) {
            bassPitch = `${m[1]}${m[2] || ""}3`;
          }
        }
        synthM.push(`${bassPitch}:${expBeats}`);
        synthFM.push("5");
      });
      lhSource = synthM.join(" | ");
      lhFSource = synthFM.join(" | ");
    }

    const lhMeasures = lhSource.split("|").map(m => m.trim().split(/\s+/).filter(Boolean));
    const lhFMeasures = lhFSource.split("|").map(m => m.trim().split(/\s+/).filter(Boolean));

    const outMeasures = [];
    const outFMeasures = [];

    lhMeasures.forEach((measureTokens, mIdx) => {
      const fTokens = lhFMeasures[mIdx] || [];
      const mLH = [];
      const mLHF = [];

      measureTokens.forEach((tok, tIdx) => {
        const res = transformLeftHandToken(tok, lhStyle, accMap, fTokens[tIdx] || "5");
        mLH.push(res.token);
        mLHF.push(res.finger);
      });

      outMeasures.push(mLH.join(" "));
      outFMeasures.push(mLHF.join(" "));
    });

    return {
      lh: outMeasures.join(" | "),
      lhF: outFMeasures.join(" | ")
    };
  }

  // ==========================================
  // CHORD PROGRESSIONS & VOICE-LEADING GYM
  // ==========================================
  const PROGRESSION_TEMPLATES = {
    pop_anthem: {
      id: "pop_anthem",
      name: "Pop Anthem (I – V – vi – IV)",
      numerals: ["I", "V", "vi", "IV"],
      description: "The most iconic progression in modern pop and rock (100+ global hit songs)."
    },
    jazz_turnaround: {
      id: "jazz_turnaround",
      name: "Jazz Turnaround (ii7 – V7 – Imaj7)",
      numerals: ["ii7", "V7", "Imaj7"],
      description: "The fundamental harmonic engine of standard jazz repertoire."
    },
    classical_cadence: {
      id: "classical_cadence",
      name: "Classical Cadence (I – IV – I64 – V7 – I)",
      numerals: ["I", "IV", "I64", "V7", "I"],
      description: "Standard conservatory voice-leading cadence with cadential 6/4 tonic resolution."
    },
    andalusian: {
      id: "andalusian",
      name: "Andalusian Cadence (i – VII – VI – V)",
      numerals: ["i", "VII", "VI", "V"],
      description: "Descending flamenco and dramatic classical minor cadence."
    },
    doo_wop: {
      id: "doo_wop",
      name: "50s Doo-Wop (I – vi – IV – V)",
      numerals: ["I", "vi", "IV", "V"],
      description: "Timeless 1950s rock, rhythm & blues, and soul progression."
    }
  };

  // Convert key root and Roman numeral into detailed chord data
  function getNumeralChordInfo(keyRoot = "C", numeral = "I") {
    const isMinorKey = keyRoot.endsWith("m") || ["Am", "Dm", "Em"].includes(keyRoot);
    const cleanKey = keyRoot.replace(/m$/, "");
    const tonicSemi = NOTE_OFFSETS[cleanKey] ?? 0;
    const useFlat = cleanKey.includes("b") || ["F", "Bb", "Eb", "Ab", "Db"].includes(cleanKey);

    const majorScaleOffsets = [0, 2, 4, 5, 7, 9, 11];
    const naturalMinorScaleOffsets = [0, 2, 3, 5, 7, 8, 10];
    const scaleOffsets = isMinorKey ? naturalMinorScaleOffsets : majorScaleOffsets;

    let degree = 0; // 0-based scale degree
    let chordType = "major";
    let is64 = false;

    switch (numeral) {
      case "I": degree = 0; chordType = "major"; break;
      case "i": degree = 0; chordType = "minor"; break;
      case "ii": degree = 1; chordType = "minor"; break;
      case "ii7": degree = 1; chordType = "m7"; break;
      case "iii": degree = 2; chordType = "minor"; break;
      case "IV": degree = 3; chordType = "major"; break;
      case "iv": degree = 3; chordType = "minor"; break;
      case "V": degree = 4; chordType = "major"; break;
      case "V7": degree = 4; chordType = "7"; break;
      case "vi": degree = 5; chordType = "minor"; break;
      case "VI": degree = 5; chordType = "major"; break;
      case "VII": degree = 6; chordType = "major"; break;
      case "vii°": degree = 6; chordType = "dim"; break;
      case "Imaj7": degree = 0; chordType = "maj7"; break;
      case "I64": degree = 0; chordType = "major"; is64 = true; break;
      default: degree = 0; chordType = "major";
    }

    const rootSemi = (tonicSemi + scaleOffsets[degree]) % 12;
    const rootName = useFlat ? NOTE_NAMES_FLAT[rootSemi] : NOTE_NAMES_SHARP[rootSemi];

    let intervals = [0, 4, 7];
    if (chordType === "minor") intervals = [0, 3, 7];
    else if (chordType === "dim") intervals = [0, 3, 6];
    else if (chordType === "7") intervals = [0, 4, 7, 10];
    else if (chordType === "maj7") intervals = [0, 4, 7, 11];
    else if (chordType === "m7") intervals = [0, 3, 7, 10];

    // LH Bass pitch: normally root in octave 2 or 3; for I64 bass is 5th of triad
    const bassDegreeOffset = is64 ? scaleOffsets[(degree + 4) % 7] : scaleOffsets[degree];
    const bassSemi = (tonicSemi + bassDegreeOffset) % 12;
    const bassName = (useFlat ? NOTE_NAMES_FLAT[bassSemi] : NOTE_NAMES_SHARP[bassSemi]) + (bassSemi < 5 ? "3" : "2");

    const chordPitchClasses = intervals.map(int => (rootSemi + int) % 12);

    return {
      numeral,
      keyRoot,
      rootName,
      chordType,
      chordName: `${rootName}${chordType === 'minor' ? 'm' : chordType === '7' ? '7' : chordType === 'maj7' ? 'maj7' : chordType === 'm7' ? 'm7' : chordType === 'dim' ? 'dim' : ''}${is64 ? ' (6/4)' : ''}`,
      rootSemi,
      intervals,
      pitchClasses: chordPitchClasses,
      lhBassPitch: bassName,
      is64
    };
  }

  // Voice-Leading Optimizer: Minimizes total semitone finger displacement between successive chords
  function optimizeProgressionVoiceLeading(keyRoot = "C", progressionKey = "pop_anthem") {
    const template = PROGRESSION_TEMPLATES[progressionKey] || PROGRESSION_TEMPLATES.pop_anthem;
    const chords = template.numerals.map(num => getNumeralChordInfo(keyRoot, num));

    const voicedSteps = [];
    let prevVoicingMidis = null;

    for (let cIdx = 0; cIdx < chords.length; cIdx++) {
      const chord = chords[cIdx];

      if (cIdx === 0) {
        // Initial chord: close root position centered in octave 4 (MIDI 60-68)
        let rootMidi = 60 + ((chord.rootSemi - (60 % 12) + 12) % 12);
        if (rootMidi > 67) rootMidi -= 12;
        const rhMidis = chord.intervals.map(int => rootMidi + int);
        prevVoicingMidis = rhMidis;

        const useFlat = keyRoot.includes("b") || ["F", "Bb", "Eb", "Ab"].includes(keyRoot);
        const rhPitches = rhMidis.map(m => midiToPitch(m, useFlat));

        voicedSteps.push({
          index: cIdx,
          numeral: chord.numeral,
          chordName: chord.chordName,
          lhPitch: chord.lhBassPitch,
          lhMidi: pitchToMidi(chord.lhBassPitch),
          rhMidis: rhMidis,
          rhPitches: rhPitches,
          voicingName: "Root Position",
          semitoneMovement: 0,
          description: template.description
        });
      } else {
        // Evaluate candidate voicings across inversions and octaves (MIDI 53 to 84)
        const candidateVoicings = [];
        const numVoices = chord.intervals.length;

        for (let oct = 3; oct <= 5; oct++) {
          const baseRoot = (oct + 1) * 12 + chord.rootSemi;
          for (let inv = 0; inv < numVoices; inv++) {
            const rawMidis = chord.intervals.map((int, i) => {
              const noteM = baseRoot + int;
              return i < inv ? noteM + 12 : noteM;
            }).sort((a, b) => a - b);

            if (rawMidis[0] >= 53 && rawMidis[rawMidis.length - 1] <= 84) {
              candidateVoicings.push({
                midis: rawMidis,
                inversionName: inv === 0 ? "Root Position" : inv === 1 ? "1st Inversion" : inv === 2 ? "2nd Inversion" : "3rd Inversion"
              });
            }
          }
        }

        // Minimize distance metric: sum |curr[i] - prev[i]|
        let bestCandidate = candidateVoicings[0] || { midis: prevVoicingMidis, inversionName: "Root Position" };
        let minCost = Infinity;

        candidateVoicings.forEach(cand => {
          let cost = 0;
          const len = Math.min(cand.midis.length, prevVoicingMidis.length);
          for (let v = 0; v < len; v++) {
            cost += Math.abs(cand.midis[v] - prevVoicingMidis[v]);
          }
          if (cand.midis.length !== prevVoicingMidis.length) {
            cost += Math.abs(cand.midis.length - prevVoicingMidis.length) * 4;
          }
          // Slight penalty for moving too far from middle C range (MIDI 65)
          const avgPitch = cand.midis.reduce((s, m) => s + m, 0) / cand.midis.length;
          cost += Math.abs(avgPitch - 65) * 0.25;

          if (cost < minCost) {
            minCost = cost;
            bestCandidate = cand;
          }
        });

        const useFlat = keyRoot.includes("b") || ["F", "Bb", "Eb", "Ab"].includes(keyRoot);
        const rhPitches = bestCandidate.midis.map(m => midiToPitch(m, useFlat));

        voicedSteps.push({
          index: cIdx,
          numeral: chord.numeral,
          chordName: chord.chordName,
          lhPitch: chord.lhBassPitch,
          lhMidi: pitchToMidi(chord.lhBassPitch),
          rhMidis: bestCandidate.midis,
          rhPitches: rhPitches,
          voicingName: bestCandidate.inversionName,
          semitoneMovement: Math.round(minCost),
          description: template.description
        });

        prevVoicingMidis = bestCandidate.midis;
      }
    }

    return {
      progressionId: progressionKey,
      progressionName: template.name,
      description: template.description,
      key: keyRoot,
      steps: voicedSteps,
      totalMovement: voicedSteps.reduce((sum, s) => sum + s.semitoneMovement, 0)
    };
  }

  // REAL-TIME POLYPHONIC CHORD RECOGNITION ENGINE
  function identifyActiveChord(activeNotesArray) {
    if (!activeNotesArray || activeNotesArray.length === 0) return null;

    // Normalize input to array of { num: number, pitch: string }
    const normalizedNotes = activeNotesArray.map(item => {
      if (typeof item === "string") {
        const num = pitchToMidi(item);
        return { num, pitch: item };
      }
      if (item && typeof item.num === "number") {
        return { num: item.num, pitch: item.pitch || midiToPitch(item.num) };
      }
      return null;
    }).filter(Boolean);

    if (normalizedNotes.length === 0) return null;
    if (normalizedNotes.length === 1) {
      const rootName = NOTE_NAMES_SHARP[normalizedNotes[0].num % 12];
      return { name: normalizedNotes[0].pitch, type: "Single Pitch", root: rootName };
    }

    const sorted = [...normalizedNotes].sort((a, b) => a.num - b.num);
    const bassPc = sorted[0].num % 12;
    const bassName = NOTE_NAMES_SHARP[bassPc];
    const uniquePitchClasses = [...new Set(sorted.map(n => n.num % 12))];

    // 1. Octaves & Unisons (all notes share same pitch class)
    if (uniquePitchClasses.length === 1) {
      const rootName = NOTE_NAMES_SHARP[uniquePitchClasses[0]];
      return { name: `${rootName} Octave`, type: "Octave / Unison", root: rootName };
    }

    // 2. Dyads & 2-Pitch-Class Combinations
    if (uniquePitchClasses.length === 2) {
      const p1 = sorted[0].num % 12;
      const p2 = sorted.find(n => (n.num % 12) !== p1).num % 12;
      const diff = (p2 - p1 + 12) % 12;

      if (diff === 7) {
        return { name: `${NOTE_NAMES_SHARP[p1]}5`, type: "Power Chord", root: NOTE_NAMES_SHARP[p1] };
      }
      if (diff === 5) {
        return { name: `${NOTE_NAMES_SHARP[p2]}5 / ${NOTE_NAMES_SHARP[p1]}`, type: "Inverted 5th", root: NOTE_NAMES_SHARP[p2] };
      }

      const intervalNames = {
        1: "Minor 2nd", 2: "Major 2nd", 3: "Minor 3rd", 4: "Major 3rd",
        5: "Perfect 4th", 6: "Tritone", 7: "Perfect 5th",
        8: "Minor 6th", 9: "Major 6th", 10: "Minor 7th", 11: "Major 7th"
      };
      const chordName = `${NOTE_NAMES_SHARP[p1]} + ${NOTE_NAMES_SHARP[p2]}`;
      return { name: chordName, type: intervalNames[diff] || "Dyad", root: NOTE_NAMES_SHARP[p1] };
    }

    // 3. Triads, 7ths, 9ths, Shells & Inversions
    const chordDefinitions = [
      // Standard Triads
      { sig: "0,4,7", nameSuffix: "Major", type: "Major Triad" },
      { sig: "0,3,7", nameSuffix: "Minor", type: "Minor Triad" },
      { sig: "0,3,6", nameSuffix: "Diminished", type: "Dim Triad" },
      { sig: "0,4,8", nameSuffix: "Augmented", type: "Aug Triad" },
      { sig: "0,5,7", nameSuffix: "sus4", type: "Suspended 4th" },
      { sig: "0,2,7", nameSuffix: "sus2", type: "Suspended 2nd" },

      // 7th Chords
      { sig: "0,4,7,11", nameSuffix: "maj7", type: "Major 7th" },
      { sig: "0,4,7,10", nameSuffix: "7", type: "Dominant 7th" },
      { sig: "0,3,7,10", nameSuffix: "m7", type: "Minor 7th" },
      { sig: "0,3,6,10", nameSuffix: "m7b5", type: "Half-Diminished 7th" },
      { sig: "0,3,6,9", nameSuffix: "dim7", type: "Diminished 7th" },
      { sig: "0,3,7,11", nameSuffix: "m(maj7)", type: "Minor-Major 7th" },
      { sig: "0,4,8,10", nameSuffix: "aug7", type: "Augmented 7th" },
      { sig: "0,2,7,10", nameSuffix: "7sus4", type: "Suspended 7th" },

      // 6th Chords
      { sig: "0,4,7,9", nameSuffix: "6", type: "6th Chord" },
      { sig: "0,3,7,9", nameSuffix: "m6", type: "Minor 6th" },

      // Added tone chords
      { sig: "0,2,4,7", nameSuffix: "add9", type: "Add9 Chord" },
      { sig: "0,2,3,7", nameSuffix: "m(add9)", type: "Minor Add9" },

      // Shell Voicings (No 5th)
      { sig: "0,4,10", nameSuffix: "7 (no 5th)", type: "Dominant 7th Shell" },
      { sig: "0,4,11", nameSuffix: "maj7 (no 5th)", type: "Major 7th Shell" },
      { sig: "0,3,10", nameSuffix: "m7 (no 5th)", type: "Minor 7th Shell" },

      // Extended 9ths
      { sig: "0,2,4,7,10", nameSuffix: "9", type: "Dominant 9th" },
      { sig: "0,2,4,7,11", nameSuffix: "maj9", type: "Major 9th" },
      { sig: "0,2,3,7,10", nameSuffix: "m9", type: "Minor 9th" }
    ];

    const matches = [];

    for (let r of uniquePitchClasses) {
      const rootName = NOTE_NAMES_SHARP[r];
      const intervals = uniquePitchClasses.map(pc => (pc - r + 12) % 12).sort((a, b) => a - b);
      const sig = intervals.join(",");

      for (const def of chordDefinitions) {
        if (sig === def.sig) {
          const isRootPosition = (bassPc === r);
          const separator = /^[0-9]|^(maj|m[0-9]|sus|dim|aug|add)/.test(def.nameSuffix) ? "" : " ";
          let chordName = `${rootName}${separator}${def.nameSuffix}`.trim();
          let chordType = def.type;

          if (!isRootPosition) {
            chordName = `${chordName} / ${bassName}`;
            const bassInterval = (bassPc - r + 12) % 12;
            if (bassInterval === 3 || bassInterval === 4) {
              chordType = "1st Inversion";
            } else if (bassInterval === 6 || bassInterval === 7 || bassInterval === 8) {
              chordType = "2nd Inversion";
            } else if (bassInterval === 9 || bassInterval === 10 || bassInterval === 11) {
              chordType = "3rd Inversion";
            } else {
              chordType = "Slash Chord";
            }
          }

          matches.push({
            root: r,
            rootName,
            isRootPosition,
            name: chordName,
            type: chordType,
            def
          });
        }
      }
    }

    if (matches.length > 0) {
      // Prioritize root-position match where bass matches candidate root
      const rootPosMatch = matches.find(m => m.isRootPosition);
      if (rootPosMatch) {
        return { name: rootPosMatch.name, type: rootPosMatch.type, root: rootPosMatch.rootName };
      }
      return { name: matches[0].name, type: matches[0].type, root: matches[0].rootName };
    }

    const pitchPills = sorted.map(n => n.pitch).join(" + ");
    return { name: pitchPills, type: "Multi-Note Cluster", root: bassName };
  }

  // ==========================================
  // POLYPHONIC VOICING & CROSS-OCTAVE ANALYZER (Milestone 46)
  // ==========================================
  const CHORD_FX_MOOD_THEMES = {
    single: {
      id: "single",
      label: "Single Note",
      accentColor: "#fbbf24",
      glowColor: "rgba(251, 191, 36, 0.45)",
      borderColor: "rgba(251, 191, 36, 0.45)",
      bgTint: "rgba(251, 191, 36, 0.06)"
    },
    octave: {
      id: "octave",
      label: "Octave Power",
      accentColor: "#e879f9",
      glowColor: "rgba(232, 121, 249, 0.55)",
      borderColor: "rgba(232, 121, 249, 0.55)",
      bgTint: "rgba(232, 121, 249, 0.09)"
    },
    dyad: {
      id: "dyad",
      label: "Harmonic Dyad",
      accentColor: "#38bdf8",
      glowColor: "rgba(56, 189, 248, 0.5)",
      borderColor: "rgba(56, 189, 248, 0.5)",
      bgTint: "rgba(56, 189, 248, 0.08)"
    },
    major: {
      id: "major",
      label: "Bright Major",
      accentColor: "#34d399",
      glowColor: "rgba(52, 211, 153, 0.55)",
      borderColor: "rgba(52, 211, 153, 0.55)",
      bgTint: "rgba(16, 185, 129, 0.1)"
    },
    minor: {
      id: "minor",
      label: "Deep Minor",
      accentColor: "#818cf8",
      glowColor: "rgba(129, 140, 248, 0.55)",
      borderColor: "rgba(129, 140, 248, 0.55)",
      bgTint: "rgba(99, 102, 241, 0.11)"
    },
    dominant: {
      id: "dominant",
      label: "Dominant / Jazz",
      accentColor: "#fb923c",
      glowColor: "rgba(251, 146, 60, 0.55)",
      borderColor: "rgba(251, 146, 60, 0.55)",
      bgTint: "rgba(249, 115, 22, 0.1)"
    },
    diminished: {
      id: "diminished",
      label: "Tension / Dim-Aug",
      accentColor: "#f43f5e",
      glowColor: "rgba(244, 63, 94, 0.55)",
      borderColor: "rgba(244, 63, 94, 0.55)",
      bgTint: "rgba(244, 63, 94, 0.1)"
    },
    suspended: {
      id: "suspended",
      label: "Open Suspended",
      accentColor: "#22d3ee",
      glowColor: "rgba(34, 211, 238, 0.55)",
      borderColor: "rgba(34, 211, 238, 0.55)",
      bgTint: "rgba(6, 182, 212, 0.1)"
    },
    cluster: {
      id: "cluster",
      label: "Polychord / Cluster",
      accentColor: "#f472b6",
      glowColor: "rgba(244, 114, 182, 0.5)",
      borderColor: "rgba(244, 114, 182, 0.5)",
      bgTint: "rgba(236, 72, 153, 0.09)"
    }
  };

  function classifyChordMoodTheme(category, chordInfo) {
    if (category === "single") return CHORD_FX_MOOD_THEMES.single;
    if (category === "octave") return CHORD_FX_MOOD_THEMES.octave;
    if (category === "dyad") return CHORD_FX_MOOD_THEMES.dyad;
    if (category === "cluster") return CHORD_FX_MOOD_THEMES.cluster;

    const name = (chordInfo && chordInfo.name ? chordInfo.name : "").toLowerCase();
    const type = (chordInfo && chordInfo.type ? chordInfo.type : "").toLowerCase();

    if (type.includes("dim") || type.includes("aug") || name.includes("dim") || name.includes("aug") || name.includes("m7b5")) {
      return CHORD_FX_MOOD_THEMES.diminished;
    }
    if (type.includes("suspended") || name.includes("sus")) {
      return CHORD_FX_MOOD_THEMES.suspended;
    }
    if (type.includes("dominant") || type.includes("9th") || /\b[a-g][#b]?7(\b|\s)/.test(name)) {
      return CHORD_FX_MOOD_THEMES.dominant;
    }
    if (type.includes("minor") || /\b[a-g][#b]?m(\b|7|6|9|\()/.test(name) || name.includes("minor")) {
      return CHORD_FX_MOOD_THEMES.minor;
    }
    return CHORD_FX_MOOD_THEMES.major;
  }

  /**
   * Analyzes currently sounding notes to distinguish single notes, dyads, full chords,
   * octave unisons, and cross-octave / multi-octave voicings, producing structured
   * visual & audio FX plans.
   */
  function analyzePlayedVoicing(activeNotesArray) {
    if (!activeNotesArray || activeNotesArray.length === 0) return null;

    const normalized = [];
    const seenMidi = new Set();
    for (const item of activeNotesArray) {
      let num = null;
      let pitch = null;
      if (typeof item === "string") {
        num = pitchToMidi(item);
        pitch = item;
      } else if (typeof item === "number" && !isNaN(item)) {
        num = Math.round(item);
        pitch = midiToPitch(num);
      } else if (item && typeof item.num === "number") {
        num = Math.round(item.num);
        pitch = item.pitch || midiToPitch(num);
      }
      if (num !== null && num >= 0 && num <= 127 && !seenMidi.has(num)) {
        seenMidi.add(num);
        normalized.push({
          num,
          pitch: pitch || midiToPitch(num),
          pc: num % 12,
          noteName: NOTE_NAMES_SHARP[num % 12],
          octave: Math.floor(num / 12) - 1
        });
      }
    }

    if (normalized.length === 0) return null;
    normalized.sort((a, b) => a.num - b.num);

    const chord = identifyActiveChord(normalized);
    const noteCount = normalized.length;
    const pcCounts = new Map();
    normalized.forEach(n => pcCounts.set(n.pc, (pcCounts.get(n.pc) || 0) + 1));

    const uniquePitchClassCount = pcCounts.size;
    const doubledPitchClasses = [];
    for (const [pc, count] of pcCounts.entries()) {
      if (count >= 2) doubledPitchClasses.push(NOTE_NAMES_SHARP[pc]);
    }
    const hasOctaveDoubling = doubledPitchClasses.length > 0;

    const lowest = normalized[0];
    const highest = normalized[normalized.length - 1];
    const semitoneSpan = highest.num - lowest.num;
    const octaveSpan = Math.floor(semitoneSpan / 12);
    const remainderSemitones = semitoneSpan % 12;
    const octavesTouched = [...new Set(normalized.map(n => n.octave))].sort((a, b) => a - b);
    const spansOctaves = semitoneSpan >= 12;
    const crossesOctaveBoundary = octavesTouched.length >= 2;
    const hasBass = lowest.num < 60;
    const hasTreble = highest.num >= 60;
    const isTwoHandSplit = hasBass && hasTreble;

    let category = "single";
    if (noteCount === 1) {
      category = "single";
    } else if (uniquePitchClassCount === 1) {
      category = "octave";
    } else if (uniquePitchClassCount === 2) {
      category = "dyad";
    } else if (chord && chord.type && chord.type !== "Multi-Note Cluster") {
      category = "chord";
    } else {
      category = "cluster";
    }

    const isChord = (category === "chord");
    const isPolyphonic = (noteCount >= 2);

    let voicingSpread = "Single Note";
    if (category === "octave") {
      voicingSpread = octaveSpan >= 2 ? "Multi-Octave Unison" : "Octave Unison";
    } else if (noteCount >= 2) {
      if (semitoneSpan >= 24) voicingSpread = "Wide Multi-Octave";
      else if (semitoneSpan >= 12) voicingSpread = "Open Voicing";
      else voicingSpread = "Close Voicing";
    }

    let spanLabel = "Unison";
    if (semitoneSpan > 0) {
      if (semitoneSpan < 12) {
        spanLabel = `${INTERVAL_NAMES[semitoneSpan] || (semitoneSpan + " st")} (${semitoneSpan} st)`;
      } else if (remainderSemitones === 0) {
        spanLabel = octaveSpan === 1 ? "1 Octave (12 st)" : `${octaveSpan} Octaves (${semitoneSpan} st)`;
      } else {
        const remShort = (INTERVAL_PEDAGOGY[remainderSemitones] && INTERVAL_PEDAGOGY[remainderSemitones].shortName)
          ? INTERVAL_PEDAGOGY[remainderSemitones].shortName
          : `${remainderSemitones}st`;
        spanLabel = `${octaveSpan} Oct + ${remShort} (${semitoneSpan} st)`;
      }
    }

    const moodTheme = classifyChordMoodTheme(category, chord);

    // Deterministic audio/visual FX plan
    let fxMode = "single";
    if (category === "octave") {
      fxMode = "octave";
    } else if ((isChord || category === "cluster") && spansOctaves) {
      fxMode = "spread_chord";
    } else if (isChord || category === "cluster") {
      fxMode = "chord";
    } else if (category === "dyad") {
      fxMode = spansOctaves ? "spread_dyad" : "dyad";
    }

    const stereoSpread = noteCount <= 1
      ? 0
      : Math.min(0.95, Number((0.25 + (semitoneSpan / 36) * 0.7).toFixed(2)));
    const padGain = (category === "single")
      ? 0
      : (isChord ? (spansOctaves ? 0.22 : 0.17) : (category === "octave" ? 0.16 : 0.1));
    const shimmerOctaveShift = spansOctaves ? 12 : 0;
    const subBassReinforce = spansOctaves && isTwoHandSplit;

    return {
      notes: normalized,
      noteCount,
      uniquePitchClassCount,
      chord,
      category,
      isChord,
      isPolyphonic,
      lowestMidi: lowest.num,
      highestMidi: highest.num,
      lowestPitch: lowest.pitch,
      highestPitch: highest.pitch,
      semitoneSpan,
      octaveSpan,
      remainderSemitones,
      octavesTouched,
      spansOctaves,
      crossesOctaveBoundary,
      doubledPitchClasses,
      hasOctaveDoubling,
      voicingSpread,
      spanLabel,
      handSplit: {
        hasBass,
        hasTreble,
        isTwoHandSplit
      },
      moodTheme,
      fxPlan: {
        mode: fxMode,
        stereoSpread,
        padGain,
        shimmerOctaveShift,
        subBassReinforce,
        arpSuggested: isChord || spansOctaves
      }
    };
  }

  /**
   * Computes the next upward (or downward) inversion of any played array of MIDI notes
   * for interactive chord exploration.
   */
  function invertPlayedVoicing(midiArray, direction = 1) {
    if (!Array.isArray(midiArray) || midiArray.length < 2) return midiArray ? [...midiArray] : [];
    const sorted = [...new Set(midiArray.map(n => Math.round(n)).filter(n => !isNaN(n)))].sort((a, b) => a - b);
    if (sorted.length < 2) return sorted;

    if (direction >= 0) {
      const low = sorted.shift();
      let raised = low + 12;
      while (raised <= sorted[sorted.length - 1] && raised + 12 <= 108) {
        raised += 12;
      }
      if (raised > 108) {
        // Shift whole voicing down an octave first to stay in piano range
        return sorted.map(n => Math.max(21, n - 12)).concat(Math.min(108, low)).sort((a, b) => a - b);
      }
      sorted.push(raised);
      return sorted.sort((a, b) => a - b);
    } else {
      const high = sorted.pop();
      let lowered = high - 12;
      while (lowered >= sorted[0] && lowered - 12 >= 21) {
        lowered -= 12;
      }
      if (lowered < 21) {
        return sorted.map(n => Math.min(108, n + 12)).concat(Math.max(21, high)).sort((a, b) => a - b);
      }
      sorted.unshift(lowered);
      return sorted.sort((a, b) => a - b);
    }
  }

  // STANDARD KEYBOARD HARDWARE PRESETS
  const STANDARD_KEYBOARD_PRESETS = [
    { id: "88", name: "88 Keys (Full Grand: A0 – C8)", count: 88, startMidi: 21, endMidi: 108 },
    { id: "76", name: "76 Keys (Stage: E1 – G7)", count: 76, startMidi: 28, endMidi: 103 },
    { id: "73", name: "73 Keys (Stage: E1 – E7)", count: 73, startMidi: 28, endMidi: 100 },
    { id: "61", name: "61 Keys (Standard: C2 – C7)", count: 61, startMidi: 36, endMidi: 96 },
    { id: "49", name: "49 Keys (Studio: C2 – C6)", count: 49, startMidi: 36, endMidi: 84 },
    { id: "37", name: "37 Keys (Default: C2 – C5)", count: 37, startMidi: 36, endMidi: 72 },
    { id: "32", name: "32 Keys (Mini Synth: F2 – C5)", count: 32, startMidi: 41, endMidi: 72 },
    { id: "25", name: "25 Keys (Mini: C3 – C5)", count: 25, startMidi: 48, endMidi: 72 }
  ];

  function extractTokensPitches(voiceStr) {
    if (!voiceStr) return [];
    const tokens = voiceStr.split("|").join(" ").split(/\s+/).filter(Boolean);
    const pitches = [];
    for (const t of tokens) {
      const clean = t.replace(/~/g, "");
      const [pitchPart] = clean.split(":");
      if (!pitchPart || pitchPart === "-") continue;
      const subNotes = pitchPart.split("+").filter(p => p && p !== "-");
      pitches.push(...subNotes);
    }
    return pitches;
  }

  function getRangeFromMidis(midiArray) {
    if (!midiArray || midiArray.length === 0) {
      return { minMidi: null, maxMidi: null, minPitch: null, maxPitch: null, span: 0, count: 0 };
    }
    const minMidi = Math.min(...midiArray);
    const maxMidi = Math.max(...midiArray);
    return {
      minMidi,
      maxMidi,
      minPitch: midiToPitch(minMidi),
      maxPitch: midiToPitch(maxMidi),
      span: maxMidi - minMidi + 1,
      count: midiArray.length
    };
  }

  function getSongPitchRange(song, options = { rh: true, lh: true, dyads: true }) {
    if (!song) return { minMidi: 60, maxMidi: 60, minPitch: "C4", maxPitch: "C4", span: 1 };
    
    const rhPitches = extractTokensPitches(song.rh);
    const lhPitches = extractTokensPitches(song.lh);
    const dyadPitches = extractTokensPitches(song.dyads);

    const rhMidis = rhPitches.map(p => pitchToMidi(p)).filter(m => m !== null);
    const lhMidis = lhPitches.map(p => pitchToMidi(p)).filter(m => m !== null);
    const dyadMidis = dyadPitches.map(p => pitchToMidi(p)).filter(m => m !== null);

    const rhRange = getRangeFromMidis(rhMidis);
    const lhRange = getRangeFromMidis(lhMidis);
    const dyadRange = getRangeFromMidis(dyadMidis);

    const allMidis = [...rhMidis, ...lhMidis, ...dyadMidis];
    const totalRange = getRangeFromMidis(allMidis);

    const effectiveMidis = [];
    if (options.rh !== false) effectiveMidis.push(...rhMidis);
    if (options.lh !== false) effectiveMidis.push(...lhMidis);
    if (options.dyads !== false) effectiveMidis.push(...dyadMidis);

    const selectedMidis = effectiveMidis.length > 0 ? effectiveMidis : allMidis;
    const effectiveRange = getRangeFromMidis(selectedMidis);

    const presetsAscending = [...STANDARD_KEYBOARD_PRESETS].sort((a, b) => a.count - b.count);
    const minSpanPreset = presetsAscending.find(p => p.count >= effectiveRange.span) || STANDARD_KEYBOARD_PRESETS[0];
    const minExactPreset = presetsAscending.find(p => p.startMidi <= effectiveRange.minMidi && p.endMidi >= effectiveRange.maxMidi) || STANDARD_KEYBOARD_PRESETS[0];

    return {
      minMidi: effectiveRange.minMidi,
      maxMidi: effectiveRange.maxMidi,
      minPitch: effectiveRange.minPitch,
      maxPitch: effectiveRange.maxPitch,
      span: effectiveRange.span,
      rh: rhRange,
      lh: lhRange,
      dyads: dyadRange,
      total: totalRange,
      minSpanPreset,
      minExactPreset
    };
  }

  function evaluateSongKeyboardCompatibility(song, keyboardConfig = {}, options = { rh: true, lh: true, dyads: true }) {
    const startMidi = typeof keyboardConfig.startMidi === "number" ? keyboardConfig.startMidi : 36;
    const keyCount = typeof keyboardConfig.keyCount === "number" ? keyboardConfig.keyCount : 37;
    const endMidi = startMidi + keyCount - 1;

    const range = getSongPitchRange(song, options);
    if (range.minMidi === null) {
      return {
        fitsExact: true,
        fitsSpan: true,
        fitsKeyboard: true,
        fitsSingleOctaveShift: false,
        fitsStaticOctaveShift: false,
        singleOctaveShift: 0,
        singleOctaveDirection: null,
        octaveShiftSemitones: 0,
        status: "fits",
        statusMessage: "Fits keyboard",
        notesBelow: 0,
        notesAbove: 0,
        shiftNeeded: 0,
        range,
        recommendedPreset: "37",
        recommendedPresetName: "37 Keys"
      };
    }

    const fitsExact = (range.minMidi >= startMidi && range.maxMidi <= endMidi);
    const fitsSpan = (range.span <= keyCount);
    const notesBelow = Math.max(0, startMidi - range.minMidi);
    const notesAbove = Math.max(0, range.maxMidi - endMidi);

    let shiftNeeded = 0;
    if (fitsSpan && !fitsExact) {
      if (range.minMidi < startMidi) {
        shiftNeeded = range.minMidi - startMidi;
      } else if (range.maxMidi > endMidi) {
        shiftNeeded = range.maxMidi - endMidi;
      }
    }

    // Single octave button press (+1 Oct or -1 Oct) compatibility:
    // 1. Static ±1 octave shift: pressing Oct+ or Oct- once fits the ENTIRE song inside the shifted keyboard.
    // 2. Single-direction ±1 octave reach: out-of-range notes lie strictly on one side within 1..12 semitones,
    //    so a single Oct+ or Oct- button press puts every note in reach.
    const maxStartMidi = 108 - keyCount + 1;
    const canShiftOctUp = (startMidi + 12 <= maxStartMidi);
    const canShiftOctDown = (startMidi - 12 >= 21);

    let singleOctaveShift = 0;
    let fitsStaticOctaveShift = false;
    if (!fitsExact) {
      const fitsStaticUp = canShiftOctUp && (range.minMidi >= startMidi + 12 && range.maxMidi <= endMidi + 12);
      const fitsStaticDown = canShiftOctDown && (range.minMidi >= startMidi - 12 && range.maxMidi <= endMidi - 12);

      if (fitsStaticUp) {
        singleOctaveShift = 1;
        fitsStaticOctaveShift = true;
      } else if (fitsStaticDown) {
        singleOctaveShift = -1;
        fitsStaticOctaveShift = true;
      } else if (notesAbove > 0 && notesAbove <= 12 && notesBelow === 0 && canShiftOctUp) {
        singleOctaveShift = 1;
        fitsStaticOctaveShift = false;
      } else if (notesBelow > 0 && notesBelow <= 12 && notesAbove === 0 && canShiftOctDown) {
        singleOctaveShift = -1;
        fitsStaticOctaveShift = false;
      } else {
        singleOctaveShift = null;
      }
    }

    const fitsSingleOctaveShift = (singleOctaveShift === 1 || singleOctaveShift === -1);
    const singleOctaveDirection = singleOctaveShift === 1 ? "+1 Oct" : (singleOctaveShift === -1 ? "-1 Oct" : null);
    const octaveShiftSemitones = fitsSingleOctaveShift ? (singleOctaveShift * 12) : 0;
    const fitsKeyboard = fitsExact || fitsSpan;

    let status = "fits";
    let statusMessage = `Fits ${keyCount}-Key keyboard (${range.minPitch} – ${range.maxPitch})`;

    if (!fitsExact) {
      if (fitsSpan) {
        status = "shift_needed";
        if (fitsStaticOctaveShift && singleOctaveDirection) {
          statusMessage = `Fits with single ${singleOctaveDirection} button press (${range.minPitch} – ${range.maxPitch})`;
        } else {
          const octaves = Math.round(shiftNeeded / 12);
          const octStr = Math.abs(octaves) >= 1 ? ` (${octaves > 0 ? '+' : ''}${octaves} oct)` : "";
          statusMessage = `Fits with shift: ${shiftNeeded > 0 ? '+' : ''}${shiftNeeded} semitones${octStr}`;
        }
      } else if (fitsSingleOctaveShift && singleOctaveDirection) {
        status = "exceeds";
        statusMessage = `Needs ${range.span} keys (${range.minPitch} – ${range.maxPitch}) — reachable with single ${singleOctaveDirection} press`;
      } else {
        status = "exceeds";
        statusMessage = `Exceeds ${keyCount}-Key keyboard: needs ${range.span} keys (${range.minPitch} – ${range.maxPitch})`;
      }
    }

    return {
      fitsExact,
      fitsSpan,
      fitsKeyboard,
      fitsSingleOctaveShift,
      fitsStaticOctaveShift,
      singleOctaveShift,
      singleOctaveDirection,
      octaveShiftSemitones,
      status,
      statusMessage,
      notesBelow,
      notesAbove,
      shiftNeeded,
      range,
      recommendedPreset: range.minExactPreset ? range.minExactPreset.id : "88",
      recommendedPresetName: range.minExactPreset ? range.minExactPreset.name : "88 Keys"
    };
  }

  // ==========================================
  // PIANO NOTES CHEAT SHEET ENGINE & DATA MODEL
  // Based on pianoNotesCheatSheet.png
  // ==========================================
  const CHEAT_SHEET_NOTE_COLORS = {
    'C': '#ef4444', // Vibrant Red (Middle C prominent)
    'D': '#8b5cf6', // Purple / Violet
    'E': '#1e40af', // Navy / Deep Indigo
    'F': '#0284c7', // Bright Sky Blue / Cyan
    'G': '#14b8a6', // Seafoam / Mint Teal
    'A': '#f97316', // Warm Orange / Peach
    'B': '#10b981'  // Emerald Green
  };

  const CHEAT_SHEET_ACCIDENTAL_COLORS = {
    'C#': '#dc2626', 'Db': '#dc2626',
    'D#': '#7c3aed', 'Eb': '#7c3aed',
    'F#': '#0284c7', 'Gb': '#0284c7',
    'G#': '#0d9488', 'Ab': '#0d9488',
    'A#': '#ea580c', 'Bb': '#ea580c'
  };

  function getCheatSheetNoteColor(pitchStr) {
    if (!pitchStr || pitchStr === "-") return "#64748b";
    const clean = pitchStr.trim().replace(/[0-9]/g, "");
    if (CHEAT_SHEET_ACCIDENTAL_COLORS[clean]) {
      return CHEAT_SHEET_ACCIDENTAL_COLORS[clean];
    }
    const letter = clean.charAt(0).toUpperCase();
    return CHEAT_SHEET_NOTE_COLORS[letter] || "#64748b";
  }

  // Grand staff & mnemonic definitions from pianoNotesCheatSheet.png
  const CHEAT_SHEET_STAFF_MAP = {
    'G2': { clef: 'bass', role: 'line', index: 1, posText: 'Bass Clef • Line 1', mnemonic: 'Good (Line 1)' },
    'A2': { clef: 'bass', role: 'space', index: 1, posText: 'Bass Clef • Space 1', mnemonic: 'All (Space 1)' },
    'B2': { clef: 'bass', role: 'line', index: 2, posText: 'Bass Clef • Line 2', mnemonic: 'Boys (Line 2)' },
    'C3': { clef: 'bass', role: 'space', index: 2, posText: 'Bass Clef • Space 2', mnemonic: 'Cows (Space 2)' },
    'D3': { clef: 'bass', role: 'line', index: 3, posText: 'Bass Clef • Line 3', mnemonic: 'Do (Line 3)' },
    'E3': { clef: 'bass', role: 'space', index: 3, posText: 'Bass Clef • Space 3', mnemonic: 'Eat (Space 3)' },
    'F3': { clef: 'bass', role: 'line', index: 4, posText: 'Bass Clef • Line 4 (F Clef Line)', mnemonic: 'Fine (Line 4)' },
    'G3': { clef: 'bass', role: 'space', index: 4, posText: 'Bass Clef • Space 4', mnemonic: 'Grass (Space 4)' },
    'A3': { clef: 'bass', role: 'line', index: 5, posText: 'Bass Clef • Line 5 (Top line)', mnemonic: 'Always (Line 5)', altClef: 'treble', altRole: 'ledger', altPosText: 'Treble • 2nd Ledger Line Below' },
    'B3': { clef: 'bass', role: 'space_above', index: 5, posText: 'Bass Clef • Space Above Line 5', mnemonic: 'Above Staff', altClef: 'treble', altRole: 'space_below_ledger', altPosText: 'Treble • Space Below Middle C' },
    'C4': { clef: 'grand-bridge', role: 'ledger', index: 0, isMiddleC: true, posText: '⭐ MIDDLE C • Center Bridge Ledger Line', mnemonic: 'Middle C (Central Ledger Line)' },
    'D4': { clef: 'treble', role: 'space_below', index: 1, posText: 'Treble Clef • Space Below Line 1', mnemonic: 'Below Staff', altClef: 'bass', altRole: 'space_above_ledger', altPosText: 'Bass • Space Above Middle C' },
    'E4': { clef: 'treble', role: 'line', index: 1, posText: 'Treble Clef • Line 1 (Bottom line)', mnemonic: 'Every (Line 1)', altClef: 'bass', altRole: 'ledger', altPosText: 'Bass • 2nd Ledger Line Above' },
    'F4': { clef: 'treble', role: 'space', index: 1, posText: 'Treble Clef • Space 1', mnemonic: 'F (FACE Space 1)' },
    'G4': { clef: 'treble', role: 'line', index: 2, posText: 'Treble Clef • Line 2 (G Clef Line)', mnemonic: 'Good (Line 2)' },
    'A4': { clef: 'treble', role: 'space', index: 2, posText: 'Treble Clef • Space 2', mnemonic: 'A (FACE Space 2)' },
    'B4': { clef: 'treble', role: 'line', index: 3, posText: 'Treble Clef • Line 3', mnemonic: 'Boy (Line 3)' },
    'C5': { clef: 'treble', role: 'space', index: 3, posText: 'Treble Clef • Space 3', mnemonic: 'C (FACE Space 3)' },
    'D5': { clef: 'treble', role: 'line', index: 4, posText: 'Treble Clef • Line 4', mnemonic: 'Does (Line 4)' },
    'E5': { clef: 'treble', role: 'space', index: 4, posText: 'Treble Clef • Space 4', mnemonic: 'E (FACE Space 4)' },
    'F5': { clef: 'treble', role: 'line', index: 5, posText: 'Treble Clef • Line 5 (Top line)', mnemonic: 'Fine (Line 5)' },
    'G5': { clef: 'treble', role: 'space_above', index: 5, posText: 'Treble Clef • Space Above Line 5', mnemonic: 'Above Staff' }
  };

  function getCheatSheetStaffInfo(pitchStr) {
    if (!pitchStr || pitchStr === "-") return null;
    const clean = pitchStr.trim();
    const letter = clean.charAt(0).toUpperCase();
    const octMatch = clean.match(/[0-9]/);
    const oct = octMatch ? parseInt(octMatch[0], 10) : 4;
    const isMidC = (clean === "C4");
    const color = getCheatSheetNoteColor(clean);
    const midi = pitchToMidi(clean);
    const freq = midiToFreq(midi);

    const baseInfo = CHEAT_SHEET_STAFF_MAP[clean];
    if (baseInfo) {
      return {
        pitch: clean,
        letter,
        octave: oct,
        color,
        midi,
        freq,
        isMiddleC: isMidC,
        clef: baseInfo.clef,
        staffRole: baseInfo.role,
        staffIndex: baseInfo.index,
        staffPosition: baseInfo.posText,
        mnemonic: baseInfo.mnemonic,
        altClef: baseInfo.altClef || null,
        altRole: baseInfo.altRole || null,
        altPosText: baseInfo.altPosText || null
      };
    }

    // Extrapolate for pitches outside the standard 22-note range
    const clef = (midi >= 60) ? "treble" : "bass";
    return {
      pitch: clean,
      letter,
      octave: oct,
      color,
      midi,
      freq,
      isMiddleC: isMidC,
      clef: clef,
      staffRole: 'extended',
      staffIndex: 0,
      staffPosition: `${clef === "treble" ? "High Treble" : "Low Bass"} • Octave ${oct}`,
      mnemonic: `${letter} in Octave ${oct}`,
      altClef: null,
      altRole: null,
      altPosText: null
    };
  }

  // Canonical 22 diatonic white keys from pianoNotesCheatSheet.png (G2 to G5)
  const CHEAT_SHEET_NOTES_RANGE = [
    "G2", "A2", "B2", "C3", "D3", "E3", "F3", "G3", "A3", "B3",
    "C4",
    "D4", "E4", "F4", "G4", "A4", "B4", "C5", "D5", "E5", "F5", "G5"
  ].map(p => getCheatSheetStaffInfo(p));

  // ==========================================
  // METRONOME & TIME SIGNATURE EQUAL DIVISIONS ENGINE
  // ==========================================

  const TIME_SIGNATURE_NAMES = {
    "4/4": "4/4 (Common Time)",
    "3/4": "3/4 (Waltz Time)",
    "2/4": "2/4 (March Time)",
    "6/8": "6/8 (Compound Duple)",
    "3/8": "3/8 (Compound Single)",
    "5/4": "5/4 (Odd Meter)",
    "7/8": "7/8 (Complex Meter)",
    "9/8": "9/8 (Compound Triple)",
    "12/8": "12/8 (Compound Quadruple)"
  };

  /**
   * Parse a time signature string (e.g. "4/4", "3/4", "6/8", or integer 4).
   * Computes numerator, denominator, beat unit in quarter notes, and compound status.
   */
  function parseTimeSignature(timeSigStr) {
    if (!timeSigStr) timeSigStr = "4/4";
    let num = 4;
    let den = 4;

    if (typeof timeSigStr === "number") {
      num = timeSigStr;
      den = 4;
    } else {
      const parts = String(timeSigStr).trim().split("/");
      num = parseInt(parts[0], 10) || 4;
      den = parts[1] ? (parseInt(parts[1], 10) || 4) : 4;
    }

    const timeSig = `${num}/${den}`;
    const beatUnitBeats = 4 / den; // quarter note duration equivalency
    const measureQuarterBeats = num * beatUnitBeats;
    const isCompound = (den === 8 || den === 16) && (num % 3 === 0 && num > 3);
    const compoundBeats = isCompound ? num / 3 : num;
    const name = TIME_SIGNATURE_NAMES[timeSig] || `${timeSig} Time`;

    return {
      numerator: num,
      denominator: den,
      timeSig,
      name,
      beatUnitBeats,
      measureQuarterBeats,
      isCompound,
      compoundBeats
    };
  }

  /**
   * Calculate sample-accurate equal divisions for metronome ticks across any time signature.
   * @param {number} bpm - Beats per minute (quarter notes per minute)
   * @param {string|number} timeSigStr - Time signature (e.g. "4/4", "3/4", "6/8")
   * @param {number} subdivision - Equal divisions per beat (1 = quarter/beat unit, 2 = eighths, 3 = triplets, 4 = sixteenths)
   */
  function calculateMetronomeIntervals(bpm, timeSigStr = "4/4", subdivision = 1) {
    const validBpm = Math.max(20, Math.min(300, parseInt(bpm, 10) || 96));
    const validSubdiv = Math.max(1, Math.min(8, parseInt(subdivision, 10) || 1));
    const ts = parseTimeSignature(timeSigStr);

    // Duration of 1 beat unit in seconds (e.g. at 120 BPM: quarter=0.5s, eighth=0.25s)
    const beatIntervalSec = (60.0 / validBpm) * ts.beatUnitBeats;
    // Exactly equal division interval
    const tickIntervalSec = beatIntervalSec / validSubdiv;
    const tickIntervalMs = tickIntervalSec * 1000;
    const ticksPerMeasure = ts.numerator * validSubdiv;
    const measureDurationSec = beatIntervalSec * ts.numerator;

    return {
      bpm: validBpm,
      timeSig: ts.timeSig,
      numerator: ts.numerator,
      denominator: ts.denominator,
      beatUnitBeats: ts.beatUnitBeats,
      subdivision: validSubdiv,
      ticksPerMeasure,
      beatIntervalSec,
      tickIntervalSec,
      tickIntervalMs,
      measureDurationSec,
      isCompound: ts.isCompound
    };
  }

  /**
   * Returns musical accent hierarchy, frequency and volume for a specific tick in a measure.
   * Ensures distinct auditory cues for downbeat, secondary strong beats, regular beats, and equal subdivisions.
   */
  function getMetronomeTickProfile(tickIndex, ticksPerMeasure, timeSigStr = "4/4", subdivision = 1) {
    const validSubdiv = Math.max(1, parseInt(subdivision, 10) || 1);
    const ts = parseTimeSignature(timeSigStr);
    const modTick = ((tickIndex % ticksPerMeasure) + ticksPerMeasure) % ticksPerMeasure;
    const isDownbeat = modTick === 0;
    const isBeatOnset = modTick % validSubdiv === 0;
    const beatIndex = Math.floor(modTick / validSubdiv); // 0-indexed beat (0..num-1)
    const beatNumber = beatIndex + 1; // 1-indexed

    let accentType = "beat";
    let freq = 640;
    let volume = 0.6;

    if (isDownbeat) {
      accentType = "downbeat";
      freq = 1200;
      volume = 1.0;
    } else if (isBeatOnset) {
      // Check secondary accents in common meters
      let isSecondary = false;
      if (ts.numerator === 4 && beatIndex === 2) {
        // Beat 3 in 4/4
        isSecondary = true;
      } else if (ts.numerator === 6 && beatIndex === 3) {
        // Beat 4 in 6/8
        isSecondary = true;
      } else if (ts.numerator === 12 && (beatIndex === 3 || beatIndex === 6 || beatIndex === 9)) {
        // Beats 4, 7, 10 in 12/8
        isSecondary = true;
      } else if (ts.numerator === 9 && (beatIndex === 3 || beatIndex === 6)) {
        // Beats 4, 7 in 9/8
        isSecondary = true;
      }

      if (isSecondary) {
        accentType = "secondary";
        freq = 900;
        volume = 0.75;
      } else {
        accentType = "beat";
        freq = 640;
        volume = 0.6;
      }
    } else {
      accentType = "subdivision";
      freq = 420;
      volume = 0.35;
    }

    return {
      tickIndex: modTick,
      beatNumber,
      beatIndex,
      isDownbeat,
      isBeatOnset,
      isSubdivision: !isBeatOnset,
      accentType,
      freq,
      volume
    };
  }

  const METRONOME_SOUND_PRESETS = [
    { id: "woodblock", label: "🪵 Wood Block", description: "Hollow resonant woodblock percussion (Default)" },
    { id: "mechanical", label: "⏱️ Mechanical Tick", description: "Classic pendulum wooden cabinet metronome" },
    { id: "digital", label: "⚡ Digital Beep", description: "Modern electronic precision sine beep" },
    { id: "cowbell", label: "🔔 Cowbell / Agogô", description: "Metallic dual-mode percussion bell" },
    { id: "stick", label: "🥁 Rimshot / Sticks", description: "Acoustic drumstick cross-stick click" }
  ];

  /**
   * Returns synthesis parameters for a given metronome sound and accent hierarchy.
   */
  function getMetronomeSoundParameters(soundId = "woodblock", accentType = "beat") {
    const sId = (soundId || "woodblock").toLowerCase();
    const isDownbeat = (accentType === "downbeat");
    const isSecondary = (accentType === "secondary");
    const isSub = (accentType === "subdivision");

    switch (sId) {
      case "mechanical":
        if (isDownbeat) {
          return { clickFreq: 3800, clickDur: 0.005, clickGain: 0.32, thumpFreq: 320, thumpDur: 0.024, thumpGain: 0.40 };
        } else if (isSecondary) {
          return { clickFreq: 3400, clickDur: 0.004, clickGain: 0.22, thumpFreq: 280, thumpDur: 0.020, thumpGain: 0.28 };
        } else if (isSub) {
          return { clickFreq: 2800, clickDur: 0.003, clickGain: 0.12, thumpFreq: 200, thumpDur: 0.014, thumpGain: 0.16 };
        }
        return { clickFreq: 3200, clickDur: 0.004, clickGain: 0.18, thumpFreq: 240, thumpDur: 0.018, thumpGain: 0.24 };

      case "digital":
        if (isDownbeat) {
          return { freq: 1600, gain: 0.38, dur: 0.042 };
        } else if (isSecondary) {
          return { freq: 1050, gain: 0.28, dur: 0.035 };
        } else if (isSub) {
          return { freq: 520, gain: 0.16, dur: 0.025 };
        }
        return { freq: 800, gain: 0.24, dur: 0.032 };

      case "cowbell":
        if (isDownbeat) {
          return { freq1: 800, freq2: 1240, filterFreq: 1000, filterQ: 6.0, gain: 0.40, dur: 0.080 };
        } else if (isSecondary) {
          return { freq1: 650, freq2: 1000, filterFreq: 850, filterQ: 6.0, gain: 0.30, dur: 0.070 };
        } else if (isSub) {
          return { freq1: 420, freq2: 650, filterFreq: 600, filterQ: 5.0, gain: 0.16, dur: 0.050 };
        }
        return { freq1: 540, freq2: 840, filterFreq: 750, filterQ: 5.5, gain: 0.26, dur: 0.065 };

      case "stick":
        if (isDownbeat) {
          return { freq1: 2400, freq2: 1800, filterFreq: 2200, filterQ: 4.0, gain: 0.42, dur: 0.022 };
        } else if (isSecondary) {
          return { freq1: 2100, freq2: 1600, filterFreq: 1900, filterQ: 4.0, gain: 0.30, dur: 0.018 };
        } else if (isSub) {
          return { freq1: 1500, freq2: 1200, filterFreq: 1400, filterQ: 3.5, gain: 0.16, dur: 0.014 };
        }
        return { freq1: 1900, freq2: 1450, filterFreq: 1750, filterQ: 4.0, gain: 0.26, dur: 0.016 };

      case "woodblock":
      default:
        if (isDownbeat) {
          return { freq1: 1220, freq2: 1928, filterFreq: 1320, filterQ: 5.5, gain: 0.46, dur: 0.052 };
        } else if (isSecondary) {
          return { freq1: 980, freq2: 1550, filterFreq: 1060, filterQ: 5.5, gain: 0.36, dur: 0.046 };
        } else if (isSub) {
          return { freq1: 640, freq2: 1010, filterFreq: 700, filterQ: 5.0, gain: 0.20, dur: 0.035 };
        }
        return { freq1: 860, freq2: 1360, filterFreq: 930, filterQ: 5.5, gain: 0.30, dur: 0.042 };
    }
  }

  /**
   * Synthesizes authentic metronome clicks across sound presets (Wood Block, Mechanical, Digital, Cowbell, Stick).
   * Fully scheduled in Web Audio API.
   */
  function synthesizeMetronomeClick(audioCtx, destinationNode, time, accentType = "beat", soundId = "woodblock", volScale = 1.0) {
    if (!audioCtx) return null;
    const dest = destinationNode || audioCtx.destination;
    const t = (typeof time === "number" && !isNaN(time)) ? time : audioCtx.currentTime;
    const sId = (soundId || "woodblock").toLowerCase();
    const effectiveVol = Math.max(0, Math.min(1, parseFloat(volScale) || 0));
    if (effectiveVol <= 0.0001) return null;

    const params = getMetronomeSoundParameters(sId, accentType);

    if (sId === "mechanical") {
      const oscClick = audioCtx.createOscillator();
      const clickGain = audioCtx.createGain();
      const clickFilter = audioCtx.createBiquadFilter();

      clickFilter.type = "bandpass";
      clickFilter.frequency.setValueAtTime(params.clickFreq, t);
      clickFilter.Q.setValueAtTime(4.0, t);

      oscClick.type = "triangle";
      oscClick.frequency.setValueAtTime(params.clickFreq, t);

      const targetClickPeak = params.clickGain * effectiveVol;
      clickGain.gain.setValueAtTime(targetClickPeak, t);
      clickGain.gain.exponentialRampToValueAtTime(0.0001, t + params.clickDur);

      oscClick.connect(clickGain);
      clickGain.connect(clickFilter);
      clickFilter.connect(dest);
      oscClick.start(t);
      oscClick.stop(t + params.clickDur + 0.005);

      const oscThump = audioCtx.createOscillator();
      const thumpGain = audioCtx.createGain();

      oscThump.type = "sine";
      oscThump.frequency.setValueAtTime(params.thumpFreq * 1.15, t);
      oscThump.frequency.exponentialRampToValueAtTime(params.thumpFreq, t + 0.008);

      const targetThumpPeak = params.thumpGain * effectiveVol;
      thumpGain.gain.setValueAtTime(targetThumpPeak, t);
      thumpGain.gain.exponentialRampToValueAtTime(0.0001, t + params.thumpDur);

      oscThump.connect(thumpGain);
      thumpGain.connect(dest);
      oscThump.start(t);
      oscThump.stop(t + params.thumpDur + 0.005);

      return { soundId: sId, accentType, time: t, nodes: [oscClick, oscThump] };
    }

    if (sId === "digital") {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(params.freq, t);

      const targetPeak = params.gain * effectiveVol;
      gain.gain.setValueAtTime(targetPeak, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + params.dur);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + params.dur + 0.005);

      return { soundId: sId, accentType, time: t, nodes: [osc] };
    }

    // Default: Wood Block, Cowbell, or Stick (dual-mode resonant percussion)
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const gain1 = audioCtx.createGain();
    const gain2 = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();

    filter.type = "bandpass";
    filter.frequency.setValueAtTime(params.filterFreq, t);
    filter.Q.setValueAtTime(params.filterQ, t);

    if (sId === "woodblock") {
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(params.freq1 * 1.25, t);
      osc1.frequency.exponentialRampToValueAtTime(params.freq1, t + 0.007);

      osc2.type = "sine";
      osc2.frequency.setValueAtTime(params.freq2 * 1.05, t);
      osc2.frequency.exponentialRampToValueAtTime(params.freq2, t + 0.010);
    } else if (sId === "cowbell") {
      osc1.type = "square";
      osc1.frequency.setValueAtTime(params.freq1, t);

      osc2.type = "square";
      osc2.frequency.setValueAtTime(params.freq2, t);
    } else {
      osc1.type = "triangle";
      osc1.frequency.setValueAtTime(params.freq1, t);

      osc2.type = "sine";
      osc2.frequency.setValueAtTime(params.freq2, t);
    }

    const peak1 = params.gain * effectiveVol;
    gain1.gain.setValueAtTime(peak1, t);
    gain1.gain.exponentialRampToValueAtTime(0.0001, t + params.dur);

    const peak2 = params.gain * 0.45 * effectiveVol;
    gain2.gain.setValueAtTime(peak2, t);
    gain2.gain.exponentialRampToValueAtTime(0.0001, t + params.dur * 0.65);

    osc1.connect(gain1);
    osc2.connect(gain2);
    gain1.connect(filter);
    gain2.connect(filter);
    filter.connect(dest);

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + params.dur + 0.01);
    osc2.stop(t + params.dur + 0.01);

    return { soundId: sId, accentType, time: t, nodes: [osc1, osc2] };
  }

  /**
   * Generates dynamic count-in array matching the authentic meter of the time signature.
   */
  function getTimeSignatureCountIn(timeSigStr = "4/4", bpm = 96) {
    const ts = parseTimeSignature(timeSigStr);
    const countBeats = [];
    // Count from ts.numerator down to 1, then GO! (num 0)
    for (let b = ts.numerator; b >= 1; b--) {
      const isDownbeat = (b === ts.numerator);
      countBeats.push({
        num: b,
        freq: isDownbeat ? 880 : 440,
        label: String(b)
      });
    }
    countBeats.push({
      num: 0,
      freq: 1046.5,
      label: "GO! 🔥"
    });

    const beatMs = (60 / bpm) * ts.beatUnitBeats * 1000;
    return {
      countBeats,
      beatMs,
      totalCountInMs: (countBeats.length - 1) * beatMs
    };
  }

  // ==========================================
  // OUTPUT DEVICE & MIDI MESSAGE UTILITIES
  // ==========================================

  /**
   * Format standard 3-byte MIDI channel voice message.
   * @param {number} cmd - Command nibble (8 = Note Off, 9 = Note On, 11 = CC)
   * @param {number} data1 - Note number or controller index (0-127)
   * @param {number} data2 - Velocity or controller value (0-127)
   * @param {number} channel - 1-indexed MIDI channel (1-16)
   */
  function formatMidiMessage(cmd, data1, data2, channel = 1) {
    const validCh = Math.max(1, Math.min(16, parseInt(channel, 10) || 1));
    const status = ((cmd & 0x0F) << 4) | ((validCh - 1) & 0x0F);
    const d1 = Math.max(0, Math.min(127, Math.round(data1 || 0)));
    const d2 = Math.max(0, Math.min(127, Math.round(data2 || 0)));
    return [status, d1, d2];
  }

  /**
   * Generates a MIDI Note On message for an output device.
   */
  function createMidiNoteOn(pitchOrMidi, velocity = 80, channel = 1) {
    let noteNum = 60;
    if (typeof pitchOrMidi === "number") {
      noteNum = pitchOrMidi;
    } else if (typeof pitchOrMidi === "string") {
      const parsed = pitchToMidi(pitchOrMidi);
      if (parsed !== null) noteNum = parsed;
    }
    return formatMidiMessage(9, noteNum, velocity, channel);
  }

  /**
   * Generates a MIDI Note Off message for an output device.
   */
  function createMidiNoteOff(pitchOrMidi, channel = 1) {
    let noteNum = 60;
    if (typeof pitchOrMidi === "number") {
      noteNum = pitchOrMidi;
    } else if (typeof pitchOrMidi === "string") {
      const parsed = pitchToMidi(pitchOrMidi);
      if (parsed !== null) noteNum = parsed;
    }
    return formatMidiMessage(8, noteNum, 0, channel);
  }

  /**
   * Generates a MIDI Control Change (e.g. CC 64 Sustain Pedal).
   */
  function createMidiCC(controllerNumber, value, channel = 1) {
    return formatMidiMessage(11, controllerNumber, value, channel);
  }

  /**
   * Generates a 2-byte MIDI Program Change message (0xCn, program).
   */
  function createMidiProgramChange(program, channel = 1) {
    const ch = Math.max(1, Math.min(16, parseInt(channel, 10) || 1));
    const prog = Math.max(0, Math.min(127, Math.round(Number(program) || 0)));
    return [0xC0 | ((ch - 1) & 0x0F), prog];
  }

  /**
   * Classifies an audio device label and deviceId into categories and icons.
   */
  function classifyAudioDevice(label = "", deviceId = "") {
    const l = (label || "").toLowerCase();
    const id = (deviceId || "").toLowerCase();

    if (id === "default" && (!l || l.includes("default"))) {
      return { type: "default", icon: "💻", category: "Default System Output" };
    }
    if (id === "communications" || l.includes("communications")) {
      return { type: "communications", icon: "📞", category: "Communications Device" };
    }
    if (/headphone|headset|earphone|airpod|buds|wh-1000|bose|iem|front.*headphone/i.test(l)) {
      return { type: "headphones", icon: "🎧", category: "Headphones / Headset" };
    }
    if (/hdmi|displayport|nvidia|amd|tv|monitor|screen|ultrawide|lg tv|samsung/i.test(l)) {
      return { type: "display", icon: "🖥️", category: "Monitor / TV / HDMI" };
    }
    if (/focusrite|scarlett|motu|steinberg|behringer|rode|yamaha|komplete|apollo|audio interface|dac|usb audio|sound card/i.test(l)) {
      return { type: "interface", icon: "🎛️", category: "Audio Interface / USB DAC" };
    }
    if (/cable|virtual|voicemeeter|vb-audio|obs|blackhole|virtual-audio|stereo mix/i.test(l)) {
      return { type: "virtual", icon: "🔀", category: "Virtual Cable / Routing" };
    }
    if (/spdif|optical|digital/i.test(l)) {
      return { type: "digital", icon: "⚡", category: "Digital / Optical S/PDIF" };
    }
    if (/speaker|lautsprecher|haut-parleur|realtek/i.test(l)) {
      return { type: "speakers", icon: "🔊", category: "Speakers / Line Out" };
    }
    return { type: "audio", icon: "🔊", category: "Audio Output Device" };
  }

  /**
   * Filters and formats an array of MediaDeviceInfo for audio output destinations.
   * Normalizes empty pre-permission deviceIds to "default" and merges any manually authorized devices.
   */
  function filterAudioOutputDevices(devices, authorizedDevices = []) {
    const rawList = Array.isArray(devices) ? devices.filter(d => d && d.kind === "audiooutput") : [];
    const extraList = Array.isArray(authorizedDevices) ? authorizedDevices.filter(d => d && (!d.kind || d.kind === "audiooutput")) : [];
    const combined = [...rawList];

    extraList.forEach(ext => {
      const extId = ext.deviceId || "default";
      if (!combined.some(c => (c.deviceId || "default") === extId)) {
        combined.push({
          kind: "audiooutput",
          deviceId: extId,
          groupId: ext.groupId || "",
          label: ext.label || ""
        });
      }
    });

    return combined.map((d, idx) => {
      const deviceId = d.deviceId || "default";
      const rawLabel = (d.label || "").trim();
      const fallback = (deviceId === "default" ? "System Default Output" : `Audio Output ${idx + 1}`);
      const label = rawLabel || fallback;
      const info = classifyAudioDevice(label, deviceId);
      return {
        deviceId,
        groupId: d.groupId || "",
        label,
        type: info.type,
        icon: info.icon,
        category: info.category
      };
    });
  }

  /**
   * Standard & Multi-Channel Hardware Audio Output Routing Modes.
   */
  const AUDIO_OUTPUT_CHANNEL_MODES = {
    stereo: {
      id: "stereo",
      label: "Stereo (Ch 1+2 Both)",
      shortLabel: "Ch 1+2 (Stereo)",
      icon: "🔊",
      channels: [1, 2],
      mode: "stereo",
      description: "Full stereo output across Channel 1 (Left) and Channel 2 (Right)"
    },
    ch1: {
      id: "ch1",
      label: "Channel 1 Only (Left / Out 1)",
      shortLabel: "Ch 1 (Left)",
      icon: "◀️",
      channels: [1],
      mode: "discrete",
      description: "Routes 100% of audio strictly to Hardware Output Channel 1 (Left)"
    },
    ch2: {
      id: "ch2",
      label: "Channel 2 Only (Right / Out 2)",
      shortLabel: "Ch 2 (Right)",
      icon: "▶️",
      channels: [2],
      mode: "discrete",
      description: "Routes 100% of audio strictly to Hardware Output Channel 2 (Right)"
    },
    split_hands: {
      id: "split_hands",
      label: "Split Hands (LH → Ch 1, RH → Ch 2)",
      shortLabel: "LH:Ch1 / RH:Ch2",
      icon: "🎹",
      channels: [1, 2],
      mode: "split_hands",
      description: "Routes Left Hand bass notes to Channel 1 (Left) and Right Hand / Harmony notes to Channel 2 (Right)"
    },
    mono: {
      id: "mono",
      label: "Mono Sum (Ch 1+2 Equal)",
      shortLabel: "Mono (1+2)",
      icon: "⏺️",
      channels: [1, 2],
      mode: "mono",
      description: "Sums Left and Right signals equally across Channels 1 and 2"
    },
    ch3_4: {
      id: "ch3_4",
      label: "Channels 3+4 (Aux Stereo Pair 2)",
      shortLabel: "Ch 3+4",
      icon: "🎛️",
      channels: [3, 4],
      mode: "pair",
      description: "Routes stereo output to Hardware Output Channels 3 and 4"
    },
    ch5_6: {
      id: "ch5_6",
      label: "Channels 5+6 (Aux Stereo Pair 3)",
      shortLabel: "Ch 5+6",
      icon: "🎛️",
      channels: [5, 6],
      mode: "pair",
      description: "Routes stereo output to Hardware Output Channels 5 and 6"
    },
    ch7_8: {
      id: "ch7_8",
      label: "Channels 7+8 (Aux Stereo Pair 4)",
      shortLabel: "Ch 7+8",
      icon: "🎛️",
      channels: [7, 8],
      mode: "pair",
      description: "Routes stereo output to Hardware Output Channels 7 and 8"
    },
    ch3: {
      id: "ch3",
      label: "Channel 3 Only (Out 3)",
      shortLabel: "Ch 3",
      icon: "3️⃣",
      channels: [3],
      mode: "discrete",
      description: "Routes audio strictly to Hardware Output Channel 3"
    },
    ch4: {
      id: "ch4",
      label: "Channel 4 Only (Out 4)",
      shortLabel: "Ch 4",
      icon: "4️⃣",
      channels: [4],
      mode: "discrete",
      description: "Routes audio strictly to Hardware Output Channel 4"
    },
    ch5: {
      id: "ch5",
      label: "Channel 5 Only (Out 5)",
      shortLabel: "Ch 5",
      icon: "5️⃣",
      channels: [5],
      mode: "discrete",
      description: "Routes audio strictly to Hardware Output Channel 5"
    },
    ch6: {
      id: "ch6",
      label: "Channel 6 Only (Out 6)",
      shortLabel: "Ch 6",
      icon: "6️⃣",
      channels: "discrete",
      channelsList: [6],
      description: "Routes audio strictly to Hardware Output Channel 6"
    },
    ch7: {
      id: "ch7",
      label: "Channel 7 Only (Out 7)",
      shortLabel: "Ch 7",
      icon: "7️⃣",
      channels: [7],
      mode: "discrete",
      description: "Routes audio strictly to Hardware Output Channel 7"
    },
    ch8: {
      id: "ch8",
      label: "Channel 8 Only (Out 8)",
      shortLabel: "Ch 8",
      icon: "8️⃣",
      channels: [8],
      mode: "discrete",
      description: "Routes audio strictly to Hardware Output Channel 8"
    },
    all_multi: {
      id: "all_multi",
      label: "All Hardware Channels (Broadcast 1..N)",
      shortLabel: "All Ch (1..N)",
      icon: "📡",
      channels: [1, 2, 3, 4, 5, 6, 7, 8],
      mode: "broadcast",
      description: "Broadcasts audio simultaneously across all available hardware output channels"
    }
  };
  // Normalize ch6.channels array
  AUDIO_OUTPUT_CHANNEL_MODES.ch6.channels = [6];
  AUDIO_OUTPUT_CHANNEL_MODES.ch6.mode = "discrete";

  /**
   * Returns available audio output channel routing options for a given hardware maxChannelCount.
   */
  function getAudioChannelRoutingOptions(maxChannelCount = 2) {
    const hwMax = Math.max(2, Math.min(32, parseInt(maxChannelCount, 10) || 2));
    const primaryKeys = ["stereo", "ch1", "ch2", "split_hands", "mono"];
    const multiKeys = ["ch3_4", "ch5_6", "ch7_8", "ch3", "ch4", "ch5", "ch6", "ch7", "ch8", "all_multi"];

    const options = [];
    primaryKeys.forEach(k => {
      const item = AUDIO_OUTPUT_CHANNEL_MODES[k];
      options.push({ ...item, group: "primary", isHardwareNative: true });
    });

    multiKeys.forEach(k => {
      const item = AUDIO_OUTPUT_CHANNEL_MODES[k];
      const maxReq = Math.max(...item.channels);
      options.push({
        ...item,
        group: "multi",
        isHardwareNative: maxReq <= hwMax
      });
    });

    // If hardware supports > 8 channels (e.g. 16-ch interface), add pairs and discrete channels up to hwMax
    for (let ch = 9; ch <= hwMax; ch += 2) {
      if (ch + 1 <= hwMax) {
        options.push({
          id: `ch${ch}_${ch + 1}`,
          label: `Channels ${ch}+${ch + 1} (Aux Pair)`,
          shortLabel: `Ch ${ch}+${ch + 1}`,
          icon: "🎛️",
          channels: [ch, ch + 1],
          mode: "pair",
          group: "multi",
          isHardwareNative: true,
          description: `Routes stereo output to Hardware Output Channels ${ch} and ${ch + 1}`
        });
      }
    }
    for (let ch = 9; ch <= hwMax; ch++) {
      options.push({
        id: `ch${ch}`,
        label: `Channel ${ch} Only (Out ${ch})`,
        shortLabel: `Ch ${ch}`,
        icon: "🎛️",
        channels: [ch],
        mode: "discrete",
        group: "multi",
        isHardwareNative: true,
        description: `Routes audio strictly to Hardware Output Channel ${ch}`
      });
    }

    return options;
  }

  /**
   * Computes per-channel gain vector and routing matrix for Web Audio ChannelMergerNode.
   * @param {string} channelMode - e.g. "stereo", "ch1", "ch2", "split_hands", "mono", "ch3_4", "ch3", "all_multi"
   * @param {number} hardwareChannelCount - maxChannelCount of destination (default 2)
   * @param {string} voiceRole - "rh", "lh", "dyad", "center", "metro"
   */
  function computeAudioChannelGains(channelMode = "stereo", hardwareChannelCount = 2, voiceRole = "center") {
    const modeStr = String(channelMode || "stereo").toLowerCase();
    const hwCount = Math.max(2, Math.min(32, parseInt(hardwareChannelCount, 10) || 2));
    const role = String(voiceRole || "center").toLowerCase();

    // Parse target channel numbers from mode
    let targetChannels = [1, 2];
    if (modeStr === "ch1") {
      targetChannels = [1];
    } else if (modeStr === "ch2") {
      targetChannels = [2];
    } else if (modeStr === "split_hands") {
      if (role === "lh") targetChannels = [1];
      else if (role === "rh" || role === "dyad") targetChannels = [2];
      else targetChannels = [1, 2];
    } else if (modeStr === "mono" || modeStr === "stereo") {
      targetChannels = [1, 2];
    } else if (modeStr === "all_multi") {
      const total = Math.max(hwCount, 2);
      targetChannels = Array.from({ length: total }, (_, i) => i + 1);
    } else {
      const pairMatch = modeStr.match(/^ch(\d+)_(\d+)$/);
      const singleMatch = modeStr.match(/^ch(\d+)$/);
      if (pairMatch) {
        targetChannels = [parseInt(pairMatch[1], 10), parseInt(pairMatch[2], 10)];
      } else if (singleMatch) {
        targetChannels = [parseInt(singleMatch[1], 10)];
      }
    }

    const maxTarget = Math.max(...targetChannels, 2);
    const activeChannelCount = Math.min(32, Math.max(hwCount, maxTarget));
    const gains = new Array(activeChannelCount).fill(0);

    targetChannels.forEach(chNum => {
      if (chNum >= 1 && chNum <= activeChannelCount) {
        gains[chNum - 1] = 1.0;
      }
    });

    // Also compute Left/Right bus feed matrix (leftGains, rightGains) for a 2-bus (LH/Left, RH/Right) splitter
    const leftBusGains = new Array(activeChannelCount).fill(0);
    const rightBusGains = new Array(activeChannelCount).fill(0);

    if (modeStr === "stereo") {
      leftBusGains[0] = 1.0;
      rightBusGains[1] = 1.0;
    } else if (modeStr === "mono") {
      leftBusGains[0] = 0.7; rightBusGains[0] = 0.7;
      leftBusGains[1] = 0.7; rightBusGains[1] = 0.7;
    } else if (modeStr === "split_hands") {
      // Left bus carries LH (-1 pan), Right bus carries RH (+1 pan)
      leftBusGains[0] = 1.0;
      rightBusGains[1] = 1.0;
    } else if (modeStr === "all_multi") {
      for (let i = 0; i < activeChannelCount; i++) {
        if (i % 2 === 0) {
          leftBusGains[i] = 0.85;
          rightBusGains[i] = 0.35;
        } else {
          leftBusGains[i] = 0.35;
          rightBusGains[i] = 0.85;
        }
      }
    } else if (targetChannels.length === 2) {
      const c1 = targetChannels[0] - 1;
      const c2 = targetChannels[1] - 1;
      leftBusGains[c1] = 1.0;
      rightBusGains[c2] = 1.0;
    } else if (targetChannels.length === 1) {
      const c = targetChannels[0] - 1;
      leftBusGains[c] = 0.85;
      rightBusGains[c] = 0.85;
    }

    const modeInfo = AUDIO_OUTPUT_CHANNEL_MODES[modeStr] || {
      id: modeStr,
      label: `Channel ${targetChannels.join("+")}`,
      shortLabel: `Ch ${targetChannels.join("+")}`
    };

    return {
      channelMode: modeStr,
      activeChannelCount,
      hardwareChannelCount: hwCount,
      targetChannels,
      gains,
      leftBusGains,
      rightBusGains,
      voiceRole: role,
      shortLabel: modeInfo.shortLabel || `Ch ${targetChannels.join("+")}`,
      label: modeInfo.label || `Channel ${targetChannels.join("+")}`
    };
  }

  /**
   * Resolves 1-indexed MIDI output channel(s) (1..16) for a given channel selector setting and voice role.
   * Supports:
   * - "1".."16": Single specific MIDI channel [1..16]
   * - "split": Split hands (RH -> Ch 1, LH -> Ch 2, Dyad/Harmony -> Ch 3)
   * - "omni_out": Broadcast across all 16 MIDI channels [1..16]
   * - "all": Default Omni input mode -> sends on Ch 1 (or voice-mapped if specified)
   */
  function resolveMidiOutputChannels(channelSetting = "1", voiceRole = "rh") {
    const setting = String(channelSetting || "1").trim().toLowerCase();
    const role = String(voiceRole || "rh").trim().toLowerCase();

    if (setting === "omni_out" || setting === "broadcast") {
      return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
    }

    if (setting === "split" || setting === "split_hands") {
      if (role === "lh" || role === "bass") return [2];
      if (role === "dyad" || role === "harmony") return [3];
      return [1];
    }

    if (setting === "all") {
      return [1];
    }

    const parsed = parseInt(setting, 10);
    if (!isNaN(parsed) && parsed >= 1 && parsed <= 16) {
      return [parsed];
    }

    return [1];
  }

  /**
   * Parses a score token string (e.g. "C4+E4:2~") into pitch, beats, and tied flag.
   */
  function parseToken(tokenStr) {
    if (!tokenStr || tokenStr === "|") return { pitch: tokenStr, beats: 0, tied: false };
    const tied = tokenStr.includes("~");
    const clean = tokenStr.replace(/~/g, "");
    const parts = clean.split(":");
    const pitch = parts[0];
    const beats = parts[1] ? parseFloat(parts[1]) : 1.0;
    return { pitch, beats, tied };
  }

  /**
   * Computes functional Roman numeral analysis (e.g. "I", "IV", "V7", "vi") for a chord within a song's key.
   */
  function getRomanNumeralAnalysis(chordInfo, song) {
    if (!chordInfo || !chordInfo.name || !song) return null;
    let tonic = "C";
    if (song.id === "canon-in-d") tonic = "D";
    else if (song.id === "bach-minuet-g" || song.id === "amazing-grace") tonic = "G";
    else if (song.id === "moonlight-sonata-mvt1") tonic = "C#";
    else if (song.id === "nocturne-op9-no2") tonic = "Eb";
    else if (song.id === "clair-de-lune-debussy") tonic = "Db";
    else if (song.id === "spring-vivaldi") tonic = "E";
    else if (song.id === "imperial-march") tonic = "G";
    else if (song.id === "c-minor-blues-riff") tonic = "C";
    else if (song.id === "hedwigs-theme" || song.id === "pink-panther") tonic = "E";
    else if (song.id && (song.id.includes("scarborough-fair") || song.id === "gymnopedie-1" || song.id === "gymnopedie-no-1")) tonic = "D";
    else if (song.id && (song.id.includes("fur-elise") || song.id.includes("greensleeves") || song.id === "house-of-the-rising-sun" || song.id === "turkish-march-mozart" || song.id === "hall-of-the-mountain-king" || song.id === "swan-lake-theme" || song.id === "autumn-leaves-jazz")) tonic = "A";
    else if (song.id && (song.id.includes("amazing-grace-f") || song.id === "love-me-tender")) tonic = "F";
    else if (song.category && song.category.includes("C 5-Finger")) tonic = "C";
    else if (song.rh && song.rh.includes("F#4") && !song.rh.includes("C#5") && !song.rh.includes("G#4")) tonic = "G";
    else {
      const firstBass = song.lh ? song.lh.match(/([A-G][#b]?)/) : null;
      if (firstBass) tonic = firstBass[1];
      else {
        const firstMel = song.rh ? song.rh.match(/([A-G][#b]?)/) : null;
        if (firstMel) tonic = firstMel[1];
      }
    }

    const tonicSemi = NOTE_OFFSETS[tonic] ?? 0;
    const rootMatch = chordInfo.name.match(/^([A-G][#b]?)/);
    if (!rootMatch) return null;
    const chordRoot = rootMatch[1];
    const chordSemi = NOTE_OFFSETS[chordRoot];
    if (chordSemi === undefined) return null;

    const diff = (chordSemi - tonicSemi + 12) % 12;
    const isMinor = chordInfo.name.includes("Minor") || chordInfo.name.includes("m7") || chordInfo.type === "Minor Triad";

    const majorNumerals = {
      0: "I", 1: "♭II", 2: "ii", 3: "♭III", 4: "iii", 5: "IV",
      6: "♯IV", 7: "V", 8: "♭VI", 9: "vi", 10: "♭VII", 11: "vii°"
    };

    let base = majorNumerals[diff] || "I";
    if (isMinor) base = base.toLowerCase();
    else if (chordInfo.type === "Major Triad") base = base.toUpperCase();

    if (chordInfo.name.includes("7")) base += "7";
    return base;
  }

  /**
   * Formats a raw lyric token for score engraving.
   * "_" and "-" represent blank/silent lyric slots; internal "_" becomes a space.
   */
  function formatLyricToken(raw) {
    if (typeof raw !== "string") return "";
    const trimmed = raw.trim();
    if (!trimmed || trimmed === "_" || trimmed === "-") return "";
    return trimmed.replace(/_/g, " ");
  }

  /**
   * Builds a synchronized multi-measure score model & step timeline from a song definition.
   */
  function buildScoreModel(song, showRH, showLH, showDyads, harmonyType = "song", lhStyle = "song") {
    if (!song) return { measures: [], steps: [] };

    let dyadSource = song.dyads || "";
    let dyadFSource = song.dyadsF || "";

    if (showDyads && harmonyType && harmonyType !== "song") {
      const gen = generateSongHarmonies(song, harmonyType);
      dyadSource = gen.dyads;
      dyadFSource = gen.dyadsF;
    }

    let lhSource = song.lh || "";
    let lhFSource = song.lhF || "";

    if (showLH && lhStyle && lhStyle !== "song") {
      const genLH = generateLeftHandAccompaniment(song, lhStyle);
      lhSource = genLH.lh;
      lhFSource = genLH.lhF;
    }

    const rhM = (song.rh || "").split("|").map(m => m.trim().split(/\s+/).filter(Boolean));
    const lhM = (lhSource || "").split("|").map(m => m.trim().split(/\s+/).filter(Boolean));
    const dyadM = (dyadSource || "").split("|").map(m => m.trim().split(/\s+/).filter(Boolean));
    const rhFM = (song.rhF || "").split("|").map(m => m.trim().split(/\s+/).filter(Boolean));
    const lhFM = (lhFSource || "").split("|").map(m => m.trim().split(/\s+/).filter(Boolean));
    const dyadFM = (dyadFSource || "").split("|").map(m => m.trim().split(/\s+/).filter(Boolean));
    const lyricsM = (typeof song.lyrics === "string" && song.lyrics.trim())
      ? song.lyrics.split("|").map(m => m.trim().split(/\s+/).filter(Boolean))
      : [];

    let expMeasureBeats = 4;
    if (song.timeSig) {
      const [numStr, denStr] = song.timeSig.split("/");
      const num = parseFloat(numStr) || 4;
      const den = parseFloat(denStr) || 4;
      expMeasureBeats = num * (4 / den);
    }

    const totalMeasures = Math.max(rhM.length, lhM.length, dyadM.length);
    const measures = [];
    const steps = [];
    let stepGlobalIdx = 0;

    for (let m = 0; m < totalMeasures; m++) {
      const mRH = [...(rhM[m] || [])];
      const mLH = [...(lhM[m] || [])];
      const mDyad = [...(dyadM[m] || [])];
      const mRHF = rhFM[m] || [];
      const mLHF = lhFM[m] || [];
      const mDyadF = dyadFM[m] || [];
      const mLyrics = lyricsM[m] || [];

      // Map each RH token's startBeat in this measure to its formatted lyric syllable
      const lyricByBeat = [];
      if (mLyrics.length > 0 && mRH.length > 0) {
        let lBeat = 0;
        for (let k = 0; k < mRH.length; k++) {
          const p = parseToken(mRH[k]);
          const txt = formatLyricToken(mLyrics[k] || "");
          if (txt) {
            lyricByBeat.push({ beat: lBeat, text: txt });
          }
          lBeat += p.beats;
        }
      }
      const getLyricAtBeat = (b) => {
        const hit = lyricByBeat.find(entry => Math.abs(entry.beat - b) < 0.001);
        return hit ? hit.text : "";
      };

      const measureItems = [];

      if (showDyads && showLH) {
        let dyadBeat = 0;
        const dyadEvents = mDyad.map((t, k) => {
          const p = parseToken(t);
          const ev = { ...p, f: mDyadF[k] || "", startBeat: dyadBeat };
          dyadBeat += p.beats;
          return ev;
        });

        let lhBeat = 0;
        const lhEvents = mLH.map((t, k) => {
          const p = parseToken(t);
          const ev = { ...p, f: mLHF[k] || "", startBeat: lhBeat };
          lhBeat += p.beats;
          return ev;
        });

        const isPickupDyadM0 = (m === 0 && dyadBeat < expMeasureBeats - 0.01 && lhBeat < expMeasureBeats - 0.01);
        if (dyadEvents.length === 0 && lhEvents.length > 0) {
          dyadEvents.push({ pitch: "-", beats: expMeasureBeats, f: "", startBeat: 0 });
        } else if (dyadEvents.length > 0 && dyadBeat < expMeasureBeats - 0.01 && !isPickupDyadM0) {
          dyadEvents.push({ pitch: "-", beats: expMeasureBeats - dyadBeat, f: "", startBeat: dyadBeat });
        }
        if (lhEvents.length === 0 && dyadEvents.length > 0) {
          lhEvents.push({ pitch: "-", beats: expMeasureBeats, f: "", startBeat: 0 });
        } else if (lhEvents.length > 0 && lhBeat < expMeasureBeats - 0.01 && !isPickupDyadM0) {
          lhEvents.push({ pitch: "-", beats: expMeasureBeats - lhBeat, f: "", startBeat: lhBeat });
        }

        const onsets = Array.from(new Set([
          ...dyadEvents.map(e => e.startBeat),
          ...lhEvents.map(e => e.startBeat)
        ])).sort((a, b) => a - b);

        onsets.forEach((b, k) => {
          const dyadEv = dyadEvents.find(e => Math.abs(e.startBeat - b) < 0.001) || null;
          const lhEv = lhEvents.find(e => Math.abs(e.startBeat - b) < 0.001) || null;
          const expectedList = [];
          if (dyadEv && dyadEv.pitch && dyadEv.pitch !== "-") {
            dyadEv.pitch.split("+").filter(p => p !== "-").forEach(p => expectedList.push(p));
          }
          if (lhEv && lhEv.pitch && lhEv.pitch !== "-") {
            lhEv.pitch.split("+").filter(p => p !== "-").forEach(p => expectedList.push(p));
          }
          const expected = Array.from(new Set(expectedList));

          const nextB = onsets[k + 1];
          const maxMB = Math.max(
            ...dyadEvents.map(e => e.startBeat + e.beats),
            ...lhEvents.map(e => e.startBeat + e.beats),
            0
          );
          const stepBeats = nextB !== undefined ? (nextB - b) : (maxMB > b ? (maxMB - b) : Math.max(dyadEv ? dyadEv.beats : 1, lhEv ? lhEv.beats : 1));

          const item = {
            stepIndex: stepGlobalIdx,
            index: stepGlobalIdx,
            measure: m + 1,
            startBeat: b,
            dyad: dyadEv,
            dyadF: dyadEv ? dyadEv.f : "",
            lh: lhEv,
            lhF: lhEv ? lhEv.f : "",
            expectedPitches: expected,
            displayLabel: expected.length > 0 ? expected.join(" + ") : "REST",
            beats: stepBeats
          };
          measureItems.push(item);
          steps.push(item);
          stepGlobalIdx++;
        });
      } else if (showDyads && !showLH) {
        if (mDyad.length === 0) {
          mDyad.push(`-:${expMeasureBeats}`);
        }
        let dyadBeat = 0;
        mDyad.forEach((t, k) => {
          const parsed = parseToken(t);
          const expected = parsed.pitch.split("+").filter(p => p !== "-");
          const item = {
            stepIndex: stepGlobalIdx,
            index: stepGlobalIdx,
            measure: m + 1,
            startBeat: dyadBeat,
            dyad: parsed,
            dyadF: mDyadF[k] || "",
            expectedPitches: expected,
            displayLabel: expected.length > 0 ? expected.join(" + ") : "REST",
            beats: parsed.beats
          };
          dyadBeat += parsed.beats;
          measureItems.push(item);
          steps.push(item);
          stepGlobalIdx++;
        });
      } else if (showRH && !showLH) {
        if (mRH.length === 0) {
          mRH.push(`-:${expMeasureBeats}`);
        }
        let rhBeat = 0;
        mRH.forEach((t, k) => {
          const parsed = parseToken(t);
          const expected = parsed.pitch.split("+").filter(p => p !== "-");
          const item = {
            stepIndex: stepGlobalIdx,
            index: stepGlobalIdx,
            measure: m + 1,
            startBeat: rhBeat,
            rh: parsed,
            rhF: mRHF[k] || "",
            expectedPitches: expected,
            displayLabel: expected.length > 0 ? expected.join(" + ") : "REST",
            beats: parsed.beats
          };
          rhBeat += parsed.beats;
          measureItems.push(item);
          steps.push(item);
          stepGlobalIdx++;
        });
      } else if (showLH && !showRH) {
        if (mLH.length === 0) {
          mLH.push(`-:${expMeasureBeats}`);
        }
        let lhBeat = 0;
        mLH.forEach((t, k) => {
          const parsed = parseToken(t);
          const expected = parsed.pitch.split("+").filter(p => p !== "-");
          const item = {
            stepIndex: stepGlobalIdx,
            index: stepGlobalIdx,
            measure: m + 1,
            startBeat: lhBeat,
            lh: parsed,
            lhF: mLHF[k] || "",
            expectedPitches: expected,
            displayLabel: expected.length > 0 ? expected.join(" + ") : "REST",
            beats: parsed.beats
          };
          lhBeat += parsed.beats;
          measureItems.push(item);
          steps.push(item);
          stepGlobalIdx++;
        });
      } else if (showRH && showLH) {
        let rhBeat = 0;
        const rhEvents = mRH.map((t, k) => {
          const p = parseToken(t);
          const ev = { ...p, f: mRHF[k] || "", startBeat: rhBeat };
          rhBeat += p.beats;
          return ev;
        });

        let lhBeat = 0;
        const lhEvents = mLH.map((t, k) => {
          const p = parseToken(t);
          const ev = { ...p, f: mLHF[k] || "", startBeat: lhBeat };
          lhBeat += p.beats;
          return ev;
        });

        const isPickupM0 = (m === 0 && rhBeat < expMeasureBeats - 0.01 && lhBeat < expMeasureBeats - 0.01);
        if (rhEvents.length === 0 && lhEvents.length > 0) {
          rhEvents.push({ pitch: "-", beats: expMeasureBeats, f: "", startBeat: 0 });
        } else if (rhEvents.length > 0 && rhBeat < expMeasureBeats - 0.01 && !isPickupM0) {
          rhEvents.push({ pitch: "-", beats: expMeasureBeats - rhBeat, f: "", startBeat: rhBeat });
        }
        if (lhEvents.length === 0 && rhEvents.length > 0) {
          lhEvents.push({ pitch: "-", beats: expMeasureBeats, f: "", startBeat: 0 });
        } else if (lhEvents.length > 0 && lhBeat < expMeasureBeats - 0.01 && !isPickupM0) {
          lhEvents.push({ pitch: "-", beats: expMeasureBeats - lhBeat, f: "", startBeat: lhBeat });
        }

        const onsets = Array.from(new Set([
          ...rhEvents.map(e => e.startBeat),
          ...lhEvents.map(e => e.startBeat)
        ])).sort((a, b) => a - b);

        onsets.forEach((b, k) => {
          const rhEv = rhEvents.find(e => Math.abs(e.startBeat - b) < 0.001) || null;
          const lhEv = lhEvents.find(e => Math.abs(e.startBeat - b) < 0.001) || null;
          const expectedList = [];
          if (rhEv && rhEv.pitch && rhEv.pitch !== "-") {
            rhEv.pitch.split("+").filter(p => p !== "-").forEach(p => expectedList.push(p));
          }
          if (lhEv && lhEv.pitch && lhEv.pitch !== "-") {
            lhEv.pitch.split("+").filter(p => p !== "-").forEach(p => expectedList.push(p));
          }
          const expected = Array.from(new Set(expectedList));

          const nextB = onsets[k + 1];
          const maxMB = Math.max(
            ...rhEvents.map(e => e.startBeat + e.beats),
            ...lhEvents.map(e => e.startBeat + e.beats),
            0
          );
          const stepBeats = nextB !== undefined ? (nextB - b) : (maxMB > b ? (maxMB - b) : Math.max(rhEv ? rhEv.beats : 1, lhEv ? lhEv.beats : 1));

          const item = {
            stepIndex: stepGlobalIdx,
            index: stepGlobalIdx,
            measure: m + 1,
            startBeat: b,
            rh: rhEv,
            rhF: rhEv ? rhEv.f : "",
            lh: lhEv,
            lhF: lhEv ? lhEv.f : "",
            expectedPitches: expected,
            displayLabel: expected.length > 0 ? expected.join(" + ") : "REST",
            beats: stepBeats
          };
          measureItems.push(item);
          steps.push(item);
          stepGlobalIdx++;
        });
      }

      // Attach beat-aligned lyrics to every item in this measure
      measureItems.forEach(it => {
        it.lyric = getLyricAtBeat(it.startBeat || 0);
      });

      measures.push(measureItems);
    }

    // Per-voice cross-step tie detection & cumulative tied beat duration
    for (let sIdx = 0; sIdx < steps.length; sIdx++) {
      const s = steps[sIdx];
      s.tiedPitches = [];
      s.tiedFromPrev = false;
      s.newExpectedPitches = [...(s.expectedPitches || [])];
    }

    const matchesPitch = (a, b) => a === b || areEnharmonicEquivalent(a, b);

    ["rh", "lh", "dyad"].forEach(voiceKey => {
      let lastEvent = null;
      let chainHead = null;

      for (let sIdx = 0; sIdx < steps.length; sIdx++) {
        const step = steps[sIdx];
        const ev = step[voiceKey];
        if (!ev) continue;

        if (!ev.pitch || ev.pitch === "-") {
          lastEvent = null;
          chainHead = null;
          continue;
        }

        ev.isTiedContinuation = false;
        ev.tiedTotalBeats = ev.beats || 1;

        const evPitches = ev.pitch.split("+").filter(p => p && p !== "-");
        if (lastEvent && lastEvent.tied && lastEvent.pitch && lastEvent.pitch !== "-") {
          const prevPitches = lastEvent.pitch.split("+").filter(p => p && p !== "-");
          const matchedFromPrev = evPitches.filter(ep => prevPitches.some(pp => matchesPitch(ep, pp)));

          if (matchedFromPrev.length > 0) {
            matchedFromPrev.forEach(mp => {
              const canonicalExpected = (step.expectedPitches || []).find(xp => matchesPitch(xp, mp)) || mp;
              if (!step.tiedPitches.includes(canonicalExpected)) {
                step.tiedPitches.push(canonicalExpected);
              }
            });

            if (matchedFromPrev.length === evPitches.length && evPitches.length > 0) {
              ev.isTiedContinuation = true;
              if (chainHead) {
                chainHead.tiedTotalBeats = (chainHead.tiedTotalBeats || chainHead.beats || 1) + (ev.beats || 0);
              }
            } else {
              chainHead = ev;
            }
          } else {
            chainHead = ev;
          }
        } else {
          chainHead = ev;
        }

        lastEvent = ev;
      }
    });

    for (let sIdx = 0; sIdx < steps.length; sIdx++) {
      const step = steps[sIdx];
      step.tiedFromPrev = step.tiedPitches.length > 0;
      step.newExpectedPitches = (step.expectedPitches || []).filter(
        p => !step.tiedPitches.some(tp => matchesPitch(p, tp))
      );
    }

    return { measures, steps };
  }

  // ==========================================
  // DEEP MUSIC THEORY & BEGINNER PEDAGOGY ENGINE (MILESTONE 36)
  // ==========================================

  /**
   * Generates all 7 diatonic chords (I - ii - iii - IV - V - vi - vii° in Major,
   * or i - ii° - III - iv - V - VI - VII in Minor) with spelled pitches and harmonic functions.
   */
  function generateDiatonicChordFamily(keyStr = "C") {
    const clean = (keyStr || "C").trim();
    const isMinorKey = clean.endsWith("m") && clean.length > 1;
    const rootName = isMinorKey ? clean.slice(0, -1) : clean;
    const scaleType = isMinorKey ? "natural_minor" : "major";
    const scale = generateScale(rootName, scaleType, 4);
    if (!scale) return null;

    const majorDefs = [
      { degree: 1, numeral: "I", quality: "major", suffix: "", fnGroup: "Tonic (Home)", role: "Home base; stable, grounded, where the piece begins and resolves." },
      { degree: 2, numeral: "ii", quality: "minor", suffix: "m", fnGroup: "Subdominant (Pre-Dominant)", role: "Smooth stepping stone that leads naturally into the V chord." },
      { degree: 3, numeral: "iii", quality: "minor", suffix: "m", fnGroup: "Tonic Prolongation", role: "Warm, reflective bridge sharing two notes with I and V." },
      { degree: 4, numeral: "IV", quality: "major", suffix: "", fnGroup: "Subdominant (Departure)", role: "Open, uplifting harmonic lift moving away from home." },
      { degree: 5, numeral: "V", quality: "major", suffix: "", fnGroup: "Dominant (Tension → I)", role: "Magnetic harmonic tension that pulls strongly back home to I." },
      { degree: 6, numeral: "vi", quality: "minor", suffix: "m", fnGroup: "Tonic / Relative Minor", role: "The Relative Minor twin! Shares the exact same key signature as I." },
      { degree: 7, numeral: "vii°", quality: "diminished", suffix: "dim", fnGroup: "Dominant (Leading Tone)", role: "Restless diminished triad built on Ti, urgently resolving up to Do (I)." }
    ];

    const minorDefs = [
      { degree: 1, numeral: "i", quality: "minor", suffix: "m", fnGroup: "Tonic (Minor Home)", role: "Somber, expressive minor home base." },
      { degree: 2, numeral: "ii°", quality: "diminished", suffix: "dim", fnGroup: "Subdominant (Pre-Dominant)", role: "Tense minor pre-dominant preparing the V chord." },
      { degree: 3, numeral: "III", quality: "major", suffix: "", fnGroup: "Relative Major", role: "Bright Relative Major oasis sharing the same key signature." },
      { degree: 4, numeral: "iv", quality: "minor", suffix: "m", fnGroup: "Subdominant (Deep Emotion)", role: "Rich, melancholic departure chord." },
      { degree: 5, numeral: "V", quality: "major", suffix: "", fnGroup: "Dominant (Harmonic Pull)", role: "Classical raised leading-tone dominant pulling back to i." },
      { degree: 6, numeral: "VI", quality: "major", suffix: "", fnGroup: "Submediant (Heroic Lift)", role: "Cinematic, warm major chord (central to the Andalusian cadence)." },
      { degree: 7, numeral: "VII", quality: "major", suffix: "", fnGroup: "Subtonic", role: "Bold rock & folk step below the minor tonic." }
    ];

    const defs = isMinorKey ? minorDefs : majorDefs;
    const scaleNotes = scale.notes.slice(0, 7); // 7 diatonic degrees

    const chords = defs.map((d, idx) => {
      const degNote = scaleNotes[idx];
      const degRoot = degNote.pitch.replace(/[0-9]/g, "");
      const chordObj = generateChord(degRoot, d.quality, 4, 0);
      const lhOct = (NOTE_OFFSETS[degRoot] || 0) < 5 ? 3 : 2;
      const lhPitch = `${degRoot}${lhOct}`;
      const rhPitches = chordObj ? chordObj.pitches : [degNote.pitch];

      return {
        degree: d.degree,
        numeral: d.numeral,
        roman: d.numeral,
        root: degRoot,
        quality: d.quality,
        symbol: `${degRoot}${d.suffix}`,
        chordName: `${degRoot} ${d.quality.charAt(0).toUpperCase() + d.quality.slice(1)}`,
        functionGroup: d.fnGroup,
        functionRole: d.fnGroup,
        roleDescription: d.role,
        lhPitch,
        rhPitches,
        pitches: rhPitches,
        allPitches: [lhPitch, ...rhPitches]
      };
    });

    return {
      key: clean,
      root: rootName,
      isMinor: isMinorKey,
      scaleName: scale.name,
      chords
    };
  }

  /**
   * Returns standard conservatory staff coordinates for engraving key signatures
   * (up to 7 sharps F-C-G-D-A-E-B or 7 flats B-E-A-D-G-C-F) on Treble & Bass clefs.
   */
  function getKeySignatureStaffInfo(keyStr = "C") {
    const clean = (keyStr || "C").trim().replace(/m$/, "");
    const circleEntry = CIRCLE_OF_FIFTHS.find(k => k.key === clean || k.relativeMinor === keyStr) || CIRCLE_OF_FIFTHS[0];

    // Standard conservatory staff placement pitches for key signatures
    const SHARP_TREBLE_PITCHES = ["F#5", "C#5", "G#5", "D#5", "A#4", "E#5", "B#4"];
    const SHARP_BASS_PITCHES   = ["F#3", "C#3", "G#3", "D#3", "A#2", "E#3", "B#2"];
    const FLAT_TREBLE_PITCHES  = ["Bb4", "Eb5", "Ab4", "Db5", "Gb4", "Cb5", "Fb4"];
    const FLAT_BASS_PITCHES    = ["Bb2", "Eb3", "Ab2", "Db3", "Gb2", "Cb3", "Fb2"];

    const count = circleEntry.sharps > 0 ? circleEntry.sharps : circleEntry.flats;
    const accType = circleEntry.sharps > 0 ? "sharps" : (circleEntry.flats > 0 ? "flats" : "natural");
    const glyph = accType === "sharps" ? "♯" : (accType === "flats" ? "♭" : "♮");

    const treblePitches = accType === "sharps"
      ? SHARP_TREBLE_PITCHES.slice(0, count)
      : (accType === "flats" ? FLAT_TREBLE_PITCHES.slice(0, count) : []);
    const bassPitches = accType === "sharps"
      ? SHARP_BASS_PITCHES.slice(0, count)
      : (accType === "flats" ? FLAT_BASS_PITCHES.slice(0, count) : []);

    let readingRule = "No sharps or flats! All diatonic notes are white keys (C Major / A Minor).";
    if (accType === "sharps") {
      const lastSharp = circleEntry.accidentalsList[circleEntry.accidentalsList.length - 1];
      readingRule = `Sharp Key Rule: The last sharp is ${lastSharp} (Leading Tone Ti). Raise ${lastSharp} by 1 half-step to find ${circleEntry.key} Major! (Order of Sharps: Father Charles Goes Down And Ends Battle).`;
    } else if (accType === "flats") {
      if (count === 1) {
        readingRule = "Flat Key Rule: 1 Flat (B♭) is always F Major (or D Minor).";
      } else {
        const secondToLast = circleEntry.accidentalsList[circleEntry.accidentalsList.length - 2];
        readingRule = `Flat Key Rule: The second-to-last flat in the signature (${secondToLast}) names the Major key (${circleEntry.key} Major)! (Order of Flats: Battle Ends And Down Goes Charles' Father).`;
      }
    }

    const symbols = treblePitches.map((tp, idx) => ({
      note: circleEntry.accidentalsList[idx] || tp.replace(/[0-9]/g, ""),
      pitch: tp,
      symbol: glyph,
      trebleStep: getDiatonicStep(tp) || 6,
      bassStep: getDiatonicStep(bassPitches[idx]) || -6
    }));

    return {
      key: circleEntry.key,
      relativeMinor: circleEntry.relativeMinor,
      accidentalType: accType,
      glyph,
      count,
      accidentalsList: circleEntry.accidentalsList,
      treblePitches,
      bassPitches,
      symbols,
      readingRule,
      ruleText: readingRule,
      tipText: "Every note on these staff lines/spaces (in any octave) is played sharp or flat automatically unless cancelled by a natural (♮)."
    };
  }

  /**
   * 7-Module Interactive Beginner Piano & Music Theory Bootcamp Curriculum.
   * Each module includes theory concepts, visual takeaways, and a live interactive keyboard task.
   */
  const BEGINNER_BOOTCAMP_MODULES = [
    {
      id: "module-1-geography",
      number: 1,
      title: "Keyboard Geography: The 2 & 3 Black Key Map",
      subtitle: "Never get lost on the piano again",
      badge: "🗺️ Orientation",
      theorySummary: "The piano keyboard looks huge, but it is just a repeating 12-note pattern! Black keys are grouped in alternating sets of 2 Black Keys ('Chopsticks') and 3 Black Keys ('Fork'). The white key immediately to the left of any 2 black keys is ALWAYS C. The white key immediately to the left of any 3 black keys is ALWAYS F.",
      keyTakeaways: [
        "Find the 2 Black Keys in the center of your keyboard → the white key to their left is Middle C (C4).",
        "Find the 3 Black Keys → the white key to their left is F (F4).",
        "Moving right goes UP in pitch; moving left goes DOWN in pitch."
      ],
      taskPrompt: "Interactive Task: Play Low C (C3), then Middle C (C4), then F4, then High C (C5) on the keyboard!",
      targetSequence: [
        { pitches: ["C3"], label: "Low C (C3)", hint: "Left of the 2 black keys in the bass octave" },
        { pitches: ["C4"], label: "Middle C (C4)", hint: "Center anchor! Left of the middle 2 black keys" },
        { pitches: ["F4"], label: "Treble F (F4)", hint: "Left of the 3 black keys above Middle C" },
        { pitches: ["C5"], label: "High C (C5)", hint: "One octave above Middle C" }
      ],
      recommendedSongs: ["ode-to-joy", "hot-cross-buns", "mary-had-a-little-lamb"]
    },
    {
      id: "module-2-steps",
      number: 2,
      title: "Half Steps (Semitones) & Whole Steps (Tones)",
      subtitle: "The atomic building blocks of scales and chords",
      badge: "🧬 Intervals",
      theorySummary: "A Half Step (Semitone) is the shortest distance on the piano: from any key to its immediate neighbor (white or black) with zero keys in between. Most white keys have a black key between them, EXCEPT E–F and B–C, which are natural half steps! A Whole Step (Whole Tone) equals 2 Half Steps (skipping one key in between).",
      keyTakeaways: [
        "Sharp (♯) raises a note by 1 Half Step (e.g., F → F♯).",
        "Flat (♭) lowers a note by 1 Half Step (e.g., B → B♭).",
        "Natural Half Steps: E to F and B to C have NO black key between them!"
      ],
      taskPrompt: "Interactive Task: Play the Half Step C4 → C♯4, then the natural Half Step E4 → F4, then the Whole Step F4 → G4!",
      targetSequence: [
        { pitches: ["C4"], label: "C4", hint: "Start on Middle C" },
        { pitches: ["C#4"], label: "C♯4 (Half Step Up)", hint: "The black key immediately to the right of C4" },
        { pitches: ["E4"], label: "E4", hint: "White key to the right of the 2 black keys" },
        { pitches: ["F4"], label: "F4 (Natural Half Step!)", hint: "Notice there is NO black key between E4 and F4" },
        { pitches: ["G4"], label: "G4 (Whole Step Up)", hint: "Skips over F♯4 (2 half steps from F4)" }
      ],
      recommendedSongs: ["fur-elise-motif", "pink-panther", "jaws-theme"]
    },
    {
      id: "module-3-landmarks",
      number: 3,
      title: "The Grand Staff Landmark System",
      subtitle: "Read sheet music 5x faster without counting from the bottom",
      badge: "🎼 Sight-Reading",
      theorySummary: "Beginners often struggle because they count every staff line from the bottom ('Every Good Boy...'). Professional pianists use the Landmark System: memorize 3 anchor guideposts and read all other notes by how far they step or skip from the nearest landmark! The 3 anchors are: Bass F (F3) between the two dots of the Bass Clef (𝄢), Middle C (C4) on the center ledger line, and Treble G (G4) inside the curl of the Treble G-Clef (𝄞).",
      keyTakeaways: [
        "𝄢 Bass F (F3): Sits on Line 4 right between the two dots of the F-Clef.",
        "⭐ Middle C (C4): Floats on its own short ledger line between the two staves.",
        "𝄞 Treble G (G4): Sits on Line 2 right inside the spiral crosshair of the G-Clef."
      ],
      taskPrompt: "Interactive Task: Lock in the 3 Grand Staff Landmarks in order: Bass F (F3) → Middle C (C4) → Treble G (G4)!",
      targetSequence: [
        { pitches: ["F3"], label: "Bass Landmark F3", hint: "Bass Clef Line 4 (between the 𝄢 dots)" },
        { pitches: ["C4"], label: "Bridge Landmark Middle C4", hint: "Center ledger line between staves" },
        { pitches: ["G4"], label: "Treble Landmark G4", hint: "Treble Clef Line 2 (inside the 𝄞 curl)" }
      ],
      recommendedSongs: ["au-clair-de-la-lune", "lightly-row", "twinkle-twinkle"]
    },
    {
      id: "module-4-major-scale",
      number: 4,
      title: "The Major Scale Recipe (W-W-H-W-W-W-H) & Thumb Tuck",
      subtitle: "How 8 notes fit smoothly under 5 fingers",
      badge: "🖐️ Technique",
      theorySummary: "Every Major scale follows the exact same step formula: Whole – Whole – Half – Whole – Whole – Whole – Half. In C Major, this lands entirely on the white keys (because E–F and B–C are already natural half steps!). To play 8 notes with only 5 fingers, play fingers 1 – 2 – 3 (C – D – E), then smoothly tuck your Thumb (1) under your middle finger to land on F, finishing 1 – 2 – 3 – 4 – 5!",
      keyTakeaways: [
        "Formula: W – W – H – W – W – W – H.",
        "Right Hand Fingering: 1 – 2 – 3 – [Thumb Tuck 1] – 2 – 3 – 4 – 5.",
        "Keep your wrist level when tucking your thumb—don't pop your elbow out!"
      ],
      taskPrompt: "Interactive Task: Play the C Major Scale ascending from C4 to C5, using the Thumb Tuck on F4!",
      targetSequence: [
        { pitches: ["C4"], label: "C4 (RH Finger 1 - Thumb)", hint: "Degree 1 (Do)" },
        { pitches: ["D4"], label: "D4 (RH Finger 2)", hint: "Degree 2 (Re) — Whole step" },
        { pitches: ["E4"], label: "E4 (RH Finger 3)", hint: "Degree 3 (Mi) — Whole step" },
        { pitches: ["F4"], label: "F4 (🔄 THUMB TUCK 1!)", hint: "Degree 4 (Fa) — Half step! Tuck thumb under Finger 3" },
        { pitches: ["G4"], label: "G4 (RH Finger 2)", hint: "Degree 5 (Sol) — Whole step" },
        { pitches: ["A4"], label: "A4 (RH Finger 3)", hint: "Degree 6 (La) — Whole step" },
        { pitches: ["B4"], label: "B4 (RH Finger 4)", hint: "Degree 7 (Ti) — Whole step" },
        { pitches: ["C5"], label: "C5 (RH Finger 5 - Pinky)", hint: "Degree 8 (High Do) — Half step!" }
      ],
      recommendedSongs: ["joy-to-the-world", "scales-warmup-c", "bach-minuet-g"]
    },
    {
      id: "module-5-intervals",
      number: 5,
      title: "Harmonic Intervals: 2nds (Steps), 3rds (Skips) & 5ths",
      subtitle: "Reading two notes at once by geometric shape",
      badge: "📐 Harmony",
      theorySummary: "On sheet music, you don't need to read every note in a chord individually—read the shape! A 2nd (Step) moves from a Line to the adjacent Space. A 3rd (Skip) moves from Line-to-Line or Space-to-Space. A 5th skips over one line/space to land two lines/spaces higher (forming a rock-solid open frame under fingers 1 and 5).",
      keyTakeaways: [
        "Major 2nd (C4+D4): Line-to-Space neighbor step.",
        "Major 3rd (C4+E4): Line-to-Line skip (4 half-steps) — sweet & bright.",
        "Perfect 5th (C4+G4): Double skip (7 half-steps) — played with Fingers 1 and 5."
      ],
      taskPrompt: "Interactive Task: Play the Major 3rd dyad (C4 + E4), then the Perfect 5th dyad (C4 + G4)!",
      targetSequence: [
        { pitches: ["C4", "E4"], label: "Major 3rd Dyad (C4 + E4)", hint: "Press C4 (Thumb 1) and E4 (Middle 3) together" },
        { pitches: ["D4", "F4"], label: "Minor 3rd Dyad (D4 + F4)", hint: "Press D4 (Finger 2) and F4 (Finger 4) together" },
        { pitches: ["C4", "G4"], label: "Perfect 5th Power Dyad (C4 + G4)", hint: "Press C4 (Thumb 1) and G4 (Pinky 5) together" }
      ],
      recommendedSongs: ["ode-to-joy", "lean-on-me", "heart-and-soul"]
    },
    {
      id: "module-6-triads",
      number: 6,
      title: "Building Major & Minor Triads (The 4+3 vs 3+4 Rule)",
      subtitle: "How 1 half-step changes happiness into melancholy",
      badge: "🎹 Chords",
      theorySummary: "A Triad is a 3-note chord built by stacking every other scale note (1 – 3 – 5, looking like a 'Snowman' on the staff). The outer shell (Root 1 and Fifth 5) is a Perfect 5th (7 half-steps) in BOTH Major and Minor chords! The middle note (the 3rd) controls the emotion: 4 half-steps from the root creates a bright Major Triad (4 + 3), while 3 half-steps creates a soulful Minor Triad (3 + 4).",
      keyTakeaways: [
        "Major Triad Recipe: Root + 4 half-steps (Major 3rd) + 3 half-steps (Perfect 5th).",
        "Minor Triad Recipe: Lower the middle note by 1 half-step! (Root + 3 + 4).",
        "Standard Fingering: RH 1 – 3 – 5 | LH 5 – 3 – 1."
      ],
      taskPrompt: "Interactive Task: Play a C Major Triad (C4+E4+G4), transform it into C Minor (C4+E♭4+G4), then play A Minor (A3+C4+E4)!",
      targetSequence: [
        { pitches: ["C4", "E4", "G4"], label: "C Major Triad (C4 + E4 + G4)", hint: "Bright 4+3 recipe: Thumb on C4, Middle on E4, Pinky on G4" },
        { pitches: ["C4", "Eb4", "G4"], label: "C Minor Triad (C4 + E♭4 + G4)", hint: "Lower the middle note E4 to the black key E♭4!" },
        { pitches: ["A3", "C4", "E4"], label: "A Minor Triad (A3 + C4 + E4)", hint: "All white keys starting on A3 — naturally forms the 3+4 minor recipe!" }
      ],
      recommendedSongs: ["greensleeves-primer", "scarborough-fair-primer", "house-of-the-rising-sun"]
    },
    {
      id: "module-7-cadences",
      number: 7,
      title: "Functional Harmony & The I – IV – V – I Cadence",
      subtitle: "How chords tell a story of Home, Adventure, and Return",
      badge: "🏛️ Progression",
      theorySummary: "In any key, three primary chords carry the entire harmonic story: the Tonic (I) is Home & Rest; the Subdominant (IV) is Adventure & Lift; and the Dominant (V) is Magnetic Tension that wants to resolve back to I. Instead of jumping your whole hand across the keyboard, use Inversions (re-ordering the notes of IV and V) so your fingers barely move!",
      keyTakeaways: [
        "I (C Major: C–E–G): Home base.",
        "IV in 2nd Inversion (F Major: C–F–A): Keep thumb anchored on C4 and move fingers 3 & 5 up 1 key!",
        "V in 1st Inversion (G Major: B–D–G): Step thumb down to B3 while Pinky stays anchored on G4!"
      ],
      taskPrompt: "Interactive Task: Play the smooth voice-led I → IV → V → I cadence in C Major!",
      targetSequence: [
        { pitches: ["C4", "E4", "G4"], label: "I — C Major (Root Position: C4+E4+G4)", hint: "Home base: C4 + E4 + G4" },
        { pitches: ["C4", "F4", "A4"], label: "IV — F Major (2nd Inversion: C4+F4+A4)", hint: "Keep thumb on C4, play F4 + A4 above it!" },
        { pitches: ["B3", "D4", "G4"], label: "V — G Major (1st Inversion: B3+D4+G4)", hint: "Step thumb 1 key left to B3, play D4 + G4!" },
        { pitches: ["C4", "E4", "G4"], label: "I — C Major (Resolved Home: C4+E4+G4)", hint: "Return smoothly home to C4 + E4 + G4!" }
      ],
      recommendedSongs: ["lean-on-me", "when-the-saints", "canon-in-d"]
    }
  ].map(m => ({
    ...m,
    category: m.badge,
    summary: m.theorySummary,
    steps: m.keyTakeaways,
    interactiveTask: {
      prompt: m.taskPrompt,
      targetNotes: m.targetSequence.flatMap(t => t.pitches),
      successMessage: `Module ${m.number} Mastered! ${m.subtitle}`
    }
  }));

  /**
   * Automatically inspects any repertoire song and extracts its Music Theory DNA
   * (Key Signature, Scale Warmup, Hand Range Landmarks, Meter, and Primary Chords).
   */
  function analyzeSongTheoryDNA(song, handOptions = null) {
    if (!song) return null;

    let tonic = "C";
    let isMinor = false;
    let customScaleType = null;
    const keyAccs = detectKeyAccidentals(song);

    if (song.scaleMeta && song.scaleMeta.root && NOTE_OFFSETS[song.scaleMeta.root] !== undefined) {
      tonic = song.scaleMeta.root;
      customScaleType = SCALE_FORMULAS[song.scaleMeta.scaleType] ? song.scaleMeta.scaleType : null;
      isMinor = ["natural_minor", "harmonic_minor", "minor_pentatonic", "blues", "dorian"].includes(song.scaleMeta.scaleType);
    } else if (song.id === "canon-in-d") {
      tonic = "D";
    } else if (song.id === "bach-minuet-g" || song.id === "amazing-grace") {
      tonic = "G";
    } else if (song.id === "moonlight-sonata-mvt1") {
      tonic = "C#";
      isMinor = true;
    } else if (song.id === "nocturne-op9-no2") {
      tonic = "Eb";
    } else if (song.id === "clair-de-lune-debussy") {
      tonic = "Db";
    } else if (song.id === "spring-vivaldi") {
      tonic = "E";
    } else if (song.id === "imperial-march") {
      tonic = "G";
      isMinor = true;
    } else if (song.id === "c-minor-blues-riff") {
      tonic = "C";
      isMinor = true;
    } else if (song.id === "hedwigs-theme" || song.id === "pink-panther") {
      tonic = "E";
      isMinor = true;
    } else if (song.id && (song.id.includes("scarborough-fair") || song.id === "gymnopedie-1" || song.id === "gymnopedie-no-1")) {
      tonic = "D";
      isMinor = song.id.includes("scarborough");
    } else if (song.id && (song.id.includes("fur-elise") || song.id.includes("greensleeves") || song.id.includes("house-of-the-rising-sun") || song.id === "turkish-march-mozart" || song.id === "hall-of-the-mountain-king" || song.id === "swan-lake-theme" || song.id === "autumn-leaves-jazz")) {
      tonic = "A";
      isMinor = true;
    } else if (song.id && (song.id.includes("amazing-grace-f") || song.id === "love-me-tender")) {
      tonic = "F";
    } else if (song.category && song.category.includes("C 5-Finger")) {
      tonic = "C";
    } else if (song.rh && song.rh.includes("F#4") && !song.rh.includes("C#5") && !song.rh.includes("G#4")) {
      tonic = "G";
    } else {
      if (keyAccs["B"] === "b" && !keyAccs["E"]) tonic = "F";
      else if (keyAccs["F"] === "#" && !keyAccs["C"]) tonic = "G";
      else if (keyAccs["F"] === "#" && keyAccs["C"] === "#") tonic = "D";
    }

    const scaleType = customScaleType || (isMinor ? "natural_minor" : "major");
    const formulaName = (customScaleType && SCALE_FORMULAS[customScaleType]) ? SCALE_FORMULAS[customScaleType].name : (isMinor ? "Minor" : "Major");
    const keyLabel = customScaleType ? `${tonic} ${formulaName}` : `${tonic} ${isMinor ? "Minor" : "Major"}`;
    const keySigInfo = getKeySignatureStaffInfo(isMinor ? `${tonic}m` : tonic);
    const scaleObj = generateScale(tonic, scaleType, 4);
    const warmupPitches = scaleObj ? scaleObj.notes.slice(0, 5).map(n => n.pitch) : ["C4", "D4", "E4", "F4", "G4"];
    const fullScalePitches = scaleObj ? scaleObj.notes.map(n => n.pitch) : ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"];

    // Extract clean diatonic harmonic chords across measures from Left-Hand bass roots
    const rootModel = buildScoreModel(song, true, true, false, "song", "roots");
    const seenChords = new Map();

    if (rootModel && rootModel.measures) {
      rootModel.measures.forEach(m => {
        if (!m || m.length === 0) return;
        const beat0 = m[0];
        if (!beat0) return;
        let triadPitches = [];
        if (beat0.lh && beat0.lh.pitch && beat0.lh.pitch !== "-") {
          const lhRoot = beat0.lh.pitch.split("+")[0];
          const triadStr = transformLeftHandPitch(lhRoot, "triads", keyAccs);
          triadPitches = triadStr.split("+").filter(Boolean);
        }
        if (triadPitches.length >= 3) {
          const info = identifyActiveChord(triadPitches);
          if (info && info.name && (info.type.includes("Triad") || info.type.includes("7th"))) {
            const numeral = getRomanNumeralAnalysis(info, song) || "";
            const keyId = info.root || info.name.split(" ")[0];
            if (keyId && !seenChords.has(keyId) && seenChords.size < 5) {
              const isMin = info.name.includes("Minor") || info.type.includes("Minor");
              const isDim = info.name.includes("Diminished") || info.type.includes("Dim");
              const gen = generateChord(keyId, isDim ? "diminished" : (isMin ? "minor" : "major"), 4, 0);
              const sym = `${keyId}${isDim ? "dim" : (isMin ? "m" : "")}`;
              const num = numeral || "I";
              seenChords.set(keyId, {
                symbol: sym,
                name: info.name,
                numeral: num,
                label: `${num} (${sym})`,
                pitches: gen ? gen.pitches : triadPitches
              });
            }
          }
        }
      });
    }

    if (seenChords.size === 0) {
      const fam = generateDiatonicChordFamily(isMinor ? `${tonic}m` : tonic);
      if (fam && fam.chords) {
        [fam.chords[0], fam.chords[3], fam.chords[4]].forEach(c => {
          if (c) {
            seenChords.set(c.symbol, {
              symbol: c.symbol,
              name: c.chordName,
              numeral: c.numeral,
              label: `${c.numeral} (${c.symbol})`,
              pitches: c.rhPitches
            });
          }
        });
      }
    }

    const rangeOpts = handOptions
      ? { rh: handOptions.rh !== false, lh: Boolean(handOptions.lh), dyads: Boolean(handOptions.dyads) }
      : { rh: true, lh: true, dyads: false };
    const activeModel = buildScoreModel(
      song,
      rangeOpts.rh,
      rangeOpts.lh,
      rangeOpts.dyads,
      (handOptions && handOptions.harmonyType) || "song",
      (handOptions && handOptions.lhStyle) || "roots"
    );
    const activeMidis = [];
    let playableStepCount = 0;
    if (activeModel && Array.isArray(activeModel.steps)) {
      activeModel.steps.forEach(s => {
        if (s.expectedPitches && s.expectedPitches.length > 0) {
          playableStepCount++;
          s.expectedPitches.forEach(p => {
            const m = pitchToMidi(p);
            if (m !== null) activeMidis.push(m);
          });
        }
      });
    }
    const range = activeMidis.length > 0 ? getRangeFromMidis(activeMidis) : getSongPitchRange(song, rangeOpts);
    const timeSig = parseTimeSignature(song.timeSig || "4/4");
    const accSummary = keySigInfo.count === 0
      ? "All Natural"
      : `${keySigInfo.count} ${keySigInfo.accidentalType === "sharps" ? "♯" : "♭"} (${keySigInfo.accidentalsList.join(", ")})`;

    return {
      songId: song.id,
      title: song.title,
      keyLabel,
      keySignature: keyLabel,
      accidentalSummary: accSummary,
      tonic,
      isMinor,
      scaleType,
      keySigInfo,
      timeSig,
      timeSignature: `${timeSig.numerator}/${timeSig.denominator}`,
      beatsPerMeasure: timeSig.numerator,
      range,
      handSpanSummary: `${range.minPitch || "C4"} – ${range.maxPitch || "G4"} (${range.span || 8} keys)`,
      totalNotes: playableStepCount || range.count || fullScalePitches.length,
      warmupScale: scaleObj,
      warmupPitches,
      fullScalePitches,
      primaryChords: Array.from(seenChords.values())
    };
  }

  /**
   * Analyzes a sequence of user rhythm taps against a target BPM to drive the
   * Live BPM Proximity & Timing Stability Graph in the Rhythm & Metronome tab.
   */
  function analyzeRhythmTapHistory(tapSamples = [], targetBpm = 96, windowSize = 24) {
    const cleanTarget = Math.max(20, Math.min(300, Number(targetBpm) || 96));
    if (!Array.isArray(tapSamples) || tapSamples.length === 0) {
      return {
        tapCount: 0,
        validBpmCount: 0,
        targetBpm: cleanTarget,
        currentBpm: null,
        averageBpm: null,
        bpmDelta: null,
        avgBpmError: null,
        avgOffsetMs: null,
        stabilityScore: null,
        statusLabel: "Tap to start plotting your BPM!",
        points: []
      };
    }

    const normalized = tapSamples.map((s, idx) => {
      if (typeof s === "number") {
        return { timestamp: s, offsetMs: null, targetBpm: cleanTarget, index: idx };
      }
      return {
        timestamp: typeof s.timestamp === "number" ? s.timestamp : 0,
        instantBpm: typeof s.instantBpm === "number" ? s.instantBpm : null,
        offsetMs: typeof s.offsetMs === "number" ? s.offsetMs : null,
        targetBpm: typeof s.targetBpm === "number" ? s.targetBpm : cleanTarget,
        index: idx
      };
    });

    const bpmPoints = [];
    const offsets = [];

    for (let i = 0; i < normalized.length; i++) {
      const cur = normalized[i];
      if (typeof cur.offsetMs === "number" && !isNaN(cur.offsetMs)) {
        offsets.push(Math.abs(cur.offsetMs));
      }

      let instBpm = cur.instantBpm;
      if ((instBpm === null || instBpm === undefined) && i > 0) {
        const dt = cur.timestamp - normalized[i - 1].timestamp;
        if (dt >= 150 && dt <= 2500) {
          instBpm = 60000 / dt;
        }
      }

      if (typeof instBpm === "number" && !isNaN(instBpm) && instBpm >= 24 && instBpm <= 400) {
        const roundedBpm = Math.round(instBpm * 10) / 10;
        const tBpm = cur.targetBpm || cleanTarget;
        const diff = Math.round((roundedBpm - tBpm) * 10) / 10;
        const absDiff = Math.abs(diff);
        let zone = "locked";
        if (absDiff <= 3) zone = "locked";
        else if (absDiff <= 7) zone = "good";
        else if (diff > 7) zone = "rushing";
        else zone = "dragging";

        bpmPoints.push({
          stepNumber: bpmPoints.length + 1,
          tapIndex: i + 1,
          instantBpm: roundedBpm,
          targetBpm: tBpm,
          bpmDiff: diff,
          offsetMs: cur.offsetMs !== null ? Math.round(cur.offsetMs) : null,
          zone
        });
      }
    }

    const avgOffsetMs = offsets.length > 0
      ? Math.round(offsets.reduce((a, b) => a + b, 0) / offsets.length)
      : null;

    const windowedPoints = bpmPoints.slice(-Math.max(2, windowSize));
    if (windowedPoints.length === 0) {
      return {
        tapCount: normalized.length,
        validBpmCount: 0,
        targetBpm: cleanTarget,
        currentBpm: null,
        averageBpm: null,
        bpmDelta: null,
        avgBpmError: null,
        avgOffsetMs,
        stabilityScore: null,
        statusLabel: "Tap one more beat to measure BPM interval...",
        points: []
      };
    }

    const lastPt = windowedPoints[windowedPoints.length - 1];
    const currentBpm = lastPt.instantBpm;
    const bpmDelta = Math.round((currentBpm - cleanTarget) * 10) / 10;
    const avgBpmRaw = windowedPoints.reduce((sum, p) => sum + p.instantBpm, 0) / windowedPoints.length;
    const averageBpm = Math.round(avgBpmRaw * 10) / 10;
    const avgErrRaw = windowedPoints.reduce((sum, p) => sum + Math.abs(p.instantBpm - cleanTarget), 0) / windowedPoints.length;
    const avgBpmError = Math.round(avgErrRaw * 10) / 10;
    const stabilityScore = Math.max(0, Math.min(100, Math.round(100 - avgErrRaw * 4)));

    let statusLabel = "Locked In 🎯";
    if (Math.abs(bpmDelta) <= 3) {
      statusLabel = `Locked In 🎯 (${bpmDelta >= 0 ? "+" : ""}${bpmDelta} BPM)`;
    } else if (Math.abs(bpmDelta) <= 7) {
      statusLabel = `Close to Target 👍 (${bpmDelta >= 0 ? "+" : ""}${bpmDelta} BPM)`;
    } else if (bpmDelta > 7) {
      statusLabel = `Rushing / Fast ⚡ (+${bpmDelta} BPM)`;
    } else {
      statusLabel = `Dragging / Slow ⏳ (${bpmDelta} BPM)`;
    }

    return {
      tapCount: normalized.length,
      validBpmCount: bpmPoints.length,
      targetBpm: cleanTarget,
      currentBpm,
      averageBpm,
      bpmDelta,
      avgBpmError,
      avgOffsetMs,
      stabilityScore,
      statusLabel,
      points: windowedPoints
    };
  }

  // ==========================================
  // MULTI-INSTRUMENT SYNTHESIZER TIMBRE LIBRARY (MILESTONE 40)
  // ==========================================

  const INSTRUMENT_PRESETS = {
    grand_piano: {
      id: "grand_piano",
      gmProgram: 0,
      name: "Acoustic Grand Piano",
      shortName: "Grand Piano",
      icon: "🎹",
      category: "Keyboard",
      description: "Rich concert acoustic grand with warm wooden body resonance, hammer attack transient, and multi-harmonic decay",
      attackSec: 0.005,
      decaySec: 2.5,
      sustainLevel: 0.45,
      releaseSec: 0.28,
      velocitySensitivity: 1.0,
      filterType: "lowpass",
      filterMultiplier: 4.5
    },
    electric_piano: {
      id: "electric_piano",
      gmProgram: 4,
      name: "Electric Piano (Rhodes)",
      shortName: "Electric Piano",
      icon: "⚡",
      category: "Keyboard",
      description: "Warm vintage Rhodes tine electric piano with mellow bell attack and soulful vibrato resonance",
      attackSec: 0.006,
      decaySec: 1.8,
      sustainLevel: 0.55,
      releaseSec: 0.22,
      velocitySensitivity: 0.85,
      filterType: "lowpass",
      filterMultiplier: 3.5
    },
    harpsichord: {
      id: "harpsichord",
      gmProgram: 6,
      name: "Baroque Harpsichord",
      shortName: "Harpsichord",
      icon: "🎼",
      category: "Keyboard",
      description: "Authentic plucked metallic string with brilliant upper harmonics, crisp pluck transient, and fast baroque decay",
      attackSec: 0.002,
      decaySec: 0.9,
      sustainLevel: 0.15,
      releaseSec: 0.12,
      velocitySensitivity: 0.0,
      filterType: "lowpass",
      filterMultiplier: 6.0
    },
    church_organ: {
      id: "church_organ",
      gmProgram: 19,
      name: "Church Pipe Organ",
      shortName: "Pipe Organ",
      icon: "⛪",
      category: "Organ",
      description: "Majestic cathedral pipe organ registration blending 16' sub-bass, 8' principal, and 4' octave pipes with continuous sustain",
      attackSec: 0.035,
      decaySec: 0.0,
      sustainLevel: 1.0,
      releaseSec: 0.35,
      velocitySensitivity: 0.2,
      filterType: "lowpass",
      filterMultiplier: 4.0
    },
    rock_organ: {
      id: "rock_organ",
      gmProgram: 18,
      name: "Vintage Drawbar Organ",
      shortName: "Drawbar Organ",
      icon: "🎸",
      category: "Organ",
      description: "Iconic Hammond tonewheel drawbar organ with percussive 3rd harmonic key-click and warm harmonic growl",
      attackSec: 0.005,
      decaySec: 0.0,
      sustainLevel: 0.95,
      releaseSec: 0.08,
      velocitySensitivity: 0.4,
      filterType: "lowpass",
      filterMultiplier: 5.0
    },
    celesta: {
      id: "celesta",
      gmProgram: 8,
      name: "Celesta & Music Box",
      shortName: "Celesta",
      icon: "✨",
      category: "Percussion/Bell",
      description: "Enchanting crystalline bell chime featuring metallic inharmonic overtones and sparkling bell decay",
      attackSec: 0.001,
      decaySec: 2.2,
      sustainLevel: 0.2,
      releaseSec: 0.4,
      velocitySensitivity: 0.7,
      filterType: "bandpass",
      filterMultiplier: 5.5
    },
    acoustic_guitar: {
      id: "acoustic_guitar",
      gmProgram: 24,
      name: "Acoustic Folk Guitar",
      shortName: "Acoustic Guitar",
      icon: "🪕",
      category: "Plucked String",
      description: "Warm nylon/steel string acoustic pluck with fast string attack, wooden body resonance, and natural damping",
      attackSec: 0.003,
      decaySec: 1.4,
      sustainLevel: 0.25,
      releaseSec: 0.2,
      velocitySensitivity: 0.9,
      filterType: "lowpass",
      filterMultiplier: 4.2
    },
    chiptune: {
      id: "chiptune",
      gmProgram: 80,
      name: "8-Bit Chiptune Lead",
      shortName: "8-Bit Retro",
      icon: "👾",
      category: "Electronic",
      description: "Authentic retro NES/Game Boy square pulse wave with downward pitch-blip attack and crisp arcade punch",
      attackSec: 0.001,
      decaySec: 0.5,
      sustainLevel: 0.8,
      releaseSec: 0.04,
      velocitySensitivity: 0.3,
      filterType: "lowpass",
      filterMultiplier: 8.0
    },
    strings_synth: {
      id: "strings_synth",
      gmProgram: 48,
      name: "Orchestral Strings Synth",
      shortName: "Strings",
      icon: "🎻",
      category: "Ensemble",
      description: "Lush detuned orchestral string ensemble with slow bowing swell, rich unison chorus, and warm lowpass filter",
      attackSec: 0.09,
      decaySec: 1.5,
      sustainLevel: 0.85,
      releaseSec: 0.45,
      velocitySensitivity: 0.75,
      filterType: "lowpass",
      filterMultiplier: 3.2
    },
    vibraphone: {
      id: "vibraphone",
      gmProgram: 11,
      name: "Jazz Vibraphone",
      shortName: "Vibraphone",
      icon: "🎷",
      category: "Percussion/Bell",
      description: "Cool jazz tuned metal bars with warm bar resonance, metallic strike ping, and motor tremolo modulation",
      attackSec: 0.002,
      decaySec: 2.4,
      sustainLevel: 0.35,
      releaseSec: 0.35,
      velocitySensitivity: 0.85,
      filterType: "lowpass",
      filterMultiplier: 4.0
    },
    honky_tonk: {
      id: "honky_tonk",
      gmProgram: 3,
      name: "Ragtime Honky-Tonk Piano",
      shortName: "Honky-Tonk",
      icon: "🍺",
      category: "Keyboard",
      description: "Jangly saloon upright piano with chorused detuned strings (+8/-7 cents) and sharp percussive ragtime hammer",
      attackSec: 0.004,
      decaySec: 2.0,
      sustainLevel: 0.4,
      releaseSec: 0.25,
      velocitySensitivity: 0.95,
      filterType: "lowpass",
      filterMultiplier: 5.2
    }
  };

  /**
   * Resolves the default authentic instrument for any repertoire song object.
   * Priority:
   * 1. song.instrument (if explicitly set and valid in INSTRUMENT_PRESETS)
   * 2. Song ID / Title keyword heuristics (Tetris -> chiptune, Hedwig -> celesta, etc.)
   * 3. Fallback: "grand_piano"
   */
  function getSongDefaultInstrument(song) {
    if (!song) return "grand_piano";

    // 1. Explicit instrument attribute on song object
    if (song.instrument && INSTRUMENT_PRESETS[song.instrument]) {
      return song.instrument;
    }

    const id = (song.id || "").toLowerCase();
    const title = (song.title || "").toLowerCase();

    // 2. 8-Bit Chiptune Lead
    if (id.includes("tetris") || id.includes("korobeiniki") || id.includes("mario") || id.includes("megalovania") || id.includes("arcade")) {
      return "chiptune";
    }

    // 3. Celesta / Music Box / Glockenspiel
    if (id.includes("hedwig") || id.includes("harry-potter") || id.includes("sugar-plum") ||
        id.includes("lullaby") || id.includes("twinkle") || id.includes("morning-mood") ||
        id.includes("jingle-bells") || id.includes("mary-had-a-little-lamb") || id.includes("lightly-row") ||
        id.includes("au-clair") || id.includes("alouette") || id.includes("pop-goes") ||
        id.includes("frere-jacques") || id.includes("this-old-man") || id.includes("london-bridge") ||
        id.includes("row-row") || id.includes("lavender") || id.includes("hot-cross") ||
        id.includes("rain-rain") || id.includes("happy-birthday") || id.includes("french-folk")) {
      return "celesta";
    }

    // 4. Jazz Vibraphone
    if (id.includes("pink-panther") || id.includes("take-five") || id.includes("autumn-leaves")) {
      return "vibraphone";
    }

    // 5. Ragtime Honky-Tonk Piano
    if (id.includes("entertainer") || id.includes("can-can") || id.includes("heart-and-soul") || id.includes("maple-leaf") || id.includes("piano-man")) {
      return "honky_tonk";
    }

    // 6. Baroque Harpsichord
    if (id.includes("bach") || id.includes("minuet") || id.includes("greensleeves") || id.includes("vivaldi") || id.includes("scarlatti")) {
      return "harpsichord";
    }

    // 7. Church Pipe Organ
    if (id.includes("amazing-grace") || id.includes("joy-to-the-world") || id.includes("interstellar") || id.includes("toccata") || id.includes("hymn") || id.includes("wenceslas")) {
      return "church_organ";
    }

    // 8. Vintage Drawbar / Rock Organ
    if (id.includes("smoke-on-the-water") || id.includes("when-the-saints") || id.includes("riverside")) {
      return "rock_organ";
    }

    // 9. Electric Piano / Rhodes
    if (id.includes("lean-on-me") || id.includes("let-it-be") || id.includes("stand-by-me") || id.includes("hallelujah") || id.includes("love-me-tender") || id.includes("clocks") || id.includes("blues") || id.includes("over-the-rainbow")) {
      return "electric_piano";
    }

    // 10. Acoustic Folk Guitar
    if (id.includes("scarborough") || id.includes("bella-ciao") || id.includes("sunshine") || id.includes("macdonald") || id.includes("yankee") || id.includes("aunt-rhody") || id.includes("house-of-the-rising-sun") || id.includes("country-roads") || id.includes("my-bonnie")) {
      return "acoustic_guitar";
    }

    // 11. Orchestral Strings Synth
    if (id.includes("star-wars") || id.includes("chariots-of-fire") || id.includes("going-home") || id.includes("jaws") || id.includes("mountain-king") || id.includes("imperial-march") || id.includes("swan-lake")) {
      return "strings_synth";
    }

    // Default: Acoustic Grand Piano
    return "grand_piano";
  }

  /**
   * Retrieves the full preset profile for an instrument ID with fallback to grand_piano.
   */
  function getInstrumentParameters(instrumentId) {
    const cleanId = String(instrumentId || "grand_piano").toLowerCase();
    return INSTRUMENT_PRESETS[cleanId] || INSTRUMENT_PRESETS.grand_piano;
  }

  // ============================================================================
  // PLAYBACK TRANSPORT TIMELINE & LOOP BOUNDS ENGINE (MILESTONE 42)
  // ============================================================================

  /**
   * Builds a cumulative beat timeline and measure index maps from parsed score steps.
   */
  function buildPlaybackTimeline(steps, timeSigStr = "4/4") {
    const ts = parseTimeSignature(timeSigStr);
    const beatsPerMeasure = (ts && ts.numerator && ts.denominator)
      ? ts.numerator * (4 / ts.denominator)
      : 4;

    if (!Array.isArray(steps) || steps.length === 0) {
      return {
        stepTimings: [],
        totalBeats: 0,
        totalMeasures: 0,
        measureStartSteps: {},
        measureStartBeats: {},
        beatsPerMeasure
      };
    }

    const stepTimings = [];
    const measureStartSteps = {};
    const measureStartBeats = {};
    let totalBeats = 0;
    let totalMeasures = 0;

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i] || {};
      const stepIndex = typeof step.stepIndex === "number" ? step.stepIndex : i;
      const measure = (typeof step.measure === "number" && step.measure >= 1) ? Math.floor(step.measure) : 1;
      const beats = (typeof step.beats === "number" && step.beats > 0) ? step.beats : 1;

      if (measureStartSteps[measure] === undefined) {
        measureStartSteps[measure] = i;
        measureStartBeats[measure] = totalBeats;
      }

      stepTimings.push({
        stepIndex,
        arrayIndex: i,
        measure,
        startBeat: totalBeats,
        endBeat: totalBeats + beats,
        beats
      });

      totalBeats += beats;
      if (measure > totalMeasures) totalMeasures = measure;
    }

    return {
      stepTimings,
      totalBeats,
      totalMeasures,
      measureStartSteps,
      measureStartBeats,
      beatsPerMeasure
    };
  }

  /**
   * Resolves clamped A-B loop measure bounds and exact start/end step indices.
   */
  function resolveLoopStepBounds(steps, isLoopEnabled, startMeasure, endMeasure) {
    if (!Array.isArray(steps) || steps.length === 0) {
      return {
        active: false,
        startStepIndex: 0,
        endStepIndex: 0,
        startMeasure: 1,
        endMeasure: 1,
        totalMeasures: 0
      };
    }

    let totalMeasures = 1;
    for (let i = 0; i < steps.length; i++) {
      const m = (steps[i] && typeof steps[i].measure === "number") ? Math.floor(steps[i].measure) : 1;
      if (m > totalMeasures) totalMeasures = m;
    }

    const rawStart = parseInt(startMeasure, 10);
    const rawEnd = parseInt(endMeasure, 10);
    let clampedStart = Math.max(1, Math.min(totalMeasures, isNaN(rawStart) ? 1 : rawStart));
    let clampedEnd = Math.max(1, Math.min(totalMeasures, isNaN(rawEnd) ? totalMeasures : rawEnd));

    if (clampedStart > clampedEnd) {
      const tmp = clampedStart;
      clampedStart = clampedEnd;
      clampedEnd = tmp;
    }

    let startStepIndex = steps.findIndex(s => ((s && s.measure) || 1) >= clampedStart);
    if (startStepIndex < 0) startStepIndex = 0;

    let endStepIndex = steps.length - 1;
    for (let i = steps.length - 1; i >= 0; i--) {
      if (((steps[i] && steps[i].measure) || 1) <= clampedEnd) {
        endStepIndex = i;
        break;
      }
    }
    if (endStepIndex < startStepIndex) {
      endStepIndex = startStepIndex;
    }

    return {
      active: Boolean(isLoopEnabled && steps.length > 0),
      startStepIndex,
      endStepIndex,
      startMeasure: clampedStart,
      endMeasure: clampedEnd,
      totalMeasures
    };
  }

  /**
   * Computes a clamped BPM value from a base tempo and relative speed percentage.
   */
  function computeTempoFromSpeedPercent(baseBpm, percent, minBpm = 30, maxBpm = 220) {
    const safeBase = (typeof baseBpm === "number" && !isNaN(baseBpm) && baseBpm > 0) ? baseBpm : 96;
    const safePct = (typeof percent === "number" && !isNaN(percent) && percent > 0) ? percent : 100;
    const raw = Math.round(safeBase * (safePct / 100));
    return Math.max(minBpm, Math.min(maxBpm, raw));
  }

  /**
   * Maps a cumulative beat position back to the containing step index in a playback timeline.
   */
  function findStepAtBeat(timeline, targetBeat) {
    if (!timeline || !Array.isArray(timeline.stepTimings) || timeline.stepTimings.length === 0) {
      return 0;
    }
    const timings = timeline.stepTimings;
    const beat = Math.max(0, Number(targetBeat) || 0);
    if (beat >= timeline.totalBeats) {
      return timings.length - 1;
    }
    for (let i = 0; i < timings.length; i++) {
      if (beat < timings[i].endBeat) {
        return i;
      }
    }
    return timings.length - 1;
  }

  /**
   * Formats elapsed and total song durations in M:SS / M:SS for a given BPM.
   */
  function formatPlaybackClock(currentBeat, totalBeats, bpm) {
    const safeBpm = (typeof bpm === "number" && !isNaN(bpm) && bpm > 0) ? bpm : 96;
    const secPerBeat = 60 / safeBpm;
    const elapsedSec = Math.max(0, Math.round((Number(currentBeat) || 0) * secPerBeat));
    const totalSec = Math.max(0, Math.round((Number(totalBeats) || 0) * secPerBeat));

    const formatSec = (s) => {
      const mins = Math.floor(s / 60);
      const secs = s % 60;
      return `${mins}:${String(secs).padStart(2, "0")}`;
    };

    const elapsedText = formatSec(elapsedSec);
    const totalText = formatSec(totalSec);

    return {
      elapsedSec,
      totalSec,
      elapsedText,
      totalText,
      formatted: `${elapsedText} / ${totalText}`
    };
  }

  // ============================================================================
  // PRECISION KEY-PRESS GATING, HOLD DURATION & TEMPO FLOW TIMING (MILESTONE 43)
  // ============================================================================

  /**
   * Evaluates how accurately a held key duration matched the note's rhythmic beat value.
   */
  function evaluateNoteHoldDuration(durationMs, bpm = 100, targetBeats = 1.0) {
    const safeBpm = Math.max(30, Math.min(220, Number(bpm) || 100));
    const safeTarget = Math.max(0.125, Number(targetBeats) || 1.0);
    const heldBeats = (Math.max(0, Number(durationMs) || 0) / 1000) * (safeBpm / 60);
    const holdRatio = heldBeats / safeTarget;

    let category = "good";
    let label = "Good duration!";
    if (holdRatio < 0.45) {
      category = "staccato";
      label = "Staccato tap — hold longer for full beat value!";
    } else if (holdRatio >= 0.75 && holdRatio <= 1.35) {
      category = "flawless";
      label = "🎯 Flawless rhythmic hold!";
    } else if (holdRatio > 1.5) {
      category = "tenuto";
      label = "Held longer than value (tenuto)";
    }

    return {
      heldBeats,
      targetBeats: safeTarget,
      holdRatio,
      category,
      label
    };
  }

  /**
   * Enforces repeated-note anti-skip gating: rejects held keys without release and sub-threshold bounce.
   */
  function evaluateRepeatedNoteAttackGate({ isCurrentlyHeld, nowMs, lastReleaseMs, debounceMs = 30 } = {}) {
    if (isCurrentlyHeld) {
      return { allowed: false, reason: "already_held" };
    }
    if (typeof lastReleaseMs === "number" && lastReleaseMs > 0 && (Number(nowMs) - lastReleaseMs) < debounceMs) {
      return { allowed: false, reason: "switch_bounce" };
    }
    return { allowed: true, reason: "fresh_attack" };
  }

  /**
   * Evaluates a live hit against scheduled Tempo Flow onset timestamps with lookahead and late grace.
   */
  function evaluateTempoFlowHit({
    hitTimeMs,
    steps,
    stepOnsetTimes,
    currentStepIndex,
    playedPitch,
    stepFulfilledSets,
    bpm = 100,
    maxEarlyWindowMs = 220,
    maxLateGraceMs = 140
  } = {}) {
    const missResult = {
      matched: false,
      stepIndex: currentStepIndex,
      matchedPitch: null,
      offsetMs: null,
      absOffsetMs: null,
      grade: "WRONG",
      points: 0
    };

    if (!Array.isArray(steps) || steps.length === 0 || !Array.isArray(stepOnsetTimes)) {
      return missResult;
    }

    const fulfilledMap = stepFulfilledSets instanceof Map ? stepFulfilledSets : new Map();

    const matchesUnfulfilled = (idx) => {
      if (idx < 0 || idx >= steps.length) return null;
      const step = steps[idx];
      if (!step || !Array.isArray(step.expectedPitches) || step.expectedPitches.length === 0) return null;
      const fulfilled = fulfilledMap.get(idx);
      return step.expectedPitches.find(p => {
        if (fulfilled && fulfilled.has(p)) return false;
        return p === playedPitch || areEnharmonicEquivalent(p, playedPitch);
      }) || null;
    };

    const isStepDone = (idx) => {
      if (idx < 0 || idx >= steps.length) return true;
      const step = steps[idx];
      if (!step || !Array.isArray(step.expectedPitches) || step.expectedPitches.length === 0) return true;
      const fulfilled = fulfilledMap.get(idx);
      return Boolean(fulfilled && fulfilled.size >= step.expectedPitches.length);
    };

    let chosenIdx = -1;
    let matchedPitch = null;

    const curMatch = matchesUnfulfilled(currentStepIndex);
    const nextIdx = currentStepIndex + 1;
    const nextMatch = (nextIdx < steps.length) ? matchesUnfulfilled(nextIdx) : null;
    const curOnset = typeof stepOnsetTimes[currentStepIndex] === "number" ? stepOnsetTimes[currentStepIndex] : null;
    const nextOnset = typeof stepOnsetTimes[nextIdx] === "number" ? stepOnsetTimes[nextIdx] : null;
    const curStepDurMs = ((steps[currentStepIndex]?.beats || 1) * 60000) / Math.max(30, Number(bpm) || 100);
    const effectiveEarlyWindow = Math.min(maxEarlyWindowMs, Math.max(110, curStepDurMs * 0.45));

    const preferNextEarly = Boolean(
      nextMatch &&
      nextOnset !== null &&
      (nextOnset - hitTimeMs) >= 0 &&
      (nextOnset - hitTimeMs) <= effectiveEarlyWindow &&
      (curOnset === null || (curMatch ? ((hitTimeMs - curOnset) > (nextOnset - hitTimeMs)) : true))
    );

    if (curMatch && !preferNextEarly) {
      chosenIdx = currentStepIndex;
      matchedPitch = curMatch;
    } else if (nextMatch && nextOnset !== null && (nextOnset - hitTimeMs) >= 0 && (nextOnset - hitTimeMs) <= effectiveEarlyWindow) {
      chosenIdx = nextIdx;
      matchedPitch = nextMatch;
    } else if (curMatch) {
      chosenIdx = currentStepIndex;
      matchedPitch = curMatch;
    }

    if (chosenIdx < 0 && currentStepIndex > 0 && typeof stepOnsetTimes[currentStepIndex - 1] === "number") {
      const prevIdx = currentStepIndex - 1;
      const activeOnset = curOnset !== null ? curOnset : hitTimeMs;
      if ((hitTimeMs - activeOnset) <= maxLateGraceMs && !isStepDone(prevIdx)) {
        const prevMatch = matchesUnfulfilled(prevIdx);
        if (prevMatch) {
          chosenIdx = prevIdx;
          matchedPitch = prevMatch;
        }
      }
    }

    if (chosenIdx < 0 || !matchedPitch || typeof stepOnsetTimes[chosenIdx] !== "number") {
      return missResult;
    }

    const offsetMs = hitTimeMs - stepOnsetTimes[chosenIdx];
    const absOffsetMs = Math.abs(offsetMs);
    let grade = "LATE";
    let points = 40;
    if (absOffsetMs <= 45) {
      grade = "PERFECT";
      points = 100;
    } else if (absOffsetMs <= 95) {
      grade = "GOOD";
      points = 75;
    } else if (offsetMs < 0) {
      grade = "EARLY";
      points = 40;
    }

    return {
      matched: true,
      stepIndex: chosenIdx,
      matchedPitch,
      offsetMs,
      absOffsetMs,
      grade,
      points
    };
  }

  /**
   * Validates structural, rhythmic, pitch-range, tie, and fingering integrity for a song object.
   */
  function validateSongEncoding(song) {
    const errors = [];
    const songId = song && typeof song.id === "string" ? song.id : null;
    if (!song || typeof song !== "object") {
      return { valid: false, errors: ["Song must be a non-null object"], songId, measureCount: 0 };
    }

    const VALID_DURATIONS = new Set([0.25, 0.33, 0.34, 0.5, 0.75, 1, 1.5, 2, 3, 4]);
    const requiredFields = ["id", "title", "category", "instrument", "timeSig", "rh", "rhF", "lh", "lhF", "dyads", "dyadsF", "tip"];
    requiredFields.forEach(field => {
      if (typeof song[field] !== "string" || song[field].trim().length === 0) {
        errors.push(`Missing or empty required string field '${field}'`);
      }
    });

    if (typeof song.instrument === "string" && song.instrument.trim() && !INSTRUMENT_PRESETS[song.instrument]) {
      errors.push(`Unknown instrument preset '${song.instrument}'`);
    }

    if (typeof song.tempo !== "number" || !isFinite(song.tempo) || song.tempo < 30 || song.tempo > 240) {
      errors.push(`Tempo must be a finite number between 30 and 240 (got ${song.tempo})`);
    }

    const tsValid = typeof song.timeSig === "string" && /^\d+\/\d+$/.test(song.timeSig.trim());
    const ts = parseTimeSignature(song.timeSig);
    if (!tsValid || !ts || !ts.numerator || !ts.denominator) {
      errors.push(`Invalid time signature '${song.timeSig}'`);
    }
    const expBeats = (ts && ts.numerator && ts.denominator) ? ts.numerator * (4 / ts.denominator) : 4;

    if (typeof song.dyads === "string" && !song.dyads.includes("+")) {
      errors.push("dyads track must contain at least one harmonic multi-note chord ('+')");
    }

    const splitMeasures = (raw) => (typeof raw === "string" ? raw : "")
      .split("|")
      .map(m => m.trim().split(/\s+/).filter(Boolean));

    const trackMap = {
      rh: splitMeasures(song.rh),
      rhF: splitMeasures(song.rhF),
      lh: splitMeasures(song.lh),
      lhF: splitMeasures(song.lhF),
      dyads: splitMeasures(song.dyads),
      dyadsF: splitMeasures(song.dyadsF)
    };

    const measureCounts = Object.values(trackMap).map(arr => arr.length);
    const measureCount = trackMap.rh.length;
    if (measureCount < 2) {
      errors.push(`Song must contain at least 2 measures (found ${measureCount})`);
    }
    if (new Set(measureCounts).size !== 1) {
      errors.push(`Measure count mismatch across tracks (rh=${trackMap.rh.length}, rhF=${trackMap.rhF.length}, lh=${trackMap.lh.length}, lhF=${trackMap.lhF.length}, dyads=${trackMap.dyads.length}, dyadsF=${trackMap.dyadsF.length})`);
      return { valid: false, errors, songId, measureCount };
    }

    const beatSums = { rh: [], lh: [], dyads: [] };
    const voicePairs = [
      ["rh", "rhF"],
      ["lh", "lhF"],
      ["dyads", "dyadsF"]
    ];

    voicePairs.forEach(([noteKey, fingerKey]) => {
      const noteMeasures = trackMap[noteKey];
      const fingerMeasures = trackMap[fingerKey];
      let prevTiedPitches = null;

      for (let m = 0; m < measureCount; m++) {
        const tokens = noteMeasures[m];
        const fingers = fingerMeasures[m];

        if (tokens.length === 0) {
          errors.push(`${noteKey} M${m + 1}: empty measure`);
        }
        if (tokens.length !== fingers.length) {
          errors.push(`${noteKey}/${fingerKey} M${m + 1}: token count (${tokens.length}) does not match finger count (${fingers.length})`);
        }

        let barBeats = 0;
        for (let i = 0; i < tokens.length; i++) {
          const tok = tokens[i];
          const fin = fingers[i] || "";
          const parsed = parseToken(tok);
          barBeats += parsed.beats;

          if (!VALID_DURATIONS.has(parsed.beats)) {
            errors.push(`${noteKey} M${m + 1} token '${tok}': non-standard duration ${parsed.beats}`);
          }

          if (parsed.pitch === "-") {
            if (fin !== "-") {
              errors.push(`${fingerKey} M${m + 1} token '${tok}': rest finger must be '-' (got '${fin}')`);
            }
            if (parsed.tied) {
              errors.push(`${noteKey} M${m + 1} token '${tok}': rests cannot carry a tie ('~')`);
            }
            if (prevTiedPitches) {
              errors.push(`${noteKey} M${m + 1} token '${tok}': broken tie from [${prevTiedPitches.join("+")}] into rest`);
            }
            prevTiedPitches = null;
          } else {
            const pitches = parsed.pitch.split("+");
            const midiList = [];

            pitches.forEach(pt => {
              if (!/^[A-G][#b]?[1-7]$/.test(pt)) {
                errors.push(`${noteKey} M${m + 1} token '${tok}': invalid pitch syntax '${pt}'`);
                return;
              }
              const midi = pitchToMidi(pt);
              if (midi === null || midi < 36 || midi > 84) {
                errors.push(`${noteKey} M${m + 1} token '${tok}': pitch '${pt}' (MIDI ${midi}) outside 49-key range [36..84]`);
              } else {
                midiList.push(midi);
              }
            });

            if (midiList.length === pitches.length && pitches.length > 1) {
              const sortedMidis = [...midiList].sort((a, b) => a - b);
              for (let k = 1; k < sortedMidis.length; k++) {
                const diff = sortedMidis[k] - sortedMidis[k - 1];
                if (diff === 0) {
                  errors.push(`${noteKey} M${m + 1} token '${tok}': duplicate pitch in chord`);
                } else if (diff === 1) {
                  errors.push(`${noteKey} M${m + 1} token '${tok}': minor-2nd clash inside simultaneous chord`);
                }
              }
            }

            if (!/^[1-5](\+[1-5])*$/.test(fin) || fin.split("+").length !== pitches.length) {
              errors.push(`${fingerKey} M${m + 1} token '${tok}': invalid fingering '${fin}' for ${pitches.length} note(s)`);
            }

            if (prevTiedPitches) {
              const continuesTie = pitches.some(ep =>
                prevTiedPitches.some(pp => ep === pp || areEnharmonicEquivalent(ep, pp))
              );
              if (!continuesTie) {
                errors.push(`${noteKey} M${m + 1} token '${tok}': broken tie from [${prevTiedPitches.join("+")}] to '${parsed.pitch}'`);
              }
            }

            prevTiedPitches = parsed.tied ? pitches : null;
          }
        }

        beatSums[noteKey].push(barBeats);
        if (m > 0 && Math.abs(barBeats - expBeats) > 0.01) {
          errors.push(`${noteKey} M${m + 1}: beat sum ${barBeats} != expected ${expBeats}`);
        } else if (m === 0) {
          const isFullBar = Math.abs(barBeats - expBeats) <= 0.01;
          const isValidPickup = barBeats > 0 && barBeats <= (expBeats / 2) + 0.01;
          if (!isFullBar && !isValidPickup) {
            errors.push(`${noteKey} M1: invalid measure/pickup beat sum ${barBeats} for ${song.timeSig} (expected ${expBeats} or pickup <= ${expBeats / 2})`);
          }
        }
      }

      if (prevTiedPitches) {
        errors.push(`${noteKey}: dangling tie '~' on final note of piece`);
      }
    });

    for (let m = 0; m < measureCount; m++) {
      const rhB = beatSums.rh[m] || 0;
      const lhB = beatSums.lh[m] || 0;
      const dyB = beatSums.dyads[m] || 0;
      if (Math.abs(rhB - lhB) > 0.01 || Math.abs(rhB - dyB) > 0.01) {
        errors.push(`M${m + 1}: cross-voice beat mismatch (rh=${rhB}, lh=${lhB}, dyads=${dyB})`);
      }
    }

    if (typeof song.lyrics === "string" && song.lyrics.trim().length > 0) {
      const lyricsMeasures = splitMeasures(song.lyrics);
      if (lyricsMeasures.length !== measureCount) {
        errors.push(`lyrics: measure count (${lyricsMeasures.length}) does not match rh (${measureCount})`);
      } else {
        for (let m = 0; m < measureCount; m++) {
          if (lyricsMeasures[m].length !== trackMap.rh[m].length) {
            errors.push(`lyrics M${m + 1}: token count (${lyricsMeasures[m].length}) does not match rh (${trackMap.rh[m].length})`);
          }
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      songId,
      measureCount
    };
  }

  // ==========================================
  // PIANO ARCADE — MUSICAL NOTE PROXIMITY & TARGET ENGINE (Milestone 48)
  // ==========================================
  const ARCADE_NOTE_POOLS = {
    c_5finger: {
      id: "c_5finger",
      name: "C 5-Finger (C4 – G4)",
      pitches: ["C4", "D4", "E4", "F4", "G4"]
    },
    c_major: {
      id: "c_major",
      name: "C Major Octave (C4 – C5)",
      pitches: ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"]
    },
    two_octaves: {
      id: "two_octaves",
      name: "Grand Range (C3 – C5)",
      pitches: ["C3", "D3", "E3", "F3", "G3", "A3", "B3", "C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"]
    },
    accidentals: {
      id: "accidentals",
      name: "Chromatic & Accidentals (C4 – C5)",
      pitches: ["C4", "C#4", "D4", "Eb4", "E4", "F4", "F#4", "G4", "Ab4", "A4", "Bb4", "B4", "C5"]
    },
    keyboard_auto: {
      id: "keyboard_auto",
      name: "Auto-Fit Active Keyboard",
      pitches: []
    }
  };

  function evaluateNoteProximity(playedPitchOrMidi, targetPitchOrMidi, options = {}) {
    const playedMidi = (typeof playedPitchOrMidi === "number")
      ? Math.round(playedPitchOrMidi)
      : pitchToMidi(String(playedPitchOrMidi || ""));
    const targetMidi = (typeof targetPitchOrMidi === "number")
      ? Math.round(targetPitchOrMidi)
      : pitchToMidi(String(targetPitchOrMidi || ""));

    if (playedMidi === null || isNaN(playedMidi) || targetMidi === null || isNaN(targetMidi)) {
      return {
        playedMidi: null,
        targetMidi: null,
        playedPitch: "",
        targetPitch: "",
        semitoneDelta: 0,
        absDistance: 99,
        isOctaveMatch: false,
        quality: 0,
        accuracyPct: 0,
        grade: "MISS",
        color: "#f43f5e",
        direction: "miss",
        feedback: "Invalid note input"
      };
    }

    const playedPitch = (typeof playedPitchOrMidi === "string" && playedPitchOrMidi.trim())
      ? playedPitchOrMidi.trim()
      : midiToPitch(playedMidi);
    const targetPitch = (typeof targetPitchOrMidi === "string" && targetPitchOrMidi.trim())
      ? targetPitchOrMidi.trim()
      : midiToPitch(targetMidi);

    const semitoneDelta = playedMidi - targetMidi;
    const absDistance = Math.abs(semitoneDelta);
    const allowOctaveBonus = options.allowOctaveBonus !== false;
    const isOctaveMatch = allowOctaveBonus && absDistance > 0 && (absDistance % 12 === 0);

    let quality = 0;
    let grade = "MISS";
    let color = "#f43f5e";

    if (absDistance === 0) {
      quality = 1.0;
      grade = "PERFECT";
      color = "#10b981";
    } else if (absDistance === 1) {
      quality = 0.80;
      grade = "GREAT";
      color = "#38bdf8";
    } else if (isOctaveMatch) {
      quality = 0.72;
      grade = "OCTAVE";
      color = "#a78bfa";
    } else if (absDistance === 2) {
      quality = 0.60;
      grade = "GOOD";
      color = "#fbbf24";
    } else if (absDistance <= 4) {
      quality = 0.35;
      grade = "FAIR";
      color = "#fb923c";
    } else if (absDistance <= 6) {
      quality = 0.15;
      grade = "WEAK";
      color = "#f97316";
    } else {
      quality = 0.0;
      grade = "MISS";
      color = "#f43f5e";
    }

    const direction = semitoneDelta === 0 ? "exact" : (semitoneDelta < 0 ? "low" : "high");
    const dirHint = semitoneDelta < 0
      ? `${absDistance} st too low ↑`
      : (semitoneDelta > 0 ? `${absDistance} st too high ↓` : "bullseye");

    let feedback = "";
    if (grade === "PERFECT") {
      feedback = `🎯 PERFECT! Exact ${targetPitch}`;
    } else if (grade === "OCTAVE") {
      feedback = `🎵 OCTAVE MATCH! Right note (${targetPitch.replace(/[0-9]/g, "")}), ${semitoneDelta < 0 ? "1+ oct lower" : "1+ oct higher"}`;
    } else if (grade === "GREAT") {
      feedback = `✨ GREAT! ${dirHint} (target ${targetPitch})`;
    } else if (grade === "GOOD") {
      feedback = `👍 GOOD! ${dirHint} (target ${targetPitch})`;
    } else if (grade === "FAIR") {
      feedback = `🤏 FAIR — ${dirHint} (target ${targetPitch})`;
    } else if (grade === "WEAK") {
      feedback = `💨 WEAK — ${dirHint} (target ${targetPitch})`;
    } else {
      feedback = `❌ MISS — ${dirHint} (target ${targetPitch})`;
    }

    return {
      playedMidi,
      targetMidi,
      playedPitch,
      targetPitch,
      semitoneDelta,
      absDistance,
      isOctaveMatch,
      quality,
      accuracyPct: Math.round(quality * 100),
      grade,
      color,
      direction,
      feedback
    };
  }

  function pickArcadeTargetNote(poolId = "c_major", keyboardConfig = null, excludeMidi = null) {
    const startMidi = (keyboardConfig && typeof keyboardConfig.startMidi === "number") ? keyboardConfig.startMidi : 36;
    const keyCount = (keyboardConfig && typeof keyboardConfig.keyCount === "number") ? keyboardConfig.keyCount : 37;
    const endMidi = startMidi + keyCount - 1;

    const poolDef = ARCADE_NOTE_POOLS[poolId] || ARCADE_NOTE_POOLS.c_major;
    let candidates = [];

    if (poolId === "keyboard_auto" || !poolDef.pitches || poolDef.pitches.length === 0) {
      const low = Math.max(startMidi, 48);
      const high = Math.min(endMidi, 79);
      const minM = low <= high ? low : startMidi;
      const maxM = low <= high ? high : endMidi;
      for (let m = minM; m <= maxM; m++) {
        if (![1, 3, 6, 8, 10].includes(m % 12)) {
          candidates.push(midiToPitch(m));
        }
      }
    } else {
      candidates = poolDef.pitches.filter(p => {
        const m = pitchToMidi(p);
        return m !== null && m >= startMidi && m <= endMidi;
      });
    }

    // Fallback: if keyboard is shifted outside the preset pool, pick white keys inside active keyboard
    if (candidates.length === 0) {
      for (let m = startMidi; m <= endMidi; m++) {
        if (![1, 3, 6, 8, 10].includes(m % 12)) {
          candidates.push(midiToPitch(m));
        }
      }
    }
    if (candidates.length === 0) {
      candidates = ["C4", "D4", "E4", "F4", "G4"];
    }

    let filtered = candidates;
    if (typeof excludeMidi === "number" && candidates.length > 1) {
      const withoutPrev = candidates.filter(p => pitchToMidi(p) !== excludeMidi);
      if (withoutPrev.length > 0) filtered = withoutPrev;
    }

    const chosenPitch = filtered[Math.floor(Math.random() * filtered.length)];
    const midi = pitchToMidi(chosenPitch);
    return {
      midi,
      pitch: chosenPitch,
      noteLetter: chosenPitch.replace(/[0-9]/g, ""),
      freq: midiToFreq(midi),
      clef: midi >= 60 ? "treble" : "bass",
      diatonicStep: getDiatonicStep(chosenPitch)
    };
  }

  // ==========================================================================
  // MILESTONE 50: TUNE MATCHER & RECALL TEST ENGINE
  // ==========================================================================

  const _songMelodyCache = new WeakMap();

  const SHORT_INTERVAL_LABELS = {
    0: "Unison",
    1: "m2",
    2: "M2",
    3: "m3",
    4: "M3",
    5: "P4",
    6: "TT",
    7: "P5",
    8: "m6",
    9: "M6",
    10: "m7",
    11: "M7",
    12: "Octave"
  };

  /**
   * Formats a semitone transposition offset into a musician-friendly label.
   * @param {number} shift - Semitones relative to catalog key (played - target)
   * @returns {string}
   */
  function formatTranspositionLabel(shift) {
    const s = Math.round(Number(shift) || 0);
    if (s === 0) return "Exact Key";
    const abs = Math.abs(s);
    const dir = s > 0 ? "Up" : "Down";
    const sign = s > 0 ? "+" : "-";
    if (abs % 12 === 0) {
      const octs = abs / 12;
      return `${sign}${octs} Octave${octs > 1 ? "s" : ""} (${sign}${abs} st)`;
    }
    const mod = abs % 12;
    const octs = Math.floor(abs / 12);
    const intervalName = SHORT_INTERVAL_LABELS[mod] || `${mod} st`;
    const desc = octs > 0 ? `${dir} ${octs} Oct + ${intervalName}` : `${dir} ${intervalName}`;
    return `${sign}${abs} st (${desc})`;
  }

  /**
   * Extracts a clean monophonic melody sequence from a catalog song object.
   * - Uses `song.rh` (falling back to `song.lh`).
   * - Merges tied continuations (`~`) into the preceding attack.
   * - Folds rests (`-`) into the preceding note's inter-onset interval (`ioiBeats`).
   * - Extracts the soprano (highest MIDI) voice from polyphonic chords/dyads.
   * - Attaches measure number, beat onset, and optional aligned lyric syllable.
   *
   * @param {Object} song - Song entry from `songDatabase`
   * @returns {Array<Object>}
   */
  function extractSongMelodySequence(song) {
    if (!song || typeof song !== "object") return [];
    if (_songMelodyCache.has(song)) {
      return _songMelodyCache.get(song);
    }

    const trackStr = (typeof song.rh === "string" && song.rh.trim())
      ? song.rh
      : ((typeof song.lh === "string" && song.lh.trim()) ? song.lh : "");
    if (!trackStr) return [];

    const measureStrs = trackStr.split("|");
    const lyricMeasures = (typeof song.lyrics === "string" && song.lyrics.trim())
      ? song.lyrics.split("|").map(m => m.trim().split(/\s+/).filter(Boolean))
      : [];

    const seq = [];
    let onsetBeat = 0;
    let prevWasTied = false;

    for (let mIdx = 0; mIdx < measureStrs.length; mIdx++) {
      const rawTokens = measureStrs[mIdx].trim().split(/\s+/).filter(Boolean);
      const barLyrics = lyricMeasures[mIdx] || [];
      let beatInMeasure = 0;

      for (let tIdx = 0; tIdx < rawTokens.length; tIdx++) {
        const parsed = parseToken(rawTokens[tIdx]);
        const beats = (typeof parsed.beats === "number" && isFinite(parsed.beats) && parsed.beats > 0)
          ? parsed.beats
          : 1.0;

        if (!parsed.pitch || parsed.pitch === "-") {
          onsetBeat += beats;
          beatInMeasure += beats;
          prevWasTied = false;
          continue;
        }

        const chordParts = parsed.pitch.split("+").filter(Boolean);
        let topMidi = -Infinity;
        let topPitch = null;
        for (let c = 0; c < chordParts.length; c++) {
          const midi = pitchToMidi(chordParts[c]);
          if (typeof midi === "number" && !isNaN(midi) && midi > topMidi) {
            topMidi = midi;
            topPitch = chordParts[c];
          }
        }

        if (topPitch === null || !isFinite(topMidi)) {
          onsetBeat += beats;
          beatInMeasure += beats;
          prevWasTied = false;
          continue;
        }

        // Merge tied continuations of the same pitch into the prior attack
        if (prevWasTied && seq.length > 0 && seq[seq.length - 1].midi === topMidi) {
          seq[seq.length - 1].beats = +(seq[seq.length - 1].beats + beats).toFixed(4);
          prevWasTied = !!parsed.tied;
          onsetBeat += beats;
          beatInMeasure += beats;
          continue;
        }

        const rawLyric = barLyrics[tIdx] || "";
        const lyric = formatLyricToken(rawLyric);

        seq.push({
          index: seq.length,
          measure: mIdx + 1,
          beatInMeasure: +beatInMeasure.toFixed(4),
          onsetBeat: +onsetBeat.toFixed(4),
          beats: +beats.toFixed(4),
          ioiBeats: +beats.toFixed(4),
          midi: topMidi,
          pitch: topPitch,
          lyric
        });

        prevWasTied = !!parsed.tied;
        onsetBeat += beats;
        beatInMeasure += beats;
      }
    }

    // Compute exact inter-onset intervals (automatically includes rests and tied durations)
    for (let i = 0; i < seq.length - 1; i++) {
      const delta = seq[i + 1].onsetBeat - seq[i].onsetBeat;
      seq[i].ioiBeats = Math.max(0.05, +delta.toFixed(4));
    }

    _songMelodyCache.set(song, seq);
    return seq;
  }

  /**
   * Slices a song's melody sequence for Recall Test scopes ("opening_4", "opening_8", "full").
   * @param {Object} song
   * @param {string} [scope="opening_4"]
   * @returns {Object}
   */
  function extractSongPhrase(song, scope = "opening_4") {
    const fullSeq = extractSongMelodySequence(song);
    if (!fullSeq.length) {
      return {
        notes: [],
        scope,
        measureCount: 0,
        totalMeasures: 0,
        startPitch: null,
        startMidi: null,
        bpm: (song && song.tempo) || 100
      };
    }

    const totalMeasures = fullSeq[fullSeq.length - 1].measure;
    let maxMeasure = totalMeasures;
    if (scope === "opening_4") maxMeasure = Math.min(4, totalMeasures);
    else if (scope === "opening_8") maxMeasure = Math.min(8, totalMeasures);

    let notes = fullSeq.filter(n => n.measure <= maxMeasure);
    // Ensure a test phrase always has at least 4 notes if the song has them
    if (notes.length < 4 && fullSeq.length >= 4) {
      notes = fullSeq.slice(0, Math.min(8, fullSeq.length));
    }
    const lastMeasure = notes.length ? notes[notes.length - 1].measure : 0;

    return {
      notes,
      scope,
      measureCount: lastMeasure,
      totalMeasures,
      startPitch: notes[0] ? notes[0].pitch : null,
      startMidi: notes[0] ? notes[0].midi : null,
      bpm: (song && song.tempo) || 100
    };
  }

  function _normalizePlayedMelodyInput(playedNotes) {
    if (!Array.isArray(playedNotes)) return [];
    const normalized = [];
    for (let i = 0; i < playedNotes.length; i++) {
      const item = playedNotes[i];
      let midi = null;
      let pitch = null;
      let timeMs = null;

      if (typeof item === "number" && isFinite(item)) {
        midi = Math.round(item);
        pitch = midiToPitch(midi);
      } else if (typeof item === "string") {
        const m = pitchToMidi(item);
        if (typeof m === "number" && !isNaN(m)) {
          midi = Math.round(m);
          pitch = item;
        }
      } else if (item && typeof item === "object") {
        if (typeof item.midi === "number" && isFinite(item.midi)) {
          midi = Math.round(item.midi);
          pitch = item.pitch || midiToPitch(midi);
        } else if (typeof item.pitch === "string") {
          const m = pitchToMidi(item.pitch);
          if (typeof m === "number" && !isNaN(m)) {
            midi = Math.round(m);
            pitch = item.pitch;
          }
        }
        if (typeof item.timeMs === "number" && isFinite(item.timeMs)) {
          timeMs = item.timeMs;
        }
      }

      if (midi !== null) {
        normalized.push({
          index: normalized.length,
          midi,
          pitch,
          timeMs
        });
      }
    }
    return normalized;
  }

  function _discoverCandidateTranspositions(played, target, strictKey) {
    if (strictKey) return [0];

    const votes = new Map();
    const addVote = (shift, weight) => {
      if (shift < -24 || shift > 24) return;
      votes.set(shift, (votes.get(shift) || 0) + weight);
    };

    const M = played.length;
    const N = target.length;
    for (let i = 0; i < M; i++) {
      for (let j = 0; j < N; j++) {
        const shift = played[i].midi - target[j].midi;
        if (shift < -24 || shift > 24) continue;
        let w = 1;
        if (i + 1 < M && j + 1 < N) {
          const dP = played[i + 1].midi - played[i].midi;
          const dT = target[j + 1].midi - target[j].midi;
          const dErr = Math.abs(dP - dT);
          if (dErr === 0) w += 5;
          else if (dErr === 1) w += 2;
        }
        if (i + 2 < M && j + 1 < N && (played[i + 2].midi - played[i].midi) === (target[j + 1].midi - target[j].midi)) {
          w += 1.5;
        }
        if (i + 1 < M && j + 2 < N && (played[i + 1].midi - played[i].midi) === (target[j + 2].midi - target[j].midi)) {
          w += 1.5;
        }
        addVote(shift, w);
      }
    }

    const sorted = Array.from(votes.entries())
      .sort((a, b) => (b[1] - a[1]) || (Math.abs(a[0]) - Math.abs(b[0])))
      .slice(0, 8)
      .map(entry => entry[0]);

    const candidateSet = new Set([0, 12, -12, ...sorted]);
    return Array.from(candidateSet);
  }

  function _alignMelodyWithShift(played, target, shift, alignmentMode) {
    const M = played.length;
    const N = target.length;
    const GAP_EXTRA = -0.65;
    const GAP_MISS = -0.65;

    // Flat typed arrays for fast DP (<0.05ms per song)
    const cols = N + 1;
    const dp = new Float64Array((M + 1) * cols);
    const trace = new Uint8Array((M + 1) * cols); // 1=diag, 2=up(extra), 3=left(miss)

    for (let i = 1; i <= M; i++) {
      dp[i * cols] = i * GAP_EXTRA;
      trace[i * cols] = 2;
    }
    if (alignmentMode === "global") {
      for (let j = 1; j <= N; j++) {
        dp[j] = j * GAP_MISS;
        trace[j] = 3;
      }
    }

    for (let i = 1; i <= M; i++) {
      const shiftedMidi = played[i - 1].midi - shift;
      const rowOffset = i * cols;
      const prevRowOffset = (i - 1) * cols;

      for (let j = 1; j <= N; j++) {
        const diff = Math.abs(shiftedMidi - target[j - 1].midi);
        let sub = -0.65;
        if (diff === 0) sub = 1.00;
        else if (diff === 1) sub = 0.45;
        else if (diff === 2) sub = 0.10;

        const diag = dp[prevRowOffset + (j - 1)] + sub;
        const up = dp[prevRowOffset + j] + GAP_EXTRA;
        const left = dp[rowOffset + (j - 1)] + GAP_MISS;

        if (diag >= left && diag >= up) {
          dp[rowOffset + j] = diag;
          trace[rowOffset + j] = 1;
        } else if (left >= up) {
          dp[rowOffset + j] = left;
          trace[rowOffset + j] = 3;
        } else {
          dp[rowOffset + j] = up;
          trace[rowOffset + j] = 2;
        }
      }
    }

    // Choose optimal ending column
    let endJ = N;
    let bestDpScore = dp[M * cols + N];
    if (alignmentMode === "semi_global") {
      bestDpScore = -Infinity;
      for (let j = 1; j <= N; j++) {
        const val = dp[M * cols + j];
        if (val > bestDpScore + 1e-9) {
          bestDpScore = val;
          endJ = j;
        }
      }
      if (bestDpScore === -Infinity) {
        bestDpScore = dp[M * cols];
        endJ = 0;
      }
    }

    // Backtrack alignment path
    const alignment = [];
    let i = M;
    let j = endJ;
    while (i > 0 || (alignmentMode === "global" && j > 0)) {
      const dir = trace[i * cols + j];
      if (i > 0 && j > 0 && dir === 1) {
        const p = played[i - 1];
        const t = target[j - 1];
        const semitoneError = (p.midi - shift) - t.midi;
        const absErr = Math.abs(semitoneError);
        const type = absErr === 0 ? "exact" : (absErr <= 2 ? "close" : "wrong");
        alignment.push({
          type,
          playedIndex: p.index,
          playedMidi: p.midi,
          playedPitch: p.pitch,
          playedTimeMs: p.timeMs,
          targetIndex: t.index,
          targetMidi: t.midi,
          targetPitch: t.pitch,
          targetMeasure: t.measure,
          targetOnsetBeat: t.onsetBeat,
          targetLyric: t.lyric || "",
          semitoneError,
          rawDelta: p.midi - t.midi
        });
        i--;
        j--;
      } else if (j > 0 && (i === 0 || dir === 3)) {
        const t = target[j - 1];
        alignment.push({
          type: "missed",
          playedIndex: null,
          playedMidi: null,
          playedPitch: null,
          playedTimeMs: null,
          targetIndex: t.index,
          targetMidi: t.midi,
          targetPitch: t.pitch,
          targetMeasure: t.measure,
          targetOnsetBeat: t.onsetBeat,
          targetLyric: t.lyric || "",
          semitoneError: null,
          rawDelta: null
        });
        j--;
      } else {
        const p = played[i - 1];
        alignment.push({
          type: "extra",
          playedIndex: p.index,
          playedMidi: p.midi,
          playedPitch: p.pitch,
          playedTimeMs: p.timeMs,
          targetIndex: null,
          targetMidi: null,
          targetPitch: null,
          targetMeasure: null,
          targetOnsetBeat: null,
          targetLyric: "",
          semitoneError: null,
          rawDelta: null
        });
        i--;
      }
    }

    alignment.reverse();
    return { dpScore: bestDpScore, alignment, shift };
  }

  function _computeRhythmSimilarity(alignment) {
    const pairs = alignment.filter(a =>
      a.playedMidi !== null &&
      a.targetMidi !== null &&
      typeof a.playedTimeMs === "number" &&
      isFinite(a.playedTimeMs) &&
      typeof a.targetOnsetBeat === "number" &&
      isFinite(a.targetOnsetBeat)
    );
    if (pairs.length < 3) {
      return { available: false, rhythmScore: null, estimatedBpm: null };
    }

    const playedIois = [];
    const targetIois = [];
    const bpms = [];

    for (let k = 0; k < pairs.length - 1; k++) {
      const dtMs = pairs[k + 1].playedTimeMs - pairs[k].playedTimeMs;
      const dBeat = pairs[k + 1].targetOnsetBeat - pairs[k].targetOnsetBeat;
      if (dtMs > 30 && dtMs < 10000 && dBeat > 0.05) {
        playedIois.push(dtMs);
        targetIois.push(dBeat);
        const instBpm = (dBeat / (dtMs / 1000)) * 60;
        if (instBpm >= 25 && instBpm <= 320) bpms.push(instBpm);
      }
    }

    if (playedIois.length < 2) {
      return { available: false, rhythmScore: null, estimatedBpm: null };
    }

    const geomMean = (arr) => {
      let logSum = 0;
      for (let i = 0; i < arr.length; i++) logSum += Math.log(Math.max(1e-6, arr[i]));
      return Math.exp(logSum / arr.length);
    };

    const median = (arr) => {
      const s = [...arr].sort((a, b) => a - b);
      const mid = Math.floor(s.length / 2);
      return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
    };

    const refPlayed = geomMean(playedIois);
    const refTarget = geomMean(targetIois);
    if (refPlayed <= 0 || refTarget <= 0) {
      return { available: false, rhythmScore: null, estimatedBpm: null };
    }

    let simSum = 0;
    for (let k = 0; k < playedIois.length; k++) {
      const normP = playedIois[k] / refPlayed;
      const normT = targetIois[k] / refTarget;
      const ratio = normP / normT;
      const logErr = Math.abs(Math.log2(Math.max(0.05, ratio)));
      simSum += Math.exp(-logErr * 1.35);
    }

    const rhythmScore = Math.max(0, Math.min(100, Math.round((simSum / playedIois.length) * 100)));
    const estimatedBpm = bpms.length ? Math.round(median(bpms)) : null;

    return { available: true, rhythmScore, estimatedBpm };
  }

  function _gradeFromTuneScore(score) {
    if (score >= 95) return "S";
    if (score >= 85) return "A";
    if (score >= 72) return "B";
    if (score >= 55) return "C";
    return "D";
  }

  function _verdictFromTuneResult(overallScore, keyMatchType, transpositionLabel) {
    if (overallScore >= 95) {
      return keyMatchType === "exact_pitch"
        ? "Spot-on rendition in the exact original key!"
        : `Spot-on melody! (${transpositionLabel})`;
    }
    if (overallScore >= 85) {
      return "Very close match — just a few tiny pitch or timing nuances.";
    }
    if (overallScore >= 72) {
      return "Recognizable tune — check the amber & red notes in the diff to polish it.";
    }
    if (overallScore >= 55) {
      return "Partial match — the contour is getting there, try listening once and retesting.";
    }
    return "Distant match — keep playing a few more notes or preview the melody.";
  }

  /**
   * Compares a player's sequence of played notes against a catalog song (or pre-extracted sequence).
   * Supports key-independent transposition matching, optional tempo-independent rhythm scoring,
   * exact-key bonuses, and semi-global (Free Match) or global (Recall Test) alignment.
   *
   * @param {Array} playedNotes - Array of `{ midi, pitch, timeMs }` (or pitch strings / MIDI numbers)
   * @param {Object|Array} songOrSeq - Catalog song object or melody array from `extractSongMelodySequence`
   * @param {Object} [options={}]
   * @param {boolean} [options.strictKey=false] - Require exact key/pitch (`shift === 0`)
   * @param {boolean} [options.includeRhythm=true] - Incorporate tempo-independent IOI rhythm score
   * @param {string} [options.alignmentMode="semi_global"] - `"semi_global"` (Free Match) or `"global"` (Recall Test)
   * @returns {Object} Detailed similarity result & note-by-note alignment diff
   */
  function compareMelodyToSong(playedNotes, songOrSeq, options = {}) {
    const strictKey = Boolean(options.strictKey);
    const includeRhythm = options.includeRhythm !== false;
    const alignmentMode = options.alignmentMode === "global" ? "global" : "semi_global";

    const played = _normalizePlayedMelodyInput(playedNotes);
    const song = Array.isArray(songOrSeq) ? null : songOrSeq;
    const target = Array.isArray(songOrSeq)
      ? songOrSeq
      : extractSongMelodySequence(songOrSeq);

    if (!played.length || !target.length) {
      return {
        songId: song ? song.id : null,
        title: song ? song.title : "",
        category: song ? (song.category || "") : "",
        overallScore: 0,
        baseScore: 0,
        melodyScore: 0,
        noteScore: 0,
        intervalScore: 0,
        rhythmScore: null,
        rhythmAvailable: false,
        estimatedBpm: null,
        keyBonus: 0,
        keyMatchType: "none",
        transpositionShift: 0,
        transpositionLabel: "Exact Key",
        confidence: 0,
        grade: "D",
        verdict: "Play a few notes to start matching.",
        matchedNoteCount: 0,
        exactCount: 0,
        closeCount: 0,
        wrongCount: 0,
        missedCount: target.length,
        extraCount: played.length,
        playedCount: played.length,
        targetCount: target.length,
        matchedStartIndex: 0,
        matchedEndIndex: 0,
        matchedMeasureStart: null,
        matchedMeasureEnd: null,
        matchedMeasureRange: "",
        alignment: []
      };
    }

    const candidates = _discoverCandidateTranspositions(played, target, strictKey);
    let best = null;

    for (let c = 0; c < candidates.length; c++) {
      const shift = candidates[c];
      const aligned = _alignMelodyWithShift(played, target, shift, alignmentMode);
      // Slight tie-break bonus favoring exact key (0) and octave multiples
      const tieBonus = shift === 0 ? 0.06 : (shift % 12 === 0 ? 0.03 : 0);
      const rankMetric = aligned.dpScore + tieBonus;
      if (!best || rankMetric > best.rankMetric) {
        best = { ...aligned, rankMetric };
      }
    }

    const alignment = best.alignment;
    const shift = best.shift;

    let exactCount = 0;
    let close1Count = 0;
    let close2Count = 0;
    let wrongCount = 0;
    let missedCount = 0;
    let extraCount = 0;

    let firstTargetIdx = null;
    let lastTargetIdx = null;
    let firstMeasure = null;
    let lastMeasure = null;

    for (let k = 0; k < alignment.length; k++) {
      const step = alignment[k];
      if (step.targetIndex !== null) {
        if (firstTargetIdx === null) firstTargetIdx = step.targetIndex;
        lastTargetIdx = step.targetIndex;
      }
      if (step.targetMeasure !== null) {
        if (firstMeasure === null) firstMeasure = step.targetMeasure;
        lastMeasure = step.targetMeasure;
      }

      if (step.type === "exact") exactCount++;
      else if (step.type === "close") {
        if (Math.abs(step.semitoneError) === 1) close1Count++;
        else close2Count++;
      } else if (step.type === "wrong") wrongCount++;
      else if (step.type === "missed") missedCount++;
      else if (step.type === "extra") extraCount++;
    }

    const closeCount = close1Count + close2Count;
    const earnedPoints = exactCount * 1.0 + close1Count * 0.50 + close2Count * 0.20;
    const totalSlots = alignmentMode === "global"
      ? Math.max(target.length, alignment.length)
      : Math.max(1, alignment.length);
    const noteScore = Math.max(0, Math.min(100, Math.round((earnedPoints / totalSlots) * 100)));

    // Relative interval contour accuracy
    const paired = alignment.filter(a => a.playedMidi !== null && a.targetMidi !== null);
    let intervalScore = noteScore;
    if (paired.length >= 2) {
      let intervalPoints = 0;
      for (let k = 0; k < paired.length - 1; k++) {
        const dP = paired[k + 1].playedMidi - paired[k].playedMidi;
        const dT = paired[k + 1].targetMidi - paired[k].targetMidi;
        const err = Math.abs(dP - dT);
        if (err === 0) intervalPoints += 1.0;
        else if (err === 1) intervalPoints += 0.55;
        else if (err === 2 && Math.sign(dP) === Math.sign(dT)) intervalPoints += 0.25;
      }
      const intervalDenom = alignmentMode === "global"
        ? Math.max(1, Math.max(target.length - 1, played.length - 1))
        : Math.max(1, played.length - 1);
      intervalScore = Math.max(0, Math.min(100, Math.round((intervalPoints / intervalDenom) * 100)));
    } else if (played.length >= 2) {
      intervalScore = 0;
    }

    const melodyScore = played.length === 1
      ? noteScore
      : Math.max(0, Math.min(100, Math.round(0.75 * noteScore + 0.25 * intervalScore)));

    // Tempo-independent rhythm similarity
    const rhythmInfo = includeRhythm
      ? _computeRhythmSimilarity(alignment)
      : { available: false, rhythmScore: null, estimatedBpm: null };

    // Confidence damping for very short queries in Free Match mode
    let confidence = 1.0;
    if (alignmentMode === "semi_global") {
      if (played.length === 1) confidence = 0.35;
      else if (played.length === 2) confidence = 0.55;
      else if (played.length === 3) confidence = 0.78;
      else if (played.length === 4) confidence = 0.90;
    }

    const rawBase = (includeRhythm && rhythmInfo.available)
      ? (0.78 * melodyScore + 0.22 * rhythmInfo.rhythmScore)
      : melodyScore;
    const baseScore = Math.max(0, Math.min(100, Math.round(rawBase * confidence)));

    // Exact-key bonus (only awarded when the melody actually has meaningful alignment)
    let keyMatchType = "transposed";
    let keyBonus = 0;
    if (shift === 0) {
      keyMatchType = "exact_pitch";
      keyBonus = melodyScore >= 35 ? 5 : 0;
    } else if (shift % 12 === 0) {
      keyMatchType = "exact_key_octave";
      keyBonus = melodyScore >= 35 ? 3 : 0;
    }

    const overallScore = Math.max(0, Math.min(100, Math.round(baseScore + keyBonus)));
    const transpositionLabel = formatTranspositionLabel(shift);
    const grade = _gradeFromTuneScore(overallScore);
    const verdict = _verdictFromTuneResult(overallScore, keyMatchType, transpositionLabel);

    const matchedMeasureRange = (firstMeasure !== null && lastMeasure !== null)
      ? (firstMeasure === lastMeasure ? `Bar ${firstMeasure}` : `Bars ${firstMeasure}–${lastMeasure}`)
      : "";

    return {
      songId: song ? song.id : null,
      title: song ? song.title : "",
      category: song ? (song.category || "") : "",
      overallScore,
      baseScore,
      melodyScore,
      noteScore,
      intervalScore,
      rhythmScore: rhythmInfo.rhythmScore,
      rhythmAvailable: rhythmInfo.available,
      estimatedBpm: rhythmInfo.estimatedBpm,
      keyBonus,
      keyMatchType,
      transpositionShift: shift,
      transpositionLabel,
      confidence,
      grade,
      verdict,
      matchedNoteCount: exactCount + closeCount,
      exactCount,
      closeCount,
      wrongCount,
      missedCount,
      extraCount,
      playedCount: played.length,
      targetCount: target.length,
      matchedStartIndex: firstTargetIdx !== null ? firstTargetIdx : 0,
      matchedEndIndex: lastTargetIdx !== null ? lastTargetIdx : 0,
      matchedMeasureStart: firstMeasure,
      matchedMeasureEnd: lastMeasure,
      matchedMeasureRange,
      alignment
    };
  }

  /**
   * Ranks catalog songs by similarity to a played melody sequence.
   *
   * @param {Array} playedNotes - Player's played notes
   * @param {Array<Object>} songs - Catalog songs (e.g. `window.songDatabase`)
   * @param {Object} [options={}]
   * @param {number} [options.limit=8] - Maximum ranked results to return
   * @param {boolean} [options.strictKey=false]
   * @param {boolean} [options.includeRhythm=true]
   * @returns {Array<Object>}
   */
  function rankMatchingSongs(playedNotes, songs, options = {}) {
    if (!Array.isArray(songs) || !songs.length) return [];
    const normalizedPlayed = _normalizePlayedMelodyInput(playedNotes);
    if (!normalizedPlayed.length) return [];

    const limit = typeof options.limit === "number" && options.limit > 0 ? options.limit : 8;
    const compareOpts = {
      strictKey: Boolean(options.strictKey),
      includeRhythm: options.includeRhythm !== false,
      alignmentMode: "semi_global"
    };

    const results = [];
    for (let s = 0; s < songs.length; s++) {
      const song = songs[s];
      if (!song || (!song.rh && !song.lh)) continue;
      const res = compareMelodyToSong(normalizedPlayed, song, compareOpts);
      results.push(res);
    }

    results.sort((a, b) => {
      if (b.overallScore !== a.overallScore) return b.overallScore - a.overallScore;
      if (b.melodyScore !== a.melodyScore) return b.melodyScore - a.melodyScore;
      if (b.exactCount !== a.exactCount) return b.exactCount - a.exactCount;
      if (b.keyBonus !== a.keyBonus) return b.keyBonus - a.keyBonus;
      if (Math.abs(a.transpositionShift) !== Math.abs(b.transpositionShift)) {
        return Math.abs(a.transpositionShift) - Math.abs(b.transpositionShift);
      }
      return (a.matchedStartIndex || 0) - (b.matchedStartIndex || 0);
    });

    return results.slice(0, limit);
  }

  // ==========================================
  // CUSTOM SONGS & ABC 2.1 NOTATION ENGINE (Milestone 57)
  // ==========================================

  const ABC_MAJOR_FIFTHS = {
    "C": 0, "G": 1, "D": 2, "A": 3, "E": 4, "B": 5, "F#": 6, "C#": 7,
    "F": -1, "Bb": -2, "Eb": -3, "Ab": -4, "Db": -5, "Gb": -6, "Cb": -7
  };
  const ABC_SHARP_ORDER = ["F", "C", "G", "D", "A", "E", "B"];
  const ABC_FLAT_ORDER = ["B", "E", "A", "D", "G", "C", "F"];
  const ABC_VALID_DURATIONS = [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.34, 0.33, 0.25];

  const ABC_SAMPLE_PRESETS = [
    {
      id: "abc-sample-twinkle",
      label: "Twinkle Twinkle (Simple 4/4 + Chords & Lyrics)",
      abc: [
        "X:1",
        "T:Twinkle Twinkle Little Star",
        "M:4/4",
        "L:1/4",
        "Q:1/4=108",
        "K:C",
        "\"C\"C C G G | \"F\"A A \"C\"G2 |",
        "w:Twin-kle twin-kle lit-tle star,",
        "\"F\"F F \"C\"E E | \"G7\"D D \"C\"C2 |]",
        "w:how I won-der what you are."
      ].join("\n")
    },
    {
      id: "abc-sample-minor-groove",
      label: "A Minor Syncopated Hook (16th Notes + Slash Chords)",
      abc: [
        "X:1",
        "T:Midnight Minor Groove",
        "M:4/4",
        "L:1/16",
        "Q:1/4=94",
        "K:Am",
        "\"Am7\"A A z A A z A G E2 G2 A4 |",
        "w:Step-ping through the mid-night groove,",
        "\"Dm7/A\"c c c2 A2 G2 \"Am7\"E2 G2 A4 |",
        "w:Ev-ery chord be-gins to move.",
        "\"Am7\"A2 A2 c2 A2 G2 E2 A4 |",
        "w:Keep the rhythm sharp and clean,",
        "\"Dm7/A\"c c c A G3 E \"Am7\"G2 A2 A4 |]",
        "w:Play the bright-est hook you've ev-er seen."
      ].join("\n")
    },
    {
      id: "abc-sample-waltz",
      label: "Celtic Waltz in G Major (3/4 + F# Key Sig)",
      abc: [
        "X:1",
        "T:Evening Waltz in G",
        "M:3/4",
        "L:1/4",
        "Q:1/4=112",
        "K:G",
        "\"G\"G B d | \"C\"e2 d | \"D7\"c A F | \"G\"G3 |",
        "\"Em\"B2 G | \"Am\"c2 A | \"D7\"F A c | \"G\"B3 |]"
      ].join("\n")
    }
  ];

  function _resolveAbcKeySignature(keyFieldRaw) {
    const raw = String(keyFieldRaw || "C").trim();
    if (!raw || /^none$/i.test(raw)) {
      return { label: "C", root: "C", mode: "major", accidentals: {}, clef: "treble", octaveShift: 0, preferFlats: false };
    }
    let clef = "treble";
    let octaveShift = 0;
    const clefMatch = raw.match(/\bclef\s*=\s*([a-zA-Z0-9+-]+)/i);
    if (clefMatch) {
      const cv = clefMatch[1].toLowerCase();
      if (cv.startsWith("bass")) clef = "bass";
      if (cv.includes("-8")) octaveShift -= 1;
      else if (cv.includes("+8")) octaveShift += 1;
    }
    const octMatch = raw.match(/\boctave\s*=\s*(-?\d+)/i);
    if (octMatch) {
      octaveShift += parseInt(octMatch[1], 10) || 0;
    }

    const head = raw.split(/\s+/)[0];
    const m = head.match(/^([A-Ga-g])([#b]?)(.*)$/);
    if (!m) {
      return { label: "C", root: "C", mode: "major", accidentals: {}, clef, octaveShift, preferFlats: false };
    }
    const rootLetter = m[1].toUpperCase();
    const rootAcc = m[2] || "";
    const root = rootLetter + rootAcc;
    const modeRaw = (m[3] || "").toLowerCase();

    let mode = "major";
    let modeOffset = 0;
    if (modeRaw === "m" || modeRaw.startsWith("min") || modeRaw.startsWith("aeo")) {
      mode = "minor";
      modeOffset = -3;
    } else if (modeRaw.startsWith("dor")) {
      mode = "dorian";
      modeOffset = -2;
    } else if (modeRaw.startsWith("phr")) {
      mode = "phrygian";
      modeOffset = -4;
    } else if (modeRaw.startsWith("lyd")) {
      mode = "lydian";
      modeOffset = 1;
    } else if (modeRaw.startsWith("mix")) {
      mode = "mixolydian";
      modeOffset = -1;
    } else if (modeRaw.startsWith("loc")) {
      mode = "locrian";
      modeOffset = -5;
    }

    const baseFifths = ABC_MAJOR_FIFTHS[root] !== undefined ? ABC_MAJOR_FIFTHS[root] : 0;
    let fifths = baseFifths + modeOffset;
    if (fifths > 7) fifths -= 12;
    if (fifths < -7) fifths += 12;

    const accidentals = {};
    if (fifths > 0) {
      for (let i = 0; i < Math.min(7, fifths); i++) {
        accidentals[ABC_SHARP_ORDER[i]] = 1;
      }
    } else if (fifths < 0) {
      for (let i = 0; i < Math.min(7, -fifths); i++) {
        accidentals[ABC_FLAT_ORDER[i]] = -1;
      }
    }

    const label = mode === "minor" ? `${root}m` : (mode === "major" ? root : `${root} ${mode}`);
    return { label, root, mode, accidentals, clef, octaveShift, preferFlats: fifths < 0 };
  }

  function _normalizePlayableMidi(midi, minMidi = 36, maxMidi = 84) {
    let val = midi;
    while (val < minMidi) val += 12;
    while (val > maxMidi) val -= 12;
    return val;
  }

  function _spellCleanPitch(midi, preferFlats = false) {
    const safeMidi = _normalizePlayableMidi(midi, 36, 84);
    return midiToPitch(safeMidi, preferFlats);
  }

  /**
   * Parses a standard chord symbol (e.g. "Am7", "Dm7/A", "Cmaj7", "F#m", "Bb/D")
   * into playable bass-clef piano pitches avoiding minor-2nd clashes.
   */
  function parseChordSymbolToPitches(symbolRaw, options = {}) {
    if (typeof symbolRaw !== "string") return null;
    const cleaned = symbolRaw.trim().replace(/^[|\s]+|[|\s]+$/g, "");
    if (!cleaned || /^N\.?C\.?$/i.test(cleaned)) return null;

    // Ignore non-chord ABC annotations (^above, _below, <left, >right, @x,y)
    if (/^[\^_<>@]/.test(cleaned)) return null;

    const slashParts = cleaned.split("/");
    const mainPart = slashParts[0].trim();
    const bassPart = slashParts.length > 1 ? slashParts[1].trim() : null;

    const rootMatch = mainPart.match(/^([A-G])([#b♯♭]?)(.*)$/);
    if (!rootMatch) return null;

    const rootLetter = rootMatch[1];
    const rootAcc = rootMatch[2].replace("♯", "#").replace("♭", "b");
    const rootName = rootLetter + rootAcc;
    const rootSemi = NOTE_OFFSETS[rootName];
    if (rootSemi === undefined) return null;

    const qual = (rootMatch[3] || "").trim();
    const isMaj7 = /^(maj|Δ)/i.test(qual) || /^M(7|9|11|13)/.test(qual) || /maj7/i.test(qual);
    const isMin = !isMaj7 && (/^(m(?!aj)|min|-)/.test(qual) || /^min/i.test(qual));
    const preferFlats = rootAcc === "b"
      || ["F", "Bb", "Eb", "Ab", "Db", "Gb"].includes(rootName)
      || (isMin && ["C", "D", "G"].includes(rootName));

    let intervals = [0, 4, 7]; // Major triad default
    const isDim = /^(dim|o|°)/i.test(qual);
    const isAug = /^(aug|\+)/i.test(qual);
    const isSus2 = /sus2/i.test(qual);
    const isSus4 = /sus4|sus(?!2)/i.test(qual);
    const isPower5 = qual === "5";
    const has7 = /7|9|11|13/.test(qual) && !/add9/i.test(qual);
    const has6 = /(?:^|m|min)6(?!\/)/.test(qual);
    const hasFlat5 = /b5|-5/.test(qual);

    if (isPower5) {
      intervals = [0, 7];
    } else if (isDim) {
      intervals = /7/.test(qual) ? [0, 3, 6, 9] : [0, 3, 6];
    } else if (isAug) {
      intervals = has7 ? [0, 4, 8, 10] : [0, 4, 8];
    } else if (isSus2) {
      intervals = has7 ? [0, 2, 7, 10] : [0, 2, 7];
    } else if (isSus4) {
      intervals = has7 ? [0, 5, 7, 10] : [0, 5, 7];
    } else if (isMin) {
      const fifth = hasFlat5 ? 6 : 7;
      if (isMaj7 || /maj7/i.test(qual)) intervals = [0, 3, fifth, 11];
      else if (has7) intervals = [0, 3, fifth, 10];
      else if (has6) intervals = [0, 3, fifth, 9];
      else intervals = [0, 3, fifth];
    } else {
      const fifth = hasFlat5 ? 6 : 7;
      if (isMaj7) intervals = [0, 4, fifth, 11];
      else if (has7) intervals = [0, 4, fifth, 10];
      else if (has6) intervals = [0, 4, fifth, 9];
      else intervals = [0, 4, fifth];
    }

    let bassName = rootName;
    let bassSemi = rootSemi;
    if (bassPart) {
      const bm = bassPart.match(/^([A-G])([#b♯♭]?)$/);
      if (bm) {
        const bn = bm[1] + bm[2].replace("♯", "#").replace("♭", "b");
        if (NOTE_OFFSETS[bn] !== undefined) {
          bassName = bn;
          bassSemi = NOTE_OFFSETS[bn];
        }
      }
    }

    const bassMode = options.bassStyle || "chords";
    // Target bass root in comfortable bass clef register: E2 (40) to E3 (52)
    let bassMidi = 36 + bassSemi;
    if (bassMidi < 40) bassMidi += 12;
    if (bassMidi > 52) bassMidi -= 12;

    if (bassMode === "roots") {
      return {
        symbol: cleaned,
        root: rootName,
        bass: bassName,
        intervals,
        preferFlats,
        bassPitch: _spellCleanPitch(bassMidi, preferFlats),
        pitches: [_spellCleanPitch(bassMidi, preferFlats)]
      };
    }

    // Build compact, playable 3-4 note left-hand voicing anchored on bassMidi (span <= 12 st, no minor-2nd clash)
    const voicedMidis = [bassMidi];
    const targetSemis = [];
    intervals.forEach(iv => {
      const pc = (rootSemi + iv) % 12;
      if (!targetSemis.includes(pc)) targetSemis.push(pc);
    });

    const candidateMidis = [];
    targetSemis.forEach(pc => {
      let m = bassMidi + ((pc - (bassMidi % 12) + 12) % 12);
      if (m === bassMidi) return;
      if (m > bassMidi + 12) m -= 12;
      if (m > bassMidi && m <= 60) {
        candidateMidis.push(m);
      }
    });
    candidateMidis.sort((a, b) => a - b);

    for (const cm of candidateMidis) {
      if (voicedMidis.length >= 4) break;
      const clashes = voicedMidis.some(vm => Math.abs(vm - cm) <= 1);
      if (!clashes && (cm - bassMidi) <= 12) {
        voicedMidis.push(cm);
      }
    }
    voicedMidis.sort((a, b) => a - b);

    return {
      symbol: cleaned,
      root: rootName,
      bass: bassName,
      intervals,
      preferFlats,
      bassPitch: _spellCleanPitch(bassMidi, preferFlats),
      pitches: voicedMidis.map(m => _spellCleanPitch(m, preferFlats))
    };
  }

  /**
   * Generates ergonomic valid fingerings ("1"-"5", "1+3", "-") for any pipe-delimited track string.
   */
  function generateAutoFingerings(trackStr, hand = "rh") {
    if (typeof trackStr !== "string" || !trackStr.trim()) return "";
    const isLH = hand === "lh";
    const measures = trackStr.split("|");

    return measures.map(mStr => {
      const tokens = mStr.trim().split(/\s+/).filter(Boolean);
      const midisInBar = [];
      tokens.forEach(tok => {
        const p = parseToken(tok);
        if (p.pitch && p.pitch !== "-") {
          p.pitch.split("+").forEach(pt => {
            const mn = pitchToMidi(pt);
            if (mn !== null) midisInBar.push(mn);
          });
        }
      });
      const minBarMidi = midisInBar.length ? Math.min(...midisInBar) : (isLH ? 48 : 60);
      const maxBarMidi = midisInBar.length ? Math.max(...midisInBar) : (isLH ? 60 : 72);
      const span = Math.max(1, maxBarMidi - minBarMidi);

      return tokens.map(tok => {
        const p = parseToken(tok);
        if (!p.pitch || p.pitch === "-") return "-";
        const parts = p.pitch.split("+");
        if (parts.length === 1) {
          const mn = pitchToMidi(parts[0]);
          if (mn === null) return isLH ? "5" : "1";
          const ratio = (mn - minBarMidi) / span;
          if (isLH) {
            return String(Math.max(1, Math.min(5, 5 - Math.round(ratio * 4))));
          }
          return String(Math.max(1, Math.min(5, 1 + Math.round(ratio * 4))));
        }
        const n = parts.length;
        if (isLH) {
          if (n === 2) return "5+1";
          if (n === 3) return "5+3+1";
          if (n === 4) return "5+4+2+1";
          return parts.map((_, idx) => String(Math.max(1, 5 - idx))).join("+");
        } else {
          if (n === 2) return "1+3";
          if (n === 3) return "1+3+5";
          if (n === 4) return "1+2+3+5";
          return parts.map((_, idx) => String(Math.min(5, idx + 1))).join("+");
        }
      }).join(" ");
    }).join(" | ");
  }

  function _decomposeDurationToValid(rawBeats) {
    if (!isFinite(rawBeats) || rawBeats <= 0) return [0.25];
    let bestSnap = null;
    let bestDiff = 0.015;
    for (const v of ABC_VALID_DURATIONS) {
      const diff = Math.abs(rawBeats - v);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestSnap = v;
      }
    }
    if (bestSnap !== null) return [bestSnap];
    if (rawBeats < 0.25) return [0.25];
    const parts = [];
    let rem = Math.round(rawBeats * 100) / 100;
    const greedy = [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25];
    let guard = 0;
    while (rem > 0.01 && guard++ < 16) {
      let picked = null;
      for (const d of greedy) {
        if (d <= rem + 0.01) {
          picked = d;
          break;
        }
      }
      if (!picked) {
        if (rem >= 0.12) picked = 0.25;
        else break;
      }
      parts.push(picked);
      rem = Math.round((rem - picked) * 100) / 100;
    }
    return parts.length > 0 ? parts : [0.25];
  }

  function _formatBeatDuration(b) {
    const rounded = Math.round(b * 100) / 100;
    return Number.isInteger(rounded) ? String(rounded) : String(rounded);
  }

  function _isLikelyWrappedLyricContinuation(line) {
    const trimmed = line.trim();
    if (!trimmed) return false;
    if (/^[A-Za-z]:/.test(trimmed) || trimmed.startsWith("%")) return false;
    if (/[|"\[\]{}]/.test(trimmed)) return false;
    if (/[h-wy]/.test(trimmed)) return true;
    if (/['!?.,;]/.test(trimmed) && /[a-z]{2,}/.test(trimmed)) return true;
    return false;
  }

  function _tokenizeAbcLyricLine(rawLyricStr) {
    const clean = String(rawLyricStr || "").replace(/\\-/g, "\uE000");
    const barSegments = clean.split("|");
    return barSegments.map(seg => {
      const syllables = [];
      const words = seg.trim().split(/\s+/).filter(Boolean);
      words.forEach(word => {
        if (word === "*" || word === "_") {
          syllables.push("_");
          return;
        }
        let trailingHolds = 0;
        let core = word;
        while (core.length > 1 && core.endsWith("_")) {
          trailingHolds++;
          core = core.slice(0, -1);
        }
        const rawParts = core.split("-");
        rawParts.forEach((part, idx) => {
          const restored = part.replace(/\uE000/g, "-").replace(/~/g, "_");
          if (restored === "") {
            if (idx > 0) syllables.push("_");
          } else {
            const isHyphenated = idx < rawParts.length - 1;
            syllables.push(isHyphenated ? `${restored}-` : restored);
          }
        });
        for (let h = 0; h < trailingHolds; h++) {
          syllables.push("_");
        }
      });
      return syllables;
    });
  }

  function _parseAbcDurationMultiplier(str, startIdx) {
    let i = startIdx;
    let numStr = "";
    while (i < str.length && str[i] >= "0" && str[i] <= "9") {
      numStr += str[i++];
    }
    let slashes = 0;
    while (i < str.length && str[i] === "/") {
      slashes++;
      i++;
    }
    let denStr = "";
    if (slashes > 0) {
      while (i < str.length && str[i] >= "0" && str[i] <= "9") {
        denStr += str[i++];
      }
    }
    let mult = 1;
    if (numStr) mult *= parseInt(numStr, 10);
    if (slashes > 0) {
      if (denStr) {
        const d = parseInt(denStr, 10);
        if (d > 0) mult /= d;
      } else {
        mult /= Math.pow(2, slashes);
      }
    }
    return { mult, nextIdx: i };
  }

  function _parseAbcSingleNote(str, startIdx, keySig, barAccidentals) {
    let i = startIdx;
    let explicitAcc = null;
    if (str[i] === "^") {
      if (str[i + 1] === "^") { explicitAcc = 2; i += 2; }
      else { explicitAcc = 1; i += 1; }
    } else if (str[i] === "_") {
      if (str[i + 1] === "_") { explicitAcc = -2; i += 2; }
      else { explicitAcc = -1; i += 1; }
    } else if (str[i] === "=") {
      explicitAcc = 0;
      i += 1;
    }

    const ch = str[i];
    if (!ch || !/[A-Ga-g]/.test(ch)) return null;
    i++;

    const isLower = ch >= "a" && ch <= "g";
    const letter = ch.toUpperCase();
    let octave = isLower ? 5 : 4;
    while (i < str.length && (str[i] === "'" || str[i] === ",")) {
      if (str[i] === "'") octave++;
      else octave--;
      i++;
    }
    octave += (keySig.octaveShift || 0);

    const pitchKey = `${letter}${octave}`;
    let accOffset;
    if (explicitAcc !== null) {
      accOffset = explicitAcc;
      barAccidentals[pitchKey] = explicitAcc;
    } else if (barAccidentals[pitchKey] !== undefined) {
      accOffset = barAccidentals[pitchKey];
    } else {
      accOffset = keySig.accidentals[letter] || 0;
    }

    const baseSemi = NOTE_OFFSETS[letter];
    const midi = (octave + 1) * 12 + baseSemi + accOffset;
    const preferFlats = explicitAcc !== null ? (explicitAcc < 0) : Boolean(keySig.preferFlats || accOffset < 0);
    const pitch = _spellCleanPitch(midi, preferFlats);

    return { pitch, midi: _normalizePlayableMidi(midi, 36, 84), nextIdx: i };
  }

  function _parseAbcMusicLine(lineStr, state) {
    const measures = [];
    let currentEvents = [];
    let barAccidentals = {};
    let pendingChord = null;
    let tupletRemaining = 0;
    let tupletFactor = 1;
    let tupletIndex = 0;
    let tupletTotal = 0;
    let pendingBroken = null;

    const flushMeasure = () => {
      if (currentEvents.length > 0) {
        measures.push(currentEvents);
        currentEvents = [];
      }
      barAccidentals = {};
    };

    const applyTupletDuration = (rawBeats) => {
      if (tupletRemaining <= 0) return rawBeats;
      let b = rawBeats * tupletFactor;
      if (tupletTotal === 3 && Math.abs(rawBeats - 0.5) < 0.01) {
        // Exact 0.33 + 0.33 + 0.34 = 1.00 beat for 8th-note triplets
        b = (tupletIndex === 2) ? 0.34 : 0.33;
      }
      tupletIndex++;
      tupletRemaining--;
      return b;
    };

    const str = lineStr;
    let i = 0;
    while (i < str.length) {
      const ch = str[i];

      if (/\s/.test(ch) || ch === "\\") { i++; continue; }
      if (ch === "%") break;

      if (ch === "!" || ch === "+") {
        const end = str.indexOf(ch, i + 1);
        i = end > i ? end + 1 : i + 1;
        continue;
      }

      if (ch === "{") {
        const end = str.indexOf("}", i + 1);
        i = end > i ? end + 1 : i + 1;
        continue;
      }

      if (ch === "\"") {
        const end = str.indexOf("\"", i + 1);
        if (end > i) {
          const text = str.slice(i + 1, end).trim();
          const parsedChord = parseChordSymbolToPitches(text);
          if (parsedChord) pendingChord = text;
          i = end + 1;
        } else {
          i++;
        }
        continue;
      }

      if (ch === "[" && i + 2 < str.length && /[A-Za-z]/.test(str[i + 1]) && str[i + 2] === ":") {
        const end = str.indexOf("]", i + 1);
        if (end > i) {
          state.applyInlineField(str[i + 1], str.slice(i + 3, end).trim());
          i = end + 1;
          continue;
        }
      }

      if (ch === "|" || (ch === ":" && (str[i + 1] === "|" || str[i + 1] === ":")) || (ch === "[" && str[i + 1] === "|")) {
        flushMeasure();
        while (i < str.length && /[|:\[\]12]/.test(str[i])) {
          if (str[i] === "[" && str[i + 1] !== "|" && !/[12]/.test(str[i + 1] || "")) break;
          if (str[i] === "]") { i++; break; }
          i++;
        }
        continue;
      }

      if (ch === "(") {
        if (i + 1 < str.length && str[i + 1] >= "2" && str[i + 1] <= "9") {
          const p = parseInt(str[i + 1], 10);
          const q = (p === 2 || p === 4 || p === 8) ? 3 : 2;
          tupletRemaining = p;
          tupletTotal = p;
          tupletIndex = 0;
          tupletFactor = q / p;
          i += 2;
          if (str[i] === ":") {
            i++;
            while (i < str.length && /[\d:]/.test(str[i])) i++;
          }
          continue;
        }
        i++;
        continue;
      }
      if (ch === ")") { i++; continue; }

      if (ch === ">" || ch === "<") {
        let count = 0;
        while (i < str.length && str[i] === ch) { count++; i++; }
        pendingBroken = { dir: ch, count };
        continue;
      }

      if (".~HLMOPSTuv".includes(ch)) { i++; continue; }

      if (ch === "z" || ch === "x" || ch === "Z") {
        i++;
        const { mult, nextIdx } = _parseAbcDurationMultiplier(str, i);
        i = nextIdx;
        if (ch === "Z") {
          const barCount = Math.max(1, Math.round(mult));
          for (let b = 0; b < barCount; b++) {
            currentEvents.push({
              isRest: true,
              pitches: ["-"],
              beats: state.expMeasureBeats,
              tied: false,
              chordSymbol: b === 0 ? pendingChord : null
            });
            pendingChord = null;
            flushMeasure();
          }
          continue;
        }
        const beats = applyTupletDuration(state.unitBeats * mult);
        const ev = { isRest: true, pitches: ["-"], beats, tied: false, chordSymbol: pendingChord };
        pendingChord = null;
        if (pendingBroken && currentEvents.length > 0) {
          const prev = currentEvents[currentEvents.length - 1];
          const factor = pendingBroken.count === 1 ? 0.5 : 0.75;
          if (pendingBroken.dir === ">") {
            prev.beats *= (1 + factor);
            ev.beats *= (1 - factor);
          } else {
            prev.beats *= (1 - factor);
            ev.beats *= (1 + factor);
          }
          pendingBroken = null;
        }
        currentEvents.push(ev);
        continue;
      }

      if (ch === "[") {
        i++;
        const chordPitches = [];
        const chordMidis = [];
        while (i < str.length && str[i] !== "]") {
          if (/\s/.test(str[i])) { i++; continue; }
          const nRes = _parseAbcSingleNote(str, i, state.keySig, barAccidentals);
          if (nRes) {
            if (!chordMidis.some(m => Math.abs(m - nRes.midi) <= 1)) {
              chordPitches.push(nRes.pitch);
              chordMidis.push(nRes.midi);
            }
            i = nRes.nextIdx;
            const inner = _parseAbcDurationMultiplier(str, i);
            i = inner.nextIdx;
          } else {
            i++;
          }
        }
        if (str[i] === "]") i++;
        const { mult, nextIdx } = _parseAbcDurationMultiplier(str, i);
        i = nextIdx;
        let tied = false;
        if (str[i] === "-") { tied = true; i++; }
        if (chordPitches.length > 0) {
          const zipped = chordPitches.map((p, idx) => ({ p, m: chordMidis[idx] })).sort((a, b) => a.m - b.m);
          const beats = applyTupletDuration(state.unitBeats * mult);
          const ev = {
            isRest: false,
            pitches: zipped.map(z => z.p),
            beats,
            tied,
            chordSymbol: pendingChord
          };
          pendingChord = null;
          if (pendingBroken && currentEvents.length > 0) {
            const prev = currentEvents[currentEvents.length - 1];
            const factor = pendingBroken.count === 1 ? 0.5 : 0.75;
            if (pendingBroken.dir === ">") {
              prev.beats *= (1 + factor);
              ev.beats *= (1 - factor);
            } else {
              prev.beats *= (1 - factor);
              ev.beats *= (1 + factor);
            }
            pendingBroken = null;
          }
          currentEvents.push(ev);
        }
        continue;
      }

      if (/[\^_=A-Ga-g]/.test(ch)) {
        const nRes = _parseAbcSingleNote(str, i, state.keySig, barAccidentals);
        if (nRes) {
          i = nRes.nextIdx;
          const { mult, nextIdx } = _parseAbcDurationMultiplier(str, i);
          i = nextIdx;
          let tied = false;
          if (str[i] === "-") { tied = true; i++; }
          const beats = applyTupletDuration(state.unitBeats * mult);
          const ev = {
            isRest: false,
            pitches: [nRes.pitch],
            beats,
            tied,
            chordSymbol: pendingChord
          };
          pendingChord = null;
          if (pendingBroken && currentEvents.length > 0) {
            const prev = currentEvents[currentEvents.length - 1];
            const factor = pendingBroken.count === 1 ? 0.5 : 0.75;
            if (pendingBroken.dir === ">") {
              prev.beats *= (1 + factor);
              ev.beats *= (1 - factor);
            } else {
              prev.beats *= (1 - factor);
              ev.beats *= (1 + factor);
            }
            pendingBroken = null;
          }
          currentEvents.push(ev);
          continue;
        }
      }

      i++;
    }

    if (currentEvents.length > 0) {
      measures.push(currentEvents);
    }
    return measures;
  }

  function _pickHarmonicDyadForNote(melodyPitch, chordInfo, accidentalMap) {
    if (!melodyPitch || melodyPitch === "-") return "-";
    if (melodyPitch.includes("+")) return melodyPitch;
    const melMidi = pitchToMidi(melodyPitch);
    if (melMidi === null) return melodyPitch;

    if (chordInfo && Array.isArray(chordInfo.intervals)) {
      const rootSemi = NOTE_OFFSETS[chordInfo.root] ?? 0;
      const chordPcs = chordInfo.intervals.map(iv => (rootSemi + iv) % 12);
      const preferredDistances = [4, 3, 5, 7, 8, 9];
      for (const dist of preferredDistances) {
        const candMidi = melMidi - dist;
        if (candMidi >= 36 && candMidi <= 84 && chordPcs.includes(candMidi % 12)) {
          const partner = _spellCleanPitch(candMidi, chordInfo.preferFlats);
          return `${partner}+${melodyPitch}`;
        }
      }
    }
    const step = getDiatonicStep(melodyPitch);
    if (step !== null) {
      const partner = diatonicStepToPitch(step - 2, accidentalMap || {});
      const pMidi = pitchToMidi(partner);
      if (pMidi !== null && pMidi >= 36 && pMidi <= 84 && Math.abs(melMidi - pMidi) >= 2) {
        return `${partner}+${melodyPitch}`;
      }
    }
    const fallbackMidi = Math.max(36, melMidi - 4);
    if (Math.abs(melMidi - fallbackMidi) >= 2) {
      return `${_spellCleanPitch(fallbackMidi, false)}+${melodyPitch}`;
    }
    return melodyPitch;
  }

  function _slugifyCustomId(title) {
    const slug = String(title || "custom-song")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 42);
    return `custom-${slug || "song"}`;
  }

  /**
   * Parses ABC 2.1 notation (compatible with abcjs-editor) into a full Piano Practice Lab song object.
   */
  function parseAbcNotation(abcText, options = {}) {
    const warnings = [];
    const errors = [];

    if (typeof abcText !== "string" || !abcText.trim()) {
      return { valid: false, errors: ["ABC notation input is empty."], warnings, song: null, meta: null };
    }

    const rawLines = abcText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");

    let title = "";
    let composer = "";
    let noteTip = "";
    let timeSig = "4/4";
    let expMeasureBeats = 4;
    let explicitL = null;
    let unitBeats = 0.5;
    let tempo = 100;
    let keySig = _resolveAbcKeySignature("C");
    let activeVoice = "1";

    const voiceMeasures = {};
    const voiceLineMeasureSpans = {};
    let lastMusicVoice = "1";

    const applyMeter = (mVal) => {
      const clean = mVal.trim();
      if (clean === "C") { timeSig = "4/4"; expMeasureBeats = 4; }
      else if (clean === "C|") { timeSig = "2/2"; expMeasureBeats = 4; }
      else if (/^\d+\/\d+$/.test(clean)) {
        timeSig = clean;
        const ts = parseTimeSignature(clean);
        expMeasureBeats = (ts && ts.numerator && ts.denominator) ? ts.numerator * (4 / ts.denominator) : 4;
      }
      if (!explicitL) {
        const [n, d] = timeSig.split("/").map(Number);
        const ratio = (n && d) ? (n / d) : 1;
        unitBeats = ratio < 0.75 ? 0.25 : 0.5;
      }
    };

    const applyUnitLength = (lVal) => {
      const m = lVal.trim().match(/^(\d+)\s*\/\s*(\d+)$/);
      if (m) {
        const num = parseInt(m[1], 10);
        const den = parseInt(m[2], 10);
        if (num > 0 && den > 0) {
          explicitL = `${num}/${den}`;
          unitBeats = 4 * (num / den);
        }
      }
    };

    const applyTempo = (qVal) => {
      const clean = qVal.replace(/"[^"]*"/g, "").trim();
      const fracMatch = clean.match(/(\d+)\s*\/\s*(\d+)\s*=\s*(\d+)/);
      if (fracMatch) {
        const num = parseInt(fracMatch[1], 10);
        const den = parseInt(fracMatch[2], 10);
        const val = parseInt(fracMatch[3], 10);
        if (num > 0 && den > 0 && val > 0) {
          const quarterScale = (num / den) / 0.25;
          tempo = Math.max(30, Math.min(240, Math.round(val * quarterScale)));
          return;
        }
      }
      const numMatch = clean.match(/(\d+)/);
      if (numMatch) {
        const val = parseInt(numMatch[1], 10);
        if (val > 0) tempo = Math.max(30, Math.min(240, val));
      }
    };

    const applyKey = (kVal) => {
      keySig = _resolveAbcKeySignature(kVal);
    };

    const applyVoice = (vVal) => {
      const id = vVal.trim().split(/\s+/)[0] || "1";
      activeVoice = id;
    };

    const parserState = {
      get keySig() { return keySig; },
      get unitBeats() { return unitBeats; },
      get expMeasureBeats() { return expMeasureBeats; },
      applyInlineField: (k, v) => {
        if (k === "M") applyMeter(v);
        else if (k === "L") applyUnitLength(v);
        else if (k === "Q") applyTempo(v);
        else if (k === "K") applyKey(v);
        else if (k === "V") applyVoice(v);
      }
    };

    // Pass 1: Pre-stitch wrapped lyric continuations onto preceding `w:` lines
    const stitchedLines = [];
    for (let idx = 0; idx < rawLines.length; idx++) {
      const line = rawLines[idx];
      const trimmed = line.trim();
      if (stitchedLines.length > 0 && /^w:/i.test(stitchedLines[stitchedLines.length - 1].trim()) && _isLikelyWrappedLyricContinuation(trimmed)) {
        stitchedLines[stitchedLines.length - 1] = stitchedLines[stitchedLines.length - 1].replace(/\s+$/, "") + " " + trimmed;
        warnings.push(`Joined wrapped lyric continuation line: "${trimmed}"`);
      } else {
        stitchedLines.push(line);
      }
    }

    // Pass 2: Parse headers, music lines, and `w:` lyric lines
    const lineLyricsMap = [];

    for (let idx = 0; idx < stitchedLines.length; idx++) {
      const rawLine = stitchedLines[idx];
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith("%")) continue;

      const fieldMatch = trimmed.match(/^([A-Za-z]):(.*)$/);
      if (fieldMatch) {
        const fk = fieldMatch[1];
        const fv = fieldMatch[2].trim();
        if (fk === "X") continue;
        else if (fk === "T") { if (!title) title = fv; }
        else if (fk === "C") composer = fv;
        else if (fk === "N") noteTip = noteTip ? `${noteTip} ${fv}` : fv;
        else if (fk === "M") applyMeter(fv);
        else if (fk === "L") applyUnitLength(fv);
        else if (fk === "Q") applyTempo(fv);
        else if (fk === "K") applyKey(fv);
        else if (fk === "V") applyVoice(fv);
        else if (fk === "w") {
          const spans = voiceLineMeasureSpans[lastMusicVoice];
          if (spans && spans.length > 0) {
            const latestSpan = spans[spans.length - 1];
            if (!latestSpan.lyricsApplied) {
              latestSpan.lyricsApplied = true;
              lineLyricsMap.push({
                voiceId: lastMusicVoice,
                startMeasureIdx: latestSpan.startIdx,
                measureCount: latestSpan.count,
                lyricText: fv
              });
            }
          }
        }
        continue;
      }

      const parsedMeasures = _parseAbcMusicLine(trimmed, parserState);
      if (parsedMeasures.length > 0) {
        if (!voiceMeasures[activeVoice]) voiceMeasures[activeVoice] = [];
        if (!voiceLineMeasureSpans[activeVoice]) voiceLineMeasureSpans[activeVoice] = [];
        const startIdx = voiceMeasures[activeVoice].length;
        parsedMeasures.forEach(m => voiceMeasures[activeVoice].push(m));
        voiceLineMeasureSpans[activeVoice].push({
          startIdx,
          count: parsedMeasures.length,
          lyricsApplied: false
        });
        lastMusicVoice = activeVoice;
      }
    }

    const voiceIds = Object.keys(voiceMeasures).filter(v => voiceMeasures[v] && voiceMeasures[v].length > 0);
    if (voiceIds.length === 0) {
      errors.push("No playable musical notes found in ABC input.");
      return { valid: false, errors, warnings, song: null, meta: null };
    }

    const rhVoiceId = voiceIds[0];
    const lhVoiceId = voiceIds.length > 1 ? voiceIds[1] : null;
    const rawRhMeasures = voiceMeasures[rhVoiceId];
    const rawLhMeasures = lhVoiceId ? voiceMeasures[lhVoiceId] : null;

    const perMeasureLyrics = rawRhMeasures.map(() => []);
    lineLyricsMap.forEach(entry => {
      if (entry.voiceId !== rhVoiceId) return;
      const barQueues = _tokenizeAbcLyricLine(entry.lyricText);
      if (barQueues.length === 1 && entry.measureCount > 1) {
        const flatQueue = [...barQueues[0]];
        for (let offset = 0; offset < entry.measureCount; offset++) {
          const mIdx = entry.startMeasureIdx + offset;
          if (mIdx >= rawRhMeasures.length) break;
          const pitchedCount = rawRhMeasures[mIdx].filter(ev => !ev.isRest).length;
          perMeasureLyrics[mIdx] = flatQueue.splice(0, pitchedCount);
        }
      } else {
        for (let offset = 0; offset < entry.measureCount; offset++) {
          const mIdx = entry.startMeasureIdx + offset;
          if (mIdx >= rawRhMeasures.length) break;
          perMeasureLyrics[mIdx] = barQueues[offset] ? [...barQueues[offset]] : [];
        }
      }
    });

    const rhMeasureTokens = [];
    const lhMeasureTokens = [];
    const dyadMeasureTokens = [];
    const lyricsMeasureTokens = [];
    const chordEvents = [];
    const allChordSymbols = [];
    let lastActiveChord = null;
    const bassStyle = options.bassStyle || "chords";
    const hasAnyLyrics = lineLyricsMap.length > 0;

    const normalizeVoiceMeasure = (events, mIdx) => {
      const tokens = [];
      let barBeats = 0;
      events.forEach(ev => {
        const parts = _decomposeDurationToValid(ev.beats);
        const pitchStr = ev.isRest ? "-" : ev.pitches.join("+");
        parts.forEach((dur, pIdx) => {
          const isLastPart = pIdx === parts.length - 1;
          const tied = !ev.isRest && (!isLastPart || Boolean(ev.tied));
          tokens.push({ pitch: pitchStr, beats: dur, tied, isRest: ev.isRest, startBeat: barBeats, chordSymbol: pIdx === 0 ? ev.chordSymbol : null });
          barBeats = Math.round((barBeats + dur) * 100) / 100;
        });
      });
      const isValidPickup = (mIdx === 0 && barBeats > 0 && barBeats <= (expMeasureBeats / 2) + 0.01);
      if (barBeats < expMeasureBeats - 0.01 && !isValidPickup) {
        const padParts = _decomposeDurationToValid(expMeasureBeats - barBeats);
        padParts.forEach(dur => {
          tokens.push({ pitch: "-", beats: dur, tied: false, isRest: true, startBeat: barBeats, chordSymbol: null, isPad: true });
          barBeats = Math.round((barBeats + dur) * 100) / 100;
        });
        warnings.push(`Measure ${mIdx + 1} was padded with rests to complete ${timeSig}.`);
      }
      return { tokens, barBeats };
    };

    for (let mIdx = 0; mIdx < rawRhMeasures.length; mIdx++) {
      const rhNorm = normalizeVoiceMeasure(rawRhMeasures[mIdx], mIdx);
      const rhToks = rhNorm.tokens;
      const barBeats = rhNorm.barBeats;

      const measureChordSpans = [];
      let curChordInBar = lastActiveChord;
      let curSpanStart = 0;

      rhToks.forEach(t => {
        if (t.chordSymbol) {
          if (t.startBeat > curSpanStart + 0.001) {
            measureChordSpans.push({ symbol: curChordInBar, startBeat: curSpanStart, endBeat: t.startBeat });
          }
          curChordInBar = t.chordSymbol;
          lastActiveChord = t.chordSymbol;
          curSpanStart = t.startBeat;
          chordEvents.push({ measure: mIdx + 1, startBeat: t.startBeat, symbol: t.chordSymbol });
          if (!allChordSymbols.includes(t.chordSymbol)) allChordSymbols.push(t.chordSymbol);
        }
      });
      if (barBeats > curSpanStart + 0.001) {
        measureChordSpans.push({ symbol: curChordInBar, startBeat: curSpanStart, endBeat: barBeats });
      }

      const lyricQueue = [...(perMeasureLyrics[mIdx] || [])];
      const mLyrics = rhToks.map((t, idx) => {
        if (t.isRest || t.isPad) return "_";
        if (idx > 0 && rhToks[idx - 1].tied && rhToks[idx - 1].pitch === t.pitch) return "_";
        const nextSyl = lyricQueue.shift();
        return nextSyl ? nextSyl : "_";
      });
      lyricsMeasureTokens.push(mLyrics);

      let mLhToks = [];
      if (rawLhMeasures && rawLhMeasures[mIdx]) {
        const lhNorm = normalizeVoiceMeasure(rawLhMeasures[mIdx], mIdx);
        if (Math.abs(lhNorm.barBeats - barBeats) <= 0.01) {
          mLhToks = lhNorm.tokens;
        }
      }
      if (mLhToks.length === 0) {
        if (measureChordSpans.some(sp => sp.symbol)) {
          measureChordSpans.forEach(sp => {
            const spanDur = Math.round((sp.endBeat - sp.startBeat) * 100) / 100;
            const durs = _decomposeDurationToValid(spanDur);
            const chordInfo = sp.symbol ? parseChordSymbolToPitches(sp.symbol, { bassStyle }) : null;
            const lhPitch = chordInfo && chordInfo.pitches.length > 0 ? chordInfo.pitches.join("+") : "-";
            durs.forEach((d, dIdx) => {
              const tied = lhPitch !== "-" && dIdx < durs.length - 1;
              mLhToks.push({ pitch: lhPitch, beats: d, tied, isRest: lhPitch === "-" });
            });
          });
        } else {
          const tonicChord = parseChordSymbolToPitches(keySig.mode === "minor" ? `${keySig.root}m` : keySig.root, { bassStyle: "roots" });
          const bassPitch = tonicChord ? tonicChord.bassPitch : "C3";
          const durs = _decomposeDurationToValid(barBeats);
          durs.forEach((d, dIdx) => {
            mLhToks.push({ pitch: bassPitch, beats: d, tied: dIdx < durs.length - 1, isRest: false });
          });
        }
      }

      const mDyadToks = rhToks.map(t => {
        if (t.isRest) return { pitch: "-", beats: t.beats, tied: false, isRest: true };
        const span = measureChordSpans.find(sp => t.startBeat >= sp.startBeat - 0.001 && t.startBeat < sp.endBeat - 0.001);
        const chordInfo = span && span.symbol ? parseChordSymbolToPitches(span.symbol) : null;
        const dyadPitch = _pickHarmonicDyadForNote(t.pitch, chordInfo, keySig.accidentals);
        return { pitch: dyadPitch, beats: t.beats, tied: t.tied, isRest: false };
      });

      rhMeasureTokens.push(rhToks);
      lhMeasureTokens.push(mLhToks);
      dyadMeasureTokens.push(mDyadToks);
    }

    const sanitizeTrackTies = (measuresList) => {
      const flat = [];
      measuresList.forEach((m, mi) => m.forEach((t, ti) => flat.push({ m: mi, t: ti, obj: t })));
      for (let k = 0; k < flat.length; k++) {
        const cur = flat[k].obj;
        if (!cur.tied) continue;
        if (cur.isRest || k === flat.length - 1) { cur.tied = false; continue; }
        const next = flat[k + 1].obj;
        if (next.isRest) { cur.tied = false; continue; }
        const curP = cur.pitch.split("+");
        const nextP = next.pitch.split("+");
        const continues = nextP.some(np => curP.some(cp => cp === np || areEnharmonicEquivalent(cp, np)));
        if (!continues) cur.tied = false;
      }
    };
    sanitizeTrackTies(rhMeasureTokens);
    sanitizeTrackTies(lhMeasureTokens);
    sanitizeTrackTies(dyadMeasureTokens);

    const serializeTrack = (measuresList) => measuresList
      .map(m => m.map(t => `${t.pitch}:${_formatBeatDuration(t.beats)}${t.tied ? "~" : ""}`).join(" "))
      .join(" | ");

    const rhStr = serializeTrack(rhMeasureTokens);
    const lhStr = serializeTrack(lhMeasureTokens);
    const dyadsStr = serializeTrack(dyadMeasureTokens);
    const lyricsStr = hasAnyLyrics ? lyricsMeasureTokens.map(m => m.join(" ")).join(" | ") : "";

    const finalTitle = (options.title && options.title.trim()) || title || "Untitled Custom Song";
    const finalInstrument = (options.instrument && INSTRUMENT_PRESETS[options.instrument])
      ? options.instrument
      : (allChordSymbols.some(c => /7/.test(c)) ? "electric_piano" : "grand_piano");
    const finalCategory = (options.category && options.category.trim()) || "Custom Songs";

    const tipParts = [];
    if (composer) tipParts.push(`By ${composer}`);
    if (keySig.label) tipParts.push(`Key of ${keySig.label}`);
    if (allChordSymbols.length > 0) tipParts.push(`Chords: ${allChordSymbols.join(" · ")}`);
    if (noteTip) tipParts.push(noteTip);
    const finalTip = (options.tip && options.tip.trim()) || (tipParts.length > 0 ? `Custom ABC arrangement — ${tipParts.join(" • ")}.` : "Custom ABC arrangement imported via Custom Song Studio.");

    const song = {
      id: (options.id && String(options.id).trim()) || _slugifyCustomId(finalTitle),
      title: finalTitle,
      instrument: finalInstrument,
      category: finalCategory,
      tempo,
      timeSig,
      keySignature: keySig.label,
      rh: rhStr,
      rhF: generateAutoFingerings(rhStr, "rh"),
      lh: lhStr,
      lhF: generateAutoFingerings(lhStr, "lh"),
      dyads: dyadsStr,
      dyadsF: generateAutoFingerings(dyadsStr, "rh"),
      tip: finalTip,
      isCustom: true,
      abcSource: abcText.trim()
    };
    if (lyricsStr) song.lyrics = lyricsStr;
    if (chordEvents.length > 0) song.chordEvents = chordEvents;

    const validation = validateSongEncoding(song);
    const filteredErrors = validation.errors.filter(err => !(rawRhMeasures.length === 1 && err.includes("at least 2 measures")));
    const totalNotes = rhMeasureTokens.reduce((sum, m) => sum + m.filter(t => !t.isRest).length, 0);

    return {
      valid: errors.length === 0 && filteredErrors.length === 0,
      errors: [...errors, ...filteredErrors],
      warnings,
      song,
      meta: {
        title: finalTitle,
        key: keySig.label,
        timeSig,
        tempo,
        unitLength: explicitL || (unitBeats === 0.25 ? "1/16" : "1/8"),
        measureCount: rhMeasureTokens.length,
        noteCount: totalNotes,
        chords: allChordSymbols,
        hasLyrics: hasAnyLyrics,
        voiceCount: voiceIds.length
      }
    };
  }

  /**
   * Converts any Piano Practice Lab song object into ABC 2.1 notation (abcjs-editor compatible).
   */
  function exportSongToAbc(song) {
    if (!song || typeof song !== "object") return "";
    if (typeof song.abcSource === "string" && song.abcSource.trim()) {
      return song.abcSource.trim();
    }

    const timeSig = song.timeSig || "4/4";
    const tempo = Math.round(song.tempo || 100);
    const key = song.keySignature || "C";

    const rhMeasures = (song.rh || "").split("|").map(m => m.trim().split(/\s+/).filter(Boolean));
    let has16th = false;
    rhMeasures.forEach(m => m.forEach(tok => {
      const p = parseToken(tok);
      if (p.beats <= 0.26 || Math.abs(p.beats - 0.75) < 0.02) has16th = true;
    }));
    const unitBeats = has16th ? 0.25 : 0.5;
    const unitLabel = has16th ? "1/16" : "1/8";

    const pitchToAbc = (pitchStr) => {
      if (!pitchStr || pitchStr === "-") return "z";
      const m = pitchStr.match(/^([A-G])([#b]?)(\d)$/);
      if (!m) return "z";
      const letter = m[1];
      const acc = m[2] === "#" ? "^" : (m[2] === "b" ? "_" : "");
      const oct = parseInt(m[3], 10);
      if (oct >= 5) return acc + letter.toLowerCase() + "'".repeat(oct - 5);
      return acc + letter + ",".repeat(Math.max(0, 4 - oct));
    };

    const lyricsMeasures = (typeof song.lyrics === "string" && song.lyrics.trim())
      ? song.lyrics.split("|").map(m => m.trim().split(/\s+/).filter(Boolean))
      : [];

    const lines = [
      "X:1",
      `T:${song.title || "Untitled Song"}`,
      `M:${timeSig}`,
      `L:${unitLabel}`,
      `Q:1/4=${tempo}`,
      `K:${key}`
    ];

    const chordsByMeasure = {};
    if (Array.isArray(song.chordEvents)) {
      song.chordEvents.forEach(ce => {
        if (!chordsByMeasure[ce.measure]) chordsByMeasure[ce.measure] = [];
        chordsByMeasure[ce.measure].push(ce);
      });
    }

    rhMeasures.forEach((mToks, mIdx) => {
      let beat = 0;
      const mChords = chordsByMeasure[mIdx + 1] || [];
      const abcNotes = mToks.map(tok => {
        const p = parseToken(tok);
        const chordHit = mChords.find(c => Math.abs(c.startBeat - beat) < 0.01);
        const chordPrefix = chordHit ? `"${chordHit.symbol}"` : "";
        beat += p.beats;

        const mult = Math.max(1, Math.round(p.beats / unitBeats));
        const multStr = mult === 1 ? "" : String(mult);
        const tieStr = p.tied ? "-" : "";

        if (p.pitch === "-") return `${chordPrefix}z${multStr}`;
        const parts = p.pitch.split("+");
        const body = parts.length > 1
          ? `[${parts.map(pitchToAbc).join("")}]`
          : pitchToAbc(parts[0]);
        return `${chordPrefix}${body}${multStr}${tieStr}`;
      });

      const barEnd = mIdx === rhMeasures.length - 1 ? " |]" : " |";
      lines.push(abcNotes.join(" ") + barEnd);

      const mLyr = lyricsMeasures[mIdx];
      if (mLyr && mLyr.length > 0) {
        const words = [];
        mToks.forEach((tok, idx) => {
          const p = parseToken(tok);
          if (p.pitch === "-") return;
          const raw = mLyr[idx] || "_";
          if (raw === "_" || raw === "-") words.push("*");
          else words.push(raw);
        });
        if (words.some(w => w !== "*")) {
          lines.push(`w:${words.join(" ")}`);
        }
      }
    });

    return lines.join("\n");
  }

  /**
   * Normalizes and validates a manual or ABC-derived custom song object.
   */
  function normalizeCustomSong(input = {}) {
    if (!input || typeof input !== "object") {
      return { valid: false, errors: ["Invalid custom song input."], song: null };
    }
    const title = String(input.title || "Untitled Custom Song").trim() || "Untitled Custom Song";
    const category = String(input.category || "Custom Songs").trim() || "Custom Songs";
    const instrument = INSTRUMENT_PRESETS[input.instrument] ? input.instrument : "grand_piano";
    const tempo = Math.max(30, Math.min(240, Math.round(Number(input.tempo) || 100)));
    const timeSig = /^\d+\/\d+$/.test(String(input.timeSig || "").trim()) ? String(input.timeSig).trim() : "4/4";
    const rh = String(input.rh || "").trim();
    if (!rh) {
      return { valid: false, errors: ["Right-hand melody (rh) cannot be empty."], song: null };
    }

    const rhMeasures = rh.split("|").map(m => m.trim().split(/\s+/).filter(Boolean));
    let lh = String(input.lh || "").trim();
    if (!lh) {
      lh = rhMeasures.map(m => {
        const barBeats = m.reduce((s, tok) => s + parseToken(tok).beats, 0) || 4;
        const firstNote = m.map(parseToken).find(p => p.pitch && p.pitch !== "-");
        const firstMidi = firstNote ? pitchToMidi(firstNote.pitch.split("+")[0]) : 60;
        const bassMidi = _normalizePlayableMidi((firstMidi ?? 60) - 12, 36, 55);
        const bassPitch = _spellCleanPitch(bassMidi, false);
        return _decomposeDurationToValid(barBeats).map((d, i, arr) => `${bassPitch}:${_formatBeatDuration(d)}${i < arr.length - 1 ? "~" : ""}`).join(" ");
      }).join(" | ");
    }

    let dyads = String(input.dyads || "").trim();
    if (!dyads) {
      const genHarm = generateSongHarmonies({ rh, timeSig }, "thirds_below");
      dyads = genHarm && genHarm.dyads ? genHarm.dyads : rhMeasures.map(m => m.map(tok => {
        const p = parseToken(tok);
        if (p.pitch === "-") return tok;
        return `${_pickHarmonicDyadForNote(p.pitch, null, {})}:${_formatBeatDuration(p.beats)}${p.tied ? "~" : ""}`;
      }).join(" ")).join(" | ");
    }

    const rhF = String(input.rhF || "").trim() || generateAutoFingerings(rh, "rh");
    const lhF = String(input.lhF || "").trim() || generateAutoFingerings(lh, "lh");
    const dyadsF = String(input.dyadsF || "").trim() || generateAutoFingerings(dyads, "rh");
    const tip = String(input.tip || "").trim() || "Custom user song created in Piano Practice Lab.";

    const song = {
      id: String(input.id || "").trim() || _slugifyCustomId(title),
      title,
      instrument,
      category,
      tempo,
      timeSig,
      rh,
      rhF,
      lh,
      lhF,
      dyads,
      dyadsF,
      tip,
      isCustom: true
    };
    if (input.keySignature) song.keySignature = String(input.keySignature).trim();
    if (typeof input.lyrics === "string" && input.lyrics.trim()) song.lyrics = input.lyrics.trim();
    if (typeof input.abcSource === "string" && input.abcSource.trim()) song.abcSource = input.abcSource.trim();
    if (Array.isArray(input.chordEvents) && input.chordEvents.length > 0) song.chordEvents = input.chordEvents;
    if (input.createdAt) song.createdAt = input.createdAt;
    if (input.updatedAt) song.updatedAt = input.updatedAt;

    const validation = validateSongEncoding(song);
    const filteredErrors = validation.errors.filter(err => !(rhMeasures.length === 1 && err.includes("at least 2 measures")));
    return {
      valid: filteredErrors.length === 0,
      errors: filteredErrors,
      song
    };
  }

  return {
    NOTE_NAMES_SHARP,
    NOTE_NAMES_FLAT,
    NOTE_OFFSETS,
    DIATONIC_BASE,
    DIATONIC_LETTERS,
    MAJOR_SCALE_FINGERINGS,
    MINOR_SCALE_FINGERINGS,
    INTERVAL_NAMES,
    INTERVAL_PEDAGOGY,
    SCALE_FORMULAS,
    CHORD_TYPES,
    CIRCLE_OF_FIFTHS,
    FLASHCARD_PRESETS,
    PROGRESSION_TEMPLATES,
    BEGINNER_BOOTCAMP_MODULES,
    spellPitchOnLetter,
    pitchToMidi,
    midiToPitch,
    midiToFreq,
    pitchToFreq,
    getDiatonicStep,
    diatonicStepToPitch,
    areEnharmonicEquivalent,
    generateScale,
    getScalePedagogyInfo,
    buildScalePracticeSong,
    generateChord,
    getChordConstructionRecipe,
    generateDiatonicChordFamily,
    getKeySignatureStaffInfo,
    analyzeSongTheoryDNA,
    getInterval,
    getRandomFlashcard,
    generateEarTrainingChallenge,
    detectKeyAccidentals,
    harmonizePitch,
    harmonizeToken,
    generateSongHarmonies,
    LH_ACCOMPANIMENT_STYLES,
    extractBassRoot,
    transformLeftHandPitch,
    transformLeftHandToken,
    generateLeftHandAccompaniment,
    parseToken,
    formatLyricToken,
    getRomanNumeralAnalysis,
    buildScoreModel,
    recordSRSAttempt,
    getSRSItemStats,
    getAllSRSStats,
    clearSRSStats,
    getSRSMasteryLevel,
    getNumeralChordInfo,
    optimizeProgressionVoiceLeading,
    identifyActiveChord,
    CHORD_FX_MOOD_THEMES,
    analyzePlayedVoicing,
    invertPlayedVoicing,
    STANDARD_KEYBOARD_PRESETS,
    getSongPitchRange,
    evaluateSongKeyboardCompatibility,
    CHEAT_SHEET_NOTE_COLORS,
    CHEAT_SHEET_ACCIDENTAL_COLORS,
    getCheatSheetNoteColor,
    CHEAT_SHEET_STAFF_MAP,
    getCheatSheetStaffInfo,
    CHEAT_SHEET_NOTES_RANGE,
    TIME_SIGNATURE_NAMES,
    parseTimeSignature,
    calculateMetronomeIntervals,
    getMetronomeTickProfile,
    getTimeSignatureCountIn,
    formatMidiMessage,
    createMidiNoteOn,
    createMidiNoteOff,
    createMidiCC,
    createMidiProgramChange,
    filterAudioOutputDevices,
    classifyAudioDevice,
    AUDIO_OUTPUT_CHANNEL_MODES,
    getAudioChannelRoutingOptions,
    computeAudioChannelGains,
    resolveMidiOutputChannels,
    METRONOME_SOUND_PRESETS,
    getMetronomeSoundParameters,
    synthesizeMetronomeClick,
    analyzeRhythmTapHistory,
    INSTRUMENT_PRESETS,
    getSongDefaultInstrument,
    getInstrumentParameters,
    buildPlaybackTimeline,
    resolveLoopStepBounds,
    computeTempoFromSpeedPercent,
    findStepAtBeat,
    formatPlaybackClock,
    evaluateNoteHoldDuration,
    evaluateRepeatedNoteAttackGate,
    evaluateTempoFlowHit,
    validateSongEncoding,
    ARCADE_NOTE_POOLS,
    evaluateNoteProximity,
    pickArcadeTargetNote,
    formatTranspositionLabel,
    extractSongMelodySequence,
    extractSongPhrase,
    compareMelodyToSong,
    rankMatchingSongs,
    ABC_SAMPLE_PRESETS,
    parseChordSymbolToPitches,
    generateAutoFingerings,
    parseAbcNotation,
    exportSongToAbc,
    normalizeCustomSong
  };
});

