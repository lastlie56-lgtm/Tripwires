/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v4 — STINGER BUS (bundled sfx) ============ */
/* Voice.js synthesises its stingers live, which is great for the tiny PWA
   build but thin in the ears. The full build ships recorded-quality WAVs
   for the six headline stingers. This router plays the file when the build
   includes it and silently falls back to the synth when it doesn't, so the
   same code runs in the 1 MB web build and the 130 MB app build. */

const Samples = (() => {
  const DIR = 'assets/audio/';
  const MAP = {
    cash: 'sfx_cash',
    door: 'sfx_door',
    siren: 'sfx_siren',
    eat: 'sfx_eat',
    levelUp: 'sfx_levelup',
    cardFlip: 'sfx_cardflip',
  };

  let available = null;      // null = unknown, true/false after first probe
  const cache = {};          // name -> HTMLAudioElement (reused, no leaks)
  let vol = 0.6;

  function probe() {
    if (available !== null) return Promise.resolve(available);
    return new Promise(res => {
      const a = new Audio();
      a.addEventListener('canplaythrough', () => { available = true; res(true); }, { once: true });
      a.addEventListener('error', () => { available = false; res(false); }, { once: true });
      a.preload = 'auto';
      a.src = DIR + MAP.cash + '.wav';
      setTimeout(() => { if (available === null) { available = true; res(true); } }, 1200);
    });
  }

  function play(name) {
    if (!MAP[name]) return false;
    if (available === false) return false;
    let a = cache[name];
    if (!a) {
      a = cache[name] = new Audio(DIR + MAP[name] + '.wav');
      a.preload = 'auto';
      a.addEventListener('error', () => { available = false; });
    }
    try {
      a.currentTime = 0;
      a.volume = vol;
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
      return true;
    } catch (e) { return false; }
  }

  function setVolume(v) { vol = Math.max(0, Math.min(1, v)); }

  return { probe, play, setVolume, MAP, state: { get available() { return available; } } };
})();
