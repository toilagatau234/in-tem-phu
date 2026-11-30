const assert = require('assert');
const fs = require('fs');
const path = require('path');
const parser = require('../js/kiotviet-parser.js');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (err) {
    console.error(`✗ ${name}`);
    console.error('  ', err.message);
    process.exitCode = 1;
  }
}

console.log('--- RUNNING KIOTVIET PARSER v2 VERIFICATION TESTS ---');

test('Case 1: Khách hàng + SĐT dính cột phải, Địa chỉ trống ("- Thanh toán:"), fallback Khu vực', () => {
  const raw = [
    'Khách hàng: Chị Thư Trisonnest - Mỹ Tho SĐT: 0942639279',
    'Địa chỉ: - Thanh toán:',
    'Khu vực: Thành phố Mỹ Tho, Tiền Giang'
  ].join('\n');

  const res = parser.parseShippingText(raw);
  assert.strictEqual(res.receiverName, 'Chị Thư Trisonnest - Mỹ Tho');
  assert.strictEqual(res.receiverPhone, '0942639279');
  assert.strictEqual(res.receiverAddress, 'Thành phố Mỹ Tho, Tiền Giang');
});

test('Case 2: Viết tắt "Ng nhận:", SĐT có khoảng trắng "0326 155910", địa điểm inline sau SĐT', () => {
  const raw = 'Ng nhận: Thư 0326 155910 VP Nguyễn Văn Nguyễn - Mỹ Tho';
  const res = parser.parseShippingText(raw);
  assert.strictEqual(res.receiverName, 'Thư');
  assert.strictEqual(res.receiverPhone, '0326155910');
  assert.strictEqual(res.receiverAddress, 'VP Nguyễn Văn Nguyễn - Mỹ Tho');
});

test('Case 3: Khách hàng + SĐT dính cột phải + Địa chỉ chi tiết có hậu tố "- Phường 1"', () => {
  const raw = [
    'Khách hàng: Yến Anh Thái - Tiền Giang SĐT: 0399693392',
    'Địa chỉ: 270 Võ Duy Linh, P1, Gò Công, Tiền Giang - Phường 1'
  ].join('\n');

  const res = parser.parseShippingText(raw);
  assert.strictEqual(res.receiverName, 'Yến Anh Thái - Tiền Giang');
  assert.strictEqual(res.receiverPhone, '0399693392');
  assert.strictEqual(res.receiverAddress, '270 Võ Duy Linh, P1, Gò Công, Tiền Giang - Phường 1');
});

test('Case 4: Địa chỉ rớt 2 dòng + dính "Thanh toán:" + Khu vực có dấu phẩy đầu (", Tỉnh Vĩnh Long")', () => {
  const raw = [
    'Khách hàng: Chị Trang - GEMNEST SĐT: 0868902468',
    'Địa chỉ: 180 Hùng Vương Khóm 2, Phường 5, Trà Vinh - Thành phố Trà Vinh -',
    'Phường Hòa Thuận Thanh toán:',
    'Khu vực: , Tỉnh Vĩnh Long'
  ].join('\n');

  const res = parser.parseShippingText(raw);
  assert.strictEqual(res.receiverName, 'Chị Trang - GEMNEST');
  assert.strictEqual(res.receiverPhone, '0868902468');
  assert.strictEqual(
    res.receiverAddress,
    '180 Hùng Vương Khóm 2, Phường 5, Trà Vinh - Thành phố Trà Vinh - Phường Hòa Thuận, Tỉnh Vĩnh Long'
  );
});

test('Case 5: Toàn bộ Phiếu Xuất Kho HD034226 (chặn Shop G-Nest, chặn Địa chỉ chành xe, chống false-positive HĐ)', () => {
  const raw = [
    'G-Nest',
    'Địa chỉ: Số 3 Đường 25A - Phường Bình Trị Đông B - Quận Bình Tân, Hồ Chí Minh',
    'Điện thoại: 0939991551',
    'PHIẾU XUẤT KHO',
    'HD034226',
    'Ngày 18 tháng 11 năm 2026',
    'Khách hàng: Chị Trang - GEMNEST SĐT: 0868902468',
    'Địa chỉ: 180 Hùng Vương Khóm 2, Phường 5, Trà Vinh - Thành phố Trà Vinh -',
    'Phường Hòa Thuận Thanh toán:',
    'Khu vực: , Tỉnh Vĩnh Long NVBH: SALE MỸ UYÊN',
    'Ghi chú nhân viên: 1. Thông tin đơn hàng',
    'Huỳnh Hồng Trang',
    'Phường Hòa Thuận, tỉnh Vĩnh Long',
    'Khách hàng không lấy hóa đơn',
    '2. Thông tin giao hàng:',
    'Khách đã chuyển khoản tiền hàng',
    'Kho giao ra chành Kim Hoàng giúp em',
    'Ghi chú Khách Hàng: Chành xe Kim Hoàng 02839.230.880 hoặc 0294. 367 67 67',
    'Địa chỉ: số 248, Phường 8, Trần Phú, Quận 5',
    'Nhận hàng trước 22h tối',
    'Gửi về Trà Vinh (cũ)'
  ].join('\n');

  const res = parser.parseShippingText(raw);
  // Mã HĐ lấy đúng phần số 034226 (nhãn tự in HĐ + 034226), không bắt nhầm số "2" sau "hóa đơn"
  assert.strictEqual(res.orderCode, '034226');
  // Tên người nhận mặc định từ dòng Khách hàng, có gợi ý chip Huỳnh Hồng Trang từ Ghi chú NV
  assert.strictEqual(res.receiverName, 'Chị Trang - GEMNEST');
  assert.ok(res.candidates.receiverNames.includes('Chị Trang - GEMNEST'));
  assert.ok(res.candidates.receiverNames.includes('Huỳnh Hồng Trang'));
  // SĐT người nhận là của khách, không nhầm SĐT Shop (0939991551) hay SĐT chành (02839230880)
  assert.strictEqual(res.receiverPhone, '0868902468');
  // Gửi về mặc định = Địa chỉ khách hàng
  assert.strictEqual(
    res.receiverAddress,
    '180 Hùng Vương Khóm 2, Phường 5, Trà Vinh - Thành phố Trà Vinh - Phường Hòa Thuận, Tỉnh Vĩnh Long'
  );
  // Không ghi đè Người gửi thành G-Nest
  assert.strictEqual(res.senderName, '');
  // TUYỆT ĐỐI KHÔNG bao giờ chứa địa chỉ chành xe hay địa chỉ shop
  const allAddrs = [res.receiverAddress].concat(res.candidates.addresses).join(' | ');
  assert.ok(!allAddrs.includes('248'), 'Không được đưa địa chỉ chành xe (248 Trần Phú) vào phiếu kiện');
  assert.ok(!allAddrs.includes('Quận 5'), 'Không được đưa địa chỉ chành xe (Quận 5) vào phiếu kiện');
  assert.ok(!allAddrs.includes('Đường 25A'), 'Không được đưa địa chỉ Shop G-Nest vào phiếu kiện');
});

