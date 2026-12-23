// FINORA IA — Emisor de avisos (GitHub Actions): Web Push + FCM Android.
// Lee el estado de cada usuario en Firestore (usuarios/{uid}.state),
// calcula los mismos avisos que la campana de FINORA y manda push a las
// suscripciones guardadas en pushSubscriptions/{uid}, aunque FINORA esté cerrada.
// Dedupe persistente en pushState/{uid}. Logs sin montos ni conceptos.
//
// Único secreto requerido (GitHub Actions):
//   FIREBASE_SERVICE_ACCOUNT  JSON de la service account (lectura Firestore + escritura pushState)
// El par VAPID lo genera el emisor en su primera corrida: la privada queda
// SOLO en Firestore pushState/_vapid (cerrado a clientes) y la pública en
// pushConfig/public, de donde FINORA la lee al suscribirse. VAPID_PRIVATE_KEY
// + VAPID_PUBLIC_KEY en el entorno siguen funcionando como override opcional.
//   VAPID_SUBJECT             mailto: o URL de contacto (no es secreto)
// Modo prueba: PUSH_TEST=1 manda "Notificación de prueba de FINORA".

export const OVERDUE_DAYS = 30;
export const TIME_ZONE = 'America/Mexico_City';

// ---------- Fechas (hora local de México, sin depender del TZ del runner) ----------
export function nowInMexicoCity(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }).formatToParts(date);
  const get = (t) => Number(parts.find(p => p.type === t).value);
  return new Date(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
}
export function dateOnly(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
export function dateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function addDays(d, days) { const c = dateOnly(d); c.setDate(c.getDate() + days); return c; }
export function diffDays(from, to) {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / 86400000);
}
export function parseLocalDate(str) {
  if (typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return null;
}
function shortDate(d) { return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }); }
export function formatCurrency(val) {
  const n = Number(val) || 0;
  return n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
}

