# BÀN GIAO DỰ ÁN CHO CODEX / AI AGENT (CODEX.MD)
> **Dự án:** Phần mềm In Tem Phụ Kho Hàng & Phiếu Kiện Chành Xe  
> **Đơn vị chủ quản:** CÔNG TY TNHH MTV ĐẠI TÀI LỢI  
> **Phiên bản:** Hoàn thiện ổn định (Production Ready)  
> **Người kế nhiệm:** Codex / FreeLLMAPI Agent  
> **Mục tiêu tài liệu:** Giúp agent tiếp quản nắm bắt 100% kiến trúc, quy tắc, thiết kế và các ràng buộc cốt tử của dự án, đảm bảo **tuyệt đối không làm sai lệch** logic và bố cục đã chốt với người dùng.

---

## 1. TỔNG QUAN & BỐI CẢNH DỰ ÁN

### 1.1. Mục đích sản phẩm
Phần mềm web chuyên dụng chạy nội bộ cho nhân viên kho của **CÔNG TY TNHH MTV ĐẠI TÀI LỢI** (Địa chỉ: 716 Nguyễn Huệ, Phường Mỹ Trà, Tỉnh Đồng Tháp):
1. **In tem phụ (nhãn phụ tiếng Việt) dán hũ thủy tinh:** In cuộn nhiệt 58×40mm hoặc in ghép nhiều tem trên tờ A4.
2. **In tem hộp nhựa GPPS:** Theo chuẩn pháp lý quy cách đóng gói (hộp/cây, cây/kiện) và thông tin cơ sở sản xuất / phân phối.
3. **In phiếu gửi kiện chành xe:** Dán thùng carton gửi nhà xe (dải ngang 196mm xếp tầng 5–10 thẻ/trang A4 Canon LBP6030).
4. **In từ xa bằng điện thoại:** Nhân viên cầm điện thoại trong kho bấm "GỬI IN", máy chủ Node.js trên máy tính tự động kích hoạt máy in chạy ngay lập tức mà không cần ai ngồi trực máy tính.

### 1.2. Môi trường & Người dùng thực tế
- **Đối tượng:** Nhân viên kho, có người lớn tuổi, ít rành công nghệ, tay đeo găng tay lao động, làm việc trong điều kiện ánh sáng chói hoặc thiếu sáng.
- **Thiết bị:** Máy tính bàn kho (màn hình lớn), laptop, và điện thoại thông minh (iOS/Android) kết nối chung mạng Wi-Fi nội bộ.
- **Yêu cầu UI:** Chữ to rõ, nút bấm lớn (tối thiểu 44–48px), tương phản cao, thao tác 1–2 chạm là in được ngay.

---

## 2. NGUYÊN TẮC BẤT DI BẤT DỊCH (CRITICAL CONSTRAINTS - ĐỌC KỸ TRƯỚC KHI SỬA)

Codex **BẮT BUỘC TUÂN THỦ** các nguyên tắc sau:

### ⚠️ ĐIỀU 1: ĐÓNG BĂNG BỐ CỤC IN TEM CUỘN 58x40MM (TUYỆT ĐỐI CẤM SỬA)
- Đã chốt hoàn thiện bố cục in tem cuộn 58×40mm (máy in Xprinter XP-365B) phủ kín tem, tối ưu khoảng trắng 4 góc và ngắt dòng hoàn hảo.
- **CẤM TỰ Ý THAY ĐỔI** bất kỳ thông số nào sau đây trong cả `server.js` (`buildHTML`) và `css/label.css` (`.roll-label-inner`, `.roll-label-title`, `.roll-label-body`, `@media print`):
  - `padding: 1.2mm 2.2mm 1.6mm 2.2mm;`
  - `font-size: 6.5pt;`
  - `line-height: 1.21;`
  - `.title / .roll-label-title`: `font-size: 8.5pt; margin-bottom: 0.5mm;`
  - `.body / .roll-label-body`: `gap: 0.32mm;`
  - Khổ giấy / viewport in: `58mm x 40mm` (không xoay 180 độ, `Landscape = $false`).
