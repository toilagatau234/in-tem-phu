# Kế Hoạch Triển Khai Kỹ Thuật (ARCHITECTURAL IMPLEMENTATION PLAN)
*Phiên bản: V2.1 — Khắc phục 6 vấn đề in ấn & giao diện*
*Người lập: Planner / Architect Agent (Ca 1)*
*Ngày lập: 2026-11-15*

---

## 🎯 1. BỐI CẢNH & MỤC TIÊU DỰ ÁN

Tiếp nhận yêu cầu từ người dùng với 6 lỗi/điểm cần tối ưu cấp bách trong hoạt động in tem kho:
1. **Khử Header & Footer khi in A4 máy Brother/Canon**: Xóa triệt để thông tin rác `localhost:3000` và ngày giờ in ở đầu/chân trang giấy in A4 trên máy quản lý và máy nhân viên.
2. **Khoảng cách các thẻ sidebar bị dính nhau**: Tách bạch khoảng cách các thẻ và trường nhập liệu trên sidebar trên cả giao diện Desktop và Điện thoại.
3. **Bản xem trước A4 bị trống nhiều phía dưới**: Tối ưu chiều cao thẻ và khoảng cách các hàng thẻ trên tờ A4 để lấp đầy không gian trang, loại bỏ khoảng hụt 2-4cm ở chân trang A4.
4. **Tab in ghép nhiều loại hiển thị sai danh mục**: Khi ở mục tem nhựa và phiếu kiện chành, tab "In ghép nhiều loại" bị kẹt ở form của hũ thuỷ tinh. Cần hiển thị đúng giao diện ghép hộp nhựa và ghép phiếu kiện.
5. **Checkbox phiếu kiện mờ nhạt**: Cải tiến ô checkbox thành thẻ tương tác nổi bật, kích thước to, tương phản cao, dễ nhìn và dễ bấm khi thao tác bằng tay trong kho.
6. **Địa chỉ dài làm vỡ layout phiếu kiện**: Tinh chỉnh bố cục thẻ phiếu kiện và dòng địa chỉ, tự động co giãn kích thước chữ khi địa chỉ dài (> 30 ký tự) để không làm vỡ khung thẻ hoặc cắt mất chữ.

---

## ⚖️ 2. PHÂN TÍCH TRADE-OFFS & QUYẾT ĐỊNH KIẾN TRÚC

| Quyết định | Được gì (Gains) | Đánh đổi / Rủi ro (Trade-offs) | Giải pháp hóa giải |
|---|---|---|---|
| **Khử Header/Footer qua CSS `@page` & JS Title Hook** | Triệt tiêu header/footer Chromium một cách tự động mà không ép người dùng phải cấu hình lại máy in phức tạp | Driver Brother có thể có vùng lề cứng phần cứng | Kết hợp cả CSS `@page { size: A4; margin: 0; }`, tạm ẩn `document.title` trước in và bổ sung tooltip hướng dẫn 1-click cho người dùng máy Brother |
| **Tăng chiều cao thẻ phiếu kiện A4 lấp đầy trang** | Bản xem trước và tờ giấy in ra đầy đặn, đẹp mắt, tận dụng tối đa diện tích giấy A4 | Nguy cơ thẻ bị nở chiều cao làm tràn sang trang A4 thứ 2 | Tính toán toán học chính xác: Tổng chiều cao N thẻ + khoảng cách = đúng 283mm - 285.5mm (vừa khít 285mm của A4), khóa `overflow: hidden` và `break-after: avoid` |
| **Badge `[ GỬI VỀ ]` inline và auto-scale địa chỉ** | Địa chỉ dài xuống dòng sẽ tận dụng 100% bề ngang, không bị thụt lề lãng phí như flex row cũ | Cần tính toán font chữ khi địa chỉ ngắn vs dài | Địa chỉ ngắn giữ nguyên cỡ chữ 1.15em đậm nét; địa chỉ > 30 ký tự tự động gắn class `data-long-dest` hạ font 0.98em để vừa vặn 100% |
| **Form in ghép đa danh mục (Multi-Category Mixed)** | Nhân viên ghép được cả các loại hộp nhựa và các đơn hàng khác nhau vào 1 tờ A4 | Cần quản lý cấu trúc dữ liệu `mixedItems` linh hoạt theo từng category | Mở rộng schema `mixedItems` hỗ trợ cờ `category`, render view tương ứng trong tab ghép |

