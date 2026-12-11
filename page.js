// Photo viewer for the photography section (click a thumbnail to see it large; arrow keys and Esc work too), the sidebar's jump-to nav, and the light/dark switch.

// ---------- photo viewer ----------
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
  thumbs.forEach((t, k) => t.addEventListener("click", () => { show(k); box.hidden = false; }));
  const close = () => { box.hidden = true; img.removeAttribute("src"); };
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

// ---------- jump-to nav: highlight the section being read ----------
(function () {
  const links = [...document.querySelectorAll(".toc a")];
  if (!links.length) return;
  const heads = links.map((a) => document.querySelector(a.getAttribute("href")));
  const update = () => {
    // the current section is the last heading that has scrolled above 40% of the window
    let k = 0;
    heads.forEach((h, j) => { if (h && h.getBoundingClientRect().top < innerHeight * 0.4) k = j; });
    links.forEach((a, j) => a.classList.toggle("on", j === k));
  };
  addEventListener("scroll", update, { passive: true });
  update();
})();

// ---------- sun / moon button: switch between dark and light, and remember the choice ----------
(function () {
  const btn = document.querySelector(".theme");
  if (!btn) return;
  const root = document.documentElement, meta = document.querySelector('meta[name="theme-color"]');
  const sync = () => {
    const light = root.dataset.theme === "light";
    btn.setAttribute("aria-label", light ? "Switch to dark mode" : "Switch to light mode");
    if (meta) meta.content = light ? "#fbfaf7" : "#111216";
  };
  btn.addEventListener("click", () => {
    if (root.dataset.theme === "light") delete root.dataset.theme; else root.dataset.theme = "light";
    try { localStorage.setItem("theme", root.dataset.theme || "dark"); } catch (e) {}
    sync();
  });
  sync();
})();
