/**
 * tests/desktop_a4_routing_test.js
 * Kiểm thử phân luồng in ấn giữa 2 máy Desktop (Nhân viên Server & Quản lý Client)
 * và Điện thoại di động, bao gồm bẫy cửa sổ hẹp/touchscreen và di trú localStorage cũ.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT_DIR = path.resolve(__dirname, '..');
const printersJsCode = fs.readFileSync(path.join(ROOT_DIR, 'js', 'app', 'printers.js'), 'utf-8');
const appAllJsCode = [
  fs.readFileSync(path.join(ROOT_DIR, 'js', 'app.js'), 'utf-8'),
  ...fs.readdirSync(path.join(ROOT_DIR, 'js', 'app'))
    .filter(f => f.endsWith('.js'))
    .map(f => fs.readFileSync(path.join(ROOT_DIR, 'js', 'app', f), 'utf-8'))
].join('\n');
const serverJsCode = fs.readFileSync(path.join(ROOT_DIR, 'server.js'), 'utf-8');

console.log('--- RUNNING DESKTOP A4 ROUTING & CLIENT ISOLATION TESTS ---');

// 1. Kiểm tra server.js hỗ trợ isServerHost và nhận diện iPOS tương lai
assert.ok(serverJsCode.includes('isServerHost'), 'server.js phải trả về isServerHost trong /api/info');
assert.ok(/rollRegex\s*=.*ipos/i.test(serverJsCode), 'server.js rollRegex cần hỗ trợ nhận diện máy iPOS tương lai');
console.log('✓ server.js isServerHost & iPOS regex check passed');

// 2. Kiểm tra detectMobileClient bằng VM với các User-Agent & kích thước màn hình khác nhau
const detectMatch = printersJsCode.match(/function detectMobileClient\(\)[\s\S]*?\n  \}/);
assert.ok(detectMatch, 'Không tìm thấy hàm detectMobileClient trong js/app/printers.js');

function evalDetectMobile({ userAgent, innerWidth, maxTouchPoints = 0, hasTouch = false }) {
  const win = {
    innerWidth,
    navigator: { userAgent, maxTouchPoints }
  };
  if (hasTouch) win.ontouchstart = () => {};
  const ctx = {
    window: win,
    navigator: win.navigator
  };
  vm.createContext(ctx);
  vm.runInContext(detectMatch[0] + '\nresult = detectMobileClient();', ctx);
  return ctx.result;
}

assert.strictEqual(
  evalDetectMobile({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    innerWidth: 1366
  }),
  false,
  'Windows Desktop chuẩn phải là desktop (false)'
);

assert.strictEqual(
  evalDetectMobile({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    innerWidth: 720,
    hasTouch: true,
    maxTouchPoints: 10
  }),
  false,
  'Windows PC màn hình cảm ứng hoặc thu nhỏ cửa sổ (<=899px) vẫn PHẢI là desktop (false)'
);

assert.strictEqual(
  evalDetectMobile({
    userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-A536E) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36',
    innerWidth: 390,
    hasTouch: true,
    maxTouchPoints: 5
  }),
  true,
  'Điện thoại Android phải được nhận diện là mobile (true)'
);

assert.strictEqual(
  evalDetectMobile({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    innerWidth: 390,
    hasTouch: true,
    maxTouchPoints: 5
  }),
  true,
  'iPhone phải được nhận diện là mobile (true)'
);
console.log('✓ detectMobileClient boundary tests passed (Windows touch/narrow vs Android/iPhone)');

// 3. Kiểm tra logic migration localStorage trên Máy Quản Lý (không còn kẹt "Canon")
const applyMatch = printersJsCode.match(/function applyDetectedPrinters\([\s\S]*?\n  \}/);
assert.ok(applyMatch, 'Không tìm thấy hàm applyDetectedPrinters trong js/app/printers.js');

function testApplyDetectedPrinters(isServerHost, isMobile, initialStorage) {
  const storage = Object.assign({}, initialStorage);
  const state = {
    a4PrinterName: storage.dtl_a4_printer_name || 'Canon LBP6030',
    a4Brand: storage.dtl_a4_brand || 'Canon',
    printer: 'xprinter'
  };
  let synced = false;
  const ctx = {
    state,
    location: { protocol: 'http:', hostname: isServerHost ? 'localhost' : '192.168.1.109' },
    localStorage: {
      getItem: k => (k in storage ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v); }
    },
    detectMobileClient: () => isMobile,
    setPrinter: p => { state.printer = p; },
    updateA4PrinterUI: () => {},
    syncUI: () => { synced = true; }
  };
  vm.createContext(ctx);
  vm.runInContext(applyMatch[0], ctx);
  ctx.applyDetectedPrinters({
    a4Printer: 'Canon LBP6030/6040/6018L',
    brandA4: 'Canon',
    hasBrother: false,
    hasCanon: true,
    hasRollPrinter: true
  }, isServerHost, isMobile);
  return { state, storage, synced };
}

// Máy quản lý từng lưu nhầm Canon từ phiên bản cũ -> phải chuyển về Brother
const managerResult = testApplyDetectedPrinters(false, false, {
  dtl_a4_brand: 'Canon',
  dtl_a4_printer_name: 'Canon LBP6030/6040/6018L'
});
assert.strictEqual(managerResult.state.a4Brand, 'Brother', 'Máy quản lý phải chuyển dtl_a4_brand về Brother');
assert.strictEqual(managerResult.storage.dtl_a4_source, 'remote_desktop', 'Phải đánh dấu dtl_a4_source=remote_desktop');

// Máy nhân viên (server) -> phải nhận diện Canon LBP6030/6040/6018L
const staffResult = testApplyDetectedPrinters(true, false, {});
assert.strictEqual(staffResult.state.a4Brand, 'Canon', 'Máy nhân viên (server) phải nhận diện Canon');
assert.strictEqual(staffResult.storage.dtl_a4_source, 'local_server', 'Phải đánh dấu dtl_a4_source=local_server');
console.log('✓ applyDetectedPrinters migration & role isolation passed');

// 4. Kiểm tra nhánh handlePrintAction: A4 trên Desktop luôn gọi window.print(), không gọi sendPrintJobToServer()
const handleMatch = printersJsCode.match(/function handlePrintAction\(\)[\s\S]*?\n  \}/);
assert.ok(handleMatch, 'Không tìm thấy hàm handlePrintAction trong js/app/printers.js');
assert.ok(handleMatch[0].includes("if (state.printer === 'xprinter')") &&
          handleMatch[0].includes('if (window.__IS_REMOTE_MOBILE__)') &&
          handleMatch[0].includes('window.print()'),
  'handlePrintAction phải tách rõ Xprinter (server), Mobile A4 (server), và Desktop A4 (window.print)');

// Kiểm tra không còn chuỗi cũ "80mm" trong js/app.js và js/app/*.js
assert.ok(!appAllJsCode.includes('80mm'), 'js/app.js và js/app/*.js không nên còn nhắc khổ 80mm cũ (đã chốt lộ trình 100mm & iPOS 58x40)');
console.log('✓ handlePrintAction & 100mm/iPOS roadmap check passed');

console.log('--- ALL DESKTOP A4 ROUTING & CLIENT ISOLATION TESTS PASSED ---');
