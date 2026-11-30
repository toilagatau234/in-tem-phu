/* ==========================================================================
   codes.js — Bộ sinh Mã vạch (Code 128, EAN-13) và Mã QR (ISO/IEC 18004)
   100% thuần JavaScript + SVG, chạy hoàn toàn offline, không phụ thuộc CDN.
   ========================================================================== */

(function (global) {
  'use strict';

  const DesignerCodes = {};

  function escapeXml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ========================================================================
     1. BARCODE CODE 128 (Set B — Hỗ trợ chữ cái, số, ký tự ASCII 32..126)
     ======================================================================== */
  const CODE128_PATTERNS = [
    '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
    '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
    '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
    '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
    '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
    '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
    '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
    '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
    '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
    '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
    '114131','311141','411131','211412','211214','211232','2331112'
  ];

  function stripVietnameseForCode128(text) {
    let s = String(text || 'DTL-0001').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    s = s.replace(/đ/g, 'd').replace(/Đ/g, 'D');
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c >= 32 && c <= 126) out += s[i];
    }
    return out || 'DTL-0001';
  }

  function encodeCode128Bits(rawText) {
    const text = stripVietnameseForCode128(rawText);
    const values = [104]; // Start Code B
    let checksum = 104;
    for (let i = 0; i < text.length; i++) {
      const val = text.charCodeAt(i) - 32;
      values.push(val);
      checksum += val * (i + 1);
    }
    values.push(checksum % 103);
    values.push(106); // Stop

    const modules = [];
    for (let v = 0; v < values.length; v++) {
      const pat = CODE128_PATTERNS[values[v]];
      for (let j = 0; j < pat.length; j++) {
        const w = parseInt(pat[j], 10);
        const isBar = (j % 2 === 0);
        for (let k = 0; k < w; k++) modules.push(isBar ? 1 : 0);
      }
    }
    return { bits: modules, text };
  }

  /* ========================================================================
     2. BARCODE EAN-13 (Chuẩn siêu thị 13 số, tự động tính số kiểm tra)
     ======================================================================== */
  const EAN_L = [
    '0001101','0011001','0010011','0111101','0100011',
    '0110001','0101111','0111011','0110111','0001011'
  ];
  const EAN_G = [
    '0100111','0110011','0011011','0100001','0011101',
    '0111001','0000101','0010001','0001001','0010111'
  ];
  const EAN_R = [
    '1110010','1100110','1101100','1000010','1011100',
    '1001110','1010000','1000100','1001000','1110100'
  ];
  const EAN_PARITY = [
    'LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG',
    'LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'
  ];

  function normalizeEan13(rawText) {
    let digits = String(rawText || '').replace(/\D/g, '');
    if (digits.length < 12) digits = digits.padEnd(12, '0');
    digits = digits.slice(0, 12);
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      sum += parseInt(digits[i], 10) * (i % 2 === 0 ? 1 : 3);
    }
    const check = (10 - (sum % 10)) % 10;
    return digits + String(check);
  }

  function encodeEan13Bits(rawText) {
    const code = normalizeEan13(rawText);
    const first = parseInt(code[0], 10);
    const parity = EAN_PARITY[first];
    let bitStr = '101';
    for (let i = 1; i <= 6; i++) {
      const d = parseInt(code[i], 10);
      bitStr += (parity[i - 1] === 'L') ? EAN_L[d] : EAN_G[d];
    }
    bitStr += '01010';
    for (let i = 7; i <= 12; i++) {
      const d = parseInt(code[i], 10);
      bitStr += EAN_R[d];
    }
    bitStr += '101';
    const bits = [];
    for (let i = 0; i < bitStr.length; i++) bits.push(bitStr[i] === '1' ? 1 : 0);
    return { bits, text: code };
  }

  DesignerCodes.renderBarcodeSVG = function (value, options) {
    const opts = options || {};
    const format = (opts.format || 'CODE128').toUpperCase();
    const showText = opts.showText !== false;
    const quiet = opts.quietZone != null ? opts.quietZone : 8;
    const encoded = (format === 'EAN13') ? encodeEan13Bits(value) : encodeCode128Bits(value);
    const bits = encoded.bits;
    const totalW = bits.length + quiet * 2;
    const barH = showText ? 46 : 60;
    const totalH = 60;

    // Gộp các vạch liền nhau thành 1 rect để SVG nhẹ và siêu nét
    let rects = '';
    let i = 0;
    while (i < bits.length) {
      if (bits[i] === 1) {
        const start = i;
        while (i < bits.length && bits[i] === 1) i++;
        const len = i - start;
        rects += `<rect x="${start + quiet}" y="0" width="${len}" height="${barH}" fill="#000"/>`;
      } else {
        i++;
      }
    }

    let textEl = '';
    if (showText) {
      const fontSize = Math.max(8, Math.min(13, totalW * 0.085));
      textEl = `<text x="${totalW / 2}" y="${totalH - 2}" text-anchor="middle" font-family="ui-monospace, Consolas, monospace" font-size="${fontSize.toFixed(1)}" font-weight="700" fill="#000">${escapeXml(encoded.text)}</text>`;
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" preserveAspectRatio="none" width="100%" height="100%" shape-rendering="crispEdges"><rect width="${totalW}" height="${totalH}" fill="#fff"/>${rects}${textEl}</svg>`;
  };

  /* ========================================================================
     3. QR CODE GENERATOR (ISO/IEC 18004 — Version 1..10, Byte Mode UTF-8)
     ======================================================================== */
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(ecLen) {
    let poly = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const res = new Uint8Array(data.length + ecLen);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // [totalCodewords, ecPerBlock, numBlocksGroup1, dataPerBlockG1, numBlocksG2, dataPerBlockG2]
  // Index by version (1..10), keyed by EC level L, M, Q, H
  const QR_TABLE = {
    L: [
      null,
      [26, 7, 1, 19, 0, 0],
      [44, 10, 1, 34, 0, 0],
      [70, 15, 1, 55, 0, 0],
      [100, 20, 1, 80, 0, 0],
      [134, 26, 1, 108, 0, 0],
      [172, 18, 2, 68, 0, 0],
      [196, 20, 2, 78, 0, 0],
      [242, 24, 2, 97, 0, 0],
      [292, 30, 2, 116, 0, 0],
      [346, 18, 2, 68, 2, 69]
    ],
    M: [
      null,
      [26, 10, 1, 16, 0, 0],
      [44, 16, 1, 28, 0, 0],
      [70, 26, 1, 44, 0, 0],
      [100, 18, 2, 32, 0, 0],
      [134, 24, 2, 43, 0, 0],
      [172, 16, 4, 27, 0, 0],
      [196, 18, 4, 31, 0, 0],
      [242, 22, 2, 38, 2, 39],
      [292, 22, 3, 36, 2, 37],
      [346, 26, 4, 43, 1, 44]
    ],
    Q: [
      null,
      [26, 13, 1, 13, 0, 0],
      [44, 22, 1, 22, 0, 0],
      [70, 18, 2, 17, 0, 0],
      [100, 26, 2, 24, 0, 0],
      [134, 18, 2, 15, 2, 16],
      [172, 24, 4, 19, 0, 0],
      [196, 18, 2, 14, 4, 15],
      [242, 22, 4, 18, 2, 19],
      [292, 20, 4, 16, 4, 17],
      [346, 24, 6, 19, 2, 20]
    ],
    H: [
      null,
      [26, 17, 1, 9, 0, 0],
      [44, 28, 1, 16, 0, 0],
      [70, 22, 2, 13, 0, 0],
      [100, 16, 4, 9, 0, 0],
      [134, 22, 2, 11, 2, 12],
      [172, 28, 4, 15, 0, 0],
      [196, 26, 4, 13, 1, 14],
      [242, 26, 4, 14, 2, 15],
      [292, 24, 4, 12, 4, 13],
      [346, 28, 6, 15, 2, 16]
    ]
  };

  const ALIGN_POS = [
    null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
    [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]
  ];

  const EC_FORMAT_BITS = { L: 1, M: 0, Q: 3, H: 2 };

  function toUtf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) { bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f)); }
      else { bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f)); }
    }
    return bytes;
  }

  function getFormatBits(ecLevel, mask) {
    const data = (EC_FORMAT_BITS[ecLevel] << 3) | mask;
    let rem = data << 10;
    const poly = 0x537;
    for (let i = 14; i >= 10; i--) {
      if ((rem >> i) & 1) rem ^= poly << (i - 10);
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function getVersionBits(version) {
    let rem = version << 12;
    const poly = 0x1f25;
    for (let i = 17; i >= 12; i--) {
      if ((rem >> i) & 1) rem ^= poly << (i - 12);
    }
    return (version << 12) | rem;
  }

  function generateQrMatrix(text, ecLevel) {
    const ec = QR_TABLE[ecLevel] ? ecLevel : 'M';
    const bytes = toUtf8Bytes(String(text || 'https://daitailoi.vn'));
    let version = 1;
    let spec = null;

    for (let v = 1; v <= 10; v++) {
      const s = QR_TABLE[ec][v];
      const dataCapacity = s[2] * s[3] + s[4] * s[5];
      const charCountBits = v <= 9 ? 8 : 16;
      const totalBitsNeeded = 4 + charCountBits + bytes.length * 8;
      if (Math.ceil(totalBitsNeeded / 8) <= dataCapacity) {
        version = v;
        spec = s;
        break;
      }
    }
    if (!spec) {
      // Nếu quá dài thì cắt gọn vừa Version 10
      version = 10;
      spec = QR_TABLE[ec][10];
    }

    const [, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data] = spec;
    const totalDataCodewords = g1Blocks * g1Data + g2Blocks * g2Data;
    const charCountBits = version <= 9 ? 8 : 16;
    const maxBytes = totalDataCodewords - (version <= 9 ? 2 : 3);
    const payload = bytes.slice(0, Math.max(1, maxBytes));

    // Bit buffer
    const bitArr = [];
    function pushBits(val, len) {
      for (let i = len - 1; i >= 0; i--) bitArr.push((val >> i) & 1);
    }
    pushBits(0b0100, 4); // Byte mode
    pushBits(payload.length, charCountBits);
    for (let i = 0; i < payload.length; i++) pushBits(payload[i], 8);

    const maxDataBits = totalDataCodewords * 8;
    const termLen = Math.min(4, maxDataBits - bitArr.length);
    for (let i = 0; i < termLen; i++) bitArr.push(0);
    while (bitArr.length % 8 !== 0) bitArr.push(0);

    const dataCodewords = [];
    for (let i = 0; i < bitArr.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bitArr[i + j];
      dataCodewords.push(b);
    }
    const padBytes = [0xec, 0x11];
    let pIdx = 0;
    while (dataCodewords.length < totalDataCodewords) {
      dataCodewords.push(padBytes[pIdx % 2]);
      pIdx++;
    }

    // Split blocks & compute RS EC
    const blocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let b = 0; b < g1Blocks; b++) {
      const slice = dataCodewords.slice(offset, offset + g1Data);
      offset += g1Data;
      blocks.push(slice);
      ecBlocks.push(rsEncode(slice, ecPerBlock));
    }
    for (let b = 0; b < g2Blocks; b++) {
      const slice = dataCodewords.slice(offset, offset + g2Data);
      offset += g2Data;
      blocks.push(slice);
      ecBlocks.push(rsEncode(slice, ecPerBlock));
    }

    // Interleave codewords
    const finalBytes = [];
    const maxBlockLen = Math.max(g1Data, g2Data);
    for (let i = 0; i < maxBlockLen; i++) {
      for (let b = 0; b < blocks.length; b++) {
        if (i < blocks[b].length) finalBytes.push(blocks[b][i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        finalBytes.push(ecBlocks[b][i]);
      }
    }

    const finalBits = [];
    for (let i = 0; i < finalBytes.length; i++) {
      for (let j = 7; j >= 0; j--) finalBits.push((finalBytes[i] >> j) & 1);
    }

    // Build matrix
    const size = version * 4 + 17;
    const mat = Array.from({ length: size }, () => new Int8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    function setFunc(r, c, val) {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        mat[r][c] = val ? 1 : 0;
        isFunc[r][c] = 1;
      }
    }

    // Finder patterns + separators
    function drawFinder(r0, c0) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr, c = c0 + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setFunc(r, c, inOuter && (onBorder || inCore));
        }
      }
    }
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    const aligns = ALIGN_POS[version];
    for (let i = 0; i < aligns.length; i++) {
      for (let j = 0; j < aligns.length; j++) {
        const cr = aligns[i], cc = aligns[j];
        if (isFunc[cr][cc]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const onEdge = Math.abs(dr) === 2 || Math.abs(dc) === 2;
            const center = dr === 0 && dc === 0;
            setFunc(cr + dr, cc + dc, onEdge || center);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0);
      if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0);
    }

    // Dark module & reserve format info
    setFunc(size - 8, 8, 1);
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        isFunc[8][i] = 1;
        isFunc[i][8] = 1;
      }
    }
    for (let i = 0; i < 8; i++) {
      isFunc[8][size - 1 - i] = 1;
      isFunc[size - 1 - i][8] = 1;
    }

    // Version info for v >= 7
    if (version >= 7) {
      const vBits = getVersionBits(version);
      for (let i = 0; i < 18; i++) {
        const bit = (vBits >> i) & 1;
        const r = Math.floor(i / 3);
        const c = size - 11 + (i % 3);
        setFunc(r, c, bit);
        setFunc(c, r, bit);
      }
    }

    // Place data bits in zig-zag
    let bitIdx = 0;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < size; step++) {
        const r = upward ? (size - 1 - step) : step;
        for (let colOff = 0; colOff < 2; colOff++) {
          const c = right - colOff;
          if (!isFunc[r][c]) {
            mat[r][c] = bitIdx < finalBits.length ? finalBits[bitIdx++] : 0;
          }
        }
      }
      upward = !upward;
    }

    function applyMask(maskId) {
      const out = mat.map(row => new Int8Array(row));
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (isFunc[r][c]) continue;
          let invert = false;
          switch (maskId) {
            case 0: invert = (r + c) % 2 === 0; break;
            case 1: invert = r % 2 === 0; break;
            case 2: invert = c % 3 === 0; break;
            case 3: invert = (r + c) % 3 === 0; break;
            case 4: invert = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; break;
            case 5: invert = ((r * c) % 2) + ((r * c) % 3) === 0; break;
            case 6: invert = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0; break;
            case 7: invert = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0; break;
          }
          if (invert) out[r][c] ^= 1;
        }
      }
      // Write format info
      const fBits = getFormatBits(ec, maskId);
      const coords1 = [
        [8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],
        [7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]
      ];
      const coords2 = [
        [size-1,8],[size-2,8],[size-3,8],[size-4,8],[size-5,8],[size-6,8],[size-7,8],
        [8,size-8],[8,size-7],[8,size-6],[8,size-5],[8,size-4],[8,size-3],[8,size-2],[8,size-1]
      ];
      for (let i = 0; i < 15; i++) {
        const bit = (fBits >> (14 - i)) & 1;
        out[coords1[i][0]][coords1[i][1]] = bit;
        out[coords2[i][0]][coords2[i][1]] = bit;
      }
      return out;
    }

    function calcPenalty(m) {
      let pen = 0;
      // Rule 1: consecutive modules
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 1; c < size; c++) {
          if (m[r][c] === m[r][c - 1]) {
            run++;
            if (run === 5) pen += 3;
            else if (run > 5) pen += 1;
          } else run = 1;
        }
      }
      for (let c = 0; c < size; c++) {
        let run = 1;
        for (let r = 1; r < size; r++) {
          if (m[r][c] === m[r - 1][c]) {
            run++;
            if (run === 5) pen += 3;
            else if (run > 5) pen += 1;
          } else run = 1;
        }
      }
      // Rule 2: 2x2 blocks
      for (let r = 0; r < size - 1; r++) {
        for (let c = 0; c < size - 1; c++) {
          const v = m[r][c];
          if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) pen += 3;
        }
      }
      // Rule 4: balance
      let dark = 0;
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) if (m[r][c]) dark++;
      }
      const ratio = Math.abs((dark * 100) / (size * size) - 50);
      pen += Math.floor(ratio / 5) * 10;
      return pen;
    }

    let bestMat = null;
    let bestPen = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const candidate = applyMask(mask);
      const p = calcPenalty(candidate);
      if (p < bestPen) {
        bestPen = p;
        bestMat = candidate;
      }
    }
    return bestMat;
  }

  DesignerCodes.renderQrSVG = function (text, options) {
    const opts = options || {};
    const ec = opts.ecLevel || 'M';
    const margin = opts.margin != null ? opts.margin : 2;
    const fg = opts.color || '#000000';
    const bg = opts.bgColor || '#ffffff';
    const matrix = generateQrMatrix(text, ec);
    const n = matrix.length;
    const total = n + margin * 2;

    let pathD = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (matrix[r][c]) {
          pathD += `M${c + margin},${r + margin}h1v1h-1z`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="100%" height="100%" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${bg}"/><path d="${pathD}" fill="${fg}"/></svg>`;
  };

  global.DesignerCodes = DesignerCodes;
})(window);
