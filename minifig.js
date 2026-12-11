// Minifig Muzi on the home page: hover to take it apart, move to tilt it,
// point at a piece (or a row in the parts list) to highlight it. On touch screens, a tap toggles it.
const card = document.querySelector(".build");
const stage = card.querySelector(".center");
const fig = card.querySelector(".fig");
const rows = [...document.querySelectorAll("[data-row]")];
const W = 578, H = 754; // size of the source render; every layer shares this canvas

// layer: [file, piece, exploded offset (source px), depth for the tilt]
// Assembled, the head is the one from the render, under the hair. Apart, it cross-fades to "headSolo",
// a complete standalone head (whole outline, centred face, strap on both sides), and the hair lifts clear above it.
const LAYERS = [
  ["legL", "legs", [-12, 72], 10], ["legR", "legs", [12, 72], 10], ["hips", "hips", [0, 36], 14],
  ["torso", "torso", [0, 0], 20], ["armL", "arms", [-40, -4], 30], ["armR", "arms", [40, -4], 30],
  ["handL", "hands", [-68, 26], 40], ["handR", "hands", [68, 26], 40],
  ["head", "head", [0, -46], 36], ["headSolo", "head", [0, -46], 36], ["hair", "hair", [0, -290], 22],
];
const layers = LAYERS.map(([file, piece, off, z]) => {
  const img = new Image(); img.src = `assets/fig/${file}.png?v=4`; img.alt = ""; img.draggable = false; img.dataset.piece = piece; img.dataset.file = file;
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

// It only comes apart when the pointer is on the figure itself, or on a row of the parts list.
let onFig = false, pieceHot = null, rowHot = null;
function render() {
  const hot = rowHot || pieceHot;
  card.classList.toggle("apart", onFig || !!rowHot);
  card.classList.toggle("focus", !!hot);
  for (const L of layers) L.img.classList.toggle("hot", L.piece === hot);
  for (const r of rows) r.classList.toggle("on", r.dataset.row === hot);
}

function pieceAt(x0, y0) { // which piece is under the pointer (exact pixels, exploded or not)
  const r = fig.getBoundingClientRect(), k = card.classList.contains("apart") ? 1 : 0;
  for (let i = layers.length - 1; i >= 0; i--) {
    const L = layers[i]; if (!L.alpha || L.file === (k ? "head" : "headSolo")) continue;
    const x = Math.round(((x0 - r.left) / r.width - (L.off[0] * k) / W) * W), y = Math.round(((y0 - r.top) / r.height - (L.off[1] * k) / H) * H);
    if (x >= 0 && y >= 0 && x < W && y < H && L.alpha[(y * W + x) * 4 + 3] > 60) return L.piece;
  }
  return null;
}
function nearFig(x, y) { // the figure's box, grown to cover where the pieces fly to, so gaps between pieces don't snap it shut
  const r = fig.getBoundingClientRect(), padX = r.width * 0.14, padTop = r.height * 0.36, padBottom = r.height * 0.12;
  return x > r.left - padX && x < r.right + padX && y > r.top - padTop && y < r.bottom + padBottom;
}
function tilt(e) {
  const o = stage.getBoundingClientRect();
  fig.style.setProperty("--ry", ((e.clientX - o.left) / o.width - 0.5) * 20 + "deg");
  fig.style.setProperty("--rx", -((e.clientY - o.top) / o.height - 0.5) * 10 + "deg");
}
function reset() { onFig = false; pieceHot = null; fig.style.setProperty("--rx", "0deg"); fig.style.setProperty("--ry", "0deg"); render(); }

stage.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return;
  const p = pieceAt(e.clientX, e.clientY);
  if (!onFig && p) onFig = true;                          // must touch the figure to start
  else if (onFig && !nearFig(e.clientX, e.clientY)) onFig = false;
  if (onFig) tilt(e); else { fig.style.setProperty("--rx", "0deg"); fig.style.setProperty("--ry", "0deg"); }
  pieceHot = onFig ? p : null;
  render();
});
stage.addEventListener("pointerleave", reset);
stage.addEventListener("click", (e) => { if (e.pointerType !== "mouse") { onFig = !onFig; pieceHot = null; render(); } });
rows.forEach((r) => {
  r.addEventListener("pointerenter", () => { rowHot = r.dataset.row; render(); });
  r.addEventListener("pointerleave", () => { rowHot = null; render(); });
});
