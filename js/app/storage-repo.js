/* ==========================================================================
   storage-repo.js — Tầng trung gian lưu trữ (LocalStorage hiện tại & DB Bước 2)
   ========================================================================== */
(function (global) {
  'use strict';

  var App = global.TEMApp = global.TEMApp || {};
  var STORAGE_KEY = 'warehouse_label_state_v3';

  function getApiBaseUrl() {
    return global.__SERVER_API_URL__ || '';
  }

  function getPref(key, fallback) {
    try {
      var val = global.localStorage.getItem(key);
      return val === null ? fallback : val;
    } catch (e) {
      return fallback;
    }
  }

  function setPref(key, value) {
    try {
      global.localStorage.setItem(key, String(value));
    } catch (e) {}
  }

  function loadAppState() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveAppState(stateObj) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(stateObj));
    } catch (e) {}
  }

  function canReachServer() {
    var isHttp = global.location && global.location.protocol && global.location.protocol.startsWith('http');
    return !!(isHttp || global.__SERVER_AVAILABLE__);
  }

  function postQuietly(endpoint, payload) {
    if (!canReachServer()) return Promise.resolve(null);
    var fetchFn = global.fetch || (typeof fetch === 'function' ? fetch : null);
    if (!fetchFn) return Promise.resolve(null);
    return fetchFn(getApiBaseUrl() + endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {})
    }).then(function (r) { return r.json(); }).catch(function () { return null; });
  }

  /**
   * Tự động lưu / cập nhật Phiếu kiện vào SQLite (warehouse.db) khi bấm in.
   */
  function saveShippingSlipRecord(slipData) {
    return postQuietly('/api/shipping-slips/record', slipData);
  }

  /**
   * Ghi log sự kiện in A4 trên Desktop vào logs/print-YYYY-MM.jsonl.
   */
  function recordPrintLog(entry) {
    return postQuietly('/api/print-logs', entry);
  }

  App.Repo = {
    STORAGE_KEY: STORAGE_KEY,
    getApiBaseUrl: getApiBaseUrl,
    getPref: getPref,
    setPref: setPref,
    loadAppState: loadAppState,
    saveAppState: saveAppState,
    saveShippingSlipRecord: saveShippingSlipRecord,
    recordPrintLog: recordPrintLog
  };
})(window);
