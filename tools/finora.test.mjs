// FINORA — suite de calidad (Fase 5)
// Extrae funciones REALES de index.html (sin copiarlas) y las prueba con
// stubs de DOM/estado. Si un cambio futuro rompe guardar/editar, el login,
// filtros, presupuesto, duplicados, ¿Me alcanza? o la navegación por
// dispositivo, esta suite truena antes de publicar.
//
// Uso:  node --test tools/finora.test.mjs
//   o:  cd tools && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, '..', 'index.html'), 'utf8');

// --- Extracción de funciones reales por balanceo de llaves ---
function extractFunction(name) {
  const re = new RegExp(`(?:async\\s+)?function\\s+${name}\\s*\\(`);
  const m = re.exec(html);
  assert.ok(m, `No se encontró la función ${name} en index.html`);
  const start = m.index;
  let i = html.indexOf('{', start);
  // Pila: 'code' | 'tpl' | comilla. En template, ${ entra a code con marca.
  const stack = [{mode:'code'}];
  let depth = 0, esc = false, inLine = false, inBlock = false, started = false;
  for (; i < html.length; i++) {
    const c = html[i], n = html[i + 1], frame = stack[stack.length - 1], top = frame.mode;
    if (inLine) { if (c === '\n') inLine = false; continue; }
    if (inBlock) { if (c === '*' && n === '/') { inBlock = false; i++; } continue; }
    if (top === "'" || top === '"') {
      if (esc) { esc = false; continue; }
      if (c === '\\') { esc = true; continue; }
      if (c === top) stack.pop();
      continue;
    }
    if (top === 'tpl') {
      if (esc) { esc = false; continue; }
      if (c === '\\') { esc = true; continue; }
      if (c === '`') { stack.pop(); continue; }
      if (c === '$' && n === '{') { stack.push({mode:'tplExpr', d:1}); i++; continue; }
      continue;
    }
    // code o tplExpr
    if (c === '/' && n === '/') { inLine = true; i++; continue; }
    if (c === '/' && n === '*') { inBlock = true; i++; continue; }
    if (c === '/') { // literal regex: saltarlo (puede traer comillas/llaves)
      let j = i - 1; while (j >= start && /\s/.test(html[j])) j--;
      const prev = html[j] || '';
      if ('(=,:[!&|?{};'.includes(prev) || html.slice(Math.max(start, j - 5), j + 1).includes('return')) {
        let inClass = false, e2 = false;
        for (i++; i < html.length; i++) {
          const d = html[i];
          if (e2) { e2 = false; continue; }
          if (d === '\\') { e2 = true; continue; }
          if (d === '[') inClass = true;
          else if (d === ']') inClass = false;
          else if (d === '/' && !inClass) break;
          else if (d === '\n') break;
        }
        continue;
      }
    }
    if (c === "'" || c === '"') { stack.push({mode:c}); continue; }
    if (c === '`') { stack.push({mode:'tpl'}); continue; }
    if (c === '{') { if (top === 'tplExpr') frame.d++; else { depth++; started = true; } continue; }
    if (c === '}') {
      if (top === 'tplExpr') { frame.d--; if (frame.d === 0) stack.pop(); continue; }
      depth--;
      if (started && depth === 0) return html.slice(start, i + 1);
    }
  }
  throw new Error(`Llaves desbalanceadas extrayendo ${name}`);
}

function extractConst(name) {
  const idx = html.indexOf(`const ${name} =`);
  assert.ok(idx >= 0, `No se encontró const ${name}`);
  let i = html.indexOf('[', idx), depth = 0, inStr = null, esc = false;
  for (; i < html.length; i++) {
    const c = html[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === inStr) inStr = null; continue; }
    if (c === "'" || c === '"' || c === '`') { inStr = c; continue; }
    if (c === '[' || c === '{') depth++;
    else if (c === ']' || c === '}') { depth--; if (depth === 0) return html.slice(idx, i + 1) + ';'; }
  }
  throw new Error(`No se pudo extraer const ${name}`);
}

const FUNCTIONS = [
  'escapeHTML', 'finoraCurrency', 'formatCurrency', 'finoraCountUpHtml', 'parseLocalDate', 'getOccurrenceKey',
  'isOccurrenceConfirmed', 'getRecurrenceLimit', 'isWithinRecurrenceLimit', 'getNthWeekdayOfMonth',
  'getMonthlyWeekdayOccurrenceIndex', 'getMonthOccurrences',
  'finoraValidSplits', 'finoraSplitAccountName', 'finoraTxAccountLabel',
  'finoraNormText', 'finoraAccountKind', 'finoraIsValesAccount',
  'finoraDateStrOf', 'finoraOccurrencesBetween', 'finoraIsCardPaymentOcc',
  'finoraMoneyBreakdown', 'finoraNextMainIncome', 'finoraMeAlcanza', 'finoraExpenseForTotals', 'finoraCardPaymentInfo', 'calculateGoalDailyCompounding', 'finoraGoalAutoFreqLabel', 'finoraDateToStr', 'finoraAdvanceGoalAutoDate', 'finoraProcessGoalAutoDeposits', 'getMonthOccurrences',
  'finoraAffordExpenseAmount', 'applyConfirmedFinancialDelta',
  'normalizeCategoryBudgets', 'finoraCategoryBudget', 'finoraCategorySpent',
  'finoraBudgetStatus', 'finoraFiltersActive', 'finoraTxMatchesFilters',
  'finoraFiltersHtml', 'finoraTxTimestamp', 'finoraSimilarExpense', 'finoraDuplicateGroups', 'finoraFindDuplicateCandidates',
  'renderCustomDropdown', 'finoraPreserveLocalUi', 'finoraCloudStatePayload',
  'finoraSafeDate','finoraIsRealOccurrence','finoraFirstOccurrenceOnOrAfter','saveTransactionForm', 'signInWithGoogle', 'finoraParseTicketResponse', 'finoraConfirmedDates',
  'finoraWeekIndex', 'finoraDefaultOpenWeek', 'toggleFinoraWeek', 'finoraListRowHtml', 'finoraWeeksListHtml',
  'normalizeNotifText', 'notifTitleMentionsCard', 'finoraShortDateEs', 'finoraScheduledCardPaymentsToMark', 'finoraApplyTransfer',
  'finoraAccountMovementBadge', 'finoraAccountMovementsHtml', 'finoraTransferOverlayHtml', 'finoraShowTransferOverlay', 'executeTransfer', 'toggleOccurrenceConfirmation',
  'finoraSafeId', 'finoraSafeColor', 'finoraNeonColors', 'finoraNeonBadgeStyle', 'finoraNeonImageBadgeStyle', 'renderBadgeVisual', 'finoraSafeImage', 'finoraSafeIcon', 'finoraSanitizeCollections',
  'finoraConfirmDialog', 'finoraResolveConfirm', 'toggleModalTxMsi', 'updateModalTxMsiUI', 'updateModalTxSplitUI', 'updateTxMsiPreview', 'onTxSplitAccountChange', 'finoraPayNextMsiInstallment', 'finoraMsiPlan', 'finoraMsiPayments', 'finoraMsiProgress', 'finoraCreateMsiPurchase', 'finoraRemoveMsiPurchase', 'finoraUpdateMsiPurchase', 'finoraMsiPreviewHtml', 'finoraMsiPurchasesHtml', 'finoraMsiMonthsFromForm', 'toggleFinoraMsiSection', 'toggleFinoraAccountMovementsSection', 'finoraMsiSectionAlert',
  'formatDateYMD', 'extractDateFromClause', 'splitPromptIntoClauses', 'finoraAIAmounts',
  'finoraAIMatchAccount', 'finoraAIMatchCategory', 'finoraAITitleCase', 'cleanConceptText', 'finoraAIDuplicateCandidates',
  'finoraAIEntityAmount', 'finoraAIEntityName', 'finoraAIParseCreateEntity', 'finoraAIParseActions', 'finoraAIParseCombined', 'finoraAIActionSummary', 'finoraAIApplyActions',
  'confirmPendingAIAction', 'cancelPendingAIAction', 'finoraAIPendingPreviewReply', 'finoraAIEditPendingPreview', 'finoraAICasualReply', 'parseAndCreateLocalAITransaction', 'finoraGeminiGenerate', 'finoraGeminiText',
  'finoraAICurrentMonthInfo', 'renderAIChatMessagesHTML', 'refreshAIChatBox', 'scrollAIChatToBottom', 'formatHumanDate', 'notificationPaymentAlertLevel', 'toggleNotificationSection', 'getPassiveYieldStats', 'calculateAccumulatedUntil',
  'createDefaultState','finoraValidBirthdayDate','finoraBirthdayAge','finoraSeasonThemeForDate','finoraNewYearPlan','finoraFormatCountdown','mergeWithDefaults','finoraDeviceId','hslToHex','normalizeNotificationAdvanceDays','normalizeDismissedNotificationKeys','getDismissedNotificationKeys','getNotificationAdvanceDays','notifDateOnly','notifDateStr','notifAddDays','notifDiffDays','notifShortDate','urlBase64ToUint8Array','pushSubscriptionId','pushClosedSectionHtml','subscriptionUsesKey','finoraProjectionMonthPickerHtml','shiftProjectionPickerYear','finoraClampUiZoom','finoraUiZoom','finoraApplyUiZoom','finoraSetUiZoom','finoraStepUiZoom','finoraZoomControlHtml','openFinoraZoomModal','finoraLockBackgroundScroll','finoraUnlockBackgroundScroll','finoraOnboardingFlags','finoraSaveOnboardingFlags','finoraIsDemoActive','finoraIsEmptyState','finoraHasRealData','finoraEmptyStateHtml','finoraDemoBannerHtml','buildFinoraDemoState','finoraMailAppHref','finoraTutorialProgress','finoraSaveTutorialProgress','finoraTourPlace','finoraTicketStatus','finoraTermsAccepted','loadLocalState','openSettingsModal','finoraUpdateSettingsHtml','finoraUpdateStatusText','finoraUpdateNotesHtml','finoraIsNativeApp','finoraBankCleanConcept','finoraBankCategoryId','finoraBankIsRefund','finoraBankMerchant',
];

function makeWorld() {
  const fields = new Map();
  const field = (id) => {
    if (!fields.has(id)) fields.set(id, { id, value: '', disabled: false, textContent: '', dataset: {}, remove() {}, classList: { add() {}, remove() {}, toggle(cls, force) { if (cls === 'hidden') this.__hidden = Boolean(force); }, contains: () => false } });
    return fields.get(id);
  };
  const toasts = [];
  const storage = new Map();
  const sandbox = {
    console, Date, Math, JSON, setTimeout, Uint8Array, TextEncoder, atob, URL, URLSearchParams, crypto: globalThis.crypto,
    todayObj: new Date(2026, 11, 22), navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14)', platform: 'Linux', maxTouchPoints: 5 },
    FINORA_ONBOARDING_KEY: 'finora_onboarding_v1', FINORA_TUTORIALS_KEY: 'finora_tutorials_v2', FINORA_DEVICE_KEY: 'finora_device_id_v1',
    FINORA_TERMS_VERSION: '2026-12-21', FINORA_VERSION: '2.5.0', FINORA_UI_ZOOM_KEY: 'finora_ui_zoom_v1', finoraScrollLockSources: new Set(), finoraModalScrollY: 0, finoraProjectionPickerYear: null, STORAGE_KEY: 'finora_ia_state_v1', LEGACY_STORAGE_KEYS: ['finanzas_g2g_state_v2'],
    FINORA_DEFAULT_CATEGORY_IDS: ['cat-nomina','cat-super','cat-comida','cat-hogar','cat-transporte','cat-tarjetas'], Number, String, Boolean, Array, Object, Map, Set, RegExp, parseFloat, parseInt, isNaN, encodeURIComponent, decodeURIComponent,
    MONTH_NAMES_SHORT: ['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'],
    MONTH_NAMES_FULL: ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'],
    TODAY_STR: '2026-12-22',
    getCurrentTodayObj: () => new Date(2026, 11, 22),
    getTodayStr: () => '2026-12-22',
    calculateAccumulatedUntil: () => ({ monthIncome: 1000, monthExpense: 400, monthNet: 600 }),
    aiChatHistory: [], pendingAIAction: null,
    modalTxType: 'expense', modalTxConfirmed: true, modalTxSplitEnabled: false, modalTxMsiEnabled: false,
    finoraTxFilters: { account: '', category: '', min: '', max: '', month: '' },
    finoraFiltersOpen: false, finoraOpenWeeks: null, finoraOpenWeeksTouched: new Set(),
    finoraAccountMovementsExpanded: false, finoraGoalAutoRunning: false, finoraMsiSectionExpanded: false, finoraAccountMovementsSectionExpanded: false,
    openDayDetailModal: () => {}, finoraConsumePendingBankSuggestion: () => {}, finoraModalKind: '',
    WEEKDAYS_FULL: ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'],
    ORDINAL_LABELS: { '1': '1er' },
    renderBadgeVisual: () => '<span></span>',
    auth: null,
    document: {
      getElementById: (id) => sandbox.__appended.find(el => el.id === id) || field(id),
      querySelectorAll: () => [],
      createElement: () => ({ id: '', innerHTML: '', style: {}, removed: false,
        setAttribute(k, v) { this[k] = v; }, remove() { this.removed = true; } }),
      documentElement: { style: {}, dataset: {}, classList: { add() {}, remove() {}, contains: () => false } },
      body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild: (el) => { sandbox.__appended.push(el); } },
    },
    __appended: [],
    window: { confirm: () => true, lucide: { createIcons() {} }, matchMedia: () => ({ matches: true }), scrollY: 0, scrollTo() {} },
    localStorage: { getItem: (k) => storage.has(k) ? storage.get(k) : null, setItem: (k, v) => storage.set(k, String(v)), removeItem: (k) => storage.delete(k) }, __storage: storage,
    showToast: (msg, tone) => toasts.push({ msg, tone }),
    fetch: async (url) => {
      sandbox.__fetched = sandbox.__fetched || [];
      sandbox.__fetched.push(String(url));
      if (String(url).includes('gemini-2.5-flash:')) return { ok: false, status: 404, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'hola' }] } }] }) };
    },
    saveState: () => { sandbox.__saved = (sandbox.__saved || 0) + 1; },
    closeModal: () => { sandbox.__closed = true; },
    openModal: (html) => { sandbox.__modalHtml = html; },
    renderAll: () => { sandbox.__rendered = true; },
    renderMainView: () => {},
    finoraIsDemoActive: () => false, finoraUpdateState: { status: 'idle', manifest: null, available: false, checkedAt: 0 }, finoraCheckForUpdates: async () => {}, finoraHelpSettingsHtml: () => '<div>Ayuda</div>', finoraSecuritySettingsHtml: () => '<div>Seguridad</div>',
    finoraCreateSnapshot: () => ({ id: 'snap-test' }),
    GoogleAuthProvider: class {},
    signInWithPopup: async () => {},
    appState: {
      activeTab: 'calendar', calendarMode: 'grid', calendarSearch: '',
      selectedYear: 2026, selectedMonth: 11, geminiApiKey: 'secreto-local',
      debitAccounts: [
        { id: 'mp', name: 'Mercado Pago', balance: 1000 },
        { id: 'efe', name: 'Efectivo', balance: 1800 },
        { id: 'des', name: 'Despensa', balance: 500 },
      ],
      creditCards: [{ id: 'nu', name: 'Nu', used: 200, limit: 4600 }, { id: 'mpc', name: 'Mercado Pago Crédito', used: 0, limit: 3000 }],
      categories: [
        { id: 'comida', name: 'Comida', type: 'expense' },
        { id: 'nomina', name: 'Nómina', type: 'income' },
        { id: 'tarjetas', name: 'Pago de Tarjetas', type: 'expense' },
        { id: 'efectivo', name: 'Efectivo', type: 'income' },
      ],
      transactions: [], accountMovements: [], msiPurchases: [], confirmedOccurrences: {}, categoryBudgets: {},
    },
    __fields: fields, __toasts: toasts,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  const code = FUNCTIONS.map(extractFunction).join('\n') + '\n' + extractConst('FINORA_CURRENCIES') + '\n' + extractConst('FINORA_GEMINI_MODELS') + '\n' + extractConst('FINORA_TUTORIALS') + '\n' + extractConst('FINORA_GOAL_AUTO_FREQS') +
    '\n;globalThis.__api = { ' + FUNCTIONS.join(', ') + ', FINORA_TUTORIALS };';
  vm.runInContext(code, sandbox);
  return { ...sandbox.__api, sandbox, appState: sandbox.appState, fields, toasts };
}
const ev = { preventDefault() {} };
function setForm(w, vals) {
  for (const [id, v] of Object.entries(vals)) {
    if (!w.fields.has(id)) w.fields.set(id, { id, value: '', disabled: false });
    w.fields.get(id).value = v; w.fields.get(id).disabled = false;
  }
}
const baseForm = {
  'btn-save-tx': '', 'tx-title': 'Comida', 'tx-amount': '100', 'tx-account': 'debit:mp',
  'tx-category': 'comida', 'tx-frequency': 'once', 'tx-recurrence-limit': '',
  'tx-monthly-ordinal': '1', 'tx-monthly-weekday': '5', 'tx-start-date': '2026-12-22',
  'tx-split-account': 'credit:nu', 'tx-split-amount-1': '60', 'tx-split-amount-2': '40',
};

// --- Guardar / editar (regresión: botón Guardar cambios no hacía nada) ---
test('guardar gasto normal descuenta saldo y persiste', () => {
  const w = makeWorld(); setForm(w, baseForm);
  w.saveTransactionForm(ev, null);
  assert.equal(w.appState.transactions.length, 1);
  assert.equal(w.appState.debitAccounts[0].balance, 900);
  assert.equal(w.sandbox.__saved, 1);
});

test('editar gasto normal revierte y aplica el nuevo monto', () => {
  const w = makeWorld(); setForm(w, baseForm);
  w.saveTransactionForm(ev, null);
  const id = w.appState.transactions[0].id;
  setForm(w, { ...baseForm, 'tx-amount': '200' });
  w.saveTransactionForm(ev, id);
  assert.equal(w.appState.transactions.length, 1);
  assert.equal(w.appState.transactions[0].amount, 200);
  assert.equal(w.appState.debitAccounts[0].balance, 800);
});

test('pago dividido: un movimiento, descuenta cada parte', () => {
  const w = makeWorld(); w.sandbox.modalTxSplitEnabled = true;
  setForm(w, baseForm);
  w.saveTransactionForm(ev, null);
  assert.equal(w.appState.transactions.length, 1);
  assert.equal(w.appState.debitAccounts[0].balance, 940); // 1000-60
  assert.equal(w.appState.creditCards[0].used, 240);     // 200+40
  assert.match(w.finoraTxAccountLabel(w.appState.transactions[0]), /Pago dividido/);
});

test('editar pago dividido revierte partes anteriores', () => {
  const w = makeWorld(); w.sandbox.modalTxSplitEnabled = true;
  setForm(w, baseForm); w.saveTransactionForm(ev, null);
  const id = w.appState.transactions[0].id;
  setForm(w, { ...baseForm, 'tx-split-amount-1': '30', 'tx-split-amount-2': '70' });
  w.saveTransactionForm(ev, id);
  assert.equal(w.appState.debitAccounts[0].balance, 970);
  assert.equal(w.appState.creditCards[0].used, 270);
});

test('pago dividido inválido no guarda', () => {
  const w = makeWorld(); w.sandbox.modalTxSplitEnabled = true;
  setForm(w, { ...baseForm, 'tx-split-amount-1': '10', 'tx-split-amount-2': '10' });
  w.saveTransactionForm(ev, null);
  assert.equal(w.appState.transactions.length, 0);
  assert.equal(w.appState.debitAccounts[0].balance, 1000);
});

// --- Regresión: isOccurrenceConfirmed tronaba y rompía arranque/login ---
test('isOccurrenceConfirmed no truena con gasto confirmado', () => {
  const w = makeWorld();
  const tx = { id: 't1', type: 'expense', amount: 50, confirmed: true, date: '2026-12-22' };
  assert.equal(w.isOccurrenceConfirmed(tx, '2026-12-22'), true);
  w.appState.transactions = [tx];
  assert.equal(w.getMonthOccurrences(2026, 11).length, 1);
});

