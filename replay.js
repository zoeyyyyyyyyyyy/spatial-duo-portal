// Location replay: the estimated position over time on the floor plan,
// earlier vs revised estimate, with the offline reference where one exists.
import { wakeSlider } from './bencho.js?v=20261209e';
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
// Colors come from tokens.css so the replay matches the rest of the site.
const COLORS = { gps: '#a85419', old: css('--gray-est') || '#8a8f99', new: css('--blue') || '#0066dd', ref: css('--green') || '#14945a' };
const LABELS = { gps: 'GPS', old: 'Our earlier estimate', new: 'Our estimate now', ref: 'Offline reference' };
const fmt = t => t.toFixed(1) + ' s';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function normalize(out, data, base) {
  if (out) {
    const v = data.versions, pick = k => (v[k]?.positions || []).map(p => ({ t: p.t, x: p.x, y: p.y }));
    return {
      out, duration: data.duration, pxPerM: data.mapPxPerM, doors: data.doors || {},
      map: { href: base + 'outdoor/fl1.jpg', w: 1700, h: 1253 },
      tracks: { old: pick('old'), new: pick('new') },
      entries: { old: v.old?.entries || [], new: v.new?.entries || [] },
      hints: { old: v.old?.hints || [], new: v.new?.hints || [] }
    };
  }
  const f = data.frames, pick = key => f.filter(p => p[key]).map(p => ({ t: p.t, x: p[key][0], y: p[key][1] }));
  return {
    out, duration: f.at(-1).t, doors: {}, metrics: data.metrics,
    map: { href: base + 'window-plan.jpg', w: 1700, h: 1177 },
    tracks: { old: pick('old'), new: pick('dual'), ref: pick('reference') },
    entries: { old: [], new: [] }, hints: { old: [], new: [] }
  };
}

function at(track, t) {
  if (!track.length || t < track[0].t) return null;
  let i = 0;
  while (i < track.length - 1 && track[i + 1].t <= t) i++;
  const a = track[i], b = track[i + 1];
  if (!b) return { x: a.x, y: a.y, i };
  const k = (t - a.t) / (b.t - a.t || 1);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, i };
}

function fitBox(d) {
  const pts = Object.values(d.tracks).flat();
  if (!pts.length) return [0, 0, d.map.w, d.map.h];
  let x0 = Math.min(...pts.map(p => p.x)), x1 = Math.max(...pts.map(p => p.x));
  let y0 = Math.min(...pts.map(p => p.y)), y1 = Math.max(...pts.map(p => p.y));
  const pad = Math.max(70, .14 * Math.max(x1 - x0, y1 - y0));
  x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
  // widen toward a 16:10 frame, but stay inside the drawing
  const aspect = 1.6;
  if ((x1 - x0) / (y1 - y0) < aspect) { const w = (y1 - y0) * aspect, cx = (x0 + x1) / 2; x0 = cx - w / 2; x1 = cx + w / 2; }
  else { const h = (x1 - x0) / aspect, cy = (y0 + y1) / 2; y0 = cy - h / 2; y1 = cy + h / 2; }
  if (d.tracks.gps) return [x0,y0,x1-x0,y1-y0];
  const w = Math.min(d.map.w, Math.max(420, x1 - x0)), h = Math.min(d.map.h, w / aspect);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const x = Math.max(0, Math.min(d.map.w - w, cx - w / 2)), y = Math.max(0, Math.min(d.map.h - h, cy - h / 2));
  return [x, y, w, h];
}

const entryText = e => !e || e.state === 'none' ? 'Still outside, looking for an entrance'
  : e.state === 'confirmed' ? `Came in through door ${e.door}` : `Possible door: ${e.door || (e.candidates || []).join(' or ') || 'none'}`;
const hintText = h => !h ? 'No turn found yet' : h.state === 'issue' ? `Found a place to turn at ${fmt(h.t)}` : `Took the turn back at ${fmt(h.t)}, not sure enough`;

