/* 衔尾蛇 · 服务端重放校验器（纯 JS，无第三方依赖）
   与 index.html 中 __OUROBOROS_REPLAY__ 标记块内的 ouroborosReplay 保持逻辑一致，
   functions/test/parity.test.js 会自动比对两者。 */
'use strict';

var GRID = 21;
var MAX_MOVES = 300000;

function mulberry32(seed) {
  var a = seed >>> 0;
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function spawnFood(rng, snake, grid) {
  var occupied = {};
  var i;
  for (i = 0; i < snake.length; i++) occupied[snake[i].x + ',' + snake[i].y] = true;
  var empty = [];
  var x, y;
  for (y = 0; y < grid; y++) for (x = 0; x < grid; x++) {
    if (!occupied[x + ',' + y]) empty.push({ x: x, y: y });
  }
  if (!empty.length) return null;
  return empty[(rng() * empty.length) | 0];
}

function isCardinal(m) {
  return !!m && typeof m.x === 'number' && typeof m.y === 'number' &&
    ((m.x === 0 && (m.y === 1 || m.y === -1)) || (m.y === 0 && (m.x === 1 || m.x === -1)));
}

/* 重放整局。moves: 每 tick 的有效移动方向 [{x,y}, ...]（与客户端 tick() 记录一致）。
   返回 { ok:true, score } 或 { ok:false, reason }。 */
function replayGame(seed, moves) {
  if (!Array.isArray(moves)) return { ok: false, reason: 'BAD_MOVES' };
  if (moves.length === 0) return { ok: false, reason: 'NOT_OVER' };
  if (moves.length > MAX_MOVES) return { ok: false, reason: 'TOO_LONG' };

  var rng = mulberry32(seed);
  var c = Math.floor(GRID / 2);
  var snake = [{ x: c, y: c }, { x: c - 1, y: c }, { x: c - 2, y: c }];
  var dir = { x: 1, y: 0 };
  var food = spawnFood(rng, snake, GRID);
  var score = 0;
  var t, i, j;

  for (t = 0; t < moves.length; t++) {
    var m = moves[t];
    if (!isCardinal(m)) return { ok: false, reason: 'BAD_MOVE' };
    if (m.x === -dir.x && m.y === -dir.y) return { ok: false, reason: 'ILLEGAL_180' };

    var head = snake[0];
    var nx = head.x + m.x, ny = head.y + m.y;

    // 撞墙即结束；必须是最后一步
    if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) {
      if (t === moves.length - 1) return { ok: true, score: score };
      return { ok: false, reason: 'GAME_ALREADY_OVER' };
    }

    var ate = !!(food && nx === food.x && ny === food.y);
    var body = [{ x: nx, y: ny }].concat(snake);

    if (ate) {
      body.reverse();
      dir = { x: -m.x, y: -m.y };
      snake = body;
      var h0 = snake[0];
      for (i = 1; i < snake.length; i++) {
        if (snake[i].x === h0.x && snake[i].y === h0.y) return { ok: false, reason: 'SELF_COLLIDE' };
      }
      score += 10;
      food = spawnFood(rng, snake, GRID);
    } else {
      body.pop();
      var h1 = body[0];
      var hit = false;
      for (j = 1; j < body.length; j++) {
        if (body[j].x === h1.x && body[j].y === h1.y) { hit = true; break; }
      }
      if (hit) {
        if (t === moves.length - 1) return { ok: true, score: score };
        return { ok: false, reason: 'GAME_ALREADY_OVER' };
      }
      snake = body;
    }
  }

  // 循环结束仍未碰撞 → 对局未结束，非法
  return { ok: false, reason: 'NOT_OVER' };
}

module.exports = {
  replayGame: replayGame,
  mulberry32: mulberry32,
  spawnFood: spawnFood,
  GRID: GRID,
  MAX_MOVES: MAX_MOVES
};