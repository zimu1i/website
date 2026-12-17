// Shared by every page: the light/dark switch (remembered per visitor), the home page's string lights and, on the
// photos page, the photo viewer.

// ---------- light / dark ----------
(function () {
  const btn = document.querySelector(".theme");
  if (!btn) return;
  const root = document.documentElement, meta = document.querySelector('meta[name="theme-color"]');
  const apply = (mode) => {
    if (mode === "light") root.dataset.theme = "light"; else delete root.dataset.theme;
    btn.setAttribute("aria-label", mode === "light" ? "Switch to dark mode" : "Switch to light mode");
    if (meta) meta.content = mode === "light" ? "#faf6ec" : "#1a1918";
  };
  btn.addEventListener("click", () => {
    const next = root.dataset.theme === "light" ? "dark" : "light";
    apply(next);
    try { localStorage.setItem("theme", next); } catch (e) {}
  });
  apply(root.dataset.theme === "light" ? "light" : "dark");
})();

// ---------- home page, light mode: a string of LEGO café bulbs draped across the top of the scene ----------
// Each bulb is assets/lego/bulb.png, rendered from LEGO parts (a black round plate 1x1 over a warm see-through round
// brick 1x1). Bulbs are a little larger where the string sags toward you, and the wire and bulbs cast soft shadows
// on the wall behind (further from the wall, further offset).
(function () {
  const box = document.querySelector(".lights");
  if (!box) return;
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; };
  const GAP = 58, BULB_H = 24, BULB_W = BULB_H * 47 / 96, SAG = 46; // bulb spacing (px), bulb size (the image is 47 x 96), how far each swag droops
  function draw() {
    const W = box.clientWidth, H = box.clientHeight;
    box.textContent = "";
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}` }, box), defs = el("defs", {}, svg);
    const halo = el("radialGradient", { id: "halo" }, defs); // warm light thrown around each bulb
    el("stop", { offset: "0", "stop-color": "#ffc560", "stop-opacity": ".85" }, halo); el("stop", { offset: "1", "stop-color": "#ffc560", "stop-opacity": "0" }, halo);
    const soft = el("filter", { id: "soft", x: "-50%", y: "-50%", width: "200%", height: "200%" }, defs);
    el("feGaussianBlur", { stdDeviation: "2.2" }, soft);
    const shadows = el("g", { filter: "url(#soft)", opacity: ".2" }, svg), front = el("g", {}, svg);
    // two swags, from the left edge to the middle and from the middle to the right, like lights hung from three hooks
    const y0 = 14;
    let n = 0;
    for (const [x0, x1] of [[0, W / 2], [W / 2, W]]) {
      const cx = (x0 + x1) / 2, d = `M${x0} ${y0} Q${cx} ${y0 + 2 * SAG} ${x1} ${y0}`;
      el("path", { d, fill: "none", stroke: "#3a2a18", "stroke-width": 2, transform: "translate(3 9)" }, shadows); // the wire's shadow
      el("path", { d, class: "wire" }, front);
      const count = Math.max(2, Math.round((x1 - x0) / GAP));
      for (let i = 1; i < count; i++) {
        const t = i / count, x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, y = y0 + 4 * t * (1 - t) * SAG;
        const depth = 4 * t * (1 - t), k = 0.86 + 0.26 * depth, w = BULB_W * k, h = BULB_H * k; // nearer the viewer, a little bigger
        n++;
        el("rect", { x: x - w / 2 + 2 + 3 * depth, y: y + 6 + 8 * depth, width: w, height: h, rx: w / 2, fill: "#3a2a18" }, shadows);
        const g = el("g", { class: "bulb" + (n % 3 === 0 ? " tw" : ""), style: `transform-origin:${x}px ${y}px;animation-delay:${(n * 0.37) % 3.2}s,${(n * 0.61) % 5}s` }, front);
        el("circle", { class: "glow", cx: x, cy: y + h * 0.62, r: h * 1.25, fill: "url(#halo)" }, g);
        el("image", { href: "assets/lego/bulb.png", x: x - w / 2, y: y - 1, width: w, height: h }, g);
      }
    }
  }
  draw();
  new ResizeObserver(draw).observe(box);
})();

// ---------- photo viewer (click a photo; arrow keys and Esc work too) ----------
(function () {
  const thumbs = [...document.querySelectorAll(".photo")];
  const box = document.getElementById("lightbox");
  if (!thumbs.length || !box) return;
  const img = box.querySelector("img"), cap = box.querySelector("figcaption");
  let i = 0;
  const show = (k) => {
    i = (k + thumbs.length) % thumbs.length;
    img.src = thumbs[i].dataset.full;
    img.alt = cap.textContent = thumbs[i].dataset.caption;
  };
  thumbs.forEach((t, k) => t.addEventListener("click", () => { show(k); box.hidden = false; box.querySelector(".lb-close").focus(); }));
  const close = () => { box.hidden = true; img.removeAttribute("src"); thumbs[i].focus(); };
  box.querySelector(".lb-close").addEventListener("click", close);
  box.querySelector(".lb-prev").addEventListener("click", () => show(i - 1));
  box.querySelector(".lb-next").addEventListener("click", () => show(i + 1));
  box.addEventListener("click", (e) => { if (e.target === box) close(); });
  document.addEventListener("keydown", (e) => {
    if (box.hidden) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowLeft") show(i - 1);
    if (e.key === "ArrowRight") show(i + 1);
  });
})();
