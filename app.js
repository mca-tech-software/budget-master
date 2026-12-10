/**
 * RetireLedger v2.0 — Main Application Controller
 * Mandatory AES-256-GCM Vault + WebAuthn PRF Fingerprint/Face ID + Encrypted-Only .vault.json Backups
 */

(() => {
  'use strict';

  const MONTHS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  let state = null;
  let activeYear = '2026';
  let activeMonth = '12';
  const expandedCards = new Set();

  // Import wizard ephemeral state
  let wizWorkbook = null;
  let wizParsedRows = [];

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
    el._t = setTimeout(() => el.classList.remove('show'), 3000);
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

  // ---- Sample / Empty State Factories ----
  function createEmptyState() {
    const yr = String(new Date().getFullYear());
    return {
      schemaVersion: '2.0.0',
      exportedAt: new Date().toISOString(),
      currency: 'USD',
      theme: localStorage.getItem('rl_theme') || 'light',
      years: {
        [yr]: { label: `${yr} Retirement Budget`, categories: [], fundingSources: [] }
      }
    };
  }

  function createSampleState() {
    return {
      schemaVersion: '2.0.0',
      exportedAt: new Date().toISOString(),
      currency: 'USD',
      theme: localStorage.getItem('rl_theme') || 'light',
      years: {
        '2026': {
          label: '2026 Retirement Budget',
          categories: [
            {
              id: 'cat_utilities',
              name: 'Utilities',
              group: 'Essential Living',
              annualBudgetCents: 360000,
              rollover: false,
              monthlyActualsCents: {
                '01': 34500, '02': 32000, '03': 27500, '04': 24000,
                '05': 23500, '06': 28000, '07': 31000, '08': 32500,
                '09': 26000, '10': 24500, '11': 29000, '12': null
              },
              notes: { '12': 'Enter December electric + gas to verify annual budget' }
            },
            {
              id: 'cat_groceries',
              name: 'Groceries & Household',
              group: 'Essential Living',
              annualBudgetCents: 780000,
              rollover: false,
              monthlyActualsCents: {
                '01': 61000, '02': 59500, '03': 64000, '04': 62000,
                '05': 66500, '06': 63000, '07': 65000, '08': 64200,
                '09': 61800, '10': 65500, '11': 71000, '12': null
              },
              notes: {}
            },
            {
              id: 'cat_healthcare',
              name: 'Healthcare & Medicare',
              group: 'Health & Insurance',
              annualBudgetCents: 660000,
              rollover: false,
              monthlyActualsCents: {
                '01': 54000, '02': 54000, '03': 58500, '04': 54000,
                '05': 54000, '06': 61200, '07': 54000, '08': 54000,
                '09': 56000, '10': 54000, '11': 54000, '12': null
              },
              notes: {}
            },
            {
              id: 'cat_property_tax',
              name: 'Property Tax & Insurance',
              group: 'Housing',
              annualBudgetCents: 540000,
              rollover: false,
              monthlyActualsCents: {
                '01': 0, '02': 0, '03': 0, '04': 180000,
                '05': 0, '06': 90000, '07': 0, '08': 0,
                '09': 0, '10': 180000, '11': 0, '12': null
              },
              notes: { '04': 'First half property tax', '10': 'Second half property tax' }
            },
            {
              id: 'cat_home_maint',
              name: 'Home Maintenance Fund',
              group: 'Housing',
              annualBudgetCents: 480000,
              rollover: true,
              monthlyActualsCents: {
                '01': 0, '02': 18500, '03': 0, '04': 42000,
                '05': 85000, '06': 0, '07': 25000, '08': 0,
                '09': 64000, '10': 15000, '11': 0, '12': null
              },
              notes: {}
            },
            {
              id: 'cat_travel',
              name: 'Travel & Leisure',
              group: 'Discretionary',
              annualBudgetCents: 600000,
              rollover: true,
              monthlyActualsCents: {
                '01': 12000, '02': 0, '03': 85000, '04': 34000,
                '05': 0, '06': 142000, '07': 68000, '08': 21000,
                '09': 95000, '10': 45000, '11': 32000, '12': null
              },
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

  function createEmptyMonthMap() {
    const m = {};
    for (const k of MONTHS) m[k] = null;
    return m;
  }

  function ensureYearObj(yr) {
    if (!state.years) state.years = {};
    if (!state.years[yr]) {
      state.years[yr] = { label: `${yr} Retirement Budget`, categories: [], fundingSources: [] };
    }
    if (!Array.isArray(state.years[yr].categories)) state.years[yr].categories = [];
    if (!Array.isArray(state.years[yr].fundingSources)) state.years[yr].fundingSources = [];
    return state.years[yr];
  }

  // ---- Core Financial Math Engine (Integer Cents) ----
  function computeCategoryMetrics(cat, monthKey) {
    const mIdx = MONTHS.indexOf(monthKey);
    const mNum = mIdx + 1;
    const annual = cat.annualBudgetCents || 0;
    const monthlyTarget = Math.round(annual / 12);

    const actuals = cat.monthlyActualsCents || {};
    const monthActual = actuals[monthKey];

    let ytdActual = 0;
    let totalYearActual = 0;
    for (let i = 0; i < 12; i++) {
      const v = actuals[MONTHS[i]];
      if (v !== null && v !== undefined) {
        totalYearActual += v;
        if (i <= mIdx) ytdActual += v;
      }
    }

    const ytdTarget = mNum === 12 ? annual : Math.round((annual * mNum) / 12);
    const monthlyVariance = monthActual !== null && monthActual !== undefined
      ? monthlyTarget - monthActual
      : null;
    const ytdVariance = ytdTarget - ytdActual;
    const remainingAnnual = annual - totalYearActual;
    const monthsLeft = 12 - mNum;
    const adjustedMonthlyAllowance = monthsLeft > 0 ? Math.round(remainingAnnual / monthsLeft) : null;
    const pctUsed = annual > 0 ? (totalYearActual / annual) * 100 : 0;

    return {
      annual,
      monthlyTarget,
      monthActual,
      ytdActual,
      totalYearActual,
      ytdTarget,
      monthlyVariance,
      ytdVariance,
      remainingAnnual,
      adjustedMonthlyAllowance,
      pctUsed
    };
  }

  // ---- Vault Gate & Security Lifecycle ----
  async function persistState() {
    if (!state || !CryptoStorage.isUnlocked()) return;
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
    $('vaultGateScreen').classList.remove('hidden');
    $('gateSetupPanel').style.display = 'block';
    $('gateUnlockPanel').style.display = 'none';
    $('gateSetupError').style.display = 'none';
    $('setupPass1').value = '';
    $('setupPass2').value = '';
  }

  function showGateUnlock(hasBio) {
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
    state = loadedData;
    const yrs = Object.keys(state.years || {}).sort();
    activeYear = yrs[yrs.length - 1] || '2026';
    $('vaultGateScreen').classList.add('hidden');
    renderAll();
    resetInactivityTimer();
  }

  function lockVaultToGate() {
    const hadBio = CryptoStorage.hasBiometricEnrolled();
    CryptoStorage.lockNow();
    state = null;
    $('categoryListContainer').innerHTML = '';
    $('fundingSourcesContainer').innerHTML = '';
    showGateUnlock(hadBio);
  }

  function updateSecurityUI() {
    const bioEnrolled = CryptoStorage.hasBiometricEnrolled();
    $('vaultStatusBadge').textContent = bioEnrolled
      ? 'AES-256-GCM + Biometric • Offline'
      : 'AES-256-GCM Encrypted • Offline';

    $('btnEnableBio').style.display = bioEnrolled ? 'none' : 'inline-flex';
    $('btnDisableBio').style.display = bioEnrolled ? 'inline-flex' : 'none';
    $('bioStatusText').textContent = bioEnrolled
      ? 'Active: Fingerprint / Face ID is enrolled via WebAuthn PRF and wraps a hardware-bound copy of your vault key. Your Master Password remains active as your recovery fallback.'
      : 'Enroll your device\'s Fingerprint or Face ID to unwrap your vault key locally using the WebAuthn PRF hardware extension. Your Master Password always remains your fallback key.';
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
      .map((y) => `<option value="${escapeHtml(y)}" ${y === activeYear ? 'selected' : ''}>${escapeHtml(y)}</option>`)
      .join('');

    const selM = $('selectMonth');
    selM.innerHTML = MONTHS.map(
      (m, i) => `<option value="${m}" ${m === activeMonth ? 'selected' : ''}>${MONTH_NAMES[i]}</option>`
    ).join('');

    $('cloneTargetYear').value = String((parseInt(activeYear, 10) || 2026) + 1);
  }

  function renderBudgetView() {
    const yearObj = ensureYearObj(activeYear);
    const cats = yearObj.categories;
    const mIdx = MONTHS.indexOf(activeMonth);
    const mLabel = MONTH_NAMES[mIdx];

    let sumAnnual = 0, sumYtd = 0, sumTotalYear = 0, sumMonthActual = 0, sumYtdTarget = 0;

    for (const cat of cats) {
      const met = computeCategoryMetrics(cat, activeMonth);
      sumAnnual += met.annual;
      sumYtd += met.ytdActual;
      sumTotalYear += met.totalYearActual;
      sumYtdTarget += met.ytdTarget;
      if (met.monthActual !== null && met.monthActual !== undefined) sumMonthActual += met.monthActual;
    }

    const sumRemaining = sumAnnual - sumTotalYear;
    const sumYtdVariance = sumYtdTarget - sumYtd;

    $('sumAnnual').textContent = formatCents(sumAnnual);
    $('sumMonthTarget').textContent = `Mo target: ${formatCents(Math.round(sumAnnual / 12))}`;
    $('sumYtd').textContent = formatCents(sumYtd);
    $('sumMonthActual').textContent = `${MONTH_SHORT[mIdx]}: ${formatCents(sumMonthActual)}`;

    const remEl = $('sumRemaining');
    remEl.textContent = formatCents(sumRemaining);
    remEl.className = `v num ${sumRemaining >= 0 ? 'text-good' : 'text-bad'}`;

    const paceEl = $('sumYtdPace');
    paceEl.textContent = `YTD ${sumYtdVariance >= 0 ? 'under' : 'over'}: ${formatCents(Math.abs(sumYtdVariance))}`;
    paceEl.className = `sub num ${sumYtdVariance >= 0 ? 'text-good' : 'text-bad'}`;

    const container = $('categoryListContainer');
    if (cats.length === 0) {
      container.innerHTML = `
        <div class="panel empty-state">
          <p>No budget categories for ${escapeHtml(activeYear)} yet.</p>
          <p style="font-size:13px;">Tap <strong>+ Category</strong> above, import your Excel file in the <strong>Import</strong> tab, or load the sample budget in <strong>Vault</strong>.</p>
        </div>`;
      return;
    }

    const groups = new Map();
    for (const cat of cats) {
      const g = (cat.group || 'General').trim() || 'General';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(cat);
    }

    let html = '';
    for (const [groupName, groupCats] of groups.entries()) {
      const gAnnual = groupCats.reduce((s, c) => s + (c.annualBudgetCents || 0), 0);
      html += `<div class="group-heading"><span>${escapeHtml(groupName)}</span><span class="num">${formatCents(gAnnual)} / yr</span></div>`;

      for (const cat of groupCats) {
        const met = computeCategoryMetrics(cat, activeMonth);
        const isOpen = expandedCards.has(cat.id);
        const fillClass = met.pctUsed > 100 ? 'fill-bad' : met.pctUsed >= 85 ? 'fill-warn' : 'fill-good';
        const barW = Math.min(100, Math.max(0, met.pctUsed)).toFixed(1);

        const inputVal =
          met.monthActual !== null && met.monthActual !== undefined
            ? (met.monthActual / 100).toFixed(2)
            : '';

        let moPill = `<span class="v-pill v-neutral">${MONTH_SHORT[mIdx]}: Not entered</span>`;
        if (met.monthlyVariance !== null) {
          const cls = met.monthlyVariance >= 0 ? 'v-good' : 'v-bad';
          const lbl = met.monthlyVariance >= 0 ? 'under' : 'over';
          moPill = `<span class="v-pill ${cls} num">${MONTH_SHORT[mIdx]}: ${formatCents(Math.abs(met.monthlyVariance))} ${lbl}</span>`;
        }

        const ytdCls = met.ytdVariance >= 0 ? 'v-good' : 'v-bad';
        const ytdLbl = met.ytdVariance >= 0 ? 'under' : 'over';
        const ytdPill = `<span class="v-pill ${ytdCls} num">YTD: ${formatCents(Math.abs(met.ytdVariance))} ${ytdLbl}</span>`;

        const remCls = met.remainingAnnual >= 0 ? 'v-neutral' : 'v-bad';
        const remPill = `<span class="v-pill ${remCls} num">Left: ${formatCents(met.remainingAnnual)}</span>`;

        const adjPill =
          met.adjustedMonthlyAllowance !== null
            ? `<span class="v-pill v-neutral num">Adj/mo: ${formatCents(met.adjustedMonthlyAllowance)}</span>`
            : '';

        const currentNote = cat.notes && cat.notes[activeMonth] ? cat.notes[activeMonth] : '';

        let drawerHtml = '';
        if (isOpen) {
          const cells = MONTHS.map((mk, idx) => {
            const v = cat.monthlyActualsCents ? cat.monthlyActualsCents[mk] : null;
            const isAct = mk === activeMonth ? 'active-month' : '';
            return `
              <div class="m-cell ${isAct}" data-jump-month="${mk}">
                <span class="ml">${MONTH_SHORT[idx]}</span>
                <span class="mv num">${v !== null && v !== undefined ? formatCents(v) : '—'}</span>
              </div>`;
          }).join('');

          drawerHtml = `
            <div class="audit-drawer">
              <div style="display:flex; justify-content:space-between; font-size:12px; color:var(--text-muted);">
                <span>12-Month Audit Trail (tap any month to jump)</span>
                <span class="num">${met.pctUsed.toFixed(1)}% used</span>
              </div>
              <div class="month-grid-12">${cells}</div>
              ${currentNote ? `<div style="margin-top:8px; font-size:12px; color:var(--text-muted);">📝 <strong>${mLabel} note:</strong> ${escapeHtml(currentNote)}</div>` : ''}
              <div class="drawer-actions">
                <button class="btn btn-outline btn-sm" data-edit-cat="${cat.id}">✏ Edit Category</button>
                <button class="btn btn-outline btn-sm" data-clear-month="${cat.id}">Clear ${MONTH_SHORT[mIdx]}</button>
              </div>
            </div>`;
        }

        html += `
          <article class="cat-card" data-cat-id="${cat.id}">
            <div class="cat-top">
              <div class="cat-title-wrap">
                <h3 class="cat-name">
                  ${escapeHtml(cat.name)}
                  ${cat.rollover ? '<span class="badge-mini">Rollover</span>' : ''}
                </h3>
                <div class="cat-meta num">
                  Annual: ${formatCents(met.annual)} • Mo target: ${formatCents(met.monthlyTarget)} • YTD: ${formatCents(met.ytdActual)}
                </div>
              </div>
              <button class="icon-btn" data-toggle-drawer="${cat.id}" aria-label="12-month audit" title="12-month audit">
                ${isOpen ? '▲' : '▼'}
              </button>
            </div>

            <div class="month-entry-row">
              <div class="entry-input-wrap">
                <span class="entry-prefix">$</span>
                <input
                  type="text"
                  inputmode="decimal"
                  class="month-input num"
                  data-month-input="${cat.id}"
                  value="${inputVal}"
                  placeholder="${mLabel} actual (or =142.50+68.20)"
                />
              </div>
              <button class="icon-btn" data-add-bill="${cat.id}" title="Add itemized bill to ${mLabel}">+ Bill</button>
            </div>

            <div class="progress-track">
              <div class="progress-fill ${fillClass}" style="width:${barW}%"></div>
            </div>

            <div class="variance-row">
              ${moPill}
              ${ytdPill}
              ${remPill}
              ${adjPill}
            </div>
            ${drawerHtml}
          </article>`;
      }
    }

    container.innerHTML = html;
  }

  // ---- Native Offline Charts ----
  function renderChartsView() {
    $('chartYearLabel1').textContent = activeYear;
    const yearObj = ensureYearObj(activeYear);
    const cats = yearObj.categories;

    const totalAnnual = cats.reduce((s, c) => s + (c.annualBudgetCents || 0), 0);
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
      barsEl.innerHTML = '<p class="muted">No categories to display.</p>';
      return;
    }

    barsEl.innerHTML = sorted
      .map(({ cat, met }) => {
        const cls = met.pctUsed > 100 ? 'fill-bad' : met.pctUsed >= 85 ? 'fill-warn' : 'fill-good';
        const w = Math.min(100, Math.max(0, met.pctUsed)).toFixed(1);
        return `
          <div style="margin-bottom:10px;">
            <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:600;">
              <span>${escapeHtml(cat.name)}</span>
              <span class="num">${formatCents(met.totalYearActual)} / ${formatCents(met.annual)} (${met.pctUsed.toFixed(0)}%)</span>
            </div>
            <div class="progress-track" style="margin:5px 0 0;">
              <div class="progress-fill ${cls}" style="width:${w}%"></div>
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
      ctx.roundRect ? ctx.roundRect(x, y, barW, bh, [4, 4, 0, 0]) : ctx.rect(x, y, barW, bh);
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

  // ---- IRA / Cash Flow View ----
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
    $('iraSumGrossYtd').textContent = `YTD Gross: ${formatCents(sumGrossYtd)}`;
    $('iraMonthNet').textContent = formatCents(sumMonthNet);
    $('iraMonthExp').textContent = `${MONTH_SHORT[mIdx]} Exp: ${formatCents(monthExp)}`;
    const covEl = $('iraMonthCoverage');
    covEl.textContent = formatCents(coverage, true);
    covEl.className = `v num ${coverage >= 0 ? 'text-good' : 'text-bad'}`;
    $('iraCoverageLabel').textContent = coverage >= 0 ? 'Monthly Surplus' : 'Monthly Shortfall';

    const container = $('fundingSourcesContainer');
    if (sources.length === 0) {
      container.innerHTML = `
        <div class="panel empty-state">
          <p>No IRA or retirement funding sources configured for ${escapeHtml(activeYear)}.</p>
          <p style="font-size:13px;">Tap <strong>+ Source</strong> above whenever you are ready to track monthly IRA distributions, tax withholding, and cash-flow coverage.</p>
        </div>`;
      return;
    }

    const typeLabels = {
      ira_traditional: 'Traditional IRA',
      ira_roth: 'Roth IRA',
      social_security: 'Social Security / Pension',
      brokerage: 'Brokerage / Other'
    };

    container.innerHTML = sources
      .map((src) => {
        const md = src.monthlyDistributions || {};
        const cur = md[activeMonth] || null;
        let ytdGross = 0;
        for (let i = 0; i < 12; i++) {
          const r = md[MONTHS[i]];
          if (r && r.grossCents) ytdGross += r.grossCents;
        }
        const target = src.annualTargetCents || 0;
        const pct = target > 0 ? (ytdGross / target) * 100 : 0;
        const grossVal = cur ? (cur.grossCents / 100).toFixed(2) : '';
        const taxPct = ((src.defaultTaxWithholdingRate || 0) * 100).toFixed(1);

        return `
          <article class="cat-card">
            <div class="cat-top">
              <div class="cat-title-wrap">
                <h3 class="cat-name">
                  ${escapeHtml(src.name)}
                  <span class="badge-mini">${typeLabels[src.type] || 'Funding'}</span>
                </h3>
                <div class="cat-meta num">
                  Annual Target: ${formatCents(target)} • YTD Gross: ${formatCents(ytdGross)} (${pct.toFixed(0)}%) • Withholding: ${taxPct}%
                </div>
              </div>
              <button class="icon-btn" data-edit-fund="${src.id}" title="Edit Source">✏</button>
            </div>

            <div class="month-entry-row">
              <div class="entry-input-wrap">
                <span class="entry-prefix">$</span>
                <input
                  type="text"
                  inputmode="decimal"
                  class="month-input num"
                  data-ira-input="${src.id}"
                  value="${grossVal}"
                  placeholder="${mLabel} gross distribution"
                />
              </div>
            </div>

            <div class="progress-track">
              <div class="progress-fill fill-good" style="width:${Math.min(100, pct).toFixed(1)}%"></div>
            </div>

            <div class="variance-row">
              <span class="v-pill v-neutral num">Gross: ${cur ? formatCents(cur.grossCents) : '—'}</span>
              <span class="v-pill v-warn num">Tax Withheld: ${cur ? formatCents(cur.withheldCents) : '—'}</span>
              <span class="v-pill v-good num">Net Deposit: ${cur ? formatCents(cur.netCents) : '—'}</span>
            </div>
          </article>`;
      })
      .join('');
  }

  // ---- 3-Stage Offline Excel / CSV Import Wizard ----
  function initWizardWithWorkbook(wb) {
    wizWorkbook = wb;
    if (!wb || !wb.sheetNames || wb.sheetNames.length === 0) {
      showToast('No readable sheets found in file.');
      return;
    }
    const sel = $('wizSheetSelect');
    sel.innerHTML = wb.sheetNames.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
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
        if (/category|item|expense|budget|annual|allocation/i.test(t)) score += 4;
      }
      if (score > bestScore) { bestScore = score; bestHeaderIdx = r; }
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
    const colCount = Math.max(headerRow.length, 14);

    let catGuess = 0, annualGuess = 1, janGuess = 2;
    const optionsHtml = [];
    for (let c = 0; c < colCount; c++) {
      const colLet = XlsxEngine.indexToColLetters(c);
      const lbl = String((headerRow[c] && headerRow[c].v) ?? '').trim();
      optionsHtml.push(`<option value="${c}">Col ${colLet}${lbl ? ` — ${escapeHtml(lbl)}` : ''}</option>`);
      if (/category|expense|item|account|description/i.test(lbl)) catGuess = c;
      if (/annual|budget|alloc|yearly|total\s*budget/i.test(lbl)) annualGuess = c;
      if (/^jan(\b|uary|-|\/|\s|$)/i.test(lbl) || /^0?1\/20\d{2}/.test(lbl)) janGuess = c;
    }

    const optStr = optionsHtml.join('');
    $('wizColCat').innerHTML = optStr;
    $('wizColAnnual').innerHTML = optStr;
    $('wizColJan').innerHTML = optStr;
    $('wizColCat').value = String(catGuess);
    $('wizColAnnual').value = String(annualGuess);
    $('wizColJan').value = String(janGuess);

    $('wizardStage2').style.display = 'block';
    buildWizardPreview();
  }

  function buildWizardPreview() {
    const sheetName = $('wizSheetSelect').value;
    const rows = wizWorkbook.sheets[sheetName] || [];
    const headerIdx = parseInt($('wizHeaderRow').value, 10) || 0;
    const colCat = parseInt($('wizColCat').value, 10);
    const colAnnual = parseInt($('wizColAnnual').value, 10);
    const colJan = parseInt($('wizColJan').value, 10);

    wizParsedRows = [];
    let currentGroup = 'General';

    for (let r = headerIdx + 1; r < rows.length; r++) {
      const row = rows[r] || [];
      const catCell = row[colCat] || { v: null, f: null };
      const rawName = String(catCell.v ?? '').trim();
      if (!rawName) continue;

      const annualCell = row[colAnnual] || { v: null, f: null };
      const annualCents = XlsxEngine.parseCurrencyToCents(annualCell.v);

      const monthlyActualsCents = createEmptyMonthMap();
      const notes = {};
      let ytdCents = 0;
      let hasAnyNumeric = annualCents !== null;
      let hasSumFormula = Boolean(annualCell.f && /\b(SUM|SUBTOTAL)\s*\(/i.test(annualCell.f));

      for (let m = 0; m < 12; m++) {
        const mCell = row[colJan + m] || { v: null, f: null };
        const mCents = XlsxEngine.parseCurrencyToCents(mCell.v);
        if (mCents !== null) {
          monthlyActualsCents[MONTHS[m]] = mCents;
          ytdCents += mCents;
          hasAnyNumeric = true;
        }
        if (mCell.f) {
          if (/\b(SUM|SUBTOTAL)\s*\(/i.test(mCell.f)) hasSumFormula = true;
          else notes[MONTHS[m]] = `Imported formula: =${mCell.f}`;
        }
      }

      if (!hasAnyNumeric) { currentGroup = rawName; continue; }

      const isTotalLabel = /^(total|subtotal|grand\s*total|sum|net|balance)\b/i.test(rawName);
      const excludeByDefault = hasSumFormula || isTotalLabel;
      const auditNote = hasSumFormula
        ? 'SUM/SUBTOTAL formula (excluded)'
        : isTotalLabel
        ? 'Total label (excluded)'
        : 'Ready';

      wizParsedRows.push({
        include: !excludeByDefault,
        name: rawName,
        group: currentGroup,
        annualBudgetCents: annualCents ?? 0,
        monthlyActualsCents,
        notes,
        ytdCents,
        auditNote
      });
    }

    renderWizardPreviewTable();
    $('wizardStage3').style.display = 'block';
  }

  function renderWizardPreviewTable() {
    $('wizPreviewBody').innerHTML = wizParsedRows
      .map(
        (item, idx) => `
      <tr class="${item.include ? '' : 'excluded-row'}">
        <td><input type="checkbox" data-wiz-idx="${idx}" ${item.include ? 'checked' : ''} /></td>
        <td><strong>${escapeHtml(item.name)}</strong></td>
        <td>${escapeHtml(item.group)}</td>
        <td class="num">${formatCents(item.annualBudgetCents)}</td>
        <td class="num">${formatCents(item.ytdCents)}</td>
        <td style="font-size:11px; color:var(--text-muted);">${escapeHtml(item.auditNote)}</td>
      </tr>`
      )
      .join('');
    updateWizardChecksum();
  }

  function updateWizardChecksum() {
    let sumAnnual = 0, sumYtd = 0;
    for (const r of wizParsedRows) {
      if (r.include) { sumAnnual += r.annualBudgetCents; sumYtd += r.ytdCents; }
    }
    $('wizCheckAnnual').textContent = formatCents(sumAnnual);
    $('wizCheckYtd').textContent = formatCents(sumYtd);
  }

  async function confirmWizardImport() {
    const targetYear = ($('wizYearInput').value || activeYear).trim();
    const mergeMode = $('wizMergeMode').checked;
    const selected = wizParsedRows.filter((r) => r.include);
    if (selected.length === 0) {
      showToast('Select at least one category row to import.');
      return;
    }

    const yearObj = ensureYearObj(targetYear);
    const importedCats = selected.map((r) => ({
      id: uid('cat'),
      name: r.name,
      group: r.group,
      annualBudgetCents: r.annualBudgetCents,
      rollover: false,
      monthlyActualsCents: r.monthlyActualsCents,
      notes: r.notes
    }));

    if (mergeMode) yearObj.categories.push(...importedCats);
    else yearObj.categories = importedCats;

    activeYear = targetYear;
    await persistState();
    renderAll();
    switchView('view-budget');
    showToast(`Imported ${importedCats.length} categories into ${targetYear}`);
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

  function closePassphraseModal() {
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
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  }

  function switchView(viewId) {
    document.querySelectorAll('.view-section').forEach((s) => s.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.remove('active'));
    const target = $(viewId);
    if (target) target.classList.add('active');
    const navBtn = document.querySelector(`.nav-item[data-view="${viewId}"]`);
    if (navBtn) navBtn.classList.add('active');
    if (viewId === 'view-charts') renderChartsView();
    if (viewId === 'view-ira') renderIraView();
  }

  function renderAll() {
    if (!state) return;
    renderYearAndMonthSelectors();
    renderBudgetView();
    renderIraView();
    if ($('view-charts').classList.contains('active')) renderChartsView();
    updateSecurityUI();
  }

  // ---- Event Wiring ----
  function bindEvents() {
    ['click', 'keydown', 'touchstart'].forEach((ev) =>
      document.addEventListener(ev, resetInactivityTimer, { passive: true })
    );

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
        const seed = $('setupSeedSample').checked ? createSampleState() : createEmptyState();
        const data = await CryptoStorage.initializeVault(p1, seed);
        hideGateAndEnterApp(data);
        showToast('AES-256-GCM Encrypted Vault Created');
      } catch (err) {
        errEl.textContent = err.message || 'Could not initialize encrypted vault.';
        errEl.style.display = 'block';
      }
    });

    // Restore encrypted .vault.json directly from Setup Gate
    $('gateRestoreInput').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const errEl = $('gateSetupError');
      errEl.style.display = 'none';
      try {
        const env = JSON.parse(await file.text());
        if (!env || !env.encrypted || !env.ciphertextB64) {
          throw new Error('Selected file is not an encrypted RetireLedger .vault.json backup.');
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

    // ---- Bottom Nav & Header ----
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    $('btnThemeToggle').addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme') || 'light';
      const next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('rl_theme', next);
      $('btnThemeToggle').textContent = next === 'dark' ? '☀️' : '🌙';
      if (state) { state.theme = next; persistState(); }
      if ($('view-charts').classList.contains('active')) renderChartsView();
    });

    $('btnLockHeader').addEventListener('click', () => {
      lockVaultToGate();
      showToast('Vault locked');
    });

    $('btnLockVaultNow').addEventListener('click', () => {
      lockVaultToGate();
      showToast('Vault locked');
    });

    // ---- Year & Month Selectors ----
    $('selectYear').addEventListener('change', (e) => { activeYear = e.target.value; renderAll(); });
    $('selectMonth').addEventListener('change', (e) => { activeMonth = e.target.value; renderAll(); });

    // ---- Budget Category Events ----
    $('categoryListContainer').addEventListener('change', async (e) => {
      const input = e.target.closest('input[data-month-input]');
      if (!input) return;
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === input.dataset.monthInput);
      if (!cat) return;

      const parsed = parseMathExpressionToCents(input.value);
      if (parsed.error) { showToast(parsed.error); return; }

      if (!cat.monthlyActualsCents) cat.monthlyActualsCents = createEmptyMonthMap();
      cat.monthlyActualsCents[activeMonth] = parsed.cents;
      if (parsed.expr) {
        if (!cat.notes) cat.notes = {};
        cat.notes[activeMonth] = `Formula entered: ${parsed.expr}`;
      }
      await persistState();
      renderBudgetView();
      renderIraView();
    });

    $('categoryListContainer').addEventListener('click', async (e) => {
      const toggleBtn = e.target.closest('[data-toggle-drawer]');
      if (toggleBtn) {
        const id = toggleBtn.dataset.toggleDrawer;
        if (expandedCards.has(id)) expandedCards.delete(id);
        else expandedCards.add(id);
        renderBudgetView();
        return;
      }

      const jumpCell = e.target.closest('[data-jump-month]');
      if (jumpCell) { activeMonth = jumpCell.dataset.jumpMonth; renderAll(); return; }

      const billBtn = e.target.closest('[data-add-bill]');
      if (billBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === billBtn.dataset.addBill);
        if (!cat) return;
        const cur = cat.monthlyActualsCents ? cat.monthlyActualsCents[activeMonth] : null;
        $('billCatId').value = cat.id;
        $('modalBillTitle').textContent = `Add Bill — ${cat.name}`;
        $('billCurrentInfo').textContent = `${MONTH_NAMES[MONTHS.indexOf(activeMonth)]} current total: ${cur !== null ? formatCents(cur) : '$0.00'}`;
        $('billAmountInput').value = '';
        $('billNoteInput').value = '';
        $('modalAddBill').classList.add('open');
        setTimeout(() => $('billAmountInput').focus(), 60);
        return;
      }

      const editBtn = e.target.closest('[data-edit-cat]');
      if (editBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === editBtn.dataset.editCat);
        if (!cat) return;
        $('modalCatTitle').textContent = 'Edit Category';
        $('catEditId').value = cat.id;
        $('catNameInput').value = cat.name;
        $('catGroupInput').value = cat.group || '';
        $('catAnnualInput').value = ((cat.annualBudgetCents || 0) / 100).toFixed(2);
        $('catRolloverInput').checked = Boolean(cat.rollover);
        $('btnDeleteCategory').style.display = 'inline-flex';
        $('modalCategory').classList.add('open');
        return;
      }

      const clearBtn = e.target.closest('[data-clear-month]');
      if (clearBtn) {
        const cat = ensureYearObj(activeYear).categories.find((c) => c.id === clearBtn.dataset.clearMonth);
        if (!cat) return;
        cat.monthlyActualsCents[activeMonth] = null;
        if (cat.notes) delete cat.notes[activeMonth];
        await persistState();
        renderBudgetView();
        renderIraView();
        showToast(`Cleared ${MONTH_SHORT[MONTHS.indexOf(activeMonth)]} for ${cat.name}`);
      }
    });

    // ---- Add / Edit Category Modal ----
    $('btnAddCategory').addEventListener('click', () => {
      $('modalCatTitle').textContent = 'Add Budget Category';
      $('catEditId').value = '';
      $('catNameInput').value = '';
      $('catGroupInput').value = 'Essential Living';
      $('catAnnualInput').value = '';
      $('catRolloverInput').checked = false;
      $('btnDeleteCategory').style.display = 'none';
      $('modalCategory').classList.add('open');
      setTimeout(() => $('catNameInput').focus(), 60);
    });

    $('btnCloseCatModal').addEventListener('click', () => $('modalCategory').classList.remove('open'));

    $('btnSaveCategory').addEventListener('click', async () => {
      const name = $('catNameInput').value.trim();
      const group = $('catGroupInput').value.trim() || 'General';
      const annualCents = XlsxEngine.parseCurrencyToCents($('catAnnualInput').value);
      const rollover = $('catRolloverInput').checked;
      if (!name || annualCents === null || annualCents < 0) {
        showToast('Enter a category name and valid annual budget.');
        return;
      }
      const yearObj = ensureYearObj(activeYear);
      const editId = $('catEditId').value;
      if (editId) {
        const cat = yearObj.categories.find((c) => c.id === editId);
        if (cat) { cat.name = name; cat.group = group; cat.annualBudgetCents = annualCents; cat.rollover = rollover; }
      } else {
        yearObj.categories.push({
          id: uid('cat'), name, group, annualBudgetCents: annualCents,
          rollover, monthlyActualsCents: createEmptyMonthMap(), notes: {}
        });
      }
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
      $('modalCategory').classList.remove('open');
      await persistState();
      renderAll();
      showToast('Category deleted');
    });

    // ---- Itemized Bill Modal ----
    $('btnCloseBillModal').addEventListener('click', () => $('modalAddBill').classList.remove('open'));
    $('btnSaveBill').addEventListener('click', async () => {
      const cat = ensureYearObj(activeYear).categories.find((c) => c.id === $('billCatId').value);
      const addCents = XlsxEngine.parseCurrencyToCents($('billAmountInput').value);
      const note = $('billNoteInput').value.trim();
      if (!cat || addCents === null) { showToast('Enter a valid bill amount.'); return; }

      const prev = cat.monthlyActualsCents[activeMonth] || 0;
      cat.monthlyActualsCents[activeMonth] = prev + addCents;
      if (!cat.notes) cat.notes = {};
      const entryStr = `${formatCents(addCents)}${note ? ` (${note})` : ''}`;
      cat.notes[activeMonth] = cat.notes[activeMonth] ? `${cat.notes[activeMonth]} + ${entryStr}` : entryStr;

      $('modalAddBill').classList.remove('open');
      await persistState();
      renderBudgetView();
      renderIraView();
      showToast(`Added ${formatCents(addCents)} to ${cat.name}`);
    });

    // ---- IRA / Funding Source Events ----
    $('btnAddFundingSource').addEventListener('click', () => {
      $('modalFundTitle').textContent = 'Add IRA / Funding Source';
      $('fundEditId').value = '';
      $('fundNameInput').value = '';
      $('fundTypeInput').value = 'ira_traditional';
      $('fundTargetInput').value = '';
      $('fundTaxInput').value = '15';
      $('btnDeleteFund').style.display = 'none';
      $('modalFunding').classList.add('open');
    });

    $('btnCloseFundModal').addEventListener('click', () => $('modalFunding').classList.remove('open'));

    $('btnSaveFund').addEventListener('click', async () => {
      const name = $('fundNameInput').value.trim();
      const type = $('fundTypeInput').value;
      const targetCents = XlsxEngine.parseCurrencyToCents($('fundTargetInput').value) ?? 0;
      const taxRate = Math.max(0, Math.min(100, Number($('fundTaxInput').value) || 0)) / 100;
      if (!name) { showToast('Enter a funding source name.'); return; }

      const yearObj = ensureYearObj(activeYear);
      const editId = $('fundEditId').value;
      if (editId) {
        const src = yearObj.fundingSources.find((s) => s.id === editId);
        if (src) { src.name = name; src.type = type; src.annualTargetCents = targetCents; src.defaultTaxWithholdingRate = taxRate; }
      } else {
        yearObj.fundingSources.push({
          id: uid('src'), name, type, annualTargetCents: targetCents,
          defaultTaxWithholdingRate: taxRate, monthlyDistributions: createEmptyMonthMap()
        });
      }
      $('modalFunding').classList.remove('open');
      await persistState();
      renderIraView();
      showToast('Funding source saved');
    });

    $('btnDeleteFund').addEventListener('click', async () => {
      const yearObj = ensureYearObj(activeYear);
      yearObj.fundingSources = yearObj.fundingSources.filter((s) => s.id !== $('fundEditId').value);
      $('modalFunding').classList.remove('open');
      await persistState();
      renderIraView();
      showToast('Funding source deleted');
    });

    $('fundingSourcesContainer').addEventListener('change', async (e) => {
      const inp = e.target.closest('input[data-ira-input]');
      if (!inp) return;
      const src = ensureYearObj(activeYear).fundingSources.find((s) => s.id === inp.dataset.iraInput);
      if (!src) return;
      const parsed = parseMathExpressionToCents(inp.value);
      if (parsed.error) { showToast(parsed.error); return; }
      if (!src.monthlyDistributions) src.monthlyDistributions = createEmptyMonthMap();
      if (parsed.cents === null) {
        src.monthlyDistributions[activeMonth] = null;
      } else {
        const withheld = Math.round(parsed.cents * (src.defaultTaxWithholdingRate || 0));
        src.monthlyDistributions[activeMonth] = {
          grossCents: parsed.cents, withheldCents: withheld, netCents: parsed.cents - withheld
        };
      }
      await persistState();
      renderIraView();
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

    $('btnParsePaste').addEventListener('click', () => {
      const txt = $('excelPasteInput').value;
      if (!txt.trim()) { showToast('Paste rows copied from Excel first.'); return; }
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

    $('btnConfirmImport').addEventListener('click', confirmWizardImport);
    $('btnCancelImport').addEventListener('click', () => {
      wizWorkbook = null;
      wizParsedRows = [];
      $('wizardStage1').style.display = 'none';
      $('wizardStage2').style.display = 'none';
      $('wizardStage3').style.display = 'none';
      $('excelPasteInput').value = '';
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
          const blob = new Blob([JSON.stringify(env, null, 2)], { type: 'application/json' });
          triggerLocalDownload(blob, `retireledger-encrypted-${activeYear}.vault.json`);
          closePassphraseModal();
          showToast('Encrypted .vault.json downloaded');
        }
      });
    });

    $('jsonImportInput').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (!parsed || !parsed.encrypted || !parsed.ciphertextB64) {
          showToast('Only AES-256-GCM encrypted .vault.json files are accepted.');
          e.target.value = '';
          return;
        }
        openPassphraseModal({
          title: 'Decrypt & Restore .vault.json',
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
        triggerLocalDownload(blob, `retireledger-${activeYear}.xlsx`);
        showToast('Excel .xlsx workbook exported');
      } catch (err) {
        showToast(err.message);
      }
    });

    // ---- Vault: Biometric Fingerprint / Face ID Enrollment ----
    $('btnEnableBio').addEventListener('click', () => {
      openPassphraseModal({
        title: 'Enroll Fingerprint / Face ID',
        desc: 'Confirm your Master Password once so the app can wrap a hardware-bound copy of your vault key using your device\'s biometric authenticator (WebAuthn PRF).',
        label1: 'Current Master Password',
        buttonText: 'Continue to Biometrics',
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

    // ---- Year Cloning ----
    $('btnCloneYear').addEventListener('click', async () => {
      const newYr = String($('cloneTargetYear').value || '').trim();
      const infl = Number($('cloneInflationPct').value) || 0;
      if (!newYr || !/^\d{4}$/.test(newYr)) { showToast('Enter a valid 4-digit target year.'); return; }
      if (state.years[newYr] && !confirm(`Year ${newYr} already exists. Overwrite it?`)) return;

      const srcYear = ensureYearObj(activeYear);
      const mult = 1 + infl / 100;

      const clonedCats = srcYear.categories.map((c) => {
        const met = computeCategoryMetrics(c, '12');
        const baseNewBudget = Math.round((c.annualBudgetCents || 0) * mult);
        const rolloverCarry = c.rollover && met.remainingAnnual > 0 ? met.remainingAnnual : 0;
        const notes = {};
        if (rolloverCarry > 0) {
          notes['01'] = `Includes ${formatCents(rolloverCarry)} sinking-fund rollover from ${activeYear}`;
        }
        return {
          id: uid('cat'), name: c.name, group: c.group,
          annualBudgetCents: baseNewBudget + rolloverCarry,
          rollover: Boolean(c.rollover), monthlyActualsCents: createEmptyMonthMap(), notes
        };
      });

      const clonedSources = srcYear.fundingSources.map((s) => ({
        id: uid('src'), name: s.name, type: s.type,
        annualTargetCents: Math.round((s.annualTargetCents || 0) * mult),
        defaultTaxWithholdingRate: s.defaultTaxWithholdingRate,
        monthlyDistributions: createEmptyMonthMap()
      }));

      state.years[newYr] = { label: `${newYr} Retirement Budget`, categories: clonedCats, fundingSources: clonedSources };
      activeYear = newYr;
      activeMonth = '01';
      await persistState();
      renderAll();
      switchView('view-budget');
      showToast(`Cloned ${newYr} with ${infl}% adjustment`);
    });

    // ---- Sample & Reset ----
    $('btnLoadSample').addEventListener('click', async () => {
      if (!confirm('Load the sample 2026 retirement budget? This will replace current data inside your encrypted vault.')) return;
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
  async function init() {
    const savedTheme = localStorage.getItem('rl_theme') ||
      (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', savedTheme);
    $('btnThemeToggle').textContent = savedTheme === 'dark' ? '☀️' : '🌙';

    bindEvents();

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('SW register:', err));
    }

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
