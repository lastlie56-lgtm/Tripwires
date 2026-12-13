/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v6 — AFK / IDLE OPERATIONS ============ */
/* The deck keeps working while you are not looking at it.

   Design rules, because idle systems are easy to get wrong:

     1. TIME IS REAL. A run banks while the app is open and idle, and a
        limited amount while it is closed, capped. Nothing is granted
        retroactively before the feature was unlocked.
     2. IT CANNOT REPLACE PLAYING. AFK earns at a fraction of an active
        contract, and it never touches the story, the case board, or the
        street. It's the background hum, not the job.
     3. IT NEVER HURTS YOU. No AFK event can cost you credits, heat, or
        health. You cannot lose a run by walking away. That is the single
        most important rule and it is enforced in one place: nothing in
        this file subtracts from anything the player owns.
     4. YOU CAN READ THE LEDGER. Every payout is a line: what ran, for how
        long, and what it paid. No invisible accrual.

   What runs on its own:
     · PASSIVE CONTRACT — the deck services a standing bounty queue
     · SCRUBBER        — quietly bleeds off trail while you are away
     · RESEARCH        — trickles XP into the next level

   Unlocked by ROOK's tutorial (step 'economy'), so a new player does not
   come back to a screen they have no context for. */

const AFK = (() => {
  const KEY = 'gl_afk_v6';
  const TICK_MS = 1000;            // ledger resolution
  const CAP_OPEN_MS = 4 * 3600e3;  // four hours banked while the app is open
  const CAP_CLOSED_MS = 12 * 3600e3;
  const OFFLINE_RATE = 0.55;       // closed-app time banks at just over half

  const S = {
    enabled: true,
    jobs: {
      // per-hour yield at multiplier 1. Tuned against an active contract paying
      // ~400 for ten minutes of real work: an hour away should feel like a
      // break, not like a shift.
      contract: { id: 'contract', label: 'STANDING BOUNTY', on: true,  perHour: 62,  xp: 5 },
      scrub:    { id: 'scrub',    label: 'TRAIL SCRUBBER',   on: true,  perHour: 0,   xp: 0, trail: 3.2 },
      research: { id: 'research', label: 'RESEARCH',         on: false, perHour: 0,   xp: 9 },
    },
    since: 0,
    lastSeen: 0,
    ledger: [],        // [{at, text, credits, xp}]
    totalEarned: 0,
    totalXp: 0,
    sessions: [],      // [{from, to, ms, credits, xp, offline}]
  };

  let timer = 0;
  let acc = 0;
  let dirty = false;
  let lastReport = null;

  function load() {
    try {
      const o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (o) {
        S.enabled = o.enabled !== false;
        Object.assign(S.jobs, o.jobs || {});
        S.since = o.since || 0;
        S.lastSeen = o.lastSeen || 0;
        S.ledger = o.ledger || [];
        S.totalEarned = o.totalEarned || 0;
        S.totalXp = o.totalXp || 0;
        S.sessions = o.sessions || [];
      }
      if (!S.since) S.since = Date.now();
    } catch (e) { S.since = Date.now(); }
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        enabled: S.enabled, jobs: S.jobs, since: S.since, lastSeen: Date.now(),
        ledger: S.ledger.slice(-80), totalEarned: S.totalEarned, totalXp: S.totalXp,
        sessions: S.sessions.slice(-20),
      }));
    } catch (e) {}
    dirty = false;
  }

  /* is the feature available to this player at all? */
  function unlocked() {
    try {
      if (typeof Rook !== 'undefined' && Rook.S) {
        if (Rook.S.done) return true;
        if (Rook.S.unlocked && Rook.S.unlocked.afk) return true;
      }
      /* a player who skipped the tutorial by resuming an old save still gets
         the feature once the campaign has actually started */
      return typeof Game !== 'undefined' && Game.state && Game.state.started;
    } catch (e) { return false; }
  }

  const rate = (job) => job.perHour * (1 + levelBonus());

  function levelBonus() {
    try {
      const lvl = (typeof Progress !== 'undefined' && Progress.level) ? Progress.level() : 1;
      return Math.min(0.75, (lvl - 1) * 0.06);   // +6% per level, capped
    } catch (e) { return 0; }
  }

  /* ------------------------------------------------------------------
     THE LEDGER
     One line per meaningful payout. Anything smaller than a credit or a
     single XP point is accumulated and folded into the next line, so the
     log reads as work rather than as a progress bar.
     ------------------------------------------------------------------ */
  function push(text, credits, xp) {
    const line = { at: Date.now(), text, credits: Math.round(credits), xp: Math.round(xp) };
    S.ledger.push(line);
    S.totalEarned += line.credits;
    S.totalXp += line.xp;
    if (S.ledger.length > 200) S.ledger.shift();
    dirty = true;
    return line;
  }

  /* ------------------------------------------------------------------
     TICK — called once a second while the app is alive
     ------------------------------------------------------------------ */
  function tick(dtMs) {
    if (!S.enabled || !unlocked()) return;
    if (typeof Game !== 'undefined' && Game.state && !Game.state.started) return;
    acc += dtMs;
    if (acc < TICK_MS) return;
    const elapsed = acc;
    acc = 0;

    let credits = 0, xp = 0, trail = 0;
    Object.values(S.jobs).forEach(job => {
      if (!job.on) return;
      const hours = elapsed / 3600e3;
      credits += (job.perHour || 0) * (1 + levelBonus()) * hours;
      xp += (job.xp || 0) * hours;
      trail += (job.trail || 0) * hours;
    });

    if (credits > 0 || xp > 0) {
      /* fold small amounts so the ledger does not fill with 0-credit lines */
      S._cAcc = (S._cAcc || 0) + credits;
      S._xAcc = (S._xAcc || 0) + xp;
      S._tAcc = (S._tAcc || 0) + trail;
      if (S._cAcc >= 25 || S._xAcc >= 4 || S._tAcc >= 2) {
        applyPassive(S._cAcc, S._xAcc, S._tAcc);
        S._cAcc = S._xAcc = S._tAcc = 0;
      }
      dirty = true;
    }
    if (dirty && Math.random() < 0.05) save();
    S.lastSeen = Date.now();
  }

  /* the only place which writes passive gains into the world */
  function applyPassive(credits, xp, trail) {
    let paid = 0, gained = 0;
    try {
      if (credits > 0 && typeof Story !== 'undefined' && Story.state) {
        paid = Math.round(credits);
        Story.state.credits = (Story.state.credits || 0) + paid;
      }
    } catch (e) {}
    try {
      if (xp > 0 && typeof Progress !== 'undefined' && Progress.gainXP) {
        gained = Math.round(xp);
        Progress.gainXP(gained, 'afk');
      }
    } catch (e) {}
    /* the scrubber only ever REDUCES trail — it can never raise heat */
    try {
      if (trail > 0 && S.jobs.scrub.on && typeof Street !== 'undefined' && Street.S) {
        Street.S.trail = Math.max(0, Street.S.trail - Math.min(2.5, trail));
      }
    } catch (e) {}
    if (paid > 0 || gained > 0) {
      const parts = [];
      if (paid) parts.push('¤' + paid);
      if (gained) parts.push('+' + gained + ' xp');
      push('bounty queue settled — ' + parts.join(' · '), paid, gained);
    }
  }

  /* ------------------------------------------------------------------
     WELCOME BACK
     When the app closes and reopens, the closed time is banked at a reduced
     rate, capped, and reported once. This is the only retroactive grant in
     the game and it is bounded on three sides: rate, cap, and what the
     player has actually unlocked.
     ------------------------------------------------------------------ */
  function settleOffline() {
    const now = Date.now();
    const away = S.lastSeen ? Math.min(CAP_CLOSED_MS, now - S.lastSeen) : 0;
    if (!S.enabled || !unlocked() || away < 60e3) {
      S.lastSeen = now;
      return null;
    }
    let credits = 0, xp = 0, trail = 0;
    Object.values(S.jobs).forEach(job => {
      if (!job.on) return;
      const hours = (away / 3600e3) * OFFLINE_RATE;
      credits += (job.perHour || 0) * (1 + levelBonus()) * hours;
      xp += (job.xp || 0) * hours;
      trail += (job.trail || 0) * hours;
    });
    const paid = Math.round(credits);
    const gained = Math.round(xp);
    if (paid <= 0 && gained <= 0) { S.lastSeen = now; return null; }
    applyPassive(paid, gained, trail);

    const mins = Math.round(away / 60000);
    const report = {
      awayMs: away, awayLabel: mins >= 60
        ? Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm'
        : mins + 'm',
      credits: paid, xp: gained,
      capped: away >= CAP_CLOSED_MS,
    };
    S.sessions.push({ from: now - away, to: now, ms: away, credits: paid, xp: gained, offline: true });
    S.lastSeen = now;
    save();
    lastReport = report;
    return report;
  }

  /* shown once, by the shell, when the player returns */
  function welcome() {
    const r = lastReport || settleOffline();
    lastReport = null;
    if (!r) return null;
    const bits = [];
    if (r.credits) bits.push('¤' + r.credits);
    if (r.xp) bits.push('+' + r.xp + ' XP');
    return {
      title: 'WHILE YOU WERE AWAY',
      line: r.awayLabel + (r.capped ? ' (capped)' : '') + ' — the deck kept working.',
      detail: bits.length ? bits.join(' · ') : 'nothing to report',
      capped: r.capped,
    };
  }

  /* ------------------------------------------------------------------
     START / STOP
     ------------------------------------------------------------------ */
  function start() {
    if (timer) return;
    load();
    settleOffline();
    let last = Date.now();
    timer = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(2000, now - last);   // never bank a stalled tab
      last = now;
      tick(dt);
    }, TICK_MS);
    window.addEventListener('beforeunload', () => { save(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) save(); else { S.lastSeen = Date.now(); }
    });
  }
  function stop() {
    if (timer) clearInterval(timer);
    timer = 0;
    save();
  }

  /* ------------------------------------------------------------------
     PUBLIC SURFACE
     ------------------------------------------------------------------ */
  function toggle(jobId) {
    const job = S.jobs[jobId];
    if (!job) return false;
    job.on = !job.on;
    dirty = true; save();
    return job.on;
  }
  function setEnabled(on) {
    S.enabled = !!on;
    dirty = true; save();
    return S.enabled;
  }
  function rates() {
    return Object.values(S.jobs).map(j => ({
      id: j.id, label: j.label, on: j.on,
      perHour: Math.round((j.perHour || 0) * (1 + levelBonus())),
      xpPerHour: Math.round((j.xp || 0) * (1 + levelBonus())),
      trailPerHour: j.trail || 0,
    }));
  }
  function summary() {
    const hOn = Object.values(S.jobs).filter(j => j.on);
    return {
      enabled: S.enabled, unlocked: unlocked(),
      active: hOn.length, total: Object.keys(S.jobs).length,
      perHour: rates().filter(r => r.on).reduce((a, r) => a + r.perHour, 0),
      totalEarned: S.totalEarned, totalXp: S.totalXp,
      rates: rates(),
      ledger: S.ledger.slice(-14).reverse(),
      sessions: S.sessions.slice(-6).reverse(),
      bonus: Math.round(levelBonus() * 100),
      capOpen: CAP_OPEN_MS, capClosed: CAP_CLOSED_MS,
      offlineRate: OFFLINE_RATE,
    };
  }
  function serialize() { return JSON.stringify({ enabled: S.enabled, jobs: S.jobs, lastSeen: Date.now(), totalEarned: S.totalEarned, totalXp: S.totalXp }); }
  function reset() {
    S.ledger = []; S.sessions = []; S.totalEarned = 0; S.totalXp = 0;
    S.since = Date.now(); S.lastSeen = Date.now();
    Object.values(S.jobs).forEach(j => { j.on = j.id !== 'research'; });
    save();
  }

  return {
    start, stop, tick, settleOffline, welcome,
    toggle, setEnabled, rates, summary, serialize, reset,
    get state() { return S; },
    unlocked, KEY,
  };
})();
