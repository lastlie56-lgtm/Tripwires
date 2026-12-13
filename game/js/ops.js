/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v4 — OPERATIONS LADDER (the long game) ============ */
/* The campaign is 10 chapters. After that, the city keeps working.

   OPS is an endless progression of contracted operations, split into five
   tiers unlocked by level (3 / 6 / 9 / 12 / 16). Each op is a real terminal
   task: you are given a target host, a named file and a method, and you have
   to finish it with the deck. The payout is risk-adjusted: cleaner methods
   pay more, loud methods pay less and add heat.

   Difficulty scales with YOU, not with the op tier alone:
     - required file gets harder to reach (nested dirs, sealed ports)
     - trace budget shrinks as your level climbs
     - payout rises but so does heat on failure
   You can also chain ops into a STREAK: consecutive clean ops multiply pay
   (1.0 / 1.15 / 1.3 / 1.5 ...) but a single failure resets it to 1.0.

   This is the "days of gameplay" layer: 40+ ops per tier, procedurally
   composed briefs, contract chains, and a career rank that never caps. */

const Ops = (() => {
  const KEY = 'gl_ops_v4';

  const S = {
    streak: 0,
    bestStreak: 0,
    clean: 0,
    failed: 0,
    taken: 0,
    career: 0,        // career points, never spent, just bragging
    actual: null,     // currently active op
    offers: [],       // three offers on the table
    history: [],      // last 30 completed op records
    tierSeen: {},
  };

  /* ------------------------------------------------------------------
     TIERS — each tier is a band of the city and a band of your level
     ------------------------------------------------------------------ */
  const TIERS = [
    { id: 1, lvl: 3,  name: 'STREET WORK',   blurb: 'corner shops, laundromats, a dentist who keeps bad books',        mult: 1.0,  trace: 34, pay: [140, 320],  heat: 1 },
    { id: 2, lvl: 6,  name: 'DISTRICT WORK', blurb: 'clinics, logistics yards, a marina that files by hand',            mult: 1.35, trace: 28, pay: [320, 700],  heat: 1 },
    { id: 3, lvl: 9,  name: 'CITY WORK',     blurb: 'grid substations, license bureaus, private security firms',        mult: 1.75, trace: 22, pay: [700, 1500], heat: 2 },
    { id: 4, lvl: 12, name: 'DEEP WORK',     blurb: 'the part of the city that audits its own auditors',                  mult: 2.3,  trace: 17, pay: [1500, 3200], heat: 2 },
    { id: 5, lvl: 16, name: 'THE NIGHTSHIFT',blurb: 'everything above the law and a few things beside it',               mult: 3.1,  trace: 12, pay: [3200, 7000], heat: 3 },
  ];

  /* Object kinds — the verb of the op. Each has its own success condition
     checked against real terminal events. */
  const KINDS = [
    { id: 'extract', name: 'EXTRACT', verb: 'dl',     hint: 'root it, find the file, download it',
      blurb: 'pull a named file out of a host and carry it home' },
    { id: 'erase',   name: 'ERASE',   verb: 'rm',     hint: 'root it and remove the record',
      blurb: 'destroy a record before someone reads it aloud' },
    { id: 'breach',  name: 'BREACH',  verb: 'root',   hint: 'probe, crack the root port, root it',
      blurb: 'own a hardened host and prove it by rooting it' },
    { id: 'ghost',   name: 'GHOST',   verb: 'root',   hint: 'bounce first — keep trace under budget',
      blurb: 'root a host under a hard trace ceiling' },
    { id: 'clinic',  name: 'CLINIC',  verb: 'dl',     hint: 'find the intake manifest and extract it',
      blurb: 'a medical archive holds names that were never patients' },
    { id: 'ledger',  name: 'LEDGER',  verb: 'dl',     hint: 'the books are in /books — take them',
      blurb: 'the money remembers what the people forget' },
  ];

  /* The flavour table. This is the "implicit cyber security" part: every op
     names the actual weakness class (default creds, unpatched service, flat
     network, over-permissioned account) without ever saying "lesson". */
  const WEAKNESS = [
    { key: 'creds',   line: 'someone left the maintenance login taped inside the panel', hint: 'a creds file exists — cat the text files' },
    { key: 'default', line: 'the admin password is the vendor default, again',           hint: 'try the root port, the vendor never changed it' },
    { key: 'flat',    line: 'the office network trusts the lobby kiosk with everything', hint: 'the cheapest host on the subnet holds the key' },
    { key: 'logging', line: 'nothing here records who touched it — which is the point',  hint: 'no logd — you can take your time' },
    { key: 'shared',  line: 'six people share one password and none of them know it',    hint: 'login is possible without cracking the seal' },
    { key: 'stale',   line: 'the patch they skipped is older than the intern',           hint: 'crack the root port; it is soft' },
  ];

  const FILE_NAMES = {
    extract: ['clients.db', 'intake.dat', 'manifest.txt', 'ledger.xls', 'payload.enc', 'staff.ros', 'routes.cfg'],
    erase: ['warrant.pdf', 'complaint.log', 'dismissal.rec', 'invoice.043', 'incident.log'],
    breach: [], ghost: [],
    clinic: ['intake.dat', 'discharge.rec', 'triage.log', 'patients.db'],
    ledger: ['q3_books.xls', 'slush.dat', 'contracts.db', 'shells.list'],
  };
  const CLIENTS = ['ROOK', 'MARA', 'FERRYMAN', 'QUILL', 'DISPATCH', 'anonymous', 'a courier with no face', 'the quiet wire'];

  /* ------------------------------------------------------------------
     helpers
     ------------------------------------------------------------------ */
  function rint(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lvl() { return (typeof Progress !== 'undefined') ? Progress.S.level : 1; }

  function tierOf(op) { return TIERS.find(t => t.id === op.tier) || TIERS[0]; }
  function kindOf(op) { return KINDS.find(k => k.id === op.kind) || KINDS[0]; }

  function unlockedTiers() {
    return TIERS.filter(t => lvl() >= t.lvl);
  }
  function currentTier() {
    const u = unlockedTiers();
    return u.length ? u[u.length - 1] : TIERS[0];
  }

  /* the "gets harder as you improve" scaling law.
     - budget shrinks linearly with level, floored
     - ops per tier get a soft +1 "seal" every 5 levels beyond the tier gate
     - checks needed rise, pay rises slower than difficulty (so gear matters) */
  function difficulty(op) {
    const t = tierOf(op);
    const levelGap = Math.max(0, lvl() - t.lvl);
    const seals = 1 + Math.min(3, Math.floor(levelGap / 5));
    const budget = Math.max(6, t.trace - Math.floor(levelGap * 0.8));
    return { seals, budget, tier: t.id, level: lvl() };
  }

  /* ------------------------------------------------------------------
     OFFER GENERATION
     ------------------------------------------------------------------ */
  function makeOffer(tier) {
    const t = tier || currentTier();
    const kind = pick(KINDS);
    const hosts = (typeof Net !== 'undefined')
      ? Object.values(Net.S.hosts).filter(h => !h.campaign && h.tier >= Math.max(1, t.id - 1))
      : [];
    const host = hosts.length ? pick(hosts) : null;
    if (!host) return null;

    // quote the target's real weakness so the brief is recon, not decoration
    const WEAK_BY_KEY = {
      default_creds: WEAKNESS[1], unpatched: WEAKNESS[5], flat_network: WEAKNESS[2],
      missing_logs: WEAKNESS[3], shared_login: WEAKNESS[4], over_permissioned: WEAKNESS[0],
    };
    const weak = WEAK_BY_KEY[host.weakness] || pick(WEAKNESS);
    const diff = difficulty({ tier: t.id });
    const basePay = rint(t.pay[0], t.pay[1]);
    // cleaner methods pay more: ghost ops pay a premium, breach pays less
    const methodMod = kind.id === 'ghost' ? 1.25 : kind.id === 'breach' ? 0.9 : 1.0;
    const pay = Math.round(basePay * t.mult * methodMod);

    let file = null;
    let files = [];
    if (kind.verb !== 'root') {
      files = Object.keys(flatten(host.fs)).map(p => p.split('/').pop());
      const want = pick(FILE_NAMES[kind.id] || ['data.dat']);
      file = files.includes(want) ? want : (files[0] || 'data.dat');
    }

    const client = pick(CLIENTS);
    const id = 'op' + Date.now().toString(36) + rint(100, 999);
    const line = kind.blurb.charAt(0).toUpperCase() + kind.blurb.slice(1);
    const brief = `${line}. Target: ${host.name} (${host.ip}). ${capitalize(weak.line)}.`;

    return {
      id, tier: t.id, kind: kind.id, client,
      title: t.name + ' · ' + kind.name,
      target: host.ip, targetName: host.name, file,
      pay, heat: t.heat, weakness: weak.key,
      traceBudget: diff.budget, seals: diff.seals,
      brief, hint: kind.hint,
      weaknessLine: weak.line, weaknessHint: weak.hint,
      taken: false, done: false,
      offersTier: t.id,
      at: Date.now(),
    };
  }

  function capitalize(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  function refreshOffers() {
    const open = S.offers.filter(o => !o.taken && !o.done);
    let guard = 0;
    while (open.length < 3 && guard++ < 30) {
      const o = makeOffer();
      if (o) { S.offers.push(o); open.push(o); }
    }
    if (S.offers.length > 15) S.offers.splice(0, S.offers.length - 15);
    return S.offers.filter(o => !o.taken && !o.done);
  }

  /* ------------------------------------------------------------------
     TAKING AN OP — this is where it becomes "the current mission"
     ------------------------------------------------------------------ */
  function take(id) {
    const op = S.offers.find(o => o.id === id && !o.taken && !o.done);
    if (!op) return { ok: false, err: 'that offer is gone.' };
    op.taken = true;
    S.actual = op;
    S.taken++;
    if (typeof Story !== 'undefined') {
      Story.state.flags.activeOp = op.id;
    }
    UI.toast('OP TAKEN — ' + op.title, 'gold');
    if (typeof AudioSys !== 'undefined' && AudioSys.ping) AudioSys.ping();
    return { ok: true, op };
  }

  function active() { return S.actual && !S.actual.done ? S.actual : null; }
  function streakMult() { return 1 + Math.min(2.0, S.streak * 0.15); }

  /* pay formula: base * tier * streak, trimmed by heat the op adds */
  function quote(op) {
    const geo = (typeof Mall !== 'undefined' && Mall.gearBonus) ? Mall.gearBonus('recon') : 0;
    const crew = (typeof Mall !== 'undefined' && Mall.crewBonus) ? Mall.crewBonus('skill') : 0;
    const bonus = 1 + geo * 0.04 + crew * 0.03;
    return Math.round(op.pay * streakMult() * bonus);
  }

  function fail(op, why) {
    S.failed++;
    S.streak = 0;
    if (typeof Progress !== 'undefined') {
      Progress.S.jobsFailed = (Progress.S.jobsFailed || 0) + 1;
      Progress.addWanted(tierOf(op).heat);
      if (typeof Voice !== 'undefined' && Voice.siren) Voice.siren(1.0);
    }
    S.history.unshift({ id: op.id, title: op.title, ok: false, why: why || 'failed', at: Date.now(), pay: 0 });
    if (S.history.length > 30) S.history.pop();
    if (typeof AudioSys !== 'undefined' && AudioSys.fail) AudioSys.fail();
    UI.toast('OP FAILED — ' + (why || 'the record will show you were there'), 'red');
    op.failed = true;
    op.done = true;
    S.actual = null;
    if (typeof Story !== 'undefined') Story.state.flags.activeOp = null;
    return { ok: false, why };
  }

  function complete(op, why) {
    const pay = quote(op);
    S.clean++;
    S.streak++;
    if (S.streak > S.bestStreak) S.bestStreak = S.streak;
    S.career += 10 + tierOf(op).id * 5;
    if (typeof Story !== 'undefined') {
      Story.state.credits += pay;
      Story.state.completedContracts++;
      Story.state.rep += tierOf(op).id;
      Story.state.flags.activeOp = null;
    }
    if (typeof Progress !== 'undefined') {
      Progress.gainXP(Math.round(22 + tierOf(op).id * 14), 'op clean');
      Progress.S.skill = Math.min(50, Progress.S.skill + 1);
      Progress.S.jobsDone = (Progress.S.jobsDone || 0) + 1;
      Progress.S.lifetime += pay;
      if (Progress.markSeen) Progress.markSeen('contract_done');
      if (op.client && op.client !== 'anonymous') Progress.addTrust(op.client, 3);
      if (typeof Voice !== 'undefined' && Voice.cash) Voice.cash();
    }
    S.history.unshift({ id: op.id, title: op.title, ok: true, pay, streak: S.streak, at: Date.now() });
    if (S.history.length > 30) S.history.pop();
    UI.toast('OP CLEAN — ¤' + pay + (S.streak > 1 ? ' · streak ×' + S.streak : ''), 'gold');
    op.done = true;
    S.actual = null;

    // every 3 clean ops in a row, the city notices: a small reward, more heat
    if (S.streak > 0 && S.streak % 3 === 0) {
      const bonus = 150 * tierOf(op).id;
      if (typeof Story !== 'undefined') Story.state.credits += bonus;
      UI.toast('STREAK ' + S.streak + ' — cleaner ¤' + bonus + ' wired to your account', 'gold');
      if (typeof Progress !== 'undefined') Progress.addWanted(1);
    }
    return { ok: true, pay };
  }

  /* ------------------------------------------------------------------
     EVENT HOOK — real terminal events settle the op.
     This is what makes the ops part of the game instead of a menu.
     ------------------------------------------------------------------ */
  function checkEvent(type, data) {
    const op = active();
    if (!op) return;
    if (!data || !data.ip) return;
    if (data.ip !== op.target) return;

    const traceNow = () => (typeof Net !== 'undefined' ? Net.S.trace : 0);

    // ghost: rooting above budget fails immediately
    if ((op.kind === 'ghost' || op.kind === 'breach' || op.kind === 'clinic' || op.kind === 'ledger') &&
        type === 'root') {
      if (op.kind === 'ghost' && traceNow() > op.traceBudget) {
        fail(op, 'trace was ' + Math.round(traceNow()) + '% — ceiling was ' + op.traceBudget + '%');
        return;
      }
      if (op.kind === 'breach' || op.kind === 'clinic' || op.kind === 'ledger') {
        complete(op);
        return;
      }
      if (op.kind === 'ghost') { complete(op); return; }
    }
    // extract: catch the download
    if (op.kind === 'extract' && type === 'download' && data.file &&
        String(data.file).toLowerCase() === String(op.file || '').toLowerCase()) {
      complete(op);
      return;
    }
    // erase: catch the rm
    if (op.kind === 'erase' && type === 'rm' && data.file &&
        String(data.file).toLowerCase() === String(op.file || '').toLowerCase()) {
      complete(op);
      return;
    }
  }

  /* Let the player abandon. A taken op cannot be un-taken, which is the risk
     that makes taking one a decision rather than a formality. */
  function abandon() {
    const op = active();
    if (!op) return { ok: false, err: 'no active op.' };
    return fail(op, 'abandoned — the client will remember');
  }

  /* ------------------------------------------------------------------
     CAREER
     ------------------------------------------------------------------ */
  function rank() {
    const p = S.career;
    const RANKS = [
      [0, 'NOBODY'], [40, 'PAWN'], [120, 'RUNNER'], [260, 'FIXER'],
      [460, 'GHOST'], [760, 'OPERATOR'], [1200, 'CIPHER'], [2000, 'BLACKLINE'],
      [3200, 'THE PART OF THE CITY THAT ANSWERS'], [99999, 'GHOSTLINE'],
    ];
    let cur = RANKS[0], next = null;
    RANKS.forEach(([n, name], i) => {
      if (p >= n) { cur = [n, name]; next = RANKS[i + 1] || null; }
    });
    return { name: cur[1], points: p, next: next ? next[0] : null, nextName: next ? next[1] : null };
  }

  /* ------------------------------------------------------------------
     SERIALIZE
     ------------------------------------------------------------------ */
  function serialize() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        streak: S.streak, bestStreak: S.bestStreak, clean: S.clean, failed: S.failed,
        taken: S.taken, career: S.career, actual: S.actual, offers: S.offers.slice(-8),
        history: S.history.slice(0, 12),
      }));
    } catch (e) {}
  }
  function restore(str) {
    try {
      const d = JSON.parse(str || localStorage.getItem(KEY) || '{}');
      S.streak = d.streak || 0; S.bestStreak = d.bestStreak || 0;
      S.clean = d.clean || 0; S.failed = d.failed || 0; S.taken = d.taken || 0;
      S.career = d.career || 0;
      S.actual = d.actual || null;
      S.offers = Array.isArray(d.offers) ? d.offers : [];
      S.history = Array.isArray(d.history) ? d.history : [];
      // refresh targets against the current network: hosts change every world
      if (typeof Net !== 'undefined') {
        const ips = Object.keys(Net.S.hosts);
        const fix = o => {
          if (!o) return o;
          if (!ips.includes(o.target)) {
            const h = Object.values(Net.S.hosts).find(h => !h.campaign);
            if (h) { o.target = h.ip; o.targetName = h.name; }
          }
          return o;
        };
        if (S.actual) fix(S.actual);
        S.offers.forEach(fix);
      }
      return true;
    } catch (e) { return false; }
  }

  // flatten a dir tree -> map of paths
  function flatten(node, prefix, out) {
    out = out || {}; prefix = prefix || '';
    Object.entries(node.children || {}).forEach(([name, c]) => {
      if (c.type === 'dir') flatten(c, prefix + name + '/', out);
      else out[prefix + name] = true;
    });
    return out;
  }

  function reset() {
    S.streak = 0; S.bestStreak = 0; S.clean = 0; S.failed = 0; S.taken = 0;
    S.career = 0; S.actual = null; S.offers = []; S.history = [];
  }

  return {
    S, TIERS, KINDS, WEAKNESS, KEY,
    refreshOffers, take, active, abandon, complete, fail, checkEvent,
    unlockedTiers, currentTier, tierOf, kindOf, difficulty, quote, streakMult,
    rank, serialize, restore, reset, makeOffer, flatten,
    offers: () => S.offers.filter(o => !o.taken && !o.done),
    streak: () => S.streak,
  };
})();
