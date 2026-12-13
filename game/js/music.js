/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v4 — MUSIC DIRECTOR ============ */
/* The v4 build ships a real instrumental soundtrack: 14 beds, ~22 minutes,
   synthesised from scratch (no samples, no licences) at 24 kHz stereo.

   Music is part of the faction identity:
     attacker -> cold detuned drones, sub pulses, digital chatter
     catcher  -> warm analogue pads, slow bells, room tone

   Behaviour rules that matter:
     - never start until the player has interacted (browser autoplay law)
     - duck hard under phone calls so the voice engine is always audible
     - survive tab switches and app backgrounding without leaking handles
     - one <audio> element at a time; crossfade on faction change
     - the STINGERS (success/fail/level) are played through the same bus so
       their volume follows the music slider. */

const Music = (() => {
  const KEY = 'gl_music_v4';
  const DIR = 'assets/audio/';

  const ATTACKER = ['att_01_foundry', 'att_02_coldline', 'att_03_substation',
    'att_04_nightsoil', 'att_05_ghostwork', 'att_06_nightshift'];
  const CATCHER = ['cat_01_slowwire', 'cat_02_lantern', 'cat_03_thestreet',
    'cat_04_sablepost', 'cat_05_quietwire', 'cat_06_wardroom'];

  let el = null;              // current <audio>
  let el2 = null;             // crossfade partner
  let started = false;
  let enabled = true;
  let vol = 0.35;             // master music volume 0..1
  let duckUntil = 0;
  let listing = [];           // current playlist
  let lastIdx = -1;
  let missing = false;        // assets absent (PWA-light build) -> give up quietly
  let tension = 0;            // 0..1 written by the tension director
  let tapeStopped = false;

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (typeof d.enabled === 'boolean') enabled = d.enabled;
      if (typeof d.vol === 'number') vol = d.vol;
    } catch (e) {}
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ enabled, vol })); } catch (e) {}
  }
  load();

  function makeEl() {
    const a = new Audio();
    a.preload = 'auto';
    a.loop = false;
    a.volume = 0;
    a.addEventListener('ended', next);
    a.addEventListener('error', () => {
      // first failure means the soundtrack is not in this build (light PWA
      // package). Mark it once and stay quiet from then on.
      if (!missing) {
        missing = true;
        console.info('[ghostline] soundtrack assets not bundled in this package');
      }
      started = false;
      try { a.pause(); } catch (e) {}
    });
    return a;
  }

  function ensure() {
    if (!el) el = makeEl();
  }

  function pagePlaylist() {
    const fac = (typeof Story !== 'undefined' && Story.state && Story.state.faction) ? Story.state.faction : 'attacker';
    return fac === 'catcher' ? CATCHER : ATTACKER;
  }

  function shuffleWithoutRepeat(list) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    if (out.length > 1 && out[0] === list[lastIdx]) out.push(out.shift());
    return out;
  }

  function playTrack(name, fadeIn = 2.0) {
    if (missing) return;
    ensure();
    const src = DIR + name + '.wav';
    if (el.src && el.src.endsWith(src) && !el.paused) return;
    el.pause();
    el.src = src;
    el.volume = 0;
    const target = vol * 0.55;
    const p = el.play();
    if (p && p.catch) p.catch(() => { /* autoplay blocked; resume() retries */ });
    let t0 = performance.now();
    const fade = () => {
      const k = Math.min(1, (performance.now() - t0) / (fadeIn * 1000));
      el.volume = target * k;
      if (k < 1) requestAnimationFrame(fade);
    };
    requestAnimationFrame(fade);
  }

  function next() {
    if (!listing.length) listing = shuffleWithoutRepeat(pagePlaylist());
    if (!listing.length) return;
    const name = listing.shift();
    lastIdx = name;
    playTrack(name);
  }

  function start() {
    if (!enabled || missing) return;
    if (started) return;
    started = true;
    listing = shuffleWithoutRepeat(pagePlaylist());
    next();
  }

  /* stop the bed while a call is on the wire, bring it back after */
  function duck(seconds) {
    duckUntil = performance.now() + (seconds || 20) * 1000;
    ensureVolume();
  }
  function ensureVolume() {
    if (!el) return;
    const ducked = performance.now() < duckUntil;
    /* tension buries the bed: at 1.0 the music sits at 38% of its normal level
       so the drone and the heartbeat have room to be the loudest things */
    const depth = 1 - tension * 0.62;
    const base = vol * 0.55 * depth;
    const target = enabled && !ducked ? base : (enabled ? base * 0.18 : 0);
    el.volume = tapeStopped ? target * 0.25 : target;
    if (el2) el2.volume = target * 0.7;
  }

  /* the tension director writes here; it is deliberately a plain setter so
     Music never has to know what "tension" means */
  function setTension(v) {
    const nv = Math.max(0, Math.min(1, Number(v) || 0));
    if (Math.abs(nv - tension) < 0.03) return;
    tension = nv;
    ensureVolume();
  }

  /* a hard, short drop in the bed — used when the bureau pulls up beside you */
  function tapeStop(ms = 900) {
    if (!el) return;
    tapeStopped = true;
    let t0 = performance.now();
    const startVol = el.volume;
    const startRate = el.playbackRate;
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      try {
        el.volume = startVol * (1 - k);
        el.playbackRate = Math.max(0.6, startRate * (1 - k * 0.45));
      } catch (e) {}
      if (k < 1) requestAnimationFrame(step);
      else {
        tapeStopped = false;
        try { el.playbackRate = 1; } catch (e) {}
        ensureVolume();
      }
    };
    requestAnimationFrame(step);
  }

  /* faction switch: crossfade out, swap playlist, fade in */
  function setFaction(fac) {
    listing = shuffleWithoutRepeat(fac === 'catcher' ? CATCHER : ATTACKER);
    if (!started) return;
    if (el) {
      const old = el;
      let t0 = performance.now();
      const fadeOut = () => {
        const k = 1 - Math.min(1, (performance.now() - t0) / 1200);
        old.volume = vol * 0.55 * Math.max(0, k);
        if (k > 0) requestAnimationFrame(fadeOut);
        else { try { old.pause(); } catch (e) {} }
      };
      requestAnimationFrame(fadeOut);
    }
    setTimeout(next, 1000);
  }

  function setEnabled(b) {
    enabled = !!b;
    save();
    if (!enabled) { if (el) el.pause(); }
    else if (started) { start(); if (el && el.src) { const p = el.play(); if (p && p.catch) p.catch(() => {}); } }
    ensureVolume();
  }
  function isEnabled() { return enabled; }
  function setVolume(v) { vol = Math.max(0, Math.min(1, v)); save(); ensureVolume(); }
  function getVolume() { return vol; }

  /* keep duck state fresh on a timer — cheap, no render loop dependency */
  setInterval(() => { if (started) ensureVolume(); }, 700);

  /* Autoplay safety net: mobile browsers pause detached <audio> handles when
     the gesture context expires (app backgrounded, sheet opened, etc). Any
     later tap resumes it. This never forces sound on a user who disabled it. */
  function resume() {
    if (!enabled || !started || !el) return;
    if (el.paused && el.src) { const p = el.play(); if (p && p.catch) p.catch(() => {}); }
  }
  document.addEventListener('pointerdown', resume, true);
  document.addEventListener('keydown', resume, true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(resume, 250); });

  /* honest introspection — the <audio> handles are intentionally detached
     from the DOM, so nothing else can inspect them without this. */
  function nowPlaying() {
    if (!el) return null;
    return {
      track: (el.src || '').split('/').pop().replace('.wav', ''),
      paused: el.paused,
      t: +el.currentTime.toFixed(1),
      dur: (isFinite(el.duration) ? +el.duration.toFixed(0) : 0),
      vol: +el.volume.toFixed(3),
      ducked: performance.now() < duckUntil,
    };
  }

  return {
    start, next, duck, resume, setFaction, setEnabled, isEnabled, setVolume, getVolume, nowPlaying,
    setTension, tapeStop, get tension() { return tension; },
    state: { get started() { return started; }, get missing() { return missing; } },
    tracks: { ATTACKER, CATCHER }, DIR,
  };
})();