// ---------- Ocurrencias (portado de index.html) ----------
function getNthWeekdayOfMonth(year, month, weekday, ordinal) {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  if (ordinal === 'last') {
    for (let d = daysInMonth; d >= 1; d--) if (new Date(year, month, d).getDay() === weekday) return d;
    return null;
  }
  const targetNth = parseInt(ordinal, 10) || 1;
  let count = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    if (new Date(year, month, d).getDay() === weekday) { count++; if (count === targetNth) return d; }
  }
  return null;
}
function getRecurrenceLimit(tx) {
  const limit = Number(tx?.recurrenceLimit);
  return Number.isInteger(limit) && limit >= 1 ? limit : null;
}
function isWithinRecurrenceLimit(tx, idx) {
  const limit = getRecurrenceLimit(tx);
  return limit === null || idx < limit;
}
function getMonthlyWeekdayOccurrenceIndex(tx, baseDate, occDate) {
  const weekday = Number.isInteger(Number(tx.monthlyWeekday)) ? Number(tx.monthlyWeekday) : baseDate.getDay();
  const ordinal = tx.monthlyOrdinal || '1';
  let index = -1, y = baseDate.getFullYear(), m = baseDate.getMonth();
  while (y < occDate.getFullYear() || (y === occDate.getFullYear() && m <= occDate.getMonth())) {
    const day = getNthWeekdayOfMonth(y, m, weekday, ordinal);
    if (day !== null) {
      const candidate = new Date(y, m, day);
      if (candidate >= baseDate) {
        index++;
        if (y === occDate.getFullYear() && m === occDate.getMonth()) return index;
      }
    }
    m++; if (m > 11) { m = 0; y++; }
  }
  return index;
}
function isOccurrenceConfirmed(state, tx, occurrenceDate) {
  const map = state.confirmedOccurrences || {};
  const key = `${tx.id}::${occurrenceDate}`;
  if (key in map) return Boolean(map[key]);
  return Boolean(tx.confirmed) && ((tx.frequency || 'once') === 'once' || occurrenceDate === tx.date);
}
export function getMonthOccurrences(state, year, month) {
  const results = [];
  const monthStart = new Date(year, month, 1);
  const monthEnd = new Date(year, month + 1, 0);
  for (const tx of state.transactions || []) {
    const freq = tx.frequency || 'once';
    const baseDate = parseLocalDate(tx.date || tx.startDate);
    if (!baseDate) continue;
    const push = (occDate) => {
      const occDateStr = dateStr(occDate);
      results.push({ ...tx, occurrenceDate: occDateStr, day: occDate.getDate(), isConfirmed: isOccurrenceConfirmed(state, tx, occDateStr) });
    };
    if (freq === 'once') {
      if (baseDate.getFullYear() === year && baseDate.getMonth() === month) push(baseDate);
    } else if (freq === 'monthly') {
      if (monthEnd >= baseDate) {
        const day = Math.min(baseDate.getDate(), monthEnd.getDate());
        const occDate = new Date(year, month, day);
        const idx = (year - baseDate.getFullYear()) * 12 + (month - baseDate.getMonth());
        if (occDate >= baseDate && isWithinRecurrenceLimit(tx, idx)) push(occDate);
      }
    } else if (freq === 'monthly_weekday') {
      if (monthEnd >= baseDate) {
        const weekday = Number.isInteger(Number(tx.monthlyWeekday)) ? Number(tx.monthlyWeekday) : baseDate.getDay();
        const day = getNthWeekdayOfMonth(year, month, weekday, tx.monthlyOrdinal || '1');
        if (day !== null) {
          const occDate = new Date(year, month, day);
          if (occDate >= baseDate && isWithinRecurrenceLimit(tx, getMonthlyWeekdayOccurrenceIndex(tx, baseDate, occDate))) push(occDate);
        }
      }
    } else if (freq === 'biweekly' || freq === 'weekly') {
      const stepDays = freq === 'weekly' ? 7 : 14;
      let cursor = new Date(baseDate.getTime());
      if (cursor < monthStart) {
        const jumps = Math.floor(Math.floor((monthStart - cursor) / 86400000) / stepDays);
        cursor.setDate(cursor.getDate() + jumps * stepDays);
        while (cursor < monthStart) cursor.setDate(cursor.getDate() + stepDays);
      }
      while (cursor <= monthEnd) {
        const idx = Math.round((Date.UTC(cursor.getFullYear(), cursor.getMonth(), cursor.getDate())
          - Date.UTC(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate())) / (stepDays * 86400000));
        if (cursor >= baseDate && isWithinRecurrenceLimit(tx, idx)) push(new Date(cursor));
        cursor.setDate(cursor.getDate() + stepDays);
      }
    }
  }
  return results.sort((a, b) => a.day - b.day);
}

// ---------- Alertas (misma lógica que getNotificationAlerts en index.html) ----------
export function normalizeAdvanceDays(value) {
  const days = Number(value);
  return [1, 3, 7].includes(days) ? days : 3;
}
function normalizeText(value) {
  return String(value || '').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
}
function titleMentionsCard(title, cardName) {
  const cleanTitle = normalizeText(title);
  const cleanCard = normalizeText(cardName);
  if (!cleanTitle || !cleanCard) return false;
  if (!cleanTitle.includes('pago') && !cleanTitle.includes('tarjeta')) return false;
  const escaped = cleanCard.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(cleanTitle);
}

