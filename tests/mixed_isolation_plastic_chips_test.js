/**
 * tests/mixed_isolation_plastic_chips_test.js
 * Kiểm thử độc lập cho:
 * 1. "Chọn nhanh Mã hộp & Kích thước tương ứng" trong tab In Ghép Nhiều Loại (Hộp nhựa GPPS)
 * 2. Tách biệt hoàn toàn "Danh sách tem ghép trên tờ:" giữa 3 loại hàng (Hũ thủy tinh / Hộp nhựa / Phiếu kiện chành)
 * 3. Di trú localStorage cũ (mixedItems gộp chung -> mixedLists tách riêng) & payload gửi server
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT_DIR = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf-8');
const plasticViewJs = fs.readFileSync(path.join(ROOT_DIR, 'js', 'app', 'views', 'plastic-box-view.js'), 'utf-8');
const dataJs = fs.readFileSync(path.join(ROOT_DIR, 'js', 'data.js'), 'utf-8');
const appModuleFiles = [
  'js/app/views/glass-jar-view.js',
  'js/app/views/plastic-box-view.js',
  'js/app/views/shipping-label-view.js',
  'js/app/views/modals-view.js',
  'js/app/views/mount.js',
  'js/app/storage-repo.js',
  'js/app/state.js',
  'js/app/renderers.js',
  'js/app/preview.js',
  'js/app/printers.js',
  'js/app/mixed.js',
  'js/app/kiotviet-ui.js',
  'js/app/lan-sync.js',
  'js/app.js'
].map(rel => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf-8'));

console.log('--- RUNNING MIXED ISOLATION & PLASTIC QUICK-SELECT TESTS ---');

// 1. Kiểm tra view module có nhãn và vùng chips chọn nhanh trong #mixed-group-plastic
assert.ok(indexHtml.includes('js/app/views/plastic-box-view.js'), 'index.html phải nhúng plastic-box-view.js');
const mixedPlasticFnMatch = plasticViewJs.match(/Views\.plasticBoxMixedHTML\s*=\s*function[\s\S]*/);
assert.ok(mixedPlasticFnMatch, 'Không tìm thấy Views.plasticBoxMixedHTML trong js/app/views/plastic-box-view.js');
assert.ok(mixedPlasticFnMatch[0].includes('id="mixed-group-plastic"'), 'plasticBoxMixedHTML phải có id="mixed-group-plastic"');
assert.ok(mixedPlasticFnMatch[0].includes('Chọn nhanh Mã hộp &amp; Kích thước tương ứng') || mixedPlasticFnMatch[0].includes('Chọn nhanh Mã hộp & Kích thước tương ứng'),
  '#mixed-group-plastic phải có nhãn "Chọn nhanh Mã hộp & Kích thước tương ứng"');
assert.ok(mixedPlasticFnMatch[0].includes('id="mix-plastic-model-chips"'),
  '#mixed-group-plastic phải có #mix-plastic-model-chips');
console.log('✓ plastic-box-view.js #mixed-group-plastic structure check passed');

// 2. Tạo DOM giả lập nhẹ để chạy thật js/data.js + js/app.js
function createElement(tag, id) {
  const el = {
    tagName: tag.toUpperCase(),
    id: id || '',
    value: '',
    textContent: '',
    checked: false,
    disabled: false,
    title: '',
    style: {
      setProperty: (k, v) => { el.style[k] = v; },
      getPropertyValue: (k) => el.style[k] || ''
    },
    attributes: {},
    children: [],
    listeners: {},
    _classList: new Set(),
    classList: {
      add: (...cls) => cls.forEach(c => el._classList.add(c)),
      remove: (...cls) => cls.forEach(c => el._classList.delete(c)),
      toggle: (c, force) => {
        if (force === undefined) {
          if (el._classList.has(c)) el._classList.delete(c);
          else el._classList.add(c);
        } else if (force) el._classList.add(c);
        else el._classList.delete(c);
      },
      contains: (c) => el._classList.has(c)
    },
    set className(val) {
      el._classList = new Set(String(val || '').split(/\s+/).filter(Boolean));
    },
    get className() {
      return Array.from(el._classList).join(' ');
    },
    set innerHTML(val) {
      el._innerHTML = String(val || '');
      if (el._innerHTML === '') el.children = [];
    },
    get innerHTML() {
      if (el._innerHTML) return el._innerHTML;
      return el.children.map(c => c.innerHTML).join('');
    },
    setAttribute: (k, v) => { el.attributes[k] = String(v); },
    getAttribute: (k) => (k in el.attributes ? el.attributes[k] : null),
    removeAttribute: (k) => { delete el.attributes[k]; },
    appendChild: (child) => { el.children.push(child); return child; },
    removeChild: (child) => {
      const i = el.children.indexOf(child);
      if (i !== -1) el.children.splice(i, 1);
      return child;
    },
    get firstElementChild() { return el.children[0] || null; },
    get lastElementChild() { return el.children[el.children.length - 1] || null; },
    addEventListener: (ev, fn) => {
      el.listeners[ev] = el.listeners[ev] || [];
      el.listeners[ev].push(fn);
    },
    click: () => {
      (el.listeners.click || []).forEach(fn => fn({ preventDefault: () => {}, target: el }));
    },
    dispatchInput: (val) => {
      if (val !== undefined) el.value = val;
      (el.listeners.input || []).forEach(fn => fn({ target: el, preventDefault: () => {} }));
    },
    querySelector: (sel) => {
      if (sel === 'span') return el._spanChild || (el._spanChild = createElement('span'));
      return null;
    },
    querySelectorAll: () => [],
    closest: () => null
  };
  return el;
}

