// Opens .xlsx, .xlsm, .csv and .txt files and writes .xlsx files, in the browser and without libraries. Loaded only when asked for.
const ROWS = 5000, COLS = 60, dec = new TextDecoder(), enc = new TextEncoder();

/* reading */
async function unzip(buf) { // name -> function that gives the text of the file
  const v = new DataView(buf), u = new Uint8Array(buf), out = {}; let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw Error('zip');
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true);
  for (let i = 0; i < n; i++) {
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), a = v.getUint16(p + 28, true), b = v.getUint16(p + 30, true), c = v.getUint16(p + 32, true), at = v.getUint32(p + 42, true), name = dec.decode(u.subarray(p + 46, p + 46 + a));
    out[name] = async () => { const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = u.subarray(s, s + size); return how ? new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : dec.decode(raw); };
    p += 46 + a + b + c;
  }
  return out;
}
const plain = s => s.replace(/<[^>]*>/g, '').replace(/&(?:#x([\da-f]+)|#(\d+)|(lt|gt|quot|apos|amp));/gi, (_, h, d, n) => n ? { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[n.toLowerCase()] : String.fromCodePoint(h ? parseInt(h, 16) : +d));
const attr = (tag, k) => plain(new RegExp(`(?:^|\\s)${k}="([^"]*)"`).exec(tag)?.[1] ?? ''), column = ref => [...ref.replace(/\d/g, '')].reduce((t, c) => t * 26 + c.charCodeAt(0) - 64, 0) - 1;
const texts = xml => [...xml.matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map(m => [...(m[1] ?? '').replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(q => plain(q[1])).join(''));
function cellsOf(xml, shared) {
  const out = []; let last = -1;
  for (const m of xml.matchAll(/<row((?:\s[^>]*)?)>([\s\S]*?)<\/row>/g)) {
    const i = (+attr(m[1], 'r') || last + 2) - 1, row = []; if (i >= ROWS) break; last = i; let c = -1;
    for (const q of m[2].matchAll(/<c((?:\s[^>]*?)?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = attr(q[1], 'r'), t = attr(q[1], 't'), body = q[2] ?? ''; c = ref ? column(ref) : c + 1; if (c >= COLS) continue;
      const v = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(body)?.[1];
      row[c] = t === 's' ? shared()[+v] ?? '' : t === 'inlineStr' ? [...body.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(z => plain(z[1])).join('') : t === 'str' ? plain(v ?? '') : t === 'e' || t === 'b' || v === undefined ? '' : +(+v).toPrecision(15);
    }
    out[i] = row;
  }
  return Array.from(out, r => Array.from(r ?? [], v => v ?? ''));
}
async function book(buf) {
  const z = await unzip(buf), wb = await z['xl/workbook.xml'](), rels = await z['xl/_rels/workbook.xml.rels'](); let pool = null; const xml = z['xl/sharedStrings.xml'] ? await z['xl/sharedStrings.xml']() : '', shared = () => pool ??= texts(xml);
  const to = Object.fromEntries([...rels.matchAll(/<Relationship\s([^>]*)>/g)].map(m => [attr(m[1], 'Id'), attr(m[1], 'Target').replace(/^\/?(xl\/)?/, 'xl/')]));
  return [...wb.matchAll(/<sheet\s([^>]*)>/g)].map(m => ({ name: attr(m[1], 'name'), file: z[to[attr(m[1], 'r:id')]] })).filter(s => s.file && s.name).map(s => { let got; return { name: s.name, rows: () => got ??= s.file().then(x => cellsOf(x, shared)) }; });
}
// Text file: tab, semicolon or comma between the columns. With comma, the decimal mark is the point.
export function table(text, number) {
  const lines = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').split('\n').filter(l => l.trim()).slice(0, ROWS), many = c => lines.filter(l => l.includes(c)).length > lines.length / 2;
  const sep = ['\t', ';', ','].find(many) ?? /\s+/, split = l => { if (typeof sep !== 'string' || !l.includes('"')) return l.trim().split(sep); const out = ['']; let q = false; for (const c of l) { if (c === '"') q = !q; else if (c === sep && !q) out.push(''); else out[out.length - 1] += c; } return out; };
  return lines.map(l => split(l).slice(0, COLS).map(c => { const v = number(c, sep === ','); return Number.isNaN(v) ? c.trim() : v; }));
}
// -> [{ name, rows() }], one entry per sheet
export async function open(file, number) {
  const buf = await file.arrayBuffer(), u = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
  if (u[0] === 0x50 && u[1] === 0x4b) return book(buf);
  if (u[0] === 0xd0 && u[1] === 0xcf) throw Error('xls');
  let s; try { s = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { s = new TextDecoder('windows-1252').decode(buf); }
  if (s.includes('\0')) throw Error('type');
  const rows = table(s, number); return [{ name: file.name, rows: async () => rows }];
}
// Columns with at least three numbers: [{ i, name, n }]. The name is the text above the first number.
export function columns(rows) {
  const w = Math.max(0, ...rows.map(r => r.length)), out = [];
  for (let i = 0; i < w; i++) { const first = rows.findIndex(r => typeof r[i] === 'number'), n = rows.filter(r => typeof r[i] === 'number').length; if (n < 3) continue; let name = ''; for (let k = first - 1; k >= 0 && !name; k--) name = String(rows[k][i] ?? '').trim(); let s = '', c = i + 1; while (c) { s = String.fromCharCode(65 + (c - 1) % 26) + s; c = Math.floor((c - 1) / 26); } out.push({ i, name, letter: s, n }); }
  return out;
}

/* writing */
const xe = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''), letters = i => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = b => { let c = -1; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
const deflate = async b => typeof CompressionStream === 'function' ? new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()) : null;
async function zip(files) {
  const parts = [], dir = []; let at = 0;
  const head = (sig, list) => { const b = new DataView(new ArrayBuffer(list.reduce((t, q) => t + q[1], 4))); b.setUint32(0, sig, true); let p = 4; for (const [v, n] of list) { n === 4 ? b.setUint32(p, v, true) : b.setUint16(p, v, true); p += n; } return new Uint8Array(b.buffer); };
  for (const [name, text] of files) {
    const n = enc.encode(name), d = enc.encode(text), z = await deflate(d).catch(() => null), q = z ?? d, common = [[20, 2], [0x800, 2], [z ? 8 : 0, 2], [0, 2], [0x5c21, 2], [crc(d), 4], [q.length, 4], [d.length, 4], [n.length, 2], [0, 2]];
    dir.push(head(0x02014b50, [[20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]]), n); const h = head(0x04034b50, common); parts.push(h, n, q); at += h.length + n.length + q.length;
  }
  const size = dir.reduce((t, b) => t + b.length, 0);
  return new Blob([...parts, ...dir, head(0x06054b50, [[0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2]])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
// sheets: [{ name, rows, heads: indexes of the rows shown in bold }]. Numbers stay numbers, whatever the language of Excel.
export function write(sheets) {
  const cell = (v, r, c, bold) => { const at = `r="${letters(c)}${r + 1}"${bold ? ' s="1"' : ''}`; return v === null || v === undefined || v === '' || (typeof v === 'number' && !Number.isFinite(v)) ? '' : typeof v === 'number' ? `<c ${at}><v>${v}</v></c>` : `<c ${at} t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is></c>`; };
  const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const names = []; for (const s of sheets) { let n = s.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31); while (names.includes(n)) n = n.slice(0, 29) + ' 2'; names.push(n); }
  const body = ({ rows, heads = [0] }) => {
    const w = Math.max(1, ...rows.map(r => r.length)), H = new Set(heads), wide = Array.from({ length: w }, (_, c) => Math.min(44, Math.max(10, ...rows.map(r => typeof r[c] === 'number' ? 12 : r.length > 1 ? String(r[c] ?? '').length + 2 : 0))));
    return `${X}<worksheet ${NS}><sheetViews><sheetView workbookViewId="0">${heads[0] === 0 ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : ''}</sheetView></sheetViews><cols>${wide.map((v, i) => `<col min="${i + 1}" max="${i + 1}" width="${v}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(v, i, c, H.has(i))).join('')}</row>`).join('')}</sheetData></worksheet>`;
  };
  return zip([
    ['[Content_Types].xml', `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${CT}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${CT}worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${X}<workbook ${NS} xmlns:r="${REL}"><sheets>${names.map((n, i) => `<sheet name="${xe(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${names.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${X}<styleSheet ${NS}><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, body(s)]),
  ]);
}
