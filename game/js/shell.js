/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v6 — THE SHELL (main menu) ============ */
/* Before this, the app opened straight into the terminal. Now it opens into
   a menu, the way a game that somebody might buy does.

   Screens:
     HOME      big title, CONTINUE (the save you actually have), NEW RUN,
               MODES, UPDATES, OPTIONS, and the honest small print
     MODES     campaign (attacker / catcher), endless, sandbox, practice
     UPDATES   every version this device has seen, plus the live channel state
     OPTIONS   text size, contrast, motion, music, voice, wipe save
     LOADOUT   first-run: what the tutorial is about to teach

   The menu is a full-screen layer over #app, so the deck is dimmed behind it
   rather than torn down. Leaving the menu reveals a booted deck. */

const Shell = (() => {
  const $ = id => document.getElementById(id);
  const SAVE_KEY = 'gl_shell_v6';

  const S = {
    open: false,
    screen: 'home',
    booted: false,          // has a run started this session
    lastMode: 'campaign',
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ------------------------------------------------------------------
     WHAT THE SAVE ACTUALLY CONTAINS
     The menu must never offer CONTINUE on a save that will crash. If the
     key parts are missing, the button becomes NEW RUN and the reason is
     printed under it.
     ------------------------------------------------------------------ */
  function saveState() {
    let story = null, net = null, faction = null, started = false, mode = 'campaign';
    try {
      story = JSON.parse(localStorage.getItem('gl_story_v2') || 'null');
      net = JSON.parse(localStorage.getItem('gl_net_v2') || 'null');
      faction = localStorage.getItem('gl_faction_v3');
      started = localStorage.getItem('gl_v3_started') === '1';
      mode = localStorage.getItem('gl_mode_v2') || 'campaign';
    } catch (e) {}
    const has = !!(story && net && (started || faction));
    let chapter = 0, credits = 0, level = 1, day = 1;
    try {
      const p = JSON.parse(localStorage.getItem('gl_progress_v4') || 'null');
      if (p) { level = p.level || 1; day = p.day || 1; }
      const c = JSON.parse(localStorage.getItem('gl_campaign_v3') || 'null');
      if (c) chapter = (c.chapter || 0) + 1;
      if (story) credits = story.credits || 0;
    } catch (e) {}
    return { has, faction, started, mode, chapter, credits, level, day,
      title: faction === 'catcher' ? 'DISTRICT BUREAU' : faction === 'attacker' ? 'THE DECK' : null };
  }

  /* ------------------------------------------------------------------
     RENDER
     ------------------------------------------------------------------ */
  function el() { return $('shell'); }

  function screenHome() {
    const st = saveState();
    const idle = (typeof AFK !== 'undefined') ? welcomeBlock() : '';
    const contBlock = st.has ? `
      <button class="sh-btn primary" data-sh="continue">
        <span class="sh-b-main">CONTINUE</span>
        <span class="sh-b-sub">${esc(st.title)} · chapter ${st.chapter || 1} · level ${st.level} · day ${st.day}</span>
      </button>` : `
      <button class="sh-btn primary" data-sh="newrun">
        <span class="sh-b-main">NEW RUN</span>
        <span class="sh-b-sub">no save on this device — start the night</span>
      </button>`;

    return `
      <div class="sh-wrap">
        <div class="sh-hero">
          <div class="sh-logo">
            <span class="sh-logo-mark">◈</span>
            <span class="sh-logo-text">GHOSTLINE</span>
          </div>
          <div class="sh-tag">a night shift with ghosts in it</div>
          <div class="sh-ver">${esc((typeof GVERSION !== 'undefined') ? GVERSION.line : 'v6')}</div>
        </div>

        <div class="sh-menu">
          ${idle}
          ${contBlock}
          <div class="sh-row">
            <button class="sh-btn" data-sh="modes">
              <span class="sh-b-main">MODES</span>
              <span class="sh-b-sub">campaign · endless · sandbox · practice</span>
            </button>
            <button class="sh-btn" data-sh="updates">
              <span class="sh-b-main">UPDATES</span>
              <span class="sh-b-sub">what changed, and what is installing</span>
            </button>
          </div>
          <div class="sh-row">
            <button class="sh-btn" data-sh="people">
              <span class="sh-b-main">THE FILE</span>
              <span class="sh-b-sub">${st.has ? 'clients, warrants, open cases' : 'locked until a run starts'}</span>
            </button>
            <button class="sh-btn" data-sh="options">
              <span class="sh-b-main">OPTIONS</span>
              <span class="sh-b-sub">text, contrast, sound, voice, save</span>
            </button>
          </div>
          <div class="sh-row">
            <button class="sh-btn" data-sh="afk">
              <span class="sh-b-main">IDLE OPS</span>
              <span class="sh-b-sub">${idleLine()}</span>
            </button>
          </div>
        </div>

        <div class="sh-foot">
          <span>GHOSTLINE ${esc((typeof GVERSION !== 'undefined') ? GVERSION.version : '')}</span>
          <span class="sh-foot-dot">·</span>
          <span>free · offline · no accounts</span>
          <span class="sh-foot-dot">·</span>
          <span>© 2026 · all rights reserved</span>
        </div>
      </div>`;
  }

  function screenModes() {
    const st = saveState();
    const card = (id, name, sub, body, cls) => `
      <button class="sh-mode ${cls || ''}" data-sh-mode="${id}">
        <span class="sh-mode-top"><b>${name}</b><i>${sub}</i></span>
        <span class="sh-mode-body">${body}</span>
      </button>`;
    return `
      <div class="sh-wrap">
        <div class="sh-head">
          <button class="sh-back" data-sh="home">◀ BACK</button>
          <h2>MODES</h2>
        </div>
        <div class="sh-modes">
          ${card('campaign', 'CAMPAIGN', '10 chapters · two sides',
            'Take the deck and publish the quiet district, or join the bureau and close the case from inside. Same night, both ends.', 'wide')}
          <div class="sh-row sh-row-2">
            ${card('endless', 'ENDLESS', 'you take contracts', 'The mesh gets harder every payout. You are scored on contracts paid before the deck burns.')}
            ${card('sandbox', 'SANDBOX', 'nothing to prove', 'Every tool stocked, trace off, the mesh fully mapped. Break things safely.')}
            ${card('practice', 'PRACTICE', 'the tutorial', 'Rook walks you through the whole deck, out loud, on a network that cannot hurt you.')}
          </div>
        </div>
        ${st.has ? `<div class="sh-note">Starting a new mode replaces the current save. CONTINUE on the menu resumes it instead.</div>` : ''}
      </div>`;
  }

  function screenUpdates() {
    const log = (typeof Updater !== 'undefined' && Updater.changelog) ? Updater.changelog() : [];
    const rows = (log.length ? log : [
      { version: (typeof GVERSION !== 'undefined') ? GVERSION.version : '6.0', date: 'this build',
        notes: ['the shell, people search, and fourteen minigames are new in this build'] },
    ]).map(e => `
      <div class="sh-upd">
        <div class="sh-upd-head"><b>v${esc(e.version)}</b><span>${esc(e.date || '')}</span>
        ${e.kind ? `<i class="sh-upd-kind">${esc(e.kind)}</i>` : ''}</div>
        <ul>${(e.notes || []).map(n => `<li>${esc(n)}</li>`).join('')}</ul>
      </div>`).join('');

    const ch = (typeof Updater !== 'undefined' && Updater.status) ? Updater.status() : null;
    const chanHtml = ch ? `
      <div class="sh-chan">
        <div class="sh-chan-row"><span>CHANNEL</span><b>${esc(ch.host || 'none')}</b></div>
        <div class="sh-chan-row"><span>INSTALLED</span><b>v${esc(ch.installed || '?')}</b></div>
        <div class="sh-chan-row"><span>LATEST</span><b>${ch.latest ? 'v' + esc(ch.latest) : 'not checked'}</b></div>
        <div class="sh-chan-row"><span>SIGNATURE</span><b class="${ch.verified ? 'ok' : ''}">${ch.verified ? 'verified (P-256)' : 'unknown'}</b></div>
        <div class="sh-chan-row"><span>STATE</span><b>${esc(ch.state || 'idle')}</b></div>
        <button class="sh-btn" data-sh="check"><span class="sh-b-main">CHECK NOW</span><span class="sh-b-sub">asks the signed channel for a newer pack</span></button>
      </div>` : '<div class="sh-note">the updater is not available in this build</div>';

    const sec = (typeof Updater !== 'undefined' && Updater.security) ? Updater.security() : null;
    const secRows = sec ? [
      ['signed manifests', 'ECDSA P-256 · verified before any download', true],
      ['payload checksum', 'sha256 pinned inside the signed manifest', true],
      ['signing key pin', sec.native ? (sec.pinned ? 'pinned · ' + esc(sec.pin) + '…' : 'pins on first accepted update') : 'native build only', sec.native && sec.pinned],
      ['version gate', 'never reinstalls · never moves backwards', true],
      ['last accepted', sec.lastOk ? ('v' + esc(sec.lastOk)) : 'none yet', !!sec.lastOk],
      ['last refused', sec.refusal ? esc(sec.refusal) : 'nothing refused', !sec.refusal],
    ] : [];
    const secHtml = sec ? `
      <div class="sh-sec">
        <div class="sh-sec-h">UPDATE SECURITY</div>
        ${secRows.map(r => `
          <div class="sh-sec-row ${r[2] ? 'ok' : 'warn'}">
            <i>${r[2] ? '✓' : '·'}</i><b>${r[0]}</b><span>${r[1]}</span>
          </div>`).join('')}
        <div class="sh-sec-foot">An update replaces the content pack only. The game itself is never reinstalled, and anything that fails a gate is discarded before it touches the disk.</div>
      </div>` : '';

    return `
      <div class="sh-wrap">
        <div class="sh-head">
          <button class="sh-back" data-sh="home">◀ BACK</button>
          <h2>UPDATES</h2>
        </div>
        <div class="sh-upd-list">${rows}</div>
        ${chanHtml}
        ${secHtml}
        <div class="sh-note">Updates are signed and checked before anything is written. A pack that fails the signature or the hash is discarded, not installed.</div>
      </div>`;
  }

  /* shown once per return, and only when there is something to say */
  let idleShown = false;
  function welcomeBlock() {
    if (idleShown) return '';
    try {
      if (!AFK.unlocked()) return '';
      const w = AFK.welcome();
      if (!w) return '';
      idleShown = true;
      return `
        <div class="sh-away">
          <div class="sh-away-h">${esc(w.title)}${w.capped ? ' · <em>capped</em>' : ''}</div>
          <div class="sh-away-l">${esc(w.line)}</div>
          <div class="sh-away-d">${esc(w.detail)}</div>
        </div>`;
    } catch (e) { return ''; }
  }

  function idleLine() {
    try {
      if (typeof AFK === 'undefined' || !AFK.unlocked()) return 'unlocks with the deck';
      const s = AFK.summary();
      if (!s.enabled) return 'switched off';
      return s.perHour > 0 ? '¤' + s.perHour + '/hr while you are away' : 'running, earning nothing';
    } catch (e) { return 'idle operations'; }
  }

  function screenAFK() {
    const s = (typeof AFK !== 'undefined') ? AFK.summary() : null;
    if (!s) return `<div class="sh-wrap"><div class="sh-head"><button class="sh-back" data-sh="home">◀ BACK</button><h2>IDLE OPS</h2></div><div class="sh-note">idle operations are not available in this build</div></div>`;
    if (!s.unlocked) {
      return `
      <div class="sh-wrap">
        <div class="sh-head"><button class="sh-back" data-sh="home">◀ BACK</button><h2>IDLE OPS</h2></div>
        <div class="sh-note" style="margin-top:18px">
          ROOK opens this during the tutorial. Once the deck is yours, the standing
          bounty queue keeps running whether you are looking at it or not.
        </div>
      </div>`;
    }
    const rows = s.ledger.length ? s.ledger.map(l => `
      <div class="afk-row">
        <span class="afk-time">${new Date(l.at).toLocaleTimeString('en-GB', {hour:'2-digit',minute:'2-digit'})}</span>
        <span class="afk-text">${esc(l.text)}</span>
        <span class="afk-pay">${l.credits ? '¤' + l.credits : ''}${l.credits && l.xp ? ' · ' : ''}${l.xp ? '+' + l.xp : ''}</span>
      </div>`).join('') : '<div class="afk-empty">nothing settled yet — give it an hour</div>';

    const jobs = s.rates.map(r => `
      <button class="afk-job ${r.on ? 'on' : ''}" data-afk-job="${r.id}">
        <div class="afk-job-main">
          <b>${esc(r.label)}</b>
          <span>${r.perHour ? '¤' + r.perHour + '/hr' : ''}${r.perHour && r.xpPerHour ? ' · ' : ''}${r.xpPerHour ? '+' + r.xpPerHour + ' xp/hr' : ''}${r.trailPerHour ? ' · trail −' + r.trailPerHour.toFixed(1) + '/hr' : ''}</span>
        </div>
        <i class="afk-sw">${r.on ? 'ON' : 'OFF'}</i>
      </button>`).join('');

    return `
      <div class="sh-wrap">
        <div class="sh-head">
          <button class="sh-back" data-sh="home">◀ BACK</button>
          <h2>IDLE OPS</h2>
        </div>
        <div class="afk-top">
          <div class="afk-big"><b>¤${s.perHour}</b><span>per hour, with ${s.active} of ${s.total} jobs running</span></div>
          <div class="afk-stat"><span>EARNED WHILE AWAY</span><b>¤${s.totalEarned}</b></div>
          <div class="afk-stat"><span>TOTAL XP</span><b>+${s.totalXp}</b></div>
          <div class="afk-stat"><span>LEVEL BONUS</span><b>+${s.bonus}%</b></div>
        </div>
        <div class="sh-modnote">
          Time banks up to ${Math.round(s.capOpen/3600e3)}h while the app is open and ${Math.round(s.capClosed/3600e3)}h while it is closed,
          at ${Math.round(s.offlineRate*100)}% for closed time. <b>Nothing here can cost you credits, heat, or health.</b>
          Idle work never advances the story or the case board.
        </div>
        <div class="afk-jobs">${jobs}</div>
        <div class="afk-ledger-h">LEDGER</div>
        <div class="afk-ledger">${rows}</div>
        <div class="sh-modnote" style="margin-top:14px">
          <button class="sh-btn" data-afk-master="1" style="max-width:280px">
            <span class="sh-b-main">${s.enabled ? 'SWITCH OFF' : 'SWITCH ON'}</span>
            <span class="sh-b-sub">${s.enabled ? 'stop all idle work immediately' : 'let the deck work while you are away'}</span>
          </button>
        </div>
      </div>`;
  }

  function screenOptions() {
    const p = (typeof Onboard !== 'undefined' && Onboard.prefs) ? Onboard.prefs : { textSize: 1, contrast: false, motion: true, music: true };
    const voiceOn = (() => { try { return localStorage.getItem('gl_voice') !== '0'; } catch (e) { return true; } })();
    const row = (id, label, on) => `
      <button class="sh-opt" data-sh-opt="${id}">
        <span>${label}</span><b class="${on ? 'on' : ''}">${on ? 'ON' : 'OFF'}</b>
      </button>`;
    return `
      <div class="sh-wrap">
        <div class="sh-head">
          <button class="sh-back" data-sh="home">◀ BACK</button>
          <h2>OPTIONS</h2>
        </div>
        <div class="sh-opts">
          <div class="sh-opt-group"><span>TEXT</span>
            <div class="sh-seg">
              <button data-sh-text="0" class="${p.textSize === 0 ? 'on' : ''}">SMALL</button>
              <button data-sh-text="1" class="${p.textSize === 1 ? 'on' : ''}">NORMAL</button>
              <button data-sh-text="2" class="${p.textSize === 2 ? 'on' : ''}">LARGE</button>
            </div>
          </div>
          ${row('contrast', 'HIGH CONTRAST', p.contrast)}
          ${row('motion', 'ANIMATION', p.motion)}
          ${row('music', 'MUSIC', p.music)}
          ${row('voice', 'VOICE', voiceOn)}
        </div>
        <div class="sh-danger">
          <div class="sh-danger-t">DANGER ZONE</div>
          <button class="sh-btn danger" data-sh="wipe">
            <span class="sh-b-main">WIPE SAVE</span>
            <span class="sh-b-sub">deletes the run on this device. there is no undo.</span>
          </button>
        </div>
        <div class="sh-note">Everything is stored on this device only. Nothing leaves it except the update check, which you can turn off in SYSTEM.</div>
      </div>`;
  }

  function screenPeople() {
    const ppl = (typeof People !== 'undefined') ? People : null;
    if (!ppl) return '<div class="sh-wrap"><div class="sh-note">people module not loaded</div></div>';
    const live = ppl.cases.filter(c => !c.complete);
    const hist = ppl.history.slice(0, 6);
    const card = c => `
      <div class="sh-case">
        <div class="sh-case-t"><b>${esc(c.title)}</b><span>${esc(c.clientName)}</span></div>
        <div class="sh-case-n">${esc(c.name)}</div>
        <div class="sh-case-b">${esc(c.blurb)}</div>
        <div class="sh-case-p">¤${c.pay} · ${c.steps.filter(s => c.done[s]).length}/${c.steps.length} evidence</div>
      </div>`;
    return `
      <div class="sh-wrap">
        <div class="sh-head">
          <button class="sh-back" data-sh="home">◀ BACK</button>
          <h2>THE FILE</h2>
        </div>
        <div class="sh-sub">OPEN CASES · ${live.length}</div>
        <div class="sh-cases">${live.length ? live.map(card).join('') : '<div class="sh-note">no open cases. take one from the terminal: <b>case</b></div>'}</div>
        ${hist.length ? `<div class="sh-sub">CLOSED</div><div class="sh-cases">${hist.map(c => card(c)).join('')}</div>` : ''}
      </div>`;
  }

  const SCREENS = {
    home: screenHome, modes: screenModes, updates: screenUpdates, afk: screenAFK,
    options: screenOptions, people: screenPeople,
  };

  function render() {
    const root = el();
    if (!root) return;
    const fn = SCREENS[S.screen] || screenHome;
    const body = $('sh-body');
    if (body) body.innerHTML = fn();
    root.querySelectorAll('[data-sh]').forEach(b => {
      b.onclick = () => handle(b.dataset.sh);
    });
    root.querySelectorAll('[data-sh-mode]').forEach(b => {
      b.onclick = () => startMode(b.dataset.shMode);
    });
    root.querySelectorAll('[data-sh-opt]').forEach(b => {
      b.onclick = () => toggleOpt(b.dataset.shOpt);
    });
    root.querySelectorAll('[data-sh-text]').forEach(b => {
      b.onclick = () => setTextSize(+b.dataset.shText);
    });
    if (S.screen === 'updates') {
      const c = root.querySelector('[data-sh="check"]');
      if (c) c.onclick = () => checkUpdates();
    }
    if (S.screen === 'afk' && typeof AFK !== 'undefined') {
      root.querySelectorAll('[data-afk-job]').forEach(b => {
        b.onclick = () => { AFK.toggle(b.dataset.afkJob); render(); };
      });
      const m = root.querySelector('[data-afk-master]');
      if (m) m.onclick = () => {
        const on = !AFK.state.enabled;
        AFK.setEnabled(on);
        AudioSys[(on ? 'success' : 'deny')] && AudioSys[on ? 'success' : 'deny']();
        render();
      };
    }
  }

  /* ------------------------------------------------------------------
     ACTIONS
     ------------------------------------------------------------------ */
  function handle(action) {
    if (action === 'continue') { enter('resume'); return; }
    if (action === 'newrun') { startMode('campaign'); return; }
    if (action === 'afk') { S.screen = 'afk'; render(); return; }
    if (action === 'home' || action === 'modes' || action === 'updates' ||
        action === 'options' || action === 'people') {
      S.screen = action; render(); return;
    }
    if (action === 'wipe') {
      if (window.confirm && !window.confirm('Wipe this device\u2019s save? There is no undo.')) return;
      try {
        Object.keys(localStorage).filter(k => k.startsWith('gl_')).forEach(k => localStorage.removeItem(k));
      } catch (e) {}
      UI.toast('SAVE WIPED', 'red');
      render();
      return;
    }
  }

  function toggleOpt(id) {
    if (typeof Onboard === 'undefined') return;
    const p = Onboard.prefs;
    if (id === 'contrast') p.contrast = !p.contrast;
    if (id === 'motion') p.motion = !p.motion;
    if (id === 'music') {
      p.music = !p.music;
      if (typeof Music !== 'undefined' && Music.setEnabled) Music.setEnabled(p.music);
    }
    if (id === 'voice') {
      const cur = (() => { try { return localStorage.getItem('gl_voice') !== '0'; } catch (e) { return true; } })();
      if (typeof Voice !== 'undefined') Voice.setEnabled(!cur);
    }
    Onboard.savePrefs();
    Onboard.applyPrefs();
    render();
  }

  function setTextSize(n) {
    if (typeof Onboard === 'undefined') return;
    Onboard.prefs.textSize = n;
    Onboard.savePrefs();
    Onboard.applyPrefs();
    render();
  }

  function checkUpdates() {
    UI.toast('CHECKING CHANNEL…', 'dim');
    if (typeof Updater !== 'undefined' && Updater.check) {
      Updater.check(r => {
        UI.toast(r && r.updated ? 'UPDATE READY' : 'CHANNEL OK — you are current', 'gold');
        render();
      });
    } else {
      setTimeout(() => { render(); }, 400);
    }
  }

  /* ------------------------------------------------------------------
     ENTER / LEAVE
     ------------------------------------------------------------------ */
  function open() {
    const root = el();
    if (!root) return;
    root.classList.remove('hidden');
    S.open = true;
    document.body.classList.add('menu-open');
    S.screen = 'home';
    render();
    if (typeof Voice !== 'undefined' && Voice.init) Voice.init();
  }

  function close() {
    const root = el();
    if (!root) return;
    root.classList.add('hidden');
    S.open = false;
    document.body.classList.remove('menu-open');
  }

  /* the menu hands off to Main; Main runs consent, tutorial, or resume */
  function enter(how) {
    close();
    S.booted = true;
    if (typeof Main !== 'undefined' && Main.enterFromMenu) {
      Main.enterFromMenu(how);
    }
  }

  function startMode(mode) {
    close();
    S.booted = true;
    S.lastMode = mode;
    if (typeof Main !== 'undefined' && Main.enterFromMenu) {
      Main.enterFromMenu('mode:' + mode);
    }
  }

  /* ------------------------------------------------------------------
     INIT
     ------------------------------------------------------------------ */
  function init() {
    if (!el()) return;
    document.addEventListener('keydown', e => {
      if (S.open && e.key === 'Escape') { S.screen === 'home' ? close() : (S.screen = 'home', render()); }
    });
    open();
  }

  return { init, open, close, render,
    get isOpen() { return S.open; },
    get screen() { return S.screen; }, saveState, SCREENS };
})();
