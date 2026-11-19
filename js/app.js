/* ==========================================================================
   app.js — Xử lý tương tác, cập nhật thời gian thực & in tem chuẩn A4.
   Hỗ trợ đầy đủ:
   - Chế độ 1: In Đồng Loạt (1 loại hàng loạt)
   - Chế độ 2: In Ghép Nhiều Loại hũ trong 1 tờ A4 (VD: 1 tem 75ml, 2 tem 200ml...)
   - 5 tùy chọn mật độ: 6, 8, 10, 12, 14 tem / tờ A4
   - Phân tách trang rõ ràng, tự động căn giữa, phóng to/thu nhỏ
   ========================================================================== */

(function () {
  'use strict';

  var D = window.TEM.glassJar;
  var MAX_LABELS = 1000;
  var $ = function (id) { return document.getElementById(id); };

  // Trạng thái ứng dụng
  var state = {
    category: 'glass-jar', // 'glass-jar' | 'plastic-box' | 'shipping-label'
    printer: 'xprinter', // 'xprinter' (tem cuộn 58x40mm) hoặc 'canon' (giấy A4)
    rollDispatchMode: localStorage.getItem('dtl_roll_dispatch_mode') || 'auto',
    rollPrinters: [],
    readyRollPrinters: [],
    a4PrinterName: localStorage.getItem('dtl_a4_printer_name') || 'Canon LBP6030',
    a4Brand: localStorage.getItem('dtl_a4_brand') || 'Canon',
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
    perPage: '10',  // '6', '8', '10', '12', '14'
    border: 'solid',
    font: 'md',
    zoom: 'fit',    // 'fit' hoặc số như 1.0, 0.8
    mixedItems: [
      { capacity: '75', packing: '162', count: 1 },
      { capacity: '200', packing: '100', count: 2 }
    ]
  };

  var pendingKiotParsed = null;

  /* ---------- Lưu & Khôi phục trạng thái ---------- */
  function saveState() {
    try {
      localStorage.setItem('warehouse_label_state_v3', JSON.stringify(state));
    } catch (e) {}
  }

  function loadState() {
    try {
      var s = JSON.parse(localStorage.getItem('warehouse_label_state_v3') || 'null');
      if (s) {
        Object.keys(state).forEach(function (k) {
          if (k in s) state[k] = s[k];
        });
        if (state.plasticPackUnit === 'hộp/thùng') state.plasticPackUnit = 'cây/kiện';
        if (!state.plasticBundle) state.plasticBundle = '3';
      }
    } catch (e) {}

    // Khôi phục thông tin Người gửi cố định (nếu từng sửa)
    try {
      var savedSender = JSON.parse(localStorage.getItem('tem.shippingSender') || 'null');
      if (savedSender) {
        if (savedSender.mode) state.shippingSenderMode = savedSender.mode;
        if (savedSender.name !== undefined) state.shippingSenderName = savedSender.name;
        if (savedSender.phone) state.shippingSenderPhone = savedSender.phone;
      }
    } catch (e) {}

    // Kiểm tra URL parameters hoặc Hash (#kiotraw=...) nếu được gọi qua Bookmarklet hoặc link KiotViet
    try {
      var params = new URLSearchParams(window.location.search);
      var hashStr = window.location.hash || '';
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
        var parsedFromUrl = parseShippingText(queryRaw);
        pendingKiotParsed = parsedFromUrl;
        if (parsedFromUrl.orderCode) state.shippingOrderCode = parsedFromUrl.orderCode;
        if (parsedFromUrl.receiverName) state.shippingReceiverName = parsedFromUrl.receiverName;
        if (parsedFromUrl.receiverPhone) state.shippingReceiverPhone = parsedFromUrl.receiverPhone;
        if (parsedFromUrl.receiverAddress) state.shippingReceiverAddress = parsedFromUrl.receiverAddress;
        if (parsedFromUrl.parcelCount) state.shippingParcelCount = parsedFromUrl.parcelCount;
      }

      if (params.get('hd')) {
        state.shippingOrderCode = (window.TEM_PARSER && window.TEM_PARSER.normalizeOrderCode)
          ? window.TEM_PARSER.normalizeOrderCode(params.get('hd'))
          : params.get('hd');
      }
      if (params.get('rec')) state.shippingReceiverName = params.get('rec');
      if (params.get('phone')) state.shippingReceiverPhone = params.get('phone');
      if (params.get('addr')) state.shippingReceiverAddress = params.get('addr');
      if (params.get('count')) state.shippingParcelCount = params.get('count');
      if (params.get('sender')) state.shippingSenderName = params.get('sender');
      if (params.get('sphone')) state.shippingSenderPhone = params.get('sphone');

      // Dọn sạch URL hash/query sau khi đã nạp đơn từ Bookmarklet để F5 không ghi đè chỉnh sửa tay
      if (hasKiotImport && (queryRaw || params.has('hd')) && window.history && window.history.replaceState) {
        window.history.replaceState(null, '', window.location.pathname);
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
    document.body.removeAttribute('data-roll-rot');

    // Trên mobile, nếu tỉ lệ zoom lưu trước đó lớn gây tràn màn hình, ưu tiên đặt về 'fit'
    if (window.innerWidth <= 899 && state.zoom !== 'fit') {
      var numZoom = parseFloat(state.zoom);
      if (isNaN(numZoom) || numZoom > 0.6) {
        state.zoom = 'fit';
      }
    }
  }

  /* ---------- Quản lý giao diện Sáng / Tối ---------- */
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('tem.theme', t); } catch (e) {}
  }

  document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var current = document.documentElement.getAttribute('data-theme');
      setTheme(current === 'dark' ? 'light' : 'dark');
    });
  });

  /* ---------- Chuyển đổi chế độ in ---------- */
  function setPrintMode(mode) {
    state.mode = mode;
    var tabSingle = $('tab-single');
    var tabMixed = $('tab-mixed');
    var secSingle = $('section-single-mode');
    var secMixed = $('section-mixed-mode');
    var panelTitle = $('panel-title-text');

    if (mode === 'single') {
      tabSingle.classList.add('active');
      tabMixed.classList.remove('active');
      secSingle.style.display = 'flex';
      secMixed.style.display = 'none';
      if (panelTitle) panelTitle.textContent = 'Thông Số In Đồng Loạt';
    } else {
      tabMixed.classList.add('active');
      tabSingle.classList.remove('active');
      secSingle.style.display = 'none';
      secMixed.style.display = 'flex';
      if (panelTitle) {
        panelTitle.textContent = (state.category === 'plastic-box')
          ? 'Ghép Nhiều Mã Hộp Nhựa'
          : (state.category === 'shipping-label' ? 'Ghép Nhiều Đơn Kiện' : 'Ghép Nhiều Loại Hũ');
      }
    }
    syncUI(true);
  }

  $('tab-single').addEventListener('click', function () { setPrintMode('single'); });
  $('tab-mixed').addEventListener('click', function () { setPrintMode('mixed'); });

  function shortRollPrinterName(name) {
    if (!name) return 'Máy cuộn';
    if (/xprinter/i.test(name)) return 'Xprinter';
    if (/kpos/i.test(name)) return 'KPOS 365B';
    return name.length > 14 ? name.slice(0, 14) + '…' : name;
  }

  function updateRollPrinterUI() {
    var list = Array.isArray(state.rollPrinters) ? state.rollPrinters : [];
    var readyList = list.filter(function (p) { return p && p.ready; });
    var rollNameEl = $('label-printer-roll-name');
    var rollBadgeEl = $('badge-printer-roll');
    var barEl = $('roll-parallel-bar');
    var statusEl = $('roll-parallel-status');
    var modesEl = $('roll-parallel-modes');

    if (rollNameEl) {
      if (list.length >= 2) {
        rollNameEl.textContent = (readyList.length >= 2)
          ? 'Tem cuộn 58×40 (2 máy)'
          : (readyList.length === 1 ? readyList[0].name : 'Tem cuộn 58×40');
      } else if (list.length === 1) {
        rollNameEl.textContent = list[0].name;
      } else {
        rollNameEl.textContent = 'Xprinter XP-365B';
      }
    }

    if (rollBadgeEl) {
      if (readyList.length >= 2 && state.rollDispatchMode === 'auto') {
        rollBadgeEl.textContent = 'Song song';
      } else if (list.length > 0 && readyList.length === 0) {
        rollBadgeEl.textContent = 'Offline';
      } else {
        rollBadgeEl.textContent = 'Khuyên dùng';
      }
    }

    if (!barEl || !statusEl || !modesEl) return;

    var showBar = (list.length >= 2 && state.printer === 'xprinter' && state.category !== 'shipping-label');
    barEl.style.display = showBar ? 'flex' : 'none';
    if (!showBar) return;

    statusEl.innerHTML = list.slice(0, 2).map(function (p) {
      var dot = p.ready ? '🟢' : '⚪';
      var conn = p.connectionType === 'usb' ? 'USB' : (p.ip || 'LAN');
      var stateText = p.ready ? conn : 'Offline';
      return '<span class="roll-printer-pill' + (p.ready ? '' : ' is-offline') + '">' +
        dot + ' ' + shortRollPrinterName(p.name) + ' (' + stateText + ')' +
      '</span>';
    }).join('');

    var modeOptions = [{ id: 'auto', label: '⚡ Song song' }];
    list.slice(0, 2).forEach(function (p) {
      modeOptions.push({ id: p.name, label: 'Chỉ ' + shortRollPrinterName(p.name) });
    });

    // Neu che do luu khong con trong danh sach, fallback ve 'auto'
    var validMode = modeOptions.some(function (m) { return m.id === state.rollDispatchMode; });
    if (!validMode) state.rollDispatchMode = 'auto';

    modesEl.innerHTML = '';
    modeOptions.forEach(function (opt) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'roll-mode-btn' + (state.rollDispatchMode === opt.id ? ' active' : '');
      btn.textContent = opt.label;
      btn.title = (opt.id === 'auto')
        ? 'Trên 15 tem tự chia đều 2 máy; nhiều loại tự chia luân phiên'
        : ('Chỉ in qua máy ' + opt.id);
      btn.addEventListener('click', function () {
        state.rollDispatchMode = opt.id;
        try { localStorage.setItem('dtl_roll_dispatch_mode', opt.id); } catch (e) {}
        syncUI(false);
      });
      modesEl.appendChild(btn);
    });
  }

  /* ---------- Cập nhật giao diện nhận diện Máy in A4 (Canon, Brother...) ---------- */
  function updateA4PrinterUI() {
    var brand = state.a4Brand || 'Canon';
    var pName = state.a4PrinterName || (brand + ' (A4)');
    var labelEl = $('label-printer-a4-name');
    if (labelEl) {
      labelEl.textContent = brand + ' (A4)';
      var parentBtn = labelEl.closest ? labelEl.closest('button') : labelEl.parentElement;
      if (parentBtn) {
        parentBtn.setAttribute('title', 'Máy in văn phòng in giấy A4 (' + pName + ')');
      }
    }
    var densityTitle = $('label-a4-density-title');
    if (densityTitle) {
      densityTitle.textContent = 'Số tem mỗi tờ A4 (' + brand + ')';
    }
  }

  function detectMobileClient() {
    var ua = navigator.userAgent || '';
    var isMobileUA = /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
    var isDesktopOS = /Windows NT|Macintosh|CrOS/i.test(ua) && !isMobileUA && !(/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    return isMobileUA || (!isDesktopOS && window.innerWidth <= 899 && ('ontouchstart' in window));
  }

  function applyDetectedPrinters(printers, isServerHostFromApi, isMobileClient) {
    if (!printers) return;
    if (Array.isArray(printers.rollPrinters)) {
      state.rollPrinters = printers.rollPrinters;
      state.readyRollPrinters = Array.isArray(printers.readyRollPrinters) ? printers.readyRollPrinters : [];
    }
    var isHttp = location.protocol.startsWith('http');
    var isServerPC = (typeof isServerHostFromApi === 'boolean')
      ? isServerHostFromApi
      : (isHttp ? (location.hostname === 'localhost' || location.hostname === '127.0.0.1') : true);
    var isMobile = (typeof isMobileClient === 'boolean') ? isMobileClient : detectMobileClient();

    if (isServerPC) {
      if (printers.a4Printer) {
        state.a4PrinterName = printers.a4Printer;
        state.a4Brand = printers.brandA4 || (printers.hasBrother ? 'Brother' : 'Canon');
        localStorage.setItem('dtl_a4_printer_name', state.a4PrinterName);
        localStorage.setItem('dtl_a4_brand', state.a4Brand);
        localStorage.setItem('dtl_a4_source', 'local_server');
      }
      // Nếu máy tính hiện tại KHÔNG có máy in tem cuộn Xprinter mà có máy in A4 (Brother/Canon)
      // Và người dùng chưa từng bấm chọn thủ công -> Tự động chuyển sang máy in A4!
      if (printers.hasRollPrinter === false && printers.a4Printer && !localStorage.getItem('dtl_user_manual_printer')) {
        setPrinter('canon');
      }
    } else if (!isMobile) {
      // Máy Client Desktop từ xa (ví dụ Máy Quản lý mở qua IP mạng LAN):
      // Tuyệt đối không ghi đè bằng tên máy Canon từ server; in A4 luôn mở hộp thoại Chrome để in tại máy này (Brother).
      if (localStorage.getItem('dtl_a4_source') !== 'remote_desktop') {
        state.a4Brand = 'Brother';
        state.a4PrinterName = 'Brother (A4 - Máy này)';
        localStorage.setItem('dtl_a4_brand', state.a4Brand);
        localStorage.setItem('dtl_a4_printer_name', state.a4PrinterName);
        localStorage.setItem('dtl_a4_source', 'remote_desktop');
      }
    } else {
      // Thiết bị di động gửi lệnh in A4 về server
      if (printers.a4Printer) {
        state.a4PrinterName = printers.a4Printer;
        state.a4Brand = printers.brandA4 || (printers.hasBrother ? 'Brother' : 'Canon');
      }
    }
    updateA4PrinterUI();
    if (typeof updateRollPrinterUI === 'function') updateRollPrinterUI();
    syncUI(false);
  }

  /* ---------- Chuyển đổi loại máy in (Xprinter XP-365B & Canon / Brother) ---------- */
  function setPrinter(printerType) {
    if (state.category === 'shipping-label') {
      if (printerType === 'xprinter') {
        showToast('ℹ️ <b>Phiếu kiện chành hiện chỉ sử dụng giấy A4</b> (máy in ' + (state.a4Brand || 'A4') + ').<br>Khổ cuộn 100mm (Xprinter) sẽ được kích hoạt khi công ty lắp thêm máy iPOS cho tem 58×40mm!', 4500);
      }
      printerType = 'canon';
    }

    var oldPrinter = state.printer;
    state.printer = printerType;
    document.body.setAttribute('data-printer', printerType);

    // Khi chuyển máy in trên thiết bị di động, tự động đưa về chế độ Vừa trang ('fit')
    // tránh tình trạng bị kẹt tỷ lệ scale cũ gây tràn màn hình
    if (window.innerWidth <= 899 && oldPrinter !== printerType) {
      state.zoom = 'fit';
    }

    var btnX = $('btn-printer-xprinter');
    var btnC = $('btn-printer-canon');
    var fieldA4Density = $('field-a4-density');
    var fieldXpInfo = $('field-xprinter-density-info');
    var dynamicStyle = $('dynamic-page-style');

    if (printerType === 'xprinter') {
      if (btnX) btnX.classList.add('active');
      if (btnC) btnC.classList.remove('active');
      if (fieldA4Density) fieldA4Density.style.display = 'none';
      if (fieldXpInfo) fieldXpInfo.style.display = 'grid';
      if (dynamicStyle) {
        dynamicStyle.textContent = '@page { size: 58mm 40mm; margin: 0; }';
      }
    } else {
      if (btnC) btnC.classList.add('active');
      if (btnX) btnX.classList.remove('active');
      if (fieldA4Density) fieldA4Density.style.display = (state.category === 'shipping-label') ? 'none' : 'grid';
      if (fieldXpInfo) fieldXpInfo.style.display = 'none';
      if (dynamicStyle) {
        dynamicStyle.textContent = '@page { size: A4 portrait; margin: 0; }';
      }
    }

    updateA4PrinterUI();
    if (typeof updateRollPrinterUI === 'function') updateRollPrinterUI();
    syncUI(false);
  }

  if ($('btn-printer-xprinter')) {
    $('btn-printer-xprinter').addEventListener('click', function () {
      localStorage.setItem('dtl_user_manual_printer', 'xprinter');
      if (state.category === 'shipping-label') {
        showToast('ℹ️ <b>Phiếu kiện chành hiện chỉ sử dụng giấy A4</b> (máy in ' + (state.a4Brand || 'A4') + ').<br>Khổ cuộn 100mm (Xprinter) sẽ được kích hoạt khi công ty lắp thêm máy iPOS cho tem 58×40mm!', 4500);
        return;
      }
      setPrinter('xprinter');
    });
  }
  if ($('btn-printer-canon')) {
    $('btn-printer-canon').addEventListener('click', function () {
      localStorage.setItem('dtl_user_manual_printer', 'canon');
      setPrinter('canon');
    });
  }

  /* ---------- Quản lý danh sách tem ghép (Mixed Mode) ---------- */
  function addMixedItem() {
    var capInput = $('mix-capacity');
    var packInput = $('mix-packing');
    var countInput = $('mix-count');

    var cap = (capInput.value || '').trim() || '75';
    var pack = (packInput.value || '').trim() || '162';
    var cnt = parseInt(countInput.value, 10) || 1;
    if (cnt < 1) cnt = 1;

    state.mixedItems.push({
      type: 'glass-jar',
      capacity: cap,
      packing: pack,
      count: cnt
    });

    // Reset lại ô số lượng thêm về 1
    countInput.value = '1';
    syncUI(false);
  }

  function addMixedPlasticItem() {
    var codeInput = $('mix-plastic-code');
    var sizeInput = $('mix-plastic-size');
    var packInput = $('mix-plastic-packing');
    var countInput = $('mix-plastic-count');

    var code = (codeInput && codeInput.value || 'T.1688').trim();
    var size = (sizeInput && sizeInput.value || '200 × 73 mm').trim();
    var pack = (packInput && packInput.value || '28').trim();
    var cnt = parseInt(countInput && countInput.value, 10) || 1;
    if (cnt < 1) cnt = 1;

    state.mixedItems.push({
      type: 'plastic-box',
      code: code,
      size: size,
      packing: pack,
      count: cnt
    });

    if (countInput) countInput.value = '1';
    syncUI(false);
  }

  function addMixedShippingItem() {
    var hdInput = $('mix-ship-hd');
    var countInput = $('mix-ship-count');
    var recInput = $('mix-ship-rec');
    var phoneInput = $('mix-ship-phone');
    var destInput = $('mix-ship-dest');

    var hd = (hdInput && hdInput.value || '33922').trim();
    var cnt = parseInt(countInput && countInput.value, 10) || 1;
    var rec = (recInput && recInput.value || 'Chị Uyên Vy').trim();
    var phone = (phoneInput && phoneInput.value || '0933151486').trim();
    var dest = (destInput && destInput.value || 'Thủ Dầu Một').trim();

    state.mixedItems.push({
      type: 'shipping-label',
      orderCode: hd,
      receiverName: rec,
      receiverPhone: phone,
      receiverAddress: dest,
      count: cnt,
      parcelCount: cnt
    });

    if (countInput) countInput.value = '1';
    syncUI(false);
  }

  function removeMixedItem(index) {
    if (index >= 0 && index < state.mixedItems.length) {
      state.mixedItems.splice(index, 1);
      syncUI(false);
    }
  }

  function clearMixedItems() {
    state.mixedItems = [];
    syncUI(false);
  }

  if ($('btn-add-to-sheet')) $('btn-add-to-sheet').addEventListener('click', addMixedItem);
  if ($('btn-add-plastic-to-sheet')) $('btn-add-plastic-to-sheet').addEventListener('click', addMixedPlasticItem);
  if ($('btn-add-ship-to-sheet')) $('btn-add-ship-to-sheet').addEventListener('click', addMixedShippingItem);
  if ($('btn-clear-mixed')) $('btn-clear-mixed').addEventListener('click', clearMixedItems);

  if ($('btn-mix-minus')) {
    $('btn-mix-minus').addEventListener('click', function () {
      var input = $('mix-count');
      var v = Math.max(1, (parseInt(input.value, 10) || 1) - 1);
      input.value = v;
    });
  }

  if ($('btn-mix-plus')) {
    $('btn-mix-plus').addEventListener('click', function () {
      var input = $('mix-count');
      var v = Math.min(100, (parseInt(input.value, 10) || 1) + 1);
      input.value = v;
    });
  }

  if ($('btn-mix-plus5')) {
    $('btn-mix-plus5').addEventListener('click', function () {
      var input = $('mix-count');
      var v = Math.min(100, (parseInt(input.value, 10) || 1) + 5);
      input.value = v;
    });
  }

  if ($('btn-mix-plastic-minus')) {
    $('btn-mix-plastic-minus').addEventListener('click', function () {
      var input = $('mix-plastic-count');
      var v = Math.max(1, (parseInt(input.value, 10) || 1) - 1);
      input.value = v;
    });
  }

  if ($('btn-mix-plastic-plus')) {
    $('btn-mix-plastic-plus').addEventListener('click', function () {
      var input = $('mix-plastic-count');
      var v = Math.min(100, (parseInt(input.value, 10) || 1) + 1);
      input.value = v;
    });
  }

  if ($('btn-mix-plastic-plus5')) {
    $('btn-mix-plastic-plus5').addEventListener('click', function () {
      var input = $('mix-plastic-count');
      var v = Math.min(100, (parseInt(input.value, 10) || 1) + 5);
      input.value = v;
    });
  }

  function renderMixedItemsList() {
    var container = $('mixed-items-container');
    if (!container) return;
    container.innerHTML = '';

    if (state.mixedItems.length === 0) {
      container.innerHTML = '<div style="font-size:12px; color:var(--text-muted); font-style:italic; padding:6px 0;">Chưa có tem nào trong danh sách. Thêm phía trên rồi xem trước bên phải.</div>';
      return;
    }

    state.mixedItems.forEach(function (item, idx) {
      var row = document.createElement('div');
      row.className = 'mixed-item-badge';

      var info = document.createElement('div');
      info.className = 'mixed-item-info';
      if (item.type === 'plastic-box') {
        info.innerHTML = '<span class="mixed-item-title">Hộp ' + escapeHTML(item.code) + ' &bull; ' + item.count + ' tem</span>' +
                         '<span class="mixed-item-sub">KT: ' + escapeHTML(item.size) + ' | QC: ' + escapeHTML(item.packing) + '</span>';
      } else if (item.type === 'shipping-label') {
        info.innerHTML = '<span class="mixed-item-title">HĐ ' + escapeHTML(item.orderCode) + ' - ' + escapeHTML(item.receiverName) + ' &bull; ' + item.count + ' kiện</span>' +
                         '<span class="mixed-item-sub">Gửi về: ' + escapeHTML(item.receiverAddress) + '</span>';
      } else {
        info.innerHTML = '<span class="mixed-item-title">Hũ ' + escapeHTML(item.capacity) + ' ml &bull; ' + item.count + ' tem</span>' +
                         '<span class="mixed-item-sub">Quy cách: ' + formatPackingString(item.packing) + '</span>';
      }

      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-delete-item';
      delBtn.innerHTML = '&times; Xóa';
      delBtn.title = 'Xóa mục này';
      delBtn.addEventListener('click', function () {
        removeMixedItem(idx);
      });

      row.appendChild(info);
      row.appendChild(delBtn);
      container.appendChild(row);
    });
  }

  /* ---------- Tạo danh sách nút bấm chọn nhanh (Chips) ---------- */
  function renderChips(containerId, items, labelFn, isSelectedFn, onSelect) {
    var container = $(containerId);
    if (!container) return;
    container.innerHTML = '';
    items.forEach(function (item) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = labelFn(item);
      btn.setAttribute('aria-pressed', isSelectedFn(item) ? 'true' : 'false');
      btn.addEventListener('click', function () { onSelect(item); });
      container.appendChild(btn);
    });
  }

  function updateAllChips() {
    // 1. Số tem hay in (In đồng loạt)
    renderChips('count-chips', D.countPresets, function (n) { return n + ' tem'; },
      function (n) { return state.count === String(n); },
      function (n) { state.count = String(n); syncUI(true); }
    );

    // 2. Dung tích phổ biến (In đồng loạt)
    renderChips('capacity-chips', D.capacities, function (c) { return c; },
      function (c) {
        var num = c.replace(/\D+/g, '');
        return state.capacity === num;
      },
      function (c) {
        state.capacity = c.replace(/\D+/g, '');
        syncUI(true);
      }
    );

    // 3. Dung tích phổ biến (In ghép nhiều loại)
    renderChips('mix-capacity-chips', D.capacities, function (c) { return c; },
      function (c) {
        var num = c.replace(/\D+/g, '');
        return $('mix-capacity').value === num;
      },
      function (c) {
        $('mix-capacity').value = c.replace(/\D+/g, '');
        updateAllChips();
      }
    );

    // 4. Chọn nhanh mã & kích thước Hộp nhựa GPPS
    var P = window.TEM.plasticBox;
    if (P && P.models) {
      var modelContainer = $('plastic-model-chips');
      if (modelContainer) {
        modelContainer.innerHTML = '';
        P.models.forEach(function (m) {
          var btn = document.createElement('button');
          btn.type = 'button';
          var isSel = (state.plasticCode === m.code && state.plasticSize === m.size);
          btn.className = 'chip' + (isSel ? ' active' : '');
          btn.setAttribute('aria-pressed', isSel ? 'true' : 'false');
          btn.innerHTML = '<strong>' + m.code + '</strong> <span class="chip-sub">(' + m.size + ')</span>';
          btn.title = m.code + ' — ' + m.size;
          btn.addEventListener('click', function () {
            state.plasticCode = m.code;
            state.plasticSize = m.size;
            if (m.pack) {
              state.plasticPacking = String(m.pack);
            }
            updateAllChips();
            syncUI(true);
          });
          modelContainer.appendChild(btn);
        });
      }
    }

    // 5. Số lượng đóng gói hộp nhựa (15, 20, 24, 28, 30, 32, 35, 48, 100)
    if (P && P.packPresets) {
      renderChips('plastic-packing-chips', P.packPresets, function (p) { return p + ' hộp'; },
        function (p) { return state.plasticPacking === String(p); },
        function (p) { state.plasticPacking = String(p); syncUI(true); }
      );
    }

    // 5b. Số cây bó thành 1 kiện (2, 3, 4, 5, 6 cây/kiện)
    if (P && P.bundlePresets) {
      renderChips('plastic-bundle-chips', P.bundlePresets, function (b) { return b + ' cây'; },
        function (b) { return (state.plasticBundle || '3') === String(b); },
        function (b) { state.plasticBundle = String(b); syncUI(true); }
      );
    }

    // 6. Số tem mỗi tờ A4: 6, 8, 10, 12, 14 tem/trang
    var perPageOptions = [
      ['6', '6 tem (Lớn nhất)'],
      ['8', '8 tem (Lớn)'],
      ['10', '10 tem (Chuẩn)'],
      ['12', '12 tem (Gọn)'],
      ['14', '14 tem (Nhiều)']
    ];
    renderChips('per-page', perPageOptions, function (p) { return p[1]; },
      function (p) { return state.perPage === p[0]; },
      function (p) {
        state.perPage = p[0];
        syncUI(true);
      }
    );

    // 5. Đường viền cắt tem
    renderChips('border', [['solid', 'Nét liền'], ['dashed', 'Nét đứt'], ['none', 'Không viền']],
      function (p) { return p[1]; },
      function (p) { return state.border === p[0]; },
      function (p) { state.border = p[0]; syncUI(true); }
    );

    // 6. Cỡ chữ trên tem
    renderChips('font', [['sm', 'A-'], ['md', 'Chuẩn'], ['lg', 'A+']],
      function (p) { return p[1]; },
      function (p) { return state.font === p[0]; },
      function (p) { state.font = p[0]; syncUI(true); }
    );

    // 7. Số kiện phổ biến (Phiếu kiện chành xe)
    var S = window.TEM.shippingLabel;
    if (S && S.countPresets) {
      renderChips('shipping-count-chips', S.countPresets, function (n) { return n + ' kiện'; },
        function (n) { return state.shippingParcelCount === String(n); },
        function (n) { state.shippingParcelCount = String(n); syncUI(true); }
      );
    }

    // 8. Bố cục phiếu kiện trên A4
    if (S && S.densityPresets) {
      renderChips('shipping-density-chips', S.densityPresets, function (p) { return p[1]; },
        function (p) { return state.shippingDensity === p[0]; },
        function (p) {
          state.shippingDensity = p[0];
          syncUI(true);
        }
      );
    }
  }

  /* ---------- Tự động định dạng quy cách đóng gói & dung tích ---------- */
  function formatPackingString(raw) {
    var v = (raw || '').trim();
    if (!v) return '...hũ/thùng';
    if (v.includes('hũ') || v.includes('thùng') || v.includes('/')) return v;
    return v + ' hũ/thùng';
  }

  function formatCapacityString(raw) {
    var v = (raw || '').trim();
    if (!v) return '... ml';
    if (v.toLowerCase().includes('ml') || v.toLowerCase().includes('l')) return v;
    return v + ' ml';
  }

  function formatSizeString(raw) {
    var v = (raw || '').trim();
    if (!v) return '...';
    if (v.startsWith('Ø') || v.startsWith('ø')) return v;
    var countMul = (v.match(/×|x/g) || []).length;
    if (countMul >= 2) return v;
    return 'Ø' + v;
  }

  /* ---------- Mã HTML của 1 chiếc tem Hộp nhựa GPPS (Phương án 2) ---------- */
  function buildPlasticSingleLabelHTML(orderTag, customItem) {
    var P = window.TEM.plasticBox;
    var code = ((customItem && customItem.code) || state.plasticCode || 'T.1688').trim();
    var size = formatSizeString((customItem && customItem.size) || state.plasticSize || '200 × 73 mm');
    var packNum = ((customItem && customItem.packing) || state.plasticPacking || '28').trim();
    var packUnit = ((customItem && customItem.packUnit) || state.plasticPackUnit || 'hộp/cây').trim();
    var packing = packNum + ' ' + packUnit;
    if (packUnit === 'cây/kiện') {
      var bundleNum = ((customItem && customItem.bundle) || state.plasticBundle || '3').trim();
      packing = packNum + ' hộp/cây, ' + bundleNum + ' cây/kiện';
    }
    var shortAddr = P.mfgShortAddress || 'Ấp 1, Xã Tân Vĩnh Lộc.';
    var tagHTML = (orderTag && String(orderTag).trim()) ? '<div class="order-tag">' + escapeHTML(orderTag) + '</div>' : '';
    return '' +
      '<div class="label" data-category="plastic-box" data-border="' + state.border + '" data-font="' + state.font + '">' +
        tagHTML +
        '<div class="label-title">' + P.title + '</div>' +
        '<div class="label-body">' +
          '<div><strong>Thành phần:</strong> ' + P.material + '</div>' +
          '<div class="label-row">' +
            '<span><strong>Mã SP:</strong> <strong>' + code + '</strong></span>' +
            '<span><strong>Kích thước:</strong> ' + size + '</span>' +
          '</div>' +
          '<div><strong>Quy cách:</strong> ' + packing + '</div>' +
          '<div><strong>Công dụng:</strong> ' + P.hdsd + '</div>' +
          '<div><strong>Bảo quản:</strong> ' + P.storage + '</div>' +
          '<div class="label-row">' +
            '<span><strong>- Xuất xứ:</strong> ' + P.origin + '</span>' +
            '<span><strong>ĐC SX:</strong> ' + shortAddr + '</span>' +
          '</div>' +
          '<div><strong>- Sản xuất:</strong> ' + P.manufacturer + '</div>' +
          '<div><strong>Địa chỉ:</strong> ' + P.mfgAddress + '</div>' +
          '<div><strong>- Phân phối:</strong> <strong>' + P.distributor + '</strong></div>' +
          '<div><strong>Địa chỉ:</strong> ' + P.distAddress + '</div>' +
        '</div>' +
      '</div>';
  }

  function buildPlasticRollLabelHTML(orderTag, customItem) {
    var P = window.TEM.plasticBox;
    var code = ((customItem && customItem.code) || state.plasticCode || 'T.1688').trim();
    var size = formatSizeString((customItem && customItem.size) || state.plasticSize || '200 × 73 mm');
    var packNum = ((customItem && customItem.packing) || state.plasticPacking || '28').trim();
    var packUnit = ((customItem && customItem.packUnit) || state.plasticPackUnit || 'hộp/cây').trim();
    var packing = packNum + ' ' + packUnit;
    if (packUnit === 'cây/kiện') {
      var bundleNum = ((customItem && customItem.bundle) || state.plasticBundle || '3').trim();
      packing = packNum + ' hộp/cây, ' + bundleNum + ' cây/kiện';
    }
    var shortAddr = P.mfgShortAddress || 'Ấp 1, Xã Tân Vĩnh Lộc.';
    var tagHTML = (orderTag && String(orderTag).trim()) ? '<div class="order-tag">' + escapeHTML(orderTag) + '</div>' : '';
    return '' +
      '<div class="roll-label-inner" data-category="plastic-box" data-border="none" data-font="' + state.font + '">' +
        tagHTML +
        '<div class="roll-label-title">' + P.title + '</div>' +
        '<div class="roll-label-body">' +
          '<div><strong>Thành phần:</strong> ' + P.material + '</div>' +
          '<div class="roll-label-row">' +
            '<span><strong>Mã SP:</strong> <strong>' + code + '</strong></span>' +
            '<span><strong>Kích thước:</strong> ' + size + '</span>' +
          '</div>' +
          '<div><strong>Quy cách:</strong> ' + packing + '</div>' +
          '<div><strong>Công dụng:</strong> ' + P.hdsd + '</div>' +
          '<div><strong>Bảo quản:</strong> ' + P.storage + '</div>' +
          '<div class="roll-label-row">' +
            '<span><strong>- Xuất xứ:</strong> ' + P.origin + '</span>' +
            '<span><strong>ĐC SX:</strong> ' + shortAddr + '</span>' +
          '</div>' +
          '<div><strong>- Sản xuất:</strong> ' + P.manufacturer + '</div>' +
          '<div><strong>Địa chỉ:</strong> ' + P.mfgAddress + '</div>' +
          '<div><strong>- Phân phối:</strong> <strong>' + P.distributor + '</strong></div>' +
          '<div><strong>Địa chỉ:</strong> ' + P.distAddress + '</div>' +
        '</div>' +
      '</div>';
  }

  /* ---------- Mã HTML của 1 chiếc tem (Khớp 100% ảnh mẫu) ---------- */
  function buildSingleLabelHTML(capRaw, packRaw, orderTag) {
    if (state.category === 'plastic-box') {
      return buildPlasticSingleLabelHTML(orderTag);
    }
    var cap = formatCapacityString(capRaw);
    var packing = formatPackingString(packRaw);
    var cb = (state.cbNumber || D.cbNumber || '').trim();
    var tagHTML = (orderTag && String(orderTag).trim()) ? '<div class="order-tag">' + escapeHTML(orderTag) + '</div>' : '';
    return '' +
      '<div class="label" data-border="' + state.border + '" data-font="' + state.font + '">' +
        tagHTML +
        '<div class="label-title">' + D.title + '</div>' +
        '<div class="label-body">' +
          '<div><strong>Thành phần:</strong> ' + D.material + '</div>' +
          '<div class="label-row">' +
            '<span><strong>Quy cách đóng gói: ' + packing + '</strong></span>' +
            '<span><strong>dung tích: ' + cap + '</strong></span>' +
          '</div>' +
          '<div><strong>Hướng dẫn sử dụng:</strong> ' + D.hdsd + '</div>' +
          '<div><strong>Hướng dẫn bảo quản:</strong> ' + D.storage + '</div>' +
          '<div><strong>Thông tin, cảnh báo:</strong> ' + D.warning + '</div>' +
          '<div><strong>- Xuất xứ:</strong> ' + D.origin + '</div>' +
          '<div><strong>- Nhập khẩu và phân phối bởi:</strong> <strong>' + D.importer + '</strong></div>' +
          '<div><strong>Địa chỉ:</strong> ' + D.impAddress + '</div>' +
          '<div>Số tự công bố: ' + cb + '</div>' +
        '</div>' +
      '</div>';
  }

  /* ---------- Mã HTML của 1 chiếc tem cuộn 58x40mm (Xprinter XP-365B) ---------- */
  function buildRollLabelHTML(capRaw, packRaw, orderTag) {
    if (state.category === 'plastic-box') {
      return buildPlasticRollLabelHTML(orderTag);
    }
    var cap = formatCapacityString(capRaw);
    var packing = formatPackingString(packRaw);
    var cb = (state.cbNumber || D.cbNumber || '').trim();
    var tagHTML = (orderTag && String(orderTag).trim()) ? '<div class="order-tag">' + escapeHTML(orderTag) + '</div>' : '';
    return '' +
      '<div class="roll-label-inner" data-border="none" data-font="' + state.font + '">' +
        tagHTML +
        '<div class="roll-label-title">' + D.title + '</div>' +
        '<div class="roll-label-body">' +
          '<div><strong>Thành phần:</strong> ' + D.material + '</div>' +
          '<div class="roll-label-row">' +
            '<span><strong>Quy cách đóng gói: ' + packing + '</strong></span>' +
            '<span><strong>dung tích: ' + cap + '</strong></span>' +
          '</div>' +
          '<div><strong>Hướng dẫn sử dụng:</strong> ' + D.hdsd + '</div>' +
          '<div><strong>Hướng dẫn bảo quản:</strong> ' + D.storage + '</div>' +
          '<div><strong>Thông tin, cảnh báo:</strong> ' + D.warning + '</div>' +
          '<div><strong>- Xuất xứ:</strong> ' + D.origin + '</div>' +
          '<div><strong>- Nhập khẩu và phân phối bởi:</strong> <strong>' + D.importer + '</strong></div>' +
          '<div><strong>Địa chỉ:</strong> ' + D.impAddress + '</div>' +
          '<div>Số tự công bố: ' + cb + '</div>' +
        '</div>' +
      '</div>';
  }

  /* ---------- Định dạng số điện thoại dễ đọc (0933 151 486) ---------- */
  function formatPhoneDisplay(raw) {
    var p = (raw || '').replace(/\D/g, '');
    if (p.length === 10) {
      return p.slice(0, 4) + ' ' + p.slice(4, 7) + ' ' + p.slice(7);
    }
    return raw || '';
  }

  /* ---------- Bóc tách thông tin đơn hàng KiotViet tự động ---------- */
  function parseShippingText(raw) {
    if (window.TEM_PARSER && typeof window.TEM_PARSER.parseShippingText === 'function') {
      return window.TEM_PARSER.parseShippingText(raw);
    }
    return {
      orderCode: '',
      senderName: '',
      senderPhone: '',
      receiverName: '',
      receiverPhone: '',
      receiverAddress: '',
      parcelCount: '',
      candidates: { receiverNames: [], addresses: [] }
    };
  }

  /* ---------- Chống chèn mã HTML từ ô nhập ---------- */
  function escapeHTML(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------- Tạo mã HTML 1 con tem Phiếu kiện chành xe ---------- */
  function buildParcelLabelHTML(item, parcelIndex, totalParcels, isStorageLabel) {
    var orderCode = escapeHTML((item.orderCode || state.shippingOrderCode || '33922').trim());
    var sName = escapeHTML((item.senderName !== undefined ? item.senderName : (state.shippingSenderName || '')).trim());
    var sPhone = escapeHTML(formatPhoneDisplay(item.senderPhone !== undefined ? item.senderPhone : (state.shippingSenderPhone || '')));
    var rName = escapeHTML((item.receiverName || state.shippingReceiverName || 'Chị Uyên Vy - Thủ Dầu Một').trim());
    var rPhone = escapeHTML(formatPhoneDisplay(item.receiverPhone || state.shippingReceiverPhone || '0933151486'));
    var rAddr = escapeHTML((item.receiverAddress || state.shippingReceiverAddress || 'Phường Thủ Dầu Một').trim());
    var totalP = parseInt(item.parcelCount || state.shippingParcelCount || '3', 10) || 1;
    var border = state.border || 'solid';
    var isLongDest = (rAddr && rAddr.length > 30);

    var hasSender = (state.shippingSenderMode !== 'none') && !!(sName || sPhone);

    /* Số kiện: Nếu là tem kẹp HĐ lưu kho (isStorageLabel) -> Ghi kèm nhãn TỔNG và tổng số kiện (ví dụ "TỔNG 3 kiện").
       Nếu là tem thường: bật đánh số bộ thì "2/5", tắt thì chỉ tổng "5" */
    var countHTML = (!isStorageLabel && state.shippingNumbering)
      ? '<span class="pl-count-num">' + parcelIndex + '</span><span class="pl-count-of">/' + totalP + '</span>'
      : (isStorageLabel
          ? '<span class="pl-storage-badge-mini">TỔNG</span><span class="pl-count-num">' + totalP + '</span>'
          : '<span class="pl-count-num">' + totalP + '</span>');

    return '<div class="parcel-label' + (!hasSender ? ' no-sender' : '') + (isStorageLabel ? ' storage-label' : '') + '" data-border="' + border + '"' + (isStorageLabel ? ' data-storage="true"' : '') + (isLongDest ? ' data-long-dest="true"' : '') + '>' +
      /* Vùng trái: người nhận & Gửi về */
      '<div class="pl-main">' +
        '<div class="pl-header-row">' +
          '<div class="pl-field-label">Người nhận</div>' +
          (isStorageLabel ? '<span class="pl-storage-tag">📌 KẸP HÓA ĐƠN LƯU KHO</span>' : '') +
        '</div>' +
        '<div class="pl-name">' + rName + '</div>' +
        '<div class="pl-phone">' + rPhone + '</div>' +
        '<div class="pl-dest">' +
          '<span class="pl-field-label">Gửi về</span>' +
          '<span class="pl-dest-val">' + rAddr + '</span>' +
        '</div>' +
      '</div>' +
      /* Cột phải: số kiện, số HĐ, người gửi */
      '<div class="pl-side">' +
        '<div class="pl-count' + (isStorageLabel ? ' pl-count-storage' : '') + '">' + countHTML + '<span class="pl-count-unit">kiện</span></div>' +
        '<div class="pl-hd">' +
          '<span class="pl-field-label">HĐ</span>' +
          '<span class="pl-hd-code">' + orderCode + '</span>' +
        '</div>' +
        (hasSender ? (
          '<div class="pl-sender">' +
            '<span class="pl-field-label">Người gửi</span>' +
            '<div class="pl-sender-line">' +
              '<span class="pl-sender-name">' + sName + '</span>' +
              (sPhone ? '<span class="pl-sender-phone">' + sPhone + '</span>' : '') +
            '</div>' +
          '</div>'
        ) : '') +
      '</div>' +
    '</div>';
  }

  /* ---------- Dựng các trang in xem trước (Hỗ trợ Xprinter Cuộn 58x40 & Canon A4) ---------- */
  function renderPreviewSheets(isPrinting) {
    var stage = $('stage');
    if (!stage) return 0;

    // 0. NẾU LÀ PHIẾU KIỆN CHÀNH XE (KHỔ A4 CANON - THẺ MỎNG NẰM NGANG 1 CỘT)
    if (state.category === 'shipping-label') {
      stage.innerHTML = '';
      stage.setAttribute('data-mode', state.mode);
      stage.setAttribute('data-printer', 'canon');
      stage.setAttribute('data-cat', 'shipping-label');

      var density = parseInt(state.shippingDensity, 10) || 8;
      var totalParcelsCount = parseInt(state.shippingParcelCount, 10) || 1;
      if (totalParcelsCount < 1) totalParcelsCount = 1;

      var allParcelsHTML = [];
      var hasStorageLabel = (state.shippingIncludeStorage !== false);

      if (state.mode === 'mixed') {
        var mixedShipItems = state.mixedItems.filter(function (it) {
          return !it.type || it.type === 'shipping-label';
        });
        mixedShipItems.forEach(function (mItem) {
          var mCount = parseInt(mItem.count || mItem.parcelCount, 10) || 1;
          for (var mp = 1; mp <= mCount; mp++) {
            allParcelsHTML.push(buildParcelLabelHTML({
              orderCode: mItem.orderCode || state.shippingOrderCode,
              senderName: mItem.senderName !== undefined ? mItem.senderName : state.shippingSenderName,
              senderPhone: mItem.senderPhone !== undefined ? mItem.senderPhone : state.shippingSenderPhone,
              receiverName: mItem.receiverName || state.shippingReceiverName,
              receiverPhone: mItem.receiverPhone || state.shippingReceiverPhone,
              receiverAddress: mItem.receiverAddress || state.shippingReceiverAddress,
              parcelCount: mCount
            }, mp, mCount, false));
          }
        });
      } else {
        // Phiếu kiện tổng kẹp HĐ lưu kho (in đầu tiên)
        // Khi bật tùy chọn shippingIncludeStorage, hiển thị trực tiếp trên bản xem trước
        // và in ra đầu tiên để nhân viên nhìn thấy ngay, không bị nhầm lẫn
        if (hasStorageLabel) {
          allParcelsHTML.push(buildParcelLabelHTML({
            orderCode: state.shippingOrderCode,
            senderName: state.shippingSenderName,
            senderPhone: state.shippingSenderPhone,
            receiverName: state.shippingReceiverName,
            receiverPhone: state.shippingReceiverPhone,
            receiverAddress: state.shippingReceiverAddress,
            parcelCount: totalParcelsCount
          }, 0, totalParcelsCount, true));
        }

        // Danh sách tem kiện hàng dán thùng (Kiện 1 đến N)
        for (var pIdx = 1; pIdx <= totalParcelsCount; pIdx++) {
          allParcelsHTML.push(buildParcelLabelHTML({
            orderCode: state.shippingOrderCode,
            senderName: state.shippingSenderName,
            senderPhone: state.shippingSenderPhone,
            receiverName: state.shippingReceiverName,
            receiverPhone: state.shippingReceiverPhone,
            receiverAddress: state.shippingReceiverAddress,
            parcelCount: totalParcelsCount
          }, pIdx, totalParcelsCount, false));
        }
      }

      var totalPages = Math.ceil(allParcelsHTML.length / density);
      var remaining = allParcelsHTML.slice();

      for (var page = 1; page <= totalPages; page++) {
        var pageParcels = remaining.splice(0, density);

        var pageCard = document.createElement('div');
        pageCard.className = 'page-card';

        var badgeDesc = (page === 1 && hasStorageLabel)
          ? ' - gồm 1 phiếu kẹp HĐ'
          : '';

        var badge = document.createElement('div');
        badge.className = 'page-header-badge app-chrome';
        badge.innerHTML = '<span class="badge-num">TỜ A4 SỐ ' + page + ' / ' + totalPages + '</span>' +
                          '<span class="badge-count">(Chứa ' + pageParcels.length + ' thẻ' + badgeDesc + ')</span>';

        var frame = document.createElement('div');
        frame.className = 'sheet-frame';
        frame.setAttribute('role', 'img');
        frame.setAttribute('aria-label', 'Tờ A4 số ' + page + ' trên ' + totalPages + ', ' + pageParcels.length + ' thẻ');

        var sheet = document.createElement('div');
        sheet.className = 'sheet';

        var grid = document.createElement('div');
        grid.className = 'parcel-strip-grid';
        grid.setAttribute('data-per-page', String(density));
        grid.innerHTML = pageParcels.join('');

        sheet.appendChild(grid);
        frame.appendChild(sheet);
        pageCard.appendChild(badge);
        pageCard.appendChild(frame);
        stage.appendChild(pageCard);
      }

      if (!isPrinting) {
        adjustPreviewScale();
      }
      return totalPages;
    }

    var isXp = (state.printer === 'xprinter');

    // Kiểm tra xem máy in, danh mục hoặc chế độ in có thay đổi so với stage hiện tại hay không
    var prevPrinter = stage.getAttribute('data-printer');
    var prevCat = stage.getAttribute('data-cat');
    var prevMode = stage.getAttribute('data-mode');
    var isConfigChanged = (prevPrinter !== state.printer || prevCat !== state.category || prevMode !== state.mode);

    // 1. NẾU IN BẰNG XPRINTER XP-365B (TEM CUỘN NHIỆT 58x40mm BÓC DÁN NGAY)
    if (isXp) {
      var n = (state.mode === 'single') ? (parseInt(state.count, 10) || 0) : 0;
      if (state.mode === 'single' && (isNaN(n) || n < 1)) n = 0;

      // Tối ưu DOM khi ở chế độ in đồng loạt: Cập nhật trực tiếp, chống giật cuộn / nhảy layout
      var isSingleMatch = (!isConfigChanged &&
                           stage.getAttribute('data-mode') === 'single' &&
                           stage.getAttribute('data-printer') === 'xprinter' &&
                           stage.getAttribute('data-cat') === state.category &&
                           stage.children.length > 0 &&
                           stage.firstElementChild &&
                           stage.firstElementChild.classList.contains('roll-label-card'));

      if (state.mode === 'single' && isSingleMatch && n > 0) {
        var currentCards = stage.children;
        var diff = n - currentCards.length;
        var labelDesc = (state.category === 'plastic-box') ? (state.plasticCode || 'Hộp Nhựa GPPS') : ('Hũ ' + (state.capacity || '...') + ' ml');

        if (diff > 0) {
          var frag = document.createDocumentFragment();
          for (var i = currentCards.length; i < n; i++) {
            var newCard = document.createElement('div');
            newCard.className = 'roll-label-card';
            newCard.innerHTML =
              '<div class="page-header-badge app-chrome">' +
                '<span class="badge-num">TEM CUỘN SỐ ' + (i + 1) + ' / ' + n + '</span>' +
                '<span class="badge-count">(58×40mm • ' + labelDesc + ')</span>' +
              '</div>' +
              '<div class="roll-frame" role="img" aria-label="Tem cuộn số ' + (i + 1) + ' trên ' + n + ', khổ 58x40mm">' +
                buildRollLabelHTML(state.capacity, state.packing, n > 1 ? ((i + 1) + '/' + n) : '') +
              '</div>';
            frag.appendChild(newCard);
          }
          stage.appendChild(frag);
        } else if (diff < 0) {
          for (var k = 0; k < -diff; k++) {
            stage.removeChild(stage.lastElementChild);
          }
        }

        // Cập nhật lại số tem trên badge và nội dung nếu đổi thuộc tính
        var allCards = stage.children;
        var contentKey = (state.category || 'glass-jar') + '|' +
          (state.capacity || '') + '|' + (state.packing || '') + '|' + (state.cbNumber || '') + '|' +
          (state.plasticCode || '') + '|' + (state.plasticSize || '') + '|' + (state.plasticPacking || '') + '|' + (state.plasticPackUnit || '') + '|' +
          (state.font || '') + '|' + n;
        for (var j = 0; j < allCards.length; j++) {
          var c = allCards[j];
          var badgeNum = c.querySelector('.badge-num');
          if (badgeNum) badgeNum.textContent = 'TEM CUỘN SỐ ' + (j + 1) + ' / ' + n;
          var badgeCount = c.querySelector('.badge-count');
          if (badgeCount) badgeCount.textContent = '(58×40mm • ' + labelDesc + ')';
          var frame = c.querySelector('.roll-frame');
          var cardContentKey = contentKey + '|' + (j + 1);
          if (frame && frame.getAttribute('data-content-key') !== cardContentKey) {
            frame.innerHTML = buildRollLabelHTML(state.capacity, state.packing, n > 1 ? ((j + 1) + '/' + n) : '');
            frame.setAttribute('data-content-key', cardContentKey);
          }
        }

        adjustPreviewScale();
        return n;
      }

      // Xây dựng lại danh sách nếu chuyển tab hoặc thay đổi máy in
      stage.innerHTML = '';
      stage.setAttribute('data-mode', state.mode);
      stage.setAttribute('data-printer', state.printer);
      stage.setAttribute('data-cat', state.category);

      var rollItems = [];
      if (state.mode === 'single') {
        for (var idxSingle = 0; idxSingle < n; idxSingle++) {
          var tag = (n > 1) ? ((idxSingle + 1) + '/' + n) : '';
          rollItems.push({
            capacity: state.capacity,
            packing: state.packing,
            html: buildRollLabelHTML(state.capacity, state.packing, tag),
            index: idxSingle + 1,
            tag: tag
          });
        }
      } else {
        var totalMixedCount = 0;
        state.mixedItems.forEach(function (it) { totalMixedCount += it.count; });

        var idxMixed = 1;
        state.mixedItems.forEach(function (item) {
          for (var k = 0; k < item.count; k++) {
            var tagMixed = (totalMixedCount > 1) ? (idxMixed + '/' + totalMixedCount) : '';
            var htmlRoll = (item.type === 'plastic-box' || state.category === 'plastic-box')
              ? buildPlasticRollLabelHTML(tagMixed, item)
              : buildRollLabelHTML(item.capacity, item.packing, tagMixed);
            rollItems.push({
              capacity: item.capacity,
              packing: item.packing,
              html: htmlRoll,
              index: idxMixed++,
              tag: tagMixed
            });
          }
        });
      }

      var totalRolls = rollItems.length;
      if (totalRolls === 0) {
        stage.innerHTML = '<div style="padding:40px 20px; text-align:center; color:var(--text-muted); font-size:14px;">Chưa có tem nào cần in. Vui lòng nhập số lượng hoặc thêm loại tem.</div>';
        return 0;
      }

      var contentKeyInitial = (state.category || 'glass-jar') + '|' +
        (state.capacity || '') + '|' + (state.packing || '') + '|' + (state.cbNumber || '') + '|' +
        (state.plasticCode || '') + '|' + (state.plasticSize || '') + '|' + (state.plasticPacking || '') + '|' + (state.plasticPackUnit || '') + '|' +
        (state.font || '') + '|' + totalRolls;
      var labelDescInitial = (state.category === 'plastic-box') ? (state.plasticCode || 'Hộp Nhựa GPPS') : ('Hũ ' + (state.capacity || '...') + ' ml');
      rollItems.forEach(function (item) {
        var card = document.createElement('div');
        card.className = 'roll-label-card';

        var badge = document.createElement('div');
        badge.className = 'page-header-badge app-chrome';
        badge.innerHTML = '<span class="badge-num">TEM CUỘN SỐ ' + item.index + ' / ' + totalRolls + '</span>' +
                          '<span class="badge-count">(58×40mm • ' + labelDescInitial + ')</span>';

        var frame = document.createElement('div');
        frame.className = 'roll-frame';
        frame.setAttribute('role', 'img');
        frame.setAttribute('aria-label', 'Tem cuộn số ' + item.index + ' trên ' + totalRolls + ', khổ 58x40mm');
        frame.setAttribute('data-content-key', contentKeyInitial + '|' + item.index);
        frame.innerHTML = item.html;

        card.appendChild(badge);
        card.appendChild(frame);
        stage.appendChild(card);
      });

      adjustPreviewScale();
      return totalRolls;
    }

    // 2. NẾU IN BẰNG CANON LBP6030 (GIẤY A4 NHIỀU TEM/TRANG)
    // Luôn dọn sạch stage để ngăn hoàn toàn tình trạng sót tem cuộn hoặc chồng chéo các trang cũ
    stage.innerHTML = '';
    stage.setAttribute('data-mode', state.mode);
    stage.setAttribute('data-printer', state.printer);
    stage.setAttribute('data-cat', state.category);

    var per = parseInt(state.perPage, 10) || 10;
    var allLabelsHTML = [];

    if (state.mode === 'single') {
      var nA4 = parseInt(state.count, 10);
      if (isNaN(nA4) || nA4 < 1) nA4 = 0;
      for (var i = 0; i < nA4; i++) {
        var tagA4 = (nA4 > 1) ? ((i + 1) + '/' + nA4) : '';
        allLabelsHTML.push(buildSingleLabelHTML(state.capacity, state.packing, tagA4));
      }
    } else {
      var totalMixedA4 = 0;
      state.mixedItems.forEach(function (it) { totalMixedA4 += it.count; });

      var currA4Idx = 1;
      state.mixedItems.forEach(function (item) {
        for (var k = 0; k < item.count; k++) {
          var tagMixedA4 = (totalMixedA4 > 1) ? (currA4Idx + '/' + totalMixedA4) : '';
          if (item.type === 'plastic-box' || state.category === 'plastic-box') {
            allLabelsHTML.push(buildPlasticSingleLabelHTML(tagMixedA4, item));
          } else {
            allLabelsHTML.push(buildSingleLabelHTML(item.capacity, item.packing, tagMixedA4));
          }
          currA4Idx++;
        }
      });
    }

    var totalLabels = allLabelsHTML.length;
    if (totalLabels === 0) {
      stage.innerHTML = '<div style="padding:40px 20px; text-align:center; color:var(--text-muted); font-size:14px;">Chưa có tem nào cần in. Vui lòng nhập số lượng hoặc thêm loại tem.</div>';
      return 0;
    }

    var totalPages = Math.ceil(totalLabels / per);
    var remainingLabels = allLabelsHTML.slice();

    for (var page = 1; page <= totalPages; page++) {
      var labelsThisPage = remainingLabels.splice(0, per);

      var pageCard = document.createElement('div');
      pageCard.className = 'page-card';

      var badge = document.createElement('div');
      badge.className = 'page-header-badge app-chrome';
      badge.innerHTML = '<span class="badge-num">TỜ A4 SỐ ' + page + ' / ' + totalPages + '</span>' +
                        '<span class="badge-count">(Chứa ' + labelsThisPage.length + ' tem)</span>';

      var frame = document.createElement('div');
      frame.className = 'sheet-frame';
      frame.setAttribute('role', 'img');
      frame.setAttribute('aria-label', 'Trang ' + page + ' trên ' + totalPages + ', ' + labelsThisPage.length + ' tem');

      var sheet = document.createElement('div');
      sheet.className = 'sheet';

      var grid = document.createElement('div');
      grid.className = 'label-grid';
      grid.setAttribute('data-per-page', String(per));
      grid.innerHTML = labelsThisPage.join('');

      sheet.appendChild(grid);
      frame.appendChild(sheet);
      pageCard.appendChild(badge);
      pageCard.appendChild(frame);
      stage.appendChild(pageCard);
    }

    adjustPreviewScale();
    return totalPages;
  }

  /* Tự động căn chỉnh tỷ lệ xem trước (Hỗ trợ cả tem cuộn 58x40mm lưới 3 tem và tờ A4) */
  function adjustPreviewScale() {
    var stage = $('stage');
    var rightPanel = document.querySelector('.right-preview-panel');
    if (!stage || !rightPanel) return;

    var isMobile = (window.innerWidth <= 899);
    var viewportW = Math.min(window.innerWidth || 360, document.documentElement.clientWidth || 360);

    if (state.printer === 'xprinter') {
      var mmToPx = 96 / 25.4;
      var cardW = 58 * mmToPx; // ≈ 219.2px
      var rollScale = 1.25;

      if (state.zoom === 'fit') {
        var availableW = isMobile ? (viewportW - 24) : (rightPanel.clientWidth - 56);
        if (availableW >= 880) {
          // Lưới 3 tem / hàng trên màn hình desktop
          rollScale = Math.min(1.30, Math.max(0.95, (availableW - 54) / (3 * cardW)));
        } else if (availableW >= 560) {
          // Lưới 2 tem / hàng trên tablet hoặc màn hình vừa
          rollScale = Math.min(1.25, Math.max(0.90, (availableW - 36) / (2 * cardW)));
        } else {
          // 1 tem / hàng trên điện thoại
          rollScale = Math.min(1.20, Math.max(0.80, availableW / cardW));
        }
      } else if (state.zoom === 1.0 || state.zoom === '1.0') {
        rollScale = 1.0;
      } else {
        rollScale = parseFloat(state.zoom) || 1.25;
      }
      stage.style.setProperty('--scale', rollScale.toFixed(3));
      return;
    }

    // Xử lý tờ A4 (Canon / Brother / Shipping Label)
    var mmToPx = 96 / 25.4;
    var a4WidthPx = 210 * mmToPx; // ≈ 793.7px

    var scale = 0.85;

    if (state.zoom === 'fit') {
      // Trên mobile: lấy chiều rộng thực tế của màn hình trừ lề đệm 24px (12px mỗi bên)
      // Trên desktop: lấy chiều rộng khung bên phải trừ padding 48px
      var availableWidth = isMobile ? Math.max(260, viewportW - 24) : (rightPanel.clientWidth - 48);
      // Đảm bảo tờ A4 luôn nằm gọn 100% trong khung nhìn màn hình, không bao giờ tràn ngang
      var maxFitScale = isMobile ? 0.90 : 0.96;
      scale = Math.min(maxFitScale, Math.max(0.25, availableWidth / a4WidthPx));
    } else if (state.zoom === 1.0 || state.zoom === '1.0') {
      scale = 1.0;
    } else {
      scale = parseFloat(state.zoom) || (isMobile ? 0.42 : 0.85);
    }

    stage.style.setProperty('--scale', scale.toFixed(4));
  }

  /* Các nút điều khiển phóng to / thu nhỏ bản xem trước */
  $('btn-zoom-out').addEventListener('click', function () {
    var current = parseFloat(getComputedStyle($('stage')).getPropertyValue('--scale')) || 0.85;
    state.zoom = Math.max(0.25, current - 0.08).toFixed(2);
    adjustPreviewScale();
  });

  $('btn-zoom-in').addEventListener('click', function () {
    var current = parseFloat(getComputedStyle($('stage')).getPropertyValue('--scale')) || 0.85;
    state.zoom = Math.min(1.5, current + 0.08).toFixed(2);
    adjustPreviewScale();
  });

  $('btn-zoom-100').addEventListener('click', function () {
    state.zoom = 1.0;
    adjustPreviewScale();
  });

  $('btn-zoom-fit').addEventListener('click', function () {
    state.zoom = 'fit';
    adjustPreviewScale();
  });

  /* ---------- Đồng bộ dữ liệu & Giao diện ---------- */
  function syncUI(updateInputElements) {
    if (updateInputElements) {
      if ($('count')) $('count').value = state.count;
      if ($('capacity')) $('capacity').value = state.capacity;
      if ($('packing')) $('packing').value = state.packing;
      if ($('cb-number')) $('cb-number').value = state.cbNumber;
      if ($('plastic-code')) $('plastic-code').value = state.plasticCode || 'T.1688';
      if ($('plastic-size')) {
        var sVal = state.plasticSize || '200 × 73 mm';
        if (sVal.startsWith('Ø') || sVal.startsWith('ø')) sVal = sVal.substring(1).trim();
        $('plastic-size').value = sVal;
        var pPrefix = $('plastic-size-prefix');
        if (pPrefix) {
          var countMul = (sVal.match(/×|x/g) || []).length;
          pPrefix.style.display = (countMul >= 2) ? 'none' : 'grid';
        }
      }
      if ($('plastic-packing')) $('plastic-packing').value = state.plasticPacking || '28';
      var isBundleUnit = (state.plasticPackUnit === 'cây/kiện');
      var wrapBundle = $('wrap-plastic-bundle');
      if (wrapBundle) wrapBundle.style.display = isBundleUnit ? 'block' : 'none';
      if ($('plastic-bundle')) $('plastic-bundle').value = state.plasticBundle || '3';
      var unitSuffix = $('plastic-unit-suffix');
      if (unitSuffix) unitSuffix.textContent = 'hộp/cây';
      var unitToggle = $('plastic-unit-toggle');
      if (unitToggle) {
        var segBtns = unitToggle.querySelectorAll('.seg-btn');
        segBtns.forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-unit') === (state.plasticPackUnit || 'hộp/cây'));
        });
      }
      var plasticPackingHint = $('plastic-packing-hint');
      if (plasticPackingHint) {
        if (isBundleUnit) {
          plasticPackingHint.innerHTML = 'Trên tem sẽ ghi: <b>Quy cách: ' + (state.plasticPacking || '28') + ' hộp/cây, ' + (state.plasticBundle || '3') + ' cây/kiện</b>';
        } else {
          plasticPackingHint.innerHTML = 'Trên tem sẽ ghi: <b>Quy cách: ' + (state.plasticPacking || '28') + ' hộp/cây</b>';
        }
      }
      // Thông số Phiếu kiện chành xe
      if ($('shipping-order-code')) $('shipping-order-code').value = state.shippingOrderCode || '33922';
      if ($('shipping-parcel-count')) $('shipping-parcel-count').value = state.shippingParcelCount || '3';
      if ($('shipping-receiver-name')) $('shipping-receiver-name').value = state.shippingReceiverName || '';
      if ($('shipping-receiver-phone')) $('shipping-receiver-phone').value = state.shippingReceiverPhone || '';
      if ($('shipping-receiver-address')) $('shipping-receiver-address').value = state.shippingReceiverAddress || '';
      var isSenderNone = (state.shippingSenderMode === 'none');
      var isSenderDtl = (state.shippingSenderMode === 'dtl');
      if ($('btn-sender-dtl')) $('btn-sender-dtl').classList.toggle('active', isSenderDtl);
      if ($('btn-sender-none')) $('btn-sender-none').classList.toggle('active', isSenderNone);
      var wrapSenderInputs = $('wrap-sender-inputs');
      if (wrapSenderInputs) wrapSenderInputs.style.display = isSenderNone ? 'none' : 'grid';
      if ($('shipping-sender-name')) $('shipping-sender-name').value = state.shippingSenderName || '';
      if ($('shipping-sender-phone')) $('shipping-sender-phone').value = state.shippingSenderPhone || '';
      var shipSenderHint = $('shipping-sender-hint');
      if (shipSenderHint) {
        if (isSenderNone) {
          shipSenderHint.innerHTML = 'Trên phiếu sẽ: <b>Không in thông tin người gửi</b>.';
        } else if (isSenderDtl) {
          shipSenderHint.innerHTML = 'Người gửi cố định: <b>DTL - 0858 105 272</b>';
        } else {
          shipSenderHint.innerHTML = 'Người gửi tùy chỉnh: <b>' + (state.shippingSenderName || '...') + (state.shippingSenderPhone ? (' - ' + state.shippingSenderPhone) : '') + '</b>';
        }
      }
      if ($('shipping-numbering-toggle')) $('shipping-numbering-toggle').checked = !!state.shippingNumbering;
      if ($('shipping-storage-toggle')) $('shipping-storage-toggle').checked = (state.shippingIncludeStorage !== false);
      var shipRecHint = $('shipping-receiver-hint');
      if (shipRecHint) {
        shipRecHint.innerHTML = 'Trên phiếu sẽ ghi: <b>Gửi Về: ' + (state.shippingReceiverAddress || '...') + '</b>';
      }
      var shipDensityHint = $('shipping-density-hint');
      if (shipDensityHint) {
        var dMap = {
          '5': '5 thẻ/A4: Khổ lớn (196×52mm), chữ to rõ nhất.',
          '6': '6 thẻ/A4: Khổ rộng (196×43mm), chữ lớn dễ đọc.',
          '7': '7 thẻ/A4: Khổ vừa (196×36.5mm), vừa vặn thanh thoát.',
          '8': '8 thẻ/A4 (Chuẩn mỏng): Dạng thẻ mỏng trải rộng 196mm, chữ to rõ & tiết kiệm giấy.',
          '9': '9 thẻ/A4: Khổ mỏng (196×28mm), tiết kiệm giấy.',
          '10': '10 thẻ/A4 (Tiết kiệm nhất): Dạng dải mỏng (196×25.5mm), in được nhiều thẻ nhất trên 1 tờ.'
        };
        var curD = state.shippingDensity || '8';
        shipDensityHint.innerHTML = dMap[curD] || (curD + ' thẻ/A4');
      }
    }

    var cat = state.category || 'glass-jar';
    var btnGlass = $('cat-glass-jar');
    var btnPlastic = $('cat-plastic-box');
    var btnShipping = $('cat-shipping-label');
    var groupGlass = $('group-glass-jar');
    var groupPlastic = $('group-plastic-box');
    var groupShipping = $('group-shipping-label');
    var fieldCb = $('field-cb-number');
    var fieldGeneralCount = $('field-general-count');
    var fieldA4Density = $('field-a4-density');

    if (btnGlass) {
      btnGlass.classList.toggle('active', cat === 'glass-jar');
      if (cat === 'glass-jar') btnGlass.setAttribute('aria-current', 'page');
      else btnGlass.removeAttribute('aria-current');
    }
    if (btnPlastic) {
      btnPlastic.classList.toggle('active', cat === 'plastic-box');
      if (cat === 'plastic-box') btnPlastic.setAttribute('aria-current', 'page');
      else btnPlastic.removeAttribute('aria-current');
    }
    if (btnShipping) {
      btnShipping.classList.toggle('active', cat === 'shipping-label');
      if (cat === 'shipping-label') btnShipping.setAttribute('aria-current', 'page');
      else btnShipping.removeAttribute('aria-current');
    }
    if (groupGlass) groupGlass.style.display = (cat === 'glass-jar') ? 'block' : 'none';
    if (groupPlastic) groupPlastic.style.display = (cat === 'plastic-box') ? 'block' : 'none';
    if (groupShipping) groupShipping.style.display = (cat === 'shipping-label') ? 'block' : 'none';
    var mixGlass = $('mixed-group-glass');
    var mixPlastic = $('mixed-group-plastic');
    var mixShipping = $('mixed-group-shipping');
    if (mixGlass) mixGlass.style.display = (cat === 'glass-jar') ? 'block' : 'none';
    if (mixPlastic) mixPlastic.style.display = (cat === 'plastic-box') ? 'block' : 'none';
    if (mixShipping) mixShipping.style.display = (cat === 'shipping-label') ? 'block' : 'none';
    var panelTitle = $('panel-title-text');
    if (panelTitle) {
      if (state.mode === 'single') {
        panelTitle.textContent = 'Thông Số In Đồng Loạt';
      } else {
        panelTitle.textContent = (cat === 'plastic-box')
          ? 'Ghép Nhiều Mã Hộp Nhựa'
          : (cat === 'shipping-label' ? 'Ghép Nhiều Đơn Kiện' : 'Ghép Nhiều Loại Hũ');
      }
    }
    if (fieldCb) fieldCb.style.display = (cat === 'glass-jar') ? 'block' : 'none';
    if (fieldGeneralCount) fieldGeneralCount.style.display = (cat === 'shipping-label') ? 'none' : 'block';

    var isXp = (state.printer === 'xprinter');
    if (fieldA4Density) fieldA4Density.style.display = (cat === 'shipping-label' || isXp) ? 'none' : 'block';
    var fieldShipDensity = $('field-shipping-density');
    if (fieldShipDensity) fieldShipDensity.style.display = (cat === 'shipping-label') ? 'block' : 'none';

    var per = parseInt(state.perPage, 10) || 10;
    var totalLabels = 0;

    if (cat === 'shipping-label') {
      var nShip = parseInt(state.shippingParcelCount, 10);
      var parcelsCount = (isNaN(nShip) || nShip < 1) ? 1 : nShip;
      var hasStorage = (state.shippingIncludeStorage !== false);
      if (state.mode === 'mixed') {
        totalLabels = 0;
        state.mixedItems.forEach(function (m) {
          totalLabels += parseInt(m.count || m.parcelCount, 10) || 1;
        });
        renderMixedItemsList();
      } else {
        totalLabels = parcelsCount + (hasStorage ? 1 : 0);
      }
      var sDens = parseInt(state.shippingDensity, 10) || 8;
      var totalPages = totalLabels ? Math.ceil(totalLabels / sDens) : 0;

      var summaryText = hasStorage
        ? parcelsCount + ' kiện (+ 1 phiếu kẹp HĐ) • ' + totalPages + ' tờ A4 (' + (state.a4Brand || 'A4') + ')'
        : parcelsCount + ' kiện • ' + totalPages + ' tờ A4 (' + (state.a4Brand || 'A4') + ')';

      if ($('badge-summary')) $('badge-summary').textContent = summaryText;

      var previewTitle = document.querySelector('.preview-title span');
      if (previewTitle) {
        previewTitle.textContent = 'Bản Xem Trước Phiếu Kiện Chành Xe (' + (state.a4Brand || 'A4') + ')';
      }

      if ($('page-count-label')) {
        $('page-count-label').textContent = totalPages + ' tờ A4 (' + totalLabels + ' thẻ' + (hasStorage ? ': ' + parcelsCount + ' kiện + 1 kẹp HĐ' : '') + ')';
      }

      var printBtn = $('print-btn');
      if (printBtn) {
        printBtn.disabled = (totalLabels === 0);
        var btnSpan = printBtn.querySelector('span');
        if (btnSpan) {
          btnSpan.textContent = 'IN PHIẾU KIỆN (' + (state.a4Brand || 'A4') + ' - Ctrl + P)';
        }
        if (hasStorage) {
          printBtn.title = 'In ' + parcelsCount + ' kiện + 1 phiếu tổng kẹp HĐ lưu kho ra máy in ' + (state.a4Brand || 'A4');
        } else {
          printBtn.title = 'In ' + parcelsCount + ' kiện ra máy in ' + (state.a4Brand || 'A4');
        }
      }

      renderPreviewSheets();
      updateAllChips();
      saveState();
      return;
    }

    if (state.mode === 'single') {
      var n = parseInt(state.count, 10);
      totalLabels = (isNaN(n) || n < 1) ? 0 : n;

      var countWrap = $('count-wrap');
      var countHint = $('count-hint');
      var pages = totalLabels ? Math.ceil(totalLabels / per) : 0;

      if (!totalLabels) {
        if (countWrap) countWrap.setAttribute('data-invalid', 'true');
        if (countHint) {
          countHint.className = 'error-msg';
          countHint.textContent = 'Vui lòng nhập số tem từ 1 đến ' + MAX_LABELS;
        }
      } else {
        if (countWrap) countWrap.removeAttribute('data-invalid');
        if (countHint) {
          countHint.className = 'hint';
          if (isXp) {
            countHint.innerHTML = 'Máy Xprinter sẽ in liên tục <b>' + totalLabels + ' tem cuộn (58×40mm)</b> bóc dán ngay';
          } else {
            countHint.innerHTML = 'Tự động chia thành <b>' + pages + ' tờ A4</b> (' + per + ' tem/tờ)';
          }
        }
      }

      if ($('packing-hint')) {
        $('packing-hint').innerHTML = 'Trên tem sẽ ghi: <b>Quy cách đóng gói: ' + formatPackingString(state.packing) + '</b>';
      }
    } else {
      // Mixed mode
      state.mixedItems.forEach(function (it) {
        totalLabels += it.count;
      });
      renderMixedItemsList();
    }

    var totalPages = totalLabels ? (isXp ? totalLabels : Math.ceil(totalLabels / per)) : 0;
    var summaryText = '';
    if (totalLabels) {
      summaryText = isXp ? (totalLabels + ' tem cuộn • 58×40mm') : (totalLabels + ' tem • ' + totalPages + ' tờ A4');
    } else {
      summaryText = 'Chưa có tem in';
    }
    
    if ($('badge-summary')) $('badge-summary').textContent = summaryText;

    updateRollPrinterUI();

    var readyRollNames = Array.isArray(state.readyRollPrinters) ? state.readyRollPrinters : [];
    var isParallelRoll = isXp && readyRollNames.length >= 2 && (state.rollDispatchMode === 'auto' || !state.rollDispatchMode);
    var activeRollDesc = isParallelRoll
      ? 'Song song 2 máy (58×40mm)'
      : (state.rollDispatchMode && state.rollDispatchMode !== 'auto'
          ? state.rollDispatchMode + ' 58×40'
          : (readyRollNames[0] ? (readyRollNames[0] + ' 58×40') : 'Xprinter 58×40mm'));

    var previewTitle = document.querySelector('.preview-title span');
    if (previewTitle) {
      previewTitle.textContent = isXp
        ? ('Bản Xem Trước Cuộn Tem 58×40mm (' + (isParallelRoll ? 'Xprinter + KPOS Song song' : (readyRollNames[0] || 'Xprinter XP-365B')) + ')')
        : ('Bản Xem Trước Tờ Giấy A4 (' + (state.a4PrinterName || state.a4Brand + ' A4') + ')');
    }

    if ($('page-count-label')) {
      if (!totalLabels) {
        $('page-count-label').textContent = '';
      } else if (isXp) {
        $('page-count-label').textContent = totalLabels + ' tem cuộn (58×40mm)';
      } else {
        $('page-count-label').textContent = totalPages + ' tờ A4 (Tổng ' + totalLabels + ' tem)';
      }
    }

    var printBtn = $('print-btn');
    if (printBtn) {
      printBtn.disabled = (totalLabels === 0);
      var btnSpan = printBtn.querySelector('span');
      if (btnSpan) {
        if (window.__IS_REMOTE_MOBILE__) {
          btnSpan.textContent = isXp ? ('GỬI IN (' + activeRollDesc + ')') : ('GỬI IN TỚI MÁY TÍNH (' + (state.a4Brand || 'A4') + ')');
        } else {
          btnSpan.textContent = isXp ? ('IN TEM CUỘN (' + activeRollDesc + ')') : ('IN TEM NGAY (' + (state.a4Brand || 'A4') + ')');
        }
      }
    }

    var cancelBtn = $('cancel-print-btn');
    if (cancelBtn) {
      var showCancel = isXp && (state.category !== 'shipping-label') && (location.protocol.startsWith('http') || window.__SERVER_AVAILABLE__);
      cancelBtn.style.display = showCancel ? 'inline-flex' : 'none';
    }

    renderPreviewSheets();
    updateAllChips();
    saveState();
  }

  /* ---------- Lắng nghe sự kiện người dùng ---------- */
  function filterDigitsOnly(str) {
    return (str || '').replace(/\D+/g, '');
  }

  function bindInputEvents() {
    var countInput = $('count');
    if (countInput) {
      countInput.addEventListener('input', function (e) {
        var val = filterDigitsOnly(e.target.value);
        if (val.length > 4) val = val.slice(0, 4);
        e.target.value = val;
        state.count = val;
        syncUI(false);
      });
    }

    var capInput = $('capacity');
    if (capInput) {
      capInput.addEventListener('input', function (e) {
        var val = filterDigitsOnly(e.target.value);
        if (val.length > 5) val = val.slice(0, 5);
        e.target.value = val;
        state.capacity = val;
        syncUI(false);
      });
    }

    var packInput = $('packing');
    if (packInput) {
      packInput.addEventListener('input', function (e) {
        var val = filterDigitsOnly(e.target.value);
        if (val.length > 5) val = val.slice(0, 5);
        e.target.value = val;
        state.packing = val;
        syncUI(false);
      });
    }

    var cbInput = $('cb-number');
    if (cbInput) {
      cbInput.addEventListener('input', function (e) {
        state.cbNumber = e.target.value.trim();
        syncUI(false);
      });
    }

    // Chuyển đổi loại hàng hóa (Hũ thủy tinh / Hộp nhựa GPPS)
    var catGlass = $('cat-glass-jar');
    if (catGlass) {
      catGlass.addEventListener('click', function () {
        state.category = 'glass-jar';
        syncUI(true);
      });
    }
    var catPlastic = $('cat-plastic-box');
    if (catPlastic) {
      catPlastic.addEventListener('click', function () {
        state.category = 'plastic-box';
        syncUI(true);
      });
    }
    var catShipping = $('cat-shipping-label');
    if (catShipping) {
      catShipping.addEventListener('click', function () {
        state.category = 'shipping-label';
        if (window.innerWidth <= 899) {
          state.zoom = 'fit';
        }
        setPrinter('canon');
        syncUI(true);
      });
    }

    // Các trường thông số Phiếu kiện chành xe
    var shipHdInput = $('shipping-order-code');
    if (shipHdInput) {
      shipHdInput.addEventListener('input', function (e) {
        state.shippingOrderCode = e.target.value.trim();
        syncUI(false);
      });
    }

    var shipParcelInput = $('shipping-parcel-count');
    if (shipParcelInput) {
      shipParcelInput.addEventListener('input', function (e) {
        var val = filterDigitsOnly(e.target.value);
        if (val.length > 4) val = val.slice(0, 4);
        e.target.value = val;
        state.shippingParcelCount = val;
        syncUI(false);
      });
    }

    var btnShipMinus = $('btn-shipping-minus');
    if (btnShipMinus) {
      btnShipMinus.addEventListener('click', function () {
        var cur = parseInt(state.shippingParcelCount, 10) || 1;
        state.shippingParcelCount = String(Math.max(1, cur - 1));
        syncUI(true);
      });
    }

    var btnShipPlus = $('btn-shipping-plus');
    if (btnShipPlus) {
      btnShipPlus.addEventListener('click', function () {
        var cur = parseInt(state.shippingParcelCount, 10) || 1;
        state.shippingParcelCount = String(Math.min(999, cur + 1));
        syncUI(true);
      });
    }

    var btnShipPlus5 = $('btn-shipping-plus5');
    if (btnShipPlus5) {
      btnShipPlus5.addEventListener('click', function () {
        var cur = parseInt(state.shippingParcelCount, 10) || 1;
        state.shippingParcelCount = String(Math.min(999, cur + 5));
        syncUI(true);
      });
    }

    var shipNumToggle = $('shipping-numbering-toggle');
    if (shipNumToggle) {
      shipNumToggle.addEventListener('change', function (e) {
        state.shippingNumbering = e.target.checked;
        syncUI(false);
      });
    }

    var shipStorageToggle = $('shipping-storage-toggle');
    if (shipStorageToggle) {
      shipStorageToggle.addEventListener('change', function (e) {
        state.shippingIncludeStorage = e.target.checked;
        syncUI(false);
      });
    }

    var shipRecName = $('shipping-receiver-name');
    if (shipRecName) {
      shipRecName.addEventListener('input', function (e) {
        state.shippingReceiverName = e.target.value;
        syncUI(false);
      });
    }

    var shipRecPhone = $('shipping-receiver-phone');
    if (shipRecPhone) {
      shipRecPhone.addEventListener('input', function (e) {
        state.shippingReceiverPhone = e.target.value;
        syncUI(false);
      });
    }

    var shipRecAddr = $('shipping-receiver-address');
    if (shipRecAddr) {
      shipRecAddr.addEventListener('input', function (e) {
        state.shippingReceiverAddress = e.target.value;
        syncUI(false);
      });
    }

    function saveSenderInfo() {
      try {
        localStorage.setItem('tem.shippingSender', JSON.stringify({
          mode: state.shippingSenderMode || 'dtl',
          name: state.shippingSenderName,
          phone: state.shippingSenderPhone
        }));
      } catch (e) {}
    }

    var btnSenderDtl = $('btn-sender-dtl');
    if (btnSenderDtl) {
      btnSenderDtl.addEventListener('click', function () {
        state.shippingSenderMode = 'dtl';
        state.shippingSenderName = 'DTL';
        state.shippingSenderPhone = '0858105272';
        saveSenderInfo();
        syncUI(true);
        showToast('🏢 Đã chọn người gửi: <b>DTL - 0858 105 272</b>', 2500);
      });
    }

    var btnSenderNone = $('btn-sender-none');
    if (btnSenderNone) {
      btnSenderNone.addEventListener('click', function () {
        state.shippingSenderMode = 'none';
        state.shippingSenderName = '';
        state.shippingSenderPhone = '';
        saveSenderInfo();
        syncUI(true);
        showToast('🚫 Đã chọn: <b>Không để thông tin người gửi</b> trên tem', 2500);
      });
    }

    var shipSendName = $('shipping-sender-name');
    if (shipSendName) {
      shipSendName.addEventListener('input', function (e) {
        state.shippingSenderName = e.target.value;
        state.shippingSenderMode = (state.shippingSenderName.trim() === 'DTL' && state.shippingSenderPhone.replace(/\D/g, '') === '0858105272') ? 'dtl' : 'custom';
        saveSenderInfo();
        syncUI(false);
      });
    }

    var shipSendPhone = $('shipping-sender-phone');
    if (shipSendPhone) {
      shipSendPhone.addEventListener('input', function (e) {
        state.shippingSenderPhone = e.target.value;
        state.shippingSenderMode = (state.shippingSenderName.trim() === 'DTL' && state.shippingSenderPhone.replace(/\D/g, '') === '0858105272') ? 'dtl' : 'custom';
        saveSenderInfo();
        syncUI(false);
      });
    }

    // Hiển thị gợi ý chọn nhanh (tên thật trong ghi chú NV / địa chỉ gửi về nếu có >= 2 lựa chọn)
    function renderSmartPasteSuggestions(parsed) {
      var box = $('smart-paste-suggestions');
      if (!box) return;
      var cands = (parsed && parsed.candidates) ? parsed.candidates : { receiverNames: [], addresses: [] };
      var names = cands.receiverNames || [];
      var addrs = cands.addresses || [];

      if (names.length <= 1 && addrs.length <= 1) {
        box.style.display = 'none';
        box.innerHTML = '';
        return;
      }

      box.innerHTML = '';

      if (names.length > 1) {
        var nameRow = document.createElement('div');
        nameRow.className = 'suggest-row';
        var nLabel = document.createElement('span');
        nLabel.className = 'suggest-label';
        nLabel.textContent = '👤 Chọn nhanh tên người nhận (từ Khách hàng / Ghi chú):';
        var nChips = document.createElement('div');
        nChips.className = 'chips';
        names.forEach(function (nm) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'chip' + (state.shippingReceiverName === nm ? ' active' : '');
          btn.textContent = nm;
          btn.addEventListener('click', function () {
            state.shippingReceiverName = nm;
            nChips.querySelectorAll('.chip').forEach(function (c) { c.classList.remove('active'); });
            btn.classList.add('active');
            syncUI(true);
          });
          nChips.appendChild(btn);
        });
        nameRow.appendChild(nLabel);
        nameRow.appendChild(nChips);
        box.appendChild(nameRow);
      }

      if (addrs.length > 1) {
        var addrRow = document.createElement('div');
        addrRow.className = 'suggest-row';
        var aLabel = document.createElement('span');
        aLabel.className = 'suggest-label';
        aLabel.textContent = '📍 Chọn nhanh điểm Gửi về (mặc định Địa chỉ khách):';
        var aChips = document.createElement('div');
        aChips.className = 'chips';
        addrs.forEach(function (ad) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'chip' + (state.shippingReceiverAddress === ad ? ' active' : '');
          btn.textContent = ad.length > 42 ? (ad.slice(0, 40) + '...') : ad;
          btn.title = ad;
          btn.addEventListener('click', function () {
            state.shippingReceiverAddress = ad;
            aChips.querySelectorAll('.chip').forEach(function (c) { c.classList.remove('active'); });
            btn.classList.add('active');
            syncUI(true);
          });
          aChips.appendChild(btn);
        });
        addrRow.appendChild(aLabel);
        addrRow.appendChild(aChips);
        box.appendChild(addrRow);
      }

      box.style.display = 'flex';
    }

    // Xử lý dán nhanh thông minh từ KiotViet
    function applyParsedShippingData(parsed) {
      var foundAny = false;
      if (parsed.orderCode) { state.shippingOrderCode = parsed.orderCode; foundAny = true; }
      if (parsed.receiverName) { state.shippingReceiverName = parsed.receiverName; foundAny = true; }
      if (parsed.receiverPhone) { state.shippingReceiverPhone = parsed.receiverPhone; foundAny = true; }
      if (parsed.receiverAddress) { state.shippingReceiverAddress = parsed.receiverAddress; foundAny = true; }
      if (parsed.parcelCount) { state.shippingParcelCount = parsed.parcelCount; foundAny = true; }
      if (parsed.senderName) { state.shippingSenderName = parsed.senderName; saveSenderInfo(); }
      if (parsed.senderPhone) { state.shippingSenderPhone = parsed.senderPhone; saveSenderInfo(); }

      renderSmartPasteSuggestions(parsed);

      if (foundAny) {
        playBeep();
        syncUI(true);
        showToast('⚡ <b>Đã nhận diện đơn hàng KiotViet thành công!</b><br>HĐ: <b>' + (state.shippingOrderCode || '---') + '</b> &bull; ' + (state.shippingParcelCount || '1') + ' kiện &bull; Khách: ' + (state.shippingReceiverName || '---'), 4000);
      } else {
        showToast('⚠️ Không tìm thấy thông tin đơn hàng trong đoạn văn bản vừa dán.', 4000);
      }
    }

    function applyParsedToMixedShipping(parsed) {
      var foundAny = false;
      if (parsed.orderCode && $('mix-ship-hd')) { $('mix-ship-hd').value = parsed.orderCode; foundAny = true; }
      if (parsed.receiverName && $('mix-ship-rec')) { $('mix-ship-rec').value = parsed.receiverName; foundAny = true; }
      if (parsed.receiverPhone && $('mix-ship-phone')) { $('mix-ship-phone').value = parsed.receiverPhone; foundAny = true; }
      if (parsed.receiverAddress && $('mix-ship-dest')) { $('mix-ship-dest').value = parsed.receiverAddress; foundAny = true; }
      if (parsed.parcelCount && $('mix-ship-count')) { $('mix-ship-count').value = parsed.parcelCount; foundAny = true; }

      if (foundAny) {
        playBeep();
        showToast('⚡ Đã điền thông tin đơn KiotViet vào form ghép!', 3000);
      } else {
        showToast('⚠️ Không tìm thấy thông tin đơn hàng trong đoạn văn bản vừa dán.', 3500);
      }
    }

    var smartPasteInput = $('smart-paste-input');
    if (smartPasteInput) {
      smartPasteInput.addEventListener('input', function (e) {
        var val = e.target.value;
        if (!val || !val.trim()) return;
        var parsed = parseShippingText(val);
        e.target.value = '';
        applyParsedShippingData(parsed);
      });
    }

    var mixSmartPasteInput = $('mix-smart-paste-input');
    if (mixSmartPasteInput) {
      mixSmartPasteInput.addEventListener('input', function (e) {
        var val = e.target.value;
        if (!val || !val.trim()) return;
        var parsed = parseShippingText(val);
        e.target.value = '';
        applyParsedToMixedShipping(parsed);
      });
    }

    function readClipboardAndParse(onParsed, fallbackInput) {
      if (navigator.clipboard && navigator.clipboard.readText) {
        navigator.clipboard.readText().then(function (text) {
          if (!text || !text.trim()) {
            showToast('⚠️ Bộ nhớ tạm (Clipboard) đang trống! Hãy copy đơn hàng trên KiotViet trước.', 3500);
            return;
          }
          onParsed(parseShippingText(text));
        }).catch(function () {
          if (fallbackInput) {
            fallbackInput.focus();
            showToast('👉 Bấm <b>Ctrl + V</b> vào ô dán nhanh để nhận diện đơn hàng!', 3500);
          }
        });
      } else if (fallbackInput) {
        fallbackInput.focus();
        showToast('👉 Bấm <b>Ctrl + V</b> vào ô dán nhanh để nhận diện đơn hàng!', 3500);
      }
    }

    var btnPasteClipboard = $('btn-paste-clipboard');
    if (btnPasteClipboard) {
      btnPasteClipboard.addEventListener('click', function () {
        readClipboardAndParse(applyParsedShippingData, smartPasteInput);
      });
    }

    var btnMixPasteClipboard = $('btn-mix-paste-clipboard');
    if (btnMixPasteClipboard) {
      btnMixPasteClipboard.addEventListener('click', function () {
        readClipboardAndParse(applyParsedToMixedShipping, mixSmartPasteInput);
      });
    }

    // Kéo thông tin hóa đơn trực tiếp từ KiotViet Open API
    function fetchKiotInvoiceDirect(code) {
      var searchCode = (code || (shipHdInput ? shipHdInput.value : '') || '').trim();
      if (!searchCode) {
        showToast('⚠️ Vui lòng nhập mã hóa đơn KiotViet trước khi kéo đơn!', 3500);
        if (shipHdInput) shipHdInput.focus();
        return;
      }

      var fetchBtn = $('btn-fetch-kiot-order');
      if (fetchBtn) {
        fetchBtn.disabled = true;
        fetchBtn.textContent = '⏳ Đang kéo...';
      }

      var apiUrl = (window.__SERVER_API_URL__ || '') + '/api/kiotviet/invoice?code=' + encodeURIComponent(searchCode);
      fetch(apiUrl)
        .then(function (res) { return res.json(); })
        .then(function (result) {
          if (fetchBtn) {
            fetchBtn.disabled = false;
            fetchBtn.textContent = '⚡ Kéo đơn Kiot';
          }

          if (!result.success) {
            if (result.error && result.error.indexOf('Chưa cấu hình') !== -1) {
              if (modalKiot) modalKiot.style.display = 'flex';
              showToast('🔒 <b>Chưa cấu hình KiotViet API!</b><br>Hãy tạo file <code>kiotviet.env</code> trên máy chủ để kết nối.', 5000);
            } else {
              showToast('❌ ' + (result.error || 'Lỗi lấy đơn từ KiotViet'), 4000);
            }
            return;
          }

          var d = result.data;
          if (d.orderCode) state.shippingOrderCode = d.orderCode;
          if (d.customer) {
            if (d.customer.name) state.shippingReceiverName = d.customer.name;
            if (d.customer.phone) state.shippingReceiverPhone = d.customer.phone;
            if (d.customer.address) state.shippingReceiverAddress = d.customer.address;
          }

          playBeep();
          syncUI(true);
          showToast('⚡ <b>Đã kéo HĐ ' + d.rawCode + ' thành công!</b><br>Khách: <b>' + (state.shippingReceiverName || '---') + '</b>', 4000);

          renderKiotProductsBox(d.rawCode, d.products || []);
        })
        .catch(function (err) {
          if (fetchBtn) {
            fetchBtn.disabled = false;
            fetchBtn.textContent = '⚡ Kéo đơn Kiot';
          }
          showToast('❌ Không thể kết nối tới máy chủ in: ' + err.message, 4000);
        });
    }

    function renderKiotProductsBox(rawCode, products) {
      var box = $('kiot-products-box');
      if (!box) return;

      if (!products || products.length === 0) {
        box.style.display = 'none';
        box.innerHTML = '';
        return;
      }

      box.innerHTML = '';
      var head = document.createElement('div');
      head.className = 'kiot-products-head';
      head.innerHTML = '<span>📦 Hàng trong HĐ ' + rawCode + ' (Click để nạp in Tem Phụ):</span>';
      box.appendChild(head);

      var list = document.createElement('div');
      list.className = 'kiot-products-list';

      products.forEach(function (prod) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'kiot-prod-btn';

        var label = prod.productName;
        if (prod.type === 'glass-jar') {
          label = '🏷️ Hũ ' + prod.capacity + 'ml (' + prod.quantity + ' tem)';
        } else if (prod.type === 'plastic-box') {
          label = '🏷️ Hộp ' + prod.plasticCode + ' (' + prod.quantity + ' tem)';
        } else {
          label = '🏷️ ' + prod.productName.slice(0, 24) + ' (' + prod.quantity + ' tem)';
        }
        btn.textContent = label;
        btn.title = prod.productName + ' - SL: ' + prod.quantity;

        btn.addEventListener('click', function () {
          if (prod.type === 'glass-jar') {
            state.category = 'glass-jar';
            state.capacity = prod.capacity;
            state.count = String(prod.quantity);
            if (state.mode === 'mixed') {
              state.mixedItems.push({ capacity: prod.capacity, packing: '162', count: prod.quantity });
            }
          } else if (prod.type === 'plastic-box') {
            state.category = 'plastic-box';
            state.plasticCode = prod.plasticCode;
            state.count = String(prod.quantity);
            if (state.mode === 'mixed') {
              state.mixedItems.push({
                type: 'plastic-box',
                code: prod.plasticCode,
                size: state.plasticSize || '200 × 73 mm',
                packing: '28',
                unit: 'hộp/cây',
                count: prod.quantity
              });
            }
          }
          syncUI(true);
          playBeep();
          showToast('✅ Đã nạp <b>' + prod.quantity + ' tem</b> ' + (prod.type === 'glass-jar' ? 'Hũ ' + prod.capacity + 'ml' : prod.plasticCode) + ' vào bảng in!', 3500);
        });

        list.appendChild(btn);
      });

      box.appendChild(list);
      box.style.display = 'flex';
    }

    var btnFetchKiot = $('btn-fetch-kiot-order');
    if (btnFetchKiot) {
      btnFetchKiot.addEventListener('click', function () {
        fetchKiotInvoiceDirect();
      });
    }

    if (shipHdInput) {
      shipHdInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          fetchKiotInvoiceDirect(shipHdInput.value);
        }
      });
    }

    // Tự động gắn URL máy chủ in hiện tại vào Bookmarklet 1-Click KiotViet (fix lỗi location.origin trỏ nhầm vào kiotviet.vn)
    var kiotBookmarkletLink = $('kiot-bookmarklet-link');
    if (kiotBookmarkletLink) {
      var targetBaseUrl = window.location.origin + '/?cat=shipping-label#kiotraw=';
      var bmCode = 'javascript:(function(){var s=window.getSelection().toString().trim();var t=s||document.body.innerText||"";if(t.length>3200){t=t.slice(0,3200);}window.open(' + JSON.stringify(targetBaseUrl) + '+encodeURIComponent(t),"_blank");})();';
      kiotBookmarkletLink.setAttribute('href', bmCode);
    }

    if (pendingKiotParsed) {
      renderSmartPasteSuggestions(pendingKiotParsed);
      pendingKiotParsed = null;
    }

    // Modal hướng dẫn KiotViet
    var btnKiotGuide = $('btn-kiot-guide');
    var modalKiot = $('modal-kiot-guide');
    var btnCloseKiot = $('btn-close-kiot-modal');

    if (btnKiotGuide && modalKiot) {
      btnKiotGuide.addEventListener('click', function () {
        modalKiot.style.display = 'flex';
      });
    }
    if (btnCloseKiot && modalKiot) {
      btnCloseKiot.addEventListener('click', function () {
        modalKiot.style.display = 'none';
      });
    }
    if (modalKiot) {
      modalKiot.addEventListener('click', function (e) {
        if (e.target === modalKiot) modalKiot.style.display = 'none';
      });
    }

    // Các trường thông số hộp nhựa
    var plasticCodeInput = $('plastic-code');
    if (plasticCodeInput) {
      plasticCodeInput.addEventListener('input', function (e) {
        state.plasticCode = e.target.value.trim();
        updateAllChips();
        syncUI(false);
      });
    }

    var plasticSizeInput = $('plastic-size');
    if (plasticSizeInput) {
      plasticSizeInput.addEventListener('input', function (e) {
        var rawVal = e.target.value.trim();
        if (rawVal.startsWith('Ø') || rawVal.startsWith('ø')) {
          rawVal = rawVal.substring(1).trim();
          e.target.value = rawVal;
        }
        state.plasticSize = rawVal;
        var pPrefix = $('plastic-size-prefix');
        if (pPrefix) {
          var countMul = (rawVal.match(/×|x/g) || []).length;
          pPrefix.style.display = (countMul >= 2) ? 'none' : 'grid';
        }
        updateAllChips();
        syncUI(false);
      });
    }

    var plasticPackInput = $('plastic-packing');
    if (plasticPackInput) {
      plasticPackInput.addEventListener('input', function (e) {
        var val = filterDigitsOnly(e.target.value);
        if (val.length > 5) val = val.slice(0, 5);
        e.target.value = val;
        state.plasticPacking = val;
        updateAllChips();
        syncUI(false);
      });
    }

    var plasticBundleInput = $('plastic-bundle');
    if (plasticBundleInput) {
      plasticBundleInput.addEventListener('input', function (e) {
        var val = filterDigitsOnly(e.target.value);
        if (val.length > 3) val = val.slice(0, 3);
        e.target.value = val;
        state.plasticBundle = val;
        updateAllChips();
        syncUI(false);
      });
    }

    var plasticUnitToggle = $('plastic-unit-toggle');
    if (plasticUnitToggle) {
      var unitBtns = plasticUnitToggle.querySelectorAll('.seg-btn');
      unitBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var u = btn.getAttribute('data-unit') || 'hộp/cây';
          state.plasticPackUnit = u;
          syncUI(true);
        });
      });
    }

    // Xử lý in
    function handlePrintAction() {
      // 1. In tem cuộn (máy Xprinter / iPOS dùng chung qua cáp mạng Ethernet Router Wi-Fi):
      // Đẩy lệnh in qua API server để xử lý theo hàng đợi và in chuẩn đồ họa
      if (state.printer === 'xprinter') {
        if (location.protocol.startsWith('http') || window.__SERVER_AVAILABLE__) {
          sendPrintJobToServer();
        } else {
          window.print();
        }
        return;
      }

      // 2. In giấy A4 (máy in Canon của nhân viên, máy in Brother của quản lý):
      // NGUYÊN TẮC: Máy tính Desktop nào in thì in từ máy in của chính máy tính đó!
      // Bất kỳ máy tính Desktop nào (kể cả máy quản lý truy cập qua IP mạng LAN hay máy nhân viên)
      // BẮT BUỘC gọi window.print() để Google Chrome hiển thị popup in mặc định,
      // cho phép in thẳng ra máy in kết nối với máy tính đó (Brother trên máy quản lý, Canon trên máy nhân viên).
      if (window.__IS_REMOTE_MOBILE__) {
        // Chỉ thiết bị di động (smartphone/tablet) không có máy in laser cắm trực tiếp mới gửi về server
        sendPrintJobToServer();
      } else {
        var origTitle = document.title;
        document.title = '';
        var restoreTitle = function () {
          document.title = origTitle;
          window.removeEventListener('afterprint', restoreTitle);
        };
        window.addEventListener('afterprint', restoreTitle);
        setTimeout(restoreTitle, 3500);

        showToast('💡 Đang mở hộp thoại in... (Nếu còn thấy tiêu đề hoặc ngày giờ, bỏ tích "Tiêu đề và chân trang" trong Tùy chọn khác 1 lần)', 4000);
        window.print();
      }
    }

    // Các nút stepper của phần in đồng loạt (-1, +1, +5)
    document.querySelectorAll('#section-single-mode [data-step]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        if (e) e.preventDefault();
        var step = parseInt(btn.getAttribute('data-step'), 10) || 1;
        var current = parseInt(state.count, 10) || 0;
        var updated = Math.max(1, Math.min(MAX_LABELS, current + step));
        state.count = String(updated);
        syncUI(true);
      });
    });

    // CHỐNG ZOOM-IN / ZOOM-OUT KHI BẤM LIÊN TỤC TRÊN ĐIỆN THOẠI & CONSOLE EMULATION
    document.addEventListener('dblclick', function (e) {
      if (e.target.closest('button, .stepper-btn, .btn-plus-step, .chip, .printer-card, .mode-tab-btn, input, .cat-card')) {
        e.preventDefault();
      }
    }, { passive: false });

    // Xử lý chống double-tap zoom trên iOS Safari
    var lastTouchEndTime = 0;
    document.addEventListener('touchend', function (e) {
      var btn = e.target.closest('.stepper-btn, .btn-plus-step, .chip, .printer-card, .mode-tab-btn, .cat-card');
      if (btn) {
        var now = Date.now();
        if (now - lastTouchEndTime <= 300) {
          e.preventDefault();
          btn.click();
        }
        lastTouchEndTime = now;
      }
    }, { passive: false });

    // Nút in tem (Tự động kiểm tra NSX & thích ứng nếu in từ điện thoại)
    var printBtn = $('print-btn');
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        handlePrintAction(false);
      });
    }

    // Nút dừng & hủy khẩn cấp lệnh in tem cuộn
    var cancelBtn = $('cancel-print-btn');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', function () {
        cancelPrintJobsOnServer();
      });
    }

    // Phím tắt Ctrl + P
    window.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
        e.preventDefault();
        handlePrintAction(false);
      }
    });

    // Đồng bộ DOM khi người dùng kích hoạt lệnh in từ menu trình duyệt (Ctrl+P / File > Print)
    window.addEventListener('beforeprint', function () {
      // Bố cục đã đồng bộ 100% giữa xem trước và in thực tế
    });

    window.addEventListener('afterprint', function () {
      // Bố cục đã đồng bộ 100% giữa xem trước và in thực tế
    });

    // Tự động căn chỉnh khi resize cửa sổ hoặc xoay ngang/dọc điện thoại
    window.addEventListener('resize', function () {
      if (state.zoom === 'fit' || window.innerWidth <= 899) {
        adjustPreviewScale();
      }
    });
  }

  /* Âm báo ting khi nhận lệnh in */
  function playBeep() {
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      var ctx = new AudioCtx();
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch (e) {}
  }

  /* ---------- Thông báo Toast nhẹ ---------- */
  function showToast(message, duration) {
    duration = duration || 4000;
    var container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container no-print';
      document.body.appendChild(container);
    }
    var toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = message;
    container.appendChild(toast);

    setTimeout(function () {
      toast.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 300);
    }, duration);
  }

  /* ---------- Gửi lệnh in từ điện thoại đến máy tính ---------- */
  function sendPrintJobToServer() {
    var printBtn = $('print-btn');
    if (!printBtn) return;

    var originalHTML = printBtn.innerHTML;
    printBtn.disabled = true;
    printBtn.innerHTML = '<span>⏳ Đang gửi lệnh in tới máy tính...</span>';

    var printUrl = (window.__SERVER_API_URL__ || '') + '/api/print-job';
    var payload = Object.assign({}, state, {
      targetPrinter: (state.printer === 'xprinter') ? null : state.a4PrinterName,
      rollDispatchMode: state.rollDispatchMode || 'auto'
    });
    delete payload.rollPrinters;
    delete payload.readyRollPrinters;

    fetch(printUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        printBtn.disabled = false;
        printBtn.innerHTML = originalHTML;
        if (data.success) {
          setRollPrintingActive(true);
          var readyRoll = Array.isArray(state.readyRollPrinters) ? state.readyRollPrinters : [];
          var rollDesc = (readyRoll.length >= 2 && (state.rollDispatchMode === 'auto' || !state.rollDispatchMode))
            ? ('2 máy song song (' + readyRoll.join(' + ') + ')')
            : ((state.rollDispatchMode && state.rollDispatchMode !== 'auto') ? state.rollDispatchMode : (readyRoll[0] || 'Tem cuộn 58×40'));
          var targetPrinterName = (state.printer === 'xprinter')
            ? rollDesc
            : (state.a4PrinterName || (state.a4Brand || 'Canon') + ' (A4)');
          if (data.queuePosition > 0) {
            showToast('⏳ <b>Đã nhận Lệnh in #' + data.jobId + '!</b><br>Máy in đang xử lý lệnh trước, lệnh mới sẽ tự động nối tiếp...', 5000);
          } else {
            showToast('✅ <b>Đã gửi lệnh in #' + (data.jobId ? data.jobId : '') + ' thành công!</b><br>Đang xuất ra ' + targetPrinterName + '...', 5000);
          }
        } else {
          showToast('⚠️ Không gửi được lệnh in: ' + (data.error || 'Lỗi không rõ'), 5000);
        }
      })
      .catch(function (err) {
        printBtn.disabled = false;
        printBtn.innerHTML = originalHTML;
        showToast('❌ Mất kết nối tới máy tính! Vui lòng kiểm tra lại cùng mạng Wi-Fi.', 5000);
      });
  }

  function setRollPrintingActive(isActive) {
    var cancelBtn = $('cancel-print-btn');
    if (!cancelBtn) return;
    if (isActive) {
      cancelBtn.classList.add('is-active-printing');
    } else {
      cancelBtn.classList.remove('is-active-printing');
    }
  }

  function cancelPrintJobsOnServer() {
    var cancelBtn = $('cancel-print-btn');
    if (!cancelBtn) return;
    var originalHTML = cancelBtn.innerHTML;
    cancelBtn.disabled = true;
    cancelBtn.innerHTML = '<span>⏳ Đang dừng &amp; xóa hàng đợi in...</span>';

    var cancelUrl = (window.__SERVER_API_URL__ || '') + '/api/cancel-print';
    fetch(cancelUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}'
    })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        cancelBtn.disabled = false;
        cancelBtn.innerHTML = originalHTML;
        setRollPrintingActive(false);
        if (data && data.success) {
          showToast('🛑 <b>' + (data.message || 'Đã dừng và hủy lệnh in!') + '</b>', 5000);
        } else {
          showToast('⚠️ Không thể hủy lệnh in: ' + ((data && data.error) || 'Lỗi không rõ'), 5000);
        }
      })
      .catch(function () {
        cancelBtn.disabled = false;
        cancelBtn.innerHTML = originalHTML;
        showToast('❌ Mất kết nối tới trạm in khi gửi lệnh dừng!', 5000);
      });
  }

  /* ---------- Thiết lập kết nối Trạm In Nội Bộ (Mobile <-> PC) ---------- */
  function initNetworkPrintSync() {
    var isHttp = location.protocol.startsWith('http');
    var isLocalHostname = isHttp ? (location.hostname === 'localhost' || location.hostname === '127.0.0.1') : true;
    var isMobileDevice = detectMobileClient();
    window.__IS_REMOTE_MOBILE__ = isHttp && !isLocalHostname && isMobileDevice;
    window.__IS_REMOTE_DESKTOP__ = isHttp && !isLocalHostname && !isMobileDevice;

    if (window.__IS_REMOTE_DESKTOP__ && localStorage.getItem('dtl_a4_source') !== 'remote_desktop') {
      state.a4Brand = 'Brother';
      state.a4PrinterName = 'Brother (A4 - Máy này)';
      localStorage.setItem('dtl_a4_brand', state.a4Brand);
      localStorage.setItem('dtl_a4_printer_name', state.a4PrinterName);
      localStorage.setItem('dtl_a4_source', 'remote_desktop');
    }
    updateA4PrinterUI();

    var infoUrl = isHttp ? '/api/info' : 'http://localhost:3000/api/info';
    fetch(infoUrl)
      .then(function (res) { return res.json(); })
      .then(function (info) {
        if (!isHttp) {
          window.__SERVER_API_URL__ = 'http://localhost:3000';
          window.__SERVER_AVAILABLE__ = true;
        }

        var isServerHost = (typeof info.isServerHost === 'boolean') ? info.isServerHost : isLocalHostname;
        window.__IS_REMOTE_MOBILE__ = isHttp && !isServerHost && isMobileDevice;
        window.__IS_REMOTE_DESKTOP__ = isHttp && !isServerHost && !isMobileDevice;

        // Tự động nhận diện và cập nhật máy in phù hợp với vai trò máy (Server vs Máy quản lý vs Điện thoại)
        if (info.printers) {
          applyDetectedPrinters(info.printers, isServerHost, isMobileDevice);
        }

        var headerSync = $('header-sync-container');
        if (isServerHost && isHttp) {
          // Trên máy nhân viên (Server): hiển thị link kết nối LAN cho máy quản lý & điện thoại
          if (headerSync && info.primaryIp) {
            headerSync.innerHTML = '<div class="header-sync-badge no-print" title="Máy quản lý và điện thoại cùng Wi-Fi/LAN mở link này để sử dụng">' +
              '<span class="sync-phone-icon">🌐</span>' +
              '<span class="sync-text">Máy khác &amp; ĐT mở: <b>http://' + info.primaryIp + ':' + info.port + '</b></span>' +
              '<span class="sync-status-dot">🟢 Sẵn sàng</span>' +
            '</div>';
          }

        } else {
          if (window.__IS_REMOTE_DESKTOP__ && headerSync) {
            headerSync.innerHTML = '<div class="header-sync-badge no-print" title="In A4 dùng máy in tại máy tính này; in tem cuộn gửi về Xprinter qua mạng LAN">' +
              '<span class="sync-phone-icon">🖥️</span>' +
              '<span class="sync-text">Máy trạm • A4 in trực tiếp tại máy này</span>' +
              '<span class="sync-status-dot">🟢 LAN</span>' +
            '</div>';
          }
          syncUI(false);
        }

        // Lắng nghe trạng thái in & dừng hủy khẩn cấp qua SSE cho mọi thiết bị (Server, Máy quản lý, Điện thoại)
        if (isHttp && window.EventSource) {
          var evtSource = new EventSource('/api/events');
          evtSource.onmessage = function (e) {
            try {
              var packet = JSON.parse(e.data);
              if (packet.type === 'PRINT_COMMAND' && packet.data) {
                setRollPrintingActive(true);
                if (isServerHost) {
                  playBeep();
                  var d = packet.data;
                  var desc = (d.category === 'shipping-label')
                    ? ((d.shippingParcelCount || 1) + ' kiện HĐ ' + (d.shippingOrderCode || '---'))
                    : ((d.category === 'plastic-box')
                      ? ((d.count || 1) + ' tem Hộp ' + (d.plasticCode || 'GPPS'))
                      : ((d.count || 1) + ' tem Hũ ' + (d.capacity || '') + 'ml'));
                  var isCanon = (d.printer === 'canon' || d.printer === 'a4' || d.printer === 'brother');
                  var pName = isCanon ? ((state.a4Brand || 'Canon') + ' A4') : 'Tem cuộn 58×40';

                  if (packet.queuePosition > 0) {
                    showToast('📥 <b>Lệnh in #' + (packet.jobId || '') + ' (' + desc + ')</b> đã vào hàng đợi ' + pName + '<br>Sẽ tự động in nối tiếp...', 5000);
                  } else {
                    showToast('🖨️ <b>Nhận Lệnh in #' + (packet.jobId || '') + ' (' + desc + ')</b><br>' + pName + ' đang tự động in...', 5000);
                  }
                }
              } else if (packet.type === 'PRINT_STATUS') {
                if (packet.status === 'FALLBACK' && packet.fallbackWarning) {
                  showToast('🛡️ <b>Dự phòng Lệnh #' + packet.jobId + ':</b><br>' + packet.fallbackWarning, 5500);
                } else if (packet.status === 'PRINTING') {
                  setRollPrintingActive(true);
                  if (isServerHost && packet.summary && (packet.strategy === 'split_even' || packet.strategy === 'dynamic_mixed_pool')) {
                    showToast('⚡ <b>Đang in song song Lệnh #' + packet.jobId + ':</b><br>' + packet.summary, 5000);
                  }
                } else if (packet.status === 'CANCELLED') {
                  setRollPrintingActive(false);
                  showToast('🛑 <b>Đã dừng và hủy lệnh in!</b><br>Đã xóa hàng đợi in trên trạm in.', 4500);
                } else if (packet.status === 'SUCCESS') {
                  if (!packet.remainingInQueue) setRollPrintingActive(false);
                  if (isServerHost) {
                    var sumLine = packet.summary ? ('<br>' + packet.summary) : '';
                    showToast('✅ <b>Lệnh in #' + packet.jobId + ' đã in xong!</b>' + sumLine + (packet.remainingInQueue > 0 ? '<br>Tiếp tục in lệnh kế tiếp...' : ''), 4500);
                  }
                } else if (packet.status === 'ERROR') {
                  if (!packet.remainingInQueue) setRollPrintingActive(false);
                  if (isServerHost) {
                    showToast('⚠️ <b>Lệnh in #' + packet.jobId + ' gặp lỗi:</b> ' + (packet.error || ''), 5000);
                  }
                }
              }
            } catch (err) {}
          };
        }
      })
      .catch(function () {});
  }

  /* ---------- Khởi tạo ứng dụng ---------- */
  loadState();
  bindInputEvents();
  setPrinter(state.printer || 'xprinter');
  setPrintMode(state.mode || 'single');
  initNetworkPrintSync();

})();
