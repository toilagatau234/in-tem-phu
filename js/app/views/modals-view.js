/* ==========================================================================
   modals-view.js — Modal hướng dẫn & hỗ trợ thao tác
   ========================================================================== */
(function (global) {
  'use strict';

  var App = global.TEMApp = global.TEMApp || {};
  var Views = App.Views = App.Views || {};

  Views.kiotGuideModalHTML = function () {
    return '' +
      '<!-- Modal Hướng Dẫn Tự Động Lấy Đơn Từ KiotViet -->' +
      '<div id="modal-kiot-guide" class="modal-overlay no-print" style="display: none;">' +
        '<div class="modal-card">' +
          '<div class="modal-header">' +
            '<span class="modal-title">⚡ Các Cách Lấy Đơn Từ KiotViet Tự Động</span>' +
            '<button type="button" class="btn-modal-close" id="btn-close-kiot-modal">&times;</button>' +
          '</div>' +
          '<div class="modal-body">' +
            '<div class="guide-step-card">' +
              '<div class="guide-step-title">Cách 1: Nút "Dán từ Clipboard (1-Chạm)" (Tiện nhất)</div>' +
              '<p>1. Trên màn hình KiotViet (Hóa đơn hoặc Đơn hàng), bôi đen/copy toàn bộ nội dung đơn (Ctrl + C).</p>' +
              '<p>2. Mở web In Tem Phụ, bấm nút <b>"📋 Dán từ Clipboard"</b> hoặc Ctrl + V vào ô dán nhanh.</p>' +
              '<p>👉 Phần mềm tự động bóc tách: <b>Mã HĐ, Họ tên, SĐT, Địa chỉ, Số kiện</b> và điền vào form trong 0.1 giây!</p>' +
            '</div>' +
            '<div class="guide-step-card">' +
              '<div class="guide-step-title">Cách 2: Tiện ích 1-Click từ KiotViet (Không cần Copy)</div>' +
              '<p>Kéo nút bên dưới thả lên <b>Thanh Dấu Trang (Bookmarks bar)</b> của Chrome / Cốc Cốc / Edge:</p>' +
              '<div style="text-align: center; margin: 8px 0;">' +
                '<a class="bookmarklet-btn" id="kiot-bookmarklet-link" href="javascript:void(0)" title="Kéo nút này thả lên thanh Dấu trang trình duyệt">🏷️ In Phiếu Kiện</a>' +
              '</div>' +
              '<p style="font-size: 12px; color: var(--text-muted);">Mỗi khi bạn mở đơn hàng trên KiotViet, chỉ cần bấm vào dấu trang <b>🏷️ In Phiếu Kiện</b>, đơn hàng sẽ tự động mở trang web in tem đã điền sẵn 100%!</p>' +
            '</div>' +
            '<div class="guide-step-card">' +
              '<div class="guide-step-title">Cách 3: KiotViet Open API (Kết nối trực tiếp &amp; Tự động)</div>' +
              '<p>Gõ mã HĐ vào ô và bấm nút <b>⚡ Kéo đơn Kiot</b>: hệ thống sẽ tự động điền Tên, SĐT, Địa chỉ khách và hiển thị danh sách hàng hóa để in tem phụ.</p>' +
              '<div style="background: var(--surface); padding: 8px 12px; border-radius: var(--radius-sm); border: 1px dashed var(--border-strong); font-size: 11px; margin-top: 6px;">' +
                '<b>🔒 Bảo mật Blackbox:</b> Copy file <code>kiotviet.env.example</code> thành <code>kiotviet.env</code> và tự điền 3 mã (Retailer, Client ID, Client Secret). File này được bảo vệ tuyệt đối trên máy tính nội bộ của bạn.' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  };
})(window);
