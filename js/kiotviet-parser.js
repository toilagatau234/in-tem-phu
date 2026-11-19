/* ==========================================================================
   js/kiotviet-parser.js
   Bộ bóc tách thông tin đơn hàng / phiếu xuất kho KiotViet & tin nhắn Zalo
   cho Phiếu Kiện Chành Xe (Chạy offline 100%, dùng chung Browser & Node.js).
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TEM_PARSER = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PHONE_LABEL_TAIL_RE = /(?:^|\s)(?:SĐT|SDT|Điện\s*thoại|ĐT|Phone|Tel)\s*[:：]\s*(.*)$/i;
  var META_LABEL_TAIL_RE = /(?:^|\s)(?:Thanh\s*toán|Hình\s*thức\s*(?:TT|thanh\s*toán)|NVBH|Nhân\s*viên(?:\s*bán\s*hàng)?|Người\s*(?:bán|tạo)|Ngày\s*(?:bán|tạo)|Chi\s*nhánh)\s*[:：].*$/i;
  var DOC_TITLE_RE = /^(?:PHIẾU\s*XUẤT\s*KHO|HÓA\s*ĐƠN(?:\s*BÁN\s*HÀNG)?|ĐƠN\s*(?:ĐẶT\s*)?HÀNG|PHIẾU\s*GIAO\s*HÀNG)\b/i;
  var RECEIVER_LABEL_RE = /^(?:NGƯỜI\s*NHẬN|Người\s*nhận|Ng\.?\s*nhận|Khách\s*hàng|Tên\s*KH|Người\s*mua|NN|KH)\s*[:：]\s*(.*)$/i;
  var ADDRESS_LABEL_RE = /^(?:Địa\s*chỉ|Đ\/c|Nơi\s*nhận|Gửi\s*[vV]ề)\s*[:：]\s*(.*)$/i;
  var REGION_LABEL_RE = /^(?:Khu\s*vực|Tỉnh\s*\/?\s*TP|Tỉnh\s*thành)\s*[:：]\s*(.*)$/i;
  var STAFF_NOTE_RE = /^(?:Ghi\s*chú\s*(?:nhân\s*viên|NV|đơn\s*hàng|nội\s*bộ)|Ghi\s*chú)\s*[:：]\s*(.*)$/i;
  var CUSTOMER_NOTE_RE = /^(?:Ghi\s*chú\s*(?:khách\s*hàng|KH))\s*[:：]\s*(.*)$/i;
  var ITEMS_TABLE_RE = /^(?:STT\s+(?:Mã|Tên)|Mã\s*hàng\s+Tên\s*hàng|Tổng\s*(?:tiền\s*hàng|cộng|thanh\s*toán)\s*[:：])/i;
  var ANY_FIELD_LABEL_RE = /^(?:NGƯỜI\s*NHẬN|Người\s*nhận|Ng\.?\s*nhận|Khách\s*hàng|Tên\s*KH|Người\s*mua|NN|KH|Địa\s*chỉ|Đ\/c|Nơi\s*nhận|Gửi\s*[vV]ề|Khu\s*vực|Tỉnh\s*\/?\s*TP|Tỉnh\s*thành|SĐT|SDT|Điện\s*thoại|ĐT|Phone|Tel|Thanh\s*toán|NVBH|Ghi\s*chú(?:\s*(?:nhân\s*viên|NV|khách\s*hàng|KH|đơn\s*hàng|nội\s*bộ))?|Ngày\s*(?:bán|tạo)|Chi\s*nhánh)\s*[:：]/i;

  function cleanSpaces(str) {
    return String(str || '').replace(/\t+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  }

  function cleanEdgePunctuation(str) {
    return cleanSpaces(str)
      .replace(/^[-–—.,:;\s]+/, '')
      .replace(/[-–—.,:;\s]+$/, '')
      .trim();
  }

  function isMeaningfulValue(str) {
    var s = cleanEdgePunctuation(str);
    return s.length > 0;
  }

  /**
   * Chuẩn hóa số điện thoại VN (hỗ trợ khoảng trắng, dấu chấm, dấu gạch, +84).
   * Trả về mảng các match: { raw, normalized, index, length }.
   */
  function extractPhones(text) {
    var src = String(text || '');
    var matches = [];
    var re = /(?:^|[^\dA-Za-z])((?:\+?84|0)(?:[\s.\-]*\d){8,10})(?=$|[^\dA-Za-z])/g;
    var m;
    while ((m = re.exec(src)) !== null) {
      var full = m[0];
      var rawPhone = m[1];
      var digits = rawPhone.replace(/\D/g, '');
      if (digits.indexOf('84') === 0 && digits.length >= 10 && digits.length <= 11) {
        digits = '0' + digits.slice(2);
      }
      // SĐT hợp lệ tại VN: 10 số (di động 03/05/07/08/09, máy bàn cũ) hoặc 11 số (máy bàn 02...)
      if (/^0[235789]\d{8,9}$/.test(digits)) {
        var offsetInFull = full.indexOf(rawPhone);
        matches.push({
          raw: rawPhone,
          normalized: digits,
          index: m.index + offsetInFull,
          length: rawPhone.length
        });
      }
    }
    return matches;
  }

  /**
   * Chuẩn hóa mã hóa đơn: luôn trả về phần số (nếu dạng HD034226 / HĐ: 33922)
   * để nhãn in ra hiển thị chuẩn "HĐ 034226", tránh lặp "HĐ HD034226".
   */
  function normalizeOrderCode(rawCode) {
    var code = cleanSpaces(rawCode);
    if (!code) return '';
    var hdDigits = code.match(/^H[DĐ]\s*[:：\-_]?\s*(\d{3,})$/i);
    if (hdDigits) return hdDigits[1];
    return code;
  }

  /**
   * Bóc tách mã hóa đơn theo từng dòng (chặn lỗi bắt nhầm "không lấy hóa đơn\n2.").
   */
  function extractOrderCode(lines) {
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      // Ưu tiên 1: Mã dạng HD034226, HĐ: 33922, HD-034226
      var m1 = line.match(/(?:^|[\s(,])(?:HD|HĐ)\s*[:：\-_]?\s*(\d{4,12})\b/i);
      if (m1) return m1[1];

      // Ưu tiên 2: Mã HĐ có dấu hai chấm tường minh (kể cả chứa chữ)
      var m2 = line.match(/(?:^|[\s(,])(?:HĐ|HD)\s*[:：]\s*([A-Za-z0-9_-]{3,16})\b/i);
      if (m2) return normalizeOrderCode(m2[1]);

      // Ưu tiên 3: "Mã hóa đơn: ..." hoặc "Số HĐ: ..."
      var m3 = line.match(/(?:Mã\s*(?:HĐ|hóa\s*đơn|đơn\s*hàng)|Số\s*(?:HĐ|hóa\s*đơn))\s*[:：]\s*([A-Za-z0-9_-]{3,16})\b/i);
      if (m3) return normalizeOrderCode(m3[1]);

      // Trường hợp nhãn "Mã hóa đơn:" ở 1 dòng và giá trị ở dòng kế tiếp
      if (/^(?:Mã\s*(?:HĐ|hóa\s*đơn|đơn\s*hàng)|Số\s*(?:HĐ|hóa\s*đơn))\s*[:：]?\s*$/i.test(line) && i + 1 < lines.length) {
        var nextLine = lines[i + 1];
        var mNext = nextLine.match(/^(?:HD|HĐ)?\s*([A-Za-z0-9_-]{3,16})$/i);
        if (mNext && /\d/.test(mNext[1])) return normalizeOrderCode(mNext[1]);
      }
    }
    return '';
  }

  /**
   * Tách văn bản thành các phân vùng logic để tránh nhầm Địa chỉ/SĐT của Shop (G-Nest)
   * hoặc SĐT của Chành xe vào thông tin người nhận.
   */
  function splitSections(lines) {
    var docTitleIdx = -1;
    var custStartIdx = -1;
    var i;

    for (i = 0; i < lines.length; i++) {
      if (docTitleIdx === -1 && DOC_TITLE_RE.test(lines[i])) {
        docTitleIdx = i;
      }
      if (custStartIdx === -1 && RECEIVER_LABEL_RE.test(lines[i])) {
        custStartIdx = i;
      }
    }

    var startIdx = 0;
    if (custStartIdx !== -1) {
      // Nếu có tiêu đề phiếu phía trên, hoặc phần phía trên có địa chỉ/SĐT shop -> bỏ qua phần shop header
      if (docTitleIdx !== -1) {
        startIdx = custStartIdx;
      } else if (custStartIdx > 0) {
        var preText = lines.slice(0, custStartIdx).join('\n');
        var hasShopInfo = /(?:Địa\s*chỉ|Đ\/c)\s*[:：]/i.test(preText) || /(?:Điện\s*thoại|SĐT)\s*[:：]/i.test(preText);
        if (hasShopInfo) startIdx = custStartIdx;
      }
    } else if (docTitleIdx !== -1) {
      startIdx = docTitleIdx + 1;
    }

    var sections = {
      shopHeader: lines.slice(0, startIdx),
      customer: [],
      staffNote: [],
      customerNote: []
    };

    var mode = 'customer';
    for (i = startIdx; i < lines.length; i++) {
      var line = lines[i];
      if (ITEMS_TABLE_RE.test(line)) {
        break;
      }
      var mCustNote = line.match(CUSTOMER_NOTE_RE);
      if (mCustNote) {
        mode = 'customerNote';
        if (mCustNote[1].trim()) sections.customerNote.push(mCustNote[1].trim());
        continue;
      }
      var mStaffNote = line.match(STAFF_NOTE_RE);
      if (mStaffNote) {
        mode = 'staffNote';
        if (mStaffNote[1].trim()) sections.staffNote.push(mStaffNote[1].trim());
        continue;
      }
      sections[mode].push(line);
    }

    return sections;
  }

  /**
   * Làm sạch 1 dòng trong vùng Khách hàng: tách phần SĐT cột phải và cắt bỏ nhãn metadata cột phải.
   */
  function stripRightColumns(line) {
    var work = cleanSpaces(line);
    var phones = [];

    // Cắt bỏ nhãn metadata cột phải (Thanh toán:, NVBH:, Ngày bán:...)
    work = work.replace(META_LABEL_TAIL_RE, '').trim();

    // Tách phần SĐT / Điện thoại ở giữa hoặc cuối dòng (ví dụ "Khách hàng: Chị Thư SĐT: 0942639279")
    var mPhoneCol = work.match(PHONE_LABEL_TAIL_RE);
    if (mPhoneCol) {
      var rightPart = mPhoneCol[1];
      var found = extractPhones(rightPart);
      for (var i = 0; i < found.length; i++) {
        phones.push(found[i].normalized);
      }
      work = work.slice(0, mPhoneCol.index).trim();
    }

    // Chạy lại strip meta tail một lần nữa đề phòng thứ tự ngược (Thanh toán trước SĐT)
    work = work.replace(META_LABEL_TAIL_RE, '').trim();

    return {
      text: work,
      phones: phones
    };
  }

  /**
   * Kiểm tra xem tên vùng (Khu vực) đã nằm trong Địa chỉ hay chưa để tránh lặp tỉnh/thành.
   */
  function isRegionIncluded(address, region) {
    if (!address || !region) return false;
    var addrLower = address.toLowerCase();
    var regionCore = region
      .replace(/\b(?:tỉnh|thành\s*phố|tp\.?)\s+/gi, '')
      .split(',')
      .map(function (part) { return part.trim().toLowerCase(); })
      .filter(Boolean);

    if (regionCore.length === 0) return true;
    // Kiểm tra phần tử cuối (thường là Tỉnh/TP) đã có trong địa chỉ chưa
    var lastPart = regionCore[regionCore.length - 1];
    return lastPart ? addrLower.indexOf(lastPart) !== -1 : false;
  }

  function joinAddressParts(parts) {
    var addr = '';
    for (var i = 0; i < parts.length; i++) {
      var p = cleanSpaces(parts[i]);
      if (!p || /^[-–—.,\s]+$/.test(p)) continue;
      if (!addr) {
        addr = p;
      } else if (/[-–—]\s*$/.test(addr)) {
        addr = addr + ' ' + p;
      } else {
        addr = addr + ', ' + p;
      }
    }
    return addr.replace(/^[-–—.,\s]+/, '').replace(/[-–—.,\s]+$/, '').trim();
  }

  /**
   * Tách số kiện hàng (nếu ghi rõ trong văn bản), tránh bắt nhầm "162 hũ/thùng".
   */
  function extractParcelCount(lines) {
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var m = line.match(/(?:^|[\s:：,;(\-])(\d{1,3})\s*(?:kiện|thùng|gói|bọc|bao)(?=$|[\s.,;)\-])/i);
      if (m) {
        var idx = m.index;
        var before = line.slice(Math.max(0, idx - 6), idx + m[0].length);
        if (!/\/\s*(?:kiện|thùng)/i.test(before)) {
          return m[1];
        }
      }
    }
    return '';
  }

  /**
   * Trích xuất tên người nhận thay thế (nếu có) và ghi chú gửi về từ Ghi chú NV / Ghi chú KH.
   * TUYỆT ĐỐI KHÔNG lấy địa chỉ chành xe ("Địa chỉ: số 248...") làm địa chỉ gửi về.
   */
  function parseNotes(staffLines, customerNoteLines) {
    var altNames = [];
    var guiVeHints = [];
    var chanhXeNames = [];
    var i, line, cleaned;

    for (i = 0; i < staffLines.length; i++) {
      line = cleanSpaces(staffLines[i]);
      if (!line) continue;

      // Bóc tên người nhận nếu có nhãn tường minh trong ghi chú
      var recM = line.match(RECEIVER_LABEL_RE);
      if (recM && recM[1]) {
        var rClean = cleanEdgePunctuation(recM[1]);
        var rPhones = extractPhones(rClean);
        if (rPhones.length > 0) {
          rClean = cleanEdgePunctuation(rClean.slice(0, rPhones[0].index));
        }
        if (rClean) altNames.push(rClean);
        continue;
      }

      // Bóc dòng "Gửi về ..." trong ghi chú NV nếu có
      var gvStaff = line.match(/^Gửi\s*[vV]ề\s*[:：]?\s*(.+)$/i);
      if (gvStaff && gvStaff[1]) {
        guiVeHints.push(cleanEdgePunctuation(gvStaff[1]));
        continue;
      }

      // Tìm tên chành xe (chỉ tên chành để tham khảo nếu cần, KHÔNG lấy địa chỉ chành)
      var chanhM = line.match(/(?:chành\s*xe|chành|nhà\s*xe)\s+([^\n\r,.;]+)/i);
      if (chanhM && chanhM[1]) {
        var cName = chanhM[1].replace(/\s+(?:giúp\s*em|nha\s*em|nhé|ạ|nha).*$/i, '').trim();
        if (cName) chanhXeNames.push('Chành xe ' + cName.replace(/^xe\s+/i, ''));
      }

      // Bóc dòng họ tên riêng đứng độc lập (ví dụ "Huỳnh Hồng Trang")
      cleaned = line.replace(/^\d+\.\s*/, '').trim();
      if (
        cleaned.length >= 4 &&
        cleaned.length <= 42 &&
        !/\d/.test(cleaned) &&
        !/(?:thông\s*tin|đơn\s*hàng|giao\s*hàng|hóa\s*đơn|chuyển\s*khoản|tiền\s*hàng|thu\s*hộ|cod|giao\s*ra|chành|nhà\s*xe|giúp\s*em|nhận\s*hàng|trước|phường|xã|quận|huyện|tỉnh|thành\s*phố|tp\.?|đường|khóm|ấp|thôn|gửi\s*về|địa\s*chỉ|khách\s*(?:hàng|đã)|lưu\s*ý|thanh\s*toán)/i.test(cleaned)
      ) {
        var words = cleaned.split(/\s+/);
        if (words.length >= 2 && words.length <= 6) {
          altNames.push(cleaned);
        }
      }
    }

    for (i = 0; i < customerNoteLines.length; i++) {
      line = cleanSpaces(customerNoteLines[i]);
      if (!line) continue;

      // BỎ QUA hoàn toàn "Địa chỉ:" trong Ghi chú Khách Hàng (đây là địa chỉ bãi chành xe)
      if (/^(?:Địa\s*chỉ|Đ\/c)\s*[:：]/i.test(line)) {
        continue;
      }

      var gvCust = line.match(/^Gửi\s*[vV]ề\s*[:：]?\s*(.+)$/i);
      if (gvCust && gvCust[1]) {
        guiVeHints.push(cleanEdgePunctuation(gvCust[1]));
      }
    }

    return {
      altNames: altNames,
      guiVeHints: guiVeHints,
      chanhXeNames: chanhXeNames
    };
  }

  function uniqueNonEmpty(arr) {
    var seen = {};
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var val = cleanSpaces(arr[i]);
      if (!val) continue;
      var key = val.toLowerCase();
      if (!seen[key]) {
        seen[key] = true;
        out.push(val);
      }
    }
    return out;
  }

  /**
   * Phân tích văn bản thô từ KiotViet (hoặc Zalo) trả về dữ liệu phiếu kiện chuẩn.
   */
  function parseShippingText(raw) {
    var result = {
      orderCode: '',
      senderName: '',
      senderPhone: '',
      receiverName: '',
      receiverPhone: '',
      receiverAddress: '',
      parcelCount: '',
      candidates: {
        receiverNames: [],
        addresses: []
      },
      meta: {
        chanhXe: '',
        guiVeHint: ''
      }
    };

    var rawStr = String(raw || '').trim();
    if (!rawStr) return result;

    var rawLines = rawStr.split(/\r?\n/).map(cleanSpaces).filter(Boolean);
    if (rawLines.length === 0) return result;

    // 1. Mã hóa đơn (tìm trên toàn bộ các dòng, chống false-positive)
    result.orderCode = extractOrderCode(rawLines);

    // 2. Phân vùng văn bản (Shop Header vs Khách hàng vs Ghi chú NV vs Ghi chú KH)
    var sections = splitSections(rawLines);

    // 3. Số kiện hàng (tìm ngoài vùng Shop Header)
    var nonHeaderLines = sections.customer.concat(sections.staffNote, sections.customerNote);
    result.parcelCount = extractParcelCount(nonHeaderLines);

    // 4. Người gửi (chỉ tách khi có nhãn tường minh "Người gửi:" / "Gửi từ:", không lấy tên Shop G-Nest)
    for (var si = 0; si < nonHeaderLines.length; si++) {
      var sMatch = nonHeaderLines[si].match(/^(?:NGƯỜI\s*GỬI|Người\s*gửi|Gửi\s*từ)\s*[:：]\s*(.+)$/i);
      if (sMatch) {
        var sLine = sMatch[1].trim();
        var sPhones = extractPhones(sLine);
        if (sPhones.length > 0) {
          result.senderPhone = sPhones[0].normalized;
          result.senderName = cleanEdgePunctuation(sLine.replace(sPhones[0].raw, ''));
        } else {
          result.senderName = cleanEdgePunctuation(sLine);
        }
        break;
      }
    }

    // 5. Phân tích Vùng Khách hàng
    var currentField = null;
    var addressParts = [];
    var regionVal = '';
    var inlineAddress = '';
    var customerPhones = [];

    for (var ci = 0; ci < sections.customer.length; ci++) {
      var stripped = stripRightColumns(sections.customer[ci]);
      if (stripped.phones.length > 0) {
        customerPhones = customerPhones.concat(stripped.phones);
      }

      var line = stripped.text;
      if (!line) continue;

      // Bỏ qua dòng chỉ là Người gửi đã xử lý ở trên
      if (/^(?:NGƯỜI\s*GỬI|Người\s*gửi|Gửi\s*từ)\s*[:：]/i.test(line)) {
        currentField = null;
        continue;
      }

      var mRec = line.match(RECEIVER_LABEL_RE);
      if (mRec) {
        currentField = 'receiver';
        var recVal = mRec[1].trim();
        if (recVal) {
          var recPhones = extractPhones(recVal);
          if (recPhones.length > 0) {
            var pFirst = recPhones[0];
            customerPhones.push(pFirst.normalized);
            var beforePhone = recVal.slice(0, pFirst.index).replace(/[-–—,\s]+$/, '').trim();
            var afterPhone = recVal.slice(pFirst.index + pFirst.length).replace(/^[-–—,\s]+/, '').trim();
            afterPhone = afterPhone.replace(/\s+\d{1,3}\s*(?:kiện|thùng|gói|bọc|bao).*$/i, '').trim();
            if (beforePhone && afterPhone) {
              result.receiverName = cleanSpaces(beforePhone);
              inlineAddress = cleanEdgePunctuation(afterPhone);
            } else {
              result.receiverName = cleanEdgePunctuation(beforePhone || afterPhone);
            }
          } else {
            result.receiverName = cleanSpaces(recVal);
          }
        }
        continue;
      }

      var mAddr = line.match(ADDRESS_LABEL_RE);
      if (mAddr) {
        currentField = 'address';
        if (isMeaningfulValue(mAddr[1])) {
          addressParts.push(mAddr[1].trim());
        }
        continue;
      }

      var mReg = line.match(REGION_LABEL_RE);
      if (mReg) {
        currentField = 'region';
        var cleanedReg = cleanEdgePunctuation(mReg[1]);
        if (cleanedReg) regionVal = cleanedReg;
        continue;
      }

      if (ANY_FIELD_LABEL_RE.test(line)) {
        currentField = null;
        continue;
      }

      // Dòng tiếp nối (không có nhãn ở đầu dòng)
      if (currentField === 'address') {
        addressParts.push(line);
      } else if (currentField === 'region') {
        regionVal = regionVal ? (regionVal + ', ' + cleanEdgePunctuation(line)) : cleanEdgePunctuation(line);
      } else if (currentField === 'receiver' && !result.receiverName) {
        var nextPhones = extractPhones(line);
        if (nextPhones.length > 0) {
          customerPhones.push(nextPhones[0].normalized);
          var bNext = line.slice(0, nextPhones[0].index).replace(/[-–—,\s]+$/, '').trim();
          var aNext = line.slice(nextPhones[0].index + nextPhones[0].length).replace(/^[-–—,\s]+/, '').trim();
          if (bNext && aNext) {
            result.receiverName = cleanSpaces(bNext);
            inlineAddress = cleanEdgePunctuation(aNext);
          } else {
            result.receiverName = cleanEdgePunctuation(bNext || aNext);
          }
        } else {
          result.receiverName = cleanSpaces(line);
        }
      } else if (!result.receiverName && !DOC_TITLE_RE.test(line)) {
        // Trường hợp dán tự do từ Zalo không có nhãn "Ng nhận:" (VD: "Chị Uyên Vy 0933 151 486 Thủ Dầu Một 3 kiện")
        var freePhones = extractPhones(line);
        if (freePhones.length > 0) {
          var fp = freePhones[0];
          customerPhones.push(fp.normalized);
          var bFree = line.slice(0, fp.index).replace(/[-–—,\s]+$/, '').trim();
          var aFree = line.slice(fp.index + fp.length).replace(/^[-–—,\s]+/, '').trim();
          aFree = aFree.replace(/\s+\d{1,3}\s*(?:kiện|thùng|gói|bọc|bao).*$/i, '').trim();
          if (bFree) result.receiverName = cleanSpaces(bFree);
          if (aFree && !inlineAddress) inlineAddress = cleanEdgePunctuation(aFree);
        }
      }
    }

    // 6. Ghép địa chỉ khách hàng mặc định (Địa chỉ + Khu vực, không lặp tỉnh, không lấy địa chỉ chành xe)
    var customerAddress = joinAddressParts(addressParts);
    if (!customerAddress && regionVal) {
      customerAddress = regionVal;
    } else if (customerAddress && regionVal && !isRegionIncluded(customerAddress, regionVal)) {
      customerAddress = customerAddress + ', ' + regionVal;
    }
    if (!customerAddress && inlineAddress) {
      customerAddress = inlineAddress;
    }
    if (customerAddress) {
      customerAddress = customerAddress.replace(/\s+\d{1,3}\s*(?:kiện|thùng|gói|bọc|bao).*$/i, '').trim();
    }

    // 7. Phân tích Ghi chú NV & Ghi chú KH (lấy chip gợi ý tên thật & kiểm tra fallback an toàn)
    var notesInfo = parseNotes(sections.staffNote, sections.customerNote);

    if (customerPhones.length > 0) {
      result.receiverPhone = customerPhones[0];
    } else {
      // Fallback tìm SĐT ngoài Shop Header và ngoài dòng chứa chành xe
      var fallbackLines = sections.customer.concat(sections.staffNote);
      for (var fi = 0; fi < fallbackLines.length; fi++) {
        if (/(?:chành|nhà\s*xe)/i.test(fallbackLines[fi])) continue;
        var fPhones = extractPhones(fallbackLines[fi]);
        if (fPhones.length > 0) {
          result.receiverPhone = fPhones[0].normalized;
          break;
        }
      }
    }

    // Địa chỉ mặc định = Địa chỉ khách hàng; chỉ fallback sang Gửi về nếu khách hoàn toàn chưa có địa chỉ
    result.receiverAddress = customerAddress || (notesInfo.guiVeHints[0] || '');
    result.meta.chanhXe = notesInfo.chanhXeNames[0] || '';
    result.meta.guiVeHint = notesInfo.guiVeHints[0] || '';

    // Gợi ý chọn nhanh (chỉ chứa tên thật trong ghi chú & tùy chọn khu vực/gửi về, KHÔNG BAO GIỜ chứa địa chỉ chành xe)
    var nameCandidates = [];
    if (result.receiverName) nameCandidates.push(result.receiverName);
    nameCandidates = nameCandidates.concat(notesInfo.altNames);
    result.candidates.receiverNames = uniqueNonEmpty(nameCandidates);

    var addrCandidates = [];
    if (customerAddress) addrCandidates.push(customerAddress);
    if (regionVal && !customerAddress) addrCandidates.push(regionVal);
    addrCandidates = addrCandidates.concat(notesInfo.guiVeHints);
    result.candidates.addresses = uniqueNonEmpty(addrCandidates);

    return result;
  }

  return {
    parseShippingText: parseShippingText,
    extractPhones: extractPhones,
    normalizeOrderCode: normalizeOrderCode
  };
}));
