import * as S from './store.js';

// ---------- Konstantos ----------
const CHANNELS = ['Vinted', 'Discord', 'Skelbiu', 'Facebook', 'B2B', 'Svetainė'];
const PACKS = [20, 50, 100];
const SEED = [
  ['350x450+50', 0.0895],
  ['325x425+50', 0.0825],
  ['240x350+50', 0.0705],
  ['175x255+50', 0.0495],
];

// ---------- Pagalbinės ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => (v == null || v === '' ? NaN : parseFloat(String(v).replace(/\s/g, '').replace(',', '.')));
const r2 = n => Math.round(n * 100) / 100;
const r4 = n => Math.round(n * 10000) / 10000;
const inVal = n => (n == null || isNaN(n) ? '' : String(n).replace('.', ','));

const fEur = new Intl.NumberFormat('lt-LT', { style: 'currency', currency: 'EUR' });
const fEur4 = new Intl.NumberFormat('lt-LT', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 4 });
const fNum = new Intl.NumberFormat('lt-LT');
const fPct = new Intl.NumberFormat('lt-LT', { style: 'percent', maximumFractionDigits: 0 });
const eur = n => fEur.format(n || 0);
const eur4 = n => fEur4.format(n || 0);
const qty = n => fNum.format(n || 0);
const pct = n => (isFinite(n) ? fPct.format(n) : '–');

const fDay = new Intl.DateTimeFormat('lt-LT', { weekday: 'long', month: 'long', day: 'numeric' });
const fDayYear = new Intl.DateTimeFormat('lt-LT', { year: 'numeric', month: 'long', day: 'numeric' });
const fDateTime = new Intl.DateTimeFormat('lt-LT', { dateStyle: 'short', timeStyle: 'short' });

function iso(d = new Date()) {
  const z = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
function dayLabel(s) {
  const t = iso();
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (s === t) return 'Šiandien';
  if (s === iso(y)) return 'Vakar';
  const d = parseISO(s);
  const txt = d.getFullYear() === new Date().getFullYear() ? fDay.format(d) : fDayYear.format(d);
  return txt.charAt(0).toUpperCase() + txt.slice(1);
}
const PERIODS = { today: 'Šiandien', week: 'Ši savaitė', month: 'Šis mėnuo', year: 'Šie metai', all: 'Visi' };
function range(p) {
  const now = new Date();
  const t = iso(now);
  if (p === 'today') return [t, t];
  if (p === 'week') { const d = new Date(now); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return [iso(d), '9999']; }
  if (p === 'month') return [iso(new Date(now.getFullYear(), now.getMonth(), 1)), '9999'];
  if (p === 'year') return [`${now.getFullYear()}-01-01`, '9999'];
  return ['0000', '9999'];
}
const inRange = (d, [a, b]) => d >= a && d <= b;
const skuFromSize = s => 'VOK-' + String(s).replace(/\s|mm/gi, '').replace(/×/g, 'x').replace('+', '-');

// ---------- Domenas ----------
const settings = () => ({ lowStock: 100, ...(S.get('settings') || {}) });
const products = () => S.all('product').sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || String(a.size).localeCompare(b.size));
const activeProducts = () => products().filter(p => p.active !== false);
const sales = () => S.all('sale');
const purchases = () => S.all('purchase');

function stockMap() {
  const m = {};
  for (const p of S.all('product')) m[p.id] = 0;
  for (const a of S.all('adjust')) m[a.productId] = (m[a.productId] || 0) + (a.delta || 0);
  for (const p of purchases()) m[p.productId] = (m[p.productId] || 0) + (p.qty || 0);
  for (const s of sales()) m[s.productId] = (m[s.productId] || 0) - (s.qty || 0);
  return m;
}
const rev = s => s.price * s.qty;
const profit = s => (s.price - (s.cost || 0)) * s.qty;
function sum(list) {
  const o = { rev: 0, profit: 0, qty: 0, n: list.length };
  for (const s of list) { o.rev += rev(s); o.profit += profit(s); o.qty += s.qty; }
  return o;
}
const pname = id => S.getRaw(id)?.size || '(ištrinta prekė)';
const byDateDesc = (a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0);

function seed() {
  if (S.all('product').length || S.ls('seeded')) return;
  SEED.forEach(([size, cost], i) => {
    // Pastovus id ir labai senas updatedAt: jei kitas įrenginys jau turi redaguotą versiją, laimės ji.
    S.put('product', {
      id: 'seed-' + size.split('+')[0],
      size, sku: skuFromSize(size), cost, prices: {}, active: true, order: i + 1,
    }, { updatedAt: 1, silent: true });
  });
  S.setLs('seeded', true);
}

// ---------- Ikonos ----------
const I = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
  box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  truck: '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 4.5a3.2 3.2 0 0 1 0 6.3M18 14.3c1.9.8 3 2.9 3 5.7"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>',
  cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.6 1.5A3.8 3.8 0 0 1 17.5 18z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17.5v.01"/>',
  file: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
};
const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

// ---------- Būsena ----------
const state = {
  dashPeriod: 'month',
  salesPeriod: 'month',
  salesQuery: '',
  salesChannel: '',
};

