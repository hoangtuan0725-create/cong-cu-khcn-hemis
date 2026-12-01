// Màn "Chỉ số TT 83": ước tính Tiêu chuẩn 6 (6.1, 6.2.1, 6.2.2) từ bài đã có trên HEMIS + số liệu xin phòng khác (lưu trên máy theo năm).
import { esc, norm, num, nf, n2, fmtTime, matchDM, LV } from './core.js';
import { downloadXlsx } from './xlsx.js';
import { icon, pill, screenHtml, blk, tabsHtml, empty, toast, regBlk, createBtn, ask, drawer, $ } from './ui.js';
import * as S from './store.js';
import { D, loadHemis, on, emit } from './data.js';
import { guide } from './huongdan.js';
import { setting } from './caidat.js';
import * as DB from './dongbo.js';

const CY = new Date().getFullYear();
const YEARS = [CY + 1, CY, CY - 1, CY - 2];
let root, yr = String(S.pref('tt83.year', CY)), inp = {}, ready = false, tab = 'all', err = '', tried = false, saveT = 0;
if (!YEARS.includes(+yr)) yr = String(CY);

const v = id => num(inp[id]);
const GV = [['gDH', 'Giảng viên trình độ đại học', 0.5], ['gThS', 'Giảng viên trình độ thạc sĩ', 0.75], ['gTS', 'Giảng viên trình độ tiến sĩ', 1], ['gPGS', 'Giảng viên chức danh phó giáo sư', 1], ['gGS', 'Giảng viên chức danh giáo sư', 1]];
const COLS = ['SV chính quy', 'SV kết hợp', 'SV từ xa', 'Học viên CH', 'NCS'];
const GL = { P1: 'P1 (trong nước)', P2: 'P2 (WoS/Scopus)', no: 'Không tính' };

const loadInp = async () => { ready = false; inp = (await S.get('tc6.' + yr)) || {}; if (shOn()) fromSheet(); ready = true; };
const saveSoon = () => {
  if (!ready || shOn()) return;
  const y = yr, data = JSON.parse(JSON.stringify(inp));
  clearTimeout(saveT); saveT = setTimeout(() => S.set('tc6.' + y, data), 250);
};

