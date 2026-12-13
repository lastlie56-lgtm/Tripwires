/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v4 — PROGRESSION, STATS, LEVELS ============ */
/* The living layer under the game:
   - core needs: hunger, thirst, energy (drain over time, restored at the MALL)
   - wanted level (rises with crimes, falls when you scrub traces / lay low)
   - skill (grows with every successful op; gates harder work)
   - trust per client (grows when you deliver clean; gates better jobs)
   - XP + levels (fast, friendly curve — you should level every few jobs early)
   - credits (already in Story) + a separate clean-cash ledger
   Everything persists in gl_progress_v4. */

const Progress = (() => {
  const S = {
    hunger: 82, thirst: 78, energy: 90,
    wanted: 0,                 // 0..5 stars
    skill: 1,                  // 1..50
    seen: {},                  // action -> true, drives tab unlocks
    xp: 0, level: 1,
    trust: {},                 // clientId -> 0..100
    cleanCash: 0,
    perks: {},                 // unlocked perk ids
    day: 1, hours: 8,          // in-world clock
    lastTick: Date.now(),
    jobsDone: 0, jobsFailed: 0,
    deckedOut: false,          // bought the good laptop?
    lifetime: 0,               // credits earned all-time
  };

  const STAT_META = {
    hunger:  { label: 'HUNGER',  icon: '◐', inverse: true,  hint: 'eat at the mall' },
    thirst:  { label: 'THIRST',  icon: '◇', inverse: true,  hint: 'drink something' },
    energy:  { label: 'ENERGY',  icon: '⚡', inverse: true,  hint: 'sleep, or coffee' },
    wanted:  { label: 'WANTED',  icon: '★', inverse: false, hint: 'scrub your traces' },
    skill:   { label: 'SKILL',   icon: '▲', inverse: false, hint: 'every clean job' },
  };

  /* ---------- level curve: friendly ---------- */
  // XP needed for next level; deliberately gentle early so the first
  // unlocks (lvl 2, 3, 4) arrive fast, then slows a little.
  function xpFor(level) {
    // friendly curve: early levels arrive in one sitting, later ones need a few.
    // lvl2 ~95 xp, lvl5 ~400, lvl10 ~950, lvl16 ~2100 - reachable in days.
    return Math.round(55 + level * 38 + Math.pow(level, 1.55) * 8);
  }

  function gainXP(n, why) {
    const before = S.level;
    S.xp += Math.round(n);
    let ups = 0;
    while (S.xp >= xpFor(S.level) && S.level < 60) {
      S.xp -= xpFor(S.level);
      S.level++;
      ups++;
    }
    if (ups > 0) {
      AudioSys.levelUp();
      UI.toast('LEVEL ' + S.level + ' — new doors unlocked', 'gold');
      if (typeof Voice !== 'undefined') Voice.levelUp && Voice.levelUp();
      // level up restores a little vitality
      S.energy = Math.min(100, S.energy + 8);
      unlockNews(S.level);
    }
    if (why && window.UI && UI.print) UI.print('  + ' + Math.round(n) + ' xp  (' + why + ')', 'dim');
    return ups;
  }

  /* items that unlock by level */
  const UNLOCKS = {
    2: 'coffee thermos, instant noodles',
    3: 'basic USB sticks, radio scanner',
    4: 'crew: the runner',
    5: 'proximity cloner, energy drinks',
    6: 'crew: the lookout',
    7: 'burner phones, lockpick set',
    8: 'crew: the driver',
    9: 'signal jammer',
    10: 'the decked-out laptop parts',
    12: 'crew: the forger',
    14: 'camera key generator',
    16: 'crew: the inside man',
  };
  function unlockNews(lvl) {
    const items = Object.keys(UNLOCKS).filter(k => +k === lvl).map(k => UNLOCKS[k]);
    if (items.length) UI.toast('UNLOCKED — ' + items[0], 'gold');
  }

  /* ---------- stat access ---------- */
  function clampStat(v) { return Math.max(0, Math.min(100, v)); }
  function get(stat) {
    switch (stat) {
      case 'hunger': return S.hunger;
      case 'thirst': return S.thirst;
      case 'energy': return S.energy;
      case 'wanted': return S.wanted;
      case 'skill': return S.skill;
      case 'trust': return avgTrust();
      default: return 0;
    }
  }
  function avgTrust() {
    const vals = Object.values(S.trust);
    if (!vals.length) return 0;
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  }
  function trust(client) { return S.trust[client] || 0; }
  function addTrust(client, n) {
    S.trust[client] = Math.max(0, Math.min(100, (S.trust[client] || 0) + n));
  }

  /* ---------- needs ---------- */
  function eat(food) {
    // food: {fill, cost, name, kind:'food'|'drink'|'boost'}
    S.hunger = clampStat(S.hunger + (food.fill || 0));
    if (food.thirst) S.thirst = clampStat(S.thirst + food.thirst);
    if (food.energy) S.energy = clampStat(S.energy + food.energy);
    AudioSys.eat();
    UI.toast(food.name.toUpperCase() + ' — hunger ' + Math.round(S.hunger) + '%', 'gold');
  }
  function drink(d) {
    S.thirst = clampStat(S.thirst + (d.fill || 0));
    if (d.energy) S.energy = clampStat(S.energy + d.energy);
    if (d.hunger) S.hunger = clampStat(S.hunger + d.hunger);
    AudioSys.eat();
    UI.toast(d.name.toUpperCase() + ' — thirst ' + Math.round(S.thirst) + '%', 'gold');
  }
  function sleep() {
    S.energy = clampStat(S.energy + 55);
    S.hunger = clampStat(S.hunger - 6);
    S.thirst = clampStat(S.thirst - 8);
    advanceHours(6);
    UI.toast('SLEPT SIX HOURS — energy ' + Math.round(S.energy) + '%', 'gold');
  }

  /* ---------- wanted ---------- */
  function addWanted(n) {
    const was = S.wanted;
    S.wanted = Math.max(0, Math.min(5, Math.round(S.wanted + n)));
    if (S.wanted > was && S.wanted >= 3) {
      if (typeof Voice !== 'undefined') Voice.siren(1.4);
      UI.toast('WANTED LEVEL ' + '★'.repeat(S.wanted), 'red');
    }
  }
  function coolWanted(n) {
    S.wanted = Math.max(0, S.wanted - (n || 1));
    UI.toast('HEAT DOWN — wanted ' + '★'.repeat(S.wanted) + (S.wanted ? '' : ' · clean'), 'gold');
  }

  /* ---------- the clock ---------- */
  function advanceHours(h) {
    S.hours += h;
    while (S.hours >= 24) { S.hours -= 24; S.day++; }
    /* v5: whatever you ordered has been sitting on the step */
    if (typeof Mall !== 'undefined' && Mall.deliver) { try { Mall.deliver(); } catch (e) {} }
    UI.setBars && UI.setBars();
  }
  let dlAcc = 0;
  function tick(dt) {
    if (typeof Game !== 'undefined' && !Game.state.started) return;
    dlAcc += dt;
    // one "world minute" every 6 real seconds while playing
    if (dlAcc > 6) {
      dlAcc = 0;
      S.hours += 0.1;
      if (S.hours >= 24) { S.hours -= 24; S.day++; }
      if (typeof Mall !== 'undefined' && Mall.deliver) { try { Mall.deliver(); } catch (e) {} }
      // needs drift
      S.hunger = clampStat(S.hunger - 0.32);
      S.thirst = clampStat(S.thirst - 0.42);
      S.energy = clampStat(S.energy - 0.22);
      // starvation / dehydration penalties
      if (S.hunger < 12) { S.energy = clampStat(S.energy - 0.8); if (Math.random() < .08) UI.toast('you are starving — eat something', 'red'); }
      if (S.thirst < 10) { S.energy = clampStat(S.energy - 1.1); if (Math.random() < .1) UI.toast('dehydrated — drink water', 'red'); }
      // wanted cools very slowly on its own if energy is high (laying low)
      if (S.wanted > 0 && S.energy > 60 && Math.random() < .015) {
        S.wanted = Math.max(0, S.wanted - .5);
      }
      UI.setBars && UI.setBars();
    }
  }

  /* ---------- level gates ---------- */
  function canUse(itemLevel) { return S.level >= itemLevel; }

  /* ---------- serialization ---------- */
  /* record that the player has done a thing at least once. Nav uses this to
     open tabs, so a tab never appears before it has a job to do. */
  function markSeen(key) {
    if (!key) return;
    if (!S.seen) S.seen = {};
    if (!S.seen[key]) {
      S.seen[key] = true;
      if (typeof Nav !== 'undefined' && Nav.tickGates) setTimeout(() => Nav.tickGates(), 60);
    }
  }

  function serialize() { return JSON.stringify(S); }
  function restore(str) {
    try {
      const d = JSON.parse(str);
      Object.assign(S, d);
      S.trust = d.trust || {};
      S.seen = d.seen || {};
      return true;
    } catch (e) { return false; }
  }

  return {
    S, STAT_META, xpFor, gainXP, get, trust, addTrust, avgTrust,
    eat, drink, sleep, addWanted, coolWanted, advanceHours,
    tick, canUse, UNLOCKS, serialize, restore, markSeen,
    hunger: () => S.hunger, thirst: () => S.thirst, energy: () => S.energy,
    wanted: () => S.wanted, skill: () => S.skill, level: () => S.level,
  };
})();