---

## 🛑 3. DANH SÁCH BẢO VỆ TUYỆT ĐỐI (PROTECTED DENYLIST)

Coder Agent và các Agent tiếp theo **TUYỆT ĐỐI KHÔNG ĐƯỢC CHẠM VÀO / CHỈNH SỬA**:
1. **Bố cục tem cuộn 58×40mm**:
   - CẤM sửa các thông số: `padding: 1.2mm 2.2mm 1.6mm 2.2mm;`, `font-size: 6.5pt;`, `line-height: 1.21;`, `.roll-label-title: 8.5pt`, `width: 58mm; height: 40mm;`.
   - CẤM đổi chiều xoay hoặc landscape của tem cuộn.
2. **Quy tắc thuần văn bản & Offline**:
   - CẤM thêm bất kỳ thư viện bên ngoài, CDN, npm package mới, font mạng.
   - CẤM viết tiếng Việt có dấu vào các file `.bat` và `.ps1`.
3. **Bộ test của Tester**:
   - CẤM sửa các file test trong `tests/` để làm xanh bài test giả tạo.

---

## 📋 4. CHI TIẾT CÁC TÁC VỤ CHO CODER AGENT (CA 2)

### Nhiệm vụ 1: Triệt tiêu Header & Footer in A4 (Máy Brother & Canon)
- **Tệp chỉnh sửa**: `css/label.css`, `index.html`, `js/app.js`.
- **Thực hiện**:
  1. Trong `css/label.css`: Khai báo quy tắc `@page`:
     ```css
     @page {
       size: A4 portrait;
       margin: 0mm;
     }
     @page :first { margin: 0mm; }
     @page :left { margin: 0mm; }
     @page :right { margin: 0mm; }
     ```
  2. Trong `js/app.js`:
     - Trước khi gọi `window.print()`, tạm lưu `document.title` và gán `document.title = ''`.
     - Lắng nghe `window.onafterprint` để khôi phục lại `document.title`.
     - Đảm bảo thẻ `<style id="dynamic-page-style">` luôn được cập nhật đúng `@page { size: A4 portrait; margin: 0mm; }` khi chọn in A4.
     - Hiển thị Toast hướng dẫn cho người dùng máy Brother: *"💡 Nếu trình duyệt còn nhớ header/footer, chỉ cần bỏ tích 'Tiêu đề và chân trang' trong cửa sổ in Chrome 1 lần duy nhất."*

### Nhiệm vụ 2: Tối ưu khoảng thở Sidebar (Desktop & Mobile)
- **Tệp chỉnh sửa**: `css/app.css`.
- **Thực hiện**:
  1. Bổ sung style cho các container nhóm trong sidebar:
     ```css
     #group-glass-jar,
     #group-plastic-box,
     #group-shipping-label {
       display: flex;
       flex-direction: column;
       gap: 16px;
     }
     ```
  2. Bổ sung gap và margin chuẩn giữa `.printer-selection-section`, `.panel-header`, các `.form-body`, `details.more-details` và `.actions-wrap`.
  3. Trên thiết bị di động (`@media (max-width: 899px)`), kiểm tra và đảm bảo các ô nhập, nút bấm có padding và khoảng cách tối thiểu 12-16px, không dính sát viền hay dính lên nhau.

