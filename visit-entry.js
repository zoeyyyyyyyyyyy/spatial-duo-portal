export function entryPhase(e, t) {
  if (t < e.prepare) return "";
  if (e.outer && t >= e.outer[0] && t <= e.outer[1]) return "Outer door";
  if (e.inner && t >= e.inner[0] && t <= e.inner[1]) return "Inner door";
  if (t >= e.t) return t <= Math.max(e.t, e.inner?.[1] || 0) + 2 ? "Entry confirmed" : "";
  return e.outer && t > e.outer[1] ? "Between doors" : "Possible entrance";
}
