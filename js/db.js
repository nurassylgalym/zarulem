// Слой данных сайта. Две реализации с одинаковым интерфейсом:
//  - сервер (npm start): PostgreSQL через REST API (server/server.js);
//  - GitHub Pages: демо-копия в localStorage браузера.
// 9 сущностей = 9 таблиц: User, Branch, Car, Route, Booking, Payment, Review, Notification, Favorite.

const KEY = 'zarulem_db_v2'; // v2: расширенный автопарк + электро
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
    ...[
      ['Rolls-Royce', 'Phantom', 2023, 'premium', 'sedan', 'auto', 'petrol', 5, 350000, '#111114', 'b2', ['ac', 'camera', 'leather', 'heated', 'cruise', 'navi', 'sunroof'],
        D('Абсолютная роскошь: V12, «звёздное небо» в салоне и водитель по желанию. Для свадеб и VIP-встреч.', 'Шынайы сән-салтанат: V12, салондағы «жұлдызды аспан» және қалауыңызша жүргізуші. Той мен VIP кездесулерге.', 'Absolute luxury: V12, starlight headliner and an optional chauffeur. For weddings and VIP meetings.')],
      ['Nissan', 'Skyline GT-R R34', 1999, 'sport', 'coupe', 'manual', 'petrol', 4, 120000, '#2F4FA8', 'b2', ['ac', 'sport'],
        D('Культовый японский спорткар с мотором RB26 и полным приводом. Мечта любого JDM-фаната.', 'RB26 қозғалтқышы мен толық жетегі бар атақты жапон спорткары. Әрбір JDM жанкүйерінің арманы.', 'Iconic Japanese sports car with the RB26 engine and AWD. Every JDM fan’s dream.')],
      ['Lada', 'Priora', 2015, 'economy', 'sedan', 'manual', 'petrol', 5, 8000, '#E9E9EC', 'b5', ['ac'],
        D('Самый доступный автомобиль в парке. Простая, понятная и неприхотливая.', 'Автопарктегі ең қолжетімді көлік. Қарапайым, түсінікті әрі төзімді.', 'The most affordable car in the fleet. Simple, honest and unpretentious.')],
      ['Lexus', 'LX 570', 2020, 'premium', 'suv', 'auto', 'petrol', 7, 70000, '#2B2B2E', 'b4', ['ac', 'camera', 'awd', 'leather', 'navi', 'heated', 'sunroof'],
        D('Роскошный внедорожник с V8: комфорт премиум-седана и проходимость для гор.', 'V8 қозғалтқышы бар сәнді жолтабмас: премиум седанның жайлылығы және тауға жарамды өтімділік.', 'Luxury V8 SUV: the comfort of a premium sedan with real mountain capability.')],
      ['Lexus', 'IS 350', 2018, 'business', 'sedan', 'auto', 'petrol', 5, 35000, '#8B1E2A', 'b3', ['ac', 'camera', 'leather', 'heated', 'sport'],
        D('Спортивный бизнес-седан с атмосферным V6 и задним приводом.', 'Атмосфералық V6 пен артқы жетегі бар спорттық бизнес-седан.', 'Sporty business sedan with a naturally aspirated V6 and rear-wheel drive.')],
      ['Haval', 'M6', 2023, 'crossover', 'crossover', 'auto', 'petrol', 5, 15000, '#F2F2F2', 'b1', ['ac', 'camera', 'bluetooth'],
        D('Просторный и недорогой кроссовер — практичный выбор для семьи.', 'Кең әрі арзан кроссовер — отбасыға тиімді таңдау.', 'Spacious and affordable crossover — a practical family choice.')],
      ['Toyota', 'Camry 70', 2020, 'business', 'sedan', 'auto', 'petrol', 5, 22000, '#1C1C1E', 'b1', ['ac', 'camera', 'carplay', 'leather', 'cruise'],
        D('Проверенная классика бизнес-класса: надёжная, комфортная и вместительная.', 'Бизнес-кластың сыннан өткен классикасы: сенімді, жайлы және кең.', 'Proven business-class classic: reliable, comfortable and roomy.')],
      ['Ferrari', 'F40', 1990, 'sport', 'coupe', 'manual', 'petrol', 2, 500000, '#E10600', 'b2', ['sport'],
        D('Коллекционная легенда Ferrari с битурбо V8. Только для опытных водителей, с депозитом.', 'Битурбо V8 бар Ferrari-дің коллекциялық аңызы. Тек тәжірибелі жүргізушілерге, депозитпен.', 'Collector’s Ferrari legend with a twin-turbo V8. Experienced drivers only, deposit required.')],
      ['Mercedes-Benz', 'S-Class', 2022, 'premium', 'sedan', 'auto', 'petrol', 5, 120000, '#1C1C1E', 'b2', ['ac', 'camera', 'leather', 'heated', 'cruise', 'navi', 'sunroof', 'carplay'],
        D('Эталон представительского седана: массаж, тишина и все технологии Mercedes.', 'Өкілдік седанның эталоны: массаж, тыныштық және Mercedes-тің барлық технологиялары.', 'The benchmark executive sedan: massage seats, silence and every Mercedes technology.')],
      ['Mercedes-Benz', 'G-Class', 2021, 'premium', 'suv', 'auto', 'petrol', 5, 150000, '#2B2B2E', 'b4', ['ac', 'camera', 'awd', 'leather', 'navi', 'heated'],
        D('Легендарный «Гелендваген»: три блокировки, статус и харизма.', 'Аңызға айналған «Гелендваген»: үш бұғаттау, мәртебе және харизма.', 'The legendary G-Wagon: three locking diffs, status and charisma.')],
      ['Mercedes-Benz', 'CLS', 2020, 'business', 'sedan', 'auto', 'petrol', 5, 55000, '#7A7F87', 'b3', ['ac', 'camera', 'leather', 'heated', 'cruise'],
        D('Четырёхдверное купе с элегантным силуэтом и мягким ходом.', 'Талғампаз сұлбасы мен жұмсақ жүрісі бар төрт есікті купе.', 'Four-door coupe with an elegant silhouette and a smooth ride.')],
      ['Cadillac', 'Escalade', 2022, 'premium', 'suv', 'auto', 'petrol', 7, 110000, '#111114', 'b1', ['ac', 'camera', 'awd', 'leather', 'navi', 'heated', 'sunroof'],
        D('Огромный американский люкс-внедорожник на 7 мест. Встреча гостей в аэропорту с размахом.', '7 орындық алып американдық люкс жолтабмас. Қонақтарды әуежайда салтанатпен қарсы алу үшін.', 'A huge 7-seat American luxury SUV. Meet your guests at the airport in style.')],
      ['Lamborghini', 'Urus', 2022, 'sport', 'suv', 'auto', 'petrol', 5, 300000, '#F2B705', 'b2', ['ac', 'camera', 'awd', 'leather', 'sport', 'navi'],
        D('Суперкар в кузове внедорожника: 650 л.с. и разгон до сотни за 3,6 секунды.', 'Жолтабмас кузовындағы суперкар: 650 а.к. және жүзге дейін 3,6 секундта.', 'A supercar in SUV form: 650 hp and 0–100 km/h in 3.6 seconds.')],
      ['Lamborghini', 'Aventador', 2020, 'sport', 'coupe', 'auto', 'petrol', 2, 450000, '#3FA34D', 'b2', ['ac', 'leather', 'sport'],
        D('Флагманский V12 Lamborghini. Двери-«ножницы» и звук, который не забыть.', 'Lamborghini-дің V12 флагманы. «Қайшы» есіктер және ұмытылмас дыбыс.', 'Lamborghini’s V12 flagship. Scissor doors and a sound you won’t forget.')],
      ['Porsche', '911 Carrera', 2022, 'sport', 'coupe', 'auto', 'petrol', 4, 200000, '#C9CDD2', 'b2', ['ac', 'camera', 'leather', 'sport', 'navi'],
        D('Икона среди спорткаров: идеальная управляемость и на треке, и в городе.', 'Спорткарлар арасындағы икона: тректе де, қалада да мінсіз басқарылады.', 'The sports car icon: perfect handling on track and in the city.')],
      ['Porsche', 'Cayenne', 2022, 'premium', 'suv', 'auto', 'petrol', 5, 95000, '#1E3A5F', 'b4', ['ac', 'camera', 'awd', 'leather', 'navi', 'heated', 'sport'],
        D('Спортивный премиум-внедорожник — быстрый на трассе и уверенный в горах.', 'Спорттық премиум жолтабмас — трассада жылдам, тауда сенімді.', 'Sporty premium SUV — fast on the highway and confident in the mountains.')],
      ['Honda', 'NSX', 1991, 'sport', 'coupe', 'manual', 'petrol', 2, 120000, '#C8102E', 'b3', ['ac', 'sport'],
        D('Японский суперкар 1991 года с алюминиевым кузовом, доведённый при участии Айртона Сенны.', 'Айртон Сеннаның қатысуымен жетілдірілген, алюминий кузовты 1991 жылғы жапон суперкары.', 'A 1991 Japanese supercar with an aluminium body, fine-tuned with Ayrton Senna’s input.')],
      ['Chevrolet', 'Corvette C8', 2021, 'sport', 'coupe', 'auto', 'petrol', 2, 160000, '#F2B705', 'b2', ['ac', 'camera', 'leather', 'sport'],
        D('Первый среднемоторный Corvette: V8 за спиной и характер настоящего суперкара.', 'Алғашқы ортақозғалтқышты Corvette: арқаңызда V8 және нағыз суперкар мінезі.', 'The first mid-engine Corvette: a V8 behind you and true supercar character.')],
      ['Dodge', 'Challenger', 2020, 'sport', 'coupe', 'auto', 'petrol', 5, 60000, '#E35205', 'b3', ['ac', 'camera', 'leather', 'sport'],
        D('Американский маслкар с мощным V8 — громкий, брутальный и харизматичный.', 'Қуатты V8 бар американдық маслкар — қатты, қатал әрі харизмалы.', 'American muscle car with a big V8 — loud, brutal and charismatic.')],
      ['Ford', 'Mustang', 2021, 'sport', 'coupe', 'auto', 'petrol', 4, 55000, '#1E4FA0', 'b1', ['ac', 'camera', 'carplay', 'sport'],
        D('Легендарный «пони-кар»: V8, яркий дизайн и драйв по Капшагайской трассе.', 'Аңызға айналған «пони-кар»: V8, жарқын дизайн және Қапшағай трассасында драйв.', 'The legendary pony car: V8, bold design and fun on the Kapshagay highway.')],
      // Электро
      ['Tesla', 'Model 3', 2023, 'electric', 'sedan', 'auto', 'electric', 5, 30000, '#F2F2F2', 'b2', ['ac', 'camera', 'navi', 'heated', 'cruise'],
        D('Электроседан с автопилотом и запасом хода до 500 км. Зарядка в филиале бесплатно.', 'Автопилоты бар, 500 км-ге дейін жүретін электроседан. Филиалда зарядтау тегін.', 'Electric sedan with Autopilot and up to 500 km of range. Free charging at our branch.')],
      ['Tesla', 'Model Y', 2023, 'electric', 'crossover', 'auto', 'electric', 5, 35000, '#1E3A5F', 'b3', ['ac', 'camera', 'awd', 'navi', 'heated', 'sunroof'],
        D('Полноприводный электрокроссовер с панорамной крышей — тихо и мощно.', 'Панорамалық төбесі бар толық жетекті электрокроссовер — тыныш әрі қуатты.', 'AWD electric crossover with a panoramic roof — quiet and powerful.')],
      ['Porsche', 'Taycan', 2022, 'electric', 'sedan', 'auto', 'electric', 4, 140000, '#5B6B7A', 'b2', ['ac', 'camera', 'leather', 'sport', 'navi', 'heated'],
        D('Электрический спорткар Porsche: мгновенная тяга и разгон за 3,2 секунды.', 'Porsche электр спорткары: лезде тарту күші және 3,2 секундта үдеу.', 'Porsche’s electric sports car: instant torque and 0–100 in 3.2 seconds.')],
      ['BYD', 'Han', 2024, 'electric', 'sedan', 'auto', 'electric', 5, 26000, '#8B1E2A', 'b1', ['ac', 'camera', 'leather', 'navi', 'heated', 'carplay'],
        D('Китайский электроседан бизнес-класса с богатым оснащением и большим запасом хода.', 'Бай жабдықталған, ұзақ жүретін бизнес-кластағы қытайлық электроседан.', 'Chinese business-class electric sedan with rich equipment and long range.')],
      ['Zeekr', '001', 2024, 'electric', 'hatch', 'auto', 'electric', 5, 38000, '#3A3A3D', 'b3', ['ac', 'camera', 'awd', 'leather', 'navi', 'sunroof'],
        D('Стильный электро-лифтбек с полным приводом и мощностью более 500 л.с.', 'Толық жетекті, қуаты 500 а.к.-тан асатын стильді электролифтбек.', 'Stylish AWD electric liftback with over 500 hp.')],
      ['Mercedes-Benz', 'EQS', 2023, 'electric', 'sedan', 'auto', 'electric', 5, 115000, '#C9CDD2', 'b2', ['ac', 'camera', 'leather', 'heated', 'navi', 'cruise', 'sunroof'],
        D('Флагманский электроседан Mercedes с экраном Hyperscreen во всю панель.', 'Бүкіл панельді алатын Hyperscreen экраны бар Mercedes электр флагманы.', 'Mercedes’ flagship electric sedan with the dash-wide Hyperscreen.')],
    ].map(([brand, model, year, category, body, transmission, fuel, seats, price, color, branchId, features, desc], i) =>
      ({ id: 'c' + (15 + i), brand, model, year, category, body, transmission, fuel, seats, price, color, branchId, image: '', available: true, features, desc })),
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

