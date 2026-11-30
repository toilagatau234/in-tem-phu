# Design System — In tem kho

Quy tắc thiết kế chung. **Agent và người phát triển phải đọc file này và `PRODUCT.md` trước khi thêm hay sửa bất kỳ giao diện nào.** Quy tắc do người dùng trực tiếp yêu cầu và xác nhận.

## 1. Quyết định đã được người dùng chốt

| Hạng mục | Quyết định |
|---|---|
| Người dùng & Thiết bị | **Máy nhân viên (Server):** Máy tính bàn kho chạy server cổng 3000, kết nối USB với Canon LBP6030/6040/6018L (in A4 nhân viên).<br>**Máy quản lý (Client Desktop):** Mở web qua link máy chủ nhân viên, kết nối USB/Wi-Fi với Brother (in A4 quản lý).<br>**Điện thoại di động:** Bắt Wi-Fi kho gửi lệnh in tem cuộn từ xa. |
| Cơ chế in ấn | **In giấy A4:** Bấm in trên máy tính Desktop nào thì in từ máy in của chính máy tính đó qua popup Chrome mặc định (`window.print()`). Tuyệt đối không gửi in A4 từ máy quản lý sang máy nhân viên.<br>**In tem cuộn:** Cả 2 máy tính dùng chung máy in tem cắm dây cáp mạng Ethernet vào Router Wi-Fi. |
| Lộ trình máy in tem | Hiện tại: **Xprinter XP-365B** in tem cuộn 58×40mm.<br>Tương lai: Bổ sung máy **iPOS** (cắm Ethernet) in tem cuộn 58×40mm; chuyển máy **Xprinter** sang dùng khổ **100mm** in phiếu kiện chành xe. |
| Bố cục chung | **Header trên cùng:** Lưới chọn loại tem nằm **trung tâm**.<br>**Workspace 2 cột (Desktop):** Cột trái sát lề chứa bảng thông số & nút In; Cột phải hiển thị toàn bộ bản xem trước căn giữa hoàn hảo. |
| Kích cỡ hiển thị | Thoáng đãng, có khoảng thở trực quan: ô nhập 40px (mobile 46px), chip 32px (mobile 36px), bo góc 8px, khoảng cách trường 16px, lề thẻ 10-14px. |
| Chế độ in | Hỗ trợ 2 chế độ:<br>1. **In Đồng Loạt 1 Loại** (nhập 1 lần in hàng loạt 10, 50, 100 tem cùng loại).<br>2. **In Ghép Nhiều Loại (Hỗn Hợp)**: Cho phép ghép nhiều loại hũ khác dung tích/quy cách vào chung 1 tờ A4 (VD: 1 tem 75ml, 2 tem 200ml, 3 tem 500ml...). |
| Mật độ tem / tờ A4 | Hỗ trợ đầy đủ 5 mức: **6, 8, 10, 12, 14 tem / tờ A4** (tự động điều chỉnh font-size & line-height tương ứng, đảm bảo 100% không bị cắt chữ). |
| Màu nhấn | **Xanh lá đậm kho hàng** (duy nhất cho nút In, trạng thái chọn, viền active). |
| Chế độ nền | Hỗ trợ chuyển đổi Sáng / Tối (lưu tự động vào LocalStorage). |
| Công nghệ | HTML/CSS/JS thuần, chạy offline 100%, không CDN, không phụ thuộc internet. |

## 2. Quy chuẩn nội dung tem (Bám sát 100% mẫu ảnh thực tế)

Mọi nhãn tem hũ thuỷ tinh xuất xưởng phải hiển thị chính xác theo cấu trúc sau (Font **Times New Roman**, đơn vị vật lý mm/pt):

```text
                                 HŨ THUỶ TINH
Thành phần: Thủy tinh 100%.                                dung tích: 500 ml
Quy cách đóng gói: 162 hũ/thùng
Hướng dẫn sử dụng: Sử dụng chứa đựng thực phẩm.
Hướng dẫn bảo quản: Nơi sạch sẽ, khô ráo thoáng mát.
Thông tin, cảnh báo: Hàng thủy tinh dễ vỡ, nên nhẹ tay.
- Xuất xứ: Trung Quốc
- Nhập khẩu và phân phối bởi: CÔNG TY TNHH MTV ĐẠI TÀI LỢI
Địa chỉ: 716 Nguyễn Huệ, Phường Mỹ Trà, Tỉnh Đồng Tháp.
Số tự công bố: 04/ĐTL/2026
```

