import { request, RequestError } from './api.js';

// Staff bearer and profile live only in memory. Reloading requires sign-in.
let session = null,
  expiryTimer = null,
  generation = 0;
function clear() {
  session = null;
  generation++;
  clearTimeout(expiryTimer);
  expiryTimer = null;
}
export function closeLocally() {
  clear();
}
export async function signIn(email, password) {
  clear();
  const epoch = generation;
  const data = await request('login', {
    body: {
      email,
      password
    }
  });
  const expires = new Date(data.expiresAt).getTime();
  if (!data.token || typeof data.token !== 'string' || !data.user || typeof data.user.email !== 'string' || !Number.isFinite(expires) || expires <= Date.now()) throw new RequestError('The server did not return a valid staff session.');
  if (epoch !== generation) throw new RequestError('Sign-in was cancelled.');
  session = {
    token: data.token,
    expiresAt: expires,
    user: data.user
  };
  expiryTimer = setTimeout(() => {
    clear();
    window.dispatchEvent(new Event('studio-expired'));
  }, Math.min(expires - Date.now(), 2147483647));
  return data.user;
}
export async function staffRequest(name, options = {}) {
  if (!session || session.expiresAt <= Date.now()) {
    clear();
    window.dispatchEvent(new Event('studio-expired'));
    throw new RequestError('Your session has expired.', 401);
  }
  const epoch = generation;
  try {
    const result = await request(name, {
      ...options,
      token: session.token
    });
    if (epoch !== generation) throw new RequestError('The session has closed.');
    return result;
  } catch (e) {
    if (epoch === generation && (e.status === 401 || e.status === 403)) {
      clear();
      window.dispatchEvent(new Event('studio-expired'));
    }
    throw e;
  }
}
export async function signOut() {
  const old = session;
  clear();
  if (old) {
    const r = await request('logout', {
      body: {},
      token: old.token
    });
    if (r.loggedOut !== true) throw new RequestError('Server sign-out could not be confirmed.');
  }
}
