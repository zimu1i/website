// The travel page: a world map built like a LEGO mosaic. Every land cell is a stud; places I've been light up in
// yellow, places I want to go in blue. Edit PLACES to add a trip (lat/lon in degrees, south and west negative;
// `country` groups places under one label, and a place that is itself a country needs none).
const PLACES = [
  { name: "Vancouver", country: "Canada", lat: 49.28, lon: -123.12 },
  { name: "Toronto", country: "Canada", lat: 43.65, lon: -79.38 },
  { name: "Montréal", country: "Canada", lat: 45.5, lon: -73.57 },
  { name: "Quebec City", country: "Canada", lat: 46.81, lon: -71.21 },
  { name: "New Brunswick", country: "Canada", lat: 45.96, lon: -66.64 }, // Fredericton
  { name: "Nova Scotia", country: "Canada", lat: 44.65, lon: -63.57 }, // Halifax
  { name: "Prince Edward Island", country: "Canada", lat: 46.24, lon: -63.13 }, // Charlottetown
  { name: "New York", country: "USA", lat: 40.71, lon: -74.01 },
  { name: "Burlington", country: "USA", lat: 44.48, lon: -73.21 }, // Vermont
  { name: "Orlando", country: "USA", lat: 28.54, lon: -81.38 },
  { name: "Miami", country: "USA", lat: 25.76, lon: -80.19 },
  { name: "Beijing", country: "China", lat: 39.9, lon: 116.4 },
  { name: "Xi'an", country: "China", lat: 34.34, lon: 108.94 },
  { name: "Shanghai", country: "China", lat: 31.23, lon: 121.47 },
  { name: "Suzhou", country: "China", lat: 31.3, lon: 120.58 },
  { name: "Hangzhou", country: "China", lat: 30.27, lon: 120.16 },
  { name: "Nanjing", country: "China", lat: 32.06, lon: 118.8 },
  { name: "Yunnan", country: "China", lat: 25.04, lon: 102.71 }, // Kunming
  { name: "Guangzhou", country: "China", lat: 23.13, lon: 113.26 },
  { name: "Xinjiang", country: "China", lat: 43.83, lon: 87.62 }, // Ürümqi
  { name: "Hainan", country: "China", lat: 20.04, lon: 110.32 }, // Haikou
  { name: "Sichuan", country: "China", lat: 30.57, lon: 104.07 }, // Chengdu
  { name: "Hong Kong", lat: 22.32, lon: 114.17 },
  { name: "South Korea", lat: 37.57, lon: 126.98 }, // Seoul
  { name: "Japan", lat: 35.68, lon: 139.69 }, // Tokyo
  { name: "Netherlands", lat: 52.37, lon: 4.9 }, // Amsterdam
  { name: "Germany", lat: 52.52, lon: 13.4 }, // Berlin
  { name: "Belgium", lat: 50.85, lon: 4.35 }, // Brussels
  { name: "Luxembourg", lat: 49.61, lon: 6.13 },
  { name: "Paris", country: "France", lat: 48.86, lon: 2.35 },
  { name: "Toulouse", country: "France", lat: 43.6, lon: 1.44 },
  { name: "Egypt", lat: 30.04, lon: 31.24 }, // Cairo
  // on my list
  { name: "Iceland", wish: true, lat: 64.15, lon: -21.94 }, // Reykjavík
  { name: "Norway", wish: true, lat: 59.91, lon: 10.75 }, // Oslo
  { name: "Italy", wish: true, lat: 41.9, lon: 12.5 }, // Rome
  { name: "Türkiye", wish: true, lat: 41.01, lon: 28.98 }, // Istanbul
  { name: "Antarctica", wish: true, lat: -64.8, lon: -62.9 }, // Antarctic Peninsula
  { name: "Amazon Rainforest", wish: true, lat: -3.4, lon: -62.2 }, // Brazil
];

const groupOf = (p) => p.country || p.name;

// ---------- the lists under the map ----------
(function lists() {
  const been = PLACES.filter((p) => !p.wish), wish = PLACES.filter((p) => p.wish);
  const groups = new Map();
  for (const p of been) { if (!groups.has(groupOf(p))) groups.set(groupOf(p), []); groups.get(groupOf(p)).push(p); }
  document.getElementById("been-count").textContent = `${been.length} places · ${groups.size} countries and regions`;
  const row = (label, members) => {
    const li = document.createElement("li"); li.dataset.group = label;
    li.innerHTML = `<b>${label}</b>`;
    return li;
  };
  const ul = document.getElementById("been");
  for (const [label, members] of [...groups].sort((a, b) => b[1].length - a[1].length)) ul.appendChild(row(label, members));
  const wl = document.getElementById("wish");
  for (const p of wish) wl.appendChild(row(p.name, [p]));
})();

