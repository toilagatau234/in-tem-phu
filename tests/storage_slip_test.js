const fs = require('fs');
const vm = require('vm');

console.log('--- RUNNING STORAGE SLIP VERIFICATION TESTS ---');

// 1. Check server.js logic
const serverCode = fs.readFileSync('server.js', 'utf-8');
const sandbox = {
  escapeHtmlStr: s => s,
  formatPhoneServer: p => p,
  parseInt: parseInt
};
vm.createContext(sandbox);

const fnMatch = serverCode.match(/function buildShippingParcelServerHTML[\s\S]*?return `[\s\S]*?`;\s*}/);
if (!fnMatch) throw new Error('Could not extract buildShippingParcelServerHTML from server.js');
vm.runInContext(fnMatch[0], sandbox);

// Test storage label
const htmlStorage = sandbox.buildShippingParcelServerHTML({
  shippingOrderCode: '33922',
  shippingSenderName: 'DTL',
  shippingSenderPhone: '0858105272',
  shippingReceiverName: 'Chị Uyên Vy',
  shippingReceiverPhone: '0933151486',
  shippingReceiverAddress: 'Thủ Dầu Một',
  border: 'solid'
}, 0, 3, true, true);

if (!htmlStorage.includes('storage-label')) throw new Error('Missing storage-label class');
if (!htmlStorage.includes('📌 KẸP HÓA ĐƠN LƯU KHO')) throw new Error('Missing tag 📌 KẸP HÓA ĐƠN LƯU KHO');
if (!htmlStorage.includes('pl-storage-badge-mini')) throw new Error('Missing pl-storage-badge-mini');
if (!htmlStorage.includes('pl-header-row')) throw new Error('Missing pl-header-row');
console.log('✓ Server-side Storage Label HTML generation passed!');

// Test normal label
const htmlNormal = sandbox.buildShippingParcelServerHTML({
  shippingOrderCode: '33922',
  shippingSenderName: 'DTL',
  shippingSenderPhone: '0858105272',
  shippingReceiverName: 'Chị Uyên Vy',
  shippingReceiverPhone: '0933151486',
  shippingReceiverAddress: 'Thủ Dầu Một',
  border: 'solid'
}, 1, 3, false, true);

if (htmlNormal.includes('storage-label')) throw new Error('Normal label should NOT have storage-label class');
if (htmlNormal.includes('📌 KẸP HÓA ĐƠN LƯU KHO')) throw new Error('Normal label should NOT have storage tag');
if (!htmlNormal.includes('pl-count-of">/3</span>')) throw new Error('Normal label missing 1/3 count');
console.log('✓ Server-side Normal Label HTML generation passed!');

// 2. Check css/label.css and css/app.css
const labelCss = fs.readFileSync('css/label.css', 'utf-8');
if (!labelCss.includes('.pl-storage-tag')) throw new Error('css/label.css missing .pl-storage-tag');
if (!labelCss.includes('.pl-storage-badge-mini')) throw new Error('css/label.css missing .pl-storage-badge-mini');
if (!labelCss.includes('.pl-header-row')) throw new Error('css/label.css missing .pl-header-row');
console.log('✓ css/label.css has all required storage slip styles!');

const appCss = fs.readFileSync('css/app.css', 'utf-8');
if (!appCss.includes('.parcel-label.storage-label')) throw new Error('css/app.css missing storage-label screen style');
console.log('✓ css/app.css has screen highlight style for storage-label!');

// 3. Check js/app/preview.js & js/app/renderers.js
const previewJs = fs.readFileSync('js/app/preview.js', 'utf-8');
const renderersJs = fs.readFileSync('js/app/renderers.js', 'utf-8');
if (!previewJs.includes('hasStorageLabel = (state.shippingIncludeStorage !== false)')) {
  throw new Error('js/app/preview.js renderPreviewSheets missing hasStorageLabel logic');
}
if (!previewJs.includes('gồm 1 phiếu kẹp HĐ')) {
  throw new Error('js/app/preview.js missing preview badge description for storage slip');
}
if (!renderersJs.includes('📌 KẸP HÓA ĐƠN LƯU KHO')) {
  throw new Error('js/app/renderers.js missing storage tag on label');
}
console.log('✓ js/app/preview.js & renderers.js preview and numbering sync verified!');

console.log('--- ALL STORAGE SLIP VERIFICATION TESTS PASSED ---');
