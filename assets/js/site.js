// Shared behaviour for every page. Page scripts can push per-frame hooks into `ticks` (called with scrollY).
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);
const root = document.documentElement;
const ticks = [];
let vel = 0, mx = innerWidth / 2, my = innerHeight / 2;

$$('img').forEach(img => img.addEventListener('error', () => img.remove()));

let themeSet = null;                               // set(theme, save) from the theme block below, used by the first-visit chooser
// ---------- Light / dark theme ----------
// The <head> script already set data-theme before paint (saved choice, else the system setting).
// This adds the toggle to the nav and keeps following the system until the visitor picks a theme.
(() => {
  const nav = $('#nav'); if (!nav) return;
  const get = () => root.dataset.theme === 'dark' ? 'dark' : 'light';
  const li = document.createElement('li');
  li.className = 'th-li hu'; li.style.setProperty('--dl', '.56s');
  li.innerHTML = '<button type="button" class="th-btn"><span class="th-dial" aria-hidden="true"></span><span class="th-word"></span></button>';
  nav.append(li);
  const btn = li.firstElementChild, word = btn.querySelector('.th-word');
  const meta = document.querySelector('meta[name="theme-color"]') || document.head.appendChild(Object.assign(document.createElement('meta'), { name: 'theme-color' }));
  const paint = () => {
    const t = get();
    word.textContent = t === 'dark' ? 'Light' : 'Dark';
    btn.setAttribute('aria-label', `Switch to ${t === 'dark' ? 'light' : 'dark'} mode`);
    btn.setAttribute('aria-pressed', String(t === 'dark'));
    meta.content = t === 'dark' ? '#0e0e0e' : '#f4f4f4';
  };
  const set = (t, save) => {
    if (!reduce) { root.classList.add('theme-anim'); clearTimeout(set.tm); set.tm = setTimeout(() => root.classList.remove('theme-anim'), 500); }
    root.dataset.theme = t; paint();
    if (save) try { localStorage.setItem('theme', t); } catch (e) {}
    dispatchEvent(new CustomEvent('themechange', { detail: t }));
  };
  themeSet = set;
  btn.addEventListener('click', () => set(get() === 'dark' ? 'light' : 'dark', true));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
    let saved = null; try { saved = localStorage.getItem('theme'); } catch (err) {}
    if (!saved) set(e.matches ? 'dark' : 'light', false);
  });
  paint();
})();

// ---------- Analytics (Umami: free, cookie-free, privacy-friendly) ----------
// 1. Create a free account at https://cloud.umami.is  2. "Add website"  3. paste its Website ID below.
// Until an ID is set nothing is loaded and nothing is sent.
const UMAMI_ID = '';
if (UMAMI_ID) {
  const s = document.createElement('script');
  s.defer = true; s.src = 'https://cloud.umami.is/script.js';
  s.dataset.websiteId = UMAMI_ID;
  s.dataset.doNotTrack = 'true';                                     // respect visitors' "Do Not Track" setting
  document.head.append(s);
}
// Name the clicks worth counting. Umami reads these data-umami-event* attributes on click, no extra code needed.
function tagClick(sel, name, props) {
  $$(sel).forEach(el => {
    el.dataset.umamiEvent = name;
    Object.entries(props ? props(el) : {}).forEach(([k, v]) => v && el.setAttribute('data-umami-event-' + k, v));
  });
}
const page = document.body.dataset.page;
tagClick('a[href^="http"]', 'Outbound link', a => ({ site: new URL(a.href).hostname, page }));            // generic first…
tagClick('a[href^="mailto:"]', 'Email click', () => ({ page }));
tagClick('.copy-mail', 'Copy email', () => ({ page }));
tagClick('#contact footer a[href^="http"]', 'Social link', a => ({ network: a.textContent.replace(/[↗\s]/g, ''), page }));
tagClick('a[href*="works.html#"]', 'Open project', a => ({ project: a.hash.slice(1), from: page }));        // …specific after
tagClick('article[id] a[href^="http"]', 'Visit live site', a => ({ project: a.closest('article').id }));
tagClick('#svcCta', 'Send brief');

// Real header height -> CSS var --hdr (the hero fills the first screen below the nav on every device).
// The nav sits on top of the hero and scrolls away with it, so jumps only need a small breathing gap.
const hdr = $('#siteHeader');
const jumpGap = 16;
if (hdr) { const setHdr = () => root.style.setProperty('--hdr', hdr.offsetHeight + 'px'); setHdr(); new ResizeObserver(setHdr).observe(hdr); }
history.scrollRestoration = 'manual';

