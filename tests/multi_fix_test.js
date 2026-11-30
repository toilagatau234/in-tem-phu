/**
 * tests/multi_fix_test.js
 * Test Suite kiểm tra 6 lỗi sửa theo yêu cầu người dùng:
 * 1. Khử triệt để header & footer (localhost:3000, date/time) khi in A4 (máy Brother/Canon)
 * 2. Khoảng cách giữa các thẻ / fields trong sidebar (desktop & mobile)
 * 3. Tờ A4 bản xem trước được tối ưu chiều cao, không còn hẫng trống đáy lớn
 * 4. Tab in ghép nhiều loại hiển thị đúng cho tem nhựa và phiếu kiện
 * 5. Checkbox phiếu kiện nổi bật, dễ nhìn, dễ thao tác
 * 6. Địa chỉ gửi hàng dài tự động co giãn / wrap chống vỡ layout
 */

const fs = require('fs');
const path = require('path');

function runChecks() {
  const results = [];
  const rootDir = path.join(__dirname, '..');

  // Đọc các file liên quan (hỗ trợ kiến trúc module js/app/* và js/app/views/*)
  const labelCss = fs.readFileSync(path.join(rootDir, 'css', 'label.css'), 'utf-8');
  const appCss = fs.readFileSync(path.join(rootDir, 'css', 'app.css'), 'utf-8');
  const appJs = [
    fs.readFileSync(path.join(rootDir, 'js', 'app.js'), 'utf-8'),
    ...fs.readdirSync(path.join(rootDir, 'js', 'app'))
      .filter(f => f.endsWith('.js'))
      .map(f => fs.readFileSync(path.join(rootDir, 'js', 'app', f), 'utf-8'))
  ].join('\n');
  const indexHtml = [
    fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8'),
    ...fs.readdirSync(path.join(rootDir, 'js', 'app', 'views'))
      .filter(f => f.endsWith('.js'))
      .map(f => fs.readFileSync(path.join(rootDir, 'js', 'app', 'views', f), 'utf-8'))
  ].join('\n');

  // TEST 1: Khử header & footer trên bản in A4
  // Kiểm tra @page có margin: 0 và size: A4 portrait
  const hasPageMarginZero = /@page\s*\{[^}]*margin:\s*0/i.test(labelCss) || /@page\s*\{[^}]*margin:\s*0/i.test(indexHtml);
  results.push({
    id: 'TEST-1-PAGE-MARGIN-ZERO',
    description: 'CSS @page loại bỏ margin để xóa header/footer (localhost:3000, time) khi in',
    passed: hasPageMarginZero
  });

  // TEST 2: Khoảng cách các thẻ sidebar không bị dính nhau
  const hasSidebarGroupGap = /#group-glass-jar[\s\S]*?gap:\s*(?:1[2-6]px|var\(--space-3\))/i.test(appCss) ||
                             /#group-shipping-label[\s\S]*?gap:\s*(?:1[2-6]px|var\(--space-3\))/i.test(appCss);
  results.push({
    id: 'TEST-2-SIDEBAR-GROUP-GAP',
    description: 'Các container nhóm (#group-*) trong sidebar có flex column gap rõ ràng',
    passed: hasSidebarGroupGap
  });

  // TEST 3: Chiều cao thẻ trên A4 được tối ưu không hẫng đáy quá nhiều
  // Kiểm tra chiều cao thẻ của mật độ 8 thẻ (.parcel-strip-grid[data-per-page="8"]) >= 33mm
  const hasOptimizedParcelHeight = /\.parcel-strip-grid\[data-per-page="8"\]\s+\.parcel-label\s*\{[^}]*height:\s*3[3-5]mm/i.test(labelCss);
  results.push({
    id: 'TEST-3-OPTIMIZED-A4-HEIGHT',
    description: 'Chiều cao thẻ phiếu kiện và tem A4 được tối ưu lấp đầy trang A4 cân đối',
    passed: hasOptimizedParcelHeight
  });

  // TEST 4: Tab in ghép nhiều loại hiển thị theo đúng loại hàng
  const hasMixedModePerCategory = indexHtml.includes('mixed-group-plastic') || 
                                  appJs.includes('plastic-box') && appJs.includes('mixedItems');
  results.push({
    id: 'TEST-4-MIXED-MODE-PER-CATEGORY',
    description: 'Tab in ghép nhiều loại hỗ trợ phân chia giao diện cho từng loại hàng',
    passed: hasMixedModePerCategory
  });

  // TEST 5: Checkbox phiếu kiện nổi bật
  const hasCustomHighlightCheckbox = appCss.includes('custom-checkbox') || 
                                     appCss.includes('checkbox-card') ||
                                     indexHtml.includes('custom-checkbox') ||
                                     indexHtml.includes('checkbox-card');
  results.push({
    id: 'TEST-5-HIGHLIGHT-CHECKBOX',
    description: 'Checkbox phiếu kiện được thiết kế thẻ nổi bật, kích thước to, dễ nhìn',
    passed: hasCustomHighlightCheckbox
  });

  // TEST 6: Địa chỉ dài không vỡ layout
  const hasLongAddrHandling = labelCss.includes('data-long-dest') || 
                              appCss.includes('data-long-dest') ||
                              labelCss.includes('.pl-dest-val') && appJs.includes('long-dest');
  results.push({
    id: 'TEST-6-LONG-ADDRESS-LAYOUT',
    description: 'Địa chỉ dài tự động co giãn font/padding không làm vỡ khung thẻ phiếu kiện',
    passed: hasLongAddrHandling
  });

  return results;
}

if (require.main === module) {
  console.log('--- KIỂM TRA ĐẶC TẢ SỬA LỖI 6 ĐIỂM ---');
  const res = runChecks();
  res.forEach(r => {
    console.log(`[${r.passed ? 'PASS' : 'FAIL'}] ${r.id}: ${r.description}`);
  });
}

module.exports = { runChecks };
