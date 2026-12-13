/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v4 — THE MALL, BANK & SHOP ============ */
/* Physical world layer:
   - MALL: buy real consumables (food, drink, boosters) and gear.
   - BANK: credit union ledger. You can hit it — but it leaves a trace that
     must be scrubbed, or the wanted level climbs and the account gets frozen.
   - SHOP: hardware (USB, laptop parts, equipment) that changes mission odds.
   Every price and fill value is data, so balance is one edit away. */

const Mall = (() => {
  const S = {
    inventory: {},          // itemId -> count
    log: [],                // purchase history
    account: 2400,          // bank balance (in-game credits)
    lastRob: 0,
  };

  /* ================= CONSUMABLES ================= */
  const FOOD = [
    { id: 'water',    name: 'BOTTLED WATER',   emoji: '💧', cost: 20,  fill: 45, kind: 'drink', desc: 'Cold. Honest. Rehydrates.' },
    { id: 'coffee',   name: 'COFFEE, LARGE',   emoji: '☕', cost: 45,  fill: 30, energy: 18, kind: 'drink', desc: 'Keeps the trace from yawning.' },
    { id: 'energy',   name: 'ENERGY DRINK',    emoji: '⚡', cost: 60,  fill: 25, energy: 34, kind: 'drink', desc: 'Tastes like a server room smells.' },
    { id: 'noodles',  name: 'INSTANT NOODLES', emoji: '🍜', cost: 35,  fill: 38, kind: 'food', desc: 'Dinner of operators.' },
    { id: 'sando',    name: 'CHICKEN SANDWICH',emoji: '🥪', cost: 70,  fill: 55, kind: 'food', desc: 'Mall food court classic.' },
    { id: 'ramen',    name: 'TONKOTSU RAMEN',  emoji: '🍲', cost: 140, fill: 80, energy: 8, kind: 'food', desc: 'A proper meal. Restores almost everything.' },
    { id: 'bento',    name: 'FULL BENTO SET',  emoji: '🍱', cost: 200, fill: 100, energy: 12, kind: 'food', desc: 'Eat this and you can work all night.' },
    { id: 'dates',    name: 'DATES & NUTS',    emoji: '🌰', cost: 55,  fill: 30, kind: 'food', desc: 'Keeps your hands steady.' },
    { id: 'painkill', name: 'PAINKILLERS',     emoji: '💊', cost: 90,  fill: 5, energy: 20, kind: 'boost', desc: 'Takes the edge off the shakes.' },
  ];

  const GEAR = [
    { id: 'usb1',  name: 'USB STICK · 8GB',    emoji: '💾', cost: 180,  lvl: 3, bonus: { flex: 2 }, desc: 'Sneaker-net. Drops the trace a little when you carry data off.' },
    { id: 'usb2',  name: 'USB STICK · 64GB',   emoji: '💽', cost: 420,  lvl: 5, bonus: { flex: 5 }, desc: 'Faster grabs. Cleaner exits.' },
    { id: 'usb3',  name: 'USB · TITANIUM SHELL',emoji: '🧱', cost: 900, lvl: 8, bonus: { flex: 9 }, desc: 'Survives a microwave. Probably.' },
    { id: 'scanner',name: 'RADIO SCANNER',     emoji: '📻', cost: 340,  lvl: 3, bonus: { recon: 1 }, desc: 'Hear police chatter before it hears you.' },
    { id: 'cloner',name: 'PROXIMITY CLONER',   emoji: '📶', cost: 620,  lvl: 5, bonus: { creds: 1 }, desc: 'Lifts keycards through a jacket.' },
    { id: 'jammer',name: 'SIGNAL JAMMER',      emoji: '📵', cost: 780,  lvl: 9, bonus: { stealth: 2 }, desc: 'Kills cameras for eight seconds a charge.' },
    { id: 'camkey',name: 'CAMERA KEY RING',    emoji: '🔑', cost: 1100, lvl: 14, bonus: { cams: 2 }, desc: 'Opens the district cams from the mall floor.' },
    { id: 'burner',name: 'BURNER PHONE ×3',    emoji: '📱', cost: 260,  lvl: 7, bonus: { stealth: 1 }, desc: 'Three lifelines. Each one dies for you once.' },
  ];

  const LAPTOP = [
    { id: 'deck_base',  name: 'THE OLD LAPTOP',  emoji: '💻', cost: 0, lvl: 1, parts: ['ok'], desc: 'It boots. That is generous.' },
    { id: 'deck_ram',   name: 'RAM · 32GB',      emoji: '🧠', cost: 300, lvl: 2, part: 'ram', bonus: { speed: 1 }, desc: 'Fewer hangs. Faster cracks.' },
    { id: 'deck_ssd',   name: 'SSD · 2TB',       emoji: '💾', cost: 380, lvl: 4, part: 'ssd', bonus: { flex: 2 }, desc: 'Carry more off a host per visit.' },
    { id: 'deck_gpu',   name: 'GPU · RIG',       emoji: '🎛️', cost: 720, lvl: 6, part: 'gpu', bonus: { brute: 1 }, desc: 'Brute-forces seals in half the pulses.' },
    { id: 'deck_cool',  name: 'THERMAL COOLING', emoji: '❄️', cost: 540, lvl: 8, part: 'cool', bonus: { speed: 1 }, desc: 'The deck stops throttling when the trace climbs.' },
    { id: 'deck_case',  name: 'TITANIUM CASE',   emoji: '🛡️', cost: 880, lvl: 10, part: 'case', bonus: { stealth: 2 }, desc: 'A raised wanted level drops one star slower.' },
  ];
  const LAPTOP_PARTS = ['ram', 'ssd', 'gpu', 'cool', 'case'];

  /* ================= CREW ================= */
  /* You hire people for things. Each costs a day-rate and has a skill tier. */
  const CREW = [
    { id: 'runner',  name: 'THE RUNNER',  emoji: '🏃', lvl: 4,  dayRate: 180, skill: 2, tag: 'delivery',
      desc: 'Carries a drive between sites without asking what is on it. Lowers trace on transfers.' },
    { id: 'lookout', name: 'THE LOOKOUT', emoji: '👀', lvl: 6,  dayRate: 240, skill: 3, tag: 'recon',
      desc: 'Watches the street while you work. Cuts the chance a squad rolls up.' },
    { id: 'driver',  name: 'THE DRIVER',  emoji: '🚗', lvl: 8,  dayRate: 320, skill: 4, tag: 'extraction',
      desc: 'Gets you out of a bad district in four minutes flat. Saves a failed run.' },
    { id: 'forger',  name: 'THE FORGER',  emoji: '🖊️', lvl: 12, dayRate: 460, skill: 5, tag: 'identity',
      desc: 'Makes you someone else on paper. Drops wanted level by one after a job.' },
    { id: 'insider', name: 'THE INSIDE MAN', emoji: '🕶️', lvl: 16, dayRate: 650, skill: 7, tag: 'access',
      desc: 'Opens one locked door per contract. Expensive. Worth it.' },
  ];

  const hired = {};
  let pending = [];           // v5 delivery orders

  /* ================= PURCHASE ================= */
  function canAfford(cost) { return Story.state.credits >= cost; }

  /* ------------------------------------------------------------------
     v5 PRESENCE RULE
     Since the street exists, buying is a physical act. You have to be
     standing in the right shop. The old abstract menu still works, but
     it becomes an order — you pay a delivery fee, it arrives later, and
     it dents your trail less because a courier carries the risk for you.
     ------------------------------------------------------------------ */
  const SHOP_OF = item => {
    if (GEAR.some(g => g.id === item.id)) return 'tech';
    if (LAPTOP.some(l => l.id === item.id)) return 'tech';
    if (FOOD.some(f => f.id === item.id)) {
      return item.kind === 'boost' ? 'clinic' : 'mall';
    }
    return 'mall';
  };
  const SHOP_NAME = { mall: 'MERIDIAN MALL', tech: 'KESTREL TECH', clinic: 'MARROW CLINIC' };
  const DELIVERY_FEE = 25;

  function presentFor(item) {
    if (typeof Street === 'undefined') return true;   // street layer not loaded
    return Street.S.at === SHOP_OF(item);
  }

  /** a delivery order: accepted from anywhere, costs extra, arrives in ~40 min */
  function order(item) {
    if (!Progress.canUse(item.lvl || 1)) return buy(item);        // let buy() raise the lock
    if (!canAfford(item.cost + DELIVERY_FEE)) {
      UI.toast('NOT ENOUGH FOR DELIVERY — need \u00a4' + (item.cost + DELIVERY_FEE), 'red');
      AudioSys.deny(); return false;
    }
    Story.state.credits -= item.cost + DELIVERY_FEE;
    const arrivesAt = Progress.S.hours + 0.7;
    pending.push({ item, arrivesAt });
    AudioSys.cash();
    UI.toast('ORDERED — ' + item.name + ' · arrives ' + clockOf(arrivesAt), 'gold');
    UI.print('ORDER PLACED — ' + item.name + ' · \u00a4' + (item.cost + DELIVERY_FEE) +
      ' (incl. \u00a4' + DELIVERY_FEE + ' delivery) · courier ETA ' + clockOf(arrivesAt), 'dim');
    Progress.gainXP(2, 'purchase');
    return true;
  }

  function clockOf(h) {
    const t = ((Math.floor(h) % 24) + 24) % 24;
    return String(t).padStart(2, '0') + ':00';
  }

  function deliver() {
    if (!pending.length) return 0;
    let n = 0;
    const now = Progress.S.hours;
    pending = pending.filter(p => {
      if (p.arrivesAt > now) return true;
      S.inventory[p.item.id] = (S.inventory[p.item.id] || 0) + 1;
      S.log.unshift({ id: p.item.id, name: p.item.name, cost: p.item.cost, at: Date.now(), delivered: true });
      UI.toast('DELIVERY — ' + p.item.name, 'gold');
      n++;
      return false;
    });
    if (n) AudioSys.door();
    return n;
  }

  function buy(foodOrGear) {
    if (!Progress.canUse(foodOrGear.lvl || 1)) {
      UI.toast('LOCKED — needs level ' + (foodOrGear.lvl || 1), 'red');
      AudioSys.deny();
      return false;
    }
    /* v5: not standing in the shop? then this is a delivery order */
    if (!presentFor(foodOrGear)) {
      const shop = SHOP_OF(foodOrGear);
      const where = SHOP_NAME[shop] || 'the shop';
      UI.toast('YOU ARE NOT AT ' + where, 'red');
      UI.print('' , 'dim');
      UI.print('YOU ARE NOT AT ' + where + '.', 'dim');
      UI.print('The counter there sells "' + foodOrGear.name + '". Walk to the ' +
        (shop === 'tech' ? 'TECH store' : shop === 'clinic' ? 'CLINIC' : 'MALL') +
        ' (STREET tab) to buy it in person — or order it delivered for +\u00a4' + DELIVERY_FEE + '.', 'dim');
      if (typeof StreetTab !== 'undefined' && StreetTab.open) {
        UI.toast('ORDER IT INSTEAD? open STREET → order', 'dim');
      }
      AudioSys.deny();
      return order(foodOrGear);
    }
    if (!canAfford(foodOrGear.cost)) {
      UI.toast('NOT ENOUGH CREDITS — need ¤' + foodOrGear.cost, 'red');
      AudioSys.deny();
      return false;
    }
    Story.state.credits -= foodOrGear.cost;
    S.inventory[foodOrGear.id] = (S.inventory[foodOrGear.id] || 0) + 1;
    S.log.unshift({ id: foodOrGear.id, name: foodOrGear.name, cost: foodOrGear.cost, at: Date.now() });
    AudioSys.cash();
    Progress.gainXP(6, 'purchase');
    UI.toast('BOUGHT — ' + foodOrGear.name, 'gold');
    return true;
  }

  function consume(id) {
    const item = FOOD.find(f => f.id === id);
    if (!item) return false;
    if (!S.inventory[id]) { UI.toast('none left', 'red'); return false; }
    S.inventory[id]--;
    if (S.inventory[id] <= 0) delete S.inventory[id];
    if (item.kind === 'drink') Progress.drink({ name: item.name, fill: item.fill, energy: item.energy, hunger: item.hunger });
    else Progress.eat({ name: item.name, fill: item.fill, thirst: item.thirst, energy: item.energy });
    return true;
  }

  /* ================= GEAR EFFECTS ================= */
  function owned(id) { return (S.inventory[id] || 0) > 0; }
  function gearBonus(key) {
    let total = 0;
    GEAR.forEach(g => { if (owned(g.id) && g.bonus[key]) total += g.bonus[key]; });
    LAPTOP.forEach(l => { if (owned(l.id) && l.bonus && l.bonus[key]) total += l.bonus[key]; });
    return total;
  }

  /* ================= HIRE ================= */
  function hire(id) {
    const c = CREW.find(x => x.id === id);
    if (!c) return false;
    if (!Progress.canUse(c.lvl)) { UI.toast('LOCKED — needs level ' + c.lvl, 'red'); return false; }
    if (hired[id]) { UI.toast(c.name + ' is already on payroll', 'dim'); return false; }
    if (!canAfford(c.dayRate)) { UI.toast('NOT ENOUGH CREDITS — day rate ¤' + c.dayRate, 'red'); return false; }
    Story.state.credits -= c.dayRate;
    hired[id] = { since: Date.now(), paid: c.dayRate };
    Progress.addTrust('crew', 5);
    AudioSys.cash();
    UI.toast('HIRED — ' + c.name + ' (¤' + c.dayRate + '/day)', 'gold');
    Progress.gainXP(20, 'hired ' + c.name);
    return true;
  }
  function fire(id) {
    if (!hired[id]) return;
    delete hired[id];
    UI.toast((CREW.find(c => c.id === id) || {}).name + ' — off the payroll', 'dim');
  }
  function crewList() { return CREW.map(c => Object.assign({ hired: !!hired[c.id] }, c)); }
  function crewBonus(key) {
    let total = 0;
    CREW.forEach(c => { if (hired[c.id]) total += { skill: c.skill, tag: c.tag }[key] || 0; });
    return total;
  }

  /* ================= BANK ================= */
  /* Robbing the bank: a discrete op.
     success odds start low (gear + level improve it), a failure raises wanted.
     On success you get clean cash, but the account is flagged: you must run
     `scrub` at a terminal within the next few jobs or the wanted level climbs. */
  function robberyOdds() {
    const base = 22 + Progress.S.level * 1.6 + gearBonus('brute') * 6 + gearBonus('speed') * 3;
    return Math.min(88, Math.round(base));
  }

  function robBank() {
    const odds = robberyOdds();
    const roll = Math.random() * 100;
    const win = roll < odds;
    if (!win) {
      S.lastRob = Date.now();
      Progress.addWanted(1);
      AudioSys.fail && AudioSys.fail();
      if (typeof Voice !== 'undefined') Voice.siren(1.2);
      return { ok: false, odds };
    }
    const take = 600 + Progress.S.level * 120 + Math.round(Math.random() * 500);
    S.account -= take;
    Story.state.credits += take;
    Progress.S.lifetime += take;
    S.lastRob = Date.now();
    S.needsScrub = true;
    AudioSys.cash();
    Progress.gainXP(45, 'bank job');
    return { ok: true, take, odds };
  }

  /* -------- trace deletion: the point of the request -------- */
  function scrubBank() {
    // removes every trace of the visit: flagged account cleans, wanted drops
    if (!S.needsScrub) {
      UI.toast('nothing to scrub — the record is clean', 'dim');
      return false;
    }
    S.needsScrub = false;
    S.lastScrub = Date.now();
    Progress.addWanted(-1);
    Story.state.credits = Math.round(Story.state.credits * 1.02); // small cleanup bonus
    UI.toast('TRACES DELETED — the bank never saw you', 'gold');
    AudioSys.success && AudioSys.success();
    Progress.gainXP(18, 'trace scrub');
    return true;
  }

  /* ================= SERIALIZATION ================= */
  function serialize() {
    return JSON.stringify({ inventory: S.inventory, log: S.log.slice(0, 40), account: S.account,
      lastRob: S.lastRob, needsScrub: !!S.needsScrub, hired });
  }
  function restore(str) {
    try {
      const d = JSON.parse(str);
      S.inventory = d.inventory || {};
      S.log = d.log || [];
      S.account = d.account ?? 2400;
      S.lastRob = d.lastRob || 0;
      S.needsScrub = !!d.needsScrub;
      Object.keys(d.hired || {}).forEach(k => { hired[k] = d.hired[k]; });
      return true;
    } catch (e) { return false; }
  }

  return {
    S, FOOD, GEAR, LAPTOP, LAPTOP_PARTS, CREW, hired,
    buy, consume, owned, gearBonus, hire, fire, crewList, crewBonus,
    robBank, scrubBank, robberyOdds,
    SHOP_OF, presentFor, order, deliver,
    get pending() { return pending; },
    serialize, restore,
  };
})();
