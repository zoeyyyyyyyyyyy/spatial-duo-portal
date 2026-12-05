// Algorithm section: earlier-method scoreboard and the entrance-prior prototype results.
import { compare, chip } from './viz.js';

const $ = s => document.querySelector(s);
const m = v => (v == null ? null : { v, text: v.toFixed(1) + ' m' });
const hits = (h, n) => ({ v: h / n, text: `${h} / ${n}`, tone: h ? 'warn' : 'bad' });

// Earlier methods, from controlled-walk/grade.json (median distance to the offline reference).
const earlier = [
  ['Simplified depth', hits(0, 28), m(28.3), hits(0, 15), m(34.8)],
  ['Pose-compensated rays', hits(0, 28), m(42.0), hits(0, 15), m(24.1)],
  ['Motion-gated updates', hits(0, 28), m(60.2), hits(0, 15), m(24.1)],
  ['Add side LiDAR', hits(0, 28), m(26.7), hits(0, 15), m(24.2)],
  ['Add free-space samples', hits(3, 28), m(52.8), hits(7, 15), m(40.7)],
];
$('#scoreboard').innerHTML = compare([
  { label: 'Cumulative method' },
  { label: '60° / 75 mm · in hall', better: 'high', bar: false },
  { label: 'Median error', better: 'low' },
  { label: '30° / 130 mm · in hall', better: 'high', bar: false },
  { label: 'Median error', better: 'low' },
], earlier, {
  caption: 'Whole-floor search on the two graded LL2 walks. Error is distance to the offline reference, which is a fitted alignment, not surveyed truth. No method kept the walker in the hall for three independent updates.',
});

const pct = (k, n) => ({ v: k / n, text: `${k} / ${n}`, tone: k / n >= 0.75 ? 'ok' : k / n >= 0.4 ? 'warn' : 'bad' });

// Lock-on comparison tables, one per walk. `phone` labels the walk heading.
function lockOn(data, phone) {
  const runs = Object.keys(data);
  const variants = Object.keys(data[runs[0]]).filter(k => !k.startsWith('_'));
  const radii = Object.keys(data[runs[0]][variants[0]].prior);
  return runs.map(run => {
    const rows = variants.map(name => {
      const r = data[run][name];
      return [name, m(r.staysAtReferenceM), ...radii.map(k => pct(r.prior[k].locked, r.prior[k].of)),
        r.globalTopErrorsM ? { ...m(r.globalTopErrorsM[0]), tone: 'bad' } : null];
    });
    const before = radii.map(k => data[run][variants[0]].prior[k].before);
    return `<h4>${run.replace('/', '° / ')} mm walk · ${phone}</h4>` + compare([
      { label: 'Evidence the matcher uses' },
      { label: 'Drift when started at the reference' },
      ...radii.map((k, i) => ({ label: `Locks on · start ${k} off (median ${before[i].toFixed(1)} m)`, better: 'high', bar: false })),
      { label: 'Whole-floor top pick · no entrance' },
    ], rows, { naText: 'Not run' });
  }).join('');
}

const protocol = 'Each start is the reference pose moved 50–100% of the stated distance in a random direction and turned up to ±30°. "Locks on" means the median error over the walk is below 1 m (16 trials per cell). "Drift" starts at the reference itself and shows how far the matcher pulls away from it.';

async function render(sel, url, phone, note) {
  try {
    const data = await (await fetch(url)).json();
    $(sel).innerHTML = lockOn(data, phone) + `<p class="viz-cap">${protocol} ${note}</p>`;
  } catch (e) {
    $(sel).innerHTML = `<p class="viz-cap">${chip('Unavailable', 'warn')} These results did not load. They are in the code folder linked below.</p>`;
  }
}

await Promise.all([
  render('#tracking-results', 'll2-assets/algorithm/tracking.json?v=20261205h', 'Phone A',
    'Errors are measured against a fitted reference, not surveyed points, and both walks were used to develop the method.'),
  render('#heldout-results', 'll2-assets/algorithm/heldout.json?v=20261205h', 'Phone B',
    'Phone B\'s reference is its path time-aligned and fitted to Phone A\'s reference path, so it carries the same reference error.'),
]);