function bootAppWithStorage(initialStorage = {}) {
  const elements = {};
  const ids = [
    'cat-glass-jar', 'cat-plastic-box', 'cat-shipping-label',
    'tab-single', 'tab-mixed', 'section-single-mode', 'section-mixed-mode',
    'panel-title-text', 'badge-summary', 'page-count-label', 'print-btn', 'cancel-print-btn',
    'btn-printer-xprinter', 'btn-printer-canon', 'label-printer-roll-name', 'badge-printer-roll',
    'label-printer-a4-name', 'label-a4-density-title', 'roll-parallel-bar', 'roll-parallel-status', 'roll-parallel-modes',
    'group-glass-jar', 'group-plastic-box', 'group-shipping-label',
    'mixed-group-glass', 'mixed-group-plastic', 'mixed-group-shipping',
    'mixed-items-container', 'btn-add-to-sheet', 'btn-add-plastic-to-sheet', 'btn-add-ship-to-sheet', 'btn-clear-mixed',
    'count', 'count-wrap', 'count-hint', 'count-chips', 'capacity', 'capacity-chips', 'packing', 'packing-hint', 'cb-number', 'field-cb-number', 'field-general-count',
    'plastic-model-chips', 'plastic-code', 'plastic-size', 'plastic-size-prefix', 'plastic-packing', 'plastic-packing-chips', 'plastic-bundle', 'plastic-bundle-chips', 'plastic-unit-toggle', 'wrap-plastic-bundle', 'plastic-unit-suffix', 'plastic-packing-hint',
    'mix-capacity', 'mix-packing', 'mix-count', 'mix-capacity-chips', 'btn-mix-minus', 'btn-mix-plus', 'btn-mix-plus5',
    'mix-plastic-model-chips', 'mix-plastic-code', 'mix-plastic-size', 'mix-plastic-packing', 'mix-plastic-count', 'btn-mix-plastic-minus', 'btn-mix-plastic-plus', 'btn-mix-plastic-plus5',
    'mix-ship-hd', 'mix-ship-count', 'mix-ship-rec', 'mix-ship-phone', 'mix-ship-dest',
    'shipping-order-code', 'shipping-parcel-count', 'shipping-receiver-name', 'shipping-receiver-phone', 'shipping-receiver-address', 'shipping-sender-name', 'shipping-sender-phone',
    'shipping-count-chips', 'shipping-density-chips', 'field-shipping-density', 'field-a4-density', 'field-xprinter-density-info', 'dynamic-page-style',
    'per-page', 'border', 'font', 'stage', 'btn-zoom-out', 'btn-zoom-in', 'btn-zoom-100', 'btn-zoom-fit'
  ];
  ids.forEach(id => { elements[id] = createElement('div', id); });

  elements['count'].value = '10';
  elements['capacity'].value = '500';
  elements['packing'].value = '162';
  elements['cb-number'].value = '04/ĐTL/2026';
  elements['mix-capacity'].value = '75';
  elements['mix-packing'].value = '162';
  elements['mix-count'].value = '1';
  elements['mix-plastic-code'].value = 'T.1688';
  elements['mix-plastic-size'].value = '200 × 73 mm';
  elements['mix-plastic-packing'].value = '28';
  elements['mix-plastic-count'].value = '1';
  elements['mix-ship-hd'].value = '33922';
  elements['mix-ship-count'].value = '2';
  elements['mix-ship-rec'].value = 'Chị Uyên Vy';
  elements['mix-ship-phone'].value = '0933151486';
  elements['mix-ship-dest'].value = 'Thủ Dầu Một';

  const storage = Object.assign({}, initialStorage);
  const fetchCalls = [];
  const docEl = createElement('html');
  const bodyEl = createElement('body');
  const rightPanel = Object.assign(createElement('main'), { clientWidth: 1000 });
  const previewTitleSpan = createElement('span');

  const documentMock = {
    documentElement: docEl,
    body: bodyEl,
    title: 'In Tem',
    getElementById: (id) => elements[id] || null,
    createElement: (tag) => createElement(tag),
    createDocumentFragment: () => createElement('fragment'),
    querySelector: (sel) => {
      if (sel === '.right-preview-panel') return rightPanel;
      if (sel === '.preview-title span') return previewTitleSpan;
      return null;
    },
    querySelectorAll: () => [],
    addEventListener: () => {}
  };

  const windowMock = {
    TEM: {},
    innerWidth: 1280,
    location: { protocol: 'http:', hostname: 'localhost', origin: 'http://localhost:3000', pathname: '/', search: '', hash: '' },
    navigator: { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0.0.0', maxTouchPoints: 0 },
    addEventListener: () => {},
    removeEventListener: () => {},
    print: () => {}
  };

  const ctx = {
    window: windowMock,
    document: documentMock,
    location: windowMock.location,
    navigator: windowMock.navigator,
    localStorage: {
      getItem: (k) => (k in storage ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v); }
    },
    fetch: (url, opts) => {
      fetchCalls.push({ url, opts });
      return Promise.resolve({ json: () => Promise.resolve({ success: true }) });
    },
    getComputedStyle: () => ({ getPropertyValue: () => '0.85' }),
    URLSearchParams,
    setTimeout: () => 0,
    clearTimeout: () => {}
  };
  ctx.window.document = documentMock;
  ctx.window.localStorage = ctx.localStorage;

  vm.createContext(ctx);
  vm.runInContext(dataJs, ctx);
  appModuleFiles.forEach(code => vm.runInContext(code, ctx));
  return { ctx, elements, storage, fetchCalls };
}

