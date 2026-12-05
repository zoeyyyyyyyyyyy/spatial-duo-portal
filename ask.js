(() => {
  const el = key => document.getElementById('ask-' + key);
  const main = document.querySelector('main');
  let image = null;
  let section = 'Research portal', source = '';
  function select(text, node, figureImage = null) {
    image = figureImage;
    el('preview').hidden = true;
    el('status').textContent = '';
    el('copy').hidden = true;
    const block = node.closest('[id]:is(section,article,details), section');
    section = block?.querySelector('h2,h3,summary')?.textContent.trim() || 'Research portal';
    source = block?.id || '';
    el('location').textContent = section;
    el('context').value = text;
    el('answer').textContent = '';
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
    if (open) el('question').focus({preventScroll:true});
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
    el('toggle').textContent='Cancel';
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
    el('preview').src=canvas.toDataURL('image/jpeg',.78);el('preview').hidden=false;
  });
  function promptText() {
    const passage = el('context').value.trim();
    if (!passage) { el('status').textContent = 'Select a passage or paste one above.'; return ''; }
    const url = new URL(location.href);
    url.hash = source;
    return ['Explain this Spatial Duo research in the language of the question. Use the quoted evidence, explain terms and numbers, and identify any missing evidence.',section,url.href,passage,el('question').value.trim() || 'What does this mean?'].join('\n\n');
  }
  el('copy').onclick = async () => {
    try { await navigator.clipboard.writeText(el('answer').textContent); el('status').textContent = 'Answer copied.'; }
    catch { const range = document.createRange(); range.selectNodeContents(el('answer')); getSelection().removeAllRanges(); getSelection().addRange(range); el('status').textContent = 'Answer selected. Use your device’s Copy command.'; }
  };
  const notesKey = 'spatial-duo-annotations-v1';
  function notes() { return JSON.parse(localStorage.getItem(notesKey) || '[]'); }
  function renderNotes() {
    const entries = notes().map(note => {
      const li = document.createElement('li');
      li.textContent = note.section + '\n' + note.passage + '\n' + note.question; return li;
    });
    el('notes').replaceChildren(...entries);
  }
  try {renderNotes();} catch {}
  el('save').onclick = () => {
    if (!promptText()) return;
    try {
      localStorage.setItem(notesKey, JSON.stringify([...notes(),{section, passage:el('context').value,question:el('question').value}]));
      renderNotes(); el('status').textContent = 'Annotation saved on this device.';
    } catch { el('status').textContent = 'Storage unavailable. Copy your prompt to keep it.'; }
  };
  el('run').onclick = async () => {
    const text = promptText();
    if (!text) return;
    el('run').disabled = true;
    el('copy').hidden = true;
    el('answer').textContent = '';
    el('status').textContent = 'Reading your selection…';
    try {
      const payload = {prompt:text};
      if (!el('preview').hidden) payload.image=el('preview').src;
      else if (image?.naturalWidth) {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 1200 / Math.max(image.naturalWidth,image.naturalHeight));
        canvas.width = Math.round(image.naturalWidth*scale);
        canvas.height = Math.round(image.naturalHeight*scale);
        canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
        payload.image = canvas.toDataURL('image/jpeg',0.75);
      }
      const endpoint = document.querySelector('meta[name="portal-ask-endpoint"]').content;
      const response = await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(60000)});
      const data = await response.json();
      if (!response.ok || !data.answer) throw Error(data.error || 'Unable to answer. Try again.');
      if (text === promptText()) {
        el('answer').textContent = data.answer;
        el('copy').hidden = false;
        el('status').textContent = 'AI response';
      }
    } catch (error) {el('status').textContent = error.message || 'Unable to reach the AI service.';}
    finally {el('run').disabled = false;}
  };
})();
