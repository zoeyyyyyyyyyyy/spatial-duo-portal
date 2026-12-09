(() => {
  const el = key => document.getElementById('ask-' + key);
  const main = document.querySelector('main');
  const panel = el('panel'), thread = el('thread'), input = el('question'), run = el('run'), form = el('form');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ICONS = {
    send: '<path d="M8 12.5v-9M4 7.5l4-4 4 4"/>',
    stop: '<rect x="4.5" y="4.5" width="7" height="7" rx="1.5"/>',
    copy: '<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 3.5h-6a1 1 0 0 0-1 1v6"/>',
    check: '<path d="M3.5 8.5l3 3 6-7"/>',
    locate: '<circle cx="8" cy="8" r="4.25"/><path d="M8 1.5v2.25M8 12.25v2.25M1.5 8h2.25M12.25 8h2.25"/>',
    retry: '<path d="M13 8a5 5 0 1 1-1.5-3.6M13 2.5v3h-3"/>',
  };
  const icon = name => `<svg viewBox="0 0 16 16" aria-hidden="true">${ICONS[name]}</svg>`;
  const setButton = (button, name, text) => { button.innerHTML = icon(name) + `<span>${text}</span>`; };
  function ghost(name, text, onclick) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'ask-ghost'; button.onclick = onclick;
    setButton(button, name, text);
    return button;
  }

  // ---- Attached evidence: a text selection, a figure, or a circled area of the page ----
  const homeLocation = el('location').textContent;
  let selectedNode = null, selectedRect = null, image = null, shot = null, excerpt = '', section = '';
  let pending = null;
  function select(text, node, figureImage = null) {
    selectedNode = node; selectedRect = null; image = figureImage; shot = null; excerpt = text;
    const block = node.closest('[id]:is(section,article,details), section');
    section = block?.querySelector('h2,h3,summary')?.textContent.trim() || '';
    el('status').textContent = '';
    renderSource();
  }
  function unattach() {
    selectedNode = selectedRect = image = shot = null; excerpt = section = '';
    renderSource();
  }
  function renderSource() {
    const preview = el('preview'), thumb = shot || image?.currentSrc || image?.src || '';
    el('source').hidden = !excerpt;
    el('excerpt').textContent = excerpt.replace(/\s+/g, ' ');
    el('from').textContent = section ? 'From ' + section : '';
    el('location').textContent = excerpt && section ? section : homeLocation;
    preview.hidden = !thumb;
    if (thumb) preview.src = thumb; else preview.removeAttribute('src');
    sync();
  }
  el('unattach').onclick = () => { unattach(); input.focus(); };

  // Selecting text or clicking a figure offers the pill; the pill attaches it and opens the panel.
  document.addEventListener('selectionchange', () => {
    const selection = getSelection();
    if (!selection.rangeCount || selection.isCollapsed) { el('bubble').hidden = true; return; }
    const range = selection.getRangeAt(0);
    if (!main.contains(range.commonAncestorContainer)) return;
    const node = range.startContainer;
    pending = { text: selection.toString().trim(), node: node.nodeType === 1 ? node : node.parentElement };
    bubbleAt(range.getBoundingClientRect());
  });
  main.addEventListener('click', event => {
    if (!getSelection().isCollapsed) return;
    const target = event.target.closest('figure,img,table');
    if (!target) return;
    const figure = target.closest('figure') || target;
    const caption = figure.innerText?.trim() || '';
    const img = figure.matches('img') ? figure : figure.querySelector('img');
    if (!caption && !img?.alt) return;
    pending = { text: [img?.alt, caption].filter(Boolean).join('\n'), node: figure, image: img };
    bubbleAt(figure.getBoundingClientRect());
  });
  function bubbleAt(rect) {
    const bubble = el('bubble');
    bubble.hidden = false;
    bubble.style.left = Math.max(8, Math.min(innerWidth - bubble.offsetWidth - 8, rect.left + (rect.width - bubble.offsetWidth) / 2)) + 'px';
    bubble.style.top = Math.max(8, Math.min(innerHeight - 82, rect.top > 50 ? rect.top - 44 : rect.bottom + 5)) + 'px';
  }
  // Opening and closing (liquid motion, hover, pin, fold) live in ask-liquid.js.
  function openPanel(open) {
    if (window.AskLiquid) open ? AskLiquid.show() : AskLiquid.hide();
    else { panel.hidden = !open; el('toggle').setAttribute('aria-expanded', String(open)); }
    el('bubble').hidden = true;
  }
  const label = text => { (el('toggle').querySelector('.ask-word') || el('toggle')).textContent = text; };
  el('bubble').onpointerdown = e => e.preventDefault();
  el('bubble').onclick = () => { if (pending) select(pending.text, pending.node, pending.image); openPanel(true); };
  addEventListener('scroll', () => { el('bubble').hidden = true; }, { passive: true });

  // ---- Circle an area: freehand lasso over the page, captured as an image ----
  let picking = false, points = [];
  const bar = el('bar'), box = el('box');
  function stopPicking() { if (picking) label('Ask AI'); picking = false; points = []; box.hidden = true; document.body.classList.remove('pick-figure'); }
  // Pressing the bar while circling cancels the selection; ask-liquid.js then opens the panel.
  document.addEventListener('ask:trigger', stopPicking);
  el('region').onclick = () => {
    openPanel(false); picking = true; box.hidden = false;
    box.width = innerWidth; box.height = innerHeight; document.body.classList.add('pick-figure');
    label('Cancel selection');
  };
  addEventListener('keydown', e => { if (e.key === 'Escape') { stopPicking(); openPanel(false); el('spot').hidden = true; } });
  box.onpointerdown = e => { box.setPointerCapture(e.pointerId); points = [[e.clientX, e.clientY]]; };
  function trace(ctx, vertices) { ctx.beginPath(); vertices.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); }
  box.onpointermove = e => {
    if (!points.length) return;
    points.push([e.clientX, e.clientY]);
    const ctx = box.getContext('2d'); ctx.clearRect(0, 0, box.width, box.height);
    trace(ctx, points); ctx.strokeStyle = '#1269ed'; ctx.lineWidth = 3; ctx.stroke();
  };
  box.onpointercancel = () => { stopPicking(); openPanel(true); };
  box.onpointerup = async () => {
    const vertices = points.slice(); stopPicking();
    const xs = vertices.map(p => p[0]), ys = vertices.map(p => p[1]), x = Math.floor(Math.min(...xs)), y = Math.floor(Math.min(...ys));
    const w = Math.ceil(Math.max(...xs) - x), h = Math.ceil(Math.max(...ys) - y);
    if (vertices.length < 3 || w < 8 || h < 8) { openPanel(true); el('status').textContent = 'Draw a larger circle around the area.'; return; }
    const node = document.elementFromPoint(x + w / 2, y + h / 2) || main;
    try {
      const capture = await (html2canvas.default || html2canvas)(document.body, {
        x: x + scrollX, y: y + scrollY, width: w, height: h, scale: 1, logging: false, useCORS: true, imageTimeout: 2000,
        ignoreElements: n => ['ask-bar', 'ask-box', 'ask-spot', 'ask-bubble'].includes(n.id),
        onclone: doc => {
          const patch = doc.createElement('style');
          patch.textContent = '*{border-color:#ccc!important;box-shadow:none!important;text-shadow:none!important}';
          doc.head.append(patch);
        },
      });
      const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d'); ctx.fillStyle = 'white'; ctx.fillRect(0, 0, w, h);
      trace(ctx, vertices.map(([px, py]) => [px - x, py - y])); ctx.clip(); ctx.drawImage(capture, 0, 0);
      select('Circled area', node);
      selectedRect = { x: x + scrollX, y: y + scrollY, w, h };
      shot = canvas.toDataURL('image/jpeg', .76);
      renderSource();
    } catch (error) {
      console.warn('Circle capture:', error.message);
      el('status').textContent = 'Could not capture this area. Select the text instead, or try again.';
    }
    openPanel(true);
  };
  function spotlight(node, rect) {
    const spot = el('spot');
    if (rect) {
      scrollTo({ top: Math.max(0, rect.y - (innerHeight - rect.h) / 2), behavior: 'instant' });
      Object.assign(spot.style, { left: (rect.x - scrollX) + 'px', top: (rect.y - scrollY) + 'px', width: rect.w + 'px', height: rect.h + 'px' });
      spot.hidden = false; return;
    }
    let folded = false;
    for (let d = node.closest('details'); d; d = d.parentElement.closest('details')) if (!d.open) d.open = folded = true;
    if (folded) return void setTimeout(() => spotlight(node), 500); // scroll once the experiment has unfolded
    node = node.matches('section,main,.alg-block,.exp') ? (node.querySelector('.bigstats,table,p') || node) : node;
    node.scrollIntoView({ block: 'center', behavior: 'instant' });
    const r = node.getBoundingClientRect();
    Object.assign(spot.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    spot.hidden = false;
  }
  document.addEventListener('pointerdown', e => { if (!bar.contains(e.target)) el('spot').hidden = true; });

  // ---- Composer: auto-growing question, Enter to send, send turns into stop while waiting ----
  const history = [];
  let busy = false, controller = null, stopped = false, generation = 0;
  function sync() {
    input.style.height = 'auto';
    input.style.height = input.scrollHeight ? Math.min(input.scrollHeight, 98) + 'px' : '';
    const talking = !!thread.querySelector('.turn');
    if (!busy) run.disabled = !input.value.trim() && !excerpt;
    input.placeholder = excerpt ? 'Ask about the attached evidence…' : talking ? 'Ask a follow-up…' : 'Ask about this research…';
    el('new').hidden = !talking;
    panel.classList.toggle('is-tall', talking || !!excerpt);
  }
  function setBusy(on) {
    busy = on;
    run.classList.toggle('is-busy', on);
    run.innerHTML = icon(on ? 'stop' : 'send');
    run.setAttribute('aria-label', on ? 'Stop answering' : 'Send');
    run.disabled = false;
    sync();
  }
  input.addEventListener('input', sync);
  input.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    if (!busy && !run.disabled) form.requestSubmit();
  });
  form.onsubmit = e => {
    e.preventDefault();
    if (busy) { stopped = true; controller?.abort(); return; }
    const question = input.value.trim();
    if (question || excerpt) submit(question || 'Explain the selected evidence.');
  };

  // ---- Thread ----
  function appendTurn(kind, text = '') {
    const row = document.createElement('div');
    row.className = 'turn ' + kind;
    row.textContent = text;
    thread.append(row);
    return row;
  }
  const scrollThread = top => thread.scrollTo({ top, behavior: reduced.matches ? 'instant' : 'smooth' });
  // One finding, then bullets; "Evidence:"-style labels are set in bold.
  function renderAnswer(row, answer) {
    let list = null;
    answer.split(/\n+/).map(line => line.trim()).filter(Boolean).forEach((line, i) => {
      const bullet = /^([-*•]|\d+[.)])\s+/.test(line);
      const text = line.replace(/^([-*•]|\d+[.)])\s+/, '').replace(/\*\*/g, '');
      if (!bullet) {
        list = null;
        const p = row.appendChild(document.createElement('p'));
        p.textContent = text;
        if (i === 0) p.className = 'ask-finding';
        return;
      }
      list ||= row.appendChild(document.createElement('ul'));
      const item = list.appendChild(document.createElement('li'));
      const tag = text.match(/^(\p{L}[\p{L} ]{0,18}[:：])\s*(.+)$/u);
      if (tag) { const b = document.createElement('b'); b.textContent = tag[1]; item.append(b, ' ' + tag[2]); }
      else item.textContent = text;
    });
  }
  // a folded experiment has no innerText beyond its title, so read its source text instead
  const readText = n => {
    if (!n) return '';
    if (n.id === 'progress') return [...n.querySelectorAll('.finding-text')].map(readText).join(' '); // the three answers, without the chart controls
    return (n.closest('details:not([open])') ? n.textContent : n.innerText).replace(/\s+/g, ' ').trim();
  };
  function evidence() {
    const project = [main.querySelector('.hero'), main.querySelector('.setup-facts'), document.getElementById('progress'),
      document.getElementById('held-out'), document.getElementById('scene1-holdout')].map(n => readText(n).slice(0, 1500)).filter(Boolean);
    return [excerpt.slice(0, 4500), ...project,
      'LL2 held-out check, 96 local perturbation trials per method: all wall faces A 2 B 0; straight walls A 96 B 38; straight walls plus free space A 38 B 73. These are repeated starts on two walks, not 96 independent routes. Whole-floor localization remains unresolved. The plan is 0.156 m per pixel. Door candidates were 1.3–3.6 m from ARKit doors; no door term was added.'
    ].join('\n');
  }

  async function submit(question, shown = question) {
    if (busy) return;
    const id = ++generation;
    el('welcome').hidden = true;
    el('status').textContent = '';
    const asked = appendTurn('user');
    const words = Array.from(new Intl.Segmenter(undefined, { granularity: 'word' }).segment(shown), w => w.segment);
    asked.replaceChildren(...words.map((word, i) => { const span = document.createElement('span'); span.textContent = word; span.style.animationDelay = Math.min(i * 55, 650) + 'ms'; return span; }));
    const wait = appendTurn('assistant thinking');
    wait.innerHTML = '<span>Thinking…</span>';
    if (input.value.trim() === question || input.value.trim() === shown) input.value = '';
    stopped = false; controller = new AbortController();
    setBusy(true);
    scrollThread(thread.scrollHeight);
    panel.dataset.phase = 'speaking';
    const thinking = setTimeout(() => { panel.dataset.phase = 'thinking'; }, Math.min(850, words.length * 70));
    let timedOut = false;
    const limit = setTimeout(() => { timedOut = true; controller.abort(); }, 60000);
    const relevant = selectedNode || (/\brig\b|hardware|tmf|esp32|raspberry|\bpi\b|gyro|tof|硬件|传感器|树莓派|陀螺/i.test(question) ? document.getElementById('sensor-rig') : null) || (/phone b|wall|墙/i.test(question) ? (/tie|side wall|侧墙/i.test(question) ? document.getElementById('side-wall-gate') : document.getElementById('held-out')) : document.getElementById('progress')) || main;
    const focusRect = selectedRect;
    try {
      const payload = { prompt: ['Answer in the question language. Give one short finding followed by at most three separate bullet lines: evidence, meaning, limitation. Use at most 100 words unless details are explicitly requested.', readText(relevant).slice(0, 1400), section || 'Research portal', evidence(), 'Previous exchange:', history.slice(-2).join('\n').slice(-2000), 'Question:', question].join('\n').slice(0, 13950) };
      if (shot) payload.image = shot;
      else if (image?.naturalWidth) {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 1100 / Math.max(image.naturalWidth, image.naturalHeight));
        canvas.width = Math.round(image.naturalWidth * scale); canvas.height = Math.round(image.naturalHeight * scale);
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        payload.image = canvas.toDataURL('image/jpeg', .72);
      }
      const response = await fetch(document.querySelector('meta[name="portal-ask-endpoint"]').content, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: controller.signal });
      const data = await response.json();
      if (!response.ok || !data.answer) throw Error(data.error || 'The assistant did not return an answer.');
      if (id !== generation) return;
      wait.className = 'turn assistant';
      wait.replaceChildren();
      renderAnswer(wait, data.answer);
      const clean = data.answer.replace(/\*\*/g, '');
      const actions = wait.appendChild(document.createElement('div'));
      actions.className = 'ask-actions';
      let copied = 0;
      const copy = ghost('copy', 'Copy', async () => {
        try {
          await navigator.clipboard.writeText(clean);
          setButton(copy, 'check', 'Copied'); clearTimeout(copied);
          copied = setTimeout(() => setButton(copy, 'copy', 'Copy'), 1600);
        } catch { el('status').textContent = 'Copy is blocked here. Select the answer text instead.'; }
      });
      actions.append(ghost('locate', 'Show in page', () => spotlight(relevant, focusRect)), copy);
      history.push(question, data.answer);
      if (!panel.hidden) spotlight(relevant, focusRect);
      // Keep the question in view so the answer reads from its first line.
      requestAnimationFrame(() => scrollThread(Math.max(0, asked.offsetTop - 10)));
    } catch (error) {
      if (id !== generation) return;
      if (stopped) {
        // Stopping takes the question back so it can be edited and sent again.
        asked.remove(); wait.remove();
        if (!input.value.trim()) input.value = shown;
        if (!thread.querySelector('.turn')) el('welcome').hidden = false;
        input.focus();
      } else {
        wait.className = 'turn assistant error';
        const note = document.createElement('p');
        note.textContent = timedOut ? 'No answer after 60 seconds.' : error.name === 'Error' ? error.message : 'Could not reach the assistant.';
        const actions = document.createElement('div');
        actions.className = 'ask-actions';
        actions.append(ghost('retry', 'Try again', () => { asked.remove(); wait.remove(); submit(question, shown); }));
        wait.replaceChildren(note, actions);
        scrollThread(thread.scrollHeight);
      }
    } finally {
      clearTimeout(thinking); clearTimeout(limit);
      if (id === generation) { controller = null; setBusy(false); panel.dataset.phase = 'conversation'; }
    }
  }

  el('new').onclick = () => {
    generation++; controller?.abort(); controller = null;
    if (busy) setBusy(false);
    history.length = 0;
    thread.querySelectorAll('.turn').forEach(turn => turn.remove());
    el('welcome').hidden = false;
    el('status').textContent = ''; el('spot').hidden = true;
    delete panel.dataset.phase;
    input.value = '';
    unattach();
    input.focus();
  };
  const starterQuestions = {
    'Does it work for both phones?': 'Explain the held-out Phone B local lock test on the same two walks. Give the Phone A and Phone B counts out of 96 for straight walls and for walls plus free space. Each mounting configuration includes BOTH phones.',
    'Why not use doors as landmarks?': 'Why did the door-anchor experiment on the LL2 floor plan fail? Explain the plan resolution and nearest candidate distances.',
    'Which sensors work best?': 'The research question is which combination and arrangement of sensors works best for finding the way inside. Two iPhones, each with one LiDAR and one camera, are only the first setup. One LiDAR alone was tested against two on the same walks: starting near a known door, Phone A alone 96 of 96, Phone B alone 38 of 96, both together 81 of 96. Explain what one LiDAR can do, what the second one added, and what is still untested, such as the second camera by itself.'
  };
  el('prompts').onclick = e => {
    const button = e.target.closest('button');
    if (button) submit(starterQuestions[button.textContent] || button.textContent, button.textContent);
  };
  sync();
})();
