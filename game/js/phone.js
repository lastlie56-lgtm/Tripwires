/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v3 — PHONE, CONTACTS, CALLS & SMS ============ */
/* A burner handset docked to the deck. Contacts you earn through the story,
   threaded SMS, and calls that are actually rendered dialogue trees.
   Everything is local. No numbers leave the device. */

const Phone = (() => {
  const state = {
    threads: {},        // contactId -> [{from:'them'|'you', text, t, unread}]
    contactOrder: [],
    unlocked: {},       // contactId -> true
    callLog: [],
    inCall: null,       // {contactId, script, nodeId, timer}
  };

  /* -------- contact roster (unlocked progressively) -------- */
  const CONTACTS = {
    rook: {
      name: 'ROOK', num: 'KRN-0041', role: 'failsafe core · agent handler',
      avatar: '◈', tint: 'ph',
      desc: 'The process that answered the deck. Speaks in short sentences and long silences.',
      callTree: {
        start: {
          them: 'You called. Say it in one sentence.',
          opts: [
            { text: 'I need a door opened.', go: 'door' },
            { text: 'Who are you, really?', go: 'who' },
            { text: 'Just checking the line works.', go: 'bye' },
          ],
        },
        door: { them: 'Doors are contracts. Contracts are on the BOARD. Read before you take. Goodbye.', end: true },
        who: {
          them: 'I am the part of Voss that answers mail. She did not finish the sentence. I try to.',
          opts: [
            { text: 'What sentence?', go: 'sentence' },
            { text: 'That sounds like a machine with a ghost in it.', go: 'ghost' },
          ],
        },
        sentence: { them: '"Trust the one who—" Then the room went quiet. That is all I have. Goodbye.', end: true },
        ghost: { them: 'Ghosts do not haunt. We finish. Goodbye.', end: true },
        bye: { them: 'It does. Goodbye.', end: true },
      },
    },
    mara: {
      name: 'MARA VOSS', num: '63-917-004-2211', role: 'journalist · quietwire',
      avatar: '✎', tint: 'amber',
      desc: 'A. Voss\'s sister. Writes the things nobody prints. Calls at bad hours.',
      callTree: {
        start: {
          them: 'You\'re the deck. ROOK said someone took it. You sound younger than I expected.',
          opts: [
            { text: 'What do you need from me?', go: 'need' },
            { text: 'Tell me about your sister.', go: 'sister' },
            { text: 'This line isn\'t safe.', go: 'safe' },
          ],
        },
        need: { them: 'The same thing I need from everyone: the truth before it gets reclassified as weather. Keep working. Call me when you have something I can print.', end: true },
        sister: {
          them: 'Quill kept a kitchen calendar. The last page said "14 MAR — do not be home." She knew. She still went home. I keep asking why.',
          opts: [
            { text: 'Maybe she wanted to be found.', go: 'found' },
            { text: 'I\'ll find out.', go: 'promise' },
          ],
        },
        found: { them: '...I hadn\'t thought of that. I\'m going to go sit down. Call me later.', end: true },
        promise: { them: 'Everyone promises. ROOK says you might be different. We\'ll see.', end: true },
        safe: { them: 'Nothing is safe. But nothing is listening either. That\'s the quiet district for you.', end: true },
      },
    },
    ferryman: {
      name: 'THE FERRYMAN', num: 'DKN-0099', role: 'broker · darknet relay',
      avatar: '⚓', tint: 'violet',
      desc: 'Sells access. Never sells the same door twice. Speaks in tariffs.',
      callTree: {
        start: {
          them: 'New deck on the line. You found the .onion, so you\'re not entirely blind. What are you buying?',
          opts: [
            { text: 'Who runs the quiet district?', go: 'runs' },
            { text: 'I need a camera key.', go: 'cam' },
            { text: 'What do you want from me?', go: 'want' },
          ],
        },
        runs: { them: 'Wrong question. Nobody runs it. It runs on anybody. Try again when you\'ve met the board.', end: true },
        cam: { them: 'Camera keys are 200 credits. You don\'t have 200 credits worth of nerve yet. Come back with a bigger balance.', end: true },
        want: { them: 'I want to be paid, and I want to forget your face. Both are services.', end: true },
      },
    },
    quill: {
      name: 'Q. VASQUEZ', num: 'DEADLINE', role: 'dead · still answering',
      avatar: '◌', tint: 'red',
      desc: 'Unlocks late. The number should not connect. It does.',
      callTree: {
        start: {
          them: '[the line is open. nobody is speaking, but the breathing is not static.]',
          opts: [
            { text: 'Quill?', go: 'quill' },
            { text: 'This is a recording.', go: 'rec' },
            { text: '[hang up]', go: 'hang' },
          ],
        },
        quill: { them: '"Don\'t trust the one who hired you first." I recorded this the night before. If you\'re hearing it, the second hire is the real one. — Q.', end: true },
        rec: { them: '[click] "You were right about the second hire. Now hang up before someone traces this line." [click]', end: true },
        hang: { them: '[the line stays open for four seconds after you hang up. then: "finish it."]', end: true },
      },
    },
  };

  function unlock(id) {
    if (!CONTACTS[id]) return;
    if (state.unlocked[id]) return;
    state.unlocked[id] = true;
    state.contactOrder.push(id);
    if (typeof UI !== 'undefined' && UI.toast) UI.toast('NEW CONTACT — ' + CONTACTS[id].name, 'gold');
    if (typeof AudioSys !== 'undefined') AudioSys.ping();
  }
  function isUnlocked(id) { return !!state.unlocked[id]; }
  function list() { return state.contactOrder.map(id => Object.assign({ id }, CONTACTS[id])); }
  function get(id) { return CONTACTS[id] ? Object.assign({ id }, CONTACTS[id]) : null; }

  /* -------- threaded SMS -------- */
  function sms(id, text, fromYou = false) {
    if (!state.threads[id]) state.threads[id] = [];
    state.threads[id].push({ from: fromYou ? 'you' : 'them', text, t: Date.now(), unread: !fromYou });
    if (!state.unlocked[id]) unlock(id);
  }
  function thread(id) { return state.threads[id] || []; }
  function unreadTotal() {
    let n = 0;
    Object.values(state.threads).forEach(t => t.forEach(m => { if (m.unread) n++; }));
    return n;
  }
  function markRead(id) { (state.threads[id] || []).forEach(m => m.unread = false); }
  function markReadAll() {
    Object.keys(state.threads).forEach(id => {
      const hadUnread = state.threads[id].some(m => m.unread);
      if (hadUnread) state.threads[id].forEach(m => m.unread = false);
    });
  }

  /* -------- calls -------- */
  function startCall(id) {
    const c = CONTACTS[id];
    if (!c) return null;
    const tree = c.callTree;
    if (!tree) return null;
    state.inCall = { contactId: id, tree, nodeId: 'start' };
    state.callLog.push({ id, t: Date.now(), answered: true });
    if (typeof AudioSys !== 'undefined') AudioSys.open ? AudioSys.open() : null;
    return node();
  }
  function node() {
    const ic = state.inCall;
    if (!ic) return null;
    const n = ic.tree[ic.nodeId];
    return { them: n.them, opts: n.opts || [], end: !!n.end, contact: CONTACTS[ic.contactId] };
  }
  function choose(i) {
    const ic = state.inCall;
    if (!ic) return null;
    const n = ic.tree[ic.nodeId];
    if (!n.opts || !n.opts[i]) return null;
    ic.nodeId = n.opts[i].go;
    return node();
  }
  function endCall() {
    state.inCall = null;
    if (typeof AudioSys !== 'undefined') AudioSys.enter ? AudioSys.enter() : null;
  }
  function inCall() { return !!state.inCall; }

  /* Callback: ring the player via a fake incoming call banner */
  function incomingCall(id, onAnswer) {
    const c = CONTACTS[id];
    if (!c) return;
    if (typeof UI !== 'undefined' && UI.incomingCall) UI.incomingCall(id, c, onAnswer);
  }

  function serialize() {
    return JSON.stringify({ threads: state.threads, contactOrder: state.contactOrder,
      unlocked: state.unlocked, callLog: state.callLog.slice(-40) });
  }
  function restore(str) {
    try {
      const d = JSON.parse(str);
      state.threads = d.threads || {};
      state.contactOrder = d.contactOrder || [];
      state.unlocked = d.unlocked || {};
      state.callLog = d.callLog || [];
      return true;
    } catch (e) { return false; }
  }

  return {
    CONTACTS, state, unlock, isUnlocked, list, get,
    sms, thread, unreadTotal, markRead, markReadAll,
    startCall, choose, endCall, inCall, incomingCall,
    serialize, restore,
  };
})();
