const live = /(^|\.)eventsbymj\.ca$/.test(location.hostname);
if (!live) {
  const bar = document.createElement('div');
  bar.className = 'preview';
  bar.textContent = 'Private preview. The quote form does not send anything from this page.';
  document.body.prepend(bar);
}

// Mobile menu
{
  const top = document.querySelector('header.top'), btn = top.querySelector('.menu');
  const set = open => { top.classList.toggle('open', open); btn.setAttribute('aria-expanded', open); btn.textContent = open ? 'Close' : 'Menu'; };
  btn.addEventListener('click', () => set(!top.classList.contains('open')));
  top.querySelectorAll('nav a').forEach(a => a.addEventListener('click', () => set(false)));
}

// Balloon arch: frames load only when the section is near, then follow the scroll
{
  const arch = document.querySelector('.arch');
  if (arch && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const canvas = arch.querySelector('canvas'), ctx = canvas.getContext('2d');
    const steps = [...arch.querySelectorAll('.steps li')], still = arch.querySelector('.stage img');
    const count = 30, frames = [];
    let queued = false, ready = false;
    const draw = () => {
      queued = false;
      const box = arch.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -box.top / (box.height - innerHeight)));
      steps.forEach((s, i) => s.classList.toggle('on', i === Math.min(steps.length - 1, Math.floor(p * steps.length))));
      arch.classList.toggle('done', p > 0.82);
      if (ready) ctx.drawImage(frames[Math.round(Math.min(1, p / 0.8) * (count - 1))], 0, 0, canvas.width, canvas.height);
    };
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    const near = new IntersectionObserver(async seen => {
      if (!seen.some(s => s.isIntersecting)) return;
      near.disconnect();
      try {
        await Promise.all(Array.from({ length: count }, (_, i) => {
          const im = frames[i] = new Image();
          im.src = arch.dataset.frames + String(i).padStart(2, '0') + '.jpg';
          return im.decode();
        }));
        ready = true;
        still.style.visibility = 'hidden';
        ask();
      } catch (e) { /* the finished arch stays as a still picture */ }
    }, { rootMargin: '1200px' });
    near.observe(arch);
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    draw();
  }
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
