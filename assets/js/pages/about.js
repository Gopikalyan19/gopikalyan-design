// About page (about.html). Runs after site.js, so $, $$ and reduce are available.
// ---------- Shiro: scattered photo board (place, fly in, drift with the mouse, drag) ----------
(() => {
  const box = document.getElementById('shScatter');
  if (!box) return;
  const figs = [...box.querySelectorAll('.sh-ph')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  // Spots as [left, top, width], all as fractions of the board's width. Index 0 is the big photo.
  const DESK = [[.39,.04,.22],[.09,.02,.13],[.69,0,.14],[.81,.20,.13],[.04,.25,.15],[.22,.37,.12],[.64,.35,.10],[.45,.45,.12],[.87,.03,.11],[.02,.50,.12]];
  const MOB  = [[.18,.40,.64],[.02,0,.32],[.56,.05,.40],[.54,1.36,.42],[.04,1.40,.40],[.06,1.74,.40],[.56,2.10,.34],[.08,2.38,.36],[.52,2.80,.40],[.10,2.86,.34]];
  const DEPTH = [.5, 1.4, 1, 1.8, 1.2, .9, 1.6, 1.1, 1.5, .8];
  const spot = (i, mob) => { const T = mob ? MOB : DESK, s = T[i % T.length]; return [s[0], s[1] + Math.floor(i / T.length) * (mob ? 2.5 : .72), s[2]]; };
  box.classList.add('js');

  function layout() {
    const W = box.clientWidth, mob = W < 700, set = (f, k, v) => f.style.setProperty(k, v + 'px');
    let H = 0;
    const boxes = figs.map((f, i) => {
      const [x, y, w] = spot(i, mob), img = f.querySelector('img');
      const r = (img.naturalHeight || img.getAttribute('height') || 1) / (img.naturalWidth || img.getAttribute('width') || 1);
      set(f, '--x', x * W); set(f, '--y', y * W); set(f, '--w', w * W);
      H = Math.max(H, y * W + w * W * r + 24);
      return [x * W + w * W / 2, y * W + w * W * r / 2];
    });
    box.style.setProperty('--h', Math.ceil(H) + 'px');
    // entrance: each photo starts pulled toward the middle of the board
    boxes.forEach(([cx, cy], i) => { set(figs[i], '--ix', (W / 2 - cx) * .7); set(figs[i], '--iy', (H / 2 - cy) * .7); });
  }
  layout();
  figs.forEach((f, i) => {
    f.style.setProperty('--d', (i * .09).toFixed(2) + 's');
    const img = f.querySelector('img');
    img.draggable = false;
    if (!img.complete) img.addEventListener('load', layout, { once: true });
  });
  new ResizeObserver(layout).observe(box);

  const goLive = () => box.classList.add('sh-on');
  if (reduce) { box.classList.add('sh-on', 'sh-live'); }
  else {
    new IntersectionObserver((es, io) => es.forEach(e => {
      if (!e.isIntersecting) return;
      goLive(); io.disconnect();
      setTimeout(() => box.classList.add('sh-live'), 1000 + figs.length * 90);
    }), { threshold: .2 }).observe(box);
  }

  let top = figs.length;
  // gentle parallax: photos drift against the mouse, the far ones more
  if (fine && !reduce) {
    const sec = box.closest('section') || box;
    sec.addEventListener('pointermove', e => {
      if (!box.classList.contains('sh-live')) return;
      const r = box.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width - .5, my = (e.clientY - r.top) / r.height - .5;
      figs.forEach((f, i) => { const d = DEPTH[i % DEPTH.length] * 18; f.style.setProperty('--px', (-mx * d).toFixed(1) + 'px'); f.style.setProperty('--py', (-my * d).toFixed(1) + 'px'); });
    });
    sec.addEventListener('pointerleave', () => figs.forEach(f => { f.style.setProperty('--px', '0px'); f.style.setProperty('--py', '0px'); }));
  }
  // drag with a mouse or pen; a tap on touch just brings the photo to the front
  figs.forEach(f => {
    let sx, sy, ox = 0, oy = 0;
    f.addEventListener('pointerdown', e => {
      f.style.setProperty('--z', ++top);
      if (e.pointerType === 'touch' || e.button !== 0) return;
      e.preventDefault();
      f.setPointerCapture(e.pointerId); f.classList.add('drag');
      sx = e.clientX - ox; sy = e.clientY - oy;
    });
    f.addEventListener('pointermove', e => {
      if (!f.classList.contains('drag')) return;
      ox = e.clientX - sx; oy = e.clientY - sy;
      f.style.setProperty('--dx', ox + 'px'); f.style.setProperty('--dy', oy + 'px');
    });
    const end = () => f.classList.remove('drag');
    f.addEventListener('pointerup', end); f.addEventListener('pointercancel', end);
  });
})();

const EASE = 'cubic-bezier(.16,1,.3,1)';
const jit = k => ((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1;   // stable pseudo-random 0..1

// ---------- Hero: croppable portrait frame + tilt toward the cursor ----------
const portrait = $('#portrait'), pWrap = $('#portraitWrap'), dims = $('#dims'), hello = $('#hello');
const cropLabel = $('#cropLabel'), cropReset = $('#cropReset');
// crop insets as fractions of the photo (top, right, bottom, left); MIN is the smallest crop allowed
const crop = { t: 0, r: 0, b: 0, l: 0 }, MIN = .25;
function applyCrop() {
  const W = portrait.offsetWidth, H = portrait.offsetHeight;
  for (const k of 'trbl') pWrap.style.setProperty('--c' + k, (crop[k] * (k === 't' || k === 'b' ? H : W)).toFixed(1) + 'px');
  dims.textContent = `${Math.round(W * (1 - crop.l - crop.r))} × ${Math.round(H * (1 - crop.t - crop.b))}`;
  const cropped = Object.values(crop).some(v => v > .002);
  pWrap.classList.toggle('cropped', cropped);
  cropLabel.textContent = cropped ? 'Crop — gopi.jpg' : 'Frame — gopi.jpg';
}
new ResizeObserver(applyCrop).observe(portrait);

let drag = null;   // { mode, x, y, start }
function startDrag(e, mode) {
  e.preventDefault(); e.stopPropagation();
  drag = { mode, x: e.clientX, y: e.clientY, start: { ...crop }, el: e.currentTarget };
  try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
  pWrap.classList.remove('crop-anim'); pWrap.classList.add('cropping');
  if (mode !== 'move') e.currentTarget.classList.add('on');
}
function moveDrag(e) {
  if (!drag) return;
  const dx = (e.clientX - drag.x) / portrait.offsetWidth, dy = (e.clientY - drag.y) / portrait.offsetHeight, s = drag.start;
  if (drag.mode === 'move') {
    // slide the crop window, keeping its size, inside the photo
    const w = 1 - s.l - s.r, h = 1 - s.t - s.b;
    crop.l = clamp(s.l + dx, 0, 1 - w); crop.r = 1 - w - crop.l;
    crop.t = clamp(s.t + dy, 0, 1 - h); crop.b = 1 - h - crop.t;
  } else {
    const m = drag.mode;
    if (m.includes('n')) crop.t = clamp(s.t + dy, 0, 1 - MIN - s.b);
    if (m.includes('s')) crop.b = clamp(s.b - dy, 0, 1 - MIN - s.t);
    if (m.includes('w')) crop.l = clamp(s.l + dx, 0, 1 - MIN - s.r);
    if (m.includes('e')) crop.r = clamp(s.r - dx, 0, 1 - MIN - s.l);
  }
  applyCrop();
}
function endDrag() {
  if (!drag) return;
  drag.el.classList.remove('on'); drag = null;
  pWrap.classList.remove('cropping');
}
$$('.crop-frame .handle').forEach(h => {
  h.addEventListener('pointerdown', e => startDrag(e, h.dataset.h));
  h.addEventListener('pointermove', moveDrag);
  h.addEventListener('pointerup', endDrag); h.addEventListener('pointercancel', endDrag);
});
// moving the crop is mouse/pen only, so a finger on the photo still scrolls the page on phones
portrait.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' && e.button === 0 && pWrap.classList.contains('cropped')) startDrag(e, 'move'); });
portrait.addEventListener('pointermove', moveDrag);
portrait.addEventListener('pointerup', endDrag); portrait.addEventListener('pointercancel', endDrag);
function resetCrop() {
  pWrap.classList.add('crop-anim');
  Object.assign(crop, { t: 0, r: 0, b: 0, l: 0 }); applyCrop();
  setTimeout(() => pWrap.classList.remove('crop-anim'), 650);
}
portrait.addEventListener('dblclick', resetCrop);
cropReset.addEventListener('click', resetCrop);

let tx = 0, ty = 0;
ticks.push(() => {
  // hero tilt: follows the cursor, but settles flat while you're cropping so the handles stay under the pointer
  const hr = hello.getBoundingClientRect();
  if (hr.bottom > 0) {
    const still = drag || pWrap.matches(':hover');
    tx += ((still ? 0 : mx / innerWidth - .5) - tx) * .07; ty += ((still ? 0 : my / innerHeight - .5) - ty) * .07;
    pWrap.style.transform = `rotateY(${tx * 10}deg) rotateX(${ty * -8}deg)`;
  }
});

// ---------- What I do: doodles <-> underlined phrases light each other up ----------
// Hover a phrase and dashed connectors run to its doodles (like prototype links in a design tool).
// The lines are re-placed every frame while lit, so they stay attached as the doodles move.
const doodles = $$('.doodle'), phrases = $$('.phr'), wdSec = $('#whatido');
const wdWrap = $('#whatido .reveal'), WD_NS = 'http://www.w3.org/2000/svg';
const wdSvg = document.createElementNS(WD_NS, 'svg');
wdSvg.setAttribute('class', 'wd-links'); wdSvg.setAttribute('aria-hidden', 'true');
wdWrap.classList.add('relative', 'isolate'); wdWrap.prepend(wdSvg);
const wide = () => innerWidth >= 768;
const keysOf = p => p.dataset.k.split(',');
let wdSig = '', wdLinks = [];

// which phrase -> doodle pairs a state draws; the same pairs never redraw (no restarted animations)
const pairsFor = (keys, from) => !keys.length || !wide() ? [] :
  (from ? [from] : phrases.filter(p => keysOf(p).some(k => keys.includes(k))))
    .flatMap(p => doodles.filter(d => keys.includes(d.dataset.k) && keysOf(p).includes(d.dataset.k)).map(d => [p, d]));
let wdPairSig = '';
function buildLinks(keys, from) {
  const pairs = pairsFor(keys, from), sig = pairs.map(([p, d]) => phrases.indexOf(p) + d.dataset.k).join();
  if (sig === wdPairSig) return;
  wdPairSig = sig; wdSvg.replaceChildren(); wdLinks = [];
  pairs.forEach(([p, d], n) => {
    const path = document.createElementNS(WD_NS, 'path'), c1 = document.createElementNS(WD_NS, 'circle'), c2 = document.createElementNS(WD_NS, 'circle');
    path.style.animationDelay = n * 70 + 'ms'; [c1, c2].forEach(c => { c.setAttribute('r', 3); c.style.animationDelay = n * 70 + 120 + 'ms'; });
    wdSvg.append(path, c1, c2);
    wdLinks.push({ p, icon: d.querySelector('svg'), path, c1, c2 });
  });
  placeLinks();
}
const wdStmt = $('#whatStatement'), wdRange = document.createRange();
function placeLinks() {
  if (!wdLinks.length) return;
  const W = wdWrap.getBoundingClientRect();
  wdRange.selectNodeContents(wdStmt);
  const boxes = [...wdRange.getClientRects()].filter(r => r.width > 1);
  wdLinks.forEach(({ p, icon, path, c1, c2 }) => {
    const ic = icon.getBoundingClientRect(), left = ic.left + ic.width / 2 < W.left + W.width / 2, cy = ic.top + ic.height / 2;
    const rects = [...p.getClientRects()].filter(r => r.width > 2);
    if (!rects.length) return;
    const edge = r => left ? -r.left : r.right;                       // the line fragment nearest the doodle's side
    const pr = rects.reduce((a, r) => (edge(r) > edge(a) + 4 || (Math.abs(edge(r) - edge(a)) <= 4 && Math.abs(r.top - cy) < Math.abs(a.top - cy))) ? r : a);
    // start past the end of that text line, so the connector never runs through other words
    const mid = pr.top + pr.height / 2, row = boxes.filter(b => mid > b.top && mid < b.bottom);
    const lx = left ? Math.min(pr.left, ...row.map(b => b.left)) : Math.max(pr.right, ...row.map(b => b.right));
    const x1 = (left ? lx - 10 : lx + 10) - W.left, y1 = pr.top + pr.height * .62 - W.top;
    const x2 = (left ? ic.right + 8 : ic.left - 8) - W.left, y2 = cy - W.top, mx = (x1 + x2) / 2;
    path.setAttribute('d', `M${x1.toFixed(1)} ${y1.toFixed(1)} C${mx.toFixed(1)} ${y1.toFixed(1)} ${mx.toFixed(1)} ${y2.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
    c1.setAttribute('cx', x1.toFixed(1)); c1.setAttribute('cy', y1.toFixed(1));
    c2.setAttribute('cx', x2.toFixed(1)); c2.setAttribute('cy', y2.toFixed(1));
  });
}
function lightUp(keys, from) {
  const sig = keys.join() + '|' + (from ? phrases.indexOf(from) : '');
  if (sig === wdSig) return;                                          // same state: don't restart anything
  wdSig = sig;
  doodles.forEach(d => d.classList.toggle('lit', keys.includes(d.dataset.k)));
  phrases.forEach(p => p.classList.toggle('lit', keysOf(p).some(k => keys.includes(k))));
  buildLinks(keys, from);
}
// a short grace period on leave, so crossing a line break inside a phrase (or doodle -> phrase) doesn't flicker
let wdOff = 0, wdTouched = false, wdTour = [];
const enter = (keys, from) => { clearTimeout(wdOff); if (!wdTouched) { wdTouched = true; wdTour.forEach(clearTimeout); } lightUp(keys, from); };
const leave = () => { clearTimeout(wdOff); wdOff = setTimeout(() => lightUp([]), 320); };
doodles.forEach(d => {
  d.addEventListener('pointerenter', () => enter([d.dataset.k]));
  d.addEventListener('pointerleave', leave);
  d.addEventListener('focus', () => enter([d.dataset.k]));
  d.addEventListener('blur', leave);
  d.addEventListener('click', () => { const open = !d.classList.contains('open'); doodles.forEach(x => x.classList.remove('open')); d.classList.toggle('open', open); });
});
phrases.forEach(p => {
  p.addEventListener('pointerenter', () => enter(keysOf(p), p));
  p.addEventListener('pointerleave', leave);
});
addEventListener('resize', () => { const s = wdSig; wdSig = ''; if (s && s[0] !== '|') { const [k, i] = s.split('|'); lightUp(k ? k.split(',') : [], i ? phrases[+i] : null); } });

// doodles lean a few px toward the cursor, eased every frame (uses `translate`, so the layout offsets stay)
const wdIcons = doodles.map(d => ({ s: d.querySelector('svg'), x: 0, y: 0, tx: 0, ty: 0 }));
if (fine && !reduce) {
  wdSec.addEventListener('pointermove', e => wdIcons.forEach(o => {
    const r = o.s.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2 - o.x), dy = e.clientY - (r.top + r.height / 2 - o.y);
    const k = Math.min(1, 240 / (Math.hypot(dx, dy) + 1)) * .04;
    o.tx = clamp(dx * k, -5, 5); o.ty = clamp(dy * k, -5, 5);
  }));
  wdSec.addEventListener('pointerleave', () => wdIcons.forEach(o => { o.tx = 0; o.ty = 0; }));
}
ticks.push(() => {
  const r = wdSec.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return;
  wdIcons.forEach(o => {
    const nx = o.x + (o.tx - o.x) * .12, ny = o.y + (o.ty - o.y) * .12;
    if (Math.abs(nx - o.x) + Math.abs(ny - o.y) > .01) { o.x = nx; o.y = ny; o.s.style.translate = `${nx.toFixed(2)}px ${ny.toFixed(2)}px`; }
  });
  placeLinks();
});

// one short tour the first time the section is on screen; any hover or focus stops it for good
if (!reduce && 'IntersectionObserver' in window) {
  const order = ['research', 'interviews', 'journeys', 'interfaces', 'systems', 'identity'];
  const io = new IntersectionObserver(([en]) => {
    if (!en.isIntersecting) return;
    io.disconnect();
    if (wdTouched) return;
    wdTour = order.map((k, i) => setTimeout(() => lightUp([k]), 1400 + i * 1000));
    wdTour.push(setTimeout(() => lightUp([]), 1400 + order.length * 1000));
  }, { threshold: .6 });
  io.observe(wdWrap);
}
// ---------- Proof of work: live GitHub contributions, isometric + interactive ----------
const GITHUB_USER = 'Gopikalyan19'; // GitHub username
const FIRST_YEAR = 2024;            // oldest year tab
const API = (u, y) => `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(u)}?y=${y}`;
const isoSvg = $('#isoSvg'), isoBox = $('#iso'), isoTip = $('#isoTip'), ghStatus = $('#ghStatus'), yearsEl = $('#years');
const NS = 'http://www.w3.org/2000/svg';
const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fmt = (d, o) => d.toLocaleDateString('en-US', o || { month: 'short', day: 'numeric' });
const today = new Date(); today.setHours(0, 0, 0, 0);
const THIS_YEAR = today.getFullYear();

// palette: the page's accent blue as a 5-step scale (GitHub's levels); faces shaded for depth; focus = ink
const LV = ['#e3e6ee', '#bccdff', '#7fa2ff', '#2f6bff', '#1638b8'];
const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
let COL, FUT, HL;
// light and dark palettes: empty days and future days follow the page, the focus colour is always the opposite of the page
function setPalette() {
  const dark = document.documentElement.dataset.theme === 'dark';
  const lv = dark ? ['#262a33', ...LV.slice(1)] : LV;
  COL = lv.map(c => [c, shade(c, .86), shade(c, .72)]);
  FUT = dark ? ['#1b1d22', '#17191d', '#141619'] : ['#eef0f4', '#e5e8ee', '#dde1e8'];   // days that haven't happened yet
  HL = dark ? ['#f2f2f2', '#cfcfcf', '#b0b0b0'] : ['#3a3a3a', '#1f1f1f', '#111111'];
}
setPalette();
addEventListener('themechange', () => { setPalette(); if (typeof cubes !== 'undefined') cubes.forEach(drawCube); });

// one calendar year as a Sunday-aligned grid; counts + levels straight from GitHub
function buildDays(year, json) {
  const byDate = new Map((json ? json.contributions : []).map(c => [c.date, c]));
  const jan1 = new Date(year, 0, 1), g0 = new Date(year, 0, 1 - jan1.getDay());
  const days = [];
  for (let i = 0; ; i++) {
    const d = new Date(g0); d.setDate(g0.getDate() + i);
    if (d.getFullYear() > year) break;
    if (d.getFullYear() < year) continue;
    const c = byDate.get(key(d)), future = d > today;
    days.push({ date: d, w: Math.floor(i / 7), dow: d.getDay(), future, count: future || !c ? 0 : c.count, lv: future || !c ? 0 : c.level });
  }
  return days;
}

// stats keep day indices so they can light up their days on the chart (future days are always at the end)
function stats(year, days, json) {
  const past = days.filter(d => !d.future);
  const total = json ? (json.total[year] ?? past.reduce((s, d) => s + d.count, 0)) : 0;
  let bi = 0; past.forEach((d, i) => { if (d.count > past[bi].count) bi = i; });
  let longest = { n: 0, a: 0, b: -1 }, run = 0;
  past.forEach((d, i) => { run = d.count ? run + 1 : 0; if (run > longest.n) longest = { n: run, a: i - run + 1, b: i }; });
  let cur = null;
  if (year === THIS_YEAR) {
    let i = past.length - 1; if (i >= 0 && !past[i].count) i--;      // still alive if today is empty
    let n = 0; while (i - n >= 0 && past[i - n].count) n++;
    cur = { n, a: i - n + 1, b: i };
  }
  const sorted = past.map(d => d.count).sort((x, y) => x - y);
  return { total, bi, busiest: past[bi], longest, cur, sorted, pastN: past.length };
}

function rollTo(el, n) {
  const from = +el.dataset.v || 0, t0 = performance.now(); el.dataset.v = n;
  if (reduce) return el.textContent = n.toLocaleString('en-US');
  (function step(now) {
    const t = clamp((now - t0) / 900);
    el.textContent = Math.round(from + (n - from) * ease(t)).toLocaleString('en-US');
    if (t < 1) requestAnimationFrame(step);
  })(t0);
}
function showStats(year, st, days) {
  const range = r => r && r.n ? `${fmt(days[r.a].date)} — ${fmt(days[r.b].date)}` : '—';
  $('#ghHead').textContent = `${st.total.toLocaleString('en-US')} contributions in ${year}`;
  $('#stTotalL').textContent = `TOTAL IN ${year}`;
  rollTo($('#stTotal'), st.total); $('#stTotalR').textContent = `Jan 1 — ${year === THIS_YEAR ? fmt(today) : 'Dec 31'}, ${year}`;
  rollTo($('#stBusy'), st.busiest ? st.busiest.count : 0); $('#stBusyR').textContent = st.busiest && st.busiest.count ? fmt(st.busiest.date) : '—';
  rollTo($('#stLong'), st.longest.n); $('#stLongR').textContent = range(st.longest);
  rollTo($('#stCur'), st.cur ? st.cur.n : 0);
  $('#stCurR').textContent = st.cur ? (st.cur.n ? range(st.cur) : 'Starts today') : 'Past year';
}

// ---- isometric projection ----
const S = 10, C = .866, HMAX = 70;
const ang = 0;
let GW = 53;
function proj(x, y, z) {
  const ca = Math.cos(ang), sa = Math.sin(ang), dx = x - GW / 2, dy = y - 3.5;
  const u = dx * ca - dy * sa, v = dx * sa + dy * ca;
  return `${((u - v) * S * C).toFixed(1)},${((u + v) * S * .5 - z).toFixed(1)}`;
}
// the two side faces that face the viewer (+ their shade)
const FACES = [[1, 0, (x0, x1, y0, y1) => [x1, y0, x1, y1]], [-1, 0, (x0, x1, y0, y1) => [x0, y1, x0, y0]],
               [0, 1, (x0, x1, y0, y1) => [x1, y1, x0, y1]], [0, -1, (x0, x1, y0, y1) => [x0, y0, x1, y0]]];
let VIS = [];
function updateFaces() {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  VIS = FACES.map(([nx, ny, f]) => { const nu = nx * ca - ny * sa, nv = nx * sa + ny * ca; return { f, facing: nu + nv, light: nu - nv < 0 }; })
             .sort((a, b) => b.facing - a.facing).slice(0, 2);
}
function fitView() {                                                 // viewBox that fits the whole grid
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of [[0, 0], [GW, 0], [0, 7], [GW, 7]]) for (const z of [0, HMAX]) {
    const [px, py] = proj(x, y, z).split(',').map(Number);
    x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
  }
  isoSvg.setAttribute('viewBox', `${x0 - 6} ${y0 - 10} ${x1 - x0 + 12} ${y1 - y0 + 20}`);
}

let cubes = [], days = [], st = null, isoSeen = false, growT0 = 0;
let hoverI = -1, pinI = -1, focusSet = null, statOn = null, curYear = THIS_YEAR;
const lit = i => i === hoverI || i === pinI || (focusSet && focusSet.has(i));
function drawCube(c) {
  const on = lit(c.i), col = on ? HL : c.d.future ? FUT : COL[c.d.lv], h = c.h + (on ? 6 : 0);
  const gp = .09, x0 = c.d.w + gp, x1 = c.d.w + 1 - gp, y0 = c.d.dow + gp, y1 = c.d.dow + 1 - gp;
  c.t.setAttribute('points', `${proj(x0, y0, h)} ${proj(x1, y0, h)} ${proj(x1, y1, h)} ${proj(x0, y1, h)}`);
  VIS.forEach((v, k) => {
    const [ax, ay, bx, by] = v.f(x0, x1, y0, y1), poly = k ? c.s2 : c.s1;
    poly.setAttribute('points', `${proj(ax, ay, h)} ${proj(bx, by, h)} ${proj(bx, by, 0)} ${proj(ax, ay, 0)}`);
    poly.setAttribute('fill', v.light ? col[1] : col[2]);
  });
  c.t.setAttribute('fill', col[0]);
  c.g.classList.toggle('on', on);
}
function sortCubes() {                                               // painter's order: back to front
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const depth = c => { const dx = c.d.w + .5 - GW / 2, dy = c.d.dow + .5 - 3.5; return (dx * ca - dy * sa) + (dx * sa + dy * ca); };
  [...cubes].sort((a, b) => depth(a) - depth(b)).forEach(c => isoSvg.appendChild(c.g));
}

function renderIso(newDays, max) {
  days = newDays; hoverI = -1; pinI = -1; focusSet = null; statOn = null; closePin(true); isoTip.style.opacity = 0;
  isoSvg.replaceChildren(); isoSvg.classList.remove('dim');
  GW = days[days.length - 1].w + 1;
  cubes = days.map((d, i) => {
    const g = document.createElementNS(NS, 'g'), s1 = document.createElementNS(NS, 'polygon'),
          s2 = document.createElementNS(NS, 'polygon'), t = document.createElementNS(NS, 'polygon');
    g.append(s1, s2, t); g.dataset.i = i;
    return { i, d, g, s1, s2, t, H: d.count && max ? 3 + d.count / max * HMAX : 1.2, h: 0 };
  });
  updateFaces(); fitView(); sortCubes();
  cubes.forEach(c => { c.h = reduce ? c.H : 0; drawCube(c); });
  if (isoSeen) { growT0 = performance.now(); kick(); }
}

// growth loop; sleeps when nothing moves
let looping = false;
function kick() { if (!looping) { looping = true; requestAnimationFrame(loop); } }
function loop(now) {
  let busy = false;
  if (growT0 && !reduce) cubes.forEach(c => {
    const t = clamp((now - growT0 - (c.d.w + c.d.dow) * 12) / 850);
    if (t < 1) busy = true;
    c.h = c.H * (1 - Math.pow(1 - t, 3));
  });
  cubes.forEach(drawCube);
  if (hoverI >= 0) placeTip(hoverI);
  if (busy) requestAnimationFrame(loop); else { looping = false; growT0 = 0; }
}
new IntersectionObserver((es, o) => {
  if (!es[0].isIntersecting) return;
  isoSeen = true; o.disconnect();
  if (!reduce) { growT0 = performance.now(); kick(); }
}, { threshold: .25 }).observe(isoSvg);

// ---- interactions ----
function redraw(...is) { is.forEach(i => i >= 0 && cubes[i] && drawCube(cubes[i])); }
function placeTip(i) {
  const c = cubes[i], tr = c.t.getBoundingClientRect(), br = isoBox.getBoundingClientRect();
  isoTip.style.transform = `translate(${tr.left + tr.width / 2 - br.left}px, ${tr.top - br.top - 10}px) translate(-50%, -100%)`;
}
function hover(i) {
  const prev = hoverI; hoverI = i; redraw(prev, i);
  if (i < 0 || !cubes[i] || cubes[i].d.future) { isoTip.style.opacity = 0; return; }
  const n = cubes[i].d.count;
  isoTip.textContent = `${n ? n + ' contribution' + (n > 1 ? 's' : '') : 'No contributions'} · ${fmt(cubes[i].d.date, { weekday: 'short', month: 'short', day: 'numeric' })}`;
  placeTip(i); isoTip.style.opacity = 1;
}

isoSvg.addEventListener('click', e => { const g = e.target.closest('g'); if (g) openPin(+g.dataset.i); });
isoSvg.addEventListener('pointerover', e => { const g = e.target.closest('g'); if (g) hover(+g.dataset.i); });
isoSvg.addEventListener('pointerleave', () => hover(-1));

// hover a stat (tap on touch screens) -> its days light up, everything else steps back
function statFocus(el) {
  if (!st) return;
  const r = { busy: st.busiest && st.busiest.count ? { a: st.bi, b: st.bi } : null, long: st.longest.n ? st.longest : null,
              cur: st.cur && st.cur.n ? st.cur : null }[el.dataset.hl];
  focusSet = new Set();
  if (el.dataset.hl === 'total') days.forEach((d, i) => d.count && focusSet.add(i));
  else if (r) for (let i = r.a; i <= r.b; i++) focusSet.add(i);
  statOn = el; isoSvg.classList.add('dim'); cubes.forEach(drawCube);
}
function statClear() { statOn = null; focusSet = null; isoSvg.classList.remove('dim'); cubes.forEach(drawCube); }
$$('#iso .stat').forEach(el => {
  el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') statFocus(el); });
  el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') statClear(); });
  // a tap toggles it and it stays lit (a finger "leaves" the moment it lifts)
  el.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') statOn === el ? statClear() : statFocus(el); });
});

// click a day -> pinned card (arrow keys move it, Esc closes)
const pin = $('#pin');
function openPin(i) {
  const lastPast = days.findLastIndex(d => !d.future);
  i = clamp(i, 0, lastPast); const prev = pinI; pinI = i; redraw(prev, i);
  const d = days[i], n = d.count;
  const below = st ? st.sorted.filter(c => c < n).length : 0, pct = st && st.pastN ? Math.round(below / st.pastN * 100) : 0;
  $('#pinDate').textContent = fmt(d.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase();
  $('#pinCount').textContent = n;
  $('#pinRank').textContent = !n ? 'A rest day.' : i === st.bi ? `The busiest day of ${curYear}.` : `Busier than ${pct}% of days in ${curYear}.`;
  $('#pinLink').href = `https://github.com/${encodeURIComponent(GITHUB_USER)}?tab=overview&from=${key(d.date)}&to=${key(d.date)}`;
  pin.hidden = false;
}
function closePin(silent) { const prev = pinI; pinI = -1; pin.hidden = true; if (!silent) redraw(prev); }
$('#pinClose').addEventListener('click', () => { closePin(); isoSvg.focus(); });
isoSvg.addEventListener('keydown', e => {
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
  if (step) { e.preventDefault(); openPin((pinI < 0 ? days.findLastIndex(d => !d.future) : pinI) + (pinI < 0 ? 0 : step)); }
  else if (e.key === 'Escape') closePin();
  else if (e.key === 'Enter' && hoverI >= 0) openPin(hoverI);
});

// ---- data loading + year tabs ----
const cache = {};
async function load(year) {
  if (!cache[year]) cache[year] = fetch(API(GITHUB_USER, year)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  return cache[year].catch(e => { delete cache[year]; throw e; });
}
function setStatus(html) { ghStatus.innerHTML = html; }
async function showYear(year) {
  curYear = year;
  $$('#years button').forEach(b => b.setAttribute('aria-selected', +b.dataset.y === year));
  if (!GITHUB_USER) {
    const d = buildDays(year, null); st = stats(year, d, null);
    renderIso(d, 0); showStats(year, st, d);
    return setStatus('ADD YOUR GITHUB USERNAME — <code class="normal-case">GITHUB_USER</code> IN ABOUT.HTML');
  }
  setStatus('LOADING GITHUB…'); isoSvg.style.opacity = .4;
  try {
    const json = await load(year);
    if (curYear !== year) return;                                    // user already picked another year
    const d = buildDays(year, json); st = stats(year, d, json);
    renderIso(d, st.busiest ? st.busiest.count : 0); showStats(year, st, d);
    setStatus(`LIVE FROM GITHUB · <a class="underline underline-offset-4 hover:text-ink" href="https://github.com/${encodeURIComponent(GITHUB_USER)}" target="_blank" rel="noopener">@${GITHUB_USER} ↗</a>`);
  } catch (e) {
    setStatus('COULDN’T REACH GITHUB — <button type="button" class="underline underline-offset-4 hover:text-ink" id="ghRetry">TRY AGAIN</button>');
    $('#ghRetry').addEventListener('click', () => showYear(year));
  } finally { isoSvg.style.opacity = 1; }
}
for (let y = THIS_YEAR; y >= FIRST_YEAR; y--) {
  const b = document.createElement('button');
  b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.y = y; b.textContent = y;
  b.className = 'px-4 py-2 rounded-[8px] font-mono text-[13px] transition-colors duration-300 hover:bg-line aria-selected:bg-sel aria-selected:text-white';
  b.addEventListener('click', () => showYear(y));
  yearsEl.appendChild(b);
}
showYear(THIS_YEAR);

// ---------- Off the clock: Spotify "Listening to…" deck ----------
// Paste Spotify song links (in Spotify: ⋯ → Share → Copy song link) + the artist.
// The song title and cover art load automatically from Spotify.
const SONGS = [
  { url: 'https://open.spotify.com/track/7JJmb5XwzOO8jgpou264Ml', artist: 'Shawn Mendes' },             // There's Nothing Holdin' Me Back
  { url: 'https://open.spotify.com/track/2QfznFotJNZmnIEYFdzE5T', artist: 'GIVĒON' },                   // Heartbreak Anniversary
  { url: 'https://open.spotify.com/track/7BKLCZ1jbUBVqRi2FVlTVw', artist: 'The Chainsmokers, Halsey' }, // Closer
  { url: 'https://open.spotify.com/track/3hUxzQpSfdDqwM3ZTFQY0K', artist: 'Taylor Swift' },             // august
  { url: 'https://open.spotify.com/track/1u8c2t2Cy7UBoG4ArRcF5g', artist: 'Taylor Swift' },             // Blank Space
  { url: 'https://open.spotify.com/track/5p7ujcrUXASCNwRaWNHR1C', artist: 'Halsey' },                   // Without Me
  { url: 'https://open.spotify.com/track/1HYzRuWjmS9LXCkdVHi25K', artist: 'CHANYEOL, Punch' },          // Stay With Me
  { url: 'https://open.spotify.com/track/4FQ7KCbiI6X5ozBKEZrUFZ', artist: 'ZeroZoneZone' },             // Linen Breeze
  { url: 'https://open.spotify.com/track/364dI1bYnvamSnBJ8JcNzN', artist: 'Justin Bieber, Quavo' },     // Intentions
  { url: 'https://open.spotify.com/track/1C2MHvFmeoFpExBtWOiQ4Z', artist: 'M. S. Subbulakshmi' },       // Sri Venkateshwara Suprabhatham
  { url: 'https://open.spotify.com/track/1vcDRUNZbGIH1PSDiIZqDu', artist: 'M. S. Subbulakshmi, Radha Viswanathan' }, // Bhaja Govindam
  { url: 'https://open.spotify.com/track/1rLkzFZdokhx6Wcs80uvnw', artist: 'BTS' },                      // Dimple
  { url: 'https://open.spotify.com/track/5MTGPkmiUuud9NkA0sl2nI', artist: 'BTS' },                      // Magic Shop
  { url: 'https://open.spotify.com/track/3wQnyXNFXNUEOBt1pb4urq', artist: 'BTS' },                      // I Need U
  { url: 'https://open.spotify.com/track/6wH3AP7b01vpzKYRJhreMy', artist: 'BTS' },                      // Black Swan
  // add more: { url: 'https://open.spotify.com/track/…', artist: '…' },
];
const deck = $('#deck'), songTip = $('#songTip'), player = $('#player'), playerFrame = $('#playerFrame');
const trackId = u => (String(u).match(/track\/([A-Za-z0-9]+)/) || [])[1];
let songs = [], order = [], hovered = -1, spin = 0;

async function loadSongs() {
  if (!SONGS.length) {
    songs = Array.from({ length: 8 }, (_, i) => ({ placeholder: true, title: `Song ${i + 1}`, artist: 'Add a Spotify link' }));
    $('#songHint').innerHTML = 'ADD YOUR SPOTIFY LINKS — <code class="normal-case">SONGS</code> IN ABOUT.HTML';
  } else {
    songs = await Promise.all(SONGS.map(async s => {
      const base = { ...s, id: trackId(s.url), artist: s.artist || '' };
      try {
        const r = await fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent(s.url));
        if (!r.ok) throw 0;
        const j = await r.json();
        return { ...base, title: j.title, cover: j.thumbnail_url };
      } catch (e) { return { ...base, title: 'Spotify track' }; }
    }));
    $('#songHint').textContent = `${songs.length} TRACKS · ${matchMedia('(hover: none)').matches ? 'TAP' : 'CLICK'} A COVER TO PLAY`;
  }
  build();
}

function build() {
  deck.querySelectorAll('.song').forEach(e => e.remove());
  songs.forEach((s, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'song absolute left-0 top-0 rounded-[10px] overflow-hidden';
    b.setAttribute('role', 'listitem'); b.setAttribute('aria-label', `${s.title}${s.artist ? ' by ' + s.artist : ''}${s.placeholder ? '' : ', play'}`);
    b.style.cssText = `background:${s.cover ? '#ddd' : `linear-gradient(135deg, hsl(${220 + i * 9} 12% ${88 - i * 4}%), hsl(${220 + i * 9} 10% ${70 - i * 4}%))`};
      box-shadow:0 18px 34px -18px rgba(0,0,0,.45);transition:transform .7s cubic-bezier(.16,1,.3,1), box-shadow .4s ease`;
    if (s.cover) b.innerHTML = `<img src="${s.cover}" alt="" class="w-full h-full object-cover pointer-events-none" draggable="false">`;
    else b.innerHTML = `<span class="absolute left-3 bottom-3 font-mono text-[11px] uppercase text-ink/60">${s.title}</span>`;
    const on = () => { hovered = i; layout(); }, off = () => { if (hovered === i) { hovered = -1; layout(); } };
    b.addEventListener('pointerenter', on); b.addEventListener('pointerleave', off);
    b.addEventListener('focus', on); b.addEventListener('blur', off);
    b.addEventListener('click', () => playSong(i));
    deck.appendChild(b); s.el = b;
  });
  order = songs.map((_, i) => i);
  layout();
}

// fanned stack: left cover on top; hovered cover lifts, its neighbours slide apart
function layout() {
  const W = deck.clientWidth, n = songs.length; if (!n) return;
  const size = clamp(W * .2, 120, 250), step = n > 1 ? Math.min(size * (n <= 5 ? .82 : .6), (W - size * 1.3) / (n - 1)) : 0;   // fewer songs -> show more of each cover
  deck.style.height = size * 1.32 + 'px';
  const x0 = (W - (size + step * (n - 1))) / 2, hs = hovered >= 0 ? order.indexOf(hovered) : -1;
  order.forEach((si, slot) => {
    const el = songs[si].el, hov = si === hovered;
    const x = x0 + slot * step + (hs >= 0 && slot !== hs ? (slot < hs ? -1 : 1) * size * .14 : 0);
    const y = size * .24 - (hov ? size * .22 : 0);
    songs[si].x = x; songs[si].y = y;
    el.style.width = el.style.height = size + 'px';
    el.style.transform = `translate(${x}px, ${y}px) rotate(${hov ? 0 : (slot % 2 ? 1.2 : -1.2)}deg) scale(${hov ? 1.05 : 1})`;
    el.style.zIndex = hov ? 50 : n - slot;
    el.style.boxShadow = hov ? '0 30px 50px -20px rgba(0,0,0,.55)' : '0 18px 34px -18px rgba(0,0,0,.45)';
  });
  if (hovered >= 0) {
    const s = songs[hovered];
    $('#tipArtist').textContent = s.artist; $('#tipTitle').textContent = s.title;
    songTip.style.transform = `translate(${Math.min(s.x + size * .55, W - 220)}px, ${s.y + size * .08}px)`;
    songTip.style.opacity = 1;
  } else songTip.style.opacity = 0;
}

function playSong(i) {
  const s = songs[i];
  if (s.placeholder || !s.id) return;
  playerFrame.src = `https://open.spotify.com/embed/track/${s.id}?utm_source=generator`;
  $('#playerOpen').href = `https://open.spotify.com/track/${s.id}`;
  player.hidden = false;
}
$('#playerClose').addEventListener('click', () => { player.hidden = true; playerFrame.removeAttribute('src'); });

// Refresh: shuffle the stack (covers glide to their new spots)
$('#shuffleBtn').addEventListener('click', () => {
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  spin += 360; $('#shuffleIco').style.transform = `rotate(${spin}deg)`;
  hovered = -1; layout();
});
new ResizeObserver(layout).observe(deck);
loadSongs();

// ---------- Tools, tech & tongues: explorable node map + index / detail panel ----------
// Edit everything here. level: 1 learning · 2 occasional · 3 regular · 4 daily. sure:false = dashed "still learning" branch.
const MAP_GROUPS = [
  { id: 'design', n: 1, label: 'Design Tools', shape: 'square', hub: [250, 170], from: 115, to: 325, r: 128, color: '#111', ink: '#fff',
    note: 'Where ideas become screens.', desc: 'The tools I design in, from first wireframe to final hand-off. Figma is home; the Adobe suite covers imagery, vectors and layout.' },
  { id: 'dev', n: 2, label: 'Development', shape: 'triangle', hub: [668, 250], from: -82, to: 98, r: 140, color: '#2f6bff', ink: '#fff',
    note: 'Enough code to build what I design.', desc: 'I design with the browser in mind and build when it helps: prototypes, portfolio pieces and small products. This site is hand-built.' },
  { id: 'lang', n: 3, label: 'Languages', shape: 'circle', hub: [300, 455], from: 75, to: 215, r: 118, color: '#efe6d2', ink: '#111',
    note: 'Languages I can flirt in.', desc: 'Learning languages is user research for the brain: new scripts, new rules, new ways of seeing the same idea.' },
];
const MAP_ITEMS = [
  // design
  { id: 'figma', g: 'design', label: 'Figma', sub: 'Daily driver · UI, systems, prototypes', level: 4, glyph: 'Fg', url: 'https://www.figma.com',
    rel: ['sketch', 'xd', 'tailwind', 'react'], spec: 'Components · Auto layout · Variables',
    desc: 'My home base. Interfaces, design systems and prototypes all live here, built with components and auto layout so hand-off stays clean.' },
  { id: 'sketch', g: 'design', label: 'Sketch', sub: 'Interface design', level: 3, glyph: 'Sk', url: 'https://www.sketch.com',
    rel: ['figma', 'xd'], spec: 'Symbols · Artboards', desc: 'Where I learned interface design. Still handy for symbol-based UI work and older team files.' },
  { id: 'photoshop', g: 'design', label: 'Photoshop', sub: 'Image editing · retouching', level: 3, glyph: 'Ps', url: 'https://www.adobe.com/products/photoshop.html',
    rel: ['illustrator', 'indesign'], spec: 'Layers · Masks · Retouch', desc: 'Cleaning up product shots, compositing visuals and building realistic mock-ups.' },
  { id: 'xd', g: 'design', label: 'XD', sub: 'Wireframes · click-throughs', level: 2, glyph: 'Xd', url: 'https://helpx.adobe.com/xd/get-started.html',
    rel: ['figma', 'sketch'], spec: 'Repeat grid · Prototype', desc: 'Quick wireframes and click-through prototypes when a team already works in Adobe.' },
  { id: 'illustrator', g: 'design', label: 'Illustrator', sub: 'Icons · vector art', level: 3, glyph: 'Ai', url: 'https://www.adobe.com/products/illustrator.html',
    rel: ['photoshop', 'indesign', 'figma'], spec: 'Pen tool · Vectors', desc: 'Icons, logos and illustration: anything that needs a precise pen tool.' },
  { id: 'indesign', g: 'design', label: 'InDesign', sub: 'Layouts · decks & print', level: 2, glyph: 'Id', url: 'https://www.adobe.com/products/indesign.html',
    rel: ['illustrator', 'photoshop'], spec: 'Grids · Type', desc: 'Long-form layouts: case-study decks, print pieces and type-heavy documents.' },
  // development
  { id: 'html', g: 'dev', label: 'HTML', sub: 'Semantic markup', level: 4, glyph: 'Ht', url: 'https://developer.mozilla.org/docs/Web/HTML',
    rel: ['tailwind', 'react'], code: '<button class="cta">\n  Add to cart\n</button>', desc: 'Semantic, accessible markup: the foundation of everything I build in the browser.' },
  { id: 'tailwind', g: 'dev', label: 'Tailwind CSS', sub: 'Utility-first styling · this site', level: 4, glyph: 'Tw', url: 'https://tailwindcss.com',
    rel: ['html', 'figma', 'react'], code: '<a class="px-4 py-2\n  rounded-full bg-ink\n  text-paper">Hi</a>', desc: 'Utility-first styling that maps neatly onto design tokens. This very portfolio is built with it.' },
  { id: 'react', g: 'dev', label: 'React', sub: 'Component UIs', level: 3, glyph: 'Re', url: 'https://react.dev',
    rel: ['nextjs', 'typescript', 'tailwind'], code: 'const Card = ({ title }) =>\n  <article>{title}</article>;', desc: 'Component-based interfaces. I think in components in Figma and in code.' },
  { id: 'nextjs', g: 'dev', label: 'Next.js', sub: 'React framework · routing', level: 3, glyph: 'Nx', url: 'https://nextjs.org',
    rel: ['react', 'typescript', 'node'], code: 'export default function Page() {\n  return <Home />;\n}', desc: 'React with routing and rendering built in, for sites that need to be fast and easy to find.' },
  { id: 'typescript', g: 'dev', label: 'TypeScript', sub: 'Typed JavaScript', level: 3, glyph: 'Ts', url: 'https://www.typescriptlang.org',
    rel: ['react', 'nextjs', 'node'], code: "type Step = 'listen'\n  | 'define' | 'design';", desc: 'Typed JavaScript that catches mistakes before users do.' },
  { id: 'node', g: 'dev', label: 'Node.js', sub: 'APIs · tooling', level: 2, glyph: 'No', url: 'https://nodejs.org',
    rel: ['nextjs', 'mysql', 'typescript'], code: "app.get('/api/brief',\n  (req, res) => res.json(ok));", desc: 'Small APIs, scripts and build tooling around the front end.' },
  { id: 'python', g: 'dev', label: 'Python', sub: 'Scripting · data', level: 2, glyph: 'Py', url: 'https://www.python.org',
    rel: ['mysql'], code: 'themes = cluster(notes)\nprint(themes[:3])', desc: 'Scripting and quick data work, like clustering research notes.' },
  { id: 'mysql', g: 'dev', label: 'MySQL', sub: 'Relational data', level: 2, glyph: 'Sq', url: 'https://www.mysql.com',
    rel: ['node', 'python'], code: 'SELECT theme, COUNT(*)\nFROM notes\nGROUP BY theme;', desc: 'Querying and shaping the data that interfaces display.' },
  // languages
  { id: 'korean', g: 'lang', label: '한국어 · Korean', sub: 'Intermediate', level: 3, glyph: '한', rel: ['thai', 'chinese'],
    hello: ['안녕하세요', 'annyeonghaseyo · hello'], desc: 'Everyday conversation and comfortable with Hangul. Still practising, always learning.' },
  { id: 'thai', g: 'lang', label: 'ภาษาไทย · Thai', sub: 'Beginner', level: 1, glyph: 'ไ', sure: false, rel: ['korean', 'chinese'],
    hello: ['สวัสดีครับ', 'sawasdee khrap · hello'], desc: 'Greetings, ordering food and a lot of smiling.' },
  { id: 'chinese', g: 'lang', label: '中文 · Chinese', sub: 'Beginner', level: 1, glyph: '中', sure: false, rel: ['korean', 'thai'],
    hello: ['你好', 'nǐ hǎo · hello'], desc: 'Basic phrases and a growing set of characters.' },
];
const LEVELS = ['', 'Learning', 'Occasional', 'Regular', 'Daily'];
const ME = { id: 'me', type: 'me', label: 'Gopi Kalyan', sub: 'UI/UX DESIGNER', pos: [450, 292] };

const mapSvg = $('#map'), mapPanel = $('#mapPanel'), mapSide = $('#mapSide'), poster = $('#poster'), sample = $('#sample');
const SVGNS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, text) => {
  const e = document.createElementNS(SVGNS, tag);
  Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
  if (text != null) e.textContent = text;
  return e;
};
function marker(shape, s, stroke) {
  const a = { fill: '#fff', stroke, 'stroke-width': 1.4, class: 'mk' };
  if (shape === 'square') return el('rect', { ...a, x: -s, y: -s, width: 2 * s, height: 2 * s });
  if (shape === 'circle') return el('circle', { ...a, r: s });
  if (shape === 'triangle') return el('polygon', { ...a, points: `0,${-s * 1.2} ${s * 1.05},${s * .8} ${-s * 1.05},${s * .8}` });
  const pts = []; for (let k = 0; k < 6; k++) { const t = Math.PI / 6 + k * Math.PI / 3; pts.push(`${s * Math.cos(t)},${s * Math.sin(t)}`); }
  return el('polygon', { ...a, points: pts.join(' ') });
}
function starburst(r) {
  const pts = []; for (let k = 0; k < 24; k++) { const t = k * Math.PI / 12, rr = k % 2 ? r * .66 : r; pts.push(`${rr * Math.cos(t)},${rr * Math.sin(t)}`); }
  return el('polygon', { points: pts.join(' '), fill: '#2f6bff' });
}
const GROUP = Object.fromEntries(MAP_GROUPS.map(g => [g.id, g]));
const SHAPE_ICON = { hex: '<polygon points="6,1 10.5,3.5 10.5,8.5 6,11 1.5,8.5 1.5,3.5"/>', square: '<rect x="2" y="2" width="8" height="8"/>', triangle: '<polygon points="6,1.5 10.5,10 1.5,10"/>', circle: '<circle cx="6" cy="6" r="4.5"/>' };
const icon = shape => `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true">${SHAPE_ICON[shape]}</svg>`;

// ---- nodes (with overview positions) ----
const nodes = {};
nodes.me = { ...ME, ov: ME.pos };
MAP_GROUPS.forEach(G => {
  nodes[G.id] = { id: G.id, type: 'hub', g: G.id, label: G.label, ov: G.hub, G };
  const items = MAP_ITEMS.filter(it => it.g === G.id);
  items.forEach((it, i) => {
    const t = (G.from + (G.to - G.from) * (items.length > 1 ? i / (items.length - 1) : .5)) * Math.PI / 180;
    nodes[it.id] = { ...it, type: 'item', sure: it.sure !== false, idx: i + 1, count: items.length,
      ov: [G.hub[0] + G.r * Math.cos(t), G.hub[1] + G.r * Math.sin(t)] };
  });
});
// ---- edges: overview tree + cross-links (only shown when focused) ----
const edges = [], edgeKey = new Set();
const addEdge = (a, b, kind) => { const k = [a, b].sort().join('|'); if (edgeKey.has(k)) return; edgeKey.add(k); edges.push({ a, b, kind }); };
MAP_GROUPS.forEach(G => addEdge('me', G.id, 'tree'));
MAP_ITEMS.forEach(it => addEdge(it.g, it.id, 'tree'));
MAP_ITEMS.forEach(it => (it.rel || []).forEach(r => addEdge(it.id, r, 'rel')));
const neighbours = id => {
  const n = nodes[id];
  if (n.type === 'hub') return MAP_ITEMS.filter(it => it.g === id).map(it => it.id);
  return [n.g, ...(n.rel || [])];
};

// ---- build SVG ----
const gEdges = el('g'), gNodes = el('g');
mapSvg.append(gEdges, gNodes);
edges.forEach(e => { e.line = el('line', { class: 'edge' + (e.kind === 'tree' && nodes[e.b].sure === false ? ' learn' : '') }); gEdges.append(e.line); });
Object.values(nodes).forEach((n, k) => {
  const g = el('g', { class: `mnode ${n.type}`, 'data-id': n.id, tabindex: 0, role: 'button', 'aria-label': n.type === 'me' ? 'Back to the full map' : `${n.label}: show details` });
  const pop = el('g', { class: 'pop', style: `--d:${n.type === 'me' ? 0 : n.type === 'hub' ? .3 + k * .02 : .55 + k * .025}s` });
  if (n.type === 'me') pop.append(starburst(12));
  else if (n.type === 'hub') pop.append(marker('hex', 10, '#111'), el('text', { y: 3.6, 'text-anchor': 'middle', class: 'mnum' }, n.G.n));
  else pop.append(marker(GROUP[n.g].shape, 6.5, n.sure ? '#111' : '#a3a3a3'));
  n.t1 = el('text', { class: n.type === 'item' ? 'mlabel' + (n.sure ? '' : ' learn') : 'mhub' }, n.label);
  n.t2 = el('text', { class: 'msub' }, n.type === 'me' ? n.sub : n.type === 'item' ? n.sub.toUpperCase() : n.G.note.toUpperCase());
  pop.append(n.t1, n.t2);
  g.append(pop); gNodes.append(g);
  Object.assign(n, { el: g, x: n.ov[0], y: n.ov[1], o: 1, s: 1 });
});

// ---- layouts ----
let focusId = null;
const FOCUS_AT = [470, 285], ME_AT = [130, 560];
function targets() {
  const T = {};
  Object.values(nodes).forEach(n => T[n.id] = { x: n.ov[0], y: n.ov[1], o: 1, s: 1 });
  if (!focusId) return T;
  Object.values(nodes).forEach(n => T[n.id] = { x: n.ov[0] * .9 + 45, y: n.ov[1] * .9 + 30, o: 0, s: .6 });
  const nb = neighbours(focusId), R = 190, a0 = -168, a1 = 118;
  T[focusId] = { x: FOCUS_AT[0], y: FOCUS_AT[1], o: 1, s: 1.45 };
  nb.forEach((id, i) => {
    const a = (a0 + (a1 - a0) * (nb.length > 1 ? i / (nb.length - 1) : .5)) * Math.PI / 180;
    T[id] = { x: FOCUS_AT[0] + R * Math.cos(a), y: FOCUS_AT[1] + R * .82 * Math.sin(a), o: 1, s: 1, a };
  });
  T.me = { x: ME_AT[0], y: ME_AT[1], o: 1, s: 1 };
  return T;
}
function edgeStyle(e) {                          // [opacity, dasharray]
  if (!focusId) return e.kind === 'tree' ? [1, e.line.classList.contains('learn') ? '4 4' : ''] : [0, ''];
  const F = nodes[focusId], touches = e.a === focusId || e.b === focusId;
  if (touches) return [1, e.kind === 'tree' ? '5 5' : '1.5 6'];
  const homeHub = F.type === 'item' ? F.g : focusId;
  if ((e.a === 'me' && e.b === homeHub) || (e.b === 'me' && e.a === homeHub)) return [1, ''];      // the way back to me
  return [0, ''];
}
// label placement: away from the node it hangs off, so lines never cross text
function placeLabels() {
  Object.values(nodes).forEach(n => {
    let ang = null;
    if (focusId && n.id === focusId) ang = null;
    else if (focusId && n.id !== 'me' && neighbours(focusId).includes(n.id)) ang = Math.atan2(n.ty - FOCUS_AT[1], n.tx - FOCUS_AT[0]);
    else if (!focusId && n.type === 'item') ang = Math.atan2(n.ov[1] - nodes[n.g].ov[1], n.ov[0] - nodes[n.g].ov[0]);
    const big = focusId === n.id;
    n.t1.setAttribute('class', (n.type === 'item' ? 'mlabel' + (n.sure ? '' : ' learn') : 'mhub') + (big ? ' mtitle' : ''));
    const showSub = big || n.type === 'me' || (n.g === 'lang' && n.type === 'item');
    n.t2.style.display = showSub ? '' : 'none';
    if (ang == null) {                           // below the marker
      if (n.type === 'hub' && !big) {            // hubs: label beside the hexagon
        const right = n.ov[0] > ME.pos[0];
        [n.t1].forEach(t => { t.setAttribute('x', right ? 16 : -16); t.setAttribute('y', -14); t.setAttribute('text-anchor', right ? 'start' : 'end'); });
        n.t2.style.display = 'none';
        return;
      }
      const k = big ? 1 / 1.45 : 1;              // keep text size steady when the node is scaled up
      n.t1.setAttribute('x', 0); n.t1.setAttribute('y', (big ? 34 : 30) * k); n.t1.setAttribute('text-anchor', 'middle');
      n.t2.setAttribute('x', 0); n.t2.setAttribute('y', (big ? 50 : 44) * k); n.t2.setAttribute('text-anchor', 'middle');
      n.t1.style.fontSize = big ? `${16 * k}px` : ''; n.t2.style.fontSize = big ? `${9 * k}px` : '';
      return;
    }
    n.t1.style.fontSize = n.t2.style.fontSize = '';
    const cx = Math.cos(ang), sy = Math.sin(ang), anchor = cx > .35 ? 'start' : cx < -.35 ? 'end' : 'middle';
    const tx = anchor === 'middle' ? 0 : cx * 14 * (n.type === 'hub' ? 1.4 : 1), ty = anchor === 'middle' ? (sy > 0 ? 23 : -14) : sy * 10 + 4;
    [[n.t1, 0], [n.t2, 12]].forEach(([t, dy]) => { t.setAttribute('x', tx); t.setAttribute('y', ty + dy); t.setAttribute('text-anchor', anchor); });
  });
}

// ---- animation: everything tweens to its target; edges follow their nodes ----
let animatingMap = false;
function applyTargets() {
  const T = targets();
  Object.values(nodes).forEach(n => Object.assign(n, { tx: T[n.id].x, ty: T[n.id].y, to: T[n.id].o, ts: T[n.id].s }));
  edges.forEach(e => { const [o, d] = edgeStyle(e); e.to = o; e.line.style.strokeDasharray = d; });
  Object.values(nodes).forEach(n => { n.el.classList.toggle('focused', n.id === focusId); n.el.style.pointerEvents = n.to ? '' : 'none'; });
  placeLabels();
  if (!animatingMap) { animatingMap = true; requestAnimationFrame(stepMap); }
}
function stepMap() {
  let moving = false;
  const k = reduce ? 1 : .14;
  Object.values(nodes).forEach(n => {
    ['x', 'y', 'o', 's'].forEach(p => { const d = n['t' + p] - n[p]; if (Math.abs(d) > .002) { n[p] += d * k; moving = true; } else n[p] = n['t' + p]; });
    n.el.setAttribute('transform', `translate(${n.x.toFixed(1)} ${n.y.toFixed(1)}) scale(${n.s.toFixed(3)})`);
    n.el.style.opacity = n.o.toFixed(3);
  });
  edges.forEach(e => {
    const A = nodes[e.a], B = nodes[e.b];
    e.o = e.o == null ? e.to : e.o + (e.to - e.o) * (reduce ? 1 : .16);
    if (Math.abs(e.to - e.o) > .003) moving = true;
    e.line.setAttribute('x1', A.x); e.line.setAttribute('y1', A.y); e.line.setAttribute('x2', B.x); e.line.setAttribute('y2', B.y);
    e.line.style.opacity = (e.o * Math.min(A.o, B.o)).toFixed(3);
  });
  if (moving) requestAnimationFrame(stepMap); else animatingMap = false;
}

// ---- panel: index (overview) or detail card (focused) ----
const dots = l => '●'.repeat(l) + '○'.repeat(4 - l);
function renderIndex() {
  mapPanel.innerHTML = MAP_GROUPS.map((G, gi) => {
    const items = MAP_ITEMS.filter(it => it.g === G.id);
    return `<div class="mgrp" data-g="${G.id}">
      <button type="button" class="mhead w-full flex items-center justify-between gap-3 py-3 border-b border-dashed border-line" aria-expanded="${gi === 0}">
        <span class="flex items-center gap-2.5">${icon(G.shape)}<span class="font-mono text-[11px] uppercase tracking-[.04em]">${G.label}</span>
          <span class="font-mono text-[11px] text-mute">(${String(items.length).padStart(2, '0')})</span></span>
        <span class="mtoggle font-mono text-[14px] leading-none" aria-hidden="true">${gi === 0 ? '−' : '+'}</span>
      </button>
      <div class="mbody" ${gi === 0 ? '' : 'hidden'}>
        <p class="pt-3 pb-1 flex gap-3 text-[12px] text-mute"><span class="font-mono">i.</span>${G.note}</p>
        <ul class="pb-3">${items.map(it => `
          <li class="mitem flex items-start gap-3 py-1.5 rounded-[6px] -mx-2 px-2 cursor-pointer transition-colors" data-id="${it.id}" role="button" tabindex="0">
            <span class="mdot mt-[7px] w-1.5 h-1.5 rounded-full shrink-0 ${it.sure === false ? 'border border-[#a3a3a3]' : 'bg-ink'}"></span>
            <span class="flex-1"><span class="block text-[14px] leading-tight ${it.sure === false ? 'text-mute' : ''}">${it.label}</span>
              <span class="block font-mono text-[10px] uppercase tracking-[.04em] text-[#9a9a9a] mt-0.5">${it.sub}</span></span>
            <span class="mgo font-mono text-[11px] text-sel opacity-0 transition-opacity">VIEW →</span>
          </li>`).join('')}</ul>
      </div>
    </div>`;
  }).join('');
  $$('#mapPanel .mhead').forEach(h => {
    h.addEventListener('pointerenter', () => hoverMap(h.parentElement.dataset.g));
    h.addEventListener('click', () => {
      const open = h.getAttribute('aria-expanded') !== 'true';
      $$('#mapPanel .mhead').forEach(o => { const me = o === h && open; o.setAttribute('aria-expanded', me); o.nextElementSibling.hidden = !me; o.querySelector('.mtoggle').textContent = me ? '−' : '+'; });
    });
  });
  $$('#mapPanel .mitem').forEach(li => {
    li.addEventListener('pointerenter', () => hoverMap(li.dataset.id));
    li.addEventListener('click', () => focusNode(li.dataset.id));
    li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); focusNode(li.dataset.id); } });
  });
  mapPanel.onpointerleave = () => hoverMap(null);
}
function renderDetail(n) {
  const G = GROUP[n.g], isHub = n.type === 'hub';
  const conns = neighbours(n.id).filter(id => id !== n.id);
  const row = (ico, label, body, open, id) => `
    <div class="mrow border-t border-dashed border-line">
      <button type="button" class="w-full flex items-center justify-between py-3 font-mono text-[11px] uppercase tracking-[.04em]" aria-expanded="${open}" data-row="${id}">
        <span class="flex items-center gap-3"><span class="w-3 text-center">${ico}</span>${label}</span><span aria-hidden="true">${open ? '−' : '+'}</span></button>
      <div class="pb-3" ${open ? '' : 'hidden'}>${body}</div>
    </div>`;
  mapPanel.innerHTML = `
    <button id="mapBack" type="button" class="w-full flex items-center justify-between rounded-[10px] bg-white border border-line px-4 py-3 mb-2 shadow-[0_1px_2px_rgba(0,0,0,.04)] hover:border-ink transition-colors">
      <span class="flex items-center gap-2.5"><i class="w-2 h-2 rounded-full bg-sel"></i><span class="font-mono text-[11px] uppercase tracking-[.04em]">Index</span></span><span aria-hidden="true">←</span></button>
    <article class="rounded-[12px] bg-white border border-line px-5 pt-4 pb-2 shadow-[0_1px_2px_rgba(0,0,0,.04),0_24px_48px_-28px_rgba(0,0,0,.25)]">
      <div class="flex items-center justify-between">
        <span class="flex items-center gap-2.5">${icon(G.shape)}<span class="font-mono text-[11px] uppercase tracking-[.04em]">${isHub ? 'Group' : G.label}</span>
          ${isHub ? '' : `<span class="font-mono text-[11px] text-mute">${String(n.idx).padStart(2, '0')} / ${String(n.count).padStart(2, '0')}</span>`}</span>
        <button id="mapClose" type="button" aria-label="Close and show the full map" class="text-[18px] leading-none text-mute hover:text-ink">×</button>
      </div>
      <h3 class="mt-4 text-[22px] font-medium leading-tight tracking-[-0.01em]">${n.label}</h3>
      <p class="text-[14px] text-mute">${isHub ? G.note : n.sub}</p>
      ${isHub ? `<p class="mt-1 font-mono text-[11px] uppercase text-[#9a9a9a]">${conns.length} items</p>`
              : `<p class="mt-1 font-mono text-[11px] uppercase text-[#9a9a9a] flex gap-3"><span>${LEVELS[n.level]}</span><span class="tracking-[.15em] text-sel">${dots(n.level)}</span></p>`}
      <p class="mt-4 mb-4 text-[14px] leading-[1.65] indent-6">${isHub ? G.desc : n.desc}</p>
      ${isHub ? '' : row('☷', 'Details', `<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
          <dt class="text-mute">Group</dt><dd>${G.label}</dd><dt class="text-mute">Level</dt><dd>${LEVELS[n.level]}</dd>
          <dt class="text-mute">Used for</dt><dd>${n.sub}</dd></dl>`, false, 'details')}
      ${n.url ? `<div class="border-t border-dashed border-line"><a href="${n.url}" target="_blank" rel="noopener" class="w-full flex items-center justify-between py-3 font-mono text-[11px] uppercase tracking-[.04em] hover:text-sel">
          <span class="flex items-center gap-3"><span class="w-3 text-center">↗</span>Visit ${n.label}</span><span aria-hidden="true">↗</span></a></div>` : ''}
      ${row('⇄', `Connections (${String(conns.length).padStart(2, '0')})`, `<div class="flex flex-wrap gap-1.5">${conns.map(id => `
          <button type="button" class="mconn inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[12px] hover:border-ink hover:bg-paper transition-colors" data-id="${id}">
            ${icon(nodes[id].type === 'hub' ? 'hex' : GROUP[nodes[id].g].shape)}${nodes[id].label}</button>`).join('')}</div>`, true, 'conns')}
    </article>`;
  $('#mapBack').addEventListener('click', () => focusNode(null));
  $('#mapClose').addEventListener('click', () => focusNode(null));
  $$('#mapPanel [data-row]').forEach(b => b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', open); b.nextElementSibling.hidden = !open; b.lastElementChild.textContent = open ? '−' : '+';
  }));
  $$('#mapPanel .mconn').forEach(b => b.addEventListener('click', () => focusNode(b.dataset.id)));
  mapPanel.onpointerleave = null;
}
// floating cards: a poster (the item's mark) and a specimen (code / artboard / greeting)
function renderCards(n) {
  const G = GROUP[n.g], isHub = n.type === 'hub';
  const glyph = isHub ? String(G.n).padStart(2, '0') : n.glyph;
  poster.style.background = G.color; poster.style.color = G.ink;
  poster.innerHTML = `
    <div class="flex justify-between font-mono text-[10px] uppercase tracking-[.04em] opacity-70"><span>Fig. ${String(isHub ? G.n : n.idx).padStart(2, '0')}</span><span>${isHub ? 'Group' : G.label}</span></div>
    <div class="flex-1 grid place-items-center font-black leading-none tracking-[-0.05em] text-[clamp(72px,9vw,128px)]" style="font-family:'Cabinet Grotesk',Satoshi,sans-serif">${glyph}</div>
    <div class="flex justify-between items-end gap-2">
      <span class="font-mono text-[10px] uppercase tracking-[.04em] opacity-70">${n.label}</span>
      ${n.url ? `<a href="${n.url}" target="_blank" rel="noopener" class="shrink-0 rounded-[6px] px-2 py-1 text-[11px] bg-white text-ink shadow-sm hover:bg-paper">Visit ↗</a>` : ''}
    </div>`;
  let body;
  if (isHub) body = `<p class="text-[13px] leading-[1.6] text-white/80">${G.desc}</p>`;
  else if (n.code) body = `<pre class="font-mono text-[11.5px] leading-[1.6] text-[#d7e3ff] whitespace-pre-wrap">${n.code.replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/('[^']*'|"[^"]*")/g, '<span style="color:#9fe0b0">$1</span>').replace(/\b(const|export|default|function|return|type|SELECT|FROM|GROUP BY|print)\b/g, '<span style="color:#7fa2ff">$1</span>')}</pre>`;
  else if (n.hello) body = `<p class="text-[clamp(30px,3vw,40px)] leading-none text-white">${n.hello[0]}</p><p class="mt-2 font-mono text-[11px] text-white/60">${n.hello[1]}</p>`;
  else body = `<svg viewBox="0 0 200 92" class="w-full h-auto" aria-hidden="true">
      <rect x="1" y="1" width="198" height="90" rx="6" fill="none" stroke="#3a3a3a"/>
      ${[40, 80, 120, 160].map(x => `<line x1="${x}" y1="1" x2="${x}" y2="91" stroke="#2a2a2a"/>`).join('')}
      <rect x="14" y="14" width="74" height="40" rx="5" fill="#2f6bff"/><rect x="14" y="62" width="50" height="8" rx="4" fill="#e3e3e3"/>
      <rect x="14" y="74" width="34" height="6" rx="3" fill="#6b6b6b"/><circle cx="148" cy="38" r="22" fill="none" stroke="#e3e3e3" stroke-width="1.5"/>
      <path d="M110 80 C 130 50, 160 90, 186 60" fill="none" stroke="#ff7262" stroke-width="2"/><rect x="104" y="12" width="88" height="54" fill="none" stroke="#2f6bff" stroke-dasharray="3 3"/></svg>
      <p class="mt-2 font-mono text-[10.5px] text-white/60">${n.spec}</p>`;
  sample.innerHTML = `<div class="flex justify-between font-mono text-[10px] uppercase tracking-[.04em] text-white/50 mb-3"><span>${isHub ? 'About' : n.code ? 'Snippet' : n.hello ? 'Say hello' : 'Specimen'}</span><span>${isHub ? G.label : n.label}</span></div>${body}`;
}

