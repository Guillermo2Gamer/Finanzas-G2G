import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getNotificationAlerts, selectDuePushAlerts, pushKeyForAlert, pruneSentMap,
  getFcmTokenEntries, buildFcmMessage, isDeadFcmErrorCode
} from './push-sender.mjs';

const NOW = new Date(2026, 11, 21, 10, 0, 0); // 21 dic 2026, 10:00 hora México
const baseState = (over = {}) => ({
  transactions: [], creditCards: [], reminders: [],
  confirmedOccurrences: {}, dismissedNotificationKeys: {},
  notificationAdvanceDays: 3, ...over
});

test('vencido pendiente avisa; confirmado y descartado no', () => {
  const state = baseState({
    transactions: [
      { id: 'a', title: 'Pago tarjeta Nu', type: 'expense', amount: 100, date: '2026-12-18', frequency: 'once', confirmed: false },
      { id: 'b', title: 'Renta', type: 'expense', amount: 200, date: '2026-12-18', frequency: 'once', confirmed: true },
      { id: 'c', title: 'Internet', type: 'expense', amount: 300, date: '2026-12-18', frequency: 'once', confirmed: false }
    ],
    dismissedNotificationKeys: { 'tx:c:2026-12-18': '2026-12-18' }
  });
  const alerts = getNotificationAlerts(state, NOW);
  assert.deepEqual(alerts.overdue.map(a => a.dismissKey), ['tx:a:2026-12-18']);
});

test('próximo según anticipación: 3 días sí, 7 días no con anticipación 3', () => {
  const state = baseState({
    transactions: [
      { id: 'a', title: 'En 3', type: 'expense', amount: 1, date: '2026-12-24', frequency: 'once' },
      { id: 'b', title: 'En 7', type: 'expense', amount: 1, date: '2026-12-28', frequency: 'once' }
    ]
  });
  const alerts = getNotificationAlerts(state, NOW);
  assert.deepEqual(alerts.upcoming.map(a => a.dismissKey), ['tx:a:2026-12-24']);
  const alerts7 = getNotificationAlerts({ ...state, notificationAdvanceDays: 7 }, NOW);
  assert.equal(alerts7.upcoming.length, 2);
});

test('recordatorio: vencido y hoy con hora pasada empujan; hoy futuro no', () => {
  const state = baseState({
    reminders: [
      { id: 'r1', title: 'Ayer', date: '2026-12-20', time: '09:00', done: false },
      { id: 'r2', title: 'Hoy temprano', date: '2026-12-21', time: '09:00', done: false },
      { id: 'r3', title: 'Hoy tarde', date: '2026-12-21', time: '18:00', done: false }
    ]
  });
  const alerts = getNotificationAlerts(state, NOW);
  const due = selectDuePushAlerts(alerts, {});
  assert.deepEqual(due.map(a => a.customId).sort(), ['r1', 'r2']);
});

test('dedupe: lo ya enviado en esa sección no se repite; otra sección sí', () => {
  const state = baseState({
    transactions: [{ id: 'a', title: 'Pago', type: 'expense', amount: 1, date: '2026-12-24', frequency: 'once' }]
  });
  const alerts = getNotificationAlerts(state, NOW);
  const due = selectDuePushAlerts(alerts, {});
  assert.equal(due.length, 1);
  const sent = { [pushKeyForAlert(due[0])]: '2026-12-21' };
  assert.equal(selectDuePushAlerts(alerts, sent).length, 0);
  const tomorrow = getNotificationAlerts(state, new Date(2026, 11, 23, 10, 0, 0));
  assert.equal(selectDuePushAlerts(tomorrow, sent).length, 1);
});

test('tarjeta no duplica fecha límite si ya hay pago ese día', () => {
  const state = baseState({
    creditCards: [{ id: 'cc1', name: 'Open', used: 1500, cutDay: 1, payDay: 24 }],
    transactions: [{ id: 'a', title: 'Pago tarjeta Open', type: 'expense', amount: 300, date: '2026-12-24', frequency: 'once' }]
  });
  const alerts = getNotificationAlerts(state, NOW);
  const titles = alerts.upcoming.map(a => a.title);
  assert.ok(!titles.some(t => t.includes('Fecha límite')));
  assert.ok(titles.some(t => t.includes('Pago tarjeta Open')));
});

test('recurrente mensual con límite 5 no genera sexta ocurrencia', () => {
  const state = baseState({
    notificationAdvanceDays: 7,
    transactions: [{ id: 'a', title: 'Pago tarjeta Open', type: 'expense', amount: 300, date: '2027-01-04', frequency: 'monthly', recurrenceLimit: 5 }]
  });
  const may = getNotificationAlerts(state, new Date(2027, 4, 1, 10, 0, 0));
  assert.equal(may.upcoming.length, 1);
  const june = getNotificationAlerts(state, new Date(2027, 5, 1, 10, 0, 0));
  assert.equal(june.upcoming.length + june.today.length + june.tomorrow.length, 0);
});

test('pruneSentMap poda claves viejas', () => {
  const sent = { vieja: '2026-01-01', nueva: '2026-12-20', mala: 'x' };
  assert.deepEqual(pruneSentMap(sent, NOW), { nueva: '2026-12-20' });
});

