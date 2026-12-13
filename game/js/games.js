/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v6 — THE GAMES (14 minigames) ============ */
/* Every one of these replaces a "wait and roll" moment with a thing you do.
   They share one shell: Games.run(kind, opts, onDone). onDone gets a score
   0..1 so the caller decides what a good run is worth.

   The set is deliberately varied on purpose — reaction, memory, rhythm,
   routing, sorting, deduction, timing, sequencing, pattern — because a game
   where every lock is the same lock stops being a game.

     STRIKE     time a marker into a moving window      (cracking)
     PULSE      tap a rising sine at its peak            (signal amp)
     MIRROR     type back a mutating string              (keysniffer)
     LAYERS     peel a stack before the clock            (proxy chain)
     HASHGRID   find one cell that matches a target      (database dig)
     WIRECUT    cut the marked wire, avoid the trap      (physical breach)
     FREQ       tune a dial to a hidden carrier          (radio intercept)
     SEQUENCE   repeat a growing motor pattern           (keycard clone)
     PORTMAP    route a packet hop by hop                (net traversal)
     DECRYPT    solve a substitution word                (file decrypt)
     FACEMATCH  pick the matching face from 6            (identify)
     DUPLICATE  spot the forged record                   (evidence check)
     SCAN       hold the beam on a moving target         (camera work)
     BALANCE    keep two values level for 6 seconds      (power bridge) */

