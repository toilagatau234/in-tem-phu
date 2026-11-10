# TÀI LIỆU THIẾT KẾ & QUY CHUẨN GIAO DIỆN (THIET-KE.MD)
> **Dự án:** In Tem Phụ & Phiếu Kiện Chành Xe  
> **Áp dụng theo:** `DESIGN.md` & `css/tokens.css`

---

## 1. HỆ THỐNG MÀU SẮC (DESIGN TOKENS)

| Token | Giá Trị Mã Màu | Mục Đích Sử Dụng |
|---|---|---|
| `--color-primary` | `#15803d` (Green 700) | Màu thương hiệu chính, nút in, trạng thái kết nối |
| `--color-primary-dark` | `#166534` (Green 800) | Trạng thái hover/active của nút chính |
| `--color-surface` | `#ffffff` | Nền thẻ, bảng điều khiển, tem in |
| `--color-bg` | `#f8fafc` | Nền toàn trang, độ tương phản dịu mắt |
| `--color-text` | `#0f172a` | Văn bản chính, độ tương phản cao đạt chuẩn WCAG AA |
| `--color-border` | `#e2e8f0` | Viền ngăn cách giữa các ô nhập và khối điều khiển |

---

## 2. QUY CHUẨN KÍCH THƯỚC VẬT LÝ VÀ BỐ CỤC IN

### 2.1. Tem cuộn nhiệt 58x40mm (Xprinter XP-365B) - ĐÃ ĐÓNG BĂNG
- Kích thước tem: `58mm` chiều rộng x `40mm` chiều cao.
- Khoảng cách lề (padding): `1.2mm 2.2mm 1.6mm 2.2mm` (Trên Phải Dưới Trái).
- Font chữ: `Times New Roman`, cỡ chữ thân `6.5pt`, line-height `1.21`.
- Tiêu đề: `8.5pt`, in hoa đậm, khoảng cách dưới `0.5mm`.
- Khoảng cách giữa các dòng body: `gap: 0.32mm`.

### 2.2. Phiếu kiện chành xe (Dải ngang 196mm A4 Canon LBP6030)
- Trải rộng toàn trang A4: Chiều rộng thẻ `196mm`.
- Mật độ in: 5, 6, 7, 8, 9, 10 thẻ/trang.
- Bố cục Impeccable 2 vùng:
  + Cột trái (~67%): Tên khách hàng to đậm, SĐT số lớn dễ nhìn, Huy hiệu `[ GỬI VỀ ]` + Địa chỉ cỡ lớn.
  + Cột phải (~33%): Số kiện lớn trên cùng (`1/12 KIỆN`), Mã hóa đơn (`HD: 33922`), Thông tin người gửi Đại Tài Lợi.

---

## 3. QUY TẮC TRẢI NGHIỆM KHO (WAREHOUSE UX)
1. Vùng chạm (Touch Target) trên điện thoại: Tối thiểu 44px - 48px, dễ bấm khi đeo găng tay.
2. Nút thao tác một chạm: Điền nhanh dung tích, quy cách, số kiện bằng các chip gợi ý.
3. Không yêu cầu gõ đơn vị: Người dùng chỉ nhập số, hệ thống tự format thành `... ml` hoặc `... hũ/thùng`.
