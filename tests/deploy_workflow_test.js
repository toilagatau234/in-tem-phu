/**
 * tests/deploy_workflow_test.js
 * Kiểm thử Bước 3:
 * - Workflow .github/workflows/ci-and-deploy.yml hợp lệ, đúng thứ tự verify -> deploy_warehouse
 * - Quy tắc 9 (Pure ASCII & REM) cho file .bat/.ps1 mới
 * - Syntax check PowerShell scripts & Dry-run deploy_warehouse.ps1
 * - Endpoint /api/health trả về HTTP 200 { ok: true }
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');

console.log('--- RUNNING STEP 3 DEPLOY & AUTO-UPDATE TESTS ---');

// 1. Kiểm tra workflow GitHub Actions
const wfPath = path.join(ROOT, '.github', 'workflows', 'ci-and-deploy.yml');
assert.ok(fs.existsSync(wfPath), 'Phải có .github/workflows/ci-and-deploy.yml');
const wf = fs.readFileSync(wfPath, 'utf-8');
assert.ok(wf.includes('branches:') && wf.includes('- main'), 'Workflow phải kích hoạt trên nhánh main');
assert.ok(wf.includes('needs: verify'), 'deploy_warehouse phải chờ verify PASS trước khi cập nhật máy kho');
assert.ok(wf.includes('runs-on: [self-hosted, Windows, warehouse]'), 'Phải chạy trên self-hosted Windows warehouse runner');
assert.ok(wf.includes('node tests/db_admin_test.js') && wf.includes('node tests/modular_app_test.js'),
  'Job verify phải chạy test suite Bước 1 và Bước 2');
console.log('✓ GitHub Actions workflow structure check passed');

// 2. Kiểm tra Rule 9 (100% Pure ASCII, không dấu tiếng Việt, không dùng :: trong .bat)
const filesToCheckAscii = [
  path.join(ROOT, 'scripts', 'deploy_warehouse.ps1'),
  path.join(ROOT, 'scripts', 'setup_github_runner.ps1'),
  path.join(ROOT, 'tien-ich', '9-Cai-Dat-Auto-Update-GitHub.bat')
];
filesToCheckAscii.forEach(f => {
  assert.ok(fs.existsSync(f), `Thiếu file ${f}`);
  const txt = fs.readFileSync(f, 'utf-8');
  const nonAscii = txt.match(/[^\x00-\x7F]/g);
  assert.ok(!nonAscii, `Vi phạm Rule 9 (non-ASCII) trong ${path.basename(f)}: ${nonAscii ? nonAscii.join('') : ''}`);
  if (f.endsWith('.bat')) {
    assert.ok(!/^\s*::/m.test(txt), `Vi phạm Rule 9 (dùng :: thay REM) trong ${path.basename(f)}`);
  }
});
console.log('✓ Rule 9 Pure ASCII & REM check passed for deploy scripts');

// 3. Kiểm tra PowerShell parser & Dry-Run deploy_warehouse.ps1
const deployPs1 = path.join(ROOT, 'scripts', 'deploy_warehouse.ps1');
const setupPs1 = path.join(ROOT, 'scripts', 'setup_github_runner.ps1');
[deployPs1, setupPs1].forEach(psFile => {
  const escaped = psFile.replace(/'/g, "''");
  execFileSync('powershell', [
    '-NoProfile', '-Command',
    `$errs = $null; [System.Management.Automation.Language.Parser]::ParseFile('${escaped}', [ref]$null, [ref]$errs) | Out-Null; if ($errs.Count -gt 0) { throw $errs[0].Message }`
  ], { encoding: 'utf-8', timeout: 10000 });
});
const dryOut = execFileSync('powershell', [
  '-NoProfile', '-ExecutionPolicy', 'Bypass',
  '-File', deployPs1, '-AppDir', ROOT, '-DryRun', '1'
], { encoding: 'utf-8', timeout: 10000 });
assert.ok(dryOut.includes('[DRY-RUN]'), 'deploy_warehouse.ps1 DryRun phải chạy thành công');
console.log('✓ PowerShell parser & deploy_warehouse.ps1 dry-run passed');

// 4. Kiểm tra /api/health endpoint
(async () => {
  const os = require('os');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dtl-health-'));
  process.env.WAREHOUSE_DATA_DIR = path.join(tmpDir, 'data');
  process.env.WAREHOUSE_LOGS_DIR = path.join(tmpDir, 'logs');
  process.env.WAREHOUSE_TEMPLATES_DIR = path.join(tmpDir, 'templates');

  const { server, warehouseDB } = require(path.join(ROOT, 'server.js'));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  try {
    const res = await new Promise((resolve, reject) => {
      http.get({ hostname: '127.0.0.1', port, path: '/api/health' }, r => {
        let b = '';
        r.on('data', c => { b += c; });
        r.on('end', () => resolve({ status: r.statusCode, data: JSON.parse(b) }));
      }).on('error', reject);
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.ok, true);
    console.log('✓ Live /api/health endpoint check passed');
    console.log('--- ALL STEP 3 DEPLOY & AUTO-UPDATE TESTS PASSED ---');
  } finally {
    try { if (server.closeAllConnections) server.closeAllConnections(); server.close(); } catch (e) {}
    try { warehouseDB.close(); } catch (e) {}
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) {}
  }
})().catch(err => {
  console.error('❌ DEPLOY WORKFLOW TEST FAILED:', err);
  process.exit(1);
});
