/* ==========================================================================
   printers.js — Nhận diện máy in (Xprinter/iPOS/Canon/Brother), luồng in A4 & LAN
   ========================================================================== */
(function (global) {
  'use strict';

  var App = global.TEMApp = global.TEMApp || {};
  var State = App.State;
  var state = State.state;
  var $ = State.$;
  var Repo = App.Repo;
  var location = global.location;
  var localStorage = global.localStorage;

  function syncUI(updateInputs) {
    if (App.Preview && App.Preview.syncUI) {
      App.Preview.syncUI(updateInputs);
    }
  }

  function showToast(message, duration) {
    if (App.LanSync && App.LanSync.showToast) {
      App.LanSync.showToast(message, duration);
    }
  }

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

    // Nếu chế độ lưu không còn trong danh sách, fallback về 'auto'
    var validMode = modeOptions.some(function (m) { return m.id === state.rollDispatchMode; });
    if (!validMode) state.rollDispatchMode = 'auto';

    modesEl.innerHTML = '';
    modeOptions.forEach(function (opt) {
      var btn = global.document.createElement('button');
      btn.type = 'button';
      btn.className = 'roll-mode-btn' + (state.rollDispatchMode === opt.id ? ' active' : '');
      btn.textContent = opt.label;
      btn.title = (opt.id === 'auto')
        ? 'Trên 15 tem tự chia đều 2 máy; nhiều loại tự chia luân phiên'
        : ('Chỉ in qua máy ' + opt.id);
      btn.addEventListener('click', function () {
        state.rollDispatchMode = opt.id;
        Repo.setPref('dtl_roll_dispatch_mode', opt.id);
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
      if (printers.hasRollPrinter === false && printers.a4Printer && !localStorage.getItem('dtl_user_manual_printer')) {
        setPrinter('canon');
      }
    } else if (!isMobile) {
      if (localStorage.getItem('dtl_a4_source') !== 'remote_desktop') {
        state.a4Brand = 'Brother';
        state.a4PrinterName = 'Brother (A4 - Máy này)';
        localStorage.setItem('dtl_a4_brand', state.a4Brand);
        localStorage.setItem('dtl_a4_printer_name', state.a4PrinterName);
        localStorage.setItem('dtl_a4_source', 'remote_desktop');
      }
    } else {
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
    if (global.__CUSTOM_TPL_ACTIVE__ && global.CustomTemplatesBridge) {
      global.CustomTemplatesBridge.onPrinterSelect(printerType);
      return;
    }
    if (state.category === 'shipping-label') {
      if (printerType === 'xprinter') {
        showToast('ℹ️ <b>Phiếu kiện chành hiện chỉ sử dụng giấy A4</b> (máy in ' + (state.a4Brand || 'A4') + ').<br>Khổ cuộn 100mm (Xprinter) sẽ được kích hoạt khi công ty lắp thêm máy iPOS cho tem 58×40mm!', 4500);
      }
      printerType = 'canon';
    }

    var oldPrinter = state.printer;
    state.printer = printerType;
    global.document.body.setAttribute('data-printer', printerType);

    if (global.innerWidth <= 899 && oldPrinter !== printerType) {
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

  function setRollPrintingActive(isActive) {
    var cancelBtn = $('cancel-print-btn');
    if (!cancelBtn) return;
    if (isActive) {
      cancelBtn.classList.add('is-active-printing');
    } else {
      cancelBtn.classList.remove('is-active-printing');
    }
  }

  /* ---------- Gửi lệnh in từ điện thoại đến máy tính ---------- */
  function sendPrintJobToServer() {
    var printBtn = $('print-btn');
    if (!printBtn) return;

    var originalHTML = printBtn.innerHTML;
    printBtn.disabled = true;
    printBtn.innerHTML = '<span>⏳ Đang gửi lệnh in tới máy tính...</span>';

    var printUrl = Repo.getApiBaseUrl() + '/api/print-job';
    var payload = Object.assign({}, state, {
      mixedItems: State.getMixedItems(state.category).slice(),
      targetPrinter: (state.printer === 'xprinter') ? null : state.a4PrinterName,
      rollDispatchMode: state.rollDispatchMode || 'auto'
    });
    delete payload.mixedLists;
    delete payload.rollPrinters;
    delete payload.readyRollPrinters;

    var fetchFn = global.fetch || fetch;
    fetchFn(printUrl, {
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
      .catch(function () {
        printBtn.disabled = false;
        printBtn.innerHTML = originalHTML;
        showToast('❌ Mất kết nối tới máy tính! Vui lòng kiểm tra lại cùng mạng Wi-Fi.', 5000);
      });
  }

  function cancelPrintJobsOnServer() {
    var cancelBtn = $('cancel-print-btn');
    if (!cancelBtn) return;
    var originalHTML = cancelBtn.innerHTML;
    cancelBtn.disabled = true;
    cancelBtn.innerHTML = '<span>⏳ Đang dừng &amp; xóa hàng đợi in...</span>';

    var cancelUrl = Repo.getApiBaseUrl() + '/api/cancel-print';
    var fetchFn = global.fetch || fetch;
    fetchFn(cancelUrl, {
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

  function handlePrintAction() {
    if (window.__CUSTOM_TPL_ACTIVE__ && window.CustomTemplatesBridge) {
      window.CustomTemplatesBridge.print();
      return;
    }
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
    if (window.__IS_REMOTE_MOBILE__) {
      sendPrintJobToServer();
    } else {
      if (App.Repo) {
        if (state.category === 'shipping-label' && typeof App.Repo.saveShippingSlipRecord === 'function') {
          App.Repo.saveShippingSlipRecord({
            mode: state.mode,
            shippingOrderCode: state.shippingOrderCode,
            shippingReceiverName: state.shippingReceiverName,
            shippingReceiverPhone: state.shippingReceiverPhone,
            shippingReceiverAddress: state.shippingReceiverAddress,
            shippingParcelCount: state.shippingParcelCount,
            shippingSenderMode: state.shippingSenderMode,
            shippingSenderName: state.shippingSenderName,
            shippingSenderPhone: state.shippingSenderPhone,
            mixedItems: State.getMixedItems('shipping-label').slice(),
            incrementPrint: true
          });
        }
        if (typeof App.Repo.recordPrintLog === 'function') {
          App.Repo.recordPrintLog({
            source: 'desktop-a4',
            category: state.category,
            mode: state.mode,
            printer: state.a4PrinterName || state.a4Brand || 'A4',
            count: state.category === 'shipping-label' ? state.shippingParcelCount : state.count,
            orderCode: state.category === 'shipping-label' ? state.shippingOrderCode : undefined,
            status: 'TRIGGERED'
          });
        }
      }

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

  function bindEvents() {
    if ($('btn-printer-xprinter')) {
      $('btn-printer-xprinter').addEventListener('click', function () {
        Repo.setPref('dtl_user_manual_printer', 'xprinter');
        if (global.__CUSTOM_TPL_ACTIVE__ && global.CustomTemplatesBridge) {
          global.CustomTemplatesBridge.onPrinterSelect('xprinter');
          return;
        }
        if (state.category === 'shipping-label') {
          showToast('ℹ️ <b>Phiếu kiện chành hiện chỉ sử dụng giấy A4</b> (máy in ' + (state.a4Brand || 'A4') + ').<br>Khổ cuộn 100mm (Xprinter) sẽ được kích hoạt khi công ty lắp thêm máy iPOS cho tem 58×40mm!', 4500);
          return;
        }
        setPrinter('xprinter');
      });
    }
    if ($('btn-printer-canon')) {
      $('btn-printer-canon').addEventListener('click', function () {
        Repo.setPref('dtl_user_manual_printer', 'canon');
        setPrinter('canon');
      });
    }

    var printBtn = $('print-btn');
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        handlePrintAction(false);
      });
    }

    var cancelBtn = $('cancel-print-btn');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', function () {
        cancelPrintJobsOnServer();
      });
    }

    global.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
        e.preventDefault();
        handlePrintAction(false);
      }
    });

    global.addEventListener('beforeprint', function () {});
    global.addEventListener('afterprint', function () {});
  }

  App.Printers = {
    shortRollPrinterName: shortRollPrinterName,
    updateRollPrinterUI: updateRollPrinterUI,
    updateA4PrinterUI: updateA4PrinterUI,
    detectMobileClient: detectMobileClient,
    applyDetectedPrinters: applyDetectedPrinters,
    setPrinter: setPrinter,
    setRollPrintingActive: setRollPrintingActive,
    sendPrintJobToServer: sendPrintJobToServer,
    cancelPrintJobsOnServer: cancelPrintJobsOnServer,
    handlePrintAction: handlePrintAction,
    bindEvents: bindEvents
  };
})(window);
