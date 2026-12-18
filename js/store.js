// Duomenų saugykla: IndexedDB įrenginyje + nebūtinas sinchronizavimas per Supabase.
//
// Visi duomenys laikomi kaip "įrašai" (records): { id, kind, createdAt, updatedAt, deleted, ...laukai }.
// kind reikšmės:
//   product   – prekė (dydis, SKU, savikaina, pakuočių kainos, nebūtini: name – pavadinimas svetainėje, photoId – nuotrauka (file))
//   sale      – pardavimas
//   purchase  – pirkimas iš tiekėjo
//   adjust    – likučio koregavimas (inventorizacija, pradinis likutis)
//   file      – sąskaitos ar prekės nuotrauka / PDF (atskirai, kad sąrašai būtų lengvi)
//   settings  – bendri nustatymai (id: "settings")
// Antram etapui rezervuota: customer, lead, expense, invoice.
//
// Likutis nesaugomas kaip skaičius – jis skaičiuojamas iš adjust + purchase − sale.
// Taip du įrenginiai niekada "nepamesta" vienas kito pardavimų sinchronizuojant.

const DB_NAME = 'pakuotes24';
let db;
const mem = new Map();
const subs = new Set();
const statusSubs = new Set();
let syncTimer = null;
let syncing = false;
let syncAgain = false;

export const status = { state: 'off', msg: '', at: null };

class AuthError extends Error {}

// ---------- localStorage pagalbinės ----------
export function ls(key) {
  try { return JSON.parse(localStorage.getItem('p24.' + key)); } catch { return null; }
}
export function setLs(key, val) {
  if (val == null) localStorage.removeItem('p24.' + key);
  else localStorage.setItem('p24.' + key, JSON.stringify(val));
}

// ---------- IndexedDB ----------
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('records', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function idbAll() {
  return new Promise((resolve, reject) => {
    const q = db.transaction('records').objectStore('records').getAll();
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => reject(q.error);
  });
}
function idbSave(recs) {
  if (!recs.length) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const t = db.transaction('records', 'readwrite');
    const s = t.objectStore('records');
    for (const r of recs) s.put(r);
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
  });
}

export async function init() {
  db = await openDB();
  for (const r of await idbAll()) mem.set(r.id, r);
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
}

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 3) | 8).toString(16);
      }));

// ---------- CRUD ----------
export function all(kind) {
  const out = [];
  for (const r of mem.values()) if (r.kind === kind && !r.deleted) out.push(r);
  return out;
}
export function get(id) {
  const r = mem.get(id);
  return r && !r.deleted ? r : null;
}
export function getRaw(id) { return mem.get(id) || null; }

export function put(kind, obj, opts = {}) {
  const prev = obj.id ? mem.get(obj.id) : null;
  const now = Date.now();
  const rec = {
    ...obj,
    kind,
    id: obj.id || uid(),
    createdAt: obj.createdAt || prev?.createdAt || now,
    updatedAt: opts.updatedAt ?? Math.max(now, (prev?.updatedAt || 0) + 1),
    deleted: !!obj.deleted,
    dirty: true,
  };
  mem.set(rec.id, rec);
  idbSave([rec]);
  if (!opts.silent) emit();
  scheduleSync();
  return rec;
}
export function remove(id) {
  const r = mem.get(id);
  if (r) put(r.kind, { ...r, deleted: true });
}
export function undelete(id) {
  const r = mem.get(id);
  if (r) put(r.kind, { ...r, deleted: false });
}

export function onChange(fn) { subs.add(fn); }
function emit() { for (const f of subs) f(); }
export function onStatus(fn) { statusSubs.add(fn); }
function setStatus(state, msg = '') {
  status.state = state;
  status.msg = msg;
  if (state === 'ok') { status.at = Date.now(); setLs('lastSync', status.at); }
  for (const f of statusSubs) f(status);
}

// ---------- Atsarginė kopija ----------
export function exportAll() {
  return [...mem.values()].map(({ dirty, ...r }) => r);
}
export async function importAll(records) {
  const changed = [];
  for (const r of records) {
    if (!r || !r.id || !r.kind) continue;
    const local = mem.get(r.id);
    if (!local || (r.updatedAt || 0) > (local.updatedAt || 0)) {
      const rec = { ...r, dirty: true };
      mem.set(rec.id, rec);
      changed.push(rec);
    }
  }
  await idbSave(changed);
  emit();
  scheduleSync(200);
  return changed.length;
}

// ---------- Supabase sinchronizavimas ----------
export function getConfig() { return ls('sync') || {}; }
export function setConfig(c) { setLs('sync', c); }
export function session() { return ls('session'); }
export function isConfigured() {
  const c = getConfig();
  return !!(c.url && c.key && session());
}
const base = () => (getConfig().url || '').trim().replace(/\/+$/, '');

function saveSession(j, email) {
  setLs('session', {
    access_token: j.access_token,
    refresh_token: j.refresh_token,
    expires_at: Date.now() + (j.expires_in || 3600) * 1000,
    email: j.user?.email || email,
  });
}

