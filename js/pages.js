import { all, get, where, insert, remove, isCarFree, carRating, calcPrice, EXTRAS } from './db.js';
import { t, getLang } from './i18n.js';
import { $, $$, esc, icon, money, fmtDate, today, addDays, tr, stars, highlight, carMedia, carSvg, mountainsSvg, routeArt, avatarHtml, toast } from './ui.js';
import { currentUser } from './auth.js';
import { go } from './app.js';
import { startBooking } from './account.js';

export const CATEGORIES = ['economy', 'comfort', 'business', 'crossover', 'suv', 'premium', 'sport'];
export const BODY_TYPES = ['sedan', 'hatch', 'coupe', 'crossover', 'suv'];
export const FEATURES = ['ac', 'bluetooth', 'camera', 'carplay', 'leather', 'cruise', 'heated', 'awd', 'navi', 'sunroof', 'sport'];
const FEATURE_ICONS = { ac: 'air-conditioning', bluetooth: 'bluetooth', camera: 'camera', carplay: 'device-mobile', leather: 'armchair', cruise: 'steering-wheel', heated: 'flame', awd: 'road', navi: 'map-2', sunroof: 'sun', sport: 'bolt' };

// ---------- Общие компоненты ----------
const isFav = (u, carId) => !!u && all('favorites').some(f => f.userId === u.id && f.carId === carId);

export function carCard(car) {
  const u = currentUser();
  const r = carRating(car.id);
  const branch = get('branches', car.branchId);
  return `<article class="card car-card">
    <a href="#/car/${car.id}" class="car-media">${carMedia(car)}
      <span class="tag badge badge-confirmed">${t('cat_' + car.category)}</span></a>
    <button class="fav ${isFav(u, car.id) ? 'on' : ''}" data-fav="${car.id}" aria-label="${t('toFavorites')}" style="position:absolute;top:10px;right:10px;z-index:2">${icon('heart')}</button>
    <div class="car-body">
      <div class="car-title"><h3><a href="#/car/${car.id}">${esc(car.brand)} ${esc(car.model)}</a></h3>${stars(r.avg, r.count)}</div>
      <div class="specs">
        <span>${icon('calendar')} ${esc(car.year)}</span>
        <span>${icon('manual-gearbox')} ${t('tr_' + car.transmission)}</span>
        <span>${icon('users')} ${esc(car.seats)}</span>
        <span>${icon('gas-station')} ${t('fuel_' + car.fuel)}</span>
      </div>
      <div class="specs"><span>${icon('map-pin')} ${esc(branch ? branch.name : '—')}</span></div>
      <div class="price-row">
        <div class="price">${money(car.price)} <small>/ ${t('perDay')}</small></div>
        <a href="#/car/${car.id}" class="btn btn-primary btn-sm">${t('book')}</a>
      </div>
    </div>
  </article>`;
}

export function bindFavs(root, onChange) {
  $$('[data-fav]', root).forEach(btn => {
    btn.closest('.car-card') && (btn.closest('.car-card').style.position = 'relative');
    btn.onclick = (e) => {
      e.preventDefault();
      const u = currentUser();
      if (!u) { toast(t('loginToFav'), 'info'); return go('login'); }
      const id = btn.dataset.fav;
      const f = all('favorites').find(x => x.userId === u.id && x.carId === id);
      if (f) { remove('favorites', f.id); btn.classList.remove('on'); toast(t('favRemoved'), 'info'); }
      else { insert('favorites', { userId: u.id, carId: id }); btn.classList.add('on'); toast(t('favAdded')); }
      onChange && onChange();
    };
  });
}

const branchOptions = (selected, withAll) => (withAll ? `<option value="">${t('allBranches')}</option>` : '') +
  all('branches').map(b => `<option value="${b.id}" ${b.id === selected ? 'selected' : ''}>${esc(b.name)}</option>`).join('');

