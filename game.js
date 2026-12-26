// A kit whose demo is a real game: it runs in the monitor on the kit's page and starts when the visitor asks for it.
// Without this file the picture on the monitor is a link to the game as a page of its own (demo/).
// The game lends the page two things: DeckDemo.ready, and DeckDemo.app.jump(screen) for a screen of DeckDemo.app.SCREENS.
(() => {
  const SCREENS = JSON.parse(document.getElementById("screens").textContent);   // key: { title, n: its place in the game's own list }
  const root = document.querySelector(".arcade"), box = root.querySelector(".cabinet"), turn = box.querySelector(".turn"), start = box.querySelector(".start");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const net = navigator.connection, thin = !!net && (net.saveData || /2g|3g/.test(net.effectiveType || ""));
  // on a phone the monitor is too small to play on: there the game always fills the display
  const fit = () => { if (!box.classList.contains("open")) root.classList.toggle("tight", box.clientWidth < 560); };
  const tight = () => root.classList.contains("tight");
  addEventListener("resize", fit);
  fit();
  let frame = null, want = null, timer = 0, opener = null;

  // ------------------------------------------------------------- the game
  const game = () => { try { return frame && frame.contentWindow.DeckDemo; } catch (e) { return null; } };
  function boot() {
    if (frame) return;
    frame = document.createElement("iframe");
    frame.title = "The playable demo"; frame.src = start.getAttribute("href");
    frame.allow = tight() ? "fullscreen 'none'; gamepad" : "fullscreen; gamepad";      // on a phone it fills the display already, so the game leaves its own link for that out
    turn.prepend(frame);
    box.classList.add("on");
    start.querySelector(".btn span").textContent = "Keep playing";      // what a phone shows on the monitor after full screen is closed
  }
  function arrive() {                                     // as soon as the game is ready: to the screen asked for, with the keyboard in the game
    clearTimeout(timer);
    const g = game();
    if (!g || !g.ready) { timer = setTimeout(arrive, 100); return; }
    if (want) { g.app.jump(g.app.SCREENS[SCREENS[want].n]); want = null; }
    frame.contentWindow.focus({ preventScroll: true });
  }
  function play(key, from) {
    if (key) want = key;
    boot();
    if (tight()) fill(from);
    arrive();
  }

  // ------------------------------------------------------------- the whole display. The frame stays where it is in the page: moving it would start the game again
  const others = () => { const l = []; for (let e = box; e !== document.body; e = e.parentNode) l.push(...[...e.parentNode.children].filter((c) => c !== e)); return l; };
  function fill(from) {
    if (box.classList.contains("open")) return;
    opener = from || document.activeElement;
    box.classList.add("open");
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Full screen");
    document.documentElement.classList.add("locked");
    others().forEach((e) => { e.inert = true; });
    if (box.requestFullscreen) box.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock("landscape")).catch(() => {});      // a phone that can't do this still gets the whole page
    try { history.pushState({ full: true }, ""); } catch (e) { /* the back button then leaves the page, as usual */ }
  }
  const leave = () => { if (history.state && history.state.full) history.back(); else shut(); };      // the phone's own back button closes it too
  function shut() {
    if (!box.classList.contains("open")) return;
    box.classList.remove("open");
    ["role", "aria-modal", "aria-label"].forEach((a) => box.removeAttribute(a));
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    document.documentElement.classList.remove("locked");
    others().forEach((e) => { e.inert = false; });
    fit();
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
  }
  addEventListener("popstate", shut);
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && box.classList.contains("open")) leave(); });

  // ------------------------------------------------------------- what the visitor presses
  start.addEventListener("click", (e) => { e.preventDefault(); play(null, start); });
  box.querySelector(".shut").addEventListener("click", leave);
  root.querySelector(".wide-open").addEventListener("click", (e) => { boot(); fill(e.currentTarget); arrive(); });
  root.querySelectorAll(".strip button").forEach((b) => {
    b.addEventListener("click", () => {
      play(b.dataset.key, b);
      const r = box.getBoundingClientRect();              // the monitor may be above the pictures: bring it back into view
      if (r.top < 0 || r.bottom > innerHeight) root.querySelector(".rig").scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    });
  });

  // ------------------------------------------------------------- the address: #play starts the game, #shop starts it on that screen
  function address() {
    const h = location.hash.slice(1).replaceAll("-", "_"), key = SCREENS[h] ? h : null;
    if (!key && h !== "play") return;
    if (frame || !(tight() || thin)) return play(key);
    if (!key) return;                                     // a phone needs a tap for the whole display: until then the monitor shows that screen
    want = key;
    const img = start.querySelector("img");
    start.querySelector("source").srcset = `middle/${key}.webp`; img.src = `screens/${key}.webp`; img.alt = SCREENS[key].title;
  }
  addEventListener("hashchange", address);
  address();
})();
