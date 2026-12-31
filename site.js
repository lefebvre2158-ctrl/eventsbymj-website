// Motion: on, unless the visitor's device asks for less. The button in the opening overrides that, and is remembered
let motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
try { if (localStorage.getItem('motion')) motion = localStorage.getItem('motion') === 'on'; } catch (err) { /* private browsing */ }

const live = /(^|\.)eventsbymj\.ca$/.test(location.hostname);
if (!live) {
  const bar = document.createElement('div');
  bar.className = 'preview';
  bar.textContent = 'Private preview. The quote form does not send anything from this page.' + (motion ? '' : ' Your device has Reduce Motion on, so press Play films to see it move.');
  document.body.prepend(bar);
}

// Mobile menu
{
  const top = document.querySelector('header.top'), btn = top.querySelector('.menu');
  const set = open => { top.classList.toggle('open', open); btn.setAttribute('aria-expanded', open); btn.textContent = open ? 'Close' : 'Menu'; };
  btn.addEventListener('click', () => set(!top.classList.contains('open')));
  top.querySelectorAll('nav a').forEach(a => a.addEventListener('click', () => set(false)));
}

// Portfolio: show one kind of event, or everything
document.addEventListener('click', e => {
  const btn = e.target.closest('.kindof button, .every');
  if (!btn) return;
  const box = btn.closest('section'), list = box.querySelector('.folio'), more = box.querySelector('.every');
  if (btn === more) { list.classList.remove('short'); more.parentNode.hidden = true; return; }
  const kind = btn.dataset.show;
  box.querySelectorAll('.kindof button').forEach(b => b.setAttribute('aria-pressed', b === btn));
  list.querySelectorAll('figure').forEach(f => { f.hidden = kind !== 'all' && !f.dataset.kind.split(' ').includes(kind); });
  list.classList.toggle('short', kind === 'all');
  more.parentNode.hidden = kind !== 'all';
});

// A link such as portfolio/#weddings opens on that kind of event
const pickKind = () => { const b = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (b && b.dataset.show) { b.click(); b.closest('section').scrollIntoView(); } };
addEventListener('hashchange', pickKind); pickKind();

// Any photo opens whole, with its neighbours a step away
{
  const box = document.createElement('dialog');
  box.className = 'light';
  box.setAttribute('aria-label', 'Photo');
  box.innerHTML = '<button type="button" class="shut">Close</button><img alt=""><p aria-live="polite"></p><div><button type="button" data-step="-1">Previous</button> <button type="button" data-step="1">Next</button></div>';
  document.body.append(box);
  let set = [], at = 0;
  const show = i => {
    at = (i + set.length) % set.length;
    const from = set[at].querySelector('img'), to = box.querySelector('img');
    to.src = from.src; to.alt = from.alt;
    box.querySelector('p').textContent = set[at].closest('figure').querySelector('figcaption').textContent;
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a.zoom');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || !box.showModal) return;
    e.preventDefault();
    set = [...a.closest('section').querySelectorAll('a.zoom')].filter(z => z.offsetParent);
    show(set.indexOf(a)); box.showModal();
  });
  box.addEventListener('click', e => {
    const step = e.target.dataset.step;
    if (step) show(at + Number(step)); else if (e.target === box || e.target.className === 'shut') box.close();
  });
  box.addEventListener('keydown', e => { if (e.key === 'ArrowRight') show(at + 1); if (e.key === 'ArrowLeft') show(at - 1); });
}

// The films, and the word a visitor writes in balloons
{
  const desk = document.querySelector('.desk');
  if (desk) {
    const word = desk.querySelector('#balloon-word'), one = desk.querySelector('#own-1'), two = desk.querySelector('#own-2');
    const sets = [...desk.querySelectorAll('.sets button')];
    const shade = (h, k) => '#' + [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16); return Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, '0'); }).join('');
    let chosen = '', wait;
    const paint = (list, name, btn) => { Balloons.setPalette(list); chosen = name; desk.querySelector('.named').textContent = btn ? name : 'your own'; sets.forEach(b => b.setAttribute('aria-pressed', b === btn)); };
    sets.forEach(b => b.addEventListener('click', () => paint(b.dataset.colours.split(' '), b.getAttribute('aria-label'), b)));
    const own = () => paint([one.value, two.value, '#f7f1ea', shade(two.value, .35), shade(one.value, .4)], 'Our colours: ' + one.value + ' and ' + two.value);
    one.addEventListener('input', own); two.addEventListener('input', own);
    word.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(() => Balloons.setWord(word.value.trim().toUpperCase() || word.placeholder), 350); });
    Balloons.setWord(word.placeholder);
    document.querySelector('[data-look]').addEventListener('click', () => {
      const biz = document.getElementById('kind-biz');
      if (!biz) return;
      biz.checked = true; biz.dispatchEvent(new Event('change'));
      if (chosen) document.getElementById('colours').value = chosen;
    });
  }
  const btn = document.querySelector('.play') || document.createElement('button'), films = [...document.querySelectorAll('#main video')], seen = new Set();
  const roll = f => { if (motion && seen.has(f)) f.play().catch(() => {}); else f.pause(); };
  const watch = new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); roll(e.target); }), { rootMargin: '200px' });
  films.forEach(f => { f.muted = true; watch.observe(f); });
  const move = on => {
    document.documentElement.classList.toggle('motion', on);
    btn.textContent = on ? (films.length ? 'Pause films' : 'Pause motion') : (films.length ? 'Play films' : 'Play motion');
    films.forEach(roll);
    if (on) Balloons.play(); else Balloons.still();
  };
  btn.addEventListener('click', () => {
    motion = !motion;
    try { localStorage.setItem('motion', motion ? 'on' : 'off'); } catch (err) { /* private browsing */ }
    move(motion);
  });
  const go = () => { Balloons.start(); move(motion); };
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 500 }); else setTimeout(go, 60);
  const quote = document.getElementById('quote'), dock = document.querySelector('.dock');
  new IntersectionObserver(e => dock.classList.toggle('off', e[0].isIntersecting), { rootMargin: '0px 0px -45% 0px' }).observe(quote);
}

