/**
 * server.js — Máy chủ cục bộ siêu nhẹ phục vụ in tem phụ từ điện thoại qua máy tính
 * Hỗ trợ in tự động 100% không cần thao tác trên máy tính!
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const net = require('net');
const { spawn, execSync, execFile } = require('child_process');
const { WarehouseDB } = require('./lib/db');
const { AdminAuth } = require('./lib/admin-auth');
const { createAdminRequestHandler } = require('./lib/admin-routes');

// Cau hinh tinh nang tam thoi: chay song song 2 may in tem cuon 58x40mm (Xprinter + KPOS 365B)
const ROLL_PARALLEL_CONFIG = {
  enabled: true,
  splitThreshold: 15 // Chia deu 50/50 khi so luong > 15 tem
};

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

const warehouseDB = new WarehouseDB({
  rootDir: ROOT_DIR,
  dataDir: process.env.WAREHOUSE_DATA_DIR || path.join(ROOT_DIR, 'data'),
  logsDir: process.env.WAREHOUSE_LOGS_DIR || path.join(ROOT_DIR, 'logs'),
  templatesDir: process.env.WAREHOUSE_TEMPLATES_DIR || path.join(ROOT_DIR, 'templates')
});
const adminAuth = new AdminAuth({
  rootDir: ROOT_DIR,
  dataDir: process.env.WAREHOUSE_DATA_DIR || path.join(ROOT_DIR, 'data')
});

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

function allocateFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = addr && addr.port;
      srv.close(() => resolve(port || (9240 + Math.floor(Math.random() * 500))));
    });
  });
}

class JobCancelledError extends Error {
  constructor(message = 'Lệnh in đã được dừng và hủy bởi người dùng.') {
    super(message);
    this.name = 'JobCancelledError';
    this.isCancelled = true;
  }
}

const activePrintJobs = new Map();
let cancelEpoch = 0;

function createJobContext(jobId) {
  const ctx = {
    id: jobId,
    epoch: cancelEpoch,
    cancelled: false,
    childProcs: new Set()
  };
  activePrintJobs.set(jobId, ctx);
  return ctx;
}

function isJobCancelled(ctx) {
  return !!(ctx && (ctx.cancelled || ctx.epoch !== cancelEpoch));
}

function killProcessTree(proc) {
  if (!proc) return;
  try { proc.kill(); } catch (e) {}
  if (process.platform === 'win32' && proc.pid) {
    try {
      execFile('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { windowsHide: true }, () => {});
    } catch (e) {}
  }
}

function execFileAsync(command, args, options = {}, jobCtx = null) {
  if (isJobCancelled(jobCtx)) {
    return Promise.reject(new JobCancelledError());
  }
  return new Promise((resolve, reject) => {
    const child = execFile(command, args, Object.assign({ encoding: 'utf-8', windowsHide: true }, options), (err, stdout, stderr) => {
      if (jobCtx) jobCtx.childProcs.delete(child);
      if (isJobCancelled(jobCtx)) {
        return reject(new JobCancelledError());
      }
      if (err) {
        const detail = (stderr || stdout || err.message || '').trim();
        reject(new Error(detail || err.message));
      } else {
        resolve({ stdout, stderr });
      }
    });
    if (jobCtx && child) {
      jobCtx.childProcs.add(child);
      if (isJobCancelled(jobCtx)) {
        killProcessTree(child);
      }
    }
  });
}

// Render HTML tem cuon 58x40mm sang anh PNG (tach rieng de chia 1 anh cho nhieu may in)
async function renderHtmlToPng(htmlContent, browserPath, jobCtx = null) {
  if (isJobCancelled(jobCtx)) throw new JobCancelledError();
  if (!browserPath) {
    throw new Error('Không tìm thấy Google Chrome hoặc Microsoft Edge trên máy tính để render tem.');
  }
  const uniqueTag = `${Date.now()}_${Math.random().toString(36).substring(7)}`;
  const tempHtml = path.join(os.tmpdir(), `tem_render_${uniqueTag}.html`);
  const tempPng = path.join(os.tmpdir(), `tem_label_${uniqueTag}.png`);
  fs.writeFileSync(tempHtml, htmlContent, 'utf-8');

  const cdpPort = await allocateFreePort();
  const userDataDir = path.join(os.tmpdir(), `chrome_cdp_${uniqueTag}`);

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
  if (jobCtx) jobCtx.childProcs.add(chromeProc);

  try {
    const fileUrl = 'file:///' + tempHtml.replace(/\\/g, '/');
    const targetUrl = `http://127.0.0.1:${cdpPort}/json/new?${encodeURI(fileUrl)}`;

    // Thử kết nối vào CDP của trình duyệt (thử lại tối đa 7 giây để an toàn khi 2 Chrome khởi chạy cùng lúc)
    let tabData = null;
    for (let attempt = 0; attempt < 28; attempt++) {
      if (isJobCancelled(jobCtx)) throw new JobCancelledError();
      if (spawnErr) {
        throw new Error(`Lỗi khởi động ${path.basename(browserPath)}: ${spawnErr.message}`);
      }
      await new Promise(r => setTimeout(r, 250));
      if (isJobCancelled(jobCtx)) throw new JobCancelledError();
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

    if (isJobCancelled(jobCtx)) throw new JobCancelledError();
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

    if (isJobCancelled(jobCtx)) {
      try { ws.close(); } catch (e) {}
      throw new JobCancelledError();
    }

    const shot = await send('Page.captureScreenshot', {
      format: 'png',
      clip: { x: 0, y: 0, width: 219, height: 151, scale: 3.125 }
    });

    fs.writeFileSync(tempPng, Buffer.from(shot.data, 'base64'));
    try { ws.close(); } catch (e) {}
    return tempPng;
  } finally {
    if (jobCtx) jobCtx.childProcs.delete(chromeProc);
    killProcessTree(chromeProc);
    try { fs.unlinkSync(tempHtml); } catch (e) {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (e) {}
  }
}

// Gui anh PNG da render toi may in cu the bang PowerShell (bat dong bo de chay song song)
async function spoolPngToPrinter(pngPath, copies, printerName, psScript, totalCount, startNumber, paperMode = 'roll58x40', jobCtx = null) {
  if (isJobCancelled(jobCtx)) throw new JobCancelledError();
  const safeCopies = Math.max(1, parseInt(copies, 10) || 1);
  const safeTotal = Math.max(safeCopies, parseInt(totalCount, 10) || safeCopies);
  const safeStart = Math.max(1, parseInt(startNumber, 10) || 1);
  const args = [
    '-NoProfile',
    '-ExecutionPolicy', 'Bypass',
    '-File', psScript,
    '-ImagePath', pngPath,
    '-PrinterName', printerName,
    '-Copies', String(safeCopies),
    '-TotalCount', String(safeTotal),
    '-StartNumber', String(safeStart),
    '-ShowNumbering', '1',
    '-PaperMode', paperMode
  ];
  await execFileAsync('powershell', args, { timeout: 30000 }, jobCtx);
}

// Hàm render và in tem hàng loạt siêu tốc bằng Chrome / Edge Headless + PowerShell
async function renderAndPrintBulk(htmlContent, copies, printerName, psScript, browserPath, totalCount, startNumber, jobCtx = null) {
  const tempPng = await renderHtmlToPng(htmlContent, browserPath, jobCtx);
  try {
    if (isJobCancelled(jobCtx)) throw new JobCancelledError();
    await spoolPngToPrinter(tempPng, copies, printerName, psScript, totalCount, startNumber, 'roll58x40', jobCtx);
  } finally {
    try { fs.unlinkSync(tempPng); } catch (e) {}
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

  const cdpPort = await allocateFreePort();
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
    const psArgs = [
      '-NoProfile',
      '-ExecutionPolicy', 'Bypass',
      '-File', psScript,
      ...(pngFiles.length === 1 ? ['-ImagePath', pngFiles[0]] : ['-ImagePaths', pngFiles.join(',')]),
      '-PrinterName', printerName,
      '-Copies', '1',
      '-ShowNumbering', '0',
      '-PaperMode', 'a4'
    ];
    await execFileAsync('powershell', psArgs, { timeout: 60000 });
  } finally {
    try { chromeProc.kill(); } catch (e) {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (e) {}
    pageFiles.forEach(f => { try { fs.unlinkSync(f); } catch (e) {} });
    pngFiles.forEach(f => { try { fs.unlinkSync(f); } catch (e) {} });
  }
}

let cachedPrinters = null;
let lastPrintersCheck = 0;

function checkTcpPort(host, port = 9100, timeoutMs = 450) {
  return new Promise((resolve) => {
    if (!host) return resolve(false);
    const socket = new net.Socket();
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      try { socket.destroy(); } catch (e) {}
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    try {
      socket.connect(port, host);
    } catch (e) {
      finish(false);
    }
  });
}

// Tự động quét, nhận diện và Plug-and-Play máy in (Xprinter, KPOS 365B, Canon, Brother...)
function getInstalledPrinters(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedPrinters && (now - lastPrintersCheck < 8000)) {
    return cachedPrinters;
  }
  try {
    const setupScript = path.join(ROOT_DIR, 'scripts', 'setup_kpos_usb.ps1');
    let list = [];
    let usbPresentPorts = null;
    let usbDevices = [];
    let setupActions = [];
    let needsRollDriver = false;

    if (fs.existsSync(setupScript)) {
      try {
        const stdout = execSync(
          `powershell -NoProfile -ExecutionPolicy Bypass -File "${setupScript}" -JsonOnly`,
          { encoding: 'utf-8', timeout: 20000 }
        );
        const parsed = JSON.parse(stdout);
        list = Array.isArray(parsed.printers) ? parsed.printers : (parsed.printers ? [parsed.printers] : []);
        usbPresentPorts = Array.isArray(parsed.usbPresentPorts) ? parsed.usbPresentPorts : [];
        usbDevices = Array.isArray(parsed.usbDevices) ? parsed.usbDevices : [];
        setupActions = Array.isArray(parsed.actions) ? parsed.actions : [];
        needsRollDriver = !!parsed.needsDriver;
        if (setupActions.length > 0) {
          logServer(`🔌 Tự động nhận máy in USB: ${setupActions.join('; ')}`);
        }
      } catch (setupErr) {
        logServer(`⚠️ setup_kpos_usb fallback: ${setupErr.message}`);
      }
    }
    if (list.length === 0) {
      const stdout = execSync(
        'powershell -NoProfile -Command "Get-CimInstance Win32_Printer | Select-Object Name, DriverName, PortName, Default, WorkOffline, PrinterStatus | ConvertTo-Json -Compress"',
        { encoding: 'utf-8', timeout: 15000 }
      );
      list = JSON.parse(stdout);
      if (!Array.isArray(list)) list = [list];
    }

    const virtualRegex = /(pdf|xps|onenote|fax)/i;
    const rollRegex = /(xprinter|xp-|kpos|4barcode|3b-365|365b|ipos|barcode|label|thermal|gprinter|hprt)/i;
    const docRegex = /(brother|canon|hp|epson|pantum|ricoh|xerox|laserjet|lbp)/i;

    let a4Printer = null;

    // Tìm toàn bộ máy in tem cuộn 58x40 (Xprinter, KPOS 365B, iPOS...)
    const rollCandidates = list.filter(p => !virtualRegex.test(p.Name) && (rollRegex.test(p.Name) || rollRegex.test(p.DriverName)));
    const rollPrinters = rollCandidates.map(p => {
      const port = String(p.PortName || '');
      const isIp = /^IP_/i.test(port);
      const isUsb = /^USB\d+$/i.test(port);
      return {
        name: p.Name,
        driverName: p.DriverName || '',
        portName: port,
        workOffline: !!p.WorkOffline,
        printerStatus: p.PrinterStatus,
        connectionType: isIp ? 'ip' : (isUsb ? 'usb' : 'other'),
        ip: isIp ? port.slice(3) : null,
        usbPortPresent: isUsb && Array.isArray(usbPresentPorts) ? usbPresentPorts.includes(port) : null
      };
    });

    // Sắp xếp ổn định: ưu tiên Xprinter đứng trước, KPOS đứng sau để thứ tự tem 1..N rõ ràng
    rollPrinters.sort((a, b) => {
      const aXp = /xprinter|xp-365/i.test(a.name) ? 0 : 1;
      const bXp = /xprinter|xp-365/i.test(b.name) ? 0 : 1;
      if (aXp !== bXp) return aXp - bXp;
      return a.name.localeCompare(b.name);
    });

    const rollPrinter = rollPrinters[0] ? rollPrinters[0].name : null;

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
      rollPrinters: rollPrinters,
      a4Printer: a4Printer || 'Canon LBP6030/6040/6018L',
      hasRollPrinter: rollPrinters.length > 0,
      hasBrother: !!(a4Printer && /brother/i.test(a4Printer)),
      hasCanon: !!(a4Printer && /canon/i.test(a4Printer)),
      brandA4: (a4Printer && /brother/i.test(a4Printer)) ? 'Brother' : ((a4Printer && /canon/i.test(a4Printer)) ? 'Canon' : 'A4'),
      usbDevices: usbDevices,
      needsRollDriver: needsRollDriver,
      parallelConfig: ROLL_PARALLEL_CONFIG,
      printers: list.filter(p => !virtualRegex.test(p.Name))
    };
    lastPrintersCheck = now;
    return cachedPrinters;
  } catch (err) {
    return cachedPrinters || {
      rollPrinter: 'Xprinter XP-365B',
      rollPrinters: [],
      a4Printer: 'Canon LBP6030/6040/6018L',
      hasRollPrinter: false,
      hasBrother: false,
      hasCanon: true,
      brandA4: 'Canon',
      usbDevices: [],
      needsRollDriver: false,
      parallelConfig: ROLL_PARALLEL_CONFIG,
      printers: []
    };
  }
}

async function getReadyRollPrinters(detected) {
  const list = Array.isArray(detected && detected.rollPrinters) ? detected.rollPrinters : [];
  const checked = await Promise.all(list.map(async (p) => {
    let ready = false;
    let reason = '';
    if (p.connectionType === 'ip' && p.ip) {
      ready = await checkTcpPort(p.ip, 9100, 800);
      if (!ready) reason = `Không kết nối được IP ${p.ip}`;
    } else if (p.connectionType === 'usb') {
      if (p.usbPortPresent === false) {
        ready = false;
        reason = `USB ${p.portName} chưa cắm hoặc đang tắt nguồn`;
      } else if (p.workOffline) {
        ready = false;
        reason = 'Đang ở chế độ Offline';
      } else {
        ready = true;
      }
    } else {
      ready = !p.workOffline;
      if (!ready) reason = 'Đang ở chế độ Offline';
    }
    return Object.assign({}, p, { ready, reason });
  }));
  return {
    allRollPrinters: checked,
    readyPrinters: checked.filter(p => p.ready)
  };
}

function selectSingleRollPrinter(activePrinters, busyCounts = {}, rrIndex = 0) {
  if (!activePrinters || activePrinters.length === 0) return null;
  if (activePrinters.length === 1) return activePrinters[0];
  let best = activePrinters[rrIndex % activePrinters.length];
  let bestBusy = busyCounts[best.name] || 0;
  for (let i = 0; i < activePrinters.length; i++) {
    const candidate = activePrinters[(rrIndex + i) % activePrinters.length];
    const b = busyCounts[candidate.name] || 0;
    if (b < bestBusy) {
      best = candidate;
      bestBusy = b;
    }
  }
  return best;
}

function findFallbackXprinter(printers, excludeName = null) {
  const list = Array.isArray(printers) ? printers : [];
  const candidates = excludeName ? list.filter(p => p.name !== excludeName) : list;
  if (candidates.length === 0) return null;
  return candidates.find(p => /xprinter|xp-365/i.test(p.name)) || candidates[0];
}

// Lap ke hoach phan chia lenh in tem cuon 58x40mm (thuan tuy, co du phong Xprinter)
function planRollDistribution({ jobData, readyPrinters, allRollPrinters = [], busyCounts = {}, rrIndex = 0, config = ROLL_PARALLEL_CONFIG }) {
  const printers = Array.isArray(readyPrinters) ? readyPrinters : [];
  const installedPrinters = (Array.isArray(allRollPrinters) && allRollPrinters.length > 0) ? allRollPrinters : printers;
  const requestedMode = (jobData && jobData.rollDispatchMode) ? String(jobData.rollDispatchMode).trim() : 'auto';
  const splitThreshold = (config && typeof config.splitThreshold === 'number') ? config.splitThreshold : 15;
  const parallelEnabled = config ? config.enabled !== false : true;

  let fallbackFrom = null;
  let emergencyFallback = false;
  let activePrinters = printers;

  if (requestedMode && requestedMode !== 'auto' && requestedMode !== 'parallel') {
    const exact = printers.find(p => p.name.toLowerCase() === requestedMode.toLowerCase());
    const partial = exact || printers.find(p => p.name.toLowerCase().includes(requestedMode.toLowerCase()));
    if (partial) {
      activePrinters = [partial];
    } else {
      // Neu may duoc chon (VD: KPOS) dang offline, tu dong du phong sang Xprinter dang san sang
      const xpBackup = findFallbackXprinter(printers, requestedMode);
      if (xpBackup) {
        activePrinters = [xpBackup];
        fallbackFrom = requestedMode;
      } else {
        activePrinters = [];
      }
    }
  } else {
    activePrinters = printers.slice(0, 2);
  }

  // Du phong khan cap: neu ca 2 may deu khong phan hoi pre-check, van thu day qua Windows Spooler cua Xprinter
  if (activePrinters.length === 0) {
    const emergencyXp = findFallbackXprinter(installedPrinters, null);
    if (emergencyXp) {
      activePrinters = [emergencyXp];
      emergencyFallback = true;
    } else {
      return {
        error: 'Chưa cài đặt máy in tem cuộn nào trên máy tính (hãy chạy 3-Cau-Hinh-May-In-Xprinter.bat).'
      };
    }
  }

  const fallbackPrinter = findFallbackXprinter(activePrinters, null) || findFallbackXprinter(installedPrinters, null);
  const isMixed = (jobData.mode === 'mixed' && Array.isArray(jobData.mixedItems) && jobData.mixedItems.length > 0);
  if (!isMixed) {
    const count = Math.max(1, parseInt(jobData.count, 10) || 1);
    if (parallelEnabled && activePrinters.length >= 2 && count > splitThreshold) {
      const firstCount = Math.ceil(count / 2);
      const secondCount = count - firstCount;
      return {
        strategy: 'split_even',
        totalCount: count,
        printers: activePrinters,
        fallbackPrinter,
        fallbackFrom,
        emergencyFallback,
        tasks: [
          { printerName: activePrinters[0].name, copies: firstCount, startNumber: 1, totalCount: count },
          { printerName: activePrinters[1].name, copies: secondCount, startNumber: firstCount + 1, totalCount: count }
        ]
      };
    }
    const chosen = selectSingleRollPrinter(activePrinters, busyCounts, rrIndex);
    return {
      strategy: 'single_printer',
      totalCount: count,
      printers: [chosen],
      fallbackPrinter,
      fallbackFrom,
      emergencyFallback,
      tasks: [
        { printerName: chosen.name, copies: count, startNumber: 1, totalCount: count }
      ]
    };
  }

  // Che do in ghep nhieu loai
  const normalizedItems = [];
  let totalMixedCount = 0;
  for (const item of jobData.mixedItems) {
    totalMixedCount += Math.max(1, parseInt(item.count, 10) || 1);
  }
  let currentStart = 1;
  for (let i = 0; i < jobData.mixedItems.length; i++) {
    const item = jobData.mixedItems[i];
    const itemCount = Math.max(1, parseInt(item.count, 10) || 1);
    normalizedItems.push({
      itemIndex: i,
      item: item,
      copies: itemCount,
      startNumber: currentStart,
      totalCount: totalMixedCount
    });
    currentStart += itemCount;
  }

  if (parallelEnabled && activePrinters.length >= 2 && normalizedItems.length >= 2) {
    return {
      strategy: 'dynamic_mixed_pool',
      totalCount: totalMixedCount,
      printers: activePrinters,
      fallbackPrinter,
      fallbackFrom,
      emergencyFallback,
      items: normalizedItems
    };
  }

  if (parallelEnabled && activePrinters.length >= 2 && normalizedItems.length === 1 && normalizedItems[0].copies > splitThreshold) {
    const only = normalizedItems[0];
    const firstCount = Math.ceil(only.copies / 2);
    const secondCount = only.copies - firstCount;
    return {
      strategy: 'split_even',
      totalCount: only.totalCount,
      printers: activePrinters,
      fallbackPrinter,
      fallbackFrom,
      emergencyFallback,
      singleMixedItem: only.item,
      tasks: [
        { printerName: activePrinters[0].name, copies: firstCount, startNumber: 1, totalCount: only.totalCount },
        { printerName: activePrinters[1].name, copies: secondCount, startNumber: firstCount + 1, totalCount: only.totalCount }
      ]
    };
  }

  const chosen = selectSingleRollPrinter(activePrinters, busyCounts, rrIndex);
  return {
    strategy: 'single_printer_mixed',
    totalCount: totalMixedCount,
    printers: [chosen],
    fallbackPrinter,
    fallbackFrom,
    emergencyFallback,
    items: normalizedItems
  };
}

function buildRollHtmlForItem(jobData, item = null) {
  const isPlastic = (jobData.category === 'plastic-box') || (item && item.type === 'plastic-box');
  if (isPlastic) {
    return buildPlasticHTML(
      (item && (item.code || item.plasticCode)) || jobData.plasticCode,
      (item && (item.size || item.plasticSize)) || jobData.plasticSize,
      (item && (item.packing || item.plasticPacking)) || jobData.plasticPacking,
      (item && (item.packUnit || item.plasticPackUnit)) || jobData.plasticPackUnit,
      (item && (item.nsx || item.plasticNsx)) || jobData.plasticNsx,
      (item && (item.bundle || item.plasticBundle)) || jobData.plasticBundle
    );
  }
  const cap = (item && item.capacity) || jobData.capacity || '200';
  const pack = (item && item.packing) || jobData.packing || '105';
  const cb = (item && item.cbNumber) || jobData.cbNumber || D.cbNumber;
  return buildHTML(cap, pack, cb);
}

// Quan ly khoa/hang doi doc lap cho tung may in (tranh nghen cheo giua Xprinter, KPOS, Canon)
const printerLocks = new Map();
const printerBusyCounts = new Map();
let rollRoundRobinIndex = 0;

function getPrinterBusySnapshot() {
  const obj = {};
  for (const [k, v] of printerBusyCounts.entries()) {
    obj[k] = v;
  }
  return obj;
}

function withPrinterLock(printerName, taskFn) {
  const prevCount = printerBusyCounts.get(printerName) || 0;
  printerBusyCounts.set(printerName, prevCount + 1);

  const prev = printerLocks.get(printerName) || Promise.resolve();
  const run = async () => {
    try {
      return await taskFn();
    } finally {
      const cur = printerBusyCounts.get(printerName) || 1;
      if (cur <= 1) printerBusyCounts.delete(printerName);
      else printerBusyCounts.set(printerName, cur - 1);
    }
  };
  const next = prev.then(run, run);
  printerLocks.set(printerName, next.catch(() => {}));
  return next;
}

// Hàm in ấn tự động trên máy tính (hỗ trợ song song 2 máy cuộn + hủy lệnh khẩn cấp + tách riêng luồng A4)
async function executePrintJob(jobData, jobId = 0, jobCtx = null) {
  if (isJobCancelled(jobCtx)) throw new JobCancelledError();
  const timestamp = new Date().toLocaleTimeString('vi-VN');
  const needRescan = !cachedPrinters || !Array.isArray(cachedPrinters.rollPrinters) || cachedPrinters.rollPrinters.length < 2;
  const detected = getInstalledPrinters(needRescan);
  const isA4 = (jobData.printer === 'canon' || jobData.printer === 'a4' || jobData.printer === 'brother');
  const browserPath = getBrowserPath();
  const psScript = path.join(ROOT_DIR, 'scripts', 'print_image.ps1');

  if (isA4 || jobData.category === 'shipping-label') {
    const printerName = jobData.targetPrinter || detected.a4Printer;
    return withPrinterLock(printerName, async () => {
      if (isJobCancelled(jobCtx)) throw new JobCancelledError();
      if (jobData.category === 'shipping-label') {
        const totalP = parseInt(jobData.shippingParcelCount, 10) || 1;
        const orderCode = jobData.shippingOrderCode || '33922';
        console.log(`[${timestamp}] 🖨️  Bắt đầu xử lý in phiếu kiện chành xe: HĐ ${orderCode} (${totalP} kiện) ra máy ${printerName}`);
        await renderAndPrintShippingA4(jobData, printerName, psScript, browserPath);
        console.log(`[${timestamp}] ✅ In hoàn tất phiếu kiện chành xe HĐ ${orderCode}`);
        return { success: true, count: totalP, printer: printerName, summary: `${printerName}: ${totalP} kiện` };
      }

      const isMixed = (jobData.mode === 'mixed' && Array.isArray(jobData.mixedItems) && jobData.mixedItems.length > 0);
      if (!isMixed) {
        const count = parseInt(jobData.count, 10) || 1;
        const htmlContent = buildRollHtmlForItem(jobData, null);
        await renderAndPrintBulk(htmlContent, count, printerName, psScript, browserPath, count, 1, jobCtx);
        return { success: true, count, printer: printerName, summary: `${printerName}: ${count} tem` };
      }
      const totalMixedCount = jobData.mixedItems.reduce((sum, item) => sum + (parseInt(item.count, 10) || 1), 0);
      let currentStart = 1;
      for (const item of jobData.mixedItems) {
        if (isJobCancelled(jobCtx)) throw new JobCancelledError();
        const itemCount = parseInt(item.count, 10) || 1;
        const htmlContent = buildRollHtmlForItem(jobData, item);
        await renderAndPrintBulk(htmlContent, itemCount, printerName, psScript, browserPath, totalMixedCount, currentStart, jobCtx);
        currentStart += itemCount;
      }
      return { success: true, mixed: true, totalCount: totalMixedCount, printer: printerName, summary: `${printerName}: ${totalMixedCount} tem` };
    });
  }

  // Luong in tem cuon 58x40mm: kiem tra may in san sang & lap ke hoach phan chia (co du phong Xprinter)
  const { allRollPrinters, readyPrinters } = await getReadyRollPrinters(detected);
  if (isJobCancelled(jobCtx)) throw new JobCancelledError();

  const busySnap = getPrinterBusySnapshot();
  const plan = planRollDistribution({
    jobData,
    readyPrinters,
    allRollPrinters,
    busyCounts: busySnap,
    rrIndex: rollRoundRobinIndex,
    config: ROLL_PARALLEL_CONFIG
  });

  if (plan.error) {
    throw new Error(plan.error);
  }

  let fallbackWarning = '';
  if (plan.fallbackFrom) {
    fallbackWarning = `${plan.fallbackFrom} đang Offline → tự động chuyển sang ${plan.printers[0].name}`;
    logServer(`🛡️ Dự phòng Lệnh #${jobId}: ${fallbackWarning}`);
  } else if (plan.emergencyFallback) {
    fallbackWarning = `Không ping thấy trước → tự động đẩy dự phòng qua hàng đợi ${plan.printers[0].name}`;
    logServer(`🛡️ Dự phòng khẩn cấp Lệnh #${jobId}: ${fallbackWarning}`);
  }

  if (fallbackWarning) {
    broadcastSSE({
      type: 'PRINT_STATUS',
      status: 'FALLBACK',
      jobId,
      fallbackWarning,
      printer: plan.printers[0].name,
      time: timestamp
    });
  }

  if (plan.strategy === 'single_printer' || plan.strategy === 'single_printer_mixed') {
    rollRoundRobinIndex++;
  }

  if (plan.strategy === 'split_even') {
    let summaryText = plan.tasks
      .map(t => `${t.printerName}: ${t.startNumber}-${t.startNumber + t.copies - 1}/${t.totalCount}`)
      .join(' | ');
    console.log(`[${timestamp}] ⚡ In song song 2 máy (Lệnh #${jobId}): ${summaryText}`);
    broadcastSSE({
      type: 'PRINT_STATUS',
      status: 'PRINTING',
      jobId,
      strategy: plan.strategy,
      summary: summaryText,
      tasks: plan.tasks,
      time: timestamp
    });

    const htmlContent = buildRollHtmlForItem(jobData, plan.singleMixedItem || null);
    const sharedPng = await renderHtmlToPng(htmlContent, browserPath, jobCtx);
    try {
      if (isJobCancelled(jobCtx)) throw new JobCancelledError();
      const settled = await Promise.allSettled(plan.tasks.map(t =>
        withPrinterLock(t.printerName, () =>
          spoolPngToPrinter(sharedPng, t.copies, t.printerName, psScript, t.totalCount, t.startNumber, 'roll58x40', jobCtx)
        )
      ));

      if (isJobCancelled(jobCtx)) throw new JobCancelledError();

      const failedIndices = [];
      const succeededPrinters = [];
      settled.forEach((res, idx) => {
        if (res.status === 'fulfilled') {
          succeededPrinters.push(plan.tasks[idx].printerName);
        } else {
          failedIndices.push({ idx, task: plan.tasks[idx], reason: res.reason });
        }
      });

      if (failedIndices.length === plan.tasks.length) {
        throw failedIndices[0].reason || new Error('Cả 2 máy in đều gặp lỗi khi xuất lệnh.');
      }

      if (failedIndices.length > 0) {
        const rescueName = succeededPrinters.find(n => /xprinter|xp-365/i.test(n)) || succeededPrinters[0];
        for (const f of failedIndices) {
          if (isJobCancelled(jobCtx)) throw new JobCancelledError();
          const warnMsg = `${f.task.printerName} lỗi giữa chừng → tự chuyển ${f.task.copies} tem (${f.task.startNumber}-${f.task.startNumber + f.task.copies - 1}) sang ${rescueName}`;
          logServer(`🛡️ Failover Lệnh #${jobId}: ${warnMsg}`);
          broadcastSSE({ type: 'PRINT_STATUS', status: 'FALLBACK', jobId, fallbackWarning: warnMsg, time: timestamp });
          await withPrinterLock(rescueName, () =>
            spoolPngToPrinter(sharedPng, f.task.copies, rescueName, psScript, f.task.totalCount, f.task.startNumber, 'roll58x40', jobCtx)
          );
        }
        summaryText = `${rescueName}: ${plan.totalCount} tem (đã dự phòng chuyển phần lỗi)`;
      }
    } finally {
      try { fs.unlinkSync(sharedPng); } catch (e) {}
    }

    console.log(`[${timestamp}] ✅ Hoàn tất in song song ${plan.totalCount} tem (${summaryText})`);
    return { success: true, count: plan.totalCount, strategy: plan.strategy, summary: summaryText, tasks: plan.tasks };
  }

  if (plan.strategy === 'dynamic_mixed_pool') {
    const printerNames = plan.printers.map(p => p.name);
    const summaryInit = `${printerNames.join(' + ')} (Chia động ${plan.items.length} loại)`;
    console.log(`[${timestamp}] ⚡ In ghép song song 2 máy (Lệnh #${jobId}): ${summaryInit}`);
    broadcastSSE({
      type: 'PRINT_STATUS',
      status: 'PRINTING',
      jobId,
      strategy: plan.strategy,
      summary: summaryInit,
      printers: printerNames,
      time: timestamp
    });

    const pending = plan.items.slice();
    const completedParts = [];
    const failedErrors = [];

    await Promise.all(plan.printers.map(printer => (async () => {
      while (pending.length > 0 && !isJobCancelled(jobCtx)) {
        const nextTask = pending.shift();
        if (!nextTask) break;
        const htmlContent = buildRollHtmlForItem(jobData, nextTask.item);
        const pngPath = await renderHtmlToPng(htmlContent, browserPath, jobCtx);
        try {
          if (isJobCancelled(jobCtx)) throw new JobCancelledError();
          await withPrinterLock(printer.name, () =>
            spoolPngToPrinter(pngPath, nextTask.copies, printer.name, psScript, nextTask.totalCount, nextTask.startNumber, 'roll58x40', jobCtx)
          );
          const itemLabel = nextTask.item.capacity ? `${nextTask.item.capacity}ml` : (nextTask.item.code || 'GPPS');
          completedParts.push(`${printer.name}: ${itemLabel} (${nextTask.copies})`);
        } catch (err) {
          if (isJobCancelled(jobCtx) || err.isCancelled) {
            break;
          }
          pending.unshift(nextTask);
          failedErrors.push({ printerName: printer.name, error: err });
          logServer(`🛡️ Failover in ghép Lệnh #${jobId}: ${printer.name} lỗi (${err.message}), trả việc về hàng đợi chung!`);
          broadcastSSE({
            type: 'PRINT_STATUS',
            status: 'FALLBACK',
            jobId,
            fallbackWarning: `${printer.name} lỗi → chuyển phần còn lại sang máy còn lại`,
            time: timestamp
          });
          break;
        } finally {
          try { fs.unlinkSync(pngPath); } catch (e) {}
        }
      }
    })()));

    if (isJobCancelled(jobCtx)) throw new JobCancelledError();

    if (pending.length > 0) {
      const rescue = findFallbackXprinter(plan.printers, failedErrors.length > 0 ? failedErrors[failedErrors.length - 1].printerName : null);
      if (!rescue || failedErrors.length >= plan.printers.length) {
        throw (failedErrors[0] && failedErrors[0].error) || new Error('Không thể hoàn tất in ghép do cả 2 máy lỗi.');
      }
      while (pending.length > 0) {
        if (isJobCancelled(jobCtx)) throw new JobCancelledError();
        const nextTask = pending.shift();
        const htmlContent = buildRollHtmlForItem(jobData, nextTask.item);
        await withPrinterLock(rescue.name, () =>
          renderAndPrintBulk(htmlContent, nextTask.copies, rescue.name, psScript, browserPath, nextTask.totalCount, nextTask.startNumber, jobCtx)
        );
        const itemLabel = nextTask.item.capacity ? `${nextTask.item.capacity}ml` : (nextTask.item.code || 'GPPS');
        completedParts.push(`${rescue.name}: ${itemLabel} (${nextTask.copies})`);
      }
    }

    const finalSummary = completedParts.join(' | ');
    console.log(`[${timestamp}] ✅ Hoàn tất in ghép song song ${plan.totalCount} tem (${finalSummary})`);
    return { success: true, mixed: true, totalCount: plan.totalCount, strategy: plan.strategy, summary: finalSummary };
  }

  // Truong hop 1 may (<= 15 tem, hoac chi co 1 may san sang / du phong Xprinter)
  let targetPrinter = plan.printers[0].name;
  const backupPrinter = findFallbackXprinter(readyPrinters, targetPrinter) || findFallbackXprinter(allRollPrinters, targetPrinter);

  if (plan.strategy === 'single_printer_mixed') {
    console.log(`[${timestamp}] 🖨️  In ghép ${plan.items.length} loại (${plan.totalCount} tem) ra máy ${targetPrinter}`);
    for (let idx = 0; idx < plan.items.length; idx++) {
      if (isJobCancelled(jobCtx)) throw new JobCancelledError();
      const task = plan.items[idx];
      const htmlContent = buildRollHtmlForItem(jobData, task.item);
      try {
        await withPrinterLock(targetPrinter, () =>
          renderAndPrintBulk(htmlContent, task.copies, targetPrinter, psScript, browserPath, task.totalCount, task.startNumber, jobCtx)
        );
      } catch (err) {
        if (isJobCancelled(jobCtx) || err.isCancelled) throw new JobCancelledError();
        if (backupPrinter && backupPrinter.name !== targetPrinter) {
          logServer(`🛡️ Failover in ghép: ${targetPrinter} lỗi → chuyển sang ${backupPrinter.name}`);
          targetPrinter = backupPrinter.name;
          broadcastSSE({ type: 'PRINT_STATUS', status: 'FALLBACK', jobId, fallbackWarning: `Chuyển dự phòng sang ${targetPrinter}`, time: timestamp });
          await withPrinterLock(targetPrinter, () =>
            renderAndPrintBulk(htmlContent, task.copies, targetPrinter, psScript, browserPath, task.totalCount, task.startNumber, jobCtx)
          );
        } else {
          throw err;
        }
      }
    }
    const summaryText = `${targetPrinter}: ${plan.totalCount} tem (${plan.items.length} loại)` + (fallbackWarning ? ' [Dự phòng]' : '');
    console.log(`[${timestamp}] ✅ Hoàn tất ${summaryText}`);
    return { success: true, mixed: true, totalCount: plan.totalCount, printer: targetPrinter, summary: summaryText };
  }

  const singleTask = plan.tasks[0];
  console.log(`[${timestamp}] 🖨️  In ${singleTask.copies} tem ra máy ${targetPrinter}`);
  const htmlSingle = buildRollHtmlForItem(jobData, null);
  try {
    await withPrinterLock(targetPrinter, () =>
      renderAndPrintBulk(htmlSingle, singleTask.copies, targetPrinter, psScript, browserPath, singleTask.totalCount, singleTask.startNumber, jobCtx)
    );
  } catch (err) {
    if (isJobCancelled(jobCtx) || err.isCancelled) throw new JobCancelledError();
    if (backupPrinter && backupPrinter.name !== targetPrinter) {
      logServer(`🛡️ Failover: ${targetPrinter} lỗi (${err.message}) → chuyển sang ${backupPrinter.name}`);
      targetPrinter = backupPrinter.name;
      broadcastSSE({ type: 'PRINT_STATUS', status: 'FALLBACK', jobId, fallbackWarning: `Chuyển dự phòng sang ${targetPrinter}`, time: timestamp });
      await withPrinterLock(targetPrinter, () =>
        renderAndPrintBulk(htmlSingle, singleTask.copies, targetPrinter, psScript, browserPath, singleTask.totalCount, singleTask.startNumber, jobCtx)
      );
    } else {
      throw err;
    }
  }
  const summaryText = `${targetPrinter}: ${singleTask.copies} tem` + (fallbackWarning ? ' [Dự phòng]' : '');
  console.log(`[${timestamp}] ✅ In hoàn tất ${summaryText}`);
  return { success: true, count: singleTask.copies, printer: targetPrinter, summary: summaryText };
}

// Lấy danh sách địa chỉ IP mạng nội bộ thật (loại bỏ IP ảo & 169.254.x.x APIPA)
function getNetworkIPs() {
  const interfaces = os.networkInterfaces();
  const realIPs = [];

  for (const [name, ifaces] of Object.entries(interfaces)) {
    const isVirtual = /vmware|virtual|vbox|vethernet|hyper-v|wsl|loopback|pseudo|bluetooth|docker/i.test(name);
    for (const iface of ifaces) {
      if (iface.family === 'IPv4' && !iface.internal) {
        const ip = iface.address || '';
        const isApipa = ip.startsWith('169.254.');
        if (!isVirtual && !isApipa) {
          const isWifi = /wi-fi|wlan|wireless/i.test(name);
          const is192 = ip.startsWith('192.168.');
          realIPs.push({ name, ip, isWifi, is192 });
        }
      }
    }
  }

  // Ưu tiên IP mạng LAN 192.168.x.x trước, sau đó mới tới Wi-Fi / LAN khác
  realIPs.sort((a, b) => {
    if (a.is192 !== b.is192) return a.is192 ? -1 : 1;
    return (b.isWifi ? 1 : 0) - (a.isWifi ? 1 : 0);
  });

  if (realIPs.length === 0) {
    for (const [name, ifaces] of Object.entries(interfaces)) {
      for (const iface of ifaces) {
        if (iface.family === 'IPv4' && !iface.internal && !String(iface.address || '').startsWith('169.254.')) {
          realIPs.push({ name, ip: iface.address, isWifi: false, is192: String(iface.address).startsWith('192.168.') });
        }
      }
    }
  }

  return realIPs;
}

function getPrimaryNetworkInfo() {
  const ips = getNetworkIPs();
  return {
    networkIPs: ips,
    primaryIP: ips[0] ? ips[0].ip : 'localhost'
  };
}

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
// DIEU PHOI IN SONG SONG & HANG DOI THEO TUNG MAY IN
// ==========================================================================
let activeJobCount = 0;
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

function clearRollPrintSpooler() {
  try {
    const out = execSync(
      'powershell -NoProfile -Command "$cleared = 0; $printers = Get-Printer | Where-Object { $_.Name -match \'Xprinter|XP-|KPOS|4BARCODE|3B-365|365B|iPOS|Barcode|Label|Thermal\' }; foreach ($p in $printers) { $jobs = @(Get-PrintJob -PrinterName $p.Name -ErrorAction SilentlyContinue); foreach ($j in $jobs) { Remove-PrintJob -PrinterName $p.Name -ID $j.ID -ErrorAction SilentlyContinue; $cleared++ } }; Write-Output $cleared"',
      { encoding: 'utf-8', timeout: 6000, windowsHide: true }
    );
    return parseInt(String(out).trim(), 10) || 0;
  } catch (e) {
    return 0;
  }
}

function cancelAllPrintJobs(skipSpooler = false) {
  const cancelTime = new Date().toLocaleTimeString('vi-VN');
  cancelEpoch++;
  let cancelledJobs = 0;

  for (const [, ctx] of activePrintJobs.entries()) {
    if (!ctx.cancelled) cancelledJobs++;
    ctx.cancelled = true;
    for (const proc of ctx.childProcs) {
      killProcessTree(proc);
    }
  }

  const clearedSpooler = skipSpooler ? 0 : clearRollPrintSpooler();
  logServer(`🛑 ĐÃ DỪNG & HỦY IN KHẨN CẤP (Lệnh đang chạy: ${cancelledJobs}, Hàng đợi Spooler đã xóa: ${clearedSpooler})`);

  broadcastSSE({
    type: 'PRINT_STATUS',
    status: 'CANCELLED',
    cancelledJobs,
    clearedSpooler,
    remainingInQueue: 0,
    time: cancelTime
  });

  return { success: true, cancelledJobs, clearedSpooler, time: cancelTime };
}

async function runPrintJobAsync(job) {
  activeJobCount++;
  const jobCtx = createJobContext(job.id);
  const startTime = new Date().toLocaleTimeString('vi-VN');
  console.log(`[${startTime}] 🚀 Bắt đầu xử lý Lệnh #${job.id}`);

  broadcastSSE({
    type: 'PRINT_STATUS',
    status: 'PRINTING',
    jobId: job.id,
    jobData: job.data,
    remainingInQueue: Math.max(0, activeJobCount - 1),
    time: startTime
  });

  try {
    const result = await executePrintJob(job.data, job.id, jobCtx);
    const finishTime = new Date().toLocaleTimeString('vi-VN');
    console.log(`[${finishTime}] ✅ Hoàn tất Lệnh in #${job.id}!`);

    try {
      warehouseDB.appendPrintLog({
        source: 'server',
        jobId: job.id,
        category: job.data && job.data.category,
        mode: job.data && job.data.mode,
        printer: (result && result.printer) || (job.data && job.data.printer),
        count: (result && (result.count || result.totalCount)) || (job.data && job.data.count) || 1,
        orderCode: job.data && job.data.shippingOrderCode ? job.data.shippingOrderCode : undefined,
        status: 'SUCCESS',
        summary: result && result.summary ? result.summary : ''
      });
      if (job.data && job.data.category === 'shipping-label') {
        warehouseDB.recordShippingPrintFromJob(job.data);
      }
    } catch (logErr) {}

    broadcastSSE({
      type: 'PRINT_STATUS',
      status: 'SUCCESS',
      jobId: job.id,
      summary: result && result.summary ? result.summary : '',
      strategy: result && result.strategy ? result.strategy : '',
      remainingInQueue: Math.max(0, activeJobCount - 1),
      time: finishTime
    });
  } catch (err) {
    const errorTime = new Date().toLocaleTimeString('vi-VN');
    if (isJobCancelled(jobCtx) || (err && err.isCancelled)) {
      console.log(`[${errorTime}] 🛑 Lệnh in #${job.id} đã dừng và hủy hoàn toàn.`);
      try {
        warehouseDB.appendPrintLog({
          source: 'server',
          jobId: job.id,
          category: job.data && job.data.category,
          printer: job.data && job.data.printer,
          status: 'CANCELLED'
        });
      } catch (logErr) {}
    } else {
      console.error(`[${errorTime}] ❌ Lỗi xử lý Lệnh in #${job.id}:`, err.message);
      try {
        warehouseDB.appendPrintLog({
          source: 'server',
          jobId: job.id,
          category: job.data && job.data.category,
          printer: job.data && job.data.printer,
          status: 'ERROR',
          error: err.message
        });
      } catch (logErr) {}

      broadcastSSE({
        type: 'PRINT_STATUS',
        status: 'ERROR',
        jobId: job.id,
        error: err.message,
        remainingInQueue: Math.max(0, activeJobCount - 1),
        time: errorTime
      });
    }
  } finally {
    activePrintJobs.delete(job.id);
    activeJobCount = Math.max(0, activeJobCount - 1);
  }
}

// ==========================================================================
// GIAI DOAN 2: LUU TRU MAU THIET KE CHUNG MANG LAN (templates/*.json)
// VA IN TEM TUY CHINH QUA MAY CHU (TOI DA 80MM CHO MAY IN TEM CUON)
// ==========================================================================
const TEMPLATES_DIR = path.join(ROOT_DIR, 'templates');

function ensureTemplatesDir() {
  if (!fs.existsSync(TEMPLATES_DIR)) {
    fs.mkdirSync(TEMPLATES_DIR, { recursive: true });
  }
}

function sanitizeTemplateId(rawId) {
  const clean = String(rawId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  return clean.slice(0, 80);
}

function listSavedTemplates() {
  return warehouseDB.listPublishedPayloadTemplates();
}

function saveTemplateToServer(tpl) {
  const saved = warehouseDB.saveTemplate(tpl, { syncDisk: true });
  broadcastSSE({
    type: 'TEMPLATES_UPDATED',
    action: 'save',
    templateId: saved.id,
    time: new Date().toLocaleTimeString('vi-VN')
  });
  return saved;
}

function deleteTemplateFromServer(rawId) {
  const result = warehouseDB.deleteTemplate(rawId, { hard: false });
  broadcastSSE({
    type: 'TEMPLATES_UPDATED',
    action: 'delete',
    templateId: result.id,
    time: new Date().toLocaleTimeString('vi-VN')
  });
  return result;
}

function readJsonBody(req, maxBytes = 20 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', chunk => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Dữ liệu gửi lên vượt quá dung lượng cho phép'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const str = Buffer.concat(chunks).toString('utf-8');
        resolve(str ? JSON.parse(str) : {});
      } catch (e) {
        reject(new Error('JSON không hợp lệ: ' + e.message));
      }
    });
    req.on('error', reject);
  });
}

async function executeCustomLabelPrintJob(payload, jobId, jobCtx) {
  if (isJobCancelled(jobCtx)) throw new JobCancelledError();
  const timestamp = new Date().toLocaleTimeString('vi-VN');
  const widthMm = Number(payload.widthMm) || 58;
  const heightMm = Number(payload.heightMm) || 40;
  const printerType = payload.printerType === 'a4' ? 'a4' : 'roll';
  const copies = Math.max(1, parseInt(payload.copies, 10) || 1);
  const templateName = String(payload.templateName || 'Tem thiết kế').trim();

  if (printerType === 'roll' && (widthMm > 80 || heightMm > 80)) {
    throw new Error(`Máy in tem cuộn chỉ hỗ trợ kích thước tối đa 80mm (mẫu hiện tại: ${widthMm}×${heightMm}mm).`);
  }

  const rawList = Array.isArray(payload.imagesBase64) && payload.imagesBase64.length > 0
    ? payload.imagesBase64
    : (payload.imageBase64 ? [payload.imageBase64] : []);

  if (rawList.length === 0) {
    throw new Error('Thiếu dữ liệu ảnh tem để in.');
  }

  const tempFiles = [];
  try {
    for (let i = 0; i < rawList.length; i++) {
      const b64 = String(rawList[i] || '').replace(/^data:image\/png;base64,/, '');
      if (!b64) continue;
      const tmp = path.join(os.tmpdir(), `custom_tpl_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}.png`);
      fs.writeFileSync(tmp, Buffer.from(b64, 'base64'));
      tempFiles.push(tmp);
    }

    if (tempFiles.length === 0) {
      throw new Error('Dữ liệu ảnh PNG không hợp lệ.');
    }

    const detected = getInstalledPrinters(false);
    const psScript = path.join(ROOT_DIR, 'scripts', 'print_image.ps1');

    let targetPrinter = payload.printerName || '';
    let paperMode = 'a4';
    if (printerType === 'a4') {
      targetPrinter = targetPrinter || detected.a4Printer;
      paperMode = 'a4';
    } else {
      const { allRollPrinters, readyPrinters } = await getReadyRollPrinters(detected);
      if (isJobCancelled(jobCtx)) throw new JobCancelledError();
      const chosen = (targetPrinter && (readyPrinters.find(p => p.name === targetPrinter) || allRollPrinters.find(p => p.name === targetPrinter)))
        || readyPrinters[0]
        || allRollPrinters[0]
        || findFallbackXprinter(detected.printers || [], null);
      if (!chosen) {
        throw new Error('Chưa phát hiện máy in tem cuộn nào sẵn sàng trên máy chủ.');
      }
      targetPrinter = chosen.name;
      const is58x40 = Math.abs(widthMm - 58) <= 0.5 && Math.abs(heightMm - 40) <= 0.5;
      paperMode = is58x40 ? 'roll58x40' : 'custom';
    }

    const psArgs = [
      '-NoProfile',
      '-ExecutionPolicy', 'Bypass',
      '-File', psScript,
      ...(tempFiles.length === 1 ? ['-ImagePath', tempFiles[0]] : ['-ImagePaths', tempFiles.join(',')]),
      '-PrinterName', targetPrinter,
      '-Copies', tempFiles.length > 1 ? '1' : String(copies),
      '-ShowNumbering', payload.showNumbering ? '1' : '0',
      '-DocumentName', `DTL - ${templateName}`,
      '-PaperMode', paperMode
    ];
    if (paperMode === 'custom') {
      psArgs.push('-WidthMm', String(widthMm), '-HeightMm', String(heightMm));
    }

    console.log(`[${timestamp}] 🖨️  In mẫu thiết kế "${templateName}" (${widthMm}×${heightMm}mm, ${tempFiles.length > 1 ? tempFiles.length : copies} tem) -> ${targetPrinter}`);
    await withPrinterLock(targetPrinter, () => execFileAsync('powershell', psArgs, { timeout: 60000 }, jobCtx));

    return {
      success: true,
      printer: targetPrinter,
      count: tempFiles.length > 1 ? tempFiles.length : copies,
      summary: `${targetPrinter}: ${tempFiles.length > 1 ? tempFiles.length : copies} tem (${widthMm}×${heightMm}mm)`
    };
  } finally {
    tempFiles.forEach(f => { try { fs.unlinkSync(f); } catch (e) {} });
  }
}

// ==========================================================================
// KIOTVIET OPEN API BLACKBOX CLIENT
// Bảo mật 100%: Tự nạp cấu hình từ kiotviet.env hoặc kiotviet.json (nằm trong .gitignore)
// Tuyệt đối không log hay trả về Client Secret / Access Token ra bên ngoài
// ==========================================================================
let kiotvietTokenCache = {
  accessToken: null,
  expiresAt: 0
};

function getKiotVietConfig() {
  let retailer = (process.env.KIOTVIET_RETAILER || '').trim();
  let clientId = (process.env.KIOTVIET_CLIENT_ID || '').trim();
  let clientSecret = (process.env.KIOTVIET_CLIENT_SECRET || '').trim();

  const envPath = path.join(ROOT_DIR, 'kiotviet.env');
  if (fs.existsSync(envPath)) {
    try {
      const content = fs.readFileSync(envPath, 'utf8');
      content.split(/\r?\n/).forEach(line => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) return;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx !== -1) {
          const key = trimmed.slice(0, eqIdx).trim();
          const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
          if (key === 'KIOTVIET_RETAILER' && !retailer) retailer = val;
          if (key === 'KIOTVIET_CLIENT_ID' && !clientId) clientId = val;
          if (key === 'KIOTVIET_CLIENT_SECRET' && !clientSecret) clientSecret = val;
        }
      });
    } catch (e) {}
  }

  const jsonPath = path.join(ROOT_DIR, 'kiotviet.json');
  if ((!retailer || !clientId || !clientSecret) && fs.existsSync(jsonPath)) {
    try {
      const j = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      if (!retailer && j.retailer) retailer = String(j.retailer).trim();
      if (!clientId && (j.clientId || j.client_id)) clientId = String(j.clientId || j.client_id).trim();
      if (!clientSecret && (j.clientSecret || j.client_secret)) clientSecret = String(j.clientSecret || j.client_secret).trim();
    } catch (e) {}
  }

  return {
    isConfigured: !!(retailer && clientId && clientSecret),
    retailer: retailer || '',
    clientId: clientId || '',
    clientSecret: clientSecret || ''
  };
}

async function getKiotVietAccessToken(config) {
  const now = Date.now();
  if (kiotvietTokenCache.accessToken && kiotvietTokenCache.expiresAt > now + 300000) {
    return kiotvietTokenCache.accessToken;
  }

  const postData = new URLSearchParams({
    scopes: 'PublicApi.Access',
    grant_type: 'client_credentials',
    client_id: config.clientId,
    client_secret: config.clientSecret
  }).toString();

  const options = {
    hostname: 'id.kiotviet.vn',
    port: 443,
    path: '/connect/token',
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': Buffer.byteLength(postData)
    },
    timeout: 8000
  };

  const resBody = await new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(data);
        } else {
          reject(new Error(`KiotViet Auth thất bại (HTTP ${res.statusCode}): ${data}`));
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Timeout kết nối máy chủ xác thực KiotViet')); });
    req.write(postData);
    req.end();
  });

  const parsed = JSON.parse(resBody);
  if (!parsed.access_token) {
    throw new Error('KiotViet không trả về access_token');
  }

  kiotvietTokenCache.accessToken = parsed.access_token;
  const expiresInMs = (parseInt(parsed.expires_in, 10) || 14400) * 1000;
  kiotvietTokenCache.expiresAt = now + expiresInMs;
  return kiotvietTokenCache.accessToken;
}

function fetchKiotVietApi(apiPath, config, token) {
  const options = {
    hostname: 'public.kiotapi.com',
    port: 443,
    path: apiPath,
    method: 'GET',
    headers: {
      'Retailer': config.retailer,
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    timeout: 8000
  };

  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode === 200) {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(new Error('Dữ liệu KiotViet trả về không phải JSON hợp lệ'));
          }
        } else if (res.statusCode === 404) {
          resolve(null);
        } else {
          reject(new Error(`KiotViet API lỗi (HTTP ${res.statusCode}): ${data}`));
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Timeout gọi KiotViet API')); });
    req.end();
  });
}

function analyzeInvoiceProducts(invoiceDetails) {
  if (!Array.isArray(invoiceDetails)) return [];
  return invoiceDetails.map(item => {
    const name = item.productName || '';
    const code = item.productCode || '';
    const qty = parseInt(item.quantity, 10) || 1;

    const capMatch = name.match(/(\d+)\s*ml\b/i);
    const isGlass = /hũ|hu|thủy\s*tinh|thuy\s*tinh/i.test(name);
    const isPlastic = /hộp|hop|gpps|nhựa|nhua/i.test(name) || /^(?:T\.|HM\.|B\.)/i.test(code);

    let type = 'unknown';
    let capacity = '';
    let plasticCode = '';

    if (isPlastic) {
      type = 'plastic-box';
      const mCode = name.match(/\b(T\.\d+|HM\.\d+|B\.\d+|[A-Z]+\.\d+)\b/i) || code.match(/\b(T\.\d+|HM\.\d+|B\.\d+|[A-Z]+\.\d+)\b/i);
      plasticCode = mCode ? mCode[1].toUpperCase() : code;
    } else if (isGlass) {
      type = 'glass-jar';
      capacity = capMatch ? capMatch[1] : '75';
    } else if (capMatch && !/túi|tui|bịch|bich|gói|goi/i.test(name)) {
      type = 'glass-jar';
      capacity = capMatch[1];
    }

    return {
      productId: item.productId,
      productCode: code,
      productName: name,
      quantity: qty,
      type: type,
      capacity: capacity,
      plasticCode: plasticCode
    };
  });
}

const handleDbAndAdminRoutes = createAdminRequestHandler({
  db: warehouseDB,
  auth: adminAuth,
  readJsonBody,
  broadcastSSE
});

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

  // 2. Endpoint nhận lệnh in từ điện thoại / máy tính
  if (req.url === '/api/print-job' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const jobData = JSON.parse(body);
        const timestamp = new Date().toLocaleTimeString('vi-VN');
        jobCounter++;
        const jobId = jobCounter;

        const queuePos = activeJobCount;

        console.log(`[${timestamp}] 🖨️  Nhận Lệnh in #${jobId} (Đang xử lý song song: ${queuePos}):`, {
          printer: jobData.printer,
          rollDispatchMode: jobData.rollDispatchMode || 'auto',
          category: jobData.category,
          count: jobData.count || (jobData.mixedItems ? jobData.mixedItems.length + ' dòng' : 0)
        });

        // Gửi tín hiệu đồng bộ cho giao diện máy tính qua SSE
        broadcastSSE({
          type: 'PRINT_COMMAND',
          jobId: jobId,
          queuePosition: queuePos,
          data: jobData,
          time: timestamp
        });

        // Chạy điều phối bất đồng bộ (tự tách theo từng máy in)
        runPrintJobAsync({
          id: jobId,
          data: jobData,
          receivedAt: timestamp
        });

        const message = (queuePos > 0)
          ? `Lệnh in #${jobId} đã được chuyển tới hàng đợi máy in (đang có ${queuePos} lệnh đang chạy).`
          : `Lệnh in #${jobId} đã được chuyển tới máy in!`;

        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({
          success: true,
          jobId: jobId,
          queuePosition: queuePos,
          remainingInQueue: activeJobCount,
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

  // 2.1. Endpoint DUNG & HUY KHAN CAP toan bo lenh in dang chay + xoa hang doi Spooler
  if (req.url === '/api/cancel-print' && req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }

  if (req.url === '/api/cancel-print' && req.method === 'POST') {
    const result = cancelAllPrintJobs(false);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify(Object.assign({}, result, {
      message: `Đã dừng và hủy lệnh in (${result.cancelledJobs} lệnh đang chạy, ${result.clearedSpooler} lệnh trong Spooler)!`
    })));
    return;
  }

  // 3. Endpoint thông tin server & máy in nhận diện
  if (req.url === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({
      ok: true,
      uptimeSec: Math.round(process.uptime()),
      nodeVersion: process.version,
      dbReady: !!warehouseDB.db
    }));
    return;
  }

  if (req.url === '/api/info') {
    const rawRemote = (req.socket && req.socket.remoteAddress ? req.socket.remoteAddress : '').replace(/^::ffff:/, '');
    const { networkIPs: liveNetworkIPs, primaryIP: livePrimaryIP } = getPrimaryNetworkInfo();
    const isServerHost = (rawRemote === '127.0.0.1' || rawRemote === '::1' || liveNetworkIPs.some(n => n.ip === rawRemote));
    (async () => {
      const detected = getInstalledPrinters();
      const { allRollPrinters, readyPrinters } = await getReadyRollPrinters(detected);
      const printersPayload = Object.assign({}, detected, {
        rollPrinters: allRollPrinters,
        readyRollPrinters: readyPrinters.map(p => p.name)
      });
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({
        primaryIp: livePrimaryIP,
        networkIps: liveNetworkIPs,
        port: PORT,
        isServerHost: isServerHost,
        activeReceivers: sseClients.length,
        printers: printersPayload
      }));
    })();
    return;
  }

  // 3.1. Endpoint danh sách máy in tự động phát hiện trên Windows
  if (req.url === '/api/printers') {
    (async () => {
      const detected = getInstalledPrinters(true);
      const { allRollPrinters, readyPrinters } = await getReadyRollPrinters(detected);
      const printersPayload = Object.assign({}, detected, {
        rollPrinters: allRollPrinters,
        readyRollPrinters: readyPrinters.map(p => p.name)
      });
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify(printersPayload));
    })();
    return;
  }

  // 3.2. Endpoint chẩn đoán từ xa cho Antigravity
  if (req.url === '/api/remote-diag') {
    (async () => {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      const pInfo = getInstalledPrinters(true);
      const { allRollPrinters, readyPrinters } = await getReadyRollPrinters(pInfo);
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
        printers: Object.assign({}, pInfo, {
          rollPrinters: allRollPrinters,
          readyRollPrinters: readyPrinters.map(p => p.name)
        }),
        pingPrinterResult: pingResult,
        queueLength: activeJobCount,
        isProcessing: activeJobCount > 0
      }));
    })();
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
        const targetFilter = payload.printerName
          ? `$p = Get-Printer -Name '${String(payload.printerName).replace(/'/g, "''")}' -ErrorAction SilentlyContinue`
          : `$p = Get-Printer | Where-Object { $_.Name -like '*Xprinter*' -or $_.Name -like '*XP-*' -or $_.Name -like '*KPOS*' } | Select-Object -First 1`;
        let resultMsg = '';

        if (action === 'set_usb') {
          const usbPort = (payload.portName || 'USB001').replace(/[^A-Za-z0-9_]/g, '');
          const out = execSync(
            `powershell -NoProfile -Command "${targetFilter}; if ($p) { Set-Printer -Name $p.Name -PortName '${usbPort}'; Write-Output 'OK' } else { Write-Output 'NOT_FOUND' }"`,
            { encoding: 'utf-8', timeout: 6000 }
          );
          resultMsg = `Chuyển sang cổng ${usbPort}: ` + out.trim();
        } else if (action === 'set_ip' && payload.ip) {
          const targetIp = payload.ip.trim();
          const out = execSync(
            `powershell -NoProfile -Command "$port = 'IP_${targetIp}'; if (-not (Get-PrinterPort -Name $port -ErrorAction SilentlyContinue)) { Add-PrinterPort -Name $port -PrinterHostAddress '${targetIp}' -PortNumber 9100 }; ${targetFilter}; if ($p) { Set-Printer -Name $p.Name -PortName $port; Write-Output 'OK' } else { Write-Output 'NOT_FOUND' }"`,
            { encoding: 'utf-8', timeout: 8000 }
          );
          resultMsg = `Đã đổi IP máy in sang ${targetIp}: ` + out.trim();
        } else if (action === 'test_print') {
          const testPng = path.join(ROOT_DIR, 'data_debug', 'test_sample.png');
          const psScript = path.join(ROOT_DIR, 'scripts', 'print_image.ps1');
          const pInfo = getInstalledPrinters(true);
          const pName = payload.printerName || pInfo.rollPrinter || 'Xprinter XP-365B';
          execSync(`powershell -NoProfile -ExecutionPolicy Bypass -File "${psScript}" -ImagePath "${testPng}" -PrinterName "${pName}" -Copies 1 -ShowNumbering 0 -PaperMode roll58x40`, { encoding: 'utf-8', timeout: 10000 });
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

  // 3.4. Endpoint trạng thái KiotViet API (Bảo mật: Không lộ Client Secret)
  if (req.url === '/api/kiotviet/status') {
    const config = getKiotVietConfig();
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({
      configured: config.isConfigured,
      retailer: config.retailer || ''
    }));
    return;
  }

  // 3.5. Endpoint lấy thông tin hóa đơn KiotViet trực tiếp bằng mã HĐ
  if (req.url.startsWith('/api/kiotviet/invoice')) {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    let code = (parsedUrl.searchParams.get('code') || '').trim();

    if (!code) {
      res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({ success: false, error: 'Vui lòng cung cấp mã hóa đơn (code)' }));
      return;
    }

    const config = getKiotVietConfig();
    if (!config.isConfigured) {
      res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({
        success: false,
        error: 'Chưa cấu hình KiotViet Open API trong file kiotviet.env'
      }));
      return;
    }

    (async () => {
      try {
        const token = await getKiotVietAccessToken(config);
        
        let invoice = await fetchKiotVietApi(`/invoices/code/${encodeURIComponent(code)}`, config, token);
        if (!invoice && !/^HD/i.test(code)) {
          invoice = await fetchKiotVietApi(`/invoices/code/${encodeURIComponent('HD' + code)}`, config, token);
        } else if (!invoice && /^HD/i.test(code)) {
          invoice = await fetchKiotVietApi(`/invoices/code/${encodeURIComponent(code.replace(/^HD/i, ''))}`, config, token);
        }

        if (!invoice) {
          res.writeHead(404, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ success: false, error: `Không tìm thấy hóa đơn '${code}' trên KiotViet` }));
          return;
        }

        // Bóc tách thông tin khách hàng (chỉ lấy địa chỉ khách, TUYỆT ĐỐI không lấy chành xe)
        let custName = invoice.customerName || '';
        let custPhone = '';
        let custAddr = '';

        if (invoice.invoiceDelivery && typeof invoice.invoiceDelivery === 'object') {
          const d = invoice.invoiceDelivery;
          if (d.receiver) custName = d.receiver;
          if (d.contactNumber) custPhone = d.contactNumber;
          const dParts = [d.address, d.wardName, d.locationName].filter(Boolean);
          if (dParts.length > 0) custAddr = dParts.join(', ');
        }

        // Nếu thông tin SĐT hoặc địa chỉ còn thiếu và có customerId, gọi thêm API chi tiết khách hàng
        if ((!custPhone || !custAddr) && invoice.customerId) {
          try {
            const customer = await fetchKiotVietApi(`/customers/${invoice.customerId}`, config, token);
            if (customer) {
              if (!custName && customer.name) custName = customer.name;
              if (!custPhone && customer.contactNumber) custPhone = customer.contactNumber;
              if (!custAddr) {
                const cParts = [customer.address, customer.wardName, customer.locationName].filter(Boolean);
                if (cParts.length > 0) custAddr = cParts.join(', ');
              }
            }
          } catch (e) {}
        }

        // Chuẩn hóa mã HĐ dạng số (ví dụ 034226) để nhãn in hiển thị HĐ 034226
        let normalizedCode = invoice.code || code;
        const hdDigitsMatch = normalizedCode.match(/^H[DĐ]\s*[:：\-_]?\s*(\d{3,})$/i);
        if (hdDigitsMatch) {
          normalizedCode = hdDigitsMatch[1];
        }

        // Phân tích danh sách hàng hóa trong hóa đơn để tự động in tem phụ
        const products = analyzeInvoiceProducts(invoice.invoiceDetails);

        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({
          success: true,
          data: {
            orderCode: normalizedCode,
            rawCode: invoice.code || code,
            customer: {
              name: custName.trim(),
              phone: custPhone.trim(),
              address: custAddr.trim()
            },
            products: products
          }
        }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    })();
    return;
  }

  // 3.6. API dong bo mau thiet ke qua mang LAN (Giai doan 2)
  const cleanUrlPath = req.url.split('?')[0];
  if (cleanUrlPath === '/api/templates' || cleanUrlPath.startsWith('/api/templates/')) {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      });
      res.end();
      return;
    }

    if (req.method === 'GET' && cleanUrlPath === '/api/templates') {
      try {
        const templates = listSavedTemplates();
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ success: true, templates }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
      return;
    }

    if (req.method === 'POST' && cleanUrlPath === '/api/templates') {
      readJsonBody(req, 10 * 1024 * 1024)
        .then(payload => {
          const saved = saveTemplateToServer(payload);
          res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ success: true, template: saved }));
        })
        .catch(err => {
          res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ success: false, error: err.message }));
        });
      return;
    }

    if (req.method === 'DELETE' && cleanUrlPath.startsWith('/api/templates/')) {
      const targetId = decodeURIComponent(cleanUrlPath.slice('/api/templates/'.length));
      try {
        const result = deleteTemplateFromServer(targetId);
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify(Object.assign({ success: true }, result)));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
      return;
    }
  }

  // 3.7. API in tem tu thiet ke (ho tro kich thuoc tuy chinh toi da 80mm tren may in tem cuon)
  if (cleanUrlPath === '/api/print-custom-label') {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      });
      res.end();
      return;
    }

    if (req.method === 'POST') {
      readJsonBody(req, 25 * 1024 * 1024)
        .then(payload => {
          const widthMm = Number(payload.widthMm) || 58;
          const heightMm = Number(payload.heightMm) || 40;
          const printerType = payload.printerType === 'a4' ? 'a4' : 'roll';
          if (printerType === 'roll' && (widthMm > 80 || heightMm > 80)) {
            res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({
              success: false,
              error: `Máy in tem cuộn chỉ hỗ trợ kích thước tối đa 80mm (mẫu hiện tại: ${widthMm}×${heightMm}mm).`
            }));
            return;
          }
          const rawList = Array.isArray(payload.imagesBase64) && payload.imagesBase64.length > 0
            ? payload.imagesBase64
            : (payload.imageBase64 ? [payload.imageBase64] : []);
          if (rawList.length === 0) {
            res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ success: false, error: 'Thiếu dữ liệu ảnh PNG để in' }));
            return;
          }

          jobCounter++;
          const jobId = jobCounter;
          const queuePos = activeJobCount;
          const timestamp = new Date().toLocaleTimeString('vi-VN');

          activeJobCount++;
          const jobCtx = createJobContext(jobId);

          broadcastSSE({
            type: 'PRINT_COMMAND',
            jobId,
            queuePosition: queuePos,
            data: {
              category: 'custom-template',
              templateName: payload.templateName || 'Tem thiết kế',
              count: rawList.length > 1 ? rawList.length : (parseInt(payload.copies, 10) || 1),
              printer: printerType === 'a4' ? 'canon' : 'xprinter'
            },
            time: timestamp
          });

          (async () => {
            try {
              const resJob = await executeCustomLabelPrintJob(payload, jobId, jobCtx);
              try {
                warehouseDB.appendPrintLog({
                  source: 'custom-label',
                  jobId,
                  category: 'custom-template',
                  templateName: payload.templateName || 'Tem thiết kế',
                  printer: resJob.printer,
                  count: resJob.count,
                  status: 'SUCCESS',
                  summary: resJob.summary
                });
              } catch (logErr) {}
              broadcastSSE({
                type: 'PRINT_STATUS',
                status: 'SUCCESS',
                jobId,
                summary: resJob.summary,
                remainingInQueue: Math.max(0, activeJobCount - 1),
                time: new Date().toLocaleTimeString('vi-VN')
              });
            } catch (err) {
              if (!isJobCancelled(jobCtx) && !(err && err.isCancelled)) {
                console.error(`❌ Lỗi in mẫu thiết kế #${jobId}:`, err.message);
                try {
                  warehouseDB.appendPrintLog({
                    source: 'custom-label',
                    jobId,
                    category: 'custom-template',
                    templateName: payload.templateName || 'Tem thiết kế',
                    status: 'ERROR',
                    error: err.message
                  });
                } catch (logErr) {}
                broadcastSSE({
                  type: 'PRINT_STATUS',
                  status: 'ERROR',
                  jobId,
                  error: err.message,
                  remainingInQueue: Math.max(0, activeJobCount - 1),
                  time: new Date().toLocaleTimeString('vi-VN')
                });
              }
            } finally {
              activePrintJobs.delete(jobId);
              activeJobCount = Math.max(0, activeJobCount - 1);
            }
          })();

          res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({
            success: true,
            jobId,
            queuePosition: queuePos,
            message: `Đã chuyển lệnh in #${jobId} (${payload.templateName || 'Tem thiết kế'}) tới trạm in!`
          }));
        })
        .catch(err => {
          res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ success: false, error: err.message }));
        });
      return;
    }
  }

  // 3.8. API Database (Phieu kien, Mau tem, Log & Quan tri admin.html)
  if (cleanUrlPath === '/api/shipping-slips/record' || cleanUrlPath === '/api/print-logs' || cleanUrlPath.startsWith('/api/admin')) {
    handleDbAndAdminRoutes(req, res).catch(err => {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  // 4. Phục vụ file tĩnh (HTML, CSS, JS) - chặn truy cập thư mục nội bộ & file bí mật
  const reqPath = req.url.split('?')[0];
  const decodedPath = (() => { try { return decodeURIComponent(reqPath); } catch (e) { return reqPath; } })();
  const relPath = (decodedPath === '/' ? 'index.html' : decodedPath).replace(/^\/+/, '');
  const resolvedRoot = path.resolve(ROOT_DIR);
  const filePath = path.resolve(ROOT_DIR, relPath);
  const isInsideRoot = filePath === resolvedRoot || filePath.startsWith(resolvedRoot + path.sep);
  const forbiddenPrefix = /^(data|logs|lib|\.git|\.bangiao|\.archify|\.impeccable|scripts|tests|session-handoff|graphify-out)(\/|\\|$)/i;
  const forbiddenFile = /^(kiotviet\.|admin-auth\.json|admin\.env|\.env)/i;
  if (!isInsideRoot || forbiddenPrefix.test(relPath) || forbiddenFile.test(path.basename(relPath))) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('403 Không có quyền truy cập');
    return;
  }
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

if (require.main === module) {
  warehouseDB.init();
  server.listen(PORT, '0.0.0.0', async () => {
    const initP = getInstalledPrinters(true);
    const { allRollPrinters } = await getReadyRollPrinters(initP);
    const rollDesc = allRollPrinters.length > 0
      ? allRollPrinters.map(p => `${p.name} [${p.ready ? 'Sẵn sàng' : 'Offline'}${p.portName ? ' • ' + p.portName : ''}]`).join(' | ')
      : initP.rollPrinter;
    console.log('================================================================');
    console.log('🚀 MÁY CHỦ IN TEM PHỤ TỰ ĐỘNG ĐÃ KHỞI ĐỘNG THÀNH CÔNG');
    console.log('================================================================');
    console.log(`🖨️  Máy in tem cuộn 58×40:         ${rollDesc}`);
    if (allRollPrinters.filter(p => p.ready).length >= 2 && ROLL_PARALLEL_CONFIG.enabled) {
      console.log(`⚡ Chế độ song song (tạm thời):    BẬT (chia đều khi > ${ROLL_PARALLEL_CONFIG.splitThreshold} tem; ghép nhiều loại tự chia)`);
    }
    console.log(`📄 Máy in văn phòng A4 phát hiện:  ${initP.a4Printer} [${initP.brandA4}]`);
    const kvCfg = getKiotVietConfig();
    console.log(`⚡ KiotViet Open API:              ${kvCfg.isConfigured ? `Đã kết nối (${kvCfg.retailer})` : 'Chưa cấu hình (kiotviet.env)'}`);
    console.log('----------------------------------------------------------------');
    console.log(`💻 Trên máy nhân viên (Server), mở trình duyệt:`);
    console.log(`   👉 http://localhost:${PORT}`);
    console.log('');
    const { primaryIP: startupPrimaryIP } = getPrimaryNetworkInfo();
    console.log(`🖥️  Trên máy quản lý & điện thoại (cùng Wi-Fi/LAN), mở trình duyệt gõ:`);
    console.log(`   👉 http://${startupPrimaryIP}:${PORT}`);
    console.log('================================================================');
    console.log('💡 Bấm Ctrl + C trong cửa sổ này để tắt máy chủ khi in xong.');
  });
}

module.exports = {
  ROLL_PARALLEL_CONFIG,
  TEMPLATES_DIR,
  planRollDistribution,
  selectSingleRollPrinter,
  getInstalledPrinters,
  getReadyRollPrinters,
  buildRollHtmlForItem,
  renderHtmlToPng,
  spoolPngToPrinter,
  listSavedTemplates,
  saveTemplateToServer,
  deleteTemplateFromServer,
  getBrowserPath,
  checkTcpPort,
  createJobContext,
  isJobCancelled,
  cancelAllPrintJobs,
  server,
  warehouseDB,
  adminAuth
};
