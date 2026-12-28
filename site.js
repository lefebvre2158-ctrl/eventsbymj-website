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
  const btn = document.querySelector('.play'), films = [...document.querySelectorAll('#main video')], seen = new Set();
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

// Quote form
{
  const form = document.getElementById('quote-form');
  if (form) {
    const kind = () => form.querySelector('[name="Request type"]:checked').value;
    const type = form.querySelector('#event-type');
    const options = {
      Business: ['Grand opening or open house', 'Holiday or staff party', 'Conference or meeting', 'Gala or awards night', 'Brand activation', 'Seasonal or recurring décor', 'Something else'],
      Private: ['Birthday', 'Baby shower or gender reveal', 'Bridal shower or wedding', 'Baptism', 'Number or themed stack', 'Something else']
    };
    const sync = () => {
      const biz = kind() === 'Business';
      form.querySelectorAll('[data-biz]').forEach(el => { el.hidden = !biz; el.querySelectorAll('input,select').forEach(i => { i.disabled = !biz; }); });
      type.replaceChildren(new Option('Choose one', ''), ...options[kind()].map(o => new Option(o)));
      form.querySelector('[name=_subject]').value = biz ? 'Corporate quote request from the website' : 'Private event request from the website';
    };
    form.querySelectorAll('[name="Request type"]').forEach(r => r.addEventListener('change', sync));
    sync();
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const btn = form.querySelector('button'), msg = form.querySelector('.msg');
      btn.disabled = true; btn.textContent = 'Sending'; msg.textContent = '';
      try {
        if (live) {
          const r = await fetch('https://formsubmit.co/ajax/eventsbymj.edmonton@gmail.com', {
            method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(Object.fromEntries(new FormData(form)))
          });
          const d = await r.json();
          if (!r.ok || String(d.success) !== 'true') throw new Error('not sent');
        }
        const ok = document.createElement('div'), h = document.createElement('h3'), p = document.createElement('p');
        ok.className = 'sent'; ok.tabIndex = -1;
        h.textContent = live ? 'Your request is on its way' : 'Preview only: nothing was sent';
        p.textContent = 'Maja will read it and reply by email with questions or a proposal. If your date is close, call (780) 901-2218.';
        ok.append(h, p); form.replaceWith(ok); ok.focus();
      } catch (err) {
        msg.textContent = 'That did not send. Please try again, or call (780) 901-2218.';
        btn.disabled = false; btn.textContent = 'Send request';
      }
    });
  }
}
