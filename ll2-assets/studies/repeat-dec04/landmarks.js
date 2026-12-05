(() => {
  const panel = document.querySelector('#trial-landmarks');
  const picker = document.querySelector('#experiment-picker');
  if (!panel || !picker) return;
  const directory = 'll2-assets/studies/repeat-dec04/';
  const query = new URLSearchParams(location.search);
  let jump = query.get('run') === '30/130' && query.get('trial') === 'landmarks' && location.hash === '#results';
  let loading;
  let revision = 0;
  const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const table = (headers, rows) => '<div class="lm-scroll"><table><thead><tr>' +
    headers.map(h => '<th scope="col">'+escape(h)+'</th>').join('') + '</tr></thead><tbody>' +
    rows.map(row => '<tr>'+row.map(cell => '<td>'+escape(cell)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  function figure(file, caption) {
    if (!/^[a-z0-9-]+\.(jpg|png|webp)$/i.test(file)) return '';
    return '<figure><a href="'+directory+file+'" target="_blank" rel="noopener" aria-label="放大图像 · '+escape(caption)+'">'+
      '<img loading="lazy" src="'+directory+file+'" alt="'+escape(caption)+'"></a><figcaption>'+escape(caption)+'</figcaption></figure>';
  }
  function extension(section) {
    return '<details'+(section.open?' open':'')+'><summary>'+escape(section.title)+'</summary>' +
      (section.body?'<p>'+escape(section.body)+'</p>':'')+
      (section.columns && section.rows?table(section.columns,section.rows):'') +
      (section.image?figure(section.image,section.caption || section.title):'')+'</details>';
  }
  function results(d) {
    const c = d.heading.counts, dual = c.dual_fusion, last = d.heading.jointTicks.at(-1);
    const bins = d.coverage, growth = (100*bins.addedBins/bins.zoeBins).toFixed(1);
    const ratio = (n,total) => n+' / '+total;
    const countRows = [['Zoe · LiDAR',c.zoe_geometry],['双机 · LiDAR',c.dual_geometry],
      ['Zoe · LiDAR + YOLOE',c.zoe_fusion],['双机 · LiDAR + YOLOE',dual]]
      .map(([name,v])=>[name,ratio(v.rawHall,v.ticks),ratio(v.rawJoint,v.ticks),ratio(v.emitted,v.ticks)]);
    const sampleRows = d.six.map(row=>[row.method==='yoloe'?'YOLOE-11s':'Qwen3-VL-4B',
      row.zoe ? '大厅 '+row.zoe : '保留候选',row.dual ? '大厅 '+row.dual : '保留候选']);
    return '<p class="lm-context">LL2 · '+escape(d.run)+' · 首次到访</p><h2 id="trial-landmark-title">第二台手机看到了什么？</h2>'+
      '<p class="lm-lead">双机在 '+last.toFixed(2)+' 秒首次同时选对大厅和朝向。到录像结束，两者仍未达到发出定位提示的置信门槛。</p>'+
      '<div class="lm-grid"><div><h3>同一段路上的 '+d.heading.poses+' 个候选位姿</h3>'+
      '<p>两个大厅起点，各试 24 个朝向。每次只用此前的观测更新排名。回看评分时，'+dual.ticks+' 次判断里有 '+dual.hadCorrectPose+' 次，候选中包含参考大厅及正确朝向（±25°）。</p>'+
      table(['输入','首选大厅正确','大厅与朝向皆正确','达确认门槛'],countRows)+
      '<p class="lm-note">离线参考只用于评分。自由绕行没有标注的转向时刻，这一场无法计算提前几秒给出正确转向。</p></div>'+
      '<div><h3>哪扇门影响了排名？</h3>'+figure(d.evidence.matchedGaps,'点图放大 · 20.5 秒，Zoe 的门框更接近 A 的图纸开口，Lisa 更接近 B。26.5 秒两机都偏向 B，金属门扇也被当成开口。参考路线经过 A。')+'</div></div>'+
      '<details><summary>1.96 秒与 3.96 秒 · 查看两台相机的检测框</summary>'+
      '<p>1.96 秒，Lisa 拍到右侧入口。YOLOE 同时把里面的小蓝物体框成了开口。小框中央的高置信深度覆盖率为 '+(100*d.evidence.smallDepth).toFixed(0)+'%，外围入口框为 '+(100*d.evidence.outerDepth).toFixed(1)+'%。3.96 秒，Lisa 又拍到右墙的目录板。YOLOE 和 Qwen 都框中了这块板，也都把它判成落地式。用这个标签去查图上的独立设施，就会选错参照物。</p>'+
      figure(d.evidence.observations,'前六秒 · 三组 Zoe / Lisa 关键帧。框是 YOLOE 官方权重在原照片上的输出。')+'</details>'+
      '<details><summary>双机在 28 秒多看到了 '+growth+'% 的方向</summary>'+
      '<p>从 Zoe 的同一观测位置把周围方向分成 120 × 60 个等立体角小格，每格至少要收到两个有效投影片段。Zoe 覆盖 '+bins.zoeBins+' 格，合并 Lisa 后覆盖 '+bins.dualBins+' 格，新增 '+bins.addedBins+' 格。这个指标计量视角覆盖，地板面积与定位精度需另行评估。双机相对位置在 '+bins.availableAt.toFixed(2)+' 秒获得第二对图像验证。</p>'+
      figure(d.evidence.angular,'28 秒 · 使用 OneCanvas 官方全景重投影进行几何覆盖统计。颜色来自实拍图像。')+'</details>'+
      '<details><summary>前六秒 · 同样六张图，更换识别模型会怎样？</summary>'+
      '<p>在 2.1、4.1、6.2 秒各取两台当时最新的帧，固定原来的两个候选位置与朝向。表里列出 6.2 秒的视觉与几何联合判断。事后核对的大厅为 A。</p>'+
      table(['地标模型','仅 Zoe','加入 Lisa'],sampleRows)+
      '<p class="lm-note">完整检测对照使用 '+d.frames+' 张图（Zoe '+d.framesByDevice.zoe+' 张、Lisa '+d.framesByDevice.lisa+' 张）。YOLOE-11s 共输出 '+d.boxes+' 个框。Ultralytics VLM1 是另一项服务，YOLOE 的检测框单独计分。</p></details>'+
      (d.extensions || []).map(extension).join('');
  }
  async function render() {
    const version = ++revision;
    panel.hidden = picker.value !== '30/130';
    if (panel.hidden) return;
    try {
      loading ||= fetch(directory+'landmarks.json').then(response => {
        if (!response.ok) throw Error('landmarks data');
        return response.json();
      }).catch(error => {loading = null; throw error;});
      const data = await loading;
      if (version !== revision) return;
      panel.innerHTML = results(data);
      if (jump) requestAnimationFrame(() => {
        if (version !== revision || panel.hidden || location.hash !== '#results') return;
        jump = false;
        panel.scrollIntoView({block:'start'});
      });
    } catch {
      if (version === revision) panel.textContent = '地标对照数据暂时未能载入，请刷新重试。';
    }
  }
  picker.addEventListener('change', render);
  render();
})();