/* ---- Google Sheet dung chung (Bang tinh Tieu chuan 6). Vi tri o theo file "TT83_TC6_BangTinh" cua phong ---- */
const RG = { year: 'HUONG_DAN!B5', a: 'BANG_6A!B6:C11', b: 'BANG_6B!B10:E11', c: 'BANG_6C!B29:J29', m: 'KLV_NGUOIHOC!B5:G28' };
const MC = 'CDEFG';
const cellOf = id => id === 'sach' ? 'BANG_6A!C9' : (id.match(/^m(\d+)_(\d)$/) ? 'KLV_NGUOIHOC!' + MC[+RegExp.$2] + (5 + +RegExp.$1) : null);
const P9C = [['p1dm', 'BANG_6A!C6', 'P1 bài thuộc danh mục Bộ KH&CN'], ['p1hd', 'BANG_6A!C7', 'P1 bài HĐGSNN công bố đến 30/9/2026'], ['p2', 'BANG_6A!C8', 'P2 bài WoS/Scopus'], ['gp', 'BANG_6A!C10', 'P3 bằng giải pháp hữu ích'], ['sc', 'BANG_6A!C11', 'P4 bằng sáng chế']];
let sh = null, shErr = '', shBusy = false, shT = 0, wq = new Map(), wT = 0;
const shOn = () => DB.connected() && sh && sh.year === +yr;
const cnum = x => x === '' || x == null ? '' : (typeof x === 'number' ? x : num(x));
const parseSheet = j => {
  const V = j.values, A = V[RG.a], B = V[RG.b], C = V[RG.c], M = V[RG.m], has = (t, re) => re.test(String(t || ''));
  const okA = A && has(A[0][0], /Bộ KH&CN|Bộ KH&amp;CN|KH&CN/) && has(A[1][0], /HĐGSNN/) && has(A[2][0], /Web of Science/) && has(A[3][0], /chuyên khảo/i) && has(A[4][0], /giải pháp hữu ích/i) && has(A[5][0], /sáng chế/i);
  const okB = B && has(B[0][0], /R1/) && has(B[1][0], /\(R\)|TỔNG THU TOÀN/), okC = C && has(C[0][0], /TỔNG/i), okM = M && M.length === 24 && M.every((r, i) => norm(r[0]) === norm(LV[i][0]));
  if (!(okA && okB && okC && okM)) throw Object.assign(new Error('Cấu trúc Google Sheet khác với mẫu (có thể đã chèn hoặc xoá dòng, cột). Công cụ chưa đọc được, cần chỉnh lại công cụ.'), { code: 'sheet' });
  const vals = {};
  vals['BANG_6A!C9'] = A[3][1]; P9C.forEach(([, r], i) => { vals[r] = A[[0, 1, 2, 4, 5][i]][1]; });
  M.forEach((r, i) => [1, 2, 3, 4, 5].forEach(c => { vals['KLV_NGUOIHOC!' + MC[c - 1] + (5 + i)] = r[c]; }));
  /* B: cot B nhan, C = nam n-2, D = n-1, E = n */
  return { at: Date.now(), year: +V[RG.year][0][0], ten: j.ten, url: j.url, log: j.log || [], vals,
    R1: [B[0][3], B[0][2], B[0][1]].map(cnum), R: [B[1][3], B[1][2], B[1][1]].map(cnum), GQD: cnum(C[0][8]) };
};
const fromSheet = () => { Object.entries(sh.vals).forEach(([r, v]) => { const id = r === 'BANG_6A!C9' ? 'sach' : (r.match(/^KLV_NGUOIHOC!([C-G])(\d+)$/) ? 'm' + (+RegExp.$2 - 5) + '_' + MC.indexOf(RegExp.$1) : null); if (id) inp[id] = v === '' || v == null ? '' : String(v).replace('.', ','); }); };
const loadSheet = async quiet => {
  if (!DB.connected()) { sh = null; return; }
  if (shBusy) return; shBusy = true; shT = Date.now();
  try { const j = await DB.read(Object.values(RG)); sh = parseSheet(j); shErr = ''; S.set('sheet.tt83', sh); if (sh.year === +yr && !wq.size) fromSheet(); }
  catch (x) { shErr = x.message; if (!quiet) toast(x.message, 'err'); if (!sh) sh = (await S.get('sheet.tt83')) || null; }
  finally { shBusy = false; }
  redraw();
};
const redraw = () => { if (root) scr.render(); emit('tt83'); };
/* Nap so lieu nhap tay va Google Sheet mot lan (man Quet du lieu goi truoc khi man nay mo) */
let booted = null;
export const boot = () => booted || (booted = (async () => {
  await loadInp(); redraw();
  S.get('sheet.tt83').then(c => { if (!sh && c && DB.connected()) { sh = c; if (sh.year === +yr) fromSheet(); redraw(); } loadSheet(true); });
  on('dongbo', () => { if (!DB.connected()) { sh = null; redraw(); } else if (Date.now() - shT > 3000) loadSheet(true); });
  /* mo lai tab sau mot luc thi lay so moi nhat (may khac co the vua sua) */
  document.addEventListener('visibilitychange', () => { if (!document.hidden && DB.connected() && Date.now() - shT > 60000 && !wq.size) loadSheet(true); });
})());
/* Cho man Quet du lieu: ket qua uoc tinh nam dang chon cua man nay */
export const summary = () => D.hemis && ready ? compute() : null;
export const ttYear = () => +yr;
export const setYear = async y => { if (String(y) === yr) return; await flush(); yr = String(y); S.setPref('tt83.year', +yr); tab = 'all'; await loadInp(); if (root) { $('[data-yr]', root).value = yr; } redraw(); };
const queueWrite = (id, val) => {
  const r = cellOf(id); if (!r) return;
  const old = wq.has(r) ? wq.get(r).old : sh.vals[r];
  wq.set(r, { r, v: val === '' ? '' : num(val), old: old == null ? '' : old, label: id === 'sach' ? 'Sách chuyên khảo' : 'Người học: ' + LV[+id.match(/^m(\d+)/)[1]][0] + ' (' + COLS[+id.slice(-1)] + ')' });
  clearTimeout(wT); wT = setTimeout(flush, 1200);
};
const flush = async () => {
  if (!wq.size) return;
  const cells = [...wq.values()]; wq.clear();
  try {
    const j = await DB.writeCells(cells);
    cells.forEach(c => { if (j.xong.includes(c.r)) sh.vals[c.r] = c.v; });
    if (j.dung.length) toast(j.dung.length + ' ô chưa ghi: ' + j.dung[0].ly + ' Đã lấy lại số mới từ Sheet.', 'err'); else toast('Đã lưu lên Google Sheet');
  } catch (x) { toast(x.message, 'err'); }
  await loadSheet(true);
};
const writeP9 = async () => {
  if (!shOn() || !D.hemis) return;
  const C = classify(), rows = P9C.map(([k, r, l]) => ({ r, l, old: sh.vals[r], v: C[k] }));
  const ch = rows.filter(x => num(x.old) !== x.v || x.old === '' || x.old == null);
  if (!ch.length) { toast('Số trên Sheet đã khớp với số công cụ tính'); return; }
  const tb = '<div class="tw"><table class="tbl"><thead><tr><th>Mục (Bảng 6A)</th><th class="num">Trên Sheet</th><th class="num">Công cụ tính</th></tr></thead><tbody>' +
    rows.map(x => '<tr><td>' + esc(x.l) + '</td><td class="num">' + esc(x.old === '' || x.old == null ? '(trống)' : x.old) + '</td><td class="num"><b>' + x.v + '</b></td></tr>').join('') + '</tbody></table></div>';
  if (!await ask({ title: 'Ghi số của P9 lên Google Sheet?', html: '<p>Số tính từ bài báo và tài sản trí tuệ trên HEMIS, năm ' + yr + '. Ghi kèm tên ' + esc(DB.who() || '(sẽ hỏi tên)') + '.</p>' + tb, ok: 'Ghi ' + ch.length + ' ô' })) return;
  try {
    const j = await DB.writeCells(ch.map(x => ({ r: x.r, v: x.v, old: x.old == null ? '' : x.old, label: x.l })));
    toast(j.dung.length ? j.dung.length + ' ô chưa ghi: ' + j.dung[0].ly : 'Đã ghi ' + j.xong.length + ' ô lên Google Sheet', j.dung.length ? 'err' : '');
  } catch (x) { toast(x.message, 'err'); }
  await loadSheet(true);
};
const showLog = () => drawer({ title: 'Lịch sử cập nhật', sub: sh ? sh.ten : '', body: sh && sh.log.length ? '<ul class="logl">' + sh.log.map(l => '<li><b>' + esc(l.who) + '</b> · ' + esc(DB.when(l.at)) + '<div>' + esc(l.label || l.r) + ': ' + esc(l.old === '' ? '(trống)' : l.old) + ' → <b>' + esc(l.nw === '' ? '(trống)' : l.nw) + '</b> <span class="muted small">' + esc(l.src || '') + '</span></div></li>').join('') + '</ul>' : '<p class="muted">Chưa có lần cập nhật nào.</p>' });
const syncBar = () => {
  if (!DB.connected()) return '<div class="syncbar off">' + icon('info') + '<span>Số liệu nhập tay đang chỉ lưu trên máy này.</span><a href="#caidat">Nối Google Sheet dùng chung</a></div>';
  if (!sh) return '<div class="syncbar off">' + icon('refresh') + '<span>' + (shErr ? esc(shErr) : 'Đang đọc Google Sheet dùng chung…') + '</span></div>';
  if (sh.year !== +yr) return '<div class="syncbar off">' + icon('info') + '<span>Google Sheet dùng chung đang là năm ' + sh.year + '; số liệu năm ' + yr + ' chỉ lưu trên máy này.</span></div>';
  return '<div class="syncbar">' + icon('check') + '<span>Dùng chung qua <a href="' + esc(sh.url) + '" target="_blank" rel="noopener">' + esc(sh.ten) + '</a> · ' + esc(DB.lastLine(sh.log)) + (shErr ? ' · <span style="color:var(--err)">' + esc(shErr) + '</span>' : '') + '</span><button class="lnk" data-log>Lịch sử</button><button class="lnk" data-shreload>Lấy lại từ Sheet</button></div>';
};

