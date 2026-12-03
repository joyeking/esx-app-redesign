/* =========================================================
   ESX — design study / interaction layer
   Plain JavaScript. No framework, no backend, no build step.
   ========================================================= */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/* ---------------- Mock data ---------------- */

const SECURITIES = [
  { sym: 'AWIN', name: 'Awash Insurance Company', board: 'MAINBOARD', price: 1500.00, change: 1000.00, pct: 200.00, vol: 1800, high: 1500, low: 1500, open: 500 },
  { sym: 'WGBX', name: 'Wegagen Bank', board: 'MAINBOARD', price: 1110.00, change: 10.00, pct: 0.91, vol: 39, high: 1110, low: 1110, open: 1100 },
  { sym: 'BOAX', name: 'Bank of Abyssinia', board: 'MAINBOARD', price: 1860.00, change: 9.81, pct: 0.53, vol: 1, high: 1860, low: 1860, open: 1850.19 },
  { sym: 'TELE', name: 'Ethio Telecom', board: 'MAINBOARD', price: 410.00, change: -0.58, pct: -0.14, vol: 1971, high: 410, low: 407, open: 408 },
  { sym: 'GDAB', name: 'Global Insurance', board: 'MAINBOARD', price: 1000.00, change: -22.80, pct: -2.23, vol: 169, high: 1050, low: 1000, open: 1022.80 },
  { sym: 'AWAB', name: 'Awash Bank', board: 'MAINBOARD', price: 2300.00, change: -26.17, pct: -1.25, vol: 250, high: 2310, low: 2300, open: 2326.17 },
];

const ACCOUNTS = [
  { id: 'ET93ETHF00134994', name: 'Yohannes Assefa Deme', type: 'Individual · Margin', cash: 0, buying: 0, holdings: 25 },
  { id: 'ET93ETHF00134995', name: 'Yohannes Assefa Deme', type: 'Individual · Cash', cash: 12450, buying: 12450, holdings: 0 },
];

const PORTFOLIO = {
  invested: 34544.08,
  current: 46500.00,
  gain: 11955.92,
  gainPct: 34.61,
  dayGain: 0,
  dayPct: 0,
  totalVolume: 25,
  foreign: 0,
};

const HOLDINGS = [
  { sym: 'BOAX', name: 'Bank of Abyssinia', qty: 25, avg: 1381.76, last: 1860.00, low: 1860, high: 1860 },
];

const REPORT_SUBS = {
  orders: ['Pending', 'Working', 'Executed', 'Event log'],
  market: ['Summary', 'Securities', 'Turnover'],
  trading: ['Buys', 'Sells', 'Net positions'],
  obligation: ['Client money', 'Client delivery'],
  levies: ['Exchange levy', 'Regulatory fee'],
};

const REPORT_TITLES = {
  orders: 'Order activity report',
  market: 'Market activity report',
  trading: 'Trading summary report',
  obligation: 'Client money obligation',
  levies: 'Levies & fees report',
};

const state = {
  screen: 'login',
  accountIndex: 0,
  marketSegment: 'equities',
  marketSort: 'gainers',
  search: '',
  favorites: new Set(['WGBX']),
  portfolioTab: 'overview',
  selectedSymbol: null,
  orderTab: 'details',
  chartSymbol: 'WGBX',
  chartRange: '1W',
  chartType: 'candle',
  reportType: 'obligation',
  reportSub: 'client money',
  reportGenerated: false,
  orders: [],
  fullscreen: false,
  messages: [
    { icon: 'i-spark', title: 'Order executed', text: 'Your buy order for 25 BOAX shares was filled at ETB 1,860.00.', time: 'Today · 14:52', unread: true },
    { icon: 'i-info', title: 'Market notice', text: 'The trading session closes at 15:00 EAT. Please submit orders before close.', time: 'Today · 09:15', unread: true },
    { icon: 'i-shield', title: 'Security alert', text: 'A new sign-in to your account was detected from Chrome on Windows.', time: 'Yesterday · 18:04', unread: false },
  ],
};

/* ---------------- Helpers ---------------- */

