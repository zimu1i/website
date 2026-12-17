// Minifig Muzi on the home page, as a real 3D model built from LDraw LEGO parts (see assets/lego/).
// Point at the figure to take it apart (it turns a little toward the mouse); point at a piece, or a row
// in the parts list, to highlight it. On touch screens a tap toggles it. If WebGL is unavailable the
// still image inside .fig stays visible. Dark mode hangs a small lamp over the figure and lights it from there,
// with a wall switch beside the figure that turns the lamp off and on. Beside the figure stands a potted plant in
// light mode, or in dark mode a suitcase that links to the travel map (travel.html).
import * as THREE from "three";
import { LDrawLoader } from "./vendor/LDrawLoader.js";

const card = document.querySelector(".build");
const host = card.querySelector(".fig");
const TOP_BLEED = 100; // the canvas reaches this many px above its column (see .fig in style.css), room for the lifted hair
const rows = [...document.querySelectorAll("[data-row]")];

// sub-model in muzi.mpd -> [piece in the parts list, exploded offset in LDraw units (x right-of-figure, y down, z back)]
const PIECES = {
  "muzi-hair.ldr": ["hair", [0, -66, 0]], "muzi-head.ldr": ["head", [0, -20, 0]],
  "muzi-torso.ldr": ["torso", [0, 0, 0]],
  "muzi-armR.ldr": ["arms", [-14, -2, 0]], "muzi-armL.ldr": ["arms", [14, -2, 0]],
  "muzi-handR.ldr": ["hands", [-24, 7, -7]], "muzi-handL.ldr": ["hands", [24, 7, -7]],
  "muzi-hips.ldr": ["hips", [0, 10, 0]],
  "muzi-legR.ldr": ["legs", [-3, 22, 0]], "muzi-legL.ldr": ["legs", [3, 22, 0]],
};

function studioLights(renderer, scene) {
  // a soft "photo studio" reflection map built in code: a dim room with a few bright panels
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: 0x47433f, side: THREE.BackSide })));
  const panel = (w, h, x, y, z, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k) }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  panel(10, 6, -6, 7, 6, 5); panel(6, 10, 9, 2, 3, 2.2); panel(14, 3, 0, 9.5, -2, 2.6); panel(8, 8, 0, -1, -9.5, 1.2);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(room, 0.03).texture; pm.dispose();
  const key = new THREE.DirectionalLight(0xffffff, 1.3); key.position.set(-60, 120, 160); scene.add(key);
  const amb = new THREE.AmbientLight(0xffffff, 0.2); scene.add(amb);
  return { key, amb };
}

function radial(stops, size = 64) { // a soft round sprite texture
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d"), grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad; g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

// LDraw sub-models come in y-down; `upright` flips one the right way up, leaving it off hangs it upside down.
// Returns a holder whose box can be measured and placed.
function holder(sub, upright) {
  const g = new THREE.Group(), m = sub.clone(); m.rotation.x = upright ? Math.PI : 0; g.add(m); return g;
}
function sitOn(g, y, x = 0, z = 0) { // put g's lowest point at height y, its LDraw origin column at (x, z)
  g.position.set(0, 0, 0); g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(g); g.position.set(x, y - b.min.y, z); g.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(g);
}

// Dark mode: a grey dish shade on a cord (LEGO dish 2x2 2654b over a round 1x1 plate as the bulb), hung a
// little in front of the figure so the light reaches the face. Built at y = 0 for the bulb's base.
function buildLamp(subs) {
  const lamp = new THREE.Group();
  const bulb = holder(subs["lamp-bulb.ldr"], false), shade = holder(subs["lamp-shade.ldr"], false);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff6e8, emissive: 0xffd9a0, emissiveIntensity: 1.25, roughness: 0.2 });
  bulb.traverse((o) => { if (o.isMesh) o.material = bulbMat; });
  sitOn(bulb, 0); const top = sitOn(shade, 1.5).max.y;
  // the cord fades out upward, as if it disappears into a dark ceiling (and never runs through the header text)
  const fade = document.createElement("canvas"); fade.width = 1; fade.height = 64;
  const fg = fade.getContext("2d"), fgr = fg.createLinearGradient(0, 0, 0, 64); // the cylinder maps v = 0 to its top
  fgr.addColorStop(0, "#fff"); fgr.addColorStop(0.3, "#fff"); fgr.addColorStop(1, "rgba(255,255,255,0)");
  fg.fillStyle = fgr; fg.fillRect(0, 0, 1, 64);
  const CORD = 26, cord = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, CORD, 12),
    new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.6, alphaMap: new THREE.CanvasTexture(fade), transparent: true, depthWrite: false }));
  cord.position.y = top + CORD / 2;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false,
    map: radial([[0, "rgba(255,214,150,.9)"], [0.25, "rgba(255,190,110,.35)"], [1, "rgba(255,170,90,0)"]]) }));
  halo.scale.setScalar(26); halo.position.y = 2;
  lamp.add(bulb, shade, cord, halo);
  return { lamp, bulbMat, halo };
}