/* ---- Phan loai bai HEMIS nam Y thanh P1 / P2 / khong tinh (nho lai ket qua, chi tinh lai khi doi nam, o tick hoac du lieu) ---- */
let memo = null, memoKey = '';
const classify = () => {
  const H = D.hemis, Y = +yr, ky = setting('kyYeu');
  const key = [yr, ky, H.at, D.scan ? D.scan.at : 0, D.stats ? D.stats.at : 0].join('|');
  if (memo && key === memoKey) return memo;
  /* ngay cong bo lay tu bai da quet / da tai thong ke (HEMIS khong co ngay) */
  const dates = {};
  if (D.stats) D.stats.arts.forEach(a => { if (a.d) dates[norm(a.t)] = a.d; });
  if (D.scan) D.scan.recs.forEach(r => { if (r.d) dates[norm(r.t)] = r.d; });
  const seen = new Set(), rows = [];
  let p1 = 0, p2 = 0, p1dm = 0, p1near = 0, p1hd = 0, noDate = 0, no = 0, p2j = 0, p2k = 0;
  H.list.filter(x => +x.naM_CONG_BO === Y).forEach(x => {
    const k = norm(x.teN_BAI_BAO); if (k.length > 5 && seen.has(k)) return; seen.add(k);
    const qt = x.taP_CHI_QUOC_TE, tn = x.taP_CHI_TRONG_NUOC;
    let g, dmName = '', nodate = false;
    if (qt === '01' || qt === '02') { g = 'P2'; if (x.phaN_LOAI === 2) p2k++; else p2j++; }
    else if (tn === '03' || tn === '04') { g = ky ? 'P2' : 'no'; if (ky) p2k++; }
    else {
      /* Tu nam 2026 (TT 83): tinh bai tap chi thuoc danh muc Bo KH&CN; bai thuoc danh muc HDGSNN chi tinh neu cong bo den 30/9/2026 */
      const d = dates[k], after = d ? d > '2026-09-30' : false;
      const dm = (Y >= 2026 && x.phaN_LOAI === 1 && x.teN_TAP_CHI) ? matchDM(x.teN_TAP_CHI) : { lv: 'no' };
      if (dm.lv !== 'no') { g = 'P1'; p1dm++; if (dm.lv === 'near') { p1near++; dmName = dm.name; } }
      else if (tn === '01' && !after) { g = 'P1'; p1hd++; if (!d && Y >= 2026) { noDate++; nodate = true; } }
      else g = 'no';
    }
    if (g === 'P2') p2++; else if (g === 'P1') p1++; else no++;
    rows.push({ x, g, dmName, nodate });
  });
  /* tai san tri tue cap bang trong nam: 01 sang che -> P4, 02 giai phap huu ich -> P3 */
  const yOf = x => +String(x.naM_DUOC_CAP_BANG || '').slice(0, 4) || +(String(x.ngaY_CAP || '').match(/\d{4}/) || [])[0] || 0;
  const tt = (H.sc || []).filter(x => yOf(x) === Y), lo = x => String(x.loaI_GIAI_PHAP || '').padStart(2, '0');
  const gp = tt.filter(x => lo(x) === '02').length, sc = tt.filter(x => lo(x) === '01').length;
  memoKey = key; memo = { rows, p1, p2, p1dm, p1near, p1hd, noDate, no, p2j, p2k, gp, sc, hasSc: !!H.sc };
  return memo;
};

