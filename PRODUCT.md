# Product

<!-- impeccable:product-schema 1 -->

## Platform

Web (HTML5/CSS3/Vanilla JS tĩnh) kết hợp máy chủ in cục bộ Node.js nhẹ (`server.js`) chạy tại máy tính nhân viên kho.

## Stack

Nhiều file HTML/CSS/JS tĩnh, chạy offline 100%, không dùng framework, không CDN mạng. Máy chủ Node.js cục bộ (`server.js`) phục vụ API in tem cuộn qua hàng đợi FIFO, điều khiển Chrome Headless / PowerShell in trực tiếp ra driver hoặc máy in mạng.

## Users

Toàn bộ nhân viên và quản lý công ty (CÔNG TY TNHH MTV ĐẠI TÀI LỢI):
- **Máy nhân viên kho:** Đóng vai trò máy chủ trung tâm (Server), kiêm trạm in tem phụ và phiếu kiện A4 ra máy in Canon LBP6030/6040/6018L.
- **Máy quản lý:** Truy cập qua trình duyệt web mạng LAN vào máy nhân viên, in ấn giấy A4 ra máy in văn phòng Brother kết nối tại bàn quản lý.
- **Nhân viên cầm điện thoại/tablet:** Đi lại trong kho kiểm hàng, gửi lệnh in tem cuộn từ xa tới máy in tem mạng.

## Product Purpose

In tem phụ (nhãn phụ tiếng Việt) dán hũ thủy tinh, hộp nhựa GPPS (khổ tem cuộn 58×40mm & ghép nhiều tem trên tờ A4) và in phiếu kiện chành xe dán thùng carton vận chuyển (khổ A4 dải ngang 196mm & khổ cuộn 100mm).

## Positioning

Công cụ nội bộ: nhập một lần, điền hàng loạt tất cả tem; nội dung tem theo mẫu pháp lý có sẵn, không cho nhân viên sửa tùy tiện.

## Operating Context

- **Cấu hình phần cứng & Máy in thực tế:**
  1. **Máy nhân viên (Server):** Chạy `server.js` (cổng 3000), kết nối USB với máy in **Canon LBP6030/6040/6018L** (in giấy A4).
  2. **Máy quản lý (Client Desktop):** Mở trình duyệt kết nối vào máy nhân viên, kết nối USB & Wi-Fi với máy in **Brother** (in giấy A4).
  3. **Máy in tem nhãn (Dùng chung qua cáp Ethernet cắm vào Router Wi-Fi):**
     - Hiện tại: **Xprinter XP-365B** in tem cuộn **58×40mm** (Hũ thủy tinh, hộp nhựa GPPS).
     - Quy hoạch tương lai: Bổ sung máy in **iPOS** (cắm Ethernet vào router). Khi đó:
       + Máy **iPOS** sẽ nhận nhiệm vụ in tem cuộn **58×40mm**.
       + Máy **Xprinter** sẽ chuyển sang dùng khổ **100mm** (in phiếu kiện chành xe dán thùng carton).
- **Nguyên tắc phân luồng in ấn:**
  - **In giấy A4:** Máy tính Desktop nào in thì in từ máy in của chính máy tính đó! Trình duyệt web gọi `window.print()` để hiển thị popup Chrome cho người dùng chọn máy in hoặc tự động trỏ vào máy in cục bộ (Brother trên máy quản lý, Canon trên máy nhân viên). Tuyệt đối không gửi lệnh in A4 từ máy quản lý sang máy nhân viên.
  - **In tem cuộn:** Cả 2 máy tính và điện thoại đều gửi lệnh in đến máy in tem mạng chung cắm qua Router Ethernet.
- Nội dung tem giữ nguyên theo file/ảnh mẫu pháp lý (nhà sản xuất, địa chỉ, xuất xứ, số công bố).
- Người dùng chỉ nhập: số lượng tem, dung tích, quy cách (chỉ gõ số, web tự động định dạng).

## Capabilities and Constraints

- Hiện có: tem hũ thủy tinh (cuộn 58x40 & A4 2 cột), tem hộp nhựa GPPS (cuộn 58x40 & A4 2 cột), phiếu kiện chành xe dạng thẻ mỏng nằm ngang trải rộng 196mm theo bề ngang tờ A4 (1 cột duy nhất, xếp chồng 5, 6, 7, 8, 9, 10 thẻ/trang bám sát 100% file mẫu Word), tích hợp nhập nhanh 1-chạm & bookmarklet 1-click từ KiotViet, máy chủ in nội bộ `server.js` hỗ trợ in tem cuộn từ xa cho toàn bộ thiết bị.
- Sắp tới: bổ sung máy in iPOS cho khổ cuộn 58x40mm và chuyển máy in Xprinter sang khổ tem cuộn nhiệt 100mm chuyên dụng cho phiếu kiện chành xe.
- Tem phải in đúng kích thước vật lý; giao diện điều khiển ẩn khi in.

## Brand Commitments

Không có ràng buộc thương hiệu (không logo, màu, giọng điệu bắt buộc); tự do thiết kế.

## Evidence on Hand

Ảnh mẫu tem hũ thủy tinh và file tham khảo của người dùng. Không có logo, ảnh sản phẩm hay số liệu khác; không được bịa.

## Product Principles

1. Làm đúng việc trong ít bước nhất: nhìn là biết dùng để làm gì, nằm ở đâu.
2. Chỉ làm nổi bật thông tin cần nhập; phần pháp lý cố định không gây nhiễu.
3. Dùng được ngoài kho: chữ to, vùng bấm lớn, tương phản cao, thao tác bằng găng tay.
4. Khả năng mở rộng: mặt hàng và loại phiếu mới thêm vào theo cùng một khuôn.
5. Tem in ra phải chính xác tuyệt đối; xem trước phải trùng với bản in.

## Accessibility & Inclusion

Mức tối thiểu WCAG AA. Nhu cầu bổ sung đã xác nhận: ánh sáng chói (tương phản cao), đeo găng tay (vùng chạm lớn), màn hình nhỏ (responsive điện thoại), người lớn tuổi/ít quen máy tính (chữ to, ít bước, nhãn rõ).
