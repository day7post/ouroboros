'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const html = fs.readFileSync(process.env.INDEX_FILE || path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const start = html.search(/\(function\(\)\{\r?\n"use strict";/);
const end = html.lastIndexOf('</script>');
assert.ok(start >= 0 && end > start, '应能找到内联脚本');
const code = html.slice(start, end);

/* ---------- 浏览器 API 模拟 ---------- */
let nowMs = 0;
const timers = [];
let nextTimerId = 1;
function mockSetTimeout(fn, ms) { const id = nextTimerId++; timers.push({ id, at: nowMs + (ms || 0), fn }); return id; }
function mockSetInterval(fn, ms) { const id = nextTimerId++; timers.push({ id, at: nowMs + (ms || 0), fn, interval: ms || 0 }); return id; }
function mockClearInterval(id) { for (let i = timers.length - 1; i >= 0; i--) if (timers[i].id === id) timers.splice(i, 1); }
function flushTimers(untilMs) {
  let guard = 0;
  while (guard++ < 200000) {
    timers.sort((a, b) => a.at - b.at);
    const t = timers[0];
    if (!t || t.at > untilMs) break;
    nowMs = t.at;
    timers.shift();
    t.fn();
    if (t.interval !== undefined) timers.push({ id: t.id, at: nowMs + t.interval, fn: t.fn, interval: t.interval });
  }
}
const micro = () => new Promise((r) => setImmediate(r));

function makeEl(id) {
  return {
    id,
    textContent: '',
    value: '',
    disabled: false,
    dataset: {},
    className: '',
    style: {},
    children: [],
    listeners: {},
    _html: '',
    set innerHTML(v) { this._html = v; if (v === '') this.children = []; },
    get innerHTML() { return this._html; },
    classList: {
      _s: new Set(),
      add(c) { this._s.add(c); },
      remove(c) { this._s.delete(c); },
      contains(c) { return this._s.has(c); },
      toggle(c, force) {
        if (force === undefined) { const on = !this._s.has(c); if (on) this._s.add(c); else this._s.delete(c); return on; }
        if (force) this._s.add(c); else this._s.delete(c);
        return !!force;
      }
    },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    appendChild(child) { this.children.push(child); },
    focus() {}
  };
}

const ids = ['game','scoreVal','lenVal','bestVal','finalScore','finalRank','submitStatus','playerName','modeBadge',
  'nickInput','pwdInput','pwdConfirm','regErr','btnReg','tabReg','tabLogin',
  'btnRestart','btnSwitch','lbList','btnLbMore','lbPanel','ovReg','ovOver','ovPause'];
const els = {};
for (const id of ids) els[id] = makeEl(id);

const gradientStub = { addColorStop() {} };
const ctxStub = new Proxy({}, {
  get(t, p) {
    if (p === 'createRadialGradient' || p === 'createLinearGradient') return () => gradientStub;
    return () => {};
  },
  set() { return true; }
});
els.game.getContext = () => ctxStub;

class AudioContextStub {
  constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; }
  resume() {}
  createOscillator() { return { type: '', frequency: { value: 0 }, connect() {}, start() {}, stop() {} }; }
  createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
}

const localStorageMock = (() => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    _dump: () => Object.fromEntries(m)
  };
})();

const loadListeners = [];
const windowListeners = {};
const documentListeners = {};
let rafCb = null;
const sandbox = {
  window: null,
  document: {
    getElementById: (id) => els[id] || (els[id] = makeEl(id)),
    createElement: (tag) => makeEl('created-' + tag),
    querySelectorAll: () => [],
    addEventListener(type, fn) { documentListeners[type] = fn; },
    activeElement: null
  },
  location: { search: '?debug=1&autostart=1' },
  localStorage: localStorageMock,
  performance: { now: () => nowMs },
  requestAnimationFrame: (cb) => { rafCb = cb; return 1; },
  setTimeout: mockSetTimeout,
  setInterval: mockSetInterval,
  clearInterval: mockClearInterval,
  AudioContext: AudioContextStub,
  console
};
sandbox.window = sandbox;
sandbox.addEventListener = (type, fn) => { if (type === 'load') loadListeners.push(fn); else windowListeners[type] = fn; };

