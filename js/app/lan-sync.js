/* ==========================================================================
   lan-sync.js — Giao diện Sáng/Tối, Toast, Âm báo & Đồng bộ SSE Trạm in LAN
   ========================================================================== */
(function (global) {
  'use strict';

  var App = global.TEMApp = global.TEMApp || {};
  var State = App.State;
  var state = State.state;
  var $ = State.$;
  var Repo = App.Repo;

  /* ---------- Quản lý giao diện Sáng / Tối ---------- */
  function setTheme(t) {
    global.document.documentElement.setAttribute('data-theme', t);
    Repo.setPref('tem.theme', t);
  }

  function bindThemeEvents() {
    global.document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var current = global.document.documentElement.getAttribute('data-theme');
        setTheme(current === 'dark' ? 'light' : 'dark');
      });
    });
  }

  /* Âm báo ting khi nhận lệnh in */
  function playBeep() {
    try {
      var AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      var ctx = new AudioCtx();
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch (e) {}
  }

  /* ---------- Thông báo Toast nhẹ ---------- */
  function showToast(message, duration) {
    duration = duration || 4000;
    var doc = global.document;
    if (!doc || !doc.body) return;
    var container = doc.querySelector('.toast-container');
    if (!container) {
      container = doc.createElement('div');
      container.className = 'toast-container no-print';
      doc.body.appendChild(container);
    }
    var toast = doc.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = message;
    container.appendChild(toast);

    var delay = global.setTimeout || setTimeout;
    delay(function () {
      toast.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      delay(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 300);
    }, duration);
  }

  /* ---------- Thiết lập kết nối Trạm In Nội Bộ (Mobile <-> PC) ---------- */
  function initNetworkPrintSync() {
    var Printers = App.Printers;
    var Preview = App.Preview;
    var isHttp = global.location.protocol.startsWith('http');
    var isLocalHostname = isHttp ? (global.location.hostname === 'localhost' || global.location.hostname === '127.0.0.1') : true;
    var isMobileDevice = Printers.detectMobileClient();
    global.__IS_REMOTE_MOBILE__ = isHttp && !isLocalHostname && isMobileDevice;
    global.__IS_REMOTE_DESKTOP__ = isHttp && !isLocalHostname && !isMobileDevice;

    if (global.__IS_REMOTE_DESKTOP__ && Repo.getPref('dtl_a4_source', '') !== 'remote_desktop') {
      state.a4Brand = 'Brother';
      state.a4PrinterName = 'Brother (A4 - Máy này)';
      Repo.setPref('dtl_a4_brand', state.a4Brand);
      Repo.setPref('dtl_a4_printer_name', state.a4PrinterName);
      Repo.setPref('dtl_a4_source', 'remote_desktop');
    }
    Printers.updateA4PrinterUI();

    var infoUrl = isHttp ? '/api/info' : 'http://localhost:3000/api/info';
    var fetchFn = global.fetch || (typeof fetch === 'function' ? fetch : null);
    if (!fetchFn) return;
    fetchFn(infoUrl)
      .then(function (res) { return res.json(); })
      .then(function (info) {
        if (!isHttp) {
          global.__SERVER_API_URL__ = 'http://localhost:3000';
          global.__SERVER_AVAILABLE__ = true;
        }

        var isServerHost = (typeof info.isServerHost === 'boolean') ? info.isServerHost : isLocalHostname;
        global.__IS_REMOTE_MOBILE__ = isHttp && !isServerHost && isMobileDevice;
        global.__IS_REMOTE_DESKTOP__ = isHttp && !isServerHost && !isMobileDevice;

        if (info.printers) {
          Printers.applyDetectedPrinters(info.printers, isServerHost, isMobileDevice);
        }

        var headerSync = $('header-sync-container');
        if (isServerHost && isHttp) {
          if (headerSync && info.primaryIp) {
            headerSync.innerHTML = '<div class="header-sync-badge no-print" title="Máy quản lý và điện thoại cùng Wi-Fi/LAN mở link này để sử dụng">' +
              '<span class="sync-phone-icon">🌐</span>' +
              '<span class="sync-text">Máy khác &amp; ĐT mở: <b>http://' + info.primaryIp + ':' + info.port + '</b></span>' +
              '<span class="sync-status-dot">🟢 Sẵn sàng</span>' +
            '</div>';
          }
        } else {
          if (global.__IS_REMOTE_DESKTOP__ && headerSync) {
            headerSync.innerHTML = '<div class="header-sync-badge no-print" title="In A4 dùng máy in tại máy tính này; in tem cuộn gửi về Xprinter qua mạng LAN">' +
              '<span class="sync-phone-icon">🖥️</span>' +
              '<span class="sync-text">Máy trạm • A4 in trực tiếp tại máy này</span>' +
              '<span class="sync-status-dot">🟢 LAN</span>' +
            '</div>';
          }
          Preview.syncUI(false);
        }

        if (isHttp && global.EventSource) {
          var evtSource = new global.EventSource('/api/events');
          evtSource.onmessage = function (e) {
            try {
              var packet = JSON.parse(e.data);
              if (packet.type === 'PRINT_COMMAND' && packet.data) {
                Printers.setRollPrintingActive(true);
                if (isServerHost) {
                  playBeep();
                  var d = packet.data;
                  var desc = (d.category === 'shipping-label')
                    ? ((d.shippingParcelCount || 1) + ' kiện HĐ ' + (d.shippingOrderCode || '---'))
                    : ((d.category === 'plastic-box')
                      ? ((d.count || 1) + ' tem Hộp ' + (d.plasticCode || 'GPPS'))
                      : ((d.count || 1) + ' tem Hũ ' + (d.capacity || '') + 'ml'));
                  var isCanon = (d.printer === 'canon' || d.printer === 'a4' || d.printer === 'brother');
                  var pName = isCanon ? ((state.a4Brand || 'Canon') + ' A4') : 'Tem cuộn 58×40';

                  if (packet.queuePosition > 0) {
                    showToast('📥 <b>Lệnh in #' + (packet.jobId || '') + ' (' + desc + ')</b> đã vào hàng đợi ' + pName + '<br>Sẽ tự động in nối tiếp...', 5000);
                  } else {
                    showToast('🖨️ <b>Nhận Lệnh in #' + (packet.jobId || '') + ' (' + desc + ')</b><br>' + pName + ' đang tự động in...', 5000);
                  }
                }
              } else if (packet.type === 'PRINT_STATUS') {
                if (packet.status === 'FALLBACK' && packet.fallbackWarning) {
                  showToast('🛡️ <b>Dự phòng Lệnh #' + packet.jobId + ':</b><br>' + packet.fallbackWarning, 5500);
                } else if (packet.status === 'PRINTING') {
                  Printers.setRollPrintingActive(true);
                  if (isServerHost && packet.summary && (packet.strategy === 'split_even' || packet.strategy === 'dynamic_mixed_pool')) {
                    showToast('⚡ <b>Đang in song song Lệnh #' + packet.jobId + ':</b><br>' + packet.summary, 5000);
                  }
                } else if (packet.status === 'CANCELLED') {
                  Printers.setRollPrintingActive(false);
                  showToast('🛑 <b>Đã dừng và hủy lệnh in!</b><br>Đã xóa hàng đợi in trên trạm in.', 4500);
                } else if (packet.status === 'SUCCESS') {
                  if (!packet.remainingInQueue) Printers.setRollPrintingActive(false);
                  if (isServerHost) {
                    var sumLine = packet.summary ? ('<br>' + packet.summary) : '';
                    showToast('✅ <b>Lệnh in #' + packet.jobId + ' đã in xong!</b>' + sumLine + (packet.remainingInQueue > 0 ? '<br>Tiếp tục in lệnh kế tiếp...' : ''), 4500);
                  }
                } else if (packet.status === 'ERROR') {
                  if (!packet.remainingInQueue) Printers.setRollPrintingActive(false);
                  if (isServerHost) {
                    showToast('⚠️ <b>Lệnh in #' + packet.jobId + ' gặp lỗi:</b> ' + (packet.error || ''), 5000);
                  }
                }
              } else if (packet.type === 'TEMPLATES_UPDATED' && global.CustomTemplatesBridge) {
                global.CustomTemplatesBridge.refreshFromServer();
              }
            } catch (err) {}
          };
        }
      })
      .catch(function () {});
  }

  App.LanSync = {
    setTheme: setTheme,
    bindThemeEvents: bindThemeEvents,
    playBeep: playBeep,
    showToast: showToast,
    initNetworkPrintSync: initNetworkPrintSync
  };
})(window);
