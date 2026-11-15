# Tài Liệu Thiết Kế (DESIGN / SPECIFICATION)
*Phiên bản: V2.1 - Tối ưu 6 điểm khắc phục theo yêu cầu người dùng*

---

## 1. Mục Tiêu Thiết Kế
1. **Khử triệt để Header & Footer rác khi in A4**: Xóa dòng `localhost:3000` và thời gian in trên các dòng máy in văn phòng (Brother / Canon).
2. **Khoảng thở trực quan Sidebar**: Đảm bảo toàn bộ các thẻ (card), trường dữ liệu (field) trên sidebar desktop và mobile đều có khoảng cách phân tách thoáng đãng (16px), không dính cục vào nhau.
3. **Lấp đầy trang A4 cân đối**: Tinh chỉnh chiều cao và gap của các thẻ phiếu kiện chành xe và tem phụ A4 để tận dụng tối đa chiều cao 297mm của tờ A4, xóa bỏ cảm giác hụt hẫng trống đáy 3-4cm.
4. **Tab In Ghép Nhiều Loại theo Danh Mục**:
   - Khi chọn Hũ thuỷ tinh: Form thêm hũ (dung tích ml, quy cách hũ/thùng).
   - Khi chọn Chai/Hộp nhựa: Form thêm hộp nhựa (chọn mã hộp, kích thước, quy cách hộp/cây hoặc cây/kiện).
   - Khi chọn Phiếu kiện: Hiển thị hướng dẫn hoặc hỗ trợ ghép nhiều đơn kiện trên 1 tờ A4.
5. **Checkbox Phiếu Kiện Nổi Bật**: Biến ô checkbox nhỏ 16px thành thẻ lựa chọn nổi bật (Checkbox Card / Custom Switch) với kích thước lớn 20-22px, màu sắc tương phản cao, vùng chạm ngón tay êm ái.
6. **Địa Chỉ Gửi Hàng Dài Chống Vỡ Layout**: Tinh chỉnh cấu trúc `[ GỬI VỀ ]` và dòng địa chỉ, tự động hạ cỡ chữ thông minh khi địa chỉ > 32 ký tự, không bao giờ bị cắt chữ hay văng khỏi khung thẻ 196mm.

---

## 2. Chi Tiết Thiết Kế Từng Điểm

### Điểm 1: Khử Header & Footer khi in A4
- **CSS `@page` chuẩn Chromium**:
  ```css
  @page {
    size: A4 portrait;
    margin: 0mm;
  }
  @page :left { margin: 0mm; }
  @page :right { margin: 0mm; }
  @page :first { margin: 0mm; }
  ```
- **JavaScript Hook**:
  - Khi bấm in A4, `document.title` được tạm thời xóa rỗng trước `window.print()` và khôi phục ngay sau khi in xong.
  - Thêm chú thích gợi ý tinh tế cho người dùng máy in Brother trong giao diện hoặc toast khi in.

### Điểm 2: Khoảng thở Sidebar (Desktop & Mobile)
- Thêm quy tắc CSS cho các nhóm trường trong sidebar:
  ```css
  #group-glass-jar,
  #group-plastic-box,
  #group-shipping-label {
    display: flex;
    flex-direction: column;
    gap: var(--space-3, 16px);
  }
  ```
- Thống nhất gap giữa `.printer-selection-section`, `.panel-header`, `.form-body`, `details.more-details` và `.actions-wrap` là `16px` trên desktop và `14px` trên điện thoại.

