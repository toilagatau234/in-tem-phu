/**
 * tests/parallel_roll_test.js
 * Kiểm thử logic điều phối in tem cuộn 58x40mm song song (Xprinter + KPOS 365B)
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const {
  ROLL_PARALLEL_CONFIG,
  planRollDistribution,
  selectSingleRollPrinter,
  getInstalledPrinters,
  getReadyRollPrinters,
  buildRollHtmlForItem,
  renderHtmlToPng,
  getBrowserPath,
  createJobContext,
  isJobCancelled,
  cancelAllPrintJobs,
  server
} = require('../server.js');

console.log('--- RUNNING PARALLEL ROLL PRINTING TESTS ---');

const pXprinter = { name: 'Xprinter XP-365B', connectionType: 'ip', ip: '192.168.1.183', ready: true };
const pKpos = { name: 'KPOS 365B', connectionType: 'usb', portName: 'USB004', ready: true };

// 1. Ngưỡng chia đôi: <= 15 tem không chia đôi
const plan15 = planRollDistribution({
  jobData: { mode: 'single', count: '15' },
  readyPrinters: [pXprinter, pKpos],
  busyCounts: {},
  rrIndex: 0,
  config: ROLL_PARALLEL_CONFIG
});
assert.strictEqual(plan15.strategy, 'single_printer', '15 tem (<= 15) phải in trên 1 máy');
assert.strictEqual(plan15.tasks.length, 1);
assert.strictEqual(plan15.tasks[0].copies, 15);
assert.strictEqual(plan15.tasks[0].startNumber, 1);
assert.strictEqual(plan15.tasks[0].totalCount, 15);
console.log('✓ Threshold check passed: <= 15 labels stays on 1 printer');

// 2. Ngưỡng chia đôi: > 15 tem (16 tem -> 8 & 8, 25 tem -> 13 & 12, 50 tem -> 25 & 25)
const plan16 = planRollDistribution({
  jobData: { mode: 'single', count: '16' },
  readyPrinters: [pXprinter, pKpos]
});
assert.strictEqual(plan16.strategy, 'split_even', '16 tem (> 15) phải chia đều 2 máy');
assert.deepStrictEqual(plan16.tasks, [
  { printerName: 'Xprinter XP-365B', copies: 8, startNumber: 1, totalCount: 16 },
  { printerName: 'KPOS 365B', copies: 8, startNumber: 9, totalCount: 16 }
]);

const plan25 = planRollDistribution({
  jobData: { mode: 'single', count: '25' },
  readyPrinters: [pXprinter, pKpos]
});
assert.strictEqual(plan25.strategy, 'split_even');
assert.deepStrictEqual(plan25.tasks, [
  { printerName: 'Xprinter XP-365B', copies: 13, startNumber: 1, totalCount: 25 },
  { printerName: 'KPOS 365B', copies: 12, startNumber: 14, totalCount: 25 }
]);

const plan50 = planRollDistribution({
  jobData: { mode: 'single', count: '50' },
  readyPrinters: [pXprinter, pKpos]
});
assert.strictEqual(plan50.strategy, 'split_even');
assert.deepStrictEqual(plan50.tasks, [
  { printerName: 'Xprinter XP-365B', copies: 25, startNumber: 1, totalCount: 50 },
  { printerName: 'KPOS 365B', copies: 25, startNumber: 26, totalCount: 50 }
]);
console.log('✓ Even 50/50 split & sequential numbering passed (16, 25, 50)');

// 3. Chọn máy rảnh nhất khi <= 15 tem
const chosenIdle = selectSingleRollPrinter([pXprinter, pKpos], { 'Xprinter XP-365B': 1 }, 0);
assert.strictEqual(chosenIdle.name, 'KPOS 365B', 'Phải ưu tiên máy đang rảnh (KPOS) khi Xprinter đang bận');
console.log('✓ Least-busy single printer selection passed');

// 4. Chế độ ghép nhiều loại -> dynamic_mixed_pool
const planMixed = planRollDistribution({
  jobData: {
    mode: 'mixed',
    mixedItems: [
      { capacity: '75', packing: '240', count: 10 },
      { capacity: '200', packing: '105', count: 20 },
      { capacity: '500', packing: '162', count: 5 }
    ]
  },
  readyPrinters: [pXprinter, pKpos]
});
assert.strictEqual(planMixed.strategy, 'dynamic_mixed_pool', 'In ghép >= 2 loại phải dùng dynamic_mixed_pool');
assert.strictEqual(planMixed.totalCount, 35);
assert.strictEqual(planMixed.items.length, 3);
assert.strictEqual(planMixed.items[0].startNumber, 1);
assert.strictEqual(planMixed.items[1].startNumber, 11);
assert.strictEqual(planMixed.items[2].startNumber, 31);
console.log('✓ Dynamic mixed pool plan passed');

// 5. Fallback khi chỉ có 1 máy online
const planFallback = planRollDistribution({
  jobData: { mode: 'single', count: '50' },
  readyPrinters: [pKpos]
});
assert.strictEqual(planFallback.strategy, 'single_printer', 'Khi chỉ có 1 máy online phải tự dồn 100% về máy đó');
assert.strictEqual(planFallback.tasks[0].printerName, 'KPOS 365B');
assert.strictEqual(planFallback.tasks[0].copies, 50);

// 6. Khi ca 2 may khong phan hoi pre-check nhung trong Windows co Xprinter -> emergency_xprinter_fallback
const planEmergency = planRollDistribution({
  jobData: { mode: 'single', count: '10' },
  readyPrinters: [],
  allRollPrinters: [pKpos, pXprinter]
});
assert.strictEqual(planEmergency.strategy, 'single_printer', 'Khi readyPrinters rong nhung co Xprinter van phai du phong qua Xprinter');
assert.strictEqual(planEmergency.emergencyFallback, true);
assert.strictEqual(planEmergency.tasks[0].printerName, 'Xprinter XP-365B');

// 6b. Khi khong co bat ky may tem cuon nao duoc cai -> tra error ro rang
const planNoPrinter = planRollDistribution({
  jobData: { mode: 'single', count: '10' },
  readyPrinters: [],
  allRollPrinters: []
});
assert.ok(planNoPrinter.error, 'Phai tra ve error khi chua cai may in tem cuon nao');

// 7. Nguoi dung chon chi in 1 may cu the (khi may do san sang)
const planOnlyKpos = planRollDistribution({
  jobData: { mode: 'single', count: '50', rollDispatchMode: 'KPOS 365B' },
  readyPrinters: [pXprinter, pKpos]
});
assert.strictEqual(planOnlyKpos.strategy, 'single_printer');
assert.strictEqual(planOnlyKpos.tasks[0].printerName, 'KPOS 365B');
assert.strictEqual(planOnlyKpos.tasks[0].copies, 50);

// 7b. Nguoi dung chon chi in KPOS nhung KPOS offline trong khi Xprinter san sang -> tu dong du phong sang Xprinter
const planKposDownBackup = planRollDistribution({
  jobData: { mode: 'single', count: '30', rollDispatchMode: 'KPOS 365B' },
  readyPrinters: [pXprinter],
  allRollPrinters: [pXprinter, pKpos]
});
assert.strictEqual(planKposDownBackup.strategy, 'single_printer');
assert.strictEqual(planKposDownBackup.fallbackFrom, 'KPOS 365B');
assert.strictEqual(planKposDownBackup.tasks[0].printerName, 'Xprinter XP-365B');
assert.strictEqual(planKposDownBackup.tasks[0].copies, 30);

// 8. Khi tat co tam thoi enabled: false -> luon chay 1 may, fallbackPrinter uu tien Xprinter
const planDisabled = planRollDistribution({
  jobData: { mode: 'single', count: '50' },
  readyPrinters: [pXprinter, pKpos],
  config: { enabled: false, splitThreshold: 15 }
});
assert.strictEqual(planDisabled.strategy, 'single_printer');
assert.strictEqual(planDisabled.tasks[0].copies, 50);
assert.strictEqual(plan50.fallbackPrinter.name, 'Xprinter XP-365B');
console.log('✓ Fallback, Xprinter emergency backup, single-printer override & feature-flag disable tests passed');

// 9. Kiểm tra buildRollHtmlForItem cho mixed plastic-box lấy đúng mã sản phẩm từng dòng
const htmlPlasticItem = buildRollHtmlForItem(
  { category: 'plastic-box', plasticCode: 'T.1688' },
  { type: 'plastic-box', code: 'HM.100', size: '120 × 80 mm', packing: '28' }
);
assert.ok(htmlPlasticItem.includes('HM.100'), 'In ghép hộp nhựa phải lấy đúng mã của từng dòng');
console.log('✓ Mixed plastic-box HTML builder check passed');

// 10. Kiểm tra phát hiện máy in thực tế trên máy hiện tại + TestPreview 1 tem không tốn giấy
(async () => {
  try {
    const detected = getInstalledPrinters(true);
    assert.ok(Array.isArray(detected.rollPrinters), 'rollPrinters phải là mảng');
    assert.ok(detected.rollPrinters.length > 0, 'Phải phát hiện ít nhất 1 máy in tem cuộn trên máy này');
    const { allRollPrinters } = await getReadyRollPrinters(detected);
    assert.ok(allRollPrinters.every(p => typeof p.ready === 'boolean'), 'Mỗi máy in phải có trường ready kiểu boolean');
    console.log('✓ Live hardware detection passed:', allRollPrinters.map(p => `${p.name}[${p.portName}:ready=${p.ready}]`).join(', '));

    const testPrinterName = allRollPrinters.some(p => /kpos/i.test(p.name))
      ? allRollPrinters.find(p => /kpos/i.test(p.name)).name
      : allRollPrinters[0].name;

    const psScript = path.join(__dirname, '..', 'scripts', 'print_image.ps1');
    const testPng = path.join(__dirname, '..', 'data_debug', 'test_sample.png');
    const out = execSync(
      `powershell -NoProfile -ExecutionPolicy Bypass -File "${psScript}" -ImagePath "${testPng}" -PrinterName "${testPrinterName}" -Copies 1 -ShowNumbering 0 -TestPreview 1 -PaperMode roll58x40`,
      { encoding: 'utf-8', timeout: 15000 }
    );
    assert.ok(out.includes('Bounds: 228x157'), `Bounds ${testPrinterName} phải là 228x157, nhận được: ${out}`);
    console.log(`✓ Print preview geometry check passed (${testPrinterName} -> Bounds: 228x157)`);

    // 11. Kiểm tra dừng & hủy lệnh in đang chạy + POST /api/cancel-print + SSE CANCELLED
    const browser = getBrowserPath();
    const ctx = createJobContext(9991);
    assert.strictEqual(isJobCancelled(ctx), false);
    const renderPromise = renderHtmlToPng(htmlPlasticItem, browser, ctx);
    setTimeout(() => cancelAllPrintJobs(true), 50);
    let caughtCancel = false;
    try {
      await renderPromise;
    } catch (e) {
      caughtCancel = !!(e && e.isCancelled);
    }
    assert.ok(caughtCancel, 'renderHtmlToPng phải bị hủy ngay khi cancelAllPrintJobs được gọi');
    assert.strictEqual(isJobCancelled(ctx), true);
    console.log('✓ In-flight job cancellation aborted Chrome render immediately');

    await new Promise((resolve, reject) => {
      server.listen(0, '127.0.0.1', async () => {
        const port = server.address().port;
        try {
          const cancelRes = await fetch(`http://127.0.0.1:${port}/api/cancel-print`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: '{}'
          }).then(r => r.json());
          assert.strictEqual(cancelRes.success, true, 'POST /api/cancel-print phải trả success=true');
          console.log('✓ Real HTTP POST /api/cancel-print endpoint check passed');
          resolve();
        } catch (err) {
          reject(err);
        } finally {
          server.close();
        }
      });
    });

    console.log('--- ALL PARALLEL ROLL PRINTING TESTS PASSED ---');
  } catch (err) {
    console.error('❌ Test failed:', err);
    process.exit(1);
  }
})();
