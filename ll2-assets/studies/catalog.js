(() => {
  const byId = id => document.getElementById(id);
  const dir = 'll2-assets/studies/';
  const select = byId('model'), resultsPicker = byId('experiment-picker'), viewer=byId('viewer');
  const keys=['30/75','30/90','30/110','30/130','30/170','60/75','60/90','60/110','outdoor','outdoor-20261129'];
  const ids = k => k.startsWith('outdoor')?k:Number(k.split('/')[1])+(k.startsWith('30/')?3000:0);
  const label = k => k==='outdoor-20261129'?'11 月 29 日 · 室外长步行 → 大厅':k==='outdoor'?'11 月 27 日 · 室外进入 FL1':'LL2 · '+k.split('/')[0]+'° / '+k.split('/')[1]+' mm';
  const loadedData=Promise.all(['../results.json','ll2-angles.json','outdoor-sensors.json'].map(file=>fetch(dir+file).then(r=>{if(!r.ok)throw Error();return r.json()})));
  let outdoorCheck;
  function readOutdoorCheck(){
    if(!outdoorCheck)outdoorCheck=fetch(dir+'outdoor-registration-check.json').then(r=>{
      if(!r.ok)throw Error('无法读取双机核对记录');
      return r.json();
    }).catch(()=>{outdoorCheck=null;return null});
    return outdoorCheck;
  }
  let sensorDownload=null,loadToken=0;
  const phones=['Zoe','Lisa'], inks=['#c45618','#ac276f'];
  const n=(v,p=1)=>Number.isFinite(v)?v.toFixed(p):'—';
  const pair=(v,p=1)=>v.map(i=>n(i,p)).join(' / ');
  const block=(text,caption)=>'<div><strong>'+text+'</strong><span>'+caption+'</span></div>';
  for(const groupName of ['30','60','outdoor']){
    const group=document.createElement('optgroup');group.label=groupName==='outdoor'?'室外至室内':'LL2 · '+groupName+'°';
    for(const key of keys.filter(k=>groupName==='outdoor'?k.startsWith('outdoor'):k.startsWith(groupName+'/')))group.append(new Option(label(key),key));
    select.append(group);
  }
  function arrow(x,y,dx,dy,color){
    const end=[x+dx,y+dy],len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len;
    return '<path d="M '+x+' '+y+' l '+dx+' '+dy+'" stroke="'+color+'" stroke-width="3" fill="none"/><path d="M '+end.join(' ')+' l '+(-8*ux+3.5*uy)+' '+(-8*uy-3.5*ux)+' l '+(-7*uy)+' '+(7*ux)+' Z" fill="'+color+'"/>';
  }
  function orientation(axis,angles){
    const pitch=axis==='pitch',title=pitch?'侧视 · 镜头俯仰':'俯视 · 相对步行方向';
    const arrows=angles.map((angle,i)=>{
      if(!Number.isFinite(angle))return '';
      const a=angle*Math.PI/180;
      return pitch?arrow(35,47+i*3,76*Math.cos(a),-76*Math.sin(a),inks[i]):arrow(80+i*42,77,67*Math.sin(a),-67*Math.cos(a),inks[i]);
    }).join('');
    const base=pitch?'<path d="M20 49 H172"/>':'<path d="M80 80V8 M122 80V8"/>';
    return '<figure><figcaption>'+title+'</figcaption><svg viewBox="0 0 205 93" aria-label="'+title+'"><g fill="none" stroke="#9daaa4" stroke-dasharray="3 3">'+base+'</g>'+arrows+'</svg><small>'+phones.map((p,i)=>p+' '+n(angles[i])+'°').join('　')+'</small></figure>';
  }
  function chart(title,col,series){
    const clean=series.flatMap(s=>s.map(r=>r[col]).filter(Number.isFinite)),end=Math.max(...series.map(s=>s.at(-1)?.[0]||1));
    if(!clean.length)return '';
    const lo=col===4?0:Math.min(0,Math.floor(Math.min(...clean)/10)*10),hi=col===4?Math.max(1,Math.ceil(Math.max(...clean)*2)/2):Math.max(10,Math.ceil(Math.max(...clean)/10)*10);
    const paths=series.map((samples,j)=>{
      let prev=null,p='';
      for(const s of samples){const v=s[col];if(!Number.isFinite(v)){prev=null;continue}
        const cut=prev==null||((col===3||col===2)&&Math.abs(v-prev)>180);p+=(cut?'M':'L')+n(36+342*s[0]/end)+' '+n(97-78*(v-lo)/(hi-lo))+' ';prev=v}
      return '<path d="'+p+'" fill="none" stroke="'+inks[j]+'" stroke-width="1.8"/>';
    });
    return '<figure><figcaption>'+title+'</figcaption><svg viewBox="0 0 394 121" role="img" aria-label="'+title+' 随时间变化"><path d="M36 19V97H379" fill="none" stroke="#acb8b0"/><g fill="#56675c" font-size="12"><text x="1" y="22">'+hi+'</text><text x="1" y="98">'+lo+'</text><text x="32" y="115">0 s</text><text x="339" y="115">'+n(end,0)+' s</text></g>'+paths.join('')+'</svg></figure>';
  }
  function overview(rows,angles,selected){
    byId('study-compare-rows').innerHTML=angles.map(([k,y1,y2,p1,p2,gap])=>{
      const r=rows.find(x=>x.mm===ids(k)),a=r.audit;
      return '<tr aria-current="'+(k===selected)+'"><td><button type="button" data-study="'+k+'">'+k+'</button></td><td>'+n(gap)+'°</td><td>'+pair([y1,y2])+'</td><td>'+pair([p1,p2])+'</td><td>'+pair(r.speed,2)+'</td><td>+'+n(r.stableGain)+'%</td><td>'+(a.test? n(a.after)+' ('+a.test+')':'未核验')+'</td></tr>';
    }).join('');
    byId('study-compare-rows').querySelectorAll('button').forEach(b=>b.onclick=()=>{select.value=b.dataset.study;select.dispatchEvent(new Event('change'))});
  }
  function updateUrl(active,key){
    const u=new URL(location.href);u.hash=active;
    if(key && u.searchParams.get('run')!==key){u.searchParams.set('run',key);for(const i of ['phase','at','test','cloud'])u.searchParams.delete(i)}
    history.replaceState(null,'',u);
  }
  async function showStudy(){
    const id=++loadToken,k=select.value;byId('study-name').textContent=label(k);
    const outdoor=k==='outdoor',requested=new URLSearchParams(location.search).get('cloud');
    const viewerPath=dir+'cloud.html?run='+ids(k)+(requested?'&cloud='+encodeURIComponent(requested):'');
    if(viewer.getAttribute('src')!==viewerPath){viewer.style.height='420px';viewer.src=viewerPath}
    byId('study-meta').setAttribute('aria-busy','true');
    byId('models').dataset.study=k;
    byId('study-download').textContent=k==='outdoor-20261129'?'下载点云索引与坐标变换 JSON':'下载预览点云与坐标变换 JSON';
    if(k==='outdoor-20261129'){
      for(const name of ['study-meta','study-description','study-angles','study-charts','study-gallery','study-sensor-note','study-validation','study-position-note'])byId(name).replaceChildren();
      const link=byId('study-replay');link.hidden=false;link.href='?run='+k+'#results';
      const base='ll2-assets/'+k+'/';byId('study-download').href=base+'cloud.json';byId('study-sensors-download').href=base+'sensors.json';byId('study-sensors-download').download=k+'-sensors.json';
      try{
        const panel=await import('../outdoor-20261129/view.js?v=20261204-compare');
        await panel.showModelStudy({active:()=>id===loadToken,byId,orientation,chart,block});
      }catch{if(id===loadToken)byId('study-description').textContent='本场数据未能加载，请刷新重试。'}
      finally{if(id===loadToken)byId('study-meta').setAttribute('aria-busy','false');}
      return;
    }
    try{
      const [[rows,angles,out],check]=await Promise.all([loadedData,outdoor?readOutdoorCheck():null]);if(id!==loadToken)return;
      const r=rows.find(v=>v.mm===ids(k)),values=angles.find(x=>x[0]===k);
      const dev=out.devices, angle=outdoor?out.gap:values[5], ys=outdoor?dev.map(d=>d.yaw):values.slice(1,3),ps=outdoor?dev.map(d=>d.pitch):values.slice(3,5);
      const speeds=outdoor?dev.map(d=>d.speed):r.speed,frameCounts=outdoor?dev.map(d=>d.frames):r.frames;
      const poses=outdoor?out.pose:r.pose;
      const meta=[
        block(n(angle)+'°','两机实测水平夹角'),block(pair(speeds,2)+' m/s','平均步速 · Zoe / Lisa'),block(frameCounts.join(' / '),'深度关键帧 · Zoe / Lisa')
      ];
      if(outdoor)meta.push(block(pair(dev.map(v=>v.distance),1)+' m','有效步行距离 · Zoe / Lisa'));
      else meta.push(block('+'+n(r.stableGain)+'%','第二台新增稳定占用网格'));
      byId('study-meta').innerHTML=meta.join('');byId('study-meta').setAttribute('aria-busy','false');
      byId('study-description').textContent=outdoor?'连续经过室外、东北入口与 FL1。原始记录未填写支架间距及标称角度。有效步速按各机累计步行距离除以有效时长。':'标称间距 '+k.split('/')[1]+' mm。夹角与偏航取稳定直行窗口；两台各自的中位偏航之差可能与同步窗口的夹角中位数略有差别。';
      byId('study-angles').innerHTML=orientation('yaw',ys)+orientation('pitch',ps);
      byId('study-charts').innerHTML=[['步速 · m/s',4],['俯仰 · °',1],['横滚 · °',2],['设备局部航向 · °',3]].map(([s,i])=>chart(s,i,poses)).join('');
      byId('study-sensor-note').textContent=outdoor?'相机朝向由 ARKit 位姿推算。每约 2 秒取一次原始关键帧；44 对近同时、稳定直行的观测用于估计夹角。方向曲线按各机自身录制时间显示。':'来自已有姿态与步速回放。俯仰向下为负。航向以各机局部坐标为参考。曲线断开处缺少有效记录。';
      byId('study-validation').textContent=outdoor?(check?check.summary:'可在模型中切换拼接与独立视角。此次匹配核对记录暂未加载。'):'跨时间匹配后，留出画面的像素偏差由 '+n(r.audit.pixelBefore,2)+' 变为 '+n(r.audit.pixelAfter,2)+' px（'+r.audit.pixelFrames+' 个时刻）。'+(r.audit.test?'在 '+r.audit.test+' 对有深度的留出画面上，三维局部错位为 '+n(r.audit.before)+' → '+n(r.audit.after)+' cm。':'留出画面缺少可配对深度，厘米级拼接误差未核验。');
      const exportData={run:k,poseColumns:['elapsedSeconds','pitchDeg','rollDeg','deviceHeadingDeg','walkingSpeedMps'],deviceOrder:phones,nominalSpacingMm:outdoor?null:parseInt(k.split('/')[1]),measuredGapDeg:angle,yawRelativeToWalkingDeg:ys,medianPitchDeg:ps, ...(outdoor?out:r),...(check?{registrationCheck:check}:{})};
      if(sensorDownload)URL.revokeObjectURL(sensorDownload);
      sensorDownload=URL.createObjectURL(new Blob([JSON.stringify(exportData)],{type:'application/json'}));
      const download=byId('study-sensors-download');download.href=sensorDownload;download.download='spatial-duo-'+k.replace('/','-')+'-sensors.json';
      const modelLink=byId('study-download');modelLink.href=outdoor?dir+'outdoor-cloud.json':'models/'+r.s+'.json';
      byId('study-gallery').innerHTML=outdoor?['f17.jpg','f22.jpg','grade-pair-102.5.jpg'].map((file,i)=>'<figure><a href="ll2-assets/outdoor/'+file+'" target="_blank" rel="noopener"><img loading="lazy" src="ll2-assets/outdoor/'+file+'" alt="'+['门槛过渡','短台阶与通道','楼梯旁的走廊'][i]+'"></a><figcaption>'+['34 s · 门槛过渡','44 s · 短台阶与通道','102.5 s · 走廊选择'][i]+'</figcaption></figure>').join(''):r.audit.evidence.map((e,i)=>'<figure><a href="ll2-assets/'+r.mm+'-'+i+'.jpg" target="_blank" rel="noopener"><img loading="lazy" src="ll2-assets/'+r.mm+'-'+i+'.jpg" alt="两机跨时间的图像特征对应"></a><figcaption>Lisa '+n(e.l)+' s · Zoe '+n(e.z)+' s · '+e.n+' 对特征</figcaption></figure>').join('');
      if(outdoor&&check?.image){
        const figure=document.createElement('figure'),link=document.createElement('a'),img=document.createElement('img'),caption=document.createElement('figcaption');
        link.href=dir+check.image;link.target='_blank';link.rel='noopener';
        img.src=link.href;img.loading='lazy';img.alt='两台手机拍到的相同细节，同色圆圈是一对对应点。';
        caption.textContent=check.caption;link.append(img);figure.append(link,caption);byId('study-gallery').prepend(figure);
        if(check.videoImage){
          const videoFigure=figure.cloneNode(true);
          const a=videoFigure.querySelector('a'),image=videoFigure.querySelector('img');a.href=dir+check.videoImage;image.src=a.href;
          image.alt='三个时刻的双机视频对应特征';videoFigure.querySelector('figcaption').textContent='沿途视频核对 · 门外、玻璃门旁与大厅展板';
          figure.after(videoFigure);
        }
      }
      overview(rows,angles,k);
      const link=byId('study-replay');link.hidden=!['outdoor','60/75','30/130'].includes(k);
      link.href='?run='+encodeURIComponent(k)+'#results';
      byId('study-position-note').textContent=link.hidden?'该配置已有硬件与拼接实验，整层定位对照覆盖 60° / 75 mm 和 30° / 130 mm 两场。':'';
    }catch{byId('study-description').textContent='无法加载该场实验数据，请刷新重试。';byId('study-meta').removeAttribute('aria-busy')}
  }
  window.addEventListener('message',e=>{
    if(e.origin!==location.origin||e.source!==viewer.contentWindow)return;
    if(e.data?.topic==='spatial-cloud-height')viewer.style.height=Math.min(1700,Math.max(170,Number(e.data.height)||420))+'px';
    if(e.data?.topic==='spatial-cloud-mode'&&e.data.run===String(ids(select.value))&&location.hash==='#models'){
      const url=new URL(location.href);url.searchParams.set('cloud',e.data.mode);history.replaceState(null,'',url);
    }
  });
  const route=()=>{const hash=location.hash.slice(1),id=['models','method'].includes(hash)?hash:'results',k=new URLSearchParams(location.search).get('run');if(keys.includes(k))select.value=k;window.tab(id);if(id==='models')showStudy()};
  select.addEventListener('change',()=>{updateUrl('models',select.value);showStudy()});
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
    const id=b.dataset.tab,previous=document.querySelector('[data-tab][aria-pressed="true"]')?.dataset.tab;
    if(id==='models' && previous==='results')select.value=resultsPicker.value;
    if(id==='results' && previous==='models' && [...resultsPicker.options].some(o=>o.value===select.value)){resultsPicker.value=select.value;resultsPicker.dispatchEvent(new Event('change'))}
    updateUrl(id,id==='results'?resultsPicker.value:select.value);route();
  });
  window.addEventListener('hashchange',route);
  select.value=keys.includes(new URLSearchParams(location.search).get('run'))?new URLSearchParams(location.search).get('run'):'30/130';
  route();
  if(location.hash==='#models' && new URLSearchParams(location.search).get('panel')==='pressure'){
    requestAnimationFrame(()=>byId('barometer-replay')?.scrollIntoView({block:'start'}));
  }
})();
