/**
 * lib/db.js — Lớp lưu trữ SQLite nhẹ (node:sqlite) cho Mẫu tem & Phiếu kiện,
 * kèm ghi Log in ấn dạng .jsonl theo tháng và Export chuẩn JSON / MySQL (.sql).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const VALID_FLAGS = ['none', 'attention', 'review', 'urgent', 'resolved'];

function normalizeFlag(flag) {
  const f = String(flag || 'none').trim().toLowerCase();
  return VALID_FLAGS.includes(f) ? f : 'none';
}

function nowIso() {
  return new Date().toISOString();
}

function genId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
}

function escapeSqlStr(val) {
  if (val === null || val === undefined) return 'NULL';
  const s = String(val)
    .replace(/\\/g, '\\\\')
    .replace(/\0/g, '\\0')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\x1a/g, '\\Z')
    .replace(/'/g, "\\'");
  return `'${s}'`;
}

function toMysqlDatetime(iso) {
  if (!iso) return 'NULL';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'NULL';
  const pad = n => String(n).padStart(2, '0');
  const formatted = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  return `'${formatted}'`;
}

function sanitizeTemplateId(rawId) {
  return String(rawId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
}

class WarehouseDB {
  constructor(options = {}) {
    this.rootDir = options.rootDir || path.resolve(__dirname, '..');
    this.dataDir = options.dataDir || path.join(this.rootDir, 'data');
    this.logsDir = options.logsDir || path.join(this.rootDir, 'logs');
    this.templatesDir = options.templatesDir || path.join(this.rootDir, 'templates');
    this.dbPath = options.dbPath || path.join(this.dataDir, 'warehouse.db');
    this.db = null;
  }

  init() {
    if (this.db) return this;
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.mkdirSync(this.logsDir, { recursive: true });
    fs.mkdirSync(this.templatesDir, { recursive: true });

    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS label_templates (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'Tự thiết kế',
        width_mm REAL NOT NULL DEFAULT 58,
        height_mm REAL NOT NULL DEFAULT 40,
        is_published INTEGER NOT NULL DEFAULT 0,
        flag TEXT NOT NULL DEFAULT 'none',
        note TEXT NOT NULL DEFAULT '',
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT DEFAULT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_templates_updated ON label_templates(updated_at);
      CREATE INDEX IF NOT EXISTS idx_templates_flag ON label_templates(flag);
      CREATE INDEX IF NOT EXISTS idx_templates_deleted ON label_templates(deleted_at);

      CREATE TABLE IF NOT EXISTS shipping_slips (
        id TEXT PRIMARY KEY,
        order_code TEXT NOT NULL DEFAULT '',
        receiver_name TEXT NOT NULL DEFAULT '',
        receiver_phone TEXT NOT NULL DEFAULT '',
        receiver_address TEXT NOT NULL DEFAULT '',
        parcel_count INTEGER NOT NULL DEFAULT 1,
        sender_mode TEXT NOT NULL DEFAULT 'dtl',
        sender_name TEXT NOT NULL DEFAULT 'DTL',
        sender_phone TEXT NOT NULL DEFAULT '0858105272',
        flag TEXT NOT NULL DEFAULT 'none',
        note TEXT NOT NULL DEFAULT '',
        printed_count INTEGER NOT NULL DEFAULT 0,
        last_printed_at TEXT DEFAULT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT DEFAULT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_slips_order_code ON shipping_slips(order_code);
      CREATE INDEX IF NOT EXISTS idx_slips_updated ON shipping_slips(updated_at);
      CREATE INDEX IF NOT EXISTS idx_slips_flag ON shipping_slips(flag);
      CREATE INDEX IF NOT EXISTS idx_slips_deleted ON shipping_slips(deleted_at);
    `);

    this.migrateTemplatesFromDisk();
    return this;
  }

  close() {
    if (this.db) {
      try { this.db.close(); } catch (e) {}
      this.db = null;
    }
  }

  migrateTemplatesFromDisk() {
    if (!fs.existsSync(this.templatesDir)) return 0;
    const files = fs.readdirSync(this.templatesDir).filter(f => f.endsWith('.json'));
    let imported = 0;
    const checkStmt = this.db.prepare('SELECT id FROM label_templates WHERE id = ?');
    for (const f of files) {
      try {
        const raw = fs.readFileSync(path.join(this.templatesDir, f), 'utf-8');
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.id || !Array.isArray(parsed.elements)) continue;
        const safeId = sanitizeTemplateId(parsed.id);
        if (!safeId) continue;
        const exists = checkStmt.get(safeId);
        if (!exists) {
          this.saveTemplate(parsed, { syncDisk: false, keepUpdatedAt: parsed.updatedAt });
          imported++;
        }
      } catch (e) {}
    }
    return imported;
  }

  // =========================================================================
  // 1. QUAN LY MAU TEM (label_templates)
  // =========================================================================
  listTemplates(opts = {}) {
    this.init();
    const includeDeleted = !!opts.includeDeleted;
    const onlyDeleted = !!opts.onlyDeleted;
    const flag = opts.flag && opts.flag !== 'all' ? normalizeFlag(opts.flag) : '';
    const published = opts.published;
    const q = String(opts.q || '').trim().toLowerCase();

    const where = [];
    const params = [];

    if (onlyDeleted) {
      where.push('deleted_at IS NOT NULL');
    } else if (!includeDeleted) {
      where.push('deleted_at IS NULL');
    }
    if (flag) {
      where.push('flag = ?');
      params.push(flag);
    }
    if (published === '1' || published === true) {
      where.push('is_published = 1');
    } else if (published === '0' || published === false) {
      where.push('is_published = 0');
    }
    if (q) {
      where.push('(LOWER(name) LIKE ? OR LOWER(category) LIKE ? OR LOWER(note) LIKE ? OR LOWER(id) LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }

    const sql = `SELECT * FROM label_templates ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY updated_at DESC`;
    const rows = this.db.prepare(sql).all(...params);
    return rows.map(r => this._mapTemplateRow(r));
  }

  listPublishedPayloadTemplates() {
    return this.listTemplates({ includeDeleted: false })
      .map(row => row.payload)
      .filter(Boolean);
  }

  getTemplate(rawId) {
    this.init();
    const safeId = sanitizeTemplateId(rawId);
    if (!safeId) return null;
    const row = this.db.prepare('SELECT * FROM label_templates WHERE id = ?').get(safeId);
    return row ? this._mapTemplateRow(row) : null;
  }

  _mapTemplateRow(row) {
    let payload = null;
    try {
      payload = JSON.parse(row.payload_json);
    } catch (e) {
      payload = null;
    }
    return {
      id: row.id,
      name: row.name,
      category: row.category,
      widthMm: row.width_mm,
      heightMm: row.height_mm,
      isPublished: !!row.is_published,
      flag: row.flag || 'none',
      note: row.note || '',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at || null,
      payload
    };
  }

  saveTemplate(tpl, options = {}) {
    this.init();
    if (!tpl || typeof tpl !== 'object') {
      throw new Error('Dữ liệu mẫu không hợp lệ');
    }
    const safeId = sanitizeTemplateId(tpl.id);
    if (!safeId) {
      throw new Error('Mã mẫu (id) không hợp lệ');
    }
    if (!Array.isArray(tpl.elements)) {
      throw new Error('Mẫu thiếu danh sách phần tử (elements)');
    }

    const existing = this.db.prepare('SELECT * FROM label_templates WHERE id = ?').get(safeId);
    const now = options.keepUpdatedAt || nowIso();
    const savedPayload = Object.assign({}, tpl, {
      id: safeId,
      schemaVersion: 1,
      updatedAt: now
    });

    const name = String(savedPayload.name || 'Mẫu tem chưa đặt tên').trim();
    const category = String(savedPayload.category || 'Tự thiết kế').trim();
    const widthMm = Number(savedPayload.widthMm) || 58;
    const heightMm = Number(savedPayload.heightMm) || 40;
    const isPublished = (savedPayload.indexConfig && savedPayload.indexConfig.enabled === true) ? 1 : 0;
    const flag = tpl._flag != null ? normalizeFlag(tpl._flag) : (existing ? existing.flag : 'none');
    const note = tpl._note != null ? String(tpl._note) : (existing ? existing.note : '');
    const createdAt = existing ? existing.created_at : (tpl.createdAt || now);

    this.db.prepare(`
      INSERT INTO label_templates (id, name, category, width_mm, height_mm, is_published, flag, note, payload_json, created_at, updated_at, deleted_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        category = excluded.category,
        width_mm = excluded.width_mm,
        height_mm = excluded.height_mm,
        is_published = excluded.is_published,
        flag = excluded.flag,
        note = excluded.note,
        payload_json = excluded.payload_json,
        updated_at = excluded.updated_at,
        deleted_at = NULL
    `).run(safeId, name, category, widthMm, heightMm, isPublished, flag, note, JSON.stringify(savedPayload), createdAt, now);

    if (options.syncDisk !== false) {
      try {
        fs.mkdirSync(this.templatesDir, { recursive: true });
        fs.writeFileSync(path.join(this.templatesDir, `${safeId}.json`), JSON.stringify(savedPayload, null, 2), 'utf-8');
      } catch (e) {}
    }

    return savedPayload;
  }

  deleteTemplate(rawId, options = {}) {
    this.init();
    const safeId = sanitizeTemplateId(rawId);
    if (!safeId) throw new Error('Mã mẫu (id) không hợp lệ');

    const existing = this.db.prepare('SELECT id FROM label_templates WHERE id = ?').get(safeId);
    const hard = !!options.hard;
    if (existing) {
      if (hard) {
        this.db.prepare('DELETE FROM label_templates WHERE id = ?').run(safeId);
      } else {
        this.db.prepare('UPDATE label_templates SET deleted_at = ?, updated_at = ? WHERE id = ?').run(nowIso(), nowIso(), safeId);
      }
    }

    const filePath = path.join(this.templatesDir, `${safeId}.json`);
    let existedFile = false;
    if (fs.existsSync(filePath)) {
      try { fs.unlinkSync(filePath); existedFile = true; } catch (e) {}
    }

    return { id: safeId, deleted: !!(existing || existedFile) };
  }

  bulkUpdateTemplates(ids, patch = {}) {
    this.init();
    if (!Array.isArray(ids) || ids.length === 0) return { updated: 0 };
    const now = nowIso();
    let updated = 0;

    for (const rawId of ids) {
      const safeId = sanitizeTemplateId(rawId);
      if (!safeId) continue;
      const row = this.db.prepare('SELECT * FROM label_templates WHERE id = ?').get(safeId);
      if (!row) continue;

      if (patch.action === 'purge') {
        this.deleteTemplate(safeId, { hard: true });
        updated++;
        continue;
      }

      if (patch.action === 'delete') {
        this.deleteTemplate(safeId, { hard: false });
        updated++;
        continue;
      }

      let nextFlag = row.flag || 'none';
      if (patch.flag !== undefined) nextFlag = normalizeFlag(patch.flag);

      let nextNote = row.note || '';
      if (patch.note !== undefined) {
        if (patch.noteMode === 'append' && nextNote.trim()) {
          nextNote = patch.note.trim() ? `${nextNote.trim()} | ${patch.note.trim()}` : nextNote;
        } else {
          nextNote = String(patch.note);
        }
      }

      let nextPublished = row.is_published;
      let payloadObj = null;
      try { payloadObj = JSON.parse(row.payload_json); } catch (e) {}

      if (patch.isPublished !== undefined) {
        nextPublished = patch.isPublished ? 1 : 0;
        if (payloadObj) {
          payloadObj.indexConfig = Object.assign({}, payloadObj.indexConfig || {}, {
            enabled: !!nextPublished,
            categoryLabel: (payloadObj.indexConfig && payloadObj.indexConfig.categoryLabel) || row.name
          });
          payloadObj.updatedAt = now;
        }
      }

      const nextDeletedAt = patch.action === 'restore' ? null : row.deleted_at;
      const nextPayloadJson = payloadObj ? JSON.stringify(payloadObj) : row.payload_json;

      this.db.prepare(`
        UPDATE label_templates
        SET flag = ?, note = ?, is_published = ?, payload_json = ?, deleted_at = ?, updated_at = ?
        WHERE id = ?
      `).run(nextFlag, nextNote, nextPublished, nextPayloadJson, nextDeletedAt, now, safeId);

      // Dong bo file disk theo trang thai deleted/restored/published
      const filePath = path.join(this.templatesDir, `${safeId}.json`);
      if (nextDeletedAt) {
        if (fs.existsSync(filePath)) { try { fs.unlinkSync(filePath); } catch (e) {} }
      } else if (payloadObj) {
        try { fs.writeFileSync(filePath, JSON.stringify(payloadObj, null, 2), 'utf-8'); } catch (e) {}
      }
      updated++;
    }

    return { updated };
  }

  // =========================================================================
  // 2. QUAN LY PHIEU KIEN CHANH XE (shipping_slips)
  // =========================================================================
  _mapSlipRow(row) {
    return {
      id: row.id,
      orderCode: row.order_code,
      receiverName: row.receiver_name,
      receiverPhone: row.receiver_phone,
      receiverAddress: row.receiver_address,
      parcelCount: row.parcel_count,
      senderMode: row.sender_mode,
      senderName: row.sender_name,
      senderPhone: row.sender_phone,
      flag: row.flag || 'none',
      note: row.note || '',
      printedCount: row.printed_count || 0,
      lastPrintedAt: row.last_printed_at || null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at || null
    };
  }

  listShippingSlips(opts = {}) {
    this.init();
    const onlyDeleted = !!opts.onlyDeleted;
    const includeDeleted = !!opts.includeDeleted;
    const flag = opts.flag && opts.flag !== 'all' ? normalizeFlag(opts.flag) : '';
    const q = String(opts.q || '').trim().toLowerCase();
    const limit = Math.max(1, Math.min(2000, parseInt(opts.limit, 10) || 500));

    const where = [];
    const params = [];

    if (onlyDeleted) {
      where.push('deleted_at IS NOT NULL');
    } else if (!includeDeleted) {
      where.push('deleted_at IS NULL');
    }
    if (flag) {
      where.push('flag = ?');
      params.push(flag);
    }
    if (q) {
      where.push('(LOWER(order_code) LIKE ? OR LOWER(receiver_name) LIKE ? OR LOWER(receiver_phone) LIKE ? OR LOWER(receiver_address) LIKE ? OR LOWER(note) LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like, like, like);
    }

    const sql = `SELECT * FROM shipping_slips ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY updated_at DESC LIMIT ?`;
    params.push(limit);
    const rows = this.db.prepare(sql).all(...params);
    return rows.map(r => this._mapSlipRow(r));
  }

  saveShippingSlip(slip, options = {}) {
    this.init();
    if (!slip || typeof slip !== 'object') {
      throw new Error('Dữ liệu phiếu kiện không hợp lệ');
    }

    const now = nowIso();
    const orderCode = String(slip.orderCode || slip.shippingOrderCode || '').trim().slice(0, 64);
    const receiverName = String(slip.receiverName || slip.shippingReceiverName || '').trim().slice(0, 200);
    const receiverPhone = String(slip.receiverPhone || slip.shippingReceiverPhone || '').trim().slice(0, 64);
    const receiverAddress = String(slip.receiverAddress || slip.shippingReceiverAddress || '').trim().slice(0, 500);
    const parcelCount = Math.max(1, parseInt(slip.parcelCount || slip.shippingParcelCount, 10) || 1);
    const senderMode = String(slip.senderMode || slip.shippingSenderMode || 'dtl').trim().slice(0, 32);
    const senderName = String(slip.senderName !== undefined ? slip.senderName : (slip.shippingSenderName !== undefined ? slip.shippingSenderName : 'DTL')).trim().slice(0, 120);
    const senderPhone = String(slip.senderPhone !== undefined ? slip.senderPhone : (slip.shippingSenderPhone !== undefined ? slip.shippingSenderPhone : '0858105272')).trim().slice(0, 64);
    const flag = slip.flag !== undefined ? normalizeFlag(slip.flag) : 'none';
    const note = slip.note !== undefined ? String(slip.note).trim() : '';
    const isPrintEvent = !!options.incrementPrint;

    let id = slip.id ? String(slip.id).trim() : '';
    let existing = null;

    if (id) {
      existing = this.db.prepare('SELECT * FROM shipping_slips WHERE id = ?').get(id);
    } else if (options.upsertByOrder && orderCode) {
      // Tim phieu kien cung ma HD + cung ten hoac SDT chua bi xoa de cap nhat thay vi nhan ban
      existing = this.db.prepare(`
        SELECT * FROM shipping_slips
        WHERE deleted_at IS NULL AND order_code = ? AND (receiver_phone = ? OR receiver_name = ?)
        ORDER BY updated_at DESC LIMIT 1
      `).get(orderCode, receiverPhone, receiverName);
    }

    if (existing) {
      id = existing.id;
      const nextPrintedCount = isPrintEvent ? ((existing.printed_count || 0) + 1) : (slip.printedCount !== undefined ? (parseInt(slip.printedCount, 10) || 0) : existing.printed_count);
      const nextLastPrintedAt = isPrintEvent ? now : (existing.last_printed_at || null);
      const nextFlag = slip.flag !== undefined ? normalizeFlag(slip.flag) : existing.flag;
      const nextNote = slip.note !== undefined ? String(slip.note) : existing.note;

      this.db.prepare(`
        UPDATE shipping_slips
        SET order_code = ?, receiver_name = ?, receiver_phone = ?, receiver_address = ?,
            parcel_count = ?, sender_mode = ?, sender_name = ?, sender_phone = ?,
            flag = ?, note = ?, printed_count = ?, last_printed_at = ?, updated_at = ?, deleted_at = NULL
        WHERE id = ?
      `).run(
        orderCode, receiverName, receiverPhone, receiverAddress,
        parcelCount, senderMode, senderName, senderPhone,
        nextFlag, nextNote, nextPrintedCount, nextLastPrintedAt, now, id
      );
    } else {
      id = id || genId('slip');
      const printedCount = isPrintEvent ? 1 : (parseInt(slip.printedCount, 10) || 0);
      const lastPrintedAt = isPrintEvent ? now : (slip.lastPrintedAt || null);
      const createdAt = slip.createdAt || now;

      this.db.prepare(`
        INSERT INTO shipping_slips (
          id, order_code, receiver_name, receiver_phone, receiver_address,
          parcel_count, sender_mode, sender_name, sender_phone,
          flag, note, printed_count, last_printed_at, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
      `).run(
        id, orderCode, receiverName, receiverPhone, receiverAddress,
        parcelCount, senderMode, senderName, senderPhone,
        flag, note, printedCount, lastPrintedAt, createdAt, now
      );
    }

    const row = this.db.prepare('SELECT * FROM shipping_slips WHERE id = ?').get(id);
    return this._mapSlipRow(row);
  }

  recordShippingPrintFromJob(jobData) {
    if (!jobData || jobData.category !== 'shipping-label') return [];
    const saved = [];
    if (jobData.mode === 'mixed' && Array.isArray(jobData.mixedItems) && jobData.mixedItems.length > 0) {
      for (const item of jobData.mixedItems) {
        if (!item) continue;
        saved.push(this.saveShippingSlip({
          orderCode: item.orderCode || jobData.shippingOrderCode,
          receiverName: item.receiverName || jobData.shippingReceiverName,
          receiverPhone: item.receiverPhone || jobData.shippingReceiverPhone,
          receiverAddress: item.receiverAddress || jobData.shippingReceiverAddress,
          parcelCount: item.count || item.parcelCount || jobData.shippingParcelCount,
          senderMode: jobData.shippingSenderMode,
          senderName: item.senderName !== undefined ? item.senderName : jobData.shippingSenderName,
          senderPhone: item.senderPhone !== undefined ? item.senderPhone : jobData.shippingSenderPhone
        }, { upsertByOrder: true, incrementPrint: true }));
      }
    } else {
      saved.push(this.saveShippingSlip({
        orderCode: jobData.shippingOrderCode,
        receiverName: jobData.shippingReceiverName,
        receiverPhone: jobData.shippingReceiverPhone,
        receiverAddress: jobData.shippingReceiverAddress,
        parcelCount: jobData.shippingParcelCount,
        senderMode: jobData.shippingSenderMode,
        senderName: jobData.shippingSenderName,
        senderPhone: jobData.shippingSenderPhone
      }, { upsertByOrder: true, incrementPrint: true }));
    }
    return saved;
  }

  bulkUpdateShippingSlips(ids, patch = {}) {
    this.init();
    if (!Array.isArray(ids) || ids.length === 0) return { updated: 0 };
    const now = nowIso();
    let updated = 0;

    for (const rawId of ids) {
      const id = String(rawId || '').trim();
      if (!id) continue;
      const row = this.db.prepare('SELECT * FROM shipping_slips WHERE id = ?').get(id);
      if (!row) continue;

      if (patch.action === 'purge') {
        this.db.prepare('DELETE FROM shipping_slips WHERE id = ?').run(id);
        updated++;
        continue;
      }

      if (patch.action === 'delete') {
        this.db.prepare('UPDATE shipping_slips SET deleted_at = ?, updated_at = ? WHERE id = ?').run(now, now, id);
        updated++;
        continue;
      }

      const nextFlag = patch.flag !== undefined ? normalizeFlag(patch.flag) : (row.flag || 'none');
      let nextNote = row.note || '';
      if (patch.note !== undefined) {
        if (patch.noteMode === 'append' && nextNote.trim()) {
          nextNote = String(patch.note).trim() ? `${nextNote.trim()} | ${String(patch.note).trim()}` : nextNote;
        } else {
          nextNote = String(patch.note);
        }
      }

      const nextAddress = (patch.receiverAddress !== undefined && String(patch.receiverAddress).trim() !== '')
        ? String(patch.receiverAddress).trim()
        : row.receiver_address;

      const nextParcelCount = (patch.parcelCount !== undefined && parseInt(patch.parcelCount, 10) > 0)
        ? parseInt(patch.parcelCount, 10)
        : row.parcel_count;

      const nextSenderMode = (patch.senderMode !== undefined && String(patch.senderMode).trim() !== '')
        ? String(patch.senderMode).trim()
        : row.sender_mode;

      const nextDeletedAt = patch.action === 'restore' ? null : row.deleted_at;

      this.db.prepare(`
        UPDATE shipping_slips
        SET flag = ?, note = ?, receiver_address = ?, parcel_count = ?, sender_mode = ?, deleted_at = ?, updated_at = ?
        WHERE id = ?
      `).run(nextFlag, nextNote, nextAddress, nextParcelCount, nextSenderMode, nextDeletedAt, now, id);
      updated++;
    }

    return { updated };
  }

  // =========================================================================
  // 3. PRINT LOG DANG FILE (.jsonl theo thang, ngoai DB)
  // =========================================================================
  appendPrintLog(entry) {
    try {
      fs.mkdirSync(this.logsDir, { recursive: true });
      const now = new Date();
      const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const logFile = path.join(this.logsDir, `print-${ym}.jsonl`);
      const record = Object.assign({
        ts: now.toISOString()
      }, entry || {});
      fs.appendFileSync(logFile, JSON.stringify(record) + '\n', 'utf-8');
      return { file: `print-${ym}.jsonl`, record };
    } catch (e) {
      return null;
    }
  }

  listPrintLogMonths() {
    if (!fs.existsSync(this.logsDir)) return [];
    return fs.readdirSync(this.logsDir)
      .filter(f => /^print-\d{4}-\d{2}\.jsonl$/.test(f))
      .map(f => f.slice('print-'.length, -'.jsonl'.length))
      .sort()
      .reverse();
  }

  readPrintLogs(opts = {}) {
    fs.mkdirSync(this.logsDir, { recursive: true });
    const months = this.listPrintLogMonths();
    const targetMonth = (opts.month && /^\d{4}-\d{2}$/.test(opts.month))
      ? opts.month
      : (months[0] || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`);

    const logFile = path.join(this.logsDir, `print-${targetMonth}.jsonl`);
    const limit = Math.max(1, Math.min(1000, parseInt(opts.limit, 10) || 200));
    const q = String(opts.q || '').trim().toLowerCase();

    if (!fs.existsSync(logFile)) {
      return { month: targetMonth, months, entries: [] };
    }

    const lines = fs.readFileSync(logFile, 'utf-8').split(/\r?\n/).filter(Boolean);
    const entries = [];
    for (let i = lines.length - 1; i >= 0; i--) {
      try {
        const parsed = JSON.parse(lines[i]);
        if (q) {
          const hay = JSON.stringify(parsed).toLowerCase();
          if (!hay.includes(q)) continue;
        }
        entries.push(parsed);
        if (entries.length >= limit) break;
      } catch (e) {}
    }

    return { month: targetMonth, months, entries };
  }

  // =========================================================================
  // 4. EXPORT / IMPORT CHO PHAN MEM NOI BO & PHPMYADMIN (.json & .sql)
  // =========================================================================
  exportBundleJson() {
    this.init();
    const templates = this.listTemplates({ includeDeleted: true });
    const shippingSlips = this.listShippingSlips({ includeDeleted: true, limit: 10000 });
    return {
      schemaVersion: 1,
      source: 'in-tem-phu',
      exportedAt: nowIso(),
      counts: {
        label_templates: templates.length,
        shipping_slips: shippingSlips.length
      },
      tables: {
        label_templates: templates,
        shipping_slips: shippingSlips
      }
    };
  }

  exportMysqlSql() {
    const bundle = this.exportBundleJson();
    const lines = [];
    lines.push('-- ================================================================');
    lines.push('-- IN TEM PHU KHO HANG - EXPORT MYSQL / PHPMYADMIN');
    lines.push(`-- Exported at: ${bundle.exportedAt}`);
    lines.push('-- ================================================================');
    lines.push('SET NAMES utf8mb4;');
    lines.push('SET FOREIGN_KEY_CHECKS = 0;');
    lines.push('');

    lines.push('CREATE TABLE IF NOT EXISTS `label_templates` (');
    lines.push('  `id` VARCHAR(80) NOT NULL,');
    lines.push('  `name` VARCHAR(255) NOT NULL,');
    lines.push('  `category` VARCHAR(120) NOT NULL DEFAULT \'Tự thiết kế\',');
    lines.push('  `width_mm` DECIMAL(8,2) NOT NULL DEFAULT 58.00,');
    lines.push('  `height_mm` DECIMAL(8,2) NOT NULL DEFAULT 40.00,');
    lines.push('  `is_published` TINYINT(1) NOT NULL DEFAULT 0,');
    lines.push('  `flag` VARCHAR(32) NOT NULL DEFAULT \'none\',');
    lines.push('  `note` TEXT NULL,');
    lines.push('  `payload_json` LONGTEXT NOT NULL,');
    lines.push('  `created_at` DATETIME NOT NULL,');
    lines.push('  `updated_at` DATETIME NOT NULL,');
    lines.push('  `deleted_at` DATETIME NULL DEFAULT NULL,');
    lines.push('  PRIMARY KEY (`id`),');
    lines.push('  KEY `idx_templates_flag` (`flag`),');
    lines.push('  KEY `idx_templates_updated` (`updated_at`)');
    lines.push(') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;');
    lines.push('');

    for (const t of bundle.tables.label_templates) {
      const payloadStr = JSON.stringify(t.payload || {});
      lines.push(
        `INSERT INTO \`label_templates\` (\`id\`, \`name\`, \`category\`, \`width_mm\`, \`height_mm\`, \`is_published\`, \`flag\`, \`note\`, \`payload_json\`, \`created_at\`, \`updated_at\`, \`deleted_at\`) VALUES (` +
        `${escapeSqlStr(t.id)}, ${escapeSqlStr(t.name)}, ${escapeSqlStr(t.category)}, ${Number(t.widthMm) || 58}, ${Number(t.heightMm) || 40}, ` +
        `${t.isPublished ? 1 : 0}, ${escapeSqlStr(t.flag || 'none')}, ${escapeSqlStr(t.note || '')}, ${escapeSqlStr(payloadStr)}, ` +
        `${toMysqlDatetime(t.createdAt)}, ${toMysqlDatetime(t.updatedAt)}, ${toMysqlDatetime(t.deletedAt)}) ` +
        `ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`category\`=VALUES(\`category\`), \`width_mm\`=VALUES(\`width_mm\`), \`height_mm\`=VALUES(\`height_mm\`), ` +
        `\`is_published\`=VALUES(\`is_published\`), \`flag\`=VALUES(\`flag\`), \`note\`=VALUES(\`note\`), \`payload_json\`=VALUES(\`payload_json\`), \`updated_at\`=VALUES(\`updated_at\`), \`deleted_at\`=VALUES(\`deleted_at\`);`
      );
    }

    lines.push('');
    lines.push('CREATE TABLE IF NOT EXISTS `shipping_slips` (');
    lines.push('  `id` VARCHAR(80) NOT NULL,');
    lines.push('  `order_code` VARCHAR(64) NOT NULL DEFAULT \'\',');
    lines.push('  `receiver_name` VARCHAR(255) NOT NULL DEFAULT \'\',');
    lines.push('  `receiver_phone` VARCHAR(64) NOT NULL DEFAULT \'\',');
    lines.push('  `receiver_address` VARCHAR(500) NOT NULL DEFAULT \'\',');
    lines.push('  `parcel_count` INT NOT NULL DEFAULT 1,');
    lines.push('  `sender_mode` VARCHAR(32) NOT NULL DEFAULT \'dtl\',');
    lines.push('  `sender_name` VARCHAR(120) NOT NULL DEFAULT \'DTL\',');
    lines.push('  `sender_phone` VARCHAR(64) NOT NULL DEFAULT \'0858105272\',');
    lines.push('  `flag` VARCHAR(32) NOT NULL DEFAULT \'none\',');
    lines.push('  `note` TEXT NULL,');
    lines.push('  `printed_count` INT NOT NULL DEFAULT 0,');
    lines.push('  `last_printed_at` DATETIME NULL DEFAULT NULL,');
    lines.push('  `created_at` DATETIME NOT NULL,');
    lines.push('  `updated_at` DATETIME NOT NULL,');
    lines.push('  `deleted_at` DATETIME NULL DEFAULT NULL,');
    lines.push('  PRIMARY KEY (`id`),');
    lines.push('  KEY `idx_slips_order_code` (`order_code`),');
    lines.push('  KEY `idx_slips_flag` (`flag`),');
    lines.push('  KEY `idx_slips_updated` (`updated_at`)');
    lines.push(') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;');
    lines.push('');

    for (const s of bundle.tables.shipping_slips) {
      lines.push(
        `INSERT INTO \`shipping_slips\` (\`id\`, \`order_code\`, \`receiver_name\`, \`receiver_phone\`, \`receiver_address\`, \`parcel_count\`, \`sender_mode\`, \`sender_name\`, \`sender_phone\`, \`flag\`, \`note\`, \`printed_count\`, \`last_printed_at\`, \`created_at\`, \`updated_at\`, \`deleted_at\`) VALUES (` +
        `${escapeSqlStr(s.id)}, ${escapeSqlStr(s.orderCode)}, ${escapeSqlStr(s.receiverName)}, ${escapeSqlStr(s.receiverPhone)}, ${escapeSqlStr(s.receiverAddress)}, ` +
        `${parseInt(s.parcelCount, 10) || 1}, ${escapeSqlStr(s.senderMode || 'dtl')}, ${escapeSqlStr(s.senderName || '')}, ${escapeSqlStr(s.senderPhone || '')}, ` +
        `${escapeSqlStr(s.flag || 'none')}, ${escapeSqlStr(s.note || '')}, ${parseInt(s.printedCount, 10) || 0}, ${toMysqlDatetime(s.lastPrintedAt)}, ` +
        `${toMysqlDatetime(s.createdAt)}, ${toMysqlDatetime(s.updatedAt)}, ${toMysqlDatetime(s.deletedAt)}) ` +
        `ON DUPLICATE KEY UPDATE \`order_code\`=VALUES(\`order_code\`), \`receiver_name\`=VALUES(\`receiver_name\`), \`receiver_phone\`=VALUES(\`receiver_phone\`), ` +
        `\`receiver_address\`=VALUES(\`receiver_address\`), \`parcel_count\`=VALUES(\`parcel_count\`), \`flag\`=VALUES(\`flag\`), \`note\`=VALUES(\`note\`), ` +
        `\`printed_count\`=VALUES(\`printed_count\`), \`last_printed_at\`=VALUES(\`last_printed_at\`), \`updated_at\`=VALUES(\`updated_at\`), \`deleted_at\`=VALUES(\`deleted_at\`);`
      );
    }

    lines.push('');
    lines.push('SET FOREIGN_KEY_CHECKS = 1;');
    return lines.join('\n');
  }

  importBundleJson(bundle) {
    this.init();
    if (!bundle || typeof bundle !== 'object' || !bundle.tables) {
      throw new Error('File JSON import không đúng chuẩn bundle');
    }
    let importedTemplates = 0;
    let importedSlips = 0;

    const tplList = Array.isArray(bundle.tables.label_templates) ? bundle.tables.label_templates : [];
    for (const item of tplList) {
      try {
        const payload = item.payload || item;
        if (payload && payload.id && Array.isArray(payload.elements)) {
          const toSave = Object.assign({}, payload, {
            _flag: item.flag || 'none',
            _note: item.note || ''
          });
          this.saveTemplate(toSave, { syncDisk: !item.deletedAt, keepUpdatedAt: item.updatedAt });
          if (item.deletedAt) {
            this.deleteTemplate(payload.id, { hard: false });
          }
          importedTemplates++;
        }
      } catch (e) {}
    }

    const slipList = Array.isArray(bundle.tables.shipping_slips) ? bundle.tables.shipping_slips : [];
    for (const s of slipList) {
      try {
        const saved = this.saveShippingSlip(s, { incrementPrint: false });
        if (s.deletedAt && saved && saved.id) {
          this.db.prepare('UPDATE shipping_slips SET deleted_at = ? WHERE id = ?').run(s.deletedAt, saved.id);
        }
        importedSlips++;
      } catch (e) {}
    }

    return { importedTemplates, importedSlips };
  }
}

module.exports = {
  WarehouseDB,
  VALID_FLAGS,
  normalizeFlag,
  sanitizeTemplateId
};
