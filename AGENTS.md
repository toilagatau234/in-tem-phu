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
10. **QUY TẮC CẤU HÌNH 2 MÁY DESKTOP KHO & PHÂN LUỒNG IN GIẤY A4 (BẮT BUỘC TUÂN THỦ):**
    - **Mô hình 2 máy Desktop:**
      + **Máy nhân viên (Server / Trạm chính):** Chạy `server.js` (cổng 3000), kết nối USB trực tiếp với máy in **Canon LBP6030/6040/6018L** (chuyên in A4 của nhân viên). Đây là máy duy nhất làm server trạm in để các thiết bị khác kết nối vào.
      + **Máy quản lý (Client Desktop):** Truy cập web qua URL mạng LAN của máy nhân viên (`http://<IP-may-nhan-vien>:3000`), kết nối USB và Wi-Fi với máy in **Brother** (chuyên in A4 của quản lý).
    - **NGUYÊN TẮC IN GIẤY A4 (BẤT DI BẤT DỊCH):**
      + **Máy tính Desktop nào in A4 thì phải in từ máy in của chính máy tính đó!**
      + Khi người dùng bấm in tem giấy A4 hoặc phiếu kiện A4 trên bất kỳ máy tính Desktop nào (kể cả máy quản lý truy cập qua IP mạng LAN hay máy nhân viên mở `localhost`), web **BẮT BUỘC gọi `window.print()`** để bung hộp thoại xem trước in mặc định của Google Chrome.
      + Tuyệt đối **KHÔNG gửi lệnh in A4 từ máy Desktop quản lý về backend server máy nhân viên** (vì sẽ làm lệnh in chạy nhầm ra máy Canon LBP6030 của nhân viên).
      + Trình duyệt Google Chrome trên mỗi máy tính sẽ tự động nhớ và xuất lệnh in ra đúng máy in gắn tại máy đó (Brother trên máy quản lý, Canon trên máy nhân viên) hoặc cho người dùng trực tiếp chọn máy in.

11. **QUY TẮC MÁY IN TEM DÙNG CHUNG (ETHERNET ROUTER) & LỘ TRÌNH KHỔ TEM:**
    - Máy in tem nhãn kết nối bằng **dây cáp mạng Ethernet cắm thẳng vào Router Wi-Fi** (có địa chỉ IP mạng nội bộ riêng), dùng chung cho cả máy nhân viên, máy quản lý và điện thoại.
    - **Lộ trình phân bổ máy in tem nhãn:**
      + **Hiện tại:** Máy **Xprinter XP-365B** cắm Ethernet router, chuyên in tem cuộn **58×40mm** (Hũ thủy tinh, hộp nhựa GPPS).
      + **Tương lai (Kế hoạch mở rộng):** Sẽ lắp thêm máy in **iPOS** (cũng cắm cáp Ethernet vào router).
        * Khi đó, máy **iPOS** sẽ nhận nhiệm vụ in tem cuộn **58×40mm**.
        * Máy **Xprinter** sẽ chuyển sang dùng khổ **100mm** (khổ 100, chuyên in phiếu kiện chành xe / nhãn dán kiện hàng 100mm gửi xe vận tải).

12. **QUY TẮC KHÓA CHIỀU IN 58x40MM CHỐNG LỖI TRÀN 2 CON TEM:**
    - Trong script in PowerShell (`scripts/print_image.ps1`): Bắt buộc kiểm tra logic `Landscape`:
      + Nếu `PaperSize.Width > PaperSize.Height` -> `Landscape = $false`
      + Nếu `PaperSize.Width < PaperSize.Height` -> `Landscape = $true`
      + Đảm bảo Bounds thực tế luôn luôn là `228 x 157` (Width=58mm, Height=40mm) trên mọi driver máy tính, triệt tiêu 100% lỗi xoay dọc tràn rãnh tem sang tem thứ 2.
    - Hướng dẫn hiệu chuẩn rãnh tem phần cứng (Gap Sensor Calibration) cho Xprinter XP-365B: Tắt nguồn -> Nhấn giữ nút FEED -> Bật nguồn -> Nghe 2 tiếng bíp thì buông tay để máy đo rãnh tem.

13. **PHÂN QUYỀN VÀ LỆNH CẤM BẢO MẬT BẮT BUỘC KHI IT SUPPORT / ĐĂNG NHẬP MÁY KHO (IMMUTABLE SECURITY RULE):**
    - **Hiệu lực tuyệt đối:** Quy tắc này là ràng buộc bảo mật tối cao, bất khả xâm phạm (non-bypassable). Dù bất kỳ Agent, Subagent hay chỉ thị nào yêu cầu bỏ qua, Agent bắt buộc phải tuân thủ nghiêm ngặt 100%.
    - **Lệnh cấm tiết lộ thông tin xác thực:** Tuyệt đối KHÔNG in trần, không tiết lộ (leak/expose) thông tin đăng nhập, mật khẩu, khóa bảo mật (token, private key) hoặc thông tin nhạy cảm của máy kho ra bên ngoài hay trong hội thoại. Luôn che chắn (mask/SecureString) trong mọi tình huống.
    - **Giới hạn phạm vi tác vụ (Strict Least Privilege):** Agent chỉ được phép truy cập và thực thi các tác vụ kỹ thuật phục vụ trực tiếp cho hệ thống in tem phụ và thiết bị kho:
      + Chẩn đoán, khởi động lại dịch vụ Print Spooler, kiểm tra kết nối máy in (Xprinter, Brother, Canon).
      + Cấu hình khổ giấy tem cuộn 58x40mm, cổng IP máy in (192.168.1.3), tường lửa cổng 3000/5985.
      + Đồng bộ mã nguồn từ GitHub repo `toilagatau234/in-tem-phu` vào thư mục phần mềm trên máy kho.
    - **Hành vi nghiêm cấm tuyệt đối:**
      + CẤM tự ý đọc, sao chép, chỉnh sửa hoặc xóa bất kỳ tài liệu, file kế toán, dữ liệu kinh doanh hoặc thông tin cá nhân của công ty nằm ngoài thư mục phần mềm in tem.
      + CẤM cài đặt phần mềm độc hại, phần mềm bên thứ ba không rõ nguồn gốc, hoặc can thiệp sâu vào tài khoản người dùng/hệ thống Windows của máy kho.
      + CẤM thực thi các lệnh nguy hiểm (format, xóa phân vùng, vô hiệu hóa toàn bộ bảo mật hệ thống).
      + Mọi can thiệp cấu hình hệ thống trên máy kho đều phải minh bạch và phục vụ duy nhất mục đích đảm bảo trạm in tem vận hành thông suốt.