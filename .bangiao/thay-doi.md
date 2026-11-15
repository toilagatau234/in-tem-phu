# Báo Cáo Thay Đổi Mã Nguồn (CHANGE LOG & IMPLEMENTATION REPORT)
*Phiên bản: V2.1 — Khắc phục 6 vấn đề in ấn & giao diện*
*Người thực hiện: Coder / Implementation Agent (Ca 2)*
*Ngày thực hiện: 2026-11-15*

---

## 🐴 1. TRIẾT LÝ PONYTAIL & NGUYÊN TẮC THIẾT KẾ ĐÃ ÁP DỤNG

1. **YAGNI & Surgical Diff**:
   - Chỉ chỉnh sửa đúng 6 mục theo yêu cầu trong `ke-hoach.md` và `thiet-ke.md`.
   - Không cài đặt bất kỳ thư viện ngoài, không thêm dependencies mới, giữ nguyên 100% chế độ chạy Offline.
2. **Bảo tồn bất biến hình học (Freeze Invariants)**:
   - Toàn bộ thông số tem cuộn 58×40mm (`padding: 1.2mm 2.2mm 1.6mm 2.2mm;`, `font-size: 6.5pt;`, `line-height: 1.21;`, `.roll-label-title: 8.5pt`, `width: 58mm; height: 40mm;`) được giữ nguyên vẹn 100%, bảo đảm không lệch 1 pixel.

---

## 📝 2. DANH SÁCH TỆP MÃ NGUỒN ĐÃ THAY ĐỔI

| Tệp | Vị trí / Thành phần | Mục đích thay đổi |
|---|---|---|
| `css/label.css` | `@page` | Khử header & footer (URL `localhost:3000`, thời gian in) khi in A4 trên Chromium |
| `css/label.css` | `.parcel-strip-grid[data-per-page="5..10"]` | Tối ưu chiều cao thẻ (33mm cho 8 thẻ) và gap để lấp đầy 285mm của tờ A4, khử hẫng đáy |
| `css/label.css` | `.pl-dest`, `.parcel-label[data-long-dest="true"]` | Định dạng badge `[ GỬI VỀ ]` inline-block và tự động co giãn font khi địa chỉ > 30 ký tự |
| `css/app.css` | `#group-*` | Bổ sung gap 16px giữa các trường và nhóm form trong sidebar |
| `css/app.css` | `.custom-checkbox-card`, `.custom-checkbox-box` | Thiết kế thẻ checkbox phiếu kiện nổi bật 22×22px, viền rõ nét, phản hồi trực quan |
| `index.html` | `#group-shipping-label` | Cập nhật cấu trúc HTML cho 2 checkbox phiếu kiện dạng card nổi bật |
| `index.html` | `#section-mixed-mode` | Tách 3 khối builder: `#mixed-group-glass`, `#mixed-group-plastic`, `#mixed-group-shipping` |
| `js/app.js` | `handlePrintAction` | Tạm thời xóa `document.title` trước `window.print()` và khôi phục khi `onafterprint` |
| `js/app.js` | `buildParcelLabelHTML` | Tự động thêm `data-long-dest="true"` khi `receiverAddress.length > 30` |
| `js/app.js` | `setPrintMode`, `syncUI`, `renderMixedItemsList` | Đồng bộ tiêu đề sidebar, hiển thị đúng builder theo category, hỗ trợ thêm hộp nhựa và phiếu kiện vào `mixedItems` |
| `server.js` | `buildShippingParcelServerHTML` | Bổ sung `data-long-dest="true"` cho backend render tương thích khi gửi in từ mobile |

---

## 🔍 3. KẾT QUẢ KIỂM THỬ NỘI BỘ (SELF-VERIFICATION)

Chạy kiểm tra tất cả kịch bản test trên máy:
```bash
node tests/label_geometry_test.js
node tests/storage_slip_test.js
node tests/multi_fix_test.js
```

**Kết quả:**
- `tests/label_geometry_test.js`: **PASS 100%** (Bất biến hình học tem cuộn 58×40mm bảo toàn).
- `tests/storage_slip_test.js`: **PASS 100%** (Tem kẹp hóa đơn lưu kho hoạt động chính xác).
- `tests/multi_fix_test.js`: **PASS 6/6 bài kiểm tra**:
  - `[PASS] TEST-1-PAGE-MARGIN-ZERO`
  - `[PASS] TEST-2-SIDEBAR-GROUP-GAP`
  - `[PASS] TEST-3-OPTIMIZED-A4-HEIGHT`
  - `[PASS] TEST-4-MIXED-MODE-PER-CATEGORY`
  - `[PASS] TEST-5-HIGHLIGHT-CHECKBOX`
  - `[PASS] TEST-6-LONG-ADDRESS-LAYOUT`

---

## 🚀 4. HƯỚNG DẪN TESTER TIẾP NHẬN CA
- Đọc kỹ `.bangiao/ke-hoach.md` và `.bangiao/thay-doi.md`.
- Chạy toàn bộ test suite tự động và kiểm thử trực tiếp trên giao diện trình duyệt.
