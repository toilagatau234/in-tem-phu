/**
 * tests/modular_app_test.js
 * Kiểm thử độc lập cho Bước 1 (Module hóa index.html & js/app.js):
 * 1. Kiểm tra index.html gọn (< 220 dòng), không chứa CDN ngoại vi.
 * 2. Parse toàn bộ <script src="..."> trong index.html, kiểm tra tồn tại và hợp lệ cú pháp JS.
 * 3. Kiểm tra bằng Chrome Headless (CDP) trên cả 2 chế độ:
 *    - http://127.0.0.1:<port>/index.html (mạng LAN / Server)
 *    - file:///.../index.html (mở trực tiếp offline qua .bat)
 *    Đảm bảo 0 lỗi JS/console error, mount đầy đủ DOM, chuyển 3 loại hàng + 2 chế độ + mở/đóng modal hoạt động chuẩn.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const vm = require('vm');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const indexPath = path.join(ROOT, 'index.html');
const indexHtml = fs.readFileSync(indexPath, 'utf-8');

console.log('--- RUNNING MODULAR APP VERIFICATION TESTS (STEP 1) ---');

// 1. Kiểm tra index.html gọn nhẹ & không CDN
const lineCount = indexHtml.split(/\r?\n/).length;
assert.ok(lineCount < 220, `index.html phải gọn < 220 dòng (hiện có ${lineCount} dòng)`);
assert.ok(!/<(script|link)[^>]+(https?:)?\/\/[^"']+/i.test(indexHtml), 'index.html không được chứa link CDN');
console.log(`✓ index.html shell size (${lineCount} lines) & zero-CDN check passed`);

// 2. Parse toàn bộ <script src="..."> trong index.html, kiểm tra file tồn tại và cú pháp JS hợp lệ
const scriptMatches = [...indexHtml.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
assert.ok(scriptMatches.length >= 15, `Phải nạp đủ các module script (hiện tìm thấy ${scriptMatches.length})`);
scriptMatches.forEach(rel => {
  const full = path.join(ROOT, rel);
  assert.ok(fs.existsSync(full), `Không tìm thấy file script: ${rel}`);
  const code = fs.readFileSync(full, 'utf-8');
  new vm.Script(code, { filename: rel });
});
console.log(`✓ All ${scriptMatches.length} scripts exist and pass JS syntax check`);

// 3. Kiểm tra trên Chrome Headless (CDP) cho cả http:// và file://
async function runBrowserCheck(targetUrl, label) {
  const chrome = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  ].find(p => fs.existsSync(p));

  if (!chrome) {
    console.log(`⚠ Bỏ qua kiểm thử trình duyệt (${label}) vì không tìm thấy Chrome/Edge.`);
    return;
  }

  const tmpProf = fs.mkdtempSync(path.join(os.tmpdir(), 'dtl-mod-'));
  const cdpPort = 9422 + Math.floor(Math.random() * 400);
  const cp = spawn(chrome, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    '--user-data-dir=' + tmpProf,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--no-sandbox'
  ]);

  try {
    let tabData = null;
    for (let i = 0; i < 25; i++) {
      await new Promise(r => setTimeout(r, 200));
      try {
        const r = await fetch(`http://127.0.0.1:${cdpPort}/json/new?${encodeURI(targetUrl)}`, { method: 'PUT' });
        if (r.ok) {
          tabData = await r.json();
          break;
        }
      } catch (e) {}
    }
    assert.ok(tabData && tabData.webSocketDebuggerUrl, `[${label}] Không kết nối được Chrome CDP`);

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
        const desc = msg.params?.exceptionDetails?.exception?.description || msg.params?.exceptionDetails?.text || 'Unknown JS exception';
        pageErrors.push(desc);
      }
    });

    const cdpCall = (method, params = {}) => new Promise(resolve => {
      const id = mid++;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });

    const evalJs = async (expression) => {
      const msg = await cdpCall('Runtime.evaluate', { expression, returnByValue: true });
      return msg.result && msg.result.result ? msg.result.result.value : null;
    };

    await cdpCall('Runtime.enable');

    // Chờ trang tải xong và TEMApp khởi tạo
    let loaded = false;
    for (let w = 0; w < 30; w++) {
      loaded = await evalJs('document.readyState === "complete" && !!window.TEMApp && !!document.getElementById("group-glass-jar")');
      if (loaded) break;
      await new Promise(r => setTimeout(r, 200));
    }
    assert.strictEqual(loaded, true, `[${label}] TEMApp và các view module phải được mount hoàn chỉnh`);

    // Kiểm tra đầy đủ namespace và các ID mount quan trọng
    const initCheck = JSON.parse(await evalJs(`JSON.stringify({
      modules: ['Views', 'Repo', 'State', 'Renderers', 'Preview', 'Printers', 'Mixed', 'KiotVietUI', 'LanSync'].every(k => !!window.TEMApp[k]),
      hasCount: !!document.getElementById('count'),
      hasPlasticGroup: !!document.getElementById('group-plastic-box'),
      hasShippingGroup: !!document.getElementById('group-shipping-label'),
      hasMixGlass: !!document.getElementById('mixed-group-glass'),
      hasMixPlastic: !!document.getElementById('mixed-group-plastic'),
      hasMixShipping: !!document.getElementById('mixed-group-shipping'),
      hasModal: !!document.getElementById('modal-kiot-guide'),
      stageChildren: document.getElementById('stage') ? document.getElementById('stage').children.length : 0
    })`));

    assert.strictEqual(initCheck.modules, true, `[${label}] window.TEMApp phải có đủ 9 module`);
    assert.strictEqual(initCheck.hasCount, true, `[${label}] Thiếu #count`);
    assert.strictEqual(initCheck.hasPlasticGroup, true, `[${label}] Thiếu #group-plastic-box`);
    assert.strictEqual(initCheck.hasShippingGroup, true, `[${label}] Thiếu #group-shipping-label`);
    assert.strictEqual(initCheck.hasMixGlass, true, `[${label}] Thiếu #mixed-group-glass`);
    assert.strictEqual(initCheck.hasMixPlastic, true, `[${label}] Thiếu #mixed-group-plastic`);
    assert.strictEqual(initCheck.hasMixShipping, true, `[${label}] Thiếu #mixed-group-shipping`);
    assert.strictEqual(initCheck.hasModal, true, `[${label}] Thiếu #modal-kiot-guide`);
    assert.ok(initCheck.stageChildren > 0, `[${label}] Stage phải render tem mặc định khi mở trang`);

    // Kiểm tra chuyển qua 3 loại hàng & 2 chế độ + mở/đóng Modal
    await evalJs(`document.getElementById('cat-plastic-box').click();`);
    await new Promise(r => setTimeout(r, 100));
    const plasticStage = await evalJs(`document.getElementById('stage').innerText.includes('HỘP NHỰA GPPS')`);
    assert.strictEqual(plasticStage, true, `[${label}] Chuyển sang Hộp nhựa phải render HỘP NHỰA GPPS`);

    await evalJs(`document.getElementById('cat-shipping-label').click();`);
    await new Promise(r => setTimeout(r, 100));
    const shipStage = await evalJs(`document.getElementById('stage').innerText.includes('33922')`);
    assert.strictEqual(shipStage, true, `[${label}] Chuyển sang Phiếu kiện phải render HĐ 33922`);

    // Mở và đóng modal KiotViet
    await evalJs(`document.getElementById('btn-kiot-guide').click();`);
    const modalOpenDisplay = await evalJs(`document.getElementById('modal-kiot-guide').style.display`);
    assert.strictEqual(modalOpenDisplay, 'flex', `[${label}] Bấm #btn-kiot-guide phải mở modal`);
    await evalJs(`document.getElementById('btn-close-kiot-modal').click();`);
    const modalCloseDisplay = await evalJs(`document.getElementById('modal-kiot-guide').style.display`);
    assert.strictEqual(modalCloseDisplay, 'none', `[${label}] Bấm #btn-close-kiot-modal phải đóng modal`);

    // Chuyển tab In Ghép Nhiều Loại ở Hũ thuỷ tinh
    await evalJs(`document.getElementById('cat-glass-jar').click(); document.getElementById('tab-mixed').click();`);
    await new Promise(r => setTimeout(r, 100));
    const mixedOk = await evalJs(`document.getElementById('section-mixed-mode').style.display === 'flex' && document.getElementById('mixed-items-container').children.length > 0`);
    assert.strictEqual(mixedOk, true, `[${label}] Tab In Ghép Nhiều Loại phải hiển thị danh sách tem ghép`);

    assert.strictEqual(pageErrors.length, 0, `[${label}] Phát hiện lỗi JS trên trang: ${pageErrors.join(' | ')}`);

    try { ws.close(); } catch (e) {}
    console.log(`✓ Browser verification (${label}) passed with 0 JS errors`);
  } finally {
    try { cp.kill(); } catch (e) {}
    try { fs.rmSync(tmpProf, { recursive: true, force: true }); } catch (e) {}
  }
}

(async () => {
  const { server } = require(path.join(ROOT, 'server.js'));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  try {
    await runBrowserCheck(`http://127.0.0.1:${port}/index.html`, 'HTTP LAN Server');
    const fileUrl = 'file:///' + indexPath.replace(/\\/g, '/');
    await runBrowserCheck(fileUrl, 'Offline file://');
    console.log('--- ALL MODULAR APP VERIFICATION TESTS PASSED ---');
    try { server.close(); } catch (e) {}
    process.exit(0);
  } catch (err) {
    try { server.close(); } catch (e) {}
    console.error('❌ MODULAR APP TEST FAILED:', err);
    process.exit(1);
  }
})();