- Mọi thay đổi liên quan đến bố cục, cỡ chữ, viền lề tem cuộn **bắt buộc phải có yêu cầu rõ ràng và sự đồng ý trực tiếp từ người dùng**.

### ⚠️ ĐIỀU 2: GIỮ NGUYÊN NỘI DUNG PHÁP LÝ (`js/data.js`)
- Nội dung pháp lý (Tên công ty, địa chỉ, xuất xứ, số tự công bố, tiêu chuẩn cảnh báo) được bảo hộ pháp lý. Không được tự ý sửa đổi khi chưa có lệnh.

### ⚠️ ĐIỀU 3: NGUYÊN TẮC 100% OFFLINE & NO-FRAMEWORK
- **KHÔNG DÙNG CDN** (không nạp link Google Fonts, không CDN Bootstrap, Tailwind, FontAwesome hay jQuery).
- **KHÔNG DÙNG FRAMEWORK** (không React, Vue, Angular, Svelte).
- Toàn bộ là HTML5, CSS3 chuẩn (Design Tokens) và Vanilla JavaScript ES6+. Tất cả icon là SVG nội tuyến có sẵn trong file. Web phải chạy bình thường khi rút toàn bộ dây mạng Internet.

### ⚠️ ĐIỀU 4: TUÂN THỦ DESIGN SYSTEM TRONG `DESIGN.md` VÀ `css/tokens.css`
- Chỉ dùng các token màu sắc, font, spacing đã khai báo trong `css/tokens.css`.
- Màu nhấn chủ đạo: **Xanh lá đậm kho hàng** (`--color-primary: #15803d` / `--color-primary-dark: #166534`).
- Không chèn CSS inline tùy tiện hoặc đổi màu làm rối giao diện.

### ⚠️ ĐIỀU 5: TIẾT KIỆM TÀI NGUYÊN KHI TEST MÁY IN
- Khi viết script kiểm tra hoặc test lệnh in thật ra máy in phần cứng, **luôn để số lượng nhỏ nhất có thể (1 tem hoặc 1 trang)** để tránh hao phí giấy in và cuộn decal của kho.

### ⚠️ ĐIỀU 6: BẮT BUỘC DÙNG 100% TIẾNG VIỆT KHÔNG DẤU TRONG SCRIPT BATCH (.BAT) & POWERSHELL (.PS1)
- **Tuyệt đối KHÔNG viết tiếng Việt có dấu** trong file `.bat` và `.ps1` (kể cả trong `title`, `echo`, `Write-Host` hay comment).
- **Lý do kỹ thuật cốt tử:** `cmd.exe` và `PowerShell 5.1` mặc định trên Windows khi đọc file UTF-8 không có BOM sẽ phân giải byte sai, làm hỏng chuỗi lệnh, hiểu nhầm byte dấu thành lệnh (`'ểm' is not recognized`) hoặc ngắt chuỗi sớm khiến ký tự `&` bị lỗi cú pháp (`The ampersand (&) character is not allowed`).
- Trong file `.bat`:
  + Dùng `REM` thay vì `::` cho comment (tránh lỗi parser trong khối lệnh).
  + Luôn bọc ngoặc kép cho mọi đường dẫn `%~dp0` (ví dụ `"%~dp0index.html"`).
  + Không nhúng các lệnh tự nâng quyền phức tạp (`Start-Process cmd ... -Verb RunAs`) làm văng file batch khi đường dẫn có khoảng trắng.

### ⚠️ ĐIỀU 7: KHÔNG HARDCODE TÊN MÁY IN A4 (TỰ ĐỘNG PHÁT HIỆN CANON / BROTHER)
- Mỗi máy tính desktop tại các phòng ban kết nối với máy in văn phòng khác nhau: Máy phòng kế toán dùng Brother (ví dụ `Brother HL-L2321D...`), máy văn phòng khác dùng Canon (`Canon LBP6030...`).
- Tuyệt đối KHÔNG hardcode cứng tên máy in A4 trong `server.js` hoặc giao diện.
- Luôn sử dụng hàm `getInstalledPrinters()` quét từ Windows để tự nhận diện hãng máy và hiển thị `Brother (A4)` hoặc `Canon (A4)` linh hoạt trên giao diện web.

