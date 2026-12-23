// 404 page. Runs after site.js.
// the empty frame leans a little toward the cursor
(() => {
  const f = $('#frame');
  if (!f || reduce) return;
  addEventListener('pointermove', e => {
    const r = f.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / innerWidth, dy = (e.clientY - (r.top + r.height / 2)) / innerHeight;
    f.style.transform = `translate(${dx * 24}px, ${dy * 18}px) rotate(${dx * 4}deg)`;
  });
})();
