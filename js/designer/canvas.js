/* ==========================================================================
   canvas.js — Trình vẽ & tương tác Canvas kiểu Canva (Chuẩn đơn vị vật lý mm):
   - Render phần tử theo đơn vị mm/pt thật (WYSIWYG 100% khớp bản in)
   - Kéo thả thẻ từ Toolbox vào đúng tọa độ trên tem
   - Kéo di chuyển, 8 tay nắm resize, xoay, quét chọn nhiều phần tử (marquee)
   - Smart Snap & Alignment Guides (đường gióng hút nam châm)
   - Thước đo mm 2 chiều + thanh công cụ nổi nhanh kiểu Canva
   - Sửa chữ trực tiếp trên canvas + cảnh báo tràn chữ / vượt lề an toàn
   ========================================================================== */

(function (global) {
  'use strict';

  const PX_PER_MM = 96 / 25.4; // 3.779527559 px/mm chuẩn CSS

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ========================================================================
     1. HÀM RENDER PHẦN TỬ DÙNG CHUNG (LIVE CANVAS + BẢN IN A4 + XUẤT PNG)
     ======================================================================== */
  function buildElementDOM(el, doc, opts) {
    const options = opts || {};
    const seqIndex = options.seqIndex;
    const seqTotal = options.seqTotal;
    const interpolate = (str) => {
      if (options.rawVars) return String(str || '');
      return global.DesignerState.utils.interpolateText(
        str,
        doc.variables,
        seqIndex != null ? seqIndex : 1,
        seqTotal != null ? seqTotal : (doc.printConfig ? doc.printConfig.copies : 10)
      );
    };
    const showVars = options.forceInterpolate ? true : global.DesignerState.previewVariables;
    const resolveText = (str) => showVars ? interpolate(str) : String(str || '');

    const node = document.createElement('div');
    node.className = 'dl-el dl-el-' + el.type;
    node.dataset.elId = el.id;
    node.style.position = 'absolute';
    node.style.left = el.x + 'mm';
    node.style.top = el.y + 'mm';
    node.style.width = el.w + 'mm';
    node.style.height = el.h + 'mm';
    node.style.boxSizing = 'border-box';
    if (el.rotation) {
      node.style.transform = `rotate(${el.rotation}deg)`;
      node.style.transformOrigin = 'center center';
    }
    if (el.visible === false) {
      node.style.display = 'none';
    }

    if (el.type === 'text') {
      const inner = document.createElement('div');
      inner.className = 'dl-text-inner';
      inner.style.width = '100%';
      inner.style.height = '100%';
      inner.style.boxSizing = 'border-box';
      inner.style.fontFamily = el.fontFamily === 'Times New Roman'
        ? '"Times New Roman", Times, serif'
        : (el.fontFamily === 'Monospace'
          ? 'ui-monospace, Consolas, monospace'
          : '"Segoe UI", Arial, sans-serif');
      inner.style.fontSize = (el.fontSize || 8) + 'pt';
      inner.style.fontWeight = el.bold ? '700' : '400';
      inner.style.fontStyle = el.italic ? 'italic' : 'normal';
      inner.style.textDecoration = el.underline ? 'underline' : 'none';
      inner.style.textTransform = el.uppercase ? 'uppercase' : 'none';
      inner.style.textAlign = el.align || 'left';
      inner.style.lineHeight = String(el.lineHeight || 1.25);
      inner.style.letterSpacing = (el.letterSpacing || 0) + 'px';
      inner.style.color = el.inverted ? '#ffffff' : (el.color || '#000000');
      inner.style.background = el.inverted ? '#000000' : (el.bgColor || 'transparent');
      inner.style.padding = (el.paddingMm || 0) + 'mm';
      inner.style.borderRadius = (el.borderRadius || 0) + 'mm';
      if (el.borderWidth > 0) {
        inner.style.border = `${el.borderWidth}mm solid ${el.color || '#000000'}`;
      }
      inner.style.display = 'flex';
      inner.style.flexDirection = 'column';
      inner.style.justifyContent = el.valign === 'middle' ? 'center' : (el.valign === 'bottom' ? 'flex-end' : 'flex-start');
      inner.style.overflow = 'hidden';
      inner.style.whiteSpace = 'pre-wrap';
      inner.style.wordBreak = 'break-word';
      inner.textContent = resolveText(el.text);
      node.appendChild(inner);
    }
    else if (el.type === 'split') {
      const inner = document.createElement('div');
      inner.className = 'dl-split-inner';
      inner.style.width = '100%';
      inner.style.height = '100%';
      inner.style.display = 'flex';
      inner.style.justifyContent = 'space-between';
      inner.style.alignItems = 'center';
      inner.style.gap = '1mm';
      inner.style.fontFamily = el.fontFamily === 'Times New Roman'
        ? '"Times New Roman", Times, serif'
        : (el.fontFamily === 'Monospace'
          ? 'ui-monospace, Consolas, monospace'
          : '"Segoe UI", Arial, sans-serif');
      inner.style.fontSize = (el.fontSize || 7) + 'pt';
      inner.style.fontWeight = el.bold ? '700' : '400';
      inner.style.fontStyle = el.italic ? 'italic' : 'normal';
      inner.style.color = el.color || '#000000';
      inner.style.lineHeight = String(el.lineHeight || 1.2);
      inner.style.overflow = 'hidden';

      const leftSpan = document.createElement('span');
      leftSpan.textContent = resolveText(el.leftText);
      const rightSpan = document.createElement('span');
      rightSpan.style.textAlign = 'right';
      rightSpan.style.whiteSpace = 'nowrap';
      rightSpan.textContent = resolveText(el.rightText);
      inner.appendChild(leftSpan);
      inner.appendChild(rightSpan);
      node.appendChild(inner);
    }
    else if (el.type === 'line') {
      const inner = document.createElement('div');
      inner.style.width = '100%';
      inner.style.height = '100%';
      inner.style.display = 'flex';
      inner.style.alignItems = 'center';
      inner.style.justifyContent = 'center';
      const bar = document.createElement('div');
      const sw = (el.strokeWidth || 0.35) + 'mm';
      const st = el.lineStyle || 'solid';
      const col = el.color || '#000000';
      if (el.orientation === 'vertical') {
        bar.style.height = '100%';
        bar.style.width = '0';
        bar.style.borderLeft = `${sw} ${st} ${col}`;
      } else {
        bar.style.width = '100%';
        bar.style.height = '0';
        bar.style.borderTop = `${sw} ${st} ${col}`;
      }
      inner.appendChild(bar);
      node.appendChild(inner);
    }
    else if (el.type === 'rect' || el.type === 'circle') {
      const box = document.createElement('div');
      box.style.width = '100%';
      box.style.height = '100%';
      box.style.boxSizing = 'border-box';
      box.style.background = el.fillColor || 'transparent';
      if ((el.borderWidth || 0) > 0) {
        box.style.border = `${el.borderWidth}mm ${el.borderStyle || 'solid'} ${el.borderColor || '#000000'}`;
      }
      box.style.borderRadius = el.type === 'circle' ? '50%' : ((el.borderRadius || 0) + 'mm');
      node.appendChild(box);
    }
    else if (el.type === 'table') {
      const tbl = document.createElement('table');
      tbl.style.width = '100%';
      tbl.style.height = '100%';
      tbl.style.borderCollapse = 'collapse';
      tbl.style.tableLayout = 'fixed';
      tbl.style.fontFamily = el.fontFamily === 'Times New Roman'
        ? '"Times New Roman", Times, serif'
        : '"Segoe UI", Arial, sans-serif';
      tbl.style.fontSize = (el.fontSize || 7.5) + 'pt';
      tbl.style.color = el.color || '#000000';
      const bw = (el.borderWidth || 0.3) + 'mm';
      const rows = Math.max(1, el.rows || 2);
      const cols = Math.max(1, el.cols || 2);
      const cells = Array.isArray(el.cells) ? el.cells : [];

      for (let r = 0; r < rows; r++) {
        const tr = document.createElement('tr');
        for (let c = 0; c < cols; c++) {
          const td = document.createElement('td');
          td.style.border = `${bw} solid ${el.color || '#000000'}`;
          td.style.padding = '0.5mm 1mm';
          td.style.verticalAlign = 'middle';
          td.style.overflow = 'hidden';
          td.style.wordBreak = 'break-word';
          if (r === 0 && el.headerBold !== false) td.style.fontWeight = '700';
          const val = (cells[r] && cells[r][c] != null) ? cells[r][c] : '';
          td.textContent = resolveText(val);
          tr.appendChild(td);
        }
        tbl.appendChild(tr);
      }
      node.appendChild(tbl);
    }
    else if (el.type === 'barcode') {
      const val = resolveText(el.value || 'DTL-0001');
      node.innerHTML = global.DesignerCodes.renderBarcodeSVG(val, {
        format: el.format || 'CODE128',
        showText: el.showText !== false
      });
    }
    else if (el.type === 'qr') {
      const val = resolveText(el.value || 'https://daitailoi.vn');
      node.innerHTML = global.DesignerCodes.renderQrSVG(val, {
        ecLevel: el.ecLevel || 'M',
        color: el.color || '#000000',
        bgColor: el.bgColor || '#ffffff'
      });
    }
    else if (el.type === 'icon') {
      const wrap = document.createElement('div');
      wrap.style.width = '100%';
      wrap.style.height = '100%';
      wrap.style.color = el.color || '#000000';
      wrap.style.display = 'flex';
      wrap.style.alignItems = 'center';
      wrap.style.justifyContent = 'center';
      wrap.innerHTML = global.DesignerPresets.getIconSvg(el.iconId);
      const svg = wrap.querySelector('svg');
      if (svg) {
        svg.style.width = '100%';
        svg.style.height = '100%';
      }
      node.appendChild(wrap);
    }
    else if (el.type === 'image') {
      if (el.src) {
        const img = document.createElement('img');
        img.src = el.processedSrc || el.src;
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.objectFit = el.fit || 'contain';
        img.style.display = 'block';
        img.draggable = false;
        node.appendChild(img);
      } else {
        const ph = document.createElement('div');
        ph.className = 'dl-img-placeholder';
        ph.style.width = '100%';
        ph.style.height = '100%';
        ph.style.border = '0.35mm dashed #777';
        ph.style.display = 'flex';
        ph.style.alignItems = 'center';
        ph.style.justifyContent = 'center';
        ph.style.fontSize = '6.5pt';
        ph.style.color = '#555';
        ph.style.textAlign = 'center';
        ph.textContent = 'Chọn ảnh bên phải';
        node.appendChild(ph);
      }
    }

    return node;
  }

  function buildLabelSheetDOM(doc, opts) {
    const sheet = document.createElement('div');
    sheet.className = 'dl-label-sheet';
    sheet.style.position = 'relative';
    sheet.style.width = doc.widthMm + 'mm';
    sheet.style.height = doc.heightMm + 'mm';
    sheet.style.background = doc.background || '#ffffff';
    sheet.style.overflow = 'hidden';
    sheet.style.boxSizing = 'border-box';
    sheet.style.borderRadius = doc.shape === 'circle' ? '50%' : ((doc.cornerRadiusMm || 0) + 'mm');

    (doc.elements || []).forEach(el => {
      if (el.visible === false) return;
      sheet.appendChild(buildElementDOM(el, doc, opts));
    });
    return sheet;
  }

  /* ========================================================================
     2. INTERACTIVE CANVA-STYLE CANVAS CONTROLLER
     ======================================================================== */
  const DesignerCanvas = {
    PX_PER_MM,
    buildElementDOM,
    buildLabelSheetDOM,

    viewportEl: null,
    stageWrapEl: null,
    labelStageEl: null,
    overlayEl: null,
    rulerTopEl: null,
    rulerLeftEl: null,
    guidesEl: null,
    quickBarEl: null,
    marqueeEl: null,
    liveBadgeEl: null,
    inlineEditingId: null,
    dragState: null,

    init() {
      this.viewportEl = document.getElementById('canvas-viewport');
      this.stageWrapEl = document.getElementById('canvas-stage-wrap');
      this.labelStageEl = document.getElementById('canvas-label-stage');
      this.overlayEl = document.getElementById('canvas-overlay');
      this.rulerTopEl = document.getElementById('ruler-top');
      this.rulerLeftEl = document.getElementById('ruler-left');
      this.guidesEl = document.getElementById('canvas-guides');
      this.quickBarEl = document.getElementById('canvas-quickbar');
      this.marqueeEl = document.getElementById('canvas-marquee');
      this.liveBadgeEl = document.getElementById('canvas-live-badge');

      this.bindViewportEvents();
      this.bindDragFromToolbox();
      this.bindKeyboardShortcuts();

      global.DesignerState.subscribe((reason) => {
        if (reason === 'document-loaded') {
          this.fitToViewport();
        } else {
          this.render();
        }
      });
    },

    getScalePxPerMm() {
      return PX_PER_MM * global.DesignerState.zoom;
    },

    screenToLabelMm(clientX, clientY) {
      const rect = this.labelStageEl.getBoundingClientRect();
      const pxPerMm = this.getScalePxPerMm();
      return {
        x: (clientX - rect.left) / pxPerMm,
        y: (clientY - rect.top) / pxPerMm
      };
    },

    fitToViewport() {
      const doc = global.DesignerState.doc;
      if (!doc || !this.viewportEl) return;
      const availW = Math.max(240, this.viewportEl.clientWidth - 96);
      const availH = Math.max(200, this.viewportEl.clientHeight - 110);
      const labelPxW = doc.widthMm * PX_PER_MM;
      const labelPxH = doc.heightMm * PX_PER_MM;
      const fitZoom = Math.min(availW / labelPxW, availH / labelPxH);
      global.DesignerState.zoom = Math.max(0.5, Math.min(4.8, Math.round(fitZoom * 20) / 20));
      this.render();
    },

    setZoom(nextZoom) {
      global.DesignerState.zoom = Math.max(0.5, Math.min(5.0, Math.round(nextZoom * 20) / 20));
      this.render();
    },

    render() {
      const state = global.DesignerState;
      const doc = state.doc;
      if (!doc || !this.labelStageEl) return;

      const scale = state.zoom;
      const pxPerMm = this.getScalePxPerMm();
      const visualW = doc.widthMm * pxPerMm;
      const visualH = doc.heightMm * pxPerMm;

      // Định kích thước wrapper khớp đúng kích thước sau zoom
      this.stageWrapEl.style.width = visualW + 'px';
      this.stageWrapEl.style.height = visualH + 'px';

      // Khung tem thật tính theo mm rồi scale mượt -> 100% WYSIWYG
      this.labelStageEl.style.width = doc.widthMm + 'mm';
      this.labelStageEl.style.height = doc.heightMm + 'mm';
      this.labelStageEl.style.background = doc.background || '#ffffff';
      this.labelStageEl.style.borderRadius = doc.shape === 'circle' ? '50%' : ((doc.cornerRadiusMm || 0) + 'mm');
      this.labelStageEl.style.transform = `scale(${scale})`;
      this.labelStageEl.style.transformOrigin = 'top left';

      // Cập nhật nền lưới trên labelStage
      if (state.showGrid) {
        const step = state.gridStepMm || 1;
        this.labelStageEl.style.backgroundImage =
          `linear-gradient(to right, rgba(0, 120, 80, 0.08) 0.12mm, transparent 0.12mm),` +
          `linear-gradient(to bottom, rgba(0, 120, 80, 0.08) 0.12mm, transparent 0.12mm)`;
        this.labelStageEl.style.backgroundSize = `${step}mm ${step}mm`;
      } else {
        this.labelStageEl.style.backgroundImage = 'none';
      }

      // Render các phần tử lên tem
      this.labelStageEl.innerHTML = '';

      // Đường lề an toàn in (Safe Margin)
      if (state.showSafeMargin && doc.safeMarginMm > 0) {
        const safe = document.createElement('div');
        safe.className = 'dl-safe-margin';
        safe.style.position = 'absolute';
        safe.style.inset = doc.safeMarginMm + 'mm';
        safe.style.borderRadius = doc.shape === 'circle' ? '50%' : Math.max(0, (doc.cornerRadiusMm || 0) - doc.safeMarginMm * 0.5) + 'mm';
        safe.style.pointerEvents = 'none';
        this.labelStageEl.appendChild(safe);
      }

      // Render từng element
      doc.elements.forEach(el => {
        if (el.visible === false) return;
        const dom = buildElementDOM(el, doc, {});
        if (el.locked) dom.classList.add('is-locked');
        if (state.selectedIds.includes(el.id)) dom.classList.add('is-selected');
        this.labelStageEl.appendChild(dom);
      });

      this.renderSelectionOverlay();
      this.renderRulers();
      this.runPreflightCheck();

      // Cập nhật hiển thị mức zoom ở thanh trên
      const zoomLbl = document.getElementById('zoom-label');
      if (zoomLbl) zoomLbl.textContent = Math.round(scale * 100) + '%';
    },

    renderSelectionOverlay() {
      const state = global.DesignerState;
      const sel = state.getSelectedElements();
      const pxPerMm = this.getScalePxPerMm();
      this.overlayEl.innerHTML = '';

      if (!sel.length || this.inlineEditingId) {
        this.quickBarEl.style.display = 'none';
        return;
      }

      // Tính khung bao chung hoặc khung đơn
      if (sel.length === 1) {
        const el = sel[0];
        const box = document.createElement('div');
        box.className = 'dl-sel-box' + (el.locked ? ' is-locked' : '');
        box.style.left = (el.x * pxPerMm) + 'px';
        box.style.top = (el.y * pxPerMm) + 'px';
        box.style.width = (el.w * pxPerMm) + 'px';
        box.style.height = (el.h * pxPerMm) + 'px';
        if (el.rotation) {
          box.style.transform = `rotate(${el.rotation}deg)`;
          box.style.transformOrigin = 'center center';
        }

        if (!el.locked) {
          ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach(dir => {
            const h = document.createElement('div');
            h.className = 'dl-handle dl-handle-' + dir;
            h.dataset.handle = dir;
            h.dataset.elId = el.id;
            box.appendChild(h);
          });
          // Tay nắm xoay kiểu Canva
          const rot = document.createElement('div');
          rot.className = 'dl-rotate-handle';
          rot.dataset.handle = 'rotate';
          rot.dataset.elId = el.id;
          rot.title = 'Kéo để xoay phần tử';
          rot.innerHTML = '↻';
          box.appendChild(rot);
        }

        this.overlayEl.appendChild(box);
        this.positionQuickBar(el.x * pxPerMm, el.y * pxPerMm, el.w * pxPerMm, el.locked);
      } else {
        // Chọn nhiều phần tử
        const minX = Math.min(...sel.map(e => e.x));
        const minY = Math.min(...sel.map(e => e.y));
        const maxX = Math.max(...sel.map(e => e.x + e.w));
        const maxY = Math.max(...sel.map(e => e.y + e.h));

        sel.forEach(e => {
          const sub = document.createElement('div');
          sub.className = 'dl-sel-subbox';
          sub.style.left = (e.x * pxPerMm) + 'px';
          sub.style.top = (e.y * pxPerMm) + 'px';
          sub.style.width = (e.w * pxPerMm) + 'px';
          sub.style.height = (e.h * pxPerMm) + 'px';
          this.overlayEl.appendChild(sub);
        });

        const grp = document.createElement('div');
        grp.className = 'dl-sel-box dl-sel-group';
        grp.style.left = (minX * pxPerMm) + 'px';
        grp.style.top = (minY * pxPerMm) + 'px';
        grp.style.width = ((maxX - minX) * pxPerMm) + 'px';
        grp.style.height = ((maxY - minY) * pxPerMm) + 'px';
        this.overlayEl.appendChild(grp);
        this.positionQuickBar(minX * pxPerMm, minY * pxPerMm, (maxX - minX) * pxPerMm, false);
      }
    },

    positionQuickBar(xPx, yPx, wPx, isLocked) {
      this.quickBarEl.style.display = 'flex';
      const center = xPx + wPx / 2;
      const top = yPx > 44 ? (yPx - 42) : (yPx + 10);
      this.quickBarEl.style.left = Math.max(0, center) + 'px';
      this.quickBarEl.style.top = top + 'px';
      const lockBtn = this.quickBarEl.querySelector('[data-qact="lock"]');
      if (lockBtn) {
        lockBtn.classList.toggle('is-active', !!isLocked);
        lockBtn.title = isLocked ? 'Mở khóa phần tử' : 'Khóa vị trí (không kéo nhầm)';
      }
    },

    renderRulers() {
      const doc = global.DesignerState.doc;
      if (!doc || !this.rulerTopEl || !this.rulerLeftEl) return;
      const pxPerMm = this.getScalePxPerMm();
      const majorStep = pxPerMm >= 10 ? 5 : (pxPerMm >= 5 ? 10 : 20);
      const minorStep = pxPerMm >= 8 ? 1 : (pxPerMm >= 4 ? 2 : 5);

      let topHtml = '';
      for (let mm = 0; mm <= doc.widthMm; mm += minorStep) {
        const pos = mm * pxPerMm;
        const isMajor = (mm % majorStep === 0);
        topHtml += `<span class="ruler-tick ${isMajor ? 'major' : 'minor'}" style="left:${pos}px">${isMajor ? `<em>${mm}</em>` : ''}</span>`;
      }
      this.rulerTopEl.style.width = (doc.widthMm * pxPerMm) + 'px';
      this.rulerTopEl.innerHTML = topHtml;

      let leftHtml = '';
      for (let mm = 0; mm <= doc.heightMm; mm += minorStep) {
        const pos = mm * pxPerMm;
        const isMajor = (mm % majorStep === 0);
        leftHtml += `<span class="ruler-tick ${isMajor ? 'major' : 'minor'}" style="top:${pos}px">${isMajor ? `<em>${mm}</em>` : ''}</span>`;
      }
      this.rulerLeftEl.style.height = (doc.heightMm * pxPerMm) + 'px';
      this.rulerLeftEl.innerHTML = leftHtml;
    },

    runPreflightCheck() {
      const doc = global.DesignerState.doc;
      const pill = document.getElementById('preflight-status');
      if (!doc || !pill) return;
      const warnings = [];
      const m = doc.safeMarginMm || 0;

      doc.elements.forEach(el => {
        if (el.visible === false) return;
        // Kiểm tra vượt ngoài vùng an toàn
        if (el.x < m - 0.3 || el.y < m - 0.3 || (el.x + el.w) > (doc.widthMm - m + 0.3) || (el.y + el.h) > (doc.heightMm - m + 0.3)) {
          if (el.type !== 'rect' && el.type !== 'line') {
            warnings.push(`"${el.name}" nằm sát mép in`);
          }
        }
        // Kiểm tra tràn chữ trong khung text
        if (el.type === 'text') {
          const dom = this.labelStageEl.querySelector(`[data-el-id="${el.id}"] .dl-text-inner`);
          if (dom && dom.scrollHeight > dom.clientHeight + 2) {
            warnings.push(`"${el.name}" bị tràn chữ`);
            dom.parentElement.classList.add('has-overflow');
          }
        }
      });

      if (warnings.length === 0) {
        pill.className = 'preflight-pill is-ok';
        pill.textContent = `✓ Chuẩn in (${doc.widthMm}×${doc.heightMm}mm) • 0 cảnh báo`;
        pill.title = 'Tất cả phần tử đều nằm gọn và không tràn chữ.';
      } else {
        pill.className = 'preflight-pill is-warn';
        pill.textContent = `⚠ ${warnings.length} cảnh báo: ${warnings[0]}`;
        pill.title = warnings.join('\n');
      }
    },

    /* ========================================================================
       3. SMART SNAP & CANVA ALIGNMENT GUIDES
       ======================================================================== */
    computeSnap(movingIds, targetX, targetY, boxW, boxH) {
      const state = global.DesignerState;
      const doc = state.doc;
      const guides = [];
      if (!state.snapEnabled) return { x: targetX, y: targetY, guides };

      const threshold = 0.9; // mm
      const m = doc.safeMarginMm || 0;
      const snapXs = [0, m, doc.widthMm / 2, doc.widthMm - m, doc.widthMm];
      const snapYs = [0, m, doc.heightMm / 2, doc.heightMm - m, doc.heightMm];

      doc.elements.forEach(el => {
        if (movingIds.includes(el.id) || el.visible === false) return;
        snapXs.push(el.x, el.x + el.w / 2, el.x + el.w);
        snapYs.push(el.y, el.y + el.h / 2, el.y + el.h);
      });

      let bestX = targetX, bestDx = threshold + 1, guideX = null;
      const candXOffsets = [0, boxW / 2, boxW];
      for (const off of candXOffsets) {
        for (const sx of snapXs) {
          const diff = Math.abs((targetX + off) - sx);
          if (diff < bestDx) {
            bestDx = diff;
            bestX = sx - off;
            guideX = sx;
          }
        }
      }
      if (bestDx <= threshold) {
        guides.push({ type: 'v', pos: guideX });
      } else if (state.showGrid && state.gridStepMm > 0) {
        const g = state.gridStepMm;
        bestX = Math.round(targetX / g) * g;
      }

      let bestY = targetY, bestDy = threshold + 1, guideY = null;
      const candYOffsets = [0, boxH / 2, boxH];
      for (const off of candYOffsets) {
        for (const sy of snapYs) {
          const diff = Math.abs((targetY + off) - sy);
          if (diff < bestDy) {
            bestDy = diff;
            bestY = sy - off;
            guideY = sy;
          }
        }
      }
      if (bestDy <= threshold) {
        guides.push({ type: 'h', pos: guideY });
      } else if (state.showGrid && state.gridStepMm > 0) {
        const g = state.gridStepMm;
        bestY = Math.round(targetY / g) * g;
      }

      return {
        x: global.DesignerState.utils.roundMm(bestX),
        y: global.DesignerState.utils.roundMm(bestY),
        guides
      };
    },

    showGuides(guides) {
      const pxPerMm = this.getScalePxPerMm();
      this.guidesEl.innerHTML = '';
      (guides || []).forEach(g => {
        const line = document.createElement('div');
        line.className = 'dl-guide dl-guide-' + g.type;
        if (g.type === 'v') line.style.left = (g.pos * pxPerMm) + 'px';
        else line.style.top = (g.pos * pxPerMm) + 'px';
        this.guidesEl.appendChild(line);
      });
    },

    showLiveBadge(text, clientX, clientY) {
      if (!this.liveBadgeEl) return;
      const rect = this.stageWrapEl.getBoundingClientRect();
      this.liveBadgeEl.textContent = text;
      this.liveBadgeEl.style.display = 'block';
      this.liveBadgeEl.style.left = (clientX - rect.left + 14) + 'px';
      this.liveBadgeEl.style.top = (clientY - rect.top + 14) + 'px';
    },

    hideLiveBadge() {
      if (this.liveBadgeEl) this.liveBadgeEl.style.display = 'none';
    },

    /* ========================================================================
       4. TƯƠNG TÁC CHUỘT / POINTER (DRAG, RESIZE, ROTATE, MARQUEE, DBLCLICK)
       ======================================================================== */
    bindViewportEvents() {
      const state = global.DesignerState;

      // Thanh công cụ nổi nhanh kiểu Canva
      this.quickBarEl.addEventListener('pointerdown', e => e.stopPropagation());
      this.quickBarEl.addEventListener('click', e => {
        const btn = e.target.closest('[data-qact]');
        if (!btn) return;
        const act = btn.dataset.qact;
        const sel = state.getSelectedElements();
        if (!sel.length) return;
        if (act === 'dup') state.duplicateSelected();
        else if (act === 'del') state.deleteSelected();
        else if (act === 'lock') {
          const nextLock = !sel[0].locked;
          sel.forEach(item => { item.locked = nextLock; });
          state.commit('lock');
        }
        else if (act === 'up') state.reorderLayer(sel[0].id, 'forward');
        else if (act === 'down') state.reorderLayer(sel[0].id, 'backward');
      });

      // Zoom bằng Ctrl + Cuộn chuột
      this.viewportEl.addEventListener('wheel', e => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          const delta = e.deltaY < 0 ? 0.25 : -0.25;
          this.setZoom(state.zoom + delta);
        }
      }, { passive: false });

      // Double-click để sửa nội dung văn bản trực tiếp tại chỗ
      this.stageWrapEl.addEventListener('dblclick', e => {
        const elNode = e.target.closest('.dl-el');
        if (!elNode) return;
        const el = state.getElementById(elNode.dataset.elId);
        if (!el || el.locked || el.type !== 'text') return;
        this.startInlineTextEdit(el);
      });

      // Bắt đầu kéo / resize / xoay / quét chọn
      this.viewportEl.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        if (this.inlineEditingId) return;
        if (e.target.closest('.canvas-quickbar')) return;

        // 1. Kiểm tra tay nắm resize hoặc rotate
        const handleEl = e.target.closest('[data-handle]');
        if (handleEl) {
          e.preventDefault();
          const dir = handleEl.dataset.handle;
          const el = state.getElementById(handleEl.dataset.elId);
          if (!el || el.locked) return;
          const startMm = this.screenToLabelMm(e.clientX, e.clientY);
          this.dragState = {
            mode: dir === 'rotate' ? 'rotate' : 'resize',
            dir,
            el,
            orig: { x: el.x, y: el.y, w: el.w, h: el.h, rotation: el.rotation || 0 },
            startMm,
            moved: false
          };
          return;
        }

        // 2. Kiểm tra click vào phần tử trên tem
        const elNode = e.target.closest('.dl-el');
        if (elNode) {
          const id = elNode.dataset.elId;
          const el = state.getElementById(id);
          if (!el) return;

          if (e.shiftKey) {
            state.select(id, true);
          } else if (!state.selectedIds.includes(id)) {
            state.select([id], false);
          }

          const movable = state.getSelectedElements().filter(item => !item.locked);
          if (movable.length) {
            const startMm = this.screenToLabelMm(e.clientX, e.clientY);
            const minX = Math.min(...movable.map(i => i.x));
            const minY = Math.min(...movable.map(i => i.y));
            const maxX = Math.max(...movable.map(i => i.x + i.w));
            const maxY = Math.max(...movable.map(i => i.y + i.h));
            this.dragState = {
              mode: 'move',
              ids: movable.map(i => i.id),
              items: movable.map(i => ({ el: i, x0: i.x, y0: i.y })),
              groupBox: { minX, minY, w: maxX - minX, h: maxY - minY },
              startMm,
              moved: false
            };
          }
          return;
        }

        // 3. Click ra nền trống -> bỏ chọn hoặc bắt đầu quét vùng chọn nhiều phần tử (Marquee)
        if (!e.shiftKey) state.select([], false);
        const stageRect = this.stageWrapEl.getBoundingClientRect();
        this.dragState = {
          mode: 'marquee',
          startPx: { x: e.clientX - stageRect.left, y: e.clientY - stageRect.top },
          curPx: { x: e.clientX - stageRect.left, y: e.clientY - stageRect.top }
        };
      });

      window.addEventListener('pointermove', e => {
        if (!this.dragState) return;
        const d = this.dragState;
        const roundMm = state.utils.roundMm;

        if (d.mode === 'move') {
          const curMm = this.screenToLabelMm(e.clientX, e.clientY);
          const dxRaw = curMm.x - d.startMm.x;
          const dyRaw = curMm.y - d.startMm.y;
          if (Math.abs(dxRaw) > 0.1 || Math.abs(dyRaw) > 0.1) d.moved = true;

          const snap = this.computeSnap(
            d.ids,
            d.groupBox.minX + dxRaw,
            d.groupBox.minY + dyRaw,
            d.groupBox.w,
            d.groupBox.h
          );
          const appliedDx = snap.x - d.groupBox.minX;
          const appliedDy = snap.y - d.groupBox.minY;

          d.items.forEach(item => {
            item.el.x = roundMm(item.x0 + appliedDx);
            item.el.y = roundMm(item.y0 + appliedDy);
          });
          this.showGuides(snap.guides);
          this.showLiveBadge(`X: ${snap.x}mm • Y: ${snap.y}mm`, e.clientX, e.clientY);
          state.emit('live-update');
        }
        else if (d.mode === 'resize') {
          const curMm = this.screenToLabelMm(e.clientX, e.clientY);
          const dx = curMm.x - d.startMm.x;
          const dy = curMm.y - d.startMm.y;
          d.moved = true;

          let { x, y, w, h } = d.orig;
          const minW = d.el.type === 'line' ? 0.8 : 4;
          const minH = d.el.type === 'line' ? 0.8 : 2.5;

          if (d.dir.includes('e')) w = Math.max(minW, d.orig.w + dx);
          if (d.dir.includes('s')) h = Math.max(minH, d.orig.h + dy);
          if (d.dir.includes('w')) {
            const newW = Math.max(minW, d.orig.w - dx);
            x = d.orig.x + (d.orig.w - newW);
            w = newW;
          }
          if (d.dir.includes('n')) {
            const newH = Math.max(minH, d.orig.h - dy);
            y = d.orig.y + (d.orig.h - newH);
            h = newH;
          }

          // Giữ tỷ lệ cho QR, Icon, hoặc khi giữ Shift
          const lockRatio = e.shiftKey || d.el.type === 'qr';
          if (lockRatio && d.dir.length === 2) {
            const ratio = d.orig.w / (d.orig.h || 1);
            h = Math.max(minH, w / ratio);
            if (d.dir.includes('n')) y = d.orig.y + (d.orig.h - h);
          }

          d.el.x = roundMm(x);
          d.el.y = roundMm(y);
          d.el.w = roundMm(w);
          d.el.h = roundMm(h);
          this.showLiveBadge(`${d.el.w} × ${d.el.h} mm`, e.clientX, e.clientY);
          state.emit('live-update');
        }
        else if (d.mode === 'rotate') {
          const curMm = this.screenToLabelMm(e.clientX, e.clientY);
          const cx = d.orig.x + d.orig.w / 2;
          const cy = d.orig.y + d.orig.h / 2;
          let deg = Math.round((Math.atan2(curMm.y - cy, curMm.x - cx) * 180 / Math.PI) - 90);
          deg = ((deg % 360) + 360) % 360;
          // Hút vào các góc tròn 0, 45, 90, 135, 180, 225, 270, 315
          for (const snapDeg of [0, 45, 90, 135, 180, 225, 270, 315, 360]) {
            if (Math.abs(deg - snapDeg) <= 5) { deg = snapDeg % 360; break; }
          }
          d.el.rotation = deg;
          d.moved = true;
          this.showLiveBadge(`Xoay: ${deg}°`, e.clientX, e.clientY);
          state.emit('live-update');
        }
        else if (d.mode === 'marquee') {
          const stageRect = this.stageWrapEl.getBoundingClientRect();
          d.curPx = { x: e.clientX - stageRect.left, y: e.clientY - stageRect.top };
          const x = Math.min(d.startPx.x, d.curPx.x);
          const y = Math.min(d.startPx.y, d.curPx.y);
          const w = Math.abs(d.curPx.x - d.startPx.x);
          const h = Math.abs(d.curPx.y - d.startPx.y);
          if (w > 4 || h > 4) {
            this.marqueeEl.style.display = 'block';
            this.marqueeEl.style.left = x + 'px';
            this.marqueeEl.style.top = y + 'px';
            this.marqueeEl.style.width = w + 'px';
            this.marqueeEl.style.height = h + 'px';
          }
        }
      });

      window.addEventListener('pointerup', () => {
        if (!this.dragState) return;
        const d = this.dragState;
        this.dragState = null;
        this.showGuides([]);
        this.hideLiveBadge();

        if (d.mode === 'marquee') {
          this.marqueeEl.style.display = 'none';
          const pxPerMm = this.getScalePxPerMm();
          const x1 = Math.min(d.startPx.x, d.curPx.x) / pxPerMm;
          const y1 = Math.min(d.startPx.y, d.curPx.y) / pxPerMm;
          const x2 = Math.max(d.startPx.x, d.curPx.x) / pxPerMm;
          const y2 = Math.max(d.startPx.y, d.curPx.y) / pxPerMm;
          if ((x2 - x1) > 1 || (y2 - y1) > 1) {
            const hit = state.doc.elements
              .filter(el => el.visible !== false && !el.locked &&
                el.x < x2 && (el.x + el.w) > x1 && el.y < y2 && (el.y + el.h) > y1)
              .map(el => el.id);
            state.select(hit, false);
          }
        } else if (d.moved) {
          state.commit(d.mode);
        }
      });
    },

    startInlineTextEdit(el) {
      this.inlineEditingId = el.id;
      this.quickBarEl.style.display = 'none';
      const pxPerMm = this.getScalePxPerMm();

      const editor = document.createElement('textarea');
      editor.className = 'dl-inline-textarea';
      editor.value = el.text || '';
      editor.style.left = (el.x * pxPerMm) + 'px';
      editor.style.top = (el.y * pxPerMm) + 'px';
      editor.style.width = Math.max(80, el.w * pxPerMm) + 'px';
      editor.style.height = Math.max(28, el.h * pxPerMm) + 'px';
      editor.style.fontFamily = el.fontFamily === 'Times New Roman' ? '"Times New Roman", serif' : '"Segoe UI", Arial, sans-serif';
      editor.style.fontSize = ((el.fontSize || 8) * global.DesignerState.zoom) + 'pt';
      editor.style.fontWeight = el.bold ? '700' : '400';
      editor.style.textAlign = el.align || 'left';

      this.overlayEl.innerHTML = '';
      this.overlayEl.appendChild(editor);
      editor.focus();
      editor.select();

      const finish = (save) => {
        if (!this.inlineEditingId) return;
        this.inlineEditingId = null;
        if (save && editor.value !== el.text) {
          global.DesignerState.updateElement(el.id, { text: editor.value });
        } else {
          this.render();
        }
      };

      editor.addEventListener('blur', () => finish(true));
      editor.addEventListener('keydown', e => {
        if (e.key === 'Escape') { e.preventDefault(); finish(false); }
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); finish(true); }
      });
    },

    /* ========================================================================
       5. KÉO THẢ THẺ TỪ CỘT TOOLBOX VÀO CANVAS KIỂU CANVA
       ======================================================================== */
    bindDragFromToolbox() {
      this.stageWrapEl.addEventListener('dragover', e => {
        if (e.dataTransfer.types.includes('application/x-dtl-tool') || e.dataTransfer.types.includes('application/x-dtl-icon')) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          this.stageWrapEl.classList.add('is-drop-target');
          const pos = this.screenToLabelMm(e.clientX, e.clientY);
          this.showLiveBadge(`Thả tại ${pos.x.toFixed(1)}, ${pos.y.toFixed(1)} mm`, e.clientX, e.clientY);
        }
      });

      this.stageWrapEl.addEventListener('dragleave', () => {
        this.stageWrapEl.classList.remove('is-drop-target');
        this.hideLiveBadge();
      });

      this.stageWrapEl.addEventListener('drop', e => {
        e.preventDefault();
        this.stageWrapEl.classList.remove('is-drop-target');
        this.hideLiveBadge();
        const pos = this.screenToLabelMm(e.clientX, e.clientY);
        const toolType = e.dataTransfer.getData('application/x-dtl-tool');
        const iconId = e.dataTransfer.getData('application/x-dtl-icon');

        if (iconId) {
          global.DesignerState.createElement('icon', pos, { iconId, name: 'Biểu tượng ' + iconId });
        } else if (toolType) {
          global.DesignerState.createElement(toolType, pos);
        }
      });
    },

    /* ========================================================================
       6. PHÍM TẮT CHUẨN ĐỒ HỌA
       ======================================================================== */
    bindKeyboardShortcuts() {
      window.addEventListener('keydown', e => {
        const tag = (e.target && e.target.tagName) || '';
        const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable;
        const state = global.DesignerState;

        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          if (state.saveCurrent() && global.DesignerToast) {
            global.DesignerToast('Đã lưu mẫu "' + state.doc.name + '"');
          }
          return;
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
          e.preventDefault();
          if (global.DesignerIO) global.DesignerIO.openPrintModal();
          return;
        }

        if (inInput) return;

        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          if (e.shiftKey) state.redo();
          else state.undo();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
          e.preventDefault();
          state.redo();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
          e.preventDefault();
          state.copySelected();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
          e.preventDefault();
          state.pasteClipboard();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
          e.preventDefault();
          state.duplicateSelected();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
          e.preventDefault();
          state.selectAll();
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
          if (state.selectedIds.length) {
            e.preventDefault();
            state.deleteSelected();
          }
        } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
          if (state.selectedIds.length) {
            e.preventDefault();
            const step = e.shiftKey ? 2 : 0.5;
            if (e.key === 'ArrowLeft') state.moveSelectedBy(-step, 0);
            if (e.key === 'ArrowRight') state.moveSelectedBy(step, 0);
            if (e.key === 'ArrowUp') state.moveSelectedBy(0, -step);
            if (e.key === 'ArrowDown') state.moveSelectedBy(0, step);
          }
        } else if (e.key === 'Escape') {
          state.select([], false);
        }
      });
    }
  };

  global.DesignerCanvas = DesignerCanvas;
})(window);
