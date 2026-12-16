import { studio } from "./floor-studio.js?v=20261216results3";
const host = document.getElementById("floor-model");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const $ = (s) => host.querySelector(s);
async function asset(file) {
  const res = await fetch(new URL("./ll2-assets/" + file + "?v=20261216results3", import.meta.url));
  if (!res.ok) throw Error(file);
  return res.json();
}
function scanSwitch(button, apply) {
  const rail = button.querySelector(".fm-rail"), knob = rail.firstElementChild;
  let on = true, x = 25, aim = x, v = 0, hover = false, raf, drag, moved = false;
  function tick() {
    v = (v + (aim - x) * 0.24) * 0.69;
    x += v;
    const rest = reduced.matches || Math.abs(aim - x) + Math.abs(v) < 0.02;
    if (rest) {
      x = aim;
      v = 0;
    }
    const stretch = 1 + Math.min(0.4, Math.abs(v) / 5) * 0.36;
    knob.style.transform = "translateX(" + x + "px) scale(" + stretch + "," + 1 / stretch + ") scale(" + (hover && !reduced.matches ? 1.035 : 1) + ")";
    raf = rest ? 0 : requestAnimationFrame(tick);
  }
  function to(next) {
    aim = next;
    if (!raf) tick();
  }
  function set(value) {
    on = value;
    button.setAttribute("aria-checked", String(on));
    to(on ? 25 : 3);
    apply(on);
  }
  button.onpointerenter = () => {
    hover = true;
    to(aim);
  };
  button.onpointerleave = () => {
    hover = false;
    to(aim);
  };
  button.onpointerdown = (e) => {
    moved = false;
    if (e.button !== 0 || !rail.contains(e.target)) return;
    drag = { start: e.clientX, origin: x };
    button.setPointerCapture(e.pointerId);
  };
  button.onpointermove = (e) => {
    if (!drag) return;
    const d = e.clientX - drag.start;
    if (Math.abs(d) > 3) moved = true;
    if (moved) to(clamp(drag.origin + d, 3, 25));
  };
  button.onpointerup = () => {
    if (drag && moved) set(aim > 14);
    drag = null;
  };
  button.onpointercancel = () => {
    drag = null;
    moved = false;
    to(on ? 25 : 3);
  };
  button.onclick = (e) => {
    if (!moved || !e.detail) set(!on);
    moved = false;
  };
}
async function start() {
  const box = $(".fm-map"), svg = $(".fm-lines"), canvas = $(".fm-map canvas");
  const [map, cells, checks, plan, approaches, transfer, links, placed] = await Promise.all(["floor-preview.json", "floor-cells.json", "route-checks.json", "floor-studio.json", "approach.json", "transfer.json", "linked-levels.json", "ll2-placements.json"].map(asset));
  const select = $(".fm-report select"), buttons = host.querySelectorAll(".fm-mode button");
  const from = $(".fm-from select");
  const doorNames = { S: "South", N: "North", W: "West", NW: "Northwest", NE: "Northeast" };
  const lower = links.lower, stage = $(".fm-stage");
  const levels = [...host.querySelectorAll(".fm-level button")];
  const paperLayer = document.createElementNS(svg.namespaceURI, "svg");
  paperLayer.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  paperLayer.setAttribute("aria-hidden", "true");
  const linked = () => select.value === "MDE";
  const target = () => linked() ? "Lift" : select.value;
  let origin = from.value, level = "both", visits = false;
  const toUpper = ([x, z]) => [491 + (x - 324) * 136 / 153.5, 240 + (z - 127) * 136 / 153.5];
  const records = ["nov11-60_02", "nov11-60_03"].map((k) => placed[k].ref.map(toUpper));
  const sign = toUpper([705, 352]);
  const visitButton = $(".fm-visits");
  const dots = $(".fm-points"), ink2d = dots.getContext("2d"), cloudButton = $(".fm-cloud"), note = $(".fm-scan-note");
  cloudButton.title = "Measured LiDAR points in camera colors, aligned after the walk";
  dots.before(paperLayer);
  const closer = $(".fm-closer"), ready = /* @__PURE__ */ new Map(), pending = /* @__PURE__ */ new Set(), failed = /* @__PURE__ */ new Set();
  const phones = document.createElement("div");
  phones.className = "rp-layers";
  phones.setAttribute("role", "group");
  phones.setAttribute("aria-label", "LiDAR sources in the floor model");
  const enabled = [true, true];
  const switches = ["zoe", "lisa"].map((token, i) => {
    const button = document.createElement("button");
    button.className = "rp-layer";
    button.type = "button";
    button.style.setProperty("--c", "var(--" + token + ")");
    button.innerHTML = '<i class="dev ' + token + '" aria-hidden="true"></i>Phone ' + (i ? "B" : "A");
    button.onclick = () => {
      if (!cloud) enabled.fill(false);
      enabled[i] = !enabled[i];
      cloud = enabled.some((on, j) => on && ready.get(active())?.available[j]);
      cloudButton.setAttribute("aria-pressed", String(cloud));
      updateCloud();
      draw();
    };
    phones.append(button);
    return button;
  });
  let cloud = true, walk = "nov11-60_02", image, pixels;
  const upperRun = () => origin === "NE" ? "outdoor" : origin === "S" ? "outdoor-20261129" : null;
  const active = () => level === "lower" ? walk : scan || origin === "NE" ? upperRun() : null;
  const shown = () => cloud ? active() : null;
  const scanRoute = (k) => ready.get(k)?.route || placed[k]?.ref.map(toUpper) || [];
  const pack = (v, j) => 4278190080 | v.getUint8(j + 8) << 16 | v.getUint8(j + 7) << 8 | v.getUint8(j + 6);
  async function points(key) {
    const lowerFloor = !key.startsWith("outdoor"), project = (p) => lowerFloor ? toUpper(p) : p;
    const { floorCloud } = await import("./duo-depth.js?v=20261216results3");
    const streams = await floorCloud(key), keep = [], available = [false, false];
    let route = null;
    streams.forEach((stream, phone) => {
      if (!stream) return;
      const { x: x2, y: y2, z: z2, raw } = stream, idx = [];
      for (let i = 0; i < x2.length; i++) if (Number.isFinite(x2[i] + y2[i] + z2[i])) idx.push(i);
      if (!idx.length) return;
      const stride = Math.max(1, Math.ceil(idx.length / 32e3)), heights = [];
      for (let j = 0; j < idx.length; j += stride) heights.push(z2[idx[j]]);
      const floor = heights.sort((p, q) => p - q)[Math.floor(heights.length * 0.03)];
      for (let j = 0; j < idx.length; j += stride) {
        const i = idx[j], up = z2[i] - floor;
        if (up > 2.2) continue;
        const [u, v] = project([x2[i], y2[i]]);
        keep.push([u, v, up * 5.625, pack(raw, 9 * i), phone]);
      }
      available[phone] = true;
      if (!route && stream.route?.length) route = stream.route.map(project);
    });
    if (!keep.length) throw Error("No placed points");
    keep.sort((p, q) => p[2] - q[2]);
    const n = keep.length, x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n), c = new Uint32Array(n), source = new Uint8Array(n);
    keep.forEach(([u, v, h, rgb, phone], i) => {
      x[i] = u;
      y[i] = v;
      z[i] = h;
      c[i] = rgb;
      source[i] = phone;
    });
    return { x, y, z, c, source, available, route };
  }
  function updateCloud() {
    const key = active(), set = ready.get(key);
    cloudButton.hidden = !active();
    closer.hidden = !cloud || !set;
    phones.hidden = !set;
    if (cloud && set && !set.available.some((on, i) => on && enabled[i])) enabled.fill(true);
    switches.forEach((b, i) => {
      b.disabled = !set?.available[i];
      b.setAttribute("aria-pressed", String(cloud && !b.disabled && enabled[i]));
      b.title = b.disabled ? "No placed LiDAR points" : "Show or hide this phone’s LiDAR points";
    });
    if (!upperRun() && level !== "lower") note.textContent = "No recorded walk used the " + doorNames[origin].toLowerCase() + " entrance. Choose South or Northeast for a scan.";
    else if (cloud && failed.has(key)) note.textContent = "The points did not load. Switch the point cloud off and on to retry.";
    else if (set && !set.available.every(Boolean)) note.textContent = "Only Phone " + (set.available[0] ? "A" : "B") + " has points on this map.";
    else note.textContent = "";
    note.hidden = !note.textContent;
  }
  function want() {
    const key = shown();
    if (key && !ready.has(key) && !pending.has(key)) {
      pending.add(key);
      failed.delete(key);
      points(key).then((set) => {
        ready.set(key, set);
        if (ready.size > 4) {
          for (const prev of ready.keys()) if (prev !== shown()) {
            ready.delete(prev);
            break;
          }
        }
        if (key === shown()) {
          updateCloud();
          if (!drag && !ride && !atStudio && !full) reset();
          draw();
        }
      }).catch(() => {
        failed.add(key);
        updateCloud();
      }).finally(() => pending.delete(key));
    }
    updateCloud();
  }
  const tell = () => document.dispatchEvent(new CustomEvent("floor:view", { detail: { level, origin, linked: linked() } }));
  const overview = $(".fm-overview"), compare = $(".fm-compare"), compass = $(".fm-north span");
  const actions = document.createElement("div");
  actions.className = "fm-actions";
  actions.append(cloudButton, closer, phones, visitButton, compare);
  $(".fm-key").after(actions);
  const car = document.createElement("button");
  car.type = "button";
  car.className = "fm-lift";
  car.hidden = true;
  car.innerHTML = '<span aria-hidden="true"></span>';
  box.insertBefore(car, overview);
  let atStudio = false, ride = null, returnPose = null;
  function landing(down) {
    atStudio = down;
    car.setAttribute("aria-label", down ? "Return to FL1" : "Take the elevator to LL2");
    car.classList.toggle("fm-up", down);
    car.firstChild.textContent = down ? "Drag to FL1" : "Drag to LL2";
  }
  function configure() {
    const lift = target() === "Lift";
    origin = lift ? from.value : "S";
    from.disabled = !lift;
    if (!lift) from.value = "S";
    const a = approaches[origin];
    map.routes.Lift = [a.route];
    map.markers.Lift = transfer.fl1.doors[1];
    checks.Lift = { path: a.raster, graph: { m: a.m }, raster: { m: a.shortM }, near: a.near };
    stage.toggleAttribute("data-linked", linked());
    $(".fm-level").hidden = !linked();
    $(".fm-evidence").hidden = !linked();
    $(".fm-unverified").hidden = !linked();
    box.dataset.mode = level;
    levels.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.level === level)));
    pose.travel = 0;
    ride = null;
    landing(false);
    car.hidden = level !== "both";
    $(".fm-toggle").hidden = level === "lower" || origin !== "S";
    $(".fm-compare").hidden = level === "lower";
    $(".fm-proposed").hidden = level === "lower";
    $(".fm-links").hidden = level !== "lower";
    visitButton.hidden = level !== "lower";
    host.querySelectorAll("[data-scan]").forEach((n) => n.hidden = !scan || level === "lower" || origin !== "S");
    want();
  }
  let renderer, scan = true, flat = false, full = false, alt = false, drag, frame, tween;
  const pose = { angle: 0, rise: 0, x: 0, y: 0, scale: 1, gap: 0, travel: 0 };
  const angles = { Lift: 0.23, N: 0.91, NE: 0.12, NW: -0.24, W: -0.49 };
  function fit() {
    if (linked()) {
      const both = level === "both", down = level === "lower", wide = ["NW", "W", "S"].includes(origin);
      const w2 = box.clientWidth, h2 = box.clientHeight;
      const angle2 = flat ? 0 : both ? wide ? 0.07 : -0.22 : down ? -0.2 : 0.18;
      const rise2 = both ? flat ? 0.77 : 0.47 : flat ? Math.PI / 2 : full ? 0.82 : 0.72;
      const sn2 = Math.sin(angle2), cs2 = Math.cos(angle2), se2 = Math.sin(rise2), ce = Math.cos(rise2);
      const street = links.street[origin];
      const upperPts = full ? [...plan.outline, ...street] : [...street, ...map.routes.Lift[0], map.markers[origin], ...transfer.fl1.shafts, ...scan && origin === "S" ? map.trace : [], ...scanRoute(shown())];
      const bottomPts = full ? lower.outline : [...lower.path, ...lower.room, ...lower.shafts, ...lower.court.slice(0, 3), sign, ...down && visits ? records.flat() : [], ...down && cloud ? scanRoute(walk) : []];
      const screen = (arr) => arr.map(([x, z]) => [x * cs2 - z * sn2, (x * sn2 + z * cs2) * se2]);
      const up = screen(upperPts), lo = screen(bottomPts);
      const min = (p, i) => Math.min(...p.map((q) => q[i])), max = (p, i) => Math.max(...p.map((q) => q[i]));
      const apart = both ? Math.max(w2 < 500 && wide ? 530 : 180, max(up, 1) - min(lo, 1) + (full ? 38 : 88)) : 0;
      const pts2 = [...down ? [] : up.map(([u3, v3]) => [u3, v3 - apart / 2]), ...level === "upper" ? [] : lo.map(([u3, v3]) => [u3, v3 + apart / 2])];
      const u2 = (min(pts2, 0) + max(pts2, 0)) / 2, v2 = (min(pts2, 1) + max(pts2, 1)) / 2 / se2;
      const scale2 = Math.min(
        4.1,
        w2 * (full ? 0.94 : both ? 0.76 : 0.69) / Math.max(max(pts2, 0) - min(pts2, 0), 108),
        (h2 - (w2 < 500 ? 132 : full ? 96 : 150)) / Math.max(max(pts2, 1) - min(pts2, 1), 105)
      );
      return { angle: angle2, rise: rise2, x: u2 * cs2 + v2 * sn2, y: -u2 * sn2 + v2 * cs2, scale: Math.max(0.14, scale2), gap: both ? apart / ce : 0 };
    }
    const angle = flat ? 0 : full ? 0.21 : angles[select.value], rise = flat ? Math.PI / 2 : full ? 0.84 : 0.64;
    const sn = Math.sin(angle), cs = Math.cos(angle), se = Math.sin(rise);
    const route = map.routes[select.value][0], pts = full ? plan.outline : [...route, map.markers[origin], map.markers[select.value], ...map.trace, ...scanRoute(shown())];
    const u = pts.map(([x, y]) => x * cs - y * sn), v = pts.map(([x, y]) => x * sn + y * cs);
    const a = Math.min(...u), b = Math.max(...u), c = Math.min(...v), d = Math.max(...v);
    const cx = (a + b) / 2, cy = (c + d) / 2;
    const w = box.clientWidth, h = box.clientHeight;
    const scale = full ? Math.min((w - 38) / (b - a), (h - 100) / ((d - c) * se + 14)) : Math.min(w * (w < 520 ? 0.65 : 0.63) / Math.max(80, b - a), h * 0.57 / Math.max(75, (d - c) * se), 3.3);
    const offset = (full ? 5 : 8) / scale;
    return { angle, rise, x: cx * cs + (cy - offset) * sn, y: -cx * sn + (cy - offset) * cs, scale, gap: 0 };
  }
  function paint() {
    frame = 0;
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    const { angle, rise, x: cx, y: cz, scale: s, travel } = pose;
    const sn = Math.sin(angle), cs = Math.cos(angle), se = Math.sin(rise), ce = Math.cos(rise);
    const gap = level === "both" ? pose.gap : 0;
    let baseHeight = gap / 2;
    const project = ([x, y], z = 0) => [
      +(w / 2 + s * ((x - cx) * cs - (y - cz) * sn)).toFixed(1),
      +(h / 2 + s * (((x - cx) * sn + (y - cz) * cs) * se - (z + baseHeight) * ce)).toFixed(1)
    ];
    const path = (pts, z = 0) => "M" + pts.map((p) => project(p, z)).join("L");
    let html = "";
    const line = (d, color, width, extra = "") => {
      html += '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + width + '" stroke-linecap="round" stroke-linejoin="round" ' + extra + "/>";
    };
    const dot = (p, r, color, stroke = 1.8) => {
      const [x, y] = project(p);
      html += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + color + '" stroke="white" stroke-width="' + stroke + '"/>';
    };
    function paper(model, z) {
      baseHeight = z;
      html += '<path d="' + path(model.outline) + 'Z" fill="white" stroke="#d4d8df"/>';
      html += '<path d="' + model.zones.map((r) => path(r) + "Z").join("") + '" fill="#f1f3f6"/>';
      for (const [area, tone] of [[model.room, "var(--blue-soft)"], [model.court, "var(--surface)"]]) {
        if (area) html += '<path d="' + path(area) + 'Z" fill="' + tone + '"/>';
      }
      const lines = [...model.walls.map((a) => [...a, 16.875]), ...model.details.map((a) => [...a, 8])];
      lines.sort(([a, b, c, d], [x, y, u, v]) => (a + c - x - u) * sn + (b + d - y - v) * cs);
      for (const [x, y, X, Y, height] of lines) {
        const q = [[x, y], [X, Y]], p = q.map((point) => project(point, height));
        html += '<path d="' + path(q) + "L" + p[1] + "L" + p[0] + 'Z" fill="#d7dce2" stroke="#c4cad4" stroke-width=".6"/>';
        line("M" + p.join("L"), "#a8afba", Math.max(0.9, s));
      }
    }
    if (renderer) {
      if (paperLayer.firstChild) paperLayer.replaceChildren();
      renderer(w, h, s, sn, cs, se, ce, cx, cz, level, gap, travel);
    } else {
      if (level !== "upper") paper(lower, -gap / 2);
      if (level !== "lower") {
        html += '<g opacity="' + (1 - 0.68 * travel) + '">';
        paper(plan, gap / 2);
        html += "</g>";
      }
      paperLayer.setAttribute("viewBox", "0 0 " + w + " " + h);
      paperLayer.innerHTML = html;
      html = "";
    }
    const set = ready.get(shown()), ratio = Math.min(2, devicePixelRatio || 1), W = Math.round(w * ratio), H = Math.round(h * ratio);
    if (dots.width !== W || dots.height !== H) {
      dots.width = W;
      dots.height = H;
      image = ink2d.createImageData(W, H);
      pixels = new Uint32Array(image.data.buffer);
    } else pixels.fill(0);
    if (set) {
      const lift = level === "lower" ? -gap / 2 : gap / 2, size = s * ratio > 3 ? 3 : 2, { x, y, z, c, source } = set;
      for (let i = 0; i < c.length; i++) {
        if (!enabled[source[i]]) continue;
        const dx = x[i] - cx, dy = y[i] - cz;
        const u = Math.round((w / 2 + s * (dx * cs - dy * sn)) * ratio), v = Math.round((h / 2 + s * ((dx * sn + dy * cs) * se - (z[i] + lift) * ce)) * ratio);
        if (u < 0 || v < 0 || u > W - size || v > H - size) continue;
        for (let q = 0; q < size; q++) for (let r = 0; r < size; r++) pixels[(v + q) * W + u + r] = c[i];
      }
    }
    ink2d.putImageData(image, 0, 0);
    dots.style.opacity = level === "both" ? 1 - 0.85 * travel : 1;
    baseHeight = gap / 2;
    compass.style.transform = "rotate(" + Math.atan2(sn, cs * se) + "rad)";
    const id = target(), route = map.routes[id][0], raster = checks[id].path;
    const small = w < 500, thin = full || small || level === "both";
    const amber = "var(--amber)", ink = "var(--ink)", blue = "var(--blue)";
    const dashed = (d) => {
      line(d, "white", 5.8, 'opacity=".95"');
      line(d, amber, 3.1, 'stroke-dasharray="3 6"');
    };
    const labels = [];
    const topStop = project(transfer.fl1.doors[1]), bottomStop = project(lower.doors[1], -gap);
    if (level === "both") {
      const x = topStop[0] * (1 - travel) + bottomStop[0] * travel;
      const y = topStop[1] * (1 - travel) + bottomStop[1] * travel;
      car.hidden = !ride && (x < 20 || x > w - 20 || y < 20 || y > h - 20);
      if (!car.hidden) {
        car.style.left = x + "px";
        car.style.top = y + "px";
        const left = x > w - 137;
        const overRoute = small && (!atStudio && y < h - 87 || atStudio && y > 89);
        const labelX = overRoute ? clamp(x, 55, w - 55) : x + (left ? -76 : 76);
        const labelY = overRoute ? y + (atStudio ? -48 : 48) : y;
        car.classList.toggle("fm-left", left);
        car.classList.toggle("fm-stack", overRoute);
        car.style.setProperty("--label-x", labelX - x + "px");
        labels.push([x, y, 52, 52], [labelX, labelY, 102]);
      }
      for (const [point, name] of [[topStop, "FL1"], [bottomStop, "LL2"]]) {
        const ty = point[1] + (small ? name === "FL1" ? 44 : -30 : -40);
        if (ty > 70 && ty < h - 48 && point[0] > 68) {
          html += '<text class="fm-guide" x="16" y="' + ty + '">' + name + "</text>";
          labels.push([35, ty - 4, 48]);
        }
      }
    }
    function tag(p, name, dx, dy, fill = ink) {
      const [x, y] = project(p);
      if (x < 0 || x > w || y < 0 || y > h) return;
      const width = name.length * (small ? 6.2 : 7.2) + 18, ht = small ? 22 : 26;
      const left = width / 2 + 6;
      const ix = clamp(x + dx, left, w - left), iy = clamp(y + dy, ht / 2 + 5, h - ht / 2 - 6);
      const taken = (a, b) => labels.some((l) => Math.abs(l[0] - a) < (l[2] + width) / 2 + 4 && Math.abs(l[1] - b) < ((l[3] || ht) + ht) / 2 + 3) || b < 62 && (a + width / 2 > w - 144 || a - width / 2 < 64) || b > h - 60 && a + width / 2 > w - 134;
      let tx = ix, ty = iy;
      for (const [a, b] of [[ix, iy], [ix, y - dy], [x - width * 0.65, y + dy], [x + width * 0.65, y + dy], [ix, iy + ht + 4], [ix, iy - ht - 4], [x - width * 0.7, y], [x + width * 0.7, y], [ix, y + 60], [ix, y - 60]]) {
        tx = clamp(a, left, w - left);
        ty = clamp(b, ht / 2 + 6, h - ht / 2 - 6);
        if (!taken(tx, ty)) break;
      }
      labels.push([tx, ty, width]);
      line("M" + x + "," + y + "L" + tx + "," + ty, fill, 1.2);
      html += '<g class="fm-tag" transform="translate(' + tx + " " + ty + ')"><rect x="' + -width / 2 + '" y="' + -ht / 2 + '" width="' + width + '" height="' + ht + '" rx="' + ht / 2 + '" fill="' + fill + '"/><text y="4" text-anchor="middle">' + name + "</text></g>";
    }
    if (level !== "lower") {
      html += '<g opacity="' + (1 - 0.78 * travel) + '">';
      if (linked()) {
        const approach = links.street[origin];
        line(path(links.sidewalk), "#d4dbe4", 9);
        line(path(links.sidewalk), "white", 6);
        dashed(path([...approach, map.markers[origin], route[0]]));
        dot(approach[0], 4.3, amber);
        dashed(path([route.at(-1), transfer.fl1.doors[1]]));
      }
      if (flat) {
        line(map.links.map((l) => path(l)).join(""), "white", 4.1);
        line(map.links.map((l) => path(l)).join(""), "#7b8798", 1.7);
        map.nodes.forEach((p) => dot(p, 3.4, "#7b8798", 1.3));
      }
      if (scan && origin === "S") {
        const radius = clamp(s * 0.83, 0.8, 3.1);
        html += '<g fill="var(--green)" opacity=".6">' + cells.map((p) => {
          const [x, y] = project(p);
          return '<circle cx="' + x + '" cy="' + y + '" r="' + radius + '"/>';
        }).join("") + "</g>";
      }
      const road = path(route), width = thin ? 3.5 : 5.5;
      line(road, "var(--blue)", width + 10, 'opacity=".11"');
      line(road, "white", width + 3.5);
      line(road, "var(--blue)", width);
      if (alt) {
        line(path(raster), "white", 4.5);
        line(path(raster), "var(--amber)", 2.8, 'stroke-dasharray="4 5"');
      }
      if (scan && origin === "S") {
        line(path(map.trace), "white", thin ? 3.5 : 5.5);
        line(path(map.trace), "var(--ink)", thin ? 1.9 : 2.9);
        dot(map.trace.at(-1), thin ? 3 : 4.5, "var(--ink)");
      }
      for (const [k, caption] of Object.entries(doorNames)) {
        const [x, y] = project(map.markers[k]), size = thin ? 5 : 7;
        if (x < 5 || x > w - 5 || y < 5 || y > h - 5) continue;
        html += '<g transform="translate(' + x + " " + y + ") scale(" + size / 7 + ')"><title>' + caption + ' entrance marker</title><rect x="-8" y="-9" width="16" height="18" rx="3" stroke="white" stroke-width="1.8" fill="var(--ink)"/><path d="M-4 6V-5h8V6M.7 1H2" fill="none" stroke="white" stroke-width="1.6"/></g>';
      }
      for (const p of transfer.fl1.shafts) {
        const [x, y] = project(p);
        if (thin || s < 1.15) {
          dot(p, 2.65, "var(--amber)", 1);
          continue;
        }
        html += '<g transform="translate(' + x + " " + y + ')"><title>Elevator symbol</title><rect x="-6.5" y="-6.5" width="13" height="13" rx="3" stroke="white" fill="var(--amber)"/><path d="M-2 3v-6m-2 2 2-2 2 2M2-3v6m-2-2 2 2 2-2" fill="none" stroke="white" stroke-width="1.1"/></g>';
      }
      if (!linked()) for (const key of [origin, id]) {
        const start2 = key === origin, p = map.markers[key], end = route.at(start2 ? 0 : -1), [x, y] = project(p);
        line(path([end, p]), "var(--gray-est)", 1.8, 'stroke-dasharray="1 4"');
        dot(end, thin ? 3.4 : 4.6, "var(--blue)");
        const color = start2 ? "var(--ink)" : "var(--blue)";
        if (key === "Lift") dot(p, thin ? 3 : 4, color, 1.4);
        const label = key === "Lift" ? "Elevators" : full && small ? key : doorNames[key];
        const span = label.length * 7.4 + 20, size = thin ? 24 : 28;
        const dy = key === "Lift" ? 1 : key === "S" || key === "W" ? 1 : -1;
        const xTag = clamp(x, 8 + span / 2, w - 8 - span / 2);
        const tagMargin = size / 2 + 6;
        const topRight = xTag + span / 2 > w - 148, bottomRight = xTag + span / 2 > w - 136;
        const yTag = clamp(y + dy * (thin ? 26 : 36), (topRight || xTag - span / 2 < 62 ? 51 : 0) + tagMargin, h - tagMargin - (bottomRight ? 54 : 0));
        if (x < 0 || x > w || y < 0 || y > h) continue;
        line("M" + x + "," + (y + dy * 8) + "L" + xTag + "," + yTag, color, 1.35);
        html += '<g class="fm-tag" transform="translate(' + xTag + " " + yTag + ')"><rect x="' + -span / 2 + '" y="' + -size / 2 + '" width="' + span + '" height="' + size + '" rx="' + size / 2 + '" fill="' + color + '"/><text y="4.5" text-anchor="middle">' + label + "</text></g>";
      }
      html += "</g>";
    }
    if (linked()) {
      const both = level === "both";
      if (both) {
        const a = topStop, b = bottomStop;
        line("M" + a + "L" + b, blue, small ? 10 : 14, 'opacity=".12"');
        dashed("M" + a + "L" + b);
      }
      if (level !== "lower") {
        html += '<g opacity="' + (1 - 0.78 * travel) + '">';
        const street = links.street[origin][0];
        dot(route.at(-1), 4, blue);
        tag(street, "Western Ave", small ? -88 : -45, small ? -25 : -30);
        tag(map.markers[origin], doorNames[origin], small ? 41 : 66, 24, blue);
        if (!both) tag(transfer.fl1.doors[1], small ? "Elevators" : "East elevators", -72, 24);
        dot(transfer.fl1.doors[1], 4, amber);
        html += "</g>";
      }
      if (level !== "upper") {
        baseHeight = -gap / 2;
        if (level === "lower" && cloud && scanRoute(walk).length && !visits) {
          const track = scanRoute(walk);
          line(path(track), "white", 5);
          line(path(track), "var(--green)", 3, 'stroke-dasharray="1 4"');
          dot(track[0], 4, "var(--green)");
        }
        if (level === "lower" && visits) {
          for (const track of records) {
            line(path(track), "white", 5);
            line(path(track), "var(--green)", 3, 'stroke-dasharray="1 4"');
            dot(track[0], 4, "var(--green)");
          }
        }
        const room = path(lower.room) + "Z";
        html += '<path d="' + room + '" fill="var(--blue)" opacity="' + (0.1 + travel * 0.13) + '"/>';
        line(room, blue, 1.45);
        dashed(path(lower.path));
        for (const [i, p] of lower.shafts.entries()) {
          dot(p, thin ? 3 : 4.5, ink, 1);
          if (!thin || flat) line(path([p, lower.doors[i]]), amber, 2.8);
        }
        if (flat) lower.path.forEach((p) => dot(p, 3.8, amber));
        const end = lower.path.at(-1);
        dot(end, 5, blue);
        dot(lower.path[0], 4.3, amber);
        tag(end, small ? "LL2.220" : "MDE Studio · LL2.220", small ? 46 : 94, 32, both && travel < 0.5 ? ink : blue);
        if (!both) tag(lower.path[0], "Elevators", -52, -32);
        if (!both && !full) {
          tag(lower.path[4], "Kitchenette", 62, -31);
          if (!small || !visits) tag(lower.court[0], "Courtyard", visits ? 62 : -15, 36);
          tag(sign, small ? "MDE sign" : "Sign to LL2.220", visits ? -35 : 0, visits ? 48 : 33, "var(--green)");
          dot(sign, 4.6, "var(--green)");
          if (visits && !small) {
            tag(records[0][3], "Atrium stair", -40, -32, "var(--green)");
            tag(records[1].at(-2), "Courtyard corridor", -38, -15, "var(--green)");
          }
        }
      }
    }
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.innerHTML = html;
  }
  function draw() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function reset(to = fit()) {
    cancelAnimationFrame(tween);
    if (to.travel == null) to = { ...to, travel: 0 };
    if (atStudio !== !!to.travel) {
      landing(!!to.travel);
      report();
    }
    const t0 = performance.now(), from2 = { ...pose };
    from2.angle = to.angle + Math.atan2(Math.sin(from2.angle - to.angle), Math.cos(from2.angle - to.angle));
    overview.setAttribute("aria-pressed", String(full));
    overview.querySelector("span").textContent = full ? "Focus route" : level === "both" ? "Zoom out" : level === "lower" ? "Whole wing" : "Whole floor";
    function move(now) {
      const u = reduced.matches ? 1 : clamp((now - t0) / 570, 0, 1);
      const p = u * u * (3 - 2 * u);
      for (const key of Object.keys(to)) pose[key] = from2[key] * (1 - p) + to[key] * p;
      draw();
      if (u < 1) tween = requestAnimationFrame(move);
    }
    move(t0);
  }
  function studioView() {
    const w = box.clientWidth, h = box.clientHeight, rise = 0.51, angle = -0.17;
    const s = Math.min(w / 333, h / 222, 2.6), gap = 0.44 * h / (s * Math.cos(rise));
    const [a, b] = lower.doors[1], u = 0.045 * w / s, v = 0.09 * h / (s * Math.sin(rise));
    return {
      angle,
      rise,
      scale: s,
      x: a + u * Math.cos(angle) + v * Math.sin(angle),
      y: b - u * Math.sin(angle) + v * Math.cos(angle),
      gap,
      travel: 1
    };
  }
  function settle(down) {
    if (!down && !atStudio) {
      reset({ ...pose, travel: 0 });
      return;
    }
    if (down && !atStudio) returnPose = { pose: { ...pose, travel: 0 }, full };
    full = down ? false : returnPose?.full ?? false;
    reset(down ? studioView() : returnPose?.pose || fit());
  }
  car.onpointerdown = (e) => {
    if (e.button !== 0 || ride || drag) return;
    cancelAnimationFrame(tween);
    const distance = pose.scale * pose.gap * Math.cos(pose.rise);
    ride = { y: e.clientY, t: pose.travel, id: e.pointerId, span: Math.max(32, distance) };
    car.setPointerCapture(e.pointerId);
  };
  car.onpointermove = (e) => {
    if (ride?.id !== e.pointerId) return;
    pose.travel = clamp(ride.t + (e.clientY - ride.y) / ride.span, 0, 1);
    draw();
  };
  car.onpointerup = (e) => {
    if (ride?.id !== e.pointerId) return;
    const dy = e.clientY - ride.y;
    const down = Math.abs(dy) < 5 ? !atStudio : ride.t + dy / ride.span >= 0.5;
    ride = null;
    settle(down);
  };
  car.onlostpointercapture = () => {
    if (ride) {
      ride = null;
      reset(atStudio ? studioView() : { ...pose, travel: 0 });
    }
  };
  car.onclick = (e) => {
    if (!e.detail) settle(!atStudio);
  };
  car.onkeydown = (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    settle(e.key === "ArrowDown");
  };
  function motion(kind) {
    cancelAnimationFrame(tween);
    if (kind === "reset") {
      full = false;
      return reset();
    }
    pose.scale = clamp(pose.scale * (kind === "in" ? 1.24 : 1 / 1.24), 0.22, 6);
    draw();
  }
  visitButton.onclick = () => {
    visits = !visits;
    visitButton.setAttribute("aria-pressed", String(visits));
    full = false;
    reset();
    report();
  };
  overview.onclick = () => {
    full = !full;
    reset();
  };
  cloudButton.onclick = () => {
    cloud = !cloud;
    cloudButton.setAttribute("aria-pressed", String(cloud));
    want();
    draw();
  };
  closer.onclick = () => {
    if (level === "both") {
      level = "upper";
      configure();
      report();
      tell();
    }
    full = false;
    const set = ready.get(shown());
    if (!set) return;
    const to = fit(), sn = Math.sin(to.angle), cs = Math.cos(to.angle), se = Math.sin(to.rise), ce = Math.cos(to.rise);
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (let i = 0; i < set.x.length; i++) {
      if (!enabled[set.source[i]]) continue;
      const u2 = set.x[i] * cs - set.y[i] * sn, v2 = (set.x[i] * sn + set.y[i] * cs) * se - set.z[i] * ce;
      left = Math.min(left, u2);
      right = Math.max(right, u2);
      top = Math.min(top, v2);
      bottom = Math.max(bottom, v2);
    }
    if (!Number.isFinite(left)) return;
    const u = (left + right) / 2, v = (top + bottom) / (2 * se);
    const scale = Math.min(6, box.clientWidth * 0.81 / (right - left), box.clientHeight * 0.66 / (bottom - top));
    reset({ ...to, x: u * cs + v * sn, y: v * cs - u * sn, scale });
  };
  compare.onclick = () => {
    alt = !alt;
    compare.setAttribute("aria-pressed", String(alt));
    draw();
  };
  let shownLength = null;
  function countRoute() {
    const el = $(".fm-distance .fm-count");
    if (!el) {
      shownLength = null;
      return;
    }
    const to = Number(el.dataset.to), from2 = shownLength ?? to;
    shownLength = to;
    if (reduced.matches || from2 === to) return;
    const t0 = performance.now();
    const step = (now) => {
      const u = clamp((now - t0) / 520, 0, 1), p = 1 - (1 - u) ** 3;
      el.textContent = (from2 + (to - from2) * p).toFixed(2);
      if (u < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function report() {
    report0();
    countRoute();
  }
  function report0() {
    const k = target(), label = select.selectedOptions[0].textContent, item = checks[k];
    const fmt = (n) => n.toFixed(2) + " m";
    const big = (n) => '<span class="fm-count" data-to="' + n.toFixed(2) + '">' + n.toFixed(2) + "</span> m";
    $(".fm-distance").innerHTML = big(item.graph.m) + "<small>along the network</small>";
    $(".fm-caution").textContent = k === "Lift" ? "The " + doorNames[origin].toLowerCase() + " marker is " + fmt(approaches[origin].gap) + " from the route start. The route ends near the bank, before boarding." : "The route stops " + fmt(item.gap) + " short of the " + label.toLowerCase() + " marker. Door access is unverified.";
    $(".fm-near i").style.width = 100 * item.near / item.graph.m + "%";
    $(".fm-near b").textContent = fmt(item.near) + " near the South scan";
    $(".fm-near em").textContent = fmt(item.graph.m - item.near) + " plan only";
    $(".fm-compare span").textContent = "Shortest path (" + fmt(item.raster.m) + ")";
    $(".fm-near").hidden = level === "lower" || atStudio || origin !== "S";
    if (k === "Lift") {
      $(".fm-what").textContent = "Northeast has the shortest indoor approach at 44.85 m. South takes 51.41 m. Street access and elevator service still need checking.";
      svg.setAttribute("aria-label", "FL1 from " + doorNames[origin] + " to the atrium elevator lobby, " + fmt(item.graph.m) + ". Three elevators and entrance markers from the plan.");
      if (linked()) {
        const down = level === "lower" || atStudio, via = doorNames[origin].toLowerCase();
        $(".fm-distance").innerHTML = down ? "LL2.220<small>East of the courtyard</small>" : big(item.graph.m) + "<small>From the " + via + " entrance area to the FL1 elevator lobby</small>";
        $(".fm-caution").textContent = down ? "If the elevator opens toward the atrium, the plan suggests turning left around the bank, past the kitchenette." : level === "upper" ? "The mapped approach ends " + fmt(Math.hypot(...links.street[origin].at(-1).map((x, i) => x - map.markers[origin][i])) / 5.625) + " from the entrance marker. The indoor route starts " + fmt(approaches[origin].gap) + " from it. Check the crossing." : "From Western Avenue, use the " + via + " entrance. The blue route leads to the east elevators.";
        $(".fm-what").textContent = down ? visits && level === "lower" ? "The two recorded walks stop short of the studio door." : "A directory points to LL2.220. The elevator service and the final turn still need an on-site check." : level === "upper" ? "The shortest indoor approach starts at Northeast (44.85 m). South takes 51.41 m." + (origin === "S" ? " The route check uses the first 20 s at South." : "") : "Drag the elevator down to see the proposed last turn. Check street access and LL2 service on site.";
        svg.setAttribute("aria-label", (level === "both" ? "FL1 above LL2. " : down ? "LL2. " : "FL1. ") + $(".fm-caution").textContent + " " + $(".fm-what").textContent);
      }
      draw();
      return;
    }
    $(".fm-what").textContent = k === "W" ? "No turn recommended. The network route changes from 57.22 to 102.69 m across five settings." : k === "N" ? "The network and shortest paths pass the same side of the stairs in all five tests." : "At a 5 m radius, only one path passes near the stairs. At " + (k === "NE" ? 7 : 6) + " m they agree in all five tests. This is too sensitive to decide a turn.";
    svg.setAttribute("aria-label", "FL1 " + (flat ? "corridor network" : "building model") + ", south to " + label.toLowerCase() + ". " + (scan && origin === "S" ? "Black trace shows the first 20 seconds at South. " : "") + $(".fm-caution").textContent);
    draw();
  }
  levels.forEach((b) => b.onclick = () => {
    level = b.dataset.level;
    full = false;
    configure();
    report();
    reset();
    tell();
  });
  buttons.forEach((b, i) => b.onclick = () => {
    flat = i === 1;
    full = flat && level === "upper";
    buttons.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    reset();
    report();
  });
  scanSwitch($(".fm-toggle"), (v) => {
    scan = v;
    host.querySelectorAll("[data-scan]").forEach((n) => n.hidden = !v || origin !== "S");
    want();
    report();
  });
  select.onchange = from.onchange = (e) => {
    if (e.target === select) level = linked() ? "both" : "upper";
    if (e.target === from && level === "lower") level = "both";
    full = false;
    configure();
    report();
    reset();
    tell();
  };
  function follow({ run, place: place2 }, still) {
    const door = run === "outdoor-20261129" ? "S" : run === "outdoor" ? "NE" : null;
    if (!door && !(place2 < 3)) return;
    const before = [select.value, from.value, level, walk].join();
    select.value = "MDE";
    if (door) {
      from.value = door;
      if (level === "lower") level = "both";
    } else {
      level = "lower";
      walk = run;
    }
    if (still || [select.value, from.value, level, walk].join() === before) return;
    full = false;
    configure();
    report();
    reset();
  }
  document.addEventListener("scan:run", (e) => follow(e.detail));
  box.querySelectorAll("[data-motion]").forEach((b) => b.onclick = () => motion(b.dataset.motion));
  const panButton = $(".fm-pan");
  let pan = false;
  panButton.onclick = () => {
    pan = !pan;
    panButton.setAttribute("aria-pressed", String(pan));
    box.toggleAttribute("data-pan", pan);
  };
  function slide(x, y, dx, dy) {
    const sn = Math.sin(pose.angle), cs = Math.cos(pose.angle), u = dx / pose.scale, v = dy / (pose.scale * Math.sin(pose.rise));
    pose.x = x - (u * cs + v * sn);
    pose.y = y - (v * cs - u * sn);
  }
  box.onpointerdown = (e) => {
    if (e.button !== 0 || ride || e.target.closest("button")) return;
    cancelAnimationFrame(tween);
    drag = { x: e.clientX, y: e.clientY, a: pose.angle, b: pose.rise, px: pose.x, py: pose.y, pan: pan || e.shiftKey };
    box.setPointerCapture(e.pointerId);
  };
  box.onpointermove = (e) => {
    if (!drag) return;
    if (drag.pan) slide(drag.px, drag.py, e.clientX - drag.x, e.clientY - drag.y);
    else {
      pose.angle = drag.a + (e.clientX - drag.x) * 7e-3;
      pose.rise = clamp(drag.b + (e.clientY - drag.y) * 6e-3, 0.24, level === "both" ? 0.85 : Math.PI / 2);
    }
    draw();
  };
  box.onlostpointercapture = box.onpointercancel = box.onpointerup = () => {
    drag = null;
  };
  box.onkeydown = (e) => {
    if (e.target !== box) return;
    const keys = { "+": "in", "=": "in", "-": "out", Home: "reset" };
    if (keys[e.key]) motion(keys[e.key]);
    else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
      cancelAnimationFrame(tween);
      if (pan || e.shiftKey) {
        slide(pose.x, pose.y, e.key === "ArrowLeft" ? 48 : e.key === "ArrowRight" ? -48 : 0, e.key === "ArrowUp" ? 48 : e.key === "ArrowDown" ? -48 : 0);
        draw();
        e.preventDefault();
        return;
      }
      pose.angle += e.key === "ArrowLeft" ? -0.1 : e.key === "ArrowRight" ? 0.1 : 0;
      pose.rise = clamp(pose.rise + (e.key === "ArrowUp" ? 0.1 : e.key === "ArrowDown" ? -0.1 : 0), 0.24, level === "both" ? 0.85 : Math.PI / 2);
      draw();
    } else return;
    e.preventDefault();
  };
  window.addEventListener("hashchange", () => {
    if (location.hash === "#mde-journey") {
      select.value = "MDE";
      level = "both";
      full = false;
      configure();
      report();
      reset();
    }
  });
  const chosen = document.getElementById("run"), place = document.getElementById("collection");
  if (chosen?.value) follow({ run: chosen.value, place: Number(place.value) }, true);
  configure();
  report();
  $(".fm-wait").hidden = true;
  Object.assign(pose, fit());
  new ResizeObserver(() => {
    cancelAnimationFrame(tween);
    ride = null;
    returnPose = null;
    Object.assign(pose, { travel: 0 }, atStudio ? studioView() : fit());
    draw();
  }).observe(box);
  function fallback() {
    canvas.hidden = true;
    renderer = null;
    box.dataset.render = "svg";
    draw();
  }
  try {
    renderer = await studio(canvas, [plan, lower], fallback);
    box.dataset.render = "mesh";
    draw();
  } catch {
    fallback();
  }
}
if (host) new IntersectionObserver(([e], io) => {
  if (!e.isIntersecting) return;
  io.disconnect();
  start().catch(() => {
    $(".fm-wait").textContent = "Map unavailable. Refresh to retry.";
  });
}, { rootMargin: "700px" }).observe(host);
