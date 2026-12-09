// Page interactions: scroll progress, section nav, reveal on scroll, and the
// timeline (links that open an experiment, filter by question, expand all).
// Data loading stays in portal.js and benchmark.js.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* scroll progress, sticky nav border, hero float */
  const bar = $('.scrollbar'), nav = $('.nav'), art = $('.hero-art img');
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty('--p', max > 0 ? Math.min(1, scrollY / max) : 0);
    nav.classList.toggle('scrolled', scrollY > 8);
    if (art && !calm) art.style.setProperty('--float', Math.min(scrollY, 900) * -0.08 + 'px');
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* active section in the nav */
  const links = new Map($$('.nav nav a').map(a => [a.getAttribute('href').slice(1), a]));
  const spy = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      links.forEach(a => a.classList.remove('active'));
      const link = links.get(e.target.id);
      link?.classList.add('active');
      // on a phone the nav scrolls sideways: keep the current section in sight
      const strip = link?.parentElement;
      if (strip && strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: link.offsetLeft - (strip.clientWidth - link.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });

  /* reveal on scroll */
  if (!calm) {
    const targets = $$('.section h2, .finding, .ev-block > h3, .viewer, .log-day');
    targets.forEach(el => el.classList.add('reveal'));
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px' });
    targets.forEach(el => io.observe(el));
  }

  /* a link to an experiment opens it, wherever it is folded away */
  const log = $('#log');
  const filterTo = q => {
    $$('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === q)));
    log.classList.toggle('filtered', q !== 'all');
    $$('[data-q]', log).forEach(el => { el.hidden = q !== 'all' && el.dataset.q !== q; });
    $$('.log-day', log).forEach(day => {
      day.hidden = q !== 'all' && !$$('[data-q]', day).some(el => !el.hidden);
    });
  };
  const openAt = (id, smooth) => {
    const target = id && document.getElementById(id);
    if (!target) return;
    if (log.contains(target) && target.closest('[hidden]')) filterTo('all');
    for (let d = target.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
    target.closest('.reveal')?.classList.add('in');
    target.scrollIntoView({ behavior: smooth && !calm ? 'smooth' : 'instant', block: 'start' });
    hold(target);
  };
  // charts and images load late and push the target down: keep it in place for a few seconds, until the reader moves
  let holding;
  const hold = target => {
    holding?.();
    let checks = 0;
    const timer = setInterval(() => {
      if (++checks < 5) return; // let a smooth scroll land first
      target.scrollIntoView({ behavior: 'instant', block: 'start' });
      if (checks > 20) stop();
    }, 250);
    const types = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    const stop = () => { clearInterval(timer); types.forEach(type => removeEventListener(type, stop)); holding = null; };
    types.forEach(type => addEventListener(type, stop, { passive: true }));
    holding = stop;
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.dataset.play !== undefined || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const id = decodeURIComponent(a.getAttribute('href').slice(1));
    if (!document.getElementById(id)?.closest('details')) return; // plain anchors keep the browser's behaviour
    e.preventDefault();
    history.pushState(null, '', '#' + id);
    openAt(id, true);
  });
  const openHash = () => openAt(decodeURIComponent(location.hash.slice(1)), false);
  addEventListener('hashchange', openHash);
  addEventListener('popstate', openHash);
  if (location.hash) openHash();

  /* timeline: filter by question, expand / collapse all */
  $$('[data-filter]').forEach(b => b.addEventListener('click', () => filterTo(b.dataset.filter)));
  const toggle = $('#toggle-all');
  toggle?.addEventListener('click', () => {
    const all = $$('.exp', log).filter(d => !d.hidden);
    const open = all.some(d => !d.open);
    all.forEach(d => { d.open = open; });
    toggle.textContent = open ? 'Collapse all' : 'Expand all';
  });
})();

