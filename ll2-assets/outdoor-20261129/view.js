import {createReplayOverlay} from '../replay-compare/view.js?v=1';
const key = 'outdoor-20261129';
const asset = name => new URL(name,import.meta.url).href;
const files = new Map();
function read(name){
  if(!files.has(name)){
    files.set(name,fetch(asset(name)).then(r=>{
      if(!r.ok)throw Error(name+' '+r.status);
      return r.json();
    }).catch(e=>{files.delete(name);throw e}));
  }
  return files.get(name);
}
const n=(v,places=1)=>Number.isFinite(v)?v.toFixed(places):'—';
const text = value => String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const safePhoto = file => /^[a-z0-9_-]+\.jpg$/i.test(file)?asset('evidence/'+file):null;
const names = {'old-nw':'旧版距离基线误报','outside-pass':'经过楼边','exterior-approach':'朝玻璃门靠近','outer-door':'第一道玻璃门','inner-door':'第二道玻璃门','yellow-stair':'黄墙楼梯','planter':'木边花坛','side-corridor':'转入侧廊','end':'录像终点'};
const observations = {'old-nw':'上一次的距离规则在此判为 NW。此刻画面仍有停放的汽车和室外人行道。','outside-pass':'沿楼外立面经过。此后仍可见街树和停放车辆。','exterior-approach':'室外铺地延伸到玻璃立面，前方出现凹入的门区。','outer-door':'外侧玻璃门打开，门把横杆越过镜头。前方仍有一道玻璃门。','inner-door':'越过第二道玻璃门与黑色地垫，画面展开到有桌椅和圆柱的大厅。','yellow-stair':'画面左侧出现黄墙楼梯，行人留在本层，沿长墙继续。','planter':'白墙到头，木边花坛出现，随后是开敞座位区。','side-corridor':'经过圆柱与白色隔墙，转入两旁有门的窄走廊。','end':'经过白墙尽头、格栅及圆柱，前方是较亮的公共空间。'};
const photos = events=>events.map(e=>{const src=safePhoto(e.photo);return src?'<figure><a href="'+src+'" target="_blank" rel="noopener"><img loading="lazy" src="'+src+'" alt="'+text(names[e.id]||e.type)+'"></a><figcaption>'+text(names[e.id]||e.type)+' · '+e.rangeS.map(t=>n(t,1)).join('–')+' s</figcaption></figure>':''}).join('');
const table = (headers,rows)=>'<div class="od29-table"><table><thead><tr>'+headers.map(h=>'<th>'+text(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(c=>'<td>'+text(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';

export async function showModelStudy({active,byId,orientation,chart,block}){
  const [s,ground,cloud]=await Promise.all([read('sensors.json'),read('evidence.json'),read('cloud.json').catch(()=>null)]);
  if(!active())return;
  const dev=['Zoe','Lisa'].map(name=>s.devices[name]);
  const frameCount=name=>{
    const measured=cloud?.devices?.find(d=>d.name===name)?.metrics;
    const indexed=measured?.indexedKeyframes??s.devices[name]?.frames;
    return measured?.recoveredKeyframes>0?indexed+' + '+measured.recoveredKeyframes:n(indexed,0);
  };
  const paired=(field,digits=1)=>dev.map(d=>n(d?.[field],digits)).join(' / ');
  byId('study-description').textContent='11 月 29 日的室外长步行，从街道经过两道玻璃门进入大厅。步速按该手机有效行走距离与有效时间计算。';
  if(cloud?.devices?.length){
    const counts=cloud.devices.map(d=>d.name+' '+(d.metrics.rawValidDepthSamples||0).toLocaleString('en-US')).join('、');
    byId('study-description').textContent+=' 两台累计有效深度采样为 '+counts+'。同一处表面可在多帧中重复出现。';
  }
  byId('study-meta').innerHTML=[block(n(s.relativeYawGapDeg)+'°','两机实测水平夹角'),block(paired('speed',2)+' m/s','平均步速 · Zoe / Lisa'),block(['Zoe','Lisa'].map(frameCount).join(' / '),'RGB-D 原始索引 + 恢复 · Zoe / Lisa'),block(paired('distance')+' m','有效步行距离 · Zoe / Lisa')].join('');
  byId('study-angles').innerHTML=orientation('yaw',dev.map(d=>d?.yaw))+orientation('pitch',dev.map(d=>d?.pitch));
  const poses=dev.map(d=>d?.pose||[]);
  byId('study-charts').innerHTML=[['步速 · m/s',4],['俯仰 · °',1],['横滚 · °',2],['局部坐标系航向 · °',3]].map(([title,i])=>chart(title,i,poses)).join('');
  const validPress=dev.filter(d=>d?.pressure?.length);
  const measuredSteps=dev.filter(d=>Number.isFinite(d?.steps));
  byId('study-sensor-note').textContent='实际录像末帧为 '+paired('duration',2)+' s（Zoe / Lisa）。'+s.pairedStraight+' 对时间接近的稳定直行关键帧用于估计双机夹角。分别以每台录像的第一帧为零点。'+(measuredSteps.length?measuredSteps.map(d=>d.name+' '+d.steps+' 步').join('，')+'。':'本次导出没有可核对的系统步数。')+(validPress.length?'气压采样数 '+validPress.map(d=>d.name+' '+d.pressure.length).join('，')+'。':'本次导出没有气压样本。');
  if(validPress.length){
    byId('study-charts').insertAdjacentHTML('beforeend',pressureChart(dev));
  }
  const stats=cloud?.devices?.find(d=>d.name==='Lisa')?.metrics;
  const lisa=s.devices.Lisa;
  if(lisa){
    let note=' Lisa 导出清单最后的步速／深度索引在 '+n(lisa.lastIndexedPoseS)+' 秒。';
    if(lisa.extraVideoPoseFrames)note+='之后从实际编码视频中取 '+lisa.extraVideoPoseFrames+' 个带位姿的时刻延续角度曲线；该段没有同步的已记录步速。';
    if(stats?.recoveredKeyframes>0)note+='另有 '+stats.recoveredKeyframes+' 组清单外的原始深度已通过录像配回实测位姿，合计 '+stats.keyframes+' 组，延伸至 '+n(stats.lastKeyframeS,2)+' 秒。';
    else note+='另有 20 组原始彩色／深度文件未写入原清单。';
    if(s.lisaRecovery?.controls>0)note+=' 用带标签的索引帧作盲测，'+s.lisaRecovery.exact+' / '+s.lisaRecovery.controls+' 帧回到了原始视频时刻与朝向。';
    byId('study-sensor-note').textContent+=note;
  }
  const reg=cloud?.registration;
  byId('study-validation').textContent=(reg?.status==='verified'?'双机变换通过本场留出数据核对。':reg?.status==='candidate'?'本场有候选双机变换，可切换查看。独立坐标和实测颜色也可在点云中查看。':'两机点云保留各自坐标。当前没有通过核对的双机变换。')+registrationText(reg)+' 以下图像取自本次录像。';
  byId('study-gallery').innerHTML=photos(ground.events.filter(e=>['outside-pass','outer-door','side-corridor'].includes(e.id)));
}

const point=a=>Array.isArray(a)&&a.length>=2&&a.slice(0,2).every(Number.isFinite);
const dot=(p,color,r=5)=>point(p)?'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+r+'" fill="'+color+'" stroke="white" stroke-width="2"/>':'';
function line(rows,key,color){
  let d='',move=true;
  for(const row of rows){
    const p=row[key];
    if(!point(p)){move=true;continue}
    d+=(move?'M':'L')+p.slice(0,2).join(' ')+' ';move=false;
  }
  return '<path d="'+d+'" stroke="'+color+'" stroke-width="3" fill="none" vector-effect="non-scaling-stroke"/>';
}
function drawPlan(map,rows,tick,doors,{showSources,overlayPoints}){
  map.setAttribute('viewBox','0 0 1700 1253');
  let art='<image href="'+asset('../outdoor/fl1.jpg')+'" width="1700" height="1253"/>';
  const marks=Object.values(doors||{}).filter(d=>point(d.xy));
  const route=rows.filter(x=>point(x.rawXY)||point(x.correctedXY));
  const gpsRows=rows.map(x=>({...x,outGps:x.planFloor?null:x.gpsXY}));
  const anchorDoor=marks.find(d=>d.name===tick?.entryCandidates?.[0]?.id);
  const visible=tick?.planFloor&&anchorDoor?[anchorDoor.xy,...route.map(r=>r.correctedXY).filter(point),...overlayPoints,...(showSources?route.flatMap(r=>[r.rawXY,r.alternativeXY]).filter(point):[])]:[...marks.map(d=>d.xy),...gpsRows.map(x=>x.outGps).filter(point),...overlayPoints];
  if(visible.length){
    let x0=Math.min(...visible.map(p=>p[0])),x1=Math.max(...visible.map(p=>p[0]));
    let y0=Math.min(...visible.map(p=>p[1])),y1=Math.max(...visible.map(p=>p[1]));
    const pad=tick?.planFloor?55:65,w=Math.max(tick?.planFloor?330:480,x1-x0+2*pad),h=Math.max(tick?.planFloor?245:340,y1-y0+2*pad);
    map.setAttribute('viewBox',[(x0+x1-w)/2,(y0+y1-h)/2,w,h].join(' '));
  }
  for(const d of marks){
    const ink='#605b58';
    art+=dot(d.xy,ink,6)+'<text x="'+(d.xy[0]+10)+'" y="'+(d.xy[1]-7)+'" fill="'+ink+'" stroke="white" stroke-width="3" paint-order="stroke" font-size="16">'+text(d.name)+'</text>';
  }
  art+=line(gpsRows,'outGps','#3974a1')+dot(gpsRows.at(-1)?.outGps,'#3974a1',5);
  if(showSources){
    art+=line(rows,'rawXY','#757078')+dot(tick?.rawXY,'#757078',4);
    if(point(tick?.alternativeXY))art+=dot(tick.alternativeXY,'#89928b',4);
  }
  map.innerHTML=art;
}

function registrationText(reg){
  if(!reg)return '';
  const supported=Number.isFinite(reg.frameMedianM)?'留出检验的帧中位偏差 '+n(reg.frameMedianM*100)+' cm，90 分位 '+n(reg.frameP90M*100)+' cm。':'';
  const quality=reg.surfaceAudit;
  const overlap=quality?.ZoeToLisa&&quality?.LisaToZoe?' 用 '+n(quality.thresholdM,2)+' m 的距离和法向一致性核对留出帧中的非水平表面，Zoe → Lisa 重叠 '+n(100*quality.ZoeToLisa.overlapFraction,2)+'%，Lisa → Zoe 为 '+n(100*quality.LisaToZoe.overlapFraction,2)+'%。平行的墙也可能局部贴合。':'';
  return ' 比较 '+reg.pairsAttempted+' 对 RGB-D 画面，'+reg.uniqueMatchedFramePairs+' 对通过多点核对。单一变换下，手机中心相距的中位数为 '+n(reg.trajectoryMedianM,2)+' m。'+overlap+supported;
}

function pressureChart(devices){
  const colors=['#c45618','#ac276f'],all=devices.flatMap(d=>d?.pressure||[]);
  if(!all.length)return '';
  const vals=all.map(p=>p[1]),lo=Math.min(...vals),hi=Math.max(...vals),end=Math.max(...all.map(p=>p[0]));
  const path=(d)=>{let prev=-1;return (d?.pressure||[]).map(([t,p],i)=>{const cut=!i||t-prev>3;prev=t;return (cut?'M':'L')+n(50+319*t/end)+' '+n(95-70*(p-lo)/Math.max(.0001,hi-lo));}).join(' ')};
  return '<figure><figcaption>实测气压 · kPa</figcaption><svg viewBox="0 0 394 122" role="img" aria-label="手机实测气压曲线"><path d="M50 21V96H370" fill="none" stroke="#a2aea7"/><g font-size="12" fill="#4f605a"><text x="0" y="26">'+n(hi,3)+'</text><text x="0" y="97">'+n(lo,3)+'</text><text x="49" y="116">0 s</text><text x="332" y="116">'+n(end,0)+' s</text></g>'+devices.map((d,i)=>'<path d="'+path(d)+'" stroke="'+colors[i]+'" stroke-width="1.6" fill="none"/>').join('')+'</svg></figure>';
}

function frameHTML(event){
  if(!event)return '<p class="od29-empty">这一时刻之前还没有独立核对画面。</p>';
  const path=safePhoto(event.photo);
  return '<figure class="od29-frame"><a href="'+path+'" target="_blank" rel="noopener"><img src="'+path+'" alt="'+text(names[event.id]||'墙上地图')+'"></a><figcaption><b>'+text(names[event.id]||'墙上地图核对点')+'</b> · Zoe 录像 '+event.rangeS.map(t=>n(t,2)).join('–')+' s<br>'+text(observations[event.id]||'拍到墙上的当前位置标记，可对照讲堂和教学实验室之间的走廊。')+'</figcaption></figure>';
}

function appendReference(map,anchor){
  const polygon=document.createElementNS('http://www.w3.org/2000/svg','polygon');
  polygon.setAttribute('points',anchor.pixelPolygon.map(x=>x.join(',')).join(' '));
  polygon.setAttribute('fill','#714ca0');polygon.setAttribute('fill-opacity','.16');polygon.setAttribute('stroke','#715392');polygon.setAttribute('stroke-width',2);
  map.querySelector('image')?.after(polygon);
}
function scoreText(v){
  if(!Number.isFinite(v?.minimumDistanceToCorridorM))return '无位置输出';
  return v.inside?'位于核对区内':'距核对区至少 '+n(v.minimumDistanceToCorridorM,2)+' m';
}

export async function mountReplay(panel){
  if(panel.dataset.loading==='yes'||panel.dataset.ready==='yes')return;
  panel.classList.add('od29');panel.dataset.loading='yes';panel.textContent='正在载入 11 月 29 日的入口记录和录像核对…';
  try{
    const [r,ground,anchor,qa,grade,lisaAudit,scene,versions]=await Promise.all([read('replay.json'),read('evidence.json'),read('map-anchor.json'),read('sensor-audit.json'),read('scores.json'),read('lisa-corroboration.json'),read('scene-review.json').catch(()=>null),read('version-comparison.json')]);
    const {summary:s,entryEvents,trajectory,junctions}=r;
    const entry=entryEvents.find(x=>x.type==='entry-confirmed'),baseline=entryEvents.find(x=>x.type==='proximity-baseline');
    const events=[...ground.events,{id:'old-nw',rangeS:[baseline.videoT,baseline.videoT],photo:'old-nw-street.jpg'},{id:'directory-corridor',rangeS:anchor.rangeS,photo:anchor.photo}].sort((a,b)=>a.rangeS[0]-b.rangeS[0]);
    const doors=r.coordinateSystem.doors.map(d=>({name:d.id,xy:d.px}));
    const outer=events.find(e=>e.id==='outer-door'),inner=events.find(e=>e.id==='inner-door');
    const step=entry?.t;
    const eSeconds=arr=>arr.map(v=>n(v,2)).join('–')+' s';
    panel.innerHTML='<h2>11/29 · 从楼外绕行到大厅</h2><p>沿 Zoe 的录像时间，比较两版入口、图上位置和路口提示。</p>'+
      '<label data-replay-timeline>录像时间 <input data-t type="range" min="0" step=".01" max="'+s.durationS+'"><output data-time></output></label><div class="od29-transport"><button type="button" data-play aria-pressed="false">播放</button><label>速度 <select data-rate><option value="1">1×</option><option value="4" selected>4×</option><option value="10">10×</option></select></label></div>'+
      '<div data-version-comparison></div>'+
      '<div class="od29-row"><figure><svg data-map role="img" aria-label="SEC 一楼同一张图上的新旧位置估计与路口范围"></svg><div class="od29-legend"><span style="color:#2c65a0">● 室外 GPS</span><span style="color:#714ca0">▨ 录像核对区</span><label><input type="checkbox" data-sources> 相对运动与备用位置</label></div><figcaption data-mapnote></figcaption></figure><div><div data-photo></div><small>此时或此前最近的独立核对画面。</small></div></div>'+
      '<details><summary>现场记录与门槛录像核对</summary><div class="od29-quick" data-jumps></div><p data-verdict></p><div data-entry></div></details>'+
      '<details><summary>483.5 秒 · 用墙上地图核对轨迹</summary><div data-audit></div></details>'+
      '<details><summary>两个路口与有无 LiDAR 的对照</summary><div data-guidance></div></details>'+
      '<details><summary>GPS、LiDAR 与记录中断</summary><div data-quality></div></details><details data-scene hidden><summary>沿用上次的视觉模型能否识别进入大厅？</summary><div></div></details>'+
      '<p><a data-model>看同场双机彩色点云、步速、角度与气压 →</a></p>';
    const q=s=>panel.querySelector(s);
    const times = [...trajectory,...entryEvents,...junctions].filter(x=>Number.isFinite(x.videoT)).sort((a,b)=>a.t-b.t);
    times.push({t:entry.sceneTransitionT,videoT:entry.sceneTransitionVideoT},{t:entry.estimatedDoorLineT,videoT:entry.estimatedDoorLineVideoT});
    times.sort((a,b)=>a.t-b.t);
    function vidT(t){
      if(!Number.isFinite(t))return NaN;
      const hit=times.find(r=>Math.abs(r.t-t)<.0001);if(hit)return hit.videoT;
      const last=times.findLast(r=>r.t<=t);
      return last?last.videoT+(t-last.t):t;
    }
    q('[data-verdict]').textContent='独立录像把外侧跨门限定在 '+eSeconds(outer.rangeS)+'，随后在 '+eSeconds(inner.rangeS)+' 进入大厅。离线算法在外门后约 '+n(vidT(step)-outer.rangeS[1])+'–'+n(vidT(step)-outer.rangeS[0])+' 秒发布 '+entry.door+' 门判断；门的图纸编号未获独立证实。';
    q('[data-entry]').innerHTML='<p class="od29-note">回放轴使用 Zoe 录像的第一帧为零点。手机日志以会话开始为零点；入口确认的日志时刻为 '+n(step,3)+' s，对应录像 '+n(entry.videoT,3)+' s。</p>'+table(['方法或核对','时刻','结果'],[
      ['仅接近入口',n(vidT(baseline.t),2)+' s',baseline.door+' 门；后续录像仍在建筑外'],
      ['当时手机的融合逻辑','录制结束','未确认进入'],
      ['新回放的室内外变化',n(vidT(entry.sceneTransitionT),2)+' s','画面和传感器变化最早出现'],
      ['新回放回估的门线',n(vidT(entry.estimatedDoorLineT),2)+' s','在发布时回估，早于外门核对区间'],
      ['独立录像 · 外门',eSeconds(outer.rangeS),'从室外进入两道门之间'],
      ['新回放对外发布',n(vidT(step),2)+' s',entry.door+' 门候选，进入室内跟踪'],
      ['独立录像 · 内门',eSeconds(inner.rangeS),'进入大厅']]);
    q('[data-entry]').insertAdjacentHTML('beforeend','<figure><a href="'+safePhoto('lisa-entry.jpg')+'" target="_blank" rel="noopener"><img src="'+safePhoto('lisa-entry.jpg')+'" alt="Lisa 在 442、450 和 454 秒从室外经过门厅，再进入大厅" loading="lazy"></a><figcaption>独立机位 · Lisa 录像分别在 442、450、454 秒拍到室外玻璃门、两道门之间和大厅。手机录像各有自己的时钟。</figcaption></figure>');
    if(lisaAudit.pressureSummary.length){
      const [approach,vestibule,lobby]=lisaAudit.pressureSummary.map(row=>n(row.medianRelativeElevationM,2));
      q('[data-entry]').insertAdjacentHTML('beforeend','<p class="od29-note">Lisa 气压换算的相对高度中位数依次为门外 '+approach+' m、门厅 '+vestibule+' m、大厅 '+lobby+' m。此处缺少能单独指认跨门的高度变化。</p>');
    }
    const mapAudit=grade.corridor.estimates;
    q('[data-audit]').innerHTML='<div class="od29-row"><figure><a href="'+safePhoto(anchor.mapImage)+'" target="_blank" rel="noopener"><img loading="lazy" src="'+safePhoto(anchor.mapImage)+'" alt="独立核查的 FL1 走廊范围"></a></figure><div><p>墙上示意图将位置限定在讲堂与教学实验室之间的一段走廊。轨迹冻结后才用这张图独立评分。</p><div data-region-score></div><small>距离量到区域边界。命中这段走廊只代表区域吻合。</small></div></div>';
    q('[data-region-score]').innerHTML=table(['冻结的估计','与录像走廊的关系'],[['仅相对运动',scoreText(mapAudit.rawVIOAtMapUpdate)],['图纸 + 筛选 GPS',scoreText(mapAudit.guardedGPS)],['关闭 LiDAR',scoreText(mapAudit.bestWithoutLiDARAtMapUpdate)],['普通 GPS 加权',scoreText(mapAudit.weightedGPS)],['直接取 GPS',scoreText(mapAudit.rawGPS)]])+'<small>此刻内部保留多个候选，用户端没有显示定位点或转向。直接 GPS 为此前最后一条读数。</small>';
    q('[data-guidance]').innerHTML=table(['发布时刻','图纸路口','提示'],junctions.map(j=>[n(vidT(j.t),2)+' s',j.junctionID,'两个候选指向同一区域；方向有分歧']))+'<p>走过的路线没有预设目的地，地面没有标记这两个算法路口。录像可核对黄墙楼梯、花坛和侧廊；当前不能为每次范围提示算出可靠的提前量。全场定向提示 '+s.directedTurns+' 次。</p><p>移除 LiDAR 后仍发布相同的两次路口范围提示。两版的最大位置差为 '+n(r.ablations.maxNoLidarDifferenceM)+' m。</p>';
    const a=qa.coverage.exterior,b=qa.coverage.lobby;
    q('[data-quality]').innerHTML=table(['Zoe 传感器','室外','大厅'],[
      ['GPS 报告水平精度（中位数）',n(a.gpsAccuracyM.median,2)+' m',n(b.gpsAccuracyM.median,2)+' m'],
      ['5 m 内高置信深度像素占比（帧中位数）',n(100*a.depthHighConfidenceWithin5mFractionPerFrame.median)+'%',n(100*b.depthHighConfidenceWithin5mFractionPerFrame.median)+'%']
    ])+'<p>室内 '+s.indoorDepthKeyframes+' 个关键帧贡献 '+s.indoorDepthRays+' 条可用测距，'+s.indoorKeyframesWithoutRays+' 帧没有可用射线。GPS 与图纸、运动不一致时，保留原候选。终点校准移动了 '+n(s.endpointCorrectionM,2)+' m；终点没有独立实测坐标。</p>';
    const modelLink=q('[data-model]');modelLink.href=document.getElementById('experiment-picker')?'?run='+key+'#models':'https://spatial-duo-ll2-team.linzozoux.chatgpt.site/?run='+key+'#models';
    const slider=q('[data-t]'),map=q('[data-map]'),quick=q('[data-jumps]');
    const query=new URLSearchParams(location.search),urlTime=query.get('at');
    let playing=false,lastTime=0,timer=0;
    const play=q('[data-play]');
    function seek(time){stop();slider.value=Math.min(+slider.max,Math.ceil(time*100-1e-8)/100);render();}
    const overlay=createReplayOverlay(q('[data-version-comparison]'),versions,{map,onSeek:seek});
    const focus=[['经过楼边',160],['旧规则报 NW',vidT(baseline.t)],['外门',outer.rangeS[1]],['确认时刻',vidT(step)],['内门',inner.rangeS[1]],['第一处范围',vidT(junctions[0]?.t)],['走廊核对',anchor.representativeS],['终点',vidT(s.durationS)]].filter(([,t])=>Number.isFinite(t));
    for(const [title,at] of focus){
      const button=document.createElement('button');button.type='button';button.textContent=title;button.dataset.at=at;
      button.addEventListener('click',()=>{slider.value=Math.ceil(at*100)/100;render();});quick.append(button);
    }
    let lastPhotoID;
    const drawPhoto=t=>events.findLast(e=>e.rangeS[1]<=t);
    function render(){
      const t=+slider.value,rows=trajectory.filter(x=>Number.isFinite(x.videoT)&&x.videoT<=t+.00001),tick=rows.at(-1);
      q('[data-time]').textContent=n(t,2)+' s';quick.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',Math.abs(t- +b.dataset.at)<.02));
      drawPlan(map,rows,tick,doors,{showSources:q('[data-sources]').checked,overlayPoints:overlay.visiblePoints(t)});
      if(Math.abs(t-anchor.representativeS)<=1.5)appendReference(map,anchor);
      overlay.render(t);
      q('[data-mapnote]').textContent=(tick?.planFloor?'室内使用 FL1 图纸。':'室外 GPS 投影在建筑底图上。')+(point(tick?.gpsXY)?'最近 GPS 报告精度 ±'+n(tick.gpsAccuracyM)+' m。':'此刻没有可用 GPS 像素位置。');
      const event=drawPhoto(t),photoID=event?.id||'empty';
      if(photoID!==lastPhotoID){q('[data-photo]').innerHTML=frameHTML(event);lastPhotoID=photoID;}
    }
    slider.max=n(vidT(s.durationS),2);
    slider.addEventListener('input',()=>{stop();render();});
    q('[data-sources]').addEventListener('change',render);
    seek(urlTime!==null&&Number.isFinite(Number(urlTime))?Number(urlTime):vidT(step));
    if(query.get('compare')==='1'&&query.get('run')===key)requestAnimationFrame(()=>{if(!panel.hidden)q('[data-replay-timeline]').scrollIntoView({block:'start'});});
    function stop(){
      clearInterval(timer);playing=false;play.textContent='播放';play.setAttribute('aria-pressed','false');
    }
    play.addEventListener('click',()=>{
      if(playing){stop();return;}
      if(+slider.value>=+slider.max)slider.value=0;
      playing=true;lastTime=performance.now();play.textContent='暂停';play.setAttribute('aria-pressed','true');
      timer=setInterval(()=>{
        if(!panel.isConnected||!panel.getClientRects().length||document.hidden){stop();return;}
        const now=performance.now();slider.value=Math.min(+slider.max,+slider.value+(now-lastTime)/1000*Number(q('[data-rate]').value));lastTime=now;
        render();if(+slider.value>=+slider.max)stop();
      },250);
    });
    slider.addEventListener('pointerdown',stop);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
    quick.addEventListener('click',stop);
    if(scene)showScene(q('[data-scene]'),scene,entry.videoT);
    read('facilities-review.json').then(f=>showFacilities(panel,f)).catch(()=>{});
    if(!document.getElementById('experiment-picker'))attachLocalModel(panel,modelLink);
    panel.dataset.ready='yes';
  }catch(e){panel.textContent='11 月 29 日回放未能载入。请刷新重试。';console.error(e)}
  finally{delete panel.dataset.loading;}
}
function showScene(section,scene,fusionVideoT){
  const target=section.querySelector('div');
  if(!Array.isArray(scene.devices))return;
  section.hidden=false;
  const t=v=>Number.isFinite(v)?n(v,1)+' s':'未触发';
  const nearby=v=>Number.isFinite(v)?n(v,1)+' s':'未触发';
  const fraction=v=>v?.total>0?v.correct+'/'+v.total:'无可评分样本';
  target.innerHTML='<p>按上一场固定的 '+text(scene.model)+' 提示，每 '+n(scene.cadenceS,0)+' 秒取一帧。分别识别室外、门区与室内。连续画面变化与实测运动触发跨门判断，Zoe 再用主机的入口候选关联到具体门；Lisa 没有入口候选日志。</p>'+table(['设备','首次判跨门','真外门附近判跨门','首次绑定入口','室外 / 室内画面符合'],scene.devices.map(d=>[d.name,t(d.firstPhysicalS),nearby(d.firstPhysicalNearEntranceS),t(d.firstDoorS)+(d.door?' · '+d.door:''),fraction(d.outsideClass)+' / '+fraction(d.insideClass)]))+'<p>'+scene.devices.map(d=>d.name+' 的首次跨门判断'+(Number.isFinite(d.firstPhysicalS)?(d.firstPhysicalS<scene.truth.outer[0]?'早于独立录像的外门区间，属于早报。':'出现在跨门之后。'):'未触发。')).join('')+'</p>';

  const host=scene.devices.find(d=>d.name==='Zoe');
  if(host&&Number.isFinite(host.firstDoorS)){
    const pair=(host.sceneSeries||[]).filter(row=>row[0]<=host.firstDoorS+.01).slice(-2);
    const before=(host.sceneSeries||[]).findLast(row=>row[0]<(pair[0]?.[0]??Infinity)&&row[1]==='THRESHOLD');
    if(pair.length===2&&pair.every(row=>row[1]==='INDOORS')&&before){
      target.insertAdjacentHTML('beforeend','<p>Zoe 在 '+n(before[0],2)+' 秒仍识别为门区，直到 '+pair.map(row=>n(row[0],2)).join('、')+' 秒连续两帧识别为大厅，才确认 '+text(host.door)+' 门，比新融合晚 '+n(host.firstDoorS-fusionVideoT)+' 秒。</p>');
    }
  }

}

const select=document.getElementById('experiment-picker'),panel=document.getElementById('outdoor-1129-run');
if(select&&panel){
  const selectRun=()=>{panel.hidden=select.value!==key;if(!panel.hidden)mountReplay(panel)};
  select.addEventListener('change',selectRun);selectRun();
}

function attachLocalModel(panel,link){
  const summary=document.createElement('details');
  summary.innerHTML='<summary>本场双机彩色点云与步速</summary><div data-body></div>';
  panel.append(summary);
  link.href='#';link.onclick=e=>{e.preventDefault();summary.open=true;summary.scrollIntoView({block:'start'});};
  summary.addEventListener('toggle',async()=>{
    if(!summary.open||summary.dataset.loaded)return;
    summary.dataset.loaded='yes';
    const out=summary.querySelector('[data-body]');
    const [s,cloud]=await Promise.all([read('sensors.json'),read('cloud.json')]);
    const dev=['Zoe','Lisa'].map(k=>s.devices[k]);
    out.innerHTML=table(['手机','走路速度','水平偏航','俯仰','可用深度帧（含恢复）'],dev.map(d=>[d.name,n(d.speed,2)+' m/s',n(d.yaw)+'°',n(d.pitch)+'°',cloud.devices.find(c=>c.name===d.name)?.metrics.keyframes??d.frames]))+
      '<p>'+registrationText(cloud.registration)+'</p>'+pressureChart(dev)+'<iframe style="border:0;width:100%;height:640px" title="11 月 29 日彩色点云与轨迹" src="'+asset('../studies/cloud.html')+'?run='+key+'"></iframe>';
  });
}

function showFacilities(panel,f){
  if(!f?.byDevice)return;
  const section=document.createElement('details');
  const count=f.confirmedLocalPairEvents?.length??0;
  section.innerHTML='<summary>第二项旧方法复测 · 楼梯旁有坡道吗？</summary><p>从自动入口确认后，按上一场的规则比较 '+f.depthEpochs+' 个有位姿的深度时刻。相机复核了 '+f.rgbTested+' / '+f.rgbRequested+' 个预定画面。楼梯踏面或斜面与 RGB 识别在同一机位相符，才可作设施线索。</p>'+table(['设备','深度时刻','视觉识别楼梯','视觉识别坡道','RGB+深度踏面','RGB+深度斜面'],Object.entries(f.byDevice).map(([k,d])=>[k,d.depthEpochs,d.rgbWithStairs,d.rgbWithRamp,d.matchedTreads,d.matchedInclines]))+
    '<p>'+ (f.metricPairFullyDecidable?'确认相邻楼梯／坡道组合 '+count+' 次。':'尚有可能出现楼梯／坡道的帧未经 RGB 核对。') +
    '楼层图没有标注此组合，当前未据此调整位置或发出指令。</p>';
  const patch=f.nearestCrossDeviceIncline;
  if(patch?.observations?.length===2){
    const records=patch.observations.map(o=>o.device+' '+n(o.t,2)+' s（'+n(o.slopeDeg,2)+'°）').join('，');
    section.insertAdjacentHTML('beforeend','<p>两个机位均测到缓斜面，'+records+'。间隔 '+n(patch.receiptDeltaS,3)+' s；两块斜面是否为同一处仍未核实。</p>');
  }
  const scene=panel.querySelector('[data-scene]');
  scene.after(section);
}