vm.createContext(sandbox);
vm.runInContext(code, sandbox, { filename: 'index-inline.js' });

const ouro = sandbox.window.__ouroboros;
assert.ok(ouro, 'debug 钩子应存在');
assert.equal(ouro.demoMode, true, '未配置 Firebase 时应为演示模式');

/* 反复冲刷定时器+微任务，直到状态稳定 */
async function settle() { for (let i = 0; i < 8; i++) { flushTimers(nowMs + 10000); await micro(); } }
async function settlePlay() { for (let i = 0; i < 40 && ouro.getState().state !== 'play'; i++) { flushTimers(nowMs + 10000); await micro(); } }
async function settleOver() { for (let i = 0; i < 40 && ouro.getState().state !== 'over'; i++) { flushTimers(nowMs + 10000); await micro(); } }

test('完整流程：注册+自动登录 → 游玩死亡 → 提交 → 排行榜（演示模式）', async () => {
  for (const fn of loadListeners) fn();
  await settlePlay();
  assert.equal(ouro.getState().state, 'play', '应进入游玩状态');
  assert.equal(els.playerName.textContent, '演示玩家');
  assert.equal(els.modeBadge.textContent, '本地演示模式');
  assert.ok(els.ovReg.classList.contains('hidden'), '注册浮层应隐藏');

  let t = nowMs;
  for (let i = 0; i < 400 && ouro.getState().state !== 'over'; i++) { t += 200; rafCb(t); }
  assert.equal(ouro.getState().state, 'over', '对局应结束');
  const moves = ouro.getMoves();
  assert.ok(moves.length >= 11, '应有移动记录，实际 ' + moves.length);

  await settle();
  assert.ok(els.submitStatus.textContent.includes('成绩已提交'), '提交状态: ' + els.submitStatus.textContent);
  assert.ok(els.finalRank.textContent.includes('本局排名：'), '排名: ' + els.finalRank.textContent);
  assert.ok(!els.ovOver.classList.contains('hidden'), '结束浮层应显示');
  assert.ok(els.lbList.children.length >= 1, '排行榜应有数据');
  const first = els.lbList.children[0];
  assert.ok(first.className.includes('lb-item') && first.className.includes('me'), '首行应为本局玩家并高亮');
  const lb = JSON.parse(localStorageMock.getItem('ouroboros_demo_leaderboard') || '[]');
  assert.equal(lb.length, 1);
  assert.equal(lb[0].name, '演示玩家');
  assert.equal(lb[0].score, ouro.getState().score);
});

test('切换账号：清除昵称/密码并返回注册界面', async () => {
  els.btnSwitch.listeners.click[0]();
  assert.equal(els.playerName.textContent, '未注册');
  assert.equal(els.nickInput.value, '');
  assert.equal(els.pwdInput.value, '');
  assert.equal(els.pwdConfirm.value, '');
  assert.ok(!els.ovReg.classList.contains('hidden'), '注册浮层应显示');
  assert.equal(localStorageMock.getItem('ouroboros_nick'), null, '本地昵称应清除');
  assert.ok(els.tabReg.classList.contains('active'), '应回到注册模式');
});

