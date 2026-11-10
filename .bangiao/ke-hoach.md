# BẢN KẾ HOẠCH KIẾN TRÚC & ĐIỀU PHỐI (KE-HOACH.MD)
> **Dự án:** Hệ thống In Tem Phụ Kho Hàng & Phiếu Kiện Chành Xe (Kho Đại Tài Lợi)  
> **Phiên bản kiến trúc:** 2.0  
> **Ca trực:** Ca 1 - Planner / Architect Agent  
> **Trạng thái:** COMPLETED (Sẵn sàng bàn giao Ca 2 / Ca 3)

---

## 1. TỔNG QUAN KIẾN TRÚC HỆ THỐNG (SYSTEM ARCHITECTURE)

Hệ thống được thiết kế theo mô hình **Hybrid Local-First Edge Architecture**:
- **Tầng Client (Frontend):** 100% Offline Static HTML5/CSS3/Vanilla JS. Chạy mượt mà trực tiếp qua file local (`file:///`) hoặc máy chủ HTTP nội bộ. Không sử dụng thư viện ngoài, không CDN, không framework phức tạp để triệt tiêu phụ thuộc mạng Internet ngoài kho.
- **Tầng Server (Local Hub):** Node.js Native HTTP Server (cổng 3000), tích hợp:
  + **FIFO Print Queue:** Hàng đợi in tuần tự chống xung đột tài nguyên giữa nhiều thiết bị mobile/desktop.
  + **Headless Chromium CDP Renderer:** Render mã HTML tem ra ảnh PNG độ phân giải cao (203 DPI, scale 3.125) để bảo đảm độ sắc nét pixel-perfect.
  + **SSE (Server-Sent Events) Bus:** Đồng bộ tức thời trạng thái in giữa điện thoại nhân viên và màn hình máy tính kho.
  + **PowerShell Print Bridge (`print_image.ps1`):** Điều khiển trực tiếp Windows Print Spooler (.NET `System.Drawing.Printing`), tự động khóa Bounds `228x157` và nhận diện hãng máy (Canon / Brother / Xprinter).
  + **REST Diagnostic API:** Hỗ trợ giám sát từ xa (`/api/info`, `/api/remote-diag`, `/api/remote-fix`).

```mermaid
flowchart TD
    subgraph ClientLayer["Tầng Thiết Bị Di Động & Máy Bàn"]
        Mobile["📱 Điện thoại nhân viên (iOS/Android)"]
        PC["💻 Máy tính bàn trạm in kho"]
    end

    subgraph ServerLayer["Tầng Máy Chủ Nội Bộ (Node.js Port 3000)"]
        Router["HTTP Request Router & Static File Server"]
        Queue["FIFO Print Queue (Giãn cách 200ms)"]
        SSE["SSE Broadcaster (Đồng bộ thời gian thực)"]
        CDP["Chromium Headless Renderer (203 DPI, scale 3.125)"]
    end

    subgraph HardwareLayer["Tầng Thiết Bị In Ấn Phần Cứng"]
        PS["PowerShell Print Script (print_image.ps1)"]
        Xprinter["🖨️ Xprinter XP-365B (Tem cuộn 58x40mm - IP/USB)"]
        OfficePrinter["📄 Máy in A4 Canon LBP / Brother (A4 Grid & Phiếu kiện 196mm)"]
    end

    Mobile -->|"POST /api/print-job"| Router
    PC -->|"GET / / SSE /api/events"| Router
    Router --> Queue
    Queue --> SSE
    SSE -.->|"Broadcast Job Status"| PC
    Queue --> CDP
    CDP -->|"PNG Rendered"| PS
    PS -->|"Landscape=false Bounds 228x157"| Xprinter
    PS -->|"A4 Page Graphics"| OfficePrinter
```

---

## 2. PHÂN TÍCH ĐÁNH ĐỔI KỸ THUẬT (TRADE-OFF ANALYSIS)

1. **Vanilla JS/CSS Tokens vs. UI Frameworks (React/Vue/Tailwind):**
   - *Được:* Zero build step, mở là chạy ngay trên máy tính kho thế hệ cũ (RAM 4GB), không bao giờ hỏng npm build khi offline hoặc mất mạng, tốc độ nạp trang < 50ms.
   - *Mất:* Phải tự quản lý DOM update thủ công trong `js/app.js`. Đánh đổi này hoàn toàn xứng đáng với môi trường kho bãi.
2. **Headless Chrome Render ảnh PNG vs. Gửi lệnh RAW TSPL/ESC-POS:**
   - *Được:* Tận dụng toàn bộ sức mạnh CSS Typography của trình duyệt (font chữ mịn, căn chỉnh mm chính xác tuyệt đối, hỗ trợ tiếng Việt có dấu hoàn hảo không bị vỡ font như nạp font nội bộ máy in nhiệt).
   - *Mất:* Cần máy tính có sẵn Chrome hoặc Edge (đã giải quyết bằng hàm tự phát hiện `getBrowserPath()` fallback giữa Chrome và MS Edge).
3. **PowerShell .NET GDI+ Printing vs. Node Third-party Native Addons (`node-printer`):**
   - *Được:* Không cần build C++ bindings qua node-gyp (thường xuyên lỗi trên Windows), tương thích 100% mọi phiên bản Windows 10/11 có sẵn PowerShell 5.1+.
   - *Mất:* Mở tiến trình PowerShell phụ trợ tốn khoảng 200-400ms mỗi lệnh (đã giải quyết bằng FIFO Queue xử lý tuần tự trơn tru).

