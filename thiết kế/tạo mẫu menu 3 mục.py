#!/usr/bin/env python3
# Tao file mau "Mau menu 3 muc.html" (so lieu bia, khong phai so that)
import re, sys, pathlib
R = pathlib.Path('/home/user/cong-cu-khcn-hemis')
css = (R / 'docs/app.css').read_text(encoding='utf-8')
idx = (R / 'docs/index.html').read_text(encoding='utf-8')
sprite = re.search(r'<svg width="0".*?</svg>', idx, re.S).group(0)

def ic(n): return f'<svg class="ic" aria-hidden="true"><use href="#i-{n}"/></svg>'
def pill(k, t, i=''): return f'<span class="pill {k}">{ic(i) if i else ""}{t}</span>'
def ctl(x=True, close=True): return '<span class="bctl">' + (f'<button class="cbtn" title="Xuất Excel">{ic("sheet")}</button>' if x else '') + f'<button class="cbtn">{ic("minus")}</button>' + (f'<button class="cbtn">{ic("x")}</button>' if close else '') + '</span>'
def blk(title, inner, tools='', x=True, close=True, head=None):
    return f'<section class="card blk"><div class="card-h">{head or "<b>"+title+"</b>"}<div class="sp"></div>{tools}{ctl(x, close)}</div><div class="blk-b">{inner}</div></section>'
def tbl(head, rows): return f'<div class="tw"><table class="tbl"><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table></div>'
def meter(p, cls='ok'): return f'<div class="meter" style="margin:6px 0 0"><span class="{cls}" style="width:{p}%"></span></div>'

def nav(cur, badge=42):
    items = [('tongquan', 'scan', 'Quét dữ liệu', ''), ('day', 'up', 'Đẩy HEMIS', f'<span class="cnt info">{badge}</span>'), ('thongke', 'table', 'Thống kê KHCN', '')]
    a = ''.join(f'<a{" aria-current=page" if k == cur else ""}>{ic(i)}<span>{t}</span>{b}</a>' for k, i, t, b in items)
    return f'''<aside class="side"><div class="brand"><div class="logo">K</div><div><b>KHCN → HEMIS</b><small>Phòng KHCN&amp;HTQT</small></div></div>
<nav class="nav" style="margin-top:8px">{a}</nav><nav class="nav bottom"><a>{ic("settings")}<span>Cài đặt</span></a></nav>
<div class="sfoot"><div class="row"><span class="dot ok"></span>Tiện ích: <b>bản 2.1.0</b></div><div class="row"><span class="dot ok"></span>Tab KHCN: đang mở</div><div class="row"><span class="dot ok"></span>Tab HEMIS: đang mở</div><div class="row"><span class="dot ok"></span>Google Sheet: đã nối</div>Phiên bản 2026.12.02</div></aside>'''

def screen(fid, cur, title, sub, acts, body, foot='', tabs='', badge=42):
    t = f'<div class="kinds" role="tablist">{tabs}</div>' if tabs else ''
    f = f'<div class="foot">{foot}</div>' if foot else ''
    return f'''<div class="frame" id="{fid}"><div class="app">{nav(cur, badge)}<main class="main"><div class="scr">
<div class="top"><div><h1>{title}</h1><p>{sub}</p></div><div class="acts">{acts}</div></div>{t}
<div class="body">{body}</div>{f}</div></main></div></div>'''

def tab(t, on=False, n=''): return f'<button class="tab" aria-selected="{"true" if on else "false"}">{t}{(" <span class=\"pill info\" style=\"margin-left:4px\">"+n+"</span>") if n else ""}</button>'
yr = '<label class="sel">Năm báo cáo <select><option>2026</option></select></label>'

# ---------- Mau 18: Quet du lieu (tong quan) ----------
def tone(p): return 'ok' if p >= 90 else 'pri' if p >= 70 else 'warn'   # tu 90% xanh la, 70-89% xanh duong, duoi 70% cam
def stat(k, v, h, cls='', p=None, icon_=''):
    if p is not None and not cls: cls = tone(p)
    return f'<div class="card stat c-{cls}"><div class="k">{ic(icon_) if icon_ else ""}{k}</div><div class="v">{v}</div>{meter(p, cls) if p is not None else ""}<div class="h">{h}</div></div>'
