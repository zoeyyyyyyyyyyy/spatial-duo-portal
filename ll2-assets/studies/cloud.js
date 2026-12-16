import * as THREE from "three";
import { OrbitControls } from "../../vendor/OrbitControls.js";
import { prepareSamples, drawCount } from "./samples.js";
import { stage, addGround } from "../../viewer-kit.js?v=20261216results3";
const mode = document.querySelector("#mode"), panels = document.querySelector("#panels");
const status = document.querySelector("#status"), trail = document.querySelector("#trail"), tint = document.querySelector("#tint");
const key = new URLSearchParams(location.search).get("run");
const currentOutdoor = key === "outdoor-20261129";
const outdoor = currentOutdoor || key === "outdoor";
const density = document.querySelector("#density"), size = document.querySelector("#size"), detail = document.querySelector("#detail");
const modes = document.querySelector("#modes"), displayBtn = document.querySelector("#display-btn"), displayPop = document.querySelector("#display");
const setPop = (open) => {
  displayPop.hidden = !open;
  displayBtn.setAttribute("aria-expanded", open);
  resize();
};
displayBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  setPop(displayPop.hidden);
});
document.addEventListener("click", (e) => {
  if (!displayPop.hidden && !e.target.closest(".vk-pop")) setPop(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !displayPop.hidden) {
    setPop(false);
    displayBtn.focus();
  }
});
let detailState = "Loading the full scan";
const samples = /* @__PURE__ */ new WeakMap();
let devices, views = [];
const alignments = /* @__PURE__ */ new Map();
const token = (n, f) => parseInt((getComputedStyle(document.documentElement).getPropertyValue(n).trim() || f).slice(1), 16);
const tones = { PhoneA: token("--zoe", "#f2762e"), PhoneB: token("--lisa", "#e0438f") };
const hex = (n) => "#" + n.toString(16).padStart(6, "0");
const resize = () => parent.postMessage({ topic: "spatial-cloud-height", height: document.body.scrollHeight + 6 }, location.origin);
new ResizeObserver(resize).observe(document.body);
async function load(url) {
  const response = await fetch(url);
  if (!response.ok) throw Error("File unavailable");
  return response.json();
}
function release() {
  for (const view of views) {
    view.observer.disconnect();
    view.control.dispose();
    view.scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    view.renderer.dispose();
    view.renderer.forceContextLoss();
  }
  panels.replaceChildren();
  views = [];
}
function setPoints(geometry, points) {
  geometry.setAttribute("position", new THREE.BufferAttribute(points.pos, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(points.linear, 3));
}
function updateControls() {
  document.querySelector("#density-value").textContent = density.value + "%";
  document.querySelector("#size-value").textContent = Number(size.value).toFixed(1) + "×";
  for (const r of [density, size]) r.style.setProperty("--fill", 100 * (r.value - r.min) / (r.max - r.min) + "%");
  let count = 0;
  for (const d of Object.values(devices)) count += drawCount(samples.get(d), Number(density.value));
  detail.textContent = detailState + ". " + count.toLocaleString() + " shown.";
  for (const view of views) view.draw();
}
async function loadDetail(model, modelURL) {
  try {
    const entries = model.detailLayers || (await load("dense/manifest.json"))[key];
    const base = new URL(model.detailLayers ? modelURL : "dense/", location.href);
    if (!entries) {
      detailState = "Preview";
      return;
    }
    const all = await Promise.all(Object.entries(devices).map(async ([id, d]) => {
      const entry = entries[id];
      if (!entry) throw Error("Device missing");
      const response = await fetch(new URL(entry.file, base));
      if (!response.ok) throw Error("Download unavailable");
      return [d, prepareSamples(await response.arrayBuffer(), entry)];
    }));
    for (const [device, points] of all) samples.set(device, points);
    detailState = "Measured points, one per 3 cm cube";
  } catch {
    detailState = "The full scan did not load. This is a preview";
  } finally {
    updateControls();
  }
}
function makePanel(title, items, alignment) {
  const section = document.createElement("section"), label = document.createElement("h3"), cap = document.createElement("p");
  label.className = "vk-title";
  cap.className = "vk-legend";
  label.textContent = title;
  panels.append(section);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(48, 1, 0.025, 1100);
  renderer.domElement.setAttribute("aria-label", title + ". Drag to rotate, right-drag to pan, scroll to zoom");
  section.append(renderer.domElement, label, cap);
  const box = new THREE.Box3(), control = new OrbitControls(cam, renderer.domElement), lines = [], clouds = [];
  for (const d of items) {
    const geom = new THREE.BufferGeometry();
    setPoints(geom, samples.get(d));
    const cloud = new THREE.Points(geom, new THREE.PointsMaterial({ size: outdoor ? 0.09 : 0.052, vertexColors: true }));
    const group = new THREE.Group();
    group.add(cloud);
    clouds.push({ cloud, d });
    for (const segment of d.trackSegments || [d.track]) {
      if (segment.length < 2) continue;
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(segment.map((p) => new THREE.Vector3(...p))), new THREE.LineBasicMaterial({ color: tones[d.name], depthTest: false }));
      line.renderOrder = 2;
      group.add(line);
      lines.push(line);
    }
    if (alignment && d === alignment.sourceDevice) group.applyMatrix4(new THREE.Matrix4().set(...alignment.matrix.flat()));
    scene.add(group);
    box.expandByObject(group);
  }
  addGround(scene, box);
  stage(section, { camera: cam, control, box });
  let lastWidth = 0, lastHeight = 0;
  const draw = () => {
    const el = renderer.domElement, w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    if (w !== lastWidth || h !== lastHeight) {
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      lastWidth = w;
      lastHeight = h;
    }
    for (const l of lines) l.visible = trail.checked;
    const captions = [];
    for (const { cloud, d } of clouds) {
      const points = samples.get(d);
      if (cloud.geometry.attributes.position.array !== points.pos) {
        cloud.geometry.dispose();
        cloud.geometry = new THREE.BufferGeometry();
        setPoints(cloud.geometry, points);
      }
      const count = drawCount(points, Number(density.value));
      cloud.geometry.setDrawRange(0, count);
      cloud.material.size = (outdoor ? 0.075 : 0.045) * Number(size.value);
      if (cloud.material.vertexColors === tint.checked) {
        cloud.material.vertexColors = !tint.checked;
        cloud.material.needsUpdate = true;
      }
      cloud.material.color.set(tint.checked ? tones[d.name] : 16777215);
      captions.push('<span style="--c:' + hex(tones[d.name]) + '"><i></i>' + d.name + " · " + count.toLocaleString() + " pts</span>");
    }
    const caption = captions.join("") + '<span class="grid"><i></i>1 m grid</span>';
    if (cap.innerHTML !== caption) cap.innerHTML = caption;
    renderer.render(scene, cam);
  };
  control.addEventListener("change", draw);
  const observer = new ResizeObserver(draw);
  observer.observe(section);
  views.push({ renderer, scene, control, draw, observer });
  draw();
}
function show() {
  release();
  try {
    const layers = Object.values(devices).sort((a, b) => Number(a.name !== "PhoneA") - Number(b.name !== "PhoneA"));
    const alignment = alignments.get(mode.value);
    if (alignment) makePanel(mode.selectedOptions[0].textContent, layers, alignment);
    else for (const d of layers) makePanel(d.name, [d], null);
    status.textContent = alignment?.note || (outdoor && !currentOutdoor ? "Each phone’s scan on its own. Phone A lost track at the start, so its path begins a little later." : "Each phone’s scan on its own, before we join them.");
    for (const b of modes.children) b.setAttribute("aria-checked", b.dataset.v === mode.value);
  } catch {
    status.textContent = "This browser cannot show 3D. Try another one.";
  }
  resize();
}
function addAlignment(key2, title, fit, note) {
  if (!fit?.matrix) return false;
  const matrix = fit.matrix;
  if (matrix.length !== 4 || !matrix.every((row) => row.length === 4 && row.every(Number.isFinite))) return false;
  const byNameOrId = (id, name) => devices[id] || devices[name] || Object.values(devices).find((d) => d.name === name);
  const sourceDevice = byNameOrId(fit.sourceID, fit.source), targetDevice = byNameOrId(fit.targetID, fit.target);
  if (!sourceDevice || !targetDevice || sourceDevice === targetDevice) return false;
  alignments.set(key2, { matrix, sourceDevice, note });
  mode.add(new Option(title, key2));
  return true;
}
try {
  let row, modelURL;
  if (currentOutdoor) modelURL = "../outdoor-20261129/cloud.json";
  else if (outdoor) modelURL = "outdoor-cloud.json";
  else {
    const list = await load("../results.json");
    row = list.find((x) => String(x.mm) === key);
    if (!row) throw Error("Unknown recording");
    modelURL = "../../models/" + row.s + ".json";
  }
  const model = await load(modelURL);
  if (currentOutdoor) {
    devices = Object.fromEntries(model.devices.map((d) => [d.name, d]));
    const base = new URL(modelURL, location.href);
    await Promise.all(Object.values(devices).map(async (d) => {
      const r = await fetch(new URL(d.points, base));
      if (!r.ok) throw Error("Point cloud unavailable");
      samples.set(d, prepareSamples(await r.arrayBuffer(), d));
      const cuts = [0, ...new Set((d.breaks || []).filter((i) => i > 0 && i < d.trajectory.length).sort((a, b) => a - b)), d.trajectory.length];
      d.trackSegments = cuts.slice(1).map((end, i) => d.trajectory.slice(cuts[i], end));
    }));
    detailState = "Color and depth from the complete walk";
  } else {
    devices = model.devices;
    for (const d of Object.values(devices)) samples.set(d, prepareSamples(d.points));
  }
  mode.add(new Option("Each phone by itself", "pair"));
  const legacyFit = (matrix) => ({ matrix, source: "PhoneB", target: "PhoneA" });
  const reg = model.registration;
  if (currentOutdoor && ["candidate", "verified"].includes(reg?.status) && Array.isArray(reg.matrix)) {
    const m = reg.matrix.length === 16 ? Array.from({ length: 4 }, (_, i) => reg.matrix.slice(4 * i, 4 * i + 4)) : reg.matrix;
    const verified = reg.status === "verified";
    const note = verified ? "The two scans fit each other on details kept aside for testing." : "We are not sure this fit is right. Compare it with each phone by itself.";
    if (addAlignment("motion", verified ? "Joined and checked" : "Joined, not checked yet", legacyFit(m), note) && verified) mode.value = "motion";
  }
  const motion = model.alignment || legacyFit(row?.matrix);
  const hasMotion = addAlignment("rig", "Joined by movement", motion, "Lined up by comparing how the two phones moved.");
  const visual = model.visualAlignment || legacyFit(row?.audit?.matrix);
  const hasVisual = addAlignment("visual", "Joined by pictures and depth", visual, "Lined up by matching details both phones saw.");
  if (outdoor && hasMotion) mode.value = "rig";
  if (outdoor && hasVisual && visual.preferred) mode.value = "visual";
  const requested = new URLSearchParams(location.search).get("cloud");
  if (requested && [...mode.options].some((option) => option.value === requested)) mode.value = requested;
  mode.disabled = false;
  mode.addEventListener("change", () => {
    show();
    parent.postMessage({ topic: "spatial-cloud-mode", run: key, mode: mode.value }, location.origin);
  });
  for (const input of [trail, tint]) input.addEventListener("change", () => views.forEach((v) => v.draw()));
  for (const slider of [density, size]) {
    const id = "spatial-cloud-" + slider.id;
    try {
      const stored = localStorage.getItem(id);
      if (stored !== null) slider.value = stored;
    } catch {
    }
    slider.addEventListener("input", () => {
      updateControls();
      try {
        localStorage.setItem(id, slider.value);
      } catch {
      }
    });
  }
  for (const o of mode.options) {
    const b = document.createElement("button");
    b.type = "button";
    b.role = "radio";
    b.dataset.v = o.value;
    b.textContent = o.textContent.replace("Merged · ", "Merged: ");
    b.addEventListener("click", () => {
      if (mode.value === o.value) return;
      mode.value = o.value;
      mode.dispatchEvent(new Event("change"));
    });
    modes.append(b);
  }
  show();
  updateControls();
  if (!currentOutdoor) loadDetail(model, modelURL);
} catch {
  status.textContent = "This point cloud could not load. Refresh to retry.";
  resize();
}