const BANANA_SCALE = 0.42, SNAKE_SCALE = 0.6; // true scale the banana plant's leaves span nearly three torsos
const LEAF_YAW = 0.6; // turned so all three leaves fan out toward the viewer
// Light mode: a small plant corner, origin at the front pot's base. In front, a terracotta pot (round brick 2x2 3941)
// with a big three-leaf plant (6255) that looks like a little banana tree; behind it on the far side, a slim
// pot (round brick 1x1 3062b) with three curled grass stems (15279).
function buildPlant(subs) {
  const plant = new THREE.Group(), banana = new THREE.Group(), snake = new THREE.Group();
  const pot = holder(subs["plant-pot.ldr"], true), top = sitOn(pot, 0).max.y - 4; // plants sit on the stud's base
  const leaves = holder(subs["plant-leaves.ldr"], true); leaves.rotation.y = LEAF_YAW; sitOn(leaves, top);
  banana.add(pot, leaves); banana.scale.setScalar(BANANA_SCALE);
  const small = holder(subs["plant-pot-small.ldr"], true), top2 = sitOn(small, 0).max.y - 4;
  for (const [yaw, x, z] of [[0.2, 2, 1], [2.3, -2, 1], [4.3, 0, -2]]) {
    const stem = holder(subs["plant-stem.ldr"], true); stem.rotation.y = yaw; sitOn(stem, top2, x, z); snake.add(stem);
  }
  snake.add(small); snake.scale.setScalar(SNAKE_SCALE); snake.position.set(12, 0, -22); // right of and behind the banana plant
  plant.add(banana, snake); plant.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(banana);
  for (const [w, x, z] of [[40, 0, 0], [24, 12, -22]]) { // soft contact shadows under both pots
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.45), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false,
      map: radial([[0, "rgba(0,0,0,.4)"], [1, "rgba(0,0,0,0)"]]) }));
    sh.rotation.x = -Math.PI / 2; sh.position.set(x, 0.3, z); plant.add(sh);
  }
  return { plant, half: 20 * BANANA_SCALE, out: b.max.x }; // the front pot's radius, and how far the leaves reach outward
}

async function faceDecal() {
  // the face print is vector art unrolled around the head: u = angle -90..90 deg, v = LDraw height -21..-5
  const img = new Image(); img.src = "assets/lego/face.svg?v=2"; await img.decode();
  const c = document.createElement("canvas"); c.width = 2048; c.height = 1024;
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.3, metalness: 0, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(13.04, 13.04, 16, 96, 1, true, -Math.PI / 2, Math.PI), mat);
  mesh.position.set(0, -13, 0); mesh.rotation.x = Math.PI; // LDraw space: y points down, the face looks along -z
  return mesh;
}

function contactShadow() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"), grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(0,0,0,.5)"); grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(70, 26), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = -72.5;
  return m;
}

