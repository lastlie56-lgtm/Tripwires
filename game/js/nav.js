/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v4 — TAB GROUPS & UNLOCK GATES ============ */
/* 13 flat tabs do not fit a landscape phone. This module turns the bar into
   four named groups, each opening a small rail of its own tabs. It also owns
   the unlock rules: a tab that has no use yet is simply not on the bar, so the
   interface grows with the player instead of dumping everything at once.

   Unlock philosophy:
     - CORE is always there (term, map)
     - a group appears the moment it has something real to do
     - a tab inside a group appears the same way
     - nothing is ever greyed out forever; locked tabs explain themselves if
       the player finds them through a command instead
*/

const Nav = (() => {
  const KEY = 'gl_nav_v4';

  /* ------------------------------------------------------------------
     GROUPS
     ------------------------------------------------------------------ */
  const GROUPS = [
    { id: 'core',  label: 'DECK',  icon: '▚', tabs: ['term', 'map', 'jobs', 'board'] },
    { id: 'world', label: 'STREET', icon: '◈', tabs: ['street'] },
    { id: 'comm',  label: 'WIRE',  icon: '✉', tabs: ['people', 'com', 'phone', 'wire', 'dispatch'] },
    { id: 'life',  label: 'LIFE',  icon: '▤', tabs: ['stats', 'afk', 'mall', 'draw'] },
    { id: 'work',  label: 'KIT',   icon: '⚒', tabs: ['tools', 'system'] },
  ];

  const META = {
    term:     { label: 'TERM',     icon: '▚' },
    map:      { label: 'MAP',      icon: '⌗' },
    street:   { label: 'STREET',   icon: '◈' },
    jobs:     { label: 'JOBS',     icon: '◆' },
    board:    { label: 'BOARD',    icon: '¤' },
    people:   { label: 'FILE',     icon: '◎' },
    com:      { label: 'COM',      icon: '✉' },
    phone:    { label: 'PHONE',    icon: '☎' },
    wire:     { label: 'WIRE',     icon: '⧉' },
    dispatch: { label: 'DISPATCH', icon: '⬢' },
    stats:    { label: 'STATS',    icon: '▤' },
    afk:      { label: 'IDLE',     icon: '⏱' },
    mall:     { label: 'MALL',     icon: '▩' },
    draw:     { label: 'DRAW',     icon: '✦' },
    tools:    { label: 'TOOLS',    icon: '⚒' },
    system:   { label: 'SYS',      icon: '⚙' },
  };

  /* ------------------------------------------------------------------
     UNLOCK RULES
     `test()` is evaluated on every render, so gates can depend on live
     state. Anything without an entry is always available.
     ------------------------------------------------------------------ */
  const has = id => (typeof Progress !== 'undefined' && Progress.S);
  const lvl = () => (has() ? Progress.S.level : 1);
  const seen = key => !!(has() && Progress.S.seen && Progress.S.seen[key]);

  /* v6: ROOK unlocks surfaces as he teaches them. A tab whose lesson has not
     happened is simply not on the bar — the deck grows with the player. */
  const taught = id => {
    if (typeof Rook === 'undefined') return true;
    if (!Rook.S || !Rook.S.active && Rook.step >= (Rook.STEPS.length - 1)) return true;
    return Rook.unlockedTab(id);
  };

  const RULES = {
    term: () => true,
    // CORE
    jobs: () => true,                                   // the campaign lives here
    board: () => seen('terminal_used') || lvl() >= 2,   // contracts need a deck first

    // STREET — the physical district. Opens as soon as you have a reason to
    // leave the flat: something to buy, or a trail to scrub.
    street: () => seen('terminal_used') || seen('contract_done') || lvl() >= 2,
    /* v6: idle operations live in LIFE, once ROOK has explained the economy */
    afk: () => {
      if (typeof AFK !== 'undefined' && AFK.unlocked()) return true;
      return seen('contract_done') || lvl() >= 3;
    },

    // WIRE — communication opens as contacts arrive
    /* v6: THE FILE is the people-finder. ROOK teaches it at step 9, so it
       opens when the lesson lands and stays open afterwards. */
    people: () => {
      if (typeof Rook !== 'undefined' && Rook.S && (Rook.S.done || Rook.unlockedTab('people'))) return true;
      return seen('terminal_used') || lvl() >= 2;
    },
    com: () => (typeof Story !== 'undefined' && (Story.state.mail || []).length > 0),
    phone: () => (typeof Phone !== 'undefined' && Phone.list && Phone.list().length > 0),
    wire: () => seen('phone_used') || seen('mail_read') ||
             (typeof Phone !== 'undefined' && Phone.list && Phone.list().length > 0),
    dispatch: () => (typeof Game !== 'undefined' && Game.faction && Game.faction() === 'catcher'),

    // LIFE — the body and the wallet
    stats: () => true,   // the operator's own body/XP is always worth seeing
    mall: () => seen('contract_done') || lvl() >= 3,
    draw: () => seen('contract_done') || lvl() >= 4,

    // KIT
    tools: () => seen('terminal_used'),
    system: () => true,
  };

  function unlocked(id) {
    /* While ROOK is still walking the player through the deck, his lesson list
       is the answer — but it has to be HIS LIST, not a hardcoded one.
       v6.3 fix: this used to return a fixed ['term','map','jobs','system']
       for the whole duration of the tutorial, ignoring every unlock the
       lessons granted. A player who had just been taught THE FILE and told to
       open it was staring at a bar with no THE FILE on it. Now the base four
       are always there, and anything ROOK has actually unlocked opens the
       moment he unlocks it. */
    const rookActive = typeof Rook !== 'undefined' && Rook.S && Rook.S.active === true;
    const rookDone = typeof Rook !== 'undefined' && Rook.S && Rook.S.done === true;

    if (rookActive && !rookDone) {
      if (['term', 'map', 'jobs', 'system'].includes(id)) return true;
      if (Rook.unlockedTab(id)) return true;
      // a lesson explicitly opened this tab (noteTabOpen) even before its unlock
      if (Rook.S.seen && Rook.S.seen['tab:' + id]) return true;
      return false;
    }
    if (id === 'term' || id === 'system' || id === 'jobs' || id === 'stats') {
      // these four are the deck itself; nothing locks them afterwards
      return true;
    }
    /* v6.3 fix — the whole game was gated behind a tutorial the player had not
       started. This branch used to read `!Rook.S.done`, and `done` is
       UNDEFINED (not false) until the tutorial runs, so `!undefined` is true
       and every surface with a RULE beyond the base four was locked forever
       for anyone who never took the tutorial. It now requires the tutorial to
       be genuinely in progress: active AND not finished. */
    if (rookActive && !rookDone && !Rook.unlockedTab(id)) {
      return false;
    }
    const r = RULES[id];
    if (!r) return true;
    try { return !!r(); } catch (e) { return false; }
  }

  /* which tab the most recent lesson named as the one to open */
  let _steerTo = null;
  function steerTo(id) { _steerTo = id; }

  function flashUnlock(id) {
    try {
      /* v6.3 fix: a tab earned inside a group the player is not looking at was
         invisible. The group row showed a small count and nothing else, so a
         lesson could unlock THE FILE and the bar would look unchanged. Now an
         unlock switches the bar to the group that owns the tab and selects it,
         which is the only reading of "here is your new surface" that works on
         a phone. */
      /* only steer the bar to the tab the lesson actually named, and only if
         that tab is the one the lesson is about. A lesson that unlocks
         ['street','stats'] names 'street' - landing the player on STATS
         instead would be a different kind of confusing. */
      if (_steerTo === id) {
        const grp = GROUPS.find(g => g.tabs.includes(id));
        if (grp && visibleTabs(grp).includes(id)) {
          activeGroup = grp.id;
          activeTab = id;
        }
        _steerTo = null;
      }
      render();
      const el = document.querySelector('.tab[data-tab="' + id + '"]');
      if (el) { el.classList.add('tab-new'); setTimeout(() => el.classList.remove('tab-new'), 6000); }
      const label = META[id] ? META[id].label : id;
      const parent = grp ? grp.label : '';
      if (typeof UI !== 'undefined' && UI.toast) {
        UI.toast(parent && parent !== 'DECK'
          ? 'NEW — ' + parent + ' ▸ ' + label
          : 'NEW SURFACE — ' + label, 'gold');
      }
    } catch (e) {}
  }

  function visibleTabs(group) {
    return group.tabs.filter(unlocked);
  }

  /* a group is on the bar if it has at least one visible tab; CORE always is */
  function visibleGroups() {
    return GROUPS.filter(g => g.id === 'core' || visibleTabs(g).length > 0);
  }

  /* ------------------------------------------------------------------
     RENDER
     ------------------------------------------------------------------ */
  let activeGroup = 'core';
  let activeTab = 'term';

  /* a group badge is the sum of its tabs' unread counts — mail + phone */
  function groupUnread(grp) {
    let n = 0;
    if (grp.tabs.includes('com') && typeof Story !== 'undefined' && Story.unreadCount) {
      try { n += Story.unreadCount(); } catch (e) {}
    }
    if (grp.tabs.includes('phone') && typeof Phone !== 'undefined' && Phone.unreadTotal) {
      try { n += Phone.unreadTotal(); } catch (e) {}
    }
    return n;
  }

  function groupFor(tab) {
    const g = GROUPS.find(g => g.tabs.includes(tab));
    return g ? g.id : 'core';
  }

  function render() {
    const bar = document.getElementById('tabbar');
    if (!bar) return;
    const groups = visibleGroups();
    if (!groups.find(g => g.id === activeGroup)) activeGroup = 'core';

    const g = groups.find(x => x.id === activeGroup) || groups[0];
    // if the active tab was in another group, follow it
    const tabs = visibleTabs(g);
    if (!tabs.includes(activeTab)) activeTab = tabs[0];

    bar.innerHTML =
      `<div class="grp-row" role="group" aria-label="tab groups">` +
      groups.map(grp => {
        const on = grp.id === activeGroup;
        const unread = groupUnread(grp);
        return `<button class="grp${on ? ' on' : ''}" data-grp="${grp.id}" aria-pressed="${on}">
          <span class="gi">${grp.icon}</span><span class="gl">${grp.label}</span>
          ${unread > 0 ? `<em class="gc alert">${unread}</em>` : ''}
        </button>`;
      }).join('') +
      `</div>` +
      `<div class="rail" role="tablist">` +
      tabs.map(t => `
        <button class="tab${t === activeTab ? ' active' : ''}" data-tab="${t}" role="tab"
                aria-selected="${t === activeTab}">
          <span class="ti">${META[t].icon}</span><span>${META[t].label}</span>
          <em id="${t}-badge" class="badge hidden">0</em>
        </button>`).join('') +
      `</div>`;

    bar.querySelectorAll('[data-grp]').forEach(b => {
      b.onclick = () => {
        activeGroup = b.dataset.grp;
        const first = visibleTabs(GROUPS.find(x => x.id === activeGroup))[0];
        if (typeof AudioSys !== 'undefined' && AudioSys.key) AudioSys.key();
        render();
        if (first) UI.setTab(first);
      };
    });
    bar.querySelectorAll('[data-tab]').forEach(b => {
      b.onclick = () => { activeTab = b.dataset.tab; UI.setTab(activeTab); render(); };
    });
    if (typeof UI !== 'undefined' && UI.refreshBadges) UI.refreshBadges();
  }

  function setActive(tab) {
    activeTab = tab;
    const g = groupFor(tab);
    if (visibleGroups().find(x => x.id === g)) activeGroup = g;
    render();
  }

  /* first time a tab becomes available, say so — discovery should feel earned */
  let lastKnown = null;
  function announce() {
    const now = {};
    GROUPS.forEach(g => g.tabs.forEach(t => { if (unlocked(t)) now[t] = true; }));
    if (lastKnown) {
      Object.keys(now).forEach(t => {
        if (!lastKnown[t]) {
          const m = META[t] || { label: t.toUpperCase() };
          if (typeof UI !== 'undefined' && UI.toast) UI.toast('NEW TAB — ' + m.label, 'gold');
          if (typeof Voice !== 'undefined' && Voice.cardFlip) { try { Voice.cardFlip(); } catch (e) {} }
        }
      });
    }
    lastKnown = now;
  }

  function tickGates() { announce(); render(); }

  return {
    flashUnlock, steerTo, GROUPS, META, RULES, unlocked, visibleTabs, visibleGroups, render, setActive,
    groupFor, tickGates, get activeGroup() { return activeGroup; }, get activeTab() { return activeTab; } };
})();
