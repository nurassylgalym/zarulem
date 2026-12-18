import { all, get, where, insert, update, isCarFree, calcPrice, notify, notifyStaff } from './db.js';
import { t } from './i18n.js';
import { $, $$, esc, icon, money, today, fmtDate, fmtDateTime, toast, openModal, confirmDialog, readImage, avatarHtml, carMedia } from './ui.js';
import { currentUser, login, register, changePassword, EMAIL_RE } from './auth.js';
import { go, renderHeader } from './app.js';
import { carCard, bindFavs } from './pages.js';

const requireAuth = (el) => {
  const u = currentUser();
  if (!u) {
    sessionStorage.setItem('zr_return', location.hash);
    el.innerHTML = `<div class="container access-denied">${icon('lock')}<h2>${t('needLogin')}</h2><p class="muted">${t('needLoginText')}</p>
      <a href="#/login" class="btn btn-primary">${t('login')}</a></div>`;
  }
  return u;
};

const afterAuth = () => {
  const back = sessionStorage.getItem('zr_return');
  sessionStorage.removeItem('zr_return');
  if (back && !/login|register/.test(back)) location.hash = back; else go('profile');
};

const setErr = (form, name, msg) => { const e = $(`[data-err="${name}"]`, form); if (e) e.textContent = msg || ''; };

// ---------- Вход ----------
export function loginPage(el) {
  if (currentUser()) return go('profile');
  el.innerHTML = `<div class="container"><div class="auth-wrap"><div class="card">
    <h2>${t('loginTitle')}</h2><p class="muted">${t('loginLead')}</p>
    <form id="login-form" novalidate>
      <div class="field"><label for="l-email">Email</label><input id="l-email" type="email" autocomplete="username" placeholder="name@mail.kz"><div class="field-error" data-err="email"></div></div>
      <div class="field"><label for="l-pass">${t('password')}</label><input id="l-pass" type="password" autocomplete="current-password"><div class="field-error" data-err="pass"></div></div>
      <div class="field-error" data-err="form" style="margin-bottom:10px"></div>
      <button class="btn btn-primary btn-block">${icon('login')} ${t('login')}</button>
    </form>
    <p style="text-align:center;margin:16px 0 0" class="muted">${t('noAccount')} <a href="#/register" class="red">${t('register')}</a></p>
    <div class="demo-box"><b>${t('demoAccounts')}</b><br>
      <button class="btn btn-outline btn-sm" data-demo="admin@zarulem.kz">${t('role_admin')}</button>
      <button class="btn btn-outline btn-sm" data-demo="manager@zarulem.kz">${t('role_manager')}</button>
      <button class="btn btn-outline btn-sm" data-demo="aigerim@mail.kz">${t('role_user')}</button>
      <div class="muted" style="margin-top:6px">${t('demoHint')}</div></div>
  </div></div></div>`;

  const form = $('#login-form');
  const demoPw = { 'admin@zarulem.kz': 'admin123', 'manager@zarulem.kz': 'manager123', 'aigerim@mail.kz': 'user123' };
  $$('[data-demo]', el).forEach(b => b.onclick = () => { $('#l-email').value = b.dataset.demo; $('#l-pass').value = demoPw[b.dataset.demo]; });
  form.onsubmit = async (e) => {
    e.preventDefault();
    ['email', 'pass', 'form'].forEach(n => setErr(form, n));
    const email = $('#l-email').value.trim(), pass = $('#l-pass').value;
    let ok = true;
    if (!EMAIL_RE.test(email)) { setErr(form, 'email', t('errEmail')); ok = false; }
    if (!pass) { setErr(form, 'pass', t('errRequired')); ok = false; }
    if (!ok) return;
    try {
      const u = await login(email, pass);
      toast(t('welcomeBack', { name: u.name.split(' ')[0] }));
      afterAuth();
    } catch (err) { setErr(form, 'form', err.message); }
  };
}

