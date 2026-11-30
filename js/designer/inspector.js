/* ==========================================================================
   inspector.js — Quản lý 2 cột điều khiển trái & phải:
   - Cột trái: Tab Thêm thẻ (kéo thả kiểu Canva), Tab Mẫu tem (mẫu khởi tạo
     sửa/lưu/khôi phục gốc + mẫu tự tạo), Tab Lớp (Layers Z-index, Khóa, Ẩn)
   - Cột phải: Bảng thuộc tính thông minh (Cài đặt trang tem / Phần tử chọn /
     Nhóm nhiều phần tử) + Bộ lọc đen-trắng cho ảnh + Biến động {{...}}
   ========================================================================== */

(function (global) {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ========================================================================
     XỬ LÝ ẢNH ĐEN TRẮNG (MONOCHROME THRESHOLD) CHO MÁY IN NHIỆT / LASER
     ======================================================================== */
  function processImageMonochrome(srcDataUrl, monochrome, threshold, callback) {
    if (!srcDataUrl) { callback(''); return; }
    if (!monochrome) { callback(srcDataUrl); return; }
    const img = new Image();
    img.onload = function () {
      const maxDim = 600;
      const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * ratio));
      const h = Math.max(1, Math.round(img.height * ratio));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const idata = ctx.getImageData(0, 0, w, h);
      const data = idata.data;
      const thr = Number(threshold != null ? threshold : 140);
      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        const v = lum >= thr ? 255 : 0;
        data[i] = data[i + 1] = data[i + 2] = v;
        data[i + 3] = 255;
      }
      ctx.putImageData(idata, 0, 0);
      callback(c.toDataURL('image/png'));
    };
    img.onerror = function () { callback(srcDataUrl); };
    img.src = srcDataUrl;
  }

  const DesignerInspector = {
    activeLeftTab: 'elements',
    templateSearch: '',

    init() {
      this.renderToolbox();
      this.bindLeftTabs();
      this.bindTopBar();

      global.DesignerState.subscribe((reason) => {
        this.syncTopBar();
        if (reason !== 'live-update') {
          this.renderTemplatesList();
          this.renderLayersList();
          this.renderRightInspector();
        } else {
          this.syncLiveGeometryInputs();
        }
      });
    },

    /* ======================================================================
       1. TOP BAR CONTROLS (TÊN MẪU, KHỔ TEM, UNDO/REDO, ZOOM, GRID/SNAP)
       ====================================================================== */
    bindTopBar() {
      const state = global.DesignerState;
      const nameInput = document.getElementById('doc-name-input');
      if (nameInput) {
        nameInput.addEventListener('change', () => {
          const val = nameInput.value.trim() || 'Mẫu tem chưa đặt tên';
          state.updateDocProps({ name: val });
        });
      }

      // Danh sách preset kích thước ở topbar
      const sizeSel = document.getElementById('topbar-size-select');
      if (sizeSel) {
        let optsHtml = '<option value="custom">Tùy chỉnh (mm)...</option>';
        global.DesignerPresets.SIZE_GROUPS.forEach(g => {
          optsHtml += `<optgroup label="${esc(g.group)}">`;
          g.items.forEach(item => {
            optsHtml += `<option value="${esc(item.id)}">${esc(item.name)} — ${esc(item.desc)}</option>`;
          });
          optsHtml += '</optgroup>';
        });
        sizeSel.innerHTML = optsHtml;
        sizeSel.addEventListener('change', () => {
          const val = sizeSel.value;
          if (val === 'custom') {
            state.select([], false);
            return;
          }
          for (const g of global.DesignerPresets.SIZE_GROUPS) {
            const found = g.items.find(i => i.id === val);
            if (found) {
              state.updateDocProps({
                widthMm: found.w,
                heightMm: found.h,
                cornerRadiusMm: found.corner != null ? found.corner : 1.5,
                shape: found.shape || 'rect'
              });
              global.DesignerCanvas.fitToViewport();
              break;
            }
          }
        });
      }

      const bindClick = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('click', fn);
      };

      bindClick('btn-undo', () => state.undo());
      bindClick('btn-redo', () => state.redo());
      bindClick('btn-zoom-out', () => global.DesignerCanvas.setZoom(state.zoom - 0.25));
      bindClick('btn-zoom-in', () => global.DesignerCanvas.setZoom(state.zoom + 0.25));
      bindClick('btn-zoom-fit', () => global.DesignerCanvas.fitToViewport());

      bindClick('btn-toggle-grid', () => {
        state.showGrid = !state.showGrid;
        state.emit('view-toggle');
      });
      bindClick('btn-toggle-snap', () => {
        state.snapEnabled = !state.snapEnabled;
        state.emit('view-toggle');
      });
      bindClick('btn-toggle-safe', () => {
        state.showSafeMargin = !state.showSafeMargin;
        state.emit('view-toggle');
      });
      bindClick('btn-toggle-vars', () => {
        state.previewVariables = !state.previewVariables;
        state.emit('view-toggle');
      });

      bindClick('btn-save-tpl', () => {
        if (state.saveCurrent() && global.DesignerToast) {
          global.DesignerToast('Đã lưu & đồng bộ mẫu "' + state.doc.name + '"');
        }
      });
      bindClick('btn-save-as-tpl', () => {
        document.getElementById('tb-more-dropdown')?.classList.remove('open');
        const newName = prompt('Nhập tên cho bản mẫu mới:', state.doc.name + ' (Bản mới)');
        if (newName && newName.trim()) {
          state.saveAsNew(newName.trim());
          if (global.DesignerToast) global.DesignerToast('Đã tạo bản mẫu mới "' + newName.trim() + '"');
        }
      });
      bindClick('btn-publish-index', () => {
        const nextEnabled = !(state.doc && state.doc.indexConfig && state.doc.indexConfig.enabled);
        state.publishToIndex(nextEnabled);
        this.renderRightInspector();
        if (global.DesignerToast) {
          global.DesignerToast(nextEnabled
            ? 'Đã xuất bản "' + state.doc.name + '" lên Trang In cho nhân viên!'
            : 'Đã gỡ "' + state.doc.name + '" khỏi Trang In nhanh.');
        }
      });
      bindClick('btn-export-png', () => {
        document.getElementById('tb-more-dropdown')?.classList.remove('open');
        if (global.DesignerIO) global.DesignerIO.exportPNG();
      });
      const moreBtn = document.getElementById('btn-more-menu');
      const moreDrop = document.getElementById('tb-more-dropdown');
      if (moreBtn && moreDrop) {
        moreBtn.addEventListener('click', e => {
          e.stopPropagation();
          const open = moreDrop.classList.toggle('open');
          moreBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
        document.addEventListener('click', e => {
          if (!e.target.closest('.tb-more-wrap')) {
            moreDrop.classList.remove('open');
            moreBtn.setAttribute('aria-expanded', 'false');
          }
        });
      }
      bindClick('btn-open-print', () => {
        if (global.DesignerIO) global.DesignerIO.openPrintModal();
      });
    },

    syncTopBar() {
      const state = global.DesignerState;
      const doc = state.doc;
      if (!doc) return;

      const nameInput = document.getElementById('doc-name-input');
      if (nameInput && document.activeElement !== nameInput) {
        nameInput.value = doc.name;
      }

      const dirtyDot = document.getElementById('doc-dirty-dot');
      if (dirtyDot) {
        dirtyDot.style.display = state.isDirty ? 'inline-block' : 'none';
      }

      // Khớp preset kích thước
      const sizeSel = document.getElementById('topbar-size-select');
      if (sizeSel) {
        let matched = 'custom';
        for (const g of global.DesignerPresets.SIZE_GROUPS) {
          const found = g.items.find(i =>
            i.w === doc.widthMm && i.h === doc.heightMm && (i.shape || 'rect') === doc.shape
          );
          if (found) { matched = found.id; break; }
        }
        sizeSel.value = matched;
      }

      const btnUndo = document.getElementById('btn-undo');
      const btnRedo = document.getElementById('btn-redo');
      if (btnUndo) btnUndo.disabled = !state.canUndo();
      if (btnRedo) btnRedo.disabled = !state.canRedo();

      const setActive = (id, flag) => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('is-active', !!flag);
      };
      setActive('btn-toggle-grid', state.showGrid);
      setActive('btn-toggle-snap', state.snapEnabled);
      setActive('btn-toggle-safe', state.showSafeMargin);
      setActive('btn-toggle-vars', state.previewVariables);

      const syncBadge = document.getElementById('lan-sync-badge');
      if (syncBadge) {
        const st = state.syncStatus;
        syncBadge.className = 'lan-sync-badge is-' + st;
        syncBadge.textContent = st === 'synced'
          ? '🟢 LAN'
          : (st === 'syncing' ? '⏳ LAN...' : (st === 'error' ? '⚠ Lỗi LAN' : '⚪ Cục bộ'));
      }

      const pubBtn = document.getElementById('btn-publish-index');
      if (pubBtn) {
        const isPub = !!(doc.indexConfig && doc.indexConfig.enabled);
        pubBtn.classList.toggle('is-active', isPub);
        pubBtn.textContent = isPub ? '✓ Ở Trang In' : 'Xuất bản';
      }
    },

    /* ======================================================================
       2. CỘT TRÁI: TABS [THÊM THẺ] | [MẪU TEM] | [LỚP]
       ====================================================================== */
    bindLeftTabs() {
      const tabBtns = document.querySelectorAll('[data-left-tab]');
      tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          this.activeLeftTab = btn.dataset.leftTab;
          tabBtns.forEach(b => b.classList.toggle('active', b === btn));
          document.querySelectorAll('.left-tab-pane').forEach(p => {
            p.classList.toggle('active', p.id === 'pane-' + this.activeLeftTab);
          });
        });
      });

      const searchEl = document.getElementById('tpl-search-input');
      if (searchEl) {
        searchEl.addEventListener('input', () => {
          this.templateSearch = searchEl.value.trim().toLowerCase();
          this.renderTemplatesList();
        });
      }

      const newBlankBtn = document.getElementById('btn-new-blank');
      if (newBlankBtn) {
        newBlankBtn.addEventListener('click', () => {
          const state = global.DesignerState;
          const blank = state.utils.normalizeDocument({
            name: 'Mẫu tem mới ' + new Date().toLocaleDateString('vi-VN'),
            widthMm: state.doc.widthMm,
            heightMm: state.doc.heightMm,
            elements: []
          });
          state.loadDocument(blank, { resetHistory: true });
          state.saveCurrent();
          if (global.DesignerToast) global.DesignerToast('Đã tạo mẫu trắng mới');
        });
      }

      const btnImportJson = document.getElementById('btn-import-json');
      const fileImportJson = document.getElementById('file-import-json');
      if (btnImportJson && fileImportJson) {
        btnImportJson.addEventListener('click', () => fileImportJson.click());
        fileImportJson.addEventListener('change', () => {
          if (fileImportJson.files[0] && global.DesignerIO) {
            global.DesignerIO.importJSONFile(fileImportJson.files[0]);
            fileImportJson.value = '';
          }
        });
      }

      const btnExportJson = document.getElementById('btn-export-json');
      if (btnExportJson) {
        btnExportJson.addEventListener('click', () => {
          if (global.DesignerIO) global.DesignerIO.exportJSON();
        });
      }
    },

    renderToolbox() {
      const grid = document.getElementById('toolbox-grid');
      if (grid) {
        grid.innerHTML = '';
        global.DesignerPresets.TOOLBOX_ITEMS.forEach(item => {
          const card = document.createElement('div');
          card.className = 'tool-card';
          card.draggable = true;
          card.title = 'Kéo thả vào trang tem hoặc bấm để thêm ngay';
          card.innerHTML = `
            <span class="tool-card-ico">${esc(item.icon)}</span>
            <span class="tool-card-name">${esc(item.label)}</span>
            <span class="tool-card-desc">${esc(item.desc)}</span>
          `;
          card.addEventListener('dragstart', e => {
            e.dataTransfer.setData('application/x-dtl-tool', item.type);
            e.dataTransfer.effectAllowed = 'copy';
            card.classList.add('is-dragging');
          });
          card.addEventListener('dragend', () => card.classList.remove('is-dragging'));
          card.addEventListener('click', () => {
            global.DesignerState.createElement(item.type);
          });
          grid.appendChild(card);
        });
      }

      // Kho biểu tượng kéo thả nhanh
      const iconGrid = document.getElementById('toolbox-icons-grid');
      if (iconGrid) {
        iconGrid.innerHTML = '';
        global.DesignerPresets.ICONS.forEach(ic => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'tool-icon-btn';
          btn.draggable = true;
          btn.title = ic.name + ' (Kéo thả hoặc bấm để thêm)';
          btn.innerHTML = ic.svg + `<span>${esc(ic.name)}</span>`;
          btn.addEventListener('dragstart', e => {
            e.dataTransfer.setData('application/x-dtl-icon', ic.id);
            e.dataTransfer.effectAllowed = 'copy';
          });
          btn.addEventListener('click', () => {
            global.DesignerState.createElement('icon', null, { iconId: ic.id, name: ic.name });
          });
          iconGrid.appendChild(btn);
        });
      }
    },

    renderTemplatesList() {
      const container = document.getElementById('templates-list');
      if (!container) return;
      const state = global.DesignerState;
      const all = state.getAllTemplates();
      const q = this.templateSearch;

      const filtered = all.filter(t => {
        if (!q) return true;
        return (t.name + ' ' + t.category + ' ' + t.widthMm + 'x' + t.heightMm).toLowerCase().includes(q);
      });

      const starters = filtered.filter(t => t.isStarter);
      const customs = filtered.filter(t => !t.isStarter);

      const renderCard = (tpl) => {
        const isCurrent = state.doc && state.doc.id === tpl.id;
        const badgeHtml = tpl.isStarter
          ? (tpl.isModifiedStarter
              ? '<span class="tpl-badge is-modified">Đã chỉnh sửa</span>'
              : '<span class="tpl-badge">Mẫu khởi tạo</span>')
          : '<span class="tpl-badge is-custom">Mẫu tự tạo</span>';
        const pubBadgeHtml = (tpl.indexConfig && tpl.indexConfig.enabled)
          ? '<span class="tpl-badge is-published">Trang In</span>'
          : '';

        const restoreBtn = tpl.isModifiedStarter
          ? `<button type="button" class="tpl-mini-btn" data-tact="restore" data-tid="${esc(tpl.id)}" title="Khôi phục về mẫu khởi tạo ban đầu">↺ Gốc</button>`
          : '';
        const deleteBtn = !tpl.isStarter
          ? `<button type="button" class="tpl-mini-btn is-danger" data-tact="delete" data-tid="${esc(tpl.id)}" title="Xóa mẫu này">✕</button>`
          : '';

        return `
          <div class="tpl-card ${isCurrent ? 'active' : ''}" data-open-tid="${esc(tpl.id)}">
            <div class="tpl-card-head">
              <strong class="tpl-card-name">${esc(tpl.name)}</strong>
              <span style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">${pubBadgeHtml}${badgeHtml}</span>
            </div>
            <div class="tpl-card-meta">
              <span>${tpl.widthMm} × ${tpl.heightMm} mm</span>
              <span>•</span>
              <span>${(tpl.elements || []).length} thành phần</span>
            </div>
            <div class="tpl-card-actions">
              <button type="button" class="tpl-mini-btn" data-tact="open" data-tid="${esc(tpl.id)}">${isCurrent ? 'Đang mở' : 'Mở thiết kế'}</button>
              <button type="button" class="tpl-mini-btn" data-tact="dup" data-tid="${esc(tpl.id)}" title="Nhân bản mẫu này">Sao chép</button>
              ${restoreBtn}
              ${deleteBtn}
            </div>
          </div>
        `;
      };

      let html = '';
      if (customs.length) {
        html += `<div class="tpl-section-title">Mẫu của bạn (${customs.length})</div>`;
        html += customs.map(renderCard).join('');
      }
      if (starters.length) {
        html += `<div class="tpl-section-title">Mẫu khởi tạo (Chỉnh sửa & lưu tự do)</div>`;
        html += starters.map(renderCard).join('');
      }
      if (!html) {
        html = '<div class="empty-hint">Không tìm thấy mẫu tem phù hợp.</div>';
      }
      container.innerHTML = html;

      container.querySelectorAll('[data-tact]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          const act = btn.dataset.tact;
          const tid = btn.dataset.tid;
          const target = all.find(t => t.id === tid);
          if (!target) return;

          if (act === 'open') {
            if (state.isDirty && !confirm('Mẫu hiện tại chưa lưu thay đổi. Mở mẫu khác?')) return;
            state.loadDocument(target, { resetHistory: true, silentDirty: true });
          } else if (act === 'dup') {
            state.loadDocument(target, { resetHistory: true, silentDirty: true });
            state.saveAsNew(target.name + ' (Bản sao)');
            if (global.DesignerToast) global.DesignerToast('Đã tạo bản sao mẫu');
          } else if (act === 'restore') {
            if (confirm('Khôi phục "' + target.name + '" về bố cục khởi tạo ban đầu?')) {
              state.restoreStarter(tid);
              if (global.DesignerToast) global.DesignerToast('Đã khôi phục mẫu gốc');
            }
          } else if (act === 'delete') {
            if (confirm('Xóa vĩnh viễn mẫu "' + target.name + '"?')) {
              state.deleteTemplate(tid);
              if (global.DesignerToast) global.DesignerToast('Đã xóa mẫu');
            }
          }
        });
      });

      container.querySelectorAll('.tpl-card').forEach(card => {
        card.addEventListener('click', () => {
          const tid = card.dataset.openTid;
          if (state.doc && state.doc.id === tid) return;
          const target = all.find(t => t.id === tid);
          if (!target) return;
          if (state.isDirty && !confirm('Mẫu hiện tại chưa lưu thay đổi. Mở mẫu khác?')) return;
          state.loadDocument(target, { resetHistory: true, silentDirty: true });
        });
      });
    },

    renderLayersList() {
      const container = document.getElementById('layers-list');
      if (!container) return;
      const state = global.DesignerState;
      const els = (state.doc && state.doc.elements) || [];

      if (!els.length) {
        container.innerHTML = '<div class="empty-hint">Chưa có thành phần nào trên tem.<br>Hãy kéo thẻ từ tab <b>Thêm thẻ</b> thả vào khung trắng.</div>';
        return;
      }

      // Hiển thị từ lớp trên cùng xuống dưới cùng
      const reversed = els.slice().reverse();
      container.innerHTML = reversed.map(el => {
        const isSel = state.selectedIds.includes(el.id);
        const typeLabel = {
          text: 'T', split: '⇄', line: '─', rect: '▢', circle: '◯',
          table: '▦', barcode: '║║', qr: '⊞', icon: '★', image: '🖼'
        }[el.type] || '•';
        return `
          <div class="layer-row ${isSel ? 'active' : ''} ${el.visible === false ? 'is-hidden' : ''}" data-lid="${esc(el.id)}">
            <span class="layer-type-badge">${typeLabel}</span>
            <span class="layer-name" title="${esc(el.name)}">${esc(el.name)}</span>
            <div class="layer-acts">
              <button type="button" class="layer-btn" data-lact="up" data-lid="${esc(el.id)}" title="Đưa lên 1 lớp">↑</button>
              <button type="button" class="layer-btn" data-lact="down" data-lid="${esc(el.id)}" title="Đưa xuống 1 lớp">↓</button>
              <button type="button" class="layer-btn ${el.locked ? 'is-on' : ''}" data-lact="lock" data-lid="${esc(el.id)}" title="${el.locked ? 'Mở khóa' : 'Khóa vị trí'}">${el.locked ? '🔒' : '🔓'}</button>
              <button type="button" class="layer-btn ${el.visible === false ? 'is-on' : ''}" data-lact="vis" data-lid="${esc(el.id)}" title="${el.visible === false ? 'Hiện lại' : 'Ẩn tạm'}">${el.visible === false ? '🚫' : '👁'}</button>
            </div>
          </div>
        `;
      }).join('');

      container.querySelectorAll('.layer-row').forEach(row => {
        row.addEventListener('click', e => {
          if (e.target.closest('[data-lact]')) return;
          state.select(row.dataset.lid, e.shiftKey);
        });
      });

      container.querySelectorAll('[data-lact]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          const act = btn.dataset.lact;
          const id = btn.dataset.lid;
          const el = state.getElementById(id);
          if (!el) return;
          if (act === 'up') state.reorderLayer(id, 'forward');
          else if (act === 'down') state.reorderLayer(id, 'backward');
          else if (act === 'lock') state.updateElement(id, { locked: !el.locked });
          else if (act === 'vis') state.updateElement(id, { visible: el.visible === false ? true : false });
        });
      });
    },

    /* ======================================================================
       3. CỘT PHẢI: BẢNG THUỘC TÍNH THÔNG MINH (INSPECTOR)
       ====================================================================== */
    syncLiveGeometryInputs() {
      const sel = global.DesignerState.getSelectedElements();
      if (sel.length !== 1) return;
      const el = sel[0];
      const setVal = (id, v) => {
        const inp = document.getElementById(id);
        if (inp && document.activeElement !== inp) inp.value = v;
      };
      setVal('prop-x', el.x);
      setVal('prop-y', el.y);
      setVal('prop-w', el.w);
      setVal('prop-h', el.h);
      setVal('prop-rot', el.rotation || 0);
    },

    renderRightInspector() {
      const container = document.getElementById('inspector-body');
      if (!container) return;
      const state = global.DesignerState;
      const sel = state.getSelectedElements();

      if (sel.length === 0) {
        this.renderDocumentInspector(container);
      } else if (sel.length === 1) {
        this.renderElementInspector(container, sel[0]);
      } else {
        this.renderMultiInspector(container, sel);
      }
    },

    renderDocumentInspector(container) {
      const state = global.DesignerState;
      const doc = state.doc;
      const varKeys = state.extractVariableKeys();
      const allVarKeys = Array.from(new Set([...varKeys, ...Object.keys(doc.variables || {})]));

      const varRows = allVarKeys.length
        ? allVarKeys.map(k => `
            <div class="prop-row">
              <label class="prop-lbl"><code>{{${esc(k)}}}</code></label>
              <input type="text" class="prop-input" data-var-key="${esc(k)}" value="${esc(doc.variables[k] || '')}" placeholder="Nhập giá trị mẫu...">
            </div>
          `).join('')
        : '<div class="prop-hint">Chèn cú pháp <code>{{ten_bien}}</code> vào văn bản, mã vạch hoặc QR để tạo trường điền nhanh khi in. Dùng <code>{{stt}}</code> và <code>{{tong_so}}</code> để tự nhảy số (VD: 1/10).</div>';

      container.innerHTML = `
        <div class="insp-section">
          <div class="insp-title">Kích thước & Hình dáng tem</div>
          <div class="prop-grid-2">
            <div class="prop-field">
              <label>Rộng (mm)</label>
              <input type="number" id="doc-w" class="prop-input" min="15" max="297" step="0.5" value="${doc.widthMm}">
            </div>
            <div class="prop-field">
              <label>Cao (mm)</label>
              <input type="number" id="doc-h" class="prop-input" min="10" max="297" step="0.5" value="${doc.heightMm}">
            </div>
          </div>
          <div class="prop-actions-row">
            <button type="button" class="insp-btn" id="btn-swap-wh">⇄ Đảo chiều Ngang / Dọc</button>
          </div>
          ${(doc.widthMm > 80 || doc.heightMm > 80) ? `
            <div class="pm-note" style="margin:6px 0 8px;border:1px solid var(--danger);color:var(--danger);background:var(--danger-soft);">
              <b>Giới hạn máy in tem cuộn:</b> Máy in tem chỉ hỗ trợ tối đa <b>80mm</b>. Mẫu ${doc.widthMm}×${doc.heightMm}mm này chỉ dùng để dàn trang in giấy <b>A4</b> (Canon / Brother).
            </div>
          ` : ''}
          <div class="prop-grid-2">
            <div class="prop-field">
              <label>Kiểu bế tem</label>
              <select id="doc-shape" class="prop-input">
                <option value="rect" ${doc.shape === 'rect' ? 'selected' : ''}>Chữ nhật</option>
                <option value="circle" ${doc.shape === 'circle' ? 'selected' : ''}>Hình tròn (nắp)</option>
              </select>
            </div>
            <div class="prop-field">
              <label>Bo góc (mm)</label>
              <input type="number" id="doc-corner" class="prop-input" min="0" max="50" step="0.5" value="${doc.cornerRadiusMm || 0}" ${doc.shape === 'circle' ? 'disabled' : ''}>
            </div>
          </div>
          <div class="prop-grid-2">
            <div class="prop-field">
              <label>Lề an toàn (mm)</label>
              <input type="number" id="doc-safe" class="prop-input" min="0" max="15" step="0.5" value="${doc.safeMarginMm != null ? doc.safeMarginMm : 1.5}">
            </div>
            <div class="prop-field">
              <label>Lưới căn (mm)</label>
              <select id="doc-grid-step" class="prop-input">
                <option value="0.5" ${state.gridStepMm === 0.5 ? 'selected' : ''}>0.5 mm</option>
                <option value="1" ${state.gridStepMm === 1 ? 'selected' : ''}>1 mm</option>
                <option value="2" ${state.gridStepMm === 2 ? 'selected' : ''}>2 mm</option>
                <option value="5" ${state.gridStepMm === 5 ? 'selected' : ''}>5 mm</option>
              </select>
            </div>
          </div>
        </div>

        <div class="insp-section">
          <div class="insp-title">Biến dữ liệu động (Điền nhanh khi in)</div>
          ${varRows}
        </div>

        <div class="insp-section">
          <div class="insp-title">Cấu hình xuất bản Trang In (index.html)</div>
          <div class="prop-hint" style="margin-bottom:8px;">
            Bật xuất bản và bấm <b>Lưu mẫu</b> để đồng bộ qua mạng LAN cho nhân viên chỉ việc chọn &amp; in tại <b>index.html</b>.
          </div>
          <div class="prop-field" style="margin-bottom:8px;">
            <label>Tên hiển thị trên trang In</label>
            <input type="text" id="idx-label" class="prop-input" value="${esc(doc.indexConfig.categoryLabel || doc.name)}">
          </div>
          <div class="prop-field" style="margin-bottom:8px;">
            <label>Máy in cho phép</label>
            <select id="idx-printer" class="prop-input">
              <option value="roll" ${(doc.widthMm > 80 || doc.heightMm > 80) ? 'disabled' : ''} ${doc.indexConfig.targetPrinter === 'roll' && doc.widthMm <= 80 && doc.heightMm <= 80 ? 'selected' : ''}>Máy in tem cuộn nhiệt (Tối đa 80mm)</option>
              <option value="a4" ${doc.indexConfig.targetPrinter === 'a4' || doc.widthMm > 80 || doc.heightMm > 80 ? 'selected' : ''}>Máy in giấy A4 (Canon / Brother)</option>
              <option value="both" ${(doc.widthMm > 80 || doc.heightMm > 80) ? 'disabled' : ''} ${doc.indexConfig.targetPrinter === 'both' && doc.widthMm <= 80 && doc.heightMm <= 80 ? 'selected' : ''}>Cho phép cả 2 loại máy in</option>
            </select>
          </div>
          <label class="prop-check">
            <input type="checkbox" id="idx-enabled" ${doc.indexConfig.enabled ? 'checked' : ''}>
            <span>Hiển thị mẫu này trên trang In nhanh (index.html)</span>
          </label>
        </div>
      `;

      const bindDocNum = (id, key, min, max) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('change', () => {
          const val = Math.max(min, Math.min(max, Number(el.value) || min));
          state.updateDocProps({ [key]: val });
          if (key === 'widthMm' || key === 'heightMm') global.DesignerCanvas.fitToViewport();
        });
      };
      bindDocNum('doc-w', 'widthMm', 15, 297);
      bindDocNum('doc-h', 'heightMm', 10, 297);
      bindDocNum('doc-corner', 'cornerRadiusMm', 0, 50);
      bindDocNum('doc-safe', 'safeMarginMm', 0, 15);

      const swapBtn = document.getElementById('btn-swap-wh');
      if (swapBtn) {
        swapBtn.addEventListener('click', () => {
          state.updateDocProps({ widthMm: doc.heightMm, heightMm: doc.widthMm });
          global.DesignerCanvas.fitToViewport();
        });
      }

      const shapeSel = document.getElementById('doc-shape');
      if (shapeSel) {
        shapeSel.addEventListener('change', () => {
          const sh = shapeSel.value;
          const patch = { shape: sh };
          if (sh === 'circle') {
            const side = Math.min(doc.widthMm, doc.heightMm);
            patch.widthMm = side;
            patch.heightMm = side;
            patch.cornerRadiusMm = side / 2;
          }
          state.updateDocProps(patch);
          global.DesignerCanvas.fitToViewport();
        });
      }

      const gridSel = document.getElementById('doc-grid-step');
      if (gridSel) {
        gridSel.addEventListener('change', () => {
          state.gridStepMm = Number(gridSel.value) || 1;
          state.emit('view-toggle');
        });
      }

      container.querySelectorAll('[data-var-key]').forEach(inp => {
        inp.addEventListener('input', () => {
          doc.variables[inp.dataset.varKey] = inp.value;
          state.isDirty = true;
          state.emit('live-update');
        });
      });

      const idxLabel = document.getElementById('idx-label');
      const idxPrinter = document.getElementById('idx-printer');
      const idxEnabled = document.getElementById('idx-enabled');
      if (idxLabel) idxLabel.addEventListener('change', () => {
        doc.indexConfig.categoryLabel = idxLabel.value.trim();
        state.commit('index-config');
      });
      if (idxPrinter) idxPrinter.addEventListener('change', () => {
        doc.indexConfig.targetPrinter = idxPrinter.value;
        state.commit('index-config');
      });
      if (idxEnabled) idxEnabled.addEventListener('change', () => {
        doc.indexConfig.enabled = idxEnabled.checked;
        state.commit('index-config');
      });
    },

    renderMultiInspector(container, sel) {
      const state = global.DesignerState;
      container.innerHTML = `
        <div class="insp-section">
          <div class="insp-title">Đang chọn ${sel.length} phần tử</div>
          <div class="align-bar">
            <button type="button" class="align-btn" data-align="left" title="Căn trái">⫷</button>
            <button type="button" class="align-btn" data-align="centerX" title="Căn giữa ngang">⫿</button>
            <button type="button" class="align-btn" data-align="right" title="Căn phải">⫸</button>
            <button type="button" class="align-btn" data-align="top" title="Căn trên">⊤</button>
            <button type="button" class="align-btn" data-align="centerY" title="Căn giữa dọc">⊟</button>
            <button type="button" class="align-btn" data-align="bottom" title="Căn dưới">⊥</button>
          </div>
          ${sel.length >= 3 ? `
            <div class="prop-grid-2" style="margin-top:8px;">
              <button type="button" class="insp-btn" data-align="distH">Dàn đều ngang</button>
              <button type="button" class="insp-btn" data-align="distV">Dàn đều dọc</button>
            </div>
          ` : ''}
          <div class="prop-grid-2" style="margin-top:10px;">
            <button type="button" class="insp-btn" id="multi-dup">Nhân bản</button>
            <button type="button" class="insp-btn is-danger" id="multi-del">Xóa tất cả</button>
          </div>
        </div>
      `;
      container.querySelectorAll('[data-align]').forEach(btn => {
        btn.addEventListener('click', () => state.alignSelected(btn.dataset.align));
      });
      const dup = document.getElementById('multi-dup');
      const del = document.getElementById('multi-del');
      if (dup) dup.addEventListener('click', () => state.duplicateSelected());
      if (del) del.addEventListener('click', () => state.deleteSelected());
    },

    renderElementInspector(container, el) {
      const state = global.DesignerState;
      let specificHtml = '';

      if (el.type === 'text') {
        specificHtml = `
          <div class="insp-section">
            <div class="insp-title">Nội dung & Kiểu chữ</div>
            <div class="prop-field">
              <label>Nội dung (hỗ trợ biến <code>{{...}}</code>)</label>
              <textarea id="p-text" class="prop-textarea" rows="4">${esc(el.text)}</textarea>
              <div class="var-chips">
                <button type="button" class="var-chip" data-ins="{{ten_sp}}">+ Tên SP</button>
                <button type="button" class="var-chip" data-ins="{{dung_tich}}">+ Dung tích</button>
                <button type="button" class="var-chip" data-ins="{{quy_cach}}">+ Quy cách</button>
                <button type="button" class="var-chip" data-ins="{{stt}}/{{tong_so}}">+ Số thứ tự</button>
              </div>
            </div>
            <div class="prop-grid-2" style="margin-top:8px;">
              <div class="prop-field">
                <label>Phông chữ</label>
                <select id="p-font" class="prop-input">
                  <option value="Times New Roman" ${el.fontFamily === 'Times New Roman' ? 'selected' : ''}>Times New Roman</option>
                  <option value="Segoe UI" ${el.fontFamily === 'Segoe UI' ? 'selected' : ''}>Segoe UI / Arial</option>
                  <option value="Monospace" ${el.fontFamily === 'Monospace' ? 'selected' : ''}>Monospace (Số)</option>
                </select>
              </div>
              <div class="prop-field">
                <label>Cỡ chữ (pt)</label>
                <input type="number" id="p-fsize" class="prop-input" min="4" max="72" step="0.5" value="${el.fontSize || 8}">
              </div>
            </div>
            <div class="style-toggle-bar" style="margin-top:8px;">
              <button type="button" class="st-btn ${el.bold ? 'active' : ''}" data-tog="bold" title="Chữ đậm"><b>B</b></button>
              <button type="button" class="st-btn ${el.italic ? 'active' : ''}" data-tog="italic" title="Chữ nghiêng"><i>I</i></button>
              <button type="button" class="st-btn ${el.underline ? 'active' : ''}" data-tog="underline" title="Gạch chân"><u>U</u></button>
              <button type="button" class="st-btn ${el.uppercase ? 'active' : ''}" data-tog="uppercase" title="Viết IN HOA">AA</button>
              <button type="button" class="st-btn ${el.inverted ? 'active' : ''}" data-tog="inverted" title="Đảo màu (Nền đen chữ trắng)">◐</button>
            </div>
            <div class="style-toggle-bar" style="margin-top:6px;">
              <button type="button" class="st-btn ${el.align === 'left' ? 'active' : ''}" data-set="align:left">Trái</button>
              <button type="button" class="st-btn ${el.align === 'center' ? 'active' : ''}" data-set="align:center">Giữa</button>
              <button type="button" class="st-btn ${el.align === 'right' ? 'active' : ''}" data-set="align:right">Phải</button>
              <button type="button" class="st-btn ${el.valign === 'top' ? 'active' : ''}" data-set="valign:top" title="Căn trên">↑</button>
              <button type="button" class="st-btn ${el.valign === 'middle' ? 'active' : ''}" data-set="valign:middle" title="Căn giữa dọc">↕</button>
              <button type="button" class="st-btn ${el.valign === 'bottom' ? 'active' : ''}" data-set="valign:bottom" title="Căn dưới">↓</button>
            </div>
            <div class="prop-grid-2" style="margin-top:8px;">
              <div class="prop-field">
                <label>Giãn dòng</label>
                <input type="number" id="p-lh" class="prop-input" min="0.8" max="2.5" step="0.05" value="${el.lineHeight || 1.25}">
              </div>
              <div class="prop-field">
                <label>Đệm trong (mm)</label>
                <input type="number" id="p-pad" class="prop-input" min="0" max="10" step="0.2" value="${el.paddingMm || 0}">
              </div>
            </div>
            <div class="prop-grid-2" style="margin-top:6px;">
              <div class="prop-field">
                <label>Viền khung (mm)</label>
                <input type="number" id="p-bw" class="prop-input" min="0" max="3" step="0.1" value="${el.borderWidth || 0}">
              </div>
              <div class="prop-field">
                <label>Bo góc (mm)</label>
                <input type="number" id="p-br" class="prop-input" min="0" max="10" step="0.5" value="${el.borderRadius || 0}">
              </div>
            </div>
          </div>
        `;
      }
      else if (el.type === 'split') {
        specificHtml = `
          <div class="insp-section">
            <div class="insp-title">Dòng 2 vế (Trái — Phải)</div>
            <div class="prop-field" style="margin-bottom:6px;">
              <label>Vế trái</label>
              <input type="text" id="p-left" class="prop-input" value="${esc(el.leftText)}">
            </div>
            <div class="prop-field" style="margin-bottom:8px;">
              <label>Vế phải</label>
              <input type="text" id="p-right" class="prop-input" value="${esc(el.rightText)}">
            </div>
            <div class="prop-grid-2">
              <div class="prop-field">
                <label>Phông chữ</label>
                <select id="p-font" class="prop-input">
                  <option value="Times New Roman" ${el.fontFamily === 'Times New Roman' ? 'selected' : ''}>Times New Roman</option>
                  <option value="Segoe UI" ${el.fontFamily === 'Segoe UI' ? 'selected' : ''}>Segoe UI / Arial</option>
                  <option value="Monospace" ${el.fontFamily === 'Monospace' ? 'selected' : ''}>Monospace</option>
                </select>
              </div>
              <div class="prop-field">
                <label>Cỡ chữ (pt)</label>
                <input type="number" id="p-fsize" class="prop-input" min="4" max="36" step="0.5" value="${el.fontSize || 7}">
              </div>
            </div>
            <div class="style-toggle-bar" style="margin-top:8px;">
              <button type="button" class="st-btn ${el.bold ? 'active' : ''}" data-tog="bold"><b>Đậm</b></button>
              <button type="button" class="st-btn ${el.italic ? 'active' : ''}" data-tog="italic"><i>Nghiêng</i></button>
            </div>
          </div>
        `;
      }
      else if (el.type === 'line') {
        specificHtml = `
          <div class="insp-section">
            <div class="insp-title">Thuộc tính Đường kẻ</div>
            <div class="prop-grid-2">
              <div class="prop-field">
                <label>Hướng kẻ</label>
                <select id="p-orient" class="prop-input">
                  <option value="horizontal" ${el.orientation !== 'vertical' ? 'selected' : ''}>Ngang</option>
                  <option value="vertical" ${el.orientation === 'vertical' ? 'selected' : ''}>Dọc</option>
                </select>
              </div>
              <div class="prop-field">
                <label>Độ dày (mm)</label>
                <input type="number" id="p-sw" class="prop-input" min="0.15" max="5" step="0.05" value="${el.strokeWidth || 0.35}">
              </div>
            </div>
            <div class="prop-field" style="margin-top:8px;">
              <label>Kiểu nét</label>
              <select id="p-lstyle" class="prop-input">
                <option value="solid" ${el.lineStyle === 'solid' ? 'selected' : ''}>Nét liền (Solid)</option>
                <option value="dashed" ${el.lineStyle === 'dashed' ? 'selected' : ''}>Nét đứt (Dashed)</option>
                <option value="dotted" ${el.lineStyle === 'dotted' ? 'selected' : ''}>Nét chấm (Dotted)</option>
              </select>
            </div>
          </div>
        `;
      }
      else if (el.type === 'rect' || el.type === 'circle') {
        specificHtml = `
          <div class="insp-section">
            <div class="insp-title">Khung & Nền</div>
            <div class="prop-grid-2">
              <div class="prop-field">
                <label>Độ dày viền (mm)</label>
                <input type="number" id="p-bw" class="prop-input" min="0" max="5" step="0.1" value="${el.borderWidth != null ? el.borderWidth : 0.4}">
              </div>
              <div class="prop-field">
                <label>Kiểu viền</label>
                <select id="p-bstyle" class="prop-input">
                  <option value="solid" ${el.borderStyle === 'solid' ? 'selected' : ''}>Nét liền</option>
                  <option value="dashed" ${el.borderStyle === 'dashed' ? 'selected' : ''}>Nét đứt</option>
                  <option value="dotted" ${el.borderStyle === 'dotted' ? 'selected' : ''}>Nét chấm</option>
                </select>
              </div>
            </div>
            <div class="prop-grid-2" style="margin-top:8px;">
              <div class="prop-field">
                <label>Màu nền</label>
                <select id="p-fill" class="prop-input">
                  <option value="transparent" ${el.fillColor === 'transparent' ? 'selected' : ''}>Trong suốt</option>
                  <option value="#ffffff" ${el.fillColor === '#ffffff' ? 'selected' : ''}>Trắng</option>
                  <option value="#000000" ${el.fillColor === '#000000' ? 'selected' : ''}>Đen đặc</option>
                  <option value="#efefef" ${el.fillColor === '#efefef' ? 'selected' : ''}>Xám nhạt</option>
                </select>
              </div>
              ${el.type === 'rect' ? `
                <div class="prop-field">
                  <label>Bo góc (mm)</label>
                  <input type="number" id="p-br" class="prop-input" min="0" max="20" step="0.5" value="${el.borderRadius || 0}">
                </div>
              ` : ''}
            </div>
          </div>
        `;
      }
      else if (el.type === 'table') {
        const rows = Math.max(1, el.rows || 2);
        const cols = Math.max(1, el.cols || 2);
        const cells = Array.isArray(el.cells) ? el.cells : [];
        let gridInputs = '';
        for (let r = 0; r < rows; r++) {
          gridInputs += '<div class="tbl-edit-row">';
          for (let c = 0; c < cols; c++) {
            const val = (cells[r] && cells[r][c] != null) ? cells[r][c] : '';
            gridInputs += `<input type="text" class="prop-input tbl-cell-inp" data-tr="${r}" data-tc="${c}" value="${esc(val)}" placeholder="Ô ${r+1},${c+1}">`;
          }
          gridInputs += '</div>';
        }
        specificHtml = `
          <div class="insp-section">
            <div class="insp-title">Thuộc tính Bảng</div>
            <div class="prop-grid-2">
              <div class="prop-field">
                <label>Số hàng</label>
                <input type="number" id="p-trows" class="prop-input" min="1" max="8" value="${rows}">
              </div>
              <div class="prop-field">
                <label>Số cột</label>
                <input type="number" id="p-tcols" class="prop-input" min="1" max="5" value="${cols}">
              </div>
            </div>
            <div class="prop-grid-2" style="margin-top:6px;">
              <div class="prop-field">
                <label>Cỡ chữ (pt)</label>
                <input type="number" id="p-fsize" class="prop-input" min="5" max="24" step="0.5" value="${el.fontSize || 7.5}">
              </div>
              <div class="prop-field">
                <label>Viền (mm)</label>
                <input type="number" id="p-bw" class="prop-input" min="0.1" max="2" step="0.1" value="${el.borderWidth || 0.3}">
              </div>
            </div>
            <label class="prop-check" style="margin-top:6px;">
              <input type="checkbox" id="p-hbold" ${el.headerBold !== false ? 'checked' : ''}>
              <span>In đậm hàng tiêu đề đầu tiên</span>
            </label>
            <div class="prop-field" style="margin-top:8px;">
              <label>Nội dung từng ô</label>
              <div class="tbl-edit-grid">${gridInputs}</div>
            </div>
          </div>
        `;
      }
      else if (el.type === 'barcode') {
        specificHtml = `
          <div class="insp-section">
            <div class="insp-title">Mã vạch (Offline 100%)</div>
            <div class="prop-field" style="margin-bottom:8px;">
              <label>Chuẩn mã vạch</label>
              <select id="p-bformat" class="prop-input">
                <option value="CODE128" ${el.format !== 'EAN13' ? 'selected' : ''}>Code 128 (SKU, Mã HĐ, Chữ + Số)</option>
                <option value="EAN13" ${el.format === 'EAN13' ? 'selected' : ''}>EAN-13 (13 chữ số siêu thị)</option>
              </select>
            </div>
            <div class="prop-field" style="margin-bottom:8px;">
              <label>Giá trị mã vạch (hỗ trợ <code>{{...}}</code>)</label>
              <input type="text" id="p-val" class="prop-input" value="${esc(el.value || '')}">
            </div>
            <label class="prop-check">
              <input type="checkbox" id="p-showtxt" ${el.showText !== false ? 'checked' : ''}>
              <span>Hiển thị dòng mã số bên dưới</span>
            </label>
          </div>
        `;
      }
      else if (el.type === 'qr') {
        specificHtml = `
          <div class="insp-section">
            <div class="insp-title">Mã QR (Offline 100%)</div>
            <div class="prop-field" style="margin-bottom:8px;">
              <label>Nội dung QR (URL, SĐT, văn bản, <code>{{...}}</code>)</label>
              <textarea id="p-val" class="prop-textarea" rows="3">${esc(el.value || '')}</textarea>
            </div>
            <div class="prop-field">
              <label>Mức sửa lỗi (Error Correction)</label>
              <select id="p-ec" class="prop-input">
                <option value="L" ${el.ecLevel === 'L' ? 'selected' : ''}>L (7% — Nét thoáng nhất)</option>
                <option value="M" ${el.ecLevel === 'M' || !el.ecLevel ? 'selected' : ''}>M (15% — Khuyên dùng)</option>
                <option value="Q" ${el.ecLevel === 'Q' ? 'selected' : ''}>Q (25% — Chống trầy xước)</option>
                <option value="H" ${el.ecLevel === 'H' ? 'selected' : ''}>H (30% — Cao nhất)</option>
              </select>
            </div>
          </div>
        `;
      }
      else if (el.type === 'icon') {
        const iconBtns = global.DesignerPresets.ICONS.map(ic => `
          <button type="button" class="insp-icon-opt ${el.iconId === ic.id ? 'active' : ''}" data-pick-icon="${esc(ic.id)}" title="${esc(ic.name)}">
            ${ic.svg}
          </button>
        `).join('');
        specificHtml = `
          <div class="insp-section">
            <div class="insp-title">Chọn biểu tượng kho</div>
            <div class="insp-icon-grid">${iconBtns}</div>
          </div>
        `;
      }
      else if (el.type === 'image') {
        specificHtml = `
          <div class="insp-section">
            <div class="insp-title">Hình ảnh & Lọc in nhiệt</div>
            <input type="file" id="p-img-file" accept="image/*" style="display:none;">
            <button type="button" class="insp-btn is-primary" id="p-img-upload" style="width:100%;margin-bottom:8px;">
              ${el.src ? 'Đổi ảnh / logo khác...' : 'Tải ảnh / logo từ máy tính...'}
            </button>
            <div class="prop-field" style="margin-bottom:8px;">
              <label>Cách co giãn ảnh</label>
              <select id="p-fit" class="prop-input">
                <option value="contain" ${el.fit !== 'cover' ? 'selected' : ''}>Vừa khung (Không cắt ảnh)</option>
                <option value="cover" ${el.fit === 'cover' ? 'selected' : ''}>Lấp đầy khung</option>
              </select>
            </div>
            <label class="prop-check" style="margin-bottom:6px;">
              <input type="checkbox" id="p-mono" ${el.monochrome !== false ? 'checked' : ''}>
              <span>Chuyển Đen-Trắng thuần (Chống nhòe in nhiệt)</span>
            </label>
            <div class="prop-field" ${el.monochrome === false ? 'style="opacity:0.45;"' : ''}>
              <label>Độ đậm nét đen (Ngưỡng: <b id="p-thr-val">${el.threshold || 140}</b>)</label>
              <input type="range" id="p-thr" min="40" max="220" step="5" value="${el.threshold || 140}" ${el.monochrome === false ? 'disabled' : ''}>
            </div>
          </div>
        `;
      }

      container.innerHTML = `
        <div class="insp-section">
          <div class="insp-title-row">
            <input type="text" id="prop-el-name" class="prop-name-input" value="${esc(el.name || '')}" title="Đổi tên lớp">
            <button type="button" class="layer-btn ${el.locked ? 'is-on' : ''}" id="prop-lock-btn" title="Khóa vị trí">${el.locked ? '🔒' : '🔓'}</button>
          </div>
          <div class="align-bar" style="margin-top:8px;">
            <button type="button" class="align-btn" data-align="left" title="Căn sát lề trái tem">⫷</button>
            <button type="button" class="align-btn" data-align="centerX" title="Căn giữa ngang tem">⫿</button>
            <button type="button" class="align-btn" data-align="right" title="Căn sát lề phải tem">⫸</button>
            <button type="button" class="align-btn" data-align="top" title="Căn sát lề trên tem">⊤</button>
            <button type="button" class="align-btn" data-align="centerY" title="Căn giữa dọc tem">⊟</button>
            <button type="button" class="align-btn" data-align="bottom" title="Căn sát lề dưới tem">⊥</button>
          </div>
          <div class="prop-grid-2" style="margin-top:8px;">
            <div class="prop-field"><label>X (mm)</label><input type="number" id="prop-x" class="prop-input" step="0.5" value="${el.x}"></div>
            <div class="prop-field"><label>Y (mm)</label><input type="number" id="prop-y" class="prop-input" step="0.5" value="${el.y}"></div>
            <div class="prop-field"><label>Rộng (mm)</label><input type="number" id="prop-w" class="prop-input" min="0.8" step="0.5" value="${el.w}"></div>
            <div class="prop-field"><label>Cao (mm)</label><input type="number" id="prop-h" class="prop-input" min="0.8" step="0.5" value="${el.h}"></div>
          </div>
          <div class="prop-grid-2" style="margin-top:6px;">
            <div class="prop-field"><label>Xoay (°)</label><input type="number" id="prop-rot" class="prop-input" min="0" max="359" step="15" value="${el.rotation || 0}"></div>
            <div class="prop-field">
              <label>Thứ tự lớp</label>
              <div class="prop-mini-group">
                <button type="button" class="insp-btn" data-z="front" title="Đưa lên trên cùng">⤒</button>
                <button type="button" class="insp-btn" data-z="forward" title="Lên 1 lớp">↑</button>
                <button type="button" class="insp-btn" data-z="backward" title="Xuống 1 lớp">↓</button>
                <button type="button" class="insp-btn" data-z="back" title="Xuống dưới cùng">⤓</button>
              </div>
            </div>
          </div>
        </div>
        ${specificHtml}
      `;

      // Bind common controls
      const bindVal = (id, key, parseFn, live) => {
        const inp = document.getElementById(id);
        if (!inp) return;
        const evt = live ? 'input' : 'change';
        inp.addEventListener(evt, () => {
          const v = parseFn ? parseFn(inp.value) : inp.value;
          state.updateElement(el.id, { [key]: v }, live ? { live: true } : undefined);
        });
        if (live) {
          inp.addEventListener('change', () => state.commit('edit-prop'));
        }
      };

      bindVal('prop-el-name', 'name', v => v.trim() || 'Phần tử', false);
      bindVal('prop-x', 'x', v => state.utils.roundMm(v), false);
      bindVal('prop-y', 'y', v => state.utils.roundMm(v), false);
      bindVal('prop-w', 'w', v => Math.max(0.8, state.utils.roundMm(v)), false);
      bindVal('prop-h', 'h', v => Math.max(0.8, state.utils.roundMm(v)), false);
      bindVal('prop-rot', 'rotation', v => ((Number(v) || 0) % 360 + 360) % 360, false);

      const lockBtn = document.getElementById('prop-lock-btn');
      if (lockBtn) lockBtn.addEventListener('click', () => state.updateElement(el.id, { locked: !el.locked }));

      container.querySelectorAll('[data-align]').forEach(btn => {
        btn.addEventListener('click', () => state.alignSelected(btn.dataset.align));
      });
      container.querySelectorAll('[data-z]').forEach(btn => {
        btn.addEventListener('click', () => state.reorderLayer(el.id, btn.dataset.z));
      });

      // Specific bindings
      bindVal('p-text', 'text', null, true);
      bindVal('p-left', 'leftText', null, true);
      bindVal('p-right', 'rightText', null, true);
      bindVal('p-val', 'value', null, true);
      bindVal('p-font', 'fontFamily', null, false);
      bindVal('p-fsize', 'fontSize', v => Math.max(4, Number(v) || 8), false);
      bindVal('p-lh', 'lineHeight', v => Math.max(0.8, Number(v) || 1.25), false);
      bindVal('p-pad', 'paddingMm', v => Math.max(0, Number(v) || 0), false);
      bindVal('p-bw', 'borderWidth', v => Math.max(0, Number(v) || 0), false);
      bindVal('p-br', 'borderRadius', v => Math.max(0, Number(v) || 0), false);
      bindVal('p-sw', 'strokeWidth', v => Math.max(0.1, Number(v) || 0.35), false);
      bindVal('p-lstyle', 'lineStyle', null, false);
      bindVal('p-bstyle', 'borderStyle', null, false);
      bindVal('p-fill', 'fillColor', null, false);
      bindVal('p-bformat', 'format', null, false);
      bindVal('p-ec', 'ecLevel', null, false);
      bindVal('p-fit', 'fit', null, false);

      // Line orientation switch (auto swap w & h cleanly)
      const orientSel = document.getElementById('p-orient');
      if (orientSel) {
        orientSel.addEventListener('change', () => {
          const next = orientSel.value;
          const len = Math.max(el.w, el.h, 12);
          state.updateElement(el.id, {
            orientation: next,
            w: next === 'vertical' ? 1 : len,
            h: next === 'vertical' ? len : 1
          });
        });
      }

      // Toggle buttons (bold, italic, underline, uppercase, inverted)
      container.querySelectorAll('[data-tog]').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.dataset.tog;
          state.updateElement(el.id, { [k]: !el[k] });
        });
      });

      // Set buttons (align, valign)
      container.querySelectorAll('[data-set]').forEach(btn => {
        btn.addEventListener('click', () => {
          const [k, v] = btn.dataset.set.split(':');
          state.updateElement(el.id, { [k]: v });
        });
      });

      // Insert variable chips into textarea
      container.querySelectorAll('[data-ins]').forEach(chip => {
        chip.addEventListener('click', () => {
          const ta = document.getElementById('p-text');
          if (!ta) return;
          const ins = chip.dataset.ins;
          const start = ta.selectionStart != null ? ta.selectionStart : ta.value.length;
          const end = ta.selectionEnd != null ? ta.selectionEnd : ta.value.length;
          const next = ta.value.slice(0, start) + ins + ta.value.slice(end);
          state.updateElement(el.id, { text: next });
        });
      });

      // Barcode showText
      const showTxt = document.getElementById('p-showtxt');
      if (showTxt) showTxt.addEventListener('change', () => state.updateElement(el.id, { showText: showTxt.checked }));

      // Table rows/cols/cells
      const tRows = document.getElementById('p-trows');
      const tCols = document.getElementById('p-tcols');
      const hBold = document.getElementById('p-hbold');
      const resizeTable = () => {
        const r = Math.max(1, Math.min(8, parseInt(tRows.value, 10) || 2));
        const c = Math.max(1, Math.min(5, parseInt(tCols.value, 10) || 2));
        const nextCells = [];
        for (let i = 0; i < r; i++) {
          const row = [];
          for (let j = 0; j < c; j++) {
            row.push((el.cells && el.cells[i] && el.cells[i][j] != null) ? el.cells[i][j] : '');
          }
          nextCells.push(row);
        }
        state.updateElement(el.id, { rows: r, cols: c, cells: nextCells });
      };
      if (tRows) tRows.addEventListener('change', resizeTable);
      if (tCols) tCols.addEventListener('change', resizeTable);
      if (hBold) hBold.addEventListener('change', () => state.updateElement(el.id, { headerBold: hBold.checked }));

      container.querySelectorAll('.tbl-cell-inp').forEach(inp => {
        inp.addEventListener('input', () => {
          const r = parseInt(inp.dataset.tr, 10);
          const c = parseInt(inp.dataset.tc, 10);
          if (!Array.isArray(el.cells)) el.cells = [];
          if (!Array.isArray(el.cells[r])) el.cells[r] = [];
          el.cells[r][c] = inp.value;
          state.emit('live-update');
        });
        inp.addEventListener('change', () => state.commit('table-cell'));
      });

      // Icon picker
      container.querySelectorAll('[data-pick-icon]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.updateElement(el.id, { iconId: btn.dataset.pickIcon });
        });
      });

      // Image upload & monochrome threshold
      const imgBtn = document.getElementById('p-img-upload');
      const imgFile = document.getElementById('p-img-file');
      const monoChk = document.getElementById('p-mono');
      const thrRange = document.getElementById('p-thr');

      const reprocess = (src, mono, thr) => {
        processImageMonochrome(src, mono, thr, (processed) => {
          state.updateElement(el.id, {
            src: src,
            processedSrc: processed,
            monochrome: mono,
            threshold: thr
          });
        });
      };

      if (imgBtn && imgFile) {
        imgBtn.addEventListener('click', () => imgFile.click());
        imgFile.addEventListener('change', () => {
          const file = imgFile.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            reprocess(reader.result, el.monochrome !== false, el.threshold || 140);
          };
          reader.readAsDataURL(file);
        });
      }
      if (monoChk) {
        monoChk.addEventListener('change', () => {
          reprocess(el.src, monoChk.checked, el.threshold || 140);
        });
      }
      if (thrRange) {
        thrRange.addEventListener('input', () => {
          const v = Number(thrRange.value);
          const lbl = document.getElementById('p-thr-val');
          if (lbl) lbl.textContent = v;
        });
        thrRange.addEventListener('change', () => {
          reprocess(el.src, el.monochrome !== false, Number(thrRange.value));
        });
      }
    }
  };

  global.DesignerInspector = DesignerInspector;
})(window);
