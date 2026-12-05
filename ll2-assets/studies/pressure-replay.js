(() => {
  const el = id => document.getElementById(id);
  const elem = (tag, text) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    return node;
  };
  const svg = (tag, attrs, text) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
    if (text != null) node.textContent=text;
    return node;
  };
  const states = {starting:'等待传感器',recording:'已采样',stopped:'已结束',denied:'权限被拒绝',restricted:'权限受限',unavailable:'设备无可用气压计',error:'传感器错误',unknown:'状态未知'};
  const direction = e => e.direction === 'up' ? '上升' : '下降';
  const ink = ['#b8460b','#a52b6b'];
  let saved = [], generation = 0, replay = null;
  function unique(rows){
    const ids = new Map();
    for(const r of rows)ids.set(r.deviceID.toUpperCase()+'/'+r.eventID,r);
    return [...ids.values()];
  }
  function extent(rows, getter) {
    let min=Infinity,max=-Infinity;
    for(const s of rows){const v=getter(s);if(Number.isFinite(v)){min=Math.min(min,v);max=Math.max(max,v)}}
    return [min,max];
  }
  function plot(devices,field,label,origin,duration,breaks){
    const fig=elem('figure');fig.append(elem('figcaption',label));
    const samples=devices.flatMap(d=>d.samples),[lo,hi]=extent(samples,r=>r[field]);
    const pad=Math.max(field==='pressureKPa'?.006:.15,(hi-lo)*.08),min=lo-pad,max=hi+pad;
    const w=500,left=51,right=485,top=20,bottom=128;
    const coordX=t=>left+(right-left)*(t-origin)/duration;
    const coordY=v=>bottom-(bottom-top)*(v-min)/(max-min);
    const g=svg('svg',{viewBox:'0 0 '+w+' 150',role:'img','aria-label':label+'与时间的关系'});
    fig.append(g);
    for(const val of [lo,hi]){
      if(val===hi&&lo===hi&&g.childNodes.length)continue;
      const y=coordY(val);
      g.append(svg('path',{d:'M '+left+' '+y+' H '+right,fill:'none',stroke:'#d8e3dc'}));
      g.append(svg('text',{x:left-4,y:y+4,'text-anchor':'end','font-size':12,fill:'#435a4e'},val.toFixed(field==='pressureKPa'?3:1)));
    }
    g.append(svg('text',{x:left,y:147,'font-size':12,fill:'#435a4e'},'0 s'),
      svg('text',{x:right,y:147,'text-anchor':'end','font-size':12,fill:'#435a4e'},duration.toFixed(1)+' s'));
    for (const [index,d] of devices.entries()) {
      let path='',previous=null,bucket=null,breakIndex=0;
      const interruptions=breaks.get(d.id)||[],color=ink[index];
      const flush=()=>{
        if(!bucket)return;
        for(const p of [...new Set([bucket.first,bucket.low,bucket.high,bucket.last])].sort((a,b)=>a.receivedAt-b.receivedAt)){
          path+=(bucket.move?'M':'L')+coordX(p.receivedAt).toFixed(2)+' '+coordY(p[field]).toFixed(2)+' ';
          bucket.move=false;
        }
        bucket=null;
      };
      let newSegment=true;
      for(const s of d.samples){
        let reset=false;
        while(breakIndex<interruptions.length&&interruptions[breakIndex]<=s.receivedAt){
          if(previous&&interruptions[breakIndex]>=previous.receivedAt)reset=true;breakIndex++;
        }
        if(previous&&(reset||s.receivedAt<previous.receivedAt||s.receivedAt-previous.receivedAt>SpatialPressure.rules.largestGapS)){
          flush();newSegment=true;
        }
        const col=Math.floor(coordX(s.receivedAt)*2);
        if(!bucket||col!==bucket.col){
          flush();bucket={col,first:s,last:s,low:s,high:s,move:newSegment};newSegment=false;
          // Give an isolated reading a visible marker even when the segment has no line.
          if(bucket.move)g.append(svg('circle',{cx:coordX(s.receivedAt),cy:coordY(s[field]),r:2,fill:color}));
        }else{
          bucket.last=s;
          if(s[field]<bucket.low[field])bucket.low=s;
          if(s[field]>bucket.high[field])bucket.high=s;
        }
        previous=s;
      }
      flush();g.append(svg('path',{d:path,fill:'none',stroke:color,'stroke-width':1.9,'stroke-linecap':'round'}));
    }
    const cursor=svg('line',{x1:left,x2:left,y1:9,y2:bottom+4,stroke:'#1f493c','stroke-dasharray':'3 3'});
    g.append(cursor);return {fig,move:t=>{cursor.setAttribute('x1',coordX(t));cursor.setAttribute('x2',coordX(t))}};
  }
  function prior(samples,t){
    let l=0,r=samples.length;
    while(l<r){const m=(l+r)>>1;if(samples[m].receivedAt<=t+1e-6)l=m+1;else r=m}
    return l?samples[l-1]:null;
  }
  function updateCursor(){
    if(!replay)return;
    const t=Number(el('baro-time').value),stamp=replay.origin+t;
    el('baro-time-label').textContent=t.toFixed(1)+' s';
    for(const c of replay.charts)c.move(stamp);
    el('baro-cursor').textContent=replay.devices.map(d=>{
      const sample=prior(d.samples,stamp);
      return d.name+' · '+(sample&&stamp-sample.receivedAt<=SpatialPressure.rules.largestGapS?
        sample.pressureKPa.toFixed(3)+' kPa ／ '+sample.relativeAltitudeM.toFixed(2)+' m':'此刻无读数');
    }).join('　');
  }
  function render(rows,analysis){
    const devices=analysis.devices.sort((a,b)=> (a.name==='Zoe'?-1:a.name==='Lisa'?1:0)-(b.name==='Zoe'?-1:b.name==='Lisa'?1:0) || a.id.localeCompare(b.id));
    const [origin]=extent(rows,r=>r.receivedAt-r.elapsedS);
    const end=extent(rows,r=>r.receivedAt)[1],duration=Math.max(.1,end-origin);
    const plots=el('baro-plots'),eventArea=el('baro-events');
    plots.replaceChildren();eventArea.replaceChildren();el('baro-cursor').textContent='';
    const eventRows=[];
    for(const d of devices){
      const sorted=d.samples.slice().sort((a,b)=>a.receivedAt-b.receivedAt);
      // For cursor lookup only. The analysis engine segments using the on-device monotonic clock.
      eventRows.push({...d,samples:sorted});
    }
    const breaks=new Map();
    for(const r of rows)if(r.type==='pressureStatus'){
      const id=r.deviceID.toUpperCase();
      if(!breaks.has(id))breaks.set(id,[]);
      breaks.get(id).push(r.receivedAt);
    }
    for (const times of breaks.values())times.sort((a,b)=>a-b);
    const hasSamples=devices.some(d=>d.samples.length);
    const charts=hasSamples?[plot(eventRows,'pressureKPa','气压 · kPa',origin,duration,breaks),plot(eventRows,'relativeAltitudeM','距本机采集起点的高度变化 · m',origin,duration,breaks)]:[];
    charts.forEach(c=>plots.append(c.fig));
    const description=el('baro-session');description.replaceChildren(elem('strong','本地场次 '+analysis.sessionID));
    const key=elem('div');key.className='study-key';
    for(const [i,d] of devices.entries()){
      const mark=elem('strong',d.name+' · '+d.samples.length.toLocaleString()+' 个读数 · '+(states[d.status]||d.status));mark.style.color=ink[i];key.append(mark);
    }
    description.append(key);
    const slider=el('baro-time');slider.max=duration.toFixed(2);slider.value=0;
    el('baro-time-control').hidden=!hasSamples;
    replay={origin,devices:eventRows,charts};
    if(hasSamples)updateCursor();
    const list=elem('ul'),events=[];
    for(const d of devices){
      for(const e of d.events)events.push({source:d.name,e});
      for(const state of d.issues||[])list.append(elem('li',d.name+' · '+(states[state]||state)));
      if(d.pending)list.append(elem('li',d.name+' 有高度变化，正在等待稳定读数。'));
    }
    for(const e of analysis.consensus)events.push({source:'双机一致',e});
    for(const {source,e} of events.sort((a,b)=>a.e.endAt-b.e.endAt)){
      list.append(elem('li',source+' · '+direction(e)+' '+Math.abs(e.deltaM).toFixed(2)+' m · '+(e.startAt-origin).toFixed(1)+' s 开始，'+(e.endAt-origin).toFixed(1)+' s 获得稳定读数'));
    }
    for (const warning of analysis.warnings)list.append(elem('li',warning));
    const verdict=analysis.consensus.length?'两台在 '+analysis.consensus.length+' 段持续升降上吻合。':devices.length===1?'已读取一台手机；可以添加同场另一台。':'本场尚无两台同时支持的持续升降。';
    eventArea.append(elem('h4','升降候选'),elem('p',verdict),list,elem('small','曲线间断表示缺少连续样本。两机同向升降仍需结合现场记录确认交通方式和楼层。'));
    el('baro-result').hidden=false;el('baro-clear').hidden=false;
  }
  function clear(){
    generation++;saved=[];replay=null;el('baro-files').value='';el('baro-notice').textContent='';
    el('baro-result').hidden=true;el('baro-clear').hidden=true;
    for(const name of ['baro-session','baro-plots','baro-events','baro-cursor'])el(name).replaceChildren();
  }
  el('baro-clear').addEventListener('click',clear);
  el('baro-time').addEventListener('input',updateCursor);
  el('baro-files').addEventListener('change',async event=>{
    const input=event.target,files=Array.from(input.files||[]),token=++generation;
    input.value='';if(!files.length)return;
    el('baro-notice').textContent='正在读取本地气压日志…';
    try{
      if(files.length>2)throw Error('每次请选择同场的一至两份文件。');
      const incoming=(await Promise.all(files.map(f=>SpatialPressureFile.read(f)))).flat();
      if(token!==generation)return;
      const sessions=new Set(incoming.map(r=>r.sessionID.toLowerCase()));
      if(sessions.size!==1)throw Error('文件来自不同场次，请分别查看。');
      const combine=files.length===1 && saved.length && sessions.has(saved[0].sessionID.toLowerCase());
      const all=unique(combine?saved.concat(incoming):incoming);
      if(new Set(all.map(r=>r.deviceID.toUpperCase())).size>2)throw Error('每次最多查看同场的两台设备。');
      const analysis=SpatialPressure.analyze(all);
      render(all,analysis);saved=all;el('baro-notice').textContent='';
    }catch(err){if(token===generation)el('baro-notice').textContent=err.message+(saved.length?' 下方仍显示上一次成功打开的场次。':'')}
  });
})();