// ---------- the stud map ----------
(function map() {
  const canvas = document.getElementById("map"), tip = document.getElementById("tip");
  if (!canvas || typeof WORLDMAP === "undefined") return;
  const { cols, rows, latMax, latMin, data } = WORLDMAP;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let pins = [], labels = [], cell = 0, cssW = 0, cssH = 0, start = null, hot = null, raf = 0;

  function layout() {
    cssW = canvas.clientWidth; cell = cssW / cols; cssH = cell * rows;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.height = `${cssH}px`; canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    canvas.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
    pins = PLACES.map((p, i) => {
      const c = ((p.lon + 180) / 360) * cols - 0.5, r = ((latMax - p.lat) / (latMax - latMin)) * rows - 0.5;
      return { ...p, x: (c + 0.5) * cell, y: (r + 0.5) * cell, c, r, delay: 700 + c * 6, phase: i * 1.7 };
    });
    labels = cssW < 600 ? [] : placeLabels(); // phones: the map is too small for labels; tap a stud, or read the lists below
  }

  // one label per country, at the closest free spot that avoids other labels and pins, preferring open sea
  function placeLabels() {
    const ctx = canvas.getContext("2d"), fs = Math.max(10, Math.min(12.5, cell * 1.45)), font = getComputedStyle(document.body).fontFamily;
    ctx.font = `500 ${fs}px ${font}`;
    const groups = new Map();
    for (const p of pins) { if (!groups.has(groupOf(p))) groups.set(groupOf(p), []); groups.get(groupOf(p)).push(p); }
    const boxes = [], pinBoxes = pins.map((p) => ({ x: p.x - cell * 1.4, y: p.y - cell * 1.4, w: cell * 2.8, h: cell * 2.8 }));
    const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    const landIn = (b) => {
      let n = 0;
      for (let r = Math.max(0, Math.floor(b.y / cell)); r < Math.min(rows, Math.ceil((b.y + b.h) / cell)); r++)
        for (let c = Math.max(0, Math.floor(b.x / cell)); c < Math.min(cols, Math.ceil((b.x + b.w) / cell)); c++) if (data[r][c] !== "0") n++;
      return n;
    };
    return [...groups.entries()].sort((a, b) => b[1].length - a[1].length).map(([name, members]) => {
      const ax = members.reduce((s, m) => s + m.x, 0) / members.length, ay = members.reduce((s, m) => s + m.y, 0) / members.length;
      const text = members.length > 1 ? `${name} · ${members.length}` : name;
      const w = ctx.measureText(text).width + 14, h = fs + 9;
      let best = null;
      for (let y = 0; y <= cssH - h; y += 4) for (let x = 0; x <= cssW - w; x += 4) {
        const b = { x, y, w, h };
        const dist = Math.hypot(Math.max(b.x - ax, 0, ax - (b.x + w)), Math.max(b.y - ay, 0, ay - (b.y + h)));
        if (dist < cell * 1.8) continue;
        let cost = dist + landIn(b) * 0.5;
        for (const o of boxes) cost += overlap(b, o) * 50;
        for (const o of pinBoxes) cost += overlap(b, o) * 20;
        if (!best || cost < best.cost) best = { ...b, cost };
      }
      boxes.push(best);
      return { name, text, members, box: best, ax, ay, fs, font, wish: members.every((m) => m.wish), delay: Math.max(...members.map((m) => m.delay)) + 200 };
    });
  }

  const grow = (t, delay) => { const p = Math.min(1, Math.max(0, (t - delay) / 420)); return 1 - (1 - p) ** 3; };

  function draw(now) {
    if (start === null) start = now;
    const t = reduced ? Infinity : now - start, ctx = canvas.getContext("2d"), css = getComputedStyle(document.documentElement);
    const land = css.getPropertyValue("--stud").trim(), rim = css.getPropertyValue("--stud-rim").trim();
    const yellow = css.getPropertyValue("--yellow").trim(), blue = css.getPropertyValue("--blue").trim();
    const fg = css.getPropertyValue("--fg").trim(), bg = css.getPropertyValue("--bg").trim();
    ctx.clearRect(0, 0, cssW, cssH);

    // land studs: a disc with a lighter rim on the upper left, like a stud catching the light
    const rad = cell * 0.36;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (+data[r][c] < 4) continue;
      const g = grow(t, c * 6 + (r % 3) * 30); if (g <= 0) continue;
      const x = (c + 0.5) * cell, y = (r + 0.5) * cell;
      ctx.fillStyle = land; ctx.beginPath(); ctx.arc(x, y, rad * g, 0, Math.PI * 2); ctx.fill();
      if (cell > 5) { ctx.strokeStyle = rim; ctx.lineWidth = Math.max(0.8, cell * 0.08); ctx.beginPath(); ctx.arc(x, y, rad * g * 0.82, Math.PI * 0.95, Math.PI * 1.75); ctx.stroke(); }
    }

    // places: a bright stud with a soft halo; the hovered one (or its country) pulses
    for (const p of pins) {
      const g = grow(t, p.delay); if (g <= 0) continue;
      const on = hot && (hot === p || hot === groupOf(p));
      const tw = reduced ? 1 : 0.85 + 0.15 * Math.sin(now / 700 + p.phase);
      ctx.fillStyle = p.wish ? blue : yellow;
      ctx.globalAlpha = (on ? 0.35 : 0.18) * g * tw; ctx.beginPath(); ctx.arc(p.x, p.y, cell * (on ? 2.2 : 1.5) * g, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = g; ctx.beginPath(); ctx.arc(p.x, p.y, cell * (on ? 0.62 : 0.48) * g, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = Math.max(0.8, cell * 0.09);
      ctx.beginPath(); ctx.arc(p.x, p.y, cell * 0.32 * g, Math.PI * 0.95, Math.PI * 1.75); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // labels with a dotted leader line to their country
    ctx.textBaseline = "middle";
    for (const l of labels) {
      const g = grow(t, l.delay); if (g <= 0) continue;
      const { box: b } = l, on = hot && (hot === l.name || l.members.includes(hot));
      const ex = Math.max(b.x, Math.min(b.x + b.w, l.ax)), ey = Math.max(b.y, Math.min(b.y + b.h, l.ay));
      const len = Math.hypot(ex - l.ax, ey - l.ay) || 1, off = Math.min(len, cell * 1.4);
      ctx.globalAlpha = (on ? 0.9 : 0.5) * g; ctx.strokeStyle = l.wish ? blue : yellow; ctx.lineWidth = 1; ctx.setLineDash([1.5, 3]);
      ctx.beginPath(); ctx.moveTo(l.ax + ((ex - l.ax) / len) * off, l.ay + ((ey - l.ay) / len) * off); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
      // just the name, with a halo in the page colour so it stays readable over the studs
      ctx.globalAlpha = g; ctx.font = `500 ${l.fs}px ${l.font}`; ctx.lineJoin = "round";
      ctx.strokeStyle = bg; ctx.lineWidth = 3.5; ctx.strokeText(l.text, b.x + 7, b.y + b.h / 2 + 0.5);
      ctx.fillStyle = on ? (l.wish ? blue : yellow) : l.wish ? blue : fg; ctx.fillText(l.text, b.x + 7, b.y + b.h / 2 + 0.5);
    }
    ctx.globalAlpha = 1;
    raf = reduced && !hot ? 0 : requestAnimationFrame(draw);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };

  // hover a stud for its name; hover a row in the lists to light up its places
  const point = (e) => {
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, bd = cell * 2.2;
    for (const p of pins) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } }
    hot = best;
    if (best) { tip.textContent = best.country ? `${best.name}, ${best.country}` : best.name; tip.style.left = `${best.x}px`; tip.style.top = `${best.y}px`; tip.classList.add("on"); tip.classList.toggle("wish", !!best.wish); }
    else tip.classList.remove("on");
    kick();
  };
  canvas.addEventListener("pointermove", point);
  canvas.addEventListener("pointerdown", point); // taps on phones
  canvas.addEventListener("pointerleave", () => { hot = null; tip.classList.remove("on"); kick(); });
  document.querySelectorAll(".places li").forEach((li) => {
    li.addEventListener("pointerenter", () => { hot = li.dataset.group; kick(); });
    li.addEventListener("pointerleave", () => { hot = null; kick(); });
  });

  let rw = 0;
  new ResizeObserver(() => { if (canvas.clientWidth !== rw) { rw = canvas.clientWidth; layout(); kick(); } }).observe(canvas);
  new MutationObserver(kick).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  document.fonts && document.fonts.ready.then(() => { layout(); kick(); });
})();
