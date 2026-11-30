/* ==========================================================================
   preview.js — Chips chọn nhanh, dựng bản xem trước A4/58x40mm, zoom & syncUI
   ========================================================================== */
(function (global) {
  'use strict';

  var App = global.TEMApp = global.TEMApp || {};
  var State = App.State;
  var state = State.state;
  var $ = State.$;
  var MAX_LABELS = State.MAX_LABELS;
  var Renderers = App.Renderers;

  /* ---------- Tạo danh sách nút bấm chọn nhanh (Chips) ---------- */
  function renderChips(containerId, items, labelFn, isSelectedFn, onSelect) {
    var container = $(containerId);
    if (!container) return;
    container.innerHTML = '';
    items.forEach(function (item) {
      var btn = global.document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = labelFn(item);
      btn.setAttribute('aria-pressed', isSelectedFn(item) ? 'true' : 'false');
      btn.addEventListener('click', function () { onSelect(item); });
      container.appendChild(btn);
    });
  }

  function updateAllChips() {
    var D = global.TEM.glassJar;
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
        return $('mix-capacity') && $('mix-capacity').value === num;
      },
      function (c) {
        if ($('mix-capacity')) $('mix-capacity').value = c.replace(/\D+/g, '');
        updateAllChips();
      }
    );

    // 4. Chọn nhanh mã & kích thước Hộp nhựa GPPS
    var P = global.TEM.plasticBox;
    if (P && P.models) {
      var modelContainer = $('plastic-model-chips');
      if (modelContainer) {
        modelContainer.innerHTML = '';
        P.models.forEach(function (m) {
          var btn = global.document.createElement('button');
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

      // 4b. Chọn nhanh mã & kích thước Hộp nhựa GPPS (Tab In ghép nhiều loại)
      var mixModelContainer = $('mix-plastic-model-chips');
      if (mixModelContainer) {
        mixModelContainer.innerHTML = '';
        var curMixCode = (($('mix-plastic-code') && $('mix-plastic-code').value) || '').trim();
        var curMixSize = (($('mix-plastic-size') && $('mix-plastic-size').value) || '').replace(/^[Øø]/, '').trim();
        P.models.forEach(function (m) {
          var btn = global.document.createElement('button');
          btn.type = 'button';
          var mSizeNorm = (m.size || '').replace(/^[Øø]/, '').trim();
          var isSel = (curMixCode === m.code && curMixSize === mSizeNorm);
          btn.className = 'chip' + (isSel ? ' active' : '');
          btn.setAttribute('aria-pressed', isSel ? 'true' : 'false');
          btn.innerHTML = '<strong>' + Renderers.escapeHTML(m.code) + '</strong> <span class="chip-sub">(' + Renderers.escapeHTML(m.size) + ')</span>';
          btn.title = m.code + ' — ' + m.size;
          btn.addEventListener('click', function () {
            if ($('mix-plastic-code')) $('mix-plastic-code').value = m.code;
            if ($('mix-plastic-size')) $('mix-plastic-size').value = m.size;
            if (m.pack && $('mix-plastic-packing')) {
              $('mix-plastic-packing').value = String(m.pack);
            }
            updateAllChips();
          });
          mixModelContainer.appendChild(btn);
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
    var S = global.TEM.shippingLabel;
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

  /* ---------- Dựng các trang in xem trước (Hỗ trợ Xprinter Cuộn 58x40 & Canon A4) ---------- */
  function renderPreviewSheets(isPrinting) {
    var stage = $('stage');
    if (!stage) return 0;

    var buildParcelLabelHTML = Renderers.buildParcelLabelHTML;
    var buildRollLabelHTML = Renderers.buildRollLabelHTML;
    var buildPlasticRollLabelHTML = Renderers.buildPlasticRollLabelHTML;
    var buildSingleLabelHTML = Renderers.buildSingleLabelHTML;
    var buildPlasticSingleLabelHTML = Renderers.buildPlasticSingleLabelHTML;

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
        var mixedShipItems = State.getMixedItems('shipping-label').filter(function (it) {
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

        var pageCard = global.document.createElement('div');
        pageCard.className = 'page-card';

        var badgeDesc = (page === 1 && hasStorageLabel)
          ? ' - gồm 1 phiếu kẹp HĐ'
          : '';

        var badge = global.document.createElement('div');
        badge.className = 'page-header-badge app-chrome';
        badge.innerHTML = '<span class="badge-num">TỜ A4 SỐ ' + page + ' / ' + totalPages + '</span>' +
                          '<span class="badge-count">(Chứa ' + pageParcels.length + ' thẻ' + badgeDesc + ')</span>';

        var frame = global.document.createElement('div');
        frame.className = 'sheet-frame';
        frame.setAttribute('role', 'img');
        frame.setAttribute('aria-label', 'Tờ A4 số ' + page + ' trên ' + totalPages + ', ' + pageParcels.length + ' thẻ');

        var sheet = global.document.createElement('div');
        sheet.className = 'sheet';

        var grid = global.document.createElement('div');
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
          var frag = global.document.createDocumentFragment();
          for (var i = currentCards.length; i < n; i++) {
            var newCard = global.document.createElement('div');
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
      var singleDesc = (state.category === 'plastic-box') ? (state.plasticCode || 'Hộp Nhựa GPPS') : ('Hũ ' + (state.capacity || '...') + ' ml');
      if (state.mode === 'single') {
        for (var idxSingle = 0; idxSingle < n; idxSingle++) {
          var tag = (n > 1) ? ((idxSingle + 1) + '/' + n) : '';
          rollItems.push({
            capacity: state.capacity,
            packing: state.packing,
            desc: singleDesc,
            html: buildRollLabelHTML(state.capacity, state.packing, tag),
            index: idxSingle + 1,
            tag: tag
          });
        }
      } else {
        var activeMixedRoll = State.getMixedItems(state.category);
        var totalMixedCount = 0;
        activeMixedRoll.forEach(function (it) { totalMixedCount += it.count; });

        var idxMixed = 1;
        activeMixedRoll.forEach(function (item) {
          var itemDesc = (item.type === 'plastic-box' || state.category === 'plastic-box')
            ? ('Hộp ' + (item.code || 'GPPS'))
            : ('Hũ ' + (item.capacity || '...') + ' ml');
          for (var k = 0; k < item.count; k++) {
            var tagMixed = (totalMixedCount > 1) ? (idxMixed + '/' + totalMixedCount) : '';
            var htmlRoll = (item.type === 'plastic-box' || state.category === 'plastic-box')
              ? buildPlasticRollLabelHTML(tagMixed, item)
              : buildRollLabelHTML(item.capacity, item.packing, tagMixed);
            rollItems.push({
              capacity: item.capacity,
              packing: item.packing,
              desc: itemDesc,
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
      rollItems.forEach(function (item) {
        var card = global.document.createElement('div');
        card.className = 'roll-label-card';

        var badge = global.document.createElement('div');
        badge.className = 'page-header-badge app-chrome';
        badge.innerHTML = '<span class="badge-num">TEM CUỘN SỐ ' + item.index + ' / ' + totalRolls + '</span>' +
                          '<span class="badge-count">(58×40mm • ' + Renderers.escapeHTML(item.desc || singleDesc) + ')</span>';

        var frame = global.document.createElement('div');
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
      var activeMixedA4 = State.getMixedItems(state.category);
      var totalMixedA4 = 0;
      activeMixedA4.forEach(function (it) { totalMixedA4 += it.count; });

      var currA4Idx = 1;
      activeMixedA4.forEach(function (item) {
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

      var pageCard = global.document.createElement('div');
      pageCard.className = 'page-card';

      var badge = global.document.createElement('div');
      badge.className = 'page-header-badge app-chrome';
      badge.innerHTML = '<span class="badge-num">TỜ A4 SỐ ' + page + ' / ' + totalPages + '</span>' +
                        '<span class="badge-count">(Chứa ' + labelsThisPage.length + ' tem)</span>';

      var frame = global.document.createElement('div');
      frame.className = 'sheet-frame';
      frame.setAttribute('role', 'img');
      frame.setAttribute('aria-label', 'Trang ' + page + ' trên ' + totalPages + ', ' + labelsThisPage.length + ' tem');

      var sheet = global.document.createElement('div');
      sheet.className = 'sheet';

      var grid = global.document.createElement('div');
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
    if (global.__CUSTOM_TPL_ACTIVE__ && global.CustomTemplatesBridge) {
      global.CustomTemplatesBridge.adjustPreviewScale();
      return;
    }
    var stage = $('stage');
    var rightPanel = global.document.querySelector('.right-preview-panel');
    if (!stage || !rightPanel) return;

    var isMobile = (global.innerWidth <= 899);
    var viewportW = Math.min(global.innerWidth || 360, global.document.documentElement.clientWidth || 360);

    if (state.printer === 'xprinter') {
      var mmToPx = 96 / 25.4;
      var cardW = 58 * mmToPx; // ≈ 219.2px
      var rollScale = 1.25;

      if (state.zoom === 'fit') {
        var availableW = isMobile ? (viewportW - 24) : (rightPanel.clientWidth - 56);
        if (availableW >= 880) {
          rollScale = Math.min(1.30, Math.max(0.95, (availableW - 54) / (3 * cardW)));
        } else if (availableW >= 560) {
          rollScale = Math.min(1.25, Math.max(0.90, (availableW - 36) / (2 * cardW)));
        } else {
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
    var mmToPxA4 = 96 / 25.4;
    var a4WidthPx = 210 * mmToPxA4; // ≈ 793.7px
    var scale = 0.85;

    if (state.zoom === 'fit') {
      var availableWidth = isMobile ? Math.max(260, viewportW - 24) : (rightPanel.clientWidth - 48);
      var maxFitScale = isMobile ? 0.90 : 0.96;
      scale = Math.min(maxFitScale, Math.max(0.25, availableWidth / a4WidthPx));
    } else if (state.zoom === 1.0 || state.zoom === '1.0') {
      scale = 1.0;
    } else {
      scale = parseFloat(state.zoom) || (isMobile ? 0.42 : 0.85);
    }

    stage.style.setProperty('--scale', scale.toFixed(4));
  }

  /* ---------- Đồng bộ dữ liệu & Giao diện ---------- */
  function syncUI(updateInputElements) {
    if (global.__CUSTOM_TPL_ACTIVE__ && global.CustomTemplatesBridge) {
      if (updateInputElements && $('count')) $('count').value = state.count;
      global.CustomTemplatesBridge.sync(updateInputElements);
      return;
    }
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
    State.syncActiveMixedItems();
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
      var hasStorage = (state.mode !== 'mixed') && (state.shippingIncludeStorage !== false);
      if (state.mode === 'mixed') {
        totalLabels = 0;
        State.getMixedItems('shipping-label').forEach(function (m) {
          totalLabels += parseInt(m.count || m.parcelCount, 10) || 1;
        });
        if (App.Mixed && App.Mixed.renderMixedItemsList) App.Mixed.renderMixedItemsList();
      } else {
        totalLabels = parcelsCount + (hasStorage ? 1 : 0);
      }
      var sDens = parseInt(state.shippingDensity, 10) || 8;
      var totalPages = totalLabels ? Math.ceil(totalLabels / sDens) : 0;

      var summaryText = (state.mode === 'mixed')
        ? (totalLabels + ' kiện ghép • ' + totalPages + ' tờ A4 (' + (state.a4Brand || 'A4') + ')')
        : (hasStorage
            ? parcelsCount + ' kiện (+ 1 phiếu kẹp HĐ) • ' + totalPages + ' tờ A4 (' + (state.a4Brand || 'A4') + ')'
            : parcelsCount + ' kiện • ' + totalPages + ' tờ A4 (' + (state.a4Brand || 'A4') + ')');

      if ($('badge-summary')) $('badge-summary').textContent = summaryText;

      var previewTitle = global.document.querySelector('.preview-title span');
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
      State.saveState();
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
        $('packing-hint').innerHTML = 'Trên tem sẽ ghi: <b>Quy cách đóng gói: ' + Renderers.formatPackingString(state.packing) + '</b>';
      }
    } else {
      State.getMixedItems(cat).forEach(function (it) {
        totalLabels += it.count;
      });
      if (App.Mixed && App.Mixed.renderMixedItemsList) App.Mixed.renderMixedItemsList();
    }

    var totalPages = totalLabels ? (isXp ? totalLabels : Math.ceil(totalLabels / per)) : 0;
    var summaryText = '';
    if (totalLabels) {
      summaryText = isXp ? (totalLabels + ' tem cuộn • 58×40mm') : (totalLabels + ' tem • ' + totalPages + ' tờ A4');
    } else {
      summaryText = 'Chưa có tem in';
    }

    if ($('badge-summary')) $('badge-summary').textContent = summaryText;

    if (App.Printers && App.Printers.updateRollPrinterUI) {
      App.Printers.updateRollPrinterUI();
    }

    var readyRollNames = Array.isArray(state.readyRollPrinters) ? state.readyRollPrinters : [];
    var isParallelRoll = isXp && readyRollNames.length >= 2 && (state.rollDispatchMode === 'auto' || !state.rollDispatchMode);
    var activeRollDesc = isParallelRoll
      ? 'Song song 2 máy (58×40mm)'
      : (state.rollDispatchMode && state.rollDispatchMode !== 'auto'
          ? state.rollDispatchMode + ' 58×40'
          : (readyRollNames[0] ? (readyRollNames[0] + ' 58×40') : 'Xprinter 58×40mm'));

    var previewTitle = global.document.querySelector('.preview-title span');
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
        if (global.__IS_REMOTE_MOBILE__) {
          btnSpan.textContent = isXp ? ('GỬI IN (' + activeRollDesc + ')') : ('GỬI IN TỚI MÁY TÍNH (' + (state.a4Brand || 'A4') + ')');
        } else {
          btnSpan.textContent = isXp ? ('IN TEM CUỘN (' + activeRollDesc + ')') : ('IN TEM NGAY (' + (state.a4Brand || 'A4') + ')');
        }
      }
    }

    var cancelBtn = $('cancel-print-btn');
    if (cancelBtn) {
      var showCancel = isXp && (state.category !== 'shipping-label') && (global.location.protocol.startsWith('http') || global.__SERVER_AVAILABLE__);
      cancelBtn.style.display = showCancel ? 'inline-flex' : 'none';
    }

    renderPreviewSheets();
    updateAllChips();
    State.saveState();
  }

  function bindZoomEvents() {
    var getCompStyle = global.getComputedStyle || getComputedStyle;
    if ($('btn-zoom-out')) {
      $('btn-zoom-out').addEventListener('click', function () {
        var current = parseFloat(getCompStyle($('stage')).getPropertyValue('--scale')) || 0.85;
        state.zoom = Math.max(0.25, current - 0.08).toFixed(2);
        adjustPreviewScale();
      });
    }
    if ($('btn-zoom-in')) {
      $('btn-zoom-in').addEventListener('click', function () {
        var current = parseFloat(getCompStyle($('stage')).getPropertyValue('--scale')) || 0.85;
        state.zoom = Math.min(1.5, current + 0.08).toFixed(2);
        adjustPreviewScale();
      });
    }
    if ($('btn-zoom-100')) {
      $('btn-zoom-100').addEventListener('click', function () {
        state.zoom = 1.0;
        adjustPreviewScale();
      });
    }
    if ($('btn-zoom-fit')) {
      $('btn-zoom-fit').addEventListener('click', function () {
        state.zoom = 'fit';
        adjustPreviewScale();
      });
    }
    global.addEventListener('resize', function () {
      if (state.zoom === 'fit' || global.innerWidth <= 899) {
        adjustPreviewScale();
      }
    });
  }

  App.Preview = {
    renderChips: renderChips,
    updateAllChips: updateAllChips,
    renderPreviewSheets: renderPreviewSheets,
    adjustPreviewScale: adjustPreviewScale,
    syncUI: syncUI,
    bindZoomEvents: bindZoomEvents
  };
})(window);
