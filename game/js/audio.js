/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE — synth audio (no assets, offline) ============ */
const AudioSys = (() => {
  let ctx = null, master, humGain, humFilter, noiseSrc, alarmTimer = null, alarmOn = false;
  let muted = false, started = false;

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  };

  function init() {
    if (ctx) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) { return; }
    master = ctx.createGain(); master.gain.value = .8; master.connect(ctx.destination);
    buildHum();
    muted = store.get('gl_mute') === '1';
    applyMute();
    started = true;
  }
  function resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); }

  function noiseBuf(sec = 1) {
    const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function buildHum() {
    // server-room hum: two detuned saws + filtered noise
    humFilter = ctx.createBiquadFilter(); humFilter.type = 'lowpass'; humFilter.frequency.value = 320; humFilter.Q.value = 2;
    humGain = ctx.createGain(); humGain.gain.value = .045;
    humFilter.connect(humGain); humGain.connect(master);
    [55, 55.7, 82.5].forEach(f => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = f < 60 ? .5 : .18;
      o.connect(g); g.connect(humFilter); o.start();
    });
    noiseSrc = ctx.createBufferSource(); noiseSrc.buffer = noiseBuf(2); noiseSrc.loop = true;
    const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 900; nf.Q.value = .6;
    const ng = ctx.createGain(); ng.gain.value = .012;
    noiseSrc.connect(nf); nf.connect(ng); ng.connect(master); noiseSrc.start();
  }

  function applyMute() {
    if (!ctx) return;
    master.gain.setTargetAtTime(muted ? 0 : .8, ctx.currentTime, .05);
    const btn = document.getElementById('sb-mute');
    if (btn) { btn.textContent = muted ? '♪ OFF' : '♪ ON'; btn.classList.toggle('on', !muted); }
  }
  function toggleMute() {
    muted = !muted;
    store.set('gl_mute', muted ? '1' : '0');
    applyMute();
  }

  function blip(freq = 880, dur = .06, type = 'square', vol = .12, slide = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .02);
  }
  function noiseBurst(dur = .05, vol = .1, freq = 2000) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(.12);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }

  let keyCount = 0;
  function key() {
    if (!ctx || muted) return;
    keyCount++;
    noiseBurst(.022, .05 + Math.random() * .02, 1500 + Math.random() * 1200);
    if (keyCount % 3 === 0) blip(120 + Math.random() * 40, .015, 'sine', .025);
  }
  function enter() { blip(660, .05, 'square', .08, -200); }
  function open() { blip(880, .08, 'sine', .12, 400); setTimeout(() => blip(1320, .1, 'sine', .09, 200), 70); }
  function ping() {
    if (!ctx || muted) return;
    blip(1245, .09, 'sine', .1); setTimeout(() => blip(1660, .12, 'sine', .08), 110);
  }
  function hit() { blip(520 + Math.random() * 200, .045, 'square', .12, 300); noiseBurst(.03, .06, 3000); }
  function miss() { blip(180, .12, 'sawtooth', .12, -90); }
  function root() {
    if (!ctx || muted) return;
    [392, 523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, .12, 'sine', .09), i * 90));
  }
  function success() {
    if (!ctx || muted) return;
    [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => blip(f, .16, 'sine', .08), i * 110));
  }
  function fail() {
    if (!ctx || muted) return;
    blip(160, .3, 'sawtooth', .14, -80);
    setTimeout(() => blip(120, .35, 'sawtooth', .12, -40), 140);
  }
  function deny() { blip(220, .1, 'square', .1, -60); }

  function alarm(level) {
    // level 0..1 → pulse rate of trace warning
    if (!ctx) return;
    if (level <= 0) {
      if (alarmTimer) { clearInterval(alarmTimer); alarmTimer = null; }
      alarmOn = false;
      if (humFilter) humFilter.frequency.setTargetAtTime(320, ctx.currentTime, .3);
      return;
    }
    if (humFilter) humFilter.frequency.setTargetAtTime(320 + level * 700, ctx.currentTime, .2);
    if (alarmOn) return;
    alarmOn = true;
    alarmTimer = setInterval(() => {
      if (!ctx || muted) return;
      blip(880 + Math.random() * 120, .05, 'square', .05);
    }, Math.max(220, 900 - level * 620));
  }

  /* v4 sound design — bundled stinger first, synth fallback, else no-op */
  function v4(name, ...args) {
    if (typeof Samples !== 'undefined' && Samples.play && Samples.play(name)) return;
    if (typeof Voice !== 'undefined' && Voice[name]) { try { Voice[name](...args); } catch (e) {} }
  }
  const cash = (...a) => v4('cash', ...a);
  const siren = (...a) => v4('siren', ...a);
  const door = (...a) => v4('door', ...a);
  const eat = (...a) => v4('eat', ...a);
  const levelUp = (...a) => v4('levelUp', ...a);
  const cardFlip = (...a) => v4('cardFlip', ...a);

  /* ---- v5: the tension director needs the shared context and a few voices
     that scale, rather than a second AudioContext fighting this one ---- */
  function ctxForTension() { return ctx; }

  function heartbeat(intensity) {
    if (!ctx || muted) return;
    const v = Math.max(.05, Math.min(1, intensity || .6));
    /* lub-dub: two thumps, the second softer, both pitched by intensity */
    const thump = (when, amp, f0) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f0, ctx.currentTime + when);
      o.frequency.exponentialRampToValueAtTime(f0 * .55, ctx.currentTime + when + .14);
      g.gain.setValueAtTime(0, ctx.currentTime + when);
      g.gain.linearRampToValueAtTime(amp, ctx.currentTime + when + .012);
      g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + when + .2);
      o.connect(g); g.connect(master);
      o.start(ctx.currentTime + when); o.stop(ctx.currentTime + when + .24);
    };
    thump(0, .10 * v, 62);
    thump(.16, .06 * v, 56);
  }

  /* a breath of noise — used when tension drops, so relief is audible */
  function exhale() {
    if (!ctx || muted) return;
    noiseBurst(.9, .035, 700);
  }

  return { init, resume, toggleMute, key, enter, open, ping, hit, miss, root, success, fail, deny, alarm,
    cash, siren, door, eat, levelUp, cardFlip,
    ctxForTension, heartbeat, exhale,
    isMuted: () => muted };
})();