stats = '<div class="stats">' + stat('Bài báo đã lên HEMIS', '74%', '412 / 556 bài đã duyệt trên KHCN', '', 74, 'up') + \
    stat('Đề tài đã lên HEMIS', '88%', '61 / 69 đề tài trong năm', '', 88, 'check') + \
    stat('Tài sản trí tuệ đã lên HEMIS', '90%', '9 / 10 bằng cấp năm 2026', '', 90, 'check') + \
    stat('Thay đổi chờ đẩy', '42', 'bài báo 30 · đề tài 8 · tài sản trí tuệ 4', 'err', None, 'alert') + '</div>'
def pc(b, a):
    p = round(b / a * 100)
    return f'<td><div style="display:flex;justify-content:space-between;gap:8px"><span><b>{b}</b> / {a}</span><span class="small t-{tone(p)}"><b>{p}%</b></span></div><div class="meter" style="margin:4px 0 0;height:6px"><span class="{tone(p)}" style="width:{p}%"></span></div></td>'
nam = tbl('<th>Năm</th><th>Bài báo trên HEMIS / KHCN</th><th>Đề tài</th><th>Tài sản trí tuệ</th>',
    ''.join(f'<tr><td><b>{y}</b></td>{pc(b, a)}{pc(d, c)}{pc(f, e)}</tr>' for y, a, b, c, d, e, f in [(2026, 556, 412, 69, 61, 10, 9), (2025, 601, 598, 74, 74, 7, 7), (2024, 588, 588, 70, 70, 6, 6)])) + \
    '<div class="more">Bài báo tính bài đã duyệt trên KHCN; đề tài tính đề tài đã phê duyệt dính năm; tài sản trí tuệ tính bằng cấp trong năm.</div>'
def kq(name, val, thr, ok=True): return f'<tr><td>{name}</td><td class="num"><b>{val}</b></td><td class="num muted">{thr}</td><td>{pill("ok", "Đạt") if ok else pill("err", "Chưa đạt")}</td></tr>'
tt = tbl('<th>Chỉ số (ước tính)</th><th class="num">Giá trị</th><th class="num">Yêu cầu</th><th></th>', kq('6.1 Thu KHCN / tổng thu', '12,4%', '≥ 5%') + kq('6.2.1 Sản phẩm / GV quy đổi', '1,05', '≥ 0,6') + kq('6.2.2 WoS/Scopus / GV quy đổi', '0,38', '≥ 0,3')) + \
    '<div class="more">P1 210 · P2 180 · P3 9 · P4 2 · GQĐ 520 (Google Sheet). <a href="#">Xem chi tiết</a></div>'
def todo(kind, text, act):
    return f'<li style="display:flex;gap:10px;align-items:center;padding:10px 16px;border-bottom:1px solid var(--line)">{pill(kind, "", "alert" if kind == "err" else "info")}<span style="flex:1">{text}</span><button class="lnk">{act}{ic("right")}</button></li>'
todos = '<ul style="list-style:none;margin:0;padding:0">' + todo('err', '<b>12 bài thiếu thông tin bắt buộc</b> (ngày công bố, tên tạp chí): sửa trên KHCN rồi quét lại', 'Xem bài') + \
    todo('warn', '<b>39 bài tên tạp chí gần đúng</b> danh mục Bộ KH&amp;CN: nên sửa tên trên KHCN', 'Xem bài') + \
    todo('info', '<b>42 thay đổi chờ đẩy</b> lên HEMIS: bài báo 30, đề tài 8, tài sản trí tuệ 4', 'Đẩy HEMIS') + \
    todo('warn', '<b>23 bài chưa duyệt</b> trên KHCN: chưa đẩy được', 'Xem bài') + \
    todo('mut', '<b>5 bài chỉ có trên HEMIS</b>, không thấy trên KHCN', 'Xem bài') + '</ul>'
