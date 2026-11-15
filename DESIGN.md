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
