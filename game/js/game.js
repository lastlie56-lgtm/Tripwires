/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v3 — Game controller ============ */
/* Owns the one-time tutorial-then-faction flow, faction identity, per-faction
   campaign entry, and the v3 event pumps (Events.tick, wire hooks).
   Everything else stays modular: Net, Story, Campaign, Phone, Wire, Events. */

const Game = (() => {
  const S = {
    tutorialDone: false,
    chosen: null,        // 'attacker' | 'catcher'
    started: false,
  };

  /* ---------- tutorial (runs automatically on first open) ---------- */
  function needsTutorial() {
    if (S.tutorialDone) return false;
    try {
      const stored = localStorage.getItem('gl_tutorial_v3') === 'done';
      if (stored) S.tutorialDone = true;   // keep state and storage in sync
      return !stored;
    } catch (e) { return true; }
  }
  function markTutorialDone() {
    S.tutorialDone = true;
    try { localStorage.setItem('gl_tutorial_v3', 'done'); } catch (e) {}
  }

  function startTutorial(onFinish) {
    // tutorial runs on a clean practice network (modes.js machinery)
    Modes.buildTutorialNetwork();
    UI.toast('PRACTICE NETWORK — every command explained. no trace.', 'gold');
    const check = setInterval(() => {
      if (Modes.tutorial && Modes.tutorial.done) {
        clearInterval(check);
        markTutorialDone();
        setTimeout(() => { if (onFinish) onFinish(); }, 900);
      }
    }, 700);
    // safety valve: after 12 minutes, allow skip
    setTimeout(() => {
      clearInterval(check);
      if (!S.tutorialDone) {
        markTutorialDone();
        UI.toast('practice complete — choose your side.', 'gold');
        if (onFinish) onFinish();
      }
    }, 12 * 60 * 1000);
  }

  /* ---------- v6 first launch: rook teaches, then the side ---------- */
  function runFirstLaunch() {
    if (typeof Rook !== 'undefined' && Rook.startTutorial) {
      Rook.startTutorial(() => {});
      return;
    }
    // fallback: the old practice network
    startTutorial(() => showFactionPicker(f => beginCampaign(f)));
  }

  /* resuming a save should not replay the banner or re-pick a side */
  function resumeQuiet() {
    S.started = true;
    const f = faction();
    if (f) { S.chosen = f; try { Faction.apply(f); } catch (e) {} }
  }

  /* ---------- faction choice ---------- */
  function showFactionPicker(onPick) {
    const el = document.getElementById('faction-pick');
    if (!el) return onPick('attacker');
    el.classList.remove('hidden');
    el.querySelectorAll('.faction-card').forEach(card => {
      card.onclick = () => {
        const f = card.dataset.faction;
        AudioSys.success();
        el.classList.add('hidden');
        onPick(f);
      };
    });
    const skip = el.querySelector('#fp-skip');
    if (skip) skip.onclick = () => {
      el.classList.add('hidden');
      UI.toast('ATTACKER — you can switch sides after the campaign', 'gold');
      onPick('attacker');
    };
  }

  function beginCampaign(faction) {
    S.chosen = faction;
    S.started = true;
    Faction.apply(faction);
    Campaign.choose(faction);
    // identity touches
    const brand = document.getElementById('sb-brand');
    if (brand) brand.textContent = 'GHOSTLINE';
    document.getElementById('sb-tag').textContent = Faction.IDENTITY[faction].tagline;
    UI.toast(faction === 'catcher' ? 'DISTRICT BUREAU — you are sworn in.' : 'DECK ONLINE — take the night.', 'gold');
    // repaint the banner now that the modal is gone and the log is fresh
    if (typeof Term !== 'undefined' && Term.banner && typeof UI !== 'undefined' && UI.clear) {
      try { UI.clear(); Term.banner(); UI.setNode(); } catch (e) {}
    }
    try { localStorage.setItem('gl_faction_v3', faction); } catch (e) {}
    try { localStorage.setItem('gl_v3_started', '1'); } catch (e) {}
  }

  function faction() { return S.chosen || Campaign.faction(); }

  /* ---------- boot decision ---------- */
  function afterConsent() {
    const savedFaction = (() => { try { return localStorage.getItem('gl_faction_v3'); } catch (e) { return null; } })();
    const started = (() => { try { return localStorage.getItem('gl_v3_started') === '1'; } catch (e) { return false; } })();
    if (started && savedFaction) {
      // resume direct
      beginCampaign(savedFaction);
      Main.startSession(true);
      return;
    }
    if (needsTutorial()) {
      /* The picker comes FIRST. The practice session is optional and lives on
         the DECK as a card, so a player is never forced through a tutorial to
         reach the campaign they came for. */
      Main.startSession(false);
      showFactionPicker(f => {
        beginCampaign(f);
        UI.print('');
        UI.printHtml('<span class="head">── the deck accepts you ──</span>', '');
        UI.print(f === 'catcher' ? 'You are the catcher tonight. Protect the district. Notice the ones who do not ask for permission.' : 'You are the attacker tonight. Take the deck. Open the doors.', 'dim');
        UI.print('Chapter one is live on JOBS. The PHONE holds your contacts.', 'dim');
        UI.print('New to the deck? run  practice  any time — it explains every command on a safe network.', 'dim');
        UI.print('');
      });
    } else {
      Main.startSession(false);
      showFactionPicker(f => {
        beginCampaign(f);
        UI.print('');
        UI.printHtml('<span class="head">── the deck accepts you ──</span>', '');
        UI.print('Chapter one is live on JOBS. Your contacts are on the PHONE tab.', 'dim');
        UI.print('');
      });
    }
  }

  /* ---------- per-tick pump ---------- */
  function tick(dt) {
    if (!S.started) return;
    Events.tick(dt);
    // wave end → story hook
    if (S.chosen === 'catcher' && !Events.state.wave && Story.state.flags.incomingAttacks > 0) {
      // if all intrusions resolved by events, count them as survived
      const left = Story.state.flags.incomingAttacks || 0;
      if (left === 0 && Story.isTaskOpen('c03_wave')) Campaign.waveSurvived();
    }
  }

  function serialize() {
    return JSON.stringify({ tutorialDone: S.tutorialDone, chosen: S.chosen, started: S.started });
  }
  function restore(str) {
    try {
      const d = JSON.parse(str);
      S.tutorialDone = !!d.tutorialDone;
      S.chosen = d.chosen || null;
      S.started = !!d.started;
      if (S.chosen) Faction.apply(S.chosen);
      return true;
    } catch (e) { return false; }
  }

  return {
    runFirstLaunch, resumeQuiet,
    state: S, needsTutorial, markTutorialDone, startTutorial,
    showFactionPicker, beginCampaign, faction, afterConsent, tick,
    serialize, restore,
  };
})();
