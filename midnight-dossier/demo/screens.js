var DeckScreens = function (app) {
  "use strict";
  var P = DeckPage, R = DeckRules, A = DeckArt, C = A.color, D = DeckData, say = P.say, page = P.page, line = P.line, put = P.put, esc = P.esc;
  var S = {}, DO = {};                                                           // the screens; what their controls do
  var RUN = D.run.screens, LEVEL = null;
  (function find(o) { if (o && typeof o === "object") { if (o.id === "difficulty" && o.modifiers) LEVEL = o; else Object.keys(o).forEach(function (k) { find(o[k]); }); } })(D);
  var MODS = LEVEL.modifiers, INK = C.ink, WOOD = C.wood0, QUIET = C.brass3 && "#d9c08c";
  function doit(f, a) { return { view: "do", f: f, a: a }; }
  function open(name, p) { return { view: "open", page: name, p: p || {} }; }
  var CLOSE = { view: "close" };
  function back(more) { return Object.assign({ act: CLOSE, back: 1, key: "back" }, more); }
  function flat(o) { return { a: o && o.a, c: INK, o: 0, room: o && o.room }; }
  function byName(a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; }
  function count(key, n, v) { return say(key, Object.assign({ n: n }, v)); }
  function para(text, size, x, y, w, step, o) { return P.lines(P.wrapped(text, size, w), size, x, y, step, o); }
  function hot(key, act, x, y, w, h, html, more, cls) { return '<button class="hotspot ' + (cls || "") + '" data-input="' + key + '" ' + P.act(act) + " " + (more || "") + ' style="left:' + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + 'px">' + (html || "") + "</button>"; }
  function rail(x, y, h, w) { return '<div class="rail" style="left:' + x + "px;top:" + y + "px;height:" + h + "px;width:" + (w || 32) + 'px"><i></i></div>'; }
  function scroller(id, x, y, w, h, html) { return '<div class="scroll" data-scroll="' + id + '" style="left:' + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + 'px">' + html + "</div>"; }
  function clock(ms) { var t = Math.floor(ms / 1000), z = function (n) { return (n < 10 ? "0" : "") + n; }; return Math.floor(t / 3600) + ":" + z(Math.floor(t / 60) % 60) + ":" + z(t % 60); }
  function deckOf() { var s = app.game.state; return s.deck.map(function (u) { return { uid: u, face: app.game.face(u) }; }); }
  function number(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, P.lang === "en" ? "," : P.lang === "de" ? "." : " "); }

  S.title = function () {
    var run = app.saved(), s = run && run.state, h = {
      "menu.continue": { key: "continue", off: !run, act: doit("continue"), first: !!run, more: 'data-zone="menu"', now: run ? "normal" : "disabled" },
      "t:menu.saved_at": run ? { n: s.floor, hp: s.hero.health, max: s.hero.max } : 0, "t:menu.version": { n: "1.0" },
      "menu.new_run": { act: { view: "base", page: "choose_hero" }, key: "new", first: !run }, "menu.collection": { act: open("collection"), key: "collection" }, "menu.history": { act: open("history"), key: "history" },
      "menu.settings": { act: open("settings", { tab: "game" }), key: "settings" }, "menu.quit": { act: { view: "base", page: "profiles" }, key: "quit", back: 1, nosign: 1 }
    };
    if (!run) { delete h["menu.continue"]; h.drop = function (it) { return it.f === "button"; }; }
    var room = 1890 - P.wide(say("demo.all"), 36) - 52;
    return page("title", Object.assign(h, { dusk: 80, add: S.plate() + link("all", open("all"), 1890, 40) + link("kit", open("kit"), room, 40) + link("get", doit("get"), 1890, 110, C.brass2) +
      (document.fullscreenEnabled ? link("full", doit("full"), 1890 - P.wide(say("demo.get"), 36) - 52, 110, "", document.fullscreenElement ? "demo.full" : "set.full_screen") : "") }));
  };
  function link(key, act, right, y, c, words) { var t = say(words || "demo." + key), w = P.wide(t, 36); return hot(key, act, right - w - 8, y, w + 8, 66, line(t, 36, w + 4, 45, { a: "end", c: c }), "", "textual"); }
  S.plate = function () { return '<div class="g" style="left:252px;top:' + (app.saved() ? 40 : 150) + 'px">' + P.plate(600) + "</div>"; };        // where a game has its own name
  DO.full = function () { DO.set({ k: "display_mode", v: document.fullscreenElement ? "window" : "full_screen" }); };
  DO.get = function () {                                                         // the kit's page, in a tab of its own
    if (A.store === "") return app.say(say("demo.no_shop"), "neutral");
    var w = window.open(A.store || "https://arcadactyl.itch.io/midnight-dossier-deckbuilder-ui-kit", "_blank");
    if (w) w.opener = null; else app.say(say("demo.shop"), "neutral");
  };
  var WHO = { box: [230, 717, 1204], hang: [0, 1, 2] };
  S.profiles = function (p) {
    var at = app.store.at, list = app.store.slots;
    function locker(i) {
      var g = P.items("lockers_" + at)[i], sl = list[i], c = g.k.filter(function (k) { return "t" in k; }), h = "";
      var figure = function (l) { return l.filter(function (k) { return "i" in k || Array.isArray(k.k); }); }, order = figure(g.k), name = sl.name || say("save.slot", { n: i + 1 }), used = sl.runs || sl.run;
      order.forEach(function (k, j) {
        if (j === order.length - 1) {                                             // the words lie under the door's edge
          h += p.name === i ? '<input class="name" maxlength="14" value="' + esc(name) + '" style="left:62px;top:528px;width:364px">' : line(name, 62, c[0].x, used ? c[0].y : c[0].y + 16, Object.assign(flat({ a: "middle" }), { room: 350 }));
          if (used) { var t = say(sl.runs === 1 ? "save.summary.one" : "save.summary", { runs: sl.runs, wins: sl.wins, h: Math.floor(sl.minutes / 60), m: Math.round(sl.minutes % 60) }), cut = t.lastIndexOf(", "); h += line(t.slice(0, cut), 39, 243.5, 637, Object.assign(flat({ a: "middle" }), { room: 352 })) + line(t.slice(cut + 2), 39, 243.5, 685, flat({ a: "middle" })); }
          else h += line(say("save.empty"), 39, 243.5, 660, flat({ a: "middle" }));
        }
        h += "i" in k ? P.pic(k) : '<div class="g" style="left:0;top:0;opacity:' + (k.O || 1) + '">' + k.k.map(function (q) { return P.pic(q); }).join("") + "</div>";
      });
      return '<button class="locker" data-zone="slots" data-input="slot-' + i + '" ' + P.act(doit("slot", i)) + (i === at ? " data-first" : "") + ' aria-label="' + esc(name) + '" style="left:' + g.x + "px;top:" + g.y + 'px;width:487px;height:780px">' + h + "</button>";
    }
    var none = !(list[at].runs || list[at].run || list[at].name);
    return page("profiles", {
      drop: function (it) { return Array.isArray(it.k) && it.w === 501; }, add: '<div data-zone="slots">' + [0, 1, 2].map(locker).join("") + "</div>",
      "btn.back": { act: { view: "base", page: "title" }, back: 1, key: "back" }, "btn.rename": { act: doit("rename"), key: "rename" }, "btn.delete": { act: open("erase"), key: "delete", off: none, now: none ? "disabled" : "normal" },
      "pad.play": { act: { view: "base", page: "title" }, key: "play", bind: "end" }
    });
  };
  DO.slot = function (i) { if (app.store.at === i && app.device() !== "touch") return app.base("title"); app.store.at = i; app.keep(); app.redraw(); };
  DO.rename = function () {
    var sl = app.store.slots[app.store.at], NAMES = ["Ada", "Bruno", "Clara", "Duarte", "Emil", "Greta"];
    if (app.device() === "pad") { sl.name = NAMES[(NAMES.indexOf(sl.name) + 1) % NAMES.length]; app.keep(); return app.redraw(); }
    app.param({ name: app.store.at });
    var el = document.querySelector("input.name"), done = false;
    function end(ok) { if (done) return; done = true; if (ok) sl.name = el.value.trim(); app.keep(); app.param({}); }
    el.focus(); el.select(); el.onblur = function () { end(true); }; el.onkeydown = function (e) { e.stopPropagation(); if (e.key === "Enter") end(true); if (e.key === "Escape") end(false); };
  };
  function band(name, title, sub, no, yes) {
    var slide = function (html) { return '<div class="fromleft" style="left:' + -P.margin + 'px">' + (P.margin ? '<div class="bandmore" style="width:' + (P.margin + 2) + 'px"></div>' : "") + html + "</div>"; };
    var o = { over: 1, quiet: 1 }; P.items(name).forEach(function (it) { if (it.id && it.id[0] === "t") o[it.id] = 0; if (it.w > 1900) o.drop = function (x) { return x.w > 1900; }; });
    o[no.id] = { act: no.act || CLOSE, key: "no", first: 1, back: 1, nosign: 1 }; o[yes.id] = { act: yes.act, key: "yes", more: yes.hold ? "data-hold" : "" };
    if (name === "confirm") { var bar = P.items(name)[7]; o.drop = function (x) { return x.w > 1900 || x === bar; }; o[yes.id].plain = 1; o[yes.id].down = yes.hold ? 0 : 13; }
    o.add = line(title, 84, 374, 542, { room: 720 }) + line(sub, 41, 379, 604, { c: QUIET, room: 720 });
    return '<div class="shade" data-shut></div>' + slide(page(name, o));
  }
  S.erase = function () { return band("profiles_delete", say("save.delete_ask", { n: app.store.at + 1 }, 0), say("save.delete_ask", { n: app.store.at + 1 }, 1), { id: "btn.cancel" }, { id: "btn.delete", act: doit("erase") }); };
  DO.erase = function () { app.store.slots[app.store.at] = app.blank(); app.keep(); app.close(); app.redraw(); };
  S.giveup = function () {
    var s = app.game.state, n = app.points();
    return band("confirm", say("confirm.give_up", { n: n }, 0), say("confirm.give_up", { n: n }, 1), { id: "confirm.keep" }, { id: "pause.give_up", act: { type: "giveUp" }, hold: app.opts.hold_confirm });
  };

  S.choose_hero = function () {
    var f = app.front, K = R.KEEPSAKES[R.HERO.start_keepsake], hp = R.HERO.max_health - (f.level >= 6 ? 10 : 0), top = app.top();
    var o = { "t:The Locksmith": R.HERO.name, "t:78": String(hp), "t:99": String(R.HERO.start_coins), "t:Bent Key": K.name, "t:The first card each battle costs 0.": K.text,
      "level_arrow": { key: "level-down", act: doit("level", -1), off: f.level < 2, now: f.level < 2 ? "disabled" : "normal" }, "level_arrow#2": { key: "level-up", act: doit("level", 1), off: f.level >= top, now: f.level >= top ? "disabled" : "normal" },
      "btn.start": 0 };
    o["t:Difficulty 4"] = say("level.title", { n: f.level }); o["t:level.rule_4"] = function (it) { return line(say("level.rule_" + f.level), 24, it.x, it.y, { a: "middle", room: 430 }); };
    ["", "#2", "#3", "#4"].forEach(function (n, i) { o["hero_card" + n] = { key: "hero-" + i, act: doit("hero", i), now: i ? "normal" : "normal", first: !i, off: 0 }; });
    P.items("choose_hero").filter(function (it) { return it.f === "edge_tab"; }).forEach(function (it, i) { o[it.id] = i ? { act: { view: "base", page: "difficulty" }, key: "start", bind: "end" } : { act: { view: "base", page: "title" }, key: "back", back: 1 }; });
    return page("choose_hero", o);
  };
  DO.hero = function (i) { if (i) app.say(say("demo.one_hero"), "neutral"); };
  DO.level = function (by) { app.front.level = Math.max(1, Math.min(app.top(), app.front.level + by)); app.redraw(); };
  function need(level) { return Math.max(0, (level - 1) * 10); }
  S.difficulty = function () {
    var f = app.front, have = MODS.reduce(function (n, m) { return n + (f.mods.indexOf(m.id) >= 0 ? m.points : 0); }, 0), want = need(f.level), met = have >= want, top = app.top(), last = MODS.filter(function (m) { return m.id === f.mod; })[0] || MODS[0];
    var x = 58, y = 163, h = '<div class="g" style="left:58px;top:163px;width:658px;height:658px">' + P.at("gauge_case", 0, 0);
    for (var n = 1; n <= 20; n++) h += "<img " + P.src("gauge_" + (n === f.level ? "chosen" : n < f.level ? "reached" : n <= top ? "open" : "locked")) + ' alt="" style="left:297px;top:49px;transform-origin:32px 280px;transform:rotate(' + (n - 10.5) * 12 + 'deg)">';
    h += '<img class="needle" ' + P.src("gauge_needle") + ' alt="" style="left:0;top:0;transform-origin:329px 329px;transform:rotate(' + (f.level - 10.5) * 12 + 'deg)">' + P.at("gauge_hub", 295, 295) + "</div>";
    for (n = 1; n <= top; n++) { var a = (n - 10.5) * 12 * Math.PI / 180; h += hot("step-" + n, doit("tostep", n), 58 + 329 + 248 * Math.sin(a) - 26, 163 + 329 - 248 * Math.cos(a) - 26, 52, 52, "", 'data-zone="gauge" aria-label="' + n + '"', "dot"); }
    var o = { under: "", "t:level.name": {}, "t:4": String(f.level), "arrow": { key: "level-down", act: doit("level", -1), off: f.level < 2, now: f.level < 2 ? "disabled" : "normal" }, "arrow#2": { key: "level-up", act: doit("level", 1), off: f.level >= top, now: f.level >= top ? "disabled" : "normal" },
      "t:level.rule_4": function (it) { return line(say("level.rule_" + f.level), 40, it.x, it.y, { a: "middle", room: 680 }); }, "t:level.points_word": 0, "t:75": 0, "t:/ 30": 0, "t:mod.thin_coat_line": say("mod." + last.id) + ": " + say("mod." + last.id + "_rule"),
      "btn.start": { act: doit("start"), key: "start", bind: "end", off: !met, now: met ? "normal" : "disabled", first: met }, "btn.back": { act: { view: "base", page: "choose_hero" }, key: "back", back: 1 } };
    P.items("difficulty").forEach(function (it) { if (it.id && it.id[0] === "t" && it.x > 900 && it.y > 600 && it.y < 760) o[it.id] = 0; });
    var pts = say("level.points", { a: "|", b: want }).split("|"), px = 888, w0 = P.wide(pts[0], 50);
    var t = line(pts[0], 50, px, 226) + line(String(have), 50, px + w0 + 2, 226, { c: met ? C.better || C.glow : C.red2 }) + line(pts[1], 50, px + w0 + P.wide(String(have), 50) + 4, 226);
    var ms = Math.min.apply(null, MODS.map(function (m) { return Math.min.apply(null, say("mod." + m.id).split(" ").map(function (x) { return P.small(x, 36, 164); })); }));      // the longest word of all sets the size of all
    MODS.forEach(function (m, i) {
      var on = f.mods.indexOf(m.id) >= 0, src = P.find(on ? "difficulty" : "levers_off", i ? "lever#" + (i + 1) : "lever"), cx = 950 + 174 * i, locked = m.state === "locked" && !app.slot().wins, name = P.wrapped(say("mod." + m.id), ms, 150);
      o[i ? "lever#" + (i + 1) : "lever"] = 0;
      if (!on && !src) src = P.find("difficulty", i ? "lever#" + (i + 1) : "lever");
      t += P.button(src, { key: "mod-" + m.id, act: doit("mod", m.id), off: locked, now: locked && src.st.locked ? "locked" : "normal", more: 'data-zone="mods"' }) + P.lines(name, ms, cx, 640, 39, { a: "middle", c: locked ? QUIET : C.paper3 }) + line(String(m.points), 46, cx, 734, { a: "middle", c: locked ? QUIET : C.paper3 });
    });
    if (!met) t += line(count("level.short", want - have), 36, 1614, 890, { a: "middle", room: 420 });
    return page("difficulty", Object.assign(o, { on: h, add: t, dusk: -40 }));      // the gauge stands on the wall, behind its words
  };
  DO.tostep = function (n) { app.front.level = n; app.redraw(); };
  DO.mod = function (id) {
    var f = app.front, m = MODS.filter(function (x) { return x.id === id; })[0], i = f.mods.indexOf(id); f.mod = id;
    if (m.state === "locked" && !app.slot().wins) { app.say(say("hero.locked"), "neutral"); return app.redraw(); }
    if (i < 0) f.mods.push(id); else f.mods.splice(i, 1);
    app.redraw();
  };
  DO.start = function () {
    var f = app.front, have = MODS.reduce(function (n, m) { return n + (f.mods.indexOf(m.id) >= 0 ? m.points : 0); }, 0);
    if (have < need(f.level)) return app.say(count("level.short", need(f.level) - have));
    app.newRun({ level: f.level, mods: f.mods.slice() });
  };
  S.banner = function () {
    return page("act_banner", { "t:map.act": { n: 1 }, "t:The Lower": 0, "t:Archive": 0, "t:btn.hold_skip": 0, drop: function (it) { return it.w === 76; },
      add: P.lines(P.wrapped(say("map.act1_name"), 82, 460), P.small(P.wrapped(say("map.act1_name"), 82, 460)[0], 82, 500), 109, 505, 109) + hot("skip", doit("skip"), 100, 950, 420, 72, P.sign("ok", "position:absolute;left:6px;top:13px") + line(say(app.opts.hold === "hold" ? "btn.hold_skip" : "btn.skip"), 34, app.device() === "keys" ? 82 : app.device() === "pad" ? 60 : 4, 46), "data-first data-cancel " + (app.opts.hold === "hold" ? "data-hold" : "")) });
  };

  var picked = app.picked = { gift: 1, rest: "rest", keep: 1 };
  S.gift = function (s) {
    var names = ["coins", "upgrade", "keepsake", "skip"], ids = ["gift.coins", "gift.upgrade", "gift.lose_health", "gift.skip"], g = picked.gift, no = !app.game.check({ type: "gift", index: g }).ok, o = {};
    ids.forEach(function (id, i) { o[id] = { key: "gift-" + i, act: doit("pick", { what: "gift", i: i, act: { type: "gift", index: i } }), first: i === 1, now: i === g ? "focus" : i === 3 && !app.game.check({ type: "gift", index: 3 }).ok ? "disabled" : "normal", more: 'data-pick data-zone="gifts"', words: i === 3 && !no && s.wins ? { "gift.skip_blocked": 0 } : null, down: i === 3 && !no && s.wins ? 13 : 0 }; });
    o["btn.take_it"] = { key: "take", act: { type: "gift", index: g }, bind: "end", off: no, now: no ? "disabled" : "normal" };
    return page("gift_" + names[g], o);
  };
  DO.pick = function (a, info) {
    var same = picked[a.what] === a.i;
    picked[a.what] = a.i;
    if (same && !(info && info.focus)) return app.act(a.act);
    if (!same) app.redraw();
  };
  S.rest = function (s) {
    var h = s.hero, heal = s.rest.heal, to = Math.min(h.max, h.health + heal), lost = h.health + heal - to, g = picked.rest, o = {}, items = P.items("rest_stop"), slots = { rest: 925, improve_name: 1309, dig: 1691 };
    var acts = { rest: { type: "rest" }, improve: { type: "improve" } };
    ["rest", "improve", "dig"].forEach(function (k) {
      var id = "rest." + (k === "improve" ? "improve_name" : k), it = P.find("rest_stop", id), ok = acts[k] && app.game.check(acts[k]).ok, on = g === k, f = on ? 1 : k === "improve" ? 1 / (379.2 / 349.71) : 1;
      var cx = { rest: 927, improve: 1309, dig: 1691 }[k], sc = on ? 379.2 / it.w : 349.71 / it.w, cy = on ? 264.4 : 294.15;
      var w = k === "rest" ? { "rest.rest_rule": { n: heal } } : {}; w["56 to 78, 1 wasted."] = h.health === h.max ? say("rest.full") : lost ? say("rest.waste", { from: h.health, to: to, n: lost }) + "." : say("rest.waste", { from: h.health, to: to, n: "|" }).split(/[,;] ?\|| \|/)[0] + ".";
      var off = it.w / 2 - it.k[0].x, room = it.w * 0.8, own = it.k.filter(function (q) { return "t" in q && q.a; }).slice(1);
      var least = Math.min.apply(null, own.map(function (q) { var v = w[q.k || q.t]; return P.small(typeof v === "string" ? v : say(q.k, v || {}), q.z, room); }));
      it = Object.assign({}, it, { k: it.k.map(function (q) { return "t" in q ? Object.assign({}, q, { x: q.x + off, y: q.y + off }, own.indexOf(q) < 0 ? {} : { m: [q.z, room], cap: least }) : q; }) });
      o[id] = function () { return '<div class="g" data-zone="rest" style="left:' + (cx - it.w * sc / 2) + "px;top:" + cy + "px;transform:scale(" + sc + ')">' + P.button(it, { key: k === "rest" ? "rest" : k, act: k === "dig" ? doit("nodig") : doit("pick", { what: "rest", i: k, act: acts[k] }), x: 0, y: 0, first: k === g, now: k === "dig" ? "blocked" : on ? "focus" : "normal", more: k === "dig" ? "" : "data-pick", words: w }) + "</div>"; };
    });
    o["btn.choose"] = { key: "take", act: s.rest.done ? { type: "leave" } : acts[g] || acts.rest, bind: "end" };
    return page("rest_stop", o);
  };
  DO.nodig = function () { app.say(say("rest.dig_blocked"), "neutral"); };
  S.cleared = function (s) {
    var at = ["dead_line", "shift_bell", "tall_boots"], part = ["phone", "bell", "boots"], xs = [421, 950, 1510], g = picked.keep, o = {}, h = "";
    var offer = s.cleared.offer; if (g !== null && !offer[g]) g = 0;
    var name = "cleared_" + part[Math.max(0, at.indexOf(offer[g]))];
    P.items(name).forEach(function (it) { if (it.id && it.id[0] === "t" && it.y > 700) o[it.id] = 0; });
    offer.forEach(function (k, i) {
      var x = xs[at.indexOf(k)], K = R.KEEPSAKES[k];
      h += hot("keep-" + i, doit("pick", { what: "keep", i: i, act: { type: "keep", index: i } }), x - 210, 400, 420, 500, line(K.name, 64, 210, 384, { a: "middle", c: i === g ? C.glow : C.paper3 }) + P.lines(K.text.split(/(?<=\.) /), 32, 210, 431, 39, { a: "middle", room: 430 }), "data-pick data-zone=\"finds\"" + (i === g ? " data-first" : ""), "bare");
    });
    o["t:end.health_restored"] = { n: s.hero.max }; o["t:map.act_cleared"] = { n: 1 };
    o["btn.leave_all"] = { key: "leave-all", act: { type: "keep", index: null } }; o["btn.take_it"] = { key: "take", act: { type: "keep", index: g }, bind: "end" };
    return page(name, Object.assign(o, { add: h }));
  };

  S.reward = function (s) {
    if (s.reward.from === "strongbox") return S.strongbox(s);
    var rows = s.reward.rows, n = rows.length, pitch = n === 4 ? 148 : n === 5 ? 125 : 170, front = n === 4 ? 868 : n === 5 ? 926 : 808, k = (pitch - 125) / 45, first = front - (n < 5 ? 155 : 138) - (n - 1) * pitch, x = 623, h = P.at("rew_back", 573, front - 106);
    h = P.at("rew_back", 579 - 6, 0).replace("top:0px", "top:" + (front - A.size.rew_back[1] + 20) + "px");
    var focus = rows.findIndex(function (r) { return !r.taken; });
    rows.forEach(function (r, i) {
      var y = first + i * pitch, a = { type: "take", row: i }, no = !app.game.check(a).ok, d = r.kind === "tonic" ? R.TONICS[r.id] : r.kind === "keepsake" ? R.KEEPSAKES[r.id] : null;
      var name = r.kind === "coins" ? say("reward.coins", { n: r.value }) : r.kind === "cards" ? say("reward.add_card") : d.name, art = r.kind === "coins" ? "icon_coin" : r.kind === "cards" ? "pile_draw" : r.kind + "_" + r.id;
      var last = i === n - 1, seen = last ? front - y : pitch, ring = last ? "rew_focus_last_" + (n < 5 ? 155 : 138) : "rew_focus_" + pitch, inner = P.at("rew_" + (r.taken ? "taken" : "normal"), -6, -6), size = 52 + 8 * k, tab = A.size.rew_normal[1] - 230;
      h += '<button class="reward2" data-zone="rewards" data-input="reward-' + i + '" ' + P.act(a) + (no ? ' aria-disabled="true"' : "") + (i === focus ? " data-first" : "") + ' style="left:' + x + "px;top:" + (y - 24) + "px;width:674px;height:" + (seen + 24) + 'px"><span class="body">' + P.at("rew_" + (r.taken ? "taken" : "normal"), -6, -6) + "</span>" + P.at(ring, -6, -6, 0, 0).replace("<img", '<img class="ring"') +
        '<span style="opacity:' + (r.taken ? 0.38 : 1) + '">' + put(art, r.kind === "cards" ? 112 : 100, 24 + 55 + 33 * k, 75 + 27 * k, 120) + "</span>" + line(name, size, 188, 24 + 92 + 26 * k, { c: r.taken ? "#8f8b78" : INK, o: 0, room: 446 }) + (r.taken ? put("icon_tick", 576, 98 + 24 * k, 62) : no && r.kind === "tonic" ? put("icon_lock", 600, 98 + 24 * k, 50) : "") + "</button>";
    });
    h += P.at("rew_front", 573, front - 6) + P.at("rew_handle", 870, front + (n < 5 ? 48 : 26));
    return page("reward_list", { add: h, "btn.move_on": { key: "leave", act: { type: "leave" }, bind: "end", first: focus < 0 } });
  };
  S.strongbox = function (s) {
    var rows = s.reward.rows, h = "", y = 342, o = {}, safe = P.items("strongbox")[0].k, gone = rows.some(function (r) { return r.taken; }), left = rows.some(function (r) { return !r.taken; });
    var src = P.items("strongbox").filter(function (x) { return x.f === "filled"; });
    src.forEach(function (x) { o[x.id] = 0; });
    rows.slice().sort(function (a) { return a.kind === "keepsake" ? -1 : 1; }).forEach(function (r) {
      var i = rows.indexOf(r), d = r.kind === "keepsake" ? R.KEEPSAKES[r.id] : null, big = r.kind === "keepsake", b = src[big ? 0 : 1], a = { type: "take", row: i };
      var html = (big ? put("keepsake_" + r.id, 100, 106, 122, 124) : "") + line(big ? d.name : say("reward.coins", { n: r.value }), 44, 180, big ? 80 : 94, { room: 520 }) + (big ? P.lines(P.wrapped(d.text, 32, 520).slice(0, 2), 32, 180, 127, 40) : "");
      if (big && !r.taken) h += '<div class="g" style="left:1370px;top:480px;filter:drop-shadow(0 0 0 #000)">' + put("keepsake_" + r.id, 0, 0, 176, 150) + "</div>";
      if (!r.taken) h += P.button(Object.assign({}, b, { k: [] }), { key: "reward-" + i, act: a, x: 126, y: y - 6, now: "normal", more: 'data-zone="rewards"', first: big, html: (big ? "" : put("icon_coin", 100, 80, 78)) + html });
      y += b.h + 4;
    });
    o["btn.take_all"] = { key: "leave", act: left ? doit("takeall") : { type: "leave" }, bind: "end", first: !left, words: left ? null : { "btn.take_all": say("btn.move_on") } };
    o.drop = function (it) { return it === safe[7] || it === safe[9] || (it === safe[8] && rows.some(function (r) { return r.kind === "coins" && r.taken; })) || (gone && "i" in it && it.x > 850 && it.x < 860); };   // the lines go with the first thing taken
    return page("strongbox", Object.assign(o, { add: h }));
  };
  DO.takeall = async function () { var s = app.game.state; for (var i = 0; i < s.reward.rows.length; i++) if (!app.game.state.reward.rows[i].taken) await app.act({ type: "take", row: i }); app.act({ type: "leave" }); };
  S.cards = function (s) {
    var list = s.reward.rows[s.reward.open].cards, o = { card: function () { return ""; } };
    o["btn.take_card"] = { key: "take", act: { type: "takeCard", index: Math.min(app.offer, list.length - 1) }, bind: "end" };
    var slip = P.find("victory_repeat", "btn.go_on"), gain = "+" + R.SKIP_COINS, skip = say("btn.skip"), size = 38;
    while (P.wide(skip, size) + P.wide(gain, size) + size * 1.4 > slip.w - 76) size--;
    var from = (slip.w - P.wide(skip, size) - P.wide(gain, size) - size * 1.4) / 2, coin = from + P.wide(skip, size) + size * 0.75;
    o["btn.skip"] = 0;
    o.add = '<div data-zone="offer">' + list.map(function (x, i) {
      var f = R.faceOf(x.id, x.up);
      return '<button class="card pick" data-input="offer-' + i + '" ' + P.act({ view: "pick", index: i }) + (i === app.offer ? " data-first" : "") + ' aria-label="' + esc(f.name + ". " + f.text) + '" style="opacity:0">' + P.cardInside(f) + "</button>";
    }).join("") + "</div>" + P.button(Object.assign({}, slip, { k: [] }), { key: "skip", act: { type: "skipCards" }, bind: "map", x: 1546, y: 932, more: 'aria-label="' + esc(say("btn.skip_gain", { n: R.SKIP_COINS })) + '"', html: line(skip, size, from, slip.k[0].y) + put("icon_coin", coin, slip.k[0].y - size * 0.35, size * 1.1) + line(gain, size, coin + size * 0.65, slip.k[0].y) }) + P.button(P.find("upgrade", "btn.back"), { act: { type: "back" }, back: 1, key: "back" });
    return page("card_reward", o);
  };

  function price(n, bad, was) { return P.img("icon_coin", "position:static;height:40px") + '<span style="color:' + (bad ? "#8f1a16" : was ? "#f5e9ce" : INK) + '">' + n + "</span>" + (bad ? P.img("icon_lock", "position:static;height:34px") : ""); }
  S.shop = function (s) {
    var x = s.shop, cx = [603, 882, 1162, 1434, 1711], h = "";
    x.cards.forEach(function (c, i) {
      var a = { type: "buy", item: "card", index: i }, ok = app.game.check(a).ok, dear = !ok && !c.sold, tag = "tag_" + (c.sold ? "sold" : dear ? "too_dear" : c.was ? "sale" : c.price > 99 ? "wide" : "normal"), z = A.size[tag];
      h += '<button class="hang" data-zone="shelf" data-input="buy-' + i + '" ' + P.act(a) + (ok ? "" : ' aria-disabled="true"') + (i ? "" : " data-first") + ' style="left:' + (cx[i] - 122) + 'px;top:250px;width:244px;height:476px">' + P.at(tag, 122 - z[0] / 2, 394) + '<span class="price" style="top:' + 416 + 'px">' + (c.sold ? '<span style="color:' + INK + ';font-size:34px">' + say("card.sold") + "</span>" : price(c.price, dear, c.was)) + "</span>" + (c.was && !c.sold ? line(say("shop.was", { n: c.was }), 27, 122, 486, { a: "middle", room: 130 }) : "") + P.at("tag_string", 102, 360) + (c.sold ? "" : P.cardAt(R.faceOf(c.id, c.up), 0, 0, 244)) + "</button>";
    });
    function thing(key, a, o, html, px, py, w, hh, tx, ty, name) {
      var ok = app.game.check(a).ok, dear = !ok && !o.sold, tag = (name ? "tag_tall" : "tag_low") + (o.sold ? "_sold" : dear ? "_too_dear" : ""), z = A.size[tag];
      return '<button class="hang" data-zone="things" data-input="' + key + '" ' + P.act(a) + (ok ? "" : ' aria-disabled="true"') + ' style="left:' + px + "px;top:" + py + "px;width:" + w + "px;height:" + hh + 'px">' + (o.sold && !name ? "" : html) + '<span class="low" style="left:' + tx + "px;top:" + ty + "px;width:" + z[0] + 'px">' + P.at(tag, 0, 0) + '<span class="price" style="left:66px;right:10px;top:' + (name ? 26 : 33) + 'px">' + (o.sold ? '<span style="color:' + INK + ';font-size:32px">' + say(name ? "shop.used" : "card.sold").split(" ")[0] + "</span>" : price(o.price, dear)) + "</span>" + (name ? line(name, 27, 158, 94, Object.assign(flat({ a: "middle" }), { room: 200 })) : "") + "</span></button>";
    }
    h += '<div data-zone="things">';
    if (x.keepsake) h += thing("buy-k", { type: "buy", item: "keepsake" }, x.keepsake, put("keepsake_" + x.keepsake.id, 122, 70, 150), 430, 820, 244, 220, 20, 124);
    x.tonics.forEach(function (t, i) { h += thing("buy-t" + i, { type: "buy", item: "tonic", index: i }, t, put("tonic_" + t.id, 90, 76, 156), 740 + i * 236, 806, 190, 236, 0, 138); });
    h += thing("buy-r", { type: "buy", item: "removal" }, x.removal, "", 1228, 744, 310, 310, 26, 186, say("shop.remove")) + "</div>";
    return page("shop", { dusk: 80, "btn.leave": { key: "leave", act: { type: "leave" }, bind: "end" }, add: h, "t:shop.sign_a": {}, "t:shop.sign_b": {} });
  };
  S.event = function (s) {
    var e = R.EVENTS[s.event.id], done = s.event.done !== null, src = P.items("event").filter(function (it) { return it.f === "filled"; })[1], o = {}, h = "", y = 451;
    P.items("event").forEach(function (it) { if (it.id) o[it.id] = 0; });
    var body = P.wrapped(done ? s.event.text : e.text, 36, 752), top = 280 + body.length * 44.5;
    h += line(e.name, 88, 1104, 214, { room: 752 }) + P.lines(body, 36, 1108, 280, 44.5);
    if (done) h += P.button(Object.assign({}, src, { k: [] }), { key: "leave", act: { type: "leave" }, x: 1102, y: 632, first: 1, bind: "end", html: line(say("btn.move_on"), 50, 53, 106, { room: 650 }) });
    else {
      var n = e.options.length, step = Math.min(181, (1030 - Math.max(451, top - 20)) / n), k = Math.min(1, step / 178); y = Math.max(451, top - 20);
      h += '<div data-zone="options">' + e.options.map(function (c, i) {
        var a = { type: "option", index: i }, m = app.game.check(a), rule = m.ok ? c.detail || "" : m.why;
        return '<div class="g" style="left:1102px;top:' + (y + i * step) + "px;transform:scale(1," + k.toFixed(3) + ')">' + P.button(Object.assign({}, src, { k: [], h: 176 }), { key: "option-" + i, act: a, x: 0, y: 0, now: m.ok ? "normal" : "blocked", off: !m.ok, first: !i, html: '<div class="g" style="transform:scale(1,' + (1 / k).toFixed(3) + ')">' + line(c.text, 50, 53, rule ? 83 * k : 106 * k, { room: 640, c: m.ok ? C.paper3 : C.greyStock }) + (rule ? line(rule, 32, 53, 130 * k, { room: 610, c: m.ok ? C.paper3 : QUIET }) : "") + (m.ok ? "" : put("icon_lock", 680, 96 * k, 66)) + "</div>" }) + "</div>";
      }).join("") + "</div>";
    }
    return page(s.event.id === "long_queue" ? "event" : "event_" + s.event.id, Object.assign(o, { add: h, grows: 1 }));      // on a wider window its people do not stand there twice
  };

  var ORDER = { az: function (a, b) { return byName(a.face, b.face); }, cost: function (a, b) { var c = function (f) { return f.cost === "X" ? 9 : f.cost === null ? 10 : +f.cost; }; return c(a.face) - c(b.face) || byName(a.face, b.face); }, type: function (a, b) { return a.face.type < b.face.type ? -1 : a.face.type > b.face.type ? 1 : byName(a.face, b.face); } };
  app.sort = app.sort || "az";
  function sorts(o, name) {
    ["az", "cost", "type"].forEach(function (k) {
      var it = P.find(name, "pile.sort_" + k), on = P.find(name, "pile.sort_az"); if (!it) return;
      o["pile.sort_" + k] = function () { var me = app.sort === k, src = me ? on : P.find(name, "pile.sort_cost"); return P.button(Object.assign({}, src, { x: it.x, y: it.y, w: it.w, k: [Object.assign({}, me ? on.k[0] : src.k[0], { k: "pile.sort_" + k, t: say("pile.sort_" + k), x: it.w / 2 })] }), { key: "sort-" + k, act: doit("sort", k), more: 'data-zone="sorts"' }); };
    });
  }
  DO.sort = function (k) { app.sort = k; app.redraw(); };
  function grid(list, cols, act, o) {
    o = o || {}; var left = 1845 - cols * 214 - (cols - 1) * 18, n = Math.ceil(list.length / cols);
    return scroller("grid", left - 30, 262, 1845 - left + 60, 818, '<div style="position:relative;height:' + (18 + n * 345 + 20) + 'px" data-zone="grid">' + list.map(function (c, i) {
      return P.cardAt(c.face, 30 + (i % cols) * 232, 18 + Math.floor(i / cols) * 345, 214, { key: (o.key || "see-") + c.uid, act: act(c), more: i ? "" : "data-first", cls: o.gap === c.uid ? "gapped" : (o.on || []).indexOf(c.uid) >= 0 ? "chosen lit" : "" });
    }).join("") + "</div>") + rail(1866, 290, 752);
  }
  function deckPage(cards, title, note, o, act, gridOpt) {
    var list = cards.slice().sort(ORDER[app.sort]), names = { drop: function (it) { return it.w === 32; } };
    sorts(names, "deck_viewer");
    names["t:pile.deck_name"] = function (it) { return line(title, 72, it.x, it.y, { room: 980 - (note ? P.wide(note, 44) + 30 : 0) }); };
    names["t:pile.count"] = function (it) { return note ? line(note, 44, 240 + Math.min(980 - P.wide(note, 44) - 30, P.wide(title, 72)) + 26, 244) : ""; };
    names["btn.back"] = back();
    return page("deck_viewer", Object.assign(names, o, { add: grid(list, 7, act, gridOpt) + ((o && o.add) || "") }));
  }
  function detail(c) { return open("card", { id: c.face.id, up: c.face.up }); }
  S.deck = function (p) {
    var cards = p.cards ? p.cards.map(function (c, i) { return { uid: "h" + i, face: R.faceOf(c.id, c.up) }; }) : deckOf();
    return deckPage(cards, say("pile.deck_name"), count("pile.count", cards.length), {}, detail);
  };
  function tray(list, act, o) {                                                  // the drawer of a pile: whole cards, five in a row
    var n = list.length, rows = Math.ceil(n / 5), h = ""; o = o || {};
    list.forEach(function (x, i) {
      var y = rows === 1 ? 121 : 21 + Math.floor(i / 5) * 376, w = 236, full = rows === 1 ? n : 5;
      h += P.cardAt(x.face, 960 + (i % 5 - (full - 1) / 2) * 280 - w / 2 - 96, y, w, { key: (o.key || "see-") + x.uid, act: act(x), more: i ? "" : "data-first", cls: "tray" + ((o.on || []).indexOf(x.uid) >= 0 ? " chosen lit" : "") });
    });
    return scroller("tray", 96, 269, 1728, 673, '<div style="position:relative;height:' + Math.max(673, 21 + rows * 376) + 'px" data-zone="grid">' + h + "</div>") + rail(1836, 344, 540, 20);
  }
  function pilePage(list, o, html) {
    o.drop = function (it) { return it === P.items("pile_viewer")[0]; };
    var front = P.items("pile_viewer").slice(2, 4).map(function (it) { return P.pic(it); }).join("");
    var h = page("pile_viewer", Object.assign(o, { over: 1, add: "" })), i = h.indexOf("<img", h.indexOf("<img") + 4);      // the cards stand between the drawer's back and its front
    return '<div class="shade" data-shut></div>' + h.slice(0, i) + html + h.slice(i);
  }
  S.pile = function (p) {
    var b = app.game.state.battle, ids = b ? b[p.zone] : [], list = ids.map(function (u) { return { uid: u, face: Object.assign(app.game.face(u), { cost: R.faceOf(app.game.state.cards[u].id, app.game.state.cards[u].up).cost, costChange: null }) }; }).sort(ORDER[app.sort === "type" ? "az" : app.sort]), o = {}, name = p.zone === "powers" ? say("type.power") : say("pile." + p.zone + "_name");
    if (app.sort === "type") app.sort = "az";
    sorts(o, "pile_viewer");
    var big = P.small(name, 54, 500);
    o["t:pile.draw_name"] = function (it) { return line(name, big, it.x, it.y); }; o["t:pile.count"] = function (it) { return line(count("pile.count", list.length), 40, 53 + P.wide(name, big) + 20, 1010); };
    o["t:pile.order_note"] = p.zone === "draw" && list.length > 1 ? function (it) { return line(say(app.sort === "az" ? "pile.order_note" : "pile.order_note_cost"), 28, 53, 1052, { room: 760 }); } : 0;
    o["btn.back"] = back({ first: !list.length });
    return pilePage(list, o, list.length ? tray(list, detail) : line(say("pile.empty"), 40, 960, 610, { a: "middle", c: QUIET, room: 1500 }));
  };
  S.choice = function (s) {
    var c = s.choice, list = c.cards.map(function (u) { return { uid: u, face: app.game.face(u) }; }), n = c.chosen.length;
    if (c.kind === "remove") return S.removal(s, list);
    if (c.kind === "upgrade") {
      if (app.compare) return S.upgrade(s, app.compare);
      list = list.map(function (x) { return n && c.chosen.indexOf(x.uid) >= 0 ? { uid: x.uid, face: R.faceOf(x.face.id, true) } : x; });
      return deckPage(list, c.max > 1 ? say("gift.upgrade", { n: c.max }) : say("choose.upgrade"), c.max > 1 ? n + " / " + c.max : "", { "btn.back": c.cancel ? { act: { type: "cancel" }, back: 1, key: "cancel" } : 0 }, function (x) { return c.chosen.indexOf(x.uid) >= 0 ? { type: "choose", card: x.uid } : doit("compare", x.uid); }, { key: "choose-", on: c.chosen });
    }
    var o = { "btn.back": c.cancel ? { act: { type: "cancel" }, back: 1, key: "cancel" } : 0, "t:pile.count": 0, "t:pile.order_note": 0, "pile.sort_az": 0, "pile.sort_cost": function () { var ok = app.game.check({ type: "confirm" }).ok; return P.button(P.find("choose_from_deck", "btn.choose"), { key: "confirm", act: { type: "confirm" }, bind: "end", x: 1540, y: 952, off: !ok, now: ok ? "normal" : "disabled", words: { "btn.choose": say("btn.confirm") } }); } };
    var ask = c.kind === "discard" ? say(c.max === 1 ? "choose.discard_n.one" : "choose.discard_n", { n: c.max, k: n }) : c.title;
    o["t:pile.draw_name"] = function () { return line(ask, 54, 53, 1022, { room: 760 }); };
    return pilePage(list, o, tray(list, function (x) { return { type: "choose", card: x.uid }; }, { key: "choose-", on: c.chosen }));
  };
  DO.compare = function (uid) { app.compare = uid; app.redraw(); };
  S.upgrade = function (s, uid) {
    var card = s.cards[uid], i = 0, n = Math.min(8, s.keepsakes.length), free = 2 * (960 - (n ? app.KEEP_X[n - 1] + 84 : 0));
    return page("upgrade", { "t:card.improve_ask": function (it) { return line(say("card.improve_ask"), 86, it.x, it.y, { a: "middle", room: Math.min(920, free) }); }, card: function (it) { var f = R.faceOf(card.id, i++ > 0), w = it.w * 600 / 632; return P.cardAt(f, it.x + it.w * 16 / 632, it.y + it.w * 16 / 632, w, { cls: i > 1 ? "lit" : "" }); }, drop: function (it) { return "i" in it && it.y > 700 && it.y < 760; },
      "btn.improve": { act: doit("improve", uid), key: "improve", bind: "end", first: 1 }, "btn.back": { act: doit("compare", null), key: "back", back: 1 } });
  };
  DO.improve = async function (uid) { var c = app.game.state.choice; app.compare = null; await app.act({ type: "choose", card: uid }); c = app.game.state.choice; if (c && c.chosen.length >= Math.min(c.max, c.cards.length)) app.act({ type: "confirm" }); };
  S.removal = function (s, list) {
    var c = s.choice, at = c.chosen[0], paid = s.screen === "shop", o = { drop: function (it) { return it.w === 32 || (!paid && it.w === 46); } }, face = at && app.game.face(at);
    if (app.asking && at) return S.remove(s, at);
    sorts(o, "choose_from_deck");
    o["t:shop.remove"] = function (it) { return line(say("shop.remove"), 66, it.x, it.y, { a: "middle", room: 560 }); };
    o["t:75"] = paid ? String(s.shop.removal.price) : 0; o["t:pile.count"] = { n: s.deck.length };
    o["btn.choose"] = { key: "confirm", act: at ? doit("ask", true) : { type: "confirm" }, bind: "end", off: !at, now: at ? "normal" : "disabled" };
    o["btn.back"] = c.cancel ? { act: { type: "cancel" }, back: 1, key: "cancel" } : 0;
    o.add = grid(list.sort(ORDER[app.sort]), 5, function (x) { return { type: "choose", card: x.uid }; }, { key: "choose-", gap: at }) + (at ? "" : P.lines(P.wrapped(say("choose.remove"), 40, 300), 40, 383, 470, 48, { a: "middle", c: QUIET }));
    var h = page("choose_from_deck", o), cut = P.items("choose_from_deck").length;
    if (!at) return h;
    var mark = "<img " + P.src(P.items("choose_from_deck")[9].i) + " ", j = h.indexOf(mark, h.indexOf("p-choose_from_deck"));                  // it hangs in the machine's mouth, behind its front
    return h.slice(0, j) + '<div class="g" style="inset:0;clip-path:inset(0 0 377px 0)">' + P.cardAt(face, 256, 336, 254, { cls: "lit" }) + "</div>" + h.slice(j);
  };
  DO.ask = function (on) { app.asking = on; app.redraw(); };
  S.remove = function (s, uid) {
    var f = app.game.face(uid), paid = s.screen === "shop", cost = paid ? s.shop.removal.price : 0, n = s.deck.length - 1, big = P.items("remove_confirm").filter(function (it) { return "i" in it && it.w === 1920; });
    return page("remove_confirm", { card: function (it) { return '<div class="shred">' + P.cardAt(f, it.x + it.w * 16 / 632, it.y + it.w * 16 / 632, it.w * 600 / 632, { cls: "lit" }) + "</div>"; }, drop: function (it) { return !paid && it.w === 100; }, reach: function (it) { return it === big[4] || it === big[6]; },      // one crank, and an arm from further away
      "t:remove.ask": say("remove.ask", { card: f.name }), "t:remove.deck": { n: n }, "t:75": paid ? String(cost) : 0, "t:remove.left": paid ? { n: s.coins - cost } : 0,
      "btn.keep_it": { act: doit("ask", false), back: 1, key: "back" }, "btn.remove": { act: doit("shred"), key: "remove", bind: "end", first: 1 } });
  };
  DO.shred = async function () { var el = document.querySelector(".shred"); if (el) { el.classList.add("go"); await app.wait(app.calm() ? 60 : 760); } app.asking = false; app.act({ type: "confirm" }); };
  S.card = function (p) {
    var c = R.CARDS[p.id], f = R.faceOf(p.id, p.up), h = "", y = 410, list = p.list || [], at = list.indexOf(p.id), src = P.items("card_detail"), o = { card: function (it) { return P.cardAt(f, it.x + it.w * 16 / 632, it.y + it.w * 16 / 632, it.w * 600 / 632); } };
    src.forEach(function (it) { if (it.id && it.id[0] === "t") o[it.id] = 0; });
    o.drop = function (it) { return "i" in it && it.w < 1900 && !it.st; };
    var words = c.keywords.concat(f.parts.filter(function (q) { return q.term; }).map(function (q) { return q.term; })).filter(function (k, i, l) { return l.indexOf(k) === i && R.TERMS[k]; }).slice(0, 3), sep = src.filter(function (it) { return "i" in it && it.h === 7; })[0];
    h += line(f.name, 84, 988, 326, { room: 760 }) + line(say("type." + f.type) + (f.rarity && say("rarity." + f.rarity) !== "rarity." + f.rarity ? ", " + say("rarity." + f.rarity).toLowerCase() : ""), 34, 991, 380, { c: QUIET });
    words.forEach(function (k) {
      var t = R.TERMS[k], icon = A.size["term_" + k], ls = P.wrapped(t.text, 30, icon ? 640 : 760), x = icon ? 1123 : 991, tall = Math.max(icon ? 130 : 0, 66 + ls.length * 38);
      h += P.pic(Object.assign({}, sep, { x: 989, y: y })) + (icon ? put("term_" + k, 1047, y + 74, 100) : "") + line(t.name, 46, x, y + 61, { c: k === "guard" ? C.blue2 : C.brass2 }) + P.lines(ls, 30, x, y + 103, 38);
      y += tall + 38;
    });
    h += P.pic(Object.assign({}, sep, { x: 989, y: y }));
    var own = app.shown() !== "title" && app.game.state.deck ? app.game.state.deck.filter(function (u) { return app.game.state.cards[u].id === p.id; }).length : 0;
    if (own) h += line(count("card.in_deck", own), 38, 991, y + 63);
    y = Math.max(y + 97, 834);
    if (c.better) h += hot("upgrade", { view: "param", p: Object.assign({}, p, { up: !p.up }) }, 985, y, 470, 90, P.at("toggle_" + (p.up ? "on" : "off") + "_normal", 6, 10, 144, 74) + line(say("card.show_upgrade"), 38, 184, 58, { room: 280 }), "data-first", "ringed");
    else h += line(say("card.no_upgrade"), 34, 991, y + 58, { c: QUIET });
    o.toggle = 0; if (P.find("card_detail", "card.show_upgrade")) o["card.show_upgrade"] = 0;
    [["page_tab", -1], ["page_tab#2", 1]].forEach(function (q) { o[q[0]] = at < 0 || list.length < 2 ? 0 : { key: q[1] < 0 ? "prev" : "next", act: { view: "param", p: Object.assign({}, p, { id: list[(at + q[1] + list.length) % list.length] }) }, more: q[1] < 0 ? 'data-key="q" data-pad="LB"' : 'data-key="r" data-pad="RB"' }; });
    o["btn.close"] = back({ first: !c.better, key: "close" });
    return page("card_detail", Object.assign(o, { add: h }));
  };

  S.pause = function () {
    var s = app.game.state, o = { over: 1 }, act = { "pause.resume": CLOSE, "menu.settings": open("settings", { tab: "game" }), "pause.how": open("glossary"), "pause.save_quit": doit("quit"), "pause.give_up": open("giveup") };
    Object.keys(act).forEach(function (k) { o[k] = { act: act[k], key: k.split(".")[1], now: "normal", back: k === "pause.resume", nosign: 1, first: k === "pause.resume", x: k === "pause.resume" ? 1165 : undefined }; });
    function atleft(h) { return '<div class="atleft">' + h + "</div>"; }           // the drawer keeps to the right edge; the run's details stand at the left one, above a fight's counter and pile
    o["t:map.act_floor"] = function (it) { return atleft('<div class="up">' + P.word(it, { act: 1, n: s.floor }) + "</div>"); }; o["t:sum.seed"] = function (it) { return atleft('<div class="up">' + P.word(it, { code: s.seed }) + "</div>"); }; 
    o["t:pause.battle_note"] = function (it) { return '<div class="foot">' + P.word(it, say("sys.saved")) + "</div>"; };
    o.tall = function (it) {                                                          // the drawer reaches from the bar to the foot of a taller window
      var down = ";margin-top:" + P.marginY + "px";
      return it.h === 900 ? P.pic(it, "", ";margin-top:" + -P.marginY + "px") + P.pic(it, "", down + ";clip-path:inset(200px 0 0)") : it.h === 134 ? P.pic(it, "", down) : "";
    };
    o.add = atleft(hot("all", open("all"), 32, 640, P.wide(say("demo.all"), 36) + 12, 60, line(say("demo.all"), 36, 4, 42), "", "textual"));
    o.drop = function (it) { return it.w > 1900; };
    var h = page("pause", o);
    return '<div class="shade" data-shut></div>' + h;
  };
  DO.quit = function () { app.store_run(); app.base("title"); };
  var PAGES = {
    game: [["speed", ["1", "2", "0"], ["1x", "2x", "set.speed_instant"]], ["text_size", [100, 125, 150], ["100%", "125%", "150%"]], ["shake"], ["colour_marks", 0], ["hold_confirm", 0], ["tooltips", [0, 0.5, 1, 2]], ["language", P.langs]],
    video: [["resolution", ["1280 x 720", "1920 x 1080", "2560 x 1440", "3840 x 2160"], 0, 1], ["display_mode", ["full_screen", "borderless", "window"], ["set.full_screen", "set.borderless", "set.window"]], ["vsync", 0], ["frame_limit", [30, 60, 120, 144]], ["interface_size", [90, 100, 110], ["90%", "100%", "110%"]]],
    sound: [["music"], ["effects"]],
    access: [["text_size", [100, 125, 150], ["100%", "125%", "150%"]], ["shake"], ["colour_marks", 0], ["hold", ["hold", "toggle"], ["set.hold_hold", "set.hold_toggle"]], ["preview", 0]]
  };
  function said(t) { return /^set\./.test(t) ? say(t) : t; }
  function control(q, y) {
    var k = q[0], v = app.opts[k], mid = y + 48.5, z = 'data-zone="' + k + '"', h = "";
    if (q.length === 1) return '<div class="slider" data-slide="' + k + '" style="left:1240px;top:' + (mid - 32) + 'px">' + P.at("set_track", -6, 17) + '<span class="cut" style="width:' + (6 + 4.4 * v) + 'px">' + P.at("set_fill", -6, 17) + "</span>" + P.at("set_handle", 4.4 * v - 23, 0) + "</div>" + line(String(v), 40, 1780, mid + 14, { a: "end" });
    if (q[1] === 0) return P.at("toggle_" + (v ? "on" : "off") + "_normal", 1494, mid - 32) + line(say(v ? "set.on" : "set.off"), 40, 1654, mid + 14);
    if (q[2] && !q[3]) {
      var n = q[1].length, w = n > 2 && k === "display_mode" ? 226 : 178, x0 = 1780 - n * w - 12;
      var size = Math.min.apply(null, q[2].map(function (t) { return P.small(said(t), 36, w - 20); }));
      h = '<div class="segs" style="left:' + x0 + "px;top:" + (mid - 34) + "px;width:" + (n * w + 12) + 'px"></div>';
      q[1].forEach(function (val, i) { var on = String(v) === String(val), t = said(q[2][i]); h += '<button data-skip class="segb' + (on ? " on" : "") + '" ' + z + ' data-input="set-' + k + "-" + i + '" ' + P.act(doit("set", { k: k, v: val })) + ' style="left:' + (x0 + 6 + i * w) + "px;top:" + (mid - 28) + "px;width:" + w + 'px">' + line(t, size, w / 2, 40, { a: "middle", c: on ? INK : C.paper3, o: on ? 0 : 1 }) + "</button>"; });
      return h;
    }
    var words = k === "tooltips" ? (v === 0 ? say("set.off") : say("set.tooltips_after", { n: v })) : k === "language" ? P.langNames[v] : String(v);
    if (k === "resolution") return P.at("set_drop", 1340, mid - 38) + line(words, 40, 1372, mid + 14) + put("set_down", 1742, mid, 44);
    return put("set_left", 1346, mid, 52) + put("set_right", 1754, mid, 52) + line(words, 40, 1550, mid + 14, { a: "middle" });
  }
  function setRow(key, label, i, html, act, more, size) {
    var y = 176 + 97 * i;
    return '<button class="setrow" data-input="' + key + '" ' + (act ? P.act(act) : "") + (i ? "" : " data-first") + " " + (more || "") + ' style="left:598px;top:' + y + 'px;width:1202px;height:97px">' + P.at("set_row", -6, -6) + P.at("set_row_focus", -6, -6).replace("<img", '<img class="ring"') + line(label, size || 46, 28, 63.5, { room: 600 }) + "</button>" + html;
  }
  S.settings = function (p) {
    if (p.tab === "controls") return S.controls(p);
    var rows = PAGES[p.tab], o = tabs(p.tab), h = "", size = Math.min.apply(null, rows.map(function (q) { return P.small(say("set." + q[0]), 46, 600); }));
    rows.forEach(function (q, i) { h += setRow("row-" + q[0], say("set." + q[0].replace("hold_confirm", "hold_confirm")), i, control(q, 176 + 97 * i), doit("turn", { k: q[0], by: 1 }), 'data-turn="' + q[0] + '"', size); });
    if (p.tab === "game" || p.tab === "access") h += line(say("set.text_size_note"), 34, 610, 176 + 97 * rows.length + 70, { room: 1000 });
    return page("set_" + p.tab, Object.assign(o, { add: h }));
  };
  function tabs(at) {
    var o = {}; var T = ["game", "video", "sound", "controls", "access"], i = T.indexOf(at);
    T.forEach(function (t, j) { o["set." + t] = { act: { view: "param", p: { tab: t } }, key: "tab-" + t, now: t === at ? "chosen" : "normal", more: 'data-zone="tabs"' + (j === i - 1 ? ' data-key="q" data-pad="LB"' : j === i + 1 ? ' data-key="r" data-pad="RB"' : "") }; });
    o["btn.back"] = back(); o["set.reset"] = { act: doit("reset", at), key: "reset" }; return o;
  }
  DO.set = function (a) { app.opts[a.k] = a.v; app.apply(a.k); app.redraw(); };
  DO.turn = function (a) {
    var q = [].concat.apply([], Object.keys(PAGES).map(function (k) { return PAGES[k]; })).filter(function (x) { return x[0] === a.k; })[0], v = app.opts[a.k];
    if (q.length === 1) v = a.wrap === undefined && a.by === 1 && !a.step ? (v >= 100 ? 0 : Math.min(100, v + 10)) : Math.max(0, Math.min(100, v + a.by * 5));
    else if (q[1] === 0) v = !v;
    else { var i = q[1].map(String).indexOf(String(v)); v = q[1][(i + a.by + q[1].length) % q[1].length]; }
    DO.set({ k: a.k, v: v });
  };
  DO.reset = function (tab) { if (tab === "controls") P.keys = JSON.parse(JSON.stringify(app.KEYS)); else PAGES[tab].forEach(function (q) { app.opts[q[0]] = app.DEFAULTS[q[0]]; app.apply(q[0]); }); app.apply("keys"); app.redraw(); };
  var BINDS = [["ok", "keys.play_card"], ["back", "keys.back"], ["end", "keys.end_turn"], ["draw", "keys.draw_pile"], ["discard", "pile.discard_name"], ["deck", "pile.deck_name"], ["map", "keys.map"]];
  S.controls = function (p) {
    var o = tabs("controls"), dev = p.dev || (app.device() === "pad" ? "pad" : "keys"), h = "", tab = P.find("set_game", "set.game"), off = P.find("set_game", "set.video"), used = {};
    BINDS.forEach(function (b) { var k = (dev === "keys" ? P.keys.keys : P.keys.pad)[b[0]]; if (k) (used[k] = used[k] || []).push(b); });
    [["keys", "keys.keyboard", 1266], ["pad", "keys.gamepad", 1538]].forEach(function (t) { var on = t[0] === dev, src = on ? tab : off; h += P.button(Object.assign({}, src, { x: t[2], y: 46, w: 268, h: 98, k: [] }), { key: "dev-" + t[0], now: on ? "chosen" : "normal", act: { view: "param", p: { tab: "controls", dev: t[0] } }, more: 'data-zone="devs"', html: line(say(t[1]), 40, 128, 68, { a: "middle", c: on ? INK : C.paper3, o: on ? 0 : 1, room: 210 }) }); });
    BINDS.forEach(function (b, i) {
      var y = 176 + 97 * i, mid = y + 48.5, wait = p.wait === b[0], twin = (used[(dev === "keys" ? P.keys.keys : P.keys.pad)[b[0]]] || []).filter(function (x) { return x !== b; })[0], s = "";
      ["keys", "pad"].forEach(function (d) {
        var x = d === "keys" ? 1190 : 1660, on = d === dev;
        if (on && wait) { s += put("set_wait", x, mid, 70) + line(say(d === "keys" ? "keys.waiting" : "keys.waiting_pad"), 38, d === "keys" ? x + 85 : x - 85, mid + 13, { a: d === "keys" ? "start" : "end" }); return; }
        s += '<span class="bindsign" style="left:' + (x - 44) + "px;top:" + (mid - 32) + "px;opacity:" + (on ? 1 : 0.55) + '">' + P.sign(b[0]).replace(new RegExp('<span class="sign ' + (d === "keys" ? "p" : "k") + '[^]*?</span>(?=<span|$)'), "") + "</span>";
      });
      h += setRow("bind-" + b[0], say(b[1]), i, s + (twin && !wait ? '<span class="clash">' + line(say("keys.used_by", { action: say(twin[1]) }), 28, 626, y + 86, { c: C.red3, room: 480 }) + "</span>" : ""), i < 2 ? doit("fixed") : doit("bind", { k: b[0], dev: dev }));
    });
    return page("set_controls", Object.assign(o, { add: h }));
  };
  DO.fixed = function () { app.say(say("keys.play_card") + ", " + say("keys.back") + ": Enter, Esc / A, B", "neutral"); };
  DO.bind = function (a) {
    app.param({ tab: "controls", dev: a.dev, wait: a.k });
    app.input().grab(function (dev, k) {
      if (dev === a.dev && !/^(enter|escape| |a|b)$/i.test(dev === "pad" ? k : k === "a" || k === "b" ? "x" : k) && (dev === "pad" || k.length === 1)) P.keys[dev === "keys" ? "keys" : "pad"][a.k] = k;
      app.apply("keys"); app.param({ tab: "controls", dev: a.dev });
    });
  };

  var find = "";
  S.glossary = function (p) {
    var at = p.word || "guard", list = A.words.filter(function (w) { return !p.find || w[1].toLowerCase().indexOf(p.find.toLowerCase()) >= 0; }), o = {}, me = A.words.filter(function (w) { return w[0] === at; })[0], x = P.wide(say("word.see_also"), 44) + 754;
    o["t:col.search"] = 0; o["btn.back"] = back(); o["btn.tutorial"] = { act: doit("lesson"), key: "tutorial" };
    o.drop = function (it) { return it.w === 26; };
    var h = search(194, 142, 290, p.find, 42) + scroller("words", 74, 228, 400, 685, '<div style="position:relative;height:' + (list.length * 74 + 12) + 'px" data-zone="words">' + list.map(function (w, i) {
      var on = w[0] === at;
      return '<button class="wordrow' + (on ? " on" : "") + '" data-input="word-' + w[0] + '" ' + P.act({ view: "param", p: { word: w[0], find: p.find } }) + (on ? " data-first" : "") + ' style="top:' + i * 74 + 'px">' + (on ? P.at("gloss_strip", 8, -9) : "") + (A.size["term_" + w[0]] ? put("term_" + w[0], 98, 38, 60) : "") + line(w[1], 42, 158, 52, { c: on ? INK : C.paper3, o: on ? 0 : 1, room: 222 }) + "</button>";
    }).join("") + "</div>") + rail(476, 228, 685, 26);
    h += P.items("word_" + at).map(function (it) { return "t" in it ? P.word(it) : "i" in it ? P.pic(it) : page0(it); }).join("");
    me[3].forEach(function (id) { var w = A.words.filter(function (q) { return q[0] === id; })[0], ww = P.wide(w[1], 44); h += hot("also-" + id, { view: "param", p: { word: id } }, x - 6, 806, ww + 12, 72, line(w[1], 44, 6, 53, flat()), 'data-zone="also"', "inkline"); x += ww + 44; });
    var whole = P.items("glossary").filter(function (it) { return "i" in it && it.w === 2080; }).slice(2);                     // the sheet and the tools on it
    return page("glossary", Object.assign(o, { add: h, dusk: 80, once: function (it) { return whole.indexOf(it) >= 0; } }));
  };
  function page0(it) { return '<div class="g" style="left:' + it.x + "px;top:" + it.y + "px;transform:scale(" + (it.s || 1) + ')">' + it.k.map(function (k) { return "t" in k ? P.word(k) : "i" in k ? P.pic(k) : ""; }).join("") + "</div>"; }
  function search(x, y, w, v, size) { return '<input class="search" data-find data-input="search" placeholder="' + esc(say("col.search")) + '" value="' + esc(v || "") + '" maxlength="18" style="left:' + x + "px;top:" + y + "px;width:" + w + "px;font-size:" + (size || 38) + 'px">'; }
  DO.lesson = function () { app.lesson(); };

  var KINDS = [null, "attack", "skill", "power", "ally", "item", "status", "curse"], LOCKED = A.locked;
  function known(id) { return LOCKED.indexOf(id) < 0 || app.slot().opened.indexOf(id) >= 0; }
  S.collection = function (p) {
    var tab = p.tab || "cards", all = tab === "cards" ? D.cards.cards : tab === "keepsakes" ? D.keepsakes.keepsakes : tab === "tonics" ? D.tonics.tonics : D.enemies.enemies, name = tab === "cards" ? "collection" : "collection_" + tab, o = {}, h = "";
    var list = all.filter(function (c) { return (!p.kind || tab !== "cards" || c.type === p.kind) && (!p.find || c.name.toLowerCase().indexOf(p.find.toLowerCase()) >= 0); }), at = p.at && list.some(function (c) { return c.id === p.at; }) ? p.at : list[0] && list[0].id, chosen = all.filter(function (c) { return c.id === at; })[0];
    var got = all.filter(function (c) { return known(c.id); }).length, set = function (q) { return { view: "param", p: Object.assign({ tab: tab, kind: p.kind, find: p.find, at: at, who: p.who }, q) }; };
    P.items(name).forEach(function (it) { if (it.id && it.id[0] === "t") o[it.id] = 0; });
    ["cards", "keepsakes", "tonics", "enemies"].forEach(function (t) { o["col.tab_" + t] = { act: { view: "param", p: { tab: t } }, key: "tab-" + t, now: t === tab ? "chosen" : "normal", more: 'data-zone="tabs"' }; });
    o.search_line = 0; o["btn.back"] = back();
    if (tab === "cards") {
      o["type.attack"] = { key: "kind", act: set({ kind: KINDS[(KINDS.indexOf(p.kind || null) + 1) % KINDS.length], at: null }), now: p.kind ? "chosen" : "normal", words: { "type.attack": say(p.kind ? "type." + p.kind : "col.all_types") } };
      o["col.all_heroes"] = { key: "who", act: set({ who: !p.who }), now: p.who ? "chosen" : "normal", words: { "col.all_heroes": p.who ? R.HERO.name : say("col.all_heroes") } };
    }
    h += line(got + " / " + all.length, 58, 75, 170) + line(say(tab === "tonics" ? "col.found_tonics" : tab === "enemies" ? "col.found_enemies" : "col.found"), 38, 81, 213) + P.pic(P.find(name, "search_line") ? { i: P.find(name, "search_line").st.empty || P.find(name, "search_line").st.normal || P.find(name, "search_line").st.hover, x: 525, y: 195, w: 374, h: 17 } : {}) + search(545, 144, 340, p.find);
    var cells = list.map(function (c, i) {
      var on = c.id === at, act = P.act(on ? (tab === "cards" && known(c.id) ? open("card", { id: c.id, list: list.filter(function (q) { return known(q.id); }).map(function (q) { return q.id; }) }) : set({ at: c.id })) : set({ at: c.id })), first = on ? " data-first" : "", me = known(c.id);
      if (tab === "cards") {
        var x = 6 + i % 6 * 213, y = 26 + Math.floor(i / 6) * 332;
        return me ? P.cardAt(R.faceOf(c.id), x, y, 200, { key: "it-" + c.id, act: on ? open("card", { id: c.id, list: list.filter(function (q) { return known(q.id); }).map(function (q) { return q.id; }) }) : set({ at: c.id }), more: first, cls: on ? "lit" : "" }) : '<button class="hang" data-input="it-' + c.id + '" ' + act + first + ' style="left:' + x + "px;top:" + y + 'px;width:200px;height:300px">' + P.at("coll_locked", -5.3, -5.3, 210.67) + "</button>";
      }
      if (tab === "enemies") return "";
      var it = P.items("slots")[0];
      return P.button(it, { key: "it-" + c.id, act: on ? set({ at: c.id }) : set({ at: c.id }), x: i % 6 * 213, y: 14 + Math.floor(i / 6) * 213, now: on ? "focus" : "normal", more: first, html: me ? put((tab === "tonics" ? "tonic_" : "keepsake_") + c.id, 101, 101, 150, 150) : put("icon_lock", 101, 101, 78) });
    }).join(""), rows = Math.ceil(list.length / 6);
    if (tab === "enemies") {
      var place = 0, K = { low: 0.46, tall: 0.37, large: 0.315, boss: 0.345 };
      list.slice().sort(function (a, b) { return (a.rank === "boss") - (b.rank === "boss"); }).forEach(function (c) {
        var two = c.rank === "boss", x = place % 4 * 318, y = 14 + Math.floor(place / 4) * 228, w = 301 + (two ? 318 : 0), F = A.foes[c.id], on = c.id === at, k = Math.min(K[F.size], 184 / F.body[2]), z = A.size["fig_" + c.id], n = "coll_" + (two ? "two" : "one"); place += two ? 2 : 1;
        cells += '<button class="cell" data-input="it-' + c.id + '" ' + P.act(set({ at: c.id })) + (on ? " data-first" : "") + ' style="left:' + x + "px;top:" + y + "px;width:" + (w + 12) + "px;height:228px;--n:url(" + P.url(n + (on ? "_focus" : "")) + ");--h:url(" + P.url(n + (on ? "_focus" : "_hover")) + ");--f:url(" + P.url(n + "_focus") + ')">' + P.img("fig_" + c.id, "left:" + (6 + w / 2 - (F.body[0] + F.body[1]) / 2 * k) + "px;top:" + (6 + 198 - F.body[2] * k) + "px;width:" + z[0] * k + "px") + "</button>";
      });
      rows = 0;
    }
    h += scroller("coll", 77, 243, 1280, 697, '<div style="position:relative;height:' + (tab === "cards" ? 26 + rows * 332 + 20 : tab === "enemies" ? 720 : 14 + rows * 213 + 20) + 'px" data-zone="cells">' + cells + "</div>") + rail(1360, 257, 670);
    if (!list.length) h += line(say("col.no_match"), 46, 709, 560, { a: "middle" }) + hot("clear", { view: "param", p: { tab: tab } }, 540, 620, 340, 84, line(say("col.clear"), 42, 170, 54, { a: "middle" }), "data-first", "textual");
    else if (tab === "cards") {
      if (known(at)) { h += P.cardAt(R.faceOf(at), 1421, 224, 420, { key: "big", act: open("card", { id: at, list: list.filter(function (q) { return known(q.id); }).map(function (q) { return q.id; }) }) }); var wins = app.slot().won[at] || 0; h += line(count("col.won_with", wins), 38, 1631, 920, { a: "middle", room: 420 }); }
      else h += P.at("coll_locked", 1410, 213, 442) + line(say("hero.locked"), 32, 1631, 920, { a: "middle", room: 440 });
    } else h += sheet(tab, chosen);
    return page(name, Object.assign(o, { add: h }));
  };
  function sheet(tab, c) {
    var x = 1415, cx = 1631, y = 218, h = "", yy, name = line(c.name, 50, cx, 600, Object.assign(flat({ a: "middle" }), { room: 360 }));
    if (!known(c.id)) return P.at("coll_paper_low", x, y) + put("icon_lock", cx, 414, 150) + line(say("hero.locked"), 32, cx, 640, Object.assign(flat({ a: "middle" }), { room: 360 }));
    if (tab === "enemies") {
      var F = A.foes[c.id], w = F.body[1] - F.body[0], tall = F.body[2], k = Math.min(360 / w, 230 / tall), z = A.size["fig_" + c.id], boss = c.rank === "boss";
      h = P.at("coll_paper_tall", x, y) + P.img("fig_" + c.id, "left:" + (cx - (F.body[0] + F.body[1]) / 2 * k) + "px;top:" + (492 - tall * k) + "px;width:" + z[0] * k + "px") + line(c.name, 50, cx, 550, Object.assign(flat({ a: "middle" }), { room: 360 }));
      var rank = say(boss ? "map.boss" : c.rank === "hard" ? "map.hard_fight" : "map.fight"), rw = P.wide(rank, 28); h += line(rank, 28, cx - (rw + 130) / 2, 596, { c: WOOD, o: 0 }) + put("icon_heart", cx - (rw + 130) / 2 + rw + 38, 587, 42) + line(String(c.health), 38, cx - (rw + 130) / 2 + rw + 66, 600, flat());
      yy = 650; if (c.rule) { P.wrapped(c.rule, 30, 364).forEach(function (t) { h += line(t, 30, cx, yy, flat({ a: "middle" })); yy += 36; }); yy += 8; }
      c.moves.slice(0, 5).forEach(function (m) { var I = R.INTENTS[m.intent], v = m.damage ? m.damage + (m.hits ? " x " + m.hits : "") : m.guard || ""; h += put("intent_" + m.intent, 1466, yy + 14, 46, 60) + line(I.name + (v ? " " + v : ""), 28, 1510, yy + 24, Object.assign(flat(), { room: 300 })); yy += 54; });
      if (yy < 960) P.wrapped(c.story, 26, 364).slice(0, 3).forEach(function (t, i) { if (yy + 26 + i * 32 < 1030) h += line(t, 26, cx, yy + 30 + i * 32, { a: "middle", c: WOOD, o: 0 }); });
      return h;
    }
    var note = tab === "tonics" ? (c.battle_only ? say("tonic.battle_only") : "") : say("rarity." + c.rarity);
    h = P.at(tab === "tonics" ? "coll_paper_low" : "coll_paper", x, y) + put((tab === "tonics" ? "tonic_" : "keepsake_") + c.id, cx, 414, 250, 300) + name + (note ? line(note, 28, cx, 638, { a: "middle", c: WOOD, o: 0 }) : "");
    yy = note ? 690 : 656; P.wrapped(c.rule, 32, 364).forEach(function (t) { h += line(t, 32, cx, yy, flat({ a: "middle" })); yy += 38; });
    if (c.story) { yy += 12; P.wrapped(c.story, 26, 364).forEach(function (t) { h += line(t, 26, cx, yy, { a: "middle", c: WOOD, o: 0 }); yy += 32; }); }
    return h;
  }

  function places(p) { return { fight: "fight", hard: "hard", rest: "rest", shop: "shop", strongbox: "strongbox", unknown: "unknown", boss: "boss" }[p]; }
  S.history = function (p) {
    var list = p.list || app.slot().history, at = Math.min(p.at || 0, list.length - 1), o = { "btn.back": back({ first: !list.length }) }, h = "";
    if (!list.length) return page("run_history_empty", o);
    var r = list[at], card = function (won) { return P.items("run_history").filter(function (it) { return it.f === "run_card" && it.k[0].k === (won ? "history.win" : "history.loss"); })[won ? 0 : 1]; };   // the first lost one is another hero's
    P.items("run_history").forEach(function (it) { if (it.id && !/^t:history.title|^btn/.test(it.id)) o[it.id] = 0; });
    o.drop = function (it) { return Array.isArray(it.k) && !it.st && !("t" in it) || (it.w === 100 && it.y === 640) || it.w === 30; };
    o["btn.see_deck"] = { act: open("deck", { cards: r.deck }), key: "see", bind: "end" };
    var ts = P.small(say("history.title"), 86, 580);
    h += line(String(list.length), 54, 118 + P.wide(say("history.title"), ts) + 24, 84, { c: QUIET }) + scroller("runs", 110, 170, 690, 800, '<div style="position:relative;height:' + (list.length * 112 + 20) + 'px" data-zone="runs">' + list.map(function (q, i) {
      return P.button(Object.assign({}, card(q.won), { k: [] }), { key: "run-" + i, act: { view: "param", p: { at: i, list: p.list } }, x: i === at ? 22 : 6, y: 8 + i * 112, now: i === at ? "focus" : "normal", first: i === at, html: line(say(q.won ? "history.win" : q.gaveUp ? "history.abandoned" : "history.loss"), 32, 172, 73, Object.assign(flat(), { room: 190 })) + line(say("tip.floor", { n: q.floor }), 32, 380, 73, flat()) + line(String(q.points), 32, 604, 73, flat({ a: "end" })) });
    }).join("") + "</div>") + rail(782, 176, 792, 30);
    h += line(r.hero, 88, 892, 246, { room: 960 }) + line(say(r.won ? "history.on_win" : r.gaveUp ? "history.on_abandoned" : "history.on_loss", { n: r.floor }), 42, 895, 308);
    o["t:The Locksmith"] = 0; o["t:history.title"] = function (it) { return line(say("history.title"), ts, it.x, it.y); }; o["t:0:58:20"] = clock(r.ms); o["t:212"] = String(r.coins); o["t:20"] = String(r.deck.length); o["t:level.number"] = { n: r.level };
    h += line(say("map.act", { n: 1 }), 28, 892, 506, { c: QUIET }) + '<div class="trail" style="left:991px;top:494px;width:' + Math.max(0, (r.path.length - 1) * 47) + 'px"></div>' + r.path.map(function (k, i) { return put("place_" + k, 998 + i * 47, 496, k === "boss" ? 62 : 44); }).join("");
    r.keepsakes.slice(0, 7).forEach(function (k, i) { h += put("keepsake_" + k, 938 + i * 112, 690, 100, 104); }); if (r.keepsakes.length > 7) h += line("+" + (r.keepsakes.length - 7), 38, 938 + 7 * 112 - 40, 704);
    h += line(say("sum.seed", { code: r.seed }), 34, 894, 794);
    return page("run_history", Object.assign(o, { add: h }));
  };
  S.defeat = function (s) {
    var r = s.result, killer = r.killer && R.FOES[r.killer], o = { drop: function (it) { return Array.isArray(it.k) && it.T; } }, t = say("end.fell", { hero: R.HERO.name, n: r.floor }).replace(/\.$/, ""), cut = t.lastIndexOf(" ", Math.floor(t.length * 0.62) + 2), i = t.search(/ (on|auf|no|in|im) /);
    if (i > 0) cut = i;
    P.items("defeat").forEach(function (it) { if (it.id && it.id[0] === "t") o[it.id] = 0; });
    var by = killer ? say("end.killed_by", { enemy: killer.name, n: r.blow || "|" }) : "", j = by.lastIndexOf(", ");
    var h = line(t.slice(0, cut), 112, 112, 202, { room: 980 }) + line(t.slice(cut + 1), 66, 116, 288) + (killer ? line(j > 0 ? by.slice(0, j) : by, 43, 116, 410, { c: "#b5b4a0", room: 900 }) + (r.blow && j > 0 ? line(by.slice(j + 2), 43, 116, 472, { c: "#b5b4a0" }) : "") : "") + P.pic(Object.assign({}, P.items("defeat")[9].k[0], { x: 118, y: 556 })) + line((r.gaveUp ? s.hero.health : 0) + "/" + s.hero.max, 36, 343, 577, { a: "middle" });
    o["end.see_run"] = { act: { view: "base", page: "summary" }, key: "run", bind: "end", first: 1 };
    return page("defeat", Object.assign(o, { add: h, dusk: -30 }));
  };
  S.victory = function (s) {
    var up = app.levelled, name = up ? "victory" : "victory_repeat", o = {}, size = 116, t;
    while ((t = P.wrapped(say("end.victory"), size, 470)).length > 3 && size > 60) size -= 2;
    ["The last", "door is", "open."].forEach(function (x) { o["t:" + x] = 0; });
    o["t:1:12:40"] = clock(app.ms()); if (up) o["t:end.level_up"] = { n: up };
    o["end.see_run"] = { act: { view: "base", page: "summary" }, key: "run", bind: "end", first: 1 }; o["btn.go_on"] = { act: doit("goon"), key: "goon" };
    return page(name, Object.assign(o, { add: P.lines(t, size, 104, 384, 104), dusk: 80 }));
  };
  DO.goon = function () { app.say(say("demo.no_end"), "neutral"); };
  S.summary = function (s) {
    var r = s.result, o = {}, h = "", got = {}, cards = {}, list = [], src = P.items("run_summary").filter(function (it) { return it.f === "card_line"; }), u = app.gain;
    o.drop = function (it) { return "i" in it && ((it.w === 100 && it.h === 100) || it.w === 1006); };                 // its sample keepsakes and bar
    r.lines.forEach(function (l) { got[l.key] = l; });
    P.items("run_summary").forEach(function (it) { if (it.id && !/^btn|^menu/.test(it.id)) o[it.id] = 0; });
    [["floors", 278], ["hard_fights", 364], ["bosses", 450], ["untouched", 536]].forEach(function (q) { var l = got[q[0]] || { count: 0, points: 0 }, y = q[1]; h += line(String(l.count), 34, 312, y, flat({ a: "end" })) + line(count("sum." + q[0], l.count), 28, 326, y - 1, Object.assign(flat(), { room: 300 })) + line(String(l.points), 40, 716, y + 1, flat({ a: "end" })); });
    h += line(say("sum.total"), 62, 282, 722, Object.assign(flat(), { room: Math.min(190, 719 - 282 - 26 - Math.min(250, P.wide(String(r.total), 154))) })) + '<div class="total">' + line(String(r.total), 154, 719, 760, Object.assign(flat({ a: "end" }), { room: 250 })) + "</div>" + line(R.HERO.name, 86, 852, 125) + line(say(r.won ? "history.on_win" : r.gaveUp ? "history.on_abandoned" : "history.on_loss", { n: r.floor }), 42, 856, 184) + line(count("sum.final_deck", s.deck.length), 38, 854, 268);
    s.deck.forEach(function (uid) { var f = R.faceOf(s.cards[uid].id, s.cards[uid].up), k = f.id + f.up; if (!cards[k]) { cards[k] = { f: f, n: 0 }; list.push(cards[k]); } cards[k].n++; });
    list.sort(function (a, b) { return b.n - a.n || byName(a.f, b.f); });
    var rows = list.slice(0, list.length > 8 ? 7 : 8), type = {}; src.forEach(function (it, i) { type[["attack", "skill", "attack", "skill", "skill", "attack", "skill", "power"][i]] = it; });
    h += '<div data-zone="deck">' + rows.map(function (c, i) {
      return P.button(Object.assign({}, type[c.f.type] || type.skill, { k: [], x: i < 4 ? 846 : 1372, y: 288 + 81 * (i % 4) }), { key: "line-" + i, act: open("card", { id: c.f.id, up: c.f.up, list: rows.map(function (q) { return q.f.id; }) }), html: (c.f.cost === null ? "" : line(String(c.f.cost), 44, 48, 53, flat({ a: "middle" }))) + line(c.f.name, 34, 108, 53, Object.assign(flat(), { room: 270 })) + line("x" + c.n, 34, 434, 53, flat({ a: "end" })) });
    }).join("") + (list.length > 8 ? hot("line-more", open("deck"), 1372, 531, 484, 78, line("+" + (list.length - 7), 44, 24, 54), "", "textual") : "") + "</div>";
    s.keepsakes.slice(0, 4).forEach(function (k, i) { h += put("keepsake_" + k, 893 + i * 98, 696, 96, 92); }); if (s.keepsakes.length > 4) h += line("+" + (s.keepsakes.length - 4), 38, 1240, 710);
    h += line(say("sum.seed", { code: s.seed }), 34, 1652, 710, { a: "end", room: 330 }) + line(say("sum.next_unlock"), 36, 854, 818) + line(number(Math.min(u.goal, u.after)) + " / " + number(u.goal), 38, 1850, 818, { a: "end" });
    h += P.at("sum_track", 848, 836, 1006, A.size.sum_track[1]) + '<span class="cut" style="left:854px;top:842px;height:18px;width:' + 994 * Math.min(1, u.after / u.goal) + 'px">' + P.at("sum_gain", 0, 0) + '</span><span class="cut" style="left:854px;top:842px;height:18px;width:' + 994 * Math.min(1, u.before / u.goal) + 'px">' + P.at("sum_had", 0, 0) + "</span>";
    o["btn.copy"] = { act: doit("copy", s.seed), key: "copy" }; o["btn.title"] = { act: doit("after", "title"), key: "title", back: 1, nosign: 1 }; o["menu.new_run"] = { act: doit("after", "choose_hero"), key: "again", bind: "end", first: 1 };
    return page("run_summary", Object.assign(o, { add: h }));
  };
  DO.copy = function (t) { try { navigator.clipboard.writeText(t).catch(function () {}); } catch (e) { /* a frame may forbid it */ } app.say(say("demo.copied"), "neutral"); };
  DO.after = function (to) { app.next = to; app.base(app.fresh.length ? "unlock" : to); };
  S.unlock = function (p) {
    var n = p.n || 0, id = app.fresh[n], f = R.faceOf(id), o = { card: function (it) { return P.cardAt(f, it.x + it.w * 16 / 632, it.y + it.w * 16 / 632, it.w * 600 / 632, { cls: "lit rise" }); } }, t = say("unlock.card", { name: "|" }).split(": |. "), last = n >= app.fresh.length - 1;
    P.items("unlock").forEach(function (it) { if (it.id && it.id[0] === "t") o[it.id] = 0; });
    o.drop = function (it) { return "i" in it && it.y === 653; }; o.hangs = function (it) { return it.y < 200 && it.w < 1000; };
    o.add = line(t[0], 72, 161, 339, { c: C.brass2, room: 520 }) + line(f.name, 112, 161, 463, { room: 704 }) + line(t[1] || "", 50, 161, 532, { room: 744 }) + '<div class="cut" style="left:161px;top:645px;width:522px;height:30px">' + P.at("sum_track", 0, 0) + "</div>" + '<span class="cut" style="left:167px;top:651px;height:18px;width:' + 510 * (n + 1) / app.fresh.length + 'px">' + P.at("sum_gain", 0, 0) + "</span>" + line(say("unlock.count", { n: n + 1, of: app.fresh.length }), 45, 715, 675);
    o["btn.skip_all"] = last ? 0 : { act: doit("unlocked"), key: "skip", back: 1 }; o["btn.next"] = { act: last ? doit("unlocked") : { view: "param", p: { n: n + 1 } }, key: "next", bind: "end", first: 1 };
    return page("unlock", o);
  };
  DO.unlocked = function () { app.fresh = []; app.base(app.next || "title"); };

  S.all = function () {
    var L = app.SCREENS, o = {}, h = line(say("demo.all"), 84, 168, 121); P.items("set_game").forEach(function (it) { if (it.id) o[it.id] = 0; });
    o.drop = function (it) { return it.w === 86; }; o["btn.back"] = back();
    var x = [154, 502, 850, 1198, 1546], per = Math.ceil(L.length / 5), size = 34 * L.reduce(function (k, q) { return Math.min(k, 312 / P.wide(q[0], 34)); }, 1);      // one size for all
    h += L.map(function (q, i) { return hot("go-" + i, doit("jump", i), x[Math.floor(i / per)], 172 + i % per * 73, 336, 69, line(q[0], size, 14, 46), (i ? "" : "data-first ") + 'data-zone="col' + Math.floor(i / per) + '"', "ringed"); }).join("");
    return page("set_game", Object.assign(o, { add: h + link("kit", open("kit"), 1780, 78) }));
  };
  S.kit = function () {
    var o = { "btn.back": back() }, h = line(say("demo.kit"), 84, 168, 121) + line(say("kit.files"), 34, 170, 178, { c: QUIET, room: 1500 });
    P.items("set_game").forEach(function (it) { if (it.id && it.id !== "btn.back") o[it.id] = 0; });
    o.drop = function (it) { return it.w === 86; };
    function at(html, x, y, turn) { return '<div class="g" style="left:' + x + "px;top:" + y + "px;" + (turn ? "transform:rotate(" + turn + "deg)" : "") + '">' + html + "</div>"; }
    function shot(n, x, y, turn) { return at('<div class="shot">' + P.img("shot_" + n, "left:0;top:0;width:288px;height:162px") + "</div>", x, y, turn); }
    function scene(n, x, from) { return '<div class="cut" style="left:' + x + 'px;top:0;width:166px;height:190px;border-radius:6px">' + P.items(n).filter(function (it) { return "i" in it && it.w >= 1900; }).map(function (it) { return P.img(it.i, "left:" + -from + "px;top:0;height:190px;width:366px"); }).join("") + "</div>"; }
    function row(list, y, step, size) { return list.map(function (n, i) { return P.put(n, 36 + i * step, y, size, size * 1.1) + (n === "sign_pad_a" ? line("A", 34, 36 + i * step, y + 8, { a: "middle" }) : ""); }).join(""); }
    var pics = [
      ["screens", shot("rest", 0, 24, -5) + shot("battle", 210, 24, 5) + shot("shop", 105, 6)],
      ["cards", ["quick_hands", "umbrella_jab", "heavy_swing", "locked_drawer", "pry_open"].map(function (c, i) { return at(P.cardAt(R.faceOf(c), 0, 0, 122), 6 + i * 92, 6 + (i - 2) * (i - 2) * 5, (i - 2) * 5); }).join("")],
      ["figures", [["fig_gull_inspector", 70, 188], ["fig_drawer_clerk", 390, 190], ["fig_key_crab", 300, 84], ["fig_stamp_hopper", 482, 92], ["hero_full", 200, 192]].map(function (f) { return P.put(f[0], f[1], 194 - f[2] / 2, f[2]); }).join("")],
      ["scenes", scene("event", 0, 12) + scene("victory", 178, 138) + scene("event_ferry_nurse", 356, 58)],
      ["icons", row(["keepsake_bent_key", "keepsake_moth_jar", "keepsake_night_thermos", "tonic_dock_rum", "term_shield", "term_muscle", "place_boss"], 44, 74, 72) + row(["icon_heart", "icon_coin", "place_shop", "sign_pad_a", "sign_dpad", "sign_mouse_left", "sign_key_enter"], 140, 74, 66)],
      ["buttons", ["normal", "hover", "pressed", "focus", "disabled"].map(function (s, i) { var x = i % 3 * 180 + (i > 2 ? 90 : 0), y = i > 2 ? 104 : 14; return P.at("btn_go_280_" + s, x, y, 172) + line(say("kit.states").split(" ")[i], 25, x + 84, y + 40, { a: "middle", room: 128, c: s === "disabled" ? "#7d8f86" : "" }); }).join("")]
    ];
    h += pics.map(function (p, i) { return '<div class="g" style="left:' + (170 + i % 3 * 580) + "px;top:" + (i > 2 ? 572 : 218) + 'px">' + p[1] + line(say("kit." + p[0]), 52, 0, 256) + line(say("kit." + p[0] + ".more"), 29, 0, 300, { c: QUIET, room: 540 }) + "</div>"; }).join("");
    var t = say("demo.get");
    h += P.button({ x: 1500, y: 936, w: 372, h: 122, f: "button", now: "normal", id: "get", st: { normal: "btn_go_372_normal", hover: "btn_go_372_hover", pressed: "btn_go_372_pressed", focus: "btn_go_372_focus", disabled: "btn_go_372_disabled" }, k: [] },
      { key: "get", act: doit("get"), bind: "end", first: 1, html: line(t, 42, 186, 76, { a: "middle", room: 268 }) });
    return page("set_game", Object.assign(o, { add: h }));
  };
  DO.jump = function (i) { app.jump(app.SCREENS[i]); };
  S.do = DO; S.need = need; S.mods = MODS; S.clock = clock;
  return S;
};
