const { randomBytes, scryptSync, timingSafeEqual } = require('node:crypto');

function hash(password) {
  const salt = randomBytes(16).toString('hex');
  return 'scrypt$' + salt + '$' + scryptSync(password, salt, 64).toString('hex');
}

function verify(password, stored) {
  if (typeof password !== 'string' || !password || typeof stored !== 'string') return false;
  if (!stored.startsWith('scrypt$')) return password === stored;
  if (!/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/.test(stored)) return false;
  const [, salt, digest] = stored.split('$');
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(digest, 'hex'));
}

module.exports = { hash, verify };