export { seed as seedData }; // сервер берёт отсюда те же стартовые данные

// ---------- Режим работы ----------
// server: сайт открыт через `npm start` — данные в PostgreSQL, изменения уходят в REST API.
// local:  GitHub Pages (без сервера) — данные в localStorage браузера.
let mode = 'local';
const TOKEN = 'zarulem_token';
export const isServer = () => mode === 'server';
export const getToken = () => { try { return localStorage.getItem(TOKEN); } catch (e) { return null; } };
export const setToken = (tok) => { try { tok ? localStorage.setItem(TOKEN, tok) : localStorage.removeItem(TOKEN); } catch (e) {} };

export async function api(method, path, body) {
  const tok = getToken();
  const r = await fetch('api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || r.statusText);
  return data;
}

// Записи в базу идут строго по очереди (бронь раньше платежа и т.д.).
let queue = Promise.resolve();
function send(method, path, body) {
  if (mode !== 'server') return;
  queue = queue.then(() => api(method, path, body)).catch(err => {
    console.error('DB write failed:', method, path, err.message);
    window.dispatchEvent(new CustomEvent('zr:db-error', { detail: err.message }));
  });
}

async function loadFromServer() {
  if (location.protocol === 'file:' || location.hostname.endsWith('github.io')) return null;
  try {
    const r = await fetch('api/db', { cache: 'no-store' });
    if (!r.ok) return null;
    const data = await r.json();
    return data && data.users ? data : null;
  } catch (e) { return null; }
}

export async function initDB() {
  const remote = await loadFromServer();
  if (remote) { db = remote; mode = 'server'; return; }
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
  if (mode === 'server') return true;
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
    return true;
  } catch (e) {
    console.error('Storage error', e);
    return false;
  }
}