### ⚠️ ĐIỀU 8: KHÓA CHIỀU IN 58x40MM & HIỆU CHUẨN CẢM BIẾN RÃNH TEM
- **Khóa Bounds 228x157 trong PowerShell (`print_image.ps1`):** Luôn áp dụng logic tự động đảo `Landscape` nếu driver trên máy khách định nghĩa Width < Height:
  ```powershell
  if ($doc.DefaultPageSettings.PaperSize.Width -gt $doc.DefaultPageSettings.PaperSize.Height) {
      $doc.DefaultPageSettings.Landscape = $false
  } else {
      $doc.DefaultPageSettings.Landscape = $true
  }
  ```
  Điều này bảo đảm Bounds thực tế luôn là `228 x 157` (58×40mm) trên mọi phiên bản driver, triệt tiêu 100% lỗi xoay dọc tràn qua 2 tem.
- **Hiệu chuẩn cảm biến phần cứng (Gap Sensor Calibration):** Khi thay máy hoặc cuộn tem mới bị lệch rãnh: Tắt nguồn -> Giữ nút FEED -> Bật nguồn -> Đợi 2 tiếng bíp buông tay để máy đo rãnh tem.

---

## 3. BẢN ĐỒ CẤU TRÚC CODEBASE

```text
in-tem-phu/
├── index.html                  # Giao diện chính (Header trung tâm, 2 cột Desktop, mobile drawer)
├── server.js                   # Node.js server (Port 3000): nhận lệnh in từ mobile, SSE, queue, Chrome headless
├── PRODUCT.md                  # Tài liệu định hướng sản phẩm, đối tượng người dùng, ngữ cảnh kho
├── DESIGN.md                   # Hệ thống quy tắc thiết kế đã được người dùng duyệt
├── AGENTS.md                   # Chỉ dẫn và các lệnh cấm dành cho AI Agent
├── CODEX.md                    # File bàn giao chi tiết cho Codex (file này)
├── HUONG-DAN-SU-DUNG.txt       # Hướng dẫn sử dụng cho nhân viên kho
│
├── css/
│   ├── tokens.css              # Design tokens: màu sắc, typography, spacing, radius, dark mode vars
│   ├── app.css                 # Layout giao diện, header, controls cột trái, responsive mobile/desktop
│   └── label.css               # CSS in ấn vật lý (mm/pt): A4 grid, cuộn 58x40, phiếu kiện chành xe 196mm
│
├── js/
│   ├── data.js                 # Dữ liệu pháp lý: window.TEM (glassJar, plasticBox, shippingLabel)
│   └── app.js                  # Logic UI: render preview, in browser, gọi API mobile print, SSE client
│
├── scripts/
│   ├── print_image.ps1         # PowerShell in ảnh trực tiếp ra driver Xprinter/Canon (System.Drawing)
│   ├── doi_ip.ps1              # Tool đổi IP máy in mạng LAN bằng PowerShell
│   └── setup_xprinter.ps1      # Tool tự động tạo cổng Standard TCP/IP và cài đặt driver Xprinter
│
├── driver/                     # Driver gốc của máy in Xprinter XP-365B
├── test_mobile.js              # Script test độ phản hồi responsive mobile bằng Chrome CDP
└── *.bat                       # Các file batch 1-click cho người dùng Windows tại kho:
    ├── Mo-Phan-Mem-In-Tem.bat          # Mở index.html trên trình duyệt
    ├── Khoi-Dong-In-Qua-Dien-Thoai.bat # Bật Node server + hiển thị IP & QR code cho điện thoại
    ├── start_server.bat                # Khởi động server nền
    ├── Tat-May-Chu-In.bat              # Tắt tiến trình server Node.js
    ├── Cau-Hinh-May-In-Xprinter.bat    # Chạy cấu hình máy in Xprinter
    └── Doi-IP-May-In.bat               # Đổi IP máy in nhanh
```

---

## 4. CHI TIẾT CÁC DANH MỤC TEM & TÍNH NĂNG CHÍNH