/* ---- Cong thuc TT 83 (giu nguyen ban cu) ---- */
const compute = () => {
  const Y = +yr, coTS = setting('coTS'), C = classify();
  const sach = v('sach'), p3 = C.gp + sach, p4 = C.sc, P = C.p1 + 2 * C.p2 + 3 * p3 + 5 * p4;
  const on = shOn(), gd = GV.reduce((s, g) => s + v(g[0]) * g[2], 0), GQD = on ? (+sh.GQD || 0) : (v('gQD') || gd);
  let N = 0, sTC = 0, sBB = 0, nLV = 0;
  const Ms = LV.map((l, i) => {
    const a = [0, 1, 2, 3, 4].map(c => v('m' + i + '_' + c)), M = a[0] + 0.8 * a[1] + 0.5 * a[2] + 1.5 * a[3] + 2 * a[4];
    N += M; sTC += M * l[1]; sBB += M * l[2]; if (M) nLV++; return M;
  });
  const KTC = N ? sTC / N : 1, KBB = N ? sBB / N : 1;
  const r = on ? sh.R.map(x => +x || 0) : [0, 1, 2].map(i => v('r' + i)), k1 = on ? sh.R1.map(x => +x || 0) : [0, 1, 2].map(i => v('k' + i));
  /* nhu Bang tinh cua phong: chua du 3 nam thi tam tinh trung binh cac nam da co (it nhat 2 nam) */
  const yrs61 = [0, 1, 2].filter(i => r[i] > 0), has61 = yrs61.length >= 2, tam61 = has61 && yrs61.length < 3;
  const T61 = has61 ? yrs61.reduce((s, i) => s + k1[i] / r[i], 0) / yrs61.length * KTC : null;
  const thr621 = coTS ? 0.6 : 0.3, T621 = GQD ? P / GQD : null, T622 = GQD ? C.p2 * KBB / GQD : null;
  const gap621 = T621 != null && T621 < thr621 ? Math.ceil(thr621 * GQD - P) : 0;
  const gap622 = T622 != null && T622 < 0.3 ? Math.ceil(0.3 * GQD / KBB - C.p2) : 0;
  return Object.assign({ Y, coTS, sach, p3, p4, P, gd, GQD, N, nLV, Ms, KTC, KBB, has61, tam61, yrs61, r, k1, on, T61, T621, T622, thr621, gap621, gap622 }, C);
};

/* ---- Ve cac phan thay doi khi go so ---- */
const meter = (val, thr, applies) => {
  if (val == null) return '<div class="meter" aria-hidden="true"></div>';
  const w = Math.min(100, Math.max(0, val / (thr / 0.6) * 100));
  return '<div class="meter" aria-hidden="true"><span class="' + (!applies ? '' : val >= thr ? 'ok' : 'err') + '" style="width:' + w.toFixed(1) + '%"></span>' + (applies ? '<i class="thr"></i>' : '') + '</div>';
};
const status = (val, thr, applies) => val == null ? pill('mut', 'Thiếu số liệu', 'info') : !applies ? pill('mut', 'Không áp dụng', 'info') : val >= thr ? pill('ok', 'Đạt') : pill('err', 'Chưa đạt');
const kpi = (title, val, txt, thr, applies, note) => '<div class="card kpi' + (val != null && applies ? (val >= thr ? ' c-ok' : ' c-err') : '') + '"><div class="kh"><h3>' + title + '</h3>' + status(val, thr, applies) + '</div>' +
  '<div class="big' + (val == null ? ' muted' : '') + '">' + (val == null ? '—' : txt) + '</div>' + meter(val, thr, applies) + '<div class="muted small">' + esc(note) + '</div></div>';

const kpisHtml = R => {
  const ts = R.coTS ? 'có đào tạo tiến sĩ' : 'không đào tạo tiến sĩ';
  const need = R.GQD ? '' : ' · Cần GQĐ (Phòng Tổ chức cán bộ)';
  const klv = R.N ? '' : ' · KLV tạm = 1 (chưa có số người học)';
  return kpi('6.2.1 Sản phẩm KHCN / GV quy đổi', R.T621, R.T621 == null ? '' : nf(R.T621, 3), R.thr621, true,
      'Yêu cầu ≥ ' + String(R.thr621).replace('.', ',') + ' (' + ts + ')' + (R.gap621 ? ' · còn thiếu ' + R.gap621 + ' sản phẩm quy đổi (khoảng ' + Math.ceil(R.gap621 / 2) + ' bài WoS/Scopus hoặc ' + R.gap621 + ' bài trong nước)' : '') + need) +
    kpi('6.2.2 WoS/Scopus × KLV / GV quy đổi', R.T622, R.T622 == null ? '' : nf(R.T622, 3), 0.3, R.coTS,
      (R.coTS ? 'Yêu cầu ≥ 0,3' + (R.gap622 ? ' · còn thiếu khoảng ' + R.gap622 + ' bài WoS/Scopus' : '') : 'Không áp dụng (không đào tạo tiến sĩ)') + need + klv) +
    kpi('6.1 Tỷ trọng thu KHCN &amp; ĐMST', R.T61, R.T61 == null ? '' : nf(R.T61 * 100, 2) + '%', 0.05, R.coTS,
      (R.coTS ? 'Yêu cầu ≥ 5%' : 'Không áp dụng (không đào tạo tiến sĩ)') + (R.has61 ? (R.tam61 ? ' · Tạm tính trung bình ' + R.yrs61.length + ' năm ' + R.yrs61.map(i => R.Y - i).sort().join(', ') : '') : ' · Cần R, R1 ít nhất 2 năm (Phòng Tài chính – Kế toán)') + klv);
};

