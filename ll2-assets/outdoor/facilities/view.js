(() => {
  const sectionLink=new URLSearchParams(location.search).get('test')==='facilities';
  const frames=[
    {sec:44,t:44.16,title:'44 秒 · 进门后的第一组画面',passage:'问「台阶旁有没有可见通道」时，Zoe 把前景的短台阶和右边通道分别框对了。与独立手工标框的交并比为 0.66 和 0.79。Lisa 看到了通道的一部分，模型没有报出完整组合。',description:'Zoe 框住了背景木楼梯。框和人工标出的木楼梯重叠 51%，和前景短台阶重叠 0%。Lisa 拍到了黑色通道，但严格坡道识别没有报出它。',depth:'两台的深度都没有检出符合条件的连续踏面或斜面。'},
    {sec:46,t:46.16,title:'46 秒 · 近处短台阶',passage:'模型仍答通道在右，但它给出的通道框几乎包住了自己的台阶框；两个框之间的交并比达到 0.67。近台阶和通道没有分别定位，连续确认在此中断。',description:'Zoe 分别框出了近处短台阶和背景木楼梯，两框与独立人工标注的交并比分别是 0.60 和 0.76。进入室内后，这是第一个框对近处台阶的采样点。',depth:'短台阶框内 714 个深度像素中，有 192 个通过距离和置信度筛选，中位深度 4.60 米。把 44 秒深度也对齐累加后，框内可用的朝上表面仍只有 137 个采样点，高度中央 90% 的跨度约 10.5 厘米，未能确认三个连续踏面。Lisa 测到几块斜面，最陡方向和行进方向相差 76°–88°，不足以确认前方是坡道。'},
    {sec:48,t:48.16,title:'48 秒 · 已在选择通道',passage:'模型把通道说成在左，和实际走法及它自己的框位置冲突。这时已进入实地经过区间。',description:'Zoe 再次框出短台阶。此时已进入录像独立核对的 47–49 秒分路区间。',depth:'Zoe 此时测到了与前进方向接近的倾斜面，轴向差约 6°。单个斜面仍不足以确定整条通道的去向。'}
  ];
  window.setupFacilityEvidence=(root,dir,seek)=>{
    const body=document.createElement('div');
    root.append(body);
    body.innerHTML=`
      <p class="fc-head">44 秒，模型第一次框对短台阶和它右边的通道。到 46 秒，这个判断失去视觉支持；全程未触发可靠的坡道或转向提示。</p>
      <div class="fc-choices" role="group" aria-label="设施关键帧"></div>
      <h4 class="fc-title"></h4><p class="fc-meaning"></p>
      <div class="fc-views" role="group" aria-label="证据类型"></div>
      <figure><a class="fc-enlarge" target="_blank" rel="noopener"><img class="fc-visual" alt=""></a><figcaption class="fc-caption"></figcaption></figure>
      <p class="fc-depth"></p>
      <details><summary>这一眼能给行人留多少反应时间？</summary><p>实际走到分路在 47–49 秒。44 秒画面有 3–5 秒的采集提前量；本机单次读图花了 2.85 秒。如果立即开始计算，且只扣这次推理，理论上还剩约 0.15–2.15 秒。现场端到端延迟未测。</p><p>同一模型换成“看见台阶旁的无阶通道”这一问法，共检测 12 张对照画面。62 秒经过圆柱、80 秒沿护栏前进，两台均未报组合。102 秒 Zoe 框出梯脚和平层走廊，Lisa 没有报组合；梯身大部分在画外。这个小实验专门针对已知失败场景。</p><figure><img class="fc-control" loading="lazy" style="width:100%;height:auto" alt="102 秒的两台相机，Zoe 看到梯脚与右侧走廊，Lisa 视野不同"><figcaption>102 秒的对照画面，梯身大部分在画外。</figcaption></figure></details>
      <details><summary>图纸能验证左右关系吗？</summary><p>在东北门 20 米内的已建模范围，图纸上有两处重复平行线。机器可读路网只有走廊和墙，没有标注哪段短阶旁有坡道，也没有坡脚或坡度。把这些线当成唯一位置，会让系统过早排除其他候选。</p><a class="fc-planlink" target="_blank" rel="noopener"><img class="fc-plan" alt="FL1 全图及东北入口放大，显示重复条线候选"></a></details>
      <details><summary>测试范围与时间</summary><p>同一场两台手机共 110 张与深度同步的 RGB 帧。严格 RGB 实验使用本地 Qwen3-VL-4B，逐帧输入图像；110 帧中 107 帧返回可解析结果。进门后有 33 组、共 66 张深度帧。在能解析的 63 张室内画面中，模型没有给出通过阈值的坡道框。LiDAR 检测器在这 66 帧中也没有量到符合规则的三个连续踏面。</p><p>从 46 秒画面到分路是 1–3 秒。该帧在本机的单次模型调用耗时 2.26 秒，尚未计入传输和排队；录像采到证据的时间不能直接当作现场提示提前量。独立人工标注仅用于事后核对。未设置目的地。</p><p><a class="fc-data" download>下载逐帧实验结果（JSON）</a></p></details>`;
    const get=s=>body.querySelector(s);
    const btn=(text,handler)=>{const e=document.createElement('button');e.type='button';e.textContent=text;e.addEventListener('click',handler);return e};
    let selection=frames[0],layer='passage';
    const actionRow=get('.fc-choices'),layerRow=get('.fc-views');
    for(const f of frames)actionRow.append(btn(f.sec+' 秒',()=>{selection=f;if(layer==='human'&&f.sec===48)layer='rgb';seek(f.t);draw()}));
    for(const [kind,name] of [['passage','看台阶旁的通道'],['rgb','直接识别坡道'],['depth','LiDAR 测量'],['human','人工核对']]){
      const b=btn(name,()=>{layer=kind;draw()});b.dataset.kind=kind;layerRow.append(b);
    }
    get('.fc-data').href=dir+'experiment-results.json';
    get('.fc-control').src=dir+'passage-pair-102.jpg';
    get('.fc-plan').src=dir+'plan-image.jpg';get('.fc-planlink').href=get('.fc-plan').src;
    function draw(){
      [...actionRow.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(selection===frames[i])));
      for(const b of layerRow.children){b.disabled=b.dataset.kind==='human'&&selection.sec===48;b.setAttribute('aria-pressed',String(b.dataset.kind===layer))}
      get('.fc-title').textContent=selection.title;
      get('.fc-meaning').textContent=layer==='passage'?selection.passage:layer==='human'?'人工标注只用于评分。可以对比模型具体框住了近台阶、背景木楼梯，还是旁边的通道。':selection.description;
      get('.fc-depth').textContent=selection.depth;
      const name=layer==='human'?'zoe-target-'+selection.sec+'.jpg':layer+'-pair-'+selection.sec+'.jpg';
      const img=get('.fc-visual');img.src=dir+name;get('.fc-enlarge').href=img.src;
      const caption=layer==='human'?'Zoe 原图的独立人工标注。紫色标出近处短台阶，橙色标出远处木楼梯，青色标出通道。':layer==='depth'?'两台相机与同帧的 LiDAR 数据。可点击放大查看有效深度分布和通过阈值的斜面。':layer==='passage'?'两台相机的单帧模型输出。两个框和左右回答保留原始结果，可以与人工核对切换查看。':'两台相机的独立模型输出。框表示模型给出的区域；没有框的地方仍可能有可走的通道。';
      img.alt=selection.title+'，'+caption;get('.fc-caption').textContent=caption;
    }
    draw();
    if(sectionLink){root.open=true;requestAnimationFrame(()=>requestAnimationFrame(()=>root.scrollIntoView({block:'start'})))}
  }
})();