// ---------- Главная ----------
export function home(el) {
  const cars = all('cars').filter(c => c.available);
  const popular = [...cars].sort((a, b) => {
    const ra = carRating(a.id), rb = carRating(b.id);
    return (rb.avg * rb.count + where('bookings', k => k.carId === b.id).length) - (ra.avg * ra.count + where('bookings', k => k.carId === a.id).length);
  }).slice(0, 6);
  const reviews = [...all('reviews')].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  const minPrice = Math.min(...cars.map(c => c.price));

  el.innerHTML = `
  <section class="hero">
    <div class="container hero-inner">
      <div>
        <div class="eyebrow">${t('heroEyebrow')}</div>
        <h1>${t('heroTitle1')} <span>${t('heroTitle2')}</span></h1>
        <p class="lead">${t('heroLead')}</p>
        <div class="hero-places">${t('heroPlaces').split('|').map(p => `<span>${icon('mountain')} ${esc(p)}</span>`).join('')}</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <a href="#/catalog" class="btn btn-primary">${icon('car')} ${t('chooseCar')}</a>
          <a href="#/routes" class="btn" style="background:rgba(255,255,255,.1);color:#fff">${icon('route')} ${t('navRoutes')}</a>
        </div>
      </div>
      <div class="hero-car">${carSvg('sedan', '#F2F2F2')}</div>
    </div>
    ${mountainsSvg()}
  </section>

  <div class="container">
    <form class="card quick-search" id="quick">
      <div class="field"><label for="q-branch">${t('pickupPlace')}</label><select id="q-branch">${branchOptions('', true)}</select></div>
      <div class="field"><label for="q-from">${t('dateFrom')}</label><input type="date" id="q-from" value="${today(1)}" min="${today()}"></div>
      <div class="field"><label for="q-to">${t('dateTo')}</label><input type="date" id="q-to" value="${today(4)}" min="${today(1)}"></div>
      <div class="field"><label for="q-cat">${t('carClass')}</label><select id="q-cat"><option value="">${t('anyClass')}</option>${CATEGORIES.map(c => `<option value="${c}">${t('cat_' + c)}</option>`).join('')}</select></div>
      <button class="btn btn-primary" type="submit">${icon('search')} ${t('findCar')}</button>
    </form>
  </div>

  <section class="section"><div class="container stats">
    <div class="card stat"><b>${all('cars').length}+</b><span>${t('statCars')}</span></div>
    <div class="card stat"><b>${all('branches').length}</b><span>${t('statBranches')}</span></div>
    <div class="card stat"><b>${money(minPrice).replace(' ₸', '')}</b><span>${t('statFrom')}</span></div>
    <div class="card stat"><b>24/7</b><span>${t('statSupport')}</span></div>
  </div></section>

  <section class="section" style="padding-top:0"><div class="container">
    <div class="section-head"><div><div class="eyebrow">${t('fleet')}</div><h2>${t('popularCars')}</h2></div>
      <a href="#/catalog" class="btn btn-outline">${t('allCars')} ${icon('arrow-right')}</a></div>
    <div class="grid-cars">${popular.map(carCard).join('')}</div>
  </div></section>

  <section class="section" style="background:var(--bg-2)"><div class="container">
    <div class="section-head"><div><div class="eyebrow">${t('explore')}</div><h2>${t('routesTitle')}</h2><p class="muted">${t('routesLead')}</p></div>
      <a href="#/routes" class="btn btn-outline">${t('allRoutes')} ${icon('arrow-right')}</a></div>
    <div class="grid-3">${all('routes').slice(0, 3).map(routeCard).join('')}</div>
  </div></section>

  <section class="section"><div class="container">
    <div class="section-head"><div><div class="eyebrow">${t('howItWorks')}</div><h2>${t('stepsTitle')}</h2></div></div>
    <div class="steps">
      ${[1, 2, 3, 4].map(i => `<div class="card step"><h3>${t('step' + i)}</h3><p class="muted" style="margin:0">${t('step' + i + 'd')}</p></div>`).join('')}
    </div>
  </div></section>

  <section class="section" style="padding-top:0"><div class="container">
    <div class="section-head"><div><div class="eyebrow">${t('reviews')}</div><h2>${t('clientsSay')}</h2></div></div>
    <div class="grid-3">${reviews.map(r => {
      const u = get('users', r.userId); const c = get('cars', r.carId);
      return `<div class="card card-pad"><div class="review-head">${avatarHtml(u)}<div><b>${esc(u ? u.name : '—')}</b><br><small class="muted">${c ? esc(c.brand + ' ' + c.model) : ''}</small></div></div>
        <div class="rating" style="margin-bottom:6px">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div><p style="margin:0">${esc(r.text)}</p></div>`;
    }).join('')}</div>
  </div></section>`;

  bindFavs(el);
  $('#q-from').onchange = () => { $('#q-to').min = $('#q-from').value; if ($('#q-to').value <= $('#q-from').value) $('#q-to').value = addDays($('#q-from').value, 1); };
  $('#quick').onsubmit = (e) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if ($('#q-branch').value) p.set('branch', $('#q-branch').value);
    if ($('#q-cat').value) p.set('cat', $('#q-cat').value);
    p.set('from', $('#q-from').value); p.set('to', $('#q-to').value);
    go('catalog?' + p.toString());
  };
}