// ---------- Регистрация ----------
export function registerPage(el) {
  if (currentUser()) return go('profile');
  el.innerHTML = `<div class="container"><div class="auth-wrap"><div class="card">
    <h2>${t('registerTitle')}</h2><p class="muted">${t('registerLead')}</p>
    <form id="reg-form" novalidate>
      <div class="field"><label for="r-name">${t('fullName')}</label><input id="r-name" autocomplete="name" placeholder="Айгерим Садыкова"><div class="field-error" data-err="name"></div></div>
      <div class="field"><label for="r-email">Email</label><input id="r-email" type="email" autocomplete="email" placeholder="name@mail.kz"><div class="field-error" data-err="email"></div></div>
      <div class="field"><label for="r-phone">${t('phone')}</label><input id="r-phone" type="tel" autocomplete="tel" placeholder="+7 777 123 45 67"><div class="field-error" data-err="phone"></div></div>
      <div class="field"><label for="r-pass">${t('password')}</label><input id="r-pass" type="password" autocomplete="new-password"><div class="field-error" data-err="pass"></div></div>
      <div class="field"><label for="r-pass2">${t('passwordRepeat')}</label><input id="r-pass2" type="password" autocomplete="new-password"><div class="field-error" data-err="pass2"></div></div>
      <div class="field"><label class="check"><input type="checkbox" id="r-agree"> ${t('agreeTerms')}</label><div class="field-error" data-err="agree"></div></div>
      <div class="field-error" data-err="form" style="margin-bottom:10px"></div>
      <button class="btn btn-primary btn-block">${icon('user-plus')} ${t('register')}</button>
    </form>
    <p style="text-align:center;margin:16px 0 0" class="muted">${t('haveAccount')} <a href="#/login" class="red">${t('login')}</a></p>
  </div></div></div>`;

  const form = $('#reg-form');
  form.onsubmit = async (e) => {
    e.preventDefault();
    ['name', 'email', 'phone', 'pass', 'pass2', 'agree', 'form'].forEach(n => setErr(form, n));
    const v = { name: $('#r-name').value.trim(), email: $('#r-email').value.trim(), phone: $('#r-phone').value.trim(), password: $('#r-pass').value };
    let ok = true;
    if (v.name.length < 2) { setErr(form, 'name', t('errName')); ok = false; }
    if (!EMAIL_RE.test(v.email)) { setErr(form, 'email', t('errEmail')); ok = false; }
    if (!/^\+?[\d\s()-]{10,18}$/.test(v.phone)) { setErr(form, 'phone', t('errPhone')); ok = false; }
    if (v.password.length < 6) { setErr(form, 'pass', t('errPassword')); ok = false; }
    if ($('#r-pass2').value !== v.password) { setErr(form, 'pass2', t('errPasswordMatch')); ok = false; }
    if (!$('#r-agree').checked) { setErr(form, 'agree', t('errAgree')); ok = false; }
    if (!ok) return;
    try {
      await register(v);
      toast(t('registered'));
      afterAuth();
    } catch (err) { setErr(form, 'form', err.message); }
  };
}

