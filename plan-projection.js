const FIRST = "outdoor", SECOND = "outdoor-20261129", EPS = 1e-6;
const framesByVisit = { "outdoor-20261129": [0.11580259586982376, 0.11808705103328371, 0.23762368115249272, 0.23682670132573969, 0.2184085474522554, 0.20739046483331003, 0.18615397794049993, 0.14555225075000405, 0.11511011095349226, 0.11896282177192771, 0.1360912126427456, 0.13820278996715063, 0.1270798479568695, 0.1311574078692402, 0.12605933140308268, 0.133268407541129, 0.14099332076950694, 0.14849004264413979, 0.16484356202786662, 0.1624191177829648, 0.09287271811945591, -0.05142801829625722, -0.09578809856837285, -0.12316348468209641, -0.14397792287926708, -0.14336565059512668, -0.132630530643161, -0.12714481528054838, -0.11637603175286461, -0.11270580608502274, -0.11313073542073694, -0.10380840601470738, -0.09336091679112261, -0.08717430714166095, -0.08815776619373832, -0.10555885571784628, -0.11145474912147633, -0.11079643862196244, -0.10973622922704708, -0.10411242361826951, -0.10474248796972437, -0.09486999226764305, -0.07974347604366723, -0.06527755671011738, -0.05805113443393896, -0.06088556776260272, -0.06770773132934836, -0.07931147355912645, -0.07460454936137383, -0.07600306154264279, -0.06948451727534573, -0.07583794523356042, -0.08014442265254261, -0.08379834486148856, -0.08216033068084884, -0.08230920836113738, -0.07654250821955431], "outdoor": [0.11580259586982376, 0.11580259586982376, 0.11580259586982376, 0.11580259586982376, 0.11580259586982376, 0.11580259586982376, 0.11580259586982376, 0.11580259586982376, 0.11580259586982376, 0.11580259586982376, 0.11580259586982376, 0.11580259586982376, 0.18561576594959694, 0.18561576594959694, 0.18561576594959694, 0.18561576594959694, 0.2554289360293701, 0.32524210610914334, 0.32524210610914334, 0.32524210610914334, 0.32524210610914334, 0.32524210610914334, 0.32524210610914334, 0.5346816163484629, 0.5346816163484629, 0.5346816163484629, 0.5346816163484629, 0.5346816163484629, 0.5346816163484629, 0.5346816163484629, 0.5346816163484629, 0.5346816163484629, 0.5346816163484629, 0.5346816163484629, 0.4648684462686897] };
async function read(file, signal, binary = false) {
  const result = await fetch(new URL("./ll2-assets/" + file, import.meta.url), { signal });
  if (!result.ok) throw Error("Missing replay asset: " + file);
  return binary ? result.arrayBuffer() : result.json();
}
export function projectCaptures(run, d, stream, raw) {
  const track = d.tracks.new, scale = d.pxPerM;
  if (run !== FIRST && run !== SECOND || !track?.length || !(scale > 0))
    throw Error("An FL1 estimate is required");
  const { stepM, count, frames: captures } = stream;
  const bytes = raw instanceof DataView ? raw : new DataView(raw);
  if (!(stepM > 0) || bytes.byteLength !== count * 9 || captures.at(-1)?.end !== count)
    throw Error("Incomplete depth sequence");
  const entry = track[0], startIndex = captures.findIndex((f) => f.t + EPS >= entry.t);
  const n = startIndex < 0 ? 0 : count - (captures[startIndex - 1]?.end || 0);
  const x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n);
  const frames = [];
  const rotations = framesByVisit[run];
  let index = 0, end = 0, segment = 0;
  for (let i = startIndex; i >= 0 && i < captures.length; i++) {
    const f = captures[i], [px, py, pz] = f.pose;
    while (index + 1 < track.length && track[index + 1].t <= f.t + EPS) index++;
    const p = track[index], start = end;
    if (f.cut) segment = start;
    const angle = rotations[i - startIndex];
    const placed = Number.isFinite(angle) && Math.abs(p.t - f.t) <= EPS;
    if (placed) {
      const co = scale * Math.cos(angle), si = scale * Math.sin(angle);
      for (let j = (captures[i - 1]?.end || 0) * 9; j < f.end * 9; j += 9) {
        const u = bytes.getInt16(j, true) * stepM - px;
        const v = bytes.getInt16(j + 4, true) * stepM - pz;
        x[end] = p.x + co * u - si * v;
        y[end] = p.y + si * u + co * v;
        z[end] = bytes.getInt16(j + 2, true) * stepM - py;
        end++;
      }
    }
    frames.push({
      t: f.t,
      start,
      end,
      segment,
      placed,
      x: placed ? p.x : null,
      y: placed ? p.y : null,
      angle: placed ? angle : null
    });
  }
  function at(t, single = false) {
    const f = frames.findLast((frame) => frame.t <= t + EPS);
    return f ? { start: single ? f.start : f.segment, end: f.end, t: f.t } : { start: 0, end: 0, t: null };
  }
  return { x: x.subarray(0, end), y: y.subarray(0, end), z: z.subarray(0, end), frames, at };
}
export async function loadProjection(run, d, { signal } = {}) {
  if (run !== FIRST && run !== SECOND) throw Error("No FL1 projection for this walk");
  async function depth() {
    const version = "?v=20261216results3";
    const meta = await read("timed/" + run + ".json" + version, signal);
    const device2 = meta.devices[0];
    if (meta.run !== run || !device2?.frames.length) throw Error("Unexpected recording");
    return [device2, await read("timed/" + device2.file + version, signal, true)];
  }
  const [device, raw] = await depth();
  return projectCaptures(run, d, device, raw);
}
