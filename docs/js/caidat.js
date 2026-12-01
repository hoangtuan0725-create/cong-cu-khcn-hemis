// Màn "Cài đặt": các tuỳ chọn dùng chung, lưu trên máy (không hiện trên màn làm việc).
import { esc } from './core.js';
import { screenHtml, icon, toast, copy, $ } from './ui.js';
import { pref, setPref } from './store.js';
import { emit } from './data.js';
import { URL_RE, sheetUrl, setSheetUrl, who, setWho, ping } from './dongbo.js';
import { drawer } from './ui.js';
import { getAll } from './data.js';
import * as B from './bridge.js';

/* [khoa, nhom, ten, giai thich, mac dinh] */
const OPTS = [
  ['chiDuyet', 'Đẩy lên HEMIS', 'Chỉ đẩy bài đã phê duyệt trên KHCN', 'Bỏ tick để đẩy cả bài chưa duyệt, cần sửa', true],
  ['coTS', 'Chỉ số TT 83', 'Trường có đào tạo tiến sĩ', 'Ngưỡng 6.2.1 là 0,6 (không có thì 0,3); áp dụng 6.1 và 6.2.2', true],
  ['kyYeu', 'Chỉ số TT 83', 'Tính kỷ yếu ISI/Scopus là bài WoS/Scopus', 'Chỉ đổi số ước tính trên công cụ, không đổi gì trên HEMIS', true]
];
export const setting = k => pref('cd.' + k, OPTS.find(o => o[0] === k)[4]);

