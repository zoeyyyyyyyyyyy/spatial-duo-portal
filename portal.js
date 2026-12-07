import {mountReplay} from './replay.js?v=perimeter1';
import {compare,delta,bars,stats,timeline,chip} from './viz.js?v=20261205j';
const $=s=>document.querySelector(s);
const base='ll2-assets/';
const get=async path=>{const r=await fetch(base+path);if(!r.ok)throw Error(path);return r.json()};
const table=(heads,rows)=>'<div class="table"><table><thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const pic=(src,caption)=>'<figure><img loading="lazy" src="'+base+src+'" alt="'+caption+'"><figcaption>'+caption+'</figcaption></figure>';
const studies='studies/repeat-dec04/';
const study=(title,tag,body)=>'<details><summary><span class="sum-t">'+title+'</span>'+tag+'</summary><div class="study">'+body+'</div></details>';
const hits=(h,n)=>({v:h/n,text:h+' / '+n,tone:h?'':'bad'});
const m=v=>({v,text:v.toFixed(1)+' m'});
$('#findings').innerHTML=[
study('Sensor timing and mount calibration',chip('Side depth 18.3 s sooner, error doubled','warn'),
  '<div class="table viz"><table><thead><tr><th>Replay measure</th><th>60° / 75 mm</th><th>30° / 130 mm</th></tr></thead><tbody>'
  +'<tr><th scope="row">First use of side depth<span class="dir">earlier is better</span></th><td>'+delta(17.92,17.92,{unit:'s',digits:2})+'</td><td>'+delta(26.40,8.09,{unit:'s',digits:2})+'</td></tr>'
  +'<tr><th scope="row">Side-depth updates<span class="dir">more is better</span></th><td>'+delta(10,13,{better:'high',digits:0})+'</td><td>'+delta(3,7,{better:'high',digits:0})+'</td></tr>'
  +'<tr><th scope="row">Median position error<span class="dir">lower is better</span></th><td>'+delta(26.7,60.2,{unit:'m'})+'</td><td>'+delta(24.2,50.3,{unit:'m'})+'</td></tr>'
  +'<tr><th scope="row">Correct hall, old and new</th><td>'+chip('0 / 28','bad')+'</td><td>'+chip('0 / 15','bad')+'</td></tr>'
  +'<tr><th scope="row">Estimated camera angle</th><td>61.7° · 20 samples</td><td>27.8° · 3 samples</td></tr>'
  +'</tbody></table></div><p>The apparent 356 mm separation in the nominal 75 mm rig fell to 350 mm after motion-based clock correction. On 16 identical later frames, changing the spatial alignment alone moved the median from 398 to 283 mm. The old recordings have no independently measured rig pose.</p>'),
study('Matching a first visit to the floor plan',chip('Best: free-space checks, 7 / 15','ok'),
  compare([{label:'Cumulative input'},{label:'60° / 75 mm · correct hall',better:'high'},{label:'median distance',better:'low'},{label:'30° / 130 mm · correct hall',better:'high'},{label:'median distance',better:'low'}],[
    ['Primary depth, simplified projection',hits(0,28),m(28.3),hits(0,15),m(34.8)],
    ['+ Pose compensation',hits(0,28),m(42.0),hits(0,15),m(24.1)],
    ['+ 0.4 m sampling threshold',hits(0,28),m(60.2),hits(0,15),m(24.1)],
    ['+ Side depth',hits(0,28),m(26.7),hits(0,15),m(24.2)],
    ['+ Free-space checks',hits(3,28),m(52.8),hits(7,15),m(40.7)]
  ],{caption:'Each step adds to the one above. Distance is the median to the offline reference.'})
  +'<p>Six of seven hits on the 30° walk reused an observation. Neither walk sustained three independent hits. The reference was computed offline; positions were not surveyed.</p><p>F³Loc, UnLoc and SemRayLoc depth predictions also ran on 45 Zoe images. All three scored 0/15 and 0/28 using our shared whole-floor matcher.</p>'),
study('Recognizing the route on a return visit',chip('6 of 7 walks recognized','ok'),
  compare([{label:'Query rig'},{label:'First RGB-D confirmation',better:'low',fmt:v=>v+' s'},{label:'Difference from offline fit',better:'low',fmt:v=>v.toFixed(2)+' m'}],[
    ['60° / 90 mm',{text:'Never confirmed',tone:'bad'},null],
    ['60° / 110 mm',2,.12],['30° / 75 mm',8,.16],['30° / 90 mm',4,.16],['30° / 110 mm',2,.04],['30° / 130 mm',2,.29],['30° / 170 mm',2,.24]
  ],{naText:'—'})
  +pic('studies/revisit-matches.jpg','Corresponding features across two walks, checked against measured depth.')
  +'<p>The 60° / 75 mm walk supplied the reference gallery. On 11 independently RGB-D-verified queries, aViT retrieved the corresponding reference first in 8 cases and in the top three in 10.</p>'),
study('Geometry, competing positions and failure cases',chip('Best: 3 m correction limit, 3.97 m','ok'),
  bars([['Corridor-only search',17.15],['Walkable-area search',4.11],['Unconstrained multi-height',6.64],['3 m correction limit',3.97],['Two-branch adjustment',5.05]],{unit:'m',caption:'60° / 75 mm walk · mean distance to the nearest point of the hand-drawn route. Lower is better. The sketch has no per-frame timestamps.'})
  +pic('shape-6075-0.jpg','Measured local geometry from the 60° / 75 mm walk.')
  +'<p>The two candidates diverged by about 8.4 m at 1.92 s. At 3.92 s a near-horizontal ray hit a white door or vertical surface. Treating every drawn fixture edge as an obstacle at the observed height penalized a plausible location. Lisa later supplied evidence against candidate B.</p>'
  +bars([['Two-branch comparison',15/16,'15 / 16'],['Baseline',7/16,'7 / 16']],{better:'high',caption:'30° / 130 mm · estimates inside the reference hall. This test began with two hypotheses; the whole-floor experiment above used a much larger search space. Both used walks seen during development.'})),
study('Building a reusable scan library',chip('Mismatch −78%','ok'),
  stats([{label:'Visual mismatch after local alignment',a:19.0,b:4.25,unit:'cm'},{label:'Stored bytes for one new depth batch',a:554721,b:446116,unit:'bytes',digits:0,note:'Break-even after about 57 similar batches'}])
  +'<p>November 11 walking trial. The storage test excluded video.</p>'),
study('GPS and inertial tracking outdoors',chip('12.06 → 3.46 m','ok'),
  bars([['Hold last GPS position',12.06],['+ ARKit visual-inertial motion',3.46]],{unit:'m',caption:'Median discrepancy at the next GPS fix, 34 ten-second windows on November 29. Lower is better.'})
  +'<p>The check used the next GPS fix as its reference. This recording contains fused poses; raw accelerometer and gyroscope streams were unavailable.</p>'),
study('What the cameras recognized',chip('No model attributable','bad'),
  '<div class="verdicts">'+[['VLM1','Selected the wrong hall','bad'],['Qwen','Selected the wrong hall','bad'],['YOLOE','Kept both candidates','warn'],['OneCanvas','Found the directory, but answered the same with gray images','warn']].map(([n,t,tone])=>'<div class="verdict '+tone+'"><b>'+n+'</b><span>'+t+'</span></div>').join('')+'</div>'
  +pic(studies+'vlm-six.jpg','Six source frames used for the VLM1, Qwen and YOLOE comparison at 6.2 s.')
  +'<p>This test could not attribute any answer to the camera evidence.</p>'),
study('From the street to the entrance',chip('Door found 1.2–2.7 s after crossing','ok'),
  timeline({from:447,to:452,spans:[{a:448.25,b:449.75,label:'Outer door on video',tone:'ref'}],points:[{t:450.91,label:'System selects south entrance',tone:'blue'}],caption:'November 29 · seconds of video time. Reducing repeated visual observations from 312 to 301 kept the same decision time.'})
  +'<p>The door identifier has no independent field label.</p>'+pic('studies/field-dec04/two-thresholds.jpg','Exterior and interior thresholds used to review crossing time.')
  +'<p>Both outdoor walks were free walks. The maps can show when a junction was proposed or withdrawn. Scoring a turn instruction requires a destination and a recorded intended route.</p>')
].join('');
const picker=$('#run'),frame=$('#cloud'),replay=$('#replay'),params=new URLSearchParams(location.search);
const runs=['30/75','30/90','30/110','30/130','30/170','60/75','60/90','60/110','outdoor','outdoor-20261129'];
const name=k=>k==='outdoor'?'November 27 · Outside to FL1':k==='outdoor-20261129'?'November 29 · Building perimeter to FL1':'LL2 · '+k.replace('/','° / ')+' mm';
let archive={}, rigRows=[], measuredAngles=[];
const categories=['Scene 01 · LL2','Scene 02','Scene 03','Outdoor → FL1','Scene unassigned'];
const groups=[runs.slice(0,8),[],[],runs.slice(8),[]];
const collection = $('#collection');
function recordingLabel(id) {
  const item=archive[id];
  if(item?.model) return item.label.replace(/Nov 11 · (Scene [0-9]+ · )?/, '')+' · '+item.spacingMm+' mm';
  return item?.label || name(id).replace('LL2 · ','');
}
function sceneResults() {
  const rows=[];
  for(const id of groups[Number(collection.value)]) {
    const archived=archive[id]?.archive;
    const rig=rigRows.find(r=>String(r.mm)===key(id));
    if(!archived && !rig) continue;
    const angle=measuredAngles.find(a=>a[0]===id);
    const error=archived?archived.error_cm:rig.audit?.after;
    const gain=Number(archived?archived.gain_pct:rig.gain), err=error!=null&&error!==''?Number(error):null;
    rows.push([recordingLabel(id),angle?angle[5]+'°':archive[id]?.measured?Math.abs(archive[id].measured.Zoe.yaw-archive[id].measured.Lisa.yaw).toFixed(1)+'°':'—',
      {v:gain,text:'+'+gain+'%'},
      err!=null?{v:err,text:err+' cm'}:null,
      archived?archived.supported_frames+' / '+archived.tested_frames:(rig.audit?.test??'—')]);
  }
  $('#scene-results').innerHTML=rows.length?'<span class="kicker">Compare mounts</span><h3>Results in this scene</h3>'+compare([{label:'Mount setting'},{label:'Measured yaw gap',bar:false},{label:'Added cells',better:'high'},{label:'Visual mismatch',better:'low'},{label:'Test frames¹',bar:false}],rows,{naText:'Unverified'})+'<p>The best mount is the one that adds cells without raising mismatch: extra cells can also come from misaligned, duplicated surfaces. ¹ November 11 lists supported / tested frames. Later walks list held-out matched frames.</p>':'';
  if (Number(collection.value) === 0) {
    $('#scene-results').insertAdjacentHTML('beforeend', '<h3>Using earlier walks as a reference</h3><p>A return-visit test used the 60° / 75 mm recording as a reference and confirmed cross-walk RGB-D matches on 6 of 7 other walks. The three 165 mm pitch scans now belong to this same scene. Their cross-walk alignment is still unverified. For a multi-walk reference, register overlapping landmarks, verify them on separate frames, and hold out the entire walk being localized.</p>');
  }
}
function loadGroup(index, preferred) {
  collection.value = String(index);
  picker.replaceChildren(...groups[index].map(k => new Option(recordingLabel(k), k)));
  if (groups[index].includes(preferred)) picker.value = preferred;
  sceneResults();
  change();
}
async function initialize() {
  try {
    const response = await fetch('archive/catalog.json?v=20261205j');
    archive = await response.json();
  } catch { /* The two built-in collections remain available offline. */ }
  for (const [id,record] of Object.entries(archive)) {
    const group = record.scene ? Number(record.scene)-1 : 4;
    groups[group].push(id);
  }
  try { [rigRows,measuredAngles]=await Promise.all([get('results.json'),get('studies/ll2-angles.json')]); } catch {}
  categories.forEach((label,i) => {
    if (groups[i].length) collection.add(new Option(label + ' · ' + groups[i].length, String(i)));
  });
  collection.onchange = () => loadGroup(Number(collection.value));
  for (const [selector, step] of [['#previous',-1],['#next',1]]) {
    $(selector).onclick = () => { picker.selectedIndex += step; change(); };
  }
  const wanted = params.get('run') || '30/130';
  loadGroup(Math.max(0,groups.findIndex(group => group.includes(wanted))),wanted);
}
let revision=0;
const key=k=>k.startsWith('outdoor')?k:String(Number(k.split('/')[1])+(k.startsWith('30/')?3000:0));
async function change(){
 $('#counter').textContent = (picker.selectedIndex+1)+' / '+picker.options.length;
 $('#previous').disabled = picker.selectedIndex===0;
 $('#next').disabled = picker.selectedIndex===picker.options.length-1;
 const id=++revision,k=picker.value,out=k.startsWith('outdoor');
 const uri=new URL(location.href);uri.searchParams.set('run',k);history.replaceState(null,'',uri);
 const a=archive[k];frame.hidden=Boolean(a&&!a.model);frame.style.height=a?.model?'780px':'550px';
 if(a){replay.replaceChildren();if(a.model){frame.src='archive/viewer.html?v=20261205j&model='+encodeURIComponent(a.model);const r=a.archive;
 $('#metrics').innerHTML=table(['Visual mismatch','Supported frames','Matched features'],[[r.error_cm?r.error_cm+' cm':'Unverified',r.supported_frames+' / '+r.tested_frames,r.matches]])+table(['Voxel width','Added occupied cells in displayed model'],Object.entries(a.coverage).map(([w,g])=>[Math.round(Number(w)*100)+' cm','+'+g+'%']))+(a.measured?table(['Phone','Observed yaw','Observed pitch','Moving frames'],Object.entries(a.measured).map(([device,m])=>[device,m.yaw+'°',m.pitch+'°',m.frames]))+'<p>Median camera orientation on moving keyframes, relative to local travel. Yaw gap compares the two phone medians.</p>':'')+'<p>Recomputed on the exhibited point samples. Grid size and registration affect apparent gain. Visual validation uses the archived held-out correspondences.</p>';
 }else{frame.removeAttribute('src');$('#metrics').innerHTML=table(['Depth keyframes','With usable rays','Accepted rays','Median rays per frame'],[[a.frames,a.usable,a.rays,a.median]])+'<p>Replayed the December pose-compensated depth filter on original keyframes. These counts measure available geometry. Floor-plan accuracy requires a separate location reference.</p>'}return}
 frame.src=base+'studies/cloud.html?v=20261205j&run='+encodeURIComponent(key(k))+'&cloud='+encodeURIComponent(params.get('cloud')||'');
 const url=new URL(location.href);url.searchParams.set('run',k);history.replaceState(null,'',url);
 replay.replaceChildren();$('#metrics').textContent='Loading measurements…';
 try{
 const [rows,angles]=await Promise.all([get('results.json'),get('studies/ll2-angles.json')]);if(id!==revision)return;
 const row=rows.find(x=>String(x.mm)===key(k)), angle=angles.find(x=>x[0]===k);
 $('#metrics').innerHTML=row?table(['Recorded measure','<i class="dev zoe"></i>Zoe','<i class="dev lisa"></i>Lisa'],[['Walking speed',...row.speed.map(x=>x+' m/s')],['Depth keyframes',...row.frames],['Yaw relative to walking',angle[1]+'°',angle[2]+'°'],['Pitch',angle[3]+'°',angle[4]+'°']])+'<p>Additional occupied cells with two devices: '+row.gain+'%. Registration error can also increase this count.</p>':'Outdoor recording · GPS, camera, inertial motion and depth.';
 if(out){
 const audit=(await get('studies/field-dec04/review.json'))[k==='outdoor'?'11/27':'11/29'];if(id!==revision)return;
 $('#metrics').innerHTML=table(['Phone','Walking speed','Yaw','Pitch','Tracked walking time'],audit.phones.map(d=>[d.name,d.speed+' m/s',d.yaw+'°',d.pitch+'°',d.validSeconds+' s']));
 }else if(row.pose){
 $('#metrics').insertAdjacentHTML('beforeend',study('Sensor traces and registration evidence','','<label>Signal <select id="signal"><option value="4">Walking speed (m/s)</option><option value="1">Pitch (degrees)</option><option value="2">Roll (degrees)</option><option value="3">Heading (degrees)</option></select></label><div id="trace"></div><p><i class="dev zoe"></i>Zoe <i class="dev lisa"></i>Lisa · Horizontal axis: recording time in seconds. Gaps indicate unavailable measurements.</p>'+(row.audit?'<p>Held-out visual mismatch: '+(row.audit.before??'—')+' → '+(row.audit.after??'—')+' cm. Matched test frames: '+(row.audit.test??0)+'.</p>':'')));
 const chart=()=>{const ch=Number($('#signal').value),points=row.pose.flat().filter(p=>Number.isFinite(p[ch]));if(!points.length){$('#trace').textContent='No samples.';return}
 const lo=Math.min(...points.map(p=>p[ch])),hi=Math.max(...points.map(p=>p[ch])),end=Math.max(...points.map(p=>p[0]));
 const paths=row.pose.map((series,i)=>{let path='',move=true;for(const p of series){if(!Number.isFinite(p[ch])){move=true;continue}path+=(move?'M':'L')+(45+620*p[0]/end).toFixed(1)+' '+(135-115*(p[ch]-lo)/(hi-lo||1)).toFixed(1);move=false}return '<path d="'+path+'" fill="none" style="stroke:'+['var(--zoe)','var(--lisa)'][i]+'" stroke-width="2"/>'});
 $('#trace').innerHTML='<svg viewBox="0 0 690 166" style="width:100%;max-height:240px" role="img" aria-label="Signal versus elapsed time"><text x="2" y="24">'+hi.toFixed(1)+'</text><text x="2" y="136">'+lo.toFixed(1)+'</text><text x="44" y="160">0 s</text><text x="628" y="160">'+end.toFixed(1)+' s</text>'+paths.join('')+'</svg>'};chart();$('#signal').onchange=chart;
 }
 if(row){
 const url=URL.createObjectURL(new Blob([JSON.stringify({recording:k,devices:['Phone A','Phone B'],nominalSpacingMm:Number(k.split('/')[1]),observedYawPitchAndGap:angle.slice(1),poseColumns:['seconds','pitchDegrees','rollDegrees','headingDegrees','speedMps'],pose:row.pose,speed:row.speed,depthFrames:row.frames,occupiedCellGainPercent:row.gain},null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='spatial-duo-'+key(k)+'.json';a.textContent='Download sensor measurements';$('#metrics').append(a);
 }
 if(!out&&!['60/75','30/130'].includes(k))return;
 const dataset=out?await get(k+'/version-comparison.json'):(await get('hall-replay.json')).runs[k];if(id!==revision)return;
 const gps=k==='outdoor-20261129'?await get(k+'/perimeter-gps.json'):null;
 if(id!==revision)return;
 mountReplay(replay,{out,dataset,base,gps});
 }catch{if(id===revision)$('#metrics').textContent='Recording data could not load. Refresh to retry.'}
}
picker.onchange=change;window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===frame.contentWindow&&e.data?.topic==='spatial-cloud-height')frame.style.height=Math.max(320,Math.min(1300,e.data.height))+'px'});initialize();
