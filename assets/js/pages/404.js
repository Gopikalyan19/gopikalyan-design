// 404 page. Runs after site.js (shares its globals: $, $$, reduce).
(() => {
  // ---- the address that was asked for, and a "did you mean" when it's close to a real page ----
  const proto = location.protocol === 'file:';
  const raw = proto ? '/' + location.pathname.split('/').pop() : location.pathname.replace(/^\/gopikalyan-design/i, '') || '/';
  const pathEl = $('#nfPath');
  if (pathEl) pathEl.textContent = raw.length > 32 ? raw.slice(0, 31) + '…' : raw;

  const PAGES = [
    ['index.html', '/', ['home', 'index', 'main']],
    ['works.html', '/works', ['work', 'works', 'projects', 'project', 'portfolio']],
    ['about.html', '/about', ['about', 'me', 'bio', 'aboutme', 'contact']],
    ['case-studies.html', '/case-studies', ['case', 'cases', 'casestudy', 'casestudies', 'case-study', 'case-studies', 'studies']],
    ['logo-design.html', '/logo-design', ['logo', 'logos', 'logodesign', 'logo-design', 'branding', 'brand']],
    ['case-rift.html', '/case-rift', ['rift', 'case-rift', 'ide']],
    ['case-innerwhispers.html', '/case-innerwhispers', ['innerwhispers', 'inner-whispers', 'case-innerwhispers', 'iw']],
    ['case-techm.html', '/case-techm', ['techm', 'tech-mahindra', 'techmahindra', 'case-techm', 'internship']],
    ['privacy.html', '/privacy', ['privacy', 'privacy-policy', 'policy']],
    ['terms.html', '/terms', ['terms', 'tos', 'terms-and-conditions']]];
  const dist = (a, b) => {
    const m = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) m[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return m[a.length][b.length];
  };
  const slug = decodeURIComponent(raw).toLowerCase().replace(/\.html?$/, '').split('/').filter(Boolean).pop() || '';
  if (slug && !proto) {
    let best = null, score = 3;
    PAGES.forEach(([href, label, keys]) => keys.forEach(k => {
      const d = dist(slug, k);
      if (d < score) { score = d; best = [href, label]; }
    }));
    if (best) { $('#dymLink').href = best[0]; $('#dymLink').textContent = best[1]; $('#dym').hidden = false; }
  }

  // ---- the empty frame: click to fill it with a project's phone screen ----
  const f = $('#frame');
  if (!f) return;
  const mid = f.parentElement, shot = f.querySelector('.shot-in'), tag = $('#frameTag'), dim = $('#frameDim'), open = $('#frameOpen');
  const WORK = [['rift', 'Rift'], ['innerwhispers', 'InnerWhispers'], ['tend', 'Tend'], ['fern', 'Fern.ai'], ['feeds', 'Feeds the Good'],
    ['draksharamam', 'The Draksharamam Cafe'], ['indus', 'Indus Defence Tutor'], ['techm', 'TechM Internship Portal'], ['kulfi', 'Kulfi Club']];
  let i = Math.floor(Math.random() * WORK.length);
  f.addEventListener('click', () => {
    const [id, name] = WORK[i++ % WORK.length];
    const img = new Image();
    img.alt = ''; img.src = `assets/images/work/${id}-mobile.webp`;
    shot.replaceChildren(img);
    f.classList.add('filled'); mid.classList.add('filled');
    tag.textContent = `Frame 404 — ${name}`;
    dim.textContent = 'Click for another';
    open.href = `works.html#${id}`; open.textContent = `Open ${name} ↗`;
    f.setAttribute('aria-label', `Showing ${name}. Show another project`);
  });

  // the frame leans a little toward the cursor
  if (reduce) return;
  addEventListener('pointermove', e => {
    const r = f.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / innerWidth, dy = (e.clientY - (r.top + r.height / 2)) / innerHeight;
    f.style.transform = `translate(${dx * 24}px, ${dy * 18}px) rotate(${dx * 4}deg)`;
  });
})();
