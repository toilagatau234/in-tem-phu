/* ==========================================================================
   kiotviet-ui.js — Dán nhanh KiotViet, Clipboard, Open API & Modal hướng dẫn
   ========================================================================== */
(function (global) {
  'use strict';

  var App = global.TEMApp = global.TEMApp || {};
  var State = App.State;
  var state = State.state;
  var $ = State.$;
  var Repo = App.Repo;
  var Renderers = App.Renderers;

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

  function playBeep() {
    if (App.LanSync && App.LanSync.playBeep) {
      App.LanSync.playBeep();
    }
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
      var nameRow = global.document.createElement('div');
      nameRow.className = 'suggest-row';
      var nLabel = global.document.createElement('span');
      nLabel.className = 'suggest-label';
      nLabel.textContent = '👤 Chọn nhanh tên người nhận (từ Khách hàng / Ghi chú):';
      var nChips = global.document.createElement('div');
      nChips.className = 'chips';
      names.forEach(function (nm) {
        var btn = global.document.createElement('button');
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
      var addrRow = global.document.createElement('div');
      addrRow.className = 'suggest-row';
      var aLabel = global.document.createElement('span');
      aLabel.className = 'suggest-label';
      aLabel.textContent = '📍 Chọn nhanh điểm Gửi về (mặc định Địa chỉ khách):';
      var aChips = global.document.createElement('div');
      aChips.className = 'chips';
      addrs.forEach(function (ad) {
        var btn = global.document.createElement('button');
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

  function applyParsedShippingData(parsed) {
    var foundAny = false;
    if (parsed.orderCode) { state.shippingOrderCode = parsed.orderCode; foundAny = true; }
    if (parsed.receiverName) { state.shippingReceiverName = parsed.receiverName; foundAny = true; }
    if (parsed.receiverPhone) { state.shippingReceiverPhone = parsed.receiverPhone; foundAny = true; }
    if (parsed.receiverAddress) { state.shippingReceiverAddress = parsed.receiverAddress; foundAny = true; }
    if (parsed.parcelCount) { state.shippingParcelCount = parsed.parcelCount; foundAny = true; }
    if (parsed.senderName) { state.shippingSenderName = parsed.senderName; State.saveSenderInfo(); }
    if (parsed.senderPhone) { state.shippingSenderPhone = parsed.senderPhone; State.saveSenderInfo(); }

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

  function readClipboardAndParse(onParsed, fallbackInput) {
    if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.readText) {
      global.navigator.clipboard.readText().then(function (text) {
        if (!text || !text.trim()) {
          showToast('⚠️ Bộ nhớ tạm (Clipboard) đang trống! Hãy copy đơn hàng trên KiotViet trước.', 3500);
          return;
        }
        onParsed(Renderers.parseShippingText(text));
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

  function renderKiotProductsBox(rawCode, products) {
    var box = $('kiot-products-box');
    if (!box) return;

    if (!products || products.length === 0) {
      box.style.display = 'none';
      box.innerHTML = '';
      return;
    }

    box.innerHTML = '';
    var head = global.document.createElement('div');
    head.className = 'kiot-products-head';
    head.innerHTML = '<span>📦 Hàng trong HĐ ' + rawCode + ' (Click để nạp in Tem Phụ):</span>';
    box.appendChild(head);

    var list = global.document.createElement('div');
    list.className = 'kiot-products-list';

    products.forEach(function (prod) {
      var btn = global.document.createElement('button');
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
            State.getMixedItems('glass-jar').push({ type: 'glass-jar', capacity: prod.capacity, packing: '162', count: prod.quantity });
          }
        } else if (prod.type === 'plastic-box') {
          state.category = 'plastic-box';
          state.plasticCode = prod.plasticCode;
          state.count = String(prod.quantity);
          var matchedModel = (global.TEM && global.TEM.plasticBox && Array.isArray(global.TEM.plasticBox.models))
            ? global.TEM.plasticBox.models.find(function (m) { return m.code === prod.plasticCode; })
            : null;
          if (matchedModel) {
            state.plasticSize = matchedModel.size;
            if (matchedModel.pack) state.plasticPacking = String(matchedModel.pack);
          }
          if (state.mode === 'mixed') {
            State.getMixedItems('plastic-box').push({
              type: 'plastic-box',
              code: prod.plasticCode,
              size: (matchedModel && matchedModel.size) || state.plasticSize || '200 × 73 mm',
              packing: (matchedModel && matchedModel.pack) ? String(matchedModel.pack) : '28',
              packUnit: 'hộp/cây',
              count: prod.quantity
            });
          }
        }
        State.syncActiveMixedItems();
        syncUI(true);
        playBeep();
        showToast('✅ Đã nạp <b>' + prod.quantity + ' tem</b> ' + (prod.type === 'glass-jar' ? 'Hũ ' + prod.capacity + 'ml' : prod.plasticCode) + ' vào bảng in!', 3500);
      });

      list.appendChild(btn);
    });

    box.appendChild(list);
    box.style.display = 'flex';
  }

  function fetchKiotInvoiceDirect(code) {
    var shipHdInput = $('shipping-order-code');
    var modalKiot = $('modal-kiot-guide');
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

    var apiUrl = Repo.getApiBaseUrl() + '/api/kiotviet/invoice?code=' + encodeURIComponent(searchCode);
    var fetchFn = global.fetch || fetch;
    fetchFn(apiUrl)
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

  function bindEvents() {
    var smartPasteInput = $('smart-paste-input');
    if (smartPasteInput) {
      smartPasteInput.addEventListener('input', function (e) {
        var val = e.target.value;
        if (!val || !val.trim()) return;
        var parsed = Renderers.parseShippingText(val);
        e.target.value = '';
        applyParsedShippingData(parsed);
      });
    }

    var mixSmartPasteInput = $('mix-smart-paste-input');
    if (mixSmartPasteInput) {
      mixSmartPasteInput.addEventListener('input', function (e) {
        var val = e.target.value;
        if (!val || !val.trim()) return;
        var parsed = Renderers.parseShippingText(val);
        e.target.value = '';
        applyParsedToMixedShipping(parsed);
      });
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

    var btnFetchKiot = $('btn-fetch-kiot-order');
    if (btnFetchKiot) {
      btnFetchKiot.addEventListener('click', function () {
        fetchKiotInvoiceDirect();
      });
    }

    var shipHdInput = $('shipping-order-code');
    if (shipHdInput) {
      shipHdInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          fetchKiotInvoiceDirect(shipHdInput.value);
        }
      });
    }

    // Tự động gắn URL máy chủ in hiện tại vào Bookmarklet 1-Click KiotViet
    var kiotBookmarkletLink = $('kiot-bookmarklet-link');
    if (kiotBookmarkletLink) {
      var targetBaseUrl = window.location.origin + '/?cat=shipping-label#kiotraw=';
      var bmCode = 'javascript:(function(){var s=window.getSelection().toString().trim();var t=s||document.body.innerText||"";if(t.length>3200){t=t.slice(0,3200);}window.open(' + JSON.stringify(targetBaseUrl) + '+encodeURIComponent(t),"_blank");})();';
      kiotBookmarkletLink.setAttribute('href', bmCode);
    }

    var pending = State.getPendingKiotParsed();
    if (pending) {
      renderSmartPasteSuggestions(pending);
      State.setPendingKiotParsed(null);
    }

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
  }

  App.KiotVietUI = {
    renderSmartPasteSuggestions: renderSmartPasteSuggestions,
    applyParsedShippingData: applyParsedShippingData,
    applyParsedToMixedShipping: applyParsedToMixedShipping,
    readClipboardAndParse: readClipboardAndParse,
    fetchKiotInvoiceDirect: fetchKiotInvoiceDirect,
    renderKiotProductsBox: renderKiotProductsBox,
    bindEvents: bindEvents
  };
})(window);
