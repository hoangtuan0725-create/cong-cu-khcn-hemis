// Kiểm thử đồng bộ chung qua Google Sheet: chạy đúng mã Apps Script trong docs/ trên một Sheet giả (số liệu bịa, không phải số thật).
const path = require('path');
const { makeSS, load } = require('./gia-lap-sheet.js');
const LVN = ['Khoa học giáo dục và đào tạo giáo viên', 'Nghệ thuật', 'Nhân văn', 'Khoa học xã hội và hành vi', 'Báo chí và thông tin', 'Kinh doanh và quản lý', 'Pháp luật', 'Khoa học sự sống', 'Khoa học tự nhiên', 'Toán và thống kê', 'Máy tính và công nghệ thông tin', 'Công nghệ kỹ thuật', 'Kỹ thuật', 'Sản xuất và chế biến', 'Kiến trúc và xây dựng', 'Nông, lâm nghiệp và thủy sản', 'Thú y', 'Sức khỏe', 'Dịch vụ xã hội', 'Du lịch, khách sạn, thể thao và dịch vụ cá nhân', 'Dịch vụ vận tải', 'Môi trường và bảo vệ môi trường', 'An ninh, quốc phòng', 'Lĩnh vực khác'];
const SURL = 'https://script.google.com/macros/s/AKfyThuNghiem123/exec';

