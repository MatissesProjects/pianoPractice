// ============================================================================
// VOCAL STUDIO — HIGH-DPI CANVAS VISUALIZERS
// 1. 60 FPS Scrolling Pitch Ribbon + Dynamic Novice-to-Pro Corridor + Melody Lane
// 2. Precision Cents Meter Gauge (-50c..+50c) with tier corridors
// 3. Hold-Lock Ring & Live Input Level / Noise Gate Bar
// ============================================================================

(function (root, factory) {
  const theory = (typeof module === "object" && module.exports)
    ? require("./vocal-theory.js")
    : (root.VocalStudioModules && root.VocalStudioModules.VocalTheory);
  const api = factory(theory);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (typeof window !== "undefined") {
    window.VocalStudioModules = window.VocalStudioModules || {};
    window.VocalStudioModules.VocalVisualizer = api;
  } else if (root) {
    root.VocalStudioModules = root.VocalStudioModules || {};
    root.VocalStudioModules.VocalVisualizer = api;
  }
})(typeof self !== "undefined" ? self : this, function (VocalTheory) {

  function syncCanvasDpr(canvas, fallbackW, fallbackH) {
    if (!canvas) return null;
    const dpr = (typeof window !== "undefined" && window.devicePixelRatio) ? Math.min(2, window.devicePixelRatio) : 1;
    const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
    const cssW = Math.max(200, Math.round((rect && rect.width) || fallbackW || 720));
    const cssH = Math.max(80, Math.round((rect && rect.height) || fallbackH || 260));
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: cssW, h: cssH };
  }

  function zoneColor(zone) {
    if (zone === "perfect") return "#34d399";
    if (zone === "in_bounds") return "#38bdf8";
    if (zone === "close") return "#fbbf24";
    if (zone === "off") return "#f87171";
    return "#38bdf8";
  }

  /**
   * Renders the 60 FPS Scrolling Pitch Ribbon + Optional Target Corridor & Scrolling Melody Blocks.
   */
  function renderPitchRibbon(canvas, opts = {}) {
    const surface = syncCanvasDpr(canvas, 760, 270);
    if (!surface) return;
    const { ctx, w, h } = surface;

    const nowMs = opts.nowMs || Date.now();
    const trace = Array.isArray(opts.trace) ? opts.trace : []; // [{ timeMs, rawMidi, centerMidi, zone }]
    const targetMidi = typeof opts.targetMidi === "number" ? opts.targetMidi : null;
    const bounds = opts.bounds || { perfectCents: 18, inBoundsCents: 35, closeCents: 60 };
    const melodyBlocks = Array.isArray(opts.melodyBlocks) ? opts.melodyBlocks : null;
    const currentBeat = typeof opts.currentBeat === "number" ? opts.currentBeat : 0;
    const bpm = opts.bpm || 96;
    const showCenterLine = opts.showCenterLine !== false;

    const minMidi = typeof opts.viewMinMidi === "number" ? opts.viewMinMidi : 48;
    const maxMidi = typeof opts.viewMaxMidi === "number" ? opts.viewMaxMidi : 72;
    const spanMidi = Math.max(8, maxMidi - minMidi);

    const leftPad = 48;
    const rightPad = 14;
    const topPad = 14;
    const botPad = 14;
    const plotW = w - leftPad - rightPad;
    const plotH = h - topPad - botPad;

    const playheadX = melodyBlocks ? leftPad + plotW * 0.34 : leftPad + plotW * 0.86;
    const msWindowPast = melodyBlocks ? 2800 : 5200;
    const pxPerMs = (playheadX - leftPad) / msWindowPast;
    const msPerBeat = 60000 / Math.max(40, bpm);

    const midiToY = (m) => topPad + (1 - (m - minMidi) / spanMidi) * plotH;

    // Background
    ctx.fillStyle = "#080e1c";
    ctx.fillRect(0, 0, w, h);

    // Piano-roll semitone lanes
    const loInt = Math.floor(minMidi);
    const hiInt = Math.ceil(maxMidi);
    const blackPCs = new Set([1, 3, 6, 8, 10]);

    for (let m = loInt; m <= hiInt; m++) {
      const yTop = midiToY(m + 0.5);
      const yBot = midiToY(m - 0.5);
      const pc = ((m % 12) + 12) % 12;

      if (blackPCs.has(pc)) {
        ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
        ctx.fillRect(leftPad, yTop, plotW, yBot - yTop);
      }

      const yCenter = midiToY(m);
      ctx.strokeStyle = pc === 0 ? "rgba(56, 189, 248, 0.25)" : "rgba(51, 65, 85, 0.35)";
      ctx.lineWidth = pc === 0 ? 1.2 : 0.8;
      ctx.beginPath();
      ctx.moveTo(leftPad, yCenter);
      ctx.lineTo(w - rightPad, yCenter);
      ctx.stroke();

      // Label C notes and every white key if zoomed in enough
      if (pc === 0 || (spanMidi <= 18 && !blackPCs.has(pc)) || (targetMidi !== null && Math.round(targetMidi) === m)) {
        ctx.fillStyle = (targetMidi !== null && Math.round(targetMidi) === m) ? "#34d399" : (pc === 0 ? "#7dd3fc" : "#64748b");
        ctx.font = (targetMidi !== null && Math.round(targetMidi) === m) ? "700 11px sans-serif" : "600 10px sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(VocalTheory.midiToPitch(m), leftPad - 7, yCenter);
      }
    }

    // Dynamic Novice -> Pro Shaded Target Corridor (when a single target note is active)
    if (targetMidi !== null) {
      const drawBand = (centsRadius, fill) => {
        const semi = centsRadius / 100;
        const y1 = midiToY(targetMidi + semi);
        const y2 = midiToY(targetMidi - semi);
        ctx.fillStyle = fill;
        ctx.fillRect(leftPad, y1, plotW, Math.max(2, y2 - y1));
      };
      drawBand(bounds.closeCents || 60, "rgba(251, 191, 36, 0.08)");
      drawBand(bounds.inBoundsCents || 35, "rgba(56, 189, 248, 0.16)");
      drawBand(bounds.perfectCents || 18, "rgba(52, 211, 153, 0.24)");

      // Center target dashed line
      const yT = midiToY(targetMidi);
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(leftPad, yT);
      ctx.lineTo(w - rightPad, yT);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Scrolling Melody Blocks (Song Sing-Along / Guided Warmup lane)
    if (melodyBlocks && melodyBlocks.length) {
      const pxPerBeat = msPerBeat * pxPerMs;
      const bandHalfPx = Math.max(6, ((bounds.inBoundsCents || 35) / 100) * (plotH / spanMidi));

      for (let i = 0; i < melodyBlocks.length; i++) {
        const b = melodyBlocks[i];
        const xStart = playheadX + (b.onsetBeat - currentBeat) * pxPerBeat;
        const blockW = Math.max(10, b.beats * pxPerBeat - 3);
        if (xStart + blockW < leftPad || xStart > w - rightPad) continue;

        const yMid = midiToY(b.midi);
        const isActive = currentBeat >= b.onsetBeat && currentBeat < b.endBeat;
        const isPast = currentBeat >= b.endBeat;

        ctx.fillStyle = isActive
          ? "rgba(52, 211, 153, 0.34)"
          : (isPast ? "rgba(100, 116, 139, 0.25)" : "rgba(56, 189, 248, 0.24)");
        ctx.strokeStyle = isActive ? "#34d399" : (isPast ? "#64748b" : "#38bdf8");
        ctx.lineWidth = isActive ? 2 : 1.2;

        ctx.beginPath();
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(xStart, yMid - bandHalfPx, blockW, bandHalfPx * 2, 5);
        } else {
          ctx.rect(xStart, yMid - bandHalfPx, blockW, bandHalfPx * 2);
        }
        ctx.fill();
        ctx.stroke();

        // Label with lyric or pitch (+ climax star on melodic high points)
        const climaxStar = b.isClimax ? "★ " : "";
        const label = b.lyric ? `${climaxStar}${b.lyric} (${b.pitch})` : `${climaxStar}${b.pitch}`;
        ctx.fillStyle = isActive ? "#ecfdf5" : (b.isClimax ? "#fde68a" : "#e2e8f0");
        ctx.font = "700 10.5px sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(label, Math.max(leftPad + 2, xStart + 5), yMid);
      }
    }

    // Playhead vertical line
    ctx.strokeStyle = "rgba(248, 250, 252, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(playheadX, topPad);
    ctx.lineTo(playheadX, h - botPad);
    ctx.stroke();

    // Draw Vocal Pitch Trace (Raw curve + optional Vibrato Center curve)
    if (trace.length > 1) {
      // Smooth pitch-center ribbon first (subtle white/purple)
      if (showCenterLine) {
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = "rgba(192, 132, 252, 0.65)";
        ctx.beginPath();
        let started = false;
        for (let i = 0; i < trace.length; i++) {
          const pt = trace[i];
          if (!pt.voiced || pt.centerMidi === null) {
            started = false;
            continue;
          }
          const x = playheadX - (nowMs - pt.timeMs) * pxPerMs;
          if (x < leftPad) continue;
          const y = midiToY(pt.centerMidi);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      }

      // Raw live pitch curve segmented by accuracy color & loudness-reactive dynamic thickness
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let i = 1; i < trace.length; i++) {
        const a = trace[i - 1];
        const b = trace[i];
        if (!a.voiced || !b.voiced || a.rawMidi === null || b.rawMidi === null) continue;
        if ((b.timeMs - a.timeMs) > 160 || Math.abs(b.rawMidi - a.rawMidi) > 6) continue;
        const x1 = playheadX - (nowMs - a.timeMs) * pxPerMs;
        const x2 = playheadX - (nowMs - b.timeMs) * pxPerMs;
        if (x2 < leftPad) continue;
        const rmsBoost = typeof b.rms === "number" ? Math.min(3.5, b.rms * 16) : 0;
        ctx.lineWidth = 2.4 + rmsBoost;
        ctx.strokeStyle = zoneColor(b.zone);
        ctx.beginPath();
        ctx.moveTo(Math.max(leftPad, x1), midiToY(a.rawMidi));
        ctx.lineTo(x2, midiToY(b.rawMidi));
        ctx.stroke();
      }

      // Glowing active pitch dot at playhead
      const last = trace[trace.length - 1];
      if (last && last.voiced && last.rawMidi !== null && (nowMs - last.timeMs) < 160) {
        const yDot = midiToY(last.rawMidi);
        const col = zoneColor(last.zone);
        const dotR = 5.2 + (typeof last.rms === "number" ? Math.min(3, last.rms * 14) : 0);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(playheadX, yDot, dotR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }

    // Optional Count-In Overlay Banner
    if (opts.countInLabel) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
      const boxW = 190;
      const boxH = 54;
      const bx = (w - boxW) / 2;
      const by = (h - boxH) / 2;
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") ctx.roundRect(bx, by, boxW, boxH, 12);
      else ctx.rect(bx, by, boxW, boxH);
      ctx.fill();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.font = "900 22px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(opts.countInLabel), w / 2, h / 2);
    }
  }

  /**
   * Renders the Precision Cents Meter Gauge (-50c to +50c) with dynamic Novice->Pro corridor shading.
   */
  function renderCentsGauge(canvas, opts = {}) {
    const surface = syncCanvasDpr(canvas, 340, 86);
    if (!surface) return;
    const { ctx, w, h } = surface;

    const voiced = Boolean(opts.voiced);
    const cents = typeof opts.cents === "number" && isFinite(opts.cents) ? opts.cents : 0;
    const zone = opts.zone || "silent";
    const bounds = opts.bounds || { perfectCents: 18, inBoundsCents: 35, closeCents: 60 };

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#0b1222";
    ctx.fillRect(0, 0, w, h);

    const padX = 24;
    const trackY = 36;
    const trackH = 18;
    const trackW = w - padX * 2;
    const maxScale = 50; // -50c to +50c

    const centsToX = (c) => {
      const clamped = Math.max(-maxScale, Math.min(maxScale, c));
      return padX + ((clamped + maxScale) / (maxScale * 2)) * trackW;
    };

    // Base track
    ctx.fillStyle = "#16223a";
    ctx.fillRect(padX, trackY, trackW, trackH);

    // Shaded close, in-bounds, and perfect corridors
    const drawZone = (radius, color) => {
      const x1 = centsToX(-radius);
      const x2 = centsToX(radius);
      ctx.fillStyle = color;
      ctx.fillRect(x1, trackY, x2 - x1, trackH);
    };
    drawZone(Math.min(maxScale, bounds.closeCents || 50), "rgba(251, 191, 36, 0.22)");
    drawZone(Math.min(maxScale, bounds.inBoundsCents || 35), "rgba(56, 189, 248, 0.32)");
    drawZone(Math.min(maxScale, bounds.perfectCents || 18), "rgba(52, 211, 153, 0.45)");

    // Tick marks (-50, -25, 0, +25, +50)
    const ticks = [-50, -25, -10, 0, 10, 25, 50];
    ticks.forEach(t => {
      const x = centsToX(t);
      const isMajor = t === 0 || Math.abs(t) === 25 || Math.abs(t) === 50;
      ctx.strokeStyle = t === 0 ? "#34d399" : "rgba(148, 163, 184, 0.45)";
      ctx.lineWidth = t === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, trackY - (isMajor ? 6 : 3));
      ctx.lineTo(x, trackY + trackH + (isMajor ? 6 : 3));
      ctx.stroke();

      if (isMajor) {
        ctx.fillStyle = t === 0 ? "#6ee7b7" : "#94a3b8";
        ctx.font = "700 10px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(t === 0 ? "0¢" : `${t > 0 ? "+" : ""}${t}`, x, trackY + trackH + 10);
      }
    });

    // Labels Flat / Sharp
    ctx.fillStyle = "#94a3b8";
    ctx.font = "700 10px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("♭ FLAT", padX, 8);
    ctx.textAlign = "right";
    ctx.fillText("SHARP ♯", w - padX, 8);

    // Live Needle
    if (voiced) {
      const nx = centsToX(cents);
      const col = zoneColor(zone);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(nx, trackY - 9);
      ctx.lineTo(nx - 6, trackY - 19);
      ctx.lineTo(nx + 6, trackY - 19);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(nx, trackY - 6);
      ctx.lineTo(nx, trackY + trackH + 4);
      ctx.stroke();
    }
  }

  /**
   * Renders the circular Hold-Lock Progress Ring (0..1).
   */
  function renderHoldRing(canvas, progress = 0, locked = false) {
    const surface = syncCanvasDpr(canvas, 88, 88);
    if (!surface) return;
    const { ctx, w, h } = surface;
    const cx = w / 2;
    const cy = h / 2;
    const r = Math.min(w, h) / 2 - 8;

    ctx.clearRect(0, 0, w, h);

    // Background ring
    ctx.strokeStyle = "rgba(51, 65, 85, 0.6)";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // Progress arc
    const clamped = Math.max(0, Math.min(1, progress));
    if (clamped > 0) {
      ctx.strokeStyle = locked ? "#34d399" : "#38bdf8";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + clamped * Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = locked ? "#6ee7b7" : "#f8fafc";
    ctx.font = "800 15px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(locked ? "LOCK!" : `${Math.round(clamped * 100)}%`, cx, cy);
  }

  /**
   * Renders a 6-Axis Vocal Expression & Emotion Radar Chart.
   */
  function renderExpressionRadar(canvas, pillars = {}) {
    const surface = syncCanvasDpr(canvas, 290, 230);
    if (!surface) return;
    const { ctx, w, h } = surface;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#0b1222";
    ctx.fillRect(0, 0, w, h);

    const axes = [
      { key: "emotion", label: "Emotion", color: "#f472b6" },
      { key: "pitch", label: "Pitch", color: "#34d399" },
      { key: "dynamics", label: "Dynamics", color: "#38bdf8" },
      { key: "tone", label: "Tone", color: "#fbbf24" },
      { key: "nuance", label: "Nuance", color: "#c084fc" },
      { key: "timing", label: "Timing", color: "#60a5fa" }
    ];

    const cx = w / 2;
    const cy = h / 2 + 4;
    const maxR = Math.min(w * 0.34, h * 0.36);

    // Concentric hexagon guide rings (25%, 50%, 75%, 100%)
    [0.25, 0.5, 0.75, 1.0].forEach(frac => {
      ctx.strokeStyle = frac === 1 ? "rgba(100, 116, 139, 0.55)" : "rgba(51, 65, 85, 0.45)";
      ctx.lineWidth = frac === 1 ? 1.2 : 0.9;
      ctx.beginPath();
      for (let i = 0; i < axes.length; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI * 2) / axes.length;
        const x = cx + Math.cos(ang) * maxR * frac;
        const y = cy + Math.sin(ang) * maxR * frac;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    });

    // Spokes & Labels
    axes.forEach((ax, i) => {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / axes.length;
      const xEnd = cx + Math.cos(ang) * maxR;
      const yEnd = cy + Math.sin(ang) * maxR;
      ctx.strokeStyle = "rgba(71, 85, 105, 0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(xEnd, yEnd);
      ctx.stroke();

      const val = Math.max(0, Math.min(100, Math.round(Number(pillars[ax.key]) || 0)));
      const lx = cx + Math.cos(ang) * (maxR + 22);
      const ly = cy + Math.sin(ang) * (maxR + 17);
      ctx.fillStyle = ax.color;
      ctx.font = "700 10.5px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${ax.label} ${val}`, lx, ly);
    });

    // Data polygon
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, maxR);
    grad.addColorStop(0, "rgba(244, 114, 182, 0.42)");
    grad.addColorStop(0.6, "rgba(56, 189, 248, 0.34)");
    grad.addColorStop(1, "rgba(52, 211, 153, 0.44)");

    ctx.fillStyle = grad;
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    axes.forEach((ax, i) => {
      const val = Math.max(0, Math.min(100, Number(pillars[ax.key]) || 0)) / 100;
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / axes.length;
      const x = cx + Math.cos(ang) * maxR * val;
      const y = cy + Math.sin(ang) * maxR * val;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Vertex glow dots
    axes.forEach((ax, i) => {
      const val = Math.max(0, Math.min(100, Number(pillars[ax.key]) || 0)) / 100;
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / axes.length;
      const x = cx + Math.cos(ang) * maxR * val;
      const y = cy + Math.sin(ang) * maxR * val;
      ctx.fillStyle = ax.color;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });
  }

  /**
   * Renders the Song Emotional & Dynamic Energy Arc Timeline across the performance.
   */
  function renderEmotionalArc(canvas, timeline = [], bestMoment = null) {
    const surface = syncCanvasDpr(canvas, 420, 230);
    if (!surface) return;
    const { ctx, w, h } = surface;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#0b1222";
    ctx.fillRect(0, 0, w, h);

    const padL = 34;
    const padR = 16;
    const padT = 28;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    // Header legend
    ctx.font = "700 10.5px sans-serif";
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillStyle = "#f472b6";
    ctx.fillText("● Emotional Intensity", padL, 8);
    ctx.fillStyle = "#38bdf8";
    ctx.fillText("● Dynamic Energy", padL + 132, 8);
    ctx.fillStyle = "#34d399";
    ctx.fillText("● Pitch Lock", padL + 248, 8);

    // Horizontal grid lines
    [0, 0.5, 1].forEach(frac => {
      const y = padT + (1 - frac) * plotH;
      ctx.strokeStyle = "rgba(51, 65, 85, 0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.fillStyle = "#64748b";
      ctx.font = "600 9.5px sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(`${Math.round(frac * 100)}`, padL - 6, y);
    });

    if (!Array.isArray(timeline) || timeline.length < 2) {
      ctx.fillStyle = "#64748b";
      ctx.font = "600 12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Sing a song take to see your Emotional & Dynamic Arc!", w / 2, h / 2);
      return;
    }

    const minBeat = timeline[0].beat;
    const maxBeat = Math.max(minBeat + 1, timeline[timeline.length - 1].beat);
    const beatToX = (b) => padL + ((b - minBeat) / (maxBeat - minBeat)) * plotW;
    const valToY = (v) => padT + (1 - Math.max(0, Math.min(1, v))) * plotH;

    // Highlight Best Emotional Moment span
    if (bestMoment && typeof bestMoment.startBeat === "number" && typeof bestMoment.endBeat === "number") {
      const bx1 = Math.max(padL, beatToX(bestMoment.startBeat));
      const bx2 = Math.min(w - padR, beatToX(bestMoment.endBeat));
      if (bx2 > bx1 + 2) {
        ctx.fillStyle = "rgba(244, 114, 182, 0.14)";
        ctx.fillRect(bx1, padT, bx2 - bx1, plotH);
        ctx.fillStyle = "#fbcfe8";
        ctx.font = "700 9.5px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText("★ Best Moment", (bx1 + bx2) / 2, h - 6);
      }
    }

    // Dynamic Energy Filled Area
    ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
    ctx.beginPath();
    ctx.moveTo(beatToX(timeline[0].beat), padT + plotH);
    timeline.forEach(pt => {
      ctx.lineTo(beatToX(pt.beat), valToY(pt.energy));
    });
    ctx.lineTo(beatToX(timeline[timeline.length - 1].beat), padT + plotH);
    ctx.closePath();
    ctx.fill();

    const drawCurve = (prop, color, width) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      timeline.forEach((pt, idx) => {
        const x = beatToX(pt.beat);
        const y = valToY(pt[prop]);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    };

    drawCurve("pitchAcc", "rgba(52, 211, 153, 0.85)", 1.8);
    drawCurve("energy", "#38bdf8", 2.0);
    drawCurve("emotion", "#f472b6", 2.6);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 9.5px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText("Start", padL, h - 6);
    ctx.textAlign = "right";
    ctx.fillText("Finish", w - padR, h - 6);
  }

  return {
    renderPitchRibbon,
    renderCentsGauge,
    renderHoldRing,
    renderExpressionRadar,
    renderEmotionalArc,
    zoneColor
  };
});