- **Tiêu đề:** `HŨ THUỶ TINH` (In hoa, đậm, căn giữa, không có đường kẻ dưới).
- **Hàng 1:** `Thành phần: Thủy tinh 100%.` (trái) | `dung tích: ... ml` (phải, chữ thường `dung tích:`).
- **Hàng 2:** `Quy cách đóng gói: ...hũ/thùng` (chỉ gõ số, tự động ghép hậu tố).
- **Hàng 3-5:** Hướng dẫn sử dụng, bảo quản, cảnh báo hàng dễ vỡ.
- **Hàng 6-9:** `- Xuất xứ: Trung Quốc`, `- Nhập khẩu và phân phối bởi: CÔNG TY TNHH MTV ĐẠI TÀI LỢI`, Địa chỉ và `Số tự công bố: 04/ĐTL/2026`.

## 3. Hệ thống Mật độ Tem trên Khổ A4 (`css/label.css`)

Mỗi mật độ tem được tính toán mm và pt chính xác tuyệt đối để `scrollHeight <= clientHeight` (không tràn):
- **6 tem / trang (2×3):** Chiều cao tem 88mm, font 9.6pt, line-height 1.44, tiêu đề 12pt.
- **8 tem / trang (2×4):** Chiều cao tem 67mm, font 9.0pt, line-height 1.45, tiêu đề 11pt.
- **10 tem / trang (2×5 - Chuẩn):** Chiều cao tem 54mm, font 8.0pt, line-height 1.36, tiêu đề 10pt.
- **12 tem / trang (2×6):** Chiều cao tem 45mm, font 7.1pt, line-height 1.28, tiêu đề 8.6pt.
- **14 tem / trang (2×7):** Chiều cao tem 38.5mm, font 6.3pt, line-height 1.20, tiêu đề 7.6pt.

## 4. Cấu trúc Layout (`css/app.css`)

1. **Header:** Chiều cao 68px.
   - Trái: Logo thương hiệu `KHO ĐẠI TÀI LỢI`
   - Giữa: `.category-grid` căn giữa màn hình với các thẻ chọn loại hàng (Hũ thuỷ tinh, Chai nhựa, Phiếu kiện...)
   - Phải: Nút đổi Sáng/Tối.
2. **Workspace (Desktop):**
   - Cột trái (400px): Bảng điều khiển sticky sát lề trái, chứa 2 tab (In đồng loạt / In ghép nhiều loại), bố cục thoáng đãng với khoảng thở 16px giữa các trường, thẻ máy in và ô nhập lề đệm êm ái, form thông số, các nút chọn nhanh và nút `IN TEM NGAY (Ctrl + P)`.
   - Cột phải: Vùng xám rộng rãi căn giữa các tờ giấy A4 màu trắng bóng đổ nhẹ, tự động co giãn vừa vặn màn hình (`fit`), hỗ trợ phóng to/thu nhỏ (`100%`, `+`, `-`).
   - Phân trang: Mỗi tờ A4 được bọc trong một thẻ `.page-card` riêng biệt với huy hiệu `TỜ A4 SỐ X / Y (Chứa N tem)` rõ ràng, trực quan.
3. **Bản in (@media print):**
   - Ẩn toàn bộ Header, Cột trái và thanh công cụ zoom.
   - Cột phải mở rộng 100%, in đúng kích thước A4 vật lý (210mm x 297mm), khử trang trắng thừa (`page-break-after: avoid` cho trang cuối).

## 4.1. Quy chuẩn Tem Hộp Nhựa GPPS & Quy cách Đóng gói
Hỗ trợ 2 hình thức đóng gói thực tế tại xưởng kho:
1. **Dạng cây lẻ (`hộp/cây`):**
   - Hiển thị: `Quy cách: [N] hộp/cây` (ví dụ `28 hộp/cây`).
   - Chọn nhanh số hộp: 15, 20, 24, 28, 30, 32, 35, 48, 80, 100 hộp.
