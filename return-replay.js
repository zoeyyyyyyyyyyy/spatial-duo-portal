import { returnGrid, scanSwitches, ink } from "./bench-scans.js?v=20261216results3";
import data from "./return-data.js?v=20261216results3";
import { wakeSlider, liquid } from "./bencho.js?v=20261216results3";
const { route, goal, walks } = data;
const layers = [["old", "Earlier", "gray-est"], ["new", "Revised", "blue"], ["ref", "Offline", "green"]];
const methods = ["Earlier", "Revised", "Guarded", "Unanimous"];
const samples = walks.flatMap((w) => w.rows).filter((r) => r.cue[4] !== "wait");
const examples = walks.flatMap((w, run) => w.rows.flatMap((r, frame) => r.case ? [{ run, frame, title: r.jump ? "Loop overlap" : "Turn boundary", time: r.t.toFixed(2) }] : []));
const cues = {
  left: ["Left", "M17 18v-7a3 3 0 0 0-3-3H4m5-5L4 8l5 5"],
  right: ["Right", "M3 18v-7a3 3 0 0 1 3-3h10m-5-5 5 5-5 5"],
  ahead: ["Ahead", "M10 18V2m-6 6 6-6 6 6"],
  reverse: ["Turn back", "M16 18V9a6 6 0 0 0-12 0v6m-3-4 3 4 4-4"],
  wait: ["Wait", "M7 4v12m6-12v12"]
};
const state = { confirmed: "Position found", update: "Match refreshed", carry: "Motion only", unknown: "No position" };
const project = ([x, z]) => [+(99 + z * 30).toFixed(2), +(204 - x * 30).toFixed(2)];
const grid = Array.from({ length: 9 }, (_, i) => "M" + (39 + 60 * i) + " 12v312").join("") + Array.from({ length: 5 }, (_, i) => "M12 " + (24 + 60 * i) + "h536").join("");
const mapBase = `
  <path d="${grid}" stroke="var(--line)" fill="none"/>
  <polyline points="${route.map(project).join(" ")}" stroke="var(--track)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <g transform="translate(${project(route[goal])})">
    <path d="M0 0v-32l20 6-20 7" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round" fill="var(--ink)"/>
    <circle r="5" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.5"/>
  </g>
  <path d="M29 304v6h60v-6" fill="none" stroke="var(--ink)" stroke-width="2"/>
  <text x="59" y="295" text-anchor="middle" fill="var(--ink)">2 m</text>`;
