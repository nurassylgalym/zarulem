// AI-помощник ZaRul'em: распознаёт намерение на RU/KZ/EN и отвечает
// на основе актуального каталога (машины, филиалы, маршруты).
import { all, get, calcPrice, carRating } from './db.js';
import { t, getLang } from './i18n.js';
import { $, esc, icon, money, carMedia, tr } from './ui.js';

const STORE = 'zarulem_chat';
let open = false;

const load = () => { try { return JSON.parse(sessionStorage.getItem(STORE)) || []; } catch (e) { return []; } };
const store = (msgs) => { try { sessionStorage.setItem(STORE, JSON.stringify(msgs.slice(-40))); } catch (e) {} };

const INTENTS = [
  ['greet', /(привет|здравств|салем|сәлем|сălem|hello|\bhi\b|hey|добрый)/],
  ['cancel', /(отмен|бас тарт|cancel|вернуть деньги|refund|возврат)/],
  ['docs', /(документ|права|удостоверен|возраст|стаж|құжат|куәлік|жас|license|licence|document|requirement|age)/],
  ['deposit', /(залог|депозит|кепіл|deposit)/],
  ['payment', /(оплат|kaspi|каспи|карт|төле|payment|\bpay|card|cash|наличн)/],
  ['insurance', /(страх|каско|осаго|сақтандыр|insurance|дтп|авари)/],
  ['airport', /(аэропорт|әуежай|airport|вокзал|station)/],
  ['branches', /(филиал|адрес|где наход|офис|filial|мекенжай|қайда|branch|where|address|office)/],
  ['how', /(как заброн|как арендовать|как взять|брондау|қалай|how (to|do i|can i) (book|rent)|booking process)/],
  ['contacts', /(телефон|контакт|позвон|связ|байланыс|phone|contact|call)/],
  ['family', /(семь|дет|7 мест|семимест|компани|отбасы|бала|family|kids|child|seven|7 seats|group)/],
  ['mountain', /(гор|кольсай|көлсай|чарын|шарын|медеу|шымбулак|шымбұлақ|озер|бао|тау|көл|mountain|lake|canyon|kolsai|charyn|offroad|бездорож|внедорож|джип)/],
  ['electric', /(электр|electric|\bev\b|tesla|тесла|заряд|charg)/],
  ['sport', /(спорт|supra|супра|драйв|быстр|жылдам|sport|fast|race|суперкар|supercar)/],
  ['premium', /(премиум|бизнес|люкс|делов|presti|premium|business|luxury|vip|свадьб|той)/],
  ['cheap', /(дешев|дёшев|бюджет|эконом|недорог|арзан|үнем|cheap|budget|econom|afford|low price|минимал)/],
];

const CYRILLIC = { camry: 'камри', cobalt: 'кобальт', supra: 'супра', prado: 'прадо', accent: 'акцент', sonata: 'соната', sportage: 'спортейдж', tucson: 'туссан', tiggo: 'тигго', jolion: 'джолион', polo: 'поло', rio: 'рио', '300': 'крузак',
  phantom: 'фантом', skyline: 'скайлайн', priora: 'приора', f40: 'ф40', 's-class': 's класс', 'g-class': 'гелик', cls: 'цлс', escalade: 'эскалейд', urus: 'урус', aventador: 'авентадор', carrera: 'каррера', cayenne: 'кайен', nsx: 'нсх', corvette: 'корвет', challenger: 'челленджер', mustang: 'мустанг', taycan: 'тайкан' };
const GENERIC = new Set(['land', 'cruiser', 'pro', 'mk4', '75', 'x', 'es', '250', '7', 'model', 'han', 'is', 'lx']);
const BRAND_KEYS = new Set(['lexus', 'лексус']); // бренд — слабый ключ, конкретная модель важнее
const EXTRA_KEYS = { 'Land Cruiser 300': ['lc300', 'lc 300', 'cruiser 300'], 'LX 570': ['lx570', 'лх570', 'lx 570'], 'IS 350': ['is350', 'is 350'], '911 Carrera': ['911', 'porsche 911', 'порше 911'],
  'G-Class': ['g-wagon', 'g wagon', 'гелендваген', 'g-класс', 'g class', 'гелик'], 'S-Class': ['s class', 's-класс', 'эска'], 'Model 3': ['model 3', 'модель 3', 'tesla 3'], 'Model Y': ['model y', 'модель y', 'tesla y'],
  Han: ['byd', 'бид'], '001': ['zeekr', 'зикр'], 'Phantom': ['rolls', 'роллс', 'rr phantom'], 'F40': ['ferrari', 'феррари'], 'Camry 70': ['camry 70', 'камри 70'], 'Camry 75': ['camry 75', 'камри 75'], M6: ['haval m6', 'хавал м6'] };
