/* ==========================================================================
   state.js — Mô hình dữ liệu mẫu tem (schemaVersion: 1), quản lý Undo/Redo,
   chọn nhiều phần tử, căn chỉnh, lưu trữ cục bộ (cho phép sửa & lưu đè cả
   mẫu khởi tạo lẫn mẫu tạo mới, có thể khôi phục mẫu gốc bất cứ lúc nào).
   ========================================================================== */

(function (global) {
  'use strict';

  const STORAGE_KEY_TEMPLATES = 'tem.designer.templates.v1';
  const STORAGE_KEY_ACTIVE_ID = 'tem.designer.activeId.v1';
  const MAX_HISTORY = 60;

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function genId(prefix) {
    return (prefix || 'el') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  }

  function roundMm(v) {
    return Math.round(Number(v || 0) * 10) / 10;
  }

  function extractVariableKeys(doc) {
    const keys = new Set();
    const regex = /\{\{\s*([a-zA-Z0-9_À-ỹ]+)\s*\}\}/g;
    function scan(str) {
      if (typeof str !== 'string') return;
      let m;
      while ((m = regex.exec(str)) !== null) {
        if (m[1] !== 'stt' && m[1] !== 'tong_so') keys.add(m[1]);
      }
    }
    (doc.elements || []).forEach(el => {
      scan(el.text);
      scan(el.leftText);
      scan(el.rightText);
      scan(el.value);
      if (Array.isArray(el.cells)) {
        el.cells.forEach(row => Array.isArray(row) && row.forEach(scan));
      }
    });
    return Array.from(keys);
  }

  function interpolateText(str, vars, seqIndex, seqTotal) {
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

  function normalizeDocument(raw) {
    const d = deepClone(raw || {});
    d.schemaVersion = 1;
    d.id = d.id || genId('tpl');
    d.name = d.name || 'Mẫu tem chưa đặt tên';
    d.category = d.category || 'Tự thiết kế';
    d.description = d.description || '';
    d.isStarter = !!d.isStarter;
    d.starterId = d.starterId || null;
    d.widthMm = Math.max(15, Math.min(297, Number(d.widthMm) || 58));
    d.heightMm = Math.max(10, Math.min(297, Number(d.heightMm) || 40));
    d.cornerRadiusMm = Math.max(0, Number(d.cornerRadiusMm != null ? d.cornerRadiusMm : 1.5));
    d.shape = d.shape === 'circle' ? 'circle' : 'rect';
    d.safeMarginMm = Math.max(0, Math.min(15, Number(d.safeMarginMm != null ? d.safeMarginMm : 1.5)));
    d.background = d.background || '#ffffff';
    d.variables = d.variables && typeof d.variables === 'object' ? d.variables : {};
    d.indexConfig = Object.assign({
      enabled: false,
      categoryLabel: d.name,
      targetPrinter: 'roll'
    }, d.indexConfig || {});
    d.printConfig = Object.assign({
      copies: 10,
      a4Cols: 0, // 0 = tự động tối ưu
      a4Rows: 0,
      a4GapMm: 3,
      a4MarginMm: 8,
      cropMarks: true,
      autoNumbering: true
    }, d.printConfig || {});
    d.elements = Array.isArray(d.elements) ? d.elements.map(el => Object.assign({
      id: genId('el'),
      type: 'text',
      name: 'Phần tử',
      x: 4, y: 4, w: 24, h: 8,
      rotation: 0,
      locked: false,
      visible: true
    }, el)) : [];
    d.updatedAt = d.updatedAt || new Date().toISOString();
    return d;
  }

  /* ========================================================================
     QUẢN LÝ KHO MẪU (KẾT HỢP MẪU KHỞI TẠO + BẢN ĐÃ SỬA / TẠO MỚI)
     ======================================================================== */
  function readSavedMap() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_TEMPLATES);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function writeSavedMap(map) {
    try {
      localStorage.setItem(STORAGE_KEY_TEMPLATES, JSON.stringify(map));
      return true;
    } catch (e) {
      return false;
    }
  }

  const DesignerState = {
    doc: null,
    selectedIds: [],
    clipboard: [],
    history: [],
    historyIndex: -1,
    isDirty: false,
    zoom: 3.2, // px/mm multiplier (base 3.779527559 px/mm * zoom)
    showGrid: true,
    gridStepMm: 1,
    snapEnabled: true,
    showSafeMargin: true,
    previewVariables: true,
    serverAvailable: false,
    syncStatus: 'local', // 'local' | 'syncing' | 'synced' | 'error'
    listeners: [],

    getApiBaseUrl() {
      if (typeof location !== 'undefined' && location.protocol && location.protocol.startsWith('http')) {
        return '';
      }
      return 'http://localhost:3000';
    },

    subscribe(fn) {
      this.listeners.push(fn);
    },

    emit(reason) {
      this.listeners.forEach(fn => {
        try { fn(reason || 'update', this); } catch (e) { console.error(e); }
      });
    },

    getAllTemplates() {
      const savedMap = readSavedMap();
      const starters = (global.DesignerPresets && global.DesignerPresets.STARTER_TEMPLATES) || [];
      const list = [];

      // 1. Mẫu khởi tạo (nếu người dùng đã chỉnh sửa & lưu đè thì hiển thị bản đã lưu + cờ isModifiedStarter)
      starters.forEach(st => {
        if (savedMap[st.id]) {
          const merged = normalizeDocument(savedMap[st.id]);
          merged.isStarter = true;
          merged.starterId = st.id;
          merged.isModifiedStarter = true;
          list.push(merged);
        } else {
          const clean = normalizeDocument(st);
          clean.isModifiedStarter = false;
          list.push(clean);
        }
      });

      // 2. Mẫu người dùng tự tạo mới
      Object.keys(savedMap).forEach(id => {
        const isStarterId = starters.some(s => s.id === id);
        if (!isStarterId) {
          const item = normalizeDocument(savedMap[id]);
          item.isStarter = false;
          item.isModifiedStarter = false;
          list.push(item);
        }
      });

      return list;
    },

    init() {
      const templates = this.getAllTemplates();
      let activeId = null;
      try { activeId = localStorage.getItem(STORAGE_KEY_ACTIVE_ID); } catch (e) {}
      const initial = templates.find(t => t.id === activeId) || templates[0];
      this.loadDocument(initial, { resetHistory: true, silentDirty: true });
      this.syncFromServer();
      this.initSseListener();
    },

    initSseListener() {
      if (typeof EventSource !== 'function') return;
      if (typeof location === 'undefined' || !location.protocol || !location.protocol.startsWith('http')) return;
      try {
        const es = new EventSource('/api/events');
        es.onmessage = (evt) => {
          try {
            const msg = JSON.parse(evt.data);
            if (msg && msg.type === 'TEMPLATES_UPDATED') {
              this.syncFromServer();
            }
          } catch (e) {}
        };
      } catch (e) {}
    },

    async syncFromServer() {
      if (typeof fetch !== 'function') return false;
      const base = this.getApiBaseUrl();
      this.syncStatus = 'syncing';
      this.emit('sync-status');
      try {
        const res = await fetch(base + '/api/templates');
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        if (!data || !data.success || !Array.isArray(data.templates)) {
          throw new Error('Dữ liệu đồng bộ không hợp lệ');
        }
        this.serverAvailable = true;
        const map = readSavedMap();
        data.templates.forEach(remoteTpl => {
          if (!remoteTpl || !remoteTpl.id) return;
          const localTpl = map[remoteTpl.id];
          const remoteTs = Date.parse(remoteTpl.updatedAt || 0) || 0;
          const localTs = localTpl ? (Date.parse(localTpl.updatedAt || 0) || 0) : -1;
          if (!localTpl || remoteTs >= localTs) {
            map[remoteTpl.id] = normalizeDocument(remoteTpl);
          }
        });
        writeSavedMap(map);

        // Neu mau dang mo duoc cap nhat tu may khac va chua sua do dang -> nap ban moi
        if (this.doc && !this.isDirty && map[this.doc.id]) {
          const remoteCurrent = map[this.doc.id];
          if ((Date.parse(remoteCurrent.updatedAt || 0) || 0) > (Date.parse(this.doc.updatedAt || 0) || 0)) {
            this.loadDocument(remoteCurrent, { resetHistory: true, silentDirty: true });
          }
        }
        this.syncStatus = 'synced';
        this.emit('templates-synced');
        return true;
      } catch (e) {
        this.syncStatus = this.serverAvailable ? 'error' : 'local';
        this.emit('sync-status');
        return false;
      }
    },

    async syncSaveToServer(tpl) {
      if (typeof fetch !== 'function') return false;
      const base = this.getApiBaseUrl();
      this.syncStatus = 'syncing';
      this.emit('sync-status');
      try {
        const res = await fetch(base + '/api/templates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(tpl)
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error((data && data.error) || 'Lỗi lưu server');
        this.serverAvailable = true;
        this.syncStatus = 'synced';
        this.emit('sync-status');
        return true;
      } catch (e) {
        this.syncStatus = this.serverAvailable ? 'error' : 'local';
        this.emit('sync-status');
        return false;
      }
    },

    async syncDeleteToServer(id) {
      if (typeof fetch !== 'function') return false;
      const base = this.getApiBaseUrl();
      try {
        const res = await fetch(base + '/api/templates/' + encodeURIComponent(id), {
          method: 'DELETE'
        });
        if (res.ok) {
          this.serverAvailable = true;
          this.syncStatus = 'synced';
          this.emit('sync-status');
          return true;
        }
      } catch (e) {}
      return false;
    },

    loadDocument(tpl, opts) {
      const options = opts || {};
      this.doc = normalizeDocument(tpl);
      this.selectedIds = [];
      this.isDirty = !options.silentDirty;
      try { localStorage.setItem(STORAGE_KEY_ACTIVE_ID, this.doc.id); } catch (e) {}
      if (options.resetHistory !== false) {
        this.history = [deepClone(this.doc)];
        this.historyIndex = 0;
      }
      this.emit('document-loaded');
    },

    commit(reason) {
      this.doc.updatedAt = new Date().toISOString();
      this.isDirty = true;
      // Cắt bỏ phần redo phía sau
      if (this.historyIndex < this.history.length - 1) {
        this.history = this.history.slice(0, this.historyIndex + 1);
      }
      this.history.push(deepClone(this.doc));
      if (this.history.length > MAX_HISTORY) {
        this.history.shift();
      }
      this.historyIndex = this.history.length - 1;
      this.emit(reason || 'commit');
    },

    canUndo() { return this.historyIndex > 0; },
    canRedo() { return this.historyIndex < this.history.length - 1; },

    undo() {
      if (!this.canUndo()) return false;
      this.historyIndex--;
      this.doc = deepClone(this.history[this.historyIndex]);
      this.selectedIds = this.selectedIds.filter(id => this.doc.elements.some(el => el.id === id));
      this.isDirty = true;
      this.emit('undo');
      return true;
    },

    redo() {
      if (!this.canRedo()) return false;
      this.historyIndex++;
      this.doc = deepClone(this.history[this.historyIndex]);
      this.selectedIds = this.selectedIds.filter(id => this.doc.elements.some(el => el.id === id));
      this.isDirty = true;
      this.emit('redo');
      return true;
    },

    /* --- Lưu, Lưu thành mẫu mới, Xuất bản Trang In, Khôi phục gốc, Xóa --- */
    saveCurrent() {
      const map = readSavedMap();
      this.doc.updatedAt = new Date().toISOString();
      const snap = deepClone(this.doc);
      map[this.doc.id] = snap;
      const ok = writeSavedMap(map);
      if (ok) {
        this.isDirty = false;
        try { localStorage.setItem(STORAGE_KEY_ACTIVE_ID, this.doc.id); } catch (e) {}
        this.emit('saved');
        this.syncSaveToServer(snap);
      }
      return ok;
    },

    publishToIndex(enabled) {
      this.doc.indexConfig = Object.assign({
        enabled: true,
        categoryLabel: this.doc.name,
        targetPrinter: (this.doc.widthMm > 80 || this.doc.heightMm > 80) ? 'a4' : 'roll'
      }, this.doc.indexConfig || {});
      this.doc.indexConfig.enabled = (enabled !== false);
      if (!this.doc.indexConfig.categoryLabel) {
        this.doc.indexConfig.categoryLabel = this.doc.name;
      }
      if ((this.doc.widthMm > 80 || this.doc.heightMm > 80) && this.doc.indexConfig.targetPrinter !== 'a4') {
        this.doc.indexConfig.targetPrinter = 'a4';
      }
      return this.saveCurrent();
    },

    saveAsNew(newName) {
      const clone = deepClone(this.doc);
      clone.id = genId('tpl');
      clone.isStarter = false;
      clone.starterId = null;
      clone.isModifiedStarter = false;
      clone.name = (newName || (this.doc.name + ' (Bản sao)')).trim();
      clone.updatedAt = new Date().toISOString();
      const map = readSavedMap();
      map[clone.id] = clone;
      writeSavedMap(map);
      this.loadDocument(clone, { resetHistory: true, silentDirty: true });
      this.emit('saved');
      this.syncSaveToServer(clone);
      return clone;
    },

    restoreStarter(starterId) {
      const id = starterId || this.doc.starterId;
      const starters = (global.DesignerPresets && global.DesignerPresets.STARTER_TEMPLATES) || [];
      const original = starters.find(s => s.id === id);
      if (!original) return false;
      const map = readSavedMap();
      delete map[id];
      writeSavedMap(map);
      this.syncDeleteToServer(id);
      if (this.doc.id === id) {
        this.loadDocument(original, { resetHistory: true, silentDirty: true });
      } else {
        this.emit('templates-changed');
      }
      return true;
    },

    deleteTemplate(id) {
      const starters = (global.DesignerPresets && global.DesignerPresets.STARTER_TEMPLATES) || [];
      if (starters.some(s => s.id === id)) {
        // Với mẫu khởi tạo, xóa bản tùy chỉnh = khôi phục gốc
        return this.restoreStarter(id);
      }
      const map = readSavedMap();
      delete map[id];
      writeSavedMap(map);
      this.syncDeleteToServer(id);
      if (this.doc.id === id) {
        const rest = this.getAllTemplates();
        this.loadDocument(rest[0], { resetHistory: true, silentDirty: true });
      } else {
        this.emit('templates-changed');
      }
      return true;
    },

    /* --- Chọn phần tử --- */
    getElementById(id) {
      return this.doc.elements.find(el => el.id === id) || null;
    },

    getSelectedElements() {
      return this.doc.elements.filter(el => this.selectedIds.includes(el.id));
    },

    select(ids, additive) {
      const arr = Array.isArray(ids) ? ids : (ids ? [ids] : []);
      if (additive) {
        const set = new Set(this.selectedIds);
        arr.forEach(id => {
          if (set.has(id)) set.delete(id);
          else set.add(id);
        });
        this.selectedIds = Array.from(set);
      } else {
        this.selectedIds = arr.filter(id => this.doc.elements.some(el => el.id === id));
      }
      this.emit('selection');
    },

    selectAll() {
      this.selectedIds = this.doc.elements.filter(el => el.visible !== false && !el.locked).map(el => el.id);
      this.emit('selection');
    },

    /* --- Thêm / Cập nhật / Xóa phần tử --- */
    createElement(type, posMm, extra) {
      const toolbox = (global.DesignerPresets && global.DesignerPresets.TOOLBOX_ITEMS) || [];
      const spec = toolbox.find(t => t.type === type) || toolbox[0];
      const base = deepClone(spec.defaults);
      const w = Math.min(base.w, Math.max(8, this.doc.widthMm - 4));
      const h = Math.min(base.h, Math.max(2, this.doc.heightMm - 4));
      const x = posMm && posMm.x != null ? roundMm(posMm.x - w / 2) : roundMm((this.doc.widthMm - w) / 2);
      const y = posMm && posMm.y != null ? roundMm(posMm.y - h / 2) : roundMm((this.doc.heightMm - h) / 2);

      const el = Object.assign({
        id: genId(type),
        type: type,
        name: spec.label + ' ' + (this.doc.elements.filter(e => e.type === type).length + 1),
        x: Math.max(0, Math.min(this.doc.widthMm - 2, x)),
        y: Math.max(0, Math.min(this.doc.heightMm - 2, y)),
        w: roundMm(w),
        h: roundMm(h),
        rotation: 0,
        locked: false,
        visible: true
      }, base, extra || {});

      this.doc.elements.push(el);
      this.selectedIds = [el.id];
      this.commit('add-element');
      return el;
    },

    updateElement(id, patch, options) {
      const el = this.getElementById(id);
      if (!el) return null;
      Object.assign(el, patch);
      if (options && options.live) {
        this.isDirty = true;
        this.emit('live-update');
      } else {
        this.commit('update-element');
      }
      return el;
    },

    updateDocProps(patch) {
      Object.assign(this.doc, patch);
      this.commit('update-doc');
    },

    deleteSelected() {
      if (!this.selectedIds.length) return;
      const toDelete = new Set(
        this.doc.elements
          .filter(el => this.selectedIds.includes(el.id) && !el.locked)
          .map(el => el.id)
      );
      if (!toDelete.size) return;
      this.doc.elements = this.doc.elements.filter(el => !toDelete.has(el.id));
      this.selectedIds = [];
      this.commit('delete');
    },

    copySelected() {
      const sel = this.getSelectedElements();
      if (!sel.length) return;
      this.clipboard = deepClone(sel);
    },

    pasteClipboard() {
      if (!this.clipboard.length) return;
      const newIds = [];
      this.clipboard.forEach(item => {
        const copy = deepClone(item);
        copy.id = genId(copy.type);
        copy.locked = false;
        copy.x = roundMm(Math.min(this.doc.widthMm - 4, copy.x + 2));
        copy.y = roundMm(Math.min(this.doc.heightMm - 4, copy.y + 2));
        copy.name = (copy.name || 'Phần tử') + ' (sao)';
        this.doc.elements.push(copy);
        newIds.push(copy.id);
      });
      this.selectedIds = newIds;
      this.commit('paste');
    },

    duplicateSelected() {
      this.copySelected();
      this.pasteClipboard();
    },

    moveSelectedBy(dxMm, dyMm) {
      const sel = this.getSelectedElements().filter(el => !el.locked);
      if (!sel.length) return;
      sel.forEach(el => {
        el.x = roundMm(el.x + dxMm);
        el.y = roundMm(el.y + dyMm);
      });
      this.commit('nudge');
    },

    /* --- Quản lý Thứ tự Lớp (Z-Index) --- */
    reorderLayer(id, direction) {
      const idx = this.doc.elements.findIndex(e => e.id === id);
      if (idx === -1) return;
      const arr = this.doc.elements;
      const [item] = arr.splice(idx, 1);
      if (direction === 'front') arr.push(item);
      else if (direction === 'back') arr.unshift(item);
      else if (direction === 'forward') arr.splice(Math.min(arr.length, idx + 1), 0, item);
      else if (direction === 'backward') arr.splice(Math.max(0, idx - 1), 0, item);
      this.commit('reorder');
    },

    /* --- Căn chỉnh chuyên nghiệp kiểu Canva --- */
    alignSelected(mode) {
      const sel = this.getSelectedElements().filter(el => !el.locked);
      if (!sel.length) return;

      if (sel.length === 1) {
        // Căn so với trang tem (tính cả lề an toàn khi căn cạnh)
        const el = sel[0];
        const m = this.doc.safeMarginMm || 0;
        const W = this.doc.widthMm;
        const H = this.doc.heightMm;
        if (mode === 'left') el.x = roundMm(m);
        if (mode === 'centerX') el.x = roundMm((W - el.w) / 2);
        if (mode === 'right') el.x = roundMm(W - m - el.w);
        if (mode === 'top') el.y = roundMm(m);
        if (mode === 'centerY') el.y = roundMm((H - el.h) / 2);
        if (mode === 'bottom') el.y = roundMm(H - m - el.h);
      } else {
        // Căn nhóm phần tử theo khung bao chung
        const minX = Math.min(...sel.map(e => e.x));
        const maxX = Math.max(...sel.map(e => e.x + e.w));
        const minY = Math.min(...sel.map(e => e.y));
        const maxY = Math.max(...sel.map(e => e.y + e.h));
        const midX = (minX + maxX) / 2;
        const midY = (minY + maxY) / 2;

        if (mode === 'left') sel.forEach(e => { e.x = roundMm(minX); });
        if (mode === 'centerX') sel.forEach(e => { e.x = roundMm(midX - e.w / 2); });
        if (mode === 'right') sel.forEach(e => { e.x = roundMm(maxX - e.w); });
        if (mode === 'top') sel.forEach(e => { e.y = roundMm(minY); });
        if (mode === 'centerY') sel.forEach(e => { e.y = roundMm(midY - e.h / 2); });
        if (mode === 'bottom') sel.forEach(e => { e.y = roundMm(maxY - e.h); });
        if (mode === 'distH' && sel.length >= 3) {
          const sorted = sel.slice().sort((a, b) => a.x - b.x);
          const totalW = sorted.reduce((s, e) => s + e.w, 0);
          const span = (sorted[sorted.length - 1].x + sorted[sorted.length - 1].w) - sorted[0].x;
          const gap = (span - totalW) / (sorted.length - 1);
          let cur = sorted[0].x;
          sorted.forEach(e => { e.x = roundMm(cur); cur += e.w + gap; });
        }
        if (mode === 'distV' && sel.length >= 3) {
          const sorted = sel.slice().sort((a, b) => a.y - b.y);
          const totalH = sorted.reduce((s, e) => s + e.h, 0);
          const span = (sorted[sorted.length - 1].y + sorted[sorted.length - 1].h) - sorted[0].y;
          const gap = (span - totalH) / (sorted.length - 1);
          let cur = sorted[0].y;
          sorted.forEach(e => { e.y = roundMm(cur); cur += e.h + gap; });
        }
      }
      this.commit('align');
    },

    extractVariableKeys() {
      return extractVariableKeys(this.doc);
    },

    interpolateText(str, seqIndex, seqTotal) {
      if (!this.previewVariables && seqIndex == null) return String(str || '');
      return interpolateText(str, this.doc.variables, seqIndex, seqTotal);
    },

    utils: { deepClone, genId, roundMm, extractVariableKeys, interpolateText, normalizeDocument }
  };

  global.DesignerState = DesignerState;
})(window);