const put = (key, val, plain) => { const e = root.querySelector('[data-v="' + key + '"]'); if (!e) return; e.textContent = plain ? val : nf(val, 0); if (!plain) e.classList.toggle('z', !val); };
const paint = R => {
  const kp = $('[data-kpis]', root); if (kp) kp.innerHTML = kpisHtml(R);
  put('p1', R.p1); put('p1q', R.p1); put('p2', R.p2); put('p2q', 2 * R.p2); put('gp', R.gp); put('gpq', 3 * R.gp); put('sachq', 3 * R.sach); put('p4', R.p4); put('p4q', 5 * R.p4);
  put('P', n2(R.P), true);
  put('pnote', (R.Y >= 2026 ? 'P1: ' + R.p1dm + ' bài trên tạp chí thuộc danh mục Bộ KH&CN' + (R.p1near ? ' (' + R.p1near + ' bài tên tạp chí gần đúng, nên sửa tên)' : '') + ' · ' + R.p1hd + ' bài theo danh mục HĐGSNN công bố đến 30/9/2026' + (R.noDate ? ' (' + R.noDate + ' bài chưa có ngày công bố vì chưa quét KHCN, tạm tính theo HĐGSNN)' : '') + '. ' : 'P1: bài trong nước theo danh mục HĐGSNN. ') +
    'P2: tạp chí ' + R.p2j + ', kỷ yếu ' + R.p2k + '. Không được tính: ' + R.no + ' bài (tạp chí quốc tế khác, trong nước không thuộc danh mục).', true);
  put('gqd', R.GQD ? n2(R.GQD) : '(chưa có)', true);
  R.Ms.forEach((M, i) => put('m' + i, M ? nf(M, 1) : '', true));
  put('N', R.N ? nf(R.N, 1) : '', true); put('ktc', 'KLV ' + nf(R.KTC, 3), true); put('kbb', 'KLV ' + nf(R.KBB, 3), true);
  put('lvsum', R.nLV ? 'Đã nhập ' + R.nLV + ' lĩnh vực · KLV kinh phí ' + nf(R.KTC, 2) + ' · KLV công bố ' + nf(R.KBB, 2) : 'Chưa nhập số người học (mở khối bên dưới để điền) · KLV tạm lấy bằng 1', true);
  put('foot', 'Năm ' + R.Y + ' · Tổng P = ' + n2(R.P) + (R.GQD ? ' · GQĐ = ' + n2(R.GQD) : ' · chưa có GQĐ'), true);
};

/* ---- Khung man hinh ---- */
const html = () => screenHtml({
  title: 'Chỉ số TT 83 – Tiêu chuẩn 6',
  acts: '<label class="sel">Năm báo cáo <select data-yr aria-label="Năm báo cáo">' + YEARS.map(y => '<option value="' + y + '">' + y + '</option>').join('') + '</select></label>' +
    '<button class="btn" data-reload>' + icon('refresh') + '<span>Lấy lại từ HEMIS</span></button>' + createBtn('tt83'),
  foot: true
});

const cin = (id, cls, label) => '<input class="inp num cell-in' + (cls ? ' ' + cls : '') + '" inputmode="decimal" autocomplete="off" data-in="' + id + '" value="' + esc(inp[id] || '') + '" aria-label="' + esc(label) + '">';
const row = r => '<tr><td class="nowrap">' + esc(r.x.mA_BAI_BAO) + '</td><td class="t"><b>' + esc(r.x.teN_BAI_BAO) + '</b><div class="muted">' + esc(r.x.teN_TAP_CHI || '(chưa có tên tạp chí)') + '</div></td><td>' +
  (r.g === 'P1' ? pill('ok', 'P1 trong nước') : r.g === 'P2' ? pill('info', 'P2 WoS/Scopus', 'check') : pill('mut', 'Không tính', 'info')) + '</td><td class="small">' +
  (r.dmName ? 'Tên tạp chí nên sửa thành: ' + esc(r.dmName) : r.nodate ? 'Chưa có ngày công bố, tạm tính theo HĐGSNN' : '') + '</td></tr>';

