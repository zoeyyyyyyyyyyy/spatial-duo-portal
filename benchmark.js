const assets = ["results.json", "outdoor-20261129/scores.json", "studies/algorithm-results.json", "mount-bench.json?v=20261216results3"];
const panel = (name) => document.querySelector(`[data-bench="${name}"]`);
const row = (label, pct, value, cls = "", tag = "") => `<div class="benchrow ${cls}"><span>${label}</span><span><i style="width:${Math.max(1.5, Math.min(100, pct))}%"></i></span><strong>${value}${tag ? `<em>${tag}</em>` : ""}</strong></div>`;
function alignment(rig) {
  const verified = rig.filter((r) => Number.isFinite(r.audit?.after)).sort((a, b) => a.audit.after - b.audit.after);
  const missing = rig.filter((r) => !Number.isFinite(r.audit?.after));
  const max = Math.max(...verified.map((r) => r.audit.after));
  const name = (r) => (r.mm > 3e3 ? "30°" : "60°") + " / " + r.mm % 3e3 + " mm";
  return `<h4>Gap between the two scans, lower is better</h4>` + verified.map((r, i) => row(name(r), 100 * r.audit.after / max, r.audit.after + " cm", i === 0 ? "best" : i === verified.length - 1 ? "worst" : "", i === 0 ? "Closest" : "")).join("") + missing.map((r) => row(name(r), 0, "Not measured", "na")).join("") + `<small>${verified.length} of ${rig.length} mounts have a check on details kept aside for testing. Green is the closest fit, red the loosest.</small>`;
}
function mountSweep(rig, audit) {
  const host = panel("alignment");
  if (!host) return;
  if (!audit?.length) {
    if (!host.querySelector("h4")) host.innerHTML = alignment(rig);
    return;
  }
  const rows = audit.map((r) => {
    const source = rig.find((s) => (s.mm > 3e3 ? 30 : 60) === r.angle && s.mm % 3e3 === r.spacing_mm);
    return { ...r, gap: source?.audit?.after };
  });
  const signature = JSON.stringify(rows);
  if (host.mountSignature === signature) return;
  const previous = host.querySelector("select")?.value;
  const expanded = host.querySelector("details")?.open;
  const gaps = rows.map((r) => r.gap).filter(Number.isFinite);
  const most = Math.max(...rows.map((r) => r.extra_side_cells));
  const bar = (n, max, text, tag) => `<td class="cv${tag ? " best" : ""}"><span>${text}${tag ? `<em>${tag}</em>` : ""}</span>
    <b style="--w:${100 * n / (max || 1)}%"></b></td>`;
  const missing = '<span class="na">Not measured</span>';
  host.innerHTML = `<div class="mount-tools"><h4>Which views help track movement?</h4>
    <label>Direction test<select>
      <option value="coarse">All pairs, 16 px</option>
      <option value="same_pairs_16px">Matched pairs, 16 px</option>
      <option value="same_pairs_8px">Matched pairs, 8 px</option>
      <option value="steady_16px">Steady walking, 16 px</option>
    </select></label></div>
    <p class="mount-summary" aria-live="polite"></p>
    <div class="table viz mount-table"><table aria-label="Eight LL2 mounts, one walk per setting">
      <thead><tr><th scope="col">Target setup<span class="dir">Angle / spacing</span></th>
      <th scope="col">Estimated angle<span class="dir">Median on that walk</span></th>
      <th scope="col">Scan gap<span class="dir">Lower is better</span></th>
      <th scope="col">Extra side cells<span class="dir">Higher means more coverage</span></th>
      <th scope="col">Direction passes<span class="dir">Phone A → both, higher is better</span></th></tr></thead>
      <tbody>${rows.map((r) => `<tr><th scope="row">${r.angle}° apart, ${r.spacing_mm} mm</th>
        <td>${r.estimated_yaw_deg.toFixed(1)}°</td>
        ${Number.isFinite(r.gap) ? bar(r.gap, Math.max(...gaps), r.gap + " cm", r.gap === Math.min(...gaps) ? "Closest" : "") : "<td>" + missing + "</td>"}
        ${bar(r.extra_side_cells, most, r.extra_side_cells + " in " + r.side_pairs + " windows", r.extra_side_cells === most ? "Most" : "")}
        <td class="mount-passes"></td></tr>`).join("")}</tbody></table></div>
    <p class="viz-cap">On the 60° apart, 90 mm walk, 14 of the 16 extra side cells came from one two-second window. The cameras were 8.1° closer in angle than on the 60° apart, 75 mm walk.</p>
    <h4>Does wider spacing help at the same angle?</h4>
    <p>We found no consistent advantage. Across eight walks, each extra 15 mm of spacing corresponded to 0.13 fewer side cells per steady window. After adjusting for the estimated angle, that fell to <strong>0.02 fewer</strong>. Leaving out one walk at a time changed the result from <strong>0.13 fewer to 0.10 more</strong>.</p>
    <details${expanded ? " open" : ""}><summary>What the eight walks tell us</summary>
      <p><b>Spacing.</b> At similar measured angles, wider spacing helped in one group and hurt in another. We need repeated walks at a fixed angle.</p>
      <p><b>Scan gap.</b> The closest result came from eight pairs in two parts of one walk. Two mounts had no test pairs. A small gap means the two scans agree. It does not give an independently measured position error.</p>
      <p><b>Side coverage.</b> Several extra cells can come from the same wall. Furniture may also appear in the scan.</p>
      <p><b>Direction passes.</b> These show whether the scan included surfaces facing different ways. Correct turns require a separate test.</p>
      <p><b>Sample size.</b> On the matched 60° / 75 mm frames, the second phone raised passes from 4 to 6 of 11 in one test and lowered them from 4 to 3 in the other. Only four of 50 original pairs qualified as steady walking.</p>
    </details>`;
  const select = host.querySelector("select");
  if (previous) select.value = previous;
  function update() {
    const sample = rows.map((r) => r[select.value]);
    const total = (k) => sample.reduce((s, r) => s + r[k], 0);
    host.querySelector(".mount-summary").innerHTML = `Of ${total("n")} paired frames, <b>${total("A")} with Phone A</b> and <b>${total("AB")} with both</b> showed enough variation in wall directions to pass the test. The score rose in ${total("wins")} pairs.`;
    host.querySelectorAll(".mount-passes").forEach((cell, i) => {
      const { A, AB, n } = sample[i];
      cell.innerHTML = n ? `${A} → <strong>${AB}</strong> of ${n} ${n === 1 ? "pair" : "pairs"}` : '<span class="na">No eligible pairs</span>';
      cell.classList.toggle("improved", AB > A);
      cell.classList.toggle("declined", AB < A);
    });
  }
  select.addEventListener("change", update);
  update();
  host.mountSignature = signature;
}
function entrance(e) {
  const lo = e.observedOuterVideoS[0], hi = e.observedOuterVideoS[1];
  const items = [
    ["GPS alone", e.estimates.baseline.videoS, "bad", "We were still outside"],
    ["Our software", e.estimates.confirmation.videoS, "good", "We were just inside the door"]
  ];
  const span = 270;
  const x = (t) => 100 * (span + Math.max(-span, Math.min(20, t - lo))) / (span + 20);
  return `<h4>When did each one say “you are inside”?</h4>
    <div class="offsets">
      <div class="off-axis"><span style="left:${x(lo - 240)}%">−4 min</span><span style="left:${x(lo - 120)}%">−2 min</span><span class="door" style="left:${x(lo)}%">Door crossed<br>${lo.toFixed(1)}–${hi.toFixed(1)} s</span></div>
      ${items.map(([label, t, tone, note]) => {
    const d = t - lo, a = Math.min(x(lo), x(t)), b = Math.max(x(lo), x(t));
    const off = d < 0 ? Math.abs(d).toFixed(0) + " s early" : (t - hi).toFixed(1) + "–" + d.toFixed(1) + " s after";
    return `<div class="off-row ${tone}"><span class="lbl">${label}<small>${note}</small></span><span class="off-track"><i style="left:${a}%;width:${Math.max(0.8, b - a)}%"></i><b style="left:${x(t)}%"></b><u style="left:${x(lo)}%"></u></span><strong>${off}</strong></div>`;
  }).join("")}
    </div>
    <small>November 29 walk. Door time from the video.</small>`;
}
function revisit(windows) {
  const entries = Object.entries(windows);
  const maxCalls = Math.max(...entries.map(([, r]) => r.verificationCalls));
  const same = new Set(entries.map(([, r]) => r.confirmed)).size === 1;
  return `<h4>Did a second or third earlier walk help?</h4>
    <div class="twocol">
      <div><h5>Times it recognized the place, higher is better</h5>${entries.map(([n, r]) => row(n + " earlier " + (n === "1" ? "walk" : "walks"), 100 * r.confirmed / r.windows, r.confirmed + " / " + r.windows, same ? "flat" : "")).join("")}</div>
      <div><h5>Comparisons it had to make, lower is cheaper</h5>${entries.map(([n, r], i) => row(n + " earlier " + (n === "1" ? "walk" : "walks"), 100 * r.verificationCalls / maxCalls, r.verificationCalls.toLocaleString("en-US"), i === 0 ? "best" : "cost", i === 0 ? "Cheapest" : "")).join("")}</div>
    </div>
    <small>${same ? "More earlier walks brought no extra matches, and cost up to " + (maxCalls / entries[0][1].verificationCalls).toFixed(1) + "× more comparisons. " : ""}Tested on five walks, three moments each. Recognizing the place does not yet mean the directions are right.</small>`;
}
async function refresh() {
  try {
    const [rig, scores, study, audit] = await Promise.all(assets.map(
      (path) => fetch("ll2-assets/" + path, { cache: "no-cache" }).then((r) => r.ok ? r.json() : null).catch(() => null)
    ));
    if (rig) mountSweep(rig, audit);
    if (scores) panel("entrance").innerHTML = entrance(scores.entrance);
    if (study) panel("revisit").innerHTML = revisit(study.revisit.windows.dense);
    if (!rig || !scores || !study) throw Error();
  } catch {
    for (const el of document.querySelectorAll("[data-bench]")) if (!el.querySelector("h4")) el.innerHTML = '<p class="viz-cap">These results did not load. Refresh to try again.</p>';
  }
}
refresh();
setInterval(() => {
  if (!document.hidden) refresh();
}, 6e4);