2. **Dạng bó kiện (`cây/kiện`):**
   - Bó từ 2 đến 6 cây thành 1 kiện hàng.
   - Khi chọn `cây/kiện`, tem in đồng thời cả 2 thông tin: số hộp/cây và số cây/kiện.
   - Hiển thị: `Quy cách: [N] hộp/cây, [M] cây/kiện` (ví dụ: `28 hộp/cây, 3 cây/kiện`).
   - Nút chọn nhanh số cây trong 1 kiện: `2 cây`, `3 cây`, `4 cây`, `5 cây`, `6 cây`.
   - Khi chọn mã `HM.100`, hệ thống tự động điền sẵn `28 hộp/cây`.

## 5. Quy chuẩn Phiếu Kiện Chành Xe (Khổ A4 Canon - Thiết kế Impeccable 2 Vùng Rõ Ràng)

Được thiết kế chuyên biệt để dán thùng carton gửi các chành xe, máy in Canon LBP6030 (mực laser đen trắng).
- **Kích thước dải ngang 196mm**, xếp tầng trên khổ giấy A4 (từ 5 đến 10 thẻ / trang A4).
- **Không dùng mảng nền đen đặc:** Tiết kiệm mực in, chống quăn giấy và chống lem nhòe khi vận chuyển kho bãi.
- **Đường nét & phân cấp thị giác:** Viền bo ngoài `0.35mm`, đường kẻ phân vùng mảnh thanh lịch `0.3mm`, kiểu chữ sans-serif chuẩn hệ thống (`Segoe UI`, Arial) đậm - thanh tương phản rõ nét.

### 5.1. Bố cục 2 Cột Chức Năng (Tỷ lệ Linh hoạt ~67% / 33%)

```text
┌────────────────────────────────────────────────────────┬─────────────────────────────┐
│ NGƯỜI NHẬN                                             │ KIỆN                        │
│ Chị Uyên Vy                                            │ 1/12 KIỆN (hoặc 12 KIỆN)   │
│ 0933 151 486                                           ├─────────────────────────────┤
├────────────────────────────────────────────────────────┤ HÓA ĐƠN                     │
│ GỬI VỀ                                                 │ HD: 33922                   │
│ Phường Thủ Dầu Một, Bình Dương                         ├─────────────────────────────┤
│                                                        │ NGƯỜI GỬI: DTL              │
│                                                        │ 0858 105 272                │
└────────────────────────────────────────────────────────┴─────────────────────────────┘
```

1. **Cột Trái (Vùng Người Nhận & Điểm Đến - Trọng tâm chính):**
   - **Tên người nhận (`.pl-name`):** Cỡ chữ lớn, font weight 700, hiển thị rõ ràng danh tính khách hàng.
   - **Số điện thoại nhận (`.pl-phone`):** Cỡ chữ lớn tương đương, số hiển thị theo font `tabular-nums` thẳng tắp, tài xế và nhà xe nhìn từ cự ly 1m là thấy ngay.
   - **Địa chỉ giao nhận (`.pl-dest`):** Được làm nổi bật với huy hiệu đen chữ trắng `[ GỬI VỀ ]` và địa chỉ chữ đậm cỡ lớn (`1.22em`, font-weight 800), ngăn cách bằng đường kẻ đậm `0.48mm`, giúp tài xế và người điều phối nhà xe nhận diện tuyến xe chuyển phát ngay tức thì.

2. **Cột Phải (Vùng Quản Lý Vận Đơn & Người Gửi):**
   - **Số kiện (`.pl-count`):** Nằm trên cùng, font weight 800, cỡ chữ lớn nhất (ví dụ `1/12 KIỆN` hoặc `12 KIỆN`), giúp nhân viên bốc xếp kiểm đếm đủ kiện hàng chớp nhoáng mà không cần tìm kiếm.
   - **Hóa đơn (`.pl-hd`):** Mã HĐ rõ ràng, phân cách bằng đường viền ngang mảnh.
   - **Người gửi (`.pl-sender`):** Nằm ở đáy cột phải, hỗ trợ 2 nút cố định: `DTL (0858 105 272)` hoặc `Không để người gửi`. Khi chọn không để người gửi, block này tự động ẩn hoàn toàn và cột phải co dãn cân đối.

### 5.2. Mật độ Thẻ Mỏng trên Khổ A4
Hệ thống tự động co giãn tỷ lệ font, padding và khoảng cách dòng thích ứng với 6 mức mật độ:
- **5 thẻ / trang:** Chiều cao ~52mm, thông tin hiển thị cực lớn, thoáng đãng.
- **6, 7, 8 thẻ / trang (Khuyên dùng):** Cân đối hoàn hảo giữa độ rõ nét và tiết kiệm giấy.
- **9, 10 thẻ / trang (Tiết kiệm tối đa):** Chiều cao ~25.5mm, tự động hạ cỡ chữ và tối ưu lề, đảm bảo địa chỉ dài vẫn không bị tràn dòng hay cắt mất chữ (đã kiểm định 0 overflow).

