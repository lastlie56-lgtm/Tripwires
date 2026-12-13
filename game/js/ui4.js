/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v4 — UI: HUD, MALL, BANK, STATS, DRAW, LAPTOP ============ */
/* v4 surfaces. Mounted on UI4 and exposed through UI so nothing else needs to
   know where the markup lives. */

const UI4 = (() => {
  const $ = id => document.getElementById(id);
  let mallTab = 'food';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ============================================================
     STATS TAB (the living panel)
     ============================================================ */
  function openStats() {
    UI.openSheetCustom('OPERATOR', body => {
      const S = Progress.S;
      const trustRows = Object.keys(Progress.S.trust).map(k =>
        `<div class="stat-trust-row"><span>${esc(k)}</span><div class="stat-mini"><i style="width:${Progress.S.trust[k]}%"></i></div><em>${Math.round(Progress.S.trust[k])}</em></div>`
      ).join('') || '<div class="stat-empty">no client trust yet</div>';

      const needRow = (key) => {
        const v = Math.round(Progress.get(key));
        return `<div class="stat-row">
          <div class="stat-icon">${Progress.STAT_META[key].icon}</div>
          <div class="stat-main"><div class="stat-top"><b>${Progress.STAT_META[key].label}</b><em>${v}%</em></div>
          <div class="stat-bar ${v < 25 ? 'low' : ''}"><i style="width:${v}%"></i></div></div>
        </div>`;
      };
      const stars = '★'.repeat(Math.round(S.wanted)) + '☆'.repeat(5 - Math.round(S.wanted));

      body.innerHTML = `
        <div class="stats-shell">
          <div class="lvl-card">
            <div class="lvl-badge">${S.level}</div>
            <div class="lvl-main">
              <div class="lvl-name">OPERATOR · LEVEL ${S.level}</div>
              <div class="lvl-xp-bar"><i style="width:${Math.round(100 * S.xp / Progress.xpFor(S.level))}%"></i></div>
              <div class="lvl-xp-num">${S.xp} / ${Progress.xpFor(S.level)} xp · next level: ${S.level + 1}</div>
            </div>
            <div class="lvl-cash">¤ ${Math.round(Story.state.credits)}</div>
          </div>

          <div class="stat-grid">
            ${needRow('hunger')} ${needRow('thirst')} ${needRow('energy')}
            <div class="stat-row">
              <div class="stat-icon">${Progress.STAT_META.wanted.icon}</div>
              <div class="stat-main"><div class="stat-top"><b>WANTED</b><em class="stars">${stars}</em></div>
              <div class="stat-bar wanted ${S.wanted >= 3 ? 'low' : ''}"><i style="width:${S.wanted * 20}%"></i></div></div>
            </div>
            ${needRow('skill')}
            <div class="stat-row">
              <div class="stat-icon">◉</div>
              <div class="stat-main"><div class="stat-top"><b>TRUST</b><em>${Progress.avgTrust()}</em></div>
              <div class="stat-bar"><i style="width:${Progress.avgTrust()}%"></i></div></div>
            </div>
          </div>

          <div class="sect">CLIENT TRUST</div>
          ${trustRows}

          <div class="sect">DAY ${S.day} · ${String(Math.floor(S.hours)).padStart(2, '0')}:${String(Math.round((S.hours % 1) * 60)).padStart(2, '0')}</div>
          <div class="stat-foot">
            <button class="btn" id="st-sleep">SLEEP</button>
            <button class="btn" id="st-scrub">SCRUB TRACES</button>
          </div>
        </div>`;
      body.querySelector('#st-sleep').onclick = () => { Progress.sleep(); openStats(); };
      body.querySelector('#st-scrub').onclick = () => {
        if (Mall.S.needsScrub) { Mall.scrubBank(); openStats(); }
        else if (Progress.S.wanted > 0) { Progress.coolWanted(1); Progress.gainXP(10, 'lay low'); openStats(); }
        else UI.toast('nothing to scrub — you are clean', 'dim');
      };
    });
  }

  /* ============================================================
     MALL
     ============================================================ */
  function openMall(tab) {
    mallTab = tab || mallTab;
    UI.openSheetCustom('THE MALL', body => {
      function draw() {
        const inv = Mall.S.inventory;
        let list = '';
        if (mallTab === 'food') {
          list = Mall.FOOD.map(f => {
            const ownedN = inv[f.id] || 0;
            const locked = !Progress.canUse(f.lvl || 1);
            const afford = Story.state.credits >= f.cost;
            return `<div class="mall-item ${locked ? 'locked' : ''}">
              <div class="mi-emoji">${f.emoji}</div>
              <div class="mi-main"><b>${esc(f.name)}</b><span>${esc(f.desc)}</span>
                <div class="mi-tags">${f.fill ? `<em>+${f.fill} ${f.kind === 'drink' ? 'thirst' : 'hunger'}</em>` : ''}${f.energy ? `<em>+${f.energy} energy</em>` : ''}</div>
              </div>
              <div class="mi-act">
                <button class="mall-buy ${locked || !afford ? 'dim' : ''}" data-buy="${f.id}">¤${f.cost}</button>
                ${ownedN ? `<button class="mall-use" data-use="${f.id}">USE ×${ownedN}</button>` : ''}
              </div>
            </div>`;
          }).join('');
        } else if (mallTab === 'gear') {
          list = Mall.GEAR.concat(Mall.LAPTOP.filter(l => l.cost > 0)).map(g => {
            const locked = !Progress.canUse(g.lvl || 1);
            const has = (inv[g.id] || 0) > 0;
            const afford = Story.state.credits >= g.cost;
            return `<div class="mall-item ${locked ? 'locked' : ''}">
              <div class="mi-emoji">${g.emoji}</div>
              <div class="mi-main"><b>${esc(g.name)}</b><span>${esc(g.desc)}</span>
                <div class="mi-tags"><em>LVL ${g.lvl || 1}</em>${has ? '<em class="owned">OWNED</em>' : ''}</div>
              </div>
              <div class="mi-act">${has ? '<span class="mall-owned">✓</span>' : `<button class="mall-buy ${locked || !afford ? 'dim' : ''}" data-buy="${g.id}">¤${g.cost}</button>`}</div>
            </div>`;
          }).join('');
        } else if (mallTab === 'crew') {
          list = Mall.crewList().map(c => {
            const locked = !Progress.canUse(c.lvl);
            return `<div class="mall-item crew ${locked ? 'locked' : ''} ${c.hired ? 'hired' : ''}">
              <div class="mi-emoji">${c.emoji}</div>
              <div class="mi-main"><b>${esc(c.name)}</b><span>${esc(c.desc)}</span>
                <div class="mi-tags"><em>LVL ${c.lvl}</em><em>SKILL ${c.skill}</em><em>${esc(c.tag)}</em></div>
              </div>
              <div class="mi-act">${c.hired
                ? `<button class="mall-fire" data-fire="${c.id}">LAY OFF</button>`
                : `<button class="mall-buy ${locked || Story.state.credits < c.dayRate ? 'dim' : ''}" data-hire="${c.id}">¤${c.dayRate}/day</button>`}
              </div>
            </div>`;
          }).join('');
        }
        body.innerHTML = `
          <div class="mall-head">
            <div class="mall-cash">¤ ${Math.round(Story.state.credits)}</div>
            <div class="mall-tabs">
              <button class="mt ${mallTab === 'food' ? 'on' : ''}" data-mt="food">FOOD & DRINK</button>
              <button class="mt ${mallTab === 'gear' ? 'on' : ''}" data-mt="gear">GEAR</button>
              <button class="mt ${mallTab === 'crew' ? 'on' : ''}" data-mt="crew">CREW</button>
            </div>
          </div>
          <div class="mall-list">${list}</div>
          <div class="mall-foot">buy food before a long night — hunger drains your energy, and low energy drops your success odds.</div>`;
        body.querySelectorAll('[data-mt]').forEach(b => b.onclick = () => { mallTab = b.dataset.mt; draw(); });
        body.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
          const id = b.dataset.buy;
          const item = Mall.FOOD.find(x => x.id === id) || Mall.GEAR.find(x => x.id === id) || Mall.LAPTOP.find(x => x.id === id);
          if (item && Mall.buy(item)) draw();
          else UI.setBars();
        });
        body.querySelectorAll('[data-use]').forEach(b => b.onclick = () => { Mall.consume(b.dataset.use); draw(); });
        body.querySelectorAll('[data-hire]').forEach(b => b.onclick = () => { if (Mall.hire(b.dataset.hire)) draw(); });
        body.querySelectorAll('[data-fire]').forEach(b => b.onclick = () => { Mall.fire(b.dataset.fire); draw(); });
        UI.refreshChips && UI.refreshChips();
      }
      draw();
    });
  }

  /* ============================================================
     LAPTOP / WORKBENCH
     ============================================================ */
  function openLaptop() {
    UI.openSheetCustom('THE LAPTOP', body => {
      const ownedParts = Mall.LAPTOP.filter(l => Mall.S.inventory[l.id] > 0 || l.id === 'deck_base').map(l => l.id);
      const slots = Mall.LAPTOP_PARTS.map(part => {
        const partItems = Mall.LAPTOP.filter(l => l.part === part);
        const current = partItems.find(p => ownedParts.includes(p.id));
        return `<div class="lap-slot ${current ? 'filled' : ''}">
          <div class="lap-slot-name">${part.toUpperCase()}</div>
          <div class="lap-slot-item">${current ? current.emoji + ' ' + esc(current.name) : '<span class="dim">empty</span>'}</div>
        </div>`;
      }).join('');
      body.innerHTML = `
        <div class="lap-shell">
          <div class="lap-screen">
            <div class="lap-brand">DECK<span>OS</span></div>
            <div class="lap-specs">
              <div>CPU${Mall.owned('deck_gpu') ? ' · RIG' : ' · stock'}</div>
              <div>RAM${Mall.owned('deck_ram') ? ' · 32GB' : ' · 8GB'}</div>
              <div>SSD${Mall.owned('deck_ssd') ? ' · 2TB' : ' · 256GB'}</div>
              <div>COOL${Mall.owned('deck_cool') ? ' · thermal' : ' · passive'}</div>
            </div>
          </div>
          <div class="lap-slots">${slots}</div>
          <div class="sect">UPGRADES TO FIT</div>
          <div class="lap-shop">
            ${Mall.LAPTOP.filter(l => l.cost > 0).map(l => {
              const owned = Mall.owned(l.id);
              const locked = !Progress.canUse(l.lvl);
              return `<div class="lap-up ${locked ? 'locked' : ''}">
                <span>${l.emoji}</span>
                <div class="lap-up-main"><b>${esc(l.name)}</b><small>${esc(l.desc)}</small></div>
                ${owned ? '<em class="owned">FITTED</em>' : `<button class="mall-buy ${locked || Story.state.credits < l.cost ? 'dim' : ''}" data-buy="${l.id}">¤${l.cost}</button>`}
              </div>`;
            }).join('')}
          </div>
          <div class="mall-foot">each part changes your odds: speed = faster cracks, brute = better seals, stealth = slower heat, flex = cleaner exits.</div>
        </div>`;
      body.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
        const item = Mall.LAPTOP.find(x => x.id === b.dataset.buy);
        if (item && Mall.buy(item)) openLaptop();
      });
      UI.refreshChips && UI.refreshChips();
    });
  }

  /* ============================================================
     BANK
     ============================================================ */
  function openBank() {
    UI.openSheetCustom('CREDIT UNION', body => {
      const odds = Mall.robberyOdds();
      const scrub = Mall.S.needsScrub;
      body.innerHTML = `
        <div class="bank-shell">
          <div class="bank-card">
            <div class="bank-top"><b>DISTRICT CREDIT UNION</b><span>acct ·· 4471</span></div>
            <div class="bank-balance">¤ ${Math.round(Mall.S.account).toLocaleString()}</div>
            <div class="bank-foot">member since day ${Progress.S.day}</div>
          </div>
          ${scrub ? `<div class="bank-warn">⚠ THE ACCOUNT IS FLAGGED. Every trace of the last visit is still on their ledger. Scrub it before it climbs.</div>` : ''}
          <div class="sect">THE VAULT</div>
          <div class="card">
            <div class="card-desc">A discrete withdrawal. The odds depend on your level, your gear, and how much nerve you have.</div>
            <div class="card-meta">success chance: <b class="${odds > 60 ? 'good' : odds > 35 ? 'mid' : 'bad'}">${odds}%</b> · on failure: wanted +1</div>
            <button class="btn primary" id="bank-rob">HIT THE VAULT</button>
            ${scrub ? '<button class="btn" id="bank-scrub">SCRUB THE TRACES</button>' : ''}
          </div>
          <div class="mall-foot">the bigger the deck, the more you can carry out. Every visit leaves a record — scrub it and it is as if you never went in.</div>
        </div>`;
      body.querySelector('#bank-rob').onclick = () => {
        if (Story.state.credits < 40) { UI.toast('you cannot afford the walk there', 'red'); return; }
        const r = Mall.robBank();
        if (r.ok) {
          UI.toast('VAULT OPEN — ¤' + r.take + ' withdrawn', 'gold');
          if (typeof Voice !== 'undefined') Voice.cash();
          Progress.gainXP(30, 'vault');
          openBank();
        } else {
          UI.toast('ALARM — the vault slammed shut. wanted +1', 'red');
          if (typeof Voice !== 'undefined') Voice.siren(1.2);
          openBank();
        }
      };
      const scrubBtn = body.querySelector('#bank-scrub');
      if (scrubBtn) scrubBtn.onclick = () => { Mall.scrubBank(); openBank(); };
    });
  }

  /* ============================================================
     THE DRAW (three cards)
     ============================================================ */
  function openDraw(ctx) {
    UI.openSheetCustom('THE DRAW', body => {
      function render() {
        body.innerHTML = `
          <div class="draw-shell">
            <div class="draw-intro">pick a card. the odds are yours for this operation — win and that way of working gets better, permanently.</div>
            <div class="draw-cards">
              ${Cards.CARDS.map(c => {
                const o = Cards.odds(c.id);
                return `<button class="draw-card ${c.tint}" data-card="${c.id}">
                  <div class="dc-glyph">${c.glyph}</div>
                  <div class="dc-name">${esc(c.name)}</div>
                  <div class="dc-tag">${esc(c.tagline)}</div>
                  <div class="dc-odds">${o}%<small>success</small></div>
                  <div class="dc-blurb">${esc(c.blurb)}</div>
                  <div class="dc-aff">affinity ${Math.round(Cards.S.affinity[c.id] || 0)}</div>
                </button>`;
              }).join('')}
            </div>
          </div>`;
        body.querySelectorAll('[data-card]').forEach(b => b.onclick = () => {
          AudioSys.cardFlip();
          const r = Cards.draw(b.dataset.card, ctx);
          renderResult(r);
        });
      }
      function renderResult(r) {
        const c = Cards.cardById(r.card);
        body.innerHTML = `
          <div class="draw-result ${r.win ? 'win' : 'lose'} ${c.tint}">
            <div class="dr-glyph">${c.glyph}</div>
            <div class="dr-title">${r.win ? 'CLEAN' : 'BURNED'}</div>
            <div class="dr-line">${esc(c.name)} · rolled ${r.roll} against ${r.chance}%</div>
            <div class="dr-body">${r.win
              ? (ctx === 'bank' ? 'The vault is cracked. You take the ledger and the cash and you walk out like a customer. Now scrub the record before anyone else reads it.' : 'It holds. Whatever you did tonight, it stuck. The deck remembers how.')
              : (ctx === 'bank' ? 'The vault discards you. Somewhere a camera got a clean look at your jaw. Want it to stay a jaw? Lay low.' : 'It comes apart in your hands. Shake it off, take the hit, and draw again — the odds go up every time you try.')}</div>
            <div class="dr-affinity">${esc(c.name)} affinity → ${Math.round(Cards.S.affinity[r.card] || 0)}</div>
            <button class="btn primary" id="dr-done">${r.win ? 'CONTINUE' : 'TRY AGAIN'}</button>
          </div>`;
        body.querySelector('#dr-done').onclick = () => {
          if (r.win && ctx === 'bank') { openBank(); }
          else if (r.win) { UI.closeSheet(); }
          else render();
        };
        UI.setBars();
        if (typeof Voice !== 'undefined') {
          if (r.win) Voice.speak(r.win ? 'It holds.' : '', 'rook', () => {});
        }
      }
      render();
    });
  }

  /* ============================================================
     HUD strip (always visible under the status bar)
     ============================================================ */
  function updateHUD() {
    const hud = $('v4-hud');
    if (!hud) return;
    const S = Progress.S;
    const pct = v => Math.max(0, Math.min(100, v));
    // <b> is the fill inside <i> the track: set width and announce the number
    const setBar = (id, val) => {
      const el = $(id);
      if (el) {
        el.style.width = pct(val) + '%';
        el.parentElement.parentElement.setAttribute('aria-label', id.replace('hud-', '') + ' ' + Math.round(pct(val)) + ' percent');
      }
    };
    setBar('hud-hunger', S.hunger);
    setBar('hud-thirst', S.thirst);
    setBar('hud-energy', S.energy);
    setBar('hud-xp', 100 * S.xp / Progress.xpFor(S.level));
    const lvl = $('hud-level'); if (lvl) lvl.textContent = S.level;
    const stars = $('hud-wanted');
    if (stars) {
      const n = Math.round(S.wanted);
      stars.textContent = '★'.repeat(n) + '☆'.repeat(5 - n);
      stars.className = 'hud-stars w' + n;
    }
    const dayEl = $('hud-day'); if (dayEl) dayEl.textContent = 'D' + S.day;
    // low-need pulses
    ['hunger', 'thirst', 'energy'].forEach(k => {
      const el = $('hud-' + k + '-wrap');
      if (el) el.classList.toggle('crit', S[k] < 22);
    });
    const bank = $('hud-bank');
    if (bank) bank.textContent = Mall.S.needsScrub ? '⚠' : '';
  }

  return { openStats, openMall, openLaptop, openBank, openDraw, updateHUD };
})();
