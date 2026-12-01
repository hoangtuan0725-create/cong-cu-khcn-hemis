// Màn "Đẩy HEMIS" (tab Đẩy lên HEMIS): một chỗ cho mọi loại dữ liệu (Bài báo · Đề tài · Tài sản trí tuệ), theo 3 bước
// ① Quét dữ liệu (mục Quét dữ liệu) → ② Sửa bài thiếu / Kiểm tra → ③ Đẩy lên HEMIS (Mẫu 19, 20 duyệt 01/12/2026).
// Bài báo: bước ② là màn #quet. Đề tài, Tài sản trí tuệ: bước ② "Kiểm tra" liệt kê mục có cảnh báo, ngay trong màn này.
// Mỗi loại là một mô-đun: { id, title, on, busy, badge(), stat(), checks(), acts(), sub(), init(ctx), onClick(e), onChange(e), onInput(e), render(body), foot() }.
import { esc } from './core.js';
import { icon, pill, screenHtml, empty, toast, createBtn, steps, blk, $ } from './ui.js';
import { pref, setPref } from './store.js';
import { D, loadHemis, emit } from './data.js';
import { guide } from './huongdan.js';
import baibao from './baibao.js';
import detai from './detai.js';
import tstt from './tstt.js';

export const KINDS = [baibao, detai, tstt];
let root, err = '', tried = false;
const curKind = () => KINDS.find(k => k.id === pref('day.kind', 'baibao')) || baibao;
let cur = curKind();
const K = () => cur;

/* Hang nut chon loai, dung chung voi man #quet (buoc 2 cua Bai bao) */
export const kindSeg = (id, attr) => '<div class="seg kindseg" role="group" aria-label="Loại dữ liệu">' + KINDS.map(k => {
  const n = k.badge() || 0;
  return '<button ' + (attr || 'data-kind') + '="' + k.id + '" aria-pressed="' + (k.id === id) + '">' + esc(k.title) + (n ? ' · ' + n : '') + '</button>';
}).join('') + '</div>';

/* Buoc dang xem cua de tai, tai san tri tue: lan dau mo loai do trong phien, co loi chan (thieu ma, thieu ten...) thi o buoc 2, khong thi buoc 3;
   sau do giu nguyen den khi anh/chi bam buoc khac. Man Quet du lieu dat san buoc qua pref 'day.step.<loai>' (dung mot lan). */
const stepMem = {};
const stepOf = k => {
  if (k.id === 'baibao') return 3;
  const once = pref('day.step.' + k.id, 0); if (once) { setPref('day.step.' + k.id, 0); stepMem[k.id] = once; }
  if (!stepMem[k.id]) { const c = k.checks ? k.checks() : null; if (!c) return 3; stepMem[k.id] = c.some(x => x.is.some(i => i[0] === 'err')) ? 2 : 3; }
  return stepMem[k.id];
};

const ctx = {
  get root() { return root; },
  render: () => { if (root) scr.render(); emit('day'); },
  syncFoot: () => { if (stepOf(K()) !== 3) return; const f = $('[data-foot]', root); if (f) f.innerHTML = K().foot(); },
  reload: async () => { err = ''; try { await loadHemis(); toast('Đã lấy lại dữ liệu từ HEMIS'); } catch (x) { ctx.fail(x); } },
  fail: (x, quiet) => { if (x.code === 'noext' && !quiet) guide(); err = x.message; toast(x.message, 'err'); if (root) scr.render(); }
};
/* Khoi dong cac loai mot lan (man Quet du lieu can so lieu cua chung truoc khi mo man nay) */
let booted = false;
export const initKinds = () => { if (booted) return; booted = true; KINDS.forEach(k => k.init && k.init(ctx)); };

