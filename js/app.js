/* ==========================================================================
   app.js — Khởi tạo & điều phối các module giao diện In Tem Phụ
   Các module thành phần nằm tại js/app/ dưới namespace window.TEMApp.
   ========================================================================== */
(function (global) {
  'use strict';

  var App = global.TEMApp;
  if (!App || !App.State || !App.Preview || !App.Printers || !App.Mixed || !App.KiotVietUI || !App.LanSync) {
    throw new Error('Thieu module phu thuoc trong window.TEMApp. Kiem tra thu tu nap script trong index.html.');
  }

  if (App.Views && typeof App.Views.mountAll === 'function') {
    App.Views.mountAll();
  }

  var State = App.State;
  var state = State.state;
  var $ = State.$;
  var MAX_LABELS = State.MAX_LABELS;
  var filterDigitsOnly = State.filterDigitsOnly;
  var Preview = App.Preview;
  var Printers = App.Printers;
  var Mixed = App.Mixed;
  var KiotVietUI = App.KiotVietUI;
  var LanSync = App.LanSync;

  function bindInputEvents() {
    var countInput = $('count');
    if (countInput) {
      countInput.addEventListener('input', function (e) {
        var val = filterDigitsOnly(e.target.value);
        if (val.length > 4) val = val.slice(0, 4);
        e.target.value = val;
        state.count = val;
        Preview.syncUI(false);
      });
    }

    var capInput = $('capacity');
    if (capInput) {
      capInput.addEventListener('input', function (e) {
        var val = filterDigitsOnly(e.target.value);
        if (val.length > 5) val = val.slice(0, 5);
        e.target.value = val;
        state.capacity = val;
        Preview.syncUI(false);
      });
    }

    var packInput = $('packing');
    if (packInput) {
      packInput.addEventListener('input', function (e) {
        var val = filterDigitsOnly(e.target.value);
        if (val.length > 5) val = val.slice(0, 5);
        e.target.value = val;
        state.packing = val;
        Preview.syncUI(false);
      });
    }

    var cbInput = $('cb-number');
    if (cbInput) {
      cbInput.addEventListener('input', function (e) {
        state.cbNumber = e.target.value.trim();
        Preview.syncUI(false);
      });
    }

    // Chuyển đổi loại hàng hóa
    if ($('cat-glass-jar')) {
      $('cat-glass-jar').addEventListener('click', function () {
        if (global.CustomTemplatesBridge) global.CustomTemplatesBridge.deactivate();
        state.category = 'glass-jar';
        Preview.syncUI(true);
      });
    }
    if ($('cat-plastic-box')) {
      $('cat-plastic-box').addEventListener('click', function () {
        if (global.CustomTemplatesBridge) global.CustomTemplatesBridge.deactivate();
        state.category = 'plastic-box';
        Preview.syncUI(true);
      });
    }
    if ($('cat-shipping-label')) {
      $('cat-shipping-label').addEventListener('click', function () {
        if (global.CustomTemplatesBridge) global.CustomTemplatesBridge.deactivate();
        state.category = 'shipping-label';
        if (global.innerWidth <= 899) {
          state.zoom = 'fit';
        }
        Printers.setPrinter('canon');
        Preview.syncUI(true);
      });
    }

    // Các trường thông số Phiếu kiện chành xe
    if ($('shipping-order-code')) {
      $('shipping-order-code').addEventListener('input', function (e) {
        state.shippingOrderCode = e.target.value.trim();
        Preview.syncUI(false);
      });
    }

    if ($('shipping-parcel-count')) {
      $('shipping-parcel-count').addEventListener('input', function (e) {
        var val = filterDigitsOnly(e.target.value);
        if (val.length > 4) val = val.slice(0, 4);
        e.target.value = val;
        state.shippingParcelCount = val;
        Preview.syncUI(false);
      });
    }

    if ($('btn-shipping-minus')) {
      $('btn-shipping-minus').addEventListener('click', function () {
        var cur = parseInt(state.shippingParcelCount, 10) || 1;
        state.shippingParcelCount = String(Math.max(1, cur - 1));
        Preview.syncUI(true);
      });
    }
    if ($('btn-shipping-plus')) {
      $('btn-shipping-plus').addEventListener('click', function () {
        var cur = parseInt(state.shippingParcelCount, 10) || 1;
        state.shippingParcelCount = String(Math.min(999, cur + 1));
        Preview.syncUI(true);
      });
    }
    if ($('btn-shipping-plus5')) {
      $('btn-shipping-plus5').addEventListener('click', function () {
        var cur = parseInt(state.shippingParcelCount, 10) || 1;
        state.shippingParcelCount = String(Math.min(999, cur + 5));
        Preview.syncUI(true);
      });
    }

    if ($('shipping-numbering-toggle')) {
      $('shipping-numbering-toggle').addEventListener('change', function (e) {
        state.shippingNumbering = e.target.checked;
        Preview.syncUI(false);
      });
    }
    if ($('shipping-storage-toggle')) {
      $('shipping-storage-toggle').addEventListener('change', function (e) {
        state.shippingIncludeStorage = e.target.checked;
        Preview.syncUI(false);
      });
    }

    if ($('shipping-receiver-name')) {
      $('shipping-receiver-name').addEventListener('input', function (e) {
        state.shippingReceiverName = e.target.value;
        Preview.syncUI(false);
      });
    }
    if ($('shipping-receiver-phone')) {
      $('shipping-receiver-phone').addEventListener('input', function (e) {
        state.shippingReceiverPhone = e.target.value;
        Preview.syncUI(false);
      });
    }
    if ($('shipping-receiver-address')) {
      $('shipping-receiver-address').addEventListener('input', function (e) {
        state.shippingReceiverAddress = e.target.value;
        Preview.syncUI(false);
      });
    }

    if ($('btn-sender-dtl')) {
      $('btn-sender-dtl').addEventListener('click', function () {
        state.shippingSenderMode = 'dtl';
        state.shippingSenderName = 'DTL';
        state.shippingSenderPhone = '0858105272';
        State.saveSenderInfo();
        Preview.syncUI(true);
        LanSync.showToast('🏢 Đã chọn người gửi: <b>DTL - 0858 105 272</b>', 2500);
      });
    }
    if ($('btn-sender-none')) {
      $('btn-sender-none').addEventListener('click', function () {
        state.shippingSenderMode = 'none';
        state.shippingSenderName = '';
        state.shippingSenderPhone = '';
        State.saveSenderInfo();
        Preview.syncUI(true);
        LanSync.showToast('🚫 Đã chọn: <b>Không để thông tin người gửi</b> trên tem', 2500);
      });
    }

    function onSenderCustomInput() {
      state.shippingSenderMode = (state.shippingSenderName.trim() === 'DTL' && state.shippingSenderPhone.replace(/\D/g, '') === '0858105272') ? 'dtl' : 'custom';
      State.saveSenderInfo();
      Preview.syncUI(false);
    }

    if ($('shipping-sender-name')) {
      $('shipping-sender-name').addEventListener('input', function (e) {
        state.shippingSenderName = e.target.value;
        onSenderCustomInput();
      });
    }
    if ($('shipping-sender-phone')) {
      $('shipping-sender-phone').addEventListener('input', function (e) {
        state.shippingSenderPhone = e.target.value;
        onSenderCustomInput();
      });
    }

    // Các trường thông số hộp nhựa
    if ($('plastic-code')) {
      $('plastic-code').addEventListener('input', function (e) {
        state.plasticCode = e.target.value.trim();
        Preview.updateAllChips();
        Preview.syncUI(false);
      });
    }

    if ($('plastic-size')) {
      $('plastic-size').addEventListener('input', function (e) {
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
        Preview.updateAllChips();
        Preview.syncUI(false);
      });
    }

    if ($('plastic-packing')) {
      $('plastic-packing').addEventListener('input', function (e) {
        var val = filterDigitsOnly(e.target.value);
        if (val.length > 5) val = val.slice(0, 5);
        e.target.value = val;
        state.plasticPacking = val;
        Preview.updateAllChips();
        Preview.syncUI(false);
      });
    }

    if ($('plastic-bundle')) {
      $('plastic-bundle').addEventListener('input', function (e) {
        var val = filterDigitsOnly(e.target.value);
        if (val.length > 3) val = val.slice(0, 3);
        e.target.value = val;
        state.plasticBundle = val;
        Preview.updateAllChips();
        Preview.syncUI(false);
      });
    }

    var plasticUnitToggle = $('plastic-unit-toggle');
    if (plasticUnitToggle) {
      plasticUnitToggle.querySelectorAll('.seg-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.plasticPackUnit = btn.getAttribute('data-unit') || 'hộp/cây';
          Preview.syncUI(true);
        });
      });
    }

    // Các nút stepper của phần in đồng loạt (-1, +1, +5)
    global.document.querySelectorAll('#section-single-mode [data-step]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        if (e) e.preventDefault();
        var step = parseInt(btn.getAttribute('data-step'), 10) || 1;
        var current = parseInt(state.count, 10) || 0;
        var updated = Math.max(1, Math.min(MAX_LABELS, current + step));
        state.count = String(updated);
        Preview.syncUI(true);
      });
    });

    // Chống zoom-in/zoom-out khi bấm liên tục trên mobile
    global.document.addEventListener('dblclick', function (e) {
      if (e.target.closest('button, .stepper-btn, .btn-plus-step, .chip, .printer-card, .mode-tab-btn, input, .cat-card')) {
        e.preventDefault();
      }
    }, { passive: false });

    var lastTouchEndTime = 0;
    global.document.addEventListener('touchend', function (e) {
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
  }

  /* ---------- Khởi tạo ứng dụng ---------- */
  State.loadState();
  bindInputEvents();
  Mixed.bindEvents();
  Printers.bindEvents();
  Preview.bindZoomEvents();
  KiotVietUI.bindEvents();
  LanSync.bindThemeEvents();
  Printers.setPrinter(state.printer || 'xprinter');
  Mixed.setPrintMode(state.mode || 'single');
  LanSync.initNetworkPrintSync();
})(window);
