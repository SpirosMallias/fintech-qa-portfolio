'use strict';
/**
 * Minimal cookie session: random token -> customerId, kept in memory.
 * Cookie name matches ParaBank (Java servlet) so the framework behaves the same on both.
 */
const crypto = require('node:crypto');

const COOKIE = 'JSESSIONID';
const sessions = new Map();

function parseCookies(header = '') {
  return Object.fromEntries(
    header
      .split(';')
      .map((part) => part.trim().split('='))
      .filter(([k, v]) => k && v)
      .map(([k, v]) => [k, decodeURIComponent(v)])
  );
}

function getCustomerId(req) {
  const token = parseCookies(req.headers.cookie)[COOKIE];
  return token ? sessions.get(token) : undefined;
}

function start(res, customerId) {
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, customerId);
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax`);
}

function end(req, res) {
  const token = parseCookies(req.headers.cookie)[COOKIE];
  if (token) sessions.delete(token);
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function clearAll() {
  sessions.clear();
}

module.exports = { getCustomerId, start, end, clearAll };
