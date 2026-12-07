// Page interactions: scroll progress, section nav, research-question tabs,
// reveal on scroll, stat count-up and the findings "expand all" toggle.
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
      links.get(e.target.id)?.classList.add('active');
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });

  /* research-question tabs with a sliding pill */
  const tablist = $('.tabs');
  const tabs = $$('[role=tab]', tablist);
  const pill = document.createElement('span');
  pill.className = 'pill';
  pill.setAttribute('aria-hidden', 'true');
  tablist.prepend(pill);
  const placePill = tab => {
    pill.style.width = tab.offsetWidth + 'px';
    pill.style.transform = `translateX(${tab.offsetLeft}px)`;
  };
  const select = (tab, focus) => {
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls'));
      if (on && panel.hidden) { panel.hidden = false; panel.classList.remove('enter'); void panel.offsetWidth; panel.classList.add('enter'); }
      else if (!on) panel.hidden = true;
    });
    placePill(tab);
    if (focus) tab.focus();
    const url = new URL(location.href);
    url.searchParams.set('rq', tab.getAttribute('aria-controls').slice(2));
    history.replaceState(null, '', url);
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step) { e.preventDefault(); select(tabs[(i + step + tabs.length) % tabs.length], true); }
      if (e.key === 'Home') { e.preventDefault(); select(tabs[0], true); }
      if (e.key === 'End') { e.preventDefault(); select(tabs.at(-1), true); }
    });
  });
  const startRq = new URLSearchParams(location.search).get('rq');
  const first = tabs.find(t => t.getAttribute('aria-controls') === 'rq' + startRq) || tabs[0];
  // wait for the web font so the pill measures the final label width
  (document.fonts?.ready || Promise.resolve()).then(() => { select(first); pill.style.transition = 'none'; placePill(first); requestAnimationFrame(() => pill.style.transition = ''); });
  addEventListener('resize', () => placePill(tabs.find(t => t.getAttribute('aria-selected') === 'true')));

  /* bars animate the first time; later minute-by-minute refreshes stay still */
  setTimeout(() => $$('.question').forEach(q => q.classList.add('settled')), 4000);

  /* reveal on scroll */
  if (!calm) {
    const targets = $$('.section h2, .tabs, .question, .feature > *, .accordion-head, .picker, .viewer, .stats > div');
    targets.forEach(el => el.classList.add('reveal'));
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px' });
    targets.forEach((el, i) => { el.style.transitionDelay = (el.parentElement.classList.contains('stats') ? (i % 4) * 80 : 0) + 'ms'; io.observe(el); });
  }

  /* stat count-up */
  const countUp = dd => {
    const end = Number(dd.dataset.count);
    if (calm || !end) { dd.textContent = end; return; }
    const t0 = performance.now(), dur = 900;
    const tick = now => {
      const k = Math.min(1, (now - t0) / dur);
      dd.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  $$('.stats dd[data-count]').forEach(countUp);

  /* recordings count follows the catalog that portal.js loads */
  const picker = $('#run'), recCount = $$('.stats dd[data-count]')[2];
  if (picker && recCount) {
    let done = false;
    new MutationObserver(() => {
      const n = picker.options.length;
      if (!done && n > Number(recCount.dataset.count)) { done = true; recCount.dataset.count = n; countUp(recCount); }
    }).observe(picker, { childList: true, subtree: true });
  }

  /* findings: expand / collapse all */
  const toggle = $('#toggle-all');
  toggle?.addEventListener('click', () => {
    const all = $$('#findings > details');
    const open = all.some(d => !d.open);
    all.forEach(d => d.open = open);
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

// ---------- project status rail: jump to a research question ----------
(() => {
  const items = [...document.querySelectorAll('.rail [data-rq]')];
  const mark = n => items.forEach(b => b.closest('li').classList.toggle('current', b.dataset.rq === n));
  items.forEach(b => b.addEventListener('click', () => {
    const tab = document.getElementById('tab-rq' + b.dataset.rq);
    tab?.click();
    document.getElementById('progress').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }));
  document.querySelectorAll('[role=tab]').forEach(t => t.addEventListener('click', () => mark(t.getAttribute('aria-controls').slice(2))));
  mark(new URLSearchParams(location.search).get('rq') || '1');
})();

// ---------- status rail: jump to a section; hardware prototype: open / closed loop ----------
(() => {
  const smooth = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  document.querySelectorAll('.rail [data-go]').forEach(b => b.addEventListener('click', () => {
    document.getElementById(b.dataset.go)?.scrollIntoView({ behavior: smooth() });
  }));
  const fig = document.querySelector('.rig-loop');
  if (!fig) return;
  const pick = name => {
    fig.querySelectorAll('button[data-loop]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.loop === name)));
    fig.querySelectorAll('img[data-loop]').forEach(img => { img.hidden = img.dataset.loop !== name; });
  };
  fig.querySelectorAll('button[data-loop]').forEach(b => b.addEventListener('click', () => pick(b.dataset.loop)));
})();
