/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v3 — UI EXTENSIONS ============ */
/* Adds PHONE, WIRE, DISPATCH, event banners, raid overlay, twist reveal,
   cam-sweep and hold the line minigames. Mounted as UI3 so ui.js can expose
   them through the main UI namespace. */

const UI3 = (() => {
  const $ = id => document.getElementById(id);
  let phoneView = 'list';   // list | thread | call

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ============ EVENT BANNER ============ */
  function eventBanner(text, cls) {
    const el = $('event-banner');
    if (!el) return;
    el.textContent = text;
    el.className = 'show ' + (cls || '');
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.className = ''; }, 5200);
  }

  /* ============ RAID OVERLAY ============ */
  function raidOverlay(on) {
    const el = $('raid-overlay');
    if (!el) return;
    el.classList.toggle('hidden', !on);
    if (on) {
      AudioSys.alarm(1);
      document.body.classList.add('raid');
    } else {
      AudioSys.alarm(0);
      document.body.classList.remove('raid');
    }
  }

  /* ============ INCOMING CALL ============ */
  function incomingCall(id, contact, onAnswer) {
    const el = $('incoming-call');
    if (!el) return;
    el.innerHTML = `
      <div class="ic-card">
        <div class="ic-avatar">${contact.avatar || '◈'}</div>
        <div class="ic-info"><b>${esc(contact.name)}</b><span>${esc(contact.num)} · incoming</span></div>
        <div class="ic-btns">
          <button class="ic-answer" id="ic-answer">ANSWER</button>
          <button class="ic-decline" id="ic-decline">DECLINE</button>
        </div>
      </div>`;
    el.classList.remove('hidden');
    el.querySelector('#ic-answer').onclick = () => { el.classList.add('hidden'); onAnswer && onAnswer(); };
    el.querySelector('#ic-decline').onclick = () => el.classList.add('hidden');
    AudioSys.ping();
  }

  /* ============ PHONE ============ */
  function openPhone() {
    if (typeof Progress !== 'undefined' && Progress.markSeen) Progress.markSeen('phone_used');
    phoneView = 'list';
    renderPhone();
  }

  function renderPhone() {
    const list = Phone.list();
    UI.openSheetCustom('PHONE', body => {
      body.innerHTML = `
        <div class="phone-shell">
          <div class="phone-status"><span>${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span><span class="phone-carrier">LOCAL ONLY</span></div>
          <div class="phone-screen" id="phone-screen"></div>
          <div class="phone-home"><button id="phone-back">◀</button><button id="phone-hang" class="hidden">HANG UP</button></div>
        </div>`;
      const scr = body.querySelector('#phone-screen');
      const backBtn = body.querySelector('#phone-back');
      const hangBtn = body.querySelector('#phone-hang');

      function drawList() {
        phoneView = 'list';
        hangBtn.classList.add('hidden');
        scr.innerHTML = `
          <div class="phone-head">CONTACTS <small>${list.length} known</small></div>
          ${list.length ? list.map(c => {
            const unread = (Phone.thread(c.id) || []).filter(m => m.unread).length;
            return `<div class="pcontact" data-c="${c.id}">
              <div class="pc-avatar ${c.tint}">${c.avatar}</div>
              <div class="pc-main"><b>${esc(c.name)}</b><span>${esc(c.role)}</span></div>
              ${unread ? `<em class="pc-unread">${unread}</em>` : ''}
            </div>`;
          }).join('') : '<p class="mail-date" style="padding:16px">No contacts yet. The wire has a tip line.</p>'}
          <div class="phone-sect">RECENT</div>
          ${Phone.state.callLog.slice(-4).reverse().map(l => `<div class="pcall">${esc((Phone.get(l.id) || {}).name || l.id)} · ${new Date(l.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</div>`).join('') || '<div class="pcall dim">no calls yet</div>'}`;
        scr.querySelectorAll('.pcontact').forEach(el => el.onclick = () => drawThread(el.dataset.c));
      }

      function drawThread(id) {
        phoneView = 'thread';
        Phone.markRead(id);
        if (typeof Voice !== 'undefined') Voice.stop();
    if (typeof Music !== 'undefined') Music.duck(0.2);
        const c = Phone.get(id);
        const th = Phone.thread(id);
        scr.innerHTML = `
          <div class="phone-head">${esc(c.name)} <small>${esc(c.num)}</small></div>
          <div class="pthread" id="pthread">
            ${th.length ? th.map(m => `<div class="pmsg ${m.from}">${esc(m.text)}</div>`).join('') : '<div class="pmsg them dim">no messages yet — call them.</div>'}
          </div>
          <div class="pactions">
            <button id="p-call">CALL</button>
            <button id="p-sms">TEXT</button>
            ${Phone.get(id).desc ? `<button id="p-info">INFO</button>` : ''}
          </div>`;
        const thEl = scr.querySelector('#pthread');
        thEl.scrollTop = thEl.scrollHeight;
        scr.querySelector('#p-call').onclick = () => drawCall(id);
        scr.querySelector('#p-sms').onclick = () => {
          const txt = prompt('message:');
          if (txt && txt.trim()) {
            Phone.state.threads[id] = Phone.state.threads[id] || [];
            Phone.state.threads[id].push({ from: 'you', text: txt.trim(), t: Date.now(), unread: false });
            drawThread(id);
          }
        };
        const infoBtn = scr.querySelector('#p-info');
        if (infoBtn) infoBtn.onclick = () => { UI.toast(c.desc, 'dim'); };
      }

      function drawCall(id) {
        phoneView = 'call';
        const node = Phone.startCall(id);
        if (!node) { UI.toast('no line to that number.', 'red'); return drawList(); }
        hangBtn.classList.remove('hidden');
        const renderNode = (n) => {
          if (typeof Voice !== 'undefined' && Voice.speak) {
            if (typeof Music !== 'undefined') Music.duck(25);
        Voice.speak(n.them, id);
          }
          scr.innerHTML = `
            <div class="pcall-screen">
              <div class="pcall-avatar">${n.contact.avatar}</div>
              <div class="pcall-name">${esc(n.contact.name)}</div>
              <div class="pcall-line">${esc(n.them)}</div>
              ${n.opts.length ? `<div class="pcall-opts">${n.opts.map((o, i) => `<button data-o="${i}">▸ ${esc(o.text)}</button>`).join('')}</div>`
                : `<button class="btn primary" id="pc-end">END CALL</button>`}
            </div>`;
          scr.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
            const nx = Phone.choose(+b.dataset.o);
            if (nx) renderNode(nx);
          });
          const end = scr.querySelector('#pc-end');
          if (end) end.onclick = () => { Phone.endCall(); hangBtn.classList.add('hidden'); drawThread(id); };
        };
        renderNode(node);
      }

      backBtn.onclick = () => {
        if (Phone.inCall()) { Phone.endCall(); hangBtn.classList.add('hidden'); }
        if (phoneView !== 'list') drawList();
      };
      hangBtn.onclick = () => { Phone.endCall(); hangBtn.classList.add('hidden'); drawList(); };
      drawList();
    });
  }

  /* ============ WIRE (darknet browser) ============ */
  let wireCurrent = null;
  function openWire(url) {
    if (!wireCurrent) wireCurrent = 'deadfeed.onion';
    if (url) wireCurrent = url;
    UI.openSheetCustom('THE WIRE · .onion', body => {
      function draw() {
        const site = Wire.current() || Wire.byUrl(wireCurrent);
        const avail = Wire.available();
        body.innerHTML = `
          <div class="wire-bar">
            <span class="wire-onion">⧉</span>
            <input id="wire-url" value="${esc(wireCurrent)}" spellcheck="false" autocomplete="off" aria-label="onion address">
            <button id="wire-go">GO</button>
          </div>
          <div class="wire-body" id="wire-body">
            ${site ? renderSite(site) : `<div class="wire-404">no such address on the wire.<br><small>known sites:</small><div class="wire-index">${avail.map(s => `<div class="wire-link" data-url="${s.url}"><b>${esc(s.name)}</b><span>${esc(s.url)}</span><em>${esc(s.kind)}</em></div>`).join('')}</div></div>`}
          </div>`;
        const go = () => {
          const v = body.querySelector('#wire-url').value.trim();
          const r = Wire.go(v);
          if (!r.ok) { UI.toast(r.err, 'red'); wireCurrent = v; draw(); return; }
          wireCurrent = v;
          if (typeof Campaign !== 'undefined') Campaign.wireVisited(r.site.id);
          AudioSys.open();
          draw();
        };
        body.querySelector('#wire-go').onclick = go;
        body.querySelector('#wire-url').onkeydown = e => { if (e.key === 'Enter') go(); };
        body.querySelectorAll('.wire-link').forEach(l => l.onclick = () => { body.querySelector('#wire-url').value = l.dataset.url; go(); });
        body.querySelector('#wire-body').querySelectorAll('[data-dial]').forEach(d => d.onclick = () => {
          const id = d.dataset.dial;
          Phone.unlock(id);
          Phone.sms(id, id === 'mara' ? 'you found the tip line. call me.' : 'a tariff sheet is not a conversation. call me.');
          UI.toast('CONTACT ADDED — ' + ((Phone.get(id) || {}).name || id), 'gold');
        });
      }
      function renderSite(s) {
        try { return `<div class="wire-site">${s.render()}</div>`; }
        catch (e) { return '<div class="wire-404">site failed to render. the wire is held together with tape.</div>'; }
      }
      draw();
    });
  }

  /* ============ DISPATCH (catcher-only) ============ */
  function openDispatch() {
    UI.openSheetCustom('DISPATCH · district bureau', body => {
      const attacks = (Story.state.flags.incomingAttacks || 0);
      const wave = Events.state.wave;
      const evLog = Events.log().slice(0, 14);
      body.innerHTML = `
        <div class="dispatch-shell">
          <div class="dispatch-status">
            <span class="ds-dot ${attacks ? 'red' : 'ok'}"></span>
            <b>${attacks ? attacks + ' OPEN INTRUSIONS' : 'DISTRICT QUIET'}</b>
            <span class="dim">· evidence ${Campaign.state.evidence}</span>
            ${wave ? `<span class="wave-live">WAVE ${wave.left} LEFT</span>` : ''}
          </div>
          <div class="sect">INCIDENT FEED</div>
          ${evLog.length ? evLog.map(e => `<div class="dlog ${e.cls || ''}"><span class="dtime">${new Date(e.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span> ${esc(e.text)}</div>`).join('')
            : '<p class="mail-date">No incidents yet. The district is behaving.</p>'}
          <div class="sect">FIELD NOTES</div>
          <div class="card"><div class="card-desc">You are the catcher. Your job is not to win. Your job is to notice.</div>
          <div class="card-meta">waves escalate as the campaign moves. keep an eye on the status bar.</div></div>
        </div>`;
      if (typeof Campaign !== 'undefined') Campaign.dispatched();
    });
  }

  /* ============ CAM SWEEP MINIGAME ============ */
  function openCamSweep(level, done) {
    UI.openSheetCustom('CAM SWEEP · keep them moving', body => {
      body.innerHTML = `
        <div class="cam-wrap">
          <canvas id="cam-canvas" width="640" height="400"></canvas>
          <div class="cam-help">TAP a camera's red dot to blind it for a beat. Keep the crew (blue) out of live beams. Alarm hits 100% and the run fails. Enter/Space blinds the nearest camera. Esc aborts.</div>
        </div>`;
      const cv = body.querySelector('#cam-canvas');
      AudioSys.init && AudioSys.init();
      CamGrid.open(cv, level, res => {
        AudioSys.enter();
        UI.toast(res.won ? 'CORRIDOR CLEAR · score ' + res.score : 'SWEEP FAILED · alarm ' + res.alarm + '%', res.won ? 'gold' : 'red');
        UI.closeSheet();
        if (done) done(res);
      });
    });
    // close hook
    const origClose = UI.closeSheet;
    const hook = () => { CamGrid.close(); };
    const sheetEl = $('sheet');
    const mo = new MutationObserver(() => {
      if (sheetEl.classList.contains('hidden')) { hook(); mo.disconnect(); }
    });
    mo.observe(sheetEl, { attributes: true });
  }

  /* ============ HOLD THE LINE (catcher c06) ============ */
  function openHoldMinigame(done) {
    UI.openSheetCustom('HOLD THE LINE · eleven seconds', body => {
      body.innerHTML = `
        <div class="hold-wrap">
          <div class="hold-timer" id="hold-t">11.0</div>
          <div class="hold-desc">LANTERN is trying to fire. Keep the cursor inside the spine. Every slip feeds it.</div>
          <div class="hold-stage" id="hold-stage"><div class="hold-spine" id="hold-spine"><div class="hold-cursor" id="hold-cursor"></div></div></div>
          <div class="hold-integrity"><i id="hold-int"></i></div>
          <div class="hold-help">Drag inside the spine. Release and it drifts. 11 seconds. Do not blink.</div>
        </div>`;
      const stage = body.querySelector('#hold-stage');
      const spine = body.querySelector('#hold-spine');
      const cursor = body.querySelector('#hold-cursor');
      const timer = body.querySelector('#hold-t');
      const intBar = body.querySelector('#hold-int');
      let pos = 0.5, vel = 0, holding = false, tLeft = 11, integrity = 100, raf, last = performance.now();
      let dragging = false;

      function setPosFromEvent(e) {
        const r = spine.getBoundingClientRect();
        const x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
        pos = Math.max(0.04, Math.min(0.96, x / r.width));
      }
      stage.addEventListener('pointerdown', e => { dragging = true; holding = true; setPosFromEvent(e); });
      window.addEventListener('pointermove', e => { if (dragging) setPosFromEvent(e); });
      window.addEventListener('pointerup', () => { dragging = false; holding = false; });
      window.addEventListener('keydown', function keyH(e) {
        if (!document.body.contains(stage)) { window.removeEventListener('keydown', keyH); return; }
        if (e.key === 'ArrowLeft') { pos = Math.max(0.04, pos - 0.03); holding = true; setTimeout(() => holding = false, 120); }
        if (e.key === 'ArrowRight') { pos = Math.min(0.96, pos + 0.03); holding = true; setTimeout(() => holding = false, 120); }
      });

      function frame(now) {
        const dt = Math.min(.05, (now - last) / 1000); last = now;
        if (!document.body.contains(stage)) { cancelAnimationFrame(raf); return; }
        tLeft -= dt;
        // LANTERN pushes the cursor
        vel += (Math.random() - 0.5) * 2.2 * dt;
        if (!holding) pos += vel * dt;
        if (pos < 0.04 || pos > 0.96) { pos = Math.max(.04, Math.min(.96, pos)); vel *= -0.5; integrity -= 14 * dt; }
        cursor.style.left = (pos * 100) + '%';
        if (!holding) integrity -= 1.2 * dt;
        else integrity = Math.min(100, integrity + 2.2 * dt);
        intBar.style.width = Math.max(0, integrity) + '%';
        timer.textContent = Math.max(0, tLeft).toFixed(1);
        if (tLeft <= 0) {
          cancelAnimationFrame(raf);
          const win = integrity > 25;
          UI.closeSheet();
          UI.toast(win ? 'LANTERN HELD · the archive survives' : 'THE SWITCH FIRED · you were too slow', win ? 'gold' : 'red');
          if (win && done) done();
          return;
        }
        if (integrity <= 0) {
          cancelAnimationFrame(raf);
          UI.closeSheet();
          UI.toast('THE SPINE SLIPPED · LANTERN fired', 'red');
          return;
        }
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
    });
  }

  /* ============ THE TWIST ============ */
  function showTwist(faction) {
    const el = $('twist-overlay');
    if (!el) return;
    const isAttacker = faction === 'attacker';
    el.innerHTML = `
      <div class="twist-stage">
        <div class="twist-crt">
          <div class="twist-line t1">THE QUIET DISTRICT</div>
          <div class="twist-line t2">was never a company.</div>
          <div class="twist-line t3">QUIETLINE was the name ROOK left</div>
          <div class="twist-line t1">for whoever came next.</div>
          <div class="twist-gap"></div>
          <div class="twist-line t2">The archive was the deck.</div>
          <div class="twist-line t3">The district was the circuit.</div>
          <div class="twist-line t1">You were the current.</div>
          <div class="twist-gap"></div>
          <div class="twist-line t3">${isAttacker
            ? 'You were hired to expose a machine.'
            : 'You were hired to protect a machine.'}</div>
          <div class="twist-line t2">The machine was the file.</div>
          <div class="twist-line t3">The file was the second hire.</div>
          <div class="twist-gap"></div>
          <div class="twist-line t1">And the second hire</div>
          <div class="twist-line t1">was you.</div>
          <div class="twist-gap"></div>
          <div class="twist-line t3 dim">"ghosts do not haunt. we finish."</div>
          <div class="twist-line t3 dim">— Q. VASQUEZ, signed by nobody</div>
        </div>
        <button class="btn primary twist-btn" id="twist-continue">OPEN THE FILE</button>
      </div>`;
    el.classList.remove('hidden');
    AudioSys.alarm(0.4);
    if (typeof FX !== 'undefined') FX.glitch(1, 2400);
    setTimeout(() => AudioSys.alarm(0), 3200);
    el.querySelector('#twist-continue').onclick = () => {
      el.classList.add('hidden');
      AudioSys.enter();
      openTwistFile(faction);
    };
  }

  function openTwistFile(faction) {
    UI.openSheetCustom('THE SECOND HIRE', body => {
      body.innerHTML = `
        <div class="twist-file">
          <div class="tw-head">CASE FILE · SEALED · NOW OPEN</div>
          <p class="wire-p">The district responded to both sides of the same night. On one end, a deck that took a lamp post. On the other, a bureau that swore to protect it.</p>
          <p class="wire-p">There was never a QUIETLINE HOLDINGS. The lease was a name ROOK invented so that the deck would have something to chase. The archive, the grid, the killswitch — every part of it was the same file, wearing a different company's coat.</p>
          <p class="wire-p">${faction === 'attacker'
            ? 'The second hire — the one who came after ROOK — wrote the contract that sealed the archive. They signed it with the name of the district. They signed it with <mark>your</mark> name.'
            : 'The second hire — the transfer notice, the one you signed — was written by the bureau to seal the archive. It was written before you were born onto the wire. It was written for <mark>whoever held the switch</mark>.'}</p>
          <p class="wire-p">Q. Vasquez left one line unfinished. It was not a bug. It was an invitation.</p>
          <div class="tw-quote">"Trust the one who—"</div>
          <p class="wire-p">Finish it.</p>
          <div class="tw-end">
            <button class="btn primary" id="tw-free">FREE PLAY — keep the mesh</button>
            <button class="btn" id="tw-again">OTHER SIDE — play it from the other end</button>
          </div>
          <div class="tw-credit">GHOSTLINE ${typeof GVERSION !== 'undefined' ? GVERSION.version : '4.1'} · deck os · failsafe edition<br><span class="dim">thank you for finishing the sentence.</span></div>
        </div>`;
      body.querySelector('#tw-free').onclick = () => {
        UI.closeSheet();
        Story.state.flags.published = true;
        UI.toast('FREE PLAY — the district stays open. BOARD is live.', 'gold');
      };
      body.querySelector('#tw-again').onclick = () => {
        UI.closeSheet();
        const other = faction === 'attacker' ? 'catcher' : 'attacker';
        if (confirm('Switch to the ' + other.toUpperCase() + ' campaign? Your current run will reset.')) {
          Game.beginCampaign(other);
        }
      };
    });
  }

  return {
    openPhone, openWire, openDispatch,
    eventBanner, raidOverlay, incomingCall,
    openCamSweep, openHoldMinigame, showTwist, openTwistFile,
  };
})();
