/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v5 — STREET tab: map, travel, shop counters ===== */
/* The tab that makes leaving the flat a real decision. Layout:
     [ district map ]  ->  tap a place to preview the walk and its trail cost
     [ route card   ]  ->  what the walk costs, with GO / STAY
     [ counter      ]  ->  what is actually for sale where you are standing
     [ trail strip  ]  ->  how visible you are, and the scrub button
*/

const StreetTab = (() => {
  const esc = s => String(s).replace(/[&<>"]/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let selected = null;      // place being previewed
  let bodyEl = null;

  /* ------------------------------------------------------------------ */
  function trailBand() {
    const t = Street.S.trail;
    if (t < 12) return { label: 'CLEAN', cls: 'ok' };
    if (t < 32) return { label: 'THIN', cls: 'ok' };
    if (t < 55) return { label: 'WARM', cls: 'warn' };
    if (t < 78) return { label: 'HOT', cls: 'bad' };
    return { label: 'BURNING', cls: 'bad' };
  }

  function hereName() {
    const p = Street.place(Street.S.at);
    return p ? p.name : 'SOMEWHERE';
  }

  /* ------------------------------------------------------------------
     the counter at a place — this is where buying actually happens
     ------------------------------------------------------------------ */
  function stockFor(id) {
    if (id === 'mall') return Mall.FOOD.filter(f => f.kind !== 'boost');
    if (id === 'market') return Mall.FOOD.filter(f => f.kind === 'food');
    if (id === 'clinic') return Mall.FOOD.filter(f => f.kind === 'boost');
    if (id === 'tech') return Mall.GEAR.concat(Mall.LAPTOP.filter(l => l.cost > 0));
    return [];
  }

  function counterHTML() {
    const at = Street.S.at;
    const pl = Street.place(at);
    const items = stockFor(at);

    if (at === 'home') {
      return `<div class="st-counter">
        <div class="st-c-head"><b>YOUR FLAT</b><span>the desk is here</span></div>
        <div class="st-c-note">Buying from the desk still works — SYSTEM → MALL — but everything
        you order that way arrives late and costs a delivery fee. Going out is cheaper and
        builds the district around you.</div>
        <div class="st-c-actions">
          <button class="btn" data-st-go="mall">MALL</button>
          <button class="btn" data-st-go="tech">TECH</button>
          <button class="btn" data-st-go="clinic">CLINIC</button>
          <button class="btn" data-st-go="market">MARKET</button>
          <button class="btn" data-st-go="street">THE ROW</button>
          <button class="btn" data-st-go="bank">BANK</button>
        </div>
      </div>`;
    }

    if (at === 'street') {
      return `<div class="st-counter">
        <div class="st-c-head"><b>SABLE STREET · THE ROW</b><span>${esc(pl && pl.desc ? pl.desc : '')}</span></div>
        <div class="st-c-note">Four bars, one barman who remembers faces, and a rail that
        drowns out whatever is said underneath it. Buy a round and people talk.</div>
        <div class="st-c-actions">
          <button class="btn primary" data-st-round="1">BUY A ROUND · ¤60</button>
          <button class="btn" data-st-home="1">GO HOME</button>
        </div>
      </div>`;
    }

    if (!items.length) {
      return `<div class="st-counter">
        <div class="st-c-head"><b>${esc(pl ? pl.name : at)}</b><span>${esc(pl ? pl.desc : '')}</span></div>
        <div class="st-c-note">Nothing for sale here. ${at === 'street'
          ? 'Buy someone a drink and they might talk — check JOBS for what the row knows.'
          : at === 'underpass' ? 'No cameras down here. Walk through, do not linger.'
          : at === 'bank' ? 'The ledger is open. BANK is under the MALL tab.'
          : ''}</div>
      </div>`;
    }

    const inv = Mall.S.inventory;
    const rows = items.map(it => {
      const locked = !Progress.canUse(it.lvl || 1);
      const afford = Story.state.credits >= it.cost;
      const owned = inv[it.id] || 0;
      const tags = [];
      if (it.fill) tags.push(`+${it.fill} ${it.kind === 'drink' ? 'thirst' : 'hunger'}`);
      if (it.energy) tags.push(`+${it.energy} energy`);
      if (it.lvl && it.lvl > 1) tags.push(`LVL ${it.lvl}`);
      return `<div class="st-item ${locked ? 'locked' : ''}">
        <div class="st-i-ico">${it.emoji || '▫'}</div>
        <div class="st-i-main">
          <b>${esc(it.name)}</b>
          <span>${esc(it.desc || '')}</span>
          <div class="st-i-tags">${tags.map(t => `<em>${esc(t)}</em>`).join('')}</div>
        </div>
        <div class="st-i-act">
          <button class="st-buy ${locked || !afford ? 'dim' : ''}" data-st-buy="${it.id}">¤${it.cost}</button>
          ${owned ? `<button class="st-use" data-st-use="${it.id}">USE ×${owned}</button>` : ''}
        </div>
      </div>`;
    }).join('');

    return `<div class="st-counter">
      <div class="st-c-head"><b>${esc(pl.name)}</b><span>${esc(pl.desc)}</span></div>
      <div class="st-stock">${rows}</div>
    </div>`;
  }

  /* ------------------------------------------------------------------ */
  function routeHTML() {
    if (!selected || selected === Street.S.at) return '';
    const pl = Street.place(selected);
    const pv = Street.preview(selected);
    const riskCls = pv.risk === 'low' ? 'ok' : pv.risk === 'medium' ? 'warn' : 'bad';
    return `<div class="st-route">
      <div class="st-r-top">
        <b>WALK TO ${esc(pl.short)}</b>
        <span class="st-r-risk ${riskCls}">${esc(pv.risk.toUpperCase())} RISK</span>
      </div>
      <div class="st-r-stats">
        <span><i>◆</i>${pv.minutes} min</span>
        <span><i>◉</i>+${pv.gain} trail</span>
        <span><i>⌗</i>${pv.path.length - 1} streets</span>
      </div>
      <div class="st-r-act">
        ${(() => { const d = Street.dangerTo(selected); return `
          <div class="st-danger ${d.band}">
            <span class="st-d-label">${d.label}</span>
            <span class="st-d-stat">recognition ${d.recognition}%</span>
            <span class="st-d-stat">patrol ${d.patrol}%</span>
            ${d.night ? '<span class="st-d-stat night">night</span>' : ''}
          </div>`; })()}
        <button class="btn primary" data-st-travel="${selected}">GO</button>
        <button class="btn" data-st-stay="1">STAY IN</button>
      </div>
    </div>`;
  }

  function trailHTML() {
    const band = trailBand();
    const t = Math.round(Street.S.trail);
    return `<div class="st-trail">
      <div class="st-t-top">
        <span>CCTV TRAIL</span>
        <b class="${band.cls}">${band.label} · ${t}%</b>
      </div>
      <div class="st-t-bar"><i class="${band.cls}" style="width:${Math.min(100, t)}%"></i></div>
      <div class="st-t-foot">
        <span>${Street.S.at === 'home'
          ? (Street.S.trail > 0 ? 'you can scrub this from the desk' : 'nothing to scrub')
          : 'get home to scrub this'}</span>
        <button class="st-scrub ${Street.canScrub() ? '' : 'dim'}" data-st-scrub="1">SCRUB</button>
      </div>
    </div>`;
  }

  /* ------------------------------------------------------------------ */
  function render() {
    if (!bodyEl) return;
    bodyEl.innerHTML = `
      <div class="st-wrap">
        <div class="st-mapbox"><canvas id="st-canvas"></canvas></div>
        <div class="st-side">
          <div class="st-here">
            <span>YOU ARE AT</span><b>${esc(hereName())}</b>
            <em class="${Street.isNight() ? 'night' : ''}">${Street.isNight() ? 'NIGHT · fewer cameras' : 'DAY · full coverage'}</em>
            ${Street.S.at !== 'home' ? '<button class="st-home" data-st-home="1">GO HOME</button>' : ''}
          </div>
          ${routeHTML()}
          ${trailHTML()}
          ${counterHTML()}
        </div>
      </div>`;

    const canvas = bodyEl.querySelector('#st-canvas');
    if (canvas) {
      StreetUI.mount(canvas, {
        tap: id => {
          if (id === Street.S.at) { UI.toast('you are already here', 'dim'); return; }
          selected = id;
          render();
        },
        hover: () => {},
      });
    }

    /* wire the counter */
    bodyEl.querySelectorAll('[data-st-travel]').forEach(b => {
      b.onclick = () => {
        const to = b.dataset.stTravel;
        AudioSys.enter();
        Street.travel(to, () => {
          selected = null;
          render();
          setTimeout(() => { if (Street.checkHeat()) { render(); } }, 900);
        });
        b.disabled = true;
        b.textContent = 'WALKING…';
      };
    });
    bodyEl.querySelectorAll('[data-st-stay]').forEach(b => {
      b.onclick = () => { selected = null; render(); };
    });
    bodyEl.querySelectorAll('[data-st-go]').forEach(b => {
      b.onclick = () => { selected = b.dataset.stGo; render(); };
    });
    bodyEl.querySelectorAll('[data-st-buy]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.stBuy;
        const item = stockFor(Street.S.at).find(x => x.id === id);
        if (!item) return;
        if (Mall.buy(item)) { render(); }
      };
    });
    bodyEl.querySelectorAll('[data-st-use]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.stUse;
        if (Mall.consume(id)) {
          UI.toast('used', 'gold');
          render();
        }
      };
    });
    bodyEl.querySelectorAll('[data-st-scrub]').forEach(b => {
      b.onclick = () => { if (Street.scrub()) render(); };
    });
    bodyEl.querySelectorAll('[data-st-round]').forEach(b => {
      b.onclick = () => { if (Street.buyRound()) render(); };
    });
    bodyEl.querySelectorAll('[data-st-home]').forEach(b => {
      b.onclick = () => {
        AudioSys.door();
        Street.goHome(() => { selected = null; render(); });
        render();
      };
    });
  }

  function open() {
    document.body.classList.add('street-open');
    UI.openSheetCustom('THE STREET', body => {
      bodyEl = body;
      render();
    });
  }

  function close() {
    StreetUI.unmount();
    document.body.classList.remove('street-open');
    bodyEl = null;
  }

  return { open, close, render, get selected() { return selected; } };
})();