doichieu = tbl('<th>Phân hệ HEMIS năm 2026</th><th class="num">Công cụ đếm</th><th class="num">Bàn làm việc HEMIS</th><th>Khớp</th>',
    f'<tr><td>Bài báo khoa học</td><td class="num">412</td><td class="num">412</td><td>{pill("ok", "Khớp")}</td></tr><tr><td>Nhiệm vụ KHCN (đề tài)</td><td class="num">61</td><td class="num">61</td><td>{pill("ok", "Khớp")}</td></tr><tr><td>Tài sản trí tuệ</td><td class="num">9</td><td class="num">0</td><td>{pill("warn", "Lệch 9")}</td></tr>') + \
    '<div class="more">Ô Tài sản trí tuệ trên Bàn làm việc HEMIS đang báo 0 dù đã có dữ liệu (lỗi phía HEMIS, chưa rõ).</div>'
body18 = '<div class="syncbar">' + ic('check') + '<span>KHCN quét lúc 08:15 · HEMIS lấy lúc 08:16 ngày 02/12 · Google Sheet: Nguyễn Hoàng Tuấn cập nhật lúc 16:40 ngày 01/12</span></div>' + \
    stats + '<div class="grid2">' + blk('Theo năm', nam) + blk('Chỉ số TT 83 năm 2026', tt, x=True) + '</div>' + \
    '<div class="grid2">' + blk('Việc cần làm', todos, x=False) + blk('Đối chiếu Bàn làm việc HEMIS', doichieu) + '</div>'
f18 = screen('m18', 'tongquan', 'Quét dữ liệu', 'Tổng quan dữ liệu KHCN và HEMIS · năm báo cáo 2026 (01/01 – 31/12)',
             yr + f'<button class="btn pri">{ic("refresh")}Quét KHCN và HEMIS</button>', body18)

# ---------- Mau 19, 20: Day HEMIS (buoc 2, buoc 3) ----------
dtabs = tab('Đẩy lên HEMIS', True) + tab('Chỉ số TT 83')
kinds = lambda cur: '<div class="seg" style="display:inline-flex;margin-bottom:16px">' + ''.join(f'<button aria-pressed="{"true" if k == cur else "false"}" style="padding:0 16px;font-size:13px;flex:none;white-space:nowrap">{t}</button>' for k, t in [('bb', 'Bài báo · 30'), ('dt', 'Đề tài · 8'), ('tt', 'Tài sản trí tuệ · 4')]) + '</div>'
def steps(now):
    names = ['Quét dữ liệu', 'Sửa bài thiếu', 'Đẩy lên HEMIS']
    out = ''
    for i, t in enumerate(names):
        k = i + 1; cls = 'done' if k < now else 'now' if k == now else ''
        out += ('<div class="bar"></div>' if i else '') + f'<button class="st {cls}" style="background:none;border:0;cursor:pointer;font:inherit"><i>{ic("check") if k < now else k}</i>{t}</button>'
    return f'<div class="steps">{out}</div>'
s2 = '<div class="stats">' + stat('Tổng số bài', '556', '01/01/2026 – 31/12/2026', 'pri', None, 'list') + stat('Đủ thông tin', '521', 'sẵn sàng đẩy', 'ok', None, 'check') + \
    stat('Thiếu bắt buộc', '12', 'phải sửa trước khi đẩy', 'err', None, 'alert') + stat('Nên bổ sung', '23', 'Q, tập/số, trang, tên tạp chí', 'warn', None, 'info') + '</div>'
miss = [('Bài báo số 37 về bê tông', 'Kỷ yếu', '09/11/2026', ['err:Thiếu tên tạp chí']), ('Bài báo số 53 về dòng chảy', 'Ocean Engineering', '—', ['err:Thiếu ngày công bố']),
        ('Bài báo số 74 về đê biển', '(chưa có tên tạp chí)', '11/10/2026', ['err:Thiếu tên tạp chí', 'warn:Thiếu xếp hạng Q']), ('Bài báo số 106 về thủy văn', 'Tạp chí KH Kỹ thuật Thủy lợi và Môi trường', '—', ['err:Thiếu ngày công bố'])]