function money(n, dp = 2) {
  return Number(n).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
}
function sign(n, dp = 2) {
  return (n > 0 ? '+' : n < 0 ? '−' : '') + money(Math.abs(n), dp);
}
function pct(n) {
  return sign(n, 2) + '%';
}
function icon(id, cls = '') {
  return `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
}
function sec(sym) {
  return SECURITIES.find(s => s.sym === sym);
}
function seeded(seed) {
  let a = seed >>> 0;
  return function () {
    a += 0x6D2B79F5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (Math.imul(h, 31) + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}
/* ---------------- Accessibility & routing helpers ---------------- */

function announce(msg) {
  const el = $('#sr-status');
  if (!el) return;
  el.textContent = '';
  requestAnimationFrame(() => { el.textContent = msg; });
}

const ROUTE = { login: 'login', watchlist: 'markets', portfolio: 'portfolio', chart: 'charts', order: 'trade', reports: 'reports' };
const ROUTE_REV = Object.fromEntries(Object.entries(ROUTE).map(([k, v]) => [v, k]));
const SCREEN_LABEL = { login: 'Sign in', watchlist: 'Markets', portfolio: 'Portfolio', chart: 'Charts', order: 'Trade', reports: 'Reports' };
let sheetReturnFocus = null;

function focusScreen(name) {
  const screen = $('.screen[data-screen="' + name + '"]');
  const heading = screen && screen.querySelector('h1,h2');
  if (!heading) return;
  if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
  try { heading.focus({ preventScroll: true }); } catch (e) { heading.focus(); }
}
function setFieldError(input, message) {
  if (!input) return;
  const error = document.getElementById(input.id + '-error');
  input.setAttribute('aria-invalid', 'true');
  const wrap = input.closest('.input-wrap,.select-wrap');
  if (wrap) wrap.classList.add('is-invalid');
  if (error) { error.textContent = message; error.classList.add('is-show'); }
}
function clearFieldError(input) {
  if (!input) return;
  input.removeAttribute('aria-invalid');
  const wrap = input.closest('.input-wrap,.select-wrap');
  if (wrap) wrap.classList.remove('is-invalid');
  const error = document.getElementById(input.id + '-error');
  if (error) { error.textContent = ''; error.classList.remove('is-show'); }
}
function focusFirstInvalid(root) {
  const first = root && root.querySelector('[aria-invalid="true"]');
  if (first) { first.focus(); return true; }
  return false;
}
function routeFromHash() {
  const key = (location.hash.replace(/^#\/?/, '') || 'login');
  const name = ROUTE_REV[key] || 'login';
  if (name !== state.screen) navigate(name, { fromHash: true });
}

/* ---------------- Theme ---------------- */

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0b1120' : '#f6f8fa');
  try { localStorage.setItem('esx-theme', theme); } catch (e) { /* storage disabled */ }
  $$('.theme-toggle').forEach(b => b.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false'));
  $$('.theme-toggle use').forEach(u => u.setAttribute('href', theme === 'dark' ? '#i-sun' : '#i-moon'));
  $$('.theme-toggle').forEach(b => b.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'));
}
function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  toast(next === 'dark' ? 'Dark mode on' : 'Light mode on', next === 'dark' ? 'i-moon' : 'i-sun');
}

function toast(msg, ic = 'i-check') {
  const wrap = $('#toast-wrap');
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.innerHTML = icon(ic);
  const label = document.createElement('span');
  label.textContent = msg;
  el.appendChild(label);
  wrap.appendChild(el);
  setTimeout(() => {
    el.classList.add('is-out');
    setTimeout(() => el.remove(), 250);
  }, 2600);
}

/* ---------------- Navigation ---------------- */

const NAV_SCREENS = ['watchlist', 'chart', 'order', 'reports'];

function navigate(name, opts = {}) {
  state.screen = name;
  if (state.fullscreen && name !== 'chart') exitFullscreen();
  closeSheet(true, false);
  $$('.screen').forEach(s => s.classList.toggle('is-active', s.dataset.screen === name));
  $('#tabbar').style.display = NAV_SCREENS.includes(name) ? 'grid' : 'none';
  $$('.tabbar-item').forEach(b => {
    const on = b.dataset.nav === name;
    b.classList.toggle('is-active', on);
    if (on) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  $('#view-portfolio').classList.toggle('is-hidden', name !== 'watchlist');
  $('#viewport').scrollTop = 0;
  if (name === 'chart') renderChart();
  if (!opts.fromHash && !opts.replace) {
    try { history.pushState({ screen: name }, '', '#/' + (ROUTE[name] || name)); } catch (e) { /* file:// restrictions */ }
  }
  announce(SCREEN_LABEL[name] + ' screen');
  if (!opts.noFocus) focusScreen(name);
}

/* ---------------- Sheets ---------------- */

let openSheetName = null;
function openSheet(name) {
  const returnTo = document.activeElement;
  closeSheet(true, false);
  const sheet = $('#sheet-' + name);
  if (!sheet) return;
  sheetReturnFocus = returnTo && returnTo !== document.body ? returnTo : null;
  openSheetName = name;
  $('#backdrop').classList.add('is-open');
  sheet.classList.add('is-open');
  if (name === 'symbol') renderSymbolList();
  if (name === 'account') renderAccountList();
  const first = sheet.querySelector('input,button,[tabindex]:not([tabindex="-1"])');
  if (first) requestAnimationFrame(() => { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } });
  announce((sheet.querySelector('h3') ? sheet.querySelector('h3').textContent : 'Panel') + ' opened');
}
function closeSheet(instant = false, restore = true) {
  if (openSheetName) {
    const sheet = $('#sheet-' + openSheetName);
    if (sheet) sheet.classList.remove('is-open');
  }
  openSheetName = null;
  $('#backdrop').classList.remove('is-open');
  if (instant) $$('.sheet').forEach(s => s.classList.remove('is-open'));
  if (restore && sheetReturnFocus && document.contains(sheetReturnFocus)) {
    try { sheetReturnFocus.focus({ preventScroll: true }); } catch (e) { sheetReturnFocus.focus(); }
  }
  sheetReturnFocus = null;
}
function showInfo(title, html) {
  $('#info-title').textContent = title;
  $('#info-body').innerHTML = `<div class="info-text">${html}</div>`;
  openSheet('info');
}

/* ---------------- Watchlist ---------------- */

function renderSummary() {
  const grid = $('#summary-grid');
  grid.innerHTML = `
    <div class="summary-card">
      <div class="summary-card__top"><span class="summary-card__name">Mainboard</span><span class="summary-card__status">Open</span></div>
      <div class="summary-card__rows">
        <div class="summary-card__row"><span>Trades</span><b>18</b></div>
        <div class="summary-card__row"><span>Volume</span><b>2,430</b></div>
        <div class="summary-card__row"><span>Value</span><b>1,598,574</b></div>
      </div>
    </div>
    <div class="summary-card summary-card--alt">
      <div class="summary-card__top"><span class="summary-card__name">Debt market</span><span class="summary-card__status">Open</span></div>
      <div class="summary-card__rows">
        <div class="summary-card__row"><span>Trades</span><b>0</b></div>
        <div class="summary-card__row"><span>Volume</span><b>0</b></div>
        <div class="summary-card__row"><span>Value</span><b>—</b></div>
      </div>
    </div>`;
}

function sparkline(sym, up) {
  const rand = seeded(hash(sym));
  const pts = [];
  let v = 50;
  for (let i = 0; i < 18; i++) {
    v += (rand() - (up ? 0.38 : 0.62)) * 14;
    v = Math.max(8, Math.min(58, v));
    pts.push(v);
  }
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${(i / 17 * 72 + 1).toFixed(1)},${(60 - p).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 74 24" preserveAspectRatio="none"><path d="${d}" stroke="${up ? 'var(--pos)' : 'var(--neg)'}"/></svg>`;
}

function visibleSecurities() {
  let list = SECURITIES.slice();
  if (state.marketSegment === 'favorites') list = list.filter(s => state.favorites.has(s.sym));
  else if (state.marketSegment === 'bonds') list = list.filter(s => ['TELE', 'AWAB'].includes(s.sym));
  else if (state.marketSegment === 'etfs') list = [];
  const q = state.search.trim().toLowerCase();
  if (q) list = list.filter(s => s.sym.toLowerCase().includes(q) || s.name.toLowerCase().includes(q));
  if (state.marketSort === 'gainers') list.sort((a, b) => b.pct - a.pct);
  if (state.marketSort === 'losers') list.sort((a, b) => a.pct - b.pct);
  if (state.marketSort === 'volume') list.sort((a, b) => b.vol - a.vol);
  return list;
}

function renderSecurities() {
  const list = visibleSecurities();
  const el = $('#security-list');
  if (!list.length) {
    el.innerHTML = emptyBlock(
      state.marketSegment === 'etfs' ? 'No ETFs listed yet' :
      state.marketSegment === 'favorites' ? 'No favorites yet' : 'No matching securities',
      state.marketSegment === 'favorites' ? 'Tap the star beside a security to add it here.' : 'Try a different search term or filter.',
      'i-star'
    );
    return;
  }
  el.innerHTML = list.map(s => {
    const up = s.change >= 0;
    const bid = up ? s.price - (s.price * 0.004) : s.price - 2;
    const ask = up ? s.price + 2 : s.price + (s.price * 0.004);
    const fav = state.favorites.has(s.sym);
    return `
      <article class="security" data-sym="${s.sym}" tabindex="0" role="button" aria-label="${s.sym}, ${s.name}, ${money(s.price)} ETB, ${pct(s.pct)} — open chart">
        <div class="sec-top">
          <button class="star-btn ${fav ? 'is-on' : ''}" data-fav="${s.sym}" aria-pressed="${fav}" aria-label="${fav ? 'Remove' : 'Add'} ${s.sym} ${fav ? 'from' : 'to'} favorites">${icon('i-star')}</button>
          <div class="sec-id">
            <div class="sec-symbol">${s.sym} <span class="sec-board">${s.board}</span></div>
            <div class="sec-name">${s.name}</div>
          </div>
          <div class="sec-price">
            <b>${money(s.price)}</b>
            <span class="change-pill ${up ? 'change-pill--up' : 'change-pill--down'}">${icon(up ? 'i-arrow-up' : 'i-arrow-down')}${pct(s.pct)}</span>
          </div>
        </div>
        <div class="sec-bottom">
          <div class="sec-meta">
            <span>Vol <b>${money(s.vol, 0)}</b></span>
            <span>Bid <b>${money(bid)}</b></span>
            <span>Ask <b>${money(ask)}</b></span>
          </div>
          ${sparkline(s.sym, up)}
        </div>
      </article>`;
  }).join('');
}

