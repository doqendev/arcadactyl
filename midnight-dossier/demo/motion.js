(function (root) {
  "use strict";
  const M = {};
  const media = root.matchMedia ? root.matchMedia("(prefers-reduced-motion: reduce)") : null;
  M.calm = !!(media && media.matches);
  if (media && media.addEventListener) media.addEventListener("change", e => { M.calm = e.matches; });

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const part = (t, a, b) => clamp((t - a) / (b - a));              // 0..1 across a stretch of time
  const out3 = k => 1 - Math.pow(1 - k, 3);
  const out2 = k => 1 - (1 - k) * (1 - k);
  const in2 = k => k * k;
  const io = k => k * k * (3 - 2 * k);
  const quad = (a, c, b, k) => (1 - k) * (1 - k) * a + 2 * (1 - k) * k * c + k * k * b;
  const DEG = 180 / Math.PI;
  Object.assign(M, { clamp, lerp, ease: { out3, out2, in2, io } });

  M.HAND = { w: 240, h: 336, focusW: 336, tokenW: 80 };
  M.TOKEN = M.HAND.tokenW / M.HAND.w;                              // scale of a card flying to a pile
  M.FOCUS = M.HAND.focusW / M.HAND.w;                              // 1.4
  const full = p => Object.assign({ x: 0, y: 0, rot: 0, scale: 1, flip: 1, face: true, alpha: 1 }, p);
  const mix = (a, b, k) => ({
    x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), rot: lerp(a.rot, b.rot, k), scale: lerp(a.scale, b.scale, k),
    flip: lerp(a.flip, b.flip, k), face: k < 0.5 ? a.face : b.face, alpha: lerp(a.alpha, b.alpha, k)
  });
  const move = (dur, at, marks) => ({ dur, at: t => at(clamp(t, 0, dur), t), marks: marks || {} });
  const calmTravel = (a, b, marks) => {
    const m = {}; for (const k in marks || {}) m[k] = 80;
    return move(160, t => t < 80 ? Object.assign({}, a, { alpha: a.alpha * (1 - t / 80) })
                                 : Object.assign({}, b, { alpha: b.alpha * (t - 80) / 80 }), m);
  };

  M.apply = (el, p, w = M.HAND.w, h = M.HAND.h) => {
    el.style.transform = `translate(${(p.x - w / 2).toFixed(2)}px,${(p.y - h / 2).toFixed(2)}px) ` +
      `rotate(${p.rot.toFixed(3)}deg) scale(${(p.scale * p.flip).toFixed(4)},${p.scale.toFixed(4)})`;
    el.style.opacity = p.alpha.toFixed(3);
    if (p.z !== undefined) el.style.zIndex = p.z;
    el.classList.toggle("face-down", !p.face);
  };

  class Player {
    constructor() {
      this.now = 0;            // game time, follows speed
      this.sceneTime = 0;      // time for the lamp and the water: stops with pause, ignores speed
      this.speed = 1; this.paused = false;
      this.runs = []; this._order = 0; this._raf = 0; this.onFrame = null;
    }
    get busy() { return this.runs.length > 0; }
    play(mv, update, opt = {}) {
      if (opt.key !== undefined) this.stop(opt.key);
      const r = { mv, update: update || (() => {}), key: opt.key, t0: this.now + (opt.delay || 0), n: this._order++, events: [] };
      for (const name in mv.marks) if (opt.on && opt.on[name]) r.events.push([mv.marks[name], opt.on[name]]);
      r.events.sort((a, b) => a[0] - b[0]);
      r.events.push([mv.dur, () => { this._drop(r); r.update(mv.at(mv.dur)); if (opt.done) opt.done(); }]);
      this.runs.push(r);
      r.update(mv.at(this.now - r.t0));
      return {
        cancel: () => this._drop(r),
        finish: () => { while (this.runs.includes(r)) r.events.shift()[1](); }
      };
    }
    after(ms, fn, key) { return this.play({ dur: ms, at: () => 0, marks: {} }, null, { key, done: fn }); }
    stop(key) { this.runs = this.runs.filter(r => r.key !== key); }
    clear() { this.runs = []; }
    _drop(r) { const i = this.runs.indexOf(r); if (i >= 0) this.runs.splice(i, 1); }
    advance(ms) {
      if (this.paused) return;
      this.sceneTime += ms;
      const instant = this.speed === Infinity, end = instant ? Infinity : this.now + ms * this.speed;
      for (let guard = 0; guard < 5000; guard++) {
        let next = null, at = Infinity;
        for (const r of this.runs) {
          const t = r.t0 + r.events[0][0];
          if (t < at || (t === at && next && r.n < next.n)) { at = t; next = r; }
        }
        if (!next || at > end) break;
        this.now = Math.max(this.now, at);
        next.events.shift()[1]();
      }
      if (!instant) this.now = end;
      for (const r of this.runs.slice()) if (this.runs.includes(r)) r.update(r.mv.at(this.now - r.t0));
      if (this.onFrame) this.onFrame(this);
    }
    start() {
      if (this._raf) return;
      let last = 0;
      const frame = ts => { const dt = last ? Math.min(50, ts - last) : 0; last = ts; this.advance(dt); this._raf = root.requestAnimationFrame(frame); };
      this._raf = root.requestAnimationFrame(frame);
    }
    halt() { if (this._raf) root.cancelAnimationFrame(this._raf); this._raf = 0; }
  }
  M.Player = Player;

  M.FAN = { cx: 960, y: 972, step: 205, left: 246, right: 1614, turn: 3.4, maxTurn: 8.5, sag: 9, maxSag: 44, need: 268, focusY: 838 };
  M.fan = (n, focus = -1, opt = {}) => {
    const F = Object.assign({}, M.FAN, opt), res = [];
    const gap = opt.gapAt === undefined ? -1 : opt.gapAt, slots = gap >= 0 ? n + 1 : n;
    if (!n) return res;
    const lo = F.left + M.HAND.w / 2, hi = F.right - M.HAND.w / 2;
    const step = slots > 1 ? Math.min(F.step, 2 * Math.min(F.cx - lo, hi - F.cx) / (slots - 1)) : 0, mid = (slots - 1) / 2;
    const turn = mid ? Math.min(F.turn, F.maxTurn / mid) : 0, sag = mid ? Math.min(F.sag, F.maxSag / (mid * mid)) : 0;
    for (let i = 0; i < n; i++) {
      const k = (gap >= 0 && i >= gap ? i + 1 : i) - mid;
      res.push(Object.assign(full({ x: F.cx + k * step, y: F.y + k * k * sag, rot: k * turn }), { z: i }));
    }
    if (focus >= 0 && focus < n) {
      const f = res[focus], fx = f.x;
      Object.assign(f, { y: F.focusY, rot: 0, scale: M.FOCUS, z: 100 });
      for (const side of [-1, 1]) {
        const count = side < 0 ? focus : n - 1 - focus;
        if (!count) continue;
        const edge = side < 0 ? lo : hi, last = res[side < 0 ? 0 : n - 1].x;
        const near = fx + side * F.need;
        let far = side * Math.max(side * last, side * near + (count - 1) * Math.min(step, 60));
        far = side * Math.min(side * far, side * edge);
        const first = side * Math.min(side * near, Math.max(side * far - (count - 1) * 34, side * res[focus + side].x));
        for (let j = 0; j < count; j++) res[focus + side * (j + 1)].x = count === 1 ? near * side > edge * side ? edge : near : lerp(first, far, j / (count - 1));
      }
    }
    return res;
  };
  M.fanHit = (x, y, n, focus = -1, opt) => {
    const c = M.fan(n, focus, opt), H = M.HAND;
    if (focus >= 0 && c[focus] && Math.abs(x - c[focus].x) < H.focusW / 2 && y > c[focus].y - H.h * M.FOCUS / 2) return focus;
    let best = -1, d = H.w / 2 + 6;
    c.forEach((p, i) => { const e = Math.abs(x - p.x); if (i !== focus && y > p.y - H.h / 2 - 8 && e < d) { d = e; best = i; } });
    return best;
  };
  M.settle = (from, to, dur = 150) => {
    from = full(from); to = full(to);
    if (M.calm) return move(1, t => t ? to : from);
    const down = from.z > to.z, z = t => down && t < dur * 0.6 ? Math.min(from.z, 50) : to.z;
    return move(dur, t => { const p = mix(from, to, out3(t / dur)); p.z = z(t); return p; });
  };

  const flight = (from, to, dur, o = {}) => {
    from = full(from); to = full(to);
    const lift = o.lift === undefined ? 120 : o.lift, e = o.ease || io;
    const cx = lerp(from.x, to.x, 0.5), cy = Math.max(90, Math.min(from.y, to.y) - lift), turns = from.face !== to.face;
    return t => {
      const k = e(t / dur), p = mix(from, to, k);
      if (to.z !== undefined) p.z = to.z;
      p.x = quad(from.x, cx, to.x, k); p.y = quad(from.y, cy, to.y, k);
      if (turns) {                                                 // turns over in the middle half of the way
        const f = part(k, 0.2, 0.75);
        p.flip = Math.max(0.03, Math.abs(Math.cos(f * Math.PI))); p.face = f < 0.5 ? from.face : to.face;
      }
      return p;
    };
  };
  const pileCard = (pile, rot = 0, face = false) => full({ x: pile.x, y: pile.y, rot, scale: M.TOKEN, face });
  M.DEAL = 60;
  M.draw = (pile, to, dur = 300) => {
    const a = pileCard(pile, -10), b = full(to), marks = { leave: 0, arrive: dur };
    const m = M.calm ? calmTravel(Object.assign(a, { alpha: 0 }), b, marks) : move(dur, flight(a, b, dur, { ease: out2, lift: 90 }), marks);
    return { dur: m.dur, marks: m.marks, at: t => t < 0 ? Object.assign({}, a, { alpha: 0 }) : m.at(t) };
  };
  M.playTo = (from, target, dur = 220) => {
    from = full(from);
    const to = Object.assign({}, from, { x: target.x, y: target.y, rot: 0, scale: 0.6 });
    if (M.calm) return calmTravel(from, to, { impact: 1 });
    const d = Math.hypot(to.x - from.x, to.y - from.y) || 1, ux = (to.x - from.x) / d, uy = (to.y - from.y) / d;
    const lean = clamp(ux * 10, -10, 10), back = Math.min(18, d * 0.08), t1 = 60;
    return move(dur, t => {
      const b = out2(part(t, 0, t1)), k = in2(part(t, t1, dur)), p = mix(from, to, k);
      p.x -= ux * back * b * (1 - k); p.y -= uy * back * b * (1 - k);
      p.rot = lerp(from.rot, lean, b);
      return p;
    }, { impact: dur });
  };
  M.playCentre = (from, dur = 340, at = { x: 960, y: 470 }) => {
    from = full(from); const to = full({ x: at.x, y: at.y, scale: 1.2 });
    if (M.calm) return calmTravel(from, to, { act: 1 });
    return move(dur, t => mix(from, to, out3(part(t, 0, 180))), { act: 180 });
  };
  M.discard = (from, pile, dur = 260) => {
    from = full(from); const to = pileCard(pile, 10, true);
    if (M.calm) return calmTravel(from, Object.assign(to, { alpha: 0 }), { arrive: 1 });
    const f = flight(from, to, dur, { lift: 70 });
    return move(dur, t => { const p = f(t); p.alpha = from.alpha * (1 - part(t, dur - 30, dur)); return p; }, { arrive: dur - 30 });
  };
  M.spend = (from, pile, dur = 340) => {
    from = full(from); const to = pileCard(pile, 0, true), t1 = 120;
    if (M.calm) { const c = calmTravel(from, Object.assign(to, { alpha: 0 }), { torn: 1, arrive: 1 });
      return Object.assign({}, c, { at: t => Object.assign(c.at(t), { tear: 0, tearRot: 0 }) }); }
    const f = flight(from, to, dur - t1, { lift: 40 });
    return move(dur, t => {
      const p = t < t1 ? Object.assign({}, from) : f(t - t1), a = out3(part(t, 0, t1));
      p.tear = 26 * a; p.tearRot = 5 * a; p.alpha = from.alpha * (1 - part(t, dur - 30, dur));
      return p;
    }, { torn: 40, arrive: dur - 30 });
  };
  M.SHUFFLE = 34;
  M.shuffle = (fromPile, toPile, i = 0, dur = 300) => {
    const a = pileCard(fromPile, 8), b = pileCard(toPile, -8), hide = p => Object.assign(p, { alpha: 0 });
    if (M.calm) return calmTravel(hide(a), hide(b), { leave: 1, arrive: 1 });
    const f = flight(a, b, dur, { lift: 90 + (i % 3) * 46 });
    return { dur, marks: { leave: 0, arrive: dur }, at: t => t < 0 || t >= dur ? hide(Object.assign({}, t < 0 ? a : b)) : f(t) };
  };
  M.bump = (kind = 1, dur = 160) => move(dur, t => {
    const k = t / dur, w = Math.sin(k * Math.PI) * (1 - k * 0.4);
    if (M.calm) return { x: 0, scale: 1 };
    return kind === 0 ? { x: Math.sin(k * Math.PI * 4) * 7 * (1 - k), scale: 1 } : { x: 0, scale: 1 + w * (kind > 0 ? 0.12 : -0.08) };
  });

  class Drag {
    constructor(from, px, py) {
      this.pose = full(from); this.dx = this.pose.x - px; this.dy = this.pose.y - py; this.px = px; this.lean = this.pose.rot; this.vx = 0;
    }
    update(dt, px, py) {
      if (!(dt > 0)) return this.pose;
      const p = this.pose, near = (tau) => 1 - Math.exp(-dt / tau), v = (px - this.px) / dt;    // px per ms
      this.px = px; this.vx += (v - this.vx) * near(40);
      this.dx -= this.dx * near(60); this.dy -= this.dy * near(60);   // the grip slides to the card's centre
      this.lean += ((M.calm ? 0 : clamp(this.vx * 7, -12, 12)) - this.lean) * near(45);
      p.x = px + this.dx; p.y = py + this.dy; p.rot = this.lean;
      p.z = 200;
      p.scale = M.calm ? 1.45 : p.scale + (1.45 - p.scale) * near(35);
      return p;
    }
  }
  M.Drag = Drag;

  M.aim = (from, to, o = {}) => {
    const gap = o.gap || 46, head = o.head || 44, grow = o.grow === undefined ? 1 : clamp(o.grow);
    const dx = to.x - from.x;
    const c = { x: from.x + dx * 0.12, y: Math.min(from.y, to.y) + lerp(70, -40, io(clamp(Math.abs(dx) / 320))) - Math.abs(dx) * 0.16 };   // straight up when the target is right above
    const N = 80, pts = [], len = [0];
    for (let i = 0; i <= N; i++) {
      pts.push([quad(from.x, c.x, to.x, i / N), quad(from.y, c.y, to.y, i / N)]);
      if (i) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    const spot = d => {
      let i = 1; while (i < N && len[i] < d) i++;
      const k = clamp((d - len[i - 1]) / ((len[i] - len[i - 1]) || 1)), a = pts[i - 1], b = pts[i];
      return { x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k), rot: Math.atan2(b[0] - a[0], a[1] - b[1]) * DEG };
    };
    const tip = len[N] * grow, tail = Math.max(0, tip - head), n = Math.floor(tail / gap), body = [];
    for (let i = n; i >= 1; i--) { const d = tail - (i - 0.5) * gap, s = spot(d); s.scale = 0.6 + 0.4 * clamp(d / (len[N] || 1)); body.push(s); }
    return { body, head: Object.assign(spot(tip), { scale: 1 }), length: len[N] };
  };
  M.aimGrow = (dur = 120) => move(M.calm ? 1 : dur, t => M.calm ? 1 : out2(t / dur));

  M.hit = (dir = 1, power = 1, dur = 280) => move(dur, t => {
    const flash = t < 50 ? 1 : 1 - part(t, 50, 120);
    if (M.calm) return { dx: 0, rot: 0, flash };
    const k = t < 45 ? out2(t / 45) : 1 - io(part(t, 45, dur));
    return { dx: dir * 26 * power * k, rot: dir * 2.4 * power * k, flash };
  });
  M.blocked = (dir = 1, dur = 200) => move(dur, t => {
    if (M.calm) return { dx: 0, badge: 1, badgeX: 0, badgeFlash: 1 - part(t, 60, 140) };
    const k = t < 40 ? out2(t / 40) : 1 - io(part(t, 40, dur));
    return { dx: dir * 6 * k, badge: 1 + 0.18 * k, badgeX: dir * 9 * k, badgeFlash: 1 - part(t, 40, 120) };
  });
  M.heal = (dur = 340) => move(dur, t => ({ sweep: M.calm ? 1 : io(t / dur), glow: t < 80 ? t / 80 : 1 - part(t, 200, dur) }));
  M.lunge = (dir = 1, reach = 90, dur = 320) => {
    if (M.calm) return move(120, () => ({ dx: 0, rot: 0 }), { impact: 60 });
    return move(dur, t => {
      const a = t < 80 ? -0.16 * out2(t / 80) : t < 150 ? lerp(-0.16, 1, in2(part(t, 80, 150))) : 1 - io(part(t, 150, dur));
      return { dx: dir * reach * a, rot: dir * 5 * a };
    }, { impact: 150 });
  };
  M.float = (kind = "damage", dir = 1, i = 0) => {
    const dur = kind === "damage" ? 720 : 620, side = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 58, up = i * 26;
    return move(dur, t => {
      const k = t / dur, alpha = Math.min(part(t, 0, 40), 1 - part(t, dur - 160, dur));
      if (M.calm) return { x: side, y: -up, scale: 1, alpha };
      let x = side, y = -up, scale = 1;
      if (kind === "damage") { x += dir * 74 * out2(k); y += -230 * k + 210 * k * k; scale = 1.45 - 0.45 * out3(part(t, 0, 130)); }
      else if (kind === "heal") { y += -84 * out2(k); scale = 0.8 + 0.2 * out3(part(t, 0, 120)); }
      else if (kind === "blocked") { x += dir * 22 * out3(k); y += 34 * in2(k); scale = 1.2 - 0.2 * out3(part(t, 0, 110)); }
      else y += -44 * out3(k);
      return { x, y, scale, alpha };
    });
  };

  M.health = (from, to, fromTrail = from) => {
    if (M.calm) return move(1, () => ({ fill: to, trail: to }));
    if (to >= from) return move(320, t => ({ fill: lerp(from, to, io(part(t, 40, 320))), trail: Math.max(to, fromTrail * (1 - part(t, 0, 80))) }), { full: 320 });
    const start = Math.max(from, fromTrail);
    return move(620, t => ({ fill: lerp(from, to, out3(part(t, 0, 90))), trail: lerp(start, to, io(part(t, 300, 620))) }), { drop: 90 });
  };
  M.count = (from, to, dur = clamp(160 + Math.abs(to - from) * 12, 180, 600)) => {
    if (M.calm) return move(1, () => ({ value: to, scale: 1 }));
    return move(dur, t => ({ value: Math.round(lerp(from, to, out2(t / dur))), scale: 1 + 0.12 * Math.sin(Math.PI * part(t, 0, 160)) }));
  };
  M.guardGain = (had = false, dur = 220) => move(dur, t => {
    if (M.calm) return { scale: 1, alpha: had ? 1 : part(t, 0, 120) };
    const swell = 0.16 * Math.sin(Math.PI * part(t, had ? 0 : 70, dur));
    return { scale: (had ? 1 : lerp(0.55, 1, out3(part(t, 0, 130)))) + swell, alpha: had ? 1 : part(t, 0, 50) };
  });
  M.guardBreak = (dur = 320) => move(dur, t => {
    const alpha = 1 - part(t, M.calm ? 0 : 180, M.calm ? 140 : dur), k = part(t, 40, dur);
    if (M.calm) return { left: { x: 0, y: 0, rot: 0 }, right: { x: 0, y: 0, rot: 0 }, alpha };
    const x = 4 * part(t, 0, 40) + 26 * out2(k), y = -14 * k + 78 * k * k, r = 34 * k;
    return { left: { x: -x, y, rot: -r }, right: { x, y, rot: r }, alpha };
  }, { crack: 0 });
  M.focusPaid = () => M.bump(-1);

  M.intentChange = (dur = 240) => move(dur, t => {
    const cut = 90, isNew = t >= cut, d = M.calm ? 0 : 1;
    return isNew ? { isNew, y: d * 22 * (1 - out3(part(t, cut, dur))), alpha: part(t, cut, cut + 90) }
                 : { isNew, y: d * -18 * in2(t / cut), alpha: 1 - t / cut };
  }, { swap: 90 });
  M.banner = (side = -1, hold = 460) => {
    const a = 240, b = a + hold, dur = b + 160;
    return move(dur, t => {
      const inn = out2(part(t, 0, a)), off = in2(part(t, b, dur));
      if (M.calm) return { open: 1, x: 0, alpha: Math.min(part(t, 0, a), 1 - part(t, b, dur)) };
      return { open: out3(part(t, 0, 130)) * (1 - off), x: side * 260 * (1 - inn) - side * 120 * off, alpha: Math.min(part(t, 20, 90), 1 - part(t, b, b + 110)) };
    }, { ready: a + 80 });
  };

  M.rewardPlaces = (n = 3, y = 560, step = 400) => Array.from({ length: n }, (_, i) => full({ x: 960 + (i - (n - 1) / 2) * step, y, scale: M.FOCUS }));
  M.rewardDeal = (packet, to, dur = 340) => {
    const a = full({ x: packet.x, y: packet.y, scale: 0.6, face: false }), b = full(to);
    const m = M.calm ? calmTravel(Object.assign(a, { alpha: 0 }), b, { arrive: 1 }) : move(dur, flight(a, b, dur, { lift: 30, ease: out2 }), { arrive: dur });
    return { dur: m.dur, marks: m.marks, at: t => t < 0 ? Object.assign({}, a, { alpha: 0 }) : m.at(t) };
  };
  M.rewardTake = (from, deck, dur = 350) => {
    from = full(from); const to = pileCard(deck, 8, true), t1 = 80;
    if (M.calm) return calmTravel(from, Object.assign(to, { alpha: 0 }), { arrive: 1 });
    const up = Object.assign({}, from, { scale: from.scale * 1.06 }), f = flight(up, to, dur - t1, { lift: 60 });
    return move(dur, t => { const p = t < t1 ? mix(from, up, out2(t / t1)) : f(t - t1); p.alpha = 1 - part(t, dur - 30, dur); p.z = 50; return p; }, { arrive: dur - 30 });
  };
  M.rewardLeave = (from, dur = 180) => { from = full(from);
    return move(dur, t => Object.assign({}, from, { y: from.y + (M.calm ? 0 : 46 * in2(t / dur)), alpha: from.alpha * (1 - t / dur) })); };

  M.mapPath = pts => {
    const P = [], len = [0], n = 24;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let j = i ? 1 : 0; j <= n; j++) {
        const t = j / n, f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
        P.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
      }
    }
    for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y));
    const length = len[len.length - 1];
    return {
      length, d: "M" + P.map(p => p.x.toFixed(1) + " " + p.y.toFixed(1)).join("L"),
      spot(s) {
        s = clamp(s, 0, length); let i = 1; while (i < P.length - 1 && len[i] < s) i++;
        const k = (s - len[i - 1]) / ((len[i] - len[i - 1]) || 1);
        return { x: lerp(P[i - 1].x, P[i].x, k), y: lerp(P[i - 1].y, P[i].y, k), dir: Math.sign(P[i].x - P[i - 1].x) || 1 };
      }
    };
  };
  M.mapWalk = (path, dur = clamp(path.length * 1.7, 380, 900)) => {
    const L = path.length, steps = Math.max(2, Math.round(L / 44));
    if (M.calm) return move(160, t => Object.assign(path.spot(t < 80 ? 0 : L), { hop: 0, rot: 0, ink: t < 80 ? 0 : L, alpha: Math.abs(t - 80) / 80 }), { arrive: 160 });
    return move(dur, t => {
      const s = L * io(t / dur), w = s / L * steps * Math.PI, p = path.spot(s);
      return { x: p.x, y: p.y, hop: Math.abs(Math.sin(w)) * 11, rot: Math.sin(w) * 4, ink: Math.max(0, s - 12 * (1 - part(t, dur - 80, dur))), alpha: 1 };
    }, { arrive: dur });
  };
  M.stamp = (dur = 140) => move(dur, t => M.calm ? { scale: 1, alpha: t / dur } : { scale: lerp(1.5, 1, in2(part(t, 0, 90))) - 0.05 * Math.sin(Math.PI * part(t, 90, dur)), alpha: part(t, 0, 50) });

  class Lamp {
    constructor(period = 1900, calmAfter = 1500) { this.w = 2 * Math.PI / period; this.tau = calmAfter; this.a = 0; this.v = 0; this.t = 0; }
    _state(time) {
      const t = Math.max(0, time - this.t), e = Math.exp(-t / this.tau), c = Math.cos(this.w * t), s = Math.sin(this.w * t);
      const B = (this.v + this.a / this.tau) / this.w;
      const a = e * (this.a * c + B * s);
      return { a, v: -a / this.tau + e * this.w * (B * c - this.a * s) };
    }
    kick(time, strength = 1) { const q = this._state(time); this.a = q.a; this.v = q.v + strength * 5 * this.w; this.t = time; }
    at(time) { if (M.calm) return 0; const a = this._state(time).a; return Math.abs(a) < 0.02 ? 0 : a; }
  }
  M.Lamp = Lamp;
  M.water = (time, row = 0, wrap = 640) => {
    if (M.calm) return { x: row * 97 % wrap, y: 0 };
    return { x: (row * 97 + time * (0.006 + row * 0.004)) % wrap, y: Math.sin(time / (1700 + row * 260) + row * 1.3) * (0.8 + row * 0.5) };
  };
  M.ripple = (dur = 700) => move(dur, t => M.calm ? { r: 0.5, alpha: 0 } : { r: out2(t / dur), alpha: 1 - t / dur });

  root.Motion = M;
  if (typeof module !== "undefined" && module.exports) module.exports = M;
})(typeof window !== "undefined" ? window : globalThis);
