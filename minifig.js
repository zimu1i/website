// Minifig Muzi on the home page: hover to take it apart, move to tilt it,
// point at a piece (or a row in the parts list) to highlight it. On touch screens, a tap toggles it.
const card = document.querySelector(".build");
const fig = card.querySelector(".fig");
const rows = [...document.querySelectorAll("[data-row]")];
const W = 578, H = 754; // size of the source render; every layer shares this canvas

// layer: [file, piece, exploded offset (source px), depth for the tilt]
const LAYERS = [
  ["legL", "legs", [-30, 120], 10], ["legR", "legs", [30, 120], 10], ["hips", "hips", [0, 50], 14],
  ["torso", "torso", [0, 0], 20], ["armL", "arms", [-78, -6], 34], ["armR", "arms", [78, -6], 34],
  ["handL", "hands", [-130, 34], 46], ["handR", "hands", [130, 34], 46],
  ["hairIn", "hair", [0, -310], 24], ["head", "head", [0, -105], 30], ["hair", "hair", [0, -310], 40],
];
const layers = LAYERS.map(([file, piece, off, z]) => {
  const img = new Image(); img.src = `assets/fig/${file}.png`; img.alt = ""; img.draggable = false; img.dataset.piece = piece;
  img.style.setProperty("--dx", off[0] / W * 100 + "%"); img.style.setProperty("--dy", off[1] / H * 100 + "%"); img.style.setProperty("--z", z + "px");
  fig.appendChild(img);
  const L = { img, piece, off, alpha: null, file };
  img.decode().then(() => { // keep each layer's alpha for pixel-accurate hit testing
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
    L.alpha = g.getImageData(0, 0, W, H).data;
  });
  return L;
});

let apart = false, hot = null;
function render() {
  card.classList.toggle("apart", apart);
  card.classList.toggle("focus", !!hot);
  for (const L of layers) L.img.classList.toggle("hot", L.piece === hot);
  for (const r of rows) r.classList.toggle("on", r.dataset.row === hot);
}
card.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { apart = true; render(); } });
card.addEventListener("pointerleave", () => { apart = false; hot = null; fig.style.setProperty("--rx", "0deg"); fig.style.setProperty("--ry", "0deg"); render(); });
card.addEventListener("click", (e) => { if (e.pointerType !== "mouse") { apart = !apart; render(); } });
rows.forEach((r) => r.addEventListener("pointerenter", () => { apart = true; hot = r.dataset.row; render(); }));

card.addEventListener("pointermove", (e) => {
  const o = card.getBoundingClientRect();
  fig.style.setProperty("--ry", ((e.clientX - o.left) / o.width - 0.5) * 20 + "deg");
  fig.style.setProperty("--rx", -((e.clientY - o.top) / o.height - 0.5) * 10 + "deg");
  if (e.target.closest("[data-row]")) return;
  const r = fig.getBoundingClientRect(), k = apart ? 1 : 0;
  let found = null;
  for (let i = layers.length - 1; i >= 0; i--) {
    const L = layers[i]; if (!L.alpha || L.file === "hairIn") continue;
    const x = Math.round(((e.clientX - r.left) / r.width - (L.off[0] * k) / W) * W), y = Math.round(((e.clientY - r.top) / r.height - (L.off[1] * k) / H) * H);
    if (x >= 0 && y >= 0 && x < W && y < H && L.alpha[(y * W + x) * 4 + 3] > 60) { found = L.piece; break; }
  }
  if (found !== hot) { hot = found; render(); }
});

