(async () => {
  const dir='ll2-assets/studies/', root=document.querySelector('#study-diagnostic-body'), select=document.querySelector('#run');
  if(!root)return;
  const review=document.querySelector('#study-revisit');
  const url=new URL(location.href);
  if(url.searchParams.get('check')==='revisit'){
    review.open=true;
    if(!url.hash||url.hash==='#results')requestAnimationFrame(()=>review.scrollIntoView({block:'start'}));
  }
  let all,costs,stages;
  try{
    [all,costs,stages]=await Promise.all(['hall-candidates','hall-costs','hall-stages'].map(k=>fetch(dir+k+'.json').then(r=>{if(!r.ok)throw Error();return r.json()})));
  }catch{root.textContent='候选诊断数据暂未加载。';return}
  function render(){
    const k=select.value, data=all[k];if(!data)return;
    const is60=k==='60/75',valid=data.frames.filter(f=>f.old!=null&&f.old.topXY),summary=data.summary, comparison=stages[k].filter(s=>s.stages?.refined);
    const previous=comparison.filter(s=>s.stages.refined?.rank!=null).length;
    const newRetained=costs[k].filter(s=>s.bestInHall).length;
    const results=method=>summary[method].top1+' / '+summary[method].n;
    root.innerHTML='<p>首次到访时，分区保留候选让正确大厅在本场每次有输出时都进入了精查。首选仍有误判。重访时，一次参考扫描提供了新的图像与深度依据。</p>'+
      '<div class="study-summary"><div><strong>'+previous+' → '+newRetained+' / '+valid.length+'</strong><span>正确大厅进入精查的次数 · 旧 → 新</span></div><div><strong>'+results('spatial')+'</strong><span>分区后首选大厅命中 / 有输出</span></div><div><strong>'+results('temporal')+'</strong><span>再加 8 秒运动投票后首选命中</span></div></div>'+
      '<label for="study-rank-time">逐帧检查候选排名</label> <output id="study-rank-clock"></output><input style="width:100%;accent-color:#17695e" type="range" id="study-rank-time" min="0" step="1" max="'+(valid.length-1)+'" value="'+(valid.length-1)+'">'+
      '<div class="study-service" id="study-rank-now"></div><figure class="study-mapdiag"><svg viewBox="200 20 910 740" role="img" aria-label="首选位置和正确厅内得分最高的位置"><image href="ll2-assets/window-plan.jpg" width="1700" height="1177"/><rect x="660" y="219" width="173" height="82" fill="#638656" fill-opacity=".17" stroke="#789768" stroke-width="2.5"/><g id="study-points"></g></svg><figcaption>实心圆是全图首选，空心菱形是事后在评分区域内找到的最佳候选。</figcaption></figure><small>大厅按固定图上范围评分。分数越低越好；排名相同按并列计算。手绘蓝线仅供事后评分。</small>'+
      '<details><summary>侧面相机的旧观测还能用吗？</summary><p>'+(is60?'60° / 75 mm 在 21.92 秒首次建立可用的双机朝向关系。此时用两台已经走过的位移，把 Lisa 此前的 7 条带深度观测放回同一坐标系，可用时间比直接丢弃旧观测提前约 30 秒。仅用有深度的设施识别时，正确大厅进前三由 1/29 增至 4/29，仍未持续选对。':'30° / 130 mm 在 6.08 秒建立可用的双机朝向关系。这次缓存未追回新的合格设施观测，换用缓存规则也没有提高命中。')+'</p></details>'+
      '<details><summary>为什么贴住了墙也可能选错？</summary><p>'+ (is60?'在离线参考对齐下，2,222 条 Lisa 射线中，71.4% 的端点在印刷线 30 cm 内，23.6% 在现有八条结构墙折线 30 cm 内。':'在离线参考对齐下，696 条 Lisa 射线中，70.3% 的端点在印刷线 30 cm 内，29.7% 在现有八条结构墙折线 30 cm 内。')+'图纸上还有家具和符号；一些印刷边界又没录入结构墙。图中红点表示射线的可见空间碰到了模型里的墙。这里采用已知离线对齐来检查地图误差。</p><figure><img loading="lazy" src="'+dir+'map-rays-'+(is60?'60':'30')+'.png" alt="叠加实际射线和地图墙折线"></figure></details>';
    const slider=root.querySelector('input'),clock=root.querySelector('output'),readout=root.querySelector('#study-rank-now');
    function update(){
      const item=valid[Number(slider.value)],time=item.t,closest=list=>list.reduce((a,b)=>Math.abs(a.t-time)<=Math.abs(b.t-time)?a:b);
      const state=closest(comparison).stages,c=closest(costs[k]),s=state.perAngleSix,got=state.refined?.rank!=null;
      clock.textContent=' · '+time.toFixed(2)+' s';
      const diff=(c.bestInHall?.total??0)-c.winner.total,sem=(c.bestInHall?.semantic??0)-c.winner.semantic;
      const w=c.winner.xy,h=c.bestInHall?.xy;
      root.querySelector('#study-points').innerHTML='<circle cx="'+w[0]+'" cy="'+w[1]+'" r="9" fill="#9d4823" stroke="#fff" stroke-width="3"/>'+(h?'<path d="M '+h[0]+' '+(h[1]-13)+' l 13 13 -13 13 -13 -13 z" fill="none" stroke="#086b5a" stroke-width="4"/>':'');
      const breakdown=c.bestInHall&&diff>.05?'正确厅内最好候选比首选多 '+diff.toFixed(2)+' 分代价，其中粗语义方位带来 '+sem.toFixed(2)+' 分差。':'正确厅内候选与首选得分相同或很接近。';
      readout.textContent='旧搜索按位置和朝向排序，正确厅的最佳候选'+(s?.rank?'排第 '+s.rank+' 名':'未进入该层')+'，'+(got?'进入了前 30 个精查候选。':'在前 30 个精查名额之外。')+'分区版实际精查 '+c.refinedPool+' 个，正确厅的最佳候选排第 '+c.firstAboveRank+'。'+breakdown;
    }
    slider.addEventListener('input',update);update();
  }
  select.addEventListener('change',render);render();
})();