// Travel stickers: little canvas decals for places from travel.js. Units are LDraw units, measured on part 37178
// standing upright: its wide side faces +z and is flat at z = 13.3 between y -30 (under the lid rim) and y -48.
// (The narrow end has two raised straps, so nothing goes there.)
function sticker(w, h, draw) {
  const c = document.createElement("canvas"); c.width = Math.round(w * 32); c.height = Math.round(h * 32);
  const g = c.getContext("2d"); g.scale(32, 32); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -4 }));
}
const SANS = "Outfit, system-ui, sans-serif", SERIF = '"DM Serif Display", Georgia, serif';
function label(g, text, x, y, size, color, font = SANS, weight = 700) {
  g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, x, y);
}
function dieCut(g, w, h, r, fill) { // a sticker: white die-cut edge around a coloured face
  g.fillStyle = "#fbf8f1"; g.beginPath(); g.roundRect(0, 0, w, h, r); g.fill();
  g.fillStyle = fill; g.beginPath(); g.roundRect(0.6, 0.6, w - 1.2, h - 1.2, Math.max(0, r - 0.6)); g.fill();
}
const STICKERS = [
  // [x, y, w, h, tilt, draw] on the wide side
  [-17, -36, 8.5, 8.5, 0.25, (g, w) => { // airmail: a plane in a red roundel
    g.fillStyle = "#fbf8f1"; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, 7); g.fill();
    g.fillStyle = "#d4311f"; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 0.6, 0, 7); g.fill();
    g.save(); g.translate(w / 2, w / 2); g.rotate(-0.7); g.fillStyle = "#fbf8f1";
    g.beginPath(); g.ellipse(0, 0, 3.2, 0.55, 0, 0, 7); g.fill();
    for (const k of [1, -1]) {
      g.beginPath(); g.moveTo(0.6, 0); g.lineTo(-0.5, 2.8 * k); g.lineTo(-1.3, 2.8 * k); g.lineTo(-0.6, 0); g.fill();
      g.beginPath(); g.moveTo(-2.4, 0); g.lineTo(-3.1, 1.3 * k); g.lineTo(-3.6, 1.3 * k); g.lineTo(-3.1, 0); g.fill();
    }
    g.restore();
  }],
  [-3, -34.5, 13, 5.5, -0.1, (g, w, h) => { // Paris, with the tricolour down the side
    dieCut(g, w, h, 1, "#fbf8f1");
    [["#1f4fa8", 0.6], ["#fbf8f1", 1.6], ["#d4311f", 2.6]].forEach(([c, x]) => { g.fillStyle = c; g.fillRect(x, 0.6, 1, h - 1.2); });
    label(g, "PARIS", 8.6, h / 2 + 0.2, 3.4, "#1c2a55", SERIF, 400);
  }],
  [1, -43.5, 7, 7, -0.18, (g, w, h) => { // Beijing as a red seal
    dieCut(g, w, h, 1.2, "#c8281c");
    g.strokeStyle = "#fbf8f1"; g.lineWidth = 0.35; g.strokeRect(1.4, 1.4, w - 2.8, h - 2.8);
    label(g, "北京", w / 2, h / 2 + 0.1, 2.9, "#fbf8f1", '"Songti SC", "Noto Serif SC", serif', 700);
  }],
  [-13, -44, 11, 6.5, 0.07, (g, w, h) => { // Japan: the rising sun
    dieCut(g, w, h, 1.6, "#fbf8f1");
    g.fillStyle = "#d4311f"; g.beginPath(); g.arc(2.9, h / 2, 1.6, 0, 7); g.fill();
    label(g, "JAPAN", 7.3, h / 2 + 0.1, 2.1, "#221e19");
  }],
  [14, -44, 13, 6, -0.08, (g, w, h) => { // Canada: flag-red ends
    dieCut(g, w, h, 1, "#fbf8f1");
    g.fillStyle = "#d4311f"; g.fillRect(0.6, 0.6, 1.5, h - 1.2); g.fillRect(w - 2.1, 0.6, 1.5, h - 1.2);
    label(g, "CANADA", w / 2, h / 2 + 0.1, 2.05, "#d4311f");
  }],
  [13, -35, 10, 7.5, 0.14, (g, w, h) => { // New York, taxi yellow with a checker band
    dieCut(g, w, h, 1.2, "#f5c42c");
    g.fillStyle = "#221e19"; for (let i = 0; i < 9; i++) g.fillRect(0.6 + i * 1.08, i % 2 ? h - 2.2 : h - 1.66, 1.08, 0.54);
    label(g, "NEW", w / 2, 2.3, 2.3, "#221e19"); label(g, "YORK", w / 2, 4.5, 2.3, "#221e19");
  }],
];
function addStickers(holderGroup) {
  STICKERS.forEach(([x, y, w, h, tilt, draw], i) => {
    const m = sticker(w, h, draw);
    m.rotation.z = tilt; m.position.set(x, y, 13.42 + i * 0.02); // a hair off the plastic, later stickers on top
    holderGroup.add(m);
  });
}

