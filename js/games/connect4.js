// ============================================================================
// PIANO ARCADE GAME PLUGIN: CONNECT 4 (Pitch-Accuracy Strategic Drop)
// ============================================================================

(function (Arcade) {
  if (!Arcade || typeof Arcade.registerGame !== "function") return;

  const ROWS = 6;
  const COLS = 7;
  const EMPTY = 0;
  const PLAYER = 1;
  const AI = 2;

  Arcade.registerGame({
    id: "connect4",
    title: "Connect 4",
    icon: "🔴",
    category: "Strategy",
    tagline: "Hit the target note to snipe your chosen column — pitch error drifts your disc left or right!",
    howToPlay: "Click any column (or use the highlighted Best Column), then play the target note! Exact/±1 st drops dead-on; ±2 st drifts 1 column in the direction you missed; 3 Perfects earn a Bonus Double-Turn!",
    createInstance(host) {
      let board = [];
      let selectedCol = 3;
      let running = false;
      let waitingForAi = false;
      let aiTimer = null;
      let targetNote = null;
      let score = 0;
      let perfectStreak = 0;
      let winningCells = [];
      let lastDropInfo = null;
      let rootEl = null;

      function createEmptyBoard() {
        return Array.from({ length: ROWS }, () => Array(COLS).fill(EMPTY));
      }

      function getOpenRow(col) {
        for (let r = ROWS - 1; r >= 0; r--) {
          if (board[r][col] === EMPTY) return r;
        }
        return -1;
      }

      function getAvailableCols() {
        const cols = [];
        for (let c = 0; c < COLS; c++) {
          if (getOpenRow(c) !== -1) cols.push(c);
        }
        return cols;
      }

      function findWinCells(piece) {
        const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (board[r][c] !== piece) continue;
            for (const [dr, dc] of dirs) {
              const cells = [[r, c]];
              for (let k = 1; k < 4; k++) {
                const nr = r + dr * k;
                const nc = c + dc * k;
                if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && board[nr][nc] === piece) {
                  cells.push([nr, nc]);
                }
              }
              if (cells.length === 4) return cells;
            }
          }
        }
        return [];
      }

      function scoreColumnHeuristic(col, piece) {
        const r = getOpenRow(col);
        if (r === -1) return -9999;
        board[r][col] = piece;
        if (findWinCells(piece).length === 4) {
          board[r][col] = EMPTY;
          return 1000;
        }
        // Check opponent immediate block
        const opp = piece === AI ? PLAYER : AI;
        board[r][col] = opp;
        const blocksOpp = findWinCells(opp).length === 4;
        board[r][col] = EMPTY;
        if (blocksOpp) return 500;

        // Favor center columns and adjacent friendly discs
        let val = (3 - Math.abs(3 - col)) * 12;
        const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
        for (const [dr, dc] of dirs) {
          for (const sign of [-1, 1]) {
            const nr = r + dr * sign;
            const nc = col + dc * sign;
            if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && board[nr][nc] === piece) {
              val += 18;
            }
          }
        }
        return val;
      }

      function chooseBestColumn(piece) {
        const avail = getAvailableCols();
        if (avail.length === 0) return -1;
        const diff = host.getDifficulty();
        if (piece === AI && diff === "easy" && Math.random() < 0.45) {
          return avail[Math.floor(Math.random() * avail.length)];
        }
        let bestCol = avail[0];
        let bestVal = -Infinity;
        avail.forEach(c => {
          const jitter = (piece === AI && diff === "normal") ? (Math.random() * 14) : (Math.random() * 2);
          const v = scoreColumnHeuristic(c, piece) + jitter;
          if (v > bestVal) {
            bestVal = v;
            bestCol = c;
          }
        });
        return bestCol;
      }

      function pickNearestOpenCol(desiredCol, driftDir) {
        const clamped = Math.max(0, Math.min(COLS - 1, desiredCol));
        if (getOpenRow(clamped) !== -1) return clamped;
        for (let offset = 1; offset < COLS; offset++) {
          const first = clamped + (driftDir >= 0 ? offset : -offset);
          const second = clamped - (driftDir >= 0 ? offset : -offset);
          if (first >= 0 && first < COLS && getOpenRow(first) !== -1) return first;
          if (second >= 0 && second < COLS && getOpenRow(second) !== -1) return second;
        }
        return -1;
      }

      function assignNextTarget(promptPrefix = "") {
        // Auto-suggest strongest open column if current column is full
        if (getOpenRow(selectedCol) === -1) {
          const rec = chooseBestColumn(PLAYER);
          if (rec !== -1) selectedCol = rec;
        }
        targetNote = host.pickTargetNote(targetNote ? targetNote.midi : null);
        const prefix = promptPrefix || `Aim Column ${selectedCol + 1}`;
        host.setTargetNote(targetNote, `${prefix} — Play note to drop!`);
      }

      function render() {
        if (!rootEl) return;
        const winSet = new Set(winningCells.map(([r, c]) => `${r},${c}`));
        const bestSuggested = running && !waitingForAi ? chooseBestColumn(PLAYER) : -1;

        let selectorHtml = `<div class="c4-col-selectors">`;
        for (let c = 0; c < COLS; c++) {
          const isFull = getOpenRow(c) === -1;
          const isSel = c === selectedCol;
          const isRec = c === bestSuggested && !isSel;
          selectorHtml += `<button type="button" class="c4-col-btn${isSel ? " is-selected" : ""}${isRec ? " is-recommended" : ""}" data-col="${c}" ${isFull ? "disabled" : ""} title="Aim at Column ${c + 1}${isRec ? ' (Coach Suggested)' : ''}">${isSel ? "▼" : (c + 1)}</button>`;
        }
        selectorHtml += `</div>`;

        let gridHtml = `<div class="c4-board">`;
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const cell = board[r][c];
            const isWin = winSet.has(`${r},${c}`);
            const isLast = lastDropInfo && lastDropInfo.r === r && lastDropInfo.c === c;
            const cls = cell === PLAYER ? "disc-player" : (cell === AI ? "disc-ai" : "disc-empty");
            gridHtml += `<div class="c4-cell${c === selectedCol && running && !waitingForAi ? " is-aimed-col" : ""}" data-col="${c}"><div class="c4-disc ${cls}${isWin ? " is-win" : ""}${isLast ? " is-last-drop" : ""}"></div></div>`;
          }
        }
        gridHtml += `</div>`;

        const powerDots = [0, 1, 2].map(i => `<span class="c4-power-dot${i < perfectStreak ? " is-lit" : ""}"></span>`).join("");

        rootEl.innerHTML = `
          <div class="c4-wrapper">
            <div class="c4-meta-bar">
              <span>🔴 You vs 🟡 AI</span>
              <span class="c4-power-meter" title="3 Perfect notes in a row grant a Bonus Double-Turn!">⚡ Power Drop: ${powerDots}</span>
              <span>Aim: <strong>Col ${selectedCol + 1}</strong> (←/→ or click)</span>
            </div>
            ${selectorHtml}
            ${gridHtml}
          </div>
        `;

        rootEl.querySelectorAll("[data-col]").forEach(el => {
          el.addEventListener("click", () => {
            if (!running || waitingForAi) return;
            const col = parseInt(el.dataset.col, 10);
            if (!isNaN(col) && getOpenRow(col) !== -1) {
              selectedCol = col;
              if (targetNote) {
                host.setTargetNote(targetNote, `Aim Column ${selectedCol + 1} — Play note to drop!`);
              }
              render();
            }
          });
        });
      }

      function scheduleAiTurn() {
        waitingForAi = true;
        render();
        aiTimer = setTimeout(() => {
          aiTimer = null;
          if (!running) return;
          const aiCol = chooseBestColumn(AI);
          if (aiCol === -1) {
            running = false;
            host.endGame({ won: false, score, summary: "It's a draw! Every column is full." });
            return;
          }
          const aiRow = getOpenRow(aiCol);
          board[aiRow][aiCol] = AI;
          lastDropInfo = { r: aiRow, c: aiCol };
          host.playSfx("bounce");

          const aiWin = findWinCells(AI);
          if (aiWin.length === 4) {
            winningCells = aiWin;
            running = false;
            waitingForAi = false;
            render();
            host.endGame({ won: false, score, summary: "AI connected 4! Nail closer notes to snipe winning blocks." });
            return;
          }
          if (getAvailableCols().length === 0) {
            running = false;
            waitingForAi = false;
            render();
            host.endGame({ won: false, score, summary: "Board full — Draw match!" });
            return;
          }

          waitingForAi = false;
          // Auto-select smart column suggestion if previous column filled up
          if (getOpenRow(selectedCol) === -1) {
            selectedCol = chooseBestColumn(PLAYER);
          }
          assignNextTarget(`Aim Column ${selectedCol + 1}`);
          host.updateScore({ score, statusText: `AI dropped in Col ${aiCol + 1}. Your turn — aim & play the target note!` });
          render();
        }, 420);
      }

      return {
        mount(stageEl) {
          rootEl = stageEl;
          board = createEmptyBoard();
          selectedCol = 3;
          render();
        },
        start() {
          if (aiTimer) clearTimeout(aiTimer);
          board = createEmptyBoard();
          selectedCol = 3;
          running = true;
          waitingForAi = false;
          score = 0;
          perfectStreak = 0;
          winningCells = [];
          lastDropInfo = null;
          assignNextTarget("Aim Column 4");
          host.updateScore({ score: 0, streak: 0, statusText: "Choose a column & play the target note to drop your disc!" });
          render();
        },
        stop() {
          running = false;
          waitingForAi = false;
          if (aiTimer) {
            clearTimeout(aiTimer);
            aiTimer = null;
          }
        },
        unmount() {
          this.stop();
          rootEl = null;
        },
        onKeyDown(e) {
          if (!running || waitingForAi) return;
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            selectedCol = Math.max(0, selectedCol - 1);
            render();
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            selectedCol = Math.min(COLS - 1, selectedCol + 1);
            render();
          }
        },
        onNoteInput(noteEvent) {
          if (!running || waitingForAi || !targetNote) return;
          const prox = host.evaluateNote(noteEvent.midi, targetNote.midi);

          // Proximity determines how accurately the disc lands in the aimed column!
          const driftSign = prox.semitoneDelta < 0 ? -1 : (prox.semitoneDelta > 0 ? 1 : 0);
          let driftCols = 0;
          let bonusTurn = false;
          let moveFeedback = "";

          if (prox.grade === "PERFECT") {
            driftCols = 0;
            perfectStreak++;
            score += 120;
            host.playSfx("perfect");
            if (perfectStreak >= 3) {
              bonusTurn = true;
              perfectStreak = 0;
              score += 150;
              moveFeedback = `⚡ POWER DROP! 3 Perfects in a row — Bonus Extra Turn!`;
            } else {
              moveFeedback = `🎯 Bullseye drop into Col ${selectedCol + 1}!`;
            }
          } else if (prox.grade === "GREAT" || prox.grade === "OCTAVE") {
            driftCols = 0;
            perfectStreak = 0;
            score += 85;
            host.playSfx("drop");
            moveFeedback = `✨ Clean drop right into Col ${selectedCol + 1}!`;
          } else if (prox.grade === "GOOD") {
            driftCols = driftSign * 1;
            perfectStreak = 0;
            score += 50;
            host.playSfx("drop");
          } else if (prox.grade === "FAIR") {
            driftCols = driftSign * 2;
            perfectStreak = 0;
            score += 20;
            host.playSfx("miss");
          } else {
            // WEAK / MISS: wild deflection or slip!
            perfectStreak = 0;
            host.playSfx("miss");
            const avail = getAvailableCols();
            const farCols = avail.filter(c => Math.abs(c - selectedCol) >= 2);
            const pool = farCols.length > 0 ? farCols : avail;
            const wildCol = pool[Math.floor(Math.random() * pool.length)];
            driftCols = wildCol - selectedCol;
          }

          const finalCol = pickNearestOpenCol(selectedCol + driftCols, driftSign);
          if (finalCol === -1) {
            running = false;
            host.endGame({ won: false, score, summary: "Board full — Draw!" });
            return;
          }

          const row = getOpenRow(finalCol);
          board[row][finalCol] = PLAYER;
          lastDropInfo = { r: row, c: finalCol };

          if (!moveFeedback) {
            const drifted = finalCol !== selectedCol;
            moveFeedback = drifted
              ? `Disc drifted ${prox.semitoneDelta < 0 ? "left (too low)" : "right (too high)"} into Col ${finalCol + 1}!`
              : `Dropped into Col ${finalCol + 1}!`;
          }

          const playerWin = findWinCells(PLAYER);
          if (playerWin.length === 4) {
            winningCells = playerWin;
            score += 500;
            running = false;
            render();
            host.updateScore({ score, statusText: "🏆 Connect 4! You won!" });
            host.endGame({ won: true, score, summary: "You connected 4 in a row with musical precision!" });
            return;
          }

          if (getAvailableCols().length === 0) {
            running = false;
            render();
            host.endGame({ won: false, score, summary: "Board full — Draw match!" });
            return;
          }

          if (bonusTurn) {
            assignNextTarget(`⚡ BONUS TURN — Col ${selectedCol + 1}`);
            host.updateScore({ score, statusText: moveFeedback });
            render();
          } else {
            host.updateScore({ score, statusText: `${moveFeedback} AI thinking...` });
            scheduleAiTurn();
          }
        }
      };
    }
  });
})(window.PianoArcade);