test('双模式：注册→登录（错密码/对密码/重复注册/校验）', async () => {
  // 1) 注册新账号 蛇王 / pw123456
  els.nickInput.value = '蛇王';
  els.pwdInput.value = 'pw123456';
  els.pwdConfirm.value = 'pw123456';
  els.btnReg.listeners.click[0]();
  await settlePlay();
  assert.ok(!els.regErr.textContent.includes('占用') && !els.regErr.textContent.includes('失败'), '首次注册不应报错: ' + els.regErr.textContent);
  assert.equal(els.playerName.textContent, '蛇王', '注册后应自动登录');
  assert.equal(ouro.getState().state, 'play', '应进入对局');

  // 2) 切账号 → 登录：错密码
  els.btnSwitch.listeners.click[0]();
  els.tabLogin.listeners.click[0]();
  els.nickInput.value = '蛇王';
  els.pwdInput.value = 'wrong123';
  els.btnReg.listeners.click[0]();
  await settle();
  assert.ok(els.regErr.textContent.includes('昵称或密码错误'), '错误密码应提示: ' + els.regErr.textContent);
  assert.equal(els.playerName.textContent, '未注册');

  // 3) 登录：正确密码
  els.pwdInput.value = 'pw123456';
  els.btnReg.listeners.click[0]();
  await settlePlay();
  assert.equal(els.playerName.textContent, '蛇王', '正确密码应登录成功');

  // 4) 切账号 → 注册模式重复注册同名
  els.btnSwitch.listeners.click[0]();
  els.nickInput.value = '蛇王';
  els.pwdInput.value = 'pw123456';
  els.pwdConfirm.value = 'pw123456';
  els.btnReg.listeners.click[0]();
  await settle();
  assert.ok(els.regErr.textContent.includes('昵称已被占用，请输入密码登录'), '重复注册应提示: ' + els.regErr.textContent);
  assert.ok(els.tabLogin.classList.contains('active'), '应自动切到登录模式');
  assert.equal(els.btnReg.textContent, '登录并开始');

  // 5) 密码不一致 / 过短校验
  els.tabReg.listeners.click[0]();
  els.nickInput.value = '新玩家';
  els.pwdInput.value = 'pw123456';
  els.pwdConfirm.value = 'pw654321';
  els.btnReg.listeners.click[0]();
  await settle();
  assert.ok(els.regErr.textContent.includes('两次输入的密码不一致'), '应提示密码不一致: ' + els.regErr.textContent);
  els.pwdInput.value = '12345';
  els.pwdConfirm.value = '12345';
  els.btnReg.listeners.click[0]();
  await settle();
  assert.ok(els.regErr.textContent.includes('密码需为 6-64'), '应提示密码长度: ' + els.regErr.textContent);
});

test('令牌绑定：篡改服务端令牌后开局/提交被拒', async () => {
  // 登录 蛇王（会话令牌签发）
  els.tabLogin.listeners.click[0]();
  els.nickInput.value = '蛇王';
  els.pwdInput.value = 'pw123456';
  els.btnReg.listeners.click[0]();
  await settlePlay();
  assert.equal(els.playerName.textContent, '蛇王');
  // 服务端令牌被篡改（模拟令牌失效/他处更换）→ 会话令牌与服务端不一致
  const ps = JSON.parse(localStorageMock.getItem('ouroboros_demo_players') || '{}');
  ps['蛇王'].token = 'tampered';
  localStorageMock.setItem('ouroboros_demo_players', JSON.stringify(ps));
  // 再来一局：beginPlay 携带旧会话令牌 → 应被拒绝
  els.btnRestart.listeners.click[0]();
  await settle();
  assert.ok(els.submitStatus.textContent.includes('请先登录'), '开局应被令牌校验拒绝: ' + els.submitStatus.textContent);
  // 游戏结束提交也应被拒绝
  els.btnRestart.listeners.click[0]();
  await settle();
  assert.ok(els.submitStatus.textContent.includes('请先登录'), '提交应被令牌校验拒绝: ' + els.submitStatus.textContent);
});

test('keyboard controls preserve native button activation; touch pause and background pause work', () => {
  ouro.menu();
  let prevented = false;
  sandbox.document.activeElement = { tagName: 'BUTTON' };
  windowListeners.keydown({code:'Enter', preventDefault(){prevented = true;}});
  assert.equal(prevented, false);
  windowListeners.keydown({code:'Space', preventDefault(){prevented = true;}});
  assert.equal(prevented, false);
  sandbox.document.activeElement = null;
  ouro.start('maze');
  assert.equal(ouro.getState().state, 'play');
  els.btnPause.listeners.click[0]();
  assert.equal(ouro.getState().state, 'pause');
  els.btnResume.listeners.click[0]();
  assert.equal(ouro.getState().state, 'play');
  sandbox.document.hidden = true;
  documentListeners.visibilitychange();
  assert.equal(ouro.getState().state, 'pause');
  sandbox.document.hidden = false;
  documentListeners.visibilitychange();
  assert.equal(ouro.getState().state, 'pause', 'requires explicit resume');
});
