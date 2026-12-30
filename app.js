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
  { id: 'DEMO-2047', name: 'Demo Investor', type: 'Individual · Margin', cash: 0, buying: 0, holdings: 18 },
  { id: 'DEMO-8053', name: 'Demo Investor', type: 'Individual · Cash', cash: 8750, buying: 8750, holdings: 0 },
];
const HOLDINGS = [
  { sym: 'WGBX', name: 'Wegagen Bank', qty: 18, avg: 975.50, last: 1110 },
];
const invested = HOLDINGS.reduce((sum, h) => sum + h.qty * h.avg, 0);
const current = HOLDINGS.reduce((sum, h) => sum + h.qty * h.last, 0);
const PORTFOLIO = { invested, current, gain: current - invested, gainPct: (current / invested - 1) * 100, dayGain: 0 };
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
  obligation: 'Obligation report',
  levies: 'Levies & fees report',
};

const state = {
  screen: 'watchlist',
  accountIndex: 0,
  marketSegment: 'equities',
  marketSort: 'gainers',
  search: '',
  favorites: new Set(['WGBX']),
  portfolioTab: 'overview',
  selectedSymbol: null,
  previewRange: '1D',
  balanceHidden: false,
  side: 'Buy',
  orderTab: 'details',
  chartSymbol: 'WGBX',
  chartRange: '1W',
  chartType: 'candle',
  reportType: 'obligation',
  reportSub: 'Client money',
  reportGenerated: false,
  orders: [],
  fullscreen: false,
  messages: [
    { sym: 'WGBX', title: 'WGBX · Order executed', text: 'A sample buy order for 18 WGBX shares was filled at ETB 975.50.', time: 'Today · 14:52', unread: true },
    { sym: 'BOAX', title: 'Bank of Abyssinia · Price update', text: 'BOAX rose 0.53% to ETB 1,860.00 in the demo session.', time: 'Today · 13:40', unread: true },
    { sym: 'TELE', title: 'Ethio Telecom · Price update', text: 'TELE fell 0.14% to ETB 410.00 in the demo session.', time: 'Today · 11:20', unread: true },
    { icon: 'i-info', title: 'Market notice', text: 'The trading session closes at 15:00 EAT. Please submit orders before close.', time: 'Today · 09:15', unread: true },
    { icon: 'i-shield', title: 'Security alert', text: 'This sample alert shows where new sign-ins would appear.', time: 'Yesterday · 18:04', unread: false },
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
function currentRoute() {
  const key = location.hash.replace(/^#\/?/, '');
  return Object.hasOwn(ROUTE_REV, key) ? ROUTE_REV[key] : 'watchlist';
}

function routeFromHash() {
  const name = currentRoute();
  if (name !== state.screen) navigate(name, { fromHash: true });
}

/* ---------------- Theme ---------------- */

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0c0d10' : '#f8f8fa');
  $$('.theme-toggle').forEach(b => b.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false'));
  $('.account-actions .theme-toggle span').textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
  $$('.theme-toggle use').forEach(u => u.setAttribute('href', theme === 'dark' ? '#i-sun' : '#i-moon'));
  $$('.theme-toggle').forEach(b => b.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'));
}
function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  try { localStorage.setItem('esx-motion-theme', next); } catch { /* storage disabled */ }
  announce(next === 'dark' ? 'Dark mode on' : 'Light mode on');
}

function toast(msg, ic = 'i-check') {
  const wrap = $('#toast-wrap');
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = icon(ic);
  const label = document.createElement('span');
  label.textContent = msg;
  el.appendChild(label);
  clearToast();
  wrap.append(el);
  setTimeout(() => {
    el.classList.add('is-out');
    setTimeout(() => el.remove(), 250);
  }, 1900);
}

/* ---------------- Navigation ---------------- */

let marketScroll = 0;
function navigate(name, opts = {}) {
  if (state.fullscreen) exitFullscreen();
  closeSheet();
  clearToast();
  if (state.screen === 'watchlist') marketScroll = window.scrollY;
  if (name === 'login' || (name === 'watchlist' && state.screen === name)) marketScroll = 0;
  state.screen = name;
  $('#show-search').hidden = name !== 'watchlist';
  $('#topbar').hidden = name === 'login';
  $$('.screen').forEach(s => s.classList.toggle('is-active', s.dataset.screen === name));
  $$('.tabbar-item').forEach(b => {
    if (b.dataset.nav === name) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  $('#tabbar').style.setProperty('--index', $$('.tabbar-item').findIndex(b => b.dataset.nav === name));
  document.title = SCREEN_LABEL[name] + ' · ESX Motion';
  if (name === 'watchlist') renderFeature();
  if (name === 'portfolio') renderPortfolio();
  if (name === 'chart') renderChart();
  if (name === 'order') selectSymbol(state.chartSymbol);
  if (!opts.fromHash && location.hash !== '#/' + ROUTE[name]) {
    try { history.pushState({ screen: name }, '', '#/' + ROUTE[name]); } catch { /* file preview */ }
  }
  window.scrollTo(0, name === 'watchlist' ? marketScroll : 0);
  if (!opts.noFocus) focusScreen(name);
}

/* ---------------- Dialogs ---------------- */
// Keep vertical scrolling inside sheet content; only the handle and title drag.
let drag;
document.addEventListener('pointerdown', e => {
  const head = e.target.closest('.sheet-head');
  if (!head || e.target.closest('button') || !e.isPrimary || e.button !== 0) return;
  if (!window.matchMedia('(max-width: 767px)').matches) return;
  const sheet = head.closest('.sheet');
  sheet.setPointerCapture(e.pointerId);
  drag = { sheet, id: e.pointerId, start: e.clientY };
  sheet.classList.add('dragging');
});
document.addEventListener('pointermove', e => {
  if (drag?.id !== e.pointerId) return;
  drag.sheet.style.translate = `0 ${Math.max(0, e.clientY - drag.start)}px`;
});
document.addEventListener('lostpointercapture', e => {
  if (drag?.id !== e.pointerId) return;
  drag.sheet.classList.remove('dragging');
  drag.sheet.style.translate = '';
  drag = null;
});
document.addEventListener('pointerup', e => {
  if (drag?.id !== e.pointerId) return;
  const { sheet, start } = drag;
  if (e.clientY - start > Math.min(88, sheet.offsetHeight / 4)) sheet.close();
});

function openSheet(name) {
  closeSheet();
  const sheet = $('#sheet-' + name);
  if (name === 'symbol') {
    $('#symbol-search').value = '';
    renderSymbolList();
  }
  if (name === 'account') renderAccountList();
  if (name === 'messages') $('#messages-list').scrollTop = 0;
  sheet.showModal();
}

function closeSheet() {
  $('dialog[open]')?.close();
}

function showInfo(title, html) {
  $('#info-title').textContent = title;
  $('#info-body').innerHTML = `<div class="info-text">${html}</div>`;
  openSheet('info');
}

/* ---------------- Shared quote components ---------------- */
const LOGOS = {
  AWIN: 'awash-insurance.png',
  WGBX: 'wegagen-bank.svg',
  BOAX: 'bank-of-abyssinia.png',
  TELE: 'ethio-telecom.png',
  GDAB: 'global-insurance.png',
  AWAB: 'awash-bank.svg',
};

function mark(sym) {
  return `<img class="mark" src="logos/${LOGOS[sym]}" width="38" height="38" alt="">`;
}

function instrument(s, picker = true) {
  if (!picker) {
    const name = s.name.replace(/ Company$/, '');
    return `${mark(s.sym)}<span class="ticker"><b>${name}</b><span>${s.sym}</span></span>`;
  }
  return `${mark(s.sym)}<span class="ticker"><b>${s.sym}${icon('i-chevron-down')}</b><span>${s.name}</span></span>`;
}

function priceMove(s) {
  return `<span class="move ${s.change >= 0 ? 'up' : 'down'}">${pct(s.pct)}</span>`;
}

function favorite(sym) {
  const on = state.favorites.has(sym);
  return `<button class="icon-btn star-btn" data-fav="${sym}" aria-pressed="${on}" aria-label="${on ? 'Remove' : 'Add'} ${sym} ${on ? 'from' : 'to'} favorites">${icon('i-star')}</button>`;
}

function delta(change, percent, label = '') {
  return `<span class="change ${change >= 0 ? 'up' : 'down'}">${icon('i-up-right')}${sign(change)} (${pct(percent)})</span>${label ? `<span class="period">${label}</span>` : ''}`;
}

function priceLine(price, change, percent, period) {
  return `<span class="amount">${money(price)} <small>ETB</small></span>${delta(change, percent, period)}`;
}

function stat(label, value, cls = '') {
  return `<div><span>${label}</span><b class="${cls}">${value}</b></div>`;
}

function emptyBlock(title, sub, ic) {
  return `<div class="empty">${icon(ic)}<b>${title}</b><p>${sub}</p></div>`;
}

const RANGE_LABELS = {
  '1D': ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00'],
  '1W': ['16 Nov', '17 Nov', '18 Nov', '19 Nov', '20 Nov'],
  '1M': ['20 Oct', '28 Oct', '5 Nov', '13 Nov', '20 Nov'],
  '3M': ['20 Aug', '10 Sep', '4 Oct', '26 Oct', '20 Nov'],
  '1Y': ['Nov 25', 'Feb 26', 'May 26', 'Aug 26', 'Nov 26'],
  ALL: ['Jan 25', 'Jun 25', 'Nov 25', 'Apr 26', 'Nov 26'],
};
const RANGE_TEXT = { '1D': 'Today', '1W': '1 week', '1M': '1 month', '3M': '3 months', '1Y': '1 year', ALL: 'All time' };
const RANGE_RETURN = { '1W': 0.86, '1M': 3.42, '3M': 4.91, '1Y': 9.74, ALL: 14.28 };

function rangeStart(s, range) {
  return range === '1D' ? s.price - s.change : s.price / (1 + RANGE_RETURN[range] / 100);
}

// Reproducible demo history anchored to the selected quote at both ends.
function priceHistory(key, start, end, count) {
  const rand = seeded(hash(key + ':price'));
  const path = [0];
  for (let i = 1; i < count; i++) path.push(path[i - 1] + rand() - .5);
  const amplitude = Math.max(start * .003, Math.abs(end - start) * .42);
  return path.map((p, i) => {
    const t = i / (count - 1);
    return start + t * (end - start) + (p - t * path[count - 1]) * amplitude * Math.sqrt(32 / count);
  });
}

function axisLabels(labels, x, y, width) {
  return labels.map((label, i) => {
    if (width < 390 && i % 2) return '';
    const anchor = i === 0 ? 'start' : i === labels.length - 1 ? 'end' : 'middle';
    return `<text x="${x + width * i / (labels.length - 1)}" y="${y}" text-anchor="${anchor}">${label}</text>`;
  }).join('');
}

function linePlot(el, values, labels, title) {
  const w = el.clientWidth, h = el.clientHeight;
  if (!w || !h) return;
  const right = w - (Math.max(...values) >= 10000 ? 76 : 62);
  const low = Math.min(...values), high = Math.max(...values);
  const span = high - low;
  const step = (span || 1) / 3;
  const X = i => 1 + i / (values.length - 1) * (right - 2);
  const Y = p => span ? 12 + (high - p) / span * (h - 52) : (h - 28) / 2;
  const path = values.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p).toFixed(1)}`).join(' ');
  const id = el.id + '-fill';
  const x = X(values.length - 1), y = Y(values.at(-1));
  const grid = (span ? [0, 1, 2, 3] : [0]).map(i => {
    const p = high - step * i;
    return `<path d="M0 ${Y(p)}H${right}" stroke="var(--chart-grid)" stroke-dasharray="3 4"/>
      <text x="${w - 1}" y="${Y(p) + 4}" text-anchor="end">${money(p, step > 30 ? 0 : 2)}</text>`;
  }).join('');
  el.classList.toggle('negative', values.at(-1) < values[0]);
  el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}, ${money(values[0])} to ${money(values.at(-1))} ETB">
    <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1">
      <stop stop-color="currentColor" stop-opacity=".19"/><stop offset="1" stop-color="currentColor" stop-opacity=".01"/>
    </linearGradient></defs>
    ${grid}${axisLabels(labels, 1, h - 4, right - 2)}
    <path d="${path}V${h - 26}H1Z" fill="url(#${id})"/>
    <path d="${path}" stroke="currentColor" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${x}" cy="${y}" r="8" fill="currentColor" opacity=".16"/>
    <circle cx="${x}" cy="${y}" r="4.5" fill="currentColor" stroke="var(--surface)" stroke-width="2"/>
  </svg>`;
  el.onpointermove = e => {
    const i = Math.max(0, Math.min(values.length - 1, Math.round(e.offsetX / right * (values.length - 1))));
    let tip = $('.plot-tip', el);
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'plot-tip';
      el.appendChild(tip);
    }
    tip.style.left = X(i) + 'px';
    tip.innerHTML = `<span style="left:${Math.max(48, Math.min(X(i), w - 48)) - X(i)}px">${money(values[i])}</span>`;
  };
  el.onpointerleave = () => $('.plot-tip', el)?.remove();
}

/* ---------------- Markets ---------------- */
function renderFeature() {
  const s = sec(state.chartSymbol), range = state.previewRange;
  const start = rangeStart(s, range);
  $('#featured-symbol').innerHTML = instrument(s);
  $('#featured-price').innerHTML = priceLine(s.price, s.price - start, (s.price / start - 1) * 100, RANGE_TEXT[range]);
  linePlot($('#featured-plot'), priceHistory(s.sym + range, start, s.price, 140), RANGE_LABELS[range], s.name);
}

function renderSummary() {
  const main = $('#board').value === 'Mainboard';
  $('.summary').classList.toggle('on-debt', !main);
  $('.summary h2').textContent = main ? 'Market summary' : 'Debt market summary';
  $('#summary-grid').innerHTML = stat('Trades', main ? '18' : '0') +
    stat('Volume', main ? '2,430' : '0') + stat('Value (ETB)', main ? '1,598,574' : '—');
}

function sparkline(s) {
  const prices = priceHistory(s.sym + '1D', s.price - s.change, s.price, 140);
  const points = Array.from({ length: 38 }, (_, i) => prices[Math.round(i * (prices.length - 1) / 37)]);
  const lo = Math.min(...points), span = Math.max(...points) - lo || 1;
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${i * 2 + 1},${(25 - (p - lo) / span * 22).toFixed(1)}`).join('');
  return `<svg class="spark ${s.change >= 0 ? 'up' : 'down'}" aria-hidden="true" viewBox="0 0 76 28"><path d="${path}"/></svg>`;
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
    if (state.search.trim()) el.innerHTML = emptyBlock('No matches', 'Try another company name or symbol.', 'i-search');
    else if (state.marketSegment === 'favorites') el.innerHTML = emptyBlock('No favorites yet', 'Select the star next to a security to save it here.', 'i-star');
    else el.innerHTML = emptyBlock('No ETFs listed', 'Choose a different asset class to see securities.', 'i-markets');
    return;
  }
  el.innerHTML = list.map(s => `
    <div class="security-row">
      ${favorite(s.sym)}
      <button class="security quote-grid" data-sym="${s.sym}" aria-label="${s.name}, ${s.sym}, ETB ${money(s.price)}, ${pct(s.pct)}, bid ${money(bid(s))}, ask ${money(ask(s))}, volume ${s.vol}. Open chart">
        <span class="instrument">${instrument(s, false)}</span>
        <b class="last">${money(s.price)}</b>
        ${priceMove(s)}
        <span class="depth">${money(bid(s))}</span><span class="depth">${money(ask(s))}</span>
        <span class="vol">${money(s.vol, 0)}</span>
        <span class="trend">${sparkline(s)}</span>
      </button>
      <button class="btn secondary" data-trade="${s.sym}" aria-label="Trade ${s.sym}">Trade</button>
    </div>`).join('');
}

function bid(s) { return s.price * .999; }
function ask(s) { return s.price * 1.001; }

/* ---------------- Portfolio ---------------- */
function setBreakdown(open) {
  $('#breakdown').setAttribute('aria-expanded', String(open));
  $('#statement-detail').inert = !open;
}

function renderBreakdown(account) {
  const rows = $('.statement-lines');
  $('#breakdown').disabled = state.balanceHidden;
  if (state.balanceHidden) {
    setBreakdown(false);
    rows.replaceChildren();
    return;
  }
  rows.innerHTML = `<div class="pairs">
    ${stat('Securities', `ETB ${money(account.holdings ? PORTFOLIO.current : 0)}`)}
    ${stat('Cash', `ETB ${money(account.cash)}`)}
    ${stat('Buying power', `ETB ${money(account.buying)}`)}
  </div>`;
}

function renderPortfolio() {
  const a = ACCOUNTS[state.accountIndex];
  const positions = a.holdings ? HOLDINGS : [];
  const total = a.cash + (a.holdings ? PORTFOLIO.current : 0);
  const gain = a.holdings ? PORTFOLIO.gain : 0;
  const change = a.holdings ? PORTFOLIO.gainPct : 0;
  const account = `${icon('i-wallet')}<span>${a.type.split(' · ')[1]} · ${a.id.slice(-4)}</span>${icon('i-chevron-down')}`;
  $('#order-account').innerHTML = $('#portfolio-account').innerHTML = account;
  renderBreakdown(a);
  $('#balance-amount').innerHTML = state.balanceHidden ? '<span class="amount">••••••</span>' : priceLine(total, gain, change, 'All time');
  $('#portfolio-total').innerHTML = `<h2>Portfolio value</h2><div class="price-line">${priceLine(total, gain, change, 'All time')}</div>`;
  const history = a.holdings ? priceHistory('portfolio:all', PORTFOLIO.invested, total, 112) : [total, total];
  linePlot($('#pf-mini-chart'), history, RANGE_LABELS.ALL, 'Portfolio value');
  $('#portfolio-stats').innerHTML = stat('Invested', money(a.holdings ? PORTFOLIO.invested : 0)) +
    stat('Today’s P/L', money(PORTFOLIO.dayGain)) + stat('Shares', a.holdings);
  $('#account-balances').innerHTML = stat('Cash', money(a.cash)) + stat('Buying power', money(a.buying)) +
    stat('Open positions', positions.length) + (a.holdings ? stat('Margin', '100%') : '');
  $('#allocation').innerHTML = `<div class="donut"><b>100%</b>${a.holdings ? 'Equities' : 'Cash'}</div>
    <div class="pairs">${stat('Equities', a.holdings ? '100%' : '0%')}${stat('Bonds', '0%')}${stat('ETFs', '0%')}${a.cash ? stat('Cash', '100%') : ''}</div>`;
  const list = ['overview', 'equities'].includes(state.portfolioTab) ? positions : [];
  $('#pf-holding-count').textContent = list.length;
  $('#pf-holdings').innerHTML = list.length ? list.map(h => `
    <div class="holding">
      <button class="instrument" data-sym="${h.sym}">${instrument(h, false)}</button>
      <div class="metrics">
        ${stat('Quantity', h.qty)}${stat('Avg. cost', money(h.avg))}${stat('Last price', money(h.last))}
        ${stat('Market value', money(h.qty * h.last))}${stat('Total P/L', sign(gain), 'up')}${stat('Return', pct(change), 'up')}
      </div>
      <button class="btn secondary" data-trade="${h.sym}">Trade ${h.sym}</button>
    </div>`).join('') : emptyBlock('No holdings', 'There are no positions in this view.', 'i-briefcase');
}

/* ---------------- Charts ---------------- */
const RANGE_COUNT = { '1D': 32, '1W': 40, '1M': 44, '3M': 48, '1Y': 60, ALL: 72 };

function series(range, symbol) {
  const s = sec(symbol), key = symbol + range;
  const rand = seeded(hash(key));
  const prices = priceHistory(key, rangeStart(s, range), s.price, 140);
  let open = prices[0];
  return Array.from({ length: RANGE_COUNT[range] }, (_, i) => {
    const close = prices[Math.round((i + 1) / RANGE_COUNT[range] * (prices.length - 1))];
    const high = Math.max(open, close) + rand() * s.price * .0018;
    const low = Math.min(open, close) - rand() * s.price * .0018;
    const bar = { o: open, h: high, l: low, c: close, v: 4 + rand() * 170 + (i % 9 === 0 ? 90 : 0) };
    open = close;
    return bar;
  });
}

function renderChartQuote() {
  const s = sec(state.chartSymbol);
  $('#chart-quote').innerHTML = instrument(s);
  $('#chart-favorite').innerHTML = favorite(s.sym);
  $('#chart-price').innerHTML = priceLine(s.price, s.change, s.pct, 'Today');
  $('#chart-trade-btn').textContent = 'Trade ' + s.sym;
  $('#chart-stats').innerHTML = stat('Bid', money(bid(s)), 'up') + stat('Ask', money(ask(s)), 'down') +
    stat('Volume', money(s.vol, 0)) + stat('Trades', s.sym === 'WGBX' ? 1 : 8);
  $('#chart-info').innerHTML = stat('Open', money(s.open)) + stat('Day high', money(s.high)) +
    stat('Day low', money(s.low)) + stat('Turnover', 'ETB ' + money(s.price * s.vol)) + stat('Board', 'Mainboard');
}

function ema(arr, period) {
  const k = 2 / (period + 1);
  const out = [];
  arr.forEach((x, i) => out.push(i === 0 ? x : x * k + out[i - 1] * (1 - k)));
  return out;
}

function renderChart() {
  renderChartQuote();
  const s = sec(state.chartSymbol);
  const data = series(state.chartRange, state.chartSymbol);
  state.chartData = data;
  state.crossIndex = null;
  const canvas = $('#chart-canvas');
  const W = canvas.clientWidth, H = canvas.clientHeight;
  if (!W || !H) return;
  const L = 4, R = W - 62;
  const pT = 16, pB = Math.round(H * .58);
  const vT = pB + 16, vB = Math.round(H * .76);
  const mT = vB + 16, mB = H - 30;
  const lo = Math.min(...data.map(d => d.l)), hi = Math.max(...data.map(d => d.h));
  const pad = (hi - lo) * 0.08 || 1;
  const min = lo - pad, max = hi + pad;
  const yP = v => pB - ((v - min) / (max - min)) * (pB - pT);
  const xAt = i => L + (i + 0.5) * (R - L) / data.length;
  const step = (R - L) / data.length;

  state.chartGeom = { W, H, L, R, pT, pB, min, max };
  const first = data[0], last = data[data.length - 1];
  const periodChange = ((last.c - first.o) / first.o) * 100;
  let svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" tabindex="0" aria-labelledby="chart-title chart-desc">
    <title id="chart-title">${s.sym} ${state.chartRange} price chart</title>
    <desc id="chart-desc">${state.chartType} chart from ${money(first.o)} to ${money(last.c)} ETB, ${pct(periodChange)} across the period. Use the data table button for exact values.</desc>`;
  svg += `<defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--chart-up)" stop-opacity=".34"/><stop offset="1" stop-color="var(--chart-up)" stop-opacity="0"/></linearGradient></defs>`;

  // grid + price labels
  for (let i = 0; i <= 4; i++) {
    const y = pT + i * (pB - pT) / 4;
    const val = max - i * (max - min) / 4;
    svg += `<line x1="${L}" y1="${y.toFixed(1)}" x2="${R}" y2="${y.toFixed(1)}" stroke="var(--chart-grid)" stroke-width="1"/>`;
    svg += `<text x="${R + 5}" y="${(y + 3.5).toFixed(1)}" >${money(val, max - min < 10 ? 2 : 1)}</text>`;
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
      svg += `<rect x="${(x - Math.max(0.9, step * 0.34)).toFixed(1)}" y="${top.toFixed(1)}" width="${Math.max(1.8, step * 0.68).toFixed(1)}" height="${Math.max(1.5, bot - top).toFixed(1)}" fill="${up ? col : 'transparent'}" stroke="${col}" stroke-width="1.2"/>`;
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
    svg += `<rect x="${(xAt(i) - Math.max(0.8, step * 0.3)).toFixed(1)}" y="${(vB - h).toFixed(1)}" width="${Math.max(1.6, step * 0.6).toFixed(1)}" height="${h.toFixed(1)}" fill="${d.c >= d.o ? 'var(--chart-up)' : 'var(--chart-down)'}" opacity=".65"/>`;
  });
  svg += `<text x="${L + 2}" y="${vT + 10}" >VOL ${money(data.reduce((a, b) => a + b.v, 0), 0)}</text>`;
  svg += `<text x="${R + 5}" y="${vT + 10}" >${money(vmax, 0)}</text>`;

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
    svg += `<path d="${d}" fill="none" stroke="${k === 0 ? 'var(--macd)' : 'var(--signal)'}" stroke-width="1.3" opacity=".9"/>`;
  });
  svg += `<text x="${L + 2}" y="${mT + 10}" >MACD (12,26,9)</text>`;
  svg += `<text x="${R + 5}" y="${mT + 10}" >${money(mMax, 1)}</text>`;
  svg += `<text x="${R + 5}" y="${mB - 2}" >−${money(mMax, 1)}</text>`;

  // time labels
  svg += axisLabels(RANGE_LABELS[state.chartRange], L, H - 5, R - L);
  svg += '</svg>';
  $('#chart-canvas').innerHTML = svg;
  hideCrosshair();
  renderChartTable();

  const rel = $('#chart-return');
  rel.textContent = RANGE_TEXT[state.chartRange] + ' · ' + pct(periodChange);
  rel.classList.toggle('is-neg', periodChange < 0);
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
  tip.style.left = Math.min(Math.max(x, 98), g.W - 98) + 'px';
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
  $('#chart-modal').appendChild($('#chart-card'));
  $('#chart-modal').showModal();
  $('#chart-fullscreen').classList.add('is-hidden');
  $('#chart-exit').classList.remove('is-hidden');
  document.body.style.overflow = 'hidden';
  renderChart();
  $('#chart-exit').focus();
  announce('Chart fullscreen');
}
function exitFullscreen() {
  state.fullscreen = false;
  $('#chart-modal').close();
  $('.chart-main').appendChild($('#chart-card'));
  $('#chart-fullscreen').classList.remove('is-hidden');
  $('#chart-exit').classList.add('is-hidden');
  document.body.style.overflow = '';
  renderChart();
  $('#chart-fullscreen').focus();
  announce('Chart fullscreen closed');
}