### 4.1. Tem Hũ Thủy Tinh (`glass-jar`)
- **Khổ in hỗ trợ:**
  - **Máy Xprinter XP-365B:** Tem cuộn 58×40mm.
  - **Máy in văn phòng A4 (Canon, Brother...):** Tự động nhận diện thiết bị thực tế trên từng máy desktop qua API `/api/printers` hoặc localStorage, hỗ trợ 5 mật độ tem: 6, 8, 10 (chuẩn), 12, 14 tem/trang.
- **2 Chế độ in:**
  1. *In đồng loạt 1 loại:* Chọn dung tích (chọn nhanh hoặc gõ số tự thêm "ml"), nhập quy cách (gõ số tự thêm "hũ/thùng"), số lượng tem.
  2. *In ghép nhiều loại:* Bấm thêm dòng để in nhiều loại hũ khác nhau trên cùng 1 mẻ (VD: 2 tem 75ml, 3 tem 200ml, 5 tem 500ml).

### 4.2. Tem Hộp Nhựa GPPS (`plastic-box`)
- **Khổ in hỗ trợ:** Tem cuộn 58×40mm & Giấy A4 Canon.
- **Đặc thù:** Danh mục mã hàng phong phú (`HM.100`, `HM.50`, `T.1688`, `V.138`...), chọn nhanh là tự động điền kích thước chuẩn (có tiền tố đường kính `Ø`).
- **Quy cách đóng gói linh hoạt:** Hỗ trợ 2 đơn vị: `hộp/cây` hoặc `cây/kiện` (tự động ghép format chuẩn: `X hộp/cây, Y cây/kiện`).
- **Thông tin pháp lý:** Cơ sở sản xuất Nhật Vương (Ấp 1, Xã Tân Vĩnh Lộc) và đơn vị phân phối Đại Tài Lợi.

### 4.3. Phiếu Kiện Chành Xe (`shipping-label`)
- **Khổ in:** Giấy A4 Canon (mực laser đen trắng), dải ngang rộng 196mm.
- **Mật độ:** 5, 6, 7, 8 (chuẩn mỏng), 9, 10 thẻ/trang A4.
- **Bố cục 2 vùng rõ ràng (Impeccable Design ~67% / 33%):**
  - *Cột trái (~67% - Người nhận & Điểm đến):* Tên khách to đậm (`.pl-name`), SĐT số lớn dễ nhìn (`.pl-phone`), Huy hiệu đen `[ GỬI VỀ ]` + Địa chỉ cỡ lớn (`.pl-dest`).
  - *Cột phải (~33% - Quản lý vận đơn & Người gửi):* Số kiện lớn trên cùng (`1/12 KIỆN` hoặc `12 KIỆN`), Mã hóa đơn (`HD: ...`), Thông tin người gửi (`DTL - 0858 105 272` hoặc tùy chọn ẩn người gửi).
- **Nhập nhanh KiotViet:** Hỗ trợ dán văn bản hoặc bookmarklet 1-click tự bóc tách mã hóa đơn, tên, số điện thoại, địa chỉ, số kiện.

---

## 5. CƠ CHẾ HOẠT ĐỘNG IN TỪ XA QUA ĐIỆN THOẠI (`server.js`)

Đây là tính năng quan trọng nhất của hệ thống backend. Quy trình diễn ra như sau:

```mermaid
sequenceDiagram
    participant Mobile as Điện thoại (Web Browser)
    participant Server as Node.js Server (Port 3000)
    participant Chrome as Chrome Headless (CDP)
    participant PS as PowerShell (print_image.ps1)
    participant Printer as Máy in (Xprinter / Canon)
    participant Desktop as Màn hình PC (Web Browser)

    Mobile->>Server: POST /api/print-job (JSON dữ liệu tem)
    Server->>Server: Đẩy vào FIFO printQueue
    Server-->>Desktop: SSE broadcast: Có lệnh in mới (hiển thị thông báo)
    Server->>Chrome: Render HTML tem -> Chụp ảnh PNG siêu nét (scale 3.125)
    Server->>PS: Gọi print_image.ps1 với file PNG và số lượng bản in
    PS->>Printer: Gửi luồng in đồ họa trực tiếp qua driver Windows
    Server-->>Mobile: Trả về kết quả thành công / vị trí hàng đợi
    Server-->>Desktop: SSE broadcast: In hoàn tất (SUCCESS)
```

