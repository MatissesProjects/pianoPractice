# Piano Practice Arcade — Extensible Musical Games Plan

## 1. Vision & Core Gameplay Mechanic
Piano Practice Arcade adds an extensible **🎹 Piano Arcade** mode to Piano Practice Lab where every game is played directly with your **MIDI keyboard** or **on-screen piano keys**.

The universal gameplay rule across all games is **Musical Pitch Proximity**:
> **The closer the note you play is to the target note, the better your move / shot / placement is executed.**

### Proximity Scoring Curve (`MusicTheory.evaluateNoteProximity`)
Given `playedMidi` and `targetMidi`:
- `semitoneDelta = playedMidi - targetMidi` (negative = too low / flat, positive = too high / sharp)
- `absDistance = Math.abs(semitoneDelta)`

| Pitch Distance | Grade | Quality (`0..1`) | Typical Game Effect |
| :--- | :--- | :---: | :--- |
| **0 semitones** | `PERFECT` | `1.00` | Sniper precision, optimal AI placement / power smash, combo charge |
| **±1 semitone** | `GREAT` | `0.80` | Accurate move with minimal drift / crisp return |
| **Exact letter, wrong octave** (`% 12 === 0`) | `OCTAVE` | `0.72` | Right pitch class bonus — clean recovery play |
| **±2 semitones** | `GOOD` | `0.60` | Playable move with mild directional drift (left if low, right if high) |
| **±3–4 semitones** | `FAIR` | `0.35` | Off-target / shaky deflection proportional to pitch direction |
| **±5–6 semitones** | `WEAK` | `0.15` | Heavy deflection / weak save |
| **≥7 semitones** | `MISS` | `0.00` | Whiff / clumsy drop / missed return |

### Shared Practice Aids (Across All Games)
- **Note Pool**: `C 5-Finger (C4–G4)`, `C Major (C4–C5)`, `Grand Range (C3–C5)`, `With Accidentals (♯/♭)`, or `Auto-Fit Active Keyboard` (always clamps inside your active piano range).
- **Prompt Mode**:
  - `Staff + Note Name` (friendly note reading + ear reinforcement)
  - `Staff Only` (pure sight-reading challenge)
  - `Ear Only` (audio pitch matching)
- **Difficulty**: `Easy`, `Normal`, `Pro` (scales AI strength and game speed).
- **Keyboard Hint Toggle**: Optional target-key illumination on the shared piano dock.

---

## 2. Modular Drop-In File Architecture
Classic script architecture (100% `file://` compatible, zero build step):

```
js/games/
  arcade-engine.js   # Core registry (PianoArcade.registerGame), shared HUD, staff SVG,
                     # note pool generator, proximity meter, SFX helper, high scores
  connect4.js        # Game 1: Connect 4 (pitch proximity controls column drop accuracy & power drops)
  pong.js            # Game 2: Ping Pong (pitch proximity controls paddle lock-on & smash velocity)
  tetris.js          # Game 3: Tetris (pitch proximity controls AI optimal placement & rotation accuracy)
  snake.js           # Game 4: Musical Snake (pitch proximity steers snake cleanly toward target apples)
```

---

## 3. Plugin Contract — How to Add a New Game
Adding any new game (e.g., Breakout, Space Invaders, Flappy Note, Chess Tactics, Whack-a-Note) takes **2 steps**:
1. Create a new self-contained IIFE file in `js/games/<your-game>.js` calling `window.PianoArcade.registerGame(...)`.
2. Add `<script src="js/games/<your-game>.js"></script>` in `index.html` right after `js/games/arcade-engine.js` (before `js/app.js`).

### Copy-Paste Game Plugin Template
```js
(function (Arcade) {
  if (!Arcade || typeof Arcade.registerGame !== "function") return;

  Arcade.registerGame({
    id: "my-new-game",
    title: "My New Game",
    icon: "🚀",
    category: "Action",
    tagline: "Hit target notes accurately to power your moves!",
    howToPlay: "Play the shown target note — closer notes execute cleaner moves.",
    createInstance(host) {
      let running = false;
      let targetNote = null;

      return {
        mount(stageEl) {
          stageEl.innerHTML = `<div class="arcade-custom-stage">Ready!</div>`;
        },
        start() {
          running = true;
          targetNote = host.pickTargetNote();
          host.setTargetNote(targetNote, "Hit to fire!");
          host.updateScore({ score: 0, level: 1, streak: 0, statusText: "Play the target note!" });
        },
        stop() {
          running = false;
        },
        unmount() {
          running = false;
        },
        onNoteInput(noteEvent) {
          if (!running || !targetNote) return;
          const prox = host.evaluateNote(noteEvent.midi, targetNote.midi);
          // Use prox.quality (0..1), prox.grade, prox.semitoneDelta, prox.direction!
          targetNote = host.pickTargetNote(targetNote.midi);
          host.setTargetNote(targetNote, "Next target!");
        }
      };
    }
  });
})(window.PianoArcade);
```

### Host API Provided to Every Game
- `host.pickTargetNote(excludeMidi)` — returns `{ midi, pitch, noteLetter, freq, clef, diatonicStep }` guaranteed within the player's active keyboard & chosen pool.
- `host.setTargetNote(noteObj, promptLabel)` — renders the note on the shared target SVG staff, updates prompt badge, optionally plays ear-mode cue, and optionally highlights the key on the dock.
- `host.evaluateNote(playedMidiOrPitch, targetMidi)` — computes `MusicTheory.evaluateNoteProximity(...)`, animates the shared Proximity Meter & directional feedback (`2 st too low ↑`), updates accuracy/streak telemetry, and returns the proximity object.
- `host.updateScore({ score, level, streak, statusText, customStats })` — updates the shared Arcade HUD.
- `host.playSfx(type)` — plays musical Web Audio feedback (`"perfect"`, `"good"`, `"miss"`, `"bounce"`, `"lineclear"`, `"win"`, `"gameover"`).
- `host.endGame({ won, score, summary })` — persists per-game high score in `localStorage` and shows the match-end overlay.
- `host.getDifficulty()` — returns `"easy" | "normal" | "hard"`.

---

## 4. Implementation Milestones (Milestone 48)
- [x] **48.1 Core Proximity Engine (`theory.js`)**: Export `evaluateNoteProximity()` & `ARCADE_NOTE_POOLS` + `pickArcadeTargetNote()`.
- [x] **48.2 Arcade Host & Panel UI (`js/games/arcade-engine.js`, `index.html`, `styles.css`, `js/edu-modes.js`, `js/app.js`)**: Add 7th navigation tab `🕹️ Piano Arcade`, shared staff/proximity HUD, game picker grid, and note input routing.
- [x] **48.3 Four Separate Extensible Game Plugins**:
  - [x] `js/games/connect4.js` — Strategic Connect 4 vs AI with directional pitch drift & 3-Perfect Power Drop.
  - [x] `js/games/pong.js` — 60fps Canvas Ping Pong with pitch-accuracy paddle lock-on & golden Power Smashes.
  - [x] `js/games/tetris.js` — 60fps Canvas Tetris with real-time Grandmaster placement solver driven by pitch proximity.
  - [x] `js/games/snake.js` — 60fps Canvas Musical Snake with proximity-guided steering toward target-note apples.
- [x] **48.4 Automated Tests & Documentation (`tests/test_education.js`, `tests/test_score_engine.js`, `PLAN_TRACKING.md`)**: Unit-test proximity grading, note pool clamping, plugin registry contract, all 4 games' lifecycle & note input handling, syntax, CSS hygiene, and DOM ID integrity.
