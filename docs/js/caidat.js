// Màn "Cài đặt": các tuỳ chọn dùng chung, lưu trên máy (không hiện trên màn làm việc).
import { esc } from './core.js';
import { screenHtml, icon, toast, copy, $ } from './ui.js';
import { pref, setPref } from './store.js';
import { emit } from './data.js';
import { URL_RE, sheetUrl, setSheetUrl, who, setWho, ping } from './dongbo.js';
import { drawer } from './ui.js';
import * as B from './bridge.js';
import { DV } from './core.js';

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
      if (e.target.closest('[data-db-off]')) { setSheetUrl(''); setPref('dongbo.sheet', null); scr.render(); }
      if (e.target.closest('[data-do-ma]')) { doMa(e.target.closest('[data-do-ma]')); return; }
    });
  },
  render() {
    const sh = pref('dongbo.sheet', null), on = URL_RE.test(sheetUrl());
    const st = on ? '<div class="note ok">' + icon('check') + '<div>Đã nối' + (sh ? ' với <a href="' + esc(sh.url) + '" target="_blank" rel="noopener">' + esc(sh.ten) + '</a>' : '') + '. Số liệu TT 83 nhập tay và danh sách đề tài nhập tay dùng chung cho mọi máy đã nối.</div></div>'
      : '<div class="note">' + icon('info') + '<div>Chưa nối. Số liệu nhập tay đang chỉ lưu trên máy này.</div></div>';
    const dongbo = '<section class="card"><div class="card-h"><b>Đồng bộ chung (Google Sheet)</b></div><div class="card-b setgrp">' + st +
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
    const kt = '<section class="card"><div class="card-h"><b>Kiểm tra HEMIS (làm một lần)</b></div><div class="card-b setgrp"><p class="muted small" style="margin:0 0 8px">Dò mã các ô trên Bàn làm việc HEMIS để công cụ đặt số đếm của mình cạnh số HEMIS. Chỉ đọc, không ghi gì lên HEMIS. Cần đăng nhập HEMIS trên Chrome.</p><button class="btn" data-do-ma>' + icon('search') + 'Dò mã Bàn làm việc HEMIS</button></div></section>';
    $('[data-body]', root).innerHTML = '<div class="setlist">' + dongbo + groups.map(g => '<section class="card"><div class="card-h"><b>' + esc(g) + '</b></div><div class="card-b setgrp">' +
      OPTS.filter(o => o[1] === g).map(([k, , t, h]) => '<label class="setrow"><input type="checkbox" data-cd="' + k + '"' + (setting(k) ? ' checked' : '') + '><span><b>' + esc(t) + '</b><span class="muted small">' + esc(h) + '</span></span></label>').join('') +
      '</div></section>').join('') + kt + '</div>';
  }
};
export default scr;

/* Do ma o Ban lam viec HEMIS: getDataDashboard/{ma}/{don vi}/2034/{ngay}. Thu vai dang duong dan, dang ngay voi ma 13 (tai san tri tue, da biet), roi do ma 1-30 */
let lastDo = '';
document.addEventListener('click', e => { if (e.target.closest('[data-do-copy]')) copy(lastDo, 'Đã sao chép kết quả, dán gửi Claude'); });
async function doMa(btn) {
  btn.disabled = true; const old = btn.innerHTML; const say = t => { btn.innerHTML = icon('refresh') + t; };
  const d = new Date(), p2 = n => String(n).padStart(2, '0'), iso = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const bases = ['/gwdev/nckh/v5/KHCN_DOT_BAO_CAO/getDataDashboard/'];
  /* HEMIS ghi ngay kieu Date.toDateString(): "Wed Dec 02 2026" (Tuan lay tu F12 ngay 02/12/2026) */
  const days = [d.toDateString()];
  const get = async u => { try { return { ok: true, j: await B.hemis('GET', u) }; } catch (x) { return { ok: false, e: x.message }; } };
  const tried = [];
  try {
    let pick = null;
    for (const b of bases) { for (const dd of days) { say('Đang thử đường dẫn…'); const u = b + '13/' + DV + '/2034/' + dd, r = await get(u); tried.push(u.replace(DV, '<đơn vị>') + ' → ' + (r.ok ? 'được' : r.e)); if (r.ok) { pick = [b, dd]; break; } } if (pick) break; }
    const rows = [];
    /* trang Ban lam viec goi cac ma 1, 2, 11, 12, 13, 14, 15 */
    if (pick) for (const c of [1, 2, 11, 12, 13, 14, 15]) { say('Đang đọc mã ' + c + '…'); const r = await get(pick[0] + c + '/' + DV + '/2034/' + pick[1]); rows.push([c, r.ok ? JSON.stringify(r.j).slice(0, 1500) : 'lỗi: ' + r.e]); }
    lastDo = 'Dò mã Bàn làm việc HEMIS ' + iso + '\n' + tried.join('\n') + '\n' + rows.map(r => 'Mã ' + r[0] + ': ' + r[1]).join('\n');
    drawer({ title: 'Kết quả dò mã Bàn làm việc', wide: true,
      body: (pick ? '<p>Đã tìm được cách đọc Bàn làm việc. Bấm <b>Sao chép kết quả</b> rồi dán gửi Claude, kèm một ảnh chụp trang Bàn làm việc HEMIS (thấy rõ tên các ô và con số).</p>' : '<p>Chưa đọc được Bàn làm việc bằng các đường dẫn đã thử. Bấm <b>Sao chép kết quả</b> gửi Claude để xem tiếp.</p>') +
        '<p><button class="btn pri" data-do-copy>' + icon('copy') + 'Sao chép kết quả</button></p>' +
        '<div class="tw"><table class="tbl"><thead><tr><th>Mã</th><th>HEMIS trả về (rút gọn)</th></tr></thead><tbody>' + (rows.length ? rows : tried.map((t, i) => ['thử ' + (i + 1), t])).map(r => '<tr><td class="nowrap">' + r[0] + '</td><td class="small" style="word-break:break-all">' + esc(r[1]) + '</td></tr>').join('') + '</tbody></table></div>' });
  } finally { btn.disabled = false; btn.innerHTML = old; }
}

async function saveUrl() {
  const u = ($('[data-db-url]', root).value || '').trim();
  if (!URL_RE.test(u)) { toast('Link chưa đúng dạng https://script.google.com/macros/s/…/exec', 'err'); return; }
  const old = sheetUrl(); setPref('dongbo.url', u);
  try { const j = await ping(); setPref('dongbo.sheet', { ten: j.ten, url: j.url }); setSheetUrl(u); toast('Đã nối với “' + j.ten + '”'); }
  catch (x) { setPref('dongbo.url', old); toast(x.message, 'err'); }
  scr.render();
}