export async function resetDB() {
  if (mode === 'server') {
    await queue;
    await api('POST', 'reset');
    db = await loadFromServer();
    return;
  }
  db = await seed();
  save();
}

export const all = (table) => db[table];
export const get = (table, id) => db[table].find(x => x.id === id);
export const where = (table, fn) => db[table].filter(fn);

export function nextId(table) {
  const prefix = { users: 'u', cars: 'c', branches: 'b', routes: 'r', bookings: 'k', payments: 'p', reviews: 'v', notifications: 'n', favorites: 'f' }[table] || 'x';
  db.seq += 1;
  return prefix + db.seq;
}

// Добавить в локальную копию строку, которую уже создал сервер (регистрация).
export function adopt(table, row) {
  if (row && !get(table, row.id)) db[table].push(row);
}

export function insert(table, obj) {
  const row = { id: nextId(table), createdAt: new Date().toISOString(), ...obj };
  db[table].push(row);
  save();
  send('POST', table, row);
  return row;
}

export function update(table, id, patch) {
  const row = get(table, id);
  if (!row) return null;
  Object.assign(row, patch);
  save();
  send('PATCH', `${table}/${id}`, patch);
  return row;
}

export function remove(table, id) {
  const i = db[table].findIndex(x => x.id === id);
  if (i >= 0) db[table].splice(i, 1);
  save();
  send('DELETE', `${table}/${id}`);
}

export function removeWhere(table, fn) {
  const gone = db[table].filter(fn);
  db[table] = db[table].filter(x => !fn(x));
  save();
  gone.forEach(x => send('DELETE', `${table}/${x.id}`));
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
