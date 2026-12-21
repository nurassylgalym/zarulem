import { initDB, where, update, all, isServer, getToken } from './db.js';
import { t, getLang, setLang, LANGS } from './i18n.js';
import { $, $$, esc, icon, avatarHtml, logoSvg, fmtDateTime, fmtDate, toast } from './ui.js';
import { currentUser, logout, isStaff } from './auth.js';
import * as pages from './pages.js';
import * as account from './account.js';
import { adminPage } from './admin.js';
import { mountAssistant } from './assistant.js';

const ROUTES = [
  [/^$/, pages.home],
  [/^catalog$/, pages.catalog],
  [/^car\/([\w-]+)$/, pages.carPage],
  [/^search$/, pages.search],
  [/^routes$/, pages.routesPage],
  [/^branches$/, pages.branchesPage],
  [/^login$/, account.loginPage],
  [/^register$/, account.registerPage],
  [/^profile$/, account.profilePage],
  [/^bookings$/, account.bookingsPage],
  [/^favorites$/, account.favoritesPage],
  [/^admin(?:\/(\w+))?$/, adminPage],
];

export function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs = ''] = h.split('?');
  return { path, query: Object.fromEntries(new URLSearchParams(qs)) };
}

export function go(path) {
  const target = '#/' + path;
  if (location.hash === target) render(); else location.hash = target;
}

let lastPath = null;
export function render() {
  renderHeader();
  const { path, query } = parseHash();
  const el = $('#app');
  const route = ROUTES.find(([re]) => re.test(path));
  if (path !== lastPath) window.scrollTo({ top: 0 });
  lastPath = path;
  if (route) {
    const params = path.match(route[0]).slice(1);
    route[1](el, { params, query });
  } else {
    pages.notFound(el);
  }
  document.title = 'ZaRul’em — ' + t('tagline');
}

// ---------- Тема ----------
export function getTheme() { return document.documentElement.getAttribute('data-theme') || 'light'; }
function toggleTheme() {
  const next = getTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('zarulem_theme', next); } catch (e) {}
  renderHeader();
}

// ---------- Шапка ----------
const NAV = [
  ['', 'navHome'], ['catalog', 'navCatalog'], ['routes', 'navRoutes'], ['branches', 'navBranches'], ['search', 'navSearch'],
];

export function renderHeader() {
  const u = currentUser();
  const { path } = parseHash();
  const unread = u ? where('notifications', n => n.userId === u.id && !n.read).length : 0;
  const base = path.split('/')[0];
  $('#header').innerHTML = `
  <div class="container nav">
    <button class="hbtn burger" id="burger" aria-label="${t('menu')}">${icon('menu-2')}</button>
    <a href="#/" class="logo" aria-label="ZaRul’em">${logoSvg()}<span class="txt">ZARUL<span class="ap">’</span>EM</span></a>
    <nav class="nav-links" id="nav-links">
      ${NAV.map(([p, k]) => `<a href="#/${p}" class="${base === p ? 'active' : ''}">${t(k)}</a>`).join('')}
      ${isStaff(u) ? `<a href="#/admin" class="${base === 'admin' ? 'active' : ''}">${icon('layout-dashboard')} ${t('navAdmin')}</a>` : ''}
    </nav>
    <div class="nav-right">
      <div class="lang-switch" role="group" aria-label="${t('language')}">
        ${LANGS.map(l => `<button data-lang="${l}" class="${getLang() === l ? 'on' : ''}">${l === 'kk' ? 'KZ' : l.toUpperCase()}</button>`).join('')}
      </div>
      <button class="hbtn" id="theme-btn" title="${getTheme() === 'dark' ? t('lightMode') : t('darkMode')}" aria-label="${t('toggleTheme')}">
        ${icon(getTheme() === 'dark' ? 'sun' : 'moon')}
      </button>
      ${u ? `
        <div class="dd-wrap">
          <button class="hbtn" id="bell" aria-label="${t('notifications')}">${icon('bell')}${unread ? `<span class="dot">${unread}</span>` : ''}</button>
        </div>
        <div class="dd-wrap">
          <button class="user-btn" id="user-btn">${avatarHtml(u)}<span class="name">${esc(u.name.split(' ')[0])}</span>${icon('chevron-down')}</button>
        </div>` : `
        <a href="#/login" class="btn btn-primary btn-sm">${icon('login')} ${t('login')}</a>`}
    </div>
  </div>`;

  $('#burger').onclick = () => $('#nav-links').classList.toggle('open');
  $$('#nav-links a').forEach(a => a.addEventListener('click', () => $('#nav-links').classList.remove('open')));
  $$('[data-lang]').forEach(b => b.onclick = () => { setLang(b.dataset.lang); render(); });
  $('#theme-btn').onclick = toggleTheme;
  if (u) {
    $('#bell').onclick = (e) => { e.stopPropagation(); toggleDropdown($('#bell').parentElement, notifDropdown(u)); };
    $('#user-btn').onclick = (e) => { e.stopPropagation(); toggleDropdown($('#user-btn').parentElement, userDropdown(u)); };
  }
}

