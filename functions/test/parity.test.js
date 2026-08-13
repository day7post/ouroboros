'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');
const { replayGame } = require('../replay');
const { makeBot } = require('./helpers');

/* 从 index.html 的 __OUROBOROS_REPLAY__ 标记块中提取 ouroborosReplay，
   与 functions/replay.js 的 replayGame 做逐例比对，确保客户端演示模式与服务端判定一致。
   注：vm 沙箱与主 realm 的原型不同，故用 JSON 序列化比较而非 deepStrictEqual。 */
const html = fs.readFileSync(process.env.INDEX_FILE || path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const START = '/*__OUROBOROS_REPLAY_START__*/';
const END = '/*__OUROBOROS_REPLAY_END__*/';
const si = html.indexOf(START);
const ei = html.indexOf(END);
assert.ok(si >= 0 && ei > si, 'index.html 必须包含 ouroborosReplay 标记块');

const code = html.slice(si + START.length, ei);
const sandbox = { Math, Array, Object, JSON };
vm.createContext(sandbox);
vm.runInContext(code + '\n;__replay = ouroborosReplay;', sandbox);
const clientReplay = sandbox.__replay;

function j(o) { return JSON.stringify(o); }

test('客户端与服务端重放结果一致（合法对局，多种子）', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const bot = makeBot(seed, 15000);
    bot.play();
    const m = bot.moves();
    const a = replayGame(seed, m);
    const b = clientReplay(seed, m);
    assert.equal(j(b), j(a), `seed ${seed} 判定不一致`);
    assert.equal(a.ok, true, `seed ${seed} 应合法`);
    assert.equal(a.score, bot.eaten() * 10, `seed ${seed} 分数不一致`);
  }
});

test('客户端与服务端对非法输入判定一致', () => {
  const cases = [
    [],
    null,
    [{ x: 0, y: 0 }],
    [{ x: -1, y: 0 }],
    [{ x: 0, y: -1 }],
    Array.from({ length: 11 }, () => ({ x: 1, y: 0 })),
    Array.from({ length: 12 }, () => ({ x: 1, y: 0 })),
    Array.from({ length: 10 }, () => ({ x: 1, y: 0 }))
  ];
  for (const m of cases) {
    const tag = m ? JSON.stringify(m).slice(0, 30) : String(m);
    assert.equal(j(clientReplay(7, m)), j(replayGame(7, m)), `case ${tag}`);
  }
});