// ===== ליבת האפליקציה: כניסה, API, ניווט, כלי עזר =====

const CFG = window.APP_CONFIG;
const S = { session: null, user: null, cache: {} };
const APP_URL = location.origin + location.pathname;

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));

function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// הרשאות: "admin" פותח הכול
// 'x' = הרשאת x · 'view:x' = הרשאת x או "צפייה בכל דבר" · פונקציה = תנאי מותאם
// מתגי כתיבה מהשרת (עבודה במקביל לכלים הקיימים). בלי מידע — מניחים דלוק
function writeOn(area) { return !S.user || !S.user.writes || S.user.writes[area] !== false; }
const PARALLEL_NOTE = '🔒 בינתיים עושים את זה בגיליון — עבודה במקביל לכלים הקיימים';

function can(perm) {
  if (!S.user) return false;
  if (!perm) return true;
  if (typeof perm === 'function') return perm();
  if (perm.indexOf('view:') === 0) return can(perm.slice(5)) || can('view_all');
  return S.user.perms.indexOf('admin') >= 0 || S.user.perms.indexOf(perm) >= 0;
}
const canView = perm => can('view:' + perm);

const DAYS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
function parseIso(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}
// עלות כרטיס: "120" → "₪120", טקסט חופשי נשאר כמו שהוא
function ticketPriceText(v) { const s = String(v || '').trim(); return /^\d[\d,.]*$/.test(s) ? '₪' + s : s; }

// מועד פנייה: "2026-11-23 14:35" → "פנייה 23/11/26 14:35"
function inquiryText(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?/.exec(s || '');
  return m ? `📩 פנייה ${+m[3]}/${+m[2]}/${m[1].slice(2)}${m[4] ? ' ' + m[4] : ''}` : '';
}

// 🕯️ שבת — שקיעה בתל אביב (אלגוריתם Almanac), כניסה = שקיעה −18 דק', יציאה = שקיעה +40 דק'
function sunsetTA(y, m, d) {
  const rad = Math.PI / 180, lat = 32.08, lng = 34.78;
  const N = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86400000);
  const lh = lng / 15, t = N + (18 - lh) / 24, M = 0.9856 * t - 3.289;
  let L = (M + 1.916 * Math.sin(M * rad) + 0.020 * Math.sin(2 * M * rad) + 282.634 + 360) % 360;
  let RA = (Math.atan(0.91764 * Math.tan(L * rad)) / rad + 360) % 360;
  RA = (RA + Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90) / 15;
  const sinDec = 0.39782 * Math.sin(L * rad), cosDec = Math.cos(Math.asin(sinDec));
  const cosH = (Math.cos(90.833 * rad) - sinDec * Math.sin(lat * rad)) / (cosDec * Math.cos(lat * rad));
  const H = Math.acos(cosH) / rad / 15;
  const UT = ((H + RA - 0.06571 * t - 6.622 - lh) % 24 + 24) % 24;
  return new Date(Date.UTC(y, m - 1, d) + UT * 3600000);
}
function hmJerusalem(dt) { return dt.toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', hour12: false }); }
// תאריך מהטופס (dd/mm/yyyy) או ISO → [y, m, d]
function ymdOf(s) {
  s = String(s || '').trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return [+m[1], +m[2], +m[3]];
  m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})$/.exec(s);
  return m ? [m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]] : null;
}
function isExactDate(s) { return !!ymdOf(s); }
function hmOf(s) { const m = /(\d{1,2}):(\d{2})/.exec(String(s || '')); return m ? String(m[1]).padStart(2, '0') + ':' + m[2] : ''; }
// מחזיר הודעה אם האירוע אחרי כניסת שבת (שישי) או לפני צאת שבת (שבת); אחרת ''
function shabbatWarning(date, time) {
  const ymd = ymdOf(date), hm = hmOf(time);
  if (!ymd || !hm) return '';
  const [y, m, d] = ymd, dow = new Date(y, m - 1, d).getDay();
  const ss = sunsetTA(y, m, d);
  if (dow === 5) {
    const enter = hmJerusalem(new Date(ss.getTime() - 18 * 60000));
    if (hm >= enter || hm < '06:00') return `האירוע ביום שישי ב-${hm}, אחרי כניסת שבת (כ-${enter}, ת"א)`;
  }
  if (dow === 6) {
    const out = hmJerusalem(new Date(ss.getTime() + 40 * 60000));
    if (hm < out) return `האירוע בשבת ב-${hm}, לפני צאת שבת (כ-${out}, ת"א)`;
  }
  return '';
}
// ✈️ אילת ביום שישי + אירוע על הפרק ערב לפני
function eilatFridayWarning(date, isEilat, prevDay) {
  const ymd = ymdOf(date);
  if (!ymd || !isEilat || !(prevDay || []).length) return '';
  if (new Date(ymd[0], ymd[1] - 1, ymd[2]).getDay() !== 5) return '';
  return `אירוע באילת ביום שישי — ויש ${prevDay.length === 1 ? 'אירוע' : prevDay.length + ' אירועים'} על הפרק ערב לפני (חמישי): ` +
    prevDay.map(o => `${o.name}${o.startTime ? ' ' + o.startTime : ''}${o.location ? ' · ' + o.location : ''} (${o.status})`).join(' | ');
}

