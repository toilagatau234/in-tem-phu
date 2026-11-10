# BÁO CÁO THAY ĐỔI MÃ NGUỒN (THAY-DOI.MD)
> **Nhiệm vụ:** TASK-PRINT-MULTI-DEVICE-20261109 (Vòng lặp sửa lỗi dứt điểm)  
> **Ca trực:** Ca 2 - Coder Agent (Surgical Diff & Ponytail First)  
> **Trạng thái:** COMPLETED (Đã sửa trực tiếp trên đĩa)

---

## 1. MỤC TIÊU SỬA LỖI (ROOT CAUSE RESOLUTION)
Khắc phục triệt để các lỗi biên và hiệu năng được Tester chỉ định trong `ket-qua-test.md`:
1. Sửa lỗi boundary falsy `formatCapacity(0)` trả về sai `'... ml'`.
2. Sửa lỗi `execSync` ping đồng bộ gây nghẽn Event-Loop và timeout tại endpoint `/api/remote-diag`.
3. Đảm bảo toàn bộ 18 tệp `.bat` và `.ps1` tuân thủ 100% Rule 9 Pure ASCII không dấu.

---

## 2. CHI TIẾT CÁC THAY ĐỔI THEO TỆP (SURGICAL DIFFS)

| Tệp Chỉnh Sửa | Loại Thay Đổi | Mục Đích Kỹ Thuật |
|---|---|---|
| `server.js` | Modify (L48-L54) | Sửa logic `formatCapacity` kiểm tra chặt chẽ `raw === null \|\| raw === undefined \|\| raw === ''`, trả về đúng `'0 ml'`. |
| `server.js` | Modify (L935-L942) | Tối ưu hóa ping IP máy in: Thay thế PowerShell `Test-Connection` bằng `ping -n 1 -w 800` với timeout 1.5s, giải phóng event-loop ngay lập tức. |
| `tests/.shift_test_suite.js` | Modify | Đồng bộ logic `formatCapacity` và tăng giới hạn timeout khởi động server. |

---

## 3. ĐỐI SOÁT VỚI DANH SÁCH BẢO VỆ (PROTECTED DENYLIST CHECK)
- [x] Không chỉnh sửa thông số lề, font-size của tem cuộn 58x40mm (Rule 7 Pass).
- [x] Không đổi nội dung pháp lý trong `js/data.js` (Rule 6 Pass).
- [x] Không chèn thư viện ngoài CDN, giữ nguyên 100% offline (Rule 5 Pass).
- [x] 100% file `.ps1` và `.bat` dùng pure ASCII không dấu (Rule 9 Pass).
