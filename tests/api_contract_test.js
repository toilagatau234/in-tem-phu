/**
 * tests/api_contract_test.js
 * Bộ kiểm thử hợp đồng API (API Contract Tests) độc lập dành cho Tester Agent (Ca 3).
 * 
 * TODO: [Tester] Hiện thực hóa kịch bản test chi tiết theo .bangiao/ke-hoach.md:
 * - Happy Path: GET /api/info, GET /api/printers, GET /api/remote-diag
 * - Boundary / Edge Cases: POST /api/print-job với payload rỗng, sai kiểu dữ liệu, số lượng cực đại (9999)
 * - Negative Cases: POST /api/remote-fix với action không hợp lệ, kiểm tra mã lỗi HTTP và thông báo
 */

const http = require('http');

// Stub configuration
const TEST_CONFIG = {
  host: '127.0.0.1',
  port: 3000,
  timeoutMs: 5000
};

/**
 * Hàm gửi HTTP Request tiện ích cho test suite
 */
function makeRequest(path, method = 'GET', data = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: TEST_CONFIG.host,
      port: TEST_CONFIG.port,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      },
      timeout: TEST_CONFIG.timeoutMs
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => {
        try {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            data: body ? JSON.parse(body) : null,
            rawBody: body
          });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            rawBody: body,
            parseError: e.message
          });
        }
      });
    });

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`Timeout sau ${TEST_CONFIG.timeoutMs}ms khi gọi ${path}`));
    });

    if (data) {
      req.write(typeof data === 'string' ? data : JSON.stringify(data));
    }
    req.end();
  });
}

// Export module để Tester mở rộng runner độc lập
module.exports = {
  TEST_CONFIG,
  makeRequest
};
