// Photo viewer for the filmstrip (click a frame to see it large; arrow keys and Esc work too), and the light/dark switch.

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

// ---------- light / dark pill: switch themes and remember the choice ----------
(function () {
  const btns = [...document.querySelectorAll(".mode button")];
  if (!btns.length) return;
  const root = document.documentElement, meta = document.querySelector('meta[name="theme-color"]');
  const apply = (mode) => {
    if (mode === "light") root.dataset.theme = "light"; else delete root.dataset.theme;
    btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.set === mode)));
    if (meta) meta.content = mode === "light" ? "#fffbea" : "#111216";
  };
  btns.forEach((b) => b.addEventListener("click", () => {
    apply(b.dataset.set);
    try { localStorage.setItem("theme", b.dataset.set); } catch (e) {}
  }));
  apply(root.dataset.theme === "light" ? "light" : "dark");
})();
