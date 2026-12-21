import { all, get, where, insert, update, remove, removeWhere, carRating, notify, resetDB, hash } from './db.js';
import { t } from './i18n.js';
import { $, $$, esc, icon, money, fmtDate, toast, openModal, confirmDialog, readImage, avatarHtml, carMedia, tr } from './ui.js';
import { currentUser, isAdmin, isStaff, EMAIL_RE } from './auth.js';
import { go, renderHeader } from './app.js';
import { CATEGORIES, BODY_TYPES, FEATURES } from './pages.js';
import { receiptModal } from './account.js';

// Ролевая модель: что видит каждая роль
const TABS = [
  ['dashboard', 'chart-bar', ['admin', 'manager']],
  ['cars', 'car', ['admin', 'manager']],
  ['bookings', 'calendar-event', ['admin', 'manager']],
  ['users', 'users', ['admin']],
  ['branches', 'map-pin', ['admin', 'manager']],
  ['routes', 'route', ['admin', 'manager']],
  ['reviews', 'message-star', ['admin', 'manager']],
];
const STATUSES = ['pending', 'confirmed', 'active', 'completed', 'cancelled'];
const LANGS3 = ['ru', 'kk', 'en'];

export function adminPage(el, { params }) {
  const u = currentUser();
  if (!u) { sessionStorage.setItem('zr_return', location.hash); return go('login'); }
  if (!isStaff(u)) {
    el.innerHTML = `<div class="container access-denied">${icon('shield-lock')}<h2>${t('accessDenied')}</h2><p class="muted">${t('accessDeniedText')}</p><a href="#/" class="btn btn-primary">${t('navHome')}</a></div>`;
    return;
  }
  const allowed = TABS.filter(x => x[2].includes(u.role));
  const tab = params[0] || 'dashboard';
  const current = allowed.find(x => x[0] === tab);

  el.innerHTML = `<div class="container section"><div class="admin">
    <nav class="card admin-nav" aria-label="${t('navAdmin')}">
      <div class="role">${t('signedInAs')}<br><b style="color:var(--text)">${esc(u.name)}</b> <span class="badge badge-${u.role}">${t('role_' + u.role)}</span></div>
      ${allowed.map(([k, ic]) => `<a href="#/admin/${k}" class="${k === tab ? 'on' : ''}">${icon(ic)} ${t('adm_' + k)}</a>`).join('')}
    </nav>
    <section id="adm"></section>
  </div></div>`;

  const box = $('#adm');
  if (!current) {
    box.innerHTML = `<div class="card access-denied">${icon('shield-lock')}<h2>${t('accessDenied')}</h2><p class="muted">${t('onlyAdmin')}</p></div>`;
    return;
  }
  ({ dashboard, cars, bookings, users, branches, routes, reviews })[tab](box, u);
}

