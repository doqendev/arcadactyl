// The playable screens of a kit's page: every screen is one picture, a short clip opens it, and there is a button wherever the game has one.
// The page works without this file: the first screen is in the HTML, and this adds the playing.
(() => {
  const DATA = JSON.parse(document.getElementById("screens").textContent);   // key: { title, set, w, h, popup, under, inMs, outMs, hot: [[left, top, right, bottom, target, corners]] }
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const thin = !!navigator.connection && (navigator.connection.saveData || /2g|3g/.test(navigator.connection.effectiveType || ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const still = (k) => `screens/${k}.webp`, clip = (k, part) => `clips/${k}_${part}.webp`;
  const ARROW = { prev: "M14.5 5 7.5 12l7 7", next: "m9.5 5 7 7-7 7", close: "M6 6l12 12M18 6 6 18", list: "M5 7h14M5 12h14M5 17h14" };
  const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ARROW[n]}"/></svg>`;

  // each clip is fetched once; every play gets a fresh address, so it starts from its first frame
  const blobs = {};
  const fetchClip = (u) => (blobs[u] = blobs[u] || fetch(u).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(u)))).catch((e) => { delete blobs[u]; throw e; }));
  // a picture ready to show; every wait is capped, because a hidden tab holds decoding back
  const load = (img, src) => {
    if (img.getAttribute("src") !== src) img.src = src;
    const there = img.complete && img.naturalWidth ? Promise.resolve() : new Promise((r) => { img.onload = img.onerror = r; });
    return Promise.race([there.then(() => (img.decode ? img.decode().catch(() => {}) : null)), sleep(4000)]);
  };
  const over = (a) => Promise.race([a.finished.catch(() => {}), sleep((+a.effect.getTiming().duration || 0) + 150)]);

  document.querySelectorAll(".play").forEach((root) => {
    const set = root.dataset.set, keys = Object.keys(DATA).filter((k) => DATA[k].set === set);
    const screen = root.querySelector(".screen"), home = screen.parentNode, hot = root.querySelector(".hot"), label = root.querySelector(".bar p");
    const picks = [...root.querySelectorAll(".pick button")];
    let front = screen.querySelector(".base"), back = screen.querySelector(".under");
    let cur = root.dataset.start, next = null, running = false, playing = [], box = null, opener = null;

    // ------------------------------------------------------------- pictures
    async function put(src, fade) {                       // the still: at once under a clip that already shows it, or as a crossfade
      const img = back, old = front;
      await load(img, src);
      img.style.zIndex = 2; old.style.zIndex = 1; img.style.opacity = 1;
      if (fade && !calm) await over(img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" }));
      old.style.opacity = 0;
      front = img; back = old;
      front.alt = DATA[cur].title; back.alt = "";
    }
    async function play(u, fade) {
      let src;
      try { src = URL.createObjectURL(await fetchClip(u)); } catch (e) { return false; }
      const img = new Image();
      img.className = "clip"; img.alt = ""; img.draggable = false; img.src = src;
      await Promise.race([img.decode ? img.decode().catch(() => {}) : null, sleep(1500)]);
      screen.insertBefore(img, hot);
      playing.push(img);
      if (fade) img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: "ease-out" });
      return true;
    }
    const clear = () => { playing.forEach((img) => { img.remove(); URL.revokeObjectURL(img.src); }); playing = []; };

    // ------------------------------------------------------------- moves
    async function move(key) {
      const s = DATA[key], was = DATA[cur];
      cur = key;
      mark();
      hot.textContent = "";
      try { history.replaceState(history.state, "", "#" + key.replaceAll("_", "-")); } catch (e) { /* a preview may not allow it */ }
      let covered = false;
      if (was.popup && !calm && (await play(clip(Object.keys(DATA).find((k) => DATA[k] === was), "out"), false))) { await sleep(was.outMs + 60); covered = true; }      // a popup shrinks away; the clip holds the screen behind it
      if (covered && was.under === key) {                 // back to the screen under the popup: the dimmed picture fades and uncovers it
        await put(still(key));
        await Promise.all(playing.map((img) => { img.style.opacity = 0; return over(img.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: "ease-out" })); }));
      } else if (!calm && (await play(clip(key, "in"), true))) {
        await sleep(s.inMs + 120);
        await put(still(key));
      } else await put(still(key), true);
      clear();
      spots();
      ahead();
    }
    async function go(key) {                              // one move at a time; taps during a move wait, and only the last one counts
      next = key;
      if (running) return;
      running = true;
      while (next !== null) { const k = next; next = null; if (k !== cur) await move(k); }
      running = false;
    }
    const step = (n) => go(keys[(keys.indexOf(next || cur) + n + keys.length) % keys.length]);

    function mark() {
      const t = DATA[cur].title;
      label.textContent = t;
      picks.forEach((b) => {
        const on = b.dataset.key === cur;
        b.setAttribute("aria-current", on);
        const row = b.parentNode;                         // kept in view inside its own row, never moving the page
        if (on && row.scrollWidth > row.clientWidth) row.scrollTo({ left: b.offsetLeft - row.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: calm ? "auto" : "smooth" });
      });
      if (box) { box.querySelector("label span").textContent = t; box.querySelector("select").value = cur; }
    }
    function ahead() {                                    // what the buttons on this screen lead to loads ahead
      if (thin) return;
      const s = DATA[cur], i = keys.indexOf(cur);
      new Set([keys[(i + 1) % keys.length], ...s.hot.map((h) => h[4])]).forEach((k) => { fetchClip(clip(k, "in")).catch(() => {}); new Image().src = still(k); });
      if (s.popup) fetchClip(clip(cur, "out")).catch(() => {});
    }

    // ------------------------------------------------------------- the buttons on the screen
    function spots() {
      const s = DATA[cur];
      hot.textContent = "";
      s.hot.forEach(([x0, y0, x1, y1, to, shape]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("aria-label", "Go to " + DATA[to].title);
        Object.assign(b.style, { left: `${x0 / s.w * 100}%`, top: `${y0 / s.h * 100}%`, width: `${(x1 - x0) / s.w * 100}%`, height: `${(y1 - y0) / s.h * 100}%` });
        if (shape === "none") b.classList.add("flat");
        else b.style.borderRadius = shape === "pill" ? "999px" : shape === "round" ? "50%" : `${shape / s.w * 100}cqw`;
        const up = () => b.classList.remove("down");      // pressing shows a pressed look; the move starts when the press ends
        b.addEventListener("pointerdown", () => b.classList.add("down"));
        ["pointerup", "pointerleave", "pointercancel"].forEach((e) => b.addEventListener(e, up));
        b.addEventListener("click", () => { b.classList.add("down"); setTimeout(() => { up(); go(to); }, calm ? 0 : 110); });
        hot.appendChild(b);
      });
    }

    // ------------------------------------------------------------- full screen
    function openFull(from) {
      if (box) return;
      opener = from;
      box = document.createElement("div");
      box.className = "full " + root.dataset.kit; box.dataset.set = set;
      box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Full screen");
      const groups = {};
      keys.forEach((k) => { (groups[DATA[k].group] = groups[DATA[k].group] || []).push(`<option value="${k}">${DATA[k].title}</option>`); });
      box.innerHTML = `<div class="turn"><div class="glass"><div class="ctl"><button type="button" class="prev" aria-label="Previous screen">${icon("prev")}</button>`
        + `<label>${icon("list")}<span></span><select aria-label="Screen">${Object.entries(groups).map(([g, o]) => `<optgroup label="${g}">${o.join("")}</optgroup>`).join("")}</select></label>`
        + `<button type="button" class="next" aria-label="Next screen">${icon("next")}</button><button type="button" class="close" aria-label="Close full screen">${icon("close")}</button></div></div></div>`;
      box.querySelector(".glass").prepend(screen);
      [...document.body.children].forEach((e) => { e.inert = true; });
      document.body.append(box);
      document.documentElement.classList.add("locked");
      box.querySelector(".prev").onclick = () => step(-1);
      box.querySelector(".next").onclick = () => step(1);
      box.querySelector("select").onchange = (e) => go(e.target.value);
      box.querySelector(".close").onclick = leave;
      mark();
      if (box.requestFullscreen) box.requestFullscreen().catch(() => {});
      try { history.pushState({ full: true }, ""); } catch (e) { /* the back button then leaves the page, as usual */ }
      box.querySelector(".close").focus({ preventScroll: true });
    }
    const leave = () => { if (history.state && history.state.full) history.back(); else shutFull(); };      // the phone's own back button closes it too
    function shutFull() {
      if (!box) return;
      const b = box;
      box = null;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      home.prepend(screen);
      b.remove();
      [...document.body.children].forEach((e) => { e.inert = false; });
      document.documentElement.classList.remove("locked");
      try { history.replaceState(history.state, "", "#" + cur.replaceAll("_", "-")); } catch (e) { /* as above */ }
      opener.focus({ preventScroll: true });
    }
    addEventListener("popstate", shutFull);
    document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && box) leave(); });

    // ------------------------------------------------------------- pointers and keys
    root.querySelector(".prev").onclick = () => step(-1);
    root.querySelector(".next").onclick = () => step(1);
    root.querySelectorAll(".more-room").forEach((b) => { b.onclick = () => openFull(b); });
    picks.forEach((b) => {
      b.onclick = () => {
        go(b.dataset.key);
        const r = home.getBoundingClientRect();           // on a phone the device may be above the pictures: bring it back into view
        if (r.top < 0 || r.top > innerHeight * 0.5) home.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
      };
    });
    document.addEventListener("keydown", (e) => {
      if (e.target.tagName === "SELECT" || !(box || root.querySelector(".rig").contains(document.activeElement))) return;
      if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "Escape" && box) leave();
    });
    let x = null, y = null;
    screen.addEventListener("touchstart", (e) => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
    screen.addEventListener("touchend", (e) => {
      if (x === null) return;
      let dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
      if (box && set === "pc" && innerHeight > innerWidth && innerWidth <= 700) [dx, dy] = [dy, -dx];      // the picture lies on its side
      x = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    });

    // ------------------------------------------------------------- the start: the screen named in the address, or the first one
    const want = location.hash.slice(1).replaceAll("-", "_");
    if (DATA[want] && DATA[want].set === set) {
      cur = want;
      front.src = still(want); front.alt = DATA[want].title;
      if (root.previousElementSibling && root.previousElementSibling.classList.contains("play")) requestAnimationFrame(() => root.scrollIntoView());
    }
    mark();
    spots();
    const seen = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      hot.classList.add("pulse");                         // once: show where the buttons are
      setTimeout(() => hot.classList.remove("pulse"), 2400);
    }, { threshold: 0.6 });
    seen.observe(home);
    ["pointerenter", "touchstart", "focusin"].forEach((e) => home.addEventListener(e, ahead, { once: true, passive: true }));
  });
})();
