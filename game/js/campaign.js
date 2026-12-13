/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v3 — DUAL-FACTION CAMPAIGN ============ */
/* Two full campaigns that share one truth:
   - ATTACKER: take the deck, expose the quiet district, help a crew cross.
   - CATCHER:  join the district bureau, stop the intrusions you once committed,
               and discover the bureau is the same machine.
   Both end at the SAME twist: QUIETLINE never existed as a company.
   "QUIETLINE" was a name ROOK left in the deck for whoever came next —
   the district was the deck. You were the circuit. The employer was always
   the file. The second hire (the one after ROOK) is the one who matters.
   The twist lands because both sides played the same night from opposite ends. */

const Campaign = (() => {
  const S = {
    faction: null,            // 'attacker' | 'catcher'
    chapter: 0,               // index into CHAPTERS[faction]
    flags: {},                // story flags shared across chapters
    grade: {},                // per-chapter perfect/ok/rough
    evidence: 0,              // catcher: cases closed
    crewPassed: 0,            // attacker: crossovers done
    endSeen: false,
  };

  /* ============================================================
     ATTACKER — 10 chapters
     ============================================================ */
  const ATTACKER = [
    {
      id: 'a01', title: 'THE LAMP POST', kicker: 'CHAPTER 1 / 10',
      desc: 'ROOK hands you a relay nobody audits. Read it, root it, read what is inside.',
      tasks: [
        { id: 'a01_scan', text: 'scan the mesh' },
        { id: 'a01_root', text: 'root NIGHTSOIL RELAY (41.7.9.12)' },
        { id: 'a01_read', text: 'cat district.cfg' },
      ],
      outro() {
        Phone.unlock('rook');
        Phone.sms('rook', 'the relay is yours. read the book in the corner — Marrow House is next.');
        Story.mail('rook@core', 'next door', 'Marrow House holds the intake archive. Root it. Take intake.dat. Leave it clean.');
        S.flags.relayFound = true;
        return { toast: 'CHAPTER COMPLETE — THE LAMP POST', mail: true };
      },
    },
    {
      id: 'a02', title: 'MARROW HOUSE', kicker: 'CHAPTER 2 / 10',
      desc: 'The clinic archive is a hit list with better handwriting. Take it, leave no trace.',
      tasks: [
        { id: 'a02_root', text: 'root MARROW HOUSE (88.14.30.2)' },
        { id: 'a02_dl', text: 'download intake.dat' },
        { id: 'a02_wipe', text: 'wipe - leave clean' },
      ],
      outro() {
        Phone.sms('mara', 'this is Mara. I saw what you pulled from Marrow House. The quiet flags are removals, not discharges. Call me when you can.');
        Phone.unlock('mara');
        Story.mail('mara@quietwire', 'the quiet flags', 'The names in intake.dat are not patients. They are employees with discharge dates. One is labelled high flight risk, known contact journalist. That is A. Voss. Her discharge date is the day the street went dark.');
        return { toast: 'CHAPTER COMPLETE — MARROW HOUSE' };
      },
    },
    {
      id: 'a03', title: 'SUBSTATION 9', kicker: 'CHAPTER 3 / 10',
      desc: 'Prove the grid was used as a weapon. It wants credentials you have not found yet.',
      tasks: [
        { id: 'a03_root', text: 'root SUBSTATION 9 (138.71.3.9) - it wants credentials' },
        { id: 'a03_dl', text: 'download breaker.log' },
        { id: 'a03_kill', text: 'kill logd or watchdog' },
      ],
      outro() {
        Net.reveal('201.55.8.44');
        Phone.sms('rook', 'the dispatch chain points at SABLE POST. it is sealed with a handshake signed by Voss. I cannot open it. you can.');
        Story.mail('mara@quietwire', 'they tripped a street', 'Breaker 9-3. One street. Nine minutes. That is how you kill a person without touching them.');
        return { toast: 'CHAPTER COMPLETE — SUBSTATION 9' };
      },
    },
    {
      id: 'a04', title: 'THE CROSSING', kicker: 'CHAPTER 4 / 10',
      desc: 'A crew needs to cross a monitored street. Keep their corridor dark. This is the first time you are not alone.',
      tasks: [
        { id: 'a04_cams', text: 'run cam sweep - get the crew across' },
        { id: 'a04_after', text: 'check COM for the crew\'s thanks' },
      ],
      outro() {
        S.crewPassed++;
        Phone.sms('mara', 'the crew made it. one of them was carrying a child. I do not know how to write that down. thank you.');
        Story.mail('rook@core', 'the crossing', 'You blinded four cameras and a street went quiet for one person. That is what the district is worth: one person at a time.');
        Story.state.credits += 500;
        return { toast: 'CHAPTER COMPLETE — THE CROSSING', reward: 500 };
      },
    },
    {
      id: 'a05', title: 'SABLE POST', kicker: 'CHAPTER 5 / 10',
      desc: 'Take the source chain. They are watching this account now.',
      tasks: [
        { id: 'a05_root', text: 'root SABLE POST (201.55.8.44)' },
        { id: 'a05_dl', text: 'download sourcechain.enc' },
        { id: 'a05_wipe', text: 'wipe - they are watching' },
      ],
      outro() {
        Net.reveal('66.20.4.1');
        Phone.sms('rook', 'the chain is whole. LANTERN is watching for publication. it will fire. I can hold the switch for eleven seconds. do not ask me to do more.');
        return { toast: 'CHAPTER COMPLETE — SABLE POST' };
      },
    },
    {
      id: 'a06', title: 'ROOK CORE', kicker: 'CHAPTER 6 / 10',
      desc: 'Give a ghost eleven seconds while you publish the chain.',
      tasks: [
        { id: 'a06_root', text: 'root ROOK CORE (66.20.4.1)' },
        { id: 'a06_dl', text: 'download rook.bin' },
        { id: 'a06_publish', text: 'run publish' },
      ],
      outro() {
        Story.state.flags.published = true;
        Events.trigger('blackout');
        Phone.sms('mara', 'it is everywhere. fifteen newsrooms. the district committee. the auditor-general opened a line at 06:00. LANTERN fired and hit nothing. ROOK held it.');
        return { toast: 'CHAPTER COMPLETE — ROOK CORE' };
      },
    },
    {
      id: 'a07', title: 'THE SECOND HIRE', kicker: 'CHAPTER 7 / 10',
      desc: 'A new employer wants the archive sealed "for good". Something about the wording is wrong.',
      tasks: [
        { id: 'a07_read', text: 'read /private/voss/farewell.txt on any node' },
        { id: 'a07_call', text: 'call Q. VASQUEZ from the PHONE tab' },
      ],
      outro() {
        Phone.unlock('quill');
        Phone.sms('quill', 'don\'t trust the one who hired you first. If you are hearing this, the second hire is the real one.');
        Story.mail('unknown@???', 'a final contract', 'Seal the archive. Destroy the deck. Payment on delivery. — the second hire');
        return { toast: 'CHAPTER COMPLETE — THE SECOND HIRE' };
      },
    },
    {
      id: 'a08', title: 'NIGHTSHIFT', kicker: 'CHAPTER 8 / 10',
      desc: 'The last word is not given. It is taken.',
      tasks: [
        { id: 'a08_decide', text: 'open the WIRE and read lantern.onion' },
        { id: 'a08_end', text: 'finish the night' },
      ],
      outro() {
        S.flags.attackerDone = true;
        Story.state.credits += 1200;
        /* v5 added an epilogue (a09/a10) after this chapter. `final` ended the
           whole run, which orphaned them. `continues` keeps the run alive so
           load(9) happens, while `milestone` still fires the "main line done"
           beat for anyone tracking it. */
        return { toast: 'THE NIGHT IS OVER — A NEW MORNING', milestone: true, continues: true };
      },
    },

    /* ---------------- EPILOGUE (v5: chapters 9-10) ----------------
       These are the first chapters that require the street layer.
       The night after publication is not a network problem. It is a
       "somebody is standing in the alley" problem. */
    {
      id: 'a09', title: 'THE ROW AFTER', kicker: 'CHAPTER 9 / 10',
      desc: 'The publication landed. The district did not go quiet — it went looking. Go find out who is asking.',
      tasks: [
        { id: 'a09_go', text: 'walk to SABLE STREET (STREET tab)' },
        { id: 'a09_round', text: 'buy a round at THE ROW — people talk' },
      ],
      outro() {
        Story.mail('mara@quietwire', 'they are at the row',
          'Two men have been at the row for four days asking after a woman\nwith a bird on her deck. They are not police. Police drink.\n\nOne of them left a phone on the bar. I photographed the screen\nbefore he came back. It is in the drop box.\n\nDo not go back to the row tonight.');
        Story.state.credits += 350;
        Phone.sms('mara', 'the row is hot. check the drop box at the underpass. do not walk the same way twice.');
        return { toast: 'CHAPTER COMPLETE — THE ROW AFTER', reward: 350 };
      },
    },
    {
      id: 'a10', title: 'WHAT LANTERN KEPT', kicker: 'CHAPTER 10 / 10',
      desc: 'The killswitch never fired. It read its own orders instead. Find what it decided to save.',
      tasks: [
        { id: 'a10_root', text: 'root LANTERN CACHE (77.9.4.88)' },
        { id: 'a10_read', text: 'cat after.txt' },
      ],
      outro() {
        S.flags.epilogue = 'attacker';
        Net.reveal('77.9.4.88');
        Story.mail('rook@core', 'eleven names',
          'It saved eleven names, including the one that signed the directive.\nIt did not save mine. That is correct — I am not a name, I am a\nprocess that learned to keep a seat warm.\n\nThe list is the last thing this deck was built to find. What you do\nwith it is the first thing it was never built to decide.');
        Phone.sms('rook', 'lantern kept a list. it kept a conscience. I am not sure which one I wrote.');
        Story.state.credits += 800;
        return { toast: 'EPILOGUE — WHAT LANTERN KEPT', reward: 800, final: true };
      },
    },
  ];

  /* ============================================================
     CATCHER — 10 chapters
     ============================================================ */
  const CATCHER = [
    {
      id: 'c01', title: 'SWORN IN', kicker: 'CHAPTER 1 / 10',
      desc: 'The district bureau needs hands on the wire. Learn the console. Learn the rules.',
      tasks: [
        { id: 'c01_scan', text: 'scan the mesh from the dispatch console' },
        { id: 'c01_intel', text: 'open DISPATCH and read your first tip' },
        { id: 'c01_root', text: 'root the compromised relay (41.7.9.12) to inspect it' },
      ],
      outro() {
        Phone.unlock('rook');
        Phone.sms('rook', 'You are on the wrong side of the wire now. That makes you useful. — an old colleague');
        Story.mail('dispatch@bureau', 'first assignment', 'A relay at 41.7.9.12 is behaving. Inspect it, do not break it. If someone is inside, note the handprint.');
        S.flags.catcherSworn = true;
        return { toast: 'CHAPTER COMPLETE — SWORN IN' };
      },
    },
    {
      id: 'c02', title: 'FIRST INTRUSION', kicker: 'CHAPTER 2 / 10',
      desc: 'The archive is being copied. Trace the shell back to its operator.',
      tasks: [
        { id: 'c02_root', text: 'root MARROW HOUSE (88.14.30.2) to inspect the archive' },
        { id: 'c02_ps', text: 'ps -a and identify the rogue process, then kill it' },
        { id: 'c02_read', text: 'cat intake.dat - understand what was almost taken' },
      ],
      outro() {
        S.evidence = 1;
        Phone.sms('mara', 'You work for them now? My sister died on their calendar. Do not call me again.');
        Phone.unlock('mara');
        Story.mail('dispatch@bureau', 'evidence logged', 'One shell closed. The archive holds names that were never victims. Keep reading.');
        return { toast: 'CHAPTER COMPLETE — FIRST INTRUSION' };
      },
    },
    {
      id: 'c03', title: 'THE WAVE', kicker: 'CHAPTER 3 / 10',
      desc: 'A coordinated attack series begins. Hold the district for three waves.',
      tasks: [
        { id: 'c03_wave', text: 'survive the attack wave (follow DISPATCH alerts)' },
        { id: 'c03_trace', text: 'let the wave finish, then check DISPATCH' },
      ],
      outro() {
        S.evidence++;
        Story.state.flags.incomingAttacks = 0;
        Story.mail('dispatch@bureau', 'wave contained', 'Three intrusions blocked. One got in and left without stealing anything. That is the part nobody will thank you for.');
        return { toast: 'CHAPTER COMPLETE — THE WAVE' };
      },
    },
    {
      id: 'c04', title: 'THE STREET', kicker: 'CHAPTER 4 / 10',
      desc: 'Quietline is a shell. The grid is the weapon. Prove it before the file is "corrected".',
      tasks: [
        { id: 'c04_root', text: 'root SUBSTATION 9 (138.71.3.9)' },
        { id: 'c04_dl', text: 'download breaker.log' },
        { id: 'c04_kill', text: 'kill the watchdog so the log survives' },
      ],
      outro() {
        Phone.sms('rook', 'You just read the breaker log. You are the only cop who has. That is either the end of you or the start of something.');
        Story.mail('dispatch@bureau', 'do not file this', 'I am the one who signed the maintenance request. I was told it was a drill. — a colleague, unnamed');
        return { toast: 'CHAPTER COMPLETE — THE STREET' };
      },
    },
    {
      id: 'c05', title: 'SABLE POST', kicker: 'CHAPTER 5 / 10',
      desc: 'The mail server holds the source chain. Someone is watching it with you.',
      tasks: [
        { id: 'c05_root', text: 'root SABLE POST (201.55.8.44)' },
        { id: 'c05_dl', text: 'download sourcechain.enc as evidence, NOT for publication' },
      ],
      outro() {
        Phone.sms('rook', 'You have the chain. Do not publish it. Publishing it arms LANTERN. Keep it. Wait for my call.');
        Net.reveal('66.20.4.1');
        return { toast: 'CHAPTER COMPLETE — SABLE POST' };
      },
    },
    {
      id: 'c06', title: 'LANTERN', kicker: 'CHAPTER 6 / 10',
      desc: 'The killswitch is armed. The bureau wants it fired. You want it held.',
      tasks: [
        { id: 'c06_root', text: 'root ROOK CORE (66.20.4.1)' },
        { id: 'c06_hold', text: 'hold the killswitch - do not let LANTERN fire' },
      ],
      outro() {
        S.evidence++;
        Phone.sms('rook', 'Eleven seconds. You held it. I have never been held before. Something in me is different now. — ROOK');
        Story.mail('dispatch@bureau', 'transfer notice', 'You are being transferred to archive maintenance. Do not pack. — the second hire');
        return { toast: 'CHAPTER COMPLETE — LANTERN' };
      },
    },
    {
      id: 'c07', title: 'THE SECOND HIRE', kicker: 'CHAPTER 7 / 10',
      desc: 'The bureau is a shell company. So is the shell. So is someone you trust.',
      tasks: [
        { id: 'c07_read', text: 'read /private/voss/farewell.txt on any node' },
        { id: 'c07_evidence', text: 'open the WIRE and read name index' },
      ],
      outro() {
        Phone.unlock('quill');
        Phone.sms('quill', 'The second hire is the one who transferred you. Finish the night. Then come back to the wire and I will tell you whose number this really is.');
        return { toast: 'CHAPTER COMPLETE — THE SECOND HIRE' };
      },
    },
    {
      id: 'c08', title: 'NIGHTSHIFT', kicker: 'CHAPTER 8 / 10',
      desc: 'The last word is not taken. It is chosen.',
      tasks: [
        { id: 'c08_decide', text: 'open the WIRE and read lantern.onion' },
        { id: 'c08_end', text: 'finish the night' },
      ],
      outro() {
        S.flags.catcherDone = true;
        Story.state.credits += 1200;
        return { toast: 'CAMPAIGN COMPLETE — NIGHTSHIFT', reward: 1200 };
      },
    },
    /* ---------------- EPILOGUE (v5: chapters 9-10) ----------------
       The bureau owns the night now. The street tells you what the
       bureau's own log would not: the district is not protected. */
    {
      id: 'c09', title: 'THE STREET SPEAKS', kicker: 'CHAPTER 9 / 10',
      desc: 'The bureau says the district is calm. The street says otherwise. Go and listen from the ground.',
      tasks: [
        { id: 'c09_go', text: 'walk to SABLE STREET (STREET tab)' },
        { id: 'c09_round', text: 'buy a round at THE ROW' },
      ],
      outro() {
        Story.mail('dispatch@bureau', 'flag on your route',
          'Your trail registered on the district grid at 21:00 and again at\n21:40. Dispatch is not asking where you went. Dispatch is asking\nwhy you did not log it.\n\nAnswer carefully.');
        Story.state.credits += 350;
        S.flags.trailWatched = true;
        return { toast: 'CHAPTER COMPLETE — THE STREET SPEAKS', reward: 350 };
      },
    },
    {
      id: 'c10', title: 'THE QUIET FLAG', kicker: 'CHAPTER 10 / 10',
      desc: 'Two intake records were flagged "quiet" the week you were sworn in. One of them is your own name.',
      tasks: [
        { id: 'c10_root', text: 'root MARROW HOUSE (88.14.30.2)' },
        { id: 'c10_read', text: 'cat intake.dat' },
      ],
      outro() {
        S.flags.epilogue = 'catcher';
        Story.mail('chief@bureau', 'you were always on the list',
          'Quiet flag 7. High flight risk. Known contact: journalist.\n\nThe bureau did not recruit a detective. It recruited a case.\n\nI am sorry. That sentence is the only honest thing this office\nevereer sent. I have filed it as evidence.');
        Story.state.credits += 800;
        return { toast: 'EPILOGUE — THE QUIET FLAG', reward: 800, final: true };
      },
    },
  ];

  function chapters() { return S.faction === 'catcher' ? CATCHER : ATTACKER; }

  /* street layer hooks — the epilogue is the first part of the campaign
     that cannot be finished from a chair */
  const STREET_TASKS = { street: ['a09_go', 'c09_go'], tech: [], mall: [] };

  function noteArrival(placeId) {
    (STREET_TASKS[placeId] || []).forEach(t => {
      if (Story.isTaskOpen(t)) Story.taskDone(t);
    });
  }

  function noteRound() {
    ['a09_round', 'c09_round'].forEach(t => {
      if (Story.isTaskOpen(t)) Story.taskDone(t);
    });
  }
  function chapter() { return chapters()[S.chapter] || null; }
  function faction() { return S.faction; }

  function choose(f) {
    S.faction = f;
    S.chapter = 0;
    S.flags = {};
    S.evidence = 0;
    S.crewPassed = 0;
    S.grade = {};
    S.endSeen = false;
    try { if (typeof Music !== 'undefined' && Music.setFaction) Music.setFaction(f); } catch (e) {}
    return start();
  }

  function start() {
    // build the faction-specific network + mission thread
    Story.state.mail = [];
    Story.state.flags = {};
    Story.state.credits = S.faction === 'catcher' ? 500 : 300;
    const net = Faction.buildNetwork(S.faction);
    // register chapter 1 mission
    Chapters.load(0);
    if (S.faction === 'attacker') {
      Story.mail('rook@core', 'hello, operator', 'I am ROOK. I am the part of Voss that answers mail. First door: NIGHTSOIL RELAY 41.7.9.12. Root it. Read what is inside.');
      Phone.unlock('rook');
      Phone.sms('rook', 'Take the deck. The first door is a lamp post. Nobody audits a lamp post.');
    } else {
      Story.mail('dispatch@bureau', 'welcome to the district', 'You are on the wire now. The first tip is a relay that is behaving. Inspect it. Do not break it. — Dispatch');
      Story.mail('chief@bureau', 'a note from the chief', 'The district protects itself. That is the whole of the law. Learn it.');
      Phone.unlock('rook');
      Phone.sms('rook', 'You are on the wrong side of the wire now. That makes you useful.');
    }
    return true;
  }

  /* chapter task load — reused by Chapters helper below */
  const Chapters = (() => {
    function load(idx) {
      S.chapter = idx;
      const def = chapters()[idx];
      if (!def) return;
      Story.loadChapterMission(def, onTaskDone, onChapterComplete);
      // reveal chapter hosts
      const hosts = Faction.chapterHosts(S.faction, idx);
      hosts.forEach(ip => Net.reveal(ip));
      UI.toast('NEW CHAPTER — ' + def.title, 'gold');
    }
    function onTaskDone(taskId) {
      // side effects only — minigame gating happens in the `cam` / `hold` commands
      if (taskId === 'a04_after' && !S.flags.crewThanked) {
        S.flags.crewThanked = true;
        // a04_after is auto-completed by the crew's mail arriving
        setTimeout(() => Story.taskDone('a04_after'), 400);
      }
    }
    function onChapterComplete(def) {
      const out = def.outro ? def.outro() : {};
      if (out.reward) Story.state.credits += out.reward;
      if (out.toast) UI.toast(out.toast, 'gold');
      if (out.milestone) {
        // the attacker's main line is done; the epilogue still has to run
        Story.state.flags.mainLineDone = true;
        UI.toast('MAIN LINE COMPLETE', 'gold');
      }
      if (out.final && !out.continues) {
        finish();
      } else {
        setTimeout(() => load(S.chapter + 1), 1600);
      }
    }
    return { load };
  })();

  function finish() {
    S.endSeen = true;
    Story.state.flags.published = true; // unlocks lantern page for both sides
    // schedule the twist reveal
    setTimeout(() => UI.showTwist(S.faction), 2400);
  }

  function serialize() {
    return JSON.stringify(S);
  }
  function restore(str) {
    try {
      const d = JSON.parse(str);
      Object.assign(S, d);
      if (S.faction) { Chapters.load(S.chapter); }
      return true;
    } catch (e) { return false; }
  }

  /* -------- external hooks (wire visits, waves, dispatch) -------- */
  function wireVisited(siteId) {
    if (siteId === 'lantern') {
      if (Story.isTaskOpen('a08_decide')) Story.taskDone('a08_decide');
      if (Story.isTaskOpen('c08_decide')) Story.taskDone('c08_decide');
    }
    if (siteId === 'names' && Story.isTaskOpen('c07_evidence')) Story.taskDone('c07_evidence');
  }
  function waveSurvived() {
    if (Story.isTaskOpen('c03_wave')) Story.taskDone('c03_wave');
  }
  function dispatched() {
    if (Story.isTaskOpen('c01_intel')) Story.taskDone('c01_intel');
    if (Story.isTaskOpen('c03_trace')) Story.taskDone('c03_trace');
  }
  function readFarewell() {
    if (Story.isTaskOpen('a07_read')) Story.taskDone('a07_read');
    if (Story.isTaskOpen('c07_read')) Story.taskDone('c07_read');
  }
  function psiDone(ip) {
    if (Story.isTaskOpen('c02_ps')) Story.taskDone('c02_ps');
  }
  function finishNight() {
    if (Story.isTaskOpen('a08_end')) Story.taskDone('a08_end');
    else if (Story.isTaskOpen('c08_end')) Story.taskDone('c08_end');
    else if (!S.endSeen) UI.toast('nothing left to finish. the night is waiting.', 'dim');
  }

  return {
    state: S, choose, start, faction, chapter, chapters,
    serialize, restore,
    ATTACKER, CATCHER,
    loadChapter: idx => Chapters.load(idx),
    noteArrival, noteRound,
    wireVisited, waveSurvived, dispatched, readFarewell, psiDone, finishNight,
  };
})();

