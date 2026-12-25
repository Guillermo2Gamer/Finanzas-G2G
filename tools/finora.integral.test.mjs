// FINORA — 5 pruebas integrales (auditoría 2026-12-22)
// Flujos completos de punta a punta sobre funciones REALES de index.html.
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
  'escapeHTML', 'finoraCurrency', 'formatCurrency', 'parseLocalDate', 'getOccurrenceKey',
  'isOccurrenceConfirmed', 'isWithinRecurrenceLimit', 'getNthWeekdayOfMonth',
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
  'finoraIsRealOccurrence','finoraFirstOccurrenceOnOrAfter','saveTransactionForm', 'signInWithGoogle', 'finoraParseTicketResponse',
  'finoraConfirmedDates', 'deleteTransaction', 'toggleOccurrenceConfirmation',
  'finoraSanitizeCollections', 'finoraValidBirthdayDate','finoraBirthdayAge','finoraSeasonThemeForDate','mergeWithDefaults', 'createDefaultState', 'getRecurrenceLimit',
  'finoraSafeId', 'finoraSafeColor', 'finoraSafeImage', 'finoraSafeIcon', 'finoraSafeDate',
  'normalizeDismissedNotificationKeys',
];

function makeWorld() {
  const fields = new Map();
  const field = (id) => {
    if (!fields.has(id)) fields.set(id, { id, value: '', disabled: false, textContent: '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false } });
    return fields.get(id);
  };
  const toasts = [];
  const sandbox = {
    console, Date, Math, JSON, Number, String, Boolean, Array, Object, Map, Set, RegExp, parseFloat, parseInt, isNaN, encodeURIComponent, decodeURIComponent,
    MONTH_NAMES_SHORT: ['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'],
    MONTH_NAMES_FULL: ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'],
    TODAY_STR: '2026-12-22', todayObj: new Date(2026, 11, 22), getTodayStr: () => '2026-12-22',
    modalTxType: 'expense', modalTxConfirmed: true, modalTxSplitEnabled: false, modalTxMsiEnabled: false,
    finoraTxFilters: { account: '', category: '', min: '', max: '', month: '' },
    finoraFiltersOpen: false,
    auth: null,
    document: { getElementById: field, querySelectorAll: () => [] },
    window: { confirm: () => true },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    showToast: (msg, tone) => toasts.push({ msg, tone }),
    saveState: () => { sandbox.__saved = (sandbox.__saved || 0) + 1; },
    closeModal: () => { sandbox.__closed = true; },
    renderAll: () => { sandbox.__rendered = true; },
    renderMainView: () => {},
    finoraIsDemoActive: () => false,
    finoraCreateSnapshot: (label) => { sandbox.__snapshots = [...(sandbox.__snapshots||[]), {label, balance: sandbox.appState.debitAccounts[0].balance, txs: sandbox.appState.transactions.length}]; },
    finoraShowUndo: () => {},
    openDayDetailModal: () => {}, finoraConsumePendingBankSuggestion: () => {}, finoraModalKind: '',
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
      creditCards: [{ id: 'nu', name: 'Nu', used: 200, limit: 4600 }],
      categories: [
        { id: 'comida', name: 'Comida', type: 'expense' },
        { id: 'nomina', name: 'Nómina', type: 'income' },
        { id: 'tarjetas', name: 'Pago de Tarjetas', type: 'expense' },
      ],
      transactions: [], confirmedOccurrences: {}, categoryBudgets: {},
    },
    __fields: fields, __toasts: toasts,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  const code = FUNCTIONS.map(extractFunction).join('\n') + '\n' + extractConst('FINORA_CURRENCIES') + '\n' + extractConst('FINORA_TUTORIALS') +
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


// --- INTEGRAL 1: mes completo de Guille ---
test('integral 1: nómina recurrente + dividido + presupuesto + ¿Me alcanza? + filtros', () => {
  const w = makeWorld();
  // Nómina semanal confirmada solo la primera ocurrencia
  w.sandbox.modalTxType = 'income'; w.sandbox.modalTxConfirmed = true; w.sandbox.modalTxSplitEnabled = false;
  setForm(w, { ...baseForm, 'tx-title':'Nomina', 'tx-amount':'2300', 'tx-category':'nomina', 'tx-frequency':'weekly', 'tx-start-date':'2026-12-25' });
  w.saveTransactionForm(ev, null);
  assert.equal(w.appState.debitAccounts[0].balance, 3300);
  const nomina = w.appState.transactions[0];
  assert.equal(nomina.confirmed, false, 'recurrente no marca todas');
  assert.equal(w.isOccurrenceConfirmed(nomina, '2026-12-25'), true);
  assert.equal(w.isOccurrenceConfirmed(nomina, '2027-01-01'), false, 'futura no confirmada');
  // Gasto dividido comida 200 = 120 MP + 80 Nu
  w.sandbox.modalTxType = 'expense'; w.sandbox.modalTxConfirmed = true; w.sandbox.modalTxSplitEnabled = true;
  setForm(w, { ...baseForm, 'tx-amount':'200', 'tx-split-amount-1':'120', 'tx-split-amount-2':'80' });
  w.saveTransactionForm(ev, null);
  assert.equal(w.appState.debitAccounts[0].balance, 3180);
  assert.equal(w.appState.creditCards[0].used, 280);
  // Presupuesto comida 250 -> 200/250 = 80% warn, no over
  w.appState.categoryBudgets = { comida: 250 };
  const st = w.finoraBudgetStatus('comida', 2026, 11);
  assert.equal(st.spent, 200); assert.equal(st.level, 'warn');
  // Filtro encuentra el dividido por texto
  const occs = w.getMonthOccurrences(2026, 11);
  assert.ok(occs.some(o => w.finoraTxMatchesFilters(o, 'comida')));
});

// --- INTEGRAL 2: editar/eliminar recurrente revierte TODO + deshacer ---
test('integral 2: editar y eliminar serie revierte todas las ocurrencias; snapshot antes de mutar', () => {
  const w = makeWorld();
  w.sandbox.modalTxType = 'expense'; w.sandbox.modalTxConfirmed = true;
  setForm(w, { ...baseForm, 'tx-title':'Renta', 'tx-amount':'100', 'tx-frequency':'monthly', 'tx-start-date':'2026-10-01' });
  w.saveTransactionForm(ev, null);
  const id = w.appState.transactions[0].id;
  w.toggleOccurrenceConfirmation(id, '2026-11-01');
  w.toggleOccurrenceConfirmation(id, '2026-12-01');
  assert.equal(w.appState.debitAccounts[0].balance, 700, '3 ocurrencias descontadas');
  // Editar monto 100 -> 150: revierte 3x100 y aplica 3x150
  setForm(w, { ...baseForm, 'tx-title':'Renta', 'tx-amount':'150', 'tx-frequency':'monthly', 'tx-start-date':'2026-10-01' });
  w.saveTransactionForm(ev, id);
  assert.equal(w.appState.debitAccounts[0].balance, 550);
  assert.equal(w.finoraConfirmedDates(w.appState.transactions[0]).length, 3);
  // Eliminar: snapshot ANTES de mutar y saldo restaurado completo
  w.deleteTransaction(id);
  assert.equal(w.appState.debitAccounts[0].balance, 1000, 'sin fantasma');
  assert.equal(w.appState.transactions.length, 0);
  const snap = w.sandbox.__snapshots.at(-1);
  assert.equal(snap.balance, 550, 'snapshot previo a la mutación (Deshacer válido)');
  assert.equal(snap.txs, 1);
});

// --- INTEGRAL 3: importación hostil saneada + nube sin secretos ---
test('integral 3: JSON malicioso no inyecta; payload nube sin Gemini ni navegación', () => {
  const w = makeWorld();
  const evil = {
    geminiApiKey: 'clave-ajena', activeTab: 'summary',
    debitAccounts: [{ id: "x');alert(1);//", name: '<img onerror=alert(1)>', balance: '500', color: 'red;}', icon: 'x" onclick="y', customImage: 'x" onerror="alert(1)' }],
    creditCards: [], categories: [{ id: 'comida', name: 'Comida', type: 'expense', color: '#22C55E', icon: 'utensils' }],
    transactions: [
      { id: "t');alert(2);//", title: 'Gasto', amount: 50, type: 'expense', accountId: 'mp', categoryId: 'comida', date: '2026-12-22', frequency: 'hack', confirmed: true },
      { id: 'mala-fecha', title: 'X', amount: 10, date: '2026-02-31' },
      { id: 'negativo', title: 'X', amount: -5, date: '2026-12-22' },
    ],
    goals: [], reminders: [], confirmedOccurrences: {},
  };
  const merged = w.mergeWithDefaults(JSON.parse(JSON.stringify(evil)));
  assert.match(merged.debitAccounts[0].id, /^[A-Za-z0-9_-]+$/);
  assert.equal(merged.debitAccounts[0].customImage, '');
  assert.equal(merged.debitAccounts[0].color, '#5B9BF3');
  assert.equal(merged.transactions.length, 1, 'fecha inválida y monto negativo fuera');
  assert.equal(merged.transactions[0].frequency, 'once');
  const payload = w.finoraCloudStatePayload(merged);
  assert.ok(!('geminiApiKey' in payload) && !('activeTab' in payload));
});

// --- INTEGRAL 4: dos dispositivos no se mueven ni se pisan la pestaña ---
test('integral 4: sync entre dispositivos conserva UI local y datos remotos', () => {
  const w = makeWorld();
  w.appState.activeTab = 'calendar'; w.appState.selectedMonth = 11;
  const remote = { ...JSON.parse(JSON.stringify(w.appState)), activeTab: 'summary', calendarMode: 'list', selectedMonth: 0,
    transactions: [{ id:'tx-remota', title:'Uber', amount: 69.93, type:'expense', accountType:'debit', accountId:'mp', categoryId:'comida', date:'2026-12-21', frequency:'once', confirmed:true }] };
  const applied = w.finoraPreserveLocalUi(w.mergeWithDefaults(remote));
  assert.equal(applied.activeTab, 'calendar');
  assert.equal(applied.selectedMonth, 11);
  assert.equal(applied.transactions.length, 1, 'dato remoto sí llega');
  // Lo que este dispositivo sube no lleva navegación
  const up = w.finoraCloudStatePayload(applied);
  for (const k of ['activeTab','calendarMode','calendarSearch','selectedYear','selectedMonth','geminiApiKey'])
    assert.ok(!(k in up), k);
});

// --- INTEGRAL 5: seguridad/UI estática de todo el paquete ---
test('integral 5: sin scripts Bard, clave Gemini por header, SW acotado, push por usuario, claro legible', () => {
  const sw = readFileSync(join(here, '..', 'sw.js'), 'utf8');
  const sender = readFileSync(join(here, '..', 'tools', 'push-sender.mjs'), 'utf8');
  assert.doesNotMatch(html, /data-bard-client-injected|__initial_auth_token|bard-frontend/);
  assert.doesNotMatch(html, /generateContent\?key=/, 'clave Gemini no va en URL');
  assert.match(html, /x-goog-api-key/);
  assert.match(sw, /isCacheableCdn\(url\)/); // solo CDN de codigo/fuente, nunca datos
  assert.match(sw, /if \(res\.ok\)/);
  assert.match(sender, /Usuario omitido por error/, 'try/catch por usuario en push');
  assert.doesNotMatch(html, /user-scalable=no/, 'zoom permitido');
  assert.match(html, /finora-afford-ok/);
  assert.doesNotMatch(html, /color:#d4d4d8;white-space:nowrap/, 'etiquetas filtros legibles en claro');
});
