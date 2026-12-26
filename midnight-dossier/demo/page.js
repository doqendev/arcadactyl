var DeckPage = (function () {
  "use strict";
  var A = DeckArt, C = A.color, P = { lang: "en", margin: 0, marks: false, keys: {}, seen: {} }, urls = {}, dense = {};
  var LANGS = P.langs = ["en", "de", "pt-PT"], LANG_NAMES = P.langNames = { en: "English", de: "Deutsch", "pt-PT": "Português" };
  var OWN = {
    "demo.all": ["All screens", "Alle Bildschirme", "Todos os ecrãs"],
    "demo.hero": ["Choose a hero", "Wähle deine Figur", "Personagem"], "demo.gift": ["Opening gift", "Startgeschenk", "Presente inicial"],
    "demo.upgrade": ["Upgrade a card", "Karte verbessern", "Melhorar uma carta"],
    "demo.one_hero": ["Only the Locksmith is playable in this demo.", "In dieser Demo ist nur der Schlosser spielbar.", "Nesta demo só o Serralheiro é jogável."],
    "demo.kit": ["What’s in the kit", "Das steckt im Kit", "O que vem no kit"],
    "demo.get": ["Get the full kit", "Das ganze Kit holen", "Obter o kit completo"],
    "demo.shop": ["The kit is at arcadactyl.itch.io", "Das Kit gibt es auf arcadactyl.itch.io", "O kit está em arcadactyl.itch.io"],
    "demo.full": ["Leave full screen", "Vollbild beenden", "Sair do ecrã inteiro"],
    "demo.no_full": ["Your browser needs a click or a key for this.", "Dafür braucht der Browser einen Klick oder eine Taste.", "Para isto, o navegador precisa de um clique ou de uma tecla."],
    "demo.no_shop": ["The kit’s page is not online yet.", "Die Seite des Kits ist noch nicht online.", "A página do kit ainda não está online."],
    "kit.files": ["Every element as PNG (1x and 2x) and SVG, with an optional Unity package", "Jedes Teil als PNG in 1x und 2x und als SVG, auf Wunsch mit Unity-Paket", "Cada peça em PNG a 1x e 2x e em SVG, com um pacote Unity opcional"],
    "kit.screens": ["46 screens", "46 Bildschirme", "46 ecrãs"], "kit.screens.more": ["As PNG, or as prefabs for Unity", "Als PNG oder als Prefabs für Unity", "Em PNG, ou como prefabs para Unity"],
    "kit.cards": ["60 cards", "60 Karten", "60 cartas"], "kit.cards.more": ["Plus layered frames for 7 card types", "Dazu Rahmen in Ebenen für 7 Kartentypen", "E molduras em camadas para 7 tipos de carta"],
    "kit.figures": ["11 characters", "11 Figuren", "11 personagens"], "kit.figures.more": ["A hero, 8 enemies and 2 bosses", "Ein Held, 8 Gegner und 2 Bosse", "Um herói, 8 inimigos e 2 chefes"],
    "kit.scenes": ["27 scenes", "27 Szenen", "27 cenários"], "kit.scenes.more": ["All in layers", "Jede in Ebenen", "Cada um em camadas"],
    "kit.icons": ["154 icons", "154 Symbole", "154 ícones"], "kit.icons.more": ["Plus 61 input prompts", "Dazu 61 Tasten und Knöpfe als Bild", "E 61 sinais de teclas e botões"],
    "kit.buttons": ["Buttons and panels", "Buttons und Tafeln", "Botões e painéis"], "kit.buttons.more": ["Five states each, ready to 9-slice", "Je fünf Zustände, und Ränder, die mitwachsen", "Cinco estados cada, e margens que esticam"],
    "kit.states": ["Normal Hover Pressed Focus Disabled", "Normal Hover Gedrückt Fokus Gesperrt", "Normal Hover Premido Foco Inativo"],
    "demo.no_end": ["The demo ends here.", "Hier endet die Demo.", "A demo acaba aqui."],
    "demo.turn": ["Turn your phone sideways", "Dreh dein Handy quer", "Roda o telemóvel"],
    "demo.sample": ["You are looking at the map", "Das ist schon die Karte", "Já estás a ver o mapa"],
    "demo.copied": ["Seed copied", "Seed kopiert", "Seed copiada"],
    "demo.throw": ["Throw away", "Wegwerfen", "Deitar fora"],
    "demo.defeated": ["Defeated", "Besiegt", "Derrotado"], "demo.blocked": ["Blocked", "Geblockt", "Bloqueado"],
    "demo.boss_marks": ["At 160 and 80 health he loses his Muscle and his next action.", "Bei 160 und 80 Leben verliert er seine Muskeln und seine nächste Aktion.", "Com 160 e 80 de vida perde os Músculos e a ação seguinte."]
  };
  P.pieces = function (o) { Object.keys(o).forEach(function (n) { urls[n] = URL.createObjectURL(new Blob([o[n]], { type: "image/svg+xml" })); }); };
  P.pack = function (list, data) {
    var all = atob(data), at = 0;
    list.split(",").forEach(function (e) {
      var q = e.split(" "), n = +q[1], b = new Uint8Array(n);
      for (var i = 0; i < n; i++) b[i] = all.charCodeAt(at + i);
      at += n; urls[q[0]] = URL.createObjectURL(new Blob([b], { type: "image/webp" })); dense[q[0]] = q[2];
      if ((A.framed || []).indexOf(q[0]) >= 0) document.documentElement.style.setProperty("--a-" + q[0], "url(" + urls[q[0]] + ")");
    });
  };
  var url = P.url = function (n) { return urls[n] || "art/" + n + (/^shot_/.test(n) ? ".webp" : ".svg"); };
  P.src = function (n) { return dense[n] ? 'srcset="' + urls[n] + " " + dense[n] + 'x"' : 'src="' + url(n) + '"'; };           // for an <img>: it keeps the part's own size
  P.show = function (img, n) { if (dense[n]) img.srcset = urls[n] + " " + dense[n] + "x"; else img.src = url(n); };
  var esc = P.esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  P.img = function (n, css, cls) { return "<img " + P.src(n) + ' alt="" draggable="false"' + (cls ? ' class="' + cls + '"' : "") + (css ? ' style="' + css + '"' : "") + ">"; };
  P.put = function (n, cx, cy, h, w) {                                            // a part centred on a point, at a height (or in a box w x h)
    var z = A.size[n]; if (w) h = Math.min(h, w * z[1] / z[0]);
    var ww = z[0] * h / z[1];
    return P.img(n, "left:" + (cx - ww / 2).toFixed(1) + "px;top:" + (cy - h / 2).toFixed(1) + "px;height:" + h.toFixed(1) + "px");
  };
  P.at = function (n, x, y, w, h) { var z = A.size[n]; return P.img(n, "left:" + x + "px;top:" + y + "px;width:" + (w || z[0]) + "px;height:" + (h || (w ? z[1] * w / z[0] : z[1])) + "px"); };
  P.act = function (a) { return "data-action='" + JSON.stringify(a).replace(/'/g, "&#39;") + "'"; };

  var pen = document.createElement("canvas").getContext("2d");
  var wide = P.wide = function (t, size) { pen.font = "100px Display"; return pen.measureText(t).width * size / 100; };
  P.wrapped = function (t, size, room) {
    var lines = [], cur = "";
    String(t).split(" ").forEach(function (w) { var n = cur ? cur + " " + w : w; if (cur && wide(n, size) > room) { lines.push(cur); cur = w; } else cur = n; });
    return lines.concat(cur);
  };
  var say = P.say = function (key, v, half) {
    v = v || {};
    var S = DeckData.strings, own = OWN[key], t = own ? own[LANGS.indexOf(P.lang)] : v.n === 1 && S[P.lang][key + ".one"] || S[P.lang][key] || S.en[key] || key;
    t = t.replace(/\{([\w-]+)\}/g, function (m, k) { return v[k] === undefined ? m : typeof v[k] === "number" && v[k] % 1 && P.lang !== "en" ? String(v[k]).replace(".", ",") : v[k]; });
    if (half === undefined) return t;
    var i = t.search(/[.?!] /);
    return i < 0 ? (half ? "" : t) : half ? t.slice(i + 2) : t.slice(0, i + 1);
  };
  var small = P.small = function (t, size, room, least) { while (size > (least || 20) && wide(t, size) > room) size -= 1; return size; };
  var line = P.line = function (t, size, x, y, o) {
    o = o || {}; if (o.room) size = small(t, size, o.room);
    return '<svg class="w" style="left:' + x + "px;top:" + y + 'px"><text font-size="' + size + '"' + (o.a ? ' text-anchor="' + o.a + '"' : "") + ' fill="' + (o.c || C.paper3) + '"' +
      (o.o === 0 ? "" : ' stroke="' + C.outline + '" stroke-width="' + Math.max(3, size * 0.13).toFixed(1) + '"') + ">" + esc(t) + "</text></svg>";
  };
  P.lines = function (list, size, x, y, step, o) { return list.map(function (t, i) { return line(t, size, x, y + i * step, o); }).join(""); };
  function wordsOf(w, v) {                                                       // a line as the layout has it, with other values or in another language
    if (typeof v === "string") return v;
    if (!w.k) return w.t;
    if (!v && P.lang === "en") return w.t;
    return say(w.k, Object.assign({}, w.v, v), w.h);
  }
  function word(w, v, room) {
    var t = wordsOf(w, v), size = w.m ? w.m[0] : w.z, lim = w.m ? w.m[1] : room || (t === w.t ? 0 : Math.max(wide(w.t, w.z) * 1.15, 60));
    if (w.m && t === w.t) { size = w.z; lim = 0; }
    return line(t, Math.min(size, w.cap || size), w.x, w.y, { a: w.a, c: w.c, o: w.o ? 1 : 0, room: lim });
  }
  P.word = word;
  function settle(it, k) {
    if (k.a || !k.m || it.f === "word") return k;
    var is = wide(k.t, k.z);
    return Object.assign({}, k, Math.abs(k.x + is / 2 - it.w / 2) < 4 ? { a: "middle", x: k.x + is / 2, m: [k.m[0], Math.max(is, Math.min(k.m[1] + 24, it.w - Math.max(52, Math.min(76, it.w * 0.2))))] } : { m: [k.m[0], Math.max(is, Math.min(k.m[1], it.w - k.x - 36))] });
  }
  var caps = {};
  function level(items, o) {
    var left = [];
    caps = {};
    items.forEach(function (it) {
      var ks = it.st && it.id && (it.k || []).filter(function (k) { return "t" in k; });
      if (!ks || ks.length !== 1 || !ks[0].k || o[it.id] === 0 || (o[it.id] || {}).words) return;
      left.push({ it: it, k: settle(it, ks[0]), y: it.y + ks[0].y, z: ks[0].z });
    });
    left.sort(function (a, b) { return a.it.x - b.it.x; });
    while (left.length) {
      var side = [left[0]], one = left[0];
      left.slice(1).forEach(function (b) { var end = side[side.length - 1].it; if (Math.abs(b.y - one.y) <= 14 && Math.abs(b.z - one.z) <= 3 && b.it.x - end.x - end.w <= 70) side.push(b); });
      left = left.filter(function (b) { return side.indexOf(b) < 0; });
      if (side.length < 2) continue;
      var least = Math.min.apply(null, side.map(function (b) { var t = wordsOf(b.k); return t === b.k.t ? b.k.z : small(t, b.k.m ? b.k.m[0] : b.k.z, b.k.m ? b.k.m[1] : b.it.w - 44); }));
      side.forEach(function (b) { caps[b.it.id] = least; });
    }
  }

  P.plate = function (w) {
    var k = w / 700, ink = { c: C.ink, o: 0 };
    return '<svg style="position:absolute;left:0;top:0" viewBox="0 0 700 236" width="' + w + '" height="' + 236 * k + '"><path d="M8 40L8 28Q8 8 28 8L236 8L262 34L672 34Q692 34 692 54L692 208Q692 228 672 228L28 228Q8 228 8 208Z" fill="' + C.paper2 + '" stroke="' + C.ink + '" stroke-width="' + (5 / k).toFixed(1) + '"/><circle cx="662" cy="62" r="9" fill="' + C.ink + '"/></svg>' +
      line("Midnight Dossier", 72 * k, 36 * k, 121 * k, ink) + line("Deckbuilder UI Kit", 42 * k, 38 * k, 185 * k, { c: C.red0, o: 0 });
  };

  var sign = P.sign = function (name, style) {                                  // the key and the pad button of a thing the player can bind, or a fixed one
    var k = P.keys.keys[name] || name, p = P.keys.pad[name], h = "", s = style ? ' style="' + style + '"' : "";
    if (name === "ok") { k = "enter"; p = "A"; } if (name === "back") { k = "esc"; p = "B"; }
    var plate = function (n, t, cls) { return '<span class="sign ' + cls + '"' + s + ">" + P.img("sign_" + n) + (t ? "<b" + (t.length > 1 ? ' class="two"' : "") + ">" + esc(t) + "</b>" : "") + "</span>"; };
    h += /^.$/.test(k) ? '<span class="sign k"' + s + ">" + P.img("sign_key_blank") + "<b>" + esc(k.toUpperCase()) + "</b></span>" : A.size["sign_key_" + k] ? plate("key_" + k, k === "esc" ? "esc" : "", "k" + (k === "enter" ? " wide" : "")) : "";
    if (p) h += plate({ Menu: "menu", View: "view" }[p] || "pad_" + p.toLowerCase(), /^(Menu|View)$/.test(p) ? "" : p, "p");
    return h;
  };
  P.bound = function (name) { return 'data-key="' + P.keys.keys[name] + '" data-pad="' + P.keys.pad[name] + '"'; };
  var button = P.button = function (it, o) {
    o = o || {};
    var st = it.st, now = o.now || (/^(disabled|focus|chosen_focus|blocked)$/.test(it.now) ? "normal" : it.now), n = st[now] || st.normal, on = /^chosen/.test(now), names = {}, dy = o.back || o.bind ? -34 : 0;
    var vars = "--n:url(" + url(n) + ");--h:url(" + url(on ? n : st.hover || n) + ");--p:url(" + url(st.pressed || n) + ");--d:url(" + url(st.disabled || st.blocked || n) + ");--f:url(" + url(on ? st.chosen_focus || n : st.focus || n) + ")";
    var was = /^chosen/.test(it.now), h = (it.k || []).map(function (k) {
      if (!("t" in k)) return "i" in k && !o.plain ? pic(k) : "";
      if (was !== on) k = Object.assign({}, k, on ? { c: C.ink, o: 0 } : { c: C.paper3, o: 1 });         // chosen ones are paper with ink on it
      var id = k.k ? k.k + (k.h !== undefined ? ":" + k.h : "") : k.t; names[id] = (names[id] || 0) + 1; if (names[id] > 1) id += "#" + names[id];
      var v = o.words && o.words[id];
      k = settle(it, k);
      if (caps[it.id]) k = Object.assign({}, k, { cap: caps[it.id] });
      if (o.down) k = Object.assign({}, k, { y: k.y + o.down });
      return v === 0 ? "" : word(k, v, k.a === "middle" ? it.w - 44 : it.f === "word" ? 400 : 0);
    }).join("");
    var x = o.x === undefined ? it.x : o.x, y = o.y === undefined ? it.y : o.y;
    if (/_tab$/.test(it.f) && it.f !== "top_tab") x += x < 960 ? -P.margin : P.margin;
    return '<button class="bt f-' + it.f.replace(/\W/g, "") + " " + (o.cls || "") + '" data-input="' + (o.key || it.id) + '" ' + (o.act ? P.act(o.act) : "") + (o.bind ? " " + P.bound(o.bind) : "") + (o.back ? " data-cancel" : "") + (o.first ? " data-first" : "") +
      (o.off ? ' aria-disabled="true"' : "") + " " + (o.more || "") + ' style="left:' + x + "px;top:" + y + "px;width:" + it.w + "px;height:" + it.h + "px;" + vars + '">' + h + (o.html || "") +
      (dy && !o.nosign ? sign(o.back ? "back" : o.bind, "position:absolute;left:" + (it.w / 2 - 22) + "px;top:" + dy + "px") : "") + "</button>";
  };

  function css(T) {
    return T.replace(/translate\(([^)]*)\)/g, function (m, a) { return "translate(" + a.split(",").map(function (v) { return v + "px"; }).join(",") + ")"; })
      .replace(/rotate\(([-\d.]+)[, ]+([-\d.]+)[, ]+([-\d.]+)\)/g, "translate($2px,$3px) rotate($1deg) translate(-$2px,-$3px)");
  }
  var CUT = { rest_stop: 450, upgrade: 420, act_cleared: 520, cleared_phone: 520, cleared_bell: 520, cleared_boots: 520, run_summary: 252 };
  function past(it) {
    var o = P.how || {}, flat = it.i[0] === "l", all = it.w >= 1900 && it.x <= 0 && it.x + it.w >= 1920 && (!flat || it.h > 1000), part = it.w === CUT[P.last], h = "";
    if (P.last === "pile_viewer" || !P.margin || !all && !part || o.once && o.once(it)) return "";
    var a = (flat ? 0 : it.x) + 1, b = (flat ? 1920 : it.x + it.w) - 1, l = Math.ceil(P.margin + a) + 2, r = Math.ceil(1920 + P.margin - b) + 2;      // mirrored one unit inside its edge, so that no gap shows there
    function strip(x, w, at, how) { h += '<span class="past" style="left:' + x + "px;top:" + it.y + "px;width:" + w + "px;height:" + it.h + 'px">' + P.img(it.i, "left:" + at + "px;top:0;width:" + it.w + "px;height:" + it.h + "px;" + how) + "</span>"; }
    if (o.reach && o.reach(it)) strip(b, r, it.x - b, "transform-origin:" + (b - it.x - 0.5) + "px 0;transform:scaleX(800)");
    else {
      if (l > 2 && (all || it.x < 960)) strip(a - l, l + 1, a + l - it.x - it.w, "transform:scaleX(-1)");
      if (r > 2 && (all || it.x > 960)) strip(b - 1, r + 1, b + 1 - it.x - it.w, "transform:scaleX(-1)");
    }
    return h;
  }
  var SHUT = /^(glossary|run_history|victory|act_banner|act_cleared|cleared_|defeat|difficulty|strongbox)/;
  function folded(it) {
    var whole = pic(it), end = it.y + it.h, h = whole;
    [[it.y <= 0, it.y - 102, 102 + it.y], [end >= 1079, end, end]].forEach(function (q) {
      if (q[0]) h += '<span class="past" style="left:-400px;top:' + q[1] + 'px;width:2720px;height:102px"><span class="fold" style="top:' + (q[1] === end ? end : 102 + it.y) + 'px">' + whole + "</span></span>";
    });
    return h;
  }
  function pic(it, cls, more) { return past(it) + P.img(it.i, "left:" + it.x + "px;top:" + it.y + "px;width:" + it.w + "px;height:" + it.h + "px" + (it.r ? ";transform:rotate(" + it.r + "deg)" : "") + (more || ""), cls); }
  P.pic = pic;
  function scenic(it) { return "i" in it && it.w >= 1900; }
  function framed(it) { return it.C && /^M0 0[LH]/.test(it.C) && /1080/.test(it.C); }                 // a group cut by the screen's own edge
  P.items = function (name) { return DeckLayouts[name]; };
  P.find = function (name, id) { var l = DeckLayouts[name], r = null; (function go(a) { a.forEach(function (x) { if (x.id === id && !r) r = x; if (Array.isArray(x.k) && !x.st) go(x.k); }); })(l); return r; };
  P.page = function (name, o) {
    o = o || {};
    P.last = name; P.how = o;
    var used = {}, order = 0, back = [], edge = [], deep = 0, unders = o.under || "", list = DeckLayouts[name], ends = 0;
    list.forEach(function (it, i) { if (scenic(it) || framed(it) && it.k.some(scenic)) ends = i + 1; });                 // the scene's own pictures come first
    function each(it) {
      if (o.drop && o.drop(it)) return "";
      if (it.bar) return "";
      if (it.card) return o.card ? o.card(it, order++) : "";
      if (it.id) {
        used[it.id] = 1;
        var v = o[it.id];
        if (v === 0) return "";
        if (typeof v === "function") return v(it);
        if (it.st) { if (!v && !o.quiet) console.warn("no answer for " + it.id + " on " + name); return button(it, v); }
        return word(it, v, it.a === "middle" ? 0 : 0);
      }
      if (Array.isArray(it.k)) {
        var s = "";
        if (it.C) s += "clip-path:path('" + it.C.replace("L1920 1080L0 1080", "L1920 1080L0 1080") + "');inset:0;";
        if (it.T) s += "transform:" + css(it.T) + ";";
        if (it.O) s += "opacity:" + it.O + ";";
        if ("x" in it) s += "left:" + it.x + "px;top:" + it.y + "px;" + (it.s && it.s !== 1 ? "transform:scale(" + it.s + ");" : "");
        if (framed(it)) s = "";
        if (s) deep++;
        var g = '<div class="g" style="' + s + '">' + it.k.map(each).join("") + "</div>";
        if (s) deep--;
        return g;
      }
      var cut = "", tall = P.marginY && o.tall && o.tall(it);
      if (tall) return tall;
      if (P.marginY && o.hangs && o.hangs(it)) return pic(it, P.beyond && it.y <= 0 ? "dim" : "", ";margin-top:" + -P.marginY + "px");      // it comes out of the ceiling, however high that is
      if (P.marginY && !o.over && !deep && it.i[0] === "p" && !it.r && (it.y <= 0 || it.y + it.h >= 1079)) {
        edge.push(it); cut = ";clip-path:inset(" + Math.max(0, -it.y) + "px 0 " + Math.max(0, it.y + it.h - 1080) + "px)";
      }
      if (scenic(it)) { back.push(it); return it.w > 2000 ? pic(it, "layer", ";--k:" + back.length + cut) : pic(it, "", cut); }
      return pic(it, "", cut);
    }
    level(DeckLayouts[name], o);
    var scene = list.slice(0, ends).map(each).join(""), h = (o.grows ? '<div class="grows">' + scene + "</div>" : scene) + (P.margin && o.dusk ? '<div class="dusks" style="--d:' + o.dusk + 'px"></div>' : "") + (P.marginY && SHUT.test(name) ? '<div class="shuts" style="--k:' + Math.min(100, Math.ceil(P.marginY)) + 'px"></div>' : "") + (o.on || "") + list.slice(ends).map(each).join("");
    caps = {};
    Object.keys(o).forEach(function (id) { if (/[.:#]|^(arrow|lever|row)/.test(id) && !used[id]) console.warn("nothing called " + id + " on " + name); });
    var around = back.length && !o.over ? '<div class="ground"></div><div class="around">' + back.slice(0, 6).map(function (it) { return pic(it); }).join("") + "</div>" + (edge.length ? edge.map(folded).join("") + '<div class="dusk up"></div><div class="dusk"></div>' : "") : "";
    return around + '<div class="page p-' + name + (P.seen[name] ? "" : " enter") + '">' + unders + h + (o.add || "") + "</div>";
  };

  function words(t, size, x, y, fill, contour, more) {
    return '<text x="' + x + '" y="' + y.toFixed(1) + '" font-size="' + size + '" text-anchor="middle" fill="' + fill + '"' + (contour ? ' stroke="' + C.outline + '" stroke-width="' + Math.max(3, size * 0.13) + '"' : "") + (more || "") + ">" + t + "</text>";
  }
  P.cardWords = function (f) {
    var h = "", size = 68, tints = [], text = "";
    if (f.cost !== null && f.cost !== undefined) h += words(f.cost, 94, 98, 88, f.costChange === "down" ? C.green2 : f.costChange === "up" ? C.red1 : C.ink);
    while (wide(f.name, size) > (f.up ? 520 : 530)) size -= 2;
    var kind = say("type." + f.type);
    h += words(esc(f.name), size, 300, 156 + size * 0.35, f.up ? C.glow : C.paper3, true) + words(esc(kind), small(kind, 56, 270), 302, 647.5, C.ink);
    f.parts.forEach(function (p) {
      var t = p.n !== undefined ? String(p.n) + (P.marks && p.change ? { up: "\u002b", down: "\u2212" }[p.change] : "") : p.t, c = p.term === "guard" ? C.blue2 : p.term ? C.brass2 : p.change === "up" ? C.glow : p.change === "down" ? C.red3 : "";
      for (var i = 0; i < t.length; i++) tints.push(c);
      text += t;
    });
    var plain = !/common|special/.test(f.rarity || ""), mid = plain ? 768 : 758, room = plain ? 200 : 184, lead = function (n) { return n < 3 ? 1.17 : 1.12; }, ls, wrapped = P.wrapped;
    for (size = 60; size > 46; size -= 2) { ls = wrapped(text, size, 515); if (ls.length * size * lead(ls.length) <= room) break; }
    ls = wrapped(text, size, 515);
    for (var w = 515; w > 300 && wrapped(text, size, w - 10).length === ls.length;) w -= 10;
    ls = wrapped(text, size, w);
    var two = text.replace(". ", ".\n").split("\n");
    if (ls.length === 2 && two.length === 2 && two.every(function (t) { return wide(t, size) <= 515; })) ls = two;
    var step = size * lead(ls.length), y = mid - (ls.length - 1) * step / 2 + size * 0.34, at = 0;
    ls.forEach(function (l, i) {
      at = text.indexOf(l, at);
      var spans = "", j = 0;
      while (j < l.length) {
        var k = j; while (k < l.length && tints[at + k] === tints[at + j]) k++;
        spans += tints[at + j] ? '<tspan fill="' + tints[at + j] + '">' + esc(l.slice(j, k)) + "</tspan>" : esc(l.slice(j, k)); j = k;
      }
      h += words(spans, size, 300, y + i * step, C.paper3, true, ' xml:space="preserve"'); at += l.length;
    });
    return h;
  };
  P.cardInside = function (f, plain) {
    return P.img("card_edge_focus", "", "glow") + P.img("card_" + f.id) + (f.up ? P.img("card_upgrade_tab") : "") + '<svg viewBox="-16 -16 632 932">' + P.cardWords(f) + "</svg>" + (plain ? "" : P.img("card_state_dimmed", "", "dim") + P.img("card_back", "", "back"));
  };
  P.cardAt = function (f, x, y, w, o) {
    o = o || {}; var tag = o.act || o.key ? "button" : "div";
    return "<" + tag + ' class="card ' + (o.cls || "") + '"' + (o.key ? ' data-input="' + o.key + '"' : "") + (o.act ? " " + P.act(o.act) : "") + " " + (o.more || "") + ' aria-label="' + esc(f.name + ". " + f.text) + '" style="left:' + x.toFixed(1) + "px;top:" + y.toFixed(1) + "px;width:" + w + "px;height:" + w * 1.5 + 'px">' + P.cardInside(f, true) + (o.html || "") + "</" + tag + ">";
  };
  return P;
})();
