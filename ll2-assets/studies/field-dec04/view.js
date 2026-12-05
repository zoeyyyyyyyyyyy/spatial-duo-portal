(() => {
  const outer = document.getElementById('field-review');
  const picker = document.getElementById('experiment-picker');
  const readout = document.getElementById('field-readout');
  const controls = document.getElementById('field-controls');
  const asset = 'll2-assets/studies/field-dec04/';
  const shortDate = {outdoor:'11/27', 'outdoor-20261129':'11/29'};
  const sections = {hardware:'双机硬件',motion:'IMU 与步速',route:'进门与找路'};
  const requested = new URLSearchParams(location.search).get('field');
  let active=Object.hasOwn(sections,requested)?requested:'hardware', dataPromise, revision=0;
  function table(head, rows) {
    return '<div class="fw-scroll"><table><thead><tr>'+head.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((v,i)=>i?'<td>'+v+'</td>':'<th scope="row">'+v+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>';
  }
  function figure(file,caption){
    return '<figure><img src="ll2-assets/'+file+'" alt="'+caption+'"><figcaption>'+caption+'</figcaption></figure>';
  }
  function rig(phones) {
    const lines=phones.map((p,i)=>{
      const col=i?'#b74929':'#2368a0';
      const x=i?151:139,rad=p.yaw*Math.PI/180;
      const ex=x+111*Math.sin(rad),ey=143-111*Math.cos(rad);
      return '<line x1="'+x+'" y1="143" x2="'+ex+'" y2="'+ey+'" stroke="'+col+'" stroke-width="5"/><circle cx="'+ex+'" cy="'+ey+'" r="4" fill="'+col+'"/><text x="'+(i?ex+4:ex-4)+'" y="'+(ey-9)+'" text-anchor="'+(i?'start':'end')+'" fill="'+col+'">'+p.name+'</text>';
    });
    return '<figure><svg role="img" aria-label="俯视图，两台相机的实测中位朝向" viewBox="0 0 290 165"><g font-size="13" font-family="system-ui"><path d="M145 144V18m-5 7 5-7 5 7" stroke="#6d8278" fill="none"/><text x="155" y="20" fill="#4a5f52">走路方向</text>'+lines.join('')+'<rect x="128" y="141" width="34" height="11" rx="4" fill="#3c5046"/></g></svg><figcaption>俯视 · 直行时各相机朝向的中位数。横向间距仅作示意。</figcaption></figure>';
  }
  function hardware(r){
    return '<div class="fw-grid">'+rig(r.phones)+'<div><h3>两台实际分开 '+r.gap.toFixed(1)+'°</h3>'+table(['设备','朝向','俯仰','平均步速'],r.phones.map(p=>[p.name,p.yaw+'°',p.pitch+'°',p.speed.toFixed(2)+' m/s']))+'<p class="fw-note">朝向相对行走方向，右转为正。俯仰向下为负。夹角取两机成对直行时刻的中位数。</p></div></div>'+
      '<h3>第二个 LiDAR 实际补到了什么？</h3><p>'+r.hardwareFinding+'</p><p class="fw-note">'+r.hardwareLimit+'</p>'+
      (r.phaseRows?table(['直行片段','配对数','Zoe 有效方位','双机有效方位'],r.phaseRows):'')+
      (r.byDoor?'<p class="fw-note">'+r.byDoor+'</p><details><summary>看两台在室外、门厅和室内测到了哪些方向</summary><a href="'+asset+'hardware-direction.svg" target="_blank" rel="noopener">'+figure('studies/field-dec04/hardware-direction.svg','三个实际时刻的水平测距方向，按行走方向对齐。')+'</a></details>':'')+
      '<details><summary>支架和传感器的设计取舍</summary><p>保留两侧 LiDAR，先把左右测距、RGB 与 IMU 放在能标定的支架和时钟上。两次室外记录都未独立量出镜头间距。沿同一路线比较打开和遮住一侧后，哪些开口或岔口能新增可核验的提示。</p><p>一颗 RGB 加两颗 LiDAR 是值得测试的组合。目前两台 iPhone 各用自己的相机辅助运动估计。离线屏蔽 Lisa 的 RGB 识别仍保留了这种帮助，不能据此确认硬件上可以去掉第二颗相机。</p><p>若支架有弹性，可用共同特征检查相对姿态在行走中是否改变。<a href="https://github.com/ethz-asl/kalibr">Kalibr 的相机与 IMU 时空标定</a></p></details>'+downloads('hardware.json','双机覆盖测量');
  }
  function motion(r){
    const z=r.imu, m=z.previousFiveSecondGpsVelocity;
    return '<h3>临时拿掉 10 秒 GPS，位移还能跟上吗？</h3><p>从同一条 GPS 记录出发，在中间关闭 GPS 更新，再和约 10 秒后的手机定位比较。三种方法使用完全相同的 '+m.windows+' 个时间窗。</p>'+
      table(['估计方法','与下一条 GPS 的距离中位数'],[['停在上一次 GPS 位置',m.holdMedianM.toFixed(2)+' m'],['沿此前 5 秒 GPS 的速度与方向继续走',m.gpsVelocityMedianM.toFixed(2)+' m'],['用 ARKit 视觉惯性位移继续走',m.motionMedianM.toFixed(2)+' m']])+
      '<p>'+r.imuFinding+'</p><p class="fw-note">时间窗存在重叠。手机 GPS 也有误差，本次对照衡量两种估计是否一致。两次主机导出均缺少逐样本的加速度、角速度和计步事件，无法从这些回放单独估计惯性传感器的贡献。</p>'+
      '<details><summary>这些记录里的 IMU、指南针和步速分别怎么用？</summary><p>ARKit 用相机和惯性传感器估计相对位移。主机保存了 '+z.videoPoseCount.toLocaleString('en-US')+' 条视频位姿、'+z.fullWalkCompass+' 条指南针事件和 '+z.fullWalkGps+' 条 GPS。步速取约一秒内水平位移除以时长，跟踪中断或速度超过 3.5 m/s 时剔除。指南针读数和步速均不能单独确定楼层图上的位置。</p><p>下一轮要比较独立惯性算法，可同步导出原始加速度、角速度、传感器时间及相机标定数据。OpenVINS 可用这些输入跑另一条视觉惯性轨迹，与 ARKit 在同一检查点打分。<a href="https://docs.openvins.com/">OpenVINS 项目</a> · <a href="https://be2rlab.github.io/accord-website/">Accord 的跟踪与建图分工</a></p></details>'+downloads('imu.json','完整时间窗数据');
  }
  function downloads(name,label){return '<div class="fw-data"><a href="'+asset+name+'" download>下载'+label+'</a></div>'}
  function route(r){
    return '<h3>'+r.routeTitle+'</h3><div class="fw-grid">'+figure(r.photo,r.caption)+'<div>'+table(['决策','回放结果'],r.events)+'</div></div><p>'+r.routeFinding+'</p>'+
      (r.extraRoute?'<p class="fw-note">'+r.extraRoute+'</p>':'')+
      (r.transfer?'<h3>两天看到的是同一个黄墙楼梯吗？</h3><p>'+r.transfer+'</p>'+figure('studies/field-dec04/yellow-stair-match.jpg','两天录像的共同细节 · 匹配时搜索了 11/27 的全部 55 张历史帧。')+downloads('wholewalk-revisit.json','全程跨天识别结果'):'')+
      '<details><summary>两次进楼的门槛画面</summary>'+figure('studies/field-dec04/two-thresholds.jpg','每行一场，依次看外门前后、门厅和内门。')+'</details>'+
      '<details><summary>减少 GPS 或入口画面，结果会怎样？</summary><p>每次只抽掉一种输入，其他传感器和入口规则固定。每隔四条保留一条，轮流测试四种起始偏移。'+r.samplingText+'</p><p class="fw-note">这里抽取的是已生成的场景分类观测。该规则要求连续看见室外、门和室内，画面间隔超过 3 秒就重置。此实验不测相机最低帧率或省电幅度。</p></details>'+
      '<div class="fw-data"><a href="'+asset+'entry.json" download>下载进楼与岔口评分</a><a href="'+asset+'entry-sampling.json" download>下载输入抽样对照</a></div>';
  }
  function choose(mode){active=mode;for (const b of controls.children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));render()}
  for(const [key,label] of Object.entries(sections)){const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.mode=key;b.setAttribute('aria-pressed',String(key===active));b.addEventListener('click',()=>choose(key));controls.append(b)}
  async function render(){
    const stamp=++revision, date=shortDate[picker.value];outer.hidden=!date;if(!date)return;
    document.getElementById('field-heading').textContent=date+' · 从楼外走到楼内';
    try{dataPromise ??= fetch(asset+'review.json').then(r=>{if(!r.ok)throw Error();return r.json()}).catch(e=>{dataPromise=null;throw e});
      const data=await dataPromise;if(stamp!==revision)return;
      const views={hardware,motion,route};readout.innerHTML=views[active](data[date]);
      if(active==='route'){
        const link=document.createElement('a');
        const url=new URL(location.href);url.searchParams.set('field','route');url.searchParams.set('run',picker.value);url.searchParams.set('compare','1');url.hash='results';
        link.href=url.href;link.textContent='查看地图上的新旧轨迹对照';
        link.addEventListener('click',e=>{
          if(e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
          const panel=document.getElementById(picker.value==='outdoor'?'outdoor-run-panel':'outdoor-1129-run');
          const timeline=panel?.querySelector('[data-replay-timeline]');
          if(!timeline)return;
          e.preventDefault();history.replaceState(null,'',url);timeline.scrollIntoView({block:'start'});
        });
        const p=document.createElement('p');p.append(link);readout.prepend(p);
      }
    }catch{if(stamp===revision)readout.textContent='本场数据加载失败，请刷新重试。'}
  }
  picker.addEventListener('change',render);render();
})();
