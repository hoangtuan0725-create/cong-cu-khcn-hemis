// Mục "Quét dữ liệu" (Mẫu 18, duyệt 01/12/2026): quét KHCN và HEMIS một lần cho năm báo cáo, xem mọi thứ trong nháy mắt:
// % đã lên HEMIS từng loại, theo năm, chỉ số TT 83 rút gọn, việc cần làm (bấm là tới đúng chỗ).
import { esc, norm, MAP, nf, fmtTime } from './core.js';
import { icon, pill, screenHtml, blk, regBlk, toast, $ } from './ui.js';
import { pref, setPref } from './store.js';
import { D, scan, loadHemis, loadNv, loadDash } from './data.js';
import { setting } from './caidat.js';
import * as DB from './dongbo.js';
import { guide } from './huongdan.js';
import { KINDS, initKinds } from './day.js';
import { check } from './quet.js';
import * as T83 from './tt83.js';

const CY = new Date().getFullYear();
let root, yr = +pref('tq.year', CY), errs = [], going = false;
const kind = id => KINDS.find(k => k.id === id);

/* tu 90% xanh la, 70-89% xanh duong, duoi 70% cam (Tuan duyet 01/12) */
const tone = p => p >= 90 ? 'ok' : p >= 70 ? 'pri' : 'warn';
const pct = (on, total) => total ? Math.round(on / total * 100) : null;

/* Bai bao nam y: bai KHCN (da duyet neu Cai dat yeu cau) co tren HEMIS / tong. Nguon: ban quet nam (D.scan) hoac du lieu thong ke (D.stats) */
const bbYear = y => {
  if (!D.hemis) return null;
  const cover = S => S && +S.f.slice(0, 4) <= y && +S.t.slice(0, 4) >= y;
  const src = cover(D.scan) ? D.scan.recs.map(r => ({ t: r.t, l: r.l, y: r.y, ap: r.ap })) : cover(D.stats) ? D.stats.arts.map(a => ({ t: a.t, l: a.l, y: a.y, ap: a.st === 'Đã phê duyệt' })) : null;
  if (!src) return null;
  const H = new Set(D.hemis.list.map(x => norm(x.teN_BAI_BAO))), need = setting('chiDuyet'), seen = new Set();
  let on = 0, total = 0;
  src.forEach(r => { const k = norm(r.t); if (r.y !== y || !MAP(r.l) || seen.has(k) || (need && !r.ap)) return; seen.add(k); total++; if (H.has(k)) on++; });
  return { on, total };
};
const kStat = (id, y) => { const k = kind(id); return k && k.year === y ? k.stat() : null; };

const statCard = (title, ic, s, unit, note) => {
  /* da quet nhung chua doi chieu duoc (vd KHCN chua doc ra so bang) ma HEMIS da co: hien so tren HEMIS */
  if (s && !s.total && s.hemis) return '<div class="card stat c-pri"><div class="k">' + icon(ic) + title + '</div><div class="v">' + s.hemis.toLocaleString('vi-VN') + '</div><div class="h">' + unit + ' đang có trên HEMIS · chưa đối chiếu được với KHCN</div></div>';
  if (!s || !s.total) return '<div class="card stat"><div class="k">' + icon(ic) + title + '</div><div class="v muted">—</div><div class="h">' + (s ? 'Đã quét, chưa có mục hợp lệ trong năm (xem Đẩy HEMIS)' : note) + '</div></div>';
  const p = pct(s.on, s.total), t = tone(p);
  return '<div class="card stat c-' + t + '"><div class="k">' + icon(ic) + title + '</div><div class="v">' + p + '%</div><div class="meter" style="margin:6px 0 0"><span class="' + t + '" style="width:' + p + '%"></span></div><div class="h">' + s.on.toLocaleString('vi-VN') + ' / ' + s.total.toLocaleString('vi-VN') + ' ' + unit + '</div></div>';
};
const cellPct = s => {
  if (!s || !s.total) return '<td><span class="muted" title="Chưa quét năm này">—</span></td>';
  const p = pct(s.on, s.total), t = tone(p);
  return '<td><div style="display:flex;justify-content:space-between;gap:8px"><span><b>' + s.on.toLocaleString('vi-VN') + '</b> / ' + s.total.toLocaleString('vi-VN') + '</span><span class="small t-' + t + '"><b>' + p + '%</b></span></div><div class="meter" style="margin:4px 0 0;height:6px"><span class="' + t + '" style="width:' + p + '%"></span></div></td>';
};
const todo = (k, text, act, go) => '<li>' + pill(k, '', k === 'err' ? 'alert' : 'info') + '<span>' + text + '</span><button class="lnk" data-go="' + esc(go) + '">' + act + icon('right') + '</button></li>';

