import { t, getLang } from './i18n.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export const locale = () => ({ ru: 'ru-RU', kk: 'kk-KZ', en: 'en-GB' }[getLang()] || 'ru-RU');
export const money = (n) => new Intl.NumberFormat('ru-RU').format(Math.round(n || 0)) + ' ₸';
export const fmtDate = (d) => {
  if (!d) return '';
  const date = d.length === 10 ? new Date(d + 'T00:00:00') : new Date(d);
  return date.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
};
export const fmtDateTime = (d) => new Date(d).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
// Локальная дата YYYY-MM-DD (toISOString сдвигает дату из-за часового пояса UTC+5)
export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return ymd(d); };
export const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
export const tr = (obj) => (obj && typeof obj === 'object') ? (obj[getLang()] || obj.ru || obj.en || '') : (obj || '');
export const icon = (name) => `<i class="ti ti-${name}" aria-hidden="true"></i>`;
export const initials = (name) => esc((name || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase());
export const avatarHtml = (u, cls = '') => u && u.avatar
  ? `<span class="avatar ${cls}"><img src="${esc(u.avatar)}" alt=""></span>`
  : `<span class="avatar ${cls}">${initials(u ? u.name : '?')}</span>`;

export function highlight(text, q) {
  const safe = esc(text);
  if (!q) return safe;
  const re = new RegExp('(' + esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
  return safe.replace(re, '<mark>$1</mark>');
}

export function stars(avg, count) {
  if (!count) return `<span class="rating muted" style="color:var(--muted)">${icon('star')} ${t('noRating')}</span>`;
  return `<span class="rating">${icon('star')} ${avg.toFixed(1)} <span class="muted" style="font-weight:400">(${count})</span></span>`;
}

// ---------- Тосты ----------
export function toast(msg, type = 'ok') {
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  const ic = type === 'err' ? 'alert-circle' : type === 'info' ? 'info-circle' : 'circle-check';
  el.innerHTML = `${icon(ic)}<span>${esc(msg)}</span>`;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, 3200);
  setTimeout(() => el.remove(), 3600);
}

// ---------- Модалки ----------
export function openModal(html, { wide = false, onMount } = {}) {
  const root = $('#modal-root');
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `<div class="modal card ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
    <button class="btn btn-ghost btn-icon modal-close" aria-label="${t('close')}">${icon('x')}</button>${html}</div>`;
  root.appendChild(overlay);
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
  $('.modal-close', overlay).onclick = close;
  const modal = $('.modal', overlay);
  if (onMount) onMount(modal, close);
  const first = $('input, select, textarea', modal);
  if (first) setTimeout(() => first.focus(), 50);
  return close;
}

export function confirmDialog(message, { danger = true, okText } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const close = openModal(`<h3>${t('confirmTitle')}</h3><p class="muted">${esc(message)}</p>
      <div class="modal-actions"><button class="btn btn-outline" data-no>${t('cancel')}</button>
      <button class="btn ${danger ? 'btn-primary' : 'btn-dark'}" data-yes>${okText || t('confirm')}</button></div>`, {
      onMount(m, c) {
        $('[data-no]', m).onclick = () => { done = true; c(); resolve(false); };
        $('[data-yes]', m).onclick = () => { done = true; c(); resolve(true); };
      },
    });
    const obs = new MutationObserver(() => { if (!document.contains($('[data-yes]')) && !done) { obs.disconnect(); resolve(false); } });
    obs.observe($('#modal-root'), { childList: true });
  });
}

