/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE — single source of truth for the build ============ */
/* Every visible version string reads from here. Bump these four numbers and
   the terminal banner, the status bar, the SYSTEM panel and the legal centre
   all agree. Must stay in step with AndroidManifest.xml (versionCode/
   versionName) and tools/build_apk.sh. */

const GVERSION = Object.freeze({
  name: 'GHOSTLINE',
  version: '6.4',        // matches android:versionName
  code: 55,              // matches android:versionCode
  channel: 'RELEASE',
  codename: 'THE OPEN DIRECTORY',
  buildDate: '2026-12-12',
  // one line the player can read out when reporting a bug
  get full() { return `${this.name} ${this.version} (${this.code})`; },
  get short() { return `v${this.version}`; },
  get line() { return `v${this.version} · build ${this.code} · ${this.channel}`; },
});
