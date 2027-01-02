# 衔尾蛇 · Ouroboros（联网版）

将原单文件贪吃蛇改造为 Firebase 驱动的在线版：**全局唯一昵称 + 密码注册/登录 → 开局 → 游戏结束提交成绩 → 实时全球排行榜**。核心玩法不变（吃金色圣痕 +10 分并触发 180° 逆转）。

## 更新日志
最新版本 **v1.3.0**（2026-08-13）：依赖升级至最新稳定版并完成打包整理；完整历史见 [CHANGELOG.md](./CHANGELOG.md)。

## 项目结构

| 路径 | 说明 |
| --- | --- |
| `index.html` | 游戏本体（合并版：五模式 + 注册/登录 + 全球排行榜 + 皮肤工坊 + 音效；Firebase SDK、种子随机、移动日志） |
| `functions/` | Cloud Functions：`register` 注册 / `startSession` 发牌 / `submitScore` 重放校验，均校验登录令牌 |
| `functions/replay.js` | 服务端重放校验器（与 `index.html` 内 `ouroborosReplay` 保持一致，parity 测试自动比对） |
| `functions/auth-helpers.js` | 昵称/密码校验、昵称→派生邮箱（纯函数，可单测） |
| `firestore.rules` | 安全规则：仅 Cloud Functions 可写，客户端只读 |
| `firestore.indexes.json` | 排行榜组合索引（score DESC, ts ASC） |
| `firebase.json` / `.firebaserc` | Firebase Hosting / Firestore / Functions / 本地模拟器配置 |
| `index.concurrent.html` | 另一版本的备份（与本版无关，可删除） |
| `index.firebase.html` | 本版的备份副本（与 `index.html` 相同，供并发覆盖时恢复） |

## 当前依赖版本
- Cloud Functions：`firebase-functions ^7.3.2`、`firebase-admin ^14.2.0`，Node 22。
- 网页端：Firebase JS SDK（compat）`12.17.1`（gstatic CDN 引入）。
- 部署工具：`firebase-tools`（建议最新稳定版，≥15）。

## 快速开始（无需任何配置）

未配置 Firebase 时自动进入**本地演示模式**（右上角显示“本地演示模式”徽标）：注册/登录、对局、成绩提交、排行榜全部用 `localStorage` 模拟（含密码与令牌校验），便于先体验完整流程。

直接用浏览器打开 `index.html` 即可（或 `index.html?autostart=1` 自动用 `演示玩家/demo123` 注册并开局）。

## 配置 Firebase（联网版）

