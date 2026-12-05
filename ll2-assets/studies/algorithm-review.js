(() => {
  const root = document.getElementById('algorithm-review');
  if (!root) return;
  const dir = 'll2-assets/studies/';
  const picker = document.getElementById('experiment-picker');
  if (!picker) {
    root.innerHTML = '<label>回放实验 <select id="ar-run"><option value="30/170">LL2 · 30° / 170 mm</option><option value="60/75">LL2 · 60° / 75 mm</option><option value="30/130">LL2 · 30° / 130 mm</option><option value="outdoor">11 月 27 日 · 室外进入 FL1</option><option value="outdoor-20261129">11 月 29 日 · 室外长步行 → 大厅</option></select></label>';
  }
  const control = picker || root.querySelector('select');
  if(!picker){
    const requested=new URLSearchParams(location.search).get('run');
    if([...control.options].some(o=>o.value===requested))control.value=requested;
  }
  const content = document.createElement('div');
  root.append(content);
  let data;
  const table = (headers, rows) => '<div class="ar-scroll"><table><thead><tr>' +
    headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const pic = (file, alt) => '<figure class="ar-photo"><img loading="lazy" src="'+dir+file+'" alt="'+alt+'"><figcaption>'+alt+'</figcaption></figure>';
  function repeat() {
    const s = data.revisit;
    const sides = s.cameraSides;
    const counts = ['lisa','both'].map(k=>sides.filter(r=>r.cameras[k]).length);
    const variants = [['dense','逐一核验'],['shortlist','所有参考混合选 8 帧'],['perReference','每趟各选 8 帧']];
    return '<details><summary>重访时，第二台相机在哪一趟帮上了忙？ · '+counts.join('/7 → ')+'/7</summary>'+
      '<p>固定查询手机为 Lisa，只改变上一趟 60° / 75 mm 留下的参考画面。查两台的参考后，多认出的是 60° / 90 mm，其余六趟的确认时刻相同。</p>'+
      pic('cross-side.jpg','60° / 90 mm 的 Lisa 在 12.0 秒看到的细节，与参考趟 Zoe 在 30.0 秒拍到的细节重合。33 个通过深度核验的匹配点，局部残差中位数 2.55 cm。')+
      '<p class="ar-note">确认需要两帧连续的相对位姿一致。七趟都是同一天同一大厅；另用一趟 FL1 作对照，两种方法均未触发。这里衡量重认同一处，尚无对应的绝对地图坐标精度。</p>'+
      table(['重访场次','只查 Lisa','查 Zoe 与 Lisa'],sides.map(r=>[r.name,...['lisa','both'].map(k=>r.cameras[k]?r.cameras[k].time.toFixed(1)+' s':'未确认')]))+
      '<p><strong>多存几趟参考后，怎样减少计算？</strong> 另取五趟中的 15 段作独立起点，每段 5 帧，固定三趟参考。下表只统计直到确认所需的精细匹配调用。</p>'+
      table(['检索策略','确认窗口','精细匹配次数','确认时间中位数¹'],variants.map(([key, label])=>{const x=s.windows[key]['3'];return [label,x.confirmed+'/15',x.verificationCalls,x.medianSecondsWhenConfirmed.toFixed(1)+' s'];}))+
      '<p class="ar-note">¹ 只计确认成功的窗口。每趟分别选候选可省 61.8% 匹配调用，确认中位数延后 2 秒。这里没有测手机运算耗时。</p></details>';
  }
  function floor(frames, i, name, color, blue) {
    const p=frames[i]?.xy;
    const points=frames.slice(0,i+1).filter(f=>f.xy);
    const dot=(xy,r,fill)=>'<circle cx="'+xy[0]+'" cy="'+xy[1]+'" r="'+r+'" fill="'+fill+'"/>';
    const [x,y,x2,y2]=data.rect;
    return '<figure><strong>'+name+'</strong><svg viewBox="637 145 375 195" role="img" aria-label="'+name+'在 LL2 的历次首选位置"><image href="ll2-assets/window-plan.jpg" width="1700" height="1177"/>'+
      '<rect x="'+x+'" y="'+y+'" width="'+(x2-x)+'" height="'+(y2-y)+'" fill="#69b886" fill-opacity=".19" stroke="#51795f" stroke-width="1"/>'+
      (blue?.length?'<polyline points="'+blue.map(p=>p.slice(0,2).join(',')).join(' ')+'" fill="none" stroke="#2473be" stroke-width="2.5"/>':'')+
      '<g opacity=".45">'+points.map(f=>dot(f.xy,2.5,color)).join('')+'</g>'+
      (p?'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="5" fill="'+color+'" stroke="white" stroke-width="1.7"/>':'')+
      '</svg><figcaption>'+(p?'此刻首选 · '+(frames[i].hallRank===1?'在大厅评分区':'在评分区外'):'此刻没有位置输出')+'</figcaption></figure>';
  }
  function indoor(key) {
    const r=data.native[key],v=r.variants, q=r.geometry.dual, g=r.geometry.gatedDual, c=r.changes;
    const is75=key==='60/75';
    const variants=[['old-single','旧 · Zoe'],['new-single','新 · Zoe'],['old-dual','旧 · 双机'],['new-dual','新 · 双机']];
    const d0=v['old-dual'].summary,d1=v['new-dual'].summary, field=d1.field;
    const inspectPrevious=new URLSearchParams(location.search).get('panel')==='relations';
    content.innerHTML='<div class="facade-study"></div><details class="rel-history" '+(inspectPrevious?'open':'')+'><summary>1.11 回放 · 门组、隔断、开口与转角</summary><div class="rel-study"></div></details><details><summary>上次实验 · 分高度射线与双机重访</summary><h3>双机能提前辨认出大厅吗？</h3>'+
      '<p class="ar-key">现场版大厅首选 '+field.tentativeTop1+'/'+d1.emitted+'，旧版 '+d0.top1+'/'+d0.emitted+'。两版均未持续选中大厅直到结束。</p>'+
      '<p>两版使用相同输入。新版按行走状态、设备和射线高度评估墙面与开口。现场版并行保留两种判断，意见明显不同时暂缓给方向。</p>'+
      '<label>右图 <select id="ar-variant"><option value="field">现场版 · 保留分歧</option><option value="new">实验分支 · 射线与运动</option></select></label><label>回放 <input id="ar-time" type="range" min="0" max="'+(v['new-dual'].frames.length-1)+'" value="'+(v['new-dual'].frames.length-1)+'"> <output id="ar-clock"></output></label><div class="ar-row" id="ar-maps"></div>'+
      '<p class="ar-note">深色大点是当时首选，淡点是此前各次首选；位置可以跳变。绿色框只用于评分。'+(is75?'蓝线是事后手绘路线，没有逐秒真值。':'本场只有整段离线估计作距离参照。')+'</p>'+
      '<details><summary>单机与双机 · 首选、前三名及距离</summary>'+
      table(['输入','大厅首选','大厅在前三名','平均距离¹'],variants.map(([k,n])=>{const s=v[k].summary;return [n,s.top1+'/'+s.emitted,s.top3+'/'+s.emitted,(is75?s.meanDistanceToSketchM:s.meanDistanceToOfflineReferenceM).toFixed(2)+' m'];}))+
      '<p>实验分支单独评分为 '+d1.top1+'/'+d1.emitted+'。现场策略有 '+field.disagreementFrames+' 次同时保留两种解释，第一候选的平均距离为 '+(is75?field.meanDistanceToSketchM:field.meanDistanceToOfflineReferenceM).toFixed(2)+' m。</p><p class="ar-note">¹ '+(is75?'至手绘路线最近处。':'至离线参考估计。')+' 这两场是自由绕行，均未发出岔口指令，没有可计算的指路提前量或错误率。</p></details>'+
      '<details><summary>哪些墙让候选改对，哪些让它改错？</summary><p>独立测试了两种地图匹配方式。在整张图从零搜索时，双机射线在 '+q.outputs+' 次有输出的时刻中命中 '+q.hallTop1+' 次。限定为只重排原本接近的候选时，换了 '+c.changes+' 次首选，改对 '+c.gained+' 次，改错 '+c.lost+' 次；总计 '+g.hallTop1+'/'+g.outputs+'。</p>'+
      (is75?pic('evidence-60-75-both-outside.jpg','25.92 秒。两处候选都在大厅外，重新比较墙距仍无法把正确大厅找回来。'):
      pic('evidence-30-130-lost.jpg','4.04 秒。新排序把正确大厅改错。此时只有 Zoe 的观测能参与配准。')+
      pic('evidence-30-130-gained.jpg','24.37 秒。比较预测墙边与实际测距后，新排序将首选改回大厅。'))+'</details>'+repeat()+'</details>';
    const relPanel=content.querySelector('.rel-study');
    import('./relations/view.js').then(m=>m.mountRelations(relPanel,key)).catch(()=>{relPanel.textContent='空间关系对照暂时无法读取，请刷新重试。';});
    const slider=content.querySelector('#ar-time');
    const mode=content.querySelector('#ar-variant');
    const fieldFrames=v['new-dual'].frames.map(f=>({...f,xy:f.publishedXY,hallRank:f.publishedHall?1:null}));
    function draw(){const i=Number(slider.value);content.querySelector('#ar-clock').textContent=v['new-dual'].frames[i].t.toFixed(1)+' s';
      content.querySelector('#ar-maps').innerHTML=floor(v['old-dual'].frames,i,'旧版 · 双机','#9a592e',r.blue)+floor(mode.value==='field'?fieldFrames:v['new-dual'].frames,i,mode.value==='field'?'现场版 · 双机':'实验分支 · 双机','#096b57',r.blue);}
    slider.addEventListener('input',draw);mode.addEventListener('change',draw);draw();
  }
  function outdoor() {
    const o=data.outdoor, labels={ramp:'入口坡道','yellow-wall':'黄墙岔口',end:'终点'};
    content.innerHTML='<h2>进门后，GPS 应该继续校准吗？</h2>'+
      '<p class="ar-key">102.5 秒的岔口，GPS 与轨迹直接加权后偏离核对区 6.94 m。沿用室内几何跟踪为 2.39 m。</p>'+
      '<p>三组融合从同一个 NE 门确认时刻（43 秒）出发。现场版原本就会锁住入口。新修复逐帧检查追踪中断，暂停沿旧坐标继续画点。</p>'+
      table(['视频核对区域','时刻','仅看 GPS','按精度融合 GPS','仅室内几何','筛选后融合 GPS'],o.checks.map(c=>[labels[c.target],c.t.toFixed(1)+' s',...['rawGPS','weightedGPS','geometry','guardedGPS'].map(k=>c.distanceToRegionM[k].toFixed(2)+' m')]))+
      '<p class="ar-note">距离量至视频核对区域边界；0 表示落在区域内。人工区域约有 5 m 不确定性。门后 20 个 GPS 读数均未满足校验条件，因此最后两列一致。</p>'+
      '<details><summary>40.6 米的跳变发生在哪里？</summary><p>在录像开始后 0.135 秒，相邻相机帧相隔 0.01667 秒，追踪从稳定转为不可用，坐标跳了 40.617 米。累加整段位移会得到 131.58 m；跳过无效区间后为 90.60 m。没有实测路线长度。这次跳变在入门前，两种处理得到的门后相对距离相同。</p></details>';
  }
  function draw(){
    const k=control.value;
    if(!picker){
      document.body.dataset.ll2Run=k;
      if(k==='outdoor-20261129'){
        root.hidden=false;
        let section=content.querySelector('.od29');
        if(!section){section=document.createElement('article');section.className='od29';content.replaceChildren(section);}
        import('../outdoor-20261129/view.js?v=20261204-compare').then(m=>m.mountReplay(section)).catch(()=>{section.textContent='无法读取本场回放。'});
        return;
      }
    }
    if(!data)return;
    root.hidden=!(k==='outdoor'||k==='30/170'||data.native[k]);
    if(root.hidden)return;
    if(k==='outdoor'){outdoor();return;}
    if(k==='30/170')content.innerHTML='<div class="facade-study"></div>';
    else indoor(k);
    const section=content.querySelector('.facade-study');
    import('./facades/view.js').then(m=>m.mountFacades(section,k)).catch(()=>{section.textContent='门组回放暂时无法读取，请刷新重试。';});
  }
  control.addEventListener('change',draw);if(!picker)draw();
  window.addEventListener('hashchange',draw);
  fetch(dir+'algorithm-results.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(d=>{data=d;draw()}).catch(()=>{content.textContent='定位对照数据未能加载，请刷新重试。'});
})();
