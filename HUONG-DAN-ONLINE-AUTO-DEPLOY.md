# Hướng dẫn Đưa Web Lên Online (Link Cố Định) & Auto-Update qua GitHub Actions

## 1. Tự động cập nhật code trên máy kho khi Push GitHub (GitHub Actions)

Quy trình hoạt động của [.github/workflows/ci-and-deploy.yml](.github/workflows/ci-and-deploy.yml):
1. Bạn sửa code ở bất kỳ máy nào và `git push origin main`.
2. GitHub tự động chạy toàn bộ bài kiểm thử (`verify`). Nếu có lỗi, quá trình triển khai tự dừng để không làm hỏng máy kho.
3. Nếu test đạt 100%, **Self-Hosted Runner** trên máy kho tự động chạy [scripts/deploy_warehouse.ps1](scripts/deploy_warehouse.ps1):
   - Tải code mới (`git fetch` + `git reset --hard origin/main`) — **tuyệt đối không ghi đè** `data/warehouse.db`, `logs/`, `data/admin-auth.json`, `kiotviet.env` (vì đã nằm trong `.gitignore`).
   - Khởi động lại `server.js` trên cổng `3000`.
   - Kiểm tra `/api/health` xác nhận server sống rồi mới báo thành công.

### Cách cài đặt 1 lần duy nhất trên máy kho:
1. Chạy chuột phải → **Run as administrator** vào file `tien-ich/9-Cai-Dat-Auto-Update-GitHub.bat` (file này lưu đường dẫn phần mềm vào `IN_TEM_PHU_DIR` và cài tự khởi động `server.js` cùng Windows).
2. Vào GitHub repository `toilagatau234/in-tem-phu` → **Settings** → **Actions** → **Runners** → **New self-hosted runner** (chọn **Windows x64**).
3. Tải và giải nén vào `C:\actions-runner`, chạy lệnh `./config.cmd` kèm nhãn `--labels warehouse`:
   ```powershell
   .\config.cmd --url https://github.com/toilagatau234/in-tem-phu --token <TOKEN_GITHUB> --labels warehouse
   .\svc.cmd install
   .\svc.cmd start
   ```
   *(Cài làm Windows Service giúp máy kho tắt mở lại vẫn tự kết nối GitHub Actions mà không cần bật cửa sổ tay).*

---

## 2. Phương án đưa Web lên Online với **Link Cố Định 100%** (Không đổi link khi tắt/mở máy)

Vì bạn không muốn dùng Quick Tunnel miễn phí (đổi URL mỗi lần khởi động lại máy kho), bạn có 3 lựa chọn giữ **1 đường link cố định vĩnh viễn**:

### Phương án A: Tailscale (Miễn phí 100%, không cần mua tên miền, không cần mở port Router)
- Phù hợp khi dùng nội bộ cho nhân viên kho, máy quản lý và điện thoại của sếp/nhân viên.
- Cài Tailscale trên máy kho và các máy/điện thoại cần truy cập → máy kho nhận tên miền/IP cố định mãi mãi (ví dụ `http://may-kho:3000` hoặc HTTPS qua `tailscale serve`).
- Tắt mở lại máy tính, IP Tailscale vẫn giữ nguyên 100%.

### Phương án B: Tên miền riêng + Cloudflare Named Tunnel (Nếu cần truy cập qua Internet công cộng không cài VPN)
- Mua 1 tên miền (~200.000đ/năm) và tạo **Named Tunnel** (không phải Quick Tunnel) trỏ cố định `tem.tenmien.vn` → `http://localhost:3000`, cài làm Windows Service (`cloudflared service install`).
- Link `https://tem.tenmien.vn` là cố định vĩnh viễn, tắt mở máy kho bao nhiêu lần vẫn giữ nguyên 1 link duy nhất, có sẵn HTTPS.

### Phương án C: Mở Port Router + DDNS miễn phí (DuckDNS)
- Đặt IP tĩnh nội bộ cho máy kho (ví dụ `192.168.1.50`), cấu hình Port Forwarding trên Router (`80`/`3000` → `192.168.1.50:3000`), và gắn DuckDNS (`https://daitailoi.duckdns.org`).
- **Lưu ý bảo mật khi mở public Internet:** Hãy đổi ngay mã PIN quản trị mặc định `1234` trong `admin.html` → tab **Log in & Xuất dữ liệu** → **Đổi mã PIN quản trị** sang mật khẩu mạnh.
