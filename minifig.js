// Minifig Muzi on the home page, as a real 3D model built from LDraw LEGO parts (see assets/lego/).
// Point at the figure to take it apart (it turns a little toward the mouse); point at a piece, or a row
// in the parts list, to highlight it. On touch screens a tap toggles it. If WebGL is unavailable the
// still image inside .fig stays visible.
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
  scene.add(new THREE.AmbientLight(0xffffff, 0.2));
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
  const scene = new THREE.Scene(); studioLights(renderer, scene);
  const camera = new THREE.PerspectiveCamera(15, 1, 10, 3000);

  const loader = new LDrawLoader(); loader.setConditionalLineMaterial(THREE.LineBasicMaterial);
  const [model, face] = await Promise.all([loader.loadAsync("assets/lego/muzi.mpd?v=3"), faceDecal()]);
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
    frame();
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

main().catch((err) => console.warn("3D minifig unavailable, showing the still image", err));
