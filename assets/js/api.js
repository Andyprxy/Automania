import { config } from './config.js';
export class RequestError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.status = status;
  }
}
export function connectionMode() {
  if (!['demo', 'test', 'production'].includes(config.mode)) throw new RequestError('The connection mode needs to be configured.');
  return config.mode;
}
function endpoint(name) {
  const mode = connectionMode();
  const base = config.bases[mode];
  if (mode === 'demo' || !base || !config.paths[name]) throw new RequestError('This connection has not been configured. Contact Automania by email or WhatsApp.');
  let root;
  try {
    root = new URL(base);
  } catch {
    throw new RequestError('The configured webhook address is invalid.');
  }
  const localTest = mode === 'test' && ['localhost', '127.0.0.1', '[::1]'].includes(root.hostname);
  if (root.username || root.password || root.search || root.hash || root.protocol !== 'https:' && !(localTest && root.protocol === 'http:')) {
    throw new RequestError('Use a secure webhook base address in the site configuration.');
  }
  return new URL(config.paths[name], root.href.replace(/\/?$/, '/'));
}
export async function request(name, {
  body,
  token,
  method = body === undefined ? 'GET' : 'POST'
} = {}) {
  const url = endpoint(name);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
  let response;
  let result;
  try {
    const headers = {
      Accept: 'application/json'
    };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      signal: controller.signal
    });
    result = await response.json().catch(() => null);
  } catch (error) {
    throw new RequestError(error.name === 'AbortError' ? 'The server took too long to reply. You can retry the same request.' : 'We could not reach the server. Check the connection and try again.');
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) {
    const messages = {
      400: 'The server could not validate the submitted fields.',
      401: 'Your sign-in is invalid or has expired.',
      403: 'Access to this operation was denied.',
      409: 'The record has already changed. Refresh the register before submitting a different version.',
      413: 'The submission exceeds the allowed size.',
      422: 'Review the submitted fields and try again.',
      429: 'Too many requests. Please wait before trying again.'
    };
    throw new RequestError(messages[response.status] || 'The server could not complete the request. Please try again.', response.status);
  }
  if (!result || typeof result !== 'object' || Array.isArray(result)) throw new RequestError('The server returned an unrecognised response.');
  return result;
}
export function uuid() {
  return crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (Number(c) ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> Number(c) / 4).toString(16));
}
