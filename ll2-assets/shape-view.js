(async function(){
 const el=document.getElementById('shape-result'),run=document.getElementById('run'),ns='ll2-assets/';
 const response=await fetch(ns+'shape-prefix.json');if(!response.ok)throw Error(response.status);const data=await response.json();
 function poly(points,color,w=2){return '<polyline fill="none" stroke="'+color+'" stroke-width="'+w+'" points="'+points.map(p=>p.join(',')).join(' ')+'"/>'}
 function dot(p,color,r){return '<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+r+'" fill="'+color+'"/>'}
 function refresh(){
  const d=data[run.value],names=['旧时间窗 · 双机','局部形状 · 单机','局部形状 · 双机'];
  el.innerHTML='<h2>先拼局部形状，再搜索 LL2</h2><p><b>两场都没有持续选中正确大厅。</b> 每个深度关键帧（约两秒）重新全图搜索。拖动时间查看当时累积的结构、前三个分离的候选位置及历史轨迹。</p><label>回放时刻 <input id="sh-time" type="range" min="0" max="'+(d.rows[2].length-1)+'" value="'+d.idx+'"> <output id="sh-clock"></output></label><div id="sh-views"></div><h3>哪条侧向线段影响了选择？</h3><p id="sh-note"></p><div class="cols">'+d.imgs.map(([file,t],i)=>'<figure style="margin:0"><img style="width:100%" src="'+ns+file+'"><figcaption>'+['Zoe · 左视','Lisa · 右视'][i]+'，'+t+' s</figcaption></figure>').join('')+'</div><details><summary>评分、反事实检验与搜索范围</summary><p>评分区为上方大厅包围框（图纸像素 x 660–833、y 219–301）。稳定要求连续命中至结束且至少四秒。蓝线距离是轨迹点到手绘线的平均最近距离；另一项是到同期 Lisa 离线配准轨迹的平均距离。两者仅用于评分。首选不等于系统已确认进入。</p><p>局部线段从近似竖直的深度片提取，正交端点提议转角，相邻共线端点间的缺口提议开口，均可能来自家具。每次在整张图的建筑轮廓内搜索平移与朝向，再精搜候选；图纸深色线条也包含家具和注记。候选编号按本时刻代价排列。双机用同期共同位移近似对齐，未测量的精确外参仍是误差来源。</p><p>在首次单双机首选相距超过 5 m 的时刻，对当时每一条 Lisa 线段分别删除并重搜。插图展示影响最大的一条。删线可能同时改变开口、转角提议及空间采样。</p></details>';
  const slider=el.querySelector('input'),orig=d.rows[2][d.idx];el.querySelector('#sh-note').textContent=orig.t+' s 首次出现超过 5 m 的单双机分歧。删除 Lisa 的 '+d.len+' m 线段后，双机首选移动 '+d.move+' m。逐条删除共检验 '+(d.abl.length-1)+' 段。两场均无可验证的提前量。';
  function paint(){
   const i=Number(slider.value);el.querySelector('#sh-clock').textContent=d.rows[2][i].t+' s';
   const pair=[d.rows[1][i],d.rows[2][i]],points=pair.flatMap(r=>r.lines.flatMap(l=>[l.slice(0,2),l.slice(2,4)])).concat([[0,0]]);
   const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);const rect=[Math.min(...xs)-1,Math.min(...ys)-1,Math.max(...xs)-Math.min(...xs)+2,Math.max(...ys)-Math.min(...ys)+2].join(' ');
   let shapes=pair.map((r,j)=>'<div><b>'+names[j+1]+'</b><svg viewBox="'+rect+'">'+r.lines.map((l,k)=>poly([l.slice(0,2),l.slice(2,4)],j&&i===d.idx&&k===d.wall?'#d52230':l[4]?'#db7133':'#126782',j&&i===d.idx&&k===d.wall?.16:.08)).join('')+poly(r.trail,'#999',.06)+r.corn.map(p=>dot(p,'#57238f',.13)).join('')+r.op.map(p=>dot(p,'#188651',.14)).join('')+'</svg></div>').join('');
   let tracks=d.rows.map((rs,j)=>{let r=rs[i],m=d.metrics[j];return '<div><b>'+names[j]+'</b><svg viewBox="90 0 1340 1100"><image href="'+ns+'window-plan.jpg" width="1700" height="1177"/><rect x="660" y="219" width="173" height="82" fill="#51bd7b" opacity=".26"/>'+poly(d.ref,'#447ddb',4)+poly(d.offline,'#aaa',3)+poly(rs.slice(0,i+1).filter(r=>r.p).map(r=>r.p),'#126782',5)+r.c.map((c,k)=>dot(c,k?'#e48251':'#086b50',10)+'<text x="'+(c[0]+13)+'" y="'+c[1]+'" font-size="32">'+(k+1)+'</text>').join('')+(r.p?dot(r.p,'#086b50',9):'')+'</svg><small>全程大厅 '+m[0]+'/'+m[1]+' · 离线参考 '+m[3].toFixed(2)+' m'+(m[4]!=null?' · 蓝线 '+m[4].toFixed(2)+' m':'')+'</small></div>'}).join('');
   el.querySelector('#sh-views').innerHTML='<h3>此刻看见的局部形状</h3><small>蓝 Zoe · 橙 Lisa · 紫点 转角 · 绿点 疑似开口 · 红线 删除检验</small><div class="cols">'+shapes+'</div><h3>此刻候选与已走轨迹</h3><small>绿色框 上方大厅 · 深绿点 首选 · 橙点 备选 · 灰线 整场离线配准（仅评分）</small><div class="cols">'+tracks+'</div>';
  }slider.oninput=paint;paint()
 }run.addEventListener('change',refresh);refresh()
})().catch(()=>{document.getElementById('shape-result').textContent='形状回放加载失败，请刷新页面。'})