function toggleDropdown(wrap, html) {
  const open = $('.dropdown', wrap);
  closeDropdowns();
  if (open) return;
  const dd = document.createElement('div');
  dd.className = 'dropdown';
  dd.innerHTML = html;
  dd.addEventListener('click', (e) => e.stopPropagation());
  wrap.appendChild(dd);
  const markAll = $('[data-mark-all]', dd);
  if (markAll) markAll.onclick = () => {
    const u = currentUser();
    where('notifications', n => n.userId === u.id && !n.read).forEach(n => update('notifications', n.id, { read: true }));
    renderHeader();
  };
  const out = $('[data-logout]', dd);
  if (out) out.onclick = () => { logout(); closeDropdowns(); go(''); };
  $$('a', dd).forEach(a => a.addEventListener('click', closeDropdowns));
}

function closeDropdowns() { $$('#header .dropdown').forEach(d => d.remove()); }
document.addEventListener('click', closeDropdowns);

export function notifText(n) {
  const v = { ...n.vars };
  if (v.status) v.status = t('st_' + v.status);
  if (v.from) v.from = fmtDate(v.from);
  if (v.to) v.to = fmtDate(v.to);
  return t(n.key, v);
}

function notifDropdown(u) {
  const list = where('notifications', n => n.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 20);
  return `<div class="dd-head"><span>${t('notifications')}</span>${list.some(n => !n.read) ? `<button data-mark-all>${t('markAllRead')}</button>` : ''}</div>
  <div class="notif-list">
    ${list.length ? list.map(n => `<div class="notif ${n.read ? '' : 'unread'}">${icon(n.key === 'n_welcome' ? 'confetti' : n.key.startsWith('n_admin') ? 'clipboard-list' : 'car')}
      <div>${esc(notifText(n))}<small>${fmtDateTime(n.createdAt)}</small></div></div>`).join('')
      : `<div class="empty" style="padding:24px">${t('noNotifications')}</div>`}
  </div>`;
}

function userDropdown(u) {
  return `<div class="dd-head"><span>${esc(u.name)}<br><small class="muted" style="font-weight:400">${esc(u.email)}</small></span><span class="badge badge-${u.role}">${t('role_' + u.role)}</span></div>
    <a href="#/profile">${icon('user')} ${t('profile')}</a>
    <a href="#/bookings">${icon('calendar-event')} ${t('myBookings')}</a>
    <a href="#/favorites">${icon('heart')} ${t('favorites')}</a>
    ${isStaff(u) ? `<a href="#/admin">${icon('layout-dashboard')} ${t('navAdmin')}</a>` : ''}
    <button class="dd-item" data-logout>${icon('logout')} ${t('logout')}</button>`;
}

// ---------- Подвал ----------
function renderFooter() {
  $('#footer').innerHTML = `
  <div class="container footer-grid">
    <div>
      <a href="#/" class="logo" style="margin-bottom:12px">${logoSvg()}<span>ZARUL<span class="ap">’</span>EM</span></a>
      <p style="font-size:14px">${t('footerAbout')}</p>
    </div>
    <div><h4>${t('navCatalog')}</h4>
      <a href="#/catalog?cat=economy">${t('cat_economy')}</a><a href="#/catalog?cat=business">${t('cat_business')}</a>
      <a href="#/catalog?cat=crossover">${t('cat_crossover')}</a><a href="#/catalog?cat=suv">${t('cat_suv')}</a></div>
    <div><h4>${t('company')}</h4>
      <a href="#/routes">${t('navRoutes')}</a><a href="#/branches">${t('navBranches')}</a><a href="#/search">${t('navSearch')}</a></div>
    <div><h4>${t('contacts')}</h4>
      <a href="tel:+77273000000">+7 727 300 00 00</a><a href="mailto:hello@zarulem.kz">hello@zarulem.kz</a><span style="font-size:14px">${t('city')}</span></div>
  </div>
  <div class="container footer-bottom"><span>© ${new Date().getFullYear()} ZaRul’em. ${t('rights')}</span><span>${t('demoNote')}</span></div>`;
}

// ---------- Старт ----------
async function start() {
  await initDB();
  // Режим сервера: без токена (или если пользователь удалён) вход недействителен.
  if (isServer() && (!getToken() || !currentUser())) logout();
  window.addEventListener('zr:db-error', (e) => toast(t('dbError') + ': ' + e.detail, 'err'));
  document.documentElement.lang = getLang() === 'kk' ? 'kk' : getLang();
  window.addEventListener('hashchange', render);
  window.addEventListener('zr:lang', () => { renderFooter(); mountAssistant(); });
  window.addEventListener('zr:update', renderHeader);
  renderFooter();
  mountAssistant();
  render();
}

start().catch(err => {
  console.error(err);
  $('#app').innerHTML = `<div class="container empty">${icon('alert-triangle')}<p>${esc(err.message)}</p></div>`;
});
