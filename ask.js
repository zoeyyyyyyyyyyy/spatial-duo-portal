(() => {
  const el = key => document.getElementById('ask-' + key);
  const main = document.querySelector('main');
  let section = 'Research portal', source = '';
  function select(text, node) {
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
    if (caption || alt) select([alt,caption].filter(Boolean).join('\n'), figure);
  });
  el('toggle').onclick = () => {
    const panel = el('panel');
    panel.hidden = !panel.hidden;
    el('toggle').textContent = panel.hidden ? 'Open' : 'Close';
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
    const text = promptText();
    if (!text) return;
    try { await navigator.clipboard.writeText(text); el('status').textContent = 'Prompt copied.'; }
    catch { el('answer').textContent = text; el('status').textContent = 'Select and copy the prompt below.'; }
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
    let session;
    el('run').disabled = true;
    el('answer').textContent = '';
    try {
      if (!window.LanguageModel || await LanguageModel.availability() === 'unavailable') throw Error();
      el('status').textContent = 'Preparing on-device AI…';
      session = await LanguageModel.create();
      const result = await session.prompt(text);
      if (text === promptText()) {el('answer').textContent = result; el('status').textContent = 'On-device AI response';}
    } catch { el('status').textContent = 'On-device AI is unavailable here. Choose Copy prompt, then paste it into ChatGPT.'; }
    finally {session?.destroy();el('run').disabled = false;}
  };
})();
