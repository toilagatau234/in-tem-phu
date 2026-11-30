/* ==========================================================================
   data.js — Dữ liệu mẫu tem phụ chuẩn theo mẫu đã duyệt pháp lý.
   1. Hũ thuỷ tinh (Đã đóng băng theo AGENTS.md)
   2. Hộp nhựa GPPS (Phương án 2: Chuẩn pháp lý sản xuất & phân phối)
   ========================================================================== */

window.TEM = window.TEM || {};

window.TEM.glassJar = {
  id: 'glass-jar',
  name: 'Hũ thuỷ tinh',
  title: 'HŨ THUỶ TINH',
  material: 'Thủy tinh 100%.',
  capacityLabel: 'dung tích:',
  hdsd: 'Sử dụng chứa đựng thực phẩm.',
  storage: 'Nơi sạch sẽ, khô ráo thoáng mát.',
  warning: 'Hàng thủy tinh dễ vỡ, nên nhẹ tay.',
  origin: 'Trung Quốc',
  importer: 'CÔNG TY TNHH MTV ĐẠI TÀI LỢI',
  impAddress: '716 Nguyễn Huệ, Phường Mỹ Trà, Tỉnh Đồng Tháp.',
  cbNumber: '04/ĐTL/2026',
  packUnit: 'hũ/thùng',
  capacities: ['25 ml', '30 ml', '50 ml', '70 ml', '75 ml', '80 ml', '85 ml', '100 ml', '150 ml', '180 ml', '200 ml', '250 ml', '280 ml', '300 ml', "350 ml", '380 ml', '400 ml', '500 ml', '580 ml', '750 ml', '1000 ml', '1500 ml', '2000 ml', '3000 ml',],
  countPresets: [10, 20, 30, 50, 100]
};

window.TEM.plasticBox = {
  id: 'plastic-box',
  name: 'Chai / Hộp nhựa',
  title: 'HỘP NHỰA GPPS',
  material: '100% Nhựa thực phẩm GPPS.',
  hdsd: 'Dùng để chứa đựng thực phẩm.',
  storage: 'Nơi khô ráo, thoáng mát, nhiệt độ phòng.',
  origin: 'Việt Nam',
  mfgShortAddress: 'Ấp 1, Xã Tân Vĩnh Lộc.',
  manufacturer: 'CTY TNHH SẢN XUẤT - THƯƠNG MẠI<br>&nbsp; GIA CÔNG ÉP NHỰA NHẬT VƯƠNG',
  mfgAddress: 'A4/1/3 Ấp 1, Xã Tân Vĩnh Lộc, TP. Hồ Chí Minh.',
  distributor: 'CÔNG TY TNHH MTV ĐẠI TÀI LỢI',
  distAddress: '716 Nguyễn Huệ, P. Mỹ Trà, Tỉnh Đồng Tháp.',
  models: [
    { code: 'HM.100', size: '220 × 70 mm', pack: 28 },
    { code: 'HM.50', size: '190 × 65 mm' },
    { code: 'V.138', size: '140 × 153 × 60 mm' },
    { code: 'V.140', size: '150 × 160 × 60 mm' },
    { code: 'T.1688', size: '200 × 73 mm' },
    { code: 'NO.228', size: '193 × 76 mm' },
    { code: 'T.168', size: '220 × 70 mm' },
    { code: 'T.306', size: '203 × 72 mm' },
    { code: 'V.128', size: '78 × 95 × 38 mm' },
    { code: 'T.100', size: '160 × 70 mm' },
    { code: 'HM.160', size: '220 × 70 mm' },
    { code: 'DL.50', size: '160 × 65 mm' },
    { code: 'V.130', size: '140 x 130 × 55 mm' },
    { code: 'DL.100', size: '200 x 75 mm' },
    { code: 'C.0184', size: '145 x 130 x 50 mm'},
    { code: 'LH.151', size: '160 x 75 mm', pack: 30 },
    { code: 'VT.610', size: '160 x 75 mm', pack: 30 },
  ],
  packUnits: ['hộp/cây', 'cây/kiện'],
  bundlePresets: [2, 3, 4, 5, 6],
  packPresets: [15, 20, 24, 28, 30, 32, 35, 48, 80, 100],
  countPresets: [10, 20, 30, 50, 100]
};

window.TEM.shippingLabel = {
  id: 'shipping-label',
  name: 'Phiếu kiện chành',
  title: 'PHIẾU GỬI KIỆN HÀNG',
  defaultSender: {
    name: 'DTL',
    phone: '0858105272'
  },
  sampleReceiver: {
    orderCode: '33922',
    name: 'Chị Uyên Vy - Thủ Dầu Một',
    phone: '0933151486',
    address: 'Phường Thủ Dầu Một',
    parcelCount: '3',
    note: ''
  },
  densityPresets: [
    ['5', '5 thẻ (Khổ lớn)'],
    ['6', '6 thẻ'],
    ['7', '7 thẻ'],
    ['8', '8 thẻ (Chuẩn mỏng)'],
    ['9', '9 thẻ'],
    ['10', '10 thẻ (Tiết kiệm)']
  ],
  countPresets: [1, 2, 3, 4, 5, 6, 8, 10]
};