// ---------- Каталог ----------
export function catalog(el, { query }) {
  const maxCarPrice = Math.max(...all('cars').map(c => c.price));
  const state = {
    q: query.q || '', cat: query.cat || '', body: query.body || '', branch: query.branch || '',
    tr: '', seats: 0, maxPrice: maxCarPrice, sort: 'popular', from: query.from || '', to: query.to || '',
  };

  el.innerHTML = `<div class="container section">
    <div class="section-head"><div><div class="eyebrow">${t('fleet')}</div><h1 style="font-size:34px">${t('catalogTitle')}</h1></div></div>
    <div class="cat-pills" id="pills">
      <button data-cat="" class="${!state.cat ? 'on' : ''}">${t('all')}</button>
      ${CATEGORIES.map(c => `<button data-cat="${c}" class="${state.cat === c ? 'on' : ''}">${t('cat_' + c)}</button>`).join('')}
    </div>
    <div class="catalog">
      <aside class="card card-pad filters">
        <h3>${t('filters')} <button class="btn btn-ghost btn-sm" id="f-reset">${t('reset')}</button></h3>
        <div class="field"><label for="f-q">${t('searchByName')}</label><input id="f-q" placeholder="Camry, Prado…" value="${esc(state.q)}"></div>
        <div class="field"><label>${t('rentDates')}</label>
          <div style="display:grid;gap:6px"><input type="date" id="f-from" value="${esc(state.from)}" min="${today()}"><input type="date" id="f-to" value="${esc(state.to)}" min="${today(1)}"></div></div>
        <div class="field"><label for="f-branch">${t('branch')}</label><select id="f-branch">${branchOptions(state.branch, true)}</select></div>
        <div class="field"><label for="f-body">${t('bodyType')}</label><select id="f-body"><option value="">${t('any')}</option>${BODY_TYPES.map(b => `<option value="${b}" ${state.body === b ? 'selected' : ''}>${t('body_' + b)}</option>`).join('')}</select></div>
        <div class="field"><label for="f-tr">${t('transmission')}</label><select id="f-tr"><option value="">${t('any')}</option><option value="auto">${t('tr_auto')}</option><option value="manual">${t('tr_manual')}</option></select></div>
        <div class="field"><label for="f-seats">${t('seatsMin')}</label><select id="f-seats"><option value="0">${t('any')}</option><option value="5">5+</option><option value="7">7+</option></select></div>
        <div class="field"><label for="f-price">${t('priceUpTo')}: <b id="f-price-v">${money(state.maxPrice)}</b></label>
          <input type="range" id="f-price" min="10000" max="${maxCarPrice}" step="1000" value="${state.maxPrice}"></div>
      </aside>
      <div>
        <div class="toolbar"><span class="muted" id="count"></span>
          <select id="f-sort" aria-label="${t('sort')}">
            <option value="popular">${t('sortPopular')}</option><option value="priceAsc">${t('sortPriceAsc')}</option>
            <option value="priceDesc">${t('sortPriceDesc')}</option><option value="rating">${t('sortRating')}</option><option value="new">${t('sortNew')}</option>
          </select></div>
        <div id="list" class="grid-cars"></div>
      </div>
    </div></div>`;

  const draw = () => {
    const q = state.q.trim().toLowerCase();
    const datesOk = state.from && state.to && state.to > state.from;
    let cars = all('cars').filter(c => c.available
      && (!q || `${c.brand} ${c.model}`.toLowerCase().includes(q))
      && (!state.cat || c.category === state.cat)
      && (!state.body || c.body === state.body)
      && (!state.branch || c.branchId === state.branch)
      && (!state.tr || c.transmission === state.tr)
      && c.seats >= state.seats && c.price <= state.maxPrice
      && (!datesOk || isCarFree(c.id, state.from, state.to)));
    const pop = (c) => where('bookings', k => k.carId === c.id).length + carRating(c.id).avg;
    const sorters = {
      popular: (a, b) => pop(b) - pop(a), priceAsc: (a, b) => a.price - b.price, priceDesc: (a, b) => b.price - a.price,
      rating: (a, b) => carRating(b.id).avg - carRating(a.id).avg, new: (a, b) => b.year - a.year,
    };
    cars.sort(sorters[state.sort]);
    $('#count').textContent = t('found', { n: cars.length }) + (datesOk ? ' · ' + t('freeOnDates', { from: fmtDate(state.from), to: fmtDate(state.to) }) : '');
    $('#list').innerHTML = cars.length ? cars.map(carCard).join('') : `<div class="empty card" style="grid-column:1/-1">${icon('car-off')}<b>${t('nothingFound')}</b><p>${t('tryChange')}</p></div>`;
    bindFavs($('#list'));
    $$('#list a[href^="#/car/"]').forEach(a => { if (datesOk) a.href = a.getAttribute('href').split('?')[0] + `?from=${state.from}&to=${state.to}`; });
  };

  const bind = (id, key, ev = 'input', cast = (v) => v) => { $(id).addEventListener(ev, () => { state[key] = cast($(id).value); draw(); }); };
  bind('#f-q', 'q'); bind('#f-branch', 'branch', 'change'); bind('#f-body', 'body', 'change'); bind('#f-tr', 'tr', 'change');
  bind('#f-seats', 'seats', 'change', Number); bind('#f-sort', 'sort', 'change'); bind('#f-from', 'from', 'change'); bind('#f-to', 'to', 'change');
  $('#f-price').addEventListener('input', () => { state.maxPrice = Number($('#f-price').value); $('#f-price-v').textContent = money(state.maxPrice); draw(); });
  $$('#pills button').forEach(b => b.onclick = () => { state.cat = b.dataset.cat; $$('#pills button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  $('#f-reset').onclick = () => go('catalog');
  draw();
}

// ---------- Страница автомобиля ----------
export function carPage(el, { params, query }) {
  const car = get('cars', params[0]);
  if (!car) return notFound(el);
  const u = currentUser();
  const r = carRating(car.id);
  const reviews = where('reviews', x => x.carId === car.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const similar = all('cars').filter(c => c.id !== car.id && c.available && (c.category === car.category || c.body === car.body)).slice(0, 3);
  const from0 = query.from && query.from >= today() ? query.from : today(1);
  const to0 = query.to && query.to > from0 ? query.to : addDays(from0, 3);
  const branch = get('branches', car.branchId);
  const myBooked = u && where('bookings', b => b.userId === u.id && b.carId === car.id && b.status !== 'cancelled').length > 0;

  el.innerHTML = `<div class="container section">
    <a href="#/catalog" class="btn btn-ghost btn-sm" style="margin-bottom:12px">${icon('arrow-left')} ${t('backToCatalog')}</a>
    <div class="car-page">
      <div>
        <div class="card car-hero-media" style="position:relative">${carMedia(car)}
          <button class="fav ${isFav(u, car.id) ? 'on' : ''}" data-fav="${car.id}" style="position:absolute;top:14px;right:14px" aria-label="${t('toFavorites')}">${icon('heart')}</button></div>
        <div style="margin:22px 0 8px;display:flex;justify-content:space-between;align-items:start;gap:12px;flex-wrap:wrap">
          <div><span class="badge badge-confirmed">${t('cat_' + car.category)}</span>
            <h1 style="font-size:32px;margin:8px 0 4px">${esc(car.brand)} ${esc(car.model)}</h1>${stars(r.avg, r.count)}</div>
          <div class="price" style="font-size:28px">${money(car.price)} <small>/ ${t('perDay')}</small></div>
        </div>
        <p>${esc(tr(car.desc))}</p>
        <div class="spec-grid">
          ${[['calendar', 'year', car.year], ['car', 'bodyType', t('body_' + car.body)], ['manual-gearbox', 'transmission', t('tr_' + car.transmission)],
             ['gas-station', 'fuel', t('fuel_' + car.fuel)], ['users', 'seats', car.seats], ['map-pin', 'branch', branch ? branch.name : '—']]
            .map(([ic, k, v]) => `<div class="spec">${icon(ic)}<small>${t(k)}</small><b>${esc(v)}</b></div>`).join('')}
        </div>
        ${car.features && car.features.length ? `<h3 style="margin-top:24px">${t('equipment')}</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap">${car.features.map(f => `<span class="chip">${icon(FEATURE_ICONS[f] || 'check')} ${t('feat_' + f)}</span>`).join('')}</div>` : ''}

        <div class="card card-pad" style="margin-top:28px">
          <h3>${t('reviews')} <span class="muted" style="font-weight:500">(${reviews.length})</span></h3>
          ${u ? `<form id="review-form" style="margin-bottom:10px">
              <div class="star-input" id="stars">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-star="${i}" class="${i <= 5 ? 'on' : ''}" aria-label="${i}">★</button>`).join('')}</div>
              <div class="field" style="margin-top:8px"><textarea id="review-text" placeholder="${t('reviewPlaceholder')}" maxlength="600"></textarea><div class="field-error" id="review-err"></div></div>
              <button class="btn btn-dark btn-sm">${icon('send')} ${t('sendReview')}</button>
            </form>` : `<p class="muted"><a href="#/login" class="red">${t('login')}</a>, ${t('toReview')}</p>`}
          <div id="reviews">${reviews.length ? reviews.map(rv => {
            const ru = get('users', rv.userId);
            const verified = where('bookings', b => b.userId === rv.userId && b.carId === car.id && b.status !== 'cancelled').length > 0;
            return `<div class="review"><div class="review-head">${avatarHtml(ru)}<div><b>${esc(ru ? ru.name : '—')}</b>
              ${verified ? `<span class="badge badge-completed" style="margin-left:6px">${icon('check')} ${t('verifiedRent')}</span>` : ''}
              <br><small class="muted">${fmtDate(rv.createdAt)}</small></div><span class="rating" style="margin-left:auto">${'★'.repeat(rv.rating)}</span></div>
              <p style="margin:0">${esc(rv.text)}</p></div>`;
          }).join('') : `<p class="muted">${t('noReviews')}</p>`}</div>
        </div>
      </div>

      <aside class="card card-pad book-box">
        <h3>${icon('calendar-event')} ${t('bookingTitle')}</h3>
        <div class="form-grid" style="grid-template-columns:1fr 1fr">
          <div class="field"><label for="b-from">${t('dateFrom')}</label><input type="date" id="b-from" value="${from0}" min="${today()}"></div>
          <div class="field"><label for="b-to">${t('dateTo')}</label><input type="date" id="b-to" value="${to0}" min="${today(1)}"></div>
        </div>
        <div class="field"><label for="b-pick">${t('pickupPlace')}</label><select id="b-pick">${branchOptions(car.branchId)}</select></div>
        <div class="field"><label for="b-ret">${t('returnPlace')}</label><select id="b-ret">${branchOptions(car.branchId)}</select></div>
        <label>${t('extras')}</label>
        <div class="extras">
          ${Object.keys(EXTRAS).map(k => `<label class="check"><input type="checkbox" value="${k}" data-extra><span>${t('ex_' + k)}</span><small class="muted">${money(EXTRAS[k])}${k === 'delivery' ? '' : ' / ' + t('perDayShort')}</small></label>`).join('')}
        </div>
        <div class="summary" id="summary"></div>
        <div id="avail" style="font-size:13.5px;margin-bottom:10px"></div>
        <button class="btn btn-primary btn-block" id="book-btn">${icon('car')} ${t('bookNow')}</button>
        <p class="muted" style="font-size:12.5px;margin:10px 0 0">${icon('shield-check')} ${t('bookingNote')}</p>
      </aside>
    </div>

    ${similar.length ? `<div class="section" style="padding-bottom:0"><h2>${t('similarCars')}</h2><div class="grid-cars">${similar.map(carCard).join('')}</div></div>` : ''}
  </div>`;

  bindFavs(el);
  const extras = () => $$('[data-extra]:checked', el).map(x => x.value);
  const recalc = () => {
    const from = $('#b-from').value, to = $('#b-to').value;
    const btn = $('#book-btn');
    if (!from || !to || to <= from) {
      $('#summary').innerHTML = `<div class="muted">${t('pickDates')}</div>`;
      $('#avail').innerHTML = ''; btn.disabled = true; return;
    }
    const p = calcPrice(car, from, to, extras());
    $('#summary').innerHTML = `
      <div><span>${money(car.price)} × ${p.days} ${t('daysShort')}</span><span>${money(p.base)}</span></div>
      ${p.extrasSum ? `<div><span>${t('extras')}</span><span>${money(p.extrasSum)}</span></div>` : ''}
      ${p.discount ? `<div class="red"><span>${t('discount7')}</span><span>−${money(p.discount)}</span></div>` : ''}
      <div class="total"><span>${t('total')}</span><span>${money(p.total)}</span></div>`;
    const free = isCarFree(car.id, from, to);
    $('#avail').innerHTML = free ? `<span style="color:var(--ok)">${icon('circle-check')} ${t('carFree')}</span>` : `<span class="red">${icon('alert-circle')} ${t('carBusy')}</span>`;
    btn.disabled = !free;
  };
  $('#b-from').onchange = () => { $('#b-to').min = addDays($('#b-from').value, 1); if ($('#b-to').value <= $('#b-from').value) $('#b-to').value = addDays($('#b-from').value, 1); recalc(); };
  $('#b-to').onchange = recalc;
  $$('[data-extra]', el).forEach(x => x.onchange = recalc);
  recalc();

  $('#book-btn').onclick = () => {
    if (!currentUser()) { toast(t('loginToBook'), 'info'); sessionStorage.setItem('zr_return', location.hash); return go('login'); }
    startBooking(car, { from: $('#b-from').value, to: $('#b-to').value, pickupBranchId: $('#b-pick').value, returnBranchId: $('#b-ret').value, extras: extras() });
  };

  if (u) {
    let rating = 5;
    $$('#stars button').forEach(b => b.onclick = () => { rating = Number(b.dataset.star); $$('#stars button').forEach(x => x.classList.toggle('on', Number(x.dataset.star) <= rating)); });
    $('#review-form').onsubmit = (e) => {
      e.preventDefault();
      const text = $('#review-text').value.trim();
      if (text.length < 5) { $('#review-err').textContent = t('errReviewShort'); return; }
      insert('reviews', { userId: u.id, carId: car.id, rating, text });
      toast(t('reviewThanks'));
      carPage(el, { params, query });
    };
    $('#review-text').oninput = () => { $('#review-err').textContent = ''; };
  }
  void myBooked;
}

// ---------- Поиск (3 сущности: авто, филиалы, маршруты) ----------
export function search(el, { query }) {
  let q = query.q || '';
  let tab = query.type || 'all';

  el.innerHTML = `<div class="container section" style="max-width:900px">
    <div class="eyebrow">${t('navSearch')}</div><h1 style="font-size:34px">${t('searchTitle')}</h1>
    <p class="muted">${t('searchLead')}</p>
    <form class="search-big" id="s-form" role="search">
      <input id="s-q" type="search" placeholder="${t('searchPlaceholder')}" value="${esc(q)}" autocomplete="off" aria-label="${t('navSearch')}">
      <button class="btn btn-primary">${icon('search')}</button>
    </form>
    <div class="cat-pills search-tabs" id="s-tabs">
      ${['all', 'cars', 'branches', 'routes'].map(x => `<button data-type="${x}" class="${tab === x ? 'on' : ''}">${t('st_tab_' + x)}</button>`).join('')}
    </div>
    <div id="s-results"></div>
  </div>`;

  const norm = (s) => String(s || '').toLowerCase();
  const draw = () => {
    const nq = norm(q.trim());
    const out = $('#s-results');
    if (!nq) {
      out.innerHTML = `<div class="empty">${icon('search')}<p>${t('searchHint')}</p>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">${['Camry', 'Prado', 'Медеу', 'Достык', 'Кроссовер', 'Charyn'].map(x => `<button class="chip" data-try="${x}" style="cursor:pointer">${x}</button>`).join('')}</div></div>`;
      $$('[data-try]', out).forEach(b => b.onclick = () => { q = b.dataset.try; $('#s-q').value = q; sync(); draw(); });
      return;
    }
    const words = nq.split(/\s+/);
    const match = (hay) => words.every(w => norm(hay).includes(w));
    const cars = all('cars').filter(c => match([c.brand, c.model, c.year, t('cat_' + c.category), t('body_' + c.body), t('tr_' + c.transmission), c.desc.ru, c.desc.kk, c.desc.en, (c.features || []).map(f => t('feat_' + f)).join(' ')].join(' ')));
    const branches = all('branches').filter(b => match([b.name, b.address, b.phone].join(' ')));
    const routes = all('routes').filter(r => match([r.name.ru, r.name.kk, r.name.en, tr(r.desc)].join(' ')));

    const group = (key, ic, items, render) => (tab === 'all' || tab === key) ? `<div class="search-group">
      <h3>${icon(ic)} ${t('st_tab_' + key)} <span class="count">${items.length}</span></h3>
      ${items.length ? items.map(render).join('') : `<p class="muted">${t('nothingInGroup')}</p>`}</div>` : '';

    const total = cars.length + branches.length + routes.length;
    out.innerHTML = `<p class="muted">${t('searchFound', { n: total, q: esc(q) })}</p>` +
      group('cars', 'car', cars, c => `<a class="result" href="#/car/${c.id}"><div class="thumb">${carMedia(c)}</div>
        <div class="grow"><b>${highlight(c.brand + ' ' + c.model, q)}</b><small>${t('cat_' + c.category)} · ${t('body_' + c.body)} · ${c.year}</small></div>
        <span class="price" style="font-size:16px">${money(c.price)}</span></a>`) +
      group('branches', 'map-pin', branches, b => `<a class="result" href="#/catalog?branch=${b.id}"><div class="ico">${icon('building-store')}</div>
        <div class="grow"><b>${highlight(b.name, q)}</b><small>${highlight(b.address, q)} · ${esc(b.hours)}</small></div>
        <span class="chip">${where('cars', c => c.branchId === b.id).length} ${t('carsShort')}</span></a>`) +
      group('routes', 'route', routes, r => `<a class="result" href="#/catalog?body=${r.body}"><div class="ico">${icon('mountain')}</div>
        <div class="grow"><b>${highlight(tr(r.name), q)}</b><small>${r.distance} ${t('km')} · ${t('diff_' + r.difficulty)}</small></div>
        <span class="chip">${t('body_' + r.body)}</span></a>`);
  };

  const sync = () => {
    const p = new URLSearchParams(); if (q) p.set('q', q); if (tab !== 'all') p.set('type', tab);
    history.replaceState(null, '', '#/search' + (p.toString() ? '?' + p : ''));
  };
  let timer;
  $('#s-q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { q = $('#s-q').value; sync(); draw(); }, 150); });
  $('#s-form').onsubmit = (e) => { e.preventDefault(); q = $('#s-q').value; sync(); draw(); };
  $$('#s-tabs button').forEach(b => b.onclick = () => { tab = b.dataset.type; $$('#s-tabs button').forEach(x => x.classList.toggle('on', x === b)); sync(); draw(); });
  draw();
  $('#s-q').focus();
}

// ---------- Маршруты ----------
export function routeCard(r, i = 0) {
  return `<article class="card route-card">
    <div class="route-art">${routeArt((parseInt(String(r.id).replace(/\D/g, ''), 10) || i) + 3)}<span class="km">${r.distance} ${t('km')}</span></div>
    <div class="card-pad">
      <h3>${esc(tr(r.name))}</h3>
      <p class="muted" style="font-size:14px">${esc(tr(r.desc))}</p>
      <div class="specs" style="margin-bottom:14px"><span>${icon('clock')} ~${r.hours} ${t('hoursShort')}</span>
        <span>${icon('gauge')} ${t('diff_' + r.difficulty)}</span><span>${icon('car')} ${t('body_' + r.body)}</span></div>
      <a href="#/catalog?body=${r.body}" class="btn btn-outline btn-sm">${icon('car')} ${t('pickCarForRoute')}</a>
    </div></article>`;
}

export function routesPage(el) {
  el.innerHTML = `<section class="hero" style="padding:50px 0 120px"><div class="container" style="position:relative;z-index:2">
      <div class="eyebrow">${t('explore')}</div><h1>${t('routesTitle')}</h1><p class="lead">${t('routesLead')}</p></div>${mountainsSvg()}</section>
    <div class="container section"><div class="grid-3">${all('routes').map(routeCard).join('')}</div></div>`;
}

// ---------- Филиалы ----------
export function branchesPage(el) {
  el.innerHTML = `<div class="container section">
    <div class="eyebrow">${t('company')}</div><h1 style="font-size:34px">${t('branchesTitle')}</h1><p class="muted">${t('branchesLead')}</p>
    <div class="grid-3" style="margin-top:20px">${all('branches').map(b => `<div class="card card-pad branch-card">
      <div class="ico">${icon('map-pin')}</div>
      <div><h3 style="margin-bottom:4px">${esc(b.name)}</h3>
        <div class="muted" style="font-size:14px">${icon('home')} ${esc(b.address)}<br>${icon('clock')} ${esc(b.hours)}<br>${icon('phone')} ${esc(b.phone)}</div>
        <a href="#/catalog?branch=${b.id}" class="btn btn-outline btn-sm" style="margin-top:10px">${t('carsHere')}: ${where('cars', c => c.branchId === b.id && c.available).length}</a></div>
    </div>`).join('')}</div>
  </div>`;
}

export function notFound(el) {
  el.innerHTML = `<div class="container access-denied">${icon('map-off')}<h1>404</h1><p class="muted">${t('notFound')}</p><a href="#/" class="btn btn-primary">${t('navHome')}</a></div>`;
}

export { getLang };