// ---- focus / unfocus ----
function focusNode(id) {
  if (id === 'me') id = null;
  focusId = id;
  hoverMap(null);
  mapSide.classList.toggle('detail', !!id);
  mapPanel.classList.add('swap');
  setTimeout(() => {
    id ? (renderDetail(nodes[id]), renderCards(nodes[id])) : renderIndex();
    mapPanel.classList.remove('swap');
  }, reduce ? 0 : 160);
  applyTargets();
  // narrow screens: the map scrolls sideways, so bring the focused node into view
  const wrap = mapSvg.parentElement;
  if (wrap.scrollWidth > wrap.clientWidth + 4) {
    const x = (id ? FOCUS_AT[0] : ME.pos[0]) / 900 * mapSvg.clientWidth - wrap.clientWidth / 2;
    wrap.scrollTo({ left: Math.max(0, x), behavior: reduce ? 'auto' : 'smooth' });
  }
}
// overview hover: light a branch, fade the rest
function hoverMap(id) {
  const on = new Set();
  if (id && !focusId) {
    const n = nodes[id]; on.add('me');
    if (n.type === 'hub') { on.add(id); MAP_ITEMS.filter(it => it.g === id).forEach(it => on.add(it.id)); }
    else if (n.type === 'item') { on.add(n.g); on.add(id); }
  }
  mapSvg.classList.toggle('hovering', on.size > 0);
  Object.values(nodes).forEach(n => n.el.classList.toggle('on', on.has(n.id)));
  edges.forEach(e => e.line.classList.toggle('on', on.has(e.a) && on.has(e.b)));
  $$('#mapPanel .mitem').forEach(li => li.classList.toggle('on', on.has(li.dataset.id)));
}
mapSvg.addEventListener('pointerover', e => { const g = e.target.closest('.mnode'); if (g && !focusId) hoverMap(g.dataset.id); });
mapSvg.addEventListener('pointerleave', () => hoverMap(null));
mapSvg.addEventListener('click', e => { const g = e.target.closest('.mnode'); if (!g) return; focusNode(g.dataset.id === focusId ? null : g.dataset.id); });
mapSvg.addEventListener('keydown', e => {
  const g = e.target.closest && e.target.closest('.mnode');
  if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); focusNode(g.dataset.id === focusId ? null : g.dataset.id); }
});
addEventListener('keydown', e => {
  if (!focusId || !$('#stack').matches(':hover, :focus-within')) return;
  if (e.key === 'Escape') focusNode(null);
  const F = nodes[focusId];
  if (F.type === 'item' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    const sib = MAP_ITEMS.filter(it => it.g === F.g), i = sib.findIndex(it => it.id === focusId);
    focusNode(sib[(i + (e.key === 'ArrowRight' ? 1 : -1) + sib.length) % sib.length].id);
  }
});

