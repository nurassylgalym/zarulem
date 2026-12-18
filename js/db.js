// Демо-база данных в localStorage. На GitHub Pages нет сервера,
// поэтому все сущности (ER-модель) хранятся в браузере.
// Сущности: User, Car, Branch, Route, Booking, Payment, Review, Notification, Favorite.

const KEY = 'zarulem_db_v1';
let db = null;

export async function hash(password) {
  const data = new TextEncoder().encode('zarulem::' + password);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

const day = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const ago = (days) => new Date(Date.now() - days * 864e5).toISOString();

async function seed() {
  const users = [
    { id: 'u1', name: 'Администратор', email: 'admin@zarulem.kz', phone: '+7 701 000 00 01', city: 'Алматы', bio: '', avatar: '', role: 'admin', passHash: await hash('admin123'), createdAt: ago(120) },
    { id: 'u2', name: 'Менеджер Алия', email: 'manager@zarulem.kz', phone: '+7 701 000 00 02', city: 'Алматы', bio: '', avatar: '', role: 'manager', passHash: await hash('manager123'), createdAt: ago(90) },
    { id: 'u3', name: 'Айгерим Садыкова', email: 'aigerim@mail.kz', phone: '+7 777 123 45 67', city: 'Алматы', bio: 'Люблю горы и путешествия', avatar: '', role: 'user', passHash: await hash('user123'), createdAt: ago(60) },
    { id: 'u4', name: 'Данияр Ахметов', email: 'daniyar@mail.kz', phone: '+7 705 765 43 21', city: 'Астана', bio: '', avatar: '', role: 'user', passHash: await hash('user123'), createdAt: ago(30) },
  ];

  const branches = [
    { id: 'b1', name: 'Аэропорт Алматы (ALA)', address: 'ул. Майлина, 2', hours: '24/7', phone: '+7 727 300 00 01' },
    { id: 'b2', name: 'Достык Плаза', address: 'пр. Достык, 111', hours: '08:00–22:00', phone: '+7 727 300 00 02' },
    { id: 'b3', name: 'MEGA Alma-Ata', address: 'ул. Розыбакиева, 247А', hours: '09:00–22:00', phone: '+7 727 300 00 03' },
    { id: 'b4', name: 'Медеу', address: 'Горная ул., 548', hours: '08:00–20:00', phone: '+7 727 300 00 04' },
    { id: 'b5', name: 'Железнодорожный вокзал Алматы-2', address: 'ул. Абылай хана, 1', hours: '07:00–23:00', phone: '+7 727 300 00 05' },
  ];

  const D = (ru, kk, en) => ({ ru, kk, en });
  const cars = [
    { id: 'c1', brand: 'Toyota', model: 'Camry 75', year: 2023, category: 'business', body: 'sedan', transmission: 'auto', fuel: 'petrol', seats: 5, price: 28000, color: '#F2F2F2', branchId: 'b2', image: '', available: true, features: ['ac', 'camera', 'carplay', 'leather', 'cruise', 'heated'],
      desc: D('Флагман бизнес-класса: тихий салон, кожа, адаптивный круиз. Идеальна для деловых встреч и трансфера из аэропорта.', 'Бизнес-класс флагманы: тыныш салон, былғары, адаптивті круиз. Іскерлік кездесулер мен әуежайдан трансферге таптырмайды.', 'Business-class flagship: quiet cabin, leather seats, adaptive cruise. Perfect for meetings and airport transfers.') },
    { id: 'c2', brand: 'Chevrolet', model: 'Cobalt', year: 2022, category: 'economy', body: 'sedan', transmission: 'auto', fuel: 'petrol', seats: 5, price: 12000, color: '#B8BCC2', branchId: 'b3', image: '', available: true, features: ['ac', 'bluetooth'],
      desc: D('Надёжный и экономичный седан с большим багажником. Самый популярный выбор для поездок по городу.', 'Үлкен жүксалғышы бар сенімді әрі үнемді седан. Қала ішінде жүруге ең танымал таңдау.', 'Reliable and economical sedan with a large trunk. The most popular choice for city driving.') },
    { id: 'c3', brand: 'Toyota', model: 'Supra MK4', year: 1998, category: 'sport', body: 'coupe', transmission: 'manual', fuel: 'petrol', seats: 4, price: 65000, color: '#E10600', branchId: 'b2', image: '', available: true, features: ['ac', 'leather', 'sport'],
      desc: D('Легенда японского автопрома с мотором 2JZ. Для фотосессий, особых дат и тех, кто любит драйв.', '2JZ қозғалтқышы бар жапон автоөнеркәсібінің аңызы. Фотосессия, ерекше күндер және жылдамдықты сүйетіндерге.', 'A Japanese legend with the 2JZ engine. For photo shoots, special days and true driving fans.') },
    { id: 'c4', brand: 'Hyundai', model: 'Accent', year: 2023, category: 'economy', body: 'sedan', transmission: 'auto', fuel: 'petrol', seats: 5, price: 13000, color: '#1E3A5F', branchId: 'b1', image: '', available: true, features: ['ac', 'bluetooth', 'camera'],
      desc: D('Компактный седан с низким расходом топлива. Удобно забрать прямо в аэропорту.', 'Жанармайды аз жұмсайтын ықшам седан. Әуежайдан бірден алуға ыңғайлы.', 'Compact sedan with low fuel consumption. Pick it up right at the airport.') },
    { id: 'c5', brand: 'Kia', model: 'Rio X', year: 2022, category: 'economy', body: 'hatch', transmission: 'auto', fuel: 'petrol', seats: 5, price: 13500, color: '#F5F5F5', branchId: 'b5', image: '', available: true, features: ['ac', 'bluetooth', 'carplay'],
      desc: D('Городской хэтчбек с повышенным клиренсом — легко парковаться и не страшны бордюры.', 'Клиренсі биік қалалық хэтчбек — тұраққа қою оңай, жиектастардан қорықпайсыз.', 'City hatchback with raised clearance — easy to park and not afraid of curbs.') },
    { id: 'c6', brand: 'Hyundai', model: 'Sonata', year: 2023, category: 'comfort', body: 'sedan', transmission: 'auto', fuel: 'petrol', seats: 5, price: 24000, color: '#2B2B2E', branchId: 'b2', image: '', available: true, features: ['ac', 'camera', 'carplay', 'heated', 'cruise'],
      desc: D('Просторный седан комфорт-класса с современным дизайном и богатой комплектацией.', 'Заманауи дизайны мен бай жабдықталған кең жайлы седан.', 'Spacious comfort-class sedan with modern design and rich equipment.') },
    { id: 'c7', brand: 'Kia', model: 'Sportage', year: 2023, category: 'crossover', body: 'crossover', transmission: 'auto', fuel: 'petrol', seats: 5, price: 22000, color: '#4A5A4F', branchId: 'b3', image: '', available: true, features: ['ac', 'camera', 'carplay', 'awd', 'heated'],
      desc: D('Полноприводный кроссовер — уверенно на серпантине до Шымбулака и в городе.', 'Толық жетекті кроссовер — Шымбұлаққа апаратын серпантинде де, қалада да сенімді.', 'AWD crossover — confident on the Shymbulak serpentine and in the city.') },
    { id: 'c8', brand: 'Hyundai', model: 'Tucson', year: 2022, category: 'crossover', body: 'crossover', transmission: 'auto', fuel: 'petrol', seats: 5, price: 23000, color: '#8A8F96', branchId: 'b1', image: '', available: true, features: ['ac', 'camera', 'awd', 'cruise', 'navi'],
      desc: D('Комфортный кроссовер для семьи и поездок за город на выходные.', 'Отбасы мен демалыс күндері қала сыртына шығуға арналған жайлы кроссовер.', 'Comfortable crossover for families and weekend trips out of town.') },
    { id: 'c9', brand: 'Chery', model: 'Tiggo 7 Pro', year: 2024, category: 'crossover', body: 'crossover', transmission: 'auto', fuel: 'petrol', seats: 5, price: 18000, color: '#C8102E', branchId: 'b5', image: '', available: true, features: ['ac', 'camera', 'carplay', 'sunroof'],
      desc: D('Новый кроссовер с панорамной крышей и большим экраном. Отличное соотношение цены и комфорта.', 'Панорамалық төбесі мен үлкен экраны бар жаңа кроссовер. Баға мен жайлылықтың тамаша үйлесімі.', 'New crossover with a panoramic roof and a big screen. Great value for comfort.') },
    { id: 'c10', brand: 'Toyota', model: 'Land Cruiser Prado', year: 2022, category: 'suv', body: 'suv', transmission: 'auto', fuel: 'petrol', seats: 7, price: 45000, color: '#1C1C1E', branchId: 'b4', image: '', available: true, features: ['ac', 'camera', 'awd', 'leather', 'navi', 'heated'],
      desc: D('Настоящий внедорожник для Кольсая, Чарына и горных дорог. 7 мест — для большой компании.', 'Көлсай, Шарын және тау жолдарына арналған нағыз жолтабмас. 7 орын — үлкен топқа.', 'A true off-roader for Kolsai, Charyn and mountain roads. 7 seats for a big group.') },
    { id: 'c11', brand: 'Toyota', model: 'Land Cruiser 300', year: 2024, category: 'premium', body: 'suv', transmission: 'auto', fuel: 'petrol', seats: 7, price: 80000, color: '#F2F2F2', branchId: 'b2', image: '', available: true, features: ['ac', 'camera', 'awd', 'leather', 'navi', 'heated', 'sunroof', 'cruise'],
      desc: D('Премиальный флагман: максимум комфорта, статуса и проходимости.', 'Премиум флагман: жайлылық, мәртебе және өтімділік барынша жоғары.', 'Premium flagship: maximum comfort, status and off-road capability.') },
    { id: 'c12', brand: 'Lexus', model: 'ES 250', year: 2023, category: 'premium', body: 'sedan', transmission: 'auto', fuel: 'hybrid', seats: 5, price: 42000, color: '#5B1A1A', branchId: 'b2', image: '', available: true, features: ['ac', 'camera', 'leather', 'heated', 'cruise', 'carplay'],
      desc: D('Премиальный седан с гибридной установкой — тишина, мягкость и экономия.', 'Гибридті премиум седан — тыныштық, жұмсақ жүріс және үнемділік.', 'Premium hybrid sedan — silence, smooth ride and efficiency.') },
    { id: 'c13', brand: 'Haval', model: 'Jolion', year: 2024, category: 'crossover', body: 'crossover', transmission: 'auto', fuel: 'petrol', seats: 5, price: 17000, color: '#3D7BBF', branchId: 'b3', image: '', available: true, features: ['ac', 'camera', 'carplay'],
      desc: D('Доступный и современный кроссовер для города и коротких поездок в горы.', 'Қала мен тауға қысқа сапарларға арналған қолжетімді заманауи кроссовер.', 'Affordable modern crossover for the city and short trips to the mountains.') },
    { id: 'c14', brand: 'Volkswagen', model: 'Polo', year: 2021, category: 'economy', body: 'sedan', transmission: 'manual', fuel: 'petrol', seats: 5, price: 11000, color: '#9AA0A6', branchId: 'b5', image: '', available: true, features: ['ac', 'bluetooth'],
      desc: D('Самый бюджетный вариант на механике — для тех, кто любит контроль.', 'Механикадағы ең үнемді нұсқа — бақылауды ұнататындарға.', 'The most budget-friendly manual car — for those who like control.') },
  ];

  const R = (ru, kk, en) => ({ ru, kk, en });
  const routes = [
    { id: 'r1', name: R('Медеу и Шымбулак', 'Медеу және Шымбұлақ', 'Medeu & Shymbulak'), distance: 25, hours: 1, difficulty: 'easy', body: 'crossover',
      desc: R('Самый известный горный маршрут: высокогорный каток Медеу и курорт Шымбулак.', 'Ең танымал тау бағыты: Медеу биік таулы мұз айдыны және Шымбұлақ курорты.', 'The most famous mountain route: Medeu high-altitude rink and Shymbulak resort.') },
    { id: 'r2', name: R('Большое Алматинское озеро', 'Үлкен Алматы көлі', 'Big Almaty Lake'), distance: 30, hours: 1.5, difficulty: 'medium', body: 'crossover',
      desc: R('Бирюзовое озеро на высоте 2500 м. Дорога местами крутая — берите кроссовер.', '2500 м биіктіктегі көгілдір көл. Жол кей жерде тік — кроссовер алыңыз.', 'A turquoise lake at 2,500 m. The road is steep in places — take a crossover.') },
    { id: 'r3', name: R('Озёра Кольсай и Каинды', 'Көлсай және Қайыңды көлдері', 'Kolsai & Kaindy Lakes'), distance: 300, hours: 5, difficulty: 'hard', body: 'suv',
      desc: R('Жемчужина Северного Тянь-Шаня и затопленный лес Каинды. Нужен внедорожник.', 'Солтүстік Тянь-Шаньның інжу-маржаны және Қайыңдының су басқан орманы. Жолтабмас керек.', 'The pearl of the Northern Tien Shan and the sunken forest of Kaindy. An SUV is needed.') },
    { id: 'r4', name: R('Чарынский каньон', 'Шарын шатқалы', 'Charyn Canyon'), distance: 200, hours: 3.5, difficulty: 'medium', body: 'suv',
      desc: R('«Младший брат» Гранд-Каньона и Долина замков. Отличная поездка на один день.', 'Гранд-Каньонның «інісі» және Қамалдар аңғары. Бір күндік керемет сапар.', 'The "little brother" of the Grand Canyon and the Valley of Castles. A great day trip.') },
    { id: 'r5', name: R('Озеро Иссык', 'Есік көлі', 'Issyk Lake'), distance: 75, hours: 1.5, difficulty: 'easy', body: 'sedan',
      desc: R('Живописное горное озеро недалеко от города Есик. Дорога хорошая — подойдёт седан.', 'Есік қаласы маңындағы көркем тау көлі. Жол жақсы — седан да жарайды.', 'A scenic mountain lake near Yesik town. Good road — a sedan will do.') },
    { id: 'r6', name: R('Тургеньские водопады', 'Түрген сарқырамалары', 'Turgen Waterfalls'), distance: 90, hours: 2, difficulty: 'medium', body: 'crossover',
      desc: R('Водопады Медвежий и Бозтал, плато Ассы и обсерватория.', 'Медвежий және Бозтал сарқырамалары, Асы жайлауы және обсерватория.', 'Bear and Boztal waterfalls, Assy plateau and the observatory.') },
  ];

  const bookings = [
    { id: 'k1', userId: 'u3', carId: 'c7', from: day(-40), to: day(-37), pickupBranchId: 'b3', returnBranchId: 'b3', extras: ['insurance'], days: 3, total: 75000, status: 'completed', paymentStatus: 'paid', paymentMethod: 'kaspi', createdAt: ago(45) },
    { id: 'k2', userId: 'u3', carId: 'c1', from: day(-1), to: day(2), pickupBranchId: 'b1', returnBranchId: 'b2', extras: [], days: 3, total: 84000, status: 'active', paymentStatus: 'paid', paymentMethod: 'card', createdAt: ago(5) },
    { id: 'k3', userId: 'u4', carId: 'c10', from: day(5), to: day(9), pickupBranchId: 'b4', returnBranchId: 'b4', extras: ['insurance', 'childSeat'], days: 4, total: 196000, status: 'pending', paymentStatus: 'unpaid', paymentMethod: 'cash', createdAt: ago(1) },
    { id: 'k4', userId: 'u4', carId: 'c2', from: day(-20), to: day(-15), pickupBranchId: 'b3', returnBranchId: 'b3', extras: [], days: 5, total: 60000, status: 'completed', paymentStatus: 'paid', paymentMethod: 'kaspi', createdAt: ago(25) },
    { id: 'k5', userId: 'u3', carId: 'c3', from: day(10), to: day(11), pickupBranchId: 'b2', returnBranchId: 'b2', extras: ['insurance'], days: 1, total: 70000, status: 'confirmed', paymentStatus: 'paid', paymentMethod: 'kaspi', createdAt: ago(2) },
  ];

  const payments = bookings.filter(b => b.paymentStatus === 'paid').map((b, i) => ({
    id: 'p' + (i + 1), bookingId: b.id, userId: b.userId, amount: b.total, method: b.paymentMethod, status: 'paid', createdAt: b.createdAt,
  }));

  const reviews = [
    { id: 'v1', userId: 'u3', carId: 'c7', rating: 5, text: 'Отличная машина, съездили на Шымбулак без проблем! Чистая и заправленная.', createdAt: ago(36) },
    { id: 'v2', userId: 'u4', carId: 'c2', rating: 4, text: 'Экономичная и простая. Выдали быстро, рекомендую.', createdAt: ago(14) },
    { id: 'v3', userId: 'u3', carId: 'c1', rating: 5, text: 'Camry 75 — это любовь. Встретили прямо в аэропорту.', createdAt: ago(1) },
    { id: 'v4', userId: 'u4', carId: 'c10', rating: 5, text: 'Prado прошёл до Кольсая как по асфальту.', createdAt: ago(70) },
  ];

  const notifications = [
    { id: 'n1', userId: 'u3', key: 'n_welcome', vars: {}, read: true, createdAt: ago(60) },
    { id: 'n2', userId: 'u3', key: 'n_status', vars: { car: 'Toyota Camry 75', status: 'active' }, read: false, createdAt: ago(1) },
    { id: 'n3', userId: 'u1', key: 'n_admin_new', vars: { car: 'Toyota Land Cruiser Prado', user: 'Данияр Ахметов' }, read: false, createdAt: ago(1) },
    { id: 'n4', userId: 'u2', key: 'n_admin_new', vars: { car: 'Toyota Land Cruiser Prado', user: 'Данияр Ахметов' }, read: false, createdAt: ago(1) },
  ];

  const favorites = [{ id: 'f1', userId: 'u3', carId: 'c3' }, { id: 'f2', userId: 'u3', carId: 'c10' }];

  return { version: 1, seq: 100, users, cars, branches, routes, bookings, payments, reviews, notifications, favorites };
}

export async function initDB() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) db = JSON.parse(raw);
  } catch (e) { db = null; }
  if (!db || !db.cars) {
    db = await seed();
    save();
  }
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
    return true;
  } catch (e) {
    console.error('Storage error', e);
    return false;
  }
}

