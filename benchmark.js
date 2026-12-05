const cards = [...document.querySelectorAll('#progress .question')];
const assets = ['results.json','outdoor-20261129/scores.json','studies/algorithm-results.json'];
const status = document.createElement('small');
document.querySelector('#progress h2').after(status);
const panels = cards.map(card => {
  const el = document.createElement('div');
  el.className = 'benchpanel';
  card.querySelector('.rqfoot').before(el);
  return el;
});
function chart(panel,title,rows,caption) {
  const heading = document.createElement('h4');
  heading.textContent = title;
  const nodes = rows.map(([name,ratio,value]) => {
    const row = document.createElement('div');
    row.className = 'benchrow';
    const label = document.createElement('span'), track = document.createElement('span'), bar = document.createElement('i'), text = document.createElement('strong');
    label.textContent = name;
    bar.style.width = Math.min(100,Math.max(0,ratio*100))+'%';
    track.append(bar);
    text.textContent = value;
    row.append(label,track,text);
    return row;
  });
  const note = document.createElement('small');
  note.textContent = caption;
  panel.replaceChildren(heading,...nodes,note);
}
async function refresh() {
  try {
    const [rig,scores,study] = await Promise.all(assets.map(async path => {
      const response = await fetch('ll2-assets/'+path,{cache:'no-cache'});
      if (!response.ok) throw Error();
      return response.json();
    }));
    const verified = rig.filter(row => Number.isFinite(row.audit?.after));
    chart(panels[0],'Held-out alignment error',verified.slice().sort((a,b)=>a.audit.after-b.audit.after).map(r=>[(r.mm>3000?'30°':'60°')+' / '+(r.mm%3000)+' mm',r.audit.after/Math.max(...verified.map(x=>x.audit.after)),r.audit.after+' cm']),verified.length+' of '+rig.length+' mounts have a held-out measurement. Shorter bars indicate closer alignment.');
    const e=scores.entrance;
    chart(panels[1],'Entrance timing on the November 29 walk',[
      ['GPS baseline',e.estimates.baseline.videoS/500,e.estimates.baseline.videoS.toFixed(1)+' s'],
      ['Observed outer door',e.observedOuterVideoS[0]/500,e.observedOuterVideoS.map(x=>x.toFixed(1)).join('–')+' s'],
      ['Fused confirmation',e.estimates.confirmation.videoS/500,e.estimates.confirmation.videoS.toFixed(1)+' s']
    ],'Seconds from recording start. The GPS baseline triggered outdoors. Video provides an independent crossing interval.');
    const windows = study.revisit.windows.dense;
    chart(panels[2],'How much did extra reference walks help?',Object.entries(windows).map(([n,r])=>[n+' reference '+(n==='1'?'walk':'walks'),r.confirmed/r.windows,r.confirmed+' / '+r.windows]),'Confirmed replay windows across five held-out walks. Three windows per walk. Place recognition alone does not establish turn accuracy.');
    status.textContent='Benchmark data checked '+new Date().toLocaleTimeString('en-US')+' · Refreshes every minute while open';
  } catch {status.textContent='Benchmark refresh unavailable · Showing the last available evidence';}
}
refresh();
setInterval(()=>{if(!document.hidden)refresh()},60000);
