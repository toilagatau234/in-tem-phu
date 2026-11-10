# Hướng dẫn cho agent

Trước khi thêm hoặc sửa giao diện của dự án này:

1. Đọc `PRODUCT.md` (người dùng, bối cảnh, ràng buộc).
2. Đọc `DESIGN.md` (quy tắc thiết kế đã được người dùng duyệt). Tuân theo, không tự đổi phong cách, màu, cỡ chữ.
3. Chỉ dùng token trong `css/tokens.css` và thành phần trong `css/app.css`.
4. Nếu cần quyết định thiết kế chưa có trong `DESIGN.md`, **hỏi người dùng** rồi ghi vào `DESIGN.md`.
5. Giữ chạy offline: không CDN, không font từ mạng, không framework.
6. Không đổi nội dung pháp lý trên tem (`js/data.js`) nếu chưa được duyệt.
7. **ĐÓNG BĂNG BỐ CỤC IN TEM CUỘN 58x40MM (TUYỆT ĐỐI KHÔNG TỰ Ý CHỈNH SỬA):**
   - Đã chốt hoàn thiện bố cục in tem cuộn 58x40mm (Xprinter XP-365B) phủ kín tem, tối ưu khoảng trắng 4 góc và ngắt dòng hoàn hảo.
   - **CẤM TỰ Ý THAY ĐỔI** bất kỳ thông số nào sau đây trong cả `server.js` (`buildHTML`) và `css/label.css` (`.roll-label-inner`, `.roll-label-title`, `.roll-label-body`, `@media print`):
     - `padding: 1.2mm 2.2mm 1.6mm 2.2mm;`
     - `font-size: 6.5pt;`
     - `line-height: 1.21;`
     - `.title / .roll-label-title`: `font-size: 8.5pt; margin-bottom: 0.5mm;`
     - `.body / .roll-label-body`: `gap: 0.32mm;`
     - Khổ giấy / viewport in: `58mm x 40mm` (không xoay 180 độ, `Landscape = $false`).
   - Mọi thay đổi liên quan đến bố cục, cỡ chữ, viền lề tem cuộn **bắt buộc phải có yêu cầu rõ ràng và sự đồng ý trực tiếp từ người dùng**.
8. Khi chạy test máy in tem: Luôn in số lượng ít nhất có thể (1 tem duy nhất) tránh lãng phí tài nguyên giấy tem của kho.
9. **QUY TẮC BẮT BUỘC CHO FILE BATCH (.BAT) VÀ POWERSHELL (.PS1):**
   - **100% Tiếng Việt KHÔNG DẤU (Pure ASCII):** Tuyệt đối KHÔNG viết tiếng Việt có dấu trong file `.bat` và `.ps1` (kể cả trong `title`, `echo`, `Write-Host` hay comment). Windows `cmd.exe` và `PowerShell 5.1` khi đọc UTF-8 không BOM sẽ làm hỏng chuỗi, ngắt ngoặc kép sớm và văng lỗi cú pháp (`'ểm' is not recognized`, `AmpersandNotAllowed`).
   - Trong file `.bat`: Luôn dùng `REM` cho comment (KHÔNG dùng `::` vì dễ lỗi parser). Mọi biến đường dẫn phải luôn bọc ngoặc kép `"%~dp0..."`.
   - Không lồng lệnh tự nâng quyền `Start-Process cmd ... -Verb RunAs` trong `.bat` vì dễ gây lỗi văng khi đường dẫn có khoảng trắng.
10. **QUY TẮC NHẬN DIỆN MÁY IN ĐA THIẾT BỊ (DESKTOP CANON / BROTHER / XPRINTER):**
    - Tuyệt đối KHÔNG hardcode tên máy in A4 cố định là "Canon". Mỗi máy tính trong công ty kết nối với một máy in khác nhau (máy dùng Canon, máy dùng Brother, HP...).
    - Luôn dùng `getInstalledPrinters()` trong `server.js` để tự động phát hiện thiết bị thực tế và cập nhật giao diện web tương ứng (`Brother (A4)` hoặc `Canon (A4)`).
11. **QUY TẮC KHÓA CHIỀU IN 58x40MM CHỐNG LỖI TRÀN 2 CON TEM:**
    - Trong script in PowerShell (`scripts/print_image.ps1`): Bắt buộc kiểm tra logic `Landscape`:
      + Nếu `PaperSize.Width > PaperSize.Height` -> `Landscape = $false`
      + Nếu `PaperSize.Width < PaperSize.Height` -> `Landscape = $true`
      + Đảm bảo Bounds thực tế luôn luôn là `228 x 157` (Width=58mm, Height=40mm) trên mọi driver máy tính, triệt tiêu 100% lỗi xoay dọc tràn rãnh tem sang tem thứ 2.
    - Hướng dẫn hiệu chuẩn rãnh tem phần cứng (Gap Sensor Calibration) cho Xprinter XP-365B: Tắt nguồn -> Nhấn giữ nút FEED -> Bật nguồn -> Nghe 2 tiếng bíp thì buông tay để máy đo rãnh tem.