// ---------- Универсальная форма в модалке ----------
function formModal({ title, fields, values = {}, onSubmit, wide = true }) {
  const fieldHtml = (f) => {
    const v = values[f.name] ?? f.default ?? '';
    const id = 'fm-' + f.name;
    const err = `<div class="field-error" data-err="${f.name}"></div>`;
    const full = f.full ? 'style="grid-column:1/-1"' : '';
    if (f.type === 'select') return `<div class="field" ${full}><label for="${id}">${f.label}</label><select id="${id}" name="${f.name}">${f.options.map(([ov, ol]) => `<option value="${esc(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${esc(ol)}</option>`).join('')}</select>${err}</div>`;
    if (f.type === 'textarea') return `<div class="field" ${full}><label for="${id}">${f.label}</label><textarea id="${id}" name="${f.name}">${esc(v)}</textarea>${err}</div>`;
    if (f.type === 'checkbox') return `<div class="field" ${full}><label class="check"><input type="checkbox" id="${id}" name="${f.name}" ${v ? 'checked' : ''}> ${f.label}</label></div>`;
    if (f.type === 'checks') return `<div class="field" style="grid-column:1/-1"><label>${f.label}</label><div style="display:flex;flex-wrap:wrap;gap:10px">${f.options.map(([ov, ol]) => `<label class="check chip"><input type="checkbox" name="${f.name}" value="${ov}" ${(v || []).includes(ov) ? 'checked' : ''}> ${esc(ol)}</label>`).join('')}</div></div>`;
    if (f.type === 'image') return `<div class="field" style="grid-column:1/-1"><label>${f.label}</label>
      <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div class="mini-thumb" id="img-prev" style="width:140px">${v ? `<img src="${esc(v)}" alt="" style="width:140px;height:80px">` : `<span class="muted">${t('noImage')}</span>`}</div>
      <label class="btn btn-outline btn-sm" style="margin:0;color:inherit">${icon('upload')} ${t('upload')}<input type="file" id="img-input" accept="image/jpeg,image/png,image/webp" hidden></label>
      <button type="button" class="btn btn-ghost btn-sm" id="img-clear">${icon('x')} ${t('remove')}</button></div><small class="muted">${t('imageHint')}</small>${err}</div>`;
    return `<div class="field" ${full}><label for="${id}">${f.label}</label><input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${esc(v)}" ${f.min !== undefined ? `min="${f.min}"` : ''} ${f.max !== undefined ? `max="${f.max}"` : ''} ${f.step ? `step="${f.step}"` : ''}>${err}</div>`;
  };

  openModal(`<h2>${title}</h2><form id="fm" novalidate><div class="form-grid">${fields.map(fieldHtml).join('')}</div>
    <div class="modal-actions"><button type="button" class="btn btn-outline" data-close>${t('cancel')}</button><button class="btn btn-primary">${icon('device-floppy')} ${t('save')}</button></div></form>`, {
    wide,
    onMount(m, close) {
      let image = values.image || '';
      $('[data-close]', m).onclick = close;
      const imgInput = $('#img-input', m);
      if (imgInput) {
        imgInput.onchange = async (e) => {
          try {
            image = await readImage(e.target.files[0], { maxDim: 900 });
            $('#img-prev', m).innerHTML = `<img src="${image}" alt="" style="width:140px;height:80px">`;
          } catch (err) { toast(err.message, 'err'); }
        };
        $('#img-clear', m).onclick = () => { image = ''; $('#img-prev', m).innerHTML = `<span class="muted">${t('noImage')}</span>`; };
      }
      $('#fm', m).onsubmit = async (e) => {
        e.preventDefault();
        $$('[data-err]', m).forEach(x => x.textContent = '');
        const data = {};
        for (const f of fields) {
          if (f.type === 'image') { data[f.name] = image; continue; }
          if (f.type === 'checkbox') { data[f.name] = $(`[name="${f.name}"]`, m).checked; continue; }
          if (f.type === 'checks') { data[f.name] = $$(`[name="${f.name}"]:checked`, m).map(x => x.value); continue; }
          let val = $(`[name="${f.name}"]`, m).value.trim();
          if (f.type === 'number') val = val === '' ? '' : Number(val);
          data[f.name] = val;
        }
        let ok = true;
        for (const f of fields) {
          const v = data[f.name];
          let msg = '';
          if (f.required && (v === '' || v === undefined)) msg = t('errRequired');
          else if (f.type === 'number' && v !== '' && ((f.min !== undefined && v < f.min) || (f.max !== undefined && v > f.max))) msg = t('errRange', { min: f.min, max: f.max });
          else if (f.validate) msg = f.validate(v, data) || '';
          if (msg) { ok = false; const box = $(`[data-err="${f.name}"]`, m); if (box) box.textContent = msg; }
        }
        if (!ok) return;
        try {
          const res = await onSubmit(data);
          if (res !== false) close();
        } catch (err) { toast(err.message, 'err'); }
      };
    },
  });
}

const searchBox = (id) => `<input id="${id}" type="search" placeholder="${t('searchDots')}" aria-label="${t('navSearch')}">`;