mrows = ''.join(f'<tr><td class="t"><b>{t}</b><div class="muted">{j}</div></td><td>{d}</td><td>{"".join(pill(p.split(":")[0], p.split(":")[1], "alert" if p.startswith("err") else "info") for p in ps)}</td><td><button class="lnk">Sửa trên KHCN{ic("ext")}</button></td></tr>' for t, j, d, ps in miss)
b2 = blk('', tbl('<th>Bài báo</th><th>Ngày</th><th>Vấn đề</th><th></th>', mrows), head='<div class="tabs" role="tablist">' + tab('Thiếu bắt buộc (12)', True) + tab('Tên tạp chí gần đúng (39)') + tab('Nên bổ sung (23)') + '</div>')
f19 = screen('m19', 'day', 'Đẩy HEMIS', 'Bài báo năm 2026 · dữ liệu quét lúc 08:15 ngày 02/12', yr, kinds('bb') + steps(2) + s2 + '<div style="height:16px"></div>' + b2,
             foot=f'<span><b style="color:var(--err)">Còn 12 bài thiếu bắt buộc.</b> <span class="muted">Sửa trên KHCN xong bấm Quét lại ở mục Quét dữ liệu.</span></span><div class="sp"></div><button class="btn">{ic("dl")}Tải danh sách cần sửa</button><button class="btn pri">Sang bước 3: Đẩy lên HEMIS{ic("right")}</button>', tabs=dtabs)
push = [('BBKH2026-413', 'Bài báo số 12 về kết cấu', 'Journal of Hydrology', 'QT 01 · Q1'), ('BBKH2026-414', 'Bài báo số 15 về dòng chảy', 'Tạp chí KH Kỹ thuật Thủy lợi và Môi trường', 'TN 01'),
        ('BBKH2026-415', 'Bài báo số 21 về đất yếu', 'Kỷ yếu Hội nghị KH thường niên ĐHTL', 'Kỷ yếu · TN 01'), ('BBKH2026-416', 'Bài báo số 28 về bê tông', 'Construction and Building Materials', 'QT 01 · Q1'), ('BBKH2026-417', 'Bài báo số 33 về ven biển', 'Water', 'QT 02 · Q2')]
prow = ''.join(f'<tr><td class="ck"><input type="checkbox" checked></td><td class="nowrap">{m}</td><td class="t"><b>{t}</b><div class="muted">{j}</div></td><td>{pill("info", c, "")}</td></tr>' for m, t, j, c in push)
b3 = blk('', tbl('<th class="ck"><input type="checkbox" checked></th><th>Mã HEMIS</th><th>Bài báo</th><th>Phân loại</th>', prow),
         head='<div class="tabs" role="tablist">' + tab('Thêm (28)', True) + tab('Sửa (2)') + tab('Chưa duyệt (23)') + tab('Trùng trên HEMIS (1)') + tab('Chỉ có trên HEMIS (5)') + tab('Bỏ qua (4)') + tab('Đã khớp (412)') + '</div>')
f20 = screen('m20', 'day', 'Đẩy HEMIS', 'Bài báo năm 2026 · so với HEMIS lấy lúc 08:16 ngày 02/12', yr + f'<button class="btn">{ic("refresh")}Lấy lại từ HEMIS</button>', kinds('bb') + steps(3) + b3,
             foot=f'<span><b>30 thay đổi</b> đã chọn <span class="muted">· thêm 28 · sửa 2</span></span><div class="sp"></div><button class="btn pri">{ic("up")}Chạy 30 thay đổi trên HEMIS</button>', tabs=dtabs)

