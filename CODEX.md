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
3. **In phiếu gửi kiện chành xe:** Dán thùng carton gửi nhà xe (dải ngang 196mm xếp tầng 5–10 thẻ/trang A4 hoặc in cuộn nhiệt khổ 100mm).
4. **In từ xa bằng điện thoại / máy tính khác:** Nhân viên cầm điện thoại trong kho bấm "GỬI IN", máy in tem mạng tự động in ngay lập tức mà không cần ai ngồi trực máy tính.

### 1.2. Môi trường, Người dùng & Sơ đồ Thiết bị Kho (Hardware & Network Topology)
Trong kho có hạ tầng thiết bị thực tế như sau:

```text
               ┌────────────────────────────────────────────────────────┐
               │              ROUTER WI-FI / SWITCH NỘI BỘ             │
               └──────────┬──────────────────┬─────────────────┬────────┘
                          │                  │                 │
              (Dây mạng Ethernet)   (Dây mạng Ethernet)   (Sóng Wi-Fi)
                          │                  │                 │
            ┌─────────────┴──────────┐       │       ┌─────────┴─────────────┐
            │ MÁY IN TEM XPRINTER    │       │       │ ĐIỆN THOẠI / TABLET   │
            │ (Hiện tại: 58×40mm,    │       │       │ (Nhân viên kiểm hàng) │
            │  Tương lai: Khổ 100mm) │       │       └───────────────────────┘
            └────────────────────────┘       │
                                             │
            ┌────────────────────────────────┴───────┐
            │ MÁY IN TEM iPOS (Sẽ setup sau)        │
            │ (Dùng in tem cuộn 58×40mm tương lai)   │
            └────────────────────────────────────────┘

       ┌───────────────────────────────┐        ┌───────────────────────────────┐
       │     MÁY NHÂN VIÊN (SERVER)    │        │    MÁY QUẢN LÝ (CLIENT PC)    │
       │  - Đóng vai trò máy chủ trạm  │  LAN   │  - Truy cập web qua URL LAN   │
       │    chạy server.js (Port 3000) │◄──────►│    http://<IP-nhan-vien>:3000 │
       │  - Kết nối USB trực tiếp với: │ (HTTP) │  - Kết nối USB & Wi-Fi với:   │
       │    Canon LBP6030/6040/6018L   │        │    Máy in Brother (A4)        │
       │    (Chuyên in giấy A4)        │        │    (Chuyên in giấy A4)        │
       └───────────────────────────────┘        └───────────────────────────────┘
```

1. **Máy nhân viên (Server duy nhất):**
   - Chạy tiến trình `server.js` (port 3000) làm máy chủ trung tâm để tất cả máy khác (máy quản lý, điện thoại) kết nối vào sử dụng.
   - Kết nối cổng **USB trực tiếp** với máy in **Canon LBP6030/6040/6018L** (chuyên in giấy A4 tem phụ và phiếu kiện A4 cho nhân viên).
2. **Máy quản lý (Client Desktop):**
   - Đóng vai trò Client, mở trình duyệt truy cập vào link web server máy nhân viên (`http://<IP-may-nhan-vien>:3000`).
   - Kết nối qua **cổng USB và Wi-Fi** với máy in văn phòng **Brother** (chuyên in giấy A4 tem phụ và phiếu kiện A4 cho quản lý).
3. **Máy in tem nhãn (Dùng chung cho cả kho qua cáp Ethernet Router Wi-Fi):**
   - Cắm **dây cáp mạng Ethernet trực tiếp vào Router Wi-Fi** (có địa chỉ IP LAN riêng, ví dụ `192.168.1.3`), dùng chung cho cả 2 máy tính và điện thoại.
   - **Hiện tại:** Máy **Xprinter XP-365B** đang in tem cuộn **58×40mm** (tem hũ thủy tinh, tem hộp nhựa GPPS).
   - **Quy hoạch tương lai:** Sẽ lắp thêm máy in **iPOS** (cũng cắm Ethernet vào router Wi-Fi). Khi đó:
     * Máy **iPOS** sẽ đảm nhận in tem cuộn **58×40mm**.
     * Máy **Xprinter** sẽ chuyển sang dùng khổ **100mm** (khổ 100, chuyên in phiếu kiện chành xe / nhãn dán kiện hàng 100mm gửi xe vận tải).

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

