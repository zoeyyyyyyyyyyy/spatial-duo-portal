(() => {
  const el = key => document.getElementById('ask-' + key);
  const main = document.querySelector('main');
  let image = null;
  let section = 'Research portal', source = '';
  function select(text, node, figureImage = null) {
    image = figureImage;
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
    if (!selection.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    if (!main.contains(range.commonAncestorContainer)) return;
    const node = range.startContainer;
    select(selection.toString().trim(), node.nodeType === 1 ? node : node.parentElement);
  });
  main.addEventListener('click', event => {
    if (!getSelection().isCollapsed) return;
    const target = event.target.closest('figure,img,table');
    if (!target) return;
    const figure = target.closest('figure') || target;
    const caption = figure.innerText?.trim() || '';
    const alt = (figure.matches('img') ? figure : figure.querySelector('img'))?.alt || '';
    if (caption || alt) select([alt,caption].filter(Boolean).join('\n'), figure, figure.matches('img') ? figure : figure.querySelector('img'));
  });
  el('toggle').onclick = () => {
    const panel = el('panel');
    panel.hidden = !panel.hidden;
    el('toggle').textContent = panel.hidden ? 'Ask AI' : 'Close';
    el('toggle').setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) el('question').focus();
  };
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
      if (image?.naturalWidth) {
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
