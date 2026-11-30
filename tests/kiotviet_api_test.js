const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');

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

async function testAsync(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (err) {
    console.error(`✗ ${name}`);
    console.error('  ', err.message);
    process.exitCode = 1;
  }
}

console.log('--- RUNNING KIOTVIET API & BLACKBOX SECURITY TESTS ---');

test('Check 1: .gitignore contains kiotviet.env and kiotviet.json', () => {
  const gi = fs.readFileSync(path.join(__dirname, '..', '.gitignore'), 'utf8');
  assert.ok(gi.includes('kiotviet.env'), '.gitignore must ignore kiotviet.env');
  assert.ok(gi.includes('kiotviet.json'), '.gitignore must ignore kiotviet.json');
});

test('Check 2: kiotviet.env.example template exists with instructions', () => {
  const examplePath = path.join(__dirname, '..', 'kiotviet.env.example');
  assert.ok(fs.existsSync(examplePath), 'kiotviet.env.example must exist');
  const content = fs.readFileSync(examplePath, 'utf8');
  assert.ok(content.includes('KIOTVIET_RETAILER'), 'Must contain KIOTVIET_RETAILER placeholder');
  assert.ok(content.includes('KIOTVIET_CLIENT_ID'), 'Must contain KIOTVIET_CLIENT_ID placeholder');
  assert.ok(content.includes('KIOTVIET_CLIENT_SECRET'), 'Must contain KIOTVIET_CLIENT_SECRET placeholder');
});

test('Check 3: server.js analyzeInvoiceProducts classifies items accurately', () => {
  const serverCode = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  const fnMatch = serverCode.match(/function analyzeInvoiceProducts\([\s\S]*?^}/m);
  assert.ok(fnMatch, 'Must find analyzeInvoiceProducts in server.js');

  const fn = new Function('return ' + fnMatch[0])();

  const mockDetails = [
    { productId: 101, productCode: 'HG75', productName: 'Hũ thủy tinh lục giác 75ml nắp vàng', quantity: 150 },
    { productId: 102, productCode: 'T.1688', productName: 'Hộp nhựa GPPS T.1688 tròn 200x73mm', quantity: 60 },
    { productId: 103, productCode: 'O01', productName: 'Túi hút ẩm thực phẩm 2g', quantity: 10 }
  ];

  const analyzed = fn(mockDetails);
  assert.strictEqual(analyzed.length, 3);

  // Item 1: Glass jar 75ml
  assert.strictEqual(analyzed[0].type, 'glass-jar');
  assert.strictEqual(analyzed[0].capacity, '75');
  assert.strictEqual(analyzed[0].quantity, 150);

  // Item 2: Plastic box T.1688
  assert.strictEqual(analyzed[1].type, 'plastic-box');
  assert.strictEqual(analyzed[1].plasticCode, 'T.1688');
  assert.strictEqual(analyzed[1].quantity, 60);

  // Item 3: Other
  assert.strictEqual(analyzed[2].type, 'unknown');
  assert.strictEqual(analyzed[2].quantity, 10);
});

test('Check 4: UI integration wiring in index.html views & js/app/kiotviet-ui.js', () => {
  const indexHtml = [
    fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'),
    ...fs.readdirSync(path.join(__dirname, '..', 'js', 'app', 'views'))
      .filter(f => f.endsWith('.js'))
      .map(f => fs.readFileSync(path.join(__dirname, '..', 'js', 'app', 'views', f), 'utf8'))
  ].join('\n');
  const kiotUiJs = fs.readFileSync(path.join(__dirname, '..', 'js', 'app', 'kiotviet-ui.js'), 'utf8');

  assert.ok(indexHtml.includes('id="btn-fetch-kiot-order"'), 'index.html views must have #btn-fetch-kiot-order');
  assert.ok(indexHtml.includes('id="kiot-products-box"'), 'index.html views must have #kiot-products-box');
  assert.ok(kiotUiJs.includes('/api/kiotviet/invoice'), 'js/app/kiotviet-ui.js must call /api/kiotviet/invoice');
  assert.ok(kiotUiJs.includes('renderKiotProductsBox'), 'js/app/kiotviet-ui.js must have renderKiotProductsBox');
});

(async () => {
  await testAsync('Check 5: server.js getKiotVietConfig does not leak secret in status endpoint', async () => {
    const serverCode = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
    assert.ok(serverCode.includes('/api/kiotviet/status'), 'server.js must have /api/kiotviet/status endpoint');
    // Ensure the status endpoint only returns configured and retailer
    const statusMatch = serverCode.match(/\/api\/kiotviet\/status'[\s\S]*?res\.end\(JSON\.stringify\(([\s\S]*?)\)\);/);
    assert.ok(statusMatch, 'Must find status endpoint response');
    const returnedJson = statusMatch[1];
    assert.ok(!returnedJson.includes('clientSecret'), 'Status endpoint MUST NEVER return clientSecret');
    assert.ok(!returnedJson.includes('clientId'), 'Status endpoint MUST NOT return clientId');
  });

  console.log(`\nTotal passed: ${passed}`);
  if (process.exitCode && process.exitCode !== 0) {
    process.exit(process.exitCode);
  }
})();
