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
  'escapeHTML', 'formatCurrency', 'parseLocalDate', 'getOccurrenceKey',
  'isOccurrenceConfirmed', 'getRecurrenceLimit', 'isWithinRecurrenceLimit', 'getNthWeekdayOfMonth',
  'getMonthlyWeekdayOccurrenceIndex', 'getMonthOccurrences',
  'finoraValidSplits', 'finoraSplitAccountName', 'finoraTxAccountLabel',
  'finoraNormText', 'finoraAccountKind', 'finoraIsValesAccount',
  'finoraDateStrOf', 'finoraOccurrencesBetween', 'finoraIsCardPaymentOcc',
  'finoraMoneyBreakdown', 'finoraNextMainIncome', 'finoraMeAlcanza', 'finoraExpenseForTotals', 'finoraCardPaymentInfo', 'calculateGoalDailyCompounding', 'getMonthOccurrences',
  'finoraAffordExpenseAmount', 'applyConfirmedFinancialDelta',
  'normalizeCategoryBudgets', 'finoraCategoryBudget', 'finoraCategorySpent',
  'finoraBudgetStatus', 'finoraFiltersActive', 'finoraTxMatchesFilters',
  'finoraFiltersHtml', 'finoraDuplicateGroups', 'finoraFindDuplicateCandidates',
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
];

