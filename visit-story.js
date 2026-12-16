import { mountReplay } from "./replay.js?v=20261216results3";
import { wakeSlider, liquid } from "./bencho.js?v=20261216results3";
import { mapPair } from "./duo-depth.js?v=20261216results3";
import { overlay } from "./plan-overlay.js?v=20261216results3";
import { entryPhase } from "./visit-entry.js?v=20261216results3";
import relay from "./relay-results.js?v=20261216results3";
import visits from "./visit-data.js?v=20261216results3";
const result = relay.cases.northwest;
const [issue, withdraw] = result.memory.checks[0].intervals[0];
const fmt = (t) => t.toFixed(2) + " s";
const word = (turn) => ({ left: "Left", right: "Right", straight: "Straight ahead" })[turn];
const runs = ["outdoor", "outdoor-20261129"];
const titles = ["First visit", "Second visit"];
const target = relay.deadline;
const button = (s, info = "") => '<button type="button" ' + info + ">" + s + "</button>";
const lead = (t, second, entry, landmark, loop) => {
  const phase = entryPhase(entry, t);
  const name = second ? "south" : "northeast";
  if (phase === "Outer door" || phase === "Inner door") {
    const [a, b] = phase === "Outer door" ? entry.outer : entry.inner;
    return [phase + " on video · " + a + "–" + b + " s", t >= entry.t ? "The replay confirmed the " + name + " entrance at " + fmt(entry.t) + "." : "The camera shows the crossing. The replay has yet to confirm the " + name + " entrance."];
  }
  if (phase === "Between doors") return [phase, "The outer door is behind us. The replay is still checking the entrance."];
  if (phase === "Entry confirmed") return ["Entry confirmed · " + fmt(entry.t), "The replay now uses the " + name + " entrance to place the walk on the floor plan."];
  if (!second) {
    if (t < entry.prepare) return ["Approach the building", "GPS gives a rough location outside. The phone records motion as we walk toward the building."];
    if (t < entry.t) return ["Find the entrance", "The northeast door is nearby. The replay waits for evidence that we have crossed it."];
    if (t < landmark) return ["Place the scan on the plan", "Follow the blue dot from the northeast entrance. The scan shows more of the corridor as the visitor walks."];
    return ["Save the stair junction", "The two estimates for the stairs are about four metres apart. The exact location is still uncertain."];
  }
  if (t < entry.prepare && loop.path.length) {
    if (t < loop.gps[1].t) return ["Where did the second walk start?", `Phone B’s motion places the start near the south door, ${loop.startGap.toFixed(1)} m from the first GPS reading. The true start wasn’t surveyed.`];
    if (t < 30) return ["Why did the GPS marker jump?", `The first two GPS fixes were ${loop.gpsShift.toFixed(1)} m apart. Over those ${loop.elapsed.toFixed(1)} seconds, Phone B recorded ${loop.motionShift.toFixed(1)} m of displacement.`];
    return ["Around the building", "Compare GPS with the shape of the walk recorded by Phone B. We aligned the two paths after the walk. The starting point is still unverified."];
  }
  if (t < entry.t) return ["Approach from another side", "Gray marks the first walk. The south entrance is still " + (t < entry.prepare ? "ahead." : "a candidate.")];
  if (t < issue) return ["Locate the second visitor", "The floor plan gives the direction from the south door to a simulated northwest destination. The saved stair location helps time the turn."];
  if (t < withdraw) {
    const count = (arm) => arm.rows.findLast((row) => row[0] <= t)?.[2];
    return [
      word(result.memory.turn) + " at the stairs · simulated",
      count(result.memory) + " of 128 position samples support the turn with the first walk, versus " + count(result.graph) + " with the plan alone."
    ];
  }
  if (t < relay.arrival) return ["Turn cue withdrawn", "Support fell short. The replay stopped suggesting a left " + (relay.arrival - withdraw).toFixed(2) + " seconds before the earliest arrival at the stairs."];
  if (t < visits.first) return ["At the stairs", "This is the earliest arrival visible on video. The turn cue is off. The camera has not matched the first visit yet."];
  if (t < 484.76) return ["The camera recognises the stairs", "Without the plan, this first visual match came " + (visits.first - relay.arrival).toFixed(2) + " seconds after the earliest arrival."];
  if (t >= 484.76 && t < 509) return ["Along the auditorium wall", "The original estimate drifts across the corridor edge. Switch between Replay and Offline fit to see how the full walk changes the alignment."];
  return ["Beyond the first walk", "The visitor takes a different corridor. Blue shows an estimated position, not a verified route to a destination."];
};
export function mountVisits(root, { base, first, second, arrival, selected, changed, onReady, initialTime }) {
  root.disposeReplay?.();
  const files = [first, second], duration = files.map((x) => x.duration);
  let active = selected, playing = false, rate = 4, closed = false, ready = false, previous = "", times = [Math.min(104.04, duration[0]), target];
  const { entries, outdoor, approach, loop } = arrival;
  const perimeter = loop.gps;
  const doorMoments = (e) => [
    e.outer && [e.outer[0], "Outer door"],
    e.inner && [e.inner[0], "Inner door"],
    [e.t, "Entry confirmed"]
  ].filter(Boolean).sort((a, b) => a[0] - b[0]);
  const landmark = first.versions.new.positions.find((p) => p.t >= 100).t;
  const jumps = [
    [[0, "Approach"], ...doorMoments(entries[0]), [64.1, "Map the corridor"], [104.04, "Save the stairs"]],
    [
      [0, "Start"],
      ...loop.path.length ? [[loop.gps[1].t, "GPS jump"], [440, "Full loop"]] : [],
      [entries[1].t, "South door"],
      [issue, "Turn cue"],
      [target, "3 s before"],
      [withdraw, "Withdrawn"],
      [visits.first, "Visual match"],
      [491.27, "Corridor wall"],
      [535, "Next bend"]
    ]
  ];
  const abort = new AbortController();
  const settings = { single: false, points: true, wide: false, phones: [true, true], tint: false, fit: true };
  const sources = [];
  const apis = [], slots = [];
  root.innerHTML = `<div class="visits">
    <div class="visit-top">
      <div class="seg vs-switch" role="group" aria-label="Visit to explore">${titles.map((s, i) => button(s, 'aria-pressed="' + (i === active) + '"')).join("")}</div>
      <div class="vs-picker"></div>
    </div>
    <div class="visit-tell"><div><strong></strong><p></p></div>
      ${button('<span aria-hidden="true"></span>LiDAR on map', 'class="vs-layer" aria-pressed="true"')}
    </div>
    <div class="visit-stage"></div>
    <div class="rp-transport vs-clock">
      <button type="button" class="rp-play" aria-label="Play both visits"><svg viewBox="0 0 20 20" aria-hidden="true"><path class="p" d="M6 4l10 6-10 6z"/><path class="s" d="M5 4h3.5v12H5zM11.5 4H15v12h-3.5z"/></svg></button>
      <div class="rp-track">
        <div class="vs-halves"><span>First visit</span><span>Second visit</span></div>
        <input class="rp-scrub" type="range" min="0" max="2" step="any" aria-label="Time across both visits">
      </div>
      <output class="rp-time"></output>
      <div class="seg rp-speed" role="group" aria-label="Playback speed">${[1, 4, 16].map((n) => button(n + "×", 'data-rate="' + n + '" aria-pressed="' + (rate === n) + '"')).join("")}</div>
    </div>
    <div class="visit-jumps" role="group" aria-label="Moments in this visit"></div>

    <div class="visit-notes"><span class="vs-key"><b>Current scan</b><b class="vs-path">Position</b><b>First visit</b><b class="vs-approach">Approach · offline</b><b class="vs-gps">GPS</b><b>Test route</b></span><small></small></div>

  </div>`;
  const $ = (s) => root.querySelector(s), all = (s) => [...root.querySelectorAll(s)];
  const slider = $(".vs-clock input"), wake = wakeSlider(slider), play = $(".vs-clock .rp-play");
  const controls = all(".vs-switch button"), speeds = all(".vs-clock [data-rate]");
  liquid($(".vs-switch"));
  liquid($(".vs-clock .rp-speed"));
  function paint(i, t, layers) {
    times[i] = t;
    if (i !== active || closed) return;
    slider.value = i + Math.min(i ? 1 : 0.99999999, t / duration[i]);
    wake();
    const time = fmt(t);
    $(".vs-clock output").textContent = time + " / " + fmt(duration[i]);
    slider.setAttribute("aria-valuetext", titles[i] + " at " + time);
    const [title, copy] = lead(t, i, entries[i], landmark, loop);
    const at = jumps[i].findLastIndex((v) => v[0] <= t + 1e-7);
    const inside = t >= entries[i].t;
    const offline = i ? loop.path.length && layers.motion && (!inside || settings.wide) : layers.new && settings.fit && approach.length > 1 && t >= approach[0].t;
    const key = [i, at, title, copy, settings.wide, inside, offline, layers.new, layers.gps].join("|");
    if (key !== previous) {
      previous = key;
      $(".visit-tell strong").textContent = title;
      $(".visit-tell p").textContent = copy;
      all(".visit-jumps button").forEach((b, n) => b.setAttribute("aria-pressed", String(n === at)));
      $(".visits").dataset.indoor = String(t >= entries[i].t);
      $(".vs-path").hidden = !inside || !layers.new;
      $(".vs-gps").hidden = !layers.gps || inside && (i ? !settings.wide : offline);
      $(".vs-approach").textContent = i ? "Phone B · offline" : "Approach · offline";
      $(".vs-approach").hidden = !offline;
      $(".visit-notes small").textContent = i ? inside ? "Simulated destination. The offline fit does not change the recorded cues." : offline ? `We adjusted the scale of Phone B’s path after the walk to compare it with GPS. The reported motion distances stay at their recorded scale.` : "Orange dots show separate GPS readings. The first reading persisted for about four seconds." : inside ? "Compare the original positions with a fit using the full walk. Neither was surveyed." : offline ? "The dashed path uses recorded motion aligned after entry." + (layers.gps ? " Orange dots show GPS readings." : "") : !outdoor.length ? "No outdoor GPS readings available." : !layers.gps ? "Outdoor GPS is off." : "GPS readings can drift. The first fix reported an accuracy of ±" + Math.round(outdoor[0].accuracy) + " m.";
      $(".visits").dataset.route = String(i === 1 && t >= entries[i].t && t < relay.arrival);
    }
  }
  const updatePlay = (state) => {
    playing = state;
    play.classList.toggle("playing", state);
    play.setAttribute("aria-label", state ? "Pause replay" : "Play both visits");
  };
  function mode(single) {
    settings.single = single;
    for (const api of apis) {
      api.setMode(single);
      api.refresh();
    }
  }
  for (const i of [0, 1]) {
    const slot = document.createElement("div");
    slot.className = "vs-session";
    $(".visit-stage").append(slot);
    slots.push(slot);
    const src = i ? base + runs[i] + "/walk.mp4?v=1" : base + "camera/outdoor.mp4?v=20261216results3";
    const api = mountReplay(slot, {
      out: true,
      base,
      dataset: files[i],
      gps: i ? perimeter : outdoor,
      title: i ? "Second visit · South entrance" : "First visit · Northeast entrance",
      timed: runs[i],
      video: { src, label: "Phone A" },
      initialTime: i === active ? times[i] : 0,
      enabled: { old: false },
      names: { gps: i ? "GPS · full walk" : "Outdoor GPS" },
      shared: {
        entry: entries[i],
        approach: i ? loop.path : approach,
        perimeter: !!i,
        time(t, layers) {
          paint(i, t, layers);
        },
        playing(p) {
          if (i === active) updatePlay(p);
        },
        settings,
        bind(svg, d, redraw) {
          sources[i] = mapPair(runs[i], d);
          return overlay(svg, d, !!i, sources, settings, mode, redraw);
        }
      }
    });
    apis.push(api);
    const card = slot.querySelector(".rp-cards");
    const details = document.createElement("details");
    details.className = "vs-details";
    details.innerHTML = "<summary>Compare the position estimates</summary>";
    if (i) {
      const note = document.createElement("p");
      note.className = "viz-cap";
      note.textContent = "The logs below flag nearby junctions. The simulated left turn above uses a separate rule.";
      details.append(note);
    }
    card.before(details);
    details.append(slot.querySelector(".rp-head"), card);
    details.ontoggle = () => {
      if (!closed && details.open) api.refresh();
    };
    const stage = slot.querySelector(".rp-stage");
    if (i) {
      const zoom = stage.ownerDocument.createElement("button");
      zoom.className = "vs-wide";
      zoom.type = "button";
      zoom.textContent = "Full walk";
      zoom.setAttribute("aria-pressed", "false");
      stage.append(zoom);
      zoom.onclick = () => {
        settings.wide = !settings.wide;
        zoom.textContent = settings.wide ? "Zoom in" : "Full walk";
        zoom.setAttribute("aria-pressed", String(settings.wide));
        api.refresh();
      };
    }
  }
  function select(i, t) {
    if (closed) return;
    apis[active].stop();
    const swap = active !== i;
    if (swap) {
      const old = slots[active];
      for (const btn of old.querySelectorAll(".rp-video[aria-pressed=true],.sensor-cloud button[aria-pressed=true]")) btn.click();
      active = i;
    }
    if (!ready || swap) {
      slots.forEach((slot, n) => {
        slot.inert = n !== i;
        slot.classList.toggle("current", n === i);
        controls[n].setAttribute("aria-pressed", String(n === i));
      });
      $(".visits").dataset.visit = String(i);
      $(".visit-jumps").innerHTML = jumps[i].map(([time, s]) => button(s, 'data-time="' + time + '" title="' + fmt(time) + '"')).join("");
      if (swap) changed(runs[i]);
    }
    ready = true;
    apis[i].seek(t);
  }
  function run() {
    if (active === 1 && times[1] >= duration[1] - 0.01) select(0, 0);
    const i = active;
    apis[i].play(times[i], duration[i], rate, () => {
      if (!closed && i === 0) {
        select(1, 0);
        run();
      }
    });
  }
  controls.forEach((b, i) => b.onclick = () => select(i, 0));
  $(".visit-jumps").onclick = (e) => {
    const b = e.target.closest("button");
    if (b) select(active, Number(b.dataset.time));
  };
  play.onclick = () => playing ? apis[active].stop() : run();
  slider.onpointerdown = () => apis[active].stop();
  slider.oninput = () => {
    const v = Number(slider.value), i = +(v >= 1);
    select(i, (v - i) * duration[i]);
  };
  slider.onkeydown = (e) => {
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 10, PageDown: -10 }[e.key];
    if (!by) return;
    e.preventDefault();
    const t = times[active] + by * (e.shiftKey ? 0.1 : 1);
    if (active === 0 && t >= duration[0]) select(1, t - duration[0]);
    else if (active === 1 && t < 0) select(0, duration[0] + t);
    else select(active, Math.min(duration[active], Math.max(0, t)));
  };
  function speed(n) {
    rate = n;
    speeds.forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.rate === rate)));
    apis.forEach((api) => api.setRate(rate));
  }
  speeds.forEach((b) => b.onclick = () => speed(+b.dataset.rate));
  $(".vs-layer").onclick = (e) => {
    settings.points = !settings.points;
    e.currentTarget.setAttribute("aria-pressed", String(settings.points));
    $(".visits").classList.toggle("points-off", !settings.points);
    apis[active].refresh();
  };
  select(active, Number.isFinite(initialTime) ? Math.min(duration[active], Math.max(0, initialTime)) : selected ? target : 104.04);
  const dock = document.getElementById("ask-bar");
  const clock = $(".vs-clock"), moments = $(".visit-jumps");
  const clearClock = () => {
    if (!dock) return;
    const tools = slots[active].querySelector(".depth-tools").getBoundingClientRect();
    const nearTools = tools.top < innerHeight && tools.bottom > innerHeight - 78;
    dock.classList.toggle("over-phones", nearTools);
    const top = clock.getBoundingClientRect().top;
    const intersects = top < innerHeight && moments.getBoundingClientRect().bottom > innerHeight - 78;
    const inset = intersects ? Math.ceil(innerHeight - top + 10) : 0;
    dock.classList.toggle("over-replay", intersects);
    dock.style.setProperty("--replay-gap", inset + "px");
  };
  const observer = new ResizeObserver(clearClock);
  observer.observe(root);
  window.addEventListener("scroll", clearClock, { passive: true, signal: abort.signal });
  window.addEventListener("resize", clearClock, { signal: abort.signal });
  root.disposeReplay = () => {
    observer.disconnect();
    dock?.classList.remove("over-replay", "over-phones");
    dock?.style.removeProperty("--replay-gap");
    closed = true;
    abort.abort();
    for (const slot of slots) slot.disposeReplay?.();
    root.disposeReplay = root.replayApi = null;
  };
  root.replayApi = {
    duration: duration[1],
    play(start, end, r) {
      select(1, start);
      if (Number.isFinite(r)) speed(r);
      apis[1].play(start, end, r);
    },
    inspectWall() {
      select(1, 545.8);
      apis[1].inspectWall();
    },
    isPair: true
  };
  onReady();
}