// 3. Test luồng chọn nhanh & tách danh sách độc lập cho 3 loại hàng
const { elements, storage, fetchCalls } = bootAppWithStorage();
const expectedModelsCount = require('vm').runInNewContext(dataJs + '\nwindow.TEM.plasticBox.models.length;', { window: {} });

// Chuyển sang tab In Ghép Nhiều Loại
elements['tab-mixed'].click();

// Mặc định ở Hũ thủy tinh: phải có 2 hũ (75ml, 200ml)
assert.strictEqual(elements['mixed-items-container'].children.length, 2, 'Hũ thủy tinh mặc định phải có 2 mục ghép');
assert.ok(elements['mixed-items-container'].children[0].children[0].innerHTML.includes('Hũ 75 ml'));

// Chuyển sang Chai / Hộp nhựa
elements['cat-plastic-box'].click();
assert.strictEqual(elements['mixed-items-container'].children.length, 0, 'Hộp nhựa mới chuyển sang phải có danh sách ghép trống (không dùng chung với Hũ thủy tinh!)');
assert.ok(elements['stage'].innerHTML.includes('Chưa có tem nào cần in'), 'Preview Hộp nhựa khi chưa thêm mục ghép phải trống (không render nhầm tem hũ)');

// Kiểm tra #mix-plastic-model-chips đã được tạo đủ số lượng mẫu
const mixChips = elements['mix-plastic-model-chips'].children;
assert.strictEqual(mixChips.length, expectedModelsCount, `mix-plastic-model-chips phải có đủ ${expectedModelsCount} mẫu hộp nhựa`);
assert.ok(mixChips.some(c => c.innerHTML.includes('HM.100') && c.innerHTML.includes('220 × 70 mm')), 'Chip phải hiển thị mã và kích thước');

// Click chọn nhanh HM.100 (có pack = 28) và LH.151 (có pack = 30)
const lh151Chip = mixChips.find(c => c.innerHTML.includes('LH.151'));
assert.ok(lh151Chip, 'Phải có chip LH.151');
lh151Chip.click();
assert.strictEqual(elements['mix-plastic-code'].value, 'LH.151', 'Click chip phải điền đúng Mã sản phẩm');
assert.strictEqual(elements['mix-plastic-size'].value, '160 x 75 mm', 'Click chip phải điền đúng Kích thước');
assert.strictEqual(elements['mix-plastic-packing'].value, '30', 'Click chip có pack riêng (LH.151 -> 30) phải cập nhật quy cách');
assert.strictEqual(
  elements['mix-plastic-model-chips'].children.find(c => c.innerHTML.includes('LH.151')).getAttribute('aria-pressed'),
  'true',
  'Chip LH.151 phải được đánh dấu đang chọn'
);

