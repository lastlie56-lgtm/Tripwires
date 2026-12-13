/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v2 — terminal interpreter ============ */
const Term = (() => {
  const $ = id => document.getElementById(id);
  const history = [];
  let histIdx = -1;
  let cwd = '/';

  function promptMsg(txt) {
    const node = Net.S.current ? Net.currentHost().name.toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'deck';
    const c = document.createElement('div');
    c.className = 'ln in';
    c.innerHTML = '<span class="dim">ghostline@' + node + '</span> <span class="blue">' + cwd + '</span> <span class="dim">$</span> ' + UI.esc(txt);
    $('term-out').appendChild(c);
    UI.scrollBottom();
  }

  function banner() {
    UI.print('');
    UI.print('  G H O S T L I N E', 'head');
    UI.print('  deck os · failsafe edition · ' + (typeof GVERSION !== 'undefined' ? GVERSION.line : 'v4.1'), 'dim');
    UI.rule();
    UI.print('MESH CONTRACTS live on the BOARD tab · mail on COM · manual in MANUAL.', 'dim');
    UI.print('Type  help  for Quill\'s notes.', 'dim');
    UI.print('');
  }

  /* -------- task helpers -------- */
  function isTask(id) { return Story.isTaskOpen(id); }
  function doTask(id) { if (isTask(id)) Story.taskDone(id); }

  function markTermUsed() {
    if (typeof Progress !== 'undefined' && Progress.markSeen) Progress.markSeen('terminal_used');
  }

  function wireNetEvents() {
    Net.on((type, data) => {
      // campaign task hooks (v2 legacy + v3 chapters)
      if (type === 'root') {
        const ip = data.ip;
        ['a01_root','a02_root','a03_root','a05_root','a06_root','c01_root','c02_root','c04_root','c05_root','c06_root'].forEach(t => {
          if (Story.isTaskOpen(t)) Story.taskDone(t);
        });
        if (ip === '41.7.9.12') doTask('relay_root');
        if (ip === '88.14.30.2') doTask('clinic_root');
        if (ip === '138.71.3.9') doTask('grid_root');
        if (ip === '201.55.8.44') doTask('post_root');
        if (ip === '66.20.4.1') doTask('core_root');
      }
      if (type === 'download') {
        const ip = data.ip;
        const ft = { intake: 'a02_dl', breaker: 'a03_dl', chain: 'a05_dl', rook: 'a06_dl',
          intake_c: 'c02_read', breaker_c: 'c04_dl', chain_c: 'c05_dl' };
        if (data.file === 'intake.dat') { if (Story.isTaskOpen('a02_dl')) Story.taskDone('a02_dl'); if (Story.isTaskOpen('c02_read')) Story.taskDone('c02_read'); }
        if (data.file === 'breaker.log') { if (Story.isTaskOpen('a03_dl')) Story.taskDone('a03_dl'); if (Story.isTaskOpen('c04_dl')) Story.taskDone('c04_dl'); }
        if (data.file === 'sourcechain.enc') { if (Story.isTaskOpen('a05_dl')) Story.taskDone('a05_dl'); if (Story.isTaskOpen('c05_dl')) Story.taskDone('c05_dl'); }
        if (data.file === 'rook.bin' && Story.isTaskOpen('a06_dl')) Story.taskDone('a06_dl');
        if (ip === '88.14.30.2' && data.file === 'intake.dat') doTask('clinic_dl');
        if (ip === '138.71.3.9' && data.file === 'breaker.log') doTask('grid_dl');
        if (ip === '201.55.8.44' && data.file === 'sourcechain.enc') doTask('post_dl');
        if (ip === '66.20.4.1' && data.file === 'rook.bin') doTask('core_dl');
      }
      if (type === 'wipe') {
        if (Story.isTaskOpen('a02_wipe')) Story.taskDone('a02_wipe');
        if (Story.isTaskOpen('a05_wipe')) Story.taskDone('a05_wipe');
        if (data.ip === '88.14.30.2') doTask('clinic_wipe');
        if (data.ip === '201.55.8.44') doTask('post_wipe');
      }
      if (type === 'kill') {
        if (Story.isTaskOpen('a03_kill')) Story.taskDone('a03_kill');
        if (Story.isTaskOpen('c04_kill')) Story.taskDone('c04_kill');
      }
      if (type === 'ps' || type === 'kill') { Campaign.psiDone && Campaign.psiDone(data.ip); }
      if (type === 'cat') {
        if (data.file === 'district.cfg' && Story.isTaskOpen('a01_read')) Story.taskDone('a01_read');
        if (data.file === 'farewell.txt') Campaign.readFarewell && Campaign.readFarewell();
      }
      if (type === 'kill' && data.ip === '138.71.3.9') doTask('grid_kill');
      // contract engine
      Story.checkContractEvent(type, data);
      if (Story.state.flags.contractDone) {
        const c = Story.state.flags.contractDone;
        Story.state.flags.contractDone = null;
        if (typeof Modes !== 'undefined') Modes.onContractPaid(c);
      }
      // map ping
      if (UI.mapPing) UI.mapPing(type, data);
    });
  }

  /* -------- commands -------- */
  const CMDS = {
    help() {
      UI.openHelp();
    },
    /**
     * v6.3: escape hatch. There was no way out of a lesson a player could not
     * complete - a typo'd file name, a minigame that would not click on their
     * phone, a missed instruction - and the whole game sat behind it. A
     * tutorial that can trap someone is worse than no tutorial.
     */
    skip() {
      if (typeof Rook === 'undefined' || !Rook.active) {
        return UI.print('nothing to skip — the lessons are already behind you.', 'dim');
      }
      const st = Rook.current();
      UI.print('');
      UI.print('skipping "' + (st ? st.title : 'this lesson') + '" — you can read it again with  rook  later.', 'amber');
      Rook.advance(true);
      UI.print('');
    },
    rook() {
      if (typeof Rook === 'undefined') return;
      const st = Rook.current();
      if (!st) return UI.print('ROOK is quiet. the lessons are done.', 'dim');
      UI.print('');
      UI.printHtml('<span class="head">ROOK</span>', '');
      UI.print(st.say, 'bright');
      if (st.show) UI.print(st.show, 'dim');
      if (st.task) UI.print('  → ' + st.task, 'amber');
      UI.print('  (if you are stuck, type: skip)', 'dim');
      UI.print('');
    },
    /* ---- v6: people / cases ---- */
    case() {
      if (typeof PeopleUI === 'undefined') return UI.print('the file is not loaded.', 'dim');
      PeopleUI.printCases();
    },
    thefile() {
      if (typeof PeopleUI === 'undefined') return;
      PeopleUI.openBoard();
    },
    people() {
      if (typeof PeopleUI === 'undefined') return;
      PeopleUI.openBoard();
    },
    find(...args) {
      if (typeof PeopleUI === 'undefined') return;
      const q = args.join(' ').trim();
      if (!q) return UI.print('usage: find <name>  — searches the district index', 'dim');
      PeopleUI.printPerson(q);
    },
    games() {
      const list = (typeof Games !== 'undefined') ? Games.list() : [];
      UI.print('');
      UI.printHtml('<span class="head">MINIGAMES ON THIS DECK</span>', '');
      UI.print('  ' + list.join(' · '), 'dim');
      UI.print('  each one is bound to a case step or a contract action.', 'dim');
      UI.print('');
    },
    play(...args) {
      const kind = (args[0] || '').toLowerCase();
      if (typeof Games === 'undefined' || !Games.REGISTRY[kind]) {
        return UI.print('usage: play <' + (typeof Games !== 'undefined' ? Games.list().join('|') : '') + '>', 'dim');
      }
      Games.run(kind, { difficulty: 1 }, score => {
        UI.print('', 'dim');
        UI.print('result: ' + Math.round(score * 100) + '%', score > 0.5 ? 'bright' : 'dim');
      });
    },
    scan() {
      if (Story.isTaskOpen('a01_scan')) Story.taskDone('a01_scan');
      if (Story.isTaskOpen('c01_scan')) Story.taskDone('c01_scan');
      const r = Net.scan();
      UI.print('scanning mesh…', 'dim');
      AudioSys.open();
      setTimeout(() => {
        r.found.forEach(f => UI.printHtml(`  <span class="bright">${f.ip.padEnd(15)}</span> ${f.name} <span class="dim">· tier ${f.tier}</span>`, ''));
        if (!r.found.length) UI.print('  nothing new. the mesh is quiet.', 'dim');
        UI.print('');
      }, 400);
    },
    nodes() {
      if (!Net.S.discovered.length) return UI.print('nothing mapped. run scan.', 'dim');
      Net.S.discovered.forEach(ip => {
        const h = Net.S.hosts[ip];
        const flags = [];
        if (Net.S.rooted[ip]) flags.push('ROOTED');
        if (Net.S.credsKnown[ip]) flags.push('KEY');
        UI.printHtml(`  <span class="bright">${ip.padEnd(15)}</span> ${h.name} ${flags.length ? '<span class="blue">· ' + flags.join(' · ') + '</span>' : ''}`, '');
      });
      UI.printHtml('<span class="dim">open the MAP tab for the mesh view.</span>', '');
    },
    connect(args) {
      const ip = args[0];
      if (!ip) return UI.print('usage: connect <ip>', 'dim');
      if (!Net.S.discovered.includes(ip)) { AudioSys.deny(); return UI.print('host not mapped. run scan.', 'red'); }
      const r = Net.connect(ip);
      if (!r.ok) { AudioSys.deny(); return UI.print(r.err, 'red'); }
      cwd = '/';
      AudioSys.open();
      const h = Net.currentHost();
      UI.print('');
      UI.printHtml('<span class="dim">── link established ──</span>', '');
      UI.printHtml(`<span class="bright">${h.name}</span> <span class="dim">[${ip}]</span> — ${h.desc}`, '');
      if (Net.S.bounces.length) UI.printHtml(`<span class="blue">bounce chain:</span> <span class="dim">${Net.S.bounces.join(' → ')} →</span>`, '');
      UI.printHtml('<span class="dim">probe to see ports. ls once rooted. help if lost.</span>', '');
      UI.print('');
      UI.setNode();
    },
    disconnect() {
      if (!Net.isConnected()) return UI.print('not connected.', 'dim');
      const heat = Net.S.trace > 25 ? Math.round(Net.S.trace * .45) : 0;
      Net.disconnect();
      cwd = '/';
      AudioSys.enter();
      UI.print('link closed. trace reset.' + (heat ? ' passive heat +' + heat + '%.' : ''), 'dim');
      UI.setNode();
    },
    probe() {
      if (!Net.isConnected()) return UI.print('not connected.', 'dim');
      const ports = Net.probe();
      AudioSys.open();
      setTimeout(() => {
        ports.forEach(p => UI.printHtml(
          `  <span class="bright">${String(p.port).padEnd(6)}</span> ${p.service.padEnd(6)} ${p.sealed ? '<span class="amber">SEALED</span>' : '<span class="blue">OPEN</span>'}`, ''));
        UI.print('');
      }, 350);
    },
    crack(args) {
      if (!Net.isConnected()) return UI.print('not connected.', 'dim');
      const port = parseInt(args[0], 10);
      const h = Net.currentHost();
      if (!port || !h.ports.some(p => p.port === port)) return UI.print('port not open on this node. probe first.', 'dim');
      if (Net.isCracked(port)) return UI.print('port ' + port + ' already open.', 'dim');
      UI.strike(port, Net.S.upg.cracker, (ok, aborted) => {
        if (aborted) return UI.print('aborted.', 'dim');
        if (!ok) { AudioSys.fail(); return UI.print('the pulse slipped. try again.', 'red'); }
        Net.crackPort(port);
        AudioSys.root();
        UI.print('port ' + port + ' (' + Net.PORT_INFO[port] + ') cracked.', 'bright');
        UI.print('');
      });
    },
    login(args) {
      if (!Net.isConnected()) return UI.print('not connected.', 'dim');
      const r = Net.login(args[0], args[1]);
      if (!r.ok) { AudioSys.deny(); return UI.print(r.err, 'red'); }
      AudioSys.open();
      UI.print('identity accepted. seal released.', 'bright');
    },
    creds() {
      const known = Net.S.credsKnown;
      const ips = Object.keys(known);
      if (!ips.length) return UI.print('no keys on file. read files that look like backups. cat finds them.', 'dim');
      ips.forEach(ip => {
        const h = Net.S.hosts[ip];
        UI.printHtml(`  <span class="bright">${ip.padEnd(15)}</span> ${h ? h.name : '?'} <span class="dim">· ${known[ip].user} / ${known[ip].pass}</span>`, '');
      });
      UI.printHtml('<span class="dim">login uses the key automatically when you omit args.</span>', '');
    },
    root() {
      if (!Net.isConnected()) return UI.print('not connected.', 'dim');
      const r = Net.tryRoot();
      if (!r.ok) { AudioSys.deny(); return UI.print(r.err, 'red'); }
      AudioSys.root();
      UI.print('root@' + Net.currentHost().name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + ' #', 'bright');
      UI.print('filesystem open. try ls.', 'dim');
    },
    ls(args) {
      if (!Net.isConnected()) return UI.print('not connected.', 'dim');
      const path = args[0] || cwd;
      const r = Net.ls(path);
      if (!r.ok) { AudioSys.deny(); return UI.print(r.err, 'red'); }
      r.entries.forEach(e => UI.printHtml(
        e.isDir ? `  <span class="blue">${e.name.padEnd(22)}</span> <span class="dim">dir</span>`
                : `  <span class="bright">${e.name.padEnd(22)}</span> <span class="dim">${e.size}</span>`, ''));
      UI.print('');
    },
    cd(args) {
      if (!Net.isConnected()) return UI.print('not connected.', 'dim');
      if (!Net.isRooted()) return UI.print('permission denied — root required.', 'dim');
      const want = Net.normalizePath(cwd, args[0] || '/');
      const r = Net.ls(want);
      if (!r.ok) { AudioSys.deny(); return UI.print('no such path.', 'red'); }
      cwd = want;
      UI.printHtml(`<span class="dim">now in</span> <span class="blue">${cwd}</span>`, '');
    },
    cat(args) {
      if (!args[0]) return UI.print('usage: cat <file>', 'dim');
      if (!Net.isConnected()) return UI.print('not connected.', 'dim');
      const path = Net.normalizePath(cwd, args[0]);
      const r = Net.cat(path);
      if (!r.ok) { AudioSys.deny(); return UI.print(r.err, 'red'); }
      AudioSys.key();
      UI.printHtml('<pre class="fileview">' + UI.esc(r.content) + '</pre>', '');
      const base = path.split('/').pop();
      if (base === 'district.cfg') {
        doTask('relay_read');
        if (Story.isTaskOpen('a01_read')) Story.taskDone('a01_read');
      }
      if (base === 'farewell.txt') {
        if (!Story.state.flags.farewell) {
          Story.state.flags.farewell = true;
          setTimeout(() => UI.toast('✦ farewell.txt — she left a letter', 'gold'), 500);
        }
        if (typeof Campaign !== 'undefined') Campaign.readFarewell();
      }
      if (base === 'intake.dat' && Story.isTaskOpen('c02_read')) Story.taskDone('c02_read');
    },
    download(args) { this.dl(args); },
    dl(args) {
      if (!args[0]) return UI.print('usage: dl <file>', 'dim');
      if (!Net.isConnected()) return UI.print('not connected.', 'dim');
      const path = Net.normalizePath(cwd, args[0]);
      const r = Net.download(path);
      if (!r.ok) { AudioSys.deny(); return UI.print(r.err, 'red'); }
      AudioSys.ping();
      UI.print('downloading ' + r.name + ' …', 'dim');
      setTimeout(() => { UI.print('saved to ~/evidence/' + r.name, 'bright'); UI.print(''); }, 450);
    },
    rm(args) {
      if (!args[0]) return UI.print('usage: rm <file>', 'dim');
      if (!Net.isConnected()) return UI.print('not connected.', 'dim');
      const path = Net.normalizePath(cwd, args[0]);
      const r = Net.rm(path);
      if (!r.ok) { AudioSys.deny(); return UI.print(r.err, 'red'); }
      AudioSys.success();
      UI.print(r.name + ' shredded. no copy, no trace.', 'bright');
    },
    mv(args) {
      if (!args[0] || !args[1]) return UI.print('usage: mv <file> <new_name>', 'dim');
      if (!Net.isConnected() || !Net.isRooted()) return UI.print('root required.', 'dim');
      const h = Net.currentHost();
      const src = Net.normalizePath(cwd, args[0]);
      const r = Net.cat(src);
      if (!r.ok) return UI.print(r.err, 'red');
      const dst = args[1].startsWith('/') ? args[1] : Net.normalizePath(cwd, args[1]);
      const parts = dst.split('/'); const name = parts.pop(); const dparts = parts.join('/');
      const dnode = Net.ls(dparts || '/');
      if (!dnode.ok) return UI.print('no such destination.', 'red');
      const r2 = Net.rm(src);
      if (!r2.ok) return UI.print(r2.err, 'red');
      // write into dest dir through a tiny helper: use download path trick not needed — direct fs access
      const target = Net.normalizePath('/', dparts || '/');
      (function insert(node, parts2) {
        if (!parts2.length) { node.children[name] = { type: 'file', size: (r.content.length / 1000).toFixed(1) + 'K', content: r.content }; return; }
        insert(node.children[parts2[0]], parts2.slice(1));
      })(h.fs, target.split('/').filter(Boolean));
      AudioSys.hit();
      UI.print('moved to ' + dst, 'bright');
    },
    wipe() {
      if (!Net.isConnected()) return UI.print('not connected.', 'dim');
      const r = Net.wipe();
      if (!r.ok) { AudioSys.deny(); return UI.print(r.err, 'red'); }
      AudioSys.success();
      UI.print('logs scrubbed: −' + r.cut + ' trace. now ' + r.trace + '%.', 'bright');
    },
    ps() {
      if (!Net.isConnected()) return UI.print('not connected.', 'dim');
      const r = Net.ps();
      if (!r.ok) { AudioSys.deny(); return UI.print(r.err, 'red'); }
      r.procs.forEach(p => UI.printHtml(
        `  <span class="bright">${String(p.pid).padEnd(6)}</span> ${p.name.padEnd(10)} ${p.alive ? '<span class="blue">RUNNING</span>' : '<span class="dim">DEAD</span>'} <span class="dim">${p.desc}</span>`, ''));
      UI.print('');
    },
    kill(args) {
      if (!args[0]) return UI.print('usage: kill <name|pid>', 'dim');
      if (!Net.isConnected()) return UI.print('not connected.', 'dim');
      const r = Net.kill(args[0]);
      if (!r.ok) { AudioSys.deny(); return UI.print(r.err, 'red'); }
      AudioSys.hit();
      UI.print(r.proc + ' terminated. it was ' + r.desc + '.', 'bright');
    },
    bounce(args) {
      if (!args.length || args[0] === 'list') {
        const chain = Net.S.bounces;
        if (!chain.length) return UI.print('no bounces. add one: bounce <ip-of-a-mapped-host>', 'dim');
        UI.print('chain: ' + chain.join(' → ') + ' → ' + (Net.S.current || 'target'), 'dim');
        UI.print('trace multiplier now ×' + Net.traceMult().toFixed(2), 'blue');
        return;
      }
      if (args[0] === 'clear') { Net.bounceClear(); AudioSys.enter(); return UI.print('chain cleared.', 'dim'); }
      const ip = args[0];
      if (!Net.S.discovered.includes(ip)) return UI.print('unknown host. scan first.', 'dim');
      const r = Net.bounceAdd(ip);
      if (!r.ok) { AudioSys.deny(); return UI.print(r.err, 'red'); }
      AudioSys.open();
      UI.print('hop added: ' + ip + '. chain length ' + Net.S.bounces.length + '/' + Net.maxBounces() + '.', 'bright');
    },
    use(args) {
      const id = args[0];
      if (!id) return UI.print('usage: use <snoop|amp|proxy|scrubber>', 'dim');
      const r = Net.useTool(id);
      if (!r.ok) { AudioSys.deny(); return UI.print(r.err, 'red'); }
      AudioSys.success();
      if (id === 'snoop') {
        UI.print('snoop deployed — ports revealed without a probe:', 'bright');
        r.ports.forEach(p => UI.print(`  ${String(p.port).padEnd(6)} ${p.service.padEnd(6)} ${p.sealed ? 'SEALED' : 'OPEN'}`, ''));
      } else if (id === 'amp') UI.print('trace amp engaged — reduced trace for 20s.', 'bright');
      else if (id === 'proxy') UI.print('proxy rotation complete — active trace zeroed.', 'bright');
      else if (id === 'scrubber') UI.print('scrubber burned — passive heat zeroed.', 'bright');
    },
    clear() { UI.clear(); },
    mail() { UI.openCom(); },
    tasks() { UI.openJobs(); },
    board() { UI.openBoard(); },
    map() { UI.openMapTab(); },
    tools() { UI.openTools(); },
    contract() {
      const c = Story.activeContract();
      if (!c) return UI.print('no active contract. open the BOARD tab.', 'dim');
      UI.printHtml(`<span class="amber">${c.title}</span> — ${c.brief}`, '');
      UI.printHtml(`<span class="dim">${c.hint || ''}</span>`, '');
    },
    mall(args) { UI.openMall(args && args[0]); },
    bank() { UI.openBank(); },
    draw() { UI.openDraw('general'); },
    laptop() { UI.openLaptop(); },
    stats() { UI.openStats(); },
    practice(args) {
      if (typeof Modes === 'undefined') return UI.print('practice network unavailable.', 'dim');
      if (args && args[0] === 'off') {
        UI.print('leaving the practice network…', 'dim');
        if (Modes.tutorial) Modes.tutorial.done = true;
        if (typeof Campaign !== 'undefined' && Campaign.faction() && Campaign.chapter() != null) {
          setTimeout(() => { try { Campaign.chapters ? Campaign.start() : null; } catch (e) {} UI.toast('back in the district', 'gold'); }, 400);
        } else {
          UI.toast('back in the district', 'gold');
        }
        return;
      }
      Modes.buildTutorialNetwork();
      UI.print('');
      UI.printHtml('<span class="head">── PRACTICE NETWORK ──</span>', '');
      UI.print('a safe mesh with no trace and no consequences. each command is explained as you find it.', 'dim');
      UI.print('try:  scan  ·  connect <ip>  ·  probe  ·  crack <port>  ·  root  ·  ls  ·  cat <file>', 'dim');
      UI.print('when you are done, type  practice off  to return to the district.', 'dim');
      UI.print('');
    },
    ops() {
      const a = Ops.active();
      if (a) {
        UI.printHtml(`<span class="amber">ACTIVE OP</span> — ${a.title}`, '');
        UI.printHtml(`<span class="dim">${a.brief}</span>`, '');
        UI.printHtml(`<span class="dim">target ${a.target} · ${a.hint}</span>`, '');
        return;
      }
      const r = Ops.rank();
      UI.print(`career: ${r.name} (${r.points} pts) · ${Ops.S.clean} clean / ${Ops.S.failed} burned · streak ${Ops.S.streak}`, 'bright');
      UI.print('open the OPERATIONS board to take work → ops board', 'dim');
      UI.openOps();
    },
    'ops board'() { UI.openOps(); },
    eat(args) {
      const id = (args[0] || '').toLowerCase();
      if (!id) {
        // auto-consume the best food available
        const inv = Mall.S.inventory;
        const order = ['bento','ramen','sando','noodles','dates','painkill'];
        const pickId = order.find(x => inv[x]) || Mall.FOOD.find(f => f.kind === 'food' && inv[f.id])?.id;
        if (!pickId) return UI.print('no food in your bag. mall → FOOD. (or: mall)', 'dim');
        Mall.consume(pickId);
        return UI.print('ate ' + pickId + '. hunger ' + Math.round(Progress.S.hunger) + '%.', 'bright');
      }
      if (Mall.consume(id)) UI.print('consumed ' + id + '.', 'bright');
    },
    drink(args) {
      const inv = Mall.S.inventory;
      const order = ['energy','coffee','water'];
      const pickId = order.find(x => inv[x]);
      if (!pickId) return UI.print('nothing to drink. mall → FOOD & DRINK.', 'dim');
      Mall.consume(pickId);
      UI.print('drank ' + pickId + '. thirst ' + Math.round(Progress.S.thirst) + '%.', 'bright');
    },
    scrub() {
      if (Mall.S.needsScrub) {
        Mall.scrubBank();
        UI.print('the ledger reopens blank. the bank never saw you.', 'bright');
      } else if (Progress.S.wanted > 0) {
        Progress.coolWanted(1);
        UI.print('you lay low for a while. wanted down one star.', 'dim');
      } else UI.print('nothing to scrub.', 'dim');
    },
    rob() { UI.openBank(); },
    sleep() { Progress.sleep(); UI.print('six hours gone. energy ' + Math.round(Progress.S.energy) + '%.', 'bright'); },
    phone() { UI.openPhoneTab(); },
    wire(args) { UI.openWireTab(); if (args && args[0]) UI.print('opening ' + args[0] + '…', 'dim'); },
    dispatch() { UI.openDispatch ? UI.openDispatch() : UI.toast('dispatch is catcher-only', 'dim'); },
    call(args) {
      const id = (args[0] || '').toLowerCase();
      if (!id) return UI.print('usage: call <contact>  (rook, mara, ferryman, quill)', 'dim');
      if (!Phone.isUnlocked(id)) return UI.print('no number for that name. maybe you have not met them.', 'red');
      UI3 ? (UI.openPhoneTab(), setTimeout(() => {}, 0)) : null;
      const node = Phone.startCall(id);
      if (!node) return UI.print('that line does not accept calls.', 'dim');
      UI.print('');
      UI.printHtml(`<span class="amber">${node.contact.name}</span> <span class="dim">[${node.contact.num}]</span>`, '');
      UI.print('"' + node.them + '"', 'bright');
      (node.opts || []).forEach((o, i) => UI.printHtml(`<span class="dim">  ${i + 1})</span> ${UI.esc(o.text)}`, ''));
      if (node.end) { Phone.endCall(); }
      else {
        UI.printHtml('<span class="dim">reply with: say <n>   ·   hangup</span>', '');
        window._callOpts = node.opts;
      }
      if (typeof Campaign !== 'undefined') Campaign.readFarewell ? null : null;
    },
    say(args) {
      const n = parseInt(args[0], 10) - 1;
      const opts = window._callOpts;
      if (!opts || !opts[n]) return UI.print('no such line. use: say 1', 'dim');
      const nx = Phone.choose(n);
      if (!nx) return;
      UI.print('> ' + opts[n].text, 'blue');
      UI.print('"' + nx.them + '"', 'bright');
      (nx.opts || []).forEach((o, i) => UI.printHtml(`<span class="dim">  ${i + 1})</span> ${UI.esc(o.text)}`, ''));
      if (nx.end) { Phone.endCall(); window._callOpts = null; UI.print('(call ended)', 'dim'); }
      else window._callOpts = nx.opts;
      // quill call = a07 task, ferryman call = hint
      if (Story.isTaskOpen('a07_call') && nx.end) Story.taskDone('a07_call');
    },
    hangup() { Phone.endCall(); window._callOpts = null; UI.print('(call ended)', 'dim'); },
    cam() {
      const lvl = Math.min(6, 2 + Math.floor((Campaign.state.chapter || 0) / 2));
      UI.openCamSweep(lvl, res => {
        UI.print('');
        if (res && res.won) {
          UI.print('CORRIDOR CLEAR — the crew crossed. score ' + res.score + '.', 'bright');
          Story.taskDone('a04_cams');
          Story.taskDone('a04_after');
        } else {
          UI.print('the sweep failed. alarm ' + (res ? res.alarm : 100) + '%. try again: cam', 'red');
        }
      });
    },
    hold() {
      if (!Story.isTaskOpen('c06_hold')) return UI.print('nothing to hold. LANTERN is not armed yet.', 'dim');
      UI.openHoldMinigame(() => {
        Story.taskDone('c06_hold');
        UI.print('LANTERN HELD. eleven seconds. the archive is still here.', 'bright');
      });
    },
    side() {
      const f = Game.faction();
      UI.printHtml(`you are the <span class="bright">${f.toUpperCase()}</span>. the other side is the same night from the other end.`, '');
    },
    publish() {
      // v3: publish ties to campaign chapter a06_publish, whichever mission holds it
      const open = Story.allMissions().find(m => m.id === 'a06' || m.id === 'core');
      if (open && open.tasks.some(t => t.id === 'a06_publish' && !t.done)) {
        UI.print('uploading chain to 15 newsrooms…', 'amber');
        AudioSys.alarm(.5);
        setTimeout(() => {
          AudioSys.success(); AudioSys.alarm(0);
          UI.print('');
          UI.printHtml('<span class="head">████████████████████████████████</span>', '');
          UI.printHtml('<span class="head">   THE QUIET DISTRICT IS AWAKE</span>', '');
          UI.printHtml('<span class="head">████████████████████████████████</span>', '');
          UI.print('');
          Story.taskDone('a06_publish');
          UI.print('ROOK held the killswitch. both hands. eleven seconds.', 'dim');
          return;
        }, 1100);
        return;
      }
      const core = Story.allMissions().find(m => m.id === 'core');
      const ready = core && core.tasks.find(t => t.id === 'core_dl') && core.tasks.find(t => t.id === 'core_dl').done;
      if (!ready) return UI.print('nothing to publish yet. the chain is not whole.', 'dim');
      UI.print('uploading chain to 15 newsrooms…', 'amber');
      AudioSys.alarm(.5);
      setTimeout(() => {
        AudioSys.success();
        AudioSys.alarm(0);
        UI.print('');
        UI.printHtml('<span class="head">████████████████████████████████</span>', '');
        UI.printHtml('<span class="head">   THE QUIET DISTRICT IS AWAKE</span>', '');
        UI.printHtml('<span class="head">████████████████████████████████</span>', '');
        UI.print('');
        Story.taskDone('publish');
        UI.print('ROOK held the killswitch. both hands. eleven seconds.', 'dim');
        UI.print('check your mail.', 'dim');
      }, 1100);
    },
  };

  function run(input) {
    const raw = input.trim();
    if (!raw) return;
    history.push(raw); histIdx = -1;
    promptMsg(raw);
    const [cmd, ...args] = raw.split(/\s+/);
    const fn = CMDS[cmd.toLowerCase()];
    if (fn) { AudioSys.enter(); markTermUsed(); try { fn(args); } catch (e) { UI.print('error: ' + e.message, 'red'); console.error(e); } }
    else { AudioSys.deny(); UI.print('unknown command: ' + cmd + '  (try help)', 'red'); }
    UI.setNode();
    UI.refreshChips();
  }

  function bindInput() {
    const input = $('cmd');
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const v = input.value.trim();
        /* v6.3 fix: the tutorial's first lesson says "press ENTER or tap NEXT".
           ENTER only ever submitted a command, so on an empty input it did
           nothing at all and the lesson could not be passed by the method it
           told the player to use. An empty ENTER now advances a lesson that
           has no task attached (the narrative ones). */
        if (!v && typeof Rook !== 'undefined' && Rook.active) {
          const st = Rook.current();
          if (st && !st.check) { Rook.advance(false); e.preventDefault(); return; }
        }
        input.value = '';
        run(v);
        e.preventDefault();
      }
      else if (e.key === 'ArrowUp') { if (!history.length) return; histIdx = histIdx < 0 ? history.length - 1 : Math.max(0, histIdx - 1); input.value = history[histIdx]; e.preventDefault(); }
      else if (e.key === 'ArrowDown') { if (histIdx < 0) return; histIdx = Math.min(history.length - 1, histIdx + 1); input.value = history[histIdx] || ''; e.preventDefault(); }
      else AudioSys.key();
    });
    $('send').onclick = () => { const v = input.value; input.value = ''; run(v); input.focus(); };
    $('term-scroll').addEventListener('click', () => { if (window.innerWidth > 700) input.focus(); });
  }

  return { run, bindInput, banner, wireNetEvents };
})();