function fmtDate(iso) {
  const d = parseIso(iso);
  if (!d) return '';
  return `יום ${DAYS[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}/${String(d.getFullYear()).slice(2)}`;
}
function dateBox(iso) {
  const d = parseIso(iso);
  if (!d) return '<div class="date-box none"><b>?</b><span>ללא</span></div>';
  return `<div class="date-box"><b>${d.getDate()}/${d.getMonth() + 1}</b><span>${DAYS[d.getDay()]}</span></div>`;
}
function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function daysFromToday(iso) {
  const d = parseIso(iso);
  if (!d) return null;
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((d - t) / 86400000);
}
function statusBadge(status) {
  if (!status) return '<span class="badge warn">ממתין להצעה</span>';
  const s = status.trim();
  const cls = s === 'נפל' ? 'bad' : s === 'בסגירה' ? 'closing' : (s === 'קרה' || s.includes('סגור')) ? 'ok' : '';
  return `<span class="badge ${cls}">${esc(s)}</span>`;
}
function eventHref(e) {
  return `#/event/${e.row}?k=${encodeURIComponent(e.key)}`;
}
function waLink(phone, text) {
  const p = String(phone || '').replace(/\D/g, '').replace(/^0/, '972');
  const web = `https://wa.me/${p}${text ? '?text=' + encodeURIComponent(text) : ''}`;
  // תמיד וואטסאפ הרגיל (לא Business): באנדרואיד — intent לחבילה com.whatsapp; באייפון — whatsapp://
  const q = [p ? 'phone=' + p : '', text ? 'text=' + encodeURIComponent(text) : ''].filter(Boolean).join('&');
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return `intent://send?${q}#Intent;scheme=whatsapp;package=com.whatsapp;S.browser_fallback_url=${encodeURIComponent(web)};end`;
  if (/iPhone|iPad|iPod/i.test(ua)) return `whatsapp://send?${q}`;
  return web;
}
function wazeLink(address) {
  return `https://waze.com/ul?q=${encodeURIComponent(address)}&navigate=yes`;
}

// ---------- טעינה והודעות ----------
let busyCount = 0;
function busy(on, text) {
  busyCount = Math.max(0, busyCount + (on ? 1 : -1));
  $('#busy').hidden = busyCount === 0;
  if (text) $('#busy-text').textContent = text;
  else if (on) $('#busy-text').textContent = 'רק רגע, מכין את הקסטות…';
}
let toastTimer;
function toast(msg, type = '') {
  const el = $('#toast');
  el.textContent = msg;
  el.className = 'toast ' + type;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, type === 'bad' ? 6000 : 3000);
}

// ---------- API ----------
// מהירות: מסך שכבר ראית מוצג מיד מהזיכרון, ובמקביל נטען מהשרת — אם השתנה משהו, המסך מתרענן בשקט.
// כל פעולת כתיבה מוחקת את הזיכרון, כך שאחרי שמירה תמיד רואים נתונים טריים.
const READ_ACTIONS = new Set(['me', 'home', 'my_events', 'calendar', 'event_get', 'events_list', 'event_options', 'quote_options',
  'notes_list', 'req_list', 'req_get', 'summary_get', 'protocol_get', 'protocol_list', 'checklist_get', 'checklists_list',
  'products_list', 'users_list']);
