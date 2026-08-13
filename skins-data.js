(function (global) {
  'use strict';

  /* ================= 品质定义 ================= */
  var QUALITY = {
    common:    { name: '普通', cn: '白', order: 0, color: '#e8e8f0', rgb: [232, 232, 240] },
    rare:      { name: '稀有', cn: '蓝', order: 1, color: '#5aa7ff', rgb: [90, 167, 255] },
    epic:      { name: '史诗', cn: '紫', order: 2, color: '#b06cff', rgb: [176, 108, 255] },
    legendary: { name: '传说', cn: '金', order: 3, color: '#ffc93c', rgb: [255, 201, 60] },
    immortal:  { name: '不朽', cn: '橙', order: 4, color: '#ff8c3c', rgb: [255, 140, 60] }
  };
  var QUALITY_ORDER = ['common', 'rare', 'epic', 'legendary', 'immortal'];

  /* ================= 部件类别 ================= */
  var CATEGORIES = [
    { id: 'headcrown', name: '头冠', slot: 'headcrown', base: 'hc_none', immortal: 'hc_ouroboros_ring' },
    { id: 'mask',      name: '面具', slot: 'mask', base: 'mk_none',      immortal: 'mk_soul_mirror' },
    { id: 'body',      name: '身体纹路', slot: 'body', base: 'bp_smooth',  immortal: 'bp_tree_of_life' },
    { id: 'spine',     name: '背棘', slot: 'spine', base: 'sp_none',     immortal: 'sp_void_tentacle' },
    { id: 'tail',      name: '尾部', slot: 'tail', base: 'tl_point',      immortal: 'tl_cosmic_seed' },
    { id: 'trail',     name: '拖尾特效', slot: 'trail', base: 'tr_none', immortal: 'tr_ouroboros_loops' }
  ];

  /* ================= 部件定义（39 件） =================
   * branch: 'none'（普通/不朽）| 'dual'（可分支）
   * light/dark: 分支名称与 1 星描述；star2: 2 星强化描述 */
  var PARTS = [
    /* ---- 头冠 ---- */
    { id: 'hc_none', cat: 'headcrown', name: '无冠', quality: 'common', branch: 'none', desc: '素面朝天，蛇之本相。' },
    { id: 'hc_draconic_horn', cat: 'headcrown', name: '幼龙角', quality: 'rare', branch: 'dual',
      light: { name: '水晶龙角', desc: '透明发光，如冰晶初凝。' },
      dark:  { name: '恶魔弯角', desc: '黑红纹路，弯如月钩。' },
      star2: '角体增大并产生持续辉光粒子。' },
    { id: 'hc_alchemy_ring', cat: 'headcrown', name: '炼金环', quality: 'rare', branch: 'dual',
      light: { name: '金色天体环', desc: '缓缓旋转的金色圆环。' },
      dark:  { name: '血月环', desc: '血色月环，滴落猩红粒子。' },
      star2: '环体增亮，旋转速度与粒子数量翻倍。' },
    { id: 'hc_thorn_crown', cat: 'headcrown', name: '荆棘王冠', quality: 'epic', branch: 'dual',
      light: { name: '白玫瑰藤', desc: '白色玫瑰藤蔓，花瓣飘落。' },
      dark:  { name: '黑荆棘', desc: '漆黑尖刺，缓慢蔓延。' },
      star2: '藤蔓与尖刺更繁茂，飘落/蔓延特效加倍。' },
    { id: 'hc_prophet_eye', cat: 'headcrown', name: '先知之眼', quality: 'epic', branch: 'dual',
      light: { name: '全视金瞳', desc: '金色竖瞳，光环笼罩。' },
      dark:  { name: '虚空凝视', desc: '黑洞般的眼睛，吞吸光线。' },
      star2: '瞳孔扩大，光晕/吸光范围显著增强。' },
    { id: 'hc_immortal_crown', cat: 'headcrown', name: '不朽皇冠', quality: 'legendary', branch: 'dual',
      light: { name: '神圣光环', desc: '圣洁光环加身，钻石闪耀。' },
      dark:  { name: '永夜皇冠', desc: '沉黑皇冠，暗物质缭绕。' },
      star2: '光环双圈旋转，钻石/暗物质粒子大幅增加。' },
    { id: 'hc_ouroboros_ring', cat: 'headcrown', name: '衔尾之环', quality: 'immortal', branch: 'none',
      desc: '蛇形环咬尾，散发时空扭曲特效。' },

    /* ---- 面具 ---- */
    { id: 'mk_none', cat: 'mask', name: '无面', quality: 'common', branch: 'none', desc: '真实面目，无需掩饰。' },
    { id: 'mk_war_paint', cat: 'mask', name: '战纹', quality: 'rare', branch: 'dual',
      light: { name: '荣耀金纹', desc: '金色战纹，流光溢彩。' },
      dark:  { name: '血怒红纹', desc: '猩红纹路，如心跳脉动。' },
      star2: '战纹加宽并沿全身蔓延。' },
    { id: 'mk_golden_mask', cat: 'mask', name: '黄金面具', quality: 'epic', branch: 'dual',
      light: { name: '圣面', desc: '悲悯圣洁的表情。' },
      dark:  { name: '鬼面', desc: '狰狞诡笑的面容。' },
      star2: '面具鎏金流动，表情更富动态。' },
    { id: 'mk_dragon_jaw', cat: 'mask', name: '龙颚', quality: 'epic', branch: 'dual',
      light: { name: '白金颚', desc: '白金颚甲，龙息光焰。' },
      dark:  { name: '深渊颚', desc: '漆黑颚甲，暗焰喷吐。' },
      star2: '颚甲加长，龙息/暗焰范围加倍。' },
    { id: 'mk_void_mask', cat: 'mask', name: '虚空假面', quality: 'legendary', branch: 'dual',
      light: { name: '星云面', desc: '面容化为流转银河。' },
      dark:  { name: '黑洞面', desc: '面容化为吞噬光的黑洞。' },
      star2: '星云/黑洞旋转加速，色彩更浓郁。' },
    { id: 'mk_soul_mirror', cat: 'mask', name: '灵魂之镜', quality: 'immortal', branch: 'none',
      desc: '映照周围环境之色，尾部特效映射于面。' },

    /* ---- 身体纹路 ---- */
    { id: 'bp_smooth', cat: 'body', name: '光滑鳞片', quality: 'common', branch: 'none', desc: '天生鳞片，顺滑如镜。' },
    { id: 'bp_rune_chain', cat: 'body', name: '符文锁链', quality: 'rare', branch: 'dual',
      light: { name: '古代治愈符文', desc: '绿色符文，治愈微光。' },
      dark:  { name: '诅咒锁链', desc: '紫色电光缠绕的锁链。' },
      star2: '符文密度与亮度翻倍。' },
    { id: 'bp_alchemy_circuit', cat: 'body', name: '炼金回路', quality: 'rare', branch: 'dual',
      light: { name: '金线流转', desc: '金色回路，能量流转。' },
      dark:  { name: '血线侵蚀', desc: '猩红血线，侵蚀蔓延。' },
      star2: '回路更密，流转/侵蚀动画加快。' },
    { id: 'bp_magma', cat: 'body', name: '熔岩裂痕', quality: 'epic', branch: 'dual',
      light: { name: '冷却黑曜石', desc: '黑曜石甲，橘色边缘。' },
      dark:  { name: '活跃岩浆', desc: '炽热岩浆，气泡翻涌。' },
      star2: '裂痕加深，岩浆/橘光更亮。' },
    { id: 'bp_galaxy', cat: 'body', name: '星河', quality: 'epic', branch: 'dual',
      light: { name: '银河旋臂', desc: '银河旋臂，星光点点。' },
      dark:  { name: '虚空裂隙', desc: '暗紫漩涡裂隙。' },
      star2: '旋臂/裂隙更密集，星光明灭。' },
    { id: 'bp_ice_vein', cat: 'body', name: '冰霜脉络', quality: 'legendary', branch: 'dual',
      light: { name: '永冻冰晶', desc: '冰晶脉络，雪花纷飞。' },
      dark:  { name: '霜寒疫病', desc: '黑冰蔓延，病态寒光。' },
      star2: '冰晶/黑冰覆盖更广，飘雪加倍。' },
    { id: 'bp_tree_of_life', cat: 'body', name: '永生之树', quality: 'immortal', branch: 'none',
      desc: '蛇身缠绕金色世界树纹，随移动生长粒子。' },

    /* ---- 背棘 ---- */
    { id: 'sp_none', cat: 'spine', name: '无棘', quality: 'common', branch: 'none', desc: '脊背光洁，一无所有。' },
    { id: 'sp_short_spike', cat: 'spine', name: '短棘', quality: 'rare', branch: 'dual',
      light: { name: '骨棘', desc: '森白骨质尖刺。' },
      dark:  { name: '铁棘', desc: '锈蚀铁刺，斑驳狰狞。' },
      star2: '棘刺加长加密。' },
    { id: 'sp_crystal_cluster', cat: 'spine', name: '水晶簇', quality: 'epic', branch: 'dual',
      light: { name: '白水晶', desc: '折射虹光的白色水晶。' },
      dark:  { name: '黑水晶', desc: '吞光的漆黑水晶。' },
      star2: '水晶簇更大，虹光/吸光更明显。' },
    { id: 'sp_bone_wing', cat: 'spine', name: '骨翼', quality: 'epic', branch: 'dual',
      light: { name: '天使羽骨', desc: '圣白羽骨，羽毛飘落。' },
      dark:  { name: '恶魔骨翼', desc: '蝙蝠翅骨，阴翳展开。' },
      star2: '翼展扩大，羽落/翳影加倍。' },
    { id: 'sp_light_wing', cat: 'spine', name: '光之翼', quality: 'legendary', branch: 'dual',
      light: { name: '六翼炽天使', desc: '六翼圣光，炽烈辉煌。' },
      dark:  { name: '堕落翼', desc: '漆黑羽翼，堕落之姿。' },
      star2: '六翼全展，圣光/黑羽更加壮丽。' },
    { id: 'sp_void_tentacle', cat: 'spine', name: '虚空触须', quality: 'immortal', branch: 'none',
      desc: '动态挥舞的不可名状触须。' },

    /* ---- 尾部 ---- */
    { id: 'tl_point', cat: 'tail', name: '尖尾', quality: 'common', branch: 'none', desc: '锐利尾尖，恰到好处。' },
    { id: 'tl_bone_spike', cat: 'tail', name: '骨刺', quality: 'rare', branch: 'dual',
      light: { name: '白骨质', desc: '苍白骨刺尾。' },
      dark:  { name: '黑铁刺', desc: '漆黑铁刺尾。' },
      star2: '尾刺更长更锋锐。' },
    { id: 'tl_ouroboros_ring', cat: 'tail', name: '衔尾环', quality: 'epic', branch: 'dual',
      light: { name: '永恒金环', desc: '刻满铭文的金色圆环。' },
      dark:  { name: '破碎环', desc: '能量不稳定的破碎之环。' },
      star2: '环体更完整/破碎更剧烈，能量外溢。' },
    { id: 'tl_energy_anchor', cat: 'tail', name: '能量锚', quality: 'epic', branch: 'dual',
      light: { name: '光矛', desc: '稳定笔直的光之矛尾。' },
      dark:  { name: '暗能锁链', desc: '摇摆不定的暗能锁链尾。' },
      star2: '光矛更凝实/锁链更长更狂乱。' },
    { id: 'tl_black_hole', cat: 'tail', name: '黑洞奇点', quality: 'legendary', branch: 'dual',
      light: { name: '微型恒星', desc: '微型恒星，吸积盘环绕。' },
      dark:  { name: '真正黑洞', desc: '视界之环，吞噬一切。' },
      star2: '吸积盘/视界扩大，引力涟漪更强。' },
    { id: 'tl_cosmic_seed', cat: 'tail', name: '宇宙之种', quality: 'immortal', branch: 'none',
      desc: '尾部孕育微缩星系，动态旋转。' },

    /* ---- 拖尾特效 ---- */
    { id: 'tr_none', cat: 'trail', name: '无痕', quality: 'common', branch: 'none', desc: '过而无痕，了无牵挂。' },
    { id: 'tr_light_dust', cat: 'trail', name: '光尘', quality: 'rare', branch: 'dual',
      light: { name: '金色光点', desc: '金色光点如萤。' },
      dark:  { name: '紫色荧火', desc: '紫色荧火幽浮。' },
      star2: '光点数量与亮度翻倍。' },
    { id: 'tr_rune_scatter', cat: 'trail', name: '符文飘散', quality: 'rare', branch: 'dual',
      light: { name: '古代文字上升', desc: '古老文字袅袅上升。' },
      dark:  { name: '破碎符文下沉', desc: '破碎符文缓缓下沉。' },
      star2: '符文更多更大，升沉动画加快。' },
    { id: 'tr_shadow_smoke', cat: 'trail', name: '暗影烟雾', quality: 'epic', branch: 'dual',
      light: { name: '白雾幻影', desc: '圣白雾影，似梦似幻。' },
      dark:  { name: '黑烟凝形', desc: '黑烟凝聚成影。' },
      star2: '烟雾更浓，幻影/凝形更清晰。' },
    { id: 'tr_star_shards', cat: 'trail', name: '星辰碎片', quality: 'epic', branch: 'dual',
      light: { name: '流星尾迹', desc: '璀璨流星尾迹。' },
      dark:  { name: '暗星碎屑', desc: '暗星碎屑飘零。' },
      star2: '流星/碎屑拖尾更长更密。' },
    { id: 'tr_time_warp', cat: 'trail', name: '时空扭曲', quality: 'legendary', branch: 'dual',
      light: { name: '加速流光', desc: '加速的流光残影。' },
      dark:  { name: '延迟残影', desc: '延迟滞后的蛇影。' },
      star2: '流光/残影数量翻倍，扭曲更明显。' },
    { id: 'tr_ouroboros_loops', cat: 'trail', name: '万物归环', quality: 'immortal', branch: 'none',
      desc: '拖尾是无数细小的衔尾蛇环，不断循环。' }
  ];

  /* ================= 套装（8 套 × 6 部件） ================= */
  var SETS = [
    { id: 'set_light',    name: '初始之光', totem: 'warm',     aura: 'rgba(255,213,79,', desc: '温暖光芒 · 万物初始', parts: ['hc_none','mk_none','bp_smooth','sp_none','tl_point','tr_none'] },
    { id: 'set_underworld', name: '冥界行者', totem: 'whisper', aura: 'rgba(150,110,255,', desc: '灵魂低语 · 幽冥徘徊', parts: ['hc_draconic_horn','mk_war_paint','bp_rune_chain','sp_short_spike','tl_bone_spike','tr_shadow_smoke'] },
    { id: 'set_stellar',  name: '星穹游龙', totem: 'orbit',    aura: 'rgba(120,180,255,', desc: '星轨环绕 · 纵横星海', parts: ['hc_prophet_eye','mk_void_mask','bp_galaxy','sp_light_wing','tl_black_hole','tr_star_shards'] },
    { id: 'set_molten',   name: '熔火之心', totem: 'fire',     aura: 'rgba(255,120,50,',  desc: '火环爆发 · 熔岩之心', parts: ['hc_thorn_crown','mk_dragon_jaw','bp_magma','sp_bone_wing','tl_energy_anchor','tr_light_dust'] },
    { id: 'set_ice',      name: '冰封王座', totem: 'ice',      aura: 'rgba(140,220,255,', desc: '冰晶飘雪 · 永冻王座', parts: ['hc_immortal_crown','mk_golden_mask','bp_ice_vein','sp_crystal_cluster','tl_bone_spike','tr_rune_scatter'] },
    { id: 'set_alchemy',  name: '永恒炼金', totem: 'alchemy',  aura: 'rgba(255,200,90,',  desc: '炼金阵旋转 · 点石成金', parts: ['hc_alchemy_ring','mk_golden_mask','bp_alchemy_circuit','sp_crystal_cluster','tl_ouroboros_ring','tr_rune_scatter'] },
    { id: 'set_void',     name: '虚空之喉', totem: 'void',     aura: 'rgba(120,60,200,',  desc: '引力扭曲 · 吞噬深渊', parts: ['hc_prophet_eye','mk_void_mask','bp_galaxy','sp_crystal_cluster','tl_black_hole','tr_shadow_smoke'] },
    { id: 'set_ouroboros', name: '衔尾终焉', totem: 'ouroboros', aura: 'rgba(255,170,90,', desc: '时空轮回 · 终焉之环', parts: ['hc_ouroboros_ring','mk_soul_mirror','bp_tree_of_life','sp_void_tentacle','tl_cosmic_seed','tr_ouroboros_loops'] }
  ];

  /* ================= 染料（8 种，永久解锁可切换） ================= */
  var DYES = [
    { id: 'dye_crimson',  name: '猩红',   primary: [190, 40, 55],  secondary: [90, 10, 25],   desc: '鲜血与烈焰的色泽。' },
    { id: 'dye_cobalt',   name: '钴蓝',   primary: [50, 90, 220],  secondary: [15, 30, 110],  desc: '深海与寒夜的钴蓝。' },
    { id: 'dye_emerald',  name: '翡翠',   primary: [30, 165, 110], secondary: [10, 70, 50],   desc: '森之翡翠，生机盎然。' },
    { id: 'dye_amethyst', name: '紫晶',   primary: [155, 80, 205], secondary: [70, 30, 120],  desc: '神秘紫晶，贵气逼人。' },
    { id: 'dye_sun',      name: '日辉',   primary: [255, 190, 70], secondary: [190, 110, 30], desc: '初升之日，灿烂辉煌。' },
    { id: 'dye_moon',     name: '月银',   primary: [205, 215, 235], secondary: [120, 135, 165], desc: '清冷月银，寂静如水。' },
    { id: 'dye_void',     name: '虚空黑', primary: [55, 45, 80],   secondary: [15, 12, 28],   desc: '吞光的虚空之黑。' },
    { id: 'dye_rainbow',  name: '彩虹',   primary: [255, 255, 255], secondary: [255, 255, 255], desc: '流转七色的稀有染料。' }
  ];

  /* ================= 宝箱 ================= */
  var CHESTS = [
    {
      id: 'bronze', name: '青铜宝箱', price: 200, desc: '大概率出普通、稀有碎片，小概率完整皮肤。',
      fragWeights: { common: 70, rare: 25, epic: 5 },
      completeChance: 0.08, completeWeights: { common: 75, rare: 25 },
      essence: 5, fateSand: 0
    },
    {
      id: 'silver', name: '白银宝箱', price: 800, desc: '稀有、史诗碎片，中等概率完整皮肤。',
      fragWeights: { rare: 50, epic: 40, legendary: 8, common: 2 },
      completeChance: 0.15, completeWeights: { rare: 60, epic: 40 },
      essence: 20, fateSand: 0
    },
    {
      id: 'gold', name: '黄金宝箱', price: 2000, desc: '史诗、传说碎片，较高概率完整皮肤，极小概率完整传说。',
      fragWeights: { epic: 50, legendary: 40, rare: 8, common: 2 },
      completeChance: 0.20, completeWeights: { epic: 70, legendary: 30 },
      essence: 60, fateSand: 0.02
    },
    {
      id: 'immortal', name: '不朽宝箱', price: null, desc: '仅由成就奖励获得，开出指定不朽皮肤碎片。',
      fragWeights: { immortal: 100 }, completeChance: 0, completeWeights: {},
      essence: 100, fateSand: 0
    }
  ];

  /* ================= 经济常量（可调默认值） ================= */
  var ECON = {
    compose: { common: 5, rare: 15, epic: 40, legendary: 100 },
    star: {
      0: { rare: { frag: 10, essence: 10 },  epic: { frag: 25, essence: 30 }, legendary: { frag: 60, essence: 80 } },
      1: { rare: { frag: 20, essence: 30 },  epic: { frag: 50, essence: 80 }, legendary: { frag: 120, essence: 200 } }
    },
    smelt: { common: 1, rare: 3, epic: 8, legendary: 20, immortal: 5 },
    settlement: { baseShards: 20, shardPer10Score: 1, timedShardPer6Sec: 1, mazeWinBase: 60, mazeWinPerLevel: 10, mazeLoseShards: 20 },
    drop: { chance: 0.30, minScore: 100, minElapsedSec: 30, weights: { common: 60, rare: 30, epic: 9, legendary: 1 }, amount: 1 },
    immortal: { tokenEssence: 500, fragmentWaive: 100, fragmentWaiveEssenceEach: 5 },
    fateSandDrop: 0.02,
    codeYMYC: { shards: 10000, essence: 1000, fateSand: 10 }
  };

  /* ================= 每日任务池（按日期确定性选 3） ================= */
  var DAILY_POOL = [
    { id: 'dl_classic300', name: '经典冲击', desc: '经典循环单局得分达到 300',
      reward: { shards: 300 }, check: function (s, ev) { return ev && ev.mode === 'classic' && ev.score >= 300; } },
    { id: 'dl_play2', name: '勤勉之蛇', desc: '完成任意 2 局单人模式',
      reward: { shards: 200, partQuality: 'rare' }, check: function (s, ev) { return s.daily.prog.games >= 2; } },
    { id: 'dl_chest1', name: '开箱尝鲜', desc: '开启 1 次炼金宝箱',
      reward: { shards: 200 }, check: function (s, ev) { return s.daily.prog.chests >= 1; } },
    { id: 'dl_smelt10', name: '炼金术士', desc: '熔炼 10 个皮肤碎片',
      reward: { shards: 300, essence: 20 }, check: function (s, ev) { return s.daily.prog.smelted >= 10; } },
    { id: 'dl_star1', name: '进化之刻', desc: '完成 1 次皮肤升星',
      reward: { shards: 400, essence: 10 }, check: function (s, ev) { return s.daily.prog.starUps >= 1; } },
    { id: 'dl_equip4', name: '盛装出行', desc: '装备至少 4 件皮肤完成 1 局',
      reward: { shards: 250, partQuality: 'rare' }, check: function (s, ev) { return s.daily.prog.equipGames >= 1; } }
  ];

  /* ================= 成就（最小实现，作为不朽宝箱来源） ================= */
  var ACHIEVEMENTS = [
    { id: 'ach_first_chest', name: '初开宝箱', desc: '开启任意炼金宝箱 1 次', reward: { essence: 50 } },
    { id: 'ach_games_50', name: '五十轮回', desc: '累计完成 50 局游戏', reward: { immortalChest: 1 } },
    { id: 'ach_score_1000', name: '千分圣痕', desc: '任意模式最高分达到 1000', reward: { immortalChest: 1 } },
    { id: 'ach_codex_80', name: '收集大师', desc: '图鉴总收集率达到 80%', reward: { immortalChest: 1 } }
  ];
  var CAT_ACH_IDS = {};
  CATEGORIES.forEach(function (c) {
    var id = 'ach_cat_' + c.id;
    CAT_ACH_IDS[c.id] = id;
    ACHIEVEMENTS.push({ id: id, name: '全收集·' + c.name, desc: '集齐' + c.name + '全部普通至传说（含双分支）', reward: { immortalChest: 1 } });
  });

  /* ================= 索引与工具 ================= */
  var BY_ID = {};
  var BY_CAT = {};
  PARTS.forEach(function (p) {
    BY_ID[p.id] = p;
    (BY_CAT[p.cat] = BY_CAT[p.cat] || []).push(p);
  });
  var SET_BY_ID = {};
  SETS.forEach(function (s) { SET_BY_ID[s.id] = s; });
  var DYE_BY_ID = {};
  DYES.forEach(function (d) { DYE_BY_ID[d.id] = d; });
  var CHEST_BY_ID = {};
  CHESTS.forEach(function (c) { CHEST_BY_ID[c.id] = c; });
  var PARTS_OF_SET = {};   // setId -> [partId]
  var SETS_OF_PART = {};   // partId -> [setId]
  SETS.forEach(function (s) {
    s.parts.forEach(function (pid) {
      (SETS_OF_PART[pid] = SETS_OF_PART[pid] || []).push(s.id);
    });
    PARTS_OF_SET[s.id] = s.parts.slice();
  });

  /* 图鉴条目：普通 1 + 每件可分支皮肤（光明/暗影各 1） */
  function codexEntries(catId) {
    var list = [];
    BY_CAT[catId].forEach(function (p) {
      if (p.quality === 'immortal') return; // ??????????
      if (p.branch === 'none') { list.push({ partId: p.id, branch: null }); return; }
      list.push({ partId: p.id, branch: 'light' });
      list.push({ partId: p.id, branch: 'dark' });
    });
    return list;
  }
  function codexCount(catId) { return codexEntries(catId).length; }
  function codexOwned(state, catId) {
    var n = 0;
    codexEntries(catId).forEach(function (e) {
      var p = state.parts[e.partId];
      if (!p) return;
      if (e.branch === null) { if (p.owned) n++; return; }
      if (p.owned && p.branchesSeen && p.branchesSeen.indexOf(e.branch) >= 0) n++;
    });
    return n;
  }
  function codexRate(state) {
    var total = 0, owned = 0;
    CATEGORIES.forEach(function (c) {
      total += codexCount(c.id);
      owned += codexOwned(state, c.id);
    });
    return total ? owned / total : 0;
  }
  /* 随机按权重取值 */
  function rollWeighted(weights, rnd) {
    var total = 0, k;
    for (k in weights) if (Object.prototype.hasOwnProperty.call(weights, k)) total += weights[k];
    var r = (rnd || Math.random)() * total;
    for (k in weights) if (Object.prototype.hasOwnProperty.call(weights, k)) {
      r -= weights[k];
      if (r < 0) return k;
    }
    return 'common';
  }

  var SkinData = {
    QUALITY: QUALITY, QUALITY_ORDER: QUALITY_ORDER,
    CATEGORIES: CATEGORIES, PARTS: PARTS, SETS: SETS, DYES: DYES, CHESTS: CHESTS,
    ECON: ECON, DAILY_POOL: DAILY_POOL, ACHIEVEMENTS: ACHIEVEMENTS, CAT_ACH_IDS: CAT_ACH_IDS,
    partById: function (id) { return BY_ID[id] || null; },
    partsInCat: function (catId) { return (BY_CAT[catId] || []).slice(); },
    setById: function (id) { return SET_BY_ID[id] || null; },
    dyeById: function (id) { return DYE_BY_ID[id] || null; },
    chestById: function (id) { return CHEST_BY_ID[id] || null; },
    setsOfPart: function (partId) { return (SETS_OF_PART[partId] || []).slice(); },
    codexEntries: codexEntries, codexCount: codexCount, codexOwned: codexOwned, codexRate: codexRate,
    rollWeighted: rollWeighted,
    /* 每类部件数量（与清单一致） */
    partCounts: function () {
      var o = {};
      CATEGORIES.forEach(function (c) { o[c.id] = BY_CAT[c.id].length; });
      return o;
    },
    todayStr: function () {
      var d = new Date();
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    },
    /* 按日期确定性洗牌选择每日任务 */
    dailyTasks: function (dateStr) {
      var seed = 0;
      var s = dateStr || SkinData.todayStr();
      for (var i = 0; i < s.length; i++) seed = (seed * 31 + s.charCodeAt(i)) >>> 0;
      var a = seed >>> 0;
      function rnd() {
        a |= 0; a = a + 0x6D2B79F5 | 0;
        var t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      }
      var pool = DAILY_POOL.slice();
      for (var j = pool.length - 1; j > 0; j--) {
        var k = Math.floor(rnd() * (j + 1));
        var tmp = pool[j]; pool[j] = pool[k]; pool[k] = tmp;
      }
      return pool.slice(0, 3);
    }
  };

  global.SkinData = SkinData;
  if (typeof module !== 'undefined' && module.exports) module.exports = SkinData;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