export async function resetDB() {
  db = await seed();
  save();
}

export const all = (table) => db[table];
export const get = (table, id) => db[table].find(x => x.id === id);
export const where = (table, fn) => db[table].filter(fn);

export function insert(table, obj) {
  const prefix = { users: 'u', cars: 'c', branches: 'b', routes: 'r', bookings: 'k', payments: 'p', reviews: 'v', notifications: 'n', favorites: 'f' }[table] || 'x';
  db.seq += 1;
  const row = { id: prefix + db.seq, createdAt: new Date().toISOString(), ...obj };
  db[table].push(row);
  save();
  return row;
}

export function update(table, id, patch) {
  const row = get(table, id);
  if (!row) return null;
  Object.assign(row, patch);
  save();
  return row;
}

export function remove(table, id) {
  const i = db[table].findIndex(x => x.id === id);
  if (i >= 0) db[table].splice(i, 1);
  save();
}

export function removeWhere(table, fn) {
  db[table] = db[table].filter(x => !fn(x));
  save();
}

// ---------- Бизнес-логика ----------
export const EXTRAS = {
  insurance: 3000,  // КАСКО, в сутки
  childSeat: 1000,
  driver: 15000,
  delivery: 5000,   // разово
};

export function daysBetween(from, to) {
  const a = new Date(from + 'T00:00:00');
  const b = new Date(to + 'T00:00:00');
  return Math.max(0, Math.round((b - a) / 864e5));
}

export function calcPrice(car, from, to, extras = []) {
  const days = daysBetween(from, to);
  const base = car.price * days;
  let extrasSum = 0;
  for (const e of extras) extrasSum += e === 'delivery' ? EXTRAS[e] : (EXTRAS[e] || 0) * days;
  const discount = days >= 7 ? Math.round(base * 0.1) : 0;
  return { days, base, extrasSum, discount, total: base + extrasSum - discount };
}

const ACTIVE = ['pending', 'confirmed', 'active'];
export function isCarFree(carId, from, to, ignoreId) {
  return !db.bookings.some(b => b.carId === carId && b.id !== ignoreId && ACTIVE.includes(b.status) && from < b.to && to > b.from);
}

export function carRating(carId) {
  const rs = db.reviews.filter(r => r.carId === carId);
  if (!rs.length) return { avg: 0, count: 0 };
  return { avg: rs.reduce((s, r) => s + r.rating, 0) / rs.length, count: rs.length };
}

export function notify(userId, key, vars = {}) {
  return insert('notifications', { userId, key, vars, read: false });
}

export function notifyStaff(key, vars = {}) {
  db.users.filter(u => u.role === 'admin' || u.role === 'manager').forEach(u => notify(u.id, key, vars));
}
