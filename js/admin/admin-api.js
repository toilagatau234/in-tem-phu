/* ==========================================================================
   admin-api.js — Giao tiếp API quản trị Database & Xác thực PIN
   ========================================================================== */
(function (global) {
  'use strict';

  var TOKEN_STORAGE_KEY = 'dtl_admin_session_token';

  function getToken() {
    try { return global.sessionStorage.getItem(TOKEN_STORAGE_KEY) || ''; } catch (e) { return ''; }
  }

  function setToken(tok) {
    try {
      if (tok) global.sessionStorage.setItem(TOKEN_STORAGE_KEY, tok);
      else global.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch (e) {}
  }

  function apiBase() {
    if (global.location && global.location.protocol && global.location.protocol.startsWith('http')) {
      return '';
    }
    return 'http://localhost:3000';
  }

  async function request(path, opts) {
    opts = opts || {};
    var headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    var tok = getToken();
    if (tok) headers.Authorization = 'Bearer ' + tok;

    var res = await global.fetch(apiBase() + path, Object.assign({}, opts, { headers: headers }));
    var data = null;
    try { data = await res.json(); } catch (e) {}
    if (res.status === 401) {
      setToken('');
      var err401 = new Error((data && data.error) || 'Chưa đăng nhập hoặc hết phiên');
      err401.code = 401;
      throw err401;
    }
    if (res.status === 404) {
      throw new Error('API quản trị chưa được nạp trên server đang chạy (HTTP 404). Hãy chạy 3-Tat-Tram-In.bat rồi mở lại 1-Khoi-Dong-Tram-In.bat!');
    }
    if (!res.ok || (data && data.success === false)) {
      throw new Error((data && data.error) || ('HTTP ' + res.status));
    }
    return data;
  }

  global.AdminAPI = {
    getToken: getToken,
    setToken: setToken,
    apiBase: apiBase,
    authStatus: function () { return request('/api/admin/auth/status'); },
    login: function (pin) {
      return request('/api/admin/auth/login', { method: 'POST', body: JSON.stringify({ pin: pin }) })
        .then(function (d) { if (d && d.token) setToken(d.token); return d; });
    },
    logout: function () {
      return request('/api/admin/auth/logout', { method: 'POST', body: '{}' })
        .finally(function () { setToken(''); });
    },
    changePin: function (oldPin, newPin) {
      return request('/api/admin/auth/change-pin', {
        method: 'POST',
        body: JSON.stringify({ oldPin: oldPin, newPin: newPin })
      });
    },
    listSlips: function (params) {
      var qs = new URLSearchParams(params || {}).toString();
      return request('/api/admin/shipping-slips' + (qs ? '?' + qs : ''));
    },
    saveSlip: function (slip) {
      return request('/api/admin/shipping-slips', { method: 'POST', body: JSON.stringify(slip) });
    },
    bulkSlips: function (ids, patch) {
      return request('/api/admin/shipping-slips/bulk', {
        method: 'PATCH',
        body: JSON.stringify({ ids: ids, patch: patch })
      });
    },
    listTemplates: function (params) {
      var qs = new URLSearchParams(params || {}).toString();
      return request('/api/admin/templates' + (qs ? '?' + qs : ''));
    },
    bulkTemplates: function (ids, patch) {
      return request('/api/admin/templates/bulk', {
        method: 'PATCH',
        body: JSON.stringify({ ids: ids, patch: patch })
      });
    },
    listLogs: function (params) {
      var qs = new URLSearchParams(params || {}).toString();
      return request('/api/admin/logs' + (qs ? '?' + qs : ''));
    },
    importBundle: function (bundleObj) {
      return request('/api/admin/import', { method: 'POST', body: JSON.stringify(bundleObj) });
    },
    getExportUrl: function (format) {
      return apiBase() + '/api/admin/export?format=' + encodeURIComponent(format) + '&token=' + encodeURIComponent(getToken());
    }
  };
})(window);