export async function login(email, password) {
  const c = getConfig();
  let r;
  try {
    r = await fetch(base() + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: { apikey: c.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new Error('Nepavyko pasiekti serverio. Patikrinkite adresą ir interneto ryšį.');
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const code = j.error_code || j.code || '';
    const text = String(j.error_description || j.msg || j.message || '');
    if (code === 'email_not_confirmed' || /not confirmed/i.test(text))
      throw new Error('El. paštas nepatvirtintas. Supabase → Authentication → Users: sukurkite vartotoją su pažymėtu „Auto Confirm User“.');
    if (r.status === 401 || /api key/i.test(text))
      throw new Error('Netinkamas raktas. Patikrinkite, ar nukopijavote visą „publishable“ / „anon public“ raktą.');
    if (r.status === 400) throw new Error('Neteisingas el. paštas arba slaptažodis.');
    throw new Error(text || 'Klaida ' + r.status);
  }
  saveSession(j, email);
  await sync();
}

export function logout() {
  setLs('session', null);
  setLs('lastPull', null);
  setStatus('off');
}

async function token() {
  const s = session();
  if (!s) throw new AuthError();
  if (s.expires_at - 60000 > Date.now()) return s.access_token;
  let r;
  r = await fetch(base() + '/auth/v1/token?grant_type=refresh_token', {
    method: 'POST',
    headers: { apikey: getConfig().key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: s.refresh_token }),
  });
  if (!r.ok) {
    if (r.status >= 400 && r.status < 500) { setLs('session', null); throw new AuthError(); }
    throw new Error('Serverio klaida ' + r.status);
  }
  const j = await r.json();
  saveSession(j, s.email);
  return j.access_token;
}

async function rest(path, { method = 'GET', body, prefer } = {}) {
  const headers = { apikey: getConfig().key, Authorization: 'Bearer ' + (await token()) };
  if (body) headers['Content-Type'] = 'application/json';
  if (prefer) headers.Prefer = prefer;
  const r = await fetch(base() + '/rest/v1/' + path, {
    method, headers, body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401) {
    const s = session();
    if (s) setLs('session', { ...s, expires_at: 0 }); // kitą kartą atnaujins
    throw new Error('Sesija pasibaigė, bandoma iš naujo');
  }
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    if (j.code === '42P01' || j.code === 'PGRST205' || /records/.test(j.message || '') && /not find|does not exist/i.test(j.message || ''))
      throw new Error('Duomenų bazėje nėra lentelės „records“. Paleiskite supabase.sql per Supabase → SQL Editor.');
    if (j.code === '42501')
      throw new Error('Trūksta teisių lentelei „records“. Supabase → SQL Editor paleiskite: grant select, insert, update, delete on table public.records to authenticated;');
    throw new Error(j.message || 'Serverio klaida ' + r.status);
  }
  return method === 'GET' ? r.json() : null;
}

function toRow(r) {
  const { id, kind, updatedAt, deleted, dirty, ...data } = r;
  return { id, kind, data, updated_at: new Date(updatedAt).toISOString(), deleted: !!deleted };
}

export function scheduleSync(ms = 1500) {
  if (!isConfigured()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(sync, ms);
}

export async function sync() {
  if (!isConfigured()) { setStatus(getConfig().url ? 'auth' : 'off'); return; }
  if (syncing) { syncAgain = true; return; }
  if (!navigator.onLine) { setStatus('offline'); return; }
  syncing = true;
  setStatus('syncing');
  try {
    // 1. Parsisiunčiame pakeitimus (pirma pull, kad nenaujesni vietiniai neperrašytų naujesnių).
    const since = ls('lastPull');
    let maxSeen = since ? Date.parse(since) : 0;
    let maxSeenStr = since;
    const filter = since
      ? '&server_at=gt.' + encodeURIComponent(new Date(Date.parse(since) - 15000).toISOString())
      : '';
    const PAGE = 500;
    const changed = [];
    for (let offset = 0; ; offset += PAGE) {
      const rows = await rest(
        `records?select=id,kind,data,updated_at,deleted,server_at${filter}&order=server_at.asc,id.asc&limit=${PAGE}&offset=${offset}`);
      for (const row of rows) {
        const ru = Date.parse(row.updated_at);
        const local = mem.get(row.id);
        const take = !local || ru > local.updatedAt || (ru === local.updatedAt && local.dirty);
        if (take) {
          const rec = { ...row.data, id: row.id, kind: row.kind, updatedAt: ru, deleted: !!row.deleted, dirty: false };
          mem.set(rec.id, rec);
          changed.push(rec);
        }
        const sa = Date.parse(row.server_at);
        if (sa > maxSeen) { maxSeen = sa; maxSeenStr = row.server_at; }
      }
      if (rows.length < PAGE) break;
    }
    if (changed.length) { await idbSave(changed); emit(); }
    if (maxSeenStr) setLs('lastPull', maxSeenStr);

    // 2. Išsiunčiame vietinius pakeitimus.
    const dirty = [...mem.values()].filter(r => r.dirty);
    for (let i = 0; i < dirty.length; i += 100) {
      const chunk = dirty.slice(i, i + 100);
      await rest('records?on_conflict=id', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=minimal',
        body: chunk.map(toRow),
      });
      const done = [];
      for (const r of chunk) {
        const cur = mem.get(r.id);
        if (cur && cur.updatedAt === r.updatedAt) { cur.dirty = false; done.push(cur); }
      }
      await idbSave(done);
    }
    setStatus('ok');
  } catch (e) {
    if (e instanceof AuthError) setStatus('auth', 'Reikia prisijungti');
    else if (!navigator.onLine) setStatus('offline');
    else setStatus('error', e.message || String(e));
  } finally {
    syncing = false;
    if (syncAgain) { syncAgain = false; scheduleSync(300); }
  }
}

export function pendingCount() {
  let n = 0;
  for (const r of mem.values()) if (r.dirty) n++;
  return n;
}
