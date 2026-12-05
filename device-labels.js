// Archived recordings keep their original device keys. Translate them at display time.
(() => {
  const label = text => text.replace(/\b(Zoe|Lisa)\b(?!\s+(?:Zhang|Fan)\b)(?:[’']s phone)?/g,
    (_, device) => device === 'Zoe' ? 'Phone A' : 'Phone B');
  function updateText(node) {
    const parent = node.parentElement;
    if (!parent || parent.closest('script,style,textarea,code,pre')) return;
    const next = label(node.data);
    if (next === node.data) return;
    if (parent.tagName === 'OPTION' && !parent.hasAttribute('value')) parent.value = parent.value;
    node.data = next;
  }
  function attributes(element) {
    for (const name of ['alt', 'title', 'aria-label']) {
      const value = element.getAttribute(name);
      if (value && label(value) !== value) element.setAttribute(name, label(value));
    }
  }
  function visit(node) {
    if (node.nodeType === Node.TEXT_NODE) return updateText(node);
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    attributes(node);
    node.querySelectorAll('[alt],[title],[aria-label]').forEach(attributes);
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) updateText(walker.currentNode);
  }
  visit(document.body);
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') attributes(record.target);
      else if (record.type === 'characterData') updateText(record.target);
      else record.addedNodes.forEach(visit);
    }
  }).observe(document.body, {subtree:true,childList:true,characterData:true,attributes:true,
    attributeFilter:['alt','title','aria-label']});
})();