// ---------- Active nav ----------
$$('#nav a').forEach(a => {
  if (a.dataset.page !== document.body.dataset.page) return;
  a.classList.add('underline'); a.setAttribute('aria-current', 'page');
});

// ---------- Name in the nav: split into letters so they can roll on hover ----------
$$('.brand-name').forEach(el => {
  const text = el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild.textContent : '';
  if (!text) return;
  const wrap = document.createElement('span');
  wrap.className = 'roll'; wrap.setAttribute('aria-hidden', 'true');
  [...text].forEach((c, i) => {
    const ch = document.createElement('span');
    ch.className = 'ch'; ch.style.setProperty('--i', i);
    const t = c === ' ' ? '\u00a0' : c;
    ch.innerHTML = `<span data-t="${t}">${t}</span>`;
    wrap.append(ch);
  });
  el.firstChild.replaceWith(wrap);
  el.insertAdjacentHTML('afterbegin', `<span class="sr-only">${text}</span>`);
});

// ---------- Intro curtain (counter only on the first home visit per session) ----------
function scrollToHash() {
  const el = location.hash && document.querySelector(location.hash);
  if (el) scrollTo(0, el.getBoundingClientRect().top + scrollY - jumpGap);
}
// ---------- First visit: ask "light or dark?" once, after the intro ----------
// Shown only when nothing is saved yet. Picking, Esc or clicking outside all save a choice, so it never asks again.
function askThemeOnce() {
  let saved = null;
  try { saved = localStorage.getItem('theme'); } catch (e) { return; }
  if (/[?&]theme=ask\b/.test(location.search)) saved = null;           // preview: add ?theme=ask to any page URL
  if (saved || !themeSet || $('.tp-wrap')) return;
  const sys = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const w = document.createElement('div');
  w.className = 'tp-wrap';
  w.innerHTML = `<div class="tp-card" role="dialog" aria-modal="true" aria-labelledby="tpTitle" aria-describedby="tpText">
    <div class="tp-top label"><span>(First visit)</span><button type="button" class="tp-x">Skip ×</button></div>
    <h2 id="tpTitle" class="tp-title font-black">Light or dark?</h2>
    <p id="tpText" class="tp-text">Pick how you’d like to see this portfolio. You can switch any time from the top bar.</p>
    <div class="tp-opts">${['light', 'dark'].map(t => `<button type="button" class="tp-opt" data-t="${t}">
      <span class="tp-prev tp-${t}" aria-hidden="true"><i class="tp-l2"></i><i class="tp-img"></i><i class="tp-bar"></i><i class="tp-l1"></i></span>
      <span class="tp-name">${t === 'light' ? 'Light' : 'Dark'}${t === sys ? '<em>Your device</em>' : ''}</span></button>`).join('')}</div>
  </div>`;
  document.body.append(w);
  const card = w.firstElementChild, back = document.activeElement;
  const items = () => [...card.querySelectorAll('button')];
  const close = t => {
    themeSet(t, true);
    w.classList.remove('on'); removeEventListener('keydown', onKey, true);
    setTimeout(() => w.remove(), 600);
    if (back && back.focus) back.focus({ preventScroll: true });
  };
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); close(root.dataset.theme === 'dark' ? 'dark' : 'light'); }
    else if (e.key === 'Tab') {                       // keep focus inside the card
      const b = items(), i = b.indexOf(document.activeElement);
      e.preventDefault(); b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus();
    }
  };
  addEventListener('keydown', onKey, true);
  w.addEventListener('click', e => { if (e.target === w) close(root.dataset.theme === 'dark' ? 'dark' : 'light'); });
  card.querySelector('.tp-x').addEventListener('click', () => close(root.dataset.theme === 'dark' ? 'dark' : 'light'));
  card.querySelectorAll('.tp-opt').forEach(b => b.addEventListener('click', () => close(b.dataset.t)));
  requestAnimationFrame(() => requestAnimationFrame(() => w.classList.add('on')));
  card.querySelector(`.tp-opt[data-t="${sys}"]`).focus({ preventScroll: true });
}
function start() { document.body.classList.add('go'); root.classList.remove('lock'); scrollToHash(); setTimeout(askThemeOnce, reduce ? 300 : 1500); }
// The loader looks like a selected text layer in a design tool: a blue box with handles, a layer tag and a size readout.
// First visit in a session: the name "Gopuluu" with a 0–100 counter. After that: the page's own name, quickly.
const PAGE_NAMES = { home: 'Index', about: 'About', works: 'Works', logo: 'Logo design', privacy: 'Privacy', terms: 'Terms', 404: 'Lost' };
const FILE_NAMES = { 'index.html': 'Index', 'about.html': 'About', 'works.html': 'Works', 'case-studies.html': 'Case studies', 'logo-design.html': 'Logo design',
  'privacy.html': 'Privacy', 'terms.html': 'Terms', 'case-innerwhispers.html': 'InnerWhispers', 'case-rift.html': 'Rift', 'case-techm.html': 'TechM' };
