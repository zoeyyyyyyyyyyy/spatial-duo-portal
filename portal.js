const $=s=>document.querySelector(s);
const base='ll2-assets/';
const get=async path=>{const r=await fetch(base+path);if(!r.ok)throw Error(path);return r.json()};
const table=(heads,rows)=>'<div class="table"><table><thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const study=(title,body)=>'<details><summary>'+title+'</summary>'+body+'</details>';
const pic=(src,caption)=>'<figure><img loading="lazy" src="'+base+src+'" alt="'+caption+'"><figcaption>'+caption+'</figcaption></figure>';
const studies='studies/repeat-dec04/';
$('#findings').innerHTML=[
study('Sensor timing and mount calibration',table(['Replay measure','60° / 75 mm','30° / 130 mm'],[['First use of side depth','17.92 → 17.92 s','26.40 → 8.09 s'],['Side-depth updates','10 → 13','3 → 7'],['Median position error','26.7 → 60.2 m','24.2 → 50.3 m'],['Correct hall, old and new','0 / 28','0 / 15'],['Estimated camera angle','61.7° · 20 samples','27.8° · 3 samples']])+'<p>The apparent 356 mm separation in the nominal 75 mm rig fell to 350 mm after motion-based clock correction. On 16 identical later frames, changing the spatial alignment alone moved the median from 398 to 283 mm. The old recordings have no independently measured rig pose.</p>'),
study('Matching a first visit to the floor plan',table(['Cumulative input','60° / 75 mm','30° / 130 mm'],[['Primary depth, simplified projection','0 / 28 · 28.3 m','0 / 15 · 34.8 m'],['Pose compensation','0 / 28 · 42.0 m','0 / 15 · 24.1 m'],['0.4 m sampling threshold','0 / 28 · 60.2 m','0 / 15 · 24.1 m'],['Side depth','0 / 28 · 26.7 m','0 / 15 · 24.2 m'],['Free-space checks','3 / 28 · 52.8 m','7 / 15 · 40.7 m']])+'<p>Each cell shows correct-hall estimates and median distance to the offline reference. Six of seven hits on the 30° walk reused an observation. Neither walk sustained three independent hits. The reference was computed offline; positions were not surveyed.</p><p>F³Loc, UnLoc and SemRayLoc depth predictions also ran on 45 Zoe images. All three scored 0/15 and 0/28 using our shared whole-floor matcher.</p>'),
study('Recognizing the route on a return visit',pic('studies/revisit-matches.jpg','Corresponding features across two walks, checked against measured depth.')+table(['Query rig','First RGB-D confirmation','Difference from offline fit'],[['60° / 90 mm','No confirmation','—'],['60° / 110 mm','2 s','0.12 m'],['30° / 75 mm','8 s','0.16 m'],['30° / 90 mm','4 s','0.16 m'],['30° / 110 mm','2 s','0.04 m'],['30° / 130 mm','2 s','0.29 m'],['30° / 170 mm','2 s','0.24 m']])+'<p>The 60° / 75 mm walk supplied the reference gallery. On 11 independently RGB-D-verified queries, aViT retrieved the corresponding reference first in 8 cases and in the top three in 10.</p>'),
study('Geometry, competing positions and failure cases','<p>The 60° / 75 mm recording has a hand-drawn route. Mean distance to its nearest point was 17.15 m for corridor-only search, 4.11 m for walkable-area search, 6.64 m with unconstrained multi-height matching, 3.97 m with a 3 m correction limit, and 5.05 m with continuous two-branch adjustment. The sketch has no per-frame timestamps.</p>'+pic('shape-6075-0.jpg','Measured local geometry from the 60° / 75 mm walk.')+'<p>The two candidates diverged by about 8.4 m at 1.92 s. At 3.92 s a near-horizontal ray hit a white door or vertical surface. Treating every drawn fixture edge as an obstacle at the observed height penalized a plausible location. Lisa later supplied evidence against candidate B.</p><p>In a restricted two-branch comparison on 30° / 130 mm, 15 of 16 estimates fell in the reference hall, compared with 7 of 16 for its baseline. That test began with two hypotheses. The whole-floor experiment above used a much larger search space. Both used walks previously seen during development.</p>'),
study('Building a reusable scan library','<p>On the November 11 walking trial, local alignment reduced visual mismatch from 19.0 to 4.25 cm. A separate depth-storage test reduced one new batch from 554,721 to 446,116 bytes (19.6%). At this batch size the extra reference-map cost would break even after roughly 57 similar batches. Video storage was excluded.</p>'),
study('GPS and inertial tracking outdoors','<p>On November 29 we withheld the next GPS fix for approximately ten seconds in 34 disjoint outdoor windows. Holding the last known position gave a median discrepancy of 12.06 m; adding ARKit visual-inertial displacement reduced it to 3.46 m. The check used the next GPS fix as its reference. This recording contains fused poses; raw accelerometer and gyroscope streams were unavailable.</p>'),
study('What the cameras recognized',pic(studies+'vlm-six.jpg','Six source frames used for the VLM1, Qwen and YOLOE comparison.')+'<p>At 6.2 s, VLM1 and Qwen selected the wrong hall. YOLOE kept both candidates. OneCanvas located the directory on the right, but gave the same answer with neutral gray images. This test could not attribute its answer to the camera evidence.</p>'),
study('From the street to the entrance','<p>On November 29 the offline rule selected the south entrance at 450.91 s. The observed outer-door transition spans 448.25–449.75 s in video time. Reducing repeated visual observations from 312 to 301 preserved the decision time. The door identifier has no independent field label.</p>'+pic('studies/field-dec04/two-thresholds.jpg','Exterior and interior thresholds used to review crossing time.')+'<p>Both outdoor walks were free walks. The maps can show when a junction was proposed or withdrawn. Scoring a turn instruction requires a destination and a recorded intended route.</p>')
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
    rows.push([recordingLabel(id),angle?angle[5]+'°':archive[id]?.measured?Math.abs(archive[id].measured.Zoe.yaw-archive[id].measured.Lisa.yaw).toFixed(1)+'°':'—','+'+(archived?archived.gain_pct:rig.gain)+'%',
      error!=null && error!==''?error+' cm':'Unverified',
      archived?archived.supported_frames+' / '+archived.tested_frames:(rig.audit?.test??'—')]);
  }
  $('#scene-results').innerHTML=rows.length?'<h3>Results in this scene</h3>'+table(['Mount setting','Measured yaw gap','Added cells','Visual mismatch','Test frames¹'],rows)+'<p>¹ November 11 lists supported / tested frames. Later walks list held-out matched frames. Coverage depends on alignment and sampling. A dash means the measurement is unavailable.</p>':'';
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
    const response = await fetch('archive/catalog.json');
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
 if(a){replay.replaceChildren();if(a.model){frame.src='archive/viewer.html?model='+encodeURIComponent(a.model);const r=a.archive;
 $('#metrics').innerHTML=table(['Visual mismatch','Supported frames','Matched features'],[[r.error_cm?r.error_cm+' cm':'Unverified',r.supported_frames+' / '+r.tested_frames,r.matches]])+table(['Voxel width','Added occupied cells in displayed model'],Object.entries(a.coverage).map(([w,g])=>[Math.round(Number(w)*100)+' cm','+'+g+'%']))+(a.measured?table(['Phone','Observed yaw','Observed pitch','Moving frames'],Object.entries(a.measured).map(([device,m])=>[device,m.yaw+'°',m.pitch+'°',m.frames]))+'<p>Median camera orientation on moving keyframes, relative to local travel. Yaw gap compares the two phone medians.</p>':'')+'<p>Recomputed on the exhibited point samples. Grid size and registration affect apparent gain. Visual validation uses the archived held-out correspondences.</p>';
 }else{frame.removeAttribute('src');$('#metrics').innerHTML=table(['Depth keyframes','With usable rays','Accepted rays','Median rays per frame'],[[a.frames,a.usable,a.rays,a.median]])+'<p>Replayed the December pose-compensated depth filter on original keyframes. These counts measure available geometry. Floor-plan accuracy requires a separate location reference.</p>'}return}
 frame.src=base+'studies/cloud.html?run='+encodeURIComponent(key(k))+'&cloud='+encodeURIComponent(params.get('cloud')||'');
 const url=new URL(location.href);url.searchParams.set('run',k);history.replaceState(null,'',url);
 replay.replaceChildren();$('#metrics').textContent='Loading measurements…';
 try{
 const [rows,angles]=await Promise.all([get('results.json'),get('studies/ll2-angles.json')]);if(id!==revision)return;
 const row=rows.find(x=>String(x.mm)===key(k)), angle=angles.find(x=>x[0]===k);
 $('#metrics').innerHTML=row?table(['Recorded measure','Zoe','Lisa'],[['Walking speed',...row.speed.map(x=>x+' m/s')],['Depth keyframes',...row.frames],['Yaw relative to walking',angle[1]+'°',angle[2]+'°'],['Pitch',angle[3]+'°',angle[4]+'°']])+'<p>Additional occupied cells with two devices: '+row.gain+'%. Registration error can also increase this count.</p>':'Outdoor recording · GPS, camera, inertial motion and depth.';
 if(out){
 const audit=(await get('studies/field-dec04/review.json'))[k==='outdoor'?'11/27':'11/29'];if(id!==revision)return;
 $('#metrics').innerHTML=table(['Phone','Walking speed','Yaw','Pitch','Tracked walking time'],audit.phones.map(d=>[d.name,d.speed+' m/s',d.yaw+'°',d.pitch+'°',d.validSeconds+' s']));
 }else if(row.pose){
 $('#metrics').insertAdjacentHTML('beforeend',study('Sensor traces and registration evidence','<label>Signal <select id="signal"><option value="4">Walking speed (m/s)</option><option value="1">Pitch (degrees)</option><option value="2">Roll (degrees)</option><option value="3">Heading (degrees)</option></select></label><div id="trace"></div><p>Blue: Zoe. Orange: Lisa. Horizontal axis: recording time in seconds. Gaps indicate unavailable measurements.</p>'+(row.audit?'<p>Held-out visual mismatch: '+(row.audit.before??'—')+' → '+(row.audit.after??'—')+' cm. Matched test frames: '+(row.audit.test??0)+'.</p>':'')));
 const chart=()=>{const ch=Number($('#signal').value),points=row.pose.flat().filter(p=>Number.isFinite(p[ch]));if(!points.length){$('#trace').textContent='No samples.';return}
 const lo=Math.min(...points.map(p=>p[ch])),hi=Math.max(...points.map(p=>p[ch])),end=Math.max(...points.map(p=>p[0]));
 const paths=row.pose.map((series,i)=>{let path='',move=true;for(const p of series){if(!Number.isFinite(p[ch])){move=true;continue}path+=(move?'M':'L')+(45+620*p[0]/end).toFixed(1)+' '+(135-115*(p[ch]-lo)/(hi-lo||1)).toFixed(1);move=false}return '<path d="'+path+'" fill="none" stroke="'+['#0066dd','#bd6528'][i]+'" stroke-width="2"/>'});
 $('#trace').innerHTML='<svg viewBox="0 0 690 166" style="width:100%;max-height:240px" role="img" aria-label="Signal versus elapsed time"><text x="2" y="24">'+hi.toFixed(1)+'</text><text x="2" y="136">'+lo.toFixed(1)+'</text><text x="44" y="160">0 s</text><text x="628" y="160">'+end.toFixed(1)+' s</text>'+paths.join('')+'</svg>'};chart();$('#signal').onchange=chart;
 }
 if(row){
 const url=URL.createObjectURL(new Blob([JSON.stringify({recording:k,devices:['Zoe','Lisa'],nominalSpacingMm:Number(k.split('/')[1]),observedYawPitchAndGap:angle.slice(1),poseColumns:['seconds','pitchDegrees','rollDegrees','headingDegrees','speedMps'],pose:row.pose,speed:row.speed,depthFrames:row.frames,occupiedCellGainPercent:row.gain},null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='spatial-duo-'+key(k)+'.json';a.textContent='Download sensor measurements';$('#metrics').append(a);
 }
 if(!out&&!['60/75','30/130'].includes(k))return;
 const dataset=out?await get(k+'/version-comparison.json'):(await get('hall-replay.json')).runs[k];if(id!==revision)return;
 const duration=out?dataset.duration:dataset.frames.at(-1).t;
 replay.innerHTML='<h3>Location replay</h3><div class="legend"><label><input type="checkbox" checked id="old"> Earlier estimate</label><label><input type="checkbox" checked id="new"> Revised estimate</label></div><label class="range">Time <input id="scrub" type="range" min="0" max="'+duration+'" step="any"><output></output></label><svg class="map" role="img" aria-label="Floor plan with selected trajectory layers"></svg><div id="readout"></div>';
 const slider=$('#scrub');slider.value=duration;
 function draw(){
 const t=Number(slider.value),svg=$('.map');$('.range output').textContent=t.toFixed(2)+' s';
 svg.setAttribute('viewBox',out?'250 70 920 610':'240 40 1100 860');
 let markup='<image href="'+base+(out?'outdoor/fl1.jpg':'window-plan.jpg')+'" width="1700" height="'+(out?'1253':'1177')+'"/>';
 const lines=[];
 for(const kind of ['old','new']){
 const color=kind==='old'?'#ae5c2b':'#0066dd',label=kind==='old'?'Earlier':'Revised';
 const v=out?dataset.versions[kind]:null;
 const frames=out?v.positions.filter(p=>p.t<=t).map(p=>[p.x,p.y]):dataset.frames.filter(p=>p.t<=t).map(p=>p[kind==='old'?'old':'dual']).filter(Boolean);
 const last=frames.at(-1),entry=v?.entries.filter(e=>e.t<=t).at(-1),hint=v?.hints.filter(e=>e.t<=t).at(-1);
 if($('#'+kind).checked){
 if(frames.length)markup+='<polyline fill="none" stroke="'+color+'" stroke-width="4" points="'+frames.map(p=>p.join(',')).join(' ')+'"/><circle cx="'+last[0]+'" cy="'+last[1]+'" r="8" fill="'+color+'"/>';
 if(entry?.door&&dataset.doors[entry.door]){const [x,y]=dataset.doors[entry.door];markup+='<circle cx="'+x+'" cy="'+y+'" r="13" fill="none" stroke="'+color+'" stroke-width="4"/>'}
 if(hint?.state==='issue'&&Number.isFinite(hint.x))markup+='<circle cx="'+hint.x+'" cy="'+hint.y+'" r="'+((hint.radiusM||3)*dataset.mapPxPerM)+'" fill="'+color+'" opacity=".25"/>';
 }
 lines.push([label,out?(entry?.door?entry.door+' · '+entry.state:'Pending'):'Indoor start',last?last.map(Math.round).join(', ')+' px':'Pending',hint?(hint.state==='withdraw'?'Withdrawn':'Issued')+' at '+hint.t.toFixed(1)+' s':'No cue']);
 }
 svg.innerHTML=markup;$('#readout').innerHTML=table(['Version','Entrance','Map position','Junction cue'],lines);
 }
 draw();slider.oninput=draw;$('#old').onchange=draw;$('#new').onchange=draw;
 }catch{if(id===revision)$('#metrics').textContent='Recording data could not load. Refresh to retry.'}
}
picker.onchange=change;window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===frame.contentWindow&&e.data?.topic==='spatial-cloud-height')frame.style.height=Math.max(320,Math.min(1300,e.data.height))+'px'});initialize();
