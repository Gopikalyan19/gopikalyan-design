// Legal pages (privacy.html, terms.html). Runs after site.js.
// highlight the section you're reading in the contents list
const tocLinks = $$('#toc a');
const secIO = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  tocLinks.forEach(a => a.classList.toggle('on', a.hash === '#' + e.target.id));
}), { rootMargin: '-35% 0px -60% 0px' });
$$('.legal-sec').forEach(s => secIO.observe(s));