const pageName = PAGE_NAMES[page] || document.title.split(' — ')[0].replace(/ case study$/i, '');
function ldMarkup(label, full, dest) {
  const letters = [...label].map((c, i) => `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  return `<div class="ld">
    <div class="ld-row"><span>Gopi Kalyan — Portfolio ’26</span><span>${full ? 'Loading' : 'Opening'} / ${dest || label}</span></div>
    <div class="ld-mid"><div class="ld-box">
      <em class="ld-tag">Text · Instrument Serif</em>
      <span class="ld-name">${letters}<b class="ld-dot"></b></span>
      <i></i><i></i><i></i><i></i>
      <em class="ld-dim">W 0 × H 0</em>
    </div></div>
    <div class="ld-row ld-foot"><span class="ld-msg">${full ? 'Sharpening pencils' : 'Finding the point'}</span><span class="ld-num">${full ? '0' : ''}</span></div>
  </div>`;
}
const loader = $('#loader');
let seen = false;
try { seen = !!sessionStorage.getItem('introSeen'); } catch (e) {}
if (!loader || reduce) { loader && loader.remove(); start(); }
else {
  root.classList.add('lock'); scrollTo(0, 0);
  const full = !seen;
  loader.className = 'ld-wrap'; loader.setAttribute('aria-hidden', 'true');
  loader.innerHTML = ldMarkup(full ? 'Gopuluu' : pageName, full, pageName);
  const box = loader.querySelector('.ld-box'), dim = loader.querySelector('.ld-dim'), num = loader.querySelector('.ld-num'), msg = loader.querySelector('.ld-msg');
  const size = () => { const r = box.getBoundingClientRect(); return [r.width, r.height]; };
  const lift = () => { loader.classList.add('out'); start(); setTimeout(() => loader.remove(), 1100); };
  requestAnimationFrame(() => requestAnimationFrame(() => loader.classList.add('on')));
  if (full) {
    const msgs = ['Sharpening pencils', 'Setting the grid', 'Kerning the name', 'Finding the point'];
    const t0 = performance.now(), D = 1800;
    (function step(now) {
      const t = clamp((now - t0) / D), e = ease(t), [w, h] = size();
      num.textContent = Math.round(e * 100);
      dim.textContent = `W ${Math.round(w * e)} × H ${Math.round(h * e)}`;
      msg.textContent = msgs[Math.min(msgs.length - 1, Math.floor(t * msgs.length))];
      if (t < 1) return requestAnimationFrame(step);
      try { sessionStorage.setItem('introSeen', '1'); } catch (e) {}
      loader.classList.add('done');            // deselect, the blue full stop pops in
      setTimeout(lift, 700);
    })(t0);
  } else {
    const [w, h] = size(); dim.textContent = `W ${Math.round(w)} × H ${Math.round(h)}`;
    setTimeout(() => loader.classList.add('done'), 520);
    setTimeout(lift, 900);
  }
}

// ---------- Page-leave curtain: rises already showing the next page's name, so the two loaders join up ----------
$$('a[href*=".html"]').forEach(a => a.addEventListener('click', e => {
  if (reduce || e.metaKey || e.ctrlKey || e.shiftKey || a.target) return;
  e.preventDefault();
  const file = new URL(a.href).pathname.split('/').pop() || 'index.html';
  const c = document.createElement('div');
  c.className = 'ld-wrap ld-leave'; c.setAttribute('aria-hidden', 'true');
  c.innerHTML = ldMarkup(FILE_NAMES[file] || 'Gopuluu', false);
  document.body.append(c);
  requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('in', 'on')));
  setTimeout(() => location.href = a.href, 750);
}));
addEventListener('pageshow', e => e.persisted && $$('.ld-leave').forEach(el => el.remove())); // back button

// ---------- Reveal on view (+ number count-up) ----------
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in');
  e.target.querySelectorAll('[data-count]').forEach(el => {
    const end = +el.dataset.count, dec = String(end).includes('.') ? 1 : 0, t0 = performance.now();
    (function step(now) {
      const t = clamp((now - t0) / 1400);
      el.textContent = (el.dataset.pre || '') + (end * ease(t)).toFixed(dec) + (el.dataset.suf || '');
      if (t < 1) requestAnimationFrame(step);
    })(t0);
  });
  io.unobserve(e.target);
}), { threshold: .15 });
$$('.reveal, .reveal-3d').forEach(el => io.observe(el));

// ---------- Chapter marker ----------
const chapters = $$('[data-ch]');
if ($('#chNum')) {
  $('#chTotal').textContent = String(chapters.length - 1).padStart(2, '0');
  const chapterIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const [n, name] = e.target.dataset.ch.split('|');
    $('#chNum').textContent = n; $('#chName').textContent = name;
    Object.assign($('#chNum').parentElement.style, { transition: 'opacity .4s ease', opacity: ['contact', 'story', 'stack'].includes(e.target.id) ? 0 : 1 });  // keep the footer and pinned step labels clear
  }), { rootMargin: '-50% 0px -50% 0px' });
  chapters.forEach(s => chapterIO.observe(s));
}

// ---------- Smooth (momentum) scrolling: real window scroll, so position:sticky keeps working ----------
let target = 0, cur = 0, animating = false;
const maxY = () => root.scrollHeight - innerHeight;
if (!reduce) addEventListener('wheel', e => {
  if (e.ctrlKey || root.classList.contains('lock')) return;
  e.preventDefault();
  if (!animating) target = cur = scrollY;
  target = clamp(target + e.deltaY * (e.deltaMode === 1 ? 32 : 1), 0, maxY());
  animating = true;
}, { passive: false });
addEventListener('scroll', () => { if (!animating) target = cur = scrollY; }, { passive: true });
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const href = a.getAttribute('href');
  if (href.length < 2) return;                       // bare "#" (e.g. back-to-top) is handled elsewhere
  const el = document.querySelector(href);
  if (!el) return;
  e.preventDefault();
  const y = clamp(el.getBoundingClientRect().top + scrollY - jumpGap, 0, maxY());
  if (reduce) return scrollTo(0, y);
  if (!animating) cur = scrollY;
  target = y; animating = true;
}));

// ---------- Contact: copy email, back to top ----------
$$('.copy-mail').forEach(b => b.addEventListener('click', () => {
  const done = t => { b.textContent = t; setTimeout(() => b.textContent = 'Copy', 1600); };
  navigator.clipboard ? navigator.clipboard.writeText(b.dataset.email).then(() => done('Copied ✓'), () => location.href = 'mailto:' + b.dataset.email)
                      : (location.href = 'mailto:' + b.dataset.email);
}));
$$('.totop').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  if (reduce) return scrollTo(0, 0);
  if (!animating) cur = scrollY;
  target = 0; animating = true;
}));

// ---------- Cursor + magnetic buttons ----------
const cursor = $('#cursor'), cLabel = cursor.querySelector('span');
let cx = mx, cy = my;
addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; });
$$('[data-cursor]').forEach(el => {
  el.addEventListener('mouseenter', () => { cLabel.textContent = el.dataset.cursor; cursor.classList.add('big'); });
  el.addEventListener('mouseleave', () => cursor.classList.remove('big'));
});
if (fine && !reduce) $$('.mag').forEach(el => {
  el.addEventListener('mousemove', e => {
    const r = el.getBoundingClientRect();
    el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .35}px, ${(e.clientY - r.top - r.height / 2) * .35}px)`;
  });
  el.addEventListener('mouseleave', () => el.style.transform = '');
});