/* ---------------- Order ticket ---------------- */
function selectSymbol(sym) {
  const s = sec(sym);
  state.chartSymbol = sym;
  if (state.selectedSymbol !== sym) {
    state.selectedSymbol = sym;
    $('#order-price').value = s.price.toFixed(2);
    $('#order-stop').value = '';
    $('#order-qty').value = 1;
    state.orderTab = 'details';
    syncTab('order-detail', 'details');
    state.side = 'Buy';
    syncTab('side', state.side);
  }
  $('#order-symbol-card').innerHTML = instrument(s);
  $('#order-price-quote').innerHTML = `<b>${money(s.price)}</b><span class="${s.change >= 0 ? 'up' : 'down'}">${pct(s.pct)}</span>`;
  updateOrderValue();
  renderTradeBook();
  renderOrderTab();
}

function orderQuote() {
  const s = sec(state.selectedSymbol), type = $('#order-type').value;
  const price = type === 'Market' ? s.price : Number($('#order-price').value);
  return {
    sym: s.sym, account: state.accountIndex, side: state.side, type, price,
    qty: Number($('#order-qty').value), stop: type === 'Stop limit' ? Number($('#order-stop').value) : null,
    tif: $('#order-tif').value, qualifier: $('#order-qualifier').value,
  };
}