// ---------- Claves VAPID generadas por el emisor (mock Firestore) ----------
import { ensureVapidKeys } from './push-sender.mjs';

function mockDb(seed = {}) {
  const store = new Map(Object.entries(seed));
  const refFor = (path) => ({ path });
  const snapFor = (path) => ({
    exists: store.has(path),
    data: () => store.get(path)
  });
  return {
    store,
    collection: (name) => ({ doc: (id) => refFor(`${name}/${id}`) }),
    async runTransaction(fn) {
      // Reintenta como Firestore si create() choca con un doc ya creado.
      for (let attempt = 0; attempt < 3; attempt++) {
        const writes = [];
        const tx = {
          get: async (ref) => snapFor(ref.path),
          create: (ref, data) => {
            if (store.has(ref.path)) { const e = new Error('already-exists'); e.code = 6; throw e; }
            writes.push(() => store.set(ref.path, data));
          },
          set: (ref, data, opts) => writes.push(() =>
            store.set(ref.path, opts?.merge ? { ...(store.get(ref.path) || {}), ...data } : data))
        };
        try {
          const result = await fn(tx);
          writes.forEach(w => w());
          return result;
        } catch (err) {
          if (err && err.code === 6 && attempt < 2) continue;
          throw err;
        }
      }
    }
  };
}
// configRef.set fuera de transacción (override por secreto)
function withConfigSet(db) {
  const orig = db.collection.bind(db);
  db.collection = (name) => ({
    doc: (id) => {
      const ref = orig(name).doc(id);
      ref.set = async (data, opts) => {
        db.store.set(ref.path, opts?.merge ? { ...(db.store.get(ref.path) || {}), ...data } : data);
      };
      return ref;
    }
  });
  return db;
}

test('VAPID: primera corrida genera y persiste; segunda reusa el mismo par', async () => {
  const db = withConfigSet(mockDb());
  let generated = 0;
  const generateKeys = () => { generated++; return { publicKey: 'PUB1', privateKey: 'PRIV1' }; };
  const first = await ensureVapidKeys(db, { generateKeys });
  assert.equal(first.source, 'generada');
  assert.equal(db.store.get('pushState/_vapid').privateKey, 'PRIV1');
  assert.equal(db.store.get('pushConfig/public').vapidPublicKey, 'PUB1');
  const second = await ensureVapidKeys(db, { generateKeys });
  assert.equal(second.source, 'firestore');
  assert.equal(second.publicKey, 'PUB1');
  assert.equal(generated, 1);
});

test('VAPID: carrera entre dos corridas deja un solo par consistente', async () => {
  const db = withConfigSet(mockDb());
  const origTx = db.runTransaction.bind(db);
  let raced = false;
  db.runTransaction = async (fn) => {
    if (!raced) {
      raced = true;
      // Otra corrida gana y guarda su par antes de que esta cree el suyo.
      db.store.set('pushState/_vapid', { privateKey: 'PRIV-OTRA', publicKey: 'PUB-OTRA' });
      db.store.set('pushConfig/public', { vapidPublicKey: 'PUB-OTRA' });
    }
    return origTx(fn);
  };
  const result = await ensureVapidKeys(db, {
    generateKeys: () => ({ publicKey: 'PUB-MIA', privateKey: 'PRIV-MIA' })
  });
  assert.equal(result.publicKey, 'PUB-OTRA');
  assert.equal(db.store.get('pushConfig/public').vapidPublicKey, 'PUB-OTRA');
});

test('VAPID: override por secreto publica su clave pública', async () => {
  const db = withConfigSet(mockDb());
  const result = await ensureVapidKeys(db, {
    envPrivateKey: 'PRIV-SEC', envPublicKey: 'PUB-SEC',
    generateKeys: () => { throw new Error('no debe generar'); }
  });
  assert.equal(result.source, 'secreto');
  assert.equal(db.store.get('pushConfig/public').vapidPublicKey, 'PUB-SEC');
  assert.equal(db.store.has('pushState/_vapid'), false);
});

test('FCM: tokens Android válidos, mensaje data y limpieza de muertos', () => {
  const entries = getFcmTokenEntries({ fcmTokens: {
    a: { token: 'x'.repeat(40), platform: 'android' },
    b: { token: 'corto' }, c: null, d: { platform: 'android' }
  }});
  assert.deepEqual(entries.map(([id]) => id), ['a']);
  assert.deepEqual(getFcmTokenEntries(null), []);
  const msg = buildFcmMessage({ title: 'FINORA IA — Avisos', body: 'Hoy toca pagar: Nu ($100)', tag: 'finora-push-alerts' }, ['tok']);
  assert.deepEqual(msg.tokens, ['tok']);
  assert.equal(msg.data.body, 'Hoy toca pagar: Nu ($100)');
  assert.equal(msg.android.priority, 'high');
  assert.equal(isDeadFcmErrorCode('messaging/registration-token-not-registered'), true);
  assert.equal(isDeadFcmErrorCode('messaging/internal-error'), false);
});
