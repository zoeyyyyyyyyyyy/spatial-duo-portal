const assets = new URL('.', import.meta.url);
const query = new URLSearchParams(location.search);
function fetchReplay(file) {return fetch(new URL(file, assets)).then(response => {
  if (!response.ok) throw new Error('Facade replay unavailable');
  return response.json();
});}
const payload=Promise.all([fetchReplay('results-bearing.json'),fetchReplay('results.json')]);
const time = s => Number.isFinite(s) ? s.toFixed(1) + ' s' : '未达到';
const nameOfBank = bank => bank ? (bank.shafts.length === 3 ? '三联井' : bank.shafts.length+' 联井') : '未确认';
function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function table(headings, rows) {
  const box = node('div', null, 'ar-scroll'), t=node('table'), header=t.createTHead().insertRow(), body=t.createTBody();
  headings.forEach(label=>{const th=node('th',label);th.scope='col';header.append(th);});
  rows.forEach(items=>{const row=body.insertRow();items.forEach(item=>{row.insertCell().textContent=item;});});
  box.append(t);return box;
}
function titleAndText(el, heading, body) {
  el.append(node('strong',heading),node('span',body));return el;
}
function drawPlan(el, banks, state) {
  const svg=el.querySelector('svg'), NS='http://www.w3.org/2000/svg';
  const mark=(kind,attrs)=>{const s=document.createElementNS(NS,kind);Object.entries(attrs).forEach(([k,v])=>s.setAttribute(k,v));svg.append(s);return s;};
  svg.replaceChildren();
  const applied = state?.bankID;
  const proposed = state?.proposedBankID;
  const bank = banks[applied || proposed];
  const active = bank ? [bank] : Object.values(banks);
  const coords=active.flatMap(b=>b.shafts);
  const xx=coords.map(p=>p[0]),yy=coords.map(p=>p[1]);
  const multiple=!bank;
  const left=Math.min(...xx)-(multiple?70:49), top=Math.min(...yy)-(multiple?55:30);
  const width=Math.max(...xx)-Math.min(...xx)+(multiple?140:98),height=Math.max(...yy)-Math.min(...yy)+(multiple?110:60);
  svg.setAttribute('viewBox',[left,top,width,height].join(' '));
  mark('image',{href:'ll2-assets/window-plan.jpg',width:1700,height:1177});
  active.forEach(b=>{
    const ink=applied?'#00735f':proposed?'#a65622':'#536975';
    for(const [x,y] of b.shafts) mark('circle',{cx:x,cy:y,r:multiple?5:2.6,fill:'white',stroke:ink,'stroke-width':multiple?2.4:1.45});
    const p=b.center,n=b.approachSide?.normalPx;
    if(!multiple&&Array.isArray(n)){
      const end=[p[0]+n[0]*18,p[1]+n[1]*18],perp=[-n[1],n[0]];
      mark('path',{d:'M '+p.join(' ')+' L '+end.join(' ')+' m '+(-4*n[0]+2*perp[0])+' '+(-4*n[1]+2*perp[1])+' L '+end.join(' ')+' l '+(-4*n[0]-2*perp[0])+' '+(-4*n[1]-2*perp[1]),fill:'none',stroke:'#235e80','stroke-width':1.5});
    }
  });
  el.querySelector('figcaption').textContent = bank ? (applied?'已确认的门组':'暂定门组')+' · 圆点标出图纸井道中心。蓝箭头指向图纸推断的入口侧。' : '两组井道都在候选图层中。此刻系统尚未选定门组。';
}
export async function mountFacades(root, key) {
  const [dense,sparse]=await payload;
  if(!root.isConnected)return;
  function render(useDense, atSecond) {
    const data=useDense?dense:sparse;
    const run=data.runs[key], banks=data.banks;
    if(!run?.frames?.length||!banks)throw new Error('Missing room replay');
    const evidence=run.evidence||[];
    root.innerHTML='<h2>跨帧辨认一排门</h2><p class="fc-lead"></p><div class="fc-tallies"></div><div class="rel-tools"><label>回放 <input type="range" min="0" step="1" aria-label="门组回放时刻"><output></output></label></div><p class="fc-moment"></p><div class="fc-grid"><figure class="fc-plan"><svg role="img" aria-label="此刻的楼层图门组候选"></svg><figcaption></figcaption></figure><div class="fc-inputs"></div></div><h3>关键帧</h3><div class="rel-examples fc-cases"></div><div class="fc-shot"></div><details class="fc-method"><summary>查看对照实验和判断依据</summary></details>';
    const find=s=>root.querySelector(s);
    const picker=node('select');picker.setAttribute('aria-label','门组识别方法');
    for(const [value,text] of [['dense','深度关键帧 + 视频复核'],['sparse','仅稀疏 RGB-D 关键帧']]){
      const option=node('option',text);option.value=value;picker.append(option);
    }
    picker.value=useDense?'dense':'sparse';
    const field=node('label','识别方法 ');field.append(picker);find('.rel-tools').prepend(field);
    const stable=run.stableCorrectBankS, first=run.firstCorrectBankS;
    find('.fc-lead').textContent = Number.isFinite(stable)?'从 '+time(stable)+' 起，门组选择持续正确。':Number.isFinite(first)?'在 '+time(first)+' 首次确认正确门组。录像剩余的独立观测不足以验证持续定位。':Number.isFinite(run.firstProposedS)?time(run.firstProposedS)+' 首次把正确的三联井列为候选，余下画面未达到现场确认条件。':'本场的观测未能凑齐可核实的三门排列。';
    const tallies=find('.fc-tallies');
    for(const [label,s] of [['首次核对上三扇实物门',run.firstThreeS],['首次确认正确门组',first],['连续三个时刻判对朝向',run.stableCorrectHeadingS]]){
      tallies.append(titleAndText(node('div'),time(s),label));
    }
    const slider=find('input[type=range]');slider.max=run.frames.length-1;
    const near=t=>run.frames.reduce((best,row,i)=>Math.abs(row.t-t)<Math.abs(run.frames[best].t-t)?i:best,0);
    const shot=find('.fc-shot'), ebuttons=evidence.map((ev,i)=>{
      const b=node('button',time(ev.t)+' · '+ev.title);b.type='button';b.onclick=()=>{slider.value=near(ev.t);draw(i);};find('.fc-cases').append(b);return b;
    });
    function draw(explicit) {
      const row=run.frames[Number(slider.value)], state=row.consensus||{};
      find('output').textContent=time(row.t);
      const status=state.bankID?'已采用 '+nameOfBank(banks[state.bankID]):state.proposedBankID?'候选为 '+nameOfBank(banks[state.proposedBankID])+'，等待确认':'仍在查找门组';
      find('.fc-moment').textContent=status+'。'+(Number.isFinite(state.headingDeg)?(state.headingDevice||state.device||'')+' 镜头在图上的朝向 '+Math.round((state.headingDeg%360+360)%360)+'°。':'尚无已确认的镜头朝向。');
      drawPlan(find('.fc-plan'),banks,state);
      const inputs=find('.fc-inputs');
      const devices=Object.entries(row.devices||{}).filter(([,d])=>d && d.sourceS!=null);
      inputs.replaceChildren(table(['设备','最近画面','本帧检测点','三门事后核对'], devices.map(([n,d])=>[n,time(d.sourceS),d.marks??0,d.verifiedMembers?'三扇吻合':'未核实'])),node('p','检测点可能来自同一扇门，也可能是相似物体。使用独立标注的实物位置核对三门，标注不参与搜索。','ar-note'));
      const strongest=devices.map(([dev,d])=>({dev,c:d.candidates?.[0]})).filter(x=>x.c?.gapsM?.length).sort((a,b)=>b.c.gapsM.length-a.c.gapsM.length)[0];
      if(strongest){
        const format=arr=>arr.map(x=>Number.isFinite(x)?x.toFixed(2):'—').join(' / ')+' m';
        const c=strongest.c;
        inputs.append(node('p',strongest.dev+' 的首选排列，实测间距 '+format(c.gapsM)+(c.planGapsM?.length?'，图上对应间距 '+format(c.planGapsM):'')+'。'));
        const d=row.devices[strongest.dev];
        if(c.trackIDs?.length===3){
          const poses=(d.candidates||[]).filter(v=>v.bankID===c.bankID&&v.trackIDs?.length===3);
          const alternatives=[];
          for(const p of poses){
            if(alternatives.every(v=>Math.abs((((v.rotationDeg-p.rotationDeg)%360)+540)%360-180)>35))alternatives.push(p);
          }
          const side={front:'面向图纸入口侧',back:'落在图纸背侧',unknown:'侧向不明'};
          if(alternatives.length)inputs.append(node('p','把这排门放到楼层图上有 '+alternatives.length+' 个旋转解释：'+alternatives.slice(0,2).map(p=>Math.round(p.rotationDeg)+'°（'+(side[p.sideStatus]||'侧向不明')+'）').join('、')+'。旋转角用于对齐整排门。','ar-note'));
          const front=alternatives.find(p=>p.sideStatus==='front'&&Number.isFinite(p.cameraHeadingDeg));
          if(front && Number.isFinite(d.expectedHeadingDeg)){
            const angle=a=>((a%360)+360)%360;
            const err=Math.abs(angle(front.cameraHeadingDeg-d.expectedHeadingDeg+180)-180);
            inputs.append(node('p','入口侧解释预测 '+strongest.dev+' 镜头方向 '+angle(front.cameraHeadingDeg).toFixed(1)+'°，与离线参考 '+angle(d.expectedHeadingDeg).toFixed(1)+'° 相差 '+err.toFixed(1)+'°。'+(Number.isFinite(d.headingDeg)?'本帧已通过方向确认。':'这个角度尚未用于现场提示。'),'ar-note'));
          }
        }
      }
      const i=Number.isInteger(explicit)?explicit:evidence.findIndex(e=>near(e.t)===Number(slider.value));
      ebuttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
      shot.replaceChildren();
      const ev=evidence[i];
      if(!ev){shot.append(node('p','选择一个关键帧，可以核对算法在当时的取样。','ar-note'));return;}
      shot.append(node('p',ev.detail));
      const link=node('a');link.href=new URL(ev.image,assets).href;link.target='_blank';link.rel='noopener';
      const img=node('img');img.loading='lazy';img.alt=ev.title;img.src=link.href;link.append(img);shot.append(link);
    }
    const detail=find('.fc-method');
    const versions=[['稀疏 RGB-D',sparse.runs[key]],['增加视频复核',dense.runs[key]]];
    detail.append(table(['同场同一时钟','三门首次成组','确认正确门组','持续正确朝向'],versions.map(([label,v])=>[label,time(v.firstThreeS),time(v.firstCorrectBankS),time(v.stableCorrectHeadingS)])));
    detail.append(node('p','视频复核会在短时间内保留较密的相机画面。深度首次量到某扇门后，系统回查过去是否换个角度也见过它。确认时间取证据备齐的时刻。'));
    detail.append(node('p','每部手机在自己的坐标系内跟踪重复的门面标记，再把不同成员的顺序、间距和可见侧与图纸比较。当前 LL2 图层含两组井道：一组两联、一组三联。门组坐标标记的是设施；手机的精确坐标仍需要另外校准。'));
    const base=run.baseline || {};
    if(base.terminalMesh)detail.append(table(['对照 · 最终累计网格','配到几扇','独立确认的门组'],Object.entries(base.terminalMesh).filter(([,v])=>v).map(([dev,v])=>[dev,v.matched??'—',nameOfBank(banks[v.selectedBankID])])));
    if(base.oldCompared)detail.append(node('p','上一版本 1.11 的大厅首选'+(Number.isFinite(base.oldFirstHallS)?'在 '+time(base.oldFirstHallS)+' 首次选对。':'未选对。')+'持续同时判对大厅与朝向：'+time(base.oldFirstStableJointS)+'。'));
    else detail.append(node('p','本场没有 1.11 的逐秒回放。上表保留了当时用完整网格得到的对照。','ar-note'));
    const controls=Object.entries(run.controls||{}), names={'one-frame':'每帧独立','two-members':'最多保留两扇','no-side':'去掉开门侧约束','no-video':'去掉高频视频复核'};
    if(controls.length)detail.append(table(['逐两秒对照','首次形成正确候选','现场规则首次确认','持续判对朝向'],controls.map(([k,v])=>[names[k]||k,time(v.firstProposedS),time(v.firstCorrectBankS),time(v.stableCorrectHeadingS)])));
    detail.append(node('p','时间按回放输出时刻计算。两秒刻度之后才采到的帧，要等到下一个输出时刻才可使用。方向角使用楼层图坐标和与本场对应的离线配准参考。','ar-note'));
    const at=query.get('at');
    const target=atSecond??(query.get('panel')==='facades'&&query.get('run')===key&&at!==null&&Number.isFinite(Number(at))?Number(at):null);
    const focus=first??run.firstProposedS;
    const proof=evidence.findIndex(e=>e.image.includes('rgb-check'));
    const main=useDense&&proof>=0?proof:evidence.findIndex(e=>Number.isFinite(focus)&&Math.abs(e.t-focus)<.05);
    const initial=main>=0?main:evidence.length-1;
    slider.value=near(target??evidence[initial]?.t??0);slider.oninput=()=>draw();
    draw(initial>=0&&(target===null||near(evidence[initial].t)===Number(slider.value))?initial:undefined);
    picker.onchange=()=>render(picker.value==='dense',run.frames[Number(slider.value)].t);
  }
  render(true,null);
}
