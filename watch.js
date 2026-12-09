// The Nov 29 walk at the top of the page. Links with data-play start it at a moment in the walk.
import { mountReplay } from './replay.js?v=20261209b';
const root = document.querySelector('#watch-replay');
const base = 'll2-assets/', walk = 'outdoor-20261129';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const get = async path => { const r = await fetch(base + path); if (!r.ok) throw Error(path); return r.json(); };

const ready = Promise.all([get(walk + '/version-comparison.json'), get(walk + '/perimeter-gps.json')])
  .then(([dataset, gps]) => {
    root.replaceChildren();
    return mountReplay(root, { out: true, dataset, base, gps, only: ['gps', 'new'], title: 'Where the system thought the walker was', names: { new: 'Our estimate', gps: 'GPS' } });
  })
  .catch(() => { root.innerHTML = '<p class="viz-cap">The replay could not load. Refresh to try again.</p>'; });

for (const link of document.querySelectorAll('[data-play]')) link.addEventListener('click', async event => {
  event.preventDefault();
  history.pushState(null, '', '#watch');
  const replay = await ready;
  root.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  if (!replay) return;
  const from = Number(link.dataset.play), to = Number(link.dataset.to) || replay.duration;
  // about 30 s of walking per second for the whole walk; slower for a single moment
  replay.play(from, to, calm ? 0.01 : Math.max(7, (to - from) / 30));
});
