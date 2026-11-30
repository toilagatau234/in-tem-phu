/**
 * designer_verify_test.js — Kiem thu logic loi cho Trang Thiet Ke Tem (Giai doan 1)
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

// Gia lap localStorage & window
const store = {};
const sandbox = {
  console,
  TextEncoder,
  localStorage: {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  }
};
sandbox.window = sandbox;

function loadScript(relPath) {
  const code = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
  vm.runInNewContext(code, sandbox, { filename: relPath });
}

loadScript('js/designer/codes.js');
loadScript('js/designer/presets.js');
loadScript('js/designer/state.js');

// 1. Test Code 128 & EAN-13
const c128 = sandbox.DesignerCodes.renderBarcodeSVG('DTL-HŨ500', { format: 'CODE128', showText: true });
assert(c128.startsWith('<svg') && c128.includes('DTL-HU500'), 'Code128 phai bo dau tieng Viet va sinh SVG');
const ean = sandbox.DesignerCodes.renderBarcodeSVG('893456789012', { format: 'EAN13', showText: true });
assert(ean.startsWith('<svg') && ean.includes('893456789012'), 'EAN-13 phai sinh du 13 so va SVG');

// 2. Test QR Code voi nhieu muc EC va chuoi tieng Viet UTF-8
['L', 'M', 'Q', 'H'].forEach(ec => {
  const qr = sandbox.DesignerCodes.renderQrSVG('CÔNG TY TNHH MTV ĐẠI TÀI LỢI - 0858105272', { ecLevel: ec });
  assert(qr.startsWith('<svg') && qr.includes('<path d="M'), 'QR level ' + ec + ' phai sinh vector path hop le');
});

// 3. Test 7 Starter Templates & sua/luu de/khoi phuc goc
const state = sandbox.DesignerState;
state.init();
const templates = state.getAllTemplates();
assert.strictEqual(templates.length, 7, 'Phai co du 7 mau khoi tao (6 mau + 1 trang)');

// Mo mau khoi tao dau tien, sua ten & them phan tu, luu de
const originalName = state.doc.name;
const origElCount = state.doc.elements.length;
state.updateDocProps({ name: 'Hũ thuỷ tinh bản tùy biến' });
state.createElement('qr', { x: 45, y: 25 });
assert.strictEqual(state.doc.elements.length, origElCount + 1, 'Phai them duoc phan tu QR');
assert.strictEqual(state.saveCurrent(), true, 'Phai luu de duoc mau khoi tao');

const reloadedList = state.getAllTemplates();
const modifiedStarter = reloadedList.find(t => t.id === 'starter-glass-jar');
assert.strictEqual(modifiedStarter.isModifiedStarter, true, 'Mau khoi tao da sua phai co co isModifiedStarter');
assert.strictEqual(modifiedStarter.name, 'Hũ thuỷ tinh bản tùy biến', 'Ten da luu de phai giu nguyen');

// Test Undo / Redo
assert.strictEqual(state.canUndo(), true, 'Phai ho tro Undo');
state.undo();
assert.strictEqual(state.doc.elements.length, origElCount, 'Undo phai hoan tac them phan tu');
state.redo();
assert.strictEqual(state.doc.elements.length, origElCount + 1, 'Redo phai khoi phuc phan tu');

// Test Khoi phuc goc mau khoi tao
state.restoreStarter('starter-glass-jar');
assert.strictEqual(state.doc.name, originalName, 'Khoi phuc goc phai tra ve ten ban dau');
assert.strictEqual(state.doc.elements.length, origElCount, 'Khoi phuc goc phai tra ve dung so phan tu ban dau');

// Test Save As New & Delete
const created = state.saveAsNew('Tem Test Mới');
assert(created.id !== 'starter-glass-jar' && !created.isStarter, 'Save As phai tao ban mau moi doc lap');
assert.strictEqual(state.getAllTemplates().length, 8, 'Tong so mau phai tang len 8');
state.deleteTemplate(created.id);
assert.strictEqual(state.getAllTemplates().length, 7, 'Xoa mau tu tao phai tra ve 7');

// 4. Test bien dong, nhay so thu tu & gioi han may in tem toi da 80mm
const rollGroups = sandbox.DesignerPresets.SIZE_GROUPS.slice(0, 2);
rollGroups.forEach(g => {
  g.items.forEach(item => {
    assert(item.w <= 80 && item.h <= 80, 'Preset tem cuon ' + item.id + ' khong duoc vuot qua 80mm');
  });
});
const sh = templates.find(t => t.id === 'starter-shipping');
assert.strictEqual(sh.widthMm, 80, 'Phieu kien chanh xe phai co chieu rong toi da 80mm');
assert.strictEqual(sh.heightMm, 60, 'Phieu kien chanh xe phai co chieu cao 60mm');
state.loadDocument(sh, { resetHistory: true });
const keys = state.extractVariableKeys();
assert(keys.includes('nguoi_nhan') && keys.includes('dia_chi') && !keys.includes('stt'), 'Phai tach dung bien dong va bo qua stt/tong_so');
const renderedSeq = state.interpolateText('{{stt}}/{{tong_so}} KIỆN - {{nguoi_nhan}}', 3, 12);
assert.strictEqual(renderedSeq, '3/12 KIỆN - Chị Uyên Vy', 'Noi suy bien dong + so thu tu phai chinh xac');

// 5. Kiem tra ton tai day du cac file tinh va khong dung CDN ngoai
['designer.html', 'css/designer.css', 'js/designer/codes.js', 'js/designer/presets.js', 'js/designer/state.js', 'js/designer/canvas.js', 'js/designer/inspector.js', 'js/designer/io-print.js'].forEach(rel => {
  const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  assert(!/https?:\/\/(cdn|unpkg|jsdelivr|fonts\.googleapis)/i.test(txt), rel + ' khong duoc chua CDN mang!');
});

console.log('✅ PASS: Tat ca kiem thu Trang Thiet Ke Tem (Barcode, QR, Starter Templates, Undo/Redo, Save/Restore, Bien dong, Offline) deu DAT 100%!');
