import * as T from "three";
import { OrbitControls } from "orbit";
import { stage, addGround } from "../viewer-kit.js?v=20261216results3";
const q = (id) => document.getElementById(id), views = [], cache = {};
let syncing = false, current = null, serial = 0;
const comparison = { left: "Earlier alignment", right: "Revised alignment" };
const notes = {
  parallel: {
    ...comparison,
    verdict: "The scans line up more closely in some sections.",
    metric: "Across 260 matched details held out for testing, the median gap between the two scans fell from 19.0 cm to 4.25 cm.",
    detail: "The revised result put 169 of 260 matches within 6 cm of each other. A separate earlier version reached 201 of 260. We could not check the stretch from 30 to 40 seconds, and the scans still diverged later in the walk."
  },
  "sixty-01": {
    ...comparison,
    verdict: "The two scans agreed more closely overall in the sample.",
    metric: "Across five pairs of frames, the depth difference fell from 8.3 cm to 6.0 cm for the same 8,498 samples on near-vertical surfaces.",
    detail: "The samples came from overlapping views on one walk. Many nearby samples describe the same surface. These five moments leave the rest of the route unverified."
  },
  "sixty-02": {
    ...comparison,
    verdict: "We could check just one moment on this route.",
    metric: "For the same 1,608 depth samples on near-vertical surfaces, the difference fell from 8.3 cm to 1.9 cm.",
    detail: "All 1,608 samples came from a single pair of frames held out for testing. We cannot tell whether the improvement lasted for the rest of the walk."
  },
  "sixty-03": {
    ...comparison,
    verdict: "Too little overlap to confirm an improvement.",
    metric: "Only seven samples on near-vertical surfaces were shared. Across the full scans, the surfaces lined up less well in the revised view.",
    detail: "On this straight stretch, the floors can line up while the walls remain offset. A separate result implied a physically implausible 1.5 m gap between the phones and was rejected. Both displayed alignments remain unverified."
  }
};
const singleAndPair = {
  left: "Phone A alone",
  right: "Phone A + Phone B",
  verdict: "How much surface does the second phone add?",
  metric: "The left view shows Phone A alone. The right view shows both scans together. Hide either phone to see which surfaces it captured.",
  detail: "We have no independent measurement of alignment accuracy for this recording. Check the edges of parallel walls for offsets."
};
for (const id of ["left", "right"]) {
  const el = q(id), renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  el.appendChild(renderer.domElement);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(48, 1, 0.02, 500), control = new OrbitControls(camera, renderer.domElement), v = { id, el, renderer, scene, camera, control, parts: [] };
  views.push(v);
  v.kit = stage(el, { camera, control, home: () => reset(), getBox: () => {
    const b = new T.Box3();
    for (const p of v.parts) if (p.visible) b.expandByObject(p);
    return b;
  } });
  control.addEventListener("change", () => {
    if (!syncing) {
      syncing = true;
      for (const w of views) if (w !== v) {
        w.camera.position.copy(v.camera.position);
        w.control.target.copy(v.control.target);
        w.camera.quaternion.copy(v.camera.quaternion);
        w.control.update();
      }
      syncing = false;
    }
    render();
  });
  new ResizeObserver(() => {
    renderer.setSize(el.clientWidth, el.clientHeight);
    camera.aspect = el.clientWidth / el.clientHeight;
    camera.updateProjectionMatrix();
    render();
  }).observe(el);
}
function render() {
  for (const v of views) v.renderer.render(v.scene, v.camera);
}
const modelSection = q("models");
const modelStyle = getComputedStyle(modelSection);
const deviceColors = {
  PhoneA: new T.Color(modelStyle.getPropertyValue("--zoe-color").trim()),
  PhoneB: new T.Color(modelStyle.getPropertyValue("--lisa-color").trim())
};
if (new URLSearchParams(location.search).get("colors") === "device") {
  q("colors").value = "device";
}
function recolor() {
  const colorMode = q("colors").value;
  modelSection.dataset.colors = colorMode;
  for (const b of document.querySelectorAll("#colorseg button")) b.setAttribute("aria-checked", b.dataset.v === colorMode);
  q("pointsize").style.setProperty("--fill", 100 * (q("pointsize").value - 1) / 4 + "%");
  q("size-value").textContent = Number(q("pointsize").value).toFixed(1) + " px";
  const size = Number(q("pointsize").value);
  const pixel = new T.Color();
  for (const view of views) {
    for (const points of view.parts) {
      const { dev, data } = points.userData;
      const colors = points.geometry.attributes.color;
      if (points.userData.colorMode !== colorMode) {
        const deviceColor = deviceColors[dev];
        for (let i = 0; i < colors.count; i++) {
          const rgb = data.rgb[i];
          const tint = colorMode === "device" ? deviceColor : pixel.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, T.SRGBColorSpace);
          colors.setXYZ(i, tint.r, tint.g, tint.b);
        }
        colors.needsUpdate = true;
        points.userData.colorMode = colorMode;
      }
      points.visible = q(dev).checked;
      points.material.size = size;
    }
  }
  render();
}
function orientForDisplay(key, scan) {
  if (!["run-up15", "run-up30"].includes(key)) return scan;
  const combined = Object.fromEntries(Object.entries(scan.combined).map(([device, cloud]) => [
    device,
    { ...cloud, xyz: cloud.xyz.map(([x, y, z]) => [x, -y, -z]) }
  ]));
  return { ...scan, combined };
}
function reset() {
  if (!current) return;
  const p = (current.combined || current.models.new).PhoneA.xyz, ss = [0, 1, 2].map((k) => p.map((v) => v[k]).sort((a, b) => a - b)), lo = ss.map((v) => v[Math.floor(v.length * 0.01)]), hi = ss.map((v) => v[Math.floor(v.length * 0.99)]), center = new T.Vector3(...lo.map((v, i) => (v + hi[i]) / 2)), size = new T.Vector3(...hi.map((v, i) => v - lo[i])).length();
  syncing = true;
  for (const v of views) {
    v.control.target.copy(center);
    v.camera.position.copy(center).add(new T.Vector3(size * 0.65, size * 0.55, size * 0.65));
    v.control.update();
  }
  syncing = false;
  render();
}
async function load() {
  const key = q("dataset").value, n = ++serial;
  q("loadStatus").textContent = "Loading recorded point clouds…";
  try {
    if (!cache[key]) {
      const r = await fetch("data/" + key + ".json");
      if (!r.ok) throw new Error("Could not load scan data");
      cache[key] = orientForDisplay(key, await r.json());
    }
    if (n !== serial) return;
    current = cache[key];
    for (const v of views) {
      for (const p of v.parts) {
        v.scene.remove(p);
        p.geometry.dispose();
        p.material.dispose();
      }
      v.parts = [];
      const m = current.combined ? v.id === "left" ? { PhoneA: current.combined.PhoneA } : current.combined : current.models[v.id === "left" ? "old" : "new"];
      for (const dev of Object.keys(m)) {
        const data = m[dev], g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(data.xyz.flat(), 3));
        g.setAttribute("color", new T.Float32BufferAttribute(new Float32Array(data.xyz.length * 3), 3));
        const p = new T.Points(g, new T.PointsMaterial({ size: +q("pointsize").value, sizeAttenuation: false, vertexColors: true }));
        p.userData = { dev, data };
        v.scene.add(p);
        v.parts.push(p);
      }
      if (v.grid) {
        v.scene.remove(v.grid);
        v.grid.geometry.dispose();
      }
      const gb = new T.Box3();
      for (const p of v.parts) gb.expandByObject(p);
      v.grid = addGround(v.scene, gb);
    }
    const note = notes[key] || singleAndPair;
    q("leftTitle").textContent = note.left;
    q("rightTitle").textContent = note.right;
    q("verdict").textContent = note.verdict;
    q("metricExplanation").textContent = note.metric;
    q("resultDetail").textContent = note.detail;
    recolor();
    reset();
    if (current.combined) {
      q("loadStatus").textContent = "PhoneA alone on the left, both phones on the right.";
    } else q("loadStatus").textContent = "Both phones in each view, " + (current.models.new.PhoneA.xyz.length + current.models.new.PhoneB.xyz.length).toLocaleString() + " points each.";
  } catch (e) {
    q("loadStatus").textContent = "The scan could not load. Please reload this page or use the local copy. " + e.message;
  }
}
const requested = new URLSearchParams(location.search).get("model");
if ([...q("dataset").options].some((o) => o.value === requested)) q("dataset").value = requested;
q("dataset").onchange = load;
for (const b of document.querySelectorAll("#colorseg button")) b.onclick = () => {
  q("colors").value = b.dataset.v;
  q("colors").dispatchEvent(new Event("input"));
};
for (const id of ["colors", "PhoneA", "PhoneB", "pointsize"]) q(id).oninput = recolor;
q("reset").onclick = reset;
q("expand").onclick = () => {
  const on = q("models").classList.toggle("expanded");
  q("expand").textContent = on ? "Exit expanded view" : "Expand viewer";
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    q("models").classList.remove("expanded");
    q("expand").textContent = "Expand viewer";
  }
});
load();
