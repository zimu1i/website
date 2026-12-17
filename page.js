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

// ---------- home page, light mode: a string of bulbs draped across the top of the scene ----------
(function () {
  const box = document.querySelector(".lights");
  if (!box) return;
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; };
  const GAP = 58, R = 6.5, SAG = 46; // bulb spacing (px), bulb size, how far each swag droops
  function draw() {
    const W = box.clientWidth, H = box.clientHeight;
    box.textContent = "";
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}` }, box), defs = el("defs", {}, svg);
    const halo = el("radialGradient", { id: "halo" }, defs); // warm light around each bulb
    el("stop", { offset: "0", "stop-color": "#ffcf70", "stop-opacity": ".9" }, halo); el("stop", { offset: "1", "stop-color": "#ffcf70", "stop-opacity": "0" }, halo);
    // two swags, from the left edge to the middle and from the middle to the right, like lights hung from three hooks
    const swags = [[0, W / 2], [W / 2, W]], y0 = 14;
    let n = 0;
    for (const [x0, x1] of swags) {
      const cx = (x0 + x1) / 2, cy = y0 + 2 * SAG;
      el("path", { class: "wire", d: `M${x0} ${y0} Q${cx} ${cy} ${x1} ${y0}` }, svg);
      const count = Math.max(2, Math.round((x1 - x0) / GAP));
      for (let i = 1; i < count; i++) {
        const t = i / count, x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y0;
        n++; const g = el("g", { class: "bulb" + (n % 3 === 0 ? " tw" : ""), style: `animation-delay:${(n * 0.37) % 3.2}s` }, svg); // every third one twinkles
        el("circle", { class: "glow", cx: x, cy: y + R * 2.2, r: R * 4.2, fill: "url(#halo)" }, g);
        el("rect", { class: "cap", x: x - R * 0.45, y: y - 1, width: R * 0.9, height: R * 0.9, rx: 1 }, g); // the socket
        el("ellipse", { cx: x, cy: y + R * 1.9, rx: R * 0.8, ry: R, fill: "#fff4cf" }, g);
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
