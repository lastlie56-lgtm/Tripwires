/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v3 — CAMERA GRID & TEAM HIJACK ============ */
/* Two connected minigames:
   1. CAM SWEEP — hold camera feeds open while a crew crosses. Each camera
      has a sweep pattern; tap the blind spot to blind it. Kept-open cams
      let crew advance. Too many blinded at once = alarm.
   2. TEAM RELAY — the crew moves tile by tile toward extraction. You see
      them on the camera grid. You must keep their corridor dark. When they
      arrive, you cut their last camera and vanish.
   Canvas-driven, 60fps, pointer + keyboard. ~350 lines. */

const CamGrid = (() => {
  let cv = null, ctx = null, raf = 0;
  let active = false;
  let state = null;
  let onDone = null;

  // grid config
  const COLS = 6, ROWS = 4;
  const CELL = 92;

  function hash(n) { const x = Math.sin(n * 999.7) * 43758.5453; return x - Math.floor(x); }

  function build(level) {
    // level: 1..5 scales cams, speed, and crew length
    const cams = [];
    const n = 4 + Math.min(4, level);
    for (let i = 0; i < n; i++) {
      cams.push({
        id: i,
        col: Math.floor(hash(i * 3 + level) * COLS),
        row: Math.floor(hash(i * 7 + level * 2) * ROWS),
        // sweep phase & speed
        phase: hash(i * 13 + level) * Math.PI * 2,
        speed: 0.7 + hash(i * 17) * 0.9 + level * 0.12,
        blind: 0,        // >0 means currently blinded
        health: 100,
        flick: hash(i * 23 + level) * 100,
      });
    }
    // crew path: start left, exit right, deterministic-ish
    const crew = [];
    const members = 2 + Math.min(3, level);
    for (let m = 0; m < members; m++) {
      crew.push({ prog: -0.1 - m * 0.06, speed: 0.15 + hash(m * 5 + level) * 0.03, col: Math.floor(hash(m * 9 + level) * COLS), row: Math.floor(hash(m * 31 + level) * ROWS), done: false });
    }
    return {
      level, cams, crew,
      alarm: 0,        // 0..100
      score: 0,
      t: 0,
      ended: false,
      won: false,
      lastBlind: 0,
      msg: 'Keep the crew moving. Blind a camera only when its beam touches a tile one of them stands on.',
      msgT: 0,
    };
  }

  function beamPos(cam, t) {
    // camera sweeps a small arc; return the cell center it currently watches
    const sweep = Math.sin(t * cam.speed + cam.phase);
    const cx = (cam.col + 0.5 + sweep * 1.4) * CELL;
    const cy = (cam.row + 0.5 + Math.cos(t * cam.speed * .6 + cam.phase) * 0.9) * CELL;
    return { x: cx, y: cy };
  }

  function crewPos(m) {
    // progress from -0.1..1.15, mapped across grid width
    const x = (-0.15 + m.prog * 1.3) * COLS * CELL;
    const y = (m.row + 0.5) * CELL;
    return { x, y };
  }

  function open(canvas, level, done) {
    cv = canvas; ctx = cv.getContext('2d');
    onDone = done;
    state = build(level || 1);
    active = true;
    lastT = performance.now();
    raf = requestAnimationFrame(tick);
    if (cv._handlers) detach();
    cv._handlers = true;
    cv.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
  }

  let lastT = 0;
  function detach() {
    if (!cv) return;
    cv.removeEventListener('pointerdown', onPointer);
    window.removeEventListener('keydown', onKey);
    cv._handlers = false;
  }
  function close() {
    active = false;
    cancelAnimationFrame(raf);
    detach();
  }

  function onKey(e) {
    if (!active) return;
    // arrow keys snap-blins the nearest camera (accessibility path)
    if (e.key === 'Enter' || e.key === ' ') {
      // blind the camera closest to any crew member
      let best = -1, bestD = 1e9;
      state.cams.forEach((c, i) => {
        const bp = beamPos(c, state.t);
        state.crew.forEach(m => {
          const cp = crewPos(m);
          const d = Math.hypot(bp.x - cp.x, bp.y - cp.y);
          if (d < bestD) { bestD = d; best = i; }
        });
      });
      if (best >= 0) blindCam(best);
      e.preventDefault();
    }
    if (e.key === 'Escape') { state.ended = true; finish(false); }
  }

  function onPointer(e) {
    if (!active || state.ended) return;
    const r = cv.getBoundingClientRect();
    const px = (e.clientX - r.left) * (cv.width / r.width);
    const py = (e.clientY - r.top) * (cv.height / r.height);
    // find nearest cam
    let best = -1, bestD = 1e9;
    state.cams.forEach((c, i) => {
      const bp = beamPos(c, state.t);
      const d = Math.hypot(bp.x - px, bp.y - py);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best >= 0 && bestD < CELL * 0.9) blindCam(best);
    else if (bestD < CELL * 2.2) blindCam(best); // forgiving on mobile
  }

  function blindCam(i) {
    const c = state.cams[i];
    if (!c || c.blind > 0) return;
    c.blind = 2.2;
    c.health = Math.max(0, c.health - 8);
    state.lastBlind = i;
    if (typeof AudioSys !== 'undefined' && AudioSys.ping) AudioSys.ping();
  }

  function tick(now) {
    if (!active) return;
    const dt = Math.min(0.05, (now - lastT) / 1000) || 0.016;
    lastT = now;
    update(dt);
    draw();
    if (!state.ended) raf = requestAnimationFrame(tick);
    else finish(state.won);
  }

  function update(dt) {
    const s = state;
    s.t += dt;
    // blind decay
    s.cams.forEach(c => { if (c.blind > 0) c.blind = Math.max(0, c.blind - dt); });
    // crew advance — slowed if a beam is on them
    s.crew.forEach(m => {
      if (m.done) return;
      const cp = crewPos(m);
      let exposed = false;
      s.cams.forEach(c => {
        if (c.blind > 0) return;
        const bp = beamPos(c, s.t);
        // beam is a cone-ish radius
        if (Math.hypot(bp.x - cp.x, bp.y - cp.y) < CELL * 0.62) exposed = true;
      });
      if (exposed) {
        s.alarm = Math.min(100, s.alarm + dt * (2.6 + s.level * 0.55));
      } else {
        m.prog += m.speed * dt;
        s.score += dt * 6;
      }
      if (m.prog >= 1.15) { m.done = true; s.score += 40; }
    });
    // alarm decays slowly when quiet
    if (s.alarm > 0) s.alarm = Math.max(0, s.alarm - dt * 2.2);
    if (s.alarm >= 100) { s.ended = true; s.won = false; s.msg = 'ALARM — the crew is burned. fall back.'; s.msgT = 2; }
    if (s.crew.every(m => m.done)) { s.ended = true; s.won = true; s.msg = 'CORRIDOR CLEAR — crew extracted.'; s.msgT = 2; }
    if (s.msgT > 0) s.msgT -= dt;
  }

  function draw() {
    const s = state;
    const W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    // grid
    const gW = COLS * CELL, gH = ROWS * CELL;
    const ox = (W - gW) / 2, oy = (H - gH) / 2;
    ctx.save(); ctx.translate(ox, oy);
    // floor tiles
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      ctx.fillStyle = (r + c) % 2 ? 'rgba(99,255,162,.025)' : 'rgba(99,255,162,.05)';
      ctx.fillRect(c * CELL, r * CELL, CELL - 2, CELL - 2);
      ctx.strokeStyle = 'rgba(99,255,162,.08)'; ctx.strokeRect(c * CELL, r * CELL, CELL - 2, CELL - 2);
    }
    // camera beams
    s.cams.forEach(c => {
      const bp = beamPos(c, s.t);
      if (c.blind > 0) {
        ctx.fillStyle = 'rgba(120,120,120,.15)';
        ctx.beginPath(); ctx.arc(bp.x, bp.y, CELL * .95, 0, 7); ctx.fill();
        ctx.fillStyle = '#888'; ctx.font = '10px monospace'; ctx.fillText('BLIND', bp.x - 16, bp.y - CELL * .95 - 4);
      } else {
        const grd = ctx.createRadialGradient(bp.x, bp.y, 2, bp.x, bp.y, CELL * .95);
        grd.addColorStop(0, 'rgba(255,95,95,.35)');
        grd.addColorStop(1, 'rgba(255,95,95,0)');
        ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(bp.x, bp.y, CELL * .95, 0, 7); ctx.fill();
        ctx.fillStyle = '#ff5f5f'; ctx.beginPath(); ctx.arc(bp.x, bp.y, 4, 0, 7); ctx.fill();
      }
      // camera body
      ctx.fillStyle = 'rgba(99,255,162,.5)';
      ctx.beginPath(); ctx.arc(c.col * CELL + CELL / 2, c.row * CELL + CELL / 2, 2, 0, 7); ctx.fill();
    });
    // crew
    s.crew.forEach(m => {
      const cp = crewPos(m);
      if (m.done) return;
      ctx.fillStyle = '#5ecfee';
      ctx.beginPath(); ctx.arc(cp.x, cp.y, 6, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(94,207,238,.4)';
      ctx.beginPath(); ctx.arc(cp.x, cp.y, 10, 0, 7); ctx.fill();
    });
    ctx.restore();
    // HUD
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, W, 22);
    ctx.fillStyle = '#ffc35e'; ctx.font = '11px ui-monospace,monospace';
    ctx.fillText('CAM SWEEP  ·  level ' + s.level + '  ·  score ' + Math.floor(s.score), 10, 15);
    // alarm bar
    const bw = 90;
    ctx.fillStyle = 'rgba(255,95,95,.2)'; ctx.fillRect(W - bw - 12, 8, bw, 7);
    ctx.fillStyle = '#ff5f5f'; ctx.fillRect(W - bw - 12, 8, bw * (s.alarm / 100), 7);
    ctx.fillStyle = '#ff8a8a'; ctx.font = '9px monospace'; ctx.fillText('ALARM', W - bw - 12, 26);
    // message
    if (s.msgT > 0) {
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, H - 34, W, 34);
      ctx.fillStyle = s.won ? '#c8ffdd' : '#ff5f5f'; ctx.font = '11px ui-monospace,monospace';
      ctx.fillText(s.msg, 12, H - 13);
    }
  }

  function finish(won) {
    if (!active) return;
    active = false;
    detach();
    const result = { won, score: Math.floor(state.score), alarm: Math.round(state.alarm), level: state.level };
    if (onDone) onDone(result);
  }

  /* ---------- TEAM RELAY: single-shot corridor run (used by campaign) ---------- */
  function openRelay(canvas, opts, done) { open(canvas, opts.level || 2, done); }

  return { open, openRelay, close, state: () => state };
})();
