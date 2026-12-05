(() => {
  const el = key => document.getElementById('ask-' + key);
  const main = document.querySelector('main');
  let image = null;
  let section = 'Research portal', source = '';
  function select(text, node, figureImage = null) {
    image = figureImage;
    el('preview').hidden = true;
    el('status').textContent = '';
    el('source').hidden = false;
    const block = node.closest('[id]:is(section,article,details), section');
    section = block?.querySelector('h2,h3,summary')?.textContent.trim() || 'Research portal';
    source = block?.id || '';
    el('location').textContent = section;
    el('context').value = text;

  }
  document.addEventListener('selectionchange', () => {
    const selection = getSelection();
    if (!selection.rangeCount || selection.isCollapsed) {el('bubble').hidden=true;return;}
    const range = selection.getRangeAt(0);
    if (!main.contains(range.commonAncestorContainer)) return;
    const node = range.startContainer;
    select(selection.toString().trim(), node.nodeType === 1 ? node : node.parentElement);
    bubbleAt(range.getBoundingClientRect());
  });
  main.addEventListener('click', event => {
    if (!getSelection().isCollapsed) return;
    const target = event.target.closest('figure,img,table');
    if (!target) return;
    const figure = target.closest('figure') || target;
    const caption = figure.innerText?.trim() || '';
    const alt = (figure.matches('img') ? figure : figure.querySelector('img'))?.alt || '';
    if (caption || alt) bubbleAt(figure.getBoundingClientRect());
    if (caption || alt) select([alt,caption].filter(Boolean).join('\n'), figure, figure.matches('img') ? figure : figure.querySelector('img'));
  });
  // Selection pill and expanding composer, adapted to the portal's native DOM.
  function bubbleAt(rect) {
    const bubble = el('bubble');
    bubble.hidden = false;
    bubble.style.left = Math.max(8, Math.min(innerWidth-bubble.offsetWidth-8,rect.left+(rect.width-bubble.offsetWidth)/2))+'px';
    bubble.style.top = Math.max(8, Math.min(innerHeight-82,rect.top>50?rect.top-44:rect.bottom+5))+'px';
  }
  function openPanel(open) {
    el('panel').hidden = !open;
    el('toggle').textContent = open ? 'Close' : 'Ask AI';
    el('toggle').setAttribute('aria-expanded',String(open));
    el('bubble').hidden = true;
    if (open && matchMedia('(pointer:fine)').matches) el('question').focus({preventScroll:true});
  }
  el('toggle').onclick = () => {stopPicking();openPanel(el('panel').hidden);};
  el('bubble').onpointerdown = e => e.preventDefault();
  el('bubble').onclick = () => openPanel(true);
  addEventListener('scroll',()=>{el('bubble').hidden=true;},{passive:true});
  let picking=false, drag=null;
  function stopPicking(){
    picking=false;drag=null;document.body.classList.remove('pick-figure');
    el('box').hidden=true;el('region').textContent='Select figure area';
  }
  el('region').onclick=()=>{
    if(picking){stopPicking();return;}
    picking=true;document.body.classList.add('pick-figure');openPanel(false);
    el('location').textContent='Drag on a figure · Esc to cancel';
    el('toggle').textContent='Cancel selection';
    el('toggle').focus();
  };
  addEventListener('keydown',e=>{
    if(e.key==='Escape'){stopPicking();openPanel(false);el('location').textContent=section;el('toggle').focus();}
  });
  main.addEventListener('pointerdown',e=>{
    if(!picking || e.button!==0 || !e.target.matches('img') || !e.target.naturalWidth)return;
    e.preventDefault();const img=e.target;img.setPointerCapture(e.pointerId);
    drag={img,x:e.clientX,y:e.clientY,id:e.pointerId};
  });
  function bounds(e){
    const r=drag.img.getBoundingClientRect();
    const x=Math.max(r.left,Math.min(r.right,e.clientX)),y=Math.max(r.top,Math.min(r.bottom,e.clientY));
    return {r,left:Math.min(x,drag.x),top:Math.min(y,drag.y),w:Math.abs(x-drag.x),h:Math.abs(y-drag.y)};
  }
  main.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const b=bounds(e);Object.assign(el('box').style,{left:b.left+'px',top:b.top+'px',width:b.w+'px',height:b.h+'px'});el('box').hidden=false;
  });
  main.addEventListener('pointercancel',()=>{if(drag){stopPicking();openPanel(true);}});
  let suppressClick=false;
  main.addEventListener('click',e=>{if(suppressClick){suppressClick=false;e.stopImmediatePropagation();e.preventDefault();}},true);
  main.addEventListener('pointerup',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const {img}=drag,b=bounds(e);
    suppressClick=true;setTimeout(()=>{suppressClick=false;},250);
    stopPicking();openPanel(true);
    if(b.w<6||b.h<6){el('status').textContent='Drag across a larger area of the figure.';return;}
    const canvas=document.createElement('canvas'),sx=img.naturalWidth/b.r.width,sy=img.naturalHeight/b.r.height;
    const scale=Math.min(1,1100/Math.max(b.w*sx,b.h*sy));
    canvas.width=Math.max(1,Math.round(b.w*sx*scale));canvas.height=Math.max(1,Math.round(b.h*sy*scale));
    canvas.getContext('2d').drawImage(img,(b.left-b.r.left)*sx,(b.top-b.r.top)*sy,b.w*sx,b.h*sy,0,0,canvas.width,canvas.height);
    const caption = img.closest('figure')?.querySelector('figcaption') || (img.nextElementSibling?.matches('p') ? img.nextElementSibling : null);
    select(['Selected detail from '+(img.alt || 'this figure'), caption?.innerText].filter(Boolean).join('\n'),img);
    el('source').open=true;el('preview').src=canvas.toDataURL('image/jpeg',.78);el('preview').hidden=false;
  });
  const history = [];
  const thread = el('thread');
  function appendTurn(kind, text) {
    const row = document.createElement('div');
    row.className = 'turn ' + kind;
    row.textContent = text;
    thread.append(row);
    thread.scrollTop = thread.scrollHeight;
    return row;
  }
  function evidence() {
    const excerpt = el('context').value.trim();
    const project = [main.querySelector('.hero'), document.getElementById('progress'),
      document.getElementById('paired-wall-results'), document.getElementById('scene1-holdout')].map(n => n?.innerText?.trim().slice(0,1500)).filter(Boolean);
    return [excerpt.slice(0,4500), ...project,
      'LL2 held-out check, 96 local perturbation trials per method: all wall faces A 2 B 0; straight walls A 96 B 38; straight walls plus free space A 38 B 73. These are repeated starts on two walks, not 96 independent routes. Whole-floor localization remains unresolved. The plan is 0.156 m per pixel. Door candidates were 1.3–3.6 m from ARKit doors; no door term was added.'
    ].join('\n');
  }
  async function submit(question) {
    if (el('run').disabled) return;
    el('welcome').hidden=true;
    const spoken=appendTurn('user', question);
    const words=Array.from(new Intl.Segmenter(undefined,{granularity:'word'}).segment(question), w=>w.segment);
    spoken.replaceChildren(...words.map((word,i)=>{const span=document.createElement('span');span.textContent=word;span.style.animationDelay=Math.min(i*55,650)+'ms';return span;}));
    el('question').value='';
    el('run').disabled=true;
    el('panel').dataset.phase='speaking';
    const thinking=setTimeout(()=>{el('panel').dataset.phase='thinking';},Math.min(850,words.length*70));
    el('status').textContent='Thinking…';
    try {
      const payload={prompt:[section, evidence(), 'Previous exchange:',history.slice(-2).join('\n').slice(-2000),'Question:',question].join('\n').slice(0,13950)};
      if (!el('preview').hidden) payload.image=el('preview').src;
      else if (image?.naturalWidth) {
        const canvas=document.createElement('canvas');
        const scale=Math.min(1,1100/Math.max(image.naturalWidth,image.naturalHeight));
        canvas.width=Math.round(image.naturalWidth*scale); canvas.height=Math.round(image.naturalHeight*scale);
        canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
        payload.image=canvas.toDataURL('image/jpeg',.72);
      }
      const response=await fetch(document.querySelector('meta[name="portal-ask-endpoint"]').content,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(60000)});
      const data=await response.json();
      if(!response.ok || !data.answer)throw Error(data.error || 'Request failed.');
      const row=appendTurn('assistant',data.answer);
      history.push(question,data.answer);
      const copy=document.createElement('button');copy.type='button';copy.textContent='Copy answer';
      copy.onclick=async()=>{try{await navigator.clipboard.writeText(data.answer);copy.textContent='Copied';}catch{el('status').textContent='Select the answer to copy it.';}};
      row.append(copy);el('status').textContent='';thread.scrollTop=thread.scrollHeight;
    } catch(error) {
      el('status').textContent=(error.message || 'Connection failed.')+' Try again.';
      if(!el('question').value)el('question').value=question;
    } finally {
      clearTimeout(thinking);el('run').disabled=false;el('panel').dataset.phase='conversation';
      el('question').placeholder='Ask a follow-up…';
    }
  }
  el('form').onsubmit=e=>{e.preventDefault();submit(el('question').value.trim() || (el('context').value?'Explain the selected evidence.':'Summarize the current findings.'));};
  const starterQuestions = {
    'What did Phone B reveal?': 'Explain the held-out Phone B local lock test on the same two walks. Give the Phone A and Phone B counts out of 96 for straight walls and for walls plus free space. Each mounting configuration includes BOTH phones.',
    'Why skip door matching?': 'Why did the door-anchor experiment on the LL2 floor plan fail? Explain the plan resolution and nearest candidate distances.',
    'Why two phones?': 'What can two differently oriented phones observe, and what has the experiment actually verified about floor-plan localization?'
  };
  el('prompts').onclick=e=>{if(e.target.matches('button'))submit(starterQuestions[e.target.textContent] || e.target.textContent);};
})();