// ---------- Профиль ----------
export function profilePage(el) {
  const u = requireAuth(el);
  if (!u) return;
  const myB = where('bookings', b => b.userId === u.id);
  const spent = where('payments', p => p.userId === u.id && p.status === 'paid').reduce((s, p) => s + p.amount, 0);
  const favCount = where('favorites', f => f.userId === u.id).length;

  el.innerHTML = `<div class="container section" style="max-width:980px">
    <div class="card card-pad profile-top">
      <div id="avatar-box">${avatarHtml(u, 'lg')}</div>
      <div style="flex:1;min-width:200px">
        <h2 style="margin-bottom:4px">${esc(u.name)}</h2>
        <div class="muted">${esc(u.email)} · <span class="badge badge-${u.role}">${t('role_' + u.role)}</span></div>
        <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
          <label class="btn btn-dark btn-sm" style="margin:0;color:inherit">${icon('upload')} ${t('uploadAvatar')}<input type="file" id="avatar-input" accept="image/jpeg,image/png,image/webp" hidden></label>
          ${u.avatar ? `<button class="btn btn-danger btn-sm" id="avatar-remove">${icon('trash')} ${t('removeAvatar')}</button>` : ''}
        </div>
        <small class="muted">${t('avatarHint')}</small>
      </div>
      <div class="kpis" style="margin:0;flex:1;min-width:280px;grid-template-columns:repeat(3,1fr)">
        <div class="spec"><small>${t('myBookings')}</small><b>${myB.length}</b></div>
        <div class="spec"><small>${t('spent')}</small><b>${money(spent)}</b></div>
        <div class="spec"><small>${t('favorites')}</small><b>${favCount}</b></div>
      </div>
    </div>

    <div class="tabs" style="margin-top:24px">
      <a href="#/profile" class="on">${icon('user')} ${t('profile')}</a>
      <a href="#/bookings">${icon('calendar-event')} ${t('myBookings')}</a>
      <a href="#/favorites">${icon('heart')} ${t('favorites')}</a>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px">
      <form class="card card-pad" id="profile-form" novalidate>
        <h3>${t('personalData')}</h3>
        <div class="field"><label for="p-name">${t('fullName')}</label><input id="p-name" value="${esc(u.name)}"><div class="field-error" data-err="name"></div></div>
        <div class="field"><label for="p-phone">${t('phone')}</label><input id="p-phone" value="${esc(u.phone)}"><div class="field-error" data-err="phone"></div></div>
        <div class="field"><label for="p-city">${t('cityLabel')}</label><input id="p-city" value="${esc(u.city)}"></div>
        <div class="field"><label for="p-bio">${t('bio')}</label><textarea id="p-bio" maxlength="300">${esc(u.bio)}</textarea></div>
        <button class="btn btn-primary">${icon('device-floppy')} ${t('save')}</button>
      </form>
      <form class="card card-pad" id="pw-form" novalidate>
        <h3>${t('security')}</h3>
        <div class="field"><label for="pw-old">${t('oldPassword')}</label><input id="pw-old" type="password" autocomplete="current-password"><div class="field-error" data-err="old"></div></div>
        <div class="field"><label for="pw-new">${t('newPassword')}</label><input id="pw-new" type="password" autocomplete="new-password"><div class="field-error" data-err="new"></div></div>
        <button class="btn btn-dark">${icon('lock')} ${t('changePassword')}</button>
        <hr style="border:0;border-top:1px solid var(--border);margin:20px 0">
        <p class="muted" style="font-size:13px">${t('memberSince')}: ${fmtDate(u.createdAt)}</p>
      </form>
    </div>
  </div>`;

  $('#avatar-input').onchange = async (e) => {
    try {
      const data = await readImage(e.target.files[0], { maxDim: 256 });
      update('users', u.id, { avatar: data });
      toast(t('avatarSaved'));
      renderHeader(); profilePage(el);
    } catch (err) { toast(err.message, 'err'); }
  };
  const rm = $('#avatar-remove');
  if (rm) rm.onclick = () => { update('users', u.id, { avatar: '' }); toast(t('avatarRemoved'), 'info'); renderHeader(); profilePage(el); };

  const pf = $('#profile-form');
  pf.onsubmit = (e) => {
    e.preventDefault();
    setErr(pf, 'name'); setErr(pf, 'phone');
    const name = $('#p-name').value.trim(), phone = $('#p-phone').value.trim();
    let ok = true;
    if (name.length < 2) { setErr(pf, 'name', t('errName')); ok = false; }
    if (!/^\+?[\d\s()-]{10,18}$/.test(phone)) { setErr(pf, 'phone', t('errPhone')); ok = false; }
    if (!ok) return;
    update('users', u.id, { name, phone, city: $('#p-city').value.trim(), bio: $('#p-bio').value.trim() });
    toast(t('profileSaved'));
    renderHeader(); profilePage(el);
  };

  const pw = $('#pw-form');
  pw.onsubmit = async (e) => {
    e.preventDefault();
    setErr(pw, 'old'); setErr(pw, 'new');
    if ($('#pw-new').value.length < 6) return setErr(pw, 'new', t('errPassword'));
    try {
      await changePassword(u, $('#pw-old').value, $('#pw-new').value);
      toast(t('passwordChanged'));
      pw.reset();
    } catch (err) { setErr(pw, 'old', err.message); }
  };
}

