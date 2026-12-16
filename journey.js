import { chapterRuler } from "./bencho.js?v=20261216results3";
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const css = getComputedStyle(document.documentElement);
const tone = (name) => css.getPropertyValue("--" + name).trim();
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
function historyRail(host) {
  const days = [...document.querySelectorAll("#log .log-day")].filter((d) => d.querySelector("h3")).reverse();
  if (days.length < 2) return;
  for (const day of days) if (!day.id) day.id = "visit-" + day.querySelector("time").textContent.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  host.innerHTML = '<div class="history-summary"><time></time><span></span><a>View entry</a></div><div class="history-rule"></div><div class="history-ends"><span></span><span>Drag through the timeline</span><span></span></div>';
  const jump = host.querySelector("a"), what = host.querySelector(".history-summary span"), when = host.querySelector("time");
  const tag = (day) => day.querySelector("time").textContent;
  const ends = host.querySelectorAll(".history-ends span");
  host.hidden = false;
  let ruler, active;
  function sync() {
    const shown = days.filter((d) => !d.hidden);
    host.hidden = !shown.length;
    if (!shown.length) return;
    const step = shown.includes(active) ? shown.indexOf(active) : shown.length - 1;
    ends[0].textContent = tag(shown[0]);
    ends[2].textContent = tag(shown.at(-1));
    ruler?.dispose();
    ruler = chapterRuler(host.querySelector(".history-rule"), shown.map((d) => tag(d) + " · " + d.querySelector("h3").textContent), step, (i) => {
      active = shown[i];
      when.textContent = tag(active);
      what.textContent = active.querySelector("h3").textContent;
      jump.href = "#" + active.id;
    });
  }
  sync();
  const observe = new MutationObserver(sync);
  days.forEach((d) => observe.observe(d, { attributes: true, attributeFilter: ["hidden"] }));
}
async function matchScan(host) {
  const area = host.querySelector(".place-area"), canvas = area.querySelector("canvas"), ctx = canvas.getContext("2d");
  const status = host.querySelector("[role=status]"), retry = host.querySelector("[data-reset]");
  const hint = status.textContent;
  const get = async (file, bytes = false) => {
    const res = await fetch(new URL("ll2-assets/" + file, import.meta.url));
    if (!res.ok) throw Error(file);
    return bytes ? res.arrayBuffer() : res.json();
  };
  const [plan, walk, score, buf] = await Promise.all([get("floor-studio.json"), get("floor-preview.json"), get("outdoor-20261129/scores.json"), get("floor-cloud.bin", true)]);
  const entry = score.entrance.estimatedDoor, ref = walk.markers[entry];
  const points = [], data = new DataView(buf);
  for (let i = 0; i + 8 < data.byteLength; i += 18) points.push([data.getInt16(i, true) / 16 - ref[0], data.getInt16(i + 2, true) / 16 - ref[1], data.getInt16(i + 4, true) / 16]);
  const names = { N: "North", NE: "Northeast", NW: "Northwest", W: "West", S: "South" };
  const doors = Object.keys(walk.markers);
  const blue = tone("blue"), paper = tone("paper"), line = tone("bar"), outline = tone("gray-est"), ink = tone("ink");
  let width, height, offset, scale, pan, start, pos, picked, drag, frame, targets = {}, near, lens;
  const bg = document.createElement("canvas"), pen = bg.getContext("2d");
  const P = ([x, y]) => [offset + (x - 252) * scale, pan + (y - 170) * scale];
  function button(text, label, fn) {
    const el = document.createElement("button");
    el.type = "button";
    el.innerHTML = "<span></span>";
    el.firstChild.textContent = text;
    el.setAttribute("aria-label", label);
    el.onclick = fn;
    area.append(el);
    return el;
  }
  const btns = {};
  for (const id of doors) {
    const el = button(id, names[id] + " entrance", () => choose(id));
    el.dataset.door = id;
    btns[id] = el;
  }
  const grip = button("✥", "Move the scan. Use arrow keys to try each door.", (e) => {
    if (e.detail === 0) choose(doors[(doors.indexOf(picked) + 1) % doors.length]);
  });
  grip.className = "scan-grip";
  grip.innerHTML = '<span aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/></svg></span>';
  function place(el, [x, y]) {
    el.style.left = x + "px";
    el.style.top = y + "px";
  }
  function path(g, poly, stroke, fill, thick = 1) {
    g.beginPath();
    poly.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
    if (fill) {
      g.closePath();
      g.fillStyle = fill;
      g.fill();
    }
    if (stroke) {
      g.lineWidth = thick;
      g.strokeStyle = stroke;
      g.stroke();
    }
  }
  function resize() {
    if (area.clientWidth < 5) return;
    width = area.clientWidth;
    height = area.clientHeight;
    cancelAnimationFrame(frame);
    const dpr = Math.min(devicePixelRatio || 1, 2.5);
    for (let c of [canvas, bg]) {
      c.width = width * dpr;
      c.height = height * dpr;
      c.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    scale = Math.min((width - 14) / 969, (height - 60) / 516);
    offset = (width - 969 * scale) / 2;
    pan = (height - 516 * scale) / 2;
    path(pen, plan.outline.map(P), line, paper);
    for (const zone of plan.zones) path(pen, zone.map(P), null, tone("surface"));
    for (const [lines, color] of [[plan.details, tone("track")], [plan.walls, line]]) {
      for (const [x, y, u, v] of lines) path(pen, [P([x, y]), P([u, v])], color, null, 1.15);
    }
    for (const id of doors) {
      const at = targets[id] = P(walk.markers[id]);
      const above = ["N", "NW", "NE"].includes(id);
      const label = [at[0], at[1] + (above ? -26 : 32)];
      place(btns[id], label);
      path(pen, [label, at], outline, null, 1);
      pen.fillStyle = ink;
      pen.beginPath();
      pen.arc(...at, 3, 0, Math.PI * 2);
      pen.fill();
    }
    start = [width * 0.85, height * 0.88];
    pos = picked ? targets[picked] : start;
    draw();
  }
  function plot(c, center, s, sz) {
    c.fillStyle = blue;
    let opacity;
    for (const [x, y, z] of points) {
      const alpha = z > 1.5 ? 0.83 : 0.33;
      if (opacity !== alpha) {
        opacity = alpha;
        c.globalAlpha = alpha;
      }
      c.fillRect(center[0] + x * s, center[1] + y * s, sz, sz);
    }
    c.globalAlpha = 1;
  }
  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(bg, 0, 0, width, height);
    const moved = picked || drag;
    place(grip, pos);
    plot(ctx, pos, moved ? scale : Math.max(0.66, scale), moved ? 1 : 1.25);
    if (drag && near) {
      ctx.strokeStyle = blue;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(...targets[near], 20, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (picked === entry && lens) {
      const [x, y] = lens, r = Math.min(60, width * 0.16);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, width, height);
      ctx.translate(x, y);
      ctx.scale(2.65, 2.65);
      ctx.translate(-x, -y);
      ctx.drawImage(bg, 0, 0, width, height);
      plot(ctx, pos, scale, 0.6);
      ctx.restore();
      ctx.strokeStyle = blue;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const id of doors) btns[id].toggleAttribute("data-near", !!drag && near === id);
  }
  function choose(id) {
    drag = null;
    lens = null;
    cancelAnimationFrame(frame);
    const to = id ? targets[id] : start, from = pos, ts = performance.now();
    picked = id;
    retry.hidden = !id;
    for (const d of doors) btns[d].setAttribute("aria-pressed", String(d === id));
    status.textContent = !id ? hint : id === entry ? "You matched the replay. Move over the blue points to look closer. Video confirms entry timing, but the door ID is an estimate." : names[id] + " was your pick. The replay chose " + names[entry] + ". Try placing this same scan there.";
    function animate(tm) {
      const q = calm ? 1 : clamp((tm - ts) / 380, 0, 1);
      pos = from.map((x, i) => x + (to[i] - x) * (1 - (1 - q) ** 3));
      draw();
      if (q < 1) frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
  }
  grip.onkeydown = (e) => {
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!delta) return;
    e.preventDefault();
    choose(doors[(doors.indexOf(picked) + delta + doors.length) % doors.length]);
  };
  grip.onpointerdown = (e) => {
    if (e.button !== 0) return;
    cancelAnimationFrame(frame);
    grip.setPointerCapture(e.pointerId);
    drag = { pointer: e.pointerId, x: e.clientX, y: e.clientY, origin: pos };
    lens = null;
    near = null;
  };
  const distance = (id) => Math.hypot(targets[id][0] - pos[0], targets[id][1] - pos[1]);
  grip.onpointermove = (e) => {
    if (drag?.pointer !== e.pointerId) return;
    pos = [clamp(drag.origin[0] + e.clientX - drag.x, 16, width - 16), clamp(drag.origin[1] + e.clientY - drag.y, 16, height - 16)];
    near = doors.reduce((a, b) => distance(a) < distance(b) ? a : b);
    draw();
  };
  grip.onpointerup = (e) => {
    if (drag?.pointer !== e.pointerId) return;
    const tap = Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5;
    choose(tap ? doors[(doors.indexOf(picked) + 1) % doors.length] : near && distance(near) < Math.max(62, width * 0.19) ? near : picked);
  };
  grip.onlostpointercapture = () => {
    if (drag) choose(picked);
  };
  retry.onclick = () => {
    choose(null);
    grip.focus({ preventScroll: true });
  };
  const inspect = (e) => {
    if (picked !== entry || drag) return;
    const r = canvas.getBoundingClientRect();
    lens = [e.clientX - r.left, e.clientY - r.top];
    draw();
  };
  canvas.onpointermove = inspect;
  canvas.onpointerdown = inspect;
  canvas.onpointerleave = () => {
    if (lens) {
      lens = null;
      draw();
    }
  };
  new ResizeObserver(resize).observe(area);
  resize();
}
historyRail(document.getElementById("history-rail"));
const puzzle = document.getElementById("place-scan");
new IntersectionObserver(([e], io) => {
  if (e.isIntersecting) {
    io.disconnect();
    matchScan(puzzle).catch(() => {
      puzzle.hidden = true;
    });
  }
}, { rootMargin: "450px" }).observe(puzzle);
