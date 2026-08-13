/* 衔尾蛇 · 账号辅助（纯函数，无第三方依赖，便于单测）
   昵称校验 / 密码校验 / 昵称→派生邮箱（Firebase Auth 用，邮箱仅内部使用）。 */
'use strict';

const crypto = require('crypto');

const MAX_NAME_LEN = 12;
const MIN_PASSWORD_LEN = 6;
const MAX_PASSWORD_LEN = 64;
const EMAIL_DOMAIN = '@ouroboros.local';
const EMAIL_PREFIX = 'ouroboros:';

function sanitizeName(raw) {
  if (typeof raw !== 'string') return null;
  const name = raw.trim();
  if (name.length === 0) return null;
  const cps = Array.from(name);
  if (cps.length < 1 || cps.length > MAX_NAME_LEN) return null;
  if (/[\/\u0000-\u001f\u007f]/.test(name)) return null;
  if (name === '.' || name === '..') return null;
  return name;
}

function validatePassword(pw) {
  if (typeof pw !== 'string') return false;
  const cps = Array.from(pw);
  if (cps.length < MIN_PASSWORD_LEN || cps.length > MAX_PASSWORD_LEN) return false;
  if (/[\u0000-\u001f\u007f]/.test(pw)) return false;
  return true;
}

/* 昵称 → 确定性派生邮箱：sha256('ouroboros:'+昵称) 的十六进制（小写）+ 固定域名。
   十六进制小写保证 Firebase Auth 对邮箱的大小写不敏感比较不会把不同昵称混为一谈；
   客户端 WebCrypto 用同样的 UTF-8 输入计算，结果一致。 */
function nameToEmail(name) {
  const h = crypto.createHash('sha256').update(EMAIL_PREFIX + name, 'utf8').digest('hex');
  return h + EMAIL_DOMAIN;
}

module.exports = {
  sanitizeName: sanitizeName,
  validatePassword: validatePassword,
  nameToEmail: nameToEmail,
  MAX_NAME_LEN: MAX_NAME_LEN,
  MIN_PASSWORD_LEN: MIN_PASSWORD_LEN,
  MAX_PASSWORD_LEN: MAX_PASSWORD_LEN
};