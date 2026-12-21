import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getNotificationAlerts, selectDuePushAlerts, pushKeyForAlert, pruneSentMap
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
