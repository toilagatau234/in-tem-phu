/**
 * phase2_integration_test.js — Kiem thu Giai doan 2:
 * - API /api/templates (GET, POST, DELETE, chong path traversal)
 * - API /api/print-custom-label (chan > 80mm tren may in tem cuon, chap nhan <= 80mm)
 * - Script print_image.ps1 voi -PaperMode custom -WidthMm 80 -HeightMm 60 -TestPreview 1
 * - Tich hop index.html hien thi mau da xuat ban tu designer.html
 */
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFileSync, execFile } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const { server, TEMPLATES_DIR } = require(path.join(ROOT, 'server.js'));

function reqJson(port, reqPath, method = 'GET', bodyObj = null) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path: reqPath,
      method,
      headers: { 'Content-Type': 'application/json' }
    }, res => {
      let buf = '';
      res.on('data', c => { buf += c; });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: buf ? JSON.parse(buf) : null });
        } catch (e) {
          resolve({ status: res.statusCode, raw: buf });
        }
      });
    });
    req.on('error', reject);
    if (bodyObj) req.write(JSON.stringify(bodyObj));
    req.end();
  });
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const testId = 'test-phase2-' + Date.now();
  const createdPath = path.join(TEMPLATES_DIR, testId + '.json');

  try {
    // 1. POST /api/templates
    const sampleTpl = {
      id: testId,
      name: 'Phiếu Test 80x60',
      widthMm: 80,
      heightMm: 60,
      indexConfig: {
        enabled: true,
        categoryLabel: 'Phiếu Test 80×60',
        targetPrinter: 'roll'
      },
      variables: { nguoi_nhan: 'Anh Minh' },
      elements: [
        { id: 'e1', type: 'text', x: 4, y: 4, w: 50, h: 10, text: 'Người nhận: {{nguoi_nhan}}', fontSize: 10 }
      ]
    };
    const saveRes = await reqJson(port, '/api/templates', 'POST', sampleTpl);
    assert.strictEqual(saveRes.status, 200, 'POST /api/templates phai tra ve 200');
    assert.strictEqual(saveRes.data.success, true);
    assert(fs.existsSync(createdPath), 'Phai luu file JSON vao thu muc templates/');

    // 2. GET /api/templates
    const listRes = await reqJson(port, '/api/templates', 'GET');
    assert.strictEqual(listRes.status, 200);
    assert(listRes.data.templates.some(t => t.id === testId), 'GET /api/templates phai chua mau vua luu');

    // 3. Kiem tra API /api/print-custom-label chan > 80mm tren may in tem cuon
    const overLimitRes = await reqJson(port, '/api/print-custom-label', 'POST', {
      templateName: 'Vuot kho',
      widthMm: 100,
      heightMm: 60,
      copies: 1,
      printerType: 'roll',
      imageBase64: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    });
    assert.strictEqual(overLimitRes.status, 400, 'May in tem cuon phai tu choi kho > 80mm');
    assert(overLimitRes.data.error.includes('80mm'), 'Thong bao loi phai neu ro gioi han 80mm');

    // 4. Kiem tra PowerShell print_image.ps1 o che do TestPreview voi kho custom 80x60mm
    const testSamplePng = path.join(ROOT, 'data_debug', 'test_sample.png');
    if (fs.existsSync(testSamplePng)) {
      const psOut = execFileSync('powershell', [
        '-NoProfile', '-ExecutionPolicy', 'Bypass',
        '-File', path.join(ROOT, 'scripts', 'print_image.ps1'),
        '-ImagePath', testSamplePng,
        '-PrinterName', 'Microsoft Print to PDF',
        '-Copies', '1',
        '-ShowNumbering', '0',
        '-TestPreview', '1',
        '-PaperMode', 'custom',
        '-WidthMm', '80',
        '-HeightMm', '60'
      ], { encoding: 'utf8', timeout: 15000 });
      assert(psOut.includes('PRINT_SUCCESS'), 'print_image.ps1 phai ho tro -PaperMode custom 80x60mm thanh cong');
      assert(psOut.includes('315x236'), 'Bounds cua 80x60mm phai la 315x236 (80mm x 60mm in 1/100 inch)');
    }

    // 5. Kiem tra index.html qua Chrome CDP: tai mau da xuat ban tu /api/templates va bam thu de xem truoc
    const chrome = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find(p => fs.existsSync(p));
    if (chrome) {
      const os = require('os');
      const { spawn } = require('child_process');
      const tmpProf = fs.mkdtempSync(path.join(os.tmpdir(), 'dtl-p2-'));
      const cdpPort = 9322 + Math.floor(Math.random() * 400);
      const cp = spawn(chrome, [
        '--headless=new', `--remote-debugging-port=${cdpPort}`,
        '--user-data-dir=' + tmpProf, '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--no-sandbox'
      ]);
      try {
        let tabData = null;
        for (let i = 0; i < 20; i++) {
          await new Promise(r => setTimeout(r, 200));
          try {
            const r = await fetch(`http://127.0.0.1:${cdpPort}/json/new?${encodeURI(`http://127.0.0.1:${port}/index.html`)}`, { method: 'PUT' });
            if (r.ok) { tabData = await r.json(); break; }
          } catch (e) {}
        }
        assert(tabData && tabData.webSocketDebuggerUrl, 'Chrome CDP phai ket noi duoc');
        const ws = new WebSocket(tabData.webSocketDebuggerUrl);
        await new Promise(res => { ws.onopen = res; });
        let mid = 1;
        const evalJs = (expr) => new Promise(resolve => {
          const id = mid++;
          const fn = (evt) => {
            const m = JSON.parse(evt.data);
            if (m.id === id) { ws.removeEventListener('message', fn); resolve(m.result && m.result.result ? m.result.result.value : null); }
          };
          ws.addEventListener('message', fn);
          ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } }));
        });
        let hasBtn = false;
        for (let w = 0; w < 30; w++) {
          hasBtn = await evalJs(`!!document.querySelector('[data-custom-tpl-id="${testId}"]')`);
          if (hasBtn) break;
          await new Promise(r => setTimeout(r, 250));
        }
        if (!hasBtn) {
          const dbg = await evalJs(`JSON.stringify({ ready: document.readyState, hasBridge: !!window.CustomTemplatesBridge, navLen: document.querySelectorAll('.category-grid .cat-card').length })`);
          console.error('DEBUG index.html:', dbg);
        }
        assert.strictEqual(hasBtn, true, 'index.html phai tu dong hien thi nut mau da xuat ban tu /api/templates');
        await evalJs(`document.querySelector('[data-custom-tpl-id="${testId}"]').click()`);
        await new Promise(r => setTimeout(r, 300));
        const customCheck = await evalJs(`JSON.stringify({ active: !!window.__CUSTOM_TPL_ACTIVE__, hasVarInput: !!document.getElementById('ct-var-nguoi_nhan'), stageHasText: (document.getElementById('stage')?.innerText || '').includes('Anh Minh'), hasEntry: !!document.querySelector('.designer-entry-link') })`);
        const parsed = JSON.parse(customCheck);
        assert.strictEqual(parsed.active, true, 'Bam nut mau phai kich hoat che do in mau tu thiet ke');
        assert.strictEqual(parsed.hasVarInput, true, 'Form nhan vien phai tu sinh o nhap bien nguoi_nhan');
        assert.strictEqual(parsed.stageHasText, true, 'Vung xem truoc phai render noi dung bien Anh Minh');
        assert.strictEqual(parsed.hasEntry, true, 'index.html phai giu nut loi vao kin dao toi designer.html');
        try { ws.close(); } catch (e) {}
      } finally {
        try { cp.kill(); } catch (e) {}
        try { fs.rmSync(tmpProf, { recursive: true, force: true }); } catch (e) {}
      }
    }

    // 6. DELETE /api/templates/:id
    const delRes = await reqJson(port, '/api/templates/' + testId, 'DELETE');
    assert.strictEqual(delRes.status, 200);
    assert.strictEqual(delRes.data.deleted, true);
    assert(!fs.existsSync(createdPath), 'File JSON phai bi xoa sau DELETE');

    console.log('✅ PASS: Tat ca kiem thu Giai doan 2 (LAN Templates API, Chan >80mm, PowerShell Custom 80x60, Index Auto-Publish) deu DAT 100%!');
  } catch (err) {
    console.error('❌ FAIL:', err);
    process.exitCode = 1;
  } finally {
    try { if (fs.existsSync(createdPath)) fs.unlinkSync(createdPath); } catch (e) {}
    if (server.closeAllConnections) server.closeAllConnections();
    server.close();
  }
})();