### ⚠️ ĐIỀU 7: QUY TẮC IN GIẤY A4 CỤC BỘ CHO TỪNG MÁY TÍNH DESKTOP (LOCAL BROWSER PRINT)
- **Vấn đề cốt tử cần triệt tiêu:** Máy quản lý mở web qua IP server máy nhân viên (`http://192.168.1.x:3000`), nếu frontend nhầm máy quản lý là thiết bị di động (mobile) rồi gửi API `/api/print-job` về server máy nhân viên, thì lệnh in A4 sẽ bị máy Canon LBP6030 của nhân viên in ra, thay vì máy Brother của quản lý!
- **Quy tắc bắt buộc:**
  + **Bất kỳ máy tính Desktop nào (kể cả máy nhân viên hay máy quản lý truy cập qua link) khi bấm in giấy A4 (tem A4 hoặc phiếu kiện A4) thì PHẢI in từ máy in của chính máy tính đó!**
  + Web kích hoạt hộp thoại in mặc định của trình duyệt (`window.print()`).
  + Hộp thoại Chrome Print Preview hiển thị để người dùng chọn máy in, hoặc trình duyệt Google Chrome trên từng máy tính sẽ tự động nhớ và xuất lệnh in thẳng ra máy in cục bộ kết nối tại máy đó:
    * Máy quản lý in thẳng ra máy in **Brother** (USB/Wi-Fi tại bàn quản lý).
    * Máy nhân viên in thẳng ra máy in **Canon LBP6030/6040/6018L** (USB tại bàn nhân viên).
  + **Tuyệt đối KHÔNG gửi lệnh in giấy A4 từ máy Desktop quản lý về backend server máy nhân viên.**

### ⚠️ ĐIỀU 8: QUY TẮC MÁY IN TEM DÙNG CHUNG QUA ETHERNET ROUTER & LỘ TRÌNH KHỔ TEM
- Máy in tem cắm dây cáp mạng Ethernet vào Router Wi-Fi chung, cả 2 máy tính và điện thoại đều có thể gửi lệnh in tem cuộn qua máy in tem mạng này.
- **Lộ trình quy hoạch khổ tem:**
  + Hiện tại: Máy **Xprinter XP-365B** cắm cáp Ethernet router, in tem cuộn **58×40mm**.
  + Sắp tới: Sẽ lắp thêm máy in **iPOS** (cắm cáp Ethernet router). Khi setup iPOS xong:
    * Chuyển toàn bộ tác vụ in tem cuộn **58×40mm** sang máy **iPOS**.
    * Chuyển máy **Xprinter** sang dùng khổ **100mm** (khổ 100, chuyên in phiếu kiện chành xe / nhãn dán kiện dán thùng carton vận chuyển).

### ⚠️ ĐIỀU 9: KHÓA CHIỀU IN 58x40MM & HIỆU CHUẨN CẢM BIẾN RÃNH TEM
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
  - **Máy in tem cuộn nhiệt (Dùng chung qua Ethernet Router):**
    * *Hiện tại:* Máy **Xprinter XP-365B** in tem cuộn **58×40mm**.
    * *Tương lai:* Chuyển sang máy in **iPOS** in tem cuộn **58×40mm**.
  - **Máy in văn phòng A4 (Canon, Brother...):** Tự động nhận diện và in cục bộ trên từng máy desktop qua `window.print()`, hỗ trợ 5 mật độ tem: 6, 8, 10 (chuẩn), 12, 14 tem/trang.
- **2 Chế độ in:**
  1. *In đồng loạt 1 loại:* Chọn dung tích (chọn nhanh hoặc gõ số tự thêm "ml"), nhập quy cách (gõ số tự thêm "hũ/thùng"), số lượng tem.
  2. *In ghép nhiều loại:* Bấm thêm dòng để in nhiều loại hũ khác nhau trên cùng 1 mẻ (VD: 2 tem 75ml, 3 tem 200ml, 5 tem 500ml).