### Nhiệm vụ 3: Tối ưu chiều cao bản xem trước và trang in A4 (Khử trống đáy)
- **Tệp chỉnh sửa**: `css/label.css`.
- **Thực hiện**:
  1. Tinh chỉnh chiều cao và gap của Phiếu Kiện Chành Xe (`.parcel-strip-grid`):
     - Mật độ 5 thẻ (`data-per-page="5"`): Thẻ cao `53.5mm`, gap `4.5mm`.
     - Mật độ 6 thẻ (`data-per-page="6"`): Thẻ cao `44mm`, gap `4mm`.
     - Mật độ 7 thẻ (`data-per-page="7"`): Thẻ cao `37.5mm`, gap `3.5mm`.
     - Mật độ 8 thẻ (`data-per-page="8"` - Chuẩn kho): Thẻ cao `33mm`, gap `3mm` (Tổng = 285mm khít đẹp).
     - Mật độ 9 thẻ (`data-per-page="9"`): Thẻ cao `29.5mm`, gap `2.5mm`.
     - Mật độ 10 thẻ (`data-per-page="10"`): Thẻ cao `26.5mm`, gap `2mm`.
  2. Tinh chỉnh `.label-grid` (tem 2 cột hũ & hộp):
     - Thêm `align-content: space-between` hoặc điều chỉnh nhẹ chiều cao tem và gap các hàng để lấp đầy tờ A4 một cách cân đối, không bị dồn cục ở trên cùng.

### Nhiệm vụ 4: Cập nhật Tab In Ghép Đa Danh Mục (Hộp Nhựa & Phiếu Kiện)
- **Tệp chỉnh sửa**: `index.html`, `js/app.js`, `css/app.css`.
- **Thực hiện**:
  1. Trong `index.html`:
     - Tách `#section-mixed-mode` thành 3 khối giao diện riêng biệt:
       + `#mixed-group-glass`: Form thêm hũ thuỷ tinh (dung tích, quy cách, chips).
       + `#mixed-group-plastic`: Form thêm hộp nhựa (chọn mã hộp, kích thước, quy cách, số lượng tem).
       + `#mixed-group-shipping`: Form thêm đơn kiện vào danh sách in ghép trên tờ A4 (Mã HĐ, Khách hàng, SĐT, Điểm đến, Số kiện).
  2. Trong `js/app.js`:
     - Khi chuyển category hoặc mode, tự động ẩn/hiện đúng form nhóm tương ứng.
     - Cập nhật tiêu đề sidebar: "Ghép Nhiều Loại Hũ", "Ghép Nhiều Mã Hộp Nhựa", "Ghép Nhiều Đơn Kiện".
     - Xử lý thêm item vào `mixedItems` cho Hộp nhựa và Phiếu kiện:
       + Khi ở Hộp nhựa: Lưu `{ type: 'plastic-box', code, size, packing, packUnit, count }` và render đúng mẫu tem hộp nhựa GPPS khi in ghép.
       + Khi ở Phiếu kiện: Lưu `{ type: 'shipping-label', orderCode, receiverName, receiverPhone, receiverAddress, count }` và render các thẻ phiếu kiện tương ứng.

### Nhiệm vụ 5: Thiết kế lại Checkbox Phiếu Kiện Nổi Bật
- **Tệp chỉnh sửa**: `index.html`, `css/app.css`.
- **Thực hiện**:
  1. Thay thế 2 checkbox HTML trần cũ bằng thẻ **Custom Checkbox Card**:
     - Thẻ bọc có viền bo tròn 8px, nền nhẹ `var(--surface-2)`, padding `10px 12px`.
     - Ô vuông checkbox kích thước `22px x 22px`, viền `2px solid var(--border-strong)`.
     - Khi được chọn: nền chuyển xanh `var(--accent)`, hiển thị dấu tích trắng đậm nét rõ ràng.
     - Tiêu đề chữ đậm `13px`, tương phản cao, dễ nhìn từ cự ly xa hoặc trong kho tối.
     - Toàn bộ vùng thẻ có thể click để toggle trạng thái.

