/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v4 — VOICE ENGINE ============ */
/* Formant speech synthesis. No audio files — every voice is generated from
   oscillator + filter math, so the whole cast costs a few KB.
   Each contact gets a profile: pitch, rate, breath, formant shift.
   The result is "radio voice" — a believable human cadence and timbre that
   emotes with the written line the player is reading. */

const Voice = (() => {
  let ctx = null, master = null;
  let speaking = false, queue = [], cursor = 0;
  const state = { enabled: true, volume: .9, current: null };

  /* ---------- voice profiles ---------- */
  const PROFILES = {
    rook:    { f0: 88,  rate: 9.2, jitter: .5,  breath: .012, formantShift: .86, timbre: 'machine' },
    mara:    { f0: 196, rate: 12.4, jitter: 2.4, breath: .028, formantShift: 1.08, timbre: 'warm' },
    ferryman:{ f0: 104, rate: 8.1, jitter: 3.1, breath: .05,  formantShift: .92, timbre: 'gravel' },
    quill:   { f0: 168, rate: 7.4, jitter: 1.2, breath: .07,  formantShift: 1.0,  timbre: 'whisper' },
    dispatch:{ f0: 132, rate: 11.0, jitter: 1.0, breath: .015, formantShift: .95, timbre: 'radio' },
    default: { f0: 140, rate: 10.5, jitter: 1.6, breath: .02,  formantShift: 1.0,  timbre: 'neutral' },
  };

  /* vowel formant table (F1,F2,F3) */
  const VOWELS = {
    a: [800, 1200, 2500], e: [400, 2000, 2550], i: [300, 2300, 3000],
    o: [450, 800, 2830], u: [350, 700, 2500], y: [320, 2100, 2800],
    ' ': [0, 0, 0],
  };
  const CONSONANT_VOWEL = { a: 'a', e: 'e', i: 'i', o: 'o', u: 'u', y: 'i' };

  function init() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = state.volume;
      // light room tone so voices sit in a space
      const conv = ctx.createGain(); conv.gain.value = .18;
      master.connect(ctx.destination);
      master.connect(conv);
      state.enabled = localStorage.getItem('gl_voice') !== '0';
      return true;
    } catch (e) { return false; }
  }
  function resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); }
  function setEnabled(v) {
    state.enabled = !!v;
    try { localStorage.setItem('gl_voice', v ? '1' : '0'); } catch (e) {}
    if (!v) stop();
  }
  function isEnabled() { return state.enabled && !!state.enabled; }

  /* ---------- one syllable ---------- */
  function syllable(ch, prof, t0, dur) {
    if (!ctx) return;
    const v = CONSONANT_VOWEL[ch.toLowerCase()] || 'e';
    const F = VOWELS[v];
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(master);

    // glottal source
    const osc = ctx.createOscillator();
    osc.type = prof.timbre === 'machine' ? 'sawtooth' : 'sawtooth';
    const p0 = prof.f0 * (1 + (Math.random() - .5) * prof.jitter * .02);
    osc.frequency.setValueAtTime(p0, t0);
    // gentle pitch contour down through the syllable
    osc.frequency.linearRampToValueAtTime(p0 * (0.96 + Math.random() * .04), t0 + dur);

    // breath noise
    const n = ctx.createBufferSource();
    const nb = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dur)), ctx.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * .4;
    n.buffer = nb;
    const ng = ctx.createGain(); ng.gain.value = prof.breath;
    n.connect(ng); ng.connect(g);

    // three formant filters in parallel
    const sh = prof.formantShift;
    [F[0], F[1], F[2]].forEach((f, i) => {
      if (f === 0) return;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f * sh;
      bp.Q.value = i === 0 ? 6 : i === 1 ? 9 : 12;
      const fg = ctx.createGain(); fg.gain.value = i === 0 ? .5 : i === 1 ? .3 : .13;
      osc.connect(bp); n.connect(bp);
      bp.connect(fg); fg.connect(g);
    });

    // envelope — attack, hold, release
    const peak = .28 + Math.random() * .12;
    g.gain.linearRampToValueAtTime(peak, t0 + Math.min(.03, dur * .3));
    g.gain.setValueAtTime(peak, t0 + dur * .6);
    g.gain.exponentialRampToValueAtTime(.001, t0 + dur);

    osc.start(t0); osc.stop(t0 + dur + .02);
    n.start(t0); n.stop(t0 + dur + .02);
  }

  /* ==================================================================
     v6 · REAL VOICES
     The formant synth is a fallback: it reads as a machine on purpose, and
     that is right for ROOK. But the user asked for actual voices, and every
     platform we ship on has a real speech engine. So:

       1. if speechSynthesis has a voice in the right language, use it, with
          per-character pitch/rate mapping so six people sound like six
          people rather than one robot with knobs;
       2. if not (no voices, muted, or the engine is flaky), fall back to the
          formant synth, which needs no assets and always works.

     Speech is queued and cancelled as a unit so a new line never overlaps an
     old one, and onDone always fires exactly once either way.
     ================================================================== */
  let ttsVoice = null, ttsTried = false;

  /* map our profiles onto speech-engine parameters. The engines want
     rate 0.1-10 and pitch 0-2, which are normalised units, not Hz. */
  const TTS_PROFILE = {
    rook:     { rate: 0.86, pitch: 0.55, volume: 0.95 },  // low, deliberate
    mara:     { rate: 1.06, pitch: 1.22, volume: 1.0 },   // quick, bright
    ferryman: { rate: 0.78, pitch: 0.45, volume: 0.9 },   // slow, gravelled
    quill:    { rate: 0.94, pitch: 1.05, volume: 0.8 },   // quiet
    dispatch: { rate: 1.14, pitch: 0.92, volume: 1.0 },   // clipped radio
    default:  { rate: 1.0,  pitch: 1.0,  volume: 1.0 },
  };

  function pickVoice() {
    if (ttsTried) return ttsVoice;
    ttsTried = true;
    try {
      const list = window.speechSynthesis.getVoices() || [];
      if (!list.length) return (ttsVoice = null);
      // prefer an English voice; then prefer one that is not the default
      // novelty voice, which some Android builds install first
      const en = list.filter(v => /^en/i.test(v.lang));
      const pool = en.length ? en : list;
      ttsVoice = pool.find(v => v.localService) || pool[0];
    } catch (e) { ttsVoice = null; }
    return ttsVoice;
  }

  function speakTTS(text, contactId, onDone) {
    try {
      const synth = window.speechSynthesis;
      if (!synth || typeof window.SpeechSynthesisUtterance !== 'function') return false;
      const v = pickVoice();
      if (!v) return false;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(String(text).slice(0, 600));
      u.voice = v;
      u.lang = v.lang || 'en';
      const p = TTS_PROFILE[contactId] || TTS_PROFILE.default;
      u.rate = p.rate; u.pitch = p.pitch; u.volume = p.volume;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        speaking = false;
        state.current = null;
        if (onDone) onDone();
      };
      u.onend = finish;
      u.onerror = finish;
      // some engines never fire onend; a watchdog keeps the flow moving
      const words = String(text).split(/\s+/).length;
      const guard = setTimeout(finish, Math.min(45000, 700 + words * 420));
      queue.push(guard);
      speaking = true;
      state.current = contactId;
      synth.speak(u);
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ---------- a line ---------- */
  function speak(text, contactId, onDone) {
    if (!init()) return false;
    if (!state.enabled) { if (onDone) setTimeout(onDone, 120); return false; }
    /* real voices first; the formant synth only if there is no engine */
    if (window.speechSynthesis && pickVoice()) {
      if (speakTTS(text, contactId, onDone)) return true;
    }
    if (!state.enabled) { if (onDone) setTimeout(onDone, 120); return false; }
    resume();
    stop();
    const prof = PROFILES[contactId] || PROFILES.default;
    // text → syllable timing
    const clean = String(text).replace(/[^a-zA-Z .,!?'-]/g, '').slice(0, 240);
    const words = clean.split(/\s+/).filter(Boolean);
    let t = ctx.currentTime + .06;
    const base = 1 / prof.rate; // seconds per syllable-ish
    words.forEach((w, wi) => {
      const syls = Math.max(1, Math.min(4, Math.ceil(w.replace(/[^aeiouy]/gi, '').length || 1)));
      for (let s = 0; s < syls; s++) {
        const ch = w[Math.floor(s * w.length / syls)] || 'e';
        const d = base * (0.75 + Math.random() * .5);
        syllable(ch, prof, t, d);
        t += d;
      }
      // word gap; longer at punctuation
      const punct = /[,.;!?]$/.test(w);
      t += punct ? base * 2.6 : base * .55;
    });
    speaking = true;
    state.current = contactId;
    const totalMs = (t - ctx.currentTime) * 1000 + 120;
    queue.push(setTimeout(() => { speaking = false; state.current = null; if (onDone) onDone(); }, totalMs));
    return true;
  }

  function stop() {
    queue.forEach(id => clearTimeout(id));
    queue = [];
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
    speaking = false;
  }

  /* ---------- sound design extras (v4) ---------- */
  function cash() {
    if (!init() || !state.enabled) return;
    // coin ring: two bright pings
    [1046, 1318].forEach((f, i) => {
      const t = ctx.currentTime + i * .07;
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = 0;
      o.connect(g); g.connect(master);
      g.gain.linearRampToValueAtTime(.16, t + .01);
      g.gain.exponentialRampToValueAtTime(.001, t + .35);
      o.start(t); o.stop(t + .4);
    });
  }
  function siren(dur = 1.6) {
    if (!init() || !state.enabled) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'square';
    const g = ctx.createGain(); g.gain.value = 0;
    o.connect(g); g.connect(master);
    for (let i = 0; i < Math.floor(dur / .5); i++) {
      o.frequency.setValueAtTime(660, t + i * .5);
      o.frequency.linearRampToValueAtTime(880, t + i * .5 + .25);
      o.frequency.linearRampToValueAtTime(660, t + i * .5 + .5);
    }
    g.gain.linearRampToValueAtTime(.14, t + .05);
    g.gain.setValueAtTime(.14, t + dur - .2);
    g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.start(t); o.stop(t + dur + .05);
  }
  function door() {
    if (!init() || !state.enabled) return;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    const b = ctx.createBuffer(1, ctx.sampleRate * .25, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 5) * .7;
    n.buffer = b;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
    const g = ctx.createGain(); g.gain.value = .22;
    n.connect(f); f.connect(g); g.connect(master); n.start(t);
    // thunk
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 90;
    const og = ctx.createGain(); og.gain.value = 0;
    o.connect(og); og.connect(master);
    og.gain.linearRampToValueAtTime(.32, t + .01);
    og.gain.exponentialRampToValueAtTime(.001, t + .22);
    o.start(t); o.stop(t + .25);
  }
  function eat() {
    if (!init() || !state.enabled) return;
    // three crunchy low thumps
    [0, .16, .3].forEach((d, i) => {
      const t = ctx.currentTime + d;
      const n = ctx.createBufferSource();
      const b = ctx.createBuffer(1, ctx.sampleRate * .08, ctx.sampleRate);
      const ch = b.getChannelData(0);
      for (let k = 0; k < ch.length; k++) ch[k] = (Math.random() * 2 - 1) * (.6 - i * .12);
      n.buffer = b;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400 + i * 300; f.Q.value = 1.2;
      const g = ctx.createGain(); g.gain.value = .12;
      n.connect(f); f.connect(g); g.connect(master);
      n.start(t);
    });
  }
  function levelUp() {
    if (!init() || !state.enabled) return;
    [440, 554, 659, 880].forEach((f, i) => {
      const t = ctx.currentTime + i * .09;
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = 0;
      o.connect(g); g.connect(master);
      g.gain.linearRampToValueAtTime(.14, t + .015);
      g.gain.exponentialRampToValueAtTime(.001, t + .4);
      o.start(t); o.stop(t + .45);
    });
  }
  function cardFlip() {
    if (!init() || !state.enabled) return;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    const b = ctx.createBuffer(1, ctx.sampleRate * .06, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * .5;
    n.buffer = b;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2200;
    const g = ctx.createGain(); g.gain.value = .1;
    n.connect(f); f.connect(g); g.connect(master); n.start(t);
  }

  // Chrome fires voiceschanged after first paint; re-arm the picker then
  try {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = () => { ttsTried = false; pickVoice(); };
    }
  } catch (e) {}

  return { init, resume, speak, stop, setEnabled, isEnabled,
    voiceName: () => (pickVoice() ? pickVoice().name : 'formant synth'),
    cash, siren, door, eat, levelUp, cardFlip,
    PROFILES, state,
    isSpeaking: () => speaking };
})();
