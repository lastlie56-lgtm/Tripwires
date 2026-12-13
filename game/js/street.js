/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v5 — THE STREET ============ */
/* Going outside as its own thing.

   v4 let you buy food and gear from a list while sitting at the desk. v5 makes
   the purchases physical: the mall, the tech store and the pharmacy are places
   in a 2D district you have to walk to. Walking costs time and leaves a CCTV
   trace; the trace is what the BUREAU reads when it decides to come looking.
   You can scrub it, but only from your own deck, after you are home.

   Design rules:
     - the map is the district, drawn to look like a real map (streets, blocks,
       water, rail), not an abstract node graph
     - travel is a route along the streets, not teleporting
     - every trip generates trail; bigger purchases generate more trail
     - trail is visible before you commit, so risk is a choice, not a surprise
     - the safest shopping run is at night (less camera coverage, more mugging)
     - all of it is optional: the MALL tab still works from the desk if you
       would rather not go out at all
*/

const Street = (() => {
  const KEY = 'gl_street_v5';

  /* ------------------------------------------------------------------
     THE DISTRICT
     Coordinates are in map units (0..100 x, 0..100 y). The renderer scales
     them to whatever canvas it gets, so this is resolution independent.
     ------------------------------------------------------------------ */
  const PLACES = [
    { id: 'home',    name: 'YOUR FLAT',        short: 'FLAT',   x: 22, y: 74, icon: '▣', kind: 'home',
      desc: 'Fourth floor, dead bolt, one window that looks at the rail.', risk: 0 },
    { id: 'mall',    name: 'MERIDIAN MALL',    short: 'MALL',   x: 63, y: 58, icon: '▩', kind: 'shop',
      desc: 'Food court, pharmacy, the good coffee. Cameras in every door.', risk: 14 },
    { id: 'tech',    name: 'KESTREL TECH',     short: 'TECH',   x: 44, y: 33, icon: '⚒', kind: 'shop',
      desc: 'Parts, burners, drives. The owner does not ask questions, which is itself a flag.', risk: 22 },
    { id: 'clinic',  name: 'MARROW STREET CLINIC', short: 'CLINIC', x: 76, y: 26, icon: '✚', kind: 'service',
      desc: 'Patch work and painkillers. Keeps records. That is the problem.', risk: 30 },
    { id: 'bank',    name: 'CREDIT UNION',     short: 'BANK',   x: 34, y: 52, icon: '¤', kind: 'service',
      desc: 'Where the ledger lives. Called "the errand" by everyone who walks in.', risk: 34 },
    { id: 'street',  name: 'SABLE STREET',     short: 'STREET', x: 58, y: 78, icon: '◈', kind: 'street',
      desc: 'The row of bars under the rail. People talk here if you buy them one.', risk: 10 },
    { id: 'underpass', name: 'THE UNDERPASS',  short: 'PASS',   x: 15, y: 44, icon: '≈', kind: 'street',
      desc: 'No cameras. That cuts both ways.', risk: 4 },
    { id: 'market',  name: 'NIGHT MARKET',     short: 'MARKET', x: 82, y: 62, icon: '◧', kind: 'shop',
      desc: 'Stalls that open when the shops close. Cheap food, no receipts.', risk: 8 },
  ];

  /* streets connect places; the renderer draws them as the road network */
  const ROADS = [
    ['home', 'underpass'], ['home', 'bank'], ['home', 'street'],
    ['underpass', 'tech'], ['underpass', 'bank'],
    ['bank', 'tech'], ['bank', 'mall'], ['bank', 'street'],
    ['tech', 'clinic'], ['tech', 'mall'],
    ['mall', 'clinic'], ['mall', 'street'], ['mall', 'market'],
    ['street', 'market'], ['clinic', 'market'],
  ];

  const ADJ = {};
  PLACES.forEach(p => { ADJ[p.id] = []; });
  ROADS.forEach(([a, b]) => { ADJ[a].push(b); ADJ[b].push(a); });

  /* something the route has to skirt around, so the map reads as a real place */
  const WATER = [
    { x: 4, y: 6, w: 26, h: 16, name: 'RIVER' },
    { x: 68, y: 88, w: 30, h: 14 },
  ];
  const BLOCKS = [
    { x: 30, y: 40, w: 12, h: 10 }, { x: 48, y: 44, w: 14, h: 8 },
    { x: 66, y: 40, w: 10, h: 12 }, { x: 26, y: 62, w: 10, h: 8 },
    { x: 44, y: 66, w: 12, h: 6 }, { x: 70, y: 68, w: 14, h: 8 },
    { x: 36, y: 20, w: 10, h: 8 }, { x: 58, y: 18, w: 12, h: 8 },
  ];
  const RAIL = [{ x1: 2, y1: 50, x2: 98, y2: 46 }];

  /* ------------------------------------------------------------------
     STATE
     ------------------------------------------------------------------ */
  const S = {
    at: 'home',             // where you are now
    trail: 0,               // 0..100  CCTV footprint left by being out
    visited: {},            // placeId -> times visited
    trips: 0,
    lastTrip: 0,
    carrying: null,         // purchase waiting to be "walked home"
    night: false,           // set by way of day clock
    log: [],                // short history of what you did out there
    caught: 0,              // times the bureau picked you up
  };

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || '{}');
      Object.assign(S, {
        at: d.at || 'home',
        trail: typeof d.trail === 'number' ? d.trail : 0,
        visited: d.visited || {},
        trips: d.trips || 0,
        lastTrip: d.lastTrip || 0,
        log: d.log || [],
        caught: d.caught || 0,
        night: !!d.night,
      });
    } catch (e) {}
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        at: S.at, trail: S.trail, visited: S.visited, trips: S.trips,
        lastTrip: S.lastTrip, log: S.log.slice(0, 40), caught: S.caught, night: S.night,
      }));
    } catch (e) {}
  }
  load();

  /* ------------------------------------------------------------------
     ROUTING — breadth first over the road graph, so a trip is a real walk
     ------------------------------------------------------------------ */
  function route(from, to) {
    if (from === to) return [from];
    const prev = { [from]: null };
    const q = [from];
    while (q.length) {
      const cur = q.shift();
      for (const n of ADJ[cur]) {
        if (n in prev) continue;
        prev[n] = cur;
        if (n === to) {
          const path = [to];
          let p = cur;
          while (p !== null) { path.unshift(p); p = prev[p]; }
          return path;
        }
        q.push(n);
      }
    }
    return [from];
  }

  const place = id => PLACES.find(p => p.id === id) || null;

  /* how far a walk is, in map units — used for time and for trail */
  function routeLength(path) {
    let d = 0;
    for (let i = 1; i < path.length; i++) {
      const a = place(path[i - 1]), b = place(path[i]);
      d += Math.hypot(a.x - b.x, a.y - b.y);
    }
    return d;
  }

  /* ------------------------------------------------------------------
     RISK MODEL
     Trail gained = distance walked x district visibility
                    + the shop's own camera density
                    - whatever you did to hide (night, underpass, jammer)
     The whole point is that the player can see it before they commit.
     ------------------------------------------------------------------ */
  function timeOfDay() {
    const h = (typeof Progress !== 'undefined' && Progress.S) ? Progress.S.hours : 20;
    return h;
  }
  function isNight() {
    const h = timeOfDay();
    return h >= 21 || h < 6;
  }

  function concealment() {
    let c = 0;
    if (isNight()) c += 10;                                   // fewer eyes
    if (typeof Mall !== 'undefined' && Mall.gearBonus) c += Mall.gearBonus('stealth') * 3;
    if (place(S.at) && S.at === 'underpass') c += 6;
    return c;
  }

  /** what a walk to `to` would cost, before you take it */
  function preview(to) {
    const path = route(S.at, to);
    const dist = routeLength(path);
    const dest = place(to);
    const base = dist * 0.26 + (dest ? dest.risk : 0) * 0.48;
    let gain = Math.max(0, Math.round(base - concealment()));
    if (dest && dest.kind === 'home') gain = Math.max(0, gain - 8);
    /* a real walking pace: 1 map unit is roughly 12 m, a person does 1.35 m/s,
       so a unit costs about 9 seconds. Cross-district walks land at 8-15 min,
       which is long enough to cost something and short enough to do twice. */
    const minutes = Math.max(2, Math.round(dist * 0.15));
    return {
      path, dist, gain, minutes,
      risk: gain < 8 ? 'low' : gain < 22 ? 'medium' : 'high',
      night: isNight(),
    };
  }

  /* ------------------------------------------------------------------
     TRAVEL
     ------------------------------------------------------------------ */
  let walking = null;   // {path, idx, t} while animating

  /** a straight walk home, cheaper than a shop run — you are not browsing */
  function goHome(onArrive) {
    if (S.at === 'home') return false;
    return travel('home', onArrive);
  }

  function travel(to, onArrive) {
    if (walking) return false;
    if (to === S.at) return false;
    const pv = preview(to);
    if (!pv.path || pv.path.length < 2) return false;

    S.trail = Math.min(100, S.trail + pv.gain);
    S.trips++;
    S.at = to;
    S.visited[to] = (S.visited[to] || 0) + 1;
    S.lastTrip = Date.now();
    S.night = isNight();
    walking = { path: pv.path, idx: 0, t: 0, minutes: pv.minutes, done: false };

    const dest = place(to);
    pushLog('walked to ' + (dest ? dest.short : to) + (pv.gain ? '  (+' + pv.gain + ' trail)' : ''));

    /* the clock moves while you are out */
    if (typeof Progress !== 'undefined' && Progress.advanceHours) {
      try { Progress.advanceHours(pv.minutes / 60); } catch (e) {}
    }

    save();
    if (typeof AudioSys !== 'undefined' && AudioSys.door) AudioSys.door();
    if (typeof AudioSys !== 'undefined' && pv.gain > 18 && AudioSys.alarm) {
      setTimeout(() => { try { AudioSys.alarm(); } catch (e) {} }, 400);
    }
    if (typeof Progress !== 'undefined' && Progress.addWanted && pv.gain >= 30) {
      /* heavy foot traffic in one walk is itself suspicious */
      try { Progress.addWanted(0.5); } catch (e) {}
    }
    setTimeout(() => {
      walking = null;
      /* the story listens for arrivals: some beats only happen if you are
         physically standing somewhere */
      if (typeof Story !== 'undefined' && Story.noteArrival) {
        try { Story.noteArrival(to); } catch (e) {}
      }
      if (typeof Campaign !== 'undefined' && Campaign.noteArrival) {
        try { Campaign.noteArrival(to); } catch (e) {}
      }
      /* v6: the district looks back */
      try { encounter(to); } catch (e) {}
      if (onArrive) onArrive();
    }, Math.min(1400, 380 + pv.dist * 4));
    return true;
  }

  function pushLog(s) {
    S.log.unshift({ s, at: Date.now() });
    if (S.log.length > 40) S.log.length = 40;
  }

  /* ------------------------------------------------------------------
     THE ROW — buying someone a drink is how the street talks
     ------------------------------------------------------------------ */
  const ROW_TALK = [
    'A woman in a paramedic jacket says the clinic has been "losing" files since spring.',
    'Two men in the corner are not drinking. One of them has a bureau haircut.',
    'Somebody claims the rail runs a maintenance car at 03:00 with no driver.',
    'The barman says a woman with a bird on her deck paid cash for six months.',
    'A courier mentions a drop box in the underpass that nobody admits exists.',
    'Someone says the district archive used to have a public index. Then it did not.',
  ];
  let rowDrinks = 0;

  function buyRound() {
    if (S.at !== 'street') { UI.toast('you have to be at THE ROW', 'red'); return false; }
    const cost = 60;
    if ((Story.state.credits || 0) < cost) {
      UI.toast('NOT ENOUGH CREDITS — need \u00a4' + cost, 'red'); AudioSys.deny(); return false;
    }
    Story.state.credits -= cost;
    rowDrinks++;
    S.trail = Math.min(100, S.trail + 2);
    const line = ROW_TALK[(rowDrinks - 1) % ROW_TALK.length];
    pushLog('bought a round at the row');
    save();
    AudioSys.cash();
    UI.print('', 'dim');
    UI.print('THE ROW — you put a note on the bar. ' + line, 'dim');
    if (typeof Story !== 'undefined' && Story.isTaskOpen && Story.isTaskOpen('sable_ask')) {
      Story.taskDone('sable_ask');
    }
    if (typeof Campaign !== 'undefined' && Campaign.noteRound) {
      try { Campaign.noteRound(); } catch (e) {}
    }
    if (typeof Progress !== 'undefined' && Progress.gainXP) Progress.gainXP(8, 'street');
    UI.toast('A ROUND ON YOU', 'gold');
    return true;
  }

  /* ------------------------------------------------------------------
     SCRUBBING THE TRAIL
     Only from home, only from the deck, and it costs focus (energy).
     ------------------------------------------------------------------ */
  function canScrub() { return S.at === 'home' && S.trail > 0; }

  function scrub() {
    if (S.at !== 'home') {
      UI.toast('you have to be home to scrub your trail', 'red');
      return false;
    }
    if (S.trail <= 0) {
      UI.toast('your trail is already clean', 'dim');
      return false;
    }
    const cost = Math.min(40, 6 + Math.round(S.trail * 0.25));
    if (typeof Progress !== 'undefined' && Progress.S.energy < cost) {
      UI.toast('too tired — need ' + cost + ' energy to scrub', 'red');
      AudioSys.deny();
      return false;
    }
    if (typeof Progress !== 'undefined') Progress.S.energy = Math.max(0, Progress.S.energy - cost);
    const before = S.trail;
    S.trail = Math.max(0, S.trail - (18 + Math.round(before * 0.35)));
    pushLog('scrubbed ' + (before - S.trail) + ' trail');
    if (typeof Progress !== 'undefined' && Progress.S.wanted > 0 && S.trail < 12) {
      try { Progress.coolWanted(1); } catch (e) {}
    }
    save();
    if (typeof AudioSys !== 'undefined' && AudioSys.hit) AudioSys.hit();
    UI.toast('TRAIL SCRUBBED — ' + Math.round(S.trail) + '% left', S.trail < 12 ? 'gold' : 'dim');
    return true;
  }

  /* trail decays slowly on its own when you stay in — cameras overwrite */
  function tickTrail() {
    const away = Date.now() - (S.lastTrip || 0);
    if (away > 1000 * 60 * 6 && S.trail > 0 && S.at === 'home') {
      S.trail = Math.max(0, S.trail - 0.06);
      save();
    }
  }
  setInterval(tickTrail, 60000);

  /* ------------------------------------------------------------------
     THE BUREAU COMES LOOKING
     High trail plus a wanted level is a raid. It is survivable: you lose
     some credits and the trail, you keep your save and your gear.
     ------------------------------------------------------------------ */
  function checkHeat() {
    if (S.trail < 62) return false;
    const wanted = (typeof Progress !== 'undefined') ? Progress.S.wanted : 0;
    if (wanted < 2) return false;
    if (Math.random() > 0.035) return false;
    bust();
    return true;
  }

  function bust() {
    S.caught++;
    const lost = Math.round((Story.state.credits || 0) * 0.12);
    Story.state.credits = Math.max(0, (Story.state.credits || 0) - lost);
    S.trail = Math.max(18, S.trail - 40);
    S.at = 'home';
    pushLog('picked up on Sable Street — lost ¤' + lost);
    save();
    if (typeof AudioSys !== 'undefined' && AudioSys.siren) AudioSys.siren();
    if (typeof UI !== 'undefined') {
      UI.toast('THE BUREAU — picked up, fined ¤' + lost, 'red');
      UI.print('', 'dim');
      UI.print('SABLE STREET — a car pulls level with you. Nobody says anything.', 'red');
      UI.print('They take ' + lost + ' credits and let you walk. The trail is colder now.', 'dim');
    }
    if (typeof Progress !== 'undefined' && Progress.S) {
      Progress.S.energy = Math.max(0, Progress.S.energy - 12);
    }
  }

  /* ==================================================================
     v6 · THE STREET IS DANGEROUS
     Two things can go wrong out here, and they are different problems:

       RECOGNITION  a person recognises you from a case, a camera hit or a
                    face you burned. It costs trail, not health: somebody
                    remembers you were here.
       PATROL       a bureau car works the block. If it sees you with a
                    trail over the line, it runs you. This is the one that
                    costs credits.

     The balance rule: going out must stay worth it. So
       - recognition only fires above a trail threshold,
       - patrols are avoidable by route and by hour,
       - and the worst outcome is a fine and a walk home, never a wipe.
     ================================================================== */

  const ENCOUNTERS = {
    recognized: [
      'Somebody at the counter looks at you twice. Then they stop looking, which is worse.',
      'A courier steps sideways to let you pass and says your name. You do not know his.',
      'The clerk asks if you were in here last week. You were not. You say yes.',
      'A woman photographs the shutter behind you. Not you. Behind you.',
      'Someone taps your shoulder, thinks better of it, and walks away fast.',
    ],
    patrol: [
      'A bureau car idles at the corner with its lights off.',
      'Two officers walk the row in step, talking about nothing.',
      'The rail crossing lights blink for a train that is not coming.',
    ],
    spotted: [
      'The car pulls level with you. Nobody gets out. Nobody has to.',
      'An officer asks for your deck like he already knows the answer.',
      'A flashlight crosses your face and stops there.',
    ],
  };
  const pickLine = a => a[Math.floor(Math.random() * a.length)];

  /* how likely the street is to notice you at all, right now */
  function exposure() {
    const hour = (typeof Progress !== 'undefined') ? Progress.S.hours : 12;
    const night = hour >= 21 || hour < 6;
    const trail = S.trail / 100;
    const wanted = (typeof Progress !== 'undefined') ? Progress.S.wanted / 5 : 0;
    const peopleSeen = (typeof People !== 'undefined')
      ? People.roster.filter(p => p.status === 'watched' || p.status === 'flagged').length / 14 : 0;
    // night hides you from faces but not from cars
    let e = trail * 0.55 + wanted * 0.35 + peopleSeen * 0.10;
    if (night) e *= 0.78;
    return Math.max(0, Math.min(1, e));
  }

  /* does a patrol exist on the way to this place, at this hour? */
  function patrolChance(to) {
    const dest = place(to);
    if (!dest || to === 'home') return 0;
    const hour = (typeof Progress !== 'undefined') ? Progress.S.hours : 12;
    const night = hour >= 22 || hour < 5;
    const base = 0.10 + (dest.risk || 0) / 260;      // busier places see more cars
    return Math.min(0.42, base * (night ? 1.35 : 1));
  }

  /* ------------------------------------------------------------------
     Called after every arrival. Never fatal: the worst case is a fine,
     a walk home, and a colder trail.
     ------------------------------------------------------------------ */
  function encounter(to) {
    if (to === 'home') return null;
    const ex = exposure();
    const roll = Math.random();
    const out = { type: null, line: '', cost: 0 };

    // a patrol is a separate die from recognition
    if (roll < patrolChance(to)) {
      const spotted = ex > 0.5 && Math.random() < 0.55;
      if (spotted) {
        const fine = Math.round(60 + (Story.state.credits || 0) * 0.05);
        Story.state.credits = Math.max(0, (Story.state.credits || 0) - fine);
        S.trail = Math.max(10, S.trail - 22);
        S.at = 'home';
        S.caught++;
        save();
        out.type = 'spotted';
        out.line = pickLine(ENCOUNTERS.spotted);
        out.cost = fine;
        if (typeof AudioSys !== 'undefined' && AudioSys.siren) AudioSys.siren(1.4);
        if (typeof Music !== 'undefined' && Music.tapeStop) Music.tapeStop(700);
        if (typeof UI !== 'undefined') {
          UI.print('', 'dim');
          UI.print('PATROL — ' + out.line, 'red');
          UI.print('They walk you to the end of the row and keep ' + fine + ' credits.', 'dim');
          UI.print('You go home the long way. The trail is colder for it.', 'dim');
          UI.toast('PATROL — ¤' + fine + ' · SENT HOME', 'red');
        }
        pushLog('stopped by a patrol — ¤' + fine);
        return out;
      }
      out.type = 'patrol';
      out.line = pickLine(ENCOUNTERS.patrol);
      if (typeof UI !== 'undefined') UI.print('PATROL — ' + out.line, 'amber');
      return out;
    }

    // recognition needs a trail worth recognising
    if (S.trail > 40 && Math.random() < ex * 0.42) {
      const cost = Math.round(4 + ex * 10);
      S.trail = Math.min(100, S.trail + cost);   // being seen adds to the record
      out.type = 'recognized';
      out.line = pickLine(ENCOUNTERS.recognized);
      out.cost = -cost;
      if (typeof UI !== 'undefined') {
        UI.print('RECOGNISED — ' + out.line, 'amber');
        UI.print('The trail climbs +' + cost + '. Somebody remembers you now.', 'dim');
        UI.toast('RECOGNISED — trail +' + cost, 'amber');
      }
      save();
      return out;
    }
    return null;
  }

  /* the danger the street tab shows before you decide to go */
  function dangerTo(to) {
    const pv = preview(to);
    const ex = exposure();
    const patrol = patrolChance(to);
    const score = Math.min(1, pv.gain / 100 * 0.6 + ex * 0.3 + patrol * 0.5);
    const band = score < 0.25 ? 'quiet' : score < 0.5 ? 'watched' : score < 0.75 ? 'hot' : 'burning';
    return {
      score, band,
      label: { quiet: 'QUIET', watched: 'WATCHED', hot: 'HOT', burning: 'BURNING' }[band],
      recognition: S.trail > 40 ? Math.round(exposure() * 42) : 0,
      patrol: Math.round(patrol * 100),
      night: isNight(),
    };
  }

  /* ------------------------------------------------------------------
     TENSION — the situation worsening, exposed for the audio director and
     the street UI. 0 = calm, 1 = the walls are closing.
     ------------------------------------------------------------------ */
  function tension() {
    const t = S.trail / 100;
    const w = (typeof Progress !== 'undefined') ? Progress.S.wanted / 5 : 0;
    const h = (typeof Progress !== 'undefined') ? (100 - Progress.S.energy) / 100 : 0;
    const day = typeof Campaign !== 'undefined' && Campaign.progress ? Campaign.progress() : 0;
    return Math.max(0, Math.min(1, t * 0.55 + w * 0.3 + h * 0.1 + day * 0.05));
  }

  /* ------------------------------------------------------------------
     PERSISTENCE HOOKS
     ------------------------------------------------------------------ */
  function serialize() { return JSON.stringify({ at: S.at, trail: S.trail, visited: S.visited, trips: S.trips, caught: S.caught }); }
  function restore(str) {
    try { Object.assign(S, JSON.parse(str)); save(); } catch (e) {}
  }
  function reset() {
    S.at = 'home'; S.trail = 0; S.visited = {}; S.trips = 0; S.caught = 0; S.log = [];
    save();
  }

  return {
    S, PLACES, ROADS, WATER, BLOCKS, RAIL,
    place, route, routeLength, preview, travel, goHome, scrub, canScrub, checkHeat, bust, buyRound,
    encounter, exposure, dangerTo, patrolChance, ENCOUNTERS,
    get rowDrinks() { return rowDrinks; },
    tension, isNight, concealment, serialize, restore, reset,
    get walking() { return walking; },
    nearestShop() {
      const shops = ['mall', 'tech', 'market'];
      return shops.sort((a, b) =>
        routeLength(route(S.at, a)) - routeLength(route(S.at, b)))[0];
    },
  };
})();
