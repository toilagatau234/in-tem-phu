/**
 * lib/admin-auth.js — Xác thực PIN / Mật khẩu cục bộ cho trang quản trị admin.html
 * Lưu muối (salt) + SHA-256 hash vào data/admin-auth.json (không bao giờ lưu plain-text).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DEFAULT_PIN = '1234';
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 gio

function hashPin(pin, salt) {
  return crypto.scryptSync(String(pin), String(salt), 32).toString('hex');
}

function timingSafeEqualHex(a, b) {
  try {
    const ba = Buffer.from(String(a), 'hex');
    const bb = Buffer.from(String(b), 'hex');
    if (ba.length !== bb.length) return false;
    return crypto.timingSafeEqual(ba, bb);
  } catch (e) {
    return false;
  }
}

class AdminAuth {
  constructor(options = {}) {
    this.rootDir = options.rootDir || path.resolve(__dirname, '..');
    this.dataDir = options.dataDir || path.join(this.rootDir, 'data');
    this.authFile = options.authFile || path.join(this.dataDir, 'admin-auth.json');
    this.sessions = new Map();
  }

  _ensureRecord() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    if (fs.existsSync(this.authFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.authFile, 'utf-8'));
        if (parsed && parsed.salt && parsed.hash) return parsed;
      } catch (e) {}
    }
    const envPin = (process.env.ADMIN_PIN || '').trim();
    const initialPin = envPin || DEFAULT_PIN;
    const salt = crypto.randomBytes(16).toString('hex');
    const record = {
      salt,
      hash: hashPin(initialPin, salt),
      isDefaultPin: !envPin,
      updatedAt: new Date().toISOString()
    };
    fs.writeFileSync(this.authFile, JSON.stringify(record, null, 2), 'utf-8');
    return record;
  }

  getStatus(req) {
    const rec = this._ensureRecord();
    return {
      authenticated: this.isAuthorized(req),
      isDefaultPin: !!rec.isDefaultPin
    };
  }

  verifyPin(pin) {
    const rec = this._ensureRecord();
    const candidateHash = hashPin(String(pin || ''), rec.salt);
    return timingSafeEqualHex(candidateHash, rec.hash);
  }

  login(pin) {
    if (!this.verifyPin(pin)) {
      return null;
    }
    const token = crypto.randomBytes(24).toString('hex');
    const expiresAt = Date.now() + TOKEN_TTL_MS;
    this.sessions.set(token, { expiresAt });
    const rec = this._ensureRecord();
    return {
      token,
      expiresAt: new Date(expiresAt).toISOString(),
      isDefaultPin: !!rec.isDefaultPin
    };
  }

  changePin(oldPin, newPin) {
    if (!this.verifyPin(oldPin)) {
      throw new Error('Mã PIN hiện tại không đúng');
    }
    const cleanNew = String(newPin || '').trim();
    if (cleanNew.length < 4 || cleanNew.length > 64) {
      throw new Error('Mã PIN / mật khẩu mới phải từ 4 đến 64 ký tự');
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const rec = {
      salt,
      hash: hashPin(cleanNew, salt),
      isDefaultPin: false,
      updatedAt: new Date().toISOString()
    };
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.writeFileSync(this.authFile, JSON.stringify(rec, null, 2), 'utf-8');
    return { success: true, isDefaultPin: false };
  }

  extractToken(req) {
    if (!req) return '';
    const authHeader = (req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
    if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
      return authHeader.slice(7).trim();
    }
    try {
      const parsed = new URL(req.url || '/', 'http://localhost');
      const qTok = parsed.searchParams.get('token');
      if (qTok) return qTok.trim();
    } catch (e) {}
    return '';
  }

  isAuthorized(req) {
    const token = this.extractToken(req);
    if (!token) return false;
    const sess = this.sessions.get(token);
    if (!sess) return false;
    if (Date.now() > sess.expiresAt) {
      this.sessions.delete(token);
      return false;
    }
    return true;
  }

  logout(req) {
    const token = this.extractToken(req);
    if (token) this.sessions.delete(token);
    return true;
  }
}

module.exports = {
  AdminAuth,
  DEFAULT_PIN
};