### 4.2. Tem Hộp Nhựa GPPS (`plastic-box`)
- **Khổ in hỗ trợ:** Tem cuộn 58×40mm (Xprinter hiện tại / iPOS tương lai) & Giấy A4 (in cục bộ từng máy tính qua Canon / Brother).
- **Đặc thù:** Danh mục mã hàng phong phú (`HM.100`, `HM.50`, `T.1688`, `V.138`...), chọn nhanh là tự động điền kích thước chuẩn (có tiền tố đường kính `Ø`).
- **Quy cách đóng gói linh hoạt:** Hỗ trợ 2 đơn vị: `hộp/cây` hoặc `cây/kiện` (tự động ghép format chuẩn: `X hộp/cây, Y cây/kiện`).
- **Thông tin pháp lý:** Cơ sở sản xuất Nhật Vương (Ấp 1, Xã Tân Vĩnh Lộc) và đơn vị phân phối Đại Tài Lợi.

### 4.3. Phiếu Kiện Chành Xe (`shipping-label`)
- **Khổ in hiện tại:** Giấy A4 in laser đen trắng (Canon LBP6030 trên máy nhân viên, Brother trên máy quản lý), dải ngang rộng 196mm.
- **Mật độ A4:** 5, 6, 7, 8 (chuẩn mỏng), 9, 10 thẻ/trang A4.
- **Khổ in tương lai (Quy hoạch tem cuộn nhiệt 100mm):** Khi lắp đặt máy in iPOS để in tem 58×40mm, máy **Xprinter** sẽ được chuyển đổi sang in tem cuộn nhiệt **khổ 100mm** (phiếu kiện dán thùng carton vận chuyển gửi chành xe).
- **Bố cục 2 vùng rõ ràng (Impeccable Design ~67% / 33%):**
  - *Cột trái (~67% - Người nhận & Điểm đến):* Tên khách to đậm (`.pl-name`), SĐT số lớn dễ nhìn (`.pl-phone`), Huy hiệu đen `[ GỬI VỀ ]` + Địa chỉ cỡ lớn (`.pl-dest`).
  - *Cột phải (~33% - Quản lý vận đơn & Người gửi):* Số kiện lớn trên cùng (`1/12 KIỆN` hoặc `12 KIỆN`), Mã hóa đơn (`HD: ...`), Thông tin người gửi (`DTL - 0858 105 272` hoặc tùy chọn ẩn người gửi).
- **Nhập nhanh KiotViet:** Hỗ trợ dán văn bản hoặc bookmarklet 1-click tự bóc tách mã hóa đơn, tên, số điện thoại, địa chỉ, số kiện.

---

## 5. CƠ CHẾ HOẠT ĐỘNG IN ẤN & PHÂN LUỒNG MÁY IN KHO

Hệ thống phân luồng in ấn độc lập giữa **In Giấy A4 Cục Bộ (Local)** và **In Tem Cuộn Mạng Dùng Chung (Network)**:

### 5.1. Luồng 1: In Giấy A4 trên Máy tính Desktop (Nhân viên & Quản lý)
Bất kể người dùng đang ngồi tại Máy Nhân Viên hay Máy Quản Lý:
```mermaid
sequenceDiagram
    participant User as Người dùng Desktop (Quản lý / Nhân viên)
    participant Browser as Trình duyệt Google Chrome
    participant Dialog as Popup In Mặc Định (Chrome Print Preview)
    participant LocalPrinter as Máy in gắn tại máy đó (Brother / Canon)

    User->>Browser: Bấm nút "IN TEM NGAY (A4)"
    Browser->>Dialog: Gọi window.print() (Cục bộ trình duyệt)
    Dialog-->>User: Hiển thị giao diện xem trước & chọn máy in
    Note over Dialog,LocalPrinter: Máy Quản lý trỏ máy Brother<br/>Máy Nhân viên trỏ máy Canon LBP6030
    User->>Dialog: Bấm "Print"
    Dialog->>LocalPrinter: Lệnh in chạy thẳng ra máy in vật lý tại bàn
```
> **Điểm mấu chốt:** Tuyệt đối không gửi request API `/api/print-job` về server máy nhân viên khi người dùng đang in A4 trên desktop!