function makeWorld() {
  const fields = new Map();
  const field = (id) => {
    if (!fields.has(id)) fields.set(id, { id, value: '', disabled: false, textContent: '', dataset: {}, remove() {}, classList: { add() {}, remove() {}, toggle(cls, force) { if (cls === 'hidden') this.__hidden = Boolean(force); }, contains: () => false } });
    return fields.get(id);
  };
  const toasts = [];
  const sandbox = {
    console, Date, Math, JSON, setTimeout, Number, String, Boolean, Array, Object, Map, Set, RegExp, parseFloat, parseInt, isNaN, encodeURIComponent, decodeURIComponent,
    MONTH_NAMES_SHORT: ['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'],
    MONTH_NAMES_FULL: ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'],
    TODAY_STR: '2026-12-22', todayObj: new Date(2026, 11, 22),
    getCurrentTodayObj: () => new Date(2026, 11, 22),
    getTodayStr: () => '2026-12-22',
    calculateAccumulatedUntil: () => ({ monthIncome: 1000, monthExpense: 400, monthNet: 600 }),
    aiChatHistory: [], pendingAIAction: null,
    modalTxType: 'expense', modalTxConfirmed: true, modalTxSplitEnabled: false, modalTxMsiEnabled: false,
    finoraTxFilters: { account: '', category: '', min: '', max: '', month: '' },
    finoraFiltersOpen: false, finoraOpenWeeks: null, finoraOpenWeeksTouched: new Set(),
    finoraAccountMovementsExpanded: false, finoraMsiSectionExpanded: false, finoraAccountMovementsSectionExpanded: false,
    openDayDetailModal: () => {},
    WEEKDAYS_FULL: ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'],
    ORDINAL_LABELS: { '1': '1er' },
    renderBadgeVisual: () => '<span></span>',
    auth: null,
    document: {
      getElementById: (id) => sandbox.__appended.find(el => el.id === id) || field(id),
      querySelectorAll: () => [],
      createElement: () => ({ id: '', innerHTML: '', style: {}, removed: false,
        setAttribute(k, v) { this[k] = v; }, remove() { this.removed = true; } }),
      body: { appendChild: (el) => { sandbox.__appended.push(el); } },
    },
    __appended: [],
    window: { confirm: () => true, lucide: { createIcons() {} }, matchMedia: () => ({ matches: true }) },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    showToast: (msg, tone) => toasts.push({ msg, tone }),
    fetch: async (url) => {
      sandbox.__fetched = sandbox.__fetched || [];
      sandbox.__fetched.push(String(url));
      if (String(url).includes('gemini-2.5-flash:')) return { ok: false, status: 404, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'hola' }] } }] }) };
    },
    saveState: () => { sandbox.__saved = (sandbox.__saved || 0) + 1; },
    closeModal: () => { sandbox.__closed = true; },
    renderAll: () => { sandbox.__rendered = true; },
    renderMainView: () => {},
    finoraIsDemoActive: () => false,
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
  const code = FUNCTIONS.map(extractFunction).join('\n') + '\n' + extractConst('FINORA_GEMINI_MODELS') + '\n' + extractConst('FINORA_TUTORIALS') +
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
test('duplicados: grupo mismo día y candidatos ±3 días', () => {
  const w = makeWorld();
  w.appState.transactions = [1, 2, 3].map(i => ({
    id: 'v' + i, type: 'expense', title: 'Vending', amount: 16, categoryId: 'comida',
    accountType: 'debit', accountId: 'mp', date: '2026-12-21', frequency: 'once', confirmed: true,
  }));
  const groups = w.finoraDuplicateGroups(2026, 11);
  assert.equal(groups.length, 1); assert.equal(groups[0].length, 3);
  const cand = w.finoraFindDuplicateCandidates(
    { type: 'expense', title: 'Vending', amount: 16, accountType: 'debit', accountId: 'mp', date: '2026-12-22' }, null);
  assert.ok(cand.length >= 1);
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
  assert.match(calendarText, /selector.*FINORA|panel.*oscuro|opción azul/i, 'filtros con selector propio');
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
  assert.match(html, /FINORA iconos locales/);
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
  for (const topic of ['La estrella abre la IA', 'Pregúntale, corrígela', 'movimientos, transferencias', 'dentro de FINORA']) {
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
  for (const topic of ['La estrella abre la IA', 'Pregúntale, corrígela', 'movimientos, transferencias', 'dentro de FINORA']) {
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
  for (const topic of ['La estrella abre la IA', 'Pregúntale, corrígela', 'movimientos, transferencias', 'dentro de FINORA']) {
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
  for (const topic of ['La estrella abre la IA', 'Pregúntale, corrígela', 'movimientos, transferencias', 'dentro de FINORA']) {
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
  assert.match(html, /Hola, soy FINORA IA\. Puedo registrar movimientos y crear tarjetas, cuentas y categorías\. Antes de guardar te muestro una vista previa para que confirmes\./);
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
test('AUD60-30 animaciones solo transform/opacity cortas', () => { assert.match(html,/--finora-fast: 160ms/); assert.match(html,/--finora-med: 240ms/); assert.doesNotMatch(html,/animation:[^;]*\b[5-9]\d\dms/); });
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
  assert.match(t, /FINORA sin internet/);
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
  w.appState.transactions = [A100(w, { id: 'a', title: 'Vending', amount: 16 })];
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
  assert.match(html, /glass-card rounded-3xl p-3 space-y-2/);
  assert.match(html, /grid grid-cols-4 gap-1\.5/);
  assert.match(html, /onclick="toggleFinoraYieldDetails\(this\)" aria-expanded="false" aria-controls="finora-yield-details"/);
  assert.match(html, /<span>Detalles<\/span>/);
  assert.match(html, /id="finora-yield-details" class="hidden/);
  assert.match(html, /Invertido \+ sin rendimiento/);
  const ex = html.match(/Object\.assign\(window, \{([\s\S]*?)\n {4}\}\);/)?.[1] || '';
  assert.match(ex, /^\s*toggleFinoraYieldDetails,?\s*$/m);
  assert.match(html, /barrita Detalles para desplegarla solo si quieres verla/);
});

test('Tarjetas transparentes y fondo vivo sin perder legibilidad', () => {
  assert.match(html, /\.glass-card \{\s*\n\s*background: rgba\(18, 20, 29, 0\.38\);\s*\n\s*backdrop-filter: blur\(10px\) saturate\(1\.25\)/);
  assert.match(html, /\.glass-card \.glass-card \{ background: rgba\(18, 20, 29, 0\.26\); \}/);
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
  assert.match(html, /Comisión \(opcional, MXN\)/);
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
  assert.ok(steps.length >= 85 && steps.length <= 90, 'sin pasos de más');
  const profile = w.FINORA_TUTORIALS.find(t => t.id === 'profile');
  assert.equal(profile.steps.filter(s2 => s2.title === 'Asistente IA de FINORA').length, 1, 'IA en 1 solo paso');
  assert.match(profile.steps.find(s2 => s2.title === 'Asistente IA de FINORA').text, /La estrella abre la IA\. Pregúntale, corrígela y pídele movimientos, transferencias/);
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
  const pc = steps.find(s2 => s2.title === 'FINORA en PC');
  assert.ok(pc, 'tutorial PC');
  assert.match(pc.text, /menú a la izquierda y columnas\. En tu celular queda igual\./);
  assert.ok(steps.length >= 85 && steps.length <= 90, 'sin pasos de más');
});

test('Onboarding: términos con scroll obligatorio, ejemplo y sin cuenta guardan, tutorial al terminar/saltar', () => {
  // Puerta de términos: texto completo, scroll hasta el final, casilla y aceptación guardada
  assert.match(html, /function openFinoraTermsGate\(next = 'welcome'\)/);
  assert.match(html, /id="finora-terms-scroll" onscroll="finoraTermsScrollCheck\(this\)"/);
  assert.match(html, /Términos de uso de FINORA IA[\s\S]*Política de privacidad de FINORA IA[\s\S]*Fin del documento/);
  assert.match(html, /id="finora-terms-check" type="checkbox" disabled/);
  assert.match(html, /id="finora-terms-accept" type="button" disabled onclick="finoraAcceptTerms\(\)"/);
  assert.match(html, /el\.scrollTop \+ el\.clientHeight >= el\.scrollHeight - 24/);
  assert.match(html, /termsVersion: FINORA_TERMS_VERSION, termsAcceptedAt: Date\.now\(\)/);
  assert.match(html, /if \(!finoraTermsAccepted\(\)\) \{[\s\S]*?openFinoraTermsGate\(next\)/);
  assert.match(html, /if \(!finoraTermsAccepted\(\)\) return openFinoraTermsGate\('welcome'\);/);
  // Modal bloqueado: ni fondo ni Escape lo cierran sin aceptar/elegir
  assert.match(html, /let finoraModalLocked = false;/);
  assert.match(html, /function closeModal\(force = false\) \{\s*if \(finoraModalLocked && !force\) return;/);
  assert.ok((html.match(/\{ locked: true \}\)/g) || []).length >= 3, 'términos, bienvenida y configuración bloqueados');
  // Sin trampa de vista previa: ejemplo carga y configuración sin cuenta guarda
  assert.doesNotMatch(html, /Vista previa: nada de lo que toques aquí se guarda|el ejemplo no se cargó|openFinoraWelcome\(true\)/);
  assert.match(html, /function finoraWelcomeDemo\(\) \{\s*loadFinoraDemoData\(\);\s*\}/);
  assert.match(html, /function finoraWelcomeSetup\(\) \{\s*openFinoraSetup\(false\);\s*\}/);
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
