/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v6 — ROOK: the voice that teaches ============ */
/* The tutorial is not a modal with six checkboxes. It is a character named
   ROOK walking you through the deck one surface at a time, out loud, and
   unlocking each surface only after you have used it once.

   Two reasons it works this way:
     1. A player who has tapped every surface during the tutorial never
        needs to ask "what does this tab do" during a timed contract.
     2. The unlock list is evidence of teaching: if a tab is still locked,
        ROOK has not explained it yet, and the menu says so.

   ROOK has a real voice profile (js/voice.js) and a synthetic mouth: the
   glyph face in the ops rail redraws while he talks. */

const Rook = (() => {
  const KEY = 'gl_rook_v6';

  const STEPS = [
    {
      id: 'wake', tab: null, unlock: ['term'],
      title: 'wake',
      say: 'Deck online. I am Rook. I am the part of Vasquez that answers mail, and for the next ten minutes I am the part of her that teaches.',
      show: 'You are looking at a terminal. Everything in this game can be done by typing, and most of it is faster that way. But this deck has surfaces, and you should know all of them before the district notices you.',
      task: 'press ENTER or tap NEXT to continue',
    },
    {
      id: 'scan', tab: 'term', unlock: [],
      title: 'the mesh',
      say: 'Type scan. The deck listens for hosts the way a person listens for footsteps.',
      show: 'SCAN is the first verb. It finds machines. Without finding a machine there is nothing else to do.',
      task: 'type: scan',
      check: () => seenTask('scan'),
    },
    {
      id: 'connect', tab: 'term', unlock: [],
      title: 'the door',
      say: 'Pick one. connect and the address. Now you are standing at a door instead of looking at it.',
      show: 'CONNECT opens a session. A session is the only place where trace climbs, so do not sit in one for fun.',
      task: 'type: connect <ip>',
      check: () => seenTask('connect'),
    },
    {
      id: 'probe', tab: 'term', unlock: [],
      title: 'the seams',
      say: 'Probe it. A door tells you what it is if you knock politely enough.',
      show: 'PROBE lists ports and tells you which one will open. The open one is usually the front door. The closed ones are the interesting ones.',
      task: 'type: probe',
      check: () => seenTask('probe'),
    },
    {
      id: 'crack', tab: null, unlock: ['board'],
      title: 'the strike',
      say: 'Now the lock. You are not guessing a password, you are timing a pulse. Tap when the marker crosses the window. Do it three times.',
      show: 'CRACK opens a timing game. Too fast and you rebuild the same lock you just broke. This is the first place the deck asks for your hands instead of your words.',
      task: 'crack a port (STRIKE)',
      check: () => seenTask('crack'),
    },
    {
      id: 'root', tab: 'term', unlock: [],
      title: 'the root',
      say: 'Root it. That word is doing a lot of work. It means the machine is yours and it will not tell anyone.',
      show: 'ROOT is ownership. From here you can read files, kill processes, and wipe logs. A rooted host stops being a threat and starts being a tool.',
      task: 'type: root',
      check: () => seenTask('root'),
    },
    {
      id: 'read', tab: null, unlock: ['jobs'],
      title: 'the reason',
      say: 'Read something. Files are the only reason any of this exists. Contracts pay for files.',
      show: 'CAT reads a file, but you have to be standing in the folder that holds it.\n'
          + 'The root of this machine has home/ and private/. Go in first:\n'
          + '   cd home      then      ls      then      cat readme.txt',
      task: 'type: cd home, then cat readme.txt',
      check: () => seenTask('cat'),
    },
    {
      id: 'street', tab: 'street', unlock: ['street', 'stats'],
      title: 'the street',
      say: 'The deck is not the district. Open STREET. You are standing in a flat and the district is outside, and everything outside leaves a mark on you.',
      show: 'THE STREET is a real map. Walking costs time and energy and leaves a CCTV trail. Buying food means going to a shop. Scrubbing the trail means coming home.',
      task: 'open the STREET tab',
      check: () => openedTab('street'),
    },
    {
      id: 'people', tab: 'people', unlock: ['people'],
      title: 'the file',
      say: 'This is what pays. Not machines. People. A client gives you a name and you find out where that name sleeps.',
      show: 'THE FILE holds cases. Each case is four steps: search the name, match the face, pull the footprint apart, report the location. The minigames are the steps.',
      task: 'open THE FILE',
      check: () => openedTab('people'),
    },
    {
      id: 'economy', tab: 'mall', unlock: ['mall', 'draw', 'com', 'phone', 'afk'],
      title: 'the cost',
      say: 'Food, water, gear, and sleep. The deck runs on a body. Look at what things cost, and then remember that you have to walk there.',
      show: 'MALL is the catalogue. You cannot buy from it while standing in your flat \u2014 it becomes a delivery order with a fee. The counter is inside the shop.',
      task: 'open the MALL catalogue',
      check: () => openedTab('mall'),
    },
    {
      id: 'done', tab: null, unlock: ['wire', 'dispatch', 'tools', 'system'],
      title: 'the night',
      say: 'That is the deck. Scan, connect, probe, crack, root, read. Walk out, come back, scrub what you left. Everything else is that sentence with a horizon attached.',
      show: 'The rest is unlocked. Pick a side when you are ready. If you get lost, the deck still answers to help.',
      task: 'finish',
    },
  ];

  const S = {
    active: false,
    idx: 0,
    seen: {},          // task ids that have fired
    unlocked: {},
    learning: false,
  };

  function load() {
    try {
      const o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (o) { S.seen = o.seen || {}; S.unlocked = o.unlocked || {}; S.idx = o.idx || 0; S.done = !!o.done; }
    } catch (e) {}
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ seen: S.seen, unlocked: S.unlocked, idx: S.idx, done: !!S.done })); } catch (e) {}
  }

  function seenTask(id) { return !!S.seen[id]; }
  function openedTab(id) { return !!S.seen['tab:' + id]; }
  function markTask(id) { S.seen[id] = true; save(); }

  /* a tab the tutorial has already taught */
  function unlockedTab(id) {
    // practices done = everything open
    if (S.done) return true;
    if (!S.active && S.idx >= STEPS.length - 1) return true;
    if (S.unlocked[id]) return true;
    return false;
  }

  /* ------------------------------------------------------------------
     VOICE
     Rook speaks through the existing synth. If voice is off, the line
     still prints to the terminal so nothing is silently lost.
     ------------------------------------------------------------------ */
  function say(step) {
    if (!step || !step.say) return;
    /* v6.3 fix: a lesson whose TASK is "open THE FILE" has to have THE FILE on
       the bar before it asks. The unlock used to be applied when you advanced
       PAST the lesson, which is exactly one step too late: the player was told
       to open a tab that did not exist yet, on a group row that had no such
       group. Open the lesson's own surfaces as the lesson begins. */
    if (step.tab && step.unlock && step.unlock.includes(step.tab)) {
      let changed = false;
      step.unlock.forEach(function (u) { if (!S.unlocked[u]) changed = true; S.unlocked[u] = true; });
      if (changed) {
        save();
        if (typeof Nav !== 'undefined') {
          try {
            if (Nav.steerTo) Nav.steerTo(step.tab);
            if (Nav.render) Nav.render();
          } catch (e) { console.error(e); }
        }
      }
    }
    UI.print('');
    UI.printHtml('<span class="head">ROOK</span>', '');
    UI.print(step.say, 'bright');
    if (step.show) UI.print(step.show, 'dim');
    if (step.task) UI.print('  → ' + step.task, 'amber');
    UI.print('');
    try {
      if (typeof Voice !== 'undefined' && Voice.speak) {
        Voice.speak(step.say, 'rook');
      }
    } catch (e) {}
    if (typeof FX !== 'undefined' && FX.talk) { try { FX.talk(3500); } catch (e) {} }
  }

  /* ------------------------------------------------------------------
     PROGRESS
     ------------------------------------------------------------------ */
  function current() { return STEPS[S.idx] || null; }

  function advance(force) {
    const step = current();
    if (!step) return finish();
    if (!force && step.check && !step.check()) {
      UI.toast('not yet — do the task ROOK asked for', 'dim');
      return false;
    }
    // apply unlocks
    let gained = false;
    (step.unlock || []).forEach(u => {
      if (!S.unlocked[u]) gained = true;
      S.unlocked[u] = true;
      S.seen[u] = true;
      if (typeof Nav !== 'undefined' && Nav.flashUnlock) { try { Nav.flashUnlock(u); } catch (e) {} }
    });
    S.seen['step:' + step.id] = true;
    S.idx++;
    save();
    /* v6.3 fix: the nav is built once at boot and was never rebuilt when a
       lesson unlocked something, so a tab the player had just been taught
       stayed hidden until an unrelated event redrew it. Rebuild it now. */
    if (gained && typeof Nav !== 'undefined') {
      try {
        if (Nav.steerTo && step.tab) Nav.steerTo(step.tab);
        if (Nav.render) Nav.render();
      } catch (e) { console.error(e); }
    }
    if (S.idx >= STEPS.length) return finish();
    setTimeout(() => say(current()), 320);
    renderBar();
    return true;
  }

  function finish() {
    S.active = false;
    S.idx = STEPS.length - 1;
    /* every lesson's unlock, not just the last one's. A player who was never
       asked to open a tab mid-lesson would otherwise finish the tutorial with
       surfaces still closed. */
    STEPS.forEach(st => (st.unlock || []).forEach(u => { S.unlocked[u] = true; }));
    ['term','map','jobs','street','people','com','phone','wire','dispatch',
     'stats','mall','draw','tools','system'].forEach(u => { S.unlocked[u] = true; });
    S.done = true;
    save();
    if (typeof Game !== 'undefined' && Game.markTutorialDone) Game.markTutorialDone();
    /* v6.3 fix: same class of bug at the end of the tutorial - every tab is
       unlocked here but nothing tells the nav to show them. This is the
       "finished the tutorial and the tabs still aren't there" report. */
    if (typeof Nav !== 'undefined' && Nav.render) {
      try { Nav.render(); } catch (e) { console.error(e); }
    }
    if (typeof UI !== 'undefined' && UI.refreshBadges) { try { UI.refreshBadges(); } catch (e) {} }
    renderBar();
    if (typeof Shell !== 'undefined' && Shell.close) { /* already closed */ }
    UI.print('');
    UI.printHtml('<span class="head">── the deck is yours ──</span>', '');
    UI.print('Pick a side. ROOK will still answer mail.', 'dim');
    if (typeof Game !== 'undefined') {
      Game.showFactionPicker(f => Game.beginCampaign(f));
    }
    return true;
  }

  /* ------------------------------------------------------------------
     THE BAR
     A thin strip above the input row while the tutorial is running, so
     the player always knows which lesson they are in.
     ------------------------------------------------------------------ */
  function renderBar() {
    let bar = document.getElementById('rook-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'rook-bar';
      const screen = document.getElementById('screen');
      const input = document.getElementById('inputrow');
      if (screen && input) screen.insertBefore(bar, input);
      else return;
    }
    const step = current();
    if (!S.active || !step) { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    bar.innerHTML = `
      <span class="rb-who">ROOK</span>
      <span class="rb-step">${S.idx + 1}/${STEPS.length}</span>
      <span class="rb-title">${step.title}</span>
      <span class="rb-task">${step.task || ''}</span>
      <button class="rb-next" id="rb-next">NEXT ▸</button>`;
    const nb = document.getElementById('rb-next');
    if (nb) nb.onclick = () => advance(false);
  }

  /* state is restored once, at module load, so a reload remembers that the
     tutorial is finished. startTutorial() also calls load() so that a run
     started from the menu always reads the freshest saved state. */
  load();

  /* ------------------------------------------------------------------
     START
     ------------------------------------------------------------------ */
  function startTutorial(onDone) {
    load();
    S.active = true;
    S.idx = 0;
    S.learning = true;
    if (typeof Net !== 'undefined') {
      Modes.buildTutorialNetwork();
    }
    UI.print('');
    UI.print('──────────────────────────────────────────', 'rule');
    UI.printHtml('<span class="head">PRACTICE NETWORK · ROOK IS LISTENING</span>', '');
    UI.print('──────────────────────────────────────────', 'rule');
    say(current());
    renderBar();
    // wire the events the steps check for
    wireEvents();
    if (onDone) S.onDone = onDone;
  }

  let wired = false;
  function wireEvents() {
    if (wired || typeof Net === 'undefined') return;
    wired = true;
    Net.on((type, data) => {
      if (type === 'scan') markTask('scan');
      if (type === 'connect') markTask('connect');
      if (type === 'probe') markTask('probe');
      if (type === 'crack') markTask('crack');
      if (type === 'root') markTask('root');
      if (type === 'cat') markTask('cat');
      // a task finishing is a good moment to move on unprompted
      if (S.active) {
        const step = current();
        if (step && step.check && step.check()) {
          /* v6.3: was 700ms behind a stale bar. Advance promptly and let
             advance() rebuild the tab strip so the newly-taught surface is
             visible on the same frame the player earns it. */
          setTimeout(() => { if (S.active && current() === step) advance(true); }, 260);
        }
        renderBar();
      }
    });
  }

  function noteTabOpen(tab) {
    if (!S.active) return;
    S.seen['tab:' + tab] = true;
    save();
    const step = current();
    /* v6.3: a lesson whose task is "open THE FILE" is satisfied by the player
       opening it, which arrives here rather than through advance(). Unlock the
       lesson's own list at that moment too, so the rest of its surfaces are
       live without waiting for the next step. */
    if (step && step.unlock && step.unlock.includes(tab)) {
      step.unlock.forEach(u => { S.unlocked[u] = true; S.seen[u] = true; });
      save();
      if (typeof Nav !== 'undefined' && Nav.render) { try { Nav.render(); } catch (e) {} }
    }
    if (step && step.check && step.check()) {
      setTimeout(() => { if (S.active && current() === step) advance(true); }, 260);
    }
    renderBar();
  }

  return {
    STEPS, S,
    startTutorial, advance, current, renderBar, noteTabOpen,
    unlockedTab, markTask, load, save,
    get active() { return S.active; },
    get step() { return S.idx; },
    reset: () => { S.seen = {}; S.unlocked = {}; S.idx = 0; S.done = false; S.active = false; save(); },
  };
})();