// ---------- Дашборд ----------
function dashboard(box, u) {
  const bks = all('bookings');
  const paid = all('payments').filter(p => p.status === 'paid');
  const revenue = paid.reduce((s, p) => s + p.amount, 0);
  const active = bks.filter(b => b.status === 'active').length;
  const avgRating = all('reviews').length ? all('reviews').reduce((s, r) => s + r.rating, 0) / all('reviews').length : 0;
  const maxSt = Math.max(1, ...STATUSES.map(s => bks.filter(b => b.status === s).length));
  const top = all('cars').map(c => ({ c, n: bks.filter(b => b.carId === c.id).length, sum: bks.filter(b => b.carId === c.id && b.paymentStatus === 'paid').reduce((s, b) => s + b.total, 0) }))
    .sort((a, b) => b.sum - a.sum).slice(0, 5);
  const maxTop = Math.max(1, ...top.map(x => x.sum));
  const methods = ['kaspi', 'card', 'cash'].map(m => ({ m, sum: paid.filter(p => p.method === m).reduce((s, p) => s + p.amount, 0) }));
  const maxM = Math.max(1, ...methods.map(x => x.sum));
  const recent = [...bks].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);

  box.innerHTML = `<div class="admin-head"><h2 style="margin:0">${t('adm_dashboard')}</h2>
    ${isAdmin(u) ? `<button class="btn btn-outline btn-sm" id="reset-db">${icon('refresh')} ${t('resetDemo')}</button>` : ''}</div>
  <div class="kpis">
    ${[['cash', 'revenue', money(revenue)], ['calendar-event', 'adm_bookings', bks.length], ['steering-wheel', 'activeRentals', active],
       ['car', 'adm_cars', all('cars').length], ['users', 'adm_users', all('users').length], ['star', 'avgRating', avgRating.toFixed(1)]]
      .map(([ic, k, v]) => `<div class="card kpi"><div class="ico">${icon(ic)}</div><div><small>${t(k)}</small><b>${v}</b></div></div>`).join('')}
  </div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:20px;margin-bottom:20px">
    <div class="card card-pad"><h3>${t('bookingsByStatus')}</h3><div class="bars">
      ${STATUSES.map(s => { const n = bks.filter(b => b.status === s).length; return `<div class="bar"><span>${t('st_' + s)}</span><div class="track"><div class="fill" style="width:${(n / maxSt) * 100}%"></div></div><b>${n}</b></div>`; }).join('')}
    </div></div>
    <div class="card card-pad"><h3>${t('revenueByMethod')}</h3><div class="bars">
      ${methods.map(x => `<div class="bar"><span>${t('pm_' + x.m)}</span><div class="track"><div class="fill" style="width:${(x.sum / maxM) * 100}%;background:var(--graphite)"></div></div><b style="font-size:12px">${Math.round(x.sum / 1000)}k</b></div>`).join('')}
    </div></div>
    <div class="card card-pad"><h3>${t('topCars')}</h3><div class="bars">
      ${top.map(x => `<div class="bar"><span>${esc(x.c.model)}</span><div class="track"><div class="fill" style="width:${(x.sum / maxTop) * 100}%"></div></div><b style="font-size:12px">${x.n}</b></div>`).join('')}
    </div></div>
  </div>
  <div class="card card-pad"><h3>${t('recentBookings')}</h3><div class="table-wrap"><table>
    <thead><tr><th>ID</th><th>${t('client')}</th><th>${t('car')}</th><th>${t('period')}</th><th>${t('total')}</th><th>${t('status')}</th></tr></thead>
    <tbody>${recent.map(b => { const c = get('cars', b.carId), cl = get('users', b.userId); return `<tr><td>#${esc(b.id.toUpperCase())}</td><td>${esc(cl ? cl.name : '—')}</td><td>${esc(c ? c.brand + ' ' + c.model : '—')}</td><td>${fmtDate(b.from)} → ${fmtDate(b.to)}</td><td>${money(b.total)}</td><td><span class="badge badge-${b.status}">${t('st_' + b.status)}</span></td></tr>`; }).join('')}</tbody>
  </table></div></div>`;

  const rb = $('#reset-db', box);
  if (rb) rb.onclick = async () => {
    if (!await confirmDialog(t('resetConfirm'))) return;
    await resetDB();
    localStorage.setItem('zarulem_session', 'u1');
    toast(t('resetDone'), 'info');
    renderHeader(); dashboard(box, u);
  };
}

// ---------- Автомобили (CRUD) ----------
function carFields() {
  return [
    { name: 'brand', label: t('brand'), required: true },
    { name: 'model', label: t('model'), required: true },
    { name: 'year', label: t('year'), type: 'number', required: true, min: 1970, max: new Date().getFullYear() + 1 },
    { name: 'price', label: t('pricePerDay'), type: 'number', required: true, min: 1000, max: 1000000, step: 500 },
    { name: 'category', label: t('carClass'), type: 'select', options: CATEGORIES.map(c => [c, t('cat_' + c)]) },
    { name: 'body', label: t('bodyType'), type: 'select', options: BODY_TYPES.map(b => [b, t('body_' + b)]) },
    { name: 'transmission', label: t('transmission'), type: 'select', options: [['auto', t('tr_auto')], ['manual', t('tr_manual')]] },
    { name: 'fuel', label: t('fuel'), type: 'select', options: ['petrol', 'hybrid', 'diesel', 'electric'].map(f => [f, t('fuel_' + f)]) },
    { name: 'seats', label: t('seats'), type: 'number', required: true, min: 2, max: 9, default: 5 },
    { name: 'color', label: t('color'), type: 'color', default: '#B8BCC2' },
    { name: 'branchId', label: t('branch'), type: 'select', options: all('branches').map(b => [b.id, b.name]) },
    { name: 'available', label: t('availableForRent'), type: 'checkbox', default: true },
    { name: 'features', label: t('equipment'), type: 'checks', options: FEATURES.map(f => [f, t('feat_' + f)]) },
    { name: 'image', label: t('photo'), type: 'image' },
    { name: 'desc_ru', label: t('description') + ' (RU)', type: 'textarea', full: true, required: true },
    { name: 'desc_kk', label: t('description') + ' (KZ)', type: 'textarea', full: true },
    { name: 'desc_en', label: t('description') + ' (EN)', type: 'textarea', full: true },
  ];
}

function cars(box, u) {
  box.innerHTML = `<div class="admin-head"><h2 style="margin:0">${t('adm_cars')} <span class="muted" style="font-size:16px" id="cars-count">(${all('cars').length})</span></h2>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${searchBox('cq')}<button class="btn btn-primary" id="add-car">${icon('plus')} ${t('addCar')}</button></div></div>
    <div class="card table-wrap"><table><thead><tr><th></th><th>${t('car')}</th><th>${t('carClass')}</th><th>${t('pricePerDay')}</th><th>${t('branch')}</th><th>${t('rating')}</th><th>${t('status')}</th><th></th></tr></thead><tbody id="ct"></tbody></table></div>
    ${!isAdmin(u) ? `<p class="muted" style="font-size:13px;margin-top:10px">${icon('info-circle')} ${t('managerNoDelete')}</p>` : ''}`;

  const draw = () => {
    const q = $('#cq').value.trim().toLowerCase();
    const list = all('cars').filter(c => !q || `${c.brand} ${c.model} ${c.year}`.toLowerCase().includes(q));
    $('#cars-count').textContent = `(${all('cars').length})`;
    $('#ct').innerHTML = list.map(c => {
      const r = carRating(c.id), b = get('branches', c.branchId);
      return `<tr><td class="mini-thumb">${carMedia(c)}</td><td><b>${esc(c.brand)} ${esc(c.model)}</b><br><small class="muted">${c.year} · ${t('tr_' + c.transmission)}</small></td>
        <td>${t('cat_' + c.category)}</td><td>${money(c.price)}</td><td>${esc(b ? b.name : '—')}</td><td>${r.count ? '★ ' + r.avg.toFixed(1) : '—'}</td>
        <td><label class="check"><input type="checkbox" data-av="${c.id}" ${c.available ? 'checked' : ''}> ${c.available ? t('active') : t('hidden')}</label></td>
        <td><div class="actions"><a class="btn btn-ghost btn-sm" href="#/car/${c.id}" title="${t('view')}">${icon('eye')}</a>
          <button class="btn btn-outline btn-sm" data-edit="${c.id}" title="${t('edit')}">${icon('edit')}</button>
          ${isAdmin(u) ? `<button class="btn btn-danger btn-sm" data-del="${c.id}" title="${t('delete')}">${icon('trash')}</button>` : ''}</div></td></tr>`;
    }).join('') || `<tr><td colspan="8" class="empty">${t('nothingFound')}</td></tr>`;

    $$('[data-av]', box).forEach(x => x.onchange = () => { update('cars', x.dataset.av, { available: x.checked }); toast(t('saved')); draw(); });
    $$('[data-edit]', box).forEach(x => x.onclick = () => editCar(get('cars', x.dataset.edit)));
    $$('[data-del]', box).forEach(x => x.onclick = async () => {
      const c = get('cars', x.dataset.del);
      const activeB = where('bookings', b => b.carId === c.id && ['pending', 'confirmed', 'active'].includes(b.status)).length;
      if (activeB) return toast(t('carHasBookings', { n: activeB }), 'err');
      if (!await confirmDialog(t('deleteConfirm', { name: c.brand + ' ' + c.model }))) return;
      remove('cars', c.id);
      removeWhere('favorites', f => f.carId === c.id);
      toast(t('deleted'), 'info'); draw();
    });
  };

  const editCar = (car) => formModal({
    title: car ? t('editCar') : t('addCar'),
    fields: carFields(),
    values: car ? { ...car, desc_ru: car.desc.ru, desc_kk: car.desc.kk, desc_en: car.desc.en } : { available: true, features: ['ac'] },
    onSubmit(d) {
      const row = {
        brand: d.brand, model: d.model, year: d.year, price: d.price, category: d.category, body: d.body, transmission: d.transmission,
        fuel: d.fuel, seats: d.seats, color: d.color, branchId: d.branchId, available: d.available, features: d.features, image: d.image,
        desc: { ru: d.desc_ru, kk: d.desc_kk || d.desc_ru, en: d.desc_en || d.desc_ru },
      };
      if (car) update('cars', car.id, row); else insert('cars', row);
      toast(car ? t('saved') : t('created'));
      draw();
    },
  });

  $('#cq').oninput = draw;
  $('#add-car').onclick = () => editCar(null);
  draw();
}

// ---------- Бронирования ----------
function bookings(box, u) {
  box.innerHTML = `<div class="admin-head"><h2 style="margin:0">${t('adm_bookings')}</h2>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${searchBox('bq')}
      <select id="bs" style="width:auto"><option value="">${t('allStatuses')}</option>${STATUSES.map(s => `<option value="${s}">${t('st_' + s)}</option>`).join('')}</select></div></div>
    <div class="card table-wrap"><table><thead><tr><th>ID</th><th>${t('client')}</th><th>${t('car')}</th><th>${t('period')}</th><th>${t('total')}</th><th>${t('payment')}</th><th>${t('status')}</th><th></th></tr></thead><tbody id="bt"></tbody></table></div>`;

  const draw = () => {
    const q = $('#bq').value.trim().toLowerCase(), st = $('#bs').value;
    const list = [...all('bookings')].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).filter(b => {
      const c = get('cars', b.carId), cl = get('users', b.userId);
      return (!st || b.status === st) && (!q || `${b.id} ${c ? c.brand + ' ' + c.model : ''} ${cl ? cl.name + ' ' + cl.email : ''}`.toLowerCase().includes(q));
    });
    $('#bt').innerHTML = list.map(b => {
      const c = get('cars', b.carId), cl = get('users', b.userId);
      return `<tr><td>#${esc(b.id.toUpperCase())}</td><td>${esc(cl ? cl.name : '—')}<br><small class="muted">${esc(cl ? cl.phone : '')}</small></td>
        <td>${esc(c ? c.brand + ' ' + c.model : '—')}</td><td style="white-space:nowrap">${fmtDate(b.from)}<br>${fmtDate(b.to)}</td><td>${money(b.total)}</td>
        <td><span class="badge badge-${b.paymentStatus}">${t('pay_' + b.paymentStatus)}</span><br><small class="muted">${t('pm_' + b.paymentMethod)}</small></td>
        <td><select data-st="${b.id}" aria-label="${t('status')}">${STATUSES.map(s => `<option value="${s}" ${b.status === s ? 'selected' : ''}>${t('st_' + s)}</option>`).join('')}</select></td>
        <td><div class="actions"><button class="btn btn-outline btn-sm" data-rc="${b.id}" title="${t('receipt')}">${icon('receipt')}</button>
          ${b.paymentStatus === 'unpaid' && b.status !== 'cancelled' ? `<button class="btn btn-outline btn-sm" data-paid="${b.id}" title="${t('markPaid')}">${icon('cash')}</button>` : ''}
          ${isAdmin(u) ? `<button class="btn btn-danger btn-sm" data-del="${b.id}" title="${t('delete')}">${icon('trash')}</button>` : ''}</div></td></tr>`;
    }).join('') || `<tr><td colspan="8" class="empty">${t('nothingFound')}</td></tr>`;

    $$('[data-st]', box).forEach(s => s.onchange = () => {
      const b = get('bookings', s.dataset.st);
      update('bookings', b.id, { status: s.value });
      const c = get('cars', b.carId);
      notify(b.userId, 'n_status', { car: c ? c.brand + ' ' + c.model : '', status: s.value });
      toast(t('statusChanged')); renderHeader(); draw();
    });
    $$('[data-rc]', box).forEach(x => x.onclick = () => receiptModal(get('bookings', x.dataset.rc)));
    $$('[data-paid]', box).forEach(x => x.onclick = () => {
      const b = get('bookings', x.dataset.paid);
      update('bookings', b.id, { paymentStatus: 'paid', status: b.status === 'pending' ? 'confirmed' : b.status });
      insert('payments', { bookingId: b.id, userId: b.userId, amount: b.total, method: b.paymentMethod, status: 'paid' });
      toast(t('saved')); draw();
    });
    $$('[data-del]', box).forEach(x => x.onclick = async () => {
      if (!await confirmDialog(t('deleteBookingConfirm'))) return;
      removeWhere('payments', p => p.bookingId === x.dataset.del);
      remove('bookings', x.dataset.del);
      toast(t('deleted'), 'info'); draw();
    });
  };
  $('#bq').oninput = draw; $('#bs').onchange = draw;
  draw();
}

// ---------- Пользователи (только админ) ----------
function users(box, me) {
  box.innerHTML = `<div class="admin-head"><h2 style="margin:0">${t('adm_users')}</h2>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${searchBox('uq')}<button class="btn btn-primary" id="add-user">${icon('user-plus')} ${t('addUser')}</button></div></div>
    <div class="card table-wrap"><table><thead><tr><th></th><th>${t('fullName')}</th><th>Email</th><th>${t('phone')}</th><th>${t('adm_bookings')}</th><th>${t('role')}</th><th>${t('status')}</th><th></th></tr></thead><tbody id="ut"></tbody></table></div>`;

  const draw = () => {
    const q = $('#uq').value.trim().toLowerCase();
    const list = all('users').filter(x => !q || `${x.name} ${x.email} ${x.phone}`.toLowerCase().includes(q));
    $('#ut').innerHTML = list.map(x => `<tr><td>${avatarHtml(x)}</td><td><b>${esc(x.name)}</b>${x.id === me.id ? ` <small class="muted">(${t('you')})</small>` : ''}<br><small class="muted">${fmtDate(x.createdAt)}</small></td>
      <td>${esc(x.email)}</td><td>${esc(x.phone)}</td><td>${where('bookings', b => b.userId === x.id).length}</td>
      <td><select data-role="${x.id}" ${x.id === me.id ? 'disabled' : ''} aria-label="${t('role')}">${['user', 'manager', 'admin'].map(r => `<option value="${r}" ${x.role === r ? 'selected' : ''}>${t('role_' + r)}</option>`).join('')}</select></td>
      <td>${x.id === me.id ? `<span class="badge badge-completed">${t('active')}</span>` : `<label class="check"><input type="checkbox" data-block="${x.id}" ${x.blocked ? '' : 'checked'}> ${x.blocked ? t('blocked') : t('active')}</label>`}</td>
      <td><div class="actions">${x.id !== me.id ? `<button class="btn btn-danger btn-sm" data-del="${x.id}" title="${t('delete')}">${icon('trash')}</button>` : ''}</div></td></tr>`).join('');

    $$('[data-role]', box).forEach(s => s.onchange = () => { update('users', s.dataset.role, { role: s.value }); notify(s.dataset.role, 'n_role', { role: t('role_' + s.value) }); toast(t('roleChanged')); draw(); });
    $$('[data-block]', box).forEach(c => c.onchange = () => { update('users', c.dataset.block, { blocked: !c.checked }); toast(c.checked ? t('unblockedMsg') : t('blockedMsg'), 'info'); draw(); });
    $$('[data-del]', box).forEach(b => b.onclick = async () => {
      const x = get('users', b.dataset.del);
      if (!await confirmDialog(t('deleteConfirm', { name: x.name }))) return;
      ['bookings', 'reviews', 'favorites', 'notifications', 'payments'].forEach(tb => removeWhere(tb, r => r.userId === x.id));
      remove('users', x.id);
      toast(t('deleted'), 'info'); draw();
    });
  };

  $('#uq').oninput = draw;
  $('#add-user').onclick = () => formModal({
    title: t('addUser'), wide: false,
    fields: [
      { name: 'name', label: t('fullName'), required: true, full: true },
      { name: 'email', label: 'Email', required: true, full: true, validate: (v) => !EMAIL_RE.test(v) ? t('errEmail') : all('users').some(x => x.email === v.toLowerCase()) ? t('errEmailTaken') : '' },
      { name: 'phone', label: t('phone'), required: true, full: true },
      { name: 'password', label: t('password'), type: 'password', required: true, full: true, validate: (v) => v.length < 6 ? t('errPassword') : '' },
      { name: 'role', label: t('role'), type: 'select', full: true, options: ['user', 'manager', 'admin'].map(r => [r, t('role_' + r)]) },
    ],
    async onSubmit(d) {
      insert('users', { name: d.name, email: d.email.toLowerCase(), phone: d.phone, city: 'Алматы', bio: '', avatar: '', role: d.role, passHash: await hash(d.password) });
      toast(t('created')); draw();
    },
  });
  draw();
}

// ---------- Филиалы ----------
function branches(box, u) {
  box.innerHTML = `<div class="admin-head"><h2 style="margin:0">${t('adm_branches')}</h2><button class="btn btn-primary" id="add-br">${icon('plus')} ${t('addBranch')}</button></div>
    <div class="card table-wrap"><table><thead><tr><th>${t('name')}</th><th>${t('address')}</th><th>${t('hours')}</th><th>${t('phone')}</th><th>${t('adm_cars')}</th><th></th></tr></thead><tbody id="brt"></tbody></table></div>`;
  const fields = [
    { name: 'name', label: t('name'), required: true, full: true },
    { name: 'address', label: t('address'), required: true, full: true },
    { name: 'hours', label: t('hours'), required: true, default: '09:00–21:00' },
    { name: 'phone', label: t('phone'), required: true },
  ];
  const edit = (b) => formModal({ title: b ? t('edit') : t('addBranch'), fields, values: b || {}, wide: false,
    onSubmit(d) { b ? update('branches', b.id, d) : insert('branches', d); toast(b ? t('saved') : t('created')); draw(); } });
  const draw = () => {
    $('#brt').innerHTML = all('branches').map(b => `<tr><td><b>${esc(b.name)}</b></td><td>${esc(b.address)}</td><td>${esc(b.hours)}</td><td>${esc(b.phone)}</td>
      <td>${where('cars', c => c.branchId === b.id).length}</td><td><div class="actions"><button class="btn btn-outline btn-sm" data-edit="${b.id}">${icon('edit')}</button>
      ${isAdmin(u) ? `<button class="btn btn-danger btn-sm" data-del="${b.id}">${icon('trash')}</button>` : ''}</div></td></tr>`).join('');
    $$('[data-edit]', box).forEach(x => x.onclick = () => edit(get('branches', x.dataset.edit)));
    $$('[data-del]', box).forEach(x => x.onclick = async () => {
      const b = get('branches', x.dataset.del);
      const n = where('cars', c => c.branchId === b.id).length;
      if (n) return toast(t('branchHasCars', { n }), 'err');
      if (!await confirmDialog(t('deleteConfirm', { name: b.name }))) return;
      remove('branches', b.id); toast(t('deleted'), 'info'); draw();
    });
  };
  $('#add-br').onclick = () => edit(null);
  draw();
}

// ---------- Маршруты ----------
function routes(box, u) {
  box.innerHTML = `<div class="admin-head"><h2 style="margin:0">${t('adm_routes')}</h2><button class="btn btn-primary" id="add-rt">${icon('plus')} ${t('addRoute')}</button></div>
    <div class="card table-wrap"><table><thead><tr><th>${t('name')}</th><th>${t('distance')}</th><th>${t('difficulty')}</th><th>${t('bodyType')}</th><th></th></tr></thead><tbody id="rtt"></tbody></table></div>`;
  const fields = [
    ...LANGS3.map(l => ({ name: 'name_' + l, label: `${t('name')} (${l === 'kk' ? 'KZ' : l.toUpperCase()})`, required: l === 'ru' })),
    { name: 'distance', label: t('distance') + ', ' + t('km'), type: 'number', required: true, min: 1, max: 2000 },
    { name: 'hours', label: t('timeHours'), type: 'number', required: true, min: 0.5, max: 48, step: 0.5 },
    { name: 'difficulty', label: t('difficulty'), type: 'select', options: ['easy', 'medium', 'hard'].map(d => [d, t('diff_' + d)]) },
    { name: 'body', label: t('recommendedBody'), type: 'select', options: BODY_TYPES.map(b => [b, t('body_' + b)]) },
    ...LANGS3.map(l => ({ name: 'desc_' + l, label: `${t('description')} (${l === 'kk' ? 'KZ' : l.toUpperCase()})`, type: 'textarea', full: true, required: l === 'ru' })),
  ];
  const edit = (r) => formModal({
    title: r ? t('edit') : t('addRoute'), fields,
    values: r ? { ...r, ...Object.fromEntries(LANGS3.flatMap(l => [['name_' + l, r.name[l]], ['desc_' + l, r.desc[l]]])) } : {},
    onSubmit(d) {
      const row = { distance: d.distance, hours: d.hours, difficulty: d.difficulty, body: d.body,
        name: Object.fromEntries(LANGS3.map(l => [l, d['name_' + l] || d.name_ru])), desc: Object.fromEntries(LANGS3.map(l => [l, d['desc_' + l] || d.desc_ru])) };
      r ? update('routes', r.id, row) : insert('routes', row);
      toast(r ? t('saved') : t('created')); draw();
    },
  });
  const draw = () => {
    $('#rtt').innerHTML = all('routes').map(r => `<tr><td><b>${esc(tr(r.name))}</b></td><td>${r.distance} ${t('km')}</td><td>${t('diff_' + r.difficulty)}</td><td>${t('body_' + r.body)}</td>
      <td><div class="actions"><button class="btn btn-outline btn-sm" data-edit="${r.id}">${icon('edit')}</button>
      ${isAdmin(u) ? `<button class="btn btn-danger btn-sm" data-del="${r.id}">${icon('trash')}</button>` : ''}</div></td></tr>`).join('');
    $$('[data-edit]', box).forEach(x => x.onclick = () => edit(get('routes', x.dataset.edit)));
    $$('[data-del]', box).forEach(x => x.onclick = async () => {
      const r = get('routes', x.dataset.del);
      if (!await confirmDialog(t('deleteConfirm', { name: tr(r.name) }))) return;
      remove('routes', r.id); toast(t('deleted'), 'info'); draw();
    });
  };
  $('#add-rt').onclick = () => edit(null);
  draw();
}

// ---------- Отзывы (модерация) ----------
function reviews(box) {
  box.innerHTML = `<div class="admin-head"><h2 style="margin:0">${t('adm_reviews')}</h2>${searchBox('rq')}</div>
    <div class="card table-wrap"><table><thead><tr><th>${t('client')}</th><th>${t('car')}</th><th>${t('rating')}</th><th>${t('text')}</th><th>${t('date')}</th><th></th></tr></thead><tbody id="rvt"></tbody></table></div>`;
  const draw = () => {
    const q = $('#rq').value.trim().toLowerCase();
    const list = [...all('reviews')].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).filter(r => !q || r.text.toLowerCase().includes(q));
    $('#rvt').innerHTML = list.map(r => { const ru = get('users', r.userId), c = get('cars', r.carId); return `<tr><td>${esc(ru ? ru.name : '—')}</td><td>${esc(c ? c.brand + ' ' + c.model : '—')}</td>
      <td class="rating">${'★'.repeat(r.rating)}</td><td style="max-width:320px">${esc(r.text)}</td><td>${fmtDate(r.createdAt)}</td>
      <td><div class="actions"><button class="btn btn-danger btn-sm" data-del="${r.id}">${icon('trash')}</button></div></td></tr>`; }).join('') || `<tr><td colspan="6" class="empty">${t('nothingFound')}</td></tr>`;
    $$('[data-del]', box).forEach(x => x.onclick = async () => {
      if (!await confirmDialog(t('deleteReviewConfirm'))) return;
      remove('reviews', x.dataset.del); toast(t('deleted'), 'info'); draw();
    });
  };
  $('#rq').oninput = draw;
  draw();
}
