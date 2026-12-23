// Home page (index.html). Runs after site.js, so $, $$ and reduce are available.
// Name always fills the full width on one line
const nameEl = $('#name'), nameWrap = $('#nameWrap');
function fitName() {
  nameEl.style.fontSize = '100px';
  nameEl.style.fontSize = (100 * nameWrap.clientWidth * .995 / nameEl.offsetWidth) + 'px';
}
fitName(); addEventListener('load', fitName); new ResizeObserver(fitName).observe(nameWrap);
document.fonts && document.fonts.ready.then(fitName);

// How I work: one FigJam/Figma board — research stickies -> themed sections + problem statement -> wireframe -> shipped screen
// Geometry is computed in px from the live canvas size, so everything stays aligned on every screen.
const scene = $('#story'), stepBar = $('#stepBar'), steps = $$('.step');
const morph = $('#morph'), phone = $('#phone'), frameLbl = $('#frameLbl');
const links = $$('#links line'), sects = $$('.sect'), tags = $$('.tag'), metric = $('#metric');
const frameName = $('#frameName'), lgrid = $('#lgrid'), selbox = $('#selbox'), selDim = $('#selDim'), mcur = $('#mcur');
const N = 16, DOT = 15, EASE = 'cubic-bezier(.16,1,.3,1)';

// sticky colour = where the insight came from (similarity carries meaning, not decoration)
const SRC = { brief: '#fff1a8', scan: '#d6e8ff', counsel: '#ffdbe7', audit: '#d9f2dd' };
// [note, source label, source, theme]  theme: 0 trust · 1 clarity · 2 access
const NOTES = [
  ['Stigma stops people asking', 'Counsellors', 'counsel', 0], ['Counselling, therapy or psychiatry?', 'Site audit', 'audit', 1],
  ['Booking hidden in a form', 'Site audit', 'audit', 2], ['Show the real people behind it', 'Client brief', 'brief', 0],
  ['Too much clinical jargon', 'Site audit', 'audit', 1], ['People reach out on WhatsApp', 'Counsellors', 'counsel', 2],
  ['Privacy has to be obvious', 'Counsellors', 'counsel', 0], ['Group care by need: stress, PCOS, students', 'Client brief', 'brief', 1],
  ['Most visitors are on phones', 'Client brief', 'brief', 2], ['Clinic sites feel cold', 'Competitor scan', 'scan', 0],
  ['English-only leaves people out', 'Client brief', 'brief', 1], ['Call or chat, not email', 'Counsellors', 'counsel', 2],
  ['Judgment-free, in plain words', 'Client brief', 'brief', 0], ['Telugu & Hindi readers', 'Client brief', 'brief', 1],
  ['Online or in Warangal', 'Client brief', 'brief', 2], ['Students need a quieter space', 'Counsellors', 'counsel', -1],
];
const FRAMES = ['01 LISTEN — 16 NOTES', '02 DEFINE — 3 THEMES → 1 PROBLEM', '03 DESIGN — MOBILE WIREFRAME', '04 SHIP — LIVE SITE'];
const SHOT = 'url(assets/images/work/innerwhispers-mobile.webp)';   // the real shipped screen
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const SHADOW = '0 1px 2px rgba(0,0,0,.07), 0 10px 20px -12px rgba(0,0,0,.28)';

const blocks = Array.from({ length: N }, (_, i) => {
  const b = document.createElement('span');
  b.style.cssText = `position:absolute;left:0;top:0;border:1px solid transparent;display:flex;overflow:hidden;line-height:1.25;
    background-size:cover;background-position:center;transition:all .9s ${EASE} ${i * 25}ms`;
  morph.appendChild(b);
  return b;
});
morph.appendChild(mcur);                                   // keep the cursor above the blocks