let root;
const scr = {
  id: 'caidat', title: 'Cài đặt', icon: 'settings', group: 3, on: ['dongbo'],
  init(el) {
    root = el;
    el.innerHTML = screenHtml({ title: 'Cài đặt' });
    $('[data-sub]', el).textContent = 'Tuỳ chọn lưu trên máy này; số liệu nhập tay dùng chung qua Google Sheet';
    el.addEventListener('change', e => {
      const c = e.target.closest('[data-cd]'); if (c) { setPref('cd.' + c.dataset.cd, c.checked); emit('settings'); return; }
      const w = e.target.closest('[data-db-ten]'); if (w) { setWho(w.value.trim()); toast('Đã lưu tên'); emit('dongbo'); }
    });
    el.addEventListener('click', async e => {
      if (e.target.closest('[data-db-copy]')) { try { const t = await (await fetch('Mã gắn vào Google Sheet.txt', { cache: 'no-cache' })).text(); copy(t, 'Đã sao chép mã, dán vào Apps Script'); } catch (x) { toast('Không tải được mã. Thử F5 rồi bấm lại.', 'err'); } return; }
      if (e.target.closest('[data-db-save]')) { await saveUrl(); return; }
      if (e.target.closest('[data-db-share]')) { copy(sheetUrl(), 'Đã sao chép đường link. Đồng nghiệp dán vào Cài đặt → Đồng bộ chung trên máy họ.'); return; }
      if (e.target.closest('[data-db-off]')) { setSheetUrl(''); setPref('dongbo.sheet', null); scr.render(); }
      if (e.target.closest('[data-sach]')) { thuSach(e.target.closest('[data-sach]')); return; }
      if (e.target.closest('[data-ttkhcn]')) { thuBang(e.target.closest('[data-ttkhcn]')); return; }
    });
  },
  render() {
    const sh = pref('dongbo.sheet', null), on = URL_RE.test(sheetUrl());
    const st = on ? '<div class="note ok">' + icon('check') + '<div>Đã nối' + (sh ? ' với <a href="' + esc(sh.url) + '" target="_blank" rel="noopener">' + esc(sh.ten) + '</a>' : '') + '. Số liệu TT 83 nhập tay và danh sách đề tài nhập tay dùng chung cho mọi máy đã nối.</div></div>'
      : '<div class="note">' + icon('info') + '<div>Chưa nối. Số liệu nhập tay đang chỉ lưu trên máy này.</div></div>';
    /* Tuan yeu cau 02/12: de link Google Sheet ngay day cho moi nguoi de tim; link Sheet lay tu chinh Sheet khi noi (khong ghi vao kho) */
    const mo = on && sh ? '<div class="row" style="display:flex;gap:8px;flex-wrap:wrap;margin:0 0 8px"><a class="btn pri" href="' + esc(sh.url) + '" target="_blank" rel="noopener">' + icon('sheet') + 'Mở Google Sheet dùng chung</a><button class="btn" data-db-share>' + icon('copy') + 'Sao chép đường link để gửi đồng nghiệp</button></div>' : '';
    const dongbo = '<section class="card"><div class="card-h"><b>Đồng bộ chung (Google Sheet)</b></div><div class="card-b setgrp">' + st + mo +
      '<label class="fld"><span><b>Đường link của Sheet</b> <span class="muted small">(dạng https://script.google.com/macros/s/…/exec, xin người quản lý công cụ)</span></span>' +
      '<span class="row"><input class="inp" data-db-url value="' + esc(sheetUrl()) + '" placeholder="https://script.google.com/macros/s/…/exec" autocomplete="off" spellcheck="false"><button class="btn pri" data-db-save>Lưu và thử</button>' + (on ? '<button class="btn" data-db-off>Ngắt</button>' : '') + '</span></label>' +
      '<label class="fld"><span><b>Tên của anh/chị</b> <span class="muted small">(ghi kèm mỗi lần cập nhật, các máy khác thấy)</span></span><input class="inp" data-db-ten value="' + esc(who()) + '" placeholder="Ví dụ: Nguyễn Hoàng Tuấn" autocomplete="name"></label>' +
      '<details class="howto"><summary>Cách lấy đường link (chủ Google Sheet làm một lần)</summary><ol>' +
      '<li>Mở Google Sheet dùng chung, chọn menu <b>Extensions</b> → <b>Apps Script</b>.</li>' +
      '<li>Xoá hết chữ có sẵn trong ô soạn mã. Bấm <button class="btn sm" data-db-copy>' + icon('copy') + 'Sao chép mã</button> rồi dán vào (Ctrl+V), bấm biểu tượng <b>Save</b>.</li>' +
      '<li>Bấm <b>Deploy</b> → <b>New deployment</b> → bánh răng cạnh “Select type” → <b>Web app</b>. Chọn <b>Execute as: Me</b>, <b>Who has access: Anyone</b> → <b>Deploy</b>.</li>' +
      '<li>Google hỏi quyền: <b>Authorize access</b> → chọn tài khoản → nếu hiện “Google hasn’t verified this app” bấm <b>Advanced</b> → <b>Go to … (unsafe)</b> → <b>Allow</b>. (Mã chỉ chạy trong Sheet của anh/chị.)</li>' +
      '<li>Sao chép <b>Web app URL</b>, dán vào ô “Đường link của Sheet” ở trên, bấm <b>Lưu và thử</b>.</li>' +
      '<li>Gửi link cho đồng nghiệp qua kênh nội bộ; mỗi máy dán một lần. <b>Không đăng công khai</b>: ai có link là sửa được số liệu.</li></ol></details>' +
      '</div></section>';
    const groups = [...new Set(OPTS.map(o => o[1]))];
    /* TAM THOI: doc thu phan he Sach de biet ten bang, ten truong (go sau khi xong) */
    const kt = '<section class="card"><div class="card-h"><b>Đọc thử phân hệ Sách HEMIS (tạm)</b></div><div class="card-b setgrp"><p class="muted small" style="margin:0 0 8px">Chỉ đọc. Cần đăng nhập HEMIS trên Chrome.</p><button class="btn" data-sach>' + icon('search') + 'Đọc thử phân hệ Sách</button> <button class="btn" data-ttkhcn>' + icon('search') + 'Đọc thử 1 bằng trên KHCN</button></div></section>';
    $('[data-body]', root).innerHTML = '<div class="setlist">' + dongbo + groups.map(g => '<section class="card"><div class="card-h"><b>' + esc(g) + '</b></div><div class="card-b setgrp">' +
      OPTS.filter(o => o[1] === g).map(([k, , t, h]) => '<label class="setrow"><input type="checkbox" data-cd="' + k + '"' + (setting(k) ? ' checked' : '') + '><span><b>' + esc(t) + '</b><span class="muted small">' + esc(h) + '</span></span></label>').join('') +
      '</div></section>').join('') + kt + '</div>';
  }
};
export default scr;

