(() => {
  const picker = document.querySelector('#experiment-picker');
  const panel = document.querySelector('#repeat-dec04');
  const content = document.querySelector('#repeat-content');
  const title = document.querySelector('#repeat-title');
  const base = 'll2-assets/studies/repeat-dec04/';
  let dataset;
  let revision = 0;
  const arm = (label, result, detail) => '<div class="arm"><h3>'+label+'</h3><strong>'+result+'</strong>'+detail+'</div>';
  const figure = (f, caption) => '<figure><a href="'+base+f+'" target="_blank" rel="noopener"><img loading="lazy" src="'+base+f+'" alt="'+caption+'"></a><figcaption>'+caption+'</figcaption></figure>';
  const table = (names, rows) => '<div class="scroll"><table><thead><tr>'+names.map(v=>'<th scope="col">'+v+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((v,i)=>i?'<td>'+v+'</td>':'<th scope="row">'+v+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const seconds = t => t == null ? '未确认' : t.toFixed(2)+' s';
  function chart(frames) {
    const x = t => 42+(t-frames[0].seconds)*520/(frames.at(-1).seconds-frames[0].seconds);
    const ceiling = Math.max(10, Math.ceil(Math.max(...frames.flatMap(f=>[f.seedPercent,f.bestOffsetPercent]))/10)*10);
    const y = n => 121-92*n/ceiling;
    const draw = (key,color,dash) => '<polyline fill="none" stroke="'+color+'" stroke-width="3" '+(dash?'stroke-dasharray="6 4"':'')+' points="'+frames.map(f=>x(f.seconds).toFixed(2)+','+y(f[key]).toFixed(2)).join(' ')+'"/>';
    return '<svg viewBox="0 0 600 155" role="img" aria-label="各时刻深度吻合占比。下方表格列出全部数值。"><g fill="#415b50" font-size="13"><text x="2" y="34">'+ceiling+'%</text><text x="10" y="124">0%</text><text x="40" y="147">4 s</text><text x="535" y="147">'+frames.at(-1).seconds.toFixed(0)+' s</text></g><path d="M40 29 V121 H563" stroke="#b1bdb7" fill="none"/>'+draw('bestOffsetPercent','#99511f',true)+draw('seedPercent','#096756',false)+'</svg>';
  }
  function sources() {
    return '<details><summary>十项参考用在哪一步</summary><p>本轮实际运行 Spatial Duo 的门组与运动匹配、跨场 RGB-D 特征验证，以及留出深度复核。以下是各环节的研究来源和后续对照对象。</p>'+
      '<p>首次进楼 · <a href="https://wuyi2121.github.io/UrbanAgent/">UrbanAgent</a> 的近门视觉核验，<a href="https://be2rlab.github.io/accord-website/">Accord</a> 的跨视角表面一致性，<a href="https://www.ultralytics.com/vlm">Ultralytics VLM1</a> 的设施提取，<a href="https://arxiv.org/abs/2606.19253">OneCanvas</a> 的设施相对位置，以及 <a href="https://www.shinjeongkim.com/avit/">aViT</a> 的重点区域观察。</p>'+
      '<p>重访与交接 · <a href="https://github.com/ekrrems/Stereo-inertial-slam">RigVis</a> 和 <a href="https://github.com/rsasaki0109/visloc-rs">visloc-rs</a> 的跨帧重认，<a href="https://github.com/rsasaki0109/lidar_localization_ros2">lidar_localization_ros2</a> 的历史点云搜索，<a href="https://visionary-laboratory.github.io/LoopVGGT/">LoopVGGT</a> 的几何修正，以及 <a href="https://www.mapmost.com/">Mapmost</a> 的入口视角预览。本段介绍重访方法。30° / 130 mm 的 YOLOE 官方权重与双机 LiDAR 实测见<a href="?run=30%2F130&amp;trial=landmarks#results">地标定位对照</a>。</p></details>';
  }
  function indoor(k,r) {
    const h=r.heights;
    const labels=['lisa','zoe'];
    const ok=r.geometry.firstTwoSuccessAt;
    const rows=r.geometry.frames;
    return '<p>两次回放使用同一段录像与位姿。第二次额外提供更早的 60° / 75 mm 扫描。先独立认地标，再用后续深度核验它在历史地图中的位置。</p><div class="pair">'+
      arm('首次到访 · 只有楼层图',r.firstHall==null?'本场未确认大厅':seconds(r.firstHall)+' 确认门组与大厅',r.firstHall==null?'直到 '+seconds(r.duration)+'，门组证据仍不充分。':'Lisa 观察到三扇门的排列和朝向侧。连续三次确认朝向的条件仍未达到。')+
      arm('再次到访 · 有历史扫描',ok===null?'深度未连续通过':seconds(ok)+' 深度连续通过','Lisa 在 '+seconds(r.visual.Lisa)+' 认回旧场景。'+(ok===null?'接下来的 15 次深度核验都未连续两次支持原位置。':'第 4、6、8 秒支持原位置，第 10 秒优势消失。'))+'</div>'+
      '<p class="fine">重访位置在前一趟扫描的坐标系中。两场都是自由绕行，缺少带时间的真实岔口和目的地，无法评定提前几秒提示转向。</p>'+
      '<h3>后面的 LiDAR 同意这个位置吗？</h3><p>实线为视觉给出的位置，虚线为六种平移或转向扰动中得分最高的一种。纵轴是当前有效深度中，预测误差在 20 cm 内的比例。</p>'+chart(rows)+
      '<details><summary>逐帧得分和判定条件</summary><p>固定第 2 秒的场次间变换，用此后手机的运动更新位置。四种扰动平移 1 m，两种扰动转动 15°。探索性判据要求连续两次领先全部扰动至少 1 个百分点。这只检验附近的位置和方向。</p>'+
      table(['录像时间','原位置','最强扰动','原位置排名'],rows.map(f=>[seconds(f.seconds),f.seedPercent.toFixed(1)+'%',f.bestOffsetPercent.toFixed(1)+'%',f.rank+' / 7']))+'</details>'+
      '<h3>让 LiDAR 自己在历史点云中找位置</h3><p>只用 Lisa 截至第 2 秒或第 6 秒的深度，分四个高度带，在整张历史点云上搜索位移和朝向。下表取搜索时的首选，在下一帧用完全相同的深度误差标准评分。</p>'+
      table(['留出帧','全图几何首选','第 2 秒视觉候选沿轨迹推算'],r.cold.map(e=>[seconds(e.next),(e.agree*100).toFixed(1)+'%',rows.reduce((a,b)=>Math.abs(a.seconds-e.next)<Math.abs(b.seconds-e.next)?a:b).seedPercent.toFixed(1)+'%']))+
      '<p class="fine">把 FL1 录像错配到 LL2，同一几何搜索在两次留出帧仍有 1.9% 和 7.6% 深度吻合。单帧表面吻合可能来自其他大厅里的相似结构。</p>'+
      '<details open><summary>查看双机实际看到的证据</summary>'+figure('pair-'+k.replace('/','')+'.jpg','当前场次与历史场次首次确认时的画面。连线连接通过深度核验的对应特征。')+
      '<p>固定参考手机为 Lisa。只用本次 Lisa 时，首次确认在 '+seconds(r.visual.Lisa)+'；只用本次 Zoe 时，'+(r.visual.Zoe==null?'整段未确认。':'首次确认在 '+seconds(r.visual.Zoe)+'。')+' 两台均可查询时取最早独立确认，场次时钟从两台中最早的深度关键帧开始。</p></details>'+
      '<details><summary>第 4 秒两场深度投影对照</summary>'+figure('depth-evidence.jpg','绿色表示历史扫描预测的深度与新测量相差不超过 20 cm，橙色表示超出，灰色表示无预测。')+'</details>'+
      (h?'<details><summary>哪些高度的特征能单独认回地点？</summary><p>分别只保留低于镜头 25 cm、镜头上下 25 cm 内、高于镜头 25 cm 的查询特征，各自搜索历史两台手机的图库。每个结果从该查询手机录像起点计时。</p>'+table(['本次相机','不限高度','低处','镜头附近','高处'],labels.map(p=>[p==='zoe'?'Zoe':'Lisa',...['all','below','level','above'].map(b=>seconds(h[p][b]?.videoSeconds))]))+'</details>':'')+
      '<details><summary>离线位置核对和异地对照</summary><p>把历史扫描事后配准到 LL2 平面图，本次首次双机输出与整段离线估计相差 '+r.diff.toFixed(2)+' m，方向相差 '+r.heading.toFixed(1)+'°。这是两种计算之间的差距。这两场都曾相隔约 22 秒才获得下一次视觉确认。FL1 另取 Zoe 的 '+r.controlFrames+' 帧室内录像查询同一图库，确认 0 次。</p></details>'+sources()+
      '<p class="downloads"><a href="'+base+'comparison.json" download>下载两场对照数据</a><a href="'+base+'heldout-frame.json" download>下载逐帧深度评分</a><a href="'+base+'prefix.json" download>下载全图几何搜索结果</a></p>';
  }
  function outdoor(d){
    return '<p>用上一帧或前三帧的高置信 LiDAR 和当前 ARKit 位姿预测眼前的表面，再与留出的实测深度核对。两台手机各评 280 帧。</p>'+table(['相机','前 1 帧散点','前 3 帧散点','前 1 帧表面','前 3 帧表面'],Object.entries(d).map(([name,v])=>[name,...['one','three','onePatch','threePatch'].map(k=>(100*v[k].agreeFractionOfValid).toFixed(2)+'%')]))+
      '<p>表格分母为留出帧中有效的高置信深度像素。只在四个相邻实测点深度差不超过 8 cm 时补采样。进门附近 450.6 秒，Zoe 的三帧表面预测仅覆盖并吻合 0.5%，此刻画面中仍能看见门与立柱。</p><details><summary>进门附近三个时刻的原图和预测</summary>'+figure('entrance-heldout.jpg','Zoe 在 448.6、450.6 和 454.6 秒的相机画面、留出深度与预测范围。')+'</details><a href="'+base+'nov29.json" download>下载 560 帧评分</a>';
  }
  async function render() {
    const k=picker.value, rev=++revision;
    panel.hidden=!['60/75','30/130','30/170','outdoor-20261129'].includes(k);
    if(panel.hidden)return;
    title.textContent=k==='outdoor-20261129'?'进门时，前几秒的扫描还能解释多少表面？':k==='60/75'?'这次扫描给下一位留下了什么？':'同一段路，第一次来与再次到访';
    if(k==='60/75'){
      content.innerHTML='<p>这是这组实验中最早的参考扫描。后续两场用它做独立的历史图库和深度地图，比较在相同录像里能否更早认回位置。</p><div class="study-links"><a href="?run=30%2F130#results">看 30° / 130 mm</a><a href="?run=30%2F170#results">看 30° / 170 mm</a></div>';
      return;
    }
    content.textContent='正在加载同场对照…';
    try {
      dataset ||=fetch(base+'comparison.json').then(r=>{if(!r.ok)throw Error();return r.json()}).catch(e=>{dataset=null;throw e});
      const d=await dataset;if(rev!==revision)return;
      content.innerHTML=k==='outdoor-20261129'?outdoor(d.outdoor):indoor(k,d.runs[k]);
    } catch { if(rev===revision)content.textContent='对照数据未加载，请刷新重试。'; }
  }
  picker.addEventListener('change',render);render();
})();
