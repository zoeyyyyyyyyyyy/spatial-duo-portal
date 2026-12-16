import { compare, chip } from "./viz.js?v=20261216results3";
const $ = (s) => document.querySelector(s);
const m = (v) => v == null ? null : { v, text: v.toFixed(1) + " m" };
const pct = (k, n) => ({ v: k / n, text: `${k} / ${n}`, tone: k / n >= 0.75 ? "ok" : k / n >= 0.4 ? "warn" : "bad" });
function lockOn(data, phone) {
  const runs = Object.keys(data);
  const variants = Object.keys(data[runs[0]]).filter((k) => !k.startsWith("_"));
  const radii = Object.keys(data[runs[0]][variants[0]].prior);
  return runs.map((run) => {
    const rows = variants.map((name) => {
      const r = data[run][name];
      return [
        name,
        m(r.staysAtReferenceM),
        ...radii.map((k) => pct(r.prior[k].locked, r.prior[k].of)),
        r.globalTopErrorsM ? { ...m(r.globalTopErrorsM[0]), tone: "bad" } : null
      ];
    });
    const before = radii.map((k) => data[run][variants[0]].prior[k].before);
    return `<h4>${run.replace("/", "° apart, ")} mm walk · ${phone}</h4>` + compare([
      { label: "Test version" },
      { label: "Drift when started at the reference" },
      ...radii.map((k, i) => ({ label: `Locks on · start ${k} off (median ${before[i].toFixed(1)} m)`, better: "high", bar: false })),
      { label: "Whole-floor top pick · no entrance" }
    ], rows, { naText: "Not run" });
  }).join("");
}
const protocol = "Each result covers 16 starts. A lock means the median gap to the reference was under 1 m. Drift shows the gap when starting at the reference itself.";
async function render(sel, url, phone, note) {
  try {
    const data = await (await fetch(url)).json();
    $(sel).innerHTML = lockOn(data, phone) + `<p class="viz-cap">${protocol} ${note}</p>`;
  } catch (e) {
    $(sel).innerHTML = `<p class="viz-cap">${chip("Unavailable", "warn")} These results did not load.</p>`;
  }
}
async function paired() {
  const get = async (f) => (await fetch(`ll2-assets/algorithm/${f}?v=20261216results3`)).json();
  try {
    const [a, b, both] = await Promise.all([get("tracking.json"), get("heldout.json"), get("paired-walls.json")]);
    const sum = (r) => Object.values(r.prior).reduce((n, c) => n + c.locked, 0);
    const runs = Object.keys(both);
    const total = (counts, n) => pct(counts.reduce((x, y) => x + y, 0), n);
    const row = (name, count) => {
      const c = runs.map(count);
      return [name, ...c.map((k) => pct(k, 48)), total(c, 48 * runs.length)];
    };
    const rows = [
      row("Phone A alone", (run) => sum(a[run]["Straight walls only"])),
      row("Phone B alone", (run) => sum(b[run]["Straight walls only"])),
      row("Both phones merged", (run) => both[run].localLocks.reduce((x, y) => x + y, 0))
    ];
    $("#paired-results").innerHTML = compare([
      { label: "Straight-wall evidence from" },
      ...runs.map((run) => ({ label: `${run.replace("/", "° apart, ")} mm walk`, better: "high", bar: false })),
      { label: "Both walks", better: "high", bar: false }
    ], rows, { caption: "Each walk had 48 starts. Across both walks, Phone A reached the target in 96 of 96 trials, Phone B in 38, and both phones together in 81." });
  } catch (e) {
    $("#paired-results").innerHTML = `<p class="viz-cap">${chip("Unavailable", "warn")} These results did not load.</p>`;
  }
}
await Promise.all([
  paired(),
  render(
    "#tracking-results",
    "ll2-assets/algorithm/tracking.json?v=20261216results3",
    "Phone A",
    "Phone A was used during development. The reference is an estimate, with no independent survey."
  ),
  render(
    "#heldout-results",
    "ll2-assets/algorithm/heldout.json?v=20261216results3",
    "Phone B",
    "Phone B was held out. The two phones share the same reference uncertainty."
  )
]);
