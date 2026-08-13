'use strict';
const { mulberry32, GRID } = require('../replay');

/* 贪吃机器人：按与服务端相同的规则生成一局“合法”对局（吃到自然死亡），
   用于验证重放校验器与真实客户端记录一致。 */
function makeBot(seed, maxMoves) {
  const rng = mulberry32(seed);
  const c = Math.floor(GRID / 2);
  let snake = [{ x: c, y: c }, { x: c - 1, y: c }, { x: c - 2, y: c }];
  let dir = { x: 1, y: 0 };
  let food = spawn(rng, snake);
  const moves = [];
  let eaten = 0;
  let over = false;

  function spawn(r, sn) {
    const occ = {};
    for (const s of sn) occ[s.x + ',' + s.y] = true;
    const empty = [];
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
      if (!occ[x + ',' + y]) empty.push({ x, y });
    }
    if (!empty.length) return null;
    return empty[(r() * empty.length) | 0];
  }

  function step() {
    if (over || moves.length >= maxMoves) return;
    const ds = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }];
    const options = ds.filter((d) => !(d.x === -dir.x && d.y === -dir.y));
    let best = null;
    let bestScore = -Infinity;
    for (const d of options) {
      const nx = snake[0].x + d.x;
      const ny = snake[0].y + d.y;
      if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) continue;
      const ate = !!(food && nx === food.x && ny === food.y);
      const body = [{ x: nx, y: ny }].concat(snake);
      if (!ate) body.pop();
      let hit = false;
      for (let j = 1; j < body.length; j++) {
        if (body[j].x === nx && body[j].y === ny) { hit = true; break; }
      }
      if (hit) continue;
      const dist = food ? (Math.abs(nx - food.x) + Math.abs(ny - food.y)) : 0;
      const s = (ate ? 1000 : 0) - dist + Math.random() * 0.001;
      if (s > bestScore) { bestScore = s; best = d; }
    }
    if (!best) {
      // 无法安全移动：选一个非 180° 的方向撞墙/自撞，结束对局
      for (const d of options) {
        const nx = snake[0].x + d.x;
        const ny = snake[0].y + d.y;
        if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) { best = d; break; }
        const ate = !!(food && nx === food.x && ny === food.y);
        const body = [{ x: nx, y: ny }].concat(snake);
        if (!ate) body.pop();
        let hit = false;
        for (let j = 1; j < body.length; j++) {
          if (body[j].x === nx && body[j].y === ny) { hit = true; break; }
        }
        if (hit) { best = d; break; }
      }
    }
    if (!best) { over = true; return; }
    moves.push({ x: best.x, y: best.y });
    const nx = snake[0].x + best.x;
    const ny = snake[0].y + best.y;
    if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) { over = true; return; }
    const ate = !!(food && nx === food.x && ny === food.y);
    const body = [{ x: nx, y: ny }].concat(snake);
    if (ate) {
      body.reverse();
      dir = { x: -best.x, y: -best.y };
      snake = body;
      eaten += 1;
      food = spawn(rng, snake);
    } else {
      body.pop();
      const h = body[0];
      let hit = false;
      for (let j = 1; j < body.length; j++) {
        if (body[j].x === h.x && body[j].y === h.y) { hit = true; break; }
      }
      if (hit) { snake = body; over = true; return; }
      snake = body;
    }
  }

  return {
    step,
    play() {
      let guard = 0;
      while (!over && moves.length < maxMoves && guard++ < maxMoves + 16) step();
      return over;
    },
    moves: () => moves.slice(),
    eaten: () => eaten,
    isOver: () => over
  };
}

module.exports = { makeBot };