// Usable area = canvas minus the toolbar
function layout() {
  const W = morph.clientWidth, H = morph.clientHeight, B = 20, AX = 16, AT = 56;
  const AW = W - AX - 16, AH = H - AT - B;
  const ph = Math.min(AH - 24, AW * 1.4), pw = ph / 2, px = AX + (AW - pw) / 2, py = AT + 24;   // 24px: Figma frame name
  const pad = pw * .08, iw = pw - pad * 2, x0 = px + pad, g = iw * .06;
  let y = py + pad * 1.4;
  const R = {};
  R[0] = [x0 + iw * .3, y, iw * .4, iw * .035, '999px']; y += iw * .035 + g;            // dynamic island
  const d = iw * .16;
  R[1] = [x0, y, d, d, '50%'];                                                           // brand mark
  R[2] = [x0 + d + g * .8, y + d * .22, iw * .5, iw * .05, '3px'];                       // title
  R[3] = [x0 + d + g * .8, y + d * .6, iw * .32, iw * .035, '3px']; y += d + g;          // subtitle
  R[4] = [x0, y, iw, iw * .62, '8px']; y += iw * .62 + g;                                // hero
  const cw = (iw - g) / 2;
  R[5] = [x0, y, cw, iw * .42, '8px']; R[6] = [x0 + cw + g, y, cw, iw * .42, '8px']; y += iw * .42 + g;  // cards
  for (const [i, w] of [[7, 1], [8, 1], [9, .6]]) { R[i] = [x0, y, iw * w, iw * .06, '3px']; y += iw * .06 + iw * .045; }
  const bh = iw * .15;
  R[15] = [x0, py + ph - pad - bh, iw, bh, '999px'];                                     // primary CTA
  return { W, H, AX, AT, AW, AH, px, py, pw, ph, pad, iw, g, R };
}
const jit = k => ((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1;   // stable pseudo-random 0..1

const show = (el, on, delay = 0) => Object.assign(el.style, {
  transition: `opacity .6s ${EASE} ${on ? delay : 0}s, transform .6s ${EASE} ${on ? delay : 0}s`,
  opacity: on ? 1 : 0, transform: on ? 'none' : 'translateY(8px)' });
const place = (el, x, y, w, h) => Object.assign(el.style, { left: x + 'px', top: y + 'px', ...(w != null ? { width: w + 'px', height: h + 'px' } : {}) });

let stepNow = -1;
function setStep(s, force) {
  if (s === stepNow && !force) return; stepNow = s;
  const { W, AX, AT, AW, AH, px, py, pw, ph, iw, g, R } = layout();

  // step 01 geometry: square stickies on a jittered grid filling the board
  const cols = clamp(Math.round(Math.sqrt(N * AW / AH)), 3, 8), rows = Math.ceil(N / cols);
  const cw = AW / cols, chh = AH / rows;
  const note = Math.min(cw * .82, chh * .86, 132), nfs = clamp(note * .105, 10, 13.5);

  // step 02 geometry: three sections (3×2 mini stickies) + problem card
  const s2 = Math.min(clamp(note * .5, 30, 58), ((AW - 24) / 2 - 24) / 3.4), g2 = s2 * .2, sp = 12;   // two sections always fit side by side
  const secW = 3 * s2 + 2 * g2 + 2 * sp, secH = 2 * s2 + g2 + 2 * sp;
  const SEC = [[AX + AW * .03, AT + AH * .07]];
  SEC[1] = [SEC[0][0], Math.max(AT + AH * .93 - secH, SEC[0][1] + secH + 28)];
  SEC[2] = [Math.min(Math.max(AX + AW * .36, SEC[0][0] + secW + 20), AX + AW - secW - 4), SEC[0][1]];
  const cardW = clamp(AW * .3, 170, 300), cardH = clamp(cardW * .34, 74, 96);
  const card = [Math.min(AX + AW * .94 - cardW, AX + AW - cardW - 4), Math.max(AT + AH * .58, SEC[2][1] + secH + 36)];
  const slot = [0, 0, 0];

  blocks.forEach((b, i) => {
    const st = { x: 0, y: 0, w: 0, h: 0, r: '4px', bg: '#ececec', bd: 'transparent', bs: 'solid', op: 1, rot: 0, img: 'none',
      html: '', color: '#111', fs: 0, pad: '0', just: 'center', align: 'center', dir: 'row', shadow: 'none', ws: 'nowrap', font: '' };
    const [txt, src, kind, theme] = NOTES[i];
    if (s === 0) {                                   // 01 LISTEN: raw research, colour-coded by source
      Object.assign(st, { w: note, h: note, r: '6px', rot: (jit(i + 3) - .5) * 5, bg: SRC[kind], fs: nfs, pad: `${nfs * .8}px`,
        dir: 'column', just: 'space-between', align: 'flex-start', ws: 'normal', shadow: SHADOW,
        html: `<span>${esc(txt)}</span><span style="font:500 ${Math.max(9, nfs * .78)}px 'JetBrains Mono',monospace;opacity:.55;text-transform:uppercase;letter-spacing:.02em">${esc(src)}</span>` });
      st.x = AX + (i % cols) * cw + (cw - note) * (.12 + .76 * jit(i + 1));
      st.y = AT + Math.floor(i / cols) * chh + (chh - note) * (.12 + .76 * jit(i + 50));
    } else if (s === 1) {                            // 02 DEFINE: grouped by theme, one problem statement
      if (i === DOT) Object.assign(st, { x: card[0], y: card[1], w: cardW, h: cardH, r: '12px', bg: '#111', color: '#fff', fs: clamp(cardW * .05, 11, 14),
        pad: '12px 14px', dir: 'column', just: 'center', align: 'flex-start', ws: 'normal', shadow: '0 18px 36px -18px rgba(0,0,0,.55)',
        html: `<span style="font:500 10px 'JetBrains Mono',monospace;opacity:.6;letter-spacing:.04em;margin-bottom:4px">PROBLEM STATEMENT</span><span>How might we make asking for help feel safe, clear and one tap away?</span>` });
      else {
        const k = slot[theme]++, S = SEC[theme];
        Object.assign(st, { w: s2, h: s2, r: '5px', bg: SRC[kind], shadow: '0 1px 2px rgba(0,0,0,.08)',
          x: S[0] + sp + (k % 3) * (s2 + g2), y: S[1] + sp + Math.floor(k / 3) * (s2 + g2) });
      }
    } else {                                         // 03 DESIGN wireframe -> 04 PROVE shipped screen
      const f = R[i];
      if (!f) Object.assign(st, { x: px + pw / 2, y: py + ph * .3, op: 0 });
      else {
        [st.x, st.y, st.w, st.h, st.r] = f;
        if (s === 2) Object.assign(st, i === DOT ? { bg: '#111' } : { bg: 'rgba(255,255,255,.75)', bd: '#a8a8a8', bs: 'dashed' });
        else st.op = 0;                                // 04: wireframe dissolves into the real screen
      }
    }
    Object.assign(b.style, { width: st.w + 'px', height: st.h + 'px', borderRadius: st.r, backgroundColor: st.bg,
      backgroundImage: st.img, borderColor: st.bd, borderStyle: st.bs, opacity: st.op, color: st.color,
      fontSize: st.fs + 'px', padding: st.pad, flexDirection: st.dir, justifyContent: st.just, alignItems: st.align,
      boxShadow: st.shadow, whiteSpace: st.ws, fontFamily: st.font, fontWeight: st.font ? 800 : '',
      letterSpacing: i === DOT && s >= 2 ? '.08em' : '0', transform: `translate(${st.x}px, ${st.y}px) rotate(${st.rot}deg)` });
    b.innerHTML = st.html;
  });

  // step 02: sections + arrows from each section to the problem card
  SEC.forEach((S, k) => { place(sects[k], S[0], S[1], secW, secH); show(sects[k], s === 1, .25 + k * .08); });
  const ends = SEC.map(S => {
    const cx = S[0] + secW / 2, cy = S[1] + secH / 2;
    const sx = cx < card[0] ? S[0] + secW : cx, sy = cx < card[0] ? cy : S[1] + secH;          // leave from the side facing the card
    const ex = sx < card[0] ? card[0] - 4 : card[0] + cardW / 2, ey = sx < card[0] ? card[1] + cardH / 2 : card[1] - 4;
    return [sx, sy, ex, ey];
  });
  links.forEach((l, k) => { ['x1', 'y1', 'x2', 'y2'].forEach((a, j) => l.setAttribute(a, ends[k][j])); show(l, s === 1, .55 + k * .08); });

  // step 03: frame name, layout grid, selected CTA, annotations
  place(frameName, px, py - 20); show(frameName, s >= 2, .2);
  Object.assign(lgrid.style, { gridTemplateColumns: 'repeat(4, 1fr)', columnGap: g + 'px' });
  place(lgrid, px + pw * .08, py, iw, ph); show(lgrid, s === 2, .35);
  [...lgrid.children].forEach(c => c.style.background = 'rgba(255,72,102,.07)');
  const cta = R[15];
  place(selbox, cta[0] - 4, cta[1] - 4, cta[2] + 8, cta[3] + 8); show(selbox, s === 2, .6);
  selDim.textContent = `${Math.round(cta[2] * 393 / pw)} × ${Math.round(cta[3] * 393 / pw)}`;
  const room = px + pw + 150 < W;
  [4, 5, 15].forEach((i, k) => { const f = R[i]; place(tags[k], px + pw + 12, f[1] + f[3] / 2 - 6); show(tags[k], s === 2 && room, .45 + k * .1); });

  // phone frame
  Object.assign(phone.style, { left: px + 'px', top: py + 'px', width: pw + 'px', height: ph + 'px', borderRadius: pw * .14 + 'px',
    border: '1.5px solid #111', background: s === 3 ? `#fff ${SHOT} center top / cover no-repeat` : 'transparent', overflow: 'hidden',
    boxShadow: s === 3 ? '0 1px 2px rgba(0,0,0,.06), 0 40px 80px -30px rgba(0,0,0,.35)' : 'none',
    transition: `all .9s ${EASE}`, opacity: s >= 2 ? 1 : 0, transform: `scale(${s >= 2 ? 1 : .92})` });

  // step 04: live card
  const side = px + pw + 228 < W, below = !side && py + ph + 150 < morph.clientHeight;   // beside the phone, else under it, else overlapping
  const mxp = side ? px + pw + 24 : below ? px + (pw - 196) / 2 : Math.min(px + pw - 36, W - 212);
  const myp = side ? R[4][1] + R[4][3] * .45 : below ? py + ph + 16 : R[4][1] + R[4][3] * .45;
  place(metric, mxp, myp); show(metric, s === 3, .5);

  // collaborator cursor goes to what matters in each step
  const n6 = blocks[6].style.transform.match(/translate\(([-\d.]+)px, ([-\d.]+)px\)/);
  const CUR = [
    n6 ? [+n6[1] + note * .7, +n6[2] + note * .62] : [AX + AW * .5, AT + AH * .5],
    [card[0] + cardW * .78, card[1] + cardH * .85],
    [cta[0] + cta[2] - 8, cta[1] + cta[3] * .7],
    [mxp + 176, myp + 118],
  ];
  Object.assign(mcur.style, { transition: `transform 1.1s ${EASE}`, transform: `translate(${CUR[s][0]}px, ${CUR[s][1]}px)` });

  frameLbl.textContent = FRAMES[s];
  steps.forEach((b, i) => { b.style.opacity = i <= s ? 1 : .35; b.setAttribute('aria-current', i === s ? 'step' : 'false'); });
}
function paintStory(sp) {
  stepBar.style.transform = `scaleX(${sp})`;
  setStep(Math.min(3, Math.floor(sp * 4)));
}
// click a step to jump there (smooth scroll from site.js)
steps.forEach((b, i) => b.addEventListener('click', () => {
  const y = scene.offsetTop + (i + .5) / 4 * (scene.offsetHeight - innerHeight);
  if (reduce) return scrollTo(0, y);
  if (!animating) cur = scrollY;
  target = y; animating = true;
}));
new ResizeObserver(() => stepNow >= 0 && setStep(stepNow, true)).observe(morph);
paintStory(reduce ? .99 : 0);

const stage = $('#stage'), cws = $$('.cw'), intro = $('#intro'), hero = $('#home'), gallery = $('#gallery');
// ---------- Reel: cards sit on a real 3D cylinder (concave, viewed from inside) ----------
// Even arc spacing = even visual spacing; edge cards come closer, so they look bigger, like the original design.
const persp = $('#persp'), reelNum = $('#reelNum'), reelTitle = $('#reelTitle'), reelMeta = $('#reelMeta');
const REEL = [['Rift', 'DEV TOOLS · WEB APP'], ['InnerWhispers', 'MENTAL HEALTH · WEB'], ['Tend', 'MENTAL HEALTH · WEB APP'], ['Fern.ai', 'AI · PRODUCT'], ['Feeds the Good', 'BRAND · E-COMMERCE'], ['The Draksharamam Cafe', 'FOOD · WEB'], ['Indus Defence Tutor', 'AI · PRODUCT DESIGN'], ['TechM Internship Portal', 'ENTERPRISE · WEB'], ['Kulfi Club', 'E-COMMERCE · WEB']];
let gOff = 0, gVel = 0, gTarget = null, dragging = false, dragX = 0, moved = 0, hovering = false, activeNow = -1, sp = 300;
stage.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hovering = true; });
stage.addEventListener('pointerleave', () => hovering = false);
stage.addEventListener('pointerdown', e => {
  if (e.button) return;
  dragging = true; dragX = e.clientX; moved = 0; gVel = 0; gTarget = null; stage.style.cursor = 'grabbing';
});
addEventListener('pointermove', e => {
  if (!dragging) return;
  const dx = e.clientX - dragX; dragX = e.clientX; moved += Math.abs(dx); gOff += dx; gVel = dx;
});
const endDrag = () => { dragging = false; stage.style.cursor = ''; };
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
stage.addEventListener('click', e => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } }, true);  // a drag is not a click
// trackpad: horizontal swipes move the reel (vertical still scrolls the page)
stage.addEventListener('wheel', e => {
  if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
  e.preventDefault(); e.stopPropagation(); gTarget = null; gOff -= e.deltaX;
}, { passive: false });
// keyboard: tabbing onto a card glides it to the centre
cws.forEach(c => c.addEventListener('focusin', () => { gTarget = gOff - cardX(c); }));