// ---------- Navigacija ----------
const ROUTES = {
  '': renderDashboard,
  sales: renderSales,
  products: renderProducts,
  purchases: renderPurchases,
  more: renderMore,
  customers: renderCustomers,
  backup: renderBackup,
  sync: renderSyncPage,
  settings: renderSettings,
};
const route = () => (location.hash.replace(/^#\/?/, '').split('?')[0]);
function go(h) { location.hash = h; }

function render() {
  const r = route();
  const fn = ROUTES[r] || renderDashboard;
  const view = $('#view');
  const y = window.scrollY;
  view.innerHTML = fn();
  bindView(view);
  if (render.last === r) window.scrollTo(0, y);
  else window.scrollTo(0, 0);
  render.last = r;
  const tab = ['sales', 'products', 'more', ''].includes(r) ? r
    : ['purchases', 'customers', 'backup', 'sync', 'settings'].includes(r) ? (r === 'purchases' ? 'products' : 'more') : '';
  $$('#tabs [data-tab]').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
}

function bindView(view) {
  view.querySelectorAll('[data-act]').forEach(el => el.addEventListener('click', e => {
    const { act, id, val } = el.dataset;
    ACTIONS[act]?.(id, val, e, el);
  }));
  view.querySelectorAll('[data-input]').forEach(el => el.addEventListener('input', () => {
    INPUTS[el.dataset.input]?.(el.value, el);
  }));
}

const ACTIONS = {
  sale: id => openSaleSheet(id ? S.get(id) : null),
  product: id => openProductSheet(id ? S.get(id) : null),
  purchase: id => openPurchaseSheet(id ? S.get(id) : null),
  dashPeriod: (_, v) => { state.dashPeriod = v; render(); },
  salesPeriod: (_, v) => { state.salesPeriod = v; render(); },
  salesChannel: (_, v) => { state.salesChannel = state.salesChannel === v ? '' : v; render(); },
  go: (_, v) => go(v),
  file: id => openFileViewer(id),
  exportJSON: () => exportJSON(),
  importJSON: () => $('#importFile')?.click(),
  csv: (_, v) => exportCSV(v),
  theme: (_, v) => { S.setLs('theme', v); applyTheme(); render(); },
  syncNow: () => S.sync(),
  logout: () => { if (confirm('Atsijungti? Duomenys liks šiame įrenginyje.')) { S.logout(); render(); } },
  login: () => doLogin(),
  saveSettings: () => saveSettings(),
};
const INPUTS = {
  salesQuery: v => {
    state.salesQuery = v;
    clearTimeout(INPUTS.t);
    INPUTS.t = setTimeout(() => {
      const pos = $('#salesSearch')?.selectionStart;
      render();
      const el = $('#salesSearch');
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    }, 250);
  },
};

// ---------- Suvestinė ----------
function renderDashboard() {
  const all = sales();
  const st = stockMap();
  const set = settings();
  const prods = products();
  const kpi = ['today', 'week', 'month'].map(p => {
    const s = sum(all.filter(x => inRange(x.date, range(p))));
    return `<div class="kpi">
      <div class="kpi-label">${PERIODS[p]}</div>
      <div class="kpi-val ${s.profit < 0 ? 'neg' : ''}">${eur(s.profit)}</div>
      <div class="kpi-sub">pelnas · apyvarta ${eur(s.rev)}</div>
    </div>`;
  }).join('');

  const low = prods.filter(p => p.active !== false && st[p.id] < set.lowStock);
  const lowHtml = low.length ? `<div class="banner warn" role="status">${icon('alert')}
      <div><b>Mažas likutis</b><br>${low.map(p => `${esc(p.size)}: <b>${qty(st[p.id])} vnt.</b>`).join(' · ')}</div>
      <button class="btn small" data-act="purchase">+ Pirkimas</button></div>` : '';

  const lastBackup = S.ls('lastBackup');
  const backupHint = !S.isConfigured() && all.length && (!lastBackup || Date.now() - lastBackup > 7 * 864e5)
    ? `<div class="banner info">${icon('download')}<div>Duomenys saugomi tik šiame įrenginyje. Pasidarykite atsarginę kopiją arba įjunkite sinchronizavimą.</div>
       <button class="btn small" data-act="go" data-val="#/backup">Kopija</button></div>` : '';

  const R = range(state.dashPeriod);
  const ps = all.filter(x => inRange(x.date, R));
  const tot = sum(ps);
  const bySize = {};
  for (const s of ps) {
    const b = bySize[s.productId] ||= { qty: 0, rev: 0, profit: 0, n: 0 };
    b.qty += s.qty; b.rev += rev(s); b.profit += profit(s); b.n++;
  }
  const sizeRows = Object.entries(bySize).sort((a, b) => b[1].qty - a[1].qty);
  const maxQ = Math.max(1, ...sizeRows.map(([, b]) => b.qty));
  const byCh = {};
  for (const s of ps) { const b = byCh[s.channel] ||= { rev: 0, profit: 0, n: 0 }; b.rev += rev(s); b.profit += profit(s); b.n++; }
  const chRows = Object.entries(byCh).sort((a, b) => b[1].profit - a[1].profit);
  const maxCh = Math.max(1, ...chRows.map(([, b]) => b.rev));
  const maxSt = Math.max(1, ...prods.map(p => st[p.id] || 0));

  const periodChips = ['today', 'week', 'month', 'year', 'all'].map(p =>
    `<button class="seg ${state.dashPeriod === p ? 'on' : ''}" data-act="dashPeriod" data-val="${p}">${PERIODS[p]}</button>`).join('');

  return `
  <section class="kpis">${kpi}</section>
  ${lowHtml}${backupHint}
  <div class="dash-grid">
    <section class="card">
      <div class="card-head"><h2>Likučiai</h2><button class="link" data-act="go" data-val="#/products">Prekės ${icon('chev')}</button></div>
      ${prods.length ? prods.map(p => {
        const v = st[p.id] || 0, isLow = v < set.lowStock;
        return `<div class="bar-row ${isLow ? 'low' : ''}">
          <div class="bar-top"><span>${esc(p.size)}</span><b>${qty(v)} vnt.</b></div>
          <div class="bar"><i style="width:${Math.max(0, Math.min(100, v / maxSt * 100))}%"></i></div>
        </div>`;
      }).join('') : `<p class="empty">Prekių dar nėra.</p>`}
    </section>

    <section class="card">
      <div class="card-head"><h2>Laikotarpis</h2></div>
      <div class="segs">${periodChips}</div>
      <div class="stats">
        <div><span>Pelnas</span><b class="${tot.profit < 0 ? 'neg' : 'pos'}">${eur(tot.profit)}</b></div>
        <div><span>Apyvarta</span><b>${eur(tot.rev)}</b></div>
        <div><span>Parduota</span><b>${qty(tot.qty)} vnt.</b></div>
        <div><span>Pardavimų</span><b>${qty(tot.n)}</b></div>
        <div><span>Marža</span><b>${pct(tot.profit / tot.rev)}</b></div>
        <div><span>Vid. pardavimas</span><b>${eur(tot.n ? tot.rev / tot.n : 0)}</b></div>
      </div>
    </section>

    <section class="card">
      <div class="card-head"><h2>Perkamiausi dydžiai</h2><span class="muted">${PERIODS[state.dashPeriod]}</span></div>
      ${sizeRows.length ? sizeRows.map(([id, b]) => `
        <div class="bar-row">
          <div class="bar-top"><span>${esc(pname(id))}</span><b>${qty(b.qty)} vnt.</b></div>
          <div class="bar"><i style="width:${b.qty / maxQ * 100}%"></i></div>
          <div class="bar-sub">${b.n} pard. · pelnas ${eur(b.profit)}</div>
        </div>`).join('') : `<p class="empty">Šiuo laikotarpiu pardavimų nėra.</p>`}
    </section>

    <section class="card">
      <div class="card-head"><h2>Vidutinė pardavimo kaina</h2><span class="muted">${PERIODS[state.dashPeriod]}</span></div>
      ${sizeRows.length ? `<table class="tbl">
        <thead><tr><th>Dydis</th><th>€ / vnt.</th><th>€ / 100 vnt.</th><th>Marža</th></tr></thead>
        <tbody>${sizeRows.map(([id, b]) => `<tr>
          <td>${esc(pname(id))}</td><td>${eur4(b.rev / b.qty)}</td><td>${eur(b.rev / b.qty * 100)}</td>
          <td>${pct(b.profit / b.rev)}</td></tr>`).join('')}</tbody></table>`
        : `<p class="empty">Šiuo laikotarpiu pardavimų nėra.</p>`}
    </section>

    <section class="card">
      <div class="card-head"><h2>Pagal kanalą</h2><span class="muted">${PERIODS[state.dashPeriod]}</span></div>
      ${chRows.length ? chRows.map(([ch, b]) => `
        <div class="bar-row">
          <div class="bar-top"><span>${esc(ch)}</span><b>${eur(b.rev)}</b></div>
          <div class="bar"><i style="width:${b.rev / maxCh * 100}%"></i></div>
          <div class="bar-sub">${b.n} pard. · pelnas ${eur(b.profit)}</div>
        </div>`).join('') : `<p class="empty">Šiuo laikotarpiu pardavimų nėra.</p>`}
    </section>

    <section class="card">
      <div class="card-head"><h2>Paskutiniai pardavimai</h2><button class="link" data-act="go" data-val="#/sales">Visi ${icon('chev')}</button></div>
      ${all.length ? `<div class="list">${all.sort(byDateDesc).slice(0, 5).map(saleRow).join('')}</div>`
        : `<p class="empty">Dar nėra pardavimų. Spauskite <b>+</b> apačioje.</p>`}
    </section>
  </div>`;
}

function saleRow(s) {
  const p = profit(s);
  const meta = [s.channel, s.buyer].filter(Boolean).map(esc).join(' · ');
  return `<button class="row" data-act="sale" data-id="${s.id}">
    <div class="row-main">
      <div class="row-title">${esc(pname(s.productId))} <span class="muted">× ${qty(s.qty)}</span></div>
      <div class="row-sub">${meta}${s.date !== iso() ? ` · ${esc(s.date)}` : ''}</div>
    </div>
    <div class="row-end">
      <div>${eur(rev(s))}</div>
      <div class="${p < 0 ? 'neg' : 'pos'} small">${p >= 0 ? '+' : ''}${eur(p)}</div>
    </div>
  </button>`;
}

// ---------- Pardavimai ----------
function renderSales() {
  const R = range(state.salesPeriod);
  const q = state.salesQuery.trim().toLowerCase();
  let list = sales().filter(s => inRange(s.date, R));
  if (state.salesChannel) list = list.filter(s => s.channel === state.salesChannel);
  if (q) list = list.filter(s => [pname(s.productId), s.buyer, s.channel, s.note, S.getRaw(s.productId)?.sku]
    .join(' ').toLowerCase().includes(q));
  list.sort(byDateDesc);
  const tot = sum(list);
  const groups = [];
  for (const s of list) {
    if (!groups.length || groups[groups.length - 1].date !== s.date) groups.push({ date: s.date, items: [] });
    groups[groups.length - 1].items.push(s);
  }
  return `
  <div class="page-head"><h1>Pardavimai</h1><button class="btn primary" data-act="sale">${icon('plus')} Naujas</button></div>
  <div class="segs">${Object.entries(PERIODS).map(([k, v]) =>
    `<button class="seg ${state.salesPeriod === k ? 'on' : ''}" data-act="salesPeriod" data-val="${k}">${v}</button>`).join('')}</div>
  <div class="chips scroll">${CHANNELS.map(c =>
    `<button class="chip ${state.salesChannel === c ? 'on' : ''}" data-act="salesChannel" data-val="${esc(c)}">${esc(c)}</button>`).join('')}</div>
  <input id="salesSearch" class="search" type="search" placeholder="Ieškoti: pirkėjas, dydis, SKU…" value="${esc(state.salesQuery)}" data-input="salesQuery" autocomplete="off">
  <div class="totals">
    <div><span>Pelnas</span><b class="${tot.profit < 0 ? 'neg' : 'pos'}">${eur(tot.profit)}</b></div>
    <div><span>Apyvarta</span><b>${eur(tot.rev)}</b></div>
    <div><span>Vnt.</span><b>${qty(tot.qty)}</b></div>
    <div><span>Pard.</span><b>${tot.n}</b></div>
  </div>
  ${groups.length ? groups.map(g => {
    const t = sum(g.items);
    return `<div class="day-head"><span>${dayLabel(g.date)}</span><span class="${t.profit < 0 ? 'neg' : 'pos'}">${eur(t.profit)}</span></div>
      <div class="list card flush">${g.items.map(saleRow).join('')}</div>`;
  }).join('') : `<p class="empty">Pardavimų nerasta.</p>`}`;
}

// ---------- Prekės ----------
function renderProducts() {
  const st = stockMap();
  const set = settings();
  const prods = products();
  return `
  <div class="page-head"><h1>Prekės</h1>
    <div class="head-btns"><button class="btn" data-act="go" data-val="#/purchases">${icon('truck')} Pirkimai</button>
    <button class="btn primary" data-act="product">${icon('plus')} Prekė</button></div></div>
  <div class="prod-grid">
  ${prods.map(p => {
    const v = st[p.id] || 0;
    const low = v < set.lowStock;
    return `<button class="card prod ${p.active === false ? 'inactive' : ''}" data-act="product" data-id="${p.id}">
      <div class="prod-top">
        <div><div class="prod-size">${esc(p.size)} <span class="muted small">mm</span></div><div class="muted small mono">${esc(p.sku)}</div>${p.name ? `<div class="muted small">${esc(p.name)}</div>` : ''}</div>
        <div class="stock ${low ? 'low' : ''}">${low ? icon('alert') : ''}${qty(v)} <small>vnt.</small></div>
      </div>
      <div class="prod-prices">
        <div><span>Savikaina</span><b>${eur4(p.cost)}</b></div>
        ${PACKS.map(n => {
          const pr = p.prices?.[n];
          return `<div><span>${n} vnt.</span><b>${pr ? eur(pr) : '–'}</b>${pr ? `<small class="pos">+${eur(pr - p.cost * n)}</small>` : ''}</div>`;
        }).join('')}
      </div>
      ${p.active === false ? '<div class="muted small">Paslėpta pardavimo lange</div>' : ''}
    </button>`;
  }).join('')}
  </div>
  ${prods.length ? '' : `<p class="empty">Prekių nėra. Pridėkite pirmąją.</p>`}
  <p class="muted small hint">Likutis keičiasi automatiškai po pardavimų ir pirkimų. Įspėjimas rodomas, kai liko mažiau nei ${qty(set.lowStock)} vnt.</p>`;
}

// ---------- Pirkimai ----------
function renderPurchases() {
  const list = purchases().sort(byDateDesc);
  const yr = range('year');
  const ty = list.filter(p => inRange(p.date, yr));
  const spent = ty.reduce((a, p) => a + (p.total || 0), 0);
  return `
  <div class="page-head"><h1>Pirkimai</h1><button class="btn primary" data-act="purchase">${icon('plus')} Pirkimas</button></div>
  <div class="totals">
    <div><span>Šiais metais išleista</span><b>${eur(spent)}</b></div>
    <div><span>Nupirkta vnt.</span><b>${qty(ty.reduce((a, p) => a + p.qty, 0))}</b></div>
  </div>
  ${list.length ? `<div class="list card flush">${list.map(p => `
    <button class="row" data-act="purchase" data-id="${p.id}">
      <div class="row-main">
        <div class="row-title">${esc(pname(p.productId))} <span class="muted">× ${qty(p.qty)}</span> ${p.fileId ? icon('file', 'inline') : ''}</div>
        <div class="row-sub">${esc(p.supplier || 'Tiekėjas nenurodytas')} · ${esc(p.date)}</div>
      </div>
      <div class="row-end"><div>${eur(p.total)}</div><div class="muted small">${eur4(p.unitCost)} / vnt.</div></div>
    </button>`).join('')}</div>` : `<p class="empty">Pirkimų dar nėra.</p>`}`;
}

// ---------- Daugiau ----------
function renderMore() {
  const item = (href, ic, title, sub) => `<a class="row" href="${href}">
    <span class="row-ic">${icon(ic)}</span>
    <div class="row-main"><div class="row-title">${title}</div><div class="row-sub">${sub}</div></div>${icon('chev', 'chev')}</a>`;
  return `<div class="page-head"><h1>Daugiau</h1></div>
  <div class="list card flush">
    ${item('#/purchases', 'truck', 'Pirkimai', 'Prekių užsakymai iš tiekėjų')}
    ${item('#/customers', 'users', 'Klientai', 'Kas pirko, kiek kartų, kada paskutinį kartą')}
    ${item('#/backup', 'download', 'Eksportas ir atsarginė kopija', 'CSV / Excel, visų duomenų kopija')}
    ${item('#/sync', 'cloud', 'Sinchronizavimas', syncLabel())}
    ${item('#/settings', 'gear', 'Nustatymai', 'Tema, likučio riba')}
  </div>`;
}

// ---------- Klientai (išvedama iš pardavimų) ----------
function renderCustomers() {
  const map = new Map();
  for (const s of sales()) {
    const name = (s.buyer || '').trim();
    if (!name) continue;
    const k = name.toLowerCase();
    const c = map.get(k) || { name, channels: new Set(), sizes: {}, n: 0, last: '', rev: 0, profit: 0 };
    c.channels.add(s.channel);
    c.sizes[pname(s.productId)] = (c.sizes[pname(s.productId)] || 0) + s.qty;
    c.n++; c.rev += rev(s); c.profit += profit(s);
    if (s.date > c.last) c.last = s.date;
    map.set(k, c);
  }
  const list = [...map.values()].sort((a, b) => b.last.localeCompare(a.last));
  const rep = list.filter(c => c.n > 1).length;
  return `<div class="page-head"><h1>Klientai</h1></div>
  <div class="totals"><div><span>Klientų</span><b>${list.length}</b></div><div><span>Grįžtančių</span><b>${rep}</b></div></div>
  ${list.length ? `<div class="list card flush">${list.map(c => `
    <div class="row static">
      <div class="row-main">
        <div class="row-title">${esc(c.name)} ${c.n > 1 ? '<span class="tag">Grįžtantis</span>' : ''}</div>
        <div class="row-sub">${[...c.channels].map(esc).join(', ')} · ${Object.entries(c.sizes).map(([s, q]) => `${esc(s)} × ${qty(q)}`).join(', ')}</div>
        <div class="row-sub">Paskutinis: ${esc(c.last)}</div>
      </div>
      <div class="row-end"><div>${c.n} užs.</div><div class="small muted">${eur(c.rev)}</div></div>
    </div>`).join('')}</div>`
    : `<p class="empty">Klientų sąrašas sudaromas iš pardavimų, kuriuose nurodytas pirkėjo vardas.</p>`}`;
}

// ---------- Eksportas / kopija ----------
function renderBackup() {
  const lb = S.ls('lastBackup');
  return `<div class="page-head"><h1>Eksportas ir kopija</h1></div>
  <section class="card">
    <h2>Atsarginė kopija</h2>
    <p class="muted">Visi duomenys (ir sąskaitų nuotraukos) viename faile. Iš jo galima viską atkurti.</p>
    <p class="small">Paskutinė kopija: <b>${lb ? fDateTime.format(lb) : 'dar nedaryta'}</b></p>
    <div class="btn-col">
      <button class="btn primary block" data-act="exportJSON">${icon('download')} Atsisiųsti kopiją (.json)</button>
      <button class="btn block" data-act="importJSON">Atkurti iš kopijos</button>
      <input type="file" id="importFile" accept=".json,application/json" hidden>
    </div>
  </section>
  <section class="card">
    <h2>CSV / Excel</h2>
    <p class="muted">Failai atsidaro Excel programoje (skirtukas „;“, kablelis dešimtainėms).</p>
    <div class="btn-col">
      <button class="btn block" data-act="csv" data-val="sales">Pardavimai</button>
      <button class="btn block" data-act="csv" data-val="purchases">Pirkimai</button>
      <button class="btn block" data-act="csv" data-val="products">Prekės ir likučiai</button>
      <button class="btn block" data-act="csv" data-val="customers">Klientai</button>
    </div>
  </section>`;
}

// ---------- Sinchronizavimas ----------
function syncLabel() {
  const st = S.status;
  if (!S.getConfig().url) return 'Išjungta – duomenys tik šiame įrenginyje';
  if (!S.session()) return 'Reikia prisijungti';
  if (st.state === 'error') return 'Klaida: ' + st.msg;
  if (st.state === 'offline') return 'Nėra ryšio – sinchronizuos vėliau';
  const at = st.at || S.ls('lastSync');
  return at ? 'Sinchronizuota ' + fDateTime.format(at) : 'Prisijungta';
}
function renderSyncPage() {
  const c = S.getConfig();
  const sess = S.session();
  const pend = S.pendingCount();
  return `<div class="page-head"><h1>Sinchronizavimas</h1></div>
  <section class="card">
    <p class="muted">Kad telefone ir planšetėje matytumėte tuos pačius duomenis, jie saugomi jūsų nemokamoje Supabase duomenų bazėje.
    Programa veikia ir be interneto – pakeitimai išsiunčiami, kai atsiranda ryšys.</p>
    <div class="sync-state ${S.status.state}"><b>Būsena:</b> ${esc(syncLabel())}${pend && sess ? ` · laukia išsiųsti: ${pend}` : ''}</div>
  </section>
  ${sess ? `<section class="card">
      <p>Prisijungta kaip <b>${esc(sess.email || '')}</b></p>
      <div class="btn-col">
        <button class="btn primary block" data-act="syncNow">Sinchronizuoti dabar</button>
        <button class="btn block" data-act="logout">Atsijungti</button>
      </div>
    </section>`
  : `<section class="card">
      <h2>Prisijungimas</h2>
      <label class="field"><span>Supabase projekto adresas</span>
        <input id="sy-url" type="url" placeholder="https://xxxx.supabase.co" value="${esc(c.url || '')}" autocomplete="off" autocapitalize="off"></label>
      <label class="field"><span>Viešas raktas (anon / publishable key)</span>
        <input id="sy-key" type="text" value="${esc(c.key || '')}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <label class="field"><span>El. paštas</span><input id="sy-email" type="email" autocomplete="username" value="${esc(c.email || '')}"></label>
      <label class="field"><span>Slaptažodis</span><input id="sy-pass" type="password" autocomplete="current-password"></label>
      <p id="sy-err" class="err" hidden></p>
      <button class="btn primary block" data-act="login">Prisijungti ir sinchronizuoti</button>
      <p class="muted small">Kaip susikurti Supabase projektą – žr. README.md faile (užtrunka ~10 min., vieną kartą).</p>
    </section>`}`;
}
// Priima "https://xxx.supabase.co", "xxx.supabase.co" arba tik projekto kodą "xxx".
function normalizeUrl(u) {
  u = u.trim().replace(/\/+$/, '');
  if (/^[a-z0-9]{15,30}$/i.test(u)) return `https://${u.toLowerCase()}.supabase.co`;
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  return u.replace(/^http:\/\//i, 'https://').replace(/\/(rest|auth)\/v1.*$/, '');
}
function isSecretKey(k) {
  if (/^sb_secret_/i.test(k)) return true;
  try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; }
  catch { return false; }
}
async function doLogin() {
  let url = $('#sy-url').value.trim();
  const key = $('#sy-key').value.trim();
  const email = $('#sy-email').value.trim(), pass = $('#sy-pass').value;
  const err = $('#sy-err');
  err.hidden = true;
  const fail = (msg, el) => { err.textContent = msg; err.hidden = false; el?.focus(); };
  if (!url) return fail('Įveskite Supabase projekto adresą.', $('#sy-url'));
  if (!key) return fail('Įveskite viešą raktą (anon / publishable).', $('#sy-key'));
  if (!email) return fail('Įveskite el. paštą.', $('#sy-email'));
  if (!pass) return fail('Įveskite slaptažodį.', $('#sy-pass'));
  if (isSecretKey(key)) {
    $('#sy-key').value = '';
    return fail('Tai SLAPTAS raktas (secret / service_role) – jo čia naudoti negalima, jis duoda pilną prieigą prie visos duomenų bazės. ' +
      'Supabase → Project Settings → API Keys nukopijuokite „publishable“ (sb_publishable_…) arba „anon public“ raktą.', $('#sy-key'));
  }
  url = normalizeUrl(url);
  $('#sy-url').value = url;
  S.setConfig({ url, key, email });
  try {
    await S.login(email, pass);
    toast('Prisijungta. Duomenys sinchronizuoti.');
    render();
  } catch (e) { err.textContent = e.message; err.hidden = false; }
}

// ---------- Nustatymai ----------
function renderSettings() {
  const t = S.ls('theme') || 'auto';
  const set = settings();
  return `<div class="page-head"><h1>Nustatymai</h1></div>
  <section class="card">
    <h2>Išvaizda</h2>
    <div class="segs">${[['auto', 'Pagal įrenginį'], ['light', 'Šviesi'], ['dark', 'Tamsi']].map(([k, v]) =>
      `<button class="seg ${t === k ? 'on' : ''}" data-act="theme" data-val="${k}">${v}</button>`).join('')}</div>
  </section>
  <section class="card">
    <h2>Likučio įspėjimas</h2>
    <label class="field"><span>Įspėti, kai liko mažiau nei (vnt.)</span>
      <input id="set-low" inputmode="numeric" value="${set.lowStock}"></label>
    <button class="btn primary block" data-act="saveSettings">Išsaugoti</button>
  </section>
  <p class="muted small hint">Pakuotes24 · versija 1.0</p>`;
}
function saveSettings() {
  const v = parseInt($('#set-low').value, 10);
  if (!(v >= 0)) return toast('Įveskite skaičių');
  S.put('settings', { ...(S.get('settings') || {}), id: 'settings', lowStock: v });
  toast('Išsaugota');
}

// ---------- Lapai (bottom sheet) ----------
let sheetOpen = false;
function openSheet(title, body, footer, onMount) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="sheet-backdrop"></div>
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <div class="sheet-head"><h2 id="sheet-title">${esc(title)}</h2>
        <button class="icon-btn" data-close aria-label="Uždaryti">${icon('close')}</button></div>
      <div class="sheet-body">${body}</div>
      ${footer ? `<div class="sheet-foot">${footer}</div>` : ''}
    </div>`;
  root.classList.add('open');
  document.body.classList.add('noscroll');
  root.querySelector('.sheet-backdrop').onclick = closeSheet;
  root.querySelector('[data-close]').onclick = closeSheet;
  if (!sheetOpen) history.pushState({ sheet: 1 }, '');
  sheetOpen = true;
  onMount?.(root.querySelector('.sheet'));
}
function closeSheet() {
  if (!sheetOpen) return;
  if (history.state?.sheet) history.back();
  else removeSheet();
}
function removeSheet() {
  sheetOpen = false;
  const root = $('#sheet-root');
  root.classList.remove('open');
  root.innerHTML = '';
  document.body.classList.remove('noscroll');
}
window.addEventListener('popstate', () => { if (sheetOpen && !history.state?.sheet) removeSheet(); });

function chipGroup(sheet, group, onPick) {
  sheet.querySelectorAll(`[data-group="${group}"] [data-val]`).forEach(b => b.addEventListener('click', () => {
    sheet.querySelectorAll(`[data-group="${group}"] [data-val]`).forEach(x => x.classList.toggle('on', x === b));
    onPick(b.dataset.val, b);
  }));
}
function datalist(id, values) {
  const uniq = [...new Set(values.filter(Boolean).map(v => v.trim()))].slice(0, 200);
  return `<datalist id="${id}">${uniq.map(v => `<option value="${esc(v)}">`).join('')}</datalist>`;
}

// ---------- Pardavimo forma ----------
function openSaleSheet(existing) {
  let prods = activeProducts();
  if (existing && !prods.find(p => p.id === existing.productId) && S.get(existing.productId)) prods = [...prods, S.get(existing.productId)];
  if (!prods.length) { toast('Pirmiausia pridėkite prekę'); go('#/products'); return; }
  const st = stockMap();
  const lastP = S.ls('lastProduct');
  const f = existing ? { ...existing } : {
    date: iso(),
    productId: prods.find(p => p.id === lastP) ? lastP : prods[0].id,
    channel: S.ls('lastChannel') || CHANNELS[0],
    qty: null, price: null, buyer: '', note: '', pack: null,
  };
  const buyers = sales().sort(byDateDesc).map(s => s.buyer);

  const body = `
    <div class="field"><span>Prekė</span>
      <div class="chips grid2" data-group="product">${prods.map(p => `
        <button type="button" class="chip big ${p.id === f.productId ? 'on' : ''}" data-val="${p.id}">
          <b>${esc(p.size)}</b><small class="${st[p.id] < settings().lowStock ? 'warn-t' : ''}">${qty(st[p.id])} vnt.</small></button>`).join('')}
      </div></div>
    <div class="field"><span>Pakuotė</span><div class="chips grid4" data-group="pack" id="s-packs"></div></div>
    <div class="row3">
      <label class="field"><span>Kiekis, vnt.</span><input id="s-qty" inputmode="numeric" enterkeyhint="next" value="${inVal(f.qty)}" autocomplete="off"></label>
      <label class="field"><span>€ už vnt.</span><input id="s-price" inputmode="decimal" enterkeyhint="next" value="${inVal(f.price)}" autocomplete="off"></label>
      <label class="field"><span>Suma, €</span><input id="s-total" inputmode="decimal" enterkeyhint="done" value="${f.qty && f.price != null ? inVal(r2(f.qty * f.price)) : ''}" autocomplete="off"></label>
    </div>
    <div class="field"><span>Kanalas</span>
      <div class="chips grid3" data-group="channel">${CHANNELS.map(c =>
        `<button type="button" class="chip ${c === f.channel ? 'on' : ''}" data-val="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>
    <div class="row2">
      <label class="field"><span>Pirkėjas (nebūtina)</span><input id="s-buyer" list="dl-buyers" value="${esc(f.buyer || '')}" autocomplete="off" autocapitalize="words"></label>
      <label class="field"><span>Data</span><input id="s-date" type="date" value="${esc(f.date)}"></label>
    </div>
    ${datalist('dl-buyers', buyers)}
    <label class="field"><span>Pastaba (nebūtina)</span><input id="s-note" value="${esc(f.note || '')}" autocomplete="off"></label>
    <div class="preview" id="s-preview" aria-live="polite"></div>`;
  const footer = `${existing ? `<button class="btn danger" id="s-del">Ištrinti</button>` : ''}
    <button class="btn primary grow" id="s-save">Išsaugoti pardavimą</button>`;

  openSheet(existing ? 'Redaguoti pardavimą' : 'Naujas pardavimas', body, footer, sheet => {
    const qtyEl = $('#s-qty', sheet), priceEl = $('#s-price', sheet), totalEl = $('#s-total', sheet);
    const prod = () => S.get(f.productId);
    const cost = () => (existing && existing.productId === f.productId ? existing.cost : prod()?.cost) || 0;

    function renderPacks() {
      const p = prod();
      $('#s-packs', sheet).innerHTML = PACKS.map(n => {
        const pr = p?.prices?.[n];
        return `<button type="button" class="chip big ${f.pack === n ? 'on' : ''}" data-val="${n}"><b>${n} vnt.</b><small>${pr ? eur(pr) : 'kaina –'}</small></button>`;
      }).join('') + `<button type="button" class="chip big ${f.pack === 'x' ? 'on' : ''}" data-val="x"><b>Kita</b><small>įvesti</small></button>`;
      chipGroup(sheet, 'pack', v => {
        if (v === 'x') { f.pack = 'x'; qtyEl.focus(); qtyEl.select(); return; }
        const n = +v; f.pack = n;
        const pr = prod()?.prices?.[n];
        qtyEl.value = n;
        if (pr) { priceEl.value = inVal(r4(pr / n)); totalEl.value = inVal(r2(pr)); }
        else if (!isNaN(num(priceEl.value))) totalEl.value = inVal(r2(num(priceEl.value) * n));
        else priceEl.focus();
        preview();
      });
    }
    function preview() {
      const q = num(qtyEl.value), pr = num(priceEl.value);
      const el = $('#s-preview', sheet);
      if (!(q > 0) || isNaN(pr)) { el.innerHTML = `<span class="muted">Savikaina ${eur4(cost())} / vnt.</span>`; return; }
      const pf = (pr - cost()) * q, rv = pr * q;
      let available = st[f.productId] || 0;
      if (existing && existing.productId === f.productId) available += existing.qty;
      const left = available - q;
      el.innerHTML = `<div class="pv-main"><span>Pelnas</span><b class="${pf < 0 ? 'neg' : 'pos'}">${eur(pf)}</b></div>
        <div class="pv-sub">Apyvarta ${eur(rv)} · marža ${pct(pf / rv)} · savikaina ${eur4(cost())}/vnt.</div>
        <div class="pv-sub ${left < 0 ? 'neg' : left < settings().lowStock ? 'warn-t' : ''}">Liks sandėlyje: ${qty(left)} vnt.${left < 0 ? ' – tiek neturite!' : ''}</div>`;
    }
    renderPacks();
    preview();
    chipGroup(sheet, 'product', v => {
      f.productId = v;
      const p = prod();
      if (typeof f.pack === 'number' && p?.prices?.[f.pack]) {
        priceEl.value = inVal(r4(p.prices[f.pack] / f.pack));
        totalEl.value = inVal(r2(p.prices[f.pack]));
      }
      renderPacks(); preview();
    });
    chipGroup(sheet, 'channel', v => { f.channel = v; });
    qtyEl.addEventListener('input', () => {
      const q = num(qtyEl.value), pr = num(priceEl.value);
      f.pack = PACKS.includes(q) && f.pack === q ? q : (f.pack === 'x' ? 'x' : null);
      if (q > 0 && !isNaN(pr)) totalEl.value = inVal(r2(q * pr));
      $$('[data-group="pack"] [data-val]', sheet).forEach(b => b.classList.toggle('on', String(f.pack) === b.dataset.val));
      preview();
    });
    priceEl.addEventListener('input', () => {
      const q = num(qtyEl.value), pr = num(priceEl.value);
      if (q > 0 && !isNaN(pr)) totalEl.value = inVal(r2(q * pr));
      preview();
    });
    totalEl.addEventListener('input', () => {
      const q = num(qtyEl.value), t = num(totalEl.value);
      if (q > 0 && !isNaN(t)) priceEl.value = inVal(r4(t / q));
      preview();
    });

    $('#s-save', sheet).onclick = () => {
      const q = num(qtyEl.value), pr = num(priceEl.value);
      if (!(q > 0) || !Number.isInteger(q)) { toast('Įveskite kiekį'); qtyEl.focus(); return; }
      if (isNaN(pr) || pr < 0) { toast('Įveskite kainą'); priceEl.focus(); return; }
      const date = $('#s-date', sheet).value || iso();
      const rec = S.put('sale', {
        ...(existing || {}),
        date, productId: f.productId, qty: q, price: r4(pr), cost: cost(),
        channel: f.channel, buyer: $('#s-buyer', sheet).value.trim(), note: $('#s-note', sheet).value.trim(),
        pack: typeof f.pack === 'number' ? f.pack : null,
      });
      S.setLs('lastProduct', f.productId);
      S.setLs('lastChannel', f.channel);
      closeSheet();
      const left = stockMap()[f.productId];
      const lowMsg = left < settings().lowStock ? ` · liko tik ${qty(left)} vnt.!` : '';
      toast(`${existing ? 'Atnaujinta' : 'Išsaugota'} · pelnas ${eur(profit(rec))}${lowMsg}`, left < settings().lowStock ? 'warn' : '');
    };
    if (existing) $('#s-del', sheet).onclick = () => deleteWithUndo(existing.id, 'Pardavimas ištrintas');
  });
}

function deleteWithUndo(id, msg) {
  S.remove(id);
  closeSheet();
  toast(msg, '', { label: 'Atšaukti', fn: () => S.undelete(id) });
}

// ---------- Prekės forma ----------
function openProductSheet(existing) {
  const st = stockMap();
  const p = existing ? { ...existing, prices: { ...(existing.prices || {}) } }
    : { size: '', sku: '', name: '', photoId: null, cost: null, prices: {}, active: true, order: products().length + 1 };
  let photo = p.photoId ? S.get(p.photoId) : null;
  let newPhoto = null;
  const curStock = existing ? st[existing.id] || 0 : 0;
  const skuAuto = !existing || p.sku === skuFromSize(p.size);
  const body = `
    <div class="row2">
      <label class="field"><span>Dydis, mm</span><input id="p-size" value="${esc(p.size)}" placeholder="350x450+50" autocomplete="off" autocapitalize="off"></label>
      <label class="field"><span>SKU</span><input id="p-sku" value="${esc(p.sku)}" placeholder="VOK-350x450-50" autocomplete="off" autocapitalize="characters" class="mono"></label>
    </div>
    <label class="field"><span>Pavadinimas svetainėje (nebūtina)</span><input id="p-name" value="${esc(p.name || '')}" placeholder="Kurjeriniai vokeliai 350×450 mm" autocomplete="off"></label>
    <div class="field"><span>Nuotrauka svetainei (nebūtina)</span>
      <div id="p-photo"></div>
      <label class="btn block file-btn">${icon('camera')} Fotografuoti / pasirinkti nuotrauką
        <input id="p-photo-input" type="file" accept="image/png,image/webp,image/*" hidden></label>
    </div>
    <div class="row2">
      <label class="field"><span>Savikaina už vnt., €</span><input id="p-cost" inputmode="decimal" value="${inVal(p.cost)}" autocomplete="off"></label>
      <label class="field"><span>Likutis, vnt.</span><input id="p-stock" inputmode="numeric" value="${curStock}" autocomplete="off"></label>
    </div>
    <div class="field"><span>Pardavimo kaina už pakuotę, €</span>
      <div class="row3">${PACKS.map(n => `<label class="field sub"><span>${n} vnt.</span>
        <input id="p-pr-${n}" inputmode="decimal" value="${inVal(p.prices[n])}" autocomplete="off"><small id="p-hint-${n}" class="muted"></small></label>`).join('')}</div>
    </div>
    <label class="switch"><input type="checkbox" id="p-active" ${p.active !== false ? 'checked' : ''}><span>Rodyti pardavimo lange</span></label>
    <p class="muted small">Pakeitus likutį, sukuriamas likučio koregavimas (pvz. po inventorizacijos). Savikaina atnaujinama automatiškai, kai įvedate pirkimą.</p>`;
  const footer = `${existing ? `<button class="btn danger" id="p-del">Ištrinti</button>` : ''}
    <button class="btn primary grow" id="p-save">Išsaugoti</button>`;
  openSheet(existing ? p.size : 'Nauja prekė', body, footer, sheet => {
    const sizeEl = $('#p-size', sheet), skuEl = $('#p-sku', sheet), costEl = $('#p-cost', sheet);
    let auto = skuAuto;
    sizeEl.addEventListener('input', () => { if (auto) skuEl.value = sizeEl.value.trim() ? skuFromSize(sizeEl.value.trim()) : ''; });
    skuEl.addEventListener('input', () => { auto = false; });
    const hints = () => PACKS.forEach(n => {
      const pr = num($('#p-pr-' + n, sheet).value), c = num(costEl.value);
      $('#p-hint-' + n, sheet).textContent = pr > 0
        ? `${eur4(pr / n)}/vnt.${c >= 0 ? ` · +${eur(pr - c * n)}` : ''}` : '';
    });
    sheet.addEventListener('input', hints);
    hints();
    function showPhoto() {
      const ph = newPhoto || photo;
      $('#p-photo', sheet).innerHTML = ph ? `<div class="file-prev"><img src="${esc(ph.dataUrl)}" alt="Prekės nuotrauka">
        <button type="button" class="btn small" id="p-rmphoto">Pašalinti</button></div>` : '';
      $('#p-rmphoto', sheet)?.addEventListener('click', () => { newPhoto = null; photo = null; showPhoto(); });
    }
    $('#p-photo-input', sheet).addEventListener('change', async e => {
      const fi = e.target.files[0];
      if (!fi) return;
      try { newPhoto = await photoToStored(fi); showPhoto(); }
      catch (err) { toast(err.message || 'Nepavyko įkelti nuotraukos'); }
    });
    showPhoto();
    $('#p-save', sheet).onclick = () => {
      const size = sizeEl.value.trim();
      const cost = num(costEl.value);
      if (!size) { toast('Įveskite dydį'); sizeEl.focus(); return; }
      if (isNaN(cost) || cost < 0) { toast('Įveskite savikainą'); costEl.focus(); return; }
      const prices = {};
      for (const n of PACKS) { const v = num($('#p-pr-' + n, sheet).value); if (v > 0) prices[n] = r2(v); }
      let photoId = photo ? photo.id : null;
      if (newPhoto) photoId = S.put('file', newPhoto).id;
      if (p.photoId && p.photoId !== photoId) S.remove(p.photoId);
      const rec = S.put('product', {
        ...p, size, sku: skuEl.value.trim() || skuFromSize(size), cost: r4(cost), prices,
        name: $('#p-name', sheet).value.trim(), photoId,
        active: $('#p-active', sheet).checked,
      });
      const newStock = parseInt($('#p-stock', sheet).value, 10);
      if (!isNaN(newStock) && newStock !== curStock) {
        S.put('adjust', { date: iso(), productId: rec.id, delta: newStock - curStock, note: 'Likučio koregavimas' });
      }
      closeSheet();
      toast('Prekė išsaugota');
    };
    if (existing) $('#p-del', sheet).onclick = () => {
      if (!confirm(`Ištrinti ${p.size}? Seni pardavimai liks.`)) return;
      deleteWithUndo(existing.id, 'Prekė ištrinta');
    };
  });
}

// ---------- Pirkimo forma ----------
function openPurchaseSheet(existing) {
  const prods = products();
  if (!prods.length) { toast('Pirmiausia pridėkite prekę'); return; }
  const st = stockMap();
  const f = existing ? { ...existing } : { date: iso(), productId: prods[0].id, supplier: S.ls('lastSupplier') || '', qty: null, total: null, fileId: null, note: '' };
  let file = f.fileId ? S.get(f.fileId) : null;
  let newFile = null;
  const body = `
    <div class="row2">
      <label class="field"><span>Data</span><input id="u-date" type="date" value="${esc(f.date)}"></label>
      <label class="field"><span>Tiekėjas</span><input id="u-sup" list="dl-sup" value="${esc(f.supplier)}" autocomplete="off"></label>
    </div>
    ${datalist('dl-sup', purchases().sort(byDateDesc).map(p => p.supplier))}
    <div class="field"><span>Prekė</span>
      <div class="chips grid2" data-group="uprod">${prods.map(p => `
        <button type="button" class="chip big ${p.id === f.productId ? 'on' : ''}" data-val="${p.id}"><b>${esc(p.size)}</b><small>${qty(st[p.id])} vnt.</small></button>`).join('')}</div></div>
    <div class="row2">
      <label class="field"><span>Kiekis, vnt.</span><input id="u-qty" inputmode="numeric" value="${inVal(f.qty)}" autocomplete="off"></label>
      <label class="field"><span>Bendra suma, €</span><input id="u-total" inputmode="decimal" value="${inVal(f.total)}" autocomplete="off"></label>
    </div>
    <div class="preview" id="u-preview"></div>
    <div class="field"><span>Sąskaitos nuotrauka</span>
      <div id="u-file"></div>
      <label class="btn block file-btn">${icon('camera')} Fotografuoti / pasirinkti failą
        <input id="u-input" type="file" accept="image/*,application/pdf" hidden></label>
    </div>
    <label class="field"><span>Pastaba (nebūtina)</span><input id="u-note" value="${esc(f.note || '')}" autocomplete="off"></label>`;
  const footer = `${existing ? `<button class="btn danger" id="u-del">Ištrinti</button>` : ''}
    <button class="btn primary grow" id="u-save">Išsaugoti pirkimą</button>`;
  openSheet(existing ? 'Redaguoti pirkimą' : 'Naujas pirkimas', body, footer, sheet => {
    const qEl = $('#u-qty', sheet), tEl = $('#u-total', sheet);
    function preview() {
      const q = num(qEl.value), t = num(tEl.value);
      const p = S.get(f.productId);
      const el = $('#u-preview', sheet);
      if (!(q > 0) || !(t >= 0)) { el.innerHTML = `<span class="muted">Dabartinė savikaina ${eur4(p?.cost)} / vnt.</span>`; return; }
      const unit = t / q;
      if (existing) { el.innerHTML = `<div class="pv-main"><span>Savikaina</span><b>${eur4(unit)} / vnt.</b></div>
        <div class="pv-sub">Redaguojant prekės savikaina nekeičiama automatiškai – ją galite pakoreguoti prekės kortelėje.</div>`; return; }
      const s0 = Math.max(0, st[f.productId] || 0);
      const avg = (s0 * (p?.cost || 0) + t) / (s0 + q);
      el.innerHTML = `<div class="pv-main"><span>Šio pirkimo savikaina</span><b>${eur4(unit)} / vnt.</b></div>
        <div class="pv-sub">Nauja vidutinė savikaina: <b>${eur4(avg)}</b> (buvo ${eur4(p?.cost)}) · likutis bus ${qty(s0 + q)} vnt.</div>`;
    }
    function showFile() {
      const fl = newFile || file;
      $('#u-file', sheet).innerHTML = fl ? `<div class="file-prev">
        ${fl.mime?.startsWith('image/') ? `<img src="${esc(fl.dataUrl)}" alt="Sąskaita">` : `<div class="pdf">${icon('file')} ${esc(fl.name || 'PDF')}</div>`}
        <button type="button" class="btn small" id="u-rmfile">Pašalinti</button></div>` : '';
      $('#u-rmfile', sheet)?.addEventListener('click', () => { newFile = null; file = null; showFile(); });
    }
    chipGroup(sheet, 'uprod', v => { f.productId = v; preview(); });
    qEl.addEventListener('input', preview);
    tEl.addEventListener('input', preview);
    $('#u-input', sheet).addEventListener('change', async e => {
      const fi = e.target.files[0];
      if (!fi) return;
      try { newFile = await fileToStored(fi); showFile(); }
      catch (err) { toast(err.message || 'Nepavyko įkelti failo'); }
    });
    preview(); showFile();
    $('#u-save', sheet).onclick = () => {
      const q = num(qEl.value), t = num(tEl.value);
      if (!(q > 0) || !Number.isInteger(q)) { toast('Įveskite kiekį'); qEl.focus(); return; }
      if (isNaN(t) || t < 0) { toast('Įveskite sumą'); tEl.focus(); return; }
      let fileId = file ? file.id : null;
      if (newFile) fileId = S.put('file', newFile).id;
      if (f.fileId && f.fileId !== fileId) S.remove(f.fileId);
      const supplier = $('#u-sup', sheet).value.trim();
      const unitCost = r4(t / q);
      if (!existing) {
        const p = S.get(f.productId);
        const s0 = Math.max(0, st[f.productId] || 0);
        const avg = r4((s0 * (p.cost || 0) + t) / (s0 + q));
        S.put('product', { ...p, cost: avg });
      }
      S.put('purchase', {
        ...(existing || {}),
        date: $('#u-date', sheet).value || iso(), supplier, productId: f.productId,
        qty: q, total: r2(t), unitCost, fileId, note: $('#u-note', sheet).value.trim(),
      });
      if (supplier) S.setLs('lastSupplier', supplier);
      closeSheet();
      toast(existing ? 'Pirkimas atnaujintas' : `Pirkimas išsaugotas · +${qty(q)} vnt.`);
    };
    if (existing) $('#u-del', sheet).onclick = () => {
      if (!confirm('Ištrinti pirkimą? Likutis sumažės.')) return;
      deleteWithUndo(existing.id, 'Pirkimas ištrintas');
    };
  });
}

function loadImg(file) {
  return new Promise((resolve, reject) => {
    const u = URL.createObjectURL(file);
    const i = new Image();
    i.onload = () => { resolve(i); URL.revokeObjectURL(u); };
    i.onerror = () => { reject(new Error('Nepavyko atidaryti nuotraukos')); URL.revokeObjectURL(u); };
    i.src = u;
  });
}
function readDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}
// Prekės nuotrauka svetainei: permatomas fonas išlieka (PNG/WebP, ne JPEG).
async function photoToStored(file) {
  if (!file.type.startsWith('image/')) throw new Error('Pasirinkite nuotrauką');
  const img = await loadImg(file);
  const max = 900;
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(img, 0, 0, w, h);
  let dataUrl = c.toDataURL('image/webp', 0.85);
  let mime = 'image/webp';
  if (!dataUrl.startsWith('data:image/webp')) { dataUrl = c.toDataURL('image/png'); mime = 'image/png'; }
  if (dataUrl.length > 2.5 * 1024 * 1024) throw new Error('Nuotrauka per didelė');
  return { name: file.name, mime, dataUrl };
}
const PDF = 'application/pdf';
async function fileToStored(file, max = 1600) {
  if (file.type.startsWith('image/')) {
    const img = await loadImg(file);
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return { name: file.name, mime: 'image/jpeg', dataUrl: c.toDataURL('image/jpeg', 0.72) };
  }
  if (file.size > 3 * 1024 * 1024) throw new Error('Failas per didelis (daugiausia 3 MB)');
  // Kai kurie telefonai PDF failo tipo nenurodo, tada žiūrime į pavadinimą.
  if (file.type ? file.type !== PDF : !/\.pdf$/i.test(file.name)) throw new Error('Galima įkelti tik nuotrauką arba PDF');
  return { name: file.name, mime: PDF, dataUrl: (await readDataURL(file)).replace(/^data:[^;,]*/, 'data:' + PDF) };
}
async function openFileViewer(id) {
  const f = S.get(id);
  if (!f) return toast('Failas nerastas');
  // Tipas parenkamas čia, ne iš failo: HTML ar SVG faile galėtų būti kodo.
  const type = /^data:(image\/(?:png|jpeg|webp|gif))[;,]/i.exec(f.dataUrl || '')?.[1] || PDF;
  const blob = await (await fetch(f.dataUrl)).blob();
  const url = URL.createObjectURL(new Blob([blob], { type }));
  window.open(url, '_blank');
}

// ---------- Eksportas ----------
function download(name, content, type) {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
function exportJSON() {
  const data = { app: 'pakuotes24', version: 1, exportedAt: new Date().toISOString(), records: S.exportAll() };
  download(`pakuotes24-kopija-${iso()}.json`, JSON.stringify(data), 'application/json');
  S.setLs('lastBackup', Date.now());
  render();
}
async function importJSON(file) {
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.records)) throw new Error();
    if (!confirm(`Atkurti ${data.records.length} įrašų? Naujesni duomenys nebus perrašyti.`)) return;
    const n = await S.importAll(data.records);
    toast(`Atkurta įrašų: ${n}`);
  } catch { toast('Netinkamas kopijos failas'); }
}
const csvNum = n => (n == null || isNaN(n) ? '' : String(n).replace('.', ','));
function csv(rows) {
  const cell = v => {
    const s = typeof v === 'number' ? csvNum(v) : String(v ?? '');
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\uFEFF' + rows.map(r => r.map(cell).join(';')).join('\r\n');
}
function exportCSV(type) {
  let rows;
  const st = stockMap();
  if (type === 'sales') {
    rows = [['Data', 'Prekė', 'SKU', 'Kiekis', 'Kaina vnt. €', 'Savikaina vnt. €', 'Apyvarta €', 'Pelnas €', 'Kanalas', 'Pirkėjas', 'Pastaba']];
    for (const s of sales().sort(byDateDesc)) rows.push([s.date, pname(s.productId), S.getRaw(s.productId)?.sku || '', s.qty, s.price, s.cost, r2(rev(s)), r2(profit(s)), s.channel, s.buyer || '', s.note || '']);
  } else if (type === 'purchases') {
    rows = [['Data', 'Tiekėjas', 'Prekė', 'SKU', 'Kiekis', 'Suma €', 'Savikaina vnt. €', 'Sąskaita', 'Pastaba']];
    for (const p of purchases().sort(byDateDesc)) rows.push([p.date, p.supplier || '', pname(p.productId), S.getRaw(p.productId)?.sku || '', p.qty, p.total, p.unitCost, p.fileId ? 'yra' : '', p.note || '']);
  } else if (type === 'products') {
    rows = [['Dydis', 'SKU', 'Savikaina vnt. €', ...PACKS.map(n => `Kaina ${n} vnt. €`), 'Likutis vnt.', 'Likučio vertė €']];
    for (const p of products()) rows.push([p.size, p.sku, p.cost, ...PACKS.map(n => p.prices?.[n] ?? ''), st[p.id] || 0, r2((st[p.id] || 0) * p.cost)]);
  } else if (type === 'customers') {
    rows = [['Pirkėjas', 'Kanalai', 'Užsakymų', 'Vnt.', 'Apyvarta €', 'Pelnas €', 'Paskutinis užsakymas']];
    const m = new Map();
    for (const s of sales()) {
      if (!s.buyer?.trim()) continue;
      const k = s.buyer.trim().toLowerCase();
      const c = m.get(k) || { name: s.buyer.trim(), ch: new Set(), n: 0, q: 0, rev: 0, pf: 0, last: '' };
      c.ch.add(s.channel); c.n++; c.q += s.qty; c.rev += rev(s); c.pf += profit(s); if (s.date > c.last) c.last = s.date;
      m.set(k, c);
    }
    for (const c of m.values()) rows.push([c.name, [...c.ch].join(', '), c.n, c.q, r2(c.rev), r2(c.pf), c.last]);
  }
  const names = { sales: 'pardavimai', purchases: 'pirkimai', products: 'prekes', customers: 'klientai' };
  download(`pakuotes24-${names[type]}-${iso()}.csv`, csv(rows), 'text/csv;charset=utf-8');
}

// ---------- Pranešimai ----------
let toastTimer;
function toast(msg, kind = '', action) {
  const t = $('#toast');
  t.className = 'toast show ' + kind;
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button class="toast-btn">${esc(action.label)}</button>` : ''}`;
  if (action) t.querySelector('button').onclick = () => { action.fn(); t.className = 'toast'; };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = 'toast'; }, action ? 6000 : 3500);
}