const scr = {
  id: 'tt83', title: 'Chỉ số TT 83', icon: 'gauge', group: 2, busy: ['hemis'], on: ['hemis', 'scan', 'stats', 'settings', 'dongbo'],
  init(el) {
    root = el; el.innerHTML = html();
    regBlk('tt83.kpi', { scr: 'tt83', kind: 'info', title: 'Kết quả ước tính', render: () => scr.render(), xlsx: xKpi });
    regBlk('tt83.sanpham', { scr: 'tt83', title: 'Sản phẩm KHCN trong năm', render: () => scr.render(), xlsx: xSp });
    regBlk('tt83.ds', { scr: 'tt83', title: 'Danh sách bài được tính', render: () => scr.render(), xlsx: () => xDs(tab), close: () => { tab = 'all'; } });
    const ys = $('[data-yr]', el); ys.value = yr;
    ys.onchange = async () => { await flush(); yr = ys.value; S.setPref('tt83.year', +yr); tab = 'all'; await loadInp(); redraw(); };
    el.addEventListener('input', e => {
      const t = e.target.closest('[data-in]'); if (!t || !D.hemis) return;
      inp[t.dataset.in] = t.value; if (shOn()) queueWrite(t.dataset.in, t.value); else saveSoon(); paint(compute());
    });
    el.addEventListener('click', async e => {
      const tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.dataset.tab; scr.render(); return; }
      if (e.target.closest('[data-reload]')) { await reload(); return; }
      if (e.target.closest('[data-csv]')) xAll();
      if (e.target.closest('[data-log]')) showLog();
      if (e.target.closest('[data-shreload]')) { await loadSheet(); toast('Đã lấy lại số liệu từ Google Sheet'); }
      if (e.target.closest('[data-p9]')) writeP9();
    });
    boot().then(() => scr.render());
  },
  render() {
    if (!D.hemis && !tried && !D.busy.hemis) { tried = true; loadHemis().catch(x => fail(x, true)); }
    const body = $('[data-body]', root), foot = $('[data-foot]', root), sub = $('[data-sub]', root), H = D.hemis;
    $('[data-yr]', root).value = yr;
    const errHtml = err ? '<div class="note err" role="alert">' + icon('alert') + '<div>' + esc(err) + '</div></div>' : '';
    if (!H) {
      sub.textContent = 'Chỉ số TT 83 – Tiêu chuẩn 6 · tính từ bài báo của Trường trên HEMIS · năm báo cáo ' + yr;
      body.innerHTML = errHtml + '<div class="card">' + empty('gauge', D.busy.hemis ? 'Đang lấy danh sách bài trên HEMIS…' : 'Chưa có dữ liệu HEMIS', 'Chỉ số được tính từ bài báo của Trường đang có trên HEMIS. Anh/chị cần đăng nhập HEMIS trên Chrome.', D.busy.hemis ? '' : '<button class="btn pri" data-reload>' + icon('refresh') + 'Lấy từ HEMIS</button>') + '</div>';
      foot.innerHTML = '<span class="muted">Chưa có dữ liệu HEMIS.</span>'; return;
    }
    const R = compute(), Y = R.Y;
    const L = tab === 'all' ? R.rows : R.rows.filter(r => r.g === tab), MAXR = 500;
    const cnt = g => R.rows.filter(r => r.g === g).length;
    sub.textContent = 'Chỉ số TT 83 – Tiêu chuẩn 6 · tính từ ' + H.list.length.toLocaleString('vi-VN') + ' bài trên HEMIS (lấy lúc ' + fmtTime(H.at) + ') · năm báo cáo ' + Y + ' (01/01 – 31/12)';
    /* the nguon canh tung dong: lay tu HEMIS / lay tu Google Sheet / nhap tren may */
    const tH = pill('info', 'Lấy từ HEMIS', ''), tS = pill('ok', 'Lấy từ Sheet', ''), tM = pill('mut', 'Nhập trên máy', '');
    const tT = R.hasSc ? tH : '<span title="Bấm Lấy lại từ HEMIS">' + pill('warn', 'Chưa đọc được HEMIS', '') + '</span>';
    const prow = (name, tag, cnt, k, q) => '<tr><td>' + name + '</td><td>' + tag + '</td><td class="num">' + cnt + '</td><td class="num">' + k + '</td><td class="num" data-v="' + q + '"></td></tr>';
    const tbl = (head, rows) => '<div class="tw"><table class="tbl"><thead><tr>' + head + '</tr></thead><tbody>' + rows + '</tbody></table></div>';
    const ro = x => x === '' || x == null ? '<span class="muted">(trống)</span>' : nf(+x, 2);
    const phongkhac = R.on ? blk('tt83.phongkhac', 'Số liệu xin phòng khác',
      '<div class="more">Lấy từ Google Sheet dùng chung. Muốn sửa thì sửa trong Sheet (sheet BANG_6B, BANG_6C), công cụ tự lấy lại.</div>' +
      tbl('<th></th><th class="num">Năm ' + Y + '</th><th class="num">Năm ' + (Y - 1) + '</th><th class="num">Năm ' + (Y - 2) + '</th>',
        '<tr><td>R: Tổng thu hoạt động (triệu đồng)</td>' + [0, 1, 2].map(i => '<td class="num ro">' + ro(sh.R[i]) + '</td>').join('') + '</tr>' +
        '<tr><td>R1: Thu từ KHCN và ĐMST (triệu đồng)</td>' + [0, 1, 2].map(i => '<td class="num ro">' + ro(sh.R1[i]) + '</td>').join('') + '</tr>') +
      tbl('<th>Giảng viên quy đổi</th><th class="num">GQĐ</th>', '<tr><td>Theo danh sách giảng viên trong Sheet (BANG_6C)</td><td class="num ro" data-v="gqd"></td></tr>') +
      '<div class="more">Người học theo lĩnh vực (Phòng Đào tạo): <b data-v="lvsum"></b></div>', { tools: '<span class="muted small">từ Google Sheet</span>', fixed: true }) : null;
    body.innerHTML = errHtml + syncBar() +
      blk('tt83.kpi', 'Kết quả ước tính', '<div class="stats c3" data-kpis></div>', { pad: true }) +
      '<div class="grid2">' +
      blk('tt83.sanpham', 'Sản phẩm KHCN năm ' + Y, tbl('<th>Nhóm</th><th>Nguồn</th><th class="num">Số lượng</th><th class="num">Hệ số</th><th class="num">Quy đổi</th>',
        prow('P1 Bài trong nước được công nhận', tH, '<span data-v="p1"></span>', 1, 'p1q') +
        prow('P2 Bài WoS/Scopus', tH, '<span data-v="p2"></span>', 2, 'p2q') +
        prow('P3 Giải pháp hữu ích', tT, '<span data-v="gp"></span>', 3, 'gpq') +
        prow('P3 Sách chuyên khảo', R.on ? tS : tM, cin('sach', '', 'Số sách chuyên khảo trong năm'), 3, 'sachq') +
        prow('P4 Bằng sáng chế', tT, '<span data-v="p4"></span>', 5, 'p4q') +
        '<tr class="tot"><td>Tổng P</td><td></td><td></td><td></td><td class="num" data-v="P"></td></tr>') +
        '<div class="more" data-v="pnote"></div>', R.on ? { tools: '<button class="btn sm" data-p9>' + icon('up') + 'Ghi số P9 lên Sheet</button>' } : {}) +
      (phongkhac || blk('tt83.phongkhac', 'Số liệu xin phòng khác', '<div class="more">Giảng viên quy đổi GQĐ (Phòng Tổ chức cán bộ)</div>' +
        tbl('<th>Trình độ / chức danh</th><th class="num">Hệ số</th><th class="num">Số người</th>',
          GV.map(g => '<tr><td>' + g[1] + '</td><td class="num">× ' + String(g[2]).replace('.', ',') + '</td><td class="num">' + cin(g[0], '', 'Số ' + g[1].toLowerCase()) + '</td></tr>').join('') +
          '<tr><td><b>Hoặc nhập thẳng GQĐ</b> (nếu phòng đã tính sẵn)</td><td></td><td class="num">' + cin('gQD', '', 'GQĐ do phòng Tổ chức cán bộ tính sẵn') + '</td></tr>' +
          '<tr class="tot"><td>GQĐ dùng để tính</td><td></td><td class="num" data-v="gqd"></td></tr>') +
        '<div class="more">Thu hoạt động R và thu KHCN, ĐMST R1, 3 năm, đơn vị đồng (Phòng Tài chính – Kế toán)</div>' +
        tbl('<th></th><th class="num">Năm ' + Y + '</th><th class="num">Năm ' + (Y - 1) + '</th><th class="num">Năm ' + (Y - 2) + '</th>',
          '<tr><td>R: Tổng thu hoạt động</td>' + [0, 1, 2].map(i => '<td class="num">' + cin('r' + i, 'w', 'R năm ' + (Y - i)) + '</td>').join('') + '</tr>' +
          '<tr><td>R1: Thu từ KHCN và ĐMST</td>' + [0, 1, 2].map(i => '<td class="num">' + cin('k' + i, 'w', 'R1 năm ' + (Y - i)) + '</td>').join('') + '</tr>') +
        '<div class="more">Người học theo lĩnh vực (Phòng Đào tạo): <b data-v="lvsum"></b></div>', { tools: '<span class="muted small">tự lưu trên máy</span>', fixed: true })) +
      '</div>' +
      blk('tt83.nguoihoc', 'Người học theo lĩnh vực (Phòng Đào tạo), để tính hệ số KLV',
        '<div class="more">Chỉ điền các lĩnh vực trường có đào tạo. M = SV chính quy × 1 + SV kết hợp × 0,8 + SV từ xa × 0,5 + học viên cao học × 1,5 + NCS × 2. KLV (kinh phí) dùng cho 6.1, KLV (công bố) dùng cho 6.2.2.</div>' +
        tbl('<th>Lĩnh vực</th>' + COLS.map(c => '<th class="num">' + c + '</th>').join('') + '<th class="num">M</th><th class="num">Hệ số KTC</th><th class="num">Hệ số KBB</th>',
          LV.map((l, i) => '<tr><td>' + esc(l[0]) + '</td>' + [0, 1, 2, 3, 4].map(c => '<td class="num">' + cin('m' + i + '_' + c, '', COLS[c] + ', ' + l[0]) + '</td>').join('') + '<td class="num" data-v="m' + i + '"></td><td class="num">' + nf(l[1], 1) + '</td><td class="num">' + nf(l[2], 1) + '</td></tr>').join('') +
          '<tr class="tot"><td>Tổng N</td><td colspan="5"></td><td class="num" data-v="N"></td><td class="num" data-v="ktc"></td><td class="num" data-v="kbb"></td></tr>'), { def: true, fixed: true }) +
      blk('tt83.ds', 'Danh sách bài được tính năm ' + Y, tbl('<th>Mã HEMIS</th><th class="wt">Bài báo</th><th>Được tính vào</th><th>Ghi chú</th>',
        L.length ? L.slice(0, MAXR).map(row).join('') : '<tr><td colspan="4">' + empty('check', 'Không có bài nào trong mục này', '') + '</td></tr>') +
        (L.length > MAXR ? '<div class="more">Đang hiện ' + MAXR + '/' + L.length + ' bài. Bấm Excel ở góc bảng để lấy đủ.</div>' : ''),
        { def: true, headHtml: tabsHtml([['all', 'Tất cả (' + R.rows.length + ')'], ['P1', 'P1 (' + cnt('P1') + ')'], ['P2', 'P2 (' + cnt('P2') + ')'], ['no', 'Không tính (' + cnt('no') + ')']], tab) });
    foot.innerHTML = '<span data-v="foot"></span><div class="sp"></div><button class="btn pri" data-csv>' + icon('dl') + 'Tải Excel</button>';
    paint(R);
  }
};
export default scr;

