/**
 * lib/admin-routes.js — Định tuyến API cho Database, Log in ấn & Trang quản trị admin.html
 */
'use strict';

function sendJson(res, statusCode, obj) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(JSON.stringify(obj));
}

function sendCorsPreflight(res) {
  res.writeHead(204, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end();
}

function createAdminRequestHandler({ db, auth, readJsonBody, broadcastSSE }) {
  return async function handleDbAndAdminRoutes(req, res) {
    const parsedUrl = new URL(req.url || '/', `http://${(req.headers && req.headers.host) || 'localhost'}`);
    const pathname = parsedUrl.pathname;

    // 1. Public recording endpoints (phục vụ nhân viên bấm In trên index.html không cần PIN)
    if (pathname === '/api/shipping-slips/record') {
      if (req.method === 'OPTIONS') { sendCorsPreflight(res); return true; }
      if (req.method === 'POST') {
        try {
          const payload = await readJsonBody(req, 1024 * 1024);
          let slips = [];
          if (payload && payload.mode === 'mixed' && Array.isArray(payload.mixedItems)) {
            slips = db.recordShippingPrintFromJob(Object.assign({ category: 'shipping-label' }, payload));
          } else {
            slips = [db.saveShippingSlip(payload, { upsertByOrder: true, incrementPrint: payload.incrementPrint !== false })];
          }
          sendJson(res, 200, { success: true, slips });
        } catch (err) {
          sendJson(res, 400, { success: false, error: err.message });
        }
        return true;
      }
    }

    if (pathname === '/api/print-logs') {
      if (req.method === 'OPTIONS') { sendCorsPreflight(res); return true; }
      if (req.method === 'POST') {
        try {
          const payload = await readJsonBody(req, 512 * 1024);
          const logged = db.appendPrintLog(Object.assign({ source: 'client' }, payload || {}));
          sendJson(res, 200, { success: true, logged });
        } catch (err) {
          sendJson(res, 400, { success: false, error: err.message });
        }
        return true;
      }
    }

    // 2. Các route quản trị /api/admin/*
    if (!pathname.startsWith('/api/admin')) {
      return false;
    }

    if (req.method === 'OPTIONS') {
      sendCorsPreflight(res);
      return true;
    }

    // Auth endpoints (không chặn token ở status/login/logout)
    if (pathname === '/api/admin/auth/status' && req.method === 'GET') {
      sendJson(res, 200, Object.assign({ success: true }, auth.getStatus(req)));
      return true;
    }

    if (pathname === '/api/admin/auth/login' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req, 64 * 1024);
        const session = auth.login(body && body.pin);
        if (!session) {
          sendJson(res, 401, { success: false, error: 'Mã PIN / mật khẩu không đúng!' });
          return true;
        }
        sendJson(res, 200, Object.assign({ success: true }, session));
      } catch (err) {
        sendJson(res, 400, { success: false, error: err.message });
      }
      return true;
    }

    if (pathname === '/api/admin/auth/logout' && req.method === 'POST') {
      auth.logout(req);
      sendJson(res, 200, { success: true });
      return true;
    }

    // Bảo vệ tất cả API quản trị còn lại bằng Token
    if (!auth.isAuthorized(req)) {
      sendJson(res, 401, { success: false, error: 'Phiên đăng nhập hết hạn hoặc chưa xác thực PIN quản trị.' });
      return true;
    }

    if (pathname === '/api/admin/auth/change-pin' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req, 64 * 1024);
        const out = auth.changePin(body.oldPin, body.newPin);
        sendJson(res, 200, out);
      } catch (err) {
        sendJson(res, 400, { success: false, error: err.message });
      }
      return true;
    }

    // Shipping Slips CRUD & Bulk
    if (pathname === '/api/admin/shipping-slips') {
      if (req.method === 'GET') {
        const slips = db.listShippingSlips({
          q: parsedUrl.searchParams.get('q') || '',
          flag: parsedUrl.searchParams.get('flag') || 'all',
          onlyDeleted: parsedUrl.searchParams.get('trash') === '1',
          includeDeleted: parsedUrl.searchParams.get('includeDeleted') === '1',
          limit: parsedUrl.searchParams.get('limit') || 500
        });
        sendJson(res, 200, { success: true, slips });
        return true;
      }

      if (req.method === 'POST') {
        try {
          const body = await readJsonBody(req, 1024 * 1024);
          const slip = db.saveShippingSlip(body, { incrementPrint: false });
          sendJson(res, 200, { success: true, slip });
        } catch (err) {
          sendJson(res, 400, { success: false, error: err.message });
        }
        return true;
      }

      if (req.method === 'DELETE') {
        try {
          const body = await readJsonBody(req, 512 * 1024);
          const ids = Array.isArray(body.ids) ? body.ids : (parsedUrl.searchParams.get('id') ? [parsedUrl.searchParams.get('id')] : []);
          const action = body.hard ? 'purge' : 'delete';
          const result = db.bulkUpdateShippingSlips(ids, { action });
          sendJson(res, 200, Object.assign({ success: true }, result));
        } catch (err) {
          sendJson(res, 400, { success: false, error: err.message });
        }
        return true;
      }
    }

    if (pathname === '/api/admin/shipping-slips/bulk' && req.method === 'PATCH') {
      try {
        const body = await readJsonBody(req, 1024 * 1024);
        const ids = Array.isArray(body.ids) ? body.ids : [];
        const patch = body.patch || body;
        const result = db.bulkUpdateShippingSlips(ids, patch);
        sendJson(res, 200, Object.assign({ success: true }, result));
      } catch (err) {
        sendJson(res, 400, { success: false, error: err.message });
      }
      return true;
    }

    // Label Templates CRUD & Bulk
    if (pathname === '/api/admin/templates') {
      if (req.method === 'GET') {
        const templates = db.listTemplates({
          q: parsedUrl.searchParams.get('q') || '',
          flag: parsedUrl.searchParams.get('flag') || 'all',
          published: parsedUrl.searchParams.get('published'),
          onlyDeleted: parsedUrl.searchParams.get('trash') === '1',
          includeDeleted: parsedUrl.searchParams.get('includeDeleted') === '1'
        });
        sendJson(res, 200, { success: true, templates });
        return true;
      }

      if (req.method === 'DELETE') {
        try {
          const body = await readJsonBody(req, 512 * 1024);
          const ids = Array.isArray(body.ids) ? body.ids : [];
          const result = db.bulkUpdateTemplates(ids, { action: body.hard ? 'purge' : 'delete' });
          if (typeof broadcastSSE === 'function') {
            broadcastSSE({ type: 'TEMPLATES_UPDATED', action: 'bulk-delete', time: new Date().toLocaleTimeString('vi-VN') });
          }
          sendJson(res, 200, Object.assign({ success: true }, result));
        } catch (err) {
          sendJson(res, 400, { success: false, error: err.message });
        }
        return true;
      }
    }

    if (pathname === '/api/admin/templates/bulk' && req.method === 'PATCH') {
      try {
        const body = await readJsonBody(req, 1024 * 1024);
        const ids = Array.isArray(body.ids) ? body.ids : [];
        const patch = body.patch || body;
        const result = db.bulkUpdateTemplates(ids, patch);
        if (typeof broadcastSSE === 'function') {
          broadcastSSE({ type: 'TEMPLATES_UPDATED', action: 'bulk-update', time: new Date().toLocaleTimeString('vi-VN') });
        }
        sendJson(res, 200, Object.assign({ success: true }, result));
      } catch (err) {
        sendJson(res, 400, { success: false, error: err.message });
      }
      return true;
    }

    // Print Logs viewer
    if (pathname === '/api/admin/logs' && req.method === 'GET') {
      const logData = db.readPrintLogs({
        month: parsedUrl.searchParams.get('month') || '',
        q: parsedUrl.searchParams.get('q') || '',
        limit: parsedUrl.searchParams.get('limit') || 200
      });
      sendJson(res, 200, Object.assign({ success: true }, logData));
      return true;
    }

    // Export Bundle (.json & .sql MySQL/phpMyAdmin)
    if (pathname === '/api/admin/export' && req.method === 'GET') {
      const format = (parsedUrl.searchParams.get('format') || 'json').toLowerCase();
      const stamp = new Date().toISOString().slice(0, 10);
      if (format === 'sql') {
        const sqlContent = db.exportMysqlSql();
        res.writeHead(200, {
          'Content-Type': 'application/sql; charset=utf-8',
          'Content-Disposition': `attachment; filename="in-tem-phu-mysql-${stamp}.sql"`,
          'Access-Control-Allow-Origin': '*'
        });
        res.end(sqlContent);
        return true;
      }
      const bundle = db.exportBundleJson();
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="in-tem-phu-backup-${stamp}.json"`,
        'Access-Control-Allow-Origin': '*'
      });
      res.end(JSON.stringify(bundle, null, 2));
      return true;
    }

    // Import Bundle JSON
    if (pathname === '/api/admin/import' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req, 20 * 1024 * 1024);
        const result = db.importBundleJson(body);
        if (typeof broadcastSSE === 'function') {
          broadcastSSE({ type: 'TEMPLATES_UPDATED', action: 'import', time: new Date().toLocaleTimeString('vi-VN') });
        }
        sendJson(res, 200, Object.assign({ success: true }, result));
      } catch (err) {
        sendJson(res, 400, { success: false, error: err.message });
      }
      return true;
    }

    sendJson(res, 404, { success: false, error: 'Endpoint quản trị không tồn tại' });
    return true;
  };
}

module.exports = { createAdminRequestHandler };