function emptyBlock(title, sub, ic) {
  return `<div class="big-empty"><div class="empty-ill">${icon(ic)}</div><h4>${title}</h4><p>${sub}</p></div>`;
}

/* ---------------- Portfolio ---------------- */

function renderPortfolio() {
  const a = ACCOUNTS[state.accountIndex];
  $('#portfolio-account').innerHTML = `
    <div class="acct-top">
      <div class="acct-avatar">${icon('i-user')}</div>
      <div class="acct-id"><b>${a.id}</b><span>${a.name}</span></div>
      <span class="acct-live"><i></i> Active</span>
    </div>
    <div class="acct-grid">
      <div class="acct-stat"><span>Cash balance</span><b>ETB ${money(a.cash)}</b></div>
      <div class="acct-stat"><span>Buying power</span><b>ETB ${money(a.buying)}</b></div>
      <div class="acct-stat"><span>Open positions</span><b>${a.holdings}</b></div>
      <div class="acct-stat"><span>Margin</span><b>100.00%</b></div>
    </div>`;

  $('#portfolio-stats').innerHTML = `
    <div class="stat-box"><span>Current value</span><b>ETB ${money(PORTFOLIO.current)}</b></div>
    <div class="stat-box"><span>Invested</span><b>ETB ${money(PORTFOLIO.invested)}</b></div>
    <div class="stat-box"><span>Today's P/L</span><b style="color:var(--ink-2)">ETB ${sign(PORTFOLIO.dayGain)}</b></div>
    <div class="stat-box"><span>Total volume</span><b>${PORTFOLIO.totalVolume}</b></div>`;

  $('#pf-return-value').textContent = 'ETB ' + money(PORTFOLIO.gain);
  $('#pf-return-pill').innerHTML = icon('i-arrow-up') + ' ' + pct(PORTFOLIO.gainPct);
  $('#pf-mini-chart').innerHTML = miniChart();

  const p = PORTFOLIO.gainPct;
  const r = 44, c = 2 * Math.PI * r;
  $('#pf-donut').innerHTML = `
    <svg viewBox="0 0 112 112">
      <circle cx="56" cy="56" r="${r}" stroke="var(--surface-3)" stroke-width="14" fill="none"/>
      <circle cx="56" cy="56" r="${r}" stroke="var(--brand)" stroke-width="14" fill="none" stroke-linecap="round"
        stroke-dasharray="${(c * p / 100).toFixed(1)} ${c.toFixed(1)}"/>
    </svg>
    <div class="donut-label"><b>100%</b><span>Equities</span></div>`;
  $('#pf-legend').innerHTML = `
    <li><i style="background:var(--brand)"></i><span>Equities</span><b>100.00%</b></li>
    <li><i style="background:var(--surface-3)"></i><span>Bonds</span><b>0.00%</b></li>
    <li><i style="background:var(--gold-soft)"></i><span>ETFs</span><b>0.00%</b></li>`;

  const showHoldings = ['overview', 'equities'].includes(state.portfolioTab);
  $('#pf-holding-count').textContent = showHoldings ? HOLDINGS.length + ' position' : 'No positions';
  $('#pf-holdings').innerHTML = showHoldings ? HOLDINGS.map(h => {
    const gain = (h.last - h.avg) * h.qty;
    const gp = ((h.last - h.avg) / h.avg) * 100;
    return `
      <div class="holding">
        <div class="holding-top">
          <div class="holding-id"><div class="holding-logo">${h.sym.slice(0, 2)}</div><div><b>${h.sym}</b><span>${h.qty} shares @ ${money(h.avg)}</span></div></div>
          <div class="holding-val"><b>ETB ${money(h.last * h.qty)}</b><span class="change-pill change-pill--up">${icon('i-arrow-up')}${pct(gp)}</span></div>
        </div>
        <div class="holding-grid">
          <div><span>Invested</span><b>ETB ${money(h.avg * h.qty)}</b></div>
          <div><span>Current</span><b>ETB ${money(h.last * h.qty)}</b></div>
          <div><span>Unrealised P/L</span><b style="color:var(--pos)">ETB ${sign(gain)}</b></div>
          <div><span>Day change</span><b>ETB ${sign(PORTFOLIO.dayGain)}</b></div>
        </div>
      </div>`;
  }).join('') : emptyBlock('Nothing here yet', 'Your ' + state.portfolioTab + ' holdings will appear once you invest.', 'i-briefcase');
}