### Điểm 3: Tối ưu Chiều Cao Thẻ A4 (Khử Trống Đáy)
- **Tờ A4**: Cao 297mm, trừ lề `padding: 6mm 6mm` -> Chiều cao khả dụng 285mm.
- **Bảng thông số chiều cao mới cho Phiếu Kiện Chành Xe**:
  - 5 thẻ: Chiều cao `53.5mm`, gap `4.5mm` (Tổng = 285.5mm).
  - 6 thẻ: Chiều cao `44mm`, gap `4mm` (Tổng = 284mm).
  - 7 thẻ: Chiều cao `37.5mm`, gap `3.5mm` (Tổng = 283.5mm).
  - 8 thẻ: Chiều cao `33mm`, gap `3mm` (Tổng = 285mm - Chuẩn khít).
  - 9 thẻ: Chiều cao `29.5mm`, gap `2.5mm` (Tổng = 285.5mm).
  - 10 thẻ: Chiều cao `26.5mm`, gap `2mm` (Tổng = 283mm).
- **Tem 2 cột (.label-grid)**: Bổ sung `align-content: space-between` hoặc tăng chiều cao nhẹ mỗi tem để tờ A4 luôn phủ kín đều đặn từ đỉnh tới đáy.

### Điểm 4: Tab In Ghép Đa Danh Mục
- Trong `#section-mixed-mode`:
  - Thêm container `#mixed-group-glass`: Chứa form nhập dung tích, quy cách, chips hũ thuỷ tinh.
  - Thêm container `#mixed-group-plastic`: Chứa form chọn mã hộp nhựa, kích thước, quy cách (hộp/cây, cây/kiện) và số tem.
  - Thêm container `#mixed-group-shipping`: Chứa form thêm đơn kiện hàng (Mã HĐ, Khách hàng, SĐT, Điểm đến, Số kiện) để ghép nhiều đơn lên 1 tờ A4.
- Tự động hiển thị đúng form theo `state.category` khi người dùng bấm qua lại giữa các loại hàng.

### Điểm 5: Thẻ Checkbox Nổi Bật Trong Phiếu Kiện
- Cấu trúc:
  ```html
  <label class="custom-checkbox-card">
    <input type="checkbox" id="shipping-numbering-toggle" checked>
    <span class="custom-checkbox-box">
      <svg class="check-icon" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>
    </span>
    <div class="checkbox-text-group">
      <span class="checkbox-title">Đánh số kiện theo bộ (Kiện 1/3, 2/3...)</span>
      <span class="checkbox-desc">Tự động in số thứ tự từng kiện</span>
    </div>
  </label>
  ```
- Kích thước ô check: `22px x 22px`, viền `2px solid var(--border-strong)`.
- Khi check: Nền `var(--accent)`, icon SVG trắng nét đậm `3px`.
- Card bọc: `background: var(--surface-2)`, `border: 1px solid var(--border)`, bo góc `var(--radius)`, padding `10px 12px`. Hover đổi màu viền, active phản hồi nhanh.

### Điểm 6: Địa Chỉ Gửi Hàng Dài Chống Vỡ Layout
- Bố cục `.pl-dest`:
  - Badge `[ GỬI VỀ ]` đặt inline với chữ địa chỉ hoặc dạng flex thông minh:
    ```css
    .pl-dest {
      border-top: calc(var(--rule) * 1.5) solid #000000;
      padding-top: 0.35em;
      min-width: 0;
    }
    .pl-dest .pl-field-label {
      display: inline-block;
      vertical-align: middle;
      background: #000000;
      color: #ffffff;
      padding: 0.12em 0.5em;
      border-radius: 0.3em;
      font-size: 0.72em;
      font-weight: 800;
      margin-right: 0.4em;
    }
    .pl-dest-val {
      font-size: 1.15em;
      font-weight: 800;
      line-height: 1.18;
      overflow-wrap: anywhere;
    }
    ```
  - Khi địa chỉ dài (> 30 ký tự): gán thuộc tính `data-long-dest="true"`:
    `.parcel-label[data-long-dest="true"] .pl-dest-val { font-size: 0.98em; line-height: 1.12; }`
    `.parcel-label[data-long-dest="true"] .pl-phone { font-size: 1.75em; }`
  - Đảm bảo địa chỉ dù dài 2-3 dòng vẫn hiển thị trọn vẹn, không cắt chữ, không tràn lề.
