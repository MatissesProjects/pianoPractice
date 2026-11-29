// ============================================================================
// PIANO ARCADE GAME PLUGIN: MUSICAL SNAKE (Pitch-Guided Pathing & Apple Hunt)
// ============================================================================

(function (Arcade) {
  if (!Arcade || typeof Arcade.registerGame !== "function") return;

  const COLS = 20;
  const ROWS = 14;
  const CELL = 26;
  const W = COLS * CELL;
  const H = ROWS * CELL;

  Arcade.registerGame({
    id: "snake",
    title: "Musical Snake",
    icon: "🐍",
    category: "Arcade",
    tagline: "Play each apple's target note to guide your snake smoothly — exact pitch dashes straight to the golden apple!",
    howToPlay: "Each glowing apple has a target note. Hit Exact/Great notes to auto-steer safely toward the apple (Exact = Turbo Golden Dash + bonus points!). Missing low/high veers your snake sideways!",
    createInstance(host) {
      let canvas = null;
      let ctx = null;
      let rafId = null;
      let lastTime = 0;
      let stepAccum = 0;
      let running = false;

      let snake = [];
      let dir = { x: 1, y: 0 };
      let apple = { x: 14, y: 7 };
      let targetNote = null;
      let autopilotTicks = 0;
      let turboMode = false;
      let score = 0;
      let applesEaten = 0;

      function isOccupied(x, y, skipTail = false) {
        const len = skipTail ? snake.length - 1 : snake.length;
        for (let i = 0; i < len; i++) {
          if (snake[i].x === x && snake[i].y === y) return true;
        }
        return false;
      }

      function spawnApple() {
        const free = [];
        for (let x = 0; x < COLS; x++) {
          for (let y = 0; y < ROWS; y++) {
            if (!isOccupied(x, y)) free.push({ x, y });
          }
        }
        if (free.length === 0) {
          running = false;
          score += 1000;
          host.endGame({ won: true, score, summary: `Unbelievable! You filled the entire board (${applesEaten} apples)!` });
          return;
        }
        apple = free[Math.floor(Math.random() * free.length)];
        targetNote = host.pickTargetNote(targetNote ? targetNote.midi : null);
        host.setTargetNote(targetNote, `Apple #${applesEaten + 1} — Play ${targetNote.pitch} to lock on!`);
      }

      function getSafeDirections() {
        const head = snake[0];
        const all = [
          { x: 1, y: 0 },
          { x: -1, y: 0 },
          { x: 0, y: 1 },
          { x: 0, y: -1 }
        ];
        return all.filter(d => {
          if (d.x === -dir.x && d.y === -dir.y) return false;
          const nx = head.x + d.x;
          const ny = head.y + d.y;
          if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) return false;
          return !isOccupied(nx, ny, true);
        });
      }

      function chooseBestDirectionToApple() {
        const safe = getSafeDirections();
        if (safe.length === 0) return dir;
        const head = snake[0];
        let best = safe[0];
        let bestDist = Infinity;
        safe.forEach(d => {
          const dist = Math.abs(head.x + d.x - apple.x) + Math.abs(head.y + d.y - apple.y);
          if (dist < bestDist) {
            bestDist = dist;
            best = d;
          }
        });
        return best;
      }

      function getStepIntervalSec() {
        const d = host.getDifficulty();
        const base = d === "easy" ? 0.24 : (d === "hard" ? 0.13 : 0.18);
        const speed = Math.max(0.08, base - applesEaten * 0.003);
        return turboMode ? speed * 0.6 : speed;
      }

      function stepSnake() {
        if (!running) return;
        if (autopilotTicks > 0) {
          dir = chooseBestDirectionToApple();
          autopilotTicks--;
        }

        const head = snake[0];
        const nx = head.x + dir.x;
        const ny = head.y + dir.y;

        if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS || isOccupied(nx, ny, true)) {
          running = false;
          host.endGame({ won: false, score, summary: `Snake crashed after eating ${applesEaten} musical apples!` });
          return;
        }

        snake.unshift({ x: nx, y: ny });

        if (nx === apple.x && ny === apple.y) {
          applesEaten++;
          const gain = turboMode ? 140 : 80;
          score += gain;
          turboMode = false;
          autopilotTicks = 0;
          host.playSfx(gain >= 140 ? "perfect" : "good");
          host.updateScore({ score, statusText: `🍎 Ate apple #${applesEaten}! (+${gain} pts) — Play the next note!` });
          spawnApple();
        } else {
          snake.pop();
        }
      }

      function draw() {
        if (!ctx) return;
        ctx.fillStyle = "#090f1e";
        ctx.fillRect(0, 0, W, H);

        // Subtle checkerboard grid
        for (let x = 0; x < COLS; x++) {
          for (let y = 0; y < ROWS; y++) {
            if ((x + y) % 2 === 0) {
              ctx.fillStyle = "rgba(30, 41, 59, 0.35)";
              ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
            }
          }
        }

        // Apple with note pitch label
        const ax = apple.x * CELL + CELL / 2;
        const ay = apple.y * CELL + CELL / 2;
        ctx.fillStyle = turboMode ? "#fbbf24" : "#f43f5e";
        ctx.beginPath();
        ctx.arc(ax, ay, CELL * 0.42, 0, Math.PI * 2);
        ctx.fill();

        if (targetNote && host.getPromptMode() === "staff_name") {
          ctx.fillStyle = "#ffffff";
          ctx.font = "900 10px ui-monospace, monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(targetNote.pitch.replace("#", "♯").replace("b", "♭"), ax, ay + 0.5);
        }

        // Snake segments
        snake.forEach((seg, idx) => {
          const isHead = idx === 0;
          ctx.fillStyle = isHead
            ? (turboMode ? "#fbbf24" : "#34d399")
            : (turboMode ? "#f59e0b" : "#10b981");
          const pad = isHead ? 1.5 : 3;
          ctx.fillRect(seg.x * CELL + pad, seg.y * CELL + pad, CELL - pad * 2, CELL - pad * 2);
        });
      }

      function loop(now) {
        if (!running) {
          draw();
          return;
        }
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        stepAccum += dt;
        const stepSec = getStepIntervalSec();
        while (stepAccum >= stepSec && running) {
          stepAccum -= stepSec;
          stepSnake();
        }
        draw();
        rafId = requestAnimationFrame(loop);
      }

      return {
        mount(stageEl) {
          canvas = document.createElement("canvas");
          canvas.width = W;
          canvas.height = H;
          canvas.className = "arcade-canvas";
          stageEl.appendChild(canvas);
          ctx = canvas.getContext("2d");
          snake = [{ x: 6, y: 7 }, { x: 5, y: 7 }, { x: 4, y: 7 }];
          draw();
        },
        start() {
          if (rafId) cancelAnimationFrame(rafId);
          snake = [{ x: 6, y: 7 }, { x: 5, y: 7 }, { x: 4, y: 7 }];
          dir = { x: 1, y: 0 };
          score = 0;
          applesEaten = 0;
          autopilotTicks = 0;
          turboMode = false;
          stepAccum = 0;
          running = true;
          spawnApple();
          host.updateScore({ score: 0, streak: 0, statusText: "Play the apple's target note to lock onto it!" });
          lastTime = performance.now();
          rafId = requestAnimationFrame(loop);
        },
        stop() {
          running = false;
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
        },
        unmount() {
          this.stop();
          canvas = null;
          ctx = null;
        },
        onKeyDown(e) {
          if (!running) return;
          if (e.key === "ArrowUp" && dir.y !== 1) { e.preventDefault(); dir = { x: 0, y: -1 }; autopilotTicks = 0; }
          else if (e.key === "ArrowDown" && dir.y !== -1) { e.preventDefault(); dir = { x: 0, y: 1 }; autopilotTicks = 0; }
          else if (e.key === "ArrowLeft" && dir.x !== 1) { e.preventDefault(); dir = { x: -1, y: 0 }; autopilotTicks = 0; }
          else if (e.key === "ArrowRight" && dir.x !== -1) { e.preventDefault(); dir = { x: 1, y: 0 }; autopilotTicks = 0; }
        },
        onNoteInput(noteEvent) {
          if (!running || !targetNote) return;
          const prox = host.evaluateNote(noteEvent.midi, targetNote.midi);

          if (prox.grade === "PERFECT") {
            turboMode = true;
            autopilotTicks = 40;
            dir = chooseBestDirectionToApple();
            host.playSfx("perfect");
            host.updateScore({ score, statusText: "⚡ GOLDEN TURBO LOCK! Snake zooming straight to the apple!" });
          } else if (prox.grade === "GREAT" || prox.grade === "OCTAVE") {
            turboMode = false;
            autopilotTicks = 24;
            dir = chooseBestDirectionToApple();
            host.playSfx("good");
            host.updateScore({ score, statusText: "✨ Locked onto the apple — steering smoothly!" });
          } else if (prox.grade === "GOOD") {
            turboMode = false;
            autopilotTicks = 8;
            dir = chooseBestDirectionToApple();
            host.playSfx("bounce");
            host.updateScore({ score, statusText: "👍 Steering partway toward the apple — hit closer to lock!" });
          } else {
            // FAIR / WEAK / MISS: veers 90 degrees left (too low) or right (too high)
            turboMode = false;
            autopilotTicks = 0;
            const turnLeft = prox.semitoneDelta < 0;
            const cand = turnLeft ? { x: dir.y, y: -dir.x } : { x: -dir.y, y: dir.x };
            const safe = getSafeDirections();
            if (safe.some(s => s.x === cand.x && s.y === cand.y)) {
              dir = cand;
            }
            host.playSfx("miss");
            host.updateScore({ score, statusText: `🐍 Veered ${turnLeft ? "left (too low)" : "right (too high)"}! Aim for ${targetNote.pitch}!` });
          }
        }
      };
    }
  });
})(window.PianoArcade);
