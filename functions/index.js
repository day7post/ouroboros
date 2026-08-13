'use strict';

const functions = require('firebase-functions');
const admin = require('firebase-admin');
const { replayGame } = require('./replay');
const { sanitizeName, validatePassword, nameToEmail } = require('./auth-helpers');

admin.initializeApp();
const db = admin.firestore();

const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 会话有效期：2 小时

/* 抛出 callable 错误：code 进入客户端 e.details，message 为中文提示 */
function fail(code, message) {
  throw new functions.https.HttpsError('invalid-argument', message, code);
}

/* 校验 Firebase ID 令牌是否属于该昵称对应的 Auth 用户 */
async function verifyTokenUid(idToken, expectedUid) {
  if (typeof idToken !== 'string' || !idToken) return false;
  if (!expectedUid) return false;
  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    return decoded.uid === expectedUid;
  } catch (e) {
    return false;
  }
}

/* 1) 注册：昵称全局唯一（players/{name} 文档 ID），密码存于 Firebase Auth */
exports.register = functions.region('asia-east1').https.onCall(async (data) => {
  const name = sanitizeName(data && data.name);
  const password = data && data.password;
  if (!name) fail('BAD_NAME', '昵称需为 1-12 个字符');
  if (!validatePassword(password)) fail('BAD_PASSWORD', '密码需为 6-64 个字符');

  const email = nameToEmail(name);
  const playerRef = db.collection('players').doc(name);

  // 快查是否已占用
  if ((await playerRef.get()).exists) fail('TAKEN', '昵称已被占用');

  // 创建 Auth 用户（派生邮箱确定性，同名并发时 createUser 会因邮箱重复失败）
  let uid = null;
  try {
    const user = await admin.auth().createUser({ email, password, displayName: name });
    uid = user.uid;
  } catch (e) {
    if (e && (e.code === 'auth/email-already-in-use' || e.code === 'auth/email-exists')) {
      const nowExists = (await playerRef.get()).exists;
      if (nowExists) fail('TAKEN', '昵称已被占用');
      fail('RETRY', '注册冲突，请重试');
    }
    throw e;
  }

  // 事务创建 players 文档；若并发被占用则删除刚建的 Auth 用户并返回 TAKEN
  try {
    await db.runTransaction(async (t) => {
      const doc = await t.get(playerRef);
      if (doc.exists) fail('TAKEN', '昵称已被占用');
      await t.set(playerRef, {
        name: name,
        uid: uid,
        email: email,
        bestScore: 0,
        gamesPlayed: 0,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
    });
  } catch (e) {
    try { if (uid) await admin.auth().deleteUser(uid); } catch (ignore) { /* 补偿失败可忽略 */ }
    if (e && e.details === 'TAKEN') fail('TAKEN', '昵称已被占用');
    throw e;
  }

  return { ok: true, name: name, email: email };
});

/* 2) 开局发牌：需登录令牌；生成会话与种子（客户端据此驱动食物随机，服务端重放时复现） */
exports.startSession = functions.region('asia-east1').https.onCall(async (data) => {
  const name = sanitizeName(data && data.name);
  const idToken = data && data.idToken;
  if (!name) fail('BAD_NAME', '昵称无效');

  const playerRef = db.collection('players').doc(name);
  const pdoc = await playerRef.get();
  if (!pdoc.exists) fail('PLAYER_NOT_FOUND', '玩家不存在，请先注册');
  if (!pdoc.data().uid) fail('NO_PASSWORD', '该昵称未设置密码，请重新注册');
  if (!(await verifyTokenUid(idToken, pdoc.data().uid))) fail('AUTH_REQUIRED', '请先登录');

  const seed = (Math.random() * 0x100000000) >>> 0;
  const ref = db.collection('sessions').doc();
  await ref.set({
    name: name,
    seed: seed,
    createdAt: Date.now(),
    used: false
  });
  return { ok: true, sessionId: ref.id, seed: seed };
});

/* 3) 提交成绩：需登录令牌；服务端按种子重放校验，杜绝客户端伪造分数 */
exports.submitScore = functions.region('asia-east1').https.onCall(async (data) => {
  const name = sanitizeName(data && data.name);
  const sessionId = typeof (data && data.sessionId) === 'string' ? data.sessionId.trim() : '';
  const moves = data && data.moves;
  const idToken = data && data.idToken;

  if (!name) fail('BAD_NAME', '昵称无效');
  if (!sessionId) fail('BAD_SESSION', '会话无效');

  const sessionRef = db.collection('sessions').doc(sessionId);
  const playerRef = db.collection('players').doc(name);

  // 先读会话与玩家，快速失败
  const sdoc0 = await sessionRef.get();
  if (!sdoc0.exists) fail('BAD_SESSION', '会话无效');
  const s0 = sdoc0.data();
  if (s0.name !== name) fail('SESSION_MISMATCH', '会话与玩家不匹配');
  if (s0.used) fail('USED', '该局成绩已提交');
  if (typeof s0.createdAt !== 'number' || Date.now() - s0.createdAt > SESSION_TTL_MS) fail('EXPIRED', '对局已过期，请重新开始');

  const pdoc0 = await playerRef.get();
  if (!pdoc0.exists) fail('PLAYER_NOT_FOUND', '玩家不存在');
  if (!pdoc0.data().uid) fail('NO_PASSWORD', '该昵称未设置密码，请重新注册');
  if (!(await verifyTokenUid(idToken, pdoc0.data().uid))) fail('AUTH_REQUIRED', '请先登录');

  // 服务端重放（纯函数，确定性强）
  const r = replayGame(s0.seed, moves);
  if (!r.ok) fail('INVALID', '对局校验失败：' + r.reason);

  // 原子写入：标记会话已用（防重复提交）→ 写排行榜 → 更新玩家最佳分/局数
  let result = null;
  await db.runTransaction(async (t) => {
    const sdoc = await t.get(sessionRef);
    if (!sdoc.exists || sdoc.data().used) fail('USED', '该局成绩已提交');

    const pdoc = await t.get(playerRef);
    const prevBest = pdoc.data().bestScore || 0;
    const newBest = Math.max(prevBest, r.score);
    const gamesPlayed = (pdoc.data().gamesPlayed || 0) + 1;

    await t.update(sessionRef, { used: true });
    await t.set(db.collection('leaderboard').doc(), {
      name: name,
      score: r.score,
      ts: admin.firestore.FieldValue.serverTimestamp()
    });
    await t.set(playerRef, { bestScore: newBest, gamesPlayed: gamesPlayed }, { merge: true });

    result = { ok: true, score: r.score, best: newBest, gamesPlayed: gamesPlayed };
  });
  return result;
});

/* 4) 皮肤工坊存档：读取（客户端仅经 callable 读写，规则禁直连） */
exports.getWorkshop = functions.region('asia-east1').https.onCall(async (data) => {
  const idToken = data && data.idToken;
  if (!idToken) fail('AUTH_REQUIRED', '请先登录');
  let uid = null;
  try {
    const dec = await admin.auth().verifyIdToken(idToken);
    uid = dec.uid;
  } catch (e) { fail('AUTH_REQUIRED', '请先登录'); }
  const ref = db.collection('workshop').doc(uid);
  const doc = await ref.get();
  if (!doc.exists) return { ok: true, state: null, rev: 0 };
  const d = doc.data() || {};
  return { ok: true, state: d.state || null, rev: (typeof d.rev === 'number') ? d.rev : 0 };
});

/* 5) 皮肤工坊存档：保存（64KB 上限 + 基础类型校验） */
const WORKSHOP_MAX_BYTES = 64 * 1024;
exports.saveWorkshop = functions.region('asia-east1').https.onCall(async (data) => {
  const idToken = data && data.idToken;
  const state = data && data.state;
  if (!idToken) fail('AUTH_REQUIRED', '请先登录');
  let uid = null;
  try {
    const dec = await admin.auth().verifyIdToken(idToken);
    uid = dec.uid;
  } catch (e) { fail('AUTH_REQUIRED', '请先登录'); }
  if (!state || typeof state !== 'object' || Array.isArray(state)) fail('BAD_STATE', '存档格式错误');
  const json = JSON.stringify(state);
  if (Buffer.byteLength(json, 'utf8') > WORKSHOP_MAX_BYTES) fail('TOO_LARGE', '存档过大');
  const num = (v) => typeof v === 'number' && isFinite(v) && v >= 0 && v <= 1e9;
  const partIdsOk = !state.parts || (typeof state.parts === 'object' && !Array.isArray(state.parts));
  const stateOk = num(state.shards) && num(state.essence) && num(state.fateSand) && num(state.immortalChests) && partIdsOk;
  if (!stateOk) fail('BAD_STATE', '存档字段非法');
  const rev = (typeof data.rev === 'number' && data.rev >= 0) ? data.rev : Date.now();
  await db.collection('workshop').doc(uid).set({
    state: state,
    rev: rev,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  }, { merge: true });
  return { ok: true, rev: rev };
});