const SWR = {};            // מפתח → { v, t }
// המסכים העיקריים נשמרים גם בטלפון — בפתיחת האפליקציה הם מוצגים מיד (ומתרעננים ברקע), בלי לחכות לשרת
const SWR_KEEP = new Set(['me', 'home', 'my_events', 'calendar', 'events_list']);
const swrStoreKey = () => S.user ? 'mk_swr_' + S.user.id + '_' + String(CFG.API_URL).slice(-10) : null;   // לפי משתמש וסביבה (ייצור / בדיקה)
function swrLoad() {
  const k = swrStoreKey();
  if (!k) return;
  try { const saved = JSON.parse(localStorage.getItem(k) || '{}'); for (const key in saved) if (!SWR[key]) SWR[key] = { v: saved[key], t: 0 }; } catch (e) {}
}
let swrSaveTimer = null;
function swrSave() {
  clearTimeout(swrSaveTimer);
  swrSaveTimer = setTimeout(() => {
    const k = swrStoreKey();
    if (!k) return;
    const out = {};
    for (const key in SWR) if (SWR_KEEP.has(key.split(':')[0])) out[key] = SWR[key].v;
    try { const j = JSON.stringify(out); if (j.length < 1500000) localStorage.setItem(k, j); else localStorage.removeItem(k); } catch (e) {}
  }, 500);
}
function swrForget() { const k = swrStoreKey(); if (k) try { localStorage.removeItem(k); } catch (e) {} }
let rendering = false;     // רק קריאות שנעשות בזמן ציור מסך משתמשות בזיכרון
let viewDirty = false;     // המשתמש התחיל להקליד — לא מרעננים לו את המסך מתחת לידיים

async function api(action, payload, extra) {
  if (!READ_ACTIONS.has(action)) {
    for (const k in SWR) delete SWR[k];
    swrForget();
    S.cache.events = null;   // רשימות בחירה (opts) נשארות — משתנות רק בהגדרות, ושם מנקים אותן
    return apiNet(action, payload, extra);
  }
  const key = action + ':' + JSON.stringify(payload || {});
  const hit = SWR[key];
  if (hit && rendering) {
    if (Date.now() - hit.t > 5000) {
      const seq = renderSeq;
      apiNet(action, payload, extra).then(v => {
        const changed = JSON.stringify(v) !== JSON.stringify(hit.v);
        SWR[key] = { v, t: Date.now() };
        if (SWR_KEEP.has(action)) swrSave();
        if (changed && seq === renderSeq && !viewDirty && !$('#view').contains(document.activeElement)) route(true);
      }).catch(() => {});
    }
    return JSON.parse(JSON.stringify(hit.v));
  }
  const v = await apiNet(action, payload, extra);
  SWR[key] = { v, t: Date.now() };
  if (SWR_KEEP.has(action)) swrSave();
  return JSON.parse(JSON.stringify(v));
}

async function apiNet(action, payload, extra) {
  const body = Object.assign({ action, session: S.session, payload: payload || {} }, extra || {});
  let res;
  try {
    res = await fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
  } catch (e) {
    throw new Error('אין חיבור לשרת. בדוק אינטרנט ונסה שוב.');
  }
  const text = await res.text();
  let j;
  try { j = JSON.parse(text); } catch (e) { throw new Error('תשובה לא תקינה מהשרת'); }
  if (!j.ok) {
    if (j.code === 'AUTH') sessionExpired();
    const err = new Error(j.error || 'שגיאה לא ידועה');
    err.code = j.code;
    throw err;
  }
  return j.data;
}

async function cached(key, fn, ttlMs = 10 * 60 * 1000) {
  const c = S.cache[key];
  if (c && Date.now() - c.t < ttlMs) return c.v;
  const v = await fn();
  S.cache[key] = { v, t: Date.now() };
  return v;
}

function store(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }

// ---------- כניסה: בחירת שם → קוד 4 ספרות ----------
let loginUsers = [];

async function showLogin(errMsg) {
  $('#app').hidden = true;
  $('#login').hidden = false;
  setLoginError(errMsg);
  const box = $('#login-body');
  box.innerHTML = '<div class="spinner dark"></div>';
  try {
    loginUsers = await api('users_public');
  } catch (e) {
    box.innerHTML = `<p class="login-error">${esc(e.message)}</p><button class="btn block secondary" onclick="showLogin()">נסה שוב</button>`;
    return;
  }
  const last = load('mk_last_user');
  if (last && loginUsers.some(u => u.id === last)) return showPinPad(loginUsers.find(u => u.id === last));
  showNamePicker();
}