renderIndex(); applyTargets();
const ready = () => { mapSvg.classList.add('drawn'); setTimeout(() => mapSvg.classList.add('ready'), 2000); };
if (reduce) ready();
else new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { ready(); o.disconnect(); } }, { threshold: .3 }).observe(mapSvg);

// ---------- Experience: floating preview follows the cursor over each role ----------
const xpPeek = $('#xpPeek'), xpImg = $('#xpPeekImg'), xpType = $('#xpPeekType');
let pxX = 0, pxY = 0, pkOn = false, pkVis = 0, pkRot = 0, pkRow = null;
if (fine) $$('.xp').forEach(row => {
  row.addEventListener('pointerenter', () => {
    pkRow = row;
    const img = row.dataset.img || row.dataset.logo;
    xpPeek.classList.toggle('logo', !row.dataset.img && !!row.dataset.logo);   // a logo sits whole on a white card
    if (img) { xpImg.src = img; xpImg.style.display = ''; xpType.style.display = 'none'; }
    else { xpImg.style.display = 'none'; xpType.style.display = ''; $('#xpPeekMono').textContent = row.dataset.mono; $('#xpPeekOrg').textContent = row.dataset.org; }
    pkOn = true;
  });
  row.addEventListener('pointerleave', () => pkOn = false);
});
// The card parks in the empty space between the role list and the arrow, so it never covers any text.
// It drifts a little with the cursor's height and shrinks to fit when that space is narrow.
const xpRange = document.createRange();
function xpSpot(row) {
  const R = row.getBoundingClientRect();
  let textR = 0;
  row.querySelectorAll('.xp-roles p').forEach(p => { xpRange.selectNodeContents(p); textR = Math.max(textR, xpRange.getBoundingClientRect().right); });
  const go = row.querySelector('.xp-go'), end = go ? go.getBoundingClientRect().left : R.right;
  const gap = end - textR, s = clamp((gap - 28) / 210, .5, 1);
  const half = 78 * s, cy = R.top + R.height / 2;                    // card half-height incl. tilt, kept inside the row
  return { x: (textR + end) / 2, y: clamp(cy + (my - cy) * .35, R.top + half, Math.max(R.top + half, R.bottom - half)), s };
}
let pkS = 1;
ticks.push(() => {
  if (!fine || (!pkOn && !pkVis) || !pkRow) return;
  const { x: tx, y: ty, s } = xpSpot(pkRow);
  if (!pkVis) { pxX = tx; pxY = ty; pkS = s; }
  pxX += (tx - pxX) * .16; pxY += (ty - pxY) * .14; pkS += (s - pkS) * .2;
  pkVis += ((pkOn ? 1 : 0) - pkVis) * .18; if (pkVis < .002) pkVis = 0;
  pkRot += (((ty - pxY) * .05) - pkRot) * .1;
  xpPeek.style.opacity = pkVis.toFixed(3);
  xpPeek.style.transform = `translate(${pxX - 105}px, ${pxY - 66}px) scale(${(pkS * (.85 + pkVis * .15)).toFixed(3)}) rotate(${(-5 + pkRot).toFixed(2)}deg)`;
});