// Dates Maja can't take. The site is sent dates only, and shows none at all when the list is missing or old
{
  const box = document.querySelector('.dates');
  const draw = ({ updated, dates }) => {
    const taken = new Set(dates), cal = box.querySelector('.cal'), field = document.getElementById('event-date');
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton' }).format(new Date());
    const say = (iso, how) => new Date(iso + 'T12:00Z').toLocaleDateString('en-CA', { timeZone: 'UTC', ...how });
    const long = iso => say(iso, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
    const [year, month] = today.split('-').map(Number), ahead = 7, wide = matchMedia('(min-width: 761px)');
    let at = 0, picked = '';

    const table = step => {
      const first = new Date(Date.UTC(year, month - 1 + step, 1)), days = new Date(Date.UTC(year, month + step, 0)).getUTCDate();
      const body = el('tbody'), cells = Array.from({ length: first.getUTCDay() }, () => el('td'));
      for (let d = 1; d <= days; d++) {
        const iso = new Date(Date.UTC(year, month - 1 + step, d)).toISOString().slice(0, 10);
        let day;
        if (iso < today) day = el('span', { className: 'gone' }, String(d));
        else if (taken.has(iso)) day = el('span', { className: 'shut-day' }, el('span', {}, String(d), el('span', { className: 'vh' }, ', unavailable')));
        else {
          day = el('button', { type: 'button' }, String(d));
          day.dataset.day = iso; day.setAttribute('aria-label', 'Ask about ' + long(iso)); day.setAttribute('aria-pressed', iso === picked);
        }
        cells.push(el('td', {}, day));
      }
      while (cells.length) body.append(el('tr', {}, ...cells.splice(0, 7)));
      const head = el('tr', {}, ...[['S', 'Sunday'], ['M', 'Monday'], ['T', 'Tuesday'], ['W', 'Wednesday'], ['T', 'Thursday'], ['F', 'Friday'], ['S', 'Saturday']].map(([s, full]) => { const th = el('th', { scope: 'col' }, s); th.setAttribute('aria-label', full); return th; }));
      return el('table', {}, el('caption', {}, say(first.toISOString().slice(0, 10), { month: 'long', year: 'numeric' })), el('thead', {}, head), body);
    };

    const back = el('button', { type: 'button' }, 'Earlier'), on = el('button', { type: 'button' }, 'Later');
    const months = el('div', { className: 'months' }), told = el('p', {}, 'Choose a date to ask about it.'), ask = el('a', { className: 'btn', href: '#quote', hidden: true }, 'Ask about this date');
    told.setAttribute('aria-live', 'polite');
    const turn = step => { const last = ahead - (wide.matches ? 2 : 1); at = Math.min(Math.max(at + step, 0), last); months.replaceChildren(table(at), ...(wide.matches ? [table(at + 1)] : [])); back.disabled = at === 0; on.disabled = at === last; };
    back.addEventListener('click', () => turn(-1)); on.addEventListener('click', () => turn(1)); wide.addEventListener('change', () => turn(0));
    const mark = () => months.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.day === picked));
    const note = el('p', { className: 'date-note' }); note.setAttribute('aria-live', 'polite');
    if (field) field.after(note);
    const check = () => { note.textContent = field && taken.has(field.value) ? 'Maja is unavailable on this date. If yours can move, send the request and say so.' : ''; };
    months.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      picked = b.dataset.day; mark();
      told.textContent = long(picked) + ' is in your request. Maja will confirm whether she can take it on.'; ask.hidden = false;
      if (field) { field.value = picked; check(); }
    });
    if (field) field.addEventListener('input', () => { check(); picked = taken.has(field.value) ? '' : field.value; mark(); });

    turn(Number(today.slice(8)) > 24 ? 1 : 0); // late in the month, open on the next one
    cal.replaceChildren(el('div', { className: 'turner' }, back, on), months, el('div', { className: 'chosen' }, told, ask));
    box.querySelector('.lede').textContent = 'Struck-out dates are unavailable. Choose any other date and ask Maja about it.';
    box.querySelector('.stack').append(
      el('ul', { className: 'key' }, el('li', {}, el('i', { className: 'no' }), 'Unavailable'), el('li', {}, el('i'), 'Ask about this date')),
      el('p', { className: 'asof' }, 'Last updated ' + new Date(updated).toLocaleDateString('en-CA', { timeZone: 'America/Edmonton', month: 'long', day: 'numeric', year: 'numeric' }) + '.'));
  };
  if (box) fetch('/api/dates').then(r => r.json()).then(d => { if (Array.isArray(d.dates)) draw(d); }).catch(() => { /* the page already asks visitors to send their date */ });
}