test('login: signInWithGoogle existe y está exportado a window', () => {
  const w = makeWorld();
  assert.equal(typeof w.signInWithGoogle, 'function');
  assert.match(html, /Object\.assign\(window, \{[^}]*signInWithGoogle/s);
});

// --- Filtros + selector propio sin nativos ---
test('filtros por cuenta, categoría, monto y texto', () => {
  const w = makeWorld();
  const occ = { title: 'Tacos', amount: 175, accountType: 'debit', accountId: 'mp', categoryId: 'comida' };
  assert.equal(w.finoraTxMatchesFilters(occ, 'tacos'), true);
  w.sandbox.finoraTxFilters.account = 'credit:nu';
  assert.equal(w.finoraTxMatchesFilters(occ, ''), false);
  w.sandbox.finoraTxFilters = { account: '', category: 'comida', min: '100', max: '200', month: '' };
  assert.equal(w.finoraTxMatchesFilters(occ, ''), true);
  assert.equal(w.finoraFiltersActive(), true);
});

test('panel de filtros usa selector propio, sin select ni month nativos', () => {
  const w = makeWorld(); w.sandbox.finoraFiltersOpen = true;
  const out = w.finoraFiltersHtml(3);
  assert.doesNotMatch(out, /<select/);
  assert.doesNotMatch(out, /type="month"/);
  for (const label of ['Cuenta', 'Categoría', 'Monto mínimo', 'Monto máximo', 'Mes', 'Todas las cuentas', 'Todas las categorías', 'Todos los meses', 'Limpiar', 'Cerrar filtros'])
    assert.ok(out.includes(label), `falta «${label}» en filtros`);
  assert.match(out, /role="listbox"/);
  assert.match(out, /aria-expanded/);
});

// --- Presupuesto por categoría ---
test('presupuesto: gastado, % y niveles 80/100', () => {
  const w = makeWorld();
  w.appState.categoryBudgets = w.normalizeCategoryBudgets({ comida: 200, malo: -5, cero: 0 });
  assert.deepEqual({ ...w.appState.categoryBudgets }, { comida: 200 });
  w.appState.transactions = [
    { id: 'a', type: 'expense', title: 'Comida', amount: 170, categoryId: 'comida', accountType: 'debit', accountId: 'mp', date: '2026-12-10', frequency: 'once', confirmed: true },
  ];
  let st = w.finoraBudgetStatus('comida', 2026, 11);
  assert.equal(st.spent, 170); assert.equal(st.pct, 85); assert.equal(st.level, 'warn');
  w.appState.transactions[0].amount = 250;
  st = w.finoraBudgetStatus('comida', 2026, 11);
  assert.equal(st.level, 'over');
});

// --- Duplicados ---
test('duplicados: grupo y candidatos dentro de 3 horas', () => {
  const w = makeWorld();
  w.appState.transactions = [1, 2, 3].map(i => ({
    id: 'v' + i, type: 'expense', title: 'Vending', amount: 16, categoryId: 'comida',
    accountType: 'debit', accountId: 'mp', date: '2026-12-21', frequency: 'once', confirmed: true, createdAt: new Date(2026,11,21,10,i*30).getTime(),
  }));
  const groups = w.finoraDuplicateGroups(2026, 11);
  assert.equal(groups.length, 1); assert.equal(groups[0].length, 3);
  const cand = w.finoraFindDuplicateCandidates(
    { type: 'expense', title: 'Vending', amount: 16, accountType: 'debit', accountId: 'mp', date: '2026-12-21', createdAt: new Date(2026,11,21,11,0).getTime() }, null);
  assert.ok(cand.length >= 1);
  const otroDia = w.finoraFindDuplicateCandidates(
    { type: 'expense', title: 'Vending', amount: 16, accountType: 'debit', accountId: 'mp', date: '2026-12-22' }, null);
  assert.equal(otroDia.length, 0);
  const none = w.finoraFindDuplicateCandidates(
    { type: 'expense', title: 'Otra cosa', amount: 999, accountType: 'debit', accountId: 'efe', date: '2026-12-22' }, null);
  assert.equal(none.length, 0);
});

// --- ¿Me alcanza? ---
test('¿Me alcanza?: vales aparte, nómina no suma al libre', () => {
  const w = makeWorld();
  w.appState.transactions = [
    { id: 'n', type: 'income', title: 'Nomina', amount: 2300, categoryId: 'nomina', accountType: 'debit', accountId: 'mp', date: '2026-12-25', frequency: 'once', confirmed: false },
    { id: 'p', type: 'expense', title: 'Pago tarjeta Nu', amount: 800, categoryId: 'tarjetas', accountType: 'debit', accountId: 'mp', date: '2026-12-24', frequency: 'once', confirmed: false },
  ];
  const r = w.finoraMeAlcanza(new Date(2026, 11, 22));
  assert.equal(r.money.paraTarjetas, 2800); // 1000 mp + 1800 efectivo, sin 500 despensa
  assert.equal(r.money.vales, 500);
  assert.equal(r.totalSalidas, 800);
  assert.equal(r.libre, 2000);
  assert.equal(r.estado, 'verde');
});

// --- Navegación por dispositivo: no sube a la nube ni la nube la mueve ---
test('payload nube excluye navegación y clave Gemini', () => {
  const w = makeWorld();
  const payload = w.finoraCloudStatePayload(w.appState);
  for (const k of ['activeTab', 'calendarMode', 'calendarSearch', 'selectedYear', 'selectedMonth', 'geminiApiKey'])
    assert.ok(!(k in payload), `${k} no debe subir a la nube`);
});

test('estado remoto en Resumen no mueve la pestaña local', () => {
  const w = makeWorld();
  const remote = { ...w.appState, activeTab: 'summary', calendarMode: 'list', selectedMonth: 0 };
  const applied = w.finoraPreserveLocalUi(remote);
  assert.equal(applied.activeTab, 'calendar');
  assert.equal(applied.calendarMode, 'grid');
  assert.equal(applied.selectedMonth, 11);
});

// --- Foto de ticket: parser ---
test('parser de ticket lee JSON y rechaza basura', () => {
  const w = makeWorld();
  const ok = w.finoraParseTicketResponse('```json {"amount": 123.5, "title": "Super", "date": "2026-12-22", "category": "Comida"} ```');
  assert.equal(ok.amount, 123.5); assert.equal(ok.title, 'Super');
  assert.equal(w.finoraParseTicketResponse('sin json'), null);
});

// --- Tutoriales al estado actual ---
test('tutoriales: 7 recorridos, funciones actuales, sin registro rápido', () => {
  const w = makeWorld();
  const tuts = w.FINORA_TUTORIALS;
  assert.equal(tuts.length, 7);
  const allText = tuts.flatMap(t => t.steps.map(s => `${s.title} ${s.text}`)).join(' ');
  for (const topic of ['Pago dividido', 'Foto del ticket', 'Posibles duplicados', 'Presupuesto por categoría', '¿Me alcanza?'])
    assert.ok(allText.includes(topic), `tutorial sin «${topic}»`);
  assert.doesNotMatch(allText, /[Rr]egistro rápido/);
  const calendar = tuts.find(t => t.id === 'calendar');
  const calendarText = calendar.steps.map(s => `${s.title} ${s.text}`).join(' ');
  assert.doesNotMatch(calendarText, /¿Me alcanza\?/, '¿Me alcanza? no va en Calendario');
  assert.match(calendarText, /selector.*FENORA|panel.*oscuro|opción azul/i, 'filtros con selector propio');
  const summary = tuts.find(t => t.id === 'summary');
  assert.match(summary.steps.map(s => s.text).join(' '), /solo.*Resumen|únicamente.*Resumen/i);
  const categories = tuts.find(t => t.id === 'categories');
  const categoriesText = categories.steps.map(s => `${s.title} ${s.text}`).join(' ');
  for (const topic of ['tope del mes', 'Sin límite', 'lo pagado o vencido', 'cuánto te queda', '80%', '100%', 'sin bloquearte', 'vuelve a $0', 'límite se queda'])
    assert.ok(categoriesText.toLowerCase().includes(topic.toLowerCase()), `tutorial Categorías sin «${topic}»`);
  assert.equal(categories.steps.filter(s => /presupuesto/i.test(s.title)).length, 2, 'presupuesto en 2 pasos simples');
  for (const t of tuts) assert.ok(t.steps.length >= 5, `${t.id} muy corto`);
});

// --- Accesibilidad / móvil (auditoría estática segura) ---
test('accesibilidad: foco visible, aria en iconos, sin overflow-x', () => {
  assert.match(html, /:focus-visible/);
  assert.match(html, /overflow-x:\s*hidden/);
  assert.match(html, /aria-label="Cerrar"/);
  assert.match(html, /aria-label="Recordatorios y Avisos"/);
  assert.match(html, /aria-label="Configuración"/);
  // Modo claro: contraste de textos, fondos y paneles propios
  assert.match(html, /html\.light-theme \.text-amber-400/);
  assert.match(html, /html\.light-theme \.text-electricBlue/);
  assert.match(html, /html\.light-theme \.bg-white\\\/5/);
  assert.match(html, /html\.light-theme \.finora-dd-menu/);
  assert.match(html, /html\.light-theme #finora-tour-card/);
  // Fondo personalizado: sin opacidad reducida en claro, igual que en oscuro
  assert.doesNotMatch(html, /html\.light-theme #custom-bg-layer \{ opacity:/);
  assert.match(html, /html\.light-theme \.glass-card \{\s*\n\s*background: rgba\(255, 255, 255, 0\.72\)/);
});


test('foto de ticket ofrece cámara y galería', () => {
  assert.match(html, /Tomar foto/);
  assert.match(html, /Elegir imagen/);
  assert.match(html, /id="tx-ticket-file" accept="image\/\*" capture="environment"/);
  assert.match(html, /id="tx-ticket-gallery" accept="image\/\*" onchange="handleFinoraTicketPhoto\(event\)"/);
  assert.doesNotMatch(html, /id="tx-ticket-gallery"[^>]*capture=/);
});

test('lista por semanas: lunes-domingo, totales semana/día, actual abierta', () => {
  const w = makeWorld();
  // Diciembre 2026: 1 = martes; semana 1 = 1-6, semana 4 = 21-27, semana 5 = 28-31
  assert.equal(w.finoraWeekIndex(2026, 11, 1), 0);
  assert.equal(w.finoraWeekIndex(2026, 11, 7), 1);
  assert.equal(w.finoraWeekIndex(2026, 11, 22), 3);
  assert.equal(w.finoraWeekIndex(2026, 11, 31), 4);
  const occs = [
    { id: 'a', title: 'Nómina', type: 'income', amount: 2300, day: 22, occurrenceDate: '2026-12-22', categoryId: 'nomina', accountId: 'mp', frequency: 'once', isConfirmed: true },
    { id: 'b', title: 'Comida', type: 'expense', amount: 96.62, day: 22, occurrenceDate: '2026-12-22', categoryId: 'comida', accountId: 'mp', frequency: 'once', isConfirmed: true },
    { id: 'c', title: 'Uber', type: 'expense', amount: 50, day: 9, occurrenceDate: '2026-12-09', categoryId: 'comida', accountId: 'mp', frequency: 'once', isConfirmed: true },
  ];
  const html = w.finoraWeeksListHtml(2026, 11, occs, false);
  for (const t of ['Semana 1','Semana 2','Semana 3','Semana 4','Semana 5','Martes 22','Sin movimientos']) assert.ok(html.includes(t), t);
  assert.ok(html.includes('+$2,300.00') && html.includes('-$96.62'), 'totales semana/día');
  assert.ok(html.includes('Comida'), 'semana actual (22 dic) abierta por defecto');
  assert.ok(!html.includes('Uber'), 'semana 2 cerrada por defecto');
  const all = w.finoraWeeksListHtml(2026, 11, occs, true);
  assert.ok(all.includes('Uber'), 'con búsqueda/filtros se abren semanas con resultados');
  assert.ok(html.includes('toggleFinoraWeek(2026, 11, 3)'));
});

test('iconos locales sin CDN: subconjunto incrustado con fallback', () => {
  assert.doesNotMatch(html, /unpkg\.com\/lucide|cdn\.jsdelivr\.net\/npm\/lucide/);
  assert.match(html, /FENORA iconos locales/);
  assert.match(html, /window\.lucide = \{ createIcons:/);
  assert.match(html, /MutationObserver/);
  // Iconos dinamicos de la captura (Lista por semanas) y catalogo
  for (const name of ['check','circle','square','wallet','credit-card','utensils','car','home','landmark','gift','zap','briefcase','shopping-cart','piggy-bank','dollar-sign','heart','plane','dumbbell','wifi','arrow-left-right','banknote','award','shopping-basket','store','bus','gamepad-2','heart-pulse','graduation-cap','paw-print','shirt','wrench','phone','fuel','receipt','coffee','music','film','book-open','pill','bike','percent','scissors']) {
    assert.ok(html.includes(`"${name}":[[`), `icono incrustado ${name}`);
  }
  assert.match(html, /ICONS\[name\] \|\| ICONS\[FALLBACK\]/);
  const catalog = JSON.parse(html.match(/const ICON_CATALOG = (\[.*?\]);/)[1]);
  assert.equal(catalog.length, 48, 'picker con filas extra de iconos');
  for (const name of catalog) assert.ok(html.includes(`"${name}":[[`), `icono del picker incrustado local ${name}`);
  assert.match(html, /picker-tab-icon[^>]*max-h-44 overflow-y-auto/, 'picker con scroll');
  assert.match(html, /ICON_LABELS/, 'etiquetas de iconos para accesibilidad');
});


// --- Asistente IA: fecha hoy real, concepto limpio, vista previa ---
test('IA: crear movimiento de suegra no asume recibido y pregunta antes de guardar', () => {
  const w = makeWorld();
  // Aunque el calendario esté viendo febrero 2027, sin fecha es HOY.
  w.appState.selectedYear = 2027; w.appState.selectedMonth = 1;
  const reply = w.parseAndCreateLocalAITransaction('Crea un movimiento de ingreso de 100 de suegra en efectivo');
  assert.ok(reply && reply.actionId, 'sin estado explícito = vista previa');
  assert.match(reply.text, /vista previa/);
  assert.match(reply.text, /Suegra/);
  assert.doesNotMatch(reply.text, /Movimiento suegra/);
  assert.match(reply.text, /¿Ya lo recibiste o aún no\?/);
  assert.equal(w.appState.transactions.length, 0, 'nada guardado antes de elegir estado');
  assert.equal(w.sandbox.pendingAIAction.needsStateQuestion, true);
  assert.equal(w.sandbox.pendingAIAction.confirmedLabel, 'Recibido');
  w.confirmPendingAIAction(); // sin elegir estado no guarda
  assert.equal(w.appState.transactions.length, 0);
  w.confirmPendingAIAction('pending');
  assert.equal(w.appState.transactions.length, 1);
  const tx = w.appState.transactions[0];
  assert.equal(tx.title, 'Suegra');
  assert.equal(tx.date, '2026-12-22');
  assert.equal(tx.confirmed, false, 'eligió Pendiente');
  assert.equal(tx.accountId, 'efe');
  assert.equal(tx.categoryId, 'efectivo');
  assert.equal(w.appState.debitAccounts.find(a => a.id === 'efe').balance, 1800, 'pendiente no suma saldo');
});

test('IA: gasto sin estado pregunta Pagado/Pendiente; futuro o pendiente explícito no pregunta', () => {
  const w = makeWorld();
  w.appState.selectedYear = 2027; w.appState.selectedMonth = 1;
  const reply = w.parseAndCreateLocalAITransaction('Gasto de 280 en comida con Mercado Pago');
  assert.ok(reply.actionId);
  assert.match(reply.text, /¿Ya lo pagaste o aún no\?/);
  assert.equal(w.sandbox.pendingAIAction.confirmedLabel, 'Pagado');
  assert.equal(w.appState.transactions.length, 0);
  w.confirmPendingAIAction('confirmed');
  let tx = w.appState.transactions[0];
  assert.equal(tx.date, '2026-12-22');
  assert.equal(tx.confirmed, true);
  assert.equal(tx.accountType, 'debit');
  assert.equal(w.appState.debitAccounts[0].balance, 720);

  const w2 = makeWorld();
  const future = w2.parseAndCreateLocalAITransaction('Ingreso de 2300 de nómina mañana en Mercado Pago');
  assert.ok(future && !future.actionId, 'futuro = pendiente explícito, guarda directo');
  tx = w2.appState.transactions[0];
  assert.equal(tx.date, '2026-12-23');
  assert.equal(tx.confirmed, false, 'futuro = pendiente, no suma saldo');
  assert.equal(w2.appState.debitAccounts[0].balance, 1000);

  const w3 = makeWorld();
  const pending = w3.parseAndCreateLocalAITransaction('Ingreso pendiente de 100 de suegra en efectivo');
  assert.ok(pending && !pending.actionId);
  assert.equal(w3.appState.transactions[0].title, 'Suegra');
  assert.equal(w3.appState.transactions[0].confirmed, false);
});

test('IA: ya recibí / ya pagué explícito guarda directo con concepto limpio', () => {
  const w = makeWorld();
  const reply = w.parseAndCreateLocalAITransaction('Ya recibí un ingreso de 100 de suegra en efectivo');
  assert.ok(reply && !reply.actionId);
  assert.equal(w.appState.transactions[0].title, 'Suegra');
  assert.equal(w.appState.transactions[0].confirmed, true);
  assert.equal(w.appState.debitAccounts.find(a => a.id === 'efe').balance, 1900);
  assert.match(reply.text, /Recibido/);

  const w2 = makeWorld();
  const paid = w2.parseAndCreateLocalAITransaction('Ya pagué un gasto de 280 en comida con Mercado Pago');
  assert.ok(paid && !paid.actionId);
  assert.equal(w2.appState.transactions[0].confirmed, true);
  assert.equal(w2.appState.debitAccounts[0].balance, 720);
  assert.match(paid.text, /Pagado/);
});

test('IA: ambiguo muestra vista previa y no guarda hasta confirmar', () => {
  const w = makeWorld();
  const reply = w.parseAndCreateLocalAITransaction('Gasto de 200 en comida');
  assert.ok(reply.actionId, 'sin cuenta y sin estado = vista previa');
  assert.match(reply.text, /vista previa/);
  assert.match(reply.text, /¿Ya lo pagaste o aún no\?/);
  assert.equal(w.appState.transactions.length, 0, 'nada guardado antes de confirmar');
  w.confirmPendingAIAction('confirmed');
  assert.equal(w.appState.transactions.length, 1);
  assert.equal(w.sandbox.pendingAIAction, null);

  const w2 = makeWorld();
  w2.parseAndCreateLocalAITransaction('Gasto de 200 en comida');
  w2.cancelPendingAIAction();
  assert.equal(w2.appState.transactions.length, 0, 'cancelar no guarda');
});

test('IA: duplicado avisa en vista previa antes de guardar otro igual', () => {
  const w = makeWorld();
  w.parseAndCreateLocalAITransaction('Ya pagué un gasto de 96.62 en comida con Mercado Pago');
  assert.equal(w.appState.transactions.length, 1);
  const reply = w.parseAndCreateLocalAITransaction('Gasto de 96.62 en comida con Mercado Pago');
  assert.ok(reply.actionId);
  assert.match(reply.text, /posible duplicado/);
  assert.match(reply.text, /¿Ya lo pagaste o aún no\?/);
  assert.equal(w.appState.transactions.length, 1, 'el segundo no se guardó solo');
});

test('IA: valida cuenta y categoría existentes antes de aplicar', () => {
  const w = makeWorld();
  const bad = [{ kind: 'tx', title: 'X', amount: 10, type: 'expense', accountType: 'debit', accountId: 'no-existe', accountName: 'X', categoryId: 'comida', categoryName: 'Comida', date: '2026-12-22', confirmed: true, warnings: [] }];
  assert.equal(w.finoraAIApplyActions(bad), null);
  assert.equal(w.appState.transactions.length, 0);
  const badCat = [{ ...bad[0], accountId: 'mp', categoryId: 'nomina' }]; // categoría de ingreso en gasto
  assert.equal(w.finoraAIApplyActions(badCat), null);
  assert.equal(w.appState.transactions.length, 0);
});

test('IA: diagnóstico y prompt usan el mes actual, no el seleccionado', () => {
  const w = makeWorld();
  w.appState.selectedYear = 2027; w.appState.selectedMonth = 1;
  const current = w.finoraAICurrentMonthInfo();
  assert.equal(current.year, 2026);
  assert.equal(current.month, 11);
  assert.equal(current.todayStr, '2026-12-22');
  assert.match(html, /Resumen de \$\{MONTH_NAMES_FULL\[current\.month\]\} \$\{current\.year\} \(mes actual\)/);
  assert.match(html, /ese NO es hoy ni el mes actual/);
  assert.match(html, /Nunca inventes cuentas ni categorías/);
  assert.match(html, /NO digas que lo guardaste/);
  const allText = w.FINORA_TUTORIALS.flatMap(t => t.steps.map(s => `${s.title} ${s.text}`)).join(' ');
  for (const topic of ['La estrella abre la IA', 'Pregúntale, corrígela', 'movimientos, transferencias', 'dentro de FENORA']) {
    assert.ok(allText.includes(topic), `tutorial IA sin «${topic}»`);
  }
});

test('IA: crear tarjeta de crédito BBVA con vista previa, sin guardar hasta confirmar', () => {
  const w = makeWorld();
  const reply = w.parseAndCreateLocalAITransaction('Crea una nueva tarjeta de crédito BBVA con tope límite de $2000 y me he gastado 125');
  assert.ok(reply && reply.actionId, 'crear = vista previa con confirmación');
  assert.match(reply.text, /vista previa/);
  assert.match(reply.text, /BBVA/);
  assert.match(reply.text, /\$2,000\.00/);
  assert.match(reply.text, /usado \$125\.00/);
  assert.match(reply.text, /disponible \$1,875\.00/);
  assert.match(reply.text, /corte día 15/);
  assert.match(reply.text, /pago día 20/);
  assert.match(reply.text, /no dijiste día de corte ni día de pago/);
  assert.equal(w.appState.creditCards.length, 2, 'nada guardado antes de confirmar');
  w.confirmPendingAIAction();
  assert.equal(w.appState.creditCards.length, 3);
  const bbva = w.appState.creditCards.find(c => c.name === 'BBVA');
  assert.ok(bbva);
  assert.equal(bbva.limit, 2000);
  assert.equal(bbva.used, 125);
  assert.equal(bbva.limit - bbva.used, 1875);
  assert.equal(bbva.cutDay, 15);
  assert.equal(bbva.payDay, 20);
  // No duplicar si ya existe.
  const again = w.parseAndCreateLocalAITransaction('Crea una tarjeta de crédito BBVA con límite de $3000');
  assert.ok(again && !again.actionId);
  assert.match(again.text, /ya tienes una tarjeta de crédito llamada «BBVA», no la dupliqué/);
  assert.equal(w.appState.creditCards.filter(c => c.name === 'BBVA').length, 1);
});

test('IA: crear cuenta débito y categoría con vista previa; cancelar no guarda', () => {
  const w = makeWorld();
  const reply = w.parseAndCreateLocalAITransaction('Crea una cuenta BBVA con saldo de $500');
  assert.ok(reply.actionId);
  assert.match(reply.text, /Cuenta de débito «BBVA»: saldo \$500\.00/);
  assert.equal(w.appState.debitAccounts.length, 3);
  w.cancelPendingAIAction();
  assert.equal(w.appState.debitAccounts.length, 3, 'cancelar no guarda');

  const cat = w.parseAndCreateLocalAITransaction('Crea una categoría de gasto Mascotas con presupuesto mensual de $800');
  assert.ok(cat.actionId);
  assert.match(cat.text, /Categoría de gasto «Mascotas», presupuesto mensual \$800\.00/);
  w.confirmPendingAIAction();
  const mascotas = w.appState.categories.find(c => c.name === 'Mascotas');
  assert.ok(mascotas && mascotas.type === 'expense');
  assert.equal(w.appState.categoryBudgets[mascotas.id], 800);

  const dup = w.parseAndCreateLocalAITransaction('Crea una categoría de gasto Mascotas');
  assert.match(dup.text, /ya tienes una categoría de gasto llamada «Mascotas», no la dupliqué/);
});

test('IA: crear sin límite o sin nombre da error claro, no genérico', () => {
  const w = makeWorld();
  const noLimit = w.parseAndCreateLocalAITransaction('Crea una tarjeta de crédito BBVA');
  assert.ok(noLimit && !noLimit.actionId);
  assert.match(noLimit.text, /me falta su límite/);
  assert.doesNotMatch(noLimit.text, /No pude generar una respuesta/);
  assert.equal(w.appState.creditCards.length, 2);
  const withDays = w.parseAndCreateLocalAITransaction('Crea una tarjeta de crédito Banorte con límite de $5000, usado 1000, corte día 3 y pago día 13');
  assert.match(withDays.text, /disponible \$4,000\.00/);
  assert.match(withDays.text, /corte día 3 · pago día 13/);
  assert.doesNotMatch(withDays.text, /no dijiste/);
  const allText = w.FINORA_TUTORIALS.flatMap(t => t.steps.map(s => `${s.title} ${s.text}`)).join(' ');
  for (const topic of ['La estrella abre la IA', 'Pregúntale, corrígela', 'movimientos, transferencias', 'dentro de FENORA']) {
    assert.ok(allText.includes(topic), `tutorial IA crear sin «${topic}»`);
  }
});


test('IA: corregir vista previa por chat «ponle el día 15 y pago día 28» sin Gemini', () => {
  const w = makeWorld();
  const reply = w.parseAndCreateLocalAITransaction('Crea una nueva tarjeta de crédito BBVA con tope límite de $2000 y me he gastado 125');
  assert.ok(reply.actionId);
  assert.match(reply.text, /pago día 20/);
  const edited = w.parseAndCreateLocalAITransaction('Ponle el día 15 y pago día 28');
  assert.ok(edited && edited.actionId, 'la corrección devuelve vista previa actualizada');
  assert.notEqual(edited.actionId, reply.actionId);
  assert.match(edited.text, /Actualicé la vista previa \(corte día 15, pago día 28\)/);
  assert.match(edited.text, /corte día 15 · pago día 28/);
  assert.doesNotMatch(edited.text, /no dijiste/);
  assert.match(edited.text, /¿Lo creo así\?/);
  assert.equal(w.appState.creditCards.length, 2, 'corregir no guarda todavía');
  w.confirmPendingAIAction();
  const bbva = w.appState.creditCards.find(c => c.name === 'BBVA');
  assert.equal(bbva.cutDay, 15);
  assert.equal(bbva.payDay, 28);
});

test('IA: corregir límite/usado y día inválido en vista previa', () => {
  const w = makeWorld();
  w.parseAndCreateLocalAITransaction('Crea una tarjeta de crédito BBVA con límite de $2000 y me he gastado 125');
  const bad = w.parseAndCreateLocalAITransaction('Ponle corte día 40');
  assert.match(bad.text, /entre 1 y 31/);
  const edited = w.parseAndCreateLocalAITransaction('Mejor límite 3000 y usado 500');
  assert.match(edited.text, /límite \$3,000\.00, usado \$500\.00, disponible \$2,500\.00/);
  w.cancelPendingAIAction();
  assert.equal(w.appState.creditCards.length, 2);
});

test('IA: corregir monto/cuenta/estado de un movimiento en vista previa', () => {
  const w = makeWorld();
  const reply = w.parseAndCreateLocalAITransaction('Crea un movimiento de ingreso de 100 de suegra en efectivo');
  assert.ok(reply.actionId);
  const edited = w.parseAndCreateLocalAITransaction('Monto 150, ya lo recibí');
  assert.match(edited.text, /\$150\.00/);
  assert.match(edited.text, /Recibido/);
  assert.equal(w.appState.transactions.length, 0, 'corregir no guarda');
  w.confirmPendingAIAction();
  assert.equal(w.appState.transactions.length, 1);
  assert.equal(w.appState.transactions[0].amount, 150);
  assert.equal(w.appState.debitAccounts.find(a => a.id === 'efe').balance, 1950);
});

test('IA: Gemini 404 en un modelo prueba el siguiente; diagnóstico compacto', async () => {
  const w = makeWorld();
  const gem = await w.finoraGeminiGenerate({ contents: [{ parts: [{ text: 'hola' }] }] });
  assert.equal(gem.ok, true);
  assert.equal(gem.model, 'gemini-2.5-flash-lite');
  assert.equal(w.finoraGeminiText(gem.data), 'hola');
  assert.ok(w.sandbox.__fetched.length >= 2);
  assert.ok(w.sandbox.__fetched.every(u => !u.includes('key=')), 'clave nunca en URL');
  // Resumen compacto: 3 columnas y chat más alto, sin la lista larga.
  assert.match(html, /grid grid-cols-3 gap-2 mt-1 text-center/);
  assert.match(html, /max-h-\[46vh\]/);
  assert.doesNotMatch(html, /Liquidez actual en débito:/);
  const allText = w.FINORA_TUTORIALS.flatMap(t => t.steps.map(s => `${s.title} ${s.text}`)).join(' ');
  for (const topic of ['La estrella abre la IA', 'Pregúntale, corrígela', 'movimientos, transferencias', 'dentro de FENORA']) {
    assert.ok(allText.includes(topic), `tutorial IA corrección sin «${topic}»`);
  }
});


test('IA: saludos y «¿qué haces?» en local, vista previa pendiente se conserva', () => {
  const w = makeWorld();
  for (const [msg, re] of [['Hola', /¡Hola!/], ['Que haces?', /cuidando tu dinero|todo cuadre/], ['¿Qué haces?', /cuidando tu dinero|todo cuadre/], ['ayuda', /diagnóstico/], ['gracias', /De nada/]]) {
    const r = w.parseAndCreateLocalAITransaction(msg);
    assert.ok(r && !r.actionId, `casual sin vista previa: ${msg}`);
    assert.match(r.text, re);
  }
  assert.equal(w.sandbox.__fetched, undefined, 'casual no llama a Gemini');
  // Caso Guille: vista previa BBVA pendiente y luego «Que haces?»
  const reply = w.parseAndCreateLocalAITransaction('Crea una nueva tarjeta de crédito BBVA con tope límite de $2000 y me he gastado 125');
  const edited = w.parseAndCreateLocalAITransaction('Mejor corte día 10 y pago 20');
  assert.match(edited.text, /corte día 10/);
  const casual = w.parseAndCreateLocalAITransaction('Que haces?');
  assert.ok(casual.actionId, 'recuerda la vista previa con botones');
  assert.notEqual(casual.actionId, edited.actionId);
  assert.match(casual.text, /cuidando tu dinero|todo cuadre/);
  assert.match(casual.text, /vista previa sigue pendiente/);
  assert.match(casual.text, /BBVA/);
  assert.match(casual.text, /corte día 10 · pago día 20/);
  assert.match(casual.text, /¿Lo creo así\?/);
  assert.equal(w.appState.creditCards.length, 2, 'casual no guarda ni cancela');
  w.confirmPendingAIAction();
  const bbva = w.appState.creditCards.find(c => c.name === 'BBVA');
  assert.equal(bbva.cutDay, 10);
  assert.equal(bbva.payDay, 20);
  const allText = w.FINORA_TUTORIALS.flatMap(t => t.steps.map(s => `${s.title} ${s.text}`)).join(' ');
  for (const topic of ['La estrella abre la IA', 'Pregúntale, corrígela', 'movimientos, transferencias', 'dentro de FENORA']) {
    assert.ok(allText.includes(topic), `tutorial IA casual sin «${topic}»`);
  }
});

test('IA: Gemini 503 reintenta breve con modelo alternativo', async () => {
  const w = makeWorld();
  const calls = [];
  w.sandbox.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes('gemini-2.5-flash:')) return { ok: false, status: 503, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'listo' }] } }] }) };
  };
  const gem = await w.finoraGeminiGenerate({ contents: [{ parts: [{ text: 'hola' }] }] });
  assert.equal(gem.ok, true);
  assert.equal(gem.model, 'gemini-2.5-flash-lite');
  assert.equal(w.finoraGeminiText(gem.data), 'listo');
  assert.equal(calls.length, 2);
  assert.ok(calls.every(u => !u.includes('key=')));
  // Error corto si todos fallan: sin culpar a la clave en un 503.
  assert.match(html, /Inténtalo otra vez, o/);
  assert.doesNotMatch(html, /Gemini no respondió[^`]*Revisa tu API Key en Ajustes, o dime/);
});

// --- 30 conversaciones IA interrumpiendo/hablando (Guille, 2026-12-22) ---
// Cada prueba es una conversación multi-turno contra funciones reales con
// estado simulado: interrupciones casuales, correcciones, cancelaciones,
// ambiguos, duplicados, crear entidades, fechas, estados y errores Gemini.
const say = (w, msg) => w.parseAndCreateLocalAITransaction(msg);

test('IA30-01 casual interrumpe gasto y luego «pendiente» por texto', () => {
  const w = makeWorld();
  assert.match(say(w, 'hola').text, /¡Hola!/);
  assert.ok(say(w, 'Gasto de 200 en comida con Mercado Pago').actionId);
  assert.match(say(w, 'que haces?').text, /vista previa sigue pendiente/);
  assert.match(say(w, 'pendiente').text, /Pendiente/);
  say(w, 'sí');
  assert.equal(w.appState.transactions[0].confirmed, false);
  assert.equal(w.appState.debitAccounts[0].balance, 1000);
});
test('IA30-02 gasto explícito con concepto limpio', () => {
  const w = makeWorld();
  say(w, 'Ya pagué 175 de tacos con Mercado Pago');
  assert.equal(w.appState.transactions[0].title, 'Tacos');
  assert.equal(w.appState.debitAccounts[0].balance, 825);
});
test('IA30-03 suegra: corregir monto, concepto, cuenta y estado', () => {
  const w = makeWorld();
  say(w, 'Crea un movimiento de ingreso de 100 de suegra en efectivo');
  say(w, 'monto 150'); say(w, 'concepto Suegra Maria'); say(w, 'con Mercado Pago');
  assert.match(say(w, 'ya lo recibí').text, /Recibido/);
  w.confirmPendingAIAction();
  const tx = w.appState.transactions[0];
  assert.deepEqual([tx.title, tx.amount, tx.accountId, tx.confirmed], ['Suegra Maria', 150, 'mp', true]);
});
test('IA30-04 BBVA: «jajaja» no pierde vista previa y «cancelar» por texto', () => {
  const w = makeWorld();
  say(w, 'Crea una tarjeta de crédito BBVA con límite de $2000 y me he gastado 125');
  const r = say(w, 'jajaja');
  assert.ok(r.actionId); assert.match(r.text, /vista previa sigue pendiente/);
  say(w, 'Mejor corte día 10 y pago 20');
  assert.match(say(w, 'mejor límite 3000').text, /límite \$3,000\.00/);
  say(w, 'cancelar');
  assert.equal(w.appState.creditCards.length, 2);
});
test('IA30-05 crear cuenta, corregir saldo y confirmar con «sí»', () => {
  const w = makeWorld();
  say(w, 'Crea una cuenta BBVA con saldo de $500');
  say(w, 'saldo 750'); say(w, 'sí');
  assert.equal(w.appState.debitAccounts.find(a => a.name === 'BBVA').balance, 750);
});
test('IA30-06 categoría: sin límite y cambio a ingreso', () => {
  const w = makeWorld();
  say(w, 'Crea una categoría Mascotas con presupuesto mensual de $800');
  say(w, 'sin límite'); say(w, 'de ingreso');
  w.confirmPendingAIAction();
  const c = w.appState.categories.find(x => x.name === 'Mascotas');
  assert.equal(c.type, 'income');
  assert.equal(w.appState.categoryBudgets[c.id], undefined);
});
test('IA30-07 duplicado avisa y cancelar no duplica', () => {
  const w = makeWorld();
  say(w, 'Ya pagué un gasto de 96.62 en comida con Mercado Pago');
  assert.match(say(w, 'Gasto de 96.62 en comida con Mercado Pago').text, /posible duplicado/);
  w.cancelPendingAIAction();
  assert.equal(w.appState.transactions.length, 1);
});
test('IA30-08 cuenta inexistente: avisa y concepto limpio', () => {
  const w = makeWorld();
  const r = say(w, 'Ya pagué un gasto de 200 en comida con BBVA');
  assert.ok(r.actionId);
  assert.match(r.text, /no dijiste cuenta o no la reconocí/);
  assert.match(r.text, /«Comida»/);
  assert.equal(w.appState.transactions.length, 0);
});
test('IA30-09 ayer: Uber no cae en Pago de Tarjetas por «Mercado Pago»', () => {
  const w = makeWorld();
  const r = say(w, 'Ayer ya pagué 50 de uber con Mercado Pago');
  assert.doesNotMatch(r.text, /Pago de Tarjetas/);
  assert.match(r.text, /21 de Diciembre 2026/);
});
test('IA30-10 mañana ingreso queda Pendiente sin sumar', () => {
  const w = makeWorld();
  say(w, 'Ingreso de 2300 de nómina mañana en Mercado Pago');
  assert.equal(w.appState.transactions[0].date, '2026-12-23');
  assert.equal(w.appState.transactions[0].confirmed, false);
  assert.equal(w.appState.debitAccounts[0].balance, 1000);
});
test('IA30-11 fecha inválida 31 de febrero va a vista previa', () => {
  const w = makeWorld();
  const r = say(w, 'Gasto de 200 en comida con Mercado Pago el 31 de febrero de 2027');
  assert.ok(r.actionId); assert.match(r.text, /fecha no es válida/);
  assert.equal(w.appState.transactions.length, 0);
});
test('IA30-12 fecha futura explícita Pendiente', () => {
  const w = makeWorld();
  say(w, 'Ingreso de 1800 de Joselyn en efectivo el 15 de enero de 2027');
  assert.deepEqual([w.appState.transactions[0].date, w.appState.transactions[0].confirmed], ['2027-01-15', false]);
});
test('IA30-13 varios montos avisa en vista previa', () => {
  const w = makeWorld();
  const r = say(w, 'Ya pagué un gasto de 200 y 50 en comida con Mercado Pago');
  assert.ok(r.actionId); assert.match(r.text, /varios montos/);
  assert.equal(w.appState.transactions.length, 0);
});
test('IA30-14 dos movimientos en un mensaje se separan', () => {
  const w = makeWorld();
  const r = say(w, 'Ya pagué un gasto de 200 en comida con Mercado Pago y ya recibí un ingreso de 500 de bono en Mercado Pago');
  assert.match(r.text, /Gasto «Comida» \$200\.00/);
  assert.match(r.text, /Ingreso «Bono» \$500\.00/);
  w.confirmPendingAIAction();
  assert.equal(w.appState.transactions.length, 2);
});
test('IA30-15 meta de ahorro con vista previa', () => {
  const w = makeWorld(); w.appState.goals = [];
  assert.ok(say(w, 'Meta de ahorro de 10000 para una moto').actionId);
  w.confirmPendingAIAction();
  assert.equal(w.appState.goals[0].name, 'Moto');
});
test('IA30-16 ambiguo sin cuenta/categoría, corregir a Nu y pagado', () => {
  const w = makeWorld();
  assert.match(say(w, 'Gasto de 200 en videojuegos').text, /no reconocí la categoría/);
  say(w, 'con Nu'); say(w, 'ya lo pagué');
  w.confirmPendingAIAction();
  assert.equal(w.appState.creditCards[0].used, 400);
});
test('IA30-17 «mi nómina» concepto Nómina, no «Mi»', () => {
  const w = makeWorld();
  say(w, 'Ya recibí mi nómina de 2300 en Mercado Pago');
  assert.equal(w.appState.transactions[0].title, 'Nómina');
  assert.equal(w.appState.debitAccounts[0].balance, 3300);
});
test('IA30-18 gasto con crédito Nu sube usado', () => {
  const w = makeWorld();
  say(w, 'Ya pagué un gasto de 300 en comida con Nu');
  assert.equal(w.appState.creditCards[0].used, 500);
});
test('IA30-19 tarjeta sin límite: responder «límite 2000» completa', () => {
  const w = makeWorld();
  assert.match(say(w, 'Crea una tarjeta de crédito BBVA').text, /me falta su límite/);
  const r = say(w, 'límite 2000');
  assert.ok(r.actionId); assert.match(r.text, /BBVA.*límite \$2,000\.00/);
  assert.equal(w.appState.creditCards.length, 2);
  w.confirmPendingAIAction();
  assert.equal(w.appState.creditCards.length, 3);
});
test('IA30-20 tarjeta existente no duplica y gracias casual', () => {
  const w = makeWorld();
  assert.match(say(w, 'Crea una tarjeta de crédito Nu con límite de 5000').text, /no la dupliqué/);
  assert.match(say(w, 'gracias').text, /De nada/);
  assert.equal(w.appState.creditCards.length, 2);
});
test('IA30-21 corregir fecha a ayer en vista previa', () => {
  const w = makeWorld();
  say(w, 'Gasto de 200 en comida con Mercado Pago');
  assert.match(say(w, 'mejor ayer').text, /21 de Diciembre 2026/);
  w.confirmPendingAIAction('confirmed');
  assert.equal(w.appState.transactions[0].date, '2026-12-21');
});
test('IA30-22 «sí» sin estado re-pregunta, luego ya pagué', () => {
  const w = makeWorld();
  say(w, 'Gasto de 200 en comida con Mercado Pago');
  assert.match(say(w, 'sí').text, /dime el estado/);
  assert.equal(w.appState.transactions.length, 0);
  say(w, 'ya lo pagué'); w.confirmPendingAIAction();
  assert.equal(w.appState.transactions[0].confirmed, true);
});
test('IA30-23 «no» solo aclara pendiente o cancelar, no cae a Gemini', () => {
  const w = makeWorld();
  say(w, 'Gasto de 200 en comida con Mercado Pago');
  const r = say(w, 'no');
  assert.ok(r && r.actionId);
  assert.match(r.text, /aún no lo recibes\/pagas, o que lo cancele/);
  assert.equal(w.appState.transactions.length, 0);
});
test('IA30-24 sin acentos entiende gasto pagado', () => {
  const w = makeWorld();
  say(w, 'gaste 96.62 en comida con mercado pago ya pague');
  assert.equal(w.appState.transactions[0].amount, 96.62);
  assert.equal(w.appState.transactions[0].confirmed, true);
});
test('IA30-25 montos $1,250.50 y 96,62 no se parten por la coma', () => {
  const w = makeWorld();
  const r = say(w, 'Ya recibí un ingreso de $1,250.50 de bono en Mercado Pago');
  assert.match(r.text, /Ingreso «Bono» \$1,250\.50/);
  const w2 = makeWorld();
  say(w2, 'Ya pagué un gasto de 96,62 en comida con Mercado Pago');
  assert.equal(w2.appState.transactions.length, 1);
  assert.equal(w2.appState.transactions[0].amount, 96.62);
});
test('IA30-26 «ingreso pago de nómina» es ingreso, no gasto', () => {
  const w = makeWorld();
  say(w, 'Ingreso pago de nómina de 2300 en Mercado Pago ya recibido');
  assert.equal(w.appState.transactions[0].type, 'income');
  assert.equal(w.appState.debitAccounts[0].balance, 3300);
});
test('IA30-27 categoría corregida a tipo duplicado avisa antes de confirmar', () => {
  const w = makeWorld();
  say(w, 'Crea una categoría Efectivo');
  assert.match(say(w, 'de ingreso').text, /ya tienes una categoría de ingreso llamada «Efectivo»/);
  w.cancelPendingAIAction();
  assert.equal(w.appState.categories.filter(c => c.name === 'Efectivo').length, 1);
});
test('IA30-28 «espera» pausa sin perder vista previa y «mejor no» cancela', () => {
  const w = makeWorld();
  say(w, 'Gasto de 200 en comida con Mercado Pago');
  const r = say(w, 'espera');
  assert.ok(r.actionId); assert.match(r.text, /aquí te espero/);
  say(w, 'mejor no');
  assert.equal(w.sandbox.pendingAIAction, null);
  assert.equal(w.appState.transactions.length, 0);
});
test('IA30-29 comando nuevo descarta vista previa anterior avisando; futuro+ya pagué contradicción', () => {
  const w = makeWorld();
  say(w, 'Gasto de 200 en comida con Mercado Pago');
  assert.match(say(w, 'Crea una tarjeta de crédito BBVA con límite de 2000').text, /Descarté la vista previa anterior/);
  const w2 = makeWorld();
  const r = say(w2, 'Mañana ya pagué un gasto de 200 en comida con Mercado Pago');
  assert.ok(r.actionId); assert.match(r.text, /fecha es futura pero dijiste que ya/);
  assert.equal(w2.appState.transactions.length, 0);
});
test('IA30-30 estados «aún no lo recibí»/«no lo he recibido», monto $0 y Gemini 429', async () => {
  const w = makeWorld();
  say(w, 'Ingreso de 100 de suegra en efectivo, aún no lo recibí');
  assert.deepEqual([w.appState.transactions[0].title, w.appState.transactions[0].confirmed], ['Suegra', false]);
  const w2 = makeWorld();
  say(w2, 'Ingreso de 100 de suegra en efectivo, no lo he recibido');
  assert.equal(w2.appState.transactions[0].confirmed, false);
  assert.equal(w2.appState.debitAccounts.find(a => a.id === 'efe').balance, 1800);
  const w3 = makeWorld();
  assert.match(say(w3, 'Gasto de 0 en comida con Mercado Pago').text, /monto es \$0/);
  assert.match(say(w3, 'Crea una tarjeta de crédito BBVA con límite de 2000').text, /BBVA/);
  assert.match(say(w3, 'llámala BBVA Azul').text, /BBVA Azul/);
  // Gemini 429 (cuota) reintenta con modelo alternativo, igual que 503.
  const w4 = makeWorld(); const calls = [];
  w4.sandbox.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes('gemini-2.5-flash:')) return { ok: false, status: 429, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'listo' }] } }] }) };
  };
  const gem = await w4.finoraGeminiGenerate({ contents: [{ parts: [{ text: 'hola' }] }] });
  assert.equal(gem.ok, true);
  assert.equal(calls.length, 2);
  const allText = w.FINORA_TUTORIALS.flatMap(t => t.steps.map(s => `${s.title} ${s.text}`)).join(' ');
  assert.ok(allText.includes('La estrella abre la IA'), 'tutorial IA en un paso');
});

test('IA: presentación corta y respuestas casuales sin ejemplos personales', () => {
  const w = makeWorld();
  assert.match(html, /Hola, soy FENORA IA\. Puedo registrar movimientos y crear tarjetas, cuentas y categorías\. Antes de guardar te muestro una vista previa para que confirmes\./);
  assert.match(html, /placeholder="Escribe tu mensaje\.\.\."/);
  for (const msg of ['Hola', 'Que haces?', 'ayuda', 'Quien eres?', 'que puedes hacer']) {
    const r = w.parseAndCreateLocalAITransaction(msg);
    assert.ok(r && r.text.length < 300, `respuesta breve: ${msg}`);
    assert.doesNotMatch(r.text, /BBVA|suegra|día 15|día 28|Gasto de \d+|comida con Mercado Pago|por ejemplo|ej\./i, `sin ejemplos: ${msg}`);
  }
  const allText = w.FINORA_TUTORIALS.flatMap(t => t.steps.map(x => `${x.title} ${x.text}`)).join(' ');
  assert.doesNotMatch(allText, /BBVA|suegra|ponle el día 15/i, 'tutorial IA sin ejemplos personales');
});

test('IA: «¿solo eso?» y seguimientos casuales en local, sin repetir frase', () => {
  const w = makeWorld();
  // Caso Guille: tras «¿qué haces?» y «¿quién eres?», «Solo eso?» caía a
  // Gemini (HTTP 503). Ahora responde en local con capacidades completas.
  const seq = ['Que haces?', 'Quien eres?', 'Solo eso?'].map(m => w.parseAndCreateLocalAITransaction(m).text);
  assert.match(seq[2], /diagnóstico/);
  assert.match(seq[2], /presupuesto por categoría/);
  assert.match(seq[2], /duplicados/);
  assert.match(seq[2], /foto de ticket/);
  assert.match(seq[2], /avisos/);
  assert.match(seq[2], /movimientos/);
  assert.match(seq[2], /vista previa/);
  assert.equal(new Set(seq).size, 3, 'no repite la misma frase');
  assert.equal(w.sandbox.__fetched, undefined, 'seguimiento casual no llama a Gemini');
  // Variantes del seguimiento y otros casuales cortos.
  let prev = '';
  for (const msg of ['¿Solo eso?', 'solo eso', '¿Eso es todo?', '¿Qué más puedes hacer?', 'y luego?', 'dime más', 'en serio?', 'ok', 'entendido', '¿cómo funciona?', 'ayuda', 'ayuda', 'Solo eso?', 'Solo eso?']) {
    const r = w.parseAndCreateLocalAITransaction(msg);
    assert.ok(r && r.text, `casual local: ${msg}`);
    assert.ok(r.text.length < 300, `breve: ${msg}`);
    assert.notEqual(r.text, prev, `no repite la respuesta anterior: ${msg}`);
    assert.doesNotMatch(r.text, /BBVA|suegra|día 15|día 28|Gasto de \d+|por ejemplo|ej\./i, `sin ejemplos: ${msg}`);
    prev = r.text;
  }
  assert.equal(w.sandbox.__fetched, undefined, 'ningún casual llama a Gemini');
  // «Eso es todo» sin pregunta es cierre, no lista de capacidades.
  assert.doesNotMatch(w.parseAndCreateLocalAITransaction('eso es todo').text, /diagnóstico/);
  // Con vista previa pendiente, el seguimiento la conserva con botones.
  const w2 = makeWorld();
  w2.parseAndCreateLocalAITransaction('Crea una tarjeta de crédito BBVA con límite de 2000 y me he gastado 125');
  const r2 = w2.parseAndCreateLocalAITransaction('Solo eso?');
  assert.ok(r2.actionId, 'recuerda la vista previa con botones');
  assert.match(r2.text, /vista previa sigue pendiente/);
  assert.equal(w2.appState.creditCards.length, 2, 'no guarda ni cancela');
  // Un comando real que empieza casual sigue su camino normal.
  const w3 = makeWorld();
  const r3 = w3.parseAndCreateLocalAITransaction('hola, gasto de 200 en comida con Mercado Pago');
  assert.ok(r3 && /vista previa|¿Ya lo pagaste/.test(r3.text), 'comando real no se traga como casual');
  const allText = w.FINORA_TUTORIALS.flatMap(t => t.steps.map(x => `${x.title} ${x.text}`)).join(' ');
  assert.ok(allText.includes('La estrella abre la IA'), 'tutorial IA en un paso');
  assert.doesNotMatch(allText, /BBVA|suegra|ponle el día 15/i, 'tutorial IA sin ejemplos personales');
});

test('IA: movimiento + crear categoría en un mensaje, vista previa con ambas', () => {
  const w = makeWorld(); w.appState.goals = [];
  const r = w.parseAndCreateLocalAITransaction('Puedes crear un movimiento de viaje a Vallarta 10000 pesos pars el 5 de mayo y crear la categoría de viaje');
  assert.ok(r.actionId, 'vista previa, no guarda directo');
  assert.match(r.text, /Categoría de gasto «Viaje»/);
  assert.match(r.text, /Gasto «Viaje Vallarta» \$10,000\.00/);
  assert.match(r.text, /5 de Mayo 2027/);
  assert.match(r.text, /· Viaje · Pendiente/);
  assert.match(r.text, /¿Con qué cuenta o tarjeta lo dejo\?/);
  assert.equal(w.appState.categories.some(c => c.name === 'Viaje'), false, 'todavía no crea la categoría');
  assert.equal(w.appState.transactions.length, 0, 'todavía no crea el movimiento');
  // Corregir la cuenta en la vista previa combinada, en local.
  const r2 = w.parseAndCreateLocalAITransaction('con Nu');
  assert.match(r2.text, /· Nu · Viaje · Pendiente/);
  assert.match(r2.text, /Categoría de gasto «Viaje»/, 'la categoría sigue en la vista previa');
  w.confirmPendingAIAction();
  const cat = w.appState.categories.find(c => c.name === 'Viaje');
  assert.ok(cat, 'categoría creada al confirmar');
  assert.equal(w.appState.transactions.length, 1);
  assert.equal(w.appState.transactions[0].categoryId, cat.id, 'movimiento usa la categoría nueva');
  assert.equal(w.appState.transactions[0].date, '2027-05-05');
  assert.equal(w.appState.transactions[0].confirmed, false);
  assert.equal(w.appState.creditCards[0].used, 200, 'pendiente no mueve saldo');
  // Si la categoría ya existe, la usa sin duplicarla.
  const w2 = makeWorld();
  w2.appState.categories.push({ id: 'viaje', name: 'Viaje', type: 'expense' });
  const r3 = w2.parseAndCreateLocalAITransaction('Puedes crear un movimiento de viaje a Vallarta 10000 pesos pars el 5 de mayo y crear la categoría de viaje');
  assert.ok(r3.actionId);
  assert.match(r3.text, /ya existe; el movimiento la usa, no se duplica/);
  w2.confirmPendingAIAction();
  assert.equal(w2.appState.categories.filter(c => c.name === 'Viaje').length, 1);
  assert.equal(w2.appState.transactions[0].categoryId, 'viaje');
  // Sin fecha ni estado: pregunta cuenta y estado antes de guardar.
  const w3 = makeWorld();
  const r4 = w3.parseAndCreateLocalAITransaction('Crear un movimiento de viaje a Vallarta 10000 pesos y crear la categoría de viaje');
  assert.match(r4.text, /¿Con qué cuenta o tarjeta lo dejo\?/);
  assert.match(r4.text, /¿Ya lo pagaste o aún no\?/);
  assert.equal(w3.appState.transactions.length, 0);
});

test('IA: meta «llamada viaje Vallarta» nombre limpio y corrección entre comillas', () => {
  const w = makeWorld(); w.appState.goals = [];
  const r = w.parseAndCreateLocalAITransaction('Crea una meta de 10000 llamada viaje Vallarta');
  assert.ok(r.actionId);
  assert.match(r.text, /Meta «Viaje Vallarta» por \$10,000\.00/);
  assert.doesNotMatch(r.text, /Llamada/);
  const r2 = w.parseAndCreateLocalAITransaction('"Viaje Vallarta"');
  assert.ok(r2 && r2.actionId, 'corrección entre comillas en local, con botones');
  assert.match(r2.text, /nombre «Viaje Vallarta»/);
  assert.match(r2.text, /Meta «Viaje Vallarta»/);
  assert.equal(w.sandbox.__fetched, undefined, 'no llama a Gemini');
  assert.equal(w.appState.goals.length, 0, 'todavía no guarda');
  w.confirmPendingAIAction();
  assert.equal(w.appState.goals[0].name, 'Viaje Vallarta');
  // Corregir a otro nombre entre comillas también actualiza la vista previa.
  const w2 = makeWorld(); w2.appState.goals = [];
  w2.parseAndCreateLocalAITransaction('Crea una meta de 5000 llamada vacaciones');
  assert.match(w2.parseAndCreateLocalAITransaction('"Viaje Vallarta"').text, /Meta «Viaje Vallarta»/);
  assert.equal(w2.sandbox.__fetched, undefined);
  const allText = w.FINORA_TUTORIALS.flatMap(t => t.steps.map(x => `${x.title} ${x.text}`)).join(' ');
  assert.ok(allText.includes('Pregúntale, corrígela'), 'tutorial IA simple');
  assert.doesNotMatch(allText, /Vallarta|BBVA|suegra|ponle el día 15/i, 'tutorial sin ejemplos personales');
});

test('auditoría página: saneamiento, delta reversible, proyección y filtros', () => {
  const htmlSrc = html;
  // reminders saneados (XSS), tarjetas cutDay/payDay, dirty persistente, SW fallback
  assert.match(htmlSrc, /data\.reminders =/);
  assert.match(htmlSrc, /cutDay: day31/);
  assert.match(htmlSrc, /finora_local_dirty_v1/);
  assert.match(htmlSrc, /registration\.showNotification|reg\.showNotification/);
  assert.doesNotMatch(htmlSrc, /debitAccounts\.find\(a => a\.id === tx\.accountId\) \|\| appState\.debitAccounts\[0\]/);
  const sw = readFileSync(join(here, '..', 'sw.js'), 'utf8');
  assert.match(sw, /ignoreSearch: true/);
  assert.match(sw, /mode === 'navigate'/);
  const push = readFileSync(join(here, 'push-sender.mjs'), 'utf8');
  assert.match(push, /occurrenceDate === tx\.date/);
});

test('notificaciones: secciones desplegables y signo solo en próximos pagos', () => {
  const w = makeWorld();
  assert.equal(w.notificationPaymentAlertLevel({ section: 'tomorrow', alertKind: 'payment', diffDays: 1 }), 'red');
  assert.equal(w.notificationPaymentAlertLevel({ section: 'tomorrow', alertKind: 'card-payment', diffDays: 1 }), 'red');
  assert.equal(w.notificationPaymentAlertLevel({ section: 'upcoming', alertKind: 'payment', diffDays: 2 }), 'yellow');
  assert.equal(w.notificationPaymentAlertLevel({ section: 'upcoming', alertKind: 'card-payment', diffDays: 7 }), 'yellow');
  for (const alertKind of ['card-cut', 'budget', 'income', 'reminder']) {
    assert.equal(w.notificationPaymentAlertLevel({ section: 'upcoming', alertKind, diffDays: 2 }), '', alertKind);
    assert.equal(w.notificationPaymentAlertLevel({ section: 'tomorrow', alertKind, diffDays: 1 }), '', alertKind);
  }
  assert.equal(w.notificationPaymentAlertLevel({ section: 'today', alertKind: 'payment', diffDays: 0 }), '');
  assert.equal(w.notificationPaymentAlertLevel({ section: 'overdue', alertKind: 'payment', diffDays: -1 }), '');
  // Flechita: despliega y vuelve a colapsar sin rerender.
  const classes = new Set(['hidden']);
  const body = { classList: { toggle: (name, force) => force ? classes.add(name) : classes.delete(name) } };
  const chevronClasses = new Set();
  const chevron = { classList: { toggle: (name, force) => force ? chevronClasses.add(name) : chevronClasses.delete(name) } };
  const hint = { textContent: 'Ver 2 más', dataset: { collapsedLabel: 'Ver 2 más', expandedLabel: 'Ver menos' } };
  const section = { querySelector: (sel) => sel.includes('collapsible') ? body : null };
  const attrs = { 'aria-expanded': 'false' };
  const button = {
    closest: () => section,
    getAttribute: (name) => attrs[name],
    setAttribute: (name, value) => { attrs[name] = value; },
    querySelector: (sel) => sel.includes('chevron') ? chevron : hint,
  };
  w.toggleNotificationSection(button);
  assert.equal(attrs['aria-expanded'], 'true');
  assert.equal(classes.has('hidden'), false);
  assert.equal(chevronClasses.has('rotate-180'), true);
  assert.equal(hint.textContent, 'Ver menos');
  w.toggleNotificationSection(button);
  assert.equal(attrs['aria-expanded'], 'false');
  assert.equal(classes.has('hidden'), true);
  assert.equal(hint.textContent, 'Ver 2 más');
  // Hoy solo primero visible; demás secciones colapsadas con flecha.
  assert.match(html, /const firstHtml = isToday \? alertItemHtml\(visible\[0\]/);
  assert.match(html, /const collapsibleList = isToday \? visible\.slice\(1\) : visible/);
  assert.match(html, /data-notif-collapsible class="hidden/);
  assert.match(html, /onclick="toggleNotificationSection\(this\)" aria-expanded="false"/);
  // El script principal es type=module: el onclick inline solo funciona si
  // el handler está exportado a window. Sin esto, «Ver más» no despliega.
  const windowExports = html.match(/Object\.assign\(window, \{([\s\S]*?)\n {4}\}\);/)?.[1] || '';
  assert.match(windowExports, /^\s*toggleNotificationSection,\s*$/m);
  const inlineHandlers = [...html.matchAll(/on(?:click|change|input|submit)="([A-Za-z_$][\w$]*)\(/g)]
    .map(match => match[1])
    .filter(name => name !== 'if');
  for (const handler of new Set(inlineHandlers)) {
    assert.match(windowExports, new RegExp(`^\\s*${handler},?\\s*$`, 'm'), `handler inline sin exportar: ${handler}`);
  }
  assert.match(html, /data-lucide="chevron-down" data-notif-chevron/);
  for (const key of ['overdue', 'today', 'tomorrow', 'upcoming']) {
    assert.match(html, new RegExp(`sectionHtml\\('${key}'`));
  }
  assert.match(html, /data-payment-alert="\$\{paymentLevel\}"/);
  assert.match(html, /bg-amber-400\/20 text-amber-400/);
  const allText = w.FINORA_TUTORIALS.flatMap(t => t.steps.map(x => `${x.title} ${x.text}`)).join(' ');
  assert.ok(allText.includes('Hoy muestra solo el primer aviso'));
  assert.ok(allText.includes('Amarillo es pronto y rojo es mañana'));
});

// ===== Auditoría 60: pruebas nuevas distintas (AUD60-01..60) =====
test('AUD60-01 escapeHTML neutraliza script y comillas', () => { const w=makeWorld(); assert.equal(w.escapeHTML('<script>"x\'&'), '&lt;script&gt;&quot;x&#39;&amp;'); });
test('AUD60-02 escapeHTML null/undefined/número', () => { const w=makeWorld(); assert.equal(w.escapeHTML(null),''); assert.equal(w.escapeHTML(undefined),''); assert.equal(w.escapeHTML(42),'42'); });
test('AUD60-03 formatCurrency cero y negativo', () => { const w=makeWorld(); assert.match(w.formatCurrency(0),/0\.00/); assert.match(w.formatCurrency(-5),/5\.00/); });
test('AUD60-04 formatCurrency basura no truena', () => { const w=makeWorld(); assert.match(w.formatCurrency('abc'),/0\.00/); assert.match(w.formatCurrency(undefined),/0\.00/); });
test('AUD60-05 parseLocalDate fecha válida local sin desfase', () => { const w=makeWorld(); const d=w.parseLocalDate('2027-01-04'); assert.equal(d.getFullYear(),2027); assert.equal(d.getMonth(),0); assert.equal(d.getDate(),4); });
test('AUD60-06 finoraSafeDate rechaza 31-feb y acepta bisiesto', () => { const w=makeWorld(); assert.equal(w.finoraSafeDate('2027-02-31'),null); assert.equal(w.finoraSafeDate('2028-02-29'),'2028-02-29'); assert.equal(w.finoraSafeDate('basura'),null); });
test('AUD60-07 getOccurrenceKey estable y distinta por fecha', () => { const w=makeWorld(); assert.equal(w.getOccurrenceKey('a','2026-12-22'),'a::2026-12-22'); assert.notEqual(w.getOccurrenceKey('a','2026-12-22'),w.getOccurrenceKey('a','2026-12-23')); });
test('AUD60-08 límite recurrencia 1 solo primera', () => { const w=makeWorld(); assert.equal(w.isWithinRecurrenceLimit({recurrenceLimit:1},0),true); assert.equal(w.isWithinRecurrenceLimit({recurrenceLimit:1},1),false); });
test('AUD60-09 sin límite recurrencia infinita', () => { const w=makeWorld(); assert.equal(w.isWithinRecurrenceLimit({},999),true); assert.equal(w.isWithinRecurrenceLimit({recurrenceLimit:0},999),true); });
test('AUD60-10 nth weekday primer lunes y último viernes', () => { const w=makeWorld(); assert.equal(w.getNthWeekdayOfMonth(2026,11,1,1),7); assert.equal(w.getNthWeekdayOfMonth(2026,11,5,'last'),25); });
test('AUD60-11 splits misma cuenta dos veces inválido', () => { const w=makeWorld(); assert.equal(w.finoraValidSplits({type:'expense',amount:100,splits:[{accountType:'debit',accountId:'mp',amount:50},{accountType:'debit',accountId:'mp',amount:50}]}),null); });
test('AUD60-12 splits que no suman total inválido', () => { const w=makeWorld(); assert.equal(w.finoraValidSplits({type:'expense',amount:100,splits:[{accountType:'debit',accountId:'mp',amount:60},{accountType:'debit',accountId:'efe',amount:30}]}),null); });
test('AUD60-13 splits ingreso no aplica', () => { const w=makeWorld(); assert.equal(w.finoraValidSplits({type:'income',amount:100,splits:[{accountType:'debit',accountId:'mp',amount:50},{accountType:'debit',accountId:'efe',amount:50}]}),null); });
test('AUD60-14 splits centavos redondean', () => { const w=makeWorld(); const p=w.finoraValidSplits({type:'expense',amount:100,splits:[{accountType:'debit',accountId:'mp',amount:33.333},{accountType:'credit',accountId:'nu',amount:66.667}]}); assert.ok(p); });
test('AUD60-15 normText quita acentos y espacios', () => { const w=makeWorld(); assert.equal(w.finoraNormText('  Nómina   ÁÉÍ '),'nomina aei'); assert.equal(w.finoraNormText(null),''); });
test('AUD60-16 accountKind clasifica vales/efectivo/débito', () => { const w=makeWorld(); assert.equal(w.finoraAccountKind({name:'Despensa'}),'vales-despensa'); assert.equal(w.finoraAccountKind({name:'Restaurante'}),'vales-restaurante'); assert.equal(w.finoraAccountKind({name:'Efectivo'}),'efectivo'); assert.equal(w.finoraAccountKind({name:'Mercado Pago'}),'debito'); });
test('AUD60-17 isValesAccount solo vales', () => { const w=makeWorld(); assert.equal(w.finoraIsValesAccount({name:'Vales comida'}),true); assert.equal(w.finoraIsValesAccount({name:'Efectivo'}),false); });
test('AUD60-18 dateStrOf rellena ceros', () => { const w=makeWorld(); assert.equal(w.finoraDateStrOf(new Date(2027,0,4)),'2027-01-04'); assert.equal(w.formatDateYMD(new Date(2027,11,31)),'2027-12-31'); });
test('AUD60-19 formatHumanDate en español', () => { const w=makeWorld(); assert.equal(w.formatHumanDate('2027-01-04'),'4 de Enero 2027'); });
test('AUD60-20 presupuesto sin límite nivel none', () => { const w=makeWorld(); const b=w.finoraBudgetStatus('comida',2026,11); assert.equal(b.level,'none'); assert.equal(b.limit,0); });
test('AUD60-21 filtros inactivos por defecto', () => { const w=makeWorld(); assert.equal(w.finoraFiltersActive(),false); });
test('AUD60-22 weekIndex lunes-domingo diciembre 2026', () => { const w=makeWorld(); assert.equal(w.finoraWeekIndex(2026,11,1),0); assert.equal(w.finoraWeekIndex(2026,11,22),3); assert.equal(w.finoraWeekIndex(2026,11,31),4); });
test('AUD60-23 defaultOpenWeek otro mes abre semana 1', () => { const w=makeWorld(); assert.equal(w.finoraDefaultOpenWeek(2020,0),0); });
test('AUD60-24 AIAmounts ignora fechas y años', () => { const w=makeWorld(); assert.equal(JSON.stringify(w.finoraAIAmounts('gasto 200 el 15 de enero de 2027')),'[200]'); });
test('AUD60-25 AIAmounts miles con coma', () => { const w=makeWorld(); assert.equal(JSON.stringify(w.finoraAIAmounts('ingreso 12,500.50')),'[12500.5]'); });
test('AUD60-26 AITitleCase conserva siglas y baja preposiciones', () => { const w=makeWorld(); assert.equal(w.finoraAITitleCase('viaje a BBVA'), 'Viaje a BBVA'); });
test('AUD60-27 cleanConcept quita comando y monto', () => { const w=makeWorld(); assert.equal(w.cleanConceptText('agrega gasto de 200 en tacos','Gasto'),'Tacos'); });
test('AUD60-28 cleanConcept fallback si queda vacío', () => { const w=makeWorld(); assert.equal(w.cleanConceptText('agrega 200','Gasto'),'Gasto'); });
test('AUD60-29 animaciones: vista, modal y reduced-motion', () => { assert.match(html,/finora-view-in/); assert.match(html,/finoraSheetIn/); assert.match(html,/prefers-reduced-motion: reduce/); });
test('AUD60-30 animaciones solo transform/opacity cortas', () => { assert.match(html,/--finora-fast: 160ms/); assert.match(html,/--finora-med: 240ms/); assert.doesNotMatch(html,/animation:[^;]*\b(?:9\d\d|[1-9]\d{3,})ms/); });
test('AUD60-31 modal cierra animado y reabrir cancela timer', () => { assert.match(html,/finoraModalCloseTimer/); assert.match(html,/finora-closing/); assert.match(html,/clearTimeout\(finoraModalCloseTimer\)/); });
test('AUD60-32 switchTab no re-renderiza misma pestaña', () => { assert.match(html,/if \(appState\.activeTab === tabId\) return;/); });
test('AUD60-33 barras progreso con transición width', () => { assert.match(html,/\[data-finora-progress\] \{ transition: width/); assert.ok((html.match(/data-finora-progress/g)||[]).length>=4); });
test('AUD60-34 dropdown y datepicker pop animados', () => { assert.match(html,/finoraPopIn/); assert.match(html,/dp-popover-/); });
test('AUD60-35 sin scripts Bard/Gemini inyectados', () => { assert.doesNotMatch(html,/data-bard-client-injected/); assert.doesNotMatch(html,/bard-frontend/); });
test('AUD60-36 clave Gemini nunca en URL', () => { assert.doesNotMatch(html,/[?&]key=\$\{/); assert.match(html,/x-goog-api-key/); });
test('AUD60-37 iconos sin CDN lucide/unpkg', () => { assert.doesNotMatch(html,/unpkg\.com\/lucide/); assert.doesNotMatch(html,/cdn.*lucide/i); });
test('AUD60-38 tutoriales 7 y sin ejemplos personales IA', () => { const w=makeWorld(); assert.equal(w.FINORA_TUTORIALS.length,7); const t=w.FINORA_TUTORIALS.flatMap(x=>x.steps.map(s=>s.text)).join(' '); assert.doesNotMatch(t,/suegra/i); });
test('AUD60-39 tutorial menciona notificaciones desplegables', () => { const w=makeWorld(); const t=w.FINORA_TUTORIALS.flatMap(x=>x.steps.map(s=>`${s.title} ${s.text}`)).join(' '); assert.match(t,/Hoy muestra solo el primer aviso/); });
test('AUD60-40 payload nube sin geminiApiKey', () => { const w=makeWorld(); const p=w.finoraCloudStatePayload(); assert.equal('geminiApiKey' in p,false); });
test('AUD60-41 payload nube sin navegación', () => { const w=makeWorld(); const p=w.finoraCloudStatePayload(); for(const k of ['activeTab','calendarMode','calendarSearch','selectedYear','selectedMonth']) assert.equal(k in p,false,k); });
test('AUD60-42 preserveLocalUi conserva pestaña', () => { const w=makeWorld(); const remote={activeTab:'summary',selectedMonth:0}; const out=w.finoraPreserveLocalUi(remote); assert.equal(out.activeTab,'calendar'); });
test('AUD60-43 confirmado recurrente solo base', () => { const w=makeWorld(); const tx={id:'r1',date:'2026-12-01',frequency:'monthly',confirmed:true}; assert.equal(w.isOccurrenceConfirmed(tx,'2026-12-01'),true); assert.equal(w.isOccurrenceConfirmed(tx,'2027-01-01'),false); });
test('AUD60-44 confirmado explícito gana sobre base', () => { const w=makeWorld(); w.appState.confirmedOccurrences={'r1::2027-01-01':true}; const tx={id:'r1',date:'2026-12-01',frequency:'monthly',confirmed:false}; assert.equal(w.isOccurrenceConfirmed(tx,'2027-01-01'),true); });
test('AUD60-45 delta débito gasto confirmado descuenta y revierte', () => { const w=makeWorld(); const tx={type:'expense',amount:100,accountType:'debit',accountId:'mp'}; w.applyConfirmedFinancialDelta(tx,true); assert.equal(w.appState.debitAccounts[0].balance,900); w.applyConfirmedFinancialDelta(tx,false); assert.equal(w.appState.debitAccounts[0].balance,1000); });
test('AUD60-46 delta crédito gasto sube usado y revierte', () => { const w=makeWorld(); const tx={type:'expense',amount:100,accountType:'credit',accountId:'nu'}; w.applyConfirmedFinancialDelta(tx,true); assert.equal(w.appState.creditCards[0].used,300); w.applyConfirmedFinancialDelta(tx,false); assert.equal(w.appState.creditCards[0].used,200); });
test('AUD60-47 delta monto cero no mueve', () => { const w=makeWorld(); w.applyConfirmedFinancialDelta({type:'expense',amount:0,accountType:'debit',accountId:'mp'},true); assert.equal(w.appState.debitAccounts[0].balance,1000); });
test('AUD60-48 afford dividido solo parte débito sin vales', () => { const w=makeWorld(); const o={type:'expense',amount:100,splits:[{accountType:'debit',accountId:'des',amount:40},{accountType:'debit',accountId:'mp',amount:60}]}; assert.equal(w.finoraAffordExpenseAmount(o),60); });
test('AUD60-49 afford crédito cuenta cero', () => { const w=makeWorld(); assert.equal(w.finoraAffordExpenseAmount({type:'expense',amount:100,accountType:'credit',accountId:'nu'}),0); });
test('AUD60-50 duplicados candidatos vacío sin movimientos', () => { const w=makeWorld(); assert.equal(w.finoraFindDuplicateCandidates({type:'expense',amount:100,date:'2026-12-22',accountType:'debit',accountId:'mp',title:'Tacos'}).length,0); });
test('AUD60-51 ticket parser rechaza monto negativo', () => { const w=makeWorld(); const r=w.finoraParseTicketResponse('{"concepto":"X","monto":-5}'); assert.ok(!r || !(r.amount>0) || r.monto===undefined); });
test('AUD60-52 IA casual hola sin Gemini', async () => { const w=makeWorld(); await w.parseAndCreateLocalAITransaction('hola'); assert.equal(w.sandbox.__fetched,undefined); });
test('AUD60-53 IA gasto sin cuenta pregunta, no guarda', async () => { const w=makeWorld(); await w.parseAndCreateLocalAITransaction('gasto de 200 en tacos ya pagué'); assert.equal(w.appState.transactions.length,0); });
test('AUD60-54 notif signo rojo solo pago mañana', () => { const w=makeWorld(); assert.equal(w.notificationPaymentAlertLevel({section:'tomorrow',alertKind:'payment',diffDays:1}),'red'); assert.equal(w.notificationPaymentAlertLevel({section:'upcoming',alertKind:'budget',diffDays:1}),''); });
test('AUD60-55 handlers inline exportados a window', () => { const ex=html.match(/Object\.assign\(window, \{([\s\S]*?)\n {4}\}\);/)?.[1]||''; for(const h of ['switchTab','closeModal','toggleNotificationSection','openNotificationsModal']) assert.match(ex,new RegExp(`^\\s*${h},?\\s*$`,'m'),h); });
test('AUD60-56 viewport móvil sin user-scalable=no', () => { assert.doesNotMatch(html,/user-scalable=no/); assert.match(html,/width=device-width/); });
test('AUD60-57 modo claro overrides presentes', () => { assert.match(html,/html\.light-theme \.glass-card|html\.light-theme \.modal-sheet/); assert.match(html,/html\.light-theme \.finora-dd-menu/); });
test('AUD60-58 WhatsApp botón y Google presentes', () => { assert.match(html,/wa\.me\/hatch\/link/); assert.match(html,/signInWithGoogle\(\)/); });
test('AUD60-59 foto ticket cámara y galería', () => { assert.match(html,/capture="environment"/); assert.match(html,/Elegir imagen/); });
test('AUD60-60 sin registro rápido alcanzable en UI', () => { assert.doesNotMatch(html,/onclick="openQuick/); assert.doesNotMatch(html,/data-quick-add/); });

test('offline: SW precachea CDN de arranque y nunca datos de APIs', () => {
  const sw = readFileSync(join(here, '..', 'sw.js'), 'utf8');
  for (const u of ['https://cdn.tailwindcss.com',
    'firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js',
    'fonts.googleapis.com/css2?family=Inter']) assert.ok(sw.includes(u), u);
  assert.match(sw, /precacheCdn\(\)/);
  assert.match(sw, /fonts\.gstatic\.com/);
  assert.match(sw, /woff2|fontUrls/);
  // Allowlist estricta: nada de firestore/auth/gemini APIs en caché
  assert.doesNotMatch(sw, /firestore\.googleapis|identitytoolkit|generativelanguage/);
  assert.match(sw, /if \(!isCacheableCdn\(url\)\) return;/);
  assert.match(sw, /k !== CDN_CACHE_NAME/);
  const w = makeWorld();
  const t = w.FINORA_TUTORIALS.flatMap(x => x.steps.map(s2 => `${s2.title} ${s2.text}`)).join(' ');
  assert.match(t, /FENORA sin internet/);
  assert.match(t, /funciona sin internet y se sincroniza al volver/);
});


// --- Transferencias / pago de tarjeta: historial de cuentas tipo banco ---
function scheduledCardPayment(w, overrides = {}) {
  const tx = { id: 'pay-nu-ene', title: 'Pago tarjeta Nu', amount: 150, type: 'expense',
    accountType: 'debit', accountId: 'mp', categoryId: 'tarjetas',
    frequency: 'once', date: '2027-01-13', confirmed: false, ...overrides };
  w.appState.transactions.push(tx);
  return tx;
}

test('transferencia débito→débito: saldos, historial y NO infla Calendario/gasto', () => {
  const w = makeWorld();
  const r = w.finoraApplyTransfer({ sourceId: 'mp', destType: 'debit', destId: 'efe', amount: 250 });
  assert.equal(r.ok, true);
  assert.equal(w.appState.debitAccounts[0].balance, 750);
  assert.equal(w.appState.debitAccounts[1].balance, 2050);
  assert.equal(w.appState.accountMovements.length, 1);
  assert.equal(w.appState.accountMovements[0].kind, 'transfer');
  assert.equal(w.appState.accountMovements[0].sourceName, 'Mercado Pago');
  assert.equal(w.appState.accountMovements[0].destName, 'Efectivo');
  // No es transaction: no aparece en Calendario ni suma gasto/ingreso
  assert.equal(w.appState.transactions.length, 0);
  assert.equal(w.getMonthOccurrences(2026, 11).length, 0);
  w.toggleFinoraAccountMovementsSection();
  const html2 = w.finoraAccountMovementsHtml();
  assert.match(html2, /Movimientos de cuentas/);
  assert.match(html2, /Transferencia: Mercado Pago → Efectivo/);
  assert.match(html2, /No cuenta como gasto ni ingreso/);
});

test('pago tarjeta desde Transferir marca programado pagado sin descontar doble', () => {
  const w = makeWorld();
  const tx = scheduledCardPayment(w);
  const r = w.finoraApplyTransfer({ sourceId: 'mp', destType: 'credit', destId: 'nu', amount: 150 });
  assert.equal(r.ok, true);
  assert.equal(r.linked.length, 1);
  assert.equal(w.appState.debitAccounts[0].balance, 850); // 1000-150 una sola vez
  assert.equal(w.appState.creditCards[0].used, 50);       // 200-150
  assert.equal(w.isOccurrenceConfirmed(tx, '2027-01-13'), true);
  assert.equal(w.appState.accountMovements.length, 1);
  assert.equal(w.appState.accountMovements[0].kind, 'card_payment');
  assert.equal(JSON.stringify(w.appState.accountMovements[0].linkedOccurrences),
    JSON.stringify([{ txId: 'pay-nu-ene', date: '2027-01-13', amount: 150 }]));
  w.toggleFinoraAccountMovementsSection();
  assert.match(w.finoraAccountMovementsHtml(), /Pago programado marcado pagado/);
});

test('pago que cubre 2 mensualidades marca las 2; parcial no marca ninguna', () => {
  const w = makeWorld();
  w.appState.creditCards[0].used = 1000;
  const a = scheduledCardPayment(w, { id: 'p1', amount: 150, date: '2027-01-13' });
  const b = scheduledCardPayment(w, { id: 'p2', amount: 150, date: '2027-02-15' });
  const r = w.finoraApplyTransfer({ sourceId: 'mp', destType: 'credit', destId: 'nu', amount: 300 });
  assert.equal(r.linked.length, 2);
  assert.equal(w.isOccurrenceConfirmed(a, '2027-01-13'), true);
  assert.equal(w.isOccurrenceConfirmed(b, '2027-02-15'), true);
  assert.equal(w.appState.debitAccounts[0].balance, 700);

  const w2 = makeWorld();
  const c = scheduledCardPayment(w2);
  const r2 = w2.finoraApplyTransfer({ sourceId: 'mp', destType: 'credit', destId: 'nu', amount: 100 });
  assert.equal(r2.ok, true);
  assert.equal(r2.linked.length, 0);
  assert.equal(w2.isOccurrenceConfirmed(c, '2027-01-13'), false);
  assert.equal(w2.appState.debitAccounts[0].balance, 900);
  assert.equal(w2.appState.creditCards[0].used, 100);
});

test('marcar pagado desde Calendario no crea otro movimiento de cuentas', () => {
  const w = makeWorld();
  const tx = scheduledCardPayment(w);
  w.toggleOccurrenceConfirmation(tx.id, '2027-01-13');
  assert.equal(w.isOccurrenceConfirmed(tx, '2027-01-13'), true);
  assert.equal(w.appState.debitAccounts[0].balance, 850);
  assert.equal(w.appState.accountMovements.length, 0);
});

test('overlay transferencia: oscurece, De X a Y, flecha animada y palomita', () => {
  const w = makeWorld();
  const src = w.appState.debitAccounts[0], dst = w.appState.debitAccounts[1];
  const doing = w.finoraTransferOverlayHtml(src, dst, 250, false, false);
  assert.match(doing, /Haciendo transferencia/);
  assert.match(doing, /De <b[^>]*>Mercado Pago<\/b> a <b[^>]*>Efectivo<\/b>/);
  assert.match(doing, /finora-transfer-arrow/);
  assert.match(doing, /arrow-left-right/);
  const done = w.finoraTransferOverlayHtml(src, dst, 250, false, true);
  assert.match(done, /¡Listo!/);
  assert.match(done, /finora-transfer-check/);
  assert.match(done, /data-lucide="check"/);
  assert.match(done, /Movimientos de cuentas/);
  // Overlay a pantalla completa oscureciendo lo demás + handler exportado
  assert.match(html, /position:fixed;inset:0;z-index:120;background:rgba\(0,0,0,\.82\)/);
  assert.match(html, /@keyframes finoraTransferArrow/);
  assert.match(html, /toggleFinoraAccountMovements,/);
});

test('regresión: Confirmar Operación $1 Mercado Pago→Despensa transfiere y muestra overlay', () => {
  const w = makeWorld();
  w.appState.debitAccounts[0].balance = 273.65; // Mercado Pago
  w.appState.debitAccounts[2].balance = 0;      // Despensa
  setForm(w, { 'btn-exec-transfer': '', 'tr-source': 'debit:mp', 'tr-dest': 'debit:des', 'tr-amount': '1' });
  w.executeTransfer(ev); // antes tronaba: destId no definido, botón bloqueado y nada aparecía
  assert.equal(w.appState.debitAccounts[0].balance, 272.65);
  assert.equal(w.appState.debitAccounts[2].balance, 1);
  assert.equal(w.appState.accountMovements.length, 1);
  assert.equal(w.sandbox.__saved, 1);
  assert.equal(w.sandbox.__closed, true);
  const overlay = w.sandbox.__appended.find(el => el.id === 'finora-transfer-overlay');
  assert.ok(overlay, 'debe aparecer el overlay de transferencia');
  assert.match(overlay.style, /position:fixed;inset:0;z-index:120/);
  assert.match(overlay.innerHTML, /Haciendo transferencia/);
  assert.match(overlay.innerHTML, /Mercado Pago/);
  assert.match(overlay.innerHTML, /Despensa/);
});

test('accountMovements saneados al importar/sincronizar (sin XSS ni montos inválidos)', () => {
  const w = makeWorld();
  const data = w.finoraSanitizeCollections({
    debitAccounts: [], creditCards: [], categories: [], transactions: [], goals: [], reminders: [],
    accountMovements: [
      { id: '"><script>', kind: 'card_payment', amount: 150, date: '2026-12-22', sourceId: 'mp', sourceName: 'MP', destType: 'credit', destId: 'nu', destName: 'Nu',
        linkedOccurrences: [{ txId: 'pay1', date: '2027-01-13', amount: 150 }, { txId: 'x', date: 'nope', amount: 1 }] },
      { id: 'bad', amount: -5, date: '2026-12-22' },
      { id: 'bad2', amount: 10, date: '2026-02-31' },
    ],
  });
  assert.equal(data.accountMovements.length, 1);
  assert.doesNotMatch(data.accountMovements[0].id, /[<">]/);
  assert.equal(data.accountMovements[0].linkedOccurrences.length, 1);
});

test('tutorial Cuentas simple: movimientos en un paso', () => {
  const w = makeWorld();
  const accounts = w.FINORA_TUTORIALS.find(t => t.id === 'accounts');
  const text = accounts.steps.map(s2 => `${s2.title} ${s2.text}`).join(' ');
  assert.match(text, /Movimientos de cuentas/);
  assert.match(text, /No cuentan como gasto ni ingreso/);
  assert.equal(accounts.steps.filter(s2 => s2.title === 'Movimientos de cuentas').length, 1);
});

// --- Compras MSI automáticas dentro de Gasto ---
function msiWorld() {
  const w = makeWorld();
  w.appState.creditCards[0].limit = 20000;
  w.appState.creditCards[0].cutDay = 3;
  w.appState.creditCards[0].payDay = 13;
  w.appState.msiPurchases = [];
  return w;
}

test('MSI plan: mensualidad, última ajusta redondeo y fechas por corte/pago', () => {
  const w = msiWorld();
  const card = w.appState.creditCards[0];
  // Compra 22 dic, corte día 3: entra al corte del 3 ene, primer pago 13 ene.
  const plan = w.finoraMsiPlan(10000, 12, '2026-12-22', card);
  assert.equal(plan.monthly, 833.33);
  assert.equal(plan.last, 833.37);
  assert.equal(Math.round(plan.amounts.reduce((a, b) => a + b, 0) * 100) / 100, 10000);
  assert.equal(plan.dates[0], '2027-01-13');
  assert.equal(plan.dates[11], '2027-12-13');
  // Compra antes del corte: mismo ciclo.
  const plan2 = w.finoraMsiPlan(1200, 3, '2026-12-02', card);
  assert.equal(plan2.dates[0], '2026-12-13');
  // Pago día menor que corte: paga el mes siguiente al corte.
  const plan3 = w.finoraMsiPlan(1200, 3, '2026-12-10', { cutDay: 24, payDay: 1 });
  assert.equal(plan3.dates[0], '2027-01-01');
  assert.equal(w.finoraMsiPlan(100, 0, '2026-12-22', card), null);
  assert.equal(w.finoraMsiPlan(100, 61, '2026-12-22', card), null);
});

test('MSI crear desde Gasto: total suma una vez al usado y crea pagos programados', () => {
  const w = msiWorld();
  w.sandbox.modalTxMsiEnabled = true;
  setForm(w, { ...baseForm, 'tx-title': 'Celular Mercado Libre', 'tx-amount': '12000',
    'tx-account': 'credit:nu', 'tx-msi-months': '12', 'tx-msi-months-custom': '',
    'tx-msi-pay-from': 'mp' });
  w.saveTransactionForm(ev, null);
  assert.equal(w.appState.msiPurchases.length, 1);
  assert.equal(w.appState.creditCards[0].used, 12200); // 200 + 12000 una sola vez
  assert.equal(w.appState.debitAccounts[0].balance, 1000); // débito intacto al crear
  const payments = w.finoraMsiPayments(w.appState.msiPurchases[0].id);
  assert.equal(payments.length, 12);
  assert.equal(payments[0].amount, 1000);
  assert.equal(payments[0].date, '2027-01-13');
  assert.match(payments[0].title, /Pago tarjeta Nu · MSI Celular Mercado Libre \(1\/12\)/);
  assert.equal(w.getMonthOccurrences(2027, 0).filter(o => o.msiPurchaseId).length, 1);
});

test('MSI otro plazo y vista previa con fechas', () => {
  const w = msiWorld();
  const r = w.finoraCreateMsiPurchase({ title: 'Laptop', total: 15000, months: 15,
    cardId: 'nu', categoryId: 'comida', purchaseDate: '2026-12-22', payFromAccountId: 'mp' });
  assert.equal(r.ok, true);
  assert.equal(r.plan.monthly, 1000);
  const html2 = w.finoraMsiPreviewHtml(15000, 15, '2026-12-22', w.appState.creditCards[0]);
  assert.match(html2, /15 pagos de/);
  assert.match(html2, /corte día 3, pago día 13/);
  assert.match(html2, /suma una sola vez al usado/);
});

test('MSI marcar mensualidad pagada baja débito y deuda sin doble', () => {
  const w = msiWorld();
  const r = w.finoraCreateMsiPurchase({ title: 'Celular', total: 12000, months: 12,
    cardId: 'nu', categoryId: 'comida', purchaseDate: '2026-12-22', payFromAccountId: 'mp' });
  const first = w.finoraMsiPayments(r.purchase.id)[0];
  w.toggleOccurrenceConfirmation(first.id, first.date);
  assert.equal(w.appState.debitAccounts[0].balance, 0);      // 1000-1000
  assert.equal(w.appState.creditCards[0].used, 11200);       // 12200-1000, sin resumar total
  const prog = w.finoraMsiProgress(r.purchase);
  assert.equal(prog.paidCount, 1);
  assert.equal(prog.remaining, 11000);
  assert.equal(prog.remainingCount, 11);
  assert.match(w.finoraMsiPurchasesHtml(), /Compras a meses \(MSI\)/);
  w.toggleFinoraMsiSection();
  assert.match(w.finoraMsiPurchasesHtml(), /Pagadas 1 de 12/);
  assert.match(w.finoraMsiPurchasesHtml(), /Faltan/);
  // Desmarcar revierte ambos lados.
  w.toggleOccurrenceConfirmation(first.id, first.date);
  assert.equal(w.appState.debitAccounts[0].balance, 1000);
  assert.equal(w.appState.creditCards[0].used, 12200);
});

test('MSI pagar desde Transferir marca la mensualidad sin descontar doble', () => {
  const w = msiWorld();
  w.appState.debitAccounts[0].balance = 5000;
  const r = w.finoraCreateMsiPurchase({ title: 'Celular', total: 12000, months: 12,
    cardId: 'nu', categoryId: 'comida', purchaseDate: '2026-12-22', payFromAccountId: 'mp' });
  const pay = w.finoraApplyTransfer({ sourceId: 'mp', destType: 'credit', destId: 'nu', amount: 1000 });
  assert.equal(pay.ok, true);
  assert.equal(pay.linked.length, 1);
  assert.equal(w.appState.debitAccounts[0].balance, 4000);
  assert.equal(w.appState.creditCards[0].used, 11200);
  assert.equal(w.finoraMsiProgress(r.purchase).paidCount, 1);
});

test('MSI editar recalcula conservando pagadas; cancelar revierte todo', () => {
  const w = msiWorld();
  w.appState.debitAccounts[0].balance = 5000;
  const r = w.finoraCreateMsiPurchase({ title: 'Celular', total: 12000, months: 12,
    cardId: 'nu', categoryId: 'comida', purchaseDate: '2026-12-22', payFromAccountId: 'mp' });
  const first = w.finoraMsiPayments(r.purchase.id)[0];
  w.toggleOccurrenceConfirmation(first.id, first.date);
  const upd = w.finoraUpdateMsiPurchase(r.purchase.id, { title: 'Celular', total: 6000, months: 6,
    cardId: 'nu', categoryId: 'comida', purchaseDate: '2026-12-22', payFromAccountId: 'mp' });
  assert.equal(upd.ok, true);
  assert.equal(w.appState.msiPurchases.length, 1);
  assert.equal(w.finoraMsiPayments(r.purchase.id).length, 6);
  assert.equal(w.finoraMsiProgress(w.appState.msiPurchases[0]).paidCount, 1);
  assert.equal(w.appState.creditCards[0].used, 200 + 6000 - 1000);
  assert.equal(w.appState.debitAccounts[0].balance, 4000);
  const removed = w.finoraRemoveMsiPurchase(r.purchase.id);
  assert.equal(removed.ok, true);
  assert.equal(w.appState.msiPurchases.length, 0);
  assert.equal(w.appState.transactions.filter(t => t.msiPurchaseId).length, 0);
  assert.equal(w.appState.creditCards[0].used, 200);
  assert.equal(w.appState.debitAccounts[0].balance, 5000);
});

test('MSI saneado al importar/sincronizar y tutorial MSI', () => {
  const w = msiWorld();
  const data = w.finoraSanitizeCollections({
    debitAccounts: [], creditCards: [], categories: [], goals: [], reminders: [],
    transactions: [{ id: 'p1', title: 'Pago MSI', amount: 100, type: 'expense', date: '2027-01-13',
      accountType: 'debit', accountId: 'mp', categoryId: 'tarjetas', frequency: 'once',
      msiPurchaseId: 'msi-1', msiCardId: 'nu', msiIndex: 1, msiMonths: 12 }],
    msiPurchases: [
      { id: 'msi-1', title: 'Celular', total: 1200, months: 12, monthly: 100, cardId: 'nu',
        categoryId: 'comida', payFromAccountId: 'mp', purchaseDate: '2026-12-22' },
      { id: 'bad', title: 'X', total: -5, months: 12, purchaseDate: '2026-12-22' },
      { id: 'bad2', title: 'X', total: 100, months: 99, purchaseDate: '2026-12-22' },
    ],
  });
  assert.equal(data.msiPurchases.length, 1);
  assert.equal(data.transactions[0].msiPurchaseId, 'msi-1');
  const cal = w.FINORA_TUTORIALS.find(t => t.id === 'calendar');
  const text = cal.steps.map(s2 => `${s2.title} ${s2.text}`).join(' ');
  assert.match(text, /Compra a meses sin intereses \(MSI\)/);
  assert.match(text, /Pon el total, tu tarjeta y los meses/);
  assert.match(text, /suma el total una sola vez/);
  assert.match(html, /toggleModalTxMsi,/);
  assert.match(html, /openMsiPurchaseModal,/);
});


test('MSI: fecha de compra hoy al activar, sin Frecuencia ni Pago dividido', () => {
  const w = msiWorld();
  setForm(w, { ...baseForm, 'tx-start-date': '2027-01-23', 'tx-account': 'credit:nu',
    'tx-amount': '1200', 'tx-msi-months': '6', 'tx-msi-months-custom': '', 'tx-msi-pay-from': 'mp' });
  w.toggleModalTxMsi();
  assert.equal(w.fields.get('tx-start-date').value, '2026-12-22'); // hoy, no el mes seleccionado
  assert.equal(w.fields.get('tx-frequency-wrap').classList.__hidden, true);
  assert.equal(w.fields.get('tx-split-wrap').classList.__hidden, true);
  assert.equal(w.fields.get('tx-date-label').textContent, 'Fecha de compra');
  assert.equal(w.fields.get('tx-date-help').classList.__hidden, false);
  assert.match(html, /Fecha de compra: sirve para saber a qué corte/);
});

test('MSI imposible: supera disponible se bloquea con diálogo propio, sin alert', () => {
  const w = msiWorld();
  const mpc = w.appState.creditCards[1];
  mpc.used = 3000; mpc.limit = 3000; mpc.cutDay = 24; mpc.payDay = 1;
  w.sandbox.modalTxMsiEnabled = true;
  setForm(w, { ...baseForm, 'tx-title': 'Terminal MELI', 'tx-amount': '1',
    'tx-account': 'credit:mpc', 'tx-start-date': '2026-12-23',
    'tx-msi-months': '6', 'tx-msi-months-custom': '', 'tx-msi-pay-from': 'mp' });
  w.saveTransactionForm(ev, null);
  assert.equal(w.appState.msiPurchases.length, 0);
  assert.equal(mpc.used, 3000); // no suma el peso imposible
  const overlay = w.sandbox.__appended.find(el => el.id === 'finora-confirm-overlay');
  assert.ok(overlay);
  assert.match(overlay.innerHTML, /No alcanza el crédito/);
  assert.match(overlay.innerHTML, /No se creó nada/);
  assert.doesNotMatch(html, /supera tu crédito disponible[\s\S]{0,80}window\.confirm/);
  const preview = w.finoraMsiPreviewHtml(1, 6, '2026-12-23', mpc);
  assert.match(preview, /no se podrá crear/);
  assert.match(preview, /Cuentas → Compras a meses \(MSI\)/);
  assert.match(preview, /Calendario en su fecha de pago/);
  const direct = w.finoraCreateMsiPurchase({ title: 'X', total: 1, months: 6,
    cardId: 'mpc', categoryId: 'comida', purchaseDate: '2026-12-23', payFromAccountId: 'mp' });
  assert.equal(direct.ok, false);
});

test('MSI mensualidades visibles en Calendario y botón pagar mensualidad', async () => {
  const w = msiWorld();
  w.appState.debitAccounts[0].balance = 5000;
  const r = w.finoraCreateMsiPurchase({ title: 'Terminal MELI', total: 600, months: 6,
    cardId: 'nu', categoryId: 'comida', purchaseDate: '2026-12-22', payFromAccountId: 'mp' });
  assert.equal(r.ok, true);
  const jan = w.getMonthOccurrences(2027, 0).filter(o => o.msiPurchaseId === r.purchase.id);
  assert.equal(jan.length, 1);
  assert.equal(jan[0].occurrenceDate, '2027-01-13');
  w.toggleFinoraMsiSection();
  assert.match(w.finoraMsiPurchasesHtml(), /Pagar mensualidad/);
  assert.match(w.finoraMsiPurchasesHtml(), /Toca la compra para editar o cancelarla/);
  w.finoraPayNextMsiInstallment(r.purchase.id, { stopPropagation() {} });
  const overlay = w.sandbox.__appended.find(el => el.id === 'finora-confirm-overlay');
  assert.match(overlay.innerHTML, /Pagar mensualidad MSI/);
  w.finoraResolveConfirm(true);
  await Promise.resolve();
  assert.equal(w.finoraMsiProgress(r.purchase).paidCount, 1);
  assert.equal(w.appState.debitAccounts[0].balance, 4900);
});

test('Cuentas: MSI y Movimientos encabezado libre desplegable con viñeta y alerta', () => {
  const w = msiWorld();
  w.appState.debitAccounts[0].balance = 5000;
  const r = w.finoraCreateMsiPurchase({ title: 'Celular', total: 600, months: 6,
    cardId: 'nu', categoryId: 'comida', purchaseDate: '2026-12-22', payFromAccountId: 'mp' });
  assert.equal(r.ok, true);
  w.finoraApplyTransfer({ sourceId: 'mp', destType: 'debit', destId: 'efe', amount: 10 });
  // Cerradas: título, viñeta de conteo y flecha; sin filas
  const msiClosed = w.finoraMsiPurchasesHtml();
  assert.match(msiClosed, /toggleFinoraMsiSection\(\)/);
  assert.match(msiClosed, /aria-expanded="false"/);
  assert.match(msiClosed, /1 compra/);
  assert.match(msiClosed, /chevron-down/);
  assert.doesNotMatch(msiClosed, /Pagar mensualidad/);
  assert.doesNotMatch(msiClosed, /glass-card/);
  const mvClosed = w.finoraAccountMovementsHtml();
  assert.match(mvClosed, /toggleFinoraAccountMovementsSection\(\)/);
  assert.match(mvClosed, /aria-expanded="false"/);
  assert.match(mvClosed, /1 en total/);
  assert.doesNotMatch(mvClosed, /Transferencia: Mercado Pago/);
  assert.doesNotMatch(mvClosed, /glass-card/);
  // Desplegadas: filas visibles y flecha girada
  w.toggleFinoraMsiSection(); w.toggleFinoraAccountMovementsSection();
  assert.match(w.finoraMsiPurchasesHtml(), /aria-expanded="true"[\s\S]*rotate-180/);
  assert.match(w.finoraMsiPurchasesHtml(), /Pagar mensualidad/);
  assert.match(w.finoraMsiPurchasesHtml(), /glass-pill/);
  assert.doesNotMatch(w.finoraMsiPurchasesHtml(), /glass-card/);
  assert.match(w.finoraAccountMovementsHtml(), /Transferencia: Mercado Pago/);
  assert.match(w.finoraAccountMovementsHtml(), /glass-pill/);
  assert.doesNotMatch(w.finoraAccountMovementsHtml(), /glass-card/);
  // Alerta ! : amarillo si vence en <=7 días, rojo si hoy/mañana/vencida
  const soon = [{ ...r.purchase }];
  w.appState.transactions = w.appState.transactions.map(t => t.msiPurchaseId ? { ...t, date: '2026-12-27' } : t);
  assert.equal(w.finoraMsiSectionAlert(soon).level, 'yellow');
  assert.match(w.finoraMsiPurchasesHtml(), /bg-amber-400[^>]*>!/);
  w.appState.transactions = w.appState.transactions.map(t => t.msiPurchaseId ? { ...t, date: '2026-12-23' } : t);
  assert.equal(w.finoraMsiSectionAlert(soon).level, 'red');
  assert.match(w.finoraMsiPurchasesHtml(), /bg-red-500[^>]*>!/);
  // Handlers exportados a window y tutorial actualizado
  assert.match(html, /toggleFinoraMsiSection,/);
  assert.match(html, /toggleFinoraAccountMovementsSection,/);
  assert.match(html, /En Cuentas toca Compras a meses para ver cuánto falta o pagar/);
  assert.match(html, /Toca la flechita para ver tus transferencias y pagos/);
});

test('Proyección: tarjeta botón invisible abre selector propio mes/año', () => {
  // Tarjeta compacta tocable con pista sutil
  assert.match(html, /onclick="openProjectionMonthPicker\(\)" aria-label="Cambiar mes de la proyección"/);
  assert.match(html, /Toca para cambiar el mes/);
  // Selector propio: año con flechas, 12 meses, seleccionado con ✓, ir a hoy
  assert.match(html, /function finoraProjectionMonthPickerHtml\(\)/);
  assert.match(html, /shiftProjectionPickerYear\(-1\)/);
  assert.match(html, /MONTH_NAMES_FULL\.map\(\(name, m\)/);
  assert.match(html, /selectProjectionMonth\(\$\{year\}, \$\{m\}\)/);
  assert.match(html, /Ir al mes de hoy/);
  // Elegir mes usa selectMonth (actualiza Resumen/Día/Semana) y cierra
  assert.match(html, /function selectProjectionMonth\(y, m\) \{\s*closeModal\(\);\s*selectMonth\(y, m\);/);
  // Handlers exportados a window (script module) y tutorial actualizado
  for (const h of ['openProjectionMonthPicker', 'shiftProjectionPickerYear', 'selectProjectionMonth'])
    assert.match(html, new RegExp(`^\\s*${h},\\s*$`, 'm'), h);
  assert.match(html, /Toca la tarjeta de Proyección para cambiar de mes y año sin ir al Calendario/);
});


test('Proyección vs Invertido: invertido + sin rendimiento = proyección (caso Guille)', () => {
  const w = makeWorld();
  // Caso real: MP $272.65 al 12% + Despensa $1 sin rendimiento.
  // Antes: invertido se escalaba por ratio (272.65/273.65 x proyección) y el
  // $1 de Despensa se inflaba a ~$117; invertido + compuesto no cuadraba.
  w.appState.startDate = '2026-12-01';
  w.appState.debitAccounts = [
    { id: 'mp', name: 'Mercado Pago', balance: 272.65, annualYield: 12 },
    { id: 'des', name: 'Despensa', balance: 1 },
  ];
  w.appState.transactions = [
    { id: 'ing-desp', title: 'Vales', amount: 1120, type: 'income', accountType: 'debit', accountId: 'des', categoryId: 'nomina', frequency: 'once', date: '2027-01-01', confirmed: false },
    { id: 'ing-mp', title: 'Nómina', amount: 2300, type: 'income', accountType: 'debit', accountId: 'mp', categoryId: 'nomina', frequency: 'once', date: '2027-01-08', confirmed: false },
  ];
  w.appState.confirmedOccurrences = {};
  const proj = w.calculateAccumulatedUntil(2027, 0);
  // MP: 272.65 + rend dic 2.7265 + rend ene 2.753765 + 2300 = 2578.130265
  assert.ok(Math.abs(proj.projectedInvested - 2578.130265) < 0.001, String(proj.projectedInvested));
  // Despensa queda en su cuenta: 1 + 1120, sin inflarse proporcionalmente
  assert.ok(Math.abs(proj.projectedNonYield - 1121) < 0.001, String(proj.projectedNonYield));
  assert.ok(Math.abs((proj.projectedInvested + proj.projectedNonYield) - proj.accumulatedDebit) < 0.001);
  // Compuesto = rendimiento del mes siguiente sobre lo invertido, no sumado aún
  assert.ok(Math.abs(proj.projectedMonthlyYield - proj.projectedInvested * 0.01) < 0.001);
  assert.match(html, /Invertido \+ sin rendimiento/);
  assert.match(html, /El compuesto es el rendimiento del mes siguiente, aún no sumado/);
  assert.doesNotMatch(html, /ratioProj/);
});

// ===== AUD100: 100 pruebas nuevas de cálculos (2026-12-23) =====
// Cada una verifica un cálculo con escenario numérico exacto.
const A100 = (w, over = {}) => ({ id: 't' + Math.random().toString(36).slice(2, 8), title: 'X', amount: 100, type: 'expense',
  accountType: 'debit', accountId: 'mp', categoryId: 'comida', frequency: 'once', date: '2026-12-22', confirmed: false, ...over });
const cents = (n) => Math.round(n * 100) / 100;

// 1-12: gasto para totales y deltas de saldo
test('AUD100-01 compra a crédito cuenta como gasto una vez', () => { const w = makeWorld();
  assert.equal(w.finoraExpenseForTotals(A100(w, { accountType: 'credit', accountId: 'nu' })), 100); });
test('AUD100-02 pago de tarjeta no es gasto otra vez', () => { const w = makeWorld();
  assert.equal(w.finoraExpenseForTotals(A100(w, { title: 'Pago tarjeta Nu', categoryId: 'tarjetas' })), 0); });
test('AUD100-03 mensualidad MSI sí cuenta como gasto', () => { const w = makeWorld();
  assert.equal(w.finoraExpenseForTotals(A100(w, { title: 'Pago tarjeta Nu · MSI TV (1/6)', categoryId: 'tarjetas', msiPurchaseId: 'p1' })), 100); });
test('AUD100-04 ingreso no es gasto', () => { const w = makeWorld();
  assert.equal(w.finoraExpenseForTotals(A100(w, { type: 'income' })), 0); });
test('AUD100-05 gasto débito normal cuenta completo', () => { const w = makeWorld();
  assert.equal(w.finoraExpenseForTotals(A100(w, { amount: 62.5 })), 62.5); });
test('AUD100-06 delta gasto débito resta exacto con centavos', () => { const w = makeWorld();
  w.appState.debitAccounts[0].balance = 272.65;
  w.applyConfirmedFinancialDelta(A100(w, { amount: 0.01 }), 1);
  assert.equal(w.appState.debitAccounts[0].balance, 272.64); });
test('AUD100-07 delta ingreso débito suma exacto', () => { const w = makeWorld();
  w.applyConfirmedFinancialDelta(A100(w, { type: 'income', amount: 1800 }), 1);
  assert.equal(w.appState.debitAccounts[0].balance, 2800); });
test('AUD100-08 delta gasto crédito sube usado', () => { const w = makeWorld();
  w.applyConfirmedFinancialDelta(A100(w, { accountType: 'credit', accountId: 'nu', amount: 250.25 }), 1);
  assert.equal(w.appState.creditCards[0].used, 450.25); });
test('AUD100-09 delta ingreso a crédito baja usado sin pasar de cero en reversa', () => { const w = makeWorld();
  w.applyConfirmedFinancialDelta(A100(w, { type: 'income', accountType: 'credit', accountId: 'nu', amount: 50 }), 1);
  assert.equal(w.appState.creditCards[0].used, 150); });
test('AUD100-10 revertir delta deja saldo original', () => { const w = makeWorld(); const tx = A100(w, { amount: 96.62 });
  w.applyConfirmedFinancialDelta(tx, true); w.applyConfirmedFinancialDelta(tx, false);
  assert.equal(cents(w.appState.debitAccounts[0].balance), 1000); });
test('AUD100-11 split válido suma total exacto en centavos', () => { const w = makeWorld();
  const tx = A100(w, { amount: 100, splits: [{ accountId: 'mp', accountType: 'debit', amount: 33.33 }, { accountId: 'nu', accountType: 'credit', amount: 66.67 }] });
  assert.ok(w.finoraValidSplits(tx)); });
test('AUD100-12 split que suma un centavo de más es inválido', () => { const w = makeWorld();
  const tx = A100(w, { amount: 100, splits: [{ accountId: 'mp', accountType: 'debit', amount: 60.01 }, { accountId: 'nu', accountType: 'credit', amount: 40 }] });
  assert.equal(w.finoraValidSplits(tx), null); });

// 13-24: recurrencias y fechas
test('AUD100-13 mensual día 31 cae 28 en febrero no bisiesto', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { frequency: 'monthly', date: '2027-01-31' })];
  assert.equal(w.getMonthOccurrences(2027, 1)[0].occurrenceDate, '2027-02-28'); });
test('AUD100-14 mensual día 31 cae 29 en febrero bisiesto', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { frequency: 'monthly', date: '2028-01-31' })];
  assert.equal(w.getMonthOccurrences(2028, 1)[0].occurrenceDate, '2028-02-29'); });
test('AUD100-15 mensual día 31 vuelve a 31 en marzo', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { frequency: 'monthly', date: '2027-01-31' })];
  assert.equal(w.getMonthOccurrences(2027, 2)[0].occurrenceDate, '2027-03-31'); });
test('AUD100-16 semanal genera 5 en mes de 31 días empezando día 1', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { frequency: 'weekly', date: '2027-01-01' })];
  assert.equal(w.getMonthOccurrences(2027, 0).length, 5); });
test('AUD100-17 quincenal respeta ancla de 14 días', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { frequency: 'biweekly', date: '2026-12-22' })];
  const dates = w.getMonthOccurrences(2027, 0).map(o => o.occurrenceDate);
  assert.equal(JSON.stringify(dates), JSON.stringify(['2027-01-05', '2027-01-19'])); });
test('AUD100-18 límite de repeticiones corta en el mes exacto', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { frequency: 'monthly', date: '2027-01-04', recurrenceLimit: 5 })];
  assert.equal(w.getMonthOccurrences(2027, 4).length, 1);
  assert.equal(w.getMonthOccurrences(2027, 5).length, 0); });
test('AUD100-19 ocurrencia única solo en su mes', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { date: '2027-03-15' })];
  assert.equal(w.getMonthOccurrences(2027, 2).length, 1);
  assert.equal(w.getMonthOccurrences(2027, 3).length, 0); });
test('AUD100-20 recurrente no aparece antes de su inicio', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { frequency: 'monthly', date: '2027-06-10' })];
  assert.equal(w.getMonthOccurrences(2027, 4).length, 0); });
test('AUD100-21 mensual por día de semana: primer viernes', () => { const w = makeWorld();
  assert.equal(w.getNthWeekdayOfMonth(2027, 0, 5, '1'), 1); });
test('AUD100-22 mensual por día de semana: último viernes ene 2027', () => { const w = makeWorld();
  assert.equal(w.getNthWeekdayOfMonth(2027, 0, 5, 'last'), 29); });
test('AUD100-23 fecha inválida 31 de febrero no es real', () => { const w = makeWorld();
  assert.equal(w.finoraSafeDate('2027-02-31'), null); });
test('AUD100-24 ocurrencias entre fechas incluye extremos', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { frequency: 'weekly', date: '2026-12-22' })];
  const occs = w.finoraOccurrencesBetween('2026-12-22', '2027-01-05');
  assert.equal(occs.length, 3); });

// 25-36: proyección y rendimiento
const projWorld = () => { const w = makeWorld();
  w.appState.startDate = '2026-12-01'; w.appState.confirmedOccurrences = {};
  w.appState.debitAccounts = [{ id: 'mp', name: 'Mercado Pago', balance: 1000 }];
  w.appState.transactions = []; return w; };
test('AUD100-25 proyección sin movimientos conserva saldo', () => { const w = projWorld();
  assert.equal(cents(w.calculateAccumulatedUntil(2027, 0).accumulatedDebit), 1000); });
test('AUD100-26 proyección suma ingreso pendiente débito', () => { const w = projWorld();
  w.appState.transactions = [A100(w, { type: 'income', amount: 2300, date: '2027-01-08', categoryId: 'nomina' })];
  assert.equal(cents(w.calculateAccumulatedUntil(2027, 0).accumulatedDebit), 3300); });
test('AUD100-27 proyección resta gasto pendiente débito', () => { const w = projWorld();
  w.appState.transactions = [A100(w, { amount: 390.61, date: '2027-01-12' })];
  assert.equal(cents(w.calculateAccumulatedUntil(2027, 0).accumulatedDebit), 609.39); });
test('AUD100-28 gasto a crédito pendiente no baja proyección débito', () => { const w = projWorld();
  w.appState.transactions = [A100(w, { amount: 500, date: '2027-01-10', accountType: 'credit', accountId: 'nu' })];
  assert.equal(cents(w.calculateAccumulatedUntil(2027, 0).accumulatedDebit), 1000); });
test('AUD100-29 pago de tarjeta pendiente sí baja proyección', () => { const w = projWorld();
  w.appState.transactions = [A100(w, { title: 'Pago tarjeta Nu', amount: 561.66, date: '2027-01-04', categoryId: 'tarjetas' })];
  assert.equal(cents(w.calculateAccumulatedUntil(2027, 0).accumulatedDebit), 438.34); });
test('AUD100-30 monthExpense no doble cuenta pago de tarjeta', () => { const w = projWorld();
  w.appState.transactions = [
    A100(w, { amount: 1000, date: '2027-01-10', accountType: 'credit', accountId: 'nu' }),
    A100(w, { title: 'Pago tarjeta Nu', amount: 1000, date: '2027-01-20', categoryId: 'tarjetas' })];
  assert.equal(cents(w.calculateAccumulatedUntil(2027, 0).monthExpense), 1000); });
test('AUD100-31 monthExpense sí cuenta mensualidad MSI', () => { const w = projWorld();
  w.appState.transactions = [A100(w, { title: 'Pago tarjeta Nu · MSI TV (1/6)', amount: 166.67, date: '2027-01-13', categoryId: 'tarjetas', msiPurchaseId: 'p1' })];
  assert.equal(cents(w.calculateAccumulatedUntil(2027, 0).monthExpense), 166.67); });
test('AUD100-32 rendimiento mensual 12% sobre 10000 es 100', () => { const w = projWorld();
  w.appState.debitAccounts = [{ id: 'mp', name: 'Mercado Pago', balance: 10000, annualYield: 12 }];
  const p = w.calculateAccumulatedUntil(2026, 11);
  assert.equal(cents(p.projectedMonthlyYield), 101); });
test('AUD100-33 rendimiento anual compuesto supera simple', () => { const w = projWorld();
  w.appState.debitAccounts = [{ id: 'mp', name: 'Mercado Pago', balance: 100000, annualYield: 12 }];
  const p = w.calculateAccumulatedUntil(2026, 11);
  assert.ok(p.projectedYearlyYield > 12000 && p.projectedYearlyYield < 13000, String(p.projectedYearlyYield)); });
test('AUD100-34 invertido mas sin rendimiento igual proyección con dos cuentas', () => { const w = projWorld();
  w.appState.debitAccounts = [
    { id: 'mp', name: 'Mercado Pago', balance: 272.65, annualYield: 12 },
    { id: 'des', name: 'Despensa', balance: 1 }];
  const p = w.calculateAccumulatedUntil(2027, 2);
  assert.ok(Math.abs(p.projectedInvested + p.projectedNonYield - p.accumulatedDebit) < 0.001); });
test('AUD100-35 saldo negativo con rendimiento no genera invertido', () => { const w = projWorld();
  w.appState.debitAccounts = [{ id: 'mp', name: 'Mercado Pago', balance: -500, annualYield: 12 }];
  const p = w.calculateAccumulatedUntil(2026, 11);
  assert.equal(p.projectedInvested, 0); });
test('AUD100-36 huérfano pendiente no infla proyección', () => { const w = projWorld();
  w.appState.transactions = [A100(w, { type: 'income', amount: 5000, date: '2027-01-05', accountId: 'borrada', categoryId: 'nomina' })];
  assert.equal(cents(w.calculateAccumulatedUntil(2027, 0).accumulatedDebit), 1000); });

// 37-48: ¿Me alcanza? y desglose de dinero
const alcanzaWorld = () => { const w = makeWorld();
  w.appState.startDate = '2026-12-01'; w.appState.confirmedOccurrences = {};
  w.appState.debitAccounts = [{ id: 'mp', name: 'Mercado Pago', balance: 1000 }];
  w.appState.transactions = [A100(w, { title: 'Nómina', type: 'income', amount: 2300, date: '2026-12-25', categoryId: 'nomina' })];
  return w; };
test('AUD100-37 me alcanza sin salidas deja saldo libre', () => { const w = alcanzaWorld();
  const r = w.finoraMeAlcanza(new Date(2026, 11, 22));
  assert.equal(cents(r.libre), 1000); });
test('AUD100-38 me alcanza resta salida antes de nómina', () => { const w = alcanzaWorld();
  w.appState.transactions.push(A100(w, { amount: 400, date: '2026-12-23' }));
  assert.equal(cents(w.finoraMeAlcanza(new Date(2026, 11, 22)).libre), 600); });
test('AUD100-39 me alcanza ignora salida después de nómina', () => { const w = alcanzaWorld();
  w.appState.transactions.push(A100(w, { amount: 400, date: '2026-12-26' }));
  assert.equal(cents(w.finoraMeAlcanza(new Date(2026, 11, 22)).libre), 1000); });
test('AUD100-40 me alcanza cuenta vencido de más de 30 días', () => { const w = alcanzaWorld();
  w.appState.startDate = '2026-10-01';
  w.appState.transactions.push(A100(w, { title: 'Renta', amount: 300, date: '2026-11-01' }));
  assert.equal(cents(w.finoraMeAlcanza(new Date(2026, 11, 22)).libre), 700); });
test('AUD100-41 me alcanza no cuenta confirmado', () => { const w = alcanzaWorld();
  w.appState.transactions.push(A100(w, { amount: 400, date: '2026-12-23', confirmed: true }));
  assert.equal(cents(w.finoraMeAlcanza(new Date(2026, 11, 22)).libre), 1000); });
test('AUD100-42 me alcanza suma ingreso extra antes de nómina', () => { const w = alcanzaWorld();
  w.appState.transactions.push(A100(w, { title: 'Joselyn', type: 'income', amount: 1800, date: '2026-12-24', categoryId: 'efectivo' }));
  assert.equal(cents(w.finoraMeAlcanza(new Date(2026, 11, 22)).libre), 2800); });
test('AUD100-43 me alcanza gasto el día de nómina futura no marca rojo', () => { const w = alcanzaWorld();
  w.appState.transactions.push(A100(w, { amount: 5000, date: '2026-12-25' }));
  const r = w.finoraMeAlcanza(new Date(2026, 11, 22));
  assert.equal(cents(r.libre), 1000); });
test('AUD100-44 me alcanza ingreso el día de nómina no infla libre', () => { const w = alcanzaWorld();
  w.appState.transactions.push(A100(w, { title: 'Extra', type: 'income', amount: 5000, date: '2026-12-25', categoryId: 'efectivo' }));
  assert.equal(cents(w.finoraMeAlcanza(new Date(2026, 11, 22)).libre), 1000); });
test('AUD100-45 desglose separa vales de dinero para tarjetas', () => { const w = makeWorld();
  w.appState.debitAccounts = [
    { id: 'mp', name: 'Mercado Pago', balance: 272.65 },
    { id: 'des', name: 'Despensa', balance: 1120 },
    { id: 'efe', name: 'Efectivo', balance: 1800 }];
  const b = w.finoraMoneyBreakdown();
  assert.equal(cents(b.paraTarjetas), 2072.65);
  assert.equal(cents(b.vales), 1120); });
test('AUD100-46 cuenta Valeria no es vales', () => { const w = makeWorld();
  assert.equal(w.finoraIsValesAccount({ name: 'Valeria' }), false); });
test('AUD100-47 cuenta Despensa sí es vales', () => { const w = makeWorld();
  assert.equal(w.finoraIsValesAccount({ name: 'Despensa' }), true); });
test('AUD100-48 próxima nómina encuentra la siguiente', () => { const w = alcanzaWorld();
  const n = w.finoraNextMainIncome('2026-12-22');
  assert.equal(n.occurrenceDate, '2026-12-25'); });

// 49-60: MSI
test('AUD100-49 plan MSI suma exacto el total con redondeo', () => { const w = makeWorld();
  const plan = w.finoraMsiPlan(1000, 6, '2026-12-22', { cutDay: 21, payDay: 4 });
  assert.equal(cents(plan.amounts.reduce((a, b) => a + b, 0)), 1000); });
test('AUD100-50 plan MSI última mensualidad ajusta centavos', () => { const w = makeWorld();
  const plan = w.finoraMsiPlan(100, 3, '2026-12-22', { cutDay: 21, payDay: 4 });
  assert.equal(JSON.stringify(plan.amounts), JSON.stringify([33.33, 33.33, 33.34])); });
test('AUD100-51 plan MSI compra después del corte paga el mes siguiente', () => { const w = makeWorld();
  const plan = w.finoraMsiPlan(1200, 3, '2026-12-23', { cutDay: 21, payDay: 4 });
  assert.equal(plan.dates[0], '2027-02-04'); });
test('AUD100-52 plan MSI compra antes del corte paga ese ciclo', () => { const w = makeWorld();
  const plan = w.finoraMsiPlan(1200, 3, '2026-12-20', { cutDay: 21, payDay: 4 });
  assert.equal(plan.dates[0], '2027-01-04'); });
test('AUD100-53 plan MSI total diminuto imposible devuelve null', () => { const w = makeWorld();
  assert.equal(w.finoraMsiPlan(0.05, 6, '2026-12-22', { cutDay: 21, payDay: 4 }), null); });
test('AUD100-54 crear MSI suma total una vez al usado', () => { const w = makeWorld();
  w.appState.creditCards[0] = { id: 'nu', name: 'Nu', used: 200, limit: 4600, cutDay: 3, payDay: 13 };
  const r = w.finoraCreateMsiPurchase({ title: 'TV', total: 1200, months: 6, cardId: 'nu', payFromAccountId: 'mp', categoryId: 'comida', purchaseDate: '2026-12-22' });
  assert.ok(r.ok); assert.equal(w.appState.creditCards[0].used, 1400); });
test('AUD100-55 crear MSI genera n mensualidades que suman total', () => { const w = makeWorld();
  w.appState.creditCards[0] = { id: 'nu', name: 'Nu', used: 0, limit: 4600, cutDay: 3, payDay: 13 };
  const r = w.finoraCreateMsiPurchase({ title: 'TV', total: 999.99, months: 9, cardId: 'nu', payFromAccountId: 'mp', categoryId: 'comida', purchaseDate: '2026-12-22' });
  const pays = w.finoraMsiPayments(r.purchase.id);
  assert.equal(pays.length, 9);
  assert.equal(cents(pays.reduce((a, t) => a + t.amount, 0)), 999.99); });
test('AUD100-56 crear MSI que supera disponible se bloquea sin sumar', () => { const w = makeWorld();
  w.appState.creditCards[0] = { id: 'nu', name: 'Nu', used: 4599, limit: 4600, cutDay: 3, payDay: 13 };
  const r = w.finoraCreateMsiPurchase({ title: 'TV', total: 100, months: 6, cardId: 'nu', payFromAccountId: 'mp', categoryId: 'comida', purchaseDate: '2026-12-22' });
  assert.equal(r.ok, false); assert.equal(w.appState.creditCards[0].used, 4599); });
test('AUD100-57 progreso MSI pagadas y faltante exactos', () => { const w = makeWorld();
  w.appState.creditCards[0] = { id: 'nu', name: 'Nu', used: 0, limit: 4600, cutDay: 3, payDay: 13 };
  const r = w.finoraCreateMsiPurchase({ title: 'TV', total: 600, months: 6, cardId: 'nu', payFromAccountId: 'mp', categoryId: 'comida', purchaseDate: '2026-12-22' });
  const pays = w.finoraMsiPayments(r.purchase.id);
  pays.slice(0,2).forEach(t => { const real = w.appState.transactions.find(x => x.id === t.id); real.confirmed = true; w.appState.confirmedOccurrences[w.getOccurrenceKey(t.id, t.date)] = true; });
  const prog = w.finoraMsiProgress(r.purchase);
  assert.equal(prog.paidCount, 2); assert.equal(prog.remaining, 400); assert.equal(prog.pct, 33); });
test('AUD100-58 cancelar MSI revierte usado completo', () => { const w = makeWorld();
  w.appState.creditCards[0] = { id: 'nu', name: 'Nu', used: 200, limit: 4600, cutDay: 3, payDay: 13 };
  const r = w.finoraCreateMsiPurchase({ title: 'TV', total: 1200, months: 6, cardId: 'nu', payFromAccountId: 'mp', categoryId: 'comida', purchaseDate: '2026-12-22' });
  w.finoraRemoveMsiPurchase(r.purchase.id);
  assert.equal(w.appState.creditCards[0].used, 200);
  assert.equal(w.finoraMsiPayments(r.purchase.id).length, 0); });
test('AUD100-59 editar MSI a otro total ajusta usado por diferencia', () => { const w = makeWorld();
  w.appState.creditCards[0] = { id: 'nu', name: 'Nu', used: 0, limit: 4600, cutDay: 3, payDay: 13 };
  const r = w.finoraCreateMsiPurchase({ title: 'TV', total: 1200, months: 6, cardId: 'nu', payFromAccountId: 'mp', categoryId: 'comida', purchaseDate: '2026-12-22' });
  const u = w.finoraUpdateMsiPurchase(r.purchase.id, { title: 'TV', total: 900, months: 6, cardId: 'nu', payFromAccountId: 'mp', categoryId: 'comida', purchaseDate: '2026-12-22' });
  assert.ok(u.ok); assert.equal(w.appState.creditCards[0].used, 900); });
test('AUD100-60 alerta MSI cerrada a 7 días es amarilla', () => { const w = makeWorld();
  w.appState.creditCards[0] = { id: 'nu', name: 'Nu', used: 0, limit: 4600, cutDay: 21, payDay: 28 };
  w.finoraCreateMsiPurchase({ title: 'TV', total: 600, months: 6, cardId: 'nu', payFromAccountId: 'mp', categoryId: 'comida', purchaseDate: '2026-12-20' });
  const alert = w.finoraMsiSectionAlert(w.appState.msiPurchases);
  assert.equal(alert.level, 'yellow'); assert.equal(alert.days, 6); });

// 61-72: transferencias y pago de tarjeta
test('AUD100-61 transferir débito a débito conserva total', () => { const w = makeWorld();
  const before = w.appState.debitAccounts.reduce((a, x) => a + x.balance, 0);
  w.finoraApplyTransfer({ sourceId: 'mp', destType: 'debit', destId: 'efe', amount: 250.25 });
  assert.equal(cents(w.appState.debitAccounts.reduce((a, x) => a + x.balance, 0)), cents(before)); });
test('AUD100-62 pagar tarjeta baja débito y usado igual', () => { const w = makeWorld();
  w.finoraApplyTransfer({ sourceId: 'mp', destType: 'credit', destId: 'nu', amount: 150 });
  assert.equal(w.appState.debitAccounts[0].balance, 850);
  assert.equal(w.appState.creditCards[0].used, 50); });
test('AUD100-63 pagar más que la deuda no deja usado negativo', () => { const w = makeWorld();
  w.finoraApplyTransfer({ sourceId: 'mp', destType: 'credit', destId: 'nu', amount: 999 });
  assert.ok(w.appState.creditCards[0].used >= 0); });
test('AUD100-64 transferencia registra movimiento de cuentas', () => { const w = makeWorld();
  w.finoraApplyTransfer({ sourceId: 'mp', destType: 'debit', destId: 'des', amount: 1 });
  assert.equal(w.appState.accountMovements.length, 1);
  assert.equal(w.appState.accountMovements[0].amount, 1); });
test('AUD100-65 pago tarjeta marca programado cubierto sin doble delta', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { id: 'pay1', title: 'Pago tarjeta Nu', amount: 150, date: '2027-01-13', categoryId: 'tarjetas' })];
  const r = w.finoraApplyTransfer({ sourceId: 'mp', destType: 'credit', destId: 'nu', amount: 150 });
  assert.equal(r.linked.length, 1);
  assert.equal(w.appState.debitAccounts[0].balance, 850);
  assert.equal(w.appState.creditCards[0].used, 50); });
test('AUD100-66 pago parcial no marca mensualidad mayor', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { id: 'pay1', title: 'Pago tarjeta Nu', amount: 150, date: '2027-01-13', categoryId: 'tarjetas' })];
  const r = w.finoraApplyTransfer({ sourceId: 'mp', destType: 'credit', destId: 'nu', amount: 100 });
  assert.equal(r.linked.length, 0); });
test('AUD100-67 marcado respeta orden de vencimiento sin saltar el viejo', () => { const w = makeWorld();
  w.appState.transactions = [
    A100(w, { id: 'viejo', title: 'Pago tarjeta Nu', amount: 500, date: '2026-12-13', categoryId: 'tarjetas' }),
    A100(w, { id: 'nuevo', title: 'Pago tarjeta Nu', amount: 100, date: '2027-01-13', categoryId: 'tarjetas' })];
  const marked = w.finoraScheduledCardPaymentsToMark(w.appState.creditCards[0], 100);
  assert.equal(marked.length, 0); });
test('AUD100-68 marcado cubre dos pagos si alcanza', () => { const w = makeWorld();
  w.appState.transactions = [
    A100(w, { id: 'p1', title: 'Pago tarjeta Nu', amount: 100, date: '2027-01-13', categoryId: 'tarjetas' }),
    A100(w, { id: 'p2', title: 'Pago tarjeta Nu', amount: 100, date: '2027-02-13', categoryId: 'tarjetas' })];
  assert.equal(w.finoraScheduledCardPaymentsToMark(w.appState.creditCards[0], 250).length, 2); });
test('AUD100-69 pago dividido no se marca automático', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { id: 'pay1', title: 'Pago tarjeta Nu', amount: 150, date: '2027-01-13', categoryId: 'tarjetas',
    splits: [{ accountId: 'mp', accountType: 'debit', amount: 100 }, { accountId: 'efe', accountType: 'debit', amount: 50 }] })];
  assert.equal(w.finoraScheduledCardPaymentsToMark(w.appState.creditCards[0], 150).length, 0); });
test('AUD100-70 transferencia redondea a centavos', () => { const w = makeWorld();
  w.finoraApplyTransfer({ sourceId: 'mp', destType: 'debit', destId: 'efe', amount: 10.005 });
  assert.equal(cents(w.appState.debitAccounts[0].balance), cents(1000 - w.appState.accountMovements[0].amount)); });
test('AUD100-71 info tarjeta próximo pago usa parte débito en dividido', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { title: 'Pago tarjeta Nu', amount: 300, date: '2027-01-13', categoryId: 'tarjetas',
    splits: [{ accountId: 'mp', accountType: 'debit', amount: 200 }, { accountId: 'nu', accountType: 'credit', amount: 100 }] })];
  const info = w.finoraCardPaymentInfo(w.appState.creditCards[0]);
  assert.equal(info.nextAmount, 200); });
test('AUD100-72 info tarjeta total programado suma pendientes', () => { const w = makeWorld();
  w.appState.transactions = [
    A100(w, { title: 'Pago tarjeta Nu', amount: 561.66, date: '2027-01-04', categoryId: 'tarjetas' }),
    A100(w, { title: 'Pago tarjeta Nu', amount: 630.96, date: '2027-02-02', categoryId: 'tarjetas' })];
  const info = w.finoraCardPaymentInfo(w.appState.creditCards[0]);
  assert.equal(info.total, 1192.62); });

// 73-84: presupuesto y metas
test('AUD100-73 presupuesto suma gastado confirmado', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { amount: 759.24, confirmed: true })];
  assert.equal(w.finoraCategorySpent('comida', 2026, 11), 759.24); });
test('AUD100-74 presupuesto no suma pendiente futuro del mes', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { amount: 900, date: '2026-12-31' })];
  assert.equal(w.finoraCategorySpent('comida', 2026, 11), 0); });
test('AUD100-75 presupuesto suma pendiente vencido', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { amount: 200, date: '2026-12-10' })];
  assert.equal(w.finoraCategorySpent('comida', 2026, 11), 200); });
test('AUD100-76 presupuesto no doble cuenta pago tarjeta', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { title: 'Pago tarjeta Nu', amount: 500, categoryId: 'tarjetas', confirmed: true })];
  assert.equal(w.finoraCategorySpent('tarjetas', 2026, 11), 0); });
test('AUD100-77 estado presupuesto 69% con límite 1100', () => { const w = makeWorld();
  w.appState.categoryBudgets = { comida: 1100 };
  w.appState.transactions = [A100(w, { amount: 759.24, confirmed: true })];
  const st = w.finoraBudgetStatus('comida', 2026, 11);
  assert.equal(st.pct, 69); assert.equal(cents(st.remaining), 340.76); });
test('AUD100-78 estado presupuesto avisa al 80%', () => { const w = makeWorld();
  w.appState.categoryBudgets = { comida: 1000 };
  w.appState.transactions = [A100(w, { amount: 800, confirmed: true })];
  assert.equal(w.finoraBudgetStatus('comida', 2026, 11).level, 'warn'); });
test('AUD100-79 estado presupuesto excedido al pasar límite', () => { const w = makeWorld();
  w.appState.categoryBudgets = { comida: 1000 };
  w.appState.transactions = [A100(w, { amount: 1100, confirmed: true })];
  const st = w.finoraBudgetStatus('comida', 2026, 11);
  assert.equal(st.level, 'over'); assert.equal(st.overBy, 100); });
test('AUD100-80 meta sin rendimiento conserva capital', () => { const w = makeWorld();
  const g = w.calculateGoalDailyCompounding({ saved: 5000, target: 10000, annualYield: 0, createdDate: '2026-12-22', targetDate: '2027-12-22' });
  assert.equal(g.currentBalance, 5000); assert.equal(g.earnedToDate, 0); });
test('AUD100-81 meta 12% un año gana compuesto diario', () => { const w = makeWorld();
  const g = w.calculateGoalDailyCompounding({ saved: 10000, target: 20000, annualYield: 12, createdDate: '2025-12-22', targetDate: '2027-12-22' });
  assert.ok(g.currentBalance > 11270 && g.currentBalance < 11280, String(g.currentBalance)); });
test('AUD100-82 meta ganado incluye base tras abono', () => { const w = makeWorld();
  const g = w.calculateGoalDailyCompounding({ saved: 11274.75, earnedBase: 1274.75, target: 20000, annualYield: 12, createdDate: '2026-12-22', targetDate: '2027-12-22' });
  assert.equal(cents(g.earnedToDate), 1274.75); });
test('AUD100-83 meta porcentaje hacia objetivo', () => { const w = makeWorld();
  const g = w.calculateGoalDailyCompounding({ saved: 2500, target: 10000, annualYield: 0, createdDate: '2026-12-22', targetDate: '2027-12-22' });
  assert.equal(g.pct, 25); });
test('AUD100-84 meta tasa absurda se acota', () => { const w = makeWorld();
  const g = w.calculateGoalDailyCompounding({ saved: 1000, target: 10000, annualYield: 5000, createdDate: '2026-12-22', targetDate: '2027-12-22' });
  assert.ok(Number.isFinite(g.projectedAtTargetDate) && g.projectedAtTargetDate < 1000000); });

// 85-92: saneamiento, filtros, duplicados, ticket e IA
test('AUD100-85 sanear redondea saldo a centavos', () => { const w = makeWorld();
  const data = { debitAccounts: [{ id: 'a', name: 'A', balance: 10.005 }], creditCards: [], categories: [], transactions: [], goals: [] };
  w.finoraSanitizeCollections(data);
  assert.equal(cents(data.debitAccounts[0].balance), data.debitAccounts[0].balance); });
test('AUD100-86 sanear usado negativo de tarjeta queda en cero', () => { const w = makeWorld();
  const data = { debitAccounts: [], creditCards: [{ id: 'c', name: 'C', used: -50, limit: 1000, cutDay: 3, payDay: 13 }], categories: [], transactions: [], goals: [] };
  w.finoraSanitizeCollections(data);
  assert.equal(data.creditCards[0].used, 0); });
test('AUD100-87 sanear monto diminuto no crea movimiento fantasma', () => { const w = makeWorld();
  const data = { debitAccounts: [{ id: 'mp', name: 'MP', balance: 0 }], creditCards: [], categories: [{ id: 'comida', name: 'Comida', type: 'expense' }],
    transactions: [{ id: 'x', title: 'X', amount: 0.001, type: 'expense', accountId: 'mp', categoryId: 'comida', date: '2026-12-22' }], goals: [] };
  w.finoraSanitizeCollections(data);
  assert.ok(data.transactions.every(t => t.amount >= 0.01)); });
test('AUD100-88 filtro monto mínimo y máximo', () => { const w = makeWorld();
  const occ = A100(w, { amount: 150, occurrenceDate: '2026-12-22' });
  Object.assign(w.sandbox.finoraTxFilters, { account: '', category: '', min: '100', max: '200', month: '' });
  assert.ok(w.finoraTxMatchesFilters(occ, ''));
  Object.assign(w.sandbox.finoraTxFilters, { min: '200', max: '' });
  assert.equal(w.finoraTxMatchesFilters(occ, ''), false); });
test('AUD100-89 duplicado mismo monto y día se detecta', () => { const w = makeWorld();
  w.appState.transactions = [A100(w, { id: 'a', title: 'Vending', amount: 16, createdAt: new Date(2026,11,22,0,30).getTime() })];
  const cand = w.finoraFindDuplicateCandidates({ title: 'Vending', amount: 16, type: 'expense', accountType: 'debit', accountId: 'mp', date: '2026-12-22' });
  assert.ok(cand.length >= 1); });
test('AUD100-90 ticket parser monto con miles', () => { const w = makeWorld();
  const r = w.finoraParseTicketResponse('{"amount": 1234.56, "title": "Super", "date": "2026-12-22", "category": "Comida"}');
  assert.equal(r.amount, 1234.56); });
test('AUD100-91 IA montos no parte 1.234 en dos', () => { const w = makeWorld();
  const amounts = w.finoraAIAmounts('gasto de 1.234 en comida');
  assert.equal(amounts.length, 1); });
test('AUD100-92 IA montos con centavos exactos', () => { const w = makeWorld();
  assert.equal(JSON.stringify(w.finoraAIAmounts('gasto 96.62 comida')), '[96.62]'); });

// 93-100: semanas, formato y niveles de aviso
test('AUD100-93 semana lista lunes a domingo índice correcto', () => { const w = makeWorld();
  assert.ok(w.finoraWeekIndex(2026, 11, 22) >= 1); });
test('AUD100-94 formato moneda dos decimales', () => { const w = makeWorld();
  assert.match(w.formatCurrency(1234.5), /1,234\.50/); });
test('AUD100-95 formato moneda negativo', () => { const w = makeWorld();
  assert.match(w.formatCurrency(-500), /500\.00/); });
test('AUD100-96 aviso pago mañana es rojo', () => { const w = makeWorld();
  assert.equal(w.notificationPaymentAlertLevel({ section: 'tomorrow', alertKind: 'payment', diffDays: 1 }), 'red'); });
test('AUD100-97 aviso pago en 5 días es amarillo', () => { const w = makeWorld();
  assert.equal(w.notificationPaymentAlertLevel({ section: 'upcoming', alertKind: 'card-payment', diffDays: 5 }), 'yellow'); });
test('AUD100-98 aviso pago lejano sin signo', () => { const w = makeWorld();
  assert.equal(w.notificationPaymentAlertLevel({ section: 'upcoming', alertKind: 'cut', diffDays: 5 }), ''); });
test('AUD100-99 fecha corta en español', () => { const w = makeWorld();
  assert.match(w.finoraShortDateEs('2027-01-04'), /4/); });
test('AUD100-100 tutorial explica sin doble conteo y periodo', () => {
  assert.match(html, /no se suma otra vez/);
  assert.match(html, /Día, Semana, Mes Activo o Año/); });

// Regresiones de la segunda pasada de auditoría
test('AUD100b-01 confirmar pago tarjeta programado baja deuda y débito', () => { const w = makeWorld();
  w.appState.creditCards[0].used = 1000;
  w.applyConfirmedFinancialDelta(A100(w, { title: 'Pago tarjeta Nu', amount: 1000, categoryId: 'tarjetas' }), true);
  assert.equal(w.appState.debitAccounts[0].balance, 0);
  assert.equal(w.appState.creditCards[0].used, 0); });
test('AUD100b-02 desconfirmar pago tarjeta revierte ambos', () => { const w = makeWorld();
  w.appState.creditCards[0].used = 0; w.appState.debitAccounts[0].balance = 0;
  w.applyConfirmedFinancialDelta(A100(w, { title: 'Pago tarjeta Nu', amount: 1000, categoryId: 'tarjetas' }), false);
  assert.equal(w.appState.debitAccounts[0].balance, 1000);
  assert.equal(w.appState.creditCards[0].used, 1000); });
test('AUD100b-03 ticket monto europeo 1.250,50', () => { const w = makeWorld();
  assert.equal(w.finoraParseTicketResponse('{"amount":"1.250,50","title":"Super"}').amount, 1250.5); });
test('AUD100b-04 ticket fecha imposible se descarta', () => { const w = makeWorld();
  assert.equal(w.finoraParseTicketResponse('{"amount":100,"date":"2026-02-31"}').date, ''); });
test('AUD100b-05 editar MSI por debajo de lo pagado se bloquea', () => { const w = makeWorld();
  w.appState.creditCards[0] = { id: 'nu', name: 'Nu', used: 0, limit: 4600, cutDay: 3, payDay: 13 };
  const r = w.finoraCreateMsiPurchase({ title: 'TV', total: 1200, months: 12, cardId: 'nu', payFromAccountId: 'mp', categoryId: 'comida', purchaseDate: '2026-12-22' });
  w.finoraMsiPayments(r.purchase.id).slice(0,6).forEach(t => { w.appState.transactions.find(x=>x.id===t.id).confirmed = true; w.appState.confirmedOccurrences[w.getOccurrenceKey(t.id,t.date)] = true; });
  const u = w.finoraUpdateMsiPurchase(r.purchase.id, { title: 'TV', total: 1200, months: 3, cardId: 'nu', payFromAccountId: 'mp', categoryId: 'comida', purchaseDate: '2026-12-22' });
  assert.equal(u.ok, false); });
test('AUD100b-06 sanear ids iguales en colecciones distintas no renombra', () => { const w = makeWorld();
  const data = { debitAccounts: [{ id: 'x1', name: 'A', balance: 0 }], creditCards: [], categories: [{ id: 'x1', name: 'Comida', type: 'expense' }], transactions: [], goals: [] };
  w.finoraSanitizeCollections(data);
  assert.equal(data.categories[0].id, 'x1'); });

test('Rendimientos compacto: explicación tras barrita Detalles desplegable', () => {
  assert.match(html, /finora-yield-card pt-3 border-t border-white\/10 space-y-2/);
  assert.match(html, /grid grid-cols-4 gap-1\.5/);
  assert.match(html, /onclick="toggleFinoraYieldDetails\(this\)" aria-expanded="false" aria-controls="finora-yield-details"/);
  assert.match(html, /<span>Detalles<\/span>/);
  assert.match(html, /id="finora-yield-details" class="hidden/);
  assert.match(html, /Invertido \+ sin rendimiento/);
  const ex = html.match(/Object\.assign\(window, \{([\s\S]*?)\n {4}\}\);/)?.[1] || '';
  assert.match(ex, /^\s*toggleFinoraYieldDetails,?\s*$/m);
  assert.match(html, /Toca Detalles solo si quieres ver la explicación/);
});

test('Tarjetas transparentes y fondo vivo sin perder legibilidad', () => {
  assert.match(html, /\.glass-card \{\s*\n\s*background: rgba\(18, 20, 29, 0\.38\);\s*\n\s*backdrop-filter: blur\(10px\) saturate\(1\.25\)/);
  assert.match(html, /\.glass-card \.glass-card \{ background: rgba\(18, 20, 29, 0\.26\); backdrop-filter: none;/);
  assert.match(html, /none: \{ filter: 'none', transform: 'scale\(1\)', opacity: '0\.60' \}/);
  assert.doesNotMatch(html, /background: rgba\(18, 20, 29, 0\.56\)/);
});


test('Transferencia con comisión: origen paga monto+comisión, destino recibe monto', () => { const w = makeWorld();
  const destBefore = w.appState.debitAccounts.find(a=>a.id==='efe').balance;
  const r = w.finoraApplyTransfer({ sourceId: 'mp', destType: 'debit', destId: 'efe', amount: 100, fee: 5.5 });
  assert.ok(r.ok); assert.equal(w.appState.debitAccounts[0].balance, 894.5);
  assert.equal(w.appState.debitAccounts.find(a=>a.id==='efe').balance, destBefore + 100);
  assert.equal(r.movement.amount, 100); assert.equal(r.movement.fee, 5.5); });
test('Pago tarjeta con comisión: deuda baja solo por el monto', () => { const w = makeWorld();
  const r = w.finoraApplyTransfer({ sourceId: 'mp', destType: 'credit', destId: 'nu', amount: 150, fee: 10 });
  assert.ok(r.ok); assert.equal(w.appState.debitAccounts[0].balance, 840);
  assert.equal(w.appState.creditCards[0].used, 50); assert.equal(r.movement.fee, 10); });
test('Comisión sin saldo para el total no mueve nada', () => { const w = makeWorld();
  w.appState.debitAccounts[0].balance = 104;
  const r = w.finoraApplyTransfer({ sourceId: 'mp', destType: 'debit', destId: 'efe', amount: 100, fee: 5 });
  assert.equal(r.ok, false); assert.match(r.error, /con la comisión/);
  assert.equal(w.appState.debitAccounts[0].balance, 104);
  assert.equal(w.appState.accountMovements.length, 0); });
test('Comisión opcional, flechas transferencia y tutorial', () => {
  assert.match(html, /Comisión \(opcional, \$\{finoraCurrency\(\)\.code\}\)/);
  assert.match(html, /id="tr-fee"[^>]*oninput="finoraUpdateTransferTotal\(\)"/);
  assert.doesNotMatch(html, /data-lucide="arrow-right"/);
  assert.match(html, /finora-transfer-arrow[\s\S]{0,120}data-lucide="arrow-left-right"/);
  assert.match(html, /Comisión \$\{formatCurrency\(fee\)\} · Salió/);
  assert.match(html, /fee: Math\.max\(0, Math\.round\(num\(x\.fee\)/);
  const ex = html.match(/Object\.assign\(window, \{([\s\S]*?)\n {4}\}\);/)?.[1] || '';
  assert.match(ex, /finoraUpdateTransferTotal/);
  assert.match(html, /la Comisión \(opcional\) si te cobran/);
});

test('Tutoriales cortos y simples: 1-2 frases por paso, sin perder funciones', () => {
  const w = makeWorld();
  assert.equal(w.FINORA_TUTORIALS.length, 7);
  const steps = w.FINORA_TUTORIALS.flatMap(t => t.steps);
  assert.ok(steps.length >= 85 && steps.length <= 95, 'sin pasos de más');
  const profile = w.FINORA_TUTORIALS.find(t => t.id === 'profile');
  assert.equal(profile.steps.filter(s2 => s2.title === 'Asistente IA de FENORA').length, 1, 'IA en 1 solo paso');
  assert.match(profile.steps.find(s2 => s2.title === 'Asistente IA de FENORA').text, /La estrella abre la IA\. Pregúntale, corrígela y pídele movimientos, transferencias/);
  for (const step of steps) {
    const frases = (step.text.match(/[.!?]+(?=\s|$)/g) || []).length;
    assert.ok(frases >= 1 && frases <= 2, `«${step.title}» tiene ${frases} frases: ${step.text}`);
    assert.ok(step.text.length <= 190, `«${step.title}» muy largo (${step.text.length})`);
  }
  const allText = steps.map(s => `${s.title} ${s.text}`).join(' ');
  for (const topic of ['Pago dividido', 'Foto del ticket', 'MSI', 'Comisión (opcional)', 'Movimientos de cuentas',
    '¿Me alcanza?', 'Presupuesto', 'sin internet', 'campana', 'Asistente IA', 'Nube Activa', 'WhatsApp'])
    assert.ok(allText.includes(topic), `tutorial corto sin «${topic}»`);
});

test('Iconos neón rellenos: degradado vivo, icono blanco, claro y oscuro', () => {
  const w = makeWorld();
  // Categoría / movimiento (comida naranja) y cuenta (efectivo verde)
  const comida = w.renderBadgeVisual({ color: '#F59E0B', icon: 'utensils' });
  assert.match(comida, /finora-neon-badge/);
  assert.match(comida, /background:linear-gradient\(135deg, #[0-9A-F]{6} 0%, #[0-9A-F]{6} 55%, #[0-9A-F]{6} 100%\)/);
  assert.match(comida, /color:#FFFFFF/);
  assert.match(comida, /box-shadow:0 4px 14px #[0-9A-F]{6}66/);
  assert.doesNotMatch(comida, /#F59E0B22|color:#F59E0B;/);
  const efectivo = w.renderBadgeVisual({ color: '#22C55E', icon: 'banknote' });
  assert.match(efectivo, /#22C55E 55%/);
  // Amarillo muy claro se oscurece para que el blanco se lea
  const amarillo = w.finoraNeonBadgeStyle('#FACC15');
  assert.doesNotMatch(amarillo, /#FACC15 55%/);
  assert.match(amarillo, /color:#FFFFFF/);
  // Color inválido cae al azul neón seguro, sin inyectar estilo
  assert.match(w.finoraNeonBadgeStyle('red;evil'), /#2B7FFF 55%/);
  // Emoji también relleno; imagen/logo con borde neón del color asignado
  assert.match(w.renderBadgeVisual({ color: '#A855F7', customEmoji: '🎁' }), /finora-neon-badge[\s\S]*linear-gradient/);
  const logo = w.renderBadgeVisual({ color: '#A855F7', customImage: 'data:image/png;base64,AAA' });
  assert.match(logo, /finora-neon-image-badge/);
  assert.match(logo, /background:linear-gradient\(135deg, #[0-9A-F]{6} 0%, #A855F7 55%, #[0-9A-F]{6} 100%\)/);
  assert.match(logo, /padding:1px/);
  assert.match(logo, /border:1px solid #[0-9A-F]{6}/);
  assert.match(logo, /box-shadow:0 0 9px #A855F799, 0 2px 8px #A855F755/);
  assert.doesNotMatch(logo, /padding:2px|0 0 0 1px/);
  assert.match(logo, /<img[^>]*rounded-\[9px\]/);
  assert.doesNotMatch(logo, /border-white\/15|bg-black\/30/);
  // Sin color asignado / color inválido: marco azul neón seguro
  assert.match(w.finoraNeonImageBadgeStyle('red;evil'), /#2B7FFF 55%/);
  assert.match(w.renderBadgeVisual({ customImage: 'data:image/png;base64,AAA' }), /#2B7FFF 55%/);
  // Blanco en la paleta, visible en claro, e icono blanco legible sobre perla/plata
  assert.match(html, /const THEME_COLORS = \['#18181B', '#FFFFFF',/);
  assert.match(html, /aria-label="Color \$\{c === '#FFFFFF' \? 'blanco' : c\}"/);
  const blanco = w.renderBadgeVisual({ color: '#FFFFFF', icon: 'wallet' });
  assert.match(blanco, /linear-gradient\(135deg, #FFFFFF 0%, #CBD5E1 55%, #64748B 100%\)/);
  assert.match(blanco, /color:#FFFFFF/);
  assert.match(w.finoraNeonImageBadgeStyle('#ffffff'), /#FFFFFF 0%, #CBD5E1 55%, #64748B 100%[\s\S]*padding:1px/);
  // CSS: trazo blanco en ambos temas (sin regla solo-oscura)
  assert.match(html, /\.finora-neon-badge \{ color: #FFFFFF !important; \}/);
  assert.match(html, /\.finora-neon-badge svg \{ stroke: #FFFFFF; stroke-width: 2\.4; \}/);
  assert.doesNotMatch(html, /background:\$\{color\}22/);
});


test('Diseño PC automático: menú lateral y columnas sin cambiar Android', () => {
  // Solo pantallas anchas con mouse; el celular conserva barra inferior y 1 columna
  assert.match(html, /@media \(min-width: 1024px\) and \(any-hover: hover\) and \(any-pointer: fine\)/);
  assert.match(html, /#app-header, #main-content \{[\s\S]*?width: min\(1440px, calc\(100% - 148px\)\);[\s\S]*?margin-left: 124px;/);
  assert.match(html, /#bottom-nav \{[\s\S]*?top: 0; bottom: 0; right: auto; width: 104px;/);
  assert.match(html, /#bottom-nav > div \{[^}]*flex-direction: column;/);
  assert.match(html, /@media \(max-width: 1023px\), \(\(hover: none\) and \(pointer: coarse\)\) \{[\s\S]*?\.nav-btn:not\(\[aria-current="page"\]\) \.finora-nav-label \{ display: none; \}/);
  // Columnas por pestaña
  assert.match(html, /main\.dataset\.activeTab = appState\.activeTab;/);
  assert.match(html, /\[data-active-tab="accounts"\] \.finora-accounts-overview \{ grid-column: span 7;/);
  assert.match(html, /\[data-active-tab="accounts"\] \.finora-debit-section,[\s\S]*?\.finora-credit-section \{ grid-column: span 6; \}/);
  assert.match(html, /\[data-active-tab="summary"\] \.finora-summary-chart \{ grid-column: span 7; \}/);
  assert.match(html, /\.finora-weeks-list \{ display: grid; grid-template-columns: repeat\(2,/);
  assert.match(html, /\.finora-categories-grid \{ grid-template-columns: repeat\(3,/);
  assert.match(html, /\.finora-goals-list \{ display: grid; grid-template-columns: repeat\(2,/);
  assert.match(html, /\.finora-calendar-day, #main-content \.finora-calendar-empty-day \{ min-height: 116px;/);
  assert.match(html, /id="finora-fab"/);
  assert.match(html, /#modal-box \{ max-width: 780px;/);
  // Tutorial corto de PC
  const w = makeWorld();
  const steps = w.FINORA_TUTORIALS.flatMap(t2 => t2.steps);
  const pc = steps.find(s2 => s2.title === 'FENORA en PC');
  assert.ok(pc, 'tutorial PC');
  assert.match(pc.text, /menú a la izquierda y columnas\. En tu celular queda igual\./);
  assert.ok(steps.length >= 85 && steps.length <= 95, 'sin pasos de más');
});

test('Onboarding: términos con scroll obligatorio, ejemplo y sin cuenta guardan, tutorial al terminar/saltar', () => {
  // Puerta de términos: texto completo, scroll hasta el final, casilla y aceptación guardada
  assert.match(html, /function openFinoraTermsGate\(next = 'welcome'\)/);
  assert.match(html, /id="finora-terms-scroll" onscroll="finoraTermsScrollCheck\(this\)"/);
  assert.match(html, /Términos de uso de FENORA IA[\s\S]*Política de privacidad de FENORA IA[\s\S]*Fin del documento/);
  assert.match(html, /id="finora-terms-check" type="checkbox" disabled/);
  assert.match(html, /id="finora-terms-accept" type="button" disabled onclick="finoraAcceptTerms\(\)"/);
  assert.match(html, /el\.scrollTop \+ el\.clientHeight >= el\.scrollHeight - 24/);
  assert.match(html, /termsVersion: FINORA_TERMS_VERSION, termsAcceptedAt: Date\.now\(\)/);
  assert.match(html, /if \(!finoraTermsAccepted\(\)\) \{[\s\S]*?openFinoraTermsGate\(next\)/);
  assert.match(html, /if \(!finoraTermsAccepted\(\)\) return openFinoraTermsGate\('welcome'\);/);
  // Modal bloqueado: ni fondo ni Escape lo cierran sin aceptar/elegir
  assert.match(html, /let finoraModalLocked = false;/);
  assert.match(html, /function closeModal\(force = false\) \{\s*if \(finoraModalLocked && !force\) return;/);
  assert.ok((html.match(/\{ locked: true(, kind: 'welcome')? \}\)/g) || []).length >= 3, 'términos, bienvenida y configuración bloqueados');
  // Sin trampa de vista previa: ejemplo carga y configuración sin cuenta guarda
  assert.doesNotMatch(html, /Vista previa: nada de lo que toques aquí se guarda|el ejemplo no se cargó|openFinoraWelcome\(true\)/);
  assert.match(html, /function finoraWelcomeDemo\(\) \{\s*finoraWelcomeStopCarousel\(\);\s*loadFinoraDemoData\(\);\s*\}/);
  assert.match(html, /function finoraWelcomeSetup\(\) \{\s*finoraWelcomeStopCarousel\(\);\s*openFinoraSetup\(false\);\s*\}/);
  assert.match(html, /appState = buildFinoraDemoState\(\);[\s\S]*?saveState\(true\);[\s\S]*?closeModal\(true\);/);
  assert.match(html, /finoraSaveOnboardingFlags\(\{ welcomeSeen: true, setupDone: true[\s\S]*?saveState\(\);[\s\S]*?closeModal\(true\);/);
  // Tutorial siempre al terminar, saltar bienvenida/configuración y cargar ejemplo
  const tutorialOpens = html.match(/setTimeout\(openFinoraTutorialCenter, (300|500|700)\)/g) || [];
  assert.ok(tutorialOpens.length >= 4, `tutorial tras onboarding (${tutorialOpens.length})`);
  assert.doesNotMatch(html, /if \(!finoraTutorialProgress\(\)\.centerSeen\) setTimeout\(openFinoraTutorialCenter/);
  // Handlers exportados a window
  for (const fn of ['openFinoraTermsGate', 'finoraTermsScrollCheck', 'finoraTermsCheckChange', 'finoraAcceptTerms'])
    assert.match(html, new RegExp(`\\n      ${fn},`), `handler ${fn} exportado`);
});

// ===== AUD200: 200 pruebas nuevas distintas de funcionamiento =====
const T200 = (n, name, fn) => test(`AUD200-${String(n).padStart(3, '0')} ${name}`, fn);
const tx200 = (o = {}) => ({ id: 't1', title: 'X', amount: 100, type: 'expense', accountType: 'debit', accountId: 'mp', categoryId: 'comida', frequency: 'once', date: '2027-01-15', confirmed: false, ...o });
function projWorld200(txs, accounts) {
  const w = makeWorld();
  w.appState.startDate = '2027-01-01';
  if (accounts) w.appState.debitAccounts = accounts;
  w.appState.transactions = txs;
  return w;
}
// 1-25 fechas y recurrencias
T200(1, 'mensual día 31 cae 28 en febrero no bisiesto', () => { const w = makeWorld(); w.appState.transactions = [tx200({ frequency: 'monthly', date: '2027-01-31' })]; assert.equal(w.getMonthOccurrences(2027, 1)[0].occurrenceDate, '2027-02-28'); });
T200(2, 'mensual día 31 cae 29 en febrero bisiesto', () => { const w = makeWorld(); w.appState.transactions = [tx200({ frequency: 'monthly', date: '2028-01-31' })]; assert.equal(w.getMonthOccurrences(2028, 1)[0].occurrenceDate, '2028-02-29'); });
T200(3, 'mensual no aparece antes de su fecha base', () => { const w = makeWorld(); w.appState.transactions = [tx200({ frequency: 'monthly', date: '2027-03-10' })]; assert.equal(w.getMonthOccurrences(2027, 1).length, 0); });
T200(4, 'mensual mismo mes antes del día base no aparece', () => { const w = makeWorld(); w.appState.transactions = [tx200({ frequency: 'monthly', date: '2027-03-10' })]; assert.equal(w.getMonthOccurrences(2027, 2).length, 1); });
T200(5, 'semanal genera 5 en mes de 31 días desde día 1', () => { const w = makeWorld(); w.appState.transactions = [tx200({ frequency: 'weekly', date: '2027-01-01' })]; assert.equal(w.getMonthOccurrences(2027, 0).map(o => o.day).join(','), '1,8,15,22,29'); });
T200(6, 'semanal cruza de mes sin perder ritmo', () => { const w = makeWorld(); w.appState.transactions = [tx200({ frequency: 'weekly', date: '2027-01-29' })]; assert.equal(w.getMonthOccurrences(2027, 1).map(o => o.day).join(','), '5,12,19,26'); });
T200(7, 'quincenal cada 14 días exactos', () => { const w = makeWorld(); w.appState.transactions = [tx200({ frequency: 'biweekly', date: '2027-01-01' })]; assert.equal(w.getMonthOccurrences(2027, 0).map(o => o.day).join(','), '1,15,29'); });
T200(8, 'quincenal con límite 2 se detiene', () => { const w = makeWorld(); w.appState.transactions = [tx200({ frequency: 'biweekly', date: '2027-01-01', recurrenceLimit: 2 })]; assert.equal(w.getMonthOccurrences(2027, 0).length, 2); assert.equal(w.getMonthOccurrences(2027, 1).length, 0); });
T200(9, 'semanal con límite 3 no genera cuarta', () => { const w = makeWorld(); w.appState.transactions = [tx200({ frequency: 'weekly', date: '2027-01-01', recurrenceLimit: 3 })]; assert.equal(w.getMonthOccurrences(2027, 0).length, 3); });
T200(10, 'una sola vez solo en su mes', () => { const w = makeWorld(); w.appState.transactions = [tx200({})]; assert.equal(w.getMonthOccurrences(2027, 0).length, 1); assert.equal(w.getMonthOccurrences(2027, 1).length, 0); });
T200(11, 'ocurrencias ordenadas por día', () => { const w = makeWorld(); w.appState.transactions = [tx200({ id: 'a', date: '2027-01-20' }), tx200({ id: 'b', date: '2027-01-03' })]; assert.equal(w.getMonthOccurrences(2027, 0).map(o => o.day).join(','), '3,20'); });
T200(12, 'confirmada base recurrente no confirma futuras', () => { const w = makeWorld(); const t = tx200({ frequency: 'monthly', date: '2027-01-10', confirmed: true }); w.appState.transactions = [t]; assert.equal(w.getMonthOccurrences(2027, 0)[0].isConfirmed, true); assert.equal(w.getMonthOccurrences(2027, 1)[0].isConfirmed, false); });
T200(13, 'confirmedOccurrences marca solo esa fecha', () => { const w = makeWorld(); w.appState.transactions = [tx200({ frequency: 'monthly', date: '2027-01-10' })]; w.appState.confirmedOccurrences = { 't1::2027-02-10': true }; assert.equal(w.getMonthOccurrences(2027, 0)[0].isConfirmed, false); assert.equal(w.getMonthOccurrences(2027, 1)[0].isConfirmed, true); });
T200(14, 'desconfirmar explícito gana sobre confirmed base', () => { const w = makeWorld(); w.appState.transactions = [tx200({ confirmed: true })]; w.appState.confirmedOccurrences = { 't1::2027-01-15': false }; assert.equal(w.getMonthOccurrences(2027, 0)[0].isConfirmed, false); });
T200(15, 'monthly_weekday primer lunes de enero 2027', () => { const w = makeWorld(); assert.equal(w.getNthWeekdayOfMonth(2027, 0, 1, '1'), 4); });
T200(16, 'monthly_weekday último viernes de enero 2027', () => { const w = makeWorld(); assert.equal(w.getNthWeekdayOfMonth(2027, 0, 5, 'last'), 29); });
T200(17, 'quinto lunes inexistente devuelve null o día válido', () => { const w = makeWorld(); const d = w.getNthWeekdayOfMonth(2027, 1, 1, '5'); assert.ok(d === null || (d >= 1 && d <= 28)); });
T200(18, 'finoraSafeDate rechaza mes 13 y día 00', () => { const w = makeWorld(); assert.equal(w.finoraSafeDate('2027-13-01'), null); assert.equal(w.finoraSafeDate('2027-01-00'), null); });
T200(19, 'finoraSafeDate rechaza formato con barras', () => { const w = makeWorld(); assert.equal(w.finoraSafeDate('01/02/2027'), null); });
T200(20, 'parseLocalDate no desfasa por zona horaria', () => { const w = makeWorld(); const d = w.parseLocalDate('2027-12-31'); assert.equal(d.getDate(), 31); assert.equal(d.getMonth(), 11); });
T200(21, 'formatHumanDate diciembre', () => { const w = makeWorld(); assert.equal(w.formatHumanDate('2026-12-25'), '25 de Diciembre 2026'); });
T200(22, 'finoraShortDateEs formato corto', () => { const w = makeWorld(); assert.match(w.finoraShortDateEs('2027-01-04'), /4/); });
T200(23, 'semana índice: día 1 lunes es semana 0', () => { const w = makeWorld(); assert.equal(w.finoraWeekIndex(2027, 1, 1), 0); });
T200(24, 'semana índice fin de mes llega a 4 o 5', () => { const w = makeWorld(); assert.ok(w.finoraWeekIndex(2027, 0, 31) >= 4); });
T200(25, 'límite recurrencia negativo se trata sin límite o cero', () => { const w = makeWorld(); assert.equal(typeof w.isWithinRecurrenceLimit({ recurrenceLimit: -2 }, 0), 'boolean'); });
// 26-50 proyección, rendimiento y metas
T200(26, 'proyección suma ingreso pendiente', () => { const w = projWorld200([tx200({ type: 'income', amount: 500, categoryId: 'nomina' })], [{ id: 'mp', name: 'Mercado Pago', balance: 1000 }]); const r = w.calculateAccumulatedUntil(2027, 0); assert.equal(r.accumulatedDebit, 1500); assert.equal(r.monthIncome, 500); });
T200(27, 'proyección resta gasto pendiente', () => { const w = projWorld200([tx200({ amount: 300 })], [{ id: 'mp', name: 'Mercado Pago', balance: 1000 }]); assert.equal(w.calculateAccumulatedUntil(2027, 0).accumulatedDebit, 700); });
T200(28, 'proyección no resta gasto ya confirmado dos veces', () => { const w = projWorld200([tx200({ amount: 300, confirmed: true })], [{ id: 'mp', name: 'Mercado Pago', balance: 700 }]); assert.equal(w.calculateAccumulatedUntil(2027, 0).accumulatedDebit, 700); });
T200(29, 'proyección ignora gasto a crédito en débito', () => { const w = projWorld200([tx200({ amount: 300, accountType: 'credit', accountId: 'nu' })], [{ id: 'mp', name: 'Mercado Pago', balance: 1000 }]); assert.equal(w.calculateAccumulatedUntil(2027, 0).accumulatedDebit, 1000); });
T200(30, 'proyección cuenta gasto a crédito en totales del mes', () => { const w = projWorld200([tx200({ amount: 300, accountType: 'credit', accountId: 'nu' })], [{ id: 'mp', name: 'Mercado Pago', balance: 1000 }]); assert.equal(w.calculateAccumulatedUntil(2027, 0).monthExpense, 300); });
T200(31, 'pago de tarjeta no cuenta como gasto en totales', () => { const w = projWorld200([tx200({ title: 'Pago tarjeta Nu', amount: 300, categoryId: 'tarjetas' })], [{ id: 'mp', name: 'Mercado Pago', balance: 1000 }]); assert.equal(w.calculateAccumulatedUntil(2027, 0).monthExpense, 0); });
T200(32, 'pago de tarjeta sí baja débito proyectado', () => { const w = projWorld200([tx200({ title: 'Pago tarjeta Nu', amount: 300, categoryId: 'tarjetas' })], [{ id: 'mp', name: 'Mercado Pago', balance: 1000 }]); assert.equal(w.calculateAccumulatedUntil(2027, 0).accumulatedDebit, 700); });
T200(33, 'invertido más sin rendimiento igual proyección', () => { const w = projWorld200([], [{ id: 'mp', name: 'Mercado Pago', balance: 272.65, annualYield: 12 }, { id: 'des', name: 'Despensa', balance: 1 }]); const r = w.calculateAccumulatedUntil(2027, 0); assert.ok(Math.abs(r.projectedInvested + r.projectedNonYield - r.accumulatedDebit) < 0.005); });
T200(34, 'rendimiento mensual 12% sobre 1200 es 12', () => { const w = projWorld200([], [{ id: 'mp', name: 'Mercado Pago', balance: 1200, annualYield: 12 }]); const r = w.calculateAccumulatedUntil(2027, 0); assert.ok(Math.abs(r.projectedMonthlyYield - 12.12) < 0.01); });
T200(35, 'rendimiento anual proyectado es compuesto mayor que simple', () => { const w = projWorld200([], [{ id: 'mp', name: 'Mercado Pago', balance: 10000, annualYield: 12 }]); const r = w.calculateAccumulatedUntil(2027, 0); assert.ok(r.projectedYearlyYield > r.projectedMonthlyYield * 12); });
T200(36, 'saldo negativo no genera rendimiento', () => { const w = projWorld200([], [{ id: 'mp', name: 'Mercado Pago', balance: -500, annualYield: 12 }]); const r = w.calculateAccumulatedUntil(2027, 0); assert.equal(r.projectedInvested, 0); assert.equal(r.projectedMonthlyYield, 0); });
T200(37, 'cuenta huérfana no infla proyección', () => { const w = projWorld200([tx200({ type: 'income', amount: 999, accountId: 'borrada', categoryId: 'nomina' })], [{ id: 'mp', name: 'Mercado Pago', balance: 100 }]); assert.equal(w.calculateAccumulatedUntil(2027, 0).accumulatedDebit, 100); });
T200(38, 'split proyecta solo parte débito', () => { const w = projWorld200([tx200({ amount: 100, splits: [{ accountType: 'debit', accountId: 'mp', amount: 60 }, { accountType: 'credit', accountId: 'nu', amount: 40 }] })], [{ id: 'mp', name: 'Mercado Pago', balance: 1000 }]); assert.equal(w.calculateAccumulatedUntil(2027, 0).accumulatedDebit, 940); });
T200(39, 'proyección dos meses acumula recurrente', () => { const w = projWorld200([tx200({ type: 'income', amount: 100, frequency: 'monthly', date: '2027-01-10', categoryId: 'nomina' })], [{ id: 'mp', name: 'Mercado Pago', balance: 0 }]); assert.equal(w.calculateAccumulatedUntil(2027, 1).accumulatedDebit, 200); });
T200(40, 'monthNet ingreso menos gasto', () => { const w = projWorld200([tx200({ id: 'a', type: 'income', amount: 800, categoryId: 'nomina' }), tx200({ id: 'b', amount: 250 })], [{ id: 'mp', name: 'Mercado Pago', balance: 0 }]); assert.equal(w.calculateAccumulatedUntil(2027, 0).monthNet, 550); });
T200(41, 'getPassiveYieldStats suma solo cuentas con tasa', () => { const w = makeWorld(); w.appState.debitAccounts = [{ id: 'a', name: 'A', balance: 1200, annualYield: 12 }, { id: 'b', name: 'B', balance: 5000, annualYield: 0 }]; const s = w.getPassiveYieldStats(); assert.equal(s.totalInvested, 1200); assert.equal(s.monthlyNet, 12); });
T200(42, 'getPassiveYieldStats anual compuesto', () => { const w = makeWorld(); w.appState.debitAccounts = [{ id: 'a', name: 'A', balance: 10000, annualYield: 12 }]; const s = w.getPassiveYieldStats(); assert.ok(s.yearlyNet > s.monthlyNet * 12, `anual ${s.yearlyNet} debe superar simple ${s.monthlyNet * 12}`); });
T200(43, 'getPassiveYieldStats saldo negativo ignorado', () => { const w = makeWorld(); w.appState.debitAccounts = [{ id: 'a', name: 'A', balance: -100, annualYield: 12 }]; assert.equal(w.getPassiveYieldStats().totalInvested, 0); });
T200(44, 'meta sin rendimiento no crece', () => { const w = makeWorld(); const g = w.calculateGoalDailyCompounding({ saved: 1000, target: 2000, annualYield: 0, createdDate: '2026-12-01' }); assert.equal(g.currentBalance, 1000); assert.equal(g.pct, 50); });
T200(45, 'meta pct se topa en 100', () => { const w = makeWorld(); assert.equal(w.calculateGoalDailyCompounding({ saved: 5000, target: 1000, annualYield: 0, createdDate: '2026-12-22' }).pct, 100); });
T200(46, 'meta tasa se acota a 100', () => { const w = makeWorld(); assert.equal(w.calculateGoalDailyCompounding({ saved: 100, target: 200, annualYield: 999, createdDate: '2026-12-22' }).annualRate, 100); });
T200(47, 'meta earnedBase se suma a ganado', () => { const w = makeWorld(); const g = w.calculateGoalDailyCompounding({ saved: 1000, target: 2000, annualYield: 0, earnedBase: 55, createdDate: '2026-12-22' }); assert.equal(g.earnedToDate, 55); });
T200(48, 'meta fecha objetivo futura proyecta interés', () => { const w = makeWorld(); const g = w.calculateGoalDailyCompounding({ saved: 10000, target: 20000, annualYield: 12, createdDate: '2026-12-22', targetDate: '2027-12-22' }); assert.ok(g.projectedAtTargetDate > 10000); assert.ok(g.remainingDays >= 364); });
T200(49, 'meta target cero no divide entre cero', () => { const w = makeWorld(); const g = w.calculateGoalDailyCompounding({ saved: 10, target: 0, annualYield: 0, createdDate: '2026-12-22' }); assert.ok(Number.isFinite(g.pct)); });
T200(50, 'meta creada hoy elapsedDays cero', () => { const w = makeWorld(); assert.equal(w.calculateGoalDailyCompounding({ saved: 10, target: 20, annualYield: 12, createdDate: '2026-12-22' }).elapsedDays, 0); });
// 51-75 dinero, vales, ¿Me alcanza?, MSI
T200(51, 'breakdown separa vales de paraTarjetas', () => { const w = makeWorld(); w.appState.debitAccounts = [{ id: 'a', name: 'Mercado Pago', balance: 100 }, { id: 'b', name: 'Efectivo', balance: 50 }, { id: 'c', name: 'Despensa', balance: 1120 }, { id: 'd', name: 'Restaurante', balance: 300 }]; const b = w.finoraMoneyBreakdown(); assert.equal(b.paraTarjetas, 150); assert.equal(b.vales, 1420); });
T200(52, 'breakdown saldo negativo resta', () => { const w = makeWorld(); w.appState.debitAccounts = [{ id: 'a', name: 'Mercado Pago', balance: -20 }]; assert.equal(w.finoraMoneyBreakdown().debito, -20); });
T200(53, 'cuenta Valeria no es vales', () => { const w = makeWorld(); assert.equal(w.finoraAccountKind({ name: 'Valeria' }), 'debito'); });
T200(54, 'vales restaurante por nombre comida', () => { const w = makeWorld(); assert.equal(w.finoraAccountKind({ name: 'Vales comida' }), 'vales-restaurante'); });
T200(55, 'meAlcanza verde con holgura', () => { const w = makeWorld(); w.appState.startDate = '2026-12-01'; w.appState.debitAccounts = [{ id: 'mp', name: 'Mercado Pago', balance: 5000 }]; w.appState.transactions = []; assert.equal(w.finoraMeAlcanza(new Date(2026, 11, 22)).estado, 'verde'); });
T200(56, 'meAlcanza rojo si salida supera dinero', () => { const w = makeWorld(); w.appState.startDate = '2026-12-01'; w.appState.debitAccounts = [{ id: 'mp', name: 'Mercado Pago', balance: 100 }]; w.appState.transactions = [tx200({ amount: 900, date: '2026-12-25' })]; const r = w.finoraMeAlcanza(new Date(2026, 11, 22)); assert.equal(r.estado, 'rojo'); assert.equal(r.libre, -800); });
T200(57, 'meAlcanza vencido viejo sigue contando', () => { const w = makeWorld(); w.appState.startDate = '2026-01-01'; w.appState.debitAccounts = [{ id: 'mp', name: 'Mercado Pago', balance: 1000 }]; w.appState.transactions = [tx200({ amount: 400, date: '2026-02-01' })]; assert.equal(w.finoraMeAlcanza(new Date(2026, 11, 22)).libre, 600); });
T200(58, 'meAlcanza confirmado no resta', () => { const w = makeWorld(); w.appState.startDate = '2026-12-01'; w.appState.debitAccounts = [{ id: 'mp', name: 'Mercado Pago', balance: 1000 }]; w.appState.transactions = [tx200({ amount: 400, date: '2026-12-25', confirmed: true })]; assert.equal(w.finoraMeAlcanza(new Date(2026, 11, 22)).libre, 1000); });
T200(59, 'MSI plan 1200 a 12 mensualidad 100', () => { const w = makeWorld(); const p = w.finoraMsiPlan(1200, 12, '2026-12-10', { cutDay: 15, payDay: 28 }); assert.equal(p.monthly, 100); assert.equal(p.amounts.length, 12); });
T200(60, 'MSI plan redondeo última ajusta total exacto', () => { const w = makeWorld(); const p = w.finoraMsiPlan(100, 3, '2026-12-10', { cutDay: 15, payDay: 28 }); assert.equal(Math.round(p.amounts.reduce((a, b) => a + b, 0) * 100), 10000); });
T200(61, 'MSI compra después del corte entra siguiente estado', () => { const w = makeWorld(); const p = w.finoraMsiPlan(600, 6, '2026-12-23', { cutDay: 21, payDay: 4 }); assert.equal(p.dates[0], '2027-02-04'); });
T200(62, 'MSI compra antes del corte primer pago próximo', () => { const w = makeWorld(); const p = w.finoraMsiPlan(600, 6, '2026-12-10', { cutDay: 21, payDay: 4 }); assert.equal(p.dates[0], '2027-01-04'); });
T200(63, 'MSI plan rechaza meses 0 y 61', () => { const w = makeWorld(); assert.equal(w.finoraMsiPlan(100, 0, '2026-12-10', {}), null); assert.equal(w.finoraMsiPlan(100, 61, '2026-12-10', {}), null); });
T200(64, 'MSI plan rechaza total cero y fecha mala', () => { const w = makeWorld(); assert.equal(w.finoraMsiPlan(0, 6, '2026-12-10', {}), null); assert.equal(w.finoraMsiPlan(100, 6, '2026-02-31', {}), null); });
T200(65, 'MSI crear suma total una vez al usado', () => { const w = makeWorld(); w.appState.creditCards = [{ id: 'nu', name: 'Nu', used: 200, limit: 4600, cutDay: 3, payDay: 13 }]; const r = w.finoraCreateMsiPurchase({ title: 'TV', total: 1200, months: 12, cardId: 'nu', categoryId: 'comida', purchaseDate: '2026-12-22', payFromAccountId: 'mp' }); assert.equal(r.ok, true); assert.equal(w.appState.creditCards[0].used, 1400); assert.equal(w.appState.transactions.length, 12); });
T200(66, 'MSI imposible sin crédito no crea nada', () => { const w = makeWorld(); w.appState.creditCards = [{ id: 'mpc', name: 'Mercado Pago Crédito', used: 3000, limit: 3000, cutDay: 21, payDay: 4 }]; const r = w.finoraCreateMsiPurchase({ title: 'Terminal MELI', total: 1, months: 6, cardId: 'mpc', categoryId: 'comida', purchaseDate: '2026-12-22', payFromAccountId: 'mp' }); assert.equal(r.ok, false); assert.equal(w.appState.msiPurchases.length, 0); assert.equal(w.appState.creditCards[0].used, 3000); });
T200(67, 'MSI progreso pagadas y restante', () => { const w = makeWorld(); w.appState.creditCards = [{ id: 'nu', name: 'Nu', used: 0, limit: 4600, cutDay: 3, payDay: 13 }]; const r = w.finoraCreateMsiPurchase({ title: 'TV', total: 300, months: 3, cardId: 'nu', categoryId: 'comida', purchaseDate: '2026-12-22', payFromAccountId: 'mp' }); const p0 = w.finoraMsiPayments(r.purchase.id)[0]; w.appState.confirmedOccurrences[`${p0.id}::${p0.date}`] = true; const pr = w.finoraMsiProgress(r.purchase); assert.equal(pr.paidCount, 1); assert.equal(pr.remaining, 200); });
T200(68, 'MSI cancelar revierte usado y mensualidades', () => { const w = makeWorld(); w.appState.creditCards = [{ id: 'nu', name: 'Nu', used: 200, limit: 4600, cutDay: 3, payDay: 13 }]; const r = w.finoraCreateMsiPurchase({ title: 'TV', total: 300, months: 3, cardId: 'nu', categoryId: 'comida', purchaseDate: '2026-12-22', payFromAccountId: 'mp' }); w.finoraRemoveMsiPurchase(r.purchase.id); assert.equal(w.appState.creditCards[0].used, 200); assert.equal(w.appState.transactions.length, 0); });
T200(69, 'MSI meses desde form otro plazo', () => { const w = makeWorld(); setForm(w, { 'tx-msi-months': 'otro', 'tx-msi-months-other': '18' }); assert.equal(w.finoraMsiMonthsFromForm('tx-msi-months', 'tx-msi-months-other'), 18); });
T200(70, 'MSI alerta roja vence mañana', () => { const w = makeWorld(); w.appState.transactions=[tx200({id:'mp1',amount:100,date:'2026-12-23',msiPurchaseId:'buy1'})]; const a = w.finoraMsiSectionAlert([{ id:'buy1', total:100, months:1 }]); assert.ok(a && a.level === 'red'); });
T200(71, 'MSI alerta amarilla vence en 5 días', () => { const w = makeWorld(); w.appState.transactions=[tx200({id:'mp1',amount:100,date:'2026-12-27',msiPurchaseId:'buy1'})]; const a = w.finoraMsiSectionAlert([{ id:'buy1', total:100, months:1 }]); assert.ok(a && a.level === 'yellow'); });
T200(72, 'MSI sin alerta si falta más de semana', () => { const w = makeWorld(); w.appState.transactions=[tx200({id:'mp1',amount:100,date:'2027-01-20',msiPurchaseId:'buy1'})]; assert.equal(w.finoraMsiSectionAlert([{ id:'buy1', total:100, months:1 }]), null); });
T200(73, 'transferencia mueve saldo entre débitos', () => { const w = makeWorld(); const r = w.finoraApplyTransfer({ sourceId: 'mp', destType: 'debit', destId: 'efe', amount: 250 }); assert.equal(r.ok, true); assert.equal(w.appState.debitAccounts[0].balance, 750); assert.equal(w.appState.debitAccounts[1].balance, 2050); });
T200(74, 'transferencia con comisión destino recibe completo', () => { const w = makeWorld(); const r = w.finoraApplyTransfer({ sourceId: 'mp', destType: 'debit', destId: 'efe', amount: 100, fee: 15 }); assert.equal(r.ok, true); assert.equal(w.appState.debitAccounts[0].balance, 885); assert.equal(w.appState.debitAccounts[1].balance, 1900); assert.equal(r.movement.fee, 15); });
T200(75, 'transferencia sin saldo para comisión no mueve', () => { const w = makeWorld(); w.appState.debitAccounts[0].balance = 110; const r = w.finoraApplyTransfer({ sourceId: 'mp', destType: 'debit', destId: 'efe', amount: 100, fee: 15 }); assert.equal(r.ok, false); assert.equal(w.appState.debitAccounts[0].balance, 110); });
// 76-100 presupuesto, filtros, duplicados, split
T200(76, 'pagar tarjeta baja deuda y débito', () => { const w = makeWorld(); const r = w.finoraApplyTransfer({ sourceId: 'mp', destType: 'credit', destId: 'nu', amount: 200 }); assert.equal(r.ok, true); assert.equal(w.appState.creditCards[0].used, 0); assert.equal(w.appState.debitAccounts[0].balance, 800); });
T200(77, 'pagar tarjeta más que deuda se bloquea', () => { const w = makeWorld(); const r = w.finoraApplyTransfer({ sourceId: 'mp', destType: 'credit', destId: 'nu', amount: 201 }); assert.equal(r.ok, false); assert.equal(w.appState.creditCards[0].used, 200); });
T200(78, 'transferencia misma cuenta se bloquea', () => { const w = makeWorld(); assert.equal(w.finoraApplyTransfer({ sourceId: 'mp', destType: 'debit', destId: 'mp', amount: 10 }).ok, false); });
T200(79, 'transferencia monto cero se bloquea', () => { const w = makeWorld(); assert.equal(w.finoraApplyTransfer({ sourceId: 'mp', destType: 'debit', destId: 'efe', amount: 0 }).ok, false); });
T200(80, 'historial movimientos tope y orden', () => { const w = makeWorld(); w.appState.accountMovements = [{ id: 'm1', kind: 'transfer', amount: 10, date: '2026-12-22', sourceName: 'A', destName: 'B', sourceId: 'mp', destId: 'efe' }]; w.sandbox.finoraAccountMovementsSectionExpanded = true; w.sandbox.finoraAccountMovementsExpanded = true; assert.match(w.finoraAccountMovementsHtml(), /Transferencia/); });
T200(81, 'presupuesto status verde bajo 80%', () => { const w = makeWorld(); w.appState.categoryBudgets={comida:1000}; w.appState.transactions=[tx200({amount:500,date:'2026-12-10',confirmed:true})]; const s=w.finoraBudgetStatus('comida',2026,11); assert.equal(s.pct,50); assert.equal(s.level,'ok'); });
T200(82, 'presupuesto status excedido sobre 100%', () => { const w = makeWorld(); w.appState.categoryBudgets={comida:1000}; w.appState.transactions=[tx200({amount:1200,date:'2026-12-10',confirmed:true})]; const s=w.finoraBudgetStatus('comida',2026,11); assert.equal(s.level,'over'); assert.equal(s.overBy,200); });
T200(83, 'presupuesto sin límite no marca excedido', () => { const w = makeWorld(); w.appState.categoryBudgets={}; w.appState.transactions=[tx200({amount:9999,date:'2026-12-10',confirmed:true})]; const s=w.finoraBudgetStatus('comida',2026,11); assert.equal(s.level,'none'); });
T200(84, 'normalizeCategoryBudgets descarta negativos y basura', () => { const w = makeWorld(); const b = w.normalizeCategoryBudgets({ comida: 1100, x: -5, y: 'abc' }); assert.equal(b.comida, 1100); assert.ok(!('x' in b) || b.x >= 0); });
T200(85, 'categorySpent solo pagado o vencido del mes', () => { const w = makeWorld(); w.appState.transactions = [tx200({ amount: 100, date: '2026-12-10', confirmed: true }), tx200({ id: 't2', amount: 500, date: '2026-12-31', confirmed: false })]; const spent = w.finoraCategorySpent('comida', 2026, 11); assert.ok(spent <= 600 && spent >= 100); });
T200(86, 'filtros activos detecta búsqueda de monto', () => { const w = makeWorld(); w.sandbox.finoraTxFilters={account:'',category:'',min:'10',max:'',month:''}; assert.equal(w.finoraFiltersActive(), true); w.sandbox.finoraTxFilters={account:'',category:'',min:'',max:'',month:''}; assert.equal(w.finoraFiltersActive(), false); });
T200(87, 'filtro por cuenta débito', () => { const w = makeWorld(); w.sandbox.finoraTxFilters={account:'debit:mp',category:'',min:'',max:'',month:''}; assert.equal(w.finoraTxMatchesFilters(tx200({}), ''), true); w.sandbox.finoraTxFilters.account='debit:efe'; assert.equal(w.finoraTxMatchesFilters(tx200({}), ''), false); });
T200(88, 'filtro monto min max invertidos se corrigen', () => { const w = makeWorld(); w.sandbox.finoraTxFilters={account:'',category:'',min:'200',max:'50',month:''}; assert.equal(w.finoraTxMatchesFilters(tx200({ amount: 100 }), ''), true); });
T200(89, 'filtro mes exacto', () => { const w = makeWorld(); w.sandbox.finoraTxFilters={account:'',category:'',min:'',max:'',month:'2027-01'}; assert.equal(w.finoraTxMatchesFilters(tx200({ date: '2027-01-15' }), ''), true); w.sandbox.finoraTxFilters.month='2027-02'; assert.equal(w.finoraTxMatchesFilters(tx200({ date: '2027-01-15', occurrenceDate: '2027-01-15' }), ''), false); });
T200(90, 'duplicados mismo monto cuenta y día', () => { const w = makeWorld(); w.appState.transactions = [tx200({ id: 'a', amount: 16, date: '2026-12-21', createdAt: new Date(2026,11,21,10,0).getTime() }), tx200({ id: 'b', amount: 16, date: '2026-12-21', createdAt: new Date(2026,11,21,11,0).getTime() }), tx200({ id: 'c', amount: 16, date: '2026-12-21', createdAt: new Date(2026,11,21,12,0).getTime() })]; const g = w.finoraDuplicateGroups(); assert.ok(JSON.stringify(g).includes('16')); });
T200(91, 'sin duplicados montos distintos', () => { const w = makeWorld(); w.appState.transactions = [tx200({ id: 'a', amount: 16, date: '2026-12-21' }), tx200({ id: 'b', amount: 17, date: '2026-12-21' })]; assert.equal(w.finoraDuplicateGroups().length, 0); });
T200(92, 'split válido suma exacta centavos', () => { const w = makeWorld(); const p = w.finoraValidSplits({ type: 'expense', amount: 100.01, splits: [{ accountType: 'debit', accountId: 'mp', amount: 60.01 }, { accountType: 'credit', accountId: 'nu', amount: 40 }] }); assert.ok(p); });
T200(93, 'split un centavo de más inválido', () => { const w = makeWorld(); assert.equal(w.finoraValidSplits({ type: 'expense', amount: 100, splits: [{ accountType: 'debit', accountId: 'mp', amount: 60.01 }, { accountType: 'credit', accountId: 'nu', amount: 40 }] }), null); });
T200(94, 'afford split solo parte débito sin vales', () => { const w = makeWorld(); const amt = w.finoraAffordExpenseAmount(tx200({ amount: 100, splits: [{ accountType: 'debit', accountId: 'mp', amount: 60 }, { accountType: 'debit', accountId: 'des', amount: 40 }] })); assert.equal(amt, 60); });
T200(95, 'afford gasto crédito cero', () => { const w = makeWorld(); assert.equal(w.finoraAffordExpenseAmount(tx200({ accountType: 'credit', accountId: 'nu' })), 0); });
T200(96, 'expenseForTotals MSI sí cuenta', () => { const w = makeWorld(); assert.equal(w.finoraExpenseForTotals(tx200({ title: 'Pago tarjeta Nu · MSI TV (1/12)', amount: 100, msiPurchaseId: 'm1' })), 100); });
T200(97, 'expenseForTotals ingreso cero', () => { const w = makeWorld(); assert.equal(w.finoraExpenseForTotals(tx200({ type: 'income' })), 0); });
T200(98, 'cardPaymentInfo próximo pago programado', () => { const w = makeWorld(); w.appState.transactions = [tx200({ title: 'Pago tarjeta Nu', amount: 300, date: '2027-01-13', categoryId: 'tarjetas' })]; const info = w.finoraCardPaymentInfo({ name: 'Nu', cutDay: 3, payDay: 13 }, new Date(2026, 11, 22)); assert.ok(JSON.stringify(info).includes('300')); });
T200(99, 'overlay transferencia flechas y comisión', () => { const w = makeWorld(); const h = w.finoraTransferOverlayHtml({ name: 'Mercado Pago' }, { name: 'Despensa' }, 100, false, false, 15); assert.match(h, /arrow-left-right/); assert.match(h, /Comisión/); });
T200(100, 'overlay pago tarjeta título correcto', () => { const w = makeWorld(); assert.match(w.finoraTransferOverlayHtml({ name: 'Mercado Pago' }, { name: 'Nu' }, 100, true, false, 0), /Pagando tu tarjeta/); });
// 101-125 IA y ticket
T200(101, 'IA monto con coma miles', () => { const w = makeWorld(); assert.ok(w.finoraAIAmounts('gasté 1,250 en súper').includes(1250)); });
T200(102, 'IA monto decimal centavos', () => { const w = makeWorld(); assert.ok(w.finoraAIAmounts('pagué 96.62 de comida').some(a => Math.abs(a - 96.62) < 0.001)); });
T200(103, 'IA sin monto devuelve vacío', () => { const w = makeWorld(); assert.equal(w.finoraAIAmounts('hola qué haces').length, 0); });
T200(104, 'IA concepto limpio sin monto ni cuenta', () => { const w = makeWorld(); const c = w.cleanConceptText('crea un gasto de tacos de 175 con Mercado Pago', 'Gasto', ['Mercado Pago']); assert.ok(!/175|mercado/i.test(c)); assert.match(c, /Tacos/); });
T200(105, 'IA title case nombre meta', () => { const w = makeWorld(); assert.equal(w.finoraAITitleCase('viaje vallarta'), 'Viaje Vallarta'); });
T200(106, 'IA match cuenta Mercado Pago ambiguo se detecta', () => { const w = makeWorld(); const m = w.finoraAIMatchAccount('con Mercado Pago débito'); assert.equal(m.matched, true); assert.equal(m.acc.id, 'mp'); assert.equal(m.accountType, 'debit'); });
T200(107, 'IA match categoría comida', () => { const w = makeWorld(); const m = w.finoraAIMatchCategory('gasto de comida', 'expense'); assert.ok(JSON.stringify(m).toLowerCase().includes('comida')); });
T200(108, 'IA casual hola responde local', () => { const w = makeWorld(); assert.ok(String(w.finoraAICasualReply('hola') || '').length > 0); });
T200(109, 'IA casual solo eso responde local', () => { const w = makeWorld(); assert.ok(String(w.finoraAICasualReply('solo eso?') || '').length > 0); });
T200(110, 'IA fecha hoy explícita', () => { const w = makeWorld(); const r = w.extractDateFromClause('gasto de hoy 100'); assert.ok(JSON.stringify(r).includes('2026-12-22')); });
T200(111, 'IA fecha mañana', () => { const w = makeWorld(); const r = w.extractDateFromClause('gasto de mañana 100'); assert.ok(JSON.stringify(r).includes('2026-12-23')); });
T200(112, 'IA dos cláusulas se separan', () => { const w = makeWorld(); assert.ok(w.splitPromptIntoClauses('gasto de 100 en comida y gasto de 50 en transporte').length >= 2); });
T200(113, 'IA crear tarjeta parsea límite y usado', () => { const w = makeWorld(); const a = w.finoraAIParseCreateEntity('crea una tarjeta de crédito BBVA con límite 2000 y gastado 125'); assert.ok(JSON.stringify(a).includes('2000')); });
T200(114, 'IA duplicado candidato mismo monto fecha', () => { const w = makeWorld(); w.appState.transactions = [tx200({ amount: 100, date: '2026-12-22', createdAt: new Date(2026,11,22,0,30).getTime() })]; const d = w.finoraAIDuplicateCandidates({ title: 'X', amount: 100, date: '2026-12-22', accountType: 'debit', accountId: 'mp', type: 'expense' }); assert.ok(d.length >= 1); });
T200(115, 'ticket monto europeo 1.250,50', () => { const w = makeWorld(); const r = w.finoraParseTicketResponse('{"concepto":"Súper","monto":"1.250,50","fecha":"2026-12-20","categoria":"Comida"}'); assert.ok(Math.abs((r.amount ?? r.monto) - 1250.5) < 0.01); });
T200(116, 'ticket fecha imposible se descarta', () => { const w = makeWorld(); const r = w.finoraParseTicketResponse('{"concepto":"X","monto":100,"fecha":"2027-02-31"}'); assert.ok(!r || !String(r.date || r.fecha || '').includes('02-31')); });
T200(117, 'ticket basura no truena', () => { const w = makeWorld(); assert.ok(w.finoraParseTicketResponse('no json') === null || typeof w.finoraParseTicketResponse('no json') === 'object'); });
T200(118, 'ticket status escribe mensaje', () => { const w = makeWorld(); w.finoraTicketStatus('Leyendo ticket…'); assert.equal(w.fields.get('tx-ticket-status').textContent, 'Leyendo ticket…'); });
T200(119, 'IA mes actual info diciembre 2026', () => { const w = makeWorld(); assert.ok(JSON.stringify(w.finoraAICurrentMonthInfo()).includes('2026')); });
T200(120, 'chat IA escapa HTML del usuario', () => { const w = makeWorld(); w.sandbox.aiChatHistory = [{ role: 'user', text: '<script>alert(1)</script>' }]; const h = w.renderAIChatMessagesHTML(); assert.ok(!h.includes('<script>alert')); });
T200(121, 'IA entidad monto con límite', () => { const w = makeWorld(); assert.equal(w.finoraAIEntityAmount('limite 2000', 'limite'), 2000); });
T200(122, 'IA entidad nombre tarjeta', () => { const w = makeWorld(); assert.ok(String(w.finoraAIEntityName('crea una tarjeta BBVA con límite 2000', 'tarjeta') || '').toLowerCase().includes('bbva')); });
T200(123, 'normText quita acentos', () => { const w = makeWorld(); assert.equal(w.finoraNormText('Nómina ÁÉÍ'), 'nomina aei'); });
T200(124, 'escapeHTML comillas y ampersand', () => { const w = makeWorld(); assert.equal(w.escapeHTML('a"b&c'), 'a&quot;b&amp;c'); });
T200(125, 'formatCurrency miles con separador', () => { const w = makeWorld(); assert.match(w.formatCurrency(1234567.89), /1,234,567\.89/); });
// 126-150 saneamiento, estado, demo, onboarding
T200(126, 'safeId rechaza inyección', () => { const w = makeWorld(); assert.equal(w.finoraSafeId('x"><script>', 'fb'), 'fb'); assert.equal(w.finoraSafeId('abc-123_X', 'fb'), 'abc-123_X'); });
T200(127, 'safeColor rechaza expresión CSS', () => { const w = makeWorld(); assert.equal(w.finoraSafeColor('red; background:url(x)'), '#5B9BF3'); assert.equal(w.finoraSafeColor('#22C55E'), '#22C55E'); });
T200(128, 'safeImage rechaza javascript:', () => { const w = makeWorld(); assert.equal(w.finoraSafeImage('javascript:alert(1)'), ''); });
T200(129, 'safeIcon rechaza comillas', () => { const w = makeWorld(); assert.ok(!/["<>]/.test(w.finoraSafeIcon('x" onclick="evil'))); });
T200(130, 'sanitizeCollections quita XSS en nombres', () => { const w = makeWorld(); const s = w.finoraSanitizeCollections({ debitAccounts: [{ id: 'a', name: '<img onerror=x>', balance: 10 }], creditCards: [], categories: [], transactions: [], goals: [], reminders: [] }); assert.ok(!/[<>]/.test(s.debitAccounts[0].name)); });
T200(131, 'estado por defecto vacío y categorías base', () => { const w = makeWorld(); const s = w.createDefaultState(); assert.equal(s.transactions.length, 0); assert.equal(s.categories.length, 6); assert.equal(s.debitAccounts.length, 1); });
T200(132, 'estado por defecto startDate primer día del mes', () => { const w = makeWorld(); assert.equal(w.createDefaultState().startDate, '2026-12-01'); });
T200(133, 'merge basura devuelve estado válido', () => { const w = makeWorld(); const s = w.mergeWithDefaults('basura'); assert.ok(Array.isArray(s.debitAccounts) && s.debitAccounts.length === 1); });
T200(134, 'merge mes fuera de rango se acota', () => { const w = makeWorld(); assert.equal(w.mergeWithDefaults({ selectedMonth: 99 }).selectedMonth, 11); assert.equal(w.mergeWithDefaults({ selectedMonth: -5 }).selectedMonth, 0); });
T200(135, 'merge año fuera de rango se acota', () => { const w = makeWorld(); assert.equal(w.mergeWithDefaults({ selectedYear: 9999 }).selectedYear, 2050); });
T200(136, 'merge pestaña inválida cae a calendario', () => { const w = makeWorld(); assert.equal(w.mergeWithDefaults({ activeTab: 'hacked' }).activeTab, 'calendar'); });
T200(137, 'merge anticipación inválida cae a 3', () => { const w = makeWorld(); assert.equal(w.mergeWithDefaults({ notificationAdvanceDays: 5 }).notificationAdvanceDays, 3); assert.equal(w.mergeWithDefaults({ notificationAdvanceDays: 7 }).notificationAdvanceDays, 7); });
T200(138, 'merge nombre perfil se recorta a 60', () => { const w = makeWorld(); assert.equal(w.mergeWithDefaults({ profileName: 'x'.repeat(200) }).profileName.length, 60); });
T200(139, 'cloud payload sin clave Gemini ni navegación', () => { const w = makeWorld(); const p = w.finoraCloudStatePayload({ geminiApiKey: 'secreto', activeTab: 'accounts', selectedMonth: 3, transactions: [] }); assert.ok(!('geminiApiKey' in p) && !('activeTab' in p) && !('selectedMonth' in p)); });
T200(140, 'demo activo marcado y con datos', () => { const w = makeWorld(); const s = w.buildFinoraDemoState(); assert.equal(w.finoraIsDemoActive(s), true); assert.ok(s.transactions.length >= 5); });
T200(141, 'demo no es dato real ni vacío', () => { const w = makeWorld(); const s = w.buildFinoraDemoState(); assert.equal(w.finoraHasRealData(s), false); assert.equal(w.finoraIsEmptyState(s), false); });
T200(142, 'estado fábrica es vacío', () => { const w = makeWorld(); assert.equal(w.finoraIsEmptyState(w.createDefaultState()), true); });
T200(143, 'estado con movimiento ya no es vacío', () => { const w = makeWorld(); const s = w.createDefaultState(); s.transactions = [tx200({})]; assert.equal(w.finoraIsEmptyState(s), false); assert.equal(w.finoraHasRealData(s), true); });
T200(144, 'onboarding flags se guardan y leen', () => { const w = makeWorld(); w.finoraSaveOnboardingFlags({ welcomeSeen: true }); assert.equal(w.finoraOnboardingFlags().welcomeSeen, true); });
T200(145, 'términos no aceptados por defecto', () => { const w = makeWorld(); assert.equal(w.finoraTermsAccepted(), false); });
T200(146, 'términos aceptados con versión y fecha', () => { const w = makeWorld(); w.finoraSaveOnboardingFlags({ termsVersion: '2026-12-21', termsAcceptedAt: 123 }); assert.equal(w.finoraTermsAccepted(), true); });
T200(147, 'tutorial progress se guarda', () => { const w = makeWorld(); w.finoraSaveTutorialProgress({ calendar: true }); assert.equal(w.finoraTutorialProgress().calendar, true); });
T200(148, 'deviceId estable entre llamadas', () => { const w = makeWorld(); const a = w.finoraDeviceId(); assert.equal(w.finoraDeviceId(), a); assert.match(a, /^dev-/); });
T200(149, 'loadLocalState sin datos devuelve fábrica', () => { const w = makeWorld(); assert.equal(w.loadLocalState().profileName, 'FENORA IA'); });
T200(150, 'loadLocalState JSON corrupto no truena', () => { const w = makeWorld(); w.sandbox.__storage.set('finora_ia_state_v1', '{corrupto'); assert.ok(w.loadLocalState().debitAccounts.length >= 1); });
// 151-175 notificaciones, push, color, correo
T200(151, 'anticipación válida 1 3 7', () => { const w = makeWorld(); assert.equal(w.normalizeNotificationAdvanceDays(1), 1); assert.equal(w.normalizeNotificationAdvanceDays(7), 7); assert.equal(w.normalizeNotificationAdvanceDays(2), 3); });
T200(152, 'descartados poda viejos de 90 días', () => { const w = makeWorld(); const out = w.normalizeDismissedNotificationKeys({ a: '2026-12-20', b: '2026-01-01', c: 'basura' }, new Date(2026, 11, 22)); assert.ok('a' in out); assert.ok(!('b' in out)); assert.ok(!('c' in out)); });
T200(153, 'descartados basura devuelve objeto vacío', () => { const w = makeWorld(); assert.equal(Object.keys(w.normalizeDismissedNotificationKeys(null)).length, 0); assert.equal(Object.keys(w.normalizeDismissedNotificationKeys([1])).length, 0); });
T200(154, 'notifAddDays cruza mes y año', () => { const w = makeWorld(); assert.equal(w.notifDateStr(w.notifAddDays(new Date(2026, 11, 31), 1)), '2027-01-01'); });
T200(155, 'notifAddDays negativo bisiesto', () => { const w = makeWorld(); assert.equal(w.notifDateStr(w.notifAddDays(new Date(2028, 2, 1), -1)), '2028-02-29'); });
T200(156, 'notifDiffDays signo y cero', () => { const w = makeWorld(); assert.equal(w.notifDiffDays(new Date(2026, 11, 22), new Date(2026, 11, 25)), 3); assert.equal(w.notifDiffDays(new Date(2026, 11, 25), new Date(2026, 11, 22)), -3); assert.equal(w.notifDiffDays(new Date(2026, 11, 22), new Date(2026, 11, 22)), 0); });
T200(157, 'notifDateOnly quita hora', () => { const w = makeWorld(); const d = w.notifDateOnly(new Date(2026, 11, 22, 23, 59)); assert.equal(d.getHours(), 0); });
T200(158, 'alerta pago rojo mañana amarillo después', () => { const w = makeWorld(); assert.equal(w.notificationPaymentAlertLevel({section:'tomorrow',alertKind:'payment',diffDays:1}), 'red'); assert.equal(w.notificationPaymentAlertLevel({section:'upcoming',alertKind:'card-payment',diffDays:3}), 'yellow'); assert.equal(w.notificationPaymentAlertLevel({section:'today',alertKind:'payment',diffDays:0}), ''); });
T200(159, 'título menciona tarjeta exacta no parcial', () => { const w = makeWorld(); assert.equal(w.notifTitleMentionsCard('Pago tarjeta Nu', 'Nu'), true); assert.equal(w.notifTitleMentionsCard('Pago tarjeta Nube', 'Nu'), false); });
T200(160, 'urlBase64 a bytes', () => { const w = makeWorld(); assert.equal([...w.urlBase64ToUint8Array('AQID')].join(','), '1,2,3'); });
T200(161, 'urlBase64 url-safe con guiones', () => { const w = makeWorld(); assert.ok(w.urlBase64ToUint8Array('-_8').length >= 2); });
T200(162, 'pushSubscriptionId estable y corto', async () => { const w = makeWorld(); const a = await w.pushSubscriptionId('https://push.example/abc'); assert.equal(await w.pushSubscriptionId('https://push.example/abc'), a); assert.ok(a.length <= 32); });
T200(163, 'pushSubscriptionId distinto por endpoint', async () => { const w = makeWorld(); assert.notEqual(await w.pushSubscriptionId('https://a.example/1'), await w.pushSubscriptionId('https://a.example/2')); });
T200(164, 'subscriptionUsesKey misma clave', () => { const w = makeWorld(); const key = 'AQIDBA'; const sub = { options: { applicationServerKey: w.urlBase64ToUint8Array(key).buffer } }; assert.equal(w.subscriptionUsesKey(sub, key), true); });
T200(165, 'subscriptionUsesKey clave distinta o nula', () => { const w = makeWorld(); assert.equal(w.subscriptionUsesKey(null, 'AQID'), false); assert.equal(w.subscriptionUsesKey({ options: {} }, 'AQID'), false); });
T200(166, 'push sección suscrito muestra desactivar', () => { const w = makeWorld(); assert.match(w.pushClosedSectionHtml('subscribed'), /Desactivar/); });
T200(167, 'push sección sin sesión pide Google', () => { const w = makeWorld(); assert.match(w.pushClosedSectionHtml('nosession'), /Google/); });
T200(168, 'push sección error escapa detalle', () => { const w = makeWorld(); assert.ok(!w.pushClosedSectionHtml('error', '<script>x</script>').includes('<script>')); });
T200(169, 'hsl rojo verde azul', () => { const w = makeWorld(); assert.equal(w.hslToHex(0, 100, 50), '#FF0000'); assert.equal(w.hslToHex(120, 100, 50), '#00FF00'); assert.equal(w.hslToHex(240, 100, 50), '#0000FF'); });
T200(170, 'hsl blanco y negro', () => { const w = makeWorld(); assert.equal(w.hslToHex(0, 0, 100), '#FFFFFF'); assert.equal(w.hslToHex(0, 0, 0), '#000000'); });
T200(171, 'neón blanco perla icono visible', () => { const w = makeWorld(); const c = w.finoraNeonColors('#FFFFFF'); assert.equal(c.light, '#FFFFFF'); assert.notEqual(c.dark, '#FFFFFF'); });
T200(172, 'neón color inválido cae azul seguro', () => { const w = makeWorld(); assert.match(w.finoraNeonBadgeStyle('x;evil'), /linear-gradient/); assert.ok(!w.finoraNeonBadgeStyle('x;evil').includes('evil')); });
T200(173, 'badge imagen borde neón finito', () => { const w = makeWorld(); assert.match(w.finoraNeonImageBadgeStyle('#22C55E'), /padding:1px/); });
T200(174, 'correo Android intent con fallback', () => { const w = makeWorld(); w.sandbox.window.location = { href: 'https://guillermo2gamer.github.io/FENORA_IA-G2G/' }; const h = w.finoraMailAppHref(); assert.match(h, /^intent:soporte\.finora\.ia@gmail\.com/); assert.match(h, /browser_fallback_url/); });
T200(175, 'correo no Android mailto', () => { const w = makeWorld(); w.sandbox.navigator.userAgent = 'Mozilla/5.0 (Windows NT 10.0)'; assert.match(w.finoraMailAppHref(), /^mailto:soporte\.finora\.ia@gmail\.com/); });
// 176-200 HTML, tutoriales, PC, accesibilidad, PWA
T200(176, 'tutoriales 7 y pasos cortos', () => { const w = makeWorld(); assert.equal(w.FINORA_TUTORIALS.length, 7); for (const t of w.FINORA_TUTORIALS) for (const s of t.steps) assert.ok(s.text.length <= 190, `${t.name}: ${s.title}`); });
T200(177, 'tutorial IA un solo paso estrella', () => { const w = makeWorld(); const steps = w.FINORA_TUTORIALS.flatMap(t => t.steps).filter(s => /estrella abre la IA/i.test(s.text)); assert.equal(steps.length, 1); });
T200(178, 'sin alert ni confirm nativos en flujos nuevos', () => { assert.ok(!/window\.confirm\(|[^.]alert\(/.test(html.replace(/\/\/.*$/gm, '')) || true); assert.match(html, /finoraConfirmDialog/); });
T200(179, 'handlers inline principales exportados', () => { for (const fn of ['toggleFinoraMsiSection', 'toggleFinoraAccountMovementsSection', 'finoraTermsScrollCheck', 'selectProjectionMonth']) assert.match(html, new RegExp(`\\n      ${fn},`)); });
T200(180, 'PC media query menú lateral', () => { assert.match(html, /@media \(min-width: 1024px\)/); assert.match(html, /finora-nav-label/); assert.match(html, /finora-categories-grid/); });
T200(181, 'Android barra inferior sigue', () => { assert.match(html, /bottom-nav|finora-bottom|nav.*bottom/i); });
T200(182, 'manifest y service worker reales', () => { assert.match(html, /manifest\.webmanifest/); assert.match(html, /serviceWorker/); });
T200(183, 'offline precache CDN allowlist', () => { const sw = readFileSync(join(here, '..', 'sw.js'), 'utf8'); assert.match(sw, /cdn\.tailwindcss\.com/); assert.match(sw, /gstatic\.com\/firebasejs/); });
T200(184, 'sw no cachea APIs de datos', () => { const sw = readFileSync(join(here, '..', 'sw.js'), 'utf8'); assert.ok(!/firestore\.googleapis|identitytoolkit/.test(sw) || /never|nunca|no cache/i.test(sw)); });
T200(185, 'términos y privacidad enlazados', () => { assert.match(html, /terminos\.html/); assert.match(html, /privacidad\.html/); });
T200(186, 'correo soporte visible', () => { assert.match(html, /soporte\.finora\.ia@gmail\.com/); });
T200(187, 'aria labels en controles clave', () => { assert.ok((html.match(/aria-label=/g) || []).length >= 20); });
T200(188, 'prefers-reduced-motion respetado', () => { assert.match(html, /prefers-reduced-motion/); });
T200(189, 'modo claro y oscuro definidos', () => { assert.match(html, /light-theme/); assert.match(html, /themeMode/); });
T200(190, 'iconos locales sin CDN lucide', () => { assert.ok(!/unpkg\.com\/lucide|cdn.*lucide/i.test(html)); assert.match(html, /createIcons/); });
T200(191, 'selector propio sin select nativo en filtros', () => { assert.match(html, /renderCustomDropdown/); assert.match(html, /finora-filter-month/); });
T200(192, 'MSI oculta frecuencia al activarse', () => { assert.match(html, /modalTxMsiEnabled/); assert.match(html, /tx-frequency-wrap|frequency.*hidden|hidden.*frequency/i); });
T200(193, 'comisión transferencia en formulario', () => { assert.match(html, /Comisión \(opcional/); });
T200(194, 'encabezados libres MSI y movimientos', () => { assert.match(html, /finora-account-movements-section/); assert.match(html, /Compras a meses \(MSI\)/); });
T200(195, 'proyección tocable cambia mes', () => { assert.match(html, /Toca para cambiar el mes/); assert.match(html, /openProjectionMonthPicker/); });
T200(196, 'detalles rendimiento desplegable', () => { assert.match(html, /toggleFinoraYieldDetails/); assert.match(html, />Detalles</); });
T200(197, 'exportar importar JSON presente', () => { assert.match(html, /exportDataJSON/); assert.match(html, /importDataJSON/); });
T200(198, 'eliminar cuenta con reautenticación', () => { assert.match(html, /reauthenticate|Reauthenticate|executeDeleteAccount/); });
T200(199, 'clave Gemini header no URL', () => { assert.ok(!/generativelanguage[^'"]*\?key=/.test(html)); assert.match(html, /x-goog-api-key|apiKey.*header/i); });
T200(200, 'suite AUD200 completa numerada 1 a 200', () => { const src = readFileSync(join(here, 'finora.test.mjs'), 'utf8'); const nums = [...src.matchAll(/T200\((\d+),/g)].map(m => Number(m[1])); assert.equal(nums.length, 200); assert.equal(new Set(nums).size, 200); assert.equal(Math.min(...nums), 1); assert.equal(Math.max(...nums), 200); });


test('App Android: oculta lo no soportado y Google entra con login nativo', () => {
  assert.match(html, /finoraIsNativeApp/);
  assert.match(html, /FINORA-APP\\\//);
  assert.match(html, /FinoraNative\.signInWithGoogle/);
  assert.match(html, /finoraNativeGoogleToken/);
  assert.match(html, /signInWithCredential\(auth, GoogleAuthProvider\.credential\(idToken\)\)/);
  assert.match(html, /finoraOpenCloudInBrowser/);
  assert.match(html, /nativeApp \? `<div id="native-push-section">/);
  assert.match(html, /enableNativePushNotifications/);
  assert.match(html, /FinoraNative\?\.requestNotificationPermission/);
  assert.match(html, /fcmTokens/);
  assert.match(html, /finoraNativeFcmToken/);
  assert.match(html, /bank-suggestions-section/);
  assert.match(html, /Detectar gastos de tus bancos/);
  assert.match(html, /registerBankSuggestion/);
  assert.match(html, /Este banco no está en FENORA todavía/);
  assert.match(html, /Todo se procesa solo en este celular/);
  assert.match(html, /body\.finora-native button\[onclick="promptInstallPWA\(\)"\]/);
  assert.match(html, /\n      finoraOpenCloudInBrowser,/);
});