// Dark mode: a reddish-brown rolling suitcase with its handle pulled up (37178), covered in travel stickers.
const SUITCASE_SCALE = 0.65;
function buildSuitcase(subs) {
  const bag = new THREE.Group(), inner = new THREE.Group(), body = holder(subs["suitcase.ldr"], true);
  addStickers(body);
  body.rotation.y = 0.5; sitOn(body, 0); inner.add(body); inner.scale.setScalar(SUITCASE_SCALE); bag.add(inner); // turned so the stickered side faces you
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(44, 20), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false,
    map: radial([[0, "rgba(0,0,0,.5)"], [1, "rgba(0,0,0,0)"]]) }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.3; bag.add(sh);
  bag.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(inner);
  return { bag, inner, half: -b.min.x, out: b.max.x };
}

const THEME_SECS = 1; // how long the light/dark switch takes
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }; // eases in and out: no jolt at either end

async function main() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); const { key, amb } = studioLights(renderer, scene);
  const spot = new THREE.SpotLight(0xffdcb0, 0, 0, 0.62, 0.85, 0), glow = new THREE.PointLight(0xffc888, 0, 40, 1.2);
  scene.add(spot, spot.target, glow);
  // light mode: a cool light from behind and to the right, catching the figure's edges against the warm sunlight
  const rim = new THREE.DirectionalLight(0xcfe0ff, 0); rim.position.set(110, 70, -140); scene.add(rim);
  const camera = new THREE.PerspectiveCamera(15, 1, 10, 3000);

  const loader = new LDrawLoader(); loader.setConditionalLineMaterial(THREE.LineBasicMaterial);
  const [model, face, decor] = await Promise.all([loader.loadAsync("assets/lego/muzi.mpd?v=3"), faceDecal(), loader.loadAsync("assets/lego/decor.mpd?v=4")]);
  const pieces = [];
  for (const g of model.children) {
    const info = PIECES[g.userData.fileName]; if (!info) continue;
    g.traverse((o) => {
      if (o.isLineSegments) o.visible = false;
      if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone(); o.userData.piece = info[0]; }
    });
    if (info[0] === "head") { face.userData.piece = "head"; g.add(face); }
    pieces.push({ g, piece: info[0], off: new THREE.Vector3(...info[1]), fade: 1 });
  }
  const fig = new THREE.Group(); fig.add(model); model.rotation.x = Math.PI; // LDraw is y-down; flip upright, facing the camera
  scene.add(fig); scene.add(contactShadow());

  // ---- decor: lamp (dark mode) and plant (light mode) ----
  fig.updateMatrixWorld(true);
  const figBox = new THREE.Box3().setFromObject(model), FLOOR = figBox.min.y, HEAD_TOP = figBox.max.y;
  const FIG_HALF = Math.max(-figBox.min.x, figBox.max.x);
  const subs = {};
  for (const g of decor.children) { g.traverse((o) => { if (o.isLineSegments) o.visible = false; }); subs[g.userData.fileName] = g; }
  const { lamp, bulbMat, halo } = buildLamp(subs), { plant, half: PLANT_HALF, out: PLANT_OUT } = buildPlant(subs);
  const LAMP_Y = HEAD_TOP + 23, LAMP_Z = 30; // bulb base height, and how far in front of the figure it hangs
  const { bag, inner: bagBody, half: BAG_HALF, out: BAG_OUT } = buildSuitcase(subs);
  scene.add(lamp, plant, bag);
  const trip = card.querySelector(".trip"), stage = card.querySelector(".center"), toggle = card.querySelector(".switch");
  let lampOn = true, lit = 1; // the wall switch: lamp on or off, and how lit the bulb is right now
  if (toggle) toggle.addEventListener("click", () => { lampOn = !lampOn; toggle.setAttribute("aria-pressed", String(lampOn)); });
  let bagHover = false, hop = 0;
  if (trip) { trip.addEventListener("pointerenter", () => { bagHover = true; }); trip.addEventListener("pointerleave", () => { bagHover = false; }); }
  spot.target.position.set(0, FLOOR + 40, 0);
  const warm = new THREE.Color(0xffc890), sunny = new THREE.Color(0xfff0d6), white = new THREE.Color(0xffffff), moon = new THREE.Color(0x9db2e0);
  const isDark = () => document.documentElement.dataset.theme !== "light";
  let dk = isDark() ? 1 : 0; // 1 = dark mode (lamp on), 0 = light mode (plant out); eased on theme switches
  const shelf = document.querySelector(".side.r .parts");

  // a spot beside the figure for something `half` wide toward it and reaching `out` away from it: clear of the hands,
  // inside the visible card and clear of the parts list; on phones (no room for a gap) it tucks in behind the figure
  function besideFigure(half, out, upp) {
    const r = renderer.domElement.getBoundingClientRect(), mid = r.left + r.width / 2;
    let x = FIG_HALF + 8 + half;
    x = Math.min(x, (Math.min(r.right, card.getBoundingClientRect().right) - 6 - mid) * upp - out);
    const l = shelf && shelf.getBoundingClientRect();
    if (l && l.left > mid && l.bottom > r.bottom - 400 && l.top < r.bottom) x = Math.min(x, (l.left - 14 - mid) * upp - out);
    return x < FIG_HALF + 4 ? [Math.max(x, FIG_HALF - 6), -40] : [x, -30];
  }
  // Layout is read only when it changes (not every frame), so a theme switch never waits on the page's layout.
  let plantX = 0, plantZ = -30, bagX = 0, bagZ = -30, layoutDirty = true;
  const view = { x: 0, y: 0, w: 1, h: 1 }; // the canvas within .center, in px
  function measure(upp) {
    [plantX, plantZ] = besideFigure(PLANT_HALF, PLANT_OUT, upp); [bagX, bagZ] = besideFigure(BAG_HALF, BAG_OUT, upp);
    const r = renderer.domElement.getBoundingClientRect(), s0 = stage.getBoundingClientRect();
    Object.assign(view, { x: r.left - s0.left, y: r.top - s0.top, w: r.width, h: r.height });
    layoutDirty = false;
  }
  new ResizeObserver(() => { layoutDirty = true; }).observe(card);
  if (document.fonts) document.fonts.ready.then(() => { layoutDirty = true; });

  host.appendChild(renderer.domElement); host.classList.add("live");

  // ---- state ----
  let onFig = false, rowHot = null, pieceHot = null, touchOpen = false;
  let k = 0, yaw = 0, pitch = 0, tYaw = 0, tPitch = 0, sizeW = 0, sizeH = 0;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const apart = () => onFig || touchOpen || !!rowHot;

  function frame() {
    const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
    if (w !== sizeW || h !== sizeH) { sizeW = w; sizeH = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); layoutDirty = true; }
    // camera: assembled the figure sits low in the column; apart it pulls back to fit the lifted hair
    const ease = k * k * (3 - 2 * k);
    // assembled: feet near the bottom, figure scaled as if the canvas were the 640px column; apart: fit the lifted hair
    const scaleH = 146 * (h / (h - TOP_BLEED));
    const bottom = -76 - 24 * ease, viewH = scaleH * (1 + 0.36 * ease), cy = bottom + viewH / 2;
    const dist = viewH / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    if (layoutDirty) measure(scaleH / h);
    camera.position.set(0, cy + dist * 0.12, dist); camera.lookAt(0, cy, 0); // a little above, looking slightly down
  }

  function pieceAt(x, y) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(model, true).find((h) => h.object.visible && h.object.userData.piece);
    return hit ? hit.object.userData.piece : null;
  }

  function nearFig(x, y) { // the figure's on-screen box (exploded or not) plus a margin, so gaps between pieces don't snap it shut
    const box = new THREE.Box3().setFromObject(model), r = renderer.domElement.getBoundingClientRect();
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const cx of [box.min.x, box.max.x]) for (const cy of [box.min.y, box.max.y]) for (const cz of [box.min.z, box.max.z]) {
      const p = new THREE.Vector3(cx, cy, cz).project(camera);
      const sx = r.left + (p.x + 1) / 2 * r.width, sy = r.top + (1 - p.y) / 2 * r.height;
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
    return x > x0 - 30 && x < x1 + 30 && y > y0 - 30 && y < y1 + 30;
  }

  function syncRows() {
    const hot = rowHot || pieceHot;
    for (const r of rows) r.classList.toggle("on", r.dataset.row === hot);
    card.classList.toggle("apart", apart());
  }

  host.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const p = pieceAt(e.clientX, e.clientY);
    if (!onFig && p) onFig = true;
    else if (onFig && !nearFig(e.clientX, e.clientY)) onFig = false;
    pieceHot = onFig ? p : null;
    const r = host.getBoundingClientRect();
    tYaw = onFig ? ((e.clientX - r.left) / r.width - 0.5) * 0.9 : 0;
    tPitch = onFig ? ((e.clientY - r.top) / r.height - 0.5) * 0.25 : 0;
    syncRows();
  });
  host.addEventListener("pointerleave", () => { onFig = false; pieceHot = null; tYaw = tPitch = 0; syncRows(); });
  host.addEventListener("click", (e) => {
    if (e.pointerType === "mouse") return;
    const p = pieceAt(e.clientX, e.clientY);
    if (!touchOpen && !p) return;
    touchOpen = !touchOpen; pieceHot = null; tYaw = touchOpen ? 0.35 : 0; syncRows();
  });
  rows.forEach((r) => {
    r.addEventListener("pointerenter", () => { rowHot = r.dataset.row; tYaw = 0.3; syncRows(); });
    r.addEventListener("pointerleave", () => { rowHot = null; tYaw = 0; syncRows(); });
  });

  // the suitcase is a real link: a transparent <a> kept over it on screen (keyboard, middle-click and screen readers work)
  const corners = [...Array(8)].map(() => new THREE.Vector3()), tmp = new THREE.Vector3();
  const toStage = (p) => [view.x + (p.x + 1) / 2 * view.w, view.y + (1 - p.y) / 2 * view.h]; // projected point -> px in .center
  function placeTrip(d) {
    const on = d > 0.5 && !apart();
    trip.classList.toggle("on", on); if (!on) return;
    const b = new THREE.Box3().setFromObject(bag.children[0]);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, i = 0;
    for (const cx of [b.min.x, b.max.x]) for (const cy of [b.min.y, b.max.y]) for (const cz of [b.min.z, b.max.z]) {
      const [sx, sy] = toStage(corners[i++].set(cx, cy, cz).project(camera));
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
    Object.assign(trip.style, { left: `${x0 - 4}px`, top: `${y0 - 4}px`, width: `${x1 - x0 + 8}px`, height: `${y1 - y0 + 8}px` });
  }
  // the light switch sits on the "wall" behind the figure, to its left at about shoulder height (a little lower than a
  // real one, so it is easy to find), kept inside the middle column so it never lands on the text beside it
  let litShown = -1;
  function placeSwitch(d) {
    const on = d > 0.5 && !apart();
    toggle.classList.toggle("on", on);
    const [sx, sy] = toStage(tmp.set(-FIG_HALF - 16, FLOOR + 0.6 * (HEAD_TOP - FLOOR), -30).project(camera));
    toggle.style.left = `${Math.max(sx, 18)}px`; toggle.style.top = `${sy}px`;
    const shown = Math.round(lit * 50) / 50; // the plate catches the lamp's light
    if (shown !== litShown) { litShown = shown; toggle.style.setProperty("--lit", (0.5 + 0.5 * shown).toFixed(2)); }
  }

  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let last = performance.now();
  // Warm-up: three.js compiles shaders and uploads textures the first time something is drawn, which would land
  // on the first frame of a theme switch (whichever of lamp, plant or suitcase starts hidden). Do it now instead.
  for (const o of [lamp, plant, bag]) o.visible = true;
  renderer.compile(scene, camera);
  for (const o of [lamp, plant, bag]) o.traverse((m) => { if (m.isMesh) for (const mat of [].concat(m.material)) for (const t of [mat.map, mat.alphaMap]) if (t) renderer.initTexture(t); });

  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const a = still ? 1 : 1 - Math.exp(-dt * 7);
    k += ((apart() ? 1 : 0) - k) * a;
    yaw += (tYaw - yaw) * a; pitch += (tPitch - pitch) * a;
    const ease = k * k * (3 - 2 * k);
    fig.rotation.set(pitch, yaw + 0.12 * Math.sin(now / 1400) * ease, 0);
    const hot = rowHot || pieceHot;
    for (const P of pieces) {
      P.g.position.copy(P.off).multiplyScalar(ease);
      const target = hot && P.piece !== hot ? 0.22 : 1;
      P.fade += (target - P.fade) * a;
      P.g.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) { m.transparent = P.fade < 0.999 || m.map != null; m.opacity = P.fade; } });
    }
    frame(); // camera, and the plant's spot beside the figure
    // theme: blend the lighting, bring the lamp down and swap the plant for the suitcase
    // a fixed-length tween (not an exponential chase), so a switch has no slow start and no long tail
    const goal = isDark() ? 1 : 0;
    dk = still ? goal : goal > dk ? Math.min(goal, dk + dt / THEME_SECS) : Math.max(goal, dk - dt / THEME_SECS);
    const d = dk < 0.5 ? 4 * dk ** 3 : 1 - (-2 * dk + 2) ** 3 / 2; // ease in-out for the lights
    // the wall switch: a bulb comes on almost at once and dies away a little slower
    lit = still ? (lampOn ? 1 : 0) : lampOn ? Math.min(1, lit + dt / 0.12) : Math.max(0, lit - dt / 0.35);
    const L = d * lit, off = d * (1 - lit); // lamp light, and how much of the room is left to the moon
    lamp.position.set(0, LAMP_Y + 70 * ease + 200 * (1 - d), LAMP_Z); // rises out of frame for light mode, and clear of the lifted hair
    lamp.visible = d > 0.002;
    spot.position.copy(lamp.position); glow.position.copy(lamp.position).y += 3;
    spot.intensity = 12 * L; glow.intensity = 700 * L; halo.material.opacity = L; bulbMat.emissiveIntensity = 1.25 * L;
    // light mode is sunlit: a warm key from the upper left (the window), less flat studio fill, a cool rim behind
    scene.environmentIntensity = 0.72 - 0.56 * d - 0.08 * off;
    key.intensity = 1.75 - 1.3 * d - 0.1 * off; key.color.copy(sunny).lerp(warm, d).lerp(moon, off);
    amb.intensity = 0.2 + 0.1 * d - 0.2 * off; amb.color.copy(white).lerp(warm, d).lerp(moon, off);
    rim.intensity = 1.1 * (1 - d);
    // the outgoing piece shrinks away as the incoming one grows in, overlapping a little in the middle;
    // both ease in and out, with a small turn, so neither starts or stops with a jolt
    const grow = smooth((0.6 - dk) / 0.6), grownBag = smooth((dk - 0.4) / 0.6);
    plant.position.set(plantX + 24 * ease, FLOOR, plantZ); // steps aside with the hand when the figure comes apart (the camera pulls back too)
    plant.visible = grow > 0.002; plant.scale.setScalar(Math.max(grow, 0.001)); plant.rotation.y = 0.5 * (1 - grow);
    hop += ((bagHover ? 1 : 0) - hop) * (still ? 1 : 1 - Math.exp(-dt * 10));
    bag.position.set(bagX + 24 * ease, FLOOR, bagZ); bag.visible = grownBag > 0.002; bag.scale.setScalar(Math.max(grownBag, 0.001));
    bag.rotation.y = -0.5 * (1 - grownBag);
    bagBody.position.y = 3 * hop; bagBody.rotation.z = still ? 0 : -0.05 * hop * Math.sin(now / 90); // a little wiggle under the pointer
    renderer.render(scene, camera);
    if (trip) placeTrip(d);
    if (toggle) placeSwitch(d);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

main().catch((err) => console.warn("3D minifig unavailable, showing the still image", err));
