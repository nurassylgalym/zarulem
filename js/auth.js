import { all, get, insert, update, hash, notify, isServer, api, setToken, nextId, adopt } from './db.js';
import { t } from './i18n.js';

const SESSION = 'zarulem_session';

export function currentUser() {
  let id = null;
  try { id = localStorage.getItem(SESSION); } catch (e) {}
  return id ? get('users', id) || null : null;
}

export const isAdmin = (u = currentUser()) => !!u && u.role === 'admin';
export const isStaff = (u = currentUser()) => !!u && (u.role === 'admin' || u.role === 'manager');

function setSession(id) {
  try { id ? localStorage.setItem(SESSION, id) : localStorage.removeItem(SESSION); } catch (e) {}
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Ошибки сервера приходят ключами перевода (errLogin, errBlocked...).
const serverCall = async (fn) => {
  try { return await fn(); } catch (e) { throw new Error(t(e.message)); }
};

export async function login(email, password) {
  const e = String(email).trim().toLowerCase();
  if (isServer()) {
    // Пароль проверяет сервер: хэши паролей в браузер не попадают.
    const res = await serverCall(() => api('POST', 'login', { email: e, password }));
    setToken(res.token);
    adopt('users', res.user);
    setSession(res.user.id);
    return get('users', res.user.id);
  }
  const user = all('users').find(u => u.email.toLowerCase() === e);
  if (!user || user.passHash !== await hash(password)) throw new Error(t('errLogin'));
  if (user.blocked) throw new Error(t('errBlocked'));
  setSession(user.id);
  return user;
}

export async function register({ name, email, phone, password }) {
  const e = String(email).trim().toLowerCase();
  if (all('users').some(u => u.email.toLowerCase() === e)) throw new Error(t('errEmailTaken'));
  if (isServer()) {
    const res = await serverCall(() => api('POST', 'register', {
      id: nextId('users'), notificationId: nextId('notifications'), name: name.trim(), email: e, phone: phone.trim(), password,
    }));
    adopt('users', res.user);
    adopt('notifications', res.notification);
    setToken(res.token);
    setSession(res.user.id);
    return get('users', res.user.id);
  }
  const user = insert('users', {
    name: name.trim(), email: e, phone: phone.trim(), city: 'Алматы', bio: '', avatar: '',
    role: 'user', passHash: await hash(password),
  });
  notify(user.id, 'n_welcome');
  setSession(user.id);
  return user;
}

export async function changePassword(user, oldPw, newPw) {
  if (isServer()) {
    await serverCall(() => api('POST', 'password', { oldPassword: oldPw, newPassword: newPw }));
    return;
  }
  if (user.passHash !== await hash(oldPw)) throw new Error(t('errOldPassword'));
  update('users', user.id, { passHash: await hash(newPw) });
}

export function logout() { setSession(null); setToken(null); }
