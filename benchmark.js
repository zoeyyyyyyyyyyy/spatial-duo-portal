// Live benchmark charts inside each research-question card. Re-reads the data every minute.
const cards = [...document.querySelectorAll('#progress .question')];
const assets = ['results.json', 'outdoor-20261129/scores.json', 'studies/algorithm-results.json'];
const status = document.createElement('small');
status.className = 'bench-status';
document.querySelector('#progress h2').after(status);
const panels = cards.map(card => {
  const el = document.createElement('div');
  el.className = 'benchpanel';
  card.querySelector('.rqfoot').before(el);
  return el;
});

const row = (label, pct, value, cls = '', tag = '') =>
  `<div class="benchrow ${cls}"><span>${label}</span><span><i style="width:${Math.max(1.5, Math.min(100, pct))}%"></i></span><strong>${value}${tag ? `<em>${tag}</em>` : ''}</strong></div>`;

function alignment(rig) {
  const verified = rig.filter(r => Number.isFinite(r.audit?.after)).sort((a, b) => a.audit.after - b.audit.after);
  const missing = rig.filter(r => !Number.isFinite(r.audit?.after));
  const max = Math.max(...verified.map(r => r.audit.after));
  const name = r => (r.mm > 3000 ? '30°' : '60°') + ' / ' + (r.mm % 3000) + ' mm';
  return `<h4>Held-out alignment error · lower is better</h4>`
    + verified.map((r, i) => row(name(r), 100 * r.audit.after / max, r.audit.after + ' cm', i === 0 ? 'best' : i === verified.length - 1 ? 'worst' : '', i === 0 ? 'Closest' : '')).join('')
    + missing.map(r => row(name(r), 0, 'Not measured', 'na')).join('')
    + `<small>${verified.length} of ${rig.length} mounts have a held-out measurement. Green marks the closest alignment; red the furthest.</small>`;
}

function entrance(e) {
  const lo = e.observedOuterVideoS[0], hi = e.observedOuterVideoS[1];
  const items = [
    ['GPS baseline', e.estimates.baseline.videoS, 'bad', 'Fired outdoors'],
    ['Fused confirmation', e.estimates.confirmation.videoS, 'good', 'Inside the vestibule']
  ];
  const span = 270; // seconds shown left of the door
  const x = t => 100 * (span + Math.max(-span, Math.min(20, t - lo))) / (span + 20);
  return `<h4>When did each method say “entered”? · relative to the outer door on video</h4>
    <div class="offsets">
      <div class="off-axis"><span style="left:${x(lo - 240)}%">−4 min</span><span style="left:${x(lo - 120)}%">−2 min</span><span class="door" style="left:${x(lo)}%">Door crossed<br>${lo.toFixed(1)}–${hi.toFixed(1)} s</span></div>
      ${items.map(([label, t, tone, note]) => {
        const d = t - lo, a = Math.min(x(lo), x(t)), b = Math.max(x(lo), x(t));
        const off = d < 0 ? Math.abs(d).toFixed(0) + ' s early' : (t - hi).toFixed(1) + '–' + d.toFixed(1) + ' s after';
        return `<div class="off-row ${tone}"><span class="lbl">${label}<small>${note}</small></span><span class="off-track"><i style="left:${a}%;width:${Math.max(.8, b - a)}%"></i><b style="left:${x(t)}%"></b><u style="left:${x(lo)}%"></u></span><strong>${off}</strong></div>`;
      }).join('')}
    </div>
    <small>November 29 walk. Video gives an independent crossing interval; the door label itself is not independently verified.</small>`;
}

function revisit(windows) {
  const entries = Object.entries(windows);
  const maxCalls = Math.max(...entries.map(([, r]) => r.verificationCalls));
  const same = new Set(entries.map(([, r]) => r.confirmed)).size === 1;
  return `<h4>Did extra reference walks help?</h4>
    <div class="twocol">
      <div><h5>Confirmed windows · higher is better</h5>${entries.map(([n, r]) => row(n + ' reference ' + (n === '1' ? 'walk' : 'walks'), 100 * r.confirmed / r.windows, r.confirmed + ' / ' + r.windows, same ? 'flat' : '')).join('')}</div>
      <div><h5>Verification calls · lower is cheaper</h5>${entries.map(([n, r], i) => row(n + ' reference ' + (n === '1' ? 'walk' : 'walks'), 100 * r.verificationCalls / maxCalls, r.verificationCalls.toLocaleString('en-US'), i === 0 ? 'best' : 'cost', i === 0 ? 'Cheapest' : '')).join('')}</div>
    </div>
    <small>${same ? 'Extra walks did not add confirmations but cost up to ' + (maxCalls / entries[0][1].verificationCalls).toFixed(1) + '× more checks. ' : ''}Five held-out walks, three windows each. Place recognition alone does not establish turn accuracy.</small>`;
}

async function refresh() {
  try {
    const [rig, scores, study] = await Promise.all(assets.map(async path => {
      const response = await fetch('ll2-assets/' + path, { cache: 'no-cache' });
      if (!response.ok) throw Error();
      return response.json();
    }));
    panels[0].innerHTML = alignment(rig);
    panels[1].innerHTML = entrance(scores.entrance);
    panels[2].innerHTML = revisit(study.revisit.windows.dense);
    status.textContent = 'Live data · checked ' + new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) + ' · refreshes every minute';
  } catch { status.textContent = 'Live refresh unavailable · showing the last available evidence'; }
}
refresh();
setInterval(() => { if (!document.hidden) refresh(); }, 60000);