function availableShares(account, sym) {
  if (!account.holdings) return 0;
  return HOLDINGS.find(h => h.sym === sym)?.qty || 0;
}

function updateOrderValue() {
  const o = orderQuote(), a = ACCOUNTS[o.account];
  const buy = o.side === 'Buy';
  $('#order-funds').innerHTML = buy ? `Buying power <b>ETB ${money(a.buying)}</b>` : `Available shares <b>${availableShares(a, o.sym)}</b>`;
  $('#order-price').disabled = o.type === 'Market';
  $('#order-price').closest('.field').hidden = o.type === 'Market';
  $('#stop-field').hidden = o.type !== 'Stop limit';
  $('#instructions-label').textContent = o.tif + (o.qualifier === 'None' ? '' : ' · ' + o.qualifier);
  $$('[data-qty]').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.qty) === o.qty));
  $('#order-value').textContent = o.qty > 0 && o.price > 0 && Number.isFinite(o.qty * o.price) ? 'ETB ' + money(o.qty * o.price) : '—';
  $('#review-order').textContent = `Review ${o.side.toLowerCase()} order`;
  $('#review-order').classList.toggle('sell', !buy);
  $$('#order-form [aria-invalid]').forEach(clearFieldError);
}

function renderTradeBook() {
  const s = sec(state.selectedSymbol), rand = seeded(hash(s.sym + 'book'));
  const levels = Array.from({ length: 7 }, (_, i) => ({
    bid: s.price * (1 - (i + 1) * .001), ask: s.price * (1 + (i + 1) * .001),
    left: Math.round(20 + rand() * 900), right: Math.round(20 + rand() * 900),
  }));
  const max = Math.max(...levels.flatMap(l => [l.left, l.right]));
  const level = (side, qty, price) => `<button class="book-level ${side}" data-price="${price.toFixed(2)}" aria-label="Use ${side === 'up' ? 'bid' : 'ask'} ${money(price)}, volume ${qty}" style="--depth:${(qty / max * 100).toFixed(1)}%">
      <span>${qty}</span><b>${money(price)}</b></button>`;
  $('#trade-book').innerHTML = `<div class="row"><h2>Order book</h2><span>${s.sym} · ETB</span></div>
    <div class="book-labels"><span>Qty</span><span>Bid</span><span>Ask</span><span>Qty</span></div>
    ${levels.map(l => `<div class="book-line">${level('up', l.left, l.bid)}${level('down', l.right, l.ask)}</div>`).join('')}
    <div class="spread">Spread <b>${money(ask(s) - bid(s))} ETB</b></div>`;
}