const checkBody = k => {
  const L = k.checks() || [], nErr = L.filter(x => x.is.some(i => i[0] === 'err')).length;
  const what = k.id === 'detai' ? 'Đề tài' : 'Bằng';
  return blk('day.kt.' + k.id, 'Cần xem trước khi đẩy (' + L.length + ')', '<div class="tw"><table class="tbl"><thead><tr><th class="wt">' + what + '</th><th>Vấn đề</th></tr></thead><tbody>' +
    (L.length ? L.slice(0, 500).map(x => '<tr><td class="t"><b>' + esc(x.t) + '</b><div class="muted">' + esc(x.sub) + '</div></td><td>' + x.is.map(([c, t]) => pill(c, t)).join(' ') + '</td></tr>').join('')
      : '<tr><td colspan="2">' + empty('check', 'Không có mục nào cần xem', 'Sang bước 3 để đẩy lên HEMIS.') + '</td></tr>') + '</tbody></table></div>' +
    '<div class="more">' + (nErr ? '<b>' + nErr + ' mục có lỗi đỏ</b> sẽ không tick được ở bước 3 cho đến khi sửa (trên KHCN, nhập tay, hoặc chọn cơ quan chủ quản ở bước 3). ' : '') + 'Mục chỉ có cảnh báo vàng vẫn đẩy được; nên xem lại trước.</div>', { fixed: true });
};
const checkFoot = k => {
  const L = k.checks() || [], nErr = L.filter(x => x.is.some(i => i[0] === 'err')).length;
  return (nErr ? '<span><b style="color:var(--err)">Còn ' + nErr + ' mục có lỗi.</b> <span class="muted">Sửa trên KHCN rồi Quét lại; mục “Cần chọn…” thì chọn ở bước 3.</span></span>' : '<span><b style="color:var(--ok)">' + icon('check') + ' Không còn lỗi chặn.</b> <span class="muted">' + L.length + ' mục có cảnh báo nên xem.</span></span>') +
    '<div class="sp"></div><button class="btn pri" data-step="3">Sang bước 3: Đẩy lên HEMIS' + icon('right') + '</button>';
};

const scr = {
  id: 'day', title: 'Đẩy HEMIS', icon: 'up', busy: ['hemis', 'detai', 'tstt'], on: ['scan', 'hemis', 'settings', 'detai', 'tstt'], alwaysRender: true,
  badge: () => { const n = KINDS.reduce((s, k) => s + (k.badge() || 0), 0); return n ? { n, label: n + ' thay đổi chờ chạy', info: true } : null; },
  init(el) {
    root = el; el.innerHTML = screenHtml({ title: 'Đẩy HEMIS', foot: true });
    initKinds();
    el.addEventListener('click', e => {
      const k = e.target.closest('[data-kind]'); if (k) { cur = KINDS.find(x => x.id === k.dataset.kind); setPref('day.kind', cur.id); err = ''; scr.render(); return; }
      const st = e.target.closest('[data-step]'); if (st) { stepMem[cur.id] = +st.dataset.step; scr.render(); return; }
      const g = e.target.closest('[data-goto]'); if (g) { location.hash = '#' + g.dataset.goto; return; }
      if (K().onClick) K().onClick(e);
    });
    el.addEventListener('change', e => { if (K().onChange) K().onChange(e); });
    el.addEventListener('input', e => { if (K().onInput) K().onInput(e); });
  },
  render() {
    if (!D.hemis && !tried && !D.busy.hemis) { tried = true; loadHemis().catch(x => ctx.fail(x, true)); }
    cur = curKind();
    const k = K(), step = stepOf(k);
    $('.acts', root).innerHTML = k.acts() + (step === 3 ? createBtn('day.' + k.id) : '');
    $('[data-sub]', root).textContent = k.sub();
    const body = $('[data-body]', root);
    const head = kindSeg(k.id) + steps(step, k.id === 'baibao' ? { go: ['#tongquan', '#quet', null] } : { names: ['Quét dữ liệu', 'Kiểm tra', 'Đẩy lên HEMIS'], go: ['#tongquan', 'step:2', 'step:3'] });
    if (step === 3) { k.render(body); body.insertAdjacentHTML('afterbegin', head); }
    else body.innerHTML = head + checkBody(k);
    if (err) body.insertAdjacentHTML('afterbegin', '<div class="note err" role="alert">' + icon('alert') + '<div>' + esc(err) + '</div></div>');
    const f = step === 3 ? k.foot() : checkFoot(k), fe = $('[data-foot]', root);
    fe.innerHTML = f; fe.hidden = !f;
  }
};
export default scr;