function geo() {
  const W = innerWidth, cw = clamp(W / 5.2, 150, 420), ch = cw * 1.25;
  return { W, cw, ch, P: W * .7, R: Math.max(W * .8, 520) };
}
function cardX(c) {                       // current arc position of a card, centred on 0
  const total = cws.length * sp, i = cws.indexOf(c);
  return ((i * sp + gOff) % total + total) % total - total / 2;
}
function renderReel() {
  const { cw, ch, P, R } = geo();
  sp = cw * 1.07;
  persp.style.perspective = P + 'px';
  stage.style.height = ch * 1.45 + 'px';
  let best = 0, bestD = 1e9;
  cws.forEach((c, i) => {
    const s = cardX(c), phi = -s / R;                         // angle on the cylinder
    const vis = Math.abs(phi) < .85;                          // hide the back of the ring (never reaches the camera)
    c.style.width = cw + 'px'; c.style.height = ch + 'px';
    c.style.visibility = vis ? 'visible' : 'hidden';
    c.style.transform = `translate(-50%, -50%) translateZ(${R}px) rotateY(${phi}rad) translateZ(${-R}px)`;
    if (Math.abs(s) < bestD) { bestD = Math.abs(s); best = i % REEL.length; }
  });
  if (best !== activeNow) {
    activeNow = best;
    reelNum.textContent = String(best + 1).padStart(2, '0');
    reelTitle.textContent = REEL[best][0]; reelMeta.textContent = REEL[best][1];
  }
}
renderReel();                                   // lay the reel out now, not only once scrolled into view
if (reduce) addEventListener('resize', renderReel);
const drifts = $$('.drift');
// collage: 3D tilt + light sheen that follows the cursor
if (fine && !reduce) $$('.tilt').forEach(t => {
  const f = t.firstElementChild, sh = t.querySelector('.shine');
  t.addEventListener('mousemove', e => {
    const r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    f.style.transform = `rotateY(${(x - .5) * 10}deg) rotateX(${(.5 - y) * 8}deg)`;
    sh.style.setProperty('--sx', x * 100 + '%'); sh.style.setProperty('--sy', y * 100 + '%');
  });
  t.addEventListener('mouseleave', () => f.style.transform = '');
});
const bignums = $$('.bignum');

