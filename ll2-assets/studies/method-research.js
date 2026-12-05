(() => {
  function addResearch() {
    const method = document.getElementById('method');
    if (!method || document.getElementById('method-research')) return;
    const article = document.createElement('article');
    article.id = 'method-research';
    article.className = 'study-card';
    article.setAttribute('aria-labelledby', 'research-title');
    article.innerHTML = `
      <h3 id="research-title">哪些算法值得下一轮现场试？</h3>
      <p>优先做两件事：首次进楼时分清结构墙和家具，重访时让两侧相机都能认回地点。下面每项都列出已有对照、可借鉴的论文，以及怎样判断换算法是否值得。</p>
      <details>
        <summary><strong>首访 · 先提高楼层图与扫描之间的可比性</strong></summary>
        <p><strong>加入跨帧识别之后。</strong>如果相机看见一排门，每台手机用深度测量不同门之间的间距，比较楼层图上符合这种排列的设施，再用图纸上的入口侧排除方向相反的解释。测到第三扇门时，程序回查刚走过时的视频，检查换个视角还能否认出它。Lisa 的 30° / 170 mm 在约 30 秒时确认正确大厅；另外两场均未确认。<a href="?run=30%2F170&amp;panel=facades&amp;at=30#results">核对第 30 秒的原始画面和楼层图</a></p>
        <p><strong>我们的实测。</strong>在整张 LL2 图上，用移动中的局部形状独立搜索。60° / 75 mm 的双机首选在 24 次有效输出里仅命中大厅 1 次，30° / 130 mm 为 0/13。把射线穿墙惩罚用于原有语义候选重排，两场仍是 2/29 和 4/15。两组分母不同，因为几何搜索有些时刻缺少可用形状。</p>
        <p><strong>优先试 PALMS+ 与 CubiCasa5K。</strong>PALMS+ 从带位姿的 RGB 图像估计公制深度，把平面几何与图纸匹配，保留多个位置、朝向的可能性；论文含定点观测及后续运动跟踪。CubiCasa5K 从图纸提取墙、门和房间，可用于先去掉家具线。本轮只运行了项目自己的实测深度搜索，两篇论文的模型均待复现。<a href="https://openaccess.thecvf.com/content/WACV2026/papers/Cheng_PALMS_Modular_Image-Based_Floor_Plan_Localization_Leveraging_Depth_Foundation_Model_WACV_2026_paper.pdf" target="_blank" rel="noopener">PALMS+ 原文</a> · <a href="https://github.com/CubiCasa/CubiCasa5k" target="_blank" rel="noopener">CubiCasa5K 数据与模型</a></p>
        <p><strong>怎么测。</strong>同一段自然步行和同一组姿态，分别比较原图与提取墙门后的图，再分别加入图像推测的远处墙面。锁定蓝线只用于评分，记录正确大厅首次持续胜出的秒数，以及错误路口提示的次数。另留一块 SEC 图纸核对漏墙和误识的门。</p>
      </details>
      <details>
        <summary><strong>重访 · 先找相似画面，再用深度证明是同一处</strong></summary>
        <p><strong>我们的实测。</strong>用 60° / 75 mm 作为图库，其余七场 LL2 录像分别回放，只用 Lisa 时确认 6/7；双侧任一侧通过两帧三维一致性核验后为 7/7。60° / 90 mm 由 Zoe 在第 12 秒确认。来自 FL1 的一场异地对照未触发。录像都集中在同一天；这些数值衡量地点重认，绝对坐标仍需将参考扫描锚到楼层图。</p>
        <p><strong>优先试 HF-Net 与 LightGlue。</strong>HF-Net 先检索少量参考画面，再对局部匹配做几何定位。LightGlue 可以替换匹配两幅图中局部特征的步骤。我们已经跑的是图像特征检索与深度验证的基线。两篇论文的学习模型还需在相同查询与同一图库上实测。<a href="https://openaccess.thecvf.com/content_CVPR_2019/html/Sarlin_From_Coarse_to_Fine_Robust_Hierarchical_Localization_at_Large_Scale_CVPR_2019_paper.html" target="_blank" rel="noopener">HF-Net 原文</a> · <a href="https://openaccess.thecvf.com/content/ICCV2023/html/Lindenberger_LightGlue_Local_Feature_Matching_at_Light_Speed_ICCV_2023_paper.html" target="_blank" rel="noopener">LightGlue 原文</a></p>
        <p><strong>怎么测。</strong>增加同层相似大厅和换天录像，按整场留出；记录首次正确确认、错误确认和手机实际耗时。若错误匹配会扭曲整张复访地图，再测试可自动降权的回环约束。它需要候选地点之间的相对位姿，以及连接它们的行走里程。<a href="https://nikosuenderhauf.github.io/assets/papers/IROS12-switchableConstraints.pdf" target="_blank" rel="noopener">Switchable Constraints 原文</a></p>
      </details>
      <details>
        <summary><strong>室外进楼 · 根据行走状态决定何时采信 GPS</strong></summary>
        <p><strong>我们的实测。</strong>大家从同一个已确认的 NE 门出发，三种算法接收到相同的室内运动与地图信息。黄墙岔口处，常规 GPS 加权后距视频标注区域 6.94 m；要求 GPS 变化与连续行走一致后为 2.39 m，与仅用几何跟踪相同。进门后的 20 次 GPS 更新都未通过新规则。只有一趟 Outdoor，区域标注约有 5 m 不确定度。</p>
        <p><strong>Slopes 和 GVINS 能借什么。</strong>Slopes 公开说明会区分乘缆车、滑行和停留，并处理开始、恢复与室内产生的 GPS 尖峰。可借鉴的是按状态判断传感器可信度；具体滤波公式与参数未公开。GVINS 使用卫星伪距和多普勒原始观测；手机现有导出提供系统位置和误差半径，暂能评估位置级融合。<a href="https://getslopes.com/whatsnew_ios" target="_blank" rel="noopener">Slopes 官方更新记录</a> · <a href="https://arxiv.org/abs/2103.07899" target="_blank" rel="noopener">GVINS 原文</a></p>
        <p><strong>怎么测。</strong>下一组同时录“经过门而不进、真正进门、进门后又出来”三种路线，用保留的视频确认跨门时刻，统计误切换、错误重定位和恢复需要的秒数。</p>
      </details>
      <details>
        <summary><strong>相机失跟 · 用惯性短时补位，恢复后重新核对</strong></summary>
        <p><strong>我们的实测。</strong>Outdoor 开始后约 0.14 秒，相机坐标在 0.017 秒内跳了 40.62 m，同时报告追踪不可用。直接累计相邻帧得到 131.58 m，剔除失跟区间后为 90.60 m。现场缺少测量过的总路长，修复效果应以独立路段长度再评估。</p>
        <p><strong>何时值得试 RoNIN。</strong>RoNIN 从加速度计、陀螺仪等时间序列学习人体运动；原研究以 100 人、超过 40 小时和独立设备的参考轨迹评估。现有结果只验证了丢追踪时冻结位置。要测试短时补位，需保存连续高频 IMU 及姿态、对齐相机时钟，再用第三方测量的路段留作评分。对比冻结、简单步长和学习位移在不同遮挡时长下的误差。<a href="https://ronin.cs.sfu.ca/" target="_blank" rel="noopener">RoNIN 项目与论文</a></p>
      </details>`;
    const intro = method.querySelector('.study-intro');
    if (intro) intro.after(article);
    else method.append(article);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addResearch, { once: true });
  else addResearch();
})();