function renderOrderTab() {
  const el = $('#order-tab-panel');
  const s = sec(state.selectedSymbol);
  if (state.orderTab === 'details') {
    el.innerHTML = `<div class="metrics">${stat('Security', s.sym)}${stat('Board', 'Mainboard')}${stat('Tick size', '0.01 ETB')}
      ${stat('Lot size', '1 share')}${stat('Settlement', 'T+2')}${stat('Volume', money(s.vol, 0))}</div>`;
    return;
  }
  if (state.orderTab === 'trades') {
    el.innerHTML = emptyBlock('No trades yet', 'Filled orders will appear here.', 'i-trade');
    return;
  }
  const orders = state.orders.filter(o => o.account === state.accountIndex);
  el.innerHTML = orders.length ? orders.map(o => `
    <div class="order-item">
      ${mark(o.sym)}
      <div><b>${o.side} ${o.sym}</b><span>${o.qty} ${o.qty === 1 ? 'share' : 'shares'} · ${o.type} · ${o.time}</span></div>
      <div><b>ETB ${money(o.price)}</b><span>Working</span></div>
    </div>`).join('') : emptyBlock('No orders yet', 'Orders for this account will appear here.', 'i-inbox');
}

function validPrice(price) {
  return price > 0 && Number.isSafeInteger(Math.round(price * 100)) && Number(price.toFixed(2)) === price;
}

