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

try {
  const data = await (await fetch('ll2-assets/algorithm/tracking.json?v=20261205f')).json();
  const runs = Object.keys(data);
  const variants = Object.keys(data[runs[0]]);
  const radii = Object.keys(data[runs[0]][variants[0]].prior);
  const table = run => {
    const rows = variants.map(name => {
      const r = data[run][name];
      return [name, m(r.staysAtReferenceM), ...radii.map(k => pct(r.prior[k].locked, r.prior[k].of)),
        r.globalTopErrorsM ? m(r.globalTopErrorsM[0]) : null];
    });
    const before = radii.map(k => data[run][variants[0]].prior[k].before);
    return `<h4>${run} walk</h4>` + compare([
      { label: 'Evidence' },
      { label: 'Drift from reference', better: 'low' },
      ...radii.map((k, i) => ({ label: `Locks on · start ${k} off (median ${before[i].toFixed(1)} m)`, better: 'high', bar: false })),
      { label: 'Whole-floor top pick', better: 'low' },
    ], rows, { naText: 'Not run' });
  };
  $('#tracking-results').innerHTML = runs.map(table).join('') +
    `<p class="viz-cap">Each start is the reference pose moved 50–100% of the stated distance in a random direction and turned up to ±30°. "Locks on" means the median error over the walk ends below 1 m (16 trials per cell). "Drift" starts at the reference itself and shows how far the matcher pulls away from it. Both walks were used to develop the method; a held-out walk with surveyed points is the next test.</p>`;
} catch (e) {
  $('#tracking-results').innerHTML = `<p class="viz-cap">${chip('Running', 'warn')} The lock-on comparison is still running. First result: with every ARKit wall face, the matcher stays within 0.2 m when started at the reference, but does not lock on from 2–6 m away, and a whole-floor search lands 26 m off.</p>`;
}
