# 更新日志 · CHANGELOG

本文件记录《衔尾蛇 · Ouroboros》各版本的变更。版本格式遵循语义化版本（SemVer）：`主版本.次版本.修订号`。

## [v1.3.0] - 2026-08-13

### 升级
- Cloud Functions 依赖升级至最新稳定版：`firebase-functions` 5.1.1 → 7.3.2、`firebase-admin` 12.7.0 → 14.2.0（Node 22）。
- 网页端 Firebase JS SDK（compat）由 CDN `10.12.5` 升级至 `12.17.1`。

### 修复
- 修复 `appflow.test.js` 对 `index.html` 内联脚本的定位：兼容 CRLF（`\r\n`）行尾，此前因行尾差异导致该测试失败。

### 打包整理
- 刷新合并版备份 `index.merged.html`，使其与 `index.html` 逐字节一致（补齐音效内联副本）。
- `firebase.json` 托管忽略新增 `_*`，避免 `_dom_dump*.html`、`_pw_*.js`、`_edit_*.py` 等临时开发文件被发布到公网。
- `index.html` 顶部新增版本注释；`functions/package.json` 与 `package-lock.json` 版本号对齐为 1.3.0。
- 更新 `README.md`：依赖版本、统一测试命令（`npm.cmd test` 覆盖全部 6 个测试文件）、备份说明与更新日志入口。

## [v1.2.0] - 2026-08-12

### 新增
- 「衔尾音律」SoundEngine：基于 Web Audio API 实时合成音效（振荡器/滤波器/增益/混响），零外部音频文件、零第三方库，可完全离线运行。
- 音效随皮肤部件动态变化：进食音效按【面具】合成，移动音效按【身体纹路】合成，支持「随机搭配」组合。
- 独立调试面板 `sound-engine.html`：选择面具/身体纹路即可试听对应音效。
- 引擎内联进 `index.html`，两处代码保持同步（`sound-engine.html` 与 `index.html` 内均有同步提示）。

## [v1.1.0] - 2026-08-12

### 新增
- 皮肤工坊系统（新增 `skins-data.js` / `skins-state.js` / `skin-render.js` / `workshop-ui.js`）：
  - 39 个皮肤部件（头冠/面具/身体纹路/背棘/尾部/拖尾 6 类），品质分普通/稀有/史诗/传说/不朽。
  - 稀有及以上可升星（0→2 星），0 升 1 星选择「光明」或「暗影」路线，可用「逆命之沙」重置。
  - 8 大套装共鸣（4 件初阶、6 件高阶）、8 种炼金染料、4 种宝箱、每日任务与成就。
  - 结算按得分发放灵魂碎片并概率掉落皮肤碎片，碎片可熔炼为灵魂精华。
- 云端存档：新增 callable `getWorkshop` / `saveWorkshop` 同步到 `workshop/{uid}`（64KB 上限、令牌校验、last-write-wins）；游客/离线回退 localStorage。
- 测试：新增 `skins-data.test.js` 与 `workshop.test.js`。

## [v1.0.0] - 2026-08-11

### 新增
- Firebase 驱动的在线版《衔尾蛇》：全局唯一昵称 + 密码注册/登录。
- 五游戏模式合并为单文件（经典循环 / 限时轮回 / 倒刺蛇身 / 双生衔尾 / 追尾迷宫）。
- Cloud Functions：`register` 注册、`startSession` 种子发牌、`submitScore` 服务端重放校验，均校验登录令牌。
- 服务端重放校验器 `functions/replay.js` 与客户端 `ouroborosReplay` 保持一致（parity 测试逐例比对）。
- 实时全球排行榜（Firestore 组合索引 score DESC, ts ASC）；未配置 Firebase 时自动进入本地演示模式（localStorage 模拟）。
- 测试：`replay.test.js` / `parity.test.js` / `auth.test.js` / `appflow.test.js`。