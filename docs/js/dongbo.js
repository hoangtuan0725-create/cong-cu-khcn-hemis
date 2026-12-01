// Đồng bộ chung giữa các máy qua Google Sheet của phòng (mã gắn trong Sheet: "docs/Mã gắn vào Google Sheet.txt").
// Trang gọi thẳng đường link Apps Script (không qua tiện ích). Link nằm trong Cài đặt của từng máy, không ghi vào kho mã.
import { pref, setPref } from './store.js';
import { ask, toast } from './ui.js';
import { emit } from './data.js';

export const URL_RE = /^https:\/\/script\.google\.com\/(a\/macros\/[^/]+|macros)\/s\/[\w-]+\/exec$/;
export const sheetUrl = () => pref('dongbo.url', '');
export const setSheetUrl = u => { setPref('dongbo.url', u); emit('dongbo'); };
export const who = () => pref('dongbo.ten', '');
export const setWho = t => setPref('dongbo.ten', t);
export const connected = () => URL_RE.test(sheetUrl());

const fail = msg => Object.assign(new Error(msg), { code: 'sheet' });

const call = async (params, post) => {
  const u = sheetUrl();
  if (!URL_RE.test(u)) throw fail('Chưa nối Google Sheet. Vào Cài đặt, mục Đồng bộ chung, dán đường link.');
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 45000);
  let r;
  try {
    /* GET va POST dang text/plain de trinh duyet khong hoi truoc (Apps Script khong tra loi hoi truoc) */
    r = post ? await fetch(u, { method: 'POST', body: JSON.stringify(params), signal: ac.signal, redirect: 'follow' })
      : await fetch(u + '?' + new URLSearchParams(params), { signal: ac.signal, redirect: 'follow' });
  } catch (x) {
    throw fail(x.name === 'AbortError' ? 'Google Sheet trả lời quá lâu. Thử lại sau.' : 'Không nối được Google Sheet. Kiểm tra mạng, hoặc khi cài mã trong Sheet đã chọn "Who has access: Anyone" chưa.');
  } finally { clearTimeout(t); }
  const txt = await r.text();
  let j; try { j = JSON.parse(txt); } catch (x) { throw fail('Link Google Sheet chưa đúng hoặc chưa mở cho công cụ (khi Deploy cần chọn "Execute as: Me" và "Who has access: Anyone").'); }
  if (!j.ok && !j.conflict) throw fail('Google Sheet báo lỗi: ' + (j.msg || 'không rõ'));
  return j;
};

/* Hoi ten nguoi cap nhat mot lan tren moi may */
export const ensureWho = async () => {
  if (who()) return who();
  const t = await ask({ title: 'Tên của anh/chị', text: 'Số liệu ghi lên Google Sheet chung sẽ kèm tên này để các máy khác biết ai cập nhật. Chỉ hỏi một lần trên máy này (đổi trong Cài đặt).', input: 'Ví dụ: Nguyễn Hoàng Tuấn', ok: 'Lưu tên' });
  if (!t) return '';
  setWho(t); emit('dongbo'); return t;
};

export const ping = () => call({ a: 'ping' });
export const read = (ranges, n) => call({ a: 'read', r: JSON.stringify(ranges), n: n || 40 });

/* Ghi cac o: cells = [{ r: 'BANG_6A!C8', v: 160, old: 152, label }]. Tra ve { xong, dung } */
export const writeCells = async cells => {
  const ai = await ensureWho(); if (!ai) throw fail('Chưa có tên người cập nhật nên chưa ghi lên Google Sheet.');
  const j = await call({ a: 'write', who: ai, cells }, true);
  emit('dongbo'); return j;
};

/* Du lieu JSON dung chung (vd danh sach de tai nhap tay). Tra ve { j, ver, who, at } hoac null */
export const getData = async k => (await call({ a: 'get', k })).item;
export const putData = async (k, obj, base, label) => {
  const ai = await ensureWho(); if (!ai) throw fail('Chưa có tên người cập nhật nên chưa ghi lên Google Sheet.');
  const p = { a: 'put', who: ai, k, j: JSON.stringify(obj), label: label || '' };
  if (base != null) p.base = base;
  return call(p, true);
};

/* Dong "ai cap nhat luc nao" */
const two = n => String(n).padStart(2, '0');
export const when = at => { const d = new Date(at); return isNaN(d) ? '' : two(d.getHours()) + ':' + two(d.getMinutes()) + ' ngày ' + two(d.getDate()) + '/' + two(d.getMonth() + 1) + '/' + d.getFullYear(); };
export const lastLine = log => log && log.length ? log[0].who + ' cập nhật lúc ' + when(log[0].at) : 'chưa có ai cập nhật qua công cụ';

export const sheetErr = x => { toast(x.message, 'err'); };
