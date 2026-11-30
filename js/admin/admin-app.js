/* ==========================================================================
   admin-app.js — Điều khiển giao diện Quản trị Database (admin.html)
   Hỗ trợ: Phiếu kiện, Mẫu tem, Log in, chọn nhiều sửa hàng loạt, gắn cờ, ghi chú, Export JSON/SQL
   ========================================================================== */
(function (global) {
  'use strict';

  var API = global.AdminAPI;
  var $ = function (id) { return global.document.getElementById(id); };

  var FLAG_META = {
    none: { label: 'Bình thường', icon: '⚪', cls: 'flag-none' },
    attention: { label: 'Cần chú ý', icon: '🟡', cls: 'flag-attention' },
    review: { label: 'Xem xét lại', icon: '🔵', cls: 'flag-review' },
    urgent: { label: 'Gấp / Quan trọng', icon: '🔴', cls: 'flag-urgent' },
    resolved: { label: 'Đã xử lý', icon: '🟢', cls: 'flag-resolved' }
  };

  var state = {
    tab: 'slips', // 'slips' | 'templates' | 'logs'
    slips: [],
    templates: [],
    logs: [],
    logMonths: [],
    selectedSlipIds: new Set(),
    selectedTplIds: new Set(),
    slipFilter: { q: '', flag: 'all', trash: false },
    tplFilter: { q: '', flag: 'all', published: '', trash: false },
    logFilter: { month: '', q: '' },
    isDefaultPin: false
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtTime(iso) {
    if (!iso) return '—';
    try {
      var d = new Date(iso);
      return d.toLocaleString('vi-VN', { hour12: false });
    } catch (e) { return iso; }
  }

  function flagBadgeHTML(flag) {
    var m = FLAG_META[flag] || FLAG_META.none;
    return '<span class="flag-badge ' + m.cls + '">' + m.icon + ' ' + esc(m.label) + '</span>';
  }

  function toast(msg) {
    var old = $('admin-toast');
    if (old) old.remove();
    var el = global.document.createElement('div');
    el.id = 'admin-toast';
    el.className = 'admin-toast';
    el.textContent = msg;
    global.document.body.appendChild(el);
    global.setTimeout(function () { if (el.parentNode) el.remove(); }, 3500);
  }

  function setAuthVisible(isAuthed) {
    $('auth-gate').style.display = isAuthed ? 'none' : 'block';
    $('admin-workspace').style.display = isAuthed ? 'block' : 'none';
    $('btn-logout').style.display = isAuthed ? 'inline-flex' : 'none';
    $('auth-default-note').style.display = state.isDefaultPin ? 'block' : 'none';
  }

  function switchTab(tabName) {
    state.tab = tabName;
    global.document.querySelectorAll('.admin-tab-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    $('pane-slips').style.display = tabName === 'slips' ? 'block' : 'none';
    $('pane-templates').style.display = tabName === 'templates' ? 'block' : 'none';
    $('pane-logs').style.display = tabName === 'logs' ? 'block' : 'none';
    if (tabName === 'slips') loadSlips();
    else if (tabName === 'templates') loadTemplates();
    else loadLogs();
  }

  // =========================================================================
  // 1. TAB PHIEU KIEN
  // =========================================================================
  async function loadSlips() {
    try {
      var data = await API.listSlips({
        q: state.slipFilter.q,
        flag: state.slipFilter.flag,
        trash: state.slipFilter.trash ? '1' : '0'
      });
      state.slips = data.slips || [];
      // Giu lai cac ID da chon con nam trong danh sach hien tai
      var valid = new Set(state.slips.map(function (s) { return s.id; }));
      state.selectedSlipIds.forEach(function (id) { if (!valid.has(id)) state.selectedSlipIds.delete(id); });
      renderSlips();
    } catch (err) {
      if (err.code === 401) { setAuthVisible(false); return; }
      toast('Lỗi tải phiếu kiện: ' + err.message);
    }
  }

  function renderSlips() {
    var tbody = $('slips-tbody');
    var bulkBar = $('slips-bulk-bar');
    var selCount = state.selectedSlipIds.size;

    bulkBar.style.display = selCount > 0 ? 'flex' : 'none';
    $('slips-bulk-count').textContent = 'Đã chọn ' + selCount + ' phiếu';
    $('btn-slips-bulk-delete').style.display = state.slipFilter.trash ? 'none' : 'inline-flex';
    $('btn-slips-bulk-restore').style.display = state.slipFilter.trash ? 'inline-flex' : 'none';
    $('btn-slips-bulk-purge').style.display = state.slipFilter.trash ? 'inline-flex' : 'none';

    var allChecked = state.slips.length > 0 && state.slips.every(function (s) { return state.selectedSlipIds.has(s.id); });
    $('slips-select-all').checked = allChecked;

    if (state.slips.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="empty-state">Chưa có phiếu kiện nào khớp bộ lọc.</td></tr>';
      return;
    }

    tbody.innerHTML = state.slips.map(function (s) {
      var checked = state.selectedSlipIds.has(s.id);
      var reprintUrl = 'index.html?cat=shipping-label' +
        '&hd=' + encodeURIComponent(s.orderCode || '') +
        '&rec=' + encodeURIComponent(s.receiverName || '') +
        '&phone=' + encodeURIComponent(s.receiverPhone || '') +
        '&addr=' + encodeURIComponent(s.receiverAddress || '') +
        '&count=' + encodeURIComponent(String(s.parcelCount || 1));

      return '<tr class="' + (checked ? 'is-selected' : '') + '">' +
        '<td><input type="checkbox" class="row-check slip-row-check" data-id="' + esc(s.id) + '"' + (checked ? ' checked' : '') + '></td>' +
        '<td><div class="cell-title">HĐ ' + esc(s.orderCode || '---') + '</div><div class="cell-sub">' + esc(s.senderMode === 'none' ? 'Ẩn người gửi' : (s.senderName || 'DTL')) + '</div></td>' +
        '<td><div class="cell-title">' + esc(s.receiverName || '---') + '</div><div class="cell-sub">' + esc(s.receiverPhone || '---') + '</div></td>' +
        '<td>' + esc(s.receiverAddress || '---') + '</td>' +
        '<td><b>' + (s.parcelCount || 1) + '</b> kiện<div class="cell-sub">In ' + (s.printedCount || 0) + ' lần</div></td>' +
        '<td>' + flagBadgeHTML(s.flag) + '</td>' +
        '<td>' + (s.note ? '<div class="cell-note">' + esc(s.note) + '</div>' : '<span class="cell-sub">—</span>') + '</td>' +
        '<td>' +
          '<div class="cell-sub" style="margin-bottom:4px;">' + esc(fmtTime(s.updatedAt)) + '</div>' +
          '<div class="row-actions">' +
            (!s.deletedAt ? '<a class="admin-btn is-sm is-primary" href="' + reprintUrl + '" title="Mở sang Trang In với thông tin phiếu này">🖨 In lại</a>' : '') +
            '<button type="button" class="admin-btn is-sm btn-edit-slip" data-id="' + esc(s.id) + '">✏️ Sửa</button>' +
            (s.deletedAt
              ? '<button type="button" class="admin-btn is-sm btn-restore-slip" data-id="' + esc(s.id) + '">♻️ Khôi phục</button>'
              : '<button type="button" class="admin-btn is-sm is-danger btn-del-slip" data-id="' + esc(s.id) + '">🗑 Xóa</button>') +
          '</div>' +
        '</td>' +
      '</tr>';
    }).join('');
  }

  function openSlipModal(existing) {
    var isNew = !existing;
    var s = existing || {
      id: '',
      orderCode: '',
      receiverName: '',
      receiverPhone: '',
      receiverAddress: '',
      parcelCount: 1,
      senderMode: 'dtl',
      senderName: 'DTL',
      senderPhone: '0858105272',
      flag: 'none',
      note: ''
    };

    showModal(isNew ? 'Thêm phiếu kiện mới' : ('Sửa phiếu kiện HĐ ' + (s.orderCode || '')),
      '<div class="form-grid-2">' +
        '<div><label class="field-lbl">Mã hóa đơn (HĐ)</label><input class="admin-input" id="m-slip-hd" value="' + esc(s.orderCode) + '"></div>' +
        '<div><label class="field-lbl">Số kiện</label><input class="admin-input" id="m-slip-count" type="number" min="1" value="' + esc(s.parcelCount || 1) + '"></div>' +
      '</div>' +
      '<div class="form-grid-2">' +
        '<div><label class="field-lbl">Tên người nhận</label><input class="admin-input" id="m-slip-name" value="' + esc(s.receiverName) + '"></div>' +
        '<div><label class="field-lbl">SĐT nhận hàng</label><input class="admin-input" id="m-slip-phone" value="' + esc(s.receiverPhone) + '"></div>' +
      '</div>' +
      '<div><label class="field-lbl">Gửi về (Chành xe / Địa chỉ)</label><input class="admin-input" id="m-slip-addr" value="' + esc(s.receiverAddress) + '"></div>' +
      '<div class="form-grid-2">' +
        '<div><label class="field-lbl">Cờ đánh dấu</label>' + buildFlagSelectHTML('m-slip-flag', s.flag || 'none') + '</div>' +
        '<div><label class="field-lbl">Người gửi</label>' +
          '<select class="admin-select" id="m-slip-sender-mode">' +
            '<option value="dtl"' + (s.senderMode !== 'none' ? ' selected' : '') + '>DTL (0858 105 272)</option>' +
            '<option value="none"' + (s.senderMode === 'none' ? ' selected' : '') + '>Không để người gửi</option>' +
          '</select>' +
        '</div>' +
      '</div>' +
      '<div><label class="field-lbl">Ghi chú</label><textarea class="admin-textarea" id="m-slip-note" placeholder="Ghi chú chành xe, công nợ, nhắc nhở...">' + esc(s.note) + '</textarea></div>',
      async function () {
        var senderMode = $('m-slip-sender-mode').value;
        await API.saveSlip({
          id: s.id || undefined,
          orderCode: $('m-slip-hd').value.trim(),
          parcelCount: parseInt($('m-slip-count').value, 10) || 1,
          receiverName: $('m-slip-name').value.trim(),
          receiverPhone: $('m-slip-phone').value.trim(),
          receiverAddress: $('m-slip-addr').value.trim(),
          senderMode: senderMode,
          senderName: senderMode === 'none' ? '' : (s.senderName || 'DTL'),
          senderPhone: senderMode === 'none' ? '' : (s.senderPhone || '0858105272'),
          flag: $('m-slip-flag').value,
          note: $('m-slip-note').value
        });
        closeModal();
        toast(isNew ? 'Đã thêm phiếu kiện mới' : 'Đã cập nhật phiếu kiện');
        loadSlips();
      }
    );
  }

  function openBulkEditSlipsModal() {
    var ids = Array.from(state.selectedSlipIds);
    if (!ids.length) return;
    showModal('Sửa hàng loạt ' + ids.length + ' phiếu kiện đã chọn',
      '<p style="margin:0; font-size:12px; color:var(--text-muted);">Để trống ô nào thì giữ nguyên giá trị cũ của từng dòng.</p>' +
      '<div class="form-grid-2">' +
        '<div><label class="field-lbl">Đặt cờ hàng loạt</label>' +
          '<select class="admin-select" id="mb-slip-flag">' +
            '<option value="">— Không đổi cờ —</option>' +
            '<option value="none">⚪ Bình thường</option>' +
            '<option value="attention">🟡 Cần chú ý</option>' +
            '<option value="review">🔵 Xem xét lại</option>' +
            '<option value="urgent">🔴 Gấp / Quan trọng</option>' +
            '<option value="resolved">🟢 Đã xử lý</option>' +
          '</select>' +
        '</div>' +
        '<div><label class="field-lbl">Đổi số kiện chung</label><input class="admin-input" id="mb-slip-count" type="number" min="1" placeholder="Để trống nếu giữ nguyên"></div>' +
      '</div>' +
      '<div><label class="field-lbl">Đổi điểm Gửi về / Chành xe chung</label><input class="admin-input" id="mb-slip-addr" placeholder="Để trống nếu giữ nguyên"></div>' +
      '<div class="form-grid-2">' +
        '<div><label class="field-lbl">Cách cập nhật ghi chú</label>' +
          '<select class="admin-select" id="mb-slip-note-mode">' +
            '<option value="">— Không đổi ghi chú —</option>' +
            '<option value="append">Nối thêm vào ghi chú cũ</option>' +
            '<option value="replace">Ghi đè toàn bộ ghi chú</option>' +
          '</select>' +
        '</div>' +
        '<div><label class="field-lbl">Nội dung ghi chú</label><input class="admin-input" id="mb-slip-note" placeholder="Nhập nội dung ghi chú..."></div>' +
      '</div>',
      async function () {
        var patch = {};
        if ($('mb-slip-flag').value) patch.flag = $('mb-slip-flag').value;
        if ($('mb-slip-count').value) patch.parcelCount = parseInt($('mb-slip-count').value, 10);
        if ($('mb-slip-addr').value.trim()) patch.receiverAddress = $('mb-slip-addr').value.trim();
        var nMode = $('mb-slip-note-mode').value;
        if (nMode) {
          patch.noteMode = nMode;
          patch.note = $('mb-slip-note').value;
        }
        if (Object.keys(patch).length === 0) {
          closeModal();
          return;
        }
        await API.bulkSlips(ids, patch);
        closeModal();
        toast('Đã cập nhật ' + ids.length + ' phiếu kiện');
        loadSlips();
      }
    );
  }

  // =========================================================================
  // 2. TAB MAU TEM
  // =========================================================================
  async function loadTemplates() {
    try {
      var data = await API.listTemplates({
        q: state.tplFilter.q,
        flag: state.tplFilter.flag,
        published: state.tplFilter.published,
        trash: state.tplFilter.trash ? '1' : '0'
      });
      state.templates = data.templates || [];
      var valid = new Set(state.templates.map(function (t) { return t.id; }));
      state.selectedTplIds.forEach(function (id) { if (!valid.has(id)) state.selectedTplIds.delete(id); });
      renderTemplates();
    } catch (err) {
      if (err.code === 401) { setAuthVisible(false); return; }
      toast('Lỗi tải mẫu tem: ' + err.message);
    }
  }

  function renderTemplates() {
    var tbody = $('tpls-tbody');
    var bulkBar = $('tpls-bulk-bar');
    var selCount = state.selectedTplIds.size;

    bulkBar.style.display = selCount > 0 ? 'flex' : 'none';
    $('tpls-bulk-count').textContent = 'Đã chọn ' + selCount + ' mẫu';
    $('btn-tpls-bulk-delete').style.display = state.tplFilter.trash ? 'none' : 'inline-flex';
    $('btn-tpls-bulk-restore').style.display = state.tplFilter.trash ? 'inline-flex' : 'none';
    $('btn-tpls-bulk-purge').style.display = state.tplFilter.trash ? 'inline-flex' : 'none';

    var allChecked = state.templates.length > 0 && state.templates.every(function (t) { return state.selectedTplIds.has(t.id); });
    $('tpls-select-all').checked = allChecked;

    if (state.templates.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-state">Chưa có mẫu tem nào trong database.</td></tr>';
      return;
    }

    tbody.innerHTML = state.templates.map(function (t) {
      var checked = state.selectedTplIds.has(t.id);
      return '<tr class="' + (checked ? 'is-selected' : '') + '">' +
        '<td><input type="checkbox" class="row-check tpl-row-check" data-id="' + esc(t.id) + '"' + (checked ? ' checked' : '') + '></td>' +
        '<td><div class="cell-title">' + esc(t.name) + '</div><div class="cell-sub">' + esc(t.id) + ' • ' + esc(t.category) + '</div></td>' +
        '<td><b>' + esc(t.widthMm) + ' × ' + esc(t.heightMm) + '</b> mm</td>' +
        '<td><span class="pub-badge ' + (t.isPublished ? 'is-on' : 'is-off') + '">' + (t.isPublished ? '✓ Đang xuất bản' : 'Nháp') + '</span></td>' +
        '<td>' + flagBadgeHTML(t.flag) + '</td>' +
        '<td>' + (t.note ? '<div class="cell-note">' + esc(t.note) + '</div>' : '<span class="cell-sub">—</span>') + '</td>' +
        '<td>' +
          '<div class="cell-sub" style="margin-bottom:4px;">' + esc(fmtTime(t.updatedAt)) + '</div>' +
          '<div class="row-actions">' +
            '<a class="admin-btn is-sm" href="designer.html" title="Mở trình thiết kế">🎨 Designer</a>' +
            '<button type="button" class="admin-btn is-sm btn-edit-tpl" data-id="' + esc(t.id) + '">✏️ Ghi chú / Cờ</button>' +
            (t.deletedAt
              ? '<button type="button" class="admin-btn is-sm btn-restore-tpl" data-id="' + esc(t.id) + '">♻️ Khôi phục</button>'
              : '<button type="button" class="admin-btn is-sm is-danger btn-del-tpl" data-id="' + esc(t.id) + '">🗑 Xóa</button>') +
          '</div>' +
        '</td>' +
      '</tr>';
    }).join('');
  }

  function openTemplateMetaModal(tpl) {
    showModal('Cập nhật mẫu: ' + tpl.name,
      '<div><label class="field-lbl">Cờ đánh dấu</label>' + buildFlagSelectHTML('m-tpl-flag', tpl.flag || 'none') + '</div>' +
      '<div><label class="field-lbl">Xuất bản lên Trang In cho nhân viên</label>' +
        '<select class="admin-select" id="m-tpl-pub">' +
          '<option value="1"' + (tpl.isPublished ? ' selected' : '') + '>Bật — Hiển thị trên Trang In</option>' +
          '<option value="0"' + (!tpl.isPublished ? ' selected' : '') + '>Tắt — Chỉ lưu nháp</option>' +
        '</select>' +
      '</div>' +
      '<div><label class="field-lbl">Ghi chú</label><textarea class="admin-textarea" id="m-tpl-note">' + esc(tpl.note || '') + '</textarea></div>',
      async function () {
        await API.bulkTemplates([tpl.id], {
          flag: $('m-tpl-flag').value,
          isPublished: $('m-tpl-pub').value === '1',
          note: $('m-tpl-note').value,
          noteMode: 'replace'
        });
        closeModal();
        toast('Đã cập nhật mẫu tem');
        loadTemplates();
      }
    );
  }

  // =========================================================================
  // 3. TAB LOG IN & EXPORT
  // =========================================================================
  async function loadLogs() {
    try {
      var data = await API.listLogs({
        month: state.logFilter.month,
        q: state.logFilter.q,
        limit: 200
      });
      state.logs = data.entries || [];
      state.logMonths = data.months || [];
      renderLogs(data.month);
    } catch (err) {
      if (err.code === 401) { setAuthVisible(false); return; }
      toast('Lỗi tải log: ' + err.message);
    }
  }

  function renderLogs(activeMonth) {
    var sel = $('log-month-select');
    var months = state.logMonths.length ? state.logMonths : (activeMonth ? [activeMonth] : []);
    sel.innerHTML = months.map(function (m) {
      return '<option value="' + esc(m) + '"' + (m === activeMonth ? ' selected' : '') + '>Tháng ' + esc(m) + '</option>';
    }).join('');

    var tbody = $('logs-tbody');
    if (state.logs.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">Chưa có dòng log in nào trong tháng này.</td></tr>';
      return;
    }

    tbody.innerHTML = state.logs.map(function (entry) {
      return '<tr>' +
        '<td>' + esc(fmtTime(entry.ts)) + '</td>' +
        '<td>' + esc(entry.source || '—') + '</td>' +
        '<td><b>' + esc(entry.category || entry.templateName || '—') + '</b>' + (entry.orderCode ? ' (HĐ ' + esc(entry.orderCode) + ')' : '') + '</td>' +
        '<td>' + esc(entry.printer || '—') + '</td>' +
        '<td>' + esc(entry.count != null ? entry.count : '—') + '</td>' +
        '<td>' + esc(entry.status || '—') + (entry.summary ? '<div class="cell-sub">' + esc(entry.summary) + '</div>' : '') + (entry.error ? '<div class="cell-sub" style="color:var(--danger);">' + esc(entry.error) + '</div>' : '') + '</td>' +
      '</tr>';
    }).join('');
  }

  // =========================================================================
  // MODAL HELPERS & INIT
  // =========================================================================
  var currentModalSave = null;

  function buildFlagSelectHTML(id, current) {
    return '<select class="admin-select" id="' + id + '">' +
      Object.keys(FLAG_META).map(function (k) {
        return '<option value="' + k + '"' + (current === k ? ' selected' : '') + '>' + FLAG_META[k].icon + ' ' + FLAG_META[k].label + '</option>';
      }).join('') +
    '</select>';
  }

  function showModal(title, bodyHTML, onSave) {
    $('admin-modal-title').textContent = title;
    $('admin-modal-body').innerHTML = bodyHTML;
    currentModalSave = onSave;
    $('admin-modal-backdrop').classList.add('open');
  }

  function closeModal() {
    $('admin-modal-backdrop').classList.remove('open');
    currentModalSave = null;
  }

  function bindEvents() {
    // Theme
    var themeBtn = $('btn-admin-theme');
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        var cur = global.document.documentElement.getAttribute('data-theme');
        var next = cur === 'dark' ? 'light' : 'dark';
        global.document.documentElement.setAttribute('data-theme', next);
        try { global.localStorage.setItem('tem.theme', next); } catch (e) {}
      });
    }

    // Login
    $('auth-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      $('auth-error').textContent = '';
      var pin = $('auth-pin-input').value.trim();
      try {
        var res = await API.login(pin);
        state.isDefaultPin = !!res.isDefaultPin;
        $('auth-pin-input').value = '';
        setAuthVisible(true);
        switchTab(state.tab);
      } catch (err) {
        $('auth-error').textContent = err.message;
      }
    });

    $('btn-logout').addEventListener('click', function () {
      API.logout().finally(function () { setAuthVisible(false); });
    });

    // Tabs
    global.document.querySelectorAll('.admin-tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { switchTab(btn.dataset.tab); });
    });

    // Modal
    $('admin-modal-close').addEventListener('click', closeModal);
    $('admin-modal-cancel').addEventListener('click', closeModal);
    $('admin-modal-save').addEventListener('click', function () {
      if (currentModalSave) {
        Promise.resolve(currentModalSave()).catch(function (err) {
          toast('Lỗi: ' + err.message);
        });
      }
    });

    // Slips Filters & Actions
    $('slip-search').addEventListener('input', function (e) { state.slipFilter.q = e.target.value; loadSlips(); });
    $('slip-flag-filter').addEventListener('change', function (e) { state.slipFilter.flag = e.target.value; loadSlips(); });
    $('slip-trash-toggle').addEventListener('click', function () {
      state.slipFilter.trash = !state.slipFilter.trash;
      $('slip-trash-toggle').textContent = state.slipFilter.trash ? '📋 Xem phiếu hoạt động' : '🗑 Thùng rác';
      state.selectedSlipIds.clear();
      loadSlips();
    });
    $('btn-add-slip').addEventListener('click', function () { openSlipModal(null); });

    $('slips-select-all').addEventListener('change', function (e) {
      if (e.target.checked) state.slips.forEach(function (s) { state.selectedSlipIds.add(s.id); });
      else state.selectedSlipIds.clear();
      renderSlips();
    });

    $('slips-tbody').addEventListener('change', function (e) {
      if (e.target.classList.contains('slip-row-check')) {
        var id = e.target.dataset.id;
        if (e.target.checked) state.selectedSlipIds.add(id);
        else state.selectedSlipIds.delete(id);
        renderSlips();
      }
    });

    $('slips-tbody').addEventListener('click', async function (e) {
      var editBtn = e.target.closest('.btn-edit-slip');
      if (editBtn) {
        var slip = state.slips.find(function (s) { return s.id === editBtn.dataset.id; });
        if (slip) openSlipModal(slip);
        return;
      }
      var delBtn = e.target.closest('.btn-del-slip');
      if (delBtn) {
        await API.bulkSlips([delBtn.dataset.id], { action: 'delete' });
        toast('Đã chuyển phiếu vào thùng rác');
        loadSlips();
        return;
      }
      var resBtn = e.target.closest('.btn-restore-slip');
      if (resBtn) {
        await API.bulkSlips([resBtn.dataset.id], { action: 'restore' });
        toast('Đã khôi phục phiếu kiện');
        loadSlips();
      }
    });

    // Bulk Slips
    $('btn-slips-bulk-flag').addEventListener('click', async function () {
      var ids = Array.from(state.selectedSlipIds);
      if (!ids.length) return;
      await API.bulkSlips(ids, { flag: $('slips-bulk-flag-select').value });
      toast('Đã gắn cờ cho ' + ids.length + ' phiếu');
      loadSlips();
    });
    $('btn-slips-bulk-note').addEventListener('click', async function () {
      var ids = Array.from(state.selectedSlipIds);
      if (!ids.length) return;
      await API.bulkSlips(ids, {
        note: $('slips-bulk-note-input').value,
        noteMode: $('slips-bulk-note-mode').value
      });
      $('slips-bulk-note-input').value = '';
      toast('Đã cập nhật ghi chú cho ' + ids.length + ' phiếu');
      loadSlips();
    });
    $('btn-slips-bulk-edit').addEventListener('click', openBulkEditSlipsModal);
    $('btn-slips-bulk-delete').addEventListener('click', async function () {
      var ids = Array.from(state.selectedSlipIds);
      if (!ids.length) return;
      await API.bulkSlips(ids, { action: 'delete' });
      state.selectedSlipIds.clear();
      toast('Đã chuyển ' + ids.length + ' phiếu vào thùng rác');
      loadSlips();
    });
    $('btn-slips-bulk-restore').addEventListener('click', async function () {
      var ids = Array.from(state.selectedSlipIds);
      if (!ids.length) return;
      await API.bulkSlips(ids, { action: 'restore' });
      state.selectedSlipIds.clear();
      toast('Đã khôi phục ' + ids.length + ' phiếu');
      loadSlips();
    });
    $('btn-slips-bulk-purge').addEventListener('click', async function () {
      var ids = Array.from(state.selectedSlipIds);
      if (!ids.length || !global.confirm('Xóa vĩnh viễn ' + ids.length + ' phiếu đã chọn? Không thể hoàn tác!')) return;
      await API.bulkSlips(ids, { action: 'purge' });
      state.selectedSlipIds.clear();
      toast('Đã xóa vĩnh viễn ' + ids.length + ' phiếu');
      loadSlips();
    });

    // Templates Filters & Actions
    $('tpl-search').addEventListener('input', function (e) { state.tplFilter.q = e.target.value; loadTemplates(); });
    $('tpl-flag-filter').addEventListener('change', function (e) { state.tplFilter.flag = e.target.value; loadTemplates(); });
    $('tpl-pub-filter').addEventListener('change', function (e) { state.tplFilter.published = e.target.value; loadTemplates(); });
    $('tpl-trash-toggle').addEventListener('click', function () {
      state.tplFilter.trash = !state.tplFilter.trash;
      $('tpl-trash-toggle').textContent = state.tplFilter.trash ? '📋 Xem mẫu hoạt động' : '🗑 Thùng rác';
      state.selectedTplIds.clear();
      loadTemplates();
    });

    $('tpls-select-all').addEventListener('change', function (e) {
      if (e.target.checked) state.templates.forEach(function (t) { state.selectedTplIds.add(t.id); });
      else state.selectedTplIds.clear();
      renderTemplates();
    });

    $('tpls-tbody').addEventListener('change', function (e) {
      if (e.target.classList.contains('tpl-row-check')) {
        var id = e.target.dataset.id;
        if (e.target.checked) state.selectedTplIds.add(id);
        else state.selectedTplIds.delete(id);
        renderTemplates();
      }
    });

    $('tpls-tbody').addEventListener('click', async function (e) {
      var editBtn = e.target.closest('.btn-edit-tpl');
      if (editBtn) {
        var tpl = state.templates.find(function (t) { return t.id === editBtn.dataset.id; });
        if (tpl) openTemplateMetaModal(tpl);
        return;
      }
      var delBtn = e.target.closest('.btn-del-tpl');
      if (delBtn) {
        await API.bulkTemplates([delBtn.dataset.id], { action: 'delete' });
        toast('Đã chuyển mẫu vào thùng rác');
        loadTemplates();
        return;
      }
      var resBtn = e.target.closest('.btn-restore-tpl');
      if (resBtn) {
        await API.bulkTemplates([resBtn.dataset.id], { action: 'restore' });
        toast('Đã khôi phục mẫu tem');
        loadTemplates();
      }
    });

    // Bulk Templates
    $('btn-tpls-bulk-flag').addEventListener('click', async function () {
      var ids = Array.from(state.selectedTplIds);
      if (!ids.length) return;
      await API.bulkTemplates(ids, { flag: $('tpls-bulk-flag-select').value });
      toast('Đã gắn cờ cho ' + ids.length + ' mẫu');
      loadTemplates();
    });
    $('btn-tpls-bulk-note').addEventListener('click', async function () {
      var ids = Array.from(state.selectedTplIds);
      if (!ids.length) return;
      await API.bulkTemplates(ids, {
        note: $('tpls-bulk-note-input').value,
        noteMode: $('tpls-bulk-note-mode').value
      });
      $('tpls-bulk-note-input').value = '';
      toast('Đã cập nhật ghi chú cho ' + ids.length + ' mẫu');
      loadTemplates();
    });
    $('btn-tpls-bulk-pub').addEventListener('click', async function () {
      var ids = Array.from(state.selectedTplIds);
      if (!ids.length) return;
      await API.bulkTemplates(ids, { isPublished: true });
      toast('Đã xuất bản ' + ids.length + ' mẫu lên Trang In');
      loadTemplates();
    });
    $('btn-tpls-bulk-unpub').addEventListener('click', async function () {
      var ids = Array.from(state.selectedTplIds);
      if (!ids.length) return;
      await API.bulkTemplates(ids, { isPublished: false });
      toast('Đã gỡ xuất bản ' + ids.length + ' mẫu');
      loadTemplates();
    });
    $('btn-tpls-bulk-delete').addEventListener('click', async function () {
      var ids = Array.from(state.selectedTplIds);
      if (!ids.length) return;
      await API.bulkTemplates(ids, { action: 'delete' });
      state.selectedTplIds.clear();
      toast('Đã chuyển ' + ids.length + ' mẫu vào thùng rác');
      loadTemplates();
    });
    $('btn-tpls-bulk-restore').addEventListener('click', async function () {
      var ids = Array.from(state.selectedTplIds);
      if (!ids.length) return;
      await API.bulkTemplates(ids, { action: 'restore' });
      state.selectedTplIds.clear();
      toast('Đã khôi phục ' + ids.length + ' mẫu');
      loadTemplates();
    });
    $('btn-tpls-bulk-purge').addEventListener('click', async function () {
      var ids = Array.from(state.selectedTplIds);
      if (!ids.length || !global.confirm('Xóa vĩnh viễn ' + ids.length + ' mẫu đã chọn?')) return;
      await API.bulkTemplates(ids, { action: 'purge' });
      state.selectedTplIds.clear();
      toast('Đã xóa vĩnh viễn ' + ids.length + ' mẫu');
      loadTemplates();
    });

    // Logs & Export & Change PIN
    $('log-month-select').addEventListener('change', function (e) { state.logFilter.month = e.target.value; loadLogs(); });
    $('log-search').addEventListener('input', function (e) { state.logFilter.q = e.target.value; loadLogs(); });
    $('btn-refresh-logs').addEventListener('click', loadLogs);

    $('btn-export-json').addEventListener('click', function () {
      global.window.location.href = API.getExportUrl('json');
    });
    $('btn-export-sql').addEventListener('click', function () {
      global.window.location.href = API.getExportUrl('sql');
    });
    $('btn-import-json').addEventListener('click', function () {
      $('file-import-bundle').click();
    });
    $('file-import-bundle').addEventListener('change', async function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        var text = await file.text();
        var bundle = JSON.parse(text);
        var res = await API.importBundle(bundle);
        toast('Đã import ' + res.importedTemplates + ' mẫu tem và ' + res.importedSlips + ' phiếu kiện');
        e.target.value = '';
      } catch (err) {
        toast('Lỗi import JSON: ' + err.message);
      }
    });

    $('change-pin-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var oldPin = $('pin-old').value;
      var newPin = $('pin-new').value;
      var confirmPin = $('pin-confirm').value;
      if (newPin !== confirmPin) {
        toast('Mã PIN mới nhập lại không khớp!');
        return;
      }
      try {
        await API.changePin(oldPin, newPin);
        state.isDefaultPin = false;
        $('pin-old').value = '';
        $('pin-new').value = '';
        $('pin-confirm').value = '';
        toast('Đã đổi mã PIN quản trị thành công!');
      } catch (err) {
        toast('Lỗi đổi PIN: ' + err.message);
      }
    });
  }

  async function init() {
    bindEvents();
    try {
      var st = await API.authStatus();
      state.isDefaultPin = !!st.isDefaultPin;
      setAuthVisible(!!st.authenticated);
      if (st.authenticated) {
        switchTab('slips');
      }
    } catch (e) {
      setAuthVisible(false);
    }
  }

  init();
})(window);