### Điểm kỹ thuật cốt lõi trong `server.js` & `print_image.ps1`:
1. **Hàng đợi FIFO (`printQueue`):** Khi nhiều người bấm in cùng lúc từ các điện thoại, hệ thống tự động xếp hàng và in tuần tự, giãn cách 200ms giữa các job, chống xung đột tài nguyên máy in và cổng mạng.
2. **Kích thước ảnh render:** Chiều rộng 219px, cao 151px với `deviceScaleFactor: 3.125` tương ứng đúng tỷ lệ khổ vật lý 58×40mm ở độ phân giải 203 DPI.
3. **PowerShell `Landscape = $false`:** Trong .NET Windows Forms, khổ 58×40mm có `Width=228` (58mm) và `Height=157` (40mm). Bắt buộc giữ `Landscape = $false`. Nếu đổi thành `$true`, .NET sẽ đảo thành Width 157, Height 228 khiến tem bị in dọc và tràn qua 2 tem!
4. **Đánh số thứ tự tem tự động:** Khi in nhiều tem cuộn (VD: in 10 tem), PowerShell tự đóng dấu góc `1/10`, `2/10`, ..., `10/10` rõ nét.

---

## 6. DANH SÁCH FILE BATCH & TIỆN ÍCH HỆ THỐNG

| Tên File | Công Dụng |
|---|---|
| `Mo-Phan-Mem-In-Tem.bat` | Khởi chạy giao diện in tem trực tiếp trên trình duyệt máy tính |
| `Khoi-Dong-In-Qua-Dien-Thoai.bat` | Chạy Node.js server, tự lấy IP Wi-Fi và vẽ mã QR ra màn hình Console để quét |
| `start_server.bat` | Khởi động server Node.js ở chế độ nền |
| `Tat-May-Chu-In.bat` | Tắt hoàn toàn tiến trình Node.js server đang chạy trên máy |
| `Cau-Hinh-May-In-Xprinter.bat` | Hỗ trợ cài driver và cấu hình khổ tem 58x40 ban đầu |
| `Doi-IP-May-In.bat` | Nhập IP mới khi máy in đổi mạng Wi-Fi hoặc router cấp IP khác |

---

## 7. CHECKLIST KIỂM TRA DÀNH CHO CODEX TRƯỚC KHI BÀN GIAO CODE

Mỗi khi thực hiện một yêu cầu mới từ người dùng, Codex hãy tự kiểm tra danh sách sau:
- [ ] Không làm thay đổi bất kỳ thuộc tính nào trong danh sách ĐÓNG BĂNG tem cuộn 58×40mm.
- [ ] Không làm mất tính năng chạy offline (không import thư viện CDN bên ngoài).
- [ ] Giao diện responsive trên mobile vẫn hiển thị hoàn hảo, không bị thanh cuộn ngang trang ngoài ý muốn.
- [ ] Nút bấm, ô nhập trên mobile giữ kích thước tối thiểu từ 44px trở lên.
- [ ] Không làm thay đổi nội dung pháp lý đã duyệt trong `js/data.js`.
- [ ] Nếu sửa liên quan đến backend `server.js` hoặc script in, luôn kiểm tra hàm bắt lỗi (`uncaughtException`, `unhandledRejection`) để server không bao giờ bị crash.
- [ ] Mọi file `.bat` và `.ps1` phải giữ 100% tiếng Việt không dấu (Pure ASCII), không dùng `::` trong batch.
- [ ] Tên máy in văn phòng A4 không bị hardcode cứng, luôn tương thích tự động cả Brother và Canon.
- [ ] Khổ in tem cuộn 58x40 luôn được bảo vệ bởi logic 2 chiều (`Landscape = false/true` tùy Width vs Height) giữ Bounds `228x157`.
- [ ] Khi chạy thử nghiệm in ấn, luôn chọn số lượng tem = 1 để tiết kiệm giấy in.

---
*Tài liệu này được tạo bởi Antigravity để đồng bộ và chuyển giao toàn diện cho Codex. Hãy giữ gìn tài liệu này luôn cập nhật khi có quyết định thiết kế mới từ người dùng.*
