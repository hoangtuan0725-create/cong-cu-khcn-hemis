// Kiểm thử menu 3 mục (Mẫu 18–22): Quét dữ liệu (tổng quan), Đẩy HEMIS (tab Đẩy / Chỉ số TT 83, bước ① ② ③), Thống kê KHCN (tab số lượng / danh sách).
module.exports = async ({ pg, APP, shot, idle, ok }) => {
  const S = s => '[data-scr="' + s + '"]';
  console.log('11. Menu 3 mục và màn Quét dữ liệu');
  await pg.goto(APP + '#tongquan'); await pg.waitForSelector(S('tongquan') + ' [data-tq-scan]');
  const nav = await pg.locator('#nav1 a').allInnerTexts();
  ok(nav.length === 3 && /Quét dữ liệu/.test(nav[0]) && /Đẩy HEMIS/.test(nav[1]) && /Thống kê KHCN/.test(nav[2]) && /Cài đặt/.test(await pg.locator('#nav3').innerText()), 'menu trái có đúng 3 mục và Cài đặt ở cuối (' + nav.map(x => x.split('\n')[0]).join(', ') + ')');
  await pg.selectOption(S('tongquan') + ' [data-tq-yr]', '2026');
  await pg.click(S('tongquan') + ' [data-tq-scan]');
  await pg.waitForFunction(() => [...document.querySelectorAll('.toast')].some(t => /quét xong/i.test(t.textContent)), null, { timeout: 180000 });
  await idle(); await pg.waitForTimeout(500);
  const cards = await pg.locator(S('tongquan') + ' .stats .stat').allInnerTexts();
  ok(cards.length === 4 && /Bài báo đã lên HEMIS\s*\d+%/.test(cards[0]) && /\d+ \/ \d+/.test(cards[0]), 'ô Bài báo: % và số bài trên HEMIS / KHCN (' + cards[0].replace(/\s+/g, ' ') + ')');
  ok(/Đề tài đã lên HEMIS\s*\d+%/.test(cards[1]) && /Tài sản trí tuệ đã lên HEMIS\s*\d+%/.test(cards[2]), 'ô Đề tài và Tài sản trí tuệ có % sau khi quét (' + cards[1].replace(/\s+/g, ' ') + ' | ' + cards[2].replace(/\s+/g, ' ') + ')');
  const badge = +(await pg.locator('#nav1 a[data-id="day"] .cnt').innerText().catch(() => '0'));
  ok(+cards[3].match(/\d+/)[0] === badge, 'ô Thay đổi chờ đẩy bằng số trên menu Đẩy HEMIS (' + badge + ')');
  const tone = await pg.locator(S('tongquan') + ' .stats .stat').evaluateAll(L => L.slice(0, 3).map(c => { const p = +(c.querySelector('.v').textContent.match(/\d+/) || [0])[0], cls = (c.className.match(/c-(ok|pri|warn)/) || [])[1]; return { p, cls }; }));
  ok(tone.every(t => t.cls === (t.p >= 90 ? 'ok' : t.p >= 70 ? 'pri' : 'warn')), 'màu ô theo % (từ 90% xanh lá, 70–89% xanh dương, dưới 70% cam): ' + tone.map(t => t.p + '%=' + t.cls).join(', '));
  ok(await pg.locator(S('tongquan') + ' [data-blk="tq.nam"] tbody tr').count() === 3, 'bảng Theo năm có 3 năm');
  ok(/6\.2\.1/.test(await pg.locator(S('tongquan') + ' [data-blk="tq.tt83"]').innerText()), 'khối Chỉ số TT 83 rút gọn có 6.1, 6.2.1, 6.2.2');
  const viec = await pg.locator(S('tongquan') + ' .todo li').allInnerTexts();
  ok(viec.length >= 2 && viec.some(t => /thay đổi chờ đẩy/.test(t)), 'Việc cần làm liệt kê việc tồn (' + viec.length + ' việc)');
  const dc = (await pg.locator(S('tongquan') + ' [data-blk="tq.doichieu"]').innerText()).replace(/\s+/g, ' ');
  ok(/Nhiệm vụ KHCN \(đề tài\) \d+ \d+ Khớp/.test(dc) && /Bài báo \(trong nước \+ quốc tế\) \d+ \d+ Khớp/.test(dc) && /Giải pháp hữu ích \d+ \d+ Khớp/.test(dc) && /Sách chuyên khảo — 1/.test(dc), 'Đối chiếu Bàn làm việc: nhiệm vụ, bài báo, giải pháp hữu ích khớp; sách chỉ có số HEMIS (' + dc.slice(0, 160) + ')');
  await shot('22 Quét dữ liệu tổng quan');
  /* bam viec "loi chan" cua de tai: mo Day HEMIS, loai De tai, buoc 2 */
  const dtTodo = pg.locator(S('tongquan') + ' .todo li', { hasText: 'đề tài có lỗi chặn' }).locator('[data-go]');
  if (await dtTodo.count()) {
    await dtTodo.click(); await pg.waitForSelector(S('day') + ' [data-blk="day.kt.detai"]');
    ok(/#day$/.test(pg.url()) && await pg.locator(S('day') + ' [data-kind="detai"][aria-pressed="true"]').count() === 1, 'bấm việc "đề tài có lỗi chặn": sang Đẩy HEMIS, loại Đề tài, bước 2 Kiểm tra');
  } else ok(true, 'không có đề tài lỗi chặn (bỏ qua bước bấm việc)');
  /* tab con va menu dang chon */
  await pg.goto(APP + '#day'); await pg.waitForSelector(S('day') + ' .subtabs');
  ok(/Đẩy lên HEMIS/.test(await pg.locator(S('day') + ' .subtabs [aria-selected="true"]').innerText()) && /Đẩy HEMIS/.test(await pg.locator('#nav1 a[aria-current]').innerText()), 'Đẩy HEMIS: tab con "Đẩy lên HEMIS" đang chọn, menu sáng mục Đẩy HEMIS');
  await pg.click(S('day') + ' .subtabs a[href="#tt83"]'); await pg.waitForSelector(S('tt83') + ' .subtabs');
  ok(/Chỉ số TT 83/.test(await pg.locator(S('tt83') + ' .subtabs [aria-selected="true"]').innerText()) && /Đẩy HEMIS/.test(await pg.locator('#nav1 a[aria-current]').innerText()) && /Đẩy HEMIS/.test(await pg.locator(S('tt83') + ' .top h1').innerText()), 'tab Chỉ số TT 83 nằm trong mục Đẩy HEMIS');
  await pg.goto(APP + '#thongke'); await pg.waitForSelector(S('tonghop') + ' .subtabs');
  await pg.click(S('tonghop') + ' .subtabs a[href="#danhsach"]'); await pg.waitForSelector(S('danhsach') + ' .subtabs');
  ok(/Danh sách bài/.test(await pg.locator(S('danhsach') + ' .subtabs [aria-selected="true"]').innerText()) && /Thống kê KHCN/.test(await pg.locator('#nav1 a[aria-current]').innerText()), 'Thống kê KHCN: hai tab Thống kê số lượng | Danh sách bài');
  /* bai bao: buoc 2 la man sua bai thieu, buoc 3 la bang day */
  await pg.goto(APP + '#day'); await pg.click(S('day') + ' [data-kind="baibao"]'); await pg.waitForSelector(S('day') + ' .steps a[href="#quet"]');
  await pg.click(S('day') + ' .steps a[href="#quet"]'); await pg.waitForSelector(S('quet') + ' .kindseg');
  ok(await pg.locator(S('quet') + ' [data-gokind="baibao"][aria-pressed="true"]').count() === 1 && /Sang bước 3/.test(await pg.locator(S('quet') + ' [data-foot]').innerText()), 'Bài báo bước 2 Sửa bài thiếu: cùng hàng chọn loại, chân màn "Sang bước 3"');
  await shot('22b Đẩy HEMIS bước 2 bài báo');
  await pg.click(S('quet') + ' [data-gokind="tstt"]'); await pg.waitForSelector(S('day') + ' [data-kind="tstt"][aria-pressed="true"]');
  ok(/#day$/.test(pg.url()), 'ở bước 2 bài báo bấm Tài sản trí tuệ thì sang loại Tài sản trí tuệ');
};