// Quote form
{
  const form = document.getElementById('quote-form');
  if (form) {
    const kind = () => form.querySelector('[name="Request type"]:checked').value;
    const type = form.querySelector('#event-type');
    const options = {
      Business: ['Grand opening or open house', 'Holiday or staff party', 'Conference or meeting', 'Gala or awards night', 'Brand activation', 'Seasonal or recurring décor', 'Something else'],
      Private: ['Birthday', 'Baby shower or gender reveal', 'Bridal shower or wedding', 'Baptism', 'Anniversary', 'Number or themed stack', 'Something else']
    };
    const sync = () => {
      const biz = kind() === 'Business';
      form.querySelectorAll('[data-biz]').forEach(el => { el.hidden = !biz; el.querySelectorAll('input,select').forEach(i => { i.disabled = !biz; }); });
      form.querySelectorAll('[data-private]').forEach(el => { el.hidden = biz; el.querySelector('input').disabled = biz; });
      type.replaceChildren(new Option('Choose one', ''), ...options[kind()].map(o => new Option(o)));
      if (biz && form.dataset.type) type.value = form.dataset.type;
      form.querySelector('[name=_subject]').value = biz ? 'Corporate quote request from the website' : 'Private event request from the website';
    };
    form.querySelectorAll('[name="Request type"]').forEach(r => r.addEventListener('change', sync));
    sync();
    // The same request as a ready-to-send email, for when the form service is down
    const byEmail = () => {
      const lines = [...new FormData(form)].filter(([k, v]) => v && !k.startsWith('_')).map(([k, v]) => `${k === 'name' ? 'Name' : k === 'email' ? 'Email' : k}: ${v}`);
      return `mailto:eventsbymj.edmonton@gmail.com?subject=${encodeURIComponent(form.querySelector('[name=_subject]').value)}&body=${encodeURIComponent(lines.join('\r\n'))}`;
    };
    // Shows a message that ends with the email and phone alternatives
    const say = (msg, before, after) => {
      const mail = document.createElement('a'), call = document.createElement('a');
      mail.href = byEmail(); mail.textContent = 'email it to Maja';
      call.href = 'tel:+17809012218'; call.textContent = '(780) 901-2218';
      msg.replaceChildren(before, mail, ' at eventsbymj.edmonton@gmail.com, or call ', call, after);
    };
    let sending = false;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (sending) return;
      sending = true;
      const btn = form.querySelector('button'), msg = form.querySelector('.msg');
      btn.disabled = true; btn.textContent = 'Sending'; msg.textContent = 'Sending your request. This can take up to a minute.';
      // The mail service can take over a minute and still succeed, so keep the request open and keep the visitor informed
      let dots = 0;
      const tick = setInterval(() => { dots = (dots + 1) % 4; btn.textContent = 'Sending' + '.'.repeat(dots); }, 600);
      const slow = setTimeout(() => say(msg, 'Still sending. It is slower than usual, so please keep this page open. If you would rather not wait, ', '.'), 15000);
      const stop = new AbortController(), giveUp = setTimeout(() => stop.abort(), 120000);
      try {
        if (live) {
          const r = await fetch('https://formsubmit.co/ajax/eventsbymj.edmonton@gmail.com', {
            method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(Object.fromEntries(new FormData(form))), signal: stop.signal
          });
          const d = await r.json();
          if (!r.ok || String(d.success) !== 'true') throw new Error('not sent');
        }
        const ok = document.createElement('div'), h = document.createElement('h3'), p = document.createElement('p');
        ok.className = 'sent'; ok.tabIndex = -1;
        h.textContent = live ? 'Your request is on its way' : 'Preview only: nothing was sent';
        p.textContent = 'Maja will read it and reply by email with questions or a proposal. If your date is close, call (780) 901-2218.';
        const more = document.createElement('p'), mail = document.createElement('a');
        mail.href = 'mailto:eventsbymj.edmonton@gmail.com?subject=Inspiration%20photos'; mail.textContent = 'eventsbymj.edmonton@gmail.com';
        more.append('Have photos that show what you like? Send them to ', mail, '.');
        ok.append(h, p, more); form.replaceWith(ok); ok.focus();
      } catch (err) {
        say(msg, 'We could not confirm that your request was sent. Everything you typed is still here. You can try again, ', '.');
        btn.disabled = false; btn.textContent = 'Try again';
      } finally {
        clearInterval(tick); clearTimeout(slow); clearTimeout(giveUp); sending = false;
      }
    });
  }
}