### 5.2. Luồng 2: In Tem Cuộn Nhiệt (Xprinter 58×40 / Tương lai: iPOS 58×40 & Xprinter 100mm)
Vì máy in tem cuộn cắm cáp Ethernet trực tiếp vào Router Wi-Fi chung:
```mermaid
sequenceDiagram
    participant Client as Thiết bị bất kỳ (Desktop Quản lý, Nhân viên, Mobile)
    participant Server as Server Node.js (Máy nhân viên - Port 3000)
    participant Chrome as Chrome Headless
    participant PS as PowerShell / Direct Socket
    participant RollPrinter as Máy in Tem Mạng Ethernet (Xprinter / iPOS)

    Client->>Server: POST /api/print-job (Dữ liệu tem cuộn)
    Server->>Server: Xếp hàng vào FIFO printQueue
    Server->>Chrome: Chụp ảnh PNG tem chuẩn tỷ lệ 203 DPI
    Server->>PS: Gửi ảnh tới driver / cổng IP Ethernet máy in tem
    PS->>RollPrinter: In tem nhãn nhiệt ra khay giấy
    Server-->>Client: Trả về trạng thái in thành công (Success)
```

### 5.3. Điểm kỹ thuật cốt lõi trong `server.js` & `print_image.ps1`:
1. **Hàng đợi FIFO (`printQueue`):** Khi nhiều người bấm in cùng lúc từ các thiết bị, hệ thống tự động xếp hàng và in tuần tự, giãn cách 200ms giữa các job, chống xung đột tài nguyên máy in và cổng mạng.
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
- [ ] In giấy A4 trên bất kỳ máy tính Desktop nào (kể cả máy quản lý hay nhân viên) luôn kích hoạt `window.print()` cục bộ, bung popup Chrome, tuyệt đối không gửi lệnh in A4 sang máy nhân viên.
- [ ] Nhận diện đúng máy in văn phòng kết nối tại từng máy (Brother trên máy quản lý, Canon trên máy nhân viên).
- [ ] Máy in tem cuộn dùng chung kết nối qua cáp mạng Ethernet Router Wi-Fi hoạt động ổn định cho tất cả các máy.
- [ ] Giữ kiến trúc sẵn sàng cho lộ trình chuyển đổi: máy in iPOS nhận tem 58×40mm, máy in Xprinter chuyển sang khổ 100mm.
- [ ] Không làm mất tính năng chạy offline (không import thư viện CDN bên ngoài).
- [ ] Giao diện responsive trên mobile vẫn hiển thị hoàn hảo, không bị thanh cuộn ngang trang ngoài ý muốn.
- [ ] Nút bấm, ô nhập trên mobile giữ kích thước tối thiểu từ 44px trở lên.
- [ ] Không làm thay đổi nội dung pháp lý đã duyệt trong `js/data.js`.
- [ ] Nếu sửa liên quan đến backend `server.js` hoặc script in, luôn kiểm tra hàm bắt lỗi (`uncaughtException`, `unhandledRejection`) để server không bao giờ bị crash.
- [ ] Mọi file `.bat` và `.ps1` phải giữ 100% tiếng Việt không dấu (Pure ASCII), không dùng `::` trong batch.
- [ ] Khổ in tem cuộn 58x40 luôn được bảo vệ bởi logic 2 chiều (`Landscape = false/true` tùy Width vs Height) giữ Bounds `228x157`.
- [ ] Khi chạy thử nghiệm in ấn, luôn chọn số lượng tem = 1 để tiết kiệm giấy in.

---
*Tài liệu này được tạo bởi Antigravity để đồng bộ và chuyển giao toàn diện cho Codex. Hãy giữ gìn tài liệu này luôn cập nhật khi có quyết định thiết kế mới từ người dùng.*
