/* ==========================================================================
   state.js — Quản lý trạng thái ứng dụng dùng chung & di trú dữ liệu cũ
   ========================================================================== */
(function (global) {
  'use strict';

  var App = global.TEMApp = global.TEMApp || {};
  var Repo = App.Repo;
  var MAX_LABELS = 1000;

  function $(id) {
    return global.document ? global.document.getElementById(id) : null;
  }

  function filterDigitsOnly(str) {
    return (str || '').replace(/\D+/g, '');
  }

  var state = {
    category: 'glass-jar', // 'glass-jar' | 'plastic-box' | 'shipping-label'
    printer: 'xprinter', // 'xprinter' (tem cuộn 58x40mm) hoặc 'canon' (giấy A4)
    rollDispatchMode: Repo.getPref('dtl_roll_dispatch_mode', 'auto') || 'auto',
    rollPrinters: [],
    readyRollPrinters: [],
    a4PrinterName: Repo.getPref('dtl_a4_printer_name', 'Canon LBP6030') || 'Canon LBP6030',
    a4Brand: Repo.getPref('dtl_a4_brand', 'Canon') || 'Canon',
    mode: 'single', // 'single' | 'mixed'
    count: '10',
    capacity: '500',
    packing: '162',
    cbNumber: '04/ĐTL/2026',
    // Thông số Hộp nhựa GPPS
    plasticCode: 'T.1688',
    plasticSize: 'Ø200 × 73 mm',
    plasticPacking: '28',
    plasticPackUnit: 'hộp/cây',
    plasticBundle: '3',
    // Thông số Phiếu kiện chành xe
    shippingSenderMode: 'dtl',
    shippingSenderName: 'DTL',
    shippingSenderPhone: '0858105272',
    shippingOrderCode: '33922',
    shippingReceiverName: 'Chị Uyên Vy - Thủ Dầu Một',
    shippingReceiverPhone: '0933151486',
    shippingReceiverAddress: 'Phường Thủ Dầu Một',
    shippingParcelCount: '3',
    shippingDensity: '8', // '5', '6', '7', '8', '9', '10' thẻ mỏng / A4
    shippingNumbering: true, // true: Kiện 1/3, 2/3... false: 3 kiện
    shippingIncludeStorage: true, // true: in thêm 1 tem đầu tiên ghi tổng kiện để kẹp HĐ lưu kho
    perPage: '10', // '6', '8', '10', '12', '14'
    border: 'solid',
    font: 'md',
    zoom: 'fit', // 'fit' hoặc số như 1.0, 0.8
    mixedLists: {
      'glass-jar': [
        { type: 'glass-jar', capacity: '75', packing: '162', count: 1 },
        { type: 'glass-jar', capacity: '200', packing: '100', count: 2 }
      ],
      'plastic-box': [],
      'shipping-label': []
    },
    mixedItems: [
      { type: 'glass-jar', capacity: '75', packing: '162', count: 1 },
      { type: 'glass-jar', capacity: '200', packing: '100', count: 2 }
    ]
  };

  var pendingKiotParsed = null;

  function getPendingKiotParsed() {
    return pendingKiotParsed;
  }

  function setPendingKiotParsed(val) {
    pendingKiotParsed = val;
  }

  function normalizeMixedCategory(cat) {
    if (cat === 'plastic-box' || cat === 'shipping-label') return cat;
    return 'glass-jar';
  }

  function getMixedItems(cat) {
    var key = normalizeMixedCategory(cat || state.category);
    if (!state.mixedLists || typeof state.mixedLists !== 'object') {
      state.mixedLists = { 'glass-jar': [], 'plastic-box': [], 'shipping-label': [] };
    }
    if (!Array.isArray(state.mixedLists[key])) {
      state.mixedLists[key] = [];
    }
    return state.mixedLists[key];
  }

  function syncActiveMixedItems() {
    state.mixedItems = getMixedItems(state.category);
    return state.mixedItems;
  }

  function saveSenderInfo() {
    Repo.setPref('tem.shippingSender', JSON.stringify({
      mode: state.shippingSenderMode || 'dtl',
      name: state.shippingSenderName,
      phone: state.shippingSenderPhone
    }));
  }

  function saveState() {
    syncActiveMixedItems();
    Repo.saveAppState(state);
  }

  function loadState() {
    try {
      var s = Repo.loadAppState();
      if (s) {
        Object.keys(state).forEach(function (k) {
          if (k in s && k !== 'mixedLists' && k !== 'mixedItems') state[k] = s[k];
        });
        if (s.mixedLists && typeof s.mixedLists === 'object') {
          state.mixedLists = {
            'glass-jar': Array.isArray(s.mixedLists['glass-jar'])
              ? s.mixedLists['glass-jar'].map(function (it) { return Object.assign({}, it, { type: 'glass-jar' }); })
              : [],
            'plastic-box': Array.isArray(s.mixedLists['plastic-box'])
              ? s.mixedLists['plastic-box'].map(function (it) { return Object.assign({}, it, { type: 'plastic-box' }); })
              : [],
            'shipping-label': Array.isArray(s.mixedLists['shipping-label'])
              ? s.mixedLists['shipping-label'].map(function (it) { return Object.assign({}, it, { type: 'shipping-label' }); })
              : []
          };
        } else if (Array.isArray(s.mixedItems)) {
          // Di trú dữ liệu cũ: tách danh sách chung thành 3 danh sách riêng theo loại hàng
          state.mixedLists = { 'glass-jar': [], 'plastic-box': [], 'shipping-label': [] };
          s.mixedItems.forEach(function (it) {
            if (!it || typeof it !== 'object') return;
            if (it.type === 'plastic-box' || (!it.type && it.code && !it.capacity)) {
              state.mixedLists['plastic-box'].push(Object.assign({}, it, { type: 'plastic-box' }));
            } else if (it.type === 'shipping-label' || (!it.type && (it.orderCode || it.receiverName))) {
              state.mixedLists['shipping-label'].push(Object.assign({}, it, { type: 'shipping-label' }));
            } else {
              state.mixedLists['glass-jar'].push(Object.assign({}, it, { type: 'glass-jar' }));
            }
          });
        }
        syncActiveMixedItems();
        if (state.plasticPackUnit === 'hộp/thùng') state.plasticPackUnit = 'cây/kiện';
        if (!state.plasticBundle) state.plasticBundle = '3';
      }
    } catch (e) {}

    // Khôi phục thông tin Người gửi cố định (nếu từng sửa)
    try {
      var savedSender = JSON.parse(Repo.getPref('tem.shippingSender', 'null') || 'null');
      if (savedSender) {
        if (savedSender.mode) state.shippingSenderMode = savedSender.mode;
        if (savedSender.name !== undefined) state.shippingSenderName = savedSender.name;
        if (savedSender.phone) state.shippingSenderPhone = savedSender.phone;
      }
    } catch (e) {}

    // Kiểm tra URL parameters hoặc Hash (#kiotraw=...) nếu được gọi qua Bookmarklet hoặc link KiotViet
    try {
      var params = new URLSearchParams(global.location.search);
      var hashStr = global.location.hash || '';
      var hashRaw = '';
      if (hashStr.indexOf('#kiotraw=') === 0) {
        hashRaw = decodeURIComponent(hashStr.slice('#kiotraw='.length));
      }
      var queryRaw = params.get('raw') || hashRaw;
      var hasKiotImport = false;

      if (params.get('cat') === 'shipping-label' || params.has('hd') || queryRaw) {
        state.category = 'shipping-label';
        hasKiotImport = true;
      }

      if (queryRaw) {
        var parseFn = (App.Renderers && App.Renderers.parseShippingText)
          ? App.Renderers.parseShippingText
          : function (raw) {
              return (global.TEM_PARSER && typeof global.TEM_PARSER.parseShippingText === 'function')
                ? global.TEM_PARSER.parseShippingText(raw)
                : {};
            };
        var parsedFromUrl = parseFn(queryRaw);
        pendingKiotParsed = parsedFromUrl;
        if (parsedFromUrl.orderCode) state.shippingOrderCode = parsedFromUrl.orderCode;
        if (parsedFromUrl.receiverName) state.shippingReceiverName = parsedFromUrl.receiverName;
        if (parsedFromUrl.receiverPhone) state.shippingReceiverPhone = parsedFromUrl.receiverPhone;
        if (parsedFromUrl.receiverAddress) state.shippingReceiverAddress = parsedFromUrl.receiverAddress;
        if (parsedFromUrl.parcelCount) state.shippingParcelCount = parsedFromUrl.parcelCount;
      }

      if (params.get('hd')) {
        state.shippingOrderCode = (global.TEM_PARSER && global.TEM_PARSER.normalizeOrderCode)
          ? global.TEM_PARSER.normalizeOrderCode(params.get('hd'))
          : params.get('hd');
      }
      if (params.get('rec')) state.shippingReceiverName = params.get('rec');
      if (params.get('phone')) state.shippingReceiverPhone = params.get('phone');
      if (params.get('addr')) state.shippingReceiverAddress = params.get('addr');
      if (params.get('count')) state.shippingParcelCount = params.get('count');
      if (params.get('sender')) state.shippingSenderName = params.get('sender');
      if (params.get('sphone')) state.shippingSenderPhone = params.get('sphone');

      // Dọn sạch URL hash/query sau khi đã nạp đơn từ Bookmarklet để F5 không ghi đè chỉnh sửa tay
      if (hasKiotImport && (queryRaw || params.has('hd')) && global.history && global.history.replaceState) {
        global.history.replaceState(null, '', global.location.pathname);
      }
    } catch (e) {}

    // Kiểm tra tính hợp lệ của mật độ tem và loại máy in
    var validPerPages = ['6', '8', '10', '12', '14'];
    if (validPerPages.indexOf(state.perPage) === -1) state.perPage = '10';
    var validShippingDensities = ['5', '6', '7', '8', '9', '10'];
    if (validShippingDensities.indexOf(state.shippingDensity) === -1) state.shippingDensity = '8';
    if (state.printer !== 'xprinter' && state.printer !== 'canon') state.printer = 'xprinter';
    if (state.category === 'shipping-label') state.printer = 'canon';
    delete state.rollRotate;
    if (global.document && global.document.body) {
      global.document.body.removeAttribute('data-roll-rot');
    }

    // Trên mobile, nếu tỉ lệ zoom lưu trước đó lớn gây tràn màn hình, ưu tiên đặt về 'fit'
    if (global.innerWidth <= 899 && state.zoom !== 'fit') {
      var numZoom = parseFloat(state.zoom);
      if (isNaN(numZoom) || numZoom > 0.6) {
        state.zoom = 'fit';
      }
    }
    syncActiveMixedItems();
  }

  App.State = {
    MAX_LABELS: MAX_LABELS,
    $: $,
    filterDigitsOnly: filterDigitsOnly,
    state: state,
    getPendingKiotParsed: getPendingKiotParsed,
    setPendingKiotParsed: setPendingKiotParsed,
    normalizeMixedCategory: normalizeMixedCategory,
    getMixedItems: getMixedItems,
    syncActiveMixedItems: syncActiveMixedItems,
    saveSenderInfo: saveSenderInfo,
    saveState: saveState,
    loadState: loadState
  };
})(window);
