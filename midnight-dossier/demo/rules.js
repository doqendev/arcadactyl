(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make(require("./data.js")); else root.DeckRules = make(root.DeckData);
})(typeof self !== "undefined" ? self : this, function (DATA) {
  "use strict";

  var HERO = DATA.run.hero, HAND_LIMIT = HERO.hand_max, DRAW = HERO.hand_size, FOCUS = HERO.focus, TONIC_SLOTS = HERO.tonic_slots, SKIP_COINS = 5, REST_PART = 0.3;
  var FLOORS = 15;                                                               // places before the boss

  function byId(list) { var o = {}; list.forEach(function (x) { o[x.id] = x; }); return o; }
  var S = DATA.strings.en, TERMS = {};
  DATA.cards.keywords.forEach(function (k) { TERMS[k.id] = { name: k.name, text: k.tooltip, kind: "word" }; });
  DATA.statuses.statuses.forEach(function (k) { TERMS[k.id] = { name: k.name, text: k.tooltip, kind: k.kind, counts: k.counts }; });
  TERMS.focus = { name: "Focus", text: "Pays for cards. Back to " + FOCUS + " when your turn starts.", kind: "word" };
  var TERM_OF = {}; Object.keys(TERMS).forEach(function (k) { TERM_OF[TERMS[k].name.toLowerCase()] = k; });
  var FADING = ["shaken", "cracked", "brittle", "soaked", "unseen"];             // these drop by 1 each turn

  var DO = {
    jab: { v: "d", fx: ["hit"] }, heavy_swing: { v: "d", fx: ["hit"] }, falling_safe: { v: "d", fx: ["hit"] }, crate_toss: { v: "d", fx: ["hitAll"] },
    loose_shelf: { v: "d", fx: ["hitAll"] }, boat_hook: { v: "d n", fx: ["hit", "draw"] }, paper_cut: { v: "k", fx: ["ink"] }, double_knock: { v: "d", fx: ["hit", "hit"] },
    ambush: { v: "d e", fx: ["ambush"] }, stamp_of_refusal: { v: "d s", fx: ["hit", "shake"] }, kick_the_door: { v: "d c", fx: ["hit", "crack"] },
    umbrella_jab: { v: "d g", fx: ["hit", "guard"] }, loose_change: { v: "d t", fx: ["hitRandom"] }, drawer_slam: { v: "", fx: ["hitGuard"] },
    fire_axe: { v: "d f", fx: ["hit", "focusIfDead"] }, last_tram: { v: "d", fx: ["hitX"] }, closing_time: { v: "d", fx: ["hitAll", "endTurn"] },
    brace: { v: "g", fx: ["guard"] }, side_step: { v: "g", fx: ["guard"] }, locked_drawer: { v: "g", fx: ["guard"] }, sandbags: { v: "g", fx: ["guard"] }, deep_breath: { v: "g", fx: ["guard"] },
    quick_hands: { v: "n", fx: ["draw"] }, raincoat: { v: "g n", fx: ["guard", "draw"] }, long_reach: { v: "n", d: { n: 1 }, fx: ["fetch"] }, refile: { v: "", d: { n: 1 }, fx: ["refile"] },
    wet_floor: { v: "s", fx: ["shakeAll"] }, ink_splash: { v: "k", fx: ["ink"] }, white_lie: { v: "s g", fx: ["shake", "guard"] }, reading_glasses: { v: "k n", fx: ["look"] },
    cross_reference: { v: "", d: { n: 1 }, keep: true, fx: ["copy"] }, pickpocket: { v: "m s", fx: ["coins", "shake"] }, paperwork: { v: "n", d: { n: 0 }, fx: ["refresh"] },
    sealed_envelope: { v: "g r", fx: ["guard"] }, alibi: { v: "", fx: ["hide"] }, skeleton_key: { v: "n", fx: ["fetchAttack"] },
    pry_open: { v: "p", fx: [] }, night_shift: { v: "p", fx: [] }, steady_nerves: { v: "p", fx: ["muscle"] }, good_boots: { v: "p", fx: [] }, index_system: { v: "p", fx: [] },
    leaky_pen: { v: "p", fx: [] }, thick_skin: { v: "p", fx: [] }, overtime: { v: "p", fx: [] }, master_key: { v: "p", fx: [] }, long_memory: { v: "", d: { p: 1 }, fx: [] },
    night_porter: { v: "p", fx: [] }, dock_boy: { v: "p t", d: { t: 2 }, fx: [] }, archive_cat: { v: "p", fx: [] }, retired_diver: { v: "p", fx: [] },
    desk_bell: { v: "f", fx: ["focus"] }, pocket_torch: { v: "c", fx: ["crackAll"] },
    paper_jam: { v: "", fx: [] }, wet_pages: { v: "", fx: [] }, ink_blot: { v: "", fx: [] }, splinter: { v: "p", fx: [] }, red_tape: { v: "p", fx: [] },
    overdue_notice: { v: "p", fx: [] }, bad_habit: { v: "", fx: [] }, nagging_doubt: { v: "p", fx: [] }
  };
  function bits(text) {                                                          // "Gain 5 *Guard*." -> text, numbers and terms
    return text.split(/(\d+|\*[^*]+\*)/).filter(Boolean).map(function (b) {
      return /^\d+$/.test(b) ? { n: +b } : b[0] === "*" ? { t: b.slice(1, -1), term: TERM_OF[b.slice(1, -1).toLowerCase()] } : { t: b };
    });
  }
  function side(d, does) {                                                       // one side of a card: as it is, or upgraded
    var names = does.v.split(" ").filter(Boolean), parts = bits(d.rules), v = Object.assign({}, does.d), i = 0;
    parts.forEach(function (p) { if (p.n !== undefined && names[i]) { p.key = names[i]; v[names[i++]] = p.n; } });
    var has = function (w) { return !does.keep && parts.some(function (p) { return p.term === w; }); };
    return { name: d.name, cost: d.cost, v: v, parts: parts, kept: has("kept"), spent: has("spent"), fades: has("fades") };
  }
  var CARDS = {}, POOL = { common: [], uncommon: [], rare: [] }, CURSES = [];
  DATA.cards.cards.forEach(function (d) {
    var does = DO[d.id] || { v: "", fx: [] };
    CARDS[d.id] = { id: d.id, name: d.name, type: d.type, rarity: d.rarity, target: d.target, fx: does.fx, keywords: d.keywords, base: side(d, does), better: d.upgraded ? side(d.upgraded, does) : null };
    if (d.type === "curse") CURSES.push(d.id);
    else if (d.type !== "status" && d.rarity !== "starter") (POOL[d.rarity] || POOL.rare).push(d.id);
  });

  var KEEPSAKES = {}, TONICS = {}, FOES = {}, EVENTS = {};
  DATA.keepsakes.keepsakes.forEach(function (k) { KEEPSAKES[k.id] = { name: k.name, text: k.rule, story: k.story, rarity: k.rarity }; });
  DATA.tonics.tonics.forEach(function (t) { TONICS[t.id] = { name: t.name, text: t.rule, art: t.art, target: t.target === "enemy" ? "enemy" : "self", battleOnly: t.battle_only, n: +(/\d+/.exec(t.rule) || [1])[0] }; });
  DATA.enemies.enemies.forEach(function (f) { FOES[f.id] = { name: f.name, health: f.health, rank: f.rank, boss: f.rank === "boss", hard: f.rank === "hard", rule: f.rule, phases: f.phases, story: f.story, moves: f.moves }; });
  DATA.events.events.forEach(function (e) { EVENTS[e.id] = { name: e.title, text: e.story, options: e.choices }; });
  var INTENTS = byId(DATA.intents.intents), HELPER = "stamp_hopper";

  var GROUPS = {
    easy: [["rust_hound"], ["key_crab", "stamp_hopper"], ["damp_ledger", "stamp_hopper"], ["key_crab"]],
    fight: [["drawer_clerk", "key_crab"], ["gull_inspector"], ["rust_hound", "damp_ledger"], ["stamp_hopper", "stamp_hopper", "stamp_hopper"], ["key_crab", "key_crab"], ["drawer_clerk", "damp_ledger"]],
    hard: [["drowned_postman"], ["cabinet_mimic"]],
    boss: [["filing_clerk"]]
  };
  var PLACES = {
    fight: { name: S["map.fight"], text: "Something moves between the shelves." },
    hard: { name: S["map.hard_fight"], text: S["map.hint_hard"] },
    rest: { name: S["map.rest"], text: "Heal, or upgrade one card." },
    shop: { name: S["map.shop"], text: "Cards, tonics, a keepsake, and a way to lose a card." },
    strongbox: { name: S["map.strongbox"], text: "A keepsake and some coins. Nobody is guarding it." },
    unknown: { name: S["map.unknown"], text: "Could be anything." },
    boss: { name: FOES.filing_clerk.name, text: FOES.filing_clerk.rule }
  };
  var ODDS = [["event", 70], ["fight", 20], ["shop", 10]];
  var BOSS_FINDS = Object.keys(KEEPSAKES).filter(function (k) { return KEEPSAKES[k].rarity === "boss"; });
  var GIFTS = [
    { id: "coins", label: "Gain 100 coins", coins: 100 },
    { id: "upgrade", label: "Upgrade 2 cards", upgrade: 2 },
    { id: "rare", label: "Lose 8 health.", more: "Take a rare keepsake.", health: 8, keepsake: "rare" },
    { id: "skip", label: "Skip to floor 3", skip: 2, blocked: "Win one run first" }
  ];

  function light(s) { var t = Object.assign({}, s); delete t.map; t = copy(t); t.map = s.map; return t; }     // the map is shared until someone walks on it
  function copy(x) {
    if (x === null || typeof x !== "object") return x;
    var o, k;
    if (Array.isArray(x)) { o = new Array(x.length); for (k = 0; k < x.length; k++) o[k] = copy(x[k]); return o; }
    o = {}; for (k in x) if (x[k] !== undefined) o[k] = copy(x[k]);
    return o;
  }
  function has(list, x) { return list.indexOf(x) >= 0; }
  function hash(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function roll(s) {                                         // 0 up to 1; the only source of chance, kept in the state
    s.rng = (s.rng + 0x6D2B79F5) >>> 0;
    var t = s.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function between(s, a, b) { return a + Math.floor(roll(s) * (b - a + 1)); }
  function pick(s, list) { return list[Math.floor(roll(s) * list.length)]; }
  function shuffle(s, list) {
    for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(roll(s) * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; }
    return list;
  }
  function weighted(s, table) {
    var r = roll(s) * table.reduce(function (n, x) { return n + x[1]; }, 0);
    for (var i = 0; i < table.length; i++) { r -= table[i][1]; if (r < 0) return table[i][0]; }
    return table[table.length - 1][0];
  }
  function plural(n, word) { return n + " " + word + (n === 1 ? "" : "s"); }
  function yes() { return { ok: true, why: "" }; }
  function no(why) { return { ok: false, why: why }; }

  function makeMap(s) {
    var sizes = [], tables = [], hard = lvl(s, 2) ? 24 : 17, rest = mod(s, "short_night") ? 7 : 14;
    for (var k = 0; k < FLOORS; k++) {
      sizes.push(k === 0 ? 3 : between(s, 3, 4));
      tables.push(k === 0 ? [["fight", 1]] : k === FLOORS - 1 ? [["rest", 1]] : k === 8 ? [["strongbox", 1]] :
        k < 4 ? [["fight", 55], ["unknown", 33], ["shop", 12]] : [["fight", 38], ["unknown", 22], ["shop", 9], ["rest", rest], ["hard", hard]]);
    }
    sizes.push(1); tables.push([["boss", 1]]);
    var nodes = {}, rows = sizes.map(function (n, r) {
      var ids = [];
      for (var i = 0; i < n; i++) {
        var id = "p" + r + i, slot = 1 / n;
        nodes[id] = { id: id, row: r, kind: weighted(s, tables[r]), next: [],
          x: n === 1 ? 0.5 : Math.round((slot * (i + 0.5) + (roll(s) - 0.5) * slot * 0.4) * 1000) / 1000, y: r / (sizes.length - 1) };
        ids.push(id);
      }
      return ids;
    });
    for (var r = 0; r + 1 < rows.length; r++) {
      var a = rows[r], b = rows[r + 1], i = 0, j = 0;
      nodes[a[0]].next.push(b[0]);
      while (i < a.length - 1 || j < b.length - 1) {
        var canI = i < a.length - 1, canJ = j < b.length - 1, t = roll(s);
        if (canI && canJ && t < 0.5) { i++; j++; } else if (canI && (!canJ || t < 0.75)) i++; else j++;
        nodes[a[i]].next.push(b[j]);
      }
      if (r > 3 && r + 1 < FLOORS - 1 && r + 1 !== 8) b.forEach(function (id) {
        var n = nodes[id];
        if (/rest|shop|hard/.test(n.kind) && a.some(function (x) { return nodes[x].kind === n.kind && has(nodes[x].next, id); }) || (r + 1 === FLOORS - 2 && n.kind === "rest")) n.kind = "fight";
      });
    }
    return { rows: rows, nodes: nodes, at: null, walked: [] };
  }
  function reachable(s) { return s.map.at ? s.map.nodes[s.map.at].next : s.map.rows[0]; }
  function placeState(s, id) {
    if (s.map.at === id) return "current";
    if (has(s.map.walked, id)) return "visited";
    if (has(reachable(s), id)) return "reachable";
    var seen = {}, queue = reachable(s).slice();
    while (queue.length) { var n = queue.pop(); if (!seen[n]) { seen[n] = 1; queue = queue.concat(s.map.nodes[n].next); } }
    return seen[id] ? "ahead" : "closed";
  }

  function emit(c, type, data) { var e = data || {}; e.type = type; c.ev.push(e); return e; }
  function who(c, id) { return id === "hero" ? c.s.hero : foe(c.s, id); }
  function foe(s, id) { return s.battle ? s.battle.foes.filter(function (f) { return f.id === id; })[0] : undefined; }
  function living(s) { return s.battle ? s.battle.foes.filter(function (f) { return !f.dead; }) : []; }
  function set(c, type, id, key, to, more) {
    var o = who(c, id), from = o[key];
    if (from === to) return;
    o[key] = to;
    emit(c, type, Object.assign({ who: id, from: from, to: to }, more || {}));
  }
  function goScreen(c, to) { var from = c.s.screen; c.s.screen = to; emit(c, "screen", { from: from, to: to }); }
  function coins(c, n, reason) { if (!n) return; var f = c.s.coins; c.s.coins = f + n; emit(c, "coins", { from: f, to: f + n, reason: reason }); }
  function heal(c, n) { set(c, "health", "hero", "health", Math.min(c.s.hero.max, c.s.hero.health + n), { reason: "heal" }); }
  function guard(c, id, n) { if (who(c, id).terms.brittle) n = Math.floor(n * 0.75); if (n) set(c, "guard", id, "guard", who(c, id).guard + n, { reason: "gain" }); }
  function term(c, id, name, n) {
    var o = who(c, id), from = o.terms[name] || 0;
    if (!n || o.dead) return;
    if (!from && c.foesActing && id === "hero") o.fresh[name] = true;     // a new one from an enemy lasts through your next turn
    o.terms[name] = from + n;
    if (!o.terms[name]) { delete o.terms[name]; delete o.fresh[name]; }
    emit(c, "term", { who: id, term: name, from: from, to: from + n });
    showIntents(c);
  }
  function newCard(s, id, up) { var uid = "c" + (++s.nextId); s.cards[uid] = { uid: uid, id: id, up: !!up && !!CARDS[id].better }; return uid; }
  function addToDeck(c, id, up) { var uid = newCard(c.s, id, up); c.s.deck.push(uid); emit(c, "deckAdd", { card: uid, id: id, up: c.s.cards[uid].up }); return uid; }
  function addKeepsake(c, id) {
    if (!id) return coins(c, 40, "keepsake");                                    // every one of them found already
    c.s.keepsakes.push(id); emit(c, "keepsake", { id: id });
    if (id === "ration_tin") raise(c, 8);
  }
  function raise(c, n) { var h = c.s.hero; h.max += n; emit(c, "maxHealth", { from: h.max - n, to: h.max }); heal(c, n); }
  function lvl(s, n) { return s.level >= n; }
  function mod(s, id) { return has(s.mods, id); }
  function owns(s, id) { return has(s.keepsakes, id); }
  function addTonic(c, id) {
    var i = c.s.tonics.indexOf(null);
    if (i < 0) return false;
    c.s.tonics[i] = id; emit(c, "tonic", { slot: i, from: null, to: id, reason: "gain" }); return true;
  }
  function dropTonic(c, i, reason) { var id = c.s.tonics[i]; c.s.tonics[i] = null; emit(c, "tonic", { slot: i, from: id, to: null, reason: reason }); return id; }
  function trigger(c, id) { emit(c, "keepsakeWorks", { id: id }); }
  function wantKeepsake(s, rare) {
    var list = Object.keys(KEEPSAKES).filter(function (k) { return !has(s.keepsakes, k) && !/starter|boss/.test(KEEPSAKES[k].rarity) && (!rare || KEEPSAKES[k].rarity === "rare"); });
    return list.length ? pick(s, list) : rare ? wantKeepsake(s) : null;
  }

  function move(c, uid, from, to, reason) {
    var b = c.s.battle, i = b[from].indexOf(uid);
    b[from].splice(i, 1); b[to].push(uid);
    emit(c, "card", { card: uid, from: from, to: to, index: i, reason: reason });
  }

  function face1(card) { var d = CARDS[card.id]; return (card.up || card.boost) && d.better ? d.better : d.base; }
  function worth(card) { return face1(card).v; }
  function helpers(s, id) { return s.battle ? s.battle.powers.filter(function (uid) { return s.cards[uid].id === id; }) : []; }
  function power(s, id) { return helpers(s, id).reduce(function (n, uid) { return n + worth(s.cards[uid]).p; }, 0); }
  function held(s, id) { return s.battle && !owns(s, "diving_bell") ? s.battle.hand.filter(function (uid) { return s.cards[uid].id === id; }) : []; }
  function costOf(s, uid) {
    var cost = face1(s.cards[uid]).cost, b = s.battle;
    if (cost === null || cost === "X" || !b) return cost;
    if (b.free[uid] || (b.played === 0 && owns(s, "bent_key"))) return 0;
    return Math.max(0, cost - (b.playedThisTurn === 0 ? power(s, "master_key") : 0));
  }
  function amount(base, from, to, s) {
    var n = base + (from.terms.muscle || 0);
    if (s && from === s.hero) n -= held(s, "nagging_doubt").length * 2;
    if (to && to.terms.cracked) n *= 1.5;
    if (from.terms.shaken) n *= 0.75;
    return to && to.terms.unseen ? 0 : Math.max(0, Math.floor(n));
  }
  function double(s, uid) { return s.battle && CARDS[s.cards[uid].id].type === "attack" && owns(s, "index_card") && s.battle.attacks % 3 === 2 ? 2 : 1; }

  function face(s, uid, target) {
    var card = s.cards[uid], d = CARDS[card.id], f = face1(card), cost = costOf(s, uid), inHand = s.battle && has(s.battle.hand, uid), t = target && foe(s, target), text = "";
    var parts = f.parts.map(function (p) {
      if (p.n === undefined) { text += p.t; return p.term ? { t: p.t, term: p.term } : { t: p.t }; }
      var n = p.n, was = d.base.v[p.key];
      if (inHand && (p.key === "d" || p.key === "e")) n = amount(n, s.hero, t, s) * double(s, uid);
      if (p.key === "g") n += card.grow || 0;
      text += n;
      return { n: n, base: p.n, change: n > p.n || (f === d.better && was !== p.n) ? "up" : n < p.n ? "down" : "" };
    });
    var ready = inHand ? canPlay(s, uid) : yes(), up = f === d.better;
    return { uid: uid, id: card.id, name: f.name, type: d.type, rarity: d.rarity, up: up, canUp: !!d.better && !up, target: d.target, temp: !!card.temp,
      cost: cost, baseCost: f.cost, costChange: cost < f.cost ? "down" : cost > f.cost ? "up" : "", parts: parts, text: text, playable: ready.ok, why: ready.why };
  }
  function faceOf(id, up) { return face({ cards: { x: { uid: "x", id: id, up: !!up } }, keepsakes: [], battle: null }, "x"); }

  function shownMove(s, f) {
    if (f.stunned) return [{ id: "stunned" }];
    var m = FOES[f.id0].moves[f.move], p = { id: m.intent };
    if (m.damage) { p.value = amount(hurts(s, m), f, s.hero); p.hits = m.hits || 1; }
    ["guard", "gain", "applies", "heal"].forEach(function (k) { if (m[k]) p[k] = copy(m[k]); });
    return [p];
  }
  function hurts(s, m) { return m.damage + (lvl(s, 9) ? 1 : 0); }
  function showIntents(c) {
    living(c.s).forEach(function (f) {
      var now = f.next ? shownMove(c.s, f) : [], was = JSON.stringify(f.intent);
      if (JSON.stringify(now) !== was) { f.intent = now; emit(c, "intent", { who: f.id, from: JSON.parse(was), to: copy(now) }); }
    });
  }
  function some(o) { return Object.keys(o).map(function (t) { return o[t] + " " + TERMS[t].name; }).join(", "); }
  function intentWords(p) {
    var out = [];
    if (p.value !== undefined) out.push(p.hits > 1 ? (p.hits === 2 ? S["intent.attack_twice"] : S["intent.attack_times"].replace("{times}", p.hits)).replace("{n}", p.value) : S["intent.attack"].replace("{n}", p.value));
    if (p.guard) out.push("Gains " + p.guard + " Guard.");
    if (p.gain) out.push("Gains " + some(p.gain) + ".");
    if (p.applies) out.push("Applies " + some(p.applies) + " to you.");
    if (p.heal) out.push("Heals " + p.heal + ".");
    return out.length ? out.join(" ") : INTENTS[p.id].tooltip;
  }

  function hit(c, from, to, base, times) {
    var b = c.s.battle, x = who(c, from), y = who(c, to), n = amount(base, x, y, c.s) * (times || 1), stopped = Math.min(y.guard, n), rest = n - stopped;
    if (to === "hero" && rest && !b.lucky && owns(c.s, "lucky_button")) { b.lucky = true; trigger(c, "lucky_button"); n -= rest - Math.floor(rest / 2); rest = Math.floor(rest / 2); }
    var lost = Math.min(y.health, rest);
    emit(c, "hit", { from: from, who: to, amount: n, stopped: stopped, lost: lost, over: rest - lost });
    if (stopped) { if (to === "hero") b.old = Math.max(0, b.old - stopped); set(c, "guard", to, "guard", y.guard - stopped, { reason: "hit" }); }
    hurt(c, to, lost, "hit", x.id0, n);
    if (to === "hero" && !x.dead) { var pins = power(c.s, "thick_skin"); if (pins) { emit(c, "powerWorks", { id: "thick_skin" }); hurt(c, from, pins, "spikes"); } }
  }
  function hurt(c, id, n, reason, by, blow) {
    var o = who(c, id), lost = Math.min(o.health, n);
    if (lost) set(c, "health", id, "health", o.health - lost, { reason: reason });
    if (id === "hero") {
      if (lost && c.s.battle) c.s.battle.hurt += lost;
      if (o.health === 0 && !c.sim && c.s.battle && !c.s.battle.killer) c.s.battle.killer = { id: by || null, amount: blow || lost };
    } else if (o.health > 0) {
      (FOES[o.id0].phases || []).forEach(function (m) {
        if (o.health <= m && o.health + lost > m) { emit(c, "phase", { who: id, mark: m }); o.stunned = true; term(c, id, "muscle", -(o.terms.muscle || 0)); showIntents(c); }
      });
    } else if (o.health === 0 && !o.dead) {
      gone(c, o);
      living(c.s).forEach(function (f) { if (f.leader === id) gone(c, f); });
    }
  }
  function gone(c, o) { o.dead = true; o.guard = 0; o.terms = {}; o.intent = []; emit(c, "foeGone", { who: o.id }); }
  function draw(c, n) {
    var b = c.s.battle, full = 0;
    for (; n > 0; n--) {
      if (!b.draw.length) {
        if (!b.discard.length) { emit(c, "notice", { id: "noCards", text: "No cards left to draw." }); break; }
        b.draw = shuffle(c.s, b.discard); b.discard = [];
        emit(c, "reshuffle", { cards: b.draw.slice() });
      }
      var top = b.draw[b.draw.length - 1], room = b.hand.length < HAND_LIMIT;
      if (!room) full++;
      move(c, top, "draw", room ? "hand" : "discard", room ? "draw" : "handFull");
      if (room && c.s.cards[top].id === "overdue_notice" && !owns(c.s, "diving_bell")) coins(c, -Math.min(c.s.coins, worth(c.s.cards[top]).p), "curse");
    }
    if (full) emit(c, "notice", { id: "handFull", text: "Hand is full (" + HAND_LIMIT + "). " + plural(full, "card") + " went to discard." });
  }
  function addFoe(c, id, leader) {
    var s = c.s, b = s.battle, d = FOES[id], hp = d.health;
    if ((d.hard && lvl(s, 4)) || (d.boss && lvl(s, 8))) hp = Math.round(hp * 1.1);
    var f = { id: "e" + (b.foes.length + 1), id0: id, name: d.name, health: hp, max: hp, guard: mod(s, "heavy_water") ? 5 : 0, terms: {}, fresh: {}, dead: false,
      move: d.boss || d.hard ? 0 : between(s, 0, d.moves.length - 1), next: true, intent: [], leader: leader || null };
    b.foes.push(f);
    return f;
  }
  function startBattle(c, group, foes) {                                          // foes: ids, when a place is to hold certain enemies
    var s = c.s, b, first;
    s.hero.guard = 0; s.hero.focus = 0; s.hero.terms = {}; s.hero.fresh = {};
    b = s.battle = { turn: 0, foes: [], draw: shuffle(s, s.deck.slice()), hand: [], playing: [], discard: [], spent: [], powers: [], free: {}, left: {},
      played: 0, playedThisTurn: 0, skills: 0, attacks: 0, hurt: 0, old: 0, lucky: false, killer: null, group: group };
    first = b.draw.filter(function (uid) { return has(CARDS[s.cards[uid].id].keywords, "starts_in_hand"); });
    b.draw = b.draw.filter(function (uid) { return !has(first, uid); }).concat(first);
    (foes || pick(s, GROUPS[group])).forEach(function (id) { addFoe(c, id); });
    goScreen(c, "battle");
    emit(c, "battle", { group: group, foes: copy(b.foes), draw: b.draw.slice() });
    showIntents(c);
    if (owns(s, "tin_whistle")) { trigger(c, "tin_whistle"); b.foes.forEach(function (f) { term(c, f.id, "shaken", 1); }); }
    heroTurn(c);
  }
  function heroTurn(c) {
    var s = c.s, b = s.battle, keep = s.hero.guard, left = s.hero.focus, first = b.turn === 0;
    b.turn++; b.playedThisTurn = b.skills = b.attacks = 0;
    emit(c, "turn", { side: "hero", turn: b.turn });
    if (!power(s, "long_memory")) keep = owns(s, "night_thermos") ? Math.max(0, keep - b.old) : 0;
    set(c, "guard", "hero", "guard", keep, { reason: "turn" }); b.old = keep;
    if (first && owns(s, "tide_table")) { trigger(c, "tide_table"); guard(c, "hero", 4); }
    set(c, "focus", "hero", "focus", FOCUS + power(s, "overtime") + (owns(s, "dead_line") ? 1 : 0) + (owns(s, "stopped_watch") ? Math.min(2, left) : 0), { reason: "turn" });
    var pry = power(s, "pry_open"), porter = power(s, "night_porter"), cat = helpers(s, "archive_cat"), diver = power(s, "retired_diver"), more = power(s, "night_shift");
    if (pry) living(s).forEach(function (f) { set(c, "guard", f.id, "guard", Math.max(0, f.guard - pry), { reason: "power" }); });
    if (porter) { emit(c, "powerWorks", { id: "night_porter" }); guard(c, "hero", porter); }
    cat.forEach(function (uid) { var l = living(s); if (l.length) { emit(c, "powerWorks", { id: "archive_cat" }); allyHit(c, pick(s, l).id, worth(s.cards[uid]).p); } });
    if (diver) { emit(c, "powerWorks", { id: "retired_diver" }); living(s).forEach(function (f) { if (!f.dead) allyHit(c, f.id, diver); }); }
    if (!living(s).length) return winBattle(c);
    helpers(s, "dock_boy").forEach(function (uid) { more += worth(s.cards[uid]).p; if (--b.left[uid] <= 0) move(c, uid, "powers", "spent", "played"); });
    if (first && owns(s, "shift_bell")) { trigger(c, "shift_bell"); more += 2; }
    if (first && mod(s, "leaky_roof")) more--;
    if (s.hero.terms.soaked) more--;
    var kept = b.hand.length;                                                    // cards you kept count toward the five
    draw(c, Math.max(0, DRAW - kept) + more);
  }
  function allyHit(c, id, n) {
    var f = who(c, id), stopped = Math.min(f.guard, n), lost = Math.min(f.health, n - stopped);
    emit(c, "hit", { from: "ally", who: id, amount: n, stopped: stopped, lost: lost, over: n - stopped - lost });
    if (stopped) set(c, "guard", id, "guard", f.guard - stopped, { reason: "hit" });
    hurt(c, id, lost, "hit");
  }
  function tick(c, id) {
    var o = who(c, id);
    FADING.forEach(function (t) { if (o.terms[t]) { if (o.fresh[t]) delete o.fresh[t]; else term(c, id, t, -1); } });
  }
  function foesTurn(c) {
    var s = c.s;
    emit(c, "turn", { side: "foes", turn: s.battle.turn });
    c.foesActing = true;
    living(s).forEach(function (f) {
      var m = FOES[f.id0].moves[f.move], i;
      if (f.dead || (s.hero.health === 0 && !c.sim)) return;
      emit(c, "foeActs", { who: f.id, intent: copy(f.intent) });
      set(c, "guard", f.id, "guard", 0, { reason: "turn" });
      if (!f.stunned) {
        for (i = 0; i < (m.damage ? m.hits || 1 : 0) && (s.hero.health > 0 || c.sim) && !f.dead; i++) hit(c, f.id, "hero", hurts(s, m));
        if (f.dead || (s.hero.health === 0 && !c.sim)) return;
        if (m.guard) guard(c, f.id, m.guard);
        Object.keys(m.gain || {}).forEach(function (t) { term(c, f.id, t, m.gain[t]); });
        Object.keys(m.applies || {}).forEach(function (t) { term(c, "hero", t, m.applies[t]); });
        if (m.heal) set(c, "health", f.id, "health", Math.min(f.max, f.health + m.heal), { reason: "heal" });
        if (m.intent === "summon" && living(s).length < 3 && !c.sim) { var h = addFoe(c, HELPER, f.id); h.next = false; h.terms.helper = 1; emit(c, "foeJoins", { foe: copy(h), who: f.id }); }
      }
      f.next = false; showIntents(c);
      if (f.terms.inked) { emit(c, "inkWorks", { who: f.id }); hurt(c, f.id, f.terms.inked, "inked"); }
    });
    c.foesActing = false;
  }
  function closing(c) {                                                          // what your own side does when you end the turn
    var s = c.s, b = s.battle, boots = power(s, "good_boots"), seals = 0;
    if (boots) { emit(c, "powerWorks", { id: "good_boots" }); guard(c, "hero", boots); }
    if (!b.hand.length && owns(s, "paperweight")) { trigger(c, "paperweight"); guard(c, "hero", 8); }
    [["splinter", b.hand.filter(function (u) { return s.cards[u].id === "splinter"; })], ["red_tape", held(s, "red_tape")]].forEach(function (x) {
      x[1].forEach(function (uid) { hurt(c, "hero", worth(s.cards[uid]).p, x[0]); });
    });
    b.hand.forEach(function (uid) { if (face1(s.cards[uid]).kept) { seals++; if (worth(s.cards[uid]).r) s.cards[uid].grow = (s.cards[uid].grow || 0) + worth(s.cards[uid]).r; } });
    if (seals && owns(s, "wax_seal")) { trigger(c, "wax_seal"); guard(c, "hero", 2 * seals); }
  }
  function endTurn(c) {
    var s = c.s, b = s.battle;
    closing(c);
    if (s.hero.health === 0) return finish(c, false);
    b.hand.slice().forEach(function (uid) { var f = face1(s.cards[uid]); if (!f.kept) move(c, uid, "hand", f.fades ? "spent" : "discard", "turnEnd"); });
    b.free = {};
    if (!owns(s, "stopped_watch")) set(c, "focus", "hero", "focus", 0, { reason: "turn" });
    foesTurn(c);
    if (s.hero.health === 0) return finish(c, false);
    if (!living(s).length) return winBattle(c);
    if (s.hero.terms.inked) { hurt(c, "hero", s.hero.terms.inked, "inked"); if (s.hero.health === 0) return finish(c, false); }
    tick(c, "hero");
    living(s).forEach(function (f) { tick(c, f.id); });
    living(s).forEach(function (f) { if (f.next === false || f.stunned) f.move = (f.move + 1) % FOES[f.id0].moves.length; f.stunned = false; f.next = true; });
    showIntents(c);
    heroTurn(c);
  }

  function canPlay(s, uid) {
    var id = s.cards[uid].id, cost = costOf(s, uid), b = s.battle;
    if (cost === null) return no(CARDS[id].name + " cannot be played.");
    if (cost !== "X" && cost > s.hero.focus) return no("Needs " + cost + " Focus. You have " + s.hero.focus + ".");
    if (cost === "X" && !s.hero.focus) return no("Needs at least 1 Focus.");
    if (id === "reading_glasses" && !b.draw.length) return no("The draw pile is empty.");
    if ((id === "long_reach" || id === "refile") && !b.discard.length) return no("The discard pile is empty.");
    if (id === "cross_reference" && b.hand.length < 2) return no("There is no other card to copy.");
    return yes();
  }
  function play(c, uid, target) {
    var s = c.s, b = s.battle, card = s.cards[uid], d = CARDS[card.id], cost = costOf(s, uid), first = b.played === 0, times = double(s, uid);
    if (cost === "X") cost = s.hero.focus;
    if (first && owns(s, "bent_key") && face1(card).cost) trigger(c, "bent_key");
    if (times > 1) trigger(c, "index_card");
    move(c, uid, "hand", "playing", "play");
    set(c, "focus", "hero", "focus", s.hero.focus - cost, { reason: "play" });
    b.played++; b.playedThisTurn++; delete b.free[uid];
    if (d.type === "skill") b.skills++;
    emit(c, "played", { card: uid, id: card.id, target: target || null, cost: cost });
    if (first && owns(s, "bent_key") || b.playedThisTurn === 1 && power(s, "master_key")) emit(c, "costs", {});      // cards in hand show their own cost again
    run(c, uid, target || null, { times: times, x: cost }, 0);
  }
  function run(c, uid, target, how, i) {
    var s = c.s, b = s.battle, card = s.cards[uid], d = CARDS[card.id], f = face1(card), v = f.v, t = target && foe(s, target), struck = {}, ending = false;
    function strike(id, base) { if (foe(s, id).dead) return; struck[id] = 1; hit(c, "hero", id, base, how.times); }
    function all(fn) { living(s).forEach(function (x) { if (!x.dead) fn(x); }); }
    function ink(id, n) { term(c, id, "inked", n + (owns(s, "fountain_pen") ? 1 : 0)); }
    for (; i < d.fx.length; i++) {
      var fx = d.fx[i], n, from;
      if (fx === "hit") strike(target, v.d);
      else if (fx === "ambush") strike(target, t.health === t.max ? v.e : v.d);
      else if (fx === "hitGuard") strike(target, s.hero.guard);
      else if (fx === "hitX") for (n = 0; n < how.x; n++) strike(target, v.d);
      else if (fx === "hitRandom") for (n = 0; n < v.t && living(s).length; n++) strike(pick(s, living(s)).id, v.d);
      else if (fx === "hitAll") all(function (x) { strike(x.id, v.d); });
      else if (fx === "focusIfDead") { if (t.dead) set(c, "focus", "hero", "focus", s.hero.focus + v.f, { reason: "card" }); }
      else if (fx === "guard") guard(c, "hero", v.g + (card.grow || 0));
      else if (fx === "ink") ink(target, v.k);
      else if (fx === "crack") term(c, target, "cracked", v.c);
      else if (fx === "crackAll") all(function (x) { term(c, x.id, "cracked", v.c); });
      else if (fx === "shake") term(c, target, "shaken", v.s);
      else if (fx === "shakeAll") all(function (x) { term(c, x.id, "shaken", v.s); });
      else if (fx === "muscle") term(c, "hero", "muscle", v.p);
      else if (fx === "hide") term(c, "hero", "unseen", 1);
      else if (fx === "coins") coins(c, v.m, "card");
      else if (fx === "focus") set(c, "focus", "hero", "focus", s.hero.focus + v.f, { reason: "card" });
      else if (fx === "draw") { if (living(s).length) draw(c, v.n); }
      else if (fx === "endTurn") ending = true;
      else if (fx === "refresh") { n = b.hand.length + v.n; b.hand.slice().forEach(function (u) { move(c, u, "hand", "discard", "discard"); }); draw(c, n); }
      else if (fx === "fetchAttack") {
        b.draw.slice().reverse().filter(function (u) { return CARDS[s.cards[u].id].type === "attack"; }).slice(0, v.n).forEach(function (u) {
          if (b.hand.length < HAND_LIMIT) { move(c, u, "draw", "hand", "draw"); b.free[u] = true; }
        });
        emit(c, "costs", {});
      } else {                                                                   // look, fetch, refile, copy: the player chooses
        from = fx === "look" ? b.draw.slice(-v.k).reverse() : fx === "copy" ? b.hand.slice() : b.discard.slice().reverse();
        var room = HAND_LIMIT - b.hand.length, top = fx === "refile" && f !== d.better;
        n = Math.min(from.length, v.n, top ? 1 : Math.max(1, room));
        if (n && living(s).length) {
          openChoice(c, { kind: top ? "top" : fx === "refile" ? "fetch" : fx, title: fx === "copy" ? "Choose 1 card to copy" : top ? "Choose 1 card for the top of your draw pile" : n > 1 ? "Take up to " + n + " cards into your hand" : S["choose.add_to_hand"],
            cards: from, min: 1, max: n, cancel: false, resume: { card: uid, target: target, how: how, at: i + 1 } });
          return;
        }
      }
    }
    var pen = d.type === "attack" ? power(s, "leaky_pen") : 0;
    if (pen) Object.keys(struck).forEach(function (id) { if (!foe(s, id).dead) ink(id, pen); });
    if (d.type === "attack") b.attacks++;
    if (card.grow) delete card.grow;
    if (card.id === "dock_boy") b.left[uid] = v.t;
    move(c, uid, "playing", d.type === "power" || d.type === "ally" ? "powers" : f.spent || card.fleeting ? "spent" : "discard", "played");
    if (b.playedThisTurn === 3) living(s).forEach(function (x) { if (x.id0 === "filing_clerk") { emit(c, "bossRule", { who: x.id }); term(c, x.id, "muscle", 1); } });
    helpers(s, "index_system").forEach(function (u) {
      var better = face1(s.cards[u]) === CARDS.index_system.better;
      if (u !== uid && living(s).length && (better ? d.type === "skill" && b.skills % 2 === 0 : b.playedThisTurn % 3 === 0)) { emit(c, "powerWorks", { id: "index_system" }); draw(c, worth(s.cards[u]).p); }
    });
    showIntents(c);
    if (!living(s).length) winBattle(c); else if (ending) endTurn(c);
  }
  function endBattle(c) {
    var s = c.s;
    Object.keys(s.cards).forEach(function (uid) { if (s.cards[uid].temp) delete s.cards[uid]; else { delete s.cards[uid].boost; delete s.cards[uid].grow; } });
    s.battle = null; s.hero.guard = 0; s.hero.focus = 0; s.hero.terms = {}; s.hero.fresh = {};
    emit(c, "battleOver", {});
  }
  function winBattle(c) {
    var s = c.s, b = s.battle, group = b.group;
    s.tally.battles++;
    if (group === "hard") s.tally.hard++;
    if (!b.hurt) s.tally.clean++;
    emit(c, "battleWon", { group: group, turns: b.turn, hurt: b.hurt });
    var back = owns(s, "moth_jar") ? Math.min(12, b.hurt) : 0;
    endBattle(c);
    if (back) { trigger(c, "moth_jar"); heal(c, back); }
    if (group === "boss") {
      s.tally.boss++; heal(c, s.hero.max);
      if (owns(s, "deposit_slip")) { trigger(c, "deposit_slip"); coins(c, 40, "keepsake"); }
      s.cleared = { offer: BOSS_FINDS.filter(function (k) { return !owns(s, k); }) };
      return goScreen(c, "cleared");
    }
    var pay = (group === "hard" ? between(s, 30, 38) : between(s, 14, 22)) + (owns(s, "ticket_stub") ? 3 : 0) + (group === "hard" && owns(s, "tall_boots") ? 25 : 0), rows = [{ kind: "coins", value: pay }];
    if (!mod(s, "no_tonics") && roll(s) < (lvl(s, 1) ? 0.4 : 0.5)) rows.push({ kind: "tonic", id: pick(s, Object.keys(TONICS)) });
    if (group === "hard") rows.push(keepsakeRow(s));
    rows.push({ kind: "cards", cards: offer(s, owns(s, "ledger_page") ? 4 : 3, group === "hard") });
    openReward(c, group, rows);
  }
  function keepsakeRow(s) { var id = wantKeepsake(s); return id ? { kind: "keepsake", id: id } : { kind: "coins", value: 40 }; }
  function offer(s, n, better) {
    var out = [];
    while (out.length < n) {
      var id = pick(s, POOL[weighted(s, better ? [["common", 35], ["uncommon", 45], ["rare", 20]] : [["common", 58], ["uncommon", 34], ["rare", 8]])]);
      if (!out.some(function (x) { return x.id === id; })) out.push({ id: id, up: roll(s) < (better ? 0.3 : 0.18) * (lvl(s, 3) ? 0.5 : 1) });
    }
    return out;
  }
  function openReward(c, from, rows) {
    rows.forEach(function (r) { r.taken = false; });
    c.s.reward = { from: from, rows: rows, open: null };
    goScreen(c, "reward");
    emit(c, "reward", { from: from, rows: copy(rows) });
  }

  function openChoice(c, choice) {
    choice.chosen = [];
    c.s.choice = choice;
    emit(c, "choice", { kind: choice.kind, title: choice.title, cards: choice.cards.slice(), min: choice.min, max: choice.max });
  }
  function deckChoice(c, kind, pay, n) {
    var many = c.s.deck.filter(function (uid) { return CARDS[c.s.cards[uid].id].better && !c.s.cards[uid].up; }).length;
    n = kind === "upgrade" ? Math.min(n || 1, many) : 1;
    openChoice(c, { kind: kind, title: kind === "remove" ? S["choose.remove"] : n > 1 ? "Choose " + n + " cards to upgrade" : S["choose.upgrade"], cards: c.s.deck.slice(), min: n, max: n, cancel: true, pay: pay });
  }
  function canUpgrade(s) { return s.deck.some(function (uid) { return CARDS[s.cards[uid].id].better && !s.cards[uid].up; }) ? yes() : no(S["choose.all_upgraded"]); }
  function canRemove(s) { return s.deck.length > 5 ? yes() : no("Your deck cannot go below 5 cards."); }
  function closeChoice(c) {
    var s = c.s, ch = s.choice, b = s.battle;
    s.choice = null;
    emit(c, "choiceDone", { kind: ch.kind, cards: ch.chosen.slice() });
    ch.chosen.forEach(function (uid) {
      if (ch.kind === "look") move(c, uid, "draw", b.hand.length < HAND_LIMIT ? "hand" : "discard", "take");
      else if (ch.kind === "fetch") move(c, uid, "discard", "hand", "take");
      else if (ch.kind === "top") move(c, uid, "discard", "draw", "take");
      else if (ch.kind === "copy") {
        var twin = newCard(s, s.cards[uid].id, s.cards[uid].up); s.cards[twin].temp = s.cards[twin].fleeting = true;
        var to = b.hand.length < HAND_LIMIT ? "hand" : "discard"; b[to].push(twin); emit(c, "cardMade", { card: twin, id: s.cards[twin].id, to: to, who: "hero" });
      }
      else if (ch.kind === "upgrade") { s.cards[uid].up = true; emit(c, "upgrade", { card: uid, id: s.cards[uid].id }); }
      else { s.deck.splice(s.deck.indexOf(uid), 1); emit(c, "deckRemove", { card: uid, id: s.cards[uid].id }); delete s.cards[uid]; }
    });
    if (ch.resume) return run(c, ch.resume.card, ch.resume.target, ch.resume.how, ch.resume.at);
    var pay = ch.pay;                                                                // paid only once the card is chosen
    if (pay.where === "rest") { s.rest.done = "improve"; emit(c, "restDone", { how: "improve" }); }
    if (pay.where === "shop") { coins(c, -s.shop.removal.price, "shop"); s.shop.removal.sold = true; s.removals++; emit(c, "sold", { item: "removal" }); }
    if (pay.where === "event") settle(c, pay.option);
    if (pay.where === "gift") goScreen(c, "map");
  }

  function enter(c, id) {
    var s = c.s, n = s.map.nodes[id], from = s.map.at, kind = n.kind;
    s.map.at = id; s.map.walked.push(id); s.floor = n.row + 1;
    emit(c, "walk", { from: from, to: id, floor: s.floor });
    if (kind === "unknown") { kind = n.is = n.is || weighted(s, ODDS); emit(c, "unknown", { is: kind }); }
    if (kind === "fight") startBattle(c, n.row < 3 ? "easy" : "fight", n.foes);
    else if (kind === "hard" || kind === "boss") startBattle(c, kind, n.foes);
    else if (kind === "strongbox") openReward(c, "strongbox", [keepsakeRow(s), { kind: "coins", value: between(s, 20, 30) }]);
    else if (kind === "rest") { s.rest = { done: null, heal: Math.floor(s.hero.max * REST_PART) + (owns(s, "camp_stove") ? 10 : 0) - (lvl(s, 7) ? 5 : 0) }; goScreen(c, "rest"); }
    else if (kind === "shop") openShop(c);
    else { s.event = { id: pick(s, Object.keys(EVENTS)), done: null, text: "" }; goScreen(c, "event"); }
  }
  function openShop(c) {
    var s = c.s, price = { common: 48, uncommon: 72, rare: 140, special: 140 }, sale = between(s, 0, 4), k = wantKeepsake(s), bottles = shuffle(s, Object.keys(TONICS)).slice(0, 2);
    function ask(n) { return Math.round((n + between(s, -4, 4)) * (lvl(s, 5) ? 1.1 : 1) * (owns(s, "brass_scales") ? 0.85 : 1)); }
    s.shop = {
      cards: offer(s, 5, true).map(function (x, i) {
        var p = ask(price[CARDS[x.id].rarity] + (x.up ? 14 : 0));
        return { id: x.id, up: x.up, price: i === sale ? Math.floor(p / 2) : p, was: i === sale ? p : null, sold: false };
      }),
      keepsake: k ? { id: k, price: ask({ common: 110, uncommon: 144, rare: 190 }[KEEPSAKES[k].rarity]), sold: false } : null,
      tonics: mod(s, "no_tonics") ? [] : bottles.map(function (id) { return { id: id, price: ask(46), sold: false }; }),
      removal: { price: Math.round((75 + 25 * s.removals) * (owns(s, "brass_scales") ? 0.85 : 1)), sold: false }
    };
    goScreen(c, "shop");
  }
  function goods(s, a) { return a.item === "card" ? s.shop.cards[a.index] : a.item === "tonic" ? s.shop.tonics[a.index] : s.shop[a.item]; }
  function settle(c, i) {
    var s = c.s, o = EVENTS[s.event.id].options[i], text = o.result, pay = o.cost, get = o.gain;
    if (pay.coins) coins(c, -pay.coins, "event");
    if (pay.tonic) dropTonic(c, s.tonics.findIndex(Boolean), "given");
    if (pay.health) set(c, "health", "hero", "health", s.hero.health - pay.health, { reason: "event" });
    if (pay.add_random_cards) offer(s, pay.add_random_cards).forEach(function (x) { addToDeck(c, x.id, false); });
    if (pay.risk && roll(s) * 100 < pay.risk.chance) set(c, "health", "hero", "health", s.hero.health - pay.risk.health, { reason: "event" });
    if (get.coins) coins(c, get.coins, "event");
    if (get.health) heal(c, get.health);
    if (get.max_health) raise(c, get.max_health);
    if (get.reveal_map) Object.keys(s.map.nodes).forEach(function (id) { var n = s.map.nodes[id]; if (n.kind === "unknown" && !has(s.map.walked, id)) { n.is = weighted(s, ODDS); if (n.is !== "event") n.kind = n.is; } });
    if (get.keepsake) addKeepsake(c, get.keepsake === "random" ? wantKeepsake(s) : get.keepsake === "random_rare" ? wantKeepsake(s, true) : owns(s, get.keepsake) ? wantKeepsake(s) : get.keepsake);
    s.event.done = i; s.event.text = text;
    emit(c, "eventDone", { option: i, text: text });
  }
  function leave(c) {
    var s = c.s;
    s.reward = s.shop = s.rest = s.event = null;
    goScreen(c, "map");
  }
  function finish(c, won, gaveUp) {
    var s = c.s, k = s.battle && s.battle.killer, t = s.tally, by = k && k.id ? FOES[k.id].name : null;
    if (s.battle) endBattle(c);
    s.choice = null; s.reward = s.shop = s.rest = s.event = s.cleared = null;
    var lines = [["floors", s.floor, 5], ["hard_fights", t.hard, 25], ["bosses", t.boss, 100], ["untouched", t.clean, 25]]
      .map(function (x) { return { key: x[0], name: S["sum." + x[0] + (x[1] === 1 ? ".one" : "")], count: x[1], points: x[1] * x[2] }; }).filter(function (x) { return x.count; });
    s.result = { won: won, gaveUp: !!gaveUp, floor: s.floor, killer: k ? k.id : null, blow: k ? k.amount : 0, lines: lines,
      total: lines.reduce(function (n, x) { return n + x.points; }, 0),
      text: won ? S["end.victory"] : gaveUp ? "The Locksmith turned back on floor " + s.floor + "." : S["end.fell"].replace("{hero}", HERO.name).replace("{n}", s.floor) + (by ? " " + S["end.killed_by"].replace("{enemy}", by).replace("{n}", k.amount) + "." : "") };
    goScreen(c, "end");
    emit(c, "runOver", { result: copy(s.result) });
  }

  function check(s, a) {
    var b = s.battle, i, o;
    if (!a || !a.type) return no("Nothing chosen.");
    if (s.screen === "end") return no("This run is over.");
    if (a.type === "giveUp") return yes();
    if (s.choice) {
      var ch = s.choice;
      if (a.type === "choose") {
        if (!has(ch.cards, a.card)) return no("That card is not one of the choices.");
        if (ch.kind === "upgrade" && s.cards[a.card].up) return no("Already upgraded.");
        if (ch.kind === "upgrade" && !CARDS[s.cards[a.card].id].better) return no(S["card.no_upgrade"] + ".");
        if (ch.max > 1 && ch.chosen.length >= ch.max && !has(ch.chosen, a.card)) return no("You have already chosen " + ch.max + ".");
        return yes();
      }
      if (a.type === "confirm") return ch.chosen.length >= ch.min ? yes() : no("Choose " + plural(ch.min - ch.chosen.length, "more card").replace("1 more card", "1 card") + ".");
      if (a.type === "cancel") return ch.cancel ? yes() : no("This card has been played: you must choose.");
      return no("Finish choosing first.");
    }
    switch (a.type) {
      case "play":
        if (!b) return no("Cards are played in battle.");
        if (!has(b.hand, a.card)) return no("That card is not in your hand.");
        o = canPlay(s, a.card);
        if (!o.ok || CARDS[s.cards[a.card].id].target !== "enemy") return o;
        return checkTarget(s, a.target);
      case "endTurn": return b ? yes() : no("There is no battle.");
      case "useTonic": case "dropTonic":
        o = TONICS[s.tonics[a.slot]];
        if (!o) return no("This slot is empty.");
        if (a.type === "dropTonic") return yes();
        if (o.battleOnly && !b) return no("Only in battle.");
        if (s.tonics[a.slot] === "cod_liver_oil" && s.hero.health === s.hero.max) return no(S["rest.full"] + ".");
        return o.target === "enemy" ? checkTarget(s, a.target) : yes();
      case "go":
        if (s.screen !== "map") return no("Finish here first.");
        if (!s.map.nodes[a.place]) return no("There is no such place.");
        i = placeState(s, a.place);
        return i === "reachable" ? yes() : no(i === "current" ? "You are here." : i === "visited" ? "You have already been there." : i === "ahead" ? "Too far. Go one place at a time." : "No path leads there any more.");
      case "take":
        o = s.screen === "reward" && s.reward.rows[a.row];
        if (!o) return no("There is nothing to take.");
        if (o.taken) return no("Already taken.");
        if (o.kind === "tonic" && !has(s.tonics, null)) return no("Your tonic slots are full. Use or throw one away first.");
        return yes();
      case "takeCard": return s.screen !== "cards" ? no("There are no cards to take.") : s.reward.rows[s.reward.open].cards[a.index] ? yes() : no("There is no such card.");
      case "skipCards": case "back": return s.screen === "cards" ? yes() : no("There are no cards to take.");
      case "buy":
        if (s.screen !== "shop") return no("There is no shop here.");
        o = goods(s, a);
        if (!o) return no("Nothing on this shelf.");
        if (o.sold) return no(a.item === "removal" ? "Only once per visit." : "Sold.");
        if (o.price > s.coins) return no("Costs " + o.price + " coins. You have " + s.coins + ".");
        if (a.item === "tonic" && !has(s.tonics, null)) return no("Your tonic slots are full. Use or throw one away first.");
        return a.item === "removal" ? canRemove(s) : yes();
      case "rest": case "improve":
        if (s.screen !== "rest") return no("This is no place to rest.");
        if (s.rest.done) return no("You have rested here already.");
        if (a.type === "improve") return canUpgrade(s);
        if (owns(s, "dead_line")) return no("The Dead Line keeps ringing. You cannot rest.");
        return s.hero.health < s.hero.max ? yes() : no(S["rest.full"] + ".");
      case "option":
        o = s.screen === "event" && EVENTS[s.event.id].options[a.index];
        if (!o) return no("There is nothing to decide.");
        if (s.event.done !== null) return no("You have already decided.");
        i = o.needs;
        if (i.coins > s.coins || i.health > s.hero.health || (i.tonic && !s.tonics.some(Boolean))) return no(o.blocked_reason + ".");
        return o.gain.upgrade_card ? canUpgrade(s) : o.gain.remove_card ? canRemove(s) : yes();
      case "gift":
        o = s.screen === "gift" && GIFTS[a.index];
        return !o ? no("There is nothing to take.") : o.skip && !s.wins ? no(o.blocked + ".") : yes();
      case "keep":
        return s.screen !== "cleared" ? no("There is nothing to take.") : a.index === null || s.cleared.offer[a.index] ? yes() : no("There is no such keepsake.");
      case "leave":
        if (s.screen === "event") return s.event.done !== null ? yes() : no("Decide first.");
        return has(["reward", "shop", "rest"], s.screen) ? yes() : no("You cannot leave now.");
      case "choose": case "confirm": case "cancel": return no("There is nothing to choose.");
    }
    return no("Unknown action: " + a.type + ".");
  }
  function checkTarget(s, id) {
    if (!id) return no("Choose an enemy.");
    var f = foe(s, id);
    return !f ? no("There is no such enemy.") : f.dead ? no("That enemy is already down.") : yes();
  }

  function step(state, a) {
    var may = check(state, a);
    if (!may.ok) return { ok: false, why: may.why, state: state, events: [] };
    var c = { s: light(state), ev: [] }, s = c.s, o;
    if (/go|gift|option/.test(a.type)) s.map = copy(s.map);
    s.steps++;
    switch (a.type) {
      case "play": play(c, a.card, a.target); break;
      case "endTurn": endTurn(c); break;
      case "dropTonic": dropTonic(c, a.slot, "thrown"); break;
      case "useTonic":
        useTonic(c, dropTonic(c, a.slot, "used"), a.target);
        break;
      case "gift":
        o = GIFTS[a.index];
        if (o.upgrade) { deckChoice(c, "upgrade", { where: "gift" }, o.upgrade); break; }
        if (o.coins) coins(c, o.coins, "gift");
        if (o.health) set(c, "health", "hero", "health", s.hero.health - o.health, { reason: "event" });
        if (o.keepsake) addKeepsake(c, wantKeepsake(s, true));
        if (o.skip) { s.map.at = s.map.rows[0][0]; s.map.walked = [s.map.at]; o = s.map.nodes[s.map.at].next[0]; s.map.walked.push(o); emit(c, "walk", { from: null, to: o, floor: 2 }); s.map.at = o; s.floor = 2; }
        goScreen(c, "map"); break;
      case "keep":
        if (a.index !== null) addKeepsake(c, s.cleared.offer[a.index]);
        finish(c, true); break;
      case "go": enter(c, a.place); break;
      case "take":
        o = s.reward.rows[a.row];
        if (o.kind === "cards") { s.reward.open = a.row; goScreen(c, "cards"); break; }
        o.taken = true;
        emit(c, "taken", { row: a.row });
        if (o.kind === "coins") coins(c, o.value, "reward"); else if (o.kind === "tonic") addTonic(c, o.id); else addKeepsake(c, o.id);
        break;
      case "takeCard": case "skipCards": case "back":
        o = s.reward.rows[s.reward.open];
        if (a.type !== "back") { o.taken = true; emit(c, "taken", { row: s.reward.open }); }
        if (a.type === "takeCard") addToDeck(c, o.cards[a.index].id, o.cards[a.index].up);
        if (a.type === "skipCards") coins(c, SKIP_COINS, "skip");
        s.reward.open = null; goScreen(c, "reward"); break;
      case "buy":
        if (a.item === "removal") { deckChoice(c, "remove", { where: "shop" }); break; }
        o = goods(s, a); o.sold = true;
        coins(c, -o.price, "shop"); emit(c, "sold", { item: a.item, index: a.index === undefined ? null : a.index });
        if (a.item === "card") addToDeck(c, o.id, o.up); else if (a.item === "tonic") addTonic(c, o.id); else addKeepsake(c, o.id);
        break;
      case "rest": heal(c, s.rest.heal); s.rest.done = "rest"; emit(c, "restDone", { how: "rest" }); break;
      case "improve": deckChoice(c, "upgrade", { where: "rest" }); break;
      case "option":
        o = EVENTS[s.event.id].options[a.index].gain;
        if (o.upgrade_card || o.remove_card) deckChoice(c, o.upgrade_card ? "upgrade" : "remove", { where: "event", option: a.index }); else settle(c, a.index);
        break;
      case "leave": leave(c); break;
      case "choose":
        o = s.choice.chosen;
        if (has(o, a.card)) o.splice(o.indexOf(a.card), 1); else { if (s.choice.max === 1) o.length = 0; o.push(a.card); }
        emit(c, "chosen", { cards: o.slice() }); break;
      case "confirm": closeChoice(c); break;
      case "cancel": s.choice = null; emit(c, "choiceDone", { kind: "cancel", cards: [] }); break;
      case "giveUp": finish(c, false, true); break;
    }
    return { ok: true, why: "", state: s, events: c.ev };
  }

  function useTonic(c, id, target) {
    var s = c.s, n = TONICS[id].n, b = s.battle;
    if (id === "red_cordial") allyHit(c, target, n);
    else if (id === "lamp_oil") living(s).forEach(function (f) { if (!f.dead) allyHit(c, f.id, n); });
    else if (id === "smelling_salts") draw(c, n);
    else if (id === "clear_tonic") guard(c, "hero", n);
    else if (id === "dock_rum") term(c, "hero", "muscle", n);
    else if (id === "black_coffee") set(c, "focus", "hero", "focus", s.hero.focus + n, { reason: "tonic" });
    else if (id === "cod_liver_oil") heal(c, n);
    else if (id === "vinegar") term(c, target, "cracked", n);
    else if (id === "cough_syrup") term(c, target, "shaken", n);
    else if (id === "invisible_ink") term(c, target, "inked", n + (owns(s, "fountain_pen") ? 1 : 0));
    else if (id === "glue_pot") { foe(s, target).stunned = true; showIntents(c); }
    else if (id === "bitter_drops") { b.hand.forEach(function (uid) { if (CARDS[s.cards[uid].id].better && !s.cards[uid].up) s.cards[uid].boost = true; }); emit(c, "costs", {}); }
    if (owns(s, "lighthouse_postcard") && s.hero.health < s.hero.max) { trigger(c, "lighthouse_postcard"); heal(c, 4); }
    if (b && !living(s).length) winBattle(c);
  }

  function actions(s) {
    var list = [], foes = living(s);
    function add(a, label) { var m = check(s, a); list.push({ action: a, label: label, ok: m.ok, why: m.why }); }
    function aim(a, label, needs) {
      if (needs && foes.length) foes.forEach(function (f) { add(Object.assign({}, a, { target: f.id }), label + " on " + f.name); }); else add(a, label);
    }
    if (s.screen === "end") return list;
    if (s.choice) {
      s.choice.cards.forEach(function (uid) { add({ type: "choose", card: uid }, "Choose " + face(s, uid).name); });
      add({ type: "confirm" }, "Confirm");
      if (s.choice.cancel) add({ type: "cancel" }, "Cancel");
      return list;
    }
    if (s.battle) {
      s.battle.hand.forEach(function (uid) { var f = face(s, uid); aim({ type: "play", card: uid }, "Play " + f.name, f.target === "enemy"); });
      add({ type: "endTurn" }, "End turn");
    } else if (s.screen === "map") Object.keys(s.map.nodes).forEach(function (id) { add({ type: "go", place: id }, "Go to " + PLACES[s.map.nodes[id].kind].name); });
    else if (s.screen === "reward") s.reward.rows.forEach(function (r, i) { add({ type: "take", row: i }, "Take " + r.kind); });
    else if (s.screen === "cards") {
      s.reward.rows[s.reward.open].cards.forEach(function (x, i) { add({ type: "takeCard", index: i }, "Take " + CARDS[x.id].name); });
      add({ type: "skipCards" }, "Skip"); add({ type: "back" }, "Back");
    } else if (s.screen === "shop") {
      s.shop.cards.forEach(function (x, i) { add({ type: "buy", item: "card", index: i }, "Buy " + CARDS[x.id].name); });
      s.shop.tonics.forEach(function (x, i) { add({ type: "buy", item: "tonic", index: i }, "Buy " + TONICS[x.id].name); });
      ["keepsake", "removal"].forEach(function (k) { if (s.shop[k]) add({ type: "buy", item: k }, "Buy " + k); });
    } else if (s.screen === "rest") { add({ type: "rest" }, "Rest"); add({ type: "improve" }, "Improve a card"); }
    else if (s.screen === "event") EVENTS[s.event.id].options.forEach(function (o, i) { add({ type: "option", index: i }, o.text); });
    else if (s.screen === "gift") GIFTS.forEach(function (o, i) { add({ type: "gift", index: i }, o.label); });
    else if (s.screen === "cleared") { s.cleared.offer.forEach(function (k, i) { add({ type: "keep", index: i }, "Take " + KEEPSAKES[k].name); }); add({ type: "keep", index: null }, "Leave all"); }
    if (has(["reward", "shop", "rest", "event"], s.screen)) add({ type: "leave" }, "Move on");
    s.tonics.forEach(function (id, i) {
      if (!id) return;
      aim({ type: "useTonic", slot: i }, "Use " + TONICS[id].name, TONICS[id].target === "enemy");
      add({ type: "dropTonic", slot: i }, "Throw away " + TONICS[id].name);
    });
    return list;
  }

  function forecast(s, a) {
    var r = step(s, a), out = { ok: r.ok, why: r.why, guard: 0, foes: {}, random: false };
    if (a.type === "play" && s.cards[a.card] && has(CARDS[s.cards[a.card].id].fx, "hitRandom")) { out.random = true; return out; }     // nobody knows whom it hits
    var over = false;
    r.events.forEach(function (e) {
      if (e.type === "turn") over = true;                                        // a card may end the turn: what comes after is not its doing
      if (over) return;
      if (e.type === "hit" && e.who !== "hero") {
        var f = out.foes[e.who] || (out.foes[e.who] = { hits: [], stopped: 0, lost: 0, after: foe(s, e.who).health, lethal: false });
        f.hits.push(e.amount); f.stopped += e.stopped; f.lost += e.lost; f.after -= e.lost; f.lethal = f.after === 0;
      }
      if (e.type === "guard" && e.who === "hero" && e.reason === "gain") out.guard += e.to - e.from;
    });
    return out;
  }
  function incoming(s) {
    if (!s.battle) return null;
    var c = { s: light(s), ev: [], sim: true }, total = 0;
    closing(c);
    var g = c.s.hero.guard;
    foesTurn(c);
    if (c.s.hero.terms.inked && living(c.s).length) hurt(c, "hero", c.s.hero.terms.inked, "inked");
    c.ev.forEach(function (e) { if (e.type === "hit" && e.who === "hero") total += e.amount; });
    var after = c.s.hero.health;
    return { total: total, guard: g, lose: s.hero.health - after, after: after, dies: after === 0 };
  }

  function newRun(o) {
    o = typeof o === "object" && o ? o : { seed: o };
    var seed = o.seed === undefined || o.seed === "" ? Math.random().toString(36).slice(2, 8) : o.seed, level = o.level === undefined ? 1 : o.level, mods = o.mods || [];
    var hp = HERO.max_health - (level >= 6 ? 10 : 0) - (has(mods, "thin_coat") ? 10 : 0);
    var s = { version: 2, seed: String(seed), rng: hash(String(seed)), nextId: 0, steps: 0, screen: "gift", floor: 0, coins: HERO.start_coins, level: level, mods: mods.slice(), wins: o.wins || 0, removals: 0,
      hero: { name: HERO.name, health: hp, max: hp, guard: 0, focus: 0, focusMax: FOCUS, terms: {}, fresh: {} },
      cards: {}, deck: [], keepsakes: [HERO.start_keepsake], tonics: [], battle: null, choice: null, cleared: null,
      reward: null, shop: null, rest: null, event: null, result: null, tally: { battles: 0, hard: 0, clean: 0, boss: 0 } };
    for (var i = 0; i < TONIC_SLOTS; i++) s.tonics.push(null);
    Object.keys(HERO.start_deck).forEach(function (id) { for (var n = HERO.start_deck[id]; n--;) s.deck.push(newCard(s, id)); });
    if (level >= 10) s.deck.push(newCard(s, pick(s, CURSES)));
    s.map = makeMap(s);
    return s;
  }
  function create(options) {
    options = options || {};
    var listeners = [], game = {
      state: options.state ? copy(options.state) : newRun(options),
      on: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (x) { return x !== fn; }); }; },
      act: function (a) {
        var r = step(game.state, a);
        game.state = r.state;
        var events = r.ok ? r.events : [{ type: "refused", action: a, why: r.why }];
        listeners.slice().forEach(function (fn) { fn(events, game.state, a); });
        return { ok: r.ok, why: r.why, events: events };
      },
      check: function (a) { return check(game.state, a); },
      actions: function () { return actions(game.state); },
      face: function (uid, target) { return face(game.state, uid, target); },
      forecast: function (a) { return forecast(game.state, a); },
      incoming: function () { return incoming(game.state); },
      placeState: function (id) { return placeState(game.state, id); },
      load: function (state) { game.state = copy(state); },
      restart: function (o) {                                                    // a seed, or the options of newRun
        game.state = newRun(o);
        listeners.slice().forEach(function (fn) { fn([{ type: "newRun", seed: game.state.seed }], game.state, null); });
      }
    };
    return game;
  }

  return { create: create, newRun: newRun, step: step, check: check, actions: actions, face: face, faceOf: faceOf, forecast: forecast,
    incoming: incoming, intentWords: intentWords, placeState: placeState, reachable: reachable, unknownOdds: ODDS,
    TERMS: TERMS, CARDS: CARDS, KEEPSAKES: KEEPSAKES, TONICS: TONICS, FOES: FOES, PLACES: PLACES, EVENTS: EVENTS, GIFTS: GIFTS, INTENTS: INTENTS, HERO: HERO, POOL: POOL, bits: bits, FLOORS: FLOORS,
    HAND_LIMIT: HAND_LIMIT, TONIC_SLOTS: TONIC_SLOTS, SKIP_COINS: SKIP_COINS };

});
