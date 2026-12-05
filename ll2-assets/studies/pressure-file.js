/* Read a Spatial Duo pressure stream. ZIP support follows the app's StoreZip format. */
(() => {
  'use strict';
  const maxLog = 32 * 1024 * 1024;
  const maxEvents = 100000;
  const decoder = new TextDecoder('utf-8', {fatal: true});
  const table = Uint32Array.from({length: 256}, (_, byte) => {
    let n = byte;
    for (let k = 0; k < 8; k++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
    return n >>> 0;
  });
  function fail(message) { throw new Error(message); }
  async function slice(file, start, length) {
    if (length < 0 || start < 0 || start + length > file.size) fail('ZIP 不完整，请重新导出。');
    return new DataView(await file.slice(start, start + length).arrayBuffer());
  }
  const endOfLog = name => name.split('/').at(-1) === 'pressure.jsonl' && !name.startsWith('__MACOSX/');
  async function logsInZip(file) {
    if (file.size < 22 || file.size >= 2 ** 32) fail('请选择 Spatial Duo 导出的单卷 ZIP（小于 4 GB）。');
    // StoreZip always appends a fixed-length EOCD, with no comment or ZIP64 sections.
    const end = await slice(file, file.size - 22, 22);
    const count = end.getUint16(10, true), size = end.getUint32(12, true), start = end.getUint32(16, true);
    if (end.getUint32(0, true) !== 0x06054b50 || end.getUint32(4, true) !== 0 ||
        end.getUint16(8, true) !== count || end.getUint16(20, true) !== 0 || start + size !== file.size - 22 ||
        count === 65535 || size > 16 * 1024 * 1024) fail('请选择 Spatial Duo 原始导出 ZIP，或直接选择 pressure.jsonl。');
    const index = await slice(file, start, size), hits = [];
    let pos = 0;
    for (let i = 0; i < count; i++) {
      if (pos + 46 > size || index.getUint32(pos, true) !== 0x02014b50) fail('ZIP 目录不完整。');
      const n = index.getUint16(pos + 28, true), more = index.getUint16(pos + 30, true) + index.getUint16(pos + 32, true);
      if (pos + 46 + n + more > size) fail('ZIP 文件名越界。');
      const name = decoder.decode(new Uint8Array(index.buffer, pos + 46, n));
      if (endOfLog(name)) {
        const bytes = index.getUint32(pos + 24, true);
        if (index.getUint16(pos + 8, true) & 1 || index.getUint16(pos + 10, true) !== 0 ||
            index.getUint32(pos + 20, true) !== bytes) fail('此气压日志经过压缩或加密；请从 ZIP 中取出 pressure.jsonl 再打开。');
        hits.push({name, bytes, crc: index.getUint32(pos + 16, true), offset: index.getUint32(pos + 42, true)});
      }
      pos += 46 + n + more;
    }
    if (!hits.length) fail('这份 ZIP 里没有 pressure.jsonl。旧版扫描没有记录气压。');
    if (hits.length > 2 || hits.reduce((s, r) => s + r.bytes, 0) > maxLog) fail('一次可读两台手机，气压日志最多 32 MB。');
    const data = [];
    for (const hit of hits) {
      const h = await slice(file, hit.offset, 30);
      if (h.getUint32(0, true) !== 0x04034b50 || h.getUint16(8, true) !== 0 || h.getUint16(6, true) & 1) fail('气压日志文件头不完整。');
      const n = h.getUint16(26, true), offset = hit.offset + 30 + n + h.getUint16(28, true);
      if (offset + hit.bytes > start) fail('气压文件越界。');
      const name = decoder.decode((await slice(file, hit.offset + 30, n)).buffer);
      if (name !== hit.name) fail('气压日志路径与目录不一致。');
      const view = await slice(file, offset, hit.bytes), bytes = new Uint8Array(view.buffer);
      let crc = 0xffffffff;
      for (const b of bytes) crc = (crc >>> 8) ^ table[(crc ^ b) & 255];
      if (((~crc) >>> 0) !== hit.crc) fail('气压日志校验失败，请重新导出。');
      data.push(decoder.decode(bytes));
    }
    return data;
  }
  function rowsFromText(text, asJSON) {
    if (asJSON) {
      const value = JSON.parse(text);
      if (value?.hasMore) fail('这是分批读取的部分数据。请在电脑 Portal 下载完整气压日志。');
      const rows = Array.isArray(value) ? value : value?.events;
      if (!Array.isArray(rows)) fail('请选择气压导出文件，或手机的原始 ZIP。');
      return rows;
    }
    const rows = [];
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      try { rows.push(JSON.parse(line)); } catch { fail('气压日志有不完整的行，请重新导出。'); }
      if (rows.length > maxEvents) fail('气压记录超过 100,000 条。');
    }
    return rows;
  }
  function validate(rows) {
    if (!rows.length) fail('这份文件没有气压样本或传感器状态。');
    if (rows.length > maxEvents) fail('气压记录超过 100,000 条。');
    for (const r of rows) {
      if (!r || !['pressure','pressureStatus'].includes(r.type) ||
          ![r.deviceID,r.sessionID,r.eventID].every(s => typeof s === 'string' && s.trim().length && s.length <= 160) ||
          !Number.isFinite(r.receivedAt) || !Number.isFinite(r.elapsedS) || r.elapsedS < 0 ||
          (r.type === 'pressure' && (!Number.isFinite(r.pressureKPa) || r.pressureKPa <= 0 || !Number.isFinite(r.relativeAltitudeM)))) {
        fail('气压数据缺少设备、场次、时间或有效读数。');
      }
    }
    if (new Set(rows.map(r=>r.sessionID)).size !== 1) fail('导出文件含有不同场次。请分别查看。');
    return rows;
  }
  async function read(file) {
    const ext = file.name.split('.').at(-1).toLowerCase();
    if (ext === 'zip') return validate((await logsInZip(file)).flatMap(text => rowsFromText(text, false)));
    if (!['json','jsonl','ndjson'].includes(ext)) fail('请选择 ZIP、JSONL 或气压导出 JSON。');
    if (file.size > maxLog) fail('单份气压日志最多 32 MB。');
    let text;
    try { text = decoder.decode(await file.arrayBuffer()); } catch { fail('无法读取 UTF-8 气压日志。'); }
    try { return validate(rowsFromText(text, ext === 'json')); }
    catch (error) { if (error instanceof SyntaxError) fail('JSON 不完整。请重新导出。'); throw error; }
  }
  globalThis.SpatialPressureFile = Object.freeze({read});
})();
