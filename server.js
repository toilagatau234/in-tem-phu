/**
 * server.js — Máy chủ cục bộ siêu nhẹ phục vụ in tem phụ từ điện thoại qua máy tính
 * Hỗ trợ in tự động 100% không cần thao tác trên máy tính!
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, execSync } = require('child_process');

function logServer(msg) {
  const ts = new Date().toLocaleTimeString('vi-VN');
  console.log(`[${ts}] ${msg}`);
}

// Đảm bảo máy chủ luôn chạy ổn định 24/7, không bao giờ bị sập
process.on('uncaughtException', (err) => {
  console.error('⚠️ [Lỗi không đồng bộ đã được bắt]:', err.message);
});
process.on('unhandledRejection', (reason) => {
  console.error('⚠️ [Lỗi Promise đã được xử lý]:', reason);
});

const PORT = parseInt(process.env.PORT, 10) || 3000;
const ROOT_DIR = __dirname;

// Dữ liệu mẫu tem chuẩn
const D = {
  title: 'HŨ THUỶ TINH',
  material: 'Thủy tinh 100%.',
  hdsd: 'Sử dụng chứa đựng thực phẩm.',
  storage: 'Nơi sạch sẽ, khô ráo thoáng mát.',
  warning: 'Hàng thủy tinh dễ vỡ, nên nhẹ tay.',
  origin: 'Trung Quốc',
  importer: 'CÔNG TY TNHH MTV ĐẠI TÀI LỢI',
  impAddress: '716 Nguyễn Huệ, Phường Mỹ Trà, Tỉnh Đồng Tháp.',
  cbNumber: '04/ĐTL/2026'
};

function formatPacking(raw) {
  const v = (raw || '').toString().trim();
  if (!v) return '...hũ/thùng';
  if (v.includes('hũ') || v.includes('thùng') || v.includes('/')) return v;
  return v + ' hũ/thùng';
}

function formatCapacity(raw) {
  if (raw === null || raw === undefined || raw === '') return '... ml';
  const v = raw.toString().trim();
  if (!v) return '... ml';
  if (v.toLowerCase().includes('ml') || v.toLowerCase().includes('l')) return v;
  return v + ' ml';
}

function buildHTML(capRaw, packRaw, cbRaw) {
  const cap = formatCapacity(capRaw);
  const packing = formatPacking(packRaw);
  const cb = (cbRaw || D.cbNumber).trim();

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 58mm;
    height: 40mm;
    background: #ffffff;
    overflow: hidden;
  }
  .label {
    width: 58mm;
    height: 40mm;
    padding: 1.2mm 2.2mm 1.6mm 2.2mm;
    box-sizing: border-box;
    font-family: "Times New Roman", Times, "Liberation Serif", serif;
    font-size: 6.5pt;
    line-height: 1.21;
    color: #000000;
    background: #ffffff;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
  }
  .title {
    text-align: center;
    font-weight: bold;
    font-size: 8.5pt;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: #000000;
    margin-bottom: 0.5mm;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 0.32mm;
    color: #000000;
  }
  .row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  strong { font-weight: bold; }
</style>
</head>
<body>
  <div class="label">
    <div class="title">${D.title}</div>
    <div class="body">
      <div><strong>Thành phần:</strong> ${D.material}</div>
      <div class="row">
        <span><strong>Quy cách đóng gói: ${packing}</strong></span>
        <span><strong>dung tích: ${cap}</strong></span>
      </div>
      <div><strong>Hướng dẫn sử dụng:</strong> ${D.hdsd}</div>
      <div><strong>Hướng dẫn bảo quản:</strong> ${D.storage}</div>
      <div><strong>Thông tin, cảnh báo:</strong> ${D.warning}</div>
      <div><strong>- Xuất xứ:</strong> ${D.origin}</div>
      <div><strong>- Nhập khẩu và phân phối bởi:</strong> <strong>${D.importer}</strong></div>
      <div><strong>Địa chỉ:</strong> ${D.impAddress}</div>
      <div>Số tự công bố: ${cb}</div>
    </div>
  </div>
</body>
</html>`;
}

// Hàm tạo HTML tem hộp nhựa GPPS (Phương án 2: Chuẩn pháp lý sản xuất & phân phối)
function buildPlasticHTML(codeRaw, sizeRaw, packingRaw, packUnitRaw, nsxRaw, bundleRaw) {
  const code = (codeRaw || 'T.1688').trim();
  const rawSize = (sizeRaw || '200 × 73 mm').trim();
  const countMul = (rawSize.match(/×|x/g) || []).length;
  const size = (rawSize.startsWith('Ø') || rawSize.startsWith('ø') || countMul >= 2) ? rawSize : ('Ø' + rawSize);
  const packNum = (packingRaw || '28').trim();
  const packUnit = (packUnitRaw || 'hộp/cây').trim();
  let packing = `${packNum} ${packUnit}`;
  if (packUnit === 'cây/kiện') {
    const bundleNum = (bundleRaw || '3').trim();
    packing = `${packNum} hộp/cây, ${bundleNum} cây/kiện`;
  }
  const shortAddr = 'Ấp 1, Xã Tân Vĩnh Lộc.';

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 58mm;
    height: 40mm;
    background: #ffffff;
    overflow: hidden;
  }
  .label {
    width: 58mm;
    height: 40mm;
    padding: 1.2mm 2.2mm 1.6mm 2.2mm;
    box-sizing: border-box;
    font-family: "Times New Roman", Times, "Liberation Serif", serif;
    font-size: 6.3pt;
    line-height: 1.22;
    color: #000000;
    background: #ffffff;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
  }
  .title {
    text-align: center;
    font-weight: bold;
    font-size: 8.5pt;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: #000000;
    margin-bottom: 0.5mm;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 0.28mm;
    color: #000000;
  }
  .row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  strong { font-weight: bold; }
</style>
</head>
<body>
  <div class="label">
    <div class="title">HỘP NHỰA GPPS</div>
    <div class="body">
      <div><strong>Thành phần:</strong> 100% Nhựa thực phẩm GPPS.</div>
      <div class="row">
        <span><strong>Mã SP:</strong> <strong>${code}</strong></span>
        <span><strong>Kích thước:</strong> ${size}</span>
      </div>
      <div><strong>Quy cách:</strong> ${packing}</div>
      <div><strong>Công dụng:</strong> Dùng để chứa đựng thực phẩm.</div>
      <div><strong>Bảo quản:</strong> Nơi khô ráo, thoáng mát, nhiệt độ phòng.</div>
      <div class="row">
        <span><strong>- Xuất xứ:</strong> Việt Nam</span>
        <span><strong>ĐC SX:</strong> ${shortAddr}</span>
      </div>
      <div><strong>- Sản xuất:</strong> CTY TNHH SẢN XUẤT - THƯƠNG MẠI<br>&nbsp; GIA CÔNG ÉP NHỰA NHẬT VƯƠNG</div>
      <div><strong>Địa chỉ:</strong> A4/1/3 Ấp 1, Xã Tân Vĩnh Lộc, TP. Hồ Chí Minh.</div>
      <div><strong>- Phân phối:</strong> <strong>CÔNG TY TNHH MTV ĐẠI TÀI LỢI</strong></div>
      <div><strong>Địa chỉ:</strong> 716 Nguyễn Huệ, P. Mỹ Trà, Tỉnh Đồng Tháp.</div>
    </div>
  </div>
</body>
</html>`;
}

// Tự động tìm trình duyệt Chromium để render tem (Chrome hoặc Microsoft Edge có sẵn trên Windows)
function getBrowserPath() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    path.join(process.env['ProgramFiles(x86)'] || '', 'Microsoft\\Edge\\Application\\msedge.exe'),
    path.join(process.env.ProgramFiles || '', 'Microsoft\\Edge\\Application\\msedge.exe')
  ];
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

// Hàm render và in tem hàng loạt siêu tốc bằng Chrome / Edge Headless + PowerShell
async function renderAndPrintBulk(htmlContent, copies, printerName, psScript, browserPath, totalCount, startNumber) {
  if (!browserPath) {
    throw new Error('Không tìm thấy Google Chrome hoặc Microsoft Edge trên máy tính để render tem.');
  }
  const tempHtml = path.join(os.tmpdir(), `tem_render_${Date.now()}_${Math.random().toString(36).substring(7)}.html`);
  const tempPng = path.join(os.tmpdir(), `tem_label_${Date.now()}_${Math.random().toString(36).substring(7)}.png`);
  fs.writeFileSync(tempHtml, htmlContent, 'utf-8');

  const cdpPort = 9240 + Math.floor(Math.random() * 50);
  const userDataDir = path.join(os.tmpdir(), `chrome_cdp_${Date.now()}_${Math.random().toString(36).substring(7)}`);
  
  let spawnErr = null;
  const chromeProc = spawn(browserPath, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--no-sandbox'
  ]);
  chromeProc.on('error', (err) => { spawnErr = err; });

  try {
    const fileUrl = 'file:///' + tempHtml.replace(/\\/g, '/');
    const targetUrl = `http://127.0.0.1:${cdpPort}/json/new?${encodeURI(fileUrl)}`;
    
    // Thử kết nối vào CDP của trình duyệt (thử lại tối đa 4 giây để chống lỗi khởi động chậm)
    let tabData = null;
    for (let attempt = 0; attempt < 16; attempt++) {
      if (spawnErr) {
        throw new Error(`Lỗi khởi động ${path.basename(browserPath)}: ${spawnErr.message}`);
      }
      await new Promise(r => setTimeout(r, 250));
      try {
        const res = await fetch(targetUrl, { method: 'PUT' });
        if (res.ok) {
          tabData = await res.json();
          break;
        }
      } catch (e) {
        // Chờ thêm nếu trình duyệt chưa sẵn sàng cổng CDP
      }
    }

    if (!tabData || !tabData.webSocketDebuggerUrl) {
      throw new Error(`Trình duyệt ${path.basename(browserPath)} không phản hồi cổng CDP ${cdpPort}.`);
    }

    const ws = new WebSocket(tabData.webSocketDebuggerUrl);
    ws.onerror = () => {};
    ws.onclose = () => {};
    await new Promise(res => ws.onopen = res);

    let msgId = 1;
    function send(method, params = {}) {
      return new Promise((resolve) => {
        const id = msgId++;
        const handler = (evt) => {
          const msg = JSON.parse(evt.data);
          if (msg.id === id) {
            ws.removeEventListener('message', handler);
            resolve(msg.result);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    await send('Emulation.setDeviceMetricsOverride', {
      width: 219,
      height: 151,
      deviceScaleFactor: 3.125,
      mobile: false
    });
    await new Promise(r => setTimeout(r, 150));

    const shot = await send('Page.captureScreenshot', {
      format: 'png',
      clip: { x: 0, y: 0, width: 219, height: 151, scale: 3.125 }
    });

    fs.writeFileSync(tempPng, Buffer.from(shot.data, 'base64'));
    try { ws.close(); } catch (e) {}

    // Gửi lệnh in 1 LẦN DUY NHẤT với số lượng copies đến máy in
    // Driver máy in Xprinter sẽ in liên tục toàn bộ số tem theo tốc độ phần cứng 127mm/s
    const safeCopies = Math.max(1, parseInt(copies, 10) || 1);
    const safeTotal = Math.max(safeCopies, parseInt(totalCount, 10) || safeCopies);
    const safeStart = Math.max(1, parseInt(startNumber, 10) || 1);
    const cmd = `powershell -NoProfile -ExecutionPolicy Bypass -File "${psScript}" -ImagePath "${tempPng}" -PrinterName "${printerName}" -Copies ${safeCopies} -TotalCount ${safeTotal} -StartNumber ${safeStart} -ShowNumbering 1`;
    execSync(cmd, { encoding: 'utf-8', timeout: 15000 });

    try { fs.unlinkSync(tempHtml); fs.unlinkSync(tempPng); } catch (e) {}
  } finally {
    try { chromeProc.kill(); } catch (e) {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (e) {}
  }
}

let cachedShippingCSS = null;
function getShippingCSS() {
  if (cachedShippingCSS) return cachedShippingCSS;
  try {
    const tokens = fs.readFileSync(path.join(ROOT_DIR, 'css', 'tokens.css'), 'utf-8');
    const label = fs.readFileSync(path.join(ROOT_DIR, 'css', 'label.css'), 'utf-8');
    cachedShippingCSS = tokens + '\n' + label;
  } catch (e) {
    cachedShippingCSS = '';
  }
  return cachedShippingCSS;
}

function escapeHtmlStr(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function formatPhoneServer(p) {
  if (!p) return '';
  const digits = String(p).replace(/\D/g, '');
  if (digits.length === 10) {
    return digits.slice(0, 4) + ' ' + digits.slice(4, 7) + ' ' + digits.slice(7);
  }
  return p;
}

function buildShippingParcelServerHTML(item, parcelIndex, totalParcels, isStorage, numbering) {
  const orderCode = escapeHtmlStr((item.shippingOrderCode || '33922').trim());
  const sName = escapeHtmlStr((item.shippingSenderName || 'DTL').trim());
  const sPhone = escapeHtmlStr(formatPhoneServer(item.shippingSenderPhone || '0858105272'));
  const rName = escapeHtmlStr((item.shippingReceiverName || 'Chị Uyên Vy - Thủ Dầu Một').trim());
  const rPhone = escapeHtmlStr(formatPhoneServer(item.shippingReceiverPhone || '0933151486'));
  const rAddr = escapeHtmlStr((item.shippingReceiverAddress || 'Phường Thủ Dầu Một').trim());
  const totalP = parseInt(totalParcels, 10) || 1;
  const border = item.border || 'solid';
  const hasSender = (item.shippingSenderMode !== 'none') && !!(sName || sPhone);
  const isLongDest = (rAddr && rAddr.length > 30);

  const countHTML = (!isStorage && numbering)
    ? `<span class="pl-count-num">${parcelIndex}</span><span class="pl-count-of">/${totalP}</span>`
    : (isStorage
        ? `<span class="pl-storage-badge-mini">TỔNG</span><span class="pl-count-num">${totalP}</span>`
        : `<span class="pl-count-num">${totalP}</span>`);

  return `<div class="parcel-label${!hasSender ? ' no-sender' : ''}${isStorage ? ' storage-label' : ''}" data-border="${border}"${isStorage ? ' data-storage="true"' : ''}${isLongDest ? ' data-long-dest="true"' : ''}>
    <div class="pl-main">
      <div class="pl-header-row">
        <div class="pl-field-label">Người nhận</div>
        ${isStorage ? '<span class="pl-storage-tag">📌 KẸP HÓA ĐƠN LƯU KHO</span>' : ''}
      </div>
      <div class="pl-name">${rName}</div>
      <div class="pl-phone">${rPhone}</div>
      <div class="pl-dest">
        <span class="pl-field-label">Gửi về</span>
        <span class="pl-dest-val">${rAddr}</span>
      </div>
    </div>
    <div class="pl-side">
      <div class="pl-count${isStorage ? ' pl-count-storage' : ''}">${countHTML}<span class="pl-count-unit">kiện</span></div>
      <div class="pl-hd">
        <span class="pl-field-label">HĐ</span>
        <span class="pl-hd-code">${orderCode}</span>
      </div>
      ${hasSender ? `
      <div class="pl-sender">
        <span class="pl-field-label">Người gửi</span>
        <div class="pl-sender-line">
          <span class="pl-sender-name">${sName}</span>
          ${sPhone ? `<span class="pl-sender-phone">${sPhone}</span>` : ''}
        </div>
      </div>` : ''}
    </div>
  </div>`;
}

async function renderAndPrintShippingA4(jobData, printerName, psScript, browserPath) {
  if (!browserPath) {
    throw new Error('Không tìm thấy Google Chrome hoặc Microsoft Edge trên máy tính để render tem.');
  }

  const density = parseInt(jobData.shippingDensity, 10) || 8;
  const totalParcelsCount = parseInt(jobData.shippingParcelCount, 10) || 1;
  const numbering = (jobData.shippingNumbering !== false);
  const includeStorage = (jobData.shippingIncludeStorage !== false);

  const allParcelsHTML = [];

  // 1. Tem lưu kho in đầu tiên (chỉ ghi số tổng kiện)
  if (includeStorage) {
    allParcelsHTML.push(buildShippingParcelServerHTML(jobData, 0, totalParcelsCount, true, numbering));
  }

  // 2. Các tem kiện hàng 1..N
  for (let pIdx = 1; pIdx <= totalParcelsCount; pIdx++) {
    allParcelsHTML.push(buildShippingParcelServerHTML(jobData, pIdx, totalParcelsCount, false, numbering));
  }

  const totalPages = Math.ceil(allParcelsHTML.length / density);
  const remaining = allParcelsHTML.slice();
  const pageFiles = [];
  const pngFiles = [];

  const css = getShippingCSS();

  for (let page = 1; page <= totalPages; page++) {
    const pageParcels = remaining.splice(0, density);
    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
${css}
* { box-sizing: border-box; }
html, body {
  margin: 0 !important;
  padding: 0 !important;
  width: 210mm !important;
  height: 297mm !important;
  background: #ffffff !important;
  overflow: hidden !important;
}
.sheet {
  width: 210mm !important;
  height: 297mm !important;
  padding: 6mm 6mm !important;
  background: #ffffff !important;
  box-sizing: border-box !important;
}
</style>
</head>
<body data-printer="canon" data-cat="shipping-label">
  <div class="sheet">
    <div class="parcel-strip-grid" data-per-page="${density}">
      ${pageParcels.join('')}
    </div>
  </div>
</body>
</html>`;

    const tempHtml = path.join(os.tmpdir(), `shipping_a4_${Date.now()}_p${page}_${Math.random().toString(36).substring(7)}.html`);
    const tempPng = path.join(os.tmpdir(), `shipping_a4_${Date.now()}_p${page}_${Math.random().toString(36).substring(7)}.png`);
    fs.writeFileSync(tempHtml, html, 'utf-8');
    pageFiles.push(tempHtml);
    pngFiles.push(tempPng);
  }

  const cdpPort = 9240 + Math.floor(Math.random() * 50);
  const userDataDir = path.join(os.tmpdir(), `chrome_cdp_ship_${Date.now()}_${Math.random().toString(36).substring(7)}`);

  let spawnErr = null;
  const chromeProc = spawn(browserPath, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--no-sandbox'
  ]);
  chromeProc.on('error', (err) => { spawnErr = err; });

  try {
    for (let attempt = 0; attempt < 16; attempt++) {
      if (spawnErr) throw new Error(`Lỗi khởi động trình duyệt: ${spawnErr.message}`);
      await new Promise(r => setTimeout(r, 250));
      try {
        const res = await fetch(`http://127.0.0.1:${cdpPort}/json/version`);
        if (res.ok) break;
      } catch (e) {}
    }

    for (let idx = 0; idx < pageFiles.length; idx++) {
      const htmlPath = pageFiles[idx];
      const pngPath = pngFiles[idx];
      const fileUrl = 'file:///' + htmlPath.replace(/\\/g, '/');
      const targetUrl = `http://127.0.0.1:${cdpPort}/json/new?${encodeURI(fileUrl)}`;

      const res = await fetch(targetUrl, { method: 'PUT' });
      const tabData = await res.json();
      const ws = new WebSocket(tabData.webSocketDebuggerUrl);
      ws.onerror = () => {};
      ws.onclose = () => {};
      await new Promise(res => ws.onopen = res);

      let msgId = 1;
      function send(method, params = {}) {
        return new Promise((resolve) => {
          const id = msgId++;
          const handler = (evt) => {
            const msg = JSON.parse(evt.data);
            if (msg.id === id) {
              ws.removeEventListener('message', handler);
              resolve(msg.result);
            }
          };
          ws.addEventListener('message', handler);
          ws.send(JSON.stringify({ id, method, params }));
        });
      }

      await send('Emulation.setDeviceMetricsOverride', {
        width: 794,
        height: 1123,
        deviceScaleFactor: 2.0,
        mobile: false
      });
      await new Promise(r => setTimeout(r, 200));

      const shot = await send('Page.captureScreenshot', {
        format: 'png',
        clip: { x: 0, y: 0, width: 794, height: 1123, scale: 2.0 }
      });

      fs.writeFileSync(pngPath, Buffer.from(shot.data, 'base64'));
      try { ws.close(); } catch (e) {}
    }

    // Gửi lệnh in các trang A4 qua PowerShell
    const cmd = (pngFiles.length === 1)
      ? `powershell -NoProfile -ExecutionPolicy Bypass -File "${psScript}" -ImagePath "${pngFiles[0]}" -PrinterName "${printerName}" -Copies 1 -ShowNumbering 0`
      : `powershell -NoProfile -ExecutionPolicy Bypass -File "${psScript}" -ImagePaths "${pngFiles.join(',')}" -PrinterName "${printerName}" -Copies 1 -ShowNumbering 0`;

    execSync(cmd, { encoding: 'utf-8' });
  } finally {
    try { chromeProc.kill(); } catch (e) {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (e) {}
    pageFiles.forEach(f => { try { fs.unlinkSync(f); } catch (e) {} });
    pngFiles.forEach(f => { try { fs.unlinkSync(f); } catch (e) {} });
  }
}

let cachedPrinters = null;
let lastPrintersCheck = 0;

// Tự động quét và nhận diện máy in trên máy tính hiện tại (Canon, Brother, Xprinter...)
function getInstalledPrinters(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedPrinters && (now - lastPrintersCheck < 20000)) {
    return cachedPrinters;
  }
  try {
    const stdout = execSync(
      'powershell -NoProfile -Command "Get-CimInstance Win32_Printer | Select-Object Name, DriverName, PortName, Default | ConvertTo-Json -Compress"',
      { encoding: 'utf-8', timeout: 12000 }
    );
    let list = JSON.parse(stdout);
    if (!Array.isArray(list)) list = [list];

    const virtualRegex = /(pdf|xps|onenote|fax)/i;
    const rollRegex = /(xprinter|xp-|ipos|barcode|label|thermal|gprinter|hprt)/i;
    const docRegex = /(brother|canon|hp|epson|pantum|ricoh|xerox|laserjet|lbp)/i;

    let rollPrinter = null;
    let a4Printer = null;

    // Tìm máy in tem cuộn
    const rollCandidate = list.find(p => rollRegex.test(p.Name) || rollRegex.test(p.DriverName));
    if (rollCandidate) rollPrinter = rollCandidate.Name;

    // Tìm máy in văn phòng A4 (ưu tiên Brother, Canon, HP...)
    const docCandidate = list.find(p => !virtualRegex.test(p.Name) && (docRegex.test(p.Name) || docRegex.test(p.DriverName)));
    if (docCandidate) {
      a4Printer = docCandidate.Name;
    } else {
      const defaultNonVirtual = list.find(p => p.Default && !virtualRegex.test(p.Name) && !rollRegex.test(p.Name));
      if (defaultNonVirtual) a4Printer = defaultNonVirtual.Name;
    }

    cachedPrinters = {
      rollPrinter: rollPrinter || 'Xprinter XP-365B',
      a4Printer: a4Printer || 'Canon LBP6030/6040/6018L',
      hasRollPrinter: !!rollPrinter,
      hasBrother: !!(a4Printer && /brother/i.test(a4Printer)),
      hasCanon: !!(a4Printer && /canon/i.test(a4Printer)),
      brandA4: (a4Printer && /brother/i.test(a4Printer)) ? 'Brother' : ((a4Printer && /canon/i.test(a4Printer)) ? 'Canon' : 'A4'),
      printers: list.filter(p => !virtualRegex.test(p.Name))
    };
    lastPrintersCheck = now;
    return cachedPrinters;
  } catch (err) {
    return cachedPrinters || {
      rollPrinter: 'Xprinter XP-365B',
      a4Printer: 'Canon LBP6030/6040/6018L',
      hasRollPrinter: false,
      hasBrother: false,
      hasCanon: true,
      brandA4: 'Canon',
      printers: []
    };
  }
}

// Hàm in ấn tự động trên máy tính
async function executePrintJob(jobData) {
  const timestamp = new Date().toLocaleTimeString('vi-VN');
  const detected = getInstalledPrinters();
  const isA4 = (jobData.printer === 'canon' || jobData.printer === 'a4' || jobData.printer === 'brother');
  
  // Tự động chọn đúng máy in: nếu là A4 dùng máy A4 phát hiện (Brother hoặc Canon), nếu là roll dùng Xprinter
  let printerName = jobData.targetPrinter;
  if (!printerName) {
    printerName = isA4 ? detected.a4Printer : detected.rollPrinter;
  }

  const browserPath = getBrowserPath();
  const psScript = path.join(ROOT_DIR, 'scripts', 'print_image.ps1');

  if (jobData.category === 'shipping-label') {
    const totalP = parseInt(jobData.shippingParcelCount, 10) || 1;
    const orderCode = jobData.shippingOrderCode || '33922';
    console.log(`[${timestamp}] 🖨️  Bắt đầu xử lý in phiếu kiện chành xe: HĐ ${orderCode} (${totalP} kiện) ra máy ${printerName}`);
    await renderAndPrintShippingA4(jobData, printerName, psScript, browserPath);
    console.log(`[${timestamp}] ✅ In hoàn tất phiếu kiện chành xe HĐ ${orderCode}`);
    return { success: true, count: totalP, printer: printerName };
  }

  if (jobData.mode === 'single' || !Array.isArray(jobData.mixedItems) || jobData.mixedItems.length === 0) {
    const isPlastic = (jobData.category === 'plastic-box');
    const cap = jobData.capacity || '200';
    const pack = jobData.packing || '105';
    const cb = jobData.cbNumber || D.cbNumber;
    const count = parseInt(jobData.count, 10) || 1;
    const labelDesc = isPlastic ? `Hộp Nhựa ${jobData.plasticCode || 'GPPS'}` : `${cap}ml`;

    console.log(`[${timestamp}] 🖨️  Bắt đầu xử lý in siêu tốc: ${count} tem ${labelDesc} ra máy ${printerName}`);

    const htmlContent = isPlastic
      ? buildPlasticHTML(jobData.plasticCode, jobData.plasticSize, jobData.plasticPacking, jobData.plasticPackUnit, jobData.plasticNsx, jobData.plasticBundle)
      : buildHTML(cap, pack, cb);

    await renderAndPrintBulk(htmlContent, count, printerName, psScript, browserPath, count, 1);

    console.log(`[${timestamp}] ✅ In hoàn tất ${count} tem ${labelDesc}`);
    return { success: true, count, printer: printerName };
  } else {
    // Chế độ in ghép nhiều loại
    console.log(`[${timestamp}] 🖨️  Bắt đầu xử lý in ghép ${jobData.mixedItems.length} loại tem ra máy ${printerName}`);
    const isPlastic = (jobData.category === 'plastic-box');

    const totalMixedCount = jobData.mixedItems.reduce((sum, item) => sum + (parseInt(item.count, 10) || 1), 0);
    let currentStart = 1;

    for (const item of jobData.mixedItems) {
      const itemCount = parseInt(item.count, 10) || 1;
      const htmlContent = isPlastic
        ? buildPlasticHTML(jobData.plasticCode, jobData.plasticSize, jobData.plasticPacking, jobData.plasticPackUnit, jobData.plasticNsx, jobData.plasticBundle)
        : buildHTML(item.capacity, item.packing, jobData.cbNumber || D.cbNumber);

      await renderAndPrintBulk(htmlContent, itemCount, printerName, psScript, browserPath, totalMixedCount, currentStart);
      currentStart += itemCount;
    }
    console.log(`[${timestamp}] ✅ In ghép hoàn tất ${totalMixedCount} tem!`);
    return { success: true, mixed: true, totalCount: totalMixedCount };
  }
}

// Lấy danh sách địa chỉ IP mạng nội bộ thật (ưu tiên Wi-Fi)
function getNetworkIPs() {
  const interfaces = os.networkInterfaces();
  const realIPs = [];

  for (const [name, ifaces] of Object.entries(interfaces)) {
    const isVirtual = /vmware|virtual|vbox|vethernet|loopback|pseudo/i.test(name);
    for (const iface of ifaces) {
      if (iface.family === 'IPv4' && !iface.internal) {
        if (!isVirtual) {
          const isWifi = /wi-fi|wlan|wireless/i.test(name);
          realIPs.push({ name, ip: iface.address, isWifi });
        }
      }
    }
  }

  realIPs.sort((a, b) => (b.isWifi ? 1 : 0) - (a.isWifi ? 1 : 0));

  if (realIPs.length === 0) {
    for (const [name, ifaces] of Object.entries(interfaces)) {
      for (const iface of ifaces) {
        if (iface.family === 'IPv4' && !iface.internal) {
          realIPs.push({ name, ip: iface.address, isWifi: false });
        }
      }
    }
  }

  return realIPs;
}

const networkIPs = getNetworkIPs();
const primaryIP = networkIPs[0] ? networkIPs[0].ip : 'localhost';

let sseClients = [];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.zip': 'application/zip',
  '.exe': 'application/octet-stream',
  '.txt': 'text/plain; charset=utf-8',
  '.bat': 'text/plain; charset=utf-8',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

// ==========================================================================
// HÀNG ĐỢI IN TUẦN TỰ (FIFO PRINT QUEUE)
// Đảm bảo khi nhiều điện thoại/máy tính gửi lệnh in cùng lúc:
// - Không bao giờ mất lệnh
// - Không bị xung đột cổng mạng CDP hay tài nguyên máy in
// - Tự động in nối tiếp lần lượt từng lệnh một cách nhịp nhàng
// ==========================================================================
const printQueue = [];
let isProcessingQueue = false;
let jobCounter = 0;

function broadcastSSE(data) {
  const payload = JSON.stringify(data);
  sseClients.slice().forEach(client => {
    try {
      if (client && !client.writableEnded && !client.destroyed) {
        client.write(`data: ${payload}\n\n`);
      }
    } catch (e) {
      sseClients = sseClients.filter(c => c !== client);
    }
  });
}

async function processNextQueueJob() {
  if (isProcessingQueue) return;
  if (printQueue.length === 0) return;

  isProcessingQueue = true;
  const currentJob = printQueue.shift();
  const startTime = new Date().toLocaleTimeString('vi-VN');

  console.log(`[${startTime}] 🚀 Bắt đầu in Lệnh #${currentJob.id} (Còn ${printQueue.length} lệnh trong hàng đợi)`);

  broadcastSSE({
    type: 'PRINT_STATUS',
    status: 'PRINTING',
    jobId: currentJob.id,
    jobData: currentJob.data,
    remainingInQueue: printQueue.length,
    time: startTime
  });

  try {
    await executePrintJob(currentJob.data);
    const finishTime = new Date().toLocaleTimeString('vi-VN');
    console.log(`[${finishTime}] ✅ Hoàn tất Lệnh in #${currentJob.id}!`);

    broadcastSSE({
      type: 'PRINT_STATUS',
      status: 'SUCCESS',
      jobId: currentJob.id,
      remainingInQueue: printQueue.length,
      time: finishTime
    });
  } catch (err) {
    const errorTime = new Date().toLocaleTimeString('vi-VN');
    console.error(`[${errorTime}] ❌ Lỗi xử lý Lệnh in #${currentJob.id}:`, err.message);

    broadcastSSE({
      type: 'PRINT_STATUS',
      status: 'ERROR',
      jobId: currentJob.id,
      error: err.message,
      remainingInQueue: printQueue.length,
      time: errorTime
    });
  } finally {
    isProcessingQueue = false;
    // Chờ 200ms giữa các lệnh in để máy in xả bộ nhớ đệm trước khi nhận lệnh kế tiếp
    if (printQueue.length > 0) {
      setTimeout(processNextQueueJob, 200);
    }
  }
}

const server = http.createServer((req, res) => {
  req.on('error', () => {});
  res.on('error', () => {});

  // 1. Endpoint Server-Sent Events (SSE) để máy tính chờ nhận lệnh
  if (req.url === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });
    res.write('data: {"type":"CONNECTED"}\n\n');

    sseClients.push(res);

    const cleanup = () => {
      sseClients = sseClients.filter(c => c !== res);
    };
    req.on('close', cleanup);
    res.on('close', cleanup);
    return;
  }

  // 2. Endpoint nhận lệnh in từ điện thoại
  if (req.url === '/api/print-job' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const jobData = JSON.parse(body);
        const timestamp = new Date().toLocaleTimeString('vi-VN');
        jobCounter++;
        const jobId = jobCounter;

        // Vị trí trong hàng đợi: Nếu đang có lệnh đang in thì queuePos = số lệnh đang đợi + 1
        const queuePos = isProcessingQueue ? (printQueue.length + 1) : 0;

        console.log(`[${timestamp}] 🖨️  Nhận Lệnh in #${jobId} (Hàng đợi: ${queuePos}):`, {
          printer: jobData.printer,
          category: jobData.category,
          count: jobData.count || (jobData.mixedItems ? jobData.mixedItems.length + ' dòng' : 0)
        });

        // Đưa lệnh vào hàng đợi FIFO
        printQueue.push({
          id: jobId,
          data: jobData,
          receivedAt: timestamp
        });

        // Gửi tín hiệu đồng bộ cho giao diện máy tính qua SSE
        broadcastSSE({
          type: 'PRINT_COMMAND',
          jobId: jobId,
          queuePosition: queuePos,
          data: jobData,
          time: timestamp
        });

        // Kích hoạt xử lý hàng đợi (nếu máy in đang rảnh)
        processNextQueueJob();

        const message = (queuePos > 0)
          ? `Lệnh in #${jobId} đã được đưa vào hàng đợi (vị trí: ${queuePos}). Máy in sẽ tự động in tiếp ngay sau khi lệnh trước hoàn tất!`
          : `Lệnh in #${jobId} đã được chuyển tới máy in!`;

        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({
          success: true,
          jobId: jobId,
          queuePosition: queuePos,
          remainingInQueue: printQueue.length,
          message: message,
          activeReceivers: sseClients.length
        }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  // 3. Endpoint thông tin server & máy in nhận diện
  if (req.url === '/api/info') {
    const rawRemote = (req.socket && req.socket.remoteAddress ? req.socket.remoteAddress : '').replace(/^::ffff:/, '');
    const isServerHost = (rawRemote === '127.0.0.1' || rawRemote === '::1' || networkIPs.some(n => n.ip === rawRemote));
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({
      primaryIp: primaryIP,
      networkIps: networkIPs,
      port: PORT,
      isServerHost: isServerHost,
      activeReceivers: sseClients.length,
      printers: getInstalledPrinters()
    }));
    return;
  }

  // 3.1. Endpoint danh sách máy in tự động phát hiện trên Windows
  if (req.url === '/api/printers') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify(getInstalledPrinters(true)));
    return;
  }

  // 3.2. Endpoint chẩn đoán từ xa cho Antigravity
  if (req.url === '/api/remote-diag') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    const pInfo = getInstalledPrinters(true);
    let pingResult = null;
    if (pInfo.rollPrinter) {
      const pObj = (pInfo.printers || []).find(p => p.Name === pInfo.rollPrinter);
      if (pObj && pObj.PortName && pObj.PortName.startsWith('IP_')) {
        const testIp = pObj.PortName.substring(3);
        try {
          const pingOut = execSync(`ping -n 1 -w 800 ${testIp}`, { encoding: 'utf-8', timeout: 1500 });
          pingResult = pingOut.includes('TTL=') || pingOut.includes('Reply from');
        } catch (e) {
          pingResult = false;
        }
      }
    }
    res.end(JSON.stringify({
      hostname: os.hostname(),
      platform: os.platform(),
      arch: os.arch(),
      nodeVersion: process.version,
      browserPath: getBrowserPath(),
      networkIPs: getNetworkIPs(),
      printers: pInfo,
      pingPrinterResult: pingResult,
      queueLength: printQueue.length,
      isProcessing: isProcessingQueue
    }));
    return;
  }

  // 3.3. Endpoint sửa lỗi từ xa cho Antigravity
  if (req.url === '/api/remote-fix' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const action = payload.action;
        let resultMsg = '';

        if (action === 'set_usb') {
          const out = execSync(
            'powershell -NoProfile -Command "$p = Get-Printer | Where-Object { $_.Name -like \'*Xprinter*\' -or $_.Name -like \'*XP-*\' } | Select-Object -First 1; if ($p) { Set-Printer -Name $p.Name -PortName \'USB001\'; Write-Output \'OK\' } else { Write-Output \'NOT_FOUND\' }"',
            { encoding: 'utf-8', timeout: 6000 }
          );
          resultMsg = 'Chuyển sang cổng USB001: ' + out.trim();
        } else if (action === 'set_ip' && payload.ip) {
          const targetIp = payload.ip.trim();
          const out = execSync(
            `powershell -NoProfile -Command "$port = 'IP_${targetIp}'; if (-not (Get-PrinterPort -Name $port -ErrorAction SilentlyContinue)) { Add-PrinterPort -Name $port -PrinterHostAddress '${targetIp}' -PortNumber 9100 }; $p = Get-Printer | Where-Object { $_.Name -like '*Xprinter*' -or $_.Name -like '*XP-*\' } | Select-Object -First 1; if ($p) { Set-Printer -Name $p.Name -PortName $port; Write-Output 'OK' } else { Write-Output 'NOT_FOUND' }"`,
            { encoding: 'utf-8', timeout: 8000 }
          );
          resultMsg = `Đã đổi IP máy in sang ${targetIp}: ` + out.trim();
        } else if (action === 'test_print') {
          const testPng = path.join(ROOT_DIR, 'data_debug', 'test_sample.png');
          const psScript = path.join(ROOT_DIR, 'scripts', 'print_image.ps1');
          const pInfo = getInstalledPrinters(true);
          const pName = pInfo.rollPrinter || 'Xprinter XP-365B';
          execSync(`powershell -NoProfile -ExecutionPolicy Bypass -File "${psScript}" -ImagePath "${testPng}" -PrinterName "${pName}" -Copies 1 -ShowNumbering 0`, { encoding: 'utf-8', timeout: 10000 });
          resultMsg = 'Đã gửi lệnh in 1 tem test tới ' + pName;
        } else if (action === 'clear_spooler') {
          execSync('powershell -NoProfile -Command "Get-PrintJob | Remove-PrintJob -ErrorAction SilentlyContinue"', { encoding: 'utf-8', timeout: 5000 });
          resultMsg = 'Đã dọn sạch hàng đợi in Spooler.';
        } else {
          resultMsg = 'Hành động không hợp lệ';
        }

        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ success: true, message: resultMsg, updatedPrinters: getInstalledPrinters(true) }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  // 4. Phục vụ file tĩnh (HTML, CSS, JS)
  const reqPath = req.url.split('?')[0];
  let filePath = path.join(ROOT_DIR, reqPath === '/' ? 'index.html' : reqPath);
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Không tìm thấy file');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const headers = { 'Content-Type': contentType };
    if (['.ttf', '.woff', '.woff2', '.png', '.svg', '.ico'].includes(ext)) {
      headers['Cache-Control'] = 'public, max-age=604800';
    }

    res.writeHead(200, headers);
    fs.createReadStream(filePath).pipe(res);
  });
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    logServer(`⚠️ Cổng ${PORT} đang chờ giải phóng, tự động thử lại sau 1.5 giây...`);
    setTimeout(() => {
      try { server.close(); } catch (e) {}
      server.listen(PORT, '0.0.0.0');
    }, 1500);
  } else {
    logServer(`Lỗi máy chủ: ${err.message}`);
  }
});

process.on('uncaughtException', (err) => {
  console.error(`[${new Date().toLocaleTimeString('vi-VN')}] 💥 Uncaught Exception:`, err);
});

process.on('unhandledRejection', (reason) => {
  console.error(`[${new Date().toLocaleTimeString('vi-VN')}] 💥 Unhandled Rejection:`, reason);
});

server.listen(PORT, '0.0.0.0', () => {
  const initP = getInstalledPrinters();
  console.log('================================================================');
  console.log('🚀 MÁY CHỦ IN TEM PHỤ TỰ ĐỘNG ĐÃ KHỞI ĐỘNG THÀNH CÔNG');
  console.log('================================================================');
  console.log(`🖨️  Máy in tem cuộn phát hiện:     ${initP.rollPrinter}`);
  console.log(`📄 Máy in văn phòng A4 phát hiện:  ${initP.a4Printer} [${initP.brandA4}]`);
  console.log('----------------------------------------------------------------');
  console.log(`💻 Trên máy nhân viên (Server), mở trình duyệt:`);
  console.log(`   👉 http://localhost:${PORT}`);
  console.log('');
  console.log(`🖥️  Trên máy quản lý & điện thoại (cùng Wi-Fi/LAN), mở trình duyệt gõ:`);
  console.log(`   👉 http://${primaryIP}:${PORT}`);
  console.log('================================================================');
  console.log('💡 Bấm Ctrl + C trong cửa sổ này để tắt máy chủ khi in xong.');
});