function reviewOrder() {
  const o = orderQuote();
  if (!Number.isSafeInteger(o.qty) || o.qty < 1) setFieldError($('#order-qty'), 'Enter a whole number of shares.');
  if (o.type !== 'Market' && !validPrice(o.price)) setFieldError($('#order-price'), 'Enter a positive price with up to two decimals.');
  if (o.stop !== null && !validPrice(o.stop)) setFieldError($('#order-stop'), 'Enter a positive stop price with up to two decimals.');
  if (focusFirstInvalid($('#order-form'))) return;
  const account = ACCOUNTS[o.account];
  const exceedsBalance = o.side === 'Buy' ? o.qty * o.price > account.buying : o.qty > availableShares(account, o.sym);
  const warning = exceedsBalance ? `<p class="order-warning">This order exceeds your ${o.side === 'Buy' ? 'buying power' : 'available shares'}. You can still simulate it.</p>` : '';
  $('#review-title').textContent = `Review ${o.side.toLowerCase()} order`;
  $('#review-details').innerHTML = `${warning}<div class="pairs">${stat('Account', account.id)}
    ${stat('Security', o.sym)}${stat('Quantity', o.qty)}${stat('Order type', o.type)}
    ${stat(o.type === 'Market' ? 'Last price' : 'Limit price', money(o.price))}${o.stop ? stat('Stop price', money(o.stop)) : ''}
    ${stat('Time in force', o.tif)}${stat('Qualifier', o.qualifier)}${stat('Estimated value', 'ETB ' + money(o.qty * o.price))}</div>
    <p class="footnote">Demo only. This order won’t be sent to the exchange.</p>`;
  const confirm = $('#confirm-order');
  confirm.textContent = `Simulate ${o.side.toLowerCase()} · ${o.sym}`;
  confirm.classList.toggle('sell', o.side === 'Sell');
  confirm.onclick = () => {
    confirm.onclick = null;
    state.orders.unshift({ ...o, time: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) });
    state.messages.unshift({
      sym: o.sym, title: `${o.sym} · Order submitted`, time: `Today · ${state.orders[0].time}`, unread: true,
      text: `Your simulated ${o.side.toLowerCase()} order for ${o.qty} ${o.sym} ${o.qty === 1 ? 'share' : 'shares'} is working. Track it in Trade under Orders.`
    });
    renderMessages();
    state.orderTab = 'orders';
    syncTab('order-detail', 'orders');
    renderOrderTab();
    $('#review-title').textContent = 'Simulated order placed';
    $('#review-details').innerHTML = `
      <div class="trade-slip">
        <div class="seal" aria-hidden="true">
          <svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" pathLength="1"/>
            <path d="m13 20 5 5 10-11" pathLength="1"/></svg>
        </div>
        <strong>${o.side} ${o.qty} ${o.sym}</strong>
        <span>Working · ${state.orders[0].time}</span>
        <div class="pairs">
          ${stat('Account', account.id)}
          ${stat('Order type', o.type)}
          ${stat('Estimated value', `ETB ${money(o.qty * o.price)}`)}
        </div>
      </div>
      <p class="footnote">Simulation only. No order was sent to the exchange.</p>`;
    $('#review-details').scrollTop = 0;
    confirm.classList.remove('sell');
    confirm.textContent = 'View orders';
    confirm.onclick = () => {
      closeSheet();
      const panel = $('#order-tab-panel');
      panel.focus({ preventScroll: true });
      panel.scrollIntoView({ block: 'center' });
    };
    confirm.focus({ preventScroll: true });
    announce(`Simulated ${o.side.toLowerCase()} order placed for ${o.qty} ${o.sym}`);
  };
  openSheet('review');
  $('#review-details').scrollTop = 0;
}

