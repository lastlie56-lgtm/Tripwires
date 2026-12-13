/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v3 — main ============ */
const Main = (() => {
  let running = false, lastT = 0, saveAcc = 0, contractAcc = 0, opsAcc = 0;

  function bootSequence() {
    const log = document.getElementById('boot-log');
    const lines = [
      [0, 'GHOSTLINE deck os — cold boot', ''],
      [280, 'mounting /deck ................. OK', 'ok'],
      [620, 'keyring ........................ failsafe seal armed', 'warn'],
      [980, 'mesh uplink .................... OK', ''],
      [1340, 'mailbox ........................ 1 unread', 'warn'],
      [1700, 'contract board ................. live', 'ok'],
      [2060, 'phone line ..................... docked', 'ok'],
      [2360, 'onion browser .................. warm', 'ok'],
      [2660, 'failsafe process "ROOK" ........ ARMED', 'warn'],
      [3000, '', ''],
      [3180, 'G H O S T L I N E', 'big'],
      [3380, 'a night shift with ghosts in it', ''],
    ];
    lines.forEach(([t, txt, cls]) => {
      setTimeout(() => {
        const d = document.createElement('div');
        d.textContent = txt;
        if (cls) d.className = cls;
        log.appendChild(d);
        AudioSys.key();
      }, t);
    });
    setTimeout(() => document.getElementById('btn-link').classList.remove('hidden'), 3500);
  }

  function startSession(restored) {
    AudioSys.init(); AudioSys.resume();
    document.getElementById('boot').classList.add('hidden');
    Term.banner();
    UI.setNode();
    UI.refreshChips();
    Term.bindInput();
    document.getElementById('cmd').focus();
    running = true;
    if (typeof Tension !== 'undefined') { try { Tension.start(); Tension.poll(); } catch (e) {} }
    lastT = performance.now();
    requestAnimationFrame(loop);
    initOpsPanel();
    if (restored) {
      UI.print('session restored. the mesh remembers you.', 'dim');
      setTimeout(() => UI.toast('Welcome back, operator.', 'gold'), 600);
    }
  }

  /* ---------- ops panel (landscape right rail) ---------- */
  let opsMapCv = null, opsFaceCv = null, opsRAF = 0;
  function initOpsPanel() {
    const panel = document.getElementById('ops-panel');
    if (!panel) return;
    opsMapCv = document.getElementById('ops-canvas');
    opsFaceCv = document.getElementById('ops-face-canvas');
    opsRAF = requestAnimationFrame(opsLoop);
    refreshOpsFeed();
  }
  let opsLast = 0;
  function opsLoop(now) {
    const dt = Math.min(.1, (now - opsLast) / 1000) || .016;
    opsLast = now;
    const visible = getComputedStyle(document.getElementById('ops-panel')).display !== 'none';
    if (visible && opsMapCv) drawOpsMap(opsMapCv);
    if (visible && opsFaceCv) drawOpsFace(opsFaceCv!==null?opsFaceCv:null, dt);
    opsAcc += dt;
    if (opsAcc > 2.2) { opsAcc = 0; refreshOpsFeed(); }
    opsRAF = requestAnimationFrame(opsLoop);
  }
  let faceT = 0;
  function drawOpsFace(cv, dt) {
    faceT += dt;
    const ctx = cv.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== w * dpr || cv.height !== h * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const trace = (typeof Net !== 'undefined') ? Net.S.trace / 100 : 0;
    // minimal glyph face for the ops rail: denser glyphs toward center
    const glyphs = '01<>[]{}()/\\|_-+=*#$%&@ABCDEF0123456789';
    const cols = Math.floor(w / 7), rows = Math.floor(h / 10);
    ctx.font = '8px ui-monospace,monospace';
    const cx = w / 2, cy = h / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const nx = (c - cols / 2) / (cols / 2), ny = (r - rows / 2) / (rows / 2);
        const d = Math.sqrt(nx * nx * 0.62 + ny * ny * 1.05);
        const mask = 1 - Math.min(1, d) * 1.15;
        if (mask < 0.05) continue;
        const flick = Math.sin(faceT * 2.1 + r * 0.55 + c * 0.33) * 0.5 + 0.5;
        let a = mask * 0.42 + flick * 0.12;
        if (trace > 0.55 && Math.random() < 0.02 + trace * 0.05) a = 1;
        const gl = glyphs[Math.floor(Math.random() * glyphs.length)];
        ctx.fillStyle = `rgba(99,255,162,${a.toFixed(3)})`;
        ctx.fillText(gl, c * 7 + 2, r * 10 + 8);
      }
    }
  }
  function drawOpsMap(cv) {
    const ctx = cv.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== w * dpr || cv.height !== h * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (typeof Net === 'undefined') return;
    const ips = Net.S.discovered;
    const pos = {};
    ips.forEach((ip, i) => {
      const tier = (Net.S.hosts[ip] || {}).tier || 1;
      const rad = (w * 0.12) + tier * (w * 0.09);
      const a = (i / Math.max(1, ips.length)) * Math.PI * 2 + tier * 0.8;
      pos[ip] = { x: w / 2 + Math.cos(a) * rad, y: h / 2 + Math.sin(a) * rad * 0.66 };
    });
    // links
    ctx.strokeStyle = 'rgba(99,255,162,.1)';
    ips.forEach(ip => {
      const h2 = Net.S.hosts[ip]; if (!h2) return;
      (h2.links || []).forEach(l => {
        if (pos[l] && pos[ip]) {
          ctx.beginPath(); ctx.moveTo(pos[ip].x, pos[ip].y); ctx.lineTo(pos[l].x, pos[l].y); ctx.stroke();
        }
      });
    });
    // nodes
    ips.forEach(ip => {
      const p = pos[ip]; if (!p) return;
      const rooted = Net.S.rooted[ip];
      const cur = Net.S.current === ip;
      ctx.fillStyle = cur ? '#ffc35e' : rooted ? '#63ffa2' : 'rgba(99,255,162,.55)';
      ctx.beginPath(); ctx.arc(p.x, p.y, cur ? 3.5 : 2.2, 0, 7); ctx.fill();
      if (cur) { ctx.strokeStyle = 'rgba(255,195,94,.5)'; ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, 7); ctx.stroke(); }
    });
  }
  function refreshOpsFeed() {
    const feed = document.getElementById('ops-feed');
    if (!feed) return;
    const log = (typeof Events !== 'undefined') ? Events.log().slice(0, 10) : [];
    feed.innerHTML = log.map(e => `<div class="of ${e.cls || ''}">${e.text}</div>`).join('') || '<div class="of">quiet…</div>';
    const st = document.getElementById('ops-state');
    if (st) st.textContent = Net.S.current ? 'LINKED' : 'IDLE';
  }

  /* ---------- main loop ---------- */
  function loop(now) {
    if (!running) return;
    const dt = Math.min(.25, (now - lastT) / 1000) || .016;
    lastT = now;

    // trace tick (mode-scaled)
    if (typeof Modes !== 'undefined') {
      const mult = Modes.traceMultExtra();
      if (mult === 0) Net.S.trace = 0;
      else Net.tick(dt * (mult || 1));
    } else Net.tick(dt);
    Net.processTick(now);
    Story.expireTick(dt);
    UI.setBars();

    // v3/v4 systems
    if (typeof Game !== 'undefined' && Game.state.started) Game.tick(dt);
    if (typeof Progress !== 'undefined') { Progress.tick(dt); }
    if (typeof UI4 !== 'undefined') { opsAcc += dt; if (opsAcc > .5) { opsAcc = 0; } UI4.updateHUD(); }
    else if (typeof Events !== 'undefined') { /* pre-start: no events */ }

    if (typeof FX !== 'undefined') {
      FX.setIntensity(Net.S.trace / 100);
      FX.setSpeaking(Net.S.current !== null);
    }

    const tr = Net.S.trace;
    document.body.classList.toggle('trace-alarm', tr > 75);
    if (tr > 35) AudioSys.alarm(Math.min(1, tr / 100));
    else AudioSys.alarm(0);

    saveAcc += dt;
    if (saveAcc > 20) { saveAcc = 0; save(); }
    contractAcc += dt;
    if (contractAcc > 30) { contractAcc = 0; Story.refreshContracts(); }

    requestAnimationFrame(loop);
  }

  /* ---------- version badge ---------- */
  function stampVersion() {
    const el = document.getElementById('sb-version');
    if (el && typeof GVERSION !== 'undefined') {
      el.textContent = 'v' + GVERSION.version;
      el.title = GVERSION.name + ' ' + GVERSION.version + ' · build ' + GVERSION.code +
                 ' · ' + GVERSION.channel + ' · ' + GVERSION.codename;
    }
  }

  /* ---------- navigation: groups + unlock gates ---------- */
  function bootNav() {
    if (typeof Nav === 'undefined') return;
    // defer the first paint: Story/Phone/Progress must be live before gates run
    setTimeout(() => { try { Nav.render(); } catch (e) { console.error(e); } }, 120);
    setInterval(() => { try { Nav.tickGates(); } catch (e) {} }, 3000);
  }

  /* ---------- audio boot: first gesture unlocks playback ---------- */
  function bootAudioOnce() {
    if (window.__glAudioBooted) return;
    window.__glAudioBooted = true;
    try { if (typeof Voice !== 'undefined') Voice.init && Voice.init(); } catch (e) {}
    try { if (typeof Samples !== 'undefined') Samples.probe(); } catch (e) {}
    try { if (typeof Music !== 'undefined') Music.start(); } catch (e) {}
    document.removeEventListener('pointerdown', bootAudioOnce, true);
    document.removeEventListener('keydown', bootAudioOnce, true);
  }
  document.addEventListener('pointerdown', bootAudioOnce, true);
  document.addEventListener('keydown', bootAudioOnce, true);

  /* ---------- net event wiring ---------- */
  function wireEvents() {
    Net.on((type, data) => {
      // v4: operations ladder listens to real terminal events
      if (window.Ops && type !== 'tick') {
        try { Ops.checkEvent(type, data); } catch (e) { console.error(e); }
      }
      // v4: the deck itself teaches — XP for real terminal work, small per event
      if (typeof Progress !== 'undefined') {
        if (type === 'crack') Progress.gainXP(4);
        else if (type === 'root') Progress.gainXP(12);
        else if (type === 'download') Progress.gainXP(6);
        else if (type === 'rm') Progress.gainXP(4);
        else if (type === 'login') Progress.gainXP(5);
      }
      if (type === 'root' && typeof FX !== 'undefined') FX.glitch(0.5, 300);
      if (type === 'crack' && typeof FX !== 'undefined') FX.glitch(0.3, 180);
      if (type === 'burned' && typeof FX !== 'undefined') FX.glitch(0.7, 500);
      if (type === 'traceDrop') {
        AudioSys.fail();
        UI.print('');
        UI.print('⚠ TRACE COMPLETE — ' + (Net.hostByIp(data.ip) ? Net.hostByIp(data.ip).name : data.ip) + ' closed the door on you.', 'red');
        UI.print('session terminated. passive heat +22%. be faster.', 'dim');
        UI.toast('Connection dropped — TRACE 100', 'red');
        UI.setNode();
      }
      if (type === 'burned') {
        AudioSys.fail();
        UI.print('');
        UI.print('⚠ HEAT CRITICAL — a bureau agent traced the deck.', 'red');
        UI.print('accounts seized: −' + data.lost + 'cr. the deck survives. barely.', 'dim');
        UI.toast('BURNED — credits seized', 'red');
      }
      if (type === 'respawn') UI.toast('watchdog restarted ' + data.proc, '');
      if (type === 'creds') UI.toast('KEY FOUND — ' + (Net.hostByIp(data.ip) ? Net.hostByIp(data.ip).name : data.ip), 'violet');
      UI.setBars();
    });
  }

  /* ---------- save / load ---------- */
  function save() {
    try {
      localStorage.setItem('gl_story_v2', Story.serialize());
      localStorage.setItem('gl_net_v2', Net.serialize());
      localStorage.setItem('gl_phone_v3', Phone.serialize());
      localStorage.setItem('gl_wire_v3', Wire.serialize());
      localStorage.setItem('gl_campaign_v3', Campaign.serialize());
      localStorage.setItem('gl_game_v3', Game.serialize());
      localStorage.setItem('gl_events_v3', Events.serialize());
      localStorage.setItem('gl_progress_v4', Progress.serialize());
      localStorage.setItem('gl_mall_v4', Mall.serialize());
      localStorage.setItem('gl_cards_v4', Cards.serialize());
      localStorage.setItem(Ops.KEY, Ops.serialize());
      if (typeof People !== 'undefined') localStorage.setItem('gl_people_v6', People.serialize());
    } catch (e) {}
  }
  function load() {
    try {
      const s = localStorage.getItem('gl_story_v2');
      const n = localStorage.getItem('gl_net_v2');
      if (!s || !n) return false;
      const nr = Net.restore(n);
      const sr = Story.restore(s, true);
      if (!nr || !sr) return false;
      const p = localStorage.getItem('gl_phone_v3'); if (p) Phone.restore(p);
      const w = localStorage.getItem('gl_wire_v3'); if (w) Wire.restore(w);
      const c = localStorage.getItem('gl_campaign_v3'); if (c) Campaign.restore(c);
      const g = localStorage.getItem('gl_game_v3'); if (g) Game.restore(g);
      const e = localStorage.getItem('gl_events_v3'); if (e) Events.restore(e);
      const pr = localStorage.getItem('gl_progress_v4'); if (pr) Progress.restore(pr);
      const ma = localStorage.getItem('gl_mall_v4'); if (ma) Mall.restore(ma);
      const ca = localStorage.getItem('gl_cards_v4'); if (ca) Cards.restore(ca);
      const oa = localStorage.getItem(Ops.KEY); if (oa) Ops.restore(oa);
      return true;
    } catch (e) { return false; }
  }

  function init() {
    UI.bindHandlers();
    Onboard.loadPrefs();
    Onboard.applyPrefs();
    Modes.loadBest();

    /* v6: the district's people exist before any case does. The roster is
       deterministic from a salt, so it does not need to be in the save. */
    if (typeof People !== 'undefined') {
      try {
        const saved = localStorage.getItem('gl_people_v6');
        if (!(saved && People.restore(saved))) { People.reset(); }
      } catch (e) { try { People.reset(); } catch (e2) {} }
    }

    /* v6: idle operations. Started after the save is loaded so the first
       settle can see what the player already had. */
    if (typeof AFK !== 'undefined') { try { AFK.start(); } catch (e) {} }

    const restored = load();
    if (!restored) {
      // fresh install: quiet dummy network until the campaign is chosen
      Net.newNetwork();
    }
    // dispatch tab visibility follows faction (updated after choosing)
    wireEvents();
    bootNav();
    stampVersion();
    Term.wireNetEvents();
    bootSequence();
    document.getElementById('btn-link').onclick = () => {
      if (Onboard.needsConsent()) {
        Onboard.showGate(() => Game.afterConsent());
      } else {
        Game.afterConsent();
      }
    };
    /* v6: boot into the menu. The old boot screen is still there and the
       shell fades it out when a run actually starts. */
    if (typeof Shell !== 'undefined') {
      // keep the boot log behind the menu as set dressing
      setTimeout(() => Shell.init(), 900);
    }
    // expose faction to tab bar
    const origSetTab = UI.setTab;
    window.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
    window.addEventListener('beforeunload', save);
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
    }
    // hide rotate hint after 30s so it never nags
    setTimeout(() => { const rh = document.getElementById('rotate-hint'); if (rh) rh.style.display = 'none'; }, 30000);
    // update tab visibility on faction apply
    setInterval(() => {
      const f = (typeof Game !== 'undefined') ? Game.faction() : null;
      const disp = document.getElementById('tab-dispatch');
      if (disp) disp.classList.toggle('hidden', f !== 'catcher');
    }, 1500);
  }

  /* ------------------------------------------------------------------
     v6 ENTRY FROM THE SHELL
     Three ways in: a resume, a specific mode, or a brand new run. Each
     funnels into the same session start so nothing else has to know
     which button was pressed.
     ------------------------------------------------------------------ */
  function enterFromMenu(how) {
    AudioSys.init(); AudioSys.resume();
    const boot = document.getElementById('boot');
    if (boot) boot.classList.add('hidden');

    if (how === 'resume') {
      const ok = load();
      if (ok) {
        if (typeof Game !== 'undefined' && Game.resumeQuiet) Game.resumeQuiet();
        startSession(true);
        UI.print('');
        UI.printHtml('<span class="head">── DECK RESUMED ──</span>', '');
        UI.print('the night picks up where you left it.', 'dim');
        return;
      }
      // a save that will not load is worse than no save: fall through
      how = 'mode:campaign';
    }

    const mode = how.startsWith('mode:') ? how.slice(5) : 'campaign';

    if (Onboard.needsConsent()) {
      Onboard.showGate(() => enterMode(mode));
    } else {
      enterMode(mode);
    }
  }

  function enterMode(mode) {
    startSession(false);
    if (mode === 'campaign') {
      // first launch: tutorial first, then the faction picker
      if (typeof Game !== 'undefined' && Game.needsTutorial()) {
        Game.runFirstLaunch();          // rook tutorial -> faction pick -> campaign
      } else if (typeof Game !== 'undefined') {
        const f = Game.faction();
        if (f) { Game.beginCampaign(f); startSession(true); }
        else Game.showFactionPicker(nf => Game.beginCampaign(nf));
      }
    } else if (mode === 'practice') {
      if (typeof Rook !== 'undefined') Rook.startTutorial(() => {
        UI.toast('PRACTICE COMPLETE', 'gold');
      });
    } else {
      Modes.switchMode(mode, false);
    }
    save();
  }

  function switchMode(mode) {
    if (mode === 'campaign') {
      // story mode: let the player (re)pick a side, then start that campaign fresh
      Game.showFactionPicker(f => {
        Game.beginCampaign(f);
        UI.print('');
        UI.printHtml('<span class="head">── ' + (f === 'catcher' ? 'BUREAU CONSOLE READY' : 'DECK ONLINE') + ' ──</span>', '');
        UI.print('Chapter one is live on JOBS.', 'dim');
      });
      save();
      return;
    }
    Modes.switchMode(mode, false);
    save();
  }

  return { init, save, switchMode, startSession, enterFromMenu, enterMode };
})();
window.addEventListener('DOMContentLoaded', () => Main.init());