const Games = (() => {
  let host = null, cv = null, ctx = null;
  let raf = 0, active = false, doneCb = null;
  let G = null;                 // current game state
  let lastT = 0;

  const $ = id => document.getElementById(id);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const rint = (a, b) => Math.floor(rnd(a, b + 1));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ------------------------------------------------------------------
     SHELL
     Games draw into #game-canvas inside a full sheet. Keys and pointer
     both work; the shell owns teardown so no rAF leaks.
     ------------------------------------------------------------------ */
  function mount() {
    host = $('game-layer');
    if (!host) return false;
    host.classList.remove('hidden');
    host.innerHTML = `
      <div class="gm-card">
        <div class="gm-head">
          <span id="gm-title">STRIKE</span>
          <span id="gm-hint"></span>
          <button id="gm-close" aria-label="abort">✕</button>
        </div>
        <canvas id="game-canvas"></canvas>
        <div class="gm-foot">
          <span id="gm-score">—</span>
          <span id="gm-time"></span>
        </div>
      </div>`;
    cv = $('game-canvas');
    ctx = cv.getContext('2d');
    $('gm-close').onclick = () => abort();
    active = true;
    lastT = 0;
    raf = requestAnimationFrame(loop);
    return true;
  }

  function unmount() {
    active = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    /* Every exit path — finish, abort, close button, stop — comes through
       here, so this is the one place that must release per-game resources.
       MIRROR installs a capture-phase keydown listener; before this it was
       only removed by stop(), which nothing calls after a normal finish, so
       the listener survived and kept reading keys in the terminal. */
    if (G && G.cleanup) { try { G.cleanup(); } catch (e) {} }
    if (host) { host.classList.add('hidden'); host.innerHTML = ''; }
    host = null; cv = null; ctx = null; G = null;
  }

  function abort() {
    const cb = doneCb; doneCb = null;
    unmount();
    if (cb) cb(0, true);
  }

  function finish(score) {
    const cb = doneCb; doneCb = null;
    G = G ? Object.assign(G, { over: true }) : null;
    setTimeout(() => {
      unmount();
      if (cb) cb(clamp(score, 0, 1), false);
    }, 260);
  }

  function sizeCanvas() {
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function palette() {
    const cs = getComputedStyle(document.documentElement);
    return {
      ph: cs.getPropertyValue('--ph').trim() || '#63ffa2',
      dim: cs.getPropertyValue('--ph-dim').trim() || '#2f6b4d',
      bright: cs.getPropertyValue('--ph-bright').trim() || '#c8ffdd',
      line: cs.getPropertyValue('--line2').trim() || 'rgba(99,255,162,.3)',
      red: '#ff5a5a', amber: '#ffc35e', blue: '#7ad7ff',
    };
  }

  let ptr = { x: 0, y: 0, down: false, pressed: false };
  function wirePointer() {
    if (!cv) return;
    const pos = e => {
      const r = cv.getBoundingClientRect();
      const t = e.touches ? e.touches[0] : e;
      ptr.x = t.clientX - r.left; ptr.y = t.clientY - r.top;
    };
    cv.onpointerdown = e => { pos(e); ptr.down = true; ptr.pressed = true; };
    cv.onpointermove = e => pos(e);
    cv.onpointerup = e => { pos(e); ptr.down = false; };
    cv.onpointerleave = () => { ptr.down = false; };
  }

  /* keyboard for the games that need text */
  function wireKeys(handler) {
    G && (G.keyHandler = handler);
  }

  function loop(t) {
    if (!active) return;
    const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0.016;
    lastT = t;
    if (G && !G.over) {
      try { G.tick(dt); } catch (e) { console.error(e); }
    }
    try { if (G) G.draw(); } catch (e) { console.error(e); }
    ptr.pressed = false;
    raf = requestAnimationFrame(loop);
  }

  function setHead(title, hint) {
    const a = $('gm-title'), b = $('gm-hint');
    if (a) a.textContent = title;
    if (b) b.textContent = hint || '';
  }
  function setTime(txt) { const e = $('gm-time'); if (e) e.textContent = txt; }
  function setScore(txt) { const e = $('gm-score'); if (e) e.textContent = txt; }

  /* ==================================================================
     1. STRIKE — the crack
     A marker sweeps a track; a window sits somewhere on it. Hit the
     window. Three good hits opens the port. Speed scales with target.
     ================================================================== */
  function gameStrike(opt) {
    const speed = 1 + (opt.difficulty || 1) * 0.55;
    G = {
      t: 0, pos: 0, dir: 1, speed,
      zone: rnd(0.25, 0.7), zoneW: clamp(0.22 - (opt.difficulty || 1) * 0.03, 0.08, 0.22),
      hits: 0, need: 3, misses: 0, flash: 0,
      tick(dt) {
        this.t += dt;
        this.pos += this.dir * dt * this.speed * 0.9;
        if (this.pos > 1) { this.pos = 1; this.dir = -1; }
        if (this.pos < 0) { this.pos = 0; this.dir = 1; }
        if (this.flash > 0) this.flash -= dt * 3;
        if (ptr.pressed) this.hit();
      },
      hit() {
        const inZone = Math.abs(this.pos - this.zone) < this.zoneW / 2;
        if (inZone) {
          this.hits++; this.flash = 1;
          AudioSys.key && AudioSys.key();
          this.zone = rnd(0.15, 0.85);
          this.zoneW = clamp(this.zoneW - 0.02, 0.06, 0.22);
          this.speed += 0.35;
          if (this.hits >= this.need) finish(1 - this.misses * 0.12);
        } else {
          this.misses++; AudioSys.deny && AudioSys.deny();
          if (this.misses >= 4) finish(0);
        }
      },
      draw() {
        const { w, h } = sizeCanvas() || { w: 300, h: 200 };
        const P = palette();
        ctx.clearRect(0, 0, w, h);
        const pad = w * 0.1, trackY = h * 0.55, tw = w - pad * 2;
        // track
        ctx.strokeStyle = P.line; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(pad, trackY); ctx.lineTo(pad + tw, trackY); ctx.stroke();
        // zone
        const zx = pad + (this.zone - this.zoneW / 2) * tw;
        ctx.fillStyle = 'rgba(99,255,162,.16)';
        ctx.fillRect(zx, trackY - 22, this.zoneW * tw, 44);
        ctx.strokeStyle = P.ph; ctx.lineWidth = 1.5;
        ctx.strokeRect(zx, trackY - 22, this.zoneW * tw, 44);
        // marker
        const mx = pad + this.pos * tw;
        ctx.fillStyle = this.flash > 0 ? '#ffffff' : P.bright;
        ctx.fillRect(mx - 2, trackY - 34, 4, 68);
        ctx.shadowColor = P.ph; ctx.shadowBlur = 16;
        ctx.beginPath(); ctx.arc(mx, trackY - 40, 5, 0, 7); ctx.fill();
        ctx.shadowBlur = 0;
        // hits
        ctx.fillStyle = P.ph; ctx.font = '600 13px ui-monospace,monospace';
        for (let i = 0; i < this.need; i++) {
          ctx.globalAlpha = i < this.hits ? 1 : 0.22;
          ctx.fillText('▰', pad + i * 18, h * 0.2);
        }
        ctx.globalAlpha = 1;
        setScore(`HITS ${this.hits}/${this.need} · MISS ${this.misses}`);
        setTime('tap the window');
      },
    };
    setHead('STRIKE', 'the pulse passes the window — tap it');
    wirePointer();
    doneCb = opt.done;
  }

  /* ==================================================================
     2. PULSE — amp the signal
     A sine rises and falls. Tap within the peak. Ten in a row.
     ================================================================== */
  function gamePulse(opt) {
    G = {
      t: 0, phase: 0, speed: 1.6, streak: 0, need: 10, bad: 0, mark: 0,
      tick(dt) {
        this.t += dt;
        this.phase = (this.phase + dt * this.speed) % (Math.PI * 2);
        if (this.mark > 0) this.mark -= dt * 3;
        if (ptr.pressed) {
          const v = Math.sin(this.phase);
          if (v > 0.82) {
            this.streak++; this.mark = 1;
            this.speed += 0.12;
            AudioSys.key && AudioSys.key();
            if (this.streak >= this.need) finish(1 - this.bad * 0.2);
          } else {
            this.bad++; this.streak = 0; AudioSys.deny && AudioSys.deny();
            if (this.bad >= 3) finish(0);
          }
        }
      },
      draw() {
        const { w, h } = sizeCanvas() || { w: 300, h: 200 };
        const P = palette();
        ctx.clearRect(0, 0, w, h);
        const cy = h / 2, pad = 16;
        ctx.strokeStyle = P.line; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pad, cy); ctx.lineTo(w - pad, cy); ctx.stroke();
        // peak zone band
        ctx.fillStyle = 'rgba(99,255,162,.1)';
        ctx.fillRect(pad, cy - h * 0.36, w - pad * 2, h * 0.22);
        // wave
        ctx.strokeStyle = this.mark > 0 ? '#fff' : P.ph;
        ctx.lineWidth = 2;
        ctx.shadowColor = P.ph; ctx.shadowBlur = 12;
        ctx.beginPath();
        for (let x = 0; x <= w - pad * 2; x += 2) {
          const p = this.phase + (x / (w - pad * 2)) * Math.PI * 2;
          const y = cy - Math.sin(p) * h * 0.3;
          x === 0 ? ctx.moveTo(pad + x, y) : ctx.lineTo(pad + x, y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
        // head
        const hx = pad, hy = cy - Math.sin(this.phase) * h * 0.3;
        ctx.fillStyle = P.bright;
        ctx.beginPath(); ctx.arc(hx, hy, 5, 0, 7); ctx.fill();
        setScore(`STREAK ${this.streak}/${this.need} · LOST ${this.bad}/3`);
        setTime('tap at the top');
      },
    };
    setHead('PULSE', 'tap only in the upper band');
    wirePointer();
    doneCb = opt.done;
  }

  /* ==================================================================
     3. MIRROR — keysniffer
     A string mutates at the bottom; type it exactly. Three rounds.
     ================================================================== */
  const KEYSET = 'abcdefghjkmnpqrstuvwxyz23456789';
  function gameMirror(opt) {
    const len = 4 + Math.min(4, Math.round((opt.difficulty || 1)));
    const make = () => Array.from({ length: len }, () => pick(KEYSET)).join('');
    G = {
      target: make(), typed: '', round: 1, rounds: 3, fails: 0, flash: 0,
      tick(dt) { if (this.flash > 0) this.flash -= dt * 3; },
      draw() {
        const { w, h } = sizeCanvas() || { w: 300, h: 140 };
        const P = palette();
        ctx.clearRect(0, 0, w, h);
        ctx.textAlign = 'center';
        ctx.font = '700 30px ui-monospace,monospace';
        ctx.fillStyle = this.flash > 0 ? '#fff' : P.bright;
        ctx.fillText(this.target, w / 2, h * 0.38);
        ctx.font = '600 22px ui-monospace,monospace';
        ctx.fillStyle = P.ph;
        ctx.fillText(this.typed.padEnd(this.target.length, '·'), w / 2, h * 0.68);
        ctx.textAlign = 'left';
        setScore(`ROUND ${this.round}/${this.rounds} · MISS ${this.fails}`);
        setTime('type exactly');
      },
    };
    setHead('MIRROR', 'type the sequence, no backspace');
    wirePointer();
    doneCb = opt.done;
    const onKey = e => {
      if (!G || !active) return;
      if (e.key === 'Backspace') { e.preventDefault(); return; }
      if (e.key.length !== 1) return;
      const ch = e.key.toLowerCase();
      G.typed += ch;
      AudioSys.key && AudioSys.key();
      if (!G.target.startsWith(G.typed)) {
        G.fails++; G.typed = ''; AudioSys.deny && AudioSys.deny();
        if (G.fails >= 3) { finish(0); return; }
        return;
      }
      if (G.typed === G.target) {
        G.flash = 1;
        if (G.round >= G.rounds) { finish(1 - G.fails * 0.25); return; }
        G.round++; G.target = make(); G.typed = '';
      }
    };
    document.addEventListener('keydown', onKey, true);
    G.cleanup = () => document.removeEventListener('keydown', onKey, true);
  }

  /* ==================================================================
     4. LAYERS — proxy chain
     Peel three concentric rings; each needs a different number of taps
     spaced in time. Tap too fast and the layer reseals.
     ================================================================== */
  function gameLayers(opt) {
    G = {
      rings: 3, peeled: 0, taps: 0, need: 3, last: 0, cooldown: 0, overheat: 0,
      tick(dt) {
        if (this.cooldown > 0) this.cooldown -= dt;
        if (this.overheat > 0) this.overheat -= dt;
        if (ptr.pressed) {
          if (this.cooldown > 0 || this.overheat > 0) return;
          this.taps++;
          this.last = performance.now();
          this.cooldown = 0.18;
          AudioSys.key && AudioSys.key();
          if (this.taps >= this.need) {
            this.peeled++; this.taps = 0;
            this.need += 1;
            if (this.peeled >= this.rings) finish(1);
          }
        }
        // taps arriving too close together overheat the peel
        if (this.taps > 0 && performance.now() - this.last > 1200 && this.cooldown <= 0) {
          this.taps = Math.max(0, this.taps - 1);
        }
      },
      draw() {
        const { w, h } = sizeCanvas() || { w: 300, h: 200 };
        const P = palette();
        ctx.clearRect(0, 0, w, h);
        const cx = w / 2, cy = h / 2;
        for (let i = 0; i < this.rings; i++) {
          const r = Math.min(w, h) * 0.14 * (this.rings - i + 0.6);
          const open = i < this.peeled;
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7);
          ctx.strokeStyle = open ? 'rgba(99,255,162,.15)' : P.ph;
          ctx.lineWidth = 2;
          ctx.stroke();
          if (!open && i === this.peeled) {
            // progress arc
            const frac = this.taps / this.need;
            ctx.beginPath();
            ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
            ctx.strokeStyle = P.bright; ctx.lineWidth = 3; ctx.stroke();
          }
        }
        ctx.fillStyle = P.dim; ctx.font = '10px ui-monospace,monospace';
        ctx.textAlign = 'center';
        ctx.fillText('PROXY LAYER ' + Math.min(this.rings, this.peeled + 1) + '/' + this.rings, cx, cy + 4);
        ctx.textAlign = 'left';
        setScore(`TAP ${this.taps}/${this.need}`);
        setTime('steady taps');
      },
    };
    setHead('LAYERS', 'tap steadily — speed reseals the layer');
    wirePointer();
    doneCb = opt.done;
  }

  /* ==================================================================
     5. HASHGRID — database dig
     A grid of 16 cells; one matches the target glyph. Find it 5 times.
     ================================================================== */
  function gameHashGrid(opt) {
    const glyphs = '0123456789ABCDEF';
    const grid = () => Array.from({ length: 16 }, () => pick(glyphs));
    G = {
      grid: grid(), target: '', found: 0, need: 5, wrong: 0, hi: -1,
      tick() {
        if (!this.target) this.target = pick(this.grid);
        if (ptr.pressed) {
          const { w, h } = sizeCanvas() || { w: 300, h: 240 };
          const gw = 4, cell = Math.min(w, h) / gw;
          const gx = (w - cell * 4) / 2, gy = (h - cell * 4) / 2;
          const cx = Math.floor((ptr.x - gx) / cell), cy = Math.floor((ptr.y - gy) / cell);
          const idx = cy * 4 + cx;
          if (cx >= 0 && cx < 4 && cy >= 0 && cy < 4) {
            if (this.grid[idx] === this.target) {
              this.found++; AudioSys.key && AudioSys.key();
              this.grid = grid(); this.target = pick(this.grid);
              if (this.found >= this.need) finish(1 - this.wrong * 0.15);
            } else {
              this.wrong++; AudioSys.deny && AudioSys.deny();
              if (this.wrong >= 4) finish(0);
            }
          }
        }
      },
      draw() {
        const { w, h } = sizeCanvas() || { w: 300, h: 240 };
        const P = palette();
        ctx.clearRect(0, 0, w, h);
        const cell = Math.min(w * 0.9, h * 0.82) / 4;
        const gx = (w - cell * 4) / 2, gy = (h - cell * 4) / 2 + 8;
        ctx.font = `700 ${Math.round(cell * 0.32)}px ui-monospace,monospace`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (let i = 0; i < 16; i++) {
          const cx = gx + (i % 4) * cell, cy = gy + Math.floor(i / 4) * cell;
          ctx.strokeStyle = 'rgba(99,255,162,.14)';
          ctx.strokeRect(cx, cy, cell, cell);
          ctx.fillStyle = P.dim;
          ctx.fillText(this.grid[i], cx + cell / 2, cy + cell / 2);
        }
        ctx.textAlign = 'center';
        ctx.font = '700 12px ui-monospace,monospace';
        ctx.fillStyle = P.bright;
        ctx.fillText('FIND ' + this.target, w / 2, 14);
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        setScore(`MATCH ${this.found}/${this.need} · WRONG ${this.wrong}`);
        setTime('tap the glyph');
      },
    };
    setHead('HASHGRID', 'find the target in the digest grid');
    wirePointer();
    doneCb = opt.done;
  }

  /* ==================================================================
     6. WIRECUT — physical breach
     Four wires, one is live. The schematic tells you which. Cut it,
     then cut the next one. Three rounds, right wire only.
     ================================================================== */
  const WIRE_COLS = ['#ff5a5a', '#ffc35e', '#7ad7ff', '#b98cff'];
  function gameWireCut(opt) {
    G = {
      wires: [0, 1, 2, 3], live: rint(0, 3), round: 1, rounds: 3, wrong: 0, cut: {},
      tick() {
        if (ptr.pressed) {
          const { w, h } = sizeCanvas() || { w: 300, h: 200 };
          const y0 = h * 0.28, gap = (h * 0.44) / 3;
          const idx = Math.round((ptr.y - y0) / gap);
          if (idx < 0 || idx > 3) return;
          if (idx === this.live) {
            this.cut[idx] = true; AudioSys.key && AudioSys.key();
            if (this.round >= this.rounds) { finish(1 - this.wrong * 0.2); return; }
            this.round++; this.wrong += 0;
            this.live = rint(0, 3);
            this.cut = {};
            this.roundsLeft = this.rounds - this.round + 1;
          } else {
            this.wrong++; AudioSys.deny && AudioSys.deny();
            if (this.wrong >= 2) finish(0);
          }
        }
      },
      draw() {
        const { w, h } = sizeCanvas() || { w: 300, h: 200 };
        const P = palette();
        ctx.clearRect(0, 0, w, h);
        const x0 = w * 0.16, x1 = w * 0.84;
        const y0 = h * 0.28, gap = (h * 0.44) / 3;
        // schematic: the live wire is drawn brighter in a corner legend
        ctx.font = '10px ui-monospace,monospace';
        ctx.fillStyle = P.dim;
        ctx.fillText('SCHEMATIC', x0, h * 0.16);
        WIRE_COLS.forEach((c, i) => {
          const y = y0 + i * gap;
          ctx.strokeStyle = this.cut[i] ? 'rgba(99,255,162,.18)' : c;
          ctx.lineWidth = this.cut[i] ? 1 : 4;
          ctx.beginPath();
          ctx.moveTo(x0, y);
          ctx.bezierCurveTo(w * 0.38, y - 18, w * 0.62, y + 18, x1, y);
          ctx.stroke();
          if (i === this.live) {
            ctx.fillStyle = c;
            ctx.beginPath(); ctx.arc(x1 + 14, y, 4, 0, 7); ctx.fill();
          }
        });
        ctx.fillStyle = P.bright;
        ctx.fillText('LIVE: ' + (this.live + 1), x0, h * 0.9);
        setScore(`ROUND ${this.round}/${this.rounds} · WRONG ${this.wrong}`);
        setTime('tap the live wire');
      },
    };
    setHead('WIRECUT', 'the dot marks the live wire');
    wirePointer();
    doneCb = opt.done;
  }

  /* ==================================================================
     7. FREQ — radio intercept
     Tune a dial to a hidden carrier using the signal strength bar.
     ================================================================== */
  function gameFreq(opt) {
    G = {
      dial: rnd(0, 1), target: rnd(0.15, 0.85), lock: 0, held: 0, ok: false,
      tick(dt) {
        const d = Math.abs(this.dial - this.target);
        if (ptr.down) {
          // hold near the carrier to lock
          if (d < 0.045) { this.held += dt; this.ok = true; }
          else { this.held = Math.max(0, this.held - dt * 0.5); this.ok = false; }
          if (this.held > 1.2) finish(1);
        } else { this.ok = false; }
      },
      draw() {
        const { w, h } = sizeCanvas() || { w: 300, h: 180 };
        const P = palette();
        ctx.clearRect(0, 0, w, h);
        const pad = w * 0.1, tw = w - pad * 2, y = h * 0.55;
        // signal strength = gaussian around target
        const d = Math.abs(this.dial - this.target);
        const strength = Math.exp(-(d * d) / 0.004);
        ctx.strokeStyle = P.line; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(pad + tw, y); ctx.stroke();
        // tick marks
        for (let i = 0; i <= 20; i++) {
          const x = pad + (i / 20) * tw;
          ctx.globalAlpha = 0.4;
          ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 6); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        // needle
        const nx = pad + this.dial * tw;
        ctx.strokeStyle = this.ok ? P.bright : P.ph; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(nx, y - 34); ctx.lineTo(nx, y + 34); ctx.stroke();
        ctx.fillStyle = this.ok ? P.bright : '#fff';
        ctx.beginPath(); ctx.arc(nx, y, 5, 0, 7); ctx.fill();
        // strength bar
        ctx.fillStyle = 'rgba(99,255,162,.15)';
        ctx.fillRect(pad, h * 0.78, tw, 10);
        ctx.fillStyle = strength > 0.7 ? P.bright : P.ph;
        ctx.fillRect(pad, h * 0.78, tw * strength, 10);
        setScore(`SIGNAL ${Math.round(strength * 100)}% · HOLD ${this.held.toFixed(1)}/1.2s`);
        setTime('hold inside the carrier');
      },
    };
    setHead('FREQ', 'drag to tune · hold when the signal peaks');
    wirePointer();
    // pointer drag sets dial
    const move = e => {
      if (!G || !cv) return;
      const r = cv.getBoundingClientRect();
      const t = e.touches ? e.touches[0] : e;
      const x = t.clientX - r.left;
      G.dial = clamp(x / r.width, 0, 1);
    };
    cv.onpointermove = e => { move(e); ptr.x = e.clientX; ptr.y = e.clientY; };
    cv.onpointerdown = e => { ptr.down = true; move(e); };
    cv.onpointerup = () => { ptr.down = false; };
    doneCb = opt.done;
  }

  /* ==================================================================
     8. SEQUENCE — keycard clone
     A motor pattern of 4 pads lights in order; repeat it growing by one.
     ================================================================== */
  function gameSequence(opt) {
    const PADS = 4;
    G = {
      seq: [rint(0, 3)], idx: 0, showing: true, showT: 0, flash: -1,
      round: 1, fails: 0, rounds: 3, step: 0,
      tick(dt) {
        if (this.showing) {
          this.showT += dt;
          const per = 0.42;
          const i = Math.floor(this.showT / per);
          this.flash = (i < this.seq.length) ? this.seq[i] : -1;
          // beep on each new step
          if (i !== this.idx) {
            this.idx = i;
            if (i < this.seq.length) AudioSys.key && AudioSys.key();
          }
          if (this.showT > this.seq.length * per + 0.25) {
            this.showing = false; this.showT = 0; this.step = 0; this.flash = -1;
          }
          return;
        }
        if (ptr.pressed) {
          const { w, h } = sizeCanvas() || { w: 300, h: 240 };
          const R = Math.min(w, h) * 0.34, cx = w / 2, cy = h / 2;
          const ang = Math.atan2(ptr.y - cy, ptr.x - cx);
          if (Math.hypot(ptr.x - cx, ptr.y - cy) < R * 0.55 || Math.hypot(ptr.x - cx, ptr.y - cy) > R * 1.15) return;
          let q = Math.floor(((ang + Math.PI * 2.5) % (Math.PI * 2)) / (Math.PI / 2));
          q = q % 4;
          this.step++;
          if (this.seq[this.step - 1] !== q) {
            this.fails++; AudioSys.deny && AudioSys.deny();
            if (this.fails >= 3) { finish(0); return; }
            this.showing = true; this.showT = 0; this.idx = -1; this.step = 0;
            return;
          }
          AudioSys.key && AudioSys.key();
          if (this.step >= this.seq.length) {
            if (this.round >= this.rounds) { finish(1 - this.fails * 0.2); return; }
            this.round++; this.seq.push(rint(0, 3));
            this.showing = true; this.showT = 0; this.idx = -1; this.step = 0;
          }
        }
      },
      draw() {
        const { w, h } = sizeCanvas() || { w: 300, h: 240 };
        const P = palette();
        ctx.clearRect(0, 0, w, h);
        const R = Math.min(w, h) * 0.34, cx = w / 2, cy = h / 2;
        for (let i = 0; i < 4; i++) {
          const a0 = (i / 4) * Math.PI * 2 - Math.PI * 0.75;
          const on = this.flash === i;
          ctx.beginPath();
          ctx.arc(cx, cy, R, a0 + 0.10, a0 + Math.PI / 2 - 0.10);
          ctx.strokeStyle = on ? P.bright : 'rgba(99,255,162,.28)';
          ctx.lineWidth = on ? 22 : 16;
          ctx.stroke();
        }
        ctx.fillStyle = P.dim; ctx.font = '10px ui-monospace,monospace';
        ctx.textAlign = 'center';
        ctx.fillText(this.showing ? 'WATCH' : 'REPEAT', cx, cy + 4);
        ctx.textAlign = 'left';
        setScore(`ROUND ${this.round}/${this.rounds} · LEN ${this.seq.length}`);
        setTime(this.showing ? 'memorise the pattern' : 'tap the pads in order');
      },
    };
    setHead('SEQUENCE', 'watch, then repeat');
    wirePointer();
    doneCb = opt.done;
  }

  /* ==================================================================
     9. PORTMAP — route a packet
     A small mesh; tap hosts in order from entry to exit. Wrong hop, retry.
     ================================================================== */
  function gamePortMap(opt) {
    const nodes = 6;
    const layout = Array.from({ length: nodes }, (_, i) => ({
      x: 0.12 + (i % 3) * 0.38, y: 0.24 + Math.floor(i / 3) * 0.48,
    }));
    const path = [0, rint(1, 2), rint(3, 4), 5];
    // dedupe consecutive
    const clean = path.filter((v, i) => path.indexOf(v) === i);
    G = {
      path: clean, at: 0, wrong: 0, flash: 0,
      tick(dt) {
        if (this.flash > 0) this.flash -= dt * 3;
        if (ptr.pressed) {
          const { w, h } = sizeCanvas() || { w: 300, h: 240 };
          let best = -1, bd = 1e9;
          layout.forEach((n, i) => {
            const d = Math.hypot(ptr.x - n.x * w, ptr.y - n.y * h);
            if (d < bd) { bd = d; best = i; }
          });
          if (bd > 40) return;
          if (best === this.path[this.at + 1]) {
            this.at++; this.flash = 1; AudioSys.key && AudioSys.key();
            if (this.at >= this.path.length - 1) finish(1 - this.wrong * 0.15);
          } else {
            this.wrong++; AudioSys.deny && AudioSys.deny();
            if (this.wrong >= 4) finish(0);
          }
        }
      },
      draw() {
        const { w, h } = sizeCanvas() || { w: 300, h: 240 };
        const P = palette();
        ctx.clearRect(0, 0, w, h);
        // links
        ctx.strokeStyle = 'rgba(99,255,162,.12)';
        for (let i = 0; i < nodes; i++) for (let j = i + 1; j < nodes; j++) {
          if ((i + j) % 2 === 0) {
            ctx.beginPath();
            ctx.moveTo(layout[i].x * w, layout[i].y * h);
            ctx.lineTo(layout[j].x * w, layout[j].y * h);
            ctx.stroke();
          }
        }
        // path so far
        ctx.strokeStyle = P.bright; ctx.lineWidth = 2;
        for (let i = 0; i < this.at; i++) {
          const a = layout[this.path[i]], b = layout[this.path[i + 1]];
          ctx.beginPath(); ctx.moveTo(a.x * w, a.y * h); ctx.lineTo(b.x * w, b.y * h); ctx.stroke();
        }
        layout.forEach((n, i) => {
          const onPath = this.path.indexOf(i) >= 0;
          const cur = this.path[this.at] === i;
          ctx.fillStyle = cur ? P.bright : onPath ? P.ph : P.dim;
          ctx.beginPath(); ctx.arc(n.x * w, n.y * h, cur ? 7 : 4.5, 0, 7); ctx.fill();
          if (i === this.path[0] || i === this.path[this.path.length - 1]) {
            ctx.font = '9px ui-monospace,monospace';
            ctx.fillStyle = P.dim;
            ctx.fillText(i === this.path[0] ? 'IN' : 'OUT', n.x * w - 6, n.y * h + 20);
          }
        });
        setScore(`HOP ${this.at}/${this.path.length - 1} · WRONG ${this.wrong}`);
        setTime('route entry → exit');
      },
    };
    setHead('PORTMAP', 'tap the next hop in the path');
    wirePointer();
    doneCb = opt.done;
  }

  /* ==================================================================
     10. DECRYPT — substitution word
     A caesar-shifted word; adjust the shift with + / − until readable.
     ================================================================== */
  const WORDS = ['LANTERN', 'QUIET', 'DISTRICT', 'MARROW', 'KESTREL', 'SABLE',
    'NIGHTSOIL', 'ORCHARD', 'PAYLOAD', 'SUBNET', 'COLDKEY', 'FRACTURE'];
  function gameDecrypt(opt) {
    const word = pick(WORDS);
    G = {
      shift: rint(1, 25), need: 0, correct: rint(1, 25),
      tick() {
        if (ptr.pressed) {
          const { w, h } = sizeCanvas() || { w: 300, h: 160 };
          const cy = h * 0.72;
          if (ptr.y > cy - 24 && ptr.y < cy + 24) {
            if (ptr.x < w / 2) this.shift = (this.shift + 25) % 26;
            else this.shift = (this.shift + 1) % 26;
            AudioSys.key && AudioSys.key();
          }
        }
        if (this.shift === this.correct) finish(1);
      },
      draw() {
        const { w, h } = sizeCanvas() || { w: 300, h: 160 };
        const P = palette();
        ctx.clearRect(0, 0, w, h);
        const dec = word.split('').map(ch => {
          const i = ch.charCodeAt(0) - 65;
          return String.fromCharCode(65 + ((i + this.shift) % 26));
        }).join('');
        ctx.textAlign = 'center';
        ctx.font = '700 26px ui-monospace,monospace';
        const solved = this.shift === this.correct;
        ctx.fillStyle = solved ? P.bright : P.ph;
        ctx.fillText(dec, w / 2, h * 0.36);
        // buttons
        ctx.font = '700 20px ui-monospace,monospace';
        ctx.fillStyle = P.dim;
        ctx.fillText('◀', w * 0.22, h * 0.76);
        ctx.fillText('▶', w * 0.78, h * 0.76);
        ctx.font = '10px ui-monospace,monospace';
        ctx.fillText('SHIFT ' + this.shift, w / 2, h * 0.9);
        ctx.textAlign = 'left';
        setScore(solved ? 'DECRYPTED' : 'brute force the shift');
        setTime('tap ◀ ▶');
      },
    };
    // the shifted display should start unreadable: set shift so it is wrong
    if (G.shift === word.charCodeAt(0) - 65) G.shift = (G.shift + 7) % 26;
    setHead('DECRYPT', 'find the shift that makes it a word');
    wirePointer();
    doneCb = opt.done;
  }

  /* ==================================================================
     11. FACEMATCH — identify
     Six faces, one belongs to the name. Two rounds.
     ================================================================== */
  function gameFaceMatch(opt) {
    const people = (opt.people || People.roster).slice();
    if (people.length < 6) return gameHashGrid(opt);       // graceful degrade
    const build = () => {
      const pool = people.slice().sort(() => Math.random() - 0.5).slice(0, 6);
      const answer = Math.floor(Math.random() * 6);
      return { pool, answer };
    };
    G = {
      round: 1, rounds: 2, wrong: 0, flash: 0,
      ...build(),
      tick(dt) {
        if (this.flash > 0) this.flash -= dt * 3;
        if (ptr.pressed) {
          const { w, h } = sizeCanvas() || { w: 300, h: 240 };
          const cols = 3, rows = 2;
          const cw = w / cols, chh = (h - 22) / rows;
          const cx = Math.floor(ptr.x / cw), cy = Math.floor((ptr.y - 22) / chh);
          const idx = cy * cols + cx;
          if (idx < 0 || idx > 5) return;
          if (idx === this.answer) {
            AudioSys.key && AudioSys.key();
            if (this.round >= this.rounds) { finish(1 - this.wrong * 0.25); return; }
            this.round++;
            const b = build(); this.pool = b.pool; this.answer = b.answer;
          } else {
            this.wrong++; AudioSys.deny && AudioSys.deny();
            if (this.wrong >= 3) finish(0);
          }
        }
      },
      draw() {
        const { w, h } = sizeCanvas() || { w: 300, h: 240 };
        const P = palette();
        ctx.clearRect(0, 0, w, h);
        ctx.font = '700 11px ui-monospace,monospace';
        ctx.fillStyle = P.bright;
        ctx.fillText('IDENTIFY: ' + this.pool[this.answer].name.toUpperCase(), 8, 14);
        const cols = 3, rows = 2, cw = w / cols, chh = (h - 22) / rows;
        for (let i = 0; i < 6; i++) {
          const x = (i % cols) * cw, y = 22 + Math.floor(i / cols) * chh;
          const p = this.pool[i];
          // draw a small face into an offscreen once per frame is fine
          const f = People.faceOf(p.name);
          drawFaceThumb(x + 6, y + 4, cw - 12, chh - 8, f, P);
          ctx.strokeStyle = 'rgba(99,255,162,.16)';
          ctx.strokeRect(x + 4, y + 3, cw - 8, chh - 6);
        }
        setScore(`ROUND ${this.round}/${this.rounds} · WRONG ${this.wrong}`);
        setTime('tap the matching face');
      },
    };
    setHead('FACEMATCH', 'only one face is in the record');
    wirePointer();
    doneCb = opt.done;
  }

  /* a compact face painter that works inside the game canvas */
  function drawFaceThumb(x, y, w, h, f, P) {
    const cx = x + w / 2, cy = y + h / 2;
    const R = Math.min(w, h) * 0.4;
    const fw = R * f.width;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = f.skin[1];
    ctx.beginPath(); ctx.ellipse(cx, cy + R * 1.5, fw * 1.4, R * 0.8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = f.skin[0];
    ctx.beginPath(); ctx.ellipse(cx, cy, fw, R * 1.1, 0, 0, 7); ctx.fill();
    if (!f.bald) {
      ctx.fillStyle = f.hair;
      ctx.beginPath();
      ctx.ellipse(cx, cy - R * (0.35 + f.hairline * 0.3), fw * 1.02, R * 0.8, 0, Math.PI, 0);
      ctx.fill();
    }
    const ey = cy - R * 0.08 + (f.eyeY - 0.42) * R;
    const ex = fw * f.eyeGap;
    [-1, 1].forEach(s => {
      ctx.fillStyle = '#f4efe8';
      ctx.beginPath(); ctx.ellipse(cx + s * ex, ey, R * 0.19 * f.eyeSize, R * 0.13 * f.eyeSize, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#14100e';
      ctx.beginPath(); ctx.arc(cx + s * ex, ey, R * 0.07 * f.eyeSize, 0, 7); ctx.fill();
    });
    ctx.strokeStyle = 'rgba(60,20,20,.5)'; ctx.lineWidth = 1.4;
    const my = ey + R * (0.26 + f.nose * 0.22) + R * 0.2;
    ctx.beginPath();
    ctx.moveTo(cx - fw * 0.2, my); ctx.quadraticCurveTo(cx, my + R * 0.1, cx + fw * 0.2, my);
    ctx.stroke();
    if (f.beard) {
      ctx.fillStyle = f.hair; ctx.globalAlpha = 0.28;
      ctx.beginPath(); ctx.ellipse(cx, cy + R * 0.62, fw * 0.8, R * 0.42, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.globalAlpha = 0.1; ctx.fillStyle = P.ph;
    for (let yy = y; yy < y + h; yy += 3) ctx.fillRect(x, yy, w, 1);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /* ==================================================================
     12. DUPLICATE — spot the forged record
     Two records, one field differs from the fingerprint. Pick it.
     ================================================================== */
  function gameDuplicate(opt) {
    const fields = ['TIME', 'PLACE', 'DEVICE', 'AMOUNT', 'WITNESS', 'TAG'];
    const build = () => {
      const ans = rint(0, fields.length - 1);
      return { ans, A: fields.map(() => rint(10, 99)), B: fields.map((_, i) => i === ans ? 0 : 0) };
    };
    G = {
      b: build(), wrong: 0, flash: 0,
      tick(dt) { if (this.flash > 0) this.flash -= dt * 3; },
      draw() {
        const { w, h } = sizeCanvas() || { w: 300, h: 220 };
        const P = palette();
        ctx.clearRect(0, 0, w, h);
        const f = this.b;
        // fill B to match A except the forged field
        const rowH = (h - 30) / fields.length;
        ctx.font = '10px ui-monospace,monospace';
        fields.forEach((name, i) => {
          const y = 24 + i * rowH;
          const aVal = 'ID-' + (100 + i * 7 + 3);
          const bVal = i === f.ans ? 'ID-' + (100 + i * 7 + 9) : aVal;
          ctx.fillStyle = P.dim;
          ctx.fillText(name, 8, y);
          ctx.fillStyle = i === f.ans && this.flash > 0 ? '#fff' : P.ph;
          ctx.fillText(aVal, w * 0.36, y);
          ctx.fillText(bVal, w * 0.7, y);
          ctx.strokeStyle = 'rgba(99,255,162,.08)';
          ctx.beginPath(); ctx.moveTo(8, y + 8); ctx.lineTo(w - 8, y + 8); ctx.stroke();
        });
        ctx.fillStyle = P.bright;
        ctx.fillText('A', w * 0.36, 12);
        ctx.fillText('B', w * 0.7, 12);
        setScore(`WRONG ${this.wrong}`);
        setTime('tap the forged field');
      },
      tap() {
        // handled by pointer in tick
      },
    };
    // pointer: row = which field
    G.tick = function (dt) {
      if (this.flash > 0) this.flash -= dt * 3;
      if (ptr.pressed) {
        const { w, h } = sizeCanvas() || { w: 300, h: 220 };
        const rowH = (h - 30) / fields.length;
        const idx = Math.floor((ptr.y - 24) / rowH);
        if (idx < 0 || idx > fields.length - 1) return;
        if (idx === this.b.ans) { AudioSys.key && AudioSys.key(); finish(1 - this.wrong * 0.2); }
        else { this.wrong++; this.flash = 0.4; AudioSys.deny && AudioSys.deny(); if (this.wrong >= 2) finish(0); }
      }
    };
    setHead('DUPLICATE', 'one field is forged — tap it');
    wirePointer();
    doneCb = opt.done;
  }

  /* ==================================================================
     13. SCAN — hold a beam on a moving target
     Keep the crosshair within the target for 3 seconds total.
     ================================================================== */
  function gameScan(opt) {
    G = {
      t: 0, tx: 0.5, ty: 0.5, vx: 0.18, vy: 0.13, hold: 0, need: 3, lock: false,
      tick(dt) {
        this.t += dt;
        this.tx += this.vx * dt; this.ty += this.vy * dt;
        if (this.tx < 0.14 || this.tx > 0.86) this.vx *= -1;
        if (this.ty < 0.24 || this.ty > 0.8) this.vy *= -1;
        this.tx = clamp(this.tx, 0.14, 0.86); this.ty = clamp(this.ty, 0.24, 0.8);
        this.lock = false;
        // pointer position must be over the target
        const { w, h } = sizeCanvas() || { w: 300, h: 220 };
        const d = Math.hypot(ptr.x - this.tx * w, ptr.y - this.ty * h);
        if (d < 26) { this.lock = true; this.hold += dt; }
        else this.hold = Math.max(0, this.hold - dt * 0.6);
        if (this.hold >= this.need) finish(1);
      },
      draw() {
        const { w, h } = sizeCanvas() || { w: 300, h: 220 };
        const P = palette();
        ctx.clearRect(0, 0, w, h);
        // target
        const tx = this.tx * w, ty = this.ty * h;
        ctx.strokeStyle = this.lock ? P.bright : P.ph;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(tx, ty, 16, 0, 7); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(tx - 22, ty); ctx.lineTo(tx + 22, ty); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(tx, ty - 22); ctx.lineTo(tx, ty + 22); ctx.stroke();
        // reticle at pointer
        ctx.strokeStyle = 'rgba(255,255,255,.35)';
        ctx.beginPath(); ctx.arc(ptr.x || w / 2, ptr.y || h / 2, 8, 0, 7); ctx.stroke();
        // progress
        ctx.fillStyle = 'rgba(99,255,162,.15)';
        ctx.fillRect(10, h - 14, w - 20, 6);
        ctx.fillStyle = P.bright;
        ctx.fillRect(10, h - 14, (w - 20) * (this.hold / this.need), 6);
        setScore(this.lock ? 'LOCKED' : 'SEARCHING');
        setTime('hold the beam on the target');
      },
    };
    setHead('SCAN', 'drag the reticle and hold it on target');
    wirePointer();
    if (cv) { cv.onpointerdown = e => { ptr.down = true; const r = cv.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; }; }
    doneCb = opt.done;
  }

  /* ==================================================================
     14. BALANCE — power bridge
     Two bars drift toward opposite extremes. Keep them level for 6s
     by flipping the switch when it drifts past the band.
     ================================================================== */
  function gameBalance(opt) {
    G = {
      v: 0, drift: 0.0, dir: 1, hold: 0, need: 6, fails: 0,
      tick(dt) {
        this.drift += dt * 0.55 * this.dir;
        this.v = Math.sin(this.drift * 2.1) * 0.5 + (this.cur = (this.cur || 0)) + rnd(-0.01, 0.01);
        this.v = clamp(this.v, -1, 1);
        if (ptr.pressed) { this.cur = -(this.cur || 0); this.v = -(this.v); }
        if (Math.abs(this.v) < 0.22) this.hold += dt;
        else this.hold = Math.max(0, this.hold - dt * 1.4);
        if (this.hold >= this.need) finish(1);
      },
      draw() {
        const { w, h } = sizeCanvas() || { w: 300, h: 200 };
        const P = palette();
        ctx.clearRect(0, 0, w, h);
        const cx = w / 2, midY = h / 2;
        const bh = h * 0.36, bw = w * 0.16;
        [-1, 1].forEach((side, i) => {
          const x = cx + side * w * 0.22 - bw / 2;
          const fill = clamp(0.5 + (this.v * (side > 0 ? 1 : -1)) * 0.5, 0, 1);
          ctx.strokeStyle = P.line; ctx.lineWidth = 1;
          ctx.strokeRect(x, midY - bh / 2, bw, bh);
          ctx.fillStyle = Math.abs(this.v) < 0.22 ? P.bright : P.ph;
          ctx.fillRect(x, midY + bh / 2 - bh * fill, bw, bh * fill);
        });
        // band
        ctx.fillStyle = 'rgba(99,255,162,.1)';
        ctx.fillRect(8, midY - bh / 2 - 22, w - 16, 12);
        ctx.fillStyle = P.dim; ctx.font = '9px ui-monospace,monospace';
        ctx.fillText('LEVEL BAND', 10, midY - bh / 2 - 25);
        // needle
        const ny = midY - this.v * bh * 0.5;
        ctx.strokeStyle = Math.abs(this.v) < 0.22 ? P.bright : '#ff5a5a';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(10, ny); ctx.lineTo(w - 10, ny); ctx.stroke();
        setScore(`STABLE ${this.hold.toFixed(1)}/${this.need}s · Δ ${this.v.toFixed(2)}`);
        setTime('tap to flip the charge');
      },
    };
    setHead('BALANCE', 'tap to flip direction · keep it level');
    wirePointer();
    doneCb = opt.done;
  }

  /* ==================================================================
     PUBLIC RUN
     ================================================================== */
  const REGISTRY = {
    strike: { fn: gameStrike, label: 'STRIKE' },
    pulse: { fn: gamePulse, label: 'PULSE' },
    mirror: { fn: gameMirror, label: 'MIRROR' },
    layers: { fn: gameLayers, label: 'LAYERS' },
    hashgrid: { fn: gameHashGrid, label: 'HASHGRID' },
    wirecut: { fn: gameWireCut, label: 'WIRECUT' },
    freq: { fn: gameFreq, label: 'FREQ' },
    sequence: { fn: gameSequence, label: 'SEQUENCE' },
    portmap: { fn: gamePortMap, label: 'PORTMAP' },
    decrypt: { fn: gameDecrypt, label: 'DECRYPT' },
    facematch: { fn: gameFaceMatch, label: 'FACEMATCH' },
    duplicate: { fn: gameDuplicate, label: 'DUPLICATE' },
    scan: { fn: gameScan, label: 'SCAN' },
    balance: { fn: gameBalance, label: 'BALANCE' },
  };

  function run(kind, opts, done) {
    const spec = REGISTRY[kind] || REGISTRY.strike;
    if (!mount()) { if (done) done(1, false); return; }  // no host: fail open
    const opt = Object.assign({ difficulty: 1, done }, opts || {});
    spec.fn(opt);
  }

  function stop() {
    unmount();
    doneCb = null;
  }

  return { run, stop, REGISTRY, list: () => Object.keys(REGISTRY) };
})();