const fail = (x, quiet) => { if (x.code === 'noext' && !quiet) guide(); err = x.message; toast(x.message, 'err'); scr.render(); };
async function reload() {
  err = '';
  try { await loadHemis(); toast('Đã lấy lại danh sách bài trên HEMIS'); } catch (x) { fail(x); }
}

/* ---- Xuat Excel (day du; so de dang so) ---- */
const KQ = (v, thr, ap) => v == null ? 'Thiếu số liệu' : !ap ? 'Không áp dụng' : v >= thr ? 'Đạt' : 'Chưa đạt';
const GLN = { all: 'Tất cả', P1: 'P1', P2: 'P2', no: 'Không tính' };
const shKpi = R => ({ name: 'Chỉ số', head: 1, rows: [['Chỉ số', 'Yêu cầu (≥)', 'Thực tế', 'Đơn vị', 'Kết quả'],
  ['6.1 Tỷ trọng thu KHCN và ĐMST (trung bình 3 năm × KLV kinh phí)', R.coTS ? 5 : '', R.T61 == null ? '' : R.T61 * 100, '%', KQ(R.T61, 0.05, R.coTS)],
  ['6.2.1 Sản phẩm KHCN quy đổi / giảng viên quy đổi', R.thr621, R.T621 == null ? '' : R.T621, 'tỷ số', KQ(R.T621, R.thr621, true)],
  ['6.2.2 Bài WoS/Scopus × KLV công bố / giảng viên quy đổi', R.coTS ? 0.3 : '', R.T622 == null ? '' : R.T622, 'tỷ số', KQ(R.T622, 0.3, R.coTS)],
  ['GQĐ (giảng viên quy đổi)', '', R.GQD || '', 'người', ''], ['KLV kinh phí', '', R.KTC, 'hệ số', ''], ['KLV công bố', '', R.KBB, 'hệ số', '']] });
