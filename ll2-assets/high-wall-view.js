(async()=>{
 const box=document.getElementById('high-wall-result'),sel=document.getElementById('run');
 const resp=await fetch('ll2-assets/high-walls.json');if(!resp.ok)throw Error(resp.status);const sessions=await resp.json();
 const path=(v,color,w)=>'<polyline fill="none" stroke="'+color+'" stroke-width="'+w+'" points="'+v.map(p=>p.join(',')).join(' ')+'"/>';
 function render(){
 const k=sel.value,rows=sessions[k],a=k==='60/75',modes=['single','dual'];
 box.innerHTML='<h2>高处墙形 · 单趟截断盲测</h2><p><b>'+ (a?'两机均从 4 秒开始输出，均未选对大厅。':'Lisa 让候选提前 20 秒出现，两种配置均未选对大厅。')+'</b></p><p>八场完整网格复核得到 3,213 个重复观察的高墙格。代入压缩包提供的已知大厅配准变换，到图纸线的中位距离为 10.36 cm，82.26% 在 30 cm 内。包内原始全图粗搜排名第一的轨迹中心位于 (875,493)，在上方大厅评分区外。</p><label>只看截至 <output></output> 的数据　<input type="range" min="0" max="'+(rows.length-1)+'" value="'+(a?2:4)+'"></label><div class="hw-cols cols"></div><p class="hw-summary"></p><details><summary>盲测口径与评分</summary><p>最终网格没有逐面时间戳。本轮只读取截止时刻以前的深度关键帧及位姿，用近水平面估计地板，保留离地 1.5–2.6 m 的近竖直表面。在 5 cm 网格内要求至少两份深度观测。双机也只用当时已有的共同运动和墙面做对齐。每 2 秒按固定比例尺，在图纸范围内搜索旋转和平移，用截断于 0.8 m 的墙点距离平方均值精排。粗搜采样与包内原脚本有差异。既有大厅坐标、蓝线及离线变换均未输入盲搜。</p><p>两条轨迹都有输出时才比较误差。橙点标示同一时刻 Lisa 离线参考位置，仅供事后核对。绿色框为大厅评分区。最后一个时间格截止于 '+rows.at(-1).t+' 秒。</p></details>';
 function paint(){
 let i=Number(box.querySelector('input').value),r=rows[i];box.querySelector('output').textContent=r.t+' s';
 let points=[...r.single.shape,...r.dual.shape,[0,0]];let x=points.map(p=>p[0]),y=points.map(p=>p[1]);let rect=[Math.min(...x)-1,Math.min(...y)-1,Math.max(...x)-Math.min(...x)+2,Math.max(...y)-Math.min(...y)+2].join(' ');
 box.querySelector('.hw-cols').innerHTML=modes.map((m,j)=>{let b=r[m],track=rows.slice(0,i+1).filter(t=>t[m].candidates.length).map(t=>t[m].candidates[0].slice(2));return '<div><h3>'+['单机 Zoe','双机 Zoe + Lisa'][j]+'</h3><small>'+b.n+' 个重复观测格 · '+(b.candidates.length?'已输出候选':'观测不足')+'</small><svg viewBox="'+rect+'" aria-label="局部高墙轮廓">'+b.shape.map(p=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r=".085" fill="#086e65"/>').join('')+'</svg><svg viewBox="170 0 980 800" aria-label="轨迹和前三个候选"><image href="ll2-assets/window-plan.jpg" width="1700" height="1177"/><rect x="660" y="219" width="173" height="82" fill="#50bc79" opacity=".3"/>'+path(track,'#087768',4)+b.candidates.map((c,h)=>'<circle cx="'+c[2]+'" cy="'+c[3]+'" r="'+(h?7:11)+'" fill="'+(h?'#747c82':'#076b60')+'"><title>第 '+(h+1)+' 位</title></circle>').join('')+(r.reference?'<circle cx="'+r.reference[0]+'" cy="'+r.reference[1]+'" r="8" fill="#e88843"/>':'')+'</svg></div>'}).join('');
 box.querySelector('.hw-summary').textContent=a?'26 个共同输出时刻，距蓝线平均为单机 57.62 m、双机 30.44 m。两者大厅首选命中均为 0/26。':'单机 2 次、双机 12 次输出，大厅首选均为零命中。只有 28 和 30 秒能配对比较；距离线轨迹分别平均为单机 41.81 m、双机 74.27 m。';
 }box.querySelector('input').oninput=paint;paint()
 }sel.addEventListener('change',render);render()
})().catch(()=>document.getElementById('high-wall-result').textContent='高墙回放加载失败，请刷新。')
