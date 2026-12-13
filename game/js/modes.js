/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE — game modes, tutorial & difficulty ============ */
/* campaign : flat gated 5-mission story (Story.startCampaign)
   tutorial : guided practice network, no trace pressure, 6 steps
   endless  : procedural mesh, escalating difficulty, run-based scoring
   sandbox  : everything unlocked, no trace */

const Modes = (() => {
  const TUT_TASKS = [
    { id: 't_scan', label: 'Tap SCAN (or type scan) — find hosts on the mesh.' },
    { id: 't_connect', label: 'Connect to the practice relay: connect <ip>.' },
    { id: 't_probe', label: 'Probe the node — see which ports are shut.' },
    { id: 't_crack', label: 'Crack port 22. Tap when the pulse is inside the window.' },
    { id: 't_root', label: 'Root it. That is your first door open.' },
    { id: 't_read', label: 'Read a file: cat readme.txt — then you\'re done.' },
  ];
  const tut = { step: 0, ip: null, done: false };

  function buildTutorialNetwork() {
    Net.newNetwork();
    // wipe the procedural noise so the practice net is a single calm relay
    Object.keys(Net.S.hosts).forEach(ip => {
      if (!Net.S.hosts[ip].campaign) { delete Net.S.hosts[ip]; }
    });
    Net.S.order = Net.S.order.filter(ip => Net.S.hosts[ip]);
    Net.S.discovered = [];
    // a single clean practice relay first; the rest resolve as the player scans
    const h = Net.addCampaignHost({
      ip: '10.10.0.7', name: 'PRACTICE RELAY', kind: 'Tutorial',
      desc: 'a quiet classroom node', tier: 1, ports: [22, 80], rootPort: 22, traceBase: 0.05,
      fs: Story.buildHostFs({
        'readme.txt': 'Welcome to GHOSTLINE.\n\nYou are in a practice network. Nothing here is real and\nthe trace clock is almost asleep — so you can take your time.\n\nWhen you finish these six steps, the deck will ask you to\nchoose a side: ATTACKER or CATCHER. Both are the same night\nfrom opposite ends.\n\nGood hunting.\n— the deck',
        'notes.txt': 'The loop, one line: scan, connect, probe, crack, root, read.\n\nEverything else in this game is a variation on that sentence.',
      }),
    });
    Net.reveal('10.10.0.7');
    tut.ip = h.ip;
    tut.step = 0; tut.done = false;
    Story.state.mail = [];
    Story.mail('instructor@deck', 'read this first',
      `Hello, operator.\n\nI'm the voice in the practice network. We'll do six small things,\none at a time. Your progress is on the JOBS tab.\n\nFirst: tap SCAN. It looks for hosts on the mesh — right now there's\njust one, a practice relay at ${h.ip}.\n\nThere's no trace pressure here. Take your time.`);
    addTutMission();
    wireTutEvents();
    Story.refreshContracts();
  }

  function addTutMission() {
    // reuse Story mission system under a dedicated id
    const m = Story.addTutorialMission({
      id: 'tutorial', title: 'PRACTICE RUN', desc: 'learn the loop, calm and slow',
      tasks: TUT_TASKS.map(t => ({ id: t.id, text: t.label })),
      onComplete: () => {
        tut.done = true;
        Story.mail('instructor@deck', 'that\'s the whole game',
          `That's it. Scan, connect, probe, crack, root, read — every\ncontract you'll ever take is that same sentence with a\nhorizon attached.\n\nThe deck will ask you to choose a side next. Both campaigns\nare eight chapters and share one ending. Pick either.\n\nOne warning from an old voice: your trace climbs while you're\nconnected. Wipe your logs before you leave. Heat is harder to lose.`);
        if (typeof UI !== 'undefined') UI.toast('PRACTICE COMPLETE — choose your side', 'gold');
      },
    });
    return m;
  }

  function wireTutEvents() {
    Net.on((type, data) => {
      if (type === 'scan') Story.tutorialTask('t_scan');
      if (type === 'connect' && data.ip === tut.ip) Story.tutorialTask('t_connect');
      if (type === 'probe') Story.tutorialTask('t_probe');
      if (type === 'root') Story.tutorialTask('t_root');
      if (type === 'crack') Story.tutorialTask('t_crack');
      if (type === 'cat' && data.file === 'readme.txt') Story.tutorialTask('t_read');
    });
  }

  /* ---------------- endless ---------------- */
  const endless = {
    run: 1, best: +(localStorage.getItem('gl_best') || 0), contracts: 0,
    startedAt: 0, over: false,
  };

  function difficultyFactor() {
    // rises with contracts completed this run + time alive
    if (!endless.startedAt) return 1;
    const mins = (Date.now() - endless.startedAt) / 60000;
    return 1 + endless.contracts * 0.12 + Math.min(2.5, mins * 0.06);
  }

  function buildEndless() {
    Net.newNetwork();
    endless.run = 1; endless.contracts = 0; endless.over = false;
    endless.startedAt = Date.now();
    Story.state.mail = [];
    Story.state.credits = 250;
    Story.prepareEndless();
    // reveal a starting slice
    for (let i = 0; i < 3; i++) Net.scan();
    Story.mail('dispatch@board', 'ENDLESS SHIFT',
      `Welcome to the board bench, operator.\n\nYou take contracts. The mesh gets harder every time you\nfinish one — tighter cracks, faster traces, nastier hosts.\nYour score is contracts paid before you burn.\n\nBest so far: ${endless.best}.\n\nNo story here. Just work. Tap BOARD and take your first job.`);
    if (typeof UI !== 'undefined') { UI.refreshChips(); }
  }

  function onContractPaid(c) {
    if (Onboard.getMode() !== 'endless') return;
    endless.contracts++;
    const best = Math.max(endless.best, endless.contracts);
    if (best > endless.best) { endless.best = best; try { localStorage.setItem('gl_best', best); } catch (e) {} }
    if (typeof UI !== 'undefined') UI.toast(`SHIFT ${endless.contracts} paid · best ${endless.best}`, 'gold');
    // difficulty escalates: generate a fresh harder contract right away
    Story.refreshContracts();
  }

  /* ---------------- sandbox ---------------- */
  function buildSandbox() {
    Net.newNetwork();
    Story.state.mail = [];
    Story.state.credits = 99999;
    Net.S.upg = { cracker: true, cpu: 3, modem: 3 };
    Net.S.tools = { snoop: 9, amp: 9, proxy: 9, scrubber: 9 };
    for (let i = 0; i < 20; i++) Net.scan();
    Story.mail('sandbox@deck', 'nothing to prove',
      `Sandbox mode. Trace pressure is off (passive heat stays at 0),\nevery tool is stocked, and the mesh is fully mapped.\n\nTry the things you wouldn't risk in a real run: kill every process,\nread every file, bounce through twelve hops.\n\nOpen SYSTEM → GAME MODE to leave when you're done.`);
    if (typeof UI !== 'undefined') { UI.refreshChips(); }
  }

  /* ---------------- mode switch ---------------- */
  function switchMode(mode, silent) {
    if (window.Main && Main.save) Main.save();
    // keep the persisted mode key in sync so traceMultExtra / SYSTEM read it right
    try { localStorage.setItem('gl_mode_v2', mode); } catch (e) {}
    if (mode === 'campaign') {
      // v3: campaign is faction-driven via Campaign.choose; only fall back to the
      // legacy flat story if the Game controller is unavailable
      if (typeof Campaign !== 'undefined' && Campaign.faction()) {
        // already inside a faction run — rebuild that faction's network
        Campaign.start();
      } else Story.startCampaign();
    }
    else if (mode === 'tutorial') buildTutorialNetwork();
    else if (mode === 'endless') buildEndless();
    else if (mode === 'sandbox') buildSandbox();
    if (!silent && window.UI) {
      UI.print('');
      UI.printHtml(`<span class="head">MODE — ${mode.toUpperCase()}</span>`, '');
      UI.print('');
      UI.setNode(); UI.refreshChips(); UI.setBars();
      UI.toast('Mode: ' + mode.toUpperCase(), 'gold');
    }
    if (window.Main && Main.save) Main.save();
  }

  /* difficulty applied to trace tick and strike game */
  function traceMultExtra() {
    const m = Onboard.getMode();
    if (m === 'sandbox') return 0;
    if (m === 'tutorial') return 0.1;
    if (m === 'endless') return difficultyFactor();
    return 1;
  }
  function strikeSpeedExtra() {
    const m = Onboard.getMode();
    if (m === 'endless') return 1 + endless.contracts * 0.08;
    return 1;
  }

  function loadBest() {
    endless.best = +(localStorage.getItem('gl_best') || 0);
  }

  return {
    buildTutorialNetwork, buildEndless, buildSandbox, switchMode,
    onContractPaid, traceMultExtra, strikeSpeedExtra, endless, loadBest,
    tutorial: tut,
  };
})();
