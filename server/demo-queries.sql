-- ZaRul'em: запросы для показа базы в pgAdmin (Query Tool).
-- Выделите нужный запрос и нажмите F5 (Execute).

-- 1. Девять таблиц и количество строк в каждой (9 таблиц = 9 сущностей ER-диаграммы)
SELECT 'users' AS table_name, count(*) FROM users
UNION ALL SELECT 'branches', count(*) FROM branches
UNION ALL SELECT 'cars', count(*) FROM cars
UNION ALL SELECT 'routes', count(*) FROM routes
UNION ALL SELECT 'bookings', count(*) FROM bookings
UNION ALL SELECT 'payments', count(*) FROM payments
UNION ALL SELECT 'reviews', count(*) FROM reviews
UNION ALL SELECT 'notifications', count(*) FROM notifications
UNION ALL SELECT 'favorites', count(*) FROM favorites;

-- 2. Пользователи и роли (пароль хранится только как хэш SHA-256)
SELECT id, name, email, role, blocked, left(pass_hash, 16) || '...' AS pass_hash
FROM users ORDER BY length(id), id;

-- 3. Последние бронирования: JOIN по внешним ключам user_id и car_id
SELECT b.id, u.name AS client, c.brand || ' ' || c.model AS car,
       b.date_from, b.date_to, b.total, b.status, b.payment_status
FROM bookings b
JOIN users u ON u.id = b.user_id
JOIN cars  c ON c.id = b.car_id
ORDER BY b.created_at DESC
LIMIT 10;

-- 4. Последние добавленные машины (после «Добавить авто» в админ-панели)
SELECT id, brand, model, category, price, branch_id, created_at
FROM cars ORDER BY created_at DESC LIMIT 5;

-- 5. Платежи вместе с бронью
SELECT p.id, p.booking_id, p.amount, p.method, p.status, p.created_at
FROM payments p ORDER BY p.created_at DESC LIMIT 10;

-- 6. Все внешние ключи базы: какая таблица на какую ссылается
SELECT tc.table_name, kcu.column_name, ccu.table_name AS references_table
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu ON kcu.constraint_name = tc.constraint_name
JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
ORDER BY tc.table_name, kcu.column_name;
