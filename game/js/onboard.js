/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE — onboarding, modes, system, accessibility ============ */
const Onboard = (() => {
  const $ = id => document.getElementById(id);
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  };

  const PREFS_KEY = 'gl_prefs_v2';
  const CONSENT_KEY = 'gl_consent_v2';
  const MODE_KEY = 'gl_mode_v2';

  const prefs = { textSize: 1, contrast: false, motion: true, music: true };
  let consent = null;

  function loadPrefs() {
    try {
      const p = JSON.parse(store.get(PREFS_KEY) || '{}');
      Object.assign(prefs, p);
    } catch (e) {}
    try { consent = JSON.parse(store.get(CONSENT_KEY) || 'null'); } catch (e) { consent = null; }
  }
  function savePrefs() { store.set(PREFS_KEY, JSON.stringify(prefs)); }

  function applyPrefs() {
    document.documentElement.classList.toggle('text-large', prefs.textSize === 1);
    document.documentElement.classList.toggle('text-xl', prefs.textSize === 2);
    document.documentElement.classList.toggle('text-s', prefs.textSize === 0);
    document.documentElement.classList.toggle('hi-contrast', !!prefs.contrast);
    document.documentElement.classList.toggle('reduce-motion', !prefs.motion);
  }

  /* ---------------- consent flow ---------------- */
  function needsConsent() {
    return !consent || !consent.accepted || !consent.age13;
  }

  function showGate(onDone) {
    const gate = $('gate');
    gate.classList.remove('hidden');
    let step = 1;

    function render() {
      const body = $('gate-body');
      if (step === 1) {
        body.innerHTML = `
          <p class="g-lead">Before you enter, a quick check.</p>
          <p class="g-text">GHOSTLINE is a work of fiction for players <b>13 and older</b>.
          Every network inside is simulated. Nothing in it can reach a real computer.</p>
          <p class="g-q">Are you 13 or older?</p>
          <div class="g-btns">
            <button class="btn primary" id="g-age-yes">YES, I AM 13+</button>
            <button class="btn" id="g-age-no">NO, I'M YOUNGER</button>
          </div>
          <p class="g-fine">We store only your answer, on this device, so we don't ask again.</p>`;
        $('g-age-yes').onclick = () => { step = 2; render(); };
        $('g-age-no').onclick = () => { step = 1.5; render(); };
        $('g-age-yes').focus();
      } else if (step === 1.5) {
        body.innerHTML = `
          <p class="g-lead">Thanks for being honest.</p>
          <p class="g-text">GHOSTLINE is written for ages 13 and up. Please come back
          when you're older — or ask a parent or guardian to play with you and to
          review the <button class="linklike" id="g-link-privacy">Privacy Policy</button>.</p>
          <p class="g-text">There is no way to bypass this check, and we keep no record
          of anyone who stops here.</p>
          <div class="g-btns"><button class="btn" id="g-back">BACK</button></div>`;
        $('g-back').onclick = () => { step = 1; render(); };
        $('g-link-privacy').onclick = () => UI.showLegal('privacy');
      } else if (step === 2) {
        body.innerHTML = `
          <p class="g-lead">Two things to agree to.</p>
          <label class="g-check">
            <input type="checkbox" id="g-c1" aria-describedby="g-l1">
            <span id="g-l1">I have read and accept the
              <button class="linklike" id="g-link-terms">Terms of Service</button> and the
              <button class="linklike" id="g-link-privacy2">Privacy Policy</button>.</span>
          </label>
          <label class="g-check">
            <input type="checkbox" id="g-c2" aria-describedby="g-l2">
            <span id="g-l2">I understand GHOSTLINE is fiction and I will not use anything
            from it to access computers I don't own or have permission to test.</span>
          </label>
          <p class="g-fine">Nothing is pre-ticked, nothing is required beyond these two boxes,
          and the game works the same either way once you agree. You can revoke by deleting
          local data in SYSTEM → DATA &amp; PRIVACY.</p>
          <div class="g-btns">
            <button class="btn primary" id="g-agree" disabled>AGREE &amp; CONTINUE</button>
            <button class="btn" id="g-back2">BACK</button>
          </div>`;
        const c1 = $('g-c1'), c2 = $('g-c2'), ok = $('g-agree');
        const sync = () => { ok.disabled = !(c1.checked && c2.checked); };
        c1.onchange = sync; c2.onchange = sync;
        $('g-back2').onclick = () => { step = 1; render(); };
        $('g-link-privacy2').onclick = () => UI.showLegal('privacy');
        $('g-link-terms').onclick = () => UI.showLegal('terms');
        ok.onclick = () => {
          consent = { accepted: true, age13: true, at: new Date().toISOString(), version: '2026-12-12' };
          store.set(CONSENT_KEY, JSON.stringify(consent));
          gate.classList.add('hidden');
          if (onDone) onDone();
        };
      }
    }
    render();
  }

  /* ---------------- mode select ---------------- */
  const MODES = [
    { id: 'campaign', name: 'STORY', tag: 'TWO SIDES · 10 CHAPTERS EACH', desc: 'THE QUIET DISTRICT — pick the ATTACKER or the CATCHER. Same night, opposite ends. Both end at the same truth.', feat: ['10 chapters', 'cam hijack', 'the twist'] },
    { id: 'endless', name: 'ENDLESS', tag: 'SURVIVE · INFINITE', desc: 'Contract work on a procedural mesh that gets nastier the longer you last. Trace speeds up. Cracks get tighter. How many jobs before you burn?', feat: ['escalating threat', 'high score', 'run based'] },
    { id: 'sandbox', name: 'SANDBOX', tag: 'FREE · NO PRESSURE', desc: 'Everything unlocked. Trace pressure off. Build your own habits on a fresh network of twenty hosts.', feat: ['all tools', 'no trace', 'free play'] },
  ];

  function showModes(onPick) {
    const overlay = $('modes');
    overlay.classList.remove('hidden');
    const body = $('modes-body');
    body.innerHTML = MODES.map(m => `
      <button class="mode-card" data-mode="${m.id}" aria-label="${m.name} — ${m.tag}">
        <div class="mode-head"><span class="mode-name">${m.name}</span><span class="mode-tag">${m.tag}</span></div>
        <div class="mode-desc">${m.desc}</div>
        <div class="mode-feats">${m.feat.map(f => `<span>· ${f}</span>`).join('')}</div>
      </button>`).join('');
    body.querySelectorAll('.mode-card').forEach(b => {
      b.onclick = () => {
        store.set(MODE_KEY, b.dataset.mode);
        overlay.classList.add('hidden');
        if (onPick) onPick(b.dataset.mode);
      };
    });
  }

  /* ---------------- system sheet ---------------- */
  function openSystem() {
    UI.openSheetCustom('SYSTEM', body => {
      body.innerHTML = `
        <div class="sect">DISPLAY</div>
        <div class="tool-row"><div class="tool-info"><b>TEXT SIZE</b>
          <div>scales all interface text</div></div>
          <div class="seg" role="group" aria-label="text size">
            <button class="seg-b ${prefs.textSize === 0 ? 'on' : ''}" data-ts="0" aria-label="small text">A−</button>
            <button class="seg-b ${prefs.textSize === 1 ? 'on' : ''}" data-ts="1" aria-label="normal text">A</button>
            <button class="seg-b ${prefs.textSize === 2 ? 'on' : ''}" data-ts="2" aria-label="large text">A+</button>
          </div></div>
        <div class="tool-row"><div class="tool-info"><b>HIGH CONTRAST</b>
          <div>brighter text, stronger borders</div></div>
          <label class="toggle"><input type="checkbox" id="set-contrast" ${prefs.contrast ? 'checked' : ''} aria-label="high contrast"><i></i></label></div>
        <div class="tool-row"><div class="tool-info"><b>REDUCE MOTION</b>
          <div>stops flicker, scanline drift and pulses</div></div>
          <label class="toggle"><input type="checkbox" id="set-motion" ${prefs.motion ? 'checked' : ''} aria-label="allow motion"><i></i></label></div>

        <div class="sect">AUDIO</div>
        <div class="tool-row"><div class="tool-info"><b>SOUND</b>
          <div>ambient hum, interface blips, trace alarm</div></div>
          <label class="toggle"><input type="checkbox" id="set-audio" ${prefs.music ? 'checked' : ''} aria-label="sound on"><i></i></label></div>
        <div class="tool-row"><div class="tool-info"><b>VOICES</b>
          <div>clients speak with synthesized voices on calls</div></div>
          <label class="toggle"><input type="checkbox" id="set-voice" ${typeof Voice !== 'undefined' && Voice.isEnabled() ? 'checked' : ''} aria-label="voices on"><i></i></label></div>
        <div class="tool-row"><div class="tool-info"><b>SOUNDTRACK</b>
          <div>22 minutes of original faction music</div></div>
          <label class="toggle"><input type="checkbox" id="set-music" ${typeof Music !== 'undefined' && Music.isEnabled() ? 'checked' : ''} aria-label="soundtrack on"><i></i></label></div>
        <div class="tool-row"><div class="tool-info"><b>MUSIC VOLUME</b>
          <div>bed level under the effects</div></div>
          <input type="range" id="set-music-vol" class="vol-slider" min="0" max="100" value="${typeof Music !== 'undefined' ? Math.round(Music.getVolume() * 100) : 35}" aria-label="music volume"></div>
        <div class="tool-row"><div class="tool-info"><b>EFFECT VOLUME</b>
          <div>stingers, alarms, cash, doors</div></div>
          <input type="range" id="set-fx-vol" class="vol-slider" min="0" max="100" value="${Math.round((typeof Samples !== 'undefined' ? 60 : 60))}" aria-label="effects volume"></div>
        <div class="tool-row"><div class="tool-info"><b>NOW PLAYING</b>
          <div id="now-playing">—</div></div>
          <button class="btn" id="btn-skip-track" style="font-size:10px;padding:5px 12px">SKIP</button></div>

        <div class="sect">GAME MODE</div>
        <div class="tool-row"><div class="tool-info"><b>CURRENT MODE</b>
          <div id="cur-mode"></div></div>
          <button class="btn" id="btn-change-mode">CHANGE</button></div>

        <div class="sect">LEGAL</div>
        <div class="legal-grid">
          ${Object.entries(LEGAL).map(([k, d]) => `<button class="legal-link" data-legal="${k}">${d.title}</button>`).join('')}
        </div>
        <div class="biz-card">
          <b>${STUDIO.appName} ${STUDIO.version}</b>
          <div>${typeof Fingerprint !== 'undefined' ? Fingerprint.notice() : 'Copyright © 2026 GHOSTLINE. All rights reserved.'}</div>
          <div>fingerprint ${typeof Fingerprint !== 'undefined' ? Fingerprint.short() : '—'}</div>
          <div>${STUDIO.contactEmail}</div>
          <div class="biz-note">free · offline · no accounts · no ads · no purchases</div>
        </div>

        <div class="sect">UPDATES</div>
        <div class="tool-row"><div class="tool-info"><b>AUTO-UPDATE CHECK</b>
          <div>looks for new content once a day when online</div></div>
          <label class="toggle"><input type="checkbox" id="set-upd" ${typeof Updater !== 'undefined' && Updater.enabled() ? 'checked' : ''} aria-label="auto update"><i></i></label></div>
        <div class="upd-card">
          <div class="upd-line">
            <span>CHANNEL</span>
            <b class="${typeof Updater !== 'undefined' && Updater.hasNative() ? 'ok' : 'off'}">${typeof Updater !== 'undefined' && Updater.hasNative() ? 'ANDROID · LIVE' : 'UNAVAILABLE (browser build)'}</b>
          </div>
          <div class="upd-line">
            <span>INSTALLED CONTENT</span>
            <b>${typeof Updater !== 'undefined' ? Updater.status().content : '—'}</b>
          </div>
          <div class="upd-explain">
            <b>WHAT UPDATES ITSELF</b>
            <p>Story, missions, balance, art and audio are content. They download,
            verify against a signed manifest, and load on the next launch — no
            reinstall, no store.</p>
            <b>WHAT CANNOT</b>
            <p>Android does not let an ordinary app replace its own installer.
            When a release touches the app itself, GHOSTLINE downloads it, checks
            the signature matches, and asks Android to install it. You confirm.</p>
          </div>
          <div class="upd-btns">
            <button class="btn" id="upd-check" ${typeof Updater !== 'undefined' && Updater.hasNative() ? '' : 'disabled'}>CHECK FOR UPDATES</button>
            <button class="btn ${typeof Updater !== 'undefined' && Updater.activeVersion() ? '' : 'ghost'}" id="upd-rollback" ${typeof Updater !== 'undefined' && Updater.activeVersion() ? '' : 'disabled'}>ROLL BACK CONTENT</button>
          </div>
          <div class="upd-note">updates never touch your save or your settings.</div>
        </div>

        <div class="sect">BUILD</div>
        <div class="build-card">
          <div class="build-row"><span>VERSION</span><b>${typeof GVERSION !== 'undefined' ? GVERSION.version : '4.1'}</b></div>
          <div class="build-row"><span>BUILD CODE</span><b>${typeof GVERSION !== 'undefined' ? GVERSION.code : 41}</b></div>
          <div class="build-row"><span>CHANNEL</span><b>${typeof GVERSION !== 'undefined' ? GVERSION.channel : 'RELEASE'}</b></div>
          <div class="build-row"><span>CODENAME</span><b>${typeof GVERSION !== 'undefined' ? GVERSION.codename : 'THE QUIET DISTRICT'}</b></div>
          <div class="build-row"><span>BUILT</span><b>${typeof GVERSION !== 'undefined' ? GVERSION.buildDate : '2026-12-12'}</b></div>
          <div class="build-row"><span>PACKAGE</span><b>com.ghostline.deck</b></div>
          <div class="build-row"><span>FINGERPRINT</span><b style="letter-spacing:.06em">${typeof Fingerprint !== 'undefined' ? Fingerprint.short() : '—'}</b></div>
          <div class="build-row"><span>STAMPED</span><b>${typeof Fingerprint !== 'undefined' ? (Fingerprint.builtAt() || '—') : '—'}</b></div>
          <div class="build-row"><span>OWNERSHIP</span><b>© 2026 GHOSTLINE</b></div>
          <div class="build-row"><span>SAVE FORMAT</span><b>gl_*_v4</b></div>
          <div class="build-note">Quote the version and fingerprint when reporting a bug, and when reporting a copy that has been tampered with.</div>
          <div class="build-note" style="margin-top:8px;border-top:1px solid var(--line);padding-top:8px">
            SUPPORT · <b style="color:var(--ph)">${STUDIO.contactEmail}</b><br>
            Copyright © 2026 GHOSTLINE. All rights reserved.<br>
            Copying, modifying or redistributing this game, its art, its audio or its text is prohibited without written permission.
          </div>
        </div>

        <div class="sect">DATA &amp; PRIVACY</div>
        <div class="card">
          <div class="card-desc">The game stores your save, your settings and your consent
          answer — in this app's local storage, on this device only. Nothing is transmitted.
          There is no account and no cloud copy.</div>
          <button class="btn" id="btn-view-stored" style="margin-top:10px">VIEW WHAT'S STORED</button>
          <button class="btn" id="btn-delete-all" style="margin-top:8px;border-color:rgba(255,95,95,.5);color:#ffb5a5">DELETE ALL LOCAL DATA</button>
          <div class="card-meta" style="margin-top:8px">Deletion is immediate and permanent — there is no copy to recover.</div>
        </div>`;

      body.querySelectorAll('[data-ts]').forEach(b => {
        b.onclick = () => { prefs.textSize = +b.dataset.ts; savePrefs(); applyPrefs(); openSystem(); };
      });
      const cToggle = body.querySelector('#set-contrast');
      cToggle.onchange = () => { prefs.contrast = cToggle.checked; savePrefs(); applyPrefs(); };
      const mToggle = body.querySelector('#set-motion');
      mToggle.onchange = () => { prefs.motion = mToggle.checked; savePrefs(); applyPrefs(); };
      const aToggle = body.querySelector('#set-audio');
      aToggle.onchange = () => {
        prefs.music = aToggle.checked; savePrefs();
        if (AudioSys.isMuted() === aToggle.checked) AudioSys.toggleMute();
      };
      const voiceToggle = body.querySelector('#set-voice');
      if (voiceToggle) voiceToggle.onchange = () => {
        if (typeof Voice !== 'undefined') {
          Voice.setEnabled(voiceToggle.checked);
          if (voiceToggle.checked) { Voice.init(); Voice.speak('Voices are on. Say it in one sentence.', 'rook'); }
        }
      };
      const musToggle = body.querySelector('#set-music');
      if (musToggle) musToggle.onchange = () => {
        if (typeof Music !== 'undefined') {
          Music.setEnabled(musToggle.checked);
          if (musToggle.checked) UI.toast('SOUNDTRACK ON', 'gold');
        }
      };
      const musVol = body.querySelector('#set-music-vol');
      if (musVol) musVol.oninput = () => { if (typeof Music !== 'undefined') Music.setVolume(musVol.value / 100); };
      const fxVol = body.querySelector('#set-fx-vol');
      if (fxVol) fxVol.oninput = () => { if (typeof Samples !== 'undefined') Samples.setVolume(fxVol.value / 100); };
      const skipBtn = body.querySelector('#btn-skip-track');
      const nowEl = body.querySelector('#now-playing');
      if (nowEl && typeof Music !== 'undefined') {
        const tick = () => {
          const np = Music.nowPlaying();
          if (!np || !np.track) { nowEl.textContent = Music.isEnabled() ? 'waiting for the first gesture' : 'soundtrack off'; return; }
          const total = np.dur ? String(Math.floor(np.dur / 60)) + ':' + String(np.dur % 60).padStart(2, '0') : '—';
          const cur = String(Math.floor(np.t / 60)) + ':' + String(Math.floor(np.t) % 60).padStart(2, '0');
          nowEl.textContent = np.track + '  ' + cur + ' / ' + total + (np.ducked ? '  · ducked' : '');
        };
        tick();
        const iv = setInterval(tick, 700);
        setTimeout(() => clearInterval(iv), 120000);
      }
      if (skipBtn) skipBtn.onclick = () => { if (typeof Music !== 'undefined') { Music.next(); setTimeout(() => openSystem(), 60); } };
      const updToggle = body.querySelector('#set-upd');
      if (updToggle) updToggle.onchange = () => {
        if (typeof Updater !== 'undefined') {
          Updater.setEnabled(updToggle.checked);
          UI.toast(updToggle.checked ? 'UPDATE CHECKS ON' : 'UPDATE CHECKS OFF', 'dim');
        }
      };
      const updCheck = body.querySelector('#upd-check');
      if (updCheck) updCheck.onclick = () => {
        if (typeof Updater !== 'undefined') Updater.checkNow();
      };
      const updRb = body.querySelector('#upd-rollback');
      if (updRb) updRb.onclick = () => {
        if (typeof Updater !== 'undefined' && Updater.rollback()) {
          UI.toast('content rolled back — restart to apply', 'gold');
        }
      };
      const modeEl = body.querySelector('#cur-mode');
      const curMode = store.get(MODE_KEY) || 'campaign';
      const mm = MODES.find(m => m.id === curMode);
      modeEl.textContent = mm ? mm.name + ' — ' + mm.tag : curMode;
      body.querySelector('#btn-change-mode').onclick = () => {
        UI.closeSheet();
        showModes(mode => {
          if (typeof Main !== 'undefined' && Main.switchMode) Main.switchMode(mode);
        });
      };
      body.querySelectorAll('[data-legal]').forEach(b => {
        b.onclick = () => UI.showLegal(b.dataset.legal);
      });
      body.querySelector('#btn-view-stored').onclick = () => {
        const rows = [];
        rows.push(['save_v2', store.get('gl_net_v2') ? 'present' : 'absent']);
        rows.push(['story state', store.get('gl_story_v2') ? 'present' : 'absent']);
        rows.push(['preferences', store.get(PREFS_KEY) ? 'present' : 'absent']);
        rows.push(['consent', store.get(CONSENT_KEY) ? 'present' : 'absent']);
        rows.push(['mode', store.get(MODE_KEY) || 'not set']);
        rows.push(['service-worker cache', 'browser-managed, offline files only']);
        UI.openSheetCustom('STORED ON THIS DEVICE', b2 => {
          b2.innerHTML = rows.map(([k, v]) => `<div class="task-line"><span>${k}</span><span>${v}</span></div>`).join('') +
            `<p class="card-desc" style="margin-top:12px">That is the complete list. No identifiers, no history, no device data beyond what the game needs to run.</p>
             <button class="btn" id="back-sys">← SYSTEM</button>`;
          b2.querySelector('#back-sys').onclick = openSystem;
        });
      };
      body.querySelector('#btn-delete-all').onclick = () => {
        UI.openSheetCustom('DELETE ALL LOCAL DATA', b2 => {
          b2.innerHTML = `<p class="card-desc">This erases your save, settings and consent answer, then reloads the game at the age check. It cannot be undone.</p>
            <button class="btn" style="border-color:rgba(255,95,95,.6);color:#ffb5a5" id="del-yes">YES, DELETE EVERYTHING</button>
            <button class="btn" id="del-no" style="margin-left:8px">KEEP MY DATA</button>`;
          b2.querySelector('#del-no').onclick = openSystem;
          b2.querySelector('#del-yes').onclick = () => {
            ['gl_net_v2', 'gl_story_v2', PREFS_KEY, CONSENT_KEY, MODE_KEY, 'gl_mute', 'gl_best'].forEach(k => store.del(k));
            try { localStorage.clear(); } catch (e) {}
            try { if ('caches' in window) caches.keys().then(ks => ks.forEach(k => caches.delete(k))); } catch (e) {}
            location.reload();
          };
        });
      };
    });
  }

  return { loadPrefs, applyPrefs, needsConsent, showGate, showModes, openSystem, prefs, MODES, getMode: () => store.get(MODE_KEY) };
})();