### Nhiệm vụ 6: Xử lý Địa Chỉ Gửi Hàng Dài Chống Vỡ Layout
- **Tệp chỉnh sửa**: `css/label.css`, `js/app.js`, `server.js`.
- **Thực hiện**:
  1. Bố cục `.pl-dest`:
     - Badge `[ GỬI VỀ ]` được hiển thị dạng inline-block hoặc flex tối ưu để khi văn bản địa chỉ xuống dòng, dòng thứ 2 và thứ 3 sẽ chạy từ sát lề trái, tiết kiệm tối đa diện tích bề ngang thay vì bị thụt lề phí phạm.
  2. Trong `js/app.js` và `server.js`:
     - Kiểm tra độ dài địa chỉ: Nếu `receiverAddress.length > 30`, tự động thêm thuộc tính/class `data-long-dest="true"` vào thẻ `.parcel-label`.
  3. Trong `css/label.css`:
     - Khai báo quy tắc cho `.parcel-label[data-long-dest="true"]`:
       + Giảm nhẹ padding của `.pl-main` (từ `0.6em` xuống `0.4em`).
       + Giảm cỡ chữ `.pl-phone` (từ `1.95em` xuống `1.75em`).
       + Giảm cỡ chữ `.pl-dest-val` (từ `1.22em` xuống `1.05em` hoặc `0.98em`), `line-height: 1.15`.
     - Đảm bảo địa chỉ dài 2-3 dòng vẫn nằm gọn gàng 100% trong khung thẻ, không bị cắt chữ, không tràn lề.

---

## 🧪 5. KỊCH BẢN KIỂM THỬ ĐỘC LẬP CHO TESTER AGENT (CA 3)

Tester Agent sẽ căn cứ vào các kịch bản sau để kiểm tra:

### 1. Kịch bản Happy Path:
- In A4 với Canon/Brother: Trang in không có thông tin URL `localhost:3000` hay ngày giờ ở góc trên/dưới.
- Xem trước tờ A4 phiếu kiện với 8 thẻ: Toàn bộ 8 thẻ phân bổ đều đặn từ đầu trang đến chân trang A4, lề đáy cân đối ~6mm, không còn khoảng trống lớn 3-4cm.
- Chuyển sang danh mục "Chai / Hộp nhựa" và bấm tab "In Ghép Nhiều Loại": Giao diện hiển thị đúng form chọn mã hộp nhựa, kích thước, quy cách (hộp/cây, cây/kiện). Thêm 2 mã hộp khác nhau vào danh sách, bản xem trước render chính xác 2 mã hộp nhựa trên cùng tờ A4.
- Chuyển sang danh mục "Phiếu kiện chành xe": 2 ô checkbox ("Đánh số kiện theo bộ" và "In thêm 1 phiếu kẹp HĐ lưu kho") hiển thị to rõ, dạng thẻ nổi bật, bấm vào bất kỳ đâu trên thẻ đều kích hoạt bật/tắt chính xác.
- Nhập địa chỉ người nhận dài 45 ký tự: *"Số 123 Nguyễn Thị Thập, P. Tân Phú, Quận 7, TP. Hồ Chí Minh (Gần chợ Tân Mỹ)"*: Thẻ phiếu kiện tự động điều chỉnh cỡ chữ, địa chỉ xuống dòng gọn gàng, không bị tràn ra ngoài viền thẻ và không bị cắt chữ.

### 2. Kịch bản Boundary & Edge Cases:
- Địa chỉ cực dài (hơn 80 ký tự): Thẻ phiếu kiện giữ vững kích thước, không bị vỡ bố cục, chữ địa chỉ thu nhỏ vừa vặn và không tràn sang trang thứ 2.
- In phiếu kiện với số lượng 1 kiện, 5 kiện, 8 kiện, 10 kiện trên A4: Mỗi trang đều giữ nguyên kích thước chuẩn, phân trang chính xác.
- Đổi qua lại giữa các tab danh mục liên tục: Dữ liệu form không bị mất, các trường hiển thị đúng danh mục hiện tại.
- Kích thước màn hình điện thoại (360px, 390px, 412px): Các thẻ trong sidebar có khoảng cách đều đặn 14-16px, không bị dính cục hoặc đè lên nhau.

### 3. Kịch bản Negative Cases & Regression:
- Bất biến tem cuộn 58×40mm: Chuyển sang máy in Xprinter, in tem cuộn hũ thuỷ tinh và hộp nhựa -> Chạy test `tests/label_geometry_test.js` phải PASS 100%, không bị lệch 1 pixel nào so với chuẩn đóng băng.
- Chạy toàn bộ test suite:
  `node tests/label_geometry_test.js`
  `node tests/storage_slip_test.js`
  `node tests/multi_fix_test.js`
  Tất cả phải đạt kết quả `PASS`.
