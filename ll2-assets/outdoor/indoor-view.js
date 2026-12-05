(() => {
  const tag = (type, value, cls) => {
    const element = document.createElement(type);
    if (value != null) element.textContent = value;
    if (cls) element.className = cls;
    return element;
  };
  const dirs = {left:'左',right:'右',straight:'直行',back:'回头',uturn:'回头'};
  const translate = value => dirs[value] || value;
  const reasons={'mapped-approach':'走向与图上通道相符','no-forward-map-spine':'前方未匹配到可走通道','ambiguous-approach':'有多种可能的来路','insufficient-motion':'累计移动距离不足','no-junction-in-range':'前方 12 米内未匹配到路口'};
  const timeLabel = t => Number(t).toFixed(1) + ' s';
  const px = point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite);
  const line = (pts,color,more='') => pts.length > 1 ?
    '<polyline fill="none" stroke="'+color+'" stroke-width="2.5" points="'+pts.map(p=>p.join(',')).join(' ')+'" '+more+'/>' : '';
  const dot = (p,r,fill,border,more='') => px(p) ?
    '<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+r+'" fill="'+fill+'" stroke="'+border+'" stroke-width="1.8" '+more+'/>' : '';
  const button = (label,fn) => {
    const b=tag('button',label);b.type='button';b.addEventListener('click',fn);return b;
  };
  window.createIndoorComparison = function(pane, dir, entrance, replay, grade, seek) {
    pane.innerHTML = `
      <p class="ic-result"></p>
      <div class="ic-jumps" aria-label="跳到录像时刻"></div>
      <div class="ic-maps">
        <figure><h3>旧版 · 显示位置点</h3><svg class="ic-before" role="img" aria-label="旧版位置和轨迹"></svg><figcaption>橙线是旧版实际会显示的轨迹。</figcaption></figure>
        <figure><h3>新版 · 两个候选与路口范围</h3><svg class="ic-after" role="img" aria-label="两个候选、路口范围与现场评分区"></svg><figcaption>深绿与空心圆是当前两个估计位置。带边框的绿色范围表示双方认同的前方路口。</figcaption></figure>
      </div>
      <label class="ic-reference"><input type="checkbox"> 叠加独立核对的终点范围</label>
      <div class="ic-evidence">
        <figure><img class="ic-frame" alt="当前位置判断时已经拍到的最近录像关键帧"><figcaption class="ic-frame-time"></figcaption></figure>
        <div><h3>这一刻能告诉行人什么？</h3><p class="ic-decision"></p><div class="ic-votes"></div><p class="ic-outcome"></p></div>
      </div>
      <details class="ic-method" id="ic-facility"><summary>第一处分路 · 系统看见了哪一组台阶？</summary></details>
      <h3 class="ic-review-title">经过前，哪次提示有用？</h3>
      <div class="ic-grades"></div>
      <details class="ic-method ic-unverified"><summary>另外两次预告能核实吗？</summary><div class="ic-context"></div></details>
      <details class="ic-method"><summary>这些时间和提示怎么算？</summary><p class="ic-rules"></p><p class="ic-method-note"></p></details>
      <details class="ic-method"><summary>Claude 单段实验给了我们什么线索？</summary><p>Lisa 在 LL2 的 15:31 扫描里，只凭墙形搜索整层图，第一名离八段融合参考中心 33.8 米。按原报告，Claude 看照片认出三扇并排的电梯门并选取各门的位置，也从整层图上认出唯一一组三联电梯井。两步均由 AI 读图完成；报告尚未提供能在新录像上重复运行这两步的检测程序。同步深度给出的相邻门间距为 3.0 米和 2.8 米。把每扇门限制在对应井中心的 3 米内，再用墙面细调，单段与八段融合参考相差 4 厘米、0.8°。图纸上的电梯位置本身仍与扫描相差约 2 米。</p><p>这给 FL1 提供了一个检验方向：例如识别「台阶旁有平行坡道」并核对左右关系。当前机器可读图层记录了走廊和墙线，缺少这组设施的配对标注。本轮只用路网检验候选一致性，录像里的设施只用于评分。Claude 的整段结果没有给出经过路口前的提示时间。</p><p><a href="https://claude.ai/artifact/PBVU7vF6FMwsGsZEP81dfn#single" target="_blank" rel="noopener">查看 Claude 单段加测和原图</a></p></details>`;
    const get=s=>pane.querySelector(s);
    window.setupFacilityEvidence(get('#ic-facility'),dir+'facilities/',seek);
    get('.ic-result').textContent=grade.summary;
    get('.ic-rules').textContent=grade.rules;
    get('.ic-method-note').textContent=grade.methodNote;
    const jumps=get('.ic-jumps');
    const addJump=(t,label)=>jumps.append(button(label+' · '+timeLabel(t),()=>seek(t)));
    addJump(replay.startT,'进门');
    for (const item of replay.events.filter(e=>e.type==='region' || e.type==='turn')){
      addJump(item.t,item.type==='turn'?'转向提示':'路口预告');
    }
    addJump(replay.endT,'终点');
    for (const item of grade.contexts || []) {
      const row=tag('article',null,'ic-grade');row.append(tag('h4',item.title),tag('p',item.detail),button('看预告 · '+timeLabel(item.t),()=>seek(item.t)));
      const thumb=tag('img');thumb.src=dir+item.image;thumb.alt=item.alt;thumb.loading='lazy';row.append(thumb);get('.ic-context').append(row);
    }
    const routeChecks=get('.ic-grades');
    for (const check of grade.checks) {
      const row=tag('article',null,'ic-grade');
      const h=tag('h4',check.name); const p=tag('p',check.observed);
      const score=tag('strong',check.verdict);
      const timestamps=check.interval.map(i=>i.toFixed(1)).join('–')+' s';
      const seekButton=button('看现场 · '+timestamps,()=>seek(check.jumpT));
      row.append(h,score,p,seekButton,tag('p',check.detail,'ic-small'));
      if(check.image){const im=tag('img');im.loading='lazy';im.alt=check.alt||check.name;im.src=dir+check.image;const full=tag('a');full.href=im.src;full.target='_blank';full.rel='noopener';full.append(im);row.append(full)}
      routeChecks.append(row);
    }
    const maps=[get('.ic-before'),get('.ic-after')];
    for(const m of maps) m.setAttribute('viewBox','635 145 490 290');
    const backdrop='<image href="'+dir+'fl1.jpg" width="1700" height="1253"/>';
    const reference=get('.ic-reference input');
    let now=replay.startT;
    reference.addEventListener('change',()=>render(now));
    function render(t) {
      now=t;
      const states=replay.states.filter(s=>s.t<=t+0.00002);
      const state=states.at(-1);
      if(!state) return;
      const frame=entrance.frames.findLast(f=>f.t<=t+0.00001);
      const img=get('.ic-frame');
      if(frame){if(img.getAttribute('src')!==dir+frame.file)img.src=dir+frame.file;get('.ic-frame-time').textContent='Zoe · '+timeLabel(frame.t)+' · 最近的已采集画面'}
      let base=backdrop;
      if(reference.checked)base+='<polygon points="'+entrance.endpoint.polygon.map(p=>p.join(',')).join(' ')+'" stroke="#815b97" fill="#8e68b72d" stroke-width="1.8" stroke-dasharray="4 3"/>';
      maps[0].innerHTML=base+line(states.map(s=>s.oldPx).filter(px),'#a15828')+dot(state.oldPx,4,'#a15828','white');
      let overlay=base;
      if(px(state.centerPx)&&state.radiusM>0){
        overlay+=dot(state.centerPx,state.radiusM/replay.unitsMPerPx,'#00846538','#08664e','stroke-dasharray="5 2"');
      }
      const approaches=state.approaches || [];
      for(const [i,a] of approaches.entries()){
        const p=i===0?state.bestPx:state.alternativePx;
        if(px(p)&&px(a.centerPx))overlay+=line([p,a.centerPx],i===0?'#13785d':'#607c70','stroke-dasharray="2 3"');
      }
      overlay+=dot(state.bestPx,4.3,'#08664e','white')+dot(state.alternativePx,4.3,'white','#08664e');
      maps[1].innerHTML=overlay;
      const agreed=px(state.centerPx);
      get('.ic-decision').textContent=state.message || (agreed?'两个位置指向同一路口。':'两个候选尚未形成路口共识。');
      const votes=get('.ic-votes');votes.replaceChildren();
      for(const [i,a] of approaches.entries()){
        const compact=tag('p');
        const name=a.junctionID||'尚无可用路口';
        const distance=Number.isFinite(a.distanceM)?' · 沿走廊 '+a.distanceM.toFixed(1)+' m':'';
        compact.append(tag('strong',(i===0?'A':'B')+'　'),document.createTextNode(name+distance));
        if(a.reason)compact.append(tag('small',reasons[a.reason]||a.reason));
        if(a.branches?.length)compact.append(tag('small','图上出口 · '+a.branches.map(translate).join(' / ')));
        votes.append(compact);
      }
      const stamp=state.t<replay.endT && t-state.t>.51?' · 最近更新 '+timeLabel(state.t):'';
      get('.ic-outcome').textContent=(state.turn?'转向提示 · '+translate(state.turn):'未发转向指令')+stamp;
    }
    return render;
  };
})();