const html = () => screenHtml({
  title: 'Quét dữ liệu', foot: false,
  acts: '<label class="sel">Năm báo cáo <select data-tq-yr aria-label="Năm báo cáo">' + [CY + 1, CY, CY - 1, CY - 2].map(y => '<option value="' + y + '">' + y + '</option>').join('') + '</select></label>' +
    '<button class="btn pri" data-tq-scan>' + icon('refresh') + '<span>Quét KHCN và HEMIS</span></button>'
});

const scr = {
  id: 'tongquan', title: 'Quét dữ liệu', icon: 'scan', busy: ['scan', 'hemis', 'nv', 'detai', 'tstt', 'stats'], on: ['scan', 'hemis', 'stats', 'detai', 'tstt', 'settings', 'dongbo', 'tt83', 'day'],
  init(el) {
    root = el; el.innerHTML = html();
    initKinds(); T83.boot();
    regBlk('tq.nam', { scr: 'tongquan', kind: 'info', title: 'Theo năm', render: () => scr.render() });
    regBlk('tq.tt83', { scr: 'tongquan', kind: 'info', title: 'Chỉ số TT 83', render: () => scr.render() });
    regBlk('tq.viec', { scr: 'tongquan', kind: 'info', title: 'Việc cần làm', render: () => scr.render() });
    regBlk('tq.doichieu', { scr: 'tongquan', kind: 'info', title: 'Đối chiếu Bàn làm việc HEMIS', render: () => scr.render() });
    const ys = $('[data-tq-yr]', el); ys.value = yr;
    ys.onchange = () => { yr = +ys.value; setPref('tq.year', yr); syncYears(); scr.render(); };
    el.addEventListener('click', e => {
      if (e.target.closest('[data-tq-scan]')) { run(); return; }
      const g = e.target.closest('[data-go]');
      if (g) { const [h, k, st] = g.dataset.go.split('|'); if (k) setPref('day.kind', k); if (st) setPref('day.step.' + k, +st); location.hash = h; }
    });
  },
  render() {
    const body = $('[data-body]', root), sub = $('[data-sub]', root), y = yr;
    $('[data-tq-yr]', root).value = y;
    $('[data-tq-scan]', root).disabled = going;
    sub.textContent = 'Tổng quan dữ liệu KHCN và HEMIS · năm báo cáo ' + y + ' (01/01 – 31/12)';
    const bb = bbYear(y), dt = kStat('detai', y), ts = kStat('tstt', y);
    const pend = KINDS.map(k => [k, k.badge() || 0]), nPend = pend.reduce((s, x) => s + x[1], 0);
    /* dong trang thai du lieu */
    const scanOk = D.scan && D.scan.f.slice(0, 4) === String(y);
    const st = [scanOk ? 'KHCN quét lúc ' + fmtTime(D.scan.at) : 'Chưa quét KHCN năm ' + y, D.hemis ? 'HEMIS lấy lúc ' + fmtTime(D.hemis.at) : 'chưa lấy HEMIS'];
    if (DB.connected()) st.push('Google Sheet đã nối');
    const bar = '<div class="syncbar' + (scanOk && D.hemis ? '' : ' off') + '">' + icon(scanOk && D.hemis ? 'check' : 'info') + '<span>' + esc(st.join(' · ')) + (scanOk && D.hemis ? '' : '. Bấm “Quét KHCN và HEMIS” để có số mới nhất.') + '</span></div>';
    const errHtml = errs.length ? '<div class="note err" role="alert">' + icon('alert') + '<div>' + errs.map(esc).join('<br>') + '</div></div>' : '';
    const cards = '<div class="stats">' + statCard('Bài báo đã lên HEMIS', 'up', bb, 'bài' + (setting('chiDuyet') ? ' đã duyệt' : '') + ' trên KHCN', 'Chưa quét bài báo năm ' + y) +
      statCard('Đề tài đã lên HEMIS', 'check', dt, 'đề tài trong năm', 'Chưa quét đề tài năm ' + y) +
      statCard('Tài sản trí tuệ đã lên HEMIS', 'check', ts, 'bằng cấp năm ' + y, 'Chưa quét tài sản trí tuệ năm ' + y) +
      '<div class="card stat ' + (nPend ? 'c-err' : 'c-ok') + '"><div class="k">' + icon(nPend ? 'alert' : 'check') + 'Thay đổi chờ đẩy</div><div class="v">' + nPend + '</div><div class="h">' + pend.map(([k, n]) => esc(k.title.toLowerCase()) + ' ' + n).join(' · ') + '</div></div></div>';
    /* theo nam */
    const yrs = [y, y - 1, y - 2];
    const nam = '<div class="tw"><table class="tbl"><thead><tr><th>Năm</th><th>Bài báo trên HEMIS / KHCN</th><th>Đề tài</th><th>Tài sản trí tuệ</th></tr></thead><tbody>' +
      yrs.map(n => '<tr><td><b>' + n + '</b></td>' + cellPct(bbYear(n)) + cellPct(kStat('detai', n)) + cellPct(kStat('tstt', n)) + '</tr>').join('') + '</tbody></table></div>' +
      '<div class="more">Bài báo: bài' + (setting('chiDuyet') ? ' đã duyệt' : '') + ' trên KHCN (năm khác năm đang quét lấy từ dữ liệu Thống kê KHCN). Đề tài, tài sản trí tuệ: chỉ có số cho năm đã quét.</div>';
    /* TT 83 rut gon */
    const R = T83.summary(), ok = (v, t, ap) => v == null ? pill('mut', 'Thiếu số liệu', 'info') : !ap ? pill('mut', 'Không áp dụng', 'info') : v >= t ? pill('ok', 'Đạt') : pill('err', 'Chưa đạt');
    const tt = R ? '<div class="tw"><table class="tbl"><thead><tr><th>Chỉ số (ước tính)</th><th class="num">Giá trị</th><th class="num">Yêu cầu</th><th></th></tr></thead><tbody>' +
      '<tr><td>6.1 Thu KHCN / tổng thu</td><td class="num"><b>' + (R.T61 == null ? '—' : nf(R.T61 * 100, 1) + '%') + '</b></td><td class="num muted">≥ 5%</td><td>' + ok(R.T61, 0.05, R.coTS) + '</td></tr>' +
      '<tr><td>6.2.1 Sản phẩm / GV quy đổi</td><td class="num"><b>' + (R.T621 == null ? '—' : nf(R.T621, 2)) + '</b></td><td class="num muted">≥ ' + String(R.thr621).replace('.', ',') + '</td><td>' + ok(R.T621, R.thr621, true) + '</td></tr>' +
      '<tr><td>6.2.2 WoS/Scopus / GV quy đổi</td><td class="num"><b>' + (R.T622 == null ? '—' : nf(R.T622, 2)) + '</b></td><td class="num muted">≥ 0,3</td><td>' + ok(R.T622, 0.3, R.coTS) + '</td></tr></tbody></table></div>' +
      '<div class="more">P1 ' + R.p1 + ' · P2 ' + R.p2 + ' · P3 ' + R.p3 + ' · P4 ' + R.p4 + (R.GQD ? ' · GQĐ ' + nf(R.GQD, 2) : '') + (R.on ? ' (Google Sheet)' : '') + '. <a href="#tt83">Xem chi tiết</a></div>'
      : '<div class="card-b muted">Cần lấy dữ liệu HEMIS để ước tính. <a href="#tt83">Mở Chỉ số TT 83</a></div>';
    /* viec can lam */
    const L = [];
    if (D.scan) { const C = check(D.scan.recs), must = C.filter(x => x.miss.length).length, near = C.filter(x => x.dmName).length;
      if (must) L.push(todo('err', '<b>' + must + ' bài thiếu thông tin bắt buộc</b>: sửa trên KHCN rồi quét lại', 'Xem bài', '#quet'));
      if (near) L.push(todo('warn', '<b>' + near + ' bài tên tạp chí gần đúng</b> danh mục Bộ KH&amp;CN: nên sửa tên trên KHCN', 'Xem bài', '#quet')); }
    if (nPend) L.push(todo('info', '<b>' + nPend + ' thay đổi chờ đẩy</b> lên HEMIS: ' + pend.filter(x => x[1]).map(([k, n]) => esc(k.title.toLowerCase()) + ' ' + n).join(', '), 'Đẩy HEMIS', '#day|' + (pend.find(x => x[1]) || [kind('baibao')])[0].id + '|3'));
    const bs = kind('baibao').stat();
    if (bs && bs.chua) L.push(todo('warn', '<b>' + bs.chua + ' bài chưa duyệt</b> trên KHCN' + (setting('chiDuyet') ? ': chưa đẩy được' : ''), 'Xem bài', '#day|baibao'));
    if (bs && bs.lone) L.push(todo('mut', '<b>' + bs.lone + ' bài chỉ có trên HEMIS</b>, không thấy trên KHCN', 'Xem bài', '#day|baibao'));
    if (bs && bs.trung) L.push(todo('warn', '<b>' + bs.trung + ' bài bị nhập trùng</b> trên HEMIS', 'Xem bài', '#day|baibao'));
    ['detai', 'tstt'].forEach(id => { const k = kind(id), c = k.year === y && k.checks ? k.checks() : null, e = c ? c.filter(x => x.is.some(i => i[0] === 'err')).length : 0;
      if (e) L.push(todo('err', '<b>' + e + ' ' + (id === 'detai' ? 'đề tài' : 'bằng') + ' có lỗi chặn</b> (thiếu mã, thiếu tên, chưa chọn cơ quan chủ quản…)', 'Kiểm tra', '#day|' + id + '|2')); });
    if (!DB.connected()) L.push(todo('mut', 'Chưa nối <b>Google Sheet dùng chung</b>: số liệu nhập tay chỉ lưu trên máy này', 'Cài đặt', '#caidat'));
    const viec = L.length ? '<ul class="todo">' + L.join('') + '</ul>' : '<div class="card-b muted">' + icon('check') + ' Không có việc gì tồn đọng.</div>';
    body.innerHTML = errHtml + bar + cards + '<div class="grid2">' + blk('tq.nam', 'Theo năm', nam) + blk('tq.tt83', 'Chỉ số TT 83 năm ' + T83.ttYear(), tt) + '</div>' +
      '<div class="grid2">' + blk('tq.viec', 'Việc cần làm', viec) + blk('tq.doichieu', 'Đối chiếu Bàn làm việc HEMIS', doiChieu()) + '</div>';
  }
};
export default scr;

