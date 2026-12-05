const assets = new URL('.', import.meta.url);
const linkedRun = new URLSearchParams(location.search).get('run');
const dataset = fetch(new URL('results.json',assets)).then(response=>{
  if (!response.ok) throw new Error('Replay data unavailable');
  return response.json();
});
const escapeText = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const point = v => Array.isArray(v) && v.length>=2 && v.slice(0,2).every(Number.isFinite);
const seconds = t => Number.isFinite(t) ? t.toFixed(1)+' s' : '未达到';
const degrees = a => Number.isFinite(a) ? Math.round(a)+'°' : '无参考';
const label = {old:'旧版 1.10',new:'现场版 1.11',relations:'仅空间关系'};
function extent(run,rect){
  const xs=[rect[0],rect[2]],ys=[rect[1],rect[3]];
  for(const f of run.frames) for(const k of ['old','new','relations','reference']){
    const p=f[k]?.xy;
    if(point(p)){xs.push(p[0]);ys.push(p[1]);}
  }
  const l=Math.max(0,Math.min(...xs)-36),r=Math.min(1700,Math.max(...xs)+36);
  const t=Math.max(0,Math.min(...ys)-36),b=Math.min(1177,Math.max(...ys)+36);
  return [l,t,r-l,b-t];
}
function marker(p,angle,color,r){
  if(!point(p)) return '';
  const tip=Number.isFinite(angle)?'<path d="M 0 '+(-r)+' L '+(2.5*r)+' 0 L 0 '+r+' Z" transform="rotate('+angle+')" fill="'+color+'" stroke="white" stroke-width="1"/>':'';
  return '<g transform="translate('+p[0]+' '+p[1]+')">'+tip+'<circle r="'+r+'" fill="'+color+'" stroke="white" stroke-width="1.4"/></g>';
}
function viewpoint(run,tick,arm,rect,bounds,grading){
  const f=run.frames[tick], p=f[arm]||{},col=arm==='old'?'#945424':'#096c5c', radius=Math.max(3.3,bounds[2]*.009);
  const points=run.frames.slice(0,tick+1).map(row=>row[arm]?.xy).filter(point);
  const grade=grading?'<rect x="'+rect[0]+'" y="'+rect[1]+'" width="'+(rect[2]-rect[0])+'" height="'+(rect[3]-rect[1])+'" fill="#89b994" fill-opacity=".23" stroke="#53836b" stroke-width="1.5"/>'+
    ((run.blue||[]).length?'<polyline points="'+run.blue.filter(point).map(p=>p.slice(0,2).join(',')).join(' ')+'" stroke="#387cca" stroke-width="2.2" fill="none"/>':'')+
    marker(f.reference?.xy,f.reference?.headingDeg,'#625781',radius*.87):'';
  const hall=p.hall===true?'大厅内':p.hall===false?'大厅外':'大厅未核对';
  return '<figure><strong>'+label[arm]+'</strong><svg viewBox="'+bounds.join(' ')+'" aria-label="'+label[arm]+'在 LL2 图上的位置和镜头朝向" role="img"><image href="ll2-assets/window-plan.jpg" width="1700" height="1177"/>'+grade+
    points.map(v=>'<circle cx="'+v[0]+'" cy="'+v[1]+'" r="'+(radius*.6)+'" opacity=".38" fill="'+col+'"/>').join('')+marker(p.xy,p.headingDeg,col,radius)+
    '</svg><figcaption>'+(point(p.xy)?(grading?hall+' · 朝向差 '+degrees(p.headingErrorDeg):'当前首选 · 镜头朝向 '+degrees(p.headingDeg)):'本次没有可用的位置判断')+'</figcaption></figure>';
}
const featureNames={doorGroup:'门组', glassProxy:'疑似玻璃隔断', opening:'开口', corner:'转角'};
function observationFigure(rel) {
  const obs=(rel.features||[]).map(o=>({...o,coord:o.localXZ||o.p})).filter(o=>point(o.coord));
  if (!obs.length) return '';
  const xs=obs.map(o=>o.coord[0]), ys=obs.map(o=>o.coord[1]);
  const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
  const scale=Math.min(31,236/Math.max(1,Math.max(...xs)-Math.min(...xs)),108/Math.max(1,Math.max(...ys)-Math.min(...ys)));
  const xy=p=>[150+(p[0]-cx)*scale,73+(p[1]-cy)*scale];
  const marks={doorGroup:'◆',opening:'○',corner:'∟',glassProxy:'▱'};
  const anchors=new Set(rel.candidates?.[0]?.matches?.map(m=>m.observed) || []);
  const host=point(rel.hostXZ)?xy(rel.hostXZ):null;
  const hostDot=host&&host[0]>=4&&host[0]<=295&&host[1]>=4&&host[1]<=140?'<circle cx="'+host[0]+'" cy="'+host[1]+'" r="3" fill="#242b28"><title>Zoe 当前相机位置</title></circle>':'';
  const labels=obs.map(o=>{const [x,y]=xy(o.coord),ink=anchors.has(o.id)?'#0a6e5a':'#526562';
    return '<g><title>'+escapeText(featureNames[o.kind])+' '+escapeText(o.id)+'</title><text x="'+x+'" y="'+y+'" text-anchor="middle" font-weight="bold" font-size="15" fill="'+ink+'">'+(marks[o.kind]||'·')+'</text><text x="'+(x+7)+'" y="'+(y+3)+'" fill="'+ink+'" font-size="10">'+escapeText(o.id)+'</text></g>';
  }).join('');
  return '<figure class="rel-geometry"><svg viewBox="0 0 302 162" aria-label="本次评分使用的局部设施相对位置" role="img"><path d="M 15 142 v 5 h '+scale+' v -5" stroke="#55685f" fill="none"/><text x="15" y="157" font-size="9">1 m</text>'+hostDot+labels+'</svg><figcaption>局部俯视 · 米制同尺度 · 图上编号对应所见设施。○ 开口、∟ 转角、◆ 门组、▱ 疑似玻璃隔断。绿色为首选所用观测。</figcaption></figure>';
}
function tickEvidence(row) {
  const r=row.relation;
  if(!r)return '';
  const tagLine=Object.entries(featureNames).map(([k,n])=>n+' '+(r.counts?.[k]??0)).join(' · ');
  const subset=(r.candidates||[]).slice(0,2).map((c,i)=>{
    const names=(c.matches||[]).map(m=>featureNames[m.kind]+' #'+m.observed);
    const score=Number.isFinite(c.cost)?c.cost.toFixed(3):'—';
    return '<tr><th scope="row">候选 '+(i+1)+'</th><td>'+escapeText(names.join('、')||'无')+'</td><td>'+score+'</td></tr>';
  }).join('');
  const status=r.unique?'符合现场确认条件':((r.candidates||[]).length?'仍有歧义，未确认':'证据不足，未形成候选');
  return '<p><strong>'+status+'</strong> · '+escapeText(tagLine)+'</p>'+observationFigure(r)+(subset?'<div class="ar-scroll"><table><thead><tr><th>空间关系</th><th>匹配到的观测</th><th>代价（越低越合）</th></tr></thead><tbody>'+subset+'</tbody></table></div>':'');
}
function metricsTable(run){
  const rows=['old','new','relations'].map(k=>{
    const m=run.metrics[k];if(!m)return '';
    return '<tr><th scope="row">'+label[k]+'</th><td>'+m.emitted+' / '+m.total+'</td><td>'+m.hallHits+'</td><td>'+m.jointHits+'</td><td>'+seconds(m.firstJointS)+'</td><td>'+seconds(m.stableJointS)+'</td></tr>';
  }).join('');
  return '<div class="ar-scroll"><table><thead><tr><th>方法</th><th>输出 / 总时刻</th><th>大厅正确</th><th>大厅与朝向均正确</th><th>首次两者均对</th><th>稳定到结束</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
}
export async function mountRelations(root,key){
  root.innerHTML='<p>正在读取逐帧空间关系对照…</p>';
  const sets=await dataset;
  if(!root.isConnected)return;
  const run=sets.runs[key], rect=sets.protocol.hallRectPx;
  const bounds=extent(run,rect);
  const outcome=run.metrics.new;
  const heading=Number.isFinite(outcome.stableJointS)?'从 '+seconds(outcome.stableJointS)+' 开始，大厅和朝向持续正确。':'这趟未能持续认对大厅和朝向。';
  const cases=(run.evidence||[]).filter(e=>Number.isFinite(e.t));
  const policy=sets.releasePolicy.runs[key];
  const useSketch=policy.baseline.meanDistanceToSketchM!=null;
  const errorKey=useSketch?'meanDistanceToSketchM':'meanDistanceToOfflineReferenceM';
  const comparison='若直接采用未确认的首选，平均距'+(useSketch?'手绘蓝线':'离线位置参考')+'由 '+policy.baseline[errorKey].toFixed(2)+' m 增至 '+policy.promoteUnconfirmed[errorKey].toFixed(2)+' m。现场版等到确认后再切换，本场为 '+policy.confirmedOnly[errorKey].toFixed(2)+' m。';
  root.innerHTML='<h2>用门组、隔断、开口和转角定位</h2><p class="ar-key">'+heading+'</p>'+
    '<p>每两秒更新一次。仅空间关系栏包含尚未确认的首选；现场版只在连续确认后采用新位置。算法把前面遇到的设施放在同一局部坐标系内，用它们的相对位置与整层图纸比较。每个箭头表示 Zoe 后置镜头的朝向。</p>'+
    metricsTable(run)+'<p class="ar-note">'+comparison+' 表格按完整的两秒时刻计数，回放另含末次深度观测。</p><div class="rel-tools"><label>回放时刻 <input data-control="time" type="range" min="0" max="'+(run.frames.length-1)+'" step="1"> <output></output></label>'+
    '<label>右图 <select data-control="arm"><option value="relations">仅空间关系 · 暂定候选</option><option value="new">1.11 现场采用的位置</option></select></label>'+
    '<label><input type="checkbox" data-control="grade" checked> 叠加评分参考</label></div>'+
    '<div class="ar-row" data-view="maps"></div><p class="ar-note">棕色和绿色为新旧首选及历次位置。紫色为离线参考；绿色框为大厅评分区。'+(run.blue?.length?'蓝线为事后手绘路径。':'本场没有手绘蓝线。')+'</p>'+
    '<details open><summary>此刻实际用到了什么结构？</summary><div data-view="observations"></div></details><h3>现场证据</h3><div class="rel-examples" data-view="cases"></div><div data-view="evidence"></div>'+
    '<details><summary>怎样评估稳定性和朝向？</summary><p>大厅内且与离线镜头方位相差至多 25°，计为同时判对。稳定要求至少连续三个有独立观测的两秒时刻判对，并保持到结束；偶然选中一次单独计数。</p>'+
    '<p>开口指深度轮廓中的空隙，门的凹位也会触发。疑似玻璃需要画面和深度同时支持，两趟都没有通过这个条件的观测。</p>'+
    '<p>朝向参考通过八趟离线融合变换和两台同行轨迹的对齐得到，没有现场实测的逐秒绝对方位。蓝线只用于 60° / 75 mm 的事后路径核对。两者均不参与候选搜索或筛选。</p></details>';
  const find=s=>root.querySelector(s), slider=find('[data-control=time]'), mode=find('[data-control=arm]'), grading=find('[data-control=grade]');
  const casesRow=find('[data-view=cases]');
  const tickAt=t=>run.frames.reduce((best,f,i)=>Math.abs(f.t-t)<Math.abs(run.frames[best].t-t)?i:best,0);
  const buttons=cases.map((e,i)=>{const b=document.createElement('button');b.type='button';b.textContent=seconds(e.t)+' · '+e.title;b.onclick=()=>{slider.value=tickAt(e.t);draw(i);};casesRow.append(b);return b});
  function draw(selected){
    const i=Number(slider.value),t=run.frames[i].t;
    const index=Number.isInteger(selected)?selected:cases.findIndex(x=>tickAt(x.t)===i);
    find('output').textContent=seconds(t);
    find('[data-view=maps]').innerHTML=viewpoint(run,i,'old',rect,bounds,grading.checked)+viewpoint(run,i,mode.value,rect,bounds,grading.checked);
    find('[data-view=observations]').innerHTML=tickEvidence(run.frames[i]);
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(index===j)));
    const e=cases[index], panel=find('[data-view=evidence]');
    if(!e){panel.innerHTML='<p class="ar-note">选择上方关键帧可核对当时的画面和候选关系。</p>';return;}
    const file=e.image?.split('/').at(-1);
    const path=file?new URL(encodeURIComponent(file),assets).href:'';
    panel.innerHTML='<p>'+escapeText(e.description)+'</p>'+(path?'<figure><a href="'+path+'" target="_blank" rel="noopener"><img loading="lazy" src="'+path+'" alt="'+escapeText(e.title)+'"></a><figcaption>点击放大现场证据。</figcaption></figure>':'');
  }
  const params=new URLSearchParams(location.search);
  const target=Number(params.get('at'));
  const requested=params.get('panel')==='relations'&&params.has('at')&&linkedRun===key&&Number.isFinite(target)&&target>=0&&target<=run.durationS?target:null;
  const caseIndex=Math.max(0,cases.findIndex(e=>['hall-only','confirmed-gain','tentative-gain','ambiguity'].includes(e.event)));
  slider.value=Number.isFinite(requested)?tickAt(requested):(cases.length?tickAt(cases[caseIndex].t):0);
  slider.oninput=()=>draw();mode.onchange=()=>draw();grading.onchange=()=>draw();
  draw(Number.isFinite(requested)?undefined:(cases.length?caseIndex:undefined));
}