function trace(rows, i, key) {
  let d = "", dots = "", drawing = false;
  for (const row of rows.slice(0, i + 1)) {
    if (!row[key]) {
      drawing = false;
      continue;
    }
    const [x, y] = project(row[key]);
    d += (drawing ? "L" : "M") + x + " " + y;
    if (!drawing) dots += `<circle cx="${x}" cy="${y}" r="2.5"/>`;
    drawing = true;
  }
  return `<g class="rr-line rr-${key}"><path d="${d}"/>${dots}</g>`;
}
function point(row, key) {
  if (!row[key]) return "";
  const [x, y] = project(row[key]);
  const target = row.case && (key === "new" || key === "ref") ? route[row.case.targets[key === "new" ? 0 : 1]] : null;
  let ray = "";
  if (target) {
    const [tx, ty] = project(target);
    const angle = Math.atan2(ty - y, tx - x) * 180 / Math.PI;
    ray = `<g class="rr-ray" transform="rotate(${angle})"><path d="M0 0H${Math.hypot(ty - y, tx - x)}l-8-5m8 5-8 5"/></g>`;
  }
  const marker = key === "old" ? '<rect x="-11" y="-11" width="22" height="22" rx="5"/>' : key === "ref" ? '<circle r="4"/>' : '<circle r="7"/>';
  return `<g transform="translate(${x} ${y})" class="rr-point rr-${key}">${ray}${marker}</g>`;
}
function decision(row) {
  const [, current, guarded, , ref] = row.cue;
  if (row.case && row.jump) return [
    "The loop overlaps",
    "The two dots are close on the map, but one falls near the start of the loop and the other near the end. The revised cue says right. The offline cue says left."
  ];
  if (row.case) return [
    "Left or straight ahead?",
    "The revised estimate suggested a left turn. The offline comparison suggested going straight. The guarded version gave no cue."
  ];
  if (row.reason === "no fix") return [
    "No revised position",
    "The blue trace has a gap here. It resumes when a position is available."
  ];
  if (row.reason === "off path") return [
    "Away from the first route",
    "The position falls away from the first walk. No direction was given."
  ];
  if (row.reason === "motion or target") return [
    "No direction to give",
    "The replay could not establish a direction to the simulated goal."
  ];
  if (current !== guarded) return [
    "A matching cue was lost",
    "The guarded version waited even though the revised direction agreed with the offline one."
  ];
  if (ref === "wait") return [
    "No offline comparison",
    "There was no offline direction. This moment is excluded from the score."
  ];
  if (row.state === "carry") return [
    "Following recent motion",
    "A position was still available despite a gap in visual matches."
  ];
  return [
    "The directions agree",
    "The revised cue matches the direction estimated after the walk."
  ];
}
function scoreTable() {
  const totals = methods.map((name, j) => {
    const same = samples.filter((r) => r.cue[j] === r.cue[4]).length;
    const wait = samples.filter((r) => r.cue[j] === "wait").length;
    return [same, samples.length - same - wait, wait];
  });
  const best = [Math.max(...totals.map((t) => t[0])), Math.min(...totals.map((t) => t[1])), Math.min(...totals.map((t) => t[2]))];
  return `<div class="table viz"><table aria-label="Simulated directions on all seven return walks">
    <thead><tr><th scope="col">Method</th><th scope="col">Agree<span class="dir">Higher is better</span></th>
    <th scope="col">Differ<span class="dir">Lower is better</span></th><th scope="col">Wait<span class="dir">Fewer cues given</span></th></tr></thead>
    <tbody>${totals.map((scores, j) => `<tr><th scope="row">${methods[j]}</th>${scores.map((n, k) => `<td class="cv${n === best[k] && k !== 2 ? " best" : k === 1 && n ? " bad" : ""}"><span>${n}</span><b style="--w:${100 * n / samples.length}%" aria-hidden="true"></b></td>`).join("")}</tr>`).join("")}</tbody>
  </table></div>`;
}
function template() {
  return `<div class="rr-tools">
      <select aria-label="Return walk by angle and spacing">${walks.map((w, i) => `<option value="${i}">${w.label}</option>`).join("")}</select>
      <div class="rp-layers" role="group" aria-label="Show positions on the map">${layers.map(([key, label, color]) => `<button type="button" class="rp-layer" data-layer="${key}" aria-pressed="true" style="--c:var(--${color})"><i class="sw ${key}"></i>${label}</button>`).join("")}</div>
    </div>
    <div class="rr-stage rp-stage">
      <div class="rr-figure">
        <svg role="img" class="rr-map" viewBox="0 0 560 336">${mapBase}<g class="rr-plot"></g></svg>
        <div class="rr-caption">Gray marks the first walk. The flag is a simulated goal. LiDAR was aligned offline.</div>
      </div>
      <div class="rr-insight">
        <div class="rr-meta"><span class="chip"></span><span class="rr-snapshot"></span></div>
        <div class="rr-cues"></div>
        <div class="rr-note"><strong></strong><p></p></div>
      </div>
    </div>
    <div class="rp-transport">
      <button type="button" class="rp-play" aria-label="Play replay"><svg viewBox="0 0 20 20" aria-hidden="true"><path class="p" d="M6 4l10 6-10 6z"/><path class="s" d="M5 4h3.5v12H5zM11.5 4H15v12h-3.5z"/></svg></button>
      <div class="rr-scrub"><input type="range" min="0" step="1" aria-label="Recorded moment"></div>
      <span class="rp-time"></span>
    </div>
    <div class="rr-jumps"><span>Inspect a disagreement</span>
      <div class="seg" role="group" aria-label="Jump to a disagreement">${examples.map((ex, i) => `<button type="button" data-jump="${i}" aria-label="${ex.title} at ${ex.time} seconds, ${walks[ex.run].label}" aria-pressed="false">${ex.title}<span> ${ex.time} s</span></button>`).join("")}</div>
    </div>
    <span class="rr-reader" role="status" aria-atomic="true"></span>
    <div class="rr-totals">
      <h4>What changed across seven walks?</h4>
      <p>We fitted each route again after the walk. That offline comparison gave a direction at ${samples.length} of 119 moments. The scores measure agreement with that estimate. No one followed these directions in the building.</p>
      ${scoreTable()}
      <p>After reviewing the two conflicts, we tested a more cautious version. It withheld both disputed cues and three that agreed. Only 11 of the 82 remaining matches were left or right turns. We need a new walk to test this tradeoff.</p>
    </div>
    <details class="rr-method"><summary>What did we test?</summary>
      <p>Seven return walks shared one earlier route and a simulated goal. The replay used observations in time order. The arrows show where each estimate pointed at the two disagreements.</p>
      <p>The earlier version reported a position at 74 of 119 moments. The revised version reported 91. Of those, 36 relied on motion alone.</p>
      <p>We scored directions only when the offline comparison gave a cue. Both estimates share the same recordings and may share errors. No courier followed the directions to this goal.</p>
    </details>`;
}
export function mountReturn(host) {
  if (host.querySelector(".rr-replay")) return;
  const root = document.createElement("div");
  root.className = "rr-replay";
  root.innerHTML = template();
  host.append(root);
  const get = (s) => root.querySelector(s);
  const select = get("select"), slider = get("input"), play = get(".rp-play");
  const switches = [...root.querySelectorAll("[data-layer]")], jumps = [...root.querySelectorAll("[data-jump]")];
  const wake = wakeSlider(slider);
  const visible = new Set(layers.map(([key]) => key));
  let run, frame, timer, streams, request = 0;
  const shown = scanSwitches(get(".rp-layers"), drawMap);
  function drawMap() {
    const { rows, label } = walks[run];
    const keys = layers.map(([key]) => key).filter((k) => visible.has(k));
    const row = rows[frame];
    get(".rr-plot").innerHTML = ink(streams, shown, row.t, project, 560, 336) + keys.map((key) => trace(rows, frame, key)).join("") + keys.map((key) => point(row, key)).join("");
    get(".rr-map").setAttribute("aria-label", `Local map for ${label} at ${row.t.toFixed(2)} seconds. ` + layers.filter(([k]) => visible.has(k)).map(([k, name]) => `${name} ${row[k] ? "position in metres " + row[k].map((n) => n.toFixed(2)).join(", ") : "position unavailable"}.`).join(" "));
  }
  function draw() {
    const { rows } = walks[run];
    const r = rows[frame], ref = r.cue[4], time = r.t.toFixed(2);
    slider.value = frame;
    slider.setAttribute("aria-valuetext", `${time} seconds. Earlier, ${cues[r.cue[0]][0]}. Revised, ${cues[r.cue[1]][0]}. Guarded, ${cues[r.cue[2]][0]}. Offline, ${ref === "wait" ? "unscored" : cues[ref][0]}.`);
    wake();
    get(".rp-time").textContent = `${time} / ${rows.at(-1).t.toFixed(2)} s`;
    get(".rr-snapshot").textContent = `${time} s`;
    const chip = get(".rr-meta .chip");
    chip.textContent = state[r.state];
    chip.className = "chip" + (r.state === "carry" ? " warn" : r.state === "unknown" ? " na" : " ok");
    get(".rr-cues").innerHTML = [0, 1, 2, 4].map((j) => {
      const cue = r.cue[j], [label, path] = cues[cue];
      const diff = ref !== "wait" && cue !== "wait" && cue !== ref;
      const text = j === 4 && cue === "wait" ? "Unscored" : label;
      return `<div class="${diff ? "rr-diff" : cue === "wait" ? "rr-wait" : j === 2 ? "rr-guard" : ""}">
        <span>${methods[j] || "Offline"}</span>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="${path}"/></svg><b>${text}</b></div>`;
    }).join("");
    const [title, body] = decision(r);
    get(".rr-note strong").textContent = title;
    get(".rr-note p").textContent = body;
    jumps.forEach((b, i) => b.setAttribute("aria-pressed", String(run === examples[i].run && frame === examples[i].frame)));
    drawMap();
  }
  function stop() {
    clearTimeout(timer);
    timer = null;
    play.classList.remove("playing");
    play.setAttribute("aria-label", "Play replay");
  }
  function start() {
    const rows = walks[run].rows;
    if (frame === rows.length - 1) {
      frame = 0;
      draw();
    }
    play.classList.add("playing");
    play.setAttribute("aria-label", "Pause replay");
    const step = () => {
      if (frame === rows.length - 1) {
        stop();
        return;
      }
      timer = setTimeout(() => {
        if (!root.isConnected || !root.getClientRects().length || document.hidden) return stop();
        frame++;
        draw();
        step();
      }, (rows[frame + 1].t - rows[frame].t) * 1e3);
    };
    step();
  }
  function choose(index, cursor = 0) {
    stop();
    run = index;
    frame = cursor;
    const token = ++request;
    streams = null;
    returnGrid(walks[run]).then((set) => {
      if (request !== token) return;
      streams = set;
      get(".rr-caption").textContent = "Gray marks the first walk. The flag is a simulated goal. " + (set.length ? "LiDAR was aligned offline." : "No reliable scan placement.");
      drawMap();
    });
    select.value = run;
    slider.max = walks[run].rows.length - 1;
    draw();
    get(".rr-reader").textContent = walks[run].label + ". " + slider.getAttribute("aria-valuetext") + " " + get(".rr-note p").textContent;
  }
  play.addEventListener("click", () => timer ? stop() : start());
  select.addEventListener("change", () => choose(+select.value));
  slider.addEventListener("input", () => {
    stop();
    frame = +slider.value;
    draw();
  });
  root.closest("details")?.addEventListener("toggle", (e) => {
    if (!e.target.open) stop();
  });
  switches.forEach((b) => b.addEventListener("click", () => {
    const key = b.dataset.layer;
    if (visible.has(key)) visible.delete(key);
    else visible.add(key);
    b.setAttribute("aria-pressed", String(visible.has(key)));
    drawMap();
  }));
  jumps.forEach((b, i) => b.addEventListener("click", () => choose(examples[i].run, examples[i].frame)));
  choose(examples[0].run, examples[0].frame);
  liquid(get(".seg"));
}