### 5.3. Tiện ích tự động hóa từ KiotViet
- **Hộp dán nhanh thông minh:** Copy cả đoạn text đơn hàng trên KiotViet rồi dán vào, regex tự bóc tách điền tất cả các ô.
- **Nút "📋 Dán từ Clipboard (1-Chạm)":** Bấm 1 click là đọc ngay bộ nhớ tạm và điền tức thì.
- **Bookmarklet 1-Click trên KiotViet:** Đính kèm mã JavaScript Bookmarklet vào thanh dấu trang trình duyệt Chrome, chỉ cần mở đơn trên KiotViet rồi bấm nút dấu trang là toàn bộ đơn hàng được tự động mở sang trang in tem mà không phải thao tác tay.
- **Hỗ trợ URL Query String:** Tự động nạp thông tin qua link `?cat=shipping-label&hd=33922&rec=...&phone=...&addr=...&count=3`.

### 5.4. Định hướng Phiếu Kiện Tem Cuộn Nhiệt Khổ 100mm (Kế hoạch nâng cấp Xprinter)
- Khi xưởng triển khai máy in **iPOS** đảm nhận in tem phụ 58×40mm, máy **Xprinter** sẽ được chuyển đổi sang khổ tem cuộn nhiệt **khổ 100mm** (ví dụ 100×50mm, 100×60mm hoặc 100×75mm).
- Bố cục tem cuộn 100mm giữ nguyên cấu trúc 2 vùng trực quan (Người nhận & Điểm đến bên trái / Kiện, HĐ, Người gửi bên phải), tối ưu tỷ lệ mm chuẩn sắc nét khi in nhiệt trực tiếp mà không cần cắt giấy thủ công từ tờ A4.

## 6. Trang Thiết Kế Tem Độc Lập (`designer.html`) — Đã chốt với người dùng

- **Phạm vi & Lộ trình 2 giai đoạn:**
  - **Giai đoạn 1 (Hiện tại):** Hoàn thiện toàn bộ trình thiết kế tem chi tiết chạy 100% offline tại `designer.html` (lưu mẫu cục bộ qua `localStorage` + Xuất/Nhập file `.json` + Xuất ảnh PNG 300 DPI + In A4 dàn trang tự động qua `window.print()`).
  - **Giai đoạn 2 (Tiếp theo):** Đồng bộ lưu mẫu chung qua máy chủ LAN (`server.js` `/api/templates`), xuất bản mẫu từ `designer.html` sang `index.html` để nhân viên chỉ việc chọn và in, cùng luồng in tem cuộn kích thước tùy chỉnh qua máy chủ.
- **Lối vào kín đáo từ `index.html`:** Đặt biểu tượng nhỏ gọn, tông màu trầm (`.icon-btn`) ở góc phải Header cạnh nút đổi Sáng/Tối — thuận tiện cho quản lý truy cập nhưng không gây chú ý để tránh nhân viên kho bấm nhầm.
- **Phân tách vai trò:** Mọi thao tác thiết kế và cấu hình mẫu đều thực hiện tại `designer.html`. Nhân viên tại `index.html` chỉ tập trung thao tác in nhanh, không có công cụ sửa mẫu.
- **Trải nghiệm thiết kế kiểu Canva:**
  - Kéo thả trực tiếp các thẻ thành phần (Văn bản, Dòng 2 vế, Đường kẻ, Khung/Hình khối, Bảng, Mã vạch Code128/EAN-13, Mã QR, Hình ảnh có lọc đen-trắng, Icon kho vận) từ cột trái vào đúng vị trí trên trang tem.
  - Kéo thả di chuyển, 8 tay nắm chỉnh kích thước, tay nắm xoay, đường gióng hút nam châm (Smart Snap), thước đo milimet, thanh công cụ nổi nhanh cạnh phần tử chọn, chọn nhiều phần tử, lớp (Layers), khóa vị trí (Lock), Undo/Redo.
