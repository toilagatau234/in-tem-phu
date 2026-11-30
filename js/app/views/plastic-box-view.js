/* ==========================================================================
   plastic-box-view.js — Giao diện form nhập cho Hộp Nhựa GPPS (Đồng loạt & Ghép)
   ========================================================================== */
(function (global) {
  'use strict';

  var App = global.TEMApp = global.TEMApp || {};
  var Views = App.Views = App.Views || {};

  Views.plasticBoxSingleHTML = function () {
    return '' +
      '<!-- NHÓM THÔNG SỐ CHO HỘP NHỰA GPPS -->' +
      '<div id="group-plastic-box" style="display: none;">' +
        '<!-- 2. Chọn nhanh mã & kích thước mẫu -->' +
        '<div class="field">' +
          '<label class="field-label">2. Chọn nhanh Mã hộp &amp; Kích thước tương ứng</label>' +
          '<div class="chips" id="plastic-model-chips"></div>' +
        '</div>' +
        '<!-- Nhập mã & kích thước thủ công nếu chưa có trong danh sách -->' +
        '<div class="field">' +
          '<div style="display: grid; grid-template-columns: 1fr 1.3fr; gap: var(--space-2);">' +
            '<div>' +
              '<label class="field-label" for="plastic-code">Mã sản phẩm</label>' +
              '<div class="input-wrap">' +
                '<input id="plastic-code" type="text" value="T.1688" placeholder="T.1688">' +
              '</div>' +
            '</div>' +
            '<div>' +
              '<label class="field-label" for="plastic-size">Kích thước hộp</label>' +
              '<div class="input-wrap">' +
                '<span class="prefix" id="plastic-size-prefix">Ø</span>' +
                '<input id="plastic-size" type="text" value="200 × 73 mm" placeholder="200 × 73 mm">' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<p class="hint">Nhân viên có thể tự gõ mã &amp; kích thước mới nếu chưa có trong danh sách trên.</p>' +
        '</div>' +
        '<!-- 3. Quy cách đóng gói hộp nhựa -->' +
        '<div class="field">' +
          '<label class="field-label">3. Quy cách đóng gói</label>' +
          '<div class="segmented-toggle" id="plastic-unit-toggle" style="margin-bottom: var(--space-2);">' +
            '<button type="button" class="seg-btn active" data-unit="hộp/cây">hộp/cây</button>' +
            '<button type="button" class="seg-btn" data-unit="cây/kiện">cây/kiện</button>' +
          '</div>' +
          '<!-- Hàng 1: Số hộp / cây -->' +
          '<div id="wrap-plastic-box-per-pack">' +
            '<label class="field-sublabel" id="plastic-box-label" style="font-size: 0.82rem; font-weight: 600; color: var(--text-muted); margin-bottom: 4px; display: block;">Số lượng hộp trong 1 cây:</label>' +
            '<div class="chips" id="plastic-packing-chips" style="margin-bottom: var(--space-2);"></div>' +
            '<div class="input-wrap">' +
              '<input id="plastic-packing" type="text" inputmode="numeric" pattern="[0-9]*" value="28" placeholder="Số hộp mỗi cây">' +
              '<span class="suffix" id="plastic-unit-suffix">hộp/cây</span>' +
            '</div>' +
          '</div>' +
          '<!-- Hàng 2: Số cây / kiện (bó cây thành kiện) -->' +
          '<div id="wrap-plastic-bundle" style="margin-top: var(--space-2); display: none;">' +
            '<label class="field-sublabel" style="font-size: 0.82rem; font-weight: 600; color: var(--text-muted); margin-bottom: 4px; display: block;">Số cây bó thành 1 kiện:</label>' +
            '<div class="chips" id="plastic-bundle-chips" style="margin-bottom: var(--space-2);"></div>' +
            '<div class="input-wrap">' +
              '<input id="plastic-bundle" type="text" inputmode="numeric" pattern="[0-9]*" value="3" placeholder="Số cây mỗi kiện">' +
              '<span class="suffix">cây/kiện</span>' +
            '</div>' +
          '</div>' +
          '<p class="hint" id="plastic-packing-hint" style="margin-top: var(--space-2);">Trên tem sẽ ghi: <b>Quy cách: 28 hộp/cây</b></p>' +
        '</div>' +
      '</div>';
  };

  Views.plasticBoxMixedHTML = function () {
    return '' +
      '<!-- Khối Ghép 2: Hộp Nhựa GPPS -->' +
      '<div class="mixed-builder-card" id="mixed-group-plastic" style="display: none;">' +
        '<span class="mixed-builder-title">+ Thêm mã hộp nhựa vào tờ in:</span>' +
        '<div class="field">' +
          '<label class="field-label">Chọn nhanh Mã hộp &amp; Kích thước tương ứng</label>' +
          '<div class="chips" id="mix-plastic-model-chips"></div>' +
        '</div>' +
        '<div class="mixed-row-inputs">' +
          '<div class="field">' +
            '<label class="field-label" for="mix-plastic-code">Mã sản phẩm</label>' +
            '<div class="input-wrap">' +
              '<input id="mix-plastic-code" type="text" value="T.1688" placeholder="T.1688">' +
            '</div>' +
          '</div>' +
          '<div class="field">' +
            '<label class="field-label" for="mix-plastic-size">Kích thước</label>' +
            '<div class="input-wrap">' +
              '<input id="mix-plastic-size" type="text" value="200 × 73 mm" placeholder="200 × 73 mm">' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="field">' +
          '<label class="field-label" for="mix-plastic-packing">Quy cách đóng gói</label>' +
          '<div class="input-wrap">' +
            '<input id="mix-plastic-packing" type="text" inputmode="numeric" value="28" placeholder="28">' +
            '<span class="suffix">hộp/cây</span>' +
          '</div>' +
        '</div>' +
        '<div class="field">' +
          '<label class="field-label" for="mix-plastic-count">Số lượng tem loại này</label>' +
          '<div class="stepper">' +
            '<button class="stepper-btn" type="button" id="btn-mix-plastic-minus" title="Giảm">' +
              '<svg class="icon"><use href="#i-minus"/></svg>' +
            '</button>' +
            '<div class="input-wrap">' +
              '<input id="mix-plastic-count" type="text" inputmode="numeric" value="1">' +
              '<span class="suffix">tem</span>' +
            '</div>' +
            '<button class="stepper-btn" type="button" id="btn-mix-plastic-plus" title="Tăng">' +
              '<svg class="icon"><use href="#i-plus"/></svg>' +
            '</button>' +
            '<button class="stepper-btn btn-plus-step" type="button" id="btn-mix-plastic-plus5" title="+5 tem">+5</button>' +
          '</div>' +
        '</div>' +
        '<button type="button" class="btn-add-mixed" id="btn-add-plastic-to-sheet">' +
          '<svg class="icon"><use href="#i-plus"/></svg>' +
          '<span>Thêm Hộp Nhựa Vào Danh Sách</span>' +
        '</button>' +
      '</div>';
  };
})(window);
