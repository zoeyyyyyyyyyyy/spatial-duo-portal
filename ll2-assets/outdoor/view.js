(() => {
  const picker=document.getElementById('experiment-picker');
  const indoor=document.getElementById('run');
  const panel=document.getElementById('outdoor-run-panel');
  const root=document.getElementById('results');
  const dir='ll2-assets/outdoor/';
  let ready;
  const last=(rows,t)=>rows.findLast(row=>row.t<=t);
  function setup(data,track,replay,grade,versions,createReplayOverlay){
    panel.innerHTML=`
      <h2>11/27 · 从室外走进大厅</h2>
      <p>沿 Zoe 的录像时间，对比两版算法各自在何时确认入口、如何估计位置，以及何时给出或撤回路口提示。</p>
      <div class="hall-scrub" data-replay-timeline><label for="od-time">录像时间</label><input id="od-time" type="range" min="0" step=".01"><output id="od-clock" for="od-time"></output></div>
      <div class="od-transport"><button type="button" data-play aria-pressed="false">播放</button><label>速度 <select data-rate><option value="1">1×</option><option value="4" selected>4×</option><option value="10">10×</option></select></label></div>
      <div data-version-comparison></div>
      <div id="od-scenes">
        <figure><svg id="od-map" role="img" aria-label="FL1 同一张图上的新旧位置估计与路口范围"></svg>
          <div class="od-layers"><label><input id="od-gps" type="checkbox" checked> GPS 观测与精度圈</label><label><input id="od-source" type="checkbox"> 旧版相对运动与备用位置</label></div>
          <figcaption id="od-location"></figcaption></figure>
        <figure><img id="od-still" alt="Zoe 在当前时间或之前采集的最近一张关键帧"><figcaption id="od-camera"></figcaption></figure>
      </div>
      <details class="od-archive"><summary>现场手机、门槛录像与独立评分</summary>
        <p id="od-phone"></p><div class="od-events"></div>
        <p>独立录像把外门跨越限定在 34–37 秒、内门跨越限定在 39–41 秒。末帧可用独立核对的 FL1 岔口范围评分，边界约有 5 米不确定性。</p>
        <div id="od-compare"></div>
      </details>`;
    const get=id=>panel.querySelector('#'+id);
    const slider=get('od-time'),map=get('od-map'),archive=panel.querySelector('.od-archive');
    const query=new URLSearchParams(location.search),requested=query.get('at');
    slider.max=Math.ceil(versions.duration*100)/100;
    const frames=data.frames.map((row,i)=>({...row,t:versions.frameTimes[i]}));
    const gps=data.gps.map((row,i)=>({...row,t:versions.gpsTimes[i]}));
    const videoToSession=t=>versions.clockPairs.findLast(p=>p[0]<=t)?.[1]??0;
    const sessionToVideo=t=>versions.clockPairs.find(p=>p[1]>=t-1e-6)?.[0]??versions.duration;
    let timer=0;
    const play=panel.querySelector('[data-play]'),rate=panel.querySelector('[data-rate]');
    function stop(){
      clearInterval(timer);timer=0;play.textContent='播放';play.setAttribute('aria-pressed','false');
    }
    function setTime(t){
      stop();
      slider.value=Math.min(+slider.max,Math.ceil(t*100-1e-8)/100);
      draw();
    }
    const overlay=createReplayOverlay(panel.querySelector('[data-version-comparison]'),versions,{map,onSeek:setTime});
    const archivePane=get('od-compare');
    const renderArchive=window.createIndoorComparison(archivePane,dir,data,replay,grade,sessionTime=>setTime(sessionToVideo(sessionTime)));
    // The primary map already displays both versions. Retain the historical
    // evidence and grading without presenting a second pair of replay maps.
    ['.ic-maps','.ic-reference'].forEach(selector=>archivePane.querySelector(selector)?.remove());
    const archiveIntro=document.createElement('p');
    archiveIntro.textContent='这组历史核对把进门固定在 43 秒，比较单点显示和双候选路口提示两种方式。';
    archivePane.prepend(archiveIntro);
    archivePane.querySelector('.ic-result').textContent=grade.summary.replace('旧版只显示位置点；新版发出','单点方式只显示位置。双候选方式发出');
    const keyTimes=[[9.39,'手机出现 NE 候选'],[28.19,'仅 GPS 判门'],[36,'外门录像'],[40.12,'内门录像'],[44.01,'连续室内画面'],[108.02,'末帧核对']];
    for(const [t,label] of keyTimes){
      const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>setTime(t);
      panel.querySelector('.od-events').append(b);
    }
    const dot=(xy,r,fill,stroke)=>`<circle cx="${xy[0]}" cy="${xy[1]}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
    const path=(pts,color,dash)=>pts.length>1?`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="${dash}"/>`:'';
    function draw(){
      const t=Number(slider.value);
      const sessionTime=videoToSession(t);
      const frame=last(frames,t),fix=last(gps,t),live=last(data.original,sessionTime);
      get('od-clock').textContent=t.toFixed(2)+' s';
      const still=get('od-still');
      if(frame){if(still.getAttribute('src')!==dir+frame.file)still.src=dir+frame.file;still.hidden=false;}
      else{still.removeAttribute('src');still.hidden=true;}
      get('od-camera').textContent=frame?'Zoe · '+frame.t.toFixed(2)+' s · '+({OUTDOORS:'室外',THRESHOLD:'门口过渡',INDOORS:'室内',UNKNOWN:'视野不明确'}[frame.scene]):'尚未采到第一张关键帧。';
      map.setAttribute('viewBox','610 40 620 470');
      let g='<image href="'+dir+'fl1.jpg" width="1700" height="1253"/>';
      if(sessionTime>=data.endpoint.t)g+='<polygon points="'+data.endpoint.polygon.map(p=>p.join(',')).join(' ')+'" fill="#a683c630" stroke="#815b97" stroke-width="2" stroke-dasharray="5 3"/>';
      if(fix&&get('od-gps').checked){
        g+=path(gps.filter(d=>d.t<=t).map(d=>d.xy),'#497693','3 5')+dot(fix.xy,fix.accuracy/data.scale,'#2876b518','#2970a250')+dot(fix.xy,4,'#497693','white');
      }
      for(const [name,x,y] of data.doors){
        if(!['NE','N'].includes(name))continue;
        g+=dot([x,y],4,'white','#605d59')+`<text x="${x+10}" y="${y-8}" font-size="15" fill="#45433e" paint-order="stroke" stroke="white" stroke-width="3">${name}</text>`;
      }
      if(get('od-source').checked){
        const states=track.states.filter(s=>s.t<=sessionTime),current=states.at(-1);
        g+=path(states.map(s=>s.rawPx),'#706d75','2 3');
        if(current){g+=dot(current.rawPx,4,'#706d75','white');if(current.alternativePx.length===2)g+=dot(current.alternativePx,4,'white','#706d75');}
      }
      map.innerHTML=g;
      overlay.render(t);
      get('od-location').textContent=(get('od-gps').checked&&fix?'最近 GPS 观测 '+fix.t.toFixed(1)+' s，报告精度 ±'+fix.accuracy+' m。':'')+(sessionTime>=data.endpoint.t?' 紫色虚线为末帧独立核对范围。':'');
      get('od-phone').textContent='现场手机 · '+(sessionTime>data.endOfRecordedCandidateTelemetry?'候选遥测已结束，全场未记录跨门确认。':(live?.v[1]??'尚无入口候选。'));
      archivePane.hidden=sessionTime<replay.startT;
      if(archive.open&&!archivePane.hidden)renderArchive(sessionTime);
    }
    play.addEventListener('click',()=>{
      if(timer){stop();return;}
      if(+slider.value>=+slider.max)slider.value=0;
      play.textContent='暂停';play.setAttribute('aria-pressed','true');
      let previous=performance.now();
      timer=setInterval(()=>{
        if(!panel.isConnected||!panel.getClientRects().length||document.hidden){stop();return;}
        const now=performance.now();
        slider.value=Math.min(+slider.max,+slider.value+(now-previous)/1000*Number(rate.value));
        previous=now;draw();
        if(+slider.value>=+slider.max)stop();
      },130);
    });
    slider.addEventListener('input',()=>{stop();draw();});
    slider.addEventListener('pointerdown',stop);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
    [get('od-gps'),get('od-source')].forEach(input=>input.addEventListener('change',draw));
    archive.addEventListener('toggle',draw);
    if(query.get('phase')==='indoor'&&!query.has('compare'))archive.open=true;
    setTime(requested!==null&&Number.isFinite(+requested)?+requested:archive.open?sessionToVideo(replay.startT):10);
    if(query.get('compare')==='1'&&query.get('run')==='outdoor')requestAnimationFrame(()=>{if(!panel.hidden)panel.querySelector('[data-replay-timeline]').scrollIntoView({block:'start'});});
  }
  function choose(updateUrl) {
    const value=picker.value;
    if(updateUrl){const url=new URL(location.href); url.searchParams.set('run',value); history.replaceState(null,'',url);}
    root.dataset.run=value; panel.hidden=value!=='outdoor';
    if(value!=='outdoor'){if(indoor.value!==value && [...indoor.options].some(o=>o.value===value)){indoor.value=value; indoor.dispatchEvent(new Event('change'));}return}
    if(!ready)ready=Promise.all([
      ...['replay','track','indoor-replay','indoor-grade','version-comparison'].map(name =>
        fetch(dir+name+'.json').then(response=>{if(!response.ok)throw Error(name);return response.json();})),
      import('../replay-compare/view.js?v=1')
    ]).then(([data,track,replay,grade,versions,{createReplayOverlay}]) => setup(data,track,replay,grade,versions,createReplayOverlay)).catch(()=>{panel.textContent='本场数据未能加载，请刷新重试。';ready=null});
  }
  const requested=new URLSearchParams(location.search).get('run');if([...picker.options].some(o=>o.value===requested))picker.value=requested;
  picker.addEventListener('change',()=>choose(true));choose(false);
})();
