/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE — screen effects: ASCII trace face, glitch, wires ============ */
/* That "face made of characters" effect: a portrait built from terminal
   glyphs, rendered on canvas, breathing with the trace level. Also the
   world-map wire redraw and the connection glitch. */

const FX = (() => {
  const GLYPHS = '01<>[]{}()/\\|_-=+*#%@$&;:.,^~';
  let faceRAF = 0, faceCanvas = null, faceCtx = null, faceT0 = 0;
  let intensity = 0;      // 0..1 → trace
  let speaking = false;   // LOOM/ROOK typing pulse

  /* ---------- the face ---------- */
  // portrait mapping: returns brightness 0..1 for normalized (x,y) in [-1,1]^2
  function faceField(x, y) {
    // head silhouette: ellipse
    const hx = x / 0.92, hy = (y - 0.03) / 1.02;
    const head = 1 - Math.hypot(hx * 1.06, hy);
    let v = head > 0 ? 0.22 + head * 0.28 : 0;

    // eyes
    const eyeL = Math.hypot((x + 0.34) / 0.24, (y + 0.16) / 0.13);
    const eyeR = Math.hypot((x - 0.34) / 0.24, (y + 0.16) / 0.13);
    if (eyeL < 1) v = Math.max(v, 0.95 - eyeL * 0.45);
    if (eyeR < 1) v = Math.max(v, 0.95 - eyeR * 0.45);
    // pupils darker
    const pL = Math.hypot((x + 0.34) / 0.07, (y + 0.16) / 0.07);
    const pR = Math.hypot((x - 0.34) / 0.07, (y + 0.16) / 0.07);
    if (pL < 1 || pR < 1) v *= 0.25;

    // brow ridge
    const brow = Math.abs(y + 0.34) < 0.035 && Math.abs(x) < 0.62 ? 0.55 : 0;
    v = Math.max(v, brow);

    // nose
    if (Math.abs(x) < 0.075 && y > -0.05 && y < 0.32) v = Math.max(v, 0.5 - Math.abs(x) * 2);
    // mouth
    const mouthY = 0.52;
    if (Math.abs(y - mouthY) < 0.045 && Math.abs(x) < 0.34) {
      v = Math.max(v, 0.65 - Math.abs(x) * 0.6 + (speaking ? Math.sin(x * 22 + faceT0 * 9) * 0.18 : 0));
    }
    // jaw shade
    if (y > 0.3) v *= 0.85;
    return Math.min(1, v);
  }

  function openFace(canvas) {
    faceCanvas = canvas;
    faceCtx = canvas.getContext('2d');
    faceT0 = performance.now();
    startFaceLoop();
  }
  function startFaceLoop() {
    if (faceRAF) return;
    const loop = (now) => {
      faceRAF = requestAnimationFrame(loop);
      if (!faceCanvas || !faceCanvas.isConnected) { cancelAnimationFrame(faceRAF); faceRAF = 0; return; }
      drawFace(now);
    };
    faceRAF = requestAnimationFrame(loop);
  }
  function stopFace() { if (faceRAF) { cancelAnimationFrame(faceRAF); faceRAF = 0; } }

  function drawFace(now) {
    const cv = faceCanvas, ctx = faceCtx;
    const rect = cv.getBoundingClientRect();
    if (rect.width === 0) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const W = Math.round(rect.width * dpr), H = Math.round(rect.height * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const t = (now - faceT0) / 1000;

    ctx.fillStyle = '#03100a';
    ctx.fillRect(0, 0, W, H);

    const cols = Math.max(24, Math.floor(rect.width / 7));
    const rows = Math.max(20, Math.floor(rect.height / 12));
    const cw = W / cols, ch = H / rows;
    ctx.font = `${Math.max(7, Math.floor(ch * 0.92))}px ui-monospace, Menlo, monospace`;
    ctx.textBaseline = 'top';

    const reduceMotion = document.documentElement.classList.contains('reduce-motion');
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const nx = (c / cols) * 2 - 1;      // -1..1
        const ny = (r / rows) * 2 - 1;
        let b = faceField(nx, ny);
        if (b <= 0.02) {
          // sparse background noise (static field)
          if (Math.random() < 0.012) b = 0.14;
          else continue;
        }
        // glitch: random row shifts when trace is high
        const glitch = !reduceMotion && intensity > 0.55 && Math.random() < (intensity - 0.55) * 0.5;
        const jitter = glitch ? (Math.random() - 0.5) * cw * 2.4 : 0;
        // breathing
        const breathe = reduceMotion ? 1 : 0.92 + Math.sin(t * 1.2 + ny * 2) * 0.08;
        const lum = b * breathe * (0.55 + intensity * 0.45);
        const glyph = GLYPHS[Math.min(GLYPHS.length - 1, Math.floor(lum * GLYPHS.length * (0.6 + Math.random() * 0.8)))];
        const g = Math.round(140 + lum * 115);
        const rr = Math.round(lum * (60 + intensity * 120));
        ctx.fillStyle = `rgba(${rr},${g},${Math.round(120 + lum * 60)},${0.35 + lum * 0.6})`;
        ctx.fillText(glyph, c * cw + jitter, r * ch);
      }
    }
    // horizontal scan sweep
    if (!reduceMotion) {
      const sy = ((t * 26) % 1) * H;
      ctx.fillStyle = 'rgba(120,255,180,.055)';
      ctx.fillRect(0, sy, W, Math.max(2, H * 0.02));
    }
  }

  /* ---------- connection glitch flash ---------- */
  function glitch(level = 0.5, ms = 260) {
    if (document.documentElement.classList.contains('reduce-motion')) return;
    const el = document.getElementById('glitch-layer');
    if (!el) return;
    el.style.opacity = String(Math.min(0.6, level));
    el.classList.add('on');
    setTimeout(() => { el.classList.remove('on'); el.style.opacity = '0'; }, ms);
  }

  /* ---------- trace wire canvas (terminal backdrop) ---------- */
  let wireRAF = 0, wireCanvas = null, wireCtx = null;
  function openWires(canvas) {
    wireCanvas = canvas; wireCtx = canvas.getContext('2d');
    if (wireRAF) return;
    let t0 = performance.now();
    const loop = (now) => {
      wireRAF = requestAnimationFrame(loop);
      if (!wireCanvas || !wireCanvas.isConnected) { cancelAnimationFrame(wireRAF); wireRAF = 0; return; }
      drawWires(now, t0);
    };
    wireRAF = requestAnimationFrame(loop);
  }
  function drawWires(now, t0) {
    const cv = wireCanvas, ctx = wireCtx;
    const rect = cv.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(rect.width * dpr)) {
      cv.width = Math.round(rect.width * dpr); cv.height = Math.round(rect.height * dpr);
    }
    const W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    if (document.documentElement.classList.contains('reduce-motion')) return;

    const t = (now - t0) / 1000;
    const n = 9;
    ctx.lineWidth = dpr;
    for (let i = 0; i < n; i++) {
      const y = (i + 0.5) / n * H;
      const amp = (6 + i * 4) * dpr;
      const alpha = 0.05 + intensity * 0.1;
      ctx.strokeStyle = `rgba(99,255,162,${alpha})`;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 14 * dpr) {
        const yy = y + Math.sin(x * 0.006 + t * (0.4 + i * 0.07) + i) * amp
          + Math.sin(x * 0.021 + t * 1.3 + i * 2) * amp * 0.3;
        x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
      }
      ctx.stroke();
      // travelling packet
      const px = ((t * (60 + i * 22)) % (W + 60 * dpr)) - 30 * dpr;
      const py = y + Math.sin(px * 0.006 + t * (0.4 + i * 0.07) + i) * amp;
      ctx.fillStyle = `rgba(${Math.round(120 + intensity * 135)},255,${Math.round(180 - intensity * 60)},${0.5 + intensity * 0.4})`;
      ctx.fillRect(px, py - 1.5 * dpr, 10 * dpr, 3 * dpr);
    }
  }

  function setIntensity(v) { intensity = Math.max(0, Math.min(1, v)); }
  function setSpeaking(v) { speaking = v; }

  return { openFace, stopFace, openWires, glitch, setIntensity, setSpeaking };
})();