# ---------- Mau 21: Day HEMIS, tab Chi so TT 83 ----------
def kpi(t, v, note, p, ok=True): return f'<div class="card kpi c-{"ok" if ok else "err"}"><div class="kh"><h3>{t}</h3>{pill("ok", "Đạt") if ok else pill("err", "Chưa đạt")}</div><div class="big">{v}</div><div class="meter"><span class="ok" style="width:{p}%"></span><i class="thr" style="left:60%"></i></div><div class="muted small">{note}</div></div>'
kp = '<div class="stats c3">' + kpi('6.2.1 Sản phẩm KHCN / GV quy đổi', '1,050', 'Yêu cầu ≥ 0,6 (có đào tạo tiến sĩ)', 100) + kpi('6.2.2 WoS/Scopus × KLV / GV quy đổi', '0,380', 'Yêu cầu ≥ 0,3', 76) + kpi('6.1 Tỷ trọng thu KHCN &amp; ĐMST', '12,40%', 'Yêu cầu ≥ 5% · Tạm tính trung bình 2 năm 2024, 2025', 100) + '</div>'
tH, tS = pill('info', 'Lấy từ HEMIS'), pill('ok', 'Lấy từ Sheet')
sp = tbl('<th>Nhóm</th><th>Nguồn</th><th class="num">Số lượng</th><th class="num">Hệ số</th><th class="num">Quy đổi</th>',
    ''.join(f'<tr><td>{n}</td><td>{s}</td><td class="num">{c}</td><td class="num">{k}</td><td class="num">{q}</td></tr>' for n, s, c, k, q in [('P1 Bài trong nước được công nhận', tH, 210, 1, 210), ('P2 Bài WoS/Scopus', tH, 180, 2, 360), ('P3 Giải pháp hữu ích', tH, 7, 3, 21), ('P3 Sách chuyên khảo', tS, '<input class="inp num cell-in" value="2" style="width:70px">', 3, 6), ('P4 Bằng sáng chế', tH, 2, 5, 10)]) +
    '<tr class="tot"><td>Tổng P</td><td></td><td></td><td></td><td class="num">607</td></tr>')
pk = '<div class="more">Lấy từ Google Sheet dùng chung. Muốn sửa thì sửa trong Sheet.</div>' + tbl('<th></th><th class="num">2026</th><th class="num">2025</th><th class="num">2024</th>',
    '<tr><td>R: Tổng thu (triệu đồng)</td><td class="num muted">(trống)</td><td class="num">500.000</td><td class="num">450.000</td></tr><tr><td>R1: Thu KHCN (triệu đồng)</td><td class="num muted">(trống)</td><td class="num">45.000</td><td class="num">38.000</td></tr><tr><td>Giảng viên quy đổi GQĐ</td><td></td><td></td><td class="num">520</td></tr>')
body21 = '<div class="syncbar">' + ic('check') + '<span>Dùng chung qua <a href="#">Bảng tính Tiêu chuẩn 6 TT83 (dùng chung)</a> · Nguyễn Hoàng Tuấn cập nhật lúc 16:40 ngày 01/12/2026</span><button class="lnk">Lịch sử</button><button class="lnk">Lấy lại từ Sheet</button></div>' + \
    blk('Kết quả ước tính', '<div class="card-b">' + kp + '</div>') + '<div class="grid2">' + blk('Sản phẩm KHCN năm 2026', sp, tools=f'<button class="btn sm">{ic("up")}Ghi số P9 lên Sheet</button>') + blk('Số liệu xin phòng khác', pk, tools='<span class="muted small">từ Google Sheet</span>', x=False, close=False) + '</div>'
f21 = screen('m21', 'day', 'Đẩy HEMIS', 'Chỉ số TT 83 – Tiêu chuẩn 6 · tính từ 562 bài trên HEMIS · năm báo cáo 2026', yr + f'<button class="btn">{ic("refresh")}Lấy lại từ HEMIS</button>', body21,
             foot='<span>Năm 2026 · Tổng P = 607 · GQĐ = 520</span><div class="sp"></div><button class="btn pri">' + ic('dl') + 'Tải Excel</button>', tabs=tab('Đẩy lên HEMIS') + tab('Chỉ số TT 83', True))

