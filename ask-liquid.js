/* Liquid Ask AI dock and panel.
   Motion ported from Zoe's portfolio navigation (portfolio-nav.js, portfolio-assistant.js,
   portfolio-stability.css). Dock falloff and Wisp/Bump recipes inspired by Bencho,
   © 2026 Lorenzo Cabra (MIT). See licenses/bencho.txt.

   Layers: #ask-bar positions (fixed, never transformed) → #ask-dock folds on scroll
   (width) → #ask-squash takes the liquid load (scale/translate). The panel background is
   the SVG #ask-liquid; text lives in .ask-content and is never inside the filter. */
(() => {
  const $ = id => document.getElementById(id);
  const bar = $('ask-bar'), squash = $('ask-squash'), trigger = $('ask-toggle'), panel = $('ask-panel');
  const content = panel?.querySelector('.ask-content');
  if (!bar || !squash || !trigger || !content) return;
  const mark = trigger.querySelector('.ask-mark'), word = trigger.querySelector('.ask-word');
  const surfaceSvg = squash.querySelector('.ask-dock-surface'), surfacePath = surfaceSvg.querySelector('path');
  const input = $('ask-question');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const coarse = matchMedia('(pointer: coarse)');
  // Phones (and touch tablets) get a bottom sheet instead of the hover liquid.
  const sheet = matchMedia('(max-width: 600px), (hover: none) and (pointer: coarse)');
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const picking = () => document.body.classList.contains('pick-figure');
  const GAP = 12, PAD = 14;

  // Background only: two shapes merged by blur + alpha threshold.
  const NS = 'http://www.w3.org/2000/svg';
  const liquid = document.createElementNS(NS, 'svg');
  liquid.id = 'ask-liquid';
  liquid.setAttribute('aria-hidden', 'true');
  liquid.setAttribute('hidden', '');
  liquid.innerHTML = '<defs><filter id="ask-merge" x="-30%" y="-30%" width="160%" height="180%" color-interpolation-filters="sRGB">'
    + '<feGaussianBlur in="SourceGraphic" stdDeviation="6" result="soft"/>'
    + '<feColorMatrix in="soft" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -8"/></filter></defs>'
    + '<g filter="url(#ask-merge)"><rect class="ask-source"/><rect class="ask-surface"/></g>';
  const scrim = document.createElement('div');
  scrim.id = 'ask-scrim';
  scrim.hidden = true;
  bar.prepend(liquid, scrim);
  const merge = liquid.querySelector('g');
  const blob = liquid.querySelector('.ask-surface'), source = liquid.querySelector('.ask-source');
  const attrs = (node, values) => { for (const k in values) node.setAttribute(k, values[k]); };

  /* ---------- Dock: top-edge bulge, item falloff, press, fold ---------- */

  const dock = { w: 0, h: 0, left: 0, r: 24, centers: [], pointerX: null, touchX: null, focused: false, dirty: true };
  const bump = { ready: false, x: 0, vx: 0, lift: 0, vl: 0, last: 0 }, bumpTo = { x: 0, lift: 0 };
  let dockFrame = 0, touchTimer = 0;

  // Rounded bar whose straight top edge rises into a smooth Bezier hill at `center`.
  function surface(width, height, center, bulge, radius) {
    const left = .5, right = width - .5, top = PAD + .5, bottom = PAD + height - .5;
    const r = Math.min(radius, (height - 1) / 2);
    const lift = right - left - 2 * r > 40 ? clamp(bulge, 0, 10) : 0;
    const x = clamp(center, left + r + 12, Math.max(left + r + 12, right - r - 12));
    const start = Math.max(left + r, x - 55), end = Math.min(right - r, x + 55);
    const f = n => n.toFixed(2);
    return `M${f(left + r)} ${f(top)}L${f(start)} ${f(top)}`
      + `C${f(start + (x - start) * .45)} ${f(top)} ${f(x - (x - start) * .45)} ${f(top - lift)} ${f(x)} ${f(top - lift)}`
      + `C${f(x + (end - x) * .45)} ${f(top - lift)} ${f(end - (end - x) * .45)} ${f(top)} ${f(end)} ${f(top)}`
      + `L${f(right - r)} ${f(top)}A${f(r)} ${f(r)} 0 0 1 ${f(right)} ${f(top + r)}`
      + `L${f(right)} ${f(bottom - r)}A${f(r)} ${f(r)} 0 0 1 ${f(right - r)} ${f(bottom)}`
      + `L${f(left + r)} ${f(bottom)}A${f(r)} ${f(r)} 0 0 1 ${f(left)} ${f(bottom - r)}`
      + `L${f(left)} ${f(top + r)}A${f(r)} ${f(r)} 0 0 1 ${f(left + r)} ${f(top)}Z`;
  }

  function measure() {
    const rect = squash.getBoundingClientRect();
    dock.w = squash.offsetWidth; dock.h = squash.offsetHeight; dock.r = dock.h / 2;
    dock.left = rect.left + (rect.width - dock.w) / 2; // ignore the liquid squeeze
    dock.centers = [mark, word].map(n => trigger.offsetLeft + n.offsetLeft + n.offsetWidth / 2);
    surfaceSvg.setAttribute('viewBox', `0 0 ${dock.w} ${dock.h + PAD}`);
    if (!folded) word.style.setProperty('--word-w', word.scrollWidth + 'px');
    if (!bumpTo.x) bumpTo.x = dock.w / 2;
    dock.dirty = false;
  }

  function updateTargets() {
    const live = !reduced.matches && !folded;
    const x = dock.touchX ?? dock.pointerX;
    const at = x !== null ? x - dock.left : dock.focused ? dock.w / 2 : null;
    bumpTo.lift = 0; // the bar stays a plain pill: no hill rises out of its top edge on hover
    if (at !== null) bumpTo.x = clamp(at, 0, dock.w);
    // Cosine falloff around the pointer (mouse and keyboard focus only): a gentle magnification in place.
    const near = live && (fine.matches || dock.focused) && dock.touchX === null ? at : null;
    [mark, word].forEach((item, i) => {
      const d = near === null ? Infinity : Math.abs(dock.centers[i] - near) / 53;
      const k = d >= 2.6 ? 0 : (1 + Math.cos(Math.PI * d / 2.6)) / 2;
      item.style.setProperty('--dock-scale', (1 + (i ? .09 : .12) * k).toFixed(4));
    });
  }

  function drawDock(now) {
    dockFrame = 0;
    if (dock.dirty) measure();
    updateTargets();
    let moving = false;
    if (!bump.ready || reduced.matches) {
      Object.assign(bump, { ready: true, x: bumpTo.x || dock.w / 2, vx: 0, lift: bumpTo.lift, vl: 0 });
    } else {
      const dt = clamp((now - bump.last) / 1000, 1 / 240, 1 / 30);
      const spring = (key, vel, target, stiffness, damping) => {
        bump[vel] += ((target - bump[key]) * stiffness - bump[vel] * damping) * dt;
        bump[key] += bump[vel] * dt;
      };
      spring('x', 'vx', bumpTo.x, 240, 25);
      spring('lift', 'vl', bumpTo.lift, 260, 20);
      bump.x = clamp(bump.x, 0, dock.w); bump.lift = clamp(bump.lift, 0, 10);
      moving = Math.abs(bumpTo.x - bump.x) > .025 || Math.abs(bump.vx) > .08
        || Math.abs(bumpTo.lift - bump.lift) > .025 || Math.abs(bump.vl) > .08;
      if (!moving) Object.assign(bump, { x: bumpTo.x, vx: 0, lift: bumpTo.lift, vl: 0 });
    }
    bump.last = now;
    surfacePath.setAttribute('d', surface(dock.w, dock.h, bump.x, bump.lift, dock.r));
    if (moving) dockFrame = requestAnimationFrame(drawDock);
  }
  function scheduleDock() {
    if (!dockFrame) { bump.last = performance.now(); dockFrame = requestAnimationFrame(drawDock); }
  }
  const remeasure = () => { dock.dirty = true; scheduleDock(); };

  squash.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { dock.pointerX = e.clientX; scheduleDock(); } });
  squash.addEventListener('pointerleave', () => { dock.pointerX = null; scheduleDock(); });
  trigger.addEventListener('focus', () => { dock.focused = trigger.matches(':focus-visible'); if (dock.focused) setFolded(false); scheduleDock(); });
  trigger.addEventListener('blur', () => { dock.focused = false; scheduleDock(); });
  trigger.addEventListener('pointerdown', e => {
    trigger.classList.add('is-pressed');
    if (e.pointerType === 'touch') { clearTimeout(touchTimer); dock.touchX = e.clientX; scheduleDock(); }
  });
  const release = () => {
    trigger.classList.remove('is-pressed');
    if (dock.touchX !== null) { clearTimeout(touchTimer); touchTimer = setTimeout(() => { dock.touchX = null; scheduleDock(); }, 220); }
  };
  addEventListener('pointerup', release, { passive: true });
  addEventListener('pointercancel', release, { passive: true });

  // Scroll folds the bar to its mark; up, top or end unfolds it. The panel may only open
  // once the unfold transition has finished (transitionend, with a timed fallback).
  // `pressed`: a press while folded or unfolding only unfolds; hover may not open until the pointer leaves.
  let folded = false, ready = true, readyTimer = 0, pendingOpen = false, hovering = false, pressed = false;
  function setFolded(value) {
    if (value === folded) return;
    folded = value; ready = false; clearTimeout(readyTimer);
    bar.classList.toggle('is-folded', value);
    if (!value) readyTimer = setTimeout(markReady, reduced.matches ? 0 : 700);
    remeasure();
  }
  function markReady() {
    clearTimeout(readyTimer);
    if (folded || ready) return;
    ready = true;
    if (pendingOpen) { pendingOpen = false; open(true); }
    else if (hovering && !pressed && fine.matches && !sheet.matches && !picking()) open();
  }
  word.addEventListener('transitionend', e => { if (e.propertyName === 'max-width' && !folded) markReady(); });

  let lastY = scrollY, run = 0;
  addEventListener('scroll', () => {
    const y = scrollY, delta = y - lastY; lastY = y;
    if (!panel.hidden || picking()) return;
    const atEnd = innerHeight + y >= document.documentElement.scrollHeight - 80;
    if (y < 120 || atEnd) { run = 0; setFolded(false); return; }
    run = Math.sign(delta) === Math.sign(run) ? run + delta : delta;
    if (run > 48) setFolded(true);
    else if (run < -28) setFolded(false);
  }, { passive: true });

  // While folded, the first press only unfolds; it never opens the panel.
  let expandingTap = false;
  bar.addEventListener('pointerdown', e => {
    if (!folded || !squash.contains(e.target)) return;
    expandingTap = pressed = true; run = 0;
    e.preventDefault(); e.stopImmediatePropagation();
    setFolded(false);
  }, true);
  bar.addEventListener('pointercancel', () => { expandingTap = false; }, true);

  /* ---------- Liquid panel ---------- */

  let progress = 0, velocity = 0, destination = 0, frame = 0, last = 0;
  let pinned = false, focusAfter = false, hideTimer = 0, origin = 0, dockH = 48;

  function place() {
    if (sheet.matches) {
      const vv = visualViewport, vh = vv?.height || innerHeight;
      panel.style.left = '';
      panel.style.setProperty('--ask-kb', Math.max(0, innerHeight - vh - (vv?.offsetTop || 0)) + 'px');
      panel.style.setProperty('--ask-sheet-h', Math.min(640, vh - 32) + 'px');
      return;
    }
    const w = panel.offsetWidth, rect = bar.getBoundingClientRect();
    const left = clamp(rect.left + rect.width / 2 - w / 2, 12, innerWidth - 12 - w) - rect.left;
    panel.style.left = left + 'px';
    // Grow from the bar surface behind the control.
    origin = clamp(trigger.offsetLeft + trigger.offsetWidth / 2 - left, 22, w - 22);
    dockH = squash.offsetHeight;
    panel.style.setProperty('--ask-origin', origin + 'px');
  }

  function paint() {
    const p = clamp(progress);
    if (sheet.matches) {
      panel.style.setProperty('--sheet-open', p);
      panel.style.setProperty('--ask-reveal', smooth(p / .5));
      scrim.style.opacity = p;
      panel.inert = p < .8;
      return;
    }
    // Settled open: a plain rounded rectangle, with nothing left to blur or clip.
    const still = progress === 1 && destination === 1 && !velocity;
    still ? merge.removeAttribute('filter') : merge.setAttribute('filter', 'url(#ask-merge)');
    const w = panel.offsetWidth, h = panel.offsetHeight, size = Math.max(0, progress);
    const bw = 44 + (w - 44) * size, bh = 44 + (h - 44) * size;
    const cx = origin + (w / 2 - origin) * size, bottom = h + (GAP + 26) * (1 - size);
    const x = cx - bw / 2, y = bottom - bh, r = 26 + Math.sin(Math.PI * p) * 28;
    liquid.setAttribute('viewBox', `0 0 ${w} ${h + 100}`);
    Object.assign(liquid.style, { left: panel.style.left, top: -(GAP + h) + 'px', width: w + 'px', height: h + 100 + 'px', opacity: smooth(p / .12) });
    attrs(blob, { x, y, width: bw, height: bh, rx: r });
    // The source stays joined to the bar until the last ~6% of the opening.
    attrs(source, { x: origin - 30, y: h + GAP, width: 60, height: dockH, rx: 25 });
    source.style.opacity = 1 - smooth((p - .94) / .06);
    source.style.display = p === 1 ? 'none' : '';
    // The bar takes the load: a little wider, flatter and lower, then back. The raw sink peaks
    // near 9.5 px on a 48 px bar, so it is softly limited to 6 px (linear for small values).
    const swell = reduced.matches ? 0 : Math.sin(Math.PI * p);
    const squeeze = reduced.matches ? 0 : swell * .045 + velocity * .003;
    const sink = reduced.matches ? 0 : swell * 5 + velocity * .65;
    squash.style.scale = `${1 + squeeze * .32} ${1 - squeeze}`;
    squash.style.translate = `0 ${(sink > 0 ? 6 * Math.tanh(sink / 6) : 4 * Math.tanh(sink / 4)).toFixed(3)}px`;
    // Text arrives late, from the growth point, clipped to the outline (inverse of its own transform).
    const ty = 30 * (1 - p), s = .88 + .12 * progress;
    const lx = X => origin + (X - origin) / s, ly = Y => h + (Y - h - ty) / s;
    panel.style.setProperty('--ask-reveal', smooth((p - .7) / .28));
    panel.style.setProperty('--ask-y', ty + 'px');
    panel.style.setProperty('--ask-scale', s);
    panel.style.setProperty('--ask-clip', still ? 'none' : `inset(${Math.max(0, ly(y))}px ${Math.max(0, w - lx(x + bw))}px ${Math.max(0, h - ly(y + bh))}px ${Math.max(0, lx(x))}px round ${r / s}px)`);
    panel.inert = p < .8;
  }

  function animate(target) {
    destination = target;
    if (reduced.matches) { progress = target; velocity = 0; paint(); finish(); return; }
    if (frame) return; // already moving: keep the current shape and velocity
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    let dt = clamp((now - last) / 1000, 0, .032); last = now;
    while (dt > 0) {
      const step = Math.min(dt, .004);
      velocity += ((destination - progress) * 300 - velocity * 23) * step;
      progress += velocity * step;
      dt -= step;
    }
    if (Math.abs(destination - progress) < .001 && Math.abs(velocity) < .015) {
      progress = destination; velocity = 0; paint(); finish(); return;
    }
    paint();
    frame = requestAnimationFrame(tick);
  }
  function hideAll() {
    panel.hidden = true; panel.inert = true; scrim.hidden = true;
    liquid.setAttribute('hidden', '');
    squash.style.scale = squash.style.translate = '';
    document.body.classList.remove('ask-sheet-open');
  }
  function finish() {
    frame = 0;
    if (!destination) hideAll();
    else if (focusAfter) { focusAfter = false; input?.focus({ preventScroll: true }); }
  }

  function open(pin = false) {
    if (folded || !ready) return;
    clearTimeout(hideTimer); hideTimer = 0;
    pinned ||= pin;
    focusAfter ||= pin && !coarse.matches;
    if (panel.hidden) {
      panel.hidden = false;
      document.dispatchEvent(new CustomEvent('ask:open'));
      if (sheet.matches) { scrim.hidden = false; document.body.classList.add('ask-sheet-open'); }
      else liquid.removeAttribute('hidden');
      place(); paint();
    }
    trigger.setAttribute('aria-expanded', 'true');
    if (destination !== 1 || progress === 0) animate(1);
    else if (focusAfter && !frame) { focusAfter = false; input?.focus({ preventScroll: true }); }
  }
  function close() {
    clearTimeout(hideTimer); hideTimer = 0;
    pinned = false; focusAfter = false; pendingOpen = false;
    trigger.setAttribute('aria-expanded', 'false');
    if (!panel.hidden) animate(0);
  }
  // Programmatic opens (selection bubble, circled area) unfold first and then open.
  function show() {
    if (folded || !ready) { pendingOpen = true; setFolded(false); return; }
    open(true);
  }
  // Page change, back, hidden tab: drop hover, timers and motion; nothing stays half open.
  function reset() {
    clearTimeout(hideTimer); hideTimer = 0;
    pinned = focusAfter = pendingOpen = hovering = pressed = false;
    cancelAnimationFrame(frame); frame = 0;
    progress = velocity = destination = 0;
    if (panel.contains(document.activeElement)) document.activeElement.blur();
    panel.style.translate = '';
    hideAll();
    trigger.setAttribute('aria-expanded', 'false');
    trigger.classList.remove('is-pressed');
    dock.pointerX = dock.touchX = null;
    scheduleDock();
  }

  /* ---------- Interaction rules ---------- */

  squash.addEventListener('pointerenter', e => {
    if (e.pointerType === 'touch') return;
    hovering = true;
    if (e.pointerType === 'mouse') setFolded(false);
    if (!sheet.matches && !picking()) open();
  });
  squash.addEventListener('pointerleave', () => { hovering = pressed = false; leave(); });
  panel.addEventListener('pointerenter', () => { clearTimeout(hideTimer); hideTimer = 0; });
  panel.addEventListener('pointerleave', leave);
  panel.addEventListener('focusin', () => { pinned = true; });
  function leave() {
    if (sheet.matches || pinned || destination !== 1 || hideTimer || panel.contains(document.activeElement)) return;
    hideTimer = setTimeout(close, 500);
  }
  // Crossing the gap between bar and panel never closes it: only leaving both for 500 ms does.
  document.addEventListener('pointermove', e => {
    if (panel.hidden || destination !== 1 || pinned || sheet.matches || e.pointerType === 'touch' || panel.contains(document.activeElement)) return;
    const over = el => { const r = el.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
    if (over(panel) || over(squash)) { clearTimeout(hideTimer); hideTimer = 0; }
    else if (!hideTimer) hideTimer = setTimeout(close, 500);
  }, { passive: true });

  trigger.addEventListener('click', () => {
    if (expandingTap) { expandingTap = false; return; }
    if (folded || !ready) { pressed = true; run = 0; setFolded(false); return; }
    document.dispatchEvent(new CustomEvent('ask:trigger'));
    if (destination === 1 && (pinned || sheet.matches)) { close(); return; }
    open(true);
  });
  $('ask-close')?.addEventListener('click', () => { close(); trigger.focus({ preventScroll: true }); });
  scrim.addEventListener('click', close);
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || panel.hidden || destination !== 1) return;
    const inside = panel.contains(document.activeElement);
    close();
    if (inside) trigger.focus({ preventScroll: true });
  });

  // Phone sheet: drag the header down; a long or fast pull closes it.
  (() => {
    const header = panel.querySelector('header');
    let start = null, dy = 0, lastY = 0, lastT = 0, speed = 0;
    const move = v => { panel.style.translate = v ? `0 ${v}px` : ''; };
    const settle = (to, done) => {
      panel.style.transition = 'translate .24s cubic-bezier(.3,.7,.4,1)'; move(to);
      setTimeout(() => { panel.style.transition = ''; done?.(); }, 250);
    };
    header.addEventListener('pointerdown', e => {
      if (!sheet.matches || e.pointerType === 'mouse' || e.target.closest('button')) return;
      start = lastY = e.clientY; lastT = e.timeStamp; dy = speed = 0;
      try { header.setPointerCapture(e.pointerId); } catch {}
    });
    header.addEventListener('pointermove', e => {
      if (start === null) return;
      dy = Math.max(0, e.clientY - start);
      speed = (e.clientY - lastY) / Math.max(1, e.timeStamp - lastT); lastY = e.clientY; lastT = e.timeStamp;
      move(dy);
    });
    const end = () => {
      if (start === null) return;
      start = null;
      if (dy > 110 || speed > .6) settle(panel.offsetHeight + 40, () => { reset(); move(0); });
      else if (dy) settle(0);
    };
    header.addEventListener('pointerup', end);
    header.addEventListener('pointercancel', end);
  })();

  addEventListener('pagehide', reset);
  addEventListener('pageshow', reset);
  addEventListener('popstate', reset);
  addEventListener('hashchange', reset);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  sheet.addEventListener('change', reset);
  reduced.addEventListener('change', remeasure);
  addEventListener('resize', () => { remeasure(); if (!panel.hidden) { place(); paint(); } }, { passive: true });
  visualViewport?.addEventListener('resize', () => { if (sheet.matches && !panel.hidden) place(); });
  new ResizeObserver(() => { remeasure(); if (!panel.hidden) { place(); paint(); } }).observe(squash);
  new ResizeObserver(() => { if (!panel.hidden) paint(); }).observe(panel);
  new MutationObserver(remeasure).observe(word, { childList: true, characterData: true, subtree: true });
  document.fonts?.ready.then(remeasure).catch(() => {});

  bar.classList.add('is-live');
  scheduleDock();
  window.AskLiquid = { show, hide: close, reset };
})();
