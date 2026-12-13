/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE — UPDATE CHANNEL (web side) ============ */
/* The Android shell exposes window.GLNative (see Updater.java). This module
   wraps it so the rest of the game never touches the JNI bridge directly, and
   so the browser build degrades into an honest "not installed" state instead
   of pretending an update exists.

   Reality check, stated plainly because the request assumed otherwise:
   a normal Android app cannot silently replace its own APK. What CAN update
   itself without a trip to the store is the content - every file in
   assets/assets/. That is what "INSTALL CONTENT UPDATE" does: download,
   verify against a signed manifest, activate on next launch. When a release
   changes the Java layer, the app hands the new APK to Android's own
   installer, which asks the player. */

const Updater = (() => {
  const KEY = 'gl_updater_v4';

  const hasNative = () => typeof window.GLNative !== 'undefined' && window.GLNative !== null;

  function enabled() {
    if (hasNative()) { try { return !!window.GLNative.isEnabled(); } catch (e) {} }
    try { return JSON.parse(localStorage.getItem(KEY) || '{}').enabled !== false; } catch (e) { return true; }
  }

  function setEnabled(b) {
    if (hasNative()) { try { window.GLNative.setEnabled(!!b); } catch (e) {} }
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || '{}');
      d.enabled = !!b;
      localStorage.setItem(KEY, JSON.stringify(d));
    } catch (e) {}
  }

  function activeVersion() {
    if (hasNative()) { try { return window.GLNative.activeVersion() || null; } catch (e) {} }
    return null;
  }

  function platform() {
    if (hasNative()) { try { return window.GLNative.platform(); } catch (e) {} }
    return 'web';
  }

  function checkNow() {
    if (!hasNative()) {
      if (typeof UI !== 'undefined' && UI.toast) {
        UI.toast('update channel only exists in the installed app', 'dim');
      }
      return false;
    }
    try { window.GLNative.checkNow(); return true; } catch (e) { return false; }
  }

  function rollback() {
    if (!hasNative()) return false;
    try { window.GLNative.clearPack(); return true; } catch (e) { return false; }
  }

  /* ------------------------------------------------------------------
     v6 — a check the menu can wait on, with the outcome reported back.
     The heavy lifting is still native (Updater.java): fetch manifest,
     verify ECDSA against the compiled-in key, verify pack sha256, unpack.
     This wrapper only sequences it and tells the UI what happened.
     ------------------------------------------------------------------ */
  let lastCheck = { at: 0, result: 'idle' };

  function check(done) {
    if (!hasNative()) {
      lastCheck = { at: Date.now(), result: 'no-native' };
      if (typeof UI !== 'undefined' && UI.toast) {
        UI.toast('updates need the installed app — this build has no channel', 'dim');
      }
      if (done) done({ updated: false, reason: 'no-native' });
      return false;
    }
    const before = activeVersion();
    try { window.GLNative.checkNow(); } catch (e) {}
    // native check is asynchronous; poll the installed pack version briefly
    let tries = 0;
    const timer = setInterval(() => {
      tries++;
      const now = activeVersion();
      if (now && now !== before) {
        clearInterval(timer);
        lastCheck = { at: Date.now(), result: 'updated' };
        if (done) done({ updated: true, version: now });
        return;
      }
      if (tries > 20) {
        clearInterval(timer);
        lastCheck = { at: Date.now(), result: 'current' };
        if (done) done({ updated: false, reason: 'current' });
      }
    }, 750);
    return true;
  }

  /* ------------------------------------------------------------------
     CHANGELOG — kept in the build, shown in the UPDATES screen.
     Newest first. The safe rule is: never edit an entry that shipped,
     only prepend. A player who skipped three versions should see all
     three, not the last one.
     ------------------------------------------------------------------ */
  const RELEASES = [
    {
      version: '6.4', date: '2026-12', kind: 'FIX',
      notes: [
        'Fixed the app-update download, which failed with "no protocol" because the installer was handed a bare file name instead of a resolvable address.',
        'The app now resolves the APK by its file id from the signed manifest, exactly the way it already resolved the content pack.',
        'A download address that cannot be parsed is now refused with a clear message instead of throwing deep in the network code.',
        'The publisher refuses to write a manifest whose download address cannot be resolved, so this cannot ship again.',
      ],
    },
    {
      version: '6.3', date: '2026-12', kind: 'FIX',
      notes: [
        'The tutorial can now be finished. Pressing ENTER advances a lesson that has no command attached, which is what the first lesson tells you to do.',
        'Lessons unlock their own surfaces as they begin, so a lesson that says "open THE FILE" has THE FILE on the bar at the moment it asks.',
        'A tab unlocked inside another group now brings that group to the front. Before, it opened somewhere you were not looking.',
        'Fixed a gate that read `!Rook.S.done` while `done` was undefined, which locked most of the game for anyone who skipped the tutorial.',
        'New commands:  skip  gets you past a lesson you are stuck on,  rook  repeats the current lesson.',
        'The reading lesson now tells you to cd into the folder first, instead of asking for a file you cannot see.',
      ],
    },
    {
      version: '6.2', date: '2026-12', kind: 'SECURITY',
      notes: [
        'The download is now checked against a hash that is part of the signed manifest, before it can reach the installer. A tampered file is refused, not installed.',
        'A page can no longer start an app install. Updates come only from the signed manifest.',
        'Content packs get a decompression budget: 64 MB total, 16 MB per file, 5000 entries. A signed pack that expands past it is refused.',
        'A content pack no longer receives the native bridge by default. The pack and the app are separate trust domains.',
        'file:// pages can no longer read other origins, mixed content is refused, and the page runs under a strict Content-Security-Policy.',
        'New in the legal wall: an OFFICIAL SOURCES clause, so a copy carrying someone else\'s malware is provably not ours.',
      ],
    },
    {
      version: '6.1', date: '2026-12', kind: 'CONTENT',
      notes: [
        'IDLE OPS — the bounty queue keeps running while you are away. Three jobs, a readable ledger, capped and never harmful.',
        'The studio name is gone. GHOSTLINE is published under its own name, with one support mailbox that answers.',
        'A COPYRIGHT & OWNERSHIP document that states exactly what is reserved, what you may do, and how authorship is proven.',
        'Every build now carries a fingerprint derived from its own source, shown in SYSTEM and recorded in a signed release history.',
        'Support is wired in: the SYSTEM panel shows the address, the fingerprint, and what to quote when something breaks.',
      ],
    },
    {
      version: '6.0', date: '2026-12', kind: 'CONTENT',
      notes: [
        'The shell: a real main menu with CONTINUE, MODES, UPDATES and OPTIONS.',
        'PEOPLE — take find, warrant and erase cases. Search a name, match a face, pull the footprint apart, report a location.',
        'Fourteen minigames replace the old single timing bar: strike, pulse, mirror, layers, hashgrid, wirecut, freq, sequence, portmap, decrypt, facematch, duplicate, scan, balance.',
        'Rook now talks you through the whole deck at the start, in his own voice, and the tutorial unlocks the rest of the tabs as it goes.',
        'The street is dangerous: people recognise you, and patrols walk it. Every route now shows a QUIET / WATCHED / HOT / BURNING read before you commit to it.',
        'The other side of the file: playing the CATCHER, the same people come to you as protection warrants. Same faces, same steps, opposite intent.',
        'Real voices. Every contact now speaks through the device speech engine, with a formant synth underneath for devices without one.',
        'The phone is a plain rounded rectangle holding the apps. Nothing else.',
        'Update security is now visible: the UPDATES screen shows the pinned key, the last accepted pack, and anything the channel refused.',
        'Terms of Service extended: a section on people, likenesses and voices, and a section on updates and the signing key.',
      ],
    },
    {
      version: '5.0', date: '2026-12', kind: 'CONTENT',
      notes: [
        'THE STREET — a walkable district map with eight places.',
        'Buying requires going outside. Wrong-shop purchases become delivery orders.',
        'CCTV trails accumulate and must be scrubbed at home.',
        'Adaptive tension audio that follows the trail, the heat and the hour.',
        'Both campaigns extended to ten chapters with street-gated epilogues.',
        'Keyboard no longer collapses the interface.',
      ],
    },
    {
      version: '4.3', date: '2026-12', kind: 'CONTENT',
      notes: [
        'Bank robbery odds retuned; scrubbing the trace restores the account.',
        'Mall, laptop parts and crew hires made permanent objects.',
      ],
    },
  ];

  function changelog() {
    // an installed pack can carry its own newer log without an APK
    try {
      const extra = JSON.parse(localStorage.getItem('gl_changelog_v6') || 'null');
      if (Array.isArray(extra) && extra.length) return extra.concat(RELEASES);
    } catch (e) {}
    return RELEASES;
  }

  /* what the panel shows about this build */
  /* v6: the native side can prove it refused something. Read that and show it. */
