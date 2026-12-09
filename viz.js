// Small chart helpers that return HTML strings. Semantic colors live in site.css:
// green = best / improved, red = worse / failed, amber = partial / unverified, blue = our method.

const num = v => (v && typeof v === 'object' ? v.v : v);
const txt = (v, fmt) => (v && typeof v === 'object' ? v.text : fmt ? fmt(v) : String(v));
const ok = v => Number.isFinite(num(v));

export const chip = (text, tone = 'neutral') => `<span class="chip ${tone}">${text}</span>`;

/**
 * Table where numeric columns get inline bars and the best value per column is marked.
 * cols: [{ label, better: 'low'|'high', fmt, bar }] (first column = row label)
 * rows: [[label, value, …]]; a value may be a number, null, a string, or { v, text, tone }
 */
export function compare(cols, rows, { caption = '', naText = 'Not measured' } = {}) {
  const stats = cols.map((c, i) => {
    if (!i) return null;
    const vals = rows.map(r => r[i]).filter(ok).map(num);
    if (!vals.length) return null;
    return { max: Math.max(...vals), best: c.better === 'low' ? Math.min(...vals) : c.better === 'high' ? Math.max(...vals) : null };
  });
  const head = cols.map(c => `<th>${c.label}${c.better ? `<span class="dir">${c.better === 'low' ? 'lower is better' : 'higher is better'}</span>` : ''}</th>`).join('');
  const body = rows.map(r => '<tr>' + r.map((v, i) => {
    if (!i) return `<th scope="row">${v}</th>`;
    const c = cols[i], s = stats[i];
    if (v == null || v === '') return `<td><span class="na">${naText}</span></td>`;
    if (!ok(v)) return `<td>${v && typeof v === 'object' ? chip(v.text, v.tone) : v}</td>`;
    const best = s && s.best != null && num(v) === s.best && rows.filter(x => ok(x[i])).length > 1;
    const bar = c.bar !== false && s ? `<b style="--w:${Math.max(3, 100 * num(v) / (s.max || 1))}%"></b>` : '';
    return `<td class="cv${best ? ' best' : ''}${v.tone ? ' ' + v.tone : ''}"><span>${txt(v, c.fmt)}${best ? '<em>Best</em>' : ''}</span>${bar}</td>`;
  }).join('') + '</tr>').join('');
  return `<div class="table viz"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>${caption ? `<p class="viz-cap">${caption}</p>` : ''}`;
}

/** "old → new" with a colored change badge. better: 'low' | 'high' */
export function delta(a, b, { better = 'low', unit = '', digits = 1, fmt } = {}) {
  const f = fmt || (x => x.toFixed(digits));
  const d = b - a, same = Math.abs(d) < 1e-9;
  const good = same ? 'flat' : (better === 'low' ? d < 0 : d > 0) ? 'up' : 'down';
  const sign = d > 0 ? '+' : d < 0 ? '−' : '±';
  return `<span class="dl"><span class="was">${f(a)}</span><span class="arrow">→</span><strong>${f(b)}${unit ? ' ' + unit : ''}</strong><em class="${good}">${same ? 'no change' : sign + f(Math.abs(d)) + (unit ? ' ' + unit : '')}</em></span>`;
}

/** Horizontal bars, one per row, best highlighted. rows: [[label, value, text?, tone?]] */
export function bars(rows, { better = 'low', unit = '', caption = '', digits = 2 } = {}) {
  const vals = rows.map(r => r[1]), max = Math.max(...vals);
  const best = better === 'low' ? Math.min(...vals) : Math.max(...vals);
  return `<div class="vbars">${rows.map(([label, v, text, tone]) => {
    const isBest = v === best;
    return `<div class="vbar${isBest ? ' best' : ''}${tone ? ' ' + tone : ''}"><span>${label}</span><b style="--w:${Math.max(2, 100 * v / max)}%"></b><strong>${text || v.toFixed(digits) + (unit ? ' ' + unit : '')}${isBest ? '<em>Best</em>' : ''}</strong></div>`;
  }).join('')}${caption ? `<p class="viz-cap">${caption}</p>` : ''}</div>`;
}

/** Big before/after stat cards. items: [{ label, a, b, unit, better, digits, note }] */
export function stats(items) {
  return `<div class="statrow">${items.map(s => {
    const d = s.b - s.a, pct = s.a ? Math.round(100 * Math.abs(d) / s.a) : 0;
    const good = (s.better || 'low') === 'low' ? d < 0 : d > 0;
    const f = x => x.toLocaleString('en-US', { maximumFractionDigits: s.digits ?? 2 });
    return `<div class="statcard ${good ? 'up' : 'down'}"><small>${s.label}</small>
      <p><span class="was">${f(s.a)}</span><span class="arrow">→</span><strong>${f(s.b)}</strong><span class="unit">${s.unit || ''}</span></p>
      <em>${d < 0 ? '▼' : '▲'} ${pct}% ${d < 0 ? 'lower' : 'higher'}</em>${s.note ? `<span class="note">${s.note}</span>` : ''}</div>`;
  }).join('')}</div>`;
}

/** A short time window with spans and point events. */
export function timeline({ from, to, spans = [], points = [], unit = 's', caption = '' }) {
  const x = t => (100 * (t - from) / (to - from)).toFixed(2) + '%';
  const ticks = [];
  for (let t = Math.ceil(from); t <= to; t++) ticks.push(t);
  return `<div class="tl">
    <div class="tl-track">
      ${spans.map(s => `<div class="tl-span ${s.tone || ''}" style="left:${x(s.a)};width:calc(${x(s.b)} - ${x(s.a)})"><span>${s.label}</span></div>`).join('')}
      ${points.map(p => `<div class="tl-pt ${p.tone || ''}${(p.t - from) / (to - from) > .7 ? ' end' : ''}" style="left:${x(p.t)}"><span>${p.label}</span></div>`).join('')}
    </div>
    <div class="tl-axis">${ticks.map(t => `<span style="left:${x(t)}">${t}${t === ticks.at(-1) ? ' ' + unit : ''}</span>`).join('')}</div>
  </div>${caption ? `<p class="viz-cap">${caption}</p>` : ''}`;
}
