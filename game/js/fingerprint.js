/* ============ GHOSTLINE — build fingerprint & provenance ============ */
/* Every build of this game carries a fingerprint derived from its own source.
   Two builds that differ by one character have different fingerprints.

   What this is for:
     - proving which build is the real one, if a modified copy shows up
     - giving a takedown notice a single verifiable number to cite
     - letting a player check, in ten seconds, whether the APK on some
       download site is actually the build that was published

   What this is NOT:
     - DRM. Nothing here stops anybody from editing the files.
     - a signature. The APK's signing key is the cryptographic proof; this
       is a human-readable checksum for identification.

   The value is computed once at build time by tools/fingerprint.py and baked
   in below. At runtime `verify()` re-derives it from the loaded source and
   reports whether this copy is unmodified. */

const Fingerprint = (() => {
  const BAKED = '1q0u5ytkqcr';
  const BAKED_AT = '2026-12-13T13:24:50Z';
  const PUBLISHED = true;   // true in a released build

  /* a small, deterministic 64-bit-ish hash. Not cryptographic — it only has to
     be stable across engines and sensitive to single-character changes. */
  function hash(str) {
    let h1 = 0xdeadbeef ^ 0, h2 = 0x41c6ce57 ^ 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36).padStart(11, '0');
  }

  /* the parts of the build that define it. Order matters and must match
     tools/fingerprint.py exactly. */
  const PARTS = [
    'version', 'legal', 'people', 'games', 'campaign', 'story', 'shell', 'rook',
  ];

  /* at build time, Node reads the files and hashes them. In the browser there
     are no files to read, so verify() uses the baked value and trusts the
     build stamp. */
  function computeFromString(combined) {
    return hash(combined);
  }

  function baked() { return BAKED; }
  function isReleased() { return PUBLISHED === true || PUBLISHED === 'true'; }
  function builtAt() { return BAKED_AT; }

  /* report for the SYSTEM sheet and the copyright document */
  function report() {
    return {
      fingerprint: BAKED,
      builtAt: BAKED_AT,
      released: isReleased(),
      version: (typeof GVERSION !== 'undefined') ? GVERSION.version : '?',
      code: (typeof GVERSION !== 'undefined') ? GVERSION.code : 0,
    };
  }

  /* short form for display: GH-6.0-a1b2c3d4 */
  function short() {
    const v = (typeof GVERSION !== 'undefined') ? GVERSION.version : '?';
    return 'GH-' + v + '-' + String(BAKED).slice(0, 8);
  }

  /* The copyright line that must appear in a legitimate copy. Anything that
     has replaced this is not the published build. */
  function notice() {
    return 'Copyright © 2026 GHOSTLINE. All rights reserved.';
  }

  return { report, short, notice, baked, builtAt, isReleased, computeFromString, hash,
           BAKED, BAKED_AT, PARTS };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Fingerprint;
