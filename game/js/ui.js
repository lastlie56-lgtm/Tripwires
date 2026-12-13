/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v2 — UI ============ */
const UI = (() => {
  const $ = id => document.getElementById(id);
  let mapRAF = 0, mapNodePos = {}, sheetOpen = false, currentSheet = null;

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ---------------- terminal ---------------- */
  function print(text, cls) {
    const div = document.createElement('div');
    div.className = 'ln' + (cls ? ' ' + cls : '');
    div.innerHTML = esc(text);
    $('term-out').appendChild(div);
    scrollBottom(); prune();
    return div;
  }
  function printHtml(html, cls) {
    const div = document.createElement('div');
    div.className = 'ln' + (cls ? ' ' + cls : '');
    div.innerHTML = html;
    $('term-out').appendChild(div);
    scrollBottom(); prune();
    return div;
  }
  function scrollBottom() { const sc = $('term-scroll'); sc.scrollTop = sc.scrollHeight; }
  function prune() { const out = $('term-out'); while (out.children.length > 500) out.removeChild(out.firstChild); }
  function clear() { $('term-out').innerHTML = ''; }
  function rule() { print('──────────────────────────────────────────', 'rule'); }

  /* ---------------- status ---------------- */
  function setNode() {
    const ip = Net.S.current;
    const h = ip ? Net.S.hosts[ip] : null;
    $('sb-node').textContent = ip ? `${h ? h.name : ip} · ${ip}` : '127.0.0.1 · deck';
    $('sb-node').style.color = ip ? 'var(--blue)' : 'var(--ph-dim)';
    setBars();
  }
  let lastCredits = -1;
  function setBars() {
    const tr = Math.round(Net.S.trace);
    $('sb-trace-fill').style.width = tr + '%';
    $('sb-trace-num').textContent = tr + '%';
    const heat = Math.round(Net.S.passive);
    $('sb-heat-fill').style.width = heat + '%';
    if (tr > 70) $('sb-trace-num').style.color = 'var(--red)';
    else if (tr > 35) $('sb-trace-num').style.color = 'var(--amber)';
    else $('sb-trace-num').style.color = 'var(--ph)';
    const c = Math.round(Story.state.credits);
    if (c !== lastCredits) { $('sb-credits').textContent = '¤ ' + c; lastCredits = c; }
    // badges live inside the grouped bar, which only renders visible tabs
    const un = Story.unreadCount();
    const b = $('com-badge');
    if (b) { b.textContent = un; b.classList.toggle('hidden', !un); }
    // phone badge
    if (typeof Phone !== 'undefined') {
      const pb = $('phone-badge');
      if (pb) {
        const pu = Phone.unreadTotal();
        pb.textContent = pu; pb.classList.toggle('hidden', !pu);
      }
    }
  }

  /* ---------------- chips ---------------- */
  function refreshChips() {
    const wrap = $('chips');
    wrap.innerHTML = '';
    const list = [];
    if (!Net.isConnected()) {
      list.push({ t: 'scan', c: 'scan' });
      if (Net.S.discovered.length) list.push({ t: 'nodes', c: 'nodes' });
      if (Story.activeContract()) list.push({ t: 'contract', c: 'contract', hot: true });
      list.push({ t: 'board', c: 'board' });
      list.push({ t: 'phone', c: 'phone' });
      list.push({ t: 'wire', c: 'wire' });
      if (typeof Campaign !== 'undefined' && Story.isTaskOpen('a04_cams')) list.push({ t: 'cam sweep', c: 'cam', hot: true });
      if (Story.isTaskOpen('c06_hold')) list.push({ t: 'hold the line', c: 'hold', hot: true });
      list.push({ t: 'help', c: 'help' });
    } else {
      list.push({ t: 'probe', c: 'probe' });
      const h = Net.currentHost();
      if (!Net.isRooted()) {
        if (h.needsCreds && !Net.isLoggedIn()) list.push({ t: 'login', c: 'login' });
        else list.push({ t: 'root', c: 'root' });
      } else {
        list.push({ t: 'ls', c: 'ls' });
        list.push({ t: 'ps', c: 'ps' });
        list.push({ t: 'wipe', c: 'wipe' });
        list.push({ t: 'cat', c: 'cat' });
        list.push({ t: 'dl', c: 'dl' });
      }
      if (Net.S.bounces.length) list.push({ t: 'bounce×' + Net.S.bounces.length, c: 'bounce', violet: true });
      else list.push({ t: 'bounce', c: 'bounce' });
      list.push({ t: 'disc', c: 'disconnect' });
    }
    list.forEach(ch => {
      const b = document.createElement('button');
      b.className = 'chip' + (ch.hot ? ' hot' : '') + (ch.violet ? ' violet' : '');
      b.textContent = ch.t;
      b.onclick = () => {
        AudioSys.key();
        const needArg = { cat: ' <file>', dl: ' <file>', connect: ' <ip>', bounce: ' ' };
        if (needArg[ch.c] !== undefined) {
          $('cmd').value = ch.c + needArg[ch.c];
          $('cmd').focus();
        } else Term.run(ch.c);
      };
      wrap.appendChild(b);
    });
  }

  /* ---------------- toasts ---------------- */
  function toast(msg, cls = '') {
    const wrap = $('toast-wrap');
    // never show the same message twice at once
    for (const t of wrap.children) {
      if (t.dataset.msg === msg && t.style.opacity !== '0') return;
    }
    // cap the stack at 3
    while (wrap.children.length >= 3) wrap.firstChild.remove();
    const d = document.createElement('div');
    d.className = 'toast ' + cls;
    d.dataset.msg = msg;
    d.textContent = msg;
    wrap.appendChild(d);
    setTimeout(() => { d.style.opacity = '0'; d.style.transition = 'opacity .4s'; }, 3000);
    setTimeout(() => d.remove(), 3600);
  }
  let mailToastAt = 0;
  function pingMail() {
    setBars();
    const now = Date.now();
    if (now - mailToastAt > 4000) {
      mailToastAt = now;
      toast('NEW MESSAGE — open COM', 'gold');
    }
  }
  function jobComplete(title) {
    AudioSys.success();
    toast('◆ JOB COMPLETE — ' + title, 'gold');
    setBars();
  }
  function contractComplete(c) {
    AudioSys.success();
    toast('¤ CONTRACT PAID — ' + c.pay + 'cr · ' + c.title, 'gold');
    setBars();
  }

  /* ---------------- sheet plumbing ---------------- */
  function openSheet(title, bodyFn) {
    $('sheet-title').textContent = title;
    $('sheet-body').innerHTML = '';
    $('sheet').classList.remove('hidden');
    sheetOpen = true;
    AudioSys.open();
    bodyFn($('sheet-body'));
    setBars();
  }
  function closeSheet() {
    if (typeof StreetUI !== 'undefined') { try { StreetUI.unmount(); } catch (e) {} }
    if (typeof StreetTab !== 'undefined' && StreetTab.close) { try { StreetTab.close(); } catch (e) {} }
    $('sheet').classList.add('hidden');
    sheetOpen = false; currentSheet = null;
    if (mapRAF) { cancelAnimationFrame(mapRAF); mapRAF = 0; }
    if (typeof FX !== 'undefined') FX.stopFace();
    refreshChips(); setNode();
  }

  /* ============ MAP ============ */
  function layoutNodes(w, h) {
    const ips = Net.allIps();
    mapNodePos = {};
    if (!ips.length) return;
    // concentric layout: tier 1 inner, higher tiers outward; campaign pinned ring 0
    const ring = { 1: 0.16, 2: 0.3, 3: 0.44 };
    const byTier = {};
    ips.forEach(ip => { const t = Net.S.hosts[ip].tier || 1; (byTier[t] = byTier[t] || []).push(ip); });
    const cx = w / 2, cy = h / 2;
    Object.entries(byTier).forEach(([tier, list]) => {
      const r = Math.min(w, h) * (ring[tier] || .3);
      list.forEach((ip, i) => {
        const a = (i / list.length) * Math.PI * 2 + (tier * .7) + .3;
        mapNodePos[ip] = { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * .78, tier: +tier };
      });
    });
  }

  function openMap() {
    currentSheet = 'map';
    openSheet('MESH MAP', body => {
      body.innerHTML = `
        <div class="trace-wrap">
          <div id="map-wrap" style="height:auto;aspect-ratio:1/1.2"><canvas id="map-canvas"></canvas></div>
          <div class="face-box"><canvas id="trace-face" aria-hidden="true"></canvas>
            <div class="face-cap" id="face-cap">LOOM · IDLE</div></div>
        </div>
        <div class="map-legend">
          <span><i style="background:var(--ph)"></i>mapped</span>
          <span><i style="background:var(--ph-faint)"></i>unknown</span>
          <span><i style="background:var(--blue)"></i>linked</span>
          <span><i style="background:var(--amber)"></i>rooted</span>
          <span><i style="background:var(--violet)"></i>bounce</span>
          <span><i style="background:var(--red)"></i>campaign</span>
        </div>
        <div class="map-hint">tap a mapped node to link it · unknown nodes resolve as you scan</div>`;
      const cv = body.querySelector('#map-canvas');
      const ctx = cv.getContext('2d');
      const faceCv = body.querySelector('#trace-face');
      if (faceCv && typeof FX !== 'undefined') {
        FX.stopFace(); FX.openFace(faceCv);
        const cap = body.querySelector('#face-cap');
        const upd = () => {
          if (!cap || !cap.isConnected) return;
          const t = Math.round(Net.S.trace);
          cap.textContent = Net.S.current
            ? (t > 70 ? 'LOOM · SNAPPING' : t > 35 ? 'LOOM · WATCHING' : 'LOOM · PRESENT')
            : (Onboard.getMode() === 'campaign' ? 'LOOM · IDLE' : 'ROOK · IDLE');
        };
        upd(); setInterval(upd, 900);
      }
      let dots = [], t0 = performance.now();

      function resize() {
        const r = cv.parentElement.getBoundingClientRect();
        cv.width = r.width * devicePixelRatio; cv.height = r.height * devicePixelRatio;
        ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
        layoutNodes(r.width, r.height);
      }
      resize();
      window.addEventListener('resize', resize);

      cv.onclick = e => {
        const rect = cv.getBoundingClientRect();
        const x = e.clientX - rect.left, y = e.clientY - rect.top;
        let best = null, bd = 24;
        Object.entries(mapNodePos).forEach(([ip, p]) => {
          if (!Net.S.discovered.includes(ip)) return;
          const d = Math.hypot(p.x - x, p.y - y);
          if (d < bd) { bd = d; best = ip; }
        });
        if (best) {
          const r = $('cmd');
          closeSheet();
          if (Net.S.current === best) print('already linked to ' + best, 'dim');
          else { r.value = ''; Term.run('connect ' + best); }
        }
      };

      function draw(now) {
        if (!sheetOpen || currentSheet !== 'map') return;
        const rect = cv.getBoundingClientRect();
        const w = rect.width, h = rect.height;
        ctx.clearRect(0, 0, w, h);

        // grid
        ctx.strokeStyle = 'rgba(99,255,162,.05)'; ctx.lineWidth = 1;
        for (let x = 0; x < w; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
        for (let y = 0; y < h; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

        const time = (now - t0) / 1000;
        // links
        const drawn = new Set();
        Net.allIps().forEach(ip => {
          const h1 = Net.S.hosts[ip];
          const p1 = mapNodePos[ip];
          if (!p1) return;
          (h1.links || []).forEach(o => {
            const p2 = mapNodePos[o];
            if (!p2) return;
            const key = [ip, o].sort().join('|');
            if (drawn.has(key)) return;
            drawn.add(key);
            const known = Net.S.discovered.includes(ip) && Net.S.discovered.includes(o);
            ctx.strokeStyle = known ? 'rgba(99,255,162,.2)' : 'rgba(99,255,162,.09)';
            ctx.setLineDash([4, 6]);
            ctx.lineDashOffset = -time * 8;
            ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
            ctx.setLineDash([]);
          });
        });
        // bounce chain pulses
        const chain = Net.S.bounces;
        let prev = mapNodePos[Net.S.current] || null;
        chain.forEach(ip => {
          const p = mapNodePos[ip];
          if (!p) return;
          if (prev) {
            ctx.strokeStyle = 'rgba(180,140,255,.5)'; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(p.x, p.y); ctx.stroke();
          }
          prev = p;
        });
        // nodes
        Net.allIps().forEach(ip => {
          const h1 = Net.S.hosts[ip];
          const p = mapNodePos[ip];
          if (!p) return;
          const known = Net.S.discovered.includes(ip);
          const rooted = Net.S.rooted[ip];
          const linked = Net.S.current === ip;
          const bounce = chain.includes(ip);
          let col = 'rgba(38,84,62,.85)';
          if (known) col = rooted ? '#ffc35e' : '#63ffa2';
          if (bounce) col = '#b48cff';
          if (linked) col = '#5ecfee';
          if (h1.campaign && known) col = linked ? '#5ecfee' : '#ff5f5f';
          const r = linked ? 6 : rooted ? 5 : known ? 4 : 3;
          // pulse ring on current
          if (linked) {
            const pr = 9 + Math.sin(time * 4) * 3;
            ctx.strokeStyle = 'rgba(94,207,238,.4)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(p.x, p.y, pr, 0, 7); ctx.stroke();
          }
          ctx.shadowColor = known ? col : 'transparent'; ctx.shadowBlur = known ? 10 : 0;
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
          ctx.shadowBlur = 0;
          // label
          if (known) {
            ctx.fillStyle = linked ? 'rgba(94,207,238,.95)' : 'rgba(99,255,162,.75)';
            ctx.font = '8px ui-monospace,monospace';
            ctx.textAlign = 'center';
            ctx.fillText(h1.name.length > 14 ? h1.name.slice(0, 13) + '…' : h1.name, p.x, p.y - 9);
            ctx.fillStyle = 'rgba(47,125,84,.8)'; ctx.font = '7px ui-monospace,monospace';
            ctx.fillText(String(h1.tier), p.x, p.y + 15);
          }
        });
        mapRAF = requestAnimationFrame(draw);
      }
      mapRAF = requestAnimationFrame(draw);
    });
  }

  /* ============ COM ============ */
  function openCom() {
    if (typeof Progress !== 'undefined' && Progress.markSeen) Progress.markSeen('mail_read');
    currentSheet = 'com';
    const list = Story.state.mail;
    openSheet('COM' + (Story.unreadCount() ? ' · ' + Story.unreadCount() + ' NEW' : ''), body => {
      if (!list.length) { body.innerHTML = '<p class="mail-date">No mail. Do a job. Get noticed.</p>'; return; }
      body.innerHTML = list.map((m, i) => `
        <div class="mail-item ${m.read ? '' : 'unread'}" data-i="${i}">
          <div class="mail-from">${esc(m.from)}</div>
          <div class="mail-sub">${esc(m.sub)}</div>
          <div class="mail-date">${esc(m.date)}</div>
        </div>`).join('');
      body.querySelectorAll('.mail-item').forEach(el => {
        el.onclick = () => {
          const m = Story.state.mail[+el.dataset.i];
          m.read = true;
          AudioSys.ping();
          openSheet(m.sub.toUpperCase(), b2 => {
            b2.innerHTML = `
              <div class="mail-from">${esc(m.from)}</div>
              <div class="mail-date" style="margin-top:4px">${esc(m.date)}</div>
              <div class="mail-body">${esc(m.body)}</div>
              <button class="btn" id="back-com">← COM</button>`;
            b2.querySelector('#back-com').onclick = openCom;
            setBars();
          });
          currentSheet = 'com';
          setBars();
        };
      });
    });
    // mark as read the moment you open the list? Hacknet does not; keep badge until read.
    setBars();
  }

  /* ============ JOBS ============ */
  function openJobs() {
    currentSheet = 'jobs';
    openSheet('JOBS', body => {
      const missions = Story.allMissions();
      if (!missions.length) { body.innerHTML = '<p class="mail-date">No jobs yet.</p>'; return; }
      body.innerHTML = missions.map(m => `
        <div class="job-block">
          <div class="job-title">${esc(m.title)}${m.complete
            ? ' <span style="color:var(--ph-dim)">· COMPLETE</span>'
            : m.locked ? ' <span style="color:var(--ph-faint)">· LOCKED</span>'
            : ' <span style="color:var(--amber)">· ACTIVE</span>'}</div>
          ${m.tasks.map(t => `<div class="task-line ${t.done ? 'done' : ''}">
            <span class="mark">${t.done ? '✓' : '·'}</span><span>${esc(t.text)}</span></div>`).join('')}
        </div>`).join('') +
        `<div class="sect">ENDLESS WORK</div>
         <div class="card">
           <div class="card-head"><span class="card-title">OPERATIONS LADDER</span>
             <span class="card-pay">${typeof Ops !== 'undefined' ? Ops.rank().name : ''}</span></div>
           <div class="card-desc">${typeof Ops !== 'undefined'
             ? ('tier ' + Ops.currentTier().id + ' · ' + Ops.currentTier().name + ' · streak ' + Ops.S.streak + ' · ' + Ops.S.clean + ' clean ops')
             : ''}</div>
           <div class="card-meta">the campaign ends. the city does not.</div>
           <button class="btn" id="jobs-ops">OPEN OPERATIONS</button>
         </div>`;
      const ob = body.querySelector('#jobs-ops');
      if (ob) ob.onclick = () => UIops.openBoard();
    });
  }

  /* ============ BOARD ============ */
  function openBoard() {
    currentSheet = 'board';
    Story.refreshContracts();
    const list = Story.getContracts().filter(c => !c.expired);
    const active = Story.activeContract();
    openSheet('CONTRACT BOARD', body => {
      let html = '';
      if (active) {
        html += `<div class="card live">
          <div class="card-head"><span class="card-title">ACTIVE · ${esc(active.title)}</span>
            <span class="card-pay">¤ ${active.pay}</span></div>
          <div class="card-desc">${esc(active.brief)}</div>
          <div class="card-meta">${esc(active.hint || '')}</div>
        </div><div class="sect">OPEN CONTRACTS</div>`;
      }
      const open = list.filter(c => !c.taken);
      if (!open.length) html += '<p class="mail-date">Board is quiet. More work comes with the next scan.</p>';
      open.forEach(c => {
        html += `<div class="card">
          <div class="card-head"><span class="card-title">${esc(c.title)}</span><span class="card-pay">¤ ${c.pay}</span></div>
          <div class="card-desc">${esc(c.brief)}</div>
          <div class="card-meta">expires in ${Math.ceil(c.expiresIn / 60)} min · rep +${c.rep || 1}</div>
          <button class="btn" data-c="${c.id}">TAKE</button>
        </div>`;
      });
      html += `<div class="sect">CAREER</div>
        <div class="card">
          <div class="card-desc">contracts paid: ${Story.state.completedContracts} · rep ${Story.state.rep} · heat ${Math.round(Net.S.passive)}% · times burned: ${Net.S.burned}</div>
          <div class="card-meta">heat decays only with a scrubber. disconnect hot and it follows you home.</div>
        </div>`;
      body.innerHTML = html;
      body.querySelectorAll('button[data-c]').forEach(b => {
        b.onclick = () => {
          const c = Story.takeContract(b.dataset.c);
          if (c) {
            AudioSys.ping();
            toast('Contract taken: ' + c.title, 'gold');
            closeSheet();
            if (c.kind === 'crossing') {
              // the crossing is a live minigame, not a terminal contract
              if (UI3 && UI3.openCamSweep) {
                UI3.openCamSweep(c.camLevel || 3, res => {
                  if (res && res.won) {
                    Story.completeContract();
                    Term.run('contract');
                  } else {
                    Story.state.flags.activeContract = null;
                    toast('crossing failed — the crew turned back', 'red');
                  }
                });
              }
            } else {
              Term.run('contract');
            }
          }
        };
      });
    });
  }

  /* ============ TOOLS ============ */
  const TOOLS = [
    { id: 'snoop', name: 'SNOOP', price: 120, desc: 'reveals a node\'s ports without probing. one shot.' },
    { id: 'amp', name: 'TRACE AMP', price: 240, desc: 'halves your active trace for 20 seconds. one shot.' },
    { id: 'proxy', name: 'PROXY ROTATE', price: 280, desc: 'zeroes your active trace instantly. one shot.' },
    { id: 'scrubber', name: 'HEAT SCRUBBER', price: 340, desc: 'erases your passive heat. one shot.' },
  ];
  function openTools() {
    currentSheet = 'tools';
    openSheet('TOOLS & HARDWARE', body => {
      let html = '<div class="sect">CONSUMABLES</div>';
      TOOLS.forEach(t => {
        const n = Net.S.tools[t.id] || 0;
        html += `<div class="tool-row">
          <div class="tool-info"><b>${t.name}</b> <span class="pill ${n ? 'own' : ''}">×${n}</span>
            <div>${t.desc}</div></div>
          <button class="btn ${Story.state.credits < t.price ? 'disabled' : ''}" data-t="${t.id}">¤ ${t.price}</button>
        </div>`;
      });
      html += '<div class="sect">HARDWARE</div>';
      html += `<div class="tool-row">
        <div class="tool-info"><b>CRACK TOOL</b> <span class="pill ${Net.S.upg.cracker ? 'own' : ''}">${Net.S.upg.cracker ? 'INSTALLED' : '—'}</span>
          <div>widens the strike zone window permanently.</div></div>
        <button class="btn ${Net.S.upg.cracker ? 'disabled' : ''}" data-u="cracker">¤ 320</button>
      </div>`;
      html += `<div class="tool-row">
        <div class="tool-info"><b>CPU</b> <span class="pill own">LV ${Net.S.upg.cpu}</span>
          <div>bounce chain capacity: ${Net.maxBounces()}. each hop slows the trace.</div></div>
        <button class="btn ${Net.S.upg.cpu >= 3 ? 'disabled' : ''}" data-u="cpu">¤ ${Net.S.upg.cpu === 1 ? 220 : 780}</button>
      </div>`;
      html += `<div class="tool-row">
        <div class="tool-info"><b>MODEM</b> <span class="pill own">LV ${Net.S.upg.modem}</span>
          <div>raw trace resistance: ×${Net.S.upg.modem === 1 ? '1.00' : Net.S.upg.modem === 2 ? '0.75' : '0.55'}.</div></div>
        <button class="btn ${Net.S.upg.modem >= 3 ? 'disabled' : ''}" data-u="modem">¤ ${Net.S.upg.modem === 1 ? 260 : 900}</button>
      </div>`;
      html += `<div class="sect">DOWNLOADS</div>`;
      if (!Net.S.files.length) html += '<p class="mail-date">No files extracted yet.</p>';
      Net.S.files.slice(0, 12).forEach(f => {
        html += `<div class="tool-row"><div class="tool-info"><b>${esc(f.name)}</b>
          <div>from ${esc(f.from)} · ${esc(f.ip)}</div></div>
          <button class="btn" data-f="${f.id}">VIEW</button></div>`;
      });
      body.innerHTML = html;
      body.querySelectorAll('button[data-t]').forEach(b => {
        b.onclick = () => {
          const t = TOOLS.find(x => x.id === b.dataset.t);
          const r = Net.buyTool(t.id, t.price);
          if (r.ok) { AudioSys.chime ? AudioSys.chime() : AudioSys.success(); toast(t.name + ' acquired', 'gold'); openTools(); }
          else toast(r.err, 'red');
          setBars();
        };
      });
      body.querySelectorAll('button[data-u]').forEach(b => {
        b.onclick = () => {
          const r = Net.buyUpgrade(b.dataset.u);
          if (r.ok) { AudioSys.success(); toast('Upgrade installed', 'gold'); openTools(); }
          else toast(r.err, 'red');
          setBars();
        };
      });
      body.querySelectorAll('button[data-f]').forEach(b => {
        b.onclick = () => {
          const f = Net.S.files.find(f => f.id === b.dataset.f);
          openSheet(f.name, b2 => {
            b2.innerHTML = `<div class="mail-date">from ${esc(f.from)} · ${esc(f.ip)}</div>
              <div class="mail-body">${esc(f.content)}</div>
              <button class="btn" id="back-tools">← TOOLS</button>`;
            b2.querySelector('#back-tools').onclick = openTools;
          });
          currentSheet = 'tools';
        };
      });
    });
  }

  /* ============ MANUAL ============ */
  function openHelp() {
    currentSheet = 'help';
    openSheet('MANUAL', body => {
      body.innerHTML = `<div class="mail-body" style="border:none;padding:0;margin:0">GHOSTLINE deck manual — Voss's notes, annotated.

THE LOOP
  scan                    find hosts on the mesh
  connect <ip>            open a session (starts the trace)
  probe                   enumerate ports
  crack <port>            timing pulse — tap inside the window
  login [user] [pass]     identity gate (uses a stored key if you omit)
  root                    escalate once the root port is open
  ls / cd / cat / dl      browse, read, extract
  rm <file>               destroy a file (root) — contracts love this
  mv <file> <dest>        move a file
  ps / kill <name|pid>    inspect and kill processes
  wipe                    scrub logs — cuts your trace

THE FILE — people
  case                    list open cases (clients, targets, evidence)
  thefile                 open the case board
  find <name>             search the district index for a person
  games                   list the minigames and what they are for
  play <game>             practise a minigame on its own

THE STREET — the district
  open STREET on the bar  walk somewhere; buying means standing there
  (the trail you leave must be scrubbed at home, on that tab)

STAYING ALIVE
  bounce <ip>             route through a mapped host (slower trace)
  bounce list / clear     inspect or drop the chain
  use <tool>              deploy a consumable
  disconnect              drop the link — heat follows you if you're hot

ECONOMY
  board                   contracts — take one, do the work, get paid
  tools                   buy consumables and hardware
  creds                   list keys you've found
  mail / tasks / map      the sheets

THE WIRE (darknet)
  wire                    open the .onion browser (WIRE tab)
  sites: deadfeed, quietwire, eyes, redboard, ferryman, names
  hidden: deadfeed.onion/vault (after the relay), lantern.onion (after the end)
  reading pages unlocks contacts, intel, and campaign leads

THE PHONE
  phone                   open the handset (PHONE tab)
  call <name>             dial: rook, mara, ferryman, quill
  say <n>                 answer a call line
  hangup                  end the call
  contacts unlock through the story and the wire

SPECIAL OPS
  cam                     camera sweep — keep a crew's corridor dark
  hold                    hold LANTERN's killswitch for eleven seconds
  side                    which side of the night you are on

FACTIONS
  ATTACKER  take the deck, publish the chain, cross the crew
  CATCHER   sworn bureau: inspect, intercept, contain
  both see the same night from opposite ends. one twist.

THE RULES
  · TRACE is the session clock. 100% and the door closes.
  · HEAT is your reputation with people who own guns. It never fully cools.
  · Credential-locked hosts want a login. Keys hide in files — cat everything.
  · Killing logd slows the trace. But watchdogs restart things.
</div>`;
    });
  }

  /* ============ STRIKE ============ */
  let strikeActive = false;
  function strike(port, hasCracker, done) {
    const service = Net.PORT_INFO[port] || 'PORT';
    $('strike-label').textContent = 'CRACKING ' + service + ' :' + port;
    $('strike').classList.remove('hidden');
    const hitsNeeded = 3;
    let hits = 0, pos = 0, dir = 1, speed = 0, zoneStart = 0, zoneW = 0;
    const track = $('strike-track'), marker = $('strike-marker'), zoneEl = $('strike-zone'), hitsEl = $('strike-hits');
    let active = true, raf = 0, last = performance.now();
    strikeActive = true;

    function newZone() {
      zoneW = Math.max(hasCracker ? 20 : 15, (hasCracker ? 34 : 28) - hits * 6 + Math.random() * 8);
      zoneStart = Math.random() * (100 - zoneW);
      zoneEl.style.left = zoneStart + '%'; zoneEl.style.width = zoneW + '%';
      speed = (hasCracker ? 50 : 62) + hits * 28 + Math.random() * 20;
    }
    newZone();
    function loop(now) {
      if (!active) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      pos += dir * speed * dt;
      if (pos >= 100) { pos = 100; dir = -1; }
      if (pos <= 0) { pos = 0; dir = 1; }
      marker.style.left = pos + '%';
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);
    function updHits() { hitsEl.textContent = '●'.repeat(hits) + '○'.repeat(Math.max(0, hitsNeeded - hits)); }
    updHits();
    function tap() {
      if (!active) return;
      if (pos >= zoneStart && pos <= zoneStart + zoneW) {
        hits++; updHits(); AudioSys.hit();
        if (hits >= hitsNeeded) {
          active = false; cancelAnimationFrame(raf);
          $('strike').classList.add('hidden');
          done(true);
        } else newZone();
      } else {
        hits = Math.max(0, hits - 1); updHits(); AudioSys.miss();
        track.style.transform = 'translateX(3px)';
        setTimeout(() => track.style.transform = '', 60);
      }
    }
    track.onclick = tap;
    $('strike-abort').onclick = () => {
      active = false; cancelAnimationFrame(raf);
      $('strike').classList.add('hidden');
      done(false, true);
    };
  }

  /* ============ TABS ============ */
  function setTab(tab) {
    // gates: a tab that has no use yet is not on the bar and cannot be opened
    if (typeof Nav !== 'undefined' && Nav.unlocked && !Nav.unlocked(tab)) {
      toast('not yet — that door opens later', 'dim');
      return;
    }
    if (typeof Nav !== 'undefined' && Nav.setActive) Nav.setActive(tab);
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
    if (tab === 'term') { closeSheet(); return; }
    closeSheet();
    if (tab === 'map') openMap();
    else if (tab === 'street') StreetTab.open();
    else if (tab === 'com') openCom();
    else if (tab === 'phone') { Phone.markReadAll ? Phone.markReadAll() : null; UI3.openPhone(); }
    else if (tab === 'wire') UI3.openWire();
    else if (tab === 'dispatch') UI3.openDispatch();
    else if (tab === 'mall') UI4.openMall();
    else if (tab === 'draw') UI4.openDraw('general');
    else if (tab === 'stats') UI4.openStats();
    else if (tab === 'people') PeopleUI.openBoard();
    else if (tab === 'afk') openAFK();
    else if (tab === 'jobs') openJobs();
    else if (tab === 'board') openBoard();
    else if (tab === 'tools') openTools();
    else if (tab === 'system') Onboard.openSystem();
    // keep tab highlighted after sheet opens
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
    if (typeof Rook !== 'undefined' && Rook.noteTabOpen) { try { Rook.noteTabOpen(tab); } catch (e) {} }
  }
  function openMapTab() { setTab('map'); }

  /* the in-deck view of idle operations; the shell has the full screen */
  function openAFK() {
    if (typeof AFK === 'undefined') return;
    if (!AFK.unlocked()) { UI.toast('IDLE OPS — ROOK has not opened this yet', 'amber'); return; }
    const s = AFK.summary();
    openSheet('IDLE OPS', body => {
      const rows = s.ledger.length ? s.ledger.slice(0, 10).map(l =>
        `<div class="afk-row"><span class="afk-time">${new Date(l.at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}</span>
         <span class="afk-text">${esc(l.text)}</span>
         <span class="afk-pay">${l.credits?'¤'+l.credits:''}${l.credits&&l.xp?' · ':''}${l.xp?'+'+l.xp:''}</span></div>`).join('')
        : '<div class="afk-empty">nothing settled yet</div>';
      body.innerHTML = `
        <div class="afk-top">
          <div class="afk-big"><b>¤${s.perHour}</b><span>per hour · ${s.active}/${s.total} jobs</span></div>
          <div class="afk-stat"><span>EARNED</span><b>¤${s.totalEarned}</b></div>
          <div class="afk-stat"><span>XP</span><b>+${s.totalXp}</b></div>
          <div class="afk-stat"><span>BONUS</span><b>+${s.bonus}%</b></div>
        </div>
        <div class="afk-jobs">${s.rates.map(r => `
          <button class="afk-job ${r.on?'on':''}" data-t-afk="${r.id}">
            <div class="afk-job-main"><b>${esc(r.label)}</b>
            <span>${r.perHour?'¤'+r.perHour+'/hr':''}${r.xpPerHour?' · +'+r.xpPerHour+' xp/hr':''}${r.trailPerHour?' · trail −'+r.trailPerHour.toFixed(1):''}</span></div>
            <i class="afk-sw">${r.on?'ON':'OFF'}</i>
          </button>`).join('')}</div>
        <div class="afk-ledger-h">LEDGER</div>
        <div class="afk-ledger">${rows}</div>
        <div class="sh-modnote" style="margin-top:12px">Idle work never costs you credits, heat or health, and never advances the story.</div>`;
      body.querySelectorAll('[data-t-afk]').forEach(b => {
        b.onclick = () => { AFK.toggle(b.dataset.tAfk); openAFK(); };
      });
    });
  }

  function openSheetCustom(title, bodyFn) { openSheet(title, bodyFn); }
  function openOps() { if (typeof UIops !== 'undefined') UIops.openBoard(); }

  function showLegal(key) {
    const doc = (typeof LEGAL !== 'undefined') ? LEGAL[key] : null;
    if (!doc) return;
    currentSheet = 'legal';
    openSheet(doc.title, body => {
      body.innerHTML = `<div class="legal-body">${esc(doc.body)}</div>
        <div class="biz-card">
          <b>${esc(STUDIO.name)} ${esc(GVERSION.version)}</b>
          <div>${esc(Fingerprint ? Fingerprint.notice() : 'Copyright © 2026 GHOSTLINE')}</div>
          <div>fingerprint ${esc(Fingerprint ? Fingerprint.short() : '—')} · stamped ${esc(Fingerprint ? Fingerprint.builtAt() : '—')}</div>
          <div>${esc(STUDIO.contactEmail)}</div>
        </div>
        <button class="btn" id="back-legal">← BACK</button>`;
      body.querySelector('#back-legal').onclick = () => Onboard.openSystem();
    });
  }

  function bindHandlers() {
    $('sheet-close').onclick = () => { AudioSys.key(); setTab('term'); };
    // tapping the dim backdrop closes the sheet (standard mobile pattern)
    $('sheet').addEventListener('pointerdown', (e) => {
      if (e.target === $('sheet')) { AudioSys.key(); setTab('term'); }
    });
    // keyboard: Escape closes any open sheet / overlay (accessibility promise)
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const sys = document.getElementById('sys-sheet');
      if (sys && !sys.classList.contains('hidden')) { sys.classList.add('hidden'); return; }
      if (!$('sheet').classList.contains('hidden')) { setTab('term'); return; }
      const gate = document.getElementById('gate');
      const modes = document.getElementById('modes');
      // gate/modes must not be skippable — only when a back path exists
      if (gate && getComputedStyle(gate).display !== 'none') return;
      if (modes && getComputedStyle(modes).display !== 'none') return;
    });
    $('sb-mute').onclick = () => { AudioSys.init(); AudioSys.resume(); AudioSys.toggleMute(); };
    document.querySelectorAll('.tab').forEach(t => t.onclick = () => { AudioSys.key(); setTab(t.dataset.tab); });
    // mapPing hook used by term
  }

  /* mapPing: subtle flash on map events (no-op unless map open) */
  function mapPing() {}

  return {
    print, printHtml, rule, clear, scrollBottom, esc,
    setNode, setBars, refreshChips, toast, pingMail, jobComplete, contractComplete,
    openCamSweep: (lv, done) => UI3.openCamSweep(lv, done),
    openHoldMinigame: done => UI3.openHoldMinigame(done),
    showTwist: f => UI3.showTwist(f),
    eventBanner: (t, c) => UI3.eventBanner(t, c),
    raidOverlay: on => UI3.raidOverlay(on),
    incomingCall: (id, c, on) => UI3.incomingCall(id, c, on),
    openPhoneTab: () => setTab('phone'),
    openWireTab: () => setTab('wire'),
    openDispatch: () => { if (UI3 && UI3.openDispatch) UI3.openDispatch(); },
    openMall: (t) => UI4.openMall(t),
    openBank: () => UI4.openBank(),
    openDraw: (ctx) => UI4.openDraw(ctx),
    openLaptop: () => UI4.openLaptop(),
    openStats: () => UI4.openStats(),
    openSheet, closeSheet, openMap, openCom, openJobs, openBoard, openTools, openHelp, openOps,
    openMapTab, setTab, openSheetCustom, showLegal,
    strike, bindHandlers, mapPing,
    isSheetOpen: () => sheetOpen,
  };
})();
