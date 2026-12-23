// Logo Design page (logo-design.html). Runs after site.js, so $, $$ and reduce are available.
// Contact: quick brief previews the name as a draft wordmark, then writes the email
(() => {
  const f = document.querySelector('.ct-brief');
  if (!f) return;
  const name = f.querySelector('.ct-name'), art = f.querySelector('.ct-art'), word = art.querySelector('b');
  const paint = () => {
    const v = name.value.trim(), t = v || 'Your brand';
    word.textContent = t;
    art.classList.toggle('empty', !v);
    art.style.setProperty('--n', Math.max(t.length, 5));
  };
  name.addEventListener('input', paint); paint();
  f.addEventListener('submit', e => {
    e.preventDefault();
    const v = name.value.trim(), need = [...f.querySelectorAll('[name=need]:checked')].map(i => i.value), when = f.querySelector('[name=when]:checked');
    const body = `Hi Gopi,\n\nBrand: ${v || '(not named yet)'}\nI need: ${need.join(', ') || 'Not sure yet'}\nTimeline: ${when ? when.value : 'Flexible'}\n\nA little about the brand:\n\n`;
    location.href = 'mailto:gopibussey@gmail.com?subject=' + encodeURIComponent('Logo brief: ' + (v || 'new brand')) + '&body=' + encodeURIComponent(body);
  });
})();

// Hero board: Sketch / Ink view, cursor readout
(() => {
  const board = document.querySelector('.lg-board');
  if (!board) return;
  const views = [...board.querySelectorAll('[data-view]')].filter(b => b.tagName === 'BUTTON');
  views.forEach(b => b.addEventListener('click', () => {
    board.dataset.view = b.dataset.view;
    board.querySelector('.lg-frame span').textContent = `innerwhispers / ${b.dataset.view === 'ink' ? 'final ink' : 'pencil sketch'} · 400 × 400`;
    views.forEach(o => o.setAttribute('aria-checked', o === b));
  }));

  // live X / Y in drawing units (0–400), like a design tool's rulers
  const cv = board.querySelector('.lg-canvas'), xy = board.querySelector('.lg-xy');
  cv.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    cv.style.setProperty('--x', (x * 100) + '%'); cv.style.setProperty('--y', (y * 100) + '%');
    xy.textContent = `X ${String(Math.round(x * 400)).padStart(3, '0')} · Y ${String(Math.round(y * 400)).padStart(3, '0')}`;
  });
})();

// Squint test: the slider blurs every scene, so you can check the mark still reads
(() => {
  const sq = document.querySelector('.sq'), input = sq && sq.querySelector('.sq-ctl input'), out = sq && sq.querySelector('.sq-ctl output');
  if (!input) return;
  const set = () => {
    const v = +input.value;
    sq.style.setProperty('--blur', v + 'px');
    input.style.setProperty('--fill', (v / +input.max * 100) + '%');
    out.textContent = v.toFixed(1) + ' px';
  };
  input.addEventListener('input', set); set();
})();