- **Mẫu khởi tạo (Starter Templates) có thể chỉnh sửa & lưu tự do:**
  - Gồm 6 mẫu thực tế (Tem Hũ thuỷ tinh 58×40, Tem Hộp nhựa GPPS 58×40, Tem Sản phẩm & Mã vạch/Giá 50×30, Phiếu kiện chành xe 80×60, Tem QR thông tin 50×50, Tem Cảnh báo dễ vỡ 80×50) và Mẫu trắng.
  - Người dùng có thể mở thiết kế lại bất kỳ mẫu khởi tạo nào và lưu đè bất cứ lúc nào (có nút **Khôi phục gốc** nếu muốn quay lại mẫu ban đầu), hoặc lưu thành bản mẫu mới.
- **Khổ tem đa dạng (Giới hạn máy in tem tối đa 80mm):** Hỗ trợ các preset tem cuộn tối đa 80mm (`58×40`, `50×30`, `40×30`, `35×22`, `50×50`, `75×50`, `80×50`, `80×60`, `80×80`, `Ø45mm`) cùng dải ngang in A4 (`196×40`, `196×50`) và nhập kích thước tùy chỉnh `Rộng × Cao` theo `mm`, đảo chiều ngang/dọc, lề an toàn và hình dáng bế góc tròn/hình tròn. Phiếu kiện trên máy in tem cuộn thiết kế tối đa ở khổ 80mm.
- **Tính tương thích mở rộng cho Giai đoạn 2:** Dữ liệu mẫu JSON (`schemaVersion: 1`) tích hợp sẵn siêu dữ liệu biến động (`{{...}}`) và cấu hình xuất bản (`indexConfig: { enabled, categoryLabel, fields }`) để giai đoạn 2 kết nối trực tiếp vào `index.html` không cần viết lại dữ liệu mẫu.

## 7. Kiến trúc Module hóa Frontend, Database & Trang Quản trị (Đã chốt với người dùng)

1. **Module hóa `index.html` & `js/app/` (Bước 1):**
   - `index.html` giữ vai trò khung vỏ (shell) gọn nhẹ; toàn bộ form nhập và modal được tách sang `js/app/views/` (`glass-jar-view.js`, `plastic-box-view.js`, `shipping-label-view.js`, `modals-view.js`, `mount.js`).
   - Logic ứng dụng trong `js/app.js` được tách thành các module IIFE chuyên biệt dưới namespace chung `window.TEMApp` (`storage-repo.js`, `state.js`, `renderers.js`, `preview.js`, `printers.js`, `mixed.js`, `kiotviet-ui.js`, `lan-sync.js`).
   - Toàn bộ module chạy thuần HTML/CSS/JS offline 100%, không framework, không CDN, không ES Module `import/export` để tương thích hoàn toàn khi mở trực tiếp bằng `file://` qua file `.bat` lẫn qua mạng LAN / Online.
2. **Database, Log in ấn & Trang quản trị `admin.html` (Bước 2):**
   - Dùng SQLite cục bộ (`data/warehouse.db`) lưu 2 thực thể cốt lõi: `label_templates` (mẫu thiết kế tem) và `shipping_slips` (phiếu kiện chành xe). Lịch sử in tem ghi ra file log nối tiếp theo tháng `logs/print-YYYY-MM.jsonl` để giữ DB nhẹ và sạch.
   - Hỗ trợ xuất toàn bộ dữ liệu ra `.json` (bundle chuẩn hóa) và `.sql` (chuẩn MySQL/phpMyAdmin) để dễ dàng import sang phần mềm nội bộ sau này.
   - Trang quản trị dữ liệu riêng `admin.html` được khóa bằng mật khẩu/PIN cấu hình cục bộ (nhân viên vẫn mở `index.html` in nhanh bình thường), hỗ trợ tìm kiếm, lọc, chọn nhiều dòng sửa cùng lúc (bulk edit), thêm ghi chú, gắn cờ cần chú ý/xem xét lại và xóa mềm/khôi phục.
3. **Vận hành Online & Tự động cập nhật qua GitHub Actions (Bước 3):**
   - Khi chuyển sang online và push code lên GitHub (`main`), GitHub Actions tự động chạy kiểm thử và đồng bộ mã nguồn mới về máy kho thông qua đường dẫn cố định (không dùng link Cloudflare Quick Tunnel thay đổi mỗi khi khởi động lại máy), bảo toàn dữ liệu kho trong `data/` và `logs/`.