1. 在 [Firebase 控制台](https://console.firebase.google.com) 创建项目（建议区域 `asia-east1`），开启 **Cloud Firestore**。
2. **开启邮箱/密码登录**：Authentication → Sign-in method → 启用「Email/Password」。
3. 添加 Web 应用，把生成的配置填入 `index.html` 中的 `FIREBASE_CONFIG`（`apiKey`/`projectId`/`appId` 等；`authDomain` 填真实值，如 `你的项目.firebaseapp.com`）。填入真实 `projectId` 后自动切换为联网模式。
4. 编辑 `.firebaserc`，把 `YOUR_PROJECT_ID` 换成你的项目 ID。
5. 安装依赖并部署（Windows 若提示 `npm.ps1` 无法加载，请用 `npm.cmd`）：

```powershell
npm.cmd install -g firebase-tools
cd functions
npm.cmd install
cd ..
firebase deploy
```

6. 部署完成后访问 Firebase Hosting 域名即可全球联机。

> 注意：`index.html` 中的 `FUNCTIONS_REGION` 与 `functions/index.js` 的 `asia-east1` 需保持一致。

## 本地开发（模拟器）

```powershell
cd functions
npm.cmd install
cd ..
firebase emulators:start   # 启动 Functions(5001) + Firestore(8080) + Auth
```

访问 `http://localhost:5000/?emulator=1`（或 `firebase serve`），客户端会自动连接本地模拟器。

## 运行测试

```powershell
cd functions
npm.cmd test
```

- `replay.test.js`：服务端重放校验器的合法/非法用例。
- `parity.test.js`：从 `index.html` 提取客户端 `ouroborosReplay`，与 `functions/replay.js` 逐例比对。
- `auth.test.js`：昵称/密码规则与派生邮箱（确定性、异昵称异邮箱）。
- `appflow.test.js`：在 Node 中模拟浏览器，跑通「注册+自动登录 → 游玩死亡 → 提交 → 排行榜」与「错密码 / 重复注册 / 令牌篡改被拒」等场景。
- `skins-data.test.js`：皮肤数据不变量与状态操作（合成/升星/分支/熔炼/开箱/兑换码）。
- `workshop.test.js`：云端存档 `getWorkshop` / `saveWorkshop` 的鉴权、64KB 上限与往返一致性。

（测试默认读取 `index.html`；可用环境变量 `INDEX_FILE` 指定其他文件。）

## 账号与安全

- **账号**：昵称全局唯一（`players/{昵称}` 文档 ID），1-12 字符；密码 6-64 字符，注册需两次一致。密码存于 **Firebase Auth**，不落 Firestore；真实邮箱由昵称确定性派生（`sha256('ouroboros:'+昵称) + '@ouroboros.local'`，仅内部使用）。
- **登录令牌绑定**：注册/登录后，`startSession`/`submitScore` 必须携带 Firebase ID 令牌，服务端校验 `uid` 与昵称对应关系，防止“知道昵称就替人开局/提交成绩”。
- **防作弊**：客户端无法直接写任何集合（规则只允许读）；分数由 `submitScore` 用开局时服务端下发的种子**逐格重放**整局移动日志重算得出。
- **数据**：`players/{昵称}` 存 `{name, uid, email, bestScore, gamesPlayed, createdAt}`；`leaderboard` 每局一条；`sessions` 发牌与会话状态。

## 已知限制

- 未接入密码找回/邮箱验证；同一浏览器默认保持登录（刷新免登录），其他设备/浏览器需密码登录。
- 遗留旧版 `players` 文档（无 uid/email）无法登录，提示“该昵称未设置密码”（不做迁移，可删除旧文档后重新注册）。
- 排行榜可被任何合法玩家刷新；每局结束写入一条成绩。

---

## 合并版（五模式 + 在线排行榜）

当前 `index.html` 为**合并版**：把「五模式单文件游戏」与「Firebase 联网版」合并为同一文件。

| 路径 | 说明 |
| --- | --- |
| `index.html` | **合并版（当前交付）**：五个游戏模式 + 账号注册/登录 + 经典循环全球排行榜 |
| `index.merged.html` | 合并版的备份副本（与 `index.html` 保持一致，每次发布刷新；被并发覆盖时可用它一键恢复） |
| `ouroboros_5modes.html` | 纯五模式版（无联网功能）备份 |
| `index.firebase.html` / `index.concurrent.html` | 合并前两版各自的备份 |

### 模式与在线能力

- **经典循环**：在线模式。登录后走「服务端发牌（种子）→ 游玩 → 提交移动日志 → 服务端重放校验 → 全球排行榜」流程；未登录可游客游玩（成绩仅本地记录）。网格 21×21 与服务端 `functions/replay.js` 的 GRID=21 保持一致。
- **限时轮回 / 倒刺蛇身 / 双生衔尾 / 追尾迷宫**：本地模式（20×20）。规则含计时、倒刺、双人对战、迷宫关卡，不在服务端重放校验范围内，保持各自本地排行榜/最高分/关卡进度。
- 未配置 Firebase 时自动进入**本地演示模式**（右上角徽标），注册/登录/提交/排行榜全部用 localStorage 模拟；配置 `FIREBASE_CONFIG` 后自动切换为联网模式。

---

## 皮肤工坊系统

在合并版基础上新增「皮肤工坊」：皮肤不仅是外观，更是炼金造物。

| 新增文件 | 说明 |
| --- | --- |
| `skins-data.js` | 纯数据：39 个部件（6 类）、品质/光明暗影分支、8 大套装、8 种染料、4 种宝箱、经济常量、每日任务池、成就 |
| `skins-state.js` | 玩家状态：存档（云端 callable + localStorage 缓存）、合成/升星/分支/重置/装备/染色/熔炼/开箱/每日/成就、调试兑换码 |
| `skin-render.js` | Canvas 渲染：部件装饰、拖尾粒子、共鸣光环/图腾、∞ 形工坊预览、背景 |
| `workshop-ui.js` | 工坊 UI：装备/背包/宝箱/图鉴/套装/染料工坊/每日/设置 标签、开箱动画、分支选择、兑换码 |

### 核心玩法

- **部件与品质**：头冠/面具/身体纹路/背棘/尾部/拖尾 6 类共 39 件，普通(白)/稀有(蓝)/史诗(紫)/传说(金)/不朽(橙)。
- **进化分支**：稀有及以上皮肤可升星（0→2 星），0 升 1 星时必须选择「光明」或「暗影」路线，1 升 2 星强化特效；路线可用稀有道具「逆命之沙」重置（足迹保留）。
- **不朽皮肤**：每类 1 件、无分支、特效不受染料影响；需图鉴全收集（含双分支足迹）+ 灵魂精华合成「不朽之证」解锁。
- **套装共鸣**：8 大套装，装备同套装 4 件触发初阶共鸣（光晕+环绕），6 件触发高阶共鸣（吃食物反转时屏幕中央显图腾 2 秒）。
- **染料**：8 种炼金染料永久解锁，主/辅色可随时切换，改变蛇身渐变。
- **获取循环**：结算按得分给灵魂碎片并概率掉落皮肤碎片；青铜/白银/黄金/不朽 4 种宝箱；碎片可熔炼为灵魂精华；每日 3 个确定性任务；成就奖励不朽宝箱。
- **调试兑换码**：工坊右上角 ⚙ 输入 `YMYC` → +10000 碎片、+1000 精华、解锁全部染料、全部皮肤 2 星（路线自选）、解锁调试面板（重置/模拟开箱）。

### 云端存档

- 登录账号后经新增 callable `getWorkshop` / `saveWorkshop` 同步到 `workshop/{uid}`（64KB 上限、令牌校验、last-write-wins）；游客/离线回退 localStorage。`firestore.rules` 禁止客户端直接读写该集合。

### 测试

- 新增 `functions/test/skins-data.test.js`（数据不变量 + 状态操作）与 `functions/test/workshop.test.js`（云端存档鉴权/上限/往返）。
- 运行：`cd functions && npm.cmd install && node --test test/`（或 `npm.cmd test`）。

### 运行与测试

- 直接双击 `index.html` 即可游玩；`index.html?autostart=1` 演示模式自动注册并开局；`index.html?autostart=classic|timed|spike|duel|maze` 直接进入指定模式；`?debug=1` 暴露调试钩子。
- 测试：`cd functions && node --test test/` 覆盖重放校验、parity、账号规则与完整流程（`appflow.test.js` 已适配多模式菜单 UI）。
### Keyboard and touch accessibility

Use Tab to navigate the visible controls and Enter or Space to activate focused buttons. During a game, the pause button works on touchscreens; the game also pauses when the tab becomes hidden, and requires explicit resume. Keyboard movement, P/Escape pause, and the original game rules are retained. The tests run locally with `npm ci` and `npm test` inside `functions/` (Node 22); no real Firebase account or server is needed.
