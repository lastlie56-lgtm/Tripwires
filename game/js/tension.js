/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v5 — TENSION DIRECTOR ============ */
/* The district should sound worse the worse things get, without ever needing
   a new asset. This sits between the game state and the two audio systems:

     Music  -> picks the bed, sets the volume floor, adds a tape-stop when you
               are pulled over
     AudioSys -> a continuous dread drone, heartbeat, and breathing room tone
                that all scale with one number

   The number is Street.tension():
       0.0  nothing has happened yet, the city is background noise
       0.5  you are being watched, the soundtrack thins and the sub creeps in
       1.0  the walls are closing, the drone is the loudest thing in the mix

   Rules that matter:
     - never ramp faster than 3 s; a jump-scare is a bug, not tension
     - when tension falls, come down slowly (relief should feel earned)
     - respect the mute switch absolutely
     - nothing here creates a new AudioContext
*/

const Tension = (() => {
  const ctxInfo = { value: 0 };      // smoothed
  let target = 0;
  let lastMusicVol = null;
  let drone = null, droneGain = null, droneFilter = null;
  let heart = null, heartTimer = null;
  let breath = null, breathGain = null;
  let battle = 0;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function audio() {
    /* AudioSys owns the context; ask it politely rather than making our own */
    if (typeof AudioSys === 'undefined' || !AudioSys.ctxForTension) return null;
    return AudioSys.ctxForTension();
  }

  /* ------------------------------------------------------------------
     build the continuous layers once
     ------------------------------------------------------------------ */
  function ensureNodes() {
    const ctx = audio();
    if (!ctx || drone) return;

    /* sub drone: two sines an octave apart, lowpassed, always present once
       tension passes 0.15 */
    droneGain = ctx.createGain();
    droneGain.gain.value = 0;
    droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 180;
    droneFilter.Q.value = 1.2;
    droneFilter.connect(droneGain);
    droneGain.connect(ctx.destination);

    const o1 = ctx.createOscillator();
    o1.type = 'sine'; o1.frequency.value = 41;
    const o2 = ctx.createOscillator();
    o2.type = 'sine'; o2.frequency.value = 61.5;
    const g1 = ctx.createGain(); g1.gain.value = .5;
    const g2 = ctx.createGain(); g2.gain.value = .22;
    o1.connect(g1); g1.connect(droneFilter);
    o2.connect(g2); g2.connect(droneFilter);
    o1.start(); o2.start();
    drone = { o1, o2 };

    /* room tone: filtered noise that swells when tense, so silence has weight */
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * .5;
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 320; bp.Q.value = .4;
    breathGain = ctx.createGain(); breathGain.gain.value = 0;
    src.connect(bp); bp.connect(breathGain); breathGain.connect(ctx.destination);
    src.start();
    breath = src;
  }

  /* heartbeat — only above 0.55, rate scales */
  function keepHeartbeat() {
    const wanted = ctxInfo.value > .55;
    if (wanted && !heartTimer) {
      const beat = () => {
        if (ctxInfo.value <= .55) { clearInterval(heartTimer); heartTimer = null; return; }
        if (typeof AudioSys !== 'undefined' && AudioSys.heartbeat) {
          try { AudioSys.heartbeat(ctxInfo.value); } catch (e) {}
        }
      };
      beat();
      heartTimer = setInterval(beat, Math.max(560, 1500 - ctxInfo.value * 900));
    }
  }

  /* ------------------------------------------------------------------
     the frame loop — smooth the number, push it into everything
     ------------------------------------------------------------------ */
  function apply() {
    const ctx = audio();
    const v = ctxInfo.value;

    if (ctx && !drone) ensureNodes();

    if (droneGain && ctx) {
      /* drone: silent below 0.12, then quadratic so it sneaks up */
      const dg = v < .12 ? 0 : Math.pow((v - .12) / .88, 2) * .16;
      droneGain.gain.setTargetAtTime(dg, ctx.currentTime, .9);
      if (droneFilter) {
        droneFilter.frequency.setTargetAtTime(140 + v * 420, ctx.currentTime, .9);
      }
      if (drone) {
        /* a slow detune beat between the two sines makes it uneasy */
        drone.o1.detune.setTargetAtTime(-v * 22, ctx.currentTime, 1.2);
        drone.o2.detune.setTargetAtTime(v * 18, ctx.currentTime, 1.6);
      }
    }
    if (breathGain && ctx) {
      breathGain.gain.setTargetAtTime(v * .012, ctx.currentTime, 1.4);
    }

    /* music: pull the bed down as tension climbs so the drone has room, but
       never all the way — the soundtrack should feel buried, not gone */
    if (typeof Music !== 'undefined' && Music.setTension) {
      try { Music.setTension(v); } catch (e) {}
    }

    keepHeartbeat();
  }

  let raf = 0, lastT = 0;
  function loop(t) {
    const dt = lastT ? Math.min(.25, (t - lastT) / 1000) : .016;
    lastT = t;
    /* asymmetric smoothing: up in ~2.5 s, down in ~9 s */
    const k = target > ctxInfo.value ? 1 - Math.pow(.0001, dt / 2.5) : 1 - Math.pow(.11, dt / 9);
    ctxInfo.value += (target - ctxInfo.value) * k;
    if (Math.abs(target - ctxInfo.value) < .002) ctxInfo.value = target;
    apply();
    raf = requestAnimationFrame(loop);
  }

  /* ------------------------------------------------------------------
     public
     ------------------------------------------------------------------ */
  function set(v) {
    target = clamp(Number(v) || 0, 0, 1);
  }

  /** call once a session starts */
  function start() {
    if (!raf) { lastT = 0; raf = requestAnimationFrame(loop); }
  }

  function stop() {
    cancelAnimationFrame(raf); raf = 0;
  }

  /** re-read the world and set the target in one go */
  function poll() {
    let t = 0;
    if (typeof Street !== 'undefined' && Street.tension) {
      try { t = Street.tension(); } catch (e) {}
    }
    /* the trace alarm during an active intrusion is its own kind of pressure */
    if (typeof Net !== 'undefined' && Net.S && Net.S.current) {
      t = Math.max(t, (Net.S.trace || 0) / 100);
    }
    if (typeof Progress !== 'undefined' && Progress.S && Progress.S.wanted >= 4) {
      t = Math.max(t, .8);
    }
    set(t);
    return t;
  }

  /** one-shot: the moment the bureau looks at you */
  function sting() {
    if (typeof AudioSys === 'undefined') return;
    try { AudioSys.fail(); } catch (e) {}
    set(Math.min(1, target + .25));
  }

  /** temporary extra pressure that decays back (a raid nearby, a siren) */
  function bump(amount, seconds = 6) {
    const was = target;
    set(Math.min(1, target + (amount || .2)));
    setTimeout(() => set(was), seconds * 1000);
  }

  /* keep the target fresh cheaply; the smoothing does the rest */
  setInterval(poll, 1500);

  return {
    start, stop, set, poll, sting, bump,
    get value() { return ctxInfo.value; },
    get target() { return target; },
    isRafRunning: () => !!raf,
  };
})();
