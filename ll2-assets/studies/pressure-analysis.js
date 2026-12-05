// Shared by the field monitor and the replay site. Measurements are in kPa and metres.
(function (root) {
  'use strict';
  const rules = Object.freeze({
    plateauSeconds: 3, plateauRangeM: 0.42, plateauSlopeMps: 0.08,
    minimumChangeM: 1.6, minimumRateMps: 0.10, largestGapS: 3.5,
    maximumTransitS: 120, clockToleranceS: 4
  });
  function median(values) {
    const s=values.slice().sort((a,b)=>a-b), mid=s.length>>1;
    return s.length%2?s[mid]:(s[mid-1]+s[mid])/2;
  }
  function usable(r) {
    return Number.isFinite(r.elapsedS) && Number.isFinite(r.receivedAt) &&
      r.elapsedS>=0 && Number.isFinite(r.pressureKPa) && r.pressureKPa>0 &&
      Number.isFinite(r.relativeAltitudeM);
  }
  function plateau(window) {
    if(window.length<3 || window.at(-1).elapsedS-window[0].elapsedS<rules.plateauSeconds)return;
    const h=window.map(p=>p.relativeAltitudeM),n=Math.max(1,Math.floor(h.length/3));
    const slope=(median(h.slice(-n))-median(h.slice(0,n)))/(window.at(-1).elapsedS-window[0].elapsedS);
    if(Math.max(...h)-Math.min(...h)>rules.plateauRangeM || Math.abs(slope)>rules.plateauSlopeMps)return;
    return {h:median(h),p:median(window.map(r=>r.pressureKPa)),start:window[0],end:window.at(-1)};
  }
  function segmentDevice(id,rows) {
    const samples=[],events=[],issues=new Set();
    let status='unknown',window=[],base=null,observations=[],previous=null,inTransit=false;
    function reset() {window=[];base=null;observations=[];previous=null;inTransit=false}
    const device={id,name:rows.find(r=>r.deviceName)?.deviceName||id,samples,events};
    for (const row of rows) {
      if(row.type==='pressureStatus'){
        status=row.state||'unknown';
        if(['denied','restricted','unavailable','error'].includes(status))issues.add(status);
        if(['starting','denied','restricted','unavailable','error','stopped'].includes(status))reset();
        continue;
      }
      if(row.type!=='pressure'||!usable(row))continue;
      if(previous && row.elapsedS===previous.elapsedS)continue;
      if(previous && (row.elapsedS-previous.elapsedS>rules.largestGapS ||
          Math.abs((row.receivedAt-previous.receivedAt)-(row.elapsedS-previous.elapsedS))>rules.clockToleranceS))reset();
      previous=row;status='recording';samples.push(row);window.push(row);
      // Retain one sample at or before the left edge, including irregular delivery intervals.
      while(window.length>2 && window[1].elapsedS<=row.elapsedS-rules.plateauSeconds)window.shift();
      const stable=plateau(window);
      if(!base) {if(stable)base=stable;continue}
      observations.push(row);
      if(Math.abs(row.relativeAltitudeM-base.h)>.55)inTransit=true;
      if(row.elapsedS-base.end.elapsedS>rules.maximumTransitS) {
        base=stable||null;observations=[];inTransit=false;continue;
      }
      if(!stable)continue;
      const dh=stable.h-base.h;
      if(stable.start.elapsedS>base.end.elapsedS && Math.abs(dh)>=rules.minimumChangeM){
        const duration=stable.start.elapsedS-base.end.elapsedS;
        const between=observations.some(r=>{
          const fraction=(r.relativeAltitudeM-base.h)/dh;
          return r.elapsedS<stable.start.elapsedS && fraction>.1 && fraction<.9;
        });
        const pressureChangeM=8434.5*Math.log(base.p/stable.p);
        if(duration>=1.5 && Math.abs(dh)/duration>=rules.minimumRateMps && between &&
            Math.abs(pressureChangeM-dh)<=Math.max(.85,.28*Math.abs(dh))){
          events.push({direction:dh>0?'up':'down',deltaM:dh,pressureChangeM,
            fromS:base.end.elapsedS,toS:stable.end.elapsedS,startAt:base.end.receivedAt,
            endAt:stable.end.receivedAt,settledAt:stable.start.receivedAt});
        }
      }
      base=stable;observations=[];inTransit=false;
    }
    device.issues=[...issues];
    device.status=status==='stopped'&&!samples.length&&issues.size?[...issues].at(-1):status;
    device.pending=!!(base && inTransit);
    return device;
  }
  function analyze(rows) {
    const devicesByID=new Map(),sessions=new Set(),warnings=[];
    for(const r of rows){
      if(!r||!['pressure','pressureStatus'].includes(r.type)||!r.deviceID||!r.sessionID)continue;
      const sid=String(r.sessionID).toLowerCase(),id=String(r.deviceID).toUpperCase();
      sessions.add(sid);
      let group=devicesByID.get(id);if(!group){group=new Map();devicesByID.set(id,group)}
      const eventKey=r.eventID||[r.type,r.timestamp,r.elapsedS,r.state].join('/');
      if(!group.has(eventKey))group.set(eventKey,r);
    }
    if(sessions.size>1)throw Error('文件来自不同场次，请选择同一场的两台记录。');
    const devices=[...devicesByID].map(([id,group])=>segmentDevice(id,[...group.values()].sort(
      (a,b)=>a.elapsedS-b.elapsedS || a.receivedAt-b.receivedAt || (a.type==='pressure'?1:0)-(b.type==='pressure'?1:0)
    )));
    const consensus=[],comparisons=[];
    if(devices.length===2){
      const [a,b]=devices,used=new Set();
      for(const e of a.events){
        let match=null,best=Infinity;
        for(const f of b.events){
          if(used.has(f))continue;
          const ds=Math.abs(e.startAt-f.startAt),de=Math.abs(e.endAt-f.endAt);
          if(Math.max(ds,de)>rules.clockToleranceS || Math.min(e.endAt,f.endAt)<=Math.max(e.startAt,f.startAt))continue;
          if(ds+de<best){best=ds+de;match=f}
        }
        if(!match)continue;
        used.add(match);
        const agreement=e.direction===match.direction &&
          Math.abs(e.deltaM-match.deltaM)<=Math.max(.85,.25*Math.max(Math.abs(e.deltaM),Math.abs(match.deltaM)));
        const pair={deviceIDs:[a.id,b.id],startAt:Math.min(e.startAt,match.startAt),endAt:Math.max(e.endAt,match.endAt),agreement};
        comparisons.push(pair);
        if(agreement)consensus.push({...pair,direction:e.direction,deltaM:(e.deltaM+match.deltaM)/2});
      }
      if(comparisons.some(c=>!c.agreement))warnings.push('同一时间两台估计的方向或高度不一致。');
    }
    return {sessionID:rows.find(r=>r?.sessionID&&['pressure','pressureStatus'].includes(r.type))?.sessionID||null,devices,consensus,comparisons,warnings};
  }
  root.SpatialPressure=Object.freeze({analyze,rules});
  if(typeof module!=='undefined' && module.exports)module.exports=root.SpatialPressure;
})(globalThis);
