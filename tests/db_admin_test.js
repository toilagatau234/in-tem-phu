/**
 * tests/db_admin_test.js
 * Kiểm thử Bước 2:
 * - WarehouseDB (SQLite node:sqlite): label_templates, shipping_slips, bulk edit, soft-delete/restore, .jsonl log, Export JSON/MySQL SQL & Import round-trip
 * - AdminAuth: salted scrypt hash, default PIN, login/logout, changePin
 * - HTTP Security: 401 khi chưa có PIN trên /api/admin/*, 403 chặn truy cập trực tiếp data/, logs/, lib/, kiotviet.*
 * - Chrome Headless (CDP): kiểm tra giao diện admin.html (đăng nhập PIN, chọn nhiều dòng, gắn cờ, thêm ghi chú, chuyển tab Log)
 */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dtl-db-test-'));
const tmpData = path.join(tmpRoot, 'data');
const tmpLogs = path.join(tmpRoot, 'logs');
const tmpTemplates = path.join(tmpRoot, 'templates');
fs.mkdirSync(tmpTemplates, { recursive: true });

// Đặt biến môi trường trước khi require server.js để test hoàn toàn cô lập khỏi DB thật
process.env.WAREHOUSE_DATA_DIR = tmpData;
process.env.WAREHOUSE_LOGS_DIR = tmpLogs;
process.env.WAREHOUSE_TEMPLATES_DIR = tmpTemplates;

const { WarehouseDB } = require(path.join(ROOT, 'lib', 'db.js'));
const { AdminAuth } = require(path.join(ROOT, 'lib', 'admin-auth.js'));

function httpReq(port, reqPath, method = 'GET', bodyObj = null, token = '') {
  return new Promise((resolve, reject) => {
    const headers = {};
    if (bodyObj !== null) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path: reqPath,
      method,
      headers
    }, res => {
      let buf = '';
      res.on('data', c => { buf += c; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(buf); } catch (e) {}
        resolve({ status: res.statusCode, headers: res.headers, data: json, raw: buf });
      });
    });
    req.on('error', reject);
    if (bodyObj !== null) req.write(JSON.stringify(bodyObj));
    req.end();
  });
}

