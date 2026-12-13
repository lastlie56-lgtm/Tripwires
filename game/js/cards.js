/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v4 — THE DRAW ============ */
/* Three cards, each with a success rate. Pick one: the rate is your odds for
   THIS operation. Win and your affinity with that approach rises permanently
   (the card gets better). Lose and you take a hit, but you learn.
   Affinity is per-card and persists — it is the "it increases, but only for
   that mission or that period" system: the boost shows up on the current run
   and banks a small permanent gain for next time. */

const Cards = (() => {
  const S = {
    affinity: { ghost: 0, brash: 0, luck: 0 },   // 0..50 permanent per-card skill
    uses: { ghost: 0, brash: 0, luck: 0 },
    lastOp: null,          // { card, odds, win, at }
    history: [],
  };

  const CARDS = [
    {
      id: 'ghost', name: 'THE GHOST', glyph: '◈', tint: 'ph',
      tagline: 'slow · silent · patient',
      base: 62,                 // starting success
      blurb: 'Move the way the district forgets you. Nothing burned, nothing loud. The trace stays low and the exit is clean.',
      perWin: 3.5, perLoss: 1.2,
      reward: { xp: 26, skill: 1 },
      risk: { wanted: 0 },
    },
    {
      id: 'brash', name: 'THE BRUTE', glyph: '◆', tint: 'red',
      tagline: 'loud · fast · unforgiving',
      base: 38,
      blurb: 'Slam the door. Every clock is a suggestion. You will leave a mark and someone will remember your face — but you will be gone.',
      perWin: 5.0, perLoss: 2.0,
      reward: { xp: 40, skill: 2 },
      risk: { wanted: 1 },
    },
    {
      id: 'luck', name: 'THE GAMBLE', glyph: '✧', tint: 'amber',
      tagline: 'coin-flip · brutal · glorious',
      base: 18,
      blurb: 'A coin with a nail in it. The odds are terrible until they are not. Win and the story bends toward you; lose and it bends back.',
      perWin: 8.0, perLoss: 2.6,
      reward: { xp: 70, skill: 3, bonus: true },
      risk: { wanted: 2 },
    },
  ];

  function cardById(id) { return CARDS.find(c => c.id === id); }

  /* current odds for a card, with permanent affinity + temporary pride boost */
  function odds(id) {
    const c = cardById(id);
    if (!c) return 0;
    const aff = S.affinity[id] || 0;
    // gear + level nudge too, so progression actually helps
    const lvl = (typeof Progress !== 'undefined') ? Progress.S.level : 1;
    const gear = (typeof Mall !== 'undefined') ? Mall.gearBonus('brute') + Mall.gearBonus('speed') : 0;
    const raw = c.base + aff + lvl * 0.8 + gear * 2;
    return Math.max(3, Math.min(95, Math.round(raw)));
  }

  /* draw one: applies the run, updates affinity, returns a result object */
  function draw(id, context) {
    const c = cardById(id);
    if (!c) return { ok: false, err: 'unknown card' };
    const chance = odds(id);
    const roll = Math.random() * 100;
    const win = roll < chance;

    S.uses[id] = (S.uses[id] || 0) + 1;
    if (win) S.affinity[id] = Math.min(50, (S.affinity[id] || 0) + c.perWin);
    else S.affinity[id] = Math.min(50, (S.affinity[id] || 0) + c.perLoss);

    const result = {
      ok: true, card: id, name: c.name, chance, roll: Math.round(roll), win,
      reward: win ? c.reward : null,
      risk: !win ? c.risk : null,
      context: context || null,
    };
    S.lastOp = Object.assign({ at: Date.now() }, result);
    S.history.unshift(S.lastOp);
    if (S.history.length > 30) S.history.pop();

    if (typeof AudioSys !== 'undefined') {
      AudioSys.cardFlip && AudioSys.cardFlip();
      setTimeout(() => { win ? (AudioSys.success && AudioSys.success()) : (AudioSys.fail && AudioSys.fail()); }, 420);
    }

    if (win && c.reward) {
      if (typeof Progress !== 'undefined') {
        Progress.gainXP(c.reward.xp, c.name + ' success');
        Progress.S.skill = Math.min(50, Progress.S.skill + (c.reward.skill || 0));
      }
    }
    if (!win && c.risk && c.risk.wanted && typeof Progress !== 'undefined') {
      Progress.addWanted(c.risk.wanted);
    }

    // the story hooks a card result into the current chapter
    if (typeof Story !== 'undefined' && Story.onCardDrawn) {
      try { Story.onCardDrawn(result); } catch (e) {}
    }
    return result;
  }

  function serialize() { return JSON.stringify(S); }
  function restore(str) {
    try {
      const d = JSON.parse(str);
      S.affinity = Object.assign({ ghost: 0, brash: 0, luck: 0 }, d.affinity);
      S.uses = Object.assign({ ghost: 0, brash: 0, luck: 0 }, d.uses);
      S.lastOp = d.lastOp || null;
      S.history = d.history || [];
      return true;
    } catch (e) { return false; }
  }

  return { S, CARDS, cardById, odds, draw, serialize, restore };
})();
