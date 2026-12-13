/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v3 — THE WIRE (darknet browser) ============ */
/* An in-universe .onion browser rendered inside the deck. Sites are plain
   data: title, html, and optional mission hooks (reveal hosts, unlock calls,
   give intel flags). Fully offline — nothing here touches a network. */

const Wire = (() => {
  const state = {
    history: [],
    bookmarks: {},
    visited: {},
    current: null,
    flags: {},
  };

  /* ============================================================
     SITE CORPUS
     Each site: id, url, name, kind, blurb, gatedBy (optional fn),
     render() -> html string. Rendered into a sandboxed-looking div.
     ============================================================ */
  const SITES = [
    {
      id: 'deadfeed', url: 'deadfeed.onion', name: 'DEAD FEED', kind: 'news · unreliable',
      blurb: 'A scraper aggregator. Mostly noise, occasionally a body.',
      render() { return `
        <h1>DEAD FEED</h1>
        <p class="wire-p">auto-scraped 06:00 · district edition · <span class="dim">served from a washing machine in Marawi</span></p>
        <div class="wire-item"><span class="wire-t">14 MAR</span> a street went dark for nine minutes. power says "fault". nine minutes is not a fault, it's a decision.</div>
        <div class="wire-item"><span class="wire-t">02 APR</span> QUIETLINE HOLDINGS registered a lease for "district archive maintenance". no employees listed. a company of doors.</div>
        <div class="wire-item"><span class="wire-t">19 JUL</span> "the calendar people" — anonymous post, since deleted. mirrored below. reads like a hit list with better handwriting.</div>
        <div class="wire-item"><span class="wire-t">—</span> if you know the relay, the feed has a back alley. it's called /vault. bring credentials, not questions.</div>
        <div class="wire-note">> this site reveals the NIGHTSOIL RELAY if you read the /vault page.</div>`; },
    },
    {
      id: 'quietwire', url: 'quietwire.onion', name: 'QUIETWIRE', kind: 'journal · mara',
      blurb: 'Mara Voss\'s tip line. Slow to load. Faster than the funeral.',
      render() { return `
        <h1>quietwire</h1>
        <p class="wire-p">a publication for things the district calls <em>weather</em>.</p>
        <div class="wire-art">
          <h2>who is QUIETLINE?</h2>
          <p>a holdings company with one asset: a de-indexed district archive. it leases relay cabinets nobody audits. it pays through four shell hops. it files its incidents as "localized faults".</p>
          <p>we have one name. <mark>Q. VASQUEZ</mark>. we have one file. <mark>sourcechain.enc</mark>. we have one problem: the killswitch.</p>
          <p class="dim">— m.v.</p>
        </div>
        <div class="wire-cta" data-dial="mara">TIP LINE — dials MARA directly</div>
        <div class="wire-note">> dialing the tip line unlocks MARA as a contact.</div>`; },
    },
    {
      id: 'camsluts', url: 'eyes.onion', name: 'EYES OF THE DISTRICT', kind: 'cam mirror · public',
      blurb: 'An unsecured mirror of traffic cams. The district never locked them.',
      render() { return `
        <h1>EYES OF THE DISTRICT</h1>
        <p class="wire-p">14 of 312 cameras never set a password. we list the 14. we do not watch. that's what you're for.</p>
        <div class="cam-grid">${['CAM-07 ORCHARD', 'CAM-12 MARROW', 'CAM-19 SABLE', 'CAM-23 SUBST-9', 'CAM-31 DOCKS', 'CAM-44 QUIET LN'].map(c => `<div class="cam-tile">${c}<small>NO AUTH</small></div>`).join('')}</div>
        <div class="wire-note">> camera keys can be bought from a broker. see THE FERRYMAN on the relay list.</div>`; },
    },
    {
      id: 'boardred', url: 'redboard.onion', name: 'THE RED BOARD', kind: 'job board · grey',
      blurb: 'The underground contract board. Real work, real heat.',
      render() { return `
        <h1>THE RED BOARD</h1>
        <p class="wire-p">post · take · collect. no names. no refunds. no witnesses.</p>
        <div class="wire-item"><span class="wire-t">¤200</span> delete a file from a clinic intake server. easy money, soft target.</div>
        <div class="wire-item"><span class="wire-t">¤450</span> mirror a substation breaker log before it gets "corrected".</div>
        <div class="wire-item"><span class="wire-t">¤900</span> hold a camera feed open for four minutes while someone passes. the someone is not listed.</div>
        <div class="wire-item"><span class="wire-t">¤1400</span> root a mail server and read the drafts. this one has been re-posted three times. everyone who takes it goes quiet.</div>
        <div class="wire-note">> the board echoes the in-game BOARD tab. high-rep players see the 1400 job.</div>`; },
    },
    {
      id: 'ferry', url: 'ferryman.onion', name: 'THE FERRYMAN', kind: 'broker · by appointment',
      blurb: 'Sells access to doors. Everything is a tariff.',
      render() { return `
        <h1>THE FERRYMAN</h1>
        <p class="wire-p">access · cameras · alibis. priced in credits and silence.</p>
        <table class="wire-table">
          <tr><td>camera key</td><td>¤200</td><td class="dim">opens any NO-AUTH cam for 4 min</td></tr>
          <tr><td>alibi packet</td><td>¤350</td><td class="dim">wipes passive heat, once</td></tr>
          <tr><td>ferry token</td><td>¤800</td><td class="dim">one free bounce through a dead node</td></tr>
        </table>
        <div class="wire-cta" data-dial="ferryman">DIAL THE FERRYMAN</div>
        <div class="wire-note">> dialing unlocks THE FERRYMAN as a contact.</div>`; },
    },
    {
      id: 'names', url: 'names.onion', name: 'NAME INDEX', kind: 'leak · partial',
      blurb: 'A leaked payroll index. Every shell company has a human in it.',
      render() { return `
        <h1>NAME INDEX</h1>
        <p class="wire-p">merged from 11 breaches. sorted by how guilty the row feels.</p>
        <table class="wire-table">
          <tr><td>R. MERE</td><td>approver</td><td class="dim">no employee file · ghost approver</td></tr>
          <tr><td>Q. VASQUEZ</td><td>ops</td><td class="dim">discharged 14 MAR · listed as "fault"</td></tr>
          <tr><td>D. ORPHEUS</td><td>board</td><td class="dim">signs everything · signs nothing personally</td></tr>
          <tr><td>A. VOSS</td><td>journalist</td><td class="dim">quiet flag 7 · known contact</td></tr>
          <tr><td>R. ANDERS</td><td>archive</td><td class="dim">quiet flag 5 · date pending</td></tr>
        </table>
        <div class="wire-note">> reading the index gives the ATTACKER campaign a key lead. CATCHER sees the same rows differently.</div>`; },
    },
    {
      id: 'vault', url: 'deadfeed.onion/vault', name: 'DEAD FEED // VAULT', kind: 'hidden page',
      blurb: 'The back alley. You need the relay name to be here.',
      gatedBy: () => (typeof Story !== 'undefined' && Story.state && Story.state.flags.relayFound),
      render() { return `
        <h1>VAULT</h1>
        <p class="wire-p">you found the alley. the alley found you first.</p>
        <pre class="wire-pre">relay        NIGHTSOIL
ip           41.7.9.12
sync peer    88.14.30.2
owner        QUIETLINE lease 2211
note         this cabinet is a lamp post. nobody audits a lamp post.</pre>
        <div class="wire-note">> the vault reveals NIGHTSOIL RELAY on the mesh.</div>`; },
    },
    {
      id: 'lantern', url: 'lantern.onion', name: 'LANTERN', kind: 'killswitch · sealed',
      blurb: 'A dead man\'s switch with a darknet UI. It is watching the board.',
      gatedBy: () => (typeof Story !== 'undefined' && Story.state && Story.state.flags.published),
      render() { return `
        <h1>LANTERN</h1>
        <p class="wire-p">status: <span class="red">ARMED</span> · trigger: publication of sourcechain.enc · payload: district archive</p>
        <pre class="wire-pre">if chain.published:
    archive.seal()
    witnesses.scrub()
    quiet_district.reclassify("weather")
# counter: rook.hold(11s)</pre>
        <p>it fired once. it hit nothing. that means someone held the switch. that means the machine has a warm hand in it.</p>
        <div class="wire-note">> this page only exists after the campaign ends. read it if you want the twist early.</div>`; },
    },
  ];

  function byUrl(url) { return SITES.find(s => s.url === url) || null; }
  function byId(id) { return SITES.find(s => s.id === id) || null; }
  function available() {
    return SITES.filter(s => !s.gatedBy || s.gatedBy());
  }
  function go(url) {
    const s = byUrl(url);
    if (!s) return { ok: false, err: 'no such address on the wire.' };
    if (s.gatedBy && !s.gatedBy()) return { ok: false, err: 'destination refusing. wrong key, wrong alley.' };
    state.current = s.id;
    state.history.push(s.id);
    state.visited[s.id] = (state.visited[s.id] || 0) + 1;
    onVisit(s.id);
    return { ok: true, site: s };
  }
  function onVisit(id) {
    // mission hooks — reveal hosts / set flags the first time a page is read
    if (id === 'vault' && typeof Story !== 'undefined' && Story.state && Story.state.flags) {
      Story.state.flags.wireVault = true;
    }
    if (id === 'quietwire') {
      if (typeof Phone !== 'undefined' && Phone.isUnlocked && !Phone.isUnlocked('mara')) Phone.unlock('mara');
    }
    if (id === 'ferry') {
      if (typeof Phone !== 'undefined' && Phone.isUnlocked && !Phone.isUnlocked('ferryman')) Phone.unlock('ferryman');
    }
  }
  function back() {
    state.history.pop();
    const prev = state.history.pop();
    if (!prev) return null;
    state.current = prev;
    return byId(prev);
  }
  function current() { return state.current ? byId(state.current) : null; }
  function bookmark(id) { state.bookmarks[id] = !state.bookmarks[id]; }
  function isBookmarked(id) { return !!state.bookmarks[id]; }

  function serialize() {
    return JSON.stringify({ history: state.history.slice(-30), bookmarks: state.bookmarks,
      visited: state.visited, current: state.current });
  }
  function restore(str) {
    try {
      const d = JSON.parse(str);
      state.history = d.history || [];
      state.bookmarks = d.bookmarks || {};
      state.visited = d.visited || {};
      state.current = d.current || null;
      return true;
    } catch (e) { return false; }
  }

  return { SITES, state, byUrl, byId, available, go, back, current, bookmark, isBookmarked, serialize, restore };
})();
