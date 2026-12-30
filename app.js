/**
 * Budget Master v109 — Main Application Controller
 * Mandatory AES-256-GCM Vault + WebAuthn PRF Fingerprint/Face ID + Encrypted-Only .vault.json Backups
 * + Index.html Build ID Update Detection + Category Sub-Items Roll-Up Windows
 * + Show/Hide Password Eye Toggles + Previous-Year Full-Year Analysis & New-Year Adjustments
 * + Multiple Annual Income Sources + Additional Income Budget Adjustments
 */
(() => {
  'use strict';

  const BUILD_ID_META = document.getElementById('appBuildId');
  const APP_VERSION = (BUILD_ID_META && BUILD_ID_META.content) ? BUILD_ID_META.content.trim() : '109';

  const EYE_OPEN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

  const MONTHS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function getCurrentMonthKey() {
    return String(new Date().getMonth() + 1).padStart(2, '0');
  }

  let state = null;
  let activeYear = String(new Date().getFullYear());
  let activeMonth = getCurrentMonthKey();
  const expandedCards = new Set();

  // Service worker update tracking
  let swRegistration = null;
  let waitingWorker = null;
  let detectedRemoteVer = null;
  let isManualUpdateCheck = false;
  let isReloadingForUpdate = false;

  // Import wizard ephemeral state
  let wizWorkbook = null;
  let wizParsedRows = [];
  let wizImportedSheets = new Set();

  // Allocated Budget Quick-Edit Modal state
  let allocDraftCentsMap = new Map();

  // Previous-Year Analysis ephemeral state
  let analysisRows = [];
  let analysisActivePreset = 'keep';

  // Year-vs-Year Comparison ephemeral state
  let compareScope = 'full'; // 'full' | 'ytd'
  let inspectedOverMonth = null; // monthKey when user clicks a month to view over-budget categories
  let activeInlinePill = null; // { kind: 'entry'|'new-entry'|'sub'|'new-sub', catId, itemId }
  let managingRecentStoresCatId = null; // catId when editing/deleting Recent store names
  let managingGlobalStores = false;
  let managingGlobalCards = false;
  let ccSummaryFilter = 'all'; // 'all' | 'unpaid'
  let ccSummarySortDir = 'asc'; // 'asc' (Oldest First) | 'desc' (Newest First)
  let globalReceiptMode = 'single'; // 'single' | 'split'
  let globalSingleSign = 'charge'; // 'charge' | 'refund'
  let editingReceiptContext = null; // { origCatId, origSubId, origMonthKey, origEntryId, origPayType, origCardName, origWasCard, returnToCardSummary, returnToEntriesCatId }
  let globalSplitLines = [];
  let globalSingleTargetVal = '';
  let globalSplitRemTargetVal = '';
  let rtpContext = null; // { kind: 'single' | 'rem' | 'line', lineId?, activeCatId? }
  let rtpClosing = false;
  const expandedSubItemAudits = new Set(); // sub.id keys with 12-month audit open
  const expandedSubItemSummaries = new Set(); // sub.id keys with Summary shelf open
  let selectedCategoryDetailId = null; // null = show compact summary grid; catId = show full detail card for that category
  let showMainMonthDetails = false; // false = compact main amount only; true = show over/under category details
  let openReceiptsMenuCatId = null; // catId whose Receipts pull-down menu is currently open
  let savTransferFilterKey = '__ALL__'; // '__ALL__' | category key for Additional Savings pull log filter
  let diagnosticsEnabled = localStorage.getItem('bm_diagnostics_enabled') === '1';
  let diagSelectedYear = null;
  let diagSelectedMonth = null;
  let diagScope = 'month'; // 'month' | 'ytd' | 'year'
  let diagHideZeros = false;
  let diagMismatchesOnly = false;
  let diagSearchQuery = '';
  const expandedDiagKeys = new Set();
  let lastDiagTsvText = '';
  let lastDiagMismatchCatIds = [];

  // Passphrase modal callback
  let passModalCallback = null;
  let inactivityTimer = null;

  const $ = (id) => document.getElementById(id);

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function formatCents(cents, showPlus = false) {
    if (cents === null || cents === undefined || Number.isNaN(cents)) return '—';
    const neg = cents < 0;
    const abs = Math.abs(cents) / 100;
    const formatted = abs.toLocaleString('en-US', {
      style: 'currency',
      currency: state?.currency || 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    if (neg) return `-${formatted}`;
    if (showPlus && cents > 0) return `+${formatted}`;
    return formatted;
  }

  function formatWholeDollars(cents, showPlus = false) {
    if (cents === null || cents === undefined || Number.isNaN(cents)) return '—';
    const roundedDollars = Math.round(cents / 100);
    if (roundedDollars === 0) return '$0';
    const neg = roundedDollars < 0;
    const abs = Math.abs(roundedDollars);
    const formatted = abs.toLocaleString('en-US', {
      style: 'currency',
      currency: state?.currency || 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    });
    if (neg) return `-${formatted}`;
    if (showPlus && roundedDollars > 0) return `+${formatted}`;
    return formatted;
  }

  function getOverviewAlertThresholdCents() {
    const v = state && state.overviewAlertThresholdCents;
    if (typeof v === 'number' && !Number.isNaN(v) && v >= 0) {
      return Math.round(v);
    }
    return 10000; // Default $100.00
  }

  function formatCompact(cents) {
    const abs = Math.abs(cents) / 100;
    const sign = cents < 0 ? '-' : '';
    if (abs >= 1000) return `${sign}$${(abs / 1000).toFixed(1)}k`;
    return `${sign}$${abs.toFixed(0)}`;
  }

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function parseMathExpressionToCents(raw) {
    const s = String(raw ?? '').trim();
    if (s === '') return { cents: null, expr: null };
    const stripped = s.replace(/^=/, '').replace(/[$,\s]/g, '');
    if (!/^[+-]?\d+(\.\d+)?([+-]\d+(\.\d+)?)*$/.test(stripped)) {
      return { error: 'Enter a valid number or +/- expression (e.g., =142.50+68.20)' };
    }
    const matches = stripped.match(/[+-]?\d+(\.\d+)?/g);
    if (!matches) return { cents: null, expr: null };
    let totalCents = 0;
    for (const tok of matches) {
      totalCents += Math.round(Number(tok) * 100);
    }
    const isExpr = matches.length > 1 || s.startsWith('=');
    return { cents: totalCents, expr: isExpr ? s : null };
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function createEmptyMonthMap() {
    const m = {};
    for (const k of MONTHS) m[k] = null;
    return m;
  }

  // ---- Password Seeing-Eye Visibility Helpers ----
  function resetAllPasswordVisibility() {
    document.querySelectorAll('[data-toggle-pass]').forEach((btn) => {
      const targetId = btn.dataset.togglePass;
      const inp = $(targetId);
      if (inp) inp.type = 'password';
      btn.innerHTML = EYE_OPEN_SVG;
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', 'Show password');
      btn.title = 'Show password';
    });
  }

  function togglePasswordVisibility(btn) {
    const targetId = btn.dataset.togglePass;
    const inp = $(targetId);
    if (!inp) return;
    const isHidden = inp.type === 'password';
    inp.type = isHidden ? 'text' : 'password';
    btn.innerHTML = isHidden ? EYE_OFF_SVG : EYE_OPEN_SVG;
    btn.setAttribute('aria-pressed', isHidden ? 'true' : 'false');
    btn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
    btn.title = isHidden ? 'Hide password' : 'Show password';
    inp.focus();
  }

  // ---- Month Entries / Receipts Accumulator Engine ----
  function getMonthEntries(cat, monthKey) {
    if (!cat.monthlyEntries || typeof cat.monthlyEntries !== 'object') {
      cat.monthlyEntries = {};
    }
    if (!Array.isArray(cat.monthlyEntries[monthKey])) {
      cat.monthlyEntries[monthKey] = [];
    }
    return cat.monthlyEntries[monthKey];
  }

  function syncCategoryFromEntries(cat, monthKey) {
    if (!cat.monthlyActualsCents) cat.monthlyActualsCents = createEmptyMonthMap();
    const entries = getMonthEntries(cat, monthKey);
    let sum = 0;
    let nonHsaCount = 0;
    for (const ent of entries) {
      if (normalizeEntryPayType(ent.payType) === 'hsa') continue;
      sum += ent.amountCents || 0;
      nonHsaCount++;
    }
    cat.monthlyActualsCents[monthKey] = nonHsaCount > 0 ? sum : null;
  }

  function normalizeEntryPayType(raw) {
    if (raw === 'card') return 'card';
    if (raw === 'hsa') return 'hsa';
    return 'paid';
  }

  function getCategoryDefaultPayType(cat) {
    return normalizeEntryPayType(cat && cat.defaultPayType ? cat.defaultPayType : 'card');
  }

  function getSubItemMonthEntries(sub, monthKey) {
    if (!sub.monthlyEntries || typeof sub.monthlyEntries !== 'object') {
      sub.monthlyEntries = {};
    }
    if (!Array.isArray(sub.monthlyEntries[monthKey])) {
      sub.monthlyEntries[monthKey] = [];
    }
    return sub.monthlyEntries[monthKey];
  }

  function syncSubItemFromEntries(sub, monthKey) {
    if (!sub.monthlyActualsCents) sub.monthlyActualsCents = createEmptyMonthMap();
    if (!sub.monthlyDueCents) sub.monthlyDueCents = createEmptyMonthMap();
    const entries = getSubItemMonthEntries(sub, monthKey);
    let sum = 0;
    let nonHsaCount = 0;
    let cardUnpaid = 0;
    for (const ent of entries) {
      const pt = normalizeEntryPayType(ent.payType);
      if (pt === 'hsa') continue;
      const amt = ent.amountCents || 0;
      sum += amt;
      nonHsaCount++;
      if (pt === 'card') {
        cardUnpaid += amt;
      }
    }
    sub.monthlyActualsCents[monthKey] = nonHsaCount > 0 ? sum : null;
    sub.monthlyDueCents[monthKey] = cardUnpaid !== 0 ? cardUnpaid : null;
  }

  /**
   * Inspects stored receipts for a category or sub-item in a single month.
   * HSA receipts are tracked separately and do NOT lock the living-budget Due / Paid boxes.
   */
  function getReceiptLockInfo(obj, monthKey, isSubItem = false) {
    const entries = isSubItem
      ? getSubItemMonthEntries(obj, monthKey)
      : getMonthEntries(obj, monthKey);
    const nonHsa = [];
    let cardCount = 0;
    let cardUnpaidCents = 0;
    let paidCount = 0;
    let paidSumCents = 0;
    let hsaCount = 0;
    let hsaSumCents = 0;
    for (const ent of entries) {
      const pt = normalizeEntryPayType(ent.payType);
      const amt = ent.amountCents || 0;
      if (pt === 'hsa') {
        hsaCount++;
        hsaSumCents += amt;
        continue;
      }
      nonHsa.push(ent);
      if (pt === 'card') {
        cardCount++;
        cardUnpaidCents += amt;
      } else {
        paidCount++;
        paidSumCents += amt;
      }
    }
    return {
      isLocked: nonHsa.length > 0,
      nonHsaCount: nonHsa.length,
      nonHsaEntries: nonHsa,
      singleEntryId: nonHsa.length === 1 ? nonHsa[0].id : null,
      cardCount,
      cardUnpaidCents,
      paidCount,
      paidSumCents,
      hsaCount,
      hsaSumCents,
      totalNonHsaCents: cardUnpaidCents + paidSumCents
    };
  }

  function buildReceiptLockNoticeText(lockInfo) {
    const n = lockInfo.nonHsaCount;
    if (lockInfo.cardCount > 0 && lockInfo.paidCount > 0) {
      return `Driven by ${n} receipts — Card Due ${formatCents(lockInfo.cardUnpaidCents)} • Paid ${formatCents(lockInfo.paidSumCents)}. Edit or pay via receipts.`;
    }
    if (lockInfo.cardCount > 0) {
      return `Driven by ${lockInfo.cardCount} unpaid card ${lockInfo.cardCount === 1 ? 'receipt' : 'receipts'} (${formatCents(lockInfo.cardUnpaidCents)}). Edit or mark paid below.`;
    }
    return `Driven by ${n} paid ${n === 1 ? 'receipt' : 'receipts'} (${formatCents(lockInfo.paidSumCents)}). Edit via receipts below.`;
  }

  function getCategoryMonthHsaCents(cat, monthKey) {
    let hsaCents = 0;
    let count = 0;
    for (const ent of getMonthEntries(cat, monthKey)) {
      if (normalizeEntryPayType(ent.payType) === 'hsa') {
        hsaCents += ent.amountCents || 0;
        count++;
      }
    }
    for (const sub of getCategorySubItems(cat)) {
      for (const ent of getSubItemMonthEntries(sub, monthKey)) {
        if (normalizeEntryPayType(ent.payType) === 'hsa') {
          hsaCents += ent.amountCents || 0;
          count++;
        }
      }
    }
    return { hsaCents, count };
  }

  function getYearHsaSummary(yearObj, monthKey) {
    const allCats = yearObj.categories || [];
    const cats = allCats.filter((c) => !isLoanCategory(c));
    const hsaLoans = allCats.filter((c) => isHsaLoanCategory(c));
    const mIdx = Math.max(0, MONTHS.indexOf(monthKey));
    let monthCents = 0;
    let ytdCents = 0;
    let fullYearCents = 0;
    const items = [];

    const scanList = (list, mk, idx, cat, sub) => {
      if (!Array.isArray(list)) return;
      for (const ent of list) {
        if (normalizeEntryPayType(ent.payType) !== 'hsa') continue;
        const amt = ent.amountCents || 0;
        fullYearCents += amt;
        if (idx <= mIdx) ytdCents += amt;
        if (mk === monthKey) monthCents += amt;
        items.push({
          catId: cat.id,
          catName: cat.name,
          subName: sub ? sub.name : '',
          monthKey: mk,
          monthIdx: idx,
          label: String(ent.label || '').trim() || 'Medical / HSA',
          amountCents: amt
        });
      }
    };

    for (const cat of cats) {
      for (let i = 0; i < 12; i++) {
        const mk = MONTHS[i];
        scanList(cat.monthlyEntries ? cat.monthlyEntries[mk] : null, mk, i, cat, null);
        for (const sub of getCategorySubItems(cat)) {
          scanList(sub.monthlyEntries ? sub.monthlyEntries[mk] : null, mk, i, cat, sub);
        }
      }
    }

    // Include monthly payments recorded on HSA / HRA-funded loans
    for (const loan of hsaLoans) {
      for (let i = 0; i < 12; i++) {
        const mk = MONTHS[i];
        const amt = loan.monthlyActualsCents ? loan.monthlyActualsCents[mk] : null;
        if (amt === null || amt === undefined || amt === 0) continue;
        fullYearCents += amt;
        if (i <= mIdx) ytdCents += amt;
        if (mk === monthKey) monthCents += amt;
        items.push({
          catId: loan.id,
          catName: loan.name,
          subName: '0% / Medical Loan',
          monthKey: mk,
          monthIdx: i,
          label: `${loan.name} Payment`,
          amountCents: amt
        });
      }
    }

    items.sort((a, b) => b.monthIdx - a.monthIdx);
    return { monthCents, ytdCents, fullYearCents, items };
  }

  function getSubItemMonthCardUnpaidCents(sub, monthKey) {
    const entries = getSubItemMonthEntries(sub, monthKey);
    let unpaid = 0;
    let count = 0;
    for (const ent of entries) {
      if (normalizeEntryPayType(ent.payType) === 'card') {
        unpaid += ent.amountCents || 0;
        count++;
      }
    }
    return { unpaidCents: unpaid, count };
  }

  function applyDeltaToSubItemMonth(cat, sub, monthKey, deltaCents, label = '', payType = null, cardName = '', note = '', receiptDate = '') {
    if (!deltaCents || Number.isNaN(deltaCents)) return false;
    if (!sub.monthlyActualsCents) sub.monthlyActualsCents = createEmptyMonthMap();
    const entries = getSubItemMonthEntries(sub, monthKey);
    const existingVal = sub.monthlyActualsCents[monthKey];
    if (entries.length === 0 && existingVal !== null && existingVal !== undefined && existingVal !== 0) {
      entries.push({
        id: uid('ent'),
        amountCents: existingVal,
        label: 'Prior Balance',
        payType: 'paid'
      });
    }
    const resolvedPayType = normalizeEntryPayType(payType ?? getCategoryDefaultPayType(cat));
    const resolvedCard = resolvedPayType === 'card' ? String(cardName || '').trim() : '';
    entries.push({
      id: uid('ent'),
      amountCents: deltaCents,
      label: String(label || '').trim(),
      note: String(note || '').trim(),
      payType: resolvedPayType,
      cardName: resolvedCard,
      wasCard: resolvedPayType === 'card',
      receiptDate: normalizeReceiptDate(receiptDate)
    });
    syncSubItemFromEntries(sub, monthKey);
    syncCategoryFromSubItems(cat);
    return true;
  }

  function getCategoryMonthCardUnpaidCents(cat, monthKey) {
    let unpaid = 0;
    let count = 0;
    const catEntries = getMonthEntries(cat, monthKey);
    for (const ent of catEntries) {
      if (normalizeEntryPayType(ent.payType) === 'card') {
        unpaid += ent.amountCents || 0;
        count++;
      }
    }
    for (const sub of getCategorySubItems(cat)) {
      const subEntries = getSubItemMonthEntries(sub, monthKey);
      for (const ent of subEntries) {
        if (normalizeEntryPayType(ent.payType) === 'card') {
          unpaid += ent.amountCents || 0;
          count++;
        }
      }
    }
    return { unpaidCents: unpaid, count };
  }

  function getYearMonthCreditCardSummary(yearObj, monthKey) {
    const cats = (yearObj.categories || []).filter((c) => !isLoanCategory(c));
    let totalUnpaidCents = 0;
    let totalCount = 0;
    const catNames = [];
    const byCard = new Map();
    const recordCard = (ent) => {
      if (normalizeEntryPayType(ent.payType) !== 'card') return;
      const cName = String(ent.cardName || '').trim() || 'Other Card';
      byCard.set(cName, (byCard.get(cName) || 0) + (ent.amountCents || 0));
    };
    for (const cat of cats) {
      const { unpaidCents, count } = getCategoryMonthCardUnpaidCents(cat, monthKey);
      if (count > 0) {
        totalUnpaidCents += unpaidCents;
        totalCount += count;
        catNames.push(cat.name);
        for (const ent of getMonthEntries(cat, monthKey)) recordCard(ent);
        for (const sub of getCategorySubItems(cat)) {
          for (const ent of getSubItemMonthEntries(sub, monthKey)) recordCard(ent);
        }
      }
    }
    const cardBreakdown = Array.from(byCard.entries()).map(([name, cents]) => `${name}: ${formatCents(cents)}`);
    return { totalUnpaidCents, totalCount, catNames, cardBreakdown };
  }

  function markAllCardReceiptsPaidForMonth(yearObj, monthKey) {
    const cats = (yearObj.categories || []).filter((c) => !isLoanCategory(c));
    let markedCount = 0;
    let markedCents = 0;
    for (const cat of cats) {
      const entries = getMonthEntries(cat, monthKey);
      for (const ent of entries) {
        if (normalizeEntryPayType(ent.payType) === 'card') {
          ent.wasCard = true;
          ent.payType = 'paid';
          markedCount++;
          markedCents += ent.amountCents || 0;
        }
      }
      let touchedSub = false;
      for (const sub of getCategorySubItems(cat)) {
        const subEntries = getSubItemMonthEntries(sub, monthKey);
        let subChanged = false;
        for (const ent of subEntries) {
          if (normalizeEntryPayType(ent.payType) === 'card') {
            ent.wasCard = true;
            ent.payType = 'paid';
            markedCount++;
            markedCents += ent.amountCents || 0;
            subChanged = true;
          }
        }
        if (subChanged) {
          syncSubItemFromEntries(sub, monthKey);
          touchedSub = true;
        }
      }
      if (touchedSub) syncCategoryFromSubItems(cat);
    }
    return { markedCount, markedCents };
  }

  function markSingleCardPaidForMonth(yearObj, monthKey, targetCardKey) {
    const cats = (yearObj.categories || []).filter((c) => !isLoanCategory(c));
    let markedCount = 0;
    let markedCents = 0;
    const matchesCard = (ent) => {
      if (normalizeEntryPayType(ent.payType) !== 'card') return false;
      const cKey = (String(ent.cardName || '').trim() || '__UNSPECIFIED__').toLowerCase();
      return cKey === targetCardKey;
    };
    for (const cat of cats) {
      for (const ent of getMonthEntries(cat, monthKey)) {
        if (matchesCard(ent)) {
          ent.wasCard = true;
          ent.payType = 'paid';
          markedCount++;
          markedCents += ent.amountCents || 0;
        }
      }
      let touchedSub = false;
      for (const sub of getCategorySubItems(cat)) {
        let subChanged = false;
        for (const ent of getSubItemMonthEntries(sub, monthKey)) {
          if (matchesCard(ent)) {
            ent.wasCard = true;
            ent.payType = 'paid';
            markedCount++;
            markedCents += ent.amountCents || 0;
            subChanged = true;
          }
        }
        if (subChanged) {
          syncSubItemFromEntries(sub, monthKey);
          touchedSub = true;
        }
      }
      if (touchedSub) syncCategoryFromSubItems(cat);
    }
    return { markedCount, markedCents };
  }

  // ---- v103: Receipt Date Normalization, Formatting & Within-Day Ordering Helpers ----
  function normalizeReceiptDate(raw) {
    const s = String(raw || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
    return s;
  }

  function getDefaultReceiptDateForMonth(yearStr, monthKey) {
    const yr = parseInt(String(yearStr || activeYear), 10) || new Date().getFullYear();
    const moNum = parseInt(String(monthKey || activeMonth), 10) || (new Date().getMonth() + 1);
    const moPad = String(Math.max(1, Math.min(12, moNum))).padStart(2, '0');
    const now = new Date();
    if (now.getFullYear() === yr && (now.getMonth() + 1) === moNum) {
      return `${yr}-${moPad}-${String(now.getDate()).padStart(2, '0')}`;
    }
    return `${yr}-${moPad}-01`;
  }

  function formatReceiptDateShort(dateStr) {
    const clean = normalizeReceiptDate(dateStr);
    if (!clean) return '';
    const parts = clean.split('-');
    const mIdx = Math.max(0, Math.min(11, parseInt(parts[1], 10) - 1));
    const dayNum = parseInt(parts[2], 10);
    return `${MONTH_SHORT[mIdx]} ${dayNum}`;
  }

  function formatReceiptDayTileTitle(dateStr) {
    const clean = normalizeReceiptDate(dateStr);
    if (!clean) return 'Undated Receipts';
    const parts = clean.split('-').map((x) => parseInt(x, 10));
    const dt = new Date(parts[0], parts[1] - 1, parts[2]);
    const wkDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const wk = Number.isNaN(dt.getTime()) ? '' : `${wkDays[dt.getDay()]}, `;
    return `${wk}${MONTH_SHORT[Math.max(0, Math.min(11, parts[1] - 1))]} ${parts[2]}`;
  }

  function compareEntriesByDate(a, b, dir = 'asc', idxA = 0, idxB = 0) {
    const da = normalizeReceiptDate(a && a.receiptDate);
    const db = normalizeReceiptDate(b && b.receiptDate);
    if (da && !db) return -1;
    if (!da && db) return 1;
    if (da && db && da !== db) {
      return dir === 'desc' ? db.localeCompare(da) : da.localeCompare(db);
    }
    const oa = (a && Number.isFinite(a.dayOrder)) ? a.dayOrder : 999999;
    const ob = (b && Number.isFinite(b.dayOrder)) ? b.dayOrder : 999999;
    if (oa !== ob) return oa - ob;
    return idxA - idxB;
  }

  function resolveReceiptEntryByKey(keyStr, monthKey = activeMonth) {
    const parts = String(keyStr || '').split('::');
    if (parts.length < 3) return null;
    const [catId, subId, entId] = parts;
    const yearObj = ensureYearObj(activeYear);
    const cat = (yearObj.categories || []).find((c) => c.id === catId);
    if (!cat) return null;
    if (subId) {
      const sub = getCategorySubItems(cat).find((s) => s.id === subId);
      if (!sub) return null;
      return getSubItemMonthEntries(sub, monthKey).find((e) => e.id === entId) || null;
    }
    return getMonthEntries(cat, monthKey).find((e) => e.id === entId) || null;
  }

  async function persistCreditCardDayOrder(orderedKeys) {
    if (!Array.isArray(orderedKeys) || orderedKeys.length === 0) return;
    let changed = false;
    orderedKeys.forEach((k, idx) => {
      const ent = resolveReceiptEntryByKey(k, activeMonth);
      if (ent && ent.dayOrder !== idx) {
        ent.dayOrder = idx;
        changed = true;
      }
    });
    if (changed) {
      await persistState();
      renderBudgetView();
    }
  }

  function getYearMonthAllCardBreakdown(yearObj, monthKey) {
    const cats = (yearObj.categories || []).filter((c) => !isLoanCategory(c));
    const cardMap = new Map(); // lowerKey -> { key, displayName, totalCents, unpaidCents, paidCents, count, unpaidCount, paidCount, items: [] }

    let totalCents = 0;
    let unpaidCents = 0;
    let paidCents = 0;
    let totalCount = 0;
    let unpaidCount = 0;
    let paidCount = 0;

    const recordEntry = (ent, catId, catName, subId, subName) => {
      const isUnpaid = normalizeEntryPayType(ent.payType) === 'card';
      const rawCard = String(ent.cardName || '').trim();
      const isCardCharge = isUnpaid || Boolean(rawCard) || Boolean(ent.wasCard);
      if (!isCardCharge) return;

      const amt = ent.amountCents || 0;
      const displayName = rawCard || 'Unspecified Card';
      const mapKey = (rawCard || '__UNSPECIFIED__').toLowerCase();

      if (!cardMap.has(mapKey)) {
        cardMap.set(mapKey, {
          key: mapKey,
          displayName,
          totalCents: 0,
          unpaidCents: 0,
          paidCents: 0,
          count: 0,
          unpaidCount: 0,
          paidCount: 0,
          items: []
        });
      }
      const grp = cardMap.get(mapKey);
      grp.totalCents += amt;
      grp.count++;
      totalCents += amt;
      totalCount++;

      if (isUnpaid) {
        grp.unpaidCents += amt;
        grp.unpaidCount++;
        unpaidCents += amt;
        unpaidCount++;
      } else {
        grp.paidCents += amt;
        grp.paidCount++;
        paidCents += amt;
        paidCount++;
      }

      grp.items.push({
        catId,
        subId: subId || '',
        entId: ent.id,
        storeLabel: String(ent.label || '').trim() || 'Receipt',
        note: String(ent.note || '').trim(),
        catName,
        subName: subName || '',
        amountCents: amt,
        isUnpaid,
        receiptDate: normalizeReceiptDate(ent.receiptDate),
        dayOrder: Number.isFinite(ent.dayOrder) ? ent.dayOrder : null
      });
    };

    for (const cat of cats) {
      for (const ent of getMonthEntries(cat, monthKey)) {
        recordEntry(ent, cat.id, cat.name, '', '');
      }
      for (const sub of getCategorySubItems(cat)) {
        for (const ent of getSubItemMonthEntries(sub, monthKey)) {
          recordEntry(ent, cat.id, cat.name, sub.id, sub.name);
        }
      }
    }

    // Order cards by the user's saved credit card list order first, then any extra cards, then Unspecified
    const savedOrder = getCreditCardList().map((c) => c.toLowerCase());
    const groups = Array.from(cardMap.values()).sort((a, b) => {
      if (a.key === '__unspecified__') return 1;
      if (b.key === '__unspecified__') return -1;
      const idxA = savedOrder.indexOf(a.key);
      const idxB = savedOrder.indexOf(b.key);
      if (idxA >= 0 && idxB >= 0) return idxA - idxB;
      if (idxA >= 0) return -1;
      if (idxB >= 0) return 1;
      return b.totalCents - a.totalCents;
    });

    return {
      totalCents,
      unpaidCents,
      paidCents,
      totalCount,
      unpaidCount,
      paidCount,
      groups
    };
  }

  function renderCreditCardSummaryModal() {
    const yearObj = ensureYearObj(activeYear);
    const mIdx = MONTHS.indexOf(activeMonth);
    const mName = MONTH_NAMES[mIdx] || activeMonth;
    const data = getYearMonthAllCardBreakdown(yearObj, activeMonth);

    $('ccSummaryModalTitle').textContent = `💳 Credit Card Summary — ${mName} ${activeYear}`;
    $('ccSummaryModalSub').textContent = `Everything spent on each credit card for ${mName} ${activeYear} across all categories.`;

    $('ccSumTotalSpend').textContent = formatCents(data.totalCents);
    $('ccSumTotalCount').textContent = `${data.totalCount} ${data.totalCount === 1 ? 'receipt' : 'receipts'}`;

    $('ccSumUnpaid').textContent = formatCents(data.unpaidCents);
    $('ccSumUnpaidCount').textContent = `${data.unpaidCount} unpaid`;

    $('ccSumPaid').textContent = formatCents(data.paidCents);
    $('ccSumPaidCount').textContent = `${data.paidCount} paid`;

    $('btnCcFilterAll').classList.toggle('active', ccSummaryFilter === 'all');
    $('btnCcFilterUnpaid').classList.toggle('active', ccSummaryFilter === 'unpaid');
    if ($('btnCcSortToggle')) {
      $('btnCcSortToggle').textContent = ccSummarySortDir === 'desc' ? '📅 Newest First' : '📅 Oldest First';
    }

    const markAllBtn = $('btnCcSumMarkAllPaid');
    if (markAllBtn) {
      if (data.unpaidCount > 0) {
        markAllBtn.style.display = 'inline-flex';
        markAllBtn.textContent = `✓ Mark All Cards Paid (${formatCents(data.unpaidCents)})`;
      } else {
        markAllBtn.style.display = 'none';
      }
    }

    const listEl = $('ccSummaryCardsList');
    const ccQ = ($('ccSummaryFindInput') ? $('ccSummaryFindInput').value : '').trim().toLowerCase();
    if ($('btnClearCcFind')) $('btnClearCcFind').style.display = ccQ ? 'inline-flex' : 'none';
    const visibleGroups = data.groups
      .map((g) => {
        let filteredItems = ccSummaryFilter === 'unpaid'
          ? g.items.filter((it) => it.isUnpaid)
          : g.items;
        if (ccQ) {
          const cardMatches = (g.displayName || '').toLowerCase().includes(ccQ);
          if (!cardMatches) {
            filteredItems = filteredItems.filter((it) => {
              const hay = `${it.storeLabel || ''} ${it.catName || ''} ${it.subName || ''} ${it.note || ''} ${g.displayName || ''}`.toLowerCase();
              return hay.includes(ccQ);
            });
          }
        }
        return { ...g, filteredItems };
      })
      .filter((g) => g.filteredItems.length > 0);

    const pendingAutoCards = (() => {
      const out = [];
      const cats = (yearObj.categories || []).filter((c) => !isLoanCategory(c));
      const checkItem = (obj, cat, isSub) => {
        if (!obj || normalizePaymentMethod(obj.paymentMethod) !== 'auto') return;
        if (normalizeAutoFundedBy(obj.autoFundedBy) !== 'card') return;
        if (!isBillScheduledForMonth(obj, activeMonth)) return;
        const entries = isSub ? getSubItemMonthEntries(obj, activeMonth) : getMonthEntries(obj, activeMonth);
        const alreadyHasCardEntry = entries.some((e) => normalizeEntryPayType(e.payType) === 'card' || Boolean(e.wasCard) || Boolean(e.isAutoPosted));
        if (alreadyHasCardEntry) return;
        const dueInfo = isSub ? getSubItemEffectiveDueInfo(obj, activeMonth) : getCategoryEffectiveDueInfo(obj, activeMonth);
        const cardLabel = String(obj.autoFundedCard || '').trim() || 'Unspecified Card';
        const dueLbl = formatDueDateForMonth(obj.dueDay, activeYear, activeMonth);
        const row = {
          catId: cat.id,
          subId: isSub ? obj.id : '',
          catName: cat.name,
          subName: isSub ? obj.name : '',
          cardLabel,
          dueCents: (dueInfo && dueInfo.dueCents && dueInfo.dueCents > 0) ? dueInfo.dueCents : null,
          dueLbl: dueLbl || '1st of month'
        };
        if (ccQ) {
          const hay = `${row.cardLabel} ${row.catName} ${row.subName} ${row.dueLbl}`.toLowerCase();
          if (!hay.includes(ccQ)) return;
        }
        out.push(row);
      };
      for (const cat of cats) {
        const subs = getCategorySubItems(cat);
        if (subs.length > 0) {
          for (const sub of subs) checkItem(sub, cat, true);
        } else {
          checkItem(cat, cat, false);
        }
      }
      return out;
    })();

    const pendingSectionHtml = pendingAutoCards.length > 0
      ? `<div class="cc-pending-section">
          <div class="cc-pending-header">
            <span>⚡ Scheduled Auto-Pay on Card (Pending Due Date)</span>
            <span class="badge-mini num">${pendingAutoCards.length} ${pendingAutoCards.length === 1 ? 'item' : 'items'}</span>
          </div>
          <div class="cc-pending-sub">Not yet included in posted totals above — auto-posts to your card on its due date once a Scheduled Auto-Pay ($) amount is set.</div>
          <div class="cc-sum-items-list">
            ${pendingAutoCards.map((p) => {
              const title = p.subName ? `${p.catName} → ${p.subName}` : p.catName;
              const amtTxt = p.dueCents ? formatCents(p.dueCents) : 'Amount not set';
              return `
                <button type="button" class="cc-sum-item-row" data-cc-pending-cat="${escapeHtml(p.catId)}" data-cc-pending-sub="${escapeHtml(p.subId)}" title="Tap to edit this Auto-Pay item">
                  <div class="cc-sum-item-left">
                    <div class="cc-sum-item-store">
                      <span class="badge-funded is-card">💳 ${escapeHtml(p.cardLabel)}</span>
                      <span>${escapeHtml(title)}</span>
                    </div>
                    <div class="cc-sum-item-cat">⚡ Auto-Pay • Due ${escapeHtml(p.dueLbl)}</div>
                  </div>
                  <div class="cc-sum-item-right num">
                    <span>${escapeHtml(amtTxt)}</span>
                    <span class="receipt-dd-edit-btn">✎ Edit</span>
                  </div>
                </button>`;
            }).join('')}
          </div>
        </div>`
      : '';

    if (visibleGroups.length === 0) {
      const emptyMsg = ccSummaryFilter === 'unpaid' && data.totalCount > 0
        ? `All credit card charges for ${escapeHtml(mName)} ${escapeHtml(activeYear)} have been marked Paid.`
        : `No posted credit card purchases for ${escapeHtml(mName)} ${escapeHtml(activeYear)} yet. Log a purchase with <strong>🧾 + Receipt</strong> and select <strong>💳 Credit Card (Unpaid)</strong> to see per-card totals here.`;
      listEl.innerHTML = `<div class="empty-state" style="padding:20px 12px;">${emptyMsg}</div>${pendingSectionHtml}`;
      return;
    }

    listEl.innerHTML = visibleGroups.map((g) => {
      const shownTotal = ccSummaryFilter === 'unpaid' ? g.unpaidCents : g.totalCents;
      const shownCount = g.filteredItems.length;
      const statusPill = g.unpaidCount > 0
        ? `<span class="v-pill v-warn num">Unpaid: ${formatCents(g.unpaidCents)}</span>`
        : `<span class="v-pill v-good">✓ All Paid</span>`;
      const markCardBtn = g.unpaidCount > 0
        ? `<button type="button" class="btn-pay-cc-bill num" style="min-height:30px; padding:4px 10px; font-size:11.5px;" data-cc-mark-card-paid="${escapeHtml(g.key)}" data-cc-card-label="${escapeHtml(g.displayName)}">✓ Mark Paid</button>`
        : '';

      const subbarText = g.unpaidCount > 0 && g.paidCount > 0
        ? `Unpaid: ${formatCents(g.unpaidCents)} (${g.unpaidCount}) • Paid: ${formatCents(g.paidCents)} (${g.paidCount})`
        : `${shownCount} ${shownCount === 1 ? 'purchase' : 'purchases'} in ${mName} ${activeYear}`;

      // Group receipts into chronological day tiles (Undated tile always at the bottom)
      const dayMap = new Map();
      g.filteredItems.forEach((it, origIdx) => {
        const dKey = it.receiptDate || '__UNDATED__';
        if (!dayMap.has(dKey)) dayMap.set(dKey, []);
        dayMap.get(dKey).push({ it, origIdx });
      });

      const sortedDayKeys = Array.from(dayMap.keys()).sort((a, b) => {
        if (a === '__UNDATED__' && b !== '__UNDATED__') return 1;
        if (b === '__UNDATED__' && a !== '__UNDATED__') return -1;
        return ccSummarySortDir === 'desc' ? b.localeCompare(a) : a.localeCompare(b);
      });

      const dayTilesHtml = sortedDayKeys.map((dKey) => {
        const bucket = dayMap.get(dKey) || [];
        bucket.sort((a, b) => {
          const oa = Number.isFinite(a.it.dayOrder) ? a.it.dayOrder : 999999;
          const ob = Number.isFinite(b.it.dayOrder) ? b.it.dayOrder : 999999;
          if (oa !== ob) return oa - ob;
          return a.origIdx - b.origIdx;
        });

        const dayTotalCents = bucket.reduce((sum, x) => sum + (x.it.amountCents || 0), 0);
        const isUndated = dKey === '__UNDATED__';
        const dayTitle = isUndated ? '📋 Undated Receipts' : `📅 ${formatReceiptDayTileTitle(dKey)}`;
        const canReorder = bucket.length > 1;

        const tileRowsHtml = bucket.map(({ it }, rowIdx) => {
          const catPath = it.subName ? `${it.catName} → ${it.subName}` : it.catName;
          const badge = it.isUnpaid
            ? '<span class="receipt-dd-status is-card">💳 Unpaid</span>'
            : '<span class="receipt-dd-status is-paid">✓ Paid</span>';
          const itemKey = `${it.catId}::${it.subId || ''}::${it.entId}`;
          const dragHandleHtml = canReorder
            ? `<button type="button" class="cc-drag-handle" data-cc-drag-handle title="Drag to reorder within this day" aria-label="Drag to reorder ${escapeHtml(it.storeLabel)}">⠿</button>`
            : '';
          const nudgesHtml = canReorder
            ? `<div class="cc-reorder-nudges">
                <button type="button" class="cc-nudge-btn" data-cc-move-dir="-1" title="Move up"${rowIdx === 0 ? ' disabled' : ''} aria-label="Move ${escapeHtml(it.storeLabel)} up">▲</button>
                <button type="button" class="cc-nudge-btn" data-cc-move-dir="1" title="Move down"${rowIdx === bucket.length - 1 ? ' disabled' : ''} aria-label="Move ${escapeHtml(it.storeLabel)} down">▼</button>
              </div>`
            : '';
          return `
            <div class="cc-day-item-wrap" data-cc-item-key="${escapeHtml(itemKey)}">
              ${dragHandleHtml}
              <button type="button" class="cc-sum-item-row${it.isUnpaid ? ' is-unpaid' : ''}" data-cc-jump-cat="${escapeHtml(it.catId)}" data-cc-jump-sub="${escapeHtml(it.subId)}" data-cc-jump-ent="${escapeHtml(it.entId)}" title="Tap to edit this receipt (change date, card, or amount)">
                <div class="cc-sum-item-left">
                  <div class="cc-sum-item-store">
                    ${badge}
                    <span>${escapeHtml(it.storeLabel)}</span>
                  </div>
                  ${it.note ? `<div class="cc-sum-item-note">📝 ${escapeHtml(it.note)}</div>` : ''}
                  <div class="cc-sum-item-cat">${escapeHtml(catPath)}</div>
                </div>
                <div class="cc-sum-item-right num">
                  <span>${formatCents(it.amountCents)}</span>
                  <span class="receipt-dd-edit-btn">✎ Edit</span>
                </div>
              </button>
              ${nudgesHtml}
            </div>`;
        }).join('');

        return `
          <div class="cc-day-tile${isUndated ? ' is-undated' : ''}">
            <div class="cc-day-tile-header">
              <span class="cc-day-tile-title">
                <span>${escapeHtml(dayTitle)}</span>
                <span class="badge-mini num">${bucket.length}</span>
              </span>
              <span class="cc-day-tile-total num">${formatCents(dayTotalCents)}</span>
            </div>
            <div class="cc-day-tile-list" data-cc-day-list="${escapeHtml(dKey)}">
              ${tileRowsHtml}
            </div>
          </div>`;
      }).join('');

      return `
        <div class="cc-sum-card-group">
          <div class="cc-sum-card-header">
            <div class="cc-sum-card-title">
              <span>💳 ${escapeHtml(g.displayName)}</span>
              <span class="badge-mini num">${shownCount} ${shownCount === 1 ? 'item' : 'items'}</span>
              ${statusPill}
            </div>
            <div class="cc-sum-card-right">
              <span class="cc-sum-card-total num">${formatCents(shownTotal)}</span>
              ${markCardBtn}
            </div>
          </div>
          <div class="cc-sum-card-subbar num">
            <span>${escapeHtml(subbarText)}</span>
          </div>
          <div class="cc-day-tiles-wrap">
            ${dayTilesHtml}
          </div>
        </div>`;
    }).join('') + pendingSectionHtml;
  }

  function openCreditCardSummaryModal() {
    ccSummaryFilter = 'all';
    if (processScheduledAutoPays(activeYear)) {
      persistState();
    }
    renderCreditCardSummaryModal();
    $('modalCreditCardSummary').classList.add('open');
  }

  function applyDeltaToCategoryMonth(cat, monthKey, deltaCents, label = '', payType = null, cardName = '', note = '', receiptDate = '') {
    if (!deltaCents || Number.isNaN(deltaCents)) return false;
    if (!cat.monthlyActualsCents) cat.monthlyActualsCents = createEmptyMonthMap();
    const entries = getMonthEntries(cat, monthKey);
    const existingVal = cat.monthlyActualsCents[monthKey];
    if (entries.length === 0 && existingVal !== null && existingVal !== undefined && existingVal !== 0) {
      entries.push({
        id: uid('ent'),
        amountCents: existingVal,
        label: 'Prior Balance',
        payType: 'paid'
      });
    }
    const resolvedPayType = normalizeEntryPayType(payType ?? getCategoryDefaultPayType(cat));
    const resolvedCard = resolvedPayType === 'card' ? String(cardName || '').trim() : '';
    entries.push({
      id: uid('ent'),
      amountCents: deltaCents,
      label: String(label || '').trim(),
      note: String(note || '').trim(),
      payType: resolvedPayType,
      cardName: resolvedCard,
      wasCard: resolvedPayType === 'card',
      receiptDate: normalizeReceiptDate(receiptDate)
    });
    syncCategoryFromEntries(cat, monthKey);
    return true;
  }

  function getRememberedStoresForCategory(cat) {
    if (!cat) return [];
    const counts = new Map();
    const displayMap = new Map();
    const skipGeneric = new Set(['payment', 'prior balance']);

    const recordLabel = (raw) => {
      const cleaned = String(raw || '').trim();
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      if (skipGeneric.has(key) || /^receipt\s*#?\d+$/i.test(cleaned)) return;
      counts.set(key, (counts.get(key) || 0) + 1);
      if (!displayMap.has(key)) displayMap.set(key, cleaned);
    };

    const scanObjEntries = (obj) => {
      if (!obj || !obj.monthlyEntries || typeof obj.monthlyEntries !== 'object') return;
      for (const mk of MONTHS) {
        const list = obj.monthlyEntries[mk];
        if (Array.isArray(list)) {
          for (const ent of list) recordLabel(ent.label);
        }
      }
    };

    const scanCatAndSubs = (c) => {
      scanObjEntries(c);
      if (c && Array.isArray(c.subItems)) {
        for (const sub of c.subItems) scanObjEntries(sub);
      }
    };

    scanCatAndSubs(cat);

    // Also include stores from matching category name in any other fiscal years
    const targetNameKey = String(cat.name || '').trim().toLowerCase();
    if (state && state.years && targetNameKey) {
      for (const yrKey of Object.keys(state.years)) {
        const yrObj = state.years[yrKey];
        if (!yrObj || !Array.isArray(yrObj.categories)) continue;
        for (const otherCat of yrObj.categories) {
          if (otherCat.id === cat.id) continue;
          if (String(otherCat.name || '').trim().toLowerCase() !== targetNameKey) continue;
          scanCatAndSubs(otherCat);
        }
      }
    }

    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 16)
      .map(([key]) => displayMap.get(key));
  }

  function renameRememberedStoreAcrossCategory(cat, oldStoreName, newStoreName) {
    if (!cat) return 0;
    const oldKey = String(oldStoreName || '').trim().toLowerCase();
    const cleanedNew = String(newStoreName || '').trim();
    if (!oldKey || !cleanedNew) return 0;

    let updatedCount = 0;
    const targetNameKey = String(cat.name || '').trim().toLowerCase();

    const scanObjEntries = (obj) => {
      if (!obj || !obj.monthlyEntries || typeof obj.monthlyEntries !== 'object') return;
      for (const mk of MONTHS) {
        const list = obj.monthlyEntries[mk];
        if (!Array.isArray(list)) continue;
        for (const ent of list) {
          if (String(ent.label || '').trim().toLowerCase() === oldKey) {
            ent.label = cleanedNew;
            updatedCount++;
          }
        }
      }
    };

    const scanCategory = (c) => {
      scanObjEntries(c);
      if (c && Array.isArray(c.subItems)) {
        for (const sub of c.subItems) scanObjEntries(sub);
      }
    };

    scanCategory(cat);
    if (state && state.years && targetNameKey) {
      for (const yrKey of Object.keys(state.years)) {
        const yrObj = state.years[yrKey];
        if (!yrObj || !Array.isArray(yrObj.categories)) continue;
        for (const otherCat of yrObj.categories) {
          if (otherCat.id === cat.id) continue;
          if (String(otherCat.name || '').trim().toLowerCase() === targetNameKey) {
            scanCategory(otherCat);
          }
        }
      }
    }
    return updatedCount;
  }

  function removeRememberedStoreAcrossCategory(cat, storeNameToRemove) {
    if (!cat) return 0;
    const targetKey = String(storeNameToRemove || '').trim().toLowerCase();
    if (!targetKey) return 0;

    let clearedCount = 0;
    const targetNameKey = String(cat.name || '').trim().toLowerCase();

    const cleanObjEntries = (obj) => {
      if (!obj || !obj.monthlyEntries || typeof obj.monthlyEntries !== 'object') return;
      for (const mk of MONTHS) {
        const list = obj.monthlyEntries[mk];
        if (!Array.isArray(list)) continue;
        for (const ent of list) {
          if (String(ent.label || '').trim().toLowerCase() === targetKey) {
            ent.label = '';
            clearedCount++;
          }
        }
      }
    };

    const cleanCategory = (c) => {
      cleanObjEntries(c);
      if (c && Array.isArray(c.subItems)) {
        for (const sub of c.subItems) cleanObjEntries(sub);
      }
    };

    cleanCategory(cat);
    if (state && state.years && targetNameKey) {
      for (const yrKey of Object.keys(state.years)) {
        const yrObj = state.years[yrKey];
        if (!yrObj || !Array.isArray(yrObj.categories)) continue;
        for (const otherCat of yrObj.categories) {
          if (otherCat.id === cat.id) continue;
          if (String(otherCat.name || '').trim().toLowerCase() === targetNameKey) {
            cleanCategory(otherCat);
          }
        }
      }
    }
    return clearedCount;
  }




  function getAllRememberedStores() {
    const counts = new Map();
    const displayMap = new Map();
    const skipGeneric = new Set([
      'payment', 'prior balance', 'reserve draw', 'reserve return',
      'reserve bucket pull', 'savings purchase'
    ]);

    const recordLabel = (raw, weight = 1) => {
      const cleaned = String(raw || '').trim();
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      if (skipGeneric.has(key) || /^receipt\s*#?\d+$/i.test(cleaned)) return;
      counts.set(key, (counts.get(key) || 0) + weight);
      if (!displayMap.has(key)) displayMap.set(key, cleaned);
    };

    const scanObjEntries = (obj) => {
      if (!obj || !obj.monthlyEntries || typeof obj.monthlyEntries !== 'object') return;
      for (const mk of MONTHS) {
        const list = obj.monthlyEntries[mk];
        if (Array.isArray(list)) {
          for (const ent of list) recordLabel(ent.label, 1);
        }
      }
    };

    if (state && state.years) {
      for (const yrKey of Object.keys(state.years)) {
        const yrObj = state.years[yrKey];
        if (!yrObj || !Array.isArray(yrObj.categories)) continue;
        for (const c of yrObj.categories) {
          scanObjEntries(c);
          if (Array.isArray(c.subItems)) {
            for (const sub of c.subItems) scanObjEntries(sub);
          }
        }
      }
    }

    if (state && Array.isArray(state.customStores)) {
      for (const st of state.customStores) recordLabel(st, 0.5);
    }

    return Array.from(displayMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([, label]) => label);
  }

  function rememberGlobalStore(storeName) {
    const cleaned = String(storeName || '').trim();
    if (!cleaned || !state) return;
    if (!Array.isArray(state.customStores)) state.customStores = [];
    const key = cleaned.toLowerCase();
    if (!state.customStores.some((s) => String(s || '').trim().toLowerCase() === key)) {
      state.customStores.push(cleaned);
    }
  }

  function renameRememberedStoreGlobally(oldStoreName, newStoreName) {
    const oldKey = String(oldStoreName || '').trim().toLowerCase();
    const cleanedNew = String(newStoreName || '').trim();
    if (!oldKey || !cleanedNew || !state) return 0;

    let updatedCount = 0;
    const scanObjEntries = (obj) => {
      if (!obj || !obj.monthlyEntries || typeof obj.monthlyEntries !== 'object') return;
      for (const mk of MONTHS) {
        const list = obj.monthlyEntries[mk];
        if (!Array.isArray(list)) continue;
        for (const ent of list) {
          if (String(ent.label || '').trim().toLowerCase() === oldKey) {
            ent.label = cleanedNew;
            updatedCount++;
          }
        }
      }
    };

    if (state.years) {
      for (const yrKey of Object.keys(state.years)) {
        const yrObj = state.years[yrKey];
        if (!yrObj || !Array.isArray(yrObj.categories)) continue;
        for (const c of yrObj.categories) {
          scanObjEntries(c);
          if (Array.isArray(c.subItems)) {
            for (const sub of c.subItems) scanObjEntries(sub);
          }
        }
      }
    }

    if (Array.isArray(state.customStores)) {
      state.customStores = state.customStores.map((s) =>
        String(s || '').trim().toLowerCase() === oldKey ? cleanedNew : s
      );
    }
    return updatedCount;
  }

  function removeRememberedStoreGlobally(storeNameToRemove) {
    const targetKey = String(storeNameToRemove || '').trim().toLowerCase();
    if (!targetKey || !state) return 0;

    let clearedCount = 0;
    const cleanObjEntries = (obj) => {
      if (!obj || !obj.monthlyEntries || typeof obj.monthlyEntries !== 'object') return;
      for (const mk of MONTHS) {
        const list = obj.monthlyEntries[mk];
        if (!Array.isArray(list)) continue;
        for (const ent of list) {
          if (String(ent.label || '').trim().toLowerCase() === targetKey) {
            ent.label = '';
            clearedCount++;
          }
        }
      }
    };

    if (state.years) {
      for (const yrKey of Object.keys(state.years)) {
        const yrObj = state.years[yrKey];
        if (!yrObj || !Array.isArray(yrObj.categories)) continue;
        for (const c of yrObj.categories) {
          cleanObjEntries(c);
          if (Array.isArray(c.subItems)) {
            for (const sub of c.subItems) cleanObjEntries(sub);
          }
        }
      }
    }

    if (Array.isArray(state.customStores)) {
      state.customStores = state.customStores.filter(
        (s) => String(s || '').trim().toLowerCase() !== targetKey
      );
    }
    return clearedCount;
  }

  // ---- Global Credit Card List (Defaults + Custom Cards) ----
  const DEFAULT_CREDIT_CARDS = ['Amex', 'Costco Visa', 'Prime Visa', 'PayPal'];

  function getCreditCardList() {
    if (state && !Array.isArray(state.creditCards)) {
      state.creditCards = [...DEFAULT_CREDIT_CARDS];
    }
    const baseList = (state && Array.isArray(state.creditCards)) ? state.creditCards : DEFAULT_CREDIT_CARDS;
    const seen = new Map();
    const addCard = (raw) => {
      const cleaned = String(raw || '').trim();
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) seen.set(key, cleaned);
    };
    for (const c of baseList) addCard(c);

    // Also include any cardName already stored on receipts across years
    if (state && state.years) {
      const scanEntries = (obj) => {
        if (!obj || !obj.monthlyEntries || typeof obj.monthlyEntries !== 'object') return;
        for (const mk of MONTHS) {
          const list = obj.monthlyEntries[mk];
          if (Array.isArray(list)) {
            for (const ent of list) {
              if (ent && ent.cardName) addCard(ent.cardName);
            }
          }
        }
      };
      for (const yrKey of Object.keys(state.years)) {
        const yrObj = state.years[yrKey];
        if (!yrObj || !Array.isArray(yrObj.categories)) continue;
        for (const c of yrObj.categories) {
          if (c && c.autoFundedCard) addCard(c.autoFundedCard);
          scanEntries(c);
          if (Array.isArray(c.subItems)) {
            for (const sub of c.subItems) {
              if (sub && sub.autoFundedCard) addCard(sub.autoFundedCard);
              scanEntries(sub);
            }
          }
        }
      }
    }
    return Array.from(seen.values());
  }

  function rememberCreditCard(cardName) {
    const cleaned = String(cardName || '').trim();
    if (!cleaned || !state) return;
    if (!Array.isArray(state.creditCards)) state.creditCards = [...DEFAULT_CREDIT_CARDS];
    const key = cleaned.toLowerCase();
    if (!state.creditCards.some((c) => String(c || '').trim().toLowerCase() === key)) {
      state.creditCards.push(cleaned);
    }
  }

  function renameCreditCardGlobally(oldName, newName) {
    const oldKey = String(oldName || '').trim().toLowerCase();
    const cleanedNew = String(newName || '').trim();
    if (!oldKey || !cleanedNew || !state) return 0;
    if (!Array.isArray(state.creditCards)) state.creditCards = [...DEFAULT_CREDIT_CARDS];

    let updatedCount = 0;
    const scanEntries = (obj) => {
      if (!obj || !obj.monthlyEntries || typeof obj.monthlyEntries !== 'object') return;
      for (const mk of MONTHS) {
        const list = obj.monthlyEntries[mk];
        if (!Array.isArray(list)) continue;
        for (const ent of list) {
          if (String(ent.cardName || '').trim().toLowerCase() === oldKey) {
            ent.cardName = cleanedNew;
            updatedCount++;
          }
        }
      }
    };
    if (state.years) {
      for (const yrKey of Object.keys(state.years)) {
        const yrObj = state.years[yrKey];
        if (!yrObj || !Array.isArray(yrObj.categories)) continue;
        for (const c of yrObj.categories) {
          if (c && String(c.autoFundedCard || '').trim().toLowerCase() === oldKey) {
            c.autoFundedCard = cleanedNew;
            updatedCount++;
          }
          scanEntries(c);
          if (Array.isArray(c.subItems)) {
            for (const sub of c.subItems) {
              if (sub && String(sub.autoFundedCard || '').trim().toLowerCase() === oldKey) {
                sub.autoFundedCard = cleanedNew;
                updatedCount++;
              }
              scanEntries(sub);
            }
          }
        }
      }
    }

    const nextCards = [];
    const seen = new Set();
    for (const c of state.creditCards) {
      const val = String(c || '').trim().toLowerCase() === oldKey ? cleanedNew : String(c || '').trim();
      const k = val.toLowerCase();
      if (val && !seen.has(k)) {
        seen.add(k);
        nextCards.push(val);
      }
    }
    state.creditCards = nextCards;
    return updatedCount;
  }

  function removeCreditCardGlobally(cardNameToRemove) {
    const targetKey = String(cardNameToRemove || '').trim().toLowerCase();
    if (!targetKey || !state) return 0;
    if (!Array.isArray(state.creditCards)) state.creditCards = [...DEFAULT_CREDIT_CARDS];

    let clearedCount = 0;
    const cleanEntries = (obj) => {
      if (!obj || !obj.monthlyEntries || typeof obj.monthlyEntries !== 'object') return;
      for (const mk of MONTHS) {
        const list = obj.monthlyEntries[mk];
        if (!Array.isArray(list)) continue;
        for (const ent of list) {
          if (String(ent.cardName || '').trim().toLowerCase() === targetKey) {
            ent.cardName = '';
            clearedCount++;
          }
        }
      }
    };
    if (state.years) {
      for (const yrKey of Object.keys(state.years)) {
        const yrObj = state.years[yrKey];
        if (!yrObj || !Array.isArray(yrObj.categories)) continue;
        for (const c of yrObj.categories) {
          cleanEntries(c);
          if (Array.isArray(c.subItems)) {
            for (const sub of c.subItems) cleanEntries(sub);
          }
        }
      }
    }

    state.creditCards = state.creditCards.filter(
      (c) => String(c || '').trim().toLowerCase() !== targetKey
    );
    return clearedCount;
  }

  // ---- Sub-Items Roll-Up & Bill Schedule Engine ----
  function getOrdinalSuffix(n) {
    const num = Number(n);
    if (!Number.isFinite(num)) return '';
    const v = num % 100;
    if (v >= 11 && v <= 13) return `${num}th`;
    switch (num % 10) {
      case 1: return `${num}st`;
      case 2: return `${num}nd`;
      case 3: return `${num}rd`;
      default: return `${num}th`;
    }
  }

  function normalizeDueDay(raw) {
    if (raw === null || raw === undefined || raw === '') return null;
    if (typeof raw === 'number') {
      const d = Math.trunc(raw);
      return d >= 1 && d <= 31 ? d : null;
    }
    const s = String(raw).trim();
    if (!s) return null;
    const isoMatch = /^\d{4}-\d{2}-(\d{1,2})$/.exec(s);
    if (isoMatch) {
      const d = parseInt(isoMatch[1], 10);
      return d >= 1 && d <= 31 ? d : null;
    }
    const slashMatch = /^\d{1,2}\/(\d{1,2})(?:\/\d{2,4})?$/.exec(s);
    if (slashMatch) {
      const d = parseInt(slashMatch[1], 10);
      return d >= 1 && d <= 31 ? d : null;
    }
    const numMatch = /(\d{1,2})/.exec(s);
    if (numMatch) {
      const d = parseInt(numMatch[1], 10);
      return d >= 1 && d <= 31 ? d : null;
    }
    return null;
  }

  function normalizePaymentMethod(raw) {
    const s = String(raw ?? '').trim().toLowerCase();
    return /^auto/.test(s) ? 'auto' : 'manual';
  }

  function normalizeAutoFundedBy(raw) {
    const s = String(raw ?? '').trim().toLowerCase();
    if (s === 'card' || s === 'credit' || s === 'credit_card') return 'card';
    if (s === 'hsa') return 'hsa';
    return 'bank';
  }

  function isItemBillPayer(item) {
    return Boolean(item && normalizePaymentMethod(item.paymentMethod) === 'manual' && item.billPayer);
  }

  function isBillPayerScheduledForMonth(item, monthKey) {
    return Boolean(item && item.billPayerScheduledMonths && item.billPayerScheduledMonths[monthKey]);
  }

  function setBillPayerScheduledForMonth(item, monthKey, isScheduled) {
    if (!item || !monthKey) return;
    if (!item.billPayerScheduledMonths || typeof item.billPayerScheduledMonths !== 'object') {
      item.billPayerScheduledMonths = {};
    }
    if (isScheduled) item.billPayerScheduledMonths[monthKey] = true;
    else delete item.billPayerScheduledMonths[monthKey];
  }

  function isBillPayerWarningActive(item, yearStr, monthKey, isSub = false, strictPastOrExplicitDue = false) {
    if (!isItemBillPayer(item)) return false;
    const paid = item.monthlyActualsCents ? item.monthlyActualsCents[monthKey] : null;
    if (paid !== null && paid !== undefined) return false;
    if (isBillPayerScheduledForMonth(item, monthKey)) return false;

    const dueInfo = isSub ? getSubItemEffectiveDueInfo(item, monthKey) : getCategoryEffectiveDueInfo(item, monthKey);
    const hasDue = Boolean(dueInfo && dueInfo.dueCents !== null && dueInfo.dueCents !== undefined && dueInfo.dueCents > 0);
    if (hasDue) return true;

    const freq = normalizeFrequency(item.frequency);
    if (freq === 'as_needed') return false;
    if (!isBillScheduledForMonth(item, monthKey)) return false;

    if (strictPastOrExplicitDue) {
      const yr = parseInt(yearStr, 10);
      const mIdx = MONTHS.indexOf(monthKey);
      if (!Number.isFinite(yr) || mIdx < 0) return false;
      const now = new Date();
      const curYr = now.getFullYear();
      const curMoIdx = now.getMonth();
      if (yr > curYr) return false;
      if (yr === curYr && mIdx > curMoIdx) return false;
    }
    return true;
  }

  function formatAutoFundedByLabel(item) {
    if (!item) return '';
    if (isItemBillPayer(item)) return '🏦 Bill Payer';
    const src = normalizeAutoFundedBy(item.autoFundedBy);
    const card = String(item.autoFundedCard || '').trim();
    if (src === 'card') return card ? `💳 ${card}` : '💳 Credit Card';
    if (src === 'hsa') return '🏥 HSA';
    return '🏦 Bank';
  }

  function buildAutoFundedBadgeHtml(item) {
    if (!item) return '';
    const isAuto = normalizePaymentMethod(item.paymentMethod) === 'auto';
    const isBp = isItemBillPayer(item);
    const src = normalizeAutoFundedBy(item.autoFundedBy);
    const label = formatAutoFundedByLabel(item);
    const cls = isBp ? ' is-bill-payer' : (src === 'card' ? ' is-card' : '');
    const titlePrefix = isAuto ? 'Auto-Pay Funded By' : 'Funded By';
    return `<span class="badge-funded${cls}" title="${titlePrefix}: ${escapeHtml(label)}">${escapeHtml(label)}</span>`;
  }

  function buildCreditCardOptionsHtml(selectedCard = '') {
    const cards = getCreditCardList();
    const selClean = String(selectedCard || '').trim();
    const selLower = selClean.toLowerCase();
    const hasMatch = selClean && cards.some((c) => c.toLowerCase() === selLower);
    let html = `<option value="">Choose credit card...</option>`;
    for (const c of cards) {
      const isSel = selClean && c.toLowerCase() === selLower;
      html += `<option value="${escapeHtml(c)}"${isSel ? ' selected' : ''}>💳 ${escapeHtml(c)}</option>`;
    }
    if (selClean && !hasMatch) {
      html += `<option value="${escapeHtml(selClean)}" selected>💳 ${escapeHtml(selClean)}</option>`;
    }
    html += `<option value="__ADD_NEW__">+ Add New Card...</option>`;
    return html;
  }

  function resolveCardSelectChange(selEl, fallbackVal = '') {
    if (!selEl) return '';
    const val = String(selEl.value || '').trim();
    if (val === '__ADD_NEW__') {
      const entered = window.prompt('Enter new credit card name (e.g. Chase Sapphire):', '');
      const cleaned = String(entered || '').trim();
      if (cleaned) {
        rememberCreditCard(cleaned);
        selEl.innerHTML = buildCreditCardOptionsHtml(cleaned);
        selEl.value = cleaned;
        return cleaned;
      }
      const prev = String(fallbackVal || '').trim();
      selEl.innerHTML = buildCreditCardOptionsHtml(prev);
      selEl.value = prev;
      return prev;
    }
    return val;
  }

  function syncAutoPostedEntryFunding(targetObj, isSub, parentCat, monthKey) {
    if (!targetObj || !monthKey) return false;
    const entries = isSub ? getSubItemMonthEntries(targetObj, monthKey) : getMonthEntries(targetObj, monthKey);
    const autoEnt = entries.find((e) => e && (e.isAutoPosted || String(e.label || '').trim() === '⚡ Auto-Pay'));
    if (!autoEnt) return false;
    const fundedBy = normalizeAutoFundedBy(targetObj.autoFundedBy);
    const cardName = fundedBy === 'card' ? String(targetObj.autoFundedCard || '').trim() : '';
    const nextPayType = fundedBy === 'card' ? 'card' : (fundedBy === 'hsa' ? 'hsa' : 'paid');
    let changed = false;
    if (autoEnt.payType !== nextPayType) {
      if (!(autoEnt.wasCard && autoEnt.payType === 'paid' && nextPayType === 'card')) {
        autoEnt.payType = nextPayType;
        changed = true;
      }
    }
    if (autoEnt.cardName !== cardName) {
      autoEnt.cardName = cardName;
      changed = true;
    }
    const nextWasCard = fundedBy === 'card';
    if (Boolean(autoEnt.wasCard) !== nextWasCard) {
      autoEnt.wasCard = nextWasCard;
      changed = true;
    }
    if (changed) {
      if (isSub) {
        syncSubItemFromEntries(targetObj, monthKey);
        if (parentCat) syncCategoryFromSubItems(parentCat);
      } else {
        syncCategoryFromEntries(targetObj, monthKey);
      }
    }
    return changed;
  }

  function processScheduledAutoPays(yearKey = activeYear) {
    if (!state) return false;
    const yrNum = parseInt(String(yearKey), 10);
    const now = new Date();
    const curYear = now.getFullYear();
    if (Number.isNaN(yrNum) || yrNum !== curYear) return false;

    const curMonthNum = now.getMonth() + 1;
    const curDay = now.getDate();
    const curMonthKey = String(curMonthNum).padStart(2, '0');
    const daysInCurMonth = new Date(curYear, curMonthNum, 0).getDate();

    const yearObj = ensureYearObj(String(yearKey));
    const cats = (yearObj.categories || []).filter((c) => !isLoanCategory(c));
    let anyChanged = false;

    const tryAutoPost = (targetObj, isSub, parentCat) => {
      if (!targetObj || normalizePaymentMethod(targetObj.paymentMethod) !== 'auto') return;
      const defDue = Math.round(Number(targetObj.defaultDueCents) || 0);
      const explicitDue = targetObj.monthlyDueCents ? targetObj.monthlyDueCents[curMonthKey] : null;
      const postCents = (explicitDue !== null && explicitDue !== undefined && explicitDue > 0)
        ? Math.round(Number(explicitDue))
        : defDue;
      if (!postCents || postCents <= 0) return;
      if (!isBillScheduledForMonth(targetObj, curMonthKey)) return;
      if (targetObj.autoPostSuppressedMonths && targetObj.autoPostSuppressedMonths[curMonthKey]) return;

      const dueDay = normalizeDueDay(targetObj.dueDay) || 1;
      const clampedDay = Math.min(dueDay, daysInCurMonth);
      if (curDay < clampedDay) return;

      const entries = isSub ? getSubItemMonthEntries(targetObj, curMonthKey) : getMonthEntries(targetObj, curMonthKey);
      if (entries.length > 0) return;

      const existingPaid = targetObj.monthlyActualsCents ? targetObj.monthlyActualsCents[curMonthKey] : null;
      if (existingPaid !== null && existingPaid !== undefined) return;

      const fundedBy = normalizeAutoFundedBy(targetObj.autoFundedBy);
      const cardName = fundedBy === 'card' ? String(targetObj.autoFundedCard || '').trim() : '';
      const payType = fundedBy === 'card' ? 'card' : (fundedBy === 'hsa' ? 'hsa' : 'paid');

      const autoDateStr = `${curYear}-${curMonthKey}-${String(clampedDay).padStart(2, '0')}`;
      entries.push({
        id: uid('ent'),
        amountCents: postCents,
        label: '⚡ Auto-Pay',
        payType,
        cardName,
        wasCard: payType === 'card',
        isAutoPosted: true,
        receiptDate: autoDateStr
      });
      if (isSub) {
        syncSubItemFromEntries(targetObj, curMonthKey);
        if (parentCat) syncCategoryFromSubItems(parentCat);
      } else {
        syncCategoryFromEntries(targetObj, curMonthKey);
      }
      anyChanged = true;
    };

    for (const cat of cats) {
      const subs = getCategorySubItems(cat);
      if (subs.length > 0) {
        for (const sub of subs) tryAutoPost(sub, true, cat);
      } else {
        tryAutoPost(cat, false, null);
      }
    }
    return anyChanged;
  }

  const FREQ_LABELS = {
    monthly: 'Monthly',
    bimonthly: 'Bi-Monthly',
    quarterly: 'Quarterly',
    semiannual: 'Semi-Annual',
    annual: 'Annual',
    as_needed: 'As Needed'
  };

  function normalizeFrequency(raw) {
    const s = String(raw ?? '').trim().toLowerCase().replace(/[\s_-]+/g, '');
    if (!s || s === 'monthly' || s === 'everymonth' || s === '1') return 'monthly';
    if (s === 'bimonthly' || s === 'every2months' || s === '2' || s === 'bimonth') return 'bimonthly';
    if (s === 'quarterly' || s === 'every3months' || s === '3' || s === 'quarter') return 'quarterly';
    if (s === 'semiannual' || s === 'semiannually' || s === 'every6months' || s === '6' || s === 'biannual') return 'semiannual';
    if (s === 'annual' || s === 'annually' || s === 'yearly' || s === 'onceayear' || s === '12') return 'annual';
    if (s === 'asneeded' || s === 'occasional' || s === 'unscheduled' || s === 'irregular' || s === 'whenneeded' || s === 'adhoc' || s === '0') return 'as_needed';
    return 'monthly';
  }

  function normalizeBillMonth(raw) {
    if (raw === null || raw === undefined || raw === '') return null;
    const s = String(raw).trim();
    if (!s) return null;
    const numMatch = /^(0?[1-9]|1[0-2])$/.exec(s);
    if (numMatch) {
      return numMatch[1].padStart(2, '0');
    }
    const lower = s.toLowerCase();
    for (let i = 0; i < 12; i++) {
      if (lower.startsWith(MONTH_SHORT[i].toLowerCase())) {
        return MONTHS[i];
      }
    }
    return null;
  }

  function getFrequencyStep(freq) {
    switch (normalizeFrequency(freq)) {
      case 'bimonthly': return 2;
      case 'quarterly': return 3;
      case 'semiannual': return 6;
      case 'annual': return 12;
      default: return 1;
    }
  }

  function isBillScheduledForMonth({ frequency, billMonth }, monthKey) {
    const freq = normalizeFrequency(frequency);
    if (freq === 'as_needed') return false;
    if (freq === 'monthly') return true;
    const mIdx = MONTHS.indexOf(monthKey);
    if (mIdx < 0) return true;
    const anchorKey = normalizeBillMonth(billMonth) || '01';
    const startIdx = Math.max(0, MONTHS.indexOf(anchorKey));
    const step = getFrequencyStep(freq);
    if (step === 12) return mIdx === startIdx;
    return (((mIdx - startIdx) % step) + step) % step === 0;
  }

  function getNextScheduledMonthKey({ frequency, billMonth }, fromMonthKey) {
    const freq = normalizeFrequency(frequency);
    if (freq === 'as_needed') return null;
    const fromIdx = Math.max(0, MONTHS.indexOf(fromMonthKey));
    if (freq === 'monthly') return MONTHS[fromIdx];
    for (let offset = 1; offset <= 12; offset++) {
      const candKey = MONTHS[(fromIdx + offset) % 12];
      if (isBillScheduledForMonth({ frequency: freq, billMonth }, candKey)) {
        return candKey;
      }
    }
    return normalizeBillMonth(billMonth) || '01';
  }

  function formatBillScheduleSummary({ frequency, billMonth, dueDay }, yearStr, activeMonthKey) {
    const freq = normalizeFrequency(frequency);
    const freqLbl = FREQ_LABELS[freq] || 'Monthly';
    if (freq === 'as_needed') {
      return 'As Needed';
    }
    const scheduledHere = isBillScheduledForMonth({ frequency: freq, billMonth }, activeMonthKey);
    if (freq === 'monthly') {
      const dueLbl = formatDueDateForMonth(dueDay, yearStr, activeMonthKey);
      return dueLbl ? `Due ${dueLbl}` : '';
    }
    if (scheduledHere) {
      const dueLbl = formatDueDateForMonth(dueDay, yearStr, activeMonthKey);
      return dueLbl ? `${freqLbl} • Due ${dueLbl}` : `${freqLbl} (Due this mo)`;
    }
    const nextKey = getNextScheduledMonthKey({ frequency: freq, billMonth }, activeMonthKey);
    const nextIdx = MONTHS.indexOf(nextKey);
    const nextShort = nextIdx >= 0 ? MONTH_SHORT[nextIdx] : '';
    const d = normalizeDueDay(dueDay);
    const nextStr = nextShort ? (d ? `${nextShort} ${d}` : nextShort) : '';
    return nextStr ? `${freqLbl} • Next ${nextStr}` : `${freqLbl} (Off-cycle)`;
  }

  function buildFrequencyOptionsHtml(selectedFreq) {
    const cur = normalizeFrequency(selectedFreq);
    const opts = [
      ['monthly', '🔄 Monthly'],
      ['bimonthly', '🔄 Bi-Monthly (2 mo)'],
      ['quarterly', '🔄 Quarterly (3 mo)'],
      ['semiannual', '🔄 Semi-Annual (6 mo)'],
      ['annual', '🔄 Annual (1/yr)'],
      ['as_needed', '🔄 As Needed (Occasional)']
    ];
    return opts
      .map(([val, lbl]) => `<option value="${val}"${cur === val ? ' selected' : ''}>${lbl}</option>`)
      .join('');
  }

  function buildBillMonthOptionsHtml(selectedMonthKey, frequency) {
    const cur = normalizeBillMonth(selectedMonthKey) || '01';
    const prefix = normalizeFrequency(frequency) === 'annual' ? 'Billed in' : 'Starts';
    return MONTHS.map(
      (mk, idx) => `<option value="${mk}"${cur === mk ? ' selected' : ''}>${prefix} ${MONTH_SHORT[idx]}</option>`
    ).join('');
  }

  function formatDueDateForMonth(dueDay, yearStr, monthKey) {
    const d = normalizeDueDay(dueDay);
    if (!d) return '';
    const yr = parseInt(yearStr, 10) || new Date().getFullYear();
    const mIdx = MONTHS.indexOf(monthKey);
    const mNum = mIdx >= 0 ? mIdx + 1 : 1;
    const maxDays = new Date(yr, mNum, 0).getDate();
    const clampedDay = Math.min(d, maxDays);
    const mShort = mIdx >= 0 ? MONTH_SHORT[mIdx] : '';
    return mShort ? `${mShort} ${clampedDay}` : getOrdinalSuffix(d);
  }

  function buildDueDayOptionsHtml(selectedDueDay) {
    const cur = normalizeDueDay(selectedDueDay);
    let opts = `<option value=""${cur === null ? ' selected' : ''}>No due date</option>`;
    for (let d = 1; d <= 31; d++) {
      const ord = getOrdinalSuffix(d);
      opts += `<option value="${d}"${cur === d ? ' selected' : ''}>Due ${ord}</option>`;
    }
    return opts;
  }

  function isBillOverdue({ paymentMethod, frequency, billMonth, dueDay, dueCents, paidCents }, yearStr, monthKey) {
    if (normalizePaymentMethod(paymentMethod) !== 'manual') return false;
    const d = normalizeDueDay(dueDay);
    if (!d) return false;
    if (paidCents !== null && paidCents !== undefined) return false; // Paid has an entry: red clears

    const hasExplicitDueAmt = dueCents !== null && dueCents !== undefined && dueCents > 0;
    const isDueThisMonth = isBillScheduledForMonth({ frequency, billMonth }, monthKey) || hasExplicitDueAmt;
    if (!isDueThisMonth) return false; // Off-cycle month for bi-monthly/quarterly/annual bill

    const yr = parseInt(yearStr, 10);
    const mIdx = MONTHS.indexOf(monthKey);
    if (!Number.isFinite(yr) || mIdx < 0) return false;
    const mNum = mIdx + 1;

    const maxDays = new Date(yr, mNum, 0).getDate();
    const clampedDueDay = Math.min(d, maxDays);

    const now = new Date();
    const nowYr = now.getFullYear();
    const nowMo = now.getMonth() + 1;
    const nowDay = now.getDate();

    if (yr < nowYr) return true;
    if (yr > nowYr) return false;
    if (mNum < nowMo) return true;
    if (mNum > nowMo) return false;
    return nowDay > clampedDueDay;
  }

  function isSubItemOverdue(sub, yearStr, monthKey) {
    const paidCents = sub.monthlyActualsCents ? sub.monthlyActualsCents[monthKey] : null;
    const dueCents = sub.monthlyDueCents ? sub.monthlyDueCents[monthKey] : null;
    return isBillOverdue(
      {
        paymentMethod: sub.paymentMethod,
        frequency: sub.frequency,
        billMonth: sub.billMonth,
        dueDay: sub.dueDay,
        dueCents,
        paidCents
      },
      yearStr,
      monthKey
    );
  }

  function isItemOverdue(cat, yearStr, monthKey) {
    const paidCents = cat.monthlyActualsCents ? cat.monthlyActualsCents[monthKey] : null;
    const dueCents = cat.monthlyDueCents ? cat.monthlyDueCents[monthKey] : null;
    return isBillOverdue(
      {
        paymentMethod: cat.paymentMethod,
        frequency: cat.frequency,
        billMonth: cat.billMonth,
        dueDay: cat.dueDay,
        dueCents,
        paidCents
      },
      yearStr,
      monthKey
    );
  }
  function isLoanCategory(cat) {
    return Boolean(cat && cat.financePlan && cat.financePlan.principalCents > 0 && cat.financePlan.termMonths > 0);
  }

  const expandedDetailsLists = new Set();

  function syncCollapsibleList(listId, wrapId, btnId, count) {
    const listEl = $(listId);
    const wrapEl = wrapId ? $(wrapId) : null;
    const btnEl = btnId ? $(btnId) : null;
    if (!listEl) return;
    if (count <= 0) {
      if (wrapEl) wrapEl.style.display = 'none';
      if (btnEl) btnEl.style.display = 'none';
      listEl.style.display = 'none';
      expandedDetailsLists.delete(listId);
      return;
    }
    const isOpen = expandedDetailsLists.has(listId);
    if (wrapEl) wrapEl.style.display = 'flex';
    if (btnEl) {
      btnEl.style.display = 'inline-flex';
      btnEl.textContent = isOpen ? `Hide Details (${count})` : `Details (${count})`;
      btnEl.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    }
    listEl.style.display = isOpen ? '' : 'none';
  }

  function isHsaLoanCategory(cat) {
    return Boolean(isLoanCategory(cat) && cat.financePlan && cat.financePlan.paidFromHsa);
  }

  // ---- Financing / Installment Loan & Zero-Interest Payoff Warning Engine ----
  function computeFinancePlanStatus(plan, activeYrStr, activeMoKey) {
    if (!plan || !plan.principalCents || plan.principalCents <= 0 || !plan.termMonths || plan.termMonths <= 0) {
      return null;
    }

    const principalCents = Math.round(Number(plan.principalCents) || 0);
    const apr = Math.max(0, Number(plan.apr) || 0);
    const termMonths = Math.max(1, Math.min(360, Math.trunc(Number(plan.termMonths) || 1)));
    const warnMonths = Math.max(0, Math.min(36, Math.trunc(Number(plan.warnMonths ?? 3))));
    const startYear = parseInt(plan.startYear, 10) || new Date().getFullYear();
    const startMonthKey = normalizeBillMonth(plan.startMonth) || '01';
    const startMonthIdx = Math.max(0, MONTHS.indexOf(startMonthKey));

    // Standard monthly amortization payment (or 0% equal installments)
    const monthlyRate = apr > 0 ? (apr / 100) / 12 : 0;
    let calcPaymentCents = 0;
    if (monthlyRate === 0) {
      calcPaymentCents = Math.round(principalCents / termMonths);
    } else {
      const factor = Math.pow(1 + monthlyRate, termMonths);
      calcPaymentCents = Math.round((principalCents * (monthlyRate * factor)) / (factor - 1));
    }
    const overrideCents = plan.overridePaymentCents !== null && plan.overridePaymentCents !== undefined && plan.overridePaymentCents > 0
      ? Math.round(Number(plan.overridePaymentCents))
      : null;
    const paymentCents = overrideCents || calcPaymentCents;

    // Build month-by-month amortization schedule
    const schedule = [];
    let balanceCents = principalCents;
    let totalInterestCents = 0;

    for (let i = 0; i < termMonths; i++) {
      const absMonths = startYear * 12 + startMonthIdx + i;
      const yr = Math.floor(absMonths / 12);
      const mIdx = absMonths % 12;
      const mKey = MONTHS[mIdx];
      const yrStr = String(yr);

      let interestCents = monthlyRate > 0 ? Math.round(balanceCents * monthlyRate) : 0;
      let prinCents = paymentCents - interestCents;
      if (i === termMonths - 1 || prinCents >= balanceCents) {
        prinCents = Math.max(0, balanceCents);
      }
      const actualPayCents = prinCents + interestCents;
      balanceCents = Math.max(0, balanceCents - prinCents);
      totalInterestCents += interestCents;

      schedule.push({
        installmentNum: i + 1,
        yearStr: yrStr,
        monthKey: mKey,
        label: `${MONTH_SHORT[mIdx]} ${yrStr}`,
        paymentCents: actualPayCents,
        principalCents: prinCents,
        interestCents,
        remainingBalanceCents: balanceCents
      });
    }

    const payoffEntry = schedule[schedule.length - 1];
    const payoffLabel = payoffEntry ? payoffEntry.label : '';

    // Determine position relative to the viewed (activeYear, activeMonth)
    const activeYrNum = parseInt(activeYrStr, 10) || startYear;
    const activeMoIdx = Math.max(0, MONTHS.indexOf(activeMoKey));
    const startAbs = startYear * 12 + startMonthIdx;
    const activeAbs = activeYrNum * 12 + activeMoIdx;
    const endAbs = startAbs + termMonths - 1;

    // Installment index (0-based) for the active month
    const elapsedIdx = activeAbs - startAbs;
    const isBeforeStart = elapsedIdx < 0;
    const isCompletedAfterEnd = elapsedIdx > termMonths - 1;
    const monthsUntilDeadline = endAbs - activeAbs; // 0 in final due month, 1 = 1 mo left, etc.

    let currentRow = null;
    if (elapsedIdx >= 0 && elapsedIdx < schedule.length) {
      currentRow = schedule[elapsedIdx];
    } else if (isBeforeStart) {
      currentRow = schedule[0];
    } else {
      currentRow = {
        installmentNum: termMonths,
        yearStr: activeYrStr,
        monthKey: activeMoKey,
        label: `${MONTH_SHORT[activeMoIdx]} ${activeYrStr}`,
        paymentCents: 0,
        principalCents: 0,
        interestCents: 0,
        remainingBalanceCents: 0
      };
    }

    // Zero-interest (or promotional payoff) early warning check
    let warningLevel = 'none'; // 'none' | 'warn' | 'urgent' | 'paid_off'
    let warningText = '';
    if (isCompletedAfterEnd) {
      warningLevel = 'paid_off';
      warningText = `Paid off (${payoffLabel})`;
    } else if (warnMonths > 0 && monthsUntilDeadline >= 0 && monthsUntilDeadline <= warnMonths) {
      const zeroPrefix = apr === 0 ? '0% Promo Payoff' : 'Final Payoff';
      if (monthsUntilDeadline === 0) {
        warningLevel = 'urgent';
        warningText = `${zeroPrefix} DUE THIS MONTH (${payoffLabel}) — ${formatCents(currentRow.remainingBalanceCents + currentRow.principalCents)} left`;
      } else if (monthsUntilDeadline === 1) {
        warningLevel = 'urgent';
        warningText = `${zeroPrefix} due in 1 mo (${payoffLabel})`;
      } else {
        warningLevel = 'warn';
        warningText = `${zeroPrefix} due in ${monthsUntilDeadline} mos (${payoffLabel})`;
      }
    }

    return {
      principalCents,
      apr,
      termMonths,
      warnMonths,
      startYear: String(startYear),
      startMonthKey,
      paymentCents,
      totalInterestCents,
      totalRepaymentCents: principalCents + totalInterestCents,
      payoffLabel,
      schedule,
      currentRow,
      elapsedIdx,
      isBeforeStart,
      isCompletedAfterEnd,
      monthsUntilDeadline,
      warningLevel,
      warningText
    };
  }


  function getCategorySubItems(cat) {
    if (!Array.isArray(cat.subItems)) cat.subItems = [];
    return cat.subItems;
  }

  /**
   * Returns effective Amount Due for a sub-item in a given month:
   *  - Unpaid credit card receipts logged for that month ('card')
   *  - Explicit month-specific Amount Due override ('override')
   *  - Scheduled Auto-Pay ($) amount — ONLY for Auto-Pay sub-items on scheduled months ('scheduled')
   *    (Manual sub-items stay blank unless entered for that month.)
   */
  function getSubItemEffectiveDueInfo(sub, monthKey) {
    if (!sub) return { dueCents: null, source: 'none', cardCount: 0, cardUnpaidCents: 0 };
    const subCard = getSubItemMonthCardUnpaidCents(sub, monthKey);
    if (subCard.count > 0) {
      return {
        dueCents: subCard.unpaidCents,
        source: 'card',
        cardCount: subCard.count,
        cardUnpaidCents: subCard.unpaidCents
      };
    }
    const explicitDue = sub.monthlyDueCents ? sub.monthlyDueCents[monthKey] : null;
    if (explicitDue !== null && explicitDue !== undefined && explicitDue !== 0) {
      return { dueCents: explicitDue, source: 'override', cardCount: 0, cardUnpaidCents: 0 };
    }
    const isAuto = normalizePaymentMethod(sub.paymentMethod) === 'auto';
    const defDue = (sub.defaultDueCents !== null && sub.defaultDueCents !== undefined)
      ? Math.round(Number(sub.defaultDueCents))
      : null;
    if (isAuto && defDue && defDue > 0 && isBillScheduledForMonth(sub, monthKey)) {
      return { dueCents: defDue, source: 'scheduled', cardCount: 0, cardUnpaidCents: 0 };
    }
    return { dueCents: null, source: 'none', cardCount: 0, cardUnpaidCents: 0 };
  }

  function getSubItemEffectiveDueCents(sub, monthKey) {
    return getSubItemEffectiveDueInfo(sub, monthKey).dueCents;
  }

  /**
   * Returns effective Amount Due for a standalone category in a given month:
   *  - Loans: use explicit monthlyDueCents only (never apply defaultDueCents)
   *  - Categories with sub-items: sum rolled-up sub-item effective dues (never double-count cat.defaultDueCents)
   *  - Standalone non-loan categories:
   *    - Unpaid credit card receipts logged for that month ('card')
   *    - Explicit month-specific Amount Due override ('override')
   *    - Scheduled Auto-Pay ($) amount — ONLY when Auto-Pay + scheduled month ('scheduled')
   *    - None / blank ('none') — Manual categories stay blank unless entered
   */
  function getCategoryEffectiveDueInfo(cat, monthKey) {
    if (!cat) return { dueCents: null, source: 'none', cardCount: 0, cardUnpaidCents: 0 };
    if (isLoanCategory(cat)) {
      const loanDue = cat.monthlyDueCents ? cat.monthlyDueCents[monthKey] : null;
      return (loanDue !== null && loanDue !== undefined && loanDue !== 0)
        ? { dueCents: loanDue, source: 'override', cardCount: 0, cardUnpaidCents: 0 }
        : { dueCents: null, source: 'none', cardCount: 0, cardUnpaidCents: 0 };
    }
    const subs = getCategorySubItems(cat);
    if (subs.length > 0) {
      let sum = 0;
      let cardSum = 0;
      let cardCnt = 0;
      let hasAny = false;
      for (const s of subs) {
        const info = getSubItemEffectiveDueInfo(s, monthKey);
        if (info.dueCents !== null && info.dueCents !== undefined && info.dueCents !== 0) {
          sum += info.dueCents;
          hasAny = true;
        }
        if (info.source === 'card') {
          cardSum += info.cardUnpaidCents;
          cardCnt += info.cardCount;
        }
      }
      if (!hasAny) return { dueCents: null, source: 'none', cardCount: 0, cardUnpaidCents: 0 };
      return {
        dueCents: sum,
        source: cardCnt > 0 && cardSum === sum ? 'card' : 'override',
        cardCount: cardCnt,
        cardUnpaidCents: cardSum
      };
    }
    const catCard = getCategoryMonthCardUnpaidCents(cat, monthKey);
    if (catCard.count > 0) {
      return {
        dueCents: catCard.unpaidCents,
        source: 'card',
        cardCount: catCard.count,
        cardUnpaidCents: catCard.unpaidCents
      };
    }
    const explicitDue = cat.monthlyDueCents ? cat.monthlyDueCents[monthKey] : null;
    if (explicitDue !== null && explicitDue !== undefined && explicitDue !== 0) {
      return { dueCents: explicitDue, source: 'override', cardCount: 0, cardUnpaidCents: 0 };
    }
    const isAuto = normalizePaymentMethod(cat.paymentMethod) === 'auto';
    const defDue = (cat.defaultDueCents !== null && cat.defaultDueCents !== undefined)
      ? Math.round(Number(cat.defaultDueCents))
      : null;
    if (isAuto && defDue && defDue > 0 && isBillScheduledForMonth(cat, monthKey)) {
      return { dueCents: defDue, source: 'scheduled', cardCount: 0, cardUnpaidCents: 0 };
    }
    return { dueCents: null, source: 'none', cardCount: 0, cardUnpaidCents: 0 };
  }

  function getCategoryEffectiveDueCents(cat, monthKey) {
    return getCategoryEffectiveDueInfo(cat, monthKey).dueCents;
  }

  function syncCategoryFromSubItems(cat) {
    const subs = getCategorySubItems(cat);
    if (subs.length === 0) return;
    if (!cat.monthlyActualsCents) cat.monthlyActualsCents = createEmptyMonthMap();
    if (!cat.monthlyDueCents) cat.monthlyDueCents = createEmptyMonthMap();
    for (const mk of MONTHS) {
      let sumPaid = 0;
      let hasAnyPaid = false;
      let sumDue = 0;
      let hasAnyDue = false;
      for (const sub of subs) {
        const vPaid = sub.monthlyActualsCents ? sub.monthlyActualsCents[mk] : null;
        if (vPaid !== null && vPaid !== undefined) {
          sumPaid += vPaid;
          hasAnyPaid = true;
        }
        const vDue = getSubItemEffectiveDueCents(sub, mk);
        if (vDue !== null && vDue !== undefined && vDue !== 0) {
          sumDue += vDue;
          hasAnyDue = true;
        }
      }
      cat.monthlyActualsCents[mk] = hasAnyPaid ? sumPaid : null;
      cat.monthlyDueCents[mk] = (hasAnyDue && sumDue !== 0) ? sumDue : null;
    }
  }

  function computeSubItemYtd(sub, monthKey) {
    const mIdx = MONTHS.indexOf(monthKey);
    const actuals = sub.monthlyActualsCents || {};
    let ytd = 0;
    let total = 0;
    for (let i = 0; i < 12; i++) {
      const v = actuals[MONTHS[i]];
      if (v !== null && v !== undefined) {
        total += v;
        if (i <= mIdx) ytd += v;
      }
    }
    return { ytd, total };
  }

  // ---- Sample / Empty State Factories ----
  function createEmptyState() {
    const yr = String(new Date().getFullYear());
    return {
      schemaVersion: APP_VERSION,
      exportedAt: new Date().toISOString(),
      currency: 'USD',
      theme: localStorage.getItem('rl_theme') || 'light',
      years: {
        [yr]: {
          label: `${yr} Budget`,
          incomeSources: [],
          extraIncome: [],
          categories: [],
          fundingSources: []
        }
      }
    };
  }

  function createSampleState() {
    return {
      schemaVersion: APP_VERSION,
      exportedAt: new Date().toISOString(),
      currency: 'USD',
      theme: localStorage.getItem('rl_theme') || 'light',
      years: {
        '2026': {
          label: '2026 Budget',
          incomeSources: [
            { id: 'inc_ss', name: 'Social Security', annualAmountCents: 2400000 },
            { id: 'inc_ira', name: 'IRA Annual Draw', annualAmountCents: 1200000 }
          ],
          extraIncome: [
            { id: 'ext_refund', name: 'Federal Tax Refund', amountCents: 120000, month: '04', note: 'Adds directly to 2026 budget' }
          ],
          categories: [
            {
              id: 'cat_utilities',
              name: 'Utilities',
              group: 'Essential Living',
              annualBudgetCents: 360000,
              rollover: false,
              paymentMethod: 'manual',
              dueDay: null,
              monthlyDueCents: {
                '01': null, '02': null, '03': null, '04': null, '05': null, '06': null,
                '07': null, '08': null, '09': null, '10': null, '11': null, '12': 31250
              },
              monthlyActualsCents: {
                '01': 34500, '02': 32000, '03': 27500, '04': 24000, '05': 23500, '06': 28000,
                '07': 31000, '08': 32500, '09': 26000, '10': 24500, '11': 29000, '12': null
              },
              subItems: [
                {
                  id: 'sub_power',
                  name: 'Power',
                  paymentMethod: 'auto',
                  dueDay: 15,
                  monthlyDueCents: {
                    '01': null, '02': null, '03': null, '04': null, '05': null, '06': null,
                    '07': null, '08': null, '09': null, '10': null, '11': null, '12': 14500
                  },
                  monthlyActualsCents: {
                    '01': 14500, '02': 13000, '03': 11500, '04': 10000, '05': 10500, '06': 15000,
                    '07': 18000, '08': 19500, '09': 13000, '10': 11000, '11': 12500, '12': null
                  }
                },
                {
                  id: 'sub_gas',
                  name: 'Natural Gas',
                  paymentMethod: 'manual',
                  dueDay: 22,
                  monthlyDueCents: {
                    '01': null, '02': null, '03': null, '04': null, '05': null, '06': null,
                    '07': null, '08': null, '09': null, '10': null, '11': null, '12': 8250
                  },
                  monthlyActualsCents: {
                    '01': 11500, '02': 10500, '03': 7500, '04': 5500, '05': 4500, '06': 4500,
                    '07': 4500, '08': 4500, '09': 4500, '10': 5000, '11': 8000, '12': null
                  }
                },
                {
                  id: 'sub_phone',
                  name: 'Phone & Internet',
                  paymentMethod: 'auto',
                  dueDay: 28,
                  monthlyDueCents: {
                    '01': null, '02': null, '03': null, '04': null, '05': null, '06': null,
                    '07': null, '08': null, '09': null, '10': null, '11': null, '12': 8500
                  },
                  monthlyActualsCents: {
                    '01': 8500, '02': 8500, '03': 8500, '04': 8500, '05': 8500, '06': 8500,
                    '07': 8500, '08': 8500, '09': 8500, '10': 8500, '11': 8500, '12': null
                  }
                }
              ],
              notes: { '12': 'December bills entered under Amount Due; tap Sub-Items to enter Paid when paid' }
            },
            {
              id: 'cat_groceries',
              name: 'Groceries & Household',
              group: 'Essential Living',
              annualBudgetCents: 780000,
              rollover: false,
              paymentMethod: 'manual',
              dueDay: null,
              monthlyDueCents: createEmptyMonthMap(),
              monthlyActualsCents: {
                '01': 61000, '02': 59500, '03': 64000, '04': 62000, '05': 66500, '06': 63000,
                '07': 65000, '08': 64200, '09': 61800, '10': 65500, '11': 71000, '12': null
              },
              subItems: [],
              notes: {}
            },
            {
              id: 'cat_healthcare',
              name: 'Healthcare & Medicare',
              group: 'Health & Insurance',
              annualBudgetCents: 660000,
              rollover: false,
              paymentMethod: 'manual',
              dueDay: 18,
              monthlyDueCents: {
                '01': null, '02': null, '03': null, '04': null, '05': null, '06': null,
                '07': null, '08': null, '09': null, '10': null, '11': null, '12': 54000
              },
              monthlyActualsCents: {
                '01': 54000, '02': 54000, '03': 58500, '04': 54000, '05': 54000, '06': 61200,
                '07': 54000, '08': 54000, '09': 56000, '10': 54000, '11': 54000, '12': null
              },
              subItems: [],
              notes: {}
            },
            {
              id: 'cat_property_tax',
              name: 'Property Tax & Insurance',
              group: 'Housing',
              annualBudgetCents: 540000,
              rollover: false,
              monthlyActualsCents: {
                '01': 0, '02': 0, '03': 0, '04': 180000, '05': 0, '06': 90000,
                '07': 0, '08': 0, '09': 0, '10': 180000, '11': 0, '12': null
              },
              subItems: [],
              notes: { '04': 'First half property tax', '10': 'Second half property tax' }
            },
            {
              id: 'cat_home_maint',
              name: 'Home Maintenance Fund',
              group: 'Housing',
              annualBudgetCents: 480000,
              rollover: true,
              monthlyActualsCents: {
                '01': 0, '02': 18500, '03': 0, '04': 42000, '05': 85000, '06': 0,
                '07': 25000, '08': 0, '09': 64000, '10': 15000, '11': 0, '12': null
              },
              subItems: [],
              notes: {}
            },
            {
              id: 'cat_travel',
              name: 'Travel & Leisure',
              group: 'Discretionary',
              annualBudgetCents: 600000,
              rollover: true,
              monthlyActualsCents: {
                '01': 12000, '02': 0, '03': 85000, '04': 34000, '05': 0, '06': 142000,
                '07': 68000, '08': 21000, '09': 95000, '10': 45000, '11': 32000, '12': null
              },
              subItems: [],
              notes: {}
            }
          ],
          fundingSources: [
            {
              id: 'src_trad_ira',
              name: 'Traditional IRA Distribution',
              type: 'ira_traditional',
              annualTargetCents: 3600000,
              defaultTaxWithholdingRate: 0.15,
              monthlyDistributions: {
                '01': { grossCents: 300000, withheldCents: 45000, netCents: 255000 },
                '02': { grossCents: 300000, withheldCents: 45000, netCents: 255000 },
                '03': { grossCents: 300000, withheldCents: 45000, netCents: 255000 },
                '04': { grossCents: 300000, withheldCents: 45000, netCents: 255000 },
                '05': { grossCents: 300000, withheldCents: 45000, netCents: 255000 },
                '06': { grossCents: 300000, withheldCents: 45000, netCents: 255000 },
                '07': { grossCents: 300000, withheldCents: 45000, netCents: 255000 },
                '08': { grossCents: 300000, withheldCents: 45000, netCents: 255000 },
                '09': { grossCents: 300000, withheldCents: 45000, netCents: 255000 },
                '10': { grossCents: 300000, withheldCents: 45000, netCents: 255000 },
                '11': { grossCents: 300000, withheldCents: 45000, netCents: 255000 },
                '12': null
              }
            }
          ]
        }
      }
    };
  }

  function ensureYearObj(yr) {
    if (!state.years) state.years = {};
    if (!state.years[yr]) {
      state.years[yr] = {
        label: `${yr} Budget`,
        incomeSources: [],
        extraIncome: [],
        categories: [],
        fundingSources: [],
        priorCarryoverOverrideCents: 0
      };
    }
    if (!Array.isArray(state.years[yr].incomeSources)) state.years[yr].incomeSources = [];
    if (!Array.isArray(state.years[yr].extraIncome)) state.years[yr].extraIncome = [];
    if (!Array.isArray(state.years[yr].categories)) state.years[yr].categories = [];
    if (!Array.isArray(state.years[yr].fundingSources)) state.years[yr].fundingSources = [];
    if (!Array.isArray(state.years[yr].savingsTransfers)) state.years[yr].savingsTransfers = [];
    if (!Array.isArray(state.years[yr].savingsBalanceAdjustments)) state.years[yr].savingsBalanceAdjustments = [];
    if (!Array.isArray(state.years[yr].priorBufferAssignments)) state.years[yr].priorBufferAssignments = [];
    if (typeof state.years[yr].additionalSavingsBalanceCents !== 'number' || Number.isNaN(state.years[yr].additionalSavingsBalanceCents)) {
      state.years[yr].additionalSavingsBalanceCents = 0;
    }
    if (state.years[yr].priorReservePoolOverrideCents !== null && state.years[yr].priorReservePoolOverrideCents !== undefined) {
      if (typeof state.years[yr].priorReservePoolOverrideCents !== 'number' || Number.isNaN(state.years[yr].priorReservePoolOverrideCents) || state.years[yr].priorReservePoolOverrideCents < 0) {
        state.years[yr].priorReservePoolOverrideCents = null;
      }
    } else {
      state.years[yr].priorReservePoolOverrideCents = null;
    }
    if (typeof state.years[yr].hsaBalanceCents !== 'number' || Number.isNaN(state.years[yr].hsaBalanceCents)) {
      state.years[yr].hsaBalanceCents = 0;
    }
    return state.years[yr];
  }

  function populateCategoryGroupSelect(selectedGroup = '') {
    const sel = $('catGroupSelect');
    if (!sel || !state) return;
    const yearObj = ensureYearObj(activeYear);
    const seen = new Set(['Essential Living', 'Housing', 'Health & Insurance', 'Discretionary']);
    if (Array.isArray(yearObj.customGroups)) {
      for (const cg of yearObj.customGroups) {
        const g = String(cg || '').trim();
        if (g) seen.add(g);
      }
    }
    for (const c of yearObj.categories) {
      const g = (c.group || '').trim();
      if (g) seen.add(g);
    }
    const cleanSelected = String(selectedGroup || '').trim();
    if (cleanSelected) seen.add(cleanSelected);

    const opts = Array.from(seen)
      .map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`)
      .join('');
    sel.innerHTML = opts + '<option value="__NEW__">+ Create New Group / Section...</option>';

    if (cleanSelected && seen.has(cleanSelected)) {
      sel.value = cleanSelected;
    } else if (sel.options.length > 0) {
      sel.selectedIndex = 0;
    }
    syncCategoryGroupCustomVisibility(false);
  }

  function syncCategoryGroupCustomVisibility(focusCustom = false) {
    const sel = $('catGroupSelect');
    const wrap = $('catGroupCustomWrap');
    const inp = $('catGroupCustomInput');
    if (!sel || !wrap) return;
    const isNew = sel.value === '__NEW__';
    wrap.style.display = isNew ? 'block' : 'none';
    if (!isNew && inp) {
      inp.value = '';
    } else if (isNew && focusCustom && inp) {
      setTimeout(() => inp.focus(), 30);
    }
  }

  // ---- Core Financial Math Engine (Integer Cents — Annual-First + Roll-Forward + Schedule-Aware) ----
  function getCategoryMonthlyTargetSchedule(cat) {
    const annual = cat.annualBudgetCents || 0;
    const targets = new Array(12).fill(0);
    if (annual <= 0) return targets;

    const freq = normalizeFrequency(cat.frequency);
    if (!cat.flexiblePacing && freq !== 'monthly' && freq !== 'as_needed') {
      const scheduledIndices = [];
      for (let i = 0; i < 12; i++) {
        if (isBillScheduledForMonth(cat, MONTHS[i])) {
          scheduledIndices.push(i);
        }
      }
      if (scheduledIndices.length > 0 && scheduledIndices.length < 12) {
        const perEvent = Math.round(annual / scheduledIndices.length);
        let assigned = 0;
        scheduledIndices.forEach((idx, pos) => {
          if (pos === scheduledIndices.length - 1) {
            targets[idx] = Math.max(0, annual - assigned);
          } else {
            targets[idx] = perEvent;
            assigned += perEvent;
          }
        });
        return targets;
      }
    }

    const baseMo = Math.round(annual / 12);
    let assigned = 0;
    for (let i = 0; i < 11; i++) {
      targets[i] = baseMo;
      assigned += baseMo;
    }
    targets[11] = Math.max(0, annual - assigned);
    return targets;
  }

  function getCategorySavingsCoverCents(yearObj, catId) {
    if (!yearObj || !Array.isArray(yearObj.savingsTransfers) || !catId) return 0;
    let sum = 0;
    for (const t of yearObj.savingsTransfers) {
      if (t && t.keepsOriginalBudget && t.catId === catId && t.mode !== 'extra_income') {
        sum += Math.max(0, Math.round(Number(t.amountCents) || 0));
      }
    }
    return sum;
  }

  function getPoolSavingsCoverCents(yearObj) {
    if (!yearObj || !Array.isArray(yearObj.savingsTransfers)) return 0;
    let sum = 0;
    for (const t of yearObj.savingsTransfers) {
      if (t && t.keepsOriginalBudget && t.mode === 'reserve_pool_cover') {
        sum += Math.max(0, Math.round(Number(t.amountCents) || 0));
      }
    }
    return sum;
  }

  function computeCategoryMetrics(cat, monthKey, yearObjArg = null) {
    const yearObj = yearObjArg || (state && state.years && state.years[activeYear] ? state.years[activeYear] : null);
    const mIdx = Math.max(0, MONTHS.indexOf(monthKey));
    const mNum = mIdx + 1;
    const annual = cat.annualBudgetCents || 0;
    const savingsCoverCents = getCategorySavingsCoverCents(yearObj, cat.id);
    const scheduleTargets = getCategoryMonthlyTargetSchedule(cat);
    const monthlyTarget = scheduleTargets[mIdx] || 0;
    const actuals = cat.monthlyActualsCents || {};
    const monthActual = actuals[monthKey];

    let ytdActual = 0;
    let totalYearActual = 0;
    let enteredMonthsCount = 0;
    for (let i = 0; i < 12; i++) {
      const v = actuals[MONTHS[i]];
      if (v !== null && v !== undefined) {
        totalYearActual += v;
        enteredMonthsCount++;
        if (i <= mIdx) ytdActual += v;
      }
    }

    let ytdTarget = 0;
    for (let i = 0; i <= mIdx; i++) {
      ytdTarget += scheduleTargets[i] || 0;
    }
    const priorTargetSum = ytdTarget - monthlyTarget;
    const priorActualSum = ytdActual - (monthActual !== null && monthActual !== undefined ? monthActual : 0);
    const priorHeadroom = priorTargetSum - priorActualSum;
    const availableMonthAllowance = monthlyTarget + Math.max(0, priorHeadroom);

    const hasMonthActual = monthActual !== null && monthActual !== undefined;
    const monthlyVariance = hasMonthActual ? monthlyTarget - monthActual : null;
    const rollForwardVariance = hasMonthActual ? availableMonthAllowance - monthActual : null;
    const ytdVariance = ytdTarget - ytdActual;
    const rawOriginalRemainingAnnual = annual - ytdActual;
    const coveredRemainingAnnual = annual + savingsCoverCents - ytdActual;
    const uncoveredBudgetCents = Math.max(0, -coveredRemainingAnnual);
    const monthsLeft = 12 - mNum;
    const adjustedMonthlyAllowance = monthsLeft > 0 ? Math.round(coveredRemainingAnnual / monthsLeft) : null;

    const usePriorReserve = Boolean(cat.usePriorReserve);
    const priorReserveCents = Math.max(0, Math.round(Number(cat.priorReserveCents) || 0));
    const nextYearReserveCents = Math.max(0, Math.round(Number(cat.nextYearReserveCents) || 0));
    const effectivePoolCents = usePriorReserve ? (priorReserveCents + savingsCoverCents) : (annual + savingsCoverCents);
    const rawReserveBalanceCents = usePriorReserve ? (priorReserveCents + savingsCoverCents - ytdActual) : null;
    const remainingReserveCents = usePriorReserve ? Math.max(0, rawReserveBalanceCents) : null;
    const uncoveredReserveCents = usePriorReserve ? Math.max(0, -rawReserveBalanceCents) : 0;
    const originalReserveShortfallCents = usePriorReserve ? Math.max(0, ytdActual - priorReserveCents) : 0;
    const effectiveRemainingCents = usePriorReserve ? remainingReserveCents : coveredRemainingAnnual;
    const effectivePctUsed = effectivePoolCents > 0 ? (ytdActual / effectivePoolCents) * 100 : (ytdActual > 0 ? 100 : 0);

    const nextYrMonthlyContribCents = Math.round(nextYearReserveCents / 12);
    const nextYrYtdAccumulatedCents = mNum === 12 ? nextYearReserveCents : Math.round((nextYearReserveCents * mNum) / 12);

    const isFlexible = Boolean(cat.flexiblePacing);
    const uncoveredCents = usePriorReserve ? uncoveredReserveCents : uncoveredBudgetCents;
    const isAnnualOver = uncoveredCents > 0;
    const isMonthAbovePace = !usePriorReserve && !isFlexible && !isAnnualOver && rollForwardVariance !== null && rollForwardVariance < 0;

    return {
      annual,
      savingsCoverCents,
      monthlyTarget,
      availableMonthAllowance,
      priorHeadroom,
      monthActual,
      ytdActual,
      totalYearActual,
      enteredMonthsCount,
      ytdTarget,
      monthlyVariance,
      rollForwardVariance,
      ytdVariance,
      remainingAnnual: effectiveRemainingCents,
      rawRemainingAnnual: rawOriginalRemainingAnnual,
      uncoveredBudgetCents,
      uncoveredReserveCents,
      uncoveredCents,
      originalReserveShortfallCents,
      adjustedMonthlyAllowance,
      pctUsed: effectivePctUsed,
      isFlexible,
      isAnnualOver,
      isMonthAbovePace,
      usePriorReserve,
      priorReserveCents,
      rawReserveBalanceCents,
      remainingReserveCents,
      nextYearReserveCents,
      nextYrMonthlyContribCents,
      nextYrYtdAccumulatedCents
    };
  }

  function getPriorYearUnusedBucketCents(yearStr) {
    const yrNum = parseInt(yearStr, 10);
    if (!Number.isFinite(yrNum) || !state || !state.years) return 0;
    const prevYr = String(yrNum - 1);
    const prevObj = state.years[prevYr];
    if (!prevObj || !Array.isArray(prevObj.categories) || prevObj.categories.length === 0) return 0;
    const prevTotals = getYearBudgetTotals(prevObj, '12');
    return Math.max(0, prevTotals.remainingBudgetCents || 0);
  }

  function getYearBudgetTotals(yearObj, monthKey = activeMonth) {
    const incSources = Array.isArray(yearObj.incomeSources) ? yearObj.incomeSources : [];
    const extraInc = Array.isArray(yearObj.extraIncome) ? yearObj.extraIncome : [];
    const cats = Array.isArray(yearObj.categories) ? yearObj.categories : [];
    const mIdx = Math.max(0, MONTHS.indexOf(monthKey));
    const mNum = mIdx + 1;

    const baseIncomeCents = incSources.reduce((s, item) => s + (item.annualAmountCents || 0), 0);
    const extraIncomeCents = extraInc.reduce((s, item) => s + (item.amountCents || 0), 0);
    const totalIncomeBudgetCents = baseIncomeCents + extraIncomeCents;
    const hasIncomeBudget = incSources.length > 0 || extraInc.length > 0;

    let allocatedCatsCents = 0;
    let ytdSpentCents = 0;
    let totalYearSpentCents = 0;
    let monthSpentCents = 0;
    let directCategoryMonthSpentCents = 0;
    let directCategoryYtdSpentCents = 0;
    let loanMonthSpentCents = 0;
    let loanYtdSpentCents = 0;

    let priorReserveTotalCents = 0;
    let priorReserveYtdDrawnCents = 0;
    let priorReserveMonthDrawnCents = 0;
    let priorReserveFullYearDrawnCents = 0;
    let priorReserveDeficitCatCount = 0;
    let priorReserveTotalDeficitCents = 0;
    let priorReserveHealthyLeftCents = 0;
    let nextYearReserveAnnualCents = 0;
    let nextYearReserveYtdCents = 0;
    let nextYearReserveMonthCents = 0;
    let reserveCategoryCount = 0;
    let reserveCatsSavingsCoverCents = 0;

    for (const cat of cats) {
      const met = computeCategoryMetrics(cat, monthKey, yearObj);
      const isLoan = isLoanCategory(cat);
      if (!isLoan && (met.usePriorReserve || met.nextYearReserveCents > 0)) {
        reserveCategoryCount++;
      }
      const isHsaLoan = isHsaLoanCategory(cat);
      if (isHsaLoan) {
        // HSA / HRA-funded loans deduct from the separate HSA bucket and never count against living budget totals
      } else if (!isLoan && met.usePriorReserve) {
        priorReserveTotalCents += met.priorReserveCents;
        reserveCatsSavingsCoverCents += met.savingsCoverCents;
        priorReserveYtdDrawnCents += met.ytdActual;
        priorReserveFullYearDrawnCents += met.totalYearActual;
        if (met.uncoveredReserveCents > 0) {
          priorReserveDeficitCatCount++;
          priorReserveTotalDeficitCents += met.uncoveredReserveCents;
        } else {
          priorReserveHealthyLeftCents += Math.max(0, met.remainingReserveCents || 0);
        }
        if (met.monthActual !== null && met.monthActual !== undefined) {
          priorReserveMonthDrawnCents += met.monthActual;
        }
      } else {
        // Only categories funded from current-year income count against current-year income budget
        allocatedCatsCents += met.annual;
        ytdSpentCents += met.ytdActual;
        totalYearSpentCents += met.totalYearActual;
        if (isLoan) {
          loanYtdSpentCents += met.ytdActual;
          if (met.monthActual !== null && met.monthActual !== undefined) {
            loanMonthSpentCents += met.monthActual;
            monthSpentCents += met.monthActual;
          }
        } else {
          directCategoryYtdSpentCents += met.ytdActual;
          if (met.monthActual !== null && met.monthActual !== undefined) {
            directCategoryMonthSpentCents += met.monthActual;
            monthSpentCents += met.monthActual;
          }
        }
      }

      // Next-year reserve contributions set aside from current-year income
      if (met.nextYearReserveCents > 0) {
        nextYearReserveAnnualCents += met.nextYearReserveCents;
        nextYearReserveYtdCents += met.nextYrYtdAccumulatedCents;
        nextYearReserveMonthCents += met.nextYrMonthlyContribCents;
      }
    }

    const totalCommittedAnnualCents = allocatedCatsCents + nextYearReserveAnnualCents;
    const effectiveAnnualBudgetCents = hasIncomeBudget ? totalIncomeBudgetCents : totalCommittedAnnualCents;
    const effectiveYtdTargetCents = mNum === 12
      ? effectiveAnnualBudgetCents
      : Math.round((effectiveAnnualBudgetCents * mNum) / 12);

    const totalYtdOutflowCents = ytdSpentCents + nextYearReserveYtdCents;
    const totalFullYearOutflowCents = totalYearSpentCents + nextYearReserveAnnualCents;
    const totalMonthOutflowCents = monthSpentCents + nextYearReserveMonthCents;

    const ytdPaceVarianceCents = effectiveYtdTargetCents - totalYtdOutflowCents;
    const remainingBudgetCents = effectiveAnnualBudgetCents - totalYtdOutflowCents;
    const unallocatedCents = hasIncomeBudget ? (totalIncomeBudgetCents - totalCommittedAnnualCents) : 0;
    const hasCarryoverOverride = typeof yearObj.priorCarryoverOverrideCents === 'number'
      && !Number.isNaN(yearObj.priorCarryoverOverrideCents)
      && yearObj.priorCarryoverOverrideCents >= 0;
    const priorYearUnusedCents = hasCarryoverOverride
      ? Math.round(yearObj.priorCarryoverOverrideCents)
      : getPriorYearUnusedBucketCents(yearObj.label ? String(yearObj.label).replace(/\D+/g, '') || activeYear : activeYear);
    const assignedFromBufferCents = Array.isArray(yearObj.priorBufferAssignments)
      ? yearObj.priorBufferAssignments.reduce((s, a) => s + Math.max(0, Math.round(Number(a && a.amountCents) || 0)), 0)
      : 0;
    const unassignedBufferLeftCents = priorYearUnusedCents - assignedFromBufferCents;
    const autoPriorReserveTotalCents = priorReserveTotalCents + Math.max(0, unassignedBufferLeftCents);
    const hasPriorPoolOverride = typeof yearObj.priorReservePoolOverrideCents === 'number'
      && !Number.isNaN(yearObj.priorReservePoolOverrideCents)
      && yearObj.priorReservePoolOverrideCents >= 0;
    const effectivePriorReserveTotalCents = hasPriorPoolOverride
      ? Math.round(yearObj.priorReservePoolOverrideCents)
      : autoPriorReserveTotalCents;
    const totalReserveSavingsCoverCents = reserveCatsSavingsCoverCents + getPoolSavingsCoverCents(yearObj);
    // Per-category envelopes: never blend unrelated healthy categories or manual override into category deficits
    const priorReserveEnvelopeTotalCents = priorReserveTotalCents + reserveCatsSavingsCoverCents;
    const priorReserveNetRemainingCents = priorReserveEnvelopeTotalCents - priorReserveYtdDrawnCents;
    const priorReserveRemainingCents = Math.max(0, priorReserveNetRemainingCents);
    const priorReserveUncoveredCents = priorReserveTotalDeficitCents;

    return {
      incSources,
      extraInc,
      baseIncomeCents,
      extraIncomeCents,
      totalIncomeBudgetCents,
      hasIncomeBudget,
      allocatedCatsCents,
      totalCommittedAnnualCents,
      unallocatedCents,
      effectiveAnnualBudgetCents,
      ytdSpentCents: totalYtdOutflowCents,
      directOperatingYtdSpentCents: ytdSpentCents,
      directCategoryYtdSpentCents,
      directCategoryMonthSpentCents,
      loanYtdSpentCents,
      loanMonthSpentCents,
      directOperatingMonthSpentCents: monthSpentCents,
      totalYearSpentCents: totalFullYearOutflowCents,
      monthSpentCents: totalMonthOutflowCents,
      ytdPaceVarianceCents,
      remainingBudgetCents,
      priorYearUnusedCents,
      assignedFromBufferCents,
      unassignedBufferLeftCents,
      autoPriorReserveTotalCents,
      hasPriorPoolOverride,
      priorReserveTotalCents: effectivePriorReserveTotalCents,
      priorReserveCategoryStartCents: priorReserveTotalCents,
      priorReserveEnvelopeTotalCents,
      priorReserveNetRemainingCents,
      priorReserveHealthyLeftCents,
      priorReserveDeficitCatCount,
      priorReserveTotalDeficitCents,
      reserveCatsSavingsCoverCents,
      totalReserveSavingsCoverCents,
      priorReserveYtdDrawnCents,
      priorReserveMonthDrawnCents,
      priorReserveFullYearDrawnCents,
      priorReserveRemainingCents,
      priorReserveUncoveredCents,
      nextYearReserveAnnualCents,
      nextYearReserveYtdCents,
      nextYearReserveMonthCents,
      reserveCategoryCount
    };
  }

  function computeMonthlyInvestmentAvailability(yearObj) {
    const cats = Array.isArray(yearObj && yearObj.categories) ? yearObj.categories : [];
    const fyTotals = getYearBudgetTotals(yearObj || {}, '12');
    const totalAnnual = fyTotals.effectiveAnnualBudgetCents || 0;
    const baseMoTarget = Math.round(totalAnnual / 12);
    const totalNextYrAnnual = fyTotals.nextYearReserveAnnualCents || 0;
    const baseMoNextYr = Math.round(totalNextYrAnnual / 12);

    const months = MONTHS.map((mk, idx) => {
      const moTarget = idx === 11 ? (totalAnnual - baseMoTarget * 11) : baseMoTarget;
      const moNextYrReserve = idx === 11 ? (totalNextYrAnnual - baseMoNextYr * 11) : baseMoNextYr;
      let moCatSpent = 0;
      let moLoanSpent = 0;
      let hasLoggedActivity = false;

      for (const c of cats) {
        if (isHsaLoanCategory(c)) continue;
        const isLoan = isLoanCategory(c);
        if (!isLoan && c.usePriorReserve) continue;
        const v = c.monthlyActualsCents ? c.monthlyActualsCents[mk] : null;
        if (v !== null && v !== undefined) {
          hasLoggedActivity = true;
          if (isLoan) {
            moLoanSpent += v;
          } else {
            moCatSpent += v;
          }
        }
      }

      const moOutflow = moCatSpent + moLoanSpent + moNextYrReserve;
      const moNetDiff = moTarget - moOutflow;
      const moAvailCents = Math.max(0, moNetDiff);
      return {
        monthKey: mk,
        idx,
        moTarget,
        moCatSpent,
        moLoanSpent,
        moNextYrReserve,
        moOutflow,
        moNetDiff,
        moAvailCents,
        hasLoggedActivity
      };
    });

    let activeMonthCount = 0;
    let netActiveSumCents = 0;
    for (const m of months) {
      if (m.hasLoggedActivity) {
        activeMonthCount++;
        netActiveSumCents += m.moNetDiff;
      }
    }
    const cumulativeAvailCents = Math.max(0, netActiveSumCents);

    return {
      months,
      activeMonthCount,
      netActiveSumCents,
      cumulativeAvailCents
    };
  }

  // ---- PWA Update Detection & Banner (Startup + Accurate Manual Check) ----
  function showUpdateBanner(worker, remoteVer = null) {
    if (worker) waitingWorker = worker;
    if (remoteVer) detectedRemoteVer = String(remoteVer);
    const labelVer = detectedRemoteVer || (remoteVer ? String(remoteVer) : null);
    const textEl = $('updateBannerText');
    if (textEl) {
      textEl.textContent = labelVer
        ? `🔄 Budget Master v${labelVer} is available.`
        : '🔄 A new update for Budget Master is available.';
    }
    const banner = $('updateBanner');
    if (banner) banner.classList.add('show');
  }

  async function saveWithNativePickerIfSupported(blob, suggestedName, isText = false) {
    if (typeof window === 'undefined' || typeof window.showSaveFilePicker !== 'function') {
      return 'unsupported';
    }
    try {
      const types = isText
        ? [{ description: 'Budget Master Encrypted Vault (.vault.txt)', accept: { 'text/plain': ['.txt'] } }]
        : [{ description: 'Budget Master Encrypted Vault (.vault.json)', accept: { 'application/json': ['.json'] } }];
      const handle = await window.showSaveFilePicker({
        suggestedName,
        types
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      showToast(`Saved ${suggestedName}`);
      return 'saved';
    } catch (err) {
      if (err && err.name === 'AbortError') {
        showToast('Export canceled.');
        return 'canceled';
      }
      return 'unsupported';
    }
  }

  async function shareOrDownloadFile(blob, fileName, mimeType, shareTitle, fallbackToast, opts = {}) {
    try {
      if (typeof navigator !== 'undefined' && typeof File === 'function' && navigator.canShare && navigator.share) {
        // Chrome blocks .json in Web Share API; prefer .vault.txt (text/plain) when provided so Google Drive / Save to Files opens reliably
        if (opts && opts.shareAsTxtName) {
          const txtBlob = new Blob([blob], { type: 'text/plain' });
          const txtFile = new File([txtBlob], opts.shareAsTxtName, { type: 'text/plain' });
          if (navigator.canShare({ files: [txtFile] })) {
            await navigator.share({
              files: [txtFile],
              title: shareTitle || opts.shareAsTxtName
            });
            showToast('Share sheet closed — backup saved if selected.');
            return;
          }
        }
        const file = new File([blob], fileName, { type: mimeType || blob.type || 'application/octet-stream' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: shareTitle || fileName
          });
          showToast('Share sheet closed — file saved if selected.');
          return;
        }
      }
    } catch (err) {
      if (err && err.name === 'AbortError') {
        showToast('Export canceled.');
        return;
      }
      // Fall through to native Save As picker or standard download
    }

    const pickerRes = await saveWithNativePickerIfSupported(blob, fileName, false);
    if (pickerRes === 'saved' || pickerRes === 'canceled') return;

    triggerLocalDownload(blob, fileName);
    showToast(fallbackToast || `${fileName} saved to your Downloads folder`);
  }

  let lastResumeUpdateCheckTs = 0;
  const RESUME_UPDATE_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes

  async function runResumeUpdateCheck() {
    if (typeof document !== 'undefined' && document.hidden) return;
    const now = Date.now();
    if (now - lastResumeUpdateCheckTs < RESUME_UPDATE_COOLDOWN_MS) return;
    lastResumeUpdateCheckTs = now;
    try {
      const info = await fetchRemoteBuildInfo();
      if (info && info.isNewer && info.remoteNum) {
        showUpdateBanner(waitingWorker, String(info.remoteNum));
      }
    } catch (_) {
      // Ignore silent background check errors
    }
  }

  async function fetchRemoteBuildInfo() {
    if (location.protocol !== 'https:' && location.hostname !== 'localhost') {
      return { ok: false, offline: false, unsupported: true, remoteNum: null, isNewer: false };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { ok: false, offline: true, unsupported: false, remoteNum: null, isNewer: false };
    }
    try {
      const resp = await fetch(`./index.html?vcheck=${Date.now()}`, { cache: 'no-store' });
      if (!resp || !resp.ok) {
        return { ok: false, offline: false, unsupported: false, remoteNum: null, isNewer: false };
      }
      const htmlText = await resp.text();
      const match = /name="app-build-id"\s+content="(\d+)"/i.exec(htmlText) || /data-app-version="(\d+)"/i.exec(htmlText);
      if (!match) {
        return { ok: true, offline: false, unsupported: false, remoteNum: null, isNewer: false };
      }
      const remoteNum = parseInt(match[1], 10);
      const localNum = parseInt(APP_VERSION, 10);
      const isNewer = Number.isFinite(remoteNum) && Number.isFinite(localNum) && remoteNum > localNum;
      return { ok: true, offline: false, unsupported: false, remoteNum, isNewer };
    } catch {
      return { ok: false, offline: true, unsupported: false, remoteNum: null, isNewer: false };
    }
  }

  async function checkRemoteBuildIdOnStartup() {
    const info = await fetchRemoteBuildInfo();
    if (info.isNewer && info.remoteNum !== null) {
      showUpdateBanner(swRegistration ? swRegistration.waiting : null, String(info.remoteNum));
    }
  }

  function waitForInstallingWorker(worker, timeoutMs = 12000) {
    return new Promise((resolve) => {
      if (!worker) {
        resolve('none');
        return;
      }
      if (worker.state === 'installed' || worker.state === 'activated' || worker.state === 'redundant') {
        resolve(worker.state);
        return;
      }
      let settled = false;
      const done = (result) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        worker.removeEventListener('statechange', onChange);
        resolve(result);
      };
      const onChange = () => {
        if (worker.state === 'installed' || worker.state === 'activated' || worker.state === 'redundant') {
          done(worker.state);
        }
      };
      const timer = setTimeout(() => done('timeout'), timeoutMs);
      worker.addEventListener('statechange', onChange);
    });
  }

  function registerServiceWorkerUpdates() {
    // One-time startup check for a newer published build ID (no continuous polling)
    checkRemoteBuildIdOnStartup();

    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (isReloadingForUpdate) return;
      isReloadingForUpdate = true;
      window.location.reload();
    });

    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        swRegistration = reg;

        if (reg.waiting && navigator.serviceWorker.controller) {
          showUpdateBanner(reg.waiting);
        }

        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              showUpdateBanner(newWorker);
            }
          });
        });

        // Single startup check when the app first opens
        reg.update().catch(() => {});
      })
      .catch((err) => console.warn('SW register:', err));
  }

  function checkBuildIdTransition() {
    const prevBuild = localStorage.getItem('bm_last_build_id');
    localStorage.setItem('bm_last_build_id', APP_VERSION);
    if (prevBuild && prevBuild !== APP_VERSION) {
      setTimeout(() => showToast(`Budget Master updated to v${APP_VERSION}`), 500);
    }
  }

  // ---- Vault Gate & Security Lifecycle ----
  async function persistState() {
    if (!state || !CryptoStorage.isUnlocked()) return;
    state.schemaVersion = APP_VERSION;
    state.exportedAt = new Date().toISOString();
    try {
      await CryptoStorage.saveState(state);
    } catch (err) {
      console.error(err);
      showToast('Encryption save error: ' + err.message);
    }
  }

  function resetInactivityTimer() {
    clearTimeout(inactivityTimer);
    if (CryptoStorage.isUnlocked()) {
      inactivityTimer = setTimeout(() => {
        lockVaultToGate();
        showToast('Vault auto-locked after 15 min inactivity');
      }, 15 * 60 * 1000);
    }
  }

  function showGateSetup() {
    resetAllPasswordVisibility();
    $('vaultGateScreen').classList.remove('hidden');
    $('gateSetupPanel').style.display = 'block';
    $('gateUnlockPanel').style.display = 'none';
    $('gateSetupError').style.display = 'none';
    $('setupPass1').value = '';
    $('setupPass2').value = '';
  }

  function showGateUnlock(hasBio) {
    resetAllPasswordVisibility();
    $('vaultGateScreen').classList.remove('hidden');
    $('gateSetupPanel').style.display = 'none';
    $('gateUnlockPanel').style.display = 'block';
    $('gateBioSection').style.display = hasBio ? 'block' : 'none';
    $('gateUnlockError').style.display = 'none';
    $('unlockPassInput').value = '';
    if (!hasBio) {
      setTimeout(() => $('unlockPassInput').focus(), 80);
    }
  }

  function hideGateAndEnterApp(loadedData) {
    resetAllPasswordVisibility();
    state = loadedData;
    const yrs = Object.keys(state.years || {}).sort();
    const curYr = String(new Date().getFullYear());
    activeYear = yrs.includes(curYr) ? curYr : (yrs[yrs.length - 1] || curYr);
    activeMonth = getCurrentMonthKey();
    diagSelectedYear = activeYear;
    diagSelectedMonth = activeMonth;
    $('vaultGateScreen').classList.add('hidden');
    if (processScheduledAutoPays(activeYear)) {
      persistState();
    }
    renderAll();
    resetInactivityTimer();
  }

  function clearCanvas(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function resetImportWizardUI() {
    wizWorkbook = null;
    wizParsedRows = [];
    wizImportedSheets = new Set();
    const sheetSel = $('wizSheetSelect');
    if (sheetSel) sheetSel.innerHTML = '';
    const multiStatus = $('wizMultiTabStatus');
    if (multiStatus) {
      multiStatus.style.display = 'none';
      multiStatus.textContent = '';
    }
    $('wizardStage1').style.display = 'none';
    $('wizardStage2').style.display = 'none';
    $('wizardStage3').style.display = 'none';
    $('wizPreviewBody').innerHTML = '';
    $('wizCheckAnnual').textContent = '$0.00';
    $('wizCheckYtd').textContent = '$0.00';
    $('wizCheckIncome').textContent = '$0.00';
    $('wizCheckIncomeWrap').style.display = 'none';
    $('excelPasteInput').value = '';
    $('wizMergeMode').checked = false;
    $('wizDuplicateWrap').style.display = 'none';
    $('wizDuplicateAction').value = 'skip';
  }

  function lockVaultToGate() {
    const hadBio = CryptoStorage.hasBiometricEnrolled();
    CryptoStorage.lockNow();
    clearTimeout(inactivityTimer);
    state = null;
    expandedCards.clear();
    expandedSubItemAudits.clear();
    analysisRows = [];
    resetAllPasswordVisibility();

    $('categoryListContainer').innerHTML = '';
    $('loansListContainer').innerHTML = '';
    const resListEl = $('reserveBucketListContainer');
    if (resListEl) resListEl.innerHTML = '';
    $('fundingSourcesContainer').innerHTML = '';
    $('categoryBarsContainer').innerHTML = '';
    $('subItemsListContainer').innerHTML = '';
    $('entriesListContainer').innerHTML = '';
    $('analysisCatList').innerHTML = '';
    inspectedOverMonth = null;
    activeInlinePill = null;
    managingRecentStoresCatId = null;
    managingGlobalStores = false;
    managingGlobalCards = false;
    ccSummaryFilter = 'all';
    if ($('ccSummaryCardsList')) $('ccSummaryCardsList').innerHTML = '';
    globalSplitLines = [];
    editingReceiptContext = null;
    selectedCategoryDetailId = null;
    showMainMonthDetails = false;
    openReceiptsMenuCatId = null;
    const jumpDd = $('catJumpDropdown');
    if (jumpDd) jumpDd.style.display = 'none';
    const budgetJumpDd = $('budgetCatJumpDropdown');
    if (budgetJumpDd) budgetJumpDd.style.display = 'none';

    savTransferFilterKey = '__ALL__';
    lastDiagTsvText = '';
    lastDiagMismatchCatIds = [];
    expandedDiagKeys.clear();
    diagSelectedYear = null;
    diagSelectedMonth = null;
    diagSearchQuery = '';
    if ($('diagSearchInput')) $('diagSearchInput').value = '';
    if ($('diagTableBody')) $('diagTableBody').innerHTML = '';
    if ($('diagTotalsSummary')) $('diagTotalsSummary').innerHTML = '';
    if ($('diagHealthCard')) $('diagHealthCard').innerHTML = '';
    if ($('diagIntegrityAlert')) {
      $('diagIntegrityAlert').style.display = 'none';
      $('diagIntegrityAlert').innerHTML = '';
    }
    if ($('diagPanelBody')) $('diagPanelBody').style.display = 'none';
    const subJumpDd = $('subItemsJumpDropdown');
    if (subJumpDd) subJumpDd.style.display = 'none';
    const sumGridEl = $('categorySummaryGrid');
    if (sumGridEl) sumGridEl.innerHTML = '';
    const detWrapEl = $('categoryDetailWrap');
    if (detWrapEl) detWrapEl.style.display = 'none';
    $('compareCatList').innerHTML = '';
    $('finScheduleBody').innerHTML = '';
    $('yearMonthsGrid12').innerHTML = '';
    if ($('deleteYearSelect')) $('deleteYearSelect').innerHTML = '';
    $('overDrilldownList').innerHTML = '';
    $('monthOverDrilldown').style.display = 'none';
    if ($('canvasMainTrajectory')) clearCanvas($('canvasMainTrajectory'));
    $('modalIncomeSourcesList').innerHTML = '';
    $('modalExtraIncomeList').innerHTML = '';
    clearCanvas($('canvasMonthlyBars'));
    clearCanvas($('canvasYtdCurve'));

    $('sumAnnual').textContent = '$0.00';
    $('sumMonthTarget').textContent = 'Mo target: $0';
    $('sumYtd').textContent = '$0.00';
    $('sumMonthActual').textContent = 'Selected mo: $0';
    $('sumRemaining').textContent = '$0.00';
    $('sumYtdPace').textContent = 'YTD pace: $0';
    $('iraSumTarget').textContent = '$0.00';
    $('iraSumGrossYtd').textContent = 'YTD Gross: $0';
    $('iraMonthNet').textContent = '$0.00';
    $('iraMonthExp').textContent = 'Expenses: $0';
    $('iraMonthCoverage').textContent = '$0.00';
    $('iraCoverageLabel').textContent = 'Surplus / Shortfall';

    resetImportWizardUI();

    [
      'modalCategory',
      'modalSubItems',
      'modalMonthEntries',
      'modalYearAnalysis',
      'modalYearCompare',
      'modalAllocatedBudget',
      'modalHelpGuide',
      'modalGlobalReceipt',
      'modalReceiptTargetPicker',
      'modalCreditCardSummary',
      'modalReserveCategories',
      'modalItemFinance',
      'modalIncomeManager',
      'modalIncomeSource',
      'modalExtraIncome',
      'modalFunding',
      'modalPassphrase'
    ].forEach((id) => {
      const m = $(id);
      if (m) m.classList.remove('open');
    });
    passModalCallback = null;

    showGateUnlock(hadBio);
  }

  // ---- Diagnostics Engine (Excel Reconciliation + App & Face ID Health) ----
  function getDiagMonthKeys(scope, monthKey) {
    if (scope === 'year') return MONTHS.slice();
    const mIdx = Math.max(0, MONTHS.indexOf(monthKey));
    if (scope === 'ytd') return MONTHS.slice(0, mIdx + 1);
    return [MONTHS[mIdx]];
  }

  function sumActualsForMonths(obj, monthKeys) {
    const map = obj && obj.monthlyActualsCents ? obj.monthlyActualsCents : {};
    let sumCents = 0;
    let hasAny = false;
    for (const mk of monthKeys) {
      const v = map[mk];
      if (v !== null && v !== undefined) {
        sumCents += v;
        hasAny = true;
      }
    }
    return { sumCents, hasAny };
  }

  function collectEntriesForMonths(obj, monthKeys) {
    const entMap = obj && obj.monthlyEntries && typeof obj.monthlyEntries === 'object' ? obj.monthlyEntries : {};
    const listOut = [];
    let nonHsaSumCents = 0;
    let nonHsaCount = 0;
    let hsaSumCents = 0;
    let hsaCount = 0;
    let refundCount = 0;
    for (const mk of monthKeys) {
      const list = Array.isArray(entMap[mk]) ? entMap[mk] : [];
      const moShort = MONTH_SHORT[MONTHS.indexOf(mk)] || mk;
      for (const ent of list) {
        const pt = normalizeEntryPayType(ent.payType);
        const amt = ent.amountCents || 0;
        if (amt < 0) refundCount++;
        if (pt === 'hsa') {
          hsaSumCents += amt;
          hsaCount++;
        } else {
          nonHsaSumCents += amt;
          nonHsaCount++;
        }
        listOut.push({
          id: ent.id || '',
          monthKey: mk,
          monthShort: moShort,
          label: String(ent.label || '').trim() || '(no store)',
          note: String(ent.note || '').trim(),
          amountCents: amt,
          payType: pt,
          cardName: String(ent.cardName || '').trim(),
          isRefund: amt < 0,
          isPriorBalance: String(ent.label || '').trim().toLowerCase() === 'prior balance'
        });
      }
    }
    return { entries: listOut, nonHsaSumCents, nonHsaCount, hsaSumCents, hsaCount, refundCount };
  }

  function computeDiagMonthEntriesCheck(obj, monthKeys) {
    const map = obj && obj.monthlyActualsCents ? obj.monthlyActualsCents : {};
    const entMap = obj && obj.monthlyEntries && typeof obj.monthlyEntries === 'object' ? obj.monthlyEntries : {};
    const issues = [];
    for (const mk of monthKeys) {
      const list = Array.isArray(entMap[mk]) ? entMap[mk] : [];
      if (list.length === 0) continue;
      let nonHsaSum = 0;
      let nonHsaCount = 0;
      for (const ent of list) {
        if (normalizeEntryPayType(ent.payType) === 'hsa') continue;
        nonHsaSum += ent.amountCents || 0;
        nonHsaCount++;
      }
      const storedRaw = map[mk];
      const storedVal = (storedRaw !== null && storedRaw !== undefined) ? storedRaw : 0;
      if (nonHsaCount > 0 && storedVal !== nonHsaSum) {
        issues.push({ monthKey: mk, storedCents: storedVal, entriesCents: nonHsaSum, diffCents: storedVal - nonHsaSum });
      } else if (nonHsaCount === 0 && storedVal !== 0) {
        issues.push({ monthKey: mk, storedCents: storedVal, entriesCents: 0, diffCents: storedVal });
      }
    }
    return issues;
  }

  function formatDiagIsoDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  function renderDiagnosticsHealthCard() {
    const el = $('diagHealthCard');
    if (!el || !diagnosticsEnabled || !state) return;
    let swState = 'None';
    if (swRegistration) {
      if (swRegistration.waiting) swState = 'Waiting (update ready)';
      else if (swRegistration.installing) swState = 'Installing...';
      else if (swRegistration.active) swState = 'Active';
    } else if (!('serviceWorker' in navigator)) {
      swState = 'Unsupported';
    }

    const info = (typeof CryptoStorage.getDiagnosticsInfo === 'function')
      ? CryptoStorage.getDiagnosticsInfo()
      : { hasBiometric: CryptoStorage.hasBiometricEnrolled(), bioMode: 'unknown', bioEnrolledAt: null, vaultUpdatedAt: null };

    const bioText = info.hasBiometric
      ? (info.bioMode === 'prf' ? 'Enrolled (prf)' : (info.bioMode === 'platform-uv' ? 'Enrolled (platform-uv)' : 'Enrolled'))
      : 'Not enrolled';
    const bioSub = info.bioEnrolledAt ? ` • ${formatDiagIsoDate(info.bioEnrolledAt)}` : '';
    const netText = (typeof navigator !== 'undefined' && navigator.onLine === false) ? 'Offline' : 'Online';
    const savedText = formatDiagIsoDate(info.vaultUpdatedAt);

    el.innerHTML = `
      <div class="diag-health-item">
        <span class="diag-health-k">App Version</span>
        <span class="diag-health-v">v${escapeHtml(APP_VERSION)} (Build ${escapeHtml(APP_VERSION)})</span>
      </div>
      <div class="diag-health-item">
        <span class="diag-health-k">Service Worker</span>
        <span class="diag-health-v">${escapeHtml(swState)}</span>
      </div>
      <div class="diag-health-item">
        <span class="diag-health-k">Face ID / Biometric</span>
        <span class="diag-health-v" title="${escapeHtml(bioText + bioSub)}">${escapeHtml(bioText)}</span>
      </div>
      <div class="diag-health-item">
        <span class="diag-health-k">Network • Vault Saved</span>
        <span class="diag-health-v" title="${escapeHtml(netText + ' • ' + savedText)}">${escapeHtml(netText)} • ${escapeHtml(savedText)}</span>
      </div>`;
  }

  function computeDiagnosticsSnapshot(yearStr, scope, monthKey) {
    const yearObj = ensureYearObj(yearStr);
    const monthKeys = getDiagMonthKeys(scope, monthKey);
    const mCount = monthKeys.length;
    const allCats = Array.isArray(yearObj.categories) ? yearObj.categories : [];

    // Check duplicate category names across the entire year (merge-mode matches by name only!)
    const catNameCounts = new Map();
    for (const c of allCats) {
      const k = String(c.name || '').trim().toLowerCase();
      if (!k) continue;
      catNameCounts.set(k, (catNameCounts.get(k) || 0) + 1);
    }

    const regularItems = [];
    const reserveItems = [];
    const loanItems = [];
    const mismatchNotes = [];
    const mismatchParentCatIds = new Set();

    let regParentSumCents = 0;
    let regLeafSumCents = 0;
    let regBudgetSumCents = 0;
    let resParentSumCents = 0;
    let resLeafSumCents = 0;
    let resLimitSumCents = 0;
    let loanParentSumCents = 0;
    let loanAnnualSumCents = 0;
    let totalHsaCents = 0;
    let totalRefundsCount = 0;
    let totalNextYearReserveCents = 0;
    let subItemCount = 0;

    for (const cat of allCats) {
      const isLoan = isLoanCategory(cat);
      const isRes = !isLoan && Boolean(cat.usePriorReserve);
      const subs = getCategorySubItems(cat);
      const catAct = sumActualsForMonths(cat, monthKeys);
      const catBudgetCents = isRes
        ? Math.max(0, Math.round(Number(cat.priorReserveCents) || 0))
        : (cat.annualBudgetCents || 0);
      const catNameKey = String(cat.name || '').trim().toLowerCase();
      const isDupCat = catNameKey && (catNameCounts.get(catNameKey) || 0) > 1;
      if (isDupCat) {
        mismatchNotes.push(`Duplicate category name "${cat.name}" (in "${cat.group || 'General'}") — merge-mode imports match by name only.`);
      }
      const isNegBudget = catBudgetCents < 0;
      if (isNegBudget) {
        mismatchNotes.push(`${cat.name}: negative budget/limit (${formatCents(catBudgetCents)}).`);
      }

      const nextResAnnual = Math.max(0, Math.round(Number(cat.nextYearReserveCents) || 0));
      let nextResScopeCents = 0;
      if (nextResAnnual > 0) {
        if (scope === 'year' || mCount === 12) nextResScopeCents = nextResAnnual;
        else if (scope === 'ytd') nextResScopeCents = Math.round((nextResAnnual * mCount) / 12);
        else nextResScopeCents = Math.round(nextResAnnual / 12);
        totalNextYearReserveCents += nextResScopeCents;
      }

      const catEntInfo = collectEntriesForMonths(cat, monthKeys);
      const catHsa = catEntInfo.hsaSumCents;
      totalRefundsCount += catEntInfo.refundCount;

      let subsHsaTotal = 0;
      let leafSumForCat = 0;
      let hasAnySubVal = false;
      const subRows = [];
      const parentSubIssues = [];
      let catEntIssues = [];
      let hiddenParentEntryCount = 0;

      if (subs.length > 0) {
        subItemCount += subs.length;
        // Detect hidden parent-level receipts sitting on a category that also has sub-items
        if (catEntInfo.entries.length > 0) {
          hiddenParentEntryCount = catEntInfo.entries.length;
          mismatchNotes.push(`${cat.name}: has ${hiddenParentEntryCount} hidden parent-level ${hiddenParentEntryCount === 1 ? 'receipt' : 'receipts'} while also having ${subs.length} sub-items (parent total is overwritten by sub-items).`);
        }

        const subNameCounts = new Map();
        for (const s of subs) {
          const sk = String(s.name || '').trim().toLowerCase();
          if (sk) subNameCounts.set(sk, (subNameCounts.get(sk) || 0) + 1);
        }

        for (const sub of subs) {
          const sAct = sumActualsForMonths(sub, monthKeys);
          const sEntInfo = collectEntriesForMonths(sub, monthKeys);
          subsHsaTotal += sEntInfo.hsaSumCents;
          totalRefundsCount += sEntInfo.refundCount;
          if (sAct.hasAny) hasAnySubVal = true;
          leafSumForCat += sAct.sumCents;
          const sk = String(sub.name || '').trim().toLowerCase();
          const isDupSub = Boolean(sk && (subNameCounts.get(sk) || 0) > 1);
          if (isDupSub) {
            mismatchNotes.push(`${cat.name}: duplicate sub-item name "${sub.name}".`);
          }
          const sEntIssues = computeDiagMonthEntriesCheck(sub, monthKeys);
          for (const iss of sEntIssues) {
            const moLbl = MONTH_SHORT[MONTHS.indexOf(iss.monthKey)] || iss.monthKey;
            mismatchNotes.push(`${cat.name} → ${sub.name} (${moLbl}): stored ${formatCents(iss.storedCents)} vs. receipts ${formatCents(iss.entriesCents)} (diff ${formatCents(iss.diffCents, true)})`);
          }
          const isNegSubNet = sAct.sumCents < 0;
          subRows.push({
            id: sub.id,
            name: sub.name,
            amountCents: sAct.sumCents,
            hasAny: sAct.hasAny,
            hsaCents: sEntInfo.hsaSumCents,
            refundCount: sEntInfo.refundCount,
            entries: sEntInfo.entries,
            entryIssues: sEntIssues,
            isDupSub,
            isNegNet: isNegSubNet
          });
        }

        for (const mk of monthKeys) {
          const pRaw = cat.monthlyActualsCents ? cat.monthlyActualsCents[mk] : null;
          const pVal = (pRaw !== null && pRaw !== undefined) ? pRaw : 0;
          let sSum = 0;
          for (const sub of subs) {
            const sv = sub.monthlyActualsCents ? sub.monthlyActualsCents[mk] : null;
            if (sv !== null && sv !== undefined) sSum += sv;
          }
          if (pVal !== sSum) {
            const moLbl = MONTH_SHORT[MONTHS.indexOf(mk)] || mk;
            parentSubIssues.push({ monthKey: mk, parentCents: pVal, subSumCents: sSum, diffCents: pVal - sSum });
            mismatchParentCatIds.add(cat.id);
            mismatchNotes.push(`${cat.name} (${moLbl}): parent ${formatCents(pVal)} ≠ sub-items sum ${formatCents(sSum)} (diff ${formatCents(pVal - sSum, true)})`);
          }
        }
      } else {
        leafSumForCat = catAct.sumCents;
        catEntIssues = computeDiagMonthEntriesCheck(cat, monthKeys);
        for (const iss of catEntIssues) {
          const moLbl = MONTH_SHORT[MONTHS.indexOf(iss.monthKey)] || iss.monthKey;
          mismatchNotes.push(`${cat.name} (${moLbl}): stored ${formatCents(iss.storedCents)} vs. receipts ${formatCents(iss.entriesCents)} (diff ${formatCents(iss.diffCents, true)})`);
        }
      }

      const isNegCatNet = catAct.sumCents < 0;
      totalHsaCents += catHsa + subsHsaTotal;

      const entry = {
        catId: cat.id,
        name: cat.name,
        group: (cat.group || 'General').trim() || 'General',
        typeLabel: isLoan ? 'Loan / 0%' : (isRes ? 'Prior-Yr Reserve' : 'Regular'),
        budgetCents: catBudgetCents,
        amountCents: catAct.sumCents,
        hasAny: catAct.hasAny || hasAnySubVal,
        subCount: subs.length,
        leafSumCents: leafSumForCat,
        subRows,
        entries: catEntInfo.entries,
        refundCount: catEntInfo.refundCount,
        hsaCents: catHsa + subsHsaTotal,
        nextResScopeCents,
        parentSubIssues,
        entryIssues: catEntIssues,
        isDupCat,
        isNegBudget,
        isNegNet: isNegCatNet,
        hiddenParentEntryCount
      };

      if (isLoan) {
        if (isHsaLoanCategory(cat)) {
          totalHsaCents += entry.amountCents;
          entry.typeLabel = 'Loan / 0% (HSA/HRA)';
          entry.hsaCents = entry.amountCents;
        } else {
          loanParentSumCents += entry.amountCents;
          loanAnnualSumCents += entry.budgetCents;
        }
        loanItems.push(entry);
      } else if (isRes) {
        resParentSumCents += entry.amountCents;
        resLeafSumCents += entry.leafSumCents;
        resLimitSumCents += entry.budgetCents;
        reserveItems.push(entry);
      } else {
        regParentSumCents += entry.amountCents;
        regLeafSumCents += entry.leafSumCents;
        regBudgetSumCents += entry.budgetCents;
        regularItems.push(entry);
      }
    }

    // Extra Income source breakdown for tie-out context
    const extraInc = Array.isArray(yearObj.extraIncome) ? yearObj.extraIncome : [];
    let extraManualCents = 0;
    let extraIraCents = 0;
    let extraSavCoverCents = 0;
    for (const ex of extraInc) {
      const a = ex.amountCents || 0;
      if (ex.iraSourceId || /auto-synced from ira/i.test(ex.note || '')) extraIraCents += a;
      else if (/^savings (pull|cover)/i.test(ex.name || '') || /additional savings/i.test(ex.note || '')) extraSavCoverCents += a;
      else extraManualCents += a;
    }

    return {
      yearStr,
      scope,
      monthKey,
      monthKeys,
      regularItems,
      reserveItems,
      loanItems,
      regularCount: regularItems.length,
      reserveCount: reserveItems.length,
      loanCount: loanItems.length,
      subItemCount,
      regParentSumCents,
      regLeafSumCents,
      regBudgetSumCents,
      resParentSumCents,
      resLeafSumCents,
      resLimitSumCents,
      loanParentSumCents,
      loanAnnualSumCents,
      totalHsaCents,
      totalRefundsCount,
      totalNextYearReserveCents,
      extraManualCents,
      extraIraCents,
      extraSavCoverCents,
      mismatchNotes,
      mismatchParentCatIds: Array.from(mismatchParentCatIds)
    };
  }

  function formatDiagCheckText(issues, fallbackText) {
    if (issues && issues.length > 0) {
      const totalDiff = issues.reduce((s, x) => s + (x.diffCents || 0), 0);
      return `⚠️ Diff ${formatCents(totalDiff, true)}`;
    }
    return fallbackText;
  }

  function syncDiagnosticsToggleUI() {
    const toggle = $('diagEnabledToggle');
    const badge = $('diagStatusBadge');
    const body = $('diagPanelBody');
    if (toggle) toggle.checked = diagnosticsEnabled;
    if (badge) {
      badge.textContent = diagnosticsEnabled ? 'ON' : 'OFF';
      badge.className = `v-pill ${diagnosticsEnabled ? 'v-good' : 'v-neutral'}`;
    }
    if (body) {
      body.style.display = (diagnosticsEnabled && state) ? 'block' : 'none';
    }
  }

  function matchesDiagSearch(q, parts) {
    if (!q) return true;
    for (const p of parts) {
      if (p && String(p).toLowerCase().includes(q)) return true;
    }
    return false;
  }

  function buildDiagReceiptRowsHtml(entries, showRefundBadge) {
    return entries.map((ent) => {
      const payText = ent.payType === 'card'
        ? `💳 ${ent.cardName || 'Card (unpaid)'}`
        : (ent.payType === 'hsa' ? '🏥 HSA (excl.)' : `✓ Paid${ent.cardName ? ` (${ent.cardName})` : ''}`);
      const tags = [];
      if (showRefundBadge && ent.isRefund) tags.push('<span class="receipt-refund-badge">↩ Refund</span>');
      if (ent.isPriorBalance) tags.push('<span class="badge-mini">Prior Balance</span>');
      const metaParts = [payText];
      if (ent.note) metaParts.push(`📝 ${ent.note}`);
      return `
        <tr class="diag-receipt-row">
          <td class="diag-receipt-indent">
            <div>${tags.join(' ')} ${escapeHtml(ent.label)} <span class="muted">(${escapeHtml(ent.monthShort)})</span></div>
            <div class="diag-receipt-meta">${escapeHtml(metaParts.join(' • '))}</div>
          </td>
          <td class="diag-num">${formatCents(ent.amountCents)}</td>
        </tr>`;
    }).join('');
  }

  function renderDiagnosticsPanel() {
    syncDiagnosticsToggleUI();
    if (!diagnosticsEnabled || !state) return;

    renderDiagnosticsHealthCard();

    const years = Object.keys(state.years || {}).sort();
    if (!diagSelectedYear || !years.includes(diagSelectedYear)) diagSelectedYear = activeYear;
    if (!diagSelectedMonth || !MONTHS.includes(diagSelectedMonth)) diagSelectedMonth = activeMonth;

    const ySel = $('diagYearSelect');
    if (ySel) {
      ySel.innerHTML = years.map((y) => `<option value="${escapeHtml(y)}"${y === diagSelectedYear ? ' selected' : ''}>${escapeHtml(y)}</option>`).join('');
    }
    const scSel = $('diagScopeSelect');
    if (scSel) scSel.value = diagScope;
    const mSel = $('diagMonthSelect');
    if (mSel) {
      mSel.innerHTML = MONTHS.map((m, i) => `<option value="${m}"${m === diagSelectedMonth ? ' selected' : ''}>${MONTH_NAMES[i]}</option>`).join('');
      mSel.disabled = diagScope === 'year';
    }
    const hzChk = $('diagHideZeroCheck');
    if (hzChk) hzChk.checked = diagHideZeros;
    const moChk = $('diagMismatchOnlyCheck');
    if (moChk) moChk.checked = diagMismatchesOnly;
    const srInp = $('diagSearchInput');
    if (srInp && document.activeElement !== srInp) srInp.value = diagSearchQuery;

    const snap = computeDiagnosticsSnapshot(diagSelectedYear, diagScope, diagSelectedMonth);
    const qLower = (diagSearchQuery || '').trim().toLowerCase();
    lastDiagMismatchCatIds = snap.mismatchParentCatIds;

    const mIdx = Math.max(0, MONTHS.indexOf(diagSelectedMonth));
    const scopeTitle = diagScope === 'year'
      ? `Full Year ${diagSelectedYear} (Jan–Dec)`
      : diagScope === 'ytd'
        ? `YTD ${diagSelectedYear} (Jan–${MONTH_SHORT[mIdx]})`
        : `${MONTH_NAMES[mIdx]} ${diagSelectedYear}`;

    const alertEl = $('diagIntegrityAlert');
    if (alertEl) {
      alertEl.style.display = 'block';
      if (snap.mismatchNotes.length === 0) {
        alertEl.className = 'diag-integrity-box is-ok';
        alertEl.innerHTML = `✓ Sync &amp; integrity check passed for ${escapeHtml(scopeTitle)}: no parent/sub-item diffs, stale receipts, duplicates, hidden parent entries, or negative budgets found.${snap.totalRefundsCount > 0 ? ` (${snap.totalRefundsCount} refund ${snap.totalRefundsCount === 1 ? 'entry' : 'entries'} netted cleanly.)` : ''}`;
      } else {
        alertEl.className = 'diag-integrity-box is-warn';
        const fixBtnHtml = snap.mismatchParentCatIds.length > 0
          ? `<div style="margin-top:7px;"><button id="btnDiagFixParentSync" type="button" class="btn btn-primary btn-sm">🛠 Fix Parent Roll-Ups (${snap.mismatchParentCatIds.length})</button></div>`
          : '';
        alertEl.innerHTML = `<strong>⚠️ Found ${snap.mismatchNotes.length} ${snap.mismatchNotes.length === 1 ? 'issue' : 'issues'} in ${escapeHtml(scopeTitle)}:</strong>`
          + `<ul class="diag-integrity-list">${snap.mismatchNotes.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}</ul>${fixBtnHtml}`;
      }
    }

    const rowsHtml = [];
    const tsvLines = [
      ['Section', 'Group', 'Category', 'Sub-Item', 'Type', 'Budget/Limit', 'Leaf Amount', 'Parent Roll-Up', 'Check'].join('\t')
    ];
    const fmtTsvAmt = (cents) => (cents / 100).toFixed(2);

    const emitSection = (sectionTitle, items, subtotalLabel, parentSumCents, leafSumCents, budgetSumCents, sectionKey) => {
      if (items.length === 0) return;
      rowsHtml.push(`<tr class="diag-section-row"><td colspan="2">${escapeHtml(sectionTitle)} (${items.length})</td></tr>`);

      let shownCount = 0;
      for (const item of items) {
        const isMismatchParent = item.parentSubIssues.length > 0 || item.entryIssues.length > 0 || item.isDupCat || item.isNegBudget || item.hiddenParentEntryCount > 0;
        const catEntriesMatchSearch = item.entries.some((e) => matchesDiagSearch(qLower, [e.label, e.note, e.cardName]));
        const catMatchesSelf = matchesDiagSearch(qLower, [item.name, item.group, item.typeLabel]) || catEntriesMatchSearch;

        const filteredSubs = item.subRows.filter((s) => {
          const sMismatch = s.entryIssues.length > 0 || s.isDupSub;
          if (diagMismatchesOnly && !sMismatch) return false;
          if (diagHideZeros && s.amountCents === 0 && s.hsaCents === 0 && !sMismatch) return false;
          const sSearch = catMatchesSelf || matchesDiagSearch(qLower, [s.name]) || s.entries.some((e) => matchesDiagSearch(qLower, [e.label, e.note, e.cardName]));
          return sSearch;
        });

        const hasSubMismatch = item.subRows.some((s) => s.entryIssues.length > 0 || s.isDupSub);
        const keepForMismatch = !diagMismatchesOnly || isMismatchParent || hasSubMismatch;
        const keepForZero = !diagHideZeros || item.amountCents !== 0 || item.hsaCents !== 0 || filteredSubs.length > 0 || isMismatchParent || item.isNegNet;
        const keepForSearch = catMatchesSelf || filteredSubs.length > 0;

        if (!(keepForMismatch && keepForZero && keepForSearch)) continue;
        shownCount++;

        const parentCheckParts = [];
        if (item.parentSubIssues.length > 0) parentCheckParts.push(formatDiagCheckText(item.parentSubIssues, ''));
        else if (item.entryIssues.length > 0) parentCheckParts.push(formatDiagCheckText(item.entryIssues, ''));
        else if (item.subCount > 0) parentCheckParts.push(`Sum of ${item.subCount} sub-items`);
        else if (!item.hasAny) parentCheckParts.push('No entry');
        else parentCheckParts.push('✓');

        if (item.isDupCat) parentCheckParts.push('Duplicate name');
        if (item.hiddenParentEntryCount > 0) parentCheckParts.push(`${item.hiddenParentEntryCount} hidden parent rcpt`);
        if (item.isNegBudget) parentCheckParts.push('Neg budget');
        if (item.isNegNet) parentCheckParts.push('Net credit');
        if (item.refundCount > 0) parentCheckParts.push(`${item.refundCount} refund`);
        if (item.hsaCents > 0) parentCheckParts.push(`HSA ${formatCents(item.hsaCents)} excl.`);

        const catExpandKey = `cat:${item.catId}`;
        const hasExpandableCatRcpts = item.entries.length > 0;
        const isCatExpanded = hasExpandableCatRcpts && (expandedDiagKeys.has(catExpandKey) || (qLower && catEntriesMatchSearch));
        const catNameHtml = hasExpandableCatRcpts
          ? `<button type="button" class="diag-expand-btn" data-diag-toggle-key="${escapeHtml(catExpandKey)}"><span class="diag-caret">${isCatExpanded ? '▾' : '▸'}</span><span>${escapeHtml(item.name)} <span class="muted" style="font-weight:500;">(${item.entries.length})</span></span></button>`
          : escapeHtml(item.name);

        rowsHtml.push(`
          <tr class="diag-parent-row${isMismatchParent ? ' diag-mismatch-row' : ''}${hasExpandableCatRcpts ? ' diag-expandable' : ''}"${hasExpandableCatRcpts ? ` data-diag-row-key="${escapeHtml(catExpandKey)}"` : ''}>
            <td>${catNameHtml}</td>
            <td class="diag-num">${formatCents(item.amountCents)}</td>
          </tr>`);

        if (isCatExpanded) {
          rowsHtml.push(buildDiagReceiptRowsHtml(item.entries, true));
        }

        // TSV always reflects full unfiltered dataset for accurate Excel reconciliation
        tsvLines.push([
          sectionKey,
          item.group,
          item.name,
          '',
          item.typeLabel,
          fmtTsvAmt(item.budgetCents),
          item.subCount > 0 ? '' : fmtTsvAmt(item.amountCents),
          item.subCount > 0 ? fmtTsvAmt(item.amountCents) : '',
          parentCheckParts.join(' | ')
        ].join('\t'));

        for (const sub of filteredSubs) {
          const isSubMismatch = sub.entryIssues.length > 0 || sub.isDupSub;
          const subCheckParts = [];
          if (sub.entryIssues.length > 0) subCheckParts.push(formatDiagCheckText(sub.entryIssues, ''));
          else if (!sub.hasAny) subCheckParts.push('No entry');
          else subCheckParts.push('✓');
          if (sub.isDupSub) subCheckParts.push('Duplicate name');
          if (sub.isNegNet) subCheckParts.push('Net credit');
          if (sub.refundCount > 0) subCheckParts.push(`${sub.refundCount} refund`);
          if (sub.hsaCents > 0) subCheckParts.push(`HSA ${formatCents(sub.hsaCents)} excl.`);

          const subExpandKey = `sub:${item.catId}:${sub.id}`;
          const subEntMatchSearch = sub.entries.some((e) => matchesDiagSearch(qLower, [e.label, e.note, e.cardName]));
          const hasExpandableSubRcpts = sub.entries.length > 0;
          const isSubExpanded = hasExpandableSubRcpts && (expandedDiagKeys.has(subExpandKey) || (qLower && subEntMatchSearch));
          const subNameHtml = hasExpandableSubRcpts
            ? `<button type="button" class="diag-expand-btn" data-diag-toggle-key="${escapeHtml(subExpandKey)}"><span class="diag-caret">${isSubExpanded ? '▾' : '▸'}</span><span>↳ ${escapeHtml(sub.name)} <span class="muted">(${sub.entries.length})</span></span></button>`
            : `↳ ${escapeHtml(sub.name)}`;

          rowsHtml.push(`
            <tr class="diag-sub-row${isSubMismatch ? ' diag-mismatch-row' : ''}${hasExpandableSubRcpts ? ' diag-expandable' : ''}"${hasExpandableSubRcpts ? ` data-diag-row-key="${escapeHtml(subExpandKey)}"` : ''}>
              <td class="diag-indent">${subNameHtml}</td>
              <td class="diag-num">${formatCents(sub.amountCents)}</td>
            </tr>`);

          if (isSubExpanded) {
            rowsHtml.push(buildDiagReceiptRowsHtml(sub.entries, true));
          }
        }
      }

      // Emit ALL sub-items into TSV regardless of UI filters
      for (const item of items) {
        if (item.subRows.length === 0) continue;
        for (const sub of item.subRows) {
          const sParts = [];
          if (sub.entryIssues.length > 0) sParts.push(formatDiagCheckText(sub.entryIssues, ''));
          else if (!sub.hasAny) sParts.push('No entry');
          else sParts.push('✓');
          if (sub.isDupSub) sParts.push('Duplicate name');
          if (sub.refundCount > 0) sParts.push(`${sub.refundCount} refund`);
          if (sub.hsaCents > 0) sParts.push(`HSA ${formatCents(sub.hsaCents)} excl.`);
          tsvLines.push([
            sectionKey,
            item.group,
            item.name,
            sub.name,
            'Sub-Item',
            '',
            fmtTsvAmt(sub.amountCents),
            '',
            sParts.join(' | ')
          ].join('\t'));
        }
      }

      if (shownCount === 0) {
        rowsHtml.push(`<tr class="diag-sub-row"><td colspan="2" style="font-style:italic;">No matching rows in this section.</td></tr>`);
      }

      rowsHtml.push(`
        <tr class="diag-subtotal-row">
          <td>${escapeHtml(subtotalLabel)}</td>
          <td class="diag-num">${formatCents(parentSumCents)}</td>
        </tr>`);
    };

    emitSection('Regular Budget Categories', snap.regularItems, `Subtotal: Regular Budget Categories (${snap.regularCount})`, snap.regParentSumCents, snap.regLeafSumCents, snap.regBudgetSumCents, 'Regular');
    emitSection('Prior-Year Reserve Categories', snap.reserveItems, `Subtotal: Prior-Year Reserve Categories (${snap.reserveCount})`, snap.resParentSumCents, snap.resLeafSumCents, snap.resLimitSumCents, 'Reserve');
    emitSection('Loans / 0% Financing', snap.loanItems, `Subtotal: Loans / 0% Financing (${snap.loanCount})`, snap.loanParentSumCents, snap.loanParentSumCents, snap.loanAnnualSumCents, 'Loan');

    if (rowsHtml.length === 0) {
      rowsHtml.push('<tr><td colspan="2" class="muted" style="text-align:center; padding:16px;">No categories found for this fiscal year.</td></tr>');
    }

    const tbody = $('diagTableBody');
    if (tbody) tbody.innerHTML = rowsHtml.join('');

    // Bottom Totals & Budget-Tab Tie-Out Box
    const yearObj = ensureYearObj(diagSelectedYear);
    const budgetTotals = getYearBudgetTotals(yearObj, diagScope === 'year' ? '12' : diagSelectedMonth);
    const regAndResCents = snap.regParentSumCents + snap.resParentSumCents;
    const grandAllCents = regAndResCents + snap.loanParentSumCents;
    const allLeafSumCents = snap.regLeafSumCents + snap.resLeafSumCents + snap.loanParentSumCents;

    const regLeafBadge = snap.regParentSumCents === snap.regLeafSumCents
      ? `<span class="v-pill v-good" style="padding:1px 7px; font-size:10.5px;">✓ Leaf sum ok</span>`
      : `<span class="v-pill v-bad" style="padding:1px 7px; font-size:10.5px;">⚠️ Leaf: ${formatCents(snap.regLeafSumCents)}</span>`;

    let tieOutHtml = '';
    if (diagScope === 'month') {
      const rolledVal = budgetTotals.directCategoryMonthSpentCents;
      const diff = snap.regParentSumCents - rolledVal;
      tieOutHtml = `<div class="diag-total-row is-ref"><span>📋 Budget Tab "All Categories Rolled Up": ${formatCents(rolledVal)}</span><span>${diff === 0 ? '<span class="text-good" style="font-weight:700;">✓ $0.00 diff</span>' : `<span class="text-bad" style="font-weight:700;">⚠️ Diff ${formatCents(diff, true)}</span>`}</span></div>`;
    } else {
      const combinedYtdCheck = snap.regParentSumCents + snap.loanParentSumCents + snap.totalNextYearReserveCents;
      const ytdTileVal = diagScope === 'year' ? budgetTotals.totalYearSpentCents : budgetTotals.ytdSpentCents;
      const diff = combinedYtdCheck - ytdTileVal;
      tieOutHtml = `<div class="diag-total-row is-ref"><span>📋 Regular + Loans + Next-Yr Reserve (${formatCents(combinedYtdCheck)}) vs. Budget Tab "${diagScope === 'year' ? 'Full Yr' : 'Spent YTD'}" (${formatCents(ytdTileVal)})</span><span>${diff === 0 ? '<span class="text-good" style="font-weight:700;">✓ $0.00 diff</span>' : `<span class="text-bad" style="font-weight:700;">⚠️ Diff ${formatCents(diff, true)}</span>`}</span></div>`;
    }

    const bufAvailDiag = Math.max(0, budgetTotals.unassignedBufferLeftCents || 0);
    const poolLabel = budgetTotals.hasPriorPoolOverride
      ? `Override ${formatCents(budgetTotals.priorReserveTotalCents)} (categories: ${formatCents(budgetTotals.priorReserveCategoryStartCents)}, buffer: ${formatCents(bufAvailDiag)})`
      : `Categories ${formatCents(budgetTotals.priorReserveCategoryStartCents)}${bufAvailDiag > 0 ? ` + Buffer ${formatCents(bufAvailDiag)}` : ''}`;

    const refRowsHtml = [tieOutHtml];
    if (snap.totalNextYearReserveCents > 0) {
      refRowsHtml.push(`<div class="diag-total-row is-ref"><span>🌱 Next-Year Reserve Set-Aside (outside direct category sum)</span><span>${formatCents(snap.totalNextYearReserveCents)}</span></div>`);
      tsvLines.push(['Reference', '', 'Next-Year Reserve Set-Aside', '', 'Set-Aside', '', '', fmtTsvAmt(snap.totalNextYearReserveCents), 'Not in direct category sum'].join('\t'));
    }
    if (snap.totalHsaCents > 0) {
      refRowsHtml.push(`<div class="diag-total-row is-ref"><span>🏥 HSA Receipts (separate HSA bucket — excluded above)</span><span>${formatCents(snap.totalHsaCents)}</span></div>`);
      tsvLines.push(['Reference', '', 'HSA Receipts', '', 'HSA', '', '', fmtTsvAmt(snap.totalHsaCents), 'Excluded from budget totals'].join('\t'));
    }
    refRowsHtml.push(`<div class="diag-total-row is-ref"><span>💵 Income: Base ${formatCents(budgetTotals.baseIncomeCents)} • Extra ${formatCents(budgetTotals.extraIncomeCents)} (Manual ${formatCents(snap.extraManualCents)}, IRA ${formatCents(snap.extraIraCents)}, Savings ${formatCents(snap.extraSavCoverCents)})</span><span>Pool: ${escapeHtml(poolLabel)}</span></div>`);

    tsvLines.push(['Total', '', 'Regular Budget Categories', '', '', fmtTsvAmt(snap.regBudgetSumCents), fmtTsvAmt(snap.regLeafSumCents), fmtTsvAmt(snap.regParentSumCents), 'Matches All Categories Rolled Up'].join('\t'));
    tsvLines.push(['Total', '', 'Regular + Prior-Year Reserve', '', '', '', fmtTsvAmt(snap.regLeafSumCents + snap.resLeafSumCents), fmtTsvAmt(regAndResCents), ''].join('\t'));
    tsvLines.push(['Total', '', 'Grand Total (Regular + Reserve + Loans)', '', '', '', fmtTsvAmt(allLeafSumCents), fmtTsvAmt(grandAllCents), ''].join('\t'));

    lastDiagTsvText = tsvLines.join('\n');

    const totalsEl = $('diagTotalsSummary');
    if (totalsEl) {
      totalsEl.innerHTML = `
        <div class="diag-totals-meta">
          <span>Scope: ${escapeHtml(scopeTitle)}</span>
          <span>${snap.regularCount} regular • ${snap.reserveCount} reserve • ${snap.loanCount} loans • ${snap.subItemCount} sub-items</span>
        </div>
        <div class="diag-total-row is-primary">
          <span>Regular Categories Total <span class="diag-total-sub">(matches All Categories Rolled Up)</span> ${regLeafBadge}</span>
          <span>${formatCents(snap.regParentSumCents)}</span>
        </div>
        <div class="diag-total-row">
          <span>+ Prior-Year Reserve Categories</span>
          <span>${formatCents(snap.resParentSumCents)}</span>
        </div>
        <div class="diag-total-row">
          <span>= Regular + Reserve Total</span>
          <strong>${formatCents(regAndResCents)}</strong>
        </div>
        <div class="diag-total-row">
          <span>+ Loans / 0% Financing Payments</span>
          <span>${formatCents(snap.loanParentSumCents)}</span>
        </div>
        <div class="diag-total-row is-grand">
          <span>Grand Total (All Categories + Reserve + Loans)</span>
          <span>${formatCents(grandAllCents)}</span>
        </div>
        ${refRowsHtml.join('')}`;
    }
  }

  function updateSecurityUI() {
    const bioEnrolled = CryptoStorage.hasBiometricEnrolled();
    $('vaultStatusBadge').textContent = bioEnrolled
      ? 'AES-256-GCM + Biometric • Offline'
      : 'AES-256-GCM Encrypted • Offline';
    const verEl = $('appVersionDisplay');
    if (verEl) verEl.textContent = `v${APP_VERSION}`;
    const hdrVerEl = $('headerAppVersion');
    if (hdrVerEl) hdrVerEl.textContent = `v${APP_VERSION}`;
    const thrInp = $('settingsOverviewThresholdInput');
    if (thrInp && document.activeElement !== thrInp) {
      const thrCents = getOverviewAlertThresholdCents();
      thrInp.value = (thrCents % 100 === 0) ? String(thrCents / 100) : (thrCents / 100).toFixed(2);
    }
    const bidEl = $('appBuildIdDisplay');
    if (bidEl) bidEl.textContent = APP_VERSION;
    $('btnEnableBio').style.display = bioEnrolled ? 'none' : 'inline-flex';
    $('btnDisableBio').style.display = bioEnrolled ? 'inline-flex' : 'none';
    $('bioStatusText').textContent = bioEnrolled
      ? 'Active: Your device\'s Fingerprint / Face ID sensor is enrolled for one-touch unlock (keeping 1Password untouched for your other accounts). Your Master Password remains active as your recovery fallback.'
      : "Enroll your phone or iPad's built-in Fingerprint / Face ID sensor for one-touch unlock while keeping 1Password or other password managers untouched for your other accounts. Your Master Password always remains your fallback recovery key.";
  }

  // ---- Income & Additional Income Rendering (Settings + Quick Modal + Budget Strip) ----
  function buildIncomeSourcesHtml(incSources) {
    if (incSources.length === 0) {
      return '<div class="empty-state" style="padding:12px 8px;">No annual income sources added yet. Tap <strong>+ Add Income Source</strong> to add your income sources.</div>';
    }
    return incSources
      .map(
        (inc) => `
        <div class="income-item-row">
          <div class="income-item-info">
            <div class="income-item-name">${escapeHtml(inc.name)}</div>
            <div class="income-item-meta num">${formatCents(inc.annualAmountCents)} / year (${formatCents(Math.round((inc.annualAmountCents || 0) / 12))} / mo)</div>
          </div>
          <div class="income-item-actions">
            <button type="button" class="icon-btn-sm" data-edit-inc="${inc.id}" title="Edit income source">✏</button>
            <button type="button" class="icon-btn-sm danger" data-del-inc="${inc.id}" title="Delete income source">🗑</button>
          </div>
        </div>`
      )
      .join('');
  }

  function buildExtraIncomeHtml(extraInc) {
    if (extraInc.length === 0) {
      return '<div class="empty-state" style="padding:12px 8px;">No additional income recorded for this year. Tap <strong>+ Add Extra Income</strong> whenever extra funds come in.</div>';
    }
    return extraInc
      .map((ext) => {
        const mIdx = MONTHS.indexOf(ext.month || '01');
        const mLabel = mIdx >= 0 ? MONTH_SHORT[mIdx] : '';
        return `
          <div class="income-item-row">
            <div class="income-item-info">
              <div class="income-item-name">
                <span>${escapeHtml(ext.name)}</span>
                ${mLabel ? `<span class="badge-mini">${mLabel}</span>` : ''}
                <span class="v-pill v-good num" style="padding:2px 7px;">+${formatCents(ext.amountCents)}</span>
              </div>
              ${ext.note ? `<div class="income-item-meta">${escapeHtml(ext.note)}</div>` : ''}
            </div>
            <div class="income-item-actions">
              <button type="button" class="icon-btn-sm" data-edit-ext="${ext.id}" title="Edit extra income">✏</button>
              <button type="button" class="icon-btn-sm danger" data-del-ext="${ext.id}" title="Delete extra income">🗑</button>
            </div>
          </div>`;
      })
      .join('');
  }

  function renderIncomePanels() {
    const yearObj = ensureYearObj(activeYear);
    const totals = getYearBudgetTotals(yearObj, activeMonth);

    const allocText = totals.hasIncomeBudget
      ? `Category allocations: ${formatCents(totals.allocatedCatsCents)} • ${
          totals.unallocatedCents >= 0
            ? `Unallocated buffer: ${formatCents(totals.unallocatedCents)}`
            : `Over-allocated by ${formatCents(Math.abs(totals.unallocatedCents))}`
        }`
      : `Currently using category allocations (${formatCents(totals.allocatedCatsCents)}) until you add an income source.`;

    // Update Quick Income Manager Modal
    $('modalIncomeMgrTitle').textContent = `💵 ${activeYear} Income & Additional Income`;
    $('modalBaseIncomeTotal').textContent = formatCents(totals.baseIncomeCents);
    $('modalExtraIncomeTotal').textContent = `+${formatCents(totals.extraIncomeCents)}`;
    $('modalCombinedBudgetTotal').textContent = formatCents(totals.totalIncomeBudgetCents);
    $('modalAllocationStatus').textContent = allocText;
    $('modalIncomeSourcesList').innerHTML = buildIncomeSourcesHtml(totals.incSources);
    $('modalExtraIncomeList').innerHTML = buildExtraIncomeHtml(totals.extraInc);
  }

  function openIncomeSourceModal(editId = '') {
    const yearObj = ensureYearObj(activeYear);
    if (editId) {
      const inc = yearObj.incomeSources.find((i) => i.id === editId);
      if (!inc) return;
      $('modalIncSrcTitle').textContent = 'Edit Annual Income Source';
      $('incEditId').value = inc.id;
      $('incNameInput').value = inc.name;
      $('incAmountInput').value = ((inc.annualAmountCents || 0) / 100).toFixed(2);
      $('btnDeleteIncomeSource').style.display = 'inline-flex';
    } else {
      $('modalIncSrcTitle').textContent = `Add Annual Income Source (${activeYear})`;
      $('incEditId').value = '';
      $('incNameInput').value = '';
      $('incAmountInput').value = '';
      $('btnDeleteIncomeSource').style.display = 'none';
    }
    $('modalIncomeSource').classList.add('open');
    setTimeout(() => $('incNameInput').focus(), 60);
  }

  function openExtraIncomeModal(editId = '') {
    const yearObj = ensureYearObj(activeYear);
    const selMonth = $('extMonthInput');
    selMonth.innerHTML = MONTHS.map(
      (m, i) => `<option value="${m}">${MONTH_NAMES[i]}</option>`
    ).join('');

    if (editId) {
      const ext = yearObj.extraIncome.find((x) => x.id === editId);
      if (!ext) return;
      $('modalExtraIncTitle').textContent = 'Edit Additional Income';
      $('extEditId').value = ext.id;
      $('extNameInput').value = ext.name;
      $('extAmountInput').value = ((ext.amountCents || 0) / 100).toFixed(2);
      selMonth.value = ext.month || activeMonth;
      $('extNoteInput').value = ext.note || '';
      $('btnSaveExtraIncome').textContent = 'Save Changes';
      $('btnDeleteExtraIncome').style.display = 'inline-flex';
    } else {
      $('modalExtraIncTitle').textContent = `Add Additional Income (${activeYear})`;
      $('extEditId').value = '';
      $('extNameInput').value = '';
      $('extAmountInput').value = '';
      selMonth.value = activeMonth;
      $('extNoteInput').value = '';
      $('btnSaveExtraIncome').textContent = '+ Add to Budget';
      $('btnDeleteExtraIncome').style.display = 'none';
    }
    $('modalExtraIncome').classList.add('open');
    setTimeout(() => $('extNameInput').focus(), 60);
  }

  // ---- Rendering: Fiscal Bar & Budget View ----
  function renderYearAndMonthSelectors() {
    const years = Object.keys(state.years || {}).sort();
    if (!years.includes(activeYear)) {
      activeYear = years[years.length - 1] || String(new Date().getFullYear());
      ensureYearObj(activeYear);
    }
    const selY = $('selectYear');
    selY.innerHTML = Object.keys(state.years)
      .sort()
      .map((y) => `<option value="${escapeHtml(y)}"${y === activeYear ? ' selected' : ''}>${escapeHtml(y)}</option>`)
      .join('');

    const monthOptsHtml = MONTHS.map(
      (m, i) => `<option value="${m}"${m === activeMonth ? ' selected' : ''}>${MONTH_NAMES[i]}</option>`
    ).join('');
    $('selectMonth').innerHTML = monthOptsHtml;
    const selMCats = $('selectMonthCategoriesPage');
    if (selMCats) selMCats.innerHTML = monthOptsHtml;

    const delSel = $('deleteYearSelect');
    const delBtn = $('btnDeleteYear');
    const delHint = $('deleteYearHint');
    if (delSel) {
      const prevDelVal = delSel.value;
      const selectedDelYr = years.includes(prevDelVal) ? prevDelVal : activeYear;
      delSel.innerHTML = years
        .map((y) => `<option value="${escapeHtml(y)}"${y === selectedDelYr ? ' selected' : ''}>${escapeHtml(y)}</option>`)
        .join('');
      const onlyOneYear = years.length <= 1;
      delSel.disabled = onlyOneYear;
      if (delBtn) delBtn.disabled = onlyOneYear;
      if (delHint) {
        delHint.textContent = onlyOneYear
          ? 'Only one fiscal year exists — deletion is disabled so you cannot erase your last remaining year.'
          : 'Permanently removes only the selected fiscal year (categories, receipts, reserves, savings & loans). Other years stay untouched.';
      }
    }
  }

  function updateFiscalReviewBar() {
    const curYrNum = parseInt(activeYear, 10) || new Date().getFullYear();
    const prevYr = String(curYrNum - 1);
    const nextYr = String(curYrNum + 1);
    const prevObj = state.years && state.years[prevYr];
    const hintEl = $('fiscalReviewHint');
    const btnEl = $('btnOpenYearAnalysis');
    const btnPlanNext = $('btnPlanNextYear');

    if (prevObj && Array.isArray(prevObj.categories) && prevObj.categories.length > 0) {
      const prevTotals = getYearBudgetTotals(prevObj, '12');
      const diff = prevTotals.remainingBudgetCents;
      if (Math.round(diff / 100) > 0) {
        hintEl.innerHTML = `<strong>${escapeHtml(prevYr)} Full Year:</strong> <span class="text-good num">Under budget by ${formatWholeDollars(diff)}</span>`;
      } else if (Math.round(diff / 100) < 0) {
        hintEl.innerHTML = `<strong>${escapeHtml(prevYr)} Full Year:</strong> <span class="text-bad num">Over budget by ${formatWholeDollars(Math.abs(diff))}</span>`;
      } else {
        hintEl.innerHTML = `<strong>${escapeHtml(prevYr)} Full Year:</strong> On budget (${formatWholeDollars(prevTotals.effectiveAnnualBudgetCents)})`;
      }
      btnEl.textContent = `📊 Analyze ${prevYr} & Adjust ${activeYear}`;
      btnEl.dataset.sourceYear = prevYr;
      btnEl.dataset.targetYear = activeYear;
      if (btnPlanNext) {
        btnPlanNext.style.display = 'inline-flex';
        btnPlanNext.textContent = `📅 Plan ${nextYr}`;
        btnPlanNext.dataset.sourceYear = activeYear;
        btnPlanNext.dataset.targetYear = nextYr;
      }
    } else {
      hintEl.textContent = `Analyze full-year ${activeYear} totals & adjust budgets for ${nextYr}`;
      btnEl.textContent = `📊 Review ${activeYear} & Plan ${nextYr}`;
      btnEl.dataset.sourceYear = activeYear;
      btnEl.dataset.targetYear = nextYr;
      if (btnPlanNext) {
        btnPlanNext.style.display = 'none';
      }
    }
  }


  // ---- Main Page Monthly Summaries, Annual-First Drilldown & Full-Year Trajectory Chart ----
  function getOverBudgetCategoriesForMonth(yearObj, monthKey) {
    const cats = (yearObj.categories || []).filter((c) => !isLoanCategory(c));
    const alertList = [];
    for (const cat of cats) {
      const met = computeCategoryMetrics(cat, monthKey);
      if (met.isAnnualOver) {
        alertList.push({
          cat,
          met,
          isAnnualOver: true,
          overCents: met.uncoveredCents
        });
      } else if (met.isMonthAbovePace) {
        alertList.push({
          cat,
          met,
          isAnnualOver: false,
          overCents: Math.abs(met.rollForwardVariance)
        });
      }
    }
    alertList.sort((a, b) => (Number(b.isAnnualOver) - Number(a.isAnnualOver)) || (b.overCents - a.overCents));
    return alertList;
  }

  function getUnpaidScheduledLoansForMonth(yearObj, yearStr, monthKey) {
    const loanCats = (yearObj.categories || []).filter((c) => isLoanCategory(c));
    const dueList = [];
    for (const cat of loanCats) {
      const fin = computeFinancePlanStatus(cat.financePlan, yearStr, monthKey);
      if (!fin || fin.isBeforeStart || fin.isCompletedAfterEnd) continue;
      if (!fin.currentRow || !fin.currentRow.paymentCents || fin.currentRow.paymentCents <= 0) continue;
      const paidVal = cat.monthlyActualsCents ? cat.monthlyActualsCents[monthKey] : null;
      if (paidVal !== null && paidVal !== undefined && paidVal > 0) continue;
      dueList.push({
        cat,
        fin,
        paymentCents: fin.currentRow.paymentCents,
        installmentNum: fin.currentRow.installmentNum,
        termMonths: fin.termMonths
      });
    }
    return dueList;
  }

  function renderMonthOverDrilldown(yearObj, monthKey) {
    const panel = $('monthOverDrilldown');
    if (!inspectedOverMonth || inspectedOverMonth !== monthKey) {
      panel.style.display = 'none';
      return;
    }
    const mIdx = MONTHS.indexOf(monthKey);
    const mLabel = MONTH_NAMES[mIdx] || monthKey;
    const alertList = getOverBudgetCategoriesForMonth(yearObj, monthKey);
    const unpaidLoans = getUnpaidScheduledLoansForMonth(yearObj, activeYear, monthKey);
    const totals = getYearBudgetTotals(yearObj, monthKey);
    const moTarget = Math.round(totals.effectiveAnnualBudgetCents / 12);
    const moSpent = totals.directCategoryMonthSpentCents;

    panel.style.display = 'block';
    const hasHardOver = alertList.some((x) => x.isAnnualOver);
    panel.style.borderColor = hasHardOver
      ? 'rgba(220, 38, 38, 0.45)'
      : alertList.length > 0
        ? 'rgba(217, 119, 6, 0.45)'
        : 'rgba(13, 148, 136, 0.45)';

    const totalItemsCount = alertList.length + unpaidLoans.length;
    $('overDrilldownTitle').textContent = unpaidLoans.length > 0 && alertList.length === 0
      ? `${mLabel} ${activeYear} — Scheduled Loan Payments Due (${unpaidLoans.length})`
      : `${mLabel} ${activeYear} — Month Details (${totalItemsCount})`;
    $('overDrilldownSub').textContent = `Month Spent: ${formatCents(moSpent)} vs. Monthly Avg: ${formatCents(moTarget)} • Annual Remaining: ${formatCents(totals.remainingBudgetCents)}`;

    if (alertList.length === 0 && unpaidLoans.length === 0) {
      $('overDrilldownList').innerHTML = `<div class="muted" style="font-size:12.5px; padding:4px 0;">All categories are within pace and annual budget in ${escapeHtml(mLabel)}.</div>`;
      return;
    }

    const loanRowsHtml = unpaidLoans
      .map(({ cat, paymentCents, installmentNum, termMonths }) => `
        <div class="over-drilldown-row num">
          <div>
            <strong>💳 ${escapeHtml(cat.name)}</strong>
            <div class="muted" style="font-size:11px;">Scheduled payment (Mo ${installmentNum} of ${termMonths}) • Due: ${formatCents(paymentCents)}</div>
          </div>
          <button type="button" class="btn btn-outline btn-sm" data-jump-to-loans="1">💳 Open Loans</button>
        </div>`)
      .join('');

    const catRowsHtml = alertList
      .map(({ cat, met, isAnnualOver, overCents }) => `
        <div class="over-drilldown-row num">
          <div>
            <strong>${escapeHtml(cat.name)}</strong>
            <div class="muted" style="font-size:11px;">${MONTH_SHORT[mIdx]}: ${formatCents(met.monthActual)} • Jan–${MONTH_SHORT[mIdx]} Spent: ${formatCents(met.ytdActual)} of ${formatCents(met.annual)}</div>
          </div>
          ${isAnnualOver
            ? `<span class="v-pill v-bad">+${formatCents(overCents)} over yr</span>`
            : `<span class="v-pill v-warn">+${formatCents(overCents)} vs pace (${formatCents(met.remainingAnnual)} yr left)</span>`}
        </div>`)
      .join('');

    $('overDrilldownList').innerHTML = loanRowsHtml + catRowsHtml;
  }

  function drawMainTrajectoryChart(canvas, monthlyActuals, monthlyTarget, totalAnnual, selectedMonthKey, textCol, gridCol) {
    const { ctx, w, h } = setupHiDPICanvas(canvas);
    ctx.clearRect(0, 0, w, h);

    const padL = 48, padR = 14, padT = 16, padB = 28;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const cumActuals = [];
    const cumTargets = [];
    let runAct = 0;
    for (let i = 0; i < 12; i++) {
      runAct += (monthlyActuals[i] || 0);
      cumActuals.push(runAct);
      const targetAtMonth = (i === 11)
        ? totalAnnual
        : Math.round((totalAnnual * (i + 1)) / 12);
      cumTargets.push(targetAtMonth);
    }

    const maxVal = Math.max(totalAnnual * 1.05, ...cumActuals, ...cumTargets, monthlyTarget * 1.2, 10000);

    ctx.strokeStyle = gridCol;
    ctx.fillStyle = textCol;
    ctx.font = '11px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.lineWidth = 1;

    for (let i = 0; i <= 4; i++) {
      const val = (maxVal * i) / 4;
      const y = padT + plotH - (val / maxVal) * plotH;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillText(formatCompact(val), padL - 6, y + 4);
    }

    const xFor = (idx) => padL + (idx / 11) * plotW;
    const yFor = (val) => padT + plotH - (val / maxVal) * plotH;

    // Budget trajectory line
    ctx.beginPath();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    for (let i = 0; i < 12; i++) {
      const x = xFor(i);
      const y = yFor(cumTargets[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Actual spending trajectory: Green (<= YTD pace), Amber (> YTD pace but <= annual budget), Red (> annual budget)
    for (let i = 0; i < 12; i++) {
      const x = xFor(i);
      const y = yFor(cumActuals[i]);
      const isOverAnnual = totalAnnual > 0 && cumActuals[i] > totalAnnual;
      const isAbovePace = cumActuals[i] > cumTargets[i];
      const segColor = isOverAnnual ? '#dc2626' : isAbovePace ? '#eab308' : '#059669';

      if (i > 0) {
        const prevX = xFor(i - 1);
        const prevY = yFor(cumActuals[i - 1]);
        ctx.beginPath();
        ctx.strokeStyle = segColor;
        ctx.lineWidth = 2.5;
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(x, y);
        ctx.stroke();
      }

      const isSel = MONTHS[i] === selectedMonthKey;
      ctx.beginPath();
      ctx.fillStyle = segColor;
      ctx.arc(x, y, isSel ? 5.5 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (isSel) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      ctx.fillStyle = isSel ? (document.documentElement.getAttribute('data-theme') === 'dark' ? '#f1f5f9' : '#0f172a') : textCol;
      ctx.font = isSel ? 'bold 11px -apple-system, BlinkMacSystemFont, sans-serif' : '11px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(MONTH_SHORT[i], x, h - 8);
    }
  }

  function renderMainPageMonthSummaries(yearObj, totals) {
    const mIdx = MONTHS.indexOf(activeMonth);
    const mLabel = MONTH_NAMES[mIdx] || activeMonth;
    const totalAnnual = totals.effectiveAnnualBudgetCents;
    const monthlyTarget = Math.round(totalAnnual / 12);

    // 1. Active Month Summary (Calmer v61/v62 Color Logic: Red strictly when combined spending exceeds total annual budget)
    const activeAlertList = getOverBudgetCategoriesForMonth(yearObj, activeMonth);
    const annualOverCats = activeAlertList.filter((x) => x.isAnnualOver);
    const paceSpikeCats = activeAlertList.filter((x) => !x.isAnnualOver);
    const activeSpent = totals.directCategoryMonthSpentCents;
    const activeDiff = monthlyTarget - activeSpent;
    const isOverallAnnualOver = totals.remainingBudgetCents < 0;
    const isSoftWarn = !isOverallAnnualOver && activeSpent > monthlyTarget;

    // 1A. Full-Year All-Categories Overview on Main Budget Tab (v91: no active-month highlight; shows all full-year issues)
    const fullYearTotals = getYearBudgetTotals(yearObj, '12');
    const invData = computeMonthlyInvestmentAvailability(yearObj);
    const nonLoanCats = (yearObj.categories || []).filter((c) => !isLoanCategory(c));
    const overviewThresholdCents = getOverviewAlertThresholdCents();
    const fullYearIssues = [];
    let totalIssueOverCents = 0;

    for (const cat of nonLoanCats) {
      const met12 = computeCategoryMetrics(cat, '12');
      if (met12.isAnnualOver && met12.uncoveredCents > overviewThresholdCents) {
        totalIssueOverCents += met12.uncoveredCents;
        fullYearIssues.push({
          kind: met12.usePriorReserve ? 'reserve-over' : 'cat-over',
          isHard: true,
          cat,
          monthKey: activeMonth,
          overCents: met12.uncoveredCents,
          label: `${cat.name}: +${formatCents(met12.uncoveredCents)} ${met12.usePriorReserve ? 'over reserve' : 'over yr'}`
        });
      }
      // Check overdue unpaid scheduled items across all 12 months
      const overdueMonths = [];
      for (let mi = 0; mi < MONTHS.length; mi++) {
        const mk = MONTHS[mi];
        const mShort = MONTH_SHORT[mi];
        let hasOverdueInMo = false;
        const subs = Array.isArray(cat.subItems) ? cat.subItems : [];
        if (subs.length > 0) {
          for (const sub of subs) {
            const paidVal = sub.monthlyActualsCents ? sub.monthlyActualsCents[mk] : null;
            const dueVal = sub.monthlyDueCents ? sub.monthlyDueCents[mk] : (sub.defaultDueCents || null);
            if (isBillOverdue({
              paymentMethod: sub.paymentMethod || cat.paymentMethod,
              frequency: sub.frequency || cat.frequency,
              billMonth: sub.billMonth || cat.billMonth,
              dueDay: sub.dueDay || cat.dueDay,
              dueCents: dueVal,
              paidCents: paidVal
            }, activeYear, mk)) {
              hasOverdueInMo = true;
              break;
            }
          }
        } else {
          const paidVal = cat.monthlyActualsCents ? cat.monthlyActualsCents[mk] : null;
          const dueVal = cat.monthlyDueCents ? cat.monthlyDueCents[mk] : (cat.defaultDueCents || null);
          if (isBillOverdue({
            paymentMethod: cat.paymentMethod,
            frequency: cat.frequency,
            billMonth: cat.billMonth,
            dueDay: cat.dueDay,
            dueCents: dueVal,
            paidCents: paidVal
          }, activeYear, mk)) {
            hasOverdueInMo = true;
          }
        }
        if (hasOverdueInMo) overdueMonths.push({ mk, mShort });
      }
      if (overdueMonths.length > 0) {
        const moTag = overdueMonths.length === 1
          ? overdueMonths[0].mShort
          : `${overdueMonths[0].mShort}–${overdueMonths[overdueMonths.length - 1].mShort} (${overdueMonths.length} mo)`;
        fullYearIssues.push({
          kind: 'overdue',
          isHard: false,
          cat,
          monthKey: overdueMonths[0].mk,
          overCents: 0,
          label: `${cat.name}: overdue unpaid (${moTag})`
        });
      }
      const bpUnschedMonths = [];
      const bpSubs = getCategorySubItems(cat);
      for (let i = 0; i < 12; i++) {
        const mk = MONTHS[i];
        const mShort = MONTH_SHORT[i];
        let hasBpWarnInMo = false;
        if (bpSubs.length > 0) {
          for (const s of bpSubs) {
            if (isBillPayerWarningActive(s, activeYear, mk, true, true)) {
              hasBpWarnInMo = true;
              break;
            }
          }
        } else if (isBillPayerWarningActive(cat, activeYear, mk, false, true)) {
          hasBpWarnInMo = true;
        }
        if (hasBpWarnInMo) bpUnschedMonths.push({ mk, mShort });
      }
      if (bpUnschedMonths.length > 0) {
        const moTag = bpUnschedMonths.length === 1
          ? bpUnschedMonths[0].mShort
          : `${bpUnschedMonths[0].mShort}–${bpUnschedMonths[bpUnschedMonths.length - 1].mShort} (${bpUnschedMonths.length} mo)`;
        fullYearIssues.push({
          kind: 'billpayer',
          isHard: false,
          cat,
          monthKey: bpUnschedMonths[0].mk,
          overCents: 0,
          label: `🏦 ${cat.name}: not set in Bill Payer (${moTag})`
        });
      }
    }
    fullYearIssues.sort((a, b) => (Number(b.isHard) - Number(a.isHard)) || (b.overCents - a.overCents));

    let ccYearUnpaidCents = 0;
    for (const mk of MONTHS) {
      const ccMo = getYearMonthCreditCardSummary(yearObj, mk);
      ccYearUnpaidCents += (ccMo.totalUnpaidCents || 0);
    }
    const hsaYear = getYearHsaSummary(yearObj, '12');

    const hardIssueCount = fullYearIssues.filter((x) => x.isHard).length;
    const isFullYearOverallOver = fullYearTotals.remainingBudgetCents < 0;
    const statusBox = $('mainMonthStatusBox');
    statusBox.className = `main-month-status-box ${isFullYearOverallOver ? 'is-over' : 'is-on-track'}`;

    let fyIcon = '✓';
    let fyPillCls = 'v-good';
    let fyBadgeText = 'All Categories On Track';
    if (isFullYearOverallOver) {
      fyIcon = '⚠️';
      fyPillCls = 'v-bad';
      fyBadgeText = `${fullYearIssues.length > 0 ? `${fullYearIssues.length} ${fullYearIssues.length === 1 ? 'Issue' : 'Issues'} • ` : ''}${formatCents(Math.abs(fullYearTotals.remainingBudgetCents))} Over Yr`;
    } else if (hardIssueCount > 0) {
      fyIcon = '📊';
      fyPillCls = 'v-warn';
      fyBadgeText = `Yr OK • ${fullYearIssues.length} ${fullYearIssues.length === 1 ? 'Note' : 'Notes'}`;
    } else if (fullYearIssues.length > 0) {
      const bpCnt = fullYearIssues.filter((x) => x.kind === 'billpayer').length;
      const ovCnt = fullYearIssues.filter((x) => x.kind === 'overdue').length;
      fyIcon = '📊';
      fyPillCls = 'v-warn';
      if (bpCnt > 0 && ovCnt > 0) {
        fyBadgeText = `Yr OK • ${ovCnt} Overdue • ${bpCnt} Bill Payer`;
      } else if (bpCnt > 0) {
        fyBadgeText = `Yr OK • ${bpCnt} Bill Payer Not Set`;
      } else {
        fyBadgeText = `Yr OK • ${fullYearIssues.length} Overdue`;
      }
    }

    $('mainMonthStatusTitle').innerHTML =
      `<span>${fyIcon} ${escapeHtml(activeYear)} All-Categories Overview</span>` +
      `<span class="v-pill ${fyPillCls} num">${escapeHtml(fyBadgeText)}</span>`;

    const fyNextYrResNote = fullYearTotals.nextYearReserveAnnualCents > 0
      ? ` • 🌱 Next-Yr Reserve: ${formatCents(fullYearTotals.nextYearReserveAnnualCents)}`
      : '';
    const fyLoanPaidNote = fullYearTotals.loanYtdSpentCents > 0
      ? ` • 💳 Loans Paid: ${formatCents(fullYearTotals.loanYtdSpentCents)}`
      : '';
    const fyResDrawNote = fullYearTotals.priorReserveFullYearDrawnCents > 0
      ? ` • 🏦 Reserve Drawn: ${formatCents(fullYearTotals.priorReserveFullYearDrawnCents)}`
      : '';
    const fyHsaNote = hsaYear.fullYearCents > 0
      ? ` • 🏥 HSA: ${formatCents(hsaYear.fullYearCents)}`
      : '';
    const fyCcNote = ccYearUnpaidCents > 0
      ? ` • 💳 Card Owed: ${formatCents(ccYearUnpaidCents)}`
      : '';
    const fyInvNote = ` • 💰 Available for Investment: <strong>${formatCents(invData.cumulativeAvailCents)}</strong>`;
    const fyRolledSummaryLine = `<div class="muted num" style="font-size:12px; width:100%;">Full-Year Totals (${escapeHtml(activeYear)}): <strong>${formatCents(fullYearTotals.totalYearSpentCents)}</strong> spent of <strong>${formatCents(fullYearTotals.effectiveAnnualBudgetCents)}</strong> annual budget (${fullYearTotals.remainingBudgetCents >= 0 ? `${formatCents(fullYearTotals.remainingBudgetCents)} left` : `${formatCents(Math.abs(fullYearTotals.remainingBudgetCents))} over`})${fyNextYrResNote}${fyLoanPaidNote}${fyResDrawNote}${fyHsaNote}${fyCcNote}${fyInvNote}</div>`;

    const inspectBtn = $('btnInspectMonthOver');
    const chipsEl = $('mainMonthOverChips');
    if (fullYearIssues.length > 0) {
      inspectBtn.style.display = 'inline-flex';
      inspectBtn.textContent = showMainMonthDetails
        ? '▲ Hide Details'
        : `▼ More Details (${fullYearIssues.length})`;
      if (showMainMonthDetails) {
        const fyChipsHtml = fullYearIssues
          .map((iss) => `<button type="button" class="over-cat-chip ${(isFullYearOverallOver && iss.isHard) ? '' : 'is-warn'} num" data-year-issue-cat-id="${escapeHtml(iss.cat.id)}" data-year-issue-month="${escapeHtml(iss.monthKey)}">${escapeHtml(iss.label)}</button>`)
          .join('');
        chipsEl.innerHTML = fyRolledSummaryLine + fyChipsHtml;
      } else {
        chipsEl.innerHTML = fyRolledSummaryLine;
      }
    } else {
      inspectBtn.style.display = 'none';
      chipsEl.innerHTML = fyRolledSummaryLine;
    }

    // 1B. Selected-Month Summary Banner on the All Categories Subpage (remains month-specific)
    const catsStatusBox = $('catsMonthStatusBox');
    if (catsStatusBox) {
      const catOverNote = annualOverCats.length > 0
        ? ` • ${annualOverCats.length} ${annualOverCats.length === 1 ? 'cat' : 'cats'} over`
        : '';

      let statusHeadline = 'Underspent';
      let statusPillCls = 'v-good';
      let statusBadgeText = `${formatCents(Math.max(0, activeDiff))} under mo target`;
      if (isOverallAnnualOver) {
        statusHeadline = 'Over Annual Budget';
        statusPillCls = 'v-bad';
        statusBadgeText = activeDiff < 0
          ? `+${formatCents(Math.abs(activeDiff))} over mo target`
          : `${formatCents(Math.abs(totals.remainingBudgetCents))} over yr`;
      } else if (activeDiff < 0) {
        statusHeadline = `Overspent for Month • Yr OK${catOverNote}`;
        statusPillCls = 'v-warn';
        statusBadgeText = `+${formatCents(Math.abs(activeDiff))} over mo target`;
      } else if (annualOverCats.length > 0) {
        statusHeadline = `Under Mo Target • Yr OK${catOverNote}`;
        statusPillCls = 'v-good';
        statusBadgeText = `${formatCents(activeDiff)} under mo target`;
      } else if (paceSpikeCats.length > 0) {
        statusHeadline = 'Underspent • Yr OK';
        statusPillCls = 'v-good';
        statusBadgeText = `${formatCents(activeDiff)} under mo target`;
      }

      catsStatusBox.className = `main-month-status-box ${isOverallAnnualOver ? 'is-over' : isSoftWarn ? 'is-warn' : 'is-on-track'}`;
      const catsTitleEl = $('catsMonthStatusTitle');
      if (catsTitleEl) {
        catsTitleEl.innerHTML =
          `<span>${isOverallAnnualOver ? '⚠️' : activeDiff < 0 ? '📊' : '✓'} ${escapeHtml(mLabel)} ${escapeHtml(activeYear)}: ${statusHeadline}</span>` +
          `<span class="v-pill ${statusPillCls} num">${escapeHtml(statusBadgeText)}</span>`;
      }

      const ccMain = getYearMonthCreditCardSummary(yearObj, activeMonth);
      const hsaMain = getYearHsaSummary(yearObj, activeMonth);
      const nextYrResNote = totals.nextYearReserveMonthCents > 0
        ? ` • 🌱 Next-Yr Reserve: ${formatCents(totals.nextYearReserveMonthCents)}/mo`
        : '';
      const loanPaidNote = totals.loanMonthSpentCents > 0
        ? ` • 💳 Loans Paid: ${formatCents(totals.loanMonthSpentCents)}`
        : '';
      const resDrawNote = totals.priorReserveMonthDrawnCents > 0
        ? ` • 🏦 Reserve Drawn: ${formatCents(totals.priorReserveMonthDrawnCents)}`
        : '';
      const hsaNote = hsaMain.monthCents > 0
        ? ` • 🏥 HSA: ${formatCents(hsaMain.monthCents)}`
        : '';
      const ccNote = ccMain.totalCount > 0
        ? ` • 💳 Card Owed: ${formatCents(ccMain.totalUnpaidCents)}`
        : '';
      const activeInv = invData.months[mIdx];
      const activeInvNote = (activeInv && activeInv.hasLoggedActivity)
        ? ` • 💰 Available for Investment: <strong>${formatCents(activeInv.moAvailCents)}</strong>`
        : ` • 💰 Available for Investment: $0.00 (no activity)`;
      const rolledSummaryLine = `<div class="muted num" style="font-size:12px; width:100%;">All Categories Rolled Up: <strong>${formatCents(activeSpent)}</strong> spent of <strong>${formatCents(monthlyTarget)}</strong> monthly target (${totals.remainingBudgetCents >= 0 ? `${formatCents(totals.remainingBudgetCents)} left for ${activeYear}` : `${formatCents(Math.abs(totals.remainingBudgetCents))} over ${activeYear}`})${nextYrResNote}${loanPaidNote}${resDrawNote}${hsaNote}${ccNote}${activeInvNote}</div>`;

      const activeBpWarnings = [];
      for (const cat of nonLoanCats) {
        const subs = getCategorySubItems(cat);
        if (subs.length > 0) {
          const warnSubs = subs.filter((s) => isBillPayerWarningActive(s, activeYear, activeMonth, true, false));
          if (warnSubs.length > 0) {
            activeBpWarnings.push({
              cat,
              label: warnSubs.length === 1
                ? `🏦 ${cat.name} (${warnSubs[0].name}): not set in Bill Payer`
                : `🏦 ${cat.name}: ${warnSubs.length} not set in Bill Payer`
            });
          }
        } else if (isBillPayerWarningActive(cat, activeYear, activeMonth, false, false)) {
          activeBpWarnings.push({
            cat,
            label: `🏦 ${cat.name}: not set in Bill Payer`
          });
        }
      }
      const bpChipsAlwaysHtml = activeBpWarnings
        .map((w) => `<button type="button" class="over-cat-chip is-warn num" data-year-issue-cat-id="${escapeHtml(w.cat.id)}" data-year-issue-month="${escapeHtml(activeMonth)}">${escapeHtml(w.label)}</button>`)
        .join('');

      const catsInspectBtn = $('btnInspectMonthOverCats');
      const catsChipsEl = $('catsMonthOverChips');
      if (activeAlertList.length > 0) {
        if (catsInspectBtn) {
          catsInspectBtn.style.display = 'inline-flex';
          catsInspectBtn.textContent = showMainMonthDetails
            ? '▲ Hide Details'
            : `▼ More Details (${activeAlertList.length})`;
        }
        if (catsChipsEl) {
          if (showMainMonthDetails) {
            const chipsHtml = activeAlertList
              .map(({ cat, met, isAnnualOver, overCents }) => isAnnualOver
                ? `<button type="button" class="over-cat-chip num" data-over-chip-month="${activeMonth}">${escapeHtml(cat.name)}: +${formatCents(overCents)} ${met.usePriorReserve ? 'over reserve' : 'over yr'}</button>`
                : `<button type="button" class="over-cat-chip is-warn num" data-over-chip-month="${activeMonth}">${escapeHtml(cat.name)}: +${formatCents(overCents)} vs pace (${formatCompact(met.remainingAnnual)} left)</button>`)
              .join('');
            catsChipsEl.innerHTML = rolledSummaryLine + bpChipsAlwaysHtml + chipsHtml;
          } else {
            catsChipsEl.innerHTML = rolledSummaryLine + bpChipsAlwaysHtml;
          }
        }
      } else {
        if (catsInspectBtn) catsInspectBtn.style.display = 'none';
        if (catsChipsEl) catsChipsEl.innerHTML = rolledSummaryLine + bpChipsAlwaysHtml;
      }
    }

    // 2. Full-Year Trajectory Chart & 12-Month Grid (direct regular category spending only — matches Excel column sum)
    const monthlyActuals = MONTHS.map((mk) => {
      let sum = 0;
      for (const c of (yearObj.categories || [])) {
        if (isLoanCategory(c)) continue;
        if (!c.usePriorReserve) {
          const v = c.monthlyActualsCents ? c.monthlyActualsCents[mk] : null;
          if (v !== null && v !== undefined) sum += v;
        }
      }
      return sum;
    });

    // 2. All 12 Months Summary Grid (Quiet v64 logic: keep boxes calm unless way over for the month or out of budget)
    let cumActual = 0;
    $('yearMonthsGrid12').innerHTML = MONTHS.map((mk, idx) => {
      const moSpent = monthlyActuals[idx] || 0;
      cumActual += moSpent;
      const cumTarget = idx === 11 ? totalAnnual : Math.round((totalAnnual * (idx + 1)) / 12);
      const alertCats = getOverBudgetCategoriesForMonth(yearObj, mk);
      const annualOverCount = alertCats.filter((x) => x.isAnnualOver).length;
      const spikeCount = alertCats.filter((x) => !x.isAnnualOver).length;

      // Red strictly when combined spending exceeds the full-year budget (not enough money left)
      const isTileHardOver = totalAnnual > 0 && cumActual > totalAnnual;
      // Amber warning strictly when way over for the month (>= 25% over monthly target) or >10% ahead of YTD cumulative pace
      const isWayOverMonth = monthlyTarget > 0 && moSpent >= Math.round(monthlyTarget * 1.25);
      const isWayOverPace = cumTarget > 0 && cumActual > Math.round(cumTarget * 1.10);
      const isTileWarn = !isTileHardOver && (isWayOverMonth || isWayOverPace);
      const hasAnyData = moSpent > 0 || alertCats.length > 0;
      const isSelected = mk === activeMonth;

      const tileCls = isTileHardOver
        ? 'is-over'
        : isTileWarn
          ? 'is-warn'
          : hasAnyData
            ? 'is-on-track'
            : '';

      const moExcess = monthlyTarget - moSpent;
      let subLabel = 'On track';
      let isQuietInfo = false;
      if (isTileHardOver) {
        subLabel = `Over yr budget • tap`;
      } else if (isWayOverMonth) {
        subLabel = `+${formatCompact(moSpent - monthlyTarget)} over mo • tap`;
      } else if (annualOverCount > 0) {
        subLabel = `${annualOverCount} ${annualOverCount === 1 ? 'cat' : 'cats'} over`;
        isQuietInfo = !isTileWarn;
      } else if (spikeCount > 0) {
        subLabel = `${spikeCount} spike • yr ok`;
        isQuietInfo = !isTileWarn;
      } else if (moSpent > monthlyTarget) {
        subLabel = `+${formatCompact(moSpent - monthlyTarget)} avg • yr ok`;
        isQuietInfo = !isTileWarn;
      } else if (cumActual > cumTarget) {
        subLabel = `Above pace • yr ok`;
        isQuietInfo = !isTileWarn;
      } else if (moSpent > 0 && moExcess > 0) {
        subLabel = `+${formatCompact(moExcess)} excess`;
      } else if (moSpent > 0) {
        subLabel = `On pace`;
      } else {
        subLabel = `Target ${formatCompact(monthlyTarget)}`;
      }

      const moInv = invData.months[idx];
      const invNoteHtml = (moInv && moInv.hasLoggedActivity)
        ? `<div class="yr-mo-tile-invest num${moInv.moAvailCents === 0 ? ' is-zero' : ''}">💰 ${formatCompact(moInv.moAvailCents)}</div>`
        : '';

      const unpaidLoans = getUnpaidScheduledLoansForMonth(yearObj, activeYear, mk);
      const loanNoteHtml = unpaidLoans.length > 0
        ? `<div class="yr-mo-tile-loan num">💳 ${unpaidLoans.length === 1 ? 'Loan due' : `${unpaidLoans.length} loans due`}</div>`
        : '';

      const iconChar = isTileHardOver ? '⚠️' : isTileWarn ? '!' : (hasAnyData ? '✓' : '•');
      const hasInspectable = (isTileHardOver || isTileWarn || annualOverCount > 0 || spikeCount > 0 || moSpent > monthlyTarget || cumActual > cumTarget || unpaidLoans.length > 0) ? '1' : '0';

      return `
        <button type="button" class="yr-mo-tile ${tileCls}${isSelected ? ' is-selected' : ''}" data-summary-month="${mk}" data-has-over="${hasInspectable}">
          <div class="yr-mo-tile-head">
            <span>${MONTH_SHORT[idx]}</span>
            <span>${iconChar}</span>
          </div>
          <div class="yr-mo-tile-val num">${formatCompact(moSpent)}</div>
          <div class="yr-mo-tile-sub num${isQuietInfo ? ' is-quiet-info' : ''}">${escapeHtml(subLabel)}</div>
          ${invNoteHtml}
          ${loanNoteHtml}
        </button>`;
    }).join('');

    renderMonthOverDrilldown(yearObj, activeMonth);

    const activeCatCount = (yearObj.categories || []).filter((c) => !isLoanCategory(c)).length;
    const allCatsBtn = $('btnOpenAllCategoriesMain');
    if (allCatsBtn) {
      allCatsBtn.textContent = `📂 All Categories (${activeCatCount})`;
    }
    const subTitle = $('categoriesPageTitle');
    if (subTitle) {
      subTitle.textContent = `${mLabel} ${activeYear} Categories`;
    }
    const countBadge = $('categoriesPageCountBadge');
    if (countBadge) {
      countBadge.textContent = `${activeCatCount} ${activeCatCount === 1 ? 'category' : 'categories'}`;
    }

    const ccSummary = getYearMonthCreditCardSummary(yearObj, activeMonth);
    const ccBar = $('ccStatementBar');
    if (ccBar) {
      if (ccSummary.totalCount > 0) {
        ccBar.style.display = 'flex';
        $('ccStatementTitle').textContent = `💳 Credit Card Unpaid (${mLabel}): ${formatCents(ccSummary.totalUnpaidCents)}`;
        $('ccStatementSub').textContent = `${ccSummary.totalCount} card ${ccSummary.totalCount === 1 ? 'receipt' : 'receipts'}${ccSummary.cardBreakdown && ccSummary.cardBreakdown.length > 0 ? ` — ${ccSummary.cardBreakdown.join(' • ')}` : ` (${ccSummary.catNames.join(', ')})`}`;
        $('btnPayCreditCardBill').textContent = `✓ Mark Card Paid (${formatCents(ccSummary.totalUnpaidCents)})`;
      } else {
        ccBar.style.display = 'none';
      }
    }
  }

  // ---- v94: Persistent Category Sort, Live Find Helpers, Custom Groups & Most Spent ----
  let mainMostSpentScope = 'year';
  let allocDraftGroupMap = new Map();
  let allocDraftCustomGroups = [];

  function getCategorySortMode() {
    const mode = state && state.categorySortMode;
    if (mode === 'group_az' || mode === 'alpha_az' || mode === 'most_spent') return mode;
    return 'group_default';
  }

  function getSortedCategoriesAndGroups(cats, monthKey) {
    const mode = getCategorySortMode();
    if (mode === 'alpha_az') {
      const sorted = [...cats].sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
      return { flat: true, flatTitle: 'All Categories (A–Z)', list: sorted, groups: null };
    }
    if (mode === 'most_spent') {
      const sorted = [...cats].sort((a, b) => {
        const mA = computeCategoryMetrics(a, monthKey);
        const mB = computeCategoryMetrics(b, monthKey);
        const moA = (mA.monthActual !== null && mA.monthActual !== undefined) ? mA.monthActual : 0;
        const moB = (mB.monthActual !== null && mB.monthActual !== undefined) ? mB.monthActual : 0;
        if (moB !== moA) return moB - moA;
        if (mB.totalYearActual !== mA.totalYearActual) return mB.totalYearActual - mA.totalYearActual;
        return (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
      });
      const mShort = MONTH_SHORT[MONTHS.indexOf(monthKey)] || monthKey;
      return { flat: true, flatTitle: `Most Spent (${mShort} • High → Low)`, list: sorted, groups: null };
    }
    const groups = new Map();
    for (const cat of cats) {
      const g = (cat.group || 'General').trim() || 'General';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(cat);
    }
    if (mode === 'group_az') {
      const sortedGroups = new Map();
      const groupKeys = Array.from(groups.keys()).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
      for (const gk of groupKeys) {
        const gList = [...groups.get(gk)].sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
        sortedGroups.set(gk, gList);
      }
      return { flat: false, flatTitle: '', list: cats, groups: sortedGroups };
    }
    return { flat: false, flatTitle: '', list: cats, groups };
  }

  function matchesCategoryFind(cat, rawQuery) {
    const q = String(rawQuery || '').trim().toLowerCase();
    if (!q) return true;
    if ((cat.name || '').toLowerCase().includes(q)) return true;
    if ((cat.group || '').toLowerCase().includes(q)) return true;
    const subs = getCategorySubItems(cat);
    return subs.some((s) => (s.name || '').toLowerCase().includes(q));
  }

  function renderMainMostSpentShelf(yearObj) {
    const listEl = $('mainMostSpentList');
    const hintEl = $('mainMostSpentHint');
    if (!listEl) return;
    const cats = (yearObj.categories || []).filter((c) => !isLoanCategory(c));
    const isMonth = mainMostSpentScope === 'month';
    const mIdx = Math.max(0, MONTHS.indexOf(activeMonth));
    const mShort = MONTH_SHORT[mIdx] || activeMonth;

    if ($('btnMostSpentYear')) $('btnMostSpentYear').classList.toggle('active', !isMonth);
    if ($('btnMostSpentMonth')) $('btnMostSpentMonth').classList.toggle('active', isMonth);

    const ranked = cats.map((cat) => {
      const met = computeCategoryMetrics(cat, isMonth ? activeMonth : '12');
      const spent = isMonth
        ? ((met.monthActual !== null && met.monthActual !== undefined) ? met.monthActual : 0)
        : (met.totalYearActual || 0);
      return { cat, spent, group: (cat.group || 'General').trim() || 'General' };
    }).filter((x) => x.spent > 0)
      .sort((a, b) => b.spent - a.spent || (a.cat.name || '').localeCompare(b.cat.name || '', undefined, { sensitivity: 'base' }));

    const totalSpent = ranked.reduce((s, x) => s + x.spent, 0);
    if (ranked.length === 0) {
      if (hintEl) hintEl.textContent = isMonth ? `No ${mShort} spending yet` : `No ${activeYear} spending yet`;
      listEl.innerHTML = `<div class="muted" style="font-size:12px; padding:4px 2px;">No category spending recorded for ${isMonth ? `${escapeHtml(MONTH_NAMES[mIdx] || activeMonth)} ${escapeHtml(activeYear)}` : escapeHtml(activeYear)} yet.</div>`;
      return;
    }

    const top1 = ranked[0];
    if (hintEl) {
      hintEl.textContent = `Top (${isMonth ? mShort : activeYear}): ${top1.cat.name} (${formatCents(top1.spent)})`;
    }

    const topSlice = ranked.slice(0, 8);
    listEl.innerHTML = topSlice.map((item, idx) => {
      const pct = totalSpent > 0 ? Math.round((item.spent / totalSpent) * 100) : 0;
      return `
        <button type="button" class="most-spent-row" data-most-spent-cat-id="${escapeHtml(item.cat.id)}">
          <div class="most-spent-left">
            <span class="most-spent-rank num">${idx + 1}</span>
            <span class="most-spent-name">${escapeHtml(item.cat.name)}</span>
            <span class="most-spent-group">${escapeHtml(item.group)}</span>
          </div>
          <div class="most-spent-right num">
            <span>${formatCents(item.spent)}</span>
            <span class="most-spent-pct">(${pct}%)</span>
          </div>
        </button>`;
    }).join('');
  }

  function filterHelpGuideSections() {
    const inp = $('helpGuideFindInput');
    const clearBtn = $('btnClearHelpFind');
    const emptyEl = $('helpGuideFindEmpty');
    const q = (inp ? inp.value : '').trim().toLowerCase();
    if (clearBtn) clearBtn.style.display = q ? 'inline-flex' : 'none';
    const cards = document.querySelectorAll('#modalHelpGuide .help-section-card');
    let visibleCount = 0;
    cards.forEach((card) => {
      const match = !q || (card.textContent || '').toLowerCase().includes(q);
      card.style.display = match ? '' : 'none';
      if (match) visibleCount++;
    });
    if (emptyEl) emptyEl.style.display = (q && visibleCount === 0) ? 'block' : 'none';
  }

  function renderCategoryJumpDropdown(targetId = 'catJumpDropdown') {
    const dd = $(targetId);
    if (!dd) return;
    const yearObj = ensureYearObj(activeYear);
    const stdCats = (yearObj.categories || []).filter((c) => !isLoanCategory(c));
    if (stdCats.length === 0) {
      dd.innerHTML = '<div class="muted" style="padding:8px 10px; font-size:12px;">No categories yet.</div>';
      return;
    }

    const sortedInfo = getSortedCategoriesAndGroups(stdCats, activeMonth);
    const mShort = MONTH_SHORT[MONTHS.indexOf(activeMonth)] || activeMonth;
    const findInputId = `${targetId}FindInput`;

    const buildCatItemHtml = (c, showGroupTag = false) => {
      const met = computeCategoryMetrics(c, activeMonth);
      const hasAct = met.monthActual !== null && met.monthActual !== undefined;
      const moVal = hasAct ? formatCents(met.monthActual) : '$0.00';
      let jumpSubText = `${mShort}: ${moVal}`;
      if (!hasAct && getCategorySubItems(c).length === 0) {
        const cDueInfo = getCategoryEffectiveDueInfo(c, activeMonth);
        if (cDueInfo.source === 'scheduled' && cDueInfo.dueCents > 0) {
          jumpSubText = `⚡ Due ${formatCents(cDueInfo.dueCents)}`;
        } else if (cDueInfo.source === 'override' && cDueInfo.dueCents > 0) {
          jumpSubText = `Due ${formatCents(cDueInfo.dueCents)}`;
        }
      }
      const isAct = selectedCategoryDetailId === c.id ? ' is-active' : '';
      const grpName = (c.group || 'General').trim() || 'General';
      const searchText = `${c.name} ${grpName} ${getCategorySubItems(c).map((s) => s.name).join(' ')}`.toLowerCase();
      return `<button type="button" class="cat-jump-item${isAct}" data-jump-cat-id="${escapeHtml(c.id)}" data-jump-search="${escapeHtml(searchText)}"><span>${escapeHtml(c.name)}${showGroupTag ? ` <small class="muted">(${escapeHtml(grpName)})</small>` : ''}</span><span class="cat-jump-item-sub num">${escapeHtml(jumpSubText)}</span></button>`;
    };

    let html = `
      <div class="dropdown-find-bar">
        <div class="find-input-wrap">
          <input id="${escapeHtml(findInputId)}" class="find-input" data-dropdown-find="${escapeHtml(targetId)}" type="search" placeholder="🔍 Find category..." aria-label="Find category" autocomplete="off">
        </div>
      </div>
      <button type="button" class="cat-jump-item is-all${!selectedCategoryDetailId ? ' is-active' : ''}" data-jump-cat-id="__ALL__"><span>📋 All Categories (${stdCats.length})</span><span class="cat-jump-item-sub">Grid</span></button>`;

    if (sortedInfo.flat) {
      html += `<div class="cat-jump-group-lbl" data-jump-group-lbl="1">${escapeHtml(sortedInfo.flatTitle)}</div>`;
      for (const c of sortedInfo.list) {
        html += buildCatItemHtml(c, true);
      }
    } else {
      for (const [gName, gCats] of sortedInfo.groups.entries()) {
        html += `<div class="cat-jump-group-lbl" data-jump-group-lbl="1">${escapeHtml(gName)}</div>`;
        for (const c of gCats) {
          html += buildCatItemHtml(c, false);
        }
      }
    }
    dd.innerHTML = html;
  }

  function positionDropdownWithinViewport(dd) {
    if (!dd) return;
    dd.style.left = '0';
    dd.style.right = 'auto';
    dd.style.transform = '';
    const rect = dd.getBoundingClientRect();
    const margin = 12;
    const vw = window.innerWidth || document.documentElement.clientWidth || 360;
    let shiftX = 0;
    if (rect.right > vw - margin) {
      shiftX = (vw - margin) - rect.right;
    }
    if (rect.left + shiftX < margin) {
      shiftX = margin - rect.left;
    }
    if (shiftX !== 0) {
      dd.style.transform = `translateX(${Math.round(shiftX)}px)`;
    }
  }

  function closeCategoryJumpDropdown() {
    [
      ['catJumpDropdown', 'btnJumpCategoryMenu'],
      ['budgetCatJumpDropdown', 'btnOpenAllCategoriesMain']
    ].forEach(([ddId, btnId]) => {
      const dd = $(ddId);
      const btn = $(btnId);
      if (dd) {
        dd.style.display = 'none';
        dd.style.transform = '';
      }
      if (btn) btn.setAttribute('aria-expanded', 'false');
    });
  }

  function closeSubItemsJumpDropdown() {
    const dd = $('subItemsJumpDropdown');
    const btn = $('btnJumpSubItemMenu');
    if (dd) {
      dd.style.display = 'none';
      dd.style.transform = '';
    }
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function renderBudgetView() {
    const yearObj = ensureYearObj(activeYear);
    const allCats = yearObj.categories;
    const cats = allCats.filter((c) => !isLoanCategory(c));
    const loanCatsCount = allCats.length - cats.length;
    const mIdx = MONTHS.indexOf(activeMonth);
    const mLabel = MONTH_NAMES[mIdx];
    const totals = getYearBudgetTotals(yearObj, activeMonth);

    updateFiscalReviewBar();
    renderMainPageMonthSummaries(yearObj, totals);
    renderMainMostSpentShelf(yearObj);
    if ($('selectCategorySort')) {
      $('selectCategorySort').value = getCategorySortMode();
    }

    const allocBtn = $('btnOpenAllocatedBudget');
    if (allocBtn) {
      allocBtn.innerHTML = `<span>💰 Allocated Budget ${escapeHtml(activeYear)}</span><span id="btnAllocatedBudgetTotal" class="alloc-btn-sub">${formatCents(totals.allocatedCatsCents)}</span>`;
    }

    // Tile 1: Total Budget (Income Sources + Additional Income, or Category Allocations fallback)
    $('sumAnnualLabel').textContent = totals.hasIncomeBudget ? 'Total Budget' : 'Annual Budget';
    $('sumAnnual').textContent = formatCents(totals.effectiveAnnualBudgetCents);
    if (totals.hasIncomeBudget) {
      $('sumMonthTarget').textContent = totals.extraIncomeCents > 0
        ? `Base ${formatCompact(totals.baseIncomeCents)} + ${formatCompact(totals.extraIncomeCents)} extra`
        : `Mo target: ${formatCents(Math.round(totals.effectiveAnnualBudgetCents / 12))}`;
    } else {
      $('sumMonthTarget').textContent = `Mo target: ${formatCents(Math.round(totals.effectiveAnnualBudgetCents / 12))}`;
    }

    // Tile 2: Cumulative Spent through active month (Jan..activeMonth)
    const ytdLblEl = $('sumYtdLabel');
    if (ytdLblEl) {
      ytdLblEl.textContent = mIdx === 0 ? 'Spent (Jan)' : `Spent (Jan–${MONTH_SHORT[mIdx]})`;
    }
    $('sumYtd').textContent = formatCents(totals.ytdSpentCents);
    $('sumMonthActual').textContent = `${MONTH_SHORT[mIdx]}: ${formatCents(totals.directCategoryMonthSpentCents)} • Full Yr: ${formatCompact(totals.totalYearSpentCents)}`;

    // Tile 3: Remaining Annual Budget (adjusts immediately with every expense or extra income)
    const remEl = $('sumRemaining');
    remEl.textContent = formatCents(totals.remainingBudgetCents);
    remEl.className = `v num ${totals.remainingBudgetCents >= 0 ? 'text-good' : 'text-bad'}`;

    const paceEl = $('sumYtdPace');
    paceEl.textContent = `YTD ${totals.ytdPaceVarianceCents >= 0 ? 'under' : 'over'}: ${formatCents(Math.abs(totals.ytdPaceVarianceCents))}`;
    paceEl.className = `sub num ${totals.ytdPaceVarianceCents >= 0 ? 'text-good' : 'text-bad'}`;

    // Income & Additional Income Bar
    if (totals.hasIncomeBudget) {
      const srcCount = totals.incSources.length;
      const srcLabel = `${srcCount} ${srcCount === 1 ? 'source' : 'sources'} (${formatCents(totals.baseIncomeCents)})`;
      const extraPart = totals.extraIncomeCents > 0
        ? ` + ${formatCents(totals.extraIncomeCents)} extra = ${formatCents(totals.totalIncomeBudgetCents)}`
        : '';
      $('fiscalIncomeSummary').textContent = `💵 ${srcLabel}${extraPart}`;
      const nextResNote = totals.nextYearReserveAnnualCents > 0
        ? ` + ${formatCents(totals.nextYearReserveAnnualCents)} next-yr reserve`
        : '';
      $('fiscalIncomeSub').textContent = `Current-yr categories: ${formatCents(totals.allocatedCatsCents)}${nextResNote} • ${
        totals.unallocatedCents >= 0
          ? `Unallocated: ${formatCents(totals.unallocatedCents)}`
          : `Over-allocated: ${formatCents(Math.abs(totals.unallocatedCents))}`
      }`;
    } else {
      $('fiscalIncomeSummary').textContent = '💵 No income sources set for ' + activeYear;
      $('fiscalIncomeSub').textContent = 'Tap Income to add your yearly income sources, or + Extra Income anytime';
    }

    // Prior-Year Reserve & Next-Year Reserve Accumulation Bar
    const reserveBar = $('fiscalReserveBar');
    if (reserveBar) {
      if (totals.reserveCategoryCount > 0) {
        reserveBar.style.display = 'flex';
        const nextYrNum = (parseInt(activeYear, 10) || new Date().getFullYear()) + 1;
        const bufLeftBar = Math.max(0, totals.unassignedBufferLeftCents || 0);
        $('fiscalReserveSummary').textContent = `🏦 Prior-Yr Reserve (${totals.reserveCategoryCount} ${totals.reserveCategoryCount === 1 ? 'cat' : 'cats'}): ${formatCents(totals.priorReserveNetRemainingCents)} left of ${formatCents(totals.priorReserveEnvelopeTotalCents)}`;
        $('fiscalReserveSub').textContent = `${MONTH_SHORT[mIdx]} Drawn: ${formatCents(totals.priorReserveMonthDrawnCents)}${bufLeftBar > 0 ? ` • Buffer: ${formatCents(bufLeftBar)}` : ''} • ${nextYrNum} Set-Aside: ${formatCents(totals.nextYearReserveYtdCents)} YTD (${formatCents(totals.nextYearReserveAnnualCents)}/yr)`;
        const badgeEl = $('fiscalReserveBadge');
        badgeEl.className = `v-pill ${totals.priorReserveDeficitCatCount > 0 ? 'v-bad' : 'v-good'} num`;
        badgeEl.textContent = totals.priorReserveDeficitCatCount > 0
          ? `⚠️ ${totals.priorReserveDeficitCatCount} over: −${formatCents(totals.priorReserveTotalDeficitCents)}`
          : `${formatCents(Math.max(0, totals.priorReserveNetRemainingCents))} left`;
      } else {
        reserveBar.style.display = 'none';
      }
    }

    const summaryGridEl = $('categorySummaryGrid');
    const detailWrapEl = $('categoryDetailWrap');
    const container = $('categoryListContainer');
    if (cats.length === 0) {
      selectedCategoryDetailId = null;
      if (summaryGridEl) summaryGridEl.innerHTML = '';
      if (detailWrapEl) detailWrapEl.style.display = 'block';
      const prevYr = String((parseInt(activeYear, 10) || new Date().getFullYear()) - 1);
      const hasPrev = Boolean(state.years && state.years[prevYr] && state.years[prevYr].categories.length > 0);
      const prevPrompt = hasPrev
        ? `<div style="margin-bottom:14px;"><button type="button" class="btn btn-primary" data-quick-analyze="${escapeHtml(prevYr)}" data-quick-target="${escapeHtml(activeYear)}">📊 Analyze ${escapeHtml(prevYr)} Budget &amp; Set Up ${escapeHtml(activeYear)}</button></div>`
        : '';
      const loanHint = loanCatsCount > 0
        ? `<p>You have <strong>${loanCatsCount}</strong> active financing ${loanCatsCount === 1 ? 'item' : 'items'} in the <strong>💳 Loans / 0%</strong> tab below.</p>`
        : '';
      container.innerHTML = `<div class="panel empty-state">${prevPrompt}<p>No regular budget categories for ${escapeHtml(activeYear)} yet.</p>${loanHint}<p>Tap <strong>+ Category</strong> above, import your Excel file, or load the sample budget in <strong>Settings (⚙️)</strong>.</p></div>`;
      return;
    }

    if (selectedCategoryDetailId && !cats.some((c) => c.id === selectedCategoryDetailId)) {
      selectedCategoryDetailId = null;
    }

    const catFindQuery = ($('catPageFindInput') ? $('catPageFindInput').value : '').trim();
    if ($('btnClearCatPageFind')) {
      $('btnClearCatPageFind').style.display = catFindQuery ? 'inline-flex' : 'none';
    }
    const filteredCatsForGrid = catFindQuery ? cats.filter((c) => matchesCategoryFind(c, catFindQuery)) : cats;
    const sortedGridInfo = getSortedCategoriesAndGroups(filteredCatsForGrid, activeMonth);
    const gridSections = sortedGridInfo.flat
      ? new Map([[sortedGridInfo.flatTitle, sortedGridInfo.list]])
      : sortedGridInfo.groups;

    // Build compact top summary grid (shown when no single category is opened in detail)
    if (summaryGridEl) {
      let sumHtml = '';
      if (filteredCatsForGrid.length === 0) {
        sumHtml = `<div class="empty-state" style="padding:18px;">No categories match "<strong>${escapeHtml(catFindQuery)}</strong>".</div>`;
      }
      for (const [groupName, groupCats] of gridSections.entries()) {
        const gAnnual = groupCats.reduce((s, c) => s + (c.annualBudgetCents || 0), 0);
        sumHtml += `<div class="group-heading"><span>${escapeHtml(groupName)}</span><span class="num">${formatCents(gAnnual)} / yr</span></div><div class="cat-summary-grid">`;
        for (const cat of groupCats) {
          const met = computeCategoryMetrics(cat, activeMonth);
          const moTargetStr = formatCents(met.monthlyTarget);
          const hasSpent = met.monthActual !== null && met.monthActual !== undefined;
          const moSpentStr = hasSpent ? formatCents(met.monthActual) : '$0.00';

          let moDiffLabel = 'Month Diff';
          let moDiffVal = '—';
          let moDiffCls = '';
          if (hasSpent && met.monthlyVariance !== null) {
            if (met.monthlyVariance >= 0) {
              moDiffLabel = `${MONTH_SHORT[mIdx]} Under`;
              moDiffVal = formatCents(met.monthlyVariance);
              moDiffCls = 'is-good';
            } else {
              moDiffLabel = `${MONTH_SHORT[mIdx]} Over`;
              moDiffVal = `+${formatCents(Math.abs(met.monthlyVariance))}`;
              moDiffCls = met.isAnnualOver ? 'is-bad' : 'is-warn';
            }
          } else {
            moDiffLabel = `${MONTH_SHORT[mIdx]} Under`;
            moDiffVal = formatCents(met.monthlyTarget);
            moDiffCls = 'is-good';
          }

          let cumLabel = mIdx === 0 ? 'Jan Under' : `Jan–${MONTH_SHORT[mIdx]} Under`;
          let cumVal = formatCents(Math.max(0, met.ytdVariance));
          let cumCls = 'is-good';
          if (met.ytdVariance < 0) {
            cumLabel = mIdx === 0 ? 'Jan Over' : `Jan–${MONTH_SHORT[mIdx]} Over`;
            cumVal = `+${formatCents(Math.abs(met.ytdVariance))}`;
            cumCls = met.isAnnualOver ? 'is-bad' : 'is-warn';
          }

          const cardStatusCls = met.isAnnualOver ? ' is-annual-over' : met.isMonthAbovePace ? ' is-pace-warn' : '';
          const reserveTag = met.usePriorReserve ? ' <span class="badge-reserve">Prior-Yr Reserve</span>' : '';
          const nextResTag = met.nextYearReserveCents > 0 ? ` <span class="badge-mini">+${formatCompact(met.nextYearReserveCents)} Next-Yr</span>` : '';
          const uncoveredTag = met.uncoveredCents > 0 ? ` <span class="badge-uncovered num">⚠️ ${formatCents(met.uncoveredCents)} uncovered</span>` : '';
          const savCoverTag = met.savingsCoverCents > 0 ? ` <span class="badge-savings-cover num">🏦 +${formatCompact(met.savingsCoverCents)} Savings</span>` : '';
          let catModeTag = '';
          if (getCategorySubItems(cat).length === 0) {
            const cPaidVal = cat.monthlyActualsCents ? cat.monthlyActualsCents[activeMonth] : null;
            const cIsPaid = cPaidVal !== null && cPaidVal !== undefined;
            const cIsAuto = normalizePaymentMethod(cat.paymentMethod) === 'auto';
            const cDueInfo = getCategoryEffectiveDueInfo(cat, activeMonth);
            if (!cIsPaid && cIsAuto) {
              if (cDueInfo.source === 'scheduled' && cDueInfo.dueCents > 0) {
                catModeTag = ` <span class="badge-mini is-auto num">⚡ Auto • Due ${formatCents(cDueInfo.dueCents)}</span>`;
              } else if (cDueInfo.source === 'override' && cDueInfo.dueCents > 0) {
                catModeTag = ` <span class="badge-mini is-auto num">⚡ Auto • Due ${formatCents(cDueInfo.dueCents)}</span>`;
              } else {
                catModeTag = ` <span class="badge-mini is-auto">⚡ Auto</span>`;
              }
            } else if (!cIsPaid && cDueInfo.source === 'override' && cDueInfo.dueCents > 0) {
              catModeTag = ` <span class="badge-mini num">Due ${formatCents(cDueInfo.dueCents)}</span>`;
            }
          }

          const cell1Label = met.usePriorReserve ? 'Prior Reserve' : 'Mo Target';
          const cell1Val = met.usePriorReserve ? formatCents(met.priorReserveCents) : moTargetStr;

          const cell3Label = met.usePriorReserve
            ? (met.uncoveredReserveCents > 0 ? 'Reserve Deficit' : 'Reserve Left')
            : moDiffLabel;
          const cell3Val = met.usePriorReserve
            ? formatCents(met.rawReserveBalanceCents)
            : moDiffVal;
          const cell3Cls = met.usePriorReserve ? (met.uncoveredReserveCents > 0 ? 'is-bad' : 'is-good') : moDiffCls;

          const cell4Label = met.nextYearReserveCents > 0
            ? 'Next-Yr Saved'
            : (met.usePriorReserve ? `Jan–${MONTH_SHORT[mIdx]} Drawn` : cumLabel);
          const cell4Val = met.nextYearReserveCents > 0
            ? formatCents(met.nextYrYtdAccumulatedCents)
            : (met.usePriorReserve ? formatCents(met.ytdActual) : cumVal);
          const cell4Cls = met.nextYearReserveCents > 0
            ? 'is-good'
            : (met.usePriorReserve ? '' : cumCls);

          sumHtml += `
            <button type="button" class="cat-summary-pill-card${cardStatusCls}" data-open-cat-detail="${cat.id}">
              <div class="cat-sum-top">
                <span class="cat-sum-name">${escapeHtml(cat.name)}${catModeTag}${reserveTag}${nextResTag}${uncoveredTag}${savCoverTag}</span>
                <span class="cat-sum-arrow">Details →</span>
              </div>
              ${cat.description ? `<div class="cat-desc-note">📝 ${escapeHtml(cat.description)}</div>` : ''}
              <div class="cat-sum-metrics num">
                <div class="cat-sum-cell">
                  <span class="k">${cell1Label}</span>
                  <span class="v">${cell1Val}</span>
                </div>
                <div class="cat-sum-cell">
                  <span class="k">${MONTH_SHORT[mIdx]} Spent</span>
                  <span class="v">${moSpentStr}</span>
                </div>
                <div class="cat-sum-cell ${cell3Cls}">
                  <span class="k">${cell3Label}</span>
                  <span class="v">${cell3Val}</span>
                </div>
                <div class="cat-sum-cell ${cell4Cls}">
                  <span class="k">${cell4Label}</span>
                  <span class="v">${cell4Val}</span>
                </div>
              </div>
            </button>`;
        }
        sumHtml += `</div>`;
      }
      summaryGridEl.innerHTML = sumHtml;
      summaryGridEl.style.display = selectedCategoryDetailId ? 'none' : 'block';
    }

    if (detailWrapEl) {
      detailWrapEl.style.display = selectedCategoryDetailId ? 'block' : 'none';
    }
    if (!selectedCategoryDetailId) {
      container.innerHTML = '';
      return;
    }

    const detailCat = cats.find((c) => c.id === selectedCategoryDetailId);
    const breadcrumbEl = $('catDetailBreadcrumb');
    if (breadcrumbEl && detailCat) {
      breadcrumbEl.textContent = `${detailCat.group || 'General'} • ${detailCat.name}`;
    }

    const groups = new Map();
    for (const cat of cats) {
      const g = (cat.group || 'General').trim() || 'General';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(cat);
    }

    let html = '';
    for (const [groupName, groupCats] of groups.entries()) {
      const visibleCats = groupCats.filter((c) => c.id === selectedCategoryDetailId);
      if (visibleCats.length === 0) continue;
      const gAnnual = groupCats.reduce((s, c) => s + (c.annualBudgetCents || 0), 0);
      html += `<div class="group-heading"><span>${escapeHtml(groupName)}</span><span class="num">${formatCents(gAnnual)} / yr</span></div><div class="group-cards-grid" style="grid-template-columns:1fr;">`;

      for (const cat of visibleCats) {
        const subs = getCategorySubItems(cat);
        const hasSubs = subs.length > 0;
        const met = computeCategoryMetrics(cat, activeMonth);
        const isOpen = expandedCards.has(cat.id);
        const fillClass = met.isAnnualOver ? 'fill-bad' : (met.pctUsed >= 85 || met.isMonthAbovePace) ? 'fill-warn' : 'fill-good';
        const barW = Math.min(100, Math.max(0, met.pctUsed)).toFixed(1);
        const inputVal = met.monthActual !== null && met.monthActual !== undefined ? (met.monthActual / 100).toFixed(2) : '';

        let moPill = `<span class="v-pill v-neutral">${MONTH_SHORT[mIdx]}: Not entered</span>`;
        if (met.rollForwardVariance !== null) {
          if (met.isAnnualOver) {
            moPill = `<span class="v-pill v-bad num">${MONTH_SHORT[mIdx]}: ${formatCents(met.uncoveredCents)} ${met.usePriorReserve ? 'over reserve' : 'over yr'}</span>`;
          } else if (met.isFlexible) {
            moPill = `<span class="v-pill v-good num">${MONTH_SHORT[mIdx]}: ${formatCents(met.monthActual)} (Annual pace)</span>`;
          } else if (met.rollForwardVariance >= 0) {
            const absorbedNote = met.monthlyVariance !== null && met.monthlyVariance < 0 ? ' (rollover)' : '';
            moPill = `<span class="v-pill v-good num">${MONTH_SHORT[mIdx]}: ${formatCents(met.rollForwardVariance)} under${absorbedNote}</span>`;
          } else {
            moPill = `<span class="v-pill v-warn num">${MONTH_SHORT[mIdx]}: +${formatCents(Math.abs(met.rollForwardVariance))} vs pace</span>`;
          }
        }

        let ytdPill = '';
        if (met.isAnnualOver) {
          ytdPill = `<span class="v-pill v-bad num">YTD: ${formatCents(met.uncoveredCents)} ${met.usePriorReserve ? 'over reserve' : 'over yr'}</span>`;
        } else if (met.isFlexible) {
          ytdPill = `<span class="v-pill v-good num">Yr Used: ${met.pctUsed.toFixed(0)}%</span>`;
        } else if (met.ytdVariance >= 0) {
          ytdPill = `<span class="v-pill v-good num">YTD: ${formatCents(met.ytdVariance)} under</span>`;
        } else {
          ytdPill = `<span class="v-pill v-warn num">YTD: +${formatCents(Math.abs(met.ytdVariance))} vs pace</span>`;
        }

        const remCls = met.uncoveredCents > 0 ? 'v-bad' : (met.usePriorReserve ? 'v-good' : 'v-neutral');
        const remPill = met.usePriorReserve
          ? (met.uncoveredReserveCents > 0
            ? `<span class="v-pill v-bad num">Reserve Deficit: ${formatCents(met.rawReserveBalanceCents)}</span>`
            : `<span class="v-pill v-good num">Prior Reserve Left: ${formatCents(met.remainingReserveCents)}</span>`)
          : `<span class="v-pill ${remCls} num">Left: ${formatCents(Math.max(0, met.remainingAnnual))}</span>`;
        const uncoveredPill = met.uncoveredCents > 0
          ? `<span class="v-pill v-bad num">⚠️ ${formatCents(met.uncoveredCents)} uncovered</span><button type="button" class="btn-cover-savings num" data-cover-cat-from-savings="${cat.id}" data-cover-amt="${met.uncoveredCents}">🏦 Cover from Savings</button>`
          : '';
        const savCoverPill = met.savingsCoverCents > 0
          ? `<span class="badge-savings-cover num">🏦 ${formatCents(met.savingsCoverCents)} covered from Savings</span>`
          : '';
        const nextResPill = met.nextYearReserveCents > 0
          ? `<span class="v-pill v-good num">Next-Yr Reserve: ${formatCents(met.nextYrYtdAccumulatedCents)} / ${formatCents(met.nextYearReserveCents)}</span>`
          : '';
        const adjPill = (!met.usePriorReserve && met.adjustedMonthlyAllowance !== null)
          ? `<span class="v-pill v-neutral num">Adj/mo: ${formatCents(met.adjustedMonthlyAllowance)}</span>`
          : '';

        const currentNote = cat.notes && cat.notes[activeMonth] ? cat.notes[activeMonth] : '';

        const monthEntries = getMonthEntries(cat, activeMonth);
        const entriesCount = monthEntries.length;
        const subBtnLabel = hasSubs ? `Sub-Items (${subs.length})` : 'Sub-Items';
        const overdueSubCount = hasSubs
          ? subs.filter((s) => isSubItemOverdue(s, activeYear, activeMonth)).length
          : 0;
        const hasOverdueSub = overdueSubCount > 0;
        const itemOverdue = !hasSubs && isItemOverdue(cat, activeYear, activeMonth);
        const unpaidManualCount = hasSubs
          ? subs.filter((s) => {
              const isManual = normalizePaymentMethod(s.paymentMethod) === 'manual';
              const val = s.monthlyActualsCents ? s.monthlyActualsCents[activeMonth] : null;
              const sDue = s.monthlyDueCents ? s.monthlyDueCents[activeMonth] : null;
              const scheduled = isBillScheduledForMonth(s, activeMonth) || (sDue !== null && sDue !== undefined && sDue > 0);
              return isManual && scheduled && (val === null || val === undefined);
            }).length
          : 0;

        const unpaidSubsDueCents = hasSubs
          ? subs.reduce((acc, s) => {
              const sPaid = s.monthlyActualsCents ? s.monthlyActualsCents[activeMonth] : null;
              const sDue = getSubItemEffectiveDueCents(s, activeMonth);
              if ((sPaid === null || sPaid === undefined) && sDue !== null && sDue !== undefined && sDue > 0) {
                return acc + sDue;
              }
              return acc;
            }, 0)
          : 0;

        // Inline editable Sub-Item pills directly on the card
        const subChipsPreview = hasSubs
          ? subs.map((s) => {
              const isSubAuto = normalizePaymentMethod(s.paymentMethod) === 'auto';
              const subFundedLabel = formatAutoFundedByLabel(s);
              const modeLbl = isSubAuto ? `Auto (${subFundedLabel})` : `Manual (${subFundedLabel})`;
              const subIsBp = isItemBillPayer(s);
              const subBpSched = isBillPayerScheduledForMonth(s, activeMonth);
              const subBpWarn = isBillPayerWarningActive(s, activeYear, activeMonth, true, false);
              const freq = normalizeFrequency(s.frequency);
              const dueLbl = formatDueDateForMonth(s.dueDay, activeYear, activeMonth);
              const subOverdue = isSubItemOverdue(s, activeYear, activeMonth);
              const sPaid = s.monthlyActualsCents ? s.monthlyActualsCents[activeMonth] : null;
              const sDueInfo = getSubItemEffectiveDueInfo(s, activeMonth);
              const sDue = sDueInfo.dueCents;
              const subIsPaid = sPaid !== null && sPaid !== undefined;
              const scheduledHere = isBillScheduledForMonth(s, activeMonth) || (sDue !== null && sDue !== undefined && sDue > 0);

              const isEditingThisSub = activeInlinePill
                && activeInlinePill.kind === 'sub'
                && activeInlinePill.catId === cat.id
                && activeInlinePill.itemId === s.id;

              if (isEditingThisSub) {
                const inlLock = getReceiptLockInfo(s, activeMonth, true);
                const inlDefDueCents = (s.defaultDueCents !== null && s.defaultDueCents !== undefined && s.defaultDueCents > 0)
                  ? Math.round(Number(s.defaultDueCents))
                  : null;
                const inlDefDueStr = inlDefDueCents !== null ? (inlDefDueCents / 100).toFixed(2) : '';
                const isSchedMonthInl = isBillScheduledForMonth(s, activeMonth);
                let dueEditStr = '';
                let duePlaceholder = 'Due';
                let paidEditStr = '';
                let paidPlaceholder = 'Paid';
                let dueLblText = 'Month Due';
                if (inlLock.isLocked) {
                  dueLblText = inlLock.cardCount > 0 ? 'Card Due 🔒' : 'Month Due 🔒';
                  dueEditStr = inlLock.cardCount > 0 ? (inlLock.cardUnpaidCents / 100).toFixed(2) : '';
                  duePlaceholder = '—';
                  paidEditStr = inlLock.paidCount > 0 ? (inlLock.paidSumCents / 100).toFixed(2) : '';
                  paidPlaceholder = '—';
                } else {
                  dueEditStr = sDueInfo.source === 'override' && sDue !== null && sDue !== undefined && sDue > 0
                    ? (sDue / 100).toFixed(2)
                    : '';
                  duePlaceholder = (isSubAuto && inlDefDueCents && isSchedMonthInl) ? 'Override' : 'Due';
                  dueLblText = (isSubAuto && inlDefDueCents && isSchedMonthInl) ? 'Mo Override' : 'Month Due';
                  paidEditStr = sPaid !== null && sPaid !== undefined ? (sPaid / 100).toFixed(2) : '';
                }
                const lockAttr = inlLock.isLocked ? ' readonly tabindex="-1"' : '';
                const lockCls = inlLock.isLocked ? ' is-receipt-locked' : '';
                const inlLockNoticeHtml = inlLock.isLocked
                  ? `<div class="receipt-lock-notice${inlLock.cardCount === 0 ? ' is-paid-only' : ''} num">
                      <span class="receipt-lock-notice-text">🔒 ${escapeHtml(buildReceiptLockNoticeText(inlLock))}</span>
                      <div class="receipt-lock-actions">
                        ${inlLock.singleEntryId
                          ? `<button type="button" class="inline-pill-mini-btn is-edit-rcpt" data-open-edit-receipt="${cat.id}" data-sub-id="${s.id}" data-ent-id="${escapeHtml(inlLock.singleEntryId)}">✎ Edit Receipt</button>`
                          : `<button type="button" class="inline-pill-mini-btn is-edit-rcpt" data-open-receipts-menu="${cat.id}">✎ Edit Receipts (${inlLock.nonHsaCount})</button>`}
                        ${inlLock.cardCount > 0 ? `<button type="button" class="inline-pill-mini-btn is-mark-card-paid" data-inl-paydue-sub="${cat.id}" data-sub-id="${s.id}">✓ Mark Card Paid</button>` : ''}
                      </div>
                    </div>`
                  : '';
                const dueDayOptsInl = buildDueDayOptionsHtml(s.dueDay, activeYear, activeMonth);
                const schedBannerVisible = !inlLock.isLocked && isSubAuto && inlDefDueCents && isSchedMonthInl;
                const schedBannerHtml = sDueInfo.source === 'override'
                  ? `<span>⚡ Scheduled Auto-Pay: ${formatCents(inlDefDueCents || 0)}</span><span class="inline-pill-sched-hint">Month override active — clear Month Due to revert</span>`
                  : `<span>⚡ Scheduled Due: ${formatCents(inlDefDueCents || 0)}</span><span class="inline-pill-sched-hint">Leave Month Due blank to keep scheduled</span>`;
                return `
                  <div class="inline-pill-editor" data-inline-editor="sub" data-cat-id="${cat.id}" data-sub-id="${s.id}" data-inl-is-sched-mo="${isSchedMonthInl ? '1' : '0'}" data-inl-is-locked="${inlLock.isLocked ? '1' : '0'}">
                    <div class="inline-pill-editor-grid is-sub-grid">
                      <div class="inline-pill-field-col inline-pill-name-inp">
                        <span class="inline-pill-field-lbl">Name</span>
                        <input type="text" data-inl-sub-name value="${escapeHtml(s.name)}" placeholder="Sub-item name" aria-label="Sub-item name">
                      </div>
                      <div class="inline-pill-field-col">
                        <span class="inline-pill-field-lbl" data-inl-sub-due-lbl>${dueLblText}</span>
                        <div class="inline-pill-amt-wrap">
                          <span class="entry-prefix" style="left:7px;">$</span>
                          <input type="text" class="num${lockCls}" inputmode="decimal" data-inl-sub-due value="${escapeHtml(dueEditStr)}" placeholder="${escapeHtml(duePlaceholder)}" aria-label="Month amount due"${lockAttr}>
                        </div>
                      </div>
                      <div class="inline-pill-field-col">
                        <span class="inline-pill-field-lbl">${inlLock.isLocked ? 'Paid 🔒' : 'Paid'}</span>
                        <div class="inline-pill-amt-wrap">
                          <span class="entry-prefix" style="left:7px;">$</span>
                          <input type="text" class="num${lockCls}" inputmode="decimal" data-inl-sub-paid value="${escapeHtml(paidEditStr)}" placeholder="${escapeHtml(paidPlaceholder)}" aria-label="Amount paid"${lockAttr}>
                        </div>
                      </div>
                    </div>
                    ${inlLockNoticeHtml}
                    <div class="inline-pill-sched-banner num" data-inl-sub-sched-banner style="display:${schedBannerVisible ? 'flex' : 'none'};">${schedBannerHtml}</div>
                    <div class="inline-pill-sched-row">
                      <input type="hidden" data-inl-sub-paymode value="${isSubAuto ? 'auto' : 'manual'}">
                      <div class="pay-mode-switch" role="group" aria-label="${escapeHtml(s.name)} payment method">
                        <button type="button" class="pay-mode-opt${isSubAuto ? ' active-auto' : ''}" data-inl-sub-pay="${s.id}" data-inl-pay-val="auto" aria-pressed="${isSubAuto}">⚡ Auto-Pay</button>
                        <button type="button" class="pay-mode-opt${!isSubAuto ? ' active-manual' : ''}" data-inl-sub-pay="${s.id}" data-inl-pay-val="manual" aria-pressed="${!isSubAuto}">✋ Manual</button>
                      </div>
                      <select class="subitem-dueday-select inline-pill-dueday${subOverdue ? ' is-overdue' : ''}" data-inl-sub-dueday aria-label="Sub-item due date">
                        ${dueDayOptsInl}
                      </select>
                    </div>
                    <div class="inline-pill-sched-box" data-inl-sub-sched-wrap style="display:${isSubAuto ? 'flex' : 'none'};">
                      <div class="inline-pill-sched-box-lbl">
                        <strong>⚡ Scheduled Auto-Pay ($)</strong>
                        <span>Repeats on scheduled months</span>
                      </div>
                      <div class="inline-pill-amt-wrap inline-pill-sched-box-inp">
                        <span class="entry-prefix" style="left:7px;">$</span>
                        <input type="text" class="num" inputmode="decimal" data-inl-sub-default-due value="${escapeHtml(inlDefDueStr)}" placeholder="Not set" aria-label="${escapeHtml(s.name)} scheduled auto-pay amount">
                      </div>
                    </div>
                    <div class="subitem-funded-row" data-inl-sub-funded-wrap style="display:flex;">
                      <span class="subitem-funded-label">Funded By:</span>
                      <select class="subitem-funded-select" data-inl-sub-funded-by aria-label="${escapeHtml(s.name)} funding source">
                        <option value="bank"${normalizeAutoFundedBy(s.autoFundedBy) === 'bank' ? ' selected' : ''}>🏦 Bank Withdrawal</option>
                        <option value="card"${normalizeAutoFundedBy(s.autoFundedBy) === 'card' ? ' selected' : ''}>💳 Credit Card</option>
                        <option value="hsa"${normalizeAutoFundedBy(s.autoFundedBy) === 'hsa' ? ' selected' : ''}>🏥 HSA</option>
                      </select>
                      <select class="subitem-funded-card-inp" data-inl-sub-funded-card aria-label="${escapeHtml(s.name)} credit card" style="display:${normalizeAutoFundedBy(s.autoFundedBy) === 'card' ? 'block' : 'none'};">${buildCreditCardOptionsHtml(String(s.autoFundedCard || '').trim())}</select>
                    </div>
                    <div class="bill-payer-opt-wrap" data-inl-sub-billpayer-wrap style="display:${!isSubAuto ? 'block' : 'none'};">
                      <label class="checkbox-row" style="margin:0;">
                        <input type="checkbox" data-inl-sub-bill-payer${s.billPayer ? ' checked' : ''}>
                        <span><strong>🏦 Credit Union Bill Payer</strong> — remind until set or paid</span>
                      </label>
                    </div>
                    <input type="text" class="inline-pill-name-inp" data-inl-sub-note value="${escapeHtml(s.note || '')}" placeholder="Note / purchase description (optional)" aria-label="Sub-item note">
                    <div class="inline-pill-editor-actions">
                      <button type="button" class="inline-pill-mini-btn is-save" data-inl-save-sub="${cat.id}" data-sub-id="${s.id}">✓ Save</button>
                      ${(!subIsPaid && subIsBp) ? `<button type="button" class="bp-check-btn${subBpSched ? ' is-checked' : (subBpWarn ? ' is-warn' : '')}" data-inl-toggle-sub-bp="${cat.id}" data-sub-id="${s.id}">${subBpSched ? '✓ Set in Bill Payer' : '☐ Set in Bill Payer'}</button>` : ''}
                      ${(!inlLock.isLocked && !subIsPaid && sDue !== null && sDue !== undefined && sDue > 0) ? `<button type="button" class="inline-pill-mini-btn" data-inl-paydue-sub="${cat.id}" data-sub-id="${s.id}">Pay Due (${formatCents(sDue)})</button>` : ''}
                      <button type="button" class="inline-pill-mini-btn" data-inl-toggle-sub-audit="${s.id}">${expandedSubItemAudits.has(s.id) ? '▲ Hide 12-Mo' : '📅 12-Mo Audit'}</button>
                      <button type="button" class="inline-pill-mini-btn" data-inl-cancel>Cancel</button>
                      <button type="button" class="inline-pill-mini-btn is-del" data-inl-del-sub="${cat.id}" data-sub-id="${s.id}" style="margin-left:auto;" title="Delete sub-item">🗑</button>
                    </div>
                    ${expandedSubItemAudits.has(s.id) ? `
                      <div class="inline-sub-audit-wrap">
                        <span class="subitem-audit-label">${escapeHtml(s.name)} — 12-Month Paid (${escapeHtml(activeYear)}) • tap month to switch</span>
                        <div class="month-grid-12">${MONTHS.map((mk, idx) => {
                          const mv = s.monthlyActualsCents ? s.monthlyActualsCents[mk] : null;
                          const isAct = mk === activeMonth ? ' active-month' : '';
                          return `<button type="button" class="m-cell${isAct}" data-jump-month="${mk}" title="Jump to ${MONTH_NAMES[idx]} ${activeYear}"><span class="ml">${MONTH_SHORT[idx]}</span><span class="mv num">${mv !== null && mv !== undefined ? formatCents(mv) : '—'}</span></button>`;
                        }).join('')}</div>
                      </div>` : ''}
                  </div>`;
              }

              const subCard = getSubItemMonthCardUnpaidCents(s, activeMonth);
              const subCashPaidCents = subIsPaid ? Math.max(0, sPaid - subCard.unpaidCents) : 0;
              const autoPrefix = isSubAuto ? '⚡ ' : '';
              const fundedLbl = formatAutoFundedByLabel(s);

              let unpaidCardName = '';
              if (subCard.count > 0) {
                const cardEnts = getSubItemMonthEntries(s, activeMonth).filter((e) => normalizeEntryPayType(e.payType) === 'card');
                const distinctCards = Array.from(new Set(cardEnts.map((e) => String(e.cardName || '').trim()).filter(Boolean)));
                if (distinctCards.length === 1) unpaidCardName = distinctCards[0];
                else if (normalizeAutoFundedBy(s.autoFundedBy) === 'card') {
                  unpaidCardName = String(s.autoFundedCard || '').trim();
                }
              }

              const bpSuffix = (!subIsPaid && subIsBp)
                ? (subBpSched ? ' • ✓ Bill Payer Set' : (subBpWarn ? ' • ⚠️ Not set in Bill Payer' : ''))
                : '';

              let chipCls = '';
              let tag = modeLbl;
              if (subCard.count > 0) {
                chipCls = ' is-card-due';
                const cardTitle = unpaidCardName ? `${unpaidCardName} Due` : 'Card Due';
                tag = subCashPaidCents > 0
                  ? `${autoPrefix}💳 ${cardTitle} ${formatCents(subCard.unpaidCents)} • Paid ${formatCents(subCashPaidCents)}`
                  : `${autoPrefix}💳 ${cardTitle} ${formatCents(subCard.unpaidCents)}`;
              } else if (subIsPaid) {
                chipCls = ' is-paid';
                tag = isSubAuto
                  ? `⚡ Paid ${formatCents(sPaid)} • ${fundedLbl}`
                  : `Paid ${formatCents(sPaid)} • ${fundedLbl}`;
              } else if (subOverdue) {
                chipCls = ' is-overdue';
                tag = `Overdue${sDue ? ` ${formatCents(sDue)}` : ''}${dueLbl ? ` • ${dueLbl}` : ''}${bpSuffix}`;
              } else if (!scheduledHere && freq !== 'monthly') {
                chipCls = ' is-offcycle';
                const offStr = formatBillScheduleSummary(s, activeYear, activeMonth);
                tag = isSubAuto ? `⚡ ${offStr} • ${fundedLbl}` : `${offStr} • ${fundedLbl}`;
              } else if (sDue !== null && sDue !== undefined && sDue > 0) {
                if (subBpWarn) chipCls = ' is-bp-warn';
                tag = isSubAuto
                  ? `⚡ Due ${formatCents(sDue)} • ${fundedLbl}${dueLbl ? ` • ${dueLbl}` : ''}`
                  : `Due ${formatCents(sDue)} • ${fundedLbl}${dueLbl ? ` • ${dueLbl}` : ''}${bpSuffix}`;
              } else {
                if (subBpWarn) chipCls = ' is-bp-warn';
                const schedTag = formatBillScheduleSummary(s, activeYear, activeMonth);
                tag = (schedTag ? `${autoPrefix}${modeLbl} • ${schedTag}` : `${autoPrefix}${modeLbl}`) + bpSuffix;
              }
              return `<button type="button" class="inline-pill-btn${chipCls}" data-edit-sub-pill="${cat.id}" data-sub-id="${s.id}" title="Tap to open ${escapeHtml(s.name)} in Sub-Items editor">${escapeHtml(s.name)} (${tag})</button>`;
            }).join('')
          : '';

        const isAddingInlineSub = hasSubs
          && activeInlinePill
          && activeInlinePill.kind === 'new-sub'
          && activeInlinePill.catId === cat.id;

        const addSubInlineHtml = hasSubs
          ? (isAddingInlineSub
              ? `
                <div class="inline-pill-editor" data-inline-editor="new-sub" data-cat-id="${cat.id}">
                  <div class="inline-pill-editor-grid is-sub-grid">
                    <input type="text" class="inline-pill-name-inp" data-inl-newsub-name placeholder="New sub-item name" aria-label="New sub-item name">
                    <div class="inline-pill-amt-wrap">
                      <span class="entry-prefix" style="left:7px;">$</span>
                      <input type="text" class="num" inputmode="decimal" data-inl-newsub-due placeholder="Due" aria-label="Amount due">
                    </div>
                    <div class="inline-pill-amt-wrap">
                      <span class="entry-prefix" style="left:7px;">$</span>
                      <input type="text" class="num" inputmode="decimal" data-inl-newsub-paid placeholder="Paid" aria-label="Amount paid">
                    </div>
                  </div>
                  <input type="text" class="inline-pill-name-inp" data-inl-newsub-note placeholder="Note / purchase description (optional)" aria-label="New sub-item note">
                  <div class="inline-pill-editor-actions">
                    <button type="button" class="inline-pill-mini-btn is-save" data-inl-create-sub="${cat.id}">+ Add Sub-Item</button>
                    <button type="button" class="inline-pill-mini-btn" data-inl-cancel>Cancel</button>
                  </div>
                </div>`
              : `<button type="button" class="inline-pill-btn is-add-pill" data-open-new-sub-pill="${cat.id}">+ Sub-Item</button>`)
          : '';

        const currentMonthDisplay = met.monthActual !== null && met.monthActual !== undefined
          ? formatCents(met.monthActual)
          : '$0.00';

        // Standalone Item Amount Due & Due Date status pill for instant scanning
        const itemDueInfo = !hasSubs ? getCategoryEffectiveDueInfo(cat, activeMonth) : { dueCents: null, source: 'none', cardCount: 0, cardUnpaidCents: 0 };
        const itemDueCents = itemDueInfo.dueCents;
        const itemPaidCents = cat.monthlyActualsCents ? cat.monthlyActualsCents[activeMonth] : null;
        const itemIsPaid = itemPaidCents !== null && itemPaidCents !== undefined;
        const itemIsAuto = normalizePaymentMethod(cat.paymentMethod) === 'auto';
        const itemDueFormatted = formatDueDateForMonth(cat.dueDay, activeYear, activeMonth);
        const itemFreq = normalizeFrequency(cat.frequency);
        const itemScheduledHere = isBillScheduledForMonth(cat, activeMonth) || (itemDueCents !== null && itemDueCents !== undefined && itemDueCents > 0);
        let itemDueBadgeHtml = '';
        if (!hasSubs) {
          if (itemDueInfo.source === 'card') {
            // Credit Card Due pill is already displayed right next to Spent on the category card
            itemDueBadgeHtml = '';
          } else if (itemOverdue) {
            itemDueBadgeHtml = `<span class="due-pill-badge is-overdue num">Overdue${itemDueCents ? ` ${formatCents(itemDueCents)}` : ''}${itemDueFormatted ? ` • ${itemDueFormatted}` : ''}</span>`;
          } else if (itemIsPaid) {
            itemDueBadgeHtml = `<span class="due-pill-badge is-paid num">Paid ${formatCents(itemPaidCents)}${itemIsAuto ? ' • ⚡ Auto' : ''}${itemDueFormatted ? ` • Due ${itemDueFormatted}` : ''}</span>`;
          } else if (!itemScheduledHere && itemFreq !== 'monthly') {
            const schedSummary = formatBillScheduleSummary(cat, activeYear, activeMonth);
            itemDueBadgeHtml = `<span class="due-pill-badge is-neutral">${itemIsAuto ? '⚡ Auto • ' : ''}${escapeHtml(schedSummary)}</span>`;
          } else if (itemDueCents !== null && itemDueCents !== undefined && itemDueCents > 0) {
            const schedSuffix = itemDueInfo.source === 'scheduled' ? ' (sched)' : '';
            const clsMod = itemIsAuto ? ' is-auto' : '';
            const prefix = itemIsAuto ? '⚡ Auto • ' : '✋ Manual • ';
            itemDueBadgeHtml = `<span class="due-pill-badge${clsMod} num">${prefix}Due ${formatCents(itemDueCents)}${schedSuffix}${itemDueFormatted ? ` • ${itemDueFormatted}` : ''}</span>`;
          } else if (itemIsAuto) {
            const schedSummary = formatBillScheduleSummary(cat, activeYear, activeMonth);
            itemDueBadgeHtml = `<span class="due-pill-badge is-auto">⚡ Auto${schedSummary ? ` • ${escapeHtml(schedSummary)}` : ''}</span>`;
          } else if (itemDueFormatted || itemFreq !== 'monthly') {
            const schedSummary = formatBillScheduleSummary(cat, activeYear, activeMonth);
            itemDueBadgeHtml = `<span class="due-pill-badge is-neutral">✋ Manual${schedSummary ? ` • ${escapeHtml(schedSummary)}` : ''}</span>`;
          }
        }

        // Inline editable Receipt pills on ALL categories (both standalone and sub-item categories)
        let receiptPillsHtml = '';
        {
          const combinedReceiptItems = [];
          if (hasSubs) {
            for (const sub of subs) {
              const sEntries = getSubItemMonthEntries(sub, activeMonth);
              const sPaid = sub.monthlyActualsCents ? sub.monthlyActualsCents[activeMonth] : null;
              if (sEntries.length === 0 && sPaid !== null && sPaid !== undefined && sPaid !== 0) {
                sEntries.push({
                  id: uid('ent'),
                  amountCents: sPaid,
                  label: 'Payment',
                  payType: 'paid'
                });
              }
              for (const ent of sEntries) {
                combinedReceiptItems.push({ subId: sub.id, subName: sub.name, ent });
              }
            }
            for (const ent of monthEntries) {
              combinedReceiptItems.push({ subId: null, subName: '', ent });
            }
          } else {
            if (monthEntries.length === 0 && itemPaidCents !== null && itemPaidCents !== undefined && itemPaidCents !== 0) {
              monthEntries.push({
                id: uid('ent'),
                amountCents: itemPaidCents,
                label: 'Payment',
                payType: 'paid'
              });
            }
            for (const ent of monthEntries) {
              combinedReceiptItems.push({ subId: null, subName: '', ent });
            }
          }

          const rememberedStores = getRememberedStoresForCategory(cat);
          const datalistId = `storeList_${cat.id}`;
          const storeDatalistHtml = rememberedStores.length > 0
            ? `<datalist id="${datalistId}">${rememberedStores.map((st) => `<option value="${escapeHtml(st)}"></option>`).join('')}</datalist>`
            : '';
          const isManagingStores = managingRecentStoresCatId === cat.id;
          const storeManageBoxHtml = (rememberedStores.length > 0 && isManagingStores)
            ? `<div class="store-manage-box" data-store-manage-box="${cat.id}">
                <div class="muted" style="font-size:11px;">Fix a typo or remove an unwanted name from <strong>Recent</strong> (updates matching receipts in ${escapeHtml(cat.name)}):</div>
                ${rememberedStores.map((st) => `
                  <div class="store-manage-row" data-store-row>
                    <input type="text" data-store-rename-inp value="${escapeHtml(st)}" aria-label="Edit store name ${escapeHtml(st)}">
                    <button type="button" class="store-manage-btn is-rename" data-rename-store-cat="${cat.id}" data-old-store="${escapeHtml(st)}">✓ Save</button>
                    <button type="button" class="store-manage-btn is-remove" data-remove-store-cat="${cat.id}" data-old-store="${escapeHtml(st)}" title="Remove from Recent list">🗑</button>
                  </div>`).join('')}
              </div>`
            : '';

          const storeChipsRowHtml = rememberedStores.length > 0
            ? `<div class="store-suggest-row">
                <span class="store-suggest-label">Recent:</span>
                ${rememberedStores.map((st) => `<button type="button" class="store-pick-chip" data-pick-store="${escapeHtml(st)}">${escapeHtml(st)}</button>`).join('')}
                <button type="button" class="store-manage-toggle${isManagingStores ? ' is-active' : ''}" data-toggle-manage-stores="${cat.id}">${isManagingStores ? 'Done' : '✎ Edit List'}</button>
              </div>
              ${storeManageBoxHtml}`
            : '';

          let activeReceiptEditorHtml = '';
          let ccUnpaidInMenuCount = 0;

          const sortedReceiptItems = combinedReceiptItems.map((item, idx) => ({ item, idx })).sort((a, b) => compareEntriesByDate(a.item.ent, b.item.ent, 'asc', a.idx, b.idx)).map((x) => x.item);
          const dropdownRowsHtml = sortedReceiptItems.map((item, eIdx) => {
            const ent = item.ent;
            const entLabel = (ent.label || '').trim() || `Receipt #${eIdx + 1}`;
            const entAmt = ent.amountCents || 0;
            const entPayType = normalizeEntryPayType(ent.payType);
            const isCardUnpaid = entPayType === 'card';
            const isHsaEntry = entPayType === 'hsa';
            if (isCardUnpaid) ccUnpaidInMenuCount++;

            const isEditingThisEnt = activeInlinePill
              && activeInlinePill.kind === 'entry'
              && activeInlinePill.catId === cat.id
              && activeInlinePill.itemId === ent.id;

            if (isEditingThisEnt) {
              activeReceiptEditorHtml = `
                <div class="inline-pill-editor" style="margin-top:8px;" data-inline-editor="entry" data-cat-id="${cat.id}" data-sub-id="${item.subId || ''}" data-ent-id="${ent.id}">
                  ${storeDatalistHtml}
                  <div class="inline-pill-editor-grid">
                    <input type="text" class="inline-pill-name-inp" data-inl-ent-label list="${datalistId}" value="${escapeHtml(ent.label || '')}" placeholder="Store / receipt name" aria-label="Receipt name">
                    <div class="inline-pill-amt-wrap">
                      <span class="entry-prefix" style="left:7px;">$</span>
                      <input type="text" class="num" inputmode="decimal" data-inl-ent-amt value="${escapeHtml((entAmt / 100).toFixed(2))}" placeholder="0.00" aria-label="Receipt amount">
                    </div>
                  </div>
                  <input type="text" class="inline-pill-name-inp" data-inl-ent-note value="${escapeHtml(ent.note || '')}" placeholder="Note / purchase description (optional)" aria-label="Receipt note">
                  <div class="pay-type-toggle-row" data-paytype-group>
                    <input type="hidden" data-inl-ent-paytype value="${entPayType}">
                    <button type="button" class="pay-type-pill${isCardUnpaid ? ' active-card' : ''}" data-set-paytype="card">💳 Credit Card (Unpaid)</button>
                    <button type="button" class="pay-type-pill${entPayType === 'paid' ? ' active-paid' : ''}" data-set-paytype="paid">✓ Paid (Cash/Bank)</button>
                    <button type="button" class="pay-type-pill${isHsaEntry ? ' active-hsa' : ''}" data-set-paytype="hsa">🏥 HSA</button>
                  </div>
                  <div class="inline-card-picker-wrap" data-inl-card-wrap style="display:${isCardUnpaid ? 'flex' : 'none'};">
                    <input type="text" data-inl-ent-card value="${escapeHtml(ent.cardName || '')}" placeholder="Credit card (e.g., Amex, Costco Visa)" aria-label="Credit card name">
                    <div class="store-suggest-row">
                      <span class="store-suggest-label">Card:</span>
                      ${getCreditCardList().map((cName) => `<button type="button" class="card-pick-chip${String(ent.cardName || '').trim().toLowerCase() === cName.toLowerCase() ? ' is-selected' : ''}" data-inl-pick-card="${escapeHtml(cName)}">${escapeHtml(cName)}</button>`).join('')}
                    </div>
                  </div>
                  ${storeChipsRowHtml}
                  <div class="inline-pill-editor-actions">
                    <button type="button" class="inline-pill-mini-btn is-save" data-inl-save-ent="${cat.id}" data-sub-id="${item.subId || ''}" data-ent-id="${ent.id}">✓ Save</button>
                    <button type="button" class="inline-pill-mini-btn" data-inl-cancel>Cancel</button>
                    <button type="button" class="inline-pill-mini-btn is-del" data-inl-del-ent="${cat.id}" data-sub-id="${item.subId || ''}" data-ent-id="${ent.id}" style="margin-left:auto;" title="Delete receipt">🗑</button>
                  </div>
                </div>`;
            }

            const rowStateCls = isCardUnpaid ? 'is-card-unpaid' : (isHsaEntry ? 'is-hsa' : 'is-paid');
            const cardLblText = (ent.cardName || '').trim();
            const statusBadgeHtml = isCardUnpaid
              ? `<span class="receipt-dd-status is-card">💳 ${escapeHtml(cardLblText || 'Card')}</span>`
              : (isHsaEntry
                ? `<span class="receipt-dd-status is-hsa">🏥 HSA</span>`
                : `<span class="receipt-dd-status is-paid">✓ Paid${cardLblText ? ` (${escapeHtml(cardLblText)})` : ''}</span>`);
            const dateBadgeTxt = formatReceiptDateShort(ent.receiptDate);
            const dateBadgeHtml = dateBadgeTxt ? `<span class="receipt-date-badge num">📅 ${escapeHtml(dateBadgeTxt)}</span>` : '';
            const refundTagHtml = entAmt < 0 ? `<span class="receipt-refund-badge">↩ Refund</span>` : '';
            const subTagHtml = item.subName ? `<span class="receipt-sub-tag">${escapeHtml(item.subName)}</span>` : '';
            const rowHint = isCardUnpaid
              ? 'Credit Card charge (unpaid) — tap to edit or mark paid'
              : (isHsaEntry ? 'Paid from HSA bucket (not counted in living budget) — tap to edit' : 'Paid — tap to edit');

            return `
              <button type="button" class="receipt-dd-row ${rowStateCls}" data-edit-ent-pill="${cat.id}" data-sub-id="${item.subId || ''}" data-ent-id="${ent.id}" title="${rowHint}" role="menuitem">
                <div class="receipt-dd-left">
                  <div class="receipt-dd-top">
                    ${dateBadgeHtml}
                    ${statusBadgeHtml}
                    ${refundTagHtml}
                    ${subTagHtml}
                    <span class="receipt-dd-store">${escapeHtml(entLabel)}</span>
                  </div>
                  ${ent.note ? `<div class="receipt-dd-note">📝 ${escapeHtml(ent.note)}</div>` : ''}
                </div>
                <div class="receipt-dd-right num">
                  <span>${formatCents(entAmt)}</span>
                  <span class="receipt-dd-edit-btn">✎ Edit</span>
                </div>
              </button>`;
          }).join('');

          const isReceiptsOpen = openReceiptsMenuCatId === cat.id;
          const ccBadgeHtml = ccUnpaidInMenuCount > 0
            ? `<span class="receipts-trigger-cc-badge num">💳 ${ccUnpaidInMenuCount} card</span>`
            : '';

          receiptPillsHtml = combinedReceiptItems.length > 0
            ? `
              <div class="receipts-dropdown-wrap" data-receipts-menu-wrap="${cat.id}">
                <button type="button" class="receipts-dropdown-trigger${isReceiptsOpen ? ' is-open' : ''}" data-toggle-receipts-menu="${cat.id}" aria-haspopup="true" aria-expanded="${isReceiptsOpen ? 'true' : 'false'}">
                  <span class="receipts-trigger-left">
                    <span>🧾 Receipts (${combinedReceiptItems.length})</span>
                    ${ccBadgeHtml}
                  </span>
                  <span class="receipts-trigger-caret">${isReceiptsOpen ? '▲' : '▾'}</span>
                </button>
                <div class="receipts-dropdown-menu" data-receipts-menu="${cat.id}" role="menu" style="display:${isReceiptsOpen ? 'flex' : 'none'};">
                  ${dropdownRowsHtml}
                </div>
              </div>
              ${activeReceiptEditorHtml}`
            : '';
        }

        let drawerHtml = '';
        if (isOpen) {
          const cells = MONTHS.map((mk, idx) => {
            const v = cat.monthlyActualsCents ? cat.monthlyActualsCents[mk] : null;
            const isAct = mk === activeMonth ? ' active-month' : '';
            return `<button type="button" class="m-cell${isAct}" data-jump-month="${mk}"><span class="ml">${MONTH_SHORT[idx]}</span><span class="mv num">${v !== null && v !== undefined ? formatCents(v) : '—'}</span></button>`;
          }).join('');

          drawerHtml = `
            <div class="audit-drawer">
              <div class="drawer-header">
                <span>12-Month Audit Trail (tap any month to jump)</span>
                <span class="num">${met.pctUsed.toFixed(1)}% used</span>
              </div>
              <div class="month-grid-12">${cells}</div>
              ${currentNote ? `<div class="drawer-note">📝 ${mLabel} note: ${escapeHtml(currentNote)}</div>` : ''}
              <div class="drawer-actions">
                ${!hasSubs ? `<button type="button" class="btn btn-outline btn-sm" data-open-entries="${cat.id}">📅 Bill Schedule</button>` : ''}
                <button type="button" class="btn btn-outline btn-sm" data-open-subitems="${cat.id}">📂 All Sub-Items</button>
                <button type="button" class="btn btn-outline btn-sm" data-edit-cat="${cat.id}">✏ Edit</button>
                <button type="button" class="btn btn-outline btn-sm" data-clear-month="${cat.id}">Clear ${MONTH_SHORT[mIdx]}</button>
              </div>
            </div>`;
        }

        const ccCatForSub = hasSubs ? getCategoryMonthCardUnpaidCents(cat, activeMonth) : { unpaidCents: 0, count: 0 };
        const entryControlsHtml = hasSubs
          ? `
            <div class="month-entry-row">
              <div class="entry-input-wrap">
                <span class="entry-prefix">$</span>
                <input type="text" class="month-input num rollup-readonly" inputmode="decimal" value="${escapeHtml(inputVal)}" placeholder="${unpaidSubsDueCents > 0 ? `Due: ${formatCents(unpaidSubsDueCents)} (Tap a pill below)` : `Tap a sub-item pill below`}" readonly data-open-subitems="${cat.id}">
              </div>
              <button type="button" class="icon-btn${hasOverdueSub ? ' is-overdue' : ''}" data-open-subitems="${cat.id}" title="Full sub-item schedule & settings">${subBtnLabel}</button>
            </div>
            ${ccCatForSub.count > 0 ? `<div class="subitem-hint"><span>💳 Credit Card Unpaid in ${MONTH_SHORT[mIdx]}: <strong class="num">${formatCents(ccCatForSub.unpaidCents)}</strong> (${ccCatForSub.count} ${ccCatForSub.count === 1 ? 'receipt' : 'receipts'})</span></div>` : ''}
            ${unpaidSubsDueCents > 0 ? `<div class="subitem-hint"><span>Unpaid Amount Due across sub-items: <strong class="num">${formatCents(unpaidSubsDueCents)}</strong></span></div>` : ''}
            <div class="inline-pills-wrap">${subChipsPreview}${addSubInlineHtml}</div>
            ${receiptPillsHtml}`
          : `
            <div class="cat-current-total-row">
              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                ${(() => {
                  const ccCat = getCategoryMonthCardUnpaidCents(cat, activeMonth);
                  const totalChargedCents = (met.monthActual !== null && met.monthActual !== undefined) ? met.monthActual : 0;
                  const cashPaidCents = Math.max(0, totalChargedCents - ccCat.unpaidCents);
                  if (ccCat.count > 0) {
                    return `
                      <span>
                        <span class="cat-current-total-label">${MONTH_SHORT[mIdx]} Spent: </span>
                        <span class="cat-current-total-val num">${formatCents(totalChargedCents)}</span>
                      </span>
                      <span class="cat-cc-unpaid-tag num">💳 Card Due: ${formatCents(ccCat.unpaidCents)}${cashPaidCents > 0 ? ` • Paid: ${formatCents(cashPaidCents)}` : ''}</span>`;
                  }
                  return `
                    <span>
                      <span class="cat-current-total-label">${MONTH_SHORT[mIdx]} Paid: </span>
                      <span class="cat-current-total-val num">${currentMonthDisplay}</span>
                    </span>`;
                })()}
                ${(() => {
                  const hsaCat = getCategoryMonthHsaCents(cat, activeMonth);
                  return hsaCat.count > 0
                    ? `<span class="cat-hsa-tag num" title="Paid from HSA bucket (excluded from budget)">🏥 HSA: ${formatCents(hsaCat.hsaCents)}</span>`
                    : '';
                })()}
                ${itemDueBadgeHtml}
                ${(() => {
                  if (!isItemBillPayer(cat) || (met.monthActual !== null && met.monthActual !== undefined)) return '';
                  const bpSched = isBillPayerScheduledForMonth(cat, activeMonth);
                  const bpWarn = isBillPayerWarningActive(cat, activeYear, activeMonth, false, false);
                  return `<button type="button" class="bp-check-btn${bpSched ? ' is-checked' : (bpWarn ? ' is-warn' : '')}" data-toggle-cat-bp="${cat.id}" title="Mark whether this bill is scheduled in Credit Union Bill Payer for ${escapeHtml(mLabel)}">${bpSched ? '✓ Set in Bill Payer' : '☐ Set in Bill Payer'}</button>`;
                })()}
              </div>
              <div style="display:flex; align-items:center; gap:6px;">
                <button type="button" class="entries-pill-btn${itemOverdue ? ' is-overdue' : ''} num" data-open-entries="${cat.id}" title="Set Amount Due, Due Date, or Billing Frequency">
                  📅 Due / Schedule
                </button>
                <button type="button" class="icon-btn" data-open-subitems="${cat.id}" title="Split into named sub-items">${subBtnLabel}</button>
              </div>
            </div>
            ${receiptPillsHtml}`;

        const catSummaryMetaText = met.usePriorReserve
          ? `Starting: ${formatCents(met.priorReserveCents)} • Drawn YTD: ${formatCents(met.ytdActual)}`
          : `Annual: ${formatCents(met.annual)} • Mo target: ${formatCents(met.monthlyTarget)} • YTD Paid: ${formatCents(met.ytdActual)}`;
        const catSummaryHint = met.usePriorReserve
          ? `Drawn YTD: ${formatCents(met.ytdActual)}`
          : `YTD: ${formatCents(met.ytdActual)} / ${formatCents(met.annual)}`;

        html += `
          <div class="cat-card">
            <div class="cat-top">
              <div class="cat-title-wrap">
                ${(() => {
                  const bpWarnSubCount = hasSubs ? subs.filter((s) => isBillPayerWarningActive(s, activeYear, activeMonth, true, false)).length : 0;
                  const catBpWarn = !hasSubs && isBillPayerWarningActive(cat, activeYear, activeMonth, false, false);
                  const bpBadgeHtml = bpWarnSubCount > 0
                    ? ` <span class="badge-bp-warn">⚠️ ${bpWarnSubCount} Bill Payer not set</span>`
                    : (catBpWarn ? ` <span class="badge-bp-warn">⚠️ Not set in Bill Payer</span>` : '');
                  return `<h3 class="cat-name">${escapeHtml(cat.name)}${!hasSubs ? ` ${buildAutoFundedBadgeHtml(cat)}` : ''}${met.usePriorReserve ? ' <span class="badge-reserve">Prior-Yr Reserve</span>' : ''}${cat.rollover ? ' <span class="badge-mini">Rollover</span>' : ''}${cat.flexiblePacing ? ' <span class="badge-mini">Annual Pace</span>' : ''}${hasSubs ? ` <span class="badge-mini${hasOverdueSub ? ' is-overdue' : ''}">${subs.length} sub-items</span>` : ''}${hasOverdueSub ? ` <span class="badge-manual-overdue">${overdueSubCount} overdue</span>` : (itemOverdue ? ` <span class="badge-manual-overdue">Overdue</span>` : (unpaidManualCount > 0 ? ` <span class="badge-manual-due">${unpaidManualCount} manual due</span>` : ''))}${bpBadgeHtml}</h3>`;
                })()}
              </div>
              <div class="cat-top-actions">
                <button type="button" class="btn btn-outline btn-sm" data-edit-cat="${cat.id}" title="Edit ${escapeHtml(cat.name)}">✏ Edit</button>
                <button type="button" class="btn btn-primary btn-sm cat-receipt-btn" data-cat-add-receipt="${cat.id}" title="Log receipt for ${escapeHtml(cat.name)}">🧾 + Receipt</button>
                <button type="button" class="icon-btn" data-toggle-drawer="${cat.id}" aria-label="Toggle 12-month audit">${isOpen ? '▲' : '▼'}</button>
              </div>
            </div>
            ${entryControlsHtml}
            <div class="progress-track">
              <div class="progress-fill ${fillClass}" style="width:${barW}%;"></div>
            </div>
            <details class="tile-summary-shelf">
              <summary class="tile-summary-toggle">
                <span class="tile-summary-label"><span class="tile-summary-caret">▸</span> Summary</span>
                <span class="tile-summary-hint num">${catSummaryHint}</span>
              </summary>
              <div class="tile-summary-body">
                <div class="cat-meta num">${catSummaryMetaText}${met.nextYearReserveCents > 0 ? ` • Next-Yr Set-Aside: ${formatCents(met.nextYearReserveCents)}/yr` : ''}</div>
                ${cat.description ? `<div class="cat-desc-note">📝 ${escapeHtml(cat.description)}</div>` : ''}
                <div class="variance-row">${moPill}${ytdPill}${remPill}${uncoveredPill}${savCoverPill}${nextResPill}${adjPill}</div>
              </div>
            </details>
            ${drawerHtml}
          </div>`;
      }
      html += `</div>`;
    }
    container.innerHTML = html;
  }


  // ---- Centralized Global Receipt & Multi-Category Split Receipt Engine ----
  function splitReceiptTargetVal(targetVal) {
    const parts = String(targetVal || '').split('::');
    return { catId: parts[0] || '', subId: parts[1] || '' };
  }

  function composeReceiptTargetVal(catId, subId) {
    if (!catId) return '';
    return subId ? `${catId}::${subId}` : catId;
  }

  function formatReceiptTargetLabel(targetVal) {
    const res = resolveReceiptTarget(targetVal);
    if (!res) return 'Select category...';
    return res.label;
  }

  function syncGlobalSingleTargetButton() {
    const lbl = $('grSingleTargetLabel');
    if (lbl) lbl.textContent = formatReceiptTargetLabel(globalSingleTargetVal);
  }

  function syncGlobalSplitRemTargetButton() {
    const lbl = $('grSplitRemTargetBtnLabel');
    if (lbl) lbl.textContent = formatReceiptTargetLabel(globalSplitRemTargetVal);
  }

  function getFirstReceiptTargetValue(preferredCatId = null) {
    const yearObj = ensureYearObj(activeYear);
    const stdCats = (yearObj.categories || []).filter((c) => !isLoanCategory(c));
    if (stdCats.length === 0) return '';
    let cat = preferredCatId ? stdCats.find((c) => c.id === preferredCatId) : null;
    if (!cat) cat = stdCats[0];
    const subs = getCategorySubItems(cat);
    return subs.length > 0 ? `${cat.id}::${subs[0].id}` : cat.id;
  }

  function resolveReceiptTarget(targetVal) {
    const yearObj = ensureYearObj(activeYear);
    if (!targetVal) return null;
    const parts = String(targetVal).split('::');
    const cat = (yearObj.categories || []).find((c) => c.id === parts[0]);
    if (!cat) return null;
    if (parts.length > 1 && parts[1]) {
      const sub = getCategorySubItems(cat).find((s) => s.id === parts[1]);
      if (sub) return { cat, sub, label: `${cat.name} → ${sub.name}` };
    }
    return { cat, sub: null, label: cat.name };
  }

  function getCurrentTargetValForRtpContext() {
    if (!rtpContext) return '';
    if (rtpContext.kind === 'single') return globalSingleTargetVal;
    if (rtpContext.kind === 'rem') return globalSplitRemTargetVal;
    if (rtpContext.kind === 'line') {
      const line = globalSplitLines.find((l) => l.id === rtpContext.lineId);
      return line ? line.targetVal : '';
    }
    return '';
  }

  function setRtpTriggerExpanded(ctx, expanded) {
    if (!ctx) return;
    if (ctx.kind === 'single' && $('btnGrSingleTarget')) {
      $('btnGrSingleTarget').setAttribute('aria-expanded', expanded ? 'true' : 'false');
    } else if (ctx.kind === 'rem' && $('btnGrSplitRemTarget')) {
      $('btnGrSplitRemTarget').setAttribute('aria-expanded', expanded ? 'true' : 'false');
    }
  }

  function closeReceiptTargetPicker() {
    setRtpTriggerExpanded(rtpContext, false);
    rtpContext = null;
    rtpClosing = false;
    const modal = $('modalReceiptTargetPicker');
    if (modal) modal.classList.remove('open');
  }

  function applyReceiptTargetSelection(targetVal) {
    if (!rtpContext || rtpClosing) return;
    rtpClosing = true;
    const ctx = rtpContext;
    if (ctx.kind === 'single') {
      globalSingleTargetVal = targetVal;
      syncGlobalSingleTargetButton();
      const res = resolveReceiptTarget(globalSingleTargetVal);
      if (!editingReceiptContext && res && res.cat) {
        setGlobalReceiptPayTypeUI(getCategoryDefaultPayType(res.cat));
      }
    } else if (ctx.kind === 'rem') {
      globalSplitRemTargetVal = targetVal;
      syncGlobalSplitRemTargetButton();
      updateSplitReceiptCalculations();
    } else if (ctx.kind === 'line') {
      const line = globalSplitLines.find((l) => l.id === ctx.lineId);
      if (line) {
        line.targetVal = targetVal;
        renderSplitLinesUI();
        updateSplitReceiptCalculations();
      }
    }
    closeReceiptTargetPicker();
  }

  function renderRtpCategoriesStep() {
    const titleEl = $('rtpTitle');
    const subEl = $('rtpSubtitle');
    const bodyEl = $('rtpBody');
    const backBtn = $('btnRtpBack');
    if (!bodyEl) return;

    if (titleEl) titleEl.textContent = 'Select Category';
    if (subEl) subEl.textContent = 'Categories with sub-items show a count (N) and open radio choices next.';
    if (backBtn) backBtn.style.display = 'none';

    const yearObj = ensureYearObj(activeYear);
    const stdCats = (yearObj.categories || []).filter((c) => !isLoanCategory(c));
    if (stdCats.length === 0) {
      bodyEl.innerHTML = '<div class="muted" style="font-size:13px; padding:8px 2px;">No budget categories available yet.</div>';
      return;
    }

    const currentVal = getCurrentTargetValForRtpContext();
    const { catId: curCatId, subId: curSubId } = splitReceiptTargetVal(currentVal);

    const rtpQ = ($('rtpFindInput') ? $('rtpFindInput').value : '').trim();
    if ($('btnClearRtpFind')) $('btnClearRtpFind').style.display = rtpQ ? 'inline-flex' : 'none';
    const filteredRtpCats = rtpQ ? stdCats.filter((c) => matchesCategoryFind(c, rtpQ)) : stdCats;
    if (filteredRtpCats.length === 0) {
      bodyEl.innerHTML = `<div class="muted" style="font-size:13px; padding:12px 4px;">No categories match "<strong>${escapeHtml(rtpQ)}</strong>".</div>`;
      return;
    }

    const groups = new Map();
    for (const c of filteredRtpCats) {
      const g = (c.group || 'General').trim() || 'General';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(c);
    }

    let html = '';
    for (const [gName, gCats] of groups.entries()) {
      html += `<div class="rtp-group-label">${escapeHtml(gName)}</div>`;
      for (const c of gCats) {
        const subs = getCategorySubItems(c);
        const isCurCat = c.id === curCatId;
        const curSubObj = (isCurCat && curSubId) ? subs.find((s) => s.id === curSubId) : null;
        const countHtml = subs.length > 0 ? `<span class="rtp-sub-count num">(${subs.length})</span>` : '';
        const curHintHtml = curSubObj
          ? `<span class="rtp-cat-current">Selected: ${escapeHtml(curSubObj.name)}</span>`
          : '';
        const rightHtml = subs.length > 0
          ? `<span class="rtp-cat-arrow" aria-hidden="true">›</span>`
          : (isCurCat ? `<span class="rtp-cat-check" aria-hidden="true">✓</span>` : '');
        html += `
          <button type="button" class="rtp-cat-btn${isCurCat ? ' is-selected' : ''}" data-rtp-cat-id="${escapeHtml(c.id)}">
            <span class="rtp-cat-main">
              <span class="rtp-cat-name-row"><span>${escapeHtml(c.name)}</span>${countHtml}</span>
              ${curHintHtml}
            </span>
            ${rightHtml}
          </button>`;
      }
    }
    bodyEl.innerHTML = html;
    bodyEl.scrollTop = 0;
  }

  function renderRtpSubItemsStep(catId) {
    const titleEl = $('rtpTitle');
    const subEl = $('rtpSubtitle');
    const bodyEl = $('rtpBody');
    const backBtn = $('btnRtpBack');
    if (!bodyEl) return;

    const yearObj = ensureYearObj(activeYear);
    const cat = (yearObj.categories || []).find((c) => c.id === catId);
    const subs = cat ? getCategorySubItems(cat) : [];
    if (!cat || subs.length === 0) {
      renderRtpCategoriesStep();
      return;
    }

    if (rtpContext) rtpContext.activeCatId = catId;
    if (titleEl) titleEl.textContent = cat.name;
    if (subEl) subEl.textContent = `Choose one sub-item (${subs.length}) — tapping selects it immediately.`;
    if (backBtn) backBtn.style.display = 'inline-flex';

    const { catId: curCatId, subId: curSubId } = splitReceiptTargetVal(getCurrentTargetValForRtpContext());
    const rtpQ = ($('rtpFindInput') ? $('rtpFindInput').value : '').trim().toLowerCase();
    if ($('btnClearRtpFind')) $('btnClearRtpFind').style.display = rtpQ ? 'inline-flex' : 'none';
    const filteredSubs = rtpQ
      ? subs.filter((s) => (s.name || '').toLowerCase().includes(rtpQ) || (s.note || s.description || '').toLowerCase().includes(rtpQ))
      : subs;
    if (filteredSubs.length === 0) {
      bodyEl.innerHTML = `<div class="muted" style="font-size:13px; padding:12px 4px;">No sub-items match "<strong>${escapeHtml(rtpQ)}</strong>".</div>`;
      return;
    }

    bodyEl.innerHTML = filteredSubs.map((sub) => {
      const isSelected = curCatId === cat.id && curSubId === sub.id;
      const noteText = (sub.note || sub.description || '').trim();
      return `
        <label class="rtp-radio-row${isSelected ? ' is-selected' : ''}" data-rtp-sub-id="${escapeHtml(sub.id)}" data-rtp-parent-id="${escapeHtml(cat.id)}">
          <input type="radio" name="rtpSubRadio" value="${escapeHtml(sub.id)}"${isSelected ? ' checked' : ''}>
          <span class="rtp-radio-text">
            <span class="rtp-radio-name">${escapeHtml(sub.name)}</span>
            ${noteText ? `<span class="rtp-radio-note">${escapeHtml(noteText)}</span>` : ''}
          </span>
        </label>`;
    }).join('');
    bodyEl.scrollTop = 0;
  }

  function openReceiptTargetPicker(ctx) {
    rtpClosing = false;
    rtpContext = { ...ctx, activeCatId: null };
    if ($('rtpFindInput')) $('rtpFindInput').value = '';
    if ($('btnClearRtpFind')) $('btnClearRtpFind').style.display = 'none';
    setRtpTriggerExpanded(rtpContext, true);
    renderRtpCategoriesStep();
    const modal = $('modalReceiptTargetPicker');
    if (modal) modal.classList.add('open');
  }

  function renderGlobalRecentStoresUI() {
    const stores = getAllRememberedStores();
    const wrap = $('grRecentStoresWrap');
    if (!wrap) return;
    if (stores.length === 0) {
      wrap.innerHTML = '';
      return;
    }
    const curVal = ($('grStoreInput') ? $('grStoreInput').value : '').trim().toLowerCase();
    const storeOptsHtml = stores
      .map((st) => `<option value="${escapeHtml(st)}"${curVal === st.toLowerCase() ? ' selected' : ''}>${escapeHtml(st)}</option>`)
      .join('');
    const manageBox = managingGlobalStores
      ? `<div class="store-manage-box" style="margin-top:6px;">
          <div class="muted" style="font-size:11px;">Fix a typo or remove an unwanted name from your saved store list (updates matching receipts across all categories):</div>
          ${stores.map((st) => `
            <div class="store-manage-row" data-gr-store-row>
              <input type="text" data-gr-store-rename-inp value="${escapeHtml(st)}" aria-label="Edit store name ${escapeHtml(st)}">
              <button type="button" class="store-manage-btn is-rename" data-gr-rename-store="${escapeHtml(st)}">✓ Save</button>
              <button type="button" class="store-manage-btn is-remove" data-gr-remove-store="${escapeHtml(st)}" title="Remove from saved store list">🗑</button>
            </div>`).join('')}
        </div>`
      : '';
    wrap.innerHTML = `
      <div class="gr-store-picker-row">
        <select id="grStoreSelect" class="gr-store-select" aria-label="Saved stores alphabetical list">
          <option value="">— Saved Stores A–Z (${stores.length}) —</option>
          ${storeOptsHtml}
        </select>
        <button type="button" class="store-manage-toggle${managingGlobalStores ? ' is-active' : ''}" data-gr-toggle-manage>${managingGlobalStores ? 'Done' : '✎ Edit List'}</button>
      </div>
      ${manageBox}`;
  }

  function renderGlobalCreditCardsUI() {
    const cards = getCreditCardList();
    const wrap = $('grCardChipsWrap');
    if (!wrap) return;
    const curVal = ($('grCardInput') ? $('grCardInput').value : '').trim().toLowerCase();
    const manageBox = managingGlobalCards
      ? `<div class="store-manage-box" style="margin-top:6px;">
          <div class="muted" style="font-size:11px;">Rename or remove saved credit cards (renaming updates matching receipts across all categories). To add a new card, type its name above and save a receipt:</div>
          ${cards.map((c) => `
            <div class="store-manage-row" data-gr-card-row>
              <input type="text" data-gr-card-rename-inp value="${escapeHtml(c)}" aria-label="Edit card name ${escapeHtml(c)}">
              <button type="button" class="store-manage-btn is-rename" data-gr-rename-card="${escapeHtml(c)}">✓ Save</button>
              <button type="button" class="store-manage-btn is-remove" data-gr-remove-card="${escapeHtml(c)}" title="Remove card from list">🗑</button>
            </div>`).join('')}
        </div>`
      : '';
    wrap.innerHTML = `
      <div class="store-suggest-row">
        <span class="store-suggest-label">Cards:</span>
        ${cards.map((c) => `<button type="button" class="card-pick-chip${curVal === c.toLowerCase() ? ' is-selected' : ''}" data-gr-pick-card="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('')}
        <button type="button" class="store-manage-toggle${managingGlobalCards ? ' is-active' : ''}" data-gr-toggle-manage-cards>${managingGlobalCards ? 'Done' : '✎ Edit Cards'}</button>
      </div>
      ${manageBox}`;
  }

  function setGlobalReceiptPayTypeUI(payType) {
    const chosen = normalizeEntryPayType(payType);
    $('grPayTypeInput').value = chosen;
    const grp = $('grPayTypeGroup');
    if (grp) {
      grp.querySelectorAll('[data-set-paytype]').forEach((btn) => {
        btn.classList.remove('active-card', 'active-paid', 'active-hsa');
        if (btn.dataset.setPaytype === chosen) {
          btn.classList.add(chosen === 'card' ? 'active-card' : (chosen === 'hsa' ? 'active-hsa' : 'active-paid'));
        }
      });
    }
    const cardWrap = $('grCardPickerWrap');
    if (cardWrap) {
      cardWrap.style.display = chosen === 'card' ? 'block' : 'none';
    }
  }

  function setGlobalReceiptMode(mode) {
    globalReceiptMode = mode === 'split' ? 'split' : 'single';
    $('btnReceiptModeSingle').classList.toggle('active', globalReceiptMode === 'single');
    $('btnReceiptModeSplit').classList.toggle('active', globalReceiptMode === 'split');
    $('grSinglePanel').style.display = globalReceiptMode === 'single' ? 'block' : 'none';
    $('grSplitPanel').style.display = globalReceiptMode === 'split' ? 'block' : 'none';
    $('btnSaveGlobalReceipt').textContent = editingReceiptContext
      ? '✓ Save Changes'
      : (globalReceiptMode === 'split' ? '✓ Save Split Receipt' : (globalSingleSign === 'refund' ? '↩ Save Refund' : '✓ Save Receipt'));
    if (globalReceiptMode === 'split') {
      if (globalSplitLines.length === 0) {
        globalSplitLines.push({
          id: uid('spl'),
          targetVal: getFirstReceiptTargetValue(null),
          rawExpr: '',
          taxable: true
        });
      }
      renderSplitLinesUI();
      updateSplitReceiptCalculations();
    } else {
      updateSingleReceiptMathPreview();
    }
  }

  function computeSingleReceiptAmountWithOptionalTax() {
    const raw = ($('grSingleAmountInput') ? $('grSingleAmountInput').value : '').trim();
    const parsed = parseMathExpressionToCents(raw);
    if (parsed.error || parsed.cents === null) return parsed;
    if (globalSingleSign !== 'refund') return { ...parsed, taxPct: 0, taxCents: 0, baseCents: parsed.cents };
    const taxRaw = ($('grRefundTaxPctInput') ? $('grRefundTaxPctInput').value : '').trim();
    if (!taxRaw) return { ...parsed, taxPct: 0, taxCents: 0, baseCents: Math.abs(parsed.cents) };
    const taxPct = parseFloat(taxRaw.replace('%', '').trim());
    if (Number.isNaN(taxPct) || taxPct < 0 || taxPct > 50) {
      return { error: 'Enter a valid Tax % between 0 and 50.', cents: null };
    }
    const baseCents = Math.abs(parsed.cents);
    const taxCents = Math.round(baseCents * (taxPct / 100));
    return {
      ...parsed,
      baseCents,
      taxPct,
      taxCents,
      cents: baseCents + taxCents
    };
  }

  function setGlobalSingleSignUI(sign) {
    globalSingleSign = sign === 'refund' ? 'refund' : 'charge';
    const isRef = globalSingleSign === 'refund';
    const inp = $('grSingleSignInput');
    if (inp) inp.value = globalSingleSign;
    const chBtn = $('btnGrSignCharge');
    const rfBtn = $('btnGrSignRefund');
    if (chBtn) chBtn.classList.toggle('active-charge', !isRef);
    if (rfBtn) rfBtn.classList.toggle('active-refund', isRef);
    const pfx = $('grSingleAmtPrefix');
    if (pfx) pfx.textContent = isRef ? '−$' : '$';
    const taxRow = $('grRefundTaxRow');
    if (taxRow) taxRow.style.display = (isRef && !editingReceiptContext) ? 'flex' : 'none';
    const saveBtn = $('btnSaveGlobalReceipt');
    if (saveBtn && globalReceiptMode === 'single') {
      saveBtn.textContent = editingReceiptContext
        ? '✓ Save Changes'
        : (isRef ? '↩ Save Refund' : '✓ Save Receipt');
    }
    updateSingleReceiptMathPreview();
  }

  function updateSingleReceiptMathPreview() {
    const raw = ($('grSingleAmountInput').value || '').trim();
    const el = $('grSingleMathPreview');
    if (!el) return;
    if (!raw) {
      el.textContent = globalSingleSign === 'refund' ? 'Refund mode: enter a positive amount (e.g., 12.50).' : '';
      el.className = globalSingleSign === 'refund' ? 'math-live-preview num is-refund' : 'math-live-preview num';
      return;
    }
    const parsed = computeSingleReceiptAmountWithOptionalTax();
    if (parsed.error) {
      el.textContent = parsed.error;
      el.className = 'math-live-preview num is-err';
    } else if (parsed.cents !== null) {
      if (globalSingleSign === 'refund') {
        const negCents = -Math.abs(parsed.cents);
        if (parsed.taxPct > 0) {
          el.textContent = `Refund credit: ${formatCents(negCents)} (${formatCents(parsed.baseCents)} + ${parsed.taxPct}% tax ${formatCents(parsed.taxCents)})`;
        } else {
          el.textContent = parsed.expr
            ? `Saves as Refund: ${formatCents(negCents)}`
            : `Refund credit: ${formatCents(negCents)}`;
        }
        el.className = 'math-live-preview num is-refund';
      } else {
        el.textContent = parsed.expr
          ? `= ${formatCents(parsed.cents)} total`
          : `Amount: ${formatCents(parsed.cents)}`;
        el.className = 'math-live-preview num';
      }
    }
  }

  function computeSplitReceiptBreakdown() {
    const totalRaw = ($('grSplitTotalInput').value || '').trim();
    const taxRaw = ($('grSplitTaxInput').value || '').trim();
    const parsedTotal = totalRaw ? parseMathExpressionToCents(totalRaw) : { cents: 0 };
    const parsedTax = taxRaw ? parseMathExpressionToCents(taxRaw) : { cents: 0 };

    if (parsedTotal.error) return { error: `Receipt Total: ${parsedTotal.error}` };
    if (parsedTax.error) return { error: `Receipt Tax: ${parsedTax.error}` };

    const totalCents = Math.max(0, parsedTotal.cents || 0);
    const taxCents = Math.max(0, parsedTax.cents || 0);
    if (totalCents > 0 && taxCents >= totalCents) {
      return { error: 'Tax must be less than the Receipt Total.' };
    }
    const preTaxSubtotalCents = Math.max(0, totalCents - taxCents);
    const effectiveTaxPct = preTaxSubtotalCents > 0 ? (taxCents / preTaxSubtotalCents) * 100 : 0;

    const evaluatedLines = [];
    let allocatedPreTaxCents = 0;
    for (const line of globalSplitLines) {
      const raw = (line.rawExpr || '').trim();
      let preTaxCents = 0;
      let lineErr = null;
      if (raw) {
        const p = parseMathExpressionToCents(raw);
        if (p.error) {
          lineErr = p.error;
        } else if (p.cents !== null) {
          preTaxCents = p.cents;
        }
      }
      if (preTaxCents < 0) lineErr = 'Line amount cannot be negative.';
      allocatedPreTaxCents += Math.max(0, preTaxCents);
      evaluatedLines.push({
        id: line.id,
        targetVal: line.targetVal,
        rawExpr: line.rawExpr,
        taxable: Boolean(line.taxable),
        preTaxCents: Math.max(0, preTaxCents),
        taxCents: 0,
        finalCents: Math.max(0, preTaxCents),
        error: lineErr
      });
    }

    const remPreTaxCents = preTaxSubtotalCents - allocatedPreTaxCents;
    const remTaxable = Boolean($('grSplitRemTaxable') && $('grSplitRemTaxable').checked);

    let error = null;
    const firstLineErr = evaluatedLines.find((l) => l.error);
    if (firstLineErr) {
      error = firstLineErr.error;
    } else if (totalCents > 0 && remPreTaxCents < 0) {
      error = `Split items (${formatCents(allocatedPreTaxCents)}) exceed the pre-tax subtotal (${formatCents(preTaxSubtotalCents)}) by ${formatCents(Math.abs(remPreTaxCents))}.`;
    }

    let remTaxCents = 0;
    if (!error && totalCents > 0 && taxCents > 0) {
      let taxableBaseCents = 0;
      for (const l of evaluatedLines) {
        if (l.taxable && l.preTaxCents > 0) taxableBaseCents += l.preTaxCents;
      }
      if (remTaxable && remPreTaxCents > 0) {
        taxableBaseCents += remPreTaxCents;
      }

      if (taxableBaseCents > 0) {
        let assignedTaxCents = 0;
        for (const l of evaluatedLines) {
          if (l.taxable && l.preTaxCents > 0) {
            l.taxCents = Math.round((taxCents * l.preTaxCents) / taxableBaseCents);
            assignedTaxCents += l.taxCents;
          }
        }
        if (remTaxable && remPreTaxCents > 0) {
          remTaxCents = taxCents - assignedTaxCents;
        } else {
          const residual = taxCents - assignedTaxCents;
          const taxableLines = evaluatedLines.filter((l) => l.taxable && l.preTaxCents > 0);
          if (taxableLines.length > 0 && residual !== 0) {
            taxableLines.sort((a, b) => b.preTaxCents - a.preTaxCents);
            taxableLines[0].taxCents += residual;
          } else if (remPreTaxCents > 0) {
            remTaxCents = residual;
          }
        }
      } else if (remPreTaxCents > 0) {
        remTaxCents = taxCents;
      }
    }

    for (const l of evaluatedLines) {
      l.finalCents = l.preTaxCents + l.taxCents;
    }
    const remFinalCents = Math.max(0, remPreTaxCents) + remTaxCents;
    const sumFinalCents = evaluatedLines.reduce((s, l) => s + l.finalCents, 0) + (remPreTaxCents > 0 ? remFinalCents : 0);

    return {
      error,
      totalCents,
      taxCents,
      preTaxSubtotalCents,
      effectiveTaxPct,
      lines: evaluatedLines,
      remPreTaxCents: Math.max(0, remPreTaxCents),
      remTaxCents,
      remFinalCents,
      sumFinalCents
    };
  }

  function renderSplitLinesUI() {
    const container = $('grSplitLinesContainer');
    if (!container) return;
    container.innerHTML = globalSplitLines.map((line, idx) => {
      const label = formatReceiptTargetLabel(line.targetVal);
      return `
      <div class="split-line-card" data-split-line-id="${line.id}">
        <div class="split-line-top">
          <button type="button" class="gr-target-picker-btn is-compact" data-split-pick-target="${line.id}" aria-label="Split item ${idx + 1} category or sub-item">
            <span class="gr-target-picker-text">${escapeHtml(label)}</span>
            <span class="gr-target-picker-caret" aria-hidden="true">▾</span>
          </button>
          <button type="button" class="icon-btn-sm danger" data-split-remove="${line.id}" title="Remove split line">✕</button>
        </div>
        <div class="split-line-bottom">
          <div class="entry-input-wrap">
            <span class="entry-prefix">$</span>
            <input type="text" class="num" inputmode="decimal" data-split-expr="${line.id}" value="${escapeHtml(line.rawExpr || '')}" placeholder="Pre-tax (e.g., 10 + 14.99)">
          </div>
          <label class="split-tax-check">
            <input type="checkbox" data-split-taxable="${line.id}"${line.taxable ? ' checked' : ''}>
            <span>Taxable</span>
          </label>
        </div>
        <div class="split-line-calc num" data-split-calc="${line.id}">Pre-tax: $0.00 • +Tax: $0.00 = <strong>$0.00</strong></div>
      </div>`;
    }).join('');
  }

  function updateSplitReceiptCalculations() {
    const res = computeSplitReceiptBreakdown();
    const sumBar = $('grSplitSummaryBar');
    const errBox = $('grSplitErrorBox');
    const remBreak = $('grSplitRemBreakdown');
    const remBadge = $('grSplitRemTotalBadge');
    const verifyLine = $('grSplitVerifyLine');

    if (res.error && res.preTaxSubtotalCents === undefined) {
      if (errBox) {
        errBox.textContent = res.error;
        errBox.style.display = 'block';
      }
      return;
    }

    if (sumBar) {
      sumBar.innerHTML = `<span>Pre-tax subtotal: <strong>${formatCents(res.preTaxSubtotalCents)}</strong></span><span>Effective tax: <strong>${res.effectiveTaxPct.toFixed(2)}%</strong></span>`;
    }

    for (const l of (res.lines || [])) {
      const calcEl = $('grSplitLinesContainer').querySelector(`[data-split-calc="${l.id}"]`);
      if (!calcEl) continue;
      if (l.error) {
        calcEl.innerHTML = `<span class="text-bad">${escapeHtml(l.error)}</span>`;
      } else {
        calcEl.innerHTML = `<span>Pre-tax: ${formatCents(l.preTaxCents)} + Tax: ${formatCents(l.taxCents)}</span><strong>= ${formatCents(l.finalCents)}</strong>`;
      }
    }

    const remTargetLblEl = $('grSplitRemTargetLabel');
    if (remTargetLblEl) {
      const remT = resolveReceiptTarget(globalSplitRemTargetVal);
      remTargetLblEl.textContent = remT
        ? (remT.sub ? `${remT.sub.name} (${remT.cat.name})` : remT.cat.name)
        : 'Select category / sub-item';
    }
    if (remBreak) {
      remBreak.textContent = `Pre-tax: ${formatCents(res.remPreTaxCents)} + Tax: ${formatCents(res.remTaxCents)}`;
    }
    if (remBadge) {
      remBadge.textContent = formatCents(res.remFinalCents);
      remBadge.className = `v-pill ${res.error ? 'v-bad' : 'v-good'} num`;
    }

    if (errBox) {
      if (res.error) {
        errBox.textContent = res.error;
        errBox.style.display = 'block';
      } else {
        errBox.style.display = 'none';
      }
    }

    if (verifyLine) {
      if (res.totalCents > 0 && !res.error) {
        verifyLine.textContent = `Exact check: Split pieces total ${formatCents(res.sumFinalCents)} of ${formatCents(res.totalCents)} receipt total.`;
      } else {
        verifyLine.textContent = '';
      }
    }
  }

  function populateGrMonthSelect(selectedMonthKey) {
    const sel = $('grMonthSelect');
    const lbl = $('grMonthLabel');
    if (lbl) lbl.textContent = `Month (${activeYear})`;
    if (!sel) return;
    const validMo = MONTHS.includes(selectedMonthKey) ? selectedMonthKey : activeMonth;
    sel.innerHTML = MONTHS.map((mk, i) => `<option value="${mk}"${mk === validMo ? ' selected' : ''}>${MONTH_NAMES[i]}</option>`).join('');
    sel.value = validMo;
  }

  function updateGlobalReceiptHeaderText() {
    const sel = $('grMonthSelect');
    const chosenMo = (sel && MONTHS.includes(sel.value)) ? sel.value : activeMonth;
    const chosenName = MONTH_NAMES[Math.max(0, MONTHS.indexOf(chosenMo))] || chosenMo;
    if (editingReceiptContext) {
      const origMo = editingReceiptContext.origMonthKey;
      const origName = MONTH_NAMES[Math.max(0, MONTHS.indexOf(origMo))] || origMo;
      $('globalReceiptTitle').textContent = `✎ Edit Receipt — ${chosenName} ${activeYear}`;
      $('globalReceiptMonthHint').textContent = origMo !== chosenMo
        ? `Moves this receipt from ${origName} to ${chosenName} ${activeYear}. Change category, sub-item, card, or amount anytime.`
        : `Editing ${origName} ${activeYear} receipt. Change category, sub-item, month, card, refund status, or amount anytime.`;
    } else if (globalReceiptIsLinkedRefund) {
      $('globalReceiptTitle').textContent = `↩ Log Refund — ${chosenName} ${activeYear}`;
      $('globalReceiptMonthHint').textContent = `Original charge stays untouched. Enter the refund amount for ${chosenName} ${activeYear} (add optional Tax % if entering a pre-tax item price).`;
    } else {
      $('globalReceiptTitle').textContent = `🧾 Add Receipt — ${chosenName} ${activeYear}`;
      $('globalReceiptMonthHint').textContent = `Logs into ${chosenName} ${activeYear}. Enter exact cents or inline math (e.g. 10 + 14.99 + 6.50).`;
    }
  }

  function openEditReceiptModal(catId, subId, monthKey, entId, opts = {}) {
    try {
      const yearObj = ensureYearObj(activeYear);
      const cat = (yearObj.categories || []).find((c) => c.id === catId);
      if (!cat) {
        showToast('Category not found for this receipt.');
        return;
      }
      if (isLoanCategory(cat)) {
        openEntriesModal(cat.id);
        return;
      }
      const cleanSubId = String(subId || '').trim();
      const sub = cleanSubId ? getCategorySubItems(cat).find((s) => s.id === cleanSubId) : null;
      const targetMonth = MONTHS.includes(monthKey) ? monthKey : activeMonth;
      const entries = sub ? getSubItemMonthEntries(sub, targetMonth) : getMonthEntries(cat, targetMonth);
      const ent = entries.find((x) => x.id === entId);
      if (!ent) {
        showToast('Receipt entry could not be found.');
        return;
      }

      const entPayType = normalizeEntryPayType(ent.payType);
      const entCardName = String(ent.cardName || '').trim();
      editingReceiptContext = {
        origCatId: cat.id,
        origSubId: sub ? sub.id : '',
        origMonthKey: targetMonth,
        origEntryId: ent.id,
        origPayType: entPayType,
        origCardName: entCardName,
        origWasCard: Boolean(ent.wasCard),
        returnToCardSummary: Boolean(opts.returnToCardSummary),
        returnToEntriesCatId: opts.returnToEntriesCatId || null,
        returnToSubItemsCatId: opts.returnToSubItemsCatId || null
      };

      const modeSwitch = $('grModeSwitch');
      if (modeSwitch) modeSwitch.style.display = 'none';
      const delBtn = $('btnDeleteGlobalReceipt');
      if (delBtn) delBtn.style.display = 'inline-flex';

      populateGrMonthSelect(targetMonth);
      if ($('grDateInput')) $('grDateInput').value = normalizeReceiptDate(ent.receiptDate);
      globalSingleTargetVal = sub ? `${cat.id}::${sub.id}` : cat.id;
      syncGlobalSingleTargetButton();

      $('grStoreInput').value = ent.label || '';
      if ($('grNoteInput')) $('grNoteInput').value = ent.note || '';
      if ($('grCardInput')) $('grCardInput').value = entCardName;
      setGlobalReceiptPayTypeUI(entPayType);

      managingGlobalStores = false;
      managingGlobalCards = false;
      renderGlobalRecentStoresUI();
      renderGlobalCreditCardsUI();

      globalReceiptIsLinkedRefund = false;
      globalReceiptReturnToCardSummary = false;
      globalReceiptReturnToEntriesCatId = null;
      if ($('grRefundTaxPctInput')) $('grRefundTaxPctInput').value = '';

      const entAmt = ent.amountCents || 0;
      const isNeg = entAmt < 0;
      const logRefBtn = $('btnLogRefundFromReceipt');
      if (logRefBtn) logRefBtn.style.display = isNeg ? 'none' : 'inline-flex';
      $('grSingleAmountInput').value = (Math.abs(entAmt) / 100).toFixed(2);
      setGlobalSingleSignUI(isNeg ? 'refund' : 'charge');
      setGlobalReceiptMode('single');
      updateGlobalReceiptHeaderText();

      $('modalGlobalReceipt').classList.add('open');
    } catch (err) {
      console.error('openEditReceiptModal error:', err);
      showToast('Could not open Edit Receipt window: ' + (err && err.message ? err.message : 'unexpected error'));
    }
  }

  let globalReceiptReturnSubItemsCatId = null;
  let globalReceiptReturnToCardSummary = false;
  let globalReceiptReturnToEntriesCatId = null;
  let globalReceiptIsLinkedRefund = false;

  function openGlobalReceiptModal(preferredCatId = null, preferredSubId = null, opts = {}) {
    try {
    const yearObj = ensureYearObj(activeYear);
    const stdCats = (yearObj.categories || []).filter((c) => !isLoanCategory(c));
    if (stdCats.length === 0) {
      showToast('Add at least one budget category before logging a receipt.');
      return;
    }

    editingReceiptContext = null;
    globalReceiptIsLinkedRefund = false;
    globalReceiptReturnSubItemsCatId = (opts && opts.returnToSubItemsCatId) ? opts.returnToSubItemsCatId : null;
    globalReceiptReturnToCardSummary = Boolean(opts && opts.returnToCardSummary);
    globalReceiptReturnToEntriesCatId = (opts && opts.returnToEntriesCatId) ? opts.returnToEntriesCatId : null;
    if ($('grRefundTaxPctInput')) $('grRefundTaxPctInput').value = '';
    const modeSwitch = $('grModeSwitch');
    if (modeSwitch) modeSwitch.style.display = 'grid';
    const delBtn = $('btnDeleteGlobalReceipt');
    if (delBtn) delBtn.style.display = 'none';
    const logRefBtn = $('btnLogRefundFromReceipt');
    if (logRefBtn) logRefBtn.style.display = 'none';

    populateGrMonthSelect(activeMonth);
    if ($('grDateInput')) $('grDateInput').value = getDefaultReceiptDateForMonth(activeYear, activeMonth);
    updateGlobalReceiptHeaderText();

    let preTarget = '';
    if (preferredCatId && preferredSubId) {
      const candidate = composeReceiptTargetVal(preferredCatId, preferredSubId);
      if (resolveReceiptTarget(candidate)) preTarget = candidate;
    }
    if (!preTarget) {
      preTarget = getFirstReceiptTargetValue(preferredCatId || selectedCategoryDetailId);
    }
    globalSingleTargetVal = preTarget;
    globalSplitRemTargetVal = preTarget;
    syncGlobalSingleTargetButton();
    syncGlobalSplitRemTargetButton();

    // Default payment type from pre-selected category or Auto-Pay funding source
    const resolvedPre = resolveReceiptTarget(preTarget);
    const preAutoItem = resolvedPre ? (resolvedPre.sub || resolvedPre.cat) : null;
    let initialGrPayType = resolvedPre ? getCategoryDefaultPayType(resolvedPre.cat) : 'card';
    let initialGrCard = '';
    if (preAutoItem && normalizePaymentMethod(preAutoItem.paymentMethod) === 'auto') {
      const fSrc = normalizeAutoFundedBy(preAutoItem.autoFundedBy);
      initialGrPayType = fSrc === 'card' ? 'card' : (fSrc === 'hsa' ? 'hsa' : 'paid');
      if (fSrc === 'card') initialGrCard = String(preAutoItem.autoFundedCard || '').trim();
    }
    setGlobalReceiptPayTypeUI(initialGrPayType);

    $('grStoreInput').value = '';
    if ($('grNoteInput')) $('grNoteInput').value = '';
    if ($('grCardInput')) $('grCardInput').value = initialGrCard;
    managingGlobalCards = false;
    $('grSingleAmountInput').value = '';
    $('grSingleMathPreview').textContent = '';
    $('grSplitTotalInput').value = '';
    $('grSplitTaxInput').value = '';
    $('grSplitRemTaxable').checked = true;
    $('grSplitErrorBox').style.display = 'none';
    $('grSplitVerifyLine').textContent = '';

    managingGlobalStores = false;
    globalSplitLines = [{
      id: uid('spl'),
      targetVal: getFirstReceiptTargetValue(null),
      rawExpr: '',
      taxable: true
    }];

    renderGlobalRecentStoresUI();
    renderGlobalCreditCardsUI();
    setGlobalSingleSignUI('charge');
    setGlobalReceiptMode('single');
    $('modalGlobalReceipt').classList.add('open');
    // Avoid auto-focusing store input on open so touch keyboards do not cover the Category / Sub-Item picker
    } catch (err) {
      console.error('openGlobalReceiptModal error:', err);
      showToast('Could not open Receipt window: ' + (err && err.message ? err.message : 'unexpected error'));
    }
  }


  function syncResAllocSubSelectUI() {
    const targetSel = $('resAllocTargetCatSelect');
    const wrap = $('resAllocSubWrap');
    const subSel = $('resAllocSubSelect');
    if (!targetSel || !wrap || !subSel) return;
    const yearObj = ensureYearObj(activeYear);
    const cat = (yearObj.categories || []).find((c) => c.id === targetSel.value);
    const subs = cat ? getCategorySubItems(cat) : [];
    if (subs.length > 0) {
      const prev = subSel.value;
      subSel.innerHTML = subs.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`).join('');
      if (prev && subs.some((s) => s.id === prev)) subSel.value = prev;
      wrap.style.display = 'block';
    } else {
      subSel.innerHTML = '';
      wrap.style.display = 'none';
    }
  }

  // ---- Dedicated Prior-Year Reserve Bucket Tab View ----
  function renderReserveBucketView() {
    const yearObj = ensureYearObj(activeYear);
    const totals = getYearBudgetTotals(yearObj, activeMonth);
    const fullYearTotals = getYearBudgetTotals(yearObj, '12');
    const mIdx = MONTHS.indexOf(activeMonth);
    const mShort = MONTH_SHORT[mIdx] || activeMonth;
    const yrNum = parseInt(activeYear, 10) || new Date().getFullYear();
    const prevYrStr = String(yrNum - 1);
    const nextYrNum = yrNum + 1;

    const allStdCats = (yearObj.categories || []).filter((c) => !isLoanCategory(c));
    const reserveCats = allStdCats.filter(
      (c) => Boolean(c.usePriorReserve) || (Number(c.nextYearReserveCents) || 0) > 0
    );

    // Populate target category selectors for both Last-Year Reserve Bucket and External Savings
    const catOptionsHtml = allStdCats.map((c) => {
      const m = computeCategoryMetrics(c, activeMonth);
      const overTag = m.isAnnualOver
        ? ` [UNCOVERED ${formatCents(m.uncoveredCents)}]`
        : (m.isMonthAbovePace ? ` [ABOVE PACE]` : '');
      return `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}${escapeHtml(overTag)}</option>`;
    }).join('');

    const targetSel = $('resAllocTargetCatSelect');
    if (targetSel) {
      const prevSelVal = targetSel.value;
      targetSel.innerHTML = catOptionsHtml;
      if (prevSelVal && allStdCats.some((c) => c.id === prevSelVal)) {
        targetSel.value = prevSelVal;
      }
    }

    const savSel = $('savTargetCatSelect');
    if (savSel) {
      const prevSavVal = savSel.value;
      savSel.innerHTML = catOptionsHtml;
      if (prevSavVal && allStdCats.some((c) => c.id === prevSavVal)) {
        savSel.value = prevSavVal;
      } else {
        const extraCat = allStdCats.find((c) => /extra|misc|unexpected|general/i.test(c.name || ''));
        if (extraCat) savSel.value = extraCat.id;
      }
    }

    // Render Additional Savings balance, auto-populated reserve deductions (with manual override winning strictly), and Investment / Extra Expenses
    const savTransfers = Array.isArray(yearObj.savingsTransfers) ? yearObj.savingsTransfers : [];
    const manualSavPulledCents = savTransfers.reduce((s, t) => s + (t.amountCents || 0), 0);
    const savStartCents = Math.max(0, Math.round(Number(yearObj.additionalSavingsBalanceCents) || 0));
    const pulledNextYrCents = Math.max(0, Math.round(totals.nextYearReserveYtdCents || 0));
    const autoPriorPoolCents = Math.max(0, Math.round(totals.autoPriorReserveTotalCents || 0));
    const hasPriorPoolOverride = Boolean(totals.hasPriorPoolOverride);
    const priorPoolBaseCents = hasPriorPoolOverride
      ? Math.round(yearObj.priorReservePoolOverrideCents)
      : autoPriorPoolCents;
    const priorPoolDrawnCents = Math.max(0, Math.round(fullYearTotals.priorReserveFullYearDrawnCents || 0));
    const priorPoolDeductCents = Math.max(0, priorPoolBaseCents - priorPoolDrawnCents);
    const priorPoolOverageCents = Math.max(0, priorPoolDrawnCents - priorPoolBaseCents);
    const savInvExtraCents = savStartCents - pulledNextYrCents - priorPoolDeductCents - priorPoolOverageCents - manualSavPulledCents;

    const savStartDisp = $('savStartDisplay');
    if (savStartDisp) savStartDisp.textContent = formatCents(savStartCents);

    const savPulledDisp = $('savPulledDisplay');
    if (savPulledDisp) {
      savPulledDisp.textContent = formatCents(pulledNextYrCents);
      savPulledDisp.className = `v num ${pulledNextYrCents > 0 ? 'text-warn' : ''}`;
    }
    const savPulledNextYrSub = $('savPulledNextYrSub');
    if (savPulledNextYrSub) {
      savPulledNextYrSub.textContent = `For ${nextYrNum} (${mShort} YTD)`;
    }

    const savPriorPoolDisp = $('savPriorPoolDisplay');
    if (savPriorPoolDisp) {
      savPriorPoolDisp.textContent = formatCents(priorPoolDeductCents);
    }
    const savFormulaEl = $('savFormulaReadout');
    if (savFormulaEl) {
      const parts = [
        `Starting (${formatCents(savStartCents)})`,
        `− Pulled YTD (${formatCents(pulledNextYrCents)})`,
        `− Last-Year Pool (${formatCents(priorPoolDeductCents)})`
      ];
      if (priorPoolOverageCents > 0) parts.push(`− Overage (${formatCents(priorPoolOverageCents)})`);
      if (manualSavPulledCents > 0) parts.push(`− Manual Pulls (${formatCents(manualSavPulledCents)})`);
      savFormulaEl.innerHTML = `${parts.join(' ')} = <strong>${formatCents(savInvExtraCents)}</strong>`;
      savPriorPoolDisp.className = `v num ${priorPoolDeductCents > 0 ? 'text-warn' : ''}`;
    }
    const savPriorPoolSub = $('savPriorPoolSub');
    if (savPriorPoolSub) {
      if (priorPoolOverageCents > 0) {
        savPriorPoolSub.textContent = `Pool used up • ${formatCompact(priorPoolOverageCents)} overage deducted from Inv/Extra`;
      } else if (hasPriorPoolOverride) {
        savPriorPoolSub.textContent = priorPoolDrawnCents > 0
          ? `Override ${formatCompact(priorPoolBaseCents)} − ${formatCompact(priorPoolDrawnCents)} drawn`
          : `Manual override (auto: ${formatCompact(autoPriorPoolCents)})`;
      } else if (priorPoolDrawnCents > 0) {
        savPriorPoolSub.textContent = `Auto ${formatCompact(priorPoolBaseCents)} − ${formatCompact(priorPoolDrawnCents)} drawn`;
      } else if (totals.unassignedBufferLeftCents > 0) {
        savPriorPoolSub.textContent = `Assigned + ${formatCompact(totals.unassignedBufferLeftCents)} buffer`;
      } else {
        savPriorPoolSub.textContent = `Assigned ${prevYrStr} reserves`;
      }
    }

    const savRemDisp = $('savRemainingDisplay');
    if (savRemDisp) {
      savRemDisp.textContent = formatCents(savInvExtraCents);
      savRemDisp.className = `v num ${savInvExtraCents >= 0 ? 'text-good' : 'text-bad'}`;
    }
    const savRemSub = $('savRemainingSub');
    if (savRemSub) {
      savRemSub.textContent = manualSavPulledCents > 0
        ? `After ${formatCompact(manualSavPulledCents)} manual pulls`
        : `Free for ${activeYear}`;
    }

    const savBalInp = $('savStartBalanceInput');
    if (savBalInp && document.activeElement !== savBalInp) {
      savBalInp.value = savStartCents > 0 ? (savStartCents / 100).toFixed(2) : '';
    }

    const savAdjustListEl = $('savAdjustList');
    if (savAdjustListEl) {
      const savAdjusts = Array.isArray(yearObj.savingsBalanceAdjustments) ? yearObj.savingsBalanceAdjustments : [];
      syncCollapsibleList('savAdjustList', 'savAdjustToggleWrap', 'btnToggleSavAdjust', savAdjusts.length);
      if (savAdjusts.length === 0) {
        savAdjustListEl.innerHTML = '';
      } else {
        savAdjustListEl.innerHTML = savAdjusts
          .slice()
          .reverse()
          .map((adj) => {
            const isAdd = adj.dir === 'add';
            const moIdxA = MONTHS.indexOf(adj.month || '01');
            const moShortA = moIdxA >= 0 ? MONTH_SHORT[moIdxA] : '';
            const pillCls = isAdd ? 'v-good' : 'v-bad';
            const sign = isAdd ? '+' : '−';
            const defaultNote = isAdd ? 'Transfer / deposit added' : 'Withdrawal / payoff';
            const titleLbl = isAdd ? 'Added to Balance' : 'Subtracted from Balance';
            return `
              <div class="income-item-row">
                <div class="income-item-info">
                  <div class="income-item-name">
                    <span>${escapeHtml(titleLbl)}</span>
                    ${moShortA ? `<span class="badge-mini">${moShortA}</span>` : ''}
                    <span class="v-pill ${pillCls} num" style="padding:2px 7px;">${sign}${formatCents(adj.amountCents)}</span>
                  </div>
                  <div class="income-item-meta">${escapeHtml(adj.note || defaultNote)}</div>
                </div>
                <div class="income-item-actions">
                  <button type="button" class="icon-btn-sm danger" data-del-sav-adjust="${escapeHtml(adj.id)}" title="Undo balance adjustment">🗑</button>
                </div>
              </div>`;
          })
          .join('');
      }
    }

    const priorOvInp = $('savPriorPoolOverrideInput');
    if (priorOvInp) {
      priorOvInp.placeholder = `Auto: ${formatCents(autoPriorPoolCents)}`;
      if (document.activeElement !== priorOvInp) {
        priorOvInp.value = hasPriorPoolOverride ? (priorPoolBaseCents / 100).toFixed(2) : '';
      }
    }
    const resetPriorOvBtn = $('btnResetPriorPoolOverride');
    if (resetPriorOvBtn) {
      resetPriorOvBtn.style.display = hasPriorPoolOverride ? 'inline-flex' : 'none';
    }

    const savBadgeEl = $('savTotalPulledBadge');
    if (savBadgeEl) {
      savBadgeEl.textContent = `${formatCents(manualSavPulledCents)} manual pulls in ${activeYear}`;
    }

    // Group Additional Savings pulls by target category for quick per-category summaries
    const savByCatMap = new Map();
    for (const tr of savTransfers) {
      const cKey = tr.catId ? `cat:${tr.catId}` : `name:${String(tr.catName || 'Other').trim().toLowerCase()}`;
      if (!savByCatMap.has(cKey)) {
        savByCatMap.set(cKey, {
          key: cKey,
          label: tr.catName || 'Category',
          totalCents: 0,
          count: 0
        });
      }
      const grp = savByCatMap.get(cKey);
      grp.totalCents += (tr.amountCents || 0);
      grp.count++;
    }
    const savCatSummaries = Array.from(savByCatMap.values()).sort((a, b) => b.totalCents - a.totalCents);
    if (savTransferFilterKey !== '__ALL__' && !savByCatMap.has(savTransferFilterKey)) {
      savTransferFilterKey = '__ALL__';
    }

    // Live readout right under Target Category dropdown showing YTD Additional Savings pulled for selected category
    const selReadoutEl = $('savSelectedCatSummary');
    if (selReadoutEl && savSel) {
      const selCatId = savSel.value;
      const selCatObj = allStdCats.find((c) => c.id === selCatId);
      if (selCatObj) {
        const matchGrp = savByCatMap.get(`cat:${selCatObj.id}`);
        selReadoutEl.style.display = 'block';
        if (matchGrp) {
          selReadoutEl.innerHTML = `🏦 <strong>${escapeHtml(selCatObj.name)}</strong> pulled from Additional Savings YTD: <strong>${formatCents(matchGrp.totalCents)}</strong> (${matchGrp.count} ${matchGrp.count === 1 ? 'pull' : 'pulls'})`;
        } else {
          selReadoutEl.innerHTML = `🏦 <strong>${escapeHtml(selCatObj.name)}</strong>: $0.00 pulled from Additional Savings in ${escapeHtml(activeYear)}.`;
        }
      } else {
        selReadoutEl.style.display = 'none';
      }
    }

    // Per-Category Pull Summary chips (tap any chip to filter the log below)
    const savCatSummaryWrap = $('savCategorySummaryWrap');
    if (savCatSummaryWrap) {
      if (savCatSummaries.length === 0) {
        savCatSummaryWrap.style.display = 'none';
        savCatSummaryWrap.innerHTML = '';
      } else {
        savCatSummaryWrap.style.display = 'flex';
        const allChip = `<button type="button" class="sav-cat-chip num${savTransferFilterKey === '__ALL__' ? ' is-active' : ''}" data-sav-filter-key="__ALL__">All (${savTransfers.length}): ${formatCents(manualSavPulledCents)}</button>`;
        const catChips = savCatSummaries.map((g) =>
          `<button type="button" class="sav-cat-chip num${savTransferFilterKey === g.key ? ' is-active' : ''}" data-sav-filter-key="${escapeHtml(g.key)}">${escapeHtml(g.label)}: ${formatCents(g.totalCents)} (${g.count})</button>`
        ).join('');
        savCatSummaryWrap.innerHTML = `
          <span class="sav-cat-summary-label">Pulled by Category (tap to filter)</span>
          <div class="sav-cat-chips">${allChip}${catChips}</div>`;
      }
    }

    const savListEl = $('savTransfersList');
    if (savListEl) {
      const visibleTransfers = savTransfers
        .slice()
        .reverse()
        .filter((tr) => {
          if (savTransferFilterKey === '__ALL__') return true;
          const cKey = tr.catId ? `cat:${tr.catId}` : `name:${String(tr.catName || 'Other').trim().toLowerCase()}`;
          return cKey === savTransferFilterKey;
        });

      syncCollapsibleList('savTransfersList', 'savTransfersToggleWrap', 'btnToggleSavTransfers', visibleTransfers.length);
      if (visibleTransfers.length === 0) {
        savListEl.innerHTML = '';
      } else {
        savListEl.innerHTML = visibleTransfers
          .map((tr) => {
            const moIdxT = MONTHS.indexOf(tr.month || '01');
            const moShortT = moIdxT >= 0 ? MONTH_SHORT[moIdxT] : '';
            const modeLbl = tr.mode === 'extra_income'
              ? 'Pulled to Extra Income'
              : (tr.mode === 'reserve_pool_cover'
                ? 'Covered Reserve Bucket Shortfall'
                : (tr.mode === 'reserve_cover'
                  ? 'Covered Reserve Shortfall (orig. preserved)'
                  : (tr.mode === 'expense'
                    ? 'Extra Expense Covered from Savings'
                    : (tr.keepsOriginalBudget ? 'Covered Shortfall (orig. budget preserved)' : 'Added to Category Budget'))));
            return `
              <div class="income-item-row">
                <div class="income-item-info">
                  <div class="income-item-name">
                    <span>🏦 ${escapeHtml(tr.catName || 'Category')}</span>
                    ${moShortT ? `<span class="badge-mini">${moShortT}</span>` : ''}
                    <span class="v-pill v-good num" style="padding:2px 7px;">+${formatCents(tr.amountCents)}</span>
                  </div>
                  <div class="income-item-meta">${escapeHtml(modeLbl)}${tr.note ? ` • ${escapeHtml(tr.note)}` : ''}</div>
                </div>
                <div class="income-item-actions">
                  <button type="button" class="icon-btn-sm danger" data-del-sav-transfer="${tr.id}" title="Undo / remove savings transfer">🗑</button>
                </div>
              </div>`;
          })
          .join('');
      }
    }

    const yrLbl = $('reserveTabYearLabel');
    if (yrLbl) yrLbl.textContent = activeYear;

    const assignedCatTotal = fullYearTotals.priorReserveCategoryStartCents;
    $('resTabStartingTotal').textContent = formatCents(assignedCatTotal);
    const coverNote = fullYearTotals.reserveCatsSavingsCoverCents > 0
      ? ` (+${formatCompact(fullYearTotals.reserveCatsSavingsCoverCents)} cover)`
      : '';
    $('resTabCatCount').textContent = `${reserveCats.length} ${reserveCats.length === 1 ? 'category' : 'categories'}${coverNote}`;

    const bufTotalEl = $('resTabBufferTotal');
    const bufSubEl = $('resTabBufferSub');
    const bufAvail = Math.max(0, fullYearTotals.unassignedBufferLeftCents || 0);
    if (bufTotalEl) {
      bufTotalEl.textContent = formatCents(bufAvail);
      bufTotalEl.className = `v num ${bufAvail > 0 ? 'text-good' : ''}`;
    }
    if (bufSubEl) {
      if (hasPriorPoolOverride) {
        bufSubEl.textContent = `Override: ${formatCompact(yearObj.priorReservePoolOverrideCents)} (non-blocking)`;
      } else if (fullYearTotals.priorYearUnusedCents > 0) {
        bufSubEl.textContent = bufAvail > 0
          ? `Unassigned ${prevYrStr} surplus`
          : `All ${formatCompact(fullYearTotals.priorYearUnusedCents)} assigned`;
      } else {
        bufSubEl.textContent = `No unused ${prevYrStr} surplus`;
      }
    }

    // Buffer readout & undoable assignments list inside Assign Buffer / Pull panel
    const bufLabelEl = $('resTabBufferLabel');
    if (bufLabelEl) bufLabelEl.textContent = `Carryover from ${prevYrStr}`;
    const coOverrideLbl = $('resCarryoverOverrideLabel');
    if (coOverrideLbl) coOverrideLbl.textContent = `Carryover from ${prevYrStr} Override ($, optional — leave blank for auto)`;
    const hasCarryoverOverride = typeof yearObj.priorCarryoverOverrideCents === 'number' && !Number.isNaN(yearObj.priorCarryoverOverrideCents) && yearObj.priorCarryoverOverrideCents >= 0;
    const coOverrideInput = $('resCarryoverOverrideInput');
    if (coOverrideInput && document.activeElement !== coOverrideInput) {
      coOverrideInput.value = hasCarryoverOverride ? (yearObj.priorCarryoverOverrideCents / 100).toFixed(2) : '';
    }
    const coResetBtn = $('btnResetCarryoverOverride');
    if (coResetBtn) coResetBtn.style.display = hasCarryoverOverride ? '' : 'none';
    const assignSumEl = $('resPanelAssignSummary');
    if (assignSumEl) assignSumEl.textContent = `Available: ${formatCents(bufAvail)}`;
    const bufReadoutEl = $('resAllocBufferReadout');
    if (bufReadoutEl) {
      bufReadoutEl.innerHTML = `Carryover from ${prevYrStr} Available: <strong>${formatCents(bufAvail)}</strong>${fullYearTotals.assignedFromBufferCents > 0 ? ` <span class="muted">(${formatCents(fullYearTotals.assignedFromBufferCents)} assigned so far)</span>` : ''}${hasPriorPoolOverride ? ` • <span class="muted">Pool Override: ${formatCents(yearObj.priorReservePoolOverrideCents)}</span>` : ''}`;
    }
    const bufAssignListEl = $('resBufferAssignList');
    if (bufAssignListEl) {
      const bList = Array.isArray(yearObj.priorBufferAssignments) ? yearObj.priorBufferAssignments : [];
      syncCollapsibleList('resBufferAssignList', 'resBufferAssignToggleWrap', 'btnToggleResBufferAssign', bList.length);
      if (bList.length === 0) {
        bufAssignListEl.innerHTML = '';
      } else {
        bufAssignListEl.innerHTML = bList.slice().reverse().map((asg) => `
          <div class="income-item-row">
            <div class="income-item-info">
              <div class="income-item-name">
                <span>🪣 → ${escapeHtml(asg.catName || 'Reserve Category')}</span>
                <span class="v-pill v-good num" style="padding:2px 7px;">+${formatCents(asg.amountCents)}</span>
              </div>
              <div class="income-item-meta">Assigned from ${prevYrStr} Carryover Buffer</div>
            </div>
            <div class="income-item-actions">
              <button type="button" class="icon-btn-sm danger" data-del-buffer-assign="${escapeHtml(asg.id)}" title="Undo buffer assignment">🗑</button>
            </div>
          </div>`).join('');
      }
    }
    syncResAllocSubSelectUI();

    // Render HSA Account Bucket Panel (completely separate from living budget)
    const hsaSummary = getYearHsaSummary(yearObj, activeMonth);
    const hsaStartCents = Math.max(0, Math.round(Number(yearObj.hsaBalanceCents) || 0));
    const hsaRemainingCents = hsaStartCents - hsaSummary.ytdCents;

    const hsaStartDisp = $('hsaStartDisplay');
    if (hsaStartDisp) hsaStartDisp.textContent = formatCents(hsaStartCents);
    const hsaSpentLbl = $('hsaSpentYtdLabel');
    if (hsaSpentLbl) hsaSpentLbl.textContent = mIdx === 0 ? 'HSA Spent (Jan)' : `HSA Spent (Jan–${mShort})`;
    const hsaSpentDisp = $('hsaSpentYtdDisplay');
    if (hsaSpentDisp) {
      hsaSpentDisp.textContent = hsaSummary.ytdCents > 0 ? `−${formatCents(hsaSummary.ytdCents)}` : '$0.00';
      hsaSpentDisp.className = `v num ${hsaSummary.ytdCents > 0 ? 'text-warn' : ''}`;
    }
    const hsaMoSub = $('hsaSpentMonthSub');
    if (hsaMoSub) {
      hsaMoSub.textContent = `${mShort}: ${formatCents(hsaSummary.monthCents)} • Full Yr: ${formatCompact(hsaSummary.fullYearCents)}`;
    }
    const hsaRemDisp = $('hsaRemainingDisplay');
    if (hsaRemDisp) {
      hsaRemDisp.textContent = formatCents(hsaRemainingCents);
      hsaRemDisp.className = `v num ${hsaRemainingCents >= 0 ? 'text-good' : 'text-bad'}`;
    }
    const hsaRemSub = $('hsaRemainingSub');
    if (hsaRemSub) {
      hsaRemSub.textContent = `${hsaSummary.items.length} HSA ${hsaSummary.items.length === 1 ? 'receipt' : 'receipts'} in ${activeYear}`;
    }
    const hsaBadge = $('hsaTotalSpentBadge');
    if (hsaBadge) {
      hsaBadge.textContent = `${formatCents(hsaSummary.ytdCents)} spent YTD`;
    }
    const hsaInp = $('hsaStartBalanceInput');
    if (hsaInp && document.activeElement !== hsaInp) {
      hsaInp.value = hsaStartCents > 0 ? (hsaStartCents / 100).toFixed(2) : '';
    }
    const hsaListEl = $('hsaReceiptsList');
    if (hsaListEl) {
      syncCollapsibleList('hsaReceiptsList', 'hsaReceiptsToggleWrap', 'btnToggleHsaReceipts', hsaSummary.items.length);
      if (hsaSummary.items.length === 0) {
        hsaListEl.innerHTML = '';
      } else {
        hsaListEl.innerHTML = hsaSummary.items.map((it) => {
          const moShortH = MONTH_SHORT[it.monthIdx] || it.monthKey;
          const pathLbl = it.subName ? `${it.catName} → ${it.subName}` : it.catName;
          return `
            <div class="income-item-row">
              <div class="income-item-info">
                <div class="income-item-name">
                  <span>🏥 ${escapeHtml(it.label)}</span>
                  <span class="badge-mini">${moShortH}</span>
                  <span class="v-pill v-neutral num" style="padding:2px 7px;">−${formatCents(it.amountCents)}</span>
                </div>
                <div class="income-item-meta">${escapeHtml(pathLbl)} • Excluded from living budget</div>
              </div>
            </div>`;
        }).join('');
      }
    }

    // Prior-Year Reserve envelope tiles are decoupled from Budget tab's activeMonth (always Full Year Jan–Dec)
    const drawnLbl = $('resTabDrawnLabel');
    if (drawnLbl) drawnLbl.textContent = `Total Drawn (${activeYear})`;
    $('resTabDrawnTotal').textContent = formatCents(fullYearTotals.priorReserveFullYearDrawnCents);
    $('resTabMonthDrawn').textContent = `Full Year (Jan–Dec ${activeYear})`;

    const remEl = $('resTabRemainingTotal');
    const netRemDisplay = fullYearTotals.priorReserveFullYearDrawnCents >= fullYearTotals.priorReserveTotalCents
      ? 0
      : Math.max(0, fullYearTotals.priorReserveNetRemainingCents || 0);
    remEl.textContent = formatCents(netRemDisplay);
    remEl.className = `v num ${fullYearTotals.priorReserveDeficitCatCount > 0 ? 'text-bad' : 'text-good'}`;
    if (fullYearTotals.priorReserveDeficitCatCount > 0) {
      $('resTabNextYrSub').textContent = `⚠️ ${fullYearTotals.priorReserveDeficitCatCount} in deficit (−${formatCents(fullYearTotals.priorReserveTotalDeficitCents)})`;
    } else {
      $('resTabNextYrSub').textContent = `All categories healthy`;
    }
    const priorSumEl = $('resPanelPriorSummary');
    if (priorSumEl) {
      priorSumEl.textContent = `Left: ${formatCents(netRemDisplay)}${bufAvail > 0 ? ` • Carryover ${prevYrStr}: ${formatCents(bufAvail)}` : ''}`;
    }

    // Per-Category Deficit Attribution ONLY (no shared-pool chronological blame!)
    const selfOverCats = [];
    const selfOverMonthsByCatId = new Map();

    for (const cat of reserveCats) {
      const mFull = computeCategoryMetrics(cat, '12', yearObj);
      if (mFull.usePriorReserve && mFull.uncoveredReserveCents > 0) {
        const catCapCents = mFull.priorReserveCents + mFull.savingsCoverCents;
        let runCat = 0;
        const catOverMonths = [];
        for (let i = 0; i < 12; i++) {
          const mk = MONTHS[i];
          const v = cat.monthlyActualsCents ? cat.monthlyActualsCents[mk] : null;
          if (!v || v <= 0) continue;
          const prevRun = runCat;
          runCat += v;
          if (runCat > catCapCents) {
            const overPart = runCat - Math.max(prevRun, catCapCents);
            if (overPart > 0) {
              catOverMonths.push({ monthShort: MONTH_SHORT[i], overPart });
            }
          }
        }
        selfOverMonthsByCatId.set(cat.id, catOverMonths);
        selfOverCats.push({ cat, overCents: mFull.uncoveredReserveCents, months: catOverMonths });
      }
    }

    const formatOverMonthsText = (arr) =>
      arr.map((x) => `${x.monthShort}: +${formatCents(x.overPart)}`).join(', ');

    const hasAnyReserveOverdraft = selfOverCats.length > 0;
    let alertHeadline = '';
    let alertReasonHtml = '';
    let alertCoverBtnHtml = '';

    if (selfOverCats.length > 0) {
      const totalSelfOver = selfOverCats.reduce((s, x) => s + x.overCents, 0);
      alertHeadline = `⚠️ ${selfOverCats.length} ${selfOverCats.length === 1 ? 'category' : 'categories'} overdrawn — −${formatCents(totalSelfOver)} total deficit`;
      const namesStr = selfOverCats
        .map((x) => {
          const moDetail = x.months.length > 0 ? ` (${formatOverMonthsText(x.months)})` : '';
          return `${escapeHtml(x.cat.name)}: −${formatCents(x.overCents)}${escapeHtml(moDetail)}`;
        })
        .join(' • ');
      alertReasonHtml = `<strong>Overdrawn:</strong> ${namesStr}. Healthy categories with funds left remain green. Deficits reset to $0.00 next year unless covered.`;
      if (selfOverCats.length === 1) {
        alertCoverBtnHtml = `<button type="button" class="btn-cover-savings num" data-cover-cat-from-savings="${escapeHtml(selfOverCats[0].cat.id)}" data-cover-amt="${selfOverCats[0].overCents}">🏦 Cover ${formatCents(selfOverCats[0].overCents)} from Savings</button>`;
      }
    }

    const alertInnerHtml = hasAnyReserveOverdraft ? `
      <div class="reserve-empty-alert-text">
        <strong>${alertHeadline}</strong>
        <span>${alertReasonHtml}</span>
      </div>
      ${alertCoverBtnHtml}` : '';

    ['resTabEmptyAlert', 'resModalAlertBox'].forEach((id) => {
      const el = $(id);
      if (!el) return;
      if (hasAnyReserveOverdraft) {
        el.style.display = 'flex';
        el.innerHTML = alertInnerHtml;
      } else {
        el.style.display = 'none';
        el.innerHTML = '';
      }
    });

    const openResBtn = $('btnOpenReserveCategoriesModal');
    if (openResBtn) {
      openResBtn.classList.toggle('has-overdraft', hasAnyReserveOverdraft);
      const warnTag = hasAnyReserveOverdraft ? ' • ⚠️ Overdrawn' : '';
      openResBtn.innerHTML = `<span>📂 View Reserve Categories (${reserveCats.length})${warnTag}</span><span>→</span>`;
    }

    const resModalTitle = $('resModalTitle');
    if (resModalTitle) resModalTitle.textContent = `🪣 ${activeYear} Prior-Year Reserve Categories (${reserveCats.length})`;

    // Next-Year Accumulation Banner (stays tied to YTD collection as before)
    const nextTitleEl = $('resNextYrTitle');
    if (nextTitleEl) {
      nextTitleEl.textContent = `🌱 Collected in ${activeYear} for ${nextYrNum}`;
    }
    const nextDescEl = $('resNextYrDesc');
    if (nextDescEl) {
      nextDescEl.textContent = `Annual target set aside from ${activeYear}: ${formatCents(totals.nextYearReserveAnnualCents)} (${formatCents(totals.nextYearReserveMonthCents)}/mo) • Reserve Left: ${formatCents(fullYearTotals.priorReserveNetRemainingCents)}`;
    }
    const invDataRes = computeMonthlyInvestmentAvailability(yearObj);
    const investableAvailCents = invDataRes.cumulativeAvailCents;
    const nextBadgeEl = $('resNextYrBadge');
    if (nextBadgeEl) {
      nextBadgeEl.textContent = `${formatCents(totals.nextYearReserveYtdCents)} collected • ${formatCents(investableAvailCents)} investable`;
    }
    const nyTileLbl = $('resNextYrTileLabel');
    if (nyTileLbl) nyTileLbl.textContent = `Collected in ${activeYear} for ${nextYrNum}`;
    const nyTileVal = $('resNextYrTileValue');
    if (nyTileVal) nyTileVal.textContent = formatCents(totals.nextYearReserveYtdCents);
    const unspentLbl = $('resSweepTileLabel');
    if (unspentLbl) unspentLbl.textContent = `Unspent ${activeYear} Regular Budget`;
    const unspentVal = $('resSweepTileValue');
    if (unspentVal) {
      unspentVal.textContent = formatCents(investableAvailCents);
      unspentVal.className = `v num ${investableAvailCents > 0 ? 'text-good' : ''}`;
    }
    const unspentSub = $('resSweepTileSub');
    if (unspentSub) {
      unspentSub.textContent = invDataRes.activeMonthCount > 0
        ? `Available for investment • net across ${invDataRes.activeMonthCount} active ${invDataRes.activeMonthCount === 1 ? 'mo' : 'mos'} (read-only)`
        : 'Available for investment • read-only';
    }

    const navResBtn = $('navReserveBtn');
    if (navResBtn) {
      navResBtn.classList.toggle('has-alert', hasAnyReserveOverdraft);
    }

    const container = $('reserveBucketListContainer');
    if (!container) return;

    if (reserveCats.length === 0) {
      container.innerHTML = `<div class="panel empty-state">
        <p>No categories are checked for <strong>Prior-Year Reserve</strong> or <strong>Next-Year Reserve</strong> in <strong>${escapeHtml(activeYear)}</strong> yet.</p>
        <p>Use the <strong>Pull or Allocate from Last Year's Bucket</strong> box to fund any category, or tap <strong>+ Reserve Cat</strong> to mark categories like Vacation, Christmas, Birthdays, HOA, or Property Taxes.</p>
      </div>`;
      return;
    }

    const resQ = ($('reserveModalFindInput') ? $('reserveModalFindInput').value : '').trim().toLowerCase();
    if ($('btnClearReserveFind')) $('btnClearReserveFind').style.display = resQ ? 'inline-flex' : 'none';
    const filteredReserveCats = resQ
      ? reserveCats.filter((c) => (c.name || '').toLowerCase().includes(resQ) || (c.group || '').toLowerCase().includes(resQ))
      : reserveCats;
    if (filteredReserveCats.length === 0) {
      container.innerHTML = `<div class="panel empty-state" style="padding:16px;">No reserve categories match "<strong>${escapeHtml(resQ)}</strong>".</div>`;
      return;
    }

    const groups = new Map();
    for (const cat of filteredReserveCats) {
      const g = (cat.group || 'Reserve Bucket').trim() || 'Reserve Bucket';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(cat);
    }

    let html = '';
    for (const [groupName, groupCats] of groups.entries()) {
      const gStart = groupCats.reduce((s, c) => s + (c.usePriorReserve ? (Number(c.priorReserveCents) || 0) : 0), 0);
      html += `<div class="group-heading"><span>${escapeHtml(groupName)}</span><span class="num">Cat Reserves: ${formatCents(gStart)}</span></div><div class="group-cards-grid">`;

      for (const cat of groupCats) {
        const metFull = computeCategoryMetrics(cat, '12', yearObj);
        const metYtd = computeCategoryMetrics(cat, activeMonth, yearObj);
        const startCents = metFull.priorReserveCents;
        const drawnFullCents = metFull.usePriorReserve ? metFull.totalYearActual : 0;
        const rawBalCents = metFull.usePriorReserve ? metFull.rawReserveBalanceCents : 0;
        const leftCents = metFull.usePriorReserve ? metFull.remainingReserveCents : 0;
        const uncoveredCatCents = metFull.usePriorReserve ? metFull.uncoveredReserveCents : 0;
        const isCatOverdrawn = uncoveredCatCents > 0;
        const effCapCents = startCents + metFull.savingsCoverCents;
        const pctDrawn = effCapCents > 0 ? Math.min(100, Math.max(0, (drawnFullCents / effCapCents) * 100)) : (drawnFullCents > 0 ? 100 : 0);
        const barCls = isCatOverdrawn ? 'fill-bad' : pctDrawn >= 85 ? 'fill-warn' : 'fill-good';
        const leftPillCls = isCatOverdrawn ? 'v-bad' : 'v-good';

        const overMonthsList = isCatOverdrawn ? (selfOverMonthsByCatId.get(cat.id) || []) : [];
        const overMonthsLabel = overMonthsList.length > 0
          ? `⚠️ Over in ${formatOverMonthsText(overMonthsList)}`
          : '';

        const catSubsForRes = getCategorySubItems(cat);
        const resSubSelectHtml = catSubsForRes.length > 0
          ? `<div class="res-sub-select-row">
              <label>Sub-Item:</label>
              <select class="subitem-dueday-select" data-res-draw-subselect="${cat.id}" aria-label="Sub-item for ${escapeHtml(cat.name)} reserve pull">
                ${catSubsForRes.map((sub) => `<option value="${escapeHtml(sub.id)}">${escapeHtml(sub.name)}</option>`).join('')}
              </select>
            </div>`
          : '';

        const startInputVal = (startCents / 100).toFixed(2);
        const nextSetAsideVal = ((Number(cat.nextYearReserveCents) || 0) / 100).toFixed(2);

        html += `
          <div class="cat-card"${isCatOverdrawn ? ' style="border-color:rgba(220, 38, 38, 0.55); background:var(--bad-bg);"' : ''}>
            <div class="cat-top">
              <div class="cat-title-wrap">
                <h3 class="cat-name">${escapeHtml(cat.name)} <span class="badge-reserve">Prior-Yr Reserve</span>${isCatOverdrawn ? ` <span class="badge-uncovered num">⚠️ ${formatCents(uncoveredCatCents)} over</span>` : ''}${metFull.savingsCoverCents > 0 ? ` <span class="badge-savings-cover num">🏦 +${formatCompact(metFull.savingsCoverCents)} Savings</span>` : ''}</h3>
                <div class="cat-meta num">Full Year Drawn: ${formatCents(drawnFullCents)} of ${formatCents(effCapCents)}${metFull.savingsCoverCents > 0 ? ` (${formatCents(startCents)} start + ${formatCents(metFull.savingsCoverCents)} cover)` : ''}</div>
                ${cat.description ? `<div class="cat-desc-note">📝 ${escapeHtml(cat.description)}</div>` : ''}
              </div>
              <button type="button" class="icon-btn" data-res-edit-cat="${cat.id}" title="Edit full category settings">✏</button>
            </div>

            <div class="progress-track">
              <div class="progress-fill ${barCls}" style="width:${isCatOverdrawn ? '100' : pctDrawn.toFixed(1)}%;"></div>
            </div>

            <div class="variance-row" style="margin-bottom:8px;">
              <span class="v-pill ${leftPillCls} num">${isCatOverdrawn ? `Deficit: ${formatCents(rawBalCents)}` : `Bucket Left: ${formatCents(leftCents)}`}</span>
              ${overMonthsLabel ? `<span class="v-pill v-bad num">${escapeHtml(overMonthsLabel)}</span>` : ''}
              ${isCatOverdrawn ? `<button type="button" class="btn-cover-savings num" data-cover-cat-from-savings="${cat.id}" data-cover-amt="${uncoveredCatCents}">🏦 Cover ${formatCents(uncoveredCatCents)} from Savings</button>` : ''}
              ${metFull.savingsCoverCents > 0 ? `<span class="badge-savings-cover num">🏦 ${formatCents(metFull.savingsCoverCents)} covered from Savings</span>` : ''}
              ${metYtd.nextYearReserveCents > 0 ? `<span class="v-pill v-good num">${nextYrNum} Collected YTD: ${formatCents(metYtd.nextYrYtdAccumulatedCents)} / ${formatCents(metYtd.nextYearReserveCents)}</span>` : ''}
            </div>

            <!-- Pull from Bucket / Return to Bucket for Active Month -->
            ${resSubSelectHtml}
            <div class="quick-entry-row">
              <div class="entry-input-wrap">
                <span class="entry-prefix">$</span>
                <input type="text" class="month-input num" inputmode="decimal" data-res-draw-input="${cat.id}" placeholder="Pull amount for ${mShort}...">
              </div>
              <button type="button" class="btn-quick-add" data-res-draw-add="${cat.id}" title="Pull money from this reserve bucket in ${mShort}">+ Pull</button>
              <button type="button" class="btn-quick-sub" data-res-draw-sub="${cat.id}" title="Return / subtract from ${mShort} reserve draw">− Return</button>
            </div>

            <!-- Direct Starting Bucket & Next-Year Contribution Adjustments -->
            <div class="reserve-edit-grid">
              <div class="reserve-edit-field">
                <label>Starting Bucket Balance ($)</label>
                <div class="subitem-amt-wrap">
                  <span class="entry-prefix" style="left:8px;">$</span>
                  <input type="text" class="subitem-amt-input num" inputmode="decimal" data-res-start-inp="${cat.id}" value="${escapeHtml(startInputVal)}" aria-label="${escapeHtml(cat.name)} starting reserve balance">
                </div>
              </div>
              <div class="reserve-edit-field">
                <label>${nextYrNum} Set-Aside ($/yr)</label>
                <div class="subitem-amt-wrap">
                  <span class="entry-prefix" style="left:8px;">$</span>
                  <input type="text" class="subitem-amt-input num" inputmode="decimal" data-res-next-inp="${cat.id}" value="${escapeHtml(nextSetAsideVal)}" aria-label="${escapeHtml(cat.name)} next-year reserve contribution">
                </div>
              </div>
            </div>
          </div>`;
      }
      html += `</div>`;
    }
    container.innerHTML = html;
  }

  // ---- Standalone What-If Loan Pre-Calculator ----
  function updateLoanPreCalculator() {
    const parsedPrin = parseMathExpressionToCents($('calcLoanPrincipal').value);
    const principalCents = (!parsedPrin.error && parsedPrin.cents && parsedPrin.cents > 0) ? parsedPrin.cents : 0;
    const apr = Math.max(0, Number($('calcLoanApr').value) || 0);
    const termMonths = Math.max(0, Math.min(360, Math.trunc(Number($('calcLoanTerm').value) || 0)));

    if (!principalCents || !termMonths) {
      $('calcLoanMonthly').textContent = '$0.00';
      $('calcLoanTotalInt').textContent = '$0.00';
      $('calcLoanTotalCost').textContent = '$0.00';
      $('calcLoanMo1Split').textContent = '$0.00 / $0.00';
      $('calcLoanSummaryNote').textContent = 'Enter a loan amount, APR, and number of months to calculate total cost.';
      return;
    }

    const status = computeFinancePlanStatus(
      { principalCents, apr, termMonths, warnMonths: 0, startMonth: activeMonth, startYear: activeYear },
      activeYear,
      activeMonth
    );
    if (!status) return;

    const mo1 = status.schedule[0];
    $('calcLoanMonthly').textContent = formatCents(status.paymentCents);
    $('calcLoanTotalInt').textContent = formatCents(status.totalInterestCents);
    $('calcLoanTotalCost').textContent = formatCents(status.totalRepaymentCents);
    $('calcLoanMo1Split').textContent = `${formatCents(mo1.principalCents)} / ${formatCents(mo1.interestCents)}`;

    const extraPct = principalCents > 0 ? (status.totalInterestCents / principalCents) * 100 : 0;
    $('calcLoanSummaryNote').textContent = apr === 0
      ? `0% APR: ${termMonths} payments of ${formatCents(status.paymentCents)} = ${formatCents(status.totalRepaymentCents)} ($0.00 interest).`
      : `${formatCents(principalCents)} + ${formatCents(status.totalInterestCents)} interest (+${extraPct.toFixed(1)}%) = ${formatCents(status.totalRepaymentCents)} total over ${termMonths} mos.`;
  }

  // ---- Dedicated Loans / 0% Financing Tab View ----
  function renderLoansView() {
    updateLoanPreCalculator();
    const yearObj = ensureYearObj(activeYear);
    const loanCats = yearObj.categories.filter((c) => isLoanCategory(c));
    const mIdx = MONTHS.indexOf(activeMonth);
    const mLabel = MONTH_NAMES[mIdx];

    let totalBalanceCents = 0;
    let activePlanCount = 0;
    let monthDueCents = 0;
    let monthPrinCents = 0;
    let monthIntCents = 0;
    let alertCount = 0;
    let hasUrgent = false;

    const evaluated = loanCats.map((cat) => {
      const fin = computeFinancePlanStatus(cat.financePlan, activeYear, activeMonth);
      if (fin) {
        if (!fin.isCompletedAfterEnd) {
          activePlanCount++;
          totalBalanceCents += fin.currentRow.remainingBalanceCents;
        }
        if (!fin.isBeforeStart && !fin.isCompletedAfterEnd) {
          monthDueCents += fin.currentRow.paymentCents;
          monthPrinCents += fin.currentRow.principalCents;
          monthIntCents += fin.currentRow.interestCents;
        }
        if (fin.warningLevel === 'urgent') {
          alertCount++;
          hasUrgent = true;
        } else if (fin.warningLevel === 'warn') {
          alertCount++;
        }
      }
      return { cat, fin };
    });

    $('loansTotalBalance').textContent = formatCents(totalBalanceCents);
    $('loansActiveCount').textContent = `${activePlanCount} active ${activePlanCount === 1 ? 'plan' : 'plans'}`;
    $('loansMonthMoLabel').textContent = `${MONTH_SHORT[mIdx]} ${activeYear} Payment`;
    $('loansMonthDue').textContent = formatCents(monthDueCents);
    $('loansMonthSplit').textContent = `Prin: ${formatCompact(monthPrinCents)} • Int: ${formatCompact(monthIntCents)}`;

    const alertEl = $('loansAlertCount');
    alertEl.textContent = String(alertCount);
    alertEl.className = `v num ${hasUrgent ? 'text-bad' : alertCount > 0 ? 'text-warn' : 'text-good'}`;
    $('loansAlertHint').textContent = alertCount > 0
      ? `${alertCount} ${alertCount === 1 ? 'item' : 'items'} nearing payoff deadline`
      : 'All schedules on track';

    // Update bottom navigation tab alert highlight
    const navBtn = $('navLoansBtn');
    if (navBtn) {
      navBtn.classList.toggle('has-alert', hasUrgent);
      navBtn.classList.toggle('has-warn', !hasUrgent && alertCount > 0);
    }

    const container = $('loansListContainer');
    if (evaluated.length === 0) {
      container.innerHTML = `<div class="panel empty-state">
        <p>No loans or 0% promotional financing items for <strong>${escapeHtml(activeYear)}</strong> yet.</p>
        <p>Tap <strong>+ Category</strong> (at the top of this tab or on the Budget tab) and select <strong>💳 Loan / 0% Financing</strong> to add an item like a 0% refrigerator or 3% auto loan.</p>
      </div>`;
      return;
    }

    // Group loans by Section / Group
    const groups = new Map();
    for (const entry of evaluated) {
      const g = (entry.cat.group || 'Financing & Loans').trim() || 'Financing & Loans';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(entry);
    }

    let html = '';
    for (const [groupName, groupEntries] of groups.entries()) {
      const gBal = groupEntries.reduce((s, e) => s + (e.fin && !e.fin.isCompletedAfterEnd ? e.fin.currentRow.remainingBalanceCents : 0), 0);
      html += `<div class="group-heading"><span>${escapeHtml(groupName)}</span><span class="num">Bal: ${formatCents(gBal)}</span></div><div class="group-cards-grid">`;

      for (const { cat, fin } of groupEntries) {
        const met = computeCategoryMetrics(cat, activeMonth);
        const isOpen = expandedCards.has(cat.id);
        const monthEntries = getMonthEntries(cat, activeMonth);
        const entriesCount = monthEntries.length;
        const itemOverdue = isItemOverdue(cat, activeYear, activeMonth);

        const itemDueCents = cat.monthlyDueCents ? cat.monthlyDueCents[activeMonth] : null;
        const itemPaidCents = cat.monthlyActualsCents ? cat.monthlyActualsCents[activeMonth] : null;
        const itemIsPaid = itemPaidCents !== null && itemPaidCents !== undefined;
        const itemDueFormatted = formatDueDateForMonth(cat.dueDay, activeYear, activeMonth);
        const currentMonthDisplay = itemIsPaid ? formatCents(itemPaidCents) : '$0.00';

        let itemDueBadgeHtml = '';
        if (itemOverdue) {
          itemDueBadgeHtml = `<span class="due-pill-badge is-overdue num">Overdue${itemDueCents ? ` ${formatCents(itemDueCents)}` : ''}${itemDueFormatted ? ` • ${itemDueFormatted}` : ''}</span>`;
        } else if (itemIsPaid) {
          itemDueBadgeHtml = `<span class="due-pill-badge is-paid num">Paid ${formatCents(itemPaidCents)}${itemDueFormatted ? ` • Due ${itemDueFormatted}` : ''}</span>`;
        } else if (itemDueCents !== null && itemDueCents !== undefined && itemDueCents > 0) {
          itemDueBadgeHtml = `<span class="due-pill-badge num">Due ${formatCents(itemDueCents)}${itemDueFormatted ? ` • ${itemDueFormatted}` : ''}</span>`;
        } else if (itemDueFormatted) {
          const mLbl = normalizePaymentMethod(cat.paymentMethod) === 'auto' ? 'Auto' : 'Manual';
          itemDueBadgeHtml = `<span class="due-pill-badge is-neutral">${mLbl} • Due ${itemDueFormatted}</span>`;
        }

        const aprBadge = fin.apr === 0
          ? `<span class="fin-pill is-zero num">0% APR</span>`
          : `<span class="fin-pill num">${fin.apr.toFixed(2).replace(/\.00$/, '')}% APR</span>`;

        const termPillText = fin.isCompletedAfterEnd
          ? `Paid off (${fin.termMonths} mos)`
          : fin.isBeforeStart
            ? `Starts ${fin.schedule[0].label} (${fin.termMonths} mos)`
            : `Mo ${fin.currentRow.installmentNum} of ${fin.termMonths} (${fin.monthsUntilDeadline} left)`;

        let warnPillHtml = '';
        let panelAlertClass = '';
        let headerAlertBadge = '';
        if (fin.warningLevel === 'urgent') {
          panelAlertClass = ' is-promo-urgent';
          warnPillHtml = `<span class="fin-pill is-urgent num">⚠️ ${escapeHtml(fin.warningText)}</span>`;
          headerAlertBadge = ` <span class="badge-manual-overdue">⚠️ Payoff Due</span>`;
        } else if (fin.warningLevel === 'warn') {
          panelAlertClass = ' is-promo-warn';
          warnPillHtml = `<span class="fin-pill is-warn num">⏰ ${escapeHtml(fin.warningText)}</span>`;
          headerAlertBadge = ` <span class="badge-manual-due">⏰ Payoff Soon</span>`;
        } else if (fin.warningLevel === 'paid_off') {
          warnPillHtml = `<span class="fin-pill is-paid-off">✓ Paid Off</span>`;
        }

        const row = fin.currentRow;
        const prinIntPills = fin.apr === 0
          ? `<span class="fin-pill is-prin num">Principal: ${formatCents(row.principalCents)}</span><span class="fin-pill is-zero num">Interest: $0.00</span>`
          : `<span class="fin-pill is-prin num">Principal: ${formatCents(row.principalCents)}</span><span class="fin-pill is-int num">Interest: ${formatCents(row.interestCents)}</span>`;

        const paidPct = fin.principalCents > 0
          ? Math.min(100, Math.max(0, ((fin.principalCents - row.remainingBalanceCents) / fin.principalCents) * 100))
          : 0;

        let drawerHtml = '';
        if (isOpen) {
          const cells = MONTHS.map((mk, idx) => {
            const v = cat.monthlyActualsCents ? cat.monthlyActualsCents[mk] : null;
            const isAct = mk === activeMonth ? ' active-month' : '';
            return `<button type="button" class="m-cell${isAct}" data-jump-month="${mk}"><span class="ml">${MONTH_SHORT[idx]}</span><span class="mv num">${v !== null && v !== undefined ? formatCents(v) : '—'}</span></button>`;
          }).join('');

          drawerHtml = `
            <div class="audit-drawer">
              <div class="drawer-header">
                <span>12-Month Payment History (tap any month to jump)</span>
                <span class="num">${paidPct.toFixed(0)}% principal paid</span>
              </div>
              <div class="month-grid-12">${cells}</div>
              <div class="drawer-actions">
                <button type="button" class="btn btn-outline btn-sm" data-open-finance="${cat.id}">💳 Schedule &amp; Terms</button>
                <button type="button" class="btn btn-outline btn-sm" data-open-entries="${cat.id}">📅 Bill / Paid (${entriesCount})</button>
                <button type="button" class="btn btn-outline btn-sm" data-edit-cat="${cat.id}">✏ Edit Item</button>
                <button type="button" class="btn btn-outline btn-sm" data-clear-month="${cat.id}">Clear ${MONTH_SHORT[mIdx]}</button>
              </div>
            </div>`;
        }

        html += `
          <div class="cat-card">
            <div class="cat-top">
              <div class="cat-title-wrap">
                <h3 class="cat-name">${escapeHtml(cat.name)}${isHsaLoanCategory(cat) ? ` <span class="cat-hsa-tag" title="Deducted from HSA / HRA bucket (excluded from living budget)">🏥 HSA/HRA</span>` : ''}${headerAlertBadge}${itemOverdue ? ` <span class="badge-manual-overdue">Overdue</span>` : ''}</h3>
                <div class="cat-meta num">Original: ${formatCents(fin.principalCents)} • Monthly: ${formatCents(fin.paymentCents)} • YTD Paid: ${formatCents(met.ytdActual)}</div>
              </div>
              <button type="button" class="icon-btn" data-toggle-drawer="${cat.id}" aria-label="Toggle 12-month history">${isOpen ? '▲' : '▼'}</button>
            </div>

            <div class="finance-card-panel${panelAlertClass}">
              <div class="finance-card-header">
                <div class="finance-card-title num">
                  <span>💳 ${escapeHtml(termPillText)}</span>
                  ${aprBadge}
                  ${warnPillHtml}
                </div>
                <button type="button" class="entries-pill-btn num" data-open-finance="${cat.id}" title="View full amortization schedule or edit loan terms">Schedule / Edit</button>
              </div>
              <div class="finance-split-row num">
                ${prinIntPills}
                <span class="fin-pill num">Bal: ${formatCents(row.remainingBalanceCents)}</span>
                <span class="fin-pill num">Total Cost: ${formatCents(fin.totalRepaymentCents)} (Int: ${formatCents(fin.totalInterestCents)})</span>
                <span class="fin-pill num">Ends ${escapeHtml(fin.payoffLabel)}</span>
              </div>
            </div>

            <div class="cat-current-total-row">
              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                <span>
                  <span class="cat-current-total-label">${MONTH_SHORT[mIdx]} Paid: </span>
                  <span class="cat-current-total-val num">${currentMonthDisplay}</span>
                </span>
                ${itemDueBadgeHtml}
              </div>
              <button type="button" class="entries-pill-btn${itemOverdue ? ' is-overdue' : ''} num" data-open-entries="${cat.id}" title="Set Amount Due, Due Date, or Paid">
                ${entriesCount > 0 ? `📅 Bill / Paid (${entriesCount})` : '📅 Bill / Paid'}
              </button>
            </div>

            <div class="quick-entry-row">
              <div class="entry-input-wrap">
                <span class="entry-prefix">$</span>
                <input type="text" class="month-input num" inputmode="decimal" data-quick-entry-input="${cat.id}" placeholder="Payment amount...">
              </div>
              <button type="button" class="btn-quick-add" data-quick-add="${cat.id}" title="Record ${MONTH_SHORT[mIdx]} payment">+ Pay</button>
              <button type="button" class="btn-quick-sub" data-quick-sub="${cat.id}" title="Subtract from ${MONTH_SHORT[mIdx]} Paid">− Sub</button>
            </div>

            <div class="progress-track">
              <div class="progress-fill fill-good" style="width:${paidPct.toFixed(1)}%;"></div>
            </div>
            ${drawerHtml}
          </div>`;
      }
      html += `</div>`;
    }
    container.innerHTML = html;
  }

  // ---- Previous-Year Full-Year Analysis & New-Year Adjustment Engine ----
  function openYearAnalysisModal(preferredSourceYear, preferredTargetYear) {
    const years = Object.keys(state.years || {}).sort();
    if (years.length === 0) {
      showToast('No fiscal years available to analyze.');
      return;
    }

    const selSrc = $('analysisSourceYear');
    selSrc.innerHTML = years
      .map((y) => `<option value="${escapeHtml(y)}">${escapeHtml(y)}</option>`)
      .join('');

    let srcYr = preferredSourceYear && years.includes(preferredSourceYear)
      ? preferredSourceYear
      : years[years.length - 1];
    selSrc.value = srcYr;

    const defaultTarget = preferredTargetYear && /^\d{4}$/.test(preferredTargetYear)
      ? preferredTargetYear
      : String((parseInt(srcYr, 10) || new Date().getFullYear()) + 1);
    $('analysisTargetYear').value = defaultTarget;

    analysisActivePreset = 'keep';
    document.querySelectorAll('[data-an-preset]').forEach((b) => {
      b.classList.toggle('active', b.dataset.anPreset === 'keep');
    });
    buildYearAnalysisData(srcYr, defaultTarget);
    $('modalYearAnalysis').classList.add('open');
  }

  function getAnalysisPctNumber() {
    const el = $('analysisPctInput');
    if (!el) return 0;
    const v = parseFloat(el.value);
    return Number.isFinite(v) ? v : 0;
  }

  function formatAnalysisPctTag(pct) {
    const clean = Number.isInteger(pct) ? String(pct) : String(Number(pct.toFixed(1)));
    return pct >= 0 ? `+${clean}%` : `${clean}%`;
  }

  function computeAnalysisPctAmountCents(baseCents, pct) {
    return Math.round((baseCents * (1 + pct / 100)) / 100) * 100;
  }

  function syncAnalysisRowFinal(row) {
    if (!row || row.customFinal) return;
    const pct = getAnalysisPctNumber();
    row.finalCents = row.usePct ? computeAnalysisPctAmountCents(row.baseCents, pct) : row.baseCents;
  }

  function buildYearAnalysisData(srcYr, targetYr) {
    const srcObj = ensureYearObj(srcYr);
    const targetObj = state.years && state.years[targetYr];
    const existingTargetByName = new Map();
    if (targetObj && Array.isArray(targetObj.categories)) {
      for (const tc of targetObj.categories) {
        existingTargetByName.set((tc.name || '').trim().toLowerCase(), tc);
      }
    }

    analysisRows = srcObj.categories.map((cat) => {
      const met = computeCategoryMetrics(cat, '12', srcObj);
      const priorBudgetCents = met.annual;
      const priorSpentCents = met.totalYearActual;
      const varianceCents = priorBudgetCents - priorSpentCents;

      const existingTarget = existingTargetByName.get((cat.name || '').trim().toLowerCase());
      const rawBase = existingTarget
        ? (existingTarget.annualBudgetCents || 0)
        : priorBudgetCents;
      const baseCents = Math.round(rawBase / 100) * 100;

      return {
        sourceCat: cat,
        name: cat.name,
        group: cat.group || 'General',
        usePriorReserve: Boolean(cat.usePriorReserve),
        priorReserveCents: met.priorReserveCents,
        remainingReserveCents: Math.max(0, met.remainingReserveCents || 0),
        originalReserveShortfallCents: met.originalReserveShortfallCents,
        savingsCoverCents: met.savingsCoverCents,
        priorBudgetCents,
        priorSpentCents,
        enteredMonthsCount: met.enteredMonthsCount,
        varianceCents,
        baseCents,
        usePct: false,
        customFinal: false,
        finalCents: baseCents
      };
    });

    renderYearAnalysisModal();
  }

  function applyPresetToAnalysisRows(preset) {
    analysisActivePreset = preset;
    document.querySelectorAll('[data-an-preset]').forEach((b) => {
      b.classList.toggle('active', b.dataset.anPreset === preset);
    });

    for (const row of analysisRows) {
      let rawBase = row.priorBudgetCents;
      if (preset === 'actuals') {
        rawBase = row.priorSpentCents;
      } else if (preset === 'over_only') {
        rawBase = row.priorSpentCents > row.priorBudgetCents ? row.priorSpentCents : row.priorBudgetCents;
      }
      row.baseCents = Math.round(rawBase / 100) * 100;
      row.usePct = false;
      row.customFinal = false;
      row.finalCents = row.baseCents;
    }

    renderYearAnalysisModal();
  }

  function updateYearAnalysisSummaryTiles() {
    const srcYr = $('analysisSourceYear').value;
    const targetYr = ($('analysisTargetYear').value || '').trim() || String((parseInt(srcYr, 10) || 2026) + 1);
    const srcObj = ensureYearObj(srcYr);
    const srcTotals = getYearBudgetTotals(srcObj, '12');
    const pct = getAnalysisPctNumber();
    const pctTag = formatAnalysisPctTag(pct);

    let totalPrevSpent = 0;
    let totalBaseBudget = 0;
    let totalFinalBudget = 0;
    let maxMonthsEntered = 0;
    let pctCheckedCount = 0;
    let customCount = 0;

    for (const r of analysisRows) {
      totalPrevSpent += r.priorSpentCents;
      totalBaseBudget += r.baseCents;
      totalFinalBudget += r.finalCents;
      if (r.usePct && !r.customFinal) pctCheckedCount++;
      if (r.customFinal) customCount++;
      if (r.enteredMonthsCount > maxMonthsEntered) maxMonthsEntered = r.enteredMonthsCount;
    }

    const totalPrevBudget = srcTotals.effectiveAnnualBudgetCents;
    const variance = totalPrevBudget - totalPrevSpent;
    const pctUsed = totalPrevBudget > 0 ? (totalPrevSpent / totalPrevBudget) * 100 : 0;
    const baseDelta = totalBaseBudget - totalPrevBudget;
    const finalVsBase = totalFinalBudget - totalBaseBudget;

    $('yearAnalysisTitle').textContent = `📊 ${srcYr} Full-Year Analysis & ${targetYr} Adjustments`;
    $('anPrevBudgetLabel').textContent = srcTotals.hasIncomeBudget ? `${srcYr} Income Budget` : `${srcYr} Budget`;
    $('anPrevBudget').textContent = formatWholeDollars(totalPrevBudget);
    $('anMonthsEntered').textContent = `${maxMonthsEntered} of 12 mos entered`;

    $('anPrevSpentLabel').textContent = `${srcYr} Full-Year Spent`;
    $('anPrevSpent').textContent = formatWholeDollars(totalPrevSpent);
    $('anPrevPctUsed').textContent = `${pctUsed.toFixed(1)}% of budget used`;

    const varEl = $('anPrevVariance');
    const statusEl = $('anPrevStatus');
    const roundedVar = Math.round(variance / 100);
    if (roundedVar > 0) {
      varEl.textContent = formatWholeDollars(variance);
      varEl.className = 'v num text-good';
      statusEl.textContent = 'Under budget for year';
      statusEl.className = 'sub text-good';
    } else if (roundedVar < 0) {
      varEl.textContent = formatWholeDollars(Math.abs(variance));
      varEl.className = 'v num text-bad';
      statusEl.textContent = 'Over budget for year';
      statusEl.className = 'sub text-bad';
    } else {
      varEl.textContent = '$0';
      varEl.className = 'v num';
      statusEl.textContent = 'On budget';
      statusEl.className = 'sub';
    }

    if ($('anBaseTotalLabel')) $('anBaseTotalLabel').textContent = `${targetYr} Base Total`;
    if ($('anBaseTotal')) $('anBaseTotal').textContent = formatWholeDollars(totalBaseBudget);
    const baseDeltaEl = $('anBaseDelta');
    if (baseDeltaEl) {
      baseDeltaEl.textContent = `${formatWholeDollars(baseDelta, true)} vs ${srcYr}`;
      baseDeltaEl.className = `sub num ${baseDelta > 0 ? 'text-warn' : baseDelta < 0 ? 'text-good' : ''}`;
    }

    $('anNewTotalLabel').textContent = `${targetYr} Final Budget`;
    $('anNewTotal').textContent = formatWholeDollars(totalFinalBudget);
    const deltaEl = $('anNewDelta');
    const detailParts = [];
    if (pctCheckedCount > 0) detailParts.push(`${pctCheckedCount} using ${pctTag}`);
    if (customCount > 0) detailParts.push(`${customCount} custom`);
    const detailSuffix = detailParts.length > 0 ? ` (${detailParts.join(', ')})` : ` (same as base)`;
    deltaEl.textContent = `${formatWholeDollars(finalVsBase, true)} vs base${detailSuffix}`;
    deltaEl.className = `sub num ${finalVsBase > 0 ? 'text-warn' : finalVsBase < 0 ? 'text-good' : ''}`;

    const surplusHintEl = $('analysisSurplusAvailHint');
    if (surplusHintEl) {
      const availSurplus = Math.max(0, variance);
      const includeReserveCarry = $('analysisIncludePriorReserve') ? $('analysisIncludePriorReserve').checked : true;
      let releasedPreviewCents = 0;
      let reserveCarryPreviewCents = 0;
      for (const r of analysisRows) {
        if (r.sourceCat.usePriorReserve && r.sourceCat.reserveNoRollover) {
          const mPrev = computeCategoryMetrics(r.sourceCat, '12', srcObj);
          releasedPreviewCents += Math.max(0, mPrev.remainingReserveCents || 0);
        }
        reserveCarryPreviewCents += computeNextYearCategoryReserveCarryCents(r.sourceCat, srcObj, includeReserveCarry);
      }
      surplusHintEl.textContent = `Full-year unspent: ${formatWholeDollars(availSurplus)} • Released reserve unspent: ${formatWholeDollars(releasedPreviewCents)} • ${targetYr} Reserve Carryover: ${formatWholeDollars(reserveCarryPreviewCents)}`;
    }

    const targetExists = Boolean(state.years && state.years[targetYr] && state.years[targetYr].categories.length > 0);
    $('btnSaveYearAnalysis').textContent = targetExists
      ? `✅ Update ${targetYr} Annual Budgets`
      : `✅ Create & Save ${targetYr} Budget`;
  }

  function renderYearAnalysisModal() {
    const srcYr = $('analysisSourceYear').value;
    const targetYr = ($('analysisTargetYear').value || '').trim() || String((parseInt(srcYr, 10) || 2026) + 1);
    const pct = getAnalysisPctNumber();
    const pctTag = formatAnalysisPctTag(pct);

    updateYearAnalysisSummaryTiles();

    const listEl = $('analysisCatList');
    if (analysisRows.length === 0) {
      listEl.innerHTML = `<div class="empty-state">No categories found in ${escapeHtml(srcYr)} to analyze.</div>`;
      return;
    }

    const anQ = ($('analysisFindInput') ? $('analysisFindInput').value : '').trim().toLowerCase();
    if ($('btnClearAnalysisFind')) $('btnClearAnalysisFind').style.display = anQ ? 'inline-flex' : 'none';
    const indexedAnRows = analysisRows
      .map((r, idx) => ({ r, idx }))
      .filter(({ r }) => !anQ || (r.name || '').toLowerCase().includes(anQ) || (r.group || '').toLowerCase().includes(anQ));
    if (indexedAnRows.length === 0) {
      listEl.innerHTML = `<div class="empty-state" style="padding:16px;">No categories match "<strong>${escapeHtml(anQ)}</strong>".</div>`;
      return;
    }

    listEl.innerHTML = indexedAnRows
      .map(({ r, idx }) => {
        const diff = r.varianceCents;
        const pctDiff = r.priorBudgetCents > 0
          ? Math.abs(((r.priorSpentCents - r.priorBudgetCents) / r.priorBudgetCents) * 100)
          : 0;

        const roundedDiff = Math.round(diff / 100);
        let badgeHtml = `<span class="v-pill v-neutral num">On budget ($0)</span>`;
        if (roundedDiff < 0) {
          badgeHtml = `<span class="v-pill v-bad num">Over by ${formatWholeDollars(Math.abs(diff))} (+${pctDiff.toFixed(0)}%)</span>`;
        } else if (roundedDiff > 0) {
          badgeHtml = `<span class="v-pill v-good num">Under by ${formatWholeDollars(diff)} (-${pctDiff.toFixed(0)}%)</span>`;
        }

        const savCoverBadge = r.savingsCoverCents > 0
          ? ` <span class="badge-savings-cover num">🏦 ${formatWholeDollars(r.savingsCoverCents)} covered from Savings</span>`
          : '';
        const reserveShortfallNote = (r.usePriorReserve && r.originalReserveShortfallCents > 0)
          ? ` • Reserve exceeded by ${formatWholeDollars(r.originalReserveShortfallCents)}`
          : '';

        const baseVal = String(Math.round(r.baseCents / 100));
        const pctPreviewCents = computeAnalysisPctAmountCents(r.baseCents, pct);
        const pctDeltaCents = pctPreviewCents - r.baseCents;
        const finalVal = String(Math.round(r.finalCents / 100));
        const customBadgeHtml = r.customFinal ? `<span class="analysis-custom-badge">Custom</span>` : '';

        return `
          <div class="analysis-cat-card">
            <div class="analysis-cat-top">
              <div>
                <div class="analysis-cat-title">
                  <span>${escapeHtml(r.name)}</span>
                  <span class="badge-mini">${escapeHtml(r.group)}</span>
                  ${r.usePriorReserve ? '<span class="badge-reserve">Prior-Yr Reserve</span>' : ''}
                  ${savCoverBadge}
                </div>
                <div class="analysis-cat-stats num">
                  ${r.usePriorReserve ? `${escapeHtml(srcYr)} Starting Reserve: ${formatWholeDollars(r.priorReserveCents)}` : `${escapeHtml(srcYr)} Orig. Budget: ${formatWholeDollars(r.priorBudgetCents)}`} • Full-Year Spent: ${formatWholeDollars(r.priorSpentCents)}${reserveShortfallNote}
                </div>
              </div>
              ${badgeHtml}
            </div>
            <div class="analysis-cat-edit-row">
              <span style="font-size:12px; font-weight:700; color:var(--text-muted);">${escapeHtml(targetYr)} Base:</span>
              <div class="analysis-amt-wrap">
                <span class="entry-prefix">$</span>
                <input type="text" class="num" inputmode="decimal" data-an-base-idx="${idx}" value="${escapeHtml(baseVal)}" aria-label="${escapeHtml(r.name)} ${escapeHtml(targetYr)} base budget">
              </div>
              <button type="button" class="mini-chip-btn num" data-an-set-actual="${idx}">Use Actual (${formatWholeDollars(r.priorSpentCents)})</button>
              <button type="button" class="mini-chip-btn num" data-an-set-prior="${idx}">Use Prior (${formatWholeDollars(r.priorBudgetCents)})</button>
            </div>
            <div class="analysis-cat-final-row">
              <label class="analysis-pct-opt-label num${r.usePct && !r.customFinal ? ' is-checked' : ''}">
                <input type="checkbox" data-an-use-pct="${idx}"${r.usePct ? ' checked' : ''}>
                <span>Use ${escapeHtml(pctTag)}: <strong>${formatWholeDollars(pctPreviewCents)}</strong> (${formatWholeDollars(pctDeltaCents, true)})</span>
              </label>
              <div class="analysis-final-group">
                <span class="analysis-final-label">Final ${escapeHtml(targetYr)}:</span>
                <div class="analysis-amt-wrap analysis-final-wrap">
                  <span class="entry-prefix">$</span>
                  <input type="text" class="num" inputmode="decimal" data-an-final-idx="${idx}" value="${escapeHtml(finalVal)}" aria-label="${escapeHtml(r.name)} ${escapeHtml(targetYr)} final budget">
                </div>
                ${customBadgeHtml}
              </div>
            </div>
          </div>`;
      })
      .join('');
  }

  function computeNextYearCategoryReserveCarryCents(srcCat, srcObj = null, includePriorReserveCarry = true) {
    const met = computeCategoryMetrics(srcCat, '12', srcObj);
    const unspentPrior = (includePriorReserveCarry && srcCat.usePriorReserve && !srcCat.reserveNoRollover)
      ? Math.max(0, met.remainingReserveCents || 0)
      : 0;
    const setAside = Math.max(0, Math.round(Number(srcCat.nextYearReserveCents) || 0));
    return unspentPrior + setAside;
  }

  function flushPendingYearAnalysisInputs() {
    const listEl = $('analysisCatList');
    if (!listEl || !Array.isArray(analysisRows) || analysisRows.length === 0) return;
    const baseInputs = listEl.querySelectorAll('input[data-an-base-idx]');
    for (let i = 0; i < baseInputs.length; i++) {
      const inp = baseInputs[i];
      const idx = parseInt(inp.dataset.anBaseIdx, 10);
      const row = analysisRows[idx];
      if (!row) continue;
      const parsed = parseMathExpressionToCents(inp.value);
      if (!parsed.error && parsed.cents !== null && parsed.cents >= 0) {
        const nextBase = Math.round(parsed.cents / 100) * 100;
        if (nextBase !== row.baseCents) {
          row.baseCents = nextBase;
          if (!row.customFinal) syncAnalysisRowFinal(row);
        }
      }
    }
    const finalInputs = listEl.querySelectorAll('input[data-an-final-idx]');
    for (let i = 0; i < finalInputs.length; i++) {
      const inp = finalInputs[i];
      const idx = parseInt(inp.dataset.anFinalIdx, 10);
      const row = analysisRows[idx];
      if (!row) continue;
      const parsed = parseMathExpressionToCents(inp.value);
      if (!parsed.error && parsed.cents !== null && parsed.cents >= 0) {
        const nextFinal = Math.round(parsed.cents / 100) * 100;
        if (nextFinal !== row.finalCents) {
          row.finalCents = nextFinal;
          const expectedAuto = row.usePct
            ? computeAnalysisPctAmountCents(row.baseCents, getAnalysisPctNumber())
            : row.baseCents;
          row.customFinal = (nextFinal !== expectedAuto);
        }
      }
    }
  }

  async function saveYearAnalysisAdjustments() {
    flushPendingYearAnalysisInputs();
    const srcYr = $('analysisSourceYear').value;
    const targetYr = ($('analysisTargetYear').value || '').trim();
    if (!targetYr || !/^\d{4}$/.test(targetYr)) {
      showToast('Enter a valid 4-digit target fiscal year.');
      return;
    }
    if (targetYr === srcYr) {
      showToast('Target year must be different from the source year being analyzed.');
      return;
    }
    if (analysisRows.length === 0) {
      showToast('No categories to save.');
      return;
    }

    const srcObj = ensureYearObj(srcYr);
    const includePriorReserveCarry = $('analysisIncludePriorReserve') ? $('analysisIncludePriorReserve').checked : true;
    const existingTarget = state.years && state.years[targetYr];
    const hasExistingCats = Boolean(existingTarget && Array.isArray(existingTarget.categories) && existingTarget.categories.length > 0);

    if (hasExistingCats) {
      if (Array.isArray(srcObj.customGroups) && srcObj.customGroups.length > 0) {
        if (!Array.isArray(existingTarget.customGroups)) existingTarget.customGroups = [];
        const existingGrpSet = new Set(existingTarget.customGroups.map((g) => String(g || '').trim().toLowerCase()));
        for (const cg of srcObj.customGroups) {
          const cleanG = String(cg || '').trim();
          if (cleanG && !existingGrpSet.has(cleanG.toLowerCase())) {
            existingTarget.customGroups.push(cleanG);
            existingGrpSet.add(cleanG.toLowerCase());
          }
        }
      }
      const existingByName = new Map();
      for (const c of existingTarget.categories) {
        existingByName.set((c.name || '').trim().toLowerCase(), c);
      }

      for (const r of analysisRows) {
        const key = r.name.trim().toLowerCase();
        const match = existingByName.get(key);
        if (match) {
          match.group = r.group;
          match.annualBudgetCents = r.finalCents;
          match.rollover = false;
        } else {
          const notes = {};
          const clonedSubs = getCategorySubItems(r.sourceCat).map((sub) => ({
            id: uid('sub'),
            name: sub.name,
            note: sub.note || '',
            paymentMethod: normalizePaymentMethod(sub.paymentMethod),
            autoFundedBy: normalizeAutoFundedBy(sub.autoFundedBy),
            autoFundedCard: normalizeAutoFundedBy(sub.autoFundedBy) === 'card' ? String(sub.autoFundedCard || '').trim() : '',
            billPayer: Boolean(sub.billPayer),
            frequency: normalizeFrequency(sub.frequency),
            billMonth: normalizeBillMonth(sub.billMonth),
            dueDay: normalizeDueDay(sub.dueDay),
            defaultDueCents: (sub.defaultDueCents && sub.defaultDueCents > 0) ? Math.round(Number(sub.defaultDueCents)) : null,
            monthlyActualsCents: createEmptyMonthMap()
          }));
          existingTarget.categories.push({
            id: uid('cat'),
            name: r.name,
            group: r.group,
            description: String(r.sourceCat.description || '').trim(),
            annualBudgetCents: r.finalCents,
            paymentMethod: normalizePaymentMethod(r.sourceCat.paymentMethod),
            autoFundedBy: normalizeAutoFundedBy(r.sourceCat.autoFundedBy),
            autoFundedCard: normalizeAutoFundedBy(r.sourceCat.autoFundedBy) === 'card' ? String(r.sourceCat.autoFundedCard || '').trim() : '',
            billPayer: Boolean(r.sourceCat.billPayer),
            frequency: normalizeFrequency(r.sourceCat.frequency),
            billMonth: normalizeBillMonth(r.sourceCat.billMonth),
            dueDay: normalizeDueDay(r.sourceCat.dueDay),
            defaultDueCents: (r.sourceCat.defaultDueCents && r.sourceCat.defaultDueCents > 0) ? Math.round(Number(r.sourceCat.defaultDueCents)) : null,
            rollover: false,
            flexiblePacing: Boolean(r.sourceCat.flexiblePacing),
            usePriorReserve: Boolean(r.sourceCat.usePriorReserve || (r.sourceCat.nextYearReserveCents || 0) > 0),
            reserveNoRollover: Boolean(r.sourceCat.reserveNoRollover),
            priorReserveCents: computeNextYearCategoryReserveCarryCents(r.sourceCat, srcObj, includePriorReserveCarry),
            nextYearReserveCents: Math.max(0, Math.round(Number(r.sourceCat.nextYearReserveCents) || 0)),
            defaultPayType: getCategoryDefaultPayType(r.sourceCat),
            financePlan: r.sourceCat.financePlan ? { ...r.sourceCat.financePlan } : undefined,
            monthlyDueCents: createEmptyMonthMap(),
            monthlyActualsCents: createEmptyMonthMap(),
            subItems: clonedSubs,
            notes
          });
        }
      }
    } else {
      const totalPrev = analysisRows.reduce((s, r) => s + r.priorBudgetCents, 0);
      const totalNew = analysisRows.reduce((s, r) => s + r.finalCents, 0);
      const ratio = totalPrev > 0 ? totalNew / totalPrev : 1;

      const newCats = analysisRows.map((r) => {
        const notes = {};
        const clonedSubs = getCategorySubItems(r.sourceCat).map((sub) => ({
          id: uid('sub'),
          name: sub.name,
          note: sub.note || '',
          paymentMethod: normalizePaymentMethod(sub.paymentMethod),
          autoFundedBy: normalizeAutoFundedBy(sub.autoFundedBy),
          autoFundedCard: normalizeAutoFundedBy(sub.autoFundedBy) === 'card' ? String(sub.autoFundedCard || '').trim() : '',
          billPayer: Boolean(sub.billPayer),
          frequency: normalizeFrequency(sub.frequency),
          billMonth: normalizeBillMonth(sub.billMonth),
          dueDay: normalizeDueDay(sub.dueDay),
          defaultDueCents: (sub.defaultDueCents && sub.defaultDueCents > 0) ? Math.round(Number(sub.defaultDueCents)) : null,
          monthlyActualsCents: createEmptyMonthMap()
        }));
        return {
          id: uid('cat'),
          name: r.name,
          group: r.group,
          description: String(r.sourceCat.description || '').trim(),
          annualBudgetCents: r.finalCents,
          paymentMethod: normalizePaymentMethod(r.sourceCat.paymentMethod),
          autoFundedBy: normalizeAutoFundedBy(r.sourceCat.autoFundedBy),
          autoFundedCard: normalizeAutoFundedBy(r.sourceCat.autoFundedBy) === 'card' ? String(r.sourceCat.autoFundedCard || '').trim() : '',
          billPayer: Boolean(r.sourceCat.billPayer),
          frequency: normalizeFrequency(r.sourceCat.frequency),
          billMonth: normalizeBillMonth(r.sourceCat.billMonth),
          dueDay: normalizeDueDay(r.sourceCat.dueDay),
          defaultDueCents: (r.sourceCat.defaultDueCents && r.sourceCat.defaultDueCents > 0) ? Math.round(Number(r.sourceCat.defaultDueCents)) : null,
          rollover: false,
          flexiblePacing: Boolean(r.sourceCat.flexiblePacing),
          usePriorReserve: Boolean(r.sourceCat.usePriorReserve || (r.sourceCat.nextYearReserveCents || 0) > 0),
          reserveNoRollover: Boolean(r.sourceCat.reserveNoRollover),
          priorReserveCents: computeNextYearCategoryReserveCarryCents(r.sourceCat, srcObj, includePriorReserveCarry),
          nextYearReserveCents: Math.max(0, Math.round(Number(r.sourceCat.nextYearReserveCents) || 0)),
          defaultPayType: getCategoryDefaultPayType(r.sourceCat),
          financePlan: r.sourceCat.financePlan ? { ...r.sourceCat.financePlan } : undefined,
          monthlyDueCents: createEmptyMonthMap(),
          monthlyActualsCents: createEmptyMonthMap(),
          subItems: clonedSubs,
          notes
        };
      });

      const clonedIncomeSources = (srcObj.incomeSources || []).map((inc) => ({
        id: uid('inc'),
        name: inc.name,
        annualAmountCents: inc.annualAmountCents || 0
      }));

      const clonedSources = srcObj.fundingSources.map((s) => ({
        id: uid('src'),
        name: s.name,
        type: s.type,
        annualTargetCents: Math.round((s.annualTargetCents || 0) * ratio),
        defaultTaxWithholdingRate: s.defaultTaxWithholdingRate,
        syncNetToBudget: s.type === 'ira_taxes_only' ? false : s.syncNetToBudget !== false,
        monthlyDistributions: createEmptyMonthMap()
      }));

      const srcHsaLeftCents = Math.max(0, Math.round(Number(srcObj.hsaBalanceCents) || 0) - getYearHsaSummary(srcObj, '12').fullYearCents);
      const srcStartSavCents = Math.max(0, Math.round(Number(srcObj.additionalSavingsBalanceCents) || 0));
      const srcManualSavPulledCents = Array.isArray(srcObj.savingsTransfers)
        ? srcObj.savingsTransfers.reduce((s, t) => s + (t.amountCents || 0), 0)
        : 0;
      const carriedSavBalanceCents = Math.max(0, srcStartSavCents - srcManualSavPulledCents);
      const clonedCustomGroups = Array.isArray(srcObj.customGroups)
        ? srcObj.customGroups.map((g) => String(g || '').trim()).filter(Boolean)
        : [];
      state.years[targetYr] = {
        label: `${targetYr} Budget`,
        incomeSources: clonedIncomeSources,
        extraIncome: [],
        categories: newCats,
        customGroups: clonedCustomGroups,
        fundingSources: clonedSources,
        additionalSavingsBalanceCents: carriedSavBalanceCents,
        hsaBalanceCents: srcHsaLeftCents,
        priorReservePoolOverrideCents: null,
        priorCarryoverOverrideCents: 0
      };
    }

    activeYear = targetYr;
    activeMonth = '01';
    $('modalYearAnalysis').classList.remove('open');
    await persistState();
    renderAll();
    switchView('view-budget');
    showToast(`Saved adjusted ${targetYr} budget from ${srcYr} analysis`);
  }
  // ---- Year-vs-Year Side-by-Side Comparison Engine (Read-Only) ----
  function formatPctChange(baseCents, compCents) {
    if (!baseCents || baseCents === 0) {
      if (!compCents || compCents === 0) return '0.0%';
      return 'new';
    }
    const pct = ((compCents - baseCents) / Math.abs(baseCents)) * 100;
    const sign = pct > 0 ? '+' : '';
    return `${sign}${pct.toFixed(1)}%`;
  }

  function openYearCompareModal(preferredYearA, preferredYearB) {
    const years = Object.keys(state.years || {}).sort();
    if (years.length === 0) {
      showToast('No fiscal years available to compare.');
      return;
    }

    $('compareSingleYearNotice').style.display = years.length < 2 ? 'block' : 'none';

    const optsHtml = years
      .map((y) => `<option value="${escapeHtml(y)}">${escapeHtml(y)}</option>`)
      .join('');
    $('compareYearA').innerHTML = optsHtml;
    $('compareYearB').innerHTML = optsHtml;

    let yrB = preferredYearB && years.includes(preferredYearB)
      ? preferredYearB
      : (years.includes(activeYear) ? activeYear : years[years.length - 1]);

    let yrA = preferredYearA && years.includes(preferredYearA) ? preferredYearA : '';
    if (!yrA) {
      const otherYears = years.filter((y) => y !== yrB);
      yrA = otherYears.length > 0 ? otherYears[0] : yrB;
    }

    $('compareYearA').value = yrA;
    $('compareYearB').value = yrB;

    compareScope = 'full';
    document.querySelectorAll('[data-cmp-scope]').forEach((b) => {
      b.classList.toggle('active', b.dataset.cmpScope === 'full');
    });
    const mShort = MONTH_SHORT[MONTHS.indexOf(activeMonth)] || 'Dec';
    $('btnCompareScopeYtd').textContent = `YTD (Jan–${mShort})`;

    $('compareGroupFilter').value = '__ALL__';
    $('compareSortSelect').value = 'default';

    renderYearCompareModal();
    $('modalYearCompare').classList.add('open');
  }

  function computeYearScopedTotals(yearObj, scopeMonthKey) {
    const totals = getYearBudgetTotals(yearObj, scopeMonthKey);
    const isFull = scopeMonthKey === '12';
    const spentCents = isFull ? totals.totalYearSpentCents : totals.ytdSpentCents;
    const incomeCents = totals.effectiveAnnualBudgetCents;
    const allocCents = totals.allocatedCatsCents;
    const netCents = incomeCents - spentCents;
    return {
      spentCents,
      incomeCents,
      allocCents,
      netCents,
      hasIncomeBudget: totals.hasIncomeBudget
    };
  }

  function renderYearCompareModal() {
    const yrA = $('compareYearA').value;
    const yrB = $('compareYearB').value;
    const objA = ensureYearObj(yrA);
    const objB = ensureYearObj(yrB);

    const scopeMonthKey = compareScope === 'ytd' ? activeMonth : '12';
    const mShort = MONTH_SHORT[MONTHS.indexOf(activeMonth)] || 'Dec';
    const scopeText = compareScope === 'ytd' ? `Jan–${mShort}` : 'Full Year';

    $('yearCompareTitle').textContent = `⚖️ ${yrA} vs. ${yrB} Comparison (${scopeText})`;

    const totA = computeYearScopedTotals(objA, scopeMonthKey);
    const totB = computeYearScopedTotals(objB, scopeMonthKey);

    // 1. Spending Summary Tile
    $('cmpSpendHeader').textContent = `Spending (${scopeText})`;
    $('cmpSpendValues').textContent = `${yrA}: ${formatWholeDollars(totA.spentCents)}  →  ${yrB}: ${formatWholeDollars(totB.spentCents)}`;
    const spendDiff = totB.spentCents - totA.spentCents;
    const spendPct = formatPctChange(totA.spentCents, totB.spentCents);
    const spendDeltaEl = $('cmpSpendDelta');
    spendDeltaEl.textContent = `${formatWholeDollars(spendDiff, true)} (${spendPct})`;
    spendDeltaEl.className = `compare-tile-delta num ${spendDiff > 0 ? 'text-bad' : spendDiff < 0 ? 'text-good' : ''}`;

    // 2. Income / Budget Summary Tile
    $('cmpIncomeHeader').textContent = (totA.hasIncomeBudget || totB.hasIncomeBudget) ? 'Total Income Budget' : 'Total Annual Budget';
    $('cmpIncomeValues').textContent = `${yrA}: ${formatWholeDollars(totA.incomeCents)}  →  ${yrB}: ${formatWholeDollars(totB.incomeCents)}`;
    const incDiff = totB.incomeCents - totA.incomeCents;
    const incPct = formatPctChange(totA.incomeCents, totB.incomeCents);
    const incDeltaEl = $('cmpIncomeDelta');
    incDeltaEl.textContent = `${formatWholeDollars(incDiff, true)} (${incPct})`;
    incDeltaEl.className = `compare-tile-delta num ${incDiff > 0 ? 'text-good' : incDiff < 0 ? 'text-bad' : ''}`;

    // 3. Net Cushion Summary Tile
    $('cmpNetHeader').textContent = `Net Remaining (${scopeText})`;
    $('cmpNetValues').textContent = `${yrA}: ${formatWholeDollars(totA.netCents)}  →  ${yrB}: ${formatWholeDollars(totB.netCents)}`;
    const netDiff = totB.netCents - totA.netCents;
    const netDeltaEl = $('cmpNetDelta');
    netDeltaEl.textContent = `${formatWholeDollars(netDiff, true)} change`;
    netDeltaEl.className = `compare-tile-delta num ${netDiff > 0 ? 'text-good' : netDiff < 0 ? 'text-bad' : ''}`;

    // 4. Category Allocations Summary Tile
    $('cmpAllocValues').textContent = `${yrA}: ${formatWholeDollars(totA.allocCents)}  →  ${yrB}: ${formatWholeDollars(totB.allocCents)}`;
    const allocDiff = totB.allocCents - totA.allocCents;
    const allocPct = formatPctChange(totA.allocCents, totB.allocCents);
    const allocDeltaEl = $('cmpAllocDelta');
    allocDeltaEl.textContent = `${formatWholeDollars(allocDiff, true)} (${allocPct})`;
    allocDeltaEl.className = `compare-tile-delta num ${allocDiff > 0 ? 'text-warn' : allocDiff < 0 ? 'text-good' : ''}`;

    // Match categories across Year A and Year B by normalized category name
    const mapA = new Map();
    for (const c of objA.categories) {
      mapA.set((c.name || '').trim().toLowerCase(), c);
    }
    const mapB = new Map();
    for (const c of objB.categories) {
      mapB.set((c.name || '').trim().toLowerCase(), c);
    }

    const combinedKeys = [];
    const seenKeys = new Set();
    for (const c of objB.categories) {
      const k = (c.name || '').trim().toLowerCase();
      if (!seenKeys.has(k)) {
        seenKeys.add(k);
        combinedKeys.push(k);
      }
    }
    for (const c of objA.categories) {
      const k = (c.name || '').trim().toLowerCase();
      if (!seenKeys.has(k)) {
        seenKeys.add(k);
        combinedKeys.push(k);
      }
    }

    const groupSet = new Set();
    let rows = combinedKeys.map((key, idx) => {
      const catA = mapA.get(key) || null;
      const catB = mapB.get(key) || null;
      const displayName = (catB && catB.name) || (catA && catA.name) || 'Category';
      const displayGroup = ((catB && catB.group) || (catA && catA.group) || 'General').trim() || 'General';
      groupSet.add(displayGroup);

      const metA = catA ? computeCategoryMetrics(catA, scopeMonthKey, objA) : null;
      const metB = catB ? computeCategoryMetrics(catB, scopeMonthKey, objB) : null;

      const spentA = metA ? (compareScope === 'ytd' ? metA.ytdActual : metA.totalYearActual) : 0;
      const spentB = metB ? (compareScope === 'ytd' ? metB.ytdActual : metB.totalYearActual) : 0;
      const budgetA = metA ? metA.annual : 0;
      const budgetB = metB ? metB.annual : 0;
      const diffCents = spentB - spentA;

      // Match Sub-Items across Year A and Year B if present
      const subsA = catA ? getCategorySubItems(catA) : [];
      const subsB = catB ? getCategorySubItems(catB) : [];
      const subMapA = new Map(subsA.map((s) => [(s.name || '').trim().toLowerCase(), s]));
      const subMapB = new Map(subsB.map((s) => [(s.name || '').trim().toLowerCase(), s]));
      const subKeys = [];
      const seenSub = new Set();
      for (const s of subsB) {
        const sk = (s.name || '').trim().toLowerCase();
        if (!seenSub.has(sk)) { seenSub.add(sk); subKeys.push(sk); }
      }
      for (const s of subsA) {
        const sk = (s.name || '').trim().toLowerCase();
        if (!seenSub.has(sk)) { seenSub.add(sk); subKeys.push(sk); }
      }

      const subComparisons = subKeys.map((sk) => {
        const sA = subMapA.get(sk) || null;
        const sB = subMapB.get(sk) || null;
        const sName = (sB && sB.name) || (sA && sA.name) || 'Sub-Item';
        const stA = sA ? computeSubItemYtd(sA, scopeMonthKey) : { ytd: 0, total: 0 };
        const stB = sB ? computeSubItemYtd(sB, scopeMonthKey) : { ytd: 0, total: 0 };
        const valA = compareScope === 'ytd' ? stA.ytd : stA.total;
        const valB = compareScope === 'ytd' ? stB.ytd : stB.total;
        return { name: sName, valA, valB, diff: valB - valA };
      });

      return {
        idx,
        catA,
        catB,
        name: displayName,
        group: displayGroup,
        spentA,
        spentB,
        budgetA,
        budgetB,
        diffCents,
        subComparisons
      };
    });

    // Populate Group filter dropdown while preserving current selection
    const groupSel = $('compareGroupFilter');
    const prevGroupVal = groupSel.value || '__ALL__';
    const sortedGroups = Array.from(groupSet).sort();
    groupSel.innerHTML =
      `<option value="__ALL__">All Groups / Sections (${rows.length})</option>` +
      sortedGroups.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join('');
    if (prevGroupVal !== '__ALL__' && sortedGroups.includes(prevGroupVal)) {
      groupSel.value = prevGroupVal;
    } else {
      groupSel.value = '__ALL__';
    }

    const activeGroupFilter = groupSel.value;
    if (activeGroupFilter !== '__ALL__') {
      rows = rows.filter((r) => r.group === activeGroupFilter);
    }
    const cmpQ = ($('compareFindInput') ? $('compareFindInput').value : '').trim().toLowerCase();
    if ($('btnClearCompareFind')) $('btnClearCompareFind').style.display = cmpQ ? 'inline-flex' : 'none';
    if (cmpQ) {
      rows = rows.filter((r) => {
        if ((r.name || '').toLowerCase().includes(cmpQ)) return true;
        if ((r.group || '').toLowerCase().includes(cmpQ)) return true;
        return (r.subComparisons || []).some((sc) => (sc.name || '').toLowerCase().includes(cmpQ));
      });
    }

    const sortMode = $('compareSortSelect').value || 'default';
    if (sortMode === 'inc_desc') {
      rows.sort((a, b) => b.diffCents - a.diffCents);
    } else if (sortMode === 'dec_desc') {
      rows.sort((a, b) => a.diffCents - b.diffCents);
    } else if (sortMode === 'spend_desc') {
      rows.sort((a, b) => b.spentB - a.spentB);
    }

    const listEl = $('compareCatList');
    if (rows.length === 0) {
      listEl.innerHTML = `<div class="empty-state">No categories found to compare between ${escapeHtml(yrA)} and ${escapeHtml(yrB)}.</div>`;
      return;
    }

    listEl.innerHTML = rows
      .map((r) => {
        const pctStr = formatPctChange(r.spentA, r.spentB);
        const roundedDiff = Math.round(r.diffCents / 100);
        let deltaBadge = `<span class="v-pill v-neutral num">No change ($0)</span>`;
        if (roundedDiff > 0) {
          deltaBadge = `<span class="v-pill v-bad num">+${formatWholeDollars(r.diffCents)} (${pctStr})</span>`;
        } else if (roundedDiff < 0) {
          deltaBadge = `<span class="v-pill v-good num">-${formatWholeDollars(Math.abs(r.diffCents))} (${pctStr})</span>`;
        }

        const presenceBadge = !r.catA
          ? `<span class="badge-mini">New in ${escapeHtml(yrB)}</span>`
          : !r.catB
            ? `<span class="badge-mini">Only in ${escapeHtml(yrA)}</span>`
            : '';

        const subHtml = r.subComparisons.length > 0
          ? `<div class="compare-sub-list">${r.subComparisons
              .map((sc) => {
                const sPct = formatPctChange(sc.valA, sc.valB);
                const sCls = sc.diff > 0 ? 'text-bad' : sc.diff < 0 ? 'text-good' : '';
                return `<div class="compare-sub-row num">
                  <span class="compare-sub-name">• ${escapeHtml(sc.name)}</span>
                  <span>${escapeHtml(yrA)}: ${formatWholeDollars(sc.valA)} → ${escapeHtml(yrB)}: ${formatWholeDollars(sc.valB)} <strong class="${sCls}">(${formatWholeDollars(sc.diff, true)} / ${sPct})</strong></span>
                </div>`;
              })
              .join('')}</div>`
          : '';

        return `
          <div class="compare-cat-card">
            <div class="compare-cat-header">
              <div class="analysis-cat-title">
                <span>${escapeHtml(r.name)}</span>
                <span class="badge-mini">${escapeHtml(r.group)}</span>
                ${presenceBadge}
              </div>
              ${deltaBadge}
            </div>
            <div class="compare-cat-cols num">
              <div class="compare-yr-box">
                <span class="compare-yr-label">${escapeHtml(yrA)} (${scopeText})</span>
                <span class="compare-yr-spent">${r.catA ? formatWholeDollars(r.spentA) : '—'}</span>
                <span class="compare-yr-budget">Budget: ${r.catA ? formatWholeDollars(r.budgetA) : '—'}</span>
              </div>
              <div class="compare-yr-box">
                <span class="compare-yr-label">${escapeHtml(yrB)} (${scopeText})</span>
                <span class="compare-yr-spent">${r.catB ? formatWholeDollars(r.spentB) : '—'}</span>
                <span class="compare-yr-budget">Budget: ${r.catB ? formatWholeDollars(r.budgetB) : '—'}</span>
              </div>
            </div>
            ${subHtml}
          </div>`;
      })
      .join('');
  }


  // ---- Financing / Installment Loan & Zero-Interest Payoff Modal ----
  function openFinanceModal(catId) {
    const cat = ensureYearObj(activeYear).categories.find((c) => c.id === catId);
    if (!cat) return;

    $('finCatId').value = cat.id;
    $('finModalTitle').textContent = `💳 ${cat.name} — Financing & Payoff Plan`;

    $('finStartMonthInput').innerHTML = MONTHS.map(
      (mk, idx) => `<option value="${mk}">${MONTH_NAMES[idx]}</option>`
    ).join('');

    const plan = cat.financePlan || null;
    if (plan && plan.principalCents > 0) {
      $('finPrincipalInput').value = (plan.principalCents / 100).toFixed(2);
      $('finAprInput').value = String(plan.apr ?? 0);
      $('finTermMonthsInput').value = String(plan.termMonths || 18);
      $('finWarnMonthsInput').value = String(plan.warnMonths ?? 3);
      $('finStartMonthInput').value = normalizeBillMonth(plan.startMonth) || activeMonth;
      $('finStartYearInput').value = String(plan.startYear || activeYear);
      $('finOverridePaymentInput').value = plan.overridePaymentCents ? (plan.overridePaymentCents / 100).toFixed(2) : '';
      $('finSyncDueCheckbox').checked = plan.syncAmountDue !== false;
      if ($('finPaidFromHsaCheckbox')) $('finPaidFromHsaCheckbox').checked = Boolean(plan.paidFromHsa);
      $('btnRemoveFinancePlan').style.display = 'inline-flex';
    } else {
      $('finPrincipalInput').value = '';
      $('finAprInput').value = '0';
      $('finTermMonthsInput').value = '18';
      $('finWarnMonthsInput').value = '3';
      $('finStartMonthInput').value = activeMonth;
      $('finStartYearInput').value = activeYear;
      $('finOverridePaymentInput').value = '';
      $('finSyncDueCheckbox').checked = true;
      if ($('finPaidFromHsaCheckbox')) $('finPaidFromHsaCheckbox').checked = false;
      $('btnRemoveFinancePlan').style.display = 'none';
    }

    renderFinanceModalPreview();
    $('modalItemFinance').classList.add('open');
    setTimeout(() => $('finPrincipalInput').focus(), 60);
  }

  function readDraftFinancePlanFromInputs() {
    const parsedPrin = parseMathExpressionToCents($('finPrincipalInput').value);
    const principalCents = (!parsedPrin.error && parsedPrin.cents && parsedPrin.cents > 0) ? parsedPrin.cents : 0;
    const apr = Math.max(0, Number($('finAprInput').value) || 0);
    const termMonths = Math.max(0, Math.min(360, Math.trunc(Number($('finTermMonthsInput').value) || 0)));
    const warnMonths = Math.max(0, Math.min(36, Math.trunc(Number($('finWarnMonthsInput').value) || 0)));
    const startMonth = normalizeBillMonth($('finStartMonthInput').value) || activeMonth;
    const rawYr = ($('finStartYearInput').value || '').trim();
    const startYear = /^\d{4}$/.test(rawYr) ? rawYr : activeYear;
    const parsedOv = parseMathExpressionToCents($('finOverridePaymentInput').value);
    const overridePaymentCents = (!parsedOv.error && parsedOv.cents && parsedOv.cents > 0) ? parsedOv.cents : null;

    if (!principalCents || !termMonths) return null;
    return {
      principalCents,
      apr,
      termMonths,
      warnMonths,
      startMonth,
      startYear,
      overridePaymentCents,
      syncAmountDue: $('finSyncDueCheckbox').checked,
      paidFromHsa: Boolean($('finPaidFromHsaCheckbox') && $('finPaidFromHsaCheckbox').checked)
    };
  }

  function renderFinanceModalPreview() {
    const draft = readDraftFinancePlanFromInputs();
    const status = computeFinancePlanStatus(draft, activeYear, activeMonth);
    const bannerEl = $('finLiveBanner');

    if (!status) {
      $('finPrevMonthly').textContent = '$0.00';
      $('finPrevTotalInt').textContent = '$0.00';
      $('finPrevTotalCost').textContent = '$0.00';
      $('finPrevPayoffDate').textContent = '—';
      $('finScheduleWrap').style.display = 'none';
      bannerEl.style.display = 'none';
      return;
    }

    $('finPrevMonthly').textContent = formatCents(status.paymentCents);
    $('finPrevTotalInt').textContent = formatCents(status.totalInterestCents);
    $('finPrevTotalCost').textContent = formatCents(status.totalRepaymentCents);
    $('finPrevPayoffDate').textContent = `${status.payoffLabel} (${status.termMonths}m)`;

    if (status.warningLevel === 'urgent' || status.warningLevel === 'warn') {
      bannerEl.style.display = 'block';
      bannerEl.style.background = status.warningLevel === 'urgent' ? 'var(--bad-bg)' : 'var(--warn-bg)';
      bannerEl.style.borderColor = status.warningLevel === 'urgent' ? 'rgba(220, 38, 38, 0.45)' : 'rgba(217, 119, 6, 0.45)';
      bannerEl.innerHTML = `<strong>⚠️ Payoff Warning Active:</strong> ${escapeHtml(status.warningText)}`;
    } else if (status.apr === 0 && status.warnMonths > 0) {
      const warnStartIdx = Math.max(0, status.schedule.length - 1 - status.warnMonths);
      const warnStartLabel = status.schedule[warnStartIdx]?.label || status.payoffLabel;
      bannerEl.style.display = 'block';
      bannerEl.style.background = 'var(--accent-soft)';
      bannerEl.style.borderColor = 'rgba(13, 148, 136, 0.35)';
      bannerEl.innerHTML = `<strong>0% Promo Guard:</strong> Will warn you starting <strong>${escapeHtml(warnStartLabel)}</strong> (${status.warnMonths} mo${status.warnMonths === 1 ? '' : 's'} before <strong>${escapeHtml(status.payoffLabel)}</strong>).`;
    } else {
      bannerEl.style.display = 'none';
    }

    $('finTotalInterestBadge').textContent = `Total Interest: ${formatCents(status.totalInterestCents)}`;
    const warnZoneStart = status.warnMonths > 0 ? (status.termMonths - status.warnMonths) : status.termMonths + 1;

    $('finScheduleBody').innerHTML = status.schedule
      .map((r) => {
        const isCurrent = r.yearStr === activeYear && r.monthKey === activeMonth;
        const isDeadline = r.installmentNum === status.termMonths && status.warnMonths > 0;
        const isWarnZone = !isDeadline && r.installmentNum >= warnZoneStart && status.warnMonths > 0;
        const rowCls = isCurrent
          ? 'is-active-mo'
          : isDeadline
            ? 'is-deadline-mo'
            : isWarnZone
              ? 'is-warn-zone'
              : '';
        return `<tr class="${rowCls}">
          <td>${r.installmentNum}</td>
          <td>${escapeHtml(r.label)}</td>
          <td>${formatCents(r.paymentCents)}</td>
          <td>${formatCents(r.principalCents)}</td>
          <td>${formatCents(r.interestCents)}</td>
          <td>${formatCents(r.remainingBalanceCents)}</td>
        </tr>`;
      })
      .join('');

    $('finScheduleWrap').style.display = 'block';
  }

  // ---- Item Bill Due, Paid & Receipts Log Modal ----
  function openEntriesModal(catId) {
    const cat = ensureYearObj(activeYear).categories.find((c) => c.id === catId);
    if (!cat) return;
    $('entriesCatId').value = cat.id;
    $('newEntryLabel').value = '';
    $('newEntryAmount').value = '';
    renderEntriesModal(cat);
    $('modalMonthEntries').classList.add('open');
  }

  function renderEntriesModal(cat) {
    const mIdx = MONTHS.indexOf(activeMonth);
    const mLabel = MONTH_NAMES[mIdx];
    const entries = getMonthEntries(cat, activeMonth);
    const existingPaidVal = cat.monthlyActualsCents ? cat.monthlyActualsCents[activeMonth] : null;
    const isLoan = isLoanCategory(cat);
    const hasSubs = getCategorySubItems(cat).length > 0;
    const catLock = getReceiptLockInfo(cat, activeMonth, false);
    const isReceiptLocked = !isLoan && !hasSubs && catLock.isLocked;
    const dueInfo = getCategoryEffectiveDueInfo(cat, activeMonth);
    const dueVal = dueInfo.dueCents;

    // If a paid balance exists from import/legacy without entry objects yet, materialize it so all rows sum accurately
    if (entries.length === 0 && existingPaidVal !== null && existingPaidVal !== undefined && existingPaidVal !== 0) {
      entries.push({
        id: uid('ent'),
        amountCents: existingPaidVal,
        label: 'Payment'
      });
    }

    $('entriesModalTitle').textContent = `📅 ${cat.name} — ${mLabel} ${activeYear}`;
    $('entriesDueSummary').textContent = dueVal !== null && dueVal !== undefined ? formatCents(dueVal) : '$0.00';
    $('entriesMonthLabel').textContent = `${mLabel} Paid`;
    const totalPaidVal = cat.monthlyActualsCents ? cat.monthlyActualsCents[activeMonth] : null;
    $('entriesMonthTotal').textContent = totalPaidVal !== null && totalPaidVal !== undefined ? formatCents(totalPaidVal) : '$0.00';
    $('entriesCountBadge').textContent = String(entries.length);

    // Populate Item Bill Schedule & Payment inputs (Option B: read-only when backed by non-HSA receipts)
    const itemDueInp = $('itemDueAmountInput');
    const itemPaidInp = $('itemPaidAmountInput');
    if (isReceiptLocked) {
      itemDueInp.value = catLock.cardCount > 0 ? (catLock.cardUnpaidCents / 100).toFixed(2) : '';
      itemDueInp.placeholder = '—';
      itemDueInp.readOnly = true;
      itemDueInp.classList.add('is-receipt-locked');
      itemPaidInp.value = catLock.paidCount > 0 ? (catLock.paidSumCents / 100).toFixed(2) : '';
      itemPaidInp.placeholder = '—';
      itemPaidInp.readOnly = true;
      itemPaidInp.classList.add('is-receipt-locked');
    } else {
      itemDueInp.readOnly = false;
      itemDueInp.classList.remove('is-receipt-locked');
      itemDueInp.value = dueInfo.source === 'override' && dueVal !== null && dueVal !== undefined
        ? (dueVal / 100).toFixed(2)
        : '';
      itemDueInp.placeholder = (dueInfo.source === 'scheduled' && dueVal > 0)
        ? `${(dueVal / 100).toFixed(2)} (sched)`
        : '0.00';
      itemPaidInp.readOnly = false;
      itemPaidInp.classList.remove('is-receipt-locked');
      itemPaidInp.value = totalPaidVal !== null && totalPaidVal !== undefined ? (totalPaidVal / 100).toFixed(2) : '';
    }
    const itemLockNotice = $('itemReceiptLockNotice');
    if (itemLockNotice) {
      if (isReceiptLocked) {
        itemLockNotice.style.display = 'flex';
        itemLockNotice.className = `receipt-lock-notice${catLock.cardCount === 0 ? ' is-paid-only' : ''} num`;
        itemLockNotice.innerHTML = `
          <span class="receipt-lock-notice-text">🔒 ${escapeHtml(buildReceiptLockNoticeText(catLock))}</span>
          <div class="receipt-lock-actions">
            ${catLock.singleEntryId
              ? `<button type="button" class="inline-pill-mini-btn is-edit-rcpt" data-entries-edit-rcpt="${escapeHtml(catLock.singleEntryId)}">✎ Edit Receipt</button>`
              : `<button type="button" class="inline-pill-mini-btn is-edit-rcpt" data-entries-scroll-rcpts>✎ Edit Receipts (${catLock.nonHsaCount})</button>`}
            ${catLock.cardCount > 0 ? `<button type="button" class="inline-pill-mini-btn is-mark-card-paid" data-entries-mark-card-paid>✓ Mark Card Paid</button>` : ''}
          </div>`;
      } else {
        itemLockNotice.style.display = 'none';
        itemLockNotice.innerHTML = '';
      }
    }

    const payMode = normalizePaymentMethod(cat.paymentMethod);
    const isAuto = payMode === 'auto';
    $('btnItemPayAuto').classList.toggle('active-auto', isAuto);
    $('btnItemPayManual').classList.toggle('active-manual', !isAuto);

    const schedRow = $('itemSchedAutoDueRow');
    const defDueInp = $('itemDefaultDueInput');
    const itemFundedRow = $('itemAutoFundedRow');
    const itemFundedSel = $('itemAutoFundedBySelect');
    const itemFundedCardInp = $('itemAutoFundedCardInput');
    const showItemAuto = !isLoan && !hasSubs && isAuto;
    const showItemFunded = !isLoan && !hasSubs;
    if (schedRow) {
      schedRow.style.display = showItemAuto ? 'flex' : 'none';
    }
    if (itemFundedRow) {
      itemFundedRow.style.display = showItemFunded ? 'flex' : 'none';
    }
    if (itemFundedSel) {
      const fSrc = normalizeAutoFundedBy(cat.autoFundedBy);
      itemFundedSel.value = fSrc;
      if (itemFundedCardInp) {
        const curItemCard = String(cat.autoFundedCard || '').trim();
        itemFundedCardInp.innerHTML = buildCreditCardOptionsHtml(curItemCard);
        itemFundedCardInp.value = curItemCard;
        itemFundedCardInp.style.display = (showItemFunded && fSrc === 'card') ? 'block' : 'none';
      }
    }
    const itemBpRow = $('itemBillPayerRow');
    const itemBpChk = $('itemBillPayerInput');
    const itemBpBtn = $('btnToggleItemBillPayerScheduled');
    const showItemBpRow = !isLoan && !hasSubs && !isAuto;
    if (itemBpRow) itemBpRow.style.display = showItemBpRow ? 'flex' : 'none';
    if (itemBpChk) itemBpChk.checked = Boolean(cat.billPayer);
    if (itemBpBtn) {
      const catPaidNow = cat.monthlyActualsCents && cat.monthlyActualsCents[activeMonth] !== null && cat.monthlyActualsCents[activeMonth] !== undefined;
      if (showItemBpRow && isItemBillPayer(cat) && !catPaidNow) {
        const bpSched = isBillPayerScheduledForMonth(cat, activeMonth);
        const bpWarn = isBillPayerWarningActive(cat, activeYear, activeMonth, false, false);
        itemBpBtn.style.display = 'inline-flex';
        itemBpBtn.className = `bp-check-btn${bpSched ? ' is-checked' : (bpWarn ? ' is-warn' : '')}`;
        itemBpBtn.textContent = bpSched ? `✓ Set in Bill Payer (${MONTH_SHORT[mIdx]})` : `☐ Set in Bill Payer (${MONTH_SHORT[mIdx]})`;
      } else {
        itemBpBtn.style.display = 'none';
      }
    }
    if (defDueInp) {
      const defVal = (cat.defaultDueCents !== null && cat.defaultDueCents !== undefined && cat.defaultDueCents > 0)
        ? Math.round(Number(cat.defaultDueCents))
        : null;
      defDueInp.value = defVal !== null ? (defVal / 100).toFixed(2) : '';
    }

    const dueSelect = $('itemDueDaySelect');
    dueSelect.innerHTML = buildDueDayOptionsHtml(cat.dueDay, activeYear, activeMonth);

    const itemFreq = normalizeFrequency(cat.frequency);
    const itemBillMo = normalizeBillMonth(cat.billMonth) || '01';
    $('itemFreqSelect').value = itemFreq;
    const itemBillMoSel = $('itemBillMonthSelect');
    const itemFreqRow = $('itemFreqRow');
    if (itemFreq === 'monthly' || itemFreq === 'as_needed') {
      itemBillMoSel.style.display = 'none';
      itemFreqRow.classList.add('is-monthly');
    } else {
      itemBillMoSel.innerHTML = buildBillMonthOptionsHtml(itemBillMo, itemFreq);
      itemBillMoSel.style.display = 'block';
      itemFreqRow.classList.remove('is-monthly');
    }

    const overdue = isItemOverdue(cat, activeYear, activeMonth);
    const isPaid = totalPaidVal !== null && totalPaidVal !== undefined;
    const dueFormatted = formatDueDateForMonth(cat.dueDay, activeYear, activeMonth);
    const scheduledHere = isBillScheduledForMonth(cat, activeMonth) || (dueVal !== null && dueVal !== undefined && dueVal > 0);

    $('itemBillBox').classList.toggle('is-overdue', overdue);
    dueSelect.classList.toggle('is-overdue', overdue);

    const badgeEl = $('itemBillStatusBadge');
    if (dueInfo.source === 'card') {
      const cardEnts = getMonthEntries(cat, activeMonth).filter((e) => normalizeEntryPayType(e.payType) === 'card');
      const cardNames = Array.from(new Set(cardEnts.map((e) => String(e.cardName || '').trim()).filter(Boolean)));
      const cardLabel = cardNames.length === 1 ? cardNames[0] : (String(cat.autoFundedCard || '').trim() || 'Card');
      badgeEl.className = 'subitem-status-pill is-card-due num';
      badgeEl.textContent = `💳 ${cardLabel} Due ${formatCents(dueInfo.cardUnpaidCents)}`;
    } else if (overdue) {
      badgeEl.className = 'due-pill-badge is-overdue num';
      badgeEl.textContent = `Overdue${dueVal ? ` • ${formatCents(dueVal)}` : ''}${dueFormatted ? ` due ${dueFormatted}` : ''}`;
    } else if (isPaid) {
      badgeEl.className = 'due-pill-badge is-paid num';
      badgeEl.textContent = `Paid ${formatCents(totalPaidVal)}${isAuto ? ' • ⚡ Auto' : ''}${dueFormatted ? ` • Due ${dueFormatted}` : ''}`;
    } else if (!scheduledHere && itemFreq !== 'monthly') {
      badgeEl.className = 'due-pill-badge is-neutral';
      badgeEl.textContent = `${isAuto ? '⚡ Auto • ' : ''}${formatBillScheduleSummary(cat, activeYear, activeMonth)}`;
    } else if (dueVal !== null && dueVal !== undefined && dueVal > 0) {
      const schedSuffix = dueInfo.source === 'scheduled' ? ' (sched)' : '';
      badgeEl.className = `due-pill-badge${isAuto ? ' is-auto' : ''} num`;
      badgeEl.textContent = `${isAuto ? '⚡ Auto • ' : ''}Due ${formatCents(dueVal)}${schedSuffix}${dueFormatted ? ` on ${dueFormatted}` : ''}`;
    } else if (isAuto) {
      badgeEl.className = 'due-pill-badge is-auto';
      const schedSummary = formatBillScheduleSummary(cat, activeYear, activeMonth);
      badgeEl.textContent = `⚡ Auto${schedSummary ? ` • ${schedSummary}` : ''}`;
    } else if (dueFormatted || itemFreq !== 'monthly') {
      badgeEl.className = 'due-pill-badge is-neutral';
      const schedSummary = formatBillScheduleSummary(cat, activeYear, activeMonth);
      badgeEl.textContent = `✋ Manual${schedSummary ? ` • ${schedSummary}` : ''}`;
    } else {
      badgeEl.className = 'due-pill-badge is-neutral';
      badgeEl.textContent = 'No bill due';
    }

    const payDueRow = $('itemPayDueActionRow');
    if (!isReceiptLocked && dueInfo.source === 'card' && dueInfo.cardUnpaidCents > 0) {
      payDueRow.style.display = 'block';
      $('btnItemPayDue').textContent = `✓ Mark Card Paid (${formatCents(dueInfo.cardUnpaidCents)})`;
    } else if (!isReceiptLocked && !isPaid && dueVal !== null && dueVal !== undefined && dueVal > 0) {
      payDueRow.style.display = 'block';
      $('btnItemPayDue').textContent = `✓ Mark Paid (${formatCents(dueVal)})`;
    } else {
      payDueRow.style.display = 'none';
    }

    const listEl = $('entriesListContainer');
    syncCollapsibleList('entriesListContainer', null, 'btnToggleEntriesList', entries.length);
    if (entries.length === 0) {
      listEl.style.display = '';
      listEl.innerHTML = `<div class="empty-state" style="padding:12px 8px;">No individual receipts logged for ${mLabel} yet.</div>`;
      return;
    }

    const sortedEntries = entries
      .map((ent, origIdx) => ({ ent, origIdx }))
      .sort((a, b) => compareEntriesByDate(a.ent, b.ent, 'asc', a.origIdx, b.origIdx))
      .map((x) => x.ent);

    listEl.innerHTML = sortedEntries
      .map((ent, idx) => {
        const amtCents = ent.amountCents || 0;
        const valStr = (amtCents / 100).toFixed(2);
        const signClass = amtCents < 0 ? 'is-neg' : 'is-pos';
        const canFullEdit = !isLoanCategory(cat);
        const editBtnHtml = canFullEdit
          ? `<button type="button" class="subitem-edit-btn" data-ent-edit="${ent.id}" title="Edit full receipt details (category, sub-item, month, date, card, refund)">✎</button>`
          : '';
        const entDateLbl = formatReceiptDateShort(ent.receiptDate);
        return `
          <div class="entry-log-row">
            <div class="entry-log-top${canFullEdit ? ' has-edit' : ''}">
              <span class="entry-idx-badge num">${entDateLbl ? escapeHtml(entDateLbl) : `#${idx + 1}`}</span>
              <input type="text" class="entry-label-input" data-ent-label="${ent.id}" value="${escapeHtml(ent.label || '')}" placeholder="Store / note (optional)" aria-label="Entry ${idx + 1} note">
              <div class="subitem-amt-wrap">
                <span class="entry-prefix" style="left:8px;">$</span>
                <input type="text" class="entry-amt-input num ${signClass}" inputmode="decimal" data-ent-amt="${ent.id}" value="${escapeHtml(valStr)}" aria-label="Entry ${idx + 1} amount">
              </div>
              ${editBtnHtml}
              <button type="button" class="subitem-del-btn" data-ent-del="${ent.id}" title="Delete this entry">🗑</button>
            </div>
          </div>`;
      })
      .join('');
  }

  // ---- Sub-Items Breakdown Window (Modal) ----
  function openSubItemsModal(catId, focusSubId = null) {
    const cat = ensureYearObj(activeYear).categories.find((c) => c.id === catId);
    if (!cat) return;
    $('subItemsCatId').value = cat.id;
    $('newSubItemName').value = '';
    if ($('newSubItemNote')) $('newSubItemNote').value = '';
    $('newSubItemDueAmount').value = '';
    $('newSubItemAmount').value = '';
    $('newSubItemPayMethod').value = 'manual';
    if ($('newSubItemAutoFundedBy')) $('newSubItemAutoFundedBy').value = 'bank';
    if ($('newSubItemAutoFundedCard')) {
      $('newSubItemAutoFundedCard').innerHTML = buildCreditCardOptionsHtml('');
      $('newSubItemAutoFundedCard').value = '';
    }
    syncNewSubItemAutoDueUI();
    $('newSubItemDueDay').innerHTML = buildDueDayOptionsHtml(null, activeYear, activeMonth);
    $('newSubItemFreq').value = 'monthly';
    $('newSubItemBillMonth').innerHTML = buildBillMonthOptionsHtml(activeMonth, 'bimonthly');
    $('newSubItemBillMonth').style.display = 'none';
    renderSubItemsModal(cat);
    $('modalSubItems').classList.add('open');
    if (focusSubId) {
      setTimeout(() => {
        const row = $('subItemsListContainer') && $('subItemsListContainer').querySelector(`[data-subitem-row-id="${CSS.escape(focusSubId)}"]`);
        if (row) {
          row.scrollIntoView({ behavior: 'smooth', block: 'center' });
          row.classList.remove('is-jump-highlight');
          void row.offsetWidth;
          row.classList.add('is-jump-highlight');
          setTimeout(() => row.classList.remove('is-jump-highlight'), 1600);
        }
      }, 60);
    }
  }

  function syncNewSubItemAutoDueUI() {
    const pmSel = $('newSubItemPayMethod');
    const dueInp = $('newSubItemDueAmount');
    const hintEl = $('newSubItemAutoDueHint');
    const fundedWrap = $('newSubItemAutoFundedWrap');
    const fundedSel = $('newSubItemAutoFundedBy');
    const fundedCardInp = $('newSubItemAutoFundedCard');
    const bpWrap = $('newSubItemBillPayerWrap');
    const isAuto = Boolean(pmSel && normalizePaymentMethod(pmSel.value) === 'auto');
    if (dueInp) dueInp.placeholder = isAuto ? 'Scheduled Auto-Pay ($)' : 'Amount Due';
    if (hintEl) hintEl.style.display = isAuto ? 'block' : 'none';
    if (fundedWrap) fundedWrap.style.display = 'flex';
    if (fundedCardInp && fundedSel) {
      fundedCardInp.style.display = (normalizeAutoFundedBy(fundedSel.value) === 'card') ? 'block' : 'none';
    }
    if (bpWrap) bpWrap.style.display = isAuto ? 'none' : 'block';
  }

  function renderSubItemsModal(cat) {
    const mIdx = MONTHS.indexOf(activeMonth);
    const mLabel = MONTH_NAMES[mIdx];
    const subs = getCategorySubItems(cat);

    $('subItemsModalTitle').textContent = `${cat.name} — ${mLabel} ${activeYear}`;
    let computedMonthDue = 0;
    for (const s of subs) {
      const sDueVal = getSubItemEffectiveDueCents(s, activeMonth);
      if (sDueVal !== null && sDueVal !== undefined && sDueVal !== 0) computedMonthDue += sDueVal;
    }
    $('subItemsMonthDue').textContent = formatCents(computedMonthDue);

    $('subItemsMonthLabel').textContent = `${mLabel} Paid (Rolled Up)`;
    const monthVal = cat.monthlyActualsCents ? cat.monthlyActualsCents[activeMonth] : null;
    $('subItemsMonthTotal').textContent = monthVal !== null && monthVal !== undefined ? formatCents(monthVal) : '$0.00';
    $('subItemsCountBadge').textContent = String(subs.length);

    const subJumpWrap = $('subItemsJumpWrap');
    const subJumpDd = $('subItemsJumpDropdown');
    const subJumpBtn = $('btnJumpSubItemMenu');
    if (subJumpWrap && subJumpDd) {
      if (subs.length > 0) {
        subJumpWrap.style.display = 'inline-block';
        if (subJumpBtn) subJumpBtn.textContent = `📂 Sub-Items (${subs.length}) ▾`;
        subJumpDd.innerHTML = `
          <div class="dropdown-find-bar">
            <div class="find-input-wrap">
              <input id="subItemsJumpFindInput" class="find-input" data-dropdown-find="subItemsJumpDropdown" type="search" placeholder="🔍 Find sub-item..." aria-label="Find sub-item" autocomplete="off">
            </div>
          </div>` + subs.map((s) => {
          const sDueInfo = getSubItemEffectiveDueInfo(s, activeMonth);
          const sPaid = s.monthlyActualsCents ? s.monthlyActualsCents[activeMonth] : null;
          const sDue = sDueInfo.dueCents;
          let statusStr = '—';
          if (sDueInfo.source === 'card') statusStr = `💳 ${formatCents(sDueInfo.cardUnpaidCents)}`;
          else if (sPaid !== null && sPaid !== undefined) statusStr = `✓ ${formatCents(sPaid)}`;
          else if (sDue !== null && sDue !== undefined && sDue > 0) statusStr = `Due ${formatCents(sDue)}`;
          const sSearch = `${s.name || ''} ${s.note || ''}`.toLowerCase();
          return `<button type="button" class="cat-jump-item" data-jump-sub-id="${escapeHtml(s.id)}" data-jump-search="${escapeHtml(sSearch)}" role="menuitem"><span>${escapeHtml(s.name)}</span><span class="cat-jump-item-sub num">${statusStr}</span></button>`;
        }).join('');
      } else {
        subJumpWrap.style.display = 'none';
        subJumpDd.innerHTML = '';
        closeSubItemsJumpDropdown();
      }
    }

    const listEl = $('subItemsListContainer');
    if (subs.length === 0) {
      listEl.innerHTML = `<div class="empty-state" style="padding:16px 8px;">No sub-items yet for <strong>${escapeHtml(cat.name)}</strong>.<br>Add individual items below (e.g., Power, Gas, Phone) with Amount Due, Due Date, and Paid—Paid amounts fold up automatically into the ${escapeHtml(cat.name)} total.</div>`;
      return;
    }

    listEl.innerHTML = subs
      .map((sub) => {
        const subLock = getReceiptLockInfo(sub, activeMonth, true);
        const subCard = { unpaidCents: subLock.cardUnpaidCents, count: subLock.cardCount };
        const curPaid = sub.monthlyActualsCents ? sub.monthlyActualsCents[activeMonth] : null;
        const isPaid = curPaid !== null && curPaid !== undefined;
        const subCashPaidCents = subLock.paidSumCents;

        // Priority: unpaid credit card receipts -> month override -> Scheduled Auto-Pay ($) (Auto-Pay scheduled months only; Manual stays blank)
        const dueInfo = getSubItemEffectiveDueInfo(sub, activeMonth);
        const curDue = dueInfo.dueCents;
        let dueStr = '';
        let duePlaceholder = '0.00';
        let paidStr = '';
        let paidPlaceholder = 'Not paid';
        if (subLock.isLocked) {
          dueStr = subLock.cardCount > 0 ? (subLock.cardUnpaidCents / 100).toFixed(2) : '';
          duePlaceholder = '—';
          paidStr = subLock.paidCount > 0 ? (subLock.paidSumCents / 100).toFixed(2) : '';
          paidPlaceholder = '—';
        } else {
          dueStr = dueInfo.source === 'override' && curDue !== null && curDue !== undefined && curDue > 0
            ? (curDue / 100).toFixed(2)
            : '';
          duePlaceholder = (dueInfo.source === 'scheduled' && curDue > 0)
            ? `${(curDue / 100).toFixed(2)} (sched)`
            : '0.00';
          paidStr = curPaid !== null && curPaid !== undefined ? (curPaid / 100).toFixed(2) : '';
        }
        const subLockAttr = subLock.isLocked ? ' readonly tabindex="-1"' : '';
        const subLockCls = subLock.isLocked ? ' is-receipt-locked' : '';
        const subLockNoticeHtml = subLock.isLocked
          ? `<div class="receipt-lock-notice${subLock.cardCount === 0 ? ' is-paid-only' : ''} num">
              <span class="receipt-lock-notice-text">🔒 ${escapeHtml(buildReceiptLockNoticeText(subLock))}</span>
              <div class="receipt-lock-actions">
                ${subLock.singleEntryId
                  ? `<button type="button" class="inline-pill-mini-btn is-edit-rcpt" data-submodal-edit-rcpt="${cat.id}" data-sub-id="${sub.id}" data-ent-id="${escapeHtml(subLock.singleEntryId)}">✎ Edit Receipt</button>`
                  : `<button type="button" class="inline-pill-mini-btn is-edit-rcpt" data-submodal-open-rcpts="${cat.id}">✎ Edit Receipts (${subLock.nonHsaCount})</button>`}
                ${subLock.cardCount > 0 ? `<button type="button" class="inline-pill-mini-btn is-mark-card-paid" data-sub-pay-due="${sub.id}">✓ Mark Card Paid</button>` : ''}
              </div>
            </div>`
          : '';

        const stats = computeSubItemYtd(sub, activeMonth);
        const payMode = normalizePaymentMethod(sub.paymentMethod);
        const isAuto = payMode === 'auto';
        const defDueVal = (sub.defaultDueCents !== null && sub.defaultDueCents !== undefined && sub.defaultDueCents > 0)
          ? Math.round(Number(sub.defaultDueCents))
          : null;
        const defDueStr = defDueVal !== null ? (defDueVal / 100).toFixed(2) : '';
        const subFreq = normalizeFrequency(sub.frequency);
        const subBillMo = normalizeBillMonth(sub.billMonth) || '01';
        const freqOptions = buildFrequencyOptionsHtml(subFreq);
        const billMoOptions = buildBillMonthOptionsHtml(subBillMo, subFreq);
        const dueDayOptions = buildDueDayOptionsHtml(sub.dueDay, activeYear, activeMonth);
        const dueFormatted = formatDueDateForMonth(sub.dueDay, activeYear, activeMonth);
        const isOverdue = isSubItemOverdue(sub, activeYear, activeMonth);
        const scheduledHere = isBillScheduledForMonth(sub, activeMonth) || (curDue !== null && curDue !== undefined && curDue > 0);

        let statusBadgeHtml = '';
        if (subCard.count > 0) {
          statusBadgeHtml = `<span class="subitem-status-pill is-card-due">💳 Card Due ${formatCents(subCard.unpaidCents)}${subCashPaidCents > 0 ? ` • Paid ${formatCents(subCashPaidCents)}` : ''}</span>`;
        } else if (isOverdue) {
          statusBadgeHtml = `<span class="subitem-status-pill is-overdue">Overdue${curDue ? ` • ${formatCents(curDue)}` : ''}${dueFormatted ? ` due ${escapeHtml(dueFormatted)}` : ''}</span>`;
        } else if (isPaid) {
          statusBadgeHtml = `<span class="subitem-status-pill is-paid">Paid ${formatCents(curPaid)}${dueFormatted ? ` • Due ${escapeHtml(dueFormatted)}` : ''}</span>`;
        } else if (!scheduledHere && subFreq !== 'monthly') {
          const offCycleLabel = formatBillScheduleSummary(sub, activeYear, activeMonth);
          statusBadgeHtml = `<span class="due-pill-badge is-neutral">${escapeHtml(offCycleLabel)}</span>`;
        } else if (curDue !== null && curDue !== undefined && curDue > 0) {
          const schedTag = dueInfo.source === 'scheduled' ? ' (sched)' : '';
          statusBadgeHtml = `<span class="due-pill-badge num">Due ${formatCents(curDue)}${schedTag}${dueFormatted ? ` on ${escapeHtml(dueFormatted)}` : ''}</span>`;
        } else {
          statusBadgeHtml = `<span>${MONTH_SHORT[mIdx]}: Not paid${dueFormatted ? ` • Due ${escapeHtml(dueFormatted)}` : ''}</span>`;
        }

        const subFundedBy = normalizeAutoFundedBy(sub.autoFundedBy);
        const subFundedCard = String(sub.autoFundedCard || '').trim();
        const subIsBp = isItemBillPayer(sub);
        const subBpSched = isBillPayerScheduledForMonth(sub, activeMonth);
        const subBpWarn = isBillPayerWarningActive(sub, activeYear, activeMonth, true, false);
        const schedAutoRowHtml = `
            ${isAuto ? `<div class="subitem-sched-due-row">
              <div class="subitem-sched-due-label">
                <strong>⚡ Scheduled Auto-Pay ($)</strong>
                <span>Repeats on scheduled months unless overridden above</span>
              </div>
              <div class="subitem-amt-wrap subitem-sched-due-input-wrap">
                <span class="entry-prefix" style="left:8px;">$</span>
                <input type="text" class="subitem-amt-input num" inputmode="decimal" data-sub-default-due="${sub.id}" value="${escapeHtml(defDueStr)}" aria-label="${escapeHtml(sub.name)} scheduled auto-pay amount" placeholder="Not set">
              </div>
            </div>` : ''}
            <div class="subitem-funded-row">
              <span class="subitem-funded-label">Funded By:</span>
              <select class="subitem-funded-select" data-sub-funded-by="${sub.id}" aria-label="${escapeHtml(sub.name)} funding source">
                <option value="bank"${subFundedBy === 'bank' ? ' selected' : ''}>🏦 Bank Withdrawal</option>
                <option value="card"${subFundedBy === 'card' ? ' selected' : ''}>💳 Credit Card</option>
                <option value="hsa"${subFundedBy === 'hsa' ? ' selected' : ''}>🏥 HSA</option>
              </select>
              ${subFundedBy === 'card' ? `<select class="subitem-funded-card-inp" data-sub-funded-card="${sub.id}" aria-label="${escapeHtml(sub.name)} credit card">${buildCreditCardOptionsHtml(subFundedCard)}</select>` : ''}
            </div>
            ${!isAuto ? `<div class="bill-payer-opt-wrap" style="margin-top:6px;">
              <label class="checkbox-row" style="margin:0;">
                <input type="checkbox" data-sub-bill-payer="${sub.id}"${sub.billPayer ? ' checked' : ''}>
                <span><strong>🏦 Credit Union Bill Payer</strong> — warn until scheduled or paid</span>
              </label>
            </div>` : ''}`;

        const bpCheckBtnHtml = (!isPaid && subIsBp)
          ? `<button type="button" class="bp-check-btn${subBpSched ? ' is-checked' : (subBpWarn ? ' is-warn' : '')}" data-toggle-sub-bp="${sub.id}" title="Mark whether ${escapeHtml(sub.name)} is scheduled in Credit Union Bill Payer for ${escapeHtml(mLabel)}">${subBpSched ? '✓ Set in Bill Payer' : '☐ Set in Bill Payer'}</button>`
          : '';
        const bpWarnBadgeHtml = subBpWarn
          ? `<span class="badge-bp-warn">⚠️ Not set in Bill Payer</span>`
          : '';

        const payDueBtnHtml = (!subLock.isLocked && !isPaid && curDue !== null && curDue !== undefined && curDue > 0)
          ? `<button type="button" class="btn-pay-due" data-sub-pay-due="${sub.id}" title="Copy Amount Due into Paid">✓ Pay Due</button>`
          : '';

        const subSummaryHint = `YTD: ${formatCents(stats.ytd)} • ${isAuto ? 'Auto' : 'Manual'} (${formatAutoFundedByLabel(sub)})`;
        return `
          <div class="subitem-row${isOverdue ? ' is-overdue' : ''}" data-subitem-row-id="${escapeHtml(sub.id)}">
            <div class="subitem-header-top">
              <input type="text" class="subitem-name-input" data-sub-name="${sub.id}" value="${escapeHtml(sub.name)}" aria-label="Sub-item name" placeholder="Sub-item name">
              <button type="button" class="subitem-receipt-btn" data-sub-add-receipt="${cat.id}" data-sub-id="${sub.id}" title="Log receipt for ${escapeHtml(sub.name)}">🧾 + Receipt</button>
              <button type="button" class="subitem-header-audit-btn${expandedSubItemAudits.has(sub.id) ? ' is-open' : ''}" data-toggle-sub-audit="${sub.id}" title="Show or hide 12-month paid audit trail">${expandedSubItemAudits.has(sub.id) ? '📅 12-Mo ▲' : '📅 12-Mo ▼'}</button>
              <button type="button" class="subitem-del-btn" data-sub-edit-summary="${sub.id}" title="Edit funding & details">✏</button>
              <button type="button" class="subitem-del-btn" data-sub-del="${sub.id}" title="Delete sub-item">🗑</button>
            </div>
            <div class="subitem-status-strip num">
              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                ${statusBadgeHtml}
                ${bpWarnBadgeHtml}
                ${bpCheckBtnHtml}
                ${payDueBtnHtml}
              </div>
            </div>
            <div class="subitem-amounts-grid">
              <div class="mini-field-box">
                <label class="mini-field-label${isOverdue ? ' is-overdue' : ''}">${subLock.isLocked ? (subLock.cardCount > 0 ? 'Card Due ($) 🔒' : 'Amount Due ($) 🔒') : 'Amount Due ($)'}</label>
                <div class="subitem-amt-wrap">
                  <span class="entry-prefix" style="left:8px;">$</span>
                  <input type="text" class="subitem-amt-input num${subLockCls}" inputmode="decimal" data-sub-due-amt="${sub.id}" value="${escapeHtml(dueStr)}" aria-label="${escapeHtml(sub.name)} ${mLabel} amount due" placeholder="${escapeHtml(duePlaceholder)}"${subLockAttr}>
                </div>
              </div>
              <div class="mini-field-box">
                <label class="mini-field-label">${subLock.isLocked ? 'Paid ($) 🔒' : 'Paid ($)'}</label>
                <div class="subitem-amt-wrap">
                  <span class="entry-prefix" style="left:8px;">$</span>
                  <input type="text" class="subitem-amt-input num${subLockCls}" inputmode="decimal" data-sub-amt="${sub.id}" value="${escapeHtml(paidStr)}" aria-label="${escapeHtml(sub.name)} ${mLabel} paid" placeholder="${escapeHtml(paidPlaceholder)}"${subLockAttr}>
                </div>
              </div>
            </div>
            ${subLockNoticeHtml}
            <details class="tile-summary-shelf is-subitem" data-sub-summary-id="${escapeHtml(sub.id)}"${expandedSubItemSummaries.has(sub.id) ? ' open' : ''}>
              <summary class="tile-summary-toggle">
                <span class="tile-summary-label"><span class="tile-summary-caret">▸</span> Summary</span>
                <span class="tile-summary-hint num">${subSummaryHint}</span>
              </summary>
              <div class="tile-summary-body">
                <div class="subitem-meta num" style="margin-top:0;">
                  <span>YTD Paid (${MONTH_SHORT[mIdx]}): <strong>${formatCents(stats.ytd)}</strong></span>
                  <span>Full Year: <strong>${formatCents(stats.total)}</strong></span>
                </div>
                <input type="text" class="subitem-note-input" style="margin-bottom:0;" data-sub-note="${sub.id}" value="${escapeHtml(sub.note || '')}" aria-label="${escapeHtml(sub.name)} note" placeholder="Note / purchase description (optional)">
                <div class="subitem-schedule-row">
                  <div class="pay-mode-switch" role="group" aria-label="${escapeHtml(sub.name)} payment method">
                    <button type="button" class="pay-mode-opt${isAuto ? ' active-auto' : ''}" data-sub-pay="${sub.id}" data-pay-val="auto" aria-pressed="${isAuto}">⚡ Auto-Pay</button>
                    <button type="button" class="pay-mode-opt${!isAuto ? ' active-manual' : ''}" data-sub-pay="${sub.id}" data-pay-val="manual" aria-pressed="${!isAuto}">✋ Manual</button>
                  </div>
                  <select class="subitem-dueday-select${isOverdue ? ' is-overdue' : ''}" data-sub-dueday="${sub.id}" aria-label="${escapeHtml(sub.name)} due date">
                    ${dueDayOptions}
                  </select>
                </div>
                ${schedAutoRowHtml}
                <div class="subitem-freq-row${(subFreq === 'monthly' || subFreq === 'as_needed') ? ' is-monthly' : ''}">
                  <select class="subitem-freq-select" data-sub-freq="${sub.id}" aria-label="${escapeHtml(sub.name)} billing frequency">
                    ${freqOptions}
                  </select>
                  ${(subFreq !== 'monthly' && subFreq !== 'as_needed') ? `<select class="subitem-freq-select" data-sub-billmo="${sub.id}" aria-label="${escapeHtml(sub.name)} starting or billing month">${billMoOptions}</select>` : ''}
                </div>
              </div>
            </details>
            ${(() => {
              const isAuditExpanded = expandedSubItemAudits.has(sub.id);
              if (!isAuditExpanded) return '';
              const auditCells = MONTHS.map((mk, idx) => {
                const mv = sub.monthlyActualsCents ? sub.monthlyActualsCents[mk] : null;
                const isAct = mk === activeMonth ? ' active-month' : '';
                return `<button type="button" class="m-cell${isAct}" data-submodal-jump-month="${mk}" title="Jump to ${MONTH_NAMES[idx]} ${activeYear}"><span class="ml">${MONTH_SHORT[idx]}</span><span class="mv num">${mv !== null && mv !== undefined ? formatCents(mv) : '—'}</span></button>`;
              }).join('');
              return `
                <div class="subitem-audit-box" data-sub-audit-grid="${sub.id}">
                  <span class="subitem-audit-label">12-Month Paid Audit Trail (Jan–Dec • tap month to switch)</span>
                  <div class="month-grid-12" style="margin-top:0;">${auditCells}</div>
                </div>`;
            })()}
          </div>`;
      })
      .join('');
  }

  // ---- Native Offline Charts ----
  function renderChartsView() {
    $('chartYearLabel1').textContent = activeYear;
    const yearObj = ensureYearObj(activeYear);
    const cats = yearObj.categories;
    const totals = getYearBudgetTotals(yearObj, activeMonth);
    const totalAnnual = totals.effectiveAnnualBudgetCents;
    const monthlyTarget = Math.round(totalAnnual / 12);
    const monthlyActuals = MONTHS.map((mk) =>
      cats.reduce((s, c) => {
        const v = c.monthlyActualsCents ? c.monthlyActualsCents[mk] : null;
        return s + (v !== null && v !== undefined ? v : 0);
      }, 0)
    );

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textCol = isDark ? '#94a3b8' : '#526071';
    const gridCol = isDark ? '#263452' : '#e2e8f0';

    drawMonthlyBarChart($('canvasMonthlyBars'), monthlyActuals, monthlyTarget, textCol, gridCol);
    drawYtdCurveChart($('canvasYtdCurve'), monthlyActuals, totalAnnual, textCol, gridCol);

    const sorted = [...cats]
      .map((c) => ({ cat: c, met: computeCategoryMetrics(c, activeMonth) }))
      .sort((a, b) => b.met.pctUsed - a.met.pctUsed);

    const barsEl = $('categoryBarsContainer');
    if (sorted.length === 0) {
      barsEl.innerHTML = '<p class="empty-state">No categories to display.</p>';
      return;
    }

    barsEl.innerHTML = sorted
      .map(({ cat, met }) => {
        const cls = met.pctUsed > 100 ? 'fill-bad' : met.pctUsed >= 85 ? 'fill-warn' : 'fill-good';
        const w = Math.min(100, Math.max(0, met.pctUsed)).toFixed(1);
        return `
          <div class="cat-bar-item">
            <div class="cat-bar-row">
              <span>${escapeHtml(cat.name)}</span>
              <span class="num">${formatCents(met.ytdActual)} / ${formatCents(met.annual)} (${met.pctUsed.toFixed(0)}%)</span>
            </div>
            <div class="progress-track" style="margin:5px 0 0;">
              <div class="progress-fill ${cls}" style="width:${w}%;"></div>
            </div>
          </div>`;
      })
      .join('');
  }

  function setupHiDPICanvas(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, rect.width || 340);
    const h = 230;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function drawMonthlyBarChart(canvas, monthlyActuals, monthlyTarget, textCol, gridCol) {
    const { ctx, w, h } = setupHiDPICanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    const padL = 48, padR = 12, padT = 16, padB = 28;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const maxVal = Math.max(monthlyTarget * 1.25, ...monthlyActuals, 10000);

    ctx.strokeStyle = gridCol;
    ctx.fillStyle = textCol;
    ctx.font = '11px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.lineWidth = 1;

    for (let i = 0; i <= 4; i++) {
      const val = (maxVal * i) / 4;
      const y = padT + plotH - (val / maxVal) * plotH;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillText(formatCompact(val), padL - 6, y + 4);
    }

    const slotW = plotW / 12;
    const barW = Math.max(8, slotW * 0.62);
    monthlyActuals.forEach((val, idx) => {
      const x = padL + idx * slotW + (slotW - barW) / 2;
      const bh = (val / maxVal) * plotH;
      const y = padT + plotH - bh;
      ctx.fillStyle = val > monthlyTarget ? '#dc2626' : '#0d9488';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, barW, bh, [4, 4, 0, 0]);
      else ctx.rect(x, y, barW, bh);
      ctx.fill();
      ctx.fillStyle = textCol;
      ctx.textAlign = 'center';
      ctx.fillText(MONTH_SHORT[idx], x + barW / 2, h - 8);
    });

    const targetY = padT + plotH - (monthlyTarget / maxVal) * plotH;
    ctx.save();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, targetY);
    ctx.lineTo(w - padR, targetY);
    ctx.stroke();
    ctx.restore();
  }

  function drawYtdCurveChart(canvas, monthlyActuals, totalAnnual, textCol, gridCol) {
    const { ctx, w, h } = setupHiDPICanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    const padL = 52, padR = 14, padT = 16, padB = 28;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const cumActual = [];
    const cumTarget = [];
    let run = 0;

    for (let i = 0; i < 12; i++) {
      run += monthlyActuals[i];
      cumActual.push(run);
      cumTarget.push(Math.round((totalAnnual * (i + 1)) / 12));
    }

    const maxVal = Math.max(totalAnnual * 1.1, ...cumActual, 10000);
    ctx.strokeStyle = gridCol;
    ctx.fillStyle = textCol;
    ctx.font = '11px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.lineWidth = 1;

    for (let i = 0; i <= 4; i++) {
      const val = (maxVal * i) / 4;
      const y = padT + plotH - (val / maxVal) * plotH;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillText(formatCompact(val), padL - 6, y + 4);
    }

    const xAt = (i) => padL + (i / 11) * plotW;
    const yAt = (v) => padT + plotH - (v / maxVal) * plotH;

    ctx.save();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    cumTarget.forEach((v, i) => (i === 0 ? ctx.moveTo(xAt(i), yAt(v)) : ctx.lineTo(xAt(i), yAt(v))));
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = '#059669';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    cumActual.forEach((v, i) => (i === 0 ? ctx.moveTo(xAt(i), yAt(v)) : ctx.lineTo(xAt(i), yAt(v))));
    ctx.stroke();

    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = '#059669';
      ctx.beginPath();
      ctx.arc(xAt(i), yAt(cumActual[i]), 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = textCol;
      ctx.textAlign = 'center';
      ctx.fillText(MONTH_SHORT[i], xAt(i), h - 8);
    }
  }

  // ---- IRA / Cash Flow View & Auto-Sync Helper ----
  function syncIraNetToBudgetExtraIncome(yearObj, src, monthKey) {
    if (!Array.isArray(yearObj.extraIncome)) yearObj.extraIncome = [];
    const existingIdx = yearObj.extraIncome.findIndex(
      (x) => x.iraSourceId === src.id && x.month === monthKey
    );

    const isTaxesOnly = src.type === 'ira_taxes_only';
    const shouldSync = !isTaxesOnly && src.syncNetToBudget !== false;
    const rec = src.monthlyDistributions ? src.monthlyDistributions[monthKey] : null;
    const netCents = rec && rec.netCents > 0 ? rec.netCents : 0;

    if (!shouldSync || netCents <= 0) {
      if (existingIdx >= 0) yearObj.extraIncome.splice(existingIdx, 1);
      return;
    }

    const entryName = `${src.name} (Net)`;
    if (existingIdx >= 0) {
      yearObj.extraIncome[existingIdx].name = entryName;
      yearObj.extraIncome[existingIdx].amountCents = netCents;
    } else {
      yearObj.extraIncome.push({
        id: uid('ext'),
        name: entryName,
        amountCents: netCents,
        month: monthKey,
        note: 'Auto-synced from IRA / Cash tab',
        iraSourceId: src.id
      });
    }
  }

  function renderIraView() {
    const yearObj = ensureYearObj(activeYear);
    const sources = yearObj.fundingSources;
    const mIdx = MONTHS.indexOf(activeMonth);
    const mLabel = MONTH_NAMES[mIdx];

    const monthExp = yearObj.categories.reduce((s, c) => {
      const v = c.monthlyActualsCents ? c.monthlyActualsCents[activeMonth] : null;
      return s + (v !== null && v !== undefined ? v : 0);
    }, 0);

    let sumTarget = 0, sumGrossYtd = 0, sumMonthNet = 0;
    for (const src of sources) {
      sumTarget += src.annualTargetCents || 0;
      const md = src.monthlyDistributions || {};
      for (let i = 0; i <= mIdx; i++) {
        const rec = md[MONTHS[i]];
        if (rec && rec.grossCents) sumGrossYtd += rec.grossCents;
      }
      const cur = md[activeMonth];
      if (cur && cur.netCents !== undefined && cur.netCents !== null) sumMonthNet += cur.netCents;
    }

    const coverage = sumMonthNet - monthExp;
    $('iraSumTarget').textContent = formatCents(sumTarget);
    $('iraSumGrossYtd').textContent = `YTD Gross (${MONTH_SHORT[mIdx]}): ${formatCents(sumGrossYtd)}`;
    $('iraMonthNet').textContent = formatCents(sumMonthNet);
    $('iraMonthExp').textContent = `${MONTH_SHORT[mIdx]} Exp: ${formatCents(monthExp)}`;

    const covEl = $('iraMonthCoverage');
    covEl.textContent = formatCents(coverage, true);
    covEl.className = `v num ${coverage >= 0 ? 'text-good' : 'text-bad'}`;
    $('iraCoverageLabel').textContent = coverage >= 0 ? 'Monthly Surplus' : 'Monthly Shortfall';

    const container = $('fundingSourcesContainer');
    syncCollapsibleList('fundingSourcesContainer', 'fundingSourcesToggleWrap', 'btnToggleFundingSources', sources.length);
    if (sources.length === 0) {
      container.style.display = '';
      container.innerHTML = `<div class="panel empty-state"><p>No IRA or retirement funding sources configured for ${escapeHtml(activeYear)}.</p><p>Tap <strong>+ Source</strong> above whenever you are ready to track monthly IRA distributions, tax withholding, and cash-flow coverage.</p></div>`;
      return;
    }

    const typeLabels = {
      ira_traditional: 'Traditional IRA',
      ira_taxes_only: 'Taxes Only (100% Withheld)',
      ira_roth: 'Roth IRA',
      social_security: 'Social Security / Pension',
      brokerage: 'Brokerage / Other'
    };

    container.innerHTML = sources
      .map((src) => {
        const md = src.monthlyDistributions || {};
        const cur = md[activeMonth] || null;
        let ytdGross = 0;
        for (let i = 0; i <= mIdx; i++) {
          const r = md[MONTHS[i]];
          if (r && r.grossCents) ytdGross += r.grossCents;
        }
        const target = src.annualTargetCents || 0;
        const pct = target > 0 ? (ytdGross / target) * 100 : 0;
        const isTaxesOnly = src.type === 'ira_taxes_only';
        const grossVal = cur ? (cur.grossCents / 100).toFixed(2) : '';
        const fedVal = cur && cur.fedCents ? (cur.fedCents / 100).toFixed(2) : '';
        const stateVal = cur && cur.stateCents ? (cur.stateCents / 100).toFixed(2) : '';
        const taxPct = isTaxesOnly ? '100.0' : ((src.defaultTaxWithholdingRate || 0) * 100).toFixed(1);
        const syncBadge = !isTaxesOnly && src.syncNetToBudget !== false && cur && cur.netCents > 0
          ? '<span class="v-pill v-good">✓ Synced to Budget</span>'
          : '';

        const inputsHtml = isTaxesOnly
          ? `
            <div class="ira-tax-split-grid">
              <div class="mini-field-box">
                <label class="mini-field-label">Federal (IRS) ($)</label>
                <div class="entry-input-wrap">
                  <span class="entry-prefix">$</span>
                  <input type="text" class="month-input num" inputmode="decimal" data-ira-tax-fed="${src.id}" value="${escapeHtml(fedVal)}" placeholder="${mLabel} federal tax">
                </div>
              </div>
              <div class="mini-field-box">
                <label class="mini-field-label">State Tax ($)</label>
                <div class="entry-input-wrap">
                  <span class="entry-prefix">$</span>
                  <input type="text" class="month-input num" inputmode="decimal" data-ira-tax-state="${src.id}" value="${escapeHtml(stateVal)}" placeholder="${mLabel} state tax">
                </div>
              </div>
            </div>`
          : `
            <div class="month-entry-row">
              <div class="entry-input-wrap">
                <span class="entry-prefix">$</span>
                <input type="text" class="month-input num" inputmode="decimal" data-ira-input="${src.id}" value="${escapeHtml(grossVal)}" placeholder="${mLabel} gross distribution">
              </div>
            </div>`;

        const pillsHtml = isTaxesOnly
          ? `
            <span class="v-pill v-neutral num">Gross: ${cur ? formatCents(cur.grossCents) : '—'}</span>
            <span class="v-pill v-warn num">100% Withheld: ${cur ? formatCents(cur.withheldCents) : '—'}</span>
            <span class="v-pill v-neutral num">Net Deposit: $0.00</span>`
          : `
            <span class="v-pill v-neutral num">Gross: ${cur ? formatCents(cur.grossCents) : '—'}</span>
            <span class="v-pill v-warn num">Tax Withheld: ${cur ? formatCents(cur.withheldCents) : '—'}</span>
            <span class="v-pill v-good num">Net Deposit: ${cur ? formatCents(cur.netCents) : '—'}</span>
            ${syncBadge}`;

        return `
          <div class="cat-card">
            <div class="cat-top">
              <div class="cat-title-wrap">
                <h3 class="cat-name">${escapeHtml(src.name)} <span class="badge-mini">${typeLabels[src.type] || 'Funding'}</span></h3>
                <div class="cat-meta num">Annual Target: ${formatCents(target)} • YTD Gross (${MONTH_SHORT[mIdx]}): ${formatCents(ytdGross)} (${pct.toFixed(0)}%) • Withholding: ${taxPct}%</div>
              </div>
              <button type="button" class="icon-btn" data-edit-fund="${src.id}" title="Edit source">✏</button>
            </div>
            ${inputsHtml}
            <div class="variance-row" style="margin-top:10px;">
              ${pillsHtml}
            </div>
          </div>`;
      })
      .join('');
  }

  // ---- 3-Stage Smart Offline Excel / CSV Import Wizard ----
  function generateCsvTemplateBlob() {
    const lines = [
      'Group,Category,Sub-Item,Payment,Frequency,Bill Month,Due Day,Rollover,Row Type,Annual Budget,Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec',
      'Essential Living,Utilities,,,,,,No,Category,4200.00,,,,,,,,,,,,',
      'Essential Living,Utilities,Power,Auto,Monthly,,15,No,Sub-Item,,145.00,130.00,115.00,100.00,105.00,150.00,180.00,195.00,130.00,110.00,125.00,',
      'Essential Living,Utilities,Natural Gas,Manual,Monthly,,22,No,Sub-Item,,115.00,105.00,75.00,55.00,45.00,45.00,45.00,45.00,45.00,50.00,80.00,',
      'Essential Living,Utilities,Water & Sewer,Manual,Bi-Monthly,Jan,18,No,Sub-Item,,92.00,,88.00,,95.00,,110.00,,98.00,,90.00,',
      'Essential Living,Utilities,Trash & Recycling,Auto,Quarterly,Jan,10,No,Sub-Item,,75.00,,,75.00,,,75.00,,,75.00,,',
      'Essential Living,Utilities,Backflow Inspection,Manual,Annual,Oct,15,No,Sub-Item,,,,,,,,,,65.00,,',
      'Essential Living,Groceries & Household,,,,,,No,Category,7800.00,610.00,595.00,640.00,620.00,665.00,630.00,650.00,642.00,618.00,655.00,710.00,',
      'Housing,Home Maintenance Fund,,,,,,Yes,Category,4800.00,0,185.00,0,420.00,850.00,0,250.00,0,640.00,150.00,0,',
      'Annual Income,Social Security,,,,,,No,Income,24000.00,,,,,,,,,,,,',
      'Annual Income,IRA Annual Draw,,,,,,No,Income,12000.00,,,,,,,,,,,,',
      'Additional Income,Tax Refund,,,,,,No,Extra Income,1200.00,,,,1200.00,,,,,,,,'
    ];
    return new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8;' });
  }

  function refreshWizardSheetOptions() {
    if (!wizWorkbook || !Array.isArray(wizWorkbook.sheetNames)) return;
    const sel = $('wizSheetSelect');
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = wizWorkbook.sheetNames
      .map((n) => {
        const prefix = wizImportedSheets.has(n) ? '✓ ' : '';
        return `<option value="${escapeHtml(n)}">${prefix}${escapeHtml(n)}</option>`;
      })
      .join('');
    if (prev && wizWorkbook.sheetNames.includes(prev)) {
      sel.value = prev;
    }
  }

  function initWizardWithWorkbook(wb) {
    wizWorkbook = wb;
    wizImportedSheets = new Set();
    const multiStatus = $('wizMultiTabStatus');
    if (multiStatus) {
      multiStatus.style.display = 'none';
      multiStatus.textContent = '';
    }
    if (!wb || !wb.sheetNames || wb.sheetNames.length === 0) {
      showToast('No readable sheets found in file.');
      return;
    }
    refreshWizardSheetOptions();
    $('wizardStage1').style.display = 'block';
    onWizardSheetSelected();
  }

  function onWizardSheetSelected() {
    const sheetName = $('wizSheetSelect').value;
    const rows = wizWorkbook.sheets[sheetName] || [];
    const yrMatch = /(20\d{2})/.exec(sheetName);
    $('wizYearInput').value = yrMatch ? yrMatch[1] : activeYear;

    const maxScan = Math.min(15, rows.length);
    let bestHeaderIdx = 0, bestScore = -1;
    let opts = '';
    for (let r = 0; r < maxScan; r++) {
      const row = rows[r] || [];
      const textCells = row.map((c) => String(c.v ?? '').trim()).filter(Boolean);
      const preview = textCells.slice(0, 5).join(' | ').slice(0, 60) || '(empty row)';
      opts += `<option value="${r}">Row ${r + 1}: ${escapeHtml(preview)}</option>`;
      let score = 0;
      for (const t of textCells) {
        if (/^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i.test(t)) score += 3;
        if (/category|expense|budget|annual|allocation/i.test(t)) score += 4;
        if (/^(group|section|sub[\s_-]?item|sub[\s_-]?section|rollover)/i.test(t)) score += 2;
      }
      if (score > bestScore) {
        bestScore = score;
        bestHeaderIdx = r;
      }
    }
    $('wizHeaderRow').innerHTML = opts;
    $('wizHeaderRow').value = String(bestHeaderIdx);
    populateColumnSelectors();
  }

  function populateColumnSelectors() {
    const sheetName = $('wizSheetSelect').value;
    const rows = wizWorkbook.sheets[sheetName] || [];
    const headerIdx = parseInt($('wizHeaderRow').value, 10) || 0;
    const headerRow = rows[headerIdx] || [];
    const colCount = Math.max(headerRow.length, 16);

    let groupGuess = -1;
    let catGuess = 0;
    let subGuess = -1;
    let annualGuess = -1;
    let janGuess = -1;
    let rolloverGuess = -1;
    let rowTypeGuess = -1;
    let payMethodGuess = -1;
    let freqGuess = -1;
    let billMonthGuess = -1;
    let dueDayGuess = -1;

    const colOptions = [];
    for (let c = 0; c < colCount; c++) {
      const colLet = XlsxEngine.indexToColLetters(c);
      const lbl = String((headerRow[c] && headerRow[c].v) ?? '').trim();
      colOptions.push(`<option value="${c}">Col ${colLet}${lbl ? ` — ${escapeHtml(lbl)}` : ''}</option>`);

      if (/^(group|section|department|division|area)(\b|\s*\/)/i.test(lbl)) {
        groupGuess = c;
      } else if (/^(sub[\s_-]?item|sub[\s_-]?section|sub[\s_-]?cat(egory)?|line[\s_-]?item|detail)s?\b/i.test(lbl)) {
        subGuess = c;
      } else if (/^(payment(\s*(mode|method|type))?|auto[\s_-]?pay)\b/i.test(lbl)) {
        payMethodGuess = c;
      } else if (/^(freq(uency)?|cycle|billing\s*cycle|interval|schedule)\b/i.test(lbl)) {
        freqGuess = c;
      } else if (/^(bill(\s*ing)?\s*month|start(\s*ing)?\s*month|anchor\s*month)\b/i.test(lbl)) {
        billMonthGuess = c;
      } else if (/^(due(\s*(date|day))?|bill\s*day)\b/i.test(lbl)) {
        dueDayGuess = c;
      } else if (/^(rollover|sinking(\s*fund)?|carry[\s_-]?over)\b/i.test(lbl)) {
        rolloverGuess = c;
      } else if (/^(row[\s_-]?type|record[\s_-]?type|entry[\s_-]?type|kind)\b/i.test(lbl)) {
        rowTypeGuess = c;
      } else if (/category|expense|account|description/i.test(lbl) && !/sub/i.test(lbl)) {
        catGuess = c;
      } else if (/^item$/i.test(lbl) && catGuess === 0) {
        catGuess = c;
      } else if (/annual|budget|alloc|yearly|total\s*budget|target/i.test(lbl)) {
        annualGuess = c;
      } else if (/^jan(\b|uary|-|\/|\s|$)/i.test(lbl) || /^0?1\/20\d{2}/.test(lbl)) {
        janGuess = c;
      }
    }

    if (annualGuess === -1) annualGuess = Math.min(colCount - 1, catGuess + 1);
    if (janGuess === -1) janGuess = Math.min(colCount - 1, annualGuess + 1);

    const baseOptsStr = colOptions.join('');
    $('wizColGroup').innerHTML = `<option value="-1">Auto (from blank section rows)</option>` + baseOptsStr;
    $('wizColCat').innerHTML = baseOptsStr;
    $('wizColSub').innerHTML = `<option value="-1">None / Auto (&gt; prefix)</option>` + baseOptsStr;
    $('wizColAnnual').innerHTML = baseOptsStr;
    $('wizColJan').innerHTML = baseOptsStr;
    $('wizColRollover').innerHTML = `<option value="-1">None</option>` + baseOptsStr;
    $('wizColRowType').innerHTML = `<option value="-1">Auto (Category / Section)</option>` + baseOptsStr;
    $('wizColPayMethod').innerHTML = `<option value="-1">None (default Manual)</option>` + baseOptsStr;
    $('wizColFrequency').innerHTML = `<option value="-1">None (default Monthly)</option>` + baseOptsStr;
    $('wizColBillMonth').innerHTML = `<option value="-1">Auto (from first paid month)</option>` + baseOptsStr;
    $('wizColDueDay').innerHTML = `<option value="-1">None</option>` + baseOptsStr;

    $('wizColGroup').value = String(groupGuess);
    $('wizColCat').value = String(catGuess);
    $('wizColSub').value = String(subGuess);
    $('wizColAnnual').value = String(annualGuess);
    $('wizColJan').value = String(janGuess);
    $('wizColRollover').value = String(rolloverGuess);
    $('wizColRowType').value = String(rowTypeGuess);
    $('wizColPayMethod').value = String(payMethodGuess);
    $('wizColFrequency').value = String(freqGuess);
    $('wizColBillMonth').value = String(billMonthGuess);
    $('wizColDueDay').value = String(dueDayGuess);

    $('wizardStage2').style.display = 'block';
    buildWizardPreview();
  }

  function parseBooleanFlag(val) {
    if (val === null || val === undefined) return false;
    const s = String(val).trim().toLowerCase();
    return ['yes', 'y', 'true', '1', 'rollover', 'x'].includes(s);
  }

  function classifyRowKind(rawTypeStr, sectionKind) {
    const t = String(rawTypeStr || '').trim().toLowerCase();
    if (!t) return sectionKind;
    if (/^(extra|additional)/.test(t)) return 'extra_income';
    if (/^(income|base\s*income|revenue)/.test(t)) return 'income';
    if (/^(ira|funding|distribution)/.test(t)) return 'ira';
    if (/^(sub)/.test(t)) return 'subitem';
    return 'category';
  }

  function buildWizardPreview() {
    const sheetName = $('wizSheetSelect').value;
    const rows = wizWorkbook.sheets[sheetName] || [];
    const headerIdx = parseInt($('wizHeaderRow').value, 10) || 0;
    const colGroup = parseInt($('wizColGroup').value, 10);
    const colCat = parseInt($('wizColCat').value, 10);
    const colSub = parseInt($('wizColSub').value, 10);
    const colAnnual = parseInt($('wizColAnnual').value, 10);
    const colJan = parseInt($('wizColJan').value, 10);
    const colRollover = parseInt($('wizColRollover').value, 10);
    const colRowType = parseInt($('wizColRowType').value, 10);
    const colPayMethod = parseInt($('wizColPayMethod').value, 10);
    const colFrequency = parseInt($('wizColFrequency').value, 10);
    const colBillMonth = parseInt($('wizColBillMonth').value, 10);
    const colDueDay = parseInt($('wizColDueDay').value, 10);

    wizParsedRows = [];
    const categoryMap = new Map(); // key: group.toLowerCase() + '||' + catName.toLowerCase()
    let currentGroup = 'General';
    let currentSectionKind = 'category'; // 'category' | 'income' | 'extra_income' | 'ira'
    let lastParentCatEntry = null;

    for (let r = headerIdx + 1; r < rows.length; r++) {
      const row = rows[r] || [];
      const catCell = row[colCat] || { v: null, f: null };
      const rawCatStr = String(catCell.v ?? '');
      const trimmedCat = rawCatStr.trim();

      const groupCell = colGroup >= 0 ? (row[colGroup] || { v: null, f: null }) : { v: null, f: null };
      const rawGroup = String(groupCell.v ?? '').trim();

      const subCell = colSub >= 0 ? (row[colSub] || { v: null, f: null }) : { v: null, f: null };
      const explicitSub = String(subCell.v ?? '').trim();

      const rowTypeCell = colRowType >= 0 ? (row[colRowType] || { v: null, f: null }) : { v: null, f: null };
      const explicitRowType = String(rowTypeCell.v ?? '').trim();

      const rolloverCell = colRollover >= 0 ? (row[colRollover] || { v: null, f: null }) : { v: null, f: null };
      const isRollover = parseBooleanFlag(rolloverCell.v);

      const payCell = colPayMethod >= 0 ? (row[colPayMethod] || { v: null, f: null }) : { v: null, f: null };
      const subPayMethod = normalizePaymentMethod(payCell.v);

      const freqCell = colFrequency >= 0 ? (row[colFrequency] || { v: null, f: null }) : { v: null, f: null };
      const subFrequency = normalizeFrequency(freqCell.v);

      const billMoCell = colBillMonth >= 0 ? (row[colBillMonth] || { v: null, f: null }) : { v: null, f: null };
      const explicitBillMonth = normalizeBillMonth(billMoCell.v);

      const dueCell = colDueDay >= 0 ? (row[colDueDay] || { v: null, f: null }) : { v: null, f: null };
      const subDueDay = normalizeDueDay(dueCell.v);

      if (!trimmedCat && !explicitSub) continue;

      const annualCell = row[colAnnual] || { v: null, f: null };
      const annualCents = XlsxEngine.parseCurrencyToCents(annualCell.v);
      const monthlyActualsCents = createEmptyMonthMap();
      const notes = {};
      let ytdCents = 0;
      let firstMonthWithVal = null;
      let hasAnyNumeric = annualCents !== null;
      let hasAnnualSum = Boolean(annualCell.f && /\b(SUM|SUBTOTAL|SUMIF)\s*\(/i.test(annualCell.f));
      let hasMonthlySum = false;

      for (let m = 0; m < 12; m++) {
        const mCell = row[colJan + m] || { v: null, f: null };
        const mCents = XlsxEngine.parseCurrencyToCents(mCell.v);
        if (mCents !== null) {
          monthlyActualsCents[MONTHS[m]] = mCents;
          ytdCents += mCents;
          hasAnyNumeric = true;
          if (!firstMonthWithVal && mCents > 0) firstMonthWithVal = MONTHS[m];
        }
        if (mCell.f) {
          if (/\b(SUM|SUBTOTAL|SUMIF)\s*\(/i.test(mCell.f)) {
            hasMonthlySum = true;
          } else {
            notes[MONTHS[m]] = `Imported formula: =${mCell.f}`;
          }
        }
      }

      // 1. Blank-amount row without sub-item -> Section / Group Header row
      if (!hasAnyNumeric && !explicitSub && !explicitRowType) {
        if (/^(annual\s+)?income(\s+sources?)?$/i.test(trimmedCat) || /^base\s+income$/i.test(trimmedCat)) {
          currentSectionKind = 'income';
        } else if (/^(additional|extra)\s+income$/i.test(trimmedCat)) {
          currentSectionKind = 'extra_income';
        } else if (/^(ira|retirement\s+funding|funding\s+sources?)/i.test(trimmedCat)) {
          currentSectionKind = 'ira';
        } else {
          currentGroup = trimmedCat;
          currentSectionKind = 'category';
        }
        lastParentCatEntry = null;
        continue;
      }

      if (rawGroup) {
        currentGroup = rawGroup;
      }

      const kind = classifyRowKind(explicitRowType, currentSectionKind);
      const isTotalLabel = /^(total|subtotal|grand\s*total|sum|net|balance|category\s*allocations)\b/i.test(trimmedCat);

      // Exclude grand total / summary rows
      if (isTotalLabel || hasAnnualSum) {
        wizParsedRows.push({
          include: false,
          kind: 'category',
          name: trimmedCat || '(Total Row)',
          group: currentGroup,
          annualBudgetCents: annualCents ?? 0,
          rollover: false,
          monthlyActualsCents,
          subItems: [],
          notes,
          ytdCents,
          auditNote: hasAnnualSum ? 'SUM/SUBTOTAL formula (excluded)' : 'Total label (excluded)'
        });
        continue;
      }

      // 2. Annual Base Income Source row
      if (kind === 'income') {
        const amt = annualCents !== null ? annualCents : ytdCents;
        wizParsedRows.push({
          include: true,
          kind: 'income',
          name: trimmedCat,
          group: rawGroup || 'Annual Income',
          annualBudgetCents: amt,
          rollover: false,
          monthlyActualsCents: createEmptyMonthMap(),
          subItems: [],
          notes: {},
          ytdCents: 0,
          auditNote: 'Base Income Source'
        });
        continue;
      }

      // 3. Additional / Extra Income row
      if (kind === 'extra_income') {
        const amt = annualCents !== null && annualCents > 0 ? annualCents : ytdCents;
        wizParsedRows.push({
          include: true,
          kind: 'extra_income',
          name: trimmedCat,
          group: rawGroup || 'Additional Income',
          annualBudgetCents: amt,
          rollover: false,
          extraMonth: firstMonthWithVal || activeMonth,
          monthlyActualsCents: createEmptyMonthMap(),
          subItems: [],
          notes: {},
          ytdCents: 0,
          auditNote: 'Adds to Annual Budget'
        });
        continue;
      }

      // 4. IRA / Retirement Funding Source row
      if (kind === 'ira') {
        wizParsedRows.push({
          include: true,
          kind: 'ira',
          name: trimmedCat,
          group: rawGroup || 'IRA / Funding',
          annualBudgetCents: annualCents ?? 0,
          rollover: false,
          monthlyActualsCents,
          subItems: [],
          notes: {},
          ytdCents,
          auditNote: 'IRA / Funding Source'
        });
        continue;
      }

      // 5. Category or Sub-Item / Subsection row
      let parentCatName = trimmedCat;
      let subItemName = explicitSub;

      if (!subItemName) {
        // Check "Parent > Sub" or "Parent :: Sub" shorthand
        const splitMatch = /^(.+?)\s*(?:>|::)\s*(.+)$/.exec(trimmedCat);
        if (splitMatch) {
          parentCatName = splitMatch[1].trim();
          subItemName = splitMatch[2].trim();
        } else {
          // Check leading indentation or bullet/arrow prefix (e.g. "> Power", "- Gas", "  Phone")
          const prefixMatch = /^(?:\s{2,}|\t|>\s*|»\s*|•\s*|-\s+)(.+)$/.exec(rawCatStr);
          if (prefixMatch && lastParentCatEntry) {
            parentCatName = lastParentCatEntry.name;
            subItemName = prefixMatch[1].trim();
          }
        }
      }

      const effectiveGroup = rawGroup || (subItemName && lastParentCatEntry && !trimmedCat ? lastParentCatEntry.group : currentGroup) || 'General';
      const resolvedParentName = parentCatName || (lastParentCatEntry ? lastParentCatEntry.name : 'General');
      const catKey = `${effectiveGroup.toLowerCase()}||${resolvedParentName.toLowerCase()}`;

      let parentEntry = categoryMap.get(catKey);
      if (!parentEntry) {
        parentEntry = {
          include: true,
          kind: 'category',
          name: resolvedParentName,
          group: effectiveGroup,
          annualBudgetCents: 0,
          rollover: false,
          monthlyActualsCents: createEmptyMonthMap(),
          subItems: [],
          notes: {},
          ytdCents: 0,
          auditNote: 'Ready'
        };
        categoryMap.set(catKey, parentEntry);
        wizParsedRows.push(parentEntry);
      }

      if (subItemName) {
        // Sub-item row
        if (annualCents !== null && annualCents > 0 && parentEntry.annualBudgetCents === 0) {
          parentEntry.annualBudgetCents = annualCents;
        }
        if (isRollover) parentEntry.rollover = true;

        const resolvedBillMonth = subFrequency === 'monthly'
          ? null
          : (explicitBillMonth || firstMonthWithVal || '01');

        parentEntry.subItems.push({
          name: subItemName,
          paymentMethod: subPayMethod,
          frequency: subFrequency,
          billMonth: resolvedBillMonth,
          dueDay: subDueDay,
          monthlyActualsCents,
          ytdCents
        });

        // Recompute parent category monthly actuals & YTD directly from all its sub-items
        let rolledYtd = 0;
        for (const mk of MONTHS) {
          let sum = 0;
          let hasVal = false;
          for (const sub of parentEntry.subItems) {
            const v = sub.monthlyActualsCents[mk];
            if (v !== null && v !== undefined) {
              sum += v;
              hasVal = true;
            }
          }
          parentEntry.monthlyActualsCents[mk] = hasVal ? sum : null;
          if (hasVal) rolledYtd += sum;
        }
        parentEntry.ytdCents = rolledYtd;
        parentEntry.auditNote = `${parentEntry.subItems.length} sub-item${parentEntry.subItems.length === 1 ? '' : 's'} rolled up`;
      } else {
        // Parent category row
        if (annualCents !== null) parentEntry.annualBudgetCents = annualCents;
        if (isRollover) parentEntry.rollover = true;
        if (subDueDay || subFrequency !== 'monthly') {
          parentEntry.paymentMethod = subPayMethod;
          parentEntry.frequency = subFrequency;
          parentEntry.billMonth = subFrequency === 'monthly' ? null : (explicitBillMonth || firstMonthWithVal || '01');
          parentEntry.dueDay = subDueDay;
        }
        Object.assign(parentEntry.notes, notes);

        // Only apply parent row's monthly values if it doesn't already have sub-items and isn't a =SUM() roll-up row
        if (parentEntry.subItems.length === 0 && !hasMonthlySum) {
          parentEntry.monthlyActualsCents = monthlyActualsCents;
          parentEntry.ytdCents = ytdCents;
        }
        if (parentEntry.subItems.length === 0) {
          parentEntry.auditNote = parentEntry.rollover ? 'Ready (Rollover)' : 'Ready';
        }
        lastParentCatEntry = parentEntry;
      }
    }

    renderWizardPreviewTable();
    $('wizardStage3').style.display = 'block';
  }

  function renderWizardPreviewTable() {
    const kindBadges = {
      category: '<span class="wiz-type-badge wiz-type-cat">Category</span>',
      income: '<span class="wiz-type-badge wiz-type-inc">Income</span>',
      extra_income: '<span class="wiz-type-badge wiz-type-ext">+ Extra</span>',
      ira: '<span class="wiz-type-badge wiz-type-ira">IRA</span>'
    };

    $('wizPreviewBody').innerHTML = wizParsedRows
      .map((item, idx) => {
        const subChipsHtml = item.subItems && item.subItems.length > 0
          ? `<div class="wiz-subitems-preview">${item.subItems
              .map((s) => {
                const modeLbl = normalizePaymentMethod(s.paymentMethod) === 'auto' ? 'Auto' : 'Manual';
                const freq = normalizeFrequency(s.frequency);
                const freqTag = freq !== 'monthly' ? ` • ${FREQ_LABELS[freq]}` : '';
                const dueLbl = s.dueDay ? ` • ${getOrdinalSuffix(s.dueDay)}` : '';
                return `<span class="wiz-sub-chip num">${escapeHtml(s.name)} (${modeLbl}${freqTag}${dueLbl}): ${formatCents(s.ytdCents)}</span>`;
              })
              .join('')}</div>`
          : '';
        const rolloverTag = item.rollover ? ' <span class="badge-mini">Rollover</span>' : '';

        return `
          <tr class="${item.include ? '' : 'excluded-row'}">
            <td><input type="checkbox" data-wiz-idx="${idx}"${item.include ? ' checked' : ''}></td>
            <td>${kindBadges[item.kind] || kindBadges.category}</td>
            <td>${escapeHtml(item.group)}</td>
            <td><strong>${escapeHtml(item.name)}</strong>${rolloverTag}${subChipsHtml}</td>
            <td class="num">${formatCents(item.annualBudgetCents)}</td>
            <td class="num">${item.kind === 'income' || item.kind === 'extra_income' ? '—' : formatCents(item.ytdCents)}</td>
            <td>${escapeHtml(item.auditNote)}</td>
          </tr>`;
      })
      .join('');
    updateWizardChecksum();
  }

  function updateWizardChecksum() {
    let sumAnnual = 0;
    let sumYtd = 0;
    let sumIncome = 0;
    for (const r of wizParsedRows) {
      if (!r.include) continue;
      if (r.kind === 'category') {
        sumAnnual += r.annualBudgetCents;
        sumYtd += r.ytdCents;
      } else if (r.kind === 'income' || r.kind === 'extra_income') {
        sumIncome += r.annualBudgetCents;
      }
    }
    $('wizCheckAnnual').textContent = formatCents(sumAnnual);
    $('wizCheckYtd').textContent = formatCents(sumYtd);
    if (sumIncome > 0) {
      $('wizCheckIncomeWrap').style.display = 'block';
      $('wizCheckIncome').textContent = formatCents(sumIncome);
    } else {
      $('wizCheckIncomeWrap').style.display = 'none';
    }
  }

  async function confirmWizardImport() {
    const targetYear = ($('wizYearInput').value || activeYear).trim();
    if (!targetYear || !/^\d{4}$/.test(targetYear)) {
      showToast('Enter a valid 4-digit target fiscal year.');
      return;
    }
    const mergeMode = $('wizMergeMode').checked;
    const dupAction = $('wizDuplicateAction').value || 'skip';
    const selected = wizParsedRows.filter((r) => r.include);
    if (selected.length === 0) {
      showToast('Select at least one row to import.');
      return;
    }

    const selectedCats = selected.filter((r) => r.kind === 'category');
    const selectedIncomes = selected.filter((r) => r.kind === 'income');
    const selectedExtras = selected.filter((r) => r.kind === 'extra_income');
    const selectedIras = selected.filter((r) => r.kind === 'ira');

    const yearObj = ensureYearObj(targetYear);

    const buildCatObj = (r) => {
      const builtSubs = (r.subItems || []).map((s) => ({
        id: uid('sub'),
        name: s.name,
        paymentMethod: normalizePaymentMethod(s.paymentMethod),
        frequency: normalizeFrequency(s.frequency),
        billMonth: normalizeBillMonth(s.billMonth),
        dueDay: normalizeDueDay(s.dueDay),
        monthlyActualsCents: { ...s.monthlyActualsCents }
      }));
      const catObj = {
        id: uid('cat'),
        name: r.name,
        group: r.group,
        annualBudgetCents: r.annualBudgetCents,
        paymentMethod: normalizePaymentMethod(r.paymentMethod),
        frequency: normalizeFrequency(r.frequency),
        billMonth: normalizeBillMonth(r.billMonth),
        dueDay: normalizeDueDay(r.dueDay),
        rollover: Boolean(r.rollover),
        monthlyActualsCents: { ...r.monthlyActualsCents },
        subItems: builtSubs,
        notes: { ...r.notes }
      };
      if (builtSubs.length > 0) syncCategoryFromSubItems(catObj);
      return catObj;
    };

    if (mergeMode) {
      let added = 0, updated = 0, skipped = 0;

      // 1. Merge Categories
      const existingCatByName = new Map();
      for (const cat of yearObj.categories) {
        existingCatByName.set((cat.name || '').trim().toLowerCase(), cat);
      }

      for (const r of selectedCats) {
        const key = r.name.trim().toLowerCase();
        const existing = existingCatByName.get(key);
        if (existing) {
          if (dupAction === 'update') {
            existing.group = r.group;
            existing.annualBudgetCents = r.annualBudgetCents;
            existing.rollover = Boolean(r.rollover);
            existing.notes = { ...(existing.notes || {}), ...r.notes };

            if (r.subItems && r.subItems.length > 0) {
              const existingSubs = getCategorySubItems(existing);
              const subByName = new Map(existingSubs.map((s) => [s.name.trim().toLowerCase(), s]));
              for (const impSub of r.subItems) {
                const sKey = impSub.name.trim().toLowerCase();
                const matchSub = subByName.get(sKey);
                if (matchSub) {
                  matchSub.monthlyActualsCents = { ...impSub.monthlyActualsCents };
                  if (impSub.paymentMethod) matchSub.paymentMethod = normalizePaymentMethod(impSub.paymentMethod);
                  if (impSub.frequency) matchSub.frequency = normalizeFrequency(impSub.frequency);
                  if (impSub.billMonth !== undefined) matchSub.billMonth = normalizeBillMonth(impSub.billMonth);
                  if (impSub.dueDay !== null && impSub.dueDay !== undefined) matchSub.dueDay = normalizeDueDay(impSub.dueDay);
                } else {
                  const newSub = {
                    id: uid('sub'),
                    name: impSub.name,
                    paymentMethod: normalizePaymentMethod(impSub.paymentMethod),
                    frequency: normalizeFrequency(impSub.frequency),
                    billMonth: normalizeBillMonth(impSub.billMonth),
                    dueDay: normalizeDueDay(impSub.dueDay),
                    monthlyActualsCents: { ...impSub.monthlyActualsCents }
                  };
                  existingSubs.push(newSub);
                  subByName.set(sKey, newSub);
                }
              }
              syncCategoryFromSubItems(existing);
            } else {
              existing.monthlyActualsCents = { ...r.monthlyActualsCents };
            }
            updated++;
          } else {
            skipped++;
          }
        } else {
          const newCat = buildCatObj(r);
          yearObj.categories.push(newCat);
          existingCatByName.set(key, newCat);
          added++;
        }
      }

      // 2. Merge Income Sources
      const existingIncByName = new Map(
        yearObj.incomeSources.map((i) => [(i.name || '').trim().toLowerCase(), i])
      );
      for (const r of selectedIncomes) {
        const key = r.name.trim().toLowerCase();
        const existing = existingIncByName.get(key);
        if (existing) {
          if (dupAction === 'update') {
            existing.annualAmountCents = r.annualBudgetCents;
            updated++;
          } else {
            skipped++;
          }
        } else {
          const newInc = { id: uid('inc'), name: r.name, annualAmountCents: r.annualBudgetCents };
          yearObj.incomeSources.push(newInc);
          existingIncByName.set(key, newInc);
          added++;
        }
      }

      // 3. Merge Additional Income
      const existingExtByName = new Map(
        yearObj.extraIncome.map((x) => [(x.name || '').trim().toLowerCase(), x])
      );
      for (const r of selectedExtras) {
        const key = r.name.trim().toLowerCase();
        const existing = existingExtByName.get(key);
        if (existing) {
          if (dupAction === 'update') {
            existing.amountCents = r.annualBudgetCents;
            existing.month = r.extraMonth || activeMonth;
            updated++;
          } else {
            skipped++;
          }
        } else {
          const newExt = {
            id: uid('ext'),
            name: r.name,
            amountCents: r.annualBudgetCents,
            month: r.extraMonth || activeMonth,
            note: 'Imported from spreadsheet'
          };
          yearObj.extraIncome.push(newExt);
          existingExtByName.set(key, newExt);
          added++;
        }
      }

      // 4. Merge IRA / Funding Sources
      const existingIraByName = new Map(
        yearObj.fundingSources.map((f) => [(f.name || '').trim().toLowerCase(), f])
      );
      for (const r of selectedIras) {
        const key = r.name.trim().toLowerCase();
        const existing = existingIraByName.get(key);
        if (existing) {
          if (dupAction === 'update') {
            existing.annualTargetCents = r.annualBudgetCents;
            updated++;
          } else {
            skipped++;
          }
        } else {
          const dists = createEmptyMonthMap();
          for (const mk of MONTHS) {
            const g = r.monthlyActualsCents[mk];
            if (g !== null && g !== undefined) {
              const w = Math.round(g * 0.15);
              dists[mk] = { grossCents: g, withheldCents: w, netCents: g - w };
            }
          }
          const newSrc = {
            id: uid('src'),
            name: r.name,
            type: 'ira_traditional',
            annualTargetCents: r.annualBudgetCents,
            defaultTaxWithholdingRate: 0.15,
            monthlyDistributions: dists
          };
          yearObj.fundingSources.push(newSrc);
          existingIraByName.set(key, newSrc);
          added++;
        }
      }

      const importedSheet = $('wizSheetSelect').value;
      if (importedSheet) wizImportedSheets.add(importedSheet);
      refreshWizardSheetOptions();

      activeYear = targetYear;
      const curYrStr = String(new Date().getFullYear());
      if (parseInt(targetYear, 10) < parseInt(curYrStr, 10)) {
        activeMonth = '12';
      }
      await persistState();
      renderAll();
      const parts = [`${added} added`];
      if (updated > 0) parts.push(`${updated} updated`);
      if (skipped > 0) parts.push(`${skipped} skipped`);
      const totalTabs = wizWorkbook && wizWorkbook.sheetNames ? wizWorkbook.sheetNames.length : 1;
      const multiStatus = $('wizMultiTabStatus');
      if (multiStatus) {
        multiStatus.style.display = 'block';
        multiStatus.innerHTML = `<strong>✓ Merged "${escapeHtml(importedSheet)}" into ${escapeHtml(targetYear)}</strong> (${parts.join(', ')}) — ${wizImportedSheets.size} of ${totalTabs} tab${totalTabs === 1 ? '' : 's'} imported. Select another tab in Stage 1 above to continue, or tap <strong>✓ Done / Clear Preview</strong> when finished.`;
      }
      showToast(`Merged into ${targetYear}: ${parts.join(', ')}`);
      return;
    }

    // Replace mode
    yearObj.categories = selectedCats.map(buildCatObj);
    if (selectedIncomes.length > 0) {
      yearObj.incomeSources = selectedIncomes.map((r) => ({
        id: uid('inc'),
        name: r.name,
        annualAmountCents: r.annualBudgetCents
      }));
    }
    if (selectedExtras.length > 0) {
      yearObj.extraIncome = selectedExtras.map((r) => ({
        id: uid('ext'),
        name: r.name,
        amountCents: r.annualBudgetCents,
        month: r.extraMonth || activeMonth,
        note: 'Imported from spreadsheet'
      }));
    }
    if (selectedIras.length > 0) {
      yearObj.fundingSources = selectedIras.map((r) => {
        const dists = createEmptyMonthMap();
        for (const mk of MONTHS) {
          const g = r.monthlyActualsCents[mk];
          if (g !== null && g !== undefined) {
            const w = Math.round(g * 0.15);
            dists[mk] = { grossCents: g, withheldCents: w, netCents: g - w };
          }
        }
        return {
          id: uid('src'),
          name: r.name,
          type: 'ira_traditional',
          annualTargetCents: r.annualBudgetCents,
          defaultTaxWithholdingRate: 0.15,
          monthlyDistributions: dists
        };
      });
    }

    const importedSheet = $('wizSheetSelect').value;
    if (importedSheet) wizImportedSheets.add(importedSheet);
    refreshWizardSheetOptions();

    activeYear = targetYear;
    const curYrStr = String(new Date().getFullYear());
    if (parseInt(targetYear, 10) < parseInt(curYrStr, 10)) {
      activeMonth = '12';
    } else {
      activeMonth = getCurrentMonthKey();
    }

    await persistState();
    renderAll();
    const summaryBits = [`${yearObj.categories.length} categories`];
    if (selectedIncomes.length > 0) summaryBits.push(`${selectedIncomes.length} income sources`);
    if (selectedExtras.length > 0) summaryBits.push(`${selectedExtras.length} extra income`);
    const totalTabs = wizWorkbook && wizWorkbook.sheetNames ? wizWorkbook.sheetNames.length : 1;
    const multiStatus = $('wizMultiTabStatus');
    if (multiStatus) {
      multiStatus.style.display = 'block';
      multiStatus.innerHTML = `<strong>✓ Imported "${escapeHtml(importedSheet)}" into ${escapeHtml(targetYear)}</strong> (${summaryBits.join(', ')}) — ${wizImportedSheets.size} of ${totalTabs} tab${totalTabs === 1 ? '' : 's'} imported. Select another tab in Stage 1 above to continue, or tap <strong>✓ Done / Clear Preview</strong> when finished.`;
    }
    showToast(`Imported ${summaryBits.join(', ')} into ${targetYear}`);
  }

  // ---- Generic Passphrase Modal ----
  function openPassphraseModal({
    title,
    desc,
    label1 = 'Passphrase',
    showSecond = false,
    label2 = 'New Passphrase',
    buttonText = 'Confirm',
    onConfirm
  }) {
    resetAllPasswordVisibility();
    pendingShareExport = null;
    if ($('passphraseModalForm')) $('passphraseModalForm').style.display = '';
    if ($('passShareReadyWrap')) $('passShareReadyWrap').style.display = 'none';
    $('passModalTitle').textContent = title;
    $('passModalDesc').textContent = desc;
    $('passLabel1').textContent = label1;
    $('passLabel2').textContent = label2;
    $('passField2Wrap').style.display = showSecond ? 'block' : 'none';
    $('btnConfirmPass').textContent = buttonText;
    $('passphraseInput').value = '';
    $('passphraseInput2').value = '';
    $('passErrorMsg').style.display = 'none';
    passModalCallback = onConfirm;
    $('modalPassphrase').classList.add('open');
    setTimeout(() => $('passphraseInput').focus(), 80);
  }

  let pendingShareExport = null;

  function closePassphraseModal() {
    pendingShareExport = null;
    if ($('passphraseModalForm')) $('passphraseModalForm').style.display = '';
    if ($('passShareReadyWrap')) $('passShareReadyWrap').style.display = 'none';
    resetAllPasswordVisibility();
    $('modalPassphrase').classList.remove('open');
    passModalCallback = null;
  }

  function triggerLocalDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  // ---- Allocated Budget [Year] Quick-Edit Modal ----
  function updateAllocatedBudgetSummaryTiles() {
    const yearObj = ensureYearObj(activeYear);
    const totals = getYearBudgetTotals(yearObj, activeMonth);
    let draftAllocCents = 0;
    for (const c of (yearObj.categories || [])) {
      if (isLoanCategory(c)) {
        draftAllocCents += (c.annualBudgetCents || 0);
      } else if (allocDraftCentsMap.has(c.id)) {
        draftAllocCents += allocDraftCentsMap.get(c.id);
      } else {
        draftAllocCents += (c.annualBudgetCents || 0);
      }
    }

    $('allocModalTitle').textContent = `💰 Allocated Budget ${activeYear}`;
    $('allocModalYearLabel').textContent = activeYear;
    $('allocAllocatedTotalVal').textContent = formatCents(draftAllocCents);
    $('allocAllocatedMonthlySub').textContent = `${formatCents(Math.round(draftAllocCents / 12))} / mo`;

    if (totals.hasIncomeBudget) {
      $('allocTotalBudgetLabel').textContent = `${activeYear} Income Budget`;
      $('allocTotalBudgetVal').textContent = formatCents(totals.totalIncomeBudgetCents);
      $('allocTotalBudgetSub').textContent = 'Base + Extra Income';
      const diff = totals.totalIncomeBudgetCents - draftAllocCents;
      const remEl = $('allocRemainingVal');
      remEl.textContent = formatCents(Math.abs(diff));
      remEl.className = `v num ${diff >= 0 ? 'text-good' : 'text-bad'}`;
      $('allocRemainingSub').textContent = diff >= 0 ? 'Unallocated buffer' : 'Over income budget';
    } else {
      const priorAlloc = totals.allocatedCatsCents;
      $('allocTotalBudgetLabel').textContent = 'Prior Allocations';
      $('allocTotalBudgetVal').textContent = formatCents(priorAlloc);
      $('allocTotalBudgetSub').textContent = 'Before edits';
      const delta = draftAllocCents - priorAlloc;
      const remEl = $('allocRemainingVal');
      remEl.textContent = formatCents(delta, true);
      remEl.className = `v num ${delta > 0 ? 'text-warn' : delta < 0 ? 'text-good' : ''}`;
      $('allocRemainingSub').textContent = 'Net change';
    }
  }

  function renderAllocatedBudgetModal() {
    const yearObj = ensureYearObj(activeYear);
    const cats = (yearObj.categories || []).filter((c) => !isLoanCategory(c));
    updateAllocatedBudgetSummaryTiles();

    const listEl = $('allocModalCatList');
    const findQ = ($('allocModalFindInput') ? $('allocModalFindInput').value : '').trim().toLowerCase();
    if ($('btnClearAllocFind')) $('btnClearAllocFind').style.display = findQ ? 'inline-flex' : 'none';

    const groups = new Map();
    for (const cat of cats) {
      const g = (allocDraftGroupMap.has(cat.id) ? allocDraftGroupMap.get(cat.id) : (cat.group || 'General')).trim() || 'General';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(cat);
    }
    for (const cg of allocDraftCustomGroups) {
      const clean = String(cg || '').trim();
      if (clean && !groups.has(clean)) groups.set(clean, []);
    }

    if (groups.size === 0) {
      listEl.innerHTML = `<div class="empty-state">No budget categories in ${escapeHtml(activeYear)} yet. Add a group above or tap <strong>+ Category</strong> on the main page.</div>`;
      return;
    }

    const allGroupNames = Array.from(groups.keys());
    let html = '';
    let renderedGroups = 0;

    for (const [groupName, groupCats] of groups.entries()) {
      const groupMatches = !findQ || groupName.toLowerCase().includes(findQ);
      const visibleCats = groupMatches
        ? groupCats
        : groupCats.filter((c) => (c.name || '').toLowerCase().includes(findQ));

      if (findQ && !groupMatches && visibleCats.length === 0) continue;
      renderedGroups++;

      html += `
        <div class="alloc-group-heading">
          <input type="text" class="alloc-group-name-input" data-alloc-group-orig="${escapeHtml(groupName)}" value="${escapeHtml(groupName)}" aria-label="Edit group name ${escapeHtml(groupName)}" title="Tap to rename this group">
          <span class="alloc-group-count num">(${groupCats.length})</span>
        </div>`;

      if (groupCats.length === 0) {
        html += `
          <div class="alloc-empty-group-note">
            <span>No categories assigned yet — move a category here using its Group menu.</span>
            <button type="button" class="btn btn-outline btn-sm" data-alloc-remove-group="${escapeHtml(groupName)}" title="Remove empty group">🗑 Remove</button>
          </div>`;
        continue;
      }

      for (const cat of visibleCats) {
        const curCents = allocDraftCentsMap.has(cat.id) ? allocDraftCentsMap.get(cat.id) : (cat.annualBudgetCents || 0);
        const moCents = Math.round(curCents / 12);
        const valStr = (curCents / 100).toFixed(2);
        const curGrp = (allocDraftGroupMap.has(cat.id) ? allocDraftGroupMap.get(cat.id) : (cat.group || 'General')).trim() || 'General';
        const grpOptsHtml = allGroupNames
          .map((gn) => `<option value="${escapeHtml(gn)}"${gn === curGrp ? ' selected' : ''}>${escapeHtml(gn)}</option>`)
          .join('');

        html += `
          <div class="analysis-cat-card" data-alloc-row="${cat.id}">
            <div class="analysis-cat-top">
              <div>
                <div class="analysis-cat-title">
                  <span>${escapeHtml(cat.name)}</span>
                  ${cat.rollover ? '<span class="badge-mini">Rollover</span>' : ''}
                </div>
                <div class="analysis-cat-stats num" data-alloc-mo-sub="${cat.id}">Monthly target: ${formatCents(moCents)} / mo</div>
              </div>
              <div class="alloc-step-group">
                <button type="button" class="alloc-step-btn is-minus num" data-alloc-step="-5000" data-alloc-cat="${cat.id}">−$50</button>
                <button type="button" class="alloc-step-btn is-minus num" data-alloc-step="-1000" data-alloc-cat="${cat.id}">−$10</button>
                <button type="button" class="alloc-step-btn is-plus num" data-alloc-step="1000" data-alloc-cat="${cat.id}">+$10</button>
                <button type="button" class="alloc-step-btn is-plus num" data-alloc-step="5000" data-alloc-cat="${cat.id}">+$50</button>
              </div>
            </div>
            <div class="analysis-cat-edit-row" style="flex-wrap:wrap; gap:8px;">
              <div style="display:flex; align-items:center; gap:6px;">
                <span style="font-size:12px; font-weight:700; color:var(--text-muted);">Group:</span>
                <select class="alloc-cat-group-select" data-alloc-cat-group="${cat.id}" aria-label="${escapeHtml(cat.name)} group">${grpOptsHtml}</select>
              </div>
              <div style="display:flex; align-items:center; gap:6px; margin-left:auto;">
                <span style="font-size:12px; font-weight:700; color:var(--text-muted);">Annual:</span>
                <div class="analysis-amt-wrap">
                  <span class="entry-prefix">$</span>
                  <input type="text" class="num" inputmode="decimal" data-alloc-input="${cat.id}" value="${escapeHtml(valStr)}" aria-label="${escapeHtml(cat.name)} annual allocation">
                </div>
              </div>
            </div>
          </div>`;
      }
    }

    if (renderedGroups === 0) {
      html = `<div class="empty-state" style="padding:16px;">No categories or groups match "<strong>${escapeHtml(findQ)}</strong>".</div>`;
    }
    listEl.innerHTML = html;
  }

  function openAllocatedBudgetModal() {
    const yearObj = ensureYearObj(activeYear);
    allocDraftCentsMap = new Map();
    allocDraftGroupMap = new Map();
    allocDraftCustomGroups = Array.isArray(yearObj.customGroups)
      ? Array.from(new Set(yearObj.customGroups.map((g) => String(g || '').trim()).filter(Boolean)))
      : [];
    for (const cat of (yearObj.categories || [])) {
      if (!isLoanCategory(cat)) {
        allocDraftCentsMap.set(cat.id, cat.annualBudgetCents || 0);
        allocDraftGroupMap.set(cat.id, (cat.group || 'General').trim() || 'General');
      }
    }
    if ($('allocModalFindInput')) $('allocModalFindInput').value = '';
    if ($('btnClearAllocFind')) $('btnClearAllocFind').style.display = 'none';
    if ($('allocAddGroupInput')) $('allocAddGroupInput').value = '';
    renderAllocatedBudgetModal();
    $('modalAllocatedBudget').classList.add('open');
  }


  let lastMainView = 'view-budget';

  function switchView(viewId) {
    const wasSettingsOpen = $('view-settings') && $('view-settings').classList.contains('active');
    if (wasSettingsOpen && viewId !== 'view-settings') {
      resetImportWizardUI();
    }
    document.querySelectorAll('.view-section').forEach((s) => s.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.remove('active'));
    const target = $(viewId);
    if (target) target.classList.add('active');

    const settingsBtn = $('btnOpenSettings');
    if (viewId === 'view-settings') {
      if (settingsBtn) settingsBtn.classList.add('active');
      renderIncomePanels();
      renderDiagnosticsPanel();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      lastMainView = viewId;
      if (settingsBtn) settingsBtn.classList.remove('active');
      const navTargetId = viewId === 'view-categories' ? 'view-budget' : viewId;
      const navBtn = document.querySelector(`.nav-item[data-view="${navTargetId}"]`);
      if (navBtn) navBtn.classList.add('active');
    }
    if (viewId === 'view-reserve') renderReserveBucketView();
    if (viewId === 'view-loans') renderLoansView();
    if (viewId === 'view-charts') renderChartsView();
    if (viewId === 'view-ira') renderIraView();
  }

  function renderAll() {
    if (!state) return;
    renderYearAndMonthSelectors();
    renderIncomePanels();
    renderBudgetView();
    renderReserveBucketView();
    renderLoansView();
    renderIraView();
    if ($('view-charts').classList.contains('active')) renderChartsView();
    if ($('view-settings') && $('view-settings').classList.contains('active')) renderDiagnosticsPanel();
    updateSecurityUI();
  }

  // ---- Event Wiring ----
  // ---- v91: Floating Top-Right Stacked Up/Down Scroll Jump Controls ----
  let scrollJumpRaf = null;
  function getActiveScrollTarget() {
    const openBackdrops = Array.from(document.querySelectorAll('.modal-backdrop.open'));
    if (openBackdrops.length > 0) {
      const topBackdrop = openBackdrops[openBackdrops.length - 1];
      const card = topBackdrop.querySelector('.modal-card');
      if (card) {
        return {
          type: 'element',
          el: card,
          scrollable: card.scrollHeight > card.clientHeight + 80
        };
      }
    }
    const docEl = document.documentElement;
    return {
      type: 'window',
      el: window,
      scrollable: docEl.scrollHeight > window.innerHeight + 140
    };
  }

  function updateFloatingScrollJumpVisibility() {
    const wrap = $('floatingScrollJump');
    if (!wrap) return;
    const gate = $('authGate');
    if (gate && gate.style.display !== 'none' && getComputedStyle(gate).display !== 'none') {
      wrap.style.display = 'none';
      return;
    }
    const target = getActiveScrollTarget();
    wrap.style.display = target.scrollable ? 'flex' : 'none';
  }

  function scheduleScrollJumpCheck() {
    if (scrollJumpRaf) cancelAnimationFrame(scrollJumpRaf);
    scrollJumpRaf = requestAnimationFrame(() => {
      scrollJumpRaf = null;
      updateFloatingScrollJumpVisibility();
    });
  }

  function bindEvents() {
    if ($('btnSaveCarryoverOverride')) {
      $('btnSaveCarryoverOverride').addEventListener('click', () => {
        const yearObj = ensureYearObj(activeYear);
        const raw = ($('resCarryoverOverrideInput').value || '').trim();
        if (!raw) {
          yearObj.priorCarryoverOverrideCents = null;
          persistState();
          renderAll();
          showToast('Carryover reset to auto');
          return;
        }
        const parsed = parseMathExpressionToCents(raw);
        if (parsed.error || parsed.cents === null || parsed.cents < 0) {
          showToast(parsed.error || 'Enter a non-negative dollar amount or leave blank for auto.');
          return;
        }
        yearObj.priorCarryoverOverrideCents = Math.round(parsed.cents);
        persistState();
        renderAll();
        showToast(`Carryover override saved: ${formatCents(yearObj.priorCarryoverOverrideCents)}`);
      });
    }
    if ($('btnResetCarryoverOverride')) {
      $('btnResetCarryoverOverride').addEventListener('click', () => {
        const yearObj = ensureYearObj(activeYear);
        yearObj.priorCarryoverOverrideCents = null;
        persistState();
        renderAll();
        showToast('Carryover reset to auto');
      });
    }
    if ($('passphraseModalForm')) {
      $('passphraseModalForm').addEventListener('submit', (e) => {
        e.preventDefault();
        if (typeof $('btnConfirmPass')?.click === 'function') $('btnConfirmPass').click();
      });
    }
    if ($('btnPassShareNow')) {
      $('btnPassShareNow').addEventListener('click', () => {
        if (!pendingShareExport) return;
        const p = pendingShareExport;
        closePassphraseModal();
        shareOrDownloadFile(p.blob, p.fileName, p.mimeType, p.shareTitle, p.fallbackToast, { shareAsTxtName: p.shareAsTxtName || '' });
      });
    }
    if ($('btnPassDownloadFallback')) {
      $('btnPassDownloadFallback').addEventListener('click', async () => {
        if (!pendingShareExport) return;
        const p = pendingShareExport;
        closePassphraseModal();
        const pickerRes = await saveWithNativePickerIfSupported(p.blob, p.fileName, false);
        if (pickerRes === 'saved' || pickerRes === 'canceled') return;
        triggerLocalDownload(p.blob, p.fileName);
        showToast(p.fallbackToast || `${p.fileName} saved to your Downloads folder`);
      });
    }

    // ---- v96: Auto-Pay Funded By (Bank / Credit Card / HSA) ----
    function syncCatAutoFundedByUI() {
      const pmSel = $('catPayMethodInput');
      const wrap = $('catAutoFundedByWrap');
      const srcSel = $('catAutoFundedByInput');
      const cardWrap = $('catAutoFundedCardWrap');
      const bpWrap = $('catBillPayerWrap');
      if (!pmSel || !wrap) return;
      const isAuto = normalizePaymentMethod(pmSel.value) === 'auto';
      wrap.style.display = 'grid';
      if (cardWrap && srcSel) {
        cardWrap.style.display = (normalizeAutoFundedBy(srcSel.value) === 'card') ? 'block' : 'none';
      }
      if (bpWrap) {
        bpWrap.style.display = isAuto ? 'none' : 'block';
      }
    }
    if ($('catPayMethodInput')) {
      $('catPayMethodInput').addEventListener('change', syncCatAutoFundedByUI);
    }
    if ($('catAutoFundedByInput')) {
      $('catAutoFundedByInput').addEventListener('change', () => {
        if ($('catAutoFundedCardInput') && !$('catAutoFundedCardInput').options.length) {
          $('catAutoFundedCardInput').innerHTML = buildCreditCardOptionsHtml('');
        }
        syncCatAutoFundedByUI();
      });
    }
    if ($('catAutoFundedCardInput')) {
      $('catAutoFundedCardInput').addEventListener('change', () => {
        resolveCardSelectChange($('catAutoFundedCardInput'), '');
      });
    }
    if ($('subItemsListContainer')) {
      $('subItemsListContainer').addEventListener('toggle', (e) => {
        const det = e.target;
        if (det && det.matches && det.matches('details[data-sub-summary-id]')) {
          const sid = det.dataset.subSummaryId;
          if (det.open) expandedSubItemSummaries.add(sid);
          else expandedSubItemSummaries.delete(sid);
        }
      }, true);

      $('subItemsListContainer').addEventListener('change', async (e) => {
        const fundedSel = e.target.closest('[data-sub-funded-by]');
        if (fundedSel) {
          const catId = $('subItemsCatId') ? $('subItemsCatId').value : '';
          const cat = ensureYearObj(activeYear).categories.find((c) => c.id === catId);
          const sub = cat ? getCategorySubItems(cat).find((s) => s.id === fundedSel.dataset.subFundedBy) : null;
          if (!sub) return;
          expandedSubItemSummaries.add(sub.id);
          sub.autoFundedBy = normalizeAutoFundedBy(fundedSel.value);
          if (sub.autoFundedBy !== 'card') sub.autoFundedCard = '';
          syncAutoPostedEntryFunding(sub, true, cat, activeMonth);
          processScheduledAutoPays(activeYear);
          syncCategoryFromSubItems(cat);
          await persistState();
          renderSubItemsModal(cat);
          renderBudgetView();
          if ($('modalCreditCardSummary') && $('modalCreditCardSummary').classList.contains('open')) {
            renderCreditCardSummaryModal();
          }
          showToast(`${sub.name}: Funded by ${formatAutoFundedByLabel(sub)}`);
          return;
        }
        const bpChk = e.target.closest('[data-sub-bill-payer]');
        if (bpChk) {
          const catId = $('subItemsCatId') ? $('subItemsCatId').value : '';
          const cat = ensureYearObj(activeYear).categories.find((c) => c.id === catId);
          const sub = cat ? getCategorySubItems(cat).find((s) => s.id === bpChk.dataset.subBillPayer) : null;
          if (!sub) return;
          expandedSubItemSummaries.add(sub.id);
          sub.billPayer = Boolean(bpChk.checked);
          await persistState();
          renderSubItemsModal(cat);
          renderBudgetView();
          showToast(sub.billPayer ? `${sub.name}: Credit Union Bill Payer enabled` : `${sub.name}: Bill Payer disabled`);
          return;
        }
        const cardSel = e.target.closest('[data-sub-funded-card]');
        if (cardSel) {
          const catId = $('subItemsCatId') ? $('subItemsCatId').value : '';
          const cat = ensureYearObj(activeYear).categories.find((c) => c.id === catId);
          const sub = cat ? getCategorySubItems(cat).find((s) => s.id === cardSel.dataset.subFundedCard) : null;
          if (!sub) return;
          expandedSubItemSummaries.add(sub.id);
          sub.autoFundedCard = resolveCardSelectChange(cardSel, sub.autoFundedCard || '');
          syncAutoPostedEntryFunding(sub, true, cat, activeMonth);
          processScheduledAutoPays(activeYear);
          syncCategoryFromSubItems(cat);
          await persistState();
          renderSubItemsModal(cat);
          renderBudgetView();
          if ($('modalCreditCardSummary') && $('modalCreditCardSummary').classList.contains('open')) {
            renderCreditCardSummaryModal();
          }
          showToast(sub.autoFundedCard ? `${sub.name}: Card set to ${sub.autoFundedCard}` : `${sub.name}: Card cleared`);
        }
      });

      $('subItemsListContainer').addEventListener('click', async (e) => {
        const bpBtn = e.target.closest('[data-toggle-sub-bp]');
        if (!bpBtn) return;
        const catId = $('subItemsCatId') ? $('subItemsCatId').value : '';
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === catId);
        const sub = cat ? getCategorySubItems(cat).find((s) => s.id === bpBtn.dataset.toggleSubBp) : null;
        if (!sub) return;
        const nextVal = !isBillPayerScheduledForMonth(sub, activeMonth);
        setBillPayerScheduledForMonth(sub, activeMonth, nextVal);
        await persistState();
        renderSubItemsModal(cat);
        renderBudgetView();
        showToast(nextVal ? `${sub.name}: Marked set in Bill Payer` : `${sub.name}: Unchecked Bill Payer`);
      });
    }
    if ($('newSubItemAutoFundedBy')) {
      $('newSubItemAutoFundedBy').addEventListener('change', () => {
        if ($('newSubItemAutoFundedCard') && !$('newSubItemAutoFundedCard').options.length) {
          $('newSubItemAutoFundedCard').innerHTML = buildCreditCardOptionsHtml('');
        }
        syncNewSubItemAutoDueUI();
      });
    }
    if ($('newSubItemAutoFundedCard')) {
      $('newSubItemAutoFundedCard').addEventListener('change', () => {
        resolveCardSelectChange($('newSubItemAutoFundedCard'), '');
      });
    }
    if ($('categoryListContainer')) {
      $('categoryListContainer').addEventListener('change', (e) => {
        const inlFundedSel = e.target.closest('[data-inl-sub-funded-by]');
        if (inlFundedSel) {
          const editor = inlFundedSel.closest('[data-inline-editor="sub"]');
          if (!editor) return;
          const cardSel = editor.querySelector('[data-inl-sub-funded-card]');
          if (cardSel) {
            cardSel.style.display = normalizeAutoFundedBy(inlFundedSel.value) === 'card' ? 'block' : 'none';
          }
          return;
        }
        const inlCardSel = e.target.closest('[data-inl-sub-funded-card]');
        if (inlCardSel) {
          resolveCardSelectChange(inlCardSel, '');
        }
      });
    }
    if ($('itemAutoFundedBySelect')) {
      $('itemAutoFundedBySelect').addEventListener('change', async () => {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('entriesCatId').value);
        if (!cat) return;
        cat.autoFundedBy = normalizeAutoFundedBy($('itemAutoFundedBySelect').value);
        if (cat.autoFundedBy !== 'card') cat.autoFundedCard = '';
        if ($('itemAutoFundedCardInput')) {
          $('itemAutoFundedCardInput').innerHTML = buildCreditCardOptionsHtml(cat.autoFundedCard || '');
          $('itemAutoFundedCardInput').value = cat.autoFundedCard || '';
          $('itemAutoFundedCardInput').style.display = cat.autoFundedBy === 'card' ? 'block' : 'none';
        }
        syncAutoPostedEntryFunding(cat, false, null, activeMonth);
        processScheduledAutoPays(activeYear);
        await persistState();
        renderEntriesModal(cat);
        renderBudgetView();
      });
    }
    if ($('itemBillPayerInput')) {
      $('itemBillPayerInput').addEventListener('change', async () => {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('entriesCatId').value);
        if (!cat) return;
        cat.billPayer = Boolean($('itemBillPayerInput').checked);
        await persistState();
        renderEntriesModal(cat);
        renderBudgetView();
        showToast(cat.billPayer ? `${cat.name}: Credit Union Bill Payer enabled` : `${cat.name}: Bill Payer disabled`);
      });
    }
    if ($('btnToggleItemBillPayerScheduled')) {
      $('btnToggleItemBillPayerScheduled').addEventListener('click', async () => {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('entriesCatId').value);
        if (!cat) return;
        const nextVal = !isBillPayerScheduledForMonth(cat, activeMonth);
        setBillPayerScheduledForMonth(cat, activeMonth, nextVal);
        await persistState();
        renderEntriesModal(cat);
        renderBudgetView();
        showToast(nextVal ? `${cat.name}: Marked set in Bill Payer` : `${cat.name}: Unchecked Bill Payer`);
      });
    }
    if ($('itemAutoFundedCardInput')) {
      $('itemAutoFundedCardInput').addEventListener('change', async () => {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('entriesCatId').value);
        if (!cat) return;
        cat.autoFundedCard = resolveCardSelectChange($('itemAutoFundedCardInput'), cat.autoFundedCard || '');
        syncAutoPostedEntryFunding(cat, false, null, activeMonth);
        processScheduledAutoPays(activeYear);
        await persistState();
        renderEntriesModal(cat);
        renderBudgetView();
      });
    }

    // ---- v94: Sort, Live Find across 10 lists/menus, Inline Group Management & Most Spent ----
    if ($('selectCategorySort')) {
      $('selectCategorySort').addEventListener('change', async (e) => {
        state.categorySortMode = e.target.value || 'group_default';
        await persistState();
        renderBudgetView();
        renderCategoryJumpDropdown();
      });
    }

    // 1. All Categories Page Find + Enter jump
    if ($('catPageFindInput')) {
      $('catPageFindInput').addEventListener('input', () => {
        renderBudgetView();
      });
      $('catPageFindInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          const firstCard = document.querySelector('#categorySummaryGrid [data-open-cat-detail]');
          if (firstCard) {
            e.preventDefault();
            firstCard.click();
          }
        }
      });
    }
    if ($('btnClearCatPageFind')) {
      $('btnClearCatPageFind').addEventListener('click', () => {
        if ($('catPageFindInput')) $('catPageFindInput').value = '';
        renderBudgetView();
      });
    }

    // 2 & 3. Pinned Dropdown Find for Categories Jump Menu & Sub-Items Jump Menu
    document.addEventListener('input', (e) => {
      const inp = e.target.closest('[data-dropdown-find]');
      if (!inp) return;
      const ddId = inp.dataset.dropdownFind;
      const dd = $(ddId);
      if (!dd) return;
      const q = (inp.value || '').trim().toLowerCase();
      const items = dd.querySelectorAll('.cat-jump-item:not(.is-all)');
      items.forEach((btn) => {
        const hay = btn.dataset.jumpSearch || (btn.textContent || '').toLowerCase();
        btn.style.display = (!q || hay.includes(q)) ? '' : 'none';
      });
      // Hide empty group headers
      const children = Array.from(dd.children);
      let currentLbl = null;
      let groupHasVisible = false;
      for (const el of children) {
        if (el.hasAttribute('data-jump-group-lbl')) {
          if (currentLbl) currentLbl.style.display = groupHasVisible ? '' : 'none';
          currentLbl = el;
          groupHasVisible = false;
        } else if (el.classList.contains('cat-jump-item') && !el.classList.contains('is-all')) {
          if (el.style.display !== 'none') groupHasVisible = true;
        }
      }
      if (currentLbl) currentLbl.style.display = groupHasVisible ? '' : 'none';
    });

    document.addEventListener('keydown', (e) => {
      const inp = e.target.closest('[data-dropdown-find]');
      if (!inp || e.key !== 'Enter') return;
      const dd = $(inp.dataset.dropdownFind);
      if (!dd) return;
      const firstVisible = Array.from(dd.querySelectorAll('.cat-jump-item:not(.is-all)')).find((b) => b.style.display !== 'none');
      if (firstVisible) {
        e.preventDefault();
        firstVisible.click();
      }
    });

    // 4. Allocated Budget: Find, + Add Group, Inline Group Rename, Remove Empty Group, Category Group Dropdown
    if ($('allocModalFindInput')) {
      $('allocModalFindInput').addEventListener('input', () => renderAllocatedBudgetModal());
    }
    if ($('btnClearAllocFind')) {
      $('btnClearAllocFind').addEventListener('click', () => {
        if ($('allocModalFindInput')) $('allocModalFindInput').value = '';
        renderAllocatedBudgetModal();
      });
    }
    const handleAddAllocGroup = () => {
      const inp = $('allocAddGroupInput');
      const name = (inp ? inp.value : '').trim();
      if (!name) {
        showToast('Enter a group name first.');
        return;
      }
      const lower = name.toLowerCase();
      const existsInCustom = allocDraftCustomGroups.some((g) => g.toLowerCase() === lower);
      const existsInCats = Array.from(allocDraftGroupMap.values()).some((g) => g.toLowerCase() === lower);
      if (existsInCustom || existsInCats) {
        showToast(`Group "${name}" already exists.`);
        return;
      }
      allocDraftCustomGroups.push(name);
      if (inp) inp.value = '';
      renderAllocatedBudgetModal();
      showToast(`Added group "${name}"`);
    };
    if ($('btnAllocAddGroup')) $('btnAllocAddGroup').addEventListener('click', handleAddAllocGroup);
    if ($('allocAddGroupInput')) {
      $('allocAddGroupInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleAddAllocGroup();
        }
      });
    }
    if ($('allocModalCatList')) {
      $('allocModalCatList').addEventListener('change', (e) => {
        const grpInp = e.target.closest('[data-alloc-group-orig]');
        if (grpInp) {
          const oldName = grpInp.dataset.allocGroupOrig;
          const newName = (grpInp.value || '').trim();
          if (!newName) {
            grpInp.value = oldName;
            showToast('Group name cannot be empty.');
            return;
          }
          if (newName === oldName) return;
          for (const [cid, gval] of allocDraftGroupMap.entries()) {
            if (gval === oldName) allocDraftGroupMap.set(cid, newName);
          }
          allocDraftCustomGroups = allocDraftCustomGroups.map((g) => (g === oldName ? newName : g));
          allocDraftCustomGroups = Array.from(new Set(allocDraftCustomGroups));
          renderAllocatedBudgetModal();
          showToast(`Renamed "${oldName}" → "${newName}"`);
          return;
        }
        const catGrpSel = e.target.closest('[data-alloc-cat-group]');
        if (catGrpSel) {
          const cid = catGrpSel.dataset.allocCatGroup;
          const nextGrp = (catGrpSel.value || '').trim() || 'General';
          allocDraftGroupMap.set(cid, nextGrp);
          renderAllocatedBudgetModal();
        }
      });
      $('allocModalCatList').addEventListener('click', (e) => {
        const rmBtn = e.target.closest('[data-alloc-remove-group]');
        if (rmBtn) {
          const gName = rmBtn.dataset.allocRemoveGroup;
          allocDraftCustomGroups = allocDraftCustomGroups.filter((g) => g !== gName);
          renderAllocatedBudgetModal();
          showToast(`Removed empty group "${gName}"`);
        }
      });
    }

    // 5. Receipt Target Picker Find + Enter jump
    if ($('rtpFindInput')) {
      $('rtpFindInput').addEventListener('input', () => {
        if (rtpContext && rtpContext.activeCatId) {
          renderRtpSubItemsStep(rtpContext.activeCatId);
        } else {
          renderRtpCategoriesStep();
        }
      });
      $('rtpFindInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          const firstChoice = document.querySelector('#rtpBody button, #rtpBody label');
          if (firstChoice) {
            e.preventDefault();
            firstChoice.click();
          }
        }
      });
    }
    if ($('btnClearRtpFind')) {
      $('btnClearRtpFind').addEventListener('click', () => {
        if ($('rtpFindInput')) $('rtpFindInput').value = '';
        if (rtpContext && rtpContext.activeCatId) {
          renderRtpSubItemsStep(rtpContext.activeCatId);
        } else {
          renderRtpCategoriesStep();
        }
      });
    }

    // 6. Credit Card Summary Find
    if ($('ccSummaryFindInput')) {
      $('ccSummaryFindInput').addEventListener('input', () => renderCreditCardSummaryModal());
    }
    if ($('btnClearCcFind')) {
      $('btnClearCcFind').addEventListener('click', () => {
        if ($('ccSummaryFindInput')) $('ccSummaryFindInput').value = '';
        renderCreditCardSummaryModal();
      });
    }

    // 7. Prior-Year Analysis Find
    if ($('analysisFindInput')) {
      $('analysisFindInput').addEventListener('input', () => renderYearAnalysisModal());
    }
    if ($('btnClearAnalysisFind')) {
      $('btnClearAnalysisFind').addEventListener('click', () => {
        if ($('analysisFindInput')) $('analysisFindInput').value = '';
        renderYearAnalysisModal();
      });
    }

    // 8. Year-vs-Year Comparison Find
    if ($('compareFindInput')) {
      $('compareFindInput').addEventListener('input', () => renderYearCompareModal());
    }
    if ($('btnClearCompareFind')) {
      $('btnClearCompareFind').addEventListener('click', () => {
        if ($('compareFindInput')) $('compareFindInput').value = '';
        renderYearCompareModal();
      });
    }

    // 9. Prior-Year Reserve Categories Find
    if ($('reserveModalFindInput')) {
      $('reserveModalFindInput').addEventListener('input', () => renderReserveBucketView());
    }
    if ($('btnClearReserveFind')) {
      $('btnClearReserveFind').addEventListener('click', () => {
        if ($('reserveModalFindInput')) $('reserveModalFindInput').value = '';
        renderReserveBucketView();
      });
    }

    // 10. User's Guide Find
    if ($('helpGuideFindInput')) {
      $('helpGuideFindInput').addEventListener('input', filterHelpGuideSections);
    }
    if ($('btnClearHelpFind')) {
      $('btnClearHelpFind').addEventListener('click', () => {
        if ($('helpGuideFindInput')) $('helpGuideFindInput').value = '';
        filterHelpGuideSections();
      });
    }

    // Most Spent Shelf (Main Budget Page) Scope Toggle & Tap-to-Jump
    if ($('btnMostSpentYear')) {
      $('btnMostSpentYear').addEventListener('click', () => {
        mainMostSpentScope = 'year';
        renderMainMostSpentShelf(ensureYearObj(activeYear));
      });
    }
    if ($('btnMostSpentMonth')) {
      $('btnMostSpentMonth').addEventListener('click', () => {
        mainMostSpentScope = 'month';
        renderMainMostSpentShelf(ensureYearObj(activeYear));
      });
    }
    if ($('mainMostSpentList')) {
      $('mainMostSpentList').addEventListener('click', (e) => {
        const row = e.target.closest('[data-most-spent-cat-id]');
        if (!row) return;
        selectedCategoryDetailId = row.dataset.mostSpentCatId;
        activeInlinePill = null;
        openReceiptsMenuCatId = null;
        switchView('view-categories');
        renderBudgetView();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    if ($('btnSaveOverviewThreshold')) {
      $('btnSaveOverviewThreshold').addEventListener('click', () => {
        const raw = ($('settingsOverviewThresholdInput')?.value || '').trim();
        if (!raw) {
          state.overviewAlertThresholdCents = 10000;
          persistState();
          renderAll();
          showToast('Overview alert threshold reset to $100');
          return;
        }
        const parsed = parseMathExpressionToCents(raw);
        if (parsed.error || parsed.cents === null || parsed.cents < 0) {
          showToast(parsed.error || 'Enter a non-negative dollar amount (e.g., 100 or 0).');
          return;
        }
        state.overviewAlertThresholdCents = Math.round(parsed.cents);
        persistState();
        renderAll();
        showToast(`Overview alert threshold saved: ${formatWholeDollars(state.overviewAlertThresholdCents)}`);
      });
    }
    if ($('btnJumpScrollTop')) {
      $('btnJumpScrollTop').addEventListener('click', () => {
        const target = getActiveScrollTarget();
        if (target.type === 'element' && target.el) {
          target.el.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    }
    if ($('btnJumpScrollBottom')) {
      $('btnJumpScrollBottom').addEventListener('click', () => {
        const target = getActiveScrollTarget();
        if (target.type === 'element' && target.el) {
          target.el.scrollTo({ top: target.el.scrollHeight, behavior: 'smooth' });
        } else {
          window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
        }
      });
    }
    window.addEventListener('resize', scheduleScrollJumpCheck);
    window.addEventListener('scroll', scheduleScrollJumpCheck, { passive: true });
    document.addEventListener('click', () => {
      setTimeout(updateFloatingScrollJumpVisibility, 60);
    }, true);
    if (typeof MutationObserver === 'function') {
      const modalObs = new MutationObserver(() => {
        scheduleScrollJumpCheck();
      });
      modalObs.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class', 'style', 'open'] });
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        runResumeUpdateCheck();
      }
    });

    document.addEventListener('click', (e) => {
      const hdr = e.target.closest('[data-toggle-res-panel]');
      if (!hdr) return;
      const panelKey = hdr.dataset.toggleResPanel;
      const bodyId = `resPanelBody${panelKey.charAt(0).toUpperCase()}${panelKey.slice(1)}`;
      const bodyEl = $(bodyId);
      if (!bodyEl) return;
      const isOpen = hdr.getAttribute('aria-expanded') === 'true';
      hdr.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
      bodyEl.style.display = isOpen ? 'none' : '';
    });

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-toggle-details]');
      if (!btn) return;
      const listId = btn.dataset.toggleDetails;
      if (!listId) return;
      if (expandedDetailsLists.has(listId)) {
        expandedDetailsLists.delete(listId);
      } else {
        expandedDetailsLists.add(listId);
      }
      const listEl = $(listId);
      const isOpen = expandedDetailsLists.has(listId);
      if (listEl) listEl.style.display = isOpen ? '' : 'none';
      const curTxt = btn.textContent || '';
      const m = curTxt.match(/\((\d+)\)/);
      const countLbl = m ? ` (${m[1]})` : '';
      btn.textContent = isOpen ? `Hide Details${countLbl}` : `Details${countLbl}`;
      btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    ['click', 'keydown', 'touchstart'].forEach((ev) =>
      document.addEventListener(ev, resetInactivityTimer, { passive: true })
    );

    // ---- Password Seeing-Eye Toggle (delegated for all password fields) ----
    document.addEventListener('click', (e) => {
      const eyeBtn = e.target.closest('[data-toggle-pass]');
      if (eyeBtn) {
        e.preventDefault();
        togglePasswordVisibility(eyeBtn);
      }
    });

    // ---- Delegated Edit / Delete for Income Sources & Extra Income (Settings + Quick Modal) ----
    document.addEventListener('click', async (e) => {
      const editInc = e.target.closest('[data-edit-inc]');
      if (editInc) {
        openIncomeSourceModal(editInc.dataset.editInc);
        return;
      }

      const delInc = e.target.closest('[data-del-inc]');
      if (delInc) {
        const yearObj = ensureYearObj(activeYear);
        const inc = yearObj.incomeSources.find((i) => i.id === delInc.dataset.delInc);
        if (!inc) return;
        if (!confirm(`Remove "${inc.name}" (${formatCents(inc.annualAmountCents)}/yr) from ${activeYear}?`)) return;
        yearObj.incomeSources = yearObj.incomeSources.filter((i) => i.id !== inc.id);
        await persistState();
        renderAll();
        showToast(`Removed "${inc.name}"`);
        return;
      }

      const editExt = e.target.closest('[data-edit-ext]');
      if (editExt) {
        openExtraIncomeModal(editExt.dataset.editExt);
        return;
      }

      const delExt = e.target.closest('[data-del-ext]');
      if (delExt) {
        const yearObj = ensureYearObj(activeYear);
        const ext = yearObj.extraIncome.find((x) => x.id === delExt.dataset.delExt);
        if (!ext) return;
        if (!confirm(`Remove additional income "${ext.name}" (+${formatCents(ext.amountCents)}) from ${activeYear}?`)) return;
        yearObj.extraIncome = yearObj.extraIncome.filter((x) => x.id !== ext.id);
        await persistState();
        renderAll();
        showToast(`Removed "${ext.name}"`);
      }
    });

    // ---- Income & Additional Income Buttons & Modals ----
    $('btnManageIncomeQuick').addEventListener('click', () => {
      renderIncomePanels();
      $('modalIncomeManager').classList.add('open');
    });
    $('btnCloseIncomeManager').addEventListener('click', () => {
      $('modalIncomeManager').classList.remove('open');
    });
    $('btnQuickAddExtraIncome').addEventListener('click', () => openExtraIncomeModal(''));
    $('btnAddIncomeSourceModal').addEventListener('click', () => openIncomeSourceModal(''));
    $('btnAddExtraIncomeModal').addEventListener('click', () => openExtraIncomeModal(''));

    $('btnCloseIncomeSource').addEventListener('click', () => {
      $('modalIncomeSource').classList.remove('open');
    });
    $('btnSaveIncomeSource').addEventListener('click', async () => {
      const name = $('incNameInput').value.trim();
      const parsed = parseMathExpressionToCents($('incAmountInput').value);
      if (!name || parsed.error || parsed.cents === null || parsed.cents < 0) {
        showToast(parsed.error || 'Enter an income source name and valid annual amount.');
        return;
      }
      const yearObj = ensureYearObj(activeYear);
      const editId = $('incEditId').value;
      if (editId) {
        const inc = yearObj.incomeSources.find((i) => i.id === editId);
        if (inc) {
          inc.name = name;
          inc.annualAmountCents = parsed.cents;
        }
      } else {
        yearObj.incomeSources.push({
          id: uid('inc'),
          name,
          annualAmountCents: parsed.cents
        });
      }
      $('modalIncomeSource').classList.remove('open');
      await persistState();
      renderAll();
      showToast(editId ? `Updated "${name}"` : `Added "${name}" to ${activeYear} budget`);
    });
    $('incAmountInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('btnSaveIncomeSource').click();
    });
    $('btnDeleteIncomeSource').addEventListener('click', async () => {
      const editId = $('incEditId').value;
      if (!editId) return;
      const yearObj = ensureYearObj(activeYear);
      yearObj.incomeSources = yearObj.incomeSources.filter((i) => i.id !== editId);
      $('modalIncomeSource').classList.remove('open');
      await persistState();
      renderAll();
      showToast('Income source deleted');
    });

    $('btnCloseExtraIncome').addEventListener('click', () => {
      $('modalExtraIncome').classList.remove('open');
    });
    $('btnSaveExtraIncome').addEventListener('click', async () => {
      const name = $('extNameInput').value.trim();
      const parsed = parseMathExpressionToCents($('extAmountInput').value);
      const month = $('extMonthInput').value || activeMonth;
      const note = $('extNoteInput').value.trim();
      if (!name || parsed.error || parsed.cents === null || parsed.cents <= 0) {
        showToast(parsed.error || 'Enter a description and positive dollar amount.');
        return;
      }
      const yearObj = ensureYearObj(activeYear);
      const editId = $('extEditId').value;
      if (editId) {
        const ext = yearObj.extraIncome.find((x) => x.id === editId);
        if (ext) {
          ext.name = name;
          ext.amountCents = parsed.cents;
          ext.month = month;
          ext.note = note;
        }
      } else {
        yearObj.extraIncome.push({
          id: uid('ext'),
          name,
          amountCents: parsed.cents,
          month,
          note
        });
      }
      $('modalExtraIncome').classList.remove('open');
      await persistState();
      renderAll();
      showToast(editId ? `Updated "${name}"` : `Added +${formatCents(parsed.cents)} to ${activeYear} budget`);
    });
    $('extAmountInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('btnSaveExtraIncome').click();
    });
    $('btnDeleteExtraIncome').addEventListener('click', async () => {
      const editId = $('extEditId').value;
      if (!editId) return;
      const yearObj = ensureYearObj(activeYear);
      yearObj.extraIncome = yearObj.extraIncome.filter((x) => x.id !== editId);
      $('modalExtraIncome').classList.remove('open');
      await persistState();
      renderAll();
      showToast('Additional income deleted');
    });

    // ---- Update Banner Actions (single-tap deterministic reload) ----
    $('btnApplyUpdate').addEventListener('click', async () => {
      const btn = $('btnApplyUpdate');
      if (btn.disabled) return;
      btn.disabled = true;
      btn.textContent = 'Updating...';

      const targetWorker = waitingWorker || (swRegistration && swRegistration.waiting) || null;
      if (targetWorker) {
        targetWorker.postMessage({ type: 'SKIP_WAITING' });
        // Fallback reload in case controllerchange does not fire promptly on iOS/desktop PWA
        setTimeout(() => {
          if (!isReloadingForUpdate) {
            isReloadingForUpdate = true;
            window.location.reload();
          }
        }, 700);
        return;
      }

      try {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        if (swRegistration) {
          await swRegistration.unregister();
        }
      } catch {}
      isReloadingForUpdate = true;
      window.location.reload();
    });
    $('btnDismissUpdate').addEventListener('click', () => {
      $('updateBanner').classList.remove('show');
    });
    $('btnCheckUpdates').addEventListener('click', async () => {
      const btn = $('btnCheckUpdates');
      if (isManualUpdateCheck || (btn && btn.disabled)) return;
      if (location.protocol !== 'https:' && location.hostname !== 'localhost') {
        showToast('Offline mode active (updates check requires HTTPS hosting).');
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        showToast('Could not check for updates while offline.');
        return;
      }

      isManualUpdateCheck = true;
      const origText = btn ? btn.textContent : '🔄 Check for Updates';
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Checking...';
      }

      let foundDuringCheck = null;
      const onManualUpdateFound = () => {
        if (swRegistration && swRegistration.installing) {
          foundDuringCheck = swRegistration.installing;
        }
      };

      try {
        const remoteInfoPromise = fetchRemoteBuildInfo();
        let swErr = null;
        if (swRegistration) {
          swRegistration.addEventListener('updatefound', onManualUpdateFound);
          try {
            await swRegistration.update();
          } catch (err) {
            swErr = err;
          } finally {
            swRegistration.removeEventListener('updatefound', onManualUpdateFound);
          }
        }
        const remoteInfo = await remoteInfoPromise;

        // If a new service worker is currently downloading/installing, wait for it to settle before deciding
        const installingWorker = swRegistration
          ? (swRegistration.installing || foundDuringCheck)
          : null;
        let settledInstalledWorker = null;

        if (installingWorker && !(swRegistration && swRegistration.waiting)) {
          if (btn) btn.textContent = 'Downloading update...';
          const finalState = await waitForInstallingWorker(installingWorker, 12000);
          if (finalState === 'installed' && navigator.serviceWorker.controller) {
            settledInstalledWorker = (swRegistration && swRegistration.waiting) || installingWorker;
          }
        }

        const waitingOrInstalled = (swRegistration && swRegistration.waiting)
          ? swRegistration.waiting
          : settledInstalledWorker;

        if (remoteInfo.isNewer || waitingOrInstalled) {
          const verStr = remoteInfo.isNewer && remoteInfo.remoteNum !== null
            ? String(remoteInfo.remoteNum)
            : detectedRemoteVer;
          showUpdateBanner(waitingOrInstalled, verStr);
          showToast(verStr
            ? `Budget Master v${verStr} found! Tap "Update Now" above.`
            : 'Update found! Tap "Update Now" above.');
        } else if (remoteInfo.offline && swErr) {
          showToast('Could not check for updates while offline.');
        } else if (!swRegistration && !remoteInfo.ok) {
          showToast('Could not check for updates right now. Try again shortly.');
        } else {
          showToast(`Budget Master v${APP_VERSION} is up to date.`);
        }
      } catch {
        showToast('Could not check for updates while offline.');
      } finally {
        isManualUpdateCheck = false;
        if (btn) {
          btn.disabled = false;
          btn.textContent = origText;
        }
      }
    });

    // ---- Vault Gate: First-Time Setup ----
    $('btnCreateVault').addEventListener('click', async () => {
      const p1 = $('setupPass1').value;
      const p2 = $('setupPass2').value;
      const errEl = $('gateSetupError');
      errEl.style.display = 'none';
      if (p1.length < 8) {
        errEl.textContent = 'Master password must be at least 8 characters.';
        errEl.style.display = 'block';
        return;
      }
      if (p1 !== p2) {
        errEl.textContent = 'Passwords do not match.';
        errEl.style.display = 'block';
        return;
      }
      try {
        const useSample = $('setupSeedSample').checked;
        const seed = useSample ? createSampleState() : createEmptyState();
        const data = await CryptoStorage.initializeVault(p1, seed);
        hideGateAndEnterApp(data);
        if (useSample) {
          activeYear = '2026';
          activeMonth = '12';
          renderAll();
        }
        showToast('AES-256-GCM Encrypted Vault Created');
      } catch (err) {
        errEl.textContent = err.message || 'Could not initialize encrypted vault.';
        errEl.style.display = 'block';
      }
    });

    $('gateRestoreInput').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const errEl = $('gateSetupError');
      errEl.style.display = 'none';
      try {
        const env = JSON.parse(await file.text());
        if (!env || !env.encrypted || !env.ciphertextB64) {
          throw new Error('Selected file is not an encrypted Budget Master (.vault.json / .vault.txt) backup.');
        }
        openPassphraseModal({
          title: 'Decrypt & Initialize Vault',
          desc: 'Enter the backup passphrase to decrypt this file, and it will also become your local Master Password.',
          label1: 'Backup Passphrase',
          buttonText: 'Decrypt & Restore',
          onConfirm: async (pass) => {
            const decrypted = await CryptoStorage.decryptBackupPayload(env, pass);
            const data = await CryptoStorage.initializeVault(pass, decrypted);
            closePassphraseModal();
            hideGateAndEnterApp(data);
            showToast('Encrypted vault restored locally');
          }
        });
      } catch (err) {
        errEl.textContent = err.message || 'Invalid vault file.';
        errEl.style.display = 'block';
      }
      e.target.value = '';
    });

    // ---- Vault Gate: Returning User Unlock ----
    $('btnGatePassUnlock').addEventListener('click', async () => {
      const pass = $('unlockPassInput').value;
      const errEl = $('gateUnlockError');
      errEl.style.display = 'none';
      if (!pass) {
        errEl.textContent = 'Enter your Master Password.';
        errEl.style.display = 'block';
        return;
      }
      try {
        const data = await CryptoStorage.unlockWithPassword(pass);
        hideGateAndEnterApp(data);
        showToast('Vault unlocked');
      } catch (err) {
        errEl.textContent = err.message || 'Incorrect password.';
        errEl.style.display = 'block';
      }
    });

    $('unlockPassInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('btnGatePassUnlock').click();
    });

    $('btnGateBioUnlock').addEventListener('click', async () => {
      const errEl = $('gateUnlockError');
      errEl.style.display = 'none';
      try {
        const data = await CryptoStorage.unlockWithBiometric();
        hideGateAndEnterApp(data);
        showToast('Unlocked via Fingerprint / Face ID');
      } catch (err) {
        errEl.textContent = err.message || 'Biometric unlock failed. Use your Master Password.';
        errEl.style.display = 'block';
      }
    });

    $('btnGateForgotReset').addEventListener('click', async () => {
      if (!confirm('Because encryption is zero-knowledge, forgotten passwords cannot be recovered. Permanently wipe the local vault and start fresh?')) return;
      await CryptoStorage.wipeVaultCompletely();
      showGateSetup();
      showToast('Local vault wiped');
    });

    // ---- Bottom Nav, Settings Gear & Header ----
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    $('btnOpenSettings').addEventListener('click', () => {
      const isSettingsOpen = $('view-settings').classList.contains('active');
      switchView(isSettingsOpen ? lastMainView : 'view-settings');
    });

    $('btnCloseSettings').addEventListener('click', () => {
      switchView(lastMainView);
    });

    function syncThemeButtons(theme) {
      const isDark = theme === 'dark';
      const settingsBtn = $('btnThemeToggle');
      if (settingsBtn) settingsBtn.textContent = isDark ? '☀️ Light Mode' : '🌙 Dark Mode';
      const headerBtn = $('btnThemeHeader');
      if (headerBtn) {
        headerBtn.textContent = isDark ? '☀️' : '🌙';
        headerBtn.title = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode';
      }
    }

    function toggleAppTheme() {
      const cur = document.documentElement.getAttribute('data-theme') || 'light';
      const next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('rl_theme', next);
      syncThemeButtons(next);
      if (state) {
        state.theme = next;
        persistState();
      }
      if ($('view-budget').classList.contains('active')) renderBudgetView();
      if ($('view-charts').classList.contains('active')) renderChartsView();
    }

    $('btnThemeToggle').addEventListener('click', toggleAppTheme);
    $('btnThemeHeader').addEventListener('click', toggleAppTheme);

    // ---- Diagnostics (Excel Reconciliation) Events ----
    if ($('diagEnabledToggle')) {
      $('diagEnabledToggle').addEventListener('change', (e) => {
        diagnosticsEnabled = Boolean(e.target.checked);
        localStorage.setItem('bm_diagnostics_enabled', diagnosticsEnabled ? '1' : '0');
        if (diagnosticsEnabled) {
          diagSelectedYear = activeYear;
          diagSelectedMonth = activeMonth;
          renderDiagnosticsPanel();
          showToast('Diagnostics mode enabled');
        } else {
          syncDiagnosticsToggleUI();
          showToast('Diagnostics collapsed');
        }
      });
    }
    if ($('diagYearSelect')) {
      $('diagYearSelect').addEventListener('change', (e) => {
        diagSelectedYear = e.target.value;
        expandedDiagKeys.clear();
        renderDiagnosticsPanel();
      });
    }
    if ($('diagScopeSelect')) {
      $('diagScopeSelect').addEventListener('change', (e) => {
        diagScope = e.target.value || 'month';
        renderDiagnosticsPanel();
      });
    }
    if ($('diagMonthSelect')) {
      $('diagMonthSelect').addEventListener('change', (e) => {
        diagSelectedMonth = e.target.value;
        renderDiagnosticsPanel();
      });
    }
    if ($('diagHideZeroCheck')) {
      $('diagHideZeroCheck').addEventListener('change', (e) => {
        diagHideZeros = Boolean(e.target.checked);
        renderDiagnosticsPanel();
      });
    }
    if ($('diagMismatchOnlyCheck')) {
      $('diagMismatchOnlyCheck').addEventListener('change', (e) => {
        diagMismatchesOnly = Boolean(e.target.checked);
        renderDiagnosticsPanel();
      });
    }
    if ($('diagSearchInput')) {
      $('diagSearchInput').addEventListener('input', (e) => {
        diagSearchQuery = e.target.value || '';
        renderDiagnosticsPanel();
      });
    }
    if ($('diagTableBody')) {
      $('diagTableBody').addEventListener('click', (e) => {
        const trigger = e.target.closest('[data-diag-toggle-key], [data-diag-row-key]');
        if (!trigger) return;
        const key = trigger.dataset.diagToggleKey || trigger.dataset.diagRowKey;
        if (!key) return;
        if (expandedDiagKeys.has(key)) expandedDiagKeys.delete(key);
        else expandedDiagKeys.add(key);
        renderDiagnosticsPanel();
      });
    }
    if ($('btnDiagRefresh')) {
      $('btnDiagRefresh').addEventListener('click', () => {
        renderDiagnosticsPanel();
        showToast('Diagnostics refreshed');
      });
    }
    if ($('btnDiagCopyTsv')) {
      $('btnDiagCopyTsv').addEventListener('click', async () => {
        if (!lastDiagTsvText) {
          showToast('No diagnostics rows to copy yet.');
          return;
        }
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(lastDiagTsvText);
          } else {
            const ta = document.createElement('textarea');
            ta.value = lastDiagTsvText;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
          }
          showToast('Copied for Excel! Use Leaf Amount column to avoid double-counting.');
        } catch {
          showToast('Could not copy automatically on this browser.');
        }
      });
    }
    if ($('diagIntegrityAlert')) {
      $('diagIntegrityAlert').addEventListener('click', async (e) => {
        const fixBtn = e.target.closest('#btnDiagFixParentSync');
        if (!fixBtn || !state || lastDiagMismatchCatIds.length === 0) return;
        const targetYr = diagSelectedYear || activeYear;
        if (!confirm(`Recalculate ${lastDiagMismatchCatIds.length} parent ${lastDiagMismatchCatIds.length === 1 ? 'category' : 'categories'} in ${targetYr} from their sub-items?\n\nYour sub-item amounts and individual receipts will not be deleted.`)) return;
        const yearObj = ensureYearObj(targetYr);
        let fixed = 0;
        for (const catId of lastDiagMismatchCatIds) {
          const cat = (yearObj.categories || []).find((c) => c.id === catId);
          if (cat && getCategorySubItems(cat).length > 0) {
            syncCategoryFromSubItems(cat);
            fixed++;
          }
        }
        await persistState();
        renderAll();
        renderDiagnosticsPanel();
        showToast(`Re-synced ${fixed} parent ${fixed === 1 ? 'category' : 'categories'} from sub-items`);
      });
    }

    // ---- Global Receipt & Split Receipt Modal Events ----
    const btnGrMain = $('btnOpenGlobalReceiptMain');
    if (btnGrMain) btnGrMain.addEventListener('click', () => openGlobalReceiptModal(null));
    if ($('btnOpenGlobalReceiptCats')) {
      $('btnOpenGlobalReceiptCats').addEventListener('click', () => openGlobalReceiptModal(selectedCategoryDetailId));
    }

    const closeGlobalReceipt = (reopenCaller = true) => {
      const prevEdit = editingReceiptContext;
      const returnSubCatId = globalReceiptReturnSubItemsCatId || (prevEdit ? prevEdit.returnToSubItemsCatId : null);
      const returnCardSum = globalReceiptReturnToCardSummary || Boolean(prevEdit && prevEdit.returnToCardSummary);
      const returnEntriesId = globalReceiptReturnToEntriesCatId || (prevEdit ? prevEdit.returnToEntriesCatId : null);
      editingReceiptContext = null;
      globalReceiptIsLinkedRefund = false;
      globalReceiptReturnSubItemsCatId = null;
      globalReceiptReturnToCardSummary = false;
      globalReceiptReturnToEntriesCatId = null;
      closeReceiptTargetPicker();
      managingGlobalStores = false;
      managingGlobalCards = false;
      $('modalGlobalReceipt').classList.remove('open');
      if (reopenCaller) {
        if (returnCardSum) {
          renderCreditCardSummaryModal();
          $('modalCreditCardSummary').classList.add('open');
        } else if (returnEntriesId) {
          const callerCat = ensureYearObj(activeYear).categories.find((c) => c.id === returnEntriesId);
          if (callerCat) {
            renderEntriesModal(callerCat);
            $('modalMonthEntries').classList.add('open');
          }
        } else if (returnSubCatId) {
          const callerCat = ensureYearObj(activeYear).categories.find((c) => c.id === returnSubCatId);
          if (callerCat) {
            renderSubItemsModal(callerCat);
            $('modalSubItems').classList.add('open');
          }
        }
      }
    };
    $('btnCloseGlobalReceiptTop').addEventListener('click', () => closeGlobalReceipt(true));
    $('btnCancelGlobalReceipt').addEventListener('click', () => closeGlobalReceipt(true));
    $('modalGlobalReceipt').addEventListener('click', (e) => {
      if (e.target === $('modalGlobalReceipt')) closeGlobalReceipt(true);
    });
    if ($('grMonthSelect')) {
      $('grMonthSelect').addEventListener('change', () => {
        const chosenMo = $('grMonthSelect').value;
        if ($('grDateInput') && MONTHS.includes(chosenMo)) {
          const curVal = normalizeReceiptDate($('grDateInput').value);
          if (curVal) {
            const parts = curVal.split('-');
            const yrNum = parseInt(String(activeYear), 10) || parseInt(parts[0], 10);
            const moNum = parseInt(chosenMo, 10);
            const maxDay = new Date(yrNum, moNum, 0).getDate();
            const clampedDay = Math.min(parseInt(parts[2], 10) || 1, maxDay);
            $('grDateInput').value = `${yrNum}-${chosenMo}-${String(clampedDay).padStart(2, '0')}`;
          } else if (!editingReceiptContext) {
            $('grDateInput').value = getDefaultReceiptDateForMonth(activeYear, chosenMo);
          }
        }
        updateGlobalReceiptHeaderText();
      });
    }
    if ($('grDateInput')) {
      $('grDateInput').addEventListener('change', () => {
        const cleanDate = normalizeReceiptDate($('grDateInput').value);
        if (cleanDate && $('grMonthSelect')) {
          const moPart = cleanDate.slice(5, 7);
          if (MONTHS.includes(moPart) && $('grMonthSelect').value !== moPart) {
            $('grMonthSelect').value = moPart;
            updateGlobalReceiptHeaderText();
          }
        }
      });
    }

    $('btnReceiptModeSingle').addEventListener('click', () => setGlobalReceiptMode('single'));
    $('btnReceiptModeSplit').addEventListener('click', () => setGlobalReceiptMode('split'));
    if ($('grSingleSignGroup')) {
      $('grSingleSignGroup').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-set-grsign]');
        if (!btn) return;
        setGlobalSingleSignUI(btn.dataset.setGrsign);
      });
    }

    $('grPayTypeGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-set-paytype]');
      if (!btn) return;
      setGlobalReceiptPayTypeUI(btn.dataset.setPaytype);
    });

    $('btnGrSingleTarget').addEventListener('click', () => {
      openReceiptTargetPicker({ kind: 'single' });
    });

    $('btnGrSplitRemTarget').addEventListener('click', () => {
      openReceiptTargetPicker({ kind: 'rem' });
    });

    $('btnCloseRtpTop').addEventListener('click', closeReceiptTargetPicker);
    $('btnCancelRtp').addEventListener('click', closeReceiptTargetPicker);
    $('btnRtpBack').addEventListener('click', renderRtpCategoriesStep);
    $('modalReceiptTargetPicker').addEventListener('click', (e) => {
      if (e.target === $('modalReceiptTargetPicker')) closeReceiptTargetPicker();
    });

    $('rtpBody').addEventListener('click', (e) => {
      if (rtpClosing) return;
      const catBtn = e.target.closest('[data-rtp-cat-id]');
      if (catBtn) {
        const catId = catBtn.dataset.rtpCatId;
        const yearObj = ensureYearObj(activeYear);
        const cat = (yearObj.categories || []).find((c) => c.id === catId);
        if (!cat) return;
        const subs = getCategorySubItems(cat);
        if (subs.length > 0) {
          renderRtpSubItemsStep(catId);
        } else {
          applyReceiptTargetSelection(catId);
        }
        return;
      }

      const subRow = e.target.closest('[data-rtp-sub-id]');
      if (subRow) {
        e.preventDefault();
        const parentId = subRow.dataset.rtpParentId;
        const subId = subRow.dataset.rtpSubId;
        const radio = subRow.querySelector('input[type="radio"]');
        if (radio) radio.checked = true;
        subRow.closest('#rtpBody').querySelectorAll('.rtp-radio-row').forEach((r) => r.classList.remove('is-selected'));
        subRow.classList.add('is-selected');
        const val = composeReceiptTargetVal(parentId, subId);
        setTimeout(() => applyReceiptTargetSelection(val), 90);
      }
    });

    $('grStoreInput').addEventListener('input', () => {
      const sel = $('grStoreSelect');
      if (!sel) return;
      const typed = ($('grStoreInput').value || '').trim().toLowerCase();
      let matched = '';
      for (const opt of sel.options) {
        if (opt.value && opt.value.toLowerCase() === typed) {
          matched = opt.value;
          break;
        }
      }
      sel.value = matched;
    });

    $('grRecentStoresWrap').addEventListener('change', (e) => {
      const sel = e.target.closest('#grStoreSelect');
      if (!sel) return;
      if (sel.value) {
        $('grStoreInput').value = sel.value;
        if (globalReceiptMode === 'single') $('grSingleAmountInput').focus();
        else $('grSplitTotalInput').focus();
      }
    });

    $('grSingleAmountInput').addEventListener('input', updateSingleReceiptMathPreview);
    $('grSingleAmountInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        $('btnSaveGlobalReceipt').click();
      }
    });

    $('grRecentStoresWrap').addEventListener('click', async (e) => {
      const pickBtn = e.target.closest('[data-gr-pick-store]');
      if (pickBtn) {
        $('grStoreInput').value = pickBtn.dataset.grPickStore || '';
        if (globalReceiptMode === 'single') $('grSingleAmountInput').focus();
        else $('grSplitTotalInput').focus();
        return;
      }

      if (e.target.closest('[data-gr-toggle-manage]')) {
        managingGlobalStores = !managingGlobalStores;
        renderGlobalRecentStoresUI();
        return;
      }

      const renBtn = e.target.closest('[data-gr-rename-store]');
      if (renBtn) {
        const oldName = renBtn.dataset.grRenameStore;
        const row = renBtn.closest('[data-gr-store-row]');
        const inp = row ? row.querySelector('[data-gr-store-rename-inp]') : null;
        const newName = inp ? inp.value.trim() : '';
        if (!newName) {
          showToast('Store name cannot be blank.');
          return;
        }
        const count = renameRememberedStoreGlobally(oldName, newName);
        if ($('grStoreInput').value.trim().toLowerCase() === String(oldName).trim().toLowerCase()) {
          $('grStoreInput').value = newName;
        }
        await persistState();
        renderGlobalRecentStoresUI();
        renderBudgetView();
        showToast(`Renamed "${oldName}" to "${newName}" (${count} ${count === 1 ? 'receipt' : 'receipts'})`);
        return;
      }

      const remBtn = e.target.closest('[data-gr-remove-store]');
      if (remBtn) {
        const stName = remBtn.dataset.grRemoveStore;
        if (!confirm(`Remove "${stName}" from your global Recent store list? Matching receipts keep their amounts.`)) return;
        removeRememberedStoreGlobally(stName);
        if ($('grStoreInput').value.trim().toLowerCase() === String(stName).trim().toLowerCase()) {
          $('grStoreInput').value = '';
        }
        await persistState();
        renderGlobalRecentStoresUI();
        renderBudgetView();
        showToast(`Removed "${stName}" from Recent stores`);
      }
    });

    $('grCardInput').addEventListener('input', () => {
      const curVal = ($('grCardInput').value || '').trim().toLowerCase();
      $('grCardChipsWrap').querySelectorAll('[data-gr-pick-card]').forEach((btn) => {
        btn.classList.toggle('is-selected', (btn.dataset.grPickCard || '').toLowerCase() === curVal);
      });
    });

    $('grCardChipsWrap').addEventListener('click', async (e) => {
      const pickBtn = e.target.closest('[data-gr-pick-card]');
      if (pickBtn) {
        $('grCardInput').value = pickBtn.dataset.grPickCard || '';
        renderGlobalCreditCardsUI();
        return;
      }

      if (e.target.closest('[data-gr-toggle-manage-cards]')) {
        managingGlobalCards = !managingGlobalCards;
        renderGlobalCreditCardsUI();
        return;
      }

      const renBtn = e.target.closest('[data-gr-rename-card]');
      if (renBtn) {
        const oldName = renBtn.dataset.grRenameCard;
        const row = renBtn.closest('[data-gr-card-row]');
        const inp = row ? row.querySelector('[data-gr-card-rename-inp]') : null;
        const newName = inp ? inp.value.trim() : '';
        if (!newName) {
          showToast('Card name cannot be blank.');
          return;
        }
        const count = renameCreditCardGlobally(oldName, newName);
        if ($('grCardInput').value.trim().toLowerCase() === String(oldName).trim().toLowerCase()) {
          $('grCardInput').value = newName;
        }
        await persistState();
        renderGlobalCreditCardsUI();
        renderBudgetView();
        showToast(`Renamed "${oldName}" to "${newName}" (${count} ${count === 1 ? 'receipt' : 'receipts'})`);
        return;
      }

      const remBtn = e.target.closest('[data-gr-remove-card]');
      if (remBtn) {
        const cName = remBtn.dataset.grRemoveCard;
        if (!confirm(`Remove "${cName}" from your credit card list? Matching receipts keep their amounts.`)) return;
        removeCreditCardGlobally(cName);
        if ($('grCardInput').value.trim().toLowerCase() === String(cName).trim().toLowerCase()) {
          $('grCardInput').value = '';
        }
        await persistState();
        renderGlobalCreditCardsUI();
        renderBudgetView();
        showToast(`Removed "${cName}" from credit card list`);
      }
    });

    $('grSplitTotalInput').addEventListener('input', updateSplitReceiptCalculations);
    $('grSplitTaxInput').addEventListener('input', updateSplitReceiptCalculations);
    $('grSplitRemTaxable').addEventListener('change', updateSplitReceiptCalculations);


    $('btnAddSplitLine').addEventListener('click', () => {
      globalSplitLines.push({
        id: uid('spl'),
        targetVal: getFirstReceiptTargetValue(null),
        rawExpr: '',
        taxable: true
      });
      renderSplitLinesUI();
      updateSplitReceiptCalculations();
    });

    $('grSplitLinesContainer').addEventListener('input', (e) => {
      const exprInp = e.target.closest('input[data-split-expr]');
      if (exprInp) {
        const line = globalSplitLines.find((l) => l.id === exprInp.dataset.splitExpr);
        if (line) {
          line.rawExpr = exprInp.value;
          updateSplitReceiptCalculations();
        }
      }
    });

    $('grSplitLinesContainer').addEventListener('change', (e) => {
      const chk = e.target.closest('input[data-split-taxable]');
      if (chk) {
        const line = globalSplitLines.find((l) => l.id === chk.dataset.splitTaxable);
        if (line) {
          line.taxable = chk.checked;
          updateSplitReceiptCalculations();
        }
      }
    });

    $('grSplitLinesContainer').addEventListener('click', (e) => {
      const pickBtn = e.target.closest('[data-split-pick-target]');
      if (pickBtn) {
        openReceiptTargetPicker({ kind: 'line', lineId: pickBtn.dataset.splitPickTarget });
        return;
      }
      const remBtn = e.target.closest('[data-split-remove]');
      if (!remBtn) return;
      globalSplitLines = globalSplitLines.filter((l) => l.id !== remBtn.dataset.splitRemove);
      renderSplitLinesUI();
      updateSplitReceiptCalculations();
    });

    if ($('grRefundTaxPctInput')) {
      $('grRefundTaxPctInput').addEventListener('input', updateSingleReceiptMathPreview);
    }

    if ($('btnLogRefundFromReceipt')) {
      $('btnLogRefundFromReceipt').addEventListener('click', () => {
        if (!editingReceiptContext) return;
        const prev = editingReceiptContext;
        const origStore = ($('grStoreInput') ? $('grStoreInput').value : '').trim();
        const origNote = ($('grNoteInput') ? $('grNoteInput').value : '').trim();
        const curCard = ($('grCardInput') ? $('grCardInput').value : '').trim() || prev.origCardName || '';
        const shouldUseCard = prev.origPayType === 'card' || prev.origWasCard || Boolean(curCard);

        editingReceiptContext = null;
        globalReceiptIsLinkedRefund = true;
        globalReceiptReturnToCardSummary = Boolean(prev.returnToCardSummary);
        globalReceiptReturnToEntriesCatId = prev.returnToEntriesCatId || null;
        globalReceiptReturnSubItemsCatId = prev.returnToSubItemsCatId || null;

        if ($('btnDeleteGlobalReceipt')) $('btnDeleteGlobalReceipt').style.display = 'none';
        if ($('btnLogRefundFromReceipt')) $('btnLogRefundFromReceipt').style.display = 'none';
        if ($('grModeSwitch')) $('grModeSwitch').style.display = 'none';

        populateGrMonthSelect(activeMonth);
        if ($('grDateInput')) $('grDateInput').value = getDefaultReceiptDateForMonth(activeYear, activeMonth);
        if ($('grStoreInput')) $('grStoreInput').value = origStore;
        if ($('grNoteInput')) {
          $('grNoteInput').value = origNote
            ? (origNote.toLowerCase().startsWith('refund') ? origNote : `Refund — ${origNote}`)
            : 'Refund';
        }
        if (shouldUseCard) {
          setGlobalReceiptPayTypeUI('card');
          if ($('grCardInput')) $('grCardInput').value = curCard;
        } else {
          setGlobalReceiptPayTypeUI(prev.origPayType);
        }
        renderGlobalCreditCardsUI();

        $('grSingleAmountInput').value = '';
        if ($('grRefundTaxPctInput')) $('grRefundTaxPctInput').value = '';
        setGlobalSingleSignUI('refund');
        setGlobalReceiptMode('single');
        updateGlobalReceiptHeaderText();
        syncAllVoiceClearButtons($('modalGlobalReceipt'));
        setTimeout(() => { if ($('grSingleAmountInput')) $('grSingleAmountInput').focus(); }, 60);
      });
    }

    if ($('btnDeleteGlobalReceipt')) {
      $('btnDeleteGlobalReceipt').addEventListener('click', async () => {
        if (!editingReceiptContext) return;
        const { origCatId, origSubId, origMonthKey, origEntryId } = editingReceiptContext;
        const yearObj = ensureYearObj(activeYear);
        const origCat = (yearObj.categories || []).find((c) => c.id === origCatId);
        if (!origCat) {
          closeGlobalReceipt(true);
          return;
        }
        const origSub = origSubId ? getCategorySubItems(origCat).find((s) => s.id === origSubId) : null;
        const origEntries = origSub ? getSubItemMonthEntries(origSub, origMonthKey) : getMonthEntries(origCat, origMonthKey);
        const ent = origEntries.find((x) => x.id === origEntryId);
        if (!ent) {
          closeGlobalReceipt(true);
          return;
        }
        const desc = (ent.label || '').trim() || 'this receipt';
        if (!confirm(`Delete "${desc}" (${formatCents(ent.amountCents || 0)}) from ${MONTH_NAMES[Math.max(0, MONTHS.indexOf(origMonthKey))]}?`)) return;
        if (origSub) {
          if (ent.isAutoPosted) {
            if (!origSub.autoPostSuppressedMonths) origSub.autoPostSuppressedMonths = {};
            origSub.autoPostSuppressedMonths[origMonthKey] = true;
          }
          origSub.monthlyEntries[origMonthKey] = origEntries.filter((x) => x.id !== origEntryId);
          syncSubItemFromEntries(origSub, origMonthKey);
          syncCategoryFromSubItems(origCat);
        } else {
          if (ent.isAutoPosted) {
            if (!origCat.autoPostSuppressedMonths) origCat.autoPostSuppressedMonths = {};
            origCat.autoPostSuppressedMonths[origMonthKey] = true;
          }
          origCat.monthlyEntries[origMonthKey] = origEntries.filter((x) => x.id !== origEntryId);
          if (getCategorySubItems(origCat).length > 0) syncCategoryFromSubItems(origCat);
          else syncCategoryFromEntries(origCat, origMonthKey);
        }
        await persistState();
        renderAll();
        closeGlobalReceipt(true);
        showToast('Receipt deleted');
      });
    }

    $('btnSaveGlobalReceipt').addEventListener('click', async () => {
      const storeLabel = ($('grStoreInput').value || '').trim();
      const receiptNote = ($('grNoteInput') ? $('grNoteInput').value : '').trim();
      const payType = normalizeEntryPayType($('grPayTypeInput').value);
      const cardName = payType === 'card' ? ($('grCardInput') ? $('grCardInput').value.trim() : '') : '';
      const receiptDateVal = normalizeReceiptDate($('grDateInput') ? $('grDateInput').value : '');
      const targetMonthKey = ($('grMonthSelect') && MONTHS.includes($('grMonthSelect').value))
        ? $('grMonthSelect').value
        : activeMonth;
      const targetMoShort = MONTH_SHORT[Math.max(0, MONTHS.indexOf(targetMonthKey))] || targetMonthKey;

      if (editingReceiptContext) {
        const target = resolveReceiptTarget(globalSingleTargetVal);
        if (!target) {
          showToast('Select a category or sub-item.');
          return;
        }
        const parsed = parseMathExpressionToCents($('grSingleAmountInput').value);
        if (parsed.error || parsed.cents === null || parsed.cents === 0) {
          showToast(parsed.error || 'Enter a non-zero receipt amount.');
          $('grSingleAmountInput').focus();
          return;
        }
        const finalCents = globalSingleSign === 'refund' ? -Math.abs(parsed.cents) : parsed.cents;
        const { origCatId, origSubId, origMonthKey, origEntryId } = editingReceiptContext;
        const yearObj = ensureYearObj(activeYear);
        const origCat = (yearObj.categories || []).find((c) => c.id === origCatId);
        if (!origCat) {
          showToast('Original category no longer exists.');
          closeGlobalReceipt(true);
          return;
        }
        const origSub = origSubId ? getCategorySubItems(origCat).find((s) => s.id === origSubId) : null;
        const origEntries = origSub ? getSubItemMonthEntries(origSub, origMonthKey) : getMonthEntries(origCat, origMonthKey);
        const ent = origEntries.find((x) => x.id === origEntryId);
        if (!ent) {
          showToast('Original receipt could not be found.');
          closeGlobalReceipt(true);
          return;
        }

        if (storeLabel) rememberGlobalStore(storeLabel);
        if (cardName) rememberCreditCard(cardName);

        ent.label = storeLabel;
        ent.note = receiptNote;
        ent.amountCents = finalCents;
        ent.receiptDate = receiptDateVal;
        ent.payType = payType;
        if (payType === 'card') {
          ent.wasCard = true;
          ent.cardName = cardName;
        } else if (payType === 'hsa') {
          ent.wasCard = false;
          ent.cardName = '';
        } else if (ent.isAutoPosted && !cardName) {
          ent.wasCard = false;
          ent.cardName = '';
        }

        // Two-way sync: if editing an ⚡ Auto-Pay receipt, update the sub-item/category's Funded By & Card
        if (ent.isAutoPosted) {
          const syncOwner = target.sub || target.cat;
          if (syncOwner && normalizePaymentMethod(syncOwner.paymentMethod) === 'auto') {
            if (payType === 'card') {
              syncOwner.autoFundedBy = 'card';
              syncOwner.autoFundedCard = cardName;
            } else if (payType === 'hsa') {
              syncOwner.autoFundedBy = 'hsa';
              syncOwner.autoFundedCard = '';
            } else if (payType === 'paid' && !ent.wasCard) {
              syncOwner.autoFundedBy = 'bank';
              syncOwner.autoFundedCard = '';
            }
          }
        }

        const targetSubId = target.sub ? target.sub.id : '';
        const sameLocation = (origCat.id === target.cat.id) && (origSubId === targetSubId) && (origMonthKey === targetMonthKey);

        if (sameLocation) {
          if (origSub) {
            syncSubItemFromEntries(origSub, origMonthKey);
            syncCategoryFromSubItems(origCat);
          } else if (getCategorySubItems(origCat).length > 0) {
            syncCategoryFromSubItems(origCat);
          } else {
            syncCategoryFromEntries(origCat, origMonthKey);
          }
        } else {
          // Remove from original location and re-sync origin
          if (origSub) {
            origSub.monthlyEntries[origMonthKey] = origEntries.filter((x) => x.id !== origEntryId);
            syncSubItemFromEntries(origSub, origMonthKey);
            syncCategoryFromSubItems(origCat);
          } else {
            origCat.monthlyEntries[origMonthKey] = origEntries.filter((x) => x.id !== origEntryId);
            if (getCategorySubItems(origCat).length > 0) syncCategoryFromSubItems(origCat);
            else syncCategoryFromEntries(origCat, origMonthKey);
          }

          // Add to destination location (preserving any legacy non-entry balance!)
          if (target.sub) {
            if (!target.sub.monthlyActualsCents) target.sub.monthlyActualsCents = createEmptyMonthMap();
            const destEntries = getSubItemMonthEntries(target.sub, targetMonthKey);
            const destVal = target.sub.monthlyActualsCents[targetMonthKey];
            if (destEntries.length === 0 && destVal !== null && destVal !== undefined && destVal !== 0) {
              destEntries.push({ id: uid('ent'), amountCents: destVal, label: 'Prior Balance', payType: 'paid' });
            }
            destEntries.push(ent);
            syncSubItemFromEntries(target.sub, targetMonthKey);
            syncCategoryFromSubItems(target.cat);
          } else {
            if (!target.cat.monthlyActualsCents) target.cat.monthlyActualsCents = createEmptyMonthMap();
            const destEntries = getMonthEntries(target.cat, targetMonthKey);
            const destVal = target.cat.monthlyActualsCents[targetMonthKey];
            if (destEntries.length === 0 && destVal !== null && destVal !== undefined && destVal !== 0) {
              destEntries.push({ id: uid('ent'), amountCents: destVal, label: 'Prior Balance', payType: 'paid' });
            }
            destEntries.push(ent);
            syncCategoryFromEntries(target.cat, targetMonthKey);
          }
        }

        const moNote = origMonthKey !== targetMonthKey ? ` (${targetMoShort})` : '';
        await persistState();
        renderAll();
        closeGlobalReceipt(true);
        showToast(sameLocation
          ? `Updated receipt (${formatCents(finalCents)})`
          : `Moved receipt to ${target.label}${moNote}`);
        return;
      }

      if (globalReceiptMode === 'single') {
        const target = resolveReceiptTarget(globalSingleTargetVal);
        if (!target) {
          showToast('Select a category or sub-item.');
          return;
        }
        const parsed = computeSingleReceiptAmountWithOptionalTax();
        if (parsed.error || parsed.cents === null || parsed.cents === 0) {
          showToast(parsed.error || 'Enter a non-zero receipt amount.');
          $('grSingleAmountInput').focus();
          return;
        }
        const finalCents = globalSingleSign === 'refund' ? -Math.abs(parsed.cents) : parsed.cents;
        if (storeLabel) rememberGlobalStore(storeLabel);
        if (cardName) rememberCreditCard(cardName);
        if (target.sub) {
          applyDeltaToSubItemMonth(target.cat, target.sub, targetMonthKey, finalCents, storeLabel, payType, cardName, receiptNote, receiptDateVal);
        } else {
          applyDeltaToCategoryMonth(target.cat, targetMonthKey, finalCents, storeLabel, payType, cardName, receiptNote, receiptDateVal);
        }
        const shouldReopenCaller = globalReceiptIsLinkedRefund || Boolean(globalReceiptReturnSubItemsCatId);
        await persistState();
        renderAll();
        closeGlobalReceipt(shouldReopenCaller);
        showToast(`Saved ${finalCents < 0 ? 'Refund ' : ''}${formatCents(finalCents)} to ${target.label}${targetMonthKey !== activeMonth ? ` (${targetMoShort})` : ''}${payType === 'card' ? ` (${cardName || 'Credit Card'})` : (payType === 'hsa' ? ' (🏥 HSA)' : '')}`);
        return;
      }

      // Split Receipt Save
      const res = computeSplitReceiptBreakdown();
      if (res.error) {
        showToast(res.error);
        return;
      }
      if (!res.totalCents || res.totalCents <= 0) {
        showToast('Enter the Receipt Total to split.');
        $('grSplitTotalInput').focus();
        return;
      }

      const postings = [];
      for (const l of res.lines) {
        if (l.finalCents > 0) {
          const t = resolveReceiptTarget(l.targetVal);
          if (!t) {
            showToast('Select a valid category for each split line.');
            return;
          }
          postings.push({ target: t, cents: l.finalCents });
        }
      }
      if (res.remPreTaxCents > 0 || (postings.length === 0 && res.remFinalCents > 0)) {
        const remT = resolveReceiptTarget(globalSplitRemTargetVal);
        if (!remT) {
          showToast('Select a category for the Remaining Balance.');
          return;
        }
        if (res.remFinalCents > 0) {
          postings.push({ target: remT, cents: res.remFinalCents });
        }
      }

      if (postings.length === 0) {
        showToast('No positive split amounts to save.');
        return;
      }

      if (storeLabel) rememberGlobalStore(storeLabel);
      if (cardName) rememberCreditCard(cardName);
      const lbl = storeLabel || 'Split Receipt';
      for (const p of postings) {
        if (p.target.sub) {
          applyDeltaToSubItemMonth(p.target.cat, p.target.sub, targetMonthKey, p.cents, lbl, payType, cardName, receiptNote, receiptDateVal);
        } else {
          applyDeltaToCategoryMonth(p.target.cat, targetMonthKey, p.cents, lbl, payType, cardName, receiptNote, receiptDateVal);
        }
      }

      await persistState();
      closeGlobalReceipt(false);
      renderAll();
      showToast(`Split ${formatCents(res.totalCents)} across ${postings.length} ${postings.length === 1 ? 'item' : 'items'}${targetMonthKey !== activeMonth ? ` (${targetMoShort})` : ''}${payType === 'card' ? ` (${cardName || 'Credit Card'})` : (payType === 'hsa' ? ' (🏥 HSA)' : '')}`);
    });

    $('btnOpenHelp').addEventListener('click', () => {
      $('modalHelpGuide').classList.add('open');
    });
    $('btnCloseHelpTop').addEventListener('click', () => {
      $('modalHelpGuide').classList.remove('open');
    });
    $('btnCloseHelpBottom').addEventListener('click', () => {
      $('modalHelpGuide').classList.remove('open');
    });
    $('modalHelpGuide').addEventListener('click', (e) => {
      if (e.target === $('modalHelpGuide')) {
        $('modalHelpGuide').classList.remove('open');
      }
    });

    function syncCategoryReserveVisibility() {
      const isRes = Boolean($('catUsePriorReserveInput') && $('catUsePriorReserveInput').checked);
      const priorWrap = $('catPriorReserveWrap');
      if (priorWrap) priorWrap.style.display = isRes ? 'block' : 'none';
      const flexWrap = $('catFlexiblePacingWrap');
      if (flexWrap) flexWrap.style.display = isRes ? 'none' : 'flex';
      if (isRes && $('catFlexiblePacingInput')) {
        $('catFlexiblePacingInput').checked = false;
      }
    }

    $('btnAddReserveCategory').addEventListener('click', () => {
      openAddCategoryModal('standard');
      $('catUsePriorReserveInput').checked = true;
      syncCategoryReserveVisibility();
      setTimeout(() => $('catNameInput').focus(), 60);
    });

    if ($('resAllocTargetCatSelect')) {
      $('resAllocTargetCatSelect').addEventListener('change', syncResAllocSubSelectUI);
    }

    async function handleReserveBucketAllocate(mode) {
      const yearObj = ensureYearObj(activeYear);
      const catId = $('resAllocTargetCatSelect').value;
      const cat = (yearObj.categories || []).find((c) => c.id === catId);
      if (!cat) {
        showToast('Select a target category first.');
        return;
      }
      const parsed = parseMathExpressionToCents($('resAllocAmountInput').value);
      if (parsed.error || parsed.cents === null || parsed.cents <= 0) {
        showToast(parsed.error || 'Enter a positive dollar amount to allocate.');
        $('resAllocAmountInput').focus();
        return;
      }
      const amtCents = parsed.cents;
      const mShort = MONTH_SHORT[MONTHS.indexOf(activeMonth)];
      if (mode === 'buffer') {
        const totals = getYearBudgetTotals(yearObj, '12');
        const bufAvail = Math.max(0, totals.unassignedBufferLeftCents || 0);
        if (bufAvail <= 0) {
          showToast('No unassigned Carryover Buffer available right now.');
          return;
        }
        if (amtCents > bufAvail) {
          showToast(`Only ${formatCents(bufAvail)} available in Carryover Buffer.`);
          return;
        }
        if (!cat.usePriorReserve) {
          const metCheck = computeCategoryMetrics(cat, '12', yearObj);
          const extraWarn = metCheck.totalYearActual !== 0
            ? `\n\nNote: "${cat.name}" already has ${formatCents(metCheck.totalYearActual)} spent this year — converting it moves ALL of its spending out of your regular budget into Prior-Year Reserve.`
            : '';
          if (!confirm(`Assign ${formatCents(amtCents)} from Carryover Buffer and enable "Funded from Prior-Year Reserve" for "${cat.name}"?${extraWarn}`)) return;
        }
        cat.usePriorReserve = true;
        cat.priorReserveCents = Math.max(0, Math.round(Number(cat.priorReserveCents) || 0)) + amtCents;
        if (!Array.isArray(yearObj.priorBufferAssignments)) yearObj.priorBufferAssignments = [];
        yearObj.priorBufferAssignments.push({
          id: uid('buf'),
          catId: cat.id,
          catName: cat.name,
          amountCents: amtCents,
          note: `Assigned from Carryover Buffer`
        });
        showToast(`Assigned ${formatCents(amtCents)} from buffer to ${cat.name} starting reserve`);
      } else if (mode === 'month') {
        if (!cat.usePriorReserve) {
          const metCheck = computeCategoryMetrics(cat, '12', yearObj);
          const warnTxt = metCheck.totalYearActual !== 0
            ? `"${cat.name}" is currently a regular category with ${formatCents(metCheck.totalYearActual)} spent this year.\n\nPulling into it flips it to "Funded from Prior-Year Reserve" and moves ALL of its spending for the year out of your regular budget into Reserve. Continue?`
            : `Convert "${cat.name}" to "Funded from Prior-Year Reserve" and pull ${formatCents(amtCents)} for ${mShort}?`;
          if (!confirm(warnTxt)) return;
        } else {
          const metCheck = computeCategoryMetrics(cat, '12', yearObj);
          const cap = metCheck.priorReserveCents + metCheck.savingsCoverCents;
          const nextDrawn = metCheck.totalYearActual + amtCents;
          if (nextDrawn > cap) {
            const newDeficit = nextDrawn - cap;
            if (!confirm(`This ${formatCents(amtCents)} draw will put "${cat.name}" into a −${formatCents(newDeficit)} reserve deficit for ${activeYear}. Record it anyway?`)) return;
          }
        }
        cat.usePriorReserve = true;
        const subs = getCategorySubItems(cat);
        if (subs.length > 0) {
          const chosenSubId = $('resAllocSubSelect') ? $('resAllocSubSelect').value : '';
          const targetSub = subs.find((s) => s.id === chosenSubId) || subs[0];
          applyDeltaToSubItemMonth(cat, targetSub, activeMonth, amtCents, 'Reserve Draw', 'paid');
          showToast(`Pulled ${formatCents(amtCents)} into ${cat.name} → ${targetSub.name} (${mShort})`);
        } else {
          applyDeltaToCategoryMonth(cat, activeMonth, amtCents, 'Reserve Draw', 'paid');
          showToast(`Pulled ${formatCents(amtCents)} into ${cat.name} (${mShort})`);
        }
      } else {
        cat.annualBudgetCents = (cat.annualBudgetCents || 0) + amtCents;
        showToast(`Allocated +${formatCents(amtCents)} to ${cat.name} annual budget`);
      }
      $('resAllocAmountInput').value = '';
      await persistState();
      renderAll();
    }

    if ($('btnResAssignBuffer')) {
      $('btnResAssignBuffer').addEventListener('click', () => handleReserveBucketAllocate('buffer'));
    }
    $('btnResPullToMonth').addEventListener('click', () => handleReserveBucketAllocate('month'));
    $('btnResBoostAnnual').addEventListener('click', () => handleReserveBucketAllocate('annual'));

    if ($('resBufferAssignList')) {
      $('resBufferAssignList').addEventListener('click', async (e) => {
        const delBtn = e.target.closest('[data-del-buffer-assign]');
        if (!delBtn) return;
        const yearObj = ensureYearObj(activeYear);
        const asg = (yearObj.priorBufferAssignments || []).find((a) => a.id === delBtn.dataset.delBufferAssign);
        if (!asg) return;
        if (!confirm(`Undo ${formatCents(asg.amountCents)} Carryover Buffer assignment to "${asg.catName}"?`)) return;
        const cat = (yearObj.categories || []).find((c) => c.id === asg.catId);
        if (cat) {
          cat.priorReserveCents = Math.max(0, Math.round(Number(cat.priorReserveCents) || 0) - (asg.amountCents || 0));
        }
        yearObj.priorBufferAssignments = (yearObj.priorBufferAssignments || []).filter((a) => a.id !== asg.id);
        await persistState();
        renderAll();
        showToast('Buffer assignment undone');
      });
    }

    async function saveAdditionalSavingsBalance() {
      const yearObj = ensureYearObj(activeYear);
      const raw = ($('savStartBalanceInput').value || '').trim();
      if (raw === '') {
        yearObj.additionalSavingsBalanceCents = 0;
      } else {
        const parsed = parseMathExpressionToCents(raw);
        if (parsed.error || parsed.cents === null || parsed.cents < 0) {
          showToast(parsed.error || 'Enter a valid non-negative dollar amount.');
          return;
        }
        yearObj.additionalSavingsBalanceCents = parsed.cents;
      }
      await persistState();
      renderAll();
      showToast(`Additional Savings balance set to ${formatCents(yearObj.additionalSavingsBalanceCents)}`);
    }

    $('btnSaveSavBalance').addEventListener('click', saveAdditionalSavingsBalance);
    $('savStartBalanceInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveAdditionalSavingsBalance();
      }
    });

    async function handleAdditionalSavingsBalanceAdjust(dir) {
      const yearObj = ensureYearObj(activeYear);
      const amtInp = $('savAdjustAmountInput');
      const noteInp = $('savAdjustNoteInput');
      const parsed = parseMathExpressionToCents(amtInp ? amtInp.value : '');
      if (parsed.error || parsed.cents === null || parsed.cents <= 0) {
        showToast(parsed.error || 'Enter a positive dollar amount, then tap + Add or − Subtract.');
        if (amtInp) amtInp.focus();
        return;
      }
      const amtCents = parsed.cents;
      const curBalCents = Math.max(0, Math.round(Number(yearObj.additionalSavingsBalanceCents) || 0));
      const isAdd = dir === 'add';
      if (!isAdd && amtCents > curBalCents) {
        showToast(`Cannot subtract ${formatCents(amtCents)} — Additional Savings Balance is only ${formatCents(curBalCents)}.`);
        if (amtInp) amtInp.focus();
        return;
      }
      const note = noteInp ? noteInp.value.trim() : '';
      yearObj.additionalSavingsBalanceCents = isAdd ? (curBalCents + amtCents) : (curBalCents - amtCents);
      if (!Array.isArray(yearObj.savingsBalanceAdjustments)) yearObj.savingsBalanceAdjustments = [];
      yearObj.savingsBalanceAdjustments.push({
        id: uid('sadj'),
        dir: isAdd ? 'add' : 'sub',
        amountCents: amtCents,
        month: activeMonth,
        note,
        createdAt: new Date().toISOString()
      });
      if (amtInp) amtInp.value = '';
      if (noteInp) noteInp.value = '';
      await persistState();
      renderAll();
      showToast(
        isAdd
          ? `Added ${formatCents(amtCents)} to Additional Savings (new balance: ${formatCents(yearObj.additionalSavingsBalanceCents)})`
          : `Subtracted ${formatCents(amtCents)} from Additional Savings (new balance: ${formatCents(yearObj.additionalSavingsBalanceCents)})`
      );
    }

    $('btnSavAdjustAdd').addEventListener('click', () => handleAdditionalSavingsBalanceAdjust('add'));
    $('btnSavAdjustSub').addEventListener('click', () => handleAdditionalSavingsBalanceAdjust('sub'));

    $('savAdjustList').addEventListener('click', async (e) => {
      const delBtn = e.target.closest('[data-del-sav-adjust]');
      if (!delBtn) return;
      const yearObj = ensureYearObj(activeYear);
      const list = Array.isArray(yearObj.savingsBalanceAdjustments) ? yearObj.savingsBalanceAdjustments : [];
      const adj = list.find((a) => a.id === delBtn.dataset.delSavAdjust);
      if (!adj) return;
      const isAdd = adj.dir === 'add';
      const label = isAdd ? `+${formatCents(adj.amountCents)}` : `−${formatCents(adj.amountCents)}`;
      if (!confirm(`Undo ${label} Additional Savings balance adjustment${adj.note ? ` ("${adj.note}")` : ''}?`)) return;
      const curBalCents = Math.max(0, Math.round(Number(yearObj.additionalSavingsBalanceCents) || 0));
      let clamped = false;
      if (isAdd) {
        if (adj.amountCents > curBalCents) {
          yearObj.additionalSavingsBalanceCents = 0;
          clamped = true;
        } else {
          yearObj.additionalSavingsBalanceCents = curBalCents - adj.amountCents;
        }
      } else {
        yearObj.additionalSavingsBalanceCents = curBalCents + adj.amountCents;
      }
      yearObj.savingsBalanceAdjustments = list.filter((a) => a.id !== adj.id);
      await persistState();
      renderAll();
      showToast(
        clamped
          ? `Undid ${label} adjustment (balance clamped at $0.00)`
          : `Undid ${label} adjustment (new balance: ${formatCents(yearObj.additionalSavingsBalanceCents)})`
      );
    });

    async function savePriorPoolOverride() {
      const yearObj = ensureYearObj(activeYear);
      const raw = ($('savPriorPoolOverrideInput').value || '').trim();
      if (raw === '') {
        yearObj.priorReservePoolOverrideCents = null;
        await persistState();
        renderAll();
        showToast('Last-Year Reserve Pool reset to automatic');
        return;
      }
      const parsed = parseMathExpressionToCents(raw);
      if (parsed.error || parsed.cents === null || parsed.cents < 0) {
        showToast(parsed.error || 'Enter a valid non-negative dollar amount (or leave blank for auto).');
        return;
      }
      yearObj.priorReservePoolOverrideCents = parsed.cents;
      await persistState();
      renderAll();
      showToast(`Last-Year Reserve Pool override set to ${formatCents(parsed.cents)}`);
    }

    $('btnSavePriorPoolOverride').addEventListener('click', savePriorPoolOverride);
    $('savPriorPoolOverrideInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        savePriorPoolOverride();
      }
    });
    $('btnResetPriorPoolOverride').addEventListener('click', async () => {
      const yearObj = ensureYearObj(activeYear);
      yearObj.priorReservePoolOverrideCents = null;
      $('savPriorPoolOverrideInput').value = '';
      await persistState();
      renderAll();
      showToast('Last-Year Reserve Pool reset to automatic');
    });

    async function saveHsaStartBalance() {
      const yearObj = ensureYearObj(activeYear);
      const raw = ($('hsaStartBalanceInput').value || '').trim();
      if (raw === '') {
        yearObj.hsaBalanceCents = 0;
      } else {
        const parsed = parseMathExpressionToCents(raw);
        if (parsed.error || parsed.cents === null || parsed.cents < 0) {
          showToast(parsed.error || 'Enter a valid non-negative HSA balance.');
          return;
        }
        yearObj.hsaBalanceCents = parsed.cents;
      }
      await persistState();
      renderAll();
      showToast(`Starting HSA balance set to ${formatCents(yearObj.hsaBalanceCents)}`);
    }

    $('btnSaveHsaBalance').addEventListener('click', saveHsaStartBalance);
    $('hsaStartBalanceInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveHsaStartBalance();
      }
    });

    async function handleExternalSavingsPull(mode) {
      const yearObj = ensureYearObj(activeYear);
      const parsed = parseMathExpressionToCents($('savAmountInput').value);
      if (parsed.error || parsed.cents === null || parsed.cents <= 0) {
        showToast(parsed.error || 'Enter a positive dollar amount to pull from Savings.');
        $('savAmountInput').focus();
        return;
      }
      const amtCents = parsed.cents;
      const note = $('savNoteInput').value.trim();
      const mShort = MONTH_SHORT[MONTHS.indexOf(activeMonth)];

      if (mode === 'extra_income') {
        yearObj.extraIncome.push({
          id: uid('ext'),
          name: note ? `Savings Pull: ${note}` : 'Additional Savings Pull',
          amountCents: amtCents,
          month: activeMonth,
          note: 'Pulled from Additional Savings'
        });
        const lastExt = yearObj.extraIncome[yearObj.extraIncome.length - 1];
        yearObj.savingsTransfers.push({
          id: uid('sav'),
          catId: null,
          catName: 'Extra Income',
          amountCents: amtCents,
          month: activeMonth,
          mode: 'extra_income',
          note,
          extraIncomeId: lastExt ? lastExt.id : null,
          entryId: null
        });
        $('savAmountInput').value = '';
        $('savNoteInput').value = '';
        await persistState();
        renderAll();
        showToast(`Pulled ${formatCents(amtCents)} from Additional Savings into Extra Income (${mShort})`);
        return;
      }

      const catId = $('savTargetCatSelect').value;
      const cat = (yearObj.categories || []).find((c) => c.id === catId);
      if (!cat) {
        showToast('Select a target category first.');
        return;
      }

      // Keep original category budget & starting reserve untouched; record as a separated Savings Cover
      let extraIncomeId = null;
      if (!cat.usePriorReserve) {
        yearObj.extraIncome.push({
          id: uid('ext'),
          name: `Savings Cover: ${cat.name}${note ? ` (${note})` : ''}`,
          amountCents: amtCents,
          month: activeMonth,
          note: 'Covered from Additional Savings (original category budget preserved)'
        });
        const lastExt = yearObj.extraIncome[yearObj.extraIncome.length - 1];
        extraIncomeId = lastExt ? lastExt.id : null;
      }

      let entryId = null;
      if (mode === 'expense') {
        const label = note || 'Savings Purchase';
        applyDeltaToCategoryMonth(cat, activeMonth, amtCents, label, 'paid');
        const entries = getMonthEntries(cat, activeMonth);
        if (entries.length > 0) {
          entryId = entries[entries.length - 1].id;
        }
      }

      const resolvedMode = (mode === 'budget' && cat.usePriorReserve) ? 'reserve_cover' : mode;
      yearObj.savingsTransfers.push({
        id: uid('sav'),
        catId: cat.id,
        catName: cat.name,
        amountCents: amtCents,
        month: activeMonth,
        mode: resolvedMode,
        keepsOriginalBudget: true,
        note,
        extraIncomeId,
        entryId
      });

      $('savAmountInput').value = '';
      $('savNoteInput').value = '';
      await persistState();
      renderAll();
      showToast(
        mode === 'expense'
          ? `Pulled ${formatCents(amtCents)} from Savings & logged expense in ${cat.name} (${mShort})`
          : `Covered ${formatCents(amtCents)} for ${cat.name} from Savings (original budget preserved)`
      );
    }

    $('btnSavPullExtraIncome').addEventListener('click', () => handleExternalSavingsPull('extra_income'));
    $('btnSavAddToCategoryBudget').addEventListener('click', () => handleExternalSavingsPull('budget'));
    $('btnSavCoverExpense').addEventListener('click', () => handleExternalSavingsPull('expense'));
    $('savAmountInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleExternalSavingsPull('budget');
      }
    });

    $('savTransfersList').addEventListener('click', async (e) => {
      const delBtn = e.target.closest('[data-del-sav-transfer]');
      if (!delBtn) return;
      const yearObj = ensureYearObj(activeYear);
      const tr = (yearObj.savingsTransfers || []).find((t) => t.id === delBtn.dataset.delSavTransfer);
      if (!tr) return;
      if (!confirm(`Undo ${formatCents(tr.amountCents)} Savings pull for "${tr.catName}"?`)) return;

      const cat = (yearObj.categories || []).find((c) => c.id === tr.catId);
      if (cat) {
        if (!tr.keepsOriginalBudget) {
          cat.annualBudgetCents = Math.max(0, (cat.annualBudgetCents || 0) - (tr.amountCents || 0));
        }
        if (tr.entryId && cat.monthlyEntries && Array.isArray(cat.monthlyEntries[tr.month])) {
          cat.monthlyEntries[tr.month] = cat.monthlyEntries[tr.month].filter((ent) => ent.id !== tr.entryId);
          syncCategoryFromEntries(cat, tr.month);
        }
      }
      if (tr.extraIncomeId) {
        yearObj.extraIncome = (yearObj.extraIncome || []).filter((x) => x.id !== tr.extraIncomeId);
      }
      yearObj.savingsTransfers = (yearObj.savingsTransfers || []).filter((t) => t.id !== tr.id);
      await persistState();
      renderAll();
      showToast('Savings transfer undone');
    });

    document.addEventListener('click', async (e) => {
      const coverBtn = e.target.closest('[data-cover-cat-from-savings]');
      if (!coverBtn) return;
      const targetId = coverBtn.dataset.coverCatFromSavings;
      const amtCents = Math.max(0, Math.round(Number(coverBtn.dataset.coverAmt) || 0));
      if (!amtCents) return;

      const yearObj = ensureYearObj(activeYear);
      if (targetId === '__POOL__') {
        if (!confirm(`Cover the ${formatCents(amtCents)} reserve bucket shortfall from Additional Savings?\n\nYour original reserve limits will stay unchanged so next year's review still shows the true shortfall.`)) return;
        yearObj.savingsTransfers.push({
          id: uid('sav'),
          catId: null,
          catName: 'Prior-Year Reserve Pool',
          amountCents: amtCents,
          month: activeMonth,
          mode: 'reserve_pool_cover',
          keepsOriginalBudget: true,
          note: 'Covered reserve bucket shortfall',
          extraIncomeId: null,
          entryId: null
        });
        await persistState();
        renderAll();
        showToast(`Covered ${formatCents(amtCents)} reserve bucket shortfall from Additional Savings`);
        return;
      }

      const cat = (yearObj.categories || []).find((c) => c.id === targetId);
      if (!cat) return;
      if (!confirm(`Cover the ${formatCents(amtCents)} shortfall for "${cat.name}" from Additional Savings?\n\nYour original ${cat.usePriorReserve ? 'starting reserve' : 'annual budget'} will stay unchanged so next year's review still flags the true overage.`)) return;

      let extraIncomeId = null;
      if (!cat.usePriorReserve) {
        yearObj.extraIncome.push({
          id: uid('ext'),
          name: `Savings Cover: ${cat.name}`,
          amountCents: amtCents,
          month: activeMonth,
          note: 'Covered shortfall from Additional Savings (original budget preserved)'
        });
        const lastExt = yearObj.extraIncome[yearObj.extraIncome.length - 1];
        extraIncomeId = lastExt ? lastExt.id : null;
      }

      yearObj.savingsTransfers.push({
        id: uid('sav'),
        catId: cat.id,
        catName: cat.name,
        amountCents: amtCents,
        month: activeMonth,
        mode: cat.usePriorReserve ? 'reserve_cover' : 'budget',
        keepsOriginalBudget: true,
        note: 'Covered shortfall',
        extraIncomeId,
        entryId: null
      });

      await persistState();
      renderAll();
      showToast(`Covered ${formatCents(amtCents)} for ${cat.name} from Additional Savings (original budget preserved)`);
    });

    async function handleReservePullAction(catId, isReturn) {
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === catId);
      if (!cat) return;
      const inp = $('reserveBucketListContainer').querySelector(`input[data-res-draw-input="${catId}"]`);
      if (!inp) return;
      const raw = inp.value.trim();
      if (!raw) {
        showToast(`Enter a dollar amount to ${isReturn ? 'return' : 'pull'}.`);
        inp.focus();
        return;
      }
      const parsed = parseMathExpressionToCents(raw);
      if (parsed.error || parsed.cents === null || parsed.cents === 0) {
        showToast(parsed.error || 'Enter a non-zero dollar amount.');
        inp.focus();
        return;
      }
      const magCents = Math.abs(parsed.cents);
      const yearObj = ensureYearObj(activeYear);
      if (!isReturn) {
        const met = computeCategoryMetrics(cat, '12', yearObj);
        const cap = met.priorReserveCents + met.savingsCoverCents;
        const nextDrawn = met.totalYearActual + magCents;
        if (nextDrawn > cap) {
          const newDeficit = nextDrawn - cap;
          if (!confirm(`This ${formatCents(magCents)} draw will put "${cat.name}" into a −${formatCents(newDeficit)} reserve deficit for ${activeYear}. Record it anyway?`)) return;
        }
      }
      const deltaCents = isReturn ? -magCents : magCents;
      cat.usePriorReserve = true;
      const subs = getCategorySubItems(cat);
      const mShort = MONTH_SHORT[MONTHS.indexOf(activeMonth)];
      if (subs.length > 0) {
        const subSel = $('reserveBucketListContainer').querySelector(`select[data-res-draw-subselect="${catId}"]`);
        const targetSub = (subSel && subs.find((s) => s.id === subSel.value)) || subs[0];
        applyDeltaToSubItemMonth(cat, targetSub, activeMonth, deltaCents, isReturn ? 'Reserve Return' : 'Reserve Draw', 'paid');
        inp.value = '';
        await persistState();
        renderAll();
        showToast(
          isReturn
            ? `Returned ${formatCents(magCents)} to ${cat.name} → ${targetSub.name} (${mShort})`
            : `Pulled ${formatCents(magCents)} from ${cat.name} → ${targetSub.name} (${mShort})`
        );
      } else {
        applyDeltaToCategoryMonth(cat, activeMonth, deltaCents, isReturn ? 'Reserve Return' : 'Reserve Draw', 'paid');
        inp.value = '';
        await persistState();
        renderAll();
        showToast(
          isReturn
            ? `Returned ${formatCents(magCents)} to ${cat.name} reserve (${mShort})`
            : `Pulled ${formatCents(magCents)} from ${cat.name} reserve (${mShort})`
        );
      }
    }

    $('reserveBucketListContainer').addEventListener('keydown', async (e) => {
      if (e.key !== 'Enter') return;
      const drawInp = e.target.closest('input[data-res-draw-input]');
      if (drawInp) {
        e.preventDefault();
        await handleReservePullAction(drawInp.dataset.resDrawInput, false);
      }
    });

    $('reserveBucketListContainer').addEventListener('click', async (e) => {
      const pullBtn = e.target.closest('[data-res-draw-add]');
      if (pullBtn) {
        await handleReservePullAction(pullBtn.dataset.resDrawAdd, false);
        return;
      }
      const retBtn = e.target.closest('[data-res-draw-sub]');
      if (retBtn) {
        await handleReservePullAction(retBtn.dataset.resDrawSub, true);
        return;
      }
      const editCatBtn = e.target.closest('[data-res-edit-cat]');
      if (editCatBtn) {
        const trigger = document.querySelector(`[data-edit-cat="${editCatBtn.dataset.resEditCat}"]`);
        if (trigger) {
          trigger.click();
        } else {
          const cat = ensureYearObj(activeYear).categories.find((c) => c.id === editCatBtn.dataset.resEditCat);
          if (!cat) return;
          populateCategoryGroupSelect(cat.group || 'Essential Living');
          $('modalCatTitle').textContent = 'Edit Category';
          $('catEditId').value = cat.id;
          $('catNameInput').value = cat.name;
          if ($('catDescNoteInput')) $('catDescNoteInput').value = cat.description || '';
          $('catAnnualInput').value = ((cat.annualBudgetCents || 0) / 100).toFixed(2);
          const cFreq = normalizeFrequency(cat.frequency);
          $('catDefaultPayTypeInput').value = getCategoryDefaultPayType(cat);
          $('catPayMethodInput').value = normalizePaymentMethod(cat.paymentMethod);
          if ($('catAutoFundedByInput')) $('catAutoFundedByInput').value = normalizeAutoFundedBy(cat.autoFundedBy);
          if ($('catAutoFundedCardInput')) {
            const curCatCard = String(cat.autoFundedCard || '').trim();
            $('catAutoFundedCardInput').innerHTML = buildCreditCardOptionsHtml(curCatCard);
            $('catAutoFundedCardInput').value = curCatCard;
          }
          if ($('catBillPayerInput')) $('catBillPayerInput').checked = Boolean(cat.billPayer);
          syncCatAutoFundedByUI();
          if ($('catDefaultDueInput')) {
            $('catDefaultDueInput').value = (cat.defaultDueCents && cat.defaultDueCents > 0) ? (cat.defaultDueCents / 100).toFixed(2) : '';
          }
          $('catDueDayInput').innerHTML = buildDueDayOptionsHtml(cat.dueDay, activeYear, activeMonth);
          $('catFreqInput').value = cFreq;
          if (cFreq === 'monthly' || cFreq === 'as_needed') {
            $('catBillMonthWrap').style.display = 'none';
          } else {
            $('catBillMonthInput').innerHTML = buildBillMonthOptionsHtml(cat.billMonth || activeMonth, cFreq);
            $('catBillMonthWrap').style.display = 'block';
          }
          syncCategoryAutoDueVisibility(cat);
          $('catFlexiblePacingInput').checked = Boolean(cat.flexiblePacing);
          const hasPriorRes = Boolean(cat.usePriorReserve);
          $('catUsePriorReserveInput').checked = hasPriorRes;
          syncCategoryReserveVisibility();
          $('catPriorReserveInput').value = cat.priorReserveCents ? (cat.priorReserveCents / 100).toFixed(2) : '';
          if ($('catReserveNoRolloverInput')) $('catReserveNoRolloverInput').checked = Boolean(cat.reserveNoRollover);
          $('catNextYearReserveInput').value = cat.nextYearReserveCents ? (cat.nextYearReserveCents / 100).toFixed(2) : '';
          setCategoryModalMode('standard');
          $('btnDeleteCategory').style.display = 'inline-flex';
          $('modalCategory').classList.add('open');
        }
      }
    });

    $('reserveBucketListContainer').addEventListener('change', async (e) => {
      const startInp = e.target.closest('input[data-res-start-inp]');
      if (startInp) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === startInp.dataset.resStartInp);
        if (!cat) return;
        const parsed = parseMathExpressionToCents(startInp.value);
        if (parsed.error || parsed.cents === null || parsed.cents < 0) {
          showToast(parsed.error || 'Enter a valid non-negative dollar amount.');
          startInp.value = ((cat.priorReserveCents || 0) / 100).toFixed(2);
          return;
        }
        cat.usePriorReserve = true;
        cat.priorReserveCents = parsed.cents;
        await persistState();
        renderAll();
        showToast(`Updated ${cat.name} starting reserve to ${formatCents(parsed.cents)}`);
        return;
      }

      const nextInp = e.target.closest('input[data-res-next-inp]');
      if (nextInp) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === nextInp.dataset.resNextInp);
        if (!cat) return;
        const parsed = parseMathExpressionToCents(nextInp.value);
        if (parsed.error || parsed.cents === null || parsed.cents < 0) {
          showToast(parsed.error || 'Enter a valid non-negative dollar amount.');
          nextInp.value = ((cat.nextYearReserveCents || 0) / 100).toFixed(2);
          return;
        }
        cat.nextYearReserveCents = parsed.cents;
        await persistState();
        renderAll();
        showToast(`Updated ${cat.name} next-year set-aside to ${formatCents(parsed.cents)}/yr`);
      }
    });

    $('btnLockHeader').addEventListener('click', () => {
      lockVaultToGate();
      showToast('Vault locked');
    });
    $('btnLockVaultNow').addEventListener('click', () => {
      lockVaultToGate();
      showToast('Vault locked');
    });

    // ---- Year & Month Selectors (auto-opens Prior-Year Analysis when switching to an empty new year) ----
    $('selectYear').addEventListener('change', (e) => {
      activeYear = e.target.value;
      diagSelectedYear = activeYear;
      renderAll();
      const yrObj = ensureYearObj(activeYear);
      const prevYr = String((parseInt(activeYear, 10) || new Date().getFullYear()) - 1);
      if (
        yrObj.categories.length === 0 &&
        state.years &&
        state.years[prevYr] &&
        state.years[prevYr].categories.length > 0
      ) {
        openYearAnalysisModal(prevYr, activeYear);
      }
    });

    $('selectMonth').addEventListener('change', async (e) => {
      activeMonth = e.target.value;
      diagSelectedMonth = activeMonth;
      if (inspectedOverMonth && inspectedOverMonth !== activeMonth) {
        inspectedOverMonth = null;
      }
      await persistState();
      renderAll();
    });

    $('yearMonthsGrid12').addEventListener('click', async (e) => {
      const tile = e.target.closest('[data-summary-month]');
      if (!tile) return;
      const clickedMonth = tile.dataset.summaryMonth;
      const hasOver = tile.dataset.hasOver === '1';
      activeMonth = clickedMonth;
      $('selectMonth').value = activeMonth;
      if (hasOver) {
        inspectedOverMonth = inspectedOverMonth === clickedMonth ? null : clickedMonth;
      } else {
        inspectedOverMonth = null;
      }
      await persistState();
      renderAll();
    });

    $('mainMonthOverChips').addEventListener('click', (e) => {
      const fyIssueChip = e.target.closest('[data-year-issue-cat-id]');
      if (fyIssueChip) {
        const catId = fyIssueChip.dataset.yearIssueCatId;
        const mKey = fyIssueChip.dataset.yearIssueMonth;
        if (mKey && MONTHS.includes(mKey)) {
          activeMonth = mKey;
          if ($('selectMonth')) $('selectMonth').value = activeMonth;
          if ($('selectMonthCategoriesPage')) $('selectMonthCategoriesPage').value = activeMonth;
        }
        selectedCategoryDetailId = catId || null;
        if (typeof switchTab === 'function') switchTab('categories');
        renderBudgetView();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const chip = e.target.closest('[data-over-chip-month]');
      if (!chip) return;
      const mKey = chip.dataset.overChipMonth;
      inspectedOverMonth = inspectedOverMonth === mKey ? null : mKey;
      renderMonthOverDrilldown(ensureYearObj(activeYear), activeMonth);
    });

    $('btnInspectMonthOver').addEventListener('click', () => {
      showMainMonthDetails = !showMainMonthDetails;
      if (!showMainMonthDetails && inspectedOverMonth === activeMonth) {
        inspectedOverMonth = null;
        $('monthOverDrilldown').style.display = 'none';
      }
      renderBudgetView();
    });

    const btnInspectCats = $('btnInspectMonthOverCats');
    if (btnInspectCats) {
      btnInspectCats.addEventListener('click', () => {
        showMainMonthDetails = !showMainMonthDetails;
        renderBudgetView();
      });
    }

    $('btnCloseOverDrilldown').addEventListener('click', () => {
      inspectedOverMonth = null;
      $('monthOverDrilldown').style.display = 'none';
    });

    $('overDrilldownList').addEventListener('click', (e) => {
      if (e.target.closest('[data-jump-to-loans]')) {
        switchView('view-loans');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

    const btnOpenAllCats = $('btnOpenAllCategoriesMain');
    if (btnOpenAllCats) {
      btnOpenAllCats.addEventListener('click', () => {
        selectedCategoryDetailId = null;
        activeInlinePill = null;
        openReceiptsMenuCatId = null;
        closeCategoryJumpDropdown();
        renderBudgetView();
        switchView('view-categories');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    // Reserve Categories On-Demand Modal
    const closeResCatsModal = () => {
      const m = $('modalReserveCategories');
      if (m) m.classList.remove('open');
    };
    const btnOpenResCats = $('btnOpenReserveCategoriesModal');
    if (btnOpenResCats) {
      btnOpenResCats.addEventListener('click', () => {
        renderReserveBucketView();
        const m = $('modalReserveCategories');
        if (m) m.classList.add('open');
      });
    }
    if ($('btnCloseReserveCategoriesTop')) $('btnCloseReserveCategoriesTop').addEventListener('click', closeResCatsModal);
    if ($('btnCloseReserveCategoriesBottom')) $('btnCloseReserveCategoriesBottom').addEventListener('click', closeResCatsModal);
    if ($('modalReserveCategories')) {
      $('modalReserveCategories').addEventListener('click', (e) => {
        if (e.target === $('modalReserveCategories')) closeResCatsModal();
      });
    }

    // Additional Savings per-category filter chips & live Target Category dropdown readout
    if ($('savCategorySummaryWrap')) {
      $('savCategorySummaryWrap').addEventListener('click', (e) => {
        const chip = e.target.closest('[data-sav-filter-key]');
        if (!chip) return;
        savTransferFilterKey = chip.dataset.savFilterKey || '__ALL__';
        renderReserveBucketView();
      });
    }
    if ($('savTargetCatSelect')) {
      $('savTargetCatSelect').addEventListener('change', () => {
        renderReserveBucketView();
      });
    }

    $('btnBackToBudgetSummary').addEventListener('click', () => {
      selectedCategoryDetailId = null;
      activeInlinePill = null;
      switchView('view-budget');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    $('categorySummaryGrid').addEventListener('click', (e) => {
      const pill = e.target.closest('[data-open-cat-detail]');
      if (!pill) return;
      selectedCategoryDetailId = pill.dataset.openCatDetail;
      activeInlinePill = null;
      openReceiptsMenuCatId = null;
      renderBudgetView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    $('btnCloseCategoryDetail').addEventListener('click', () => {
      selectedCategoryDetailId = null;
      activeInlinePill = null;
      openReceiptsMenuCatId = null;
      renderBudgetView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    $('btnJumpCategoryMenu').addEventListener('click', (e) => {
      e.stopPropagation();
      const dd = $('catJumpDropdown');
      const btn = $('btnJumpCategoryMenu');
      if (!dd) return;
      const isOpen = dd.style.display !== 'none';
      if (isOpen) {
        closeCategoryJumpDropdown();
      } else {
        renderCategoryJumpDropdown();
        dd.style.display = 'flex';
        positionDropdownWithinViewport(dd);
        if (btn) btn.setAttribute('aria-expanded', 'true');
      }
    });

    $('catJumpDropdown').addEventListener('click', (e) => {
      const item = e.target.closest('[data-jump-cat-id]');
      if (!item) return;
      const targetId = item.dataset.jumpCatId;
      selectedCategoryDetailId = targetId === '__ALL__' ? null : targetId;
      activeInlinePill = null;
      openReceiptsMenuCatId = null;
      closeCategoryJumpDropdown();
      renderBudgetView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    $('btnJumpSubItemMenu').addEventListener('click', (e) => {
      e.stopPropagation();
      const dd = $('subItemsJumpDropdown');
      const btn = $('btnJumpSubItemMenu');
      if (!dd) return;
      const isOpen = dd.style.display !== 'none';
      if (isOpen) {
        closeSubItemsJumpDropdown();
      } else {
        dd.style.display = 'flex';
        positionDropdownWithinViewport(dd);
        if (btn) btn.setAttribute('aria-expanded', 'true');
      }
    });

    $('subItemsJumpDropdown').addEventListener('click', (e) => {
      const item = e.target.closest('[data-jump-sub-id]');
      if (!item) return;
      const targetSubId = item.dataset.jumpSubId;
      closeSubItemsJumpDropdown();
      const row = $('subItemsListContainer').querySelector(`[data-subitem-row-id="${CSS.escape(targetSubId)}"]`);
      if (row) {
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        row.classList.remove('is-jump-highlight');
        void row.offsetWidth;
        row.classList.add('is-jump-highlight');
        setTimeout(() => row.classList.remove('is-jump-highlight'), 1600);
      }
    });

    document.addEventListener('click', (e) => {
      const dd = $('catJumpDropdown');
      const bdd = $('budgetCatJumpDropdown');
      if (((dd && dd.style.display !== 'none') || (bdd && bdd.style.display !== 'none')) && !e.target.closest('.cat-jump-wrap')) {
        closeCategoryJumpDropdown();
      }
      const subDd = $('subItemsJumpDropdown');
      if (subDd && subDd.style.display !== 'none' && !e.target.closest('#subItemsJumpWrap')) {
        closeSubItemsJumpDropdown();
      }
      if (openReceiptsMenuCatId && !e.target.closest('[data-receipts-menu-wrap]')) {
        openReceiptsMenuCatId = null;
        renderBudgetView();
      }
    });

    $('btnAddCategoryFromSubpage').addEventListener('click', () => {
      closeCategoryJumpDropdown();
      openAddCategoryModal('standard');
    });

    $('selectMonthCategoriesPage').addEventListener('change', async (e) => {
      activeMonth = e.target.value;
      diagSelectedMonth = activeMonth;
      if (inspectedOverMonth && inspectedOverMonth !== activeMonth) {
        inspectedOverMonth = null;
      }
      await persistState();
      renderAll();
    });

    $('btnPayCreditCardBill').addEventListener('click', async () => {
      const yearObj = ensureYearObj(activeYear);
      const mLabel = MONTH_NAMES[MONTHS.indexOf(activeMonth)] || activeMonth;
      const summary = getYearMonthCreditCardSummary(yearObj, activeMonth);
      if (summary.totalCount === 0) {
        showToast('No unpaid credit card receipts for this month.');
        return;
      }
      const { markedCount, markedCents } = markAllCardReceiptsPaidForMonth(yearObj, activeMonth);
      await persistState();
      renderAll();
      showToast(`Marked ${markedCount} ${mLabel} credit card ${markedCount === 1 ? 'receipt' : 'receipts'} (${formatCents(markedCents)}) as Paid`);
    });

    // ---- Monthly Credit Card Spending Summary Modal Events ----
    $('btnOpenCardSummary').addEventListener('click', () => {
      closeCategoryJumpDropdown();
      openCreditCardSummaryModal();
    });
    const closeCardSummaryModal = () => {
      $('modalCreditCardSummary').classList.remove('open');
    };
    $('btnCloseCardSummaryTop').addEventListener('click', closeCardSummaryModal);
    $('btnCloseCardSummaryBottom').addEventListener('click', closeCardSummaryModal);
    $('modalCreditCardSummary').addEventListener('click', (e) => {
      if (e.target === $('modalCreditCardSummary')) closeCardSummaryModal();
    });

    [$('btnCcFilterAll'), $('btnCcFilterUnpaid')].forEach((btn) => {
      btn.addEventListener('click', () => {
        ccSummaryFilter = btn.dataset.ccSumFilter === 'unpaid' ? 'unpaid' : 'all';
        renderCreditCardSummaryModal();
      });
    });

    if ($('btnCcSortToggle')) {
      $('btnCcSortToggle').addEventListener('click', () => {
        ccSummarySortDir = ccSummarySortDir === 'asc' ? 'desc' : 'asc';
        renderCreditCardSummaryModal();
      });
    }

    // Touch-friendly pointer drag-to-reorder within each day tile
    $('ccSummaryCardsList').addEventListener('pointerdown', (e) => {
      const handle = e.target.closest('[data-cc-drag-handle]');
      if (!handle) return;
      const itemWrap = handle.closest('.cc-day-item-wrap');
      const dayList = itemWrap ? itemWrap.closest('.cc-day-tile-list') : null;
      if (!itemWrap || !dayList) return;
      e.preventDefault();
      e.stopPropagation();

      itemWrap.classList.add('is-dragging');
      const pointerId = e.pointerId;
      if (handle.setPointerCapture) {
        try { handle.setPointerCapture(pointerId); } catch (_) {}
      }

      const onMove = (ev) => {
        ev.preventDefault();
        const siblings = Array.from(dayList.querySelectorAll('.cc-day-item-wrap'));
        for (const sib of siblings) {
          if (sib === itemWrap) continue;
          const rect = sib.getBoundingClientRect();
          const midY = rect.top + rect.height / 2;
          if (ev.clientY < midY && itemWrap.compareDocumentPosition(sib) & Node.DOCUMENT_POSITION_PRECEDING) {
            dayList.insertBefore(itemWrap, sib);
            break;
          } else if (ev.clientY > midY && itemWrap.compareDocumentPosition(sib) & Node.DOCUMENT_POSITION_FOLLOWING) {
            dayList.insertBefore(itemWrap, sib.nextSibling);
            break;
          }
        }
      };

      const onEnd = async () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);
        itemWrap.classList.remove('is-dragging');
        const orderedKeys = Array.from(dayList.querySelectorAll('.cc-day-item-wrap'))
          .map((el) => el.dataset.ccItemKey)
          .filter(Boolean);
        await persistCreditCardDayOrder(orderedKeys);
        renderCreditCardSummaryModal();
      };

      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onEnd);
      window.addEventListener('pointercancel', onEnd);
    });

    $('ccSummaryCardsList').addEventListener('click', async (e) => {
      const moveBtn = e.target.closest('[data-cc-move-dir]');
      if (moveBtn) {
        e.preventDefault();
        e.stopPropagation();
        const dir = parseInt(moveBtn.dataset.ccMoveDir, 10);
        const itemWrap = moveBtn.closest('.cc-day-item-wrap');
        const dayList = itemWrap ? itemWrap.closest('.cc-day-tile-list') : null;
        if (!itemWrap || !dayList || Number.isNaN(dir)) return;
        const rows = Array.from(dayList.querySelectorAll('.cc-day-item-wrap'));
        const curIdx = rows.indexOf(itemWrap);
        const nextIdx = curIdx + dir;
        if (curIdx < 0 || nextIdx < 0 || nextIdx >= rows.length) return;
        const keys = rows.map((el) => el.dataset.ccItemKey).filter(Boolean);
        const [moved] = keys.splice(curIdx, 1);
        keys.splice(nextIdx, 0, moved);
        await persistCreditCardDayOrder(keys);
        renderCreditCardSummaryModal();
        return;
      }

      const jumpRow = e.target.closest('[data-cc-jump-cat]');
      if (jumpRow) {
        const catId = jumpRow.dataset.ccJumpCat;
        const subId = jumpRow.dataset.ccJumpSub || '';
        const entId = jumpRow.dataset.ccJumpEnt;
        closeCardSummaryModal();
        openEditReceiptModal(catId, subId, activeMonth, entId, { returnToCardSummary: true });
        return;
      }

      const pendRow = e.target.closest('[data-cc-pending-cat]');
      if (pendRow) {
        const catId = pendRow.dataset.ccPendingCat;
        const subId = pendRow.dataset.ccPendingSub || '';
        closeCardSummaryModal();
        if (subId) {
          openSubItemsModal(catId, subId);
        } else {
          openEntriesModal(catId);
        }
        return;
      }

      const markBtn = e.target.closest('[data-cc-mark-card-paid]');
      if (!markBtn) return;
      const cardKey = markBtn.dataset.ccMarkCardPaid;
      const cardLabel = markBtn.dataset.ccCardLabel || 'Credit Card';
      const yearObj = ensureYearObj(activeYear);
      const mLabel = MONTH_NAMES[MONTHS.indexOf(activeMonth)] || activeMonth;
      const { markedCount, markedCents } = markSingleCardPaidForMonth(yearObj, activeMonth, cardKey);
      if (markedCount === 0) {
        showToast(`No unpaid ${cardLabel} charges for ${mLabel}.`);
        return;
      }
      await persistState();
      renderAll();
      renderCreditCardSummaryModal();
      showToast(`Marked ${cardLabel} (${formatCents(markedCents)}) as Paid for ${mLabel}`);
    });

    $('btnCcSumMarkAllPaid').addEventListener('click', async () => {
      const yearObj = ensureYearObj(activeYear);
      const mLabel = MONTH_NAMES[MONTHS.indexOf(activeMonth)] || activeMonth;
      const { markedCount, markedCents } = markAllCardReceiptsPaidForMonth(yearObj, activeMonth);
      if (markedCount === 0) {
        showToast('No unpaid credit card charges for this month.');
        return;
      }
      await persistState();
      renderAll();
      renderCreditCardSummaryModal();
      showToast(`Marked all ${markedCount} ${mLabel} card ${markedCount === 1 ? 'receipt' : 'receipts'} (${formatCents(markedCents)}) as Paid`);
    });

    // ---- Previous-Year Analysis & New-Year Adjustment Events ----
    $('btnOpenYearAnalysis').addEventListener('click', () => {
      const btn = $('btnOpenYearAnalysis');
      openYearAnalysisModal(btn.dataset.sourceYear, btn.dataset.targetYear);
    });

    const btnPlanNextEl = $('btnPlanNextYear');
    if (btnPlanNextEl) {
      btnPlanNextEl.addEventListener('click', () => {
        openYearAnalysisModal(btnPlanNextEl.dataset.sourceYear || activeYear, btnPlanNextEl.dataset.targetYear || String((parseInt(activeYear, 10) || new Date().getFullYear()) + 1));
      });
    }

    $('btnCloseYearAnalysis').addEventListener('click', () => {
      $('modalYearAnalysis').classList.remove('open');
    });

    $('analysisSourceYear').addEventListener('change', () => {
      const srcYr = $('analysisSourceYear').value;
      const nextYr = String((parseInt(srcYr, 10) || new Date().getFullYear()) + 1);
      $('analysisTargetYear').value = nextYr;
      analysisActivePreset = 'keep';
      document.querySelectorAll('[data-an-preset]').forEach((b) => {
        b.classList.toggle('active', b.dataset.anPreset === 'keep');
      });
      buildYearAnalysisData(srcYr, nextYr);
    });

    $('analysisTargetYear').addEventListener('input', () => {
      updateYearAnalysisSummaryTiles();
    });

    document.querySelectorAll('[data-an-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyPresetToAnalysisRows(btn.dataset.anPreset);
      });
    });

    if ($('analysisPctInput')) {
      const onAnalysisPctChanged = () => {
        for (const r of analysisRows) {
          if (r.usePct && !r.customFinal) {
            syncAnalysisRowFinal(r);
          }
        }
        renderYearAnalysisModal();
      };
      $('analysisPctInput').addEventListener('input', onAnalysisPctChanged);
      $('analysisPctInput').addEventListener('change', onAnalysisPctChanged);
    }

    if ($('btnUncheckAllAnalysisPct')) {
      $('btnUncheckAllAnalysisPct').addEventListener('click', () => {
        for (const r of analysisRows) {
          r.usePct = false;
          if (!r.customFinal) {
            r.finalCents = r.baseCents;
          }
        }
        renderYearAnalysisModal();
      });
    }

    if ($('analysisIncludePriorReserve')) {
      $('analysisIncludePriorReserve').addEventListener('change', () => {
        updateYearAnalysisSummaryTiles();
      });
    }

    $('analysisCatList').addEventListener('change', (e) => {
      const pctChk = e.target.closest('input[data-an-use-pct]');
      if (pctChk) {
        const idx = parseInt(pctChk.dataset.anUsePct, 10);
        const row = analysisRows[idx];
        if (!row) return;
        row.usePct = Boolean(pctChk.checked);
        row.customFinal = false;
        syncAnalysisRowFinal(row);
        renderYearAnalysisModal();
        return;
      }

      const baseInp = e.target.closest('input[data-an-base-idx]');
      if (baseInp) {
        const idx = parseInt(baseInp.dataset.anBaseIdx, 10);
        const row = analysisRows[idx];
        if (!row) return;
        const parsed = parseMathExpressionToCents(baseInp.value);
        if (parsed.error || parsed.cents === null || parsed.cents < 0) {
          showToast(parsed.error || 'Enter a valid non-negative dollar amount.');
          baseInp.value = String(Math.round(row.baseCents / 100));
          return;
        }
        row.baseCents = Math.round(parsed.cents / 100) * 100;
        if (!row.customFinal) {
          syncAnalysisRowFinal(row);
        }
        renderYearAnalysisModal();
        return;
      }

      const finalInp = e.target.closest('input[data-an-final-idx]');
      if (finalInp) {
        const idx = parseInt(finalInp.dataset.anFinalIdx, 10);
        const row = analysisRows[idx];
        if (!row) return;
        const parsed = parseMathExpressionToCents(finalInp.value);
        if (parsed.error || parsed.cents === null || parsed.cents < 0) {
          showToast(parsed.error || 'Enter a valid non-negative dollar amount.');
          finalInp.value = String(Math.round(row.finalCents / 100));
          return;
        }
        const newFinal = Math.round(parsed.cents / 100) * 100;
        row.finalCents = newFinal;
        const expectedAuto = row.usePct
          ? computeAnalysisPctAmountCents(row.baseCents, getAnalysisPctNumber())
          : row.baseCents;
        row.customFinal = (newFinal !== expectedAuto);
        renderYearAnalysisModal();
      }
    });

    $('analysisCatList').addEventListener('click', (e) => {
      const actBtn = e.target.closest('[data-an-set-actual]');
      if (actBtn) {
        const idx = parseInt(actBtn.dataset.anSetActual, 10);
        const row = analysisRows[idx];
        if (!row) return;
        row.baseCents = Math.round(row.priorSpentCents / 100) * 100;
        row.customFinal = false;
        syncAnalysisRowFinal(row);
        renderYearAnalysisModal();
        return;
      }
      const priorBtn = e.target.closest('[data-an-set-prior]');
      if (priorBtn) {
        const idx = parseInt(priorBtn.dataset.anSetPrior, 10);
        const row = analysisRows[idx];
        if (!row) return;
        row.baseCents = Math.round(row.priorBudgetCents / 100) * 100;
        row.customFinal = false;
        syncAnalysisRowFinal(row);
        renderYearAnalysisModal();
      }
    });

    $('btnSaveYearAnalysis').addEventListener('click', saveYearAnalysisAdjustments);
    // ---- Year-vs-Year Comparison Events ----
    const openCompareDefault = () => {
      const years = Object.keys(state.years || {}).sort();
      const otherYears = years.filter((y) => y !== activeYear);
      const yrA = otherYears.length > 0 ? otherYears[0] : activeYear;
      openYearCompareModal(yrA, activeYear);
    };

    $('btnOpenYearCompare').addEventListener('click', openCompareDefault);
    $('btnOpenYearCompareCharts').addEventListener('click', openCompareDefault);

    $('btnCloseYearCompare').addEventListener('click', () => {
      $('modalYearCompare').classList.remove('open');
    });

    $('btnSwapCompareYears').addEventListener('click', () => {
      const a = $('compareYearA').value;
      const b = $('compareYearB').value;
      $('compareYearA').value = b;
      $('compareYearB').value = a;
      renderYearCompareModal();
    });

    $('compareYearA').addEventListener('change', renderYearCompareModal);
    $('compareYearB').addEventListener('change', renderYearCompareModal);
    $('compareGroupFilter').addEventListener('change', renderYearCompareModal);
    $('compareSortSelect').addEventListener('change', renderYearCompareModal);

    document.querySelectorAll('[data-cmp-scope]').forEach((btn) => {
      btn.addEventListener('click', () => {
        compareScope = btn.dataset.cmpScope;
        document.querySelectorAll('[data-cmp-scope]').forEach((b) => {
          b.classList.toggle('active', b.dataset.cmpScope === compareScope);
        });
        renderYearCompareModal();
      });
    });

    // ---- Budget Category Events (One-Entry Quick Add / Subtract + Drawer + Entries Log) ----
    async function handleQuickEntryAction(catId, isSubtract) {
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === catId);
      if (!cat) return;
      const inp = document.querySelector(`input[data-quick-entry-input="${catId}"]`);
      if (!inp) return;
      const raw = inp.value.trim();
      if (!raw) {
        showToast(`Enter a dollar amount to ${isSubtract ? 'subtract' : 'add'}.`);
        inp.focus();
        return;
      }
      const parsed = parseMathExpressionToCents(raw);
      if (parsed.error || parsed.cents === null || parsed.cents === 0) {
        showToast(parsed.error || 'Enter a non-zero dollar amount.');
        inp.focus();
        return;
      }
      const magCents = Math.abs(parsed.cents);
      const deltaCents = isSubtract ? -magCents : magCents;
      applyDeltaToCategoryMonth(cat, activeMonth, deltaCents, '');
      inp.value = '';
      await persistState();
      renderBudgetView();
      renderLoansView();
      renderIraView();
      if ($('view-charts').classList.contains('active')) renderChartsView();

      const newTotal = cat.monthlyActualsCents[activeMonth] || 0;
      const mShort = MONTH_SHORT[MONTHS.indexOf(activeMonth)];
      showToast(
        isSubtract
          ? `Subtracted −${formatCents(magCents)} from ${cat.name} (${mShort}: ${formatCents(newTotal)})`
          : `Added +${formatCents(magCents)} to ${cat.name} (${mShort}: ${formatCents(newTotal)})`
      );
    }

    ['categoryListContainer', 'loansListContainer'].forEach((listId) => {
      const listEl = $(listId);
      if (!listEl) return;

      listEl.addEventListener('keydown', async (e) => {
        if (e.key === 'Escape' && $('modalReceiptTargetPicker') && $('modalReceiptTargetPicker').classList.contains('open')) {
          closeReceiptTargetPicker();
          return;
        }
        if (e.key === 'Escape' && e.target.closest('[data-inline-editor]')) {
          e.preventDefault();
          activeInlinePill = null;
          renderBudgetView();
          return;
        }
        if (e.key !== 'Enter') return;
        const inlineEditor = e.target.closest('[data-inline-editor]');
        if (inlineEditor) {
          e.preventDefault();
          const saveBtn = inlineEditor.querySelector('.inline-pill-mini-btn.is-save');
          if (saveBtn) saveBtn.click();
          return;
        }
        const inp = e.target.closest('input[data-quick-entry-input]');
        if (!inp) return;
        e.preventDefault();
        await handleQuickEntryAction(inp.dataset.quickEntryInput, false);
      });

      listEl.addEventListener('click', async (e) => {
      // ---- Inline Editable Receipt & Sub-Item Pills (No Pop-Up Needed) ----
      const toggleManageStoresBtn = e.target.closest('[data-toggle-manage-stores]');
      if (toggleManageStoresBtn) {
        const cId = toggleManageStoresBtn.dataset.toggleManageStores;
        managingRecentStoresCatId = managingRecentStoresCatId === cId ? null : cId;
        renderBudgetView();
        return;
      }

      const renameStoreBtn = e.target.closest('[data-rename-store-cat]');
      if (renameStoreBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === renameStoreBtn.dataset.renameStoreCat);
        if (!cat) return;
        const row = renameStoreBtn.closest('[data-store-row]');
        const inp = row ? row.querySelector('[data-store-rename-inp]') : null;
        const oldName = renameStoreBtn.dataset.oldStore;
        const newName = inp ? inp.value.trim() : '';
        if (!newName) {
          showToast('Store name cannot be blank.');
          return;
        }
        if (newName === oldName) {
          showToast('No changes to save.');
          return;
        }
        const count = renameRememberedStoreAcrossCategory(cat, oldName, newName);
        await persistState();
        renderBudgetView();
        showToast(`Renamed "${oldName}" → "${newName}" (${count} ${count === 1 ? 'receipt' : 'receipts'})`);
        return;
      }

      const removeStoreBtn = e.target.closest('[data-remove-store-cat]');
      if (removeStoreBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === removeStoreBtn.dataset.removeStoreCat);
        if (!cat) return;
        const oldName = removeStoreBtn.dataset.oldStore;
        const count = removeRememberedStoreAcrossCategory(cat, oldName);
        await persistState();
        renderBudgetView();
        showToast(`Removed "${oldName}" from Recent list (${count} ${count === 1 ? 'receipt' : 'receipts'} cleared)`);
        return;
      }

      const pickStoreBtn = e.target.closest('[data-pick-store]');
      if (pickStoreBtn) {
        const editor = pickStoreBtn.closest('[data-inline-editor]');
        if (!editor) return;
        const nameInp = editor.querySelector('[data-inl-newent-label], [data-inl-ent-label]');
        const amtInp = editor.querySelector('[data-inl-newent-amt], [data-inl-ent-amt]');
        if (nameInp) nameInp.value = pickStoreBtn.dataset.pickStore;
        if (amtInp) {
          amtInp.focus();
          amtInp.select();
        }
        return;
      }


      const toggleReceiptsMenuBtn = e.target.closest('[data-toggle-receipts-menu]');
      if (toggleReceiptsMenuBtn) {
        e.stopPropagation();
        const cId = toggleReceiptsMenuBtn.dataset.toggleReceiptsMenu;
        openReceiptsMenuCatId = openReceiptsMenuCatId === cId ? null : cId;
        renderBudgetView();
        return;
      }

      const editEntPill = e.target.closest('[data-edit-ent-pill]');
      if (editEntPill) {
        openReceiptsMenuCatId = null;
        activeInlinePill = null;
        renderBudgetView();
        openEditReceiptModal(
          editEntPill.dataset.editEntPill,
          editEntPill.dataset.subId || '',
          activeMonth,
          editEntPill.dataset.entId
        );
        return;
      }

      const newEntPillBtn = e.target.closest('[data-open-new-ent-pill]');
      if (newEntPillBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === newEntPillBtn.dataset.openNewEntPill);
        const firstSub = cat && Array.isArray(cat.subItems) && cat.subItems.length > 0 ? cat.subItems[0].id : null;
        activeInlinePill = {
          kind: 'new-entry',
          catId: newEntPillBtn.dataset.openNewEntPill,
          subId: newEntPillBtn.dataset.subId || firstSub,
          itemId: null
        };
        renderBudgetView();
        setTimeout(() => {
          const inp = document.querySelector('[data-inline-editor="new-entry"] input[data-inl-newent-label]');
          if (inp) inp.focus();
        }, 20);
        return;
      }

      const setPayTypeBtn = e.target.closest('[data-set-paytype]');
      if (setPayTypeBtn) {
        const group = setPayTypeBtn.closest('[data-paytype-group]');
        if (!group) return;
        const chosen = normalizeEntryPayType(setPayTypeBtn.dataset.setPaytype);
        const hiddenInp = group.querySelector('input[type="hidden"]');
        if (hiddenInp) hiddenInp.value = chosen;
        group.querySelectorAll('[data-set-paytype]').forEach((btn) => {
          btn.classList.remove('active-card', 'active-paid', 'active-hsa');
          if (btn.dataset.setPaytype === chosen) {
            btn.classList.add(chosen === 'card' ? 'active-card' : (chosen === 'hsa' ? 'active-hsa' : 'active-paid'));
          }
        });
        const editor = group.closest('[data-inline-editor]');
        const cardWrap = editor ? editor.querySelector('[data-inl-card-wrap]') : null;
        if (cardWrap) cardWrap.style.display = chosen === 'card' ? 'flex' : 'none';
        return;
      }

      const inlPickCardBtn = e.target.closest('[data-inl-pick-card]');
      if (inlPickCardBtn) {
        const cardWrap = inlPickCardBtn.closest('[data-inl-card-wrap]');
        if (!cardWrap) return;
        const chosenCard = inlPickCardBtn.dataset.inlPickCard || '';
        const cardInp = cardWrap.querySelector('[data-inl-ent-card]');
        if (cardInp) cardInp.value = chosenCard;
        cardWrap.querySelectorAll('[data-inl-pick-card]').forEach((b) => {
          b.classList.toggle('is-selected', (b.dataset.inlPickCard || '').toLowerCase() === chosenCard.toLowerCase());
        });
        return;
      }

      const saveEntBtn = e.target.closest('[data-inl-save-ent]');
      if (saveEntBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === saveEntBtn.dataset.inlSaveEnt);
        if (!cat) return;
        const editor = saveEntBtn.closest('[data-inline-editor="entry"]');
        const subId = (saveEntBtn.dataset.subId || (editor && editor.dataset.subId) || '').trim();
        const sub = subId ? getCategorySubItems(cat).find((s) => s.id === subId) : null;
        const entries = sub ? getSubItemMonthEntries(sub, activeMonth) : getMonthEntries(cat, activeMonth);
        const ent = entries.find((x) => x.id === saveEntBtn.dataset.entId);
        if (!ent || !editor) return;
        const newLabel = editor.querySelector('[data-inl-ent-label]').value.trim();
        const rawAmt = editor.querySelector('[data-inl-ent-amt]').value.trim();
        const parsed = parseMathExpressionToCents(rawAmt);
        if (parsed.error || parsed.cents === null) {
          showToast(parsed.error || 'Enter a valid dollar amount.');
          return;
        }
        const payTypeInp = editor.querySelector('[data-inl-ent-paytype]');
        const cardInp = editor.querySelector('[data-inl-ent-card]');
        const noteInp = editor.querySelector('[data-inl-ent-note]');
        ent.label = newLabel;
        if (noteInp) ent.note = noteInp.value.trim();
        ent.amountCents = parsed.cents;
        if (payTypeInp) ent.payType = normalizeEntryPayType(payTypeInp.value);
        if (ent.payType === 'card') {
          ent.wasCard = true;
          if (cardInp) {
            const nextCard = cardInp.value.trim();
            ent.cardName = nextCard;
            if (nextCard) rememberCreditCard(nextCard);
          }
        } else if (ent.payType === 'hsa') {
          ent.wasCard = false;
          ent.cardName = '';
        }
        if (sub) {
          syncSubItemFromEntries(sub, activeMonth);
          syncCategoryFromSubItems(cat);
        } else {
          syncCategoryFromEntries(cat, activeMonth);
        }
        activeInlinePill = null;
        await persistState();
        renderBudgetView();
        renderReserveBucketView();
        renderIraView();
        if ($('view-charts').classList.contains('active')) renderChartsView();
        showToast('Receipt updated');
        return;
      }

      const createEntBtn = e.target.closest('[data-inl-create-ent]');
      if (createEntBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === createEntBtn.dataset.inlCreateEnt);
        if (!cat) return;
        const editor = createEntBtn.closest('[data-inline-editor="new-entry"]');
        if (!editor) return;
        const label = editor.querySelector('[data-inl-newent-label]').value.trim();
        const rawAmt = editor.querySelector('[data-inl-newent-amt]').value.trim();
        const parsed = parseMathExpressionToCents(rawAmt);
        if (parsed.error || parsed.cents === null || parsed.cents === 0) {
          showToast(parsed.error || 'Enter a non-zero dollar amount.');
          return;
        }
        const payTypeInp = editor.querySelector('[data-inl-newent-paytype]');
        const chosenPayType = payTypeInp ? normalizeEntryPayType(payTypeInp.value) : getCategoryDefaultPayType(cat);
        const subSel = editor.querySelector('[data-inl-newent-sub]');
        const targetSubId = subSel ? subSel.value : '';
        const targetSub = targetSubId ? getCategorySubItems(cat).find((s) => s.id === targetSubId) : null;
        if (targetSub) {
          applyDeltaToSubItemMonth(cat, targetSub, activeMonth, parsed.cents, label, chosenPayType);
        } else {
          applyDeltaToCategoryMonth(cat, activeMonth, parsed.cents, label, chosenPayType);
        }
        activeInlinePill = null;
        await persistState();
        renderBudgetView();
        renderIraView();
        if ($('view-charts').classList.contains('active')) renderChartsView();
        showToast(`Added ${label || 'receipt'}${targetSub ? ` (${targetSub.name})` : ''} (${chosenPayType === 'card' ? 'Credit Card - Unpaid' : 'Paid'}): ${formatCents(parsed.cents)}`);
        return;
      }

      const delEntInlineBtn = e.target.closest('[data-inl-del-ent]');
      if (delEntInlineBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === delEntInlineBtn.dataset.inlDelEnt);
        if (!cat) return;
        const editor = delEntInlineBtn.closest('[data-inline-editor="entry"]');
        const subId = (delEntInlineBtn.dataset.subId || (editor && editor.dataset.subId) || '').trim();
        const sub = subId ? getCategorySubItems(cat).find((s) => s.id === subId) : null;
        if (sub) {
          const sEntries = getSubItemMonthEntries(sub, activeMonth);
          sub.monthlyEntries[activeMonth] = sEntries.filter((x) => x.id !== delEntInlineBtn.dataset.entId);
          syncSubItemFromEntries(sub, activeMonth);
          syncCategoryFromSubItems(cat);
        } else {
          const entries = getMonthEntries(cat, activeMonth);
          cat.monthlyEntries[activeMonth] = entries.filter((x) => x.id !== delEntInlineBtn.dataset.entId);
          syncCategoryFromEntries(cat, activeMonth);
        }
        activeInlinePill = null;
        await persistState();
        renderBudgetView();
        renderReserveBucketView();
        renderIraView();
        if ($('view-charts').classList.contains('active')) renderChartsView();
        showToast('Receipt removed');
        return;
      }

      const editSubPill = e.target.closest('[data-edit-sub-pill]');
      if (editSubPill) {
        activeInlinePill = null;
        openSubItemsModal(editSubPill.dataset.editSubPill, editSubPill.dataset.subId);
        return;
      }

      const newSubPillBtn = e.target.closest('[data-open-new-sub-pill]');
      if (newSubPillBtn) {
        activeInlinePill = {
          kind: 'new-sub',
          catId: newSubPillBtn.dataset.openNewSubPill,
          itemId: null
        };
        renderBudgetView();
        setTimeout(() => {
          const inp = document.querySelector('[data-inline-editor="new-sub"] input[data-inl-newsub-name]');
          if (inp) inp.focus();
        }, 20);
        return;
      }

      const inlSubPayBtn = e.target.closest('[data-inl-sub-pay]');
      if (inlSubPayBtn) {
        const editor = inlSubPayBtn.closest('[data-inline-editor="sub"]');
        if (!editor) return;
        const nextMode = normalizePaymentMethod(inlSubPayBtn.dataset.inlPayVal);
        const isAutoNow = nextMode === 'auto';
        const modeInp = editor.querySelector('[data-inl-sub-paymode]');
        if (modeInp) modeInp.value = nextMode;
        editor.querySelectorAll('[data-inl-sub-pay]').forEach((b) => {
          const bAuto = normalizePaymentMethod(b.dataset.inlPayVal) === 'auto';
          b.classList.toggle('active-auto', isAutoNow && bAuto);
          b.classList.toggle('active-manual', !isAutoNow && !bAuto);
          b.setAttribute('aria-pressed', (isAutoNow === bAuto) ? 'true' : 'false');
        });
        const schedWrap = editor.querySelector('[data-inl-sub-sched-wrap]');
        if (schedWrap) schedWrap.style.display = isAutoNow ? 'flex' : 'none';
        const fundedWrap = editor.querySelector('[data-inl-sub-funded-wrap]');
        if (fundedWrap) fundedWrap.style.display = 'flex';
        const bpWrap = editor.querySelector('[data-inl-sub-billpayer-wrap]');
        if (bpWrap) bpWrap.style.display = isAutoNow ? 'none' : 'block';
        const banner = editor.querySelector('[data-inl-sub-sched-banner]');
        const dueLblEl = editor.querySelector('[data-inl-sub-due-lbl]');
        const dueInpEl = editor.querySelector('[data-inl-sub-due]');
        const defInpEl = editor.querySelector('[data-inl-sub-default-due]');
        const isSchedMo = editor.dataset.inlIsSchedMo === '1';
        const isLockedInl = editor.dataset.inlIsLocked === '1';
        let parsedDef = null;
        if (defInpEl && defInpEl.value.trim() !== '') {
          const pd = parseMathExpressionToCents(defInpEl.value.trim());
          if (!pd.error && pd.cents !== null && pd.cents > 0) parsedDef = pd.cents;
        }
        const showBanner = !isLockedInl && isAutoNow && isSchedMo && parsedDef !== null;
        if (banner) {
          banner.style.display = showBanner ? 'flex' : 'none';
          if (showBanner) {
            const hasOvr = dueInpEl && dueInpEl.value.trim() !== '';
            banner.innerHTML = hasOvr
              ? `<span>⚡ Scheduled Auto-Pay: ${formatCents(parsedDef)}</span><span class="inline-pill-sched-hint">Month override active — clear Month Due to revert</span>`
              : `<span>⚡ Scheduled Due: ${formatCents(parsedDef)}</span><span class="inline-pill-sched-hint">Leave Month Due blank to keep scheduled</span>`;
          }
        }
        if (!isLockedInl) {
          if (dueLblEl) dueLblEl.textContent = showBanner ? 'Mo Override' : 'Month Due';
          if (dueInpEl) dueInpEl.placeholder = showBanner ? 'Override' : 'Due';
        }
        return;
      }

      const saveSubInlineBtn = e.target.closest('[data-inl-save-sub]');
      if (saveSubInlineBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === saveSubInlineBtn.dataset.inlSaveSub);
        if (!cat) return;
        const editor = saveSubInlineBtn.closest('[data-inline-editor="sub"]');
        const sub = getCategorySubItems(cat).find((s) => s.id === saveSubInlineBtn.dataset.subId);
        if (!sub || !editor) return;

        const nextName = editor.querySelector('[data-inl-sub-name]').value.trim();
        if (!nextName) {
          showToast('Sub-item name cannot be blank.');
          return;
        }
        const modeInp = editor.querySelector('[data-inl-sub-paymode]');
        const nextPayMode = modeInp ? normalizePaymentMethod(modeInp.value) : normalizePaymentMethod(sub.paymentMethod);

        let nextDefaultDueCents = (sub.defaultDueCents && sub.defaultDueCents > 0) ? Math.round(Number(sub.defaultDueCents)) : null;
        const defDueInp = editor.querySelector('[data-inl-sub-default-due]');
        if (nextPayMode === 'auto' && defDueInp) {
          const rawDef = defDueInp.value.trim();
          if (rawDef === '') {
            nextDefaultDueCents = null;
          } else {
            const pDef = parseMathExpressionToCents(rawDef);
            if (pDef.error || pDef.cents === null || pDef.cents < 0) {
              showToast(pDef.error || 'Enter a valid non-negative Scheduled Auto-Pay amount.');
              return;
            }
            nextDefaultDueCents = pDef.cents > 0 ? pDef.cents : null;
          }
        }

        const saveLock = getReceiptLockInfo(sub, activeMonth, true);
        if (saveLock.isLocked) {
          // Receipt-locked month: keep due & paid strictly derived from logged receipts
          syncSubItemFromEntries(sub, activeMonth);
        } else {
          const rawDue = editor.querySelector('[data-inl-sub-due]').value.trim();
          const rawPaid = editor.querySelector('[data-inl-sub-paid]').value.trim();

          if (!sub.monthlyDueCents) sub.monthlyDueCents = createEmptyMonthMap();
          if (rawDue === '') {
            sub.monthlyDueCents[activeMonth] = null;
          } else {
            const pDue = parseMathExpressionToCents(rawDue);
            if (pDue.error || pDue.cents === null || pDue.cents < 0) {
              showToast(pDue.error || 'Enter a valid Amount Due.');
              return;
            }
            sub.monthlyDueCents[activeMonth] = pDue.cents;
          }

          if (!sub.monthlyActualsCents) sub.monthlyActualsCents = createEmptyMonthMap();
          if (rawPaid === '') {
            sub.monthlyActualsCents[activeMonth] = null;
          } else {
            const pPaid = parseMathExpressionToCents(rawPaid);
            if (pPaid.error || pPaid.cents === null) {
              showToast(pPaid.error || 'Enter a valid Paid amount.');
              return;
            }
            sub.monthlyActualsCents[activeMonth] = pPaid.cents;
          }
        }

        sub.name = nextName;
        sub.paymentMethod = nextPayMode;
        const inlFundedSel = editor.querySelector('[data-inl-sub-funded-by]');
        const inlFundedCardInp = editor.querySelector('[data-inl-sub-funded-card]');
        const inlBpChk = editor.querySelector('[data-inl-sub-bill-payer]');
        sub.autoFundedBy = normalizeAutoFundedBy(inlFundedSel ? inlFundedSel.value : sub.autoFundedBy);
        const rawInlCard = (sub.autoFundedBy === 'card' && inlFundedCardInp)
          ? String(inlFundedCardInp.value || '').trim()
          : '';
        sub.autoFundedCard = rawInlCard === '__ADD_NEW__' ? '' : rawInlCard;
        sub.billPayer = nextPayMode === 'manual' && Boolean(inlBpChk ? inlBpChk.checked : sub.billPayer);
        sub.defaultDueCents = nextDefaultDueCents;
        syncAutoPostedEntryFunding(sub, true, cat, activeMonth);
        processScheduledAutoPays(activeYear);
        const subDueDaySel = editor.querySelector('[data-inl-sub-dueday]');
        if (subDueDaySel) sub.dueDay = normalizeDueDay(subDueDaySel.value);
        const subNoteInp = editor.querySelector('[data-inl-sub-note]');
        if (subNoteInp) sub.note = subNoteInp.value.trim();
        syncCategoryFromSubItems(cat);
        activeInlinePill = null;
        await persistState();
        renderBudgetView();
        renderReserveBucketView();
        renderIraView();
        if ($('view-charts').classList.contains('active')) renderChartsView();
        showToast(`Updated ${nextName}`);
        return;
      }

      const toggleCatBpBtn = e.target.closest('[data-toggle-cat-bp]');
      if (toggleCatBpBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === toggleCatBpBtn.dataset.toggleCatBp);
        if (!cat) return;
        const nextVal = !isBillPayerScheduledForMonth(cat, activeMonth);
        setBillPayerScheduledForMonth(cat, activeMonth, nextVal);
        await persistState();
        renderBudgetView();
        showToast(nextVal ? `${cat.name}: Marked set in Bill Payer` : `${cat.name}: Unchecked Bill Payer`);
        return;
      }

      const toggleInlSubBpBtn = e.target.closest('[data-inl-toggle-sub-bp]');
      if (toggleInlSubBpBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === toggleInlSubBpBtn.dataset.inlToggleSubBp);
        const sub = cat ? getCategorySubItems(cat).find((s) => s.id === toggleInlSubBpBtn.dataset.subId) : null;
        if (!sub) return;
        const nextVal = !isBillPayerScheduledForMonth(sub, activeMonth);
        setBillPayerScheduledForMonth(sub, activeMonth, nextVal);
        await persistState();
        renderBudgetView();
        showToast(nextVal ? `${sub.name}: Marked set in Bill Payer` : `${sub.name}: Unchecked Bill Payer`);
        return;
      }

      const openEditRcptBtn = e.target.closest('[data-open-edit-receipt]');
      if (openEditRcptBtn) {
        const catId = openEditRcptBtn.dataset.openEditReceipt;
        const subId = openEditRcptBtn.dataset.subId || '';
        const entId = openEditRcptBtn.dataset.entId;
        activeInlinePill = null;
        openReceiptsMenuCatId = null;
        renderBudgetView();
        openEditReceiptModal(catId, subId, activeMonth, entId);
        return;
      }

      const openRcptsMenuBtn = e.target.closest('[data-open-receipts-menu]');
      if (openRcptsMenuBtn) {
        e.stopPropagation();
        const catId = openRcptsMenuBtn.dataset.openReceiptsMenu;
        activeInlinePill = null;
        openReceiptsMenuCatId = catId;
        renderBudgetView();
        setTimeout(() => {
          const menuEl = document.querySelector(`[data-receipts-menu="${catId}"]`);
          if (menuEl) menuEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 40);
        return;
      }

      const payDueSubInlineBtn = e.target.closest('[data-inl-paydue-sub]');
      if (payDueSubInlineBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === payDueSubInlineBtn.dataset.inlPaydueSub);
        if (!cat) return;
        const sub = getCategorySubItems(cat).find((s) => s.id === payDueSubInlineBtn.dataset.subId);
        if (!sub) return;
        const subCardInfo = getSubItemMonthCardUnpaidCents(sub, activeMonth);
        if (subCardInfo.count > 0) {
          const subEntries = getSubItemMonthEntries(sub, activeMonth);
          for (const ent of subEntries) {
            if (normalizeEntryPayType(ent.payType) === 'card') {
              ent.payType = 'paid';
            }
          }
          syncSubItemFromEntries(sub, activeMonth);
          syncCategoryFromSubItems(cat);
          activeInlinePill = null;
          await persistState();
          renderBudgetView();
          renderReserveBucketView();
          renderIraView();
          if ($('view-charts').classList.contains('active')) renderChartsView();
          showToast(`${sub.name}: Marked ${formatCents(subCardInfo.unpaidCents)} credit card due as paid`);
          return;
        }
        const subLockNow = getReceiptLockInfo(sub, activeMonth, true);
        if (subLockNow.isLocked) return;
        const dueAmt = getSubItemEffectiveDueCents(sub, activeMonth);
        if (dueAmt !== null && dueAmt !== undefined && dueAmt > 0) {
          if (!sub.monthlyActualsCents) sub.monthlyActualsCents = createEmptyMonthMap();
          sub.monthlyActualsCents[activeMonth] = dueAmt;
          syncCategoryFromSubItems(cat);
          activeInlinePill = null;
          await persistState();
          renderBudgetView();
          renderReserveBucketView();
          renderIraView();
          if ($('view-charts').classList.contains('active')) renderChartsView();
          showToast(`Paid ${sub.name}: ${formatCents(dueAmt)}`);
        }
        return;
      }

      const delSubInlineBtn = e.target.closest('[data-inl-del-sub]');
      if (delSubInlineBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === delSubInlineBtn.dataset.inlDelSub);
        if (!cat) return;
        const subs = getCategorySubItems(cat);
        const sub = subs.find((s) => s.id === delSubInlineBtn.dataset.subId);
        if (!sub) return;
        if (!confirm(`Delete sub-item "${sub.name}"?`)) return;
        cat.subItems = subs.filter((s) => s.id !== sub.id);
        syncCategoryFromSubItems(cat);
        activeInlinePill = null;
        await persistState();
        renderBudgetView();
        renderIraView();
        if ($('view-charts').classList.contains('active')) renderChartsView();
        showToast(`Deleted ${sub.name}`);
        return;
      }

      const createSubInlineBtn = e.target.closest('[data-inl-create-sub]');
      if (createSubInlineBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === createSubInlineBtn.dataset.inlCreateSub);
        if (!cat) return;
        const editor = createSubInlineBtn.closest('[data-inline-editor="new-sub"]');
        if (!editor) return;
        const name = editor.querySelector('[data-inl-newsub-name]').value.trim();
        if (!name) {
          showToast('Enter a sub-item name.');
          return;
        }
        const rawDue = editor.querySelector('[data-inl-newsub-due]').value.trim();
        const rawPaid = editor.querySelector('[data-inl-newsub-paid]').value.trim();
        const dueMap = createEmptyMonthMap();
        const paidMap = createEmptyMonthMap();

        if (rawDue !== '') {
          const pDue = parseMathExpressionToCents(rawDue);
          if (pDue.error || pDue.cents === null || pDue.cents < 0) {
            showToast(pDue.error || 'Enter a valid Amount Due.');
            return;
          }
          dueMap[activeMonth] = pDue.cents;
        }
        if (rawPaid !== '') {
          const pPaid = parseMathExpressionToCents(rawPaid);
          if (pPaid.error || pPaid.cents === null) {
            showToast(pPaid.error || 'Enter a valid Paid amount.');
            return;
          }
          paidMap[activeMonth] = pPaid.cents;
        }

        const newSubNoteInp = editor.querySelector('[data-inl-newsub-note]');
        getCategorySubItems(cat).push({
          id: uid('sub'),
          note: newSubNoteInp ? newSubNoteInp.value.trim() : '',
          name,
          paymentMethod: 'manual',
          frequency: 'monthly',
          billMonth: null,
          dueDay: null,
          monthlyDueCents: dueMap,
          monthlyActualsCents: paidMap
        });
        syncCategoryFromSubItems(cat);
        activeInlinePill = null;
        await persistState();
        renderBudgetView();
        renderIraView();
        if ($('view-charts').classList.contains('active')) renderChartsView();
        showToast(`Added ${name}`);
        return;
      }

      const inlAuditBtn = e.target.closest('[data-inl-toggle-sub-audit]');
      if (inlAuditBtn) {
        const sId = inlAuditBtn.dataset.inlToggleSubAudit;
        if (expandedSubItemAudits.has(sId)) expandedSubItemAudits.delete(sId);
        else expandedSubItemAudits.add(sId);
        renderBudgetView();
        return;
      }

      if (e.target.closest('[data-inl-cancel]')) {
        activeInlinePill = null;
        managingRecentStoresCatId = null;
        renderBudgetView();
        return;
      }


      const quickAddBtn = e.target.closest('[data-quick-add]');
      if (quickAddBtn) {
        await handleQuickEntryAction(quickAddBtn.dataset.quickAdd, false);
        return;
      }

      const quickSubBtn = e.target.closest('[data-quick-sub]');
      if (quickSubBtn) {
        await handleQuickEntryAction(quickSubBtn.dataset.quickSub, true);
        return;
      }

      const financeBtn = e.target.closest('[data-open-finance]');
      if (financeBtn) {
        openFinanceModal(financeBtn.dataset.openFinance);
        return;
      }

      const entriesBtn = e.target.closest('[data-open-entries]');
      if (entriesBtn) {
        openEntriesModal(entriesBtn.dataset.openEntries);
        return;
      }

      const quickAnalyzeBtn = e.target.closest('[data-quick-analyze]');
      if (quickAnalyzeBtn) {
        openYearAnalysisModal(quickAnalyzeBtn.dataset.quickAnalyze, quickAnalyzeBtn.dataset.quickTarget);
        return;
      }

      const catRcptBtn = e.target.closest('[data-cat-add-receipt]');
      if (catRcptBtn) {
        openGlobalReceiptModal(catRcptBtn.dataset.catAddReceipt, null);
        return;
      }

      const subBtn = e.target.closest('[data-open-subitems]');
      if (subBtn) {
        openSubItemsModal(subBtn.dataset.openSubitems);
        return;
      }

      const toggleBtn = e.target.closest('[data-toggle-drawer]');
      if (toggleBtn) {
        const id = toggleBtn.dataset.toggleDrawer;
        if (expandedCards.has(id)) expandedCards.delete(id);
        else expandedCards.add(id);
        renderBudgetView();
        return;
      }

      const jumpCell = e.target.closest('[data-jump-month]');
      if (jumpCell) {
        activeMonth = jumpCell.dataset.jumpMonth;
        renderAll();
        return;
      }

      const editBtn = e.target.closest('[data-edit-cat]');
      if (editBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === editBtn.dataset.editCat);
        if (!cat) return;
        populateCategoryGroupSelect(cat.group || 'Essential Living');
        $('modalCatTitle').textContent = 'Edit Category';
        $('catEditId').value = cat.id;
        $('catNameInput').value = cat.name;
        if ($('catDescNoteInput')) $('catDescNoteInput').value = cat.description || '';
        $('catAnnualInput').value = ((cat.annualBudgetCents || 0) / 100).toFixed(2);
        if (isLoanCategory(cat)) {
          const p = cat.financePlan;
          $('catFinPrincipalInput').value = (p.principalCents / 100).toFixed(2);
          $('catFinAprInput').value = String(p.apr ?? 0);
          $('catFinTermInput').value = String(p.termMonths || 18);
          $('catFinWarnInput').value = String(p.warnMonths ?? 3);
          $('catFinStartMonthInput').innerHTML = MONTHS.map(
            (mk, idx) => `<option value="${mk}">${MONTH_NAMES[idx]}</option>`
          ).join('');
          $('catFinStartMonthInput').value = normalizeBillMonth(p.startMonth) || activeMonth;
          $('catFinStartYearInput').value = String(p.startYear || activeYear);
          $('catFinPayMethodInput').value = normalizePaymentMethod(cat.paymentMethod);
          $('catFinDueDayInput').innerHTML = buildDueDayOptionsHtml(cat.dueDay, activeYear, activeMonth);
          $('catFinOverrideInput').value = p.overridePaymentCents ? (p.overridePaymentCents / 100).toFixed(2) : '';
          $('catFinAnnualInput').value = ((cat.annualBudgetCents || 0) / 100).toFixed(2);
          if ($('catFinPaidFromHsaInput')) $('catFinPaidFromHsaInput').checked = Boolean(p.paidFromHsa);
          setCategoryModalMode('finance');
        } else {
          const cFreq = normalizeFrequency(cat.frequency);
          $('catDefaultPayTypeInput').value = getCategoryDefaultPayType(cat);
          $('catPayMethodInput').value = normalizePaymentMethod(cat.paymentMethod);
          if ($('catAutoFundedByInput')) $('catAutoFundedByInput').value = normalizeAutoFundedBy(cat.autoFundedBy);
          if ($('catAutoFundedCardInput')) {
            const curCatCard = String(cat.autoFundedCard || '').trim();
            $('catAutoFundedCardInput').innerHTML = buildCreditCardOptionsHtml(curCatCard);
            $('catAutoFundedCardInput').value = curCatCard;
          }
          if ($('catBillPayerInput')) $('catBillPayerInput').checked = Boolean(cat.billPayer);
          syncCatAutoFundedByUI();
          if ($('catDefaultDueInput')) {
            $('catDefaultDueInput').value = (cat.defaultDueCents && cat.defaultDueCents > 0) ? (cat.defaultDueCents / 100).toFixed(2) : '';
          }
          $('catDueDayInput').innerHTML = buildDueDayOptionsHtml(cat.dueDay, activeYear, activeMonth);
          $('catFreqInput').value = cFreq;
          if (cFreq === 'monthly' || cFreq === 'as_needed') {
            $('catBillMonthWrap').style.display = 'none';
          } else {
            $('catBillMonthInput').innerHTML = buildBillMonthOptionsHtml(cat.billMonth || activeMonth, cFreq);
            $('catBillMonthWrap').style.display = 'block';
          }
          syncCategoryAutoDueVisibility(cat);
          $('catFlexiblePacingInput').checked = Boolean(cat.flexiblePacing);
          const hasPriorRes = Boolean(cat.usePriorReserve);
          $('catUsePriorReserveInput').checked = hasPriorRes;
          syncCategoryReserveVisibility();
          $('catPriorReserveInput').value = cat.priorReserveCents ? (cat.priorReserveCents / 100).toFixed(2) : '';
          if ($('catReserveNoRolloverInput')) $('catReserveNoRolloverInput').checked = Boolean(cat.reserveNoRollover);
          $('catNextYearReserveInput').value = cat.nextYearReserveCents ? (cat.nextYearReserveCents / 100).toFixed(2) : '';
          setCategoryModalMode('standard');
        }
        $('btnDeleteCategory').style.display = 'inline-flex';
        $('modalCategory').classList.add('open');
        setTimeout(() => $('catNameInput').focus(), 60);
        return;
      }

      const clearBtn = e.target.closest('[data-clear-month]');
      if (clearBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === clearBtn.dataset.clearMonth);
        if (!cat) return;
        const subs = getCategorySubItems(cat);
        if (subs.length > 0) {
          for (const sub of subs) {
            if (sub.monthlyActualsCents) sub.monthlyActualsCents[activeMonth] = null;
            if (sub.monthlyDueCents) sub.monthlyDueCents[activeMonth] = null;
          }
          syncCategoryFromSubItems(cat);
        } else {
          cat.monthlyActualsCents[activeMonth] = null;
          if (cat.monthlyDueCents) cat.monthlyDueCents[activeMonth] = null;
          if (cat.monthlyEntries) delete cat.monthlyEntries[activeMonth];
        }
        if (cat.notes) delete cat.notes[activeMonth];
        await persistState();
        renderBudgetView();
        renderIraView();
        renderLoansView();
        if ($('view-charts').classList.contains('active')) renderChartsView();
        showToast(`Cleared ${MONTH_SHORT[MONTHS.indexOf(activeMonth)]} for ${cat.name}`);
      }
    });
    });

    // ---- Month Entries / Receipts Log Modal Events ----
    $('btnCloseEntriesModal').addEventListener('click', () => {
      $('modalMonthEntries').classList.remove('open');
    });
    // ---- Financing / Installment Loan & Zero-Interest Payoff Modal Events ----
    $('btnCloseFinanceModal').addEventListener('click', () => {
      $('modalItemFinance').classList.remove('open');
    });

    [
      'finPrincipalInput',
      'finAprInput',
      'finTermMonthsInput',
      'finWarnMonthsInput',
      'finStartMonthInput',
      'finStartYearInput',
      'finOverridePaymentInput'
    ].forEach((id) => {
      const el = $(id);
      if (el) {
        el.addEventListener('input', renderFinanceModalPreview);
        el.addEventListener('change', renderFinanceModalPreview);
      }
    });

    $('btnSaveFinancePlan').addEventListener('click', async () => {
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('finCatId').value);
      if (!cat) return;

      const parsedPrin = parseMathExpressionToCents($('finPrincipalInput').value);
      if (parsedPrin.error || !parsedPrin.cents || parsedPrin.cents <= 0) {
        showToast(parsedPrin.error || 'Enter a valid purchase or loan principal amount.');
        $('finPrincipalInput').focus();
        return;
      }
      const termMonths = Math.trunc(Number($('finTermMonthsInput').value) || 0);
      if (termMonths < 1 || termMonths > 360) {
        showToast('Enter a valid term between 1 and 360 months.');
        $('finTermMonthsInput').focus();
        return;
      }
      const draft = readDraftFinancePlanFromInputs();
      if (!draft) return;

      cat.financePlan = draft;

      if (draft.syncAmountDue) {
        const status = computeFinancePlanStatus(draft, activeYear, activeMonth);
        if (status && !status.isBeforeStart && !status.isCompletedAfterEnd && status.currentRow.paymentCents > 0) {
          if (!cat.monthlyDueCents) cat.monthlyDueCents = createEmptyMonthMap();
          cat.monthlyDueCents[activeMonth] = status.currentRow.paymentCents;
        }
      }

      $('modalItemFinance').classList.remove('open');
      await persistState();
      renderBudgetView();
      renderLoansView();
      showToast(`Saved financing plan for ${cat.name}`);
    });

    $('btnRemoveFinancePlan').addEventListener('click', async () => {
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('finCatId').value);
      if (!cat) return;
      if (!confirm(`Remove the financing plan from "${cat.name}"?`)) return;
      delete cat.financePlan;
      $('modalItemFinance').classList.remove('open');
      await persistState();
      renderBudgetView();
      renderLoansView();
      showToast(`Removed financing plan from ${cat.name}`);
    });


    async function handleModalEntryAddOrSub(isSubtract) {
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('entriesCatId').value);
      if (!cat) return;
      const label = $('newEntryLabel').value.trim();
      const raw = $('newEntryAmount').value.trim();
      if (!raw) {
        showToast(`Enter an amount to ${isSubtract ? 'subtract' : 'add'}.`);
        $('newEntryAmount').focus();
        return;
      }
      const parsed = parseMathExpressionToCents(raw);
      if (parsed.error || parsed.cents === null || parsed.cents === 0) {
        showToast(parsed.error || 'Enter a non-zero dollar amount.');
        $('newEntryAmount').focus();
        return;
      }
      const magCents = Math.abs(parsed.cents);
      const deltaCents = isSubtract ? -magCents : magCents;
      applyDeltaToCategoryMonth(cat, activeMonth, deltaCents, label);
      $('newEntryLabel').value = '';
      $('newEntryAmount').value = '';
      await persistState();
      renderEntriesModal(cat);
      renderBudgetView();
      renderLoansView();
      renderLoansView();
      renderIraView();
      if ($('view-charts').classList.contains('active')) renderChartsView();
      showToast(isSubtract ? `Subtracted −${formatCents(magCents)}` : `Added +${formatCents(magCents)}`);
      $('newEntryAmount').focus();
    }

    $('btnModalAddEntry').addEventListener('click', () => handleModalEntryAddOrSub(false));
    $('btnModalSubEntry').addEventListener('click', () => handleModalEntryAddOrSub(true));
    $('newEntryAmount').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleModalEntryAddOrSub(false);
      }
    });

    $('entriesListContainer').addEventListener('change', async (e) => {
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('entriesCatId').value);
      if (!cat) return;
      const entries = getMonthEntries(cat, activeMonth);

      const labelInp = e.target.closest('input[data-ent-label]');
      if (labelInp) {
        const ent = entries.find((x) => x.id === labelInp.dataset.entLabel);
        if (!ent) return;
        ent.label = labelInp.value.trim();
        await persistState();
        showToast('Receipt note saved');
        return;
      }

      const amtInp = e.target.closest('input[data-ent-amt]');
      if (amtInp) {
        const ent = entries.find((x) => x.id === amtInp.dataset.entAmt);
        if (!ent) return;
        const parsed = parseMathExpressionToCents(amtInp.value);
        if (parsed.error || parsed.cents === null) {
          showToast(parsed.error || 'Enter a valid dollar amount.');
          amtInp.value = ((ent.amountCents || 0) / 100).toFixed(2);
          return;
        }
        ent.amountCents = parsed.cents;
        syncCategoryFromEntries(cat, activeMonth);
        await persistState();
        renderEntriesModal(cat);
        renderBudgetView();
        renderReserveBucketView();
        renderIraView();
        if ($('view-charts').classList.contains('active')) renderChartsView();
        showToast('Entry amount updated');
      }
    });

    $('entriesListContainer').addEventListener('click', async (e) => {
      const editBtn = e.target.closest('[data-ent-edit]');
      if (editBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('entriesCatId').value);
        if (!cat || isLoanCategory(cat)) return;
        const entId = editBtn.dataset.entEdit;
        $('modalMonthEntries').classList.remove('open');
        openEditReceiptModal(cat.id, '', activeMonth, entId, { returnToEntriesCatId: cat.id });
        return;
      }

      const delBtn = e.target.closest('[data-ent-del]');
      if (!delBtn) return;
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('entriesCatId').value);
      if (!cat) return;
      const entries = getMonthEntries(cat, activeMonth);
      const ent = entries.find((x) => x.id === delBtn.dataset.entDel);
      if (!ent) return;

      if (ent.isAutoPosted) {
        if (!cat.autoPostSuppressedMonths) cat.autoPostSuppressedMonths = {};
        cat.autoPostSuppressedMonths[activeMonth] = true;
      }
      cat.monthlyEntries[activeMonth] = entries.filter((x) => x.id !== ent.id);
      syncCategoryFromEntries(cat, activeMonth);
      await persistState();
      renderEntriesModal(cat);
      renderBudgetView();
      renderReserveBucketView();
      renderLoansView();
      renderIraView();
      if ($('view-charts').classList.contains('active')) renderChartsView();
      showToast(`Removed ${formatCents(ent.amountCents)} entry`);
    });

    // Item Bill Schedule & Payment controls inside modalMonthEntries
    if ($('itemBillBox')) {
      $('itemBillBox').addEventListener('click', async (e) => {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('entriesCatId').value);
        if (!cat) return;
        const editRcptBtn = e.target.closest('[data-entries-edit-rcpt]');
        if (editRcptBtn) {
          const entId = editRcptBtn.dataset.entriesEditRcpt;
          $('modalMonthEntries').classList.remove('open');
          openEditReceiptModal(cat.id, '', activeMonth, entId, { returnToEntriesCatId: cat.id });
          return;
        }
        if (e.target.closest('[data-entries-scroll-rcpts]')) {
          const listEl = $('entriesListContainer');
          if (listEl) listEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        if (e.target.closest('[data-entries-mark-card-paid]')) {
          const btn = $('btnItemPayDue');
          if (btn) btn.click();
        }
      });
    }

    $('itemDueAmountInput').addEventListener('change', async () => {
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('entriesCatId').value);
      if (!cat) return;
      if (!isLoanCategory(cat) && getCategorySubItems(cat).length === 0 && getReceiptLockInfo(cat, activeMonth, false).isLocked) {
        showToast('Edit receipts directly to update Amount Due.');
        renderEntriesModal(cat);
        return;
      }
      const raw = $('itemDueAmountInput').value.trim();
      if (!cat.monthlyDueCents) cat.monthlyDueCents = createEmptyMonthMap();
      if (raw === '') {
        cat.monthlyDueCents[activeMonth] = null;
      } else {
        const parsed = parseMathExpressionToCents(raw);
        if (parsed.error || parsed.cents === null || parsed.cents < 0) {
          showToast(parsed.error || 'Enter a valid non-negative amount due.');
          renderEntriesModal(cat);
          return;
        }
        cat.monthlyDueCents[activeMonth] = parsed.cents;
      }
      await persistState();
      renderEntriesModal(cat);
      renderBudgetView();
      renderLoansView();
      showToast(raw === '' && normalizePaymentMethod(cat.paymentMethod) === 'auto' && cat.defaultDueCents > 0 && getCategorySubItems(cat).length === 0
        ? `${cat.name}: reverted to Scheduled Auto-Pay (${formatCents(cat.defaultDueCents)})`
        : 'Amount Due updated');
    });

    if ($('itemDefaultDueInput')) {
      $('itemDefaultDueInput').addEventListener('change', async () => {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('entriesCatId').value);
        if (!cat || isLoanCategory(cat) || getCategorySubItems(cat).length > 0) return;
        const raw = $('itemDefaultDueInput').value.trim();
        if (raw === '') {
          cat.defaultDueCents = null;
        } else {
          const parsed = parseMathExpressionToCents(raw);
          if (parsed.error || parsed.cents === null || parsed.cents < 0) {
            showToast(parsed.error || 'Enter a valid non-negative Scheduled Auto-Pay amount.');
            renderEntriesModal(cat);
            return;
          }
          cat.defaultDueCents = parsed.cents > 0 ? parsed.cents : null;
        }
        syncAutoPostedEntryFunding(cat, false, null, activeMonth);
        processScheduledAutoPays(activeYear);
        await persistState();
        renderEntriesModal(cat);
        renderBudgetView();
        showToast(cat.defaultDueCents
          ? `${cat.name}: Scheduled Auto-Pay set to ${formatCents(cat.defaultDueCents)}`
          : `${cat.name}: Scheduled Auto-Pay cleared`);
      });
    }

    async function setItemDirectPaidCents(cat, paidCents) {
      if (!cat.monthlyActualsCents) cat.monthlyActualsCents = createEmptyMonthMap();
      const entries = getMonthEntries(cat, activeMonth);
      const hsaEntries = entries.filter((x) => normalizeEntryPayType(x.payType) === 'hsa');
      const nonHsaEntries = entries.filter((x) => normalizeEntryPayType(x.payType) !== 'hsa');
      if (paidCents === null) {
        cat.monthlyActualsCents[activeMonth] = null;
        cat.monthlyEntries[activeMonth] = hsaEntries;
      } else {
        if (nonHsaEntries.length <= 1) {
          const prev = nonHsaEntries[0];
          const updated = {
            id: prev ? prev.id : uid('ent'),
            amountCents: paidCents,
            label: (prev && prev.label) || 'Payment',
            note: (prev && prev.note) || '',
            payType: prev ? normalizeEntryPayType(prev.payType) : 'paid',
            cardName: (prev && prev.cardName) || '',
            wasCard: Boolean(prev && prev.wasCard)
          };
          cat.monthlyEntries[activeMonth] = [...hsaEntries, updated];
        } else {
          const curNonHsaSum = nonHsaEntries.reduce((s, x) => s + (x.amountCents || 0), 0);
          const diff = paidCents - curNonHsaSum;
          if (diff !== 0) {
            cat.monthlyEntries[activeMonth] = [
              ...hsaEntries,
              ...nonHsaEntries,
              {
                id: uid('ent'),
                amountCents: diff,
                label: 'Payment Adjustment',
                payType: 'paid'
              }
            ];
          }
        }
        cat.monthlyActualsCents[activeMonth] = paidCents;
      }
      await persistState();
      renderEntriesModal(cat);
      renderBudgetView();
      renderReserveBucketView();
      renderLoansView();
      renderIraView();
      if ($('view-charts').classList.contains('active')) renderChartsView();
    }

    $('itemPaidAmountInput').addEventListener('change', async () => {
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('entriesCatId').value);
      if (!cat) return;
      if (!isLoanCategory(cat) && getCategorySubItems(cat).length === 0 && getReceiptLockInfo(cat, activeMonth, false).isLocked) {
        showToast('Edit receipts directly to update Paid.');
        renderEntriesModal(cat);
        return;
      }
      const raw = $('itemPaidAmountInput').value.trim();
      if (raw === '') {
        await setItemDirectPaidCents(cat, null);
        showToast('Paid cleared');
        return;
      }
      const parsed = parseMathExpressionToCents(raw);
      if (parsed.error || parsed.cents === null || parsed.cents < 0) {
        showToast(parsed.error || 'Enter a valid non-negative paid amount.');
        renderEntriesModal(cat);
        return;
      }
      await setItemDirectPaidCents(cat, parsed.cents);
      showToast(`Paid ${formatCents(parsed.cents)} recorded`);
    });

    $('btnItemPayDue').addEventListener('click', async () => {
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('entriesCatId').value);
      if (!cat) return;
      const dueInfo = getCategoryEffectiveDueInfo(cat, activeMonth);
      if (dueInfo.source === 'card' && dueInfo.cardUnpaidCents > 0) {
        const entries = getMonthEntries(cat, activeMonth);
        for (const ent of entries) {
          if (normalizeEntryPayType(ent.payType) === 'card') {
            ent.payType = 'paid';
          }
        }
        syncCategoryFromEntries(cat, activeMonth);
        await persistState();
        renderEntriesModal(cat);
        renderBudgetView();
        renderReserveBucketView();
        renderLoansView();
        renderIraView();
        if ($('view-charts').classList.contains('active')) renderChartsView();
        showToast(`Marked ${formatCents(dueInfo.cardUnpaidCents)} credit card due as paid`);
        return;
      }
      const dueVal = dueInfo.dueCents;
      if (dueVal === null || dueVal === undefined || dueVal <= 0) return;
      await setItemDirectPaidCents(cat, dueVal);
      showToast(`Marked ${formatCents(dueVal)} paid`);
    });

    [$('btnItemPayAuto'), $('btnItemPayManual')].forEach((btn) => {
      btn.addEventListener('click', async () => {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('entriesCatId').value);
        if (!cat) return;
        const nextMode = normalizePaymentMethod(btn.dataset.itemPay);
        if (normalizePaymentMethod(cat.paymentMethod) === nextMode) return;
        cat.paymentMethod = nextMode;
        if (nextMode === 'auto') {
          syncAutoPostedEntryFunding(cat, false, null, activeMonth);
          processScheduledAutoPays(activeYear);
        }
        await persistState();
        renderEntriesModal(cat);
        renderBudgetView();
        showToast(`${cat.name}: ${nextMode === 'auto' ? 'Auto-Payment' : 'Manual Payment'}`);
      });
    });

    $('itemDueDaySelect').addEventListener('change', async () => {
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('entriesCatId').value);
      if (!cat) return;
      cat.dueDay = normalizeDueDay($('itemDueDaySelect').value);
      await persistState();
      renderEntriesModal(cat);
      renderBudgetView();
      renderLoansView();
      const dueLbl = formatDueDateForMonth(cat.dueDay, activeYear, activeMonth);
      showToast(dueLbl ? `${cat.name} due date set to ${dueLbl}` : `Cleared due date for ${cat.name}`);
    });

    $('itemFreqSelect').addEventListener('change', async () => {
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('entriesCatId').value);
      if (!cat) return;
      const nextFreq = normalizeFrequency($('itemFreqSelect').value);
      cat.frequency = nextFreq;
      if (nextFreq === 'monthly' || nextFreq === 'as_needed') {
        cat.billMonth = null;
      } else if (!cat.billMonth) {
        cat.billMonth = activeMonth;
      }
      await persistState();
      renderEntriesModal(cat);
      renderBudgetView();
      renderLoansView();
      showToast(`${cat.name}: ${FREQ_LABELS[nextFreq] || 'Monthly'} billing`);
    });

    $('itemBillMonthSelect').addEventListener('change', async () => {
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('entriesCatId').value);
      if (!cat) return;
      cat.billMonth = normalizeBillMonth($('itemBillMonthSelect').value) || activeMonth;
      await persistState();
      renderEntriesModal(cat);
      renderBudgetView();
      renderLoansView();
      const mIdxB = MONTHS.indexOf(cat.billMonth);
      showToast(`${cat.name}: Billing month set to ${mIdxB >= 0 ? MONTH_NAMES[mIdxB] : cat.billMonth}`);
    });

    $('newSubItemFreq').addEventListener('change', () => {
      const freq = normalizeFrequency($('newSubItemFreq').value);
      const bmSel = $('newSubItemBillMonth');
      if (freq === 'monthly' || freq === 'as_needed') {
        bmSel.style.display = 'none';
      } else {
        bmSel.innerHTML = buildBillMonthOptionsHtml(bmSel.value || activeMonth, freq);
        bmSel.style.display = 'block';
      }
    });

    $('catUsePriorReserveInput').addEventListener('change', () => {
      syncCategoryReserveVisibility();
      if ($('catUsePriorReserveInput').checked) {
        setTimeout(() => $('catPriorReserveInput').focus(), 40);
      }
    });

    function syncCategoryAutoDueVisibility(editingCat = null) {
      const wrap = $('catDefaultDueWrap');
      const subNote = $('catDefaultDueSubNote');
      const pmSel = $('catPayMethodInput');
      const isAuto = Boolean(pmSel && normalizePaymentMethod(pmSel.value) === 'auto');
      let catObj = editingCat;
      if (!catObj && $('catEditId') && $('catEditId').value) {
        catObj = ensureYearObj(activeYear).categories.find((c) => c.id === $('catEditId').value) || null;
      }
      const hasSubs = Boolean(catObj && getCategorySubItems(catObj).length > 0);
      if (wrap) wrap.style.display = (isAuto && !hasSubs) ? 'flex' : 'none';
      if (subNote) subNote.style.display = (isAuto && hasSubs) ? 'block' : 'none';
    }

    if ($('catPayMethodInput')) {
      $('catPayMethodInput').addEventListener('change', () => syncCategoryAutoDueVisibility());
    }

    $('catFreqInput').addEventListener('change', () => {
      const freq = normalizeFrequency($('catFreqInput').value);
      const wrap = $('catBillMonthWrap');
      const bmSel = $('catBillMonthInput');
      if (freq === 'monthly' || freq === 'as_needed') {
        wrap.style.display = 'none';
      } else {
        bmSel.innerHTML = buildBillMonthOptionsHtml(bmSel.value || activeMonth, freq);
        wrap.style.display = 'block';
      }
    });

    // ---- Sub-Items Modal Events ----
    $('btnCloseSubItems').addEventListener('click', () => {
      closeSubItemsJumpDropdown();
      $('modalSubItems').classList.remove('open');
    });
    if ($('newSubItemPayMethod')) {
      $('newSubItemPayMethod').addEventListener('change', syncNewSubItemAutoDueUI);
    }

    $('btnAddSubItem').addEventListener('click', async () => {
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('subItemsCatId').value);
      if (!cat) return;
      const name = $('newSubItemName').value.trim();
      if (!name) {
        showToast('Enter a name for the sub-item (e.g., Power, Phone).');
        $('newSubItemName').focus();
        return;
      }

      const rawDue = $('newSubItemDueAmount').value.trim();
      let dueCents = null;
      if (rawDue !== '') {
        const parsedDue = parseMathExpressionToCents(rawDue);
        if (parsedDue.error || parsedDue.cents < 0) {
          showToast(parsedDue.error || 'Enter a valid non-negative Amount Due.');
          return;
        }
        dueCents = parsedDue.cents;
      }

      const rawAmt = $('newSubItemAmount').value.trim();
      let amtCents = null;
      if (rawAmt !== '') {
        const parsed = parseMathExpressionToCents(rawAmt);
        if (parsed.error || parsed.cents < 0) {
          showToast(parsed.error || 'Enter a valid non-negative Paid amount.');
          return;
        }
        amtCents = parsed.cents;
      }

      const payMethod = normalizePaymentMethod($('newSubItemPayMethod').value);
      const autoFundedBy = normalizeAutoFundedBy($('newSubItemAutoFundedBy') ? $('newSubItemAutoFundedBy').value : 'bank');
      const rawNewSubCard = (autoFundedBy === 'card' && $('newSubItemAutoFundedCard'))
        ? $('newSubItemAutoFundedCard').value.trim()
        : '';
      const autoFundedCard = rawNewSubCard === '__ADD_NEW__' ? '' : rawNewSubCard;
      const billPayer = payMethod === 'manual' && Boolean($('newSubItemBillPayer') && $('newSubItemBillPayer').checked);
      const dueDay = normalizeDueDay($('newSubItemDueDay').value);
      const frequency = normalizeFrequency($('newSubItemFreq').value);
      const billMonth = (frequency === 'monthly' || frequency === 'as_needed')
        ? null
        : (normalizeBillMonth($('newSubItemBillMonth').value) || activeMonth);

      const subs = getCategorySubItems(cat);
      const dueMap = createEmptyMonthMap();
      const defaultDueCents = (payMethod === 'auto' && dueCents !== null && dueCents > 0)
        ? dueCents
        : null;
      // For scheduled Auto-Pay sub-items, store the initial value as defaultDueCents so every scheduled month displays it
      // (and updating Scheduled Auto-Pay updates all non-overridden months cleanly). Manual & As-Needed stay per-month.
      if (dueCents !== null && !(payMethod === 'auto' && frequency !== 'as_needed')) {
        dueMap[activeMonth] = dueCents;
      }
      const monthMap = createEmptyMonthMap();
      if (amtCents !== null) monthMap[activeMonth] = amtCents;

      const subNote = ($('newSubItemNote') ? $('newSubItemNote').value : '').trim();
      subs.push({
        id: uid('sub'),
        name,
        note: subNote,
        paymentMethod: payMethod,
        autoFundedBy,
        autoFundedCard,
        billPayer,
        frequency,
        billMonth,
        dueDay,
        defaultDueCents,
        monthlyDueCents: dueMap,
        monthlyActualsCents: monthMap
      });

      syncCategoryFromSubItems(cat);
      $('newSubItemName').value = '';
      if ($('newSubItemNote')) $('newSubItemNote').value = '';
      $('newSubItemDueAmount').value = '';
      $('newSubItemAmount').value = '';
      $('newSubItemPayMethod').value = 'manual';
    if ($('newSubItemAutoFundedBy')) $('newSubItemAutoFundedBy').value = 'bank';
    if ($('newSubItemBillPayer')) $('newSubItemBillPayer').checked = false;
    if ($('newSubItemAutoFundedCard')) {
      $('newSubItemAutoFundedCard').innerHTML = buildCreditCardOptionsHtml('');
      $('newSubItemAutoFundedCard').value = '';
    }
      syncNewSubItemAutoDueUI();
      $('newSubItemDueDay').value = '';
      $('newSubItemFreq').value = 'monthly';
      $('newSubItemBillMonth').style.display = 'none';
      processScheduledAutoPays(activeYear);
      await persistState();
      renderSubItemsModal(cat);
      renderBudgetView();
      renderLoansView();
      renderIraView();
      if ($('view-charts').classList.contains('active')) renderChartsView();
      showToast(`Added "${name}" to ${cat.name}`);
      $('newSubItemName').focus();
    });

    $('newSubItemAmount').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('btnAddSubItem').click();
    });

    $('subItemsListContainer').addEventListener('change', async (e) => {
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('subItemsCatId').value);
      if (!cat) return;
      const subs = getCategorySubItems(cat);

      const nameInp = e.target.closest('input[data-sub-name]');
      if (nameInp) {
        const sub = subs.find((s) => s.id === nameInp.dataset.subName);
        if (!sub) return;
        const trimmed = nameInp.value.trim();
        if (!trimmed) {
          nameInp.value = sub.name;
          showToast('Sub-item name cannot be blank.');
          return;
        }
        sub.name = trimmed;
        await persistState();
        renderBudgetView();
        showToast(`Renamed to "${trimmed}"`);
        return;
      }

      const noteInp = e.target.closest('input[data-sub-note]');
      if (noteInp) {
        const sub = subs.find((s) => s.id === noteInp.dataset.subNote);
        if (!sub) return;
        sub.note = noteInp.value.trim();
        await persistState();
        renderBudgetView();
        showToast('Sub-item note saved');
        return;
      }

      const freqSel = e.target.closest('select[data-sub-freq]');
      if (freqSel) {
        const sub = subs.find((s) => s.id === freqSel.dataset.subFreq);
        if (!sub) return;
        const nextFreq = normalizeFrequency(freqSel.value);
        sub.frequency = nextFreq;
        if (nextFreq === 'monthly' || nextFreq === 'as_needed') {
          sub.billMonth = null;
        } else if (!sub.billMonth) {
          sub.billMonth = activeMonth;
        }
        syncCategoryFromSubItems(cat);
        await persistState();
        renderSubItemsModal(cat);
        renderBudgetView();
        showToast(`${sub.name}: ${FREQ_LABELS[nextFreq] || 'Monthly'} billing`);
        return;
      }

      const billMoSel = e.target.closest('select[data-sub-billmo]');
      if (billMoSel) {
        const sub = subs.find((s) => s.id === billMoSel.dataset.subBillmo);
        if (!sub) return;
        sub.billMonth = normalizeBillMonth(billMoSel.value) || activeMonth;
        syncCategoryFromSubItems(cat);
        await persistState();
        renderSubItemsModal(cat);
        renderBudgetView();
        const mIdxB = MONTHS.indexOf(sub.billMonth);
        showToast(`${sub.name}: Billing month set to ${mIdxB >= 0 ? MONTH_NAMES[mIdxB] : sub.billMonth}`);
        return;
      }

      const dueSel = e.target.closest('select[data-sub-dueday]');
      if (dueSel) {
        const sub = subs.find((s) => s.id === dueSel.dataset.subDueday);
        if (!sub) return;
        sub.dueDay = normalizeDueDay(dueSel.value);
        await persistState();
        renderSubItemsModal(cat);
        renderBudgetView();
        const dueLbl = formatDueDateForMonth(sub.dueDay, activeYear, activeMonth);
        showToast(dueLbl ? `${sub.name} due date set to ${dueLbl}` : `Cleared due date for ${sub.name}`);
        return;
      }

      const defDueInp = e.target.closest('input[data-sub-default-due]');
      if (defDueInp) {
        const sub = subs.find((s) => s.id === defDueInp.dataset.subDefaultDue);
        if (!sub) return;
        const raw = defDueInp.value.trim();
        if (raw === '') {
          sub.defaultDueCents = null;
        } else {
          const parsed = parseMathExpressionToCents(raw);
          if (parsed.error || parsed.cents === null || parsed.cents < 0) {
            showToast(parsed.error || 'Enter a valid non-negative Scheduled Auto-Pay amount.');
            renderSubItemsModal(cat);
            return;
          }
          sub.defaultDueCents = parsed.cents > 0 ? parsed.cents : null;
        }
        processScheduledAutoPays(activeYear);
        syncCategoryFromSubItems(cat);
        await persistState();
        renderSubItemsModal(cat);
        renderBudgetView();
        showToast(sub.defaultDueCents ? `${sub.name}: Scheduled Auto-Pay set to ${formatCents(sub.defaultDueCents)}` : `${sub.name}: Scheduled Auto-Pay cleared`);
        return;
      }

      const dueAmtInp = e.target.closest('input[data-sub-due-amt]');
      if (dueAmtInp) {
        const sub = subs.find((s) => s.id === dueAmtInp.dataset.subDueAmt);
        if (!sub) return;
        if (getReceiptLockInfo(sub, activeMonth, true).isLocked) {
          showToast('Edit receipts directly to update Amount Due.');
          renderSubItemsModal(cat);
          return;
        }
        const raw = dueAmtInp.value.trim();
        if (!sub.monthlyDueCents) sub.monthlyDueCents = createEmptyMonthMap();
        if (raw === '') {
          sub.monthlyDueCents[activeMonth] = null;
        } else {
          const parsed = parseMathExpressionToCents(raw);
          if (parsed.error || parsed.cents === null || parsed.cents < 0) {
            showToast(parsed.error || 'Enter a valid non-negative Amount Due.');
            renderSubItemsModal(cat);
            return;
          }
          sub.monthlyDueCents[activeMonth] = parsed.cents;
        }
        syncCategoryFromSubItems(cat);
        await persistState();
        renderSubItemsModal(cat);
        renderBudgetView();
        showToast(raw === '' && normalizePaymentMethod(sub.paymentMethod) === 'auto' && sub.defaultDueCents > 0
          ? `${sub.name}: reverted to Scheduled Auto-Pay (${formatCents(sub.defaultDueCents)})`
          : `${sub.name} Amount Due updated`);
        return;
      }

      const amtInp = e.target.closest('input[data-sub-amt]');
      if (amtInp) {
        const sub = subs.find((s) => s.id === amtInp.dataset.subAmt);
        if (!sub) return;
        if (getReceiptLockInfo(sub, activeMonth, true).isLocked) {
          showToast('Edit receipts directly to update Paid.');
          renderSubItemsModal(cat);
          return;
        }
        const parsed = parseMathExpressionToCents(amtInp.value);
        if (parsed.error) {
          showToast(parsed.error);
          renderSubItemsModal(cat);
          return;
        }
        if (!sub.monthlyActualsCents) sub.monthlyActualsCents = createEmptyMonthMap();
        sub.monthlyActualsCents[activeMonth] = parsed.cents;
        syncCategoryFromSubItems(cat);
        await persistState();
        renderSubItemsModal(cat);
        renderBudgetView();
        renderReserveBucketView();
        renderIraView();
        if ($('view-charts').classList.contains('active')) renderChartsView();
        showToast(parsed.cents !== null ? `${sub.name}: Paid ${formatCents(parsed.cents)}` : `${sub.name}: Paid cleared`);
      }
    });

    $('subItemsListContainer').addEventListener('click', async (e) => {
      const addSubRcptBtn = e.target.closest('[data-sub-add-receipt]');
      if (addSubRcptBtn) {
        const catId = addSubRcptBtn.dataset.subAddReceipt;
        const subId = addSubRcptBtn.dataset.subId || null;
        closeSubItemsJumpDropdown();
        $('modalSubItems').classList.remove('open');
        openGlobalReceiptModal(catId, subId, { returnToSubItemsCatId: catId });
        return;
      }

      const editRcptBtn = e.target.closest('[data-submodal-edit-rcpt]');
      if (editRcptBtn) {
        const catId = editRcptBtn.dataset.submodalEditRcpt;
        const subId = editRcptBtn.dataset.subId || '';
        const entId = editRcptBtn.dataset.entId;
        closeSubItemsJumpDropdown();
        $('modalSubItems').classList.remove('open');
        openEditReceiptModal(catId, subId, activeMonth, entId, { returnToSubItemsCatId: catId });
        return;
      }

      const openRcptsBtn = e.target.closest('[data-submodal-open-rcpts]');
      if (openRcptsBtn) {
        const catId = openRcptsBtn.dataset.submodalOpenRcpts;
        closeSubItemsJumpDropdown();
        $('modalSubItems').classList.remove('open');
        selectedCategoryDetailId = catId;
        openReceiptsMenuCatId = catId;
        if (!$('view-categories').classList.contains('active')) {
          switchView('view-categories');
        }
        renderBudgetView();
        setTimeout(() => {
          const menuEl = document.querySelector(`[data-receipts-menu="${catId}"]`);
          if (menuEl) menuEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 40);
        return;
      }

      const payDueBtn = e.target.closest('[data-sub-pay-due]');
      if (payDueBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('subItemsCatId').value);
        if (!cat) return;
        const subs = getCategorySubItems(cat);
        const sub = subs.find((s) => s.id === payDueBtn.dataset.subPayDue);
        if (!sub) return;
        const subCardInfo = getSubItemMonthCardUnpaidCents(sub, activeMonth);
        if (subCardInfo.count > 0) {
          const subEntries = getSubItemMonthEntries(sub, activeMonth);
          for (const ent of subEntries) {
            if (normalizeEntryPayType(ent.payType) === 'card') {
              ent.payType = 'paid';
            }
          }
          syncSubItemFromEntries(sub, activeMonth);
          syncCategoryFromSubItems(cat);
          await persistState();
          renderSubItemsModal(cat);
          renderBudgetView();
          renderReserveBucketView();
          renderIraView();
          if ($('view-charts').classList.contains('active')) renderChartsView();
          showToast(`${sub.name}: Marked ${formatCents(subCardInfo.unpaidCents)} credit card due as paid`);
          return;
        }
        const dueVal = getSubItemEffectiveDueCents(sub, activeMonth);
        if (dueVal === null || dueVal === undefined || dueVal <= 0) return;
        if (!sub.monthlyActualsCents) sub.monthlyActualsCents = createEmptyMonthMap();
        sub.monthlyActualsCents[activeMonth] = dueVal;
        syncCategoryFromSubItems(cat);
        await persistState();
        renderSubItemsModal(cat);
        renderBudgetView();
        renderReserveBucketView();
        renderIraView();
        if ($('view-charts').classList.contains('active')) renderChartsView();
        showToast(`${sub.name}: Marked ${formatCents(dueVal)} paid`);
        return;
      }

      const payBtn = e.target.closest('[data-sub-pay]');
      if (payBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('subItemsCatId').value);
        if (!cat) return;
        const subs = getCategorySubItems(cat);
        const sub = subs.find((s) => s.id === payBtn.dataset.subPay);
        if (!sub) return;
        const nextMode = normalizePaymentMethod(payBtn.dataset.payVal);
        if (normalizePaymentMethod(sub.paymentMethod) === nextMode) return;
        sub.paymentMethod = nextMode;
        if (nextMode === 'auto') {
          expandedSubItemSummaries.add(sub.id);
          processScheduledAutoPays(activeYear);
        }
        syncCategoryFromSubItems(cat);
        await persistState();
        renderSubItemsModal(cat);
        renderBudgetView();
        showToast(`${sub.name}: ${nextMode === 'auto' ? 'Auto-Payment' : 'Manual Payment'}`);
        return;
      }

      const toggleAuditBtn = e.target.closest('[data-toggle-sub-audit]');
      if (toggleAuditBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('subItemsCatId').value);
        if (!cat) return;
        const sId = toggleAuditBtn.dataset.toggleSubAudit;
        if (expandedSubItemAudits.has(sId)) expandedSubItemAudits.delete(sId);
        else expandedSubItemAudits.add(sId);
        renderSubItemsModal(cat);
        return;
      }

      const jumpMoBtn = e.target.closest('[data-submodal-jump-month]');
      if (jumpMoBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('subItemsCatId').value);
        if (!cat) return;
        activeMonth = jumpMoBtn.dataset.submodalJumpMonth;
        renderYearAndMonthSelectors();
        renderSubItemsModal(cat);
        renderBudgetView();
        renderReserveBucketView();
        renderLoansView();
        renderIraView();
        if ($('view-charts').classList.contains('active')) renderChartsView();
        return;
      }

      const editSubSumBtn = e.target.closest('[data-sub-edit-summary]');
      if (editSubSumBtn) {
        const sId = editSubSumBtn.dataset.subEditSummary;
        expandedSubItemSummaries.add(sId);
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('subItemsCatId').value);
        if (cat) {
          renderSubItemsModal(cat);
          const det = $('subItemsListContainer').querySelector(`details[data-sub-summary-id="${CSS.escape(sId)}"]`);
          if (det) {
            det.open = true;
            det.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }
        return;
      }

      const delBtn = e.target.closest('[data-sub-del]');
      if (!delBtn) return;
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('subItemsCatId').value);
      if (!cat) return;
      const subs = getCategorySubItems(cat);
      const sub = subs.find((s) => s.id === delBtn.dataset.subDel);
      if (!sub) return;
      if (!confirm(`Delete "${sub.name}" from ${cat.name}? Its amounts will be removed from the rolled-up totals.`)) return;

      cat.subItems = subs.filter((s) => s.id !== sub.id);
      if (cat.subItems.length > 0) {
        syncCategoryFromSubItems(cat);
      } else {
        cat.monthlyActualsCents = createEmptyMonthMap();
      }
      await persistState();
      renderSubItemsModal(cat);
      renderBudgetView();
      renderLoansView();
      renderIraView();
      if ($('view-charts').classList.contains('active')) renderChartsView();
      showToast(`Deleted "${sub.name}"`);
    });

    // ---- Add / Edit Category Modal (Budget Category OR Loan / 0% Financing Item) ----
    function setCategoryModalMode(mode) {
      const isFin = mode === 'finance';
      $('catEntryMode').value = isFin ? 'finance' : 'standard';
      $('btnCatModeStandard').classList.toggle('active', !isFin);
      $('btnCatModeFinance').classList.toggle('active', isFin);
      $('catStandardFields').style.display = isFin ? 'none' : 'block';
      $('catFinanceFields').style.display = isFin ? 'block' : 'none';
      $('catNameLabel').textContent = isFin ? 'Item / Loan Name' : 'Category Name';
      $('catNameInput').placeholder = isFin ? 'e.g., Refrigerator (0% Promo), Auto Loan' : 'e.g., Utilities';
      const isEdit = Boolean($('catEditId').value);
      $('modalCatTitle').textContent = isEdit
        ? (isFin ? 'Edit Loan / 0% Financing' : 'Edit Budget Category')
        : (isFin ? 'Add Loan / 0% Financing' : 'Add Budget Category');
      $('btnSaveCategory').textContent = isFin ? 'Save Loan / 0% Item' : 'Save Category';
      if (isFin) updateCatModalFinancePreview();
    }

    function updateCatModalFinancePreview() {
      const parsedPrin = parseMathExpressionToCents($('catFinPrincipalInput').value);
      const principalCents = (!parsedPrin.error && parsedPrin.cents && parsedPrin.cents > 0) ? parsedPrin.cents : 0;
      const apr = Math.max(0, Number($('catFinAprInput').value) || 0);
      const termMonths = Math.max(0, Math.min(360, Math.trunc(Number($('catFinTermInput').value) || 0)));
      const warnMonths = Math.max(0, Math.min(36, Math.trunc(Number($('catFinWarnInput').value) || 0)));
      const startMonth = normalizeBillMonth($('catFinStartMonthInput').value) || activeMonth;
      const rawYr = ($('catFinStartYearInput').value || '').trim();
      const startYear = /^\d{4}$/.test(rawYr) ? rawYr : activeYear;
      const parsedOv = parseMathExpressionToCents($('catFinOverrideInput').value);
      const overridePaymentCents = (!parsedOv.error && parsedOv.cents && parsedOv.cents > 0) ? parsedOv.cents : null;

      if (!principalCents || !termMonths) {
        $('catFinPrevMonthly').textContent = '$0.00';
        $('catFinPrevTotalInt').textContent = '$0.00';
        $('catFinPrevTotalCost').textContent = '$0.00';
        $('catFinPrevPayoff').textContent = '—';
        return;
      }

      const status = computeFinancePlanStatus(
        { principalCents, apr, termMonths, warnMonths, startMonth, startYear, overridePaymentCents },
        startYear,
        startMonth
      );
      if (!status) return;
      $('catFinPrevMonthly').textContent = formatCents(status.paymentCents);
      $('catFinPrevTotalInt').textContent = formatCents(status.totalInterestCents);
      $('catFinPrevTotalCost').textContent = formatCents(status.totalRepaymentCents);
      $('catFinPrevPayoff').textContent = `${status.payoffLabel} (${status.termMonths}m)`;
    }

    function openAddCategoryModal(defaultMode = 'standard') {
      const defaultGrp = defaultMode === 'finance' ? 'Loans & 0% Financing' : 'Essential Living';
      populateCategoryGroupSelect(defaultGrp);
      $('catEditId').value = '';
      $('catNameInput').value = '';
      if ($('catDescNoteInput')) $('catDescNoteInput').value = '';
      $('catAnnualInput').value = '';
      $('catDefaultPayTypeInput').value = 'card';
      $('catPayMethodInput').value = 'manual';
      if ($('catAutoFundedByInput')) $('catAutoFundedByInput').value = 'bank';
      if ($('catAutoFundedCardInput')) {
        $('catAutoFundedCardInput').innerHTML = buildCreditCardOptionsHtml('');
        $('catAutoFundedCardInput').value = '';
      }
      if ($('catBillPayerInput')) $('catBillPayerInput').checked = false;
      syncCatAutoFundedByUI();
      if ($('catDefaultDueInput')) $('catDefaultDueInput').value = '';
      syncCategoryAutoDueVisibility(null);
      $('catDueDayInput').innerHTML = buildDueDayOptionsHtml(null, activeYear, activeMonth);
      $('catFreqInput').value = 'monthly';
      $('catBillMonthWrap').style.display = 'none';
      $('catFlexiblePacingInput').checked = false;
      $('catUsePriorReserveInput').checked = false;
      syncCategoryReserveVisibility();
      $('catPriorReserveInput').value = '';
      if ($('catReserveNoRolloverInput')) $('catReserveNoRolloverInput').checked = false;
      $('catNextYearReserveInput').value = '';

      // Reset financing fields
      $('catFinPrincipalInput').value = '';
      $('catFinAprInput').value = '0';
      $('catFinTermInput').value = '18';
      $('catFinWarnInput').value = '3';
      $('catFinStartMonthInput').innerHTML = MONTHS.map(
        (mk, idx) => `<option value="${mk}">${MONTH_NAMES[idx]}</option>`
      ).join('');
      $('catFinStartMonthInput').value = activeMonth;
      $('catFinStartYearInput').value = activeYear;
      $('catFinPayMethodInput').value = 'auto';
      $('catFinDueDayInput').innerHTML = buildDueDayOptionsHtml(15, activeYear, activeMonth);
      $('catFinOverrideInput').value = '';
      $('catFinAnnualInput').value = '';
      if ($('catFinPaidFromHsaInput')) $('catFinPaidFromHsaInput').checked = false;

      setCategoryModalMode(defaultMode);
      $('btnDeleteCategory').style.display = 'none';
      $('modalCategory').classList.add('open');
      setTimeout(() => {
        $('catNameInput').focus();
      }, 60);
    }

    const btnAddCatMain = $('btnAddCategory');
    if (btnAddCatMain) {
      btnAddCatMain.addEventListener('click', () => {
        const startInFinance = $('view-loans').classList.contains('active');
        openAddCategoryModal(startInFinance ? 'finance' : 'standard');
      });
    }
    $('btnAddLoanFromTab').addEventListener('click', () => openAddCategoryModal('finance'));

    $('btnToggleLoanCalc').addEventListener('click', () => {
      const body = $('loanCalcBody');
      const isHidden = body.style.display === 'none';
      body.style.display = isHidden ? 'block' : 'none';
      $('btnToggleLoanCalc').textContent = isHidden ? 'Hide' : 'Show';
    });

    ['calcLoanPrincipal', 'calcLoanApr', 'calcLoanTerm'].forEach((id) => {
      const el = $(id);
      if (el) {
        el.addEventListener('input', updateLoanPreCalculator);
        el.addEventListener('change', updateLoanPreCalculator);
      }
    });

    $('btnConvertCalcToLoan').addEventListener('click', () => {
      const prinVal = $('calcLoanPrincipal').value.trim();
      const aprVal = $('calcLoanApr').value.trim();
      const termVal = $('calcLoanTerm').value.trim();
      openAddCategoryModal('finance');
      if (prinVal) $('catFinPrincipalInput').value = prinVal;
      if (aprVal !== '') $('catFinAprInput').value = aprVal;
      if (termVal) $('catFinTermInput').value = termVal;
      updateCatModalFinancePreview();
      $('catNameInput').focus();
    });

    [$('btnCatModeStandard'), $('btnCatModeFinance')].forEach((btn) => {
      btn.addEventListener('click', () => setCategoryModalMode(btn.dataset.catMode));
    });

    [
      'catFinPrincipalInput',
      'catFinAprInput',
      'catFinTermInput',
      'catFinWarnInput',
      'catFinStartMonthInput',
      'catFinStartYearInput',
      'catFinOverrideInput'
    ].forEach((id) => {
      const el = $(id);
      if (el) {
        el.addEventListener('input', updateCatModalFinancePreview);
        el.addEventListener('change', updateCatModalFinancePreview);
      }
    });

    const catGroupSel = $('catGroupSelect');
    if (catGroupSel) {
      catGroupSel.addEventListener('change', () => syncCategoryGroupCustomVisibility(true));
    }
    $('btnCloseCatModal').addEventListener('click', () => $('modalCategory').classList.remove('open'));
    $('btnSaveCategory').addEventListener('click', async () => {
      const mode = $('catEntryMode').value || 'standard';
      const rawSelGroup = $('catGroupSelect') ? $('catGroupSelect').value : '';
      let group = '';
      if (rawSelGroup === '__NEW__') {
        group = ($('catGroupCustomInput') ? $('catGroupCustomInput').value : '').trim();
        if (!group) {
          showToast('Enter a name for the new group / section.');
          if ($('catGroupCustomInput')) $('catGroupCustomInput').focus();
          return;
        }
      } else {
        group = rawSelGroup.trim() || (mode === 'finance' ? 'Loans & 0% Financing' : 'General');
      }
      const name = $('catNameInput').value.trim();
      const catDescription = ($('catDescNoteInput') ? $('catDescNoteInput').value : '').trim();
      const yearObj = ensureYearObj(activeYear);
      const editId = $('catEditId').value;

      if (mode === 'finance') {
        const parsedPrin = parseMathExpressionToCents($('catFinPrincipalInput').value);
        if (!name || parsedPrin.error || !parsedPrin.cents || parsedPrin.cents <= 0) {
          showToast(parsedPrin.error || 'Enter an item/loan name and valid principal amount.');
          return;
        }
        const termMonths = Math.trunc(Number($('catFinTermInput').value) || 0);
        if (termMonths < 1 || termMonths > 360) {
          showToast('Enter a valid term between 1 and 360 months.');
          return;
        }
        const apr = Math.max(0, Number($('catFinAprInput').value) || 0);
        const warnMonths = Math.max(0, Math.min(36, Math.trunc(Number($('catFinWarnInput').value) || 0)));
        const startMonth = normalizeBillMonth($('catFinStartMonthInput').value) || activeMonth;
        const rawYr = ($('catFinStartYearInput').value || '').trim();
        const startYear = /^\d{4}$/.test(rawYr) ? rawYr : activeYear;
        const payMethod = normalizePaymentMethod($('catFinPayMethodInput').value);
        const dueDay = normalizeDueDay($('catFinDueDayInput').value);
        const parsedOv = parseMathExpressionToCents($('catFinOverrideInput').value);
        const overridePaymentCents = (!parsedOv.error && parsedOv.cents && parsedOv.cents > 0) ? parsedOv.cents : null;

        const plan = {
          principalCents: parsedPrin.cents,
          apr,
          termMonths,
          warnMonths,
          startMonth,
          startYear,
          overridePaymentCents,
          syncAmountDue: true,
          paidFromHsa: Boolean($('catFinPaidFromHsaInput') && $('catFinPaidFromHsaInput').checked)
        };

        const finStatus = computeFinancePlanStatus(plan, activeYear, activeMonth);
        const parsedAnnual = XlsxEngine.parseCurrencyToCents($('catFinAnnualInput').value);
        let annualCents = parsedAnnual !== null && parsedAnnual >= 0 ? parsedAnnual : 0;
        if (parsedAnnual === null && finStatus) {
          // Sum scheduled payments falling inside activeYear
          annualCents = finStatus.schedule
            .filter((r) => r.yearStr === activeYear)
            .reduce((s, r) => s + r.paymentCents, 0);
        }

        if (editId) {
          const cat = yearObj.categories.find((c) => c.id === editId);
          if (cat) {
            cat.group = group;
            cat.name = name;
            cat.description = catDescription;
            cat.annualBudgetCents = annualCents;
            cat.paymentMethod = payMethod;
            cat.dueDay = dueDay;
            cat.financePlan = plan;
            if (finStatus && !finStatus.isBeforeStart && !finStatus.isCompletedAfterEnd && finStatus.currentRow.paymentCents > 0) {
              if (!cat.monthlyDueCents) cat.monthlyDueCents = createEmptyMonthMap();
              cat.monthlyDueCents[activeMonth] = finStatus.currentRow.paymentCents;
            }
          }
        } else {
          const monthlyDueMap = createEmptyMonthMap();
          if (finStatus) {
            for (const row of finStatus.schedule) {
              if (row.yearStr === activeYear && row.paymentCents > 0) {
                monthlyDueMap[row.monthKey] = row.paymentCents;
              }
            }
          }
          yearObj.categories.push({
            id: uid('cat'),
            name,
            description: catDescription,
            group,
            annualBudgetCents: annualCents,
            paymentMethod: payMethod,
            frequency: 'monthly',
            billMonth: null,
            dueDay,
            rollover: false,
            financePlan: plan,
            monthlyDueCents: monthlyDueMap,
            monthlyActualsCents: createEmptyMonthMap(),
            subItems: [],
            notes: {}
          });
        }

        $('modalCategory').classList.remove('open');
        await persistState();
        renderAll();
        switchView('view-loans');
        showToast(editId ? `Updated "${name}"` : `Added "${name}" to Loans / 0% tab`);
        return;
      }

      // Standard Budget Category
      const annualCents = XlsxEngine.parseCurrencyToCents($('catAnnualInput').value);
      const defaultPayType = normalizeEntryPayType($('catDefaultPayTypeInput').value);
      const payMethod = normalizePaymentMethod($('catPayMethodInput').value);
      const autoFundedBy = normalizeAutoFundedBy($('catAutoFundedByInput') ? $('catAutoFundedByInput').value : 'bank');
      const rawCatCard = (autoFundedBy === 'card' && $('catAutoFundedCardInput')) ? $('catAutoFundedCardInput').value.trim() : '';
      const autoFundedCard = rawCatCard === '__ADD_NEW__' ? '' : rawCatCard;
      const billPayer = payMethod === 'manual' && Boolean($('catBillPayerInput') && $('catBillPayerInput').checked);
      const dueDay = normalizeDueDay($('catDueDayInput').value);
      const frequency = normalizeFrequency($('catFreqInput').value);
      const billMonth = (frequency === 'monthly' || frequency === 'as_needed')
        ? null
        : (normalizeBillMonth($('catBillMonthInput').value) || activeMonth);
      const existingEditCat = editId ? yearObj.categories.find((c) => c.id === editId) : null;
      const existingHasSubs = Boolean(existingEditCat && getCategorySubItems(existingEditCat).length > 0);
      let resolvedDefaultDueCents = (existingEditCat && existingEditCat.defaultDueCents && existingEditCat.defaultDueCents > 0)
        ? Math.round(Number(existingEditCat.defaultDueCents))
        : null;
      if (payMethod === 'auto' && !existingHasSubs && $('catDefaultDueInput')) {
        const rawDefDue = $('catDefaultDueInput').value.trim();
        if (rawDefDue === '') {
          resolvedDefaultDueCents = null;
        } else {
          const parsedDef = parseMathExpressionToCents(rawDefDue);
          if (parsedDef.error || parsedDef.cents === null || parsedDef.cents < 0) {
            showToast(parsedDef.error || 'Enter a valid non-negative Scheduled Auto-Pay amount.');
            return;
          }
          resolvedDefaultDueCents = parsedDef.cents > 0 ? parsedDef.cents : null;
        }
      }
      const rollover = false;
      const usePriorReserve = $('catUsePriorReserveInput').checked;
      const reserveNoRollover = usePriorReserve && Boolean($('catReserveNoRolloverInput') && $('catReserveNoRolloverInput').checked);
      const flexiblePacing = usePriorReserve ? false : $('catFlexiblePacingInput').checked;
      const parsedPriorRes = XlsxEngine.parseCurrencyToCents($('catPriorReserveInput').value);
      const priorReserveCents = usePriorReserve && parsedPriorRes !== null && parsedPriorRes > 0 ? parsedPriorRes : 0;
      const parsedNextRes = XlsxEngine.parseCurrencyToCents($('catNextYearReserveInput').value);
      const nextYearReserveCents = parsedNextRes !== null && parsedNextRes > 0 ? parsedNextRes : 0;

      if (!name || (!usePriorReserve && (annualCents === null || annualCents < 0))) {
        showToast('Enter a category name and valid annual budget.');
        return;
      }
      const resolvedAnnualCents = annualCents !== null && annualCents >= 0 ? annualCents : 0;
      if (editId) {
        const cat = existingEditCat;
        if (cat) {
          cat.group = group;
          cat.name = name;
          cat.description = catDescription;
          cat.annualBudgetCents = resolvedAnnualCents;
          cat.defaultPayType = defaultPayType;
          cat.paymentMethod = payMethod;
          cat.autoFundedBy = autoFundedBy;
          cat.autoFundedCard = autoFundedCard;
          cat.billPayer = billPayer;
          cat.frequency = frequency;
          cat.billMonth = billMonth;
          cat.dueDay = dueDay;
          cat.defaultDueCents = resolvedDefaultDueCents;
          cat.rollover = rollover;
          cat.flexiblePacing = flexiblePacing;
          cat.usePriorReserve = usePriorReserve;
          cat.reserveNoRollover = reserveNoRollover;
          cat.priorReserveCents = priorReserveCents;
          cat.nextYearReserveCents = nextYearReserveCents;
          if (!existingHasSubs) {
            syncAutoPostedEntryFunding(cat, false, null, activeMonth);
          }
        }
      } else {
        yearObj.categories.push({
          id: uid('cat'),
          name,
          description: catDescription,
          group,
          annualBudgetCents: resolvedAnnualCents,
          defaultPayType,
          paymentMethod: payMethod,
          autoFundedBy,
          autoFundedCard,
          billPayer,
          frequency,
          billMonth,
          dueDay,
          defaultDueCents: payMethod === 'auto' ? resolvedDefaultDueCents : null,
          rollover,
          flexiblePacing,
          usePriorReserve,
          priorReserveCents,
          nextYearReserveCents,
          monthlyDueCents: createEmptyMonthMap(),
          monthlyActualsCents: createEmptyMonthMap(),
          subItems: [],
          notes: {}
        });
      }
      processScheduledAutoPays(activeYear);
      $('modalCategory').classList.remove('open');
      await persistState();
      renderAll();
      showToast(editId ? 'Category updated' : 'Category added');
    });
    $('btnDeleteCategory').addEventListener('click', async () => {
      const editId = $('catEditId').value;
      if (!editId) return;
      const yearObj = ensureYearObj(activeYear);
      yearObj.categories = yearObj.categories.filter((c) => c.id !== editId);
      processScheduledAutoPays(activeYear);
      $('modalCategory').classList.remove('open');
      await persistState();
      renderAll();
      showToast('Category deleted');
    });

    // ---- IRA / Funding Source Events ----
    function syncFundingModalVisibility() {
      const isTaxOnly = $('fundTypeInput').value === 'ira_taxes_only';
      const taxWrap = $('fundTaxWrap');
      if (taxWrap) taxWrap.style.display = isTaxOnly ? 'none' : 'block';
      const syncWrap = $('fundSyncIncomeWrap');
      if (syncWrap) syncWrap.style.display = isTaxOnly ? 'none' : 'flex';
      if (isTaxOnly) {
        $('fundTaxInput').value = '100';
        $('fundSyncIncomeInput').checked = false;
      }
    }

    $('fundTypeInput').addEventListener('change', () => {
      const isTaxOnly = $('fundTypeInput').value === 'ira_taxes_only';
      if (!isTaxOnly && Number($('fundTaxInput').value) === 100) {
        $('fundTaxInput').value = '15';
        $('fundSyncIncomeInput').checked = true;
      }
      syncFundingModalVisibility();
    });

    $('btnAddFundingSource').addEventListener('click', () => {
      $('modalFundTitle').textContent = 'Add IRA / Funding Source';
      $('fundEditId').value = '';
      $('fundNameInput').value = '';
      $('fundTypeInput').value = 'ira_traditional';
      $('fundTargetInput').value = '';
      $('fundTaxInput').value = '15';
      $('fundSyncIncomeInput').checked = true;
      syncFundingModalVisibility();
      $('btnDeleteFund').style.display = 'none';
      $('modalFunding').classList.add('open');
    });
    $('btnCloseFundModal').addEventListener('click', () => $('modalFunding').classList.remove('open'));
    $('btnSaveFund').addEventListener('click', async () => {
      const name = $('fundNameInput').value.trim();
      const type = $('fundTypeInput').value;
      const isTaxOnly = type === 'ira_taxes_only';
      const targetCents = XlsxEngine.parseCurrencyToCents($('fundTargetInput').value) ?? 0;
      const taxRate = isTaxOnly
        ? 1
        : Math.max(0, Math.min(100, Number($('fundTaxInput').value) || 0)) / 100;
      const syncNetToBudget = isTaxOnly ? false : $('fundSyncIncomeInput').checked;
      if (!name) {
        showToast('Enter a funding source name.');
        return;
      }
      const yearObj = ensureYearObj(activeYear);
      const editId = $('fundEditId').value;
      if (editId) {
        const src = yearObj.fundingSources.find((s) => s.id === editId);
        if (src) {
          src.name = name;
          src.type = type;
          src.annualTargetCents = targetCents;
          src.defaultTaxWithholdingRate = taxRate;
          src.syncNetToBudget = syncNetToBudget;
          if (!src.monthlyDistributions) src.monthlyDistributions = createEmptyMonthMap();
          for (const mk of MONTHS) {
            const rec = src.monthlyDistributions[mk];
            if (rec && rec.grossCents !== undefined && rec.grossCents !== null) {
              if (isTaxOnly) {
                rec.withheldCents = rec.grossCents;
                rec.netCents = 0;
              } else {
                const withheld = Math.round(rec.grossCents * taxRate);
                rec.withheldCents = withheld;
                rec.netCents = rec.grossCents - withheld;
              }
            }
            syncIraNetToBudgetExtraIncome(yearObj, src, mk);
          }
        }
      } else {
        yearObj.fundingSources.push({
          id: uid('src'),
          name,
          type,
          annualTargetCents: targetCents,
          defaultTaxWithholdingRate: taxRate,
          syncNetToBudget,
          monthlyDistributions: createEmptyMonthMap()
        });
      }
      $('modalFunding').classList.remove('open');
      await persistState();
      renderAll();
      showToast('Funding source saved');
    });
    $('btnDeleteFund').addEventListener('click', async () => {
      const delId = $('fundEditId').value;
      const yearObj = ensureYearObj(activeYear);
      yearObj.fundingSources = yearObj.fundingSources.filter((s) => s.id !== delId);
      yearObj.extraIncome = (yearObj.extraIncome || []).filter((x) => x.iraSourceId !== delId);
      $('modalFunding').classList.remove('open');
      await persistState();
      renderAll();
      showToast('Funding source deleted');
    });
    $('fundingSourcesContainer').addEventListener('change', async (e) => {
      const yearObj = ensureYearObj(activeYear);

      const taxInp = e.target.closest('input[data-ira-tax-fed], input[data-ira-tax-state]');
      if (taxInp) {
        const srcId = taxInp.dataset.iraTaxFed || taxInp.dataset.iraTaxState;
        const src = yearObj.fundingSources.find((s) => s.id === srcId);
        if (!src) return;
        if (!src.monthlyDistributions) src.monthlyDistributions = createEmptyMonthMap();

        const card = taxInp.closest('.cat-card');
        const fedEl = card ? card.querySelector(`[data-ira-tax-fed="${srcId}"]`) : null;
        const stEl = card ? card.querySelector(`[data-ira-tax-state="${srcId}"]`) : null;
        const fedParsed = parseMathExpressionToCents(fedEl ? fedEl.value : '');
        const stParsed = parseMathExpressionToCents(stEl ? stEl.value : '');
        if (fedParsed.error) { showToast(fedParsed.error); return; }
        if (stParsed.error) { showToast(stParsed.error); return; }

        const fedCents = fedParsed.cents && fedParsed.cents > 0 ? fedParsed.cents : 0;
        const stateCents = stParsed.cents && stParsed.cents > 0 ? stParsed.cents : 0;
        const grossCents = fedCents + stateCents;

        src.monthlyDistributions[activeMonth] = grossCents > 0
          ? { grossCents, withheldCents: grossCents, netCents: 0, fedCents, stateCents }
          : null;

        syncIraNetToBudgetExtraIncome(yearObj, src, activeMonth);
        await persistState();
        renderAll();
        showToast(grossCents > 0 ? `Saved ${formatCents(grossCents)} IRA tax withholding` : 'Cleared tax withholding');
        return;
      }

      const inp = e.target.closest('input[data-ira-input]');
      if (!inp) return;
      const src = yearObj.fundingSources.find((s) => s.id === inp.dataset.iraInput);
      if (!src) return;
      const parsed = parseMathExpressionToCents(inp.value);
      if (parsed.error) {
        showToast(parsed.error);
        return;
      }
      if (!src.monthlyDistributions) src.monthlyDistributions = createEmptyMonthMap();
      if (parsed.cents === null) {
        src.monthlyDistributions[activeMonth] = null;
      } else {
        const withheld = Math.round(parsed.cents * (src.defaultTaxWithholdingRate || 0));
        src.monthlyDistributions[activeMonth] = {
          grossCents: parsed.cents,
          withheldCents: withheld,
          netCents: parsed.cents - withheld
        };
      }
      syncIraNetToBudgetExtraIncome(yearObj, src, activeMonth);
      await persistState();
      renderAll();
    });
    $('fundingSourcesContainer').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-edit-fund]');
      if (!btn) return;
      const src = ensureYearObj(activeYear).fundingSources.find((s) => s.id === btn.dataset.editFund);
      if (!src) return;
      $('modalFundTitle').textContent = 'Edit Funding Source';
      $('fundEditId').value = src.id;
      $('fundNameInput').value = src.name;
      $('fundTypeInput').value = src.type;
      $('fundTargetInput').value = ((src.annualTargetCents || 0) / 100).toFixed(2);
      $('fundTaxInput').value = ((src.defaultTaxWithholdingRate || 0) * 100).toFixed(1);
      $('fundSyncIncomeInput').checked = src.type === 'ira_taxes_only' ? false : src.syncNetToBudget !== false;
      syncFundingModalVisibility();
      $('btnDeleteFund').style.display = 'inline-flex';
      $('modalFunding').classList.add('open');
    });

    // ---- Import Wizard Events ----
    $('excelFileInput').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        if (/\.xlsx$/i.test(file.name)) {
          const wb = await XlsxEngine.parseXlsx(await file.arrayBuffer());
          initWizardWithWorkbook(wb);
        } else {
          const wb = XlsxEngine.parseDelimitedText(await file.text(), /\.tsv$/i.test(file.name));
          initWizardWithWorkbook(wb);
        }
        showToast(`Loaded "${file.name}" locally`);
      } catch (err) {
        showToast(err.message || 'Could not parse file.');
      }
      e.target.value = '';
    });
    $('btnTogglePaste').addEventListener('click', () => {
      const wrap = $('pasteAreaWrap');
      wrap.style.display = wrap.style.display === 'none' ? 'block' : 'none';
    });
    $('btnDownloadCsvTemplate').addEventListener('click', () => {
      const blob = generateCsvTemplateBlob();
      triggerLocalDownload(blob, 'budget-master-template.csv');
      showToast('CSV template downloaded');
    });
    $('btnParsePaste').addEventListener('click', () => {
      const txt = $('excelPasteInput').value;
      if (!txt.trim()) {
        showToast('Paste rows copied from Excel first.');
        return;
      }
      initWizardWithWorkbook(XlsxEngine.parseDelimitedText(txt, false));
    });
    $('wizSheetSelect').addEventListener('change', onWizardSheetSelected);
    $('wizHeaderRow').addEventListener('change', populateColumnSelectors);
    $('btnBuildPreview').addEventListener('click', buildWizardPreview);
    $('wizPreviewBody').addEventListener('change', (e) => {
      const cb = e.target.closest('input[data-wiz-idx]');
      if (!cb) return;
      const idx = parseInt(cb.dataset.wizIdx, 10);
      if (wizParsedRows[idx]) {
        wizParsedRows[idx].include = cb.checked;
        cb.closest('tr').classList.toggle('excluded-row', !cb.checked);
        updateWizardChecksum();
      }
    });
    $('wizMergeMode').addEventListener('change', (e) => {
      $('wizDuplicateWrap').style.display = e.target.checked ? 'block' : 'none';
    });
    $('btnConfirmImport').addEventListener('click', confirmWizardImport);
    $('btnDoneImport').addEventListener('click', () => {
      resetImportWizardUI();
      showToast('Import preview cleared');
    });
    $('btnCancelImport').addEventListener('click', resetImportWizardUI);

    // ---- Allocated Budget [Year] Quick-Edit Modal Events ----
    $('btnOpenAllocatedBudget').addEventListener('click', openAllocatedBudgetModal);
    $('btnCloseAllocatedBudget').addEventListener('click', () => {
      $('modalAllocatedBudget').classList.remove('open');
    });
    $('allocModalCatList').addEventListener('click', (e) => {
      const stepBtn = e.target.closest('[data-alloc-step]');
      if (!stepBtn) return;
      const catId = stepBtn.dataset.allocCat;
      const stepCents = parseInt(stepBtn.dataset.allocStep, 10) || 0;
      const cur = allocDraftCentsMap.has(catId) ? allocDraftCentsMap.get(catId) : 0;
      const next = Math.max(0, cur + stepCents);
      allocDraftCentsMap.set(catId, next);
      const inp = $('allocModalCatList').querySelector(`input[data-alloc-input="${catId}"]`);
      if (inp) inp.value = (next / 100).toFixed(2);
      const subEl = $('allocModalCatList').querySelector(`[data-alloc-mo-sub="${catId}"]`);
      if (subEl) subEl.textContent = `Monthly target: ${formatCents(Math.round(next / 12))} / mo`;
      updateAllocatedBudgetSummaryTiles();
    });
    $('allocModalCatList').addEventListener('change', (e) => {
      const inp = e.target.closest('input[data-alloc-input]');
      if (!inp) return;
      const catId = inp.dataset.allocInput;
      const parsed = parseMathExpressionToCents(inp.value);
      if (parsed.error || parsed.cents === null || parsed.cents < 0) {
        showToast(parsed.error || 'Enter a valid non-negative dollar amount.');
        const prev = allocDraftCentsMap.get(catId) || 0;
        inp.value = (prev / 100).toFixed(2);
        return;
      }
      allocDraftCentsMap.set(catId, parsed.cents);
      inp.value = (parsed.cents / 100).toFixed(2);
      const subEl = $('allocModalCatList').querySelector(`[data-alloc-mo-sub="${catId}"]`);
      if (subEl) subEl.textContent = `Monthly target: ${formatCents(Math.round(parsed.cents / 12))} / mo`;
      updateAllocatedBudgetSummaryTiles();
    });
    $('btnSaveAllocatedBudget').addEventListener('click', async () => {
      const yearObj = ensureYearObj(activeYear);
      for (const cat of (yearObj.categories || [])) {
        if (!isLoanCategory(cat)) {
          if (allocDraftCentsMap.has(cat.id)) {
            cat.annualBudgetCents = allocDraftCentsMap.get(cat.id);
          }
          if (allocDraftGroupMap.has(cat.id)) {
            cat.group = allocDraftGroupMap.get(cat.id);
          }
        }
      }
      yearObj.customGroups = Array.from(new Set(allocDraftCustomGroups.map((g) => String(g || '').trim()).filter(Boolean)));
      $('modalAllocatedBudget').classList.remove('open');
      await persistState();
      renderAll();
      showToast(`Saved ${activeYear} allocations & groups`);
    });

    // ---- Vault: Encrypted-Only .vault.json Export & Import ----
    $('btnExportEncJson').addEventListener('click', () => {
      openPassphraseModal({
        title: 'Export Encrypted Backup (.vault.json)',
        desc: 'Enter a passphrase (min 8 chars) to encrypt this backup with AES-256-GCM. The exported file is completely unreadable ciphertext if opened in any editor.',
        label1: 'Backup Encryption Passphrase',
        buttonText: 'Encrypt & Download',
        onConfirm: async (pass) => {
          const env = await CryptoStorage.encryptBackupPayload(state, pass);
          const now = new Date();
          const expDateStamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
          const jsonFileName = `budget-master-encrypted-${expDateStamp}.vault.json`;
          const txtFileName = `budget-master-encrypted-${expDateStamp}.vault.txt`;
          const blob = new Blob([JSON.stringify(env, null, 2)], { type: 'application/json' });
          pendingShareExport = {
            blob,
            fileName: jsonFileName,
            shareAsTxtName: txtFileName,
            mimeType: 'application/json',
            shareTitle: 'Budget Master Encrypted Backup',
            fallbackToast: 'Encrypted .vault.json saved to your Downloads folder'
          };
          const formEl = $('passphraseModalForm');
          const readyEl = $('passShareReadyWrap');
          if (formEl && readyEl) {
            formEl.style.display = 'none';
            readyEl.style.display = 'block';
          } else {
            closePassphraseModal();
            await shareOrDownloadFile(blob, jsonFileName, 'application/json', 'Budget Master Encrypted Backup', 'Encrypted .vault.json saved to your Downloads folder', { shareAsTxtName: txtFileName });
          }
        }
      });
    });

    $('jsonImportInput').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (!parsed || !parsed.encrypted || !parsed.ciphertextB64) {
          showToast('Only AES-256-GCM encrypted .vault.json or .vault.txt files are accepted.');
          e.target.value = '';
          return;
        }
        openPassphraseModal({
          title: 'Decrypt & Restore Vault Backup',
          desc: 'Enter the passphrase that was used to encrypt this backup file.',
          label1: 'Backup Passphrase',
          buttonText: 'Decrypt & Restore',
          onConfirm: async (pass) => {
            const decrypted = await CryptoStorage.decryptBackupPayload(parsed, pass);
            state = decrypted;
            await persistState();
            closePassphraseModal();
            renderAll();
            showToast('Encrypted vault restored');
          }
        });
      } catch {
        showToast('Could not read .vault.json file.');
      }
      e.target.value = '';
    });

    $('btnExportXlsx').addEventListener('click', () => {
      try {
        const blob = XlsxEngine.exportBudgetToXlsxBlob(state);
        triggerLocalDownload(blob, `budget-master-${activeYear}.xlsx`);
        showToast('Excel .xlsx workbook exported');
      } catch (err) {
        showToast(err.message);
      }
    });

    // ---- Vault: Biometric Fingerprint / Face ID Enrollment (direct one-tap when unlocked) ----
    $('btnEnableBio').addEventListener('click', async () => {
      if (CryptoStorage.isUnlocked()) {
        try {
          await CryptoStorage.enableBiometricUnlock('');
          updateSecurityUI();
          showToast('Fingerprint / Face ID enabled!');
        } catch (err) {
          showToast(err.message || 'Could not enable fingerprint unlock.');
        }
        return;
      }
      openPassphraseModal({
        title: 'Enroll Fingerprint / Face ID',
        desc: "Confirm your Master Password once to register your device's built-in Fingerprint or Face ID sensor.",
        label1: 'Current Master Password',
        buttonText: 'Continue to Fingerprint',
        onConfirm: async (pass) => {
          await CryptoStorage.enableBiometricUnlock(pass);
          closePassphraseModal();
          updateSecurityUI();
          showToast('Fingerprint / Face ID enabled!');
        }
      });
    });

    $('btnDisableBio').addEventListener('click', async () => {
      if (!confirm('Remove Fingerprint / Face ID unlock? Your Master Password will still unlock the vault.')) return;
      await CryptoStorage.disableBiometricUnlock();
      updateSecurityUI();
      showToast('Biometric unlock removed');
    });

    // ---- Vault: Master Password Change ----
    $('btnChangeMasterPass').addEventListener('click', () => {
      openPassphraseModal({
        title: 'Change Master Password',
        desc: 'Re-wraps your 256-bit vault key with a new Master Password (does not affect biometric enrollment).',
        label1: 'Current Master Password',
        showSecond: true,
        label2: 'New Master Password (min 8 characters)',
        buttonText: 'Update Password',
        onConfirm: async (curPass, newPass) => {
          await CryptoStorage.changeMasterPassword(curPass, newPass);
          closePassphraseModal();
          showToast('Master Password updated');
        }
      });
    });

    // ---- Passphrase Modal Confirm/Cancel ----
    $('btnCancelPass').addEventListener('click', closePassphraseModal);
    $('btnConfirmPass').addEventListener('click', async () => {
      const p1 = $('passphraseInput').value;
      const p2 = $('passphraseInput2').value;
      $('passErrorMsg').style.display = 'none';
      if (!passModalCallback) return;
      try {
        await passModalCallback(p1, p2);
      } catch (err) {
        $('passErrorMsg').textContent = err.message || 'Verification failed.';
        $('passErrorMsg').style.display = 'block';
      }
    });
    $('passphraseInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && $('passField2Wrap').style.display === 'none') $('btnConfirmPass').click();
    });
    $('passphraseInput2').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('btnConfirmPass').click();
    });

    // ---- Delete Selected Fiscal Year ----
    if ($('btnDeleteYear')) {
      $('btnDeleteYear').addEventListener('click', async () => {
        if (!state || !state.years) return;
        const years = Object.keys(state.years).sort();
        if (years.length <= 1) {
          showToast('Cannot delete your only remaining fiscal year.');
          return;
        }
        const delSel = $('deleteYearSelect');
        const delYr = delSel ? delSel.value : '';
        if (!delYr || !state.years[delYr]) {
          showToast('Select a valid fiscal year to delete.');
          return;
        }
        if (!confirm(`Permanently delete ALL data for fiscal year ${delYr}?\n\nThis removes every category, sub-item, receipt, reserve, Additional Savings balance, HSA balance, and loan in ${delYr}. Other years will not be touched.`)) {
          return;
        }
        delete state.years[delYr];
        const remaining = Object.keys(state.years).sort();
        if (activeYear === delYr) {
          activeYear = remaining[remaining.length - 1] || String(new Date().getFullYear());
          selectedCategoryDetailId = null;
          inspectedOverMonth = null;
          expandedCards.clear();
          expandedSubItemAudits.clear();
          openReceiptsMenuCatId = null;
          activeInlinePill = null;
          managingRecentStoresCatId = null;
          showMainMonthDetails = false;
        }
        if (diagSelectedYear === delYr) {
          diagSelectedYear = activeYear;
        }
        analysisRows = [];
        await persistState();
        renderAll();
        showToast(`Deleted fiscal year ${delYr}. Now viewing ${activeYear}.`);
      });
    }

    // ---- Sample & Reset ----
    $('btnLoadSample').addEventListener('click', async () => {
      if (!confirm('Load the sample 2026 budget? This will replace current data inside your encrypted vault.')) return;
      state = createSampleState();
      activeYear = '2026';
      activeMonth = '12';
      await persistState();
      renderAll();
      switchView('view-budget');
      showToast('Sample 2026 budget loaded');
    });

    $('btnResetAll').addEventListener('click', async () => {
      if (!confirm('Permanently wipe the encrypted local vault, password, and biometric enrollment from this device?')) return;
      await CryptoStorage.wipeVaultCompletely();
      state = null;
      showGateSetup();
      showToast('Encrypted vault wiped');
    });
  }

  // ---- Bootstrap ----

  // ---- v102: Universal Voice Dictation Engine (Notes, Names, Stores, Cards & Search Bars) ----
  let activeVoiceRecognition = null;
  let activeVoiceBtn = null;
  let activeVoiceInput = null;
  let voiceObserver = null;
  let voiceScanScheduled = false;

  function isVoiceEligibleInput(el) {
    if (!el || el.tagName !== 'INPUT') return false;
    if (el.dataset && el.dataset.voiceAttached === '1') return false;
    if (el.getAttribute('aria-hidden') === 'true') return false;
    if (el.disabled || el.readOnly) return false;
    if (el.name === 'username') return false;
    const t = String(el.getAttribute('type') || 'text').trim().toLowerCase();
    if (t !== 'text' && t !== 'search' && t !== '') return false;
    const im = String(el.getAttribute('inputmode') || '').trim().toLowerCase();
    if (im === 'decimal' || im === 'numeric' || im === 'tel') return false;
    if (el.classList.contains('num')) return false;
    return true;
  }

  function isVoiceSearchInput(el) {
    if (!el) return false;
    const t = String(el.getAttribute('type') || '').trim().toLowerCase();
    return t === 'search' || el.classList.contains('find-input') || el.classList.contains('diag-search-input');
  }

  function stopActiveVoiceDictation() {
    if (activeVoiceRecognition) {
      const rec = activeVoiceRecognition;
      activeVoiceRecognition = null;
      try { rec.onend = null; rec.onerror = null; rec.onresult = null; rec.stop(); } catch (_) {}
    }
    if (activeVoiceBtn) {
      activeVoiceBtn.classList.remove('is-listening');
      activeVoiceBtn.textContent = '🎤';
      activeVoiceBtn.setAttribute('aria-pressed', 'false');
      activeVoiceBtn.title = 'Voice dictation';
      activeVoiceBtn = null;
    }
    activeVoiceInput = null;
  }

  function startVoiceDictationFor(inp, btn) {
    if (!inp || !btn) return;
    if (activeVoiceBtn === btn && activeVoiceRecognition) {
      stopActiveVoiceDictation();
      return;
    }
    stopActiveVoiceDictation();

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('Voice dictation is not supported in this browser — use your keyboard microphone.');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = (navigator.language && navigator.language.trim()) ? navigator.language : 'en-US';
    rec.interimResults = false;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    activeVoiceRecognition = rec;
    activeVoiceBtn = btn;
    activeVoiceInput = inp;
    btn.classList.add('is-listening');
    btn.textContent = '⏹';
    btn.setAttribute('aria-pressed', 'true');
    btn.title = 'Tap to stop listening';

    let gotResult = false;
    rec.onresult = (event) => {
      try {
        const chunks = [];
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (res && res[0] && res[0].transcript) {
            chunks.push(res[0].transcript.trim());
          }
        }
        const rawSpoken = chunks.join(' ').trim();
        if (!rawSpoken) return;
        gotResult = true;

        const formatVoiceText = (text, prevVal) => {
          let out = String(text || '').replace(/([.!?]\s+)([a-z])(?![A-Z])/g, (_, sep, ch) => sep + ch.toUpperCase());
          const prevTrim = String(prevVal || '').trim();
          if (!prevTrim || /[.!?]$/.test(prevTrim)) {
            out = out.replace(/^([^A-Za-z]*)([a-z])(?![A-Z])/, (_, lead, ch) => lead + ch.toUpperCase());
          }
          return out;
        };

        if (isVoiceSearchInput(inp)) {
          inp.value = formatVoiceText(rawSpoken, '');
        } else {
          const existing = String(inp.value || '').trim();
          const formatted = formatVoiceText(rawSpoken, existing);
          inp.value = existing ? `${existing} ${formatted}` : formatted;
        }
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        inp.dispatchEvent(new Event('change', { bubbles: true }));
      } catch (err) {
        console.error('Voice dictation result error:', err);
      }
    };

    rec.onerror = (event) => {
      const code = event && event.error ? String(event.error) : '';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        showToast('Microphone permission denied. Allow mic access in browser settings.');
      } else if (code === 'no-speech') {
        showToast('No speech detected. Tap 🎤 and try again.');
      } else if (code && code !== 'aborted') {
        showToast(`Voice dictation error (${code}).`);
      }
      stopActiveVoiceDictation();
    };

    rec.onend = () => {
      const hadText = gotResult;
      stopActiveVoiceDictation();
      if (hadText && inp && typeof inp.focus === 'function') {
        // Keep focus subtle without forcing unwanted jump
      }
    };

    try {
      rec.start();
    } catch (err) {
      console.error('Voice start error:', err);
      stopActiveVoiceDictation();
      showToast('Could not start microphone.');
    }
  }

  function syncVoiceClearBtnVisibility(inp) {
    if (!inp) return;
    const box = inp.closest ? inp.closest('.voice-input-box') : null;
    if (!box) return;
    const clr = box.querySelector('.voice-clear-btn');
    if (clr) {
      clr.style.display = String(inp.value || '').length > 0 ? 'inline-flex' : 'none';
    }
  }

  function syncAllVoiceClearButtons(root = document) {
    if (!root || !root.querySelectorAll) return;
    const inputs = root.querySelectorAll('input.has-voice-mic');
    for (let i = 0; i < inputs.length; i++) {
      syncVoiceClearBtnVisibility(inputs[i]);
    }
  }

  function createUniversalClearBtnFor(inp) {
    const clr = document.createElement('button');
    clr.type = 'button';
    clr.className = 'voice-clear-btn';
    clr.textContent = '✕';
    clr.tabIndex = -1;
    clr.setAttribute('aria-label', `Clear ${inp.getAttribute('aria-label') || inp.placeholder || 'text field'}`);
    clr.title = 'Clear field';
    clr.style.display = String(inp.value || '').length > 0 ? 'inline-flex' : 'none';

    clr.addEventListener('mousedown', (e) => {
      e.preventDefault();
    });
    clr.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (activeVoiceInput === inp) {
        stopActiveVoiceDictation();
      }
      inp.value = '';
      clr.style.display = 'none';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
      if (typeof inp.focus === 'function') inp.focus();
    });

    inp.addEventListener('input', () => syncVoiceClearBtnVisibility(inp));
    inp.addEventListener('change', () => syncVoiceClearBtnVisibility(inp));
    inp.addEventListener('focus', () => syncVoiceClearBtnVisibility(inp));
    return clr;
  }

  function attachVoiceMicToInput(inp) {
    if (!isVoiceEligibleInput(inp)) return;
    const parent = inp.parentElement;
    if (!parent) return;

    inp.dataset.voiceAttached = '1';
    inp.classList.add('has-voice-mic');

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'voice-mic-btn';
    btn.textContent = '🎤';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', `Dictate into ${inp.getAttribute('aria-label') || inp.placeholder || 'text field'}`);
    btn.setAttribute('aria-pressed', 'false');
    btn.title = 'Voice dictation';

    btn.addEventListener('mousedown', (e) => {
      e.preventDefault();
    });
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      startVoiceDictationFor(inp, btn);
    });

    if (parent.classList.contains('find-input-wrap')) {
      // Option 1: Keep input + ✕ inside .voice-input-box, place 🎤 outside beside it
      parent.classList.add('has-voice-row');
      const existingClear = parent.querySelector(':scope > .find-clear-btn');
      const box = document.createElement('span');
      box.className = 'voice-input-box';
      parent.insertBefore(box, inp);
      box.appendChild(inp);
      if (existingClear) {
        box.appendChild(existingClear);
      } else {
        box.appendChild(createUniversalClearBtnFor(inp));
      }
      parent.appendChild(btn);
    } else {
      const row = document.createElement('span');
      row.className = 'voice-field-row';
      const box = document.createElement('span');
      box.className = 'voice-input-box';
      parent.insertBefore(row, inp);
      box.appendChild(inp);
      box.appendChild(createUniversalClearBtnFor(inp));
      row.appendChild(box);
      row.appendChild(btn);
    }
  }

  function scanAndAttachVoiceInputs(root = document) {
    if (!root || !root.querySelectorAll) return;
    const inputs = root.querySelectorAll('input');
    for (let i = 0; i < inputs.length; i++) {
      const inp = inputs[i];
      if (isVoiceEligibleInput(inp)) {
        attachVoiceMicToInput(inp);
      } else if (inp.classList && inp.classList.contains('has-voice-mic')) {
        syncVoiceClearBtnVisibility(inp);
      }
    }
  }

  function initVoiceDictation() {
    scanAndAttachVoiceInputs(document);
    if (voiceObserver || typeof MutationObserver === 'undefined' || !document.body) return;
    voiceObserver = new MutationObserver(() => {
      if (voiceScanScheduled) return;
      voiceScanScheduled = true;
      requestAnimationFrame(() => {
        voiceScanScheduled = false;
        scanAndAttachVoiceInputs(document);
      });
    });
    voiceObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopActiveVoiceDictation();
    });
  }

  async function init() {
    const savedTheme =
      localStorage.getItem('rl_theme') ||
      (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', savedTheme);
    $('btnThemeToggle').textContent = savedTheme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode';
    const hdrThemeBtn = $('btnThemeHeader');
    if (hdrThemeBtn) {
      hdrThemeBtn.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
      hdrThemeBtn.title = savedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
    }
    const verEl = $('appVersionDisplay');
    if (verEl) verEl.textContent = `v${APP_VERSION}`;
    const hdrVerEl = $('headerAppVersion');
    if (hdrVerEl) hdrVerEl.textContent = `v${APP_VERSION}`;
    const thrInp = $('settingsOverviewThresholdInput');
    if (thrInp && document.activeElement !== thrInp) {
      const thrCents = getOverviewAlertThresholdCents();
      thrInp.value = (thrCents % 100 === 0) ? String(thrCents / 100) : (thrCents / 100).toFixed(2);
    }
    const bidEl = $('appBuildIdDisplay');
    if (bidEl) bidEl.textContent = APP_VERSION;

    syncDiagnosticsToggleUI();
    bindEvents();
    initVoiceDictation();
    checkBuildIdTransition();
    registerServiceWorkerUpdates();

    try {
      const inspection = await CryptoStorage.inspectVault();
      if (inspection.status === 'locked') {
        showGateUnlock(inspection.hasBiometric);
      } else {
        showGateSetup();
      }
    } catch (err) {
      console.error(err);
      showGateSetup();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
