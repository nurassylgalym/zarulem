-- ZaRul'em: схема базы данных PostgreSQL.
-- 9 таблиц = 9 сущностей ER-диаграммы. PK — текстовый id ('u1', 'c15'...), FK — связи между таблицами.
-- Скрипт идемпотентный: сервер выполняет его при каждом запуске.

CREATE TABLE IF NOT EXISTS users (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL UNIQUE,
  phone       TEXT,
  city        TEXT,
  bio         TEXT,
  avatar      TEXT,                       -- картинка в виде data URL
  role        TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'manager', 'admin')),
  pass_hash   TEXT NOT NULL,              -- SHA-256 с солью, пароль в открытом виде не хранится
  blocked     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS branches (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  address     TEXT,
  hours       TEXT,
  phone       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cars (
  id           TEXT PRIMARY KEY,
  branch_id    TEXT REFERENCES branches(id) ON DELETE SET NULL,
  brand        TEXT NOT NULL,
  model        TEXT NOT NULL,
  year         INTEGER,
  category     TEXT NOT NULL,
  body         TEXT,
  transmission TEXT,
  fuel         TEXT,
  seats        INTEGER,
  price        INTEGER NOT NULL CHECK (price > 0),   -- тенге в сутки
  color        TEXT,
  image        TEXT,
  available    BOOLEAN NOT NULL DEFAULT TRUE,
  features     TEXT[] NOT NULL DEFAULT '{}',
  description  JSONB,                                 -- {"ru": ..., "kk": ..., "en": ...}
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS routes (
  id          TEXT PRIMARY KEY,
  name        JSONB NOT NULL,
  distance    INTEGER,
  hours       NUMERIC(4, 1),
  difficulty  TEXT CHECK (difficulty IN ('easy', 'medium', 'hard')),
  body        TEXT,                       -- рекомендуемый тип кузова
  description JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bookings (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  car_id            TEXT NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
  pickup_branch_id  TEXT REFERENCES branches(id) ON DELETE SET NULL,
  return_branch_id  TEXT REFERENCES branches(id) ON DELETE SET NULL,
  date_from         DATE NOT NULL,
  date_to           DATE NOT NULL,
  extras            TEXT[] NOT NULL DEFAULT '{}',
  days              INTEGER,
  total             INTEGER NOT NULL,
  status            TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'active', 'completed', 'cancelled')),
  payment_status    TEXT NOT NULL DEFAULT 'unpaid',
  payment_method    TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (date_to > date_from)
);

CREATE TABLE IF NOT EXISTS payments (
  id          TEXT PRIMARY KEY,
  booking_id  TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount      INTEGER NOT NULL,
  method      TEXT NOT NULL,
  status      TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reviews (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  car_id      TEXT NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
  rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  text        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key         TEXT NOT NULL,              -- ключ перевода текста уведомления
  vars        JSONB NOT NULL DEFAULT '{}',
  read        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS favorites (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  car_id      TEXT NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, car_id)
);
