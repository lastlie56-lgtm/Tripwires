/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v3 — WORLD EVENTS & INCIDENTS ============ */
/* A ticker-driven incident system. Events are small, authored, and react to
   the player's faction + heat + story progress. They surface as banners in
   the status bar, log lines in TERM, and occasional forced encounters
   (raid, attack wave, blackout). Nothing here is random punishment — every
   event telegraphs, then gives a way out. */

const Events = (() => {
  const state = {
    next: 0,          // seconds until next event check
    active: null,     // { id, t, dur }
    log: [],          // { t, text, cls }
    wave: null,       // active attack wave { left, t, interval }
    raid: null,       // active raid { t, phases }
    cooldowns: {},
    fired: {},
  };

  let t = 0;

  function push(text, cls) {
    state.log.unshift({ t: Date.now(), text, cls: cls || '' });
    if (state.log.length > 40) state.log.pop();
    if (typeof UI !== 'undefined') {
      if (UI.eventBanner) UI.eventBanner(text, cls);
      if (UI.print) UI.print('▸ ' + text, cls === 'red' ? 'red' : cls === 'gold' ? 'amber' : 'dim');
    }
    if (typeof AudioSys !== 'undefined') {
      if (cls === 'red') AudioSys.alarm ? AudioSys.alarm(0.6) : null;
      else AudioSys.ping ? AudioSys.ping() : null;
    }
  }

  /* -------- event definitions -------- */
  const DEFS = [
    {
      id: 'probe_scan', w: 10,
      when: () => true,
      run() {
        push('MESH NOTICE — an unmarked node is running a slow scan across your subnet.', 'dim');
        if (typeof Net !== 'undefined') Net.S.passive = Math.min(99, Net.S.passive + 3);
      },
    },
    {
      id: 'market_tick', w: 8,
      when: () => true,
      run() {
        const names = ['cracker licenses', 'bounce proxies', 'trace scrubs', 'camera keys'];
        push('BLACK MARKET — ' + names[Math.floor(Math.random() * names.length)] + ' prices drifted overnight.', 'dim');
      },
    },
    {
      id: 'police_raid', w: 18,
      when: () => !!(typeof Game !== 'undefined' && Game.faction() === 'attacker') && Net.S.passive > 35 && t > 90,
      run() {
        state.raid = { t: 0, phase: 0, handled: false };
        push('POLICE — a squad just parked outside. kill processes, drop the trace, and act normal. NOW.', 'red');
        if (typeof UI !== 'undefined' && UI.raidOverlay) UI.raidOverlay(true);
        // the raid resolves after a short window: if trace/passive high, penalty
        state.raid.resolveAt = t + 22;
      },
    },
    {
      id: 'attack_wave', w: 16,
      when: () => !!(typeof Game !== 'undefined' && Game.faction() === 'catcher') && t > 90,
      run() {
        const n = 2 + Math.floor(Math.random() * 2);
        state.wave = { left: n, interval: 9, t: 0, total: n };
        push('ALERT — a coordinated attack series has started. ' + n + ' intrusions expected. check DISPATCH.', 'red');
        if (typeof UI !== 'undefined' && UI.toast) UI.toast('ATTACK WAVE — ' + n + ' intrusions incoming', 'red');
      },
    },
    {
      id: 'blackout', w: 6,
      when: () => (typeof Story !== 'undefined' && !!(Story.state.flags.blackoutUnlocked)),
      run() {
        push('GRID — a district block went dark. someone tripped a breaker without a work order.', 'gold');
        if (typeof FX !== 'undefined') FX.glitch(0.4, 400);
      },
    },
    {
      id: 'probe_sweep', w: 9,
      when: () => (typeof Campaign !== 'undefined' && Campaign.faction() === 'catcher') && t > 60,
      run() {
        // a live intrusion the catcher can respond to
        const target = randHostName();
        push('ALERT — active shell on ' + target + '. someone is inside the archive. check the mesh.', 'red');
        Story.state.flags.liveIntrusion = { host: target, t: Date.now() };
        if (typeof UI !== 'undefined' && UI.toast) UI.toast('LIVE INTRUSION — ' + target, 'red');
      },
    },
    {
      id: 'informant', w: 10,
      when: () => t > 120 && typeof Phone !== 'undefined' && Phone.isUnlocked('rook'),
      run() {
        const lines = [
          'a courier left a packet at the relay. it might be a key. it might be a warning.',
          'the district committee met at 03:00. nobody signed the minutes.',
          'there is a second calendar. it has your name on it now.',
        ];
        Phone.sms('rook', lines[Math.floor(Math.random() * lines.length)]);
        push('PHONE — ROOK left a message. COM tab.', 'gold');
      },
    },
    {
      id: 'crash', w: 7,
      when: () => true,
      run() {
        push('MESH — a district host went offline. the map lost a node.', 'dim');
        if (typeof FX !== 'undefined') FX.glitch(0.25, 300);
      },
    },
    {
      id: 'bureau_pressure', w: 14,
      when: () => (typeof Campaign !== 'undefined' && Campaign.faction() === 'catcher') && t > 150 && (Story.state.flags.incomingAttacks || 0) >= 2,
      run() {
        push('BUREAU — the chief wants a headcount. you have ' + (Story.state.flags.incomingAttacks || 0) + ' open intrusions and a deadline.', 'gold');
        if (typeof UI !== 'undefined' && UI.toast) UI.toast('DEADLINE — clear intrusions or take heat', 'gold');
        Net.S.passive = Math.min(100, Net.S.passive + 4);
      },
    },
    {
      id: 'tip_off', w: 12,
      when: () => (typeof Phone !== 'undefined' && Phone.unreadTotal() === 0 && t > 60),
      run() {
        const who = ['rook', 'mara'].filter(x => typeof Phone !== 'undefined' && Phone.isUnlocked(x));
        if (!who.length) return;
        const id = who[Math.floor(Math.random() * who.length)];
        const lines = {
          rook: 'ROOK: a courier left something at the relay. it might be a key. it might be a bill.',
          mara: 'MARA: I found a second calendar page. call me when you can.',
        };
        if (typeof Phone !== 'undefined') Phone.sms(id, lines[id].split(': ')[1]);
        push('PHONE — a message just landed. check COM.', 'gold');
      },
    },
  ];

  /* weighted pick avoiding recent cooldowns */
  function pickDef() {
    const pool = DEFS.filter(d => d.when() && (state.cooldowns[d.id] || 0) <= 0);
    if (!pool.length) return null;
    const total = pool.reduce((a, d) => a + d.w, 0);
    let r = Math.random() * total;
    for (const d of pool) { r -= d.w; if (r <= 0) return d; }
    return pool[pool.length - 1];
  }

  function fire(def) {
    if (!def) return;
    state.cooldowns[def.id] = def.id === 'police_raid' ? 120 : def.id === 'attack_wave' ? 90 : 45;
    state.fired[def.id] = (state.fired[def.id] || 0) + 1;
    try { def.run(); } catch (e) { console.warn('event failed', def.id, e); }
  }

  /* -------- tick -------- */
  function tick(dt) {
    t += dt;
    // cooldowns
    Object.keys(state.cooldowns).forEach(k => { if (state.cooldowns[k] > 0) state.cooldowns[k] -= dt; });

    // raid resolution
    if (state.raid) {
      state.raid.t += dt;
      if (t >= state.raid.resolveAt && !state.raid.handled) {
        state.raid.handled = true;
        const heat = (typeof Net !== 'undefined') ? Net.S.passive : 0;
        if (heat > 55) {
          const lost = Math.round((typeof Story !== 'undefined' ? Story.state.credits : 0) * 0.25);
          if (typeof Story !== 'undefined') Story.state.credits -= lost;
          if (typeof Net !== 'undefined') Net.S.passive = Math.max(0, Net.S.passive - 40);
          push('POLICE — they took the deck apart. ' + lost + 'cr gone. you kept the mesh.', 'red');
        } else {
          if (typeof Net !== 'undefined') Net.S.passive = Math.max(0, Net.S.passive - 25);
          push('POLICE — the squad lost interest and left. your nerves are wrecked. heat −25.', 'gold');
        }
        if (typeof UI !== 'undefined' && UI.raidOverlay) UI.raidOverlay(false);
        state.raid = null;
      }
    }

    // attack wave
    if (state.wave) {
      state.wave.t += dt;
      if (state.wave.t >= state.wave.interval && state.wave.left > 0) {
        state.wave.t = 0;
        state.wave.left--;
        fireAttack();
        if (state.wave.left === 0) {
          push('ATTACK WAVE — final intrusion blocked. the district exhales.', 'gold');
          state.wave = null;
        }
      }
    }

    // schedule events
    state.next -= dt;
    if (state.next <= 0) {
      state.next = 45 + Math.random() * 45; // 45-90s between checks
      if (!state.raid && !state.wave) fire(pickDef());
    }
  }

  function fireAttack() {
    // a scripted intrusion on the catcher's watch: adds heat to the district,
    // and lets the DISPATCH tab flash a call to action
    if (typeof Story !== 'undefined' && Story.state.flags) {
      Story.state.flags.incomingAttacks = (Story.state.flags.incomingAttacks || 0) + 1;
      Story.state.flags.lastAttackHost = randHostName();
    }
    push('INTRUSION — a shell opened on ' + randHostName() + '. dispatch says it is moving through the archive.', 'red');
    // light penalty if ignored
    if (typeof Net !== 'undefined') Net.S.passive = Math.min(100, Net.S.passive + 6);
  }
  function randHostName() {
    if (typeof Net === 'undefined') return 'a district node';
    const ips = Object.keys(Net.S.hosts);
    if (!ips.length) return 'a district node';
    return Net.S.hosts[ips[Math.floor(Math.random() * ips.length)]].name;
  }

  /* manual trigger used by story scripts */
  function trigger(id) {
    const d = DEFS.find(x => x.id === id);
    if (d) fire(d);
  }

  function serialize() {
    return JSON.stringify({ cooldowns: state.cooldowns, fired: state.fired, t });
  }
  function restore(str) {
    try { const d = JSON.parse(str); state.cooldowns = d.cooldowns || {}; state.fired = d.fired || {}; t = d.t || 0; return true; }
    catch (e) { return false; }
  }

  return { state, tick, trigger, push, serialize, restore, log: () => state.log };
})();
