import React from "react";
import {createRoot} from "react-dom/client";
import {VoiceBeam} from "voice-glow";

const panel = document.getElementById("ask-panel");
const mount = document.getElementById("ask-light");
let root;
function sync() {
  if (panel.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root?.unmount();
    root = undefined;
    return;
  }
  if (root) return;
  let began = 0;
  function motion() {
    if (panel.dataset.phase !== "thinking") {
      began = 0;
      return {gather: 0, offset: 0, heldLevel: 0};
    }
    const now = performance.now();
    began ||= now;
    const t = Math.min(1, (now - began) / 2000);
    return {gather: Math.min(1,t*6), offset: -1.1+2.2*t*t*(3-2*t), heldLevel: .45};
  }
  function level() {
    const t=performance.now();
    return panel.dataset.phase === "speaking" ? .38+.12*Math.sin(t/140)+.08*Math.sin(t/83) : .1+.025*Math.sin(t/900);
  }
  root = createRoot(mount);
  root.render(<VoiceBeam reach={1.3} idle={0} theme="dark" level={level} motion={motion}
    colors={["#ff6a3d","#ff8a3d","#ff5252","#ffb03d","#ff7a59","#ffc861","#ff9a5c"]}
    bandColors={{core:"#ff7a3d",above:"#ff5252",mid:"#ffb03d",below:"#ffd27a"}}
    style={{width:"100%",height:"100%"}}><div style={{width:"100%",height:"100%",borderRadius:28}}/></VoiceBeam>);
}
new MutationObserver(sync).observe(panel,{attributes:true,attributeFilter:["hidden"]});
sync();
