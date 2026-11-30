/* ==========================================================================
   mixed.js — Quản lý tab In Ghép Nhiều Loại độc lập theo từng danh mục
   ========================================================================== */
(function (global) {
  'use strict';

  var App = global.TEMApp = global.TEMApp || {};
  var State = App.State;
  var state = State.state;
  var $ = State.$;
  var Renderers = App.Renderers;

  function syncUI(updateInputs) {
    if (App.Preview && App.Preview.syncUI) {
      App.Preview.syncUI(updateInputs);
    }
  }

  /* ---------- Chuyển đổi chế độ in ---------- */
  function setPrintMode(mode) {
    state.mode = mode;
    var tabSingle = $('tab-single');
    var tabMixed = $('tab-mixed');
    var secSingle = $('section-single-mode');
    var secMixed = $('section-mixed-mode');
    var panelTitle = $('panel-title-text');

    if (mode === 'single') {
      if (tabSingle) tabSingle.classList.add('active');
      if (tabMixed) tabMixed.classList.remove('active');
      if (secSingle) secSingle.style.display = 'flex';
      if (secMixed) secMixed.style.display = 'none';
      if (panelTitle) panelTitle.textContent = 'Thông Số In Đồng Loạt';
    } else {
      if (tabMixed) tabMixed.classList.add('active');
      if (tabSingle) tabSingle.classList.remove('active');
      if (secSingle) secSingle.style.display = 'none';
      if (secMixed) secMixed.style.display = 'flex';
      if (panelTitle) {
        panelTitle.textContent = (state.category === 'plastic-box')
          ? 'Ghép Nhiều Mã Hộp Nhựa'
          : (state.category === 'shipping-label' ? 'Ghép Nhiều Đơn Kiện' : 'Ghép Nhiều Loại Hũ');
      }
    }
    syncUI(true);
  }

  function addMixedItem() {
    var capInput = $('mix-capacity');
    var packInput = $('mix-packing');
    var countInput = $('mix-count');

    var cap = ((capInput && capInput.value) || '').trim() || '75';
    var pack = ((packInput && packInput.value) || '').trim() || '162';
    var cnt = parseInt(countInput && countInput.value, 10) || 1;
    if (cnt < 1) cnt = 1;

    State.getMixedItems('glass-jar').push({
      type: 'glass-jar',
      capacity: cap,
      packing: pack,
      count: cnt
    });
    State.syncActiveMixedItems();

    if (countInput) countInput.value = '1';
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

    State.getMixedItems('plastic-box').push({
      type: 'plastic-box',
      code: code,
      size: size,
      packing: pack,
      packUnit: 'hộp/cây',
      count: cnt
    });
    State.syncActiveMixedItems();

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

    State.getMixedItems('shipping-label').push({
      type: 'shipping-label',
      orderCode: hd,
      receiverName: rec,
      receiverPhone: phone,
      receiverAddress: dest,
      count: cnt,
      parcelCount: cnt
    });
    State.syncActiveMixedItems();

    if (countInput) countInput.value = '1';
    syncUI(false);
  }

  function removeMixedItem(index) {
    var list = State.getMixedItems(state.category);
    if (index >= 0 && index < list.length) {
      list.splice(index, 1);
      State.syncActiveMixedItems();
      syncUI(false);
    }
  }

  function clearMixedItems() {
    var key = State.normalizeMixedCategory(state.category);
    state.mixedLists[key] = [];
    State.syncActiveMixedItems();
    syncUI(false);
  }

  function renderMixedItemsList() {
    var container = $('mixed-items-container');
    if (!container) return;
    container.innerHTML = '';

    var items = State.syncActiveMixedItems();
    if (items.length === 0) {
      container.innerHTML = '<div style="font-size:12px; color:var(--text-muted); font-style:italic; padding:6px 0;">Chưa có tem nào trong danh sách. Thêm phía trên rồi xem trước bên phải.</div>';
      return;
    }

    items.forEach(function (item, idx) {
      var row = global.document.createElement('div');
      row.className = 'mixed-item-badge';

      var info = global.document.createElement('div');
      info.className = 'mixed-item-info';
      if (item.type === 'plastic-box') {
        var packDisplay = (item.packUnit === 'cây/kiện')
          ? (Renderers.escapeHTML(item.packing) + ' hộp/cây, ' + Renderers.escapeHTML(item.bundle || '3') + ' cây/kiện')
          : (Renderers.escapeHTML(item.packing) + ' ' + Renderers.escapeHTML(item.packUnit || 'hộp/cây'));
        info.innerHTML = '<span class="mixed-item-title">Hộp ' + Renderers.escapeHTML(item.code) + ' &bull; ' + item.count + ' tem</span>' +
                         '<span class="mixed-item-sub">KT: ' + Renderers.escapeHTML(Renderers.formatSizeString(item.size)) + ' | QC: ' + packDisplay + '</span>';
      } else if (item.type === 'shipping-label') {
        info.innerHTML = '<span class="mixed-item-title">HĐ ' + Renderers.escapeHTML(item.orderCode) + ' - ' + Renderers.escapeHTML(item.receiverName) + ' &bull; ' + item.count + ' kiện</span>' +
                         '<span class="mixed-item-sub">Gửi về: ' + Renderers.escapeHTML(item.receiverAddress) + '</span>';
      } else {
        info.innerHTML = '<span class="mixed-item-title">Hũ ' + Renderers.escapeHTML(item.capacity) + ' ml &bull; ' + item.count + ' tem</span>' +
                         '<span class="mixed-item-sub">Quy cách: ' + Renderers.formatPackingString(item.packing) + '</span>';
      }

      var delBtn = global.document.createElement('button');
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

  function bindStepperButton(btnId, inputId, delta) {
    var btn = $(btnId);
    if (!btn) return;
    btn.addEventListener('click', function () {
      var input = $(inputId);
      if (!input) return;
      var nextVal = Math.max(1, Math.min(100, (parseInt(input.value, 10) || 1) + delta));
      input.value = nextVal;
    });
  }

  function bindEvents() {
    if ($('tab-single')) $('tab-single').addEventListener('click', function () { setPrintMode('single'); });
    if ($('tab-mixed')) $('tab-mixed').addEventListener('click', function () { setPrintMode('mixed'); });

    if ($('btn-add-to-sheet')) $('btn-add-to-sheet').addEventListener('click', addMixedItem);
    if ($('btn-add-plastic-to-sheet')) $('btn-add-plastic-to-sheet').addEventListener('click', addMixedPlasticItem);
    if ($('btn-add-ship-to-sheet')) $('btn-add-ship-to-sheet').addEventListener('click', addMixedShippingItem);
    if ($('btn-clear-mixed')) $('btn-clear-mixed').addEventListener('click', clearMixedItems);

    bindStepperButton('btn-mix-minus', 'mix-count', -1);
    bindStepperButton('btn-mix-plus', 'mix-count', 1);
    bindStepperButton('btn-mix-plus5', 'mix-count', 5);
    bindStepperButton('btn-mix-plastic-minus', 'mix-plastic-count', -1);
    bindStepperButton('btn-mix-plastic-plus', 'mix-plastic-count', 1);
    bindStepperButton('btn-mix-plastic-plus5', 'mix-plastic-count', 5);

    ['mix-capacity', 'mix-plastic-code', 'mix-plastic-size'].forEach(function (id) {
      var el = $(id);
      if (el) {
        el.addEventListener('input', function () {
          if (App.Preview && App.Preview.updateAllChips) {
            App.Preview.updateAllChips();
          }
        });
      }
    });
  }

  App.Mixed = {
    setPrintMode: setPrintMode,
    addMixedItem: addMixedItem,
    addMixedPlasticItem: addMixedPlasticItem,
    addMixedShippingItem: addMixedShippingItem,
    removeMixedItem: removeMixedItem,
    clearMixedItems: clearMixedItems,
    renderMixedItemsList: renderMixedItemsList,
    bindEvents: bindEvents
  };
})(window);
