// Shared by every page: the light/dark switch (remembered per visitor) and, on the photos page, the photo viewer.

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
