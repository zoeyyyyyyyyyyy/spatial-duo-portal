import { revisits } from "./revisit-counts.js?v=20261216results3";
import { wakeSlider, liquid } from "./bencho.js?v=20261216results3";
const states = { v: "Visual fix", d: "Added view", g: "Extra check", m: "Motion only", h: "Motion only", "-": "No position", x: "Out of range" };
const title = (id) => String(id).slice(0, 2) + "° / " + String(id).slice(2) + " mm";
const count = (trace) => [...trace].filter((c) => "vdmgh".includes(c)).length;
const continuous = (trace) => {
  const start = trace.search(/[vdmgh]/);
  return start >= 0 && !/[-x]/.test(trace.slice(start));
};
const chip = (c) => '<i aria-hidden="true" data-state="' + c + '"></i>';
const score = (rule, variant) => ["before", variant].map((key) => revisits.reduce((n, r) => n + rule(r[key]), 0));
function mount(host) {
  const checks = revisits.reduce((n, w) => n + w.t.length, 0);
  let variant = "walls";
  const metrics = () => [
    ["In range / " + checks, score(count, variant), true],
    ["No gaps after first fix / " + revisits.length, score(continuous, variant), true],
    ["Out of range / " + checks, score((s) => [...s].filter((c) => c === "x").length, variant), false]
  ];
  const maxSteps = Math.max(...revisits.map((w) => w.t.length));
  host.className = "stage nt-stage rv-chart";
  host.style.setProperty("--samples", maxSteps);
  host.innerHTML = '<div class="nt-head"><div class="seg" aria-label="Compare with the original tracker" role="group"><button type="button" aria-pressed="false">Second view</button><button type="button" aria-pressed="true">Extended test</button></div><span class="rv-test"></span></div><div class="nt-score" aria-live="polite"></div><div class="rv-key"></div><div class="rv-inspect"><output aria-live="polite" aria-atomic="true"></output><div class="rv-slider"><input type="range" min="0" step="1" aria-label="Position check on selected walk"></div></div><div class="rv-list" role="group" aria-label="Position checks in time order. Select a walk or press the arrow keys."></div><small>Select a walk. Drag through checks roughly two seconds apart.</small>';
  let rows;
  const output = host.querySelector("output"), slider = host.querySelector("input"), wake = wakeSlider(slider);
  let current = 0, step = 0, mark;
  function pick(i, k) {
    current = i;
    const w = revisits[i];
    step = Math.max(0, Math.min(k, w.t.length - 1));
    rows.forEach((row, j) => row.setAttribute("aria-pressed", String(j === i)));
    mark?.classList.remove("picked");
    mark = rows[i].querySelector(".rv-samples").children[step];
    mark.classList.add("picked");
    const time = w.t[step].toFixed(2) + " s";
    const old = w.before[step], next = w[variant][step];
    slider.max = w.t.length - 1;
    slider.value = step;
    slider.setAttribute("aria-valuetext", title(w.id) + ", " + time + ". Before, " + states[old] + ". After, " + states[next] + ".");
    slider.setAttribute("aria-label", "Check on the " + title(w.id) + " walk");
    wake();
    output.innerHTML = "<b>" + title(w.id) + " · " + time + "</b><span>" + chip(old) + states[old] + " <span>→</span> " + chip(next) + states[next] + "</span>";
  }
  function render() {
    host.querySelector(".rv-test").textContent = variant === "walls" ? "Exploratory · same recordings" : "First test · same recordings";
    host.querySelector(".nt-score").innerHTML = metrics().map(([name, [before, after], higher]) => {
      const tone = before === after ? "" : after > before === higher ? "ok" : "bad";
      return '<div><strong class="' + tone + '"><span>' + before + " → </span>" + after + "</strong><span>" + name + "</span></div>";
    }).join("");
    host.querySelector(".rv-key").innerHTML = Object.entries(states).filter(([c]) => c !== "h" && revisits.some((w) => (w.before + w[variant]).includes(c))).map(([c, name]) => "<span>" + chip(c) + name + "</span>").join("");
    host.querySelector(".rv-list").innerHTML = revisits.map(({ id, t, before, [variant]: after }) => '<button type="button" aria-pressed="false" aria-label="' + title(id) + ", " + count(before) + " before and " + count(after) + " after out of " + t.length + ' checks in range"><span class="rv-mount">' + title(id) + '</span><span class="rv-pair">Before<br>After</span><span class="rv-samples">' + t.map(
      (time, k) => '<span title="' + time.toFixed(2) + " s · " + states[before[k]] + " → " + states[after[k]] + '">' + chip(before[k]) + chip(after[k]) + "</span>"
    ).join("") + '</span><span class="rv-count">' + count(before) + "/" + t.length + "<br>" + count(after) + "/" + t.length + "</span></button>").join("");
    rows = [...host.querySelectorAll(".rv-list button")];
    rows.forEach((row, i) => {
      row.addEventListener("click", (e) => {
        const block = e.target.closest(".rv-samples > span");
        const samples = row.querySelector(".rv-samples");
        const k = block ? [...samples.children].indexOf(block) : step;
        pick(i, k);
      });
      row.addEventListener("keydown", (e) => {
        const to = { ArrowDown: [i + 1, step], ArrowUp: [i - 1, step], ArrowRight: [i, step + 1], ArrowLeft: [i, step - 1], Home: [i, 0], End: [i, maxSteps - 1] }[e.key];
        if (!to) return;
        e.preventDefault();
        const next = Math.max(0, Math.min(to[0], rows.length - 1));
        rows[next].focus();
        pick(next, to[1]);
      });
    });
    pick(current, step);
  }
  const group = host.querySelector(".seg");
  group.querySelectorAll("button").forEach((button, i) => {
    button.addEventListener("click", () => {
      variant = i === 0 ? "after" : "walls";
      group.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
      render();
    });
  });
  liquid(group);
  slider.addEventListener("input", () => pick(current, Number(slider.value)));
  current = Math.max(0, revisits.findIndex((w) => String(w.id) === "6090"));
  step = revisits[current].t.findIndex((t) => t >= 11.95);
  render();
}
mount(document.getElementById("revisit-chart"));
