// Book-a-call widget: renders into #booker, and wires the video card (#callVideo) if it has a source.
// Uses $, $$ and reduce from site.js. Change availability in BOOK below.
(() => {
  const root = document.getElementById('booker');
  if (!root) return;

  const EMAIL = 'gopibussey@gmail.com';

  // Automatic emails via EmailJS (free: https://www.emailjs.com). Fill these in to switch them on.
  // ownerTemplate emails you about each booking; guestTemplate sends the visitor their confirmation.
  // Until publicKey is set, "Confirm booking" falls back to opening the visitor's email app.
  const MAIL = {
    publicKey: '',          // Account → General → Public key
    service: '',            // Email Services → Service ID (e.g. 'service_abc123')
    ownerTemplate: '',      // template that goes to you (To: gopibussey@gmail.com, Reply-To: {{reply_to}})
    guestTemplate: '',      // template that goes to the visitor (To: {{to_email}})
  };
  const mailReady = !!(MAIL.publicKey && MAIL.service && MAIL.ownerTemplate);
  const BOOK = {
    tz: 'Asia/Kolkata', tzLabel: 'IST', offset: 330,   // my time zone (UTC+5:30)
    start: 9 * 60, end: 18 * 60,                     // open from 09:00 to 18:00 IST
    days: [1, 2, 3, 4, 5, 6],                        // Mon–Sat open, Sunday off (0 = Sun)
    blocked: [],                                     // dates I'm away, e.g. '2026-12-25'
    ahead: 60,                                       // how many days ahead people can book
    notice: 60,                                      // minutes of notice needed for same-day calls
    types: [{ id: 'intro', label: 'Intro chat', min: 15 }, { id: 'project', label: 'Project call', min: 30 }],
  };

  // ---------- date helpers (all calendar maths in UTC so no local DST surprises) ----------
  const pad = n => String(n).padStart(2, '0');
  const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  const parts = key => key.split('-').map(Number);
  const utcDay = (y, m, d) => new Date(Date.UTC(y, m, d));
  const hm = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const myNow = () => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: BOOK.tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(new Date()).map(x => [x.type, +x.value]));
    return { y: p.year, m: p.month - 1, d: p.day, min: (p.hour % 24) * 60 + p.minute };
  };
  const now = myNow();
  const todayKey = iso(now.y, now.m, now.d);
  const last = utcDay(now.y, now.m, now.d + BOOK.ahead);
  const lastKey = iso(last.getUTCFullYear(), last.getUTCMonth(), last.getUTCDate());
  const longDate = key => { const [y, m, d] = parts(key); return utcDay(y, m - 1, d).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }); };
  const shortDate = (key) => { const [y, m, d] = parts(key); return utcDay(y, m - 1, d).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }); };

  // the visitor's own zone, to show "your time" when it differs from mine
  const visTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const slotDate = (key, min) => { const [y, m, d] = parts(key); return new Date(Date.UTC(y, m - 1, d, 0, min - BOOK.offset)); };
  const localFmt = new Intl.DateTimeFormat('en-GB', { timeZone: visTz, hour: '2-digit', minute: '2-digit', hour12: false });
  const localDay = new Intl.DateTimeFormat('en-US', { timeZone: visTz, weekday: 'short' });
  const myDay = new Intl.DateTimeFormat('en-US', { timeZone: BOOK.tz, weekday: 'short' });
  const differs = (() => { const t = new Date(); return localFmt.format(t) !== new Intl.DateTimeFormat('en-GB', { timeZone: BOOK.tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(t); })();
  const yours = (key, min) => { const t = slotDate(key, min); const dd = localDay.format(t) !== myDay.format(t) ? ' ' + localDay.format(t) : ''; return localFmt.format(t) + dd; };
  const zoneName = (visTz.split('/').pop() || 'your time').replace(/_/g, ' ');

  // ---------- state ----------
  let type = BOOK.types[0], view = { y: now.y, m: now.m }, selDay = null, selTime = null, showLocal = false, stage = 'pick', guest = null;

  const slotsFor = key => {
    const out = [];
    for (let m = BOOK.start; m + type.min <= BOOK.end; m += 15) if (key !== todayKey || m >= now.min + BOOK.notice) out.push(m);
    return out;
  };
  const dayOpen = key => {
    const [y, m, d] = parts(key), wd = utcDay(y, m - 1, d).getUTCDay();
    return key >= todayKey && key <= lastKey && BOOK.days.includes(wd) && !BOOK.blocked.includes(key) && slotsFor(key).length > 0;
  };

  // ---------- markup ----------
  root.innerHTML = `
    <div class="bk-top">
      <ol class="bk-steps" aria-label="Steps">
        <li data-step="1"><span>01</span> Day</li><li data-step="2"><span>02</span> Time</li><li data-step="3"><span>03</span> Details</li><li data-step="4"><span>04</span> Booked</li>
      </ol>
      <div class="bk-types" role="radiogroup" aria-label="Call length">
        ${BOOK.types.map((t, i) => `<button type="button" role="radio" aria-checked="${!i}" data-type="${t.id}">${t.label} <em>${t.min}′</em></button>`).join('')}
      </div>
    </div>
    <div class="bk-body">
      <div class="bk-cal">
        <div class="bk-head">
          <button type="button" class="bk-nav" data-dir="-1" aria-label="Previous month"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
          <p class="bk-month" aria-live="polite"></p>
          <button type="button" class="bk-nav" data-dir="1" aria-label="Next month"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        </div>
        <div class="bk-grid bk-wd" aria-hidden="true"><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span></div>
        <div class="bk-grid bk-days" role="group" aria-label="Choose a day"></div>
        <p class="bk-legend"><span><i class="dot"></i>Today</span><span><s>17</s>Unavailable</span></p>
      </div>
      <div class="bk-side">
        <div class="bk-side-head">
          <p class="bk-day-label"></p>
          ${differs ? `<div class="bk-zone" role="radiogroup" aria-label="Show times in"><button type="button" role="radio" aria-checked="true" data-local="0">${BOOK.tzLabel}</button><button type="button" role="radio" aria-checked="false" data-local="1">${zoneName}</button></div>` : `<p class="bk-tz">${BOOK.tzLabel}</p>`}
        </div>
        <div class="bk-slots" role="group" aria-label="Choose a time"></div>
      </div>
    </div>
    <form class="bk-details" id="bkForm" novalidate hidden>
      <div class="bk-recap">
        <p class="bk-k">Your call</p>
        <p class="bk-r-type"></p>
        <p class="bk-r-date"></p>
        <p class="bk-r-time"></p>
        <p class="bk-r-local"></p>
        <ul class="bk-r-meta"><li>Google Meet</li><li>Invite by email</li></ul>
        <button type="button" class="bk-back ticks">← Change date or time</button>
      </div>
      <div class="bk-fields">
        <label class="bk-field" data-f="name"><span>Your name <i>*</i></span><input name="name" type="text" autocomplete="name" maxlength="80" placeholder="Asha Rao" required /><b class="bk-ferr">Tell me your name.</b></label>
        <label class="bk-field" data-f="email"><span>Email <i>*</i></span><input name="email" type="email" autocomplete="email" maxlength="120" placeholder="you@company.com" required /><b class="bk-ferr">Enter an email I can reply to.</b></label>
        <label class="bk-field" data-f="msg"><span>What would you like to talk about? <em>Optional</em></span><textarea name="msg" rows="3" maxlength="1000" placeholder="A line or two about your project helps me prepare."></textarea></label>
        <input name="company" type="text" tabindex="-1" autocomplete="off" class="bk-hp" aria-hidden="true" />
      </div>
    </form>
    <div class="bk-done" hidden tabindex="-1">
      <span class="bk-tick" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
      <h3 class="bk-done-h"></h3>
      <p class="bk-done-when"></p>
      <p class="bk-done-note"></p>
      <div class="bk-done-acts">
        <a class="bk-chip ticks bk-gcal" target="_blank" rel="noopener">Add to Google Calendar ↗</a>
        <button type="button" class="bk-chip ticks bk-ics">Download .ics</button>
        <button type="button" class="bk-chip ticks bk-again">Book another call</button>
      </div>
    </div>
    <div class="bk-foot">
      <div class="bk-sum" aria-live="polite"></div>
      <button type="button" class="bk-go ticks" disabled data-cursor="BOOK"><span class="bk-go-label">Continue</span><span class="bk-go-arr" aria-hidden="true">→</span></button>
    </div>`;

  const q = s => root.querySelector(s);
  const daysEl = q('.bk-days'), slotsEl = q('.bk-slots'), sumEl = q('.bk-sum'), go = q('.bk-go'), goLabel = q('.bk-go-label');
  const body = q('.bk-body'), form = q('#bkForm'), done = q('.bk-done'), foot = q('.bk-foot');
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const whenText = () => `${longDate(selDay)}, ${hm(selTime)}–${hm(selTime + type.min)} ${BOOK.tzLabel}`;

  function renderCal() {
    const { y, m } = view;
    q('.bk-month').textContent = utcDay(y, m, 1).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' });
    const nx = utcDay(y, m + 1, 1);
    q('[data-dir="-1"]').disabled = y === now.y && m === now.m;
    q('[data-dir="1"]').disabled = iso(nx.getUTCFullYear(), nx.getUTCMonth(), 1) > lastKey;
    daysEl.innerHTML = '';
    const first = utcDay(y, m, 1).getUTCDay(), count = utcDay(y, m + 1, 0).getUTCDate();
    for (let i = 0; i < first; i++) daysEl.append(document.createElement('span'));
    for (let d = 1; d <= count; d++) {
      const key = iso(y, m, d), b = document.createElement('button'), open = dayOpen(key);
      b.type = 'button'; b.className = 'bk-day'; b.textContent = d; b.dataset.key = key;
      b.disabled = !open;
      if (key < todayKey) b.classList.add('past');
      if (key === todayKey) b.classList.add('today');
      b.setAttribute('aria-pressed', key === selDay);
      b.setAttribute('aria-label', longDate(key) + (open ? '' : ', unavailable'));
      b.tabIndex = key === (selDay || '') ? 0 : -1;
      daysEl.append(b);
    }
    // keep one day reachable with Tab even when the selected day is in another month
    if (!daysEl.querySelector('[tabindex="0"]')) { const f = daysEl.querySelector('.bk-day:not(:disabled)'); if (f) f.tabIndex = 0; }
  }

  function renderSlots() {
    q('.bk-day-label').textContent = selDay ? shortDate(selDay) : 'Times';
    slotsEl.innerHTML = '';
    if (!selDay) { slotsEl.innerHTML = '<p class="bk-none">Pick a day to see open times.</p>'; return; }
    const groups = [['Morning', m => m < 12 * 60], ['Afternoon', m => m >= 12 * 60 && m < 17 * 60], ['Evening', m => m >= 17 * 60]];
    const list = slotsFor(selDay);
    groups.forEach(([name, test]) => {
      const g = list.filter(test);
      if (!g.length) return;
      const h = document.createElement('p'); h.className = 'bk-group'; h.textContent = name; slotsEl.append(h);
      g.forEach(min => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'bk-slot'; b.dataset.min = min;
        b.innerHTML = showLocal ? `${yours(selDay, min)}<small>${hm(min)} ${BOOK.tzLabel}</small>` : `${hm(min)}${differs ? `<small>${yours(selDay, min)} yours</small>` : ''}`;
        b.setAttribute('aria-pressed', min === selTime);
        slotsEl.append(b);
      });
    });
  }

  function renderSum() {
    const step = stage === 'done' ? 4 : stage === 'details' ? 3 : !selDay ? 1 : selTime == null ? 2 : 3;
    root.querySelectorAll('.bk-steps li').forEach(li => { const s = +li.dataset.step; li.classList.toggle('on', s === step); li.classList.toggle('done', s < step || stage === 'done'); });
    root.dataset.stage = stage;
    if (stage === 'details') {
      go.disabled = false; goLabel.textContent = 'Confirm booking';
      sumEl.innerHTML = mailReady ? '<p>I’ll email you a confirmation right away.</p><small>Your details are only used to arrange this call.</small>'
                                  : '<p>Your email app will open with the booking ready to send.</p><small>Your details are only used to arrange this call.</small>';
      return;
    }
    go.disabled = step < 3; goLabel.textContent = 'Continue';
    if (step === 1) sumEl.innerHTML = '<p>Pick a day to see the times.</p>';
    else if (step === 2) sumEl.innerHTML = `<p>Pick a time for <b>${longDate(selDay)}</b>.</p>`;
    else {
      const local = differs ? `<small>That’s ${yours(selDay, selTime)} in ${zoneName}.</small>` : '';
      sumEl.innerHTML = `<p>Your meeting is booked for <b>${longDate(selDay)}</b> at <b>${hm(selTime)}–${hm(selTime + type.min)} ${BOOK.tzLabel}</b>.</p>${local}`;
    }
  }

  // ---------- stages: pick → details → done ----------
  function setStage(next) {
    if (stage === 'pick' && next !== 'pick' && matchMedia('(min-width: 1024px)').matches) root.style.minHeight = root.offsetHeight + 'px';   // keep the card the same height
    if (next === 'pick') root.style.minHeight = '';
    stage = next;
    body.hidden = next !== 'pick';
    form.hidden = next !== 'details';
    done.hidden = next !== 'done';
    foot.hidden = next === 'done';
    q('.bk-types').style.visibility = next === 'pick' ? '' : 'hidden';
    if (next === 'details') {
      q('.bk-r-type').textContent = `${type.label} · ${type.min} min`;
      q('.bk-r-date').textContent = longDate(selDay);
      q('.bk-r-time').textContent = `${hm(selTime)}–${hm(selTime + type.min)} ${BOOK.tzLabel}`;
      q('.bk-r-local').textContent = differs ? `${yours(selDay, selTime)} your time (${zoneName})` : '';
      form.querySelector('input[name="name"]').focus({ preventScroll: true });
    }
    if (next === 'done') done.focus({ preventScroll: true });
    renderSum();
  }

  const renderAll = () => { renderCal(); renderSlots(); renderSum(); };

  function pickDay(key, focus) {
    const [y, m] = parts(key);
    selDay = key; selTime = null; view = { y, m: m - 1 };
    renderAll(); slotsEl.scrollTop = 0;
    if (focus) daysEl.querySelector(`[data-key="${key}"]`)?.focus();
  }

  // ---------- events ----------
  daysEl.addEventListener('click', e => { const b = e.target.closest('.bk-day'); if (b && !b.disabled) pickDay(b.dataset.key); });
  daysEl.addEventListener('keydown', e => {   // arrow keys move between open days
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    const b = e.target.closest('.bk-day');
    if (!step || !b) return;
    e.preventDefault();
    const [y, m, d] = parts(b.dataset.key);
    for (let i = 1; i <= BOOK.ahead; i++) {
      const t = utcDay(y, m - 1, d + step * i), k = iso(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
      if (k < todayKey || k > lastKey) return;
      if (dayOpen(k)) return pickDay(k, true);
    }
  });
  slotsEl.addEventListener('click', e => { const b = e.target.closest('.bk-slot'); if (!b) return; selTime = +b.dataset.min; renderSlots(); renderSum(); });
  root.querySelectorAll('.bk-nav').forEach(b => b.addEventListener('click', () => {
    const t = utcDay(view.y, view.m + +b.dataset.dir, 1); view = { y: t.getUTCFullYear(), m: t.getUTCMonth() }; renderCal();
  }));
  root.querySelectorAll('[data-type]').forEach(b => b.addEventListener('click', () => {
    type = BOOK.types.find(t => t.id === b.dataset.type);
    root.querySelectorAll('[data-type]').forEach(o => o.setAttribute('aria-checked', o === b));
    if (selTime != null && !slotsFor(selDay).includes(selTime)) selTime = null;
    renderAll();
  }));
  root.querySelectorAll('[data-local]').forEach(b => b.addEventListener('click', () => {
    showLocal = b.dataset.local === '1';
    root.querySelectorAll('[data-local]').forEach(o => o.setAttribute('aria-checked', o === b));
    renderSlots();
  }));

  // ---------- details form ----------
  const okEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
  const field = n => form.elements[n];
  function check() {
    const bad = [];
    if (field('name').value.trim().length < 2) bad.push('name');
    if (!okEmail(field('email').value)) bad.push('email');
    form.querySelectorAll('.bk-field').forEach(f => f.classList.toggle('bad', bad.includes(f.dataset.f)));
    if (bad.length) field(bad[0]).focus();
    return !bad.length;
  }
  ['name', 'email'].forEach(n => field(n).addEventListener('input', () => field(n).closest('.bk-field').classList.remove('bad')));

  function params() {
    const g = guest;
    return {
      to_name: g.name, to_email: g.email, from_name: g.name, reply_to: g.email, owner_email: EMAIL,
      call_type: type.label, duration: `${type.min} min`,
      call_date: longDate(selDay), call_time: `${hm(selTime)}–${hm(selTime + type.min)} ${BOOK.tzLabel}`,
      call_time_local: differs ? `${yours(selDay, selTime)} (${visTz})` : `${hm(selTime)} ${BOOK.tzLabel}`,
      message: g.msg || '(nothing added)',
    };
  }
  const emailjs = template => fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ service_id: MAIL.service, template_id: template, user_id: MAIL.publicKey, template_params: params() }),
  }).then(r => { if (!r.ok) throw new Error('send failed ' + r.status); });

  function mailtoFallback() {
    const g = guest;
    const text = [`Hi Gopi,`, ``, `I'd like to book a ${type.min}-minute ${type.label.toLowerCase()} on ${whenText()}` + (differs ? ` (${yours(selDay, selTime)} my time, ${zoneName}).` : '.'),
      ``, g.msg ? `About: ${g.msg}` : '', ``, g.name, g.email].join('\n').replace(/\n{3,}/g, '\n\n');
    location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(`${type.label} (${type.min} min) — ${whenText()}`)}&body=${encodeURIComponent(text)}`;
  }

  let busy = false;
  async function submit() {
    if (busy || !check()) return;
    if (field('company').value) return;   // a bot filled the hidden field
    guest = { name: field('name').value.trim(), email: field('email').value.trim(), msg: field('msg').value.trim() };
    if (!mailReady) { mailtoFallback(); showDone(false); return; }
    busy = true; go.disabled = true; goLabel.textContent = 'Booking…'; root.classList.add('busy');
    try {
      await emailjs(MAIL.ownerTemplate);
      if (MAIL.guestTemplate) await emailjs(MAIL.guestTemplate).catch(() => {});   // the booking still counts if only the copy fails
      showDone(true);
    } catch (err) {
      sumEl.innerHTML = `<p class="bk-fail">That didn’t go through. Check your connection and try again, or <button type="button" class="bk-mailto">email me instead</button>.</p>`;
      go.disabled = false; goLabel.textContent = 'Try again';
    } finally { busy = false; root.classList.remove('busy'); }
  }
  form.addEventListener('submit', e => { e.preventDefault(); submit(); });
  form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); submit(); } });
  sumEl.addEventListener('click', e => { if (e.target.closest('.bk-mailto')) { guest && mailtoFallback(); } });
  q('.bk-back').addEventListener('click', () => { setStage('pick'); slotsEl.querySelector('[aria-pressed="true"]')?.focus(); });

  go.addEventListener('click', () => {
    if (go.disabled) return;
    if (stage === 'pick') setStage('details');
    else if (stage === 'details') submit();
  });

  // ---------- done: confirmation + add to calendar ----------
  const stamp = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  function showDone(auto) {
    const first = guest.name.split(/\s+/)[0];
    q('.bk-done-h').textContent = auto ? `You’re booked, ${first}.` : `Almost there, ${first}.`;
    q('.bk-done-when').textContent = `${type.label} · ${whenText()}` + (differs ? ` · ${yours(selDay, selTime)} your time` : '');
    q('.bk-done-note').innerHTML = auto
      ? `A confirmation is on its way to <b>${esc(guest.email)}</b>. I’ll send the Google Meet link before the call.`
      : `Your email app should be open with the booking ready. Press send and I’ll confirm by email with a Google Meet link.`;
    const start = slotDate(selDay, selTime), end = slotDate(selDay, selTime + type.min);
    const title = `${type.label} with Gopi Kalyan`, details = `${type.min}-minute call. The Google Meet link will follow by email.`;
    q('.bk-gcal').href = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${stamp(start)}/${stamp(end)}&details=${encodeURIComponent(details)}`;
    q('.bk-ics').onclick = () => {
      const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//gopikalyan//booking//EN', 'BEGIN:VEVENT',
        `UID:${stamp(start)}-${Math.random().toString(36).slice(2)}@gopikalyan`, `DTSTAMP:${stamp(new Date())}`,
        `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`, `SUMMARY:${title}`, `DESCRIPTION:${details}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'call-with-gopi.ics';
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    setStage('done');
  }
  q('.bk-again').addEventListener('click', () => { form.reset(); guest = null; selTime = null; setStage('pick'); renderSlots(); });

  // start on the first open day
  for (let i = 0; i <= BOOK.ahead; i++) {
    const t = utcDay(now.y, now.m, now.d + i), k = iso(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
    if (dayOpen(k)) { const [y, m] = parts(k); view = { y, m: m - 1 }; selDay = k; break; }
  }
  renderAll();

  // ---------- video card: plays once a src is set on its <source> ----------
  const vid = document.getElementById('callVideo');
  const src = vid && vid.querySelector('source');
  if (src && src.getAttribute('src')) {
    const byId = id => document.getElementById(id);
    const cardEl = byId('vidCard'), tog = byId('vidToggle'), sound = byId('vidSound'), big = byId('vidBig'), hint = byId('vidHint');
    const prog = byId('vidProg'), fill = byId('vidFill'), time = byId('vidTime');
    vid.hidden = false; byId('vidEmpty').hidden = true; byId('vidCtl').hidden = false;
    const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    let userPaused = false;
    const sync = () => {
      cardEl.classList.toggle('playing', !vid.paused);
      cardEl.classList.toggle('sound', !vid.muted);
      tog.setAttribute('aria-label', vid.paused ? 'Play' : 'Pause');
      sound.setAttribute('aria-label', vid.muted ? 'Turn sound on' : 'Turn sound off');
      big.hidden = !vid.paused;
      hint.hidden = vid.paused || !vid.muted;
    };
    const tick = () => {
      const d = vid.duration || 0, t = vid.currentTime || 0, p = d ? t / d * 100 : 0;
      fill.style.width = p + '%';
      prog.setAttribute('aria-valuenow', Math.round(p));
      time.textContent = d ? `${mmss(t)} / ${mmss(d)}` : mmss(t);
    };
    const playWithSound = () => { vid.muted = false; userPaused = false; vid.play().catch(() => {}); sync(); };
    tog.addEventListener('click', () => { if (vid.paused) { userPaused = false; vid.play().catch(() => {}); } else { userPaused = true; vid.pause(); } });
    sound.addEventListener('click', () => { vid.muted = !vid.muted; if (vid.paused) { userPaused = false; vid.play().catch(() => {}); } sync(); });
    big.addEventListener('click', playWithSound);
    hint.addEventListener('click', playWithSound);
    vid.addEventListener('click', () => { if (vid.muted) playWithSound(); else { userPaused = true; vid.pause(); } });
    const seek = x => { const r = prog.getBoundingClientRect(); if (vid.duration) vid.currentTime = Math.min(Math.max((x - r.left) / r.width, 0), 1) * vid.duration; tick(); };
    prog.addEventListener('click', e => seek(e.clientX));
    prog.addEventListener('keydown', e => {
      if (!vid.duration) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); vid.currentTime += e.key === 'ArrowRight' ? 2 : -2; tick(); }
    });
    ['play', 'pause', 'volumechange'].forEach(ev => vid.addEventListener(ev, sync));
    ['timeupdate', 'loadedmetadata', 'seeked'].forEach(ev => vid.addEventListener(ev, tick));
    // show the first frame instead of a black card until it plays
    vid.addEventListener('loadedmetadata', () => { if (vid.paused && !vid.currentTime) vid.currentTime = .05; }, { once: true });
    if (!(typeof reduce !== 'undefined' && reduce)) {   // only play while it's on screen, unless the visitor paused it
      new IntersectionObserver(([e]) => { if (e.isIntersecting) { if (!userPaused) vid.play().catch(() => {}); } else vid.pause(); }, { threshold: .3 }).observe(vid);
    }
    sync(); tick();
  }

  // ---------- keep the video card the same shape as the video ----------
  // Desktop: the card is as tall as the calendar, and its width follows the video's proportions.
  const card = document.getElementById('vidCard');
  if (card) {
    const wide = matchMedia('(min-width: 1024px)');
    let ratio = 480 / 848;
    const fit = () => {
      if (!wide.matches) { card.style.width = ''; return; }
      const w = Math.round(root.offsetHeight * ratio);
      if (Math.abs(card.offsetWidth - w) > 2) card.style.width = w + 'px';
    };
    const useVideo = () => { if (vid && vid.videoWidth) { ratio = vid.videoWidth / vid.videoHeight; fit(); } };
    if (vid) vid.addEventListener('loadedmetadata', useVideo);
    useVideo();
    new ResizeObserver(fit).observe(root);
    wide.addEventListener('change', fit);
    fit();
  }
})();
