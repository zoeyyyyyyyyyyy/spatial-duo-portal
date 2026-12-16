import { tests } from "./test-counts.js?v=20261216results3";
import { comparison } from "./visit-comparison.js?v=20261216results3";
import { liquid, wakeSlider, stepPlayer } from "./bencho.js?v=20261216results3";
import { mountScenes, walkFrame } from "./scene-guide.js?v=20261216results3";
import { mountField } from "./field-checks.js?v=20261216results3";
import { mountReturn } from "./return-replay.js?v=20261216results3";
const secs = (t) => t.toFixed(2) + " s";
function choices(group, callback) {
  const buttons = [...group.querySelectorAll("button")];
  buttons.forEach((button, i) => button.addEventListener("click", () => {
    buttons.forEach((b, k) => b.setAttribute("aria-pressed", String(i === k)));
    callback(i);
  }));
  callback(buttons.findIndex((b) => b.getAttribute("aria-pressed") === "true"));
  liquid(group);
}
const switcher = (label, options, index = 0) => `<div role="group" class="seg" aria-label="${label}">${options.map((name, i) => `<button type="button" aria-pressed="${i === index}">${name}</button>`).join("")}</div>`;
function arrival(slot, overview = false) {
  const approaches = [
    ["November 27", "Northeast", 11.29, 33.25, 35.25, 39.63],
    ["November 29", "South", 442.58, 448.25, 449.75, 450.94]
  ];
  slot.className = "stage nt-stage";
  slot.innerHTML = `<div class="nt-head"><strong>Time to prepare</strong>${switcher("Entrance", ["Northeast", "South"], overview ? 0 : 1)}</div>
    <div class="nt-approach" aria-live="polite"></div>
    <div class="nt-gap"><div class="nt-head"><strong>Camera gaps on Nov 29</strong>${switcher("Simulated interruption length", ["2 s", "4 s", "8 s"], 1)}</div>
    <div class="nt-outages" aria-live="polite"></div></div>`;
  const [day, gap] = slot.querySelectorAll(".seg");
  choices(day, (i) => {
    const [, door, start, from, to, end] = approaches[i];
    slot.querySelector(".nt-approach").innerHTML = `<ol>${[
      ["Prepare the map", secs(start), door + " door"],
      ["Cross the outer door", from + "–" + to + " s", "Video review"],
      ["Confirm entry", secs(end), "Camera and motion"]
    ].map(([label, value, context]) => `<li><b>${label}</b><strong>${value}</strong><span>${context}</span></li>`).join("")}</ol>
    <p><b>${(from - start).toFixed(2)} seconds</b> to prepare before the earliest crossing. ${i ? "The walker had already passed the northwest, north and northeast doors." : "No other door triggered preparation on this approach."}</p>`;
  });
  if (overview) {
    slot.querySelector(".nt-gap").remove();
    return;
  }
  choices(gap, (i) => {
    slot.querySelector(".nt-outages").innerHTML = `<div class="nt-bars">${[["Original rule", [5, 0, 0][i]], ["Revised replay", 12]].map(([label, n]) => `<div><span>${label}</span><div class="nt-twelve" aria-hidden="true">${Array.from({ length: 12 }, (_, k) => `<i class="${k < n ? "on" : ""}"></i>`).join("")}</div><b>${n} / 12</b></div>`).join("")}</div><small>Entry detections in 12 interruptions of one recording. Longest extra wait in the revised replay was ${[2.985, 3.981, 7.976][i].toFixed(2)} s.</small>`;
  });
}
function junction(slot) {
  const start = 450.94, end = 566.31;
  const events = [
    [464.64005, "First cue", "The first left-turn cue appeared 8.86 seconds before the earliest possible arrival. The destination was simulated."],
    [470.5, "3 s to go", "Three seconds before the stairs, the two walks still had no visual match. Compare the left-turn cues above."],
    [473.026267, "Withdrawal", "The revised cue ended just before the stairs. The earlier version still suggested a left turn."],
    [473.5, "At the stairs", "Video places arrival between 473.50 and 479.00 s. The walker turned left, but we do not know the intended destination."],
    [473.7599, "Visual match", "The first visual match appeared 0.26 seconds after the earliest possible arrival. The replay confirmed the location at 477.76 s."],
    [535, "New corridor", "The walker was about 41–42 m from the first path. This distance does not measure localization accuracy."]
  ];
  slot.className = "stage nt-stage nt-movie vc-stage";
  slot.innerHTML = `<div class="vc-body"></div>
    <div class="vc-cameras">
      <div><span>Nov 27 reference</span><img src="ll2-assets/outdoor/f50.jpg" alt="Earlier visit showing the yellow wall, staircase and long corridor"></div>
      <div><span>Nov 29 replay</span><div class="nt-film"><video playsinline muted preload="metadata" src="ll2-assets/outdoor-20261129/walk.mp4?v=1" aria-label="The approach to the stairs, with people blurred"></video><p hidden>Video unavailable. The timing comparison still works.</p></div></div>
    </div>
    <div class="nt-controls"><button type="button" aria-label="Play approach to stairs" class="nt-play"><i></i></button>
    <div class="nt-track"><input type="range" min="${start}" max="${end}" step="0.01" aria-label="Time in the November 29 walk"></div>
    <output></output></div>
    <div class="nt-event"><div class="nt-stops" role="group" aria-label="Jump to an observation">${events.map(([t, label]) => `<button type="button"><span>${secs(t)}</span>${label}</button>`).join("")}</div>
    <p class="nt-explain" aria-live="polite"></p></div>`;
  const compare = comparison(slot, switcher, choices);
  const film = slot.querySelector("video"), control = slot.querySelector(".nt-play"), seek = slot.querySelector("input");
  const stops = [...slot.querySelectorAll(".nt-stops button")], copy = slot.querySelector(".nt-explain"), readout = slot.querySelector("output");
  let previous = -2, raf = 0, fallback = false, playing = false, clock = 0, at = start;
  const display = (t) => {
    at = Math.max(start, Math.min(t, end));
    compare(at);
    readout.textContent = secs(at);
    seek.value = at;
    seek.setAttribute("aria-valuetext", secs(at));
    seek.parentElement.style.setProperty("--now", (at - start) * 100 / (end - start) + "%");
    const k = events.findLastIndex((e) => e[0] <= at + 1e-5);
    if (k !== previous) {
      previous = k;
      stops.forEach((b, i) => b.setAttribute("aria-pressed", String(k === i)));
      copy.textContent = k < 0 ? "The first indoor junction is ahead. No area cue yet." : events[k][2];
    }
  };
  function toggle(on) {
    playing = on;
    control.classList.toggle("playing", on);
    control.setAttribute("aria-label", on ? "Pause approach to stairs" : "Play approach to stairs");
    if (!on) {
      film.pause();
      cancelAnimationFrame(raf);
    }
  }
  function jump(value) {
    toggle(false);
    display(value);
    if (!fallback && film.readyState) film.currentTime = at;
  }
  function tick() {
    if (!playing) return;
    display(fallback ? (performance.now() - clock) / 250 : film.currentTime);
    if (at >= end) toggle(false);
    else raf = requestAnimationFrame(tick);
  }
  function unavailable() {
    if (fallback) return;
    fallback = true;
    film.hidden = true;
    film.nextElementSibling.hidden = false;
    clock = performance.now() - at * 250;
  }
  film.addEventListener("error", unavailable);
  film.addEventListener("loadedmetadata", () => {
    film.currentTime = at;
  });
  if (film.error) unavailable();
  control.onclick = async () => {
    if (playing) return toggle(false);
    if (at >= end) jump(start);
    toggle(true);
    if (!fallback) {
      try {
        film.playbackRate = 4;
        await film.play();
      } catch {
        if (!playing) return;
        unavailable();
      }
    }
    if (playing) {
      clock = performance.now() - at * 250;
      cancelAnimationFrame(raf);
      tick();
    }
  };
  stops.forEach((b, i) => b.onclick = () => jump(events[i][0]));
  seek.oninput = () => {
    const t = Number(seek.value);
    jump(events.find((e) => +e[0].toFixed(2) === t)?.[0] ?? t);
  };
  seek.onkeydown = (e) => {
    const delta = { ArrowLeft: -0.25, ArrowRight: 0.25, ArrowDown: -0.25, ArrowUp: 0.25, PageDown: -2, PageUp: 2 }[e.key];
    if (delta) {
      e.preventDefault();
      jump(at + delta);
    }
  };
  slot.closest("details").addEventListener("toggle", (e) => {
    if (!e.target.open) toggle(false);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) toggle(false);
  });
  new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting) toggle(false);
  }).observe(slot);
  jump(470.5);
}
function starts(slot) {
  const walks = [["60° apart, 90", 3.942], ["60° apart, 110", 1.947], ["30° apart, 75", 5.923], ["30° apart, 90", 1.972], ["30° apart, 110", 1.956], ["30° apart, 130", 1.958], ["30° apart, 170", 1.958]];
  slot.className = "stage nt-stage";
  slot.innerHTML = `<div class="nt-head"><strong>One earlier walk on LL2</strong><output aria-live="polite"></output></div>
    <div class="nt-race"><div><div class="again-pair"><img src="setup/return-earlier.jpg" alt="Earlier view of the elevator lobby"><img src="setup/return-later.jpg" alt="Same details marked on a later visit"></div>
    <small>Example of shared features on two visits.</small></div>
    <div class="nt-bars">${walks.map(([label, t]) => `<div><span>${label} mm</span><i><i></i></i><b>${secs(t)}</b></div>`).join("")}</div></div>
    <div class="nt-controls"><button class="nt-play" type="button" aria-label="Replay the seven starts"><i></i></button>
    <div class="nt-wake"><input type="range" min="0" max="6" step="0.01" value="6" aria-label="Seconds since each walk began"></div><output></output></div>
    <small>Drag to compare the first six seconds. A blue bar marks the first confirmed location in this test.</small>`;
  const input = slot.querySelector("input"), play = slot.querySelector("button"), wake = wakeSlider(input);
  const bars = [...slot.querySelectorAll(".nt-bars > div")], [count, time] = slot.querySelectorAll("output");
  let raf = 0, clock = 0;
  function show(t) {
    input.value = t;
    input.setAttribute("aria-valuetext", secs(t));
    wake();
    time.textContent = secs(t);
    let hits = 0;
    bars.forEach((row, i) => {
      const stop2 = walks[i][1], hit = t >= stop2;
      if (hit) hits++;
      row.classList.toggle("matched", hit);
      row.querySelector("i i").style.transform = "scaleX(" + Math.min(t, stop2) / 6 + ")";
      row.querySelector("b").textContent = hit ? secs(stop2) : "…";
    });
    const result = hits + " of 7 matched";
    if (count.textContent !== result) count.textContent = result;
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    play.classList.remove("playing");
    play.setAttribute("aria-label", "Replay the seven starts");
  }
  function tick() {
    const t = Math.min(6, (performance.now() - clock) / 1e3);
    show(t);
    if (t === 6) stop();
    else raf = requestAnimationFrame(tick);
  }
  play.onclick = () => {
    if (raf) return stop();
    clock = performance.now() - (input.valueAsNumber >= 6 ? 0 : input.valueAsNumber * 1e3);
    play.classList.add("playing");
    play.setAttribute("aria-label", "Pause the seven starts");
    raf = requestAnimationFrame(tick);
  };
  input.oninput = () => {
    stop();
    show(input.valueAsNumber);
  };
  slot.closest("details").addEventListener("toggle", (e) => {
    if (!e.target.open) stop();
  });
  show(6);
}
const maps = [
  ["8 views", "Full detail", 340374, 3833, 53, 25, 5],
  ["29 views", "Compact", 357226, 3884, 84, 46, 7],
  ["10 views", "Full detail", 500923, 5610, 72, 33, 6],
  ["29 views", "Medium detail", 507263, 5570, 80, 47, 6],
  ["15 views", "Full detail", 548602, 6142, 62, 33, 5],
  ["29 views", "Higher detail", 643611, 7110, 87, 50, 7],
  ["29 views", "Full set, compact", 1122175, 12544, 90, 53, 7],
  ["29 views", "Full set, original", 3166768, 12544, 91, 55, 7]
];
function storage(slot) {
  slot.className = "stage nt-stage nt-maps";
  slot.innerHTML = `<div class="nt-head"><strong>What fits in the map?</strong><span>Select a row. Longer bars mean more positions.</span></div>
    <div class="nt-score" aria-live="polite"><div><strong></strong><span>Landmark data</span></div><div><strong></strong><span>Positions in 119 updates</span></div><div><strong></strong><span>Walks matched by 10 s</span></div></div>
    <div class="nt-options" role="group" aria-label="Compare saved landmark maps">${maps.map(([views2, budget, bytes, points, n], i) => `<button type="button" aria-pressed="${i === 1}">
    <span>${views2}<small>${budget}</small></span><span>${Math.round(bytes / 1e3).toLocaleString("en-US")} kB</span><i><i style="width:${100 * n / 119}%"></i></i><span>${n}<span class="nt-denom"> / 119</span></span></button>`).join("")}</div>
    <p class="nt-reason"></p>`;
  const rows = [...slot.querySelectorAll("button")];
  const [size, count, initial] = slot.querySelectorAll(".nt-score strong");
  function choose(i) {
    rows.forEach((row, k) => row.setAttribute("aria-pressed", String(i === k)));
    const [, , bytes, points, n, fresh, starts2] = maps[i];
    size.textContent = (bytes / 1e6).toFixed(3) + " MB";
    count.textContent = n;
    initial.textContent = starts2 + " of 7";
    slot.querySelector(".nt-reason").textContent = points.toLocaleString("en-US") + " landmarks. Of the " + n + " positions, " + fresh + " had visual support and " + (n - fresh) + " relied on recent motion.";
  }
  rows.forEach((row, i) => {
    row.onclick = () => choose(i);
    row.onkeydown = (e) => {
      if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
      e.preventDefault();
      const next = e.key === "Home" ? 0 : e.key === "End" ? rows.length - 1 : Math.max(0, Math.min(rows.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)));
      rows[next].focus();
      choose(next);
    };
  });
  choose(1);
}
const fmt = (n) => n.toLocaleString("en-US");
function compareRows(slot, { title, labels, scopes, menus, note, render, lower = false }) {
  slot.className = "stage nt-stage nt-maps nt-selection";
  slot.innerHTML = '<div class="nt-head"><strong>' + title + "</strong>" + (scopes ? switcher(title, scopes) : "") + "</div>" + (menus ? "<label>Compare<select>" + menus.map((m) => "<option>" + m + "</option>").join("") + "</select></label>" : "") + '<small class="nt-sample"></small><div class="nt-score" aria-live="polite" aria-atomic="true">' + labels.map((l) => "<div><strong></strong><span>" + l + "</span></div>").join("") + '</div><div class="nt-options" role="group" aria-label="' + title + '"></div><small>' + note + '</small><p class="nt-reason" aria-live="polite"></p>';
  const list = slot.querySelector(".nt-options"), menu = slot.querySelector("select");
  let scope = 0, active = 0;
  function rebuild() {
    const { sample, rows } = render(scope, menu?.selectedIndex || 0);
    slot.querySelector(".nt-sample").textContent = sample;
    const best = (lower ? Math.min : Math.max)(...rows.map((r) => r.value));
    list.innerHTML = rows.map((r, i) => '<button type="button" data-arm="' + r.key + '" aria-pressed="false"><span>' + r.name + "</span><span>" + r.tag + '</span><i aria-hidden="true"><i style="width:' + r.width + '%"></i></i><span class="' + (best === r.value ? "nt-best" : "") + '">' + r.text + "</span></button>").join("");
    const options = [...list.children];
    function select(i) {
      active = i;
      options.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
      slot.querySelectorAll(".nt-score strong").forEach((e, j) => e.textContent = rows[i].score[j]);
      const reason = slot.querySelector(".nt-reason");
      reason.textContent = rows[i].explain;
      if (rows[i].source) {
        const a = document.createElement("a");
        a.href = "https://github.com/" + rows[i].source;
        a.textContent = rows[i].key === "2" ? "π³X backbone" : "Project";
        reason.append(" ", a);
      }
    }
    options.forEach((button, i) => {
      const r = rows[i];
      button.setAttribute("aria-label", [r.name, r.tag, r.access || r.text, r.value === best ? "best in this group" : ""].filter(Boolean).join(", "));
      button.onclick = () => select(i);
      button.onkeydown = (e) => {
        if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
        e.preventDefault();
        const k = e.key === "Home" ? 0 : e.key === "End" ? options.length - 1 : Math.max(0, Math.min(options.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)));
        options[k].focus();
        select(k);
      };
    });
    select(Math.min(active, rows.length - 1));
  }
  if (menu) menu.addEventListener("change", () => {
    if (scopes) active = 0;
    rebuild();
  });
  if (scopes) choices(slot.querySelector(".seg"), (i) => {
    scope = i;
    rebuild();
  });
  else rebuild();
}
const implementations = { votes: "Our test", orb: "OpenCV", salad: "Released model", xfeat: "Released model", dbow: "VGGT-Long", vlad: "Our version", bow: "Control", coverage: "Adaptation" };
const matchers = {
  votes: ["Spatial Duo", "Spatial Duo, ORB and SALAD tied on the first map."],
  orb: ["ORB", "ORB tied with Spatial Duo on the first map."],
  xfeat: ["XFeat", "XFeat finished one check behind Spatial Duo on the first map."],
  salad: ["SALAD", "Compare whole images with the released SALAD model."],
  vlad: ["VLAD", "We tested our own version of VLAD."],
  dbow: ["DBoW2", "This comparison used the DBoW2 component of VGGT-Long."],
  bow: ["Word counts", "This simple comparison produced the fewest positions in the first-map test."],
  coverage: ["KV-SLAM adaptation", "We tested one idea from KV-SLAM. The full system appears separately in the paper results."],
  hybrid: ["Two plus one", "The combined option tied with the KV-SLAM adaptation on these recordings."],
  one: ["Top match", "Check only the strongest view."],
  fixed: ["Fixed views", "The fixed selection gave no positions on the first map."],
  all: ["Full search", "Check every saved view."],
  exact: ["Exact search", "Find nearest features by exhaustive comparison."],
  mutual: ["Mutual matches", "Require a feature pair to match in both directions."],
  sequence: ["Recent matches", "This version finished one check behind Spatial Duo on the first map."],
  tiny: ["Image brightness", "Compare brightness in a small grayscale image."],
  depth: ["Depth pattern", "This depth comparison had 28 positions in range on the first map."],
  margin: ["Two or three", "This version needed 342 checks on the first map."],
  flex: ["Two to five", "This version needed 344 checks on the first map."],
  stop5: ["First match", "The shortest test with an early exit used 243 checks on the first map."],
  stop10: ["Stricter match", "The stricter version used 252 checks on the first map."],
  "salad-cls": ["SALAD backbone", "Use only the image token from the fine-tuned encoder."],
  "salad-limit": ["SALAD filtered", "The filtered SALAD test used 292 checks on the first map."],
  "salad-int8": ["SALAD · 8 bits", "All 469 sets matched. The lower two ranks swapped once."],
  "salad-sign": ["SALAD · 1 bit", "Saving signs alone changed 28 of 469 first choices."]
};
const families = {
  "Matching methods": ["votes", "orb", "salad", "xfeat", "coverage", "vlad", "dbow", "bow"],
  "When to stop": ["locked-votes", "votes", "stop5", "stop10", "margin", "flex", "all"],
  "Number of views": ["one", "top2", "votes", "top5", "top7", "top15", "all"],
  "Image index size": ["salad", "salad-int8", "salad-sign", "salad-cls", "xfeat", "orb", "dbow", "vlad"],
  "Which views to keep": ["votes", "coverage", "hybrid", "fixed", "one", "all"],
  "Other visual cues": ["exact", "mutual", "sequence", "tiny", "depth", "salad-limit"],
  "After a position fix": ["locked-votes", "locked-orb", "locked-xfeat", "locked-salad", "locked-vlad", "locked-dbow", "locked-bow", "locked-coverage"]
};
const indexBytes = { salad: 979968, "salad-int8": 244992, "salad-sign": 30624, "salad-cls": 89088, xfeat: 1187840, orb: 277914, dbow: 165260, vlad: 491520 };
function viewSelection(slot) {
  const checks = slot.dataset.study === "view-checks", size = slot.dataset.study === "index-size";
  const groups = checks ? [1, 6] : size ? [3] : [0, 2, 4, 5];
  const title = checks ? "When can we stop checking?" : size ? "How much space does the index need?" : "View matching · our walks";
  compareRows(slot, {
    title,
    scopes: ["First map", "All pairs"],
    menus: groups.length > 1 ? groups.map((i) => Object.keys(families)[i]) : null,
    labels: ["Within 2 m and 15°", "Fix by 10 s", "View checks"],
    note: "Longer bars mean more positions in range.",
    render(scope, menu) {
      const index = groups[menu];
      const total = scope ? 469 : 119, pairs = scope ? 28 : 7, methods = scope ? tests.all : tests.first;
      const sample = index === 3 ? "Sizes cover the first map’s retrieval data only. Model weights and the shared landmark map are extra." : scope ? "28 pairs from eight recordings. All methods share our original tracker." : "Seven returns, one 357 kB map. Only view selection changes in our original tracker.";
      const rows = Object.values(families)[index].map((key) => {
        const [value, fresh, early, checks2] = methods[key], lock = key.startsWith("locked-");
        const [label, how] = matchers[key.replace("locked-", "")] || ["Top " + key.slice(3), "Check the highest ranked views first."];
        const name = key === "locked-votes" && index === 1 ? "After a fix" : label;
        const tag = index === 3 ? Math.round(indexBytes[key] / 1e3) + " kB" : index === 0 ? implementations[key] : fmt(checks2) + " checks";
        const lead = lock ? "This version shortened the comparison after the first fix." : how;
        const explain = lead + " " + fresh + " visual fixes, " + (value - fresh) + " from motion.";
        return { key, name, tag, value, width: 100 * value / total, text: value, access: value + " of " + total + " in range", score: [value + "/" + total, early + "/" + pairs, fmt(checks2)], explain };
      });
      return { rows, sample };
    }
  });
}
function depthMemory(slot) {
  const labels = { anchor2: "Three scans", recent15: "Last 15 + current", adaptive: "Adaptive history", recent7: "Last 7 + current", current: "Current only", recent2: "Last 2 + current", resident2: "Reuse two frames", top2: "Two best overlaps", greedy2: "Two complementary", rolling2: "Two from last seven", full: "All history" };
  compareRows(slot, {
    title: "How much of the next scan did we see?",
    scopes: ["Phone A", "Phone B"],
    labels: ["Coverage", "Point data", "Transitions"],
    note: "Bars show mean coverage of the next scan. Point sizes are averages for the frames selected at each step.",
    render(i) {
      const rows = Object.entries(labels).map(([key, name]) => {
        const [value, bytes] = tests.depth[key][i ? "B" : "A"], text = value.toFixed(2) + "%", tag = Math.round(bytes / 1e3) + " kB";
        const explain = key === "anchor2" ? "This version saved " + (i ? "75.2" : "75.7") + "% of the point bytes versus keeping up to 15 earlier frames." : "Average coverage across " + (i ? 675 : 697) + " transitions was " + text + ". The selected points used " + tag + " on average.";
        return { key, name, tag, text, value, width: value, score: [text, tag, i ? 675 : 697], explain };
      });
      return { sample: "25 walks. Each phone is scored separately. A cell counts if a saved surface lies within 15 cm.", rows };
    }
  });
}
function depthMotion(slot) {
  const names = { rootsift_pnp: "RootSIFT + PnP", lk_video: "Video tracking", orb_pnp: "ORB + PnP", rootsift_then_hybrid: "RootSIFT + alignment", lk_endpoints: "Two-frame tracking", open3d_hybrid: "Open3D hybrid", open3d_color: "Open3D color", identity: "Assume no motion" };
  compareRows(slot, {
    title: "Where did we move in two seconds?",
    labels: ["In range", "Outside range", "No estimate"],
    note: "Longer bars mean more intervals in range. We count every interval, including missing estimates.",
    render() {
      return { sample: "140 intervals from eight walks. Each estimate had to agree with recorded phone motion within 0.5 m and 10°.", rows: Object.entries(names).map(([key, name]) => {
        const score = tests.motion[key], value = score[0];
        return { key, name, value, tag: 140 - score[2] + " returned", score, text: value, width: 100 * value / 140, explain: "Of 140 intervals, " + value + " agreed with the motion record. " + score[1] + " fell outside the limits and " + score[2] + " had no estimate." };
      }) };
    }
  });
}
function published(slot) {
  const sets = ["TUM RGB-D", "7-Scenes", "EuRoC", "KITTI", "Oxford Spires", "7-Scenes surfaces", "EuRoC surfaces"];
  compareRows(slot, {
    title: "KV-SLAM paper · public datasets",
    menus: sets,
    lower: true,
    labels: ["Mean error", "Measure", "Paper table"],
    note: "Shorter bars mean less error.",
    render(_, j) {
      const max = Math.max(...tests.paper.map((row) => row[2 + j])), digits = j < 3 ? 3 : 2, unit = j < 5 ? "m" : "cm";
      return {
        sample: j < 5 ? "Zhang et al. aligned scale, rotation and position. Spatial Duo has no score here." : "Zhang et al. measured two-way surface distance. Spatial Duo has no score here.",
        rows: tests.paper.map(([name, source, ...data], i) => {
          const value = data[j], text = value.toFixed(digits);
          const explain = { 1: "The authors excluded a failed Oxford run from this system’s average.", 2: "The authors adapted VGGT-SLAM with a π³X backbone and excluded one failed KITTI run.", 7: "These are full systems. Our separate test adapted one view-selection rule." }[i] || "The paper reports " + text + " " + unit + " for " + name + " on " + sets[j] + ".";
          return { key: String(i), name, source, tag: unit, value, width: 100 * value / max, text, access: text + " " + unit, score: [text + " " + unit, j < 5 ? "Path" : "Surface", j < 3 ? 1 : j < 5 ? 2 : 3], explain };
        }).reverse()
      };
    }
  });
}
mountField(document.getElementById("bench-rig"), "rig-direction");
arrival(document.getElementById("bench-entry"), true);
viewSelection(document.querySelector("#view-selection [data-study]"));
published(document.querySelector("#kv-slam [data-study]"));
mountScenes(document.querySelector("#scene-guide"));
const views = { "entry-window": (slot) => arrival(slot), "two-days": junction, "hall-revisit": starts, "turn-check": mountReturn, "small-map": storage, "view-checks": viewSelection, "index-size": viewSelection, "depth-memory": depthMemory, "depth-motion": depthMotion };
for (const slot of document.querySelectorAll(".nav-test [data-study]")) {
  let render = function() {
    if (study.open && !slot.firstElementChild) (views[key] || mountField)(slot, key);
  };
  const key = slot.dataset.study, study = slot.closest("details");
  study.addEventListener("toggle", render);
  render();
}
function walkthrough(host) {
  const methods = [
    [
      ["Approach the building", "On the second visit, the walker passed three entrances before going in. GPS alone reported entry over four minutes early.", "entry-window", "Compare two approaches"],
      ["Cross the door", "The replay confirmed the south entrance 1.2 to 2.7 seconds after the crossing. Video review gives a time window for that crossing.", "street-entrance", "Check the entrance timing"],
      ["Stay in the corridor", "The revised replay put 12 of 545 positions outside the walking area, down from 136. The plan itself was the reference for this check.", "watch", "Inspect the walk on the plan"],
      ["Try another corridor", "The second visitor walked beyond the first route. The plan suggested a connection at 357 of 370 checks. The destination door still needs a visit.", "two-days", "See where the walks diverge"],
      ["Watch the turn cue", "For a simulated destination, the left-turn cue appeared 8.86 seconds before the earliest arrival. The revised cue disappeared 0.47 seconds before that point.", "two-days", "Compare the turn cues"]
    ],
    [
      ["Start from a different door", "The two visitors entered through different doors. Without a plan, a familiar entrance could not tell the second visitor where to turn.", "two-days", "Compare the two walks"],
      ["Look beyond the entrance", "The first visit covered part of the building. A side corridor that no one has walked remains unverified.", "small-map", "Compare saved maps"],
      ["Find a familiar view", "The same staircase appeared on both visits. The second walker approached it from a different direction.", "two-days", "Compare the camera views"],
      ["Recognize the stairs", "The first visual match arrived 0.26 seconds after the earliest possible arrival. We wanted three seconds of advance notice.", "two-days", "Inspect the timing"],
      ["Reach a new branch", "The second walk continued well beyond the first path. We have no verified turn for that branch from the first walk alone.", "two-days", "See the new corridor"]
    ]
  ];
  host.className = "stage nt-story";
  host.innerHTML = `<div class="sg-stage"><svg role="img" viewBox="0 0 560 366"></svg></div>
    ${switcher("Map available for this walk", ["With a floor plan", "Without a plan"])}
    <div class="nt-side"><div class="sg-copy" aria-live="polite" aria-atomic="true"><h4></h4><p></p><a></a></div>
    <div class="nt-story-tools"><div role="group" aria-label="Play the illustrated comparison"></div></div></div>`;
  const art = host.querySelector(".sg-stage svg"), link = host.querySelector("a");
  const player = host.querySelector('.nt-story-tools [role="group"]');
  let current = 0, mode = 0;
  const play = stepPlayer(player, { steps: methods[0].length, labels: methods[0].map((s) => s[0]), pace: 7, auto: true, onStep(i) {
    const steps = methods[mode];
    const [label, description, target, action] = steps[i];
    current = i;
    art.innerHTML = `<g class="sg-enter">${walkFrame(i, mode === 1)}</g>`;
    art.setAttribute("aria-label", label + ". " + [...art.querySelectorAll("text")].map((n) => n.textContent).join(". "));
    host.querySelector("h4").textContent = i + 1 + ". " + label;
    host.querySelector("p").textContent = description;
    link.href = "#" + target;
    link.textContent = action;
  } });
  choices(host.querySelector(".seg"), (i) => {
    if (i === mode) return;
    mode = i;
    player.querySelectorAll(".spl-dot").forEach((b, k) => b.setAttribute("aria-label", methods[mode][k][0]));
    play.set(current);
  });
}
walkthrough(document.querySelector("#walk-steps"));