module.exports = async ({ pg, ctx, APP, shot, ok, errs }) => {
  const S = s => '[data-scr="' + s + '"]';
  const klv = {}; LVN.forEach((n, i) => { klv['B' + (5 + i)] = n; });
  Object.assign(klv, { C17: 5000, F17: 30, G17: 6, C19: 6000, F19: 600, G19: 70, C15: 3000 });
  const ss = makeSS({
    HUONG_DAN: { B5: 2026 },
    BANG_6A: { B6: 'Bài báo trên tạp chí thuộc danh mục Bộ KH&CN (QĐ 2244/QĐ-BKHCN), không thuộc WoS/Scopus', B7: 'Bài báo, báo cáo hội nghị thuộc danh mục HĐGSNN, công bố đến 30/9/2026', B8: 'Bài báo thuộc danh mục Web of Science hoặc Scopus', B9: 'Sách chuyên khảo đã xuất bản', B10: 'Bằng độc quyền giải pháp hữu ích', B11: 'Bằng độc quyền sáng chế', C8: 100, C9: 4, C10: 2 },
    BANG_6B: { B10: 'TỔNG THU KHCN, ĐMST (R1)', B11: 'TỔNG THU TOÀN TRƯỜNG (R)', C10: { f: '=C29', v: 40 }, D10: { f: '=D29', v: 60 }, E10: { f: '=IF()', v: '' }, C11: { f: '=C5', v: 500 }, D11: { f: '=D5', v: 600 }, E11: { f: '=IF()', v: '' } },
    BANG_6C: { B29: 'TỔNG', J29: { f: '=SUM(J5:J28)', v: 500 } },
    KLV_NGUOIHOC: klv
  });
  const G = load(ss, path.join(__dirname, '..', 'docs', 'Mã gắn vào Google Sheet.txt'));
  let calls = 0, down = false;
  await ctx.route('https://script.google.com/**', async r => {
    calls++;
    if (down) return r.abort('failed');
    const u = new URL(r.request().url()), ACAO = { 'access-control-allow-origin': '*' };
    if (!u.pathname.endsWith('/AKfyThuNghiem123/exec')) return r.fulfill({ status: 200, headers: ACAO, contentType: 'text/html', body: '<html>Sign in</html>' });
    const out = r.request().method() === 'POST' ? G.doPost({ postData: { contents: r.request().postData() } }) : G.doGet({ parameter: Object.fromEntries(u.searchParams) });
    r.fulfill({ status: 200, headers: ACAO, contentType: 'application/json', body: out.text });
  });
  const cell = a => ss.getRange(a).getValue();
  const log = () => { const s = ss.getSheetByName('NHAT_KY'); return s ? s.getRange(2, 1, Math.max(1, s.getLastRow() - 1), 7).getValues().filter(r => r[1]) : []; };

  console.log('12. Đồng bộ chung qua Google Sheet');
  await pg.goto(APP + '#tt83'); await pg.waitForSelector(S('tt83') + ' .kpi');
  ok(/chỉ lưu trên máy này/.test(await pg.locator(S('tt83') + ' .syncbar').innerText()), 'chưa nối: màn TT 83 báo số liệu chỉ lưu trên máy');
  await pg.goto(APP + '#caidat'); await pg.waitForSelector('[data-db-url]');
  await pg.fill('[data-db-url]', 'https://example.com/x'); await pg.click('[data-db-save]'); await pg.waitForTimeout(300);
  ok(/chưa đúng dạng/.test(await pg.locator('.toast').last().innerText()), 'link sai dạng thì báo lỗi, không lưu');
  await pg.fill('[data-db-url]', 'https://script.google.com/macros/s/SaiLink/exec'); await pg.click('[data-db-save]'); await pg.waitForTimeout(600);
  ok(/chưa mở cho công cụ|chưa đúng/.test(await pg.locator('.toast').last().innerText()), 'link không phải Apps Script (trả trang đăng nhập) thì báo hướng dẫn Deploy');
  await pg.fill('[data-db-url]', SURL); await pg.click('[data-db-save]');
  await pg.waitForSelector('.setlist .note.ok'); ok(/Đã nối với Bảng thử/.test(await pg.locator('.setlist .note.ok').innerText()), 'link đúng: Cài đặt hiện "Đã nối" kèm tên Sheet');
  ok(await pg.locator('.setlist a.btn[href="https://docs.google.com/spreadsheets/d/x/edit"]').count() === 1, 'đã nối: Cài đặt có nút "Mở Google Sheet dùng chung" trỏ đúng Sheet');
  await pg.click('.howto summary'); await shot('18 Cài đặt đồng bộ chung');
  await pg.click('[data-db-copy]'); await pg.waitForTimeout(400);
  const clip = await pg.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  ok(/function doPost/.test(clip) && /NHAT_KY/.test(clip), 'nút Sao chép mã chép đúng mã gắn vào Sheet');

  await pg.goto(APP + '#tt83'); await pg.waitForSelector(S('tt83') + ' .syncbar:not(.off)', { timeout: 15000 });
  await pg.selectOption(S('tt83') + ' [data-yr]', '2026'); await pg.waitForSelector(S('tt83') + ' [data-p9]', { timeout: 15000 });
  const bar = await pg.locator(S('tt83') + ' .syncbar').innerText();
  ok(/Dùng chung qua/.test(bar) && /Bảng thử/.test(bar), 'đã nối: thanh trên cùng ghi "Dùng chung qua <tên Sheet>"');
  const pk = (await pg.locator(S('tt83') + ' [data-blk="tt83.phongkhac"]').innerText()).replace(/\s+/g, ' ');
  ok(/500/.test(pk) && /600/.test(pk) && /60/.test(pk) && !(await pg.locator(S('tt83') + ' [data-in="gQD"]').count()), 'R, R1, GQĐ lấy từ Sheet, chỉ đọc (không còn ô nhập GQĐ)');
  if (await pg.locator(S('tt83') + ' [data-blk="tt83.nguoihoc"].collapsed').count()) await pg.click('[data-collapse="tt83.nguoihoc"]');
  ok(await pg.locator(S('tt83') + ' [data-in="m12_0"]').inputValue() === '5000' && await pg.locator(S('tt83') + ' [data-in="sach"]').inputValue() === '4', 'người học và sách lấy từ Sheet điền sẵn vào ô');
  const k61 = (await pg.locator(S('tt83') + ' .kpi').nth(2).innerText()).replace(/\s+/g, ' ');
  ok(/11,10%/.test(k61) && /Tạm tính trung bình 2 năm 2024, 2025/.test(k61), '6.1 tạm tính trung bình 2 năm như Bảng tính của phòng: 11,10% (' + k61.slice(0, 80) + ')');
  const tags = (await pg.locator(S('tt83') + ' [data-blk="tt83.sanpham"] tbody').innerText()).replace(/\s+/g, ' ');
  ok((tags.match(/Lấy từ HEMIS/g) || []).length === 4 && (tags.match(/Lấy từ Sheet/g) || []).length === 1, 'bảng sản phẩm: thẻ nguồn "Lấy từ HEMIS" ở P1, P2, GPHI, sáng chế; "Lấy từ Sheet" ở sách chuyên khảo');
  await pg.locator(S('tt83') + ' [data-blk="tt83.sanpham"]').screenshot({ path: require('path').join(process.env.ANH || require('os').tmpdir() + '/anh-kiem-thu', '19b Thẻ nguồn sản phẩm.png') });
  await shot('19 TT83 dùng chung Google Sheet');

  /* nhap so nguoi hoc: hoi ten mot lan, ghi len Sheet kem ten */
  await pg.fill(S('tt83') + ' [data-in="m12_0"]', '5100');
  await pg.waitForSelector('dialog[open] input', { timeout: 5000 });
  await pg.fill('dialog[open] input', 'Người Thử Nghiệm'); await pg.click('dialog[open] button[value=ok]');
  await pg.waitForFunction(() => [...document.querySelectorAll('.toast')].some(t => /Đã lưu lên Google Sheet/.test(t.textContent)), null, { timeout: 10000 }).catch(() => {});
  ok(cell('KLV_NGUOIHOC!C17') === 5100, 'gõ số người học: Sheet nhận 5100 (' + cell('KLV_NGUOIHOC!C17') + ')');
  const l1 = log().find(r => r[2] === 'KLV_NGUOIHOC!C17');
  ok(l1 && l1[1] === 'Người Thử Nghiệm' && l1[4] === 5000 && l1[5] === 5100 && /Kỹ thuật/.test(l1[3]), 'nhật ký ghi tên người, giá trị cũ 5000, mới 5100, nội dung "Người học: Kỹ thuật"');
  ok(await pg.evaluate(() => JSON.parse(localStorage.getItem('t2h.dongbo.ten'))) === 'Người Thử Nghiệm', 'tên được nhớ trên máy, lần sau không hỏi lại');

  /* may khac sua tren Sheet: bam Lay lai thi thay so moi va ten nguoi sua */
  G.doPost({ postData: { contents: JSON.stringify({ a: 'write', who: 'Máy Khác', cells: [{ r: 'BANG_6A!C9', v: 7, old: 4, label: 'Sách chuyên khảo' }] }) } });
  await pg.click(S('tt83') + ' [data-shreload]'); await pg.waitForTimeout(800);
  ok(await pg.locator(S('tt83') + ' [data-in="sach"]').inputValue() === '7' && /Máy Khác cập nhật lúc/.test(await pg.locator(S('tt83') + ' .syncbar').innerText()), 'máy khác sửa: bấm Lấy lại thấy số 7 và dòng "Máy Khác cập nhật lúc…"');

  /* xung dot: may khac vua sua o dang go thi khong ghi de */
  G.doPost({ postData: { contents: JSON.stringify({ a: 'write', who: 'Máy Khác', cells: [{ r: 'KLV_NGUOIHOC!C19', v: 6100, old: 6000 }] }) } });
  await pg.fill(S('tt83') + ' [data-in="m14_0"]', '6200');
  await pg.waitForFunction(() => [...document.querySelectorAll('.toast')].some(t => /chưa ghi/.test(t.textContent)), null, { timeout: 10000 }).catch(() => {});
  await pg.waitForTimeout(800);
  ok(cell('KLV_NGUOIHOC!C19') === 6100 && await pg.locator(S('tt83') + ' [data-in="m14_0"]').inputValue() === '6100', 'ô vừa bị máy khác sửa: không ghi đè, báo lỗi và hiện lại số trên Sheet (6100)');

  /* ghi so P9 len Sheet */
  const p2 = +(await pg.locator(S('tt83') + ' [data-v="p2"]').innerText()).replace(/\D/g, ''), gp = +(await pg.locator(S('tt83') + ' [data-v="gp"]').innerText()).replace(/\D/g, '');
  await pg.click(S('tt83') + ' [data-p9]'); await pg.waitForSelector('dialog[open] table');
  ok(/Trên Sheet/.test(await pg.locator('dialog[open]').innerText()) && /100/.test(await pg.locator('dialog[open] tbody').innerText()), 'Ghi số P9: hộp xác nhận so số trên Sheet (100) với số công cụ tính');
  await shot('20 Ghi số P9 lên Sheet');
  await pg.click('dialog[open] button[value=ok]'); await pg.waitForTimeout(1000);
  ok(cell('BANG_6A!C8') === p2 && cell('BANG_6A!C10') === gp, 'Sheet nhận số P2 = ' + p2 + ', GPHI = ' + gp + ' (' + cell('BANG_6A!C8') + ', ' + cell('BANG_6A!C10') + ')');
  ok(cell('BANG_6C!J29') === 500 && ss.getRange('BANG_6B!C11').getFormula(), 'ô công thức trên Sheet không bị đụng tới');
  await pg.click(S('tt83') + ' [data-log]'); await pg.waitForSelector('.drawer .logl li');
  ok((await pg.locator('.drawer .logl li').count()) >= 4 && /Người Thử Nghiệm/.test(await pg.locator('.drawer').innerText()), 'Lịch sử cập nhật liệt kê từng lần, kèm tên');
  await shot('21 Lịch sử cập nhật'); await pg.keyboard.press('Escape');

  /* danh sach de tai nhap tay dung chung */
  G.doPost({ postData: { contents: JSON.stringify({ a: 'put', who: 'Máy Khác', k: 'detai', j: JSON.stringify({ qd: [], tay: [], loaitru: ['ma-loai-tru-may-khac'], chon: {} }) }) } });
  await pg.reload(); await pg.goto(APP + '#day'); await pg.click('[data-kind="detai"]'); await pg.waitForTimeout(2500);
  const lt = await pg.evaluate(() => new Promise(res => { const r = indexedDB.open('cong-cu-khcn-hemis', 1); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('nv.loaitru'); g.onsuccess = () => res(g.result); }; }));
  ok(Array.isArray(lt) && lt.includes('ma-loai-tru-may-khac'), 'đề tài: mở công cụ là lấy danh sách loại trừ do máy khác nhập trên Sheet');
  ok(/danh sách nhập tay dùng chung \(Máy Khác cập nhật lúc/.test(await pg.locator(S('day') + ' [data-sub]').innerText()), 'đề tài: dòng phụ ghi danh sách nhập tay dùng chung, ai cập nhật');
  const ex = pg.locator(S('day') + ' [data-excl]').first();
  if (await ex.count()) {
    await ex.click(); await pg.waitForTimeout(1200);
    const it = JSON.parse(G.doGet({ parameter: { a: 'get', k: 'detai' } }).text).item, o = JSON.parse(it.j);
    ok(it.ver === 2 && it.who === 'Người Thử Nghiệm' && o.loaitru.length === 2, 'đề tài: bấm Loại trừ thì Sheet nhận bản mới (phiên bản 2, có tên người, 2 mục loại trừ)');
  } else ok(true, 'đề tài: không còn dòng Thêm để thử Loại trừ (bỏ qua bước này)');

  /* mat mang: bao loi ro rang, khong treo */
  down = true; const e0 = errs.length;
  await pg.goto(APP + '#tt83'); await pg.waitForSelector(S('tt83') + ' [data-shreload]', { timeout: 15000 }); await pg.click(S('tt83') + ' [data-shreload]'); await pg.waitForTimeout(800);
  ok([...await pg.locator('.toast').allInnerTexts()].some(t => /Không nối được Google Sheet/.test(t)), 'mất mạng: báo "Không nối được Google Sheet", vẫn hiện số lần trước');
  down = false;
  /* loi tai tai nguyen do chinh buoc gia lap mat mang gay ra thi bo qua */
  for (let i = errs.length - 1; i >= e0; i--) if (/ERR_FAILED/.test(errs[i])) errs.splice(i, 1);
  ok(calls > 5, 'trang gọi thẳng Google Sheet, không qua tiện ích (' + calls + ' lần)');
};
