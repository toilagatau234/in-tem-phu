/* ==========================================================================
   custom-templates.js — Tích hợp các mẫu tem đã xuất bản từ Designer (designer.html)
   vào trang In Nhanh (index.html) để nhân viên kho chỉ cần:
   1. Bấm chọn mẫu đã cấu hình trên thanh danh mục
   2. Nhập số lượng & điền biến động (nếu có) — KHÔNG có bất kỳ công cụ sửa mẫu nào
   3. Bấm IN TEM NGAY (A4 gọi window.print() tại máy, Tem cuộn <=80mm gửi qua Server)
   ========================================================================== */

(function (global) {
  'use strict';

  var STORAGE_KEY_TEMPLATES = 'tem.designer.templates.v1';
  var STORAGE_KEY_VAR_PREFIX = 'tem.custom.vars.v1.';
  var PX_PER_MM = 96 / 25.4;

  function $(id) { return document.getElementById(id); }

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatVarLabel(key) {
    var map = {
      ten_sp: 'Tên sản phẩm',
      dung_tich: 'Dung tích',
      quy_cach: 'Quy cách đóng gói',
      so_cb: 'Số tự công bố',
      ma_sp: 'Mã sản phẩm',
      kich_thuoc: 'Kích thước',
      ma_sku: 'Mã SKU / Mã vạch',
      gia_ban: 'Giá bán',
      nguoi_nhan: 'Tên người nhận',
      sdt_nhan: 'SĐT nhận hàng',
      dia_chi: 'Địa chỉ / Điểm gửi về',
      ma_hd: 'Mã hóa đơn',
      nguoi_gui: 'Người gửi',
      qr_noi_dung: 'Nội dung mã QR',
      hotline: 'Hotline',
      ghi_chu: 'Ghi chú',
      ngay_sx: 'Ngày sản xuất',
      han_sd: 'Hạn sử dụng'
    };
    if (map[key]) return map[key];
    return String(key).replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  function extractVariables(tpl) {
    var keys = [];
    var seen = {};
    var regex = /\{\{\s*([a-zA-Z0-9_À-ỹ]+)\s*\}\}/g;
    function scan(str) {
      if (typeof str !== 'string') return;
      regex.lastIndex = 0;
      var m;
      while ((m = regex.exec(str)) !== null) {
        var k = m[1];
        if (k !== 'stt' && k !== 'tong_so' && !seen[k]) {
          seen[k] = true;
          keys.push(k);
        }
      }
    }
    (tpl.elements || []).forEach(function (el) {
      scan(el.text);
      scan(el.leftText);
      scan(el.rightText);
      scan(el.value);
      if (Array.isArray(el.cells)) {
        el.cells.forEach(function (row) {
          if (Array.isArray(row)) row.forEach(scan);
        });
      }
    });
    return keys;
  }

  function hasSeqTokens(tpl) {
    return /\{\{\s*(stt|tong_so)\s*\}\}/.test(JSON.stringify(tpl.elements || []));
  }

  function isRollCapable(tpl) {
    if (!tpl) return false;
    var w = Number(tpl.widthMm) || 58;
    var h = Number(tpl.heightMm) || 40;
    if (w > 80 || h > 80) return false;
    var target = (tpl.indexConfig && tpl.indexConfig.targetPrinter) || 'roll';
    return target !== 'a4';
  }

  function isA4Capable(tpl) {
    if (!tpl) return false;
    var w = Number(tpl.widthMm) || 58;
    var h = Number(tpl.heightMm) || 40;
    if (w > 80 || h > 80) return true;
    var target = (tpl.indexConfig && tpl.indexConfig.targetPrinter) || 'roll';
    return target !== 'roll';
  }

  function loadLocalTemplates() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY_TEMPLATES);
      if (!raw) return [];
      var map = JSON.parse(raw);
      if (!map || typeof map !== 'object') return [];
      return Object.keys(map).map(function (k) { return map[k]; }).filter(Boolean);
    } catch (e) {
      return [];
    }
  }

  function saveLocalTemplates(list) {
    try {
      var raw = localStorage.getItem(STORAGE_KEY_TEMPLATES);
      var map = raw ? JSON.parse(raw) : {};
      if (!map || typeof map !== 'object') map = {};
      list.forEach(function (t) {
        if (t && t.id) map[t.id] = t;
      });
      localStorage.setItem(STORAGE_KEY_TEMPLATES, JSON.stringify(map));
    } catch (e) {}
  }

  var bridgeState = {
    publishedTemplates: [],
    activeTemplate: null,
    printerMode: 'roll', // 'roll' | 'a4'
    varValues: {},
    renderedFormId: null
  };

  function loadSavedVars(tpl) {
    var base = Object.assign({}, (tpl && tpl.variables) || {});
    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_KEY_VAR_PREFIX + tpl.id) || 'null');
      if (saved && typeof saved === 'object') {
        Object.keys(saved).forEach(function (k) {
          if (saved[k] !== undefined) base[k] = saved[k];
        });
      }
    } catch (e) {}
    return base;
  }

  function saveVars(tplId, vars) {
    try {
      localStorage.setItem(STORAGE_KEY_VAR_PREFIX + tplId, JSON.stringify(vars));
    } catch (e) {}
  }

  function getApiBase() {
    if (global.__SERVER_API_URL__) return global.__SERVER_API_URL__;
    if (location.protocol.startsWith('http')) return '';
    return 'http://localhost:3000';
  }

  function applyPublishedList(list) {
    var published = (list || []).filter(function (t) {
      return t && t.indexConfig && t.indexConfig.enabled === true && Array.isArray(t.elements);
    });
    bridgeState.publishedTemplates = published;
    renderCategoryButtons();

    if (global.__CUSTOM_TPL_ACTIVE__ && bridgeState.activeTemplate) {
      var updated = published.find(function (t) { return t.id === bridgeState.activeTemplate.id; });
      if (updated) {
        bridgeState.activeTemplate = updated;
        bridgeState.renderedFormId = null;
        sync();
      } else {
        deactivate();
        var glassBtn = $('cat-glass-jar');
        if (glassBtn) glassBtn.click();
      }
    }
  }

  async function refreshFromServer() {
    var localList = loadLocalTemplates();
    if (localList.length) applyPublishedList(localList);

    try {
      var res = await fetch(getApiBase() + '/api/templates');
      if (!res.ok) return;
      var data = await res.json();
      if (data && data.success && Array.isArray(data.templates)) {
        saveLocalTemplates(data.templates);
        applyPublishedList(data.templates);
      }
    } catch (e) {
      // Offline fallback da nap tu localStorage
    }
  }

  function renderCategoryButtons() {
    var nav = document.querySelector('.category-grid');
    if (!nav) return;

    nav.querySelectorAll('.custom-cat-card').forEach(function (el) { el.remove(); });

    bridgeState.publishedTemplates.forEach(function (tpl) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cat-card custom-cat-card';
      btn.dataset.customTplId = tpl.id;
      if (global.__CUSTOM_TPL_ACTIVE__ && bridgeState.activeTemplate && bridgeState.activeTemplate.id === tpl.id) {
        btn.classList.add('active');
        btn.setAttribute('aria-current', 'page');
      }
      var label = (tpl.indexConfig && tpl.indexConfig.categoryLabel) || tpl.name || 'Mẫu tem';
      btn.innerHTML =
        '<svg class="icon"><use href="#i-design"/></svg>' +
        '<span>' + escHtml(label) + '</span>';
      btn.addEventListener('click', function () {
        activateTemplate(tpl.id);
      });
      nav.appendChild(btn);
    });
  }

  function activateTemplate(tplId) {
    var tpl = bridgeState.publishedTemplates.find(function (t) { return t.id === tplId; });
    if (!tpl) return;

    global.__CUSTOM_TPL_ACTIVE__ = true;
    bridgeState.activeTemplate = tpl;
    bridgeState.varValues = loadSavedVars(tpl);
    bridgeState.renderedFormId = null;

    if (isRollCapable(tpl)) {
      bridgeState.printerMode = 'roll';
    } else {
      bridgeState.printerMode = 'a4';
    }

    // Chuyen ve tab don loat de tranh lo giao dien ghep cu
    var tabSingle = $('tab-single');
    var secSingle = $('section-single-mode');
    var secMixed = $('section-mixed-mode');
    if (tabSingle) tabSingle.classList.add('active');
    if ($('tab-mixed')) $('tab-mixed').classList.remove('active');
    if (secSingle) secSingle.style.display = 'flex';
    if (secMixed) secMixed.style.display = 'none';

    sync(true);
  }

  function deactivate() {
    if (!global.__CUSTOM_TPL_ACTIVE__) return;
    global.__CUSTOM_TPL_ACTIVE__ = false;
    bridgeState.activeTemplate = null;
    bridgeState.renderedFormId = null;

    var customGroup = $('group-custom-template');
    if (customGroup) customGroup.style.display = 'none';

    var modeTabs = document.querySelector('.mode-tabs');
    if (modeTabs) modeTabs.style.display = '';
    var moreDetails = document.querySelector('.more-details');
    if (moreDetails) moreDetails.style.display = '';
    var btnX = $('btn-printer-xprinter');
    var btnC = $('btn-printer-canon');
    if (btnX) btnX.disabled = false;
    if (btnC) btnC.disabled = false;

    document.querySelectorAll('.custom-cat-card').forEach(function (b) {
      b.classList.remove('active');
      b.removeAttribute('aria-current');
    });
  }

  function renderCustomForm(tpl) {
    var group = $('group-custom-template');
    if (!group) return;

    if (bridgeState.renderedFormId === tpl.id) return;
    bridgeState.renderedFormId = tpl.id;

    var varKeys = extractVariables(tpl);
    var rollOk = isRollCapable(tpl);
    var a4Ok = isA4Capable(tpl);
    var sizeBadge = tpl.widthMm + ' × ' + tpl.heightMm + ' mm';

    var varsHtml = varKeys.length
      ? varKeys.map(function (k) {
          var val = bridgeState.varValues[k] != null ? bridgeState.varValues[k] : '';
          return (
            '<div class="field">' +
              '<label class="field-label" for="ct-var-' + escHtml(k) + '">' + escHtml(formatVarLabel(k)) + '</label>' +
              '<div class="input-wrap">' +
                '<input type="text" id="ct-var-' + escHtml(k) + '" data-ct-var="' + escHtml(k) + '" value="' + escHtml(val) + '" placeholder="Nhập ' + escHtml(formatVarLabel(k).toLowerCase()) + '...">' +
              '</div>' +
            '</div>'
          );
        }).join('')
      : '<p class="hint" style="margin-top:4px;">Mẫu tem cố định — nhân viên chỉ cần chọn số lượng và bấm In.</p>';

    group.innerHTML =
      '<div class="custom-tpl-info-bar">' +
        '<span class="custom-tpl-size-pill">Khổ tem: <b>' + escHtml(sizeBadge) + '</b></span>' +
        '<span class="custom-tpl-mode-pill">' + (rollOk && a4Ok ? 'Cuộn &amp; A4' : (rollOk ? 'Tem cuộn' : 'Chỉ in A4')) + '</span>' +
      '</div>' +
      varsHtml;

    group.querySelectorAll('[data-ct-var]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        bridgeState.varValues[inp.dataset.ctVar] = inp.value;
        saveVars(tpl.id, bridgeState.varValues);
        renderPreview();
      });
    });
  }

  function getCountValue() {
    var inp = $('count');
    var n = parseInt(inp ? inp.value : '10', 10);
    return (isNaN(n) || n < 1) ? 0 : Math.min(500, n);
  }

  function buildDocWithVars(tpl, copies) {
    var doc = JSON.parse(JSON.stringify(tpl));
    doc.variables = Object.assign({}, doc.variables || {}, bridgeState.varValues || {});
    doc.printConfig = Object.assign({}, doc.printConfig || {}, { copies: copies });
    return doc;
  }

  function renderPreview() {
    var tpl = bridgeState.activeTemplate;
    var stage = $('stage');
    if (!tpl || !stage || !global.DesignerCanvas || !global.DesignerIO) return;

    var copies = getCountValue();
    var doc = buildDocWithVars(tpl, Math.max(1, copies));
    var isRoll = (bridgeState.printerMode === 'roll');
    var autoNum = !(doc.printConfig && doc.printConfig.autoNumbering === false);

    stage.innerHTML = '';
    stage.setAttribute('data-cat', 'custom-template');
    stage.setAttribute('data-mode', 'single');
    stage.setAttribute('data-printer', isRoll ? 'xprinter' : 'canon');
    document.body.setAttribute('data-printer', isRoll ? 'xprinter' : 'canon');

    var dynStyle = $('dynamic-page-style');
    if (dynStyle) {
      dynStyle.textContent = isRoll
        ? '@page { size: ' + doc.widthMm + 'mm ' + doc.heightMm + 'mm; margin: 0; }'
        : '@page { size: A4 portrait; margin: 0; }';
    }

    var countHint = $('count-hint');
    var countWrap = $('count-wrap');
    if (!copies) {
      if (countWrap) countWrap.setAttribute('data-invalid', 'true');
      if (countHint) {
        countHint.className = 'error-msg';
        countHint.textContent = 'Vui lòng nhập số tem từ 1 đến 500';
      }
      stage.innerHTML = '<div style="padding:40px 20px; text-align:center; color:var(--text-muted); font-size:14px;">Vui lòng nhập số lượng tem cần in.</div>';
      return;
    }
    if (countWrap) countWrap.removeAttribute('data-invalid');

    if (isRoll) {
      if (countHint) {
        countHint.className = 'hint';
        countHint.innerHTML = 'Máy in tem cuộn sẽ in <b>' + copies + ' tem (' + doc.widthMm + '×' + doc.heightMm + 'mm)</b>';
      }
      if ($('badge-summary')) $('badge-summary').textContent = copies + ' tem cuộn • ' + doc.widthMm + '×' + doc.heightMm + 'mm';
      if ($('page-count-label')) $('page-count-label').textContent = copies + ' tem cuộn (' + doc.widthMm + '×' + doc.heightMm + 'mm)';

      var previewTitle = document.querySelector('.preview-title span');
      if (previewTitle) previewTitle.textContent = 'Xem Trước Tem Cuộn (' + doc.widthMm + '×' + doc.heightMm + 'mm)';

      for (var i = 1; i <= copies; i++) {
        var card = document.createElement('div');
        card.className = 'roll-label-card';
        var badge = document.createElement('div');
        badge.className = 'page-header-badge app-chrome';
        badge.innerHTML =
          '<span class="badge-num">TEM CUỘN SỐ ' + i + ' / ' + copies + '</span>' +
          '<span class="badge-count">(' + doc.widthMm + '×' + doc.heightMm + 'mm)</span>';

        var frame = document.createElement('div');
        frame.className = 'custom-roll-frame';
        frame.style.setProperty('--custom-w', doc.widthMm + 'mm');
        frame.style.setProperty('--custom-h', doc.heightMm + 'mm');
        var sheetEl = global.DesignerCanvas.buildLabelSheetDOM(doc, {
          forceInterpolate: true,
          seqIndex: autoNum ? i : 1,
          seqTotal: copies
        });
        sheetEl.classList.add('custom-roll-sheet');
        frame.appendChild(sheetEl);
        card.appendChild(badge);
        card.appendChild(frame);
        stage.appendChild(card);
      }
    } else {
      var layout = global.DesignerIO.computeA4Layout(doc, doc.printConfig || {});
      if (countHint) {
        countHint.className = 'hint';
        countHint.innerHTML = 'Tự động chia thành <b>' + layout.pages + ' tờ A4</b> (' + layout.perPage + ' tem/tờ)';
      }
      if ($('badge-summary')) $('badge-summary').textContent = copies + ' tem • ' + layout.pages + ' tờ A4';
      if ($('page-count-label')) $('page-count-label').textContent = layout.pages + ' tờ A4 (' + copies + ' tem)';

      var pTitle = document.querySelector('.preview-title span');
      if (pTitle) pTitle.textContent = 'Bản Xem Trước Tờ Giấy A4';

      var seq = 1;
      for (var p = 1; p <= layout.pages; p++) {
        var countOnPage = Math.min(layout.perPage, copies - (p - 1) * layout.perPage);
        var pageCard = document.createElement('div');
        pageCard.className = 'page-card';

        var pBadge = document.createElement('div');
        pBadge.className = 'page-header-badge app-chrome';
        pBadge.innerHTML =
          '<span class="badge-num">TỜ A4 SỐ ' + p + ' / ' + layout.pages + '</span>' +
          '<span class="badge-count">(Chứa ' + countOnPage + ' tem)</span>';

        var pFrame = document.createElement('div');
        pFrame.className = 'sheet-frame';
        var sheet = document.createElement('div');
        sheet.className = 'sheet custom-a4-sheet';
        sheet.style.padding = layout.margin + 'mm';

        var grid = document.createElement('div');
        grid.className = 'custom-a4-grid';
        grid.style.display = 'grid';
        grid.style.gridTemplateColumns = 'repeat(' + layout.cols + ', ' + doc.widthMm + 'mm)';
        grid.style.gap = layout.gap + 'mm';
        grid.style.justifyContent = 'center';
        grid.style.alignContent = 'start';

        for (var k = 0; k < countOnPage; k++) {
          var cell = document.createElement('div');
          cell.className = 'custom-a4-cell' + (doc.printConfig && doc.printConfig.cropMarks === false ? '' : ' has-crop');
          cell.style.width = doc.widthMm + 'mm';
          cell.style.height = doc.heightMm + 'mm';
          cell.appendChild(global.DesignerCanvas.buildLabelSheetDOM(doc, {
            forceInterpolate: true,
            seqIndex: autoNum ? seq : 1,
            seqTotal: copies
          }));
          grid.appendChild(cell);
          seq++;
        }

        sheet.appendChild(grid);
        pFrame.appendChild(sheet);
        pageCard.appendChild(pBadge);
        pageCard.appendChild(pFrame);
        stage.appendChild(pageCard);
      }
    }

    adjustCustomScale();
  }

  function adjustCustomScale() {
    var stage = $('stage');
    var rightPanel = document.querySelector('.right-preview-panel');
    var tpl = bridgeState.activeTemplate;
    if (!stage || !rightPanel || !tpl) return;

    var isMobile = (window.innerWidth <= 899);
    var viewportW = Math.min(window.innerWidth || 360, document.documentElement.clientWidth || 360);

    if (bridgeState.printerMode === 'roll') {
      var cardW = (Number(tpl.widthMm) || 58) * PX_PER_MM;
      var avail = isMobile ? (viewportW - 24) : (rightPanel.clientWidth - 56);
      var scale = 1.0;
      if (avail >= 880 && cardW * 3 + 54 <= avail) {
        scale = Math.min(1.25, Math.max(0.85, (avail - 54) / (3 * cardW)));
      } else if (avail >= 560 && cardW * 2 + 36 <= avail) {
        scale = Math.min(1.2, Math.max(0.85, (avail - 36) / (2 * cardW)));
      } else {
        scale = Math.min(1.15, Math.max(0.75, avail / cardW));
      }
      stage.style.setProperty('--scale', scale.toFixed(3));
    } else {
      var a4W = 210 * PX_PER_MM;
      var availA4 = isMobile ? Math.max(260, viewportW - 24) : (rightPanel.clientWidth - 48);
      var sA4 = Math.min(isMobile ? 0.90 : 0.96, Math.max(0.25, availA4 / a4W));
      stage.style.setProperty('--scale', sA4.toFixed(4));
    }
  }

  function sync(updateInputs) {
    if (!global.__CUSTOM_TPL_ACTIVE__ || !bridgeState.activeTemplate) return;
    var tpl = bridgeState.activeTemplate;

    // An cac nhom form co dinh cua index.html
    ['group-glass-jar', 'group-plastic-box', 'group-shipping-label', 'field-cb-number'].forEach(function (id) {
      var el = $(id);
      if (el) el.style.display = 'none';
    });
    var fieldCount = $('field-general-count');
    if (fieldCount) fieldCount.style.display = 'block';
    var modeTabs = document.querySelector('.mode-tabs');
    if (modeTabs) modeTabs.style.display = 'none';
    var moreDetails = document.querySelector('.more-details');
    if (moreDetails) moreDetails.style.display = 'none';

    var customGroup = $('group-custom-template');
    if (customGroup) customGroup.style.display = 'block';

    var panelTitle = $('panel-title-text');
    if (panelTitle) {
      panelTitle.textContent = (tpl.indexConfig && tpl.indexConfig.categoryLabel) || tpl.name;
    }

    // Active state tren header
    document.querySelectorAll('.category-grid .cat-card').forEach(function (btn) {
      var isThis = btn.dataset.customTplId === tpl.id;
      btn.classList.toggle('active', isThis);
      if (isThis) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    // Trang thai nut may in
    var rollOk = isRollCapable(tpl);
    var a4Ok = isA4Capable(tpl);
    if (bridgeState.printerMode === 'roll' && !rollOk) bridgeState.printerMode = 'a4';
    if (bridgeState.printerMode === 'a4' && !a4Ok) bridgeState.printerMode = 'roll';

    var btnX = $('btn-printer-xprinter');
    var btnC = $('btn-printer-canon');
    if (btnX) {
      btnX.classList.toggle('active', bridgeState.printerMode === 'roll');
      btnX.disabled = !rollOk;
    }
    if (btnC) {
      btnC.classList.toggle('active', bridgeState.printerMode === 'a4');
      btnC.disabled = !a4Ok;
    }

    var printBtn = $('print-btn');
    if (printBtn) {
      var copies = getCountValue();
      printBtn.disabled = (copies === 0);
      var span = printBtn.querySelector('span');
      if (span) {
        span.textContent = (bridgeState.printerMode === 'roll')
          ? 'IN TEM CUỘN NGAY (Ctrl + P)'
          : 'IN GIẤY A4 NGAY (Ctrl + P)';
      }
    }

    renderCustomForm(tpl);
    renderPreview();
  }

  function onPrinterSelect(printerType) {
    var tpl = bridgeState.activeTemplate;
    if (!tpl) return;
    if (printerType === 'xprinter') {
      if (!isRollCapable(tpl)) {
        return;
      }
      bridgeState.printerMode = 'roll';
    } else {
      if (!isA4Capable(tpl)) {
        return;
      }
      bridgeState.printerMode = 'a4';
    }
    sync();
  }

  async function print() {
    var tpl = bridgeState.activeTemplate;
    if (!tpl || !global.DesignerIO) return;
    var copies = getCountValue();
    if (!copies) return;

    // A4 Desktop: goi window.print() truc tiep tai may dang ngoi (Quy tac 10)
    if (bridgeState.printerMode === 'a4' && !global.__IS_REMOTE_MOBILE__) {
      var origTitle = document.title;
      document.title = '';
      var restore = function () {
        document.title = origTitle;
        global.removeEventListener('afterprint', restore);
      };
      global.addEventListener('afterprint', restore);
      setTimeout(restore, 3500);
      global.print();
      return;
    }

    // In tem cuon qua Server Kho (<= 80mm) hoac Mobile A4
    var printBtn = $('print-btn');
    var oldHtml = printBtn ? printBtn.innerHTML : '';
    if (printBtn) {
      printBtn.disabled = true;
      printBtn.innerHTML = '<span>⏳ Đang gửi lệnh in tới trạm in...</span>';
    }

    try {
      var doc = buildDocWithVars(tpl, copies);
      var autoNum = !(doc.printConfig && doc.printConfig.autoNumbering === false);
      var needSeq = autoNum && hasSeqTokens(doc) && copies > 1;
      var imagesBase64 = [];

      if (needSeq) {
        var total = Math.min(copies, 100);
        for (var i = 1; i <= total; i++) {
          var c = await global.DesignerIO.renderDocToCanvas(doc, 300, { seqIndex: i, seqTotal: total });
          imagesBase64.push(c.toDataURL('image/png'));
        }
      } else {
        var singleCanvas = await global.DesignerIO.renderDocToCanvas(doc, 300, { seqIndex: 1, seqTotal: copies });
        imagesBase64.push(singleCanvas.toDataURL('image/png'));
      }

      var res = await fetch(getApiBase() + '/api/print-custom-label', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateName: (tpl.indexConfig && tpl.indexConfig.categoryLabel) || tpl.name,
          widthMm: doc.widthMm,
          heightMm: doc.heightMm,
          copies: needSeq ? 1 : copies,
          printerType: bridgeState.printerMode,
          imagesBase64: imagesBase64,
          showNumbering: false
        })
      });
      var data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error((data && data.error) || 'Không gửi được lệnh in');
      }
      var cancelBtn = $('cancel-print-btn');
      if (cancelBtn) cancelBtn.classList.add('is-active-printing');
    } catch (err) {
      alert('Lỗi khi in mẫu thiết kế: ' + err.message);
    } finally {
      if (printBtn) {
        printBtn.disabled = false;
        printBtn.innerHTML = oldHtml;
      }
    }
  }

  global.CustomTemplatesBridge = {
    sync: sync,
    deactivate: deactivate,
    onPrinterSelect: onPrinterSelect,
    adjustPreviewScale: adjustCustomScale,
    print: print,
    refreshFromServer: refreshFromServer
  };

  // Khoi chay tai danh sach mau da xuat ban
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', refreshFromServer);
  } else {
    refreshFromServer();
  }
})(window);
