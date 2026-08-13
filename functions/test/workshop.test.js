'use strict';
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

/* getWorkshop / saveWorkshop 云端函数测试：注入 mock firebase-functions / firebase-admin */

class HttpsError extends Error {
  constructor(code, message, details) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

/* 内存版 Firestore 最小实现 */
function makeFirestore() {
  const store = new Map(); // 'col/id' -> data
  const ts = { _server: true };
  return {
    _store: store,
    _ts: ts,
    collection(name) {
      return {
        doc(id) {
          const key = name + '/' + id;
          return {
            async get() {
              const d = store.get(key);
              return { exists: !!d, data: () => (d ? JSON.parse(JSON.stringify(d)) : null) };
            },
            async set(data, opts) {
              if (opts && opts.merge) {
                const prev = store.get(key) || {};
                store.set(key, Object.assign({}, prev, JSON.parse(JSON.stringify(data))));
              } else {
                store.set(key, JSON.parse(JSON.stringify(data)));
              }
            }
          };
        }
      };
    }
  };
}

let firestore = makeFirestore();
const tokens = new Map(); // token -> uid
const mockFunctions = {
  region() { return { https: { onCall: (fn) => fn } }; },
  https: { HttpsError }
};
const mockAdmin = {
  initializeApp() {},
  firestore() { return firestore; },
  auth() {
    return {
      async verifyIdToken(tok) {
        if (tokens.has(tok)) return { uid: tokens.get(tok) };
        throw new Error('invalid token');
      }
    };
  }
};

/* 注入模块缓存后加载 functions/index.js */
mockAdmin.firestore.FieldValue = { serverTimestamp: () => firestore._ts };

function loadFunctions() {
  const funcsPath = require.resolve('firebase-functions', { paths: [path.join(__dirname, '..')] });
  const adminPath = require.resolve('firebase-admin', { paths: [path.join(__dirname, '..')] });
  require.cache[funcsPath] = { id: funcsPath, filename: funcsPath, loaded: true, exports: mockFunctions };
  require.cache[adminPath] = { id: adminPath, filename: adminPath, loaded: true, exports: mockAdmin };
  return require('../index');
}

function fresh() {
  firestore = makeFirestore();
  tokens.clear();
  tokens.set('tok-good', 'uid-1');
  tokens.set('tok-other', 'uid-2');
  // 清除已缓存模块
  for (const k of Object.keys(require.cache)) {
    if (k.includes('functions' + path.sep + 'index.js')) delete require.cache[k];
  }
  return loadFunctions();
}

function expectHttps(promise, code) {
  return promise.then(
    () => { throw new Error('should have thrown ' + code); },
    (e) => { assert.ok(e instanceof HttpsError, '应抛 HttpsError: ' + e); assert.equal(e.details, code); }
  );
}

test('getWorkshop：无令牌被拒', async () => {
  const fns = fresh();
  await expectHttps(Promise.resolve(fns.getWorkshop({})), 'AUTH_REQUIRED');
  await expectHttps(Promise.resolve(fns.getWorkshop({ idToken: 'bad' })), 'AUTH_REQUIRED');
});

test('getWorkshop：无存档返回空', async () => {
  const fns = fresh();
  const r = await fns.getWorkshop({ idToken: 'tok-good' });
  assert.deepEqual(r, { ok: true, state: null, rev: 0 });
});

test('saveWorkshop + getWorkshop 往返一致', async () => {
  const fns = fresh();
  const state = { shards: 123, essence: 45, fateSand: 1, immortalChests: 2, parts: { hc_none: { owned: true, fragments: 0, stars: 0, branch: null } }, dyes: {}, equipped: {}, colorScheme: { primary: null, secondary: null }, immortalTokens: {}, daily: {}, achievements: {}, stats: {} };
  const s = await fns.saveWorkshop({ idToken: 'tok-good', state, rev: 99 });
  assert.equal(s.ok, true);
  assert.equal(s.rev, 99);
  const g = await fns.getWorkshop({ idToken: 'tok-good' });
  assert.equal(g.ok, true);
  assert.equal(g.rev, 99);
  assert.equal(g.state.shards, 123);
  assert.equal(g.state.parts.hc_none.owned, true);
  // 其他 uid 读不到
  const g2 = await fns.getWorkshop({ idToken: 'tok-other' });
  assert.equal(g2.state, null);
});

test('saveWorkshop：超大存档被拒（64KB 上限）', async () => {
  const fns = fresh();
  const state = { shards: 0, essence: 0, fateSand: 0, immortalChests: 0, parts: { pad: 'x'.repeat(70 * 1024) } };
  await expectHttps(Promise.resolve(fns.saveWorkshop({ idToken: 'tok-good', state })), 'TOO_LARGE');
});

test('saveWorkshop：非法存档被拒', async () => {
  const fns = fresh();
  await expectHttps(Promise.resolve(fns.saveWorkshop({ idToken: 'tok-good', state: 'str' })), 'BAD_STATE');
  await expectHttps(Promise.resolve(fns.saveWorkshop({ idToken: 'tok-good', state: [1, 2] })), 'BAD_STATE');
  await expectHttps(Promise.resolve(fns.saveWorkshop({ idToken: 'tok-good', state: { shards: -5, essence: 0, fateSand: 0, immortalChests: 0 } })), 'BAD_STATE');
  await expectHttps(Promise.resolve(fns.saveWorkshop({ idToken: 'tok-good', state: { shards: 'x', essence: 0, fateSand: 0, immortalChests: 0 } })), 'BAD_STATE');
  await expectHttps(Promise.resolve(fns.saveWorkshop({ idToken: 'tok-good', state: { shards: 0, essence: 0, fateSand: 0, immortalChests: 0, parts: [] } })), 'BAD_STATE');
});

test('saveWorkshop：无令牌被拒', async () => {
  const fns = fresh();
  const state = { shards: 0, essence: 0, fateSand: 0, immortalChests: 0 };
  await expectHttps(Promise.resolve(fns.saveWorkshop({ state })), 'AUTH_REQUIRED');
});
