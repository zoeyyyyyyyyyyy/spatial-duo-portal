// Compare only outputs available by the playback time. Coordinates are in native FL1 pixels.
const styles = new URL('./view.css?v=1', import.meta.url).href;
if (!document.querySelector('link[data-replay-comparison-css]')) {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = styles;
  link.dataset.replayComparisonCss = '';
  document.head.append(link);
}

const keys = ['old', 'new'];
const labels = {old: '旧版', new: '新版'};
const colors = {old: '#a34626', new: '#006667'};
const seconds = t => Number(t).toFixed(2) + ' s';
const validPoint = p => Array.isArray(p) && p.length >= 2 && p.slice(0, 2).every(Number.isFinite);
const rowPoint = row => row && Number.isFinite(row.x) && Number.isFinite(row.y) ? [row.x, row.y] : null;
const atTime = (rows, t) => rows.findLast(row => row.t <= t + 1e-8);
const htmlEl = (tag, className, content) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (content) el.textContent = content;
  return el;
};
function svgEl(tag, attrs, title) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (title) {
    const node = document.createElementNS(el.namespaceURI, 'title');
    node.textContent = title;
    el.append(node);
  }
  return el;
}
function eventName(e) {
  if (e.kind === 'entry') return e.door + ' 门确认';
  return (e.state === 'withdraw' ? '撤回' : '给出') + (e.turn ? '转向提示' : '路口范围');
}
function entryName(e) {
  if (e?.reason === 'stale') return '暂无新候选记录';
  if (!e || e.state === 'none' || !e.door) return '尚未选门';
  return e.door + ' 门 · ' + (e.state === 'confirmed' ? '已确认' : '候选');
}
function locationName(p, entry, dataset) {
  if (!p) return entry?.state === 'confirmed' ? '等待首个室内位置' : '尚无室内定位';
  const mode = p.mode === 'region' || p.mode === 'junction' ? '路口范围' : p.mode === 'point' ? '单点' : '候选点';
  const nearest = Object.entries(dataset.doors || {}).filter(([,xy]) => validPoint(xy))
    .map(([door, [x,y]]) => ({door, pixels: Math.hypot(x-p.x,y-p.y)}))
    .sort((a,b) => a.pixels-b.pixels)[0];
  if (!nearest || !(dataset.mapPxPerM > 0)) return 'FL1 · ' + mode;
  return mode + ' · 距 ' + nearest.door + ' 门 ' + (nearest.pixels/dataset.mapPxPerM).toFixed(1) + ' m';
}
function hintName(h) {
  if (!h) return '尚未给出';
  if (h.state === 'withdraw') return '已撤回 · ' + seconds(h.t);
  if (h.turn) return '转向提示 · ' + seconds(h.t);
  return '已给范围 · ' + seconds(h.t);
}