function miniChart() {
  const rand = seeded(7);
  let v = 24;
  const pts = [];
  for (let i = 0; i < 46; i++) {
    v += (rand() - 0.42) * 4.4;
    v = Math.max(6, Math.min(64, v));
    pts.push(v);
  }
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${(i / 45 * 340 + 4).toFixed(1)},${(72 - p).toFixed(1)}`).join(' ');
  const area = d + ' L344,72 L4,72 Z';
  return `<svg viewBox="0 0 348 76" preserveAspectRatio="none">
    <defs><linearGradient id="mg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--brand)" stop-opacity=".22"/><stop offset="1" stop-color="var(--brand)" stop-opacity="0"/></linearGradient></defs>
    <path d="${area}" fill="url(#mg)" stroke="none"/>
    <path d="${d}" fill="none" stroke="var(--brand)" stroke-width="2.4" stroke-linejoin="round"/>
  </svg>`;
}

/* ---------------- Chart ---------------- */

const RANGE_COUNT = { '1D': 24, '1W': 30, '1M': 36, '3M': 48, '1Y': 60, 'ALL': 72 };
const RANGE_RETURN = { '1D': 0.91, '1W': 0.86, '1M': 3.42, '3M': 4.91, '1Y': 9.74, 'ALL': 14.28 };

function series(range, symbol) {
  const rand = seeded(hash(range + symbol));
  const n = RANGE_COUNT[range] || 30;
  const base = sec(symbol) ? sec(symbol).price / 1.05 : 1000;
  let prev = base;
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const trend = Math.sin(t * Math.PI * 1.35) * base * 0.045 + t * base * 0.05;
    const noise = (rand() - 0.48) * base * 0.022;
    const close = base + trend + noise;
    const open = prev;
    const high = Math.max(open, close) + rand() * base * 0.012 + base * 0.003;
    const low = Math.min(open, close) - rand() * base * 0.012 - base * 0.003;
    const vol = 4 + rand() * 170 + (i % 9 === 0 ? 90 : 0);
    out.push({ o: open, h: high, l: low, c: close, v: vol });
    prev = close;
  }
  return out;
}

function ema(arr, period) {
  const k = 2 / (period + 1);
  const out = [];
  arr.forEach((x, i) => out.push(i === 0 ? x : x * k + out[i - 1] * (1 - k)));
  return out;
}

function renderChartQuote() {
  const s = sec(state.chartSymbol);
  const up = s.change >= 0;
  $('#chart-quote').innerHTML = `
    <div class="quote-left">
      <button class="star-btn ${state.favorites.has(s.sym) ? 'is-on' : ''}" data-fav="${s.sym}" aria-pressed="${state.favorites.has(s.sym)}" aria-label="${state.favorites.has(s.sym) ? 'Remove' : 'Add'} ${s.sym} ${state.favorites.has(s.sym) ? 'from' : 'to'} favorites">${icon('i-star')}</button>
      <div>
        <div class="quote-sym">${s.sym} <span class="sec-board">${s.board}</span></div>
        <div class="quote-sub">${s.name}</div>
        <div class="quote-live"><i></i> Active · Market open</div>
      </div>
    </div>
    <div class="quote-price">
      <b>${money(s.price)}</b>
      <span class="change-pill ${up ? 'change-pill--up' : 'change-pill--down'}">${icon(up ? 'i-arrow-up' : 'i-arrow-down')}${pct(s.pct)}</span>
      <button class="btn btn--navy btn--sm" id="chart-trade-btn" style="display:flex;margin:8px 0 0 auto">Trade</button>
    </div>`;
  const bid = s.price - 2, ask = s.price + 2;
  $('#chart-stats').innerHTML = `
    <div class="stat-cell"><span>Volume</span><b>${money(s.vol, 0)}</b></div>
    <div class="stat-cell"><span>Trades</span><b>${s.sym === 'WGBX' ? 1 : 8}</b></div>
    <div class="stat-cell"><span>Bid</span><b style="color:var(--pos)">${money(bid)}</b></div>
    <div class="stat-cell"><span>Ask</span><b style="color:var(--neg)">${money(ask)}</b></div>`;
  $('#chart-info').innerHTML = `
    <div class="info-row"><span>Open</span><b>${money(s.open)}</b></div>
    <div class="info-row"><span>Day high</span><b>${money(s.high)}</b></div>
    <div class="info-row"><span>Day low</span><b>${money(s.low)}</b></div>
    <div class="info-row"><span>Turnover</span><b>ETB ${money(s.price * s.vol)}</b></div>
    <div class="info-row"><span>Market</span><b>${s.board}</b></div>`;
}

function renderChart() {
  renderChartQuote();
  const s = sec(state.chartSymbol);
  const data = series(state.chartRange, state.chartSymbol);
  state.chartData = data;
  const W = 360, H = 320;
  const L = 8, R = 296;
  const pT = 16, pB = 194;
  const vT = 210, vB = 250;
  const mT = 268, mB = 308;
  const lo = Math.min(...data.map(d => d.l)), hi = Math.max(...data.map(d => d.h));
  const pad = (hi - lo) * 0.08 || 1;
  const min = lo - pad, max = hi + pad;
  const yP = v => pB - ((v - min) / (max - min)) * (pB - pT);
  const xAt = i => L + (i + 0.5) * (R - L) / data.length;
  const step = (R - L) / data.length;

  state.chartGeom = { W, H, L, R, pT, pB, min, max };
  const first = data[0], last = data[data.length - 1];
  const periodChange = ((last.c - first.c) / first.c) * 100;
  let svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" tabindex="0" aria-labelledby="chart-title chart-desc">
    <title id="chart-title">${s.sym} ${state.chartRange} price chart</title>
    <desc id="chart-desc">${state.chartType} chart from ${money(first.c)} to ${money(last.c)} ETB, ${pct(periodChange)} across the period. Use the data table button for exact values.</desc>`;
  svg += `<defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#39d29a" stop-opacity=".34"/><stop offset="1" stop-color="#39d29a" stop-opacity="0"/></linearGradient></defs>`;

  // grid + price labels
  for (let i = 0; i <= 4; i++) {
    const y = pT + i * (pB - pT) / 4;
    const val = max - i * (max - min) / 4;
    svg += `<line x1="${L}" y1="${y.toFixed(1)}" x2="${R}" y2="${y.toFixed(1)}" stroke="var(--chart-grid)" stroke-width="1"/>`;
    svg += `<text x="${R + 5}" y="${(y + 3.5).toFixed(1)}" fill="var(--chart-text)" font-size="9" font-family="Roboto Mono">${money(val, val < 100 ? 2 : 1)}</text>`;
  }
  for (let i = 0; i <= 3; i++) {
    const x = L + i * (R - L) / 3;
    svg += `<line x1="${x.toFixed(1)}" y1="${pT}" x2="${x.toFixed(1)}" y2="${mB}" stroke="var(--chart-grid)" stroke-width="1" opacity=".6"/>`;
  }

  // candles / line / area
  if (state.chartType === 'candle') {
    data.forEach((d, i) => {
      const x = xAt(i);
      const up = d.c >= d.o;
      const col = up ? 'var(--chart-up)' : 'var(--chart-down)';
      const top = yP(Math.max(d.o, d.c)), bot = yP(Math.min(d.o, d.c));
      svg += `<line x1="${x.toFixed(1)}" y1="${yP(d.h).toFixed(1)}" x2="${x.toFixed(1)}" y2="${yP(d.l).toFixed(1)}" stroke="${col}" stroke-width="1.4"/>`;
      svg += `<rect x="${(x - Math.max(2.2, step * 0.34)).toFixed(1)}" y="${top.toFixed(1)}" width="${Math.max(4.4, step * 0.68).toFixed(1)}" height="${Math.max(1.5, bot - top).toFixed(1)}" fill="${up ? col : 'transparent'}" stroke="${col}" stroke-width="1.2"/>`;
    });
  } else {
    const d = data.map((x, i) => `${i ? 'L' : 'M'}${xAt(i).toFixed(1)},${yP(x.c).toFixed(1)}`).join(' ');
    if (state.chartType === 'area') svg += `<path d="${d} L${xAt(data.length - 1).toFixed(1)},${pB} L${xAt(0).toFixed(1)},${pB} Z" fill="url(#ag)" stroke="none"/>`;
    svg += `<path d="${d}" fill="none" stroke="var(--chart-up)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  }

  // volume
  const vmax = Math.max(...data.map(d => d.v)) * 1.12;
  data.forEach((d, i) => {
    const h = d.v / vmax * (vB - vT);
    svg += `<rect x="${(xAt(i) - Math.max(1.6, step * 0.3)).toFixed(1)}" y="${(vB - h).toFixed(1)}" width="${Math.max(3.2, step * 0.6).toFixed(1)}" height="${h.toFixed(1)}" fill="${d.c >= d.o ? 'var(--chart-up)' : 'var(--chart-down)'}" opacity=".65"/>`;
  });
  svg += `<text x="${L + 2}" y="${vT + 10}" fill="var(--chart-text)" font-size="9" font-family="Roboto Mono">VOL ${money(data.reduce((a, b) => a + b.v, 0), 0)}</text>`;
  svg += `<text x="${R + 5}" y="${vT + 10}" fill="var(--chart-text)" font-size="9" font-family="Roboto Mono">${money(vmax, 0)}</text>`;

  // MACD
  const closes = data.map(d => d.c);
  const e12 = ema(closes, 12), e26 = ema(closes, 26);
  const macd = e12.map((v, i) => v - e26[i]);
  const signal = ema(macd, 9);
  const hist = macd.map((v, i) => v - signal[i]);
  const mMax = Math.max(...macd.map(Math.abs), ...signal.map(Math.abs), ...hist.map(Math.abs), 0.01) * 1.15;
  const mid = (mT + mB) / 2;
  const yM = v => mid - (v / mMax) * ((mB - mT) / 2);
  data.forEach((d, i) => {
    const x = xAt(i);
    const y = yM(hist[i]);
    svg += `<rect x="${(x - Math.max(1.2, step * 0.25)).toFixed(1)}" y="${Math.min(y, mid).toFixed(1)}" width="${Math.max(2.4, step * 0.5).toFixed(1)}" height="${Math.max(1, Math.abs(y - mid)).toFixed(1)}" fill="${hist[i] >= 0 ? 'var(--chart-up)' : 'var(--chart-down)'}" opacity=".8"/>`;
  });
  [macd, signal].forEach((arr, k) => {
    const d = arr.map((v, i) => `${i ? 'L' : 'M'}${xAt(i).toFixed(1)},${yM(v).toFixed(1)}`).join(' ');
    svg += `<path d="${d}" fill="none" stroke="${k === 0 ? '#6aa9ff' : '#e9a722'}" stroke-width="1.3" opacity=".9"/>`;
  });
  svg += `<text x="${L + 2}" y="${mT + 10}" fill="var(--chart-text)" font-size="9" font-family="Roboto Mono">MACD (12,26,9)</text>`;
  svg += `<text x="${R + 5}" y="${mT + 10}" fill="var(--chart-text)" font-size="9" font-family="Roboto Mono">${money(mMax, 1)}</text>`;
  svg += `<text x="${R + 5}" y="${mB - 2}" fill="var(--chart-text)" font-size="9" font-family="Roboto Mono">−${money(mMax, 1)}</text>`;

  // time labels
  const labels = ['11-17 09:47', '11-18 12:39', '11-18 14:21', '11-19 09:30'];
  labels.forEach((t, i) => {
    const x = L + i * (R - L) / 3;
    svg += `<text x="${Math.min(x, R - 40).toFixed(1)}" y="${H - 4}" fill="var(--chart-text)" font-size="8.5" font-family="Roboto Mono">${t}</text>`;
  });
  svg += '</svg>';
  $('#chart-canvas').innerHTML = svg;
  hideCrosshair();
  renderChartTable();

  const ret = RANGE_RETURN[state.chartRange];
  const rel = $('#chart-return');
  rel.textContent = pct(ret);
  rel.classList.toggle('is-neg', ret < 0);
}

function hideCrosshair() {
  ['#chart-crosshair', '#chart-tip'].forEach(id => { const el = $(id); if (el) el.remove(); });
}
function showCrosshair(index) {
  const g = state.chartGeom, d = state.chartData;
  if (!g || !d || !d[index]) return;
  const canvas = $('#chart-canvas');
  const x = g.L + (index + 0.5) * (g.R - g.L) / d.length;
  const y = g.pB - ((d[index].c - g.min) / (g.max - g.min)) * (g.pB - g.pT);
  const xPct = x / g.W * 100, yPct = y / g.H * 100;
  let line = $('#chart-crosshair'), tip = $('#chart-tip');
  if (!line) {
    line = document.createElement('div'); line.id = 'chart-crosshair'; line.className = 'chart-crosshair';
    tip = document.createElement('div'); tip.id = 'chart-tip'; tip.className = 'chart-tip';
    canvas.appendChild(line); canvas.appendChild(tip);
  }
  line.style.left = xPct + '%';
  tip.style.left = Math.min(Math.max(xPct, 20), 80) + '%';
  tip.style.top = Math.max(yPct - 4, 30) + '%';
  tip.classList.toggle('is-low', yPct < 30);
  tip.innerHTML = '<b>#' + (index + 1) + '</b> O ' + money(d[index].o) + ' · H ' + money(d[index].h) +
    '<br>L ' + money(d[index].l) + ' · C ' + money(d[index].c) + '<br>Vol ' + money(d[index].v, 0);
}
function renderChartTable() {
  const el = $('#chart-table-wrap');
  if (!el) return;
  const d = state.chartData || [];
  const rows = d.slice(-8).map((x, i) => `<tr><td>${d.length - 8 + i + 1}</td><td>${money(x.o)}</td><td>${money(x.h)}</td><td>${money(x.l)}</td><td>${money(x.c)}</td><td>${money(x.v, 0)}</td></tr>`).join('');
  el.innerHTML = `<table class="chart-table"><caption class="sr-only">Recent open, high, low, close and volume values for ${state.chartSymbol}</caption><thead><tr><th>Period</th><th>Open</th><th>High</th><th>Low</th><th>Close</th><th>Volume</th></tr></thead><tbody>${rows}</tbody></table>`;
}
function toggleChartTable() {
  const el = $('#chart-table-wrap'), btn = $('#chart-table-toggle');
  if (!el || !btn) return;
  const show = el.classList.contains('is-hidden');
  el.classList.toggle('is-hidden', !show);
  btn.setAttribute('aria-pressed', String(show));
  btn.setAttribute('aria-label', show ? 'Hide OHLC data table' : 'Show OHLC data table');
  announce(show ? 'Price data table shown' : 'Price data table hidden');
}

function enterFullscreen() {
  state.fullscreen = true;
  $('#chart-card').classList.add('is-fullscreen');
  $('#chart-fullscreen').classList.add('is-hidden');
  $('#chart-exit').classList.remove('is-hidden');
  document.body.style.overflow = 'hidden';
  renderChart();
  $('#chart-exit').focus();
  announce('Chart fullscreen');
}
function exitFullscreen() {
  state.fullscreen = false;
  $('#chart-card').classList.remove('is-fullscreen');
  $('#chart-fullscreen').classList.remove('is-hidden');
  $('#chart-exit').classList.add('is-hidden');
  document.body.style.overflow = '';
  renderChart();
  announce('Chart fullscreen closed');
}

/* ---------------- Order ---------------- */

function renderOrderAccount() {
  const a = ACCOUNTS[state.accountIndex];
  $('#order-account').innerHTML = `
    <span class="acct-mini">${icon('i-user')}</span>
    <span class="acct-copy"><b>${a.id}</b><span>${a.name} · ${a.type}</span></span>
    ${icon('i-chevron-down')}`;
}

function selectSymbol(sym) {
  state.selectedSymbol = sym;
  state.chartSymbol = sym;
  const s = sec(sym);
  $('#order-price').value = s.price.toFixed(2);
  updateOrderValue();
  renderSymbolCard();
  renderTradeBook();
  renderOrderTab();
  renderChart();
}

function renderSymbolCard() {
  const el = $('#order-symbol-card');
  const s = state.selectedSymbol ? sec(state.selectedSymbol) : null;
  if (!s) {
    el.innerHTML = `<button class="sym-pick" data-open="symbol"><span class="sym-logo">?</span><span class="sym-copy"><b>Select a security</b><span>Search by symbol or company name</span></span>${icon('i-chevron-down')}</button>`;
  } else {
    const up = s.change >= 0;
    el.innerHTML = `
      <button class="sym-pick" data-open="symbol"><span class="sym-logo">${s.sym.slice(0, 2)}</span><span class="sym-copy"><b>${s.sym} · ${s.board}</b><span>${s.name}</span></span>${icon('i-chevron-down')}</button>
      <div class="sym-quote"><b>${money(s.price)}</b><span class="change-pill ${up ? 'change-pill--up' : 'change-pill--down'}">${icon(up ? 'i-arrow-up' : 'i-arrow-down')}${pct(s.pct)}</span></div>
      <div class="sym-stats"><span>Turnover <b>${money(s.price * s.vol)}</b></span><span>High <b>${money(s.high)}</b></span><span>Low <b>${money(s.low)}</b></span></div>`;
  }
  $('#order-form').classList.toggle('is-disabled', !s);
  $('#form-disabled').classList.toggle('is-show', !s);
  ['order-type', 'order-qty', 'order-price', 'order-tif', 'order-qualifier', 'buy-btn', 'sell-btn'].forEach(id => {
    const el = $('#' + id);
    if (el) el.disabled = !s;
  });
  $$('[data-qty]').forEach(b => { b.disabled = !s; });
  if (s && $('#order-type').value === 'Market') $('#order-price').disabled = true;
}

function updateOrderValue() {
  clearFieldError($('#order-qty'));
  clearFieldError($('#order-price'));
  const q = parseFloat($('#order-qty').value) || 0;
  const p = parseFloat($('#order-price').value) || 0;
  $('#order-value').textContent = 'ETB ' + money(q * p);
}

function renderTradeBook() {
  const el = $('#trade-book');
  const s = state.selectedSymbol ? sec(state.selectedSymbol) : null;
  if (!s) {
    el.innerHTML = `<div class="book-card"><div class="book-head"><h3>Order book</h3></div><div class="book-empty">Select a security to view the order book.</div></div>`;
    return;
  }
  const bids = [], asks = [];
  const rand = seeded(hash(s.sym + 'book'));
  for (let i = 0; i < 7; i++) {
    bids.push({ p: s.price - (i + 1) * (s.price * 0.001), v: Math.round(20 + rand() * 900) });
    asks.push({ p: s.price + (i + 1) * (s.price * 0.001), v: Math.round(20 + rand() * 900) });
  }
  const maxV = Math.max(...bids.concat(asks).map(x => x.v));
  const row = (x, cls, col) => `<div class="book-row ${cls}"><i style="background:${col};width:${(x.v / maxV * 100).toFixed(0)}%"></i><span>${money(x.p)}</span><span>${money(x.v, 0)}</span></div>`;
  el.innerHTML = `
    <div class="book-card">
      <div class="book-head"><h3>Order book</h3><div class="book-tabs"><button class="is-active">Bids</button><button>Asks</button></div></div>
      <div class="book-cols"><span>Bid price</span><span>Volume</span></div>
      ${bids.map(b => row(b, 'up', 'var(--pos)')).join('')}
      <div class="book-cols" style="padding-top:10px"><span>Ask price</span><span>Volume</span></div>
      ${asks.map(a => row(a, 'down', 'var(--neg)')).join('')}
    </div>`;
}

function renderOrderTab() {
  const el = $('#order-tab-panel');
  if (state.orderTab === 'details') {
    const s = state.selectedSymbol ? sec(state.selectedSymbol) : null;
    el.innerHTML = s ? `
      <div class="card">
        <div class="info-row"><span>Symbol</span><b>${s.sym}</b></div>
        <div class="info-row"><span>Exchange</span><b>${s.board}</b></div>
        <div class="info-row"><span>Tick size</span><b>0.01 ETB</b></div>
        <div class="info-row"><span>Lot size</span><b>1 share</b></div>
        <div class="info-row"><span>Settlement</span><b>T+2</b></div>
      </div>` : `<div class="panel-empty">${icon('i-info')}<b>No security selected</b><span>Details for the selected security appear here.</span></div>`;
    return;
  }
  if (!state.orders.length) {
    el.innerHTML = `<div class="panel-empty">${icon('i-inbox')}<b>No ${state.orderTab} yet</b><span>Orders you place will show up here.</span></div>`;
    return;
  }
  el.innerHTML = state.orders.map(o => `
    <div class="order-row">
      <div class="or-left"><b>${o.sym} <span class="order-tag order-tag--${o.side.toLowerCase()}">${o.side}</span></b><span>${o.qty} shares · ${o.type} · ${o.time}</span></div>
      <div class="or-right"><b>ETB ${money(o.price)}</b><span class="change-pill change-pill--up">Working</span></div>
    </div>`).join('');
}

function placeOrder(side) {
  if (!state.selectedSymbol) { toast('Select a security first', 'i-alert'); openSheet('symbol'); return; }
  const qtyInput = $('#order-qty'), priceInput = $('#order-price');
  const qty = parseInt(qtyInput.value, 10);
  const price = parseFloat(priceInput.value);
  if (!qty || qty < 1) { setFieldError(qtyInput, 'Enter a whole number of shares (1 or more).'); focusFirstInvalid($('#order-form')); return; }
  clearFieldError(qtyInput);
  if (!price || price <= 0) { setFieldError(priceInput, 'Enter a price greater than zero.'); focusFirstInvalid($('#order-form')); return; }
  clearFieldError(priceInput);
  state.orders.unshift({
    sym: state.selectedSymbol, side, qty, price,
    type: $('#order-type').value,
    time: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
  });
  state.orderTab = 'orders';
  syncTab('order-detail', 'orders');
  renderOrderTab();
  toast(`${side} order placed for ${qty} ${state.selectedSymbol}`, 'i-check');
}

/* ---------------- Reports ---------------- */

function renderReportSubs() {
  const subs = REPORT_SUBS[state.reportType];
  if (!subs.includes(state.reportSub)) state.reportSub = subs[0];
  $('#report-sub').innerHTML = subs.map(s => `<button class="tab ${s === state.reportSub ? 'is-active' : ''}" data-value="${s}">${s}</button>`).join('');
  $('#report-title').textContent = REPORT_TITLES[state.reportType] + ' · ' + state.reportSub;
}

function renderReportResult() {
  const el = $('#report-result');
  if (!state.reportGenerated) {
    el.innerHTML = emptyBlock('No report generated', 'Set your filters and tap “Generate report” to see results.', 'i-reports');
    return;
  }
  const rows = [
    ['2026-11-18', 'BOAX', 'Buy', '25', '1,860.00', '46,500.00'],
    ['2026-11-12', 'WGBX', 'Buy', '10', '1,100.00', '11,000.00'],
    ['2026-11-05', 'TELE', 'Sell', '40', '410.00', '16,400.00'],
  ];
  el.innerHTML = `
    <div class="result-card">
      <div class="result-head"><h3>${REPORT_TITLES[state.reportType]}</h3><span class="status-pill status-pill--open">${rows.length} records</span></div>
      <table class="result-table">
        <thead><tr><th>Date</th><th>Symbol</th><th>Type</th><th>Qty</th><th>Price</th><th>Value</th></tr></thead>
        <tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
      <div class="result-foot"><span>Period: 01 Nov – 20 Nov 2026</span><span>Total value <b>ETB 73,900.00</b></span></div>
    </div>`;
}

/* ---------------- Picker lists ---------------- */

function renderMessages() {
  const unread = state.messages.filter(m => m.unread).length;
  $('#messages-list').innerHTML = state.messages.length ? state.messages.map(m => `
    <div class="msg ${m.unread ? 'unread' : ''}">
      <div class="msg-ico">${icon(m.icon)}</div>
      <div class="msg-body"><b>${m.title}</b><p>${m.text}</p><time>${m.time}</time></div>
      ${m.unread ? '<span class="msg-dot"></span>' : ''}
    </div>`).join('') : `<div class="panel-empty">${icon('i-inbox')}<b>You're all caught up</b><span>New notifications will appear here.</span></div>`;
  const bell = $('[data-open="messages"]');
  if (bell) {
    bell.classList.toggle('has-dot', unread > 0);
    bell.setAttribute('aria-label', 'Notifications, ' + unread + ' unread');
  }
}

function renderSymbolList() {
  const q = $('#symbol-search').value.trim().toLowerCase();
  const list = SECURITIES.filter(s => !q || s.sym.toLowerCase().includes(q) || s.name.toLowerCase().includes(q));
  $('#symbol-list').innerHTML = list.length ? list.map(s => `
    <button class="sym-opt" data-symbol="${s.sym}">
      <span class="so-logo">${s.sym.slice(0, 2)}</span>
      <span class="so-copy"><b>${s.sym}</b><span>${s.name}</span></span>
      <span class="so-price">${money(s.price)}</span>
    </button>`).join('') : `<div class="panel-empty">${icon('i-search')}<b>No securities found</b><span>Try another symbol or company name.</span></div>`;
}

function renderAccountList() {
  $('#account-list').innerHTML = ACCOUNTS.map((a, i) => `
    <button class="acct-opt ${i === state.accountIndex ? 'is-active' : ''}" data-account="${i}">
      <span class="ao-ico">${icon('i-user')}</span>
      <span class="ao-copy"><b>${a.id}</b><span>${a.type} · ${a.holdings} positions</span></span>
      ${i === state.accountIndex ? icon('i-check') : ''}
    </button>`).join('');
}

/* ---------------- Tab syncing ---------------- */

function syncTab(group, value) {
  $$(`[data-tabs="${group}"] .tab`).forEach(t => {
    const on = t.dataset.value === value;
    t.classList.toggle('is-active', on);
    t.setAttribute('aria-selected', on ? 'true' : 'false');
    t.tabIndex = on ? 0 : -1;
  });
  const panel = $('#order-tab-panel');
  if (panel && group === 'order-detail') {
    const active = $$(`[data-tabs="${group}"] .tab`).find(t => t.dataset.value === value);
    if (active) { if (!active.id) active.id = 'order-tab-' + value; panel.setAttribute('aria-labelledby', active.id); }
  }
}

function handleTab(group, value) {
  switch (group) {
    case 'market-segment': state.marketSegment = value; renderSecurities(); break;
    case 'market-sort': state.marketSort = value; renderSecurities(); break;
    case 'portfolio-segment': state.portfolioTab = value; renderPortfolio(); break;
    case 'chart-type': state.chartType = value; renderChart(); break;
    case 'chart-range': state.chartRange = value; renderChart(); break;
    case 'order-detail': state.orderTab = value; renderOrderTab(); break;
    case 'report-type': state.reportType = value; state.reportGenerated = false; renderReportSubs(); renderReportResult(); break;
    case 'report-sub': state.reportSub = value; state.reportGenerated = false; renderReportResult(); break;
  }
}

/* ---------------- Events ---------------- */

document.addEventListener('click', (e) => {
  const t = e.target;

  // close sheet
  const closeBtn = t.closest('[data-close]');
  if (closeBtn) { closeSheet(); return; }
  if (t === $('#backdrop')) { closeSheet(); return; }

  // open sheet
  const opener = t.closest('[data-open]');
  if (opener) { openSheet(opener.dataset.open); return; }

  // navigation
  const nav = t.closest('[data-nav]');
  if (nav) { navigate(nav.dataset.nav); return; }

  // tabs
  const tab = t.closest('.tab');
  if (tab && tab.closest('[data-tabs]')) {
    syncTab(tab.closest('[data-tabs]').dataset.tabs, tab.dataset.value);
    handleTab(tab.closest('[data-tabs]').dataset.tabs, tab.dataset.value);
    return;
  }
  const sortBtn = t.closest('.sort');
  if (sortBtn && sortBtn.closest('[data-tabs]')) {
    $$('.sort', sortBtn.parentElement).forEach(x => x.classList.toggle('is-active', x === sortBtn));
    handleTab('market-sort', sortBtn.dataset.value);
    return;
  }
  const ctype = t.closest('.ctype');
  if (ctype) {
    $$('.ctype').forEach(x => x.classList.toggle('is-active', x === ctype));
    handleTab('chart-type', ctype.dataset.value);
    return;
  }
  const tf = t.closest('.tf');
  if (tf) {
    $$('.tf').forEach(x => x.classList.toggle('is-active', x === tf));
    handleTab('chart-range', tf.dataset.value);
    return;
  }

  // favorites
  const fav = t.closest('[data-fav]');
  if (fav) {
    const s = fav.dataset.fav;
    if (state.favorites.has(s)) state.favorites.delete(s); else state.favorites.add(s);
    renderSecurities();
    renderChartQuote();
    toast((state.favorites.has(s) ? 'Added ' : 'Removed ') + s + (state.favorites.has(s) ? ' to favorites' : ' from favorites'), 'i-star');
    return;
  }

  // security row -> chart
  const row = t.closest('.security');
  if (row) {
    state.chartSymbol = row.dataset.sym;
    renderChart();
    navigate('chart');
    return;
  }

  // symbol picker
  const symOpt = t.closest('[data-symbol]');
  if (symOpt) { selectSymbol(symOpt.dataset.symbol); closeSheet(); toast(symOpt.dataset.symbol + ' selected', 'i-check'); return; }

  // account picker
  const acctOpt = t.closest('[data-account]');
  if (acctOpt) {
    state.accountIndex = parseInt(acctOpt.dataset.account, 10);
    renderOrderAccount(); renderPortfolio(); renderAccountList(); closeSheet();
    toast('Account switched', 'i-check');
    return;
  }

  // quick quantity
  const qtyBtn = t.closest('[data-qty]');
  if (qtyBtn) {
    const v = qtyBtn.dataset.qty;
    if (v === 'max') $('#order-qty').value = 100;
    else $('#order-qty').value = v;
    $$('#qty-chips button').forEach(b => b.classList.toggle('is-active', b === qtyBtn));
    updateOrderValue();
    return;
  }

  // theme
  if (t.closest('.theme-toggle')) { toggleTheme(); return; }

  // id buttons
  if (t.closest('#view-portfolio')) { navigate('portfolio'); return; }
  if (t.closest('#portfolio-refresh')) { toast('Portfolio refreshed', 'i-refresh'); return; }
  if (t.closest('#chart-trade-btn')) { selectSymbol(state.chartSymbol); navigate('order'); return; }
  if (t.closest('#buy-btn')) { placeOrder('Buy'); return; }
  if (t.closest('#sell-btn')) { placeOrder('Sell'); return; }
  if (t.closest('#chart-fullscreen')) { enterFullscreen(); return; }
  if (t.closest('#chart-exit')) { exitFullscreen(); return; }
  if (t.closest('#generate-report')) {
    const from = $('#report-from').value, to = $('#report-to').value;
    const fromEl = $('#report-from'), toEl = $('#report-to');
    let ok = true;
    if (!from) { setFieldError(fromEl, 'Choose a start date.'); ok = false; } else clearFieldError(fromEl);
    if (!to) { setFieldError(toEl, 'Choose an end date.'); ok = false; } else clearFieldError(toEl);
    if (from && to && from > to) { setFieldError(toEl, 'End date must be after the start date.'); ok = false; }
    if (!ok) { announce('Report filters need attention.'); focusFirstInvalid($('.filter-card')); return; }
    state.reportGenerated = true; renderReportResult();
    toast('Report generated', 'i-reports'); return;
  }
  if (t.closest('#reset-filters')) {
    $('#report-from').value = '2026-11-01'; $('#report-to').value = '2026-11-20';
    $('#report-settlement').value = ''; $('#report-exchange').value = 'All exchanges';
    $('#report-transaction').value = 'All transactions';
    state.reportGenerated = false; renderReportResult(); toast('Filters reset', 'i-refresh'); return;
  }
  if (t.closest('#mark-read')) {
    state.messages.forEach(m => m.unread = false);
    renderMessages(); toast('All notifications marked as read', 'i-check'); return;
  }
  if (t.closest('#sign-out')) { closeSheet(); navigate('login'); toast('Signed out', 'i-logout'); return; }
  if (t.closest('#forgot-btn')) {
    showInfo('Reset password', '<p>Enter the email address linked to your trading account and we’ll send a secure reset link.</p><p>This is a design prototype — no email will be sent.</p>');
    return;
  }
  if (t.closest('#create-btn')) {
    showInfo('Create an account', '<p>New investors can open an account with a registered broker, then link it here to start trading on the Exchange.</p>');
    return;
  }
});

$('#login-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const email = $('#login-email'), pass = $('#login-password');
  let ok = true;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { setFieldError(email, 'Enter a valid email address.'); ok = false; }
  else clearFieldError(email);
  if (pass.value.length < 6) { setFieldError(pass, 'Password must be at least 6 characters.'); ok = false; }
  else clearFieldError(pass);
  if (!ok) { announce('Sign in failed. Check the highlighted fields.'); focusFirstInvalid($('#login-form')); return; }
  navigate('watchlist');
  toast('Welcome back, Yohannes', 'i-check');
});

