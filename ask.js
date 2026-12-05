(() => {
  const el = key => document.getElementById('ask-' + key);
  const main = document.querySelector('main');
  let selectedNode=null, selectedRect=null;
  let image = null;
  let section = 'Research portal', source = '';
  function select(text, node, figureImage = null) {
    selectedNode=node; selectedRect=null; image = figureImage;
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
    
  }
  el('toggle').onclick = () => {stopPicking();openPanel(el('panel').hidden);};
  el('bubble').onpointerdown = e => e.preventDefault();
  el('bubble').onclick = () => openPanel(true);
  addEventListener('scroll',()=>{el('bubble').hidden=true;},{passive:true});
  let picking=false, points=[], closeTimer;
  const bar=el('bar'), box=el('box');
  const hover=matchMedia('(hover:hover) and (pointer:fine)');
  bar.onpointerenter=()=>{clearTimeout(closeTimer);if(hover.matches&&!picking)openPanel(true);};
  bar.onpointerleave=()=>{if(hover.matches&&!picking)closeTimer=setTimeout(()=>openPanel(false),550);};
  function stopPicking(){picking=false;points=[];box.hidden=true;document.body.classList.remove('pick-figure');}
  el('region').onclick=()=>{
    clearTimeout(closeTimer);openPanel(false);picking=true;box.hidden=false;
    box.width=innerWidth;box.height=innerHeight;document.body.classList.add('pick-figure');
    el('toggle').textContent='Cancel selection';
  };
  addEventListener('keydown',e=>{if(e.key==='Escape'){stopPicking();openPanel(false);el('spot').hidden=true;}});
  box.onpointerdown=e=>{box.setPointerCapture(e.pointerId);points=[[e.clientX,e.clientY]];};
  function trace(ctx,vertices){ctx.beginPath();vertices.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();}
  box.onpointermove=e=>{if(!points.length)return;points.push([e.clientX,e.clientY]);const ctx=box.getContext('2d');ctx.clearRect(0,0,box.width,box.height);trace(ctx,points);ctx.strokeStyle='#1269ed';ctx.lineWidth=3;ctx.stroke();};
  box.onpointercancel=()=>{stopPicking();openPanel(true);};
  box.onpointerup=async()=>{
    const vertices=points.slice();stopPicking();
    const xs=vertices.map(p=>p[0]),ys=vertices.map(p=>p[1]),x=Math.floor(Math.min(...xs)),y=Math.floor(Math.min(...ys));
    const w=Math.ceil(Math.max(...xs)-x),h=Math.ceil(Math.max(...ys)-y);
    if(vertices.length<3||w<8||h<8){openPanel(true);el('status').textContent='Draw a larger circle.';return;}
    const node=document.elementFromPoint(x+w/2,y+h/2)||main;
    try{
      const capture=await (html2canvas.default || html2canvas)(document.body,{x:x+scrollX,y:y+scrollY,width:w,height:h,scale:1,logging:false,useCORS:true,imageTimeout:2000,
        ignoreElements:n=>{
          if(['ask-bar','ask-box','ask-spot','ask-bubble'].includes(n.id))return true;
          return false;
        },onclone:doc=>{
          const patch=doc.createElement('style');
          patch.textContent='*{border-color:#ccc!important;box-shadow:none!important;text-shadow:none!important}';
          doc.head.append(patch);
        }});
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
      trace(ctx,vertices.map(([px,py])=>[px-x,py-y]));ctx.clip();ctx.drawImage(capture,0,0);
      select('Circled page area',node);selectedRect={x:x+scrollX,y:y+scrollY,w,h};el('preview').src=canvas.toDataURL('image/jpeg',.76);el('preview').hidden=false;el('source').open=true;
    }catch(error){console.warn('Circle capture:',error.message);el('status').textContent='Could not capture this area. Select text or try again.';}
    openPanel(true);
  };
  function spotlight(node,rect){
    if(rect){scrollTo({top:Math.max(0,rect.y-(innerHeight-rect.h)/2),behavior:'instant'});const spot=el('spot');Object.assign(spot.style,{left:(rect.x-scrollX)+'px',top:(rect.y-scrollY)+'px',width:rect.w+'px',height:rect.h+'px'});spot.hidden=false;return;}
    node=node.matches('section,main,.alg-block')?(node.querySelector('.bigstats,table,p')||node):node;
    node.scrollIntoView({block:'center',behavior:'instant'});
    const r=node.getBoundingClientRect(),spot=el('spot');
    Object.assign(spot.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
    spot.hidden=false;
  }
  document.addEventListener('pointerdown',e=>{if(!bar.contains(e.target))el('spot').hidden=true;});
  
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
      const relevant=selectedNode || (/phone b|wall|墙/i.test(question)?(/tie|side wall|侧墙/i.test(question)?document.getElementById('side-wall-gate'):document.getElementById('held-out')):document.getElementById('progress')) || main;
      const focusRect=selectedRect;
      const payload={prompt:['Answer in the question language. Give one short finding followed by at most three separate bullet lines: evidence, meaning, limitation. Use at most 100 words unless details are explicitly requested.',relevant.innerText?.slice(0,1400),section, evidence(), 'Previous exchange:',history.slice(-2).join('\n').slice(-2000),'Question:',question].join('\n').slice(0,13950)};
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
      const row=appendTurn('assistant','');
      for(const line of data.answer.split(/\n+/).filter(Boolean)){const part=document.createElement('p');part.textContent=line.replace(/\*\*/g,'').replace(/^[-*] /,'• ');row.append(part);}
      const show=document.createElement('button');show.textContent='Highlight evidence';show.onclick=()=>spotlight(relevant,focusRect);row.append(show);if(!el('panel').hidden)spotlight(relevant,focusRect);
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
