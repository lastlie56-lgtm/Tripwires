/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v6 — THE FILE (people UI) ============ */
/* The player-facing half of People. A case board, a person sheet built out
   of a face and a footprint, and the four steps that turn a name into an
   address.

     CASE BOARD  live cases, each one a client, a name, and four steps
     SHEET       face, dossier, footprint timeline, case steps
     STEP        runs one minigame and writes the result back

   Each step is a different minigame on purpose:
     SEARCH    -> MIRROR     (type the query exactly; the index is fussy)
     FACE      -> FACEMATCH  (pick the matching face from six)
     TRACE     -> PORTMAP    (route the footprint hops in order)
     LOCATE    -> DECRYPT    (dedupe stamps / brute the offset)
     ERASE     -> SCAN       (hold the eraser on the record) */

const PeopleUI = (() => {
  const $ = id => document.getElementById(id);
  let openCase = null;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  const STEP_LABEL = {
    search: { n: 'SEARCH', g: 'mirror', why: 'type the index query exactly' },
    face:   { n: 'FACE',   g: 'facematch', why: 'match the photograph to a record' },
    trace:  { n: 'TRACE',  g: 'portmap', why: 'walk the footprint hop by hop' },
    locate: { n: 'LOCATE', g: 'decrypt', why: 'resolve the stamps to one place' },
    erase:  { n: 'ERASE',  g: 'scan', why: 'hold the eraser on the record' },
  };

  /* ------------------------------------------------------------------
     CASE BOARD
     ------------------------------------------------------------------ */
  function openBoard() {
    UI.openSheetCustom('THE FILE', body => {
      renderBoard(body);
    });
    AudioSys.open();
  }

  function isCop() {
    try { return typeof Game !== 'undefined' && Game.faction && Game.faction() === 'catcher'; }
    catch (e) { return false; }
  }

  /* the bureau's board: the same people, protected instead of hunted */
  function renderWarrants(body) {
    const live = (People.S.warrants || []).filter(w => !w.complete);
    if (!live.length) {
      body.innerHTML = `
        <div class="pp-empty">
          <div class="pp-empty-t">NO ACTIVE WARRANTS</div>
          <p>Everybody the bureau is watching is already covered. Pull the queue when dispatch says so.</p>
          <button class="btn primary" data-pp-pull="1">PULL THE QUEUE</button>
        </div>`;
      const b = body.querySelector('[data-pp-pull]');
      if (b) b.onclick = () => { People.newWarrants(3); renderWarrants(body); };
      return;
    }
    body.innerHTML = `
      <div class="pp-lead">${live.length} protection warrant${live.length > 1 ? 's' : ''}. Each one is somebody another party is trying to locate. Reach them first.</div>
      <div class="pp-cases">
        ${live.map(w => {
          const p = People.warrantPerson(w.id);
          const progress = w.steps.filter(st => w.done[st]).length;
          return `
          <button class="pp-case warrant" data-pp-warr="${w.id}">
            <canvas class="pp-case-face" data-face="${esc(w.name)}"></canvas>
            <div class="pp-case-main">
              <div class="pp-case-top">
                <b>${esc(w.title)}</b>
                <span class="pp-pay">¤${w.pay}</span>
              </div>
              <div class="pp-case-name">${esc(w.name)}</div>
              <div class="pp-case-meta">${p ? p.roleLabel : 'unknown'} · threat ${'▮'.repeat(w.danger)}${'▯'.repeat(3 - w.danger)} · ${progress}/4 steps</div>
              <div class="pp-case-bar"><i style="width:${(progress / 4) * 100}%"></i></div>
            </div>
            <span class="pp-case-go">▸</span>
          </button>`;
        }).join('')}
      </div>
      <div class="pp-foot">
        <button class="btn" data-pp-pull="1">PULL MORE</button>
        <button class="btn" data-pp-roster="1">BROWSE THE DISTRICT</button>
      </div>`;
    body.querySelectorAll('[data-face]').forEach(cv => People.drawFace(cv, cv.dataset.face, { faction: 'catcher' }));
    body.querySelectorAll('[data-pp-warr]').forEach(b => {
      b.onclick = () => openWarrant(b.dataset.ppWarr);
    });
    const r = body.querySelector('[data-pp-pull]');
    if (r) r.onclick = () => { People.newWarrants(3); renderWarrants(body); };
    const ro = body.querySelector('[data-pp-roster]');
    if (ro) ro.onclick = () => renderRoster(body);
  }

  function openWarrant(id) {
    UI.openSheetCustom('WARRANT', body => renderWarrantSheet(body, id));
  }

  function renderWarrantSheet(body, id) {
    const w = People.warrantOf(id);
    if (!w) { body.innerHTML = '<div class="pp-empty">warrant closed</div>'; return; }
    const p = People.warrantPerson(id);
    body.innerHTML = `
      <div class="pp-sheet warrant">
        <div class="pp-sheet-top">
          <div class="pp-photo"><canvas class="pp-photo-cv" id="pp-photo"></canvas>
            <span class="pp-photo-tag">PROTECT</span>
          </div>
          <div class="pp-id">
            <div class="pp-id-name">${esc(w.name)}</div>
            <div class="pp-id-role">${esc(p.roleLabel)} · age ${p.age} · record ${p.record}</div>
            <div class="pp-id-status watched">UNDER REQUEST</div>
            <div class="pp-id-case">${esc(w.title)} · threat level ${w.danger} · ¤${w.pay}</div>
            <div class="pp-id-blurb">${esc(w.blurb)}</div>
          </div>
        </div>
        <div class="pp-steps">
          ${w.steps.map(st => {
            const spec = STEP_LABEL[st], done = w.done[st];
            return `<button class="pp-step ${done ? 'done' : ''}" data-pp-wstep="${st}">
              <span class="pp-step-n">${spec.n}</span>
              <span class="pp-step-w">${esc(spec.why)}</span>
              <span class="pp-step-s">${done ? '✓' : '○'}</span>
            </button>`;
          }).join('')}
        </div>
        <div class="pp-sheet-foot">
          <button class="btn" data-pp-back="1">◀ WARRANTS</button>
          ${People.warrantReady(w) ? '<button class="btn primary" data-pp-wclose="1">MOVE THEM TO SAFETY</button>' : ''}
        </div>
      </div>`;
    People.drawFace(body.querySelector('#pp-photo'), w.name, { faction: 'catcher' });
    body.querySelectorAll('[data-pp-wstep]').forEach(b => {
      b.onclick = () => {
        const st = b.dataset.ppWstep, spec = STEP_LABEL[st];
        Games.run(spec.g, { difficulty: 1 + w.danger * 0.3 }, (score, aborted) => {
          if (aborted) { renderWarrantSheet(body, id); return; }
          if (score > 0) { People.warrantStep(id, st, score); AudioSys.success(); }
          else { AudioSys.fail(); UI.toast(spec.n + ' FAILED', 'red'); }
          renderWarrantSheet(body, id);
        });
      };
    });
    const back = body.querySelector('[data-pp-back]');
    if (back) back.onclick = () => UI.openSheetCustom('WARRANT BOARD', b2 => renderWarrants(b2));
    const cl = body.querySelector('[data-pp-wclose]');
    if (cl) cl.onclick = () => {
      const done = People.closeWarrant(id);
      if (!done) return;
      Story.state.credits = (Story.state.credits || 0) + done.pay;
      Progress.gainXP(40, 'warrant');
      AudioSys.cash();
      UI.print('');
      UI.print('──────────────────────────────────────────', 'rule');
      UI.printHtml(`<span class="head">WARRANT CLOSED — ${esc(done.title)}</span>`, '');
      UI.print(`${done.name} is somewhere else now. The request on them expires unanswered.`, 'bright');
      UI.print(`bureau pays ¤${done.pay}.`, 'dim');
      UI.toast('¤' + done.pay + ' — PROTECTED', 'gold');
      People.newWarrants(3);
      UI.openSheetCustom('WARRANT BOARD', b2 => renderWarrants(b2));
    };
  }

  function renderBoard(body) {
    if (isCop()) { renderWarrants(body); return; }
    const live = People.cases.filter(c => !c.complete);
    if (!live.length) {
      body.innerHTML = `
        <div class="pp-empty">
          <div class="pp-empty-t">NO OPEN CASES</div>
          <p>Clients post work when they trust the deck. Take a contract from the board, or wait for the phone.</p>
          <button class="btn primary" data-pp-refresh="1">REQUEST WORK</button>
        </div>`;
      const b = body.querySelector('[data-pp-refresh]');
      if (b) b.onclick = () => { People.newCases(4); renderBoard(body); };
      return;
    }

    body.innerHTML = `
      <div class="pp-lead">${live.length} case${live.length > 1 ? 's' : ''} on the file. Each one is four steps and a payoff.</div>
      <div class="pp-cases">
        ${live.map(c => {
          const p = People.personOf(c.id);
          const progress = c.steps.filter(s => c.done[s]).length;
          return `
          <button class="pp-case" data-pp-case="${c.id}">
            <canvas class="pp-case-face" data-face="${esc(c.name)}"></canvas>
            <div class="pp-case-main">
              <div class="pp-case-top">
                <b>${esc(c.title)}</b>
                <span class="pp-pay">¤${c.pay}</span>
              </div>
              <div class="pp-case-name">${esc(c.name)}</div>
              <div class="pp-case-meta">${esc(c.clientName)} · ${p ? p.roleLabel : 'unknown'} · ${progress}/${c.steps.length} steps</div>
              <div class="pp-case-bar"><i style="width:${(progress / c.steps.length) * 100}%"></i></div>
            </div>
            <span class="pp-case-go">▸</span>
          </button>`;
        }).join('')}
      </div>
      <div class="pp-foot">
        <button class="btn" data-pp-refresh="1">REQUEST MORE WORK</button>
        <button class="btn" data-pp-roster="1">BROWSE THE DISTRICT</button>
      </div>`;

    body.querySelectorAll('[data-face]').forEach(cv => People.drawFace(cv, cv.dataset.face));
    body.querySelectorAll('[data-pp-case]').forEach(b => {
      b.onclick = () => { openCase = b.dataset.ppCase; openSheet(b.dataset.ppCase); };
    });
    const r = body.querySelector('[data-pp-refresh]');
    if (r) r.onclick = () => { People.newCases(5); renderBoard(body); };
    const ro = body.querySelector('[data-pp-roster]');
    if (ro) ro.onclick = () => renderRoster(body);
  }

  /* a browse-able list of everybody the district knows */
  function renderRoster(body) {
    const list = People.roster.slice().sort((a, b) => a.name.localeCompare(b.name));
    body.innerHTML = `
      <div class="pp-lead">${list.length} people on file in this district. Faces are generated, names are stable: the same person is the same person forever.</div>
      <div class="pp-roster">
        ${list.map(p => `
          <div class="pp-roster-row">
            <canvas class="pp-roster-face" data-rface="${esc(p.name)}"></canvas>
            <div class="pp-roster-main">
              <b>${esc(p.name)}</b>
              <span>${esc(p.roleLabel)} · ${esc(p.status)}</span>
            </div>
            <i class="pp-roster-rec">${p.record > 1 ? '⚠'.repeat(Math.min(2, p.record)) : ''}</i>
          </div>`).join('')}
      </div>
      <div class="pp-foot"><button class="btn" data-pp-back="1">◀ BACK TO CASES</button></div>`;
    body.querySelectorAll('[data-rface]').forEach(cv => People.drawFace(cv, cv.dataset.rface));
    const b = body.querySelector('[data-pp-back]');
    if (b) b.onclick = () => renderBoard(body);
  }

  /* ------------------------------------------------------------------
     THE PERSON SHEET
     ------------------------------------------------------------------ */
  function openSheet(caseId) {
    UI.openSheetCustom('SUBJECT', body => renderSheet(body, caseId));
  }
  // alias so the name above is unambiguous inside this module
  const openSheetInternal = openSheet;

  function renderSheet(body, caseId) {
    const c = People.caseOf(caseId);
    if (!c) { body.innerHTML = '<div class="pp-empty">case closed</div>'; return; }
    const p = People.personOf(caseId);
    // the footprint unlocks as evidence accumulates
    const stepsDone = c.steps.filter(s => c.done[s]).length;
    const fp = People.footprintOf(p, 0);
    const shown = c.done.trace ? fp.length : c.done.search ? Math.min(3, fp.length) : 0;

    body.innerHTML = `
      <div class="pp-sheet">
        <div class="pp-sheet-top">
          <div class="pp-photo"><canvas class="pp-photo-cv" id="pp-photo"></canvas>
            <span class="pp-photo-tag">${c.done.face ? 'MATCHED' : 'UNRESOLVED'}</span>
          </div>
          <div class="pp-id">
            <div class="pp-id-name">${esc(c.done.search ? c.name : c.name.replace(/[a-z]/gi, '#').slice(0, 4) + ' ████')}</div>
            <div class="pp-id-role">${esc(p.roleLabel)} · age ${p.age} · record ${p.record}</div>
            <div class="pp-id-status ${p.status}">${esc(p.status.toUpperCase())}</div>
            <div class="pp-id-case">${esc(c.title)} · ${esc(c.clientName)} · ¤${c.pay}</div>
            <div class="pp-id-blurb">${esc(c.blurb)}</div>
          </div>
        </div>

        <div class="pp-steps">
          ${c.steps.map(s => {
            const st = STEP_LABEL[s];
            const done = c.done[s];
            return `<button class="pp-step ${done ? 'done' : ''}" data-pp-step="${s}">
              <span class="pp-step-n">${st.n}</span>
              <span class="pp-step-w">${esc(st.why)}</span>
              <span class="pp-step-s">${done ? '✓' : '○'}</span>
            </button>`;
          }).join('')}
        </div>

        <div class="pp-fp">
          <div class="pp-fp-h">FOOTPRINT <em>${shown}/${fp.length} entries</em></div>
          ${shown ? fp.slice(0, shown).map(f => `
            <div class="pp-fp-row ${f.stale ? 'stale' : ''}">
              <span class="pp-fp-t">${String(f.hour).padStart(2, '0')}:00</span>
              <span class="pp-fp-i">${f.icon}</span>
              <span class="pp-fp-s">${esc(f.label)}</span>
              <span class="pp-fp-p">${esc(People.PLACE_LABEL[f.place] || f.place)}</span>
              <b class="pp-fp-v">${f.trust}</b>
            </div>`).join('')
            : '<div class="pp-fp-empty">no footprint yet — run SEARCH</div>'}
        </div>

        ${c.done.search && c.done.face ? `
          <div class="pp-dossier">
            <div class="pp-fp-h">DOSSIER</div>
            ${p.dossier.map(d => `<div class="pp-dos-line">${esc(d)}</div>`).join('')}
          </div>` : ''}

        <div class="pp-sheet-foot">
          <button class="btn" data-pp-back="1">◀ CASES</button>
          ${People.readyToClose(c) ? `<button class="btn primary" data-pp-close="1">${c.kind === 'erase' ? 'CLOSE THE FILE' : 'REPORT LOCATION'}</button>` : ''}
        </div>
      </div>`;

    const photo = body.querySelector('#pp-photo');
    if (photo) {
      // an unresolved face is drawn, but against a redaction mask
      People.drawFace(photo, c.name, {});
      if (!c.done.face) {
        const ctx = photo.getContext('2d');
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const w = photo.clientWidth, h = photo.clientHeight;
        ctx.fillStyle = 'rgba(2,8,5,.72)';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(99,255,162,.35)';
        for (let y = h * 0.2; y < h * 0.8; y += 6) ctx.fillRect(w * 0.18, y, w * 0.64, 2);
        ctx.restore();
      }
    }

    body.querySelectorAll('[data-pp-step]').forEach(b => {
      b.onclick = () => runStep(body, c.id, b.dataset.ppStep);
    });
    const back = body.querySelector('[data-pp-back]');
    if (back) back.onclick = () => UI.openSheetCustom('THE FILE', b2 => renderBoard(b2));
    const close = body.querySelector('[data-pp-close]');
    if (close) close.onclick = () => closeCase(body, c.id);
  }

  /* ------------------------------------------------------------------
     RUNNING A STEP
     Every step is a minigame. The score becomes evidence.
     ------------------------------------------------------------------ */
  function runStep(body, caseId, step) {
    const c = People.caseOf(caseId);
    if (!c) return;
    const spec = STEP_LABEL[step];
    const diff = 1 + (c.steps.indexOf(step) * 0.35);
    AudioSys.open();
    Games.run(spec.g, { difficulty: diff, people: People.roster }, (score, aborted) => {
      if (aborted) { AudioSys.deny(); renderSheet(body, caseId); return; }
      const c2 = People.stepDone(caseId, step, score);
      if (score > 0) {
        AudioSys.success();
        UI.toast(spec.n + ' — evidence kept', 'gold');
        const p = People.personOf(caseId);
        if (p) {
          // a good search/face makes the person known to the district
          if (step === 'search' || step === 'face') People.S.found[p.id] = true;
        }
      } else {
        AudioSys.fail();
        UI.toast(spec.n + ' FAILED — run it again', 'red');
      }
      renderSheet(body, caseId);
    });
  }

  /* ------------------------------------------------------------------
     CLOSING
     The payoff and the consequence. The client pays. The person's life
     changes. The terminal says what happened, because pretending this is
     a neutral act would be dishonest design.
     ------------------------------------------------------------------ */
  function closeCase(body, caseId) {
    const c = People.caseOf(caseId);
    if (!c) return;
    const ans = People.answer(c);
    const closed = People.close(caseId, 'client');
    if (!closed) return;
    Story.state.credits = (Story.state.credits || 0) + c.pay;
    Progress.gainXP(30, 'case');
    AudioSys.cash();

    UI.print('');
    UI.print('──────────────────────────────────────────', 'rule');
    UI.printHtml(`<span class="head">CASE CLOSED — ${esc(c.title)}</span>`, '');
    UI.print(`${c.name} → ${ans.label} · ${ans.clock} · ${ans.confidence}% confidence`, 'bright');
    UI.print(`client ${c.clientName} paid ¤${c.pay}.`, 'dim');
    if (c.kind === 'capture') {
      UI.print('A district van was at the address eleven minutes later. You did not see it.', 'dim');
    } else if (c.kind === 'erase') {
      UI.print('Every record of them is gone. The district will invent someone to fill the space.', 'dim');
    } else {
      UI.print('The client now knows where somebody sleeps. What happens next is not on your invoice.', 'dim');
    }
    UI.print('');
    UI.toast('¤' + c.pay + ' — CASE CLOSED', 'gold');

    People.newCases(4);
    // tension: closing a capture or a warranty raises heat
    if (c.kind === 'capture') { try { Progress.addWanted(1); } catch (e) {} }
    UI.openSheetCustom('THE FILE', b2 => renderBoard(b2));
    if (window.Main && Main.save) Main.save();
  }

  /* ------------------------------------------------------------------
     TERMINAL SURFACE
     `case`, `find <name>`, `people` — the deck answers in text too.
     ------------------------------------------------------------------ */
  function printCases() {
    const live = People.cases.filter(c => !c.complete);
    if (!live.length) {
      UI.print('no open cases. THE FILE tab can request work.', 'dim');
      return;
    }
    UI.print('');
    UI.printHtml('<span class="head">THE FILE — OPEN CASES</span>', '');
    live.forEach((c, i) => {
      const p = People.personOf(c.id);
      UI.print(` ${i + 1}. ${c.title.padEnd(8)} ${c.name.padEnd(22)} ¤${String(c.pay).padEnd(5)} ${c.clientName}`, 'bright');
      UI.print(`     ${c.steps.filter(s => c.done[s]).length}/${c.steps.length} evidence · ${p ? p.roleLabel : '?'}`, 'dim');
    });
    UI.print('');
    UI.print('open a case: open ' + live[0].id + '  ·  or use THE FILE tab', 'dim');
  }

  function printPerson(name) {
    const hits = People.searchName(name);
    if (!hits.length) { UI.print('no record matches "' + name + '".', 'dim'); return; }
    UI.print('');
    hits.forEach(p => {
      const loc = People.locationOf(p, Progress.S.hours);
      UI.print(`${p.name} — ${p.roleLabel}, age ${p.age}, ${p.status}`, 'bright');
      UI.print(`  last known: ${loc.label}`, 'dim');
      UI.print(`  footprint entries on file: ${People.footprintOf(p, 0).length}`, 'dim');
      if (p.dossier.length) UI.print('  ' + p.dossier[0], 'dim');
    });
    UI.print('');
    UI.print('full sheet: thefile  ·  cases: case', 'dim');
  }

  return { openBoard, openSheet: openSheetInternal, openWarrant, printCases, printPerson, isCop };
})();