// ---------- story, delivery pulse, rig explorer, replay playback ----------
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* story: the sticky picture follows the beat in the middle of the screen */
  const beats = $$('.beat'), layers = $$('.frame .layer'), dots = $$('.dots li');
  const show = n => {
    beats.forEach(b => b.classList.toggle('on', b.dataset.step == n));
    layers.forEach(l => l.classList.toggle('on', l.dataset.step == n));
    dots.forEach((d, i) => d.classList.toggle('on', i == n));
  };
  const storyIO = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && show(e.target.dataset.step)), { rootMargin: '-45% 0px -45% 0px' });
  beats.forEach(b => storyIO.observe(b));
  show(0);

  /* delivery pulse: ~100 DoorDash orders per second (3.17 B in 2025).
     The grid is one second of orders: it fills once, in a slow diagonal wave, then stays still.
     The counter steps by 100 once a second rather than racing every frame. */
  const grid = $('#pulse-grid'), count = $('#pulse-count');
  if (grid && count) {
    const cells = Array.from({ length: 100 }, (_, i) => {
      const c = grid.appendChild(document.createElement('i'));
      if (!calm) c.style.transitionDelay = `${(i % 10 + Math.floor(i / 10)) * 55}ms`;
      return c;
    });
    const t0 = performance.now();
    const update = () => { count.textContent = (Math.floor((performance.now() - t0) / 1000) * 100).toLocaleString('en-US'); };
    update();
    setInterval(update, 1000);
    new IntersectionObserver(([e], io) => {
      if (!e.isIntersecting) return;
      cells.forEach(c => c.classList.add('lit'));
      io.disconnect();
    }, { threshold: 0.35 }).observe(grid);
  }

  /* rig explorer: pick a relative camera angle and spacing, see what that walk measured */
  const rig = $('#rig');
  if (rig) fetch('ll2-assets/results.json').then(r => r.ok ? r.json() : Promise.reject()).then(rows => {
    const data = {};
    for (const r of rows) {
      const angle = r.mm > 3000 ? 30 : 60, mm = r.mm % 3000;
      data[angle + '/' + mm] = { angle, mm, gain: r.gain, err: r.audit?.after, speed: (r.speed[0] + r.speed[1]) / 2 };
    }
    const angles = [30, 60], spacings = [75, 90, 110, 130, 170];
    let angle = 60, mm = 75;
    rig.innerHTML = `
      <div class="rig-controls">
        <span class="rig-label">Angle</span><div class="seg" data-k="angle">${angles.map(a => `<button type="button" data-v="${a}">${a}°</button>`).join('')}</div>
        <span class="rig-label">Spacing</span><div class="seg" data-k="mm">${spacings.map(s => `<button type="button" data-v="${s}">${s} mm</button>`).join('')}</div>
      </div>
      <svg viewBox="0 0 400 190" role="img" aria-label="Top view of the two phones">
        <defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#9a9aa0"/></marker></defs>
        <line x1="40" y1="160" x2="40" y2="40" stroke="#9a9aa0" stroke-width="1.5" marker-end="url(#ah)"/>
        <text x="50" y="44" font-size="11" fill="#6b6b70">walking</text>
        ${['zoe', 'lisa'].map((who, i) => `
        <g class="phone" data-who="${who}">
          <path class="cone" d="M0 0 L-46 -96 A104 104 0 0 1 46 -96 Z" style="fill:var(${i ? '--lisa' : '--zoe'});stroke:var(${i ? '--lisa' : '--zoe'})" fill-opacity=".12" stroke-opacity=".5" stroke-dasharray="3 4"/>
          <rect x="-8" y="-4" width="16" height="26" rx="4" fill="#0b0b0c"/>
          <text y="40" font-size="11" text-anchor="middle" fill="#6b6b70">${i ? 'Lisa' : 'Zoe'}</text>
        </g>`).join('')}
        <g class="dim"><line y1="150" y2="150" stroke="#0b0b0c"/><text y="168" font-size="12" text-anchor="middle" fill="#0b0b0c"></text></g>
      </svg>
      <dl class="rig-read">
        <div><dt>Added occupied cells</dt><dd data-r="gain"></dd></div>
        <div><dt>Held-out mismatch</dt><dd data-r="err"></dd></div>
        <div><dt>Walking speed</dt><dd data-r="speed"></dd></div>
      </dl>
      <p class="rig-note">Top view is schematic: phones turned apart by the relative angle, gap drawn to scale. Values from single walks in LL2.</p>`;
    const set = (k, v) => {
      if (k === 'angle') { angle = v; if (!data[angle + '/' + mm]) mm = spacings.find(s => data[angle + '/' + s]); }
      else mm = v;
      render();
    };
    $$('.seg', rig).forEach(seg => seg.addEventListener('click', e => {
      const b = e.target.closest('button'); if (b && !b.disabled) set(seg.dataset.k, Number(b.dataset.v));
    }));
    function render() {
      const d = data[angle + '/' + mm];
      $$('.seg[data-k=angle] button', rig).forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.v) === angle));
      $$('.seg[data-k=mm] button', rig).forEach(b => {
        b.disabled = !data[angle + '/' + b.dataset.v];
        b.setAttribute('aria-pressed', Number(b.dataset.v) === mm);
      });
      const half = mm * 0.55, cx = 220;
      $$('.phone', rig).forEach((g, i) => {
        const x = cx + (i ? half : -half), rot = (i ? 1 : -1) * angle / 2;
        g.style.transform = `translate(${x}px, 112px) rotate(${rot}deg)`;
      });
      const dim = $('.dim', rig);
      dim.querySelector('line').setAttribute('x1', cx - half); dim.querySelector('line').setAttribute('x2', cx + half);
      const t = dim.querySelector('text'); t.setAttribute('x', cx); t.textContent = mm + ' mm · ' + angle + '°';
      const put = (k, v, na) => { const dd = $(`[data-r=${k}]`, rig); dd.textContent = v ?? 'Not measured'; dd.classList.toggle('na', v == null); };
      put('gain', '+' + d.gain + '%');
      put('err', Number.isFinite(d.err) ? d.err + ' cm' : null);
      put('speed', d.speed.toFixed(2) + ' m/s');
    }
    render();
  }).catch(() => {});

})();

// ---------- hardware prototype: open / closed loop ----------
(() => {
  const fig = document.querySelector('.rig-loop');
  if (!fig) return;
  const pick = name => {
    fig.querySelectorAll('button[data-loop]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.loop === name)));
    fig.querySelectorAll('img[data-loop]').forEach(img => { img.hidden = img.dataset.loop !== name; });
  };
  fig.querySelectorAll('button[data-loop]').forEach(b => b.addEventListener('click', () => pick(b.dataset.loop)));
})();