// Thêm LH.151 (3 tem) vào danh sách ghép Hộp nhựa
elements['mix-plastic-count'].value = '3';
elements['btn-add-plastic-to-sheet'].click();
assert.strictEqual(elements['mixed-items-container'].children.length, 1, 'Danh sách Hộp nhựa phải có đúng 1 mục');
assert.ok(elements['mixed-items-container'].children[0].children[0].innerHTML.includes('Hộp LH.151'), 'Mục ghép phải là Hộp LH.151');
assert.strictEqual(elements['stage'].children.length, 3, 'Tem cuộn Hộp nhựa ghép phải render 3 card xem trước');
assert.ok(elements['stage'].children[0].innerHTML.includes('LH.151'), 'Tem cuộn xem trước phải hiển thị mã LH.151');

// Chuyển sang Phiếu kiện chành: danh sách ghép phải TRỐNG (không dính Hũ hay Hộp nhựa)
elements['cat-shipping-label'].click();
assert.strictEqual(elements['mixed-items-container'].children.length, 0, 'Phiếu kiện chành phải có danh sách ghép riêng (trống ban đầu)');

// Thêm 1 đơn kiện vào danh sách Phiếu kiện chành
elements['mix-ship-hd'].value = '99123';
elements['mix-ship-count'].value = '2';
elements['btn-add-ship-to-sheet'].click();
assert.strictEqual(elements['mixed-items-container'].children.length, 1, 'Phiếu kiện chành phải có đúng 1 đơn');
assert.ok(elements['mixed-items-container'].children[0].children[0].innerHTML.includes('99123'));

// Quay lại Hộp nhựa và gửi in tem cuộn -> payload.mixedItems CHỈ được chứa Hộp nhựa (LH.151), không lẫn Hũ hay Phiếu kiện
elements['cat-plastic-box'].click();
elements['btn-printer-xprinter'].click();
elements['print-btn'].click();
const printCall = fetchCalls.find(c => c.url.includes('/api/print-job'));
assert.ok(printCall, 'Phải gọi /api/print-job khi in tem cuộn');
const sentPayload = JSON.parse(printCall.opts.body);
assert.strictEqual(sentPayload.mixedItems.length, 1, 'Payload in tem cuộn Hộp nhựa chỉ được chứa 1 mục Hộp nhựa');
assert.strictEqual(sentPayload.mixedItems[0].type, 'plastic-box');
assert.strictEqual(sentPayload.mixedItems[0].code, 'LH.151');
assert.strictEqual(sentPayload.mixedLists, undefined, 'Payload không cần gửi mixedLists dư thừa');

// Bấm "Xóa danh sách" ở Hộp nhựa -> chỉ xóa Hộp nhựa, Hũ thủy tinh & Phiếu kiện vẫn còn nguyên!
elements['btn-clear-mixed'].click();
assert.strictEqual(elements['mixed-items-container'].children.length, 0, 'Hộp nhựa phải trống sau khi Xóa danh sách');

elements['cat-glass-jar'].click();
assert.strictEqual(elements['mixed-items-container'].children.length, 2, 'Hũ thủy tinh vẫn phải giữ nguyên 2 mục');

elements['cat-shipping-label'].click();
assert.strictEqual(elements['mixed-items-container'].children.length, 1, 'Phiếu kiện chành vẫn phải giữ nguyên 1 mục');
console.log('✓ Mixed list isolation across all 3 categories passed');

// 4. Test di trú dữ liệu localStorage phiên bản cũ (mixedItems gộp chung)
const legacySaved = {
  category: 'plastic-box',
  mode: 'mixed',
  printer: 'xprinter',
  mixedItems: [
    { capacity: '75', packing: '162', count: 1 },
    { type: 'plastic-box', code: 'HM.100', size: '220 × 70 mm', packing: '28', count: 4 },
    { type: 'shipping-label', orderCode: '55555', receiverName: 'Anh A', receiverAddress: 'Long An', count: 2, parcelCount: 2 }
  ]
};
const migrated = bootAppWithStorage({
  warehouse_label_state_v3: JSON.stringify(legacySaved)
});
assert.strictEqual(migrated.elements['mixed-items-container'].children.length, 1, 'Sau migration ở tab Hộp nhựa chỉ hiển thị 1 mục Hộp nhựa');
assert.ok(migrated.elements['mixed-items-container'].children[0].children[0].innerHTML.includes('HM.100'));

migrated.elements['cat-glass-jar'].click();
assert.strictEqual(migrated.elements['mixed-items-container'].children.length, 1, 'Sau migration ở tab Hũ thủy tinh chỉ hiển thị 1 mục Hũ 75ml');

migrated.elements['cat-shipping-label'].click();
assert.strictEqual(migrated.elements['mixed-items-container'].children.length, 1, 'Sau migration ở tab Phiếu kiện chỉ hiển thị 1 mục HĐ 55555');
console.log('✓ Legacy localStorage migration test passed');

console.log('--- ALL MIXED ISOLATION & PLASTIC QUICK-SELECT TESTS PASSED ---');
