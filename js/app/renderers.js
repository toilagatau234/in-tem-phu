/* ==========================================================================
   renderers.js — Định dạng dữ liệu & dựng HTML từng chiếc tem phụ / phiếu kiện
   ========================================================================== */
(function (global) {
  'use strict';

  var App = global.TEMApp = global.TEMApp || {};
  var state = App.State.state;
  var D = global.TEM && global.TEM.glassJar;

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

  /* ---------- Chống chèn mã HTML từ ô nhập ---------- */
  function escapeHTML(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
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
    if (global.TEM_PARSER && typeof global.TEM_PARSER.parseShippingText === 'function') {
      return global.TEM_PARSER.parseShippingText(raw);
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

  /* ---------- Mã HTML của 1 chiếc tem Hộp nhựa GPPS (Phương án 2) ---------- */
  function buildPlasticSingleLabelHTML(orderTag, customItem) {
    var P = global.TEM.plasticBox;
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
    var P = global.TEM.plasticBox;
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

  App.Renderers = {
    formatPackingString: formatPackingString,
    formatCapacityString: formatCapacityString,
    formatSizeString: formatSizeString,
    escapeHTML: escapeHTML,
    formatPhoneDisplay: formatPhoneDisplay,
    parseShippingText: parseShippingText,
    buildPlasticSingleLabelHTML: buildPlasticSingleLabelHTML,
    buildPlasticRollLabelHTML: buildPlasticRollLabelHTML,
    buildSingleLabelHTML: buildSingleLabelHTML,
    buildRollLabelHTML: buildRollLabelHTML,
    buildParcelLabelHTML: buildParcelLabelHTML
  };
})(window);
