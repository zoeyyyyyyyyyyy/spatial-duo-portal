export function prepareSamples(source, packed) {
  const count = packed ? packed.count : source.length;
  if (!Number.isSafeInteger(count) || count < 1) throw Error("无有效点");
  const view = packed ? new DataView(source) : null;
  if (packed && (source.byteLength !== count * 9 || !Number.isFinite(packed.stepM) || packed.stepM <= 0)) throw Error("点云文件不完整");
  const order = Uint32Array.from({ length: count }, (_, i) => i);
  let seed = 29137;
  for (let i = count - 1; i > 0; i--) {
    seed = Math.imul(1664525, seed) + 1013904223 >>> 0;
    const j = Math.floor(seed / 4294967296 * (i + 1)), swap = order[i];
    order[i] = order[j];
    order[j] = swap;
  }
  const pos = new Float32Array(count * 3), rgb = new Uint8Array(count * 3), linear = new Float32Array(count * 3);
  const lookup = Float32Array.from({ length: 256 }, (_, k) => {
    const c = k / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  for (let i = 0; i < count; i++) {
    const j = order[i], offset = 3 * i;
    for (let c = 0; c < 3; c++) {
      pos[offset + c] = view ? view.getInt16(j * 9 + c * 2, true) * packed.stepM : source[j][c];
      const color = view ? view.getUint8(j * 9 + 6 + c) : source[j][c + 3];
      rgb[offset + c] = color;
      linear[offset + c] = lookup[color];
    }
  }
  return { count, pos, rgb, linear };
}
export const drawCount = (samples, percent) => Math.max(1, Math.min(samples.count, Math.round(samples.count * percent / 100)));