export function getNotificationAlerts(state, now = nowInMexicoCity()) {
  const today = dateOnly(now);
  const advanceDays = normalizeAdvanceDays(state.notificationAdvanceDays);
  const sections = { overdue: [], today: [], tomorrow: [], upcoming: [] };
  const dismissedKeys = (state.dismissedNotificationKeys && typeof state.dismissedNotificationKeys === 'object'
    && !Array.isArray(state.dismissedNotificationKeys)) ? state.dismissedNotificationKeys : {};
  const sectionForDiff = (diff) => diff < 0 ? 'overdue' : diff === 0 ? 'today' : diff === 1 ? 'tomorrow' : 'upcoming';
  const whenForDiff = (diff, date, time = '') => {
    if (diff < -1) return `Hace ${Math.abs(diff)} días`;
    if (diff === -1) return 'Ayer';
    if (diff === 0) return time ? `Hoy ${time}` : 'Hoy';
    if (diff === 1) return time ? `Mañana ${time}` : 'Mañana';
    return `En ${diff} días · ${shortDate(date)}`;
  };

  const rangeStart = addDays(today, -OVERDUE_DAYS);
  const rangeEnd = addDays(today, advanceDays);
  const occurrences = [];
  const seen = new Set();
  let cursor = new Date(rangeStart.getFullYear(), rangeStart.getMonth(), 1);
  const lastMonth = new Date(rangeEnd.getFullYear(), rangeEnd.getMonth(), 1);
  while (cursor <= lastMonth) {
    getMonthOccurrences(state, cursor.getFullYear(), cursor.getMonth()).forEach(o => {
      const key = `${o.id}::${o.occurrenceDate}`;
      if (seen.has(key)) return;
      seen.add(key);
      occurrences.push(o);
    });
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }

  occurrences.forEach(o => {
    const occDate = parseLocalDate(o.occurrenceDate);
    const diff = diffDays(today, occDate);
    if (diff < -OVERDUE_DAYS || diff > advanceDays) return;
    if (o.isConfirmed) return;
    const dismissKey = `tx:${o.id}:${o.occurrenceDate}`;
    if (dismissedKeys[dismissKey]) return;
    const isIncome = o.type === 'income';
    const title = diff < 0
      ? (isIncome ? `Ingreso vencido: ${o.title}` : `Vencido: ${o.title}`)
      : diff === 0
        ? (isIncome ? `Hoy recibes: ${o.title}` : `Hoy toca pagar: ${o.title}`)
        : diff === 1
          ? (isIncome ? `Mañana recibes: ${o.title}` : `Mañana vence: ${o.title}`)
          : (isIncome ? `Recibes: ${o.title}` : `Vence: ${o.title}`);
    sections[sectionForDiff(diff)].push({
      id: `tx-${o.id}-${o.occurrenceDate}`, section: sectionForDiff(diff),
      when: whenForDiff(diff, occDate), urgent: diff <= 0, title,
      subtitle: (diff === 0 || diff === 1) ? formatCurrency(o.amount) : `${formatCurrency(o.amount)} · ${shortDate(occDate)}`,
      type: o.type, dismissKey, dateStr: o.occurrenceDate, sortKey: o.occurrenceDate
    });
  });

  (state.creditCards || []).forEach(cc => {
    const addCardAlert = (dayValue, kind) => {
      const day = Number(dayValue);
      if (!Number.isInteger(day) || day < 1 || day > 31) return;
      for (let offset = 0; offset <= advanceDays; offset++) {
        const date = addDays(today, offset);
        if (date.getDate() !== Math.min(day, new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate())) continue;
        const ds = dateStr(date);
        if (kind === 'pay' && occurrences.some(o => o.occurrenceDate === ds && titleMentionsCard(o.title, cc.name))) continue;
        const dismissKey = `cc:${kind}:${cc.id}:${ds}`;
        if (dismissedKeys[dismissKey]) continue;
        sections[sectionForDiff(offset)].push({
          id: `cc-${kind}-${cc.id}-${ds}`, section: sectionForDiff(offset),
          when: whenForDiff(offset, date), urgent: offset === 0,
          title: kind === 'cut' ? `Fecha de corte TDC ${cc.name}` : `Fecha límite de pago TDC ${cc.name}`,
          subtitle: `Usado: ${formatCurrency(cc.used)}`,
          type: 'expense', dismissKey, dateStr: ds, sortKey: ds
        });
      }
    };
    addCardAlert(cc.cutDay, 'cut');
    addCardAlert(cc.payDay, 'pay');
  });

  (state.reminders || []).filter(r => !r.done).forEach(r => {
    const remDate = parseLocalDate(r.date);
    if (!remDate) return;
    const diff = diffDays(today, remDate);
    if (diff > advanceDays) return;
    const time = /^\d{2}:\d{2}$/.test(r.time || '') ? r.time : '';
    let section = sectionForDiff(diff);
    let when = whenForDiff(diff, remDate, time);
    let urgent = diff < 0;
    if (diff === 0 && time) {
      const [hh, mm] = time.split(':').map(Number);
      const dueAt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm);
      if (dueAt <= now) { section = 'overdue'; when = `Hoy ${time} · vencido`; urgent = true; }
    }
    const dismissKey = `rem:${r.id}:${r.date}`;
    if (dismissedKeys[dismissKey]) return;
    sections[section].push({
      id: r.id, section, when, urgent, title: r.title,
      subtitle: 'Recordatorio personalizado', type: 'reminder',
      dismissKey, customId: r.id, dateStr: r.date, sortKey: `${r.date}T${time || '00:00'}`
    });
  });

  Object.values(sections).forEach(list =>
    list.sort((a, b) => a.sortKey.localeCompare(b.sortKey) || a.title.localeCompare(b.title)));
  return { ...sections, advanceDays };
}

