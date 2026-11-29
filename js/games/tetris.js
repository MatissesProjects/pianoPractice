// ============================================================================
// PIANO ARCADE GAME PLUGIN: TETRIS (Pitch-Proximity Grandmaster Placement)
// ============================================================================

(function (Arcade) {
  if (!Arcade || typeof Arcade.registerGame !== "function") return;

  const COLS = 10;
  const ROWS = 20;
  const CELL = 20;
  const BOARD_X = 36;
  const BOARD_Y = 16;
  const W = 420;
  const H = 432;

  const SHAPES = [
    { name: "I", color: "#38bdf8", matrix: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]] },
    { name: "O", color: "#fbbf24", matrix: [[1,1],[1,1]] },
    { name: "T", color: "#a78bfa", matrix: [[0,1,0],[1,1,1],[0,0,0]] },
    { name: "S", color: "#10b981", matrix: [[0,1,1],[1,1,0],[0,0,0]] },
    { name: "Z", color: "#f43f5e", matrix: [[1,1,0],[0,1,1],[0,0,0]] },
    { name: "J", color: "#3b82f6", matrix: [[1,0,0],[1,1,1],[0,0,0]] },
    { name: "L", color: "#f97316", matrix: [[0,0,1],[1,1,1],[0,0,0]] }
  ];

  function rotateMatrix(mat) {
    const N = mat.length;
    const res = Array.from({ length: N }, () => Array(N).fill(0));
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        res[c][N - 1 - r] = mat[r][c];
      }
    }
    return res;
  }

  Arcade.registerGame({
    id: "tetris",
    title: "Harmonic Tetris",
    icon: "🧱",
    category: "Puzzle",
    tagline: "Hit the target note to snap each falling piece into the Grandmaster optimal slot & clear lines!",
    howToPlay: "Watch the glowing optimal ghost slot on the board and play the target note! Exact pitch auto-rotates & hard-drops cleanly into the best spot; pitch errors shift placement left/right (you can also nudge with ←/→/↑).",
    createInstance(host) {
      let canvas = null;
      let ctx = null;
      let rafId = null;
      let lastTime = 0;
      let dropAccum = 0;
      let running = false;

      let grid = [];
      let curPiece = null;
      let nextDef = null;
      let optimalPlacement = null;
      let targetNote = null;
      let score = 0;
      let linesCleared = 0;
      let level = 1;
      let flashTimer = 0;

      function emptyGrid() {
        return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
      }

      function collides(mat, x, y, testGrid = grid) {
        for (let r = 0; r < mat.length; r++) {
          for (let c = 0; c < mat[r].length; c++) {
            if (!mat[r][c]) continue;
            const nx = x + c;
            const ny = y + r;
            if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
            if (ny >= 0 && testGrid[ny][nx]) return true;
          }
        }
        return false;
      }

      function getDropY(mat, x, startY, testGrid = grid) {
        let y = startY;
        while (!collides(mat, x, y + 1, testGrid)) y++;
        return y;
      }

      // Grandmaster Heuristic Evaluator: favors complete lines, low aggregate height, zero holes, smooth surface
      function evaluateBoardAfterDrop(mat, x, y) {
        const sim = grid.map(row => [...row]);
        for (let r = 0; r < mat.length; r++) {
          for (let c = 0; c < mat[r].length; c++) {
            if (mat[r][c]) {
              const ny = y + r;
              const nx = x + c;
              if (ny < 0) return -99999;
              sim[ny][nx] = "#fff";
            }
          }
        }

        let completeLines = 0;
        const kept = [];
        for (let r = 0; r < ROWS; r++) {
          if (sim[r].every(cell => cell !== null)) {
            completeLines++;
          } else {
            kept.push(sim[r]);
          }
        }
        while (kept.length < ROWS) kept.unshift(Array(COLS).fill(null));

        const colHeights = Array(COLS).fill(0);
        let holes = 0;
        for (let c = 0; c < COLS; c++) {
          let foundBlock = false;
          for (let r = 0; r < ROWS; r++) {
            if (kept[r][c]) {
              if (!foundBlock) {
                colHeights[c] = ROWS - r;
                foundBlock = true;
              }
            } else if (foundBlock) {
              holes++;
            }
          }
        }

        const aggHeight = colHeights.reduce((a, b) => a + b, 0);
        let bumpiness = 0;
        for (let c = 0; c < COLS - 1; c++) {
          bumpiness += Math.abs(colHeights[c] - colHeights[c + 1]);
        }

        return (completeLines * 76) - (aggHeight * 5.1) - (holes * 36) - (bumpiness * 1.9);
      }

      function computeOptimalPlacement(piece) {
        let best = null;
        let mat = piece.matrix.map(r => [...r]);
        for (let rot = 0; rot < 4; rot++) {
          for (let x = -2; x < COLS + 2; x++) {
            if (collides(mat, x, 0)) continue;
            const y = getDropY(mat, x, 0);
            const val = evaluateBoardAfterDrop(mat, x, y);
            if (!best || val > best.score) {
              best = { matrix: mat.map(r => [...r]), x, y, rot, score: val };
            }
          }
          mat = rotateMatrix(mat);
        }
        return best;
      }

      function randomShape() {
        return SHAPES[Math.floor(Math.random() * SHAPES.length)];
      }

      function spawnPiece() {
        const def = nextDef || randomShape();
        nextDef = randomShape();
        curPiece = {
          name: def.name,
          color: def.color,
          matrix: def.matrix.map(r => [...r]),
          x: Math.floor((COLS - def.matrix[0].length) / 2),
          y: 0
        };

        if (collides(curPiece.matrix, curPiece.x, curPiece.y)) {
          running = false;
          host.endGame({ won: false, score, summary: `Stack reached the top! You cleared ${linesCleared} lines (Level ${level}).` });
          return false;
        }

        optimalPlacement = computeOptimalPlacement(curPiece);
        targetNote = host.pickTargetNote(targetNote ? targetNote.midi : null);
        host.setTargetNote(targetNote, `Place ${curPiece.name}-Piece — Play ${targetNote.pitch}!`);
        return true;
      }

      function lockPieceAndClear(qualityMultiplier = 1.0) {
        for (let r = 0; r < curPiece.matrix.length; r++) {
          for (let c = 0; c < curPiece.matrix[r].length; c++) {
            if (curPiece.matrix[r][c]) {
              const ny = curPiece.y + r;
              const nx = curPiece.x + c;
              if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) {
                grid[ny][nx] = curPiece.color;
              }
            }
          }
        }

        let cleared = 0;
        for (let r = ROWS - 1; r >= 0; r--) {
          if (grid[r].every(cell => cell !== null)) {
            grid.splice(r, 1);
            grid.unshift(Array(COLS).fill(null));
            cleared++;
            r++;
          }
        }

        if (cleared > 0) {
          linesCleared += cleared;
          level = 1 + Math.floor(linesCleared / 6);
          const lineTable = [0, 100, 260, 480, 800];
          const bonus = Math.round((lineTable[cleared] || 800) * qualityMultiplier);
          score += bonus;
          flashTimer = 0.35;
          host.playSfx("lineclear");
          host.updateScore({ score, level, statusText: `🔥 ${cleared} LINE${cleared > 1 ? "S" : ""} CLEARED! (+${bonus} pts · Total ${linesCleared})` });
        } else {
          const dropPts = Math.round(25 * qualityMultiplier);
          score += dropPts;
          host.updateScore({ score, level });
        }

        dropAccum = 0;
        spawnPiece();
      }

      function getGravityIntervalSec() {
        const d = host.getDifficulty();
        const base = d === "easy" ? 1.15 : (d === "hard" ? 0.58 : 0.85);
        return Math.max(0.22, base - (level - 1) * 0.06);
      }

      function drawCell(px, py, size, color, alpha = 1) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.fillRect(px + 1, py + 1, size - 2, size - 2);
        ctx.fillStyle = "rgba(255,255,255,0.22)";
        ctx.fillRect(px + 2, py + 2, size - 4, 4);
        ctx.restore();
      }

      function draw() {
        if (!ctx) return;
        ctx.fillStyle = "#090f1e";
        ctx.fillRect(0, 0, W, H);

        // Board frame
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(BOARD_X, BOARD_Y, COLS * CELL, ROWS * CELL);
        ctx.strokeStyle = flashTimer > 0 ? "#fbbf24" : "#334155";
        ctx.lineWidth = 2;
        ctx.strokeRect(BOARD_X - 1, BOARD_Y - 1, COLS * CELL + 2, ROWS * CELL + 2);

        // Subtle gridlines
        ctx.strokeStyle = "rgba(51, 65, 85, 0.35)";
        ctx.lineWidth = 1;
        for (let c = 1; c < COLS; c++) {
          ctx.beginPath();
          ctx.moveTo(BOARD_X + c * CELL, BOARD_Y);
          ctx.lineTo(BOARD_X + c * CELL, BOARD_Y + ROWS * CELL);
          ctx.stroke();
        }
        for (let r = 1; r < ROWS; r++) {
          ctx.beginPath();
          ctx.moveTo(BOARD_X, BOARD_Y + r * CELL);
          ctx.lineTo(BOARD_X + COLS * CELL, BOARD_Y + r * CELL);
          ctx.stroke();
        }

        // Settled blocks
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (grid[r][c]) {
              drawCell(BOARD_X + c * CELL, BOARD_Y + r * CELL, CELL, grid[r][c], 1);
            }
          }
        }

        // Optimal placement ghost target outline
        if (running && optimalPlacement) {
          ctx.save();
          ctx.strokeStyle = "rgba(16, 185, 129, 0.72)";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 3]);
          for (let r = 0; r < optimalPlacement.matrix.length; r++) {
            for (let c = 0; c < optimalPlacement.matrix[r].length; c++) {
              if (optimalPlacement.matrix[r][c]) {
                const gx = BOARD_X + (optimalPlacement.x + c) * CELL;
                const gy = BOARD_Y + (optimalPlacement.y + r) * CELL;
                ctx.fillStyle = "rgba(16, 185, 129, 0.14)";
                ctx.fillRect(gx + 1, gy + 1, CELL - 2, CELL - 2);
                ctx.strokeRect(gx + 2, gy + 2, CELL - 4, CELL - 4);
              }
            }
          }
          ctx.restore();
        }

        // Falling piece
        if (running && curPiece) {
          for (let r = 0; r < curPiece.matrix.length; r++) {
            for (let c = 0; c < curPiece.matrix[r].length; c++) {
              if (curPiece.matrix[r][c]) {
                drawCell(BOARD_X + (curPiece.x + c) * CELL, BOARD_Y + (curPiece.y + r) * CELL, CELL, curPiece.color, 1);
              }
            }
          }
        }

        // Right-side telemetry & Next Piece box
        const sideX = BOARD_X + COLS * CELL + 24;
        ctx.fillStyle = "#111a2e";
        ctx.fillRect(sideX, BOARD_Y, 144, 120);
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sideX, BOARD_Y, 144, 120);

        ctx.fillStyle = "#94a3b8";
        ctx.font = "800 11px system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText("NEXT PIECE", sideX + 12, BOARD_Y + 20);

        if (nextDef) {
          const mat = nextDef.matrix;
          const previewCell = 18;
          const offX = sideX + 72 - (mat[0].length * previewCell) / 2;
          const offY = BOARD_Y + 68 - (mat.length * previewCell) / 2;
          for (let r = 0; r < mat.length; r++) {
            for (let c = 0; c < mat[r].length; c++) {
              if (mat[r][c]) drawCell(offX + c * previewCell, offY + r * previewCell, previewCell, nextDef.color, 1);
            }
          }
        }

        // Stats cards
        const drawStat = (label, val, y, color) => {
          ctx.fillStyle = "#111a2e";
          ctx.fillRect(sideX, y, 144, 58);
          ctx.strokeStyle = "#1e293b";
          ctx.strokeRect(sideX, y, 144, 58);
          ctx.fillStyle = "#94a3b8";
          ctx.font = "700 10px system-ui, sans-serif";
          ctx.fillText(label, sideX + 12, y + 18);
          ctx.fillStyle = color;
          ctx.font = "900 22px ui-monospace, monospace";
          ctx.fillText(String(val), sideX + 12, y + 45);
        };

        drawStat("LINES CLEARED", linesCleared, BOARD_Y + 136, "#10b981");
        drawStat("LEVEL", level, BOARD_Y + 206, "#38bdf8");
        drawStat("SCORE", score, BOARD_Y + 276, "#fbbf24");

        // Green ghost legend
        ctx.fillStyle = "#34d399";
        ctx.font = "600 10px system-ui, sans-serif";
        ctx.fillText("┄ Green = Best Slot", sideX + 6, BOARD_Y + 362);
        ctx.fillStyle = "#94a3b8";
        ctx.fillText("Exact note snaps it in!", sideX + 6, BOARD_Y + 378);
      }

      function loop(now) {
        if (!running) {
          draw();
          return;
        }
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        if (flashTimer > 0) flashTimer = Math.max(0, flashTimer - dt);

        dropAccum += dt;
        const interval = getGravityIntervalSec();
        if (dropAccum >= interval) {
          dropAccum -= interval;
          if (curPiece) {
            if (!collides(curPiece.matrix, curPiece.x, curPiece.y + 1)) {
              curPiece.y++;
            } else {
              lockPieceAndClear(0.5);
            }
          }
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
          grid = emptyGrid();
          draw();
        },
        start() {
          if (rafId) cancelAnimationFrame(rafId);
          grid = emptyGrid();
          score = 0;
          linesCleared = 0;
          level = 1;
          dropAccum = 0;
          flashTimer = 0;
          nextDef = randomShape();
          running = true;
          spawnPiece();
          host.updateScore({ score: 0, level: 1, streak: 0, statusText: "Play the target note to auto-place pieces into the green optimal slot!" });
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
          if (!running || !curPiece) return;
          if (e.key === "ArrowLeft" && !collides(curPiece.matrix, curPiece.x - 1, curPiece.y)) {
            e.preventDefault();
            curPiece.x--;
          } else if (e.key === "ArrowRight" && !collides(curPiece.matrix, curPiece.x + 1, curPiece.y)) {
            e.preventDefault();
            curPiece.x++;
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            const rot = rotateMatrix(curPiece.matrix);
            if (!collides(rot, curPiece.x, curPiece.y)) curPiece.matrix = rot;
          } else if (e.key === "ArrowDown" && !collides(curPiece.matrix, curPiece.x, curPiece.y + 1)) {
            e.preventDefault();
            curPiece.y++;
          }
        },
        onNoteInput(noteEvent) {
          if (!running || !curPiece || !targetNote) return;
          const prox = host.evaluateNote(noteEvent.midi, targetNote.midi);
          const opt = optimalPlacement || computeOptimalPlacement(curPiece);
          const dirSign = prox.semitoneDelta < 0 ? -1 : (prox.semitoneDelta > 0 ? 1 : 0);

          // Proximity determines how accurately the piece snaps to the Grandmaster optimal placement!
          if (opt) {
            if (prox.grade === "PERFECT") {
              curPiece.matrix = opt.matrix.map(r => [...r]);
              curPiece.x = opt.x;
              curPiece.y = getDropY(curPiece.matrix, curPiece.x, curPiece.y);
              host.playSfx("perfect");
              host.updateScore({ score, level, statusText: `🎯 PERFECT SNAP! ${curPiece.name}-piece locked into optimal slot!` });
              lockPieceAndClear(1.5);
              return;
            } else if (prox.grade === "GREAT" || prox.grade === "OCTAVE") {
              curPiece.matrix = opt.matrix.map(r => [...r]);
              const candX = opt.x + (prox.grade === "GREAT" ? 0 : dirSign);
              curPiece.x = !collides(curPiece.matrix, candX, curPiece.y) ? candX : opt.x;
              curPiece.y = getDropY(curPiece.matrix, curPiece.x, curPiece.y);
              host.playSfx("drop");
              host.updateScore({ score, level, statusText: `✨ Clean placement! (${prox.grade})` });
              lockPieceAndClear(1.15);
              return;
            } else if (prox.grade === "GOOD") {
              curPiece.matrix = opt.matrix.map(r => [...r]);
              let shiftedX = opt.x + dirSign;
              if (collides(curPiece.matrix, shiftedX, curPiece.y)) shiftedX = opt.x;
              curPiece.x = shiftedX;
              curPiece.y = getDropY(curPiece.matrix, curPiece.x, curPiece.y);
              host.playSfx("drop");
              host.updateScore({ score, level, statusText: `👍 Slight drift ${dirSign < 0 ? "left" : "right"} — still solid!` });
              lockPieceAndClear(0.85);
              return;
            } else if (prox.grade === "FAIR") {
              // Off-target shift by 2 columns without ideal rotation
              let targetX = opt.x + dirSign * 2;
              while (targetX !== opt.x && collides(curPiece.matrix, targetX, curPiece.y)) {
                targetX -= dirSign;
              }
              if (!collides(curPiece.matrix, targetX, curPiece.y)) curPiece.x = targetX;
              curPiece.y = getDropY(curPiece.matrix, curPiece.x, curPiece.y);
              host.playSfx("miss");
              host.updateScore({ score, level, statusText: `🤏 Off-pitch drop — drifted ${dirSign < 0 ? "left" : "right"}!` });
              lockPieceAndClear(0.5);
              return;
            }
          }

          // WEAK / MISS: clumsy drop right where it is with unoptimized rotation
          const clumsyRot = rotateMatrix(curPiece.matrix);
          if (!collides(clumsyRot, curPiece.x, curPiece.y)) curPiece.matrix = clumsyRot;
          curPiece.y = getDropY(curPiece.matrix, curPiece.x, curPiece.y);
          host.playSfx("miss");
          host.updateScore({ score, level, statusText: `❌ Wild drop! Aim closer to ${targetNote.pitch} next piece!` });
          lockPieceAndClear(0.25);
        }
      };
    }
  });
})(window.PianoArcade);
