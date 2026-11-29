// ============================================================================
// PIANO ARCADE GAME PLUGIN: PING PONG (Pitch-Proximity Rally & Power Smash)
// ============================================================================

(function (Arcade) {
  if (!Arcade || typeof Arcade.registerGame !== "function") return;

  const W = 600;
  const H = 370;
  const PADDLE_W = 12;
  const PADDLE_H = 74;
  const BALL_R = 8;
  const WIN_POINTS = 7;

  Arcade.registerGame({
    id: "pong",
    title: "Ping Pong",
    icon: "🏓",
    category: "Action",
    tagline: "Play the target note as the ball approaches — exact pitch locks on and launches a golden Power Smash!",
    howToPlay: "Each incoming ball shows a target note. Hit the exact note to snap your paddle onto the ball for a fast golden Power Smash; close notes give steady returns; far notes miss wide!",
    createInstance(host) {
      let canvas = null;
      let ctx = null;
      let rafId = null;
      let lastTime = 0;
      let running = false;

      let playerY = H / 2;
      let targetPlayerY = H / 2;
      let aiY = H / 2;
      let ball = { x: W / 2, y: H / 2, vx: -220, vy: 95, speed: 240, isPower: false, trail: [] };
      let playerPts = 0;
      let aiPts = 0;
      let rally = 0;
      let score = 0;
      let targetNote = null;
      let volleyQuality = 0.0;
      let hasLockedVolley = false;
      let impactFlash = 0;
      let lastVolleyMsg = "Play the target note to intercept!";

      function getDiffSettings() {
        const d = host.getDifficulty();
        if (d === "easy") return { baseSpeed: 195, aiSpeed: 185, aiErr: 22 };
        if (d === "hard") return { baseSpeed: 285, aiSpeed: 300, aiErr: 6 };
        return { baseSpeed: 235, aiSpeed: 235, aiErr: 13 };
      }

      function predictBallInterceptY() {
        // Analytical reflection prediction of where the ball will cross player paddle X
        const paddleX = 28 + PADDLE_W + BALL_R;
        if (ball.vx >= 0) return H / 2;
        const timeToReach = Math.max(0, (ball.x - paddleX) / Math.abs(ball.vx));
        let simY = ball.y + ball.vy * timeToReach;
        const minY = BALL_R;
        const maxY = H - BALL_R;
        const span = maxY - minY;
        while (simY < minY || simY > maxY) {
          if (simY < minY) simY = minY + (minY - simY);
          if (simY > maxY) simY = maxY - (simY - maxY);
          if (span <= 0) break;
        }
        return Math.max(PADDLE_H / 2, Math.min(H - PADDLE_H / 2, simY));
      }

      function assignVolleyTarget() {
        targetNote = host.pickTargetNote(targetNote ? targetNote.midi : null);
        hasLockedVolley = false;
        volleyQuality = 0.0;
        host.setTargetNote(targetNote, `Incoming ball! Hit ${targetNote.pitch} to return!`);
      }

      function serveBall(towardsPlayer = true) {
        const cfg = getDiffSettings();
        const angle = (Math.random() * 0.7 - 0.35);
        const dir = towardsPlayer ? -1 : 1;
        ball.x = W / 2;
        ball.y = H / 2 + (Math.random() * 100 - 50);
        ball.speed = cfg.baseSpeed;
        ball.vx = Math.cos(angle) * ball.speed * dir;
        ball.vy = Math.sin(angle) * ball.speed;
        ball.isPower = false;
        ball.trail = [];
        rally = 0;
        if (towardsPlayer) {
          assignVolleyTarget();
        }
      }

      function update(dt) {
        if (!running) return;
        const cfg = getDiffSettings();

        // Smooth paddle motion toward locked target Y
        const paddleFollowRate = hasLockedVolley ? 13 : 5;
        playerY += (targetPlayerY - playerY) * Math.min(1, dt * paddleFollowRate);
        playerY = Math.max(PADDLE_H / 2 + 4, Math.min(H - PADDLE_H / 2 - 4, playerY));

        // AI paddle tracks ball smoothly with difficulty-tuned precision
        const aiDesired = ball.vx > 0 ? (ball.y + Math.sin(performance.now() / 420) * cfg.aiErr) : (H / 2);
        const aiDiff = aiDesired - aiY;
        const maxAiStep = cfg.aiSpeed * dt;
        aiY += Math.max(-maxAiStep, Math.min(maxAiStep, aiDiff));
        aiY = Math.max(PADDLE_H / 2 + 4, Math.min(H - PADDLE_H / 2 - 4, aiY));

        // Ball trail
        ball.trail.push({ x: ball.x, y: ball.y, power: ball.isPower });
        if (ball.trail.length > 10) ball.trail.shift();

        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;

        if (impactFlash > 0) impactFlash = Math.max(0, impactFlash - dt * 3);

        // Top / bottom wall bounce
        if (ball.y - BALL_R < 0) {
          ball.y = BALL_R;
          ball.vy = Math.abs(ball.vy);
        } else if (ball.y + BALL_R > H) {
          ball.y = H - BALL_R;
          ball.vy = -Math.abs(ball.vy);
        }

        // Player paddle collision (Left side)
        const pRight = 28 + PADDLE_W;
        if (ball.vx < 0 && ball.x - BALL_R <= pRight && ball.x + BALL_R >= 24) {
          if (Math.abs(ball.y - playerY) <= PADDLE_H / 2 + BALL_R + 2) {
            ball.x = pRight + BALL_R;
            rally++;
            const isSmash = volleyQuality >= 0.95;
            const speedBoost = isSmash ? 1.28 : (volleyQuality >= 0.7 ? 1.1 : 0.96);
            ball.speed = Math.min(460, Math.max(cfg.baseSpeed * 0.9, ball.speed * speedBoost));
            ball.isPower = isSmash;

            // Aim away from AI on high-quality hits!
            const aimY = isSmash ? (aiY > H / 2 ? 42 : H - 42) : (ball.y + (ball.y - playerY) * 2.2);
            const relAngle = Math.max(-0.78, Math.min(0.78, Math.atan2(aimY - ball.y, W - pRight) * 1.4));
            ball.vx = Math.cos(relAngle) * ball.speed;
            ball.vy = Math.sin(relAngle) * ball.speed;
            impactFlash = 1;

            const ptsGain = isSmash ? 80 : (volleyQuality >= 0.6 ? 45 : 20);
            score += ptsGain;
            host.playSfx(isSmash ? "perfect" : "bounce");
            lastVolleyMsg = isSmash
              ? `⚡ POWER SMASH! (+${ptsGain} pts · Rally ${rally})`
              : `🏓 Returned! (+${ptsGain} pts · Rally ${rally})`;
            host.updateScore({ score, statusText: `${playerPts} – ${aiPts} | ${lastVolleyMsg}` });
          }
        }

        // AI paddle collision (Right side)
        const aiLeft = W - 28 - PADDLE_W;
        if (ball.vx > 0 && ball.x + BALL_R >= aiLeft && ball.x - BALL_R <= W - 24) {
          if (Math.abs(ball.y - aiY) <= PADDLE_H / 2 + BALL_R) {
            ball.x = aiLeft - BALL_R;
            ball.isPower = false;
            const rel = (ball.y - aiY) / (PADDLE_H / 2);
            const bounceAngle = rel * 0.68;
            ball.speed = Math.min(410, ball.speed * 1.03);
            ball.vx = -Math.cos(bounceAngle) * ball.speed;
            ball.vy = Math.sin(bounceAngle) * ball.speed;
            host.playSfx("bounce");
            assignVolleyTarget();
          }
        }

        // Scoring check
        if (ball.x < -BALL_R * 2) {
          aiPts++;
          host.playSfx("miss");
          lastVolleyMsg = `AI scored! (${playerPts} – ${aiPts})`;
          host.updateScore({ score, statusText: lastVolleyMsg });
          if (aiPts >= WIN_POINTS) {
            running = false;
            host.endGame({ won: false, score, summary: `AI won ${aiPts}–${playerPts}. Closer notes snap your paddle right onto the ball!` });
            return;
          }
          serveBall(true);
        } else if (ball.x > W + BALL_R * 2) {
          playerPts++;
          score += 150;
          host.playSfx("lineclear");
          lastVolleyMsg = `🏆 POINT YOU! (${playerPts} – ${aiPts})`;
          host.updateScore({ score, statusText: lastVolleyMsg });
          if (playerPts >= WIN_POINTS) {
            running = false;
            score += 300;
            host.endGame({ won: true, score, summary: `You defeated the AI ${playerPts}–${aiPts} with sharp musical reflexes!` });
            return;
          }
          serveBall(true);
        }
      }

      function draw() {
        if (!ctx) return;
        // Court background
        ctx.fillStyle = "#090f1e";
        ctx.fillRect(0, 0, W, H);

        // Center dashed net
        ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(W / 2, 12);
        ctx.lineTo(W / 2, H - 12);
        ctx.stroke();
        ctx.setLineDash([]);

        // Big score watermark
        ctx.fillStyle = "rgba(148, 163, 184, 0.22)";
        ctx.font = "900 44px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.fillText(String(playerPts), W * 0.34, 58);
        ctx.fillText(String(aiPts), W * 0.66, 58);

        // Incoming intercept sweet-spot indicator when ball moves toward player
        if (running && ball.vx < 0) {
          const interceptY = predictBallInterceptY();
          ctx.strokeStyle = hasLockedVolley ? "rgba(16, 185, 129, 0.45)" : "rgba(245, 158, 11, 0.5)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(28 + PADDLE_W + 4, interceptY, 12, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Player paddle (Left)
        ctx.fillStyle = impactFlash > 0 ? "#fbbf24" : (hasLockedVolley && volleyQuality >= 0.8 ? "#10b981" : "#38bdf8");
        ctx.fillRect(28, playerY - PADDLE_H / 2, PADDLE_W, PADDLE_H);

        // AI paddle (Right)
        ctx.fillStyle = "#f43f5e";
        ctx.fillRect(W - 28 - PADDLE_W, aiY - PADDLE_H / 2, PADDLE_W, PADDLE_H);

        // Ball trail
        ball.trail.forEach((pt, idx) => {
          const alpha = (idx + 1) / (ball.trail.length + 2) * 0.45;
          ctx.fillStyle = pt.power ? `rgba(251, 191, 36, ${alpha})` : `rgba(56, 189, 248, ${alpha})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, BALL_R * (0.45 + idx * 0.05), 0, Math.PI * 2);
          ctx.fill();
        });

        // Ball
        ctx.fillStyle = ball.isPower ? "#fbbf24" : "#f8fafc";
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
        ctx.fill();

        // Bottom caption
        ctx.fillStyle = "#94a3b8";
        ctx.font = "600 12px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`First to ${WIN_POINTS} wins · ${lastVolleyMsg}`, W / 2, H - 10);
      }

      function loop(now) {
        if (!running) {
          draw();
          return;
        }
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        update(dt);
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
          draw();
        },
        start() {
          if (rafId) cancelAnimationFrame(rafId);
          playerPts = 0;
          aiPts = 0;
          score = 0;
          rally = 0;
          playerY = H / 2;
          targetPlayerY = H / 2;
          aiY = H / 2;
          running = true;
          serveBall(true);
          host.updateScore({ score: 0, streak: 0, statusText: "0 – 0 | Play the target note to intercept the ball!" });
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
        onNoteInput(noteEvent) {
          if (!running || !targetNote) return;
          const prox = host.evaluateNote(noteEvent.midi, targetNote.midi);
          const interceptY = predictBallInterceptY();

          // Pitch proximity directly controls paddle lock-on precision & return shot quality!
          // Too high -> paddle overshoots upward (-Y); too low -> overshoots downward (+Y).
          const dirSign = prox.semitoneDelta > 0 ? -1 : (prox.semitoneDelta < 0 ? 1 : 0);
          let missOffsetPx = 0;
          if (prox.grade === "PERFECT") {
            missOffsetPx = 0;
            lastVolleyMsg = "⚡ PERFECT LOCK! Golden Power Smash armed!";
          } else if (prox.grade === "GREAT" || prox.grade === "OCTAVE") {
            missOffsetPx = dirSign * 10;
            lastVolleyMsg = "✨ Clean lock-on — ready to return!";
          } else if (prox.grade === "GOOD") {
            missOffsetPx = dirSign * 26;
            lastVolleyMsg = "👍 Edge catch — soft return!";
          } else if (prox.grade === "FAIR") {
            missOffsetPx = dirSign * 56;
            lastVolleyMsg = "🤏 Off-target lunge — adjust pitch!";
          } else {
            missOffsetPx = dirSign * 115;
            lastVolleyMsg = "❌ Way off pitch — paddle swung wide!";
          }

          targetPlayerY = Math.max(PADDLE_H / 2 + 4, Math.min(H - PADDLE_H / 2 - 4, interceptY + missOffsetPx));
          volleyQuality = prox.quality;
          hasLockedVolley = true;
          host.updateScore({ score, statusText: `${playerPts} – ${aiPts} | ${lastVolleyMsg}` });
        }
      };
    }
  });
})(window.PianoArcade);
