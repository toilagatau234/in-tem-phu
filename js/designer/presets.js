/* ==========================================================================
   presets.js — Danh mục kích thước tem, bộ Icon kho vận SVG offline,
   và 6 mẫu khởi tạo (Starter Templates) có thể thiết kế lại & lưu bất kỳ lúc nào.
   ========================================================================== */

(function (global) {
  'use strict';

  const DesignerPresets = {};

  /* ========================================================================
     1. DANH MỤC KÍCH THƯỚC TEM (mm)
     ======================================================================== */
  DesignerPresets.SIZE_GROUPS = [
    {
      group: 'Tem cuộn nhiệt nhỏ (Xprinter / iPOS)',
      items: [
        { id: '58x40', name: '58 × 40 mm', desc: 'Chuẩn kho hiện tại', w: 58, h: 40, corner: 1.5 },
        { id: '50x30', name: '50 × 30 mm', desc: 'Tem sản phẩm / giá', w: 50, h: 30, corner: 1.5 },
        { id: '40x30', name: '40 × 30 mm', desc: 'Tem phụ nhỏ', w: 40, h: 30, corner: 1.5 },
        { id: '35x22', name: '35 × 22 mm', desc: 'Tem mã vạch mini', w: 35, h: 22, corner: 1 }
      ]
    },
    {
      group: 'Tem cuộn nhiệt lớn (Tối đa 80mm)',
      items: [
        { id: '75x50', name: '75 × 50 mm', desc: 'Tem hộp trung', w: 75, h: 50, corner: 2 },
        { id: '80x50', name: '80 × 50 mm', desc: 'Tem cảnh báo / phiếu gọn', w: 80, h: 50, corner: 2 },
        { id: '80x60', name: '80 × 60 mm', desc: 'Phiếu kiện chành xe 80mm', w: 80, h: 60, corner: 2 },
        { id: '80x80', name: '80 × 80 mm', desc: 'Nhãn vuông lớn (tối đa 80mm)', w: 80, h: 80, corner: 2 }
      ]
    },
    {
      group: 'Dải ngang giấy A4 & Hình đặc biệt',
      items: [
        { id: '196x40', name: '196 × 40 mm', desc: 'Phiếu kiện dải A4', w: 196, h: 40, corner: 0 },
        { id: '196x50', name: '196 × 50 mm', desc: 'Phiếu kiện A4 lớn', w: 196, h: 50, corner: 0 },
        { id: '50x50', name: '50 × 50 mm', desc: 'Tem vuông QR', w: 50, h: 50, corner: 2 },
        { id: '45x45-round', name: 'Ø 45 mm (Tròn)', desc: 'Tem dán nắp hũ', w: 45, h: 45, corner: 22.5, shape: 'circle' }
      ]
    }
  ];

  /* ========================================================================
     2. KHO BIỂU TƯỢNG KHO VẬN & SẢN PHẨM (SVG OFFLINE 100%)
     ======================================================================== */
  DesignerPresets.ICONS = [
    {
      id: 'fragile',
      name: 'Hàng dễ vỡ',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2h8l-1 8a4 4 0 0 1-6 0L8 2z"/><path d="M12 13v8M8 21h8"/><path d="M11 4l1.5 2.5L10.5 8l1.5 2"/></svg>'
    },
    {
      id: 'this-way-up',
      name: 'Hướng lên trên',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 16V4M4.5 7.5L8 4l3.5 3.5"/><path d="M16 16V4M12.5 7.5L16 4l3.5 3.5"/><path d="M4 20h16"/></svg>'
    },
    {
      id: 'keep-dry',
      name: 'Tránh ẩm ướt',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13a9 9 0 0 1 18 0Z"/><path d="M12 13v6a2 2 0 0 1-4 0"/><path d="M7 4v2M12 2v2M17 4v2"/></svg>'
    },
    {
      id: 'no-stack',
      name: 'Không xếp chồng',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="13" width="12" height="7" rx="1"/><rect x="7" y="4" width="10" height="6" rx="1"/><path d="M4 4l16 16M20 4L4 20"/></svg>'
    },
    {
      id: 'warning',
      name: 'Cảnh báo',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>'
    },
    {
      id: 'food-safe',
      name: 'Thực phẩm',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3v6a3 3 0 0 0 6 0V3M8 3v18"/><path d="M15 3h4v7a2 2 0 0 1-2 2h0v9"/></svg>'
    },
    {
      id: 'recycle',
      name: 'Tái chế',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 19H4.8a1.8 1.8 0 0 1-1.6-2.7L7 9.5"/><path d="M11 4.5l1.1-2a1.8 1.8 0 0 1 3.1 0L19 9.5"/><path d="M19.2 19H12m2-2l-2 2 2 2"/><path d="M16.5 19h2.7a1.8 1.8 0 0 0 1.6-2.7l-1.3-2.3"/><path d="M6.5 11.5L7 9.5 5 10"/><path d="M17.2 8.5L19 9.5l.5-2"/></svg>'
    },
    {
      id: 'phone',
      name: 'Điện thoại',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>'
    },
    {
      id: 'pin',
      name: 'Địa chỉ',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>'
    },
    {
      id: 'truck',
      name: 'Giao hàng',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 4h14v11H1z"/><path d="M15 8h4l4 4v3h-8V8z"/><circle cx="6" cy="17.5" r="2.5"/><circle cx="18.5" cy="17.5" r="2.5"/></svg>'
    },
    {
      id: 'box',
      name: 'Kiện hàng',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>'
    },
    {
      id: 'check',
      name: 'Đạt chuẩn',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.3 2.3 4.8-5.3"/></svg>'
    }
  ];

  DesignerPresets.getIconSvg = function (iconId) {
    const found = DesignerPresets.ICONS.find(i => i.id === iconId);
    return found ? found.svg : DesignerPresets.ICONS[0].svg;
  };

  /* ========================================================================
     3. CÁC PHẦN TỬ MẶC ĐỊNH KHI KÉO THẢ HOẶC BẤM THÊM (CANVA TOOLBOX)
     ======================================================================== */
  DesignerPresets.TOOLBOX_ITEMS = [
    {
      type: 'text',
      label: 'Văn bản',
      desc: 'Tiêu đề, mô tả, nội dung',
      icon: 'T',
      defaults: {
        w: 36, h: 7,
        text: 'Nội dung văn bản',
        fontFamily: 'Times New Roman',
        fontSize: 9,
        bold: false,
        italic: false,
        underline: false,
        uppercase: false,
        align: 'left',
        valign: 'top',
        lineHeight: 1.25,
        letterSpacing: 0,
        color: '#000000',
        bgColor: 'transparent',
        inverted: false,
        paddingMm: 0.4,
        borderWidth: 0,
        borderRadius: 0
      }
    },
    {
      type: 'split',
      label: 'Dòng 2 vế',
      desc: 'Trái — Phải thẳng hàng',
      icon: '⇄',
      defaults: {
        w: 52, h: 4.5,
        leftText: 'Quy cách: 162 hũ/thùng',
        rightText: 'dung tích: 500 ml',
        fontFamily: 'Times New Roman',
        fontSize: 7,
        bold: true,
        italic: false,
        color: '#000000',
        lineHeight: 1.2
      }
    },
    {
      type: 'line',
      label: 'Đường kẻ',
      desc: 'Ngăn cách ngang / dọc',
      icon: '─',
      defaults: {
        w: 44, h: 1,
        orientation: 'horizontal',
        strokeWidth: 0.35,
        lineStyle: 'solid',
        color: '#000000'
      }
    },
    {
      type: 'rect',
      label: 'Khung / Hộp',
      desc: 'Viền bao, nền nhấn',
      icon: '▢',
      defaults: {
        w: 28, h: 16,
        borderWidth: 0.4,
        borderStyle: 'solid',
        borderColor: '#000000',
        fillColor: 'transparent',
        borderRadius: 1
      }
    },
    {
      type: 'circle',
      label: 'Hình tròn',
      desc: 'Khung dấu mộc, nhãn tròn',
      icon: '◯',
      defaults: {
        w: 16, h: 16,
        borderWidth: 0.4,
        borderStyle: 'solid',
        borderColor: '#000000',
        fillColor: 'transparent'
      }
    },
    {
      type: 'table',
      label: 'Bảng ô',
      desc: 'Lưới nhiều hàng & cột',
      icon: '▦',
      defaults: {
        w: 50, h: 20,
        rows: 3,
        cols: 2,
        borderWidth: 0.3,
        fontFamily: 'Segoe UI',
        fontSize: 7.5,
        color: '#000000',
        cells: [
          ['Tiêu đề 1', 'Tiêu đề 2'],
          ['Thông số A', 'Giá trị A'],
          ['Thông số B', 'Giá trị B']
        ]
      }
    },
    {
      type: 'barcode',
      label: 'Mã vạch',
      desc: 'Code 128 / EAN-13',
      icon: '║║',
      defaults: {
        w: 36, h: 13,
        value: 'DTL-500ML',
        format: 'CODE128',
        showText: true
      }
    },
    {
      type: 'qr',
      label: 'Mã QR',
      desc: 'Link, SĐT, truy xuất',
      icon: '⊞',
      defaults: {
        w: 18, h: 18,
        value: 'CÔNG TY TNHH MTV ĐẠI TÀI LỢI - 0858 105 272',
        ecLevel: 'M'
      }
    },
    {
      type: 'icon',
      label: 'Biểu tượng',
      desc: 'Dễ vỡ, tránh ẩm, giao hàng',
      icon: '★',
      defaults: {
        w: 10, h: 10,
        iconId: 'fragile',
        color: '#000000'
      }
    },
    {
      type: 'image',
      label: 'Hình ảnh',
      desc: 'Logo + lọc đen trắng',
      icon: '🖼',
      defaults: {
        w: 18, h: 14,
        src: '',
        fit: 'contain',
        monochrome: true,
        threshold: 140
      }
    }
  ];

  /* ========================================================================
     4. 6 MẪU KHỞI TẠO CHUẨN (CÓ THỂ THIẾT KẾ LẠI & LƯU BẤT KỲ LÚC NÀO)
     ======================================================================== */
  DesignerPresets.STARTER_TEMPLATES = [
    {
      id: 'starter-glass-jar',
      starterId: 'starter-glass-jar',
      isStarter: true,
      name: 'Tem phụ Hũ thuỷ tinh',
      category: 'Tem phụ pháp lý',
      description: 'Khổ 58×40mm chuẩn kho Đại Tài Lợi, dùng biến {{dung_tich}}, {{quy_cach}}',
      widthMm: 58,
      heightMm: 40,
      cornerRadiusMm: 1.5,
      shape: 'rect',
      safeMarginMm: 1.5,
      background: '#ffffff',
      variables: {
        dung_tich: '500 ml',
        quy_cach: '162 hũ/thùng',
        so_cb: '04/ĐTL/2026'
      },
      indexConfig: {
        enabled: true,
        categoryLabel: 'Hũ thuỷ tinh (Tùy chỉnh)',
        targetPrinter: 'roll'
      },
      elements: [
        {
          id: 'gj-title', type: 'text', name: 'Tiêu đề sản phẩm',
          x: 2, y: 1.4, w: 54, h: 4.2, rotation: 0, locked: false, visible: true,
          text: 'HŨ THUỶ TINH', fontFamily: 'Times New Roman', fontSize: 8.5,
          bold: true, italic: false, underline: false, uppercase: true,
          align: 'center', valign: 'middle', lineHeight: 1.15, letterSpacing: 0.2,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        },
        {
          id: 'gj-mat', type: 'text', name: 'Thành phần',
          x: 2.2, y: 5.8, w: 53.6, h: 3.3, rotation: 0, locked: false, visible: true,
          text: 'Thành phần: Thủy tinh 100%.', fontFamily: 'Times New Roman', fontSize: 6.5,
          bold: false, italic: false, underline: false, uppercase: false,
          align: 'left', valign: 'top', lineHeight: 1.2, letterSpacing: 0,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        },
        {
          id: 'gj-pack', type: 'split', name: 'Quy cách & Dung tích',
          x: 2.2, y: 9.1, w: 53.6, h: 3.4, rotation: 0, locked: false, visible: true,
          leftText: 'Quy cách đóng gói: {{quy_cach}}',
          rightText: 'dung tích: {{dung_tich}}',
          fontFamily: 'Times New Roman', fontSize: 6.5, bold: true, italic: false, color: '#000000', lineHeight: 1.2
        },
        {
          id: 'gj-legal', type: 'text', name: 'Thông tin pháp lý cố định',
          x: 2.2, y: 12.6, w: 53.6, h: 25.8, rotation: 0, locked: false, visible: true,
          text: 'Hướng dẫn sử dụng: Sử dụng chứa đựng thực phẩm.\nHướng dẫn bảo quản: Nơi sạch sẽ, khô ráo thoáng mát.\nThông tin, cảnh báo: Hàng thủy tinh dễ vỡ, nên nhẹ tay.\n- Xuất xứ: Trung Quốc\n- Nhập khẩu và phân phối bởi: CÔNG TY TNHH MTV ĐẠI TÀI LỢI\nĐịa chỉ: 716 Nguyễn Huệ, Phường Mỹ Trà, Tỉnh Đồng Tháp.\nSố tự công bố: {{so_cb}}',
          fontFamily: 'Times New Roman', fontSize: 6.4,
          bold: false, italic: false, underline: false, uppercase: false,
          align: 'left', valign: 'top', lineHeight: 1.22, letterSpacing: 0,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        }
      ]
    },
    {
      id: 'starter-plastic-box',
      starterId: 'starter-plastic-box',
      isStarter: true,
      name: 'Tem Hộp nhựa GPPS',
      category: 'Tem phụ pháp lý',
      description: 'Khổ 58×40mm theo mẫu pháp lý hộp nhựa GPPS (Mã SP, Kích thước, Quy cách)',
      widthMm: 58,
      heightMm: 40,
      cornerRadiusMm: 1.5,
      shape: 'rect',
      safeMarginMm: 1.5,
      background: '#ffffff',
      variables: {
        ma_sp: 'HM.100',
        kich_thuoc: 'Ø220 × 70 mm',
        quy_cach: '28 hộp/cây'
      },
      indexConfig: {
        enabled: false,
        categoryLabel: 'Hộp nhựa GPPS (Tùy chỉnh)',
        targetPrinter: 'roll'
      },
      elements: [
        {
          id: 'pb-title', type: 'text', name: 'Tiêu đề',
          x: 2, y: 1.2, w: 54, h: 4, rotation: 0, locked: false, visible: true,
          text: 'HỘP NHỰA GPPS', fontFamily: 'Times New Roman', fontSize: 8.5,
          bold: true, italic: false, underline: false, uppercase: true,
          align: 'center', valign: 'middle', lineHeight: 1.15, letterSpacing: 0.2,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        },
        {
          id: 'pb-mat', type: 'text', name: 'Thành phần',
          x: 2.2, y: 5.4, w: 53.6, h: 3.1, rotation: 0, locked: false, visible: true,
          text: 'Thành phần: 100% Nhựa thực phẩm GPPS.', fontFamily: 'Times New Roman', fontSize: 6.3,
          bold: false, italic: false, underline: false, uppercase: false,
          align: 'left', valign: 'top', lineHeight: 1.18, letterSpacing: 0,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        },
        {
          id: 'pb-code', type: 'split', name: 'Mã SP & Kích thước',
          x: 2.2, y: 8.5, w: 53.6, h: 3.2, rotation: 0, locked: false, visible: true,
          leftText: 'Mã SP: {{ma_sp}}',
          rightText: 'Kích thước: {{kich_thuoc}}',
          fontFamily: 'Times New Roman', fontSize: 6.3, bold: true, italic: false, color: '#000000', lineHeight: 1.18
        },
        {
          id: 'pb-body', type: 'text', name: 'Nội dung pháp lý',
          x: 2.2, y: 11.7, w: 53.6, h: 27, rotation: 0, locked: false, visible: true,
          text: 'Quy cách: {{quy_cach}}\nCông dụng: Dùng để chứa đựng thực phẩm.\nBảo quản: Nơi khô ráo, thoáng mát, nhiệt độ phòng.\n- Xuất xứ: Việt Nam | ĐC SX: Ấp 1, Xã Tân Vĩnh Lộc.\n- Sản xuất: CTY TNHH SX-TM GIA CÔNG ÉP NHỰA NHẬT VƯƠNG\nĐịa chỉ: A4/1/3 Ấp 1, Xã Tân Vĩnh Lộc, TP. Hồ Chí Minh.\n- Phân phối: CÔNG TY TNHH MTV ĐẠI TÀI LỢI\nĐịa chỉ: 716 Nguyễn Huệ, P. Mỹ Trà, Tỉnh Đồng Tháp.',
          fontFamily: 'Times New Roman', fontSize: 6.1,
          bold: false, italic: false, underline: false, uppercase: false,
          align: 'left', valign: 'top', lineHeight: 1.2, letterSpacing: 0,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        }
      ]
    },
    {
      id: 'starter-barcode-price',
      starterId: 'starter-barcode-price',
      isStarter: true,
      name: 'Tem Sản phẩm & Mã vạch',
      category: 'Bán lẻ & Kho',
      description: 'Khổ 50×30mm gồm Tên hàng, Mã vạch Code128, Mã SKU và Giá bán nổi bật',
      widthMm: 50,
      heightMm: 30,
      cornerRadiusMm: 1.5,
      shape: 'rect',
      safeMarginMm: 1.5,
      background: '#ffffff',
      variables: {
        ten_sp: 'HŨ THUỶ TINH NẮP THIẾC 500ML',
        ma_sku: 'DTL-HT500',
        gia_ban: '18.500 đ'
      },
      indexConfig: {
        enabled: false,
        categoryLabel: 'Tem mã vạch sản phẩm',
        targetPrinter: 'roll'
      },
      elements: [
        {
          id: 'bp-name', type: 'text', name: 'Tên sản phẩm',
          x: 2, y: 1.6, w: 46, h: 6.5, rotation: 0, locked: false, visible: true,
          text: '{{ten_sp}}', fontFamily: 'Segoe UI', fontSize: 7.5,
          bold: true, italic: false, underline: false, uppercase: true,
          align: 'center', valign: 'middle', lineHeight: 1.15, letterSpacing: 0,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        },
        {
          id: 'bp-line', type: 'line', name: 'Đường kẻ',
          x: 2.5, y: 8.6, w: 45, h: 0.6, rotation: 0, locked: false, visible: true,
          orientation: 'horizontal', strokeWidth: 0.3, lineStyle: 'solid', color: '#000000'
        },
        {
          id: 'bp-bar', type: 'barcode', name: 'Mã vạch Code 128',
          x: 4, y: 9.8, w: 42, h: 12.2, rotation: 0, locked: false, visible: true,
          value: '{{ma_sku}}', format: 'CODE128', showText: true
        },
        {
          id: 'bp-price', type: 'split', name: 'Giá bán & Đơn vị',
          x: 2.5, y: 23.2, w: 45, h: 5, rotation: 0, locked: false, visible: true,
          leftText: 'KHO ĐẠI TÀI LỢI',
          rightText: 'GIÁ: {{gia_ban}}',
          fontFamily: 'Segoe UI', fontSize: 8.5, bold: true, italic: false, color: '#000000', lineHeight: 1.1
        }
      ]
    },
    {
      id: 'starter-shipping',
      starterId: 'starter-shipping',
      isStarter: true,
      name: 'Phiếu kiện chành xe 80×60',
      category: 'Vận chuyển',
      description: 'Bố cục 2 cột chuẩn khổ 80×60mm (kích thước tối đa của máy in tem)',
      widthMm: 80,
      heightMm: 60,
      cornerRadiusMm: 2,
      shape: 'rect',
      safeMarginMm: 2,
      background: '#ffffff',
      variables: {
        nguoi_nhan: 'Chị Uyên Vy',
        sdt_nhan: '0933 151 486',
        dia_chi: 'Phường Thủ Dầu Một, Bình Dương',
        ma_hd: 'HD: 33922',
        nguoi_gui: 'DTL • 0858 105 272'
      },
      indexConfig: {
        enabled: false,
        categoryLabel: 'Phiếu kiện chành 80×60',
        targetPrinter: 'roll'
      },
      elements: [
        {
          id: 'sh-frame', type: 'rect', name: 'Khung viền ngoài',
          x: 2, y: 2, w: 76, h: 56, rotation: 0, locked: false, visible: true,
          borderWidth: 0.45, borderStyle: 'solid', borderColor: '#000000', fillColor: 'transparent', borderRadius: 1.2
        },
        {
          id: 'sh-vdiv', type: 'line', name: 'Vách chia 2 cột',
          x: 51.5, y: 2, w: 1, h: 56, rotation: 0, locked: false, visible: true,
          orientation: 'vertical', strokeWidth: 0.4, lineStyle: 'solid', color: '#000000'
        },
        {
          id: 'sh-hleft', type: 'line', name: 'Kẻ ngang cột trái',
          x: 2, y: 30.5, w: 50, h: 0.8, rotation: 0, locked: false, visible: true,
          orientation: 'horizontal', strokeWidth: 0.45, lineStyle: 'solid', color: '#000000'
        },
        {
          id: 'sh-hright1', type: 'line', name: 'Kẻ ngang cột phải 1',
          x: 52, y: 21, w: 26, h: 0.8, rotation: 0, locked: false, visible: true,
          orientation: 'horizontal', strokeWidth: 0.35, lineStyle: 'solid', color: '#000000'
        },
        {
          id: 'sh-hright2', type: 'line', name: 'Kẻ ngang cột phải 2',
          x: 52, y: 39, w: 26, h: 0.8, rotation: 0, locked: false, visible: true,
          orientation: 'horizontal', strokeWidth: 0.35, lineStyle: 'solid', color: '#000000'
        },
        {
          id: 'sh-rec-lbl', type: 'text', name: 'Nhãn Người nhận',
          x: 3.5, y: 3.2, w: 46, h: 3.6, rotation: 0, locked: false, visible: true,
          text: 'NGƯỜI NHẬN', fontFamily: 'Segoe UI', fontSize: 6.5,
          bold: true, italic: false, underline: false, uppercase: true,
          align: 'left', valign: 'top', lineHeight: 1.1, letterSpacing: 0.4,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        },
        {
          id: 'sh-rec-name', type: 'text', name: 'Tên người nhận',
          x: 3.5, y: 7.5, w: 46.5, h: 10.5, rotation: 0, locked: false, visible: true,
          text: '{{nguoi_nhan}}', fontFamily: 'Segoe UI', fontSize: 11.5,
          bold: true, italic: false, underline: false, uppercase: false,
          align: 'left', valign: 'middle', lineHeight: 1.15, letterSpacing: 0,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        },
        {
          id: 'sh-rec-phone', type: 'text', name: 'SĐT nhận',
          x: 3.5, y: 19, w: 46.5, h: 9.5, rotation: 0, locked: false, visible: true,
          text: '{{sdt_nhan}}', fontFamily: 'Segoe UI', fontSize: 12,
          bold: true, italic: false, underline: false, uppercase: false,
          align: 'left', valign: 'middle', lineHeight: 1.1, letterSpacing: 0.3,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        },
        {
          id: 'sh-dest-badge', type: 'text', name: 'Huy hiệu GỬI VỀ',
          x: 3.5, y: 32.5, w: 16, h: 5, rotation: 0, locked: false, visible: true,
          text: 'GỬI VỀ', fontFamily: 'Segoe UI', fontSize: 7,
          bold: true, italic: false, underline: false, uppercase: true,
          align: 'center', valign: 'middle', lineHeight: 1, letterSpacing: 0.3,
          color: '#ffffff', bgColor: '#000000', inverted: true, paddingMm: 0.5, borderWidth: 0, borderRadius: 1
        },
        {
          id: 'sh-dest-addr', type: 'text', name: 'Địa chỉ giao nhận',
          x: 3.5, y: 38.5, w: 46.5, h: 18, rotation: 0, locked: false, visible: true,
          text: '{{dia_chi}}', fontFamily: 'Segoe UI', fontSize: 10.5,
          bold: true, italic: false, underline: false, uppercase: false,
          align: 'left', valign: 'top', lineHeight: 1.2, letterSpacing: 0,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        },
        {
          id: 'sh-count-lbl', type: 'text', name: 'Nhãn Kiện',
          x: 53, y: 3.2, w: 24, h: 3.6, rotation: 0, locked: false, visible: true,
          text: 'SỐ KIỆN', fontFamily: 'Segoe UI', fontSize: 6.5,
          bold: true, italic: false, underline: false, uppercase: true,
          align: 'center', valign: 'top', lineHeight: 1.1, letterSpacing: 0.4,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        },
        {
          id: 'sh-count-val', type: 'text', name: 'Giá trị Kiện',
          x: 52.8, y: 8, w: 24.4, h: 11, rotation: 0, locked: false, visible: true,
          text: '{{stt}}/{{tong_so}} KIỆN', fontFamily: 'Segoe UI', fontSize: 11,
          bold: true, italic: false, underline: false, uppercase: true,
          align: 'center', valign: 'middle', lineHeight: 1.1, letterSpacing: 0,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        },
        {
          id: 'sh-hd', type: 'text', name: 'Hóa đơn',
          x: 53, y: 22.5, w: 24, h: 15, rotation: 0, locked: false, visible: true,
          text: 'HÓA ĐƠN\n{{ma_hd}}', fontFamily: 'Segoe UI', fontSize: 9,
          bold: true, italic: false, underline: false, uppercase: false,
          align: 'center', valign: 'middle', lineHeight: 1.35, letterSpacing: 0,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        },
        {
          id: 'sh-sender', type: 'text', name: 'Người gửi',
          x: 53, y: 40.5, w: 24, h: 16, rotation: 0, locked: false, visible: true,
          text: 'NGƯỜI GỬI\n{{nguoi_gui}}', fontFamily: 'Segoe UI', fontSize: 8,
          bold: true, italic: false, underline: false, uppercase: false,
          align: 'center', valign: 'middle', lineHeight: 1.35, letterSpacing: 0,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        }
      ]
    },
    {
      id: 'starter-qr-info',
      starterId: 'starter-qr-info',
      isStarter: true,
      name: 'Tem QR Thông tin / Liên hệ',
      category: 'QR & Truy xuất',
      description: 'Tem vuông 50×50mm gồm mã QR sắc nét, tên công ty và số Zalo đặt hàng',
      widthMm: 50,
      heightMm: 50,
      cornerRadiusMm: 2,
      shape: 'rect',
      safeMarginMm: 2,
      background: '#ffffff',
      variables: {
        qr_noi_dung: 'https://zalo.me/0858105272',
        hotline: '0858 105 272'
      },
      indexConfig: {
        enabled: false,
        categoryLabel: 'Tem QR Liên hệ',
        targetPrinter: 'roll'
      },
      elements: [
        {
          id: 'qr-border', type: 'rect', name: 'Khung viền',
          x: 2, y: 2, w: 46, h: 46, rotation: 0, locked: false, visible: true,
          borderWidth: 0.4, borderStyle: 'solid', borderColor: '#000000', fillColor: 'transparent', borderRadius: 2
        },
        {
          id: 'qr-head', type: 'text', name: 'Tiêu đề',
          x: 4, y: 3.5, w: 42, h: 5.5, rotation: 0, locked: false, visible: true,
          text: 'CÔNG TY ĐẠI TÀI LỢI', fontFamily: 'Segoe UI', fontSize: 8.5,
          bold: true, italic: false, underline: false, uppercase: true,
          align: 'center', valign: 'middle', lineHeight: 1.1, letterSpacing: 0.2,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        },
        {
          id: 'qr-code', type: 'qr', name: 'Mã QR',
          x: 11.5, y: 9.8, w: 27, h: 27, rotation: 0, locked: false, visible: true,
          value: '{{qr_noi_dung}}', ecLevel: 'M'
        },
        {
          id: 'qr-foot', type: 'text', name: 'Hướng dẫn quét',
          x: 4, y: 37.8, w: 42, h: 8.5, rotation: 0, locked: false, visible: true,
          text: 'Quét mã Zalo đặt hàng nhanh\nHotline: {{hotline}}', fontFamily: 'Segoe UI', fontSize: 7.2,
          bold: true, italic: false, underline: false, uppercase: false,
          align: 'center', valign: 'middle', lineHeight: 1.3, letterSpacing: 0,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        }
      ]
    },
    {
      id: 'starter-fragile',
      starterId: 'starter-fragile',
      isStarter: true,
      name: 'Tem Cảnh báo Hàng dễ vỡ',
      category: 'Cảnh báo kho',
      description: 'Khổ 80×50mm chữ lớn kèm biểu tượng ly vỡ & hướng lên trên',
      widthMm: 80,
      heightMm: 50,
      cornerRadiusMm: 2,
      shape: 'rect',
      safeMarginMm: 2,
      background: '#ffffff',
      variables: {
        ghi_chu: 'XIN NHẸ TAY • KHÔNG XẾP CHỒNG'
      },
      indexConfig: {
        enabled: false,
        categoryLabel: 'Tem cảnh báo dễ vỡ',
        targetPrinter: 'roll'
      },
      elements: [
        {
          id: 'fr-box', type: 'rect', name: 'Khung dày',
          x: 2, y: 2, w: 76, h: 46, rotation: 0, locked: false, visible: true,
          borderWidth: 0.8, borderStyle: 'solid', borderColor: '#000000', fillColor: 'transparent', borderRadius: 2
        },
        {
          id: 'fr-ico1', type: 'icon', name: 'Biểu tượng ly vỡ',
          x: 6, y: 6.5, w: 15, h: 15, rotation: 0, locked: false, visible: true,
          iconId: 'fragile', color: '#000000'
        },
        {
          id: 'fr-ico2', type: 'icon', name: 'Biểu tượng hướng lên',
          x: 59, y: 6.5, w: 15, h: 15, rotation: 0, locked: false, visible: true,
          iconId: 'this-way-up', color: '#000000'
        },
        {
          id: 'fr-title', type: 'text', name: 'Tiêu đề lớn',
          x: 21, y: 6.5, w: 38, h: 16, rotation: 0, locked: false, visible: true,
          text: 'HÀNG\nDỄ VỠ', fontFamily: 'Segoe UI', fontSize: 16,
          bold: true, italic: false, underline: false, uppercase: true,
          align: 'center', valign: 'middle', lineHeight: 1.05, letterSpacing: 0.5,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        },
        {
          id: 'fr-banner', type: 'text', name: 'Dải cảnh báo đen',
          x: 5, y: 25.5, w: 70, h: 10.5, rotation: 0, locked: false, visible: true,
          text: '{{ghi_chu}}', fontFamily: 'Segoe UI', fontSize: 10.5,
          bold: true, italic: false, underline: false, uppercase: true,
          align: 'center', valign: 'middle', lineHeight: 1.1, letterSpacing: 0.4,
          color: '#ffffff', bgColor: '#000000', inverted: true, paddingMm: 1, borderWidth: 0, borderRadius: 1.2
        },
        {
          id: 'fr-sub', type: 'text', name: 'Dòng cảm ơn',
          x: 5, y: 38, w: 70, h: 7.5, rotation: 0, locked: false, visible: true,
          text: 'Hàng thủy tinh — Cảm ơn anh/chị vận chuyển cẩn thận!', fontFamily: 'Segoe UI', fontSize: 8.5,
          bold: true, italic: false, underline: false, uppercase: false,
          align: 'center', valign: 'middle', lineHeight: 1.2, letterSpacing: 0,
          color: '#000000', bgColor: 'transparent', inverted: false, paddingMm: 0, borderWidth: 0, borderRadius: 0
        }
      ]
    },
    {
      id: 'starter-blank',
      starterId: 'starter-blank',
      isStarter: true,
      name: 'Tem trắng tự do',
      category: 'Tự thiết kế',
      description: 'Trang tem trắng hoàn toàn để tự kéo thả sáng tạo từ đầu',
      widthMm: 58,
      heightMm: 40,
      cornerRadiusMm: 1.5,
      shape: 'rect',
      safeMarginMm: 1.5,
      background: '#ffffff',
      variables: {},
      indexConfig: {
        enabled: false,
        categoryLabel: 'Mẫu tem mới',
        targetPrinter: 'roll'
      },
      elements: []
    }
  ];

  global.DesignerPresets = DesignerPresets;
})(window);