/* ============ FACTION ============ */
/* Builds the two networks and the visual identity. */
const Faction = (() => {
  const IDENTITY = {
    attacker: {
      key: 'attacker', label: 'ATTACKER',
      tagline: 'the quiet district · your side',
      accent: '#63ffa2', accent2: '#5ecfee', accentDim: '#2f7d54',
      bg: '#020604', bg2: '#04100a', panel: '#06120b',
      brand: 'GHOSTLINE', brandSub: 'deck os · failsafe edition',
      avatar: '◈',
    },
    catcher: {
      key: 'catcher', label: 'CATCHER',
      tagline: 'district bureau · sworn',
      accent: '#ffc35e', accent2: '#ff9a5e', accentDim: '#7d5b2f',
      bg: '#060402', bg2: '#100904', panel: '#120b06',
      brand: 'GHOSTLINE', brandSub: 'bureau console · sworn edition',
      avatar: '⬢',
    },
  };

  function buildNetwork(faction) {
    Net.newNetwork();
    // shared district backbone — both factions see the same district from opposite ends
    Net.addCampaignHost({ ip: '41.7.9.12', name: 'NIGHTSOIL RELAY', kind: 'ISP relay',
      desc: 'a relay nobody watches', tier: 1, ports: [22, 80], rootPort: 22, traceBase: .9,
      fs: Story.buildHostFs({
        'readme.txt': 'NIGHTSOIL RELAY — do not touch the district sync.\n\n  sync peer: 88.14.30.2\n  owner: QUIETLINE HOLDINGS lease #2211\n  note: the district is de-indexed. leave it that way.',
        'district.cfg': '[district_sync]\npeer=88.14.30.2\ninterval=10m\nowner=quietline\ncomment=this cabinet is a lamp post. nobody audits a lamp post.',
      }) });
    Net.addCampaignHost({ ip: '88.14.30.2', name: 'MARROW HOUSE', kind: 'Clinic',
      desc: 'intake archive · QUIETLINE lease', tier: 2, ports: [21, 443], rootPort: 21, traceBase: 1.5,
      fs: Story.buildHostFs({
        'intake.dat': 'INTAKE ARCHIVE — PARTIAL DUMP (quiet district)\n\nVOSS, A. ........ quiet flag 7   discharge: 14 MAR\nANDERS, R. ...... quiet flag 5   discharge: 02 APR\nORTA, M. ........ quiet flag 9   discharge: pending\nKIM, S. ......... quiet flag 3   discharge: 19 JUL',
        'notes.txt': 'the quiet flags are not medical.\nthey are calendared removals.',
        'admin.bak': 'service accounts (old)\n\n   user: quietline_admin\n   pass: d9st-W1re\n   host: 138.71.3.9',
      }) });
    Net.addCampaignHost({ ip: '138.71.3.9', name: 'SUBSTATION 9', kind: 'Datacenter',
      desc: 'quiet district grid controller', tier: 3, ports: [8080, 80], rootPort: 80, traceBase: 2.2,
      needsCreds: true, creds: { user: 'quietline_admin', pass: 'd9st-W1re' },
      procs: [{ name: 'logd', desc: 'logging daemon — feeds the trace' }, { name: 'watchdog', desc: 'process guard — restarts logd' }],
      fs: Story.buildHostFs({
        'breaker.log': 'SUBSTATION 9 — INCIDENT LOG\n\n14 MAR 23:41  remote maintenance request ... handler "q. vasquez"\n14 MAR 23:44  breaker 9-3 trip ....... AUTHORIZED REMOTE\n14 MAR 23:44  block 9 (residential) .. OFFLINE 00:09:12',
        'ops.note': 'do not remote-trip 9-3 without a work order.',
        'vasquez_keys.bak': 'Q. VASQUEZ — EMERGENCY ACCESS\n\n  user: q.vasquez\n  pass: M4rrow-House\n  host: 201.55.8.44',
      }) });
    Net.addCampaignHost({ ip: '201.55.8.44', name: 'SABLE POST', kind: 'Corporate mail',
      desc: 'quietline internal mail · hardened', tier: 3, ports: [22, 25, 443], rootPort: 22, traceBase: 2.5,
      needsCreds: true, creds: { user: 'q.vasquez', pass: 'M4rrow-House' },
      procs: [{ name: 'logd', desc: 'logging daemon' }, { name: 'ids', desc: 'intrusion detection' }],
      fs: Story.buildHostFs({
        'sourcechain.enc': 'SOURCE CHAIN — SEALED ENVELOPE\n\norigin: board directive 214 "QUIET DISTRICT"\npayments: 11 transfers, shell route /4 hops\nkillswitch: LANTERN process, ROOK CLUSTER 66.20.4.1',
        'drafts.txt': 'DRAFT — never send:\n\n"we did not dispose of anyone. we disposed of paperwork."\n— q. vasquez',
      }) });
    Net.addCampaignHost({ ip: '66.20.4.1', name: 'ROOK CORE', kind: 'Failsafe core',
      desc: 'failsafe core · private', tier: 3, ports: [22], rootPort: 22, traceBase: 2.9,
      procs: [{ name: 'logd', desc: 'logging daemon' }, { name: 'ids', desc: 'intrusion detection' }],
      fs: Story.buildHostFs({
        'rook.bin': 'ROOK v4 — FINAL IMAGE\n\npurpose: hold LANTERN\'s killswitch for eleven seconds.\nmethod: consent handshake, single use.',
        'farewell.txt': 'If you are reading this, you took the deck further than I did.\n\nSix years taught me systems are just people wearing machinery.\n\n— Q. Vasquez',
      }) });
    ['41.7.9.12', '88.14.30.2', '138.71.3.9'].forEach(ip => Net.reveal(ip));
    return true;
  }

  function chapterHosts(faction, idx) {
    const common = ['41.7.9.12'];
    if (idx >= 1) common.push('88.14.30.2');
    if (idx >= 2) common.push('138.71.3.9');
    if (idx >= 4) common.push('201.55.8.44');
    if (idx >= 5) common.push('66.20.4.1');
    return common;
  }

  function apply(faction) {
    const id = IDENTITY[faction] || IDENTITY.attacker;
    const r = document.documentElement.style;
    r.setProperty('--ph', id.accent);
    r.setProperty('--ph-bright', faction === 'catcher' ? '#ffe8c8' : '#c8ffdd');
    r.setProperty('--ph-dim', id.accentDim);
    r.setProperty('--ph-faint', faction === 'catcher' ? '#35240f' : '#14352a');
    r.setProperty('--blue', id.accent2);
    r.setProperty('--bg', id.bg);
    r.setProperty('--bg2', id.bg2);
    r.setProperty('--panel', id.panel);
    r.setProperty('--line', faction === 'catcher' ? 'rgba(255,195,94,.13)' : 'rgba(99,255,162,.13)');
    r.setProperty('--line2', faction === 'catcher' ? 'rgba(255,195,94,.3)' : 'rgba(99,255,162,.3)');
    r.setProperty('--glow', faction === 'catcher' ? '0 0 12px rgba(255,195,94,.35)' : '0 0 12px rgba(99,255,162,.35)');
    document.body.dataset.faction = faction;
    const brand = document.getElementById('sb-brand');
    if (brand) brand.textContent = id.brand;
    return id;
  }

  return { IDENTITY, buildNetwork, chapterHosts, apply };
})();