// ---------- Бронирование + оплата ----------
export function startBooking(car, data) {
  const u = currentUser();
  const p = calcPrice(car, data.from, data.to, data.extras);
  const pick = get('branches', data.pickupBranchId), ret = get('branches', data.returnBranchId);
  openModal(`
    <h2>${t('confirmBooking')}</h2>
    <div style="display:flex;gap:14px;align-items:center;margin-bottom:12px">
      <div class="mini-thumb" style="width:110px">${carMedia(car)}</div>
      <div><b style="font-size:17px">${esc(car.brand)} ${esc(car.model)}</b><br>
      <span class="muted">${fmtDate(data.from)} → ${fmtDate(data.to)} · ${p.days} ${t('daysShort')}</span></div>
    </div>
    <div class="summary">
      <div><span>${t('pickupPlace')}</span><span>${esc(pick.name)}</span></div>
      <div><span>${t('returnPlace')}</span><span>${esc(ret.name)}</span></div>
      ${data.extras.length ? `<div><span>${t('extras')}</span><span>${data.extras.map(x => t('ex_' + x)).join(', ')}</span></div>` : ''}
      ${p.discount ? `<div class="red"><span>${t('discount7')}</span><span>−${money(p.discount)}</span></div>` : ''}
      <div class="total"><span>${t('total')}</span><span>${money(p.total)}</span></div>
    </div>
    <h3>${t('paymentMethod')}</h3>
    <div class="pay-methods">
      <label class="pay-method"><input type="radio" name="pay" value="kaspi" checked>${icon('qrcode')}<div><b>Kaspi QR</b><br><small class="muted">${t('payKaspi')}</small></div></label>
      <label class="pay-method"><input type="radio" name="pay" value="card">${icon('credit-card')}<div><b>${t('payCardTitle')}</b><br><small class="muted">${t('payCard')}</small></div></label>
      <label class="pay-method"><input type="radio" name="pay" value="cash">${icon('cash')}<div><b>${t('payCashTitle')}</b><br><small class="muted">${t('payCash')}</small></div></label>
    </div>
    <div class="modal-actions"><button class="btn btn-outline" data-cancel>${t('cancel')}</button>
      <button class="btn btn-primary" data-pay>${icon('lock')} ${t('confirmAndPay')} ${money(p.total)}</button></div>
    <p class="muted" style="font-size:12px;margin:10px 0 0;text-align:right">${t('demoPayment')}</p>`, {
    onMount(m, close) {
      $('[data-cancel]', m).onclick = close;
      $('[data-pay]', m).onclick = async () => {
        const method = $('input[name="pay"]:checked', m).value;
        if (!isCarFree(car.id, data.from, data.to)) { toast(t('carBusy'), 'err'); return close(); }
        const btn = $('[data-pay]', m);
        btn.disabled = true;
        btn.innerHTML = `<span class="spinner" style="width:18px;height:18px;border-width:2px"></span> ${t('processing')}`;
        await new Promise(r => setTimeout(r, method === 'cash' ? 300 : 1200));
        const paid = method !== 'cash';
        const booking = insert('bookings', {
          userId: u.id, carId: car.id, from: data.from, to: data.to, pickupBranchId: data.pickupBranchId, returnBranchId: data.returnBranchId,
          extras: data.extras, days: p.days, total: p.total, status: paid ? 'confirmed' : 'pending', paymentStatus: paid ? 'paid' : 'unpaid', paymentMethod: method,
        });
        if (paid) insert('payments', { bookingId: booking.id, userId: u.id, amount: p.total, method, status: 'paid' });
        const carName = car.brand + ' ' + car.model;
        notify(u.id, paid ? 'n_booked_paid' : 'n_booked', { car: carName, from: data.from, to: data.to });
        notifyStaff('n_admin_new', { car: carName, user: u.name });
        close();
        toast(paid ? t('bookedPaid') : t('booked'));
        go('bookings');
      };
    },
  });
}

