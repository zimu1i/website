// Minifig Muzi on the home page, as a real 3D model built from LDraw LEGO parts (see assets/lego/).
// Point at the figure to take it apart (it turns a little toward the mouse); point at a piece, or a row
// in the parts list, to highlight it. On touch screens a tap toggles it. If WebGL is unavailable the
// still image inside .fig stays visible. Dark mode hangs a small lamp over the figure and lights it from there;
// light mode swaps the lamp for a potted plant standing beside it.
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

async function main() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); const { key, amb } = studioLights(renderer, scene);
  const spot = new THREE.SpotLight(0xffdcb0, 0, 0, 0.62, 0.85, 0), glow = new THREE.PointLight(0xffc888, 0, 40, 1.2);
  scene.add(spot, spot.target, glow);
  const camera = new THREE.PerspectiveCamera(15, 1, 10, 3000);

  const loader = new LDrawLoader(); loader.setConditionalLineMaterial(THREE.LineBasicMaterial);
  const [model, face, decor] = await Promise.all([loader.loadAsync("assets/lego/muzi.mpd?v=3"), faceDecal(), loader.loadAsync("assets/lego/decor.mpd?v=3")]);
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
  scene.add(lamp, plant);
  spot.target.position.set(0, FLOOR + 40, 0);
  const warm = new THREE.Color(0xffc890), white = new THREE.Color(0xffffff);
  const isDark = () => document.documentElement.dataset.theme !== "light";
  let dk = isDark() ? 1 : 0; // 1 = dark mode (lamp on), 0 = light mode (plant out); eased on theme switches
  const shelf = document.querySelector(".side.r .parts");

  function placePlant(w, h, upp) { // beside the figure, clear of its hands, but inside the visible card and clear of the parts list
    const r = renderer.domElement.getBoundingClientRect(), mid = r.left + r.width / 2;
    let x = FIG_HALF + 8 + PLANT_HALF;
    x = Math.min(x, (Math.min(r.right, card.getBoundingClientRect().right) - 6 - mid) * upp - PLANT_OUT);
    const l = shelf && shelf.getBoundingClientRect();
    if (l && l.left > mid && l.bottom > r.bottom - 400 && l.top < r.bottom) x = Math.min(x, (l.left - 14 - mid) * upp - PLANT_OUT);
    // no room for a gap (phones): tuck it in behind the figure's side so it peeks out instead of being cut off
    if (x < FIG_HALF + 4) { plantX = Math.max(x, FIG_HALF - 6); plantZ = -40; } else { plantX = x; plantZ = -30; }
  }
  let plantX = 0, plantZ = -30;

  host.appendChild(renderer.domElement); host.classList.add("live");

  // ---- state ----
  let onFig = false, rowHot = null, pieceHot = null, touchOpen = false;
  let k = 0, yaw = 0, pitch = 0, tYaw = 0, tPitch = 0, sizeW = 0, sizeH = 0;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const apart = () => onFig || touchOpen || !!rowHot;

  function frame() {
    const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
    if (w !== sizeW || h !== sizeH) { sizeW = w; sizeH = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    // camera: assembled the figure sits low in the column; apart it pulls back to fit the lifted hair
    const ease = k * k * (3 - 2 * k);
    // assembled: feet near the bottom, figure scaled as if the canvas were the 640px column; apart: fit the lifted hair
    const scaleH = 146 * (h / (h - TOP_BLEED));
    const bottom = -76 - 24 * ease, viewH = scaleH * (1 + 0.36 * ease), cy = bottom + viewH / 2;
    const dist = viewH / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    placePlant(w, h, scaleH / h);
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

  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let last = performance.now();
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
    // theme: blend the lighting and swap lamp for plant
    dk += ((isDark() ? 1 : 0) - dk) * (still ? 1 : 1 - Math.exp(-dt * 4));
    const d = dk * dk * (3 - 2 * dk);
    lamp.position.set(0, LAMP_Y + 70 * ease + 200 * (1 - d), LAMP_Z); // rises out of frame for light mode, and clear of the lifted hair
    lamp.visible = d > 0.002;
    spot.position.copy(lamp.position); glow.position.copy(lamp.position).y += 3;
    spot.intensity = 12 * d; glow.intensity = 700 * d; halo.material.opacity = d; bulbMat.emissiveIntensity = 1.25 * d;
    scene.environmentIntensity = 1 - 0.84 * d;
    key.intensity = 1.3 - 0.85 * d; key.color.copy(white).lerp(warm, d);
    amb.intensity = 0.2 + 0.1 * d; amb.color.copy(white).lerp(warm, d);
    const p = 1 - d, grow = p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; // ease out with a small overshoot
    plant.position.set(plantX + 24 * ease, FLOOR, plantZ); // steps aside with the hand when the figure comes apart (the camera pulls back too)
    plant.visible = p > 0.002; plant.scale.setScalar(Math.max(grow, 0.001));
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

main().catch((err) => console.warn("3D minifig unavailable, showing the still image", err));