// ---------- Qué se manda por push ----------
// Movimientos/tarjetas: una vez por sección (próximo → mañana → hoy → vencido).
// Recordatorios: solo cuando ya venció su fecha/hora (sección overdue).
export function pushKeyForAlert(alert) {
  return `${alert.dismissKey}:${alert.section}`;
}
export function selectDuePushAlerts(alerts, sentMap = {}) {
  const due = [];
  for (const section of ['overdue', 'today', 'tomorrow', 'upcoming']) {
    for (const alert of alerts[section] || []) {
      if (alert.type === 'reminder' && section !== 'overdue') continue;
      if (sentMap[pushKeyForAlert(alert)]) continue;
      due.push(alert);
    }
  }
  return due;
}
export function pruneSentMap(sentMap = {}, now = nowInMexicoCity(), keepDays = 90) {
  const cutoff = dateStr(addDays(now, -keepDays));
  const clean = {};
  for (const [key, sentDate] of Object.entries(sentMap || {})) {
    if (typeof sentDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(sentDate) && sentDate >= cutoff) clean[key] = sentDate;
  }
  return clean;
}
export function buildPushPayload(dueAlerts) {
  const visible = dueAlerts.slice(0, 5);
  const extra = dueAlerts.length - visible.length;
  const body = visible.map(a => `${a.title} (${a.subtitle})`).join(' • ')
    + (extra > 0 ? ` • Y ${extra} más…` : '');
  return {
    title: 'FINORA IA — Avisos',
    body,
    tag: 'finora-push-alerts',
    url: './'
  };
}


// ---------- Tokens FCM (app Android) ----------
// La app guarda su token en pushSubscriptions/{uid}.fcmTokens.{id} = {token,...}.
// Se manda como mensaje data (title/body/tag) para que el servicio de la app
// lo muestre igual con FINORA cerrada o en segundo plano.
export function getFcmTokenEntries(data) {
  const map = (data && data.fcmTokens && typeof data.fcmTokens === 'object') ? data.fcmTokens : {};
  return Object.entries(map).filter(([, v]) => v && typeof v.token === 'string' && v.token.length >= 20);
}
export function buildFcmMessage(payload, tokens) {
  return {
    tokens,
    data: { title: String(payload.title || 'FINORA IA — Avisos'), body: String(payload.body || ''), tag: String(payload.tag || 'finora-push-alerts') },
    android: { priority: 'high', ttl: 60 * 60 * 12 * 1000 }
  };
}
export function isDeadFcmErrorCode(code) {
  return code === 'messaging/registration-token-not-registered'
    || code === 'messaging/invalid-registration-token'
    || code === 'messaging/invalid-argument';
}

