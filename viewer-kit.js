// Shared 3D viewer chrome for the point-cloud pages:
// smooth orbit, floor grid, on-canvas camera buttons, a gesture hint and fullscreen.
import * as THREE from 'three';

const icon = d => `<svg viewBox="0 0 20 20" aria-hidden="true">${d}</svg>`;
const ICONS = {
  reset: icon('<path d="M4.5 10a5.5 5.5 0 1 0 1.8-4.1"/><path d="M4.5 3.5v3h3"/>'),
  top: icon('<path d="M10 3 3 7l7 4 7-4-7-4Z"/><path d="M3 11l7 4 7-4"/>'),
  plus: icon('<path d="M10 4.5v11M4.5 10h11"/>'),
  minus: icon('<path d="M4.5 10h11"/>'),
  full: icon('<path d="M4 8V4h4M16 8V4h-4M4 12v4h4M16 12v4h-4"/>'),
  pan: icon('<path d="M10 2.5v15M2.5 10h15"/><path d="m7.8 4.7 2.2-2.2 2.2 2.2M7.8 15.3l2.2 2.2 2.2-2.2M4.7 7.8 2.5 10l2.2 2.2M15.3 7.8l2.2 2.2-2.2 2.2"/>'),
  help: icon('<circle cx="10" cy="10" r="7"/><path d="M8 8a2 2 0 1 1 2.6 1.9c-.4.2-.6.5-.6.9v.7"/><circle cx="10" cy="14" r=".4"/>')
};
const MOUSE_LEFT = '<svg viewBox="0 0 24 32" aria-hidden="true"><rect x="3" y="2" width="18" height="28" rx="9"/><path d="M12 2v11M3 13h18"/><path d="M12 2a9 9 0 0 0-9 9v2h9Z" class="fill"/></svg>';
const MOUSE_RIGHT = '<svg viewBox="0 0 24 32" aria-hidden="true"><rect x="3" y="2" width="18" height="28" rx="9"/><path d="M12 2v11M3 13h18"/><path d="M12 2a9 9 0 0 1 9 9v2h-9Z" class="fill"/></svg>';
const MOUSE_WHEEL = '<svg viewBox="0 0 24 32" aria-hidden="true"><rect x="3" y="2" width="18" height="28" rx="9"/><rect x="10" y="7" width="4" height="7" rx="2" class="fill"/></svg>';

const ease = t => 1 - Math.pow(1 - t, 3);
const touch = matchMedia('(pointer: coarse)').matches;
let hintShown = false; // one hint per page, on the first canvas

/** Faint 1 m grid under the scan, so scale and the floor plane read at a glance. */
export function addGround(scene, box) {
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const span = Math.min(400, Math.ceil(Math.max(size.x, size.z) * 1.3 + 4));
  const grid = new THREE.GridHelper(span, span, 0x59606c, 0x343943);
  for (const m of [grid.material].flat()) { m.transparent = true; m.opacity = .45; m.depthWrite = false; }
  grid.position.set(center.x, box.min.y - .03, center.z);
  grid.renderOrder = -1;
  scene.add(grid);
  return grid;
}

/**
 * Wraps a canvas with camera buttons and a gesture hint.
 * opts: { camera, control, box (THREE.Box3) or getBox(), onFrame(pos,target) for synced views, label }
 */
