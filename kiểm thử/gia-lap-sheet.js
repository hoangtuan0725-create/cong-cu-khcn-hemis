// Giả lập Google Sheet tối thiểu để chạy đúng mã Apps Script của phòng (docs/Mã gắn vào Google Sheet.txt) trong Node.
// Ô công thức khai báo dạng { f: '=...', v: giá trị }.
const vm = require('vm'), fs = require('fs');
const col = s => s.split('').reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
const a1 = (r, c) => { let s = ''; while (c) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = (c - m - 1) / 26; } return s + r; };
function makeSS(init) {
  const sheets = {};
  const mkSheet = name => {
    const sh = { name, cells: {}, fmls: {}, frozen: 0,
      getName: () => name, setFrozenRows: n => { sh.frozen = n; },
      lastRow() { let m = 0; for (const k in sh.cells) if (sh.cells[k] !== '' && sh.cells[k] != null) m = Math.max(m, +k.split(',')[0]); return m; },
      lastCol() { let m = 0; for (const k in sh.cells) if (sh.cells[k] !== '' && sh.cells[k] != null) m = Math.max(m, +k.split(',')[1]); return m; },
      getLastRow: () => sh.lastRow(), getLastColumn: () => sh.lastCol(),
      appendRow(arr) { const r = sh.lastRow() + 1; arr.forEach((v, i) => sh.cells[r + ',' + (i + 1)] = v); },
      getRange(r, c, nr, nc) { if (typeof r === 'string') { if (/^[A-Z]+:[A-Z]+$/.test(r)) return rng(sh, 1, col(r.split(':')[0]), 1000, 1); const m = r.match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/); const c1 = col(m[1]), r1 = +m[2], c2 = m[3] ? col(m[3]) : c1, r2 = m[4] ? +m[4] : r1; return rng(sh, r1, c1, r2 - r1 + 1, c2 - c1 + 1); } return rng(sh, r, c, nr || 1, nc || 1); } };
    return sh;
  };
  const rng = (sh, r, c, nr, nc) => ({
    getSheet: () => sh, getNumRows: () => nr, getNumColumns: () => nc, getA1Notation: () => a1(r, c) + (nr > 1 || nc > 1 ? ':' + a1(r + nr - 1, c + nc - 1) : ''),
    getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const v = sh.cells[(r + i) + ',' + (c + j)]; return v == null ? '' : v; })),
    getValue: () => { const v = sh.cells[r + ',' + c]; return v == null ? '' : v; },
    getFormula: () => sh.fmls[r + ',' + c] || '',
    setValue: v => { sh.cells[r + ',' + c] = v; },
    setValues: vs => vs.forEach((row, i) => row.forEach((v, j) => sh.cells[(r + i) + ',' + (c + j)] = v)),
    clearContent: () => { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) delete sh.cells[(r + i) + ',' + (c + j)]; },
    setNumberFormat: () => {}
  });
  const ss = { getName: () => 'Bảng thử', getUrl: () => 'https://docs.google.com/spreadsheets/d/x/edit',
    getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet(n)),
    getRange: s => { const m = s.match(/^(.+)!(.+)$/); return sheets[m[1]].getRange(m[2]); }, sheets };
  for (const [n, cells] of Object.entries(init)) { const sh = ss.insertSheet(n); for (const [k, v] of Object.entries(cells)) { const m = k.match(/^([A-Z]+)(\d+)$/), key = +m[2] + ',' + col(m[1]); if (v && typeof v === 'object' && v.f) { sh.fmls[key] = v.f; sh.cells[key] = v.v; } else sh.cells[key] = v; } }
  return ss;
}
function load(ss, file) {
  const ctx = { SpreadsheetApp: { getActiveSpreadsheet: () => ss }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ setMimeType: () => ({ text: t }) }) }, JSON, Math, String, Number, Date, isNaN };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(file, 'utf8'), ctx); return ctx;
}
module.exports = { makeSS, load };