// ---------- Загрузка изображений (сжатие через canvas) ----------
export function readImage(file, { maxSize = 2 * 1024 * 1024, maxDim = 800, quality = 0.82 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error(t('errNoFile')));
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return reject(new Error(t('errFileType')));
    if (file.size > maxSize) return reject(new Error(t('errFileSize')));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(t('errFileRead')));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error(t('errFileRead')));
      img.onload = () => {
        const k = Math.min(1, maxDim / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// ---------- Иллюстрации машин (SVG по типу кузова) ----------
const BODIES = {
  sedan: { d: 'M22 78 Q22 70 30 68 L60 63 L96 57 Q112 42 132 38 Q156 37 172 46 L196 56 Q210 57 214 62 L218 72 Q218 80 212 82 L184 84 A14 14 0 0 0 156 84 L76 84 A14 14 0 0 0 48 84 L30 84 Q22 84 22 78 Z',
    win: 'M102 57 Q115 46 132 42 Q151 41 165 48 L178 55 Z', pillar: 'M137 42 L137 57', w: [62, 170], head: 'M27 69 L48 65 L42 70 Z', tail: 'M204 60 L216 64 L214 68 Z' },
  coupe: { d: 'M24 78 L26 68 Q28 62 40 60 L84 56 Q102 44 122 43 Q142 43 158 54 L186 58 Q196 60 196 70 L196 78 Q196 84 190 84 L176 84 A14 14 0 0 0 148 84 L74 84 A14 14 0 0 0 46 84 L30 84 Q24 84 24 78 Z',
    win: 'M100 56 Q112 47 124 47 Q138 47 150 55 Z', pillar: '', w: [60, 162], head: 'M28 64 L46 61 L42 66 Z', tail: 'M186 60 L196 63 L196 67 Z', wing: true },
  hatch: { d: 'M26 78 L28 64 Q30 56 42 54 L72 50 L96 32 Q100 29 108 29 L172 30 Q184 31 192 44 L202 60 L202 78 Q202 84 196 84 L180 84 A15 15 0 0 0 150 84 L82 84 A15 15 0 0 0 52 84 L32 84 Q26 84 26 78 Z',
    win: 'M100 50 L112 35 L140 35 L140 50 Z M146 50 L146 35 L174 35 Q182 36 188 50 Z', pillar: '', w: [67, 165], head: 'M30 60 L50 57 L44 63 Z', tail: 'M196 52 L202 54 L202 62 Z' },
  crossover: { d: 'M20 78 L22 62 Q24 54 36 52 L66 48 L88 30 Q92 27 100 27 L168 28 Q178 29 186 36 L206 50 Q220 52 220 62 L220 78 Q220 84 214 84 L192 84 A16 16 0 0 0 160 84 L82 84 A16 16 0 0 0 50 84 L26 84 Q20 84 20 78 Z',
    win: 'M92 48 L104 33 L136 33 L136 48 Z M142 48 L142 33 L166 33 Q174 34 180 40 L190 48 Z', pillar: '', w: [66, 176], head: 'M24 58 L46 55 L40 61 Z', tail: 'M210 52 L220 55 L220 62 Z' },
  suv: { d: 'M20 78 L20 58 Q22 50 34 48 L62 46 L78 26 Q80 22 88 22 L180 22 Q190 22 194 28 L206 46 Q220 48 220 58 L220 78 Q220 84 214 84 L192 84 A16 16 0 0 0 160 84 L82 84 A16 16 0 0 0 50 84 L26 84 Q20 84 20 78 Z',
    win: 'M84 46 L94 28 L130 28 L130 46 Z M136 46 L136 28 L184 28 Q188 28 190 32 L198 46 Z', pillar: '', w: [66, 176], head: 'M22 54 L44 52 L38 58 Z', tail: 'M212 50 L220 52 L220 60 Z' },
};

function luminance(hex) {
  const h = (hex || '#888').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000;
}
const isLight = (hex) => luminance(hex) > 200;
const isDark = (hex) => luminance(hex) < 45;

export function carSvg(body = 'sedan', color = '#B8BCC2') {
  const b = BODIES[body] || BODIES.sedan;
  const stroke = isLight(color) ? 'stroke="#9a9aa2" stroke-width="1.2"' : isDark(color) ? 'stroke="#6b6b74" stroke-width="1.4"' : '';
  const c = esc(color);
  return `<svg viewBox="0 0 240 104" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <ellipse cx="120" cy="96" rx="104" ry="6" fill="#000" opacity=".12"/>
    <path d="${b.d}" fill="${c}" ${stroke}/>
    <path d="${b.win}" fill="#24262c" opacity=".9"/>
    ${b.pillar ? `<path d="${b.pillar}" stroke="${c}" stroke-width="3"/>` : ''}
    <path d="M58 70 L210 64" stroke="#000" stroke-opacity=".15" stroke-width="1.2"/>
    <path d="${b.head}" fill="#fff" opacity=".95"/>
    <path d="${b.tail}" fill="#E10600"/>
    ${b.wing ? `<path d="M164 54 L194 49 L196 54 M180 52 L180 58" stroke="#1C1C1E" stroke-width="3.5" stroke-linecap="round" fill="none"/>` : ''}
    ${b.w.map(x => `<circle cx="${x}" cy="86" r="12" fill="#1C1C1E"/><circle cx="${x}" cy="86" r="6" fill="#A8ACB4"/><circle cx="${x}" cy="86" r="2" fill="#1C1C1E"/>`).join('')}
  </svg>`;
}

export const carMedia = (car) => car.image
  ? `<img src="${esc(car.image)}" alt="${esc(car.brand + ' ' + car.model)}" loading="lazy">`
  : carSvg(car.body, car.color);

// ---------- Горы (hero и маршруты) ----------
export const mountainsSvg = () => `<svg class="mountains" viewBox="0 0 1440 190" preserveAspectRatio="none" aria-hidden="true">
  <polygon class="mt-far" points="0,190 0,120 120,70 210,110 330,30 420,95 520,50 610,100 720,20 830,90 930,45 1040,105 1150,40 1260,95 1360,60 1440,85 1440,190"/>
  <polygon class="mt-snow" points="320,38 330,30 342,40 334,44"/>
  <polygon class="mt-snow" points="712,28 720,20 730,30 721,33"/>
  <polygon class="mt-snow" points="1142,48 1150,40 1160,50 1151,53"/>
  <polygon class="mt-snow" points="512,58 520,50 529,59 521,61"/>
  <polygon class="mt-near" points="0,190 0,150 150,115 300,150 460,105 640,148 800,112 980,150 1140,118 1300,150 1440,125 1440,190"/>
  <polygon points="0,190 0,170 200,150 420,176 640,150 860,178 1080,152 1280,174 1440,160 1440,190" fill="#E10600"/>
</svg>`;

// Большой логотип для hero (Camry 75 анфас + надпись)
export const heroLogoSvg = () => `<svg class="hero-logo" viewBox="28 20 184 106" role="img" aria-label="ZaRul’em">
  <ellipse cx="120" cy="99" rx="92" ry="5" fill="#000" opacity=".35"/>
  <path d="M72 50 L88 28 L152 28 L168 50 Z" fill="#3A3A3D"/>
  <path d="M46 56 Q120 44 194 56 L204 72 L200 96 L40 96 L36 72 Z" fill="#fff"/>
  <path d="M44 62 L94 66 L88 73 L50 70 Z" fill="#1C1C1E"/>
  <path d="M196 62 L146 66 L152 73 L190 70 Z" fill="#1C1C1E"/>
  <path d="M50 66 L90 68 M190 66 L150 68" stroke="#E10600" stroke-width="2"/>
  <rect x="98" y="66" width="44" height="4" rx="2" fill="#1C1C1E"/>
  <ellipse cx="120" cy="68" rx="5" ry="3.5" fill="#E10600"/>
  <path d="M64 78 L176 78 L164 94 L76 94 Z" fill="#1C1C1E"/>
  <path d="M70 83 L170 83 M74 88 L166 88" stroke="#555" stroke-width="1.5"/>
  <path d="M40 80 L56 78 L58 92 L42 92 Z" fill="#1C1C1E"/>
  <path d="M200 80 L184 78 L182 92 L198 92 Z" fill="#1C1C1E"/>
  <text x="120" y="118" text-anchor="middle" font-family="Montserrat,Arial,sans-serif" font-size="15" font-weight="800" fill="#fff" letter-spacing="2">ZARUL<tspan fill="#E10600">’</tspan>EM</text>
</svg>`;

const ROUTE_COLORS = ['#2C2C30', '#3A3A40', '#E10600'];
export function routeArt(seed = 1) {
  const s = (n) => ((seed * 9301 + n * 49297) % 233280) / 233280;
  const peaks = (base, amp, n) => {
    let pts = `0,130 0,${base}`;
    for (let i = 1; i <= n; i++) {
      const x = Math.round((i / n) * 400);
      const y = Math.round(base - amp * (0.4 + s(i + base) * 0.6) * (i % 2 ? 1 : 0.45));
      pts += ` ${x},${y}`;
    }
    return pts + ' 400,130';
  };
  return `<svg viewBox="0 0 400 130" preserveAspectRatio="none" aria-hidden="true">
    <rect width="400" height="130" fill="#1C1C1E"/>
    <circle cx="${60 + s(3) * 280}" cy="30" r="14" fill="#E10600" opacity=".9"/>
    <polygon points="${peaks(100, 80, 7)}" fill="${ROUTE_COLORS[0]}"/>
    <polygon points="${peaks(118, 40, 9)}" fill="${ROUTE_COLORS[1]}"/>
    <path d="M0 126 Q100 ${110 + s(5) * 10} 200 120 T400 116 L400 130 L0 130 Z" fill="${ROUTE_COLORS[2]}"/>
  </svg>`;
}

export const logoSvg = () => `<svg viewBox="30 22 180 78" aria-hidden="true">
  <path d="M72 50 L88 28 L152 28 L168 50 Z" fill="#4A4A4E"/>
  <path d="M46 56 Q120 44 194 56 L204 72 L200 96 L40 96 L36 72 Z" fill="#fff"/>
  <path d="M44 62 L94 66 L88 73 L50 70 Z" fill="#1C1C1E"/>
  <path d="M196 62 L146 66 L152 73 L190 70 Z" fill="#1C1C1E"/>
  <path d="M50 66 L90 68 M190 66 L150 68" stroke="#E10600" stroke-width="3"/>
  <rect x="98" y="66" width="44" height="4" rx="2" fill="#1C1C1E"/>
  <ellipse cx="120" cy="68" rx="6" ry="4" fill="#E10600"/>
  <path d="M64 78 L176 78 L164 94 L76 94 Z" fill="#1C1C1E"/>
  <path d="M70 83 L170 83 M74 88 L166 88" stroke="#555" stroke-width="1.5"/>
</svg>`;
