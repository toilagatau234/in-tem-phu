/* ==========================================================================
   shipping-label-view.js — Giao diện form nhập cho Phiếu Kiện Chành Xe
   ========================================================================== */
(function (global) {
  'use strict';

  var App = global.TEMApp = global.TEMApp || {};
  var Views = App.Views = App.Views || {};

  Views.shippingLabelSingleHTML = function () {
    return '' +
      '<!-- NHÓM THÔNG SỐ CHO PHIẾU KIỆN CHÀNH XE -->' +
      '<div id="group-shipping-label" style="display: none;">' +
        '<!-- Hộp Nhập Nhanh Thông Minh KiotViet -->' +
        '<div class="smart-paste-box">' +
          '<div class="smart-paste-head">' +
            '<span class="smart-paste-title">⚡ Nhập nhanh từ KiotViet:</span>' +
            '<button type="button" class="btn-paste-clipboard" id="btn-paste-clipboard" title="Tự động đọc nội dung vừa copy trên KiotViet và điền vào form">' +
              '📋 Dán từ Clipboard (1-Chạm)' +
            '</button>' +
          '</div>' +
          '<div class="input-wrap">' +
            '<textarea id="smart-paste-input" rows="2" placeholder="Dán (Ctrl+V) text đơn hàng copy từ KiotViet vào đây để tự động điền..."></textarea>' +
          '</div>' +
          '<div id="smart-paste-suggestions" class="smart-paste-suggestions" style="display: none;"></div>' +
          '<div class="smart-paste-hints">' +
            '<span>💡 Copy cả cụm HĐ, tên, SĐT, địa chỉ rồi paste vào đây!</span>' +
            '<button type="button" class="btn-link-help" id="btn-kiot-guide">🔗 Cách lấy đơn 1-Click</button>' +
          '</div>' +
        '</div>' +
        '<!-- 1. Thông tin Đơn hàng & Số lượng kiện -->' +
        '<div class="field">' +
          '<div style="display: grid; grid-template-columns: 1.1fr 1fr; gap: var(--space-2);">' +
            '<div>' +
              '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">' +
                '<label class="field-label" for="shipping-order-code" style="margin: 0;">Mã hóa đơn (HĐ)</label>' +
                '<button type="button" class="btn-text-sm" id="btn-fetch-kiot-order" title="Kéo đơn trực tiếp từ KiotViet API bằng mã HĐ">Kéo đơn Kiot</button>' +
              '</div>' +
              '<div class="input-wrap">' +
                '<input id="shipping-order-code" type="text" value="33922" placeholder="Ví dụ: 33922">' +
              '</div>' +
            '</div>' +
            '<div>' +
              '<div style="display: flex; justify-content: flex-end;">' +
                '<label class="field-label" for="shipping-parcel-count">Số lượng kiện</label>' +
              '</div>' +
              '<div class="input-wrap" id="shipping-parcel-count-wrap">' +
                '<input id="shipping-parcel-count" type="text" inputmode="numeric" pattern="[0-9]*" value="3">' +
                '<span class="suffix">kiện</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div id="kiot-products-box" class="kiot-products-box" style="display: none;"></div>' +
          '<div class="stepper" style="margin-top: var(--space-2);">' +
            '<button class="stepper-btn" type="button" id="btn-shipping-minus" title="Giảm 1 kiện">' +
              '<svg class="icon"><use href="#i-minus"/></svg>' +
            '</button>' +
            '<div class="chips" id="shipping-count-chips" style="flex: 1; margin: 0; justify-content: center;"></div>' +
            '<button class="stepper-btn" type="button" id="btn-shipping-plus" title="Tăng 1 kiện">' +
              '<svg class="icon"><use href="#i-plus"/></svg>' +
            '</button>' +
            '<button class="stepper-btn btn-plus-step" type="button" id="btn-shipping-plus5" title="+5 kiện">+5</button>' +
          '</div>' +
          '<div class="custom-checkbox-group">' +
            '<label class="custom-checkbox-card" for="shipping-numbering-toggle">' +
              '<input type="checkbox" id="shipping-numbering-toggle" checked>' +
              '<span class="custom-checkbox-box">' +
                '<svg class="check-icon" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>' +
              '</span>' +
              '<div class="checkbox-text-group">' +
                '<span class="checkbox-title">Đánh số kiện theo bộ (Kiện 1/3, 2/3...)</span>' +
                '<span class="checkbox-desc">Tự động in số thứ tự từng kiện</span>' +
              '</div>' +
            '</label>' +
            '<label class="custom-checkbox-card" for="shipping-storage-toggle" title="Tự động in thêm 1 phiếu đầu tiên ghi tổng kiện để kẹp vào HĐ lưu kho (hiển thị trực tiếp trên bản xem trước)">' +
              '<input type="checkbox" id="shipping-storage-toggle" checked>' +
              '<span class="custom-checkbox-box">' +
                '<svg class="check-icon" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>' +
              '</span>' +
              '<div class="checkbox-text-group">' +
                '<span class="checkbox-title">In thêm 1 phiếu kẹp HĐ lưu kho</span>' +
                '<span class="checkbox-desc">Phiếu đầu tiên ghi tổng kiện</span>' +
              '</div>' +
            '</label>' +
          '</div>' +
        '</div>' +
        '<!-- 2. Thông tin Người Nhận -->' +
        '<div class="field">' +
          '<label class="field-label">2. Thông tin Người Nhận (Khách hàng)</label>' +
          '<div style="display: grid; grid-template-columns: 1.2fr 1fr; gap: var(--space-2); margin-bottom: var(--space-2);">' +
            '<div>' +
              '<div class="input-wrap">' +
                '<input id="shipping-receiver-name" type="text" value="Chị Uyên Vy - Thủ Dầu Một" placeholder="Tên khách hàng">' +
              '</div>' +
            '</div>' +
            '<div>' +
              '<div class="input-wrap">' +
                '<input id="shipping-receiver-phone" type="tel" value="0933151486" placeholder="SĐT nhận hàng">' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="input-wrap">' +
            '<input id="shipping-receiver-address" type="text" value="Phường Thủ Dầu Một" placeholder="Gửi về (Chành xe / Điểm nhận / Địa chỉ)">' +
          '</div>' +
        '</div>' +
        '<!-- 3. Thông tin Người Gửi (2 nút cố định: DTL / Không người gửi) -->' +
        '<div class="field">' +
          '<label class="field-label">3. Thông tin Người Gửi</label>' +
          '<div class="segmented-toggle" id="sender-preset-toggle" style="margin-bottom: var(--space-2);">' +
            '<button type="button" class="seg-btn active" id="btn-sender-dtl" data-sender-mode="dtl">🏢 DTL (0858 105 272)</button>' +
            '<button type="button" class="seg-btn" id="btn-sender-none" data-sender-mode="none">🚫 Không để người gửi</button>' +
          '</div>' +
          '<div id="wrap-sender-inputs" style="display: grid; grid-template-columns: 1.1fr 1fr; gap: var(--space-2);">' +
            '<div class="input-wrap">' +
              '<input id="shipping-sender-name" type="text" value="DTL" placeholder="Tên người gửi">' +
            '</div>' +
            '<div class="input-wrap">' +
              '<input id="shipping-sender-phone" type="tel" value="0858105272" placeholder="SĐT người gửi">' +
            '</div>' +
          '</div>' +
          '<p class="hint" id="shipping-sender-hint">Người gửi: <b>DTL - 0858 105 272</b></p>' +
        '</div>' +
      '</div>';
  };

  Views.shippingLabelMixedHTML = function () {
    return '' +
      '<!-- Khối Ghép 3: Phiếu Kiện Chành Xe -->' +
      '<div class="mixed-builder-card" id="mixed-group-shipping" style="display: none;">' +
        '<span class="mixed-builder-title">+ Thêm đơn kiện vào tờ ghép:</span>' +
        '<div class="smart-paste-box" style="margin-bottom: var(--space-2); padding: 10px;">' +
          '<div class="smart-paste-head">' +
            '<span class="smart-paste-title">⚡ Nhập nhanh KiotViet:</span>' +
            '<button type="button" class="btn-paste-clipboard" id="btn-mix-paste-clipboard" title="Đọc đơn KiotViet từ Clipboard điền vào dòng thêm">📋 Dán Clipboard</button>' +
          '</div>' +
          '<div class="input-wrap">' +
            '<textarea id="mix-smart-paste-input" rows="1" placeholder="Hoặc dán (Ctrl+V) text KiotViet vào đây..."></textarea>' +
          '</div>' +
        '</div>' +
        '<div class="mixed-row-inputs">' +
          '<div class="field">' +
            '<label class="field-label" for="mix-ship-hd">Mã hóa đơn (HĐ)</label>' +
            '<div class="input-wrap">' +
              '<input id="mix-ship-hd" type="text" value="33922" placeholder="33922">' +
            '</div>' +
          '</div>' +
          '<div class="field">' +
            '<label class="field-label" for="mix-ship-count">Số kiện đơn này</label>' +
            '<div class="input-wrap">' +
              '<input id="mix-ship-count" type="text" inputmode="numeric" value="2" placeholder="2">' +
              '<span class="suffix">kiện</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="mixed-row-inputs">' +
          '<div class="field">' +
            '<label class="field-label" for="mix-ship-rec">Tên người nhận</label>' +
            '<div class="input-wrap">' +
              '<input id="mix-ship-rec" type="text" value="Chị Uyên Vy" placeholder="Tên khách hàng">' +
            '</div>' +
          '</div>' +
          '<div class="field">' +
            '<label class="field-label" for="mix-ship-phone">Số điện thoại</label>' +
            '<div class="input-wrap">' +
              '<input id="mix-ship-phone" type="tel" value="0933151486" placeholder="SĐT">' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="field">' +
          '<label class="field-label" for="mix-ship-dest">Gửi về (Chành xe / Địa chỉ)</label>' +
          '<div class="input-wrap">' +
            '<input id="mix-ship-dest" type="text" value="Thủ Dầu Một" placeholder="Khu vực / Địa chỉ">' +
          '</div>' +
        '</div>' +
        '<button type="button" class="btn-add-mixed" id="btn-add-ship-to-sheet">' +
          '<svg class="icon"><use href="#i-plus"/></svg>' +
          '<span>Thêm Đơn Kiện Vào Danh Sách</span>' +
        '</button>' +
      '</div>';
  };
})(window);
