import { pair, rangeAt } from "./duo-depth.js?v=20261216results3";
import { indoorFit } from "./indoor-projection.js?v=20261216results3";
export function scanSwitches(group, draw) {
  const shown = [true, true];
  for (const i of [0, 1]) {
    const b = document.createElement("button"), key = i ? "lisa" : "zoe";
    b.type = "button";
    b.className = "rp-layer";
    b.style.setProperty("--c", "var(--" + key + ")");
    b.innerHTML = '<i class="dev ' + key + '"></i>Phone ' + (i ? "B" : "A");
    b.setAttribute("aria-pressed", "true");
    b.onclick = () => {
      shown[i] = !shown[i];
      b.setAttribute("aria-pressed", String(shown[i]));
      draw();
    };
    group.append(b);
  }
  return shown;
}
export async function returnGrid({ label, rows }) {
  const run = label.match(/\d+/g).join("/");
  const streams = await pair(run);
  if (!streams[0]) return [];
  const ref = rows.filter((r) => r.ref).flatMap((r) => {
    const f = streams[0].frames.reduce((a2, b2) => Math.abs(a2.t - r.t) < Math.abs(b2.t - r.t) ? a2 : b2);
    return Math.abs(r.t - f.t) < 0.2 ? [{ t: f.t, x: r.ref[0], y: r.ref[1] }] : [];
  });
  const fit = indoorFit(run, { tracks: { ref }, pxPerM: 1 }, streams[0]);
  if (!fit || fit.count < 5 || fit.error > 0.5) return [];
  const { a, b, tx, ty } = fit;
  return streams.map((v) => {
    if (!v) return null;
    const { frames, raw, stepM } = v;
    const x = new Float32Array(v.count), y = new Float32Array(v.count);
    for (let i = 0; i < x.length; i++) {
      const u = raw.getInt16(i * 9, true) * stepM, w = raw.getInt16(i * 9 + 4, true) * stepM;
      x[i] = a * u - b * w + tx;
      y[i] = b * u + a * w + ty;
    }
    return { x, y, at: (t) => rangeAt(frames, t) };
  });
}
export function ink(streams, shown, t, project, w, h) {
  if (!streams) return "";
  const width = w * 2, height = h * 2;
  return streams.map((v, i) => {
    if (!v || !shown[i]) return "";
    const { start, end } = v.at(t);
    const used = new Uint8Array(width * height);
    let path = "";
    for (let j = start; j < end; j++) {
      const xy = project([v.x[j], v.y[j]]);
      const x = Math.round(2 * xy[0]), y = Math.round(2 * xy[1]);
      if (x < 0 || x >= width || y < 0 || y >= height || used[y * width + x]) continue;
      used[y * width + x] = 1;
      path += "M" + x + " " + y + "h1";
    }
    return path ? '<path class="bench-points" transform="scale(.5)" d="' + path + '" stroke="var(--' + (i ? "lisa" : "zoe") + ')" stroke-width="2" opacity=".55"/>' : "";
  }).join("");
}