// Marks brand board: pick a mark, switch colour / mono / reversed, stage tilts toward the cursor
(() => {
  const mk = document.querySelector('.mk');
  if (!mk) return;
  const tabs = [...mk.querySelectorAll('[role="tab"]')], slides = [...mk.querySelectorAll('.mk-slide')];
  const idx = mk.querySelector('.mk-index'), stage = mk.querySelector('.mk-stage'), file = mk.querySelector('.mk-file'), count = mk.querySelector('.mk-count b'), pal = mk.querySelector('.mk-palette');
  let cur = -1;

  function show(i, focus) {
    if (i === cur) return;
    cur = i;
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; });
    slides.forEach((s, k) => { s.classList.toggle('on', k === i); s.setAttribute('aria-hidden', k !== i); });
    const s = slides[i];
    stage.style.setProperty('--bg', s.dataset.bg);
    file.textContent = s.dataset.file;
    count.textContent = String(i + 1).padStart(2, '0');
    pal.innerHTML = s.dataset.palette.split(',').map((h, k) => `<li style="--i:${k}"><i style="background:${h}"></i>${h}</li>`).join('');
    if (focus) tabs[i].focus({ preventScroll: true });
    // phones: the index is a sideways row of pills; slide it so the chosen pill is in view (the page itself doesn't move)
    if (idx.scrollWidth > idx.clientWidth) {
      const left = tabs[i].getBoundingClientRect().left - idx.getBoundingClientRect().left + idx.scrollLeft;
      idx.scrollTo({ left: left - 16, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }

  // scroll pin: the board sticks in the middle of the screen; every `step` px of scrolling shows the next mark
  const pin = mk.closest('.mk-pin'), N = tabs.length, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pinned = false, step = 0, top = 0, last = -1;
  const start = () => pin.getBoundingClientRect().top + scrollY - top;
  const onScroll = () => {
    if (!pinned) return;
    const t = (scrollY - start()) / step;
    const i = Math.min(N - 1, Math.max(0, Math.round(t)));
    if (i !== last) { last = i; show(i); }
  };
  const layout = () => {
    pin.classList.remove('on'); pin.style.height = ''; mk.style.removeProperty('--cap');
    const vh = innerHeight;
    let h = mk.offsetHeight;
    // short screens (most laptops): shrink the stage's height so the whole board fits, then pin
    if (h > vh - 40) {
      const sh = stage.offsetHeight, cap = sh - (h - (vh - 40));
      if (cap < 220) { pinned = false; return; }   // too short to be useful: leave it as a normal section
      mk.style.setProperty('--cap', cap + 'px');
      h = mk.offsetHeight;
    }
    pinned = true;
    top = Math.max(16, (vh - h) / 2);
    step = Math.round(vh * .55);
    pin.style.setProperty('--top', top + 'px');
    pin.style.height = h + (N - 1) * step + 'px';
    pin.classList.add('on');
    last = -1; onScroll();
  };
  // pinned: picking a mark scrolls to its spot, so the scroll position and the board always agree
  const go = (i, focus) => {
    show(i, focus);
    if (pinned) { last = i; scrollTo({ top: start() + i * step, behavior: reduce ? 'auto' : 'smooth' }); }
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('load', layout);
  // re-measure whenever the board's width really changes (window resize, the scrollbar coming back after the intro, fonts)
  let lastW = 0;
  new ResizeObserver(() => { if (idx.offsetWidth !== lastW) { lastW = idx.offsetWidth; layout(); } }).observe(idx);
  addEventListener('resize', layout);
  layout();

  const canHover = matchMedia('(hover: hover)').matches;
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => go(i));
    if (canHover) t.addEventListener('mouseenter', () => show(i));   // hover previews on desktop
  });
  idx.addEventListener('keydown', e => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); return go(e.key === 'Home' ? 0 : tabs.length - 1, true); }
    if (!step) return;
    e.preventDefault();
    go((cur + step + tabs.length) % tabs.length, true);
  });

  const modes = [...mk.querySelectorAll('.mk-modes button')];
  modes.forEach(b => b.addEventListener('click', () => {
    mk.dataset.mode = b.dataset.mode;
    modes.forEach(o => o.setAttribute('aria-checked', o === b));
  }));

  // a little perspective: the stage leans toward the pointer and a soft glare follows it
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && matchMedia('(pointer: fine)').matches) {
    stage.addEventListener('pointermove', e => {
      const r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      stage.style.setProperty('--ry', ((x - .5) * 8).toFixed(2) + 'deg');
      stage.style.setProperty('--rx', ((.5 - y) * 6).toFixed(2) + 'deg');
      stage.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      stage.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    });
    stage.addEventListener('pointerleave', () => { stage.style.setProperty('--rx', '0deg'); stage.style.setProperty('--ry', '0deg'); });
  }

  show(0);
})();
