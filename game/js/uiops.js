/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v4 — UI: OPERATIONS BOARD ============ */
/* The long game's front door. Ops are offered three at a time, gated by
   level tiers, and once taken they become the current op with a real
   terminal brief. The board shows difficulty scaling so the player can SEE
   the game getting harder as they climb. */

const UIops = (() => {
  let tierTab = null;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function tierBadge(t) {
    const open = Progress.S.level >= t.lvl;
    return `<div class="ops-tier ${open ? 'open' : 'locked'}" data-ops-tier="${t.id}">
      <div class="ops-tier-num">${t.id}</div>
      <div class="ops-tier-body">
        <b>${esc(t.name)}</b>
        <span>${esc(t.blurb)}</span>
      </div>
      <em>${open ? 'OPEN' : 'LVL ' + t.lvl}</em>
    </div>`;
  }

  function openBoard() {
    UI.openSheetCustom('OPERATIONS', body => {
      const rank = Ops.rank();
      const act = Ops.active();
      const tiers = Ops.TIERS;
      const unlocked = Ops.unlockedTiers();
      if (!tierTab || !unlocked.find(t => t.id === tierTab)) {
        tierTab = unlocked.length ? unlocked[unlocked.length - 1].id : 1;
      }
      const offers = Ops.refreshOffers().filter(o => o.tier === tierTab);

      const streakLine = act
        ? `<div class="ops-active">
             <div class="ops-active-head"><span>ACTIVE OP</span><em>¤ ${Ops.quote(act)}</em></div>
             <b>${esc(act.title)}</b>
             <div class="ops-active-brief">${esc(act.brief)}</div>
             <div class="ops-active-hint">${esc(act.hint)}</div>
             <div class="ops-active-meta">target ${esc(act.target)} · ${
               act.kind === 'ghost' ? 'trace ceiling ' + act.traceBudget + '%' : 'seals ' + act.seals
             }</div>
             <div class="ops-active-btns">
               <button class="btn" id="ops-jump">GO TO TARGET</button>
               <button class="btn ghost" id="ops-abandon">ABANDON</button>
             </div>
           </div>`
        : '';

      body.innerHTML = `
        <div class="ops-shell">
          <div class="ops-hero">
            <div class="ops-rank">
              <em>CAREER</em>
              <b>${esc(rank.name)}</b>
              <span>${rank.points} pts${rank.next ? ' · ' + (rank.next - rank.points) + ' to ' + esc(rank.nextName) : ''}</span>
            </div>
            <div class="ops-scores">
              <div><b>${Ops.S.clean}</b><em>CLEAN</em></div>
              <div><b>${Ops.S.failed}</b><em>BURNED</em></div>
              <div><b>${Ops.S.streak}</b><em>STREAK</em></div>
              <div><b>×${Ops.streakMult().toFixed(2)}</b><em>MULT</em></div>
            </div>
          </div>
          ${streakLine}
          <div class="sect">TIERS</div>
          <div class="ops-tiers">
            ${tiers.map(tierBadge).join('')}
          </div>
          <div class="sect">ON THE TABLE · ${esc((Ops.TIERS.find(t => t.id === tierTab) || {}).name || '')}</div>
          ${offers.length ? offers.map(o => `
            <div class="ops-offer">
              <div class="ops-offer-head">
                <b>${esc(o.title)}</b><em>¤ ${Ops.quote(o)}</em>
              </div>
              <div class="ops-offer-brief">${esc(o.brief)}</div>
              <div class="ops-offer-hint">${esc(o.weaknessHint)}</div>
              <div class="ops-offer-meta">
                <span>${esc(o.client)}</span>
                <span>${o.kind === 'ghost' ? 'trace ≤' + o.traceBudget + '%' : 'seals ' + o.seals}</span>
                <span>heat ±${o.heat}</span>
              </div>
              <button class="btn" data-ops-take="${o.id}">TAKE</button>
            </div>`).join('') : '<p class="mail-date">No offers in this tier yet. Level up and refresh.</p>'}
          <div class="sect">RECENT</div>
          <div class="ops-history">
            ${Ops.S.history.length ? Ops.S.history.slice(0, 6).map(h =>
              `<div class="ops-hist ${h.ok ? 'ok' : 'bad'}"><span>${h.ok ? '✓' : '✕'}</span>${esc(h.title)}<em>${h.ok ? '¤ ' + h.pay : (h.why || 'failed')}</em></div>`
            ).join('') : '<div class="stat-empty">no ops run yet</div>'}
          </div>
        </div>`;

      body.querySelectorAll('[data-ops-take]').forEach(b => {
        b.onclick = () => {
          const r = Ops.take(b.dataset.opsTake);
          if (r.ok) { openBoard(); }
          else UI.toast(r.err || 'that op is gone', 'red');
        };
      });
      body.querySelectorAll('[data-ops-tier]').forEach(el => {
        el.onclick = () => { tierTab = Number(el.dataset.opsTier); openBoard(); };
      });
      const jump = body.querySelector('#ops-jump');
      if (jump) jump.onclick = () => {
        const op = Ops.active();
        UI.closeSheet();
        if (op) { try { Net.reveal(op.target); } catch (e) {} UI.setTab('map'); }
      };
      const ab = body.querySelector('#ops-abandon');
      if (ab) ab.onclick = () => { Ops.abandon(); openBoard(); };
    });
  }

  return { openBoard };
})();
