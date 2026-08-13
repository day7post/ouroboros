(function (global) {
  'use strict';

  /* 皮肤工坊 · Canvas 渲染
   * 统一部件渲染器签名：render(ctx, o)
   *   o = { x, y, ux, uy, px, py, u, t, i, n, branch, stars }
   *     x,y  中心坐标；ux,uy 朝向单位向量；px,py 垂直单位向量
   *     u    基础尺寸（网格 CELL 或预览缩放）；t 时间(秒)；i,n 段索引/总段数
   * 同时服务：游戏网格蛇（drawGame*）与工坊 ∞ 形预览（renderPreview）。 */

  var DATA = global.SkinData;
  var STATE = global.SkinState;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function T() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }
  function rgb(c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  function part(pid) { return DATA.partById(pid); }
  function pv(pid) { return STATE ? STATE.partInfo(pid) : null; }
  function branch(pid) { var v = pv(pid); return (v && v.branch) || 'light'; }
  function stars(pid) { var v = pv(pid); return (v && v.stars) || 0; }
  function equipped(cat) { return (STATE && STATE.state) ? (STATE.getEquipped()[cat] || null) : null; }

  /* ================= 粒子池（上限控制，性能关键） ================= */
  class ParticlePool {
    constructor(cap) { this.cap = cap || 300; this.list = []; }
    spawn(p) { if (this.list.length < this.cap) this.list.push(p); }
    update(dt) {
      var out = [];
      for (var i = 0; i < this.list.length; i++) {
        var p = this.list[i];
        p.life -= dt;
        if (p.life <= 0) continue;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= p.drag || 1; p.vy *= p.drag || 1;
        p.rot = (p.rot || 0) + (p.vr || 0) * dt;
        p.k = 1 - Math.max(0, p.life) / p.maxLife;
        out.push(p);
      }
      this.list = out;
    }
    draw(ctx) {
      for (var i = 0; i < this.list.length; i++) {
        var p = this.list[i];
        var a = (p.a || 1) * (1 - p.k);
        if (p.type === 'line') {
          ctx.strokeStyle = p.color; ctx.globalAlpha = a * (p.fade || 1);
          ctx.lineWidth = p.size * (1 - p.k * 0.5);
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * (p.trail || 0.04), p.y - p.vy * (p.trail || 0.04)); ctx.stroke();
        } else if (p.type === 'ring') {
          ctx.strokeStyle = p.color; ctx.globalAlpha = a;
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - p.k * 0.4), p.rot, p.rot + 4.6); ctx.stroke();
        } else {
          ctx.fillStyle = p.color; ctx.globalAlpha = a * (p.fade || 1);
          ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.3, p.size * (1 - p.k * 0.6)), 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
    clear() { this.list.length = 0; }
  }

  /* ================= 拖尾发射器（每个拖尾部件一个实例） ================= */
  const trailPools = {};
  function poolFor(pid) {
    if (!trailPools[pid]) trailPools[pid] = new ParticlePool(300);
    return trailPools[pid];
  }
  function emitTrail(pid, x, y, dx, dy, t, unit) {
    var pool = poolFor(pid);
    var br = branch(pid);
    var starsN = stars(pid);
    var mult = starsN >= 2 ? 2 : 1;
    var u = unit || 30;
    switch (pid) {
      case 'tr_light_dust': {
        pool.spawn({ x: x + (Math.random() - 0.5) * u * 0.3, y: y + (Math.random() - 0.5) * u * 0.3, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6, life: 0.7, maxLife: 0.7, size: 1.6 * mult, a: 0.9, color: br === 'dark' ? 'rgba(180,120,255,0.9)' : 'rgba(255,220,120,0.95)' });
        if (mult > 1) pool.spawn({ x: x, y: y, vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 10, life: 0.45, maxLife: 0.45, size: 1.1, a: 0.8, color: br === 'dark' ? 'rgba(220,160,255,0.8)' : 'rgba(255,240,170,0.9)' });
        break;
      }
      case 'tr_rune_scatter': {
        var up = br === 'dark' ? -1 : 1;
        pool.spawn({ x: x, y: y, vx: (Math.random() - 0.5) * 8, vy: -up * (10 + Math.random() * 18) * (u / 30), life: 0.9, maxLife: 0.9, size: 2.2 * mult, a: 0.85, color: br === 'dark' ? 'rgba(180,90,255,0.9)' : 'rgba(120,255,170,0.9)', type: 'glyph', rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 4 });
        break;
      }
      case 'tr_shadow_smoke': {
        var sm = br === 'dark' ? 'rgba(20,16,30,0.55)' : 'rgba(230,235,255,0.5)';
        pool.spawn({ x: x, y: y, vx: (Math.random() - 0.5) * 14, vy: -8 - Math.random() * 12, life: 1.0, maxLife: 1.0, size: (4 + Math.random() * 5) * mult, a: 0.5, color: sm, drag: 0.97, type: 'blob' });
        break;
      }
      case 'tr_star_shards': {
        var col = br === 'dark' ? 'rgba(120,100,180,0.85)' : 'rgba(170,220,255,0.95)';
        pool.spawn({ x: x, y: y, vx: dx * 60 + (Math.random() - 0.5) * 20, vy: dy * 60 + (Math.random() - 0.5) * 20, life: 0.55, maxLife: 0.55, size: 1.8 * mult, a: 0.9, color: col, type: 'line', trail: 0.09 });
        if (mult > 1) pool.spawn({ x: x, y: y, vx: dx * 90, vy: dy * 90, life: 0.35, maxLife: 0.35, size: 1.2, a: 0.8, color: col, type: 'line', trail: 0.12 });
        break;
      }
      case 'tr_time_warp': {
        var col2 = br === 'dark' ? 'rgba(150,90,220,0.5)' : 'rgba(120,220,255,0.55)';
        pool.spawn({ x: x, y: y, vx: dx * 40 + (Math.random() - 0.5) * 30, vy: dy * 40 + (Math.random() - 0.5) * 30, life: 0.8, maxLife: 0.8, size: 2.4 * mult, a: 0.55, color: col2, type: 'line', trail: 0.22, fade: 0.8 });
        break;
      }
      case 'tr_ouroboros_loops': {
        pool.spawn({ x: x, y: y, vx: dx * 20, vy: dy * 20, life: 1.1, maxLife: 1.1, size: (2.2 + Math.random() * 1.2) * (u / 30), a: 0.8, color: 'rgba(255,190,110,0.85)', type: 'ring', vr: (Math.random() - 0.5) * 6, rot: Math.random() * 6.28 });
        break;
      }
      default: break;
    }
  }
  function drawTrailParticles(ctx, now) {
    for (var pid in trailPools) {
      var pool = trailPools[pid];
      if (!pool.list.length) continue;
      pool.draw(ctx);
    }
  }
  /* ================= 头部部件（头冠/面具） ================= */
  function drawCrown(ctx, o) {
    var pid = o.partId, br = o.branch, st = o.stars, t = o.t, u = o.u;
    var bx = o.x - o.ux * u * 0.30, by = o.y - o.uy * u * 0.30;
    switch (pid) {
      case 'hc_draconic_horn': {
        var w = u * 0.5 * (st >= 2 ? 1.3 : 1);
        ctx.lineCap = 'round';
        for (var s = -1; s <= 1; s += 2) {
          var hx = bx + o.px * w * s, hy = by + o.py * w * s;
          var ang = Math.atan2(-o.uy, -o.ux) + (br === 'dark' ? 0.9 : -0.9) * s;
          ctx.strokeStyle = br === 'dark' ? '#3a1020' : 'rgba(190,240,255,0.85)';
          ctx.lineWidth = u * 0.16 * (st >= 2 ? 1.25 : 1);
          ctx.beginPath(); ctx.moveTo(hx, hy);
          ctx.quadraticCurveTo(hx + Math.cos(ang) * u * 0.45, hy + Math.sin(ang) * u * 0.45 - u * 0.22, hx + Math.cos(ang) * u * 0.8, hy + Math.sin(ang) * u * 0.8 - u * 0.34);
          ctx.stroke();
          if (br === 'dark') {
            ctx.strokeStyle = 'rgba(255,60,60,0.7)'; ctx.lineWidth = u * 0.05;
            ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(ang) * u * 0.8, hy + Math.sin(ang) * u * 0.8 - u * 0.34); ctx.stroke();
          }
        }
        break;
      }
      case 'hc_alchemy_ring': {
        var rr = u * 0.72 + Math.sin(t * 2) * u * 0.04;
        ctx.save(); ctx.translate(bx, by); ctx.rotate(t * (br === 'dark' ? -1.4 : 1.2));
        ctx.strokeStyle = br === 'dark' ? 'rgba(255,60,70,0.9)' : 'rgba(255,215,90,0.95)';
        ctx.lineWidth = u * 0.10;
        ctx.beginPath(); ctx.arc(0, -u * 0.1, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = br === 'dark' ? 'rgba(255,120,130,0.5)' : 'rgba(255,235,160,0.55)';
        ctx.lineWidth = u * 0.04;
        ctx.beginPath(); ctx.arc(0, -u * 0.1, rr + u * 0.14, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        break;
      }
      case 'hc_thorn_crown': {
        var n = 7, a0 = -Math.PI / 2 - 1.4;
        for (var i = 0; i < n; i++) {
          var a = a0 + i / (n - 1) * 2.8;
          var tx = bx + Math.cos(a) * u * 0.5, ty = by + Math.sin(a) * u * 0.42;
          ctx.strokeStyle = br === 'dark' ? '#1a1220' : '#f0f0f6';
          ctx.lineWidth = u * 0.08;
          var tip = u * (0.32 + (st >= 2 ? 0.14 : 0));
          ctx.beginPath();
          ctx.moveTo(tx - Math.cos(a) * u * 0.12, ty - Math.sin(a) * u * 0.12);
          ctx.lineTo(tx + Math.cos(a) * tip, ty + Math.sin(a) * tip - u * 0.1);
          ctx.stroke();
        }
        break;
      }
      case 'hc_prophet_eye': {
        var ey = u * 0.62;
        if (br === 'dark') {
          var g = ctx.createRadialGradient(bx, by - ey, 1, bx, by - ey, u * 0.55);
          g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.6, 'rgba(30,10,50,0.9)'); g.addColorStop(1, 'rgba(60,20,90,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(bx, by - ey, u * 0.55, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(200,120,255,0.6)'; ctx.lineWidth = u * 0.05;
          ctx.beginPath(); ctx.arc(bx, by - ey, u * 0.32 + Math.sin(t * 3) * u * 0.04, 0, Math.PI * 2); ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(255,220,120,0.9)'; ctx.lineWidth = u * 0.05;
          ctx.beginPath(); ctx.arc(bx, by - ey, u * 0.34 + Math.sin(t * 3) * u * 0.05, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#fff2c0';
          ctx.save(); ctx.translate(bx, by - ey);
          ctx.beginPath(); ctx.ellipse(0, 0, u * 0.2, u * 0.34, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#7a3c00';
          ctx.beginPath(); ctx.ellipse(0, 0, u * 0.08, u * 0.2, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        break;
      }
      case 'hc_immortal_crown': {
        ctx.save(); ctx.translate(bx, by);
        ctx.strokeStyle = br === 'dark' ? 'rgba(120,90,200,0.9)' : 'rgba(255,215,90,0.95)';
        ctx.lineWidth = u * 0.09;
        ctx.beginPath(); ctx.arc(0, -u * 0.12, u * 0.4, Math.PI, 0); ctx.stroke();
        for (var k = -1; k <= 1; k += 2) {
          ctx.beginPath();
          ctx.moveTo(k * u * 0.4, -u * 0.12);
          ctx.lineTo(k * u * 0.5, -u * 0.5);
          ctx.lineTo(k * u * 0.24, -u * 0.28);
          ctx.stroke();
        }
        if (st >= 1) {
          if (br === 'dark') {
            ctx.fillStyle = 'rgba(90,60,160,0.5)';
            ctx.beginPath(); ctx.arc(Math.sin(t * 2) * u * 0.3, -u * 0.6, u * 0.1, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.fillStyle = 'rgba(255,255,240,0.95)';
            ctx.beginPath(); ctx.arc(Math.cos(t * 2.4) * u * 0.3, -u * 0.55 + Math.sin(t * 2.4) * u * 0.08, u * 0.06, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.restore();
        break;
      }
      case 'hc_ouroboros_ring': {
        var pr = u * 0.8;
        ctx.save(); ctx.translate(bx, by); ctx.rotate(t * 0.6);
        ctx.strokeStyle = 'rgba(255,180,100,0.9)'; ctx.lineWidth = u * 0.08;
        ctx.beginPath(); ctx.arc(0, 0, pr, 0.4, Math.PI * 2 - 0.4); ctx.stroke();
        var hx = Math.cos(0.4) * pr, hy = Math.sin(0.4) * pr;
        ctx.fillStyle = 'rgba(255,200,130,0.95)';
        ctx.beginPath(); ctx.arc(hx, hy, u * 0.12, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,220,160,0.35)'; ctx.lineWidth = u * 0.03;
        for (var w = 0; w < 2; w++) {
          ctx.beginPath(); ctx.arc(0, 0, pr + u * 0.16 + w * u * 0.14, t * 2 + w, t * 2 + w + 2.4); ctx.stroke();
        }
        ctx.restore();
        break;
      }
      default: break;
    }
  }

  function drawMask(ctx, o) {
    var pid = o.partId, br = o.branch, st = o.stars, t = o.t, u = o.u;
    var tx = o.x + o.ux * u * 0.42, ty = o.y + o.uy * u * 0.42;
    var w = u * 0.32;
    switch (pid) {
      case 'mk_war_paint': {
        ctx.lineCap = 'round';
        for (var s = -1; s <= 1; s += 2) {
          ctx.strokeStyle = br === 'dark' ? 'rgba(255,60,60,' + (0.75 + 0.25 * Math.sin(t * 6)) + ')' : 'rgba(255,210,90,0.9)';
          ctx.lineWidth = u * 0.07;
          ctx.beginPath();
          ctx.moveTo(tx - o.ux * u * 0.1 + o.px * w * s, ty - o.uy * u * 0.1 + o.py * w * s);
          ctx.lineTo(tx - o.ux * u * 0.42 + o.px * w * s * 1.6, ty - o.uy * u * 0.42 + o.py * w * s * 1.6);
          ctx.stroke();
        }
        break;
      }
      case 'mk_golden_mask': {
        var smirk = br === 'dark';
        ctx.save(); ctx.translate(tx, ty); ctx.rotate(Math.atan2(o.uy, o.ux));
        ctx.fillStyle = br === 'dark' ? 'rgba(40,26,60,0.92)' : 'rgba(230,190,90,0.95)';
        ctx.beginPath();
        ctx.moveTo(-w, 0);
        ctx.quadraticCurveTo(-w * 0.2, -u * 0.34, w * 0.6, -u * 0.1);
        ctx.lineTo(w * 0.4, u * 0.05);
        if (smirk) ctx.quadraticCurveTo(w * 0.2, u * 0.38, -w * 0.2, u * 0.24);
        else ctx.quadraticCurveTo(w * 0.1, u * 0.22, -w * 0.3, u * 0.28);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = br === 'dark' ? 'rgba(255,80,80,0.95)' : 'rgba(40,20,0,0.9)';
        ctx.beginPath(); ctx.arc(w * 0.1, -u * 0.08, u * 0.07, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-w * 0.35, -u * 0.06, u * 0.07, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        break;
      }
      case 'mk_dragon_jaw': {
        ctx.save(); ctx.translate(tx, ty); ctx.rotate(Math.atan2(o.uy, o.ux));
        ctx.fillStyle = br === 'dark' ? 'rgba(50,20,30,0.95)' : 'rgba(230,225,240,0.95)';
        ctx.beginPath();
        ctx.moveTo(-w, -u * 0.12);
        ctx.lineTo(w * 0.5, -u * 0.18);
        ctx.lineTo(w * 0.9, 0);
        ctx.lineTo(w * 0.5, u * 0.12);
        ctx.lineTo(-w, u * 0.08);
        ctx.closePath(); ctx.fill();
        if (st >= 1) {
          ctx.fillStyle = br === 'dark' ? 'rgba(150,40,220,0.85)' : 'rgba(255,220,150,0.85)';
          ctx.beginPath(); ctx.arc(w * 0.35, -u * 0.02, u * 0.1 + Math.sin(t * 8) * u * 0.02, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
        break;
      }
      case 'mk_void_mask': {
        ctx.save(); ctx.translate(tx, ty);
        var g;
        if (br === 'dark') {
          g = ctx.createRadialGradient(0, 0, 1, 0, 0, u * 0.5);
          g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.7, 'rgba(20,8,40,0.95)'); g.addColorStop(1, 'rgba(60,20,90,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, u * 0.5, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(160,100,255,0.5)'; ctx.lineWidth = u * 0.04;
          ctx.beginPath(); ctx.arc(0, 0, u * 0.26 + Math.sin(t * 3) * u * 0.05, 0, Math.PI * 2); ctx.stroke();
        } else {
          g = ctx.createLinearGradient(-u * 0.5, 0, u * 0.5, 0);
          g.addColorStop(0, '#3a2a6a'); g.addColorStop(0.5, '#b06cff'); g.addColorStop(1, '#3a2a6a');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, u * 0.42, 0, Math.PI * 2); ctx.fill();
          for (var s2 = 0; s2 < 6; s2++) {
            var a2 = s2 / 6 * Math.PI * 2 + t * 0.8;
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.beginPath(); ctx.arc(Math.cos(a2) * u * 0.28, Math.sin(a2) * u * 0.28, u * 0.035, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.restore();
        break;
      }
      case 'mk_soul_mirror': {
        ctx.save(); ctx.translate(tx, ty); ctx.rotate(Math.atan2(o.uy, o.ux));
        var g2 = ctx.createLinearGradient(-u * 0.5, 0, u * 0.5, 0);
        g2.addColorStop(0, 'rgba(120,160,255,0.85)'); g2.addColorStop(0.5, 'rgba(255,200,140,0.85)'); g2.addColorStop(1, 'rgba(120,160,255,0.85)');
        ctx.fillStyle = g2;
        ctx.beginPath(); ctx.arc(0, 0, u * 0.36, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = u * 0.04;
        ctx.beginPath(); ctx.arc(0, 0, u * 0.36, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        break;
      }
      default: break;
    }
  }
  /* ================= 身体纹路（按段叠加） ================= */
  function drawBodyPattern(ctx, o) {
    var pid = o.partId, br = o.branch, st = o.stars, t = o.t, u = o.u;
    var dens = (o.n > 50) ? 2 : 1;
    if (o.i % dens !== 0 && o.i !== 0) return;
    switch (pid) {
      case 'bp_rune_chain': {
        ctx.fillStyle = br === 'dark' ? 'rgba(180,90,255,' + (0.75 + 0.25 * Math.sin(t * 5 + o.i)) + ')' : 'rgba(120,255,170,0.75)';
        ctx.font = (u * 0.22) + 'px Georgia';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('ᛟ', o.x, o.y);
        break;
      }
      case 'bp_alchemy_circuit': {
        ctx.strokeStyle = br === 'dark' ? 'rgba(255,70,80,0.8)' : 'rgba(255,200,80,0.85)';
        ctx.lineWidth = Math.max(1, u * 0.05);
        ctx.beginPath();
        ctx.moveTo(o.x - o.ux * u * 0.3, o.y - o.uy * u * 0.3);
        ctx.lineTo(o.x + o.ux * u * 0.3, o.y + o.uy * u * 0.3);
        ctx.stroke();
        ctx.beginPath(); ctx.arc(o.x, o.y, u * 0.12, 0, Math.PI * 2); ctx.stroke();
        break;
      }
      case 'bp_magma': {
        var col = br === 'dark' ? 'rgba(255,90,30,0.85)' : 'rgba(255,150,50,0.8)';
        ctx.strokeStyle = col; ctx.lineWidth = u * 0.06;
        ctx.beginPath();
        ctx.moveTo(o.x - o.px * u * 0.3, o.y - o.py * u * 0.3);
        ctx.lineTo(o.x, o.y);
        ctx.lineTo(o.x + o.px * u * 0.3, o.y + o.py * u * 0.3);
        ctx.stroke();
        break;
      }
      case 'bp_galaxy': {
        if (br === 'dark') {
          ctx.strokeStyle = 'rgba(150,80,220,0.65)'; ctx.lineWidth = u * 0.06;
          ctx.beginPath(); ctx.arc(o.x, o.y, u * 0.2, t * 2 + o.i, t * 2 + o.i + 3.4); ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(210,230,255,0.9)';
          ctx.beginPath(); ctx.arc(o.x, o.y, u * 0.045, 0, Math.PI * 2); ctx.fill();
          if (st >= 1) { ctx.fillStyle = 'rgba(180,200,255,0.7)'; ctx.beginPath(); ctx.arc(o.x + u * 0.12, o.y - u * 0.1, u * 0.03, 0, Math.PI * 2); ctx.fill(); }
        }
        break;
      }
      case 'bp_ice_vein': {
        ctx.strokeStyle = br === 'dark' ? 'rgba(90,110,150,0.85)' : 'rgba(190,240,255,0.9)';
        ctx.lineWidth = u * 0.04;
        for (var k = 0; k < 3; k++) {
          var a = o.i * 1.3 + k * 2.1;
          ctx.beginPath();
          ctx.moveTo(o.x + Math.cos(a) * u * 0.1, o.y + Math.sin(a) * u * 0.1);
          ctx.lineTo(o.x + Math.cos(a) * u * 0.3, o.y + Math.sin(a) * u * 0.3);
          ctx.stroke();
        }
        break;
      }
      case 'bp_tree_of_life': {
        ctx.strokeStyle = 'rgba(255,205,110,0.8)'; ctx.lineWidth = u * 0.06;
        var a3 = o.i * 0.9;
        ctx.beginPath();
        ctx.moveTo(o.x - Math.cos(a3) * u * 0.28, o.y - Math.sin(a3) * u * 0.28);
        ctx.quadraticCurveTo(o.x, o.y, o.x + Math.cos(a3 + 1.2) * u * 0.28, o.y + Math.sin(a3 + 1.2) * u * 0.28);
        ctx.stroke();
        if (Math.random() < 0.08) {
          ctx.fillStyle = 'rgba(180,255,160,0.9)';
          ctx.beginPath(); ctx.arc(o.x + (Math.random() - 0.5) * u * 0.4, o.y + (Math.random() - 0.5) * u * 0.4, u * 0.04, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      default: break;
    }
  }

  /* ================= 背棘（按段叠加，2 段一跳） ================= */
  function drawSpine(ctx, o) {
    var pid = o.partId, br = o.branch, st = o.stars, t = o.t, u = o.u;
    if (o.i % 2 !== 0 && o.i !== 0) return;
    switch (pid) {
      case 'sp_short_spike': {
        for (var s = -1; s <= 1; s += 2) {
          ctx.strokeStyle = br === 'dark' ? 'rgba(150,80,50,0.9)' : 'rgba(235,235,245,0.9)';
          ctx.lineWidth = u * 0.07;
          var len = u * (0.24 + (st >= 2 ? 0.1 : 0));
          ctx.beginPath();
          ctx.moveTo(o.x + o.px * u * 0.18 * s, o.y + o.py * u * 0.18 * s);
          ctx.lineTo(o.x + o.px * u * (0.18 + len) * s, o.y + o.py * u * (0.18 + len) * s);
          ctx.stroke();
        }
        break;
      }
      case 'sp_crystal_cluster': {
        ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.i * 0.8 + t * 0.5);
        ctx.fillStyle = br === 'dark' ? 'rgba(30,24,48,0.95)' : 'rgba(230,240,255,0.85)';
        for (var k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.moveTo(-u * 0.05, 0);
          ctx.lineTo(0, -u * (0.2 + (st >= 2 ? 0.08 : 0)));
          ctx.lineTo(u * 0.05, 0);
          ctx.closePath(); ctx.fill();
          ctx.rotate(Math.PI * 2 / 3);
        }
        if (br === 'light' && st >= 1) {
          ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(0, -u * 0.1, u * 0.26, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case 'sp_bone_wing': {
        ctx.save(); ctx.translate(o.x, o.y);
        var fl = 0.5 + 0.5 * Math.sin(t * 3 + o.i * 0.6);
        for (var s2 = -1; s2 <= 1; s2 += 2) {
          ctx.strokeStyle = br === 'dark' ? 'rgba(70,50,90,0.85)' : 'rgba(240,240,250,0.85)';
          ctx.lineWidth = u * 0.05;
          var wx = o.px * u * 0.34 * s2, wy = o.py * u * 0.34 * s2;
          ctx.beginPath();
          ctx.moveTo(o.x, o.y);
          ctx.quadraticCurveTo(o.x + wx * 1.6, o.y + wy * 1.6 - u * 0.1 * fl, o.x + wx * 2.3, o.y + wy * 2.3 - u * 0.16 * fl);
          ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case 'sp_light_wing': {
        if (o.i > 3) return;
        ctx.save(); ctx.translate(o.x, o.y);
        var fl2 = 0.6 + 0.4 * Math.sin(t * 2.4 + o.i);
        var wingN = st >= 2 ? 3 : 2;
        for (var s3 = -1; s3 <= 1; s3 += 2) {
          for (var w = 0; w < wingN; w++) {
            var ang = s3 * (0.5 + w * 0.22) * fl2;
            ctx.strokeStyle = br === 'dark' ? 'rgba(50,40,70,0.9)' : 'rgba(255,235,180,0.85)';
            ctx.lineWidth = u * 0.09;
            ctx.beginPath();
            ctx.moveTo(o.x, o.y);
            ctx.lineTo(o.x + Math.cos(ang) * u * 0.9, o.y + Math.sin(ang) * u * 0.9);
            ctx.stroke();
          }
        }
        ctx.restore();
        break;
      }
      case 'sp_void_tentacle': {
        if (o.i % 3 !== 0) return;
        ctx.save(); ctx.translate(o.x, o.y);
        ctx.strokeStyle = 'rgba(120,70,200,0.8)'; ctx.lineWidth = u * 0.08;
        for (var s4 = -1; s4 <= 1; s4 += 2) {
          var baseA = s4 * 0.7 + Math.sin(t * 1.8 + o.i * 1.4) * 0.4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(Math.cos(baseA) * u * 0.4, Math.sin(baseA) * u * 0.4 - u * 0.2, Math.cos(baseA + 0.4) * u * 0.7, Math.sin(baseA + 0.4) * u * 0.7 - u * 0.4);
          ctx.stroke();
        }
        ctx.restore();
        break;
      }
      default: break;
    }
  }

  /* ================= 尾部部件（尾端） ================= */
  function drawTail(ctx, o) {
    var pid = o.partId, br = o.branch, st = o.stars, t = o.t, u = o.u;
    switch (pid) {
      case 'tl_bone_spike': {
        ctx.strokeStyle = br === 'dark' ? 'rgba(60,55,60,0.95)' : 'rgba(235,235,245,0.95)';
        ctx.lineWidth = u * 0.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(o.x, o.y);
        ctx.lineTo(o.x - o.ux * u * (0.42 + (st >= 2 ? 0.16 : 0)), o.y - o.uy * u * (0.42 + (st >= 2 ? 0.16 : 0)));
        ctx.stroke();
        break;
      }
      case 'tl_ouroboros_ring': {
        ctx.save(); ctx.translate(o.x, o.y);
        var rr = u * 0.26 + Math.sin(t * 3) * u * 0.03;
        ctx.strokeStyle = br === 'dark' ? 'rgba(255,120,60,0.85)' : 'rgba(255,205,90,0.9)';
        ctx.lineWidth = u * 0.06;
        ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke();
        if (st >= 1) {
          ctx.strokeStyle = br === 'dark' ? 'rgba(255,60,60,0.6)' : 'rgba(255,240,170,0.7)';
          ctx.lineWidth = u * 0.03;
          ctx.beginPath(); ctx.arc(0, 0, rr + u * 0.09, t * 3, t * 3 + 2); ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case 'tl_energy_anchor': {
        ctx.save(); ctx.translate(o.x, o.y);
        if (br === 'dark') {
          var sw = Math.sin(t * 4) * u * 0.1;
          ctx.strokeStyle = 'rgba(150,90,255,0.85)'; ctx.lineWidth = u * 0.07;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(sw, u * 0.3, sw * 1.6, u * 0.5);
          ctx.stroke();
          ctx.beginPath(); ctx.arc(sw * 1.6, u * 0.5, u * 0.1, 0, Math.PI * 2); ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(255,230,160,0.95)'; ctx.lineWidth = u * 0.09;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-o.ux * u * 0.55, -o.uy * u * 0.55); ctx.stroke();
          if (st >= 1) {
            ctx.fillStyle = 'rgba(255,240,190,0.9)';
            ctx.beginPath(); ctx.arc(-o.ux * u * 0.55, -o.uy * u * 0.55, u * 0.09, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.restore();
        break;
      }
      case 'tl_black_hole': {
        var rr2 = u * (0.3 + (st >= 2 ? 0.08 : 0));
        if (br === 'dark') {
          var g = ctx.createRadialGradient(o.x, o.y, 1, o.x, o.y, rr2 * 1.6);
          g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.5, 'rgba(15,8,30,0.95)'); g.addColorStop(1, 'rgba(60,20,90,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(o.x, o.y, rr2 * 1.6, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(200,140,255,0.7)'; ctx.lineWidth = u * 0.05;
          ctx.beginPath(); ctx.arc(o.x, o.y, rr2, 0, Math.PI * 2); ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(255,220,120,0.95)';
          ctx.beginPath(); ctx.arc(o.x, o.y, rr2 * 0.55, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(255,190,80,0.8)'; ctx.lineWidth = u * 0.05;
          ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(t * 1.4);
          ctx.beginPath(); ctx.ellipse(0, 0, rr2 * 1.5, rr2 * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        break;
      }
      case 'tl_cosmic_seed': {
        ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(t * 1.2);
        ctx.fillStyle = 'rgba(170,210,255,0.9)';
        for (var k = 0; k < 3; k++) {
          var a = k * Math.PI * 2 / 3;
          ctx.beginPath(); ctx.arc(Math.cos(a) * u * 0.14, Math.sin(a) * u * 0.14, u * 0.06, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(200,170,255,0.7)'; ctx.lineWidth = u * 0.04;
        ctx.beginPath(); ctx.arc(0, 0, u * 0.3, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        break;
      }
      default: break;
    }
  }
  /* ================= 共鸣（光环 + 环绕元素 + 图腾） ================= */
  var totem = null;
  function onEat() {
    if (!STATE) return;
    var res = STATE.currentResonance();
    if (res && res.tier >= 2) totem = { kind: res.totem, t0: T() };
  }

  function drawTotemEffect(ctx, now, w, h) {
    if (!totem) return;
    var el = now - totem.t0;
    if (el > 2000) { totem = null; return; }
    var k = el / 2000;
    var aIn = k < 0.2 ? k / 0.2 : (k > 0.8 ? (1 - k) / 0.2 : 1);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.globalAlpha = aIn * 0.9;
    var R = Math.min(w, h) * (0.16 + k * 0.06);
    switch (totem.kind) {
      case 'warm': {
        ctx.strokeStyle = 'rgba(255,213,79,0.9)'; ctx.lineWidth = 4;
        for (var i = 0; i < 8; i++) {
          var a = i / 8 * Math.PI * 2 + now * 0.001;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6);
          ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R);
          ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(0, 0, R * 0.5, 0, Math.PI * 2); ctx.stroke();
        break;
      }
      case 'whisper': {
        ctx.font = (R * 0.4) + 'px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (var g = 0; g < 5; g++) {
          ctx.globalAlpha = aIn * 0.7 * (1 - g / 5);
          ctx.fillStyle = 'rgba(160,120,255,0.9)';
          ctx.fillText('ᛟ', Math.sin(now * 0.002 + g) * R * 0.4, -g * R * 0.12);
        }
        ctx.globalAlpha = aIn * 0.9;
        break;
      }
      case 'orbit': {
        for (var r2 = 1; r2 <= 3; r2++) {
          ctx.strokeStyle = 'rgba(120,180,255,' + (0.5 / r2) + ')';
          ctx.lineWidth = 2;
          ctx.save(); ctx.rotate(now * 0.001 * r2);
          ctx.beginPath(); ctx.ellipse(0, 0, R * r2 / 3 * 2, R * 0.3 * r2 / 1.5, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = 'rgba(220,240,255,0.95)';
        ctx.beginPath(); ctx.arc(R * 0.55, 0, 4, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'fire': {
        ctx.strokeStyle = 'rgba(255,120,50,0.9)'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(255,180,60,0.9)';
        for (var f = 0; f < 7; f++) {
          var af = f / 7 * Math.PI * 2 + now * 0.002;
          var fr = R * (0.8 + Math.sin(now * 0.01 + f) * 0.2);
          ctx.beginPath();
          ctx.moveTo(Math.cos(af) * fr, Math.sin(af) * fr);
          ctx.lineTo(Math.cos(af + 0.1) * fr * 0.5, Math.sin(af + 0.1) * fr * 0.5);
          ctx.closePath(); ctx.fill();
        }
        break;
      }
      case 'ice': {
        ctx.strokeStyle = 'rgba(140,220,255,0.9)'; ctx.lineWidth = 4;
        for (var ic = 0; ic < 6; ic++) {
          var ai = ic / 6 * Math.PI * 2 + Math.PI / 6;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ai) * R, Math.sin(ai) * R);
          ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(0, 0, R * 0.3, 0, Math.PI * 2); ctx.stroke();
        break;
      }
      case 'alchemy': {
        ctx.strokeStyle = 'rgba(255,200,90,0.9)'; ctx.lineWidth = 3;
        for (var al = 0; al < 3; al++) {
          ctx.save(); ctx.rotate(now * 0.001 * (al + 1) * (al % 2 ? -1 : 1));
          ctx.beginPath(); ctx.arc(0, 0, R * (0.5 + al * 0.2), 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        for (var rn = 0; rn < 8; rn++) {
          var ar = rn / 8 * Math.PI * 2;
          ctx.fillStyle = 'rgba(255,220,140,0.9)';
          ctx.fillRect(Math.cos(ar) * R - 2, Math.sin(ar) * R - 2, 4, 4);
        }
        break;
      }
      case 'void': {
        var g2 = ctx.createRadialGradient(0, 0, 2, 0, 0, R * 1.4);
        g2.addColorStop(0, 'rgba(0,0,0,0.95)'); g2.addColorStop(0.6, 'rgba(50,20,90,0.7)'); g2.addColorStop(1, 'rgba(90,40,160,0)');
        ctx.fillStyle = g2;
        ctx.beginPath(); ctx.arc(0, 0, R * 1.4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(170,110,255,0.8)'; ctx.lineWidth = 3;
        ctx.save(); ctx.rotate(now * 0.002);
        ctx.beginPath(); ctx.arc(0, 0, R * 0.7, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        break;
      }
      case 'ouroboros': {
        ctx.strokeStyle = 'rgba(255,190,110,0.85)'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(0, 0, R, 0.4, Math.PI * 2 - 0.4); ctx.stroke();
        var hx = Math.cos(0.4) * R, hy = Math.sin(0.4) * R;
        ctx.fillStyle = 'rgba(255,220,150,0.95)';
        ctx.beginPath(); ctx.arc(hx, hy, R * 0.14, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,200,120,0.4)'; ctx.lineWidth = 2;
        for (var rr = 1; rr <= 3; rr++) {
          ctx.beginPath(); ctx.arc(0, 0, R * (1 + rr * 0.14), now * 0.001 * rr, now * 0.001 * rr + 3); ctx.stroke();
        }
        break;
      }
      default: break;
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawResonanceAura(ctx, now, cx, cy, R, res) {
    if (!res) return;
    var col = res.aura;
    var g = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.6);
    g.addColorStop(0, col + (res.tier >= 2 ? '0.20' : '0.10') + ')');
    g.addColorStop(1, col + '0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.6, 0, Math.PI * 2); ctx.fill();
    var orbN = res.tier >= 2 ? 8 : 4;
    for (var i = 0; i < orbN; i++) {
      var a = i / orbN * Math.PI * 2 + now * 0.0012;
      var rr = R * 1.15 + Math.sin(now * 0.003 + i) * R * 0.08;
      ctx.fillStyle = col + '0.85)';
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, res.tier >= 2 ? 4 : 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  /* ================= 游戏内逐帧调用 ================= */
  function gameFrame(ctx, now, players) {
    if (!STATE || !STATE.state) return;
    var res = STATE.currentResonance();
    players.forEach(function (p) {
      var tr = equipped('trail');
      if (!tr || tr === 'tr_none' || p.cells.length < 2) return;
      var tail = p.cells[p.cells.length - 1];
      var prev = p.cells[p.cells.length - 2];
      var dx = (tail.x - prev.x), dy = (tail.y - prev.y);
      var l = Math.sqrt(dx * dx + dy * dy) || 1;
      emitTrail(tr, tail.x * 30 + 15, tail.y * 30 + 15, dx / l, dy / l, now / 1000, 30);
    });
    var dt = 0.016;
    for (var pid in trailPools) trailPools[pid].update(dt);
    drawTrailParticles(ctx, now);
    if (res && players.length) {
      var sumX = 0, sumY = 0, cnt = 0;
      players[0].cells.forEach(function (c) { sumX += c.x * 30 + 15; sumY += c.y * 30 + 15; cnt++; });
      if (cnt) drawResonanceAura(ctx, now, sumX / cnt, sumY / cnt, cnt * 12, res);
    }
  }

  function drawHeadParts(ctx, p, now, pi) {
    var h = p.cells[0];
    var u = 30, half = u / 2;
    var cx = h.x * u + half, cy = h.y * u + half;
    var d = p.dir, len = Math.sqrt(d.x * d.x + d.y * d.y) || 1;
    var ux = d.x / len, uy = d.y / len, px = -uy, py = ux;
    var o = { x: cx, y: cy, ux: ux, uy: uy, px: px, py: py, u: u, t: now / 1000, branch: 'light', stars: 0 };
    var crown = equipped('headcrown');
    if (crown && crown !== 'hc_none') drawCrown(ctx, Object.assign({}, o, { partId: crown, branch: branch(crown), stars: stars(crown) }));
    var mask = equipped('mask');
    if (mask && mask !== 'mk_none') drawMask(ctx, Object.assign({}, o, { partId: mask, branch: branch(mask), stars: stars(mask) }));
  }

  function drawBodyParts(ctx, p, now, pi) {
    var pid = equipped('body');
    if (!pid || pid === 'bp_smooth') return;
    var n = p.cells.length;
    for (var i = 0; i < n; i++) {
      var c = p.cells[i];
      var c2 = p.cells[Math.min(n - 1, i + 1)];
      var dx = c2.x - c.x, dy = c2.y - c.y;
      var l = Math.sqrt(dx * dx + dy * dy) || 1;
      var o = { x: c.x * 30 + 15, y: c.y * 30 + 15, ux: dx / l, uy: dy / l, px: -dy / l, py: dx / l, u: 30, t: now / 1000, i: i, n: n, branch: branch(pid), stars: stars(pid), partId: pid };
      drawBodyPattern(ctx, o);
    }
  }

  function drawSpineTailParts(ctx, p, now, pi) {
    var pid = equipped('spine');
    if (pid && pid !== 'sp_none') {
      var n = p.cells.length;
      for (var i = 0; i < n; i++) {
        var c = p.cells[i];
        var c2 = p.cells[Math.min(n - 1, i + 1)];
        var dx = c2.x - c.x, dy = c2.y - c.y;
        var l = Math.sqrt(dx * dx + dy * dy) || 1;
        var o = { x: c.x * 30 + 15, y: c.y * 30 + 15, ux: dx / l, uy: dy / l, px: -dy / l, py: dx / l, u: 30, t: now / 1000, i: i, n: n, branch: branch(pid), stars: stars(pid), partId: pid };
        drawSpine(ctx, o);
      }
    }
    var tailPid = equipped('tail');
    if (tailPid && tailPid !== 'tl_point' && p.cells.length) {
      var tl = p.cells[p.cells.length - 1];
      var prev = p.cells[p.cells.length - 2] || tl;
      var dx2 = tl.x - prev.x, dy2 = tl.y - prev.y;
      var l2 = Math.sqrt(dx2 * dx2 + dy2 * dy2) || 1;
      var o2 = { x: tl.x * 30 + 15, y: tl.y * 30 + 15, ux: dx2 / l2, uy: dy2 / l2, px: -dy2 / l2, py: dx2 / l2, u: 30, t: now / 1000, i: p.cells.length - 1, n: p.cells.length, branch: branch(tailPid), stars: stars(tailPid), partId: tailPid };
      drawTail(ctx, o2);
    }
  }

  /* ================= 工坊背景（低开销） ================= */
  function renderBackground(ctx, w, h, now) {
    var t = now / 1000;
    var g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, '#161129'); g.addColorStop(0.6, '#0d0a1c'); g.addColorStop(1, '#05040c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    var cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.34;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.05);
    ctx.strokeStyle = 'rgba(180,140,255,0.10)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, R * 0.84, 0, Math.PI * 2); ctx.stroke();
    for (var i = 0; i < 12; i++) {
      var a = i / 12 * Math.PI * 2;
      ctx.fillStyle = 'rgba(255,214,90,0.10)';
      ctx.fillRect(Math.cos(a) * R - 2, Math.sin(a) * R - 2, 4, 4);
    }
    ctx.strokeStyle = 'rgba(255,205,100,0.14)';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(0, 0, R, 0.4, Math.PI * 2 - 0.4); ctx.stroke();
    var hx = Math.cos(0.4) * R, hy = Math.sin(0.4) * R;
    ctx.fillStyle = 'rgba(255,215,110,0.22)';
    ctx.beginPath(); ctx.arc(hx, hy, 9, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    for (var k = 0; k < 40; k++) {
      var seed = k * 127.31;
      var px = (Math.sin(seed * 1.7 + t * 0.02) * 0.5 + 0.5) * w;
      var py = (Math.cos(seed * 2.3 + t * 0.013) * 0.5 + 0.5) * h;
      ctx.fillStyle = 'rgba(200,190,255,0.10)';
      ctx.beginPath(); ctx.arc(px, py, 1.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  /* ================= 工坊预览（∞ 形蛇） ================= */
  var preview = { pts: null, head: 0, len: 10 };
  function buildPath(w, h) {
    var R = Math.min(w, h) * 0.32;
    var n = 400;
    var pts = [];
    for (var i = 0; i < n; i++) {
      var t = i / n * Math.PI * 2;
      var den = 1 + Math.cos(t) * Math.cos(t);
      pts.push({ x: w / 2 + R * 1.15 * Math.sin(t) / den, y: h / 2 + R * 0.9 * Math.sin(t) * Math.cos(t) / den });
    }
    return pts;
  }
  function drawPreviewSnake(ctx, w, h, now, yaw, branchOverride) {
    if (!preview.pts || preview.pts.length !== 400) preview.pts = buildPath(w, h);
    var pts = preview.pts;
    preview.head = (preview.head + 0.9) % pts.length;
    var idx = Math.floor(preview.head);
    var cells = [];
    for (var k = 0; k < preview.len; k++) cells.push(pts[(idx - k + pts.length * 4) % pts.length]);
    var u = Math.min(w, h) * 0.045;
    ctx.save();
    ctx.translate(w / 2, h / 2);
    var sq = Math.cos(yaw);
    ctx.scale(Math.max(0.25, sq), 1);
    ctx.translate(-w / 2, -h / 2);

    var tr = equipped('trail');
    if (tr && tr !== 'tr_none') {
      var tl = cells[cells.length - 1], tp = cells[cells.length - 2] || tl;
      var ddx = tl.x - tp.x, ddy = tl.y - tp.y;
      var ll = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
      emitTrail(tr, tl.x, tl.y, ddx / ll, ddy / ll, now / 1000, u);
    }
    var dt = 0.016;
    for (var pid in trailPools) trailPools[pid].update(dt);
    drawTrailParticles(ctx, now);

    var n = cells.length;
    for (var i = n - 1; i >= 1; i--) {
      var a = cells[i], b = cells[i - 1];
      var c = STATE ? (STATE.segColor(i, n, now) || [255, 214, 82]) : [255, 214, 82];
      if (typeof c === 'string') c = [255, 214, 82];
      ctx.strokeStyle = rgb(c);
      ctx.lineWidth = u * 1.6;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    var bp = equipped('body');
    var sp = equipped('spine');
    var tl2 = equipped('tail');
    for (var j = 0; j < n; j++) {
      var c0 = cells[j];
      var c1 = cells[Math.min(n - 1, j + 1)];
      var dx = c1.x - c0.x, dy = c1.y - c0.y;
      var l = Math.sqrt(dx * dx + dy * dy) || 1;
      var o = { x: c0.x, y: c0.y, ux: dx / l, uy: dy / l, px: -dy / l, py: dx / l, u: u, t: now / 1000, i: j, n: n, branch: 'light', stars: 2, partId: bp };
      if (bp && bp !== 'bp_smooth') drawBodyPattern(ctx, o);
      o.partId = sp;
      if (sp && sp !== 'sp_none') drawSpine(ctx, o);
    }
    if (tl2 && tl2 !== 'tl_point') {
      var tlCell = cells[n - 1], tp2 = cells[n - 2] || tlCell;
      var dx2 = tlCell.x - tp2.x, dy2 = tlCell.y - tp2.y;
      var l2 = Math.sqrt(dx2 * dx2 + dy2 * dy2) || 1;
      drawTail(ctx, { x: tlCell.x, y: tlCell.y, ux: dx2 / l2, uy: dy2 / l2, px: -dy2 / l2, py: dx2 / l2, u: u, t: now / 1000, i: n - 1, n: n, branch: branch(tl2), stars: stars(tl2), partId: tl2 });
    }
    var h0 = cells[0], h1 = cells[1] || h0;
    var hdx = h0.x - h1.x, hdy = h0.y - h1.y;
    var hl = Math.sqrt(hdx * hdx + hdy * hdy) || 1;
    var ho = { x: h0.x, y: h0.y, ux: hdx / hl, uy: hdy / hl, px: -hdy / hl, py: hdx / hl, u: u, t: now / 1000, branch: 'light', stars: 2 };
    var crown = equipped('headcrown');
    var mask = equipped('mask');
    if (crown && crown !== 'hc_none') {
      var vc = pv(crown);
      var brC = (branchOverride && vc && vc.stars >= 2) ? branchOverride : branch(crown);
      var stC = vc && vc.stars >= 1 ? Math.max(vc.stars, 1) : 0;
      drawCrown(ctx, Object.assign({}, ho, { partId: crown, branch: brC, stars: stC }));
    }
    if (mask && mask !== 'mk_none') {
      var vm = pv(mask);
      var brM = (branchOverride && vm && vm.stars >= 2) ? branchOverride : branch(mask);
      var stM = vm && vm.stars >= 1 ? Math.max(vm.stars, 1) : 0;
      drawMask(ctx, Object.assign({}, ho, { partId: mask, branch: brM, stars: stM }));
    }
    ctx.restore();
  }

  function renderPreview(ctx, w, h, now, yaw, branchOverride) {
    drawPreviewSnake(ctx, w, h, now, yaw || 0, branchOverride);
    if (STATE) {
      var res = STATE.currentResonance();
      if (res) drawResonanceAura(ctx, now, w / 2, h / 2, Math.min(w, h) * 0.3, res);
    }
  }

  /* ================= 公开 API ================= */
  global.SkinRender = {
    gameFrame: gameFrame,
    drawHeadParts: drawHeadParts,
    drawBodyParts: drawBodyParts,
    drawSpineTailParts: drawSpineTailParts,
    onEat: onEat,
    drawTotemEffect: drawTotemEffect,
    renderBackground: renderBackground,
    renderPreview: renderPreview,
    clearPreview: function () { preview.head = 0; for (var k in trailPools) trailPools[k].clear(); }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = global.SkinRender;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