/* ---------------- Reports ---------------- */
function renderReportSubs() {
  const subs = REPORT_SUBS[state.reportType];
  $('#report-sub').innerHTML = subs.map(s => `<option>${s}</option>`).join('');
  state.reportSub = subs[0];
}

function renderReportResult() {
  const el = $('#report-result');
  const title = REPORT_TITLES[state.reportType];
  const sub = state.reportSub;
  const from = $('#report-from').value, to = $('#report-to').value;
  const settlement = $('#report-settlement').value;
  const type = $('#report-transaction').value;
  const head = `<div class="result-head"><h2>${title}</h2><span>${sub}</span></div>`;
  if (!state.reportGenerated) {
    el.innerHTML = head + emptyBlock('Report preview', 'Choose your filters and generate a report to see the records here.', 'i-reports');
    return;
  }
  const data = [
    { date: '2026-11-18', settled: '2026-11-20', sym: 'WGBX', side: 'Buy', qty: 18, price: 975.50 },
    { date: '2026-11-12', settled: '2026-11-16', sym: 'WGBX', side: 'Buy', qty: 10, price: 1100 },
    { date: '2026-11-05', settled: '2026-11-09', sym: 'TELE', side: 'Sell', qty: 40, price: 410 },
  ];
  const rows = data.filter(r => r.date >= from && r.date <= to && (!settlement || r.settled === settlement) &&
    $('#report-exchange').value !== 'Debt market' && (type === 'All transactions' || type === r.side + 's') &&
    (!['Buys', 'Sells'].includes(sub) || sub === r.side + 's') && !['Working', 'Pending'].includes(sub));
  if (!rows.length) {
    el.innerHTML = head + emptyBlock('No matching records', 'Try another date range or change the filters.', 'i-filter');
    return;
  }
  el.innerHTML = `${head}<div class="table-scroll" tabindex="0">
    <table><caption class="sr-only">Sample transactions</caption>
      <thead><tr><th>Date</th><th>Symbol</th><th>Type</th><th>Qty</th><th>Price</th><th>Value</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td>${r.date}</td><td><b>${r.sym}</b></td><td>${r.side}</td><td>${r.qty}</td><td>${money(r.price)}</td><td>${money(r.price * r.qty)}</td></tr>`).join('')}</tbody>
    </table></div>
    <div class="result-foot"><span>${from} – ${to}</span><span>Total <b>ETB ${money(rows.reduce((sum, r) => sum + r.price * r.qty, 0))}</b></span></div>
    <p class="footnote">Sample transactions for this demo period.</p>`;
}

function generateReport() {
  const from = $('#report-from'), to = $('#report-to');
  if (!from.value) setFieldError(from, 'Choose a start date.');
  if (!to.value) setFieldError(to, 'Choose an end date.');
  if (from.value && to.value && from.value > to.value) setFieldError(to, 'Choose a date on or after the start date.');
  if (focusFirstInvalid($('.filter-card'))) return;
  state.reportGenerated = true;
  renderReportResult();
  $('#report-result').focus();
}

function noticeIcon(m) {
  return m.sym ? mark(m.sym) : icon(m.icon);
}

function updateUnread() {
  const unread = state.messages.filter(m => m.unread);
  const count = unread.length;
  const bell = $('[data-open="messages"]');
  bell.classList.toggle('has-dot', count > 0);
  bell.setAttribute('aria-label', `Notifications, ${count} unread`);
  $('.notice-stack').innerHTML = unread.slice(0, 3).map(m =>
    `<span class="notice-source">${noticeIcon(m)}</span>`).join('') +
    (count > 3 ? `<span class="notice-more">+${count - 3}</span>` : '');
  const progress = $('.read-progress');
  const total = state.messages.length;
  progress.style.setProperty('--remaining', total ? 100 * count / total : 0);
  progress.classList.toggle('complete', !count);
  $('span', progress).textContent = count ? `${count} unread · ${total - count} of ${total} read` : 'All caught up';
  $('#mark-read').hidden = !count;
}

function renderMessages() {
  $('#messages-list').innerHTML = state.messages.map((m, i) => `
    <button class="msg ${m.unread ? 'unread' : ''}" data-message="${i}" aria-expanded="false">
      <span class="msg-ico">${noticeIcon(m)}</span>
      <span class="msg-body"><b>${m.title}</b><span class="msg-text" hidden>${m.text}</span><time>${m.time}</time></span>
      <span class="msg-dot"><span class="sr-only">Unread</span></span>
      ${icon('i-chevron-down')}
    </button>`).join('');
  updateUnread();
}

function toggleMessage(button) {
  const expanded = button.getAttribute('aria-expanded') === 'true';
  button.setAttribute('aria-expanded', String(!expanded));
  $('.msg-text', button).hidden = expanded;
  const m = state.messages[button.dataset.message];
  if (m.unread) {
    m.unread = false;
    button.classList.remove('unread');
    updateUnread();
  }
}

function renderSymbolList() {
  const q = $('#symbol-search').value.trim().toLowerCase();
  const list = SECURITIES.filter(s => !q || s.sym.toLowerCase().includes(q) || s.name.toLowerCase().includes(q));
  $('#symbol-list').innerHTML = list.length ? list.map(s => `
    <button class="sym-opt" data-symbol="${s.sym}" aria-pressed="${s.sym === state.chartSymbol}">
      ${instrument(s, false)}<span class="sym-price"><b>${money(s.price)}</b>${priceMove(s)}</span>
    </button>`).join('') : emptyBlock('No securities found', 'Try another symbol or company name.', 'i-search');
}

function renderAccountList() {
  $('#account-list').innerHTML = '<p class="account-name">' + ACCOUNTS[state.accountIndex].name + '</p>' + ACCOUNTS.map((a, i) => `
    <button class="acct-opt" aria-pressed="${i === state.accountIndex}" data-account="${i}">
      ${icon('i-wallet')}<span><b>${a.id}</b><span>${a.type} · ETB ${money(a.buying)} available</span></span>
      ${i === state.accountIndex ? icon('i-check') : ''}
    </button>`).join('');
}

/* ---------------- Navigation and controls ---------------- */
function syncTab(group, value) {
  $$(`[data-tabs="${group}"] .tab`).forEach(t => {
    const on = t.dataset.value === value;
    t.classList.toggle('is-active', on);
    t.setAttribute('aria-pressed', String(on));
    if (on && t.parentElement.matches('.ranges')) {
      const choices = Object.keys(RANGE_TEXT);
      t.parentElement.style.setProperty('--range-position', choices.indexOf(value) / (choices.length - 1));
    }
  });
}

function handleTab(group, value) {
  syncTab(group, value);
  switch (group) {
    case 'market-segment': $('#market-segment').value = state.marketSegment = value; renderSecurities(); break;
    case 'portfolio-segment': state.portfolioTab = value; renderPortfolio(); break;
    case 'preview-range': state.previewRange = value; renderFeature(); break;
    case 'chart-type': state.chartType = value; renderChart(); break;
    case 'chart-range': state.chartRange = value; renderChart(); break;
    case 'side': state.side = value; updateOrderValue(); break;
    case 'order-detail': state.orderTab = value; renderOrderTab(); break;
  }
}

// Removing a star is immediate. The timer only dismisses the shortcut to restore it.
let undoTimer;
function clearToast() {
  clearInterval(undoTimer);
  $('#toast-wrap').replaceChildren();
}

function offerRestore(sym) {
  const el = document.createElement('div');
  el.className = 'toast undo';
  el.innerHTML = `<span>${sym} removed</span>
    <button type="button" aria-label="Restore ${sym} to favorites">Undo <b aria-hidden="true">8</b></button>`;
  $('#toast-wrap').append(el);
  $('button', el).onclick = () => {
    if (!state.favorites.has(sym)) toggleFavorite(sym);
    else clearToast();
  };
  let left = 8;
  undoTimer = setInterval(() => {
    if (document.hidden || el.matches(':focus-within') || (matchMedia('(hover: hover)').matches && el.matches(':hover'))) return;
    if (--left === 0) clearToast();
    else $('b', el).textContent = left;
  }, 1000);
}

function toggleFavorite(sym) {
  clearToast();
  const on = !state.favorites.has(sym);
  if (on) state.favorites.add(sym);
  else state.favorites.delete(sym);
  renderSecurities();
  renderChartQuote();
  const area = state.screen === 'chart' ? $('#chart-favorite') : $('#security-list');
  const target = $(`[data-fav="${sym}"]`, area) || $('[data-fav]', area) || ($('#market-segment').offsetWidth ? $('#market-segment') : $('#market-search'));
  target.focus({ preventScroll: true });
  if (on) target.classList.add('just-saved');
  else offerRestore(sym);
  announce((on ? 'Added ' : 'Removed ') + sym + (on ? ' to favorites' : ' from favorites'));
}

document.addEventListener('click', e => {
  if (e.target.matches('dialog.sheet')) {
    const rect = e.target.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) closeSheet();
    return;
  }
  if (e.target.closest('.skip-link')) {
    e.preventDefault();
    focusScreen(state.screen);
    return;
  }
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if ('close' in d) return closeSheet();
  if (d.message !== undefined) return toggleMessage(b);
  if (d.open) return openSheet(d.open);
  if (d.nav) {
    if (d.nav === 'chart' && state.screen === 'watchlist') {
      state.chartRange = state.previewRange;
      syncTab('chart-range', state.chartRange);
    }
    return navigate(d.nav);
  }
  if (b.matches('.tab')) return handleTab(b.closest('[data-tabs]').dataset.tabs, d.value);
  if (b.matches('.theme-toggle')) return toggleTheme();
  if (d.fav) return toggleFavorite(d.fav);
  if (d.trade || d.sym) {
    state.chartSymbol = d.trade || d.sym;
    return navigate(d.trade ? 'order' : 'chart');
  }
  if (d.symbol) {
    closeSheet();
    state.chartSymbol = d.symbol;
    if (state.screen === 'order') selectSymbol(d.symbol);
    if (state.screen === 'chart') renderChart();
    if (state.screen === 'watchlist') renderFeature();
    return;
  }
  if (d.account) {
    state.accountIndex = Number(d.account);
    closeSheet();
    renderPortfolio();
    if (state.screen === 'order') {
      updateOrderValue();
      renderOrderTab();
    }
    return toast(`Switched to ${ACCOUNTS[state.accountIndex].id}`);
  }
  if (d.qty) {
    $('#order-qty').value = d.qty;
    return updateOrderValue();
  }
  if (d.price) {
    $('#order-type').value = 'Limit';
    $('#order-price').value = d.price;
    updateOrderValue();
    $('#order-price').focus();
    return;
  }
  switch (b.id) {
    case 'breakdown': return setBreakdown(b.getAttribute('aria-expanded') !== 'true');
    case 'balance-toggle':
      state.balanceHidden = !state.balanceHidden;
      b.setAttribute('aria-pressed', String(state.balanceHidden));
      b.setAttribute('aria-label', state.balanceHidden ? 'Show balance' : 'Hide balance');
      $('use', b).setAttribute('href', state.balanceHidden ? '#i-eye-off' : '#i-eye');
      return renderPortfolio();
    case 'portfolio-refresh': renderPortfolio(); return toast('Portfolio refreshed', 'i-refresh');
    case 'chart-trade-btn': return navigate('order');
    case 'review-order': return reviewOrder();
    case 'chart-fullscreen': return enterFullscreen();
    case 'chart-exit': return exitFullscreen();
    case 'generate-report': return generateReport();
    case 'reset-filters':
      $$('.filter-card input').forEach(el => { el.value = el.defaultValue; clearFieldError(el); });
      $('#report-exchange').selectedIndex = $('#report-transaction').selectedIndex = 0;
      state.reportGenerated = false;
      renderReportResult();
      return announce('Filters reset');
    case 'mark-read':
      state.messages.forEach(m => m.unread = false);
      $$('.msg.unread').forEach(row => row.classList.remove('unread'));
      updateUnread();
      $('#sheet-messages [data-close]').focus({ preventScroll: true });
      return announce('All notifications marked as read');
    case 'replay-guide': return startGuide();
    case 'sign-out':
      if (!$('#remember').checked) $('#login-email').value = '';
      if ($('#login-password').type === 'text') $('#pw-toggle').click();
      $('#login-password').value = 'demo1234';
      return navigate('login');
    case 'forgot-btn': return showInfo('Reset password', '<p>Contact your registered broker to reset your account password. This demo doesn’t send reset emails.</p>');
    case 'create-btn': return showInfo('Create an account', '<p>Open an account with a registered broker, then link it here to start trading on the exchange.</p>');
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
  announce('Signed in to the demo');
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

$('#market-segment').addEventListener('change', e => handleTab('market-segment', e.target.value));

const searchButton = $('#show-search');
const marketSearch = $('#market-search');
function showSearch(open) {
  searchButton.setAttribute('aria-expanded', String(open));
  searchButton.setAttribute('aria-label', open ? 'Close and clear search' : 'Search securities');
  marketSearch.parentElement.classList.toggle('is-open', open);
  if (open) marketSearch.focus();
  else searchButton.focus({ preventScroll: true });
}
searchButton.addEventListener('click', () => {
  if (searchButton.getAttribute('aria-expanded') === 'true') clearMarketSearch();
  else showSearch(true);
});
marketSearch.addEventListener('keydown', e => {
  if (e.key === 'Escape' && searchButton.offsetWidth) {
    e.preventDefault();
    clearMarketSearch();
  }
});
marketSearch.addEventListener('input', () => {
  state.search = marketSearch.value;
  if (state.search && searchButton.getAttribute('aria-expanded') === 'false') showSearch(true);
  renderSecurities();
});
function clearMarketSearch() {
  marketSearch.value = state.search = '';
  renderSecurities();
  if (searchButton.offsetWidth) showSearch(false);
  else marketSearch.focus();
}
$('#market-search-clear').addEventListener('click', clearMarketSearch);
$('#market-sort').addEventListener('change', e => {
  state.marketSort = e.target.value;
  renderSecurities();
});
$('#board').addEventListener('change', renderSummary);
$('#symbol-search').addEventListener('input', renderSymbolList);
$('#order-form').addEventListener('input', updateOrderValue);
$('.filter-card').addEventListener('change', e => {
  if (e.target.id === 'report-type') {
    state.reportType = e.target.value;
    renderReportSubs();
  }
  state.reportSub = $('#report-sub').value;
  clearFieldError($('#report-from'));
  clearFieldError($('#report-to'));
  state.reportGenerated = false;
  renderReportResult();
});

$('#chart-modal').addEventListener('cancel', e => {
  e.preventDefault();
  exitFullscreen();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') hideCrosshair();
  if (e.target.closest('.tab') && ['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) {
    const tabs = $$('.tab', e.target.closest('[data-tabs]'));
    const i = tabs.indexOf(e.target);
    const next = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 };
    e.preventDefault();
    tabs[next[e.key]].focus();
    tabs[next[e.key]].click();
  }
  if (e.target.closest('#chart-canvas') && ['ArrowRight', 'ArrowLeft'].includes(e.key) && state.chartData) {
    e.preventDefault();
    const cur = state.crossIndex ?? Math.floor(state.chartData.length / 2);
    state.crossIndex = Math.max(0, Math.min(state.chartData.length - 1, cur + (e.key === 'ArrowRight' ? 1 : -1)));
    showCrosshair(state.crossIndex);
  }
});

$('#chart-canvas').addEventListener('pointermove', e => {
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

/* ---------------- First visit and demo data ---------------- */
const guide = $('#sheet-guide');
const pages = $$('article', guide);
let step = 0;


function showStep(index) {
  step = index;
  pages.forEach((page, i) => { page.hidden = i !== step; });
  $$('.guide-progress i').forEach((bar, i) => bar.classList.toggle('complete', i <= step));
  const last = step === pages.length - 1;
  $('#guide-back').hidden = step === 0;
  $('#guide-next').textContent = last ? 'Finish' : 'Next';
  $('#guide-skip').textContent = last ? 'Close' : 'Skip tour';
  $('#guide-step').textContent = `Step ${step + 1} of ${pages.length}: ${$('h2', pages[step]).textContent}`;
  $('.sheet-body', guide).scrollTop = 0;
}

function startGuide() {
  showStep(0);
  openSheet('guide');
  $('#guide-next').focus();
}

$('#guide-next').addEventListener('click', () => {
  if (step === pages.length - 1) guide.close();
  else showStep(step + 1);
});
$('#guide-back').addEventListener('click', () => {
  showStep(step - 1);
  if (step === 0) $('#guide-next').focus();
});
$('#reset-demo').addEventListener('click', () => {
  try {
    localStorage.removeItem('esx-motion-theme');
  } catch { /* storage disabled */ }
  location.reload();
});

function init() {
  let saved;
  try {
    saved = localStorage.getItem('esx-motion-theme');
  } catch { /* storage disabled */ }
  applyTheme(saved || 'light');
  // Fine curved lines echo the engraving on a banknote.
  $('#contours').innerHTML = Array.from({ length: 32 }, (_, i) =>
    `<path d="M${66 + i * 4.5} ${225 + i * 3} C${323 + i * 2} ${246 - i * 4.5} ${290 + i * 5.8} ${38 + i * 5.2} 555 ${-33 + i * 7.1}"/>`).join('');
  $$('.ranges').forEach(group => {
    const selected = group.dataset.tabs === 'chart-range' ? state.chartRange : state.previewRange;
    group.innerHTML = Object.keys(RANGE_TEXT).map(range =>
      `<button class="tab ${range === selected ? 'is-active' : ''}" data-value="${range}">${range === 'ALL' ? 'All' : range}</button>`).join('');
  });
  $$('[data-tabs]').forEach(group => {
    group.setAttribute('role', 'group');
    syncTab(group.dataset.tabs, $('.is-active', group).dataset.value);
  });
  $$('svg').forEach(svg => svg.setAttribute('aria-hidden', 'true'));
  renderSummary();
  renderSecurities();
  renderPortfolio();
  renderMessages();
  renderReportSubs();
  renderReportResult();
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.addEventListener('popstate', routeFromHash);
  window.addEventListener('hashchange', routeFromHash);
  const initial = currentRoute();
  try { history.replaceState({ screen: initial }, '', '#/' + ROUTE[initial]); } catch { /* file preview */ }
  navigate(initial, { fromHash: true, noFocus: true });

  const resize = new ResizeObserver(entries => {
    for (const { target, contentRect } of entries) {
      if (!contentRect.width || !contentRect.height) continue;
      if (target.id === 'featured-plot') renderFeature();
      if (target.id === 'pf-mini-chart') renderPortfolio();
      if (target.id === 'chart-canvas') renderChart();
    }
  });
  $$('.line-plot, #chart-canvas').forEach(el => resize.observe(el));
}
init();