function payExisting(booking, onDone) {
  openModal(`<h2>${t('payBooking')}</h2><p class="muted">${t('total')}: <b>${money(booking.total)}</b></p>
    <div class="pay-methods">
      <label class="pay-method"><input type="radio" name="pay" value="kaspi" checked>${icon('qrcode')}<div><b>Kaspi QR</b></div></label>
      <label class="pay-method"><input type="radio" name="pay" value="card">${icon('credit-card')}<div><b>${t('payCardTitle')}</b></div></label>
    </div>
    <div class="modal-actions"><button class="btn btn-primary" data-pay>${icon('lock')} ${t('pay')}</button></div>`, {
    onMount(m, close) {
      $('[data-pay]', m).onclick = async () => {
        const method = $('input[name="pay"]:checked', m).value;
        $('[data-pay]', m).disabled = true;
        await new Promise(r => setTimeout(r, 1000));
        update('bookings', booking.id, { paymentStatus: 'paid', paymentMethod: method, status: booking.status === 'pending' ? 'confirmed' : booking.status });
        insert('payments', { bookingId: booking.id, userId: booking.userId, amount: booking.total, method, status: 'paid' });
        const car = get('cars', booking.carId);
        notify(booking.userId, 'n_paid', { car: car ? car.brand + ' ' + car.model : '', amount: money(booking.total) });
        close(); toast(t('paidOk')); onDone();
      };
    },
  });
}

export function receiptModal(b) {
  const car = get('cars', b.carId), u = get('users', b.userId);
  const pick = get('branches', b.pickupBranchId), ret = get('branches', b.returnBranchId);
  openModal(`<h2>${t('receipt')} #${esc(b.id.toUpperCase())}</h2>
    <div class="summary">
      <div><span>${t('client')}</span><span>${esc(u ? u.name : '—')}</span></div>
      <div><span>${t('car')}</span><span>${esc(car ? car.brand + ' ' + car.model : '—')}</span></div>
      <div><span>${t('period')}</span><span>${fmtDate(b.from)} → ${fmtDate(b.to)} (${b.days} ${t('daysShort')})</span></div>
      <div><span>${t('pickupPlace')}</span><span>${esc(pick ? pick.name : '—')}</span></div>
      <div><span>${t('returnPlace')}</span><span>${esc(ret ? ret.name : '—')}</span></div>
      <div><span>${t('extras')}</span><span>${(b.extras || []).map(x => t('ex_' + x)).join(', ') || '—'}</span></div>
      <div><span>${t('status')}</span><span class="badge badge-${b.status}">${t('st_' + b.status)}</span></div>
      <div><span>${t('payment')}</span><span class="badge badge-${b.paymentStatus}">${t('pay_' + b.paymentStatus)} · ${t('pm_' + b.paymentMethod)}</span></div>
      <div class="total"><span>${t('total')}</span><span>${money(b.total)}</span></div>
    </div>
    <div class="modal-actions"><button class="btn btn-outline" onclick="window.print()">${icon('printer')} ${t('print')}</button></div>`);
}

