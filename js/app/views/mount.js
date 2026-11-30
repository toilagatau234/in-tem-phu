/* ==========================================================================
   mount.js — Dựng các vùng giao diện module vào shell index.html (offline-safe)
   ========================================================================== */
(function (global) {
  'use strict';

  var App = global.TEMApp = global.TEMApp || {};
  var Views = App.Views = App.Views || {};

  Views.generalCountHTML = function () {
    return '' +
      '<!-- 1. Số lượng tem cần in (Dành cho Hũ Thủy Tinh & Hộp Nhựa) -->' +
      '<div class="field" id="field-general-count">' +
        '<label class="field-label" for="count">1. Số lượng tem cần in</label>' +
        '<div class="stepper">' +
          '<button class="stepper-btn" type="button" data-step="-1" title="Giảm 1 tem">' +
            '<svg class="icon"><use href="#i-minus"/></svg>' +
          '</button>' +
          '<div class="input-wrap" id="count-wrap">' +
            '<input id="count" type="text" inputmode="numeric" pattern="[0-9]*" value="10">' +
            '<span class="suffix">tem</span>' +
          '</div>' +
          '<button class="stepper-btn" type="button" data-step="1" title="Tăng 1 tem">' +
            '<svg class="icon"><use href="#i-plus"/></svg>' +
          '</button>' +
          '<button class="stepper-btn btn-plus-step" type="button" data-step="5" title="Tăng 5 tem">+5</button>' +
        '</div>' +
        '<div class="chips" id="count-chips"></div>' +
        '<p class="hint" id="count-hint"></p>' +
      '</div>';
  };

  Views.mixedListHTML = function () {
    return '' +
      '<!-- Danh sách các loại tem đã thêm -->' +
      '<div class="field">' +
        '<div class="mixed-list-header">' +
          '<span class="field-label">Danh sách tem ghép trên tờ:</span>' +
          '<button type="button" id="btn-clear-mixed" class="btn-text-danger">Xóa danh sách</button>' +
        '</div>' +
        '<div class="mixed-items-list" id="mixed-items-container">' +
          '<!-- Các dòng tem ghép sẽ render vào đây -->' +
        '</div>' +
      '</div>';
  };

  Views.mountAll = function () {
    var doc = global.document;
    if (!doc) return;

    // An toàn cho môi trường VM mock DOM (không ghi đè khi các phần tử con đã được mock sẵn)
    if (doc.getElementById('group-glass-jar')) {
      return;
    }

    var singleSec = doc.getElementById('section-single-mode');
    if (singleSec) {
      singleSec.innerHTML =
        Views.generalCountHTML() +
        (Views.glassJarSingleHTML ? Views.glassJarSingleHTML() : '') +
        (Views.plasticBoxSingleHTML ? Views.plasticBoxSingleHTML() : '') +
        (Views.shippingLabelSingleHTML ? Views.shippingLabelSingleHTML() : '') +
        '<div id="group-custom-template" style="display: none;"></div>';
    }

    var mixedSec = doc.getElementById('section-mixed-mode');
    if (mixedSec) {
      mixedSec.innerHTML =
        (Views.glassJarMixedHTML ? Views.glassJarMixedHTML() : '') +
        (Views.plasticBoxMixedHTML ? Views.plasticBoxMixedHTML() : '') +
        (Views.shippingLabelMixedHTML ? Views.shippingLabelMixedHTML() : '') +
        Views.mixedListHTML();
    }

    var modalsRoot = doc.getElementById('modals-root');
    if (modalsRoot && Views.kiotGuideModalHTML) {
      modalsRoot.innerHTML = Views.kiotGuideModalHTML();
    }
  };

  Views.mountAll();
})(window);
