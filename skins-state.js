(function (global) {
  'use strict';

  /* 皮肤工坊 · 玩家状态与操作
   * - 存档：云端（getWorkshop/saveWorkshop，登录态） + localStorage 缓存（游客/离线）
   * - 全部经济操作集中于此，每次变更后触发 onChange 通知 UI 刷新 */

  var DATA = global.SkinData;
  if (!DATA) throw new Error('skins-state.js 需要先加载 skins-data.js');

  var NICK_KEY = 'ouroboros_nick';
  var CACHE_PREFIX = 'ouroboros_workshop_';
  var SAVE_DEBOUNCE_MS = 1500;

  function today() { return DATA.todayStr(); }

  function defaultState() {
    var parts = {};
    DATA.PARTS.forEach(function (p) {
      parts[p.id] = { owned: (p.quality === 'common'), fragments: 0, stars: 0, branch: null, branchesSeen: [] };
    });
    var dyes = {};
    DATA.DYES.forEach(function (d) { dyes[d.id] = { unlocked: false }; });
    var equipped = {};
    DATA.CATEGORIES.forEach(function (c) { equipped[c.slot] = c.base; });
    var tokens = {};
    DATA.CATEGORIES.forEach(function (c) { tokens[c.id] = false; });
    var ach = {};
    DATA.ACHIEVEMENTS.forEach(function (a) { ach[a.id] = false; });
    return {
      ver: 1,
      shards: 0, essence: 0, fateSand: 0, immortalChests: 0,
      parts: parts, dyes: dyes, equipped: equipped,
      colorScheme: { primary: null, secondary: null },
      immortalTokens: tokens,
      daily: {
        date: today(),
        ready: {}, claimed: [],
        prog: { games: 0, classicScore: 0, chests: 0, smelted: 0, starUps: 0, equipGames: 0 }
      },
      achievements: ach,
      stats: { games: 0, bestScore: 0, chestsOpened: 0, smeltedFragments: 0, starUps: 0 },
      rev: Date.now(),
      debugUnlocked: false,
      codeApplied: false
    };
  }

  function rollDaily(state) {
    if (state.daily.date !== today()) {
      state.daily.date = today();
      state.daily.ready = {};
      state.daily.claimed = [];
      state.daily.prog = { games: 0, classicScore: 0, chests: 0, smelted: 0, starUps: 0, equipGames: 0 };
    }
  }

  function gradientRGB(i, n, stops) {
    var t = n <= 1 ? 0 : i / (n - 1);
    var seg = Math.min(stops.length - 2, Math.floor(t * (stops.length - 1)));
    var u = t * (stops.length - 1) - seg;
    var a = stops[seg], b = stops[seg + 1];
    return [
      Math.round(a[0] + (b[0] - a[0]) * u),
      Math.round(a[1] + (b[1] - a[1]) * u),
      Math.round(a[2] + (b[2] - a[2]) * u)
    ];
  }
  function hsvToRgb(h, s, v) {
    var c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
    var r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
    return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
  }

  class WorkshopState {
    constructor() {
      this.state = null;
      this.profile = 'guest';
      this.onChangeCbs = [];
      this._timer = null;
      this._rnd = Math.random;
      this._online = true;
      this._callables = null;
      this._emulator = false;
      this._cfg = global.__SKIN_CFG || { demoMode: true };
      if (typeof global.location !== 'undefined' && global.location.search && global.location.search.indexOf('emulator=1') >= 0) this._emulator = true;
      if (!this._cfg.demoMode && typeof global.firebase !== 'undefined') {
        try {
          if (!global.firebase.apps.length) global.firebase.initializeApp(this._cfg.config || {});
          this._callables = global.firebase.functions(this._cfg.region || 'asia-east1');
          if (this._emulator && this._callables) {
            try { this._callables.useEmulator('localhost', 5001); } catch (e) {}
          }
        } catch (e) { this._online = false; }
      } else {
        this._online = false;
      }
    }

    /* ---------- 基础 ---------- */
    onChange(cb) { this.onChangeCbs.push(cb); return () => { const i = this.onChangeCbs.indexOf(cb); if (i >= 0) this.onChangeCbs.splice(i, 1); }; }
    emit() { rollDaily(this.state); this.onChangeCbs.forEach((cb) => { try { cb(this.state); } catch (e) {} }); }

    cacheKey() { return CACHE_PREFIX + (this.profile || 'guest'); }

    init() {
      var savedNick = '';
      try { savedNick = global.localStorage.getItem(NICK_KEY) || ''; } catch (e) {}
      this.profile = savedNick || 'guest';
      this._loadLocal();
      if (savedNick && this._online) this.syncFromCloud();
      return this;
    }

    _loadLocal() {
      var raw = null;
      try { raw = global.localStorage.getItem(this.cacheKey()); } catch (e) {}
      var s = null;
      if (raw) { try { s = JSON.parse(raw); } catch (e) { s = null; } }
      this.state = (s && s.ver === 1) ? this._sanitize(s) : defaultState();
    }

    _sanitize(s) {
      var d = defaultState();
      var out;
      try {
        out = Object.assign({}, d, s);
        out.parts = Object.assign({}, d.parts, s.parts || {});
        DATA.PARTS.forEach(function (p) {
          if (!out.parts[p.id] || typeof out.parts[p.id] !== 'object') out.parts[p.id] = Object.assign({}, d.parts[p.id]);
          var v = out.parts[p.id];
          if (typeof v.owned !== 'boolean') v.owned = d.parts[p.id].owned;
          if (typeof v.fragments !== 'number' || v.fragments < 0) v.fragments = 0;
          if (typeof v.stars !== 'number' || v.stars < 0 || v.stars > 2) v.stars = 0;
          if (v.branch !== 'light' && v.branch !== 'dark') v.branch = null;
          if (!Array.isArray(v.branchesSeen)) v.branchesSeen = [];
        });
        out.dyes = Object.assign({}, d.dyes, s.dyes || {});
        out.equipped = Object.assign({}, d.equipped, s.equipped || {});
        out.colorScheme = Object.assign({ primary: null, secondary: null }, (s && s.colorScheme) || {});
        out.immortalTokens = Object.assign({}, d.immortalTokens, (s && s.immortalTokens) || {});
        out.daily = Object.assign({}, d.daily, (s && s.daily) || {});
        out.daily.prog = Object.assign({}, d.daily.prog, (out.daily.prog) || {});
        out.daily.ready = (out.daily.ready && typeof out.daily.ready === 'object') ? out.daily.ready : {};
        out.daily.claimed = Array.isArray(out.daily.claimed) ? out.daily.claimed : [];
        out.achievements = Object.assign({}, d.achievements, (s && s.achievements) || {});
        out.stats = Object.assign({}, d.stats, (s && s.stats) || {});
        out.rev = (typeof out.rev === 'number') ? out.rev : Date.now();
      } catch (e) { out = d; }
      return out;
    }

    _saveLocal() {
      try {
        this.state.rev = Date.now();
        global.localStorage.setItem(this.cacheKey(), JSON.stringify(this.state));
      } catch (e) {}
    }

    _getToken() {
      if (!this._online || !this._callables) return Promise.resolve(null);
      try {
        var u = global.firebase.auth().currentUser;
        if (!u) return Promise.resolve(null);
        return Promise.resolve(u.getIdToken());
      } catch (e) { return Promise.resolve(null); }
    }

    onLogin(name) {
      this.profile = name || 'guest';
      this._loadLocal();
      if (name && this._online) this.syncFromCloud();
      this.emit();
    }
    onLogout() {
      this.flushSave();
      this.profile = 'guest';
      this._loadLocal();
      this.emit();
    }

    syncFromCloud() {
      if (!this._online || !this._callables || !this.profile || this.profile === 'guest') return Promise.resolve();
      var self = this;
      return this._getToken().then(function (token) {
        if (!token) return;
        return self._callables.httpsCallable('getWorkshop')({ idToken: token }).then(function (r) {
          var d = r.data || {};
          if (d.ok && d.state) {
            var cloud = self._sanitize(d.state);
            cloud.rev = (typeof d.rev === 'number') ? d.rev : (cloud.rev || 0);
            if (cloud.rev >= self.state.rev) {
              self.state = cloud;
              self._saveLocal();
              self.emit();
            }
          }
        }).catch(function () {});
      });
    }

    scheduleSave() {
      if (this._timer) { clearTimeout(this._timer); this._timer = null; }
      var self = this;
      this._timer = setTimeout(function () { self._timer = null; self.flushSave(); }, SAVE_DEBOUNCE_MS);
    }
    flushSave() {
      this._saveLocal();
      if (!this._online || !this._callables || !this.profile || this.profile === 'guest') return;
      var self = this;
      this._getToken().then(function (token) {
        if (!token) return;
        var payload = JSON.stringify(self.state);
        if (payload.length > 60000) return;
        return self._callables.httpsCallable('saveWorkshop')({ idToken: token, state: self.state, rev: self.state.rev }).catch(function () {});
      });
    }

    /* ---------- 查询 ---------- */
    getEquipped() { return this.state.equipped; }
    partInfo(id) { return this.state.parts[id] || null; }
    equippedCount() {
      var n = 0;
      DATA.CATEGORIES.forEach((c) => {
        var pid = this.state.equipped[c.slot];
        var def = DATA.partById(pid);
        if (def && def.quality !== 'common') n++;
      });
      return n;
    }
    currentResonance() {
      if (!this.state) return null;
      var best = null, bestCount = 0, eq = this.state.equipped;
      DATA.SETS.forEach(function (s) {
        var cnt = 0;
        s.parts.forEach(function (pid) {
          for (var k in eq) { if (eq[k] === pid) { cnt++; break; } }
        });
        if (cnt > bestCount) { bestCount = cnt; best = s; }
      });
      if (!best || bestCount < 4) return null;
      return { setId: best.id, name: best.name, count: bestCount, tier: bestCount >= 6 ? 2 : 1, totem: best.totem, aura: best.aura };
    }
    segColor(i, n, now) {
      if (!this.state) return null;
      var cs = this.state.colorScheme;
      var p = cs.primary ? DATA.dyeById(cs.primary) : null;
      var s = cs.secondary ? DATA.dyeById(cs.secondary) : null;
      if (!p && !s) return null;
      if (p && p.id === 'dye_rainbow') {
        var t = (now || 0) / 1000;
        var hue = ((i / Math.max(1, n)) * 360 + t * 40) % 360;
        return hsvToRgb(hue, 0.85, 1.0);
      }
      var p1 = p ? p.primary : [210, 190, 230];
      var s1 = s ? s.secondary : [90, 40, 130];
      return gradientRGB(i, n, [p1, s1]);
    }
    dyeUnlocked(id) { return !!(this.state.dyes[id] && this.state.dyes[id].unlocked); }

    /* ---------- 经济操作 ---------- */
    grantSettlement(mode, score, elapsed, win, level) {
      if (mode === 'duel') return null;
      var st = this.state;
      rollDaily(st);
      var shards = DATA.ECON.settlement.baseShards + Math.floor((score || 0) / 10);
      if (mode === 'timed') shards += Math.floor((elapsed || 0) / 6);
      if (mode === 'maze') shards = win ? DATA.ECON.settlement.mazeWinBase + DATA.ECON.settlement.mazeWinPerLevel * (level || 0) : DATA.ECON.settlement.mazeLoseShards;
      st.shards += shards;
      st.stats.games++;
      st.daily.prog.games++;
      if (score > st.stats.bestScore) st.stats.bestScore = score;
      if (mode === 'classic' && score > st.daily.prog.classicScore) st.daily.prog.classicScore = score;
      if (this.equippedCount() >= 4) st.daily.prog.equipGames++;

      var drop = null;
      var eligible = (mode === 'maze') ? !!win : (score >= DATA.ECON.drop.minScore || (elapsed || 0) >= DATA.ECON.drop.minElapsedSec);
      if (eligible && this._rnd() < DATA.ECON.drop.chance) {
        var q = DATA.rollWeighted(DATA.ECON.drop.weights, this._rnd);
        var part = this._randomPartOfQuality(q);
        if (part) {
          st.parts[part.id].fragments += DATA.ECON.drop.amount;
          drop = { partId: part.id, quality: q, count: DATA.ECON.drop.amount };
        }
      }
      this.evaluateDaily({ type: 'settlement', mode: mode, score: score });
      this.checkAchievements();
      this.scheduleSave();
      return { shards: shards, drop: drop };
    }

    _randomPartOfQuality(q) {
      var pool = DATA.PARTS.filter(function (p) { return p.quality === q; });
      if (!pool.length) return null;
      return pool[(this._rnd() * pool.length) | 0];
    }
    _randomUnownedPartOfQuality(q) {
      var pool = DATA.PARTS.filter(function (p) {
        return p.quality === q && p.quality !== 'immortal' && !this.state.parts[p.id].owned;
      }, this);
      if (!pool.length) return null;
      return pool[(this._rnd() * pool.length) | 0];
    }

    openChest(chestId, immortalCat) {
      var chest = DATA.chestById(chestId);
      if (!chest) return { ok: false, error: '宝箱不存在' };
      var st = this.state;
      rollDaily(st);
      if (chest.price !== null) {
        if (st.shards < chest.price) return { ok: false, error: '灵魂碎片不足' };
        st.shards -= chest.price;
      } else {
        if (st.immortalChests < 1) return { ok: false, error: '没有不朽宝箱' };
        st.immortalChests--;
      }
      var result = { ok: true, chestId: chestId, name: chest.name, price: chest.price, essence: chest.essence, fateSand: 0, fragment: null, complete: null, immortalCat: null };
      st.essence += chest.essence;

      if (chestId === 'immortal') {
        var cat = DATA.CATEGORIES.find(function (c) { return c.id === immortalCat; }) || DATA.CATEGORIES[0];
        var ip = DATA.partById(cat.immortal);
        st.parts[ip.id].fragments += 100;
        result.immortalCat = cat.id;
        result.fragment = { partId: ip.id, quality: 'immortal', count: 100 };
      } else {
        var q = DATA.rollWeighted(chest.fragWeights, this._rnd);
        var part = this._randomPartOfQuality(q);
        if (part) {
          st.parts[part.id].fragments += 1;
          result.fragment = { partId: part.id, quality: q, count: 1 };
        }
        if (chest.completeChance > 0 && this._rnd() < chest.completeChance) {
          var cq = DATA.rollWeighted(chest.completeWeights, this._rnd);
          var cpart = this._randomUnownedPartOfQuality(cq);
          if (cpart) {
            st.parts[cpart.id].owned = true;
            result.complete = { partId: cpart.id, quality: cq };
          }
        }
        if (chest.fateSand > 0 && this._rnd() < chest.fateSand) {
          st.fateSand++;
          result.fateSand = 1;
        }
      }
      st.stats.chestsOpened++;
      st.daily.prog.chests++;
      this.evaluateDaily({ type: 'chest' });
      this.checkAchievements();
      this.scheduleSave();
      return result;
    }

    simulateChest(chestId, immortalCat) {
      var backupShards = this.state.shards;
      var backupChests = this.state.immortalChests;
      this.state.shards += 1000000;
      this.state.immortalChests += 10;
      var r = this.openChest(chestId, immortalCat);
      this.state.shards = backupShards;
      this.state.immortalChests = backupChests;
      this.emit();
      return r;
    }

    composePart(partId) {
      var def = DATA.partById(partId);
      if (!def) return { ok: false, error: '部件不存在' };
      var v = this.state.parts[partId];
      if (v.owned) return { ok: false, error: '已拥有该皮肤' };
      var need = DATA.ECON.compose[def.quality];
      if (v.fragments < need) return { ok: false, error: '碎片不足（还需 ' + (need - v.fragments) + '）' };
      v.fragments -= need;
      v.owned = true;
      this.scheduleSave();
      this.emit();
      return { ok: true, partId: partId };
    }

    starUp(partId, branch) {
      var def = DATA.partById(partId);
      if (!def || def.branch !== 'dual') return { ok: false, error: '该皮肤不可进化' };
      var v = this.state.parts[partId];
      if (!v.owned) return { ok: false, error: '未拥有该皮肤' };
      if (v.stars >= 2) return { ok: false, error: '已满星' };
      var cost;
      if (v.stars === 0) {
        if (branch !== 'light' && branch !== 'dark') return { ok: false, error: '请选择光明或暗影路线' };
        cost = DATA.ECON.star[0][def.quality];
        if (v.fragments < cost.frag || this.state.essence < cost.essence) return { ok: false, error: '碎片或灵魂精华不足' };
        v.fragments -= cost.frag; this.state.essence -= cost.essence;
        v.stars = 1; v.branch = branch;
        if (v.branchesSeen.indexOf(branch) < 0) v.branchesSeen.push(branch);
      } else {
        if (!v.branch) return { ok: false, error: '尚未选择路线' };
        cost = DATA.ECON.star[1][def.quality];
        if (v.fragments < cost.frag || this.state.essence < cost.essence) return { ok: false, error: '碎片或灵魂精华不足' };
        v.fragments -= cost.frag; this.state.essence -= cost.essence;
        v.stars = 2;
      }
      this.state.stats.starUps++; this.state.daily.prog.starUps++;
      this.evaluateDaily({ type: 'star' });
      this.checkAchievements();
      this.scheduleSave();
      this.emit();
      return { ok: true, partId: partId, stars: v.stars, branch: v.branch };
    }

    chooseBranch(partId, branch) {
      var def = DATA.partById(partId);
      if (!def || def.branch !== 'dual') return { ok: false, error: '该皮肤不可分支' };
      var v = this.state.parts[partId];
      if (!v.owned || v.stars < 1) return { ok: false, error: '请先升到 1 星' };
      if (v.branch) return { ok: false, error: '路线已选定' };
      if (branch !== 'light' && branch !== 'dark') return { ok: false, error: '路线无效' };
      v.branch = branch;
      if (v.branchesSeen.indexOf(branch) < 0) v.branchesSeen.push(branch);
      this.scheduleSave();
      this.emit();
      return { ok: true };
    }

    resetBranch(partId) {
      var v = this.state.parts[partId];
      if (!v || !v.owned || v.stars < 1) return { ok: false, error: '无可重置的路线' };
      if (this.state.fateSand < 1) return { ok: false, error: '需要逆命之沙' };
      this.state.fateSand--;
      v.stars = 0; v.branch = null; // branchesSeen ??????
      this.scheduleSave();
      this.emit();
      return { ok: true };
    }

    equip(partId) {
      var def = DATA.partById(partId);
      if (!def) return { ok: false, error: '部件不存在' };
      var v = this.state.parts[partId];
      if (!v.owned) return { ok: false, error: '未拥有该皮肤' };
      this.state.equipped[def.cat] = partId;
      this.scheduleSave();
      this.emit();
      return { ok: true };
    }

    applyDye(dyeId, slot) {
      if (!DATA.dyeById(dyeId)) return { ok: false, error: '染料不存在' };
      if (!this.state.dyes[dyeId] || !this.state.dyes[dyeId].unlocked) return { ok: false, error: '未解锁该染料' };
      if (slot !== 'primary' && slot !== 'secondary') return { ok: false, error: '槽位无效' };
      this.state.colorScheme[slot] = dyeId;
      this.scheduleSave();
      this.emit();
      return { ok: true };
    }

    smeltFragments(partId, count) {
      var def = DATA.partById(partId);
      if (!def) return { ok: false, error: '部件不存在' };
      var v = this.state.parts[partId];
      if (!v || v.fragments < 1) return { ok: false, error: '没有可熔炼的碎片' };
      var n = Math.min(count || 1, v.fragments);
      var ratio = DATA.ECON.smelt[def.quality] || 0;
      v.fragments -= n;
      this.state.essence += n * ratio;
      this.state.stats.smeltedFragments += n;
      this.state.daily.prog.smelted += n;
      this.evaluateDaily({ type: 'smelt' });
      this.scheduleSave();
      this.emit();
      return { ok: true, count: n, essence: n * ratio };
    }

    claimDaily(taskId) {
      var task = DATA.dailyTasks().find(function (t) { return t.id === taskId; });
      if (!task) return { ok: false, error: '今日无此任务' };
      var st = this.state;
      if (st.daily.claimed.indexOf(taskId) >= 0) return { ok: false, error: '已领取' };
      if (!st.daily.ready[taskId]) return { ok: false, error: '任务未完成' };
      var rw = task.reward;
      if (rw.shards) st.shards += rw.shards;
      if (rw.essence) st.essence += rw.essence;
      if (rw.partQuality) {
        var part = this._randomPartOfQuality(rw.partQuality);
        if (part) st.parts[part.id].fragments += 1;
      }
      st.daily.claimed.push(taskId);
      this.scheduleSave();
      this.emit();
      return { ok: true };
    }

    evaluateDaily(ev) {
      var st = this.state;
      DATA.DAILY_POOL.forEach(function (t) {
        try { if (t.check(st, ev)) st.daily.ready[t.id] = true; } catch (e) {}
      });
    }

    synthesizeImmortalToken(catId) {
      var cat = DATA.CATEGORIES.find(function (c) { return c.id === catId; });
      if (!cat) return { ok: false, error: '类别无效' };
      var st = this.state;
      if (st.immortalTokens[catId]) return { ok: false, error: '已解锁' };
      if (DATA.codexOwned(st, catId) < DATA.codexCount(catId)) return { ok: false, error: '图鉴尚未集齐' };
      var ip = DATA.partById(cat.immortal);
      var frag = st.parts[ip.id].fragments;
      var waive = Math.min(frag, DATA.ECON.immortal.fragmentWaive);
      var cost = Math.max(0, DATA.ECON.immortal.tokenEssence - waive * DATA.ECON.immortal.fragmentWaiveEssenceEach);
      if (st.essence < cost) return { ok: false, error: '灵魂精华不足（需 ' + cost + '）' };
      st.essence -= cost;
      st.immortalTokens[catId] = true;
      st.parts[ip.id].owned = true;
      this.checkAchievements();
      this.scheduleSave();
      this.emit();
      return { ok: true, cost: cost };
    }

    checkAchievements() {
      var st = this.state;
      DATA.ACHIEVEMENTS.forEach(function (a) {
        if (st.achievements[a.id]) return;
        var done = false;
        if (a.id === 'ach_first_chest') done = st.stats.chestsOpened >= 1;
        else if (a.id === 'ach_games_50') done = st.stats.games >= 50;
        else if (a.id === 'ach_score_1000') done = st.stats.bestScore >= 1000;
        else if (a.id === 'ach_codex_80') done = DATA.codexRate(st) >= 0.8;
        else if (a.id.indexOf('ach_cat_') === 0) {
          var catId = a.id.slice('ach_cat_'.length);
          done = DATA.codexOwned(st, catId) >= DATA.codexCount(catId);
        }
        if (done) {
          st.achievements[a.id] = true;
          if (a.reward.essence) st.essence += a.reward.essence;
          if (a.reward.immortalChest) st.immortalChests += a.reward.immortalChest;
        }
      });
    }

    /* ---------- 调试 ---------- */
    applyCode(code) {
      var c = String(code || '').trim().toUpperCase();
      if (c !== 'YMYC') return { ok: false, error: '兑换码无效' };
      var st = this.state;
      var cfg = DATA.ECON.codeYMYC;
      st.shards += cfg.shards;
      st.essence += cfg.essence;
      st.fateSand += (cfg.fateSand || 0);
      DATA.DYES.forEach(function (d) { st.dyes[d.id].unlocked = true; });
      DATA.PARTS.forEach(function (p) {
        var v = st.parts[p.id];
        v.owned = true;
        if (p.branch === 'dual') { v.stars = 2; v.branch = null; }
      });
      st.debugUnlocked = true;
      st.codeApplied = true;
      this.checkAchievements();
      this.scheduleSave();
      this.emit();
      return { ok: true };
    }

    resetAll() {
      this.state = defaultState();
      this._saveLocal();
      if (this._online && this._callables && this.profile && this.profile !== 'guest') {
        var self = this;
        this._getToken().then(function (token) {
          if (!token) return;
          self._callables.httpsCallable('saveWorkshop')({ idToken: token, state: self.state, rev: self.state.rev }).catch(function () {});
        });
      }
      this.emit();
      return { ok: true };
    }
  }

  var instance = new WorkshopState();
  instance.init(); // 加载即初始化（读本地缓存，登录态异步拉云端）
  global.SkinState = instance;
  if (typeof module !== 'undefined' && module.exports) module.exports = instance;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
