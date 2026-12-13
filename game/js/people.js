/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v6 — PEOPLE: faces, traces, clients ============ */
/* The district is made of people and every one of them leaves a shape.
   This module owns that shape.

   A PERSON has:
     face      - procedural, deterministic, drawn from a seed (no image files)
     voice     - profile index into Voice.PROFILES so an interview is a call
     footprint - ordered digital breadcrumbs (social, transit, purchases,
                 gym, camera hits, court records) each with a timestamp
     location  - the place in the district where they currently are,
                 computable only after enough footprint is gathered
     heat      - whether they are being watched, and by whom

   A CONTRACT tells you a name. The work is:
     search  ->  tie a name to a profile        (SEARCH minigame)
     face    ->  match a face from a database    (FACE MATCH minigame)
     trace   ->  pull the footprint apart        (DATA LINK minigame)
     locate  ->  dedupe timestamps to one place  (the quiet one)
     hand in ->  the client pays; the person's life changes offscreen

   The CAPTURE layer is the same objects played from the other side: a bureau
   warrant names a person, and you build a case file out of the same evidence.
   Both sides run on People.find(). Only who pays changes.

   Faces are drawn on canvas from a seed. Two people cannot share a face, and
   the same person always looks the same, in the list and in the warrant. */

const People = (() => {
  const KEY = 'gl_people_v6';

  /* ------------------------------------------------------------------
     SEEDED NOISE
     Everything about a person derives from their name + a district salt,
     so the same name is the same person forever, on any device.
     ------------------------------------------------------------------ */
  function hash32(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }
  function shuffle(arr, r) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => {
      s ^= s << 13; s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5; s >>>= 0;
      return (s >>> 0) / 4294967296;
    };
  }

  /* ------------------------------------------------------------------
     FACE GEOMETRY
     A face is ~16 numbers: skull width, jaw, eye spacing, nose length,
     brow, hairline, and a palette. Small parameter space, huge variety,
     and no image bytes in the build.
     ------------------------------------------------------------------ */
  const SKIN = [
    ['#f0d3b8', '#d9b394'], ['#e8c3a0', '#c99b74'], ['#d9a878', '#b8845a'],
    ['#c08a5c', '#9c6a42'], ['#a06b46', '#7d5033'], ['#7a4f34', '#5d3a26'],
    ['#5c3a28', '#432a1c'], ['#f5dbbe', '#e0bf9c'],
  ];
  const HAIR = ['#1b1410', '#2a1d14', '#3d2a1a', '#5a3c22', '#7a5327', '#9b7a44',
                '#b8a073', '#d9cdb0', '#8a8a92', '#c9c9d2', '#4a2b2b', '#2b2b33'];

  function faceOf(name) {
    const seed = hash32('face:' + name.toLowerCase());
    const r = rng(seed);
    const skin = SKIN[Math.floor(r() * SKIN.length)];
    const hair = HAIR[Math.floor(r() * HAIR.length)];
    return {
      seed,
      skin, hair,
      width: 0.82 + r() * 0.36,       // skull width
      jaw: 0.55 + r() * 0.45,         // jaw squareness
      eyeGap: 0.36 + r() * 0.2,       // eye separation
      eyeY: 0.42 + r() * 0.08,
      eyeSize: 0.75 + r() * 0.5,
      nose: 0.5 + r() * 0.5,
      brow: 0.3 + r() * 0.7,
      mouth: 0.35 + r() * 0.4,
      chin: 0.4 + r() * 0.5,
      hairline: 0.18 + r() * 0.4,
      bald: r() < 0.14,
      beard: r() < 0.28,
      glasses: r() < 0.3,
      age: Math.floor(19 + r() * 48),
      scar: r() < 0.1,
      tattoo: r() < 0.16,
    };
  }

  /* draw a face into a canvas, sized to the element */
  function drawFace(cv, name, opts = {}) {
    if (!cv) return;
    const f = faceOf(name);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth || 64, h = cv.clientHeight || 64;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2, cy = h / 2;
    const R = Math.min(w, h) * 0.42;          // skull radius
    const fw = R * f.width;

    // neck + shoulders
    ctx.fillStyle = f.skin[1];
    ctx.fillRect(cx - fw * 0.42, cy + R * 0.72, fw * 0.84, h * 0.5);
    ctx.beginPath();
    ctx.ellipse(cx, cy + R * 1.55, fw * 1.5, R * 0.9, 0, 0, 7);
    ctx.fillStyle = opts.faction === 'catcher' ? '#22323a' : '#1b2620';
    ctx.fill();

    // skull
    ctx.beginPath();
    ctx.ellipse(cx, cy, fw, R * 1.12, 0, 0, 7);
    ctx.fillStyle = f.skin[0];
    ctx.fill();

    // jaw: a wedge that squares or rounds the bottom
    const jw = fw * (0.5 + f.jaw * 0.42), jy = cy + R * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx - fw * 0.94, cy + R * 0.05);
    ctx.lineTo(cx - jw, jy + R * 0.42 * f.chin);
    ctx.quadraticCurveTo(cx, jy + R * 0.78 * f.chin, cx + jw, jy + R * 0.42 * f.chin);
    ctx.lineTo(cx + fw * 0.94, cy + R * 0.05);
    ctx.closePath();
    ctx.fillStyle = f.skin[0];
    ctx.fill();

    // cheek shading - cheap volume
    const g = ctx.createRadialGradient(cx - fw * 0.5, cy - R * 0.3, R * 0.1, cx, cy, R * 1.5);
    g.addColorStop(0, 'rgba(255,255,255,.10)');
    g.addColorStop(0.55, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,.28)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(cx, cy + R * 0.08, fw * 1.02, R * 1.16, 0, 0, 7); ctx.fill();

    // hair: cap + optional long sides
    if (!f.bald) {
      ctx.fillStyle = f.hair;
      ctx.beginPath();
      ctx.ellipse(cx, cy - R * (0.42 + f.hairline * 0.3), fw * 1.03, R * (0.82 - f.hairline * 0.2), 0, Math.PI, 0);
      ctx.fill();
      if (f.hairline > 0.55) {   // long hair
        ctx.beginPath();
        ctx.ellipse(cx - fw * 0.92, cy + R * 0.35, fw * 0.26, R * 0.95, 0, 0, 7);
        ctx.ellipse(cx + fw * 0.92, cy + R * 0.35, fw * 0.26, R * 0.95, 0, 0, 7);
        ctx.fill();
      }
    }

    // brows
    const ey = cy - R * 0.12 + (f.eyeY - 0.42) * R;
    const ex = fw * f.eyeGap;
    ctx.strokeStyle = f.hair;
    ctx.lineWidth = Math.max(1, R * 0.09 * f.brow);
    ctx.lineCap = 'round';
    [-1, 1].forEach(s => {
      ctx.beginPath();
      ctx.moveTo(cx + s * ex - s * fw * 0.22, ey - R * 0.14);
      ctx.lineTo(cx + s * ex + s * fw * 0.18, ey - R * (0.14 + f.brow * 0.08));
      ctx.stroke();
    });

    // eyes: sclera, iris, pupil. The iris colour is derived, not stored.
    const irisHue = (f.seed % 360);
    [-1, 1].forEach(s => {
      const e = f.eyeSize * R * 0.19;
      ctx.beginPath();
      ctx.ellipse(cx + s * ex, ey + R * 0.06, e * 1.35, e, 0, 0, 7);
      ctx.fillStyle = '#f4efe8'; ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + s * ex, ey + R * 0.06, e * 0.72, 0, 7);
      ctx.fillStyle = `hsl(${irisHue},42%,38%)`; ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + s * ex, ey + R * 0.06, e * 0.34, 0, 7);
      ctx.fillStyle = '#0a0a0c'; ctx.fill();
      // lid
      ctx.strokeStyle = 'rgba(0,0,0,.45)';
      ctx.lineWidth = Math.max(0.6, R * 0.035);
      ctx.beginPath();
      ctx.ellipse(cx + s * ex, ey + R * 0.06, e * 1.35, e, 0, Math.PI, 0);
      ctx.stroke();
    });

    // nose
    const nlen = R * (0.26 + f.nose * 0.22);
    ctx.strokeStyle = 'rgba(0,0,0,.32)';
    ctx.lineWidth = Math.max(0.7, R * 0.05);
    ctx.beginPath();
    ctx.moveTo(cx - R * 0.04, ey + R * 0.16);
    ctx.quadraticCurveTo(cx - R * 0.1, ey + nlen, cx + R * 0.02, ey + nlen);
    ctx.quadraticCurveTo(cx + R * 0.13, ey + nlen + R * 0.03, cx + R * 0.16, ey + nlen - R * 0.08);
    ctx.stroke();

    // mouth
    const my = ey + nlen + R * 0.26;
    ctx.strokeStyle = 'rgba(60,20,20,.55)';
    ctx.lineWidth = Math.max(0.8, R * 0.06);
    ctx.beginPath();
    ctx.moveTo(cx - fw * (0.2 + f.mouth * 0.14), my);
    ctx.quadraticCurveTo(cx, my + R * 0.1 * f.mouth, cx + fw * (0.2 + f.mouth * 0.14), my);
    ctx.stroke();

    // beard
    if (f.beard) {
      ctx.fillStyle = f.hair;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.ellipse(cx, jy + R * 0.12, jw * 1.02, R * 0.5 * f.chin, 0, 0, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // glasses
    if (f.glasses) {
      ctx.strokeStyle = 'rgba(20,24,28,.85)';
      ctx.lineWidth = Math.max(1, R * 0.05);
      [-1, 1].forEach(s => {
        ctx.beginPath();
        ctx.ellipse(cx + s * ex, ey + R * 0.06, R * 0.3, R * 0.24, 0, 0, 7);
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.moveTo(cx - ex + R * 0.3, ey + R * 0.04);
      ctx.lineTo(cx + ex - R * 0.3, ey + R * 0.04);
      ctx.stroke();
    }

    // scar / tattoo: identity marks show up in a database photo
    if (f.scar) {
      ctx.strokeStyle = 'rgba(150,70,70,.6)';
      ctx.lineWidth = Math.max(0.8, R * 0.04);
      ctx.beginPath();
      ctx.moveTo(cx + fw * 0.5, ey - R * 0.1);
      ctx.lineTo(cx + fw * 0.62, ey + R * 0.42);
      ctx.stroke();
    }

    // scan lines: it is a database, not a photo
    if (opts.scan !== false) {
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = opts.faction === 'catcher' ? '#ffc35e' : '#63ffa2';
      for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
      ctx.globalAlpha = 1;
    }

    // frame corners
    ctx.strokeStyle = opts.faction === 'catcher' ? 'rgba(255,195,94,.5)' : 'rgba(99,255,162,.45)';
    ctx.lineWidth = 1;
    const c = Math.min(w, h) * 0.12;
    [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]].forEach(([x, y, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(x + dx * c, y); ctx.lineTo(x, y); ctx.lineTo(x, y + dy * c);
      ctx.stroke();
    });
  }

  /* ------------------------------------------------------------------
     THE ROSTER
     Names come from a small generator so the district feels populated
     without shipping a data file. Each entry is stable per district seed.
     ------------------------------------------------------------------ */
  const FIRST = ['Adel', 'Rosa', 'Milo', 'Ines', 'Tomas', 'Vera', 'Kian', 'Noor',
    'Jun', 'Elif', 'Pavel', 'Mira', 'Osei', 'Lena', 'Raf', 'Yumi', 'Dante',
    'Sana', 'Kofi', 'Ida', 'Bram', 'Tess', 'Arun', 'Neve', 'Cyrus', 'Alma'];
  const LAST = ['Voss', 'Ortiz', 'Mere', 'Kim', 'Anders', 'Orta', 'Vance', 'Kade',
    'Sato', 'Ibarra', 'Halloran', 'Nkemdi', 'Ferreira', 'Oshiro', 'Bakker',
    'Duarte', 'Ellison', 'Marchetti', 'Quintero', 'Abara', 'Solberg'];

  const ROLES = [
    { id: 'journalist', label: 'journalist', weight: 2, desc: 'a byline the district reads' },
    { id: 'clerk', label: 'records clerk', weight: 3, desc: 'a desk full of other people\u2019s paperwork' },
    { id: 'courier', label: 'courier', weight: 2, desc: 'moves things and never reads labels' },
    { id: 'engineer', label: 'grid engineer', weight: 1, desc: 'knows where the breakers are' },
    { id: 'landlord', label: 'landlord', weight: 2, desc: 'collects the district\u2019s rent' },
    { id: 'nurse', label: 'night nurse', weight: 1, desc: 'sees who comes in bleeding' },
    { id: 'dealer', label: 'dealer', weight: 1, desc: 'sells quiet to people who need it' },
    { id: 'officer', label: 'bureau officer', weight: 1, desc: 'the district, wearing a badge' },
    { id: 'fixer', label: 'fixer', weight: 1, desc: 'someone who solves problems quietly' },
    { id: 'student', label: 'student', weight: 2, desc: 'a borrowed ID and a long night' },
  ];

  const PLACES = ['home', 'mall', 'tech', 'clinic', 'bank', 'street', 'underpass', 'market'];
  const PLACE_LABEL = {
    home: 'a residential block', mall: 'Meridian Mall', tech: 'Kestrel Tech',
    clinic: 'Marrow Clinic', bank: 'the credit union', street: 'Sable Street',
    underpass: 'the underpass', market: 'the night market',
  };

  /* footprint source kinds. Each has a time-of-day it tends to appear at. */
  const SOURCES = [
    { id: 'social', label: 'SOCIAL', icon: '◍', hours: [9, 23], value: 12,
      note: 'public post, geotagged' },
    { id: 'transit', label: 'TRANSIT', icon: '⇄', hours: [5, 24], value: 16,
      note: 'rail tap-in record' },
    { id: 'purchase', label: 'PURCHASE', icon: '¤', hours: [7, 22], value: 14,
      note: 'card transaction, merchant copy' },
    { id: 'camera', label: 'CAMERA', icon: '◉', hours: [0, 24], value: 22,
      note: 'district camera hit, plate or face' },
    { id: 'health', label: 'CLINIC', icon: '✚', hours: [0, 24], value: 18,
      note: 'intake record, quiet flag' },
    { id: 'court', label: 'COURT', icon: '⚖', hours: [8, 17], value: 15,
      note: 'public filing, small claims' },
    { id: 'utility', label: 'UTILITY', icon: '⚡', hours: [6, 20], value: 10,
      note: 'meter read or a shutoff notice' },
    { id: 'work', label: 'PAYROLL', icon: '▦', hours: [8, 18], value: 13,
      note: 'employer of record' },
  ];

  /* ------------------------------------------------------------------
     STATE
     ------------------------------------------------------------------ */
  const S = {
    roster: [],          // Person[]
    directory: {},       // id -> Person
    found: {},           // id -> true once the player has surfaced them
    watched: {},         // id -> heat 0..100 (bureau attention)
    cases: [],           // player-facing contracts (find / capture / erase)
    caseDone: [],        // history
    districtSalt: 0,
    generated: false,
  };

  function personSeed() {
    return rng(hash32('roster:' + S.districtSalt));
  }

  function makePerson(name, roleId) {
    const seed = hash32('person:' + name + ':' + S.districtSalt);
    const r = rng(seed);
    const role = ROLES.find(x => x.id === roleId) || ROLES[0];
    const hairColor = HAIR[Math.floor(r() * HAIR.length)];
    /* A comparator returning a noise value is engine-dependent: V8 and JSC
       can produce different orders from the same rng stream, which would make
       a person's home change between devices. Fisher-Yates on a copy is
       defined by the rng alone, so the same name is the same person forever. */
    const places = shuffle(PLACES, r);
    const home = places[0];
    const work = places[1];
    const hang = places[2] || places[0];
    return {
      id: 'p_' + seed.toString(36),
      name,
      role: role.id,
      roleLabel: role.label,
      roleDesc: role.desc,
      age: Math.floor(19 + r() * 46),
      home, work, hang,
      // the place they are right now is derived from the hour, not stored,
      // so a person genuinely moves through the day
      anchors: [home, work, hang],
      voice: ['rook', 'mara', 'ferryman', 'quill', 'dispatch', 'default'][Math.floor(r() * 6)],
      hairColor,
      dossier: buildDossier(name, role, r),
      status: r() < 0.12 ? 'flagged' : (r() < 0.3 ? 'watched' : 'clean'),
      record: Math.floor(r() * 3),
      seed,
    };
  }

  function buildDossier(name, role, r) {
    const bits = [
      `${name}, ${Math.floor(19 + r() * 46)}.`,
      `${role.label} in the quiet district.`,
      'No family on record. One emergency contact, listed as a landlord.',
      'Credit clean until spring, then nothing at all.',
      'Keeps a storage unit in the underpass level B.',
      'Files taxes in April like a person who expects a future.',
      'Two addresses in the district. Uses the older one for mail.',
      'Has been photographed by district cameras 41 times this year.',
      'Asked a clerk, once, what the quiet flag meant.',
      'Runs four blocks every morning before the rail starts.',
    ];
    const n = 3 + Math.floor(r() * 3);
    const out = [];
    while (out.length < n) {
      const b = bits[Math.floor(r() * bits.length)];
      if (!out.includes(b)) out.push(b);
    }
    return out;
  }

  /* ------------------------------------------------------------------
     GENERATION
     Build a roster of people the district can offer as cases.
     ------------------------------------------------------------------ */
  function generate(count = 14) {
    S.roster = [];
    S.directory = {};
    const r = personSeed();
    const used = new Set();
    const roll = () => {
      const f = FIRST[Math.floor(r() * FIRST.length)];
      const l = LAST[Math.floor(r() * LAST.length)];
      return f + ' ' + l;
    };
    // role distribution follows weights so the district reads naturally
    const bag = [];
    ROLES.forEach(ro => { for (let i = 0; i < ro.weight; i++) bag.push(ro.id); });
    let guard = 0;
    while (S.roster.length < count && guard++ < 400) {
      const name = roll();
      if (used.has(name)) continue;
      used.add(name);
      const role = bag[Math.floor(r() * bag.length)];
      const p = makePerson(name, role);
      S.roster.push(p);
      S.directory[p.id] = p;
    }
    S.generated = true;
    return S.roster;
  }

  /* where somebody actually is, given a district hour */
  function locationOf(p, hour) {
    if (!p || !p.anchors) return { place: 'home', label: PLACE_LABEL.home, confident: 0 };
    const h = ((hour % 24) + 24) % 24;
    let place;
    if (h >= 7 && h < 16) place = p.anchors[1];        // work
    else if (h >= 16 && h < 21) place = p.anchors[2];  // hang
    else place = p.anchors[0];                         // home
    // a person is not a train timetable: sometimes they are elsewhere
    const wig = rng(hash32(p.id + ':' + Math.floor(h)))();
    if (wig < 0.22) place = p.anchors[Math.floor(wig * 30) % 3];
    return { place, label: PLACE_LABEL[place] || place, confident: 0 };
  }

  /* ------------------------------------------------------------------
     FOOTPRINT
     Deterministic per person + district day. Each crumb has a real time
     and a real place; the "locate" step is deduping them.
     ------------------------------------------------------------------ */
  function footprintOf(p, dayOffset = 0) {
    if (!p) return [];
    const r = rng(hash32('fp:' + p.id + ':' + dayOffset));
    const out = [];
    const n = 7 + Math.floor(r() * 6);
    for (let i = 0; i < n; i++) {
      const src = SOURCES[Math.floor(r() * SOURCES.length)];
      const hour = src.hours[0] + Math.floor(r() * Math.max(1, src.hours[1] - src.hours[0]));
      // the place a crumb points to is one of their anchors most of the time
      const pick = r();
      const place = pick < 0.62 ? p.anchors[Math.floor(r() * 3)]
        : PLACES[Math.floor(r() * PLACES.length)];
      out.push({
        src: src.id, label: src.label, icon: src.icon, note: src.note,
        hour, place, day: dayOffset,
        // some records are stale: a clerk's typo, a cached copy
        stale: r() < 0.16,
        trust: src.value + Math.floor(r() * 10),
      });
    }
    out.sort((a, b) => a.hour - b.hour);
    return out;
  }

  /* ------------------------------------------------------------------
     CASES
     Three shapes, same objects:
       find    - client wants a location. pays well, quiet.
       capture - a bureau warrant. pays less, raises standing.
       erase   - remove a person's record from the district. hardest.
     ------------------------------------------------------------------ */
  const CASES_BY_KIND = {
    find: {
      title: 'LOCATE',
      verb: 'find and report the current location of',
      pay: [280, 520],
      blurb: 'A client wants to know where somebody is tonight. No violence, no paper trail. Just an address and a time.',
    },
    capture: {
      title: 'WARRANT',
      verb: 'serve a district warrant on',
      pay: [200, 380],
      blurb: 'The bureau needs a body at an address. Bring the evidence chain and the district does the rest.',
    },
    erase: {
      title: 'ERASE',
      verb: 'remove every district record of',
      pay: [420, 700],
      blurb: 'Somebody wants to stop existing in the district\u2019s records. Every breadcrumb, every camera hit, every quiet flag.',
    },
  };

  function makeCase(kind, person, r) {
    const spec = CASES_BY_KIND[kind];
    const rr = r || Math.random;
    const pay = spec.pay[0] + Math.floor(rr() * (spec.pay[1] - spec.pay[0]));
    const client = CLIENTS[Math.floor(rr() * CLIENTS.length)];
    return {
      id: 'case_' + Math.floor(rr() * 1e9).toString(36),
      kind,
      personId: person.id,
      name: person.name,
      title: spec.title,
      client: client.id,
      clientName: client.name,
      pay,
      blurb: spec.blurb,
      steps: kind === 'erase'
        ? ['search', 'face', 'trace', 'erase']
        : ['search', 'face', 'trace', 'locate'],
      done: { search: false, face: false, trace: false, locate: false, erase: false },
      evidence: 0,
      expires: 0,
      taken: false,
      complete: false,
      startedAt: 0,
    };
  }

  const CLIENTS = [
    { id: 'unnameable', name: 'UNNAMED CLIENT', line: 'you will not need my name' },
    { id: 'mara', name: 'MARA OKONKWO', line: 'quietwire' },
    { id: 'shell', name: 'SHELL HOLDINGS', line: 'procurement' },
    { id: 'bureau', name: 'DISTRICT BUREAU', line: 'records division' },
    { id: 'orphan', name: 'THE ORPHAN OFFICE', line: 'no fixed address' },
    { id: 'vasquez', name: 'Q. VASQUEZ', line: 'posthumous' },
  ];

  function newCases(n = 4) {
    if (!S.generated) generate();
    const live = S.cases.filter(c => !c.complete).length;
    const want = Math.max(0, n - live);
    for (let i = 0; i < want; i++) {
      const kind = i === 0 ? 'find' : ['find', 'find', 'capture', 'erase'][Math.floor(Math.random() * 4)];
      const pool = S.roster.filter(p => !S.cases.some(c => c.personId === p.id && !c.complete));
      if (!pool.length) break;
      const p = pool[Math.floor(Math.random() * pool.length)];
      S.cases.push(makeCase(kind, p));
    }
    return S.cases;
  }

  /* ==================================================================
     v6 · THE COP SIDE
     The bureau works the same directory with the same faces. The difference
     is what the work is for: instead of locating somebody, you protect them.
     A CATALOGUE case gives you a target who is being hunted; your job is to
     reach the address first. Same four steps, inverted intent.
     ================================================================== */
  function newWarrants(n = 3) {
    if (!S.generated) generate();
    if (!S.warrants) S.warrants = [];
    const live = S.warrants.filter(w => !w.complete).length;
    const want = Math.max(0, n - live);
    for (let i = 0; i < want; i++) {
      const taken = S.warrants.map(w => w.personId)
        .concat(S.cases.filter(c => !c.complete).map(c => c.personId));
      const pool = S.roster.filter(p => !taken.includes(p.id));
      if (!pool.length) break;
      const person = pool[Math.floor(Math.random() * pool.length)];
      const danger = 1 + Math.floor(Math.random() * 3);
      S.warrants.push({
        id: 'warr_' + Math.floor(Math.random() * 1e9).toString(36),
        personId: person.id,
        name: person.name,
        title: ['SHELTER', 'EXTRACT', 'COVER', 'DECOY'][Math.floor(Math.random() * 4)],
        danger,
        steps: ['search', 'face', 'trace', 'locate'],
        done: { search: false, face: false, trace: false, locate: false },
        blurb: 'Somebody filed a location request on this person. Find them first, '
             + 'and make sure whoever is looking arrives second.',
        pay: 300 + danger * 120,
        complete: false,
      });
    }
    return S.warrants;
  }

  function warrantOf(id) { return (S.warrants || []).find(w => w.id === id) || null; }
  function warrantPerson(id) {
    const w = warrantOf(id);
    return w ? S.directory[w.personId] || null : null;
  }
  function warrantStep(id, step, score) {
    const w = warrantOf(id);
    if (!w) return null;
    if (score > 0.2) w.done[step] = true;
    return w;
  }
  function warrantReady(w) { return w.steps.every(st => w.done[st]); }
  function closeWarrant(id) {
    const w = warrantOf(id);
    if (!w || w.complete || !warrantReady(w)) return false;
    w.complete = true;
    const p = S.directory[w.personId];
    if (p) { p.status = 'sheltered'; p.savedBy = 'bureau'; }
    S.history = S.history || [];
    S.history.push({ id: w.id, name: w.name, kind: 'warrant', pay: w.pay, at: Date.now() });
    return w;
  }

  function caseOf(caseId) { return S.cases.find(c => c.id === caseId) || null; }
  function personOf(caseId) {
    const c = caseOf(caseId);
    return c ? S.directory[c.personId] || null : null;
  }

  /* ------------------------------------------------------------------
     THE INVESTIGATION
     Each step surfaces a piece of the person. The minigames (Games) call
     stepDone with a score; the score decides how much evidence you keep.
     ------------------------------------------------------------------ */
  function stepDone(caseId, step, quality) {
    const c = caseOf(caseId);
    if (!c) return null;
    if (!(step in c.done)) return null;
    const ok = quality > 0;
    c.done[step] = ok;
    if (ok) {
      c.evidence += Math.max(1, Math.round(quality * 3));
      S.found[c.personId] = true;
    }
    return c;
  }

  function readyToClose(c) {
    if (!c) return false;
    return c.steps.every(s => c.done[s]);
  }

  /* the answer the client actually wants */
  function answer(c) {
    const p = personOf(c.id);
    if (!p) return null;
    const hour = (typeof Progress !== 'undefined') ? Progress.S.hours : 21;
    const loc = locationOf(p, hour);
    return {
      name: p.name, place: loc.place, label: loc.label,
      clock: String(Math.floor(hour)).padStart(2, '0') + ':' +
             String(Math.floor((hour % 1) * 60)).padStart(2, '0'),
      confidence: Math.min(98, 46 + (c ? c.evidence : 0) * 4),
    };
  }

  /* ------------------------------------------------------------------
     CLOSING A CASE
     ------------------------------------------------------------------ */
  function close(caseId, side) {
    const c = caseOf(caseId);
    if (!c || c.complete) return null;
    if (!readyToClose(c)) return null;
    c.complete = true;
    c.closedAt = Date.now();
    c.side = side || 'client';
    S.caseDone.unshift({
      id: c.id, name: c.name, kind: c.kind, pay: c.pay,
      client: c.clientName, at: Date.now(), side: c.side,
    });
    if (S.caseDone.length > 40) S.caseDone.pop();
    // the person's life changes, and the district notices
    const p = S.directory[c.personId];
    if (p) {
      if (c.kind === 'capture') p.status = 'detained';
      else if (c.kind === 'erase') p.status = 'erased';
      else p.status = 'watched';
    }
    return c;
  }

  /* ------------------------------------------------------------------
     PERSISTENCE
     ------------------------------------------------------------------ */
  function serialize() {
    return JSON.stringify({
      salt: S.districtSalt,
      warrants: S.warrants || [],
      roster: S.roster.map(p => p.id),
      cases: S.cases,
      done: S.caseDone,
      found: S.found,
      watched: S.watched,
    });
  }
  function restore(str) {
    try {
      const o = JSON.parse(str);
      if (!o) return false;
      S.districtSalt = o.salt || 0;
      S.warrants = o.warrants || [];
      generate(Math.max(o.roster ? o.roster.length : 14, 14));
      // rebuild identity for restored ids so a save stays coherent
      S.roster = (o.roster || []).map(id => S.directory[id]).filter(Boolean);
      S.cases = o.cases || [];
      S.caseDone = o.done || [];
      S.found = o.found || {};
      S.watched = o.watched || {};
      return true;
    } catch (e) { return false; }
  }
  function reset() {
    S.districtSalt = Math.floor(Math.random() * 1e6);
    generate(14);
    S.warrants = [];
    S.cases = [];
    S.caseDone = [];
    S.found = {};
    S.watched = {};
    newCases(4);
  }

  /* ------------------------------------------------------------------
     SEARCH HELPERS — used by the terminal and the minigames
     ------------------------------------------------------------------ */
  function searchName(q) {
    if (!q) return [];
    const term = q.toLowerCase();
    return S.roster.filter(p => p.name.toLowerCase().includes(term));
  }
  function nearestTo(place) {
    return S.roster.filter(p => p.anchors.includes(place));
  }
  function watchedList() {
    return S.roster.filter(p => S.watched[p.id]);
  }

  return {
    S, get roster() { return S.roster; },
    generate, reset, newCases, caseOf, personOf, stepDone, readyToClose,
    newWarrants, warrantOf, warrantPerson, warrantStep, warrantReady, closeWarrant,
    answer, close, makeCase, locationOf, footprintOf,
    faceOf, drawFace, searchName, nearestTo, watchedList,
    serialize, restore,
    KINDS: CASES_BY_KIND, SOURCES, CLIENTS, PLACE_LABEL, ROLES,
    get cases() { return S.cases; },
    get history() { return S.caseDone; },
  };
})();
