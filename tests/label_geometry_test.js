/**
 * tests/label_geometry_test.js
 * Bộ kiểm tra bất biến hình học (Geometry Invariants Test) cho tem cuộn 58x40mm và A4.
 * 
 * TODO: [Tester] Hiện thực hóa kiểm tra các bất biến hình học theo quy tắc AGENTS.md:
 * 1. Khổ in tem cuộn 58x40mm:
 *    - Width = 58mm, Height = 40mm
 *    - Padding = 1.2mm 2.2mm 1.6mm 2.2mm
 *    - Font size: 6.5pt, Line height: 1.21
 *    - .title: 8.5pt, margin-bottom: 0.5mm
 * 2. Khổ in phiếu kiện chành xe:
 *    - Bề ngang: 196mm
 *    - Tỷ lệ 2 vùng Impeccable: Cột trái ~67% / Cột phải ~33%
 */

const fs = require('fs');
const path = require('path');

function verifyLabelCssInvariants() {
  const cssPath = path.join(__dirname, '..', 'css', 'label.css');
  if (!fs.existsSync(cssPath)) {
    throw new Error('Không tìm thấy tệp css/label.css');
  }
  const content = fs.readFileSync(cssPath, 'utf-8');

  const checks = [
    { name: 'Khổ giấy 58x40', regex: /58mm\s*(?:x\s*)?40mm/i },
    { name: 'Padding tem cuộn', regex: /padding:\s*1\.2mm\s+2\.2mm\s+1\.6mm\s+2\.2mm/ },
    { name: 'Cỡ chữ chuẩn 6.5pt', regex: /font-size:\s*6\.5pt/ },
    { name: 'Line-height chuẩn 1.21', regex: /line-height:\s*1\.21/ }
  ];

  return checks.map(c => ({
    name: c.name,
    passed: c.regex.test(content)
  }));
}

module.exports = {
  verifyLabelCssInvariants
};
