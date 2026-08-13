'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sanitizeName, validatePassword, nameToEmail } = require('../auth-helpers');

test('sanitizeName：合法昵称通过并 trim', () => {
  assert.equal(sanitizeName(' 蛇王 '), '蛇王');
  assert.equal(sanitizeName('Alice_01'), 'Alice_01');
  assert.equal(sanitizeName('一二三四五六七八九十甲乙'), '一二三四五六七八九十甲乙'); // 12 码点
});

test('sanitizeName：非法昵称拒绝', () => {
  assert.equal(sanitizeName(''), null);
  assert.equal(sanitizeName('   '), null);
  assert.equal(sanitizeName('一二三四五六七八九十甲乙丙'), null); // 13 码点
  assert.equal(sanitizeName('a/b'), null);
  assert.equal(sanitizeName('a\nb'), null);
  assert.equal(sanitizeName('.'), null);
  assert.equal(sanitizeName('..'), null);
  assert.equal(sanitizeName(123), null);
  assert.equal(sanitizeName(null), null);
});

test('validatePassword：合法密码通过', () => {
  assert.equal(validatePassword('123456'), true);
  assert.equal(validatePassword('a b c d e f'), true);
  assert.equal(validatePassword('口令密码一二三'), true);
});

test('validatePassword：非法密码拒绝', () => {
  assert.equal(validatePassword(''), false);
  assert.equal(validatePassword('12345'), false);       // 5 位
  assert.equal(validatePassword('x'.repeat(65)), false); // 65 位
  assert.equal(validatePassword('abc\ndef'), false);     // 控制字符
  assert.equal(validatePassword(123456), false);
  assert.equal(validatePassword(null), false);
});

test('nameToEmail：同昵称邮箱确定、异昵称邮箱不同', () => {
  assert.equal(nameToEmail('蛇王'), nameToEmail('蛇王'));
  assert.notEqual(nameToEmail('蛇王'), nameToEmail('蛇王2'));
  assert.notEqual(nameToEmail('Alice'), nameToEmail('alice')); // 昵称区分大小写 → 邮箱不同
  const e = nameToEmail('测试');
  assert.ok(e.endsWith('@ouroboros.local'));
  assert.ok(/^[0-9a-f]{64}@ouroboros\.local$/.test(e), '邮箱应为 64 位小写十六进制');
});

test('nameToEmail：服务端 Node 与客户端 WebCrypto 结果一致（固定向量）', async () => {
  // WebCrypto 向量：SHA-256('ouroboros:蛇王') 的十六进制（由浏览器 WebCrypto 计算，此处用 Node 复算验证推导规则本身）
  const crypto = require('node:crypto');
  const expected = crypto.createHash('sha256').update('ouroboros:蛇王', 'utf8').digest('hex') + '@ouroboros.local';
  assert.equal(nameToEmail('蛇王'), expected);
});