function setLoginError(msg) {
  const err = $('#login-error');
  err.hidden = !msg;
  err.textContent = msg || '';
}

function showNamePicker() {
  const box = $('#login-body');
  if (!loginUsers.length) { box.innerHTML = '<p class="muted">אין עדיין משתמשים. פנה למנהל.</p>'; return; }
  box.innerHTML = `
    <p class="muted small" style="margin:18px 0 10px">מי אתה?</p>
    ${loginUsers.length > 8 ? '<input id="name-filter" type="search" placeholder="🔍 חפש שם" style="margin-bottom:10px">' : ''}
    <div class="name-list">${loginUsers.map(u => `<button class="name-btn" data-uid="${esc(u.id)}"${CFG.DEV_PINS && CFG.DEV_PINS[u.name] ? ` data-pin="${esc(CFG.DEV_PINS[u.name])}"` : ''}>${esc(u.name)}</button>`).join('')}</div>`;
  $$('[data-uid]', box).forEach(b => b.addEventListener('click', () => {
    setLoginError('');
    showPinPad(loginUsers.find(u => u.id === b.dataset.uid));
  }));
  const f = $('#name-filter', box);
  if (f) f.addEventListener('input', () => {
    const q = f.value.trim();
    $$('[data-uid]', box).forEach(b => { b.hidden = q && !b.textContent.includes(q); });
  });
}

