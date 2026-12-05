(async () => {
  const panel = document.getElementById('hall-results');
  const selector = document.getElementById('run');
  const assets = 'll2-assets/';
  const ink = { old: '#825034', dual: '#08675b', single: '#08675b', sceneOnly: '#08675b', reference: '#49445f', marker: '#a82388' };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt = (value, digits=1) => Number.isFinite(value) ? value.toFixed(digits) : '—';
  const labels = { elevator:'疑似电梯', stairs:'疑似楼梯', directory:'导览牌', studio:'工作室字样', lab:'实验室字样', office:'办公室字样', classroom:'教室字样' };
  const point = p => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]);
  function asset(value) {
    if (!value) return null;
    const last = String(value).split('/').pop();
    if (!/^[a-zA-Z0-9_.-]+\.(jpg|png|webp)$/i.test(last)) return null;
    return assets+'hall-stills/'+last;
  }
  function archive() {
    return '<details open><summary>Claude 怎样把八场扫描放进同一个大厅？查看原图</summary><p>原图将 LL2 导览牌、三部电梯的凹位、会议小间和中庭栏杆联系起来。压缩包中的局部搜索已给定电梯墙与图纸的对应点，允许 5 m 偏差，然后用融合后的墙形细化位姿。包内未记录首次得出这个对应点的过程。</p><div class="hall-archive">'+[
      ['overlay','八场融合后的最终叠图。点击放大查看现场照片与七处标注。'],
      ['sign','原始导览牌照片。红色 YOU ARE HERE 指向图中位置，周围同时列出多间房间。']
    ].map(([p,caption])=>'<figure><a href="'+assets+'claude-figs/'+p+'.jpg" target="_blank" rel="noopener"><img loading="lazy" alt="'+esc(caption)+'" src="'+assets+'claude-figs/'+p+'.jpg"></a><figcaption>'+caption+'</figcaption></figure>').join('')+'</div></details>';
  }
  function line(frames, field, color, style='') {
    let path='', dots='', previous=null;
    const isEstimate=field!=='reference';
    for (const f of frames) {
      const xy=f[field];
      if (!point(xy)) { previous=null; continue; }
      let connect=previous!==null;
      if (connect && isEstimate) {
        const prevXY=previous[field];
        const onMap=Math.hypot(xy[0]-prevXY[0],xy[1]-prevXY[1])/6.405;
        const a=previous.localXZ,b=f.localXZ;
        connect=point(a) && point(b) && onMap<=Math.hypot(a[0]-b[0],a[1]-b[1])+2;
      }
      path+=(connect?'L':'M')+xy[0]+' '+xy[1]+' ';
      if (isEstimate) dots+='<circle cx="'+xy[0]+'" cy="'+xy[1]+'" r="2.6" fill="'+color+'" opacity=".55"/>';
      previous=f;
    }
    return '<path fill="none" stroke="'+color+'" stroke-width="3.4" '+style+' d="'+path+'"/>'+dots;
  }
  function map(frames, field, title, bounds, blue) {
    const f=frames.at(-1), p=f[field], ref=f.reference;
    const markers=(field==='dual'?f.marker||[]:[]).filter(point);
    const candidates=(field==='dual'?f.candidates:field==='single'?f.candidatesSingle:[])||[];
    let svg='<svg viewBox="'+bounds.join(' ')+'" role="img" aria-label="'+esc(title)+'"><image href="'+assets+'window-plan.jpg" width="1700" height="1177"/><rect x="660" y="219" width="173" height="82" fill="#49ae67" fill-opacity=".18" stroke="#777f71" stroke-width="1.5"/>';
    if (blue?.length) svg+='<polyline fill="none" stroke="#3678c8" stroke-opacity=".64" stroke-width="3.5" points="'+blue.filter(point).map(p=>p.slice(0,2).join(',')).join(' ')+'"/>';
    svg+=line(frames,'reference',ink.reference,'stroke-dasharray="5 5"')+line(frames,field,ink[field]);
    candidates.slice(1,3).filter(point).forEach(c=>{svg+='<circle cx="'+c[0]+'" cy="'+c[1]+'" r="5" fill="#fff" stroke="'+ink[field]+'" stroke-width="2"/>';});
    markers.slice(0,8).forEach(m=>{svg+='<path d="M '+m[0]+' '+(m[1]-5)+' l 5 5 -5 5 -5 -5 Z" fill="none" stroke="'+ink.marker+'" stroke-width="2"/>';});
    if(point(ref)) svg+='<path d="M '+(ref[0]-6)+' '+(ref[1]-6)+' l12 12 m0 -12 l-12 12" stroke="'+ink.reference+'" stroke-width="3.5"/>';
    if(point(p)) svg+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="6" fill="'+ink[field]+'" stroke="white" stroke-width="2"/>';
    const measurements=[];
    if(point(p) && point(ref)) measurements.push('距同期离线参考 '+fmt(Math.hypot(p[0]-ref[0],p[1]-ref[1])/6.405,2)+' m');
    if(point(p) && blue?.length>1) {
      let nearest=Infinity;
      for (let i=1;i<blue.length;i++) {
        const a=blue[i-1], b=blue[i], dx=b[0]-a[0], dy=b[1]-a[1], length2=dx*dx+dy*dy;
        if (!length2) continue;
        const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length2));
        nearest=Math.min(nearest,Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy));
      }
      if(Number.isFinite(nearest)) measurements.push('距蓝线最近处 '+fmt(nearest/6.405,2)+' m');
    }
    const instant=measurements.length?'<br>本时刻 · '+measurements.join(' · '):'';
    return '<figure class="hall-map"><strong>'+title+'</strong>'+svg+'</svg><figcaption>'+(point(p)?'首选位置 ('+p.slice(0,2).map(Math.round).join(', ')+')':'此刻尚无位置输出')+instant+'</figcaption></figure>';
  }
  function statsTable(metrics) {
    const showBlue=Object.values(metrics).some(m=>Number.isFinite(m.meanBlue));
    return '<div class="hall-scroll"><table><thead><tr><th>方法</th><th>大厅命中 / 输出</th><th>持续命中起点</th><th>距离线轨迹均值</th>'+(showBlue?'<th>距手绘蓝线均值</th>':'')+'</tr></thead><tbody>'+[
      ['纯几何 · 双机','old'],['语义＋几何 · Zoe','single'],['双机 · 移除导览牌','sceneOnly'],['语义＋几何 · 双机','dual']
    ].map(([name,key])=>{const m=metrics[key]||{};return '<tr><td>'+name+'</td><td>'+esc(m.hit??'—')+' / '+esc(m.n??'—')+'</td><td>'+(Number.isFinite(m.stable)?fmt(m.stable)+' s':'未达到')+'</td><td>'+fmt(m.mean)+' m</td>'+(showBlue?'<td>'+fmt(m.meanBlue)+' m</td>':'')+'</tr>';}).join('')+'</tbody></table></div>';
  }
  function refinements(run, data) {
    if (!data) return '';
    const row=(name,v)=>'<tr><td>'+name+'</td><td>'+v.hits+' / '+v.n+'</td><td>'+fmt(v.meanError,2)+' m</td><td>'+(Number.isFinite(v.stable)?fmt(v.stable)+' s':'未达到')+'</td></tr>';
    const table='<div class="hall-scroll"><table><tr><th>选区与微调方法 · 双机</th><th>大厅命中 / 输出</th><th>距离线轨迹均值</th><th>持续命中</th></tr>'+
      row('按高墙贴图分数重新选区',data.allow[run].dual)+row('保留语义首选区，在区内微调',data.keep[run].dual)+
      row('移除导览牌后保留首选区',data.keep[run].sceneDual)+'</table></div>';
    const pairs=data.pairs;
    const pin=(x,y,n)=>'<g><circle fill="#743985" stroke="#fff" stroke-width="1.5" cx="'+x+'" cy="'+y+'" r="9"/><text text-anchor="middle" fill="#fff" font-weight="bold" font-size="12" x="'+x+'" y="'+(y+4)+'">'+n+'</text></g>';
    const figure='<div class="hall-layout"><figure><svg viewBox="291 0 249 476" role="img" aria-label="原始画面中的八个文字点"><image href="'+assets+'hall-stills/30-130-Lisa-sign-3.92.jpg" width="540" height="720"/>'+pairs.map((p,i)=>pin(p.img[0]*540,p.img[1]*720,i+1)).join('')+'</svg><figcaption>Lisa，3.92 秒。数字标记八处文字。</figcaption></figure>'+
      '<figure><svg viewBox="604 135 366 645" role="img" aria-label="图纸上的八个候选对应点"><image href="'+assets+'window-plan.jpg" width="1700" height="1177"/>'+pairs.map((p,i)=>pin(p.map[0],p.map[1],i+1)).join('')+data.markers.map(p=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="9" fill="none" stroke="#db702f" stroke-width="4"/>').join('')+'</svg><figcaption>系统的首组对应；橙圈是两种拟合产生的「当前位置」候选。</figcaption></figure></div>';
    const sign='<details><summary>30° 场的导览牌如何对应到图纸？</summary>'+figure+'<p class="hall-sub">在 '+fmt(data.t,2)+' 秒回放时刻，系统提出八对文字位置，涉及教学空间、小厨房、教室和实验室。图中展示的是算法配对，重复标签仍可配错。同号仅表示候选对应。</p></details>';
    const door=run==='60/75' ? '<h3>Lisa 整场网格 · 三个门面</h3><p>用整场最终网格提取并匹配三个门面，算法选中图纸上的第二组电梯井。两个相反朝向的三面拟合残差分别为 '+fmt(100*data.door.fits[0].rms,1)+' cm、'+fmt(100*data.door.fits[1].rms,1)+' cm。这个数值只衡量门组几何贴合。前后偏移仍在 ±2 m 范围内，首次可识别时刻和手机绝对位置均未由此验证。</p>' : '<p class="hall-sub">30° 场的整场网格仅得到双门面匹配，仍有多个电梯组选项。</p>';
    return (run==='30/130'?sign:'')+'<details><summary>语义选区之后，高处墙形能否进一步校准？</summary><p>以下是电脑上的截断回放。每两秒按当时可见的 1.5–2.6 m 高墙做局部配准，分别检验保留语义选区、或允许贴墙分数改选区域。表中只统计有足够高墙证据的时刻。</p>'+table+door+'</details>';
  }
  let runs,refinement;
  try {const response=await fetch(assets+'hall-replay.json');if(!response.ok)throw Error();runs=(await response.json()).runs;
    try { const extra=await fetch(assets+'hall-refinement.json');if(extra.ok)refinement=await extra.json(); } catch {}}
  catch {panel.innerHTML='<h2>现场线索能辨认出大厅吗？</h2><p>回放数据尚未加载，可先查看原始识别依据。</p>'+archive();return;}
  function render(){
    const r=runs[selector.value];
    if(!r?.frames?.length){panel.textContent='本场暂无识别记录。';return;}
    const frames=r.frames,evidence=r.evidence||[];
    panel.innerHTML='<h2>现场线索能辨认出大厅吗？</h2>'+statsTable(r.metrics||{})+'<div class="hall-scrub"><label for="hall-time">回放</label><input type="range" id="hall-time" min="0" max="'+(frames.length-1)+'" step="1"><output id="hall-clock"></output></div><div class="hall-actions"><div class="hall-key"><span><b>●</b>当前首选</span><span><b>×</b>离线参考</span><span><b>▧</b>上方大厅评分区</span>'+(r.blue?.length?'<span><b style="color:#3678c8">━</b>手绘路线 · 仅评分</span>':'')+'</div><label>右图 <select id="hall-mode"><option value="dual">双机 · 现场线索＋几何</option><option value="single">单机 · 现场线索＋几何</option><option value="sceneOnly">双机 · 移除导览牌</option></select></label></div><p class="hall-sub">小点显示历次首选。相邻首选的位移比手机测得的相对位移多出 2 米以上时，两点之间断开，表示定位发生跳变。</p><div id="hall-maps" class="hall-layout"></div><div id="hall-observation" aria-live="off"></div>'+refinements(selector.value,refinement)+archive()+'<details><summary>现场关键帧、误识别与评分口径</summary><div class="hall-gallery">'+evidence.map(e=>{const url=asset(e.file);return url?'<figure><a href="'+url+'" target="_blank" rel="noopener"><img loading="lazy" alt="'+esc(e.label)+'" src="'+url+'"></a><figcaption><b>'+esc(e.label)+' · '+fmt(e.t)+' s</b><br>'+esc(e.caption)+'</figcaption></figure>':''}).join('')+'</div><p class="hall-sub">仅使用时间轴截至该时刻的观测。框选结果仍可能把普通门或玻璃门识别为电梯。导览牌列出的教室与实验室帮助辨认牌面，手机可能站在这些房间以外。菱形表示从牌面推算的图上候选。重复文字和符号可能产生多处配准。离线轨迹指标按时间对齐 Lisa 参考位置。手绘蓝线没有时间标记，指标为每个输出位置到线的最近距离均值；可用输出数量随方法变化。进入大厅包围框只验证区域。</p></details>';
    const slider=panel.querySelector('#hall-time'),mode=panel.querySelector('#hall-mode');
    const markerFrame=frames.findIndex(f=>f.marker?.length && f.dual);
    const first=markerFrame>=0 ? markerFrame : frames.findIndex(f=>f.cues?.length && f.dual);slider.value=Math.max(0,first);
    const pts=frames.flatMap(f=>[f.old,f.dual,f.single,f.reference,f.sceneOnly,...(f.candidates||[]),...(f.marker||[])]).filter(point);
    const x=pts.map(p=>p[0]).concat([650,850]),y=pts.map(p=>p[1]).concat([210,312]);const bounds=[Math.min(...x)-24,Math.min(...y)-24,Math.max(...x)-Math.min(...x)+48,Math.max(...y)-Math.min(...y)+48];
    function draw(){
      const i=Number(slider.value),f=frames[i],key=mode.value;
      panel.querySelector('#hall-clock').textContent=fmt(f.t)+' s';
      const history=frames.slice(0,i+1);
      panel.querySelector('#hall-maps').innerHTML=map(history,'old','纯几何 · 双机',bounds,r.blue)+map(history,key,mode.options[mode.selectedIndex].text,bounds,r.blue);
      const latest=evidence.filter(e=>e.t<=f.t+0.001).sort((a,b)=>b.t-a.t)[0];
      const directAsset=Number.isFinite(f.assetTime)&&f.assetTime>f.t+0.001?null:asset(f.asset);
      const url=directAsset||asset(latest?.file);
      const cues=(f.cues||[]).map(c=>esc(typeof c==='string'?(labels[c]||c):JSON.stringify(c))).join(' · ');
      const seenLabel=directAsset?'本场观测画面':latest?.label||'本场观测画面';
      const seenTime=directAsset?(f.assetTime??f.t):latest?.t;
      panel.querySelector('#hall-observation').innerHTML='<div class="hall-media">'+(url?'<a href="'+url+'" target="_blank" rel="noopener"><img src="'+url+'" alt="'+esc(seenLabel)+'"></a>':'<p class="hall-sub">暂无对应画面</p>')+'<div><strong>'+esc(seenLabel)+(Number.isFinite(seenTime)?' · '+fmt(seenTime)+' s':'')+'</strong><p class="hall-cue">'+(cues||'当前没有新增识别线索。')+'</p><small>'+(f.marker?.length?'牌面配准匹配 '+esc(f.markerCount??'—')+' 个标签，产生 '+f.marker.length+' 个位置候选。':'')+'</small></div></div>';
    }
    slider.addEventListener('input',draw);mode.addEventListener('change',draw);draw();
  }
  selector.addEventListener('change',render);render();
})();