/* Doi chieu: so cong cu doc duoc tu HEMIS (GetData, moi nam) canh so tren Ban lam viec HEMIS. Lech nghia la cong cu doc thieu/thua. */
const doiChieu = () => {
  const B = D.dash; if (!B) return '<div class="card-b muted">Chưa lấy số Bàn làm việc. Bấm “Quét KHCN và HEMIS”.</div>';
  const f = (c, re) => { const x = (B[c] || []).find(o => re.test(o.label)); return x ? x.val : null; };
  const lo = x => String(x.loaI_GIAI_PHAP || '').padStart(2, '0'), sc = D.hemis && D.hemis.sc, nv = D.nv && D.nv.list, H = D.hemis && D.hemis.list;
  const capN = c => nv ? nv.filter(x => x.phaN_CAP_NHIEM_VU === c).length : null;
  const tin = f(1, /trong nước/i), tqt = f(1, /quốc tế/i);
  const rows = [['Nhiệm vụ KHCN (đề tài)', nv ? nv.length : null, f(1, /nhiệm vụ/i)]]
    .concat(['01', '02', '03', '04', '05'].map((c, i) => ['· ' + ((B[2] || [])[i] || {}).label, capN(c), ((B[2] || [])[i] || {}).val, 1]).filter(r => r[2] != null))
    .concat([['Bài báo (trong nước + quốc tế)', H ? H.length : null, tin == null && tqt == null ? null : (tin || 0) + (tqt || 0)],
      ['Bằng sáng chế', sc ? sc.filter(x => lo(x) === '01').length : null, f(13, /^sáng chế/i)], ['Giải pháp hữu ích', sc ? sc.filter(x => lo(x) === '02').length : null, f(13, /giải pháp hữu ích/i)],
      ['Sách chuyên khảo', null, f(14, /chuyên khảo/i), 0, 'Công cụ chưa đọc phân hệ Sách']]);
  const m = (a, b, note) => a == null || b == null ? pill('mut', note || 'Chưa đủ số', '') : a === b ? pill('ok', 'Khớp') : pill('warn', 'Lệch ' + Math.abs(a - b));
  return '<div class="tw"><table class="tbl"><thead><tr><th>Toàn bộ dữ liệu của Trường</th><th class="num">Công cụ đọc</th><th class="num">Bàn làm việc</th><th>Khớp</th></tr></thead><tbody>' +
    rows.map(([t, a, b, sub, note]) => '<tr' + (sub ? ' class="muted"' : '') + '><td>' + esc(t) + '</td><td class="num">' + (a == null ? '—' : a.toLocaleString('vi-VN')) + '</td><td class="num">' + (b == null ? '—' : b.toLocaleString('vi-VN')) + '</td><td>' + m(a, b, note) + '</td></tr>').join('') + '</tbody></table></div>' +
    '<div class="more">Bàn làm việc đếm mọi năm. Lệch nghĩa là công cụ đọc thiếu hoặc thừa so với HEMIS' + (tin != null ? ' (Bàn làm việc: trong nước ' + tin + ', quốc tế ' + tqt + ')' : '') + '. Lấy lúc ' + fmtTime(B.at) + '.</div>';
};

/* Nam bao cao dung chung: doi nam o day thi cac man Day HEMIS, Chi so TT 83 cung theo */
const syncYears = () => { ['detai', 'tstt'].forEach(id => kind(id).setYear(yr)); T83.setYear(yr); };

async function run() {
  if (going) return; going = true; errs = []; scr.render();
  const step = async (name, fn) => { try { await fn(); } catch (x) { if (x.code === 'noext') guide(); errs.push(name + ': ' + x.message); } };
  syncYears();
  await step('Bài báo KHCN', () => scan(yr + '-01-01', yr + '-12-31'));
  await step('HEMIS (bài báo, tài sản trí tuệ)', () => loadHemis());
  await step('HEMIS (đề tài)', () => loadNv());
  await step('Đề tài KHCN', () => kind('detai').scan());
  await step('Tài sản trí tuệ KHCN', () => kind('tstt').scan());
  await step('Bàn làm việc HEMIS', () => loadDash());
  going = false;
  toast(errs.length ? 'Quét xong, có ' + errs.length + ' phần lỗi' : 'Đã quét xong KHCN và HEMIS năm ' + yr, errs.length ? 'err' : '');
  scr.render();
}
