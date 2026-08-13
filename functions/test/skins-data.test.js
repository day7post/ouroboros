'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

/* 皮肤系统数据不变量测试：加载 skins-data.js（及 skins-state.js）到 vm 沙箱 */

const ROOT = path.join(__dirname, '..', '..');

/* 跨 realm 归一化：vm 上下文对象原型不同，比较前 JSON 往返 */
function J(x) { return JSON.parse(JSON.stringify(x)); }

function loadSandbox() {
  const sandbox = {
    console,
    setTimeout: () => 1,
    clearTimeout: () => {},
    localStorage: {
      _m: {},
      getItem(k) { return Object.prototype.hasOwnProperty.call(this._m, k) ? this._m[k] : null; },
      setItem(k, v) { this._m[k] = String(v); },
      removeItem(k) { delete this._m[k]; }
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'skins-data.js'), 'utf8'), sandbox, { filename: 'skins-data.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'skins-state.js'), 'utf8'), sandbox, { filename: 'skins-state.js' });
  return sandbox;
}

test('部件总数与每类数量与清单一致', () => {
  const { SkinData } = loadSandbox();
  assert.equal(SkinData.PARTS.length, 39);
  assert.deepEqual(J(SkinData.partCounts()), { headcrown: 7, mask: 6, body: 7, spine: 6, tail: 6, trail: 7 });
});

test('部件字段合法：id 唯一、品质/类别/分支合法', () => {
  const { SkinData } = loadSandbox();
  const ids = new Set();
  const cats = new Set(SkinData.CATEGORIES.map((c) => c.id));
  const quals = new Set(Object.keys(SkinData.QUALITY));
  for (const p of SkinData.PARTS) {
    assert.ok(!ids.has(p.id), 'id 重复: ' + p.id);
    ids.add(p.id);
    assert.ok(cats.has(p.cat), '类别非法: ' + p.id);
    assert.ok(quals.has(p.quality), '品质非法: ' + p.id);
    assert.ok(p.branch === 'none' || p.branch === 'dual', '分支非法: ' + p.id);
    if (p.branch === 'dual') {
      assert.ok(p.light && p.light.name && p.dark && p.dark.name, '缺分支描述: ' + p.id);
    }
  }
});

test('每个类别恰有 1 个不朽皮肤且与清单一致', () => {
  const { SkinData } = loadSandbox();
  const expect = { headcrown: 'hc_ouroboros_ring', mask: 'mk_soul_mirror', body: 'bp_tree_of_life', spine: 'sp_void_tentacle', tail: 'tl_cosmic_seed', trail: 'tr_ouroboros_loops' };
  for (const c of SkinData.CATEGORIES) {
    const immo = SkinData.partsInCat(c.id).filter((p) => p.quality === 'immortal');
    assert.equal(immo.length, 1, c.id + ' 不朽数量');
    assert.equal(immo[0].id, expect[c.id], c.id + ' 不朽 ID');
    assert.equal(c.immortal, expect[c.id]);
  }
});

test('每类图鉴条目 = 普通1 + 可分支皮肤×2（排除不朽）', () => {
  const { SkinData } = loadSandbox();
  const expect = { headcrown: 11, mask: 9, body: 11, spine: 9, tail: 9, trail: 11 };
  for (const c of SkinData.CATEGORIES) {
    assert.equal(SkinData.codexCount(c.id), expect[c.id], c.id + ' 图鉴条目数');
    assert.ok(SkinData.codexEntries(c.id).every((e) => e.branch === null || e.branch === 'light' || e.branch === 'dark'));
  }
});

test('8 大套装：每套 6 部件、跨 6 类、ID 全部存在', () => {
  const { SkinData } = loadSandbox();
  assert.equal(SkinData.SETS.length, 8);
  for (const s of SkinData.SETS) {
    assert.equal(s.parts.length, 6, s.id + ' 部件数');
    const cats = new Set(s.parts.map((pid) => {
      const p = SkinData.partById(pid);
      assert.ok(p, s.id + ' 引用不存在: ' + pid);
      return p.cat;
    }));
    assert.equal(cats.size, 6, s.id + ' 应跨 6 类');
  }
});

test('衔尾终焉套装 = 6 个不朽部件', () => {
  const { SkinData } = loadSandbox();
  const s = SkinData.setById('set_ouroboros');
  assert.ok(s, 'set_ouroboros 应存在');
  for (const pid of s.parts) {
    assert.equal(SkinData.partById(pid).quality, 'immortal', pid);
  }
});

test('染料 8 种、宝箱价格符合规格', () => {
  const { SkinData } = loadSandbox();
  assert.equal(SkinData.DYES.length, 8);
  assert.deepEqual(J(SkinData.DYES.map((d) => d.id)), ['dye_crimson', 'dye_cobalt', 'dye_emerald', 'dye_amethyst', 'dye_sun', 'dye_moon', 'dye_void', 'dye_rainbow']);
  const chests = {};
  SkinData.CHESTS.forEach((c) => { chests[c.id] = c.price; });
  assert.deepEqual(J(chests), { bronze: 200, silver: 800, gold: 2000, immortal: null });
});

test('每日任务池 6 项，确定性选取 3 项', () => {
  const { SkinData } = loadSandbox();
  assert.equal(SkinData.DAILY_POOL.length, 6);
  const a = J(SkinData.dailyTasks('2026-08-12').map((t) => t.id));
  const b = J(SkinData.dailyTasks('2026-08-12').map((t) => t.id));
  assert.deepEqual(a, b, '同日期应确定性相同');
  assert.equal(a.length, 3);
  assert.equal(new Set(a).size, 3);
});

test('成就 = 4 基础 + 6 类别全收集', () => {
  const { SkinData } = loadSandbox();
  assert.equal(SkinData.ACHIEVEMENTS.length, 10);
  for (const c of SkinData.CATEGORIES) {
    assert.ok(SkinData.ACHIEVEMENTS.some((a) => a.id === 'ach_cat_' + c.id), '缺类别成就 ' + c.id);
  }
});

test('默认状态：基础部件已拥有、默认装备正确、初始之光 6/6 共鸣', () => {
  const { SkinData, SkinState } = loadSandbox();
  SkinState.init();
  const st = SkinState.state;
  assert.deepEqual(J(st.equipped), { headcrown: 'hc_none', mask: 'mk_none', body: 'bp_smooth', spine: 'sp_none', tail: 'tl_point', trail: 'tr_none' });
  assert.equal(SkinState.equippedCount(), 0);
  const res = SkinState.currentResonance();
  assert.ok(res && res.setId === 'set_light' && res.count === 6 && res.tier === 2, '初始之光应默认 6/6 高阶共鸣');
});

test('状态操作：YMYC 兑换、分支、重置、升星、结算奖励', () => {
  const { SkinState, SkinData } = loadSandbox();
  SkinState.init();
  const r = SkinState.applyCode('YMYC');
  assert.equal(r.ok, true);
  const st = SkinState.state;
  assert.equal(st.shards, 10000);
  assert.equal(st.essence, 1000);
  assert.equal(st.fateSand, 10);
  assert.ok(Object.values(st.dyes).every((d) => d.unlocked), '全部染料应解锁');
  assert.ok(st.debugUnlocked, '调试面板应解锁');

  // YMYC 使可分支皮肤满星但路线待选 → chooseBranch
  assert.equal(SkinState.chooseBranch('hc_draconic_horn', 'light').ok, true);
  const v = st.parts['hc_draconic_horn'];
  assert.equal(v.stars, 2);
  assert.equal(v.branch, 'light');
  assert.deepEqual(J(v.branchesSeen), ['light']);

  // 逆命之沙重置：星级回 0、路线清空、足迹保留
  assert.equal(SkinState.resetBranch('hc_draconic_horn').ok, true);
  assert.equal(v.stars, 0);
  assert.equal(v.branch, null);
  assert.deepEqual(J(v.branchesSeen), ['light'], '重置应保留足迹');

  // 重新升星：0→1 选分支，1→2 强化（先补足碎片）
  st.parts['hc_draconic_horn'].fragments = 500;
  assert.equal(SkinState.starUp('hc_draconic_horn', 'dark').ok, true);
  assert.equal(v.stars, 1);
  assert.equal(v.branch, 'dark');
  assert.equal(SkinState.starUp('hc_draconic_horn').ok, true);
  assert.equal(v.stars, 2);
  assert.equal(v.branch, 'dark');
  assert.deepEqual(J(v.branchesSeen.sort()), ['dark', 'light']);

  // 结算奖励：补足各进度使今日所有任务可领
  st.shards = 0; st.stats.games = 0;
  st.daily.prog.games = 2;
  st.daily.prog.chests = 1;
  st.daily.prog.smelted = 10;
  st.daily.prog.equipGames = 1;
  const g = SkinState.grantSettlement('classic', 300, 0, false, 0);
  assert.equal(g.shards, 20 + 30);
  assert.equal(st.stats.games, 1);
  const todayTasks = J(SkinData.dailyTasks().map((t) => t.id));
  const readyToday = todayTasks.filter((id) => st.daily.ready[id]);
  assert.ok(readyToday.length >= 1, '今日应有可领任务: ' + todayTasks.join(','));
  const claim = SkinState.claimDaily(readyToday[0]);
  assert.equal(claim.ok, true);
  assert.ok(st.daily.claimed.indexOf(readyToday[0]) >= 0);
});