export function stage(host, opts) {
  const { camera, control } = opts;
  host.classList.add('vk-stage');
  control.enableDamping = true;
  control.dampingFactor = .12;
  control.screenSpacePanning = true;
  control.rotateSpeed = .7;
  control.zoomToCursor = true;
  const canvas = control.domElement;
  canvas.tabIndex = 0;
  control.keyPanSpeed = 14;
  control.listenToKeyEvents(canvas);

  /* animation loop that only runs while the camera moves */
  let running = false, dragging = false, tween = null;
  const tick = now => {
    if (tween) {
      const k = Math.min(1, (now - tween.t0) / tween.dur), e = ease(k);
      camera.position.lerpVectors(tween.p0, tween.p1, e);
      control.target.lerpVectors(tween.q0, tween.q1, e);
      if (k === 1) tween = null;
    }
    const moved = control.update();
    if (dragging || moved || tween) requestAnimationFrame(tick); else running = false;
  };
  const wake = () => { if (!running) { running = true; requestAnimationFrame(tick); } };
  control.addEventListener('start', () => { dragging = true; wake(); hideHint(); });
  control.addEventListener('end', () => { dragging = false; wake(); });
  canvas.addEventListener('wheel', () => { wake(); hideHint(); }, { passive: true });
  canvas.addEventListener('keydown', wake);

  const fly = (pos, target, dur = 520) => {
    tween = { t0: performance.now(), dur: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : dur,
      p0: camera.position.clone(), p1: pos, q0: control.target.clone(), q1: target };
    wake();
  };
  const box = () => (opts.getBox ? opts.getBox() : opts.box);
  const frame = (view = 'home', animate = true) => {
    const b = box(); if (!b || b.isEmpty()) return;
    const c = b.getCenter(new THREE.Vector3()), r = Math.max(2, b.getSize(new THREE.Vector3()).length() * .62);
    const dir = view === 'top' ? new THREE.Vector3(0, 1, .0001) : new THREE.Vector3(.55, .62, .9).normalize();
    const pos = c.clone().add(dir.multiplyScalar(view === 'top' ? r * 1.5 : r * 1.35));
    if (animate) fly(pos, c); else { camera.position.copy(pos); control.target.copy(c); control.update(); }
  };
  const zoom = f => {
    const t = control.target, p = t.clone().add(camera.position.clone().sub(t).multiplyScalar(f));
    fly(p, t.clone(), 320);
  };

  /* overlays */
  const tools = document.createElement('div');
  tools.className = 'vk-tools';
  const btn = (name, label, fn) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'vk-tool'; b.innerHTML = ICONS[name];
    b.setAttribute('aria-label', label); b.dataset.tip = label;
    b.addEventListener('click', e => { if (name !== 'help') hideHint(); fn(e); }); tools.append(b); return b;
  };
  btn('reset', 'Reset view', () => (opts.home ? opts.home() : frame('home')));
  btn('top', 'Top-down view', () => frame('top'));
  btn('plus', 'Zoom in', () => zoom(.7));
  btn('minus', 'Zoom out', () => zoom(1.4));
  const panBtn = btn('pan', 'Pan mode: drag moves the scan', () => {
    const on = panBtn.getAttribute('aria-pressed') !== 'true';
    panBtn.setAttribute('aria-pressed', on);
    control.mouseButtons.LEFT = on ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
    control.touches.ONE = on ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
    host.classList.toggle('vk-panning', on);
  });
  panBtn.setAttribute('aria-pressed', 'false');
  if (host.requestFullscreen) btn('full', 'Full screen', () => {
    if (document.fullscreenElement) document.exitFullscreen(); else host.requestFullscreen().catch(() => {});
  });
  btn('help', 'Show controls', () => showHint());

  const hint = document.createElement('div');
  hint.className = 'vk-hint';
  hint.innerHTML = touch
    ? '<div><b>☝︎</b><span>One finger<br><em>rotate</em></span></div><div><b>✌︎</b><span>Two fingers<br><em>pan · pinch zoom</em></span></div>'
    : `<div>${MOUSE_LEFT}<span>Drag<br><em>rotate</em></span></div><div>${MOUSE_RIGHT}<span>Right-drag or ⇧ drag<br><em>pan</em></span></div><div>${MOUSE_WHEEL}<span>Scroll<br><em>zoom to cursor</em></span></div>`;
  const seen = (() => { try { return sessionStorage.getItem('vk-hint') === '1'; } catch { return false; } })();
  function hideHint() { hint.classList.add('off'); try { sessionStorage.setItem('vk-hint', '1'); } catch {} }
  function showHint() { hint.classList.remove('off'); clearTimeout(hint._t); hint._t = setTimeout(hideHint, 5000); }
  if (seen || hintShown) hint.classList.add('off');
  hintShown = true;

  host.append(tools, hint);
  frame('home', false);
  return { frame, wake, tools, hint };
}