// ---------- Claves VAPID (generadas por el emisor, sin secreto en GitHub) ----------
// La privada vive solo en pushState/_vapid (reglas: cerrado a clientes; el
// Admin SDK las ignora). La pública se publica en pushConfig/public para que
// FINORA la lea al suscribirse. La transacción evita que dos corridas
// simultáneas generen pares distintos: la que pierde reintenta y lee el par
// ya guardado. Nunca se imprimen valores de claves en logs.
export async function ensureVapidKeys(db, { envPrivateKey = '', envPublicKey = '', generateKeys } = {}) {
  const configRef = db.collection('pushConfig').doc('public');
  if (envPrivateKey && envPublicKey) {
    // Override opcional por secreto: publica la pública para que FINORA
    // se suscriba con la que corresponde a esa privada.
    await configRef.set(
      { vapidPublicKey: envPublicKey, updatedAt: new Date().toISOString() }, { merge: true });
    return { publicKey: envPublicKey, privateKey: envPrivateKey, source: 'secreto' };
  }
  const privateRef = db.collection('pushState').doc('_vapid');
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(privateRef);
    const existing = snap.exists ? (snap.data() || {}) : {};
    if (existing.privateKey && existing.publicKey) {
      const configSnap = await tx.get(configRef);
      const published = configSnap.exists ? (configSnap.data() || {}).vapidPublicKey : '';
      if (published !== existing.publicKey) {
        tx.set(configRef,
          { vapidPublicKey: existing.publicKey, updatedAt: new Date().toISOString() }, { merge: true });
      }
      return { publicKey: existing.publicKey, privateKey: existing.privateKey, source: 'firestore' };
    }
    const pair = generateKeys();
    tx.create(privateRef, {
      privateKey: pair.privateKey, publicKey: pair.publicKey,
      createdAt: new Date().toISOString()
    });
    tx.set(configRef,
      { vapidPublicKey: pair.publicKey, updatedAt: new Date().toISOString() }, { merge: true });
    return { publicKey: pair.publicKey, privateKey: pair.privateKey, source: 'generada' };
  });
}