let tx = 0, ty = 0;
const scrapPieces = $$('#scrap .pz').map(el => ({ el, d: +el.dataset.depth }));
let sx = 0, sy = 0;
ticks.push(y => {
  if (fine && y < innerHeight) {
    sx += ((mx / innerWidth - .5) - sx) * .08; sy += ((my / innerHeight - .5) - sy) * .08;
    scrapPieces.forEach(p => p.el.style.transform = `translate(${(sx * p.d).toFixed(2)}px, ${(sy * p.d).toFixed(2)}px)`);
  }
  // intro drifts away
  const p = clamp(y / hero.offsetHeight);
  nameEl.style.transform = `translateY(${-p * 12}%)`; nameEl.style.opacity = 1 - p * .9;
  intro.style.transform = `translateY(${-p * 20}vh)`; intro.style.opacity = 1 - p * 1.6;

  // reel: drift, page-scroll push, drag fling, glide-to-card, pause on mouse hover
  const gr = gallery.getBoundingClientRect();
  if (gr.bottom > 0 && gr.top < innerHeight) {
    if (gTarget !== null) { gOff += (gTarget - gOff) * .1; if (Math.abs(gTarget - gOff) < .5) gTarget = null; }
    else if (!dragging) { gVel *= .94; gOff += gVel + (hovering ? 0 : -.5) - vel * .8; }
    tx += ((mx / innerWidth - .5) - tx) * .06; ty += ((my / innerHeight - .5) - ty) * .06;
    stage.style.transform = `rotateX(${ty * -4}deg) rotateY(${tx * 4}deg)`;
    renderReel();
  }

  // collage: each piece drifts at its own speed (desktop only, stacked layout on mobile stays still)
  if (innerWidth >= 768) drifts.forEach(d => {
    const r = d.parentElement.getBoundingClientRect();
    if (r.bottom < -200 || r.top > innerHeight + 200) return;
    d.style.transform = `translateY(${clamp((r.top + r.height / 2 - innerHeight / 2) * d.dataset.speed, -40, 40)}px)`;
  });
  // big outlined numbers drift a little slower than their image, so they slide behind it (desktop only, gently)
  if (innerWidth >= 768) bignums.forEach(b => {
    const r = b.parentElement.getBoundingClientRect();
    if (r.bottom < -200 || r.top > innerHeight + 200) return;
    b.style.transform = `translateY(${clamp((r.top + r.height / 2 - innerHeight / 2) * .05, -24, 24)}px)`;
  });

  const sr = scene.getBoundingClientRect();
  if (sr.bottom < 0 || sr.top > innerHeight) return;
  paintStory(clamp(-sr.top / (sr.height - innerHeight)));
});
