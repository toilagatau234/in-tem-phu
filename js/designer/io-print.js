/* ==========================================================================
   io-print.js — Lưu/Nhập/Xuất JSON, Xuất ảnh PNG 300 DPI (thuần Canvas 2D),
   và Hệ thống In ấn chuẩn xác:
   - Chế độ A4: Tự động dàn trang (Imposition/Tiling) nhiều tem/tờ A4, dấu cắt,
     tự nhảy số thứ tự {{stt}}/{{tong_so}}, gọi window.print() (Quy tắc 10)
   - Chế độ Tem đơn đúng kích thước vật lý (mm): Sẵn sàng in driver tem cuộn
   ========================================================================== */

(function (global) {
  'use strict';

  /* ========================================================================
     1. TOAST THÔNG BÁO GỌN NHẸ
     ======================================================================== */
  let toastTimer = null;
  global.DesignerToast = function (msg, type) {
    const el = document.getElementById('designer-toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'designer-toast show' + (type === 'error' ? ' is-error' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.classList.remove('show'); }, 2600);
  };

  /* ========================================================================
     2. XUẤT / NHẬP FILE JSON BACKUP
     ======================================================================== */
  function safeFileName(name) {
    return String(name || 'mau-tem')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'D')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'mau-tem';
  }

  function exportJSON() {
    const doc = global.DesignerState.doc;
    if (!doc) return;
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeFileName(doc.name) + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    global.DesignerToast('Đã xuất file mẫu ' + a.download);
  }

  function importJSONFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed || !Array.isArray(parsed.elements)) {
          throw new Error('File JSON không đúng định dạng mẫu tem');
        }
        const normalized = global.DesignerState.utils.normalizeDocument(parsed);
        normalized.id = global.DesignerState.utils.genId('tpl');
        normalized.isStarter = false;
        normalized.starterId = null;
        global.DesignerState.loadDocument(normalized, { resetHistory: true });
        global.DesignerState.saveCurrent();
        global.DesignerToast('Đã nhập mẫu "' + normalized.name + '"');
      } catch (err) {
        global.DesignerToast('Lỗi nhập file: ' + err.message, 'error');
      }
    };
    reader.readAsText(file);
  }

  /* ========================================================================
     3. XUẤT ẢNH PNG ĐỘ PHÂN GIẢI CAO 300 DPI (THUẦN CANVAS 2D — OFFLINE 100%)
     ======================================================================== */
  function loadImgAsync(src) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function svgToDataUrl(svgStr) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
  }

  function drawRoundedRectPath(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function wrapCanvasLines(ctx, text, maxW) {
    const paragraphs = String(text || '').split('\n');
    const lines = [];
    paragraphs.forEach(p => {
      if (!p) { lines.push(''); return; }
      const words = p.split(' ');
      let cur = '';
      words.forEach(w => {
        const test = cur ? (cur + ' ' + w) : w;
        if (ctx.measureText(test).width <= maxW || !cur) {
          cur = test;
        } else {
          lines.push(cur);
          cur = w;
        }
      });
      if (cur) lines.push(cur);
    });
    return lines;
  }

  function interpolateFallback(str, vars, seqIndex, seqTotal) {
    if (typeof str !== 'string') return '';
    return str.replace(/\{\{\s*([a-zA-Z0-9_À-ỹ]+)\s*\}\}/g, function (match, key) {
      if (key === 'stt') return String(seqIndex != null ? seqIndex : 1);
      if (key === 'tong_so') return String(seqTotal != null ? seqTotal : 10);
      if (vars && Object.prototype.hasOwnProperty.call(vars, key) && vars[key] !== '') {
        return String(vars[key]);
      }
      return match;
    });
  }

  async function renderDocToCanvas(doc, dpi, options) {
    const opts = options || {};
    const pxPerMm = (dpi || 300) / 25.4;
    const ptToPx = (dpi || 300) / 72;
    const W = Math.round(doc.widthMm * pxPerMm);
    const H = Math.round(doc.heightMm * pxPerMm);

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    ctx.save();
    if (doc.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, Math.min(W, H) / 2, 0, Math.PI * 2);
      ctx.clip();
    } else if (doc.cornerRadiusMm > 0) {
      drawRoundedRectPath(ctx, 0, 0, W, H, doc.cornerRadiusMm * pxPerMm);
      ctx.clip();
    }

    ctx.fillStyle = doc.background || '#ffffff';
    ctx.fillRect(0, 0, W, H);

    const vars = opts.variables || doc.variables || {};
    const seqIdx = opts.seqIndex != null ? opts.seqIndex : 1;
    const seqTot = opts.seqTotal != null ? opts.seqTotal : ((doc.printConfig && doc.printConfig.copies) || 10);
    const resolve = (s) => interpolateFallback(s, vars, seqIdx, seqTot);

    for (const el of (doc.elements || [])) {
      if (el.visible === false) continue;
      const x = el.x * pxPerMm;
      const y = el.y * pxPerMm;
      const w = el.w * pxPerMm;
      const h = el.h * pxPerMm;

      ctx.save();
      if (el.rotation) {
        ctx.translate(x + w / 2, y + h / 2);
        ctx.rotate((el.rotation * Math.PI) / 180);
        ctx.translate(-(x + w / 2), -(y + h / 2));
      }

      if (el.type === 'rect' || el.type === 'circle') {
        if (el.type === 'circle') {
          ctx.beginPath();
          ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        } else {
          drawRoundedRectPath(ctx, x, y, w, h, (el.borderRadius || 0) * pxPerMm);
        }
        if (el.fillColor && el.fillColor !== 'transparent') {
          ctx.fillStyle = el.fillColor;
          ctx.fill();
        }
        if ((el.borderWidth || 0) > 0) {
          ctx.lineWidth = el.borderWidth * pxPerMm;
          ctx.strokeStyle = el.borderColor || '#000000';
          if (el.borderStyle === 'dashed') ctx.setLineDash([pxPerMm * 2, pxPerMm * 1.2]);
          else if (el.borderStyle === 'dotted') ctx.setLineDash([pxPerMm * 0.6, pxPerMm * 0.8]);
          ctx.stroke();
        }
      }
      else if (el.type === 'line') {
        ctx.beginPath();
        ctx.lineWidth = (el.strokeWidth || 0.35) * pxPerMm;
        ctx.strokeStyle = el.color || '#000000';
        if (el.lineStyle === 'dashed') ctx.setLineDash([pxPerMm * 2, pxPerMm * 1.2]);
        else if (el.lineStyle === 'dotted') ctx.setLineDash([pxPerMm * 0.6, pxPerMm * 0.8]);
        if (el.orientation === 'vertical') {
          ctx.moveTo(x + w / 2, y);
          ctx.lineTo(x + w / 2, y + h);
        } else {
          ctx.moveTo(x, y + h / 2);
          ctx.lineTo(x + w, y + h / 2);
        }
        ctx.stroke();
      }
      else if (el.type === 'text') {
        const bg = el.inverted ? '#000000' : (el.bgColor || 'transparent');
        const fg = el.inverted ? '#ffffff' : (el.color || '#000000');
        if (bg !== 'transparent' || (el.borderWidth || 0) > 0) {
          drawRoundedRectPath(ctx, x, y, w, h, (el.borderRadius || 0) * pxPerMm);
          if (bg !== 'transparent') { ctx.fillStyle = bg; ctx.fill(); }
          if ((el.borderWidth || 0) > 0) {
            ctx.lineWidth = el.borderWidth * pxPerMm;
            ctx.strokeStyle = el.color || '#000000';
            ctx.stroke();
          }
        }
        const pad = (el.paddingMm || 0) * pxPerMm;
        const fontPx = (el.fontSize || 8) * ptToPx;
        const fam = el.fontFamily === 'Times New Roman'
          ? '"Times New Roman", Times, serif'
          : (el.fontFamily === 'Monospace' ? 'Consolas, monospace' : '"Segoe UI", Arial, sans-serif');
        ctx.font = `${el.italic ? 'italic ' : ''}${el.bold ? '700 ' : '400 '}${fontPx}px ${fam}`;
        ctx.fillStyle = fg;
        ctx.textBaseline = 'top';

        let raw = resolve(el.text);
        if (el.uppercase) raw = raw.toUpperCase();
        const lhPx = fontPx * (el.lineHeight || 1.25);
        const lines = wrapCanvasLines(ctx, raw, Math.max(10, w - pad * 2));
        const totalTextH = lines.length * lhPx;

        let startY = y + pad;
        if (el.valign === 'middle') startY = y + (h - totalTextH) / 2;
        else if (el.valign === 'bottom') startY = y + h - pad - totalTextH;

        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();

        lines.forEach((line, idx) => {
          const ly = startY + idx * lhPx;
          let lx = x + pad;
          ctx.textAlign = 'left';
          if (el.align === 'center') { lx = x + w / 2; ctx.textAlign = 'center'; }
          else if (el.align === 'right') { lx = x + w - pad; ctx.textAlign = 'right'; }
          ctx.fillText(line, lx, ly);
        });
      }
      else if (el.type === 'split') {
        const fontPx = (el.fontSize || 7) * ptToPx;
        const fam = el.fontFamily === 'Times New Roman' ? '"Times New Roman", serif' : '"Segoe UI", Arial, sans-serif';
        ctx.font = `${el.italic ? 'italic ' : ''}${el.bold ? '700 ' : '400 '}${fontPx}px ${fam}`;
        ctx.fillStyle = el.color || '#000000';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillText(resolve(el.leftText), x, y + h / 2);
        ctx.textAlign = 'right';
        ctx.fillText(resolve(el.rightText), x + w, y + h / 2);
      }
      else if (el.type === 'table') {
        const rows = Math.max(1, el.rows || 2);
        const cols = Math.max(1, el.cols || 2);
        const cw = w / cols;
        const ch = h / rows;
        const fontPx = (el.fontSize || 7.5) * ptToPx;
        const fam = el.fontFamily === 'Times New Roman' ? '"Times New Roman", serif' : '"Segoe UI", Arial, sans-serif';
        ctx.strokeStyle = el.color || '#000000';
        ctx.lineWidth = (el.borderWidth || 0.3) * pxPerMm;
        ctx.fillStyle = el.color || '#000000';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const cx = x + c * cw;
            const cy = y + r * ch;
            ctx.strokeRect(cx, cy, cw, ch);
            ctx.font = `${(r === 0 && el.headerBold !== false) ? '700 ' : '400 '}${fontPx}px ${fam}`;
            const val = (el.cells && el.cells[r] && el.cells[r][c] != null) ? resolve(el.cells[r][c]) : '';
            ctx.fillText(val, cx + pxPerMm * 1, cy + ch / 2, cw - pxPerMm * 2);
          }
        }
      }
      else if (el.type === 'barcode') {
        const svg = global.DesignerCodes.renderBarcodeSVG(resolve(el.value || 'DTL-0001'), {
          format: el.format || 'CODE128',
          showText: el.showText !== false
        });
        const img = await loadImgAsync(svgToDataUrl(svg));
        if (img) ctx.drawImage(img, x, y, w, h);
      }
      else if (el.type === 'qr') {
        const svg = global.DesignerCodes.renderQrSVG(resolve(el.value || 'https://daitailoi.vn'), {
          ecLevel: el.ecLevel || 'M'
        });
        const img = await loadImgAsync(svgToDataUrl(svg));
        if (img) ctx.drawImage(img, x, y, w, h);
      }
      else if (el.type === 'icon') {
        const rawSvg = global.DesignerPresets.getIconSvg(el.iconId)
          .replace(/currentColor/g, el.color || '#000000');
        const svgFull = rawSvg.includes('xmlns=') ? rawSvg : rawSvg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
        const img = await loadImgAsync(svgToDataUrl(svgFull));
        if (img) ctx.drawImage(img, x, y, w, h);
      }
      else if (el.type === 'image' && (el.processedSrc || el.src)) {
        const img = await loadImgAsync(el.processedSrc || el.src);
        if (img) {
          if (el.fit === 'cover') {
            ctx.beginPath();
            ctx.rect(x, y, w, h);
            ctx.clip();
            const scale = Math.max(w / img.width, h / img.height);
            const dw = img.width * scale;
            const dh = img.height * scale;
            ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
          } else {
            const scale = Math.min(w / img.width, h / img.height);
            const dw = img.width * scale;
            const dh = img.height * scale;
            ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
          }
        }
      }

      ctx.restore();
    }

    ctx.restore();
    return canvas;
  }

  async function exportPNG() {
    const doc = global.DesignerState.doc;
    if (!doc) return;
    global.DesignerToast('Đang kết xuất ảnh PNG 300 DPI...');
    const canvas = await renderDocToCanvas(doc, 300);
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${safeFileName(doc.name)}-${doc.widthMm}x${doc.heightMm}mm-300dpi.png`;
    a.click();
    global.DesignerToast('Đã tải xuống ảnh PNG 300 DPI sắc nét!');
  }

  /* ========================================================================
     4. MODAL CẤU HÌNH IN & DÀN TRANG A4 / TEM ĐƠN (TUÂN THỦ QUY TẮC 10)
     ======================================================================== */
  function computeA4Layout(doc, cfg) {
    const margin = Math.max(0, Math.min(25, Number(cfg.a4MarginMm != null ? cfg.a4MarginMm : 8)));
    const gap = Math.max(0, Math.min(15, Number(cfg.a4GapMm != null ? cfg.a4GapMm : 3)));
    const usableW = 210 - margin * 2;
    const usableH = 297 - margin * 2;
    const maxCols = Math.max(1, Math.floor((usableW + gap) / (doc.widthMm + gap)));
    const maxRows = Math.max(1, Math.floor((usableH + gap) / (doc.heightMm + gap)));
    const cols = (cfg.a4Cols > 0) ? Math.min(maxCols, cfg.a4Cols) : maxCols;
    const rows = (cfg.a4Rows > 0) ? Math.min(maxRows, cfg.a4Rows) : maxRows;
    const perPage = Math.max(1, cols * rows);
    const copies = Math.max(1, parseInt(cfg.copies, 10) || 1);
    const pages = Math.ceil(copies / perPage);
    return { margin, gap, maxCols, maxRows, cols, rows, perPage, copies, pages };
  }

  function hasSequentialToken(doc) {
    const jsonStr = JSON.stringify(doc.elements || []);
    return /\{\{\s*(stt|tong_so)\s*\}\}/.test(jsonStr);
  }

  const DesignerIO = {
    printMode: 'a4', // 'a4' | 'single'
    rollMethod: 'server', // 'server' | 'browser'
    selectedRollPrinter: '',
    rollPrintersList: [],
    renderDocToCanvas,
    computeA4Layout,

    init() {
      const modal = document.getElementById('print-modal');
      if (!modal) return;

      document.getElementById('print-modal-close')?.addEventListener('click', () => this.closePrintModal());
      modal.addEventListener('click', e => {
        if (e.target === modal) this.closePrintModal();
      });

      modal.querySelectorAll('[data-pmode]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.printMode = btn.dataset.pmode;
          this.renderPrintModalBody();
        });
      });

      document.getElementById('btn-execute-print')?.addEventListener('click', () => {
        this.executePrint();
      });
    },

    async fetchRollPrinters() {
      try {
        const base = global.DesignerState.getApiBaseUrl();
        const res = await fetch(base + '/api/printers');
        if (!res.ok) return;
        const data = await res.json();
        this.rollPrintersList = Array.isArray(data.rollPrinters) ? data.rollPrinters : [];
        if (!this.selectedRollPrinter && this.rollPrintersList.length > 0) {
          const ready = this.rollPrintersList.find(p => p.ready) || this.rollPrintersList[0];
          this.selectedRollPrinter = ready.name;
        }
        if (document.getElementById('print-modal')?.classList.contains('open') && this.printMode === 'single') {
          this.renderPrintModalBody();
        }
      } catch (e) {}
    },

    openPrintModal() {
      const modal = document.getElementById('print-modal');
      if (!modal) return;
      modal.classList.add('open');
      this.fetchRollPrinters();
      this.renderPrintModalBody();
    },

    closePrintModal() {
      const modal = document.getElementById('print-modal');
      if (modal) modal.classList.remove('open');
    },

    renderPrintModalBody() {
      const state = global.DesignerState;
      const doc = state.doc;
      const cfg = doc.printConfig;
      const modal = document.getElementById('print-modal');
      if (!modal) return;

      modal.querySelectorAll('[data-pmode]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.pmode === this.printMode);
      });

      const body = document.getElementById('print-modal-body');
      const layout = computeA4Layout(doc, cfg);
      const execBtn = document.getElementById('btn-execute-print');

      if (this.printMode === 'a4') {
        if (execBtn) execBtn.textContent = `🖨 In ${layout.copies} tem (${layout.pages} tờ A4)`;
        body.innerHTML = `
          <div class="pm-grid">
            <div class="pm-controls">
              <div class="prop-field">
                <label>Tổng số tem cần in</label>
                <input type="number" id="pm-copies" class="prop-input" min="1" max="500" value="${layout.copies}">
                <div class="var-chips" style="margin-top:6px;">
                  ${[1, layout.perPage, layout.perPage * 2, 10, 20, 50].filter((v, i, a) => a.indexOf(v) === i).map(n =>
                    `<button type="button" class="var-chip" data-pm-copies="${n}">${n} tem</button>`
                  ).join('')}
                </div>
              </div>
              <div class="prop-grid-2" style="margin-top:10px;">
                <div class="prop-field">
                  <label>Số cột / tờ A4 (tối đa ${layout.maxCols})</label>
                  <input type="number" id="pm-cols" class="prop-input" min="1" max="${layout.maxCols}" value="${layout.cols}">
                </div>
                <div class="prop-field">
                  <label>Số hàng / tờ A4 (tối đa ${layout.maxRows})</label>
                  <input type="number" id="pm-rows" class="prop-input" min="1" max="${layout.maxRows}" value="${layout.rows}">
                </div>
                <div class="prop-field">
                  <label>Khoảng cách cắt (mm)</label>
                  <input type="number" id="pm-gap" class="prop-input" min="0" max="15" step="0.5" value="${layout.gap}">
                </div>
                <div class="prop-field">
                  <label>Lề giấy A4 (mm)</label>
                  <input type="number" id="pm-margin" class="prop-input" min="0" max="25" step="1" value="${layout.margin}">
                </div>
              </div>
              <label class="prop-check" style="margin-top:10px;">
                <input type="checkbox" id="pm-crop" ${cfg.cropMarks !== false ? 'checked' : ''}>
                <span>In đường viền nét đứt mảnh để cắt kéo</span>
              </label>
              <label class="prop-check" style="margin-top:6px;">
                <input type="checkbox" id="pm-num" ${cfg.autoNumbering !== false ? 'checked' : ''}>
                <span>Tự động nhảy số <code>{{stt}}</code> (1/${layout.copies} → ${layout.copies}/${layout.copies})</span>
              </label>
              <div class="pm-note">
                <b>Nguyên tắc in A4:</b> Bấm In sẽ mở hộp thoại Chrome tại chính máy tính anh/chị đang ngồi (Máy quản lý in Brother, máy kho in Canon).
              </div>
            </div>
            <div class="pm-preview-col">
              <div class="pm-preview-title">Sơ đồ tờ A4: ${layout.cols} cột × ${layout.rows} hàng = <b>${layout.perPage} tem/tờ</b></div>
              <div class="pm-a4-mini" id="pm-a4-mini"></div>
            </div>
          </div>
        `;

        // Vẽ sơ đồ minh họa tỷ lệ thật tờ A4 (210x297)
        const mini = document.getElementById('pm-a4-mini');
        if (mini) {
          const scale = 175 / 210; // rộng 175px đại diện 210mm
          mini.style.width = Math.round(210 * scale) + 'px';
          mini.style.height = Math.round(297 * scale) + 'px';
          mini.style.padding = (layout.margin * scale) + 'px';
          let cellsHtml = '';
          const showCount = Math.min(layout.perPage, layout.copies);
          for (let i = 0; i < showCount; i++) {
            cellsHtml += `<div class="pm-mini-cell" style="width:${doc.widthMm * scale}px;height:${doc.heightMm * scale}px;">${i + 1}</div>`;
          }
          mini.innerHTML = `<div class="pm-mini-grid" style="grid-template-columns:repeat(${layout.cols}, ${doc.widthMm * scale}px);gap:${layout.gap * scale}px;">${cellsHtml}</div>`;
        }

        // Bind events
        const syncAndRedraw = () => {
          cfg.copies = Math.max(1, parseInt(document.getElementById('pm-copies').value, 10) || 1);
          cfg.a4Cols = Math.max(1, parseInt(document.getElementById('pm-cols').value, 10) || 1);
          cfg.a4Rows = Math.max(1, parseInt(document.getElementById('pm-rows').value, 10) || 1);
          cfg.a4GapMm = Math.max(0, Number(document.getElementById('pm-gap').value) || 0);
          cfg.a4MarginMm = Math.max(0, Number(document.getElementById('pm-margin').value) || 0);
          cfg.cropMarks = document.getElementById('pm-crop').checked;
          cfg.autoNumbering = document.getElementById('pm-num').checked;
          this.renderPrintModalBody();
        };
        ['pm-copies', 'pm-cols', 'pm-rows', 'pm-gap', 'pm-margin', 'pm-crop', 'pm-num'].forEach(id => {
          document.getElementById(id)?.addEventListener('change', syncAndRedraw);
        });
        body.querySelectorAll('[data-pm-copies]').forEach(chip => {
          chip.addEventListener('click', () => {
            cfg.copies = parseInt(chip.dataset.pmCopies, 10);
            this.renderPrintModalBody();
          });
        });
      } else {
        // Chế độ in tem cuộn / tem đơn kích thước vật lý
        const copies = Math.max(1, parseInt(cfg.copies, 10) || 1);
        const exceedsRollLimit = doc.widthMm > 80 || doc.heightMm > 80;
        const canServerRoll = !exceedsRollLimit && (global.DesignerState.serverAvailable || this.rollPrintersList.length > 0);
        if (execBtn) {
          execBtn.disabled = (this.rollMethod === 'server' && canServerRoll && exceedsRollLimit);
          execBtn.textContent = (this.rollMethod === 'server' && canServerRoll)
            ? `🏷 Gửi in ${copies} tem ra máy tem (${doc.widthMm}×${doc.heightMm}mm)`
            : `🏷 In ${copies} tem (${doc.widthMm}×${doc.heightMm}mm)`;
        }
        const printerOpts = this.rollPrintersList.length
          ? this.rollPrintersList.map(p =>
              `<option value="${p.name}" ${this.selectedRollPrinter === p.name ? 'selected' : ''}>${p.name} (${p.ready ? 'Sẵn sàng' : 'Offline'})</option>`
            ).join('')
          : '<option value="">Tự chọn máy in tem sẵn sàng trên trạm in</option>';
        body.innerHTML = `
          <div class="pm-single-wrap">
            ${exceedsRollLimit ? `
              <div class="pm-note" style="margin:0 0 12px;border:1px solid var(--danger);color:var(--danger);background:var(--danger-soft);">
                <b>Cảnh báo vượt khổ máy in tem:</b> Máy in tem cuộn chỉ hỗ trợ kích thước tối đa <b>80mm</b>. Khổ hiện tại (<b>${doc.widthMm}×${doc.heightMm}mm</b>) vượt quá giới hạn máy in tem — vui lòng chuyển sang tab <b>In giấy A4</b> hoặc thu kích thước tem về ≤ 80mm.
              </div>
            ` : ''}
            <div class="prop-field">
              <label>Số lượng tem cuộn cần in (Khổ ${doc.widthMm} × ${doc.heightMm} mm)</label>
              <input type="number" id="pm-copies" class="prop-input" min="1" max="500" value="${copies}">
              <div class="var-chips" style="margin-top:6px;">
                ${[1, 5, 10, 20, 50, 100].map(n =>
                  `<button type="button" class="var-chip" data-pm-copies="${n}">${n} tem</button>`
                ).join('')}
              </div>
            </div>
            ${!exceedsRollLimit ? `
              <div class="prop-field" style="margin-top:12px;">
                <label>Cách xuất lệnh in tem cuộn</label>
                <select id="pm-roll-method" class="prop-input">
                  <option value="server" ${this.rollMethod === 'server' ? 'selected' : ''}>Gửi trực tiếp tới máy in tem qua Trạm in LAN (Khuyên dùng)</option>
                  <option value="browser" ${this.rollMethod === 'browser' ? 'selected' : ''}>Mở hộp thoại in trình duyệt (Chrome)</option>
                </select>
              </div>
              ${this.rollMethod === 'server' ? `
                <div class="prop-field" style="margin-top:8px;">
                  <label>Chọn máy in tem cuộn (Xprinter / iPOS / KPOS)</label>
                  <select id="pm-roll-printer" class="prop-input">${printerOpts}</select>
                </div>
              ` : ''}
            ` : ''}
            <label class="prop-check" style="margin-top:12px;">
              <input type="checkbox" id="pm-num" ${cfg.autoNumbering !== false ? 'checked' : ''}>
              <span>Tự động nhảy số thứ tự <code>{{stt}}</code> trên từng con tem</span>
            </label>
            <div class="pm-note" style="margin-top:12px;">
              <b>Lưu ý khổ giấy cuộn:</b> Hệ thống xuất đúng khổ <b>${doc.widthMm}×${doc.heightMm}mm</b> (lề 0mm). Hãy chắc chắn máy in đang lắp cuộn giấy khớp kích thước tương ứng.
            </div>
          </div>
        `;
        document.getElementById('pm-copies')?.addEventListener('change', e => {
          cfg.copies = Math.max(1, parseInt(e.target.value, 10) || 1);
          this.renderPrintModalBody();
        });
        document.getElementById('pm-roll-method')?.addEventListener('change', e => {
          this.rollMethod = e.target.value;
          this.renderPrintModalBody();
        });
        document.getElementById('pm-roll-printer')?.addEventListener('change', e => {
          this.selectedRollPrinter = e.target.value;
        });
        document.getElementById('pm-num')?.addEventListener('change', e => {
          cfg.autoNumbering = e.target.checked;
        });
        body.querySelectorAll('[data-pm-copies]').forEach(chip => {
          chip.addEventListener('click', () => {
            cfg.copies = parseInt(chip.dataset.pmCopies, 10);
            this.renderPrintModalBody();
          });
        });
      }
    },

    async executeServerRollPrint(doc, copies) {
      if (doc.widthMm > 80 || doc.heightMm > 80) {
        global.DesignerToast('Máy in tem cuộn chỉ hỗ trợ tối đa 80mm!', 'error');
        return;
      }
      const cfg = doc.printConfig || {};
      const needSeq = (cfg.autoNumbering !== false) && hasSequentialToken(doc) && copies > 1;
      const execBtn = document.getElementById('btn-execute-print');
      const oldTxt = execBtn ? execBtn.textContent : '';
      if (execBtn) {
        execBtn.disabled = true;
        execBtn.textContent = '⏳ Đang gửi lệnh in tới trạm in...';
      }
      try {
        const imagesBase64 = [];
        if (needSeq) {
          const total = Math.min(copies, 100);
          for (let i = 1; i <= total; i++) {
            const c = await renderDocToCanvas(doc, 300, { seqIndex: i, seqTotal: total });
            imagesBase64.push(c.toDataURL('image/png'));
          }
        } else {
          const c = await renderDocToCanvas(doc, 300, { seqIndex: 1, seqTotal: copies });
          imagesBase64.push(c.toDataURL('image/png'));
        }
        const base = global.DesignerState.getApiBaseUrl();
        const res = await fetch(base + '/api/print-custom-label', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            templateName: doc.name,
            widthMm: doc.widthMm,
            heightMm: doc.heightMm,
            copies: needSeq ? 1 : copies,
            printerType: 'roll',
            printerName: this.selectedRollPrinter || '',
            imagesBase64,
            showNumbering: false
          })
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error((data && data.error) || 'Không gửi được lệnh in');
        }
        this.closePrintModal();
        global.DesignerToast(data.message || 'Đã gửi lệnh in tem cuộn thành công!');
      } catch (err) {
        global.DesignerToast('Lỗi in qua máy chủ: ' + err.message, 'error');
      } finally {
        if (execBtn) {
          execBtn.disabled = false;
          execBtn.textContent = oldTxt;
        }
      }
    },

    executePrint() {
      const doc = global.DesignerState.doc;
      const cfg = doc.printConfig;
      if (this.printMode === 'single' && this.rollMethod === 'server' && doc.widthMm <= 80 && doc.heightMm <= 80) {
        const copies = Math.max(1, parseInt(cfg.copies, 10) || 1);
        this.executeServerRollPrint(doc, copies);
        return;
      }
      const printRoot = document.getElementById('print-output-root');
      const dynStyle = document.getElementById('designer-print-page-style');
      if (!printRoot || !dynStyle) return;

      printRoot.innerHTML = '';

      if (this.printMode === 'a4') {
        const layout = computeA4Layout(doc, cfg);
        dynStyle.textContent = `@page { size: A4 portrait; margin: 0; }`;

        let seq = 1;
        for (let p = 0; p < layout.pages; p++) {
          const page = document.createElement('div');
          page.className = 'print-a4-page';
          page.style.padding = layout.margin + 'mm';

          const grid = document.createElement('div');
          grid.className = 'print-a4-grid';
          grid.style.gridTemplateColumns = `repeat(${layout.cols}, ${doc.widthMm}mm)`;
          grid.style.gap = layout.gap + 'mm';

          const countOnPage = Math.min(layout.perPage, layout.copies - p * layout.perPage);
          for (let i = 0; i < countOnPage; i++) {
            const cell = document.createElement('div');
            cell.className = 'print-a4-cell' + (cfg.cropMarks !== false ? ' has-crop' : '');
            cell.style.width = doc.widthMm + 'mm';
            cell.style.height = doc.heightMm + 'mm';
            const sheet = global.DesignerCanvas.buildLabelSheetDOM(doc, {
              forceInterpolate: true,
              seqIndex: cfg.autoNumbering !== false ? seq : 1,
              seqTotal: layout.copies
            });
            cell.appendChild(sheet);
            grid.appendChild(cell);
            seq++;
          }
          page.appendChild(grid);
          printRoot.appendChild(page);
        }
      } else {
        const copies = Math.max(1, parseInt(cfg.copies, 10) || 1);
        dynStyle.textContent = `@page { size: ${doc.widthMm}mm ${doc.heightMm}mm; margin: 0; }`;
        for (let i = 1; i <= copies; i++) {
          const page = document.createElement('div');
          page.className = 'print-roll-page';
          page.style.width = doc.widthMm + 'mm';
          page.style.height = doc.heightMm + 'mm';
          const sheet = global.DesignerCanvas.buildLabelSheetDOM(doc, {
            forceInterpolate: true,
            seqIndex: cfg.autoNumbering !== false ? i : 1,
            seqTotal: copies
          });
          page.appendChild(sheet);
          printRoot.appendChild(page);
        }
      }

      this.closePrintModal();
      setTimeout(() => { window.print(); }, 60);
    },

    exportJSON,
    importJSONFile,
    exportPNG
  };

  global.DesignerIO = DesignerIO;
})(window);
