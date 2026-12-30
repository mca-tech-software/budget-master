/**
 * Budget Master v107 — Zero-Dependency Offline Excel (.xlsx), CSV & TSV Engine
 * Parses real .xlsx workbooks (preserving both cached values and raw formulas)
 * and writes formatted 12-column .xlsx workbooks with live =SUM() formulas,
 * 100% client-side with zero external CDN dependencies.
 */
const XlsxEngine = (() => {
  // ---- CRC-32 table for ZIP generation ----
  const CRC_TABLE = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    CRC_TABLE[n] = c >>> 0;
  }

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  // ---- Pure-JS ZIP Reader using native DecompressionStream('deflate-raw') ----
  async function inflateRaw(compressedBytes) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Your browser does not support native DecompressionStream. Please use CSV or Copy-Paste from Excel.');
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(compressedBytes);
    writer.close();
    const res = new Response(ds.readable);
    const buf = await res.arrayBuffer();
    return new Uint8Array(buf);
  }

  async function unzipEntries(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const view = new DataView(arrayBuffer);

    let eocdOffset = -1;
    const minOffset = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minOffset; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset === -1) {
      throw new Error('Invalid .xlsx file (ZIP End of Central Directory not found). Note: password-encrypted Excel files must be saved unencrypted before import.');
    }

    const totalEntries = view.getUint16(eocdOffset + 10, true);
    const cdOffset = view.getUint32(eocdOffset + 16, true);
    const decoder = new TextDecoder('utf-8');
    const entries = new Map();
    let ptr = cdOffset;

    for (let i = 0; i < totalEntries; i++) {
      if (view.getUint32(ptr, true) !== 0x02014b50) break;
      const method = view.getUint16(ptr + 10, true);
      const compSize = view.getUint32(ptr + 20, true);
      const nameLen = view.getUint16(ptr + 28, true);
      const extraLen = view.getUint16(ptr + 30, true);
      const commentLen = view.getUint16(ptr + 32, true);
      const localHeaderOffset = view.getUint32(ptr + 42, true);
      const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
      entries.set(name, { method, compSize, localHeaderOffset });
      ptr += 46 + nameLen + extraLen + commentLen;
    }

    async function readText(name) {
      const entry = entries.get(name);
      if (!entry) return null;
      const lh = entry.localHeaderOffset;
      if (view.getUint32(lh, true) !== 0x04034b50) return null;
      const lhNameLen = view.getUint16(lh + 26, true);
      const lhExtraLen = view.getUint16(lh + 28, true);
      const dataStart = lh + 30 + lhNameLen + lhExtraLen;
      const slice = bytes.subarray(dataStart, dataStart + entry.compSize);
      let rawBytes;
      if (entry.method === 0) {
        rawBytes = slice;
      } else if (entry.method === 8) {
        rawBytes = await inflateRaw(slice);
      } else {
        throw new Error(`Unsupported ZIP compression method (${entry.method}) in ${name}.`);
      }
      return decoder.decode(rawBytes);
    }

    return { entries, readText };
  }

  function colLettersToIndex(letters) {
    let idx = 0;
    for (let i = 0; i < letters.length; i++) {
      idx = idx * 26 + (letters.charCodeAt(i) - 64);
    }
    return idx - 1;
  }

  function indexToColLetters(idx) {
    let s = '';
    let n = idx + 1;
    while (n > 0) {
      const rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function parseCellRef(ref) {
    const m = /^([A-Z]+)(\d+)$/i.exec(ref || '');
    if (!m) return null;
    return { col: colLettersToIndex(m[1].toUpperCase()), row: parseInt(m[2], 10) - 1 };
  }

  function parseXml(xmlText) {
    return new DOMParser().parseFromString(xmlText, 'application/xml');
  }

  function getElementsByLocalName(root, localName) {
    const out = [];
    const all = root.getElementsByTagName('*');
    for (let i = 0; i < all.length; i++) {
      if (all[i].localName === localName) out.push(all[i]);
    }
    return out;
  }

  async function parseXlsx(arrayBuffer) {
    const zip = await unzipEntries(arrayBuffer);
    const wbXml = await zip.readText('xl/workbook.xml');
    if (!wbXml) throw new Error('Missing xl/workbook.xml inside .xlsx archive.');

    const relsXml = await zip.readText('xl/_rels/workbook.xml.rels');
    const relMap = new Map();
    if (relsXml) {
      const relDoc = parseXml(relsXml);
      for (const rel of getElementsByLocalName(relDoc, 'Relationship')) {
        const id = rel.getAttribute('Id');
        let target = rel.getAttribute('Target') || '';
        if (target.startsWith('/')) target = target.slice(1);
        else if (!target.startsWith('xl/')) target = 'xl/' + target.replace(/^\.\//, '');
        relMap.set(id, target);
      }
    }

    const sharedStrings = [];
    const ssXml = await zip.readText('xl/sharedStrings.xml');
    if (ssXml) {
      const ssDoc = parseXml(ssXml);
      for (const si of getElementsByLocalName(ssDoc, 'si')) {
        const tNodes = getElementsByLocalName(si, 't');
        sharedStrings.push(tNodes.map((n) => n.textContent || '').join(''));
      }
    }

    const wbDoc = parseXml(wbXml);
    const sheetEls = getElementsByLocalName(wbDoc, 'sheet');
    const sheetNames = [];
    const sheets = {};

    for (let sIdx = 0; sIdx < sheetEls.length; sIdx++) {
      const sEl = sheetEls[sIdx];
      const name = sEl.getAttribute('name') || `Sheet${sIdx + 1}`;
      const rId =
        sEl.getAttribute('r:id') ||
        sEl.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      const targetPath = relMap.get(rId) || `xl/worksheets/sheet${sIdx + 1}.xml`;
      const sheetXml = await zip.readText(targetPath);
      if (!sheetXml) continue;

      const sDoc = parseXml(sheetXml);
      const rowEls = getElementsByLocalName(sDoc, 'row');
      const rows = [];
      let maxCol = 0;

      for (const rEl of rowEls) {
        const rAttr = rEl.getAttribute('r');
        const rowIdx = rAttr ? parseInt(rAttr, 10) - 1 : rows.length;
        while (rows.length <= rowIdx) rows.push([]);
        const cEls = getElementsByLocalName(rEl, 'c');

        for (const cEl of cEls) {
          const ref = parseCellRef(cEl.getAttribute('r'));
          const colIdx = ref ? ref.col : rows[rowIdx].length;
          if (colIdx > maxCol) maxCol = colIdx;
          const cellType = cEl.getAttribute('t') || 'n';
          let f = null;
          let v = null;

          for (let ci = 0; ci < cEl.childNodes.length; ci++) {
            const child = cEl.childNodes[ci];
            if (child.localName === 'f') {
              f = (child.textContent || '').trim() || null;
            } else if (child.localName === 'v') {
              v = child.textContent;
            } else if (child.localName === 'is') {
              const tNodes = getElementsByLocalName(child, 't');
              v = tNodes.map((n) => n.textContent || '').join('');
            }
          }

          if (cellType === 's' && v !== null) {
            const idx = parseInt(v, 10);
            v = Number.isFinite(idx) && sharedStrings[idx] !== undefined ? sharedStrings[idx] : '';
          } else if (cellType === 'b' && v !== null) {
            v = v === '1' ? 'TRUE' : 'FALSE';
          } else if (cellType === 'n' && v !== null && v !== '') {
            const num = Number(v);
            v = Number.isFinite(num) ? num : v;
          }
          rows[rowIdx][colIdx] = { v, f };
        }
      }

      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c <= maxCol; c++) {
          if (!rows[r][c]) rows[r][c] = { v: null, f: null };
        }
      }
      sheetNames.push(name);
      sheets[name] = rows;
    }

    return { sheetNames, sheets };
  }

  function parseDelimitedText(text, forceTab = false) {
    const clean = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!clean) return { sheetNames: ['Pasted Data'], sheets: { 'Pasted Data': [] } };
    const firstLine = clean.split('\n')[0] || '';
    const delimiter = forceTab || firstLine.includes('\t') ? '\t' : ',';
    const rows = [];
    let currentRow = [];
    let currentField = '';
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"') {
          if (clean[i + 1] === '"') {
            currentField += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          currentField += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === delimiter) {
          currentRow.push({ v: parseScalarCell(currentField), f: null });
          currentField = '';
        } else if (ch === '\n') {
          currentRow.push({ v: parseScalarCell(currentField), f: null });
          rows.push(currentRow);
          currentRow = [];
          currentField = '';
        } else {
          currentField += ch;
        }
      }
    }

    currentRow.push({ v: parseScalarCell(currentField), f: null });
    rows.push(currentRow);
    const maxCol = rows.reduce((m, r) => Math.max(m, r.length), 0);
    for (const r of rows) {
      while (r.length < maxCol) r.push({ v: null, f: null });
    }
    return { sheetNames: ['Imported Sheet'], sheets: { 'Imported Sheet': rows } };
  }

  function parseScalarCell(raw) {
    const s = (raw || '').trim();
    if (s === '') return null;
    const isParenNeg = /^\(.*\)$/.test(s);
    const stripped = s.replace(/[$,()\s]/g, '');
    if (/^-?\d+(\.\d+)?$/.test(stripped)) {
      const val = Number(stripped);
      return isParenNeg ? -Math.abs(val) : val;
    }
    return s;
  }

  function parseCurrencyToCents(val) {
    if (val === null || val === undefined || val === '') return null;
    if (typeof val === 'number') {
      return Number.isFinite(val) ? Math.round(val * 100) : null;
    }
    const s = String(val).trim();
    if (!s || s === '-' || s === '—') return null;
    const isParenNeg = /^\(.*\)$/.test(s);
    const stripped = s.replace(/[$,()\s]/g, '');
    if (!/^-?\d+(\.\d+)?$/.test(stripped)) return null;
    const num = Number(stripped);
    if (!Number.isFinite(num)) return null;
    return Math.round((isParenNeg ? -Math.abs(num) : num) * 100);
  }

  // ---- Pure-JS .xlsx Writer (Stored ZIP + OOXML with live Excel formulas) ----
  function xmlEscape(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function buildZipStored(fileList) {
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const file of fileList) {
      const nameBytes = encoder.encode(file.name);
      const dataBytes = encoder.encode(file.content);
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      const lh = new Uint8Array(30 + nameBytes.length);
      const lhv = new DataView(lh.buffer);
      lhv.setUint32(0, 0x04034b50, true);
      lhv.setUint16(4, 20, true);
      lhv.setUint16(6, 0, true);
      lhv.setUint16(8, 0, true);
      lhv.setUint16(10, 0, true);
      lhv.setUint16(12, 0x5421, true);
      lhv.setUint32(14, crc, true);
      lhv.setUint32(18, size, true);
      lhv.setUint32(22, size, true);
      lhv.setUint16(26, nameBytes.length, true);
      lhv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);
      localParts.push(lh, dataBytes);

      const ch = new Uint8Array(46 + nameBytes.length);
      const chv = new DataView(ch.buffer);
      chv.setUint32(0, 0x02014b50, true);
      chv.setUint16(4, 20, true);
      chv.setUint16(6, 20, true);
      chv.setUint16(8, 0, true);
      chv.setUint16(10, 0, true);
      chv.setUint16(12, 0, true);
      chv.setUint16(14, 0x5421, true);
      chv.setUint32(16, crc, true);
      chv.setUint32(20, size, true);
      chv.setUint32(24, size, true);
      chv.setUint16(28, nameBytes.length, true);
      chv.setUint16(30, 0, true);
      chv.setUint16(32, 0, true);
      chv.setUint16(34, 0, true);
      chv.setUint16(36, 0, true);
      chv.setUint32(38, 0, true);
      chv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      centralParts.push(ch);

      offset += lh.length + dataBytes.length;
    }

    const cdStart = offset;
    const cdSize = centralParts.reduce((s, p) => s + p.length, 0);
    const eocd = new Uint8Array(22);
    const eocdv = new DataView(eocd.buffer);
    eocdv.setUint32(0, 0x06054b50, true);
    eocdv.setUint16(4, 0, true);
    eocdv.setUint16(6, 0, true);
    eocdv.setUint16(8, fileList.length, true);
    eocdv.setUint16(10, fileList.length, true);
    eocdv.setUint32(12, cdSize, true);
    eocdv.setUint32(16, cdStart, true);
    eocdv.setUint16(20, 0, true);

    const totalLen = cdStart + cdSize + 22;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const p of localParts) { out.set(p, pos); pos += p.length; }
    for (const p of centralParts) { out.set(p, pos); pos += p.length; }
    out.set(eocd, pos);
    return new Blob([out], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
  }

  function exportBudgetToXlsxBlob(state) {
    const yearKeys = Object.keys(state.years || {}).sort();
    if (yearKeys.length === 0) throw new Error('No fiscal years available to export.');

    const files = [];
    const contentTypeOverrides = [];
    const workbookSheets = [];
    const workbookRels = [];
    const MONTHS = ['01','02','03','04','05','06','07','08','09','10','11','12'];
    const MONTH_LABELS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

    yearKeys.forEach((yr, idx) => {
      const sheetNum = idx + 1;
      const yearObj = state.years[yr];
      const safeName = String(yr).replace(/[\\/*?:[\]]/g, '').slice(0, 31) || `Year${sheetNum}`;

      contentTypeOverrides.push(
        `<Override PartName="/xl/worksheets/sheet${sheetNum}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
      );
      workbookSheets.push(
        `<sheet name="${xmlEscape(safeName)}" sheetId="${sheetNum}" r:id="rId${sheetNum}"/>`
      );
      workbookRels.push(
        `<Relationship Id="rId${sheetNum}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${sheetNum}.xml"/>`
      );

      // Columns: A=Category, B=Group, C=Sub-Item, D=Payment, E=Frequency, F=Bill Month, G=Due Day, H=Rollover, I=Annual Budget, J..U=Jan..Dec, V=YTD Spent, W=Remaining
      const headers = ['Category', 'Group', 'Sub-Item', 'Payment', 'Frequency', 'Bill Month', 'Due Day', 'Rollover', 'Annual Budget', ...MONTH_LABELS, 'YTD Spent', 'Remaining'];
      const rowXmls = [];

      let hCells = '';
      headers.forEach((h, cIdx) => {
        const ref = `${indexToColLetters(cIdx)}1`;
        hCells += `<c r="${ref}" t="inlineStr" s="1"><is><t>${xmlEscape(h)}</t></is></c>`;
      });
      rowXmls.push(`<row r="1">${hCells}</row>`);

      let rNum = 2;
      const cats = yearObj.categories || [];
      cats.forEach((cat) => {
        const subs = Array.isArray(cat.subItems) ? cat.subItems : [];
        const hasSubs = subs.length > 0;
        const parentRowNum = rNum;

        let pCells = '';
        const formatFreqLabel = (f) => {
          switch (String(f || '').toLowerCase()) {
            case 'bimonthly': return 'Bi-Monthly';
            case 'quarterly': return 'Quarterly';
            case 'semiannual': return 'Semi-Annual';
            case 'annual': return 'Annual';
            default: return 'Monthly';
          }
        };
        const formatBillMonthLabel = (mKey) => {
          const idxM = MONTHS.indexOf(String(mKey || ''));
          return idxM >= 0 ? MONTH_LABELS[idxM] : '';
        };

        pCells += `<c r="A${parentRowNum}" t="inlineStr"${hasSubs ? ' s="1"' : ''}><is><t>${xmlEscape(cat.name)}</t></is></c>`;
        pCells += `<c r="B${parentRowNum}" t="inlineStr"><is><t>${xmlEscape(cat.group || 'General')}</t></is></c>`;
        const catHasSched = !hasSubs && (cat.dueDay || (cat.frequency && cat.frequency !== 'monthly'));
        const catPayLabel = catHasSched ? (cat.paymentMethod === 'auto' ? 'Auto' : 'Manual') : '';
        const catFreqLabel = catHasSched ? formatFreqLabel(cat.frequency) : '';
        const catBillMoLabel = catHasSched && cat.frequency && cat.frequency !== 'monthly' ? formatBillMonthLabel(cat.billMonth || '01') : '';
        pCells += `<c r="C${parentRowNum}" t="inlineStr"><is><t></t></is></c>`;
        pCells += `<c r="D${parentRowNum}" t="inlineStr"><is><t>${catPayLabel}</t></is></c>`;
        pCells += `<c r="E${parentRowNum}" t="inlineStr"><is><t>${catFreqLabel}</t></is></c>`;
        pCells += `<c r="F${parentRowNum}" t="inlineStr"><is><t>${catBillMoLabel}</t></is></c>`;
        if (!hasSubs && cat.dueDay !== null && cat.dueDay !== undefined && cat.dueDay !== '') {
          pCells += `<c r="G${parentRowNum}"><v>${Number(cat.dueDay)}</v></c>`;
        } else {
          pCells += `<c r="G${parentRowNum}" t="inlineStr"><is><t></t></is></c>`;
        }
        pCells += `<c r="H${parentRowNum}" t="inlineStr"><is><t>${cat.rollover ? 'Yes' : 'No'}</t></is></c>`;
        pCells += `<c r="I${parentRowNum}" s="2"><v>${((cat.annualBudgetCents || 0) / 100).toFixed(2)}</v></c>`;

        if (hasSubs) {
          const firstSubRow = parentRowNum + 1;
          const lastSubRow = parentRowNum + subs.length;
          MONTHS.forEach((mKey, mIdx) => {
            const colRef = indexToColLetters(9 + mIdx);
            pCells += `<c r="${colRef}${parentRowNum}" s="2"><f>SUM(${colRef}${firstSubRow}:${colRef}${lastSubRow})</f></c>`;
          });
        } else {
          MONTHS.forEach((mKey, mIdx) => {
            const colRef = indexToColLetters(9 + mIdx);
            const val = cat.monthlyActualsCents ? cat.monthlyActualsCents[mKey] : null;
            if (val !== null && val !== undefined) {
              pCells += `<c r="${colRef}${parentRowNum}" s="2"><v>${(val / 100).toFixed(2)}</v></c>`;
            }
          });
        }

        // Column V (21) = YTD Spent = SUM(J{r}:U{r})
        pCells += `<c r="V${parentRowNum}" s="2"><f>SUM(J${parentRowNum}:U${parentRowNum})</f></c>`;
        // Column W (22) = Remaining = I{r}-V{r}
        pCells += `<c r="W${parentRowNum}" s="2"><f>I${parentRowNum}-V${parentRowNum}</f></c>`;
        rowXmls.push(`<row r="${parentRowNum}">${pCells}</row>`);
        rNum++;

        // Write sub-item rows directly beneath parent category
        subs.forEach((sub) => {
          const subRowNum = rNum;
          const payLabel = sub.paymentMethod === 'auto' ? 'Auto' : 'Manual';
          const freqLabel = formatFreqLabel(sub.frequency);
          const billMoLabel = sub.frequency && sub.frequency !== 'monthly' ? formatBillMonthLabel(sub.billMonth || '01') : '';
          let sCells = '';
          sCells += `<c r="A${subRowNum}" t="inlineStr"><is><t>${xmlEscape(cat.name)}</t></is></c>`;
          sCells += `<c r="B${subRowNum}" t="inlineStr"><is><t>${xmlEscape(cat.group || 'General')}</t></is></c>`;
          sCells += `<c r="C${subRowNum}" t="inlineStr"><is><t>${xmlEscape(sub.name)}</t></is></c>`;
          sCells += `<c r="D${subRowNum}" t="inlineStr"><is><t>${payLabel}</t></is></c>`;
          sCells += `<c r="E${subRowNum}" t="inlineStr"><is><t>${freqLabel}</t></is></c>`;
          sCells += `<c r="F${subRowNum}" t="inlineStr"><is><t>${billMoLabel}</t></is></c>`;
          if (sub.dueDay !== null && sub.dueDay !== undefined && sub.dueDay !== '') {
            sCells += `<c r="G${subRowNum}"><v>${Number(sub.dueDay)}</v></c>`;
          } else {
            sCells += `<c r="G${subRowNum}" t="inlineStr"><is><t></t></is></c>`;
          }
          sCells += `<c r="H${subRowNum}" t="inlineStr"><is><t></t></is></c>`;
          MONTHS.forEach((mKey, mIdx) => {
            const colRef = indexToColLetters(9 + mIdx);
            const val = sub.monthlyActualsCents ? sub.monthlyActualsCents[mKey] : null;
            if (val !== null && val !== undefined) {
              sCells += `<c r="${colRef}${subRowNum}" s="2"><v>${(val / 100).toFixed(2)}</v></c>`;
            }
          });
          sCells += `<c r="V${subRowNum}" s="2"><f>SUM(J${subRowNum}:U${subRowNum})</f></c>`;
          rowXmls.push(`<row r="${subRowNum}">${sCells}</row>`);
          rNum++;
        });
      });

      const totalRow = rNum;
      const lastDataRow = Math.max(2, totalRow - 1);
      let tCells = `<c r="A${totalRow}" t="inlineStr" s="1"><is><t>TOTAL EXPENSES</t></is></c>`;
      for (let cIdx = 8; cIdx <= 22; cIdx++) {
        const col = indexToColLetters(cIdx);
        // Sum only top-level category rows (where Sub-Item column C is blank) to prevent double-counting sub-items
        tCells += `<c r="${col}${totalRow}" s="3"><f>SUMIF(C2:C${lastDataRow},"",${col}2:${col}${lastDataRow})</f></c>`;
      }
      rowXmls.push(`<row r="${totalRow}">${tCells}</row>`);

      const incSources = Array.isArray(yearObj.incomeSources) ? yearObj.incomeSources : [];
      const extraInc = Array.isArray(yearObj.extraIncome) ? yearObj.extraIncome : [];
      if (incSources.length > 0 || extraInc.length > 0) {
        let curR = totalRow + 2;
        rowXmls.push(
          `<row r="${curR}">` +
          `<c r="A${curR}" t="inlineStr" s="1"><is><t>ANNUAL INCOME SOURCES</t></is></c>` +
          `<c r="B${curR}" t="inlineStr" s="1"><is><t>Type</t></is></c>` +
          `<c r="I${curR}" t="inlineStr" s="1"><is><t>Annual Amount</t></is></c>` +
          `</row>`
        );
        curR++;
        const firstIncRow = curR;
        for (const inc of incSources) {
          rowXmls.push(
            `<row r="${curR}">` +
            `<c r="A${curR}" t="inlineStr"><is><t>${xmlEscape(inc.name)}</t></is></c>` +
            `<c r="B${curR}" t="inlineStr"><is><t>Income</t></is></c>` +
            `<c r="I${curR}" s="2"><v>${((inc.annualAmountCents || 0) / 100).toFixed(2)}</v></c>` +
            `</row>`
          );
          curR++;
        }
        for (const ext of extraInc) {
          rowXmls.push(
            `<row r="${curR}">` +
            `<c r="A${curR}" t="inlineStr"><is><t>${xmlEscape(ext.name)}</t></is></c>` +
            `<c r="B${curR}" t="inlineStr"><is><t>Extra Income</t></is></c>` +
            `<c r="I${curR}" s="2"><v>${((ext.amountCents || 0) / 100).toFixed(2)}</v></c>` +
            `</row>`
          );
          curR++;
        }
        const lastIncRow = curR - 1;
        rowXmls.push(
          `<row r="${curR}">` +
          `<c r="A${curR}" t="inlineStr" s="1"><is><t>TOTAL INCOME BUDGET</t></is></c>` +
          `<c r="I${curR}" s="3"><f>SUM(I${firstIncRow}:I${lastIncRow})</f></c>` +
          `</row>`
        );
        curR++;
        rowXmls.push(
          `<row r="${curR}">` +
          `<c r="A${curR}" t="inlineStr" s="1"><is><t>NET REMAINING BUDGET</t></is></c>` +
          `<c r="I${curR}" s="3"><f>I${curR - 1}-V${totalRow}</f></c>` +
          `</row>`
        );
      }

      const sheetXml =
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
        `<cols>` +
        `<col min="1" max="1" width="24" customWidth="1"/>` +
        `<col min="2" max="2" width="18" customWidth="1"/>` +
        `<col min="3" max="3" width="20" customWidth="1"/>` +
        `<col min="4" max="4" width="11" customWidth="1"/>` +
        `<col min="5" max="5" width="13" customWidth="1"/>` +
        `<col min="6" max="6" width="11" customWidth="1"/>` +
        `<col min="7" max="7" width="10" customWidth="1"/>` +
        `<col min="8" max="8" width="10" customWidth="1"/>` +
        `<col min="9" max="23" width="13" customWidth="1"/>` +
        `</cols>` +
        `<sheetData>${rowXmls.join('')}</sheetData>` +
        `</worksheet>`;
      files.push({ name: `xl/worksheets/sheet${sheetNum}.xml`, content: sheetXml });
    });

    const stylesRelId = `rId${yearKeys.length + 1}`;
    workbookRels.push(
      `<Relationship Id="${stylesRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`
    );

    files.push({
      name: '[Content_Types].xml',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n` +
        `  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n` +
        `  <Default Extension="xml" ContentType="application/xml"/>\n` +
        `  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>\n` +
        `  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>\n` +
        `  ${contentTypeOverrides.join('\n  ')}\n` +
        `</Types>`
    });

    files.push({
      name: '_rels/.rels',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n` +
        `  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>\n` +
        `</Relationships>`
    });

    files.push({
      name: 'xl/workbook.xml',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
        `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">\n` +
        `  <sheets>${workbookSheets.join('')}</sheets>\n` +
        `</workbook>`
    });

    files.push({
      name: 'xl/_rels/workbook.xml.rels',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n` +
        `  ${workbookRels.join('\n  ')}\n` +
        `</Relationships>`
    });

    files.push({
      name: 'xl/styles.xml',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
        `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">\n` +
        `  <numFmts count="1"><numFmt numFmtId="164" formatCode="$#,##0.00;($#,##0.00);&quot;-&quot;"/></numFmts>\n` +
        `  <fonts count="2">\n` +
        `    <font><sz val="11"/><name val="Calibri"/></font>\n` +
        `    <font><b/><sz val="11"/><name val="Calibri"/></font>\n` +
        `  </fonts>\n` +
        `  <fills count="2">\n` +
        `    <fill><patternFill patternType="none"/></fill>\n` +
        `    <fill><patternFill patternType="gray125"/></fill>\n` +
        `  </fills>\n` +
        `  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>\n` +
        `  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>\n` +
        `  <cellXfs count="4">\n` +
        `    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>\n` +
        `    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>\n` +
        `    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>\n` +
        `    <xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/>\n` +
        `  </cellXfs>\n` +
        `</styleSheet>`
    });

    return buildZipStored(files);
  }

  return {
    parseXlsx,
    parseDelimitedText,
    parseCurrencyToCents,
    indexToColLetters,
    exportBudgetToXlsxBlob
  };
})();