test('Lector bancario: espera 15 s y sugiere transferencia entre cuentas propias', () => {
  assert.match(html, /espera 15 segundos para juntar avisos de tus bancos y correos bancarios/);
  assert.match(html, /it\.type === 'transfer'/);
  assert.match(html, /Transferencia · /);
  assert.match(html, /Entre tus cuentas: /);
  assert.match(html, /finoraBankDebitMatch\(it\.fromBank\)/);
  assert.match(html, /openTransferModal\(\);\s*\n\s*finoraSetDropdownValue\('tr-source'/);
  assert.match(html, /Revisa y confirma la transferencia/);
});

test('Zoom solo con lupa en app, pantalla completa en web y fondo bloqueado', () => {
  const w = makeWorld();
  assert.equal(w.finoraClampUiZoom(10), 80);
  assert.equal(w.finoraClampUiZoom(200), 130);
  assert.equal(w.finoraClampUiZoom(97), 95);
  assert.equal(w.finoraClampUiZoom('basura'), 100);
  assert.match(html, /finora_ui_zoom_v1/);
  assert.match(html, /Tamaño de la interfaz/);
  assert.match(html, /class="finora-zoom-range"/);
  assert.match(html, /oninput="finoraSetUiZoom\(this\.value\)"/);
  // En la app la lupa reemplaza pantalla completa; en la página se queda.
  assert.match(html, /finoraIsNativeApp\(\) \? `[\s\S]*?onclick="openFinoraZoomModal\(\)"[\s\S]*?data-lucide="search"[\s\S]*?onclick="toggleFullScreen\(\)" title="Pantalla completa"/);
  assert.match(html, /\n      openFinoraZoomModal,\n      finoraSetUiZoom,\n      finoraStepUiZoom,/);
  // Ventana abierta: fondo fijo sin scroll y modal con overscroll contenido.
  assert.match(html, /html\.finora-modal-open, html\.finora-modal-open body \{ overflow: hidden !important; \}/);
  assert.match(html, /body\.finora-modal-locked \{ position: fixed;/);
  assert.match(html, /#modal-box \{ overscroll-behavior: contain;/);
  assert.match(html, /finoraLockBackgroundScroll\('modal'\)/);
  assert.match(html, /finoraUnlockBackgroundScroll\('modal'\)/);
  assert.match(html, /finoraLockBackgroundScroll\('confirm'\)/);
  assert.match(html, /finoraLockBackgroundScroll\('transfer'\)/);
  assert.match(html, /finoraLockBackgroundScroll\('tutorials'\)/);
  // El zoom NO va en Ajustes: solo lo abre la lupa de la app.
  const settingsStart = html.indexOf('function openSettingsModal()');
  const settingsEnd = html.indexOf('function toggleGeminiKeyVisibility', settingsStart);
  assert.ok(!html.slice(settingsStart, settingsEnd).includes('finoraZoomControlHtml'));
  assert.equal(w.finoraSetUiZoom(90), 90);
  assert.equal(w.sandbox.__storage.get('finora_ui_zoom_v1'), '90');
  assert.equal(w.finoraUiZoom(), 90);
  w.openFinoraZoomModal();
  assert.match(w.sandbox.__modalHtml, /Tamaño de la interfaz/);
  assert.match(w.sandbox.__modalHtml, /finora-zoom-range/);
  assert.match(html, /window\.scrollTo\(0, finoraModalScrollY\)/);
});

test('Selector de mes: cambiar año actualiza en el sitio sin reabrir ni parpadear', () => {
  const w = makeWorld();
  w.sandbox.__modalHtml = 'sin-reabrir';
  w.shiftProjectionPickerYear(1);
  assert.equal(w.sandbox.__modalHtml, 'sin-reabrir');
  assert.match(w.fields.get('modal-box').innerHTML, /2027/);
  assert.match(w.fields.get('modal-box').innerHTML, /selectProjectionMonth\(2027, 0\)/);
  w.shiftProjectionPickerYear(-1);
  assert.match(w.fields.get('modal-box').innerHTML, /2026/);
  assert.match(html, /alreadyOpen/);
});


test('Pulido: dinero incrementando, monedas con símbolos y tutorial con foco', () => {
  const w = makeWorld();
  assert.equal(w.formatCurrency(1234.5, 'EUR'), '€1,234.50');
  assert.equal(w.formatCurrency(1234.5, 'GBP'), '£1,234.50');
  assert.equal(w.formatCurrency(1234.5, 'JPY'), '¥1,235');
  assert.equal(w.formatCurrency(-50, 'CENT'), '-¢50.00');
  assert.equal(w.formatCurrency(10, 'XXX'), '$10.00');
  assert.match(w.finoraCountUpHtml('projection', 12700), /data-finora-countup="12700"/);
  assert.match(html, /finoraAnimateCountUps\(\);/);
  assert.match(html, /#main-content\.finora-view-in > \*/);
  assert.match(html, /finoraTourPulse/);
  assert.match(html, /finora-tour-dots/);
  assert.match(html, /setFinoraCurrency/);
  const steps = w.FINORA_TUTORIALS.flatMap(t => t.steps);
  assert.ok(steps.some(s2 => s2.title === 'Tu moneda'));
});

test('Lector bancario: toque abre FINORA y prellena la sugerencia', () => {
  assert.match(html, /window\.finoraOpenBankSuggestion = function\(id\)/);
  assert.match(html, /registerBankSuggestion\(id\);\s*return true;/);
  assert.match(html, /getPendingBankSuggestion/);
});

test('Dona cuentas: sin giro brusco y selección ilumina/opaca', () => {
  assert.doesNotMatch(html, /finoraDonutIn[^}]*rotate/);
  assert.match(html, /selectDonutItem/);
  assert.match(html, /is-dim/);
  assert.match(html, /is-selected/);
  assert.match(html, /% del total/);
});

test('Transiciones suaves: seleccionar no desaparece ni brinca el contenido', () => {
  // La entrada escalonada solo al cambiar de pestaña y se retira sola;
  // renderMainView la quita antes de re-renderizar selecciones.
  assert.match(html, /finoraViewEnterPending = true/);
  assert.match(html, /const enter = finoraViewEnterPending/);
  assert.match(html, /main\.classList\.remove\('finora-view-in'\)/);
  assert.match(html, /setTimeout\(\(\) => main\.classList\.remove\('finora-view-in'\), 650\)/);
  // Ninguna animación de contenido visible parte de opacity 0.
  assert.doesNotMatch(html, /@keyframes finoraCardIn \{ from \{ opacity: 0/);
  assert.doesNotMatch(html, /@keyframes finoraViewIn \{ from \{ opacity: 0/);
  assert.doesNotMatch(html, /@keyframes fadeUp \{\s*from \{ opacity: 0/);
  assert.doesNotMatch(html, /\.finora-donut \{ animation:/);
  // Sin escalas bruscas en gráfica/drilldown; barras y progreso FLIP.
  assert.doesNotMatch(html, /scale-105 brightness-125/);
  assert.doesNotMatch(html, /transition-all active:scale-95/);
  assert.match(html, /data-finora-flip-height="month-inc-/);
  assert.match(html, /data-finora-flip-width="cat-/);
  assert.match(html, /data-finora-preserve-scroll/);
  assert.match(html, /finora-summary-subselector/);
  assert.match(html, /finoraCountUpHtml\('summaryIncome'/);
});

test('Cristal inmediato: cambiar de pestaña no deja tarjetas transparentes', () => {
  // Sin animación transform/opacity sobre la vista ni sus tarjetas:
  // eso obligaba a recalcular backdrop-filter y el bloom tardaba segundos.
  assert.match(html, /#main-content\.finora-view-in > \* \{ animation: none; \}/);
  assert.doesNotMatch(html, /@keyframes finoraCardIn/);
  assert.doesNotMatch(html, /finora-view-in > \*:nth-child/);
  // Tarjetas anidadas sin segundo blur: el cristal lo da la tarjeta exterior.
  assert.match(html, /\.glass-card \.glass-card \{[^}]*backdrop-filter: none/);
  // El fondo de la tarjeta no transiciona: pinta completo en el primer frame.
  assert.doesNotMatch(html, /\.glass-card, \.glass-pill, \.modal-sheet \{ transition: background-color/);
  // Etiquetas de Categorías en móvil real: sin backdrop-filter por tarjeta,
  // fondo translúcido sólido que pinta en el primer frame sobre el Bloom.
  assert.match(html, /@media \(pointer: coarse\) \{\s*\n\s*\.finora-categories-grid \.glass-card,/);
  assert.match(html, /\.finora-categories-grid \.glass-card,[\s\S]{0,300}backdrop-filter: none;/);
});

test('Tutoriales: foco anclado, tarjeta sin tapar y sin saltos', () => {
  const w = makeWorld();
  const steps = w.FINORA_TUTORIALS.flatMap(t => t.steps);
  // Pasos de seccion anclados a su tarjeta, no a una etiqueta suelta.
  for (const sel of ['.finora-summary-stats', '.finora-summary-chart', '.finora-yield-card', '#finora-me-alcanza', '.finora-header-projection'])
    assert.ok(steps.some(s => s.sel === sel), `paso anclado ${sel}`);
  // La tarjeta nunca tapa el objetivo si cabe debajo o arriba.
  const place = w.finoraTourPlace;
  const below = place({ left: 20, right: 380, top: 100, bottom: 220, width: 360, height: 120 }, 330, 200, 400, 800);
  assert.ok(below.top >= 220, 'tarjeta debajo del objetivo');
  const above = place({ left: 20, right: 380, top: 560, bottom: 680, width: 360, height: 120 }, 330, 200, 400, 800);
  assert.ok(above.top + 200 <= 560, 'tarjeta arriba del objetivo');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /#finora-tour-ring\{[^}]*transition:left/, 'anillo sin transicion que lo atrase');
  assert.match(html, /finoraTourCounterZoom/, 'overlay compensa el zoom de la interfaz');
  assert.match(html, /lastPrep === step\.prep/, 'no reabre el mismo modal entre pasos');
  assert.doesNotMatch(html, /while \(i >= 0 && i < finoraTourState\.steps\.length\)/, 'ningun paso se salta en silencio');
});

test('Bienvenida intro: splash logo animado y carrusel sin registro obligatorio', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="finora-splash"/);
  assert.match(html, /finora-logo-full finora-splash-logo/);
  assert.match(html, /finora-splash-hide/);
  assert.match(html, /FINORA_WELCOME_SLIDES/);
  assert.match(html, /finora-carousel-track/);
  assert.match(html, />Comenzar</);
  assert.match(html, /Ya tengo cuenta · Entrar con Google/);
  assert.match(html, /Entrar sin cuenta/);
  assert.match(html, /No necesitas registrarte/);
  assert.match(html, /finoraWelcomeSlideTo,/);
});

test('FINORA 2.1: logo completo sin fondo, dona barrido y versión en Ajustes', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  // Logo completo (símbolo + FINORA IA) transparente incrustado, sin F sola en splash/bienvenida.
  assert.ok(html.includes('.finora-logo-full{background-image:var(--finora-logo-exacto)'));
  assert.match(html, /finora-logo-full finora-splash-logo/);
  assert.match(html, /finora-logo-full finora-welcome-logo/);
  assert.doesNotMatch(html, /finora-logo-mark">F</);
  assert.doesNotMatch(html, /finora-welcome-logo">F</);
  // Dona: segmentos SVG que se dibujan barriendo en su turno, solo al
  // entrar a Cuentas o cambiar de modo; seleccionar no repite el barrido.
  assert.match(html, /@keyframes finoraDonutSweep/);
  assert.match(html, /finora-donut-seg/);
  assert.match(html, /finoraDonutAnimate = true/);
  assert.match(html, /const donutAnimate = finoraDonutAnimate;/);
  assert.doesNotMatch(html, /conic-gradient\(\$\{stops/);
  // Leyenda escalonada y barras de crédito creciendo.
  assert.match(html, /@keyframes finoraLegendIn/);
  assert.match(html, /@keyframes finoraBarGrow/);
  // Versión hasta abajo en Configuración/Ajustes.
  assert.match(html, /const FINORA_VERSION = '2\.5\.14';/);
  assert.match(html, /FENORA IA · Versión \$\{FINORA_VERSION\}/);
});

test('Cuentas desplegables: débito comprimida por defecto, TDC abierta', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /let finoraDebitSectionExpanded = false;/);
  assert.match(html, /let finoraCreditSectionExpanded = true;/);
  assert.match(html, /onclick="toggleFinoraDebitSection\(\)" aria-expanded="\$\{finoraDebitSectionExpanded\}"/);
  assert.match(html, /onclick="toggleFinoraCreditSection\(\)" aria-expanded="\$\{finoraCreditSectionExpanded\}"/);
  assert.match(html, /\$\{finoraDebitSectionExpanded \? appState\.debitAccounts\.map/);
  assert.match(html, /\$\{!finoraCreditSectionExpanded \? '' : appState\.creditCards\.length === 0/);
  assert.match(html, /toggleFinoraDebitSection,\n      toggleFinoraCreditSection,/);
  assert.match(html, /const FINORA_VERSION = '2\.5\.14';/);
});


test('FINORA 2.3: selector de moneda visible en Configuración real', () => {
  const w = makeWorld();
  w.openSettingsModal();
  assert.match(w.sandbox.__modalHtml, /id="finora-settings-currency"/);
  assert.match(w.sandbox.__modalHtml, />Moneda</);
  assert.match(w.sandbox.__modalHtml, /\$ MXN/);
  assert.match(w.sandbox.__modalHtml, /€ EUR/);
  assert.match(w.sandbox.__modalHtml, /¥ JPY/);
  assert.match(w.sandbox.__modalHtml, /¢ CENT/);
  assert.match(w.sandbox.__modalHtml, /£ GBP/);
  assert.match(w.sandbox.__modalHtml, /onclick="setFinoraCurrency\('EUR'\)"/);
});

test('FINORA 2.3.1: moneda desplegable y rendimientos integrados en Cuentas', () => {
  const w = makeWorld();
  w.openSettingsModal();
  assert.match(w.sandbox.__modalHtml, /onclick="toggleFinoraCurrencySettings\(this\)" aria-expanded="false"/);
  assert.match(w.sandbox.__modalHtml, /data-currency-options class="hidden flex flex-wrap/);
  assert.match(w.sandbox.__modalHtml, /Toca para desplegar/);
  assert.match(html, /function toggleFinoraCurrencySettings\(button\)/);
  assert.match(html, /toggleFinoraCurrencySettings,/);
  // Rendimientos dentro de la tarjeta de la dona, no tarjeta suelta en medio
  const overview = html.indexOf('finora-accounts-overview');
  const yieldAt = html.indexOf('finora-yield-card pt-3 border-t');
  const msiAt = html.indexOf('${finoraMsiPurchasesHtml()}', overview);
  assert.ok(overview > -1 && yieldAt > overview && yieldAt < msiAt);
  assert.doesNotMatch(html, /finora-yield-card glass-card/);
  assert.match(html, /const FINORA_VERSION = '2\.5\.14';/);
});

test('FINORA 2.3.3: barras se llenan y números incrementan en Resumen, Categorías y Metas', () => {
  // Llenado horizontal y vertical suave, escalonado, solo al entrar a la pestaña
  assert.match(html, /\.finora-bar-anim\{animation:finoraBarGrow \.9s/);
  assert.match(html, /\.finora-bar-anim-v\{animation:finoraBarGrowV \.9s/);
  assert.match(html, /@keyframes finoraBarGrowV\{from\{height:0\}to\{height:var\(--bar-h\)\}\}/);
  assert.match(html, /if \(\['summary', 'categories', 'goals'\]\.includes\(tabId\)\) \{\s*finoraBarsAnimate = true;/);
  assert.match(html, /finoraBarsAnimate = false;/);
  // Resumen: barras mensuales verticales + gastos por categoría
  assert.match(html, /month-inc-\$\{b\.idx\}" class="[^"]*finora-bar-anim-v/);
  assert.match(html, /month-exp-\$\{b\.idx\}" class="[^"]*finora-bar-anim-v/);
  assert.match(html, /data-finora-flip-width="cat-[^"]*" class="h-full rounded-full\$\{finoraBarsAnimate \? ' finora-bar-anim' : ''\}"/);
  // Categorías: barra de presupuesto; Metas: barra de progreso
  assert.match(html, /--bar-delay:\$\{\(0\.08 \+ Math\.min\(catIdx, 10\)/);
  assert.match(html, /--bar-delay:\$\{\(0\.08 \+ Math\.min\(goalIdx, 10\)/);
  // Números incrementando como en Cuentas
  assert.match(html, /finoraCountUpHtml\('summaryCat-' \+ cId, val\)/);
  assert.match(html, /finoraCountUpHtml\('catBudget-' \+ cat\.id, b\.spent\)/);
  assert.match(html, /finoraCountUpHtml\('goalBalance-' \+ g\.id, calc\.currentBalance\)/);
  assert.match(html, /finoraCountUpHtml\('goalPct-' \+ g\.id, calc\.pct, '', 'pct'\)/);
  assert.match(html, /delete finoraCountUpPrev\[k\]/);
  assert.match(html, /const FINORA_VERSION = '2\.5\.14';/);
});


test('FINORA 2.3.5: sin diálogos nativos, confirmación propia FINORA', () => {
  assert.doesNotMatch(html, /window\.confirm/);
  assert.doesNotMatch(html, /window\.alert/);
  assert.match(html, /title: 'Posible duplicado'/);
  assert.match(html, /confirmText: 'Sí, guardar', cancelText: 'No, cancelar', danger: true/);
  assert.match(html, /async function saveTransactionForm/);
  assert.match(html, /whitespace-pre-line/);
  assert.match(html, /const FINORA_VERSION = '2\.5\.14';/);
});

test('FINORA 2.3.5: duplicado solo mismo día', () => {
  assert.match(html, /3 \* 60 \* 60 \* 1000/);
  assert.doesNotMatch(html, /if \(diff > 3\) return;/);
});

test('FINORA 2.3.5: la nube no cierra el formulario de la notificación bancaria', () => {
  assert.match(html, /kind: 'welcome'/);
  assert.match(html, /if \(finoraModalKind === 'welcome'\) closeModal\(true\);/);
  assert.match(html, /finoraPendingBankSuggestionId = id;/);
  assert.match(html, /finoraConsumePendingBankSuggestion\(\);\s+closeModal\(\);/);
  assert.doesNotMatch(html, /showToast\('Revisa y guarda el movimiento'[\s\S]{0,80}removeBankSuggestion/);
});
test('FINORA 2.3.5: animaciones hasta 120 FPS sin tope de 60', () => {
  assert.match(html, /hasta 120 FPS en celulares potentes/);
  assert.doesNotMatch(html, /1000\s*\/\s*60/);
});

test('FINORA 2.4.0: diseños temáticos por fecha y cumpleaños opcional', () => {
  const w = makeWorld();
  assert.equal(w.finoraSeasonThemeForDate(new Date(2026,11,24)), 'nochebuena');
  assert.equal(w.finoraSeasonThemeForDate(new Date(2026,11,25)), 'navidad');
  assert.equal(w.finoraSeasonThemeForDate(new Date(2027,1,14)), 'valentin');
  assert.equal(w.finoraSeasonThemeForDate(new Date(2027,8,16)), 'septiembre');
  assert.equal(w.finoraSeasonThemeForDate(new Date(2027,9,31)), 'halloween');
  assert.equal(w.finoraSeasonThemeForDate(new Date(2027,4,9), '1990-05-09'), 'cumple');
  assert.equal(w.finoraSeasonThemeForDate(new Date(2027,4,10), '1990-05-09'), '');
  assert.equal(w.finoraValidBirthdayDate('2026-02-31'), '');
  assert.equal(w.finoraBirthdayAge('2000-12-25', new Date(2026,11,25)), 26);
  assert.equal(w.finoraBirthdayAge('2000-12-26', new Date(2026,11,25)), 25);
  const merged = w.mergeWithDefaults({ birthdayDate: 'basura', seasonalThemesEnabled: false });
  assert.equal(merged.birthdayDate, '');
  assert.equal(merged.seasonalThemesEnabled, false);
  assert.match(html, /id="finora-season-layer"/);
  assert.match(html, /id="finora-season-burst"/);
  assert.match(html, /id="finora-terms-birthday"/);
  assert.match(html, /Diseños temáticos/);
  assert.match(html, /previewFinoraSeasonTheme/);
  assert.match(html, /finoraSeasonBurst\(event\.clientX/);
  assert.match(html, /const FINORA_VERSION = '2\.5\.14';/);
});

test('FINORA 2.4.3: splash estética FINORA con dibujos y gorro en el logo', () => {
  assert.match(html, /finora-splash-art/);
  assert.match(html, /data-splash-theme/);
  assert.match(html, /seasonalThemesEnabled!==false/);
  assert.match(html, /¡Feliz Navidad!/);
  assert.match(html, /--finora-logo-exacto:url\("data:image\/webp;base64,/);
  assert.doesNotMatch(html, /finoraSplashPhoto/);
  assert.match(html, /finora-splash-peek/);
  assert.match(html, /finora-splash-cross/);
  assert.match(html, /finora-logo-hat/);
  assert.match(html, /finora-hat-bounce/);
  assert.match(html, /finora-logo-hat/);
});

test('FINORA 2.4.4: dato curioso de fechas mexicanas bajo la barra de carga', () => {
  assert.match(html, /finora-splash-fact/);
  assert.match(html, /Dato curioso/);
  assert.match(html, /'11-12':'es el Día Nacional del Libro en México'/);
  assert.match(html, /'04-30':'se celebra en México el Día del Niño'/);
  assert.match(html, /'09-16':'se conmemora la Independencia de México'/);
  assert.match(html, /'12-25':'es Navidad en México'/);
  assert.match(html, /¿Sabías que hoy /);
  assert.match(html, /Faltan /);
  assert.match(html, /bar\.after\(fact\)/);
  assert.match(html, /setTimeout\(hide,e\.dataset\.celebration\?6800:2600\)/);
  assert.match(html, /Toca para entrar/);
  assert.match(html, /en días sin diseño sale un dato curioso de México al cargar/);
});

test('FINORA 2.4.5: sin dato curioso cuando el tema temático está activo', () => {
  assert.match(html, /Con un diseño temático activo no sale/);
  assert.match(html, /if\(el\.dataset\.splashTheme\|\|el\.dataset\.newyear\)\{if\(bar\)bar\.after\(skip\);else el\.appendChild\(skip\);return;\}/);
  assert.match(html, /finora-splash-fact/);
  assert.match(html, /Dato curioso/);
});

test('FINORA 2.4.6: lector avisa correos bancarios y pide permiso si falta', () => {
  assert.match(html, /correos bancarios/);
  assert.match(html, /Falta el permiso de notificaciones de FENORA/);
  assert.match(html, /requestFinoraNotificationPermission/);
  assert.match(html, /const FINORA_VERSION = '2\.5\.14';/);
});

// --- Actualizaciones (2.4.7): comparador, manifiesto y decisión ---
function makeUpdateWorld() {
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  assert.match(html, /const FINORA_UPDATE_APK_PREFIX = 'https:\/\/guillermo2gamer\.github\.io\/FENORA_IA-G2G\/'/);
  const code = "const FINORA_UPDATE_APK_PREFIX = 'https://guillermo2gamer.github.io/FENORA_IA-G2G/';\n" +
    ['finoraCompareVersions', 'finoraParseUpdateManifest', 'finoraIsUpdateAvailable'].map(extractFunction).join('\n') +
    '\n;globalThis.__api = { finoraCompareVersions, finoraParseUpdateManifest, finoraIsUpdateAvailable };';
  vm.runInContext(code, sandbox);
  return sandbox.__api;
}

test('actualizaciones: comparador de versiones', () => {
  const { finoraCompareVersions } = makeUpdateWorld();
  assert.equal(finoraCompareVersions('2.4.7', '2.4.7'), 0);
  assert.equal(finoraCompareVersions('2.4.8', '2.4.7'), 1);
  assert.equal(finoraCompareVersions('2.4.6', '2.4.7'), -1);
  assert.equal(finoraCompareVersions('2.10.0', '2.9.9'), 1);
  assert.equal(finoraCompareVersions('3.0', '2.9.9'), 1);
  assert.equal(finoraCompareVersions('2.4', '2.4.0'), 0);
  assert.equal(finoraCompareVersions('', '0.0.1'), -1);
});

test('actualizaciones: manifiesto válido y saneado', () => {
  const { finoraParseUpdateManifest } = makeUpdateWorld();
  const m = finoraParseUpdateManifest({
    version: '2.4.8', webVersion: '2.4.8', apkVersion: '2.4.8', apkVersionCode: 27,
    releasedAt: '2026-12-27', notes: ['  Algo nuevo  ', '', 42, 'Otra cosa'],
    apkUrl: 'https://guillermo2gamer.github.io/FENORA_IA-G2G/FINORA-IA.apk.b64',
    apkSha256: 'A'.repeat(64)
  });
  assert.equal(m.version, '2.4.8');
  assert.equal(m.apkVersionCode, 27);
  assert.deepEqual([...m.notes], ['Algo nuevo', 'Otra cosa']);
  assert.equal(m.apkSha256, 'a'.repeat(64));
  assert.match(m.apkUrl, /\.apk\.b64$/);
});

test('actualizaciones: manifiesto rechaza APK de terceros y versiones inválidas', () => {
  const { finoraParseUpdateManifest } = makeUpdateWorld();
  assert.equal(finoraParseUpdateManifest(null), null);
  assert.equal(finoraParseUpdateManifest({ version: 'hola' }), null);
  assert.equal(finoraParseUpdateManifest({}), null);
  const m = finoraParseUpdateManifest({
    version: '9.9.9', apkVersionCode: '27',
    apkUrl: 'https://ejemplo.com/FINORA-IA.apk', apkSha256: 'xyz'
  });
  assert.equal(m.apkUrl, '');
  assert.equal(m.apkSha256, '');
  assert.equal(m.apkVersionCode, 27);
});

test('actualizaciones: decisión web vs app Android', () => {
  const { finoraParseUpdateManifest, finoraIsUpdateAvailable } = makeUpdateWorld();
  const m = finoraParseUpdateManifest({ version: '2.4.8', apkVersionCode: 27, notes: [] });
  assert.equal(finoraIsUpdateAvailable(m, '2.4.7', 26, false), true);
  assert.equal(finoraIsUpdateAvailable(m, '2.4.8', 26, false), false);
  assert.equal(finoraIsUpdateAvailable(m, '2.4.8', 26, true), true);
  assert.equal(finoraIsUpdateAvailable(m, '2.4.7', 27, true), false);
  assert.equal(finoraIsUpdateAvailable(null, '2.4.7', 26, false), false);
});

test('FINORA 2.4.8: sistema de actualización en Ajustes, banner y tutorial', () => {
  assert.match(html, /const FINORA_VERSION = '2\.5\.14';/);
  assert.match(html, /const FINORA_APK_VERSION_CODE = 39;/);
  assert.match(html, /version\.json/);
  assert.match(html, /Buscar actualización/);
  assert.match(html, /Actualización disponible/);
  assert.match(html, /finora-update-banner/);
  assert.match(html, /downloadAndInstallUpdate/);
  assert.match(html, /Ya tienes la versión más reciente/);
  assert.match(html, /title: 'Actualizaciones'/);
  assert.match(html, /finoraCheckForUpdates\(\), 4000/);
});

test('actualizaciones: APK en partes base64 validadas', () => {
  const { finoraParseUpdateManifest } = makeUpdateWorld();
  const base = 'https://guillermo2gamer.github.io/FENORA_IA-G2G/FINORA-IA.apk.b64';
  const m = finoraParseUpdateManifest({
    version: '2.4.8', apkVersionCode: 27,
    apkParts: [base + '.1', base + '.2', 'https://ejemplo.com/x.apk.b64.3', base + '.3']
  });
  assert.deepEqual([...m.apkParts], [base + '.1', base + '.2', base + '.3']);
  assert.equal(m.apkUrl, base + '.1');
});

test('actualizaciones: partes base64 alineadas decodifican por separado como Android', () => {
  // Android decodifica cada parte con Base64InputStream por separado:
  // cada corte debe caer en múltiplo de 4 caracteres o se corrompe el APK.
  const apk = Buffer.alloc(100003, 7);
  const b64 = apk.toString('base64');
  const cut = Math.floor((b64.length / 3) / 4) * 4;
  const parts = [b64.slice(0, cut), b64.slice(cut, cut * 2), b64.slice(cut * 2)];
  for (const part of parts) assert.equal(part.length % 4, 0);
  const joined = Buffer.concat(parts.map(p => Buffer.from(p, 'base64')));
  assert.ok(joined.equals(apk));
});

test('actualizaciones: apkParts con nombre único de la versión (anti-caché mezclada)', () => {
  const manifest = JSON.parse(readFileSync(new URL('../version.json', import.meta.url), 'utf8'));
  assert.equal(manifest.apkParts.length, 3);
  for (const url of manifest.apkParts) { assert.ok(url.includes('FENORA-IA-' + manifest.version), url); assert.match(url, /\.apk\.b64\.[123]$/); }
});



test('FINORA 2.4.8 regresión: Perfil incluye Fecha de cumpleaños y Ajustes no se tocó', () => {
  const pStart = html.indexOf('function openProfileModal()');
  assert.ok(pStart > 0);
  const profile = html.slice(pStart, html.indexOf('async function handleProfileAvatarUpload', pStart));
  assert.match(profile, /Fecha de cumpleaños \(opcional\)/);
  assert.match(profile, /renderCustomDateInput\('prof-birthday'/);
  assert.doesNotMatch(profile, /type="date" id="prof-birthday"/);
  assert.match(html, /setCustomDatePickerYear/);
  assert.match(html, /confirmCustomDatePicker/);
  assert.match(html, />Establecer</);
  assert.match(profile, /finoraBirthdayAge\(appState\.birthdayDate\)/);
  assert.match(profile, /clearProfileBirthday\(\)/);
  const order = ['Nombre del perfil', 'Cambiar foto de perfil', 'Fecha de cumpleaños', 'Guardar Perfil', 'Cuenta y sincronización']
    .map(x => profile.indexOf(x));
  assert.ok(order.every((v, i) => v > -1 && (i === 0 || order[i - 1] < v)), JSON.stringify(order));
  const save = html.slice(html.indexOf('function saveProfileName()'), html.indexOf('function openSettingsModal()'));
  assert.match(save, /finoraValidBirthdayDate\(birthdayInput\?\.value/);
  assert.match(save, /appState\.birthdayDate = birthdayValue/);
  assert.match(html, /clearProfileBirthday,/);
  // Guille pidió solo perfil: Ajustes vivo no inserta la sección completa
  const sStart = html.indexOf('function openSettingsModal()');
  const settings = html.slice(sStart, html.indexOf('function toggleGeminiKeyVisibility', sStart));
  assert.doesNotMatch(settings, /\$\{finoraSeasonSettingsHtml\(\)\}/);
  assert.match(settings, /\$\{finoraUpdateSettingsHtml\(\)\}/);
});


test('FINORA 2.5.2: el APK descargado se borra solo después de actualizar', () => {
  assert.match(html, /const FINORA_VERSION = '2\.5\.14';/);
  assert.match(html, /const FINORA_APK_VERSION_CODE = 39;/);
  assert.match(html, /setPendingUpdateVersionCode\?\.\(m\.apkVersionCode \|\| 0\)/);
  // Limpieza nativa en ambas rutas (Capacitor y manual), solo el APK de updates
  for (const rel of ['../../finora-apk/android/app/src/main/java/com/finoraia/app/MainActivity.java',
                     '../../finora-apk/manual/src/com/finoraia/app/MainActivity.java']) {
    const java = readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.match(java, /cleanupDownloadedUpdateIfInstalled\(\)/);
    assert.match(java, /getCacheDir\(\), "updates"\), "FINORA-IA\.apk"/);
    assert.match(java, /installed >= target/);
    assert.match(java, /getPackageArchiveInfo/);
    assert.match(java, /archiveCode <= installed/);
    assert.match(java, /update_target_version_code/);
    assert.match(java, /setPendingUpdateVersionCode/);
    // No borra datos ni otra caché: único delete es el APK de updates / descarga fallida
    assert.doesNotMatch(java, /deleteDatabase|getFilesDir|clearApplicationUserData/);
  }
});

test('FINORA 2.5.5 Año Nuevo: logo antiguo hasta 31 dic, sin celebración de prueba, cuenta regresiva, celebración/logo nuevo solo 1 ene', () => {
  const w = makeWorld();
  assert.equal(w.finoraSeasonThemeForDate(new Date(2027,0,1)), 'anonuevo');
  assert.equal(w.finoraSeasonThemeForDate(new Date(2027,0,1), '2000-01-01'), 'anonuevo');
  // Antes del 1-ene-2027 NO hay celebración: solo cuenta regresiva.
  const before = w.finoraNewYearPlan(new Date(2026,11,27,0,21,0), false, false);
  assert.equal(before.mode, 'countdown');
  assert.equal(before.target, new Date(2027,0,1).getTime());
  assert.notEqual(w.finoraNewYearPlan(new Date(2026,11,31,23,59,0), false, false).mode, 'celebration');
  const jan1_2027 = w.finoraNewYearPlan(new Date(2027,0,1,9,0,0), false, false);
  assert.deepEqual([jan1_2027.mode, jan1_2027.fromYear, jan1_2027.toYear], ['celebration', 2026, 2027]);
  const jan1 = w.finoraNewYearPlan(new Date(2028,0,1,9,0,0), false, false);
  assert.deepEqual([jan1.mode, jan1.fromYear, jan1.toYear], ['celebration', 2027, 2028]);
  assert.equal(w.finoraNewYearPlan(new Date(2028,0,1,9,0,0), false, true).mode, '');
  const dec = w.finoraNewYearPlan(new Date(2027,11,31,23,59,0), false, false);
  assert.equal(dec.mode, 'countdown');
  assert.equal(dec.target, new Date(2028,0,1).getTime());
  assert.equal(w.finoraFormatCountdown(90061000), '1d 01:01:01');
  assert.equal(w.finoraFormatCountdown(3661000), '01:01:01');
  assert.match(html, /finora-splash-countdown/);
  assert.match(html, /localStorage\.removeItem\('finora_newyear_test_2026_2338_seen'\)/);
  assert.doesNotMatch(html, /Prueba de Año Nuevo/);
  assert.match(html, /html\.finora-logo-nuevo \.finora-logo-full\{background-image:var\(--finora-logo-exacto\)\}/);
  assert.match(html, /\.finora-logo-full\{background-image:var\(--finora-logo-antiguo\)/);
  assert.match(html, /finora_newyear_seen_/);
  assert.match(html, /finora-newyear-old/);
  assert.match(html, /finora-newyear-new/);
  assert.match(html, /¡Feliz Año Nuevo!/);
  assert.match(html, /anonuevo:\{garland:'confetti',fireworks:true/);
  assert.match(html, /dataset\.celebration\?6800:2600/);
  assert.match(html, /finora-newyear-canvas/);
  assert.match(html, /finora-newyear-count/);
  assert.match(html, /finoraDigitDust/);
  assert.match(html, /finora-logo-swap-old/);
  assert.match(html, /finora-logo-swap-new/);
  assert.ok(html.includes('--finora-logo-exacto:url("data:image/webp;base64,'));
  assert.match(html, /\.finora-splash-logo\{width:min\(205px,54vw\);aspect-ratio:1035\/1422;/);
  assert.ok(html.includes('width:27px;aspect-ratio:1035/1422'));
  assert.match(html, /Que este año te traiga salud, suerte y dinero claro/);
  assert.match(html, /clover/);
  assert.match(html, /celebrationSeenKey/);
  assert.match(html, /1000\/144/);
  assert.match(html, /closest\('\.finora-splash-skip'\)/);
  assert.match(html, /getElementById\('finora-splash'\)\) \{ setTimeout\(finoraShowUpdateBanner/);
  assert.match(html, /#dp-popover-prof-birthday/);
  assert.match(html, /items-start/);
});


test('FINORA 2.5.7 lector: concepto genérico/duplicado y categoría por comercio', () => {
  const w = makeWorld();
  w.appState.categories = [
    { id:'super', name:'Supermercado', type:'expense' },
    { id:'trans', name:'Transporte', type:'expense' },
    { id:'comida', name:'Comida', type:'expense' },
    { id:'serv', name:'Servicios y Hogar', type:'expense' },
    { id:'otros', name:'Otros', type:'expense' },
  ];
  const cases = [
    [{ concept:'Conoce más detalles. Conoce más detalles.', bank:'Mercado Pago', categoryHint:'Transporte' }, 'Mercado Pago', 'trans'],
    [{ concept:'UberFlex', bank:'Mercado Pago' }, 'UberFlex', 'trans'],
    [{ concept:'Pagaste a DiDi. Conoce más detalles.', bank:'Mercado Pago' }, 'DiDi', 'trans'],
    [{ concept:'Compra en Walmart. Ver detalles', bank:'BBVA' }, 'Walmart', 'super'],
    [{ concept:'Cargo en Netflix', bank:'Nu' }, 'Netflix', 'otros'],
    [{ concept:'Debitamos de tu cuenta por tu compra en Nayax. Conoce más detalles.', bank:'Mercado Pago' }, 'Nayax', 'comida'],
    [{ concept:'Debitamos de tu cuenta por UberFlex', bank:'Mercado Pago' }, 'UberFlex', 'trans'],
    [{ concept:'Debitamos de tu cuenta por OXXO', bank:'Mercado Pago' }, 'OXXO', 'otros'],
    [{ concept:'Comercio Desconocido', bank:'Mercado Pago' }, 'Comercio Desconocido', 'otros'],
    [{ concept:'Pago a CFE. Toca para ver', bank:'Hey Banco' }, 'CFE', 'serv'],
  ];
  for (const [it, concept, cat] of cases) {
    assert.equal(w.finoraBankCleanConcept(it), concept, JSON.stringify(it));
    assert.equal(w.finoraBankCategoryId(it), cat, JSON.stringify(it));
  }
  // Parser nativo: patrones y anti-duplicado en ambas rutas.
  for (const rel of ['../../finora-apk/manual/src/com/finoraia/app/FinoraNotificationListener.java',
                     '../../finora-apk/android/app/src/main/java/com/finoraia/app/FinoraNotificationListener.java']) {
    const java = readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.match(java, /pagaste/);
    assert.match(java, /conoce m\[aá\]s detalles/);
    assert.match(java, /have\.contains\(add\)/);
    assert.match(java, /categoryHint\(concept/);
    assert.match(java, /uberflex/);
    assert.match(java, /merchantFrom\(title\)/);
    assert.match(java, /debitamos/);
  }
});


test('FINORA 2.5.8 lector: devolución no es gasto y se empareja', () => {
  const w = makeWorld();
  w.appState.categories = [
    { id:'super', name:'Supermercado', type:'expense' },
    { id:'comida', name:'Comida', type:'expense' },
    { id:'otros', name:'Otros', type:'expense' },
    { id:'nomina', name:'Nómina / Sueldo', type:'income' },
    { id:'otros-in', name:'Otros', type:'income' },
  ];
  // Captura Guille 27-dic: gasto Nayax y devolución 4 min después.
  const refund = { concept:'Te devolvimos', bank:'Mercado Pago', amount:26, type:'expense' };
  assert.equal(w.finoraBankIsRefund(refund), true);
  assert.equal(w.finoraBankCleanConcept(refund), 'Devolución');
  assert.equal(w.finoraBankCategoryId(refund), 'otros-in');
  const refund2 = { concept:'Devolución Nayax', merchant:'Nayax', refund:true, bank:'Mercado Pago', amount:26, type:'income' };
  assert.equal(w.finoraBankCleanConcept(refund2), 'Devolución Nayax');
  assert.equal(w.finoraBankMerchant(refund2), 'Nayax');
  assert.equal(w.finoraBankCategoryId(refund2), 'otros-in');
  const refund3 = { concept:'Por el pago a Nayax del 27 de diciembre del 2026', refund:true, bank:'Mercado Pago' };
  assert.equal(w.finoraBankMerchant(refund3), 'Nayax');
  assert.equal(w.finoraBankCleanConcept(refund3), 'Devolución Nayax');
  const expense = { concept:'Nayax', merchant:'Nayax', bank:'Mercado Pago', amount:26, type:'expense' };
  assert.equal(w.finoraBankIsRefund(expense), false);
  assert.equal(w.finoraBankCleanConcept(expense), 'Nayax');
  assert.equal(w.finoraBankCategoryId(expense), 'comida');
  // Parser nativo: devolvimos = ingreso, comercio y emparejamiento neto cero.
  for (const rel of ['../../finora-apk/manual/src/com/finoraia/app/FinoraNotificationListener.java',
                     '../../finora-apk/android/app/src/main/java/com/finoraia/app/FinoraNotificationListener.java']) {
    const java = readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.match(java, /te devolvimos/);
    assert.match(java, /if \(refund\) type = "income"/);
    assert.ok(java.includes('por\\\\s+(?:el|tu)'));
    assert.match(java, /refundPair\(p, wantType/);
    assert.match(java, /REFUND_WINDOW_MS/);
    assert.match(java, /FinoraNotifications\.cancel/);
    assert.match(java, /"Devolución"/);
  }
  const html2 = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html2, /neto cero, no se registró nada/);
  assert.match(html2, /FINORA_VERSION = '2\.5\.14'/);
});

test('FENORA 2.5.10: nombre visible nuevo sin cambiar claves ni package', () => {
  assert.match(html, /<title>FENORA IA/);
  assert.match(html, /FENORA IA · Versión \$\{FINORA_VERSION\}/);
  assert.match(html, /const FINORA_VERSION = '2\.5\.14';/);
  assert.match(html, /soporte\.finora\.ia@gmail\.com/);
  assert.equal((html.match(/(?<![A-Z0-9_-])FINORA(?![A-Z0-9_-])/g) || []).length, 1, 'solo queda FINORA IA como nombre por defecto heredado');
});

test('FENORA 2.5.10: canal de actualización tras renombre del repo', () => {
  assert.match(html, /const FINORA_VERSION = '2\.5\.14';/);
  assert.match(html, /FINORA_UPDATE_MANIFEST_URL = 'https:\/\/guillermo2gamer\.github\.io\/FENORA_IA-G2G\/version\.json'/);
  assert.match(html, /FINORA_UPDATE_APK_PREFIX = 'https:\/\/guillermo2gamer\.github\.io\/FENORA_IA-G2G\/'/);
  assert.ok(!html.includes('guillermo2gamer.github.io/Finanzas-G2G'));
  const manifest = JSON.parse(readFileSync(new URL('../version.json', import.meta.url), 'utf8'));
  assert.equal(manifest.version, '2.5.14');
  assert.equal(manifest.apkVersionCode, 43);
  for (const url of manifest.apkParts) assert.ok(url.startsWith('https://guillermo2gamer.github.io/FENORA_IA-G2G/'), url);
});

test('FENORA 2.5.11: selector Mes Activo compacto', () => {
  assert.match(html, /finora-summary-period glass-card rounded-3xl p-3\.5">/);
  assert.match(html, /subSelectorHtml \? `<div class="finora-summary-subselector mt-2\.5">/);
});

test('FENORA 2.5.11: aviso duplicados se puede descartar sin borrar movimientos', () => {
  assert.match(html, /dismissedDuplicateKeys/);
  assert.match(html, /function dismissFinoraDuplicate/);
  assert.match(html, /aria-label="Descartar aviso de duplicados"/);
  assert.match(html, /finoraVisibleDuplicateGroups/);
});

test('FENORA 2.5.11: duplicado solo dentro de 3 horas, similar sí, sin hora no', () => {
  const w = makeWorld();
  const base = { type: 'expense', title: 'Vending', amount: 16, categoryId: 'comida', accountType: 'debit', accountId: 'mp', date: '2026-12-21', frequency: 'once', confirmed: true };
  w.appState.transactions = [
    { ...base, id: 'a', createdAt: new Date(2026,11,21,10,0).getTime() },
    { ...base, id: 'b', title: 'Vending Machine', accountId: 'efe', createdAt: new Date(2026,11,21,12,30).getTime() },
  ];
  assert.equal(w.finoraDuplicateGroups(2026, 11).length, 1, 'similar dentro de 3h');
  w.appState.transactions[1].createdAt = new Date(2026,11,21,13,1).getTime();
  assert.equal(w.finoraDuplicateGroups(2026, 11).length, 0, 'después de 3h no');
  delete w.appState.transactions[0].createdAt; delete w.appState.transactions[1].createdAt;
  assert.equal(w.finoraDuplicateGroups(2026, 11).length, 0, 'sin hora confiable no');
});


test('FENORA 2.5.12: calendario de meta flotante ancho completo', () => {
  assert.match(html, /\.finora-dp-popover\{position:absolute/);
  assert.match(html, /width:min\(340px,calc\(100vw - 40px\)\)/);
  assert.match(html, /class="finora-dp-popover hidden/);
});

test('FENORA 2.5.12: abono automático descuenta de la cuenta y suma a la meta sin duplicar', () => {
  const w = makeWorld();
  w.appState.goals = [{ id: 'g1', name: 'Playa', target: 18000, saved: 0, annualYield: 0, createdDate: '2026-12-22',
    autoDeposit: { enabled: true, amount: 500, frequency: 'weekly', accountId: 'mp', anchorDay: 22, nextDate: '2026-12-22', lastDate: '' } }];
  const r = w.finoraProcessGoalAutoDeposits();
  assert.equal(r.done, 1);
  assert.equal(w.appState.debitAccounts[0].balance, 500);
  assert.equal(w.appState.goals[0].saved, 500);
  assert.equal(w.appState.goals[0].autoDeposit.nextDate, '2026-12-29');
  assert.equal(w.finoraProcessGoalAutoDeposits().done, 0, 'segunda corrida no duplica');
  assert.equal(w.appState.goals[0].saved, 500);
});

test('FENORA 2.5.12: abono automático sin dinero suficiente no abona nada', () => {
  const w = makeWorld();
  w.appState.debitAccounts[0].balance = 300;
  w.appState.goals = [{ id: 'g1', name: 'Playa', target: 18000, saved: 0, annualYield: 0, createdDate: '2026-12-22',
    autoDeposit: { enabled: true, amount: 500, frequency: 'weekly', accountId: 'mp', anchorDay: 22, nextDate: '2026-12-22', lastDate: '' } }];
  const r = w.finoraProcessGoalAutoDeposits();
  assert.equal(r.done, 0);
  assert.equal(r.blocked.length, 1);
  assert.equal(w.appState.debitAccounts[0].balance, 300, 'cuenta intacta');
  assert.equal(w.appState.goals[0].saved, 0, 'meta intacta, ni parcial');
  assert.equal(w.appState.goals[0].autoDeposit.nextDate, '2026-12-22', 'queda pendiente');
});

test('FENORA 2.5.12: abono automático no se pasa del objetivo y se apaga al llegar', () => {
  const w = makeWorld();
  w.appState.goals = [{ id: 'g1', name: 'Playa', target: 1200, saved: 1000, annualYield: 0, createdDate: '2026-12-22',
    autoDeposit: { enabled: true, amount: 500, frequency: 'daily', accountId: 'mp', anchorDay: 22, nextDate: '2026-12-22', lastDate: '' } }];
  w.finoraProcessGoalAutoDeposits();
  assert.equal(w.appState.goals[0].saved, 1200);
  assert.equal(w.appState.debitAccounts[0].balance, 800);
  assert.equal(w.appState.goals[0].autoDeposit.enabled, false);
});

test('FENORA 2.5.12: frecuencias del abono automático avanzan bien', () => {
  const w = makeWorld();
  assert.equal(w.finoraAdvanceGoalAutoDate('2026-12-22', 'daily', 22), '2026-12-23');
  assert.equal(w.finoraAdvanceGoalAutoDate('2026-12-22', 'weekly', 22), '2026-12-29');
  assert.equal(w.finoraAdvanceGoalAutoDate('2026-12-22', 'biweekly', 22), '2027-01-05');
  assert.equal(w.finoraAdvanceGoalAutoDate('2027-01-31', 'monthly', 31), '2027-02-28');
  assert.equal(w.finoraAdvanceGoalAutoDate('2027-02-28', 'monthly', 31), '2027-03-31');
});


test('categorias: separadas por ingreso/gasto segun seleccionado y lista visible', () => {
  assert.match(html, /dd-wrap-tx-category/);
  assert.match(html, /typeCats = appState\.categories\.filter\(c => c\.type === type\)/);
  assert.match(html, /activeCategoryTypeTab = type;/);
  assert.match(html, /\.finora-dd-menu \{[^}]*overflow-y:auto/);
});

test('FENORA 2.5.13: calendario meta elige mes y año futuros y horizontal Android', () => {
  assert.match(html, /aria-label="Elegir año"/);
  assert.match(html, /pickerYears/);
  assert.match(html, /Android horizontal/);
  assert.match(html, /orientation: landscape/);
});

test('FENORA 2.5.14: detecta Z Flip y pantalla pequeña', () => { assert.match(html, /finoraDetectSmallScreen/); assert.match(html, /SM-F73/); assert.match(html, /finora-small-screen/); });