// ---------- Мои бронирования ----------
export function bookingsPage(el) {
  const u = requireAuth(el);
  if (!u) return;
  let filter = 'all';
  const draw = () => {
    const now = today();
    let list = where('bookings', b => b.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (filter === 'upcoming') list = list.filter(b => ['pending', 'confirmed'].includes(b.status) && b.from >= now);
    if (filter === 'active') list = list.filter(b => b.status === 'active');
    if (filter === 'history') list = list.filter(b => ['completed', 'cancelled'].includes(b.status));
    $('#b-list').innerHTML = list.length ? list.map(b => {
      const car = get('cars', b.carId);
      const pick = get('branches', b.pickupBranchId);
      const canCancel = ['pending', 'confirmed'].includes(b.status);
      return `<div class="card booking-row">
        <div class="thumb">${car ? carMedia(car) : ''}</div>
        <div><b style="font-size:16px">${car ? esc(car.brand + ' ' + car.model) : t('carDeleted')}</b>
          <div class="muted" style="font-size:13.5px">${icon('calendar')} ${fmtDate(b.from)} → ${fmtDate(b.to)} · ${b.days} ${t('daysShort')} · ${icon('map-pin')} ${esc(pick ? pick.name : '—')}</div>
          <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap"><span class="badge badge-${b.status}">${t('st_' + b.status)}</span>
            <span class="badge badge-${b.paymentStatus}">${t('pay_' + b.paymentStatus)}</span></div></div>
        <div style="text-align:right"><div class="price">${money(b.total)}</div>
          <div style="display:flex;gap:6px;margin-top:8px;justify-content:flex-end;flex-wrap:wrap">
            <button class="btn btn-outline btn-sm" data-receipt="${b.id}">${icon('receipt')} ${t('receipt')}</button>
            ${b.paymentStatus === 'unpaid' && b.status !== 'cancelled' ? `<button class="btn btn-primary btn-sm" data-pay="${b.id}">${t('pay')}</button>` : ''}
            ${canCancel ? `<button class="btn btn-danger btn-sm" data-cancel="${b.id}">${t('cancelBooking')}</button>` : ''}
          </div></div>
      </div>`;
    }).join('') : `<div class="empty card">${icon('calendar-off')}<b>${t('noBookings')}</b><p>${t('noBookingsText')}</p><a href="#/catalog" class="btn btn-primary">${t('chooseCar')}</a></div>`;

    $$('[data-receipt]', el).forEach(btn => btn.onclick = () => receiptModal(get('bookings', btn.dataset.receipt)));
    $$('[data-pay]', el).forEach(btn => btn.onclick = () => payExisting(get('bookings', btn.dataset.pay), draw));
    $$('[data-cancel]', el).forEach(btn => btn.onclick = async () => {
      if (!await confirmDialog(t('cancelConfirm'))) return;
      const b = get('bookings', btn.dataset.cancel);
      const refunded = b.paymentStatus === 'paid';
      update('bookings', b.id, { status: 'cancelled', paymentStatus: refunded ? 'refunded' : b.paymentStatus });
      where('payments', p => p.bookingId === b.id).forEach(p => update('payments', p.id, { status: 'refunded' }));
      const car = get('cars', b.carId);
      notify(u.id, 'n_status', { car: car ? car.brand + ' ' + car.model : '', status: 'cancelled' });
      notifyStaff('n_admin_cancel', { car: car ? car.brand + ' ' + car.model : '', user: u.name });
      toast(refunded ? t('cancelledRefund') : t('cancelled'), 'info');
      renderHeader(); draw();
    });
  };

  el.innerHTML = `<div class="container section" style="max-width:980px">
    <h1 style="font-size:32px">${t('myBookings')}</h1>
    <div class="tabs" id="b-tabs">
      ${['all', 'upcoming', 'active', 'history'].map(f => `<button data-f="${f}" class="${f === 'all' ? 'on' : ''}">${t('bf_' + f)}</button>`).join('')}
    </div>
    <div id="b-list"></div></div>`;
  $$('#b-tabs button').forEach(b => b.onclick = () => { filter = b.dataset.f; $$('#b-tabs button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  draw();
}

// ---------- Избранное ----------
export function favoritesPage(el) {
  const u = requireAuth(el);
  if (!u) return;
  const draw = () => {
    const cars = where('favorites', f => f.userId === u.id).map(f => get('cars', f.carId)).filter(Boolean);
    el.innerHTML = `<div class="container section"><h1 style="font-size:32px">${icon('heart')} ${t('favorites')}</h1>
      ${cars.length ? `<div class="grid-cars">${cars.map(carCard).join('')}</div>`
        : `<div class="empty card">${icon('heart')}<b>${t('noFavorites')}</b><p>${t('noFavoritesText')}</p><a href="#/catalog" class="btn btn-primary">${t('navCatalog')}</a></div>`}</div>`;
    bindFavs(el, draw);
  };
  draw();
}
