(function (global) {
  'use strict';

  /* 皮肤工坊 · UI
   * - 注入样式与 DOM 到 #ovWorkshop（index.html 提供空壳）
   * - 标签：装备 / 背包 / 炼金宝箱 / 图鉴 / 套装 / 染料工坊 / 每日 / 设置
   * - 预览 Canvas（∞ 蛇）+ 背景 Canvas，开箱动画，分支选择，调试兑换码 */

  var DATA = global.SkinData;
  var STATE = global.SkinState;
  var RENDER = global.SkinRender;

  var CSS = `
  #ovWorkshop{background:transparent;padding:0}
  .ws-root{position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;color:#e8e3f0;
    font-family:"Georgia","Times New Roman","Songti SC","SimSun","Noto Serif SC",serif}
  #wsBg{position:absolute;inset:0;width:100%;height:100%;z-index:0}
  .ws-top{position:relative;z-index:3;display:flex;justify-content:space-between;align-items:center;padding:10px 14px;gap:10px}
  .ws-currency{font-size:14px;letter-spacing:1px;color:#ffd54f;text-shadow:0 0 12px rgba(255,200,60,.6);white-space:nowrap}
  .ws-currency b{color:#c9b8ff;margin-left:8px}
  .ws-topbtns{display:flex;gap:8px}
  .ws-btn{cursor:pointer;border:1px solid rgba(255,213,79,.6);border-radius:20px;background:rgba(255,213,79,.10);
    color:#ffd54f;font-family:inherit;font-size:12px;letter-spacing:2px;padding:6px 14px;transition:all .2s}
  .ws-btn:hover{background:rgba(255,213,79,.28)}
  .ws-btn.ghost{border-color:rgba(180,150,255,.5);color:#c9b8ff;background:rgba(180,150,255,.08)}
  .ws-btn.ghost:hover{background:rgba(180,150,255,.22)}
  .ws-tabs{position:relative;z-index:3;display:flex;gap:6px;padding:0 14px 8px;flex-wrap:wrap}
  .ws-tab{cursor:pointer;border:1px solid rgba(255,213,79,.4);border-radius:16px;background:rgba(10,8,20,.6);
    color:#c9b8ff;font-family:inherit;font-size:13px;letter-spacing:2px;padding:6px 14px;transition:all .2s}
  .ws-tab.active{background:linear-gradient(180deg,rgba(255,213,79,.30),rgba(255,213,79,.10));color:#ffd54f;box-shadow:0 0 14px rgba(255,200,60,.35)}
  .ws-body{position:relative;z-index:2;flex:1;min-height:0;display:flex;flex-direction:column;padding:0 14px 12px}
  .ws-panel{display:none;flex:1;min-height:0}
  .ws-panel.active{display:flex;flex-direction:column;gap:10px;min-height:0}
  .ws-preview-wrap{flex:1;min-height:0;position:relative;border:1px solid rgba(255,213,79,.25);border-radius:12px;overflow:hidden;
    background:radial-gradient(600px 400px at 50% 40%,#171129 0%,#0b0916 60%,#05040c 100%);box-shadow:0 0 30px rgba(120,60,255,.15) inset}
  #wsPreview{position:absolute;inset:0;width:100%;height:100%;cursor:grab;touch-action:none}
  .ws-angle{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);display:flex;gap:6px;z-index:3}
  .ws-angle button{cursor:pointer;border:1px solid rgba(255,213,79,.4);border-radius:12px;background:rgba(10,8,20,.7);color:#c9b8ff;font-family:inherit;font-size:11px;padding:3px 10px}
  .ws-angle button.on{color:#ffd54f;border-color:#ffd54f}
  .ws-legend{position:absolute;top:8px;left:10px;right:10px;display:flex;justify-content:space-between;gap:8px;z-index:3;pointer-events:none}
  .ws-legend span{font-size:11px;letter-spacing:1px;color:rgba(232,227,240,.75);background:rgba(6,5,12,.6);padding:3px 8px;border-radius:10px}
  .ws-legend .res{color:#ffd54f}
  .ws-slots{display:flex;flex-direction:column;gap:6px;padding:8px 0}
  .ws-slot{display:flex;align-items:center;gap:10px;cursor:pointer;border:1px solid rgba(255,213,79,.35);border-radius:10px;
    background:rgba(10,8,20,.7);padding:7px 10px;transition:all .2s;text-align:left;font-family:inherit;color:#e8e3f0}
  .ws-slot:hover{border-color:#ffd54f;box-shadow:0 0 12px rgba(255,200,60,.25)}
  .ws-slot.on{border-color:#ffd54f;background:rgba(255,213,79,.12)}
  .ws-slot .ic{width:22px;height:22px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:14px}
  .ws-slot .nm{flex:1;font-size:13px;letter-spacing:1px}
  .ws-slot .st{font-size:11px;color:#c9b8ff}
  .ws-partlist{max-height:38%;min-height:90px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;border-top:1px solid rgba(255,213,79,.15);padding-top:8px}
  .ws-card{display:flex;align-items:center;gap:10px;border:1px solid rgba(255,255,255,.12);border-radius:10px;background:rgba(10,8,20,.75);
    padding:7px 10px;cursor:pointer;transition:all .2s}
  .ws-card:hover{transform:translateY(-1px)}
  .ws-card .q{border-left:4px solid #888}
  .ws-card.owned{opacity:1}
  .ws-card.locked{opacity:.55;filter:grayscale(1)}
  .ws-card .nm{flex:1;font-size:13px}
  .ws-card .meta{font-size:11px;color:#c9b8ff;display:flex;gap:6px;align-items:center}
  .ws-mini{cursor:pointer;border:1px solid rgba(255,213,79,.5);border-radius:12px;background:rgba(255,213,79,.10);color:#ffd54f;
    font-family:inherit;font-size:11px;padding:3px 9px}
  .ws-mini.purple{border-color:rgba(180,150,255,.55);color:#c9b8ff;background:rgba(180,150,255,.10)}
  .ws-mini:disabled{opacity:.4;cursor:default}
  .ws-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;overflow-y:auto;padding:4px}
  .ws-chest-card{border:1px solid rgba(255,213,79,.4);border-radius:12px;background:rgba(10,8,20,.8);padding:12px;display:flex;flex-direction:column;gap:8px}
  .ws-chest-card h3{font-size:15px;letter-spacing:2px;color:#ffd54f}
  .ws-chest-card p{font-size:11px;color:rgba(232,227,240,.7);line-height:1.7}
  .ws-chest-card .price{font-size:13px;color:#c9b8ff}
  .ws-chest-card .openbtn{margin-top:auto}
  .ws-set-card{border:1px solid rgba(180,150,255,.35);border-radius:12px;background:rgba(10,8,20,.8);padding:12px;display:flex;flex-direction:column;gap:6px}
  .ws-set-card h3{font-size:14px;letter-spacing:2px;color:#c9b8ff}
  .ws-set-card .prog{font-size:12px;color:#ffd54f}
  .ws-set-card .parts{font-size:11px;color:rgba(232,227,240,.75);line-height:1.8}
  .ws-dye-row{display:flex;gap:12px;flex-wrap:wrap;align-items:center}
  .ws-swatch{width:44px;height:44px;border-radius:50%;cursor:pointer;border:2px solid rgba(255,255,255,.25);position:relative;transition:all .2s}
  .ws-swatch:hover{transform:scale(1.08)}
  .ws-swatch.locked{filter:grayscale(1);opacity:.5;cursor:default}
  .ws-swatch .nm{position:absolute;bottom:-16px;left:50%;transform:translateX(-50%);font-size:10px;color:#e8e3f0;white-space:nowrap}
  .ws-slot-dye{flex:1;min-width:160px;border:1px solid rgba(255,213,79,.3);border-radius:10px;background:rgba(10,8,20,.7);padding:8px 10px;font-size:12px;color:#c9b8ff}
  .ws-daily-item{border:1px solid rgba(120,255,170,.25);border-radius:10px;background:rgba(10,8,20,.7);padding:10px;display:flex;align-items:center;gap:10px}
  .ws-daily-item.done{border-color:rgba(120,255,170,.6)}
  .ws-daily-item .nm{flex:1;font-size:13px}
  .ws-daily-item .rw{font-size:11px;color:#ffd54f}
  .ws-modal{position:absolute;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;background:rgba(4,3,10,.78);backdrop-filter:blur(3px)}
  .ws-modal.hidden{display:none}
  .ws-box{max-width:min(420px,90vw);width:100%;border:1px solid rgba(255,213,79,.5);border-radius:14px;background:linear-gradient(180deg,#171129,#0b0916);
    padding:18px;box-shadow:0 0 40px rgba(255,200,60,.2);display:flex;flex-direction:column;gap:12px;text-align:center}
  .ws-box h2{font-size:18px;letter-spacing:3px;color:#ffd54f}
  .ws-box .sub{font-size:12px;color:#c9b8ff;line-height:1.8}
  .ws-branch-row{display:flex;gap:10px;justify-content:center}
  .ws-branch-btn{flex:1;cursor:pointer;border-radius:12px;padding:14px;border:1px solid;font-family:inherit;transition:all .2s}
  .ws-branch-btn.light{border-color:rgba(255,224,140,.8);background:rgba(255,224,140,.12);color:#ffe9a8}
  .ws-branch-btn.dark{border-color:rgba(170,110,255,.8);background:rgba(170,110,255,.12);color:#d9c2ff}
  .ws-branch-btn:hover{transform:translateY(-2px)}
  .ws-chest-anim{font-size:72px;animation:wsPulse 1s ease infinite}
  @keyframes wsPulse{0%,100%{transform:scale(1);filter:brightness(1)}50%{transform:scale(1.18);filter:brightness(1.5)}}
  .ws-reveal{animation:wsReveal .5s ease}
  @keyframes wsReveal{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
  .ws-result-line{font-size:14px;color:#e8e3f0;letter-spacing:1px}
  .ws-input{width:100%;border:1px solid rgba(255,213,79,.4);border-radius:8px;background:rgba(6,5,12,.8);color:#e8e3f0;
    font-family:inherit;font-size:14px;padding:8px 10px;text-align:center;letter-spacing:4px}
  .ws-section-title{font-size:14px;letter-spacing:3px;color:#ffd54f;margin:4px 0 2px;text-align:left}
  .ws-ach-item{display:flex;align-items:center;gap:8px;font-size:12px;color:rgba(232,227,240,.8);padding:3px 0}
  .ws-ach-item.done{color:#7dffb0}
  .ws-panel-bg{overflow-y:auto;display:flex;flex-direction:column;gap:8px;flex:1;min-height:0}
  @media (max-width:560px){.ws-tab{font-size:12px;padding:5px 10px}.ws-currency{font-size:12px}}
  `;

  var el = {};
  var curTab = 'equip';
  var selSlot = 'headcrown';
  var yaw = 0;
  var branchOverride = null;
  var rafId = 0;
  var lastFrame = 0;

  function $(id) { return document.getElementById(id); }

  function qSelAll(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function qualityColor(q) { var d = DATA.QUALITY[q]; return d ? d.color : '#888'; }
  function qualityName(q) { var d = DATA.QUALITY[q]; return d ? d.name : q; }
  function branchIcon(b) { return b === 'dark' ? '☾' : (b === 'light' ? '☀' : ''); }

  function fmt(n) { return String(Math.floor(n || 0)); }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function state() { return STATE.state; }

  function refreshCurrency() {
    var s = state();
    if (el.shards) el.shards.textContent = fmt(s.shards);
    if (el.essence) el.essence.textContent = fmt(s.essence);
  }
  /* ================= DOM 构建 ================= */
  var TABS = [
    { id: 'equip', name: '装备' }, { id: 'bag', name: '背包' }, { id: 'chest', name: '炼金宝箱' },
    { id: 'codex', name: '图鉴' }, { id: 'sets', name: '套装' }, { id: 'dye', name: '染料工坊' },
    { id: 'daily', name: '每日' }, { id: 'settings', name: '设置' }
  ];

  function buildDOM() {
    var style = document.createElement('style');
    style.id = 'ws-style';
    style.textContent = CSS;
    document.head.appendChild(style);

    var host = $('ovWorkshop');
    host.innerHTML =
      '<div class="ws-root">' +
      '<canvas id="wsBg"></canvas>' +
      '<div class="ws-top">' +
      '  <div class="ws-currency">💠 灵魂碎片 <b id="wsShards">0</b>　·　✨ 灵魂精华 <b id="wsEssence">0</b></div>' +
      '  <div class="ws-topbtns">' +
      '    <button class="ws-btn ghost" id="wsClose">返回</button>' +
      '    <button class="ws-btn" id="wsGear" title="调试 / 兑换码">⚙</button>' +
      '  </div>' +
      '</div>' +
      '<div class="ws-tabs" id="wsTabs">' + TABS.map(function (t) { return '<button class="ws-tab" data-tab="' + t.id + '">' + t.name + '</button>'; }).join('') + '</div>' +
      '<div class="ws-body">' +
      '  <div class="ws-panel active" data-panel="equip">' +
      '    <div class="ws-preview-wrap">' +
      '      <canvas id="wsPreview"></canvas>' +
      '      <div class="ws-legend"><span id="wsResonance"></span><span id="wsBranchLbl"></span></div>' +
      '      <div class="ws-angle">' +
      '        <button data-yaw="-1.2">左</button><button data-yaw="0" class="on">正</button>' +
      '        <button data-yaw="1.2">右</button><button data-yaw="0.6">侧</button>' +
      '        <button id="wsBranchToggle">预览：默认</button>' +
      '      </div>' +
      '    </div>' +
      '    <div class="ws-slots" id="wsSlots"></div>' +
      '    <div class="ws-partlist" id="wsPartList"></div>' +
      '  </div>' +
      '  <div class="ws-panel" data-panel="bag"><div class="ws-panel-bg" id="wsBag"></div></div>' +
      '  <div class="ws-panel" data-panel="chest"><div class="ws-grid" id="wsChest"></div></div>' +
      '  <div class="ws-panel" data-panel="codex"><div class="ws-panel-bg" id="wsCodex"></div></div>' +
      '  <div class="ws-panel" data-panel="sets"><div class="ws-grid" id="wsSets"></div></div>' +
      '  <div class="ws-panel" data-panel="dye"><div class="ws-panel-bg" id="wsDye"></div></div>' +
      '  <div class="ws-panel" data-panel="daily"><div class="ws-panel-bg" id="wsDaily"></div></div>' +
      '  <div class="ws-panel" data-panel="settings"><div class="ws-panel-bg" id="wsSettings"></div></div>' +
      '</div>' +
      '</div>' +
      '<div class="ws-modal hidden" id="wsModalBranch"></div>' +
      '<div class="ws-modal hidden" id="wsModalChest"></div>' +
      '<div class="ws-modal hidden" id="wsModalCode"></div>' +
      '<div class="ws-modal hidden" id="wsModalInfo"></div>' +
      '<div class="ws-modal hidden" id="wsModalConfirm"></div>';

    el.shards = $('wsShards'); el.essence = $('wsEssence');
    el.bg = $('wsBg'); el.preview = $('wsPreview');
    el.slots = $('wsSlots'); el.partList = $('wsPartList');
    el.resonance = $('wsResonance'); el.branchLbl = $('wsBranchLbl');
    el.bag = $('wsBag'); el.chest = $('wsChest'); el.codex = $('wsCodex');
    el.sets = $('wsSets'); el.dye = $('wsDye'); el.daily = $('wsDaily'); el.settings = $('wsSettings');

    $('wsClose').addEventListener('click', close);
    $('wsGear').addEventListener('click', openCodeModal);
    $('wsBranchToggle').addEventListener('click', function () {
      branchOverride = branchOverride === null ? 'light' : (branchOverride === 'light' ? 'dark' : null);
      renderEquip();
    });
    qSelAll('#wsTabs .ws-tab').forEach(function (b) {
      b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
    });
    qSelAll('.ws-angle [data-yaw]').forEach(function (b) {
      b.addEventListener('click', function () {
        yaw = parseFloat(b.getAttribute('data-yaw'));
        qSelAll('.ws-angle [data-yaw]').forEach(function (x) { x.classList.toggle('on', x === b); });
      });
    });
    // 预览拖拽旋转
    var drag = null;
    el.preview.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY }; el.preview.setPointerCapture(e.pointerId); });
    el.preview.addEventListener('pointermove', function (e) {
      if (!drag) return;
      yaw = clamp(yaw + (e.clientX - drag.x) * 0.01, -1.4, 1.4);
      drag.x = e.clientX; drag.y = e.clientY;
    });
    el.preview.addEventListener('pointerup', function () { drag = null; });
    el.preview.addEventListener('pointercancel', function () { drag = null; });
  }

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function showTab(id) {
    curTab = id;
    qSelAll('#wsTabs .ws-tab').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-tab') === id); });
    qSelAll('.ws-panel').forEach(function (p) { p.classList.toggle('active', p.getAttribute('data-panel') === id); });
    renderTab(id);
  }

  function renderTab(id) {
    if (id === 'equip') renderEquip();
    else if (id === 'bag') renderBag();
    else if (id === 'chest') renderChest();
    else if (id === 'codex') renderCodex();
    else if (id === 'sets') renderSets();
    else if (id === 'dye') renderDye();
    else if (id === 'daily') renderDaily();
    else if (id === 'settings') renderSettings();
  }

  /* ================= 装备页 ================= */
  function renderEquip() {
    var s = state();
    el.slots.innerHTML = DATA.CATEGORIES.map(function (c) {
      var pid = s.equipped[c.slot];
      var def = DATA.partById(pid);
      var v = s.parts[pid];
      var owned = !!(v && v.owned);
      return '<div class="ws-slot' + (selSlot === c.id ? ' on' : '') + '" data-slot="' + c.id + '">' +
        '<span class="ic" style="background:' + qualityColor(def.quality) + '22;border:1px solid ' + qualityColor(def.quality) + '55"></span>' +
        '<span class="nm">' + esc(def.name) + '</span>' +
        '<span class="st">' + (owned ? (starsText(v) + branchIcon(v.branch)) : '未拥有') + '</span>' +
        '</div>';
    }).join('');
    qSelAll('#wsSlots .ws-slot').forEach(function (b) {
      b.addEventListener('click', function () { selSlot = b.getAttribute('data-slot'); renderEquip(); });
    });
    el.resonance.textContent = '';
    var res = STATE.currentResonance();
    if (res) el.resonance.textContent = '共鸣：' + res.name + '（' + res.count + '/6）' + (res.tier >= 2 ? ' · 高阶' : ' · 初阶');
    el.branchLbl.textContent = '装备 ' + equippedNonBasic() + ' 件';
    renderPartList();
  }

  function equippedNonBasic() {
    return STATE.equippedCount();
  }

  function starsText(v) {
    if (!v) return '';
    if (v.stars === 0) return '';
    var str = '';
    for (var i = 0; i < v.stars; i++) str += '★';
    return str + ' ';
  }

  function renderPartList() {
    var parts = DATA.partsInCat(selSlot).slice().sort(function (a, b) { return DATA.QUALITY[a.quality].order - DATA.QUALITY[b.quality].order; });
    el.partList.innerHTML = parts.map(function (p) {
      var v = state().parts[p.id];
      var qc = qualityColor(p.quality);
      var locked = !v.owned;
      var meta = [];
      if (p.branch === 'dual' && v.owned) meta.push(branchIcon(v.branch) || '路线待定');
      if (v.fragments > 0) meta.push('碎片×' + v.fragments);
      if (p.quality === 'immortal' && v.owned) meta.push('不朽');
      return '<div class="ws-card q' + (locked ? ' locked' : ' owned') + '" data-part="' + p.id + '" style="border-left-color:' + qc + '">' +
        '<span class="nm">' + esc(p.name) + ' <span style="color:' + qc + '">[' + qualityName(p.quality) + ']</span>' +
        (v.owned ? ' ' + starsText(v) : '') + '</span>' +
        '<span class="meta">' + meta.join(' · ') + '</span>' +
        cardActions(p, v) +
        '</div>';
    }).join('');
    qSelAll('#wsPartList .ws-card').forEach(function (card) {
      card.addEventListener('click', function () { onCardClick(card.getAttribute('data-part')); });
    });
    qSelAll('#wsPartList [data-act]').forEach(function (btn) {
      btn.addEventListener('click', function (e) { e.stopPropagation(); onCardAction(btn.getAttribute('data-part'), btn.getAttribute('data-act')); });
    });
  }

  function cardActions(p, v) {
    if (!v.owned) {
      var need = DATA.ECON.compose[p.quality];
      var can = v.fragments >= need;
      return '<button class="ws-mini" data-part="' + p.id + '" data-act="compose" ' + (can ? '' : 'disabled') + '>合成(' + v.fragments + '/' + need + ')</button>';
    }
    if (p.branch === 'dual') {
      if (v.stars < 2) {
        return '<button class="ws-mini" data-part="' + p.id + '" data-act="star">升星</button>' +
          (v.stars >= 1 && v.branch ? '<button class="ws-mini purple" data-part="' + p.id + '" data-act="reset">重置路线</button>' : '');
      }
      if (!v.branch) return '<button class="ws-mini" data-part="' + p.id + '" data-act="star">选择路线</button>';
      return '<button class="ws-mini purple" data-part="' + p.id + '" data-act="reset">重置路线</button>';
    }
    return '';
  }

  function onCardClick(partId) {
    var p = DATA.partById(partId);
    var v = state().parts[partId];
    if (v.owned) {
      var r = STATE.equip(partId);
      if (!r.ok) infoModal(r.error || '无法装备');
      renderEquip();
    } else {
      var need = DATA.ECON.compose[p.quality];
      infoModal('「' + p.name + '」碎片 ' + v.fragments + '/' + need + '，集齐后可合成。' + (p.branch === 'dual' ? '合成后可升星选择光明/暗影路线。' : ''));
    }
  }

  function onCardAction(partId, act) {
    var p = DATA.partById(partId);
    var v = state().parts[partId];
    if (act === 'compose') {
      var r = STATE.composePart(partId);
      if (!r.ok) infoModal(r.error || '合成失败');
      renderEquip();
    } else if (act === 'star') {
      if (!v.branch && v.stars === 0) openBranchModal(partId, false);
      else if (!v.branch) openBranchModal(partId, true);
      else {
        var r2 = STATE.starUp(partId);
        if (!r2.ok) infoModal(r2.error || '升星失败');
        renderEquip();
      }
    } else if (act === 'reset') {
      confirmModal('使用 1 个逆命之沙重置「' + p.name + '」？星级将回到 0，路线清空（分支足迹保留），资源不返还。', function () {
        var r3 = STATE.resetBranch(partId);
        if (!r3.ok) infoModal(r3.error || '重置失败');
        renderEquip();
      });
    }
  }

  /* ================= 背包页 ================= */
  function renderBag() {
    var s = state();
    var html = '<div class="ws-section-title">库存</div>' +
      '<div class="ws-currency">💠 ' + fmt(s.shards) + '　✨ ' + fmt(s.essence) + '　⌛ 逆命之沙 ×' + fmt(s.fateSand) + '　🎁 不朽宝箱 ×' + fmt(s.immortalChests) + '</div>' +
      '<div class="ws-section-title">已拥有皮肤</div>';
    var owned = DATA.PARTS.filter(function (p) { return s.parts[p.id].owned; });
    html += owned.map(function (p) {
      var v = s.parts[p.id];
      var qc = qualityColor(p.quality);
      return '<div class="ws-card q" style="border-left-color:' + qc + '">' +
        '<span class="nm">' + esc(p.name) + ' <span style="color:' + qc + '">[' + qualityName(p.quality) + ']</span> ' + starsText(v) + branchIcon(v.branch) + '</span>' +
        '<span class="meta">' + (v.fragments > 0 ? '碎片×' + v.fragments : '') + '</span>' +
        (v.fragments > 0 ? '<button class="ws-mini purple" data-smelt="' + p.id + '">熔炼</button>' : '') +
        '</div>';
    }).join('') || '<div class="ws-daily-item">暂无已拥有皮肤</div>';
    el.bag.innerHTML = html;
    qSelAll('#wsBag [data-smelt]').forEach(function (b) {
      b.addEventListener('click', function () {
        var pid = b.getAttribute('data-smelt');
        var r = STATE.smeltFragments(pid, state().parts[pid].fragments);
        if (!r.ok) infoModal(r.error || '熔炼失败');
        renderBag();
      });
    });
  }

  /* ================= 宝箱页 ================= */
  function renderChest() {
    var s = state();
    el.chest.innerHTML = DATA.CHESTS.map(function (c) {
      var price = c.price === null ? '仅成就奖励' : '💠 ' + c.price;
      var dis = (c.price !== null && s.shards < c.price) || (c.price === null && s.immortalChests < 1);
      return '<div class="ws-chest-card">' +
        '<h3>' + c.name + '</h3>' +
        '<p>' + c.desc + '</p>' +
        '<div class="price">' + price + '</div>' +
        '<button class="ws-mini openbtn" data-chest="' + c.id + '" ' + (dis ? 'disabled' : '') + '>开启</button>' +
        '</div>';
    }).join('');
    qSelAll('#wsChest [data-chest]').forEach(function (b) {
      b.addEventListener('click', function () {
        var cid = b.getAttribute('data-chest');
        if (cid === 'immortal') {
          var opts = DATA.CATEGORIES.map(function (c) { return '<option value="' + c.id + '">' + c.name + '</option>'; }).join('');
          infoModalWith('选择不朽宝箱目标类别', '<select id="wsImmortalCat" style="width:100%;padding:8px;border-radius:8px;background:#0b0916;color:#e8e3f0;border:1px solid rgba(255,213,79,.4)">' + opts + '</select>', [
            { label: '开启', fn: function () { var cat = $('wsImmortalCat').value; doOpenChest('immortal', cat); } }
          ]);
          return;
        }
        doOpenChest(cid, null);
      });
    });
  }

  function doOpenChest(chestId, cat) {
    var r = STATE.openChest(chestId, cat);
    if (!r.ok) { infoModal(r.error || '无法开启'); return; }
    openChestResult(r);
    renderChest();
  }
  /* ================= 图鉴页 ================= */
  function renderCodex() {
    var s = state();
    el.codex.innerHTML = DATA.CATEGORIES.map(function (c) {
      var entries = DATA.codexEntries(c.id);
      var ownedN = DATA.codexOwned(s, c.id);
      var total = entries.length;
      var ip = DATA.partById(c.immortal);
      var ipv = s.parts[ip.id];
      var token = s.immortalTokens[c.id];
      var full = ownedN >= total;
      var needEss = Math.max(0, DATA.ECON.immortal.tokenEssence - Math.min(ipv.fragments, DATA.ECON.immortal.fragmentWaive) * DATA.ECON.immortal.fragmentWaiveEssenceEach);
      var rows = entries.map(function (e) {
        var p = DATA.partById(e.partId);
        var pv2 = s.parts[e.partId];
        var ownedE = e.branch === null ? !!pv2.owned : !!(pv2.owned && pv2.branchesSeen && pv2.branchesSeen.indexOf(e.branch) >= 0);
        var qc = qualityColor(p.quality);
        return '<div class="ws-daily-item" style="border-color:' + (ownedE ? 'rgba(125,255,176,.5)' : 'rgba(255,255,255,.12)') + '">' +
          '<span class="nm">' + (e.branch ? branchIcon(e.branch) + ' ' : '') + esc(p.name) + (e.branch ? '·' + (e.branch === 'light' ? '光明' : '暗影') : '') + '</span>' +
          '<span class="meta" style="color:' + qc + '">' + (ownedE ? '已收集' : '未收集') + '</span>' +
          '</div>';
      }).join('');
      var immoHtml = '<div class="ws-daily-item" style="border-color:' + (token ? 'rgba(255,170,90,.6)' : 'rgba(255,255,255,.12)') + '">' +
        '<span class="nm">' + esc(ip.name) + ' <span style="color:' + qualityColor('immortal') + '">[不朽]</span></span>' +
        '<span class="meta">' + (token ? '已解锁' : '碎片×' + ipv.fragments) + '</span>' +
        (token ? '' : '<button class="ws-mini" data-immortal="' + c.id + '" ' + (full ? '' : 'disabled') + '>合成不朽之证(' + needEss + '精华)</button>') +
        '</div>';
      return '<div class="ws-section-title">' + c.name + ' · ' + ownedN + '/' + total + (full ? ' · 已集齐 ✓' : '') + '</div>' +
        '<div class="ws-panel-bg" style="gap:4px">' + rows + immoHtml + '</div>';
    }).join('');
    qSelAll('#wsCodex [data-immortal]').forEach(function (b) {
      b.addEventListener('click', function () {
        var catId = b.getAttribute('data-immortal');
        confirmModal('消耗灵魂精华合成「' + cName(catId) + '·不朽之证」，永久解锁该类别不朽皮肤？（不朽碎片可抵扣精华）', function () {
          var r = STATE.synthesizeImmortalToken(catId);
          if (!r.ok) infoModal(r.error || '合成失败');
          renderCodex();
        });
      });
    });
  }

  function cName(catId) {
    var c = DATA.CATEGORIES.find(function (x) { return x.id === catId; });
    return c ? c.name : catId;
  }

  /* ================= 套装页 ================= */
  function renderSets() {
    var s = state();
    var res = STATE.currentResonance();
    el.sets.innerHTML = DATA.SETS.map(function (set) {
      var ownedN = 0, eqN = 0;
      set.parts.forEach(function (pid) {
        if (s.parts[pid].owned) ownedN++;
        for (var k in s.equipped) if (s.equipped[k] === pid) eqN++;
      });
      var active = res && res.setId === set.id;
      var tier = eqN >= 6 ? '高阶共鸣' : (eqN >= 4 ? '初阶共鸣' : '未激活');
      var partNames = set.parts.map(function (pid) {
        var p = DATA.partById(pid);
        var eq = s.equipped[p.cat] === pid;
        var own = s.parts[pid].owned;
        return '<span style="color:' + (eq ? '#ffd54f' : (own ? '#c9b8ff' : '#555')) + '">' + esc(p.name) + '</span>';
      }).join(' / ');
      return '<div class="ws-set-card" style="border-color:' + (active ? '#ffd54f' : 'rgba(180,150,255,.35)') + '">' +
        '<h3>' + set.name + (active ? ' ★' : '') + '</h3>' +
        '<div class="prog">共鸣：' + tier + '（已装备 ' + eqN + '/6 · 已拥有 ' + ownedN + '/6）</div>' +
        '<div class="parts">' + partNames + '</div>' +
        '<div style="font-size:11px;color:rgba(232,227,240,.65)">' + set.desc + '</div>' +
        '<button class="ws-mini" data-set="' + set.id + '">一键装备已拥有</button>' +
        '</div>';
    }).join('');
    qSelAll('#wsSets [data-set]').forEach(function (b) {
      b.addEventListener('click', function () {
        var setId = b.getAttribute('data-set');
        var set = DATA.setById(setId);
        set.parts.forEach(function (pid) {
          if (state().parts[pid].owned) STATE.equip(pid);
        });
        renderSets();
      });
    });
  }

  /* ================= 染料工坊页 ================= */
  function renderDye() {
    var s = state();
    var sel = 'primary';
    el.dye.innerHTML =
      '<div class="ws-section-title">当前配色</div>' +
      '<div class="ws-dye-row">' +
      '  <div class="ws-slot-dye" data-dyeslot="primary">主色：' + (s.colorScheme.primary ? dyeName(s.colorScheme.primary) : '默认（金→紫）') + '</div>' +
      '  <div class="ws-slot-dye" data-dyeslot="secondary">辅色：' + (s.colorScheme.secondary ? dyeName(s.colorScheme.secondary) : '默认') + '</div>' +
      '</div>' +
      '<div class="ws-section-title">炼金染料（点击应用到选中槽位）</div>' +
      '<div class="ws-dye-row" id="wsDyeRow">' +
      DATA.DYES.map(function (d) {
        var unlocked = s.dyes[d.id].unlocked;
        var grad = d.id === 'dye_rainbow' ? 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)' : 'radial-gradient(' + rgbCss(d.primary) + ',' + rgbCss(d.secondary) + ')';
        return '<div class="ws-swatch' + (unlocked ? '' : ' locked') + '" data-dye="' + d.id + '" title="' + esc(d.desc) + '" style="background:' + grad + '">' +
          '<span class="nm">' + esc(d.name) + '</span></div>';
      }).join('') +
      '</div>' +
      '<div class="ws-dye-row"><button class="ws-mini purple" id="wsDyeClear">恢复默认配色</button></div>';
    qSelAll('#wsDye [data-dyeslot]').forEach(function (b) {
      b.addEventListener('click', function () { sel = b.getAttribute('data-dyeslot'); renderDye(); });
    });
    qSelAll('#wsDyeRow .ws-swatch').forEach(function (b) {
      b.addEventListener('click', function () {
        var did = b.getAttribute('data-dye');
        if (!s.dyes[did].unlocked) { infoModal('染料「' + dyeName(did) + '」尚未解锁（可通过宝箱与挑战获得）'); return; }
        var r = STATE.applyDye(did, sel);
        if (!r.ok) infoModal(r.error || '应用失败');
        renderDye();
      });
    });
    $('wsDyeClear').addEventListener('click', function () {
      STATE.state.colorScheme.primary = null;
      STATE.state.colorScheme.secondary = null;
      STATE.scheduleSave();
      renderDye();
    });
  }

  function dyeName(id) { var d = DATA.dyeById(id); return d ? d.name : id; }
  function rgbCss(c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }

  /* ================= 每日页 ================= */
  function renderDaily() {
    var s = state();
    var tasks = DATA.dailyTasks();
    el.daily.innerHTML =
      '<div class="ws-section-title">今日任务（' + DATA.todayStr() + '）</div>' +
      tasks.map(function (t) {
        var ready = !!s.daily.ready[t.id];
        var claimed = s.daily.claimed.indexOf(t.id) >= 0;
        var rw = t.reward;
        var rwTxt = [];
        if (rw.shards) rwTxt.push('碎片+' + rw.shards);
        if (rw.essence) rwTxt.push('精华+' + rw.essence);
        if (rw.partQuality) rwTxt.push(qualityName(rw.partQuality) + '碎片×1');
        var btn = claimed ? '<span class="meta">已领取</span>' :
          (ready ? '<button class="ws-mini" data-claim="' + t.id + '">领取</button>' : '<span class="meta">未完成</span>');
        return '<div class="ws-daily-item' + (ready ? ' done' : '') + '">' +
          '<span class="nm">' + esc(t.name) + '<br><span style="font-size:11px;color:rgba(232,227,240,.6)">' + esc(t.desc) + '</span></span>' +
          '<span class="rw">' + rwTxt.join(' · ') + '</span>' + btn + '</div>';
      }).join('') +
      '<div class="ws-section-title">成就</div>' +
      DATA.ACHIEVEMENTS.map(function (a) {
        return '<div class="ws-ach-item' + (s.achievements[a.id] ? ' done' : '') + '">' +
          (s.achievements[a.id] ? '✓' : '○') + ' ' + esc(a.name) + ' — ' + esc(a.desc) + '</div>';
      }).join('');
    qSelAll('#wsDaily [data-claim]').forEach(function (b) {
      b.addEventListener('click', function () {
        var r = STATE.claimDaily(b.getAttribute('data-claim'));
        if (!r.ok) infoModal(r.error || '领取失败');
        renderDaily();
      });
    });
  }

  /* ================= 设置页 ================= */
  function renderSettings() {
    var s = state();
    var debugHtml = '';
    if (s.debugUnlocked || s.codeApplied) {
      debugHtml = '<div class="ws-section-title">调试工具</div>' +
        '<div class="ws-dye-row">' +
        '<button class="ws-mini" data-sim="bronze">模拟青铜</button>' +
        '<button class="ws-mini" data-sim="silver">模拟白银</button>' +
        '<button class="ws-mini" data-sim="gold">模拟黄金</button>' +
        '<button class="ws-mini" data-sim="immortal">模拟不朽</button>' +
        '</div>' +
        '<div class="ws-dye-row"><button class="ws-mini purple" id="wsDebugReset">重置工坊数据</button></div>';
    }
    el.settings.innerHTML =
      '<div class="ws-section-title">账号</div>' +
      '<div class="ws-currency">当前档案：' + esc(STATE.profile) + '（' + (STATE._online ? '在线' : '本地') + '）</div>' +
      '<div class="ws-section-title">兑换码</div>' +
      '<div class="ws-dye-row"><input class="ws-input" id="wsCodeInput" placeholder="输入兑换码" maxlength="16"></div>' +
      '<div class="ws-dye-row"><button class="ws-mini" id="wsCodeApply">兑换</button></div>' +
      debugHtml +
      '<div class="ws-section-title">数据统计</div>' +
      '<div class="ws-currency">局数 ' + fmt(s.stats.games) + ' · 最高分 ' + fmt(s.stats.bestScore) + ' · 开箱 ' + fmt(s.stats.chestsOpened) + ' · 熔炼 ' + fmt(s.stats.smeltedFragments) + ' · 升星 ' + fmt(s.stats.starUps) + '</div>' +
      '<div class="ws-section-title">图鉴总进度</div>' +
      '<div class="ws-currency">' + Math.round(DATA.codexRate(s) * 100) + '%</div>' +
      '<div class="ws-section-title">说明</div>' +
      '<div class="sub" style="font-size:11px;color:rgba(232,227,240,.6);line-height:1.8">皮肤为炼金造物：集碎片合成、升星选光明/暗影路线、满星强化；装备同套装 4 件触发初阶共鸣、6 件触发高阶共鸣（反转时显图腾）；不朽皮肤需图鉴全收集 + 灵魂精华合成「不朽之证」解锁。</div>';
    if (debugHtml) {
      qSelAll('#wsSettings [data-sim]').forEach(function (b) {
        b.addEventListener('click', function () { doOpenChest(b.getAttribute('data-sim'), null); });
      });
      $('wsDebugReset').addEventListener('click', function () {
        confirmModal('确定重置工坊数据？所有皮肤/碎片/货币将清空。', function () { STATE.resetAll(); showTab(curTab); });
      });
    }
    $('wsCodeApply').addEventListener('click', function () {
      var code = $('wsCodeInput').value;
      var r = STATE.applyCode(code);
      if (!r.ok) { infoModal(r.error || '无效兑换码'); return; }
      infoModal('兑换成功：+10000 碎片、+1000 精华、全部染料、全部皮肤（2 星，请为每件选择路线）');
      renderSettings();
      renderEquip();
    });
  }
  /* ================= 弹窗 ================= */
  function showModal(id, html) {
    var m = $(id);
    m.innerHTML = html;
    m.classList.remove('hidden');
  }
  function hideModal(id) { $(id).classList.add('hidden'); $(id).innerHTML = ''; }

  function modalBtn(label, fn, cls) {
    return '<button class="ws-mini' + (cls ? ' ' + cls : '') + '" data-mbtn="1">' + label + '</button>';
  }

  function infoModal(msg) {
    showModal('wsModalInfo', '<div class="ws-box"><h2>提示</h2><div class="sub">' + esc(msg) + '</div>' +
      '<div class="ws-branch-row">' + modalBtn('确定') + '</div></div>');
    qSelAll('#wsModalInfo [data-mbtn]').forEach(function (b) { b.addEventListener('click', function () { hideModal('wsModalInfo'); }); });
  }

  function infoModalWith(title, bodyHtml, actions) {
    var btns = actions.map(function (a, i) { return '<button class="ws-mini' + (i === 0 ? '' : ' purple') + '" data-mbtn="' + i + '">' + a.label + '</button>'; }).join('');
    showModal('wsModalInfo', '<div class="ws-box"><h2>' + esc(title) + '</h2><div class="sub">' + bodyHtml + '</div><div class="ws-branch-row">' + btns + '</div></div>');
    qSelAll('#wsModalInfo [data-mbtn]').forEach(function (b) {
      b.addEventListener('click', function () {
        var idx = parseInt(b.getAttribute('data-mbtn'), 10);
        hideModal('wsModalInfo');
        if (actions[idx] && actions[idx].fn) actions[idx].fn();
      });
    });
  }

  function confirmModal(msg, yesFn) {
    showModal('wsModalConfirm', '<div class="ws-box"><h2>确认</h2><div class="sub">' + esc(msg) + '</div>' +
      '<div class="ws-branch-row">' + modalBtn('取消', null, 'purple') + modalBtn('确定') + '</div></div>');
    var btns = qSelAll('#wsModalConfirm [data-mbtn]');
    btns[0].addEventListener('click', function () { hideModal('wsModalConfirm'); });
    btns[1].addEventListener('click', function () { hideModal('wsModalConfirm'); yesFn(); });
  }

  /* 分支选择（升星 0→1 或补选路线） */
  function openBranchModal(partId, isChoose) {
    var p = DATA.partById(partId);
    var html = '<div class="ws-box"><h2>' + esc(p.name) + '</h2>' +
      '<div class="sub">' + (isChoose ? '为该皮肤选择进化路线（不可更改，可用逆命之沙重置）' : '升星至 1 星 · 请选择进化路线') + '</div>' +
      '<div class="ws-branch-row">' +
      '  <button class="ws-branch-btn light" data-br="light">☀ 光明之路<br><span style="font-size:11px;opacity:.8">' + esc(p.light.name) + '</span></button>' +
      '  <button class="ws-branch-btn dark" data-br="dark">☾ 暗影之途<br><span style="font-size:11px;opacity:.8">' + esc(p.dark.name) + '</span></button>' +
      '</div>' +
      '<div class="ws-branch-row">' + modalBtn('取消', null, 'purple') + '</div></div>';
    showModal('wsModalBranch', html);
    qSelAll('#wsModalBranch [data-br]').forEach(function (b) {
      b.addEventListener('click', function () {
        var br = b.getAttribute('data-br');
        var r = isChoose ? STATE.chooseBranch(partId, br) : STATE.starUp(partId, br);
        hideModal('wsModalBranch');
        if (!r.ok) infoModal(r.error || '操作失败');
        renderEquip();
      });
    });
    qSelAll('#wsModalBranch [data-mbtn]').forEach(function (b) { b.addEventListener('click', function () { hideModal('wsModalBranch'); }); });
  }

  /* 开箱动画 + 结果 */
  function openChestResult(r) {
    if (!r || !r.ok) return;
    var revealHtml = '<div class="ws-reveal"><div class="ws-result-line">获得 灵魂精华 +' + r.essence + '</div>';
    if (r.fragment) revealHtml += '<div class="ws-result-line">碎片：' + esc(DATA.partById(r.fragment.partId).name) + ' ×' + r.fragment.count + '</div>';
    if (r.complete) revealHtml += '<div class="ws-result-line" style="color:' + qualityColor(r.complete.quality) + '">★ 完整皮肤：' + esc(DATA.partById(r.complete.partId).name) + '！</div>';
    if (r.fateSand > 0) revealHtml += '<div class="ws-result-line">⌛ 逆命之沙 ×' + r.fateSand + '！</div>';
    revealHtml += '</div>';
    var box =
      '<div class="ws-box" style="text-align:center">' +
      '<h2>' + esc(r.name) + '</h2>' +
      '<div class="ws-chest-anim" id="wsChestIcon">🎁</div>' +
      '<div id="wsChestReveal" style="display:none">' + revealHtml + '</div>' +
      '<div class="ws-branch-row" style="margin-top:6px">' +
      '<button class="ws-mini" data-reopen="1">再开一次</button>' +
      '<button class="ws-mini purple" data-mbtn="1">完成</button>' +
      '</div></div>';
    showModal('wsModalChest', box);
    var icon = $('wsChestIcon');
    setTimeout(function () {
      if (!icon) return;
      icon.style.display = 'none';
      var rev = $('wsChestReveal');
      if (rev) rev.style.display = 'block';
    }, 750);
    qSelAll('#wsModalChest [data-reopen]').forEach(function (b) {
      b.addEventListener('click', function () {
        hideModal('wsModalChest');
        if (r.chestId === 'immortal') {
          var opts = DATA.CATEGORIES.map(function (c) { return '<option value="' + c.id + '">' + c.name + '</option>'; }).join('');
          infoModalWith('选择不朽宝箱目标类别', '<select id="wsImmortalCat">' + opts + '</select>', [
            { label: '开启', fn: function () { var cat = $('wsImmortalCat').value; doOpenChest('immortal', cat); } }
          ]);
          return;
        }
        doOpenChest(r.chestId, null);
      });
    });
    qSelAll('#wsModalChest [data-mbtn]').forEach(function (b) { b.addEventListener('click', function () { hideModal('wsModalChest'); }); });
  }

  /* 兑换码弹窗 */
  function openCodeModal() {
    showModal('wsModalCode', '<div class="ws-box"><h2>调试 / 兑换码</h2>' +
      '<div class="sub">输入兑换码后点击兑换。提示：YMYC 可获得大量资源并解锁全部皮肤（调试面板解锁）。</div>' +
      '<input class="ws-input" id="wsCodeInput2" placeholder="兑换码" maxlength="16" autocomplete="off">' +
      '<div class="ws-branch-row"><button class="ws-mini" data-mbtn="1">兑换</button><button class="ws-mini purple" data-close="1">关闭</button></div></div>');
    qSelAll('#wsModalCode [data-mbtn]').forEach(function (b) {
      b.addEventListener('click', function () {
        var code = $('wsCodeInput2').value;
        var r = STATE.applyCode(code);
        hideModal('wsModalCode');
        if (!r.ok) infoModal(r.error || '无效兑换码');
        else { infoModal('兑换成功：+10000 碎片、+1000 精华、全部染料、全部皮肤（请为每件选择路线）'); renderEquip(); }
      });
    });
    qSelAll('#wsModalCode [data-close]').forEach(function (b) { b.addEventListener('click', function () { hideModal('wsModalCode'); }); });
  }

  /* ================= 预览循环 ================= */
  function sizeCanvas(cv) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return null;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    return { w: w, h: h, dpr: dpr };
  }

  function frame(now) {
    if (!isOpen()) { rafId = 0; return; }
    rafId = requestAnimationFrame(frame);
    if (!lastFrame) lastFrame = now;
    var dt = Math.min(now - lastFrame, 100);
    lastFrame = now;
    var bg = sizeCanvas(el.bg);
    if (bg) {
      var bctx = el.bg.getContext('2d');
      bctx.setTransform(bg.dpr, 0, 0, bg.dpr, 0, 0);
      RENDER.renderBackground(bctx, bg.w, bg.h, now);
    }
    var pv = sizeCanvas(el.preview);
    if (pv) {
      var pctx = el.preview.getContext('2d');
      pctx.setTransform(pv.dpr, 0, 0, pv.dpr, 0, 0);
      pctx.clearRect(0, 0, pv.w, pv.h);
      RENDER.renderPreview(pctx, pv.w, pv.h, now, yaw, branchOverride);
    }
  }

  /* ================= 打开 / 关闭 ================= */
  function isOpen() { return $('ovWorkshop') && !$('ovWorkshop').classList.contains('hidden'); }

  function open() {
    STATE.init();
    refreshCurrency();
    curTab = 'equip';
    selSlot = 'headcrown';
    branchOverride = null;
    $('ovWorkshop').classList.remove('hidden');
    document.querySelectorAll('.overlay').forEach(function (o) { if (o !== $('ovWorkshop')) o.classList.add('hidden'); });
    showTab('equip');
    lastFrame = 0;
    if (!rafId) rafId = requestAnimationFrame(frame);
  }

  function close() {
    $('ovWorkshop').classList.add('hidden');
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; lastFrame = 0; }
    if (RENDER && RENDER.clearPreview) RENDER.clearPreview();
    if (typeof global.__ouroborosShowMenu === 'function') global.__ouroborosShowMenu();
    else document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
  }

  /* ================= 初始化 ================= */
  function init() {
    buildDOM();
    var menuBtn = $('btnWorkshop');
    if (menuBtn) menuBtn.addEventListener('click', open);
    if (STATE) STATE.onChange(function () { refreshCurrency(); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) STATE.flushSave();
    });
    window.addEventListener('beforeunload', function () { STATE.flushSave(); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  global.WorkshopUI = {
    open: open, close: close, isOpen: isOpen,
    refresh: function () { refreshCurrency(); renderTab(curTab); }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.WorkshopUI;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
