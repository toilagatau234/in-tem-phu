/* ==========================================================================
   glass-jar-view.js — Giao diện form nhập cho Hũ Thuỷ Tinh (Đồng loạt & Ghép)
   ========================================================================== */
(function (global) {
  'use strict';

  var App = global.TEMApp = global.TEMApp || {};
  var Views = App.Views = App.Views || {};

  Views.glassJarSingleHTML = function () {
    return '' +
      '<!-- NHÓM THÔNG SỐ CHO HŨ THỦY TINH -->' +
      '<div id="group-glass-jar">' +
        '<!-- 2. Dung tích -->' +
        '<div class="field">' +
          '<label class="field-label" for="capacity">2. Dung tích phiếu</label>' +
          '<div class="input-wrap">' +
            '<input id="capacity" type="text" inputmode="numeric" pattern="[0-9]*" value="500" placeholder="Ví dụ: 500, 75...">' +
            '<span class="suffix">ml</span>' +
          '</div>' +
          '<div class="chips" id="capacity-chips"></div>' +
        '</div>' +
        '<!-- 3. Quy cách đóng gói (Chỉ gõ số) -->' +
        '<div class="field">' +
          '<label class="field-label" for="packing">3. Quy cách đóng gói (Chỉ gõ số)</label>' +
          '<div class="input-wrap">' +
            '<input id="packing" type="text" inputmode="numeric" pattern="[0-9]*" value="162" placeholder="Ví dụ: 162">' +
            '<span class="suffix">hũ/thùng</span>' +
          '</div>' +
          '<p class="hint" id="packing-hint">Trên tem sẽ ghi: <b>Quy cách đóng gói: 162 hũ/thùng</b></p>' +
        '</div>' +
      '</div>';
  };

  Views.glassJarMixedHTML = function () {
    return '' +
      '<!-- Khối Ghép 1: Hũ Thuỷ Tinh -->' +
      '<div class="mixed-builder-card" id="mixed-group-glass">' +
        '<span class="mixed-builder-title">+ Thêm loại hũ vào tờ in:</span>' +
        '<div class="mixed-row-inputs">' +
          '<div class="field">' +
            '<label class="field-label" for="mix-capacity">Dung tích</label>' +
            '<div class="input-wrap">' +
              '<input id="mix-capacity" type="text" inputmode="numeric" value="75" placeholder="75">' +
              '<span class="suffix">ml</span>' +
            '</div>' +
          '</div>' +
          '<div class="field">' +
            '<label class="field-label" for="mix-packing">Quy cách</label>' +
            '<div class="input-wrap">' +
              '<input id="mix-packing" type="text" inputmode="numeric" value="162" placeholder="162">' +
              '<span class="suffix">hũ/thùng</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="field">' +
          '<div class="chips" id="mix-capacity-chips"></div>' +
        '</div>' +
        '<div class="field">' +
          '<label class="field-label" for="mix-count">Số lượng tem loại này</label>' +
          '<div class="stepper">' +
            '<button class="stepper-btn" type="button" id="btn-mix-minus" title="Giảm">' +
              '<svg class="icon"><use href="#i-minus"/></svg>' +
            '</button>' +
            '<div class="input-wrap">' +
              '<input id="mix-count" type="text" inputmode="numeric" value="1">' +
              '<span class="suffix">tem</span>' +
            '</div>' +
            '<button class="stepper-btn" type="button" id="btn-mix-plus" title="Tăng">' +
              '<svg class="icon"><use href="#i-plus"/></svg>' +
            '</button>' +
            '<button class="stepper-btn btn-plus-step" type="button" id="btn-mix-plus5" title="+5 tem">+5</button>' +
          '</div>' +
        '</div>' +
        '<button type="button" class="btn-add-mixed" id="btn-add-to-sheet">' +
          '<svg class="icon"><use href="#i-plus"/></svg>' +
          '<span>Thêm Hũ Vào Danh Sách In</span>' +
        '</button>' +
      '</div>';
  };
})(window);
