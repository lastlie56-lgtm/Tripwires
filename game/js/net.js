/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v2 — the network ============ */
/* Procedural hosts (Grey Hack), file trees + credential chains, bounce
   routing (Uplink), processes you can kill, trace + passive trace,
   hardware and tools. Emits events for the story/contract engine. */

const Net = (() => {
  const PORT_INFO = { 22: 'SSH', 21: 'FTP', 80: 'HTTP', 443: 'HTTPS', 25: 'SMTP', 8080: 'PROXY' };
  const hosts = hooks => null; // noop placeholder

  const S = {
    hosts: {},          // ip -> host
    order: [],          // generation order (map positions)
    discovered: [],     // ips
    current: null,
    bounces: [],
    cracked: {},        // ip -> {port:true}
    rooted: {},         // ip -> true
    loggedIn: {},       // ip -> true
    killed: {},         // ip -> {procName:true}
    trace: 0,
    passive: 0,
    credsKnown: {},     // ip -> {user, pass}
    tools: { snoop: 0, amp: 0, proxy: 0, scrubber: 0 },
    upg: { cracker: false, cpu: 1, modem: 1 },
    files: [],          // local downloads
    ampUntil: 0,
    burned: 0,
    counter: { pid: 1000 },
  };

  const listeners = [];
  function on(fn) { listeners.push(fn); }
  function emit(type, data) {
    listeners.forEach(f => { try { f(type, data || {}); } catch (e) { console.error(e); } });
  }

  /* ---------------- helpers ---------------- */
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function ipGen(used) {
    let ip;
    do {
      ip = [Math.floor(rnd(11, 223)), Math.floor(rnd(0, 255)), Math.floor(rnd(0, 255)), Math.floor(rnd(2, 254))].join('.');
    } while (used.includes(ip));
    return ip;
  }
  function dir(children) { return { type: 'dir', children }; }
  function file(size, content, extra) {
    return Object.assign({ type: 'file', size, content }, extra || {});
  }

  /* ---------------- procedural content pools ---------------- */
  const HOST_TEMPLATES = [
    { kind: 'ISP relay', names: ['NORTHGATE ISP', 'PACKET & WIRE', 'BLUEFIELD UPLINK', 'COPPERHEAD NET'], tier: 1,
      descs: ['regional isp relay', 'redundant fiber node', 'routing cabinet #44'],
      ports: [[22, 80], [22, 80, 8080]], trace: 1.0, credsChance: 0 },
    { kind: 'Small business', names: ['KESTREL LOGISTICS', 'APOTHECARY ROW', 'HALVERSON & SONS', 'NORTH PIER MARINA', 'GREENHOUSE CO-OP'], tier: 1,
      descs: ['small business server', 'storefront terminal', 'office fileshare'],
      ports: [[22, 21], [22, 80], [21, 8080]], trace: 1.2, credsChance: 0 },
    { kind: 'Clinic', names: ['ST. ORRA CLINIC', 'RIVERBEND CARE', 'MARROW & SONS MEDICAL'], tier: 2,
      descs: ['medical records host', 'patient intake archive', 'clinic back office'],
      ports: [[22, 443], [22, 21, 443]], trace: 1.6, credsChance: .5 },
    { kind: 'Corporate mail', names: ['MAILHUB-7', 'ENVELOPE ROW', 'SABLE POST', 'COURIER EXCHANGE'], tier: 2,
      descs: ['corporate mail relay', 'smtp gateway', 'encrypted envelope server'],
      ports: [[22, 25, 443], [22, 25]], trace: 1.8, credsChance: .6 },
    { kind: 'Datacenter', names: ['MERIDIAN DC-2', 'RAKKE ROW RACKS', 'NORTHLINE COMPUTE', 'ARCFIELD DATACENTER'], tier: 3,
      descs: ['virtualization cluster', 'corporate datacenter', 'compute hall c'],
      ports: [[22, 443, 8080], [22, 443, 21, 8080]], trace: 2.4, credsChance: .8, procs: true },
    { kind: 'Bank ledger', names: ['FIRST MERIDIAN LEDGER', 'QUAYSIDE CREDIT UNION', 'VAULTROW'], tier: 3,
      descs: ['ledger archive', 'settlement engine', 'credit union host'],
      ports: [[22, 443], [22, 443, 8080]], trace: 2.6, credsChance: .8, procs: true },
  ];

  const FILE_POOL = [
    { name: 'readme.txt', size: '2K', c: 'Welcome to the node.\n\nAdmin: keep the sync running. Do not answer emails from people who ask what we do.\n\n— ops' },
    { name: 'staff.txt', size: '1K', c: 'STAFF ROSTER (partial)\n\nm. halverson — ops manager\nk. ortega — night shift\nsvc_backup — service account (rotate keys every 90 days)\n\n(audit note: we have never rotated the keys)' },
    { name: 'invoice_081.dat', size: '3K', c: 'INVOICE #081\n\nlabor: 11 days\nmaterials: cable, brackets, one very expensive mistake\nmemo: "the district job — bill to shell co 4471"\n\npaid: pending' },
    { name: 'backup.log', size: '6K', c: 'BACKUP LOG\n\n02:00 snap ok /var\n02:10 snap ok /home\n02:11 WARN /district — path not found\n02:12 WARN /district — path not found\n02:30 retry queued\n04:00 retry dropped (target de-indexed)' },
    { name: 'motd.txt', size: '1K', c: 'be kind to the machines.\nthey remember more than we do.' },
    { name: 'keys_old.txt', size: '1K', c: 'OLD KEYS — DO NOT USE\n(we still use them)' },
    { name: 'route.cfg', size: '2K', c: '[uplink]\nprimary=sat\nfallback=copper\nnotes=if the lights go out, nobody is coming to fix it' },
    { name: 'memo.txt', size: '1K', c: 'MEMO — ALL STAFF\n\nDo not discuss district nine with clients.\nIf pressed, say the records were "consolidated".\nThat is a complete sentence and it is the only sentence.' },
  ];

  const CREDS_FILE = {
    name: 'access_notes.txt', size: '1K',
    c: 'service accounts (do not share)\n\n   user: svc_backup\n   pass: {pass}\n   host: {ip}\n\n— if you lose this file, do not call me.'.replace(/\{pass\}|\{ip\}/g, (m) => '            '),
  };

  const PROC_POOL = [
    { name: 'logd', desc: 'logging daemon — feeds the trace' },
    { name: 'watchdog', desc: 'process guard — restarts logd' },
    { name: 'ids', desc: 'intrusion detection — spikes on actions' },
    { name: 'sync', desc: 'archive sync — mostly harmless' },
  ];

  /* ---------------- host factory ---------------- */
  function makeHost(o) {
    const ip = o.ip || ipGen(Object.keys(S.hosts).concat(S.order));
    const host = {
      ip, name: o.name, kind: o.kind || 'server', desc: o.desc || '',
      tier: o.tier || 1,
      ports: (o.ports || [22, 80]).map(p => ({ port: p, service: PORT_INFO[p] || '?' })),
      rootPort: o.rootPort || (o.ports && o.ports[0]) || 22,
      traceBase: o.traceBase || 1.0,
      sens: !!o.sens,
      needsCreds: !!o.needsCreds,
      creds: o.creds || null,
      fs: o.fs || dir({}),
      procs: (o.procs || []).map(n => ({ pid: S.counter.pid++, name: n.name || n, desc: n.desc || '' })),
      campaign: !!o.campaign,
      links: [],
      pos: null,
      /* v4: every host has a named weakness class. Ops quote this instead of
         inventing flavour - the player learns to read it like a recon note. */
      weakness: o.weakness || pickWeakness(),
    };
    S.hosts[ip] = host;
    S.order.push(ip);
    if (!S.cracked[ip]) S.cracked[ip] = {};
    return host;
  }

  /* weakness classes: the actual security failures the fiction is built on */
  const WEAKNESSES = ['default_creds', 'unpatched', 'flat_network', 'missing_logs', 'shared_login', 'over_permissioned'];
  function pickWeakness() { return WEAKNESSES[Math.floor(Math.random() * WEAKNESSES.length)]; }

  /* ---------------- procedural generation ---------------- */
  /* v4 — the mesh hardens as the operator improves. Every level past 2
     adds a little trace pressure and raises the chance of credentialed /
     monitored hosts, so old strategies stop being free. */
  function worldScale() {
    const L = (typeof Progress !== 'undefined') ? Progress.S.level : 1;
    return {
      trace: 1 + Math.max(0, L - 2) * 0.045,   // +4.5% trace per level past 2
      creds: Math.min(0.55, Math.max(0, L - 2) * 0.030), // up to +55% cred chance
      sens: Math.min(0.45, Math.max(0, L - 4) * 0.025),  // monitored hosts appear
    };
  }

  function generateGrid(count = 14) {
    const usedNames = [];
    const WS = worldScale();
    for (let i = 0; i < count; i++) {
      const t = pick(HOST_TEMPLATES);
      let name = pick(t.names);
      if (usedNames.includes(name)) name += '-' + (Math.floor(Math.random() * 8) + 2);
      usedNames.push(name);
      const ports = pick(t.ports);
      const host = makeHost({
        name, kind: t.kind, desc: pick(t.descs), tier: t.tier,
        ports, rootPort: ports[0],
        traceBase: (t.trace + rnd(-.15, .25)) * WS.trace,
        needsCreds: Math.random() < Math.min(.92, (t.credsChance || 0) + WS.creds),
        sens: Math.random() < WS.sens + (t.sens ? .35 : 0),
        procs: t.procs ? [{ name: 'logd', desc: 'logging daemon' }, ...(Math.random() < .5 ? [{ name: 'watchdog', desc: 'process guard' }] : [])] : (Math.random() < .35 ? [{ name: 'logd', desc: 'logging daemon' }] : []),
        fs: buildFs(t),
      });
      host.links = [];
    }
    // mesh links for the map
    const ips = S.order.slice();
    ips.forEach((ip, i) => {
      const a = ips[(i + 1) % ips.length];
      if (a !== ip) S.hosts[ip].links.push(a);
      if (Math.random() < .5) {
        const b = ips[Math.floor(Math.random() * ips.length)];
        if (b !== ip && !S.hosts[ip].links.includes(b)) S.hosts[ip].links.push(b);
      }
    });
    // credential chain pass — needsCreds hosts get a creds file somewhere lower
    Object.values(S.hosts).forEach(h => {
      if (!h.needsCreds) return;
      const sources = Object.values(S.hosts).filter(s => s !== h && s.tier <= h.tier);
      if (!sources.length) { h.needsCreds = false; return; }
      const src = pick(sources);
      const pass = pick(['St0rm-B7', 'n1ghtSh1ft', 'Gr4yM4rket', 'qu13t-d1str1ct', 'h4lfL1ght']);
      h.creds = { user: 'svc_backup', pass };
      const cdir = src.fs.children['home'] || src.fs.children['var'] || null;
      const target = cdir && cdir.children ? cdir : src.fs;
      target.children['access_notes.txt'] = file('1K',
        'service accounts (do not share)\n\n   user: svc_backup\n   pass: ' + pass + '\n   host: ' + h.ip + '\n\n— if you lose this file, do not call me.',
        { cred: { ip: h.ip, user: 'svc_backup', pass } });
    });
  }

  function buildFs(t) {
    const home = dir({});
    const nFiles = 2 + Math.floor(Math.random() * 3);
    const pool = FILE_POOL.slice().sort(() => Math.random() - .5).slice(0, nFiles);
    pool.forEach(f => { home.children[f.name] = file(f.size, f.c); });
    const varLog = dir({
      'system.log': file('4K', 'system log\n' + Array.from({ length: 8 }, () => pick([
        'link up / carrier ok', 'auth ok — service account', 'cache warm', 'backup queued', 'unknown connection — dropped'
      ])).join('\n')),
    });
    const root = dir({ home, var: dir({ log: varLog }) });
    if (t.tier >= 2) root.children['etc'] = dir({ 'motd': file('1K', pick(FILE_POOL).c) });
    return root;
  }

  /* ---------------- campaign injection ---------------- */
  function addCampaignHost(spec) {
    if (S.hosts[spec.ip]) return S.hosts[spec.ip];
    const h = makeHost(Object.assign({ campaign: true, fs: spec.fs }, spec));
    h.fs = spec.fs || h.fs;
    // link into mesh
    const any = Object.keys(S.hosts).find(ip => ip !== h.ip);
    if (any) {
      h.links.push(any);
      S.hosts[any].links.push(h.ip);
    }
    return h;
  }
  function reveal(ip) {
    if (S.hosts[ip] && !S.discovered.includes(ip)) {
      S.discovered.push(ip);
      emit('reveal', { ip });
    }
  }

  /* ---------------- fs navigation ---------------- */
  function findFileAnywhere(root, name) {
    if (!root || root.type !== 'dir') return null;
    if (root.children[name] && root.children[name].type === 'file') return { dir: root, file: root.children[name] };
    for (const c of Object.values(root.children)) {
      if (c.type === 'dir') { const r = findFileAnywhere(c, name); if (r) return r; }
    }
    return null;
  }
  function resolveFile(h, path) {
    const parts = splitPath(path);
    const name = parts.pop();
    let n = getNode(h.fs, parts);
    let f = n && n.children && n.children[name];
    if (f && f.type === 'file') return { dir: n, file: f, name };
    // fallback 1: /home/<name>
    if (!parts.length) {
      const home = getNode(h.fs, ['home']);
      if (home && home.children[name] && home.children[name].type === 'file') return { dir: home, file: home.children[name], name };
    }
    // fallback 2: anywhere on the node
    const any = findFileAnywhere(h.fs, name);
    if (any) return { dir: any.dir, file: any.file, name };
    return null;
  }
  function splitPath(p) { return String(p || '').split('/').filter(Boolean); }
  function getNode(root, parts) {
    let cur = root;
    for (const p of parts) {
      if (!cur || cur.type !== 'dir' || !cur.children[p]) return null;
      cur = cur.children[p];
    }
    return cur;
  }
  function normalizePath(cwd, target) {
    if (!target) return cwd;
    if (target.startsWith('/')) return '/' + splitPath(target).join('/');
    const parts = splitPath(cwd).concat(splitPath(target));
    const out = [];
    for (const p of parts) {
      if (p === '.') continue;
      if (p === '..') { out.pop(); continue; }
      out.push(p);
    }
    return '/' + out.join('/');
  }

  /* ---------------- session ---------------- */
  function currentHost() { return S.current ? S.hosts[S.current] : null; }
  function isConnected() { return !!S.current; }
  function isRooted() { return !!(S.current && S.rooted[S.current]); }
  function isCracked(port) { return !!(S.current && S.cracked[S.current] && S.cracked[S.current][port]); }
  function isLoggedIn() { return !!(S.current && S.loggedIn[S.current]); }

  function maxBounces() { return 1 + S.upg.cpu * 2; }

  function connect(ip) {
    if (!S.hosts[ip]) return { ok: false, err: 'no such host on the mesh.' };
    if (S.current === ip) return { ok: false, err: 'already linked.' };
    if (S.current) disconnect(true);
    S.current = ip;
    S.trace = 0;
    if (!S.cracked[ip]) S.cracked[ip] = {};
    emit('connect', { ip });
    return { ok: true };
  }

  function disconnect(silent) {
    if (!S.current) return { ok: false };
    // heat follows you home
    if (S.trace > 25) {
      const add = Math.round(S.trace * .45);
      S.passive = Math.min(99, S.passive + add);
    }
    const was = S.current;
    S.current = null;
    S.trace = 0;
    if (!silent) emit('disconnect', { ip: was });
    return { ok: true };
  }

  function bounceAdd(ip) {
    if (!S.hosts[ip]) return { ok: false, err: 'unknown host.' };
    if (ip === S.current) return { ok: false, err: 'you are already there.' };
    if (S.bounces.includes(ip)) return { ok: false, err: 'already in the chain.' };
    if (S.bounces.length >= maxBounces()) return { ok: false, err: 'chain full — upgrade your cpu.' };
    S.bounces.push(ip);
    emit('bounce', { ip, chain: S.bounces.slice() });
    return { ok: true };
  }
  function bounceClear() { S.bounces = []; emit('bounceClear', {}); return { ok: true }; }

  /* ---------------- trace ---------------- */
  function traceMult() {
    let m = 1;
    m /= (1 + S.bounces.length * .45);
    m *= S.upg.modem === 1 ? 1 : S.upg.modem === 2 ? .75 : .55;
    const h = currentHost();
    if (h && isRooted() && h.procs.some(p => p.name === 'logd') && !(S.killed[S.current] && S.killed[S.current].logd)) m *= .6;
    if (performance.now() < S.ampUntil) m *= .5;
    return m;
  }
  function bump(v) {
    S.trace = Math.min(100, S.trace + v);
    return S.trace;
  }
  function tick(dt) {
    // active trace
    if (S.current) {
      const h = currentHost();
      S.trace = Math.min(100, S.trace + h.traceBase * traceMult() * dt * (h.sens && !S.bounces.length ? 2.4 : 1));
      if (S.trace >= 100) {
        const ip = S.current;
        S.passive = Math.min(99, S.passive + 22);
        S.current = null; S.trace = 0;
        emit('traceDrop', { ip });
      }
    }
    // passive heat
    if (S.passive > 0) {
      S.passive = Math.min(100, S.passive + dt * .045);
      if (S.passive >= 100) {
        S.burned++;
        const lost = Math.round((typeof Story !== 'undefined' ? Story.state.credits : 0) * .15);
        if (typeof Story !== 'undefined' && lost > 0) Story.state.credits -= lost;
        S.passive = 40;
        emit('burned', { lost });
      }
    }
  }

  /* ---------------- actions ---------------- */
  function probe() {
    const h = currentHost();
    if (!h) return null;
    bump(4);
    emit('probe', { ip: S.current });
    return h.ports.map(p => ({ port: p.port, service: p.service, sealed: !isCracked(p.port) }));
  }

  function crackPort(port) {
    if (!S.current) return { ok: false };
    if (!S.cracked[S.current]) S.cracked[S.current] = {};
    S.cracked[S.current][port] = true;
    bump(13);
    emit('crack', { ip: S.current, port });
    return { ok: true };
  }

  function tryRoot() {
    const h = currentHost();
    if (!h) return { ok: false, err: 'not connected.' };
    if (S.rooted[S.current]) return { ok: false, err: 'already root.' };
    if (!isCracked(h.rootPort)) return { ok: false, err: 'root port ' + h.rootPort + ' (' + PORT_INFO[h.rootPort] + ') is sealed.' };
    if (h.needsCreds && !isLoggedIn()) return { ok: false, err: 'this node wants an identity. login first.', login: true };
    S.rooted[S.current] = true;
    bump(15);
    emit('root', { ip: S.current });
    return { ok: true };
  }

  function login(user, pass) {
    const h = currentHost();
    if (!h) return { ok: false, err: 'not connected.' };
    if (!h.needsCreds) return { ok: false, err: 'no identity gate on this node.' };
    if (!isCracked(h.rootPort)) return { ok: false, err: 'seal it first — crack port ' + h.rootPort + '.' };
    const known = S.credsKnown[h.ip];
    if (!user && known) { user = known.user; pass = known.pass; }
    if (!user || !pass) return { ok: false, err: 'no key on file. find the creds (look in files, try creds).' };
    if (user !== (h.creds ? h.creds.user : 'svc_backup') || pass !== (h.creds ? h.creds.pass : null)) {
      bump(6);
      return { ok: false, err: 'seal rejected — wrong identity.' };
    }
    S.loggedIn[S.current] = true;
    bump(6);
    emit('login', { ip: S.current, user });
    return { ok: true };
  }

  function ls(path) {
    const h = currentHost();
    if (!h) return { ok: false, err: 'not connected.' };
    if (!isRooted()) return { ok: false, err: 'permission denied — root required.' };
    const parts = splitPath(path);
    const n = getNode(h.fs, parts);
    if (!n) return { ok: false, err: 'no such path.' };
    if (n.type !== 'dir') return { ok: false, err: 'that is a file. cat it.' };
    bump(1);
    return { ok: true, path: '/' + parts.join('/'), entries: Object.entries(n.children).map(([name, c]) => ({
      name: name + (c.type === 'dir' ? '/' : ''), isDir: c.type === 'dir', size: c.size || '' })) };
  }

  function cat(path) {
    const h = currentHost();
    if (!h) return { ok: false, err: 'not connected.' };
    if (!isRooted()) return { ok: false, err: 'permission denied — root required.' };
    const hit = resolveFile(h, path);
    if (!hit) return { ok: false, err: 'no such file.' };
    const name = hit.name, f = hit.file;
    bump(2);
    if (f.cred) collectCred(f.cred);
    const sniff = sniffCreds(f.content);
    if (sniff && !S.credsKnown[sniff.ip]) {
      collectCred(sniff);
    }
    emit('cat', { ip: S.current, file: name, content: f.content });
    return { ok: true, name, content: f.content };
  }

  function collectCred(c) {
    if (!c || !c.ip || !c.pass) return;
    if (!S.credsKnown[c.ip]) {
      S.credsKnown[c.ip] = { user: c.user || 'svc_backup', pass: c.pass };
      emit('creds', { ip: c.ip });
    }
  }
  // parse a file's text for "user: X / pass: Y / host: Z" style credentials
  function sniffCreds(content) {
    if (!content || !/pass\s*[:=]/i.test(content)) return null;
    const user = (content.match(/user\s*[:=]\s*([^\s\n]+)/i) || [])[1];
    const pass = (content.match(/pass(?:word)?\s*[:=]\s*([^\s\n]+)/i) || [])[1];
    const host = (content.match(/host\s*[:=]\s*([0-9.]+)/i) || content.match(/(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})/) || [])[1];
    if (!pass || !host) return null;
    return { ip: host, user: user || 'svc_backup', pass };
  }

  function download(path) {
    const h = currentHost();
    if (!h) return { ok: false, err: 'not connected.' };
    if (!isRooted()) return { ok: false, err: 'permission denied — root required.' };
    const hit = resolveFile(h, path);
    if (!hit) return { ok: false, err: 'no such file.' };
    const name = hit.name, f = hit.file;
    bump(8);
    if (f.cred) collectCred(f.cred);
    const sniff2 = sniffCreds(f.content);
    if (sniff2) collectCred(sniff2);
    S.files.unshift({ id: 'f' + Date.now(), name, from: h.name, ip: S.current, content: f.content, at: Date.now() });
    emit('download', { ip: S.current, file: name });
    return { ok: true, name };
  }

  function rm(path) {
    const h = currentHost();
    if (!h) return { ok: false, err: 'not connected.' };
    if (!isRooted()) return { ok: false, err: 'permission denied — root required.' };
    const hit = resolveFile(h, path);
    if (!hit) return { ok: false, err: 'no such file.' };
    const name = hit.name;
    delete hit.dir.children[name];
    bump(5);
    emit('rm', { ip: S.current, file: name });
    return { ok: true, name };
  }

  function wipe() {
    const h = currentHost();
    if (!h) return { ok: false, err: 'not connected.' };
    if (!isRooted()) return { ok: false, err: 'root required to touch logs.' };
    const cut = Math.min(S.trace, 50 + Math.random() * 20);
    S.trace = Math.max(0, S.trace - cut);
    bump(2);
    emit('wipe', { ip: S.current, cut: Math.round(cut) });
    return { ok: true, cut: Math.round(cut), trace: Math.round(S.trace) };
  }

  function ps() {
    const h = currentHost();
    if (!h) return { ok: false, err: 'not connected.' };
    if (!isRooted()) return { ok: false, err: 'root required to list processes.' };
    bump(1);
    const killed = S.killed[S.current] || {};
    return { ok: true, procs: h.procs.map(p => ({ pid: p.pid, name: p.name, desc: p.desc, alive: !killed[p.name] })) };
  }

  function kill(nameOrPid) {
    const h = currentHost();
    if (!h) return { ok: false, err: 'not connected.' };
    if (!isRooted()) return { ok: false, err: 'root required to kill processes.' };
    const p = h.procs.find(p => p.name === String(nameOrPid) || String(p.pid) === String(nameOrPid));
    if (!p) return { ok: false, err: 'no such process.' };
    if (!S.killed[S.current]) S.killed[S.current] = {};
    if (S.killed[S.current][p.name]) return { ok: false, err: 'already dead.' };
    S.killed[S.current][p.name] = true;
    S.killed[S.current]['_' + p.name + '_at'] = performance.now();
    bump(8);
    emit('kill', { ip: S.current, proc: p.name });
    return { ok: true, proc: p.name, desc: p.desc };
  }

  /* watchdog respawn — called from main loop */
  function processTick(now) {
    if (!S.current) return;
    const h = currentHost();
    if (!h) return;
    const k = S.killed[S.current];
    if (!k) return;
    const hasWatchdog = h.procs.some(p => p.name === 'watchdog') && !k.watchdog;
    if (hasWatchdog && k.logd) {
      const at = k._logd_at || now;
      if (now - at > 16000) {
        k.logd = false;
        emit('respawn', { ip: S.current, proc: 'logd' });
      }
    }
  }

  /* ---------------- tools & hardware ---------------- */
  function useTool(id) {
    if (!(S.tools[id] > 0)) return { ok: false, err: 'you have none.' };
    const h = currentHost();
    if (id === 'snoop') {
      if (!h) return { ok: false, err: 'connect to a node first.' };
      S.tools.snoop--;
      const ports = h.ports.map(p => ({ port: p.port, service: p.service, sealed: !isCracked(p.port) }));
      emit('useTool', { id });
      return { ok: true, ports };
    }
    if (id === 'amp') {
      S.tools.amp--;
      S.ampUntil = performance.now() + 20000;
      emit('useTool', { id });
      return { ok: true, until: 20 };
    }
    if (id === 'proxy') {
      S.tools.proxy--;
      S.trace = 0;
      emit('useTool', { id });
      return { ok: true };
    }
    if (id === 'scrubber') {
      S.tools.scrubber--;
      S.passive = 0;
      emit('useTool', { id });
      return { ok: true };
    }
    return { ok: false, err: 'unknown tool.' };
  }

  function buyTool(id, price) {
    if (!Object.prototype.hasOwnProperty.call(S.tools, id)) return { ok: false, err: 'unknown tool.' };
    if (!Story.spend(price)) return { ok: false, err: 'not enough credits.' };
    S.tools[id]++;
    return { ok: true };
  }
  function buyUpgrade(id) {
    if (id === 'cracker') {
      if (S.upg.cracker) return { ok: false, err: 'already installed.' };
      if (!Story.spend(320)) return { ok: false, err: 'not enough credits.' };
      S.upg.cracker = true;
      return { ok: true };
    }
    if (id === 'cpu' || id === 'modem') {
      const lvl = S.upg[id];
      if (lvl >= 3) return { ok: false, err: 'maxed out.' };
      const price = id === 'cpu' ? (lvl === 1 ? 220 : 780) : (lvl === 1 ? 260 : 900);
      if (!Story.spend(price)) return { ok: false, err: 'not enough credits.' };
      S.upg[id]++;
      return { ok: true };
    }
    return { ok: false, err: 'unknown upgrade.' };
  }

  /* ---------------- serialization ---------------- */
  function serialize() {
    return JSON.stringify({
      v: 3,
      hosts: S.hosts, order: S.order, discovered: S.discovered, current: S.current,
      bounces: S.bounces, cracked: S.cracked, rooted: S.rooted, loggedIn: S.loggedIn,
      killed: S.killed, trace: S.trace, passive: S.passive, credsKnown: S.credsKnown,
      tools: S.tools, upg: S.upg, files: S.files.slice(0, 40), burned: S.burned,
      counter: S.counter,
    });
  }
  function restore(json) {
    try {
      const d = JSON.parse(json);
      if (!d || d.v !== 3) return false;
      Object.assign(S, {
        hosts: d.hosts || {}, order: d.order || [], discovered: d.discovered || [],
        current: null, bounces: d.bounces || [], cracked: d.cracked || {},
        rooted: d.rooted || {}, loggedIn: d.loggedIn || {}, killed: d.killed || {},
        trace: 0, passive: d.passive || 0, credsKnown: d.credsKnown || {},
        tools: d.tools || { snoop: 0, amp: 0, proxy: 0, scrubber: 0 },
        upg: d.upg || { cracker: false, cpu: 1, modem: 1 },
        files: d.files || [], burned: d.burned || 0, counter: d.counter || { pid: 5000 },
        ampUntil: 0,
      });
      return true;
    } catch (e) { return false; }
  }

  /* ---------------- init ---------------- */
  function newNetwork() {
    Object.assign(S, {
      hosts: {}, order: [], discovered: [], current: null, bounces: [],
      cracked: {}, rooted: {}, loggedIn: {}, killed: {},
      trace: 0, passive: 0, credsKnown: {},
      tools: { snoop: 0, amp: 0, proxy: 0, scrubber: 0 },
      upg: { cracker: false, cpu: 1, modem: 1 },
      files: [], ampUntil: 0, burned: 0, counter: { pid: 1000 },
    });
    // NOTE: listeners persist across networks — the terminal and UI hooks are
    // registered once at boot and must survive campaign/faction rebuilds.
    generateGrid(14);
  }

  function scan() {
    // campaign nodes surface before procedural noise
    const undiscovered = Object.keys(S.hosts).filter(ip => !S.discovered.includes(ip))
      .sort((a, b) => (S.hosts[b].campaign ? 1 : 0) - (S.hosts[a].campaign ? 1 : 0));
    const n = S.discovered.length === 0 ? 3 : 2;
    const found = undiscovered.slice(0, n);
    found.forEach(ip => { if (!S.discovered.includes(ip)) S.discovered.push(ip); });
    emit('scan', { found });
    return { found: found.map(ip => ({ ip, name: S.hosts[ip].name, tier: S.hosts[ip].tier })) };
  }

  return {
    S, PORT_INFO, on,
    newNetwork, generateGrid, addCampaignHost, reveal, scan, WEAKNESSES, pickWeakness,
    currentHost, isConnected, isRooted, isCracked, isLoggedIn,
    connect, disconnect, bounceAdd, bounceClear, maxBounces,
    probe, crackPort, tryRoot, login, ls, cat, download, rm, wipe, ps, kill,
    processTick, tick, traceMult, bump,
    useTool, buyTool, buyUpgrade,
    normalizePath,
    serialize, restore,
    allIps: () => Object.keys(S.hosts),
    hostByIp: ip => S.hosts[ip],
  };
})();