export function createReplayOverlay(host, dataset, {map, onSeek}) {
  const versions = dataset.versions;
  const visible = {old:true, new:true};
  const refs = {};
  host.classList.add('rc-panel');
  const controls = htmlEl('div', 'rc-controls');
  const switches = htmlEl('div', 'rc-switches');
  switches.setAttribute('role', 'group');
  switches.setAttribute('aria-label', '地图轨迹图层');
  const events = [];
  const board = htmlEl('div', 'rc-table');
  const head = htmlEl('div', 'rc-row rc-head');
  for (const s of ['版本', '入口', '室内位置', '路口提示']) head.append(htmlEl('span', '', s));
  board.append(head);
  for (const k of keys) {
    const v = versions[k];
    const toggle = htmlEl('label', 'rc-toggle rc-' + k);
    const box = document.createElement('input');
    box.type = 'checkbox'; box.checked = true; box.dataset.rcToggle = k;
    toggle.append(box, htmlEl('i', 'rc-line'), document.createTextNode(labels[k] + '轨迹'));
    switches.append(toggle);
    const row = htmlEl('div', 'rc-row rc-' + k);
    const name = htmlEl('strong','rc-version',labels[k]);
    const entry = htmlEl('span'), position = htmlEl('span'), hint = htmlEl('span');
    for (const [node, label] of [[entry,'入口'],[position,'室内位置'],[hint,'路口提示']]) node.dataset.label = label;
    row.append(name, entry, position, hint); board.append(row);
    refs[k] = {entry, position, hint};
    box.addEventListener('change', () => {visible[k] = box.checked; render(lastTime);});
    for (const e of v.entries.filter(e => e.state === 'confirmed')) events.push({...e, version:k, kind:'entry'});
    for (const e of v.hints) events.push({...e, version:k, kind:'hint'});
  }
  controls.append(switches);
  events.sort((a, b) => a.t - b.t || keys.indexOf(a.version) - keys.indexOf(b.version));
  if (events.length) {
    const select = htmlEl('select', 'rc-jump');
    select.setAttribute('aria-label','跳到一次入口确认、路口提示或撤回');
    select.append(new Option('跳至入口或路口事件', ''));
    for (const event of events) {
      select.append(new Option(seconds(event.t) + ' · ' + labels[event.version] + ' ' + eventName(event), String(event.t)));
    }
    select.addEventListener('change', () => {
      if (select.value !== '') onSeek(Math.ceil(Number(select.value) * 100 - 1e-8) / 100);
      select.value = '';
    });
    controls.append(select);
  }
  const notes = htmlEl('details', 'rc-notes');
  notes.append(htmlEl('summary','','版本与地图标记'));
  for (const k of keys) {
    const v = versions[k];
    const label = v.label && v.label !== labels[k] ? labels[k] + ' · ' + v.label : labels[k];
    const p = htmlEl('p'); p.append(htmlEl('strong','',label),document.createTextNode('　' + (v.description || '')));
    notes.append(p);
  }
  notes.append(htmlEl('p','','菱形和圆点标记各版最近一次图纸首选。候选仍有分歧时，这个点仅供回放核查。圈出的门是该版当时选中的入口，路口阴影表示已经给出的范围。两版共用原始 GPS。'));
  const turnNote = htmlEl('span','rc-turn-note');
  if (!events.some(e => e.kind === 'hint' && e.turn)) turnNote.textContent = '本场两版均未给出转向指令。';
  host.replaceChildren(controls, board, turnNote, notes);
  let lastTime = 0;
  function visiblePoints(t) {
    return keys.flatMap(k => {
      if (!visible[k]) return [];
      const p = rowPoint(atTime(versions[k].positions, t));
      return p ? [p] : [];
    });
  }
  function render(t) {
    lastTime = t;
    map.querySelector('[data-rc-overlay]')?.remove();
    const group = svgEl('g',{'data-rc-overlay':'','pointer-events':'none'});
    const top = svgEl('g', {});
    for (const k of keys) {
      const v = versions[k], color = colors[k], isOld = k === 'old';
      const e = atTime(v.entries, t), p = atTime(v.positions, t), h = atTime(v.hints, t);
      const fields = refs[k];
      fields.entry.textContent = entryName(e);
      fields.entry.title = [e?.detail || e?.text, e?.candidates?.length > 1 ? '依次考虑 ' + e.candidates.join('、') : ''].filter(Boolean).join('。');
      fields.position.textContent = locationName(p,e,dataset);
      fields.position.title = p ? 'FL1 图上首选 (' + p.x.toFixed(1) + ', ' + p.y.toFixed(1) + ') · 最近更新 ' + seconds(p.t) : '';
      fields.hint.textContent = hintName(h);
      fields.hint.title = h?.text || '';
      if (!visible[k]) continue;
      const layer = svgEl('g',{'data-version':k});
      const doorPoint = dataset.doors?.[e?.door];
      if (validPoint(doorPoint) && e.state !== 'none') {
        const [cx, cy] = doorPoint;
        top.append(svgEl('circle',{cx,cy,r:isOld?12:8.5,fill:'none',stroke:color,'stroke-width':2.8,
          'stroke-dasharray':e.state === 'confirmed' ? 'none' : '3 3','vector-effect':'non-scaling-stroke'}, labels[k] + ' ' + entryName(e)));
      }
      const region = rowPoint(h);
      if (h?.state === 'issue' && region && h.radiusM > 0 && dataset.mapPxPerM > 0) {
        layer.append(svgEl('circle',{cx:region[0],cy:region[1],r:h.radiusM*dataset.mapPxPerM,
          fill:color,'fill-opacity':.10,stroke:color,'stroke-width':2,
          'stroke-dasharray':isOld?'4 4':'none','vector-effect':'non-scaling-stroke'}, labels[k] + ' 路口提示范围'));
      }
      let path = '', move = true;
      for (const point of v.positions) {
        if (point.t > t + 1e-8) break;
        const xy = rowPoint(point);
        if (!xy) {move=true; continue;}
        path += (move?'M':'L') + xy[0] + ' ' + xy[1] + ' '; move=false;
      }
      if (path) layer.append(svgEl('path',{d:path,stroke:color,fill:'none',
        'stroke-width':isOld?4.5:2.6,'stroke-dasharray':isOld?'7 5':'none',
        'stroke-linejoin':'round','vector-effect':'non-scaling-stroke'}, labels[k]+'室内首选轨迹'));
      if (rowPoint(p)) {
        const {x,y} = p;
        if (isOld) {
          top.append(svgEl('path',{d:'M'+x+' '+(y-7)+' l7 7 -7 7 -7 -7 z',fill:'#fff',stroke:color,'stroke-width':2.3,
            'vector-effect':'non-scaling-stroke'},'旧版定位 · '+seconds(p.t)));
        } else {
          top.append(svgEl('circle',{cx:x,cy:y,r:4,fill:color,stroke:'#fff','stroke-width':1.5,
            'vector-effect':'non-scaling-stroke'},'新版定位 · '+seconds(p.t)));
        }
      }
      group.append(layer);
    }
    group.append(top); map.append(group);
  }
  return {render, visiblePoints};
}
