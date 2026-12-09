// Benchmark charts next to the finding or experiment they belong to. Re-reads the data every minute.
const assets = ['results.json', 'outdoor-20261129/scores.json', 'studies/algorithm-results.json'];
const panel = name => document.querySelector(`[data-bench="${name}"]`);

const row = (label, pct, value, cls = '', tag = '') =>
  `<div class="benchrow ${cls}"><span>${label}</span><span><i style="width:${Math.max(1.5, Math.min(100, pct))}%"></i></span><strong>${value}${tag ? `<em>${tag}</em>` : ''}</strong></div>`;

function alignment(rig) {
  const verified = rig.filter(r => Number.isFinite(r.audit?.after)).sort((a, b) => a.audit.after - b.audit.after);
  const missing = rig.filter(r => !Number.isFinite(r.audit?.after));
  const max = Math.max(...verified.map(r => r.audit.after));
  const name = r => (r.mm > 3000 ? '30°' : '60°') + ' / ' + (r.mm % 3000) + ' mm';
  return `<h4>Gap between the two scans, lower is better</h4>`
    + verified.map((r, i) => row(name(r), 100 * r.audit.after / max, r.audit.after + ' cm', i === 0 ? 'best' : i === verified.length - 1 ? 'worst' : '', i === 0 ? 'Closest' : '')).join('')
    + missing.map(r => row(name(r), 0, 'Not measured', 'na')).join('')
    + `<small>${verified.length} of ${rig.length} mounts have a check on details kept aside for testing. Green is the closest fit, red the loosest.</small>`;
}

function entrance(e) {
  const lo = e.observedOuterVideoS[0], hi = e.observedOuterVideoS[1];
  const items = [
    ['GPS alone', e.estimates.baseline.videoS, 'bad', 'We were still outside'],
    ['Our software', e.estimates.confirmation.videoS, 'good', 'We were just inside the door']
  ];
  const span = 270; // seconds shown left of the door
  const x = t => 100 * (span + Math.max(-span, Math.min(20, t - lo))) / (span + 20);
  return `<h4>When did each one say “you are inside”?</h4>
    <div class="offsets">
      <div class="off-axis"><span style="left:${x(lo - 240)}%">−4 min</span><span style="left:${x(lo - 120)}%">−2 min</span><span class="door" style="left:${x(lo)}%">Door crossed<br>${lo.toFixed(1)}–${hi.toFixed(1)} s</span></div>
      ${items.map(([label, t, tone, note]) => {
        const d = t - lo, a = Math.min(x(lo), x(t)), b = Math.max(x(lo), x(t));
        const off = d < 0 ? Math.abs(d).toFixed(0) + ' s early' : (t - hi).toFixed(1) + '–' + d.toFixed(1) + ' s after';
        return `<div class="off-row ${tone}"><span class="lbl">${label}<small>${note}</small></span><span class="off-track"><i style="left:${a}%;width:${Math.max(.8, b - a)}%"></i><b style="left:${x(t)}%"></b><u style="left:${x(lo)}%"></u></span><strong>${off}</strong></div>`;
      }).join('')}
    </div>
    <small>November 29 walk. The time we crossed the door comes from the video.</small>`;
}

function revisit(windows) {
  const entries = Object.entries(windows);
  const maxCalls = Math.max(...entries.map(([, r]) => r.verificationCalls));
  const same = new Set(entries.map(([, r]) => r.confirmed)).size === 1;
  return `<h4>Did a second or third earlier walk help?</h4>
    <div class="twocol">
      <div><h5>Times it recognized the place, higher is better</h5>${entries.map(([n, r]) => row(n + ' earlier ' + (n === '1' ? 'walk' : 'walks'), 100 * r.confirmed / r.windows, r.confirmed + ' / ' + r.windows, same ? 'flat' : '')).join('')}</div>
      <div><h5>Comparisons it had to make, lower is cheaper</h5>${entries.map(([n, r], i) => row(n + ' earlier ' + (n === '1' ? 'walk' : 'walks'), 100 * r.verificationCalls / maxCalls, r.verificationCalls.toLocaleString('en-US'), i === 0 ? 'best' : 'cost', i === 0 ? 'Cheapest' : '')).join('')}</div>
    </div>
    <small>${same ? 'More earlier walks brought no extra matches, and cost up to ' + (maxCalls / entries[0][1].verificationCalls).toFixed(1) + '× more comparisons. ' : ''}Tested on five walks, three moments each. Recognizing the place does not yet mean the directions are right.</small>`;
}

async function refresh() {
  try {
    const [rig, scores, study] = await Promise.all(assets.map(async path => {
      const response = await fetch('ll2-assets/' + path, { cache: 'no-cache' });
      if (!response.ok) throw Error();
      return response.json();
    }));
    panel('alignment').innerHTML = alignment(rig);
    panel('entrance').innerHTML = entrance(scores.entrance);
    panel('revisit').innerHTML = revisit(study.revisit.windows.dense);
  } catch {
    // keep charts that are already drawn; the next refresh tries again
    for (const el of document.querySelectorAll('[data-bench]')) if (!el.querySelector('h4')) el.innerHTML = '<p class="viz-cap">These results did not load. Refresh to try again.</p>';
  }
}
refresh();
setInterval(() => { if (!document.hidden) refresh(); }, 60000);