$('#login-email').addEventListener('blur', () => {
  const v = $('#login-email').value.trim();
  if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) setFieldError($('#login-email'), 'Enter a valid email address.');
  else clearFieldError($('#login-email'));
});
$('#login-password').addEventListener('blur', () => {
  const v = $('#login-password').value;
  if (v && v.length < 6) setFieldError($('#login-password'), 'Password must be at least 6 characters.');
  else clearFieldError($('#login-password'));
});

$('#pw-toggle').addEventListener('click', () => {
  const input = $('#login-password');
  const toShow = input.type === 'password';
  input.type = toShow ? 'text' : 'password';
  $('#pw-toggle use').setAttribute('href', toShow ? '#i-eye-off' : '#i-eye');
  $('#pw-toggle').setAttribute('aria-pressed', String(toShow));
  $('#pw-toggle').setAttribute('aria-label', toShow ? 'Hide password' : 'Show password');
});

$('#market-search').addEventListener('input', (e) => {
  state.search = e.target.value;
  $('#market-search-clear').classList.toggle('is-show', !!state.search);
  renderSecurities();
});
$('#market-search-clear').addEventListener('click', () => {
  $('#market-search').value = ''; state.search = '';
  $('#market-search-clear').classList.remove('is-show');
  renderSecurities();
});
$('#symbol-search').addEventListener('input', renderSymbolList);