test('Case 6: Định dạng label trên 1 dòng, value dòng kế tiếp + +84 + số kiện + không trùng tỉnh', () => {
  const raw = [
    'Mã hóa đơn:',
    'HD099123',
    'Khách hàng:',
    'Anh Minh - Bến Tre',
    'Điện thoại:',
    '+84 912 345 678',
    'Địa chỉ:',
    '12 Đại Lộ Đồng Khởi, Bến Tre',
    'Khu vực: Thành phố Bến Tre, Bến Tre',
    'Ghi chú: Giao 4 kiện, quy cách 162 hũ/thùng'
  ].join('\n');

  const res = parser.parseShippingText(raw);
  assert.strictEqual(res.orderCode, '099123');
  assert.strictEqual(res.receiverName, 'Anh Minh - Bến Tre');
  assert.strictEqual(res.receiverPhone, '0912345678');
  assert.strictEqual(res.receiverAddress, '12 Đại Lộ Đồng Khởi, Bến Tre');
  assert.strictEqual(res.parcelCount, '4');
});

test('Case 7: Tin nhắn Zalo tự do 1 dòng & Input rỗng không crash', () => {
  const resZalo = parser.parseShippingText('Chị Uyên Vy 0933 151 486 Thủ Dầu Một 3 kiện');
  assert.strictEqual(resZalo.receiverName, 'Chị Uyên Vy');
  assert.strictEqual(resZalo.receiverPhone, '0933151486');
  assert.strictEqual(resZalo.receiverAddress, 'Thủ Dầu Một');
  assert.strictEqual(resZalo.parcelCount, '3');

  const resEmpty = parser.parseShippingText('   ');
  assert.strictEqual(resEmpty.orderCode, '');
  assert.strictEqual(resEmpty.receiverName, '');
  assert.strictEqual(resEmpty.receiverPhone, '');
  assert.strictEqual(resEmpty.receiverAddress, '');
});

test('Case 8: Kiểm tra Bookmarklet & script wiring trong index.html và js/app/*', () => {
  const indexHtml = [
    fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf-8'),
    ...fs.readdirSync(path.join(__dirname, '..', 'js', 'app', 'views'))
      .filter(f => f.endsWith('.js'))
      .map(f => fs.readFileSync(path.join(__dirname, '..', 'js', 'app', 'views', f), 'utf-8'))
  ].join('\n');
  const appJs = [
    fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf-8'),
    ...fs.readdirSync(path.join(__dirname, '..', 'js', 'app'))
      .filter(f => f.endsWith('.js'))
      .map(f => fs.readFileSync(path.join(__dirname, '..', 'js', 'app', f), 'utf-8'))
  ].join('\n');
  assert.ok(indexHtml.includes('js/kiotviet-parser.js'), 'index.html phải nhúng js/kiotviet-parser.js');
  assert.ok(indexHtml.includes('id="smart-paste-suggestions"'), 'view phải có vùng #smart-paste-suggestions');
  assert.ok(indexHtml.includes('id="btn-mix-paste-clipboard"'), 'view phải có #btn-mix-paste-clipboard trong tab ghép đơn');
  assert.ok(!indexHtml.includes('location.origin+\'/?cat=shipping-label'), 'Bookmarklet cũ dùng location.origin trên KiotViet phải được gỡ bỏ');
  assert.ok(appJs.includes('window.location.origin + \'/?cat=shipping-label#kiotraw=\''), 'js/app/kiotviet-ui.js phải gắn động origin máy chủ in vào Bookmarklet');
  assert.ok(appJs.includes('#kiotraw='), 'js/app/state.js loadState phải đọc hash #kiotraw=');
});

console.log(`\nTotal passed: ${passed}`);
if (process.exitCode && process.exitCode !== 0) {
  process.exit(process.exitCode);
}