---

## 3. DANH MỤC FILE KHUNG & KIỂM THỬ ĐÃ KHỞI TẠO (SCAFFOLDING)

| Đường Dẫn Tệp | Phân Loại | Vai Trò & Mô Tả |
|---|---|---|
| `tests/api_contract_test.js` | Test Contract Stub | Khung test suite độc lập cho Tester Agent kiểm thử hợp đồng HTTP API (`/api/info`, `/api/printers`, `/api/remote-diag`, `/api/print-job`). |
| `tests/label_geometry_test.js` | Invariant Test Stub | Khung kiểm thử tự động xác minh các bất biến vật lý trong `css/label.css` (khổ 58x40mm, padding, font-size). |
| `.bangiao/trang-thai.json` | Relay State | Theo dõi trạng thái ca trực và task ID. |
| `.bangiao/thiet-ke.md` | Design Contract | Quy chuẩn giao diện, token và bố cục responsive. |
| `.bangiao/thay-doi.md` | Changelog Template | Nhật ký thay đổi tối giản của Coder. |
| `.bangiao/ket-qua-test.md` | Test Report Template | Mẫu báo cáo nghiệm thu kiểm thử của Tester. |
| `.bangiao/danh-gia.md` | Audit & Gate Template | Bảng tiêu chí đánh giá nghiệm thu và Circuit Breaker của Reviewer. |

---

## 4. DANH SÁCH BẢO VỆ TUYỆT ĐỐI (PROTECTED DENYLIST)

Nghiêm cấm mọi Agent (Coder, Tester) tự ý thay đổi các tệp và thông số sau:
1. **Thông số hình học tem cuộn 58x40mm (ĐÓNG BĂNG 100%):**
   - `padding: 1.2mm 2.2mm 1.6mm 2.2mm;`
   - `font-size: 6.5pt;`
   - `line-height: 1.21;`
   - `.title / .roll-label-title`: `font-size: 8.5pt; margin-bottom: 0.5mm;`
   - `.body / .roll-label-body`: `gap: 0.32mm;`
   - Chiều in: `Landscape = $false`, Bounds cố định `228 x 157`.
2. **Nội dung văn bản pháp lý (`js/data.js`):** Thông tin tự công bố, tên công ty, địa chỉ nhà sản xuất / phân phối.
3. **Quy tắc bảo mật IT kho (Quy tắc 12):** Tuyệt đối không đọc/sao chép/xóa tệp ngoài thư mục in ấn; không in trần mật khẩu / private keys; không can thiệp sâu vào tài khoản người dùng Windows.
4. **Quy tắc ngôn ngữ script (.bat / .ps1):** 100% Tiếng Việt không dấu (Pure ASCII), dùng `REM` cho comment, không dùng `::`.
5. **Bộ test độc lập của Tester (`tests/*`):** Coder không được sửa test để hợp thức hóa code lỗi.

---

## 5. KỊCH BẢN KIỂM THỬ ĐỘC LẬP (DÀNH CHO TESTER AGENT)

### 5.1. Happy Path (Đường Dẫn Chuẩn)
- **HP-01:** Khởi động server Node.js cổng 3000 -> `GET /api/info` trả về HTTP 200, JSON chứa `primaryIp`, `port: 3000`, `printers` hợp lệ.
- **HP-02:** `GET /api/printers` trả về danh sách máy in thực tế trên Windows (nhận diện đúng Xprinter và Brother/Canon).
- **HP-03:** Gửi lệnh `POST /api/print-job` với dữ liệu tem hũ thủy tinh (dung tích 200ml, quy cách 105 hũ/thùng, count=1) -> Trả về `success: true`, `jobId`, vị trí hàng đợi `queuePosition: 0`.

### 5.2. Boundary & Edge Cases (Biên & Ngoại Lệ Dữ Liệu)
- **ED-01 (Số lượng cực đại):** Gửi `POST /api/print-job` với `count = 9999` -> Server phải xử lý an toàn không tràn bộ nhớ hoặc làm sập process.
- **ED-02 (Chuỗi rỗng / Ký tự đặc biệt):** Gửi payload với `capacity = ""` hoặc ký tự HTML injection `<script>` -> Trình render xử lý an toàn, tự fallback về giá trị mặc định (`... ml`).
- **ED-03 (Đồng thời đa thiết bị):** Gửi liên tiếp 5 lệnh `POST /api/print-job` trong 100ms -> Hàng đợi FIFO xếp thứ tự `queuePos` từ 1 đến 4, xử lý nhịp nhàng không xung đột cổng CDP.

### 5.3. Negative Cases (Trường Hợp Lỗi Bắt Buộc Bắt Được)
- **NC-01 (Payload rỗng / Sai cú pháp):** Gửi chuỗi không phải JSON tới `/api/print-job` -> Trả về HTTP 400 và `{ success: false, error: ... }`.
- **NC-02 (Action không hợp lệ):** Gửi `POST /api/remote-fix` với `{ "action": "malicious_command" }` -> Trả về thông báo từ chối `Hành động không hợp lệ`, không thực thi lệnh hệ thống.
- **NC-03 (Xung đột cổng):** Khởi chạy server khi cổng 3000 đã có tiến trình khác chiếm dụng -> Server bắt sự kiện `EADDRINUSE`, log cảnh báo thân thiện và tự retry sau 1.5s thay vì crash ngay lập tức.