$('#order-qty').addEventListener('input', () => {
  $$('#qty-chips button').forEach(b => b.classList.remove('is-active'));
  updateOrderValue();
});
$('#order-price').addEventListener('input', updateOrderValue);
$('#order-type').addEventListener('change', () => {
  const isMarket = $('#order-type').value === 'Market';
  $('#order-price').disabled = isMarket;
  $('#order-price').style.opacity = isMarket ? '.5' : '1';
  clearFieldError($('#order-price'));
  announce(isMarket ? 'Market order: price is set to the current market price' : 'Limit order: enter your price');
});

/* ---------------- Init ---------------- */

function clock() {
  const d = new Date();
  $('#clock').textContent = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function init() {
  let saved = null;
  try { saved = localStorage.getItem('esx-theme'); } catch (e) { /* storage disabled */ }
  applyTheme(saved || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  clock();
  setInterval(clock, 30000);
  renderSummary();
  renderSecurities();
  renderPortfolio();
  renderChartQuote();
  renderChart();
  renderOrderAccount();
  renderSymbolCard();
  renderTradeBook();
  renderOrderTab();
  renderMessages();
  renderReportSubs();
  renderReportResult();
  updateOrderValue();

  // ARIA for tab groups and icon-only controls
  ['market-segment', 'market-sort', 'portfolio-segment', 'chart-type', 'chart-range', 'order-detail', 'report-type', 'report-sub'].forEach(g => {
    const group = $(`[data-tabs="${g}"]`);
    if (!group) return;
    group.setAttribute('role', 'tablist');
    $$('.tab', group).forEach(t => t.setAttribute('role', 'tab'));
    const active = $('.is-active', group);
    if (active) syncTab(g, active.dataset.value);
  });
  $$('svg').forEach(s => { if (s.getAttribute('role') !== 'img' && !s.closest('.svg-sprite')) s.setAttribute('aria-hidden', 'true'); });

  // keyboard: Escape, dialog focus trap, Enter/Space rows, arrow-key tabs, chart inspection
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (state.fullscreen) { exitFullscreen(); return; }
      if (openSheetName) { closeSheet(); return; }
      hideCrosshair();
    }
    if (e.key === 'Tab' && openSheetName) {
      const sheet = $('#sheet-' + openSheetName);
      const items = $$('button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])', sheet)
        .filter(el => el.offsetParent !== null);
      if (items.length) {
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        else if (!sheet.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      }
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('security')) {
      e.preventDefault(); e.target.click(); return;
    }
    const tabEl = e.target.closest && e.target.closest('.tab');
    if (tabEl && ['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) {
      const group = tabEl.closest('[data-tabs]');
      const tabs = group ? $$('.tab', group) : [];
      const i = tabs.indexOf(tabEl);
      let next = i;
      if (e.key === 'ArrowRight') next = (i + 1) % tabs.length;
      if (e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
      if (e.key === 'Home') next = 0;
      if (e.key === 'End') next = tabs.length - 1;
      if (tabs[next] && tabs[next] !== tabEl) { e.preventDefault(); tabs[next].focus(); tabs[next].click(); }
      return;
    }
    if (e.target.closest && e.target.closest('#chart-canvas') && ['ArrowRight', 'ArrowLeft'].includes(e.key) && state.chartData) {
      e.preventDefault();
      const cur = state.crossIndex == null ? Math.floor(state.chartData.length / 2) : state.crossIndex;
      state.crossIndex = Math.max(0, Math.min(state.chartData.length - 1, cur + (e.key === 'ArrowRight' ? 1 : -1)));
      showCrosshair(state.crossIndex);
    }
  });

  $('#chart-canvas').addEventListener('pointermove', (e) => {
    if (!state.chartGeom || !state.chartData) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width * state.chartGeom.W;
    const g = state.chartGeom;
    const i = Math.floor((x - g.L) / (g.R - g.L) * state.chartData.length);
    state.crossIndex = Math.max(0, Math.min(state.chartData.length - 1, i));
    showCrosshair(state.crossIndex);
  });
  $('#chart-canvas').addEventListener('pointerleave', hideCrosshair);
  $('#chart-table-toggle').addEventListener('click', toggleChartTable);
  ['report-from', 'report-to'].forEach(id => $('#' + id).addEventListener('change', () => clearFieldError($('#' + id))));

  window.addEventListener('popstate', routeFromHash);
  window.addEventListener('hashchange', routeFromHash);
  const initial = ROUTE_REV[(location.hash.replace(/^#\/?/, '') || 'login')] || 'login';
  try { history.replaceState({ screen: initial }, '', '#/' + (ROUTE[initial] || 'login')); } catch (e) { /* file:// restrictions */ }
  navigate(initial, { fromHash: true, noFocus: true });
}

init();
