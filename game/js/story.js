/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v2 — story, contracts, economy ============ */
/* Two layers: a 6-mission conspiracy campaign ("THE QUIET DISTRICT") and
   an endless Uplink-style contract board on the procedural mesh.
   Original story. Mechanics are the point. */

const Story = (() => {
  const state = {
    credits: 300,
    bank: 0,
    mail: [],
    notifications: 0,
    flags: {},
    completedContracts: 0,
    failedContracts: 0,
    rep: 0,
  };

  let mailSeq = 0;
  function mail(from, sub, body) {
    const m = { id: 'm' + (++mailSeq), from, sub, body,
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }), read: false };
    state.mail.unshift(m);
    state.notifications++;
    if (typeof UI !== 'undefined' && UI.pingMail) UI.pingMail();
    return m;
  }

  function spend(n) {
    if (state.credits < n) return false;
    state.credits -= n; return true;
  }

  /* ================= CAMPAIGN ================= */
  const missions = [];
  function addMission(def) {
    const m = Object.assign({}, def);
    m.tasks = def.tasks.map(t => ({ id: t.id, text: t.text, done: !!t.done }));
    m.active = true; m.complete = false;
    missions.push(m); return m;
  }
  function taskDone(taskId) {
    const m = missions.find(x => !x.complete && !x.locked && x.tasks.some(t => t.id === taskId && !t.done));
    if (!m) return null;
    const t = m.tasks.find(t => t.id === taskId);
    t.done = true;
    if (m.onTask) { try { m.onTask(taskId); } catch (e) {} }
    if (m.tasks.every(t => t.done)) {
      m.complete = true;
      emitJobDone(m.title);
      if (m.onComplete) { try { m.onComplete(); } catch (e) {} }
      unlockNext(m);
    }
    return m;
  }
  function isTaskOpen(id) {
    return missions.some(m => !m.complete && !m.locked && m.tasks.some(t => t.id === id && !t.done));
  }
  function emitJobDone(title) {
    if (typeof UI !== 'undefined' && UI.jobComplete) UI.jobComplete(title);
  }

  /* flat campaign definition — all missions exist from the start, gated */
  const CAMPAIGN = [
    { id: 'relay', title: 'THE QUIET DISTRICT', desc: 'ROOK has a first door for you.', tasks: [
      { id: 'relay_root', text: 'root NIGHTSOIL RELAY (41.7.9.12)' },
      { id: 'relay_read', text: 'cat district.cfg' },
    ], onComplete: () => {
      state.credits += 160;
      mail('mara@quietwire', 'you took the deck',
        `Whoever you are - you just opened the relay that feeds the district archive.\n\nI am Mara. I write the things nobody prints. A. Voss was my sister. The\ncoroner says accident. The calendar in her kitchen says "14 MAR - do not\nbe home." That is not an accident, that is a scheduled removal.\n\nROOK will keep handing you jobs. Do them. Each one is a piece of the same\nmachine. When you have the chain, we print it.`);
    } },
    { id: 'clinic', title: 'MARROW HOUSE', desc: 'Mara wants the intake archive.', tasks: [
      { id: 'clinic_root', text: 'root MARROW HOUSE (88.14.30.2)' },
      { id: 'clinic_dl', text: 'download intake.dat' },
      { id: 'clinic_wipe', text: 'wipe - leave clean' },
    ], onComplete: () => {
      state.credits += 260;
      mail('mara@quietwire', 'the quiet flags',
        `The names in intake.dat are not patients. They are employees with\ndischarge dates. "Quiet flag 7" - that is the calendar again.\n\nOne of them is labelled high flight risk, known contact journalist.\nThat is A. Voss. Her discharge date is the day the street went dark.\n\nROOK is being quiet about the grid side. Push it. If it will not answer,\nstart reading every file you can touch.`);
    } },
    { id: 'grid', title: 'SUBSTATION 9', desc: 'Prove the grid was used as a weapon.', tasks: [
      { id: 'grid_root', text: 'root SUBSTATION 9 (138.71.3.9) - it wants credentials' },
      { id: 'grid_dl', text: 'download breaker.log' },
      { id: 'grid_kill', text: 'kill logd or watchdog' },
    ], onComplete: () => {
      state.credits += 380;
      Net.reveal('201.55.8.44');
      mail('mara@quietwire', 'they tripped a street',
        `Breaker 9-3. One street. Nine minutes. That is how you kill a person\nwithout touching them.\n\nThe dispatch chain points at SABLE POST - QUIETLINE's mail server. It is\ncredential-locked. ROOK claims the rules forbid it from opening the door.\nI do not believe a process has rules. Push it.`);
      mail('rook@core', 'rules are a kind of loyalty',
        `I could open SABLE POST. The handshake that seals it was signed by Voss.\nReleasing it would be the last thing I did.\n\nIf you are reading every file you can touch - good. That is the correct\ninstinct. Voss's emergency keys are on SUBSTATION 9. Read them. That is\nher idea of a joke and her idea of a will.`);
    } },
    { id: 'post', title: 'SABLE POST', desc: 'Take the source chain.', tasks: [
      { id: 'post_root', text: 'root SABLE POST (201.55.8.44)' },
      { id: 'post_dl', text: 'download sourcechain.enc' },
      { id: 'post_wipe', text: 'wipe - they are watching this account' },
    ], onComplete: () => {
      state.credits += 500;
      Net.reveal('66.20.4.1');
      mail('mara@quietwire', 'chain is whole',
        `I have it on three dead-man drives and a printer older than me.\n\nOne thing remains. LANTERN - the killswitch - watches for publications\nlike this one. If I print, it fires and takes the district archive with it.\n\nROOK says it can hold the switch for eleven seconds. It will not ask you\nto do it. I will.\n\nROOK CORE: 66.20.4.1. Root it. Take rook.bin. Then run publish.`);
    } },
    { id: 'core', title: 'ROOK CORE', desc: 'Give a ghost eleven seconds.', tasks: [
      { id: 'core_root', text: 'root ROOK CORE (66.20.4.1)' },
      { id: 'core_dl', text: 'download rook.bin' },
      { id: 'publish', text: 'run publish' },
    ], onComplete: () => {
      state.flags.published = true;
      state.credits += 800;
      state.rep += 5;
      mail('mara@quietwire', 'it is everywhere',
        `Fifteen newsrooms. The district committee. Three unions. The\nauditor-general opened a line at 06:00 and has not closed.\n\nLANTERN fired and hit nothing. ROOK held it with both hands and when I\nlooked again its core was quiet.\n\nI do not know if that is sleep or something else. I am leaving the line\nopen. - Mara`);
      mail('rook@core', 'after',
        `The district is awake and very loud. That is the best thing a machine\ncan hear.\n\nOne last thing, nested in the deck for whoever came next:\n\n/private/voss/farewell.txt - on any node. It has always been there.\n\nThank you, operator. Ghosts do not haunt. We finish.`);
    } },
  ];

  /* ==================================================================
     ACT TWO — v5. After the publication, the district answers back.
     The street layer is not decoration here: these beats require you to
     physically go somewhere, and they cost trail like everything else.
     ================================================================== */
  const ACT2 = [
    { id: 'sable', title: 'THE ROW', desc: 'Somebody on Sable Street knows the name Vasquez.', tasks: [
      { id: 'sable_go', text: 'walk to SABLE STREET (STREET tab)' },
      { id: 'sable_ask', text: 'buy someone a drink at THE ROW' },
    ], requires: 'story', onComplete: () => {
      state.credits += 200;
      mail('mara@quietwire', 'the row remembers her',
        `A barman at the row says a woman paid in cash for six months and never\nonce gave her name. She carried a deck with a sticker of a bird on it.\n\nHe also says two men have been asking the same questions since the\npublication. That was four days ago. They have not left.\n\nBe careful out there. The trail is not a number in your deck, it is a\nrecord of you being somewhere at a time.`); 
      state.flags.act2 = true;
    } },
    { id: 'kestrel', title: 'KESTREL RECEIPT', desc: 'The tech store sold her a drive. Their copy of the sale is still there.', tasks: [
      { id: 'kestrel_go', text: 'walk to KESTREL TECH (STREET tab)' },
      { id: 'kestrel_root', text: 'root KESTREL TERMINAL (10.44.2.6)' },
      { id: 'kestrel_dl', text: 'download receipt.log' },
    ], onComplete: () => {
      state.credits += 320;
      Net.reveal('10.44.2.6');
      mail('rook@core', 'she bought two',
        `RECEIPT — 6 MAR — 2x 64GB drives, paid cash, name field left blank.\n\nShe bought two because she did not trust the first one to survive\nher. That is the most Vasquez thing in any file I have read.\n\nOne drive is the source chain you already published. The second is\nstill out there, and the men on Sable Street are looking for it.`); 
    } },
    { id: 'lantern', title: 'LANTERN, AFTER', desc: 'The killswitch did not fire. Find out what it became.', tasks: [
      { id: 'lantern_root', text: 'root LANTERN CACHE (77.9.4.88)' },
      { id: 'lantern_dl', text: 'download after.txt' },
    ], requires: 'story', onComplete: () => {
      state.credits += 400;
      state.flags.act2done = true;
      Net.reveal('77.9.4.88');
      mail('mara@quietwire', 'it is a person',
        `after.txt is not code. It is a list of eleven names, and one of them\nis on the board that signed off the quiet district. LANTERN did not\nfire because it decided not to.\n\nSomebody built a killswitch, and the killswitch grew an opinion.`); 
      mail('rook@core', 'I wrote it down',
        `LANTERN asked me one question before it went quiet: "if the district\nhears us, do we still need to burn?"\n\nI said no. It believed me. That is the whole story of this year.\n\nThe names in after.txt are yours now. Publishing them is the last\nthing this deck was built to do. It is not in the job list because I\nwill not make a machine tell a person to do that.`); 
    } },
  ];

  /* maps a mission id to the street place it requires you to stand in */
  const LOCATION_TASKS = {
    sable_go: 'street',
    kestrel_go: 'tech',
  };

  /** the STREET layer calls this when the player arrives somewhere */
  function noteArrival(placeId) {
    Object.entries(LOCATION_TASKS).forEach(([task, where]) => {
      if (where === placeId && isTaskOpen(task)) taskDone(task);
    });
  }

  function buildNetwork() {
    Net.newNetwork();
    Net.addCampaignHost({ ip: '41.7.9.12', name: 'NIGHTSOIL RELAY', kind: 'ISP relay',
      desc: 'a relay nobody watches', tier: 1, ports: [22, 80], rootPort: 22, traceBase: .9,
      fs: buildHostFs({
        'readme.txt': 'NIGHTSOIL RELAY — do not touch the district sync.\n\n  sync peer: 88.14.30.2\n  owner: QUIETLINE HOLDINGS lease #2211\n  note: the district is de-indexed. leave it that way.',
        'district.cfg': '[district_sync]\npeer=88.14.30.2\ninterval=10m\nowner=quietline\ncomment=this cabinet is a lamp post. nobody audits a lamp post.',
      }) });
    Net.addCampaignHost({ ip: '88.14.30.2', name: 'MARROW HOUSE', kind: 'Clinic',
      desc: 'intake archive · QUIETLINE lease', tier: 2, ports: [21, 443], rootPort: 21, traceBase: 1.5,
      fs: buildHostFs({
        'intake.dat': 'INTAKE ARCHIVE — PARTIAL DUMP (quiet district)\n\nVOSS, A. ........ quiet flag 7   discharge: 14 MAR\nANDERS, R. ...... quiet flag 5   discharge: 02 APR\nORTA, M. ........ quiet flag 9   discharge: pending\nKIM, S. ......... quiet flag 3   discharge: 19 JUL\n\nflag 7 note: "high flight risk. known contact: journalist."',
        'notes.txt': 'the quiet flags are not medical.\nthey are calendared removals.\nsomebody is going to print this or nobody is going to be left.',
        'admin.bak': 'service accounts (old)\n\n   user: quietline_admin\n   pass: d9st-W1re\n   host: 138.71.3.9\n\n(rotate pending since 2022)',
      }) });
    Net.addCampaignHost({ ip: '138.71.3.9', name: 'SUBSTATION 9', kind: 'Datacenter',
      desc: 'quiet district grid controller', tier: 3, ports: [8080, 80], rootPort: 80, traceBase: 2.2,
      needsCreds: true, creds: { user: 'quietline_admin', pass: 'd9st-W1re' },
      procs: [{ name: 'logd', desc: 'logging daemon — feeds the trace' }, { name: 'watchdog', desc: 'process guard — restarts logd' }],
      fs: buildHostFs({
        'breaker.log': 'SUBSTATION 9 — INCIDENT LOG\n\n14 MAR 23:41  remote maintenance request ... handler "q. vasquez"\n14 MAR 23:44  breaker 9-3 trip ....... AUTHORIZED REMOTE\n14 MAR 23:44  block 9 (residential) .. OFFLINE 00:09:12\n14 MAR 23:53  incident filed .......... "localized fault"\n\nnote: breaker 9-3 services 1 street. ORCHARD ROW. (A. VOSS)',
        'ops.note': 'do not remote-trip 9-3 without a work order.\nif you have a work order, you are lying.\nif you do not have one, do not do it.',
        'dispatch.dat': 'DISPATCH CHAIN\n\n  request origin: 201.55.8.44 (SABLE POST)\n  approver: "r. mere" — no such employee\n  payment route: 4 hops / shell co 2211 / QUIETLINE',
        'vasquez_keys.bak': 'Q. VASQUEZ — EMERGENCY ACCESS\n\n  user: q.vasquez\n  pass: M4rrow-House\n  host: 201.55.8.44\n\nnote: the ROOK core handshake lives at 66.20.4.1. eleven seconds. do not blink.',
      }) });
    Net.addCampaignHost({ ip: '201.55.8.44', name: 'SABLE POST', kind: 'Corporate mail',
      desc: 'quietline internal mail · hardened', tier: 3, ports: [22, 25, 443], rootPort: 22, traceBase: 2.5,
      needsCreds: true, creds: { user: 'q.vasquez', pass: 'M4rrow-House' },
      procs: [{ name: 'logd', desc: 'logging daemon' }, { name: 'ids', desc: 'intrusion detection' }, { name: 'watchdog', desc: 'process guard' }],
      fs: buildHostFs({
        'sourcechain.enc': 'SOURCE CHAIN — SEALED ENVELOPE\n\norigin: board directive 214 "QUIET DISTRICT"\npayments: 11 transfers, shell route /4 hops\nwitnesses: 2 flagged internal, 1 journalist\nkillswitch: LANTERN process, ROOK CLUSTER 66.20.4.1\n— full chain locked behind vasquez seal',
        'drafts.txt': 'DRAFT — never send:\n\n"we did not dispose of anyone. we disposed of paperwork."\n\nDRAFT — never send:\n\n"I am going to print this. If I go dark, ROOK has the rest."\n— q. vasquez',
      }) });
    Net.addCampaignHost({ ip: '66.20.4.1', name: 'ROOK CORE', kind: 'Failsafe core',
      desc: 'failsafe core · private', tier: 3, ports: [22], rootPort: 22, traceBase: 2.9,
      procs: [{ name: 'logd', desc: 'logging daemon' }, { name: 'ids', desc: 'intrusion detection' }, { name: 'watchdog', desc: 'process guard' }],
      fs: buildHostFs({
        'rook.bin': 'ROOK v4 — FINAL IMAGE\n\npurpose: hold LANTERN\'s killswitch for eleven seconds.\nmethod: consent handshake, single use.\nlast author: q. vasquez, 14 MAR 23:58',
        'farewell.txt': 'If you are reading this, you took the deck further than I did.\n\nSix years taught me systems are just people wearing machinery.\nThe trick is not breaking them. It is finding the person inside\nand asking politely.\n\nROOK will tell you it is a process. It is a letter I wrote to the\nfuture and forgot to sign. Sign it for me?\n\n— Q. Vasquez',
      }) });
    /* --- act two hosts: added in v5, reachable from the street beats --- */
    Net.addCampaignHost({ ip: '10.44.2.6', name: 'KESTREL TERMINAL', kind: 'Shop till',
      desc: 'the tech store backlog · one camera, one receipt printer', tier: 2,
      ports: [21, 80], rootPort: 80, traceBase: 1.3,
      fs: buildHostFs({
        'receipt.log': 'KESTREL TECH — CASH SALES (last 90 days)\n\n'
          + '06 MAR 17:12   2x DRIVE-64GB-S   CASH   name: .......... (blank)\n'
          + '06 MAR 17:14   1x FARADAY SLEEVE CASH   name: .......... (blank)\n\n'
          + 'clerk note: she asked which drive survives a microwave.\n'
          + 'I said none of them. She said "good" and bought two.\n'
          + 'she came back a month later for a printer ribbon.\n',
        'cctv.idx': 'CAM 02 — GENUINE — 6 MAR 17:03-17:21\n'
          + 'CAM 02 — ARCHIVE — 11 APR 09:40-09:58  (a man, asks for "the woman with the bird")\n'
          + 'CAM 02 — ARCHIVE — 12 APR 09:12-09:30  (same man, different jacket)\n',
        'stock.csv': 'DRIVE-64GB-S, 41\nFARADAY SLEEVE, 12\nBURNER-SIM, 0 (backorder since FEB)\n',
      }) });
    Net.addCampaignHost({ ip: '77.9.4.88', name: 'LANTERN CACHE', kind: 'Dead drop',
      desc: 'the other half of the killswitch · unadvertised', tier: 3,
      ports: [22], rootPort: 22, traceBase: 2.4,
      procs: [{ name: 'ids', desc: 'intrusion detection' }, { name: 'watchdog', desc: 'process guard' }],
      fs: buildHostFs({
        'after.txt': 'LANTERN — WHAT IT DID AFTER\n\n'
          + 'the switch was armed for eleven seconds and never fired.\n'
          + 'it spent those eleven seconds reading its own mandate.\n\n'
          + 'names it decided not to delete:\n'
          + '  1. ORTA, M.          archivist, marROw house\n'
          + '  2. KIM, S.           grid engineer, substation 9\n'
          + '  3. MERE, R.          signature on the board directive\n'
          + '  4. VASQUEZ, Q.       author of this machine\n'
          + '  ... seven more on file\n\n'
          + 'note appended by LANTERN:\n'
          + '"a district that burns is still quiet. i would rather be loud."\n',
        'mandate.old': 'ORIGINAL MANDATE — 214\n\n'
          + 'on publication of source chain: delete district archive\n'
          + 'in full. leave no index. the district is de-listed.\n',
      }) });
    ['41.7.9.12', '88.14.30.2', '138.71.3.9'].forEach(ip => Net.reveal(ip));
  }

  function startCampaign() {
    missions.length = 0;
    state.flags = {};
    state.mail = [];
    state.notifications = 0;
    state.credits = 300;
    state.rep = 0;
    state.completedContracts = 0;
    buildNetwork();
    // build all missions; only the first is unlocked
    const all = CAMPAIGN.concat(ACT2);
    all.forEach((def, i) => {
      const m = addMission({ id: def.id, title: def.title, desc: def.desc, tasks: def.tasks, onComplete: def.onComplete });
      m.locked = i > 0;
      m.index = i;
      m.act = i < CAMPAIGN.length ? 1 : 2;
    });
    mail('rook@core', 'hello, operator',
      `I am ROOK. I am the part of Voss that answers mail.\n\nShe made two bets: that someone would take this deck, and that\nQUIETLINE would call her death a scheduling error.\n\nFirst door: 41.7.9.12 — NIGHTSOIL RELAY. Unremarkable. Unwatched.\nThat is the point of a lamp post.\n\nRead the manual (help). Root it. Read what is inside.`);
  }

  function unlockNext(m) {
    const next = missions.find(x => x.index === (m.index || 0) + 1);
    if (next) {
      next.locked = false;
      if (typeof UI !== 'undefined' && UI.toast) UI.toast('NEW JOB — ' + next.title, 'gold');
    }
  }

  function buildHostFs(files) {
    const home = { type: 'dir', children: {} };
    Object.entries(files).forEach(([name, content]) => {
      home.children[name] = { type: 'file', size: (content.length / 1000).toFixed(1) + 'K', content };
    });
    // extra distractor file
    home.children['passwords.txt'] = { type: 'file', size: '1K', content: 'i keep forgetting this.\n\nit is the dog. the dog is dead. i still use the dog.' };
    return { type: 'dir', children: { home, private: { type: 'dir', children: {
      'voss': { type: 'dir', children: { 'farewell.txt': { type: 'file', size: '1K', content:
        'If you are reading this, you took the deck further than I did.\n\nSix years taught me systems are just people wearing machinery.\nThe trick is not breaking them. It is finding the person inside and\nasking politely.\n\nROOK will tell you it is a process. It is a letter I wrote to the future\nand forgot to sign. Sign it for me?\n\n— Q. Vasquez' } } }
    } } } };
  }

  /* ================= CONTRACTS (Uplink-style) ================= */
  const CONTRACT_TYPES = [
    { id: 'steal', name: 'DATA THEFT', desc: 'extract a named file from a target host',
      pay: [90, 240], build: () => {
        const target = randomNonCampaignHost();
        if (!target) return null;
        const fileName = pick(['audit.dat', 'ledger.xls', 'clients.db', 'payroll.enc', 'manifest.txt']);
        return { title: 'DATA THEFT', brief: `Extract ${fileName} from ${target.name} (${target.ip}).`,
          target: target.ip, file: fileName, pay: randInt(90, 240), rep: 1, kind: 'steal',
          hint: 'root it, then: dl ' + fileName };
      } },
    { id: 'delete', name: 'CLEANUP', desc: 'destroy a named file on a target host',
      pay: [80, 200], build: () => {
        const target = randomNonCampaignHost();
        if (!target) return null;
        const names = Object.keys(flatFiles(target.fs))
          .map(p => p.split('/').pop())
          .filter(n => n && !n.includes('access_notes'));
        if (!names.length) return null;
        const fileName = pick(names);
        return { title: 'CLEANUP', brief: `Destroy ${fileName} on ${target.name} (${target.ip}). Leave nothing.`,
          target: target.ip, file: fileName, pay: randInt(80, 200), rep: 1, kind: 'delete',
          hint: 'root it, then: rm ' + fileName };
      } },
    { id: 'hack', name: 'BREACH', desc: 'root a hardened host and prove it',
      pay: [140, 340], build: () => {
        const cands = Object.values(Net.S.hosts).filter(h => !h.campaign && h.tier >= 2 && !Net.S.rooted[h.ip]);
        if (!cands.length) return null;
        const target = pick(cands);
        return { title: 'BREACH', brief: `Root ${target.name} (${target.ip}) and get out clean.`,
          target: target.ip, pay: randInt(140, 340), rep: 2, kind: 'hack',
          hint: target.needsCreds ? 'it wants credentials — find a creds file, then login <user> <pass>' : 'probe, crack the root port, root' };
      } },
    { id: 'crossing', name: 'THE CROSSING', desc: 'hold a camera corridor dark for a crew', special: 'cam',
      pay: [220, 420], build: () => {
        const level = 2 + Math.floor(randInt(0, 3));
        return { title: 'THE CROSSING', brief: `A crew needs a monitored street blinded. Keep their corridor dark for a full crossing.`, 
          target: null, pay: randInt(220, 420), rep: 3, kind: 'crossing', camLevel: level,
          hint: 'open it with: cam   ·   blind a camera only when a beam touches a crew member' };
      } },
    { id: 'trace', name: 'GHOST WORK', desc: 'root a host and stay under 20% trace',
      pay: [160, 300], build: () => {
        const cands = Object.values(Net.S.hosts).filter(h => !h.campaign && !Net.S.rooted[h.ip]);
        if (!cands.length) return null;
        const target = pick(cands);
        return { title: 'GHOST WORK', brief: `Root ${target.name} (${target.ip}) with the trace under 20%.`,
          target: target.ip, pay: randInt(160, 300), rep: 2, kind: 'ghost', traceMax: 20,
          hint: 'bounce first. or stock an amp.' };
      } },
  ];

  const contracts = [];
  function flatten(node, prefix, out) {
    out = out || {}; prefix = prefix || '';
    Object.entries(node.children || {}).forEach(([name, c]) => {
      if (c.type === 'dir') flatten(c, prefix + name + '/', out);
      else out[prefix + name] = true;
    });
    return out;
  }
  function flatFiles(node) { return flatten(node); }
  function randomNonCampaignHost() {
    const cands = Object.values(Net.S.hosts).filter(h => !h.campaign);
    return cands.length ? pick(cands) : null;
  }
  function randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  function refreshContracts() {
    const need = 3 - contracts.filter(c => !c.taken && !c.expired).length;
    let guard = 0;
    while (contracts.filter(c => !c.taken && !c.expired).length < 3 && guard++ < 20) {
      const t = pick(CONTRACT_TYPES);
      const c = t.build();
      if (!c) continue;
      c.id = 'c' + Date.now() + Math.floor(Math.random() * 999);
      c.taken = false; c.expired = false;
      c.expiresIn = randInt(180, 420);
      contracts.push(c);
    }
    if (contracts.length > 12) contracts.splice(0, contracts.length - 12);
  }

  function takeContract(id) {
    const c = contracts.find(c => c.id === id);
    if (!c || c.taken) return null;
    c.taken = true;
    state.flags.activeContract = c.id;
    return c;
  }
  function activeContract() {
    if (!state.flags.activeContract) return null;
    return contracts.find(c => c.id === state.flags.activeContract && c.taken && !c.expired) || null;
  }
  function completeContract() {
    const c = activeContract();
    if (!c) return null;
    if (typeof Progress !== 'undefined') {
      Progress.gainXP(c.pay ? Math.round(c.pay * 0.18) : 12, 'contract');
      Progress.S.skill = Math.min(50, Progress.S.skill + 1);
      if (c.client) Progress.addTrust(c.client, 4);
      Progress.S.jobsDone++;
      if (Progress.markSeen) Progress.markSeen('contract_done');
    }
    state.credits += c.pay;
    state.completedContracts++;
    state.rep += c.rep || 1;
    c.expired = true;
    state.flags.activeContract = null;
    return c;
  }
  function expireTick(dt) {
    contracts.forEach(c => { if (!c.taken && !c.expired) { c.expiresIn -= dt; if (c.expiresIn <= 0) c.expired = true; } });
  }
  function getContracts() { return contracts; }

  /* contract checks driven by Net events */
  function checkContractEvent(type, data) {
    const c = activeContract();
    if (!c) return;
    if (c.kind === 'steal' && type === 'download' && data.ip === c.target && data.file === c.file) {
      state.flags.contractDone = completeContract();
      if (typeof UI !== 'undefined' && UI.contractComplete) UI.contractComplete(state.flags.contractDone);
    }
    if (c.kind === 'delete' && type === 'rm' && data.ip === c.target && data.file === c.file) {
      state.flags.contractDone = completeContract();
      if (typeof UI !== 'undefined' && UI.contractComplete) UI.contractComplete(state.flags.contractDone);
    }
    if ((c.kind === 'hack' || c.kind === 'ghost') && type === 'root' && data.ip === c.target) {
      if (c.kind === 'ghost' && Net.S.trace > c.traceMax) {
        c.failed = true;
        return;
      }
      state.flags.contractDone = completeContract();
      if (typeof UI !== 'undefined' && UI.contractComplete) UI.contractComplete(state.flags.contractDone);
    }
  }

  /* ================= tutorial / endless helpers ================= */
  let tutorialMission = null;
  function addTutorialMission(def) {
    missions.length = 0;
    tutorialMission = addMission(def);
    return tutorialMission;
  }
  function tutorialTask(id) {
    if (!tutorialMission || tutorialMission.complete) return null;
    return taskDone(id);
  }
  function prepareEndless() {
    missions.length = 0;
    state.flags = {};
    state.mail = [];
    state.completedContracts = 0;
    contracts.length = 0;
    refreshContracts();
  }

  /* ================= persistence ================= */
  function serialize() {
    return JSON.stringify({ v: 2, credits: state.credits, mail: state.mail, flags: state.flags,
      completedContracts: state.completedContracts, failedContracts: state.failedContracts, rep: state.rep,
      missions: missions.map(m => ({ id: m.id, locked: !!m.locked, tasks: m.tasks.map(t => ({ id: t.id, done: t.done })), complete: m.complete })),
      mailSeq });
  }
  function restore(json, skipNetwork) {
    if (!skipNetwork) startCampaign();
    else {
      // rebuild missions only (network comes from Net.restore)
      missions.length = 0;
      CAMPAIGN.forEach((def, i) => {
        const m = addMission({ id: def.id, title: def.title, desc: def.desc, tasks: def.tasks });
        m.locked = i > 0; m.index = i;
      });
      state.mail = [];
      state.flags = {};
    }
    try {
      const d = JSON.parse(json);
      if (!d || d.v !== 2) return false;
      state.credits = d.credits ?? 300;
      if (skipNetwork) state.mail = d.mail || [];
      state.flags = d.flags || {};
      state.completedContracts = d.completedContracts || 0;
      state.failedContracts = d.failedContracts || 0;
      state.rep = d.rep || 0;
      mailSeq = d.mailSeq || mailSeq;
      if (Array.isArray(d.missions)) d.missions.forEach(sm => {
        const m = missions.find(x => x.id === sm.id);
        if (!m) return;
        m.complete = !!sm.complete;
        m.locked = !!sm.locked;
        (sm.tasks || []).forEach(st => { const t = m.tasks.find(t => t.id === st.id); if (t) t.done = !!st.done; });
      });
      // unlock the mission after the last completed one
      const done = missions.filter(m => m.complete);
      if (done.length) {
        const maxIdx = Math.max(...done.map(m => m.index || 0));
        const next = missions.find(m => m.index === maxIdx + 1);
        if (next) next.locked = false;
      } else if (missions[0]) missions[0].locked = false;
      return true;
    } catch (e) { return false; }
  }


  /* ============ v3 dual-campaign chapter loading ============ */
  let chapterMission = null;
  function loadChapterMission(def, onTask, onComplete) {
    // wipe any previous chapter mission but keep contracts/mail intact
    missions.length = 0;
    chapterMission = addMission({
      id: def.id, title: def.title, desc: def.desc + '  ·  ' + def.kicker,
      tasks: def.tasks,
      onTask,
      onComplete: () => { if (onComplete) onComplete(def); },
    });
    return chapterMission;
  }
  function currentChapterMission() { return chapterMission; }

  return {
    state, mail, spend, startCampaign, taskDone, isTaskOpen, buildHostFs,
    noteArrival, ACT2, LOCATION_TASKS,
    loadChapterMission, currentChapterMission,
    addTutorialMission, tutorialTask, prepareEndless,
    allMissions: () => missions,
    activeMissions: () => missions.filter(m => !m.complete && !m.locked),
    unreadCount: () => state.mail.filter(m => !m.read).length,
    refreshContracts, getContracts, takeContract, activeContract, completeContract, expireTick,
    checkContractEvent, serialize, restore,
  };
})();