/* TAM THOI: tim ten bang sach tren HEMIS (trang nckh/khch-sach-xuat-ban), xem 2 cuon dau va ten cac truong */
let lastSach = '';
document.addEventListener('click', e => { if (e.target.closest('[data-sach-copy]')) copy(lastSach, 'Đã sao chép, dán gửi Claude'); });
async function thuSach(btn) {
  btn.disabled = true; const old = btn.innerHTML; btn.innerHTML = icon('refresh') + 'Đang đọc…';
  const out = [];
  try {
    for (const ent of ['KHCH_SACH_XUAT_BAN', 'KHCN_SACH_XUAT_BAN', 'KHCN_SACH', 'KHCN_SACH_DA_XUAT_BAN']) {
      try { const L = await getAll(ent); out.push(ent + ': ĐỌC ĐƯỢC ' + L.length + ' bản ghi'); if (L.length) { out.push('Các trường: ' + Object.keys(L[0]).join(', ')); L.slice(0, 2).forEach((x, i) => out.push('Cuốn ' + (i + 1) + ': ' + JSON.stringify(x))); } break; }
      catch (x) { out.push(ent + ': ' + x.message); }
    }
    lastSach = 'Đọc thử phân hệ Sách HEMIS\n' + out.join('\n');
    drawer({ title: 'Kết quả đọc thử phân hệ Sách', wide: true, body: '<p>Bấm <b>Sao chép kết quả</b> rồi dán gửi Claude.</p><p><button class="btn pri" data-sach-copy>' + icon('copy') + 'Sao chép kết quả</button></p><pre class="small" style="white-space:pre-wrap;word-break:break-all">' + esc(lastSach) + '</pre>' });
  } finally { btn.disabled = false; btn.innerHTML = old; }
}

/* TAM THOI: xem trang danh sach va trang chi tiet that cua mot bang (Hoat dong khac, loai 4) tren KHCN de sua cach doc so bang */
async function thuBang(btn) {
  btn.disabled = true; const old = btn.innerHTML; btn.innerHTML = icon('refresh') + 'Đang đọc…';
  const out = [], clean = el => { const c = el.cloneNode(true); c.querySelectorAll('script,style').forEach(x => x.remove()); return c; };
  try {
    for (const lo of [4, 6]) {
      const doc = await B.khcn('/KhoaHocKhac/ToanBoKhoaHocKhac?page=1&currentFilter=&loai=' + lo + '&from=&target=&iprivate=false&tt=0&chutri=&diachi=null&khoa=&nopoint=null');
      const trs = [...doc.querySelectorAll('table tr')], head = trs[0], row = trs.find(t => /Show\w*\(\s*'?\d+/.test(t.outerHTML));
      out.push('=== Loại ' + lo + ': tiêu đề bảng: ' + (head ? [...head.children].map(c => c.textContent.trim()).join(' | ') : '(không có)'));
      if (!row) { out.push('Không thấy dòng có mã bản ghi. HTML dòng 2: ' + (trs[1] ? trs[1].outerHTML.slice(0, 800) : '')); continue; }
      out.push('Dòng đầu: ' + [...row.children].map(c => c.textContent.trim().replace(/\s+/g, ' ')).join(' | '));
      const id = row.outerHTML.match(/Show\w*\(\s*'?(\d+)/)[1];
      const det = await B.khcn('/KhoaHocKhac/DetailsKhoaHocKhac', { id }), body = clean(det.body || det.documentElement);
      out.push('Chi tiết (chữ): ' + body.textContent.replace(/\s+/g, ' ').trim().slice(0, 1500));
      out.push('Chi tiết (HTML): ' + body.innerHTML.replace(/\s+/g, ' ').slice(0, 3000));
    }
    lastSach = 'Đọc thử bằng trên KHCN\n' + out.join('\n');
    drawer({ title: 'Kết quả đọc thử bằng trên KHCN', wide: true, body: '<p>Bấm <b>Sao chép kết quả</b> rồi dán gửi Claude.</p><p><button class="btn pri" data-sach-copy>' + icon('copy') + 'Sao chép kết quả</button></p><pre class="small" style="white-space:pre-wrap;word-break:break-all">' + esc(lastSach) + '</pre>' });
  } catch (x) { toast(x.message, 'err'); } finally { btn.disabled = false; btn.innerHTML = old; }
}

async function saveUrl() {
  const u = ($('[data-db-url]', root).value || '').trim();
  if (!URL_RE.test(u)) { toast('Link chưa đúng dạng https://script.google.com/macros/s/…/exec', 'err'); return; }
  const old = sheetUrl(); setPref('dongbo.url', u);
  try { const j = await ping(); setPref('dongbo.sheet', { ten: j.ten, url: j.url }); setSheetUrl(u); toast('Đã nối với “' + j.ten + '”'); }
  catch (x) { setPref('dongbo.url', old); toast(x.message, 'err'); }
  scr.render();
}
