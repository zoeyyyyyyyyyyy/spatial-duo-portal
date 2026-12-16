import { liquid } from "./bencho.js?v=20261216results3";
import relay from "./relay-results.js?v=20261216results3";
import visit from "./visit-data.js?v=20261216results3";
const planWindow = [668, 74, 510, 510 / 1.6];
const northeastDoor = [921, 57, 300, 300 / 1.6];
const southStart = [500, 235, 624, 624 / 1.6];
const southDoor = [616, 341, 248, 248 / 1.6];
const corridorWindow = [521, 201, 310, 310 / 1.6];
const secondWindow = [457, 123, 685, 685 / 1.6];
const stairsWindow = [606, 220, 386, 386 / 1.6];
const landmark = relay.memory[0];
const goal = relay.cases.northwest;
const from = goal.memory.checks[0].intervals[0][0];
const ink = getComputedStyle(document.documentElement);
const color = (k) => ink.getPropertyValue("--" + k).trim();
const path = (ps) => ps.map(([x, y], i) => (i ? "L" : "M") + x + " " + y).join(" ");
export function overlay(svg, d, second, clouds, settings, onMode, redraw) {
  const stage = svg.parentElement;
  const wrap = document.createElement("div");
  wrap.className = "visit-plot";
  svg.before(wrap);
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  const base = svg.cloneNode(false);
  base.setAttribute("aria-hidden", "true");
  base.classList.add("visit-base");
  base.removeAttribute("role");
  base.append(...Array.from(svg.children).slice(0, 2));
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d");
  wrap.append(base, canvas, svg);
  const NS = svg.namespaceURI;
  const guide = document.createElementNS(NS, "g");
  guide.classList.add("visit-ink");
  svg.querySelector(".rp-live").before(guide);
  const label = document.createElement("span");
  label.className = "stair-label";
  label.textContent = second ? "Stairs · first visit" : "Stairs";
  label.hidden = true;
  wrap.append(label);
  const estimate = d.entries.new.find((e) => e.state === "confirmed")?.t ?? 0;
  const detail = document.createElement("details");
  detail.className = "scan-gap";
  detail.innerHTML = '<summary>How close are the scans to walls on the plan?</summary><p class="scan-readout"></p><p>We measure from each upright surface in the scan to the nearest wall on the plan. A phone facing a column can show a larger gap than one facing a wall.</p><p>The two phones share one path. These gaps cannot tell us how accurately we located the walker.</p><p></p>';
  stage.after(detail);
  const gap = detail.querySelector(".scan-readout"), explain = detail.lastElementChild;
  let buttons = [], layer;
  if (d.out) {
    const group = document.createElement("div");
    group.className = "seg scan-fit";
    group.setAttribute("aria-label", "Place the scan and blue path");
    group.setAttribute("role", "group");
    group.innerHTML = '<button type="button">Replay</button><button type="button">Offline fit</button>';
    wrap.append(group);
    buttons = [...group.querySelectorAll("button")];
    buttons.forEach((b, i) => b.onclick = () => {
      settings.fit = !!i;
      onMode(settings.single);
    });
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(!!i === settings.fit)));
    liquid(group);
  } else {
    layer = document.createElement("button");
    layer.type = "button";
    layer.className = "vs-layer";
    layer.innerHTML = '<span aria-hidden="true"></span>LiDAR on map';
    layer.setAttribute("aria-pressed", String(settings.points));
    layer.onclick = () => {
      settings.points = !settings.points;
      layer.setAttribute("aria-pressed", String(settings.points));
      refresh();
    };
    wrap.append(layer);
  }
  const stairsAt = d.tracks.new.find((p) => p.t >= 100)?.t;
  let t = 0, close = false, main, prior, disposed = false, cache = "", pending = 0, failed = false;
  const refresh = () => {
    if (!disposed && !pending) pending = requestAnimationFrame(render);
  };
  clouds[+second].then((x) => {
    if (disposed) return;
    main = x;
    redraw();
    refresh();
  }).catch(() => {
    failed = true;
    refresh();
  });
  if (second) clouds[0].then((x) => {
    prior = x;
    refresh();
  }).catch(() => {
    failed = true;
    refresh();
  });
  const tint = ["zoe", "lisa"].map((k) => color(k).slice(1).match(/../g).map((n) => parseInt(n, 16)));
  const stamp = document.createElement("canvas"), pen = stamp.getContext("2d");
  function paint(ranges, remembered, unit, tx, ty, dpr) {
    if (!ranges.some((r) => r.end > r.start)) return;
    const size = Math.max(1, Math.round(Math.min(2.4 * dpr, Math.max(1.1 * dpr, unit * 0.52))));
    const nx = stamp.width = Math.ceil(canvas.width / size), ny = stamp.height = Math.ceil(canvas.height / size);
    const surface = pen.createImageData(nx, ny), data = surface.data;
    const depth = new Float32Array(nx * ny).fill(-Infinity);
    for (const { cloud: { x, y, z, raw, phone }, start, end } of ranges) {
      for (let j = start; j < end; j++) {
        const i = Math.floor((x[j] * unit + tx) / size), k = Math.floor((y[j] * unit + ty) / size);
        if (i < 0 || i >= nx || k < 0 || k >= ny) continue;
        const index = i + k * nx;
        if (depth[index] >= z[j]) continue;
        depth[index] = z[j];
        for (let c = 0; c < 3; c++) data[4 * index + c] = remembered ? 95 + 7 * c : settings.tint ? tint[phone][c] : raw.getUint8(j * 9 + 6 + c) * 0.88;
        data[4 * index + 3] = remembered ? z[j] > -0.8 ? 150 : 68 : z[j] > -0.8 ? 248 : 155;
      }
    }
    pen.putImageData(surface, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(stamp, 0, 0, nx * size, ny * size);
  }
  const placements = (set, time, single, fit) => (set?.[fit ? "corrected" : "replay"] || []).flatMap((cloud) => cloud && settings.phones[cloud.phone] ? [{ cloud, ...cloud.at(time, single) }] : []);
  function stats(ranges, fit) {
    detail.hidden = !settings.points || !ranges.some((row) => row.end > row.start);
    if (detail.hidden) return;
    const readings = ranges.map(({ cloud, cut, index, start, end }) => {
      const value = cloud.frames[index]?.summary?.[cut === index ? 1 : 0];
      const median = value == null ? "too few returns" : value + " m";
      return "Phone " + (cloud.phone ? "B" : "A") + " " + (end === start ? "no points" : median);
    });
    const scope = settings.single ? "Latest frame per phone" : "Scans so far";
    gap.textContent = scope + " · Median distance · " + readings.map((value) => value.replaceAll(" ", " ")).join(" · ");
    explain.textContent = d.out ? fit ? "We used the whole walk to place the scans on the plan. This does not change when the system confirmed the entrance or suggested a turn." : "Replay uses the position available at each moment. We aligned the two phones after the walk." : "We placed the scans on the plan after the walk. The system estimated the route separately.";
  }
  function render() {
    pending = 0;
    if (disposed || !wrap.clientWidth) return;
    const box = svg.getAttribute("viewBox");
    base.setAttribute("viewBox", box);
    const hasMark = d.out && (second ? t >= 30 : t >= stairsAt);
    const guiding = second && t >= estimate && t < relay.arrival;
    const active = guiding && t >= from && t < goal.memory.checks[0].intervals[0][1];
    const fit = settings.fit && !close;
    const current = placements(main, t, settings.single, fit);
    const saved = placements(prior, Infinity, false, fit);
    const rect = svg.getBoundingClientRect(), m = svg.getScreenCTM();
    if (!m || !rect.width || !rect.height) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const unit = m.a, dx = m.e - rect.left, dy = m.f - rect.top;
    const key = [box, rect.width, rect.height, settings.points, settings.tint, settings.phones, fit, ...[...current, ...saved].map((r) => [r.cloud.phone, r.start, r.end]), failed, hasMark, guiding, active, close, t >= estimate, dpr].join(" ");
    if (cache === key) return;
    cache = key;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    if (settings.points) {
      paint(saved, true, unit * dpr, dx * dpr, dy * dpr, dpr);
      paint(current, false, unit * dpr, dx * dpr, dy * dpr, dpr);
    }
    const total = (rows) => settings.points ? rows.reduce((sum, r) => sum + r.end - r.start, 0) : 0;
    stage.dataset.cloud = failed ? "missing" : !settings.points ? "off" : !main ? "loading" : total(current) ? "placed" : "waiting";
    stage.dataset.projected = String(total(current));
    for (const [i, k] of ["phoneA", "phoneB"].entries()) stage.dataset[k] = String(total(current.filter((r) => r.cloud.phone === i)));
    stage.dataset.prior = String(total(saved));
    stage.dataset.fit = d.out ? fit ? "offline" : "replay" : "reference";
    stats(current, fit);
    if (!d.out) return;
    buttons[0].parentElement.hidden = close || second && t < estimate || !main;
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(!!i === fit)));
    const [ax, ay] = landmark;
    let marks = "";
    if (!close && second) {
      const savedPath = fit && prior?.path ? prior.path.map((p) => [p.x, p.y]) : visit.planPrior;
      marks += '<path class="prior-walk" d="' + path(savedPath) + '"/>';
      if (guiding) marks += '<path class="turn-plan" d="' + path(goal.route) + '"/>';
    }
    if (hasMark && !close) {
      for (const [x, y] of relay.memory)
        marks += '<circle class="vs-step" cx="' + x + '" cy="' + y + '" r="' + 4 / unit + '"/>';
      if (active) marks += '<path class="visit-arrow" transform="translate(' + ax + " " + ay + ") scale(" + 1 / unit + ')" d="M0 20 V8 Q0 0 -8 0 H-23 M-15 -7 L-23 0 L-15 7"/>';
    }
    guide.innerHTML = marks;
    label.hidden = !hasMark || close;
    if (!label.hidden) {
      label.style.left = unit * ax + dx + "px";
      label.style.top = unit * ay + dy + "px";
    }
  }
  const ro = new ResizeObserver(refresh);
  ro.observe(wrap);
  const mo = new MutationObserver(refresh);
  mo.observe(svg, { attributes: true, attributeFilter: ["viewBox"] });
  return {
    frame(now, zoom) {
      t = now;
      close = zoom;
      refresh();
      if (!d.out) return null;
      if (!second) return t < estimate + 3 ? northeastDoor : planWindow;
      if (settings.wide) return null;
      if (t < 30) return southStart;
      if (t >= 442.58 && t < estimate + 6) return southDoor;
      if (t < estimate) return null;
      return t < 484.76 ? stairsWindow : t < 509 ? corridorWindow : secondWindow;
    },
    track() {
      if (!main?.path || !settings.fit || close) return null;
      const fitted = main.path;
      if (t < fitted[0].t) return null;
      const past = fitted.filter((p) => p.t <= t + 1e-6);
      const a = past.at(-1), b = fitted[past.length];
      if (b && t > a.t) {
        const f = (t - a.t) / (b.t - a.t);
        past.push({ t, x: a.x + f * (b.x - a.x), y: a.y + f * (b.y - a.y) });
      }
      return past;
    },
    mode: onMode,
    dispose() {
      disposed = true;
      ro.disconnect();
      mo.disconnect();
      cancelAnimationFrame(pending);
    }
  };
}