function security() {
  try {
    const nat = native();
    if (nat && nat.securityReport) {
      const r = JSON.parse(nat.securityReport());
      return {
    security,
        pinned: !!r.pin, pin: r.pin || '',
        lastOk: r.lastOk || '', lastOkAt: r.lastOkAt || 0,
        refusal: r.refusal || '', refusalAt: r.refusalAt || 0,
        native: true,
      };
    }
  } catch (e) {}
  return { native: false, pinned: false, pin: '', lastOk: '', lastOkAt: 0, refusal: '', refusalAt: 0 };
}

function status() {
    const v = (typeof GVERSION !== 'undefined') ? GVERSION : { version: '?', code: 0 };
    const ch = (() => { try { return JSON.parse(localStorage.getItem('gl_channel_v6') || 'null'); } catch (e) { return null; } })();
    return {
      native: hasNative(),
      platform: platform(),
      enabled: enabled(),
      version: v.version,
      code: v.code,
      installed: v.version,
      host: hasNative() ? 'signed drive channel' : 'none (dev build)',
      latest: ch ? ch.latest : null,
      verified: ch ? !!ch.verified : false,
      state: lastCheck.result === 'updated' ? 'pack installed' :
             lastCheck.result === 'no-native' ? 'not installed as an app' :
             enabled() ? 'ready' : 'disabled by player',
      content: activeVersion() || ('packaged (' + v.version + ')'),
      canSelfUpdate: hasNative(),        // content packs only
      needsInstaller: true,              // full APK always needs the OS dialog
    };
  }

  return { hasNative, enabled, setEnabled, activeVersion, platform,
    checkNow, check, rollback, status, changelog, security, RELEASES };
})();
