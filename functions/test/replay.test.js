'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { replayGame } = require('../replay');
const { makeBot } = require('./helpers');

test('bot 生成的合法对局可通过重放且分数一致', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const bot = makeBot(seed, 20000);
    bot.play();
    assert.ok(bot.isOver(), `seed ${seed} 应自然结束`);
    assert.ok(bot.moves().length > 0, `seed ${seed} 应有移动记录`);
    const r = replayGame(seed, bot.moves());
    assert.deepEqual(r, { ok: true, score: bot.eaten() * 10 }, `seed ${seed}`);
  }
});

test('同种子同 moves 结果确定', () => {
  const bot = makeBot(42, 3000);
  bot.play();
  assert.deepEqual(replayGame(42, bot.moves()), replayGame(42, bot.moves()));
});

test('空 moves 拒绝（NOT_OVER）', () => {
  assert.equal(replayGame(123, []).reason, 'NOT_OVER');
});

test('非数组 moves 拒绝（BAD_MOVES）', () => {
  assert.equal(replayGame(123, null).reason, 'BAD_MOVES');
  assert.equal(replayGame(123, 'x').reason, 'BAD_MOVES');
});

test('非移动方向拒绝（BAD_MOVE）', () => {
  assert.equal(replayGame(123, [{ x: 0, y: 0 }]).reason, 'BAD_MOVE');
  assert.equal(replayGame(123, [{ x: 2, y: 0 }]).reason, 'BAD_MOVE');
});

test('首步 180° 拒绝（初始方向向右）', () => {
  const r = replayGame(123, [{ x: -1, y: 0 }]);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'ILLEGAL_180');
});

test('撞墙结束合法（中心向右 11 步）', () => {
  const moves = Array.from({ length: 11 }, () => ({ x: 1, y: 0 }));
  assert.deepEqual(replayGame(123, moves), { ok: true, score: 0 });
});

test('撞墙后继续移动拒绝（GAME_ALREADY_OVER）', () => {
  const moves = Array.from({ length: 12 }, () => ({ x: 1, y: 0 }));
  assert.equal(replayGame(123, moves).reason, 'GAME_ALREADY_OVER');
});

test('未结束拒绝（NOT_OVER）', () => {
  const moves = Array.from({ length: 10 }, () => ({ x: 1, y: 0 }));
  assert.equal(replayGame(123, moves).reason, 'NOT_OVER');
});

test('超长 moves 拒绝（TOO_LONG）', () => {
  const moves = Array.from({ length: 300001 }, () => ({ x: 1, y: 0 }));
  assert.equal(replayGame(123, moves).reason, 'TOO_LONG');
});