# ---------- Mau 22: Thong ke KHCN ----------
units = [('Khoa Công trình', [38, 41, 45], [22, 25, 27]), ('Khoa Kỹ thuật tài nguyên nước', [30, 33, 35], [18, 19, 22]), ('Khoa Kinh tế và quản lý', [25, 27, 31], [9, 11, 12]), ('Khoa Công nghệ thông tin', [20, 24, 26], [14, 16, 18]), ('Khoa Cơ khí', [15, 17, 19], [8, 9, 11]), ('Khoa Điện - Điện tử', [14, 16, 18], [9, 10, 12])]
th = '<th class="stick">Đơn vị</th>' + ''.join(f'<th class="num grp">{y}</th>' for y in (2024, 2025, 2026)) + ''.join(f'<th class="num grp">WoS/Scopus {y}</th>' for y in (2024, 2025, 2026)) + '<th class="num grp">Tổng</th>'
rows22 = ''.join(f'<tr><td class="stick">{u}</td>' + ''.join(f'<td class="num cell bl">{v}</td>' for v in a + b) + f'<td class="num bl"><b>{sum(a)}</b></td></tr>' for u, a, b in units)
tot = [sum(u[1][i] for u in units) for i in range(3)] + [sum(u[2][i] for u in units) for i in range(3)]
rows22 += '<tr class="tot"><td class="stick">Tổng</td>' + ''.join(f'<td class="num bl">{v}</td>' for v in tot) + f'<td class="num bl">{sum(tot[:3])}</td></tr>'
body22 = '<div class="chips" style="margin-bottom:12px"><span class="chip">Loại: tạp chí<button class="cbtn" style="width:22px;height:22px">' + ic('x') + '</button></span><span class="chip">Tính cho mọi đơn vị có tác giả</span></div>' + \
    blk('Số bài theo đơn vị và năm', tbl(th, rows22), tools=f'<button class="btn sm">{ic("filter")}Bộ lọc</button><button class="btn sm">{ic("copy")}Sao chép</button>')
f22 = screen('m22', 'thongke', 'Thống kê KHCN', 'Dữ liệu KHCN 2024 – 2026 · cập nhật lúc 08:15 ngày 02/12 · bấm vào ô số để xem danh sách bài',
             '<label class="sel">Từ <select><option>2024</option></select></label><label class="sel">đến <select><option>2026</option></select></label>' + f'<button class="btn">{ic("plus")}Tạo bảng{ic("down")}</button>', body22,
             tabs=tab('Thống kê số lượng', True) + tab('Danh sách bài'))

extra = '''.frame{display:none}.frame:target{display:block}.frame .app{position:fixed}
/* mau mau theo y nghia: so, thanh va vien o cung mot mau */
.stat .h{margin-top:10px}
.stat.c-ok{border-color:var(--ok-line)} .c-ok .v,.c-ok .k .ic,.t-ok{color:var(--ok)}
.stat.c-pri{border-color:#93B4FD} .c-pri .v,.c-pri .k .ic,.t-pri{color:var(--pri)}
.stat.c-warn{border-color:var(--warn-line)} .c-warn .v,.c-warn .k .ic,.t-warn{color:var(--warn)}
.stat.c-err{border-color:var(--err-line)} .c-err .v,.c-err .k .ic{color:var(--err)}
.meter span.pri{background:var(--pri)} .meter span.warn{background:#D97706}
.kpi.c-ok{border-color:var(--ok-line)} .kpi.c-ok .big{color:var(--ok)} .kpi.c-err{border-color:var(--err-line)} .kpi.c-err .big{color:var(--err)}
.kpi h3{color:var(--pri-text)}
.top + .kinds .tab{min-height:44px}'''
html = f'''<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Mẫu menu 3 mục</title>
<style>{css}
{extra}</style></head><body>{sprite}
<!-- Mẫu menu 3 mục (01/12/2026): 18 Quét dữ liệu (tổng quan), 19 Đẩy HEMIS bước 2, 20 Đẩy HEMIS bước 3, 21 Đẩy HEMIS tab Chỉ số TT 83, 22 Thống kê KHCN. Số liệu bịa. Mở với #m18 … #m22. -->
{f18}{f19}{f20}{f21}{f22}
<script>if(!location.hash)location.hash='#m18'</script></body></html>'''
out = R / 'thiết kế' / 'Mẫu menu 3 mục.html'
out.write_text(html, encoding='utf-8')
print(out, len(html))