function carKeywords(c) {
  const words = c.model.toLowerCase().split(/\s+/).filter(w => !GENERIC.has(w));
  const full = c.model.toLowerCase();
  const keys = [...(GENERIC.has(full) ? [] : [full]), ...words.filter(w => w.length > 2 && !/^\d+$/.test(w))];
  words.forEach(w => { if (CYRILLIC[w]) keys.push(CYRILLIC[w]); });
  keys.push(...(EXTRA_KEYS[c.model] || []));
  if (c.brand === 'Lexus') keys.push('lexus', 'лексус');
  return keys;
}

function detect(text) {
  const s = text.toLowerCase();
  // выбираем машину с самым длинным совпавшим ключом (camry 70 vs camry 75, lexus lx 570 vs lexus es)
  let car = null, best = 0;
  all('cars').forEach(c => carKeywords(c).forEach(k => { const score = BRAND_KEYS.has(k) ? 1 : k.length; if (s.includes(k) && score > best) { best = score; car = c; } }));
  const daysMatch = s.match(/(\d{1,2})\s*(дн|день|дня|сут|күн|тәулік|day|night)/);
  const intents = INTENTS.filter(([, re]) => re.test(s)).map(([k]) => k);
  return { car, days: daysMatch ? Number(daysMatch[1]) : 0, intents };
}

const available = () => all('cars').filter(c => c.available);
const top = (list, n = 3) => list.slice(0, n).map(c => c.id);

function answer(text) {
  const { car, days, intents } = detect(text);
  const i = intents[0];

  if (car) {
    const d = days || 3;
    const p = calcPrice(car, '2000-01-01', new Date(Date.UTC(2000, 0, 1 + d)).toISOString().slice(0, 10), []);
    const r = carRating(car.id);
    const branch = get('branches', car.branchId);
    return { text: t('ai_car', { name: `${car.brand} ${car.model}`, price: money(car.price), days: d, total: money(p.total), branch: branch ? branch.name : '—', rating: r.count ? r.avg.toFixed(1) : '—' }) + (p.discount ? '\n' + t('ai_discount') : ''), cars: [car.id] };
  }
  switch (i) {
    case 'greet': return { text: t('ai_greet') };
    case 'cheap': return { text: t('ai_cheap'), cars: top([...available()].sort((a, b) => a.price - b.price)) };
    case 'mountain': {
      const s = text.toLowerCase();
      const hard = /(кольсай|көлсай|чарын|шарын|kolsai|charyn|бездорож|offroad)/.test(s);
      const list = available().filter(c => hard ? c.body === 'suv' : ['suv', 'crossover'].includes(c.body)).sort((a, b) => a.price - b.price);
      const routes = all('routes').filter(r => hard ? r.body === 'suv' : true).slice(0, 3).map(r => `• ${tr(r.name)} — ${r.distance} ${t('km')}`).join('\n');
      return { text: t(hard ? 'ai_mountain_hard' : 'ai_mountain') + '\n' + routes, cars: top(list) };
    }
    case 'family': return { text: t('ai_family'), cars: top(available().filter(c => c.seats >= 7).concat(available().filter(c => c.body === 'crossover'))) };
    case 'premium': return { text: t('ai_premium'), cars: top(available().filter(c => ['business', 'premium'].includes(c.category)).sort((a, b) => b.price - a.price)) };
    case 'electric': return { text: t('ai_electric'), cars: top(available().filter(c => c.category === 'electric' || c.fuel === 'electric')) };
    case 'sport': return { text: t('ai_sport'), cars: top(available().filter(c => c.category === 'sport' || c.body === 'coupe')) };
    case 'docs': return { text: t('ai_docs') };
    case 'deposit': return { text: t('ai_deposit') };
    case 'payment': return { text: t('ai_payment') };
    case 'insurance': return { text: t('ai_insurance') };
    case 'airport': {
      const b = all('branches').find(x => /ALA|аэропорт|airport/i.test(x.name));
      return { text: t('ai_airport', { name: b ? b.name : '—', hours: b ? b.hours : '' }), cars: top(available().filter(c => b && c.branchId === b.id)) };
    }
    case 'branches': return { text: t('ai_branches') + '\n' + all('branches').map(b => `• ${b.name} — ${b.address} (${b.hours})`).join('\n') };
    case 'how': return { text: t('ai_how') };
    case 'cancel': return { text: t('ai_cancel') };
    case 'contacts': return { text: t('ai_contacts') };
    default: return { text: t('ai_fallback') };
  }
}