function showPinPad(u) {
  const box = $('#login-body');
  let pin = '';
  box.innerHTML = `
    <p style="margin:18px 0 4px;font-weight:700;font-size:18px">${esc(u.name)}</p>
    <button class="link-btn" id="not-me">לא אני</button>
    <div class="pin-dots">${'<span></span>'.repeat(4)}</div>
    <div class="pin-pad">
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-d="${n}">${n}</button>`).join('')}
      <span></span><button data-d="0">0</button><button data-del aria-label="מחק">⌫</button>
    </div>
    ${CFG.DEV_PINS && CFG.DEV_PINS[u.name] ? `<p class="small muted">מצב פיתוח — הקוד: ${CFG.DEV_PINS[u.name]}</p>` : ''}`;
  const dots = () => $$('.pin-dots span', box).forEach((s, i) => s.classList.toggle('on', i < pin.length));
  const submit = async () => {
    busy(true, 'נכנס…');
    try {
      const data = await api('login', null, { userId: u.id, pin });
      S.session = data.session; S.user = data.user;
      store('mk_session', S.session); store('mk_user', S.user); store('mk_last_user', u.id);
      startApp();
    } catch (e) {
      setLoginError(e.message);
      pin = ''; dots();
      $('.pin-dots', box).classList.add('shake');
      setTimeout(() => $('.pin-dots', box) && $('.pin-dots', box).classList.remove('shake'), 400);
    } finally { busy(false); }
  };
  const press = d => {
    if (pin.length >= 4) return;
    pin += d; dots();
    if (pin.length === 4) submit();
  };
  $$('[data-d]', box).forEach(b => b.addEventListener('click', () => press(b.dataset.d)));
  $('[data-del]', box).addEventListener('click', () => { pin = pin.slice(0, -1); dots(); });
  $('#not-me', box).addEventListener('click', () => { store('mk_last_user', null); setLoginError(''); showNamePicker(); });
  // מקלדת פיזית
  document.onkeydown = e => {
    if ($('#login').hidden) return;
    if (/^\d$/.test(e.key)) press(e.key);
    if (e.key === 'Backspace') { pin = pin.slice(0, -1); dots(); }
  };
}

function sessionExpired() {
  S.session = null;
  store('mk_session', null);
  showLogin('פג תוקף הכניסה — הזן קוד שוב');
}

function logout() {
  swrForget();
  for (const k in SWR) delete SWR[k];
  S.session = null; S.user = null; S.cache = {};
  store('mk_session', null); store('mk_user', null); store('mk_last_user', null);
  showLogin();
}

// ---------- ניווט ----------
const PAGES = {};
const NAV = [
  { path: 'home', title: 'בית', ico: '🏠', perm: null },
  { path: 'events', title: 'אירועים', ico: '🎤', perm: null },   // רשימה + לוח חודשי באותו עמוד
  { path: 'quote', title: 'הצעות', ico: '📄', perm: 'quotes' },
  { path: 'protocol', title: 'הקמה', ico: '🔧', perm: 'view:protocol' },
  { path: 'requests', title: 'בקשות', ico: '📨', perm: () => can('requests') || !!S.user.hasRequests },
  { path: 'settings', title: 'הגדרות', ico: '⚙️', perm: null }
];

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [pathPart, query] = h.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  return { page: parts[0] || 'home', arg: parts[1] ? decodeURIComponent(parts[1]) : '', q: new URLSearchParams(query || '') };
}

let renderSeq = 0;
// silent: ריענון שקט אחרי שהגיעו נתונים חדשים — בלי ספינר ובלי לקפוץ לראש הדף
async function route(silent) {
  if (!S.user) return;
  silent = silent === true;
  const r = parseHash();
  const page = PAGES[r.page];
  const view = $('#view');

  if (!page || !can(page.perm)) { location.hash = '#/home'; return; }

  const nav = NAV.find(n => n.path === r.page);
  $$('#nav a').forEach(a => a.classList.toggle('active', a.dataset.path === (page.navAs || r.page)));
  $('#back-btn').hidden = !!nav || !!page.tab;
  setTitle(page.title || (nav && nav.title) || 'מלך הקסטות');

  const seq = ++renderSeq;
  const scrollY = window.scrollY;
  if (!silent) { view.innerHTML = '<div class="spinner dark"></div>'; window.scrollTo(0, 0); }
  viewDirty = false;
  rendering = true;
  try {
    const p = page.render(view, r, () => seq === renderSeq);
    rendering = false;   // רק הקריאות שהדף שולח מיד (לפני await) נחשבות לציור המסך
    await p;
    if (silent) window.scrollTo(0, scrollY);
  } catch (e) {
    if (seq !== renderSeq || e.code === 'AUTH') return;
    view.innerHTML = `<div class="card"><p class="empty">⚠️ ${esc(e.message)}</p><button class="btn block secondary" onclick="route()">נסה שוב</button></div>`;
  }
}

function setTitle(t) { $('#page-title').textContent = t; document.title = t + ' · מלך הקסטות'; }

function buildNav() {
  $('#nav').innerHTML = NAV.filter(n => can(n.perm))
    .map(n => `<a href="#/${n.path}" data-path="${n.path}"><span class="ico">${n.ico}</span>${esc(n.title)}</a>`).join('');
  $('#user-chip').textContent = S.user.name;
  $('#env-banner').hidden = S.user.env === 'production';
  $('#env-banner').textContent = S.user.env === 'production' ? '' : '🧪 סביבת בדיקה — עותק של הנתונים, שום דבר לא משפיע על הגיליון האמיתי';
}

function startApp() {
  document.onkeydown = null;
  $('#login').hidden = true;
  $('#app').hidden = false;
  buildNav();
  route();
}

window.addEventListener('hashchange', () => route());
// קישורי אפליקציה (וואטסאפ הרגיל) — פותחים במקום, לא בלשונית חדשה שנשארת ריקה
document.addEventListener('click', ev => {
  const a = ev.target.closest && ev.target.closest('a[href^="intent:"], a[href^="whatsapp:"]');
  if (!a) return;
  ev.preventDefault();
  a.dispatchEvent(new CustomEvent('wa-open', { bubbles: true }));
  location.href = a.getAttribute('href');
}, true);
['input', 'change'].forEach(t => document.addEventListener(t, ev => { if (ev.target.closest && ev.target.closest('#view')) viewDirty = true; }, true));

if ('serviceWorker' in navigator && !CFG.DEV_PINS) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

document.addEventListener('DOMContentLoaded', async () => {
  $('#back-btn').addEventListener('click', () => history.length > 1 ? history.back() : (location.hash = '#/home'));
  if (!CFG.API_URL || CFG.API_URL.startsWith('REPLACE_ME')) {
    $('#login').hidden = false;
    setLoginError('חסר API_URL בקובץ config.js');
    return;
  }
  S.session = load('mk_session');
  S.user = load('mk_user');
  if (!S.session || !S.user || !S.user.perms) { showLogin(); return; }
  swrLoad();   // המסך האחרון שנשמר בטלפון — מוצג מיד
  startApp(); // מציגים מיד, ומרעננים הרשאות מהשרת ברקע
  try {
    const u = await api('me');
    const changed = JSON.stringify(u.perms) !== JSON.stringify(S.user.perms);
    S.user = u; store('mk_user', u);
    if (changed) startApp(); else buildNav();
  } catch (e) { /* AUTH כבר מטופל */ }
});