// ---------- Tema ir sinchronizavimo indikatorius ----------
function applyTheme() {
  const t = S.ls('theme') || 'auto';
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.dataset.theme = t;
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  $('meta[name="theme-color"]').setAttribute('content', dark ? '#14171c' : '#ffffff');
}
function updateSyncPill() {
  const b = $('#syncBtn');
  const st = S.status.state;
  const conf = !!S.getConfig().url;
  const map = {
    off: ['off', 'Tik įrenginyje'], ok: ['ok', 'Sinchronizuota'], syncing: ['busy', 'Sinchronizuojama…'],
    error: ['err', 'Sinchr. klaida'], offline: ['off', 'Be ryšio'], auth: ['err', 'Prisijunkite'],
  };
  const [cls, label] = conf ? map[st] || map.off : map.off;
  b.className = 'sync-pill ' + cls;
  b.innerHTML = `<i></i><span>${label}</span>`;
  b.title = syncLabel();
  if (route() === 'sync' && !sheetOpen) {
    const el = $('.sync-state');
    if (el) { el.className = 'sync-state ' + st; el.innerHTML = `<b>Būsena:</b> ${esc(syncLabel())}`; }
  }
}

// ---------- Paleidimas ----------
async function main() {
  applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  try { await S.init(); }
  catch {
    $('#view').innerHTML = '<p class="empty">Nepavyko atidaryti duomenų bazės. Patikrinkite, ar naršyklė neveikia privačiu režimu.</p>';
    return;
  }
  seed();
  $('#syncBtn').onclick = () => go('#/sync');
  $$('[data-newsale]').forEach(b => b.onclick = () => openSaleSheet(null));
  document.addEventListener('change', e => { if (e.target.id === 'importFile' && e.target.files[0]) importJSON(e.target.files[0]); });
  let raf;
  S.onChange(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(render); });
  S.onStatus(updateSyncPill);
  window.addEventListener('hashchange', () => { if (sheetOpen) removeSheet(); render(); });
  render();
  updateSyncPill();
  S.sync();
  window.addEventListener('online', () => S.sync());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') S.sync(); });
  setInterval(() => { if (document.visibilityState === 'visible') S.sync(); }, 30000);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
main();