(async () => {
  console.log('--- RUNNING STEP 2 DB, LOGS & ADMIN PANEL TESTS ---');

  // 1. Unit tests cho WarehouseDB (cô lập trên thư mục tạm)
  const unitDir = path.join(tmpRoot, 'unit');
  const unitTplDir = path.join(unitDir, 'templates');
  fs.mkdirSync(unitTplDir, { recursive: true });
  // Tạo 1 file template cũ trên disk để test auto-migration
  fs.writeFileSync(path.join(unitTplDir, 'legacy-tpl.json'), JSON.stringify({
    id: 'legacy-tpl',
    name: 'Mẫu cũ từ disk',
    widthMm: 58,
    heightMm: 40,
    indexConfig: { enabled: true, categoryLabel: 'Mẫu cũ' },
    elements: [{ id: 'e1', type: 'text', text: 'Test' }]
  }), 'utf-8');

  const db = new WarehouseDB({
    rootDir: unitDir,
    dataDir: path.join(unitDir, 'data'),
    logsDir: path.join(unitDir, 'logs'),
    templatesDir: unitTplDir
  }).init();

  const migratedList = db.listTemplates();
  assert.ok(migratedList.some(t => t.id === 'legacy-tpl' && t.isPublished), 'Phải tự động migrate templates/*.json vào SQLite');

  // Test Shipping Slips + Bulk + Soft delete + Restore
  const s1 = db.saveShippingSlip({
    orderCode: '33922',
    receiverName: "Chị O'Brien",
    receiverPhone: '0933151486',
    receiverAddress: 'Thủ Dầu Một',
    parcelCount: 3
  }, { upsertByOrder: true, incrementPrint: true });
  const s2 = db.saveShippingSlip({
    orderCode: '33923',
    receiverName: 'Anh Nam',
    receiverPhone: '0912345678',
    receiverAddress: 'Bến Tre',
    parcelCount: 2
  }, { upsertByOrder: true, incrementPrint: true });

  assert.strictEqual(s1.printedCount, 1);
  db.bulkUpdateShippingSlips([s1.id, s2.id], { flag: 'attention', note: 'Kiểm tra cước chành', noteMode: 'append', receiverAddress: 'Chành Tô Châu' });
  const updatedSlips = db.listShippingSlips();
  assert.ok(updatedSlips.every(s => s.flag === 'attention' && s.note.includes('Kiểm tra cước chành') && s.receiverAddress === 'Chành Tô Châu'),
    'Bulk edit phải cập nhật cờ, ghi chú và địa chỉ cho tất cả dòng được chọn');

  db.bulkUpdateShippingSlips([s2.id], { action: 'delete' });
  assert.strictEqual(db.listShippingSlips().length, 1, 'Soft delete phải ẩn khỏi danh sách hoạt động');
  assert.strictEqual(db.listShippingSlips({ onlyDeleted: true }).length, 1, 'Soft delete phải hiện trong Thùng rác');
  db.bulkUpdateShippingSlips([s2.id], { action: 'restore' });
  assert.strictEqual(db.listShippingSlips().length, 2, 'Restore phải khôi phục lại dòng');

  // Test Print Logs (.jsonl)
  db.appendPrintLog({ source: 'unit', category: 'glass-jar', count: 10, status: 'SUCCESS' });
  const logRes = db.readPrintLogs({ limit: 10 });
  assert.strictEqual(logRes.entries.length, 1);
  assert.strictEqual(logRes.entries[0].category, 'glass-jar');

  // Test Export JSON + SQL MySQL + Import round-trip
  const bundle = db.exportBundleJson();
  assert.strictEqual(bundle.tables.label_templates.length, 1);
  assert.strictEqual(bundle.tables.shipping_slips.length, 2);
  const sqlText = db.exportMysqlSql();
  assert.ok(sqlText.includes('CREATE TABLE IF NOT EXISTS `label_templates`'), 'SQL export phải có bảng label_templates');
  assert.ok(sqlText.includes('CREATE TABLE IF NOT EXISTS `shipping_slips`'), 'SQL export phải có bảng shipping_slips');
  assert.ok(sqlText.includes("O\\'Brien"), 'SQL export phải escape dấu nháy đơn an toàn cho MySQL');

  const db2 = new WarehouseDB({
    rootDir: path.join(tmpRoot, 'unit2'),
    dataDir: path.join(tmpRoot, 'unit2', 'data'),
    logsDir: path.join(tmpRoot, 'unit2', 'logs'),
    templatesDir: path.join(tmpRoot, 'unit2', 'templates')
  }).init();
  const imp = db2.importBundleJson(bundle);
  assert.strictEqual(imp.importedTemplates, 1);
  assert.strictEqual(imp.importedSlips, 2);
  assert.strictEqual(db2.listShippingSlips().length, 2);
  db.close();
  db2.close();
  console.log('✓ WarehouseDB CRUD, bulk edit, logs, export JSON/MySQL SQL & import round-trip passed');

  // 2. Unit tests cho AdminAuth
  const authDir = path.join(tmpRoot, 'auth');
  const auth = new AdminAuth({ rootDir: tmpRoot, dataDir: authDir });
  assert.strictEqual(auth.verifyPin('1234'), true, 'PIN mặc định ban đầu phải là 1234');
  assert.strictEqual(auth.verifyPin('9999'), false, 'PIN sai phải trả false');
  const authRaw = fs.readFileSync(path.join(authDir, 'admin-auth.json'), 'utf-8');
  assert.ok(!authRaw.includes('1234'), 'File admin-auth.json tuyệt đối không được lưu plain-text PIN');
  auth.changePin('1234', '8899');
  assert.strictEqual(auth.verifyPin('1234'), false, 'Sau khi đổi PIN, PIN cũ phải vô hiệu');
  assert.strictEqual(auth.verifyPin('8899'), true, 'PIN mới phải hợp lệ');
  console.log('✓ AdminAuth salted hash & PIN rotation passed');

  // 3. Live HTTP API & Security tests trên server.js
  const { server } = require(path.join(ROOT, 'server.js'));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    // Bảo mật: 401 nếu chưa đăng nhập
    const unauthRes = await httpReq(port, '/api/admin/shipping-slips');
    assert.strictEqual(unauthRes.status, 401, 'GET /api/admin/shipping-slips chưa đăng nhập phải trả 401');

    // Bảo mật: 403 chặn truy cập trực tiếp thư mục nội bộ & file bí mật
    for (const secretPath of ['/data/warehouse.db', '/data/admin-auth.json', '/lib/db.js', '/kiotviet.env']) {
      const fRes = await httpReq(port, secretPath);
      assert.strictEqual(fRes.status, 403, `Truy cập trực tiếp ${secretPath} phải bị chặn 403`);
    }

    // Nhân viên ghi phiếu kiện & log không cần PIN
    const recRes = await httpReq(port, '/api/shipping-slips/record', 'POST', {
      shippingOrderCode: '55110',
      shippingReceiverName: 'Cô Lan - Long Xuyên',
      shippingReceiverPhone: '0909888777',
      shippingReceiverAddress: 'Chành Phương Trang Long Xuyên',
      shippingParcelCount: 4
    });
    assert.strictEqual(recRes.status, 200);
    assert.strictEqual(recRes.data.slips[0].orderCode, '55110');

    const logPostRes = await httpReq(port, '/api/print-logs', 'POST', {
      source: 'desktop-a4',
      category: 'shipping-label',
      orderCode: '55110',
      count: 4,
      printer: 'Canon LBP6030',
      status: 'TRIGGERED'
    });
    assert.strictEqual(logPostRes.status, 200);

    // Đăng nhập admin
    const badLogin = await httpReq(port, '/api/admin/auth/login', 'POST', { pin: '0000' });
    assert.strictEqual(badLogin.status, 401);

    const loginRes = await httpReq(port, '/api/admin/auth/login', 'POST', { pin: '1234' });
    assert.strictEqual(loginRes.status, 200);
    const token = loginRes.data.token;
    assert.ok(token, 'Phải trả về session token');

    // API quản trị với token
    const listRes = await httpReq(port, '/api/admin/shipping-slips', 'GET', null, token);
    assert.strictEqual(listRes.status, 200);
    assert.ok(listRes.data.slips.some(s => s.orderCode === '55110'));

    const expSql = await httpReq(port, '/api/admin/export?format=sql', 'GET', null, token);
    assert.strictEqual(expSql.status, 200);
    assert.ok(expSql.raw.includes('55110'));

    const logsGet = await httpReq(port, '/api/admin/logs', 'GET', null, token);
    assert.strictEqual(logsGet.status, 200);
    assert.ok(logsGet.data.entries.some(e => e.orderCode === '55110'));

    console.log('✓ HTTP API authorization (401/403) & admin endpoints passed');

    // 4. Chrome Headless kiểm tra giao diện admin.html
    const chrome = [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
    ].find(p => fs.existsSync(p));

    if (chrome) {
      const tmpProf = fs.mkdtempSync(path.join(os.tmpdir(), 'dtl-admin-cdp-'));
      const cdpPort = 9522 + Math.floor(Math.random() * 300);
      const cp = spawn(chrome, [
        '--headless=new', `--remote-debugging-port=${cdpPort}`,
        '--user-data-dir=' + tmpProf, '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--no-sandbox'
      ]);
      try {
        let tabData = null;
        for (let i = 0; i < 25; i++) {
          await new Promise(r => setTimeout(r, 200));
          try {
            const r = await fetch(`http://127.0.0.1:${cdpPort}/json/new?${encodeURI(`http://127.0.0.1:${port}/admin.html`)}`, { method: 'PUT' });
            if (r.ok) { tabData = await r.json(); break; }
          } catch (e) {}
        }
        assert.ok(tabData && tabData.webSocketDebuggerUrl, 'Chrome CDP phải mở được admin.html');

        const ws = new WebSocket(tabData.webSocketDebuggerUrl);
        await new Promise(res => { ws.onopen = res; });
        const pageErrors = [];
        let mid = 1;
        const pending = new Map();
        ws.addEventListener('message', (evt) => {
          const msg = JSON.parse(evt.data);
          if (msg.id && pending.has(msg.id)) {
            const resolve = pending.get(msg.id);
            pending.delete(msg.id);
            resolve(msg);
          } else if (msg.method === 'Runtime.exceptionThrown') {
            pageErrors.push(msg.params?.exceptionDetails?.exception?.description || 'JS Exception');
          }
        });
        const cdp = (method, params = {}) => new Promise(resolve => {
          const id = mid++;
          pending.set(id, resolve);
          ws.send(JSON.stringify({ id, method, params }));
        });
        const evalJs = async (expression) => {
          const msg = await cdp('Runtime.evaluate', { expression, returnByValue: true });
          return msg.result && msg.result.result ? msg.result.result.value : null;
        };

        await cdp('Runtime.enable');
        let gateReady = false;
        for (let w = 0; w < 25; w++) {
          gateReady = await evalJs(`document.getElementById('auth-gate')?.style.display === 'block'`);
          if (gateReady) break;
          await new Promise(r => setTimeout(r, 150));
        }
        assert.strictEqual(gateReady, true, 'admin.html phải hiển thị màn hình khóa PIN khi chưa đăng nhập');

        // Đăng nhập PIN 1234
        await evalJs(`document.getElementById('auth-pin-input').value = '1234'; document.getElementById('auth-form').dispatchEvent(new Event('submit', { cancelable: true }));`);
        let rowVisible = false;
        for (let w = 0; w < 25; w++) {
          rowVisible = await evalJs(`document.getElementById('admin-workspace')?.style.display === 'block' && document.getElementById('slips-tbody').innerText.includes('55110')`);
          if (rowVisible) break;
          await new Promise(r => setTimeout(r, 150));
        }
        assert.strictEqual(rowVisible, true, 'Sau khi mở khóa PIN, bảng Phiếu kiện phải hiển thị HĐ 55110');

        // Chọn checkbox dòng đầu tiên -> thanh bulk bar xuất hiện -> gắn cờ Cần chú ý & ghi chú
        await evalJs(`document.querySelector('.slip-row-check').click();`);
        await new Promise(r => setTimeout(r, 100));
        const bulkShown = await evalJs(`document.getElementById('slips-bulk-bar').style.display === 'flex'`);
        assert.strictEqual(bulkShown, true, 'Chọn dòng phải hiện thanh thao tác hàng loạt');

        await evalJs(`
          document.getElementById('slips-bulk-flag-select').value = 'urgent';
          document.getElementById('btn-slips-bulk-flag').click();
          document.getElementById('slips-bulk-note-input').value = 'Ghi chu tu CDP';
          document.getElementById('btn-slips-bulk-note').click();
        `);
        let flagged = false;
        for (let w = 0; w < 20; w++) {
          flagged = await evalJs(`document.getElementById('slips-tbody').innerText.includes('Gấp / Quan trọng') && document.getElementById('slips-tbody').innerText.includes('Ghi chu tu CDP')`);
          if (flagged) break;
          await new Promise(r => setTimeout(r, 150));
        }
        assert.strictEqual(flagged, true, 'Cờ và ghi chú hàng loạt phải được lưu và hiển thị');

        // Chuyển sang tab Log in & Xuất dữ liệu
        await evalJs(`document.querySelector('[data-tab="logs"]').click();`);
        let logShown = false;
        for (let w = 0; w < 20; w++) {
          logShown = await evalJs(`document.getElementById('logs-tbody').innerText.includes('55110')`);
          if (logShown) break;
          await new Promise(r => setTimeout(r, 150));
        }
        assert.strictEqual(logShown, true, 'Tab Log in phải hiển thị dòng log của HĐ 55110');
        assert.strictEqual(pageErrors.length, 0, 'admin.html không được có lỗi JS: ' + pageErrors.join('; '));

        try { ws.close(); } catch (e) {}
        console.log('✓ Browser UI verification (admin.html PIN gate, bulk flag/note, logs tab) passed with 0 JS errors');
      } finally {
        try { cp.kill(); } catch (e) {}
        try { fs.rmSync(tmpProf, { recursive: true, force: true }); } catch (e) {}
      }
    }

    console.log('--- ALL STEP 2 DB, LOGS & ADMIN PANEL TESTS PASSED ---');
  } finally {
    try { if (server.closeAllConnections) server.closeAllConnections(); server.close(); } catch (e) {}
    try { require(path.join(ROOT, 'server.js')).warehouseDB.close(); } catch (e) {}
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch (e) {}
  }
})().catch(err => {
  console.error('❌ DB ADMIN TEST FAILED:', err);
  process.exit(1);
});