function msgHtml(m) {
  const cars = (m.cars || []).map(id => get('cars', id)).filter(Boolean);
  return `<div class="msg ${m.from}">${esc(m.text)}${cars.map(c => `<a class="ai-car" href="#/car/${c.id}">${carMedia(c)}<div><b>${esc(c.brand)} ${esc(c.model)}</b><small>${money(c.price)} / ${t('perDay')}</small></div></a>`).join('')}</div>`;
}

export function mountAssistant() {
  const root = $('#assistant-root');
  const msgs = load();
  if (!msgs.length) msgs.push({ from: 'bot', text: t('ai_hello') });
  root.innerHTML = `
    <button class="ai-fab" id="ai-fab" aria-label="${t('aiTitle')}" aria-expanded="${open}">${icon(open ? 'x' : 'message-chatbot')}</button>
    ${open ? `<div class="card ai-panel" role="dialog" aria-label="${t('aiTitle')}">
      <div class="ai-head"><span class="avatar">${icon('sparkles')}</span><div><b>${t('aiTitle')}</b><small>${t('aiSubtitle')}</small></div>
        <button id="ai-clear" title="${t('aiClear')}" aria-label="${t('aiClear')}">${icon('trash')}</button></div>
      <div class="ai-msgs" id="ai-msgs">${msgs.map(msgHtml).join('')}</div>
      <div class="ai-chips">${['ai_q1', 'ai_q2', 'ai_q3', 'ai_q4'].map(k => `<button data-q="${esc(t(k))}">${esc(t(k))}</button>`).join('')}</div>
      <form class="ai-form" id="ai-form"><input id="ai-input" placeholder="${t('aiPlaceholder')}" autocomplete="off" maxlength="300" aria-label="${t('aiPlaceholder')}">
        <button class="btn btn-primary btn-icon" aria-label="${t('send')}">${icon('send')}</button></form>
    </div>` : ''}`;

  $('#ai-fab').onclick = () => { open = !open; mountAssistant(); if (open) setTimeout(() => $('#ai-input') && $('#ai-input').focus(), 50); };
  if (!open) return;
  const box = $('#ai-msgs');
  box.scrollTop = box.scrollHeight;

  const send = (text) => {
    text = text.trim();
    if (!text) return;
    msgs.push({ from: 'me', text });
    box.insertAdjacentHTML('beforeend', msgHtml({ from: 'me', text }) + `<div class="msg bot typing" id="typing"><span></span><span></span><span></span></div>`);
    box.scrollTop = box.scrollHeight;
    setTimeout(() => {
      const a = answer(text);
      const m = { from: 'bot', text: a.text, cars: a.cars || [] };
      msgs.push(m); store(msgs);
      const tEl = $('#typing'); if (tEl) tEl.remove();
      box.insertAdjacentHTML('beforeend', msgHtml(m));
      box.scrollTop = box.scrollHeight;
    }, 550 + Math.random() * 400);
  };

  $('#ai-form').onsubmit = (e) => { e.preventDefault(); const i = $('#ai-input'); send(i.value); i.value = ''; };
  root.querySelectorAll('[data-q]').forEach(b => b.onclick = () => send(b.dataset.q));
  $('#ai-clear').onclick = () => { sessionStorage.removeItem(STORE); mountAssistant(); };
  box.addEventListener('click', (e) => { if (e.target.closest('.ai-car') && window.innerWidth < 640) { open = false; setTimeout(mountAssistant, 0); } });
  void getLang;
}