// ---------- One animation loop ----------
const pxImgs = $$('.px');
const pt = $('.pt');
let ptX = 0, ptY = 0;
let lastY = scrollY;
function tick() {
  if (animating) {
    cur += (target - cur) * .085;
    if (Math.abs(target - cur) < .5) { cur = target; animating = false; }
    scrollTo(0, cur);
  }
  const y = scrollY;
  vel += ((y - lastY) - vel) * .12; lastY = y;
  cx += (mx - cx) * .18; cy += (my - cy) * .18;
  cursor.style.left = cx + 'px'; cursor.style.top = cy + 'px';

  if (!reduce) {
    // images: parallax + slight velocity skew
    pxImgs.forEach(img => {
      const r = img.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const o = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
      img.style.transform = `translateY(${o * -14}%) scale(1.25) skewY(${clamp(vel * .12, -5, 5)}deg)`;
    });
    // contact: the full stop of "the point." drifts toward the cursor
    if (pt) {
      const r = pt.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) {
        const bx = r.left + r.width / 2 - ptX, by = r.top + r.height / 2 - ptY;   // resting centre
        const dx = mx - bx, dy = my - by, d = Math.hypot(dx, dy) || 1, pull = Math.min(d, 90) / d;
        ptX += (dx * pull * .5 - ptX) * .08; ptY += (dy * pull * .5 - ptY) * .08;
        pt.style.transform = `translate(${ptX}px, ${ptY}px)`;
      }
    }
    ticks.forEach(f => f(y));
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

// ---------- Footer: ruler numbers, IST clock, pointer readout ----------
const ft = $('.ft');
if (ft) {
  const ruler = ft.querySelector('.ft-ruler');
  let lastW = 0;
  const layout = () => {
    const w = ft.clientWidth;
    if (w === lastW) return;
    lastW = w;
    const step = w < 900 ? 200 : 100;
    ruler.replaceChildren(...Array.from({ length: Math.floor((w - 40) / step) + 1 }, (_, i) => {
      const s = document.createElement('span'); s.textContent = i * step; s.style.left = i * step + 'px'; return s;
    }));
  };
  layout();
  new ResizeObserver(layout).observe(ft);

  const clock = ft.querySelector('.ft-clock');
  const fmt = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
  const tickClock = () => {
    const p = Object.fromEntries(fmt.formatToParts(new Date()).map(x => [x.type, x.value]));
    clock.innerHTML = `${p.hour}:${p.minute}:${p.second}<small class="ft-ampm">${p.dayPeriod}</small>`;
  };
  tickClock(); setInterval(tickClock, 1000);

  const xEl = ft.querySelector('.ft-x'), yEl = ft.querySelector('.ft-y'), pad = n => String(Math.max(0, Math.round(n))).padStart(4, '0');
  if (fine) addEventListener('mousemove', e => { xEl.textContent = pad(e.clientX); yEl.textContent = pad(e.pageY); }, { passive: true });

  const here = location.pathname.split('/').pop() || 'index.html';
  ft.querySelectorAll('.ft-col a[href$=".html"]').forEach(a => { if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page'); });
}

// ---------- Contact map: real OpenStreetMap tiles centred on Gachibowli, darkened in CSS ----------
$$('.cmap').forEach(box => {
  const LAT = 17.4401, LNG = 78.3489, TILE = 256, ZOOMS = [13, 14, 15, 16, 17];
  let zi = 1; // neighbourhood level, not street level
  box.innerHTML = `
  <div class="cm-tiles"></div>
  <div class="cm-pin" aria-hidden="true"><span class="cm-ring"></span><span class="cm-head"><span class="cm-face"><img src="assets/images/me/portrait.webp" alt=""></span></span></div>
  <p class="cm-top"><span>Gachibowli · Hyderabad</span><span class="cm-live"><i></i>IST</span></p>
  <div class="cm-bot"><span class="cm-n">17.44° N · 78.35° E</span>
    <span class="cm-zoom"><button type="button" data-z="1" aria-label="Zoom in">+</button><button type="button" data-z="-1" aria-label="Zoom out">−</button></span></div>
  <p class="cm-credit">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors</p>`;
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Map of Gachibowli, Hyderabad');
  const layer = box.querySelector('.cm-tiles');
  const draw = () => {
    const z = ZOOMS[zi], n = 2 ** z, W = box.clientWidth, H = box.clientHeight;
    if (!W) return;
    const s = Math.sin(LAT * Math.PI / 180);
    const X = (LNG + 180) / 360 * n * TILE, Y = (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n * TILE;
    const x0 = Math.floor((X - W / 2) / TILE), x1 = Math.floor((X + W / 2) / TILE);
    const y0 = Math.floor((Y - H / 2) / TILE), y1 = Math.floor((Y + H / 2) / TILE);
    const tiles = [];
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const img = new Image();
      img.alt = ''; img.decoding = 'async'; img.draggable = false;
      img.src = `https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`;
      img.style.left = `${Math.round(tx * TILE - X + W / 2)}px`; img.style.top = `${Math.round(ty * TILE - Y + H / 2)}px`;
      img.onload = () => img.classList.add('in');
      tiles.push(img);
    }
    layer.replaceChildren(...tiles);
  };
  box.querySelectorAll('.cm-zoom button').forEach(b => b.addEventListener('click', () => {
    const next = clamp(zi + +b.dataset.z, 0, ZOOMS.length - 1);
    if (next !== zi) { zi = next; draw(); }
  }));
  let lastW = 0;
  new ResizeObserver(() => { if (box.clientWidth !== lastW) { lastW = box.clientWidth; draw(); } }).observe(box);
});
