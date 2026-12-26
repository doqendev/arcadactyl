(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make(); else root.DeckInput = make();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var PAD = { 0: "A", 1: "B", 2: "X", 3: "Y", 4: "LB", 5: "RB", 6: "LT", 7: "RT", 8: "View", 9: "Menu", 12: "up", 13: "down", 14: "left", 15: "right" };
  var KEYS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", Enter: "A", " ": "A", Escape: "B", Backspace: "B" };
  var DRAG_FROM = 12, REPEAT_FIRST = 380, REPEAT_NEXT = 130, STICK = 0.55, HOLD = 650;

  function attach(o) {
    var root = o.root, focus = null, device = "", aim = null, press = null, memory = {}, layer = "", spot = null, held = {}, frame = 0, lastKey = -1e9, blocked = false, holding = null, grabbed = null;

    function shown(el) { return el.getClientRects().length > 0; }
    function layerNow() { var all = Array.prototype.filter.call(root.querySelectorAll("[data-layer]"), shown); return all[all.length - 1] || root; }
    function nameOf(l) { return l === root ? "" : l.dataset.layer; }
    function items() {
      var l = layerNow();
      if (!l.isConnected) return [];
      if (aim) return Array.prototype.filter.call(l.querySelectorAll("[data-target]"), shown);
      return Array.prototype.filter.call(l.querySelectorAll("[data-input]"), shown);
    }
    function idOf(el) { return aim ? el.dataset.target : el.dataset.input; }
    function find(id, list) { return (list || items()).filter(function (el) { return idOf(el) === id; })[0]; }
    function zone(el) { var z = el.closest("[data-zone]"); return z ? z.dataset.zone : ""; }
    function byKey(attr, value) {
      return Array.prototype.filter.call(layerNow().querySelectorAll("[" + attr + "]"), function (el) { return shown(el) && el.getAttribute(attr) === value; })[0];
    }

    function mark(attr, el) {
      Array.prototype.forEach.call(root.querySelectorAll("[" + attr + "]"), function (x) { if (x !== el) x.removeAttribute(attr); });
      if (el) el.setAttribute(attr, "");
    }
    function setFocus(el, scroll) {
      if (!el) return;
      if (aim) { aim.target = el.dataset.target; mark("data-aimed", el); tellAim(center(el)); if (scroll) el.scrollIntoView({ block: "nearest", inline: "nearest" }); return; }
      var changed = focus !== el.dataset.input;
      focus = el.dataset.input;
      memory[layer] = focus;
      var inZone = items().filter(function (x) { return zone(x) === zone(el); });
      spot = { zone: zone(el), index: inZone.indexOf(el) };
      mark("data-focused", el);
      if (el.focus && document.activeElement !== el) el.focus({ preventScroll: true });
      if (scroll) el.scrollIntoView({ block: "nearest", inline: "nearest" });
      if (changed && o.onFocus) o.onFocus(focus, el);
    }
    function refresh() {
      var now = nameOf(layerNow()), moved = now !== layer;
      layer = now;
      if (press && press.drag && !root.querySelector('[data-input="' + press.key + '"]')) endPress(true);
      if (aim && !root.querySelector('[data-input="' + aim.key + '"]')) stopAim();
      Array.prototype.forEach.call(root.querySelectorAll("[data-drag]"), function (el) { el.style.touchAction = "none"; });
      var list = items();
      if (aim) return setFocus(find(aim.target, list) || list[0], false);
      if (moved) { focus = memory[layer] || null; if (layer === "") Object.keys(memory).forEach(function (k) { if (k) delete memory[k]; }); }
      var el = find(focus, list);
      if (!el && !moved && spot) {
        var near = list.filter(function (x) { return spot.zone && zone(x) === spot.zone; });
        el = near[Math.min(spot.index, near.length - 1)];
      }
      if (!el) el = list.filter(function (x) { return x.hasAttribute("data-first"); })[0] || list[0];
      if (el) setFocus(el, device === "keys" || device === "pad"); else focus = null;
    }
    function center(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    function setDevice(d) { if (d === device) return; device = d; root.dataset.device = d; if (o.onDevice) o.onDevice(d); }

    function neighbour(el, dir, list) {
      list = (list || items()).filter(function (x) { return !x.hasAttribute("data-skip"); });
      var a = el.getBoundingClientRect(), side = dir === "left" || dir === "right", back = dir === "left" || dir === "up", z = zone(el), best = null, low = Infinity;
      if (side && z) {
        var row = list.filter(function (x) { return zone(x) === z; }), beside = row[row.indexOf(el) + (back ? -1 : 1)];
        if (beside) { var br = beside.getBoundingClientRect(); if (Math.abs(br.left - a.left) > 2 && (br.left < a.left) === back) return beside; }
      }
      list.forEach(function (x) {
        if (x === el) return;
        var b = x.getBoundingClientRect(), ax = (a.left + a.right) / 2, ay = (a.top + a.bottom) / 2, bx = (b.left + b.right) / 2, by = (b.top + b.bottom) / 2;
        var along = (side ? bx - ax : by - ay) * (back ? -1 : 1);
        if (along < 3) return;
        var gap = side ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right);
        var off = Math.abs(side ? by - ay : bx - ax), score = along + gap * 3 + off * 0.3;
        if (score < low) { low = score; best = x; }
      });
      return best;
    }
    function go(dir) {
      var list = items(), el = find(aim ? aim.target : focus, list);
      if (!el) return setFocus(list[0], true);
      if (!aim && el.hasAttribute("data-turn") && (dir === "left" || dir === "right")) { var act = read(el); act.a = Object.assign({}, act.a, { by: dir === "left" ? -1 : 1, step: true }); return send(act, focus); }
      setFocus(neighbour(el, dir, list) || (aim ? cycle(el, list, dir === "left" || dir === "up" ? -1 : 1) : null), true);
    }
    function cycle(el, list, by) { return list[(list.indexOf(el) + by + list.length) % list.length]; }

    function hold(el) {                                 // false: this one needs no holding
      if (!el || aim || !el.hasAttribute("data-hold")) return false;
      if (holding) return true;
      var from = performance.now(), key = el.dataset.input;
      holding = requestAnimationFrame(function tick(now) {
        var x = root.querySelector('[data-input="' + key + '"]'), k = Math.min(1, (now - from) / HOLD);
        if (!x) { holding = null; return; }
        x.style.setProperty("--hold", k.toFixed(3));
        if (k < 1) { holding = requestAnimationFrame(tick); return; }
        holding = null; x.style.removeProperty("--hold"); use(x);
      });
      return true;
    }
    function letGo() { if (!holding) return; cancelAnimationFrame(holding); holding = null; Array.prototype.forEach.call(root.querySelectorAll("[data-hold]"), function (x) { x.style.removeProperty("--hold"); }); }
    function read(el) { return el.dataset.action ? JSON.parse(el.dataset.action) : null; }
    function send(action, key, shortcut) { if (o.onAction) o.onAction(action, { key: key, device: device, shortcut: !!shortcut }); }
    function use(el, shortcut) {
      if (!el) return;
      if (aim) {
        var a = aim, target = el.dataset.target;
        if (!target) return;
        stopAim();
        return send(Object.assign({}, a.action, { target: target }), a.key);
      }
      var action = read(el);
      if (!action) return;
      if (el.dataset.needs === "target" && el.getAttribute("aria-disabled") !== "true") return startAim(el, action, false);
      send(action, el.dataset.input, shortcut);
    }
    function startAim(el, action, dragging) {
      setFocus(el, false);
      aim = { key: el.dataset.input, action: action, target: null, dragging: dragging };
      root.dataset.aiming = "";
      if (!dragging && device !== "mouse") { var list = items(); if (list.length) return setFocus(list[0], true); }
      tellAim(center(el));
    }
    function stopAim() {
      if (!aim) return;
      aim = null; delete root.dataset.aiming; mark("data-aimed", null);
      if (o.onAim) o.onAim(null);
    }
    function tellAim(p) {
      if (o.onAim) o.onAim({ key: aim.key, action: aim.action, target: aim.target, x: p.x, y: p.y, dragging: aim.dragging, device: device });
    }
    function cancel() {
      if (press && press.drag) return endPress(true);
      if (aim) { var key = aim.key; stopAim(); var el = find(key); return setFocus(el, true); }
      var way = Array.prototype.filter.call(layerNow().querySelectorAll("[data-cancel]"), shown)[0];
      use(way, true);
    }

    function onKey(e) {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (grabbed) { e.preventDefault(); return caught("keys", e.key === " " ? "space" : e.key.toLowerCase()); }
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { if (!/^(ArrowUp|ArrowDown|Enter|Escape|Tab)$/.test(e.key)) return; e.target.blur(); if (e.key === "Escape" || e.key === "Enter") return; }
      var name = KEYS[e.key], list;
      if (name || e.key === "Tab") { e.preventDefault(); lastKey = e.timeStamp; }
      if (name === "A" || name === "B") { if (e.repeat) return; setDevice("keys"); return name === "A" ? confirm() : cancel(); }
      if (name) { setDevice("keys"); return go(name); }
      if (e.key === "Tab") { setDevice("keys"); list = items(); return setFocus(cycle(find(aim ? aim.target : focus, list) || list[0], list, e.shiftKey ? -1 : 1), true); }
      if (e.repeat || aim) return;
      var el = byKey("data-key", e.key.toLowerCase());
      if (el) { e.preventDefault(); setDevice("keys"); use(el, true); }
    }
    function caught(dev, key) { var fn = grabbed; grabbed = null; fn(dev, key); }
    function onKeyUp(e) { letGo(); if (e.key === " " || e.key === "Enter") { if (!/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) e.preventDefault(); } }
    function confirm() { var el = find(aim ? aim.target : focus); if (el && !hold(el)) use(el); }

    function under(x, y, what) { var el = document.elementFromPoint(x, y); el = el && el.closest(what); return el && root.contains(el) && layerNow().contains(el) ? el : null; }
    function kind(e) { return e.pointerType === "mouse" ? "mouse" : "touch"; }
    function onDown(e) {
      if (press || (e.pointerType === "mouse" && e.button !== 0)) return;
      setDevice(kind(e));
      var el = under(e.clientX, e.clientY, "[data-input],[data-target]");
      if (!el) return;
      press = { id: e.pointerId, key: el.dataset.input, el: el, x: e.clientX, y: e.clientY, drag: false, was: focus };
      if (!aim && el.dataset.input) setFocus(el, false);
      hold(el);
    }
    function onMove(e) {
      if (!press) {
        if (e.pointerType !== "mouse") return;
        if (!e.movementX && !e.movementY && device !== "mouse") return;         // a redraw under a still mouse is not a move
        setDevice("mouse");
        if (aim) { var t = under(e.clientX, e.clientY, "[data-target]"); aim.target = t ? t.dataset.target : null; mark("data-aimed", t); return tellAim({ x: e.clientX, y: e.clientY }); }
        var el = under(e.clientX, e.clientY, "[data-input]");
        return el && el.dataset.input !== focus ? setFocus(el, false) : undefined;
      }
      if (e.pointerId !== press.id) return;
      if (!press.drag && press.key && !aim && Math.hypot(e.clientX - press.x, e.clientY - press.y) > DRAG_FROM) {
        var from = root.querySelector('[data-input="' + press.key + '"]');
        if (!from || !from.hasAttribute("data-drag") || from.getAttribute("aria-disabled") === "true") { if (!from || kind(e) === "touch") press = null; return; }
        press.drag = true;
        startAim(from, read(from), true);
        press.needs = from.dataset.needs === "target";
      }
      if (press.drag && aim) {
        var over = under(e.clientX, e.clientY, press.needs ? "[data-target]" : "[data-drop]");
        aim.target = over && press.needs ? over.dataset.target : null; aim.over = !!over;
        mark("data-aimed", over); tellAim({ x: e.clientX, y: e.clientY });
      }
    }
    function onUp(e) {
      letGo();
      if (!press || e.pointerId !== press.id) return;
      var p = press;
      if (p.drag) return endPress(false, e);
      press = null;
      var el = under(e.clientX, e.clientY, "[data-input],[data-target]");
      if (aim) {
        var t = el && el.closest("[data-target]");
        if (t) return use(t);
        var same = el && el.dataset.input === aim.key;
        stopAim();
        if (!el || same) return;
      }
      if (!el || el.dataset.input !== p.key || el.hasAttribute("data-hold")) return;
      if (kind(e) === "touch" && el.hasAttribute("data-drag") && el.dataset.needs !== "target" && p.was !== p.key) return;
      use(el);
    }
    function endPress(drop, e) {
      var a = aim, p = press, over = !drop && e && under(e.clientX, e.clientY, p.needs ? "[data-target]" : "[data-drop]");
      press = null; stopAim();
      if (a && over) send(p.needs ? Object.assign({}, a.action, { target: over.dataset.target }) : a.action, p.key);
    }
    function onLost(e) { letGo(); if (press && (!e.pointerId || e.pointerId === press.id)) { if (press.drag) endPress(true); press = null; } }
    function onMenu(e) { e.preventDefault(); if (device === "mouse" && (aim || layer)) cancel(); }
    function onClick(e) { if (e.detail === 0 && e.timeStamp - lastKey > 500) { var el = e.target.closest("[data-input]"); if (el && root.contains(el)) use(el); } }
    function onBlur() { onLost({}); held = {}; }

    function pads() {
      if (blocked || !navigator.getGamepads) return [];
      try { return Array.prototype.filter.call(navigator.getGamepads() || [], Boolean); } catch (err) { blocked = true; return []; }   // a frame may forbid it
    }
    function poll(now) {
      frame = requestAnimationFrame(poll);
      var down = {};
      if (document.hidden) return;
      pads().forEach(function (p) {
        p.buttons.forEach(function (b, i) { if (PAD[i] && (b.pressed || b.value > 0.5)) down[PAD[i]] = true; });
        var x = p.axes[0] || 0, y = p.axes[1] || 0;
        if (Math.max(Math.abs(x), Math.abs(y)) > STICK) down[Math.abs(x) > Math.abs(y) ? (x < 0 ? "left" : "right") : (y < 0 ? "up" : "down")] = true;
      });
      Object.keys(held).forEach(function (k) { if (!down[k]) { delete held[k]; if (k === "A") letGo(); } });
      Object.keys(down).forEach(function (k) {
        var arrow = k === "up" || k === "down" || k === "left" || k === "right";
        if (held[k] === undefined) { held[k] = now + REPEAT_FIRST; padPress(k, arrow); }
        else if (arrow && now >= held[k]) { held[k] = now + REPEAT_NEXT; padPress(k, true); }
      });
    }
    function padPress(k, arrow) {
      if (grabbed) return caught("pad", k);
      setDevice("pad");
      if (arrow) return go(k);
      if (k === "A") return confirm();
      if (k === "B") return cancel();
      if (aim) return;
      var el = byKey("data-pad", k);
      if (el) use(el, true);                            // focus stays put, so a popup gives it back
    }

    var on = [[document, "keydown", onKey], [document, "keyup", onKeyUp], [root, "pointerdown", onDown], [document, "pointermove", onMove],
      [document, "pointerup", onUp], [document, "pointercancel", onLost], [root, "contextmenu", onMenu], [root, "click", onClick], [window, "blur", onBlur]];
    on.forEach(function (x) { x[0].addEventListener(x[1], x[2]); });
    frame = requestAnimationFrame(poll);
    refresh();
    return {
      refresh: refresh, cancel: cancel,
      grab: function (fn) { grabbed = fn; },            // the next key or pad button goes to fn(device, name) and nowhere else
      focus: function (key) { setFocus(find(key), true); },
      state: function () { return { focus: focus, device: device, layer: layer, aiming: aim ? { key: aim.key, target: aim.target } : null }; },
      neighbour: function (id, dir) { var el = find(id), n = el && neighbour(el, dir); return n ? idOf(n) : null; },
      detach: function () { on.forEach(function (x) { x[0].removeEventListener(x[1], x[2]); }); cancelAnimationFrame(frame); }
    };
  }
  return { attach: attach };
});