const shSp = R => ({ name: 'Sản phẩm', head: 1, totals: [6], rows: [['Nhóm sản phẩm năm ' + R.Y, 'Số lượng', 'Hệ số', 'Quy đổi'],
  ['P1 Bài trong nước được công nhận', R.p1, 1, R.p1], ['P2 Bài WoS/Scopus', R.p2, 2, 2 * R.p2], ['P3 Giải pháp hữu ích (HEMIS)', R.gp, 3, 3 * R.gp], ['P3 Sách chuyên khảo (nhập tay)', R.sach, 3, 3 * R.sach], ['P4 Bằng sáng chế (HEMIS)', R.p4, 5, 5 * R.p4], ['Tổng P', '', '', R.P]] });
const shDs = (R, g) => ({ name: GLN[g] === 'Tất cả' ? 'Danh sách bài' : 'Bài ' + GLN[g], head: 1, freezeCols: 1, rows: [['Mã HEMIS', 'Tên bài báo', 'Tạp chí', 'Được tính vào', 'Ghi chú']]
  .concat(R.rows.filter(r => g === 'all' || r.g === g).map(r => [r.x.mA_BAI_BAO, r.x.teN_BAI_BAO, r.x.teN_TAP_CHI, GL[r.g], r.dmName ? 'Tên tạp chí nên sửa thành: ' + r.dmName : r.nodate ? 'Chưa có ngày công bố, tạm tính theo HĐGSNN' : ''])) });
const withR = fn => { if (!D.hemis) { toast('Chưa có dữ liệu HEMIS để tải.', 'err'); return; } fn(compute()); };
const xKpi = () => withR(R => downloadXlsx('Chỉ số TT 83 năm ' + R.Y, shKpi(R)));
const xSp = () => withR(R => downloadXlsx('Sản phẩm KHCN năm ' + R.Y, shSp(R)));
const xDs = g => withR(R => downloadXlsx('Bài được tính TT 83 năm ' + R.Y + ' ' + GLN[g], shDs(R, g)));
const xAll = () => withR(R => downloadXlsx('Thống kê chỉ số TT 83 năm ' + R.Y, [shKpi(R), shSp(R), shDs(R, 'all')]));