// ---------- Emisor ----------
async function main() {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT || '';
  const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY || '';
  const vapidPublicKey = process.env.VAPID_PUBLIC_KEY || '';
  const vapidSubject = process.env.VAPID_SUBJECT || 'https://guillermo2gamer.github.io/Finanzas-G2G/';
  const testMode = process.env.PUSH_TEST === '1' || process.env.PUSH_TEST === 'true';

  if (!serviceAccountJson) {
    console.log('Falta el secreto FIREBASE_SERVICE_ACCOUNT; no se envía nada todavía.');
    return;
  }

  const [{ default: admin }, { default: webpush }] = await Promise.all([
    import('firebase-admin'), import('web-push')
  ]);
  let credential;
  try {
    credential = JSON.parse(serviceAccountJson);
  } catch (_) {
    console.log('FIREBASE_SERVICE_ACCOUNT no es JSON válido; no se envía nada.');
    return;
  }
  admin.initializeApp({ credential: admin.credential.cert(credential) });
  const db = admin.firestore();
  // Sin secreto VAPID: lee el par de Firestore o lo genera en la primera
  // corrida (aunque aún no haya suscripciones, para que FINORA ya pueda
  // leer la clave pública y suscribirse).
  const vapid = await ensureVapidKeys(db, {
    envPrivateKey: vapidPrivateKey,
    envPublicKey: vapidPublicKey,
    generateKeys: () => webpush.generateVAPIDKeys()
  });
  console.log(`Clave VAPID lista (origen: ${vapid.source}).`);
  webpush.setVapidDetails(vapidSubject, vapid.publicKey, vapid.privateKey);

  const now = nowInMexicoCity();
  const todayStr = dateStr(now);
  const subsSnap = await db.collection('pushSubscriptions').get();
  let users = 0, sentPushes = 0, removedSubs = 0, usersWithAlerts = 0;

  for (const subDoc of subsSnap.docs) {
    try {
      const uid = subDoc.id;
      const subsMap = (subDoc.data() || {}).subscriptions || {};
      const entries = Object.entries(subsMap).filter(([, s]) => s && s.endpoint && s.keys);
      const fcmEntries = getFcmTokenEntries(subDoc.data() || {});
      if (entries.length === 0 && fcmEntries.length === 0) continue;
      users++;

      let payload = null;
      let dueAlerts = [];
      let sentMap = {};
      if (testMode) {
        payload = { title: 'FINORA IA', body: 'Notificación de prueba de FINORA', tag: 'finora-push-test', url: './' };
      } else {
        const userSnap = await db.collection('usuarios').doc(uid).get();
        const state = userSnap.exists ? (userSnap.data() || {}).state : null;
        if (!state) continue;
        const stateSnap = await db.collection('pushState').doc(uid).get();
        sentMap = pruneSentMap(stateSnap.exists ? (stateSnap.data() || {}).sent : {}, now);
        dueAlerts = selectDuePushAlerts(getNotificationAlerts(state, now), sentMap);
        if (dueAlerts.length === 0) continue;
        usersWithAlerts++;
        payload = buildPushPayload(dueAlerts);
      }

      let delivered = 0;
      for (const [subId, sub] of entries) {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: sub.keys },
            JSON.stringify(payload),
            { TTL: 60 * 60 * 12, urgency: 'high' }
          );
          delivered++;
          sentPushes++;
        } catch (err) {
          if (err && (err.statusCode === 404 || err.statusCode === 410)) {
            await subDoc.ref.update({ [`subscriptions.${subId}`]: admin.firestore.FieldValue.delete() }).catch(() => {});
            removedSubs++;
          }
        }
      }

      // FCM Android: mismo aviso, aunque FINORA esté cerrada.
      if (fcmEntries.length > 0) {
        try {
          const resp = await admin.messaging().sendEachForMulticast(
            buildFcmMessage(payload, fcmEntries.map(([, v]) => v.token)));
          delivered += resp.successCount;
          sentPushes += resp.successCount;
          for (let i = 0; i < resp.responses.length; i++) {
            const r = resp.responses[i];
            if (!r.success && isDeadFcmErrorCode(r.error && r.error.code)) {
              await subDoc.ref.update({ [`fcmTokens.${fcmEntries[i][0]}`]: admin.firestore.FieldValue.delete() }).catch(() => {});
              removedSubs++;
            }
          }
        } catch (err) {
          console.error('FCM omitido para un usuario:', err && err.message ? err.message : 'desconocido');
        }
      }

      if (!testMode && delivered > 0) {
        for (const alert of dueAlerts.slice(0, 5)) sentMap[pushKeyForAlert(alert)] = todayStr; // solo los visibles; el resto llega en la siguiente corrida
        await db.collection('pushState').doc(uid).set(
          { sent: sentMap, updatedAt: new Date().toISOString() }, { merge: true });
      }
    } catch (err) {
      // Un estado malformado de un usuario no debe tumbar el envío a los demás.
      console.error('Usuario omitido por error:', err && err.message ? err.message : 'desconocido');
    }
  }
  console.log(`Usuarios con suscripción: ${users}; con avisos nuevos: ${usersWithAlerts}; pushes enviados: ${sentPushes}; suscripciones muertas limpiadas: ${removedSubs}; modo prueba: ${testMode ? 'sí' : 'no'}.`);
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain) {
  main().catch((err) => {
    console.error('Error del emisor push:', err && err.message ? err.message : 'desconocido');
    process.exitCode = 1;
  });
}
