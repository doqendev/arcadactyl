(function () {
  "use strict";
  var K = DeckPage, R = DeckRules, M = Motion, A = DeckArt, P = new M.Player();
  var $ = function (id) { return document.getElementById(id); }, stage = $("stage"), frame = $("frame");
  var query = new URLSearchParams(location.search), game = R.create({ seed: query.get("seed") || "" });
  var input, V = { s: 1, ex: 0, ey: 0, hx: 0, small: false }, device = "", fresh = false;   // fresh: this very press switched the device
  var B = null, queue = [], running = null, locked = false, base = 1, stack = [], choiceOn = false, tonicOpen = -1, shown = "", shownScene = "", at0 = {};
  var hoverKey = null, touchKey = null, touchPlace = null, raised = null, pointer = { x: 0, y: 0 }, aim = null, drag = null, aimT = 1;
  var DRAW = { x: 76, y: 1020 }, DISCARD = { x: 1856, y: 1020 }, SPENT = { x: 1732, y: 1020 }, POWERS = { x: 200, y: 1020 };
  var CARD_W = 240, CARD_H = 360, FEET = [170, 640];                            // where the hero's feet part stands in the plain battle
  M.HAND.h = CARD_H;

  var esc = K.esc, url = K.url, img = K.img, put = K.put, act = K.act, sign = K.sign, word = K.say, C = A.color;
  function make(html) { var d = document.createElement("div"); d.innerHTML = html; return d.firstElementChild; }
  function wait(ms) { return new Promise(function (r) { P.after(ms, r); }); }
  function each(o, fn) { Object.keys(o).forEach(function (k) { fn(o[k], k); }); }
  function blocked(a) { var m = game.check(a); return m.ok || m.why === "Choose an enemy." ? "" : ' aria-disabled="true"'; }
  function row(key, a, o) {                                                     // a plain pressable row, 72 px or higher
    return '<button class="line" data-input="' + key + '" ' + act(a) + (a.view ? "" : blocked(a)) + " " + (o.more || "") + ' style="left:' + o.x + "px;top:" + o.y + "px;width:" + o.w + "px;height:" + o.h + 'px">' + o.html + "</button>";
  }

  var DEFAULTS = { speed: "1", text_size: 100, shake: 100, colour_marks: false, hold_confirm: true, tooltips: 0.5, language: "en", resolution: "1920 x 1080", display_mode: "window", vsync: true, frame_limit: 60, interface_size: 100, music: 60, effects: 80, hold: "hold", preview: true };
  var KEYS = { keys: { end: "e", draw: "a", discard: "s", spent: "x", powers: "w", deck: "d", map: "m", menu: "p" }, pad: { end: "X", draw: "LT", discard: "RT", spent: "LB", powers: "RB", deck: "View", map: "Y", menu: "Menu" } };
  function blank() { return { name: "", runs: 0, wins: 0, minutes: 0, run: null, history: [], opened: [], won: {}, points: 0, level: 1, taught: false }; }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  var NAME = "lower-archive-2", store = null;
  try { store = JSON.parse(localStorage.getItem(NAME)); } catch (e) { /* no memory in this frame: the demo starts new each time */ }
  if (!store || !store.slots || store.slots.length !== 3) store = { at: 0, seen: false, opts: copy(DEFAULTS), keys: copy(KEYS), slots: [blank(), blank(), blank()] };
  store.opts = Object.assign({}, DEFAULTS, store.opts, { display_mode: "window" }); store.keys = { keys: Object.assign({}, KEYS.keys, store.keys.keys), pad: Object.assign({}, KEYS.pad, store.keys.pad) };
  store.slots = store.slots.map(function (s) { return Object.assign(blank(), s); });
  K.keys = store.keys;
  function keep() { store.keys = K.keys; try { localStorage.setItem(NAME, JSON.stringify(store)); } catch (e) { /* as above */ } }
  var began = 0, spent = 0, sample = false, prior = null;                       // the run's clock; sample: a screen opened from "All screens"
  function ms() { return sample ? 4360000 : spent + (began ? Date.now() - began : 0); }
  function slot() { return store.slots[store.at]; }
  function storeRun() {
    if (sample || !game.state || /^(end)$/.test(game.state.screen) || !began) return;
    slot().run = { state: copy(game.state), ms: ms() }; keep();
  }
  function apply(k) {
    var o = store.opts;
    base = P.speed = { 1: 1, 2: 2, 0: Infinity }[o.speed]; K.lang = o.language; K.marks = o.colour_marks;
    document.documentElement.lang = o.language; stage.style.setProperty("--text", o.text_size / 100);
    if (k === "interface_size" || k === "resolution" || k === "display_mode") fit(k);
    if (k === "display_mode" && document.fullscreenEnabled) { if (o.display_mode === "window") { if (document.fullscreenElement) document.exitFullscreen(); } else document.documentElement.requestFullscreen().catch(function () { toast(K.say("demo.no_full"), "neutral"); truth(); }); }
    keep();
  }

  function truth() {                                                             // Esc leaves full screen too, and a new visit starts in the page
    var on = !!document.fullscreenElement;
    if (on === (store.opts.display_mode === "window")) { store.opts.display_mode = on ? "full_screen" : "window"; keep(); }
    if (shown) redraw();
  }
  function fit() {
    var w = innerWidth, h = innerHeight, s = Math.min(w / 1920, h / 1080), safe = getComputedStyle($("probe"));
    if (store.opts.interface_size < 100) s *= store.opts.interface_size / 100;
    V.s = s; V.ex = Math.min((w / s - 1920) / 2, 330); V.ey = Math.min((h / s - 1080) / 2, 100);
    V.hx = Math.max(0, V.ex - Math.max(parseFloat(safe.paddingLeft) || 0, parseFloat(safe.paddingRight) || 0) / s);
    V.small = s < 0.5;                                                          // a phone: the raised card is larger
    K.margin = V.ex; K.marginY = V.ey; K.beyond = h / s - 1080 > 202;              // beyond: the window goes on past the frame, which ends in the dark
    frame.style.cssText = "width:" + (1920 + 2 * V.ex) * s + "px;height:" + (1080 + 2 * V.ey) * s + "px;left:" + (w - (1920 + 2 * V.ex) * s) / 2 + "px;top:" + (h - (1080 + 2 * V.ey) * s) / 2 + "px";
    stage.style.transform = "translate(" + V.ex * s + "px," + V.ey * s + "px) scale(" + s + ")";
    ["ex", "ey", "hx"].forEach(function (k) { stage.style.setProperty("--" + k, V[k] + "px"); });
    stage.style.setProperty("--cover", Math.max((960 + V.ex) / 1030, (640 + V.ey) / 640, (440 + V.ey) / 440, 1)); stage.style.setProperty("--grow", Math.max(1, (960 + V.ex) / 1040));
    hand();
    if (input) { redraw(); if (B) { layout(0); marks(); } }
  }
  function hand() {                                                              // how large the raised card is, and where it stands
    M.FOCUS = (V.small ? (aim ? 1.15 : 1.75) : B && B.boss ? 290 / 240 : 1.4) * (store.opts.text_size > 100 ? 1 + (store.opts.text_size - 100) / 400 : 1) * Math.max(1, store.opts.interface_size / 100); M.HAND.focusW = CARD_W * M.FOCUS;
    M.FAN.y = 992 + V.ey; M.FAN.focusY = 1074 + V.ey - CARD_H * M.FOCUS / 2; M.FAN.need = V.small ? 310 : 268;
  }
  function toStage(x, y) { var r = stage.getBoundingClientRect(); return { x: (x - r.left) / V.s, y: (y - r.top) / V.s }; }
  function middle(el) { var r = el.getBoundingClientRect(); return toStage(r.left + r.width / 2, r.top + r.height / 2); }
  function lowY(p) { return { x: p.x + (p.x < 960 ? -V.hx : V.hx), y: p.y + V.ey }; }

  var cardInside = K.cardInside;
  function cardWrite(el, f) { var now = JSON.stringify(f); if (el._f !== now) { el._f = now; el.lastFace = f; el.querySelector("svg").innerHTML = K.cardWords(f); el.setAttribute("aria-label", f.name + ". " + f.text); } }
  function newCard(uid, f) {
    var el = make('<button class="card">' + cardInside(f) + sign("ok") + "</button>");
    el._f = JSON.stringify(f); el.uid = uid; el.setAttribute("aria-label", f.name + ". " + f.text);
    el.pose = { x: DRAW.x, y: DRAW.y, rot: 0, scale: M.TOKEN, flip: 1, face: false, alpha: 0, z: 0 };
    return el;
  }
  function pose(el, p) { el.pose = p; M.apply(el, p, CARD_W, CARD_H); }

  function cardEl(uid) { return B && B.cards[uid]; }
  function keyOf(uid) { return "card-" + uid; }
  function layout(dur, skip) {
    if (!B) return;
    var list = B.hand, at = raised && !(drag && drag.free) ? list.indexOf(raised) : -1, ps = M.fan(list.length, at);
    list.forEach(function (uid, i) {
      var el = cardEl(uid);
      el.classList.toggle("raised", i === at);
      el.classList.toggle("lit", i === at && !el.hasAttribute("aria-disabled"));
      if ((skip && skip[uid]) || (drag && drag.uid === uid) || el.flying) return;
      if (!dur) { P.stop(el); return pose(el, Object.assign({}, ps[i])); }
      P.play(M.settle(el.pose, ps[i], dur), function (p) { pose(el, p); }, { key: el });
    });
  }
  function setRaised() {
    var key = device === "mouse" ? hoverKey : device === "touch" ? touchKey : device ? input.state().focus : null, uid = null;
    if (aim && aim.key) key = aim.key;
    if (B && !stack.length && !choiceOn && key && key.indexOf("card-") === 0 && B.hand.indexOf(key.slice(5)) >= 0) uid = key.slice(5);
    if (uid === raised) return;
    raised = uid; layout(150); wordTips(); preview(); lesson();
  }
  function marks() {                                                            // what every part of the battle does right now
    if (!B) return;
    var s = game.state, b = s.battle;
    B.hand.forEach(function (uid, i) {
      var el = cardEl(uid), mine = b && b.hand.indexOf(uid) >= 0;
      if (!mine) { ["data-input", "data-action", "data-drag", "data-key"].forEach(function (a) { el.removeAttribute(a); }); return; }
      var f = game.face(uid);
      cardWrite(el, f);
      el.dataset.input = keyOf(uid); el.dataset.action = JSON.stringify({ type: "play", card: uid }); el.setAttribute("data-drag", "");
      if (i < 10) el.dataset.key = String((i + 1) % 10); else el.removeAttribute("data-key");
      if (i === 0 && (device === "keys" || device === "pad")) el.setAttribute("data-first", ""); else el.removeAttribute("data-first");
      if (f.target === "enemy") el.dataset.needs = "target";
      el.classList.toggle("lit", raised === uid && f.playable && !locked);
      if (f.playable && !locked) el.removeAttribute("aria-disabled"); else el.setAttribute("aria-disabled", "true");
      el.classList.toggle("gone", locked);                                       // not yours to play now, but no reason to darken it
    });
    each(B.units, function (u) { if (u.dead) { u.hit.removeAttribute("data-input"); u.hit.removeAttribute("data-target"); u.hit.style.display = "none"; } });
    endButton(); coming();
  }

  function unitHtml(id, name, box, bar, intent, boss) {
    return '<div class="unit' + (boss ? " boss" : "") + '" id="u-' + id + '"><button class="hit" data-input="' + (id === "hero" ? "hero" : "foe-" + id) + '"' + (id === "hero" ? "" : ' data-target="' + id + '"') + ' aria-label="' + esc(name) + '" style="left:' + box[0] + "px;top:" + box[1] + "px;width:" + box[2] + "px;height:" + box[3] + 'px">' +
      ["tl", "tr", "bl", "br"].map(function (c) { return img("corner_" + c, "", c); }).join("") + "</button>" + '<div class="fig"></div><div class="feet"></div>' +
      '<div class="bar" style="left:' + bar[0] + "px;top:" + (bar[2] || 706) + "px;width:" + (bar[1] + 4) + 'px"><div class="track"></div>' + ["loss", "healing", "health", "coming"].map(function (k) { return '<div class="f ' + k + '" style="width:0">' + img(boss && /loss|^health/.test(k) ? "boss_fill_" + k : "fill_" + k) + "</div>"; }).join("") + '<div class="n t"></div></div>' +
      '<div class="shield" style="left:' + (bar[0] - 41) + "px;top:" + (boss ? 111 : (bar[2] || 706) - 18) + 'px">' + img("guard_badge") + '<div class="n t"></div></div><div class="plus t blue" style="left:' + (bar[0] - 24) + 'px;top:646px"></div>' +
      (boss ? '<div class="terms"></div>' : '<div class="terms" style="left:' + (bar[0] - 60) + "px;width:" + (bar[1] + 120) + "px;top:" + ((bar[2] || 706) + 34) + 'px"></div>') + (intent ? '<div class="intent t" style="left:' + intent[0] + "px;top:" + (intent[1] - 33) + 'px"></div><div class="forecast t" style="left:' + intent[0] + "px;top:" + (boss ? intent[1] + 44 : intent[1] - 80) + 'px"></div>' : "") + "</div>";
  }
  function newUnit(id, d, art, x, y, k, box, bar, intent, feet, boss) {
    var z = A.size[art], el = make(unitHtml(id, d.name, box, bar, intent, boss)), u = { id: id, id0: d.id0, el: el, name: d.name, max: d.max, health: d.health, trail: d.health / d.max, guard: d.guard || 0, terms: Object.assign({}, d.terms), intent: [], dead: false, barW: bar[1] - 4, boss: !!boss,
      x: box[0] + box[2] / 2, y: box[1] + box[3] * 0.45, head: intent ? intent[1] : 330 };
    var q = function (c) { return el.querySelector(c); };
    ["hit", "fig", "bar", "shield", "plus", "terms", "intent", "forecast", "feet"].forEach(function (c) { u[c + "El"] = q("." + c); });
    u.hit = u.hitEl; u.fig = u.figEl;
    u.fig.style.cssText = "left:" + x + "px;top:" + y + "px;width:" + z[0] * k + "px;height:" + z[1] * k + "px;transform-origin:50% 96%";
    u.fig.innerHTML = img(art) + img(art, "", "flash");
    u.flash = u.fig.querySelector(".flash");
    if (feet) u.feetEl.innerHTML = img(feet[0], "left:" + feet[1] + "px;top:" + feet[2] + "px;width:" + A.size[feet[0]][0] * k + "px");
    if (id === "hero") u.hit.removeAttribute("data-target");
    if (boss) el.insertAdjacentHTML("beforeend", '<div class="bossname t">' + esc(d.name) + "</div>" + (R.FOES[d.id0].phases || []).map(function (p) { return '<img class="phase" data-at="' + p + '" alt="" ' + K.src("boss_phase_mark") + ' style="left:' + (831 + 1045 * p / d.max - 6) + 'px;top:119px">'; }).join(""));
    $("field").appendChild(el);
    bars(u, u.trail, u.trail, u.health); shield(u); terms(u);
    return u;
  }
  function placeFoes(foes) {                                                    // right to left as drawn, smaller only when they would not fit
    var total = 0, gap = foes.length > 2 ? 8 : 34;
    foes.forEach(function (f) { var a = A.foes[f.id0]; total += a.body[1] - a.body[0]; });
    var k = Math.min(1, (1180 - gap * (foes.length - 1)) / total), x = Math.max(730, 1880 - total * k - gap * (foes.length - 1));
    foes.forEach(function (f) {
      var a = A.foes[f.id0], b = a.body, alone = foes.length === 1, boss = a.size === "boss", w = (b[1] - b[0]) * k, left = alone ? a.at[0] : x - b[0] * k, sole = a.at[1] + b[2], top = alone ? a.at[1] : sole - b[2] * k, q = alone ? 1 : k;
      var bw = Math.min(300, Math.max(150, (b[1] - b[0]) * q - 40)), mid = left + (b[0] + b[1]) / 2 * q;
      var intent = f.id0 === "filing_clerk" ? [962, 322] : f.id0 === "harbour_master" ? [1180, 250] : f.id0 === "drowned_postman" ? [1000, 176] : [mid, Math.max(152, top - 34)];
      B.units[f.id] = newUnit(f.id, f, "fig_" + f.id0, left, top, q, [left + b[0] * q, top, (b[1] - b[0]) * q, Math.min(b[2] * q, 760 - top)], boss ? [827, 1053, 126] : [mid - bw / 2, bw], intent, a.feet && ["feet_" + f.id0, left + a.feet[0] * q, top + a.feet[1] * q], boss);
      x += w + gap;
    });
  }
  function openBattle(e) {
    closeBattle();
    B = { units: {}, hand: [], cards: {}, count: { draw: e.draw.length, discard: 0, spent: 0, powers: 0 }, focus: 0, struck: {}, lastBy: "", dealt: false };
    $("field").innerHTML = ""; $("hand").innerHTML = "";
    $("fx").innerHTML = '<div id="arrow"></div><div id="banner">' + img("turn_banner") + '<span class="t"></span></div>';
    var h = game.state.hero, boss = A.foes[e.foes[0].id0].size === "boss", d = { name: h.name, max: h.max, health: B0.health, guard: 0 }, F = FEET;
    B.boss = boss; hand();
    if (boss) newHero([284, 468], 0.6, [290, 470, 230, 205], [270, 264, 688]); else newHero([241, 341], 1, [270, 345, 300, 335], [272, 292]);
    function newHero(p, k, box, bar) { B.units.hero = newUnit("hero", d, "hero_full", p[0], p[1], k, box, bar, null, ["feet_hero", p[0] + (F[0] - 241) * k, p[1] + (F[1] - 341) * k]); }
    placeFoes(e.foes); low(); counts();
  }
  function closeBattle() {
    if (B) each(B.cards, function (el) { P.stop(el); });
    B = null; raised = null; hoverKey = touchKey = null; aim = drag = null; tonicOpen = -1; endLesson();
    ["field", "hand", "fx", "low"].forEach(function (id) { $(id).innerHTML = ""; });
  }
  function low() {
    var L = -V.hx, r = V.hx, up = function (name, x, y) { return sign(name, "left:" + x + "px;top:" + y + "px"); };
    function pile(k, x, name, n, art, w) {
      return '<button class="pile" id="pile-' + k + '" data-input="pile-' + k + '" ' + act({ view: "open", page: "pile", p: { zone: k } }) + " " + K.bound(k) + ' aria-label="' + name + '" style="left:' + x + 'px;top:962px"><span class="fig">' + img(art, w ? "left:26px;top:4px;width:" + w + "px" : "") + '</span><span class="n t ink" style="left:' + n + 'px"></span>' + up(k, 40, -38) + "</button>";
    }
    $("low").innerHTML = '<div class="counter" style="left:' + (44 + L) + 'px;top:817px"><span></span><div class="n t"></div></div>' +
      pile("draw", 0 + L, word("pile.draw_name"), 43, "pile_draw") + pile("powers", 146 + L, word("type.power"), 36, "token_power", 72) + pile("spent", 1674 + r, word("pile.spent_name"), 30, "pile_spent") + pile("discard", 1794 + r, word("pile.discard_name"), 29, "pile_discard") +
      '<button id="end" data-input="end" data-zone="turn" ' + act({ type: "endTurn" }) + " " + K.bound("end") + ' style="left:' + (1626 + r) + 'px;top:825px"><span class="t"></span>' + up("end", 109, -34) + "</button>";
    counter();
  }
  function counts() {
    each(B.count, function (n, k) {
      var el = $("pile-" + k); el.querySelector(".n").textContent = n;
      if (k === "spent" || k === "powers") el.style.display = n ? "" : "none";
    });
  }
  function pileUp(k, by) {
    if (!B) return;
    B.count[k] += by; counts();
    var el = $("pile-" + k); P.play(M.bump(by), function (p) { el.style.transform = "scale(" + p.scale + ")"; }, { key: "pile" + k });
  }
  function counter() {
    var c = $("low").querySelector(".counter"), max = game.state.hero.focusMax;
    c.firstChild.innerHTML = img("counter_" + (B.focus <= 0 ? "empty" : B.focus < max ? "part" : "full"));
    c.querySelector(".n").textContent = B.focus + "/" + max;
  }
  function shake() { var c = $("low").querySelector(".counter"); P.play(M.bump(0), function (p) { c.style.transform = "translateX(" + p.x + "px)"; }, { key: "counter" }); }
  function endButton() {
    var el = $("end"), s = game.state, text = word("battle.end_turn"), n = "end_normal", big = false, theirs = false;
    if (!el) return;
    if (locked && B.side === "foes") { n = "end_waiting"; text = word("battle.enemy_turn"); big = theirs = true; }
    else if (!locked && s.battle && !s.battle.hand.some(function (u) { return game.face(u).playable; })) { n = "end_nothing_left"; big = true; }
    else if (el.hasAttribute("data-focused")) n = device === "keys" || device === "pad" ? "end_focus" : "end_hover";
    el.className = theirs ? "big theirs" : big ? "big" : ""; el.style.setProperty("--n", "url(" + url(n) + ")"); el.firstChild.textContent = text; el.firstChild.style.fontSize = K.small(text, 42, theirs ? 178 : 196) + "px";
    if (locked) el.setAttribute("aria-disabled", "true"); else el.removeAttribute("aria-disabled");
  }
  function bars(u, fill, trail, value) {
    var q = function (k) { return u.el.querySelector(".f." + k).style; };
    u.trail = trail; u.fill = fill;
    q("health").width = u.barW * fill + "px"; q("loss").width = u.barW * trail + "px";
    if (u.boss) Array.prototype.forEach.call(u.el.querySelectorAll(".phase"), function (m) { K.show(m, fill * u.max <= +m.dataset.at + 0.01 ? "boss_phase_mark_passed" : "boss_phase_mark"); });
    if (value !== undefined) u.barEl.querySelector(".n").textContent = value + "/" + u.max;
  }
  function segment(u, from, to) {                                                // the part of the health that is about to go
    var c = u.el.querySelector(".f.coming").style;
    c.left = 4 + u.barW * Math.max(0, from) / u.max + "px"; c.width = u.barW * Math.max(0, to - Math.max(0, from)) / u.max + "px";
  }
  function shield(u) {
    u.shieldEl.style.display = u.guard ? "" : "none"; u.shieldEl.classList.toggle("two", u.guard > 9); u.shieldEl.querySelector(".n").textContent = u.guard;
    u.shieldEl.style.transform = ""; u.shieldEl.style.opacity = 1; u.barEl.classList.toggle("guarded", u.guard > 0);
  }
  function terms(u) {
    var h = Object.keys(u.terms).filter(function (t) { return u.terms[t]; }).map(function (t) {
      var T = R.TERMS[t] || {}, mark = K.marks && /^(buff|debuff)$/.test(T.kind) ? '<b class="' + (T.kind === "buff" ? "up" : "down") + '">' + (T.kind === "buff" ? "+" : "\u2212") + "</b>" : "";
      return '<span class="term t"><span class="chip">' + img(A.size["term_" + t] ? "term_" + t : "status_" + (T.kind === "buff" ? "buff" : "debuff")) + "</span>" + (T.counts === "none" ? "" : u.terms[t]) + mark + "</span>";
    }).join("");
    if (u.id0 === "filing_clerk") { var b = game.state.battle; h += '<span class="term t"><span class="chip">' + img("term_tally") + "</span>" + (b ? Math.min(3, b.playedThisTurn) : 0) + '</span><span class="term t">' + word("battle.next_third_card") + "</span>"; }
    u.termsEl.innerHTML = h;
  }
  function intent(u) {
    u.intentEl.innerHTML = u.intent.map(function (p) {
      var v = p.value !== undefined ? p.value + (p.hits > 1 ? " x " + p.hits : "") : p.guard ? p.guard : p.heal ? p.heal : "";
      return "<span>" + img("intent_" + p.id, "height:66px") + v + "</span>";
    }).join("");
  }
  function coming() {                                                           // what the enemies would take if you ended the turn now
    var u = B.units.hero, n = !locked && !running && game.incoming();
    if (!n || !n.lose) return segment(u, 0, 0);
    segment(u, u.health - n.lose, u.health);
  }

  function figure(u, mv, key, on) {
    P.play(mv, function (p) {
      u[key] = p; var a = u.hitP || {}, b = u.lungeP || {};
      u.fig.style.transform = "translateX(" + ((a.dx || 0) + (b.dx || 0)) + "px) rotate(" + ((a.rot || 0) + (b.rot || 0)) + "deg)";
      if (key === "hitP") { var f = p.flash || 0; u.flash.classList.toggle("on", f > 0.01); u.flash.style.opacity = f * 0.85; }
    }, { key: key + u.id, on: on });
  }
  function float(u, kind, text, dir, i) {
    var el = make('<div class="float t ' + kind + '">' + esc(text) + "</div>"), y = kind === "blocked" ? 640 : kind === "status" ? u.y - 90 : u.y;
    $("fx").appendChild(el);
    P.play(M.float(kind, dir, i), function (p) { el.style.transform = "translate(" + (u.x + p.x) + "px," + (y + p.y) + "px) translate(-50%,-50%) scale(" + p.scale + ")"; el.style.opacity = p.alpha; }, { done: function () { el.remove(); } });
  }
  function banner(text, side) {
    var el = $("banner"), t = el.querySelector("span"), i = el.querySelector("img");
    t.textContent = text; el.style.display = "block";
    P.play(M.banner(side, 380), function (p) { i.style.transform = "scaleY(" + p.open + ")"; i.style.opacity = Math.min(1, p.open * 2); t.style.transform = "translateX(" + p.x + "px)"; t.style.opacity = p.alpha; }, { key: "banner", done: function () { el.style.display = "none"; } });
    return wait(M.calm ? 240 : 320);
  }
  function drop(uid, to, delay, spend) {                                         // a card leaves for a pile
    var el = cardEl(uid), at = lowY({ discard: DISCARD, spent: SPENT, powers: POWERS }[to]), bb = B;
    if (!el) return;
    delete B.cards[uid]; el.classList.remove("raised", "lit"); el.classList.add("gone"); el.style.zIndex = 150;
    if (spend) {
      var a = el.cloneNode(true), b = el.cloneNode(true); a.className = "card half a"; b.className = "card half b"; el.replaceWith(a, b); P.stop(el);
      P.play(M.spend(el.pose, at), function (p) { M.apply(a, Object.assign({}, p, { x: p.x, y: p.y - p.tear / 2, rot: p.rot - p.tearRot }), CARD_W, CARD_H); M.apply(b, Object.assign({}, p, { y: p.y + p.tear / 2, rot: p.rot + p.tearRot }), CARD_W, CARD_H); a.className = "card half a"; b.className = "card half b"; },
        { delay: delay, on: { arrive: function () { if (B === bb) pileUp(to, 1); } }, done: function () { a.remove(); b.remove(); } });
      return;
    }
    P.stop(el);
    P.play(M.discard(el.pose, at), function (p) { M.apply(el, p, CARD_W, CARD_H); }, { delay: delay, on: { arrive: function () { if (B === bb) pileUp(to, 1); } }, done: function () { el.remove(); } });
  }

  var on = {
    battle: async function (e) { await veil(1); shown = "battle"; showScene(A.foes[e.foes[0].id0].size === "boss" ? "boss" : "battle"); $("screen").innerHTML = ""; $("bar").style.display = ""; openBattle(e); drawBar(true); marks(); input.refresh(); await decoded($("field")); await veil(0); },
    turn: async function (e) {
      B.lastBy = "";
      if (e.side === "hero") { await wait(e.turn > 1 ? 300 : 60); B.side = e.side; endButton(); await banner(word("battle.your_turn"), -1); } else { B.side = e.side; endButton(); await wait(330); await banner(word("battle.enemy_turn"), 1); await wait(200); }
    },
    card: async function (e, list, i) {
      var uid = e.card, n = 0, same = function (x) { return x && x.type === "card" && x.from === e.from && x.to === e.to; };
      if (e.to === "hand") {                                                    // all cards drawn together are dealt together
        var last = i; while (same(list[last + 1])) last++;
        var news = list.slice(i, last + 1), skip = {};
        news.forEach(function (x) { var el = B.cards[x.card] = newCard(x.card, game.state.cards[x.card] ? game.face(x.card) : R.faceOf("jab")); el.flying = true; skip[x.card] = 1; B.hand.push(x.card); $("hand").appendChild(el); });
        layout(180, skip); marks(); input.refresh();
        var ps = M.fan(B.hand.length, raised ? B.hand.indexOf(raised) : -1), bb = B, pile = lowY(DRAW);
        news.forEach(function (x, j) {
          var el = B.cards[x.card];
          P.play(M.draw(pile, ps[B.hand.indexOf(x.card)]), function (p) { pose(el, p); }, { key: el, delay: j * M.DEAL, on: { leave: function () { if (B === bb) pileUp("draw", -1); } }, done: function () { el.flying = false; if (B === bb) layout(90); } });
        });
        await wait(news.length * M.DEAL + 130);
        return last - i;
      }
      if (e.to === "playing") { B.hand.splice(B.hand.indexOf(uid), 1); B.playing = uid; B.struck = {}; var c = cardEl(uid); if (c) { c.flying = true; c.classList.remove("raised"); c.classList.add("gone"); } if (raised === uid) raised = null; layout(160); return; }
      if (e.from === "hand") {
        while (same(list[i + n])) { B.hand.splice(B.hand.indexOf(list[i + n].card), 1); drop(list[i + n].card, "discard", n * 40); n++; }
        layout(160); await wait(n * 40 + 60); return n - 1;
      }
      if (e.from === "draw") { var f = B.cards[uid] = newCard(uid, game.state.cards[uid] ? game.face(uid) : R.faceOf("jab")); f.pose = Object.assign({}, lowY(DRAW), { rot: 0, scale: 0.5, flip: 1, face: true, alpha: 1 }); $("hand").appendChild(f); pileUp("draw", -1); drop(uid, "discard", 0); await wait(120); return; }
      if (e.from === "playing") { await wait(M.calm ? 60 : 90); drop(uid, e.to, 0, e.to === "spent"); await wait(60); }
    },
    played: async function (e) {
      var el = cardEl(e.card), t = e.target && B.units[e.target], attack = R.CARDS[e.id].type === "attack";
      each(B.units, function (u) { if (u.id0 === "filing_clerk") terms(u); });
      if (!el) return;
      P.stop(el); el.style.zIndex = 150;
      if (attack) P.after(M.calm ? 0 : t ? 70 : 60, function () { if (B) figure(B.units.hero, M.lunge(1, 90), "lungeP"); });
      if (t) { P.play(M.playTo(el.pose, { x: t.x - 40, y: t.y }), function (p) { pose(el, p); el.style.zIndex = 150; }, { key: el }); await wait(M.calm ? 100 : 220); }
      else { P.play(M.playCentre(el.pose), function (p) { pose(el, p); el.style.zIndex = 150; }, { key: el }); await wait(M.calm ? 160 : 230); }
    },
    hit: async function (e) {
      var u = B.units[e.who], dir = e.who === "hero" ? -1 : 1, by = B.units[e.from]; if (!u) return;
      if (e.from !== "hero") { if (B.lastBy === e.from) await wait(200); B.lastBy = e.from; if (by) figure(by, M.lunge(-1, by.boss ? 34 : 90), "lungeP"); await wait(M.calm ? 60 : 150); }
      else { if (B.struck[e.who]) { await wait(150); figure(by, M.lunge(1, 90), "lungeP"); await wait(M.calm ? 60 : 150); B.struck = {}; } B.struck[e.who] = 1; }
      if (e.lost) { figure(u, M.hit(dir, Math.min(1.5, 0.7 + e.lost / 24) * (0.3 + 0.7 * store.opts.shake / 100)), "hitP"); float(u, "damage", e.lost, dir, 0); if (e.lost > 11) lamp.kick(P.sceneTime, Math.min(1, e.lost / 24) * store.opts.shake / 100); }
      else figure(u, M.blocked(dir), "hitP");
      if (e.stopped) { float(u, "blocked", e.stopped + " " + word("demo.blocked").toLowerCase(), dir, 0); P.play(M.blocked(dir), function (p) { u.shieldEl.style.transform = "translateX(" + p.badgeX + "px) scale(" + p.badge + ")"; }, { key: "shield" + u.id }); }
    },
    health: function (e) {
      if (!B) return barNumber("hp", e.from, e.to);
      var u = B.units[e.who]; if (!u) return; u.health = e.to; if (e.who === "hero") barNumber("hp", e.from, e.to); segment(u, 0, 0);
      P.play(M.health(u.fill, e.to / u.max, u.trail), function (p) { bars(u, p.fill, p.trail); }, { key: "bar" + e.who });
      P.play(M.count(e.from, e.to), function (p) { u.barEl.querySelector(".n").textContent = p.value + "/" + u.max; }, { key: "hp" + e.who });
      if (e.reason === "heal") { float(u, "heal", "+" + (e.to - e.from), 1, 0); return wait(200); }
    },
    guard: function (e) {
      var u = B && B.units[e.who]; if (!u) return;
      var had = u.guard > 0; u.guard = e.to;
      if (e.to > e.from) { shield(u); P.play(M.guardGain(had), function (p) { u.shieldEl.style.transform = "scale(" + p.scale + ")"; u.shieldEl.style.opacity = p.alpha; }, { key: "shield" + e.who }); return wait(160); }
      if (e.to) { u.shieldEl.querySelector(".n").textContent = e.to; u.shieldEl.classList.toggle("two", e.to > 9); return; }
      if (e.reason === "hit") {
        var r = u.shieldEl, a = make('<div class="shield">' + img("guard_badge") + "</div>"), b = a.cloneNode(true); P.stop("shield" + e.who); shield(u);
        [[a, "left", "0 50% 0 0"], [b, "right", "0 0 0 50%"]].forEach(function (x) { x[0].style.cssText = "left:" + r.style.left + ";top:" + r.style.top + ";clip-path:inset(" + x[2] + ")"; u.el.appendChild(x[0]); });
        P.play(M.guardBreak(), function (p) { [[a, p.left], [b, p.right]].forEach(function (x) { x[0].style.transform = "translate(" + x[1].x + "px," + x[1].y + "px) rotate(" + x[1].rot + "deg)"; x[0].style.opacity = p.alpha; }); }, { done: function () { a.remove(); b.remove(); } });
      } else { P.play({ dur: 140, at: function (t) { return 1 - Math.max(0, Math.min(1, t / 140)); }, marks: {} }, function (v) { u.shieldEl.style.opacity = v; }, { key: "shield" + e.who, done: function () { shield(u); } }); }
    },
    focus: function (e) {
      B.focus = e.to; counter(); var c = $("low").querySelector(".counter");
      P.play(M.bump(e.to > e.from ? 1 : -1), function (p) { c.style.transform = "scale(" + p.scale + ")"; }, { key: "counter" });
    },
    term: function (e) {
      var u = B.units[e.who]; if (!u || u.dead) return;
      u.terms[e.term] = e.to; terms(u);
      if (e.to > e.from) { float(u, "status", "+" + (e.to - e.from) + " " + R.TERMS[e.term].name, 1, 0); return wait(170); }
    },
    intent: function (e) {
      var u = B.units[e.who]; if (!u || u.dead) return;
      u.intent = e.to; var done = false;
      P.play(M.intentChange(), function (p) { if (p.isNew && !done) { done = true; intent(u); } u.intentEl.style.transform = "translate(-50%," + p.y + "px)"; u.intentEl.style.opacity = p.alpha; }, { key: "intent" + e.who });
    },
    foeActs: async function (e) { var u = B.units[e.who]; if (!u) return; B.lastBy = ""; await wait(160); P.play(M.bump(1, 220), function (p) { u.intentEl.style.transform = "translate(-50%,0) scale(" + (1 + (p.scale - 1) * 2) + ")"; }, { key: "intent" + e.who }); await wait(200); },
    foeGone: async function (e) {
      var u = B.units[e.who]; if (!u || u.dead) return; u.dead = true; marks(); [u.barEl, u.shieldEl, u.termsEl, u.intentEl, u.forecastEl].forEach(function (x) { x.style.display = "none"; });
      u.feetEl.style.display = "none"; Array.prototype.forEach.call(u.el.querySelectorAll(".bossname,.phase"), function (x) { x.style.display = "none"; }); fall(u, 1); await wait(180);
    },
    foeJoins: async function (e) {
      var all = game.state.battle ? game.state.battle.foes.filter(function (f) { return !f.dead; }) : [e.foe], n = all.length, f = Object.assign({}, e.foe), a = A.foes[f.id0], k = B.boss ? 0.62 : 0.8, i = Object.keys(B.units).length % 2, x = (B.boss ? 560 : 640) + i * 190;
      var u = B.units[f.id] = newUnit(f.id, f, "fig_" + f.id0, x, 668 - a.body[2] * k, k, [x, 668 - a.body[2] * k, (a.body[1] - a.body[0]) * k, a.body[2] * k], [x + 20, (a.body[1] - a.body[0]) * k - 40], [x + (a.body[0] + a.body[1]) / 2 * k, 668 - a.body[2] * k - 34], a.feet && ["feet_" + f.id0, x + a.feet[0] * k, 668 - a.body[2] * k + a.feet[1] * k]);
      P.play(M.stamp(), function (p) { u.el.style.opacity = p.alpha; }, {}); marks(); input.refresh(); await wait(260);
    },
    cardMade: async function (e) {
      var u = B.units[e.who], f = B.cards[e.card] = newCard(e.card, R.faceOf(e.id)); $("hand").appendChild(f);
      if (e.to === "hand") { pose(f, { x: 960, y: 520, rot: 0, scale: 0.9, flip: 1, face: true, alpha: 1, z: 150 }); await wait(160); B.hand.push(e.card); marks(); layout(200); input.refresh(); return wait(120); }
      pose(f, { x: u ? u.x - 60 : 960, y: u ? u.y : 480, rot: -6, scale: 0.75, flip: 1, face: true, alpha: 1, z: 150 }); await wait(260); drop(e.card, e.to === "draw" ? "discard" : "discard", 0); await wait(120);
      if (e.to === "draw") { B.count.discard--; pileUp("draw", 1); counts(); }
    },
    upgrade: function (e) { var el = B && B.cards[e.card]; if (el) { cardWrite(el, game.state.battle ? game.face(e.card) : el.lastFace); P.play(M.stamp(), function () {}, {}); } },
    phase: async function (e) { var u = B.units[e.who]; if (u) { figure(u, M.hit(1, 1.5), "hitP"); lamp.kick(P.sceneTime, store.opts.shake / 100); bars(u, u.fill, u.trail); await wait(420); } },
    maxHealth: function (e) { if (B) { B.units.hero.max = e.to; bars(B.units.hero, B.units.hero.health / e.to, B.units.hero.health / e.to, B.units.hero.health); } drawBar(true); },
    powerWorks: function () { var el = $("pile-powers"); if (el) P.play(M.bump(1, 260), function (p) { el.style.transform = "scale(" + (1 + (p.scale - 1) * 2) + ")"; }, { key: "pilepowers" }); },
    inkWorks: function (e) { var u = B.units[e.who]; if (u) u.y -= 0; return wait(80); },
    sold: function () { if (shown === "shop") render("shop", true); return wait(120); },
    restDone: function (e) { if (e.how !== "improve") return wait(500); },
    reshuffle: async function (e) {
      var n = Math.min(6, e.cards.length), a = lowY(DISCARD), b = lowY(DRAW);
      for (var i = 0; i < n; i++) (function (i) { var el = make('<div class="card face-down">' + img("card_back", "", "back") + "</div>"); $("fx").appendChild(el); P.play(M.shuffle(a, b, i), function (p) { M.apply(el, p, CARD_W, CARD_H); }, { delay: i * M.SHUFFLE, done: function () { el.remove(); } }); })(i);
      B.count.discard = 0; counts(); await wait(n * M.SHUFFLE + 260); B.count.draw = 0; pileUp("draw", e.cards.length);
    },
    bossRule: function (e) { var u = B.units[e.who]; if (u) P.play(M.bump(1, 260), function (p) { u.termsEl.style.transform = "scale(" + (1 + (p.scale - 1) * 2) + ")"; }, { key: "rule" }); return wait(120); },
    notice: function (e) { toast(e.text, "neutral"); },
    keepsakeWorks: function (e) { var el = $("bar").querySelector('[data-keep="' + e.id + '"]'); if (el) P.play(M.bump(1, 260), function (p) { el.style.transform = "scale(" + (1 + (p.scale - 1) * 2.4) + ")"; }, { key: "keep" + e.id }); },
    choice: async function () { await wait(140); choiceOn = true; pops(); },
    chosen: function () { pops(); },
    choiceDone: function () { choiceOn = false; pops(); },
    battleWon: async function () { await wait(650); },
    battleOver: async function () { endLesson(); if (!game.state.result || game.state.result.won) return; if (!game.state.result.gaveUp) { fall(B.units.hero, -1); await wait(1000); } },
    coins: function (e) { barNumber("coins", e.from, e.to); if (B) float(B.units.hero, "status", (e.to > e.from ? "+" : "") + (e.to - e.from) + " " + word("tip.coins").toLowerCase(), 1, 0); },
    tonic: function () { drawBar(); }, keepsake: function () { drawBar(); },
    taken: function (e) { return shown === "cards" ? leaveCards() : 0; },
    deckAdd: function () { barNumber("deck", game.state.deck.length - 1, game.state.deck.length); },
    walk: async function (e) { await walk(e); },
    unknown: async function (e) {
      var el = $("screen").querySelector('[data-input="place-' + game.state.map.at + '"]'), n = e.is === "event" ? "unknown" : e.is;
      if (el && e.is !== "event") { el.innerHTML = img("place_" + n, "height:96px"); P.play(M.stamp(), function (p) { el.style.transform = "scale(" + p.scale + ")"; }); toast(placeName(n), "neutral"); await wait(620); }
    },
    runOver: function (e) { finishRun(); },
    screen: async function (e) { if (e.to === "battle") { B0.health = game.state.hero.health; return; } resetPicks(); var to = e.to === "end" ? (game.state.result.won ? "victory" : "defeat") : e.to; await veil(1); closeBattle(); stack = []; choiceOn = false; render(to); await decoded($("screen")); await veil(0); }
  };
  var B0 = { health: 0 };
  function fall(u, dir) { P.play({ dur: 520, at: function (t) { return Math.max(0, Math.min(1, t / 520)); }, marks: {} }, function (k) { var q = M.calm ? 0 : k * k; u.fig.style.transform = "translate(" + dir * 26 * q + "px," + 90 * q + "px) rotate(" + dir * 9 * q + "deg)"; u.fig.style.opacity = 1 - Math.max(0, (k - 0.35) / 0.65); }, { key: "hitP" + u.id }); P.stop("lungeP" + u.id); }
  function veil(to) { var el = $("veil"), from = parseFloat(el.style.opacity) || 0; P.play({ dur: 130, at: function (t) { return from + (to - from) * Math.max(0, Math.min(1, t / 130)); }, marks: {} }, function (v) { el.style.opacity = v; }, { key: "veil" }); return wait(130); }
  function resetPicks() { picks.gift = 1; picks.rest = game.state.hero && game.state.hero.health > game.state.hero.max * 0.7 ? "improve" : "rest"; picks.keep = 1; app.offer = 1; app.compare = null; app.asking = false; touchPlace = null; }
  function decoded(el) {                                                        // pictures ready before the curtain goes up, but never a long wait
    var all = Array.prototype.map.call(el.querySelectorAll("img"), function (i) { return i.decode ? i.decode().catch(function () {}) : 0; });
    return Promise.race([Promise.all(all), new Promise(function (r) { setTimeout(r, 500); })]);
  }
  function barNumber(k, from, to) { var el = $("bar").querySelector('[data-n="' + k + '"]'); if (el) P.play(M.count(from, to), function (p) { el.textContent = p.value + (k === "hp" ? "/" + game.state.hero.max : ""); }, { key: "n" + k }); }

  function run() { return running || (running = play()); }                       // settles when everything that happened has been shown
  async function play() {
    var now = turn;
    try {
      while (queue.length) {
        var list = queue.shift();
        P.speed = queue.length ? Math.max(base, 2.5) : base;
        for (var i = 0; i < list.length && now === turn; i++) { var fn = on[list[i].type], skip = fn && await fn(list[i], list, i); if (typeof skip === "number" && skip > 0) i += skip; }
      }
    } finally { if (now === turn) running = null; }
    if (now !== turn) return;                                                     // another run or screen took over
    locked = false; P.speed = base;
    if (game.state.screen !== "end") storeRun();
    if (B) { drawBar(true); B.hand.forEach(function (u) { if (cardEl(u)) cardEl(u).flying = false; }); layout(120); marks(); preview(); } else if (RUN.indexOf(shown) >= 0) render(game.state.screen, true);
    if (!choiceOn && game.state.choice && !B) { choiceOn = true; pops(); }
    input.refresh(); setRaised();
    if (endNext) { endNext = false; if (B && !stack.length && !choiceOn) onAction({ type: "endTurn" }, { key: "end" }); }
    if (B && B.wantLesson) { B.wantLesson = false; startLesson(false); } else lesson();
  }
  game.on(function (events, s, a) {
    if (events[0] && events[0].type === "refused") { toast(events[0].why); if (/Focus/.test(events[0].why) && B) shake(); return; }
    var whole = events.some(function (e) { return /^(turn|screen|battleWon|walk)$/.test(e.type); });
    if (whole || !B) locked = true;
    if (events[0] && events[0].type === "newRun") return;
    queue.push(events.slice());
  });

  var KEEP_X = [56, 142, 244, 322, 410, 498, 586, 674], TOP = 8;
  function drawBar(quiet) {
    var s = game.state, L = "", bare = !(shown === "map" || shown === "battle" || shown === "shop" || (K.last && DeckLayouts[K.last] && DeckLayouts[K.last].some(function (it) { return it.bar; })));
    $("bar").style.display = bare ? "none" : ""; if (bare) return;
    var hp = B && !quiet ? B.units.hero.health : s.hero.health;
    L += img("hero_portrait", "left:22px;top:0;width:72px") + put("icon_heart", 146, 36, 54) + '<span class="n t" data-n="hp" style="left:180px">' + hp + "/" + s.hero.max + "</span>" + put("icon_coin", 342, 36, 54) + '<span class="n t" data-n="coins" style="left:374px">' + s.coins + "</span>";
    s.tonics.forEach(function (id, i) {
      var name = id ? R.TONICS[id].name : word("tip.empty_tonic");
      L += '<button class="tool" data-input="tonic-' + i + '" data-zone="tonics" ' + (id ? act({ view: "tonic", slot: i }) : "") + ' aria-label="' + esc(name) + '" style="left:' + (471 + i * 70) + 'px;width:74px"><span class="slot">' + img("tonic_slot_empty", "top:2px;left:0;width:74px", "k") + "</span>" + (id ? put("tonic_" + id, 37, 36, 62, 58) : "") + "</button>";
    });
    L += put("icon_stairs", 738, 36, 56) + '<span class="n t" data-n="floor" style="left:778px">' + s.floor + "</span>";
    var many = s.keepsakes.length > TOP, list = s.keepsakes.slice(many ? 1 - TOP : 0);
    list.forEach(function (k, i) { L += '<button class="keep ring" data-input="keep-' + k + '" data-keep="' + k + '" data-zone="keepsakes" ' + act({ view: "open", page: "keeps" }) + ' aria-label="' + esc(R.KEEPSAKES[k].name) + '" style="left:' + (KEEP_X[i] - 44) + 'px;width:88px">' + put("keepsake_" + k, 44, 46, 88, 88) + "</button>"; });
    if (many) L += '<button class="keep ring" data-input="keep-more" data-zone="keepsakes" ' + act({ view: "open", page: "keeps" }) + ' style="left:' + (KEEP_X[7] - 40) + 'px;width:90px"><span class="t" style="position:absolute;left:10px;top:30px;font-size:34px">+' + (s.keepsakes.length - TOP + 1) + "</span></button>";
    var tool = function (key, name, a, x, w, art, h, label, more) { return '<button class="tool ring" data-input="' + key + '" data-zone="tools" ' + act(a) + " " + K.bound(name) + ' aria-label="' + label + '" ' + (more || "") + ' style="left:' + (x - 960) + "px;width:" + w + 'px">' + put(art, 44, 36, h) + "</button>"; };
    var under = function (x, name) { return sign(name, "position:absolute;top:78px;left:" + (x - 960) + "px"); };
    var html = img("run_bar", "", "ground") + '<div class="l">' + L + '</div><div class="r">' + tool("map", "map", { view: "open", page: "map" }, 1590, 88, "icon_map_folded", 76, word("map.act1_name")) + tool("deck", "deck", { view: "open", page: "deck" }, 1692, 132, "icon_deck", 64, word("pile.deck_name")) + '<span class="n t" data-n="deck" style="left:820px">' + s.deck.length + "</span>" +
      tool("pause", "menu", { view: "open", page: "pause" }, 1830, 88, "icon_gear", 62, word("menu.settings"), tonicOpen < 0 && !stack.length && !choiceOn ? "data-cancel" : "") + under(1612, "map") + under(1726, "deck") + under(1852, "menu") + "</div>";
    if (tonicOpen >= 0 && s.tonics[tonicOpen]) {
      var t = R.TONICS[s.tonics[tonicOpen]], i = tonicOpen, x = 471 + i * 70, ls = K.wrapped(t.text, 28, 350), y = 92 + ls.length * 35;
      html += '<div class="steel" style="left:' + (x - 40 - V.hx) + "px;top:78px;width:420px;height:" + (y + 180) + 'px" data-zone="tonic"><div class="t" style="left:34px;top:38px;font-size:' + K.small(t.name, 36, 290) + 'px">' + esc(t.name) + '</div><div class="t wrap" style="left:34px;top:84px;width:360px;font-size:28px">' + ls.map(esc).join("<br>") + "</div>" +
        row("tonic-use", { type: "useTonic", slot: i }, { x: 34, y: y, w: 352, h: 66, more: t.target === "enemy" ? 'data-needs="target"' : "", html: '<span class="a t" style="top:17px">' + word("btn.use") + "</span>" }) +
        row("tonic-throw", { type: "dropTonic", slot: i }, { x: 34, y: y + 80, w: 352, h: 66, html: '<span class="a t" style="top:17px">' + word("demo.throw") + "</span>" }) + '<button data-cancel ' + act({ view: "tonic", slot: -1 }) + ' data-input="tonic-close" aria-label="' + word("btn.close") + '" style="position:absolute;right:16px;top:26px;width:48px;height:48px">' + put("icon_cross", 24, 24, 34) + "</button></div>";
    }
    $("bar").innerHTML = html;
  }

  var RUN = ["gift", "map", "battle", "reward", "cards", "shop", "rest", "event", "cleared"];
  function showScene(n) {
    if (n === shownScene) return; shownScene = n;
    $("scene").innerHTML = n === "map" || !n ? '<div class="plain"></div>' : n === "boss" ? A.boss.map(function (k) { return img(k, "", /water$/.test(k) ? "water" : ""); }).join("") : ["far", "lamp", "water", "mid", "near"].map(function (k) { return img("scene_" + n + "_" + k, "", k); }).join("");
  }
  function render(name, still) {                                                // still: the same screen again, nothing slides in
    if (name === "battle") return;
    if (!still) delete K.seen[K.last]; shown = name; showScene("map"); K.last = "";
    var h = name === "map" ? mapHtml(game.state, false) : S[name](name === "loading" ? 0 : RUN.indexOf(name) >= 0 || /^(defeat|victory|summary)$/.test(name) ? game.state : base0);
    $("screen").innerHTML = h; $("screen").dataset.page = name; if (still) quieten($("screen"));
    K.seen[K.last] = 1; drawBar(true); pops(); tidy($("screen")); if (input) input.refresh();
    if (name === "map") { placeMarker(); seek(!still); }
    if (name === "cards") lift();
  }
  var base0 = {};
  function quieten(el) { Array.prototype.forEach.call(el.querySelectorAll(".enter"), function (x) { x.classList.remove("enter"); }); }
  function redraw() { if (shown && shown !== "battle") render(shown, true); else { drawBar(); pops(); if (B) { low(); counts(); each(B.units, terms); } } }

  var STEP = 128, HIGH = 15 * STEP + 560, NEAR = 104, FAR = 78, rivets = function () { return [96, 336, 536, 736, 948].map(function (y) { return img("map_rivet", "top:" + y + "px"); }).join(""); };
  function at(id) {
    if (!id) return { x: 960, y: HIGH - 60, r: 40 };
    var n = game.state.map.nodes[id];
    return n.kind === "boss" ? { x: 960, y: 200, r: 118 } : { x: 545 + n.x * 830, y: HIGH - 170 - n.row * STEP, r: 48 };
  }
  function curve(a, z, bend) {
    var A0 = at(a), B1 = at(z), n = Math.hypot(B1.x - A0.x, B1.y - A0.y), ux = (B1.x - A0.x) / n, uy = (B1.y - A0.y) / n;
    var p = { x: A0.x + ux * A0.r, y: A0.y + uy * A0.r }, q = { x: B1.x - ux * B1.r, y: B1.y - uy * B1.r };
    return { a: p, m: { x: (p.x + q.x) / 2 - bend * uy, y: (p.y + q.y) / 2 + bend * ux }, z: q };
  }
  function bend(z) { return Number(z.slice(1)) % 2 ? 8 : -8; }                    // a route bends the same way every time
  function route(c) { return "M" + c.a.x.toFixed(1) + " " + c.a.y.toFixed(1) + "Q" + c.m.x.toFixed(1) + " " + c.m.y.toFixed(1) + " " + c.z.x.toFixed(1) + " " + c.z.y.toFixed(1); }
  function mapHtml(s, look) {                                                   // look: only to see, opened from another place
    var C = A.color, order = { closed: "", ahead: "", reachable: "", walked: "" }, w = s.map.walked;
    var STYLE = { ahead: [C.steel2, 4.6, "7 13", 1], reachable: [C.steel0, 5.6, "7 13", 1], closed: [C.steel4, 3.6, "5 13", 0.42], walked: [C.red1, 7, "", 1] };
    function edge(a, z) {
      var pz = game.placeState(z), pa = a ? game.placeState(a) : s.map.at ? "closed" : "current", kind = "closed", j = w.indexOf(z);
      if (j >= 0 && (j ? w[j - 1] : null) === a) kind = "walked"; else if (pa === "current" && pz === "reachable") kind = "reachable"; else if ((pa === "ahead" || pa === "reachable") && pz === "ahead") kind = "ahead";
      var S = STYLE[kind];
      order[kind] += '<path d="' + route(curve(a, z, bend(z))) + '" fill="none" stroke="' + S[0] + '" stroke-width="' + S[1] + '" stroke-linecap="round" opacity="' + S[3] + '"' + (S[2] ? ' stroke-dasharray="' + S[2] + '"' : "") + "/>";
    }
    s.map.rows[0].forEach(function (id) { edge(null, id); });
    s.map.rows.forEach(function (ids) { ids.forEach(function (id) { s.map.nodes[id].next.forEach(function (z) { edge(id, z); }); }); });
    var h = '<div class="map"><div class="side l">' + rivets() + '</div><div class="side r">' + rivets() + '</div><div class="roll" data-scroll="map"><div style="position:relative;height:' + HIGH + 'px"><div class="sheet">' + [0, 1, 2].map(function (i) { return img("map_sheet", "top:" + (HIGH - 1006 * (i + 1)) + "px" + (i % 2 ? ";transform:scaleY(-1)" : "")); }).join("") + '</div><svg viewBox="467 0 985 ' + HIGH + '" style="left:0;top:0;width:985px;height:' + HIGH + 'px">' + order.closed + order.ahead + order.reachable + order.walked + '<path id="ink" fill="none" stroke="' + C.red1 + '" stroke-width="7" stroke-linecap="round"/></svg>' + put("map_start", 960 - 467, HIGH - 58, 92);
    s.map.rows.slice().reverse().forEach(function (ids, r) {
      h += '<div data-zone="row' + r + '">' + ids.map(function (id) {
        var n = s.map.nodes[id], p = at(id), st = game.placeState(id), reach = st === "reachable" && !look, boss = n.kind === "boss", kind = n.is && n.is !== "event" && (st === "visited" || st === "current") ? n.is : n.kind, big = boss ? 210 : reach ? NEAR : FAR, been = st === "visited" || st === "current";
        return '<button class="place ' + (reach ? "reach " : "") + (boss ? "boss " : "") + (been || st === "closed" ? "shut" : "") + '" data-input="place-' + id + '" ' + (look ? "" : act({ type: "go", place: id })) + (reach ? "" : ' aria-disabled="true"') + (id === (look ? s.map.at || s.map.rows[0][0] : R.reachable(s)[0]) ? " data-first" : "") + ' aria-label="' + esc(placeName(n.kind)) + '" style="left:' + (p.x - 467) + "px;top:" + p.y + 'px">' +
          img("place_" + kind, "height:" + big + "px", "off") + (A.size["place_" + kind + "_lit"] ? img("place_" + kind + "_lit", "height:" + big + "px", "lit") : "") + (been ? img("map_walked", "", "tick") : "") + "</button>";
      }).join("") + "</div>";
    });
    h += '<div id="marker">' + img("hero_marker") + "</div></div></div>";
    h += '<div class="at" style="left:' + (52 - V.hx) + 'px;top:222px"><p class="t gold" style="font-size:41px">' + word("map.act", { n: 1 }) + "</p>" + K.wrapped(word("map.act1_name"), 41, 380 + V.hx).map(function (t) { return '<p class="t" style="font-size:41px;margin-top:12px">' + t + "</p>"; }).join("") + "</div>";
    var KEY = ["fight", "hard", "rest", "shop", "strongbox", "unknown"], size = Math.min.apply(null, KEY.map(function (k) { return K.small(placeName(k), 37, 188); }));
    h += '<div class="paper" style="left:' + (1511 + V.hx) + 'px;top:253px;width:342px;height:601px">' + KEY.map(function (k, i) { return put("place_" + k, 69, 97 + i * 88, 76) + '<p class="t ink" style="left:129px;top:' + (81 + i * 88 + (37 - size) / 2) + "px;font-size:" + size + 'px">' + placeName(k) + "</p>"; }).join("") + "</div>";
    return h + (look ? K.button(K.find("deck_viewer", "btn.back"), { act: { view: "close" }, back: 1, key: "close", x: 18 - V.hx }) : "") + "</div>";
  }
  function placeName(k) { return word("map." + (k === "hard" ? "hard_fight" : k)); }
  function seek(jump) {                                                         // the sheet rolls to where the run is
    Array.prototype.forEach.call(document.querySelectorAll(".roll"), function (el) {
      var p = at(game.state.map.at), to = Math.max(0, Math.min(HIGH - el.clientHeight, p.y - el.clientHeight + 250)), from = jump && !game.state.map.at && !M.calm && !store.opts.calm ? 0 : el.scrollTop;
      if (jump && game.state.map.at) from = to;
      if (at0.top !== undefined && !jump) { el.scrollTop = at0.top; }
      P.play({ dur: Math.abs(to - from) < 4 ? 1 : jump ? 1100 : 240, at: function (t) { var k = Math.max(0, Math.min(1, t / this.dur)); return from + (to - from) * k * k * (3 - 2 * k); }, marks: {} }, function (v) { el.scrollTop = v; at0.top = v; }, { key: "roll" });
      el.onpointerdown = el.onwheel = function () { P.stop("roll"); };
    });
  }
  function feet(id) { var p = at(id); return id ? { x: p.x, y: p.y - 28 } : { x: p.x, y: p.y + 6 }; }
  function setMarker(el, x, y, hop, rot) { el.style.transform = "translate(" + (x - 467 - 38) + "px," + (y - 78 - hop) + "px) rotate(" + rot + "deg)"; }
  function placeMarker() { Array.prototype.forEach.call(document.querySelectorAll("#marker"), function (el) { var p = feet(game.state.map.at); setMarker(el, p.x, p.y, 0, 0); }); }
  async function walk(e) {
    var el = $("screen").querySelector("#marker"), ink = $("screen").querySelector("#ink");
    if (!el) return;
    hideTip(); var fl = $("bar").querySelector('[data-n="floor"]'); if (fl) fl.textContent = e.floor;
    var c = curve(e.from, e.to, bend(e.to)), a = feet(e.from), z = feet(e.to), way = M.mapPath([a, { x: c.m.x, y: c.m.y - 14 }, z]), mv = M.mapWalk(way), track = M.mapPath([c.a, c.m, c.z]);
    ink.setAttribute("d", track.d);
    P.play(mv, function (p) { setMarker(el, p.x, p.y, p.hop, p.rot); el.style.opacity = p.alpha; ink.setAttribute("stroke-dasharray", track.length + " " + track.length); ink.setAttribute("stroke-dashoffset", Math.max(0, track.length - p.ink * track.length / way.length)); }, { key: "walk" });
    await wait(mv.dur + 120);
  }

  function lift() {
    var s = game.state, n = s.reward && s.reward.rows && s.reward.open !== null ? s.reward.rows[s.reward.open].cards.length : 0, ps = M.rewardPlaces(n, 583, n > 3 ? 356 : 398);
    Array.prototype.forEach.call($("screen").querySelectorAll(".pick"), function (el, i) {
      var to = Object.assign(ps[i], { scale: i === app.offer ? (n > 3 ? 1.36 : 1.483) : (n > 3 ? 1.22 : 1.342), z: i === app.offer ? 2 : 1 });
      el.classList.toggle("lit", i === app.offer);
      if (!el.pose) { var pk = { x: 960, y: 600 }; el.pose = to; P.play(M.rewardDeal(pk, to), function (p) { pose(el, p); }, { key: el, delay: i * 80 + 60 }); }
      else P.play(M.settle(el.pose, to), function (p) { pose(el, p); }, { key: el });
    });
  }
  function leaveCards() {
    var a = lastAction || {}, deck = toStage(0, 0), d = $("bar").querySelector('[data-input="deck"]'); deck = d ? middle(d) : { x: 1736, y: 36 };
    Array.prototype.forEach.call($("screen").querySelectorAll(".pick"), function (el, i) { P.play(a.type === "takeCard" && i === a.index ? M.rewardTake(el.pose, deck) : M.rewardLeave(el.pose), function (p) { pose(el, p); }, { key: el }); });
    return wait(a.type === "takeCard" ? 330 : 160);
  }
  var lastAction = null;


  function top() { return stack[stack.length - 1]; }
  function pops() {
    var s = game.state, t = top(), c = choiceOn && s.choice, now = t ? t.page : c ? "choice" : "", box = $("pop"), old = {}, same = box.dataset.now === now + stack.length, was = K.last, h = "";
    Array.prototype.forEach.call(box.querySelectorAll("[data-scroll]"), function (x) { old[x.dataset.scroll] = x.scrollTop; });
    var find = document.activeElement && document.activeElement.hasAttribute && document.activeElement.hasAttribute("data-find") ? document.activeElement.selectionStart : -1;
    if (now) {
      K.last = "";
      h = '<div data-layer="' + now + "-" + stack.length + '">' + (t ? t.page === "map" ? '<div class="shade deep"></div>' + mapHtml(s, true) : t.page === "keeps" ? keeps() : S[t.page](t.p || {}) : S.choice(s)) + "</div>";
    }
    box.innerHTML = h; box.dataset.now = now + stack.length; if (same) quieten(box);
    var lay = K.last; if (now) K.seen[lay] = 1; K.last = was;
    stage.dataset.bar = lay && DeckLayouts[lay] && DeckLayouts[lay].some(function (it) { return it.bar; }) || t && t.page === "map" ? "up" : "";
    ["bar", "low", "hand", "field", "screen", "tut"].forEach(function (id) { $(id).inert = !!h; });
    placeMarker(); if (t && t.page === "map") seek(true);
    tidy(box, same ? old : null);
    var f = box.querySelector("[data-find]"); if (f && find >= 0) { f.focus(); f.setSelectionRange(find, find); }
    if (input) { input.refresh(); setRaised(); }
  }
  function tidy(box, tops) {                                                    // scroll positions and their rails
    Array.prototype.forEach.call(box.querySelectorAll(".scroll"), function (sc) {
      var r = sc.nextElementSibling; while (r && !r.classList.contains("rail")) r = r.nextElementSibling;
      function set() { if (!r) return; var k = sc.clientHeight / sc.scrollHeight; r.style.display = k > 0.98 ? "none" : ""; r.firstChild.style.height = Math.max(8, k * 100) + "%"; r.firstChild.style.top = sc.scrollTop / sc.scrollHeight * 100 + "%"; }
      if (tops && tops[sc.dataset.scroll]) sc.scrollTop = tops[sc.dataset.scroll]; else { var me = sc.querySelector("[data-first]"); if (me && me.offsetTop + me.offsetHeight > sc.clientHeight) me.scrollIntoView({ block: "center" }); }
      sc.onscroll = set; set();
    });
  }
  function keeps() {                                                            // every keepsake of the run, with its words
    var list = game.state.keepsakes, two = list.length > 6, w = 720;
    return '<div class="shade deep" data-shut></div><div class="page"><div class="scroll" data-scroll="keeps" style="left:200px;top:130px;width:1560px;height:800px"><div style="position:relative;height:' + (Math.ceil(list.length / 2) * 158 + 10) + 'px" data-zone="grid">' + list.map(function (k, i) {
      var d = R.KEEPSAKES[k]; return '<button class="hotspot ringed" data-input="k-' + k + '" ' + act({ view: "none" }) + (i ? "" : " data-first") + ' style="left:' + (8 + i % 2 * 780) + "px;top:" + (8 + Math.floor(i / 2) * 158) + "px;width:" + w + 'px;height:146px">' + put("keepsake_" + k, 78, 73, 124, 124) + K.line(d.name, 42, 166, 54, { c: C.brass2 }) + K.lines(K.wrapped(d.text, 29, 540).slice(0, 3), 29, 166, 90, 34) + "</button>";
    }).join("") + '</div></div><div class="rail" style="left:1790px;top:140px;height:780px"><i></i></div>' + K.button(K.find("deck_viewer", "btn.back"), { act: { view: "close" }, back: 1, key: "close" }) + "</div>";
  }

  function toast(text, kind) {
    var el = $("say"); el.innerHTML = '<span class="t ' + (kind || "") + '">' + esc(text) + "</span>";                              // the style sheet fades it in and out
  }
  var tipFor = "";
  function hideTip() { $("tip").innerHTML = ""; tipFor = ""; P.stop("tip"); }
  function tipAt(html, kind, el, side) {
    var t = $("tip"); t.innerHTML = '<div class="tip ' + kind + '">' + html + "</div>";
    var d = t.firstChild, r = el.getBoundingClientRect(), a = toStage(r.left, r.top), b = toStage(r.right, r.bottom), h = d.offsetHeight, w = 400, x, y;
    if (side === "out") { x = a.x > 900 ? b.x + 14 : a.x - w - 14; y = (a.y + b.y) / 2 - h / 2; }
    else if (side === "under") { x = (a.x + b.x) / 2 - w / 2; y = b.y + 12; } else if (side === "over") { x = (a.x + b.x) / 2 - w / 2; y = a.y - h - 14; } else { x = b.x + 18; if (x + w > 1904 + V.ex) x = a.x - w - 18; y = (a.y + b.y) / 2 - h / 2; }
    d.style.left = Math.max(14 - V.ex, Math.min(1906 + V.ex - w, x)) + "px"; d.style.top = Math.max(82 - V.ey, Math.min(1070 + V.ey - h, y)) + "px";
  }
  function termText(t, n) { var T = R.TERMS[t]; if (!n || !T) return ""; return "<p>" + T.name + " " + n + ". " + T.text.replace(/\bN\b/g, n) + (T.counts === "turns" ? " " + word("tip.turns", { n: n }) : "") + "</p>"; }
  function showTip(key, el) {
    hideTip(); if (!key || !el || aim || tut || (B && locked) || !store.opts.tooltips) return;
    var s = game.state, id = key.split("-").slice(1).join("-"), h = "", kind = "keyword", side = "", wait0 = store.opts.tooltips * 1000, after = device === "mouse" ? Math.min(wait0, key.indexOf("foe-") === 0 || key === "hero" ? wait0 / 2 : wait0) : Math.min(60, wait0);
    var B1 = function (t) { return "<b>" + esc(t) + "</b>"; }, p1 = function (t) { return "<p>" + esc(t) + "</p>"; };
    if (key === "hero" && B) {
      var n = game.incoming(); if (!n) return;
      h = B1(s.hero.name) + (n.total ? p1(word("battle.preview", { "in": n.total, guard: n.guard, lost: n.lose })) + (n.dies ? p1(word("battle.lethal")) : "") : p1(word("battle.safe"))); each(s.hero.terms, function (v, t) { h += termText(t, v); });
    } else if (key.indexOf("foe-") === 0 && B) {
      var f = s.battle && s.battle.foes.filter(function (x) { return x.id === id; })[0]; if (!f || f.dead) return;
      kind = "enemy"; h = B1(f.name) + f.intent.map(function (p) { return p1(R.intentWords(p)); }).join("") + (R.FOES[f.id0].rule ? p1(R.FOES[f.id0].rule) : "") + (f.id0 === "filing_clerk" ? p1(word("demo.boss_marks")) : ""); each(f.terms, function (v, t) { h += termText(t, v); }); if (f.guard) h += termText("guard", f.guard);
    } else if (/^keep-/.test(key) && R.KEEPSAKES[id] && el.dataset.keep) { kind = "keepsake"; side = "under"; h = B1(R.KEEPSAKES[id].name) + p1(R.KEEPSAKES[id].text) + (R.KEEPSAKES[id].story ? "<p><i>" + esc(R.KEEPSAKES[id].story) + "</i></p>" : ""); }
    else if (/^reward-/.test(key) && s.reward) { var rw = s.reward.rows[+id], d = rw && (rw.kind === "tonic" ? R.TONICS[rw.id] : rw.kind === "keepsake" ? R.KEEPSAKES[rw.id] : null); if (!d || rw.taken) return; kind = rw.kind === "keepsake" ? "keepsake" : kind; h = B1(d.name) + p1(d.text); }
    else if (/^buy-[kt]/.test(key) && s.shop) { var g = id === "k" ? R.KEEPSAKES[s.shop.keepsake.id] : R.TONICS[s.shop.tonics[+id.slice(1)].id]; kind = id === "k" ? "keepsake" : kind; side = "over"; h = B1(g.name) + p1(g.text); }
    else if (/^tonic-\d/.test(key) && tonicOpen < 0) { side = "under"; var t = R.TONICS[s.tonics[+id]]; h = t ? B1(t.name) + p1(t.text) : B1(word("tip.empty_tonic")); }
    else if (key.indexOf("place-") === 0) {
      side = "out";
      var p = s.map.nodes[id], st = game.placeState(id); h = B1(placeName(p.kind)) + (p.kind === "hard" ? p1(word("map.hint_hard")) : p.kind === "unknown" ? p1(R.unknownOdds.map(function (o) { return word("map." + o[0]) + " " + o[1] + "%"; }).join(", ")) : "") + (st === "reachable" && device === "touch" && !stack.length ? "<p><i>" + (K.lang === "de" ? "Noch einmal tippen." : K.lang === "en" ? "Tap again to go." : "Toca outra vez para ir.") + "</i></p>" : "");
      if (p.kind === "boss") { kind = "enemy"; h = B1(R.FOES.filing_clerk.name) + p1(R.FOES.filing_clerk.rule); }
      after = Math.min(after, 200);
    } else if (/^pile-/.test(key) && B) { h = B1(id === "powers" ? word("type.power") : word("pile." + id + "_name")); side = "over"; }
    else if (/^(map|deck|pause)$/.test(key) && $("bar").contains(el)) return;
    else if (key === "end" && B) { var c = game.incoming(); if (!c || !c.total) return; h = B1(word("battle.end_turn")) + p1(word("battle.preview", { "in": c.total, guard: c.guard, lost: c.lose })); side = "over"; }
    else return;
    tipFor = key;
    P.after(after, function () { if (tipFor === key && el.isConnected) tipAt(h, kind, el, side); }, "tip");
  }
  function wordTips() {                                                         // the words on the raised card
    hideTip(); if (!raised || aim || tut || !store.opts.tooltips) return;         // in the lesson only its own slip speaks
    var f = game.face(raised); f.parts.forEach(function (p, i, l) { if (p.term) for (var j = i; j--;) if (l[j].n !== undefined) { p.much = l[j].n; break; } });
    var h = f.parts.filter(function (p, i, l) { return p.term && l.findIndex(function (q) { return q.term === p.term; }) === i; }).filter(function (p) { return R.TERMS[p.term]; }).map(function (p) { return "<b>" + R.TERMS[p.term].name + "</b><p>" + R.TERMS[p.term].text.replace(/\bN\b/g, p.much || "that") + "</p>"; }).join("");
    if (!h) return;
    var uid = raised; tipFor = "card";
    P.after(Math.max(200, store.opts.tooltips * 1000), function () { if (raised !== uid || aim) return; var el = cardEl(uid); if (!el) return; tipAt(h, "keyword", el); var d = $("tip").firstChild, x = el.pose.x, half = CARD_W * M.FOCUS / 2 + 18;
      d.style.left = (x <= 970 ? x + half : x - half - 400) + "px"; d.style.top = 800 + V.ey - d.offsetHeight + "px"; }, "tip");
  }

  function clearPreview() { each(B.units, function (u) { if (u.forecastEl) u.forecastEl.innerHTML = ""; u.plusEl.textContent = ""; if (u.id !== "hero") segment(u, 0, 0); }); }
  function preview(target) {
    if (!B) return;
    clearPreview(); if (running) return; coming();
    var a = aim ? aim.action : raised ? { type: "play", card: raised } : null;
    if (!a) return;
    if (a.type === "play" && aim) { var el = cardEl(a.card); if (el) cardWrite(el, game.face(a.card, target)); }
    var needs = a.type === "play" ? game.face(a.card).target === "enemy" : true;
    if (needs && !target) return;
    var f = game.forecast(target ? Object.assign({}, a, { target: target }) : a);
    if (!f.ok) return;
    if (!store.opts.preview) return;
    each(f.foes, function (x, id) {
      var u = B.units[id]; if (!u) return; segment(u, x.after, u.health);
      u.forecastEl.innerHTML = '<span class="' + (x.lethal ? "down" : "") + '">' + (x.lethal ? word("demo.defeated") : x.lost ? "-" + x.lost : word("demo.blocked")) + "</span>";
    });
    if (f.guard) B.units.hero.plusEl.textContent = "+" + f.guard;
  }
  function onAim(a) {
    if (!a) {
      var d = drag; aim = null; drag = null; if (V.small) hand(); $("arrow") && ($("arrow").innerHTML = "");
      if (B) { if (d) cardEl(d.uid) && cardEl(d.uid).classList.remove("held", "lit"); B.hand.forEach(function (u) { cardWrite(cardEl(u), game.state.cards[u] && game.state.battle ? game.face(u) : cardEl(u).lastFace || JSON.parse(cardEl(u)._f)); }); setRaised(); layout(150); preview(); }
      return;
    }
    var first = !aim, p = toStage(a.x, a.y), uid = a.key.indexOf("card-") === 0 ? a.key.slice(5) : null;
    aim = a; pointer = p; if (first && V.small) hand();                            // on a phone the raised card steps back, so the enemy behind it can be pressed
    if (first) {
      hideTip(); aimT = 0; P.play(M.aimGrow(), function (v) { aimT = v; }, { key: "aim" });
      if (uid && a.dragging && cardEl(uid).dataset.needs !== "target") { P.stop(cardEl(uid)); drag = { uid: uid, free: true, d: new M.Drag(cardEl(uid).pose, p.x, p.y) }; cardEl(uid).classList.add("held", "raised"); }
      raised = null; setRaised(); layout(150);
    }
    if (!drag) preview(a.target);
  }
  var arrow = [];
  function drawAim(dt) {
    if (!aim) return;
    if (drag) {
      var el = cardEl(drag.uid), p = drag.d.update(dt * 1, pointer.x, pointer.y); pose(el, p); el.classList.toggle("lit", $("field").hasAttribute("data-aimed")); return;
    }
    var box = $("arrow"), from, to = pointer, c = aim.key.indexOf("card-") === 0 ? cardEl(aim.key.slice(5)) : null;
    if (!box) return;
    if (c) from = { x: c.pose.x, y: c.pose.y - CARD_H * c.pose.scale / 2 + 14 }; else { var t = $("bar").querySelector('[data-input="' + aim.key + '"]'); if (!t) return; from = middle(t); }
    if (aim.target && !aim.dragging && device !== "mouse") { var u = B.units[aim.target]; to = { x: u.x, y: u.y }; }
    var r = M.aim(from, to, { grow: aimT, gap: 30 }), h = r.body.map(function (q, i) { return img(i ? "arrow_body" : "arrow_tail", "transform:translate(" + q.x.toFixed(1) + "px," + q.y.toFixed(1) + "px) rotate(" + (q.rot - 90).toFixed(1) + "deg) scale(" + q.scale.toFixed(3) + ")"); }).join("");
    box.innerHTML = h + img("arrow_head", "transform:translate(" + r.head.x.toFixed(1) + "px," + r.head.y.toFixed(1) + "px) rotate(" + (r.head.rot - 90).toFixed(1) + "deg)", "head");
  }


  var ended = 0;
  function finishRun() {
    var s = game.state, r = s.result, sl = slot(), goal = 300, before = sl.points; ended = ms();
    app.gain = { before: before, after: before + r.total, goal: goal }; app.levelled = 0; app.fresh = [];
    if (sample) return;
    began = 0; sl.runs++; sl.minutes += ended / 60000; sl.run = null;
    if (r.won) {
      sl.wins++; s.deck.map(function (u) { return s.cards[u].id; }).filter(function (id, i, l) { return l.indexOf(id) === i; }).forEach(function (id) { sl.won[id] = (sl.won[id] || 0) + 1; });
      if (s.level >= sl.level && sl.level < 10) app.levelled = sl.level = s.level + 1;
    }
    var next = A.locked.filter(function (id) { return R.CARDS[id] && sl.opened.indexOf(id) < 0; })[0];
    sl.points = before + r.total;
    if (sl.points >= goal) { sl.points %= goal; if (next) { sl.opened.push(next); app.fresh = [next]; } }
    sl.history.unshift({ won: r.won, gaveUp: r.gaveUp, floor: r.floor, points: r.total, hero: s.hero.name, ms: ended, coins: s.coins, level: s.level, seed: s.seed, keepsakes: s.keepsakes, deck: s.deck.map(function (u) { return { id: s.cards[u].id, up: s.cards[u].up }; }),
      path: s.map.walked.map(function (id) { var n = s.map.nodes[id]; return n.is && n.is !== "event" ? n.is : n.kind; }) });
    sl.history = sl.history.slice(0, 20); keep();
  }

  var tut = 0, teach = false;
  function lessonCard() { return B && B.hand.filter(function (u) { return game.state.cards[u] && game.state.cards[u].id === "brace"; })[0]; }
  function startLesson() { tut = lessonCard() ? 1 : 2; lesson(); }
  function endLesson() { var was = tut; tut = 0; $("tut").innerHTML = ""; P.stop("lesson"); if (was) { slot().taught = true; if (!sample) keep(); } }
  function lesson() {
    if (!tut || !B || !game.state.battle) return;
    var b = game.state.battle;
    if (tut === 1 && b.played) tut = 2;
    if (b.turn > 1) { var t = teach; endLesson(); if (t) { teach = false; base_(prior || "title"); } return; }
    P.after(230, drawLesson, "lesson");
  }
  function drawLesson() {
    if (!tut || !B || running) return;
    var box = function (el, m) { var r = el.getBoundingClientRect(), a = toStage(r.left, r.top), z = toStage(r.right, r.bottom); return [a.x - m, a.y - m, z.x - a.x + 2 * m, z.y - a.y + 2 * m]; }, holes = [], at, side, key = ["", "tut.brace", "tut.focus", "tut.end"][tut], text = word(key), glove = "";
    if (tut === 1) {
      var u = B.units[Object.keys(B.units).filter(function (k) { return k !== "hero" && !B.units[k].dead; })[0]], c = cardEl(lessonCard()), n = game.incoming(); if (!u || !c) return;
      if (n && n.total) text = text.replace("7", n.total); else { tut = 2; return drawLesson(); }
      holes.push(box(u.intentEl, 14)); var q = box(c, 0); holes.push(q); at = q; side = q[0] + q[2] / 2 < 1200 ? "right" : "left";
      glove = K.at("tut_glove", q[0] + q[2] / 2 - 44, q[1] + q[3] * 0.16 - 184);
    } else if (tut === 2) { at = box($("low").querySelector(".counter"), 6); holes.push(at); side = "right"; }
    else { at = box($("end"), 4); holes.push(at); side = "left"; }
    var ls = K.wrapped(text, 28, 380), w = 48 + Math.max.apply(null, ls.map(function (t) { return K.wide(t, 28); })), h = 64 + ls.length * 38, x = side === "right" ? at[0] + at[2] + 30 : at[0] - w - 30, y = Math.min(1040 + V.ey - h, Math.max(130, at[1] + at[3] / 2 - h / 2 - 12)), d = "M" + (-V.ex) + " " + (72 - V.ey) + "H" + (1920 + V.ex) + "V" + (1080 + V.ey) + "H" + (-V.ex) + "Z", sg = K.sign("ok", "position:absolute;right:16px;bottom:-22px");
    holes.forEach(function (o) { d += "M" + (o[0] + 16) + " " + o[1] + "h" + (o[2] - 32) + "l16 16v" + (o[3] - 32) + "l-16 16h" + (32 - o[2]) + "l-16 -16v" + (32 - o[3]) + "Z"; });
    var skipT = word("tut.skip"), sw = K.wide(skipT, 34);
    $("tut").innerHTML = '<svg style="position:absolute;left:0;top:0;width:1920px;height:1080px;overflow:visible"><path d="' + d + '" fill="' + C.ink + '" opacity=".5" fill-rule="evenodd"/>' + holes.slice(0, tut === 1 ? 1 : 9).map(function (o) { return '<rect x="' + o[0] + '" y="' + o[1] + '" width="' + o[2] + '" height="' + o[3] + '" rx="12" fill="none" stroke="' + C.outline + '" stroke-width="10"/><rect x="' + o[0] + '" y="' + o[1] + '" width="' + o[2] + '" height="' + o[3] + '" rx="12" fill="none" stroke="' + C.glow + '" stroke-width="5"/>'; }).join("") + "</svg>" + glove +
      '<button class="slip" ' + (tut === 2 ? 'data-input="tut-next" data-zone="tut" ' + act({ view: "lesson" }) : "disabled") + ' style="left:' + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + 'px">' + K.img("tut_point_" + (side === "right" ? "left" : "right"), side === "right" ? "left:-26px;top:" + (h / 2 - 16) + "px" : "right:-26px;top:" + (h / 2 - 16) + "px") + K.line(word("tut.step", { a: tut, b: 3 }), 32, 76, 36, { a: "middle", c: C.ink, o: 0 }) + K.lines(ls, 28, 24, 78, 38, { c: C.ink, o: 0 }) + "</button>" +
      '<button class="hotspot textual" data-input="tut-skip" data-zone="tut" ' + act({ view: "lesson", skip: 1 }) + ' style="left:' + (1880 - sw + V.hx) + "px;top:" + (120 - V.ey) + "px;width:" + (sw + 16) + 'px;height:52px">' + K.line(skipT, 34, sw + 8, 36, { a: "end", c: "#d9c08c" }) + "</button>";
    input.refresh();
  }

  var turn = 0, busy = false, picks, S;
  function base_(page, p) {
    turn++; running = null; queue = []; locked = false; endNext = false; P.paused = false; busy = true;
    var mine = turn;
    return (async function () {
      await veil(1); if (mine !== turn) return;
      closeBattle(); stack = []; choiceOn = false; base0 = p || {}; render(page); await decoded($("screen")); busy = false; await veil(0);
      if (page === "banner") setTimeout(function () { if (mine === turn && shown === "banner" && !sample) S.do.skip(); }, 3800);
    })();
  }
  function goto(state) {                                                        // shows the game wherever it is: a saved run, or a prepared one
    game.load(state); var s = game.state, b = s.battle, mine = ++turn;
    running = null; queue = []; locked = false; endNext = false; P.paused = false; busy = true;
    return (async function () {
      await veil(1); if (mine !== turn) return; closeBattle(); stack = []; choiceOn = false; P.paused = false; pops(); resetPicks();
      if (s.screen === "battle") {
        shown = "battle"; showScene(A.foes[b.foes[0].id0].size === "boss" ? "boss" : "battle"); $("screen").innerHTML = ""; B0.health = s.hero.health; openBattle({ draw: b.draw, foes: b.foes });
        B.count = { draw: b.draw.length, discard: b.discard.length, spent: b.spent.length, powers: b.powers.length }; B.focus = s.hero.focus; B.side = "hero";
        var H = B.units.hero; H.guard = s.hero.guard; H.terms = Object.assign({}, s.hero.terms); shield(H); terms(H);
        b.foes.forEach(function (f) { var u = B.units[f.id]; u.intent = f.intent; intent(u); if (f.dead) { u.dead = true; u.el.style.display = "none"; } });
        b.hand.forEach(function (u) { B.hand.push(u); $("hand").appendChild(B.cards[u] = newCard(u, game.face(u))); }); B.hand.forEach(function (u) { var e = B.cards[u]; e.pose.face = true; e.pose.alpha = 1; });
        counts(); counter(); layout(0); drawBar(true); marks();
        if (s.choice) { choiceOn = true; pops(); }
      } else { render(s.screen === "end" ? (s.result.won ? "victory" : "defeat") : s.screen); if (s.choice) { choiceOn = true; pops(); } }
      await decoded(stage); busy = false; await veil(0); input.refresh(); setRaised();
    })();
  }

  function rich(level) {
    var s = R.newRun({ seed: "k7m2qx", wins: 1, level: level || 4 }), n = 0;
    s.coins = 214; s.hero.health = 56; s.keepsakes = ["bent_key", "pocket_lamp", "moth_jar", "tin_flask", "clerks_whistle", "tide_table"].filter(function (k) { return R.KEEPSAKES[k]; });
    Object.keys(R.KEEPSAKES).some(function (k) { if (s.keepsakes.length < 6 && s.keepsakes.indexOf(k) < 0 && R.KEEPSAKES[k].rarity === "common") s.keepsakes.push(k); return s.keepsakes.length > 5; });
    var T = Object.keys(R.TONICS); s.tonics = [T[0], T[4], null];
    ["wet_floor", "crowbar", "locked_drawer", "quick_hands", "fire_axe", "sandbags", "boat_hook", "index_system", "paper_cut"].filter(function (c) { return R.CARDS[c]; }).forEach(function (c, i) { s.cards["x" + i] = { uid: "x" + i, id: c, up: i % 3 === 0, boost: 0, temp: false }; s.deck.push("x" + i); });
    s.screen = "map";
    for (n = 0; n < 5; n++) { var id = R.reachable(s)[0]; s.map.at = id; s.map.walked.push(id); s.floor++; }
    return s;
  }
  function to(s, kind, foes) { var id = R.reachable(s)[0]; s.map.nodes[id].kind = kind; if (foes) s.map.nodes[id].foes = foes; return R.step(s, { type: "go", place: id }).state; }
  function step(s, a) { return R.step(s, a).state; }
  function prize(from, rows, open) { var s = rich(); s.screen = "reward"; s.reward = { from: from, rows: rows, open: open === undefined ? null : open }; if (open !== undefined) s.screen = "cards"; return s; }
  var LOOT = function () { return [{ kind: "coins", value: 17, taken: false }, { kind: "tonic", id: Object.keys(R.TONICS)[1], taken: false }, { kind: "keepsake", id: Object.keys(R.KEEPSAKES)[7], taken: false }, { kind: "cards", taken: false, cards: [{ id: "fire_axe", up: false }, { id: "sandbags", up: true }, { id: "paper_cut", up: false }] }]; };
  function fight(foes, kind) { return function () { return to(rich(), kind || "fight", foes); }; }
  function over(won) {
    var s = rich(); if (won) { while (s.floor < 15) { var id = R.reachable(s)[0]; if (!id) break; s.map.at = id; s.map.walked.push(id); s.floor++; } s.tally = { battles: 7, hard: 2, clean: 3, boss: 1 }; } else s.tally = { battles: 4, hard: 1, clean: 2, boss: 0 };
    s = step(s, { type: "giveUp" }); s.result.won = won; s.result.gaveUp = false; if (!won) { s.result.killer = "drowned_postman"; s.result.blow = 14; } return s;
  }
  var WAY = { f: "fight", h: "hard", r: "rest", s: "shop", b: "strongbox", u: "unknown", B: "boss" };
  var RUNS = function () {
    var s = rich();
    return [[1, "fufsfhrubfhufsrB", 305, 51.7, 212, 18, 6, 4, "k7m2q0"], [0, "ffufhfrubfh", 130, 27.2, 143, 15, 4, 4, "p3x9t4"], [0, "fsufufhrbfuhfurB", 155, 49.1, 96, 17, 5, 4, "h8v5r2"], [2, "fufs", 45, 8.5, 119, 12, 2, 3, "c6n4w7"], [1, "ffusfrhfbhurfsrB", 280, 55.8, 88, 18, 6, 3, "z2j7f1"]].map(function (q) {
      return { won: q[0] === 1, gaveUp: q[0] === 2, floor: q[1].length, points: q[2], hero: s.hero.name, ms: q[3] * 60000, coins: q[4], level: q[7], seed: q[8], keepsakes: s.keepsakes.slice(0, q[6]),
        deck: s.deck.slice(0, q[5]).map(function (u) { return { id: s.cards[u].id, up: s.cards[u].up }; }), path: q[1].split("").map(function (k) { return WAY[k]; }) };
    });
  };
  function pageOf(name, before) { return function () { game.load(rich()); if (before) before(); return base_(name); }; }
  function popOf(name, p, state) { return async function () { await goto((state || rich)()); stack = [{ page: name, p: p || {} }]; pops(); }; }
  function SCREENS() {
    var w = word, st = function (f) { return function () { return goto(f()); }; }, T = w("menu.new_run");
    return [
      [w("sys.loading"), async function () { game.load(rich()); await base_("loading"); progress(0.46); }], [w("btn.title"), pageOf("title")], [w("save.slot", { n: "1\u20133" }), pageOf("profiles")], [w("demo.hero"), pageOf("choose_hero")], [w("level.name"), pageOf("difficulty")], [w("map.act", { n: 1 }), pageOf("banner")],
      [w("demo.gift"), st(function () { var s = rich(); s.screen = "gift"; s.floor = 0; return s; })], [w("map.act1_name"), st(rich)], [w("map.fight") + " 1", st(fight(["rust_hound"]))], [w("map.fight") + " 2", st(fight(["drawer_clerk", "key_crab"]))], [w("map.fight") + " 3", st(fight(["damp_ledger", "stamp_hopper", "key_crab"]))], [w("map.fight") + " 4", st(fight(["gull_inspector", "damp_ledger"]))],
      [w("map.hard_fight") + " 1", st(fight(["cabinet_mimic"], "hard"))], [w("map.hard_fight") + " 2", st(fight(["drowned_postman"], "hard"))], [R.FOES.filing_clerk.name, st(fight(["filing_clerk"], "boss"))], [R.FOES.harbour_master.name, st(fight(["harbour_master"], "boss"))], [w("btn.tutorial"), function () { return lessonNow(); }],
      [w("pile.draw_name"), popOf("pile", { zone: "draw" }, fight(["key_crab"]))],
      [w("battle.won"), st(function () { return prize("fight", LOOT()); })], [w("reward.title"), st(function () { return prize("fight", LOOT(), 3); })], [w("map.strongbox"), st(function () { return prize("strongbox", [{ kind: "keepsake", id: Object.keys(R.KEEPSAKES)[9], taken: false }, { kind: "coins", value: 48, taken: false }]); })],
      [w("map.shop"), st(function () { return to(rich(), "shop"); })], [w("shop.remove"), st(function () { return step(to(rich(), "shop"), { type: "buy", item: "removal" }); })], [w("remove.ask", { card: R.CARDS.jab.name }), async function () { var s = step(to(rich(), "shop"), { type: "buy", item: "removal" }); s = step(s, { type: "choose", card: s.choice.cards[0] }); await goto(s); app.asking = true; pops(); }],
      [w("map.rest"), st(function () { return to(rich(), "rest"); })], [w("demo.upgrade"), st(function () { return step(to(rich(), "rest"), { type: "improve" }); })], [w("btn.improve"), async function () { await goto(step(to(rich(), "rest"), { type: "improve" })); app.compare = "x1"; pops(); }],
      [w("map.event") + " 1", eventAt(0)], [w("map.event") + " 2", eventAt(1)], [w("map.event") + " 3", eventAt(2)], [w("map.event") + " 4", eventAt(3)], [w("map.event") + " 5", eventAt(4)],
      [w("map.act_cleared", { n: 1 }), st(function () { var s = over(true); s.result = null; s.screen = "cleared"; s.cleared = { offer: ["dead_line", "shift_bell", "tall_boots"] }; return s; })],
      [w("end.victory_title"), end(true, "victory")], [w("history.loss"), end(false, "defeat")], [w("end.see_run"), end(true, "summary")], [K.say("unlock.card", { name: "|" }).split(":")[0], async function () { await end(true, "victory")(); app.fresh = ["closing_time", "kick_the_door"]; app.next = "title"; return base_("unlock"); }],
      [w("pile.deck_name"), popOf("deck")], [R.CARDS.fire_axe.name, popOf("card", { id: "fire_axe", list: ["fire_axe", "sandbags", "index_system", "jab", "brace"] })], [w("confirm.give_up", { n: 0 }, 0), popOf("giveup")], [w("menu.settings"), popOf("settings", { tab: "game" })], [w("set.controls"), popOf("settings", { tab: "controls" })], [w("set.access"), popOf("settings", { tab: "access" })],
      [w("pause.how"), popOf("glossary")], [w("menu.collection"), popOf("collection")], [w("col.tab_enemies"), popOf("collection", { tab: "enemies" })], [w("menu.history"), async function () { await goto(rich()); stack = [{ page: "history", p: { list: RUNS() } }]; pops(); }], [w("pause.title"), popOf("pause", {}, fight(["key_crab"]))]
    ].map(function (q) { return [q[0].replace(/[?.:]$/, ""), q[1]]; });
    function eventAt(i) { return st(function () { var s = rich(); s.screen = "event"; s.event = { id: Object.keys(R.EVENTS)[i], done: null, text: "" }; return s; }); }
    function end(won, page) { return async function () { game.load(over(won)); finishRun(); if (won) app.levelled = 5; return base_(page); }; }
  }
  function lessonNow() {
    var s; prior = /^(title|profiles)$/.test(shown) || sample ? "title" : prior;
    for (var i = 0; i < 60; i++) { s = R.newRun({ seed: "lesson" + i }); s.screen = "map"; s = to(s, "fight", ["rust_hound"]); if (s.battle.foes[0].intent[0].value && s.battle.hand.some(function (u) { return s.cards[u].id === "brace"; })) break; }
    sample = true; teach = true;
    return goto(s).then(function () { startLesson(); });
  }
  function progress(k) {
    var f = $("screen").querySelector("#depth"), p = $("screen").querySelector("#deep"); if (!f) return;
    f.style.height = 910 * k + "px"; p.style.transform = "translateY(" + 890 * k + "px)";
  }

  var app = {
    KEEP_X: KEEP_X,
    game: game, front: { level: 1, mods: [], mod: "" }, offer: 1, sort: "az", compare: null, asking: false, gain: { before: 0, after: 0, goal: 300 }, levelled: 0, fresh: [], next: "title",
    opts: store.opts, store: store, DEFAULTS: DEFAULTS, KEYS: KEYS, blank: blank, keep: keep, apply: apply, slot: slot,
    top: function () { return Math.min(10, sample ? 7 : slot().level); }, saved: function () { return slot().run; }, device: function () { return device; }, shown: function () { return shown; }, calm: function () { return M.calm; }, wait: wait, say: function (t, k) { toast(t, k); },
    ms: function () { return ended || ms(); }, input: function () { return input; }, redraw: redraw, store_run: storeRun,
    base: function (page) { if (/^(title|profiles)$/.test(page)) { if (began) { spent = ms(); began = 0; } sample = false; } if (page === "choose_hero") { sample = false; app.front.level = Math.min(app.front.level, app.top()); } return base_(page); },
    close: function () { stack.pop(); P.paused = !!stack.length && !!running; pops(); drawBar(); if (B) lesson(); }, param: function (p) { if (top()) top().p = p; else base0 = p; redraw(); },
    act: function (a) { choose(a); return running || Promise.resolve(); }, lesson: lessonNow,
    points: function () { return step(game.state, { type: "giveUp" }).result.total; },
    newRun: function (o) { sample = false; teach = false; ended = 0; game.restart(Object.assign({ wins: slot().wins, seed: query.get("seed") || "" }, o)); spent = 0; began = Date.now(); if (o.level >= 1) storeRun(); base_("banner"); },
    jump: function (q) { if (began) { storeRun(); spent = ms(); began = 0; } sample = true; ended = 0; teach = false; tut = 0; q[1](); }
  };
  Object.defineProperty(app, "SCREENS", { get: SCREENS });
  S = DeckScreens(app); picks = app.picked;
  S.do["continue"] = function () { var r = slot().run; if (!r) return; sample = false; ended = 0; spent = r.ms; began = Date.now(); goto(r.state); };
  S.do.skip = function () { if (shown !== "banner" || busy) return; resetPicks(); base_("gift"); };
  S.loading = function () {
    var d = K.items("loading"), g = d.filter(function (it) { return Array.isArray(it.k); });
    return K.page("loading", { "t:load.tip": function (it) { return K.line(word("load.tip"), it.z, it.x, it.y, { c: it.c, o: it.o ? 1 : 0 }); }, "t:of your next turn.": 0,
      "t:Guard is gone at the start": function (it) { return K.lines(K.wrapped(word("load.tip_guard"), it.z, 640), it.z, it.x, it.y, 55, { c: it.c, o: it.o ? 1 : 0 }); }, drop: function (it) { return it === g[0] || it === g[2]; }, add: (window.DeckDemo.ready ? "" : S.plate()) + '<div class="g" style="left:' + g[0].x + "px;top:" + g[0].y + 'px">' + K.at("depth_track", 8, 24, 16, 910) + '<span class="cut" id="depth" style="left:8px;top:24px;width:16px;height:0">' + K.at("depth_fill", 0, 0, 16, 910) + '</span><span id="deep" style="position:absolute;left:7.9px;top:7px">' + K.at("depth_pointer", 0, 0) + "</span></div>" });
  };

  var endNext = false, wasDrag = false, wasRaised = false;
  function onAction(a, info) {
    if (fresh && (device === "keys" || device === "pad") && input.state().focus === info.key && !info.shortcut) return;
    if (busy) return;
    hideTip();
    if (tonicOpen >= 0 && a.view !== "tonic") { tonicOpen = -1; drawBar(); }
    return a.view ? view(a, info) : choose(a);
  }
  function choose(a) {                                                          // an action of the game itself
    lastAction = a;
    if (device === "touch" && a.type === "play" && !a.target && !wasRaised && !wasDrag) return;             // the first tap raises a card, the next one plays it
    if (device === "touch" && a.type === "go" && touchPlace !== a.place && game.check(a).ok) { touchPlace = a.place; return; }
    if (locked) { P.speed = Math.max(base, 2.5); return; }                       // pressing on during the enemy's turn hurries it along
    if (running && a.type === "endTurn") { endNext = true; P.speed = Math.max(base, 2.5); return; }   // the last card finishes first
    if (a.type === "giveUp") { stack = []; P.paused = false; }
    var r = game.act(a);
    if (!r.ok) return;
    touchKey = null; if (a.type === "giveUp") pops();
    if (B) marks(); $("tut").innerHTML = "";
    run();
    input.refresh();
  }
  function view(a, info) {
    if (a.view === "none") return;
    if (a.view === "lesson") { if (a.skip) { var t = teach; endLesson(); teach = false; if (t) base_(prior || "title"); else input.refresh(); return; } if (tut === 2) { tut = 3; lesson(); } return; }
    if (a.view === "tonic") { tonicOpen = a.slot === tonicOpen ? -1 : a.slot; hideTip(); drawBar(); input.refresh(); input.focus(tonicOpen >= 0 ? "tonic-use" : "tonic-" + Math.max(0, a.slot)); return; }
    if (a.view === "pick") { if (app.offer === a.index) return choose({ type: "takeCard", index: a.index }); return pick(a.index); }
    if (a.view === "do") return S.do[a.f](a.a, info);
    if (a.view === "base") return app.base(a.page);
    if (a.view === "param") return app.param(a.p);
    if (a.view === "close") return app.close();
    if (a.view === "open") {
      if (a.page === "map" && shown === "map") return toast(word("demo.sample"), "neutral");
      if (running && !B) return;                                                 // between two places: nothing to stop
      stack.push({ page: a.page, p: a.p || {} }); P.paused = !!running; drawBar(); pops();
    }
  }
  function pick(i) { if (i === app.offer) return; app.offer = i; var t = $("screen").querySelector('[data-input="take"]'); if (t) t.dataset.action = JSON.stringify({ type: "takeCard", index: i }); lift(); }
  function onFocus(key, el) {
    if (!device || device === "mouse") return;                                   // the mouse has its own: what it is over
    showTip(key, el); setRaised(); if (B) endButton();
    if (device === "touch" || busy) return;
    if (/^offer-/.test(key)) pick(+key.slice(6));
    if (el.hasAttribute("data-pick")) { var a = JSON.parse(el.dataset.action); S.do[a.f](a.a, { focus: true }); }
  }
  function hover(e) {
    var el = document.elementFromPoint(e.clientX, e.clientY); el = el && el.closest("[data-input]");
    var key = el && stage.contains(el) ? el.dataset.input : null;
    if (key === hoverKey) return;
    hoverKey = key; if (aim) return;
    if (!key || key.indexOf("card-") !== 0) showTip(key, el);
    setRaised(); if (B) endButton();
  }
  var slide = null;
  function slideTo(e) {
    var r = slide.getBoundingClientRect(), k = slide.dataset.slide, v = Math.round(Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)));
    if (v === store.opts[k]) return; store.opts[k] = v;
    slide.querySelector(".cut").style.width = 6 + 4.4 * v + "px"; slide.lastElementChild.style.left = 4.4 * v - 23 + "px"; slide.nextElementSibling.querySelector("text").textContent = v;
  }
  document.addEventListener("pointermove", function (e) { if (slide) return slideTo(e); if (e.pointerType === "mouse") { pointer = toStage(e.clientX, e.clientY); hover(e); } });
  document.addEventListener("pointerdown", function (e) {
    var q = function (s) { return e.target.closest && e.target.closest(s); }, el = q("[data-input]");
    slide = q("[data-slide]"); if (slide) return slideTo(e);
    if (tonicOpen >= 0 && !q("[data-zone=tonic],[data-zone=tonics],[data-target]")) { tonicOpen = -1; drawBar(); input.refresh(); }
    if (q("[data-shut]") && stack.length) return app.close();
    if (e.pointerType === "mouse") return;
    var key = el ? el.dataset.input : null;
    wasRaised = !!raised && key === keyOf(raised);
    if (key && key.indexOf("card-") === 0) { touchKey = key; return setRaised(); }
    if (key !== touchKey) { touchKey = null; setRaised(); if (!key) { hideTip(); touchPlace = null; } }
  });
  document.addEventListener("pointerup", function () { wasDrag = !!drag; if (slide) { slide = null; apply(); redraw(); } }, true);
  document.addEventListener("input", function (e) { if (e.target.hasAttribute("data-find") && top()) { top().p = Object.assign({}, top().p, { find: e.target.value }); pops(); } });

  P.onFrame = function (p) {
    var now = p.sceneTime, dt = now - (P.last || 0); P.last = now;
    drawAim(dt);
    var l = $("scene").querySelector("img.lamp"), w = $("scene").querySelector("img.water");
    if (l && shownScene === "battle") l.style.transform = "rotate(" + lamp.at(now) + "deg)";
    if (w) w.style.transform = M.calm ? "" : "translateX(" + (Math.sin(now / 2600) * 7).toFixed(2) + "px)";
  };
  var lamp = new M.Lamp();

  document.body.insertAdjacentHTML("beforeend", '<div id="probe"></div><svg width="0" height="0" style="position:absolute"><filter id="flat"><feFlood flood-color="' + C.paper3 + '"/><feComposite in2="SourceGraphic" operator="in"/></filter></svg>');
  var pics = [];
  function controls() {
    return DeckInput.attach({ root: stage, onAction: onAction, onFocus: onFocus, onAim: onAim, onDevice: function (d) { device = d; fresh = true; setTimeout(function () { fresh = false; }, 0); if (d !== "mouse") hoverKey = null; hideTip(); if (B) marks(); if (input) setRaised(); } });
  }
  async function start() {
    $("turn").textContent = word("demo.turn");
    await document.fonts.load("40px Display");
    apply(); fit(); game.load(rich()); render("loading"); await decoded($("screen")); P.start();
    var names = Object.keys(A.size), files = A.files || ["pieces.js"], total = names.length * 2, n = 0;
    await Promise.all(files.map(function (f) { return new Promise(function (r) { var s = document.createElement("script"); s.src = "art/" + f; s.onload = s.onerror = function () { progress(++n / files.length / 2); r(); }; document.body.appendChild(s); }); }));
    n = 0;
    await Promise.all(names.map(function (name) { return new Promise(function (r) { var i = new Image(); i.onload = i.onerror = function () { n++; progress((names.length + n) / total); r(); }; i.src = url(name); pics.push(i); }); }));
    input = controls();
    await base_("title"); store.seen = true; keep();
    window.DeckDemo.ready = true;
  }
  addEventListener("resize", function () { if (shown) fit(); });
  document.addEventListener("fullscreenchange", truth);
  addEventListener("pagehide", storeRun);
  window.DeckDemo = { game: game, app: app, player: P, input: function () { return input; }, view: function () { return { B: B, running: !!running, locked: locked, raised: raised, shown: shown, stack: stack, choice: choiceOn, busy: busy, tut: tut, sample: sample }; }, ready: false, pics: pics };
  start();
})();