// `only` limits the layers (the Walk section shows GPS and the current estimate); `title` replaces the heading.
// Returns { play(from, to, seconds), duration }.
export function mountReplay(root, { out, dataset, base, gps, only, title, names }) {
  const nameOf = k => names?.[k] || LABELS[k];
  const d = normalize(out, dataset, base);
  if (gps?.length) d.tracks.gps = gps;
  const shown = k => !only || only.includes(k);
  const layers = Object.keys(d.tracks).filter(k => shown(k) && (d.tracks[k].length || k !== 'ref'));
  const on = Object.fromEntries(layers.map(k => [k, true]));
  const [vx, vy, vw, vh] = fitBox(d);
  const sw = vw / 230, r = vw / 110;

  /* timeline events */
  const events = [];
  for (const k of ['old', 'new'].filter(shown)) {
    for (const e of d.entries[k]) if (e.state !== 'none' && e.t > 0) events.push({ k, t: e.t, kind: e.state === 'confirmed' ? 'door' : 'cand', text: entryText(e) });
    for (const h of d.hints[k]) events.push({ k, t: h.t, kind: h.state === 'issue' ? 'cue' : 'drop', text: h.state === 'issue' ? 'Found a place to turn' : 'Took the turn back' });
  }

  root.innerHTML = `
  <div class="rp">
    <div class="rp-head">
      <h3>${title || 'Where the software thought we were'}</h3>
      <div class="rp-layers" role="group" aria-label="Layers">
        ${layers.map(k => `<button type="button" class="rp-layer" data-k="${k}" aria-pressed="true" style="--c:${COLORS[k]}"><i class="sw ${k}"></i>${nameOf(k)}${d.tracks[k].length ? '' : ' (no result)'}</button>`).join('')}
      </div>
    </div>
    <div class="rp-stage">
      <svg class="rp-map" viewBox="${vx} ${vy} ${vw} ${vh}" role="img" aria-label="Floor plan with the estimated position over time">
        <defs><filter id="rp-mute"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope=".5"/></feComponentTransfer></filter></defs>
        <rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#fafafa"/>
        <image href="${d.map.href}" width="${d.map.w}" height="${d.map.h}" filter="url(#rp-mute)"/>
        <g class="rp-doors"></g><g class="rp-ghost"></g><g class="rp-live"></g>
      </svg>
      <div class="rp-scale" aria-hidden="true"></div>
    </div>
    <div class="rp-transport">
      <button type="button" class="rp-play" aria-label="Play replay"><svg viewBox="0 0 20 20" aria-hidden="true"><path class="p" d="M6 4l10 6-10 6z"/><path class="s" d="M5 4h3.5v12H5zM11.5 4H15v12h-3.5z"/></svg></button>
      <div class="rp-track">
        <div class="rp-marks">${events.map(e => `<i class="m ${e.kind} ${e.k}" style="left:${100 * e.t / d.duration}%;--c:${COLORS[e.k]}" title="${esc(nameOf(e.k) + ' · ' + e.text + ' · ' + fmt(e.t))}"></i>`).join('')}</div>
        <input type="range" class="rp-scrub" min="0" max="${d.duration}" step="any" value="${d.duration}" aria-label="Replay time">
      </div>
      <output class="rp-time"></output>
    </div>
    <div class="rp-cards"></div>
  </div>`;

  const $ = s => root.querySelector(s);
  const svg = $('.rp-map'), live = $('.rp-live'), slider = $('.rp-scrub'), play = $('.rp-play'), wake = wakeSlider(slider);

  /* static layers: doors and the whole path, faint */
  $('.rp-doors').innerHTML = Object.entries(d.doors).map(([id, [x, y]]) =>
    `<g transform="translate(${x} ${y})"><rect x="${-r * .7}" y="${-r * .7}" width="${r * 1.4}" height="${r * 1.4}" rx="${r * .3}" fill="#fff" stroke="#0b0b0c" stroke-width="${sw * .4}"/><text y="${r * 2.2}" text-anchor="middle" font-size="${r * 1.3}" font-weight="600" fill="#0b0b0c">${id}</text></g>`).join('');
  const poly = (k, pts, extra = '') => pts.length ? `<polyline data-k="${k}" points="${pts.map(p => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ')}" fill="none" stroke="${COLORS[k]}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>` : '';
  const dash = k => k === 'old' ? `stroke-dasharray="${sw * 2.2} ${sw * 1.6}"` : k === 'ref' ? `stroke-dasharray="${sw * .1} ${sw * 1.8}"` : '';
  $('.rp-ghost').innerHTML = layers.map(k => poly(k, d.tracks[k], `opacity=".18" ${dash(k)}`)).join('');

  /* scale bar where the drawing scale is known */
  if (d.pxPerM) {
    const px = 10 * d.pxPerM, pct = 100 * px / vw;
    $('.rp-scale').innerHTML = `<i style="width:${pct}%"></i><span>10 m</span>`;
  }

  function draw() {
    const t = Number(slider.value);
    $('.rp-time').textContent = fmt(t) + ' / ' + fmt(d.duration);
    wake();
    let html = '';
    for (const k of layers) {
      if (!on[k]) continue;
      const tr = d.tracks[k], cur = at(tr, t);
      if (!cur) continue;
      const done = tr.slice(0, cur.i + 1).concat([{ x: cur.x, y: cur.y }]);
      if (k !== 'ref') {
        const hint = d.hints[k]?.filter(h => h.t <= t).at(-1);
        if (hint && Number.isFinite(hint.x)) {
          const rad = (hint.radiusM || 3) * (d.pxPerM || 5);
          html += hint.state === 'issue'
            ? `<circle cx="${hint.x}" cy="${hint.y}" r="${rad}" fill="${COLORS[k]}" fill-opacity=".14" stroke="${COLORS[k]}" stroke-width="${sw * .5}"/>`
            : `<circle cx="${hint.x}" cy="${hint.y}" r="${rad}" fill="none" stroke="${COLORS[k]}" stroke-opacity=".5" stroke-width="${sw * .4}" stroke-dasharray="${sw} ${sw}"/>`;
        }
        const entry = d.entries[k]?.filter(e => e.t <= t).at(-1);
        if (entry?.door && d.doors[entry.door]) {
          const [x, y] = d.doors[entry.door];
          html += `<circle cx="${x}" cy="${y}" r="${r * 1.7}" fill="none" stroke="${COLORS[k]}" stroke-width="${sw * .7}" ${entry.state === 'confirmed' ? '' : `stroke-dasharray="${sw} ${sw * .8}"`}/>`;
        }
      }
      html += poly(k, done, dash(k));
      if (k === 'gps' && t > tr.at(-1).t) continue;
      html += `<g transform="translate(${cur.x.toFixed(1)} ${cur.y.toFixed(1)})"><circle class="halo" r="${r * 1.6}" fill="${COLORS[k]}" opacity=".22"/><circle r="${r * .75}" fill="${COLORS[k]}" stroke="#fff" stroke-width="${sw * .55}"/></g>`;
    }
    live.innerHTML = html;
    $('.rp-cards').innerHTML = cards(t);
  }

  function cards(t) {
    if (!out && d.metrics) {
      const m = { old: d.metrics.old, new: d.metrics.dual };
      const row = (label, get, best, unit, tip) => {
        const vals = { old: get(m.old), new: get(m.new) }, max = Math.max(vals.old.v, vals.new.v) || 1;
        const better = best === 'high' ? (vals.new.v > vals.old.v ? 'new' : 'old') : (vals.new.v < vals.old.v ? 'new' : 'old');
        return `<div class="rp-metric"><h4>${label}</h4>${['old', 'new'].map(k => `
          <div class="rp-bar ${k === better ? 'best' : ''}"><span>${nameOf(k)}</span><b style="--w:${100 * vals[k].v / max}%;--c:${COLORS[k]}"></b><strong>${vals[k].text}${k === better ? '<em>better</em>' : ''}</strong></div>`).join('')}
          <p>${tip}</p></div>`;
      };
      return row('Moments when it put us in the right hall', x => ({ v: x.hit / x.n, text: x.hit + ' / ' + x.n }), 'high', '', 'Higher is better. The right hall comes from the path worked out afterwards.')
        + row('Average distance from the path worked out afterwards', x => ({ v: x.mean, text: x.mean.toFixed(1) + ' m' }), 'low', 'm', 'Lower is better. Nobody surveyed that path on site.');
    }
    return ['old', 'new'].filter(shown).map(k => {
      const entry = d.entries[k].filter(e => e.t <= t).at(-1), hint = d.hints[k].filter(h => h.t <= t).at(-1);
      const conf = d.entries[k].find(e => e.state === 'confirmed');
      const state = entry?.state === 'confirmed' ? 'ok' : entry?.state === 'candidate' ? 'wait' : 'idle';
      return `<div class="rp-card" style="--c:${COLORS[k]}">
        <h4><i class="sw ${k}"></i>${nameOf(k)}</h4>
        <p class="st ${state}">${entryText(entry)}</p>
        <p class="st ${hint?.state === 'issue' ? 'cue' : 'idle'}">${hintText(hint)}</p>
        <small>On the whole walk: ${conf ? 'it noticed the entrance at ' + fmt(conf.t) : 'it never noticed the entrance'}, found ${d.hints[k].filter(h => h.state === 'issue').length} places to turn and took back ${d.hints[k].filter(h => h.state === 'withdraw').length}.</small>
      </div>`;
    }).join('');
  }

  /* playback */
  let raf = 0;
  const setPlaying = p => { play.classList.toggle('playing', p); play.setAttribute('aria-label', p ? 'Pause replay' : 'Play replay'); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; setPlaying(false); };
  const run = (from, to, seconds) => {
    cancelAnimationFrame(raf);
    const t0 = performance.now();
    setPlaying(true);
    const step = now => {
      if (!root.contains(play)) return;
      const v = Math.min(to, from + (to - from) * Math.max(0, now - t0) / (seconds * 1000));
      slider.value = v; draw();
      raf = v < to ? requestAnimationFrame(step) : (setPlaying(false), 0);
    };
    raf = requestAnimationFrame(step);
  };
  play.addEventListener('click', () => {
    if (raf) return stop();
    const max = d.duration, whole = Math.min(16, Math.max(7, max * .045));
    const from = Number(slider.value) >= max * .99 ? 0 : Number(slider.value);
    run(from, max, whole * (max - from) / max);
  });
  slider.addEventListener('input', draw);
  slider.addEventListener('pointerdown', stop);
  root.querySelectorAll('.rp-layer').forEach(b => b.addEventListener('click', () => {
    on[b.dataset.k] = !on[b.dataset.k]; b.setAttribute('aria-pressed', on[b.dataset.k]);
    svg.querySelector(`.rp-ghost [data-k="${b.dataset.k}"]`)?.setAttribute('visibility', on[b.dataset.k] ? 'visible' : 'hidden');
    draw();
  }));
  root.querySelectorAll('.rp-marks .m').forEach(m => m.addEventListener('click', () => {
    stop(); slider.value = d.duration * parseFloat(m.style.left) / 100; draw();
  }));
  draw();
  return { play: run, duration: d.duration };
}
