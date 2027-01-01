# 开发日志

> 每次迭代追加一条（新条目放在最上方），记录：做了什么、为什么这样做、怎么验证的、下一步。

## 2027-01-02 · C14 回放倍速切换 — 1× / 2× / 4× 与播放中即时重排

### 做了什么

- **核心（`src/core/replay.ts`）**：新增 `REPLAY_SPEEDS = [1, 2, 4]`、`ReplaySpeed` 类型、`replayStepMs(speed)`（基础 420ms 除以倍速，即 420 / 210 / 105 ms 每步）与 `nextReplaySpeed(speed)`（循环下一个倍速）纯函数；`App` 不再持有自己的 `REPLAY_STEP_MS` 常量。
- **界面（`index.html` / `src/ui/app.ts` / `src/styles.css` / `src/content/strings.ts`）**：回放控制条 `#replay-actions` 新增 `#replay-speed`「速度 N×」按钮（`.replay-speed` 等宽加粗，`replay.speed` / `replay.aria.speed` 中英文文案）；`ReplaySession` 增加 `speed: ReplaySpeed`，`startReplay()` 初始为 1×；`cycleReplaySpeed()` 点击后更新倍速、调用 `updateReplayControls()` 刷新按钮文本与 aria-label，若正在播放则 `scheduleReplayTick()` 立即清除旧定时器并按新间隔重排下一步（保持当前帧与 `playing` 状态）；`updateReplayControls()` 在切语言 / 步进 / 暂停时也同步倍速按钮；帮助页 `help.controls.replayHtml` 中英文补充倍速说明。
- **测试**：`tests/replay.test.ts` 新增「computes playback delays and cycles through replay speeds」（倍速数组、三档延迟、循环顺序），单元测试 258 → **259 项**；`e2e/game.desktop.spec.ts` 每日通关回放用例断言 `#replay-speed` 初始「速度 1×」、`1× → 2× → 4× → 1×` 循环且当前帧不变，英文回放用例断言 `Speed 1×`（31 项）。
- **文档**：`README.md` 回放与操作段、`docs/ARCHITECTURE.md`（回放段、单元测试数与覆盖率）、`CHANGELOG.md` `[Unreleased]`、`docs/ROADMAP.md`（C14 勾选、推荐顺序更新）、`CLAUDE.md`。

### 为什么这样做

- 路线图推荐为 v0.11.0 继续挑选体验迭代。回放固定 420ms 每步，每日通关一局上百帧完整观看需 40 秒以上；倍速切换让玩家可以快进熟悉的长局、再降速看关键一手，是低成本高收益的体验补齐。
- 间隔计算放在 `core/replay.ts` 纯函数里便于单测，UI 只负责按钮与定时器；播放中切换倍速不重置当前帧、不暂停，符合「调速」的直觉，也不会打断正在观察的粒子 / 音效序列。

### 验证记录

- `npm run format && npm run check`：格式、ESLint（零警告）、类型通过；23 个测试文件 / **259 项**单元测试全绿；覆盖率语句 94.91%、分支 91.07%、函数 97.23%、行 97.37%。
- `npm run build && npm run size`：`play.html` 280.6 KB（gzip 75.8 KB）；`dist/sw.js` 8 项预缓存（hash `eadc74a79c`）；体积预算 3/3 通过——JS 175.9 / 53.7 KB（98% / 87%）、CSS 48.9 / 9.4 KB（87% / 79%）、单文件 280.6 / 75.8 KB（97% / 92%），累计 gzip 139.0 KB。JS 原始已达预算 98%。
- `npm run test:e2e`：**31 项**全部通过（1.1m）。
- 浏览器实测（生产预览，脚本 `.scratch/verify-c14.ts`，控制台零报错）：试炼 01 通关后进入回放，`#replay-speed` 初始「速度 1×」、aria-label「切换回放速度，当前 1 倍」；两次点击到「速度 4×」后按 `Space` 播放，帧从「第 1 / 11 步」推进到「第 2 / 11 步」；播放中再点倍速回到「速度 1×」，按钮仍为「暂停」（播放未中断）；切英文后为 `Speed 1×` / `Change replay speed, currently 1×`；1280×800 与 390×844 回放控制条 5 个按钮分两行显示、无横向溢出。截图见 `.scratch/c14-replay-desktop-zh.png`、`.scratch/c14-replay-desktop-en.png`、`.scratch/c14-replay-mobile-zh.png`；未刷新 `docs/screenshots/`。

### 下一步

- v0.11.0 已积累 C13、A14、C14；可继续挑选新迭代或按 `docs/GIT_FLOW.md` 从 `release/v0.11.0` 发版；D6（TypeScript 7）仍被 `typescript-eslint` 阻塞；Dependabot 的 3 个升级 PR 处于 BEHIND 状态，可择机 rebase 合并。

## 2027-01-04 · A14 新模块「共振器」— 击破敌人换本扇区翻转次数

### 做了什么

- **核心（`src/core/types.ts` / `balance.ts` / `modules.ts` / `rules.ts`）**：`ModuleId` 新增 `'resonator'`，`MODULE_IDS` 末尾加入 `'resonator'`，`MODULES.resonator` 定义「共振器 / Resonator」、字形 `△`、中英文描述「每击破一个敌人，本扇区翻转次数 +1 / +1 flip each time an enemy is destroyed this sector」；`BALANCE.modules.resonatorFlipBonus = 1`，新增纯函数 `resonatorFlipsFor(modules) = 数量 × resonatorFlipBonus`（同类叠加）。`applyAction` 击破分支在计分后执行 `player.flips += resonatorFlipsFor(next.modules)`，故障体 / 哨兵 / 分裂体三类击破均触发，非击破行动不触发。
- **界面（`src/content/strings.ts` / `index.html`）**：帮助页「强化模块」列表新增第 8 项（`△` 共振器 + 说明），`strings.ts` 新增 `help.modules.resonator.title / desc` 中英文，`index.html` 静态回退同步。模块三选一与 HUD / 结算 / 分享列表均从 `MODULES` 自动渲染，无需额外 UI 分支。
- **测试**：`tests/modules.test.ts` 名册加入「共振器」、`resonatorFlipsFor` 零 / 叠加与中英文展示断言；`tests/rules.test.ts` 新增「grants extra flips when destroying enemies with resonator」（`#Sh.h.#` 击破两只故障体：无模块 3→2、1 枚 3→4、2 枚 3→6、之后原地翻转不增）；`tests/replay.test.ts` 模块清单补全（单元测试 257 → **258 项**）；`e2e/game.desktop.spec.ts` 帮助页用例 `.glyph-module` 7 → 8 并核对共振器标题 / 说明（31 项）。
- **文档**：`README.md` 模块表、`docs/ARCHITECTURE.md`（`ModuleId`、模块效果段、测试说明、单元数 258 与覆盖率）、`CHANGELOG.md` `[Unreleased]`、`docs/ROADMAP.md`（A14 勾选、推荐顺序更新）、`CLAUDE.md`。

### 为什么这样做

- 路线图推荐为 v0.11.0 继续挑选新的玩法迭代。现有模块里「脉冲电容 / 超频线圈」增加翻转供给、「余能回收」把剩余翻转换成分、「猎手协议」把击破换成分，但「主动击破敌人」本身还没有翻转回报；共振器把战斗与翻转资源连起来，让玩家在「绕开敌人省血」与「击破敌人补翻转（再叠余能回收换分）」之间做取舍，并给猎手协议 / 超频线圈提供组合空间。
- 不改 `RunState` 与求解器：击破加分在已经纯函数化的 `applyAction` 击破分支内完成，续玩快照、回放与分享全部自动兼容，生成器质量红线不受影响。

### 验证记录

- `npm run format && npm run check`：格式、ESLint（零警告）、类型通过；23 个测试文件 / **258 项**单元测试全绿；覆盖率语句 94.89%、分支 91.07%、函数 97.21%、行 97.37%。
- `npm run build && npm run size`：`play.html` 279.4 KB（gzip 75.5 KB）；`dist/sw.js` 8 项预缓存（hash `8aae6d3744`）；体积预算 3/3 通过——JS 175.1 / 53.5 KB（97% / 86%）、CSS 48.9 / 9.4 KB（87% / 78%）、单文件 279.4 / 75.5 KB（97% / 92%），累计 gzip 138.4 KB。
- `npm run test:e2e`：**31 项**全部通过（1.2m）。
- 浏览器实测（生产预览，脚本 `.scratch/verify-a14.ts`，控制台零报错）：1280×800 与 390×844 中英文帮助页「强化模块」8 项，末项「△ 共振器 / 每击破一个敌人，本扇区翻转次数 +1。」与 `Resonator / +1 flip each time an enemy is destroyed this sector.`；自由回路种子 1 的第 1 扇区三选一为 `pulse / resonator / greedy`，选择共振器后 HUD 模块行显示「共振器」、第 2 扇区开局翻转 3，横向溢出 0。截图见 `.scratch/a14-help-desktop-zh.png`、`.scratch/a14-help-desktop-en.png`、`.scratch/a14-help-mobile-zh.png`（帮助页模块区不在 `docs/screenshots/` 既有取景内，未刷新截图）。

### 下一步

- v0.11.0 已积累 C13、A14；可继续挑选新迭代或按 `docs/GIT_FLOW.md` 从 `release/v0.11.0` 发版；D6（TypeScript 7）仍被 `typescript-eslint` 阻塞；Dependabot 的 3 个升级 PR 处于 BEHIND 状态，可择机 rebase 合并。

## 2027-01-01 · C13 读屏回合播报 — `#sr-announcer` 实时区域、`core/announce.ts` 与 `enemyKilled.kind`

### 做了什么

- **核心（`src/core/announce.ts`）**：新增纯函数 `announceTurn(events, state, lang)`——把一回合的事件流整理成一句读屏文本：先按事件顺序列出本回合结果（校验位 +50 剩 N、数据核 / 电容格 +N、干扰区 / 故障体 / 哨兵分别命中的伤害、缓冲核心吸收、击破故障体 / 哨兵 / 分裂体、分裂出 N 只故障体或「无处分裂，湮灭」、敌方攻击被抵消、传送、压力板联动、相位镜再翻转），再附上更新后的状态行（当前形态、下一次落点、剩余翻转、完整度、校验位）；重复的相同片段去重；`blocked` 与被板面提示接管且不造成任何结果的 `exitLocked` 回合返回空字符串（由 `#board-hint` 播报）；清层 / 致死的回合只播报本回合结果，不附状态行（清层弹层或结算页接管）。英文首字母大写、片段用 `, ` 连接、句末补句号。另新增 `describeFloorEntry(state, module, lang)`：开局 / 续玩 / 选完模块进入下一层时播报「进入{教学层 / 扇区 NN / 试炼名} · 主题代码[，模块名]。剩余翻转 N 次，完整度 a/b。」
- **事件字段（`src/core/types.ts` / `src/core/rules.ts`）**：`enemyKilled` 事件新增 `kind: EnemyKind`，`applyAction` 击破时写入 `victim.kind`，供播报区分故障体 / 哨兵 / 分裂体；渲染器与音效不读取该字段，既有行为不变。
- **界面（`index.html` / `src/ui/app.ts` / `src/content/strings.ts`）**：`index.html` 新增 `<div id="sr-announcer" class="sr-only" role="status" aria-live="polite" aria-atomic="true">`，并移除 `#next-card` 的 `aria-live="polite"`（它每次移动都会改写当前 / 落点形态，会反复打断读屏）；`App.announce(message)` 先清空再延迟 30ms 写入，保证连续两次相同文本也会重读；`beginRun`、`resumeRun`（非清层快照）、`advance`（带本次装配的模块）调用 `describeFloorEntry`，`handleAction` 调用 `announceTurn`，`clearTimers()` 经 `clearAnnouncer()` 清除待写定时器与文本。新增 `sr.*` 文案键 24 个 + `unit.glitch / unit.glitchOne`（中英文）。
- **体积预算（`scripts/size-budget.json`）**：为容纳播报文案显式上调 JS 176 / 60 KB → 180 / 62 KB、单文件 280 / 80 KB → 288 / 82 KB（CSS 不变）；当前 JS 174.6 / 53.3 KB（97% / 86%）、单文件 278.4 / 75.4 KB（97% / 92%）。
- **测试**：新增 `tests/announce.test.ts` 7 项（纯移动与阻挡 / 锁定出口静音、校验位 / 数据核 / 电容格拾取、三类伤害来源与缓冲吸收、按种类击破与分裂体 2 / 1 / 0 只子体、传送 / 压力板 / 相位镜 / 抵消、清层与致死回合省略状态行、教学层 / 扇区 / 试炼 + 模块的入场播报，中英文）；`e2e/game.desktop.spec.ts` 新增「announces turn outcomes through a polite live region」（`#next-card` 无 `aria-live`、`#sr-announcer` 为 `role=status` `aria-live=polite`、开局入场播报、普通移动状态行、撞墙后保持上一次播报、续玩干扰区快照命中播报 `干扰区命中 −1…`、切换英文后下一回合播报英文）。
- **文档**：`README.md`、`docs/ARCHITECTURE.md`、`CHANGELOG.md` `[Unreleased]`、`docs/ROADMAP.md`（新增 C13 并勾选、推荐顺序更新）、`CLAUDE.md`。

### 为什么这样做

- 路线图推荐为 v0.10.0 继续挑选新的体验 / 可访问性迭代。此前棋盘上的结果（校验位、数据核、伤害、击破、传送、联动）只存在于 Canvas 粒子和音效里，读屏用户听不到任何一回合发生了什么；而唯一与回合相关的实时区域 `#next-card` 每次行动都会改写文本，反复打断；`#board-hint` 只播报阻挡 / 出口提示。新增一个礼貌的 `#sr-announcer` 实时区域与纯函数播报器，把核心事件流翻译成一句可读的结果 + 状态，是真正的可访问性缺口修复。
- 播报放在 `core/announce.ts` 纯函数里，便于单测覆盖全部事件类型与中英文，UI 只负责写入实时区域；阻挡 / 出口锁定交给已有的 `#board-hint` 播报，避免一次操作被读出两遍；空结果时仍读状态行，让视障玩家每步都知道新的形态与剩余翻转。

### 验证记录

- `npm run format && npm run check`：格式、ESLint（零警告）、类型通过；23 个测试文件 / **257 项**单元测试全绿；覆盖率语句 94.89%、分支 91.07%、函数 97.20%、行 97.36%。
- `npm run build && npm run size`：`play.html` 278.4 KB（gzip 75.4 KB）；`dist/sw.js` 8 项预缓存（hash `7b31f679b5`）；体积预算 3/3 通过——JS 174.6 / 53.3 KB（97% / 86%）、CSS 48.9 / 9.4 KB（87% / 78%）、单文件 278.4 / 75.4 KB（97% / 92%），累计 gzip 138.1 KB。
- `npm run test:e2e`：**31 项**全部通过（2.9m），含新增的实时区域用例。
- 浏览器实测（生产预览 4193，脚本 `.scratch/verify-c13.ts`，控制台零报错）：1280×800 中文开局播报「进入闸门与干扰区 · SPACE。剩余翻转 3 次，完整度 4/4。」，按每日规划器走 8 步依次读到状态行与「校验位 +50，剩 1。当前形态 1，…校验位 1/2。」；撞墙后播报文本不变；切英文后下一回合读英文状态行；`#sr-announcer` 为 1×1 裁剪、`role=status` `aria-live=polite` `aria-atomic=true`；`#next-card` 无 `aria-live`；干扰区续玩快照第一步读「干扰区命中 −1。当前形态 1，下一次落点 0，剩余翻转 3 次，完整度 3/4，校验位 0/1。」；390×844 触屏方向键 / 翻转按钮播报与英文切换正常，横向溢出 0。无可见界面变化，未刷新截图。

### 下一步

- v0.10.0 已积累 D12、E9、A13、E10、B8 与 C13，可按 `docs/GIT_FLOW.md` 从 `release/v0.10.0` 发版；D6（TypeScript 7）仍被 `typescript-eslint` 阻塞；Dependabot 的 3 个升级 PR 处于 BEHIND 状态，可择机 rebase 合并。

## 2027-01-03 · 发布 v0.10.0 — 成就进度、第八张试炼、余能回收与种子链接闭环

### 做了什么

- **版本与发布分支**：从 `origin/develop`（B8 合并提交 `792ca67`）切 `release/v0.10.0`（因另一会话在同一工作区进行 C13 未提交改动，发布在 `.scratch/wt-release-v0.10.0` 独立 worktree 完成），`npm version 0.10.0 --no-git-tag-version` 升级 `package.json` / `package-lock.json`；`CHANGELOG.md` 将 `[Unreleased]` 内容归入 `## [0.10.0] - 2027-01-03`（新增：B8 成就进度显示、E10 第八张试炼「棱镜回廊」、A13 新模块「余能回收」、E9 自由模式种子链接闭环；变更：D12 测试夹具与覆盖补强）；同步 `index.html` 页脚 `v0.10.0 · MIT License`、`docs/ARCHITECTURE.md` 适用版本、`CLAUDE.md` 版本行、`docs/ROADMAP.md` 的 v0.10.0 标题与汇总行、推荐顺序改为继续为 v0.11.0 收集；重新生成根目录 `play.html`（内嵌 v0.10.0 页脚）与 `dist/sw.js`。
- **本版涵盖迭代**：D12 测试夹具与覆盖补强、E9 自由模式种子链接闭环、A13 新模块「余能回收」（清层未使用翻转 +30 分）、E10 第八张试炼「棱镜回廊」（跳签 25 步 / 6 相位镜 / 7 交替闸门）、B8 成就进度显示（4 项累计成就进度条）。
- **文档**：`CHANGELOG.md`、`docs/ROADMAP.md`、`docs/DEVLOG.md`、`docs/ARCHITECTURE.md`、`CLAUDE.md`、`index.html`、`package.json`、`package-lock.json`、`play.html`。

### 为什么这样做

- v0.10.0 已积累五个已完成迭代（含新模块、新试炼、成就进度与测试补强），按 Git Flow 从 `release/v0.10.0` → `main` 发稳定版并打 `v0.10.0` 标签，触发 Release 附件与 GitHub Pages 部署；`develop` 保持集成分支不直接推送。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **250 项**单元测试全绿；覆盖率语句 94.74%、分支 90.89%、函数 97.12%、行 97.28%。
- `npm run build && npm run size`：`play.html` 274.1 KB（gzip 74.3 KB）；`dist/sw.js` 8 项预缓存（hash `1778f35ebe`）；体积预算 3/3 通过——JS 170.4 / 52.3 KB（97% / 87%）、CSS 48.9 / 9.4 KB（87% / 78%）、单文件 274.1 / 74.3 KB（98% / 93%），累计 gzip 136.0 KB。
- `npm run test:e2e`：**30 项**全部通过（1.5m）。
- 核对 `play.html` 内嵌页脚为 `v0.10.0 · MIT License`；合并后在 `main` 打 `v0.10.0` 标签并核对 Release 附件与线上 Pages 页脚 / manifest / `sw.js`。

### 下一步

- 从 `main` 回合并到 `develop` 并同步；下一轮候选：D6 升级 TypeScript 7（仍被 `typescript-eslint` 阻塞）、Dependabot 升级 PR，以及新的玩法 / 体验迭代。

## 2027-01-03 · B8 成就进度显示 — 累计型成就带进度条与当前 / 目标计数

### 做了什么

- **核心（`src/core/achievements.ts`）**：新增纯函数 `achievementProgress(id, progress): { current, target } | null`，只对 4 项累计型成就返回进度：`hunter-20`（累计击破 / 20）、`streak-7`（连续完成天数 / 7）、`deep-free`（自由模式最高扇区 / 7）、`trial-master`（已通关试炼数 / 8）；超出阈值的计数钳制到目标值，已解锁的成就无论当前计数如何都返回满格；单局型成就（初次稳定 / 一尘不染 / 零翻转 / S 级回路 / 钢铁回路 / 电容专家）返回 `null`。
- **界面（`src/ui/app.ts` / `src/styles.css` / `src/content/strings.ts`）**：`renderAchievements` 对返回进度的成就追加 `.achievement-meter`（`.achievement-meter-track` 轨 + `.achievement-meter-fill` 填充宽度百分比 + `.achievement-meter-count` 等宽 `current / target`），未解锁为蓝色填充、已解锁为出口绿；每项的 `aria-label` 与 `title` 追加「进度 current / target」。新增文案键 `title.achievements.progress` 与 `title.achievements.progressAria`（中英文）。
- **测试**：`tests/achievements.test.ts` 新增「reports numeric progress for threshold achievements and null for binary ones」（初始 0、部分进度、超出阈值钳制、已解锁恒满格、单局成就返回 `null`），单元测试 249 → **250 项**；`e2e/game.desktop.spec.ts` 每日通关后的成就卡片用例追加断言：`streak-7` 进度 `1 / 7` 且填充 `14%`、`hunter-20` 与 `expectedProgress.totalKills` 一致、`first-stable` 无 `.achievement-meter`（E2E 30 项不变）。
- **文档**：`README.md` 成就段落、`docs/ARCHITECTURE.md`（成就系统与测试说明、单元测试数 250、覆盖率）、`CHANGELOG.md` `[Unreleased]`、`docs/ROADMAP.md`（B8 勾选、推荐顺序更新）、`CLAUDE.md`。

### 为什么这样做

- 路线图推荐为 v0.10.0 继续挑选新迭代。10 项成就里有 4 项是累计阈值（击破数 / 连签 / 最深层 / 试炼数），此前标题页只显示「未解锁」文字，玩家不知道自己离目标还有多远；进度条与 `当前 / 目标` 计数把长期目标变得可量化，也复用现有 `Progress` 字段，不需要改存档结构。
- 只对累计型成就显示进度：单局型成就（一尘不染、S 级回路等）没有有意义的「进度」可言，硬造一个 0 / 1 只会增加噪音。已解锁的成就恒为满格，避免计数回落（如连签中断后 `dailyStreak` 归零）出现「已解锁但进度条空」的矛盾显示。

### 验证记录

- `npm run format && npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **250 项**单元测试全绿；覆盖率语句 94.74%、分支 90.89%、函数 97.12%、行 97.28%。
- `npm run build && npm run size`：`play.html` 274.1 KB（gzip 74.3 KB）；`dist/sw.js` 8 项预缓存（hash `bb0c9196fa`）；体积预算 3/3 通过——JS 170.4 / 52.3 KB（97% / 87%）、CSS 48.9 / 9.4 KB（87% / 78%）、单文件 274.1 / 74.3 KB（98% / 93%），累计 gzip 136.0 KB。JS 原始已达预算 97%，下次再加功能前需留意体积。
- `npm run test:e2e`：**30 项**全部通过（1.1m），含新增的成就进度条断言。
- 浏览器实测（生产预览，脚本 `.scratch/verify-b8.ts`，控制台零报错）：预置存档（`totalKills 12`、`dailyStreak 3`、`bestFreeFloor 5`、3 张试炼、`first-stable` 已解锁）打开标题页展开「成就」，`1 / 10 已解锁`，`hunter-20` 显示 `12 / 20`（60%）、`streak-7` `3 / 7`（43%）、`deep-free` `5 / 7`（71%）、`trial-master` `3 / 8`（38%），6 项单局成就无进度条；`aria-label` 形如「未解锁：故障克星 — 累计击破 20 个敌人 · 进度 12 / 20」；切换英文后 `Locked: Glitch Hunter — Destroy 20 enemies in total · Progress 12 / 20`；1280×800 两列与 390×844 单列布局的进度条显示正常，横向溢出 0。截图见 `.scratch/b8-achievements-desktop-zh.png`、`.scratch/b8-achievements-desktop-en.png`、`.scratch/b8-achievements-mobile-zh.png`（成就卡片不在 `docs/screenshots/` 既有取景内，未刷新截图）。

### 下一步

- v0.10.0 已积累 D12、E9、A13、E10、B8 五项，下一步可按 `docs/GIT_FLOW.md` 从 `release/v0.10.0` 发布；D6（TypeScript 7）仍被 `typescript-eslint` 阻塞；Dependabot 的 3 个升级 PR 处于 BEHIND 状态，可择机 rebase 合并。

## 2027-01-02 · E10 第八张试炼「棱镜回廊」— 三线镜像回廊 × 交替闸门

### 做了什么

- **新试炼（`src/core/trials.ts`）**：`TrialId` 新增 `'prism'`，`TRIALS` 末尾追加第 8 张 9×9 手作试炼「棱镜回廊 / Prism Gallery」（紫晶 VIOLET 主题，固定种子 7108）：
  - 地图：`#S0i1i0a#`（首行：起点 → 闸门 0 → 镜 → 闸门 1 → 镜 → 闸门 0 → 校验位），右侧第 7 列竖廊连通三行；中行 `#amc1i..#`（校验位 / 数据核 / 电容 / 闸门 1 / 镜），底行 `#.1i0idE#`（闸门 1 / 镜 / 闸门 0 / 镜 / 电容 1 / 出口）。
  - 配置：6 面相位镜、7 扇闸门（0/1 交替）、1 块干扰区（中行左端）、无敌人、2 枚校验位、1 个数据核、2 个电容格。
  - 最优解（真实规则 `planFloorClear`）：25 步、1 次原地翻转、0 失血、4 次 `inverted`、击破 0、245 分（2 校验位 100 + 1 数据核 25 + 1 电容 20 + 清层 100）；`solveFloor(floor, 0)` 可解（25 步 0 失血），去掉全部 `i` 后 `solveFloor(floor, 3)` 无解。
- **界面（`src/content/strings.ts` / `index.html` / `src/styles.css`）**：`title.trials.note` 中英文与 `index.html` 静态文本改为 8 张；`trial-master` 成就描述基于 `TRIALS.length` 自动变为「通关全部 8 张试炼 / Clear all 8 trials」；去掉 `.trials-list` 在 ≤1099px 与 ≤600px 下的 `.trial-card:last-child:nth-child(odd) { grid-column: 1 / -1 }` 通栏规则——8 张卡片在桌面 4 列（4 × 2）、≤1099px 3 列（3 + 3 + 2）、≤600px 2 列（2 × 4）下都不再有孤立末张。
- **测试**：`tests/trials.test.ts` 元数据断言改为 8 张（索引 1–8、id / 名称 / 英文名 / 种子各 8 个唯一），新增「features three mirrored lanes with alternating gates in the eighth trial」（9×9、6 镜 / 7 闸门 / 1 干扰区 / 无敌人 / 2 校验位 / 1 数据核 / 2 电容；去镜后 3 失血预算静态无解；`solveFloor(floor, 0)` 可解且 `minHpLoss === 0`；真实规则 25 步、4 次 `inverted`、0 失血、1 次翻转、2 校验位 / 1 数据核 / 1 电容、245 分）；`trial-master` 集成用例改为 8 张试炼逐张通关、前 7 张不解锁（单元测试 248 → **249 项**）。`e2e/game.desktop.spec.ts` 试炼用例卡片数 7 → 8 并断言「棱镜回廊」卡片（`data-trial="prism"`），对比度用例卡片数 7 → 8。
- **文档**：`README.md`（试炼列表加入「棱镜回廊」、成就表「通关全部 8 张试炼」、项目结构「8 张手作试炼关卡」）；`docs/ARCHITECTURE.md`（`TRIALS` 8 张、标题页 8 张卡片与网格、`tests/trials.test.ts` 说明、单元测试数 249）；`CHANGELOG.md` `[Unreleased]`；`docs/ROADMAP.md`（E10 勾选、推荐顺序更新）；`CLAUDE.md`。

### 为什么这样做

- 路线图推荐为 v0.10.0 挑选新的玩法 / 体验迭代；第 7 张「镜面回廊」证明了相位镜 × 交替闸门很有解谜张力，但只有 16 步 4 镜 4 门的单一 S 形。棱镜回廊把同一套机制推到三线折返：每行都是一条「镜—闸门」交替节拍，玩家必须先在首行学会 0 翻转通过，再把节奏带到中行与底行，并决定是否绕路拿数据核 / 电容；去掉镜子后 3 点失血预算也无解，说明解谜完全依赖规则理解而不是翻转储备。
- 顺带解决一个悬着的排版尾巴：7 张卡片时 3 列 / 2 列布局需要「奇数末张通栏」特殊规则，8 张后在所有断点都排满整行，规则可以删掉，代码与视觉都更干净。

### 验证记录

- `npm run format && npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **249 项**单元测试全绿；覆盖率语句 94.71%、分支 90.81%、函数 97.09%、行 97.26%。
- `npm run build && npm run size`：`play.html` 272.1 KB（gzip 73.8 KB）；`dist/sw.js` 8 项预缓存（hash `c8c13ea070`）；体积预算 3/3 通过——JS 168.9 / 51.9 KB（96% / 87%）、CSS 48.4 / 9.3 KB（86% / 78%）、单文件 272.1 / 73.8 KB（97% / 92%），累计 gzip 135.1 KB。
- `npm run test:e2e`：**30 项**全部通过（56.1s），含试炼与对比度用例的 8 张卡片断言与新「棱镜回廊」卡片核对。
- 浏览器实测（生产预览，脚本 `.scratch/verify-e10.ts`，控制台零报错）：1280×800 中文标题页 8 张试炼卡片排成 4 × 2 两整行、说明为「8 张手作小地图 · 无强化模块 · 记录最少步数与最少翻转」，末张「TRIAL 08 棱镜回廊 / 三道镜像回廊层层换向，借镜光在交替闸门间保持形态，一次走通整条画廊。/ 尚未通过 · 暂无记录 / 开始试炼」；点击进入「试炼 08 · 棱镜回廊」（紫晶 VIOLET），按真实键盘输入 25 步通关：清层「试炼完成 · 步数 25 · 原地翻转 1」、结算「TRIAL 08 · 棱镜回廊 / 试炼通过 / 试炼 08 完成 · 本次 25 步 · 1 次翻转 · 最少步数 25 · 最少翻转 1」、245 分与「一尘不染」新成就；返回标题卡片显示「最少步数 25 · 最少翻转 1 / 再次挑战」；切换英文说明为 `8 handcrafted maps · no modules · tracks best steps and flips`、卡片 `Best 25 steps · 1 flip / Try again`。390×844 中英文 8 张卡片 2 列排布、横向溢出 0。截图见 `.scratch/e10-title-desktop-zh.png`、`.scratch/e10-card-desktop-zh.png`、`.scratch/e10-card-desktop-en.png`、`.scratch/e10-card-mobile-zh.png`、`.scratch/e10-card-mobile-en.png`、`.scratch/e10-clear-desktop-zh.png`、`.scratch/e10-result-desktop-zh.png`；标题页完整截图含 8 张卡片，但既有 `docs/screenshots/` 取景为 1280×800 首屏（不含试炼区），本次未刷新截图。

### 下一步

- v0.10.0 已积累 D12、E9、A13、E10；可继续挑选新迭代，或在收集 1–2 项后按 `docs/GIT_FLOW.md` 从 `release/v0.10.0` 发版；D6（TypeScript 7）仍被 `typescript-eslint` 阻塞。

## 2027-01-01 · A13 新模块「余能回收」— 清层时把未使用的翻转换成分数

### 做了什么

- **模块与数值（`src/core/types.ts` / `balance.ts` / `modules.ts`）**：`ModuleId` 新增 `'salvage'`，`MODULE_IDS` 末尾加入 `'salvage'`，`MODULES.salvage` 定义「余能回收 / Salvage Cell」、字形 `◇`、中英文描述「清层时每点未使用的翻转 +30 分 / +30 points per unused flip when a sector is cleared」；`BALANCE.modules.salvageFlipBonus = 30`；新增纯函数 `salvageBonusFor(modules, unusedFlips) = max(0, unusedFlips) × 数量 × salvageFlipBonus` 与 `floorClearBonusFor(modules, floorNumber, unusedFlips) = 100 × floorNumber + salvageBonusFor(...)`，同类模块可叠加。
- **规则（`src/core/rules.ts`）**：清层分支改用 `floorClearBonusFor(next.modules, next.floorNumber, player.flips)` 作为 `bonus`，`next.score += bonus` 且 `floorClear` 事件的 `bonus` 为该合计——清层浮层 `#clear-bonus` 显示的就是真实入账分数（例如第 2 扇区、余能回收 1 枚、剩 2 次翻转时为 `+260` = 200 + 60）。求解器 / 生成器仍按基础数值校验可解性，`RunState` 结构不变。
- **界面（`src/ui/app.ts` / `index.html` / `src/content/strings.ts`）**：`refreshGameView` 与 `resumeRun` 的清层浮层分数从 `floorClearPerFloor × 层号` 改为 `floorClearBonusFor(state.modules, state.floorNumber, state.floor.player.flips)`，实时清层（`floorClear` 事件 `bonus`）、续玩恢复清层快照、切换语言 / 刷新三处显示一致；帮助页「强化模块」列表新增第 7 项（`◇` 余能回收 + 说明），`strings.ts` 新增 `help.modules.salvage.title / desc` 中英文，`index.html` 静态回退文本同步。
- **测试**：`tests/modules.test.ts` 模块名册加「余能回收」、`salvageBonusFor`（无模块 / 0 翻转 / 负翻转钳制为 0）与 `floorClearBonusFor` 断言、叠加与中英文格式断言；`tests/rules.test.ts` 新增「converts unused flips into bonus points on floor clear with salvage cell」（无模块基线、余能 1 枚 0 翻转 +90 且 `floorClear` 事件 `bonus` 为 100+90、用掉 1 次翻转 +60、叠加 2 枚 +180）；`tests/replay.test.ts` 的 `ALL_MODULES` 补入 `'salvage'`；`e2e/game.desktop.spec.ts` 帮助页用例断言 `.glyph-module` 为 7 并核对余能回收标题 / 说明（E2E 30 项）。单元测试 247 → **248 项**。
- **文档**：`README.md` 模块表与计分表；`docs/ARCHITECTURE.md`（`ModuleId`、模块效果段、模块测试与规则测试说明、单元 / 覆盖率与 E2E 描述）；`CHANGELOG.md` `[Unreleased]`；`docs/ROADMAP.md`（A13 勾选、推荐顺序更新）；`CLAUDE.md`。

### 为什么这样做

- 路线图推荐为 v0.10.0 挑选一个新的玩法 / 体验迭代（D12、E9 已完成）。现有模块里「脉冲电容（每层 +1 翻转）」「超频线圈（充能电容 +1 翻转）」都在增加翻转供给，但没有任何模块让「省着不用的翻转」本身有价值——玩家清层时剩余翻转直接作废。余能回收把翻转从「只用于过闸门 / 绕路」变成可兑现的分数资源，与脉冲电容、超频线圈形成「多拿翻转换更大余能」的组合，但与只走最短路线、不用翻转的清层方式也有取舍：清层前原地翻转一次就少 30 分。
- 不改 `RunState` 与求解器：清层加分只在出口结算时计算，续玩快照、回放与分享全部自动兼容。清层浮层的 `bonus` 采用合计值，避免界面显示的基础分与实际入账不一致（最初实现只显示基础分，浏览器实测发现 `+200` 与得分 625 对不上后改为合计）。

### 验证记录

- `npm run format && npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **248 项**单元测试全绿；覆盖率语句 94.71%、分支 90.81%、函数 97.09%、行 97.26%。
- `npm run build && npm run size`：`play.html` 271.8 KB（gzip 73.7 KB）；`dist/sw.js` 8 项预缓存（hash `432707ab28`）；体积预算 3/3 通过——JS 168.4 / 51.8 KB（96% / 86%）、CSS 48.5 / 9.4 KB（87% / 78%）、单文件 271.8 / 73.7 KB（97% / 92%），累计 gzip 134.8 KB。
- `npm run test:e2e`：**30 项**全部通过（1.1m）。
- 浏览器实测（生产预览，脚本 `.scratch/verify-a13.ts` 与 `.scratch/shot-a13-modules.ts`，控制台零报错）：1280×800 与 390×844 中英文帮助页「强化模块」7 项完整显示（末项 `◇ 余能回收 清层时每点未使用的翻转 +30 分 / Salvage Cell +30 points per unused flip when a sector is cleared`），横向溢出 0；自由回路种子 1 第 1 扇区三选一为 `salvage / pulse / greedy`，按 `1` 选到余能回收后 HUD 模块行显示「余能回收」、第 2 扇区开局翻转 3；清第 2 扇区时剩余 2 次翻转，得分 225 → 625（清层奖励 200 + 余能 2 × 30 = 60，另含第 2 扇区途中拾取与击破得分），清层浮层显示 `+260`，切换英文后仍为 `+260` 且提示文本本地化。截图见 `.scratch/a13-help-modules-desktop-zh.png`、`.scratch/a13-help-modules-mobile-zh.png`、`.scratch/a13-clear-desktop-zh.png`（帮助页模块区不在既有 `docs/screenshots/` 取景内，未刷新截图）。

### 下一步

- v0.10.0 已积累 D12、E9、A13；可继续为 v0.10.0 挑选新迭代，或在收集 1–2 项后按 `docs/GIT_FLOW.md` 从 `release/v0.10.0` 发版；D6（TypeScript 7）仍被 `typescript-eslint` 阻塞。

## 2026-12-31 · E9 自由模式种子链接闭环 — 结算页复制种子链接与返回标题保留 `?seed=` 种子

### 做了什么

- **结算页复制种子链接（`index.html` / `src/styles.css` / `src/ui/app.ts`）**：`#result-card` 的种子行包进 `.result-seed-row`（flex，两端对齐、可换行，`gap: 4px 10px`），种子文本右侧新增幽灵按钮 `#btn-result-seed-link`（复用 `.seed-link-btn` 样式与 `title.free.shareSeed` 文案「复制种子链接 / Copy seed link」，`data-i18n` 同步静态回退文本，默认 `hidden`）。`showResult()` 中 `resultSeedLink.hidden = state.mode !== 'free'`、`resultSeedLink.textContent = t(lang, 'title.free.shareSeed')`，因此仅自由模式结算显示（每日 / 试炼隐藏），在结算页切换语言或退出回放时重新渲染就地更新文案。
- **复制逻辑复用（`src/ui/app.ts`）**：新增 `App.copySeedLink(code)`，以 `buildSeedLink(window.location.href, code)` 生成保留其他 query 参数、清除 hash 的链接交给 `copyText` 并提示 `toast.seedLinkCopied` / `toast.copyFailed`；标题页 `handleSeedLink()` 与新增的 `handleResultSeedLink()` 共用它（后者仅接受 `state.mode === 'free'`，使用 `seedToCode(state.seed)`）。
- **返回标题保留 URL 种子（`src/ui/app.ts`）**：`App` 新增 `sharedSeed: string | null`，`applySharedSeed()` 解析 `?seed=` 成功时记录规范 7 位种子码（仍填入 `#seed-input` 并提示 `toast.seedLoaded`）；`showTitle()` 在 `!options.preserveSeed` 时把 `#seed-input` 重置为 `this.sharedSeed ?? ''`，因此通过 `?seed=` 链接进入的玩家打完 / 退出后返回标题仍预填同一颗种子，可立即再开或继续分享；没有 `?seed=` 时保持原有的清空行为（从标题页帮助返回仍走 `preserveSeed: true` 保留手动输入）。
- **测试（`e2e/game.desktop.spec.ts`）**：新增「copies a seed link from the free-run result and keeps the shared seed on return」——打开 `/?seed=000003f` → 开始自由回路 → 用规划器走到完整度归零进入自由模式结算，核对 `FREE RUN · 000003F` 与 `种子 · 000003F`、`#btn-result-seed-link` 可见且文案为「复制种子链接」、点击后 toast「种子链接已复制」且剪贴板含 `?seed=000003F`、切换语言按钮变为 `Copy seed link` 再切回中文、点击「返回标题」后 `#seed-input` 保留 `000003F`；每日通关结算与试炼结算用例补充 `#btn-result-seed-link` 隐藏断言，自由模式失败结算用例补充按钮可见断言（E2E 29 → **30 项**）。
- **文档**：同步 `CHANGELOG.md`、`docs/ROADMAP.md`（E9 标为完成并更新推荐顺序）、`docs/ARCHITECTURE.md`（种子链接 / 结算 / 帮助段落与 E2E 用例说明）、`README.md`（自由回路种子链接说明与 E2E 数量）、`CLAUDE.md`。

### 为什么这样做

- E9 是路线图推荐顺序第一项：此前只能在标题页复制种子链接，自由模式结算页只展示 7 位种子码，玩家想把自己刚打完的这一局分享出去必须返回标题重新输入种子；而通过好友的 `?seed=` 链接进入后打完 / 退出，`showTitle()` 会清空输入框，想再开同一局又得重新打开或粘贴链接，种子链接的传播闭环断在两头。
- 结算按钮放在种子行右侧而不是塞进已有 4 个按钮的 `.result-actions`（390px 下按钮已逐个全宽堆叠），复用标题页同一文案键与 `.seed-link-btn` 样式，不新增文案键；`copySeedLink` 合并两处复制逻辑避免重复。返回标题只在「页面本就带 `?seed=`」时预填，不改变无链接进入时的重置语义，也不引入新的持久化字段。

### 验证记录

- `npm run format && npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **247 项**单元测试全绿；覆盖率语句 94.71%、分支 90.81%、函数 97.06%、行 97.26%（无 core 逻辑改动，未新增单测）。
- `npm run build && npm run size`：`play.html` 270.9 KB（gzip 73.4 KB）；`dist/sw.js` 8 项预缓存（hash `8b7f518a6a`）；体积预算 3/3 通过——JS 167.9 / 51.6 KB（95% / 86%）、CSS 48.5 / 9.4 KB（87% / 78%）、单文件 270.9 / 73.4 KB（97% / 92%），累计 gzip 134.3 KB。
- `npm run test:e2e`：**30 项**全部通过（1.6m），含新增种子链接闭环用例与每日 / 试炼 / 自由结算按钮可见性断言。
- 浏览器实测（生产预览 4188，脚本 `.scratch/verify-e9.ts`，控制台零报错）：1280×800 中文 `/?seed=000003f` → 自由模式结算显示 `种子 · 000003F` 与行内右侧「复制种子链接」（按钮右缘 968 ≤ 卡片右缘 1010，且在模块行上方不重叠）；点击后 toast「种子链接已复制」、剪贴板 `http://127.0.0.1:4188/?seed=000003F`；切英文按钮变 `Copy seed link`、种子行 `Seed · 000003F`、横向溢出 0，切回中文恢复；返回标题 `#seed-input` 为 `000003F`、溢出 0。390×844 中英文按钮与种子行同行显示（按钮 84×32、右缘 348 ≤ 卡片右缘 374）、不压模块行、横向溢出 0，返回标题输入框保留 `000003F`。截图见 `.scratch/e9-result-desktop-zh.png`、`e9-result-desktop-en.png`、`e9-result-mobile-zh.png`、`e9-result-mobile-en.png`（结算页按钮不在既有 `docs/screenshots/` 取景内，未刷新截图）。

### 下一步

- v0.10.0 已积累 D12、E9；D6（升级 TypeScript 7）仍待 `typescript-eslint` 解除阻塞，可继续为 v0.10.0 挑选新的玩法 / 体验迭代（例如新的模块、图块或可访问性打磨），或在合适时机按 Git Flow 发布 v0.10.0。

## 2026-12-31 · D12 测试夹具与覆盖补强 — 真实每日夹具、相位镜不变量与试炼大师集成测试

### 做了什么

- **真实每日夹具（`tests/rating.test.ts` / `tests/share.test.ts`）**：每日夹具从教学层之前的 14 校验位 / 33 数据核更新为真实每日配置 15 校验位 / 29 数据核（第 1–6 层逐层 2/2、2/1、2/5、3/6、3/7、3/8），步数预算改为 `parStepsFor(6, 15) === 165`；`tests/rating.test.ts` 新增「matches the real daily shard and mote totals」，对 `2026-12-19` / `2026-12-31` / `2027-01-01` 三个日期经 `seedForDay` + `resolveFloor` 求和并核对 15 / 29 与 165；S/A 边界改为 18 枚数据核与 165 步保持 S、17 枚与 166 步降为 A，拆解文本同步为 `≤165 步 / steps`；`tests/share.test.ts` 的每日 `floorLog` 逐层合计与总数字段一致，断言「校验位 15/15」「数据核 15/29」「每层评价 S · A · B · A · S · S」。
- **生成器相位镜不变量与 11–12 层（`tests/generator.test.ts`）**：结构约束测试从 5 种子 × 8 层扩展到 12 层，新增相位镜位置不变量——每面镜子距起点 BFS 步数 ≥ 2、与起点 / 出口曼哈顿距离 ≥ 2、彼此间隔 ≥ 3、无 `parity`；深层分裂体 / 相位镜 / 传送门 / 压力板数量与可解性测试从 7–10 层扩展到 7–12 层；参数测试断言 11–12 层为 13×13、2 组压力板 / 传送门 / 相位镜 / 哨兵 / 分裂体、6 个故障体与 3 枚校验位。
- **试炼大师集成测试（`tests/trials.test.ts`）**：新增「unlocks trial-master after clearing all seven trials under real rules」——7 张试炼逐张经 `planFloorClear` + 真实规则 `applyAction` 通关并 `advanceFloor` 结算，依次 `applyRunResult`；前 6 张不解锁，第 7 张后 `progress.trials` 覆盖全部试炼并解锁 `trial-master`。
- **文档同步**：`docs/ARCHITECTURE.md` 与 `README.md` 更新分裂体分裂格排除 `portal` 与 `shutter`（开启 / 关闭联动闸门均不可落子，与 `canHostSplitChild` 一致）以及哨兵视线被关闭的联动闸门阻挡、开启的联动闸门不阻挡；`docs/ARCHITECTURE.md` 测试策略、`CHANGELOG.md`、`docs/ROADMAP.md`（D12 完成、新建 v0.10.0 段、推荐顺序更新）、`CLAUDE.md` 同步。

### 为什么这样做

- 教学层加入后每日实际为 15 校验位 / 29 数据核，旧的 14 / 33 夹具让评级与分享测试基于不存在的每日配置，边界值（60% 数据核、步数 par）失真；改用真实总数并直接核对 `resolveFloor` 结果，能在生成参数变化时第一时间暴露漂移。
- 生成器已支持 13×13 深层（11–12 层），但测试只验证到 10 层且没有断言相位镜的最小间距，补上位置不变量与深层覆盖后，后续调整放置逻辑不会悄悄破坏可达性或间距约定。`trial-master` 此前只用伪造记录验证判定，这次用真实规则完整通关 7 张试炼，覆盖规划、结算与成就写入的整条链路。

### 验证记录

- `npm run format && npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **247 项**单元测试全绿；覆盖率语句 94.71%、分支 90.81%、函数 97.06%、行 97.26%。
- `npm run build && npm run size`：无运行时代码改动，`play.html` 270.0 KB（gzip 73.2 KB）、`dist/sw.js` hash `24860400cf` 均与 v0.9.0 一致；体积预算 3/3 通过（JS 167.5 / 51.5 KB、CSS 48.4 / 9.3 KB、单文件 270.0 / 73.2 KB）。
- 本次仅改测试与文档，未改界面 / 输入 / 运行时，未重跑 E2E、未刷新截图。

### 下一步

- 继续 E9（自由模式种子链接闭环）或为 v0.10.0 挑选新的玩法 / 体验迭代；D6 仍待 `typescript-eslint` 解除阻塞。

## 2026-12-30 · 发布 v0.9.0 — 相位镜、第七张试炼与体验打磨

### 做了什么

- **版本与发布分支**：从 `develop`（C12 合并提交 `7baa872`）切 `release/v0.9.0`，`npm version 0.9.0 --no-git-tag-version` 升级 `package.json` / `package-lock.json`；`CHANGELOG.md` 将 `[Unreleased]` 内容归入 `## [0.9.0] - 2026-12-30`（新增：E8 第七张试炼「镜面回廊」、E7 标题页主行动与静态预览回退；修复：C12 清层 / 模块弹层焦点陷阱、C11 英文单复数与帮助页 CTA、A12 提示与模块效果同步、D11 续玩快照校验补强、C10 提示持续与回放滑块快捷键、E7 静态预览回退、A11 相位镜）；同步 `index.html` 页脚 `v0.9.0 · MIT License`、`docs/ARCHITECTURE.md` 适用版本、`CLAUDE.md` 版本行与 `docs/ROADMAP.md` 的 v0.9.0 标题与汇总行，推荐顺序改为继续为 v0.10.0 收集 D12 / E9 / D6；重新生成根目录 `play.html`（内嵌 v0.9.0 页脚）与 `dist/sw.js`。
- **本版涵盖迭代**：A11 相位镜新图块、E7 标题页主行动 CTA 与静态预览回退、E8 第七张试炼「镜面回廊」（4 列 / 3 列 / 2 列网格与通栏）、C10 提示持续显示与回放滑块快捷键、D11 续玩快照校验与求解器上限、A12 提示计入超频线圈 / 缓冲核心、C11 英文单复数与帮助页 CTA、C12 清层 / 模块弹层焦点陷阱与体积预算上调。
- **文档**：`CHANGELOG.md`、`docs/ROADMAP.md`、`docs/DEVLOG.md`、`docs/ARCHITECTURE.md`、`CLAUDE.md`、`index.html`、`package.json`、`package-lock.json`、`play.html`。

### 为什么这样做

- 自 v0.8.0 以来已积累 8 个已完成迭代（含 1 个新图块、1 张新试炼、多项可访问性与校验加固），按 Git Flow 从 `release/v0.9.0` → `main` 发稳定版并打 `v0.9.0` 标签，触发 Release 附件与 GitHub Pages 部署；`develop` 保持集成分支不直接推送。

### 验证记录

- `npm run format && npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **245 项**单元测试全绿；覆盖率语句 94.66%、分支 90.74%、函数 97.06%、行 97.26%。
- `npm run build && npm run size`：`play.html` 270.0 KB（gzip 73.2 KB）；`dist/sw.js` 8 项预缓存（hash `24860400cf`）；体积预算 3/3 通过——JS 167.5 / 51.5 KB（95% / 86%）、CSS 48.4 / 9.3 KB（86% / 78%）、单文件 270.0 / 73.2 KB（96% / 92%），累计 gzip 134.0 KB。
- `npm run test:e2e`：**29 项**全部通过（1.1m）。
- 核对 `play.html` 内嵌页脚为 `v0.9.0 · MIT License`；合并后在 `main` 打 `v0.9.0` 标签并核对 Release 附件与线上 Pages 页脚 / manifest / `sw.js`。

### 下一步

- 从 `main` 回合并到 `develop` 并同步；下一轮候选：D12 测试夹具与覆盖补强、E9 自由模式种子链接闭环、D6 升级 TypeScript（待 typescript-eslint 解除阻塞）。

## 2026-12-30 · C12 清层 / 模块弹层焦点陷阱 — Tab 循环、Esc 说明与预算上调

### 做了什么

- **焦点陷阱（`src/ui/app.ts`）**：新增 `handleOverlayTab(event)` 并在 `bindEvents()` 注册 document `keydown`。当 `screen === 'game'`、`#clear-overlay` 可见且没有顶层 `<dialog>` 打开时，对 `Tab` / `Shift+Tab` 调用 `preventDefault()`，在当前可见弹层（`#clear-panel` 或 `#module-panel`）内查询可聚焦控件：清层面板只有 `#btn-next-floor`，Tab / Shift+Tab 都保持焦点；模块面板的 3 个 `.module-option` 按 0→1→2→0 循环、Shift+Tab 反向；焦点丢失在弹层外时 Tab 拉回首个（Shift+Tab 拉回末个）。原生确认弹窗 / 设置弹窗打开时不拦截。
- **Esc 行为说明（`src/content/strings.ts` / `index.html`）**：`game.clear.keyResult`、`game.clear.keyModule`、`game.module.keyhint` 中英文补充「Tab 循环焦点 · Esc 退出本局 / Tab cycles focus · Esc exits the run」，并同步 `index.html` 静态回退文本；Esc 仍按既有逻辑打开退出确认，弹层保持在下方。
- **体积预算显式上调（`scripts/size-budget.json`）**：C12 后 JS 达 167.5 KB（原预算 168 KB 的 100%），显式上调至 JS 176/60 KB、单文件 280/80 KB（CSS 56/12 KB 不变），并在 CHANGELOG / README / ARCHITECTURE 记录原因。
- **测试（`e2e/game.desktop.spec.ts`）**：新增「traps Tab focus inside the clear and module dialogs」——通关每日第 1 扇区后验证清层面板提示含 Tab / Esc、Tab 与 Shift+Tab 保持焦点、主动 blur 后 Tab 回到 `#btn-next-floor`；Enter 进入模块弹层后验证提示含 Tab / Esc、Tab 0→1→2→0 与 Shift+Tab 反向、Esc 打开 `#confirm-dialog` 且取消后仍留在模块弹层、再次 Tab 聚焦仍为 `.module-option`。E2E 28 → 29 项。
- **文档**：同步 `CHANGELOG.md`、`docs/ROADMAP.md`（C12 完成，推荐顺序更新）、`docs/ARCHITECTURE.md`、`README.md`、`CLAUDE.md`。

### 为什么这样做

- `.clear-card` / `.module-panel` 声明了 `role="dialog" aria-modal="true"`，但覆盖层只覆盖棋盘，键盘 Tab 原本可以跑到仍可点击的顶栏 / 辅助面板，与模态语义不一致；C12 用最小改动在 document 层捕获 Tab，让焦点留在当前弹层内，同时保留 pointer 交互与既有 Enter / Space / 数字键 / 方向键操作。
- Esc 在弹层中不直接关闭（清层 / 模块选择是必经过渡），仍打开退出确认并保持弹层；在弹层 keyhint 中写明 Tab 与 Esc 行为，避免玩家误以为 Esc 会取消已清层结果。C12 添加的焦点逻辑与说明让 JS 触达旧预算上限，因此显式上调预算并在文档记录，避免后续迭代无预警超限。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **245 项**单元测试全绿；覆盖率语句 94.66%、分支 90.74%、函数 97.06%、行 97.26%。
- `npm run build && npm run size`：`play.html` 270.0 KB（gzip 73.2 KB）；`dist/sw.js` 8 项预缓存（hash `28ed9cdfbf`）；体积预算 3/3 通过——JS 167.5 / 51.5 KB（95% / 86%）、CSS 48.4 / 9.3 KB（86% / 78%）、单文件 270.0 / 73.2 KB（96% / 92%），累计 gzip 134.0 KB。
- `npm run test:e2e`：**29 项**全部通过（1.1m）。
- 浏览器实测（生产预览 4173，Playwright 脚本断言全部通过、控制台零报错）：1280×800 与 390×844 中英文清层 / 模块弹层的 Tab / Esc 提示均完整位于弹层内（手机端英文换行为 2 行）、模块三选一连续 3 次 Tab 回到首个选项，页面横向溢出差值 0。未刷新截图（属于焦点 / 提示文案变化，既有截图不展示弹层；可后续发布时统一刷新）。

### 下一步

- v0.9.0 已积累 A11、E7、E8、C10、D11、A12、C11、C12；推荐继续 D12（测试夹具与覆盖补强）或 E9（自由模式种子链接闭环），随后发布 v0.9.0。

## 2026-12-30 · C11 英文单复数与帮助页 CTA 文案同步

### 做了什么

- **文案层（`src/content/strings.ts`）**：新增 `plural(lang, count, oneKey, manyKey)`（`count === 1` 取单数键，其余取复数键；中文单位不变）与单位键 `unit.day / unit.dayOne / unit.step / unit.stepOne / unit.flip / unit.flipOne / unit.sector / unit.sectorOne`，移除仅作静态回退的 `title.daily.daysUnit`。英文模板改用占位符：`title.calendar.days`（`{count} {dayUnit} completed`）、`result.sub.dailyWin`（`streak {streak} {dayUnit}`）、`title.trials.best`（`Best {steps} {stepsUnit} · {flips} {flipsUnit}`）、`result.sub.trialWinBest / trialWin / trialLoss`、`result.sub.dailyLoss`（`{cleared} {sectorUnit} cleared`）与 `share.trialStatus`；中文模板保持原样（`t()` 只替换模板里出现的占位符）。
- **应用层（`src/ui/app.ts` / `src/ui/share.ts` / `index.html`）**：`renderTitle()` 按 `plural(lang, streak, 'unit.dayOne', 'unit.day')` 更新 `#hero-streak-unit` / `#daily-streak-unit`（0 / 2 → `days`，1 → `day`；中文恒为「天」）；`renderDailyCalendar`、`renderTrials`、`showResult` 与 `buildShareText` 传入对应单位。帮助页 `#help-start-btn` 内的静态 `data-i18n` 文案改为 `<span id="help-start-label">`，新增 `App.renderHelpCta()` 按 `progress.lastDailyDay === localDayKey()` 与当前语言设置 `title.daily.start / again`，在 `applyLanguage()` 与 `renderTitle()` 中调用，因此今日已通关时帮助页 CTA 与标题页 `#btn-daily-label` / `#btn-hero-daily-label` 一致显示「再次挑战今日回路 / Replay today's run」，在帮助页内切换语言也即时更新。
- **测试**：`tests/strings.test.ts` 新增「uses singular English units for a count of one」（`plural` 单复数选择、日历摘要 `1 day completed`、每日结算 `streak 1 day`、试炼最佳 `Best 1 step · 0 flips` / `Best 9 steps · 1 flip`、试炼结算副标题与失败 `1 sector cleared`，并保留中文断言）；`tests/share.test.ts` 英文试炼分享断言改为 `Trial cleared · 9 steps · 0 flips` 并新增 1 次翻转单数 `1 flip` 用例；`e2e/game.desktop.spec.ts` 新增「uses singular English counts and mirrors the daily CTA inside help」（预置今日已通关、`dailyStreak = 1`、试炼记录 `gates { 1, 0 }` / `hazards { 9, 1 }` 的存档，核对标题页单数文案、日历摘要、试炼最佳、帮助页 CTA 及切换语言同步），英文试炼结算 / 复制战绩用例强化为完整副标题 `Trial 01 cleared · 9 steps · 1 flip · best 9 steps · 1 flip` 与 `Trial cleared · 9 steps · 1 flip`；中文标题页与英文默认用例补 `#hero-streak-unit` 断言（单元测试 244 → 245 项、E2E 27 → 28 项）。
- **文档**：同步 `CHANGELOG.md`、`docs/ROADMAP.md`（C11 标为完成，更正推荐顺序中把 C12 误标为 E9 的条目）、`README.md`、`docs/ARCHITECTURE.md`、`CLAUDE.md`。

### 为什么这样做

- C11 是路线图推荐顺序第一项：英文界面在数量为 1 时仍输出复数（`Streak 1 days`、`1 days completed`、`Best 1 steps`、`1 flips`、`1 sectors cleared`），对英文玩家是明显的文案缺陷；帮助页 `#help-start-btn` 写死「开始今日回路 / Start today's run」，今日已通关时与标题页「再次挑战今日回路 / Replay today's run」不一致。
- 采用「单位键 + `plural()` + 模板占位符」而不是整句复制两份，改动集中在字典与几处调用，中文模板零改动；没有引入 `Intl.PluralRules`（zh / en 只有 `count === 1` 一档，纯函数更小且确定性更好，也避免体积继续膨胀——JS 已到预算 99%）。
- 帮助页 CTA 由 `renderHelpCta()` 统一设置，在 `applyLanguage()` 与 `renderTitle()` 都调用，保证在帮助页内切换语言、完成每日回路返回标题后立即同步，不再依赖静态 `data-i18n`。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **245 项**单元测试全绿；覆盖率语句 94.66%、分支 90.74%、函数 97.06%、行 97.26%。
- `npm run build && npm run size`：`play.html` 269.0 KB（gzip 72.9 KB）；`dist/sw.js` 8 项预缓存（hash `d495c906af`）；体积预算 3/3 通过——JS 166.5 / 51.2 KB（99% / 91%）、CSS 48.4 / 9.3 KB（86% / 78%）、单文件 269.0 / 72.9 KB（99% / 93%），累计 gzip 133.5 KB。
- `npm run test:e2e`：**28 项**全部通过（1.3m）。
- 浏览器实测（生产预览 4173，脚本 `.scratch/verify-c11.ts`，控制台零报错）：1280×800 英文预置存档（今日已通关、连续 1 天、试炼 `gates 1/0` 与 `hazards 9/1`）标题页显示 `Streak 1 day · Today's best 1,200`、`1 day completed`、`Replay today's run`（主 CTA 与 `#btn-daily-label` 一致）、`Best 1 step · 0 flips`、`Best 9 steps · 1 flip`；打开帮助页 CTA 为 `Replay today's run`，切换语言后变为「再次挑战今日回路」，返回标题后中文显示「连续完成 1 天」「最少步数 1 · 最少翻转 0」。1280×800 中文新存档显示「连续完成 0 天」与帮助页「开始今日回路」。390×844 英文预置存档显示 `Streak 1 day`、`1 day completed`、`Best 1 step · 0 flips`，帮助页 CTA 为 `Replay today's run`；标题页与帮助页横向溢出均为 0。截图见 `.scratch/c11-title-desktop-en.png` / `c11-help-desktop-en.png` / `c11-title-mobile-en.png` / `c11-help-mobile-en.png`（单复数与局部 CTA 文案不在既有 `docs/screenshots/` 取景内，未刷新截图）。

### 下一步

- v0.9.0 已积累 A11、E7、E8、C10、D11、A12、C11；按修正后的推荐顺序继续 C12（清层 / 模块弹层焦点陷阱与 `aria-modal` 一致性）或 D12（测试夹具与覆盖补强），随后发布 v0.9.0。
- 注意体积预算中 JS 原始体积已达 99%（166.5 / 168 KB），后续新增内容前需评估是否收紧文案键或显式上调预算。

## 2026-12-29 · A12 提示与模块效果同步 — 超频线圈充能与缓冲核心吸收

### 做了什么

- **求解器（`src/core/solver.ts` / `balance.ts`）**：`solveFloor` 新增可选第 4 参数 `SolveOptions.bonusFlipsPerCharge`（默认 0）。当该值 > 0 时：
  - 收集未消耗电容格（`spent !== true`），用独立位掩码跟踪一次性充能（新增 `BALANCE.solver.maxCapacitors = 8` 上限，超限返回无解）；`flipStates` 上限扩展为 `startFlips + bonusFlips * 未消耗电容数`。
  - 移动落点或原地翻转落在同号未充能电容时，设置电容位并给剩余翻转加上 `bonusFlipsPerCharge`；已充能 / 已标记的电容不会重复触发。
  - 未传选项时 `capStates = 1`、`maxFlips = startFlips`，状态编码与原有行为保持一致，生成器 / 平衡报告的求解预算完全不变。
- **提示（`src/core/hint.ts`）**：新增 `staticBudget(state)`（`integrity - 1 + max(0, buffer 模块数量 - bufferUsed)`）与 `solveForState(state)`（把 `overclockFlipsFor(modules)` 传给求解器）；首选求解与备选后继求解都使用模块感知的预算 / 求解器。
- **测试**：`tests/hint.test.ts` 新增「counts Overclock Coil flips earned by charging capacitors」（`#S..d1aE#`、0 翻转：无模块返回无提示；超频线圈提示向右并逐步跟随 7 步清层）与「counts remaining Buffer Core absorbs as survivable static damage」（1 完整度 + 1 缓冲核心提示向右并 5 步清层、完整度保持 1/4；叠加缓冲剩余 1 次可提示、2 次用尽后无提示）；`tests/solver.test.ts` 新增超频线圈求解与真实规则回放用例。单元测试 241 → 244 项。
- **文档**：同步 `CHANGELOG.md`、`docs/ROADMAP.md`（A12 完成，推荐顺序更新）、`docs/ARCHITECTURE.md`、`README.md`、`CLAUDE.md`。

### 为什么这样做

- A12 是 D11 之后推荐顺序第一项（提示相关）：提示此前只用「`integrity - 1` + 当前 `flips`」做静态求解，拥有超频线圈时看不到「先踩电容补翻转再过闸门」的路线，拥有缓冲核心时会把可用一次吸收扛下的干扰区当成致命；玩家有模块反而得到「没有找到安全的下一步」。
- 求解器只在显式传入 `bonusFlipsPerCharge` 时增加电容位掩码维度，生成器与平衡报告保持零开销与原预算；提示层用「预算 + 剩余吸收」等价换算缓冲核心（每次吸收正好抵消 1 点静态伤害，结果精确），并继续用 A10 的真实规则预演与两步前瞻保证不会推荐致死首步。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **244 项**单元测试全绿；覆盖率语句 94.65%、分支 90.73%、函数 97.05%、行 97.26%。
- `npm run build && npm run size`：`play.html` 267.6 KB（gzip 72.6 KB）；`dist/sw.js` 8 项预缓存（hash `e61e808ab4`）；体积预算 3/3 通过——JS 165.3 / 50.9 KB（98% / 91%）、CSS 48.4 / 9.3 KB（86% / 78%）、单文件 267.6 / 72.6 KB（98% / 93%），累计 gzip 132.8 KB。
- `npm run test:e2e`：**27 项**全部通过（1.1m）。
- 浏览器实测（生产预览 4173，Playwright 脚本断言全部通过、控制台零报错）：预置超频快照（0 翻转）点击提示显示「提示：向右移动」；向右 3 步充能电容后翻转 0→1、提示隐藏；再次点击提示显示「提示：原地翻转」；Space 后连续向右 3 步进入清层（7 步、翻转 0）。预置缓冲快照（1/4 完整度）提示「提示：向右移动」，向右 5 步清层且完整度保持 1/4；移除缓冲模块的同图悬停提示显示「没有找到安全的下一步」（非 info）。无界面变化，未刷新截图。

### 下一步

- v0.9.0 已积累 A11、E7、E8、C10、D11、A12；按推荐顺序继续 C11（英文单复数与帮助页 CTA）或 E9（清层 / 模块弹层焦点陷阱），再发布 v0.9.0。

## 2026-12-29 · D11 续玩快照校验补强 — 每日目标、楼层记录与求解器边界

### 做了什么

- **续玩校验（`src/core/resume.ts`）**：
  - 每日模式固定 `targetFloors === BALANCE.dailyFloors`（6）；试炼校验 `seed === trialById(trialId).seed` 且 `floorNumber === 1`。
  - `floorLog.length` 必须等于 `phase === 'floorClear' ? floorNumber : floorNumber - 1`，且条目 `floor` 从 1 连续递增。
  - `bufferUsed` 不得超过 `buffer` 模块数量（旧布尔 `true` 在无缓冲模块时拒绝）；`exitOpen === false` 且至少 1 枚校验位全部收集时拒绝；`gate` / `static` / `capacitor` 必须携带 `parity`；不同压力板 `linkId` ≤ `BALANCE.solver.maxPlateLinks`（8）、校验位数量 ≤ `BALANCE.solver.maxShards`（16）。
  - 移除 `player.flips` 与 `maxIntegrity` 的 99 硬上限，改用安全非负整数边界，允许超频线圈 / 稳压器在自由模式深层合法叠加。
- **求解器边界（`src/core/balance.ts` / `solver.ts`）**：`BALANCE.solver` 新增 `maxShards: 16`、`maxPlateLinks: 8`、`maxStates: 4_000_000`；`solveFloor` 在 `1 << n` 位掩码前检查校验位 / 压力板数量，在 `Int32Array(totalStates)` 分配前检查状态数安全上限；超限返回 `{ solved: false, minHpLoss: null, path: [] }`，不会因 31+ 校验位抛错或 32 枚时位掩码回绕误判可解，也不会因超大 `flips` 分配巨大数组。
- **测试**：`tests/resume.test.ts` 新增「enforces daily target floors, trial seed/floor, floor log sequencing and exit invariants」「requires parity on parity tiles and caps shard / plate bitmasks」，修正原先重复 `floorLog` 的 floorClear 夹具与无缓冲模块的旧布尔快照用例；`tests/solver.test.ts` 新增「returns unsolved instead of overflowing bitmasks or allocating huge state spaces」。单元测试 238 → 241 项。
- **文档**：同步 `CHANGELOG.md`、`docs/ROADMAP.md`（D11 完成，推荐顺序更新）、`docs/ARCHITECTURE.md`、`README.md`、`CLAUDE.md`。

### 为什么这样做

- 路线图推荐顺序首项 D11 集中修补续玩快照的若干不一致：每日 `targetFloors: 3` 可让篡改快照在第 3 层判胜并与回放分歧；`floorLog` 长度 / 序号与当前层不一致会让清层面板与回放错位；锁定出口 + 全校验位已收集的快照会让求解器 / 提示承诺无法通过的路线；99 上限会拒绝合法的深层自由局；未限制的校验位 / 压力板数量会让求解器 32 位位掩码溢出或分配巨量状态数组。
- 校验只增加规则可达的不变量，并保留无校验位的测试夹具（0 枚校验位时 `exitOpen: false` 仍合法）与旧版缺失回放字段的兼容；求解器上限取远高于正常楼层（校验位 ≤3、压力板 ≤2）的 16 / 8，不影响生成器与日常游玩。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **241 项**单元测试全绿；覆盖率语句 94.63%、分支 90.65%、函数 97%、行 97.28%。
- `npm run build && npm run size`：`play.html` 266.9 KB（gzip 72.4 KB）；`dist/sw.js` 8 项预缓存（hash `0bf7cf992b`）；体积预算 3/3 通过——JS 164.5 / 50.8 KB（98% / 91%）、CSS 48.4 / 9.3 KB（86% / 78%）、单文件 266.9 / 72.4 KB（98% / 93%），累计 gzip 132.4 KB。
- `npm run test:e2e`：**27 项**全部通过（49.2s）。
- 浏览器实测（生产预览 4173，Playwright 脚本断言全部通过、控制台零报错、无横向溢出）：合法每日快照显示「每日回路 · 扇区 01 / 06 · 得分 0」并可进入；`targetFloors: 3`、锁定出口但全校验位已收集、`floorLog` 长度不符的三类快照均不显示继续卡片；`flips: 150` / `maxIntegrity: 120` 的合法深层自由快照显示「自由回路 · 扇区 01 · 得分 0」并可进入。无界面变化，未刷新截图。

### 下一步

- v0.9.0 已积累 A11、E7、E8、C10、D11；按路线图继续做 A12（提示与模块效果同步）或 C11（英文单复数 / 帮助页 CTA），随后发布 v0.9.0。

## 2026-12-29 · C10 交互细节修复 — 提示持续显示与回放滑块快捷键

### 做了什么

- **提示持续显示（`index.html` / `src/styles.css` / `src/ui/app.ts`）**：`#btn-hint` 的下一步提示此前复用棋盘信息条的 2 秒定时器，点击后 2 秒即消失，与 A9「行动后隐藏」的设计不符。现在 `App.showHint` 改为接收文案键 `StringKey`、`tone` 与 `sticky` 标记，并把当前提示存进 `hintBanner`：棋盘上的 `#board-hint` 仍按原样短暂闪现 2 秒（保留「点击即有棋盘反馈」与阻塞 / 出口警告行为），同时在侧栏「本局记录」按钮下方新增 `#hint-note`（`hidden` 默认隐藏，警示态用危险色左边框、信息态用蓝色左边框），持续显示「提示：向…移动 / 原地翻转 / 没有找到安全的下一步」直到下一次行动。`handleAction`、清层推进、进入结算 / 回放、返回标题与重开都经 `hideHint()` 同时清除信息条与侧栏提示；`clearTimers()` 也改走 `hideHint()`，不再只清定时器。
- **语言切换同步（`src/ui/app.ts`）**：`renderHint()` 按当前语言重新渲染 `hintBanner`；`refreshGameView()` 开头调用它，因此在游戏中切换语言、在帮助页里切换语言后返回、或经帮助页往返时，已淡出的棋盘信息条文本与侧栏持续提示都会即时换成新语言（警示与信息颜色样式同步保留）。
- **回放滑块不再吞掉快捷键（`src/ui/input.ts`）**：`isTypingTarget` 此前把所有 `INPUT` 都当成输入目标，焦点落在回放进度滑块 `#replay-scrub`（`type="range"`）后 `Space` / `Esc` / `H` / `R` / `Enter` 全部被提前放行给浏览器（页面滚动或无效），与帮助页「Space 播放 / 暂停、Esc 退出回放」的说明矛盾。现在只把文本类输入（`INPUT` 的非 checkbox / radio / range / button / submit / reset / color / file 类型、`TEXTAREA`、`SELECT`、`contenteditable`）视为输入目标；滑块聚焦时方向键 / `Home` / `End` 由回放处理器接管并 `preventDefault()`，`Space` 正常播放 / 暂停、`Esc` 正常退出回放，`#seed-input` 等文本输入框行为不变。
- **测试（`e2e/game.desktop.spec.ts`）**：扩展「suggests a safe next move from the hint button」——点击后断言 `#hint-note` 可见且 `is-info`；等待棋盘信息条淡出（`not.toHaveClass(/show/)`）后侧栏提示仍可见；连续切换语言断言 `#hint-note` 与 `#board-hint` 文本同步更新为中 / 英文；行动后两者隐藏；再次点击重新显示；无解残局用例补充 `#hint-note` 文本与警示样式断言。每日通关回放用例在拖动滑块到末帧后追加「滑块聚焦时 `Home` → 第 1 帧、`Space` 播放 / 再按暂停、`End` → 末帧、`Esc` 退出回放」断言。

### 为什么这样做

- 常规 UI 审计发现两个与文档承诺不一致的交互缺陷：提示按钮本应「行动后隐藏」，但复用的 2 秒定时器让玩家来不及看完就消失；回放滑块用键盘或鼠标拖动后，键盘焦点留在 range 输入上导致整组回放快捷键失效。两者都属于「界面看起来正常、实际操作与帮助页说明不符」的真实 bug，改动集中在 `app.ts` / `input.ts` / 少量标记与样式，不触碰 core 规则、求解器、生成器或存档格式，也不需要放宽体积预算。
- 让持续提示落在侧栏按钮下方而不是让棋盘信息条常驻，是为了避免 2 秒后的纸色信息条长期遮住棋盘底行格子（尤其 390px 窄屏下底行恰好可能有校验位 / 电容 / 出口）；棋盘上保留 2 秒闪现，侧栏提供可长期阅读的同一文案，并在切换语言时同步刷新。
- `e2e` 规划器与 `hintForState` 等 core 纯函数未变，238 项单元测试与覆盖率门槛保持原样；E2E 沿用现有 27 项用例扩充断言，不新增脆弱等待（仅一处 5 秒内等待 2 秒淡出）。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **238 项**单元测试全绿；覆盖率语句 94.6%、分支 90.51%、函数 97%、行 97.31%（门槛维持 90/85/90/90）。
- `npm run build && npm run size`：`play.html` 266.3 KB（gzip 72.2 KB）；`dist/sw.js` 8 项预缓存（hash `eb6863fd12`）；体积预算 3/3 通过——JS 163.9 / 50.6 KB（98% / 90%）、CSS 48.4 / 9.3 KB（86% / 78%）、单文件 266.3 / 72.2 KB（98% / 93%），累计 gzip 132.2 KB。
- `npm run test:e2e`：**27 项**全部通过（1.0m）。
- 浏览器实测（生产预览 4173，Playwright 脚本 `.scratch/verify-c10.ts`，控制台零报错、无横向溢出）：1280×800 中文点击 `#btn-hint` 后 `#board-hint` 显示「提示：向上移动」带 `is-info`，`#hint-note` 同步显示；2.35 秒后信息条 `.show` 已移除而侧栏提示仍可见；切换 `EN` 后两者均为 `Hint: move up`，切回中文恢复「提示：向上移动」；打开帮助并在帮助页切换语言后返回，侧栏提示为英文 `Hint: move up`；按 `ArrowUp` 后步数 1、提示隐藏；再次点击重新出现；系统高对比偏好（`contrast: more`）下侧栏提示为白字 / 深底 / 亮蓝左边框。回放实测：打完试炼 01 进入回放，聚焦 `#replay-scrub` 后 `Home` →「第 1 / 11 步」、`Space` →「暂停」、再 `Space` →「播放」、`End` →「第 11 / 11 步」、`Esc` 回到结算页。英文桌面（`Hint: move up` 淡出后仍可见）与 390×844 触屏中文（侧栏提示在卡片内 320px 宽、无横向溢出）均正常；截图见 `.scratch/c10-hint-desktop.png` / `c10-hint-desktop-en.png` / `c10-hint-mobile.png`（瞬态 / 局部提示不在既有 `docs/screenshots/` 取景内，未刷新截图）。

### 下一步

- 审计中登记的后续候选（已写入 `docs/ROADMAP.md` 下一项候选）：D11 续玩快照校验补强（每日 `targetFloors === BALANCE.dailyFloors`、`floorNumber` 与 `floorLog.length` 一致性、试炼 `seed === trial.seed`、`exitOpen: false` 时至少一枚未收集校验位、`player.flips` 上限 / 求解器 32 位位掩码上限与模块叠加一致、`bufferUsed` 上限、图块 `parity` 字段）；A12 提示与模块效果同步（`hintForState` 计入超频线圈充能获得的额外翻转与缓冲核心剩余吸收次数——目前 0 翻转 + 超频线圈靠充能电容补翻转的路线、或还有缓冲吸收额度时的致伤路线会被误报「没有找到安全的下一步」）；C11 英文单复数与帮助页 CTA 文案同步；C12 清层 / 模块弹层焦点陷阱或去掉 `aria-modal`；D12 修正 `tests/rating.test.ts` / `tests/share.test.ts` 中过时的 14 校验位 / 33 数据核夹具（真实每日为 15 / 29、步数预算 165），并补充生成器相位镜间距不变量与 7 张试炼真实通关解锁 `trial-master` 的测试；E9 自由模式结算页种子链接闭环；D6（TypeScript 7）仍被 `typescript-eslint` 阻塞。

## 2026-12-28 · E8 第七张试炼「镜面回廊」— 相位镜 × 交替闸门

### 做了什么

- **新试炼（`src/core/trials.ts`）**：`TrialId` 新增 `'mirror'`，`TRIALS` 末尾追加第 7 张 9×9 手作试炼「镜面回廊 / Mirror Gallery」（紫晶 VIOLET 主题，固定种子 7107）：
  ```
  #########
  #Si.0ac.#
  #####i..#
  #...1...#
  #y#i#####
  #...#####
  ###0##..#
  #m..ia1E#
  #########
  ```
  4 面相位镜（`i`，位于 (2,1)/(5,2)/(3,4)/(4,7)）与 4 扇交替闸门（`0 / 1 / 0 / 1`，位于 (4,1)/(4,3)/(3,6)/(6,7)）排成 S 形回廊；2 枚校验位在 (5,1) 与 (5,7)；右上 2×3 画廊藏 1 个电容格 `c`（(6,1)，可选 +20 分），左下壁龛藏 1 个数据核 `m`（(1,7)，可选 +25 分），西侧画廊有 1 块干扰区 `y`（(1,4)）。无敌人。
- **核心机制验证（`.scratch/trial7-design.ts` / `.scratch/trial7-verify.ts`）**：设计上让每面镜子的「保持形态」抵消一次原本必需的原地翻转——最优解 `右×4、下×2、左×2、下×4、右×4` 共 16 步、0 翻转、0 失血、4 次 `inverted`、200 分；拓扑上每跨一条普通/闸门边形态不变，只有镜面边改变形态，因此闸门 0/1 交替与镜面交错恰好逐一对齐。将地图中全部 `i` 替换为 `.` 后 `solveFloor(..., 3)` 返回不可解、规划器无解，证明相位镜为通关必需。右上画廊与西侧画廊都是保奇偶的诱饵（到达闸门时形态错误需额外翻转），踩电容（2 步）与捡数据核（4 步往返）则各自保形态的额外得分路线。
- **标题页网格与文案（`src/styles.css` / `src/content/strings.ts` / `index.html`）**：`.trials-list` 桌面 4 列（4 + 3 两行）；`@media (max-width: 1099px)` 3 列、≤600px 2 列，且在这两种布局下 `.trial-card:last-child:nth-child(odd)` 以 `grid-column: 1 / -1` 通栏，避免 7 张卡片出现孤立的半行卡片。`title.trials.note` 中英文与 `index.html` 静态说明改为 7 张；`trial-master` 成就描述本就基于 `TRIALS.length`，自动更新为「通关全部 7 张试炼 / Clear all 7 trials」。
- **测试**：`tests/trials.test.ts` 元数据断言改为 7 张（索引 1–7、id / 名称 / 英文名 / 种子唯一），新增「features phase mirrors and alternating gates in the seventh trial」——核对 9×9、4 面相位镜、4 扇闸门、无敌人、2 校验位 / 1 数据核 / 1 电容，去掉 `i` 后静态无解，`solveFloor(floor, 0)` 可解，并用 `planFloorClear` 以真实规则通关：16 步、4 次 `inverted`、0 失血、0 翻转、2 校验位、200 分；E2E 试炼用例与偏好对比度用例的卡片数改为 7 并断言「镜面回廊」卡片（单元测试 237 → 238 项）。
- **文档**：同步 `CHANGELOG.md`、`README.md`、`docs/ARCHITECTURE.md`、`docs/ROADMAP.md`（v0.9.0 新增 E8 与推荐顺序）、`CLAUDE.md`；刷新 `docs/screenshots/`（`mobile-title` / `mobile-game`）。

### 为什么这样做

- 上一迭代 A11 刚加入相位镜图块，DEVLOG 的下一步就建议做「相位镜主题试炼或新模块」；第 7 张试炼是最小、最内聚的后续：只改 `TRIALS` 数据、标题页网格 / 说明与测试 / 文档，不引入新规则或状态维度，求解器、回放、续玩、分享与成就全部数据驱动自动适配。
- 设计上刻意让纯靠原地翻转的路线超出 3 次翻转预算（无镜时 0 翻转 16 步的解需要 4 次等待才能通过交替闸门），迫使玩家真正理解「踩镜保持形态」的新规则，而不是把它当成可有可无的装饰；同时给出「4+3 / 3 列 + 通栏 / 2 列 + 通栏」的自适应网格，让 7 张试炼卡片在桌面、平板与手机上都保持整齐。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **238 项**单元测试全绿；覆盖率语句 94.6%、分支 90.51%、函数 97%、行 97.31%（门槛维持 90/85/90/90）。
- `npm run build && npm run size`：`play.html` 265.4 KB（gzip 72.0 KB）；`dist/sw.js` 8 项预缓存（hash `8e964ee5bf`）；体积预算 3/3 通过——JS 163.4 / 50.4 KB（97% / 90%）、CSS 48.0 / 9.3 KB（86% / 78%）、单文件 265.4 / 72.0 KB（98% / 92%），累计 gzip 131.7 KB。
- `npm run test:e2e`：**27 项**全部通过（1.2m）。
- 浏览器实测（生产预览 4173，Playwright 脚本 `.scratch/verify-trial7.mjs`，控制台零报错、无横向溢出）：1280×800 标题页 7 张卡片排成 4 列（4 + 3），900×800 为 3 列且第 7 张通栏，390×844 为 2 列且第 7 张通栏；中英文说明均为 7 张 / `7 handcrafted maps`，新卡片显示 `TRIAL 07 · 镜面回廊 / Mirror Gallery`。点击试炼 07 进入游戏（`试炼 07 · 镜面回廊`、`紫晶 · VIOLET`），踏上 (2,1) 镜面后棋盘 `aria-label` 的「当前形态」保持 0、步数 1；按真实键盘输入 16 步通关，清层面板显示步数 16、「原地翻转 0」、完整度 4/4、翻转余 3；结算页 `TRIAL 07 · 镜面回廊`、试炼通过、16 步 / 0 翻转并标出「新纪录」，存档 `progress.trials.mirror = { bestSteps: 16, bestFlips: 0 }`，返回标题卡片 `data-cleared="true"` 且显示「最少步数 16 · 最少翻转 0」；英文环境 `Trial 07 · Mirror Gallery` 正常。已运行 `.scratch/screens.mjs` 刷新截图。

### 下一步

- v0.9.0 已积累 A11 相位镜、E7 标题页主行动 CTA 与 E8 第七张试炼「镜面回廊」三项；可继续收集小迭代或择机从 `develop` 切 `release/v0.9.0` 走发布流程；D6（TypeScript 7）仍被 `typescript-eslint` 阻塞。

## 2026-12-28 · E7 标题页首屏主行动 CTA 与静态预览裸 HTML 回退

### 做了什么

- **首屏主行动（`index.html` / `styles.css` / `ui/app.ts`）**：标题页 hero 的说明文案下方新增 `.hero-actions`：主按钮 `#btn-hero-daily`「开始今日回路」与旁边的今日状态行 `#hero-streak`（连续天数）/ `#hero-best`（今日最佳）；`#btn-hero-daily` 与原有 `#btn-daily` 共用同一个 `startRun('daily')` 处理函数，`renderTitle()` 同步两者文案（今日已通关时都变为「再次挑战今日回路」）和状态；`#btn-hero-daily` 设 `min-height: 56px`、蓝色底边强调、桌面 1280×800 首屏可见，≤600px 全宽并单独显示状态行；规则 chip 内边距从 14px 收紧到 10px，1280 宽度下三条规则单行显示。
- **源码入口静态预览回退（`index.html`）**：`file-redirect` 内联脚本增强——`file:` 继续直接 `location.replace('./play.html')`；http(s) 下在 `DOMContentLoaded` 检查 `script[src="/src/main.ts"]` 存在且 `script[src="/@vite/client"]` 不存在时同样跳到 `play.html`。这样源码入口被普通静态服务器 / 非 Vite 预览打开时不再显示没有 CSS/JS 的裸 HTML；Vite 开发服务器（注入 `/@vite/client`）与生产 `dist/index.html`（脚本已改为哈希资源，无 `/src/main.ts`）均不受影响。
- **测试（`e2e/game.desktop.spec.ts`）**：标题页用例新增 `#btn-hero-daily` 可见 / 文案、`#hero-streak` 为 0、`#hero-best` 为 `--` 的断言，并点击 `#btn-hero-daily` 进入每日回路验证 `#game-mode` 为「每日回路」。
- **文档**：同步 `CHANGELOG.md`、`docs/ROADMAP.md`（v0.9.0 新增 E7）、`docs/ARCHITECTURE.md`、`README.md`、`CLAUDE.md`；刷新 `docs/screenshots/`。

### 为什么这样做

- 用户反馈截图显示的是源码入口 `index.html` 在非 Vite 预览环境下的裸 HTML（默认按钮样式、`12月 19` 静态占位、无样式 / 无画布）；实际生产构建与 Vite 开发服务器一直是完整的印刷海报风界面。修复回退逻辑并确保 Browser 预览指向开发服务器，避免再次被误认为游戏界面坏掉。
- 同时把标题页的主要行动提前到首屏：此前「开始今日回路」按钮位于每日卡片底部，在 1280×800 下需要滚动才能看到；新的 hero 主按钮 + 今日状态让玩家打开页面即可开局，并保持印刷海报风（墨色实心按钮 + 蓝色底边强调，不引入阴影 / 渐变 / 发光）。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **237 项**单元测试全绿；覆盖率语句 94.6%、分支 90.51%、函数 97%、行 97.31%。
- `npm run build && npm run size`：`play.html` 264.8 KB（gzip 71.8 KB）；`dist/sw.js` 8 项预缓存（hash `3595006c02`）；体积预算 3/3 通过——JS 163.1 / 50.3 KB（97% / 90%）、CSS 47.8 / 9.3 KB（85% / 77%）、单文件 264.8 / 71.8 KB（97% / 92%），累计 gzip 131.4 KB。
- `npm run test:e2e`：**27 项**全部通过（41.8s）。
- 浏览器实测（Playwright 脚本，控制台零报错、无横向溢出）：普通静态 HTTP 服务器（4199）打开 `/index.html` 自动跳到 `/play.html`，背景为纸色 `rgb(234, 236, 228)`、演示画布 412×412、`#btn-hero-daily` 可见；Vite 开发服务器（5173）保持 `/` 不跳转，样式与 hero CTA 正常；1280×800 与 390×844 截图确认主按钮在首屏、手机端全宽显示；运行 `.scratch/screens.mjs` 刷新 `docs/screenshots/`。

### 下一步

- v0.9.0 已有 A11 相位镜与 E7 标题页主行动 / 预览修复；继续收集新迭代（例如相位镜主题试炼或新模块），再视规模发布 v0.9.0。

## 2026-12-28 · A11 新图块「相位镜」— 落点再翻转一次的形态节拍器

### 做了什么

- **核心规则（`src/core/types.ts` / `rules.ts` / `floor-map.ts` / `resume.ts`）**：`TileType` 新增 `inverter`，ASCII 地图 DSL 新增字符 `i`。落入相位镜（或在其上原地翻转）时，先按行动后的形态完成落点结算，随后 `player.parity` 再翻转一次并产生 `inverted` 事件（`pos`、最终 `parity`）——因此踏上镜面的一步形态与行动前保持不变、在镜面上的原地翻转会被抵消（仍消耗翻转次数）；敌人阶段与后续行动使用翻转后的最终形态。`previewMove` 新增 `willInvert`；`normalizeRunState` 允许 `inverter` 图块，物品仍只能位于 `floor` 格。
- **求解器与生成器（`src/core/solver.ts` / `generator.ts` / `simulate.ts`）**：求解器在移动 / 原地翻转的落点计算后再翻转一次形态位（只更新已跟踪的 parity，不增加状态维度）；生成器新增 `params.inverters`（第 1–2 层 0、第 3–6 层 1、第 7 层起 2），在距起点 / 出口 ≥ 2、彼此间隔 ≥ 3 的未占用地面中优先选开放格（`wallNeighbors ≤ 1`）放置；平衡模拟与 `npm run report` 新增「相位镜」列。
- **渲染与音效（`src/render/theme.ts` / `renderer.ts` / `audio/sfx.ts`）**：新增镜面色 `COLORS.mirror`（`#f78be0`）；`drawMirror` 绘制切角镜框 + 虚线镜轴 + 上下对向交换箭头；`preview.willInvert` 以镜面色描边下一步；`inverted` 事件播放扩散环、粒子与「反相 / Mirror」浮字并触发新增的 `invert` 双音镜像音效。
- **界面与文档（`index.html` / `styles.css` / `strings.ts`）**：侧栏图例与帮助页「棋盘上的东西」新增相位镜条目（中英文标题 / 说明），NEXT 规则说明补充「落入相位镜后形态还会再翻转一次」；新增 `--mirror` / `--mirror-rgb`（含 `body.high-contrast` 与 `prefers-contrast: more`）与 `.glyph-mirror` 样式；`renderFloorView` 图例 / 统计新增 `i` 相位镜。
- **测试**：`tests/rules.test.ts` 新增 3 项（落点取消翻转 + 预览 `willInvert` + 下一步过闸门 1、镜面原地翻转抵消但仍耗次数、哨兵按镜后形态结算）；`tests/solver.test.ts` 新增「相位镜替代翻转过闸门并用真实规则回放清层」；`tests/resume.test.ts` 新增镜面快照往返与物品不可压镜面；`tests/trials.test.ts` 全字符地图补 `i`；生成器 / 平衡模拟 / 楼层预览 / 全局计数测试更新（单元测试 232 → 237 项），`tests/strings.test.ts` 补 `fx.mirror` 断言。
- **文档**：同步 `CHANGELOG.md`、`README.md`、`docs/ARCHITECTURE.md`、`docs/ROADMAP.md`（新开 v0.9.0 迭代段）、`CLAUDE.md`；刷新 `docs/screenshots/`（`title` / `gameplay` / `mobile-title` / `mobile-game`）。

### 为什么这样做

- v0.9.0 的首项迭代，给核心的「行动即翻转」加一个不靠新增按钮、而是改变路线节奏的图块：相位镜不消耗翻转次数、也不直接得分，但能让玩家把后续落点的 0 / 1 节拍整体错开一格——绕路踩镜 vs 花翻转/完整度硬闯，提供新的路线取舍，并且与闸门、干扰区、电容格、敌人形态天然组合。
- 规则保持纯状态机：镜面只做「落点结算后再翻一次 + 一个事件」，不引入额外状态维度，求解器与回放天然支持；生成器优先把镜面放在开放格，避免堵死单线走廊导致可解率下降——实测 30 种子 × 6 层仍 100% 可解、0 兜底。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **237 项**单元测试全绿；覆盖率语句 94.6%、分支 90.51%、函数 97%、行 97.31%。
- `npm run build && npm run size`：`play.html` 263.2 KB（gzip 71.6 KB）；`dist/sw.js` 8 项预缓存（hash `bd6fa95188`）；体积预算 3/3 通过——JS 162.9 / 50.3 KB（97% / 90%）、CSS 47.2 / 9.2 KB（84% / 76%）、单文件 263.2 / 71.6 KB（97% / 92%），累计 gzip 131.0 KB。
- `npm run test:e2e`：**27 项**全部通过（37.7s），每日 6 层（第 3–6 层现含相位镜）由真实键盘规划通关。
- `npm run floor -- --seed 123 --floor 4`：生成图含 `i` 相位镜（第 5 行 `#dmix.0..m#`），图例 / 统计 / 可解性输出正常；`npm run report`：30 种子 × 6 层可解率 100%、兜底 0、失血样本 8.9%、平均步数 15.0→29.2、平均翻转 0.0→1.4、平均失血 0.00→0.23。
- 浏览器实测（生产预览 4173，Playwright 脚本断言全部通过、控制台零报错、无横向溢出）：预置 7×7 相位镜演示快照，1280×800 走上 `(2,1)` 相位镜后「当前」仍为 0、下一次落点 1、步数 1、翻转仍 3，再向右通过闸门 1 后当前变为 1；390×844 触屏同样保持 0 且步数 1；中英文图例 / 帮助页相位镜条目与 `⇄` 图标正常、`反相` 浮字与镜面色描边可见；已运行 `.scratch/screens.mjs` 刷新截图。

### 下一步

- v0.9.0 已开始（当前 A11 相位镜）；继续收集新迭代，例如围绕相位镜的专门试炼或新模块 / 体验打磨，再视规模发布 v0.9.0；D6（TypeScript 7）仍被 `typescript-eslint` 阻塞。

## 2026-12-27 · 发布 v0.8.0 — 种子分享链接、提示安全与交互打磨

### 做了什么

- **按路线图推荐顺序发版**：v0.8.0 迭代收集阶段已完成 B7 种子分享链接、A10 提示安全性修复、C9 交互细节修复、D10 续玩快照校验补强四项。从 `develop` 切 `release/v0.8.0`，`npm version 0.8.0 --no-git-tag-version` 升级 `package.json` / `package-lock.json`。
- **CHANGELOG 分区**：把 `[Unreleased]` 中的 B7（Added）与 D10 / C9 / A10（Fixed）移入新的 `## [0.8.0] - 2026-12-27`，`[Unreleased]` 保持清空待下一轮。
- **文档与版本同步**：`docs/ROADMAP.md` 的 v0.8.0 改为已发布章节并补汇总行（推荐顺序更新为 D6 仍阻塞 + 继续为下一版收集新迭代）；`docs/ARCHITECTURE.md` 适用版本 → v0.8.0（2026-12-27）；`CLAUDE.md` 版本行 → v0.8.0 并保留 v0.7.0 及更早摘要；`index.html` 标题页页脚 → `v0.8.0 · MIT License`；重新 `npm run build` 更新 `play.html`（258.8 KB，`dist/sw.js` 预缓存 hash `bdaacffbdd`）。
- **发布流程**：`release/v0.8.0` → PR 到 `main`（merge commit）→ 在 `main` 打 `v0.8.0` 标签并推送（触发 Release 工作流与 GitHub Pages 部署）→ PR 把 `main` 回合并到 `develop`。

### 为什么这样做

- v0.8.0 四项迭代覆盖分享、提示安全、交互细节与快照健壮性，均为小而完整的体验 / 工程打磨；按用户「不断迭代打 tag 发新的 release」的要求，完成验证后及时发版，让 `main`、GitHub Release 附件、在线 Pages 与 `v0.8.0` 标签保持一致，同时清空 `Unreleased` 开启下一轮收集。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **232 项**单元测试全绿；覆盖率语句 94.57%、分支 90.56%、函数 96.95%、行 97.27%。
- `npm run build && npm run size`：`play.html` 258.8 KB（gzip 70.5 KB，页脚 `v0.8.0 · MIT License`）；`dist/sw.js` 8 项预缓存（hash `bdaacffbdd`）；体积预算 3/3 通过——JS 159.7 / 49.5 KB（95% / 88%）、CSS 46.9 / 9.1 KB（84% / 76%）、单文件 258.8 / 70.5 KB（95% / 90%），累计 gzip 129.1 KB。
- `npm run test:e2e`：**27 项**全部通过，对生产预览 4173 运行；Playwright 冒烟确认标题页页脚为 `v0.8.0 · MIT License` 且无横向溢出。
- 发版后核对 GitHub Release 附件（`parity-01-v0.8.0.zip`）、Release / Pages 工作流状态、线上地址 `https://sijie-z.github.io/parity-01/` 的版本号与 manifest / sw 可访问性，并同步回合并到 `develop`。

### 下一步

- 路线图仅剩 D6（TypeScript 7，等待 `typescript-eslint` 支持）；`Unreleased` 已清空，继续为 v0.9.0 收集新迭代（玩法 / 体验 / 工程方向均可）。

## 2026-12-27 · D10 续玩快照校验补强 — 每日种子绑定与联动闸门一致性

### 做了什么

- **每日种子绑定（`src/core/resume.ts`）**：`normalizeRunState` 在每日模式元数据校验中新增 `raw.seed === seedForDay(raw.dayKey)`；篡改种子或更换日期但未同步种子的每日快照会被拒绝，避免续玩时 `advanceFloor` 按快照种子生成后续楼层、而 `replayRun` 经 `createRun` 按 `dayKey` 的 `seedForDay` 重建产生分歧。
- **压力板 / 联动闸门一致性（`src/core/resume.ts`）**：校验图块时收集已按下压力板（`pressed === true`）的 `linkId` 与仍关闭联动闸门（`open !== true`，含缺省 open）的 `linkId`；任一 `linkId` 同时出现在两个集合中即拒绝快照。正常规则踩下压力板会立即打开同编号全部闸门，而求解器把「有按下压力板」当成联动位开启、真实规则只在重新踩板时才打开闸门——损坏快照会让提示 / 求解器承诺实际无法通行的路线。未按下的压力板搭配初始开启的闸门（地图 `k / n`）仍合法；按下压力板且同编号闸门全部打开的快照正常接受。
- **测试（`tests/resume.test.ts`）**：新增「rejects pressed plates whose linked shutters are still closed」——按下 link 1 / link 2 压力板但同编号仍有闭合闸门（含 `open: undefined`）返回 `null`，按下 link 1 且同编号闭合闸门改为 `open: true` 后接受，仅初始开启闸门（未按板）保持接受；扩展「enforces daily/free metadata rules」——种子 +1、换日但不换种子拒绝，换成 `seedForDay(otherDayKey)` 接受。

### 为什么这样做

- D10 是 C9 之后路线图推荐的下一项小迭代，也是 D8 续玩校验的收尾：两处都是正常游玩不会出现、但损坏 / 篡改快照会被接受的组合。每日种子不绑定会让续玩与回放走出不同地图；压力板按下 + 同编号闸门仍关闭会让 `solver.ts` 以 `startLinks` 把闸门当作可通过，从而让「提示下一步」给出真实规则下走不通的路线。
- 校验只接受规则可达的不变量，不新增状态维度、不改规则与求解器；未按下的压力板搭配初始开启闸门（试炼地图里的 `k / n`）继续合法。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **232 项**单元测试全绿；覆盖率语句 94.57%、分支 90.56%、函数 96.95%、行 97.27%。
- `npm run build && npm run size`：`play.html` 258.8 KB（gzip 70.5 KB）；`dist/sw.js` 8 项预缓存（hash `fac70be1c4`）；体积预算 3/3 通过——JS 159.7 / 49.5 KB（95% / 88%）、CSS 46.9 / 9.1 KB（84% / 76%）、单文件 258.8 / 70.5 KB（95% / 90%），累计 gzip 129.1 KB。
- `npm run test:e2e`：**27 项**全部通过（1.3m）。
- 浏览器实测（生产预览 4173，Playwright 脚本断言全部通过、控制台零报错、1280×800 无横向溢出）：合法每日快照（`dayKey` 2026-12-27 / `seed` 80685668）显示「继续上局」摘要「每日回路 · 扇区 01 / 06 · 得分 0」并可进入游戏；篡改种子的每日快照不显示继续卡片；合法压力板快照（已踩下 link 1 压力板、同编号闸门全开）显示「自由回路 · 扇区 01 · 得分 0」并可进入；强制把同编号闸门改回关闭的「按下压力板 + 关闭闸门」快照不显示继续卡片。无界面变化，未刷新截图。

### 下一步

- v0.8.0 已积累 B7 种子分享链接、A10 提示安全性修复、C9 交互细节修复、D10 续玩快照校验补强四项，下一步发布 v0.8.0。

## 2026-12-27 · C9 交互细节修复 — toast 清除、标题种子保留与提示条换行

### 做了什么

- **toast 残留（`src/ui/app.ts`）**：新增 `hideToast()`——清除 `toastTimer`、归零计时并移除 `.show` 类；`clearTimers()` 改调 `hideToast()`。此前 `clearTimers()` 只 `clearTimeout` 不移除 `.show`，所以在标题页切换音效出现 toast 后 2.2 秒内开始对局，或结算页复制战绩后立刻返回标题 / 重玩，会让 toast 永久停留（直到下一次提示）。
- **标题页帮助返回清空种子（`src/ui/app.ts`）**：`showTitle(options: { preserveSeed?: boolean } = {})` 仅在 `!options.preserveSeed` 时清空 `#seed-input`；`closeHelp()` 从标题页返回时调用 `showTitle({ preserveSeed: true })`，因此按钮返回、`Esc`、`?` / `H` 与品牌点击都会保留已输入种子；从游戏 / 结算 / 退出确认回到标题仍重置输入。
- **窄屏英文提示截断（`src/styles.css`）**：`.board-hint` 移除 `overflow: hidden`、`white-space: nowrap`、`text-overflow: ellipsis`，改为 `width: max-content; max-width: 92%` 配合 `line-height: 1.45; text-align: center; overflow-wrap: break-word`，短提示保持单行，英文长提示在 390px 下居中折行且不超出棋盘框。
- **测试**：桌面 E2E 新增「keeps typed seeds across help and clears stale toasts on navigation」（种子经按钮 / `H` 开关帮助后保留；切换音效的 toast 在开始每日回路后隐藏），每日通关用例在复制战绩并返回标题后补充 toast 隐藏断言；移动端 E2E 新增「wraps long English board hints instead of truncating at 390px」（预置出口锁定残局快照，英文 `Exit is locked — collect every shard in this sector first` 折成两行、`scrollWidth === clientWidth`、位于棋盘框内、页面无横向溢出）。

### 为什么这样做

- C9 是路线图对 A9 / B7 / C5 调研发现的三个交互细节的收尾，都是真实可复现的玩家可见问题：残留 toast 遮挡新界面、标题页辛苦输入的种子在看完帮助后凭空消失、英文玩家在 390px 手机上只能看到半句「Exit is locked — collect eve…」。
- 三处都保持最小改动：`hideToast()` 让 `clearTimers()` 的语义名副其实；`showTitle` 的 `preserveSeed` 是可选参数，不影响其他入口的现有重置行为；提示条去掉截断并加双向约束（`max-content` + `max-width`）避免宽屏被压缩成多行、窄屏又溢出。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **231 项**单元测试全绿；覆盖率语句 94.54%、分支 90.51%、函数 96.95%、行 97.26%。
- `npm run build && npm run size`：`play.html` 258.7 KB（gzip 70.4 KB）；`dist/sw.js` 8 项预缓存（hash `02085cbc02`）；体积预算 3/3 通过——JS 159.6 / 49.4 KB（95% / 88%）、CSS 46.9 / 9.1 KB（84% / 76%）、单文件 258.7 / 70.4 KB（95% / 90%），累计 gzip 128.9 KB。
- `npm run test:e2e`：**27 项**全部通过（59.4s），含两项新用例与每日通关用例的 toast 断言。
- 浏览器实测（生产预览 4173，Playwright 脚本断言全部通过、控制台零报错）：1280×800 标题页输入 `abc123` → 打开 / 关闭帮助后输入框仍为 `abc123`；点击音效显示「音效已关闭」toast → 立即开始每日回路后 `.show` 移除，2.4 秒后仍隐藏；桌面英文长提示单行宽 336px（高 36.8px，位于棋盘框 195–757 内）；390×844 英文长提示折成两行（宽 319px、高 55.7px，行高 18.85px，位于棋盘框 16–374 内），`scrollWidth === clientWidth`，页面横向溢出差值 0；截图见 `.scratch/c9-help-desktop.png`、`.scratch/c9-hint-desktop-en.png`、`.scratch/c9-hint-mobile-en.png`。瞬态提示条不在既有 `docs/screenshots/` 截图中，未刷新截图。

### 下一步

- 路线图推荐顺序：D6（TypeScript 7）仍被 `typescript-eslint` 阻塞；下一轮建议做 **D10 续玩快照校验补强**（每日种子绑定 `dayKey`、已按下压力板与联动闸门状态一致性），完成 v0.8.0 的下一项迭代后视规模发布 v0.8.0。

## 2026-12-27 · A10 提示安全性修复 — 用真实规则预演首步，不再推荐致死走法

### 做了什么

- **核心（`src/core/hint.ts`）**：`hintForState(state)` 在静态求解器给出首选首步后，用真实规则 `applyAction(state, action)` 预演这一步（含敌人阶段、伤害与出口结算）：
  - 预演被阻挡或直接 `gameOver` 的步骤被跳过；直接 `floorClear` 则采纳。
  - 静态首选只要预演后仍存活就保持原行为（即便移动中的故障体让后继局面对静态模型无解，例如故障体站到了未收集的校验位上）。
  - 静态首选致死或静态求解被敌人挡住时，按 `up / right / down / left / wait` 尝试其余动作：候选需预演后存活、后继局面在剩余完整度（`integrity - 1`）内仍可静态求解，并且该路线开头两步经真实规则预演可存活（`FALLBACK_LOOKAHEAD = 2`）才被采纳。
  - 副产品：当敌人站在唯一通道上、静态求解器把敌人当作永久障碍而无解时，只要形态匹配能击破它，提示现在会建议击破（`#ShE#` → `right`）；对无解残局（只剩 1 点完整度、0 次翻转且静态路线会被哨兵射杀）返回空提示，界面显示「没有找到安全的下一步」而不是致死一步。
- **测试（`tests/hint.test.ts`）**：新增 3 项——「never suggests a step that ends the run in the enemy phase」（静态路线第 7 步 `left` 会被哨兵射杀；第 6 步后的残局提示为空；逐步跟随提示 6 步保持存活并停在该残局）、「suggests breaking a blocking enemy when that reopens the route」、「keeps suggesting the final step into an unlocked exit」。
- **E2E（`e2e/game.desktop.spec.ts`）**：新增「keeps the hint away from a lethal sentinel shot」——用 `buildFloorFromMap` 构造同一残局并预演 6 步后作为续玩快照写入 `localStorage`，从标题页「继续游戏」进入，点击 `#btn-hint` 断言显示「没有找到安全的下一步」（非 `is-info`；旧实现为致死的「提示：向左移动」），按 `ArrowUp` 后步数 7、完整度仍 1/4、仍在游戏页且未进入结算。
- **文档**：同步 `CHANGELOG.md`、`README.md`（操作表提示行、测试与体积数字）、`docs/ARCHITECTURE.md`、`docs/ROADMAP.md` 与 `CLAUDE.md`；调研发现的界面小问题登记为路线图候选 C9 / D10。
- **无界面 / 视觉变化**，未刷新 `docs/screenshots/`。

### 为什么这样做

- 两路并行调研（core / UI）复盘 A9 提示下一步时发现：`hintForState` 直接返回静态求解器 `solveFloor` 的首步，而静态求解器只把敌人当作固定障碍、不模拟哨兵射击与故障体移动。在 1 点完整度、0 次翻转的残局里，它会推荐走进哨兵射击线的一步并直接输掉本局，违背了 A9 文案「没有找到安全的下一步」与文档里「不会推荐致死路线」的承诺。
- 先试过「用真实规则完整回放静态路线、通关才算安全」：实测 100 个生成局面（10 种子 × 1–10 层）有 59 个会被追踪的故障体挡住或打断，绝大多数楼层都变成无提示，过度保守，放弃；最终保留「静态首选只要首步不死就沿用」的对等性（100 个生成局面与 6 张试炼全部与旧行为一致），只在首选致死 / 静态无解时再搜索备选，并用两步前瞻过滤无意义的往返（否则无解残局会在上下两格之间反复提示）。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **231 项**单元测试全绿；覆盖率语句 94.54%、分支 90.51%、函数 96.95%、行 97.26%。
- `npm run build && npm run size`：`play.html` 258.5 KB（gzip 70.4 KB）；`dist/sw.js` 8 项预缓存（hash `3423fbdcb6`）；体积预算 3/3 通过——JS 159.5 / 49.4 KB（95% / 88%）、CSS 46.9 / 9.1 KB（84% / 76%）、单文件 258.5 / 70.4 KB（95% / 90%），累计 gzip 128.8 KB。
- `npm run test:e2e`：**25 项**全部通过（47.9s），含新哨兵残局提示用例以及每日 6 层、试炼、回放、帮助、对比度、快捷键、PWA 离线、单文件离线、语言与移动端用例。
- 浏览器实测（生产预览 4173，Playwright 脚本断言全部通过、控制台零报错）：预置残局续玩快照（完整度 1/4、步数 6、位置 (5,3)）→ 标题页显示「继续上局」（自由回路 · 扇区 01 · 得分 0）→ 进入后点 `#btn-hint` 显示「没有找到安全的下一步」（非 info 样式），按 `ArrowUp` 后步数 7、完整度仍 1/4、仍在游戏页；继续请求提示依次显示「提示：向下移动」→「没有找到安全的下一步」，全程未死亡（步数 8、完整度 1/4）。正常每日点击提示为「提示：向上移动」；英文为 `Hint: move up`；390×844 触屏为「提示下一步」→「提示：向上移动」；各视口无横向溢出（`scrollWidth` 差值 0）。

### 下一步

- 路线图推荐顺序：D6（TypeScript 7）仍被 `typescript-eslint` 阻塞；下一轮建议做 **C9 交互细节修复**（toast 残留 / 标题帮助返回清空种子 / 窄屏英文提示截断）与 **D10 续玩校验补强**（每日种子绑定 `dayKey`、已按下压力板与联动闸门一致性），再继续收集 v0.8.0 新迭代。

## 2026-12-27 · B7 种子分享链接 — `?seed=` 自动填入与「复制种子链接」

### 做了什么

- **纯函数（`src/ui/share.ts`）**：新增 `sharedSeedFromSearch(search)`——读取查询串中的 `seed` 参数，经 `parseSeedCode` 校验后返回规范化 7 位种子码（缺失 / 空 / 非法返回 `null`，大小写不敏感）；新增 `buildSeedLink(href, seedCode)`——用 `URL` / `URLSearchParams` 写入 `seed` 参数、覆盖旧值并保留其他查询参数、清除 hash。
- **标题页（`index.html` / `styles.css` / `ui/app.ts`）**：自由回路卡片种子表单下方改为 `seed-share-row`：`seed-note` 文案更新为「输入好友分享的 1–7 位种子，或打开带 ?seed= 的链接，即可复现同一局地图。」（中英文同步）并新增 ghost 按钮 `#btn-seed-link`「复制种子链接 / Copy seed link」（`title.free.shareSeed` + `data-i18n-title="title.free.shareSeedTitle"`）。`App.handleSeedLink()`：输入为空时用 `randomSeed()` 生成 7 位种子码填入；非空时经 `parseSeedCode` 校验（非法提示 `toast.badSeed` 并聚焦输入框）并规范为 7 位码；随后 `buildSeedLink(window.location.href, code)` 交给 `copyText`，提示 `toast.seedLinkCopied` / `toast.copyFailed`。`App` 构造时调用 `applySharedSeed()` 读取当前 URL，命中有效 `?seed=` 时填入 `#seed-input` 并提示 `toast.seedLoaded`。
- **文案**：新增 `title.free.shareSeed / shareSeedTitle`、`toast.seedLoaded / seedLinkCopied`（中英文）；`title.free.seedNote` 与 `index.html` 静态回退文本同步。
- **测试**：`tests/share.test.ts` 新增「parses shared seed query parameters and builds seed links」——空串 / 无参数 / 空值 / 非法字符返回 `null`，`3f` / `000003f` 规范为 `000003F`，`0` 补为 `0000000`；`buildSeedLink` 保留其他参数、覆盖旧 seed 并去掉 hash。E2E 新增「loads a shared seed from the URL and copies seed links」——打开 `/?seed=000003f` 验证输入框为 `000003F` 与 toast 提示，点击开始自由回路后续玩快照 seed 为 123；回到干净标题页后空输入点击复制得到 7 位随机码与含 `?seed=` 的剪贴板内容，输入 `abc` 规范为对应 7 位码并复制，输入 `?!` 提示非法种子。

### 为什么这样做

- v0.8.0 首个迭代：自由回路已有种子输入框和「输入好友分享的种子」的提示，但没有生成或解析分享链接的能力。`?seed=CODE` 链接让「分享好友的图」真正一键可用（无需对方手动抄写 7 位码），同时不依赖后端、不改变核心规则与 RNG。
- 链接解析放在 `ui/share.ts` 与现有分享/复制逻辑同处并保持纯函数可测；启动时只读取一次 URL（不覆盖 `showTitle()` 的清空逻辑），空输入生成随机种子让「复制种子链接」在任意时刻点都有意义。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **228 项**单元测试全绿；覆盖率语句 94.46%、分支 90.32%、函数 96.91%、行 97.22%。
- `npm run build && npm run size`：`play.html` 258.0 KB（gzip 70.1 KB）；`dist/sw.js` 8 项预缓存（hash `cf7d9decaf`）；体积预算 3/3 通过——JS 158.9 / 49.1 KB（95% / 88%）、CSS 46.9 / 9.1 KB（84% / 76%）、单文件 258.0 / 70.1 KB（95% / 90%），累计 gzip 128.3 KB。
- `npm run test:e2e`：**24 项**全部通过（1.3m），含新种子链接用例以及每日 6 层、试炼、回放、对比度、快捷键、提示、成就、PWA 离线、单文件离线、语言与移动端用例。
- 浏览器实测（生产预览 4173，Playwright 脚本断言全部通过、控制台零报错）：1280×800 打开 `/?seed=3f` 后输入框为 `000003F`、toast 为「已载入分享的种子，点击『开始自由回路』复现同一局」、`seed-note` 与按钮文案/ title 正确；点击「复制种子链接」toast 变为「种子链接已复制」、剪贴板为 `http://127.0.0.1:4173/?seed=000003F`；清空输入后点击生成随机码 `0G2RMNX` 并复制对应链接；英文环境 `/?seed=abc` 填入 `0000ABC`、toast `Shared seed loaded — start a Free Run to replay it`、按钮 `Copy seed link`；390×844 输入框填入 `000003F`、种子说明两行换行且复制按钮独占一行；各视口无横向溢出（`scrollWidth` 差值 0）。已运行 `.scratch/screens.mjs` 刷新 `docs/screenshots/`。

### 下一步

- 路线图推荐顺序：D6（TypeScript 7）仍被 `typescript-eslint` 阻塞；v0.8.0 已累积 B7 种子分享链接（1 项），继续收集下一项迭代。

## 2026-12-26 · 发布 v0.7.0 — 超频线圈、提示下一步与成就扩充

### 做了什么

- **按路线图推荐顺序发版**：v0.7.0 迭代收集阶段已完成 A8 新模块「超频线圈」、A9 提示下一步、B6 成就扩充（8 → 10 项）三项。从 `develop` 切 `release/v0.7.0`，`npm version 0.7.0 --no-git-tag-version` 升级 `package.json` / `package-lock.json`。
- **CHANGELOG 分区修正**：上一轮 v0.6.0 发版时 `[Unreleased]` 已清空，本轮 A8 / A9 / B6 三条 Added 曾写入 `[0.6.0]` 的 `### Added` 顶部；本次把三条移入新的 `## [0.7.0] - 2026-12-26` 的 `### Added`，`[0.6.0]` 恢复为 9 项已发布内容，`[Unreleased]` 保持清空待下一轮。
- **文档与版本同步**：`docs/ROADMAP.md` 的 v0.7.0 改为已发布章节并补汇总行（「推荐顺序」更新为 D6 仍阻塞 + 继续为 v0.8.0 收集新迭代）；`docs/ARCHITECTURE.md` 适用版本 → v0.7.0（2026-12-26）；`CLAUDE.md` 版本行 → v0.7.0 并保留 v0.6.0 / v0.5.0 摘要；`index.html` 标题页页脚 → `v0.7.0 · MIT License`；重新 `npm run build` 更新 `play.html`（256.0 KB，`dist/sw.js` 预缓存 hash `dde970a244`）。
- **发布流程**：`release/v0.7.0` → PR 到 `main`（merge commit）→ 在 `main` 打 `v0.7.0` 标签并推送（触发 Release 工作流与 GitHub Pages 部署）→ PR 把 `main` 回合并到 `develop`。

### 为什么这样做

- v0.7.0 经过三项迭代（A8、A9、B6）已形成完整的小版本主题：新模块、解谜求助与成就目标；按用户「不断迭代打 tag 发新的 release」的要求，完成一轮验证后及时打标签发布，让 `main`、GitHub Release 附件、在线 Pages 与 `v0.7.0` 标签保持一致，同时清空 `Unreleased` 开启下一轮收集。
- 发布前发现 CHANGELOG 中 v0.7.0 条目落入旧版本小节，先修正分区再提交 release，避免 `[0.6.0]` 混入未发布的 v0.7.0 内容。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **227 项**单元测试全绿；覆盖率语句 94.43%、分支 90.29%、函数 96.88%、行 97.20%。
- `npm run build && npm run size`：`play.html` 256.0 KB（gzip 69.5 KB，页脚 `v0.7.0 · MIT License`）；`dist/sw.js` 8 项预缓存（hash `dde970a244`）；体积预算 3/3 通过——JS 157.7 / 48.7 KB（94% / 87%）、CSS 46.7 / 9.0 KB（83% / 75%）、单文件 256.0 / 69.5 KB（94% / 89%），累计 gzip 127.3 KB。
- `npm run test:e2e`：**23 项**全部通过（3.0m），对生产预览 4173 运行；Playwright 冒烟确认标题页页脚为 `v0.7.0 · MIT License` 且无横向溢出。
- 发版后核对 GitHub Release 附件（`parity-01-v0.7.0.zip`）、Release / Pages 工作流状态、线上地址 `https://sijie-z.github.io/parity-01/` 的版本号与 manifest / sw 可访问性，并同步回合并到 `develop`。

### 下一步

- 路线图仅剩 D6（TypeScript 7，等待 `typescript-eslint` 支持）；`Unreleased` 已清空，继续为 v0.8.0 收集新迭代（玩法 / 体验 / 工程方向均可）。

## 2026-12-26 · B6 成就扩充：试炼大师与电容专家 — 10 项本地成就

### 做了什么

- **核心（`achievements.ts` / `balance.ts`）**：`AchievementId` 与 `ACHIEVEMENTS` 末尾新增两项——`trial-master`「试炼大师 / Trial Master」（`✪`，通关全部 6 张试炼）与 `capacitor-6`「电容专家 / Capacitor Expert」（`↻`，单局充能 6 个电容格）；`BALANCE.achievements.capacitorCharges = 6` 集中阈值。`earnedAchievements(progress, state)` 新增：`TRIALS.every((trial) => Boolean(progress.trials[trial.id]))` 判定 `trial-master`（`applyRunResult` 先写入本局试炼记录再评估，所以通过最后一张试炼时即解锁）；`state.capacitorsCharged >= capacitorCharges` 判定 `capacitor-6`。名称 / 描述的中英文直接由 `AchievementDef` 提供，无需新文案键。
- **界面**：标题页「成就」卡片由 `renderAchievements` 按 `ACHIEVEMENTS.length` 动态渲染（现 10 项、2 列 5 行，已解锁高亮逻辑不变）；`index.html` 静态回退文字 `0 / 8 已解锁` → `0 / 10 已解锁`；旧存档中已有的成就 id 原样保留，白名单 `isAchievementId` 自动包含新 id。
- **测试**：`tests/achievements.test.ts` 元数据断言改为 10 项，新增用例覆盖：仅 5 张试炼记录不解锁 `trial-master`、6 张齐全解锁、`applyRunResult` 在已有 5 张记录时通关最后一张试炼后写入记录并解锁 `trial-master`；`capacitorsCharged` 5 不解锁 / 6 解锁 `capacitor-6`。E2E 英文与中文标题页的 `0 / 8` 断言改为动态 `0 / ${ACHIEVEMENTS.length}`。

### 为什么这样做

- v0.7.0 的第三个迭代：为刚加入的第六张试炼（E6）与电容 / 超频主题（A8）补齐对应的长期目标；`trial-master` 复用现有 `progress.trials` 不需要存档结构变化，`capacitor-6` 直接读取 `RunState.capacitorsCharged`（已有字段），两项都能在每日 / 自由 / 试炼结算时自然触发，且与旧存档完全兼容。
- 阈值 6 介于「一局每日可稳定充能 4–8 个」之间，需要刻意绕路踩电容但不会太苛刻；成就数量从 8 变 10 后标题页两列布局刚好排满 5 行，无需改版式。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **227 项**单元测试全绿；覆盖率语句 94.43%、分支 90.29%、函数 96.88%、行 97.20%。
- `npm run build && npm run size`：`play.html` 256.0 KB（gzip 69.5 KB）；`dist/sw.js` 8 项预缓存（hash `0d908529eb`）；体积预算 3/3 通过——JS 157.7 / 48.7 KB（94% / 87%）、CSS 46.7 / 9.0 KB（83% / 75%）、单文件 256.0 / 69.5 KB（94% / 89%），累计 gzip 127.3 KB。
- `npm run test:e2e`：**23 项**全部通过（3.3m），含动态 10 项成就断言的英文 / 中文用例与全流程回归。
- 浏览器实测（生产预览 4173，Playwright 脚本断言全部通过、控制台零报错）：中文标题页展开成就卡片显示 `0 / 10 已解锁` 与 10 个条目，新增两条为 `✪ 试炼大师 / 通关全部 6 张试炼`、`↻ 电容专家 / 单局充能 6 个电容格`；英文环境为 `0 / 10 unlocked`、`Trial Master / Clear all 6 trials`、`Capacitor Expert / Charge 6 capacitors in a single run`；预置 `achievements: ['trial-master', 'capacitor-6']` 的存档显示 `2 / 10 已解锁` 且两项带 `is-unlocked`；390×844 展开 10 项无横向溢出（`scrollWidth` 差值 0）。已运行 `.scratch/screens.mjs` 刷新 `docs/screenshots/`。

### 下一步

- 路线图推荐顺序：D6（TypeScript 7）仍被 `typescript-eslint` 阻塞；v0.7.0 已累积 A8 超频线圈、A9 提示下一步、B6 成就扩充三项，下一步走 `release/v0.7.0` 发版到 `main`、打标签并回合并。

## 2026-12-26 · A9 提示下一步 — 基于当前盘面的安全首步提示

### 做了什么

- **核心（`src/core/hint.ts`）**：新增 `hintForState(state): { action: Action | null; solvable: boolean }`。仅 `state.phase === 'playing'` 时生效：以 `Math.max(0, floor.player.integrity - 1)` 作为静态失血预算调用 `solveFloor(floor, budget)`（求解器从当前所在格 / 形态 / 剩余翻转 / 已收集校验位 / 已按压力板出发），返回求解路径的第一步；无法在预算内求解或非 `playing` 阶段返回 `{ action: null, solvable: false }`。求解器把敌人当作固定障碍且不建模哨兵射击 / 故障体移动，因此提示不会推荐穿敌或致死静态路线。
- **界面（`index.html` / `styles.css` / `ui/app.ts` / `content/strings.ts`）**：游戏侧栏「本局记录」卡片新增全宽次按钮 `#btn-hint`「提示下一步 / Hint」（`data-i18n` + `data-i18n-title`，`title` 说明「根据当前局面给出一个可行的下一步」）。`App.handleHintRequest()` 检查游戏中 / 非回放 / `playing`，调用 `hintForState`，经 `#board-hint` 信息条以 `info` 样式显示 `hint.suggest.up / down / left / right / wait` 或 `hint.suggest.none`；`handleAction` 在成功行动后 `hideHint()` 清除旧提示；`updateGameUi` 在回放或非 `playing`（清层 / 模块面板）时禁用按钮。新增中英文 `hint.suggest.*`、`game.hint.button / title` 文案。
- **体积预算**：`play.html` 升至 255.4 KB（占原 260 KB 预算 98%），显式上调 `scripts/size-budget.json`：JS 160/52 → 168/56 KB、单文件 260/74 → 272/78 KB（CSS 维持 56/12 KB），README 与 ARCHITECTURE 同步，当前占用 94% / 86% / 94% 与 89% / 75% / 89%。
- **测试**：新增 `tests/hint.test.ts` 4 项——当前状态首步与推进后重算（每日 + 2 种子 × 扇区 3/5/8）、闸门需要先原地翻转时提示 `wait`、剩余翻转 / 完整度约束（可原地翻转无伤绕开干扰区 / 无翻转只能接受 1 点伤害 / 仅剩 1 完整度时无提示）、敌人封路与非 `playing` 无提示。E2E 新增「suggests a safe next move from the hint button」（点击后显示「提示：向上移动」，`is-info` 信息条；按 `ArrowUp` 后提示隐藏，再次点击仍可提示）。

### 为什么这样做

- v0.7.0 迭代收集阶段（D6 仍被 `typescript-eslint` 阻塞）：现有「NEXT」面板只教规则，卡住时没有可操作的求助方式。提示按钮复用已验证与真实规则对齐的 `solveFloor`（D9 对照测试），把「当前能否在剩余完整度内求解」变成一步即用的方向建议，对新玩家和复盘都有帮助，且无需新增后端或随机性。
- 提示只在点击时计算（约 3ms），不写入状态 / 存档 / 回放；行动后立即隐藏避免误导，回放 / 清层 / 非 `playing` 阶段禁用按钮避免语义不清。预算上调遵循项目「内容增长时显式调整并在 PR 说明」的惯例，保持 4–6% 原始与 8–11% gzip 余量。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；22 个测试文件 / **226 项**单元测试全绿；覆盖率语句 94.42%、分支 90.26%、函数 96.87%、行 97.20%。
- `npm run build && npm run size`：`play.html` 255.4 KB（gzip 69.2 KB）；`dist/sw.js` 8 项预缓存（hash `45152841e2`）；体积预算 3/3 通过（新预算 168/56、56/12、272/78 KB）——JS 157.1 / 48.4 KB（94% / 86%）、CSS 46.7 / 9.0 KB（83% / 75%）、单文件 255.4 / 69.2 KB（94% / 89%），累计 gzip 126.7 KB。
- `npm run test:e2e`：**23 项**全部通过（3.3m），含新提示按钮用例以及每日 6 层、试炼、回放、帮助、对比度、快捷键、PWA 离线、单文件离线、语言与移动端用例。
- 浏览器实测（生产预览 4173，Playwright 脚本断言全部通过、顺序关闭各上下文后控制台零报错）：1280×800 中文每日开局，侧栏按钮文字「提示下一步」、`title` 为「根据当前局面给出一个可行的下一步」；点击后 `#board-hint` 显示「提示：向上移动」并带 `info` 样式；按 `ArrowUp` 后信息条隐藏（步数 1），再次点击重新显示「提示：向上移动」；英文环境按钮为 `Hint`、提示为 `Hint: move up`；390×844 触屏点按按钮正常显示「提示：向上移动」；各视口无横向溢出（`scrollWidth` 差值 0）。已运行 `.scratch/screens.mjs` 刷新 `docs/screenshots/`（含游戏侧栏新按钮）。

### 下一步

- 路线图推荐顺序：D6（TypeScript 7）仍被 `typescript-eslint` 阻塞；继续为 v0.7.0 收集新迭代（当前 A8 超频线圈、A9 提示下一步两项）。

## 2026-12-26 · A8 新模块「超频线圈」 — 充能电容格换取本扇区额外翻转

### 做了什么

- **核心（`types.ts` / `balance.ts` / `modules.ts` / `rules.ts`）**：`ModuleId` 新增 `'overclock'`，`MODULE_IDS` 末尾加入 `'overclock'`；`BALANCE.modules.overclockFlipBonus = 1`；`MODULES.overclock` 定义名称「超频线圈 / Overclock Coil」、字形 `◉` 与中英文描述；新增纯函数 `overclockFlipsFor(modules) = countModule(modules, 'overclock') * overclockFlipBonus`。规则层 `applyAction` 在电容格充能分支（首次且同号）里执行 `player.flips += overclockFlipsFor(next.modules)`：每充能一个电容格 +1 翻转，叠加 N 枚 +N，已充能（`spent`）电容重踩不再触发。数值集中在 `balance.ts`，生成器 / 求解器仍按基础值工作。
- **界面**：帮助页「强化模块」列表新增第 6 项（`◉` 超频线圈 + 说明），`strings.ts` 新增 `help.modules.overclock.title / desc`（中英文）；模块三选一与 HUD「本局记录」/ 结算 / 分享列表均从 `MODULES` / `formatModuleList` 自动渲染，无需额外 UI 分支；`normalizeRunState` 的模块白名单基于 `MODULE_IDS`，旧存档 / 续玩 / 回放与新模块兼容。
- **测试**：`tests/modules.test.ts` 名册列表加入超频线圈、`overclockFlipsFor` 零 / 叠加断言、`formatModuleList` 中英文断言；`tests/rules.test.ts` 新增「grants extra flips when charging capacitors with overclock coil」（基线两次充能不增翻转；1 枚两次充能 3 → 5；2 枚 3 → 7；回踩已充能电容保持 5）；`tests/replay.test.ts` 的 `ALL_MODULES` 补入 `'overclock'`。E2E 帮助页用例新增 `.glyph-module` 共 6 个与超频线圈标题 / 说明断言。

### 为什么这样做

- v0.6.0 发布后进入 v0.7.0 迭代收集阶段（D6 仍被 `typescript-eslint` 阻塞），第一个新内容是给模块池补一个与现有图块强关联的模块：电容格此前只提供 +20 分，存在感较弱；「超频线圈」把充能电容从单纯得分变成可换取的翻转资源，让绕路踩电容的决策更有价值，也补充了「脉冲电容（开局固定 +1 翻转）」之外的局内翻转来源。
- 选追加到 `MODULE_IDS` 末尾而不改动已有 5 个模块的效果；三选一由 `rollModuleChoices(seed, floorNumber)` 洗牌 6 个模块取 3 个，仍完全由种子与层号确定（每日同图 / 回放确定性不变），旧快照中的 `modules` 无需迁移。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；21 个测试文件 / **222 项**单元测试全绿；覆盖率语句 94.40%、分支 90.29%、函数 96.86%、行 97.19%。
- `npm run build && npm run size`：`play.html` 253.5 KB（gzip 68.7 KB）；`dist/sw.js` 8 项预缓存（hash `42a6ab29a5`）；体积预算 3/3 通过——JS 155.8 / 48.1 KB（97% / 92%）、CSS 46.6 / 9.0 KB（83% / 75%）、单文件 253.5 / 68.7 KB（98% / 93%），累计 gzip 125.8 KB。
- `npm run test:e2e`：**22 项**全部通过（1.2m），含帮助页 6 个模块条目与超频线圈文案断言，以及新模块加入后每日 6 层的动态三选一与各界面流程。
- 浏览器实测（生产预览 4173，Playwright 脚本断言全部通过、控制台零报错）：用携带 `modules: ['overclock']` 的续玩快照（7×5 测试图含 `d` / `c` 两枚电容）恢复自由模式；HUD「本局记录 · 模块」显示「超频线圈」，初始翻转 3 / 得分 0；连续两次 `→` 依次充能 `d`、`c`，翻转 3 → 4 → 5、得分 0 → 20 → 40，快照记录 `flips: 5, charged: 2, score: 40`；回踩已充能的 `d` 翻转保持 5、得分保持 40；另用清层快照进入模块三选一，3 个选项含 `overclock`，卡片描述「每充能一个电容格，本扇区翻转次数 +1」，点选后进入扇区 02 且 HUD 模块显示「超频线圈」；帮助页中英文均有 6 个模块条目（`Overclock Coil` / `Each capacitor charged grants +1 flip this sector.`），1280×800、英文与 390×844 均无横向溢出（`scrollWidth` 差值 0）。已运行 `.scratch/screens.mjs` 刷新 `docs/screenshots/`。

### 下一步

- 路线图推荐顺序：D6（TypeScript 7）仍被 `typescript-eslint` 阻塞；继续为 v0.7.0 收集新迭代（当前 1/若干），可考虑新图块 / 新敌人 / 每日体验或工程方向的小目标。

## 2026-12-25 · 发布 v0.6.0 — 第六张试炼、可访问性与键盘操作打磨、校验与测试补强

### 做了什么

- **按路线图推荐顺序发版**：D6（TypeScript 7）仍被 `typescript-eslint` 阻塞（8.77.0 的 peer 仍为 `typescript >=4.8.4 <6.1.0`，TypeScript 最新 7.1.2），路线图唯一可执行项即发布 `v0.6.0`。从 `develop` 切 `release/v0.6.0`，`npm version 0.6.0 --no-git-tag-version` 升级 `package.json` / `package-lock.json`。
- **发布内容（9 项迭代）**：E6 第六张试炼「回声哨廊」、D7 教学层同步到 CLI 与平衡报告、A7 叠加缓冲核心修复、C5 语言切换一致性修复、C6 设置弹窗关闭焦点恢复、C7 对比度可访问性、C8 帮助 / 回放快捷键、D8 续玩快照校验补强、D9 求解器路径回放对照测试。
- **文档与版本同步**：`CHANGELOG.md` 增设 `## [0.6.0] - 2026-12-25`（`[Unreleased]` 留空待下一轮）；`docs/ROADMAP.md` 的 v0.6.0 改为已发布章节并补汇总行，「推荐顺序」更新为 D6（仍阻塞）+ 继续收集下一版迭代；`docs/ARCHITECTURE.md` 适用版本 → v0.6.0；`CLAUDE.md` 版本行与 `index.html` 标题页页脚版本 → v0.6.0；重新 `npm run build` 更新 `play.html`（252.6 KB，内联页脚版本号同步）。
- **发布流程**：`release/v0.6.0` → PR 到 `main`（merge commit）→ 在 `main` 打 `v0.6.0` 标签并推送（触发 Release 与 Pages 部署）→ PR 把 `main` 回合并到 `develop`。
- **环境备注**：首次 `npm run check` 遇到机器瞬时卡顿，3 个用例超时（整轮 36 分钟）；单独重跑失败文件 4.3s 通过，随后完整 `npm run check` 7.6s 通过。本机残留一个 12-23 启动的 Vite preview 进程（PID 16056，4174 端口）持有 Vite 8 的 command lock；未结束该进程，而是在 4173 端口用 `--bypass-lock` 启动本次预览供 Playwright 复用，验证后已停止。

### 为什么这样做

- `Unreleased` 已累积 9 项经过单元测试与 E2E 验证的迭代，路线图「推荐顺序」明确将发布 v0.6.0 列为下一步；按期发版能让 `main`、GitHub Release、在线 Pages 与 `v0.6.0` 标签保持一致，同时为下一轮迭代清空 `Unreleased`。
- 未刷新 `docs/screenshots/`：本次仅页脚版本文字变化，截图取景不含页脚（与此前 v0.5.0 发版一致）。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；21 个测试文件 / **221 项**单元测试全绿（7.6s）；覆盖率语句 94.39%、分支 90.29%、函数 96.85%、行 97.19%。
- `npm run build && npm run size`：`play.html` 252.6 KB（gzip 68.5 KB，页脚 `v0.6.0 · MIT License`）；`dist/sw.js` 8 项预缓存（hash `67be2f2689`）；体积预算 3/3 通过——JS 155.2 / 47.9 KB（97% / 92%）、CSS 46.6 / 9.0 KB（83% / 75%）、单文件 252.6 / 68.5 KB（97% / 93%），累计 gzip 125.4 KB。
- `npm run test:e2e`：**22 项**全部通过（1.2m），对生产预览 4173 运行；`curl` 确认线上构建与 `play.html` 页脚均为 `v0.6.0 · MIT License`。发版后核对 GitHub Release 附件、Pages 线上地址与 `package.json` 版本一致。

### 下一步

- D6（TypeScript 7）仍等待 `typescript-eslint` 支持（可关注其 peer 范围是否放开到 `>=7`）；`Unreleased` 已清空，下一轮重新从路线图 / 新想法收集迭代，累积到合适体量再发 `v0.7.0`。

## 2026-12-25 · D9 求解器路径回放对照测试 — 静态求解与真实规则逐步对齐

### 做了什么

- **新增测试（`tests/solver.test.ts`）**：`replays solver paths under real rules with matching cost and steps` 收集 28 个样本——4 个种子（1 / 42 / 123 / 20261225）× 5 个生成扇区（3 / 4 / 6 / 8 / 10，覆盖传送门、压力板联动、闸门、静态干扰区与 13×13 深层棋盘）、2 张教学图与 6 张试炼。求解器把敌人视为静态障碍且不模拟敌人动态行为，因此对每个楼层深拷贝后清空 `enemies`，再调用 `solveFloor(staticFloor, maxSolveHpLoss)`，通过真实 `applyAction` 逐步执行返回路径并断言：到达 `floorClear`、`floor.integrityLost === minHpLoss`、`steps === path.length`、`shardsCollected === shardsTotal`，且 `floorLog[0]` 记录同一层号 / 步数 / 失血。
- **预先核对**：用 `.scratch/solver-replay.ts` 对 8 个种子 × 8 个扇区（3–10）+ 2 张教学图 + 6 张试炼共 72 个样本跑过同样的对照，0 处不一致后才固化为单测。

### 为什么这样做

- 路线图「其他小项」的最后一项：求解器（0-1 BFS 静态模型）与规则引擎（`applyAction`）是两套独立实现，生成器红线（30 种子 × 6 层零兜底且全部可解）完全依赖求解器的判定与真实规则一致。若两者在传送门落点、压力板联动、原地翻转耗次、静态伤害或出口开启条件上出现漂移，生成器测试仍可能通过而实际关卡无法按求解路径通关。该对照测试把这类漂移直接钉死。
- 清空敌人是因为求解器明确不建模故障体寻路、哨兵射击与分裂；保留敌人反而会让测试受动态行为影响而不稳定。静态部分（移动 / 翻转 / 闸门 / 传送门 / 压力板 / 干扰区 / 校验位 / 出口）已完整覆盖。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；21 个测试文件 / **221 项**单元测试全绿；覆盖率语句 94.39%、分支 90.29%、函数 96.85%、行 97.19%。
- 仅新增单元测试，未改动运行时代码 / 界面 / 样式：`play.html` 保持 252.6 KB、体积预算维持 3/3 通过，无需重跑浏览器与 E2E。

### 下一步

- 路线图仅剩 D6（TypeScript 7，等待 `typescript-eslint` 支持）；`Unreleased` 已累积 C5、D7、E6、A7、C6、C7、D8、C8、D9 九项迭代，建议下一步发布 v0.6.0。

## 2026-12-25 · C8 帮助 / 回放快捷键 — `?` / `H`、`R` 与 `Home` / `End`

### 做了什么

- **输入层（`src/ui/input.ts`）**：`InputHandlers` 新增 `onHelp()`、`onReplay()`、`onJump(edge: 'start' | 'end'): boolean`。`keydown` 在 `isTypingTarget`（输入框 / 可编辑区）与 `dialog[open]` 早退之后处理三个新快捷键：
  - `KeyH` 或 `Shift+/`（`?`）→ `preventDefault()` 并调用 `onHelp()`；
  - `KeyR` → 调用 `onReplay()`；
  - `Home` / `End` → 调用 `onJump('start' | 'end')`，仅当返回 `true`（回放消费）时 `preventDefault()`，正常游戏中保留页面滚动。
- **应用层（`src/ui/app.ts`）**：`installInput` 接入 `handleHelpShortcut`（`handleHelpButton()`，标题 / 游戏 / 回放 / 结算 / 帮助通用，对话框打开时忽略）、`handleReplayShortcut`（仅 `screen === 'result'` 且未在回放时调用 `startReplay()`）、`handleReplayJump`（存在回放时 `scrubReplay(0 | 最后一帧)`，否则返回 `false`）。
- **文案**：`help.controls.keysHtml` 中英文补充 `?` / `H` 打开或关闭帮助；`help.controls.replayHtml` 补充结算页 `R` 进入回放与 `Home` / `End` 跳到起点 / 终点；`index.html` 帮助页静态回退文本同步。
- **测试（`e2e/game.desktop.spec.ts`）**：新增「toggles help with ? / H and drives replay from the keyboard」——种子输入框键入 `hr?` 仅进入输入框、不打开帮助；标题页 `?` 与 `H` 均可开 / 关帮助；进入双闸初试后游戏中 `H` 打开帮助（`#help-start-btn` 隐藏）再 `H` 返回且扇区标题不变；通关后在结算页按 `R` 直接进入回放（`第 1 / 11 步` / `起点 · 试炼`），`End` 跳到末帧（`试炼通过 · 结算`、下一步禁用），`Home` 跳回首帧（上一步禁用），`Escape` 退出回放回到结算页。E2E 共 **22 项**。

### 为什么这样做

- 路线图「其他小项」中的帮助 / 回放快捷键：游戏页 / 回放已经有方向键、`Space`、`Enter`、`Esc` 等键盘操作，但打开帮助必须用鼠标点顶栏按钮，结算页进入回放也只能点击按钮；`?` / `H` 是常见的帮助快捷键，`R` 对应「重放本局」，`Home` / `End` 让长回放可以一键跳到首尾。
- 快捷键放在输入层的输入框与对话框早退之后，保证在种子输入框里打 `h` / `r` / `?` 不会误触；`Home` / `End` 采用「处理器返回是否消费」的方式，只在回放中阻止默认滚动，不影响普通页面键盘滚动。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；21 个测试文件 / **220 项**单元测试全绿；覆盖率语句 94.39%、分支 90.29%、函数 96.85%、行 97.19%。
- `npm run build && npm run size`：`play.html` 252.6 KB（gzip 68.5 KB）；`dist/sw.js` 8 项预缓存（hash `a1bbeec4d8`）；体积预算 3/3 通过——JS 155.2 / 47.9 KB（97% / 92%）、CSS 46.6 / 9.0 KB（83% / 75%）、单文件 252.6 / 68.5 KB（97% / 93%），累计 gzip 125.4 KB。
- `npm run test:e2e`：**22 项**全部通过（45.4s），含新快捷键用例（种子输入框防误触、`?` / `H` 帮助开关、`R` 回放与 `Home` / `End` 首尾跳转）以及每日 6 层、试炼、回放、PWA 离线、单文件离线、对比度与语言用例。
- 浏览器实测（生产预览 4173，Playwright 脚本断言全部通过、控制台零报错）：1280×800 种子输入框键入 `hr?` 后输入框值为 `hr?` 且帮助页未打开；失焦后 `Shift+Slash` 打开帮助，中文操作说明含 `? / H 打开或关闭帮助`、回放说明含 `R` 与 `Home / End`，帮助页滚动到操作卡片截图确认排版；`H` 关闭回到标题；进入每日第 1 扇区后按 `R` 不出现回放条、按 `H` 打开帮助（开始按钮隐藏）再 `Shift+Slash` 返回，棋盘棋盘 aria 与进入前一致；英文环境帮助说明为 `? / H toggles help.` 与 `(or press R on the result screen)` / `Home / End jump to the start / end`，无横向溢出；390×844 标题与帮助页 `scrollWidth` 差值 0。已运行 `.scratch/screens.mjs` 刷新 `docs/screenshots/`。

### 下一步

- 按路线图推荐顺序：D6（TypeScript 7）仍被 `typescript-eslint` 阻塞；仅剩「其他小项」：求解器路径回放对照测试。之后可发布 v0.6.0（当前 `Unreleased` 已含 8 项迭代）。

## 2026-12-25 · D8 续玩快照校验补强 — 物品 / 敌人落点、总数一致性与安全整数边界

### 做了什么

- **整数边界**：`core/resume.ts` 的 `isInt` 改用 `Number.isSafeInteger`，所有计数字段、层号 / 尺寸 / 回合数 / 坐标等同步收紧到安全整数范围；新增 `isPositiveInt` 用于敌人与物品 id。
- **敌人落点**：id 必须为正安全整数且唯一；不同敌人不能重叠同一格；敌人不能与玩家重叠；不能落在墙、`void`、闸门或关闭联动闸门上（故障体仍允许经过 / 停在出口格）。保留原有 kind / parity / 越界 / 墙 / void 校验。
- **物品落点**：id 必须为正安全整数且唯一；物品之间不可重叠；必须位于 `floor` 地面格；未收集物品不可与玩家重叠（已收集物品可以留在玩家脚下）。新增 `tileAt()` 读取图块字段。
- **玩家与楼层一致性**：玩家不可站在关闭联动闸门上；`floor.exitOpen` 为真时所有校验位必须已收集；`shardsTotal` / `motesTotal` / `capacitorsTotal` 必须与棋盘实际数量一致（计数在遍历图块 / 物品时同步累计）。
- **测试（`tests/resume.test.ts`）**：新增「rejects invalid enemy and item placements, totals and out-of-range integers」，使用 7×6 测试图（`#S0.g.#`、`#..K..#`、`#a..Ec#`、`#..m..#`）逐项验证：敌人 / 物品 id 为 0、负数、`2 ** 53`，重复格子，压在玩家 / 闸门 / 关闭联动闸门，物品落在墙 / 出口，未收集物品压在玩家，`shardsTotal / motesTotal / capacitorsTotal` 不一致，未集齐校验位却 `exitOpen`，玩家站在关闭联动闸门，`steps / score / turn` 超出安全整数；同时验证合法例外（敌人可停在出口格、已收集物品可留在玩家脚下、校验位全收集后可开启出口）。

### 为什么这样做

- 路线图「其他小项」中的续玩校验补强：这些损坏 / 手工篡改的快照此前可能通过校验并导致不可达物品、重叠敌人（寻路占位异常）、与规则不一致的出口 / 总数显示。游戏内真实快照始终满足上述不变量（生成器与地图 DSL 只把物品放在地面格、敌人只放在可行走格；玩家不能进入关闭联动闸门；出口只在校验位全收集后开启），因此补强不影响任何正常续玩与旧版本兼容字段（`actions` / `modulePicks` / `trialId` / 旧布尔 `bufferUsed`）。
- 使用 `Number.isSafeInteger` 而非 `Number.isInteger` 可一并拒绝超出可精确表示范围的超大整数，避免 `2 ** 53` 一类数值绕过边界检查进入计分与步数显示。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；21 个测试文件 / **220 项**单元测试全绿；覆盖率语句 94.39%、分支 90.29%、函数 96.85%、行 97.19%。
- `npm run build && npm run size`：`play.html` 251.4 KB（gzip 68.1 KB）；`dist/sw.js` 8 项预缓存（hash `31527ef4e3`）；体积预算 3/3 通过——JS 154.3 / 47.6 KB（96% / 92%）、CSS 46.6 / 9.0 KB（83% / 75%）、单文件 251.4 / 68.1 KB（97% / 92%），累计 gzip 124.7 KB。
- `npm run test:e2e`：**21 项**全部通过（2.2m），含续玩快照恢复、清层恢复与模块选择，以及每日 6 层、试炼、回放、PWA 离线、单文件离线、对比度与语言用例。
- 浏览器实测（生产预览 4173，Playwright 脚本断言全部通过、控制台零报错）：向 `localStorage[parity01.run.v1]` 写入一份把故障体放在玩家格上的损坏快照，1280×800 与 390×844 标题页均不显示「继续上局」卡片、无横向溢出；换回合法快照刷新后「继续上局」摘要「自由回路 · 扇区 01 · 得分 0」，点击恢复 HUD「缓冲核心 ×2」与棋盘 aria（`第 1 扇区棋盘…校验位 0/1`）。此次改动不涉及界面 / 样式，未刷新截图。

### 下一步

- 按路线图推荐顺序：D6（TypeScript 7）仍被 `typescript-eslint` 阻塞；其余「其他小项」：求解器路径回放对照测试、帮助 / 回放快捷键。

## 2026-12-25 · C7 对比度可访问性 — 系统高对比偏好、标题预览滤镜与辅助文字对比度

### 做了什么

- **系统高对比偏好（`styles.css`）**：新增 `@media (prefers-contrast: more)` 块——与 `body.high-contrast` 相同的整套高对比变量（纯黑底 / 白墨线 / 亮色语义）、`background-image: none`、`.dialog` 黑底，并为 `#board` 与 `#hero-board-canvas` 加上 `filter: contrast(1.12) brightness(1.12) saturate(1.1)`；无需 JS 或设置开关即可随系统偏好生效。
- **标题页演示棋盘高对比**：`body.high-contrast #board` 滤镜选择器扩展为 `body.high-contrast #board, body.high-contrast #hero-board-canvas`，设置里的「高对比配色」在标题页预览棋盘上同样生效（此前只作用于游戏棋盘）。
- **辅助文字对比度**：纸面 token `--ink-soft: #586058` → `#4b544b`、`--ink-faint: #8a9288` → `#5a635a`；在 `--paper` 上对比度分别为 6.60:1 / 5.23:1，在 `--paper-2` 上为 6.03:1 / 4.78:1，均达到 WCAG AA（≥ 4.5:1）。高对比模式下的 `--ink-soft` / `--ink-faint` 覆盖值不变。
- **文案（`strings.ts` + `index.html`）**：设置面板「高对比配色」说明更新为「加深背景、提亮形态色与边框，弱光或强光下更易辨认；系统的高对比偏好始终生效。」、英文 `Darker backdrop, brighter parity colors and borders for low or harsh light. System contrast preferences always apply.`，与「减少动态效果」的系统偏好说明保持一致。
- **测试（`e2e/game.desktop.spec.ts`）**：设置面板用例新增 `#hero-board-canvas` 滤镜断言；新增桌面用例「honours prefers-contrast preferences and keeps helper text readable」——普通模式下用页面内亮度计算核对 `.trials-note` 与 `.trial-best.is-empty` 相对纸面的对比度均 ≥ 4.5；`page.emulateMedia({ contrast: 'more' })` 后 `body` 背景变 `rgb(0, 0, 0)`、辅助文字变 `rgb(214, 216, 204)`、`#board` 与 `#hero-board-canvas` 滤镜均非 `none`（且 `body` 不带 `high-contrast` 类）；恢复 `no-preference` 后回到 `rgb(234, 236, 228)`。E2E 共 **21 项**。

### 为什么这样做

- 路线图「其他小项」中的对比度可访问性：系统开启高对比 / 强制颜色偏好时，原先只有用户手动打开设置开关才会切换主题；`prefers-contrast: more` 补齐了与 `prefers-reduced-motion` 一致的系统偏好支持。标题页预览棋盘此前遗漏在滤镜选择器外，开启高对比后页面变黑但演示棋盘未增强。
- `--ink-faint` 原值 `#8a9288` 在 `--paper` 上仅 2.69:1，被用于日历日期、空状态「尚未通过 · 暂无记录」、顶栏「音效 关」等真实信息文字；加深到 `#5a635a` 后达到 AA，同时把 `--ink-soft` 略加深以保留两级层次。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；21 个测试文件 / **219 项**单元测试全绿；覆盖率语句 94.28%、分支 90.02%、函数 96.82%、行 97.13%。
- `npm run build && npm run size`：`play.html` 250.8 KB（gzip 67.9 KB）；`dist/sw.js` 8 项预缓存（hash `8f55bc378f`）；体积预算 3/3 通过——JS 153.7 / 47.4 KB（96% / 91%）、CSS 46.6 / 9.0 KB（83% / 75%）、单文件 250.8 / 67.9 KB（96% / 92%），累计 gzip 124.4 KB。
- `npm run test:e2e`：**21 项**全部通过（4.7m），含新增 prefers-contrast / 辅助文字对比度用例、设置用例的双棋盘滤镜与焦点断言，以及每日 6 层、试炼、回放、PWA 离线、单文件离线、语言与移动端用例。
- 浏览器实测（生产预览 4173，Playwright 脚本断言全部通过、控制台零报错）：1280×800 普通模式标题页 `.trials-note` / `.trial-brief` 对比度 6.60、`.trial-best.is-empty` 5.23（颜色 `rgb(75, 84, 75)` / `rgb(90, 99, 90)`，纸底 `rgb(234, 236, 228)`）；设置面板打开「高对比配色」后 `body.high-contrast` 生效、背景 `rgb(0, 0, 0)`、`#board` 与 `#hero-board-canvas` 滤镜均为 `contrast(1.12) brightness(1.12) saturate(1.1)`、对话框黑底；另起 `contrast: 'more'` 上下文，标题页在**无** `high-contrast` 类时同样黑底白字并给两块棋盘加滤镜，进入每日第 1 扇区无横向溢出；英文设置说明为 `… System contrast preferences always apply.` 且无溢出；390×844 普通与 `contrast: more` 均 `scrollWidth` 差值 0、高对比下演示棋盘带滤镜。已运行 `.scratch/screens.mjs` 刷新 `docs/screenshots/`。

### 下一步

- 按路线图推荐顺序：D6（TypeScript 7）仍被 `typescript-eslint` 阻塞；其余「其他小项」：续玩校验补强（物品 / 敌人落点与数值边界）、求解器路径回放对照测试、帮助 / 回放快捷键。

## 2026-12-24 · C6 设置弹窗关闭焦点恢复 — 键盘焦点回到触发按钮

### 做了什么

- **根因**：`App.openSettings()` 在 `showModal()` 前调用 `blurActive()`，`settingsDialog` 的 `close` 监听又调用 `blurActive()`；两处把原生 `<dialog>` 的焦点归还机制清掉，关闭设置（点「完成」或 `Esc`）后 `document.activeElement` 退回 `body`，键盘 / 读屏用户失去位置。
- **修复（`src/ui/app.ts`）**：新增 `settingsReturnFocus: HTMLElement | null`；`openSettings()` 先记录当前焦点元素（非 `body` 的 `HTMLElement`，否则回退 `#settings-btn`）再直接 `showModal()`，由原生对话框把焦点移入首个控件（`#setting-sound`）；`close` 监听改为在 `target.isConnected` 时对该元素 `focus({ preventScroll: true })`，否则回退聚焦 `#settings-btn`，随后清空记录。不再在打开前 / 关闭后 blur。
- **测试（`e2e/game.desktop.spec.ts`）**：现有设置面板用例在点击 `#settings-close` 与按 `Esc` 关闭后各加一条 `expect(page.locator('#settings-btn')).toBeFocused()`。

### 为什么这样做

- 路线图「其他小项」中的可访问性问题：原生 `<dialog>.showModal()` 本会在关闭时把焦点还给打开它的元素，但原先为防误触加的 `blurActive()` 破坏了这一行为；记录并显式恢复触发元素既保留键盘 / 读屏连续性，也不影响输入层对对话框打开期间（`dialog[open]` 早退）的键盘暂停逻辑。
- 关闭后焦点落在顶栏「设置」按钮上：游戏页按 `Space` 仍由 `installInput` 优先解释为原地翻转（`isGameplayActive()` 分支），不会误触重开弹窗；标题页按 Enter / Space 重新打开设置则是标准按钮行为。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；21 个测试文件 / **219 项**单元测试全绿；覆盖率语句 94.28%、分支 90.02%、函数 96.82%、行 97.13%。
- `npm run build && npm run size`：`play.html` 250.0 KB（gzip 67.9 KB）；`dist/sw.js` 8 项预缓存（hash `77876dd935`）；体积预算 3/3 通过——JS 153.6 / 47.4 KB（96% / 91%）、CSS 45.8 / 9.0 KB（82% / 75%）、单文件 250.0 / 67.9 KB（96% / 92%），累计 gzip 124.3 KB。
- `npm run test:e2e`：**20 项**全部通过（1.3m），含设置面板「完成」/`Esc` 关闭后焦点回到 `#settings-btn` 的断言，以及每日 6 层、试炼、回放、PWA 离线、单文件离线、语言与移动端用例。
- 浏览器实测（生产预览 4173，Playwright 脚本断言全部通过、控制台零报错）：1280×800 聚焦 `#settings-btn` 按 `Enter` 打开设置 → 焦点位于 `#setting-sound`；`Esc` 关闭后 `document.activeElement` 为 `#settings-btn`；再次 Enter 打开并点击「完成」关闭后仍回到 `#settings-btn`；进入每日第 1 扇区后打开设置、Esc 关闭，焦点回到 `#settings-btn`，随后按 `Space` 对话框保持关闭且翻转次数 3 → 2（正常原地翻转）；英文环境 Esc 关闭后同样回到 `#settings-btn`；390×844 触屏打开并点「完成」后焦点回到 `#settings-btn`，`scrollWidth` 无横向溢出。

### 下一步

- 按路线图推荐顺序：D6（TypeScript 7）仍被 `typescript-eslint` 阻塞；其余「其他小项」可继续挑选：续玩校验补强（物品 / 敌人落点与数值边界）、求解器路径回放对照测试、`prefers-contrast` 与标题预览高对比、低对比辅助文字、帮助 / 回放快捷键。

## 2026-12-24 · A7 叠加缓冲核心修复 — `bufferUsed` 改为每层吸收计数

### 做了什么

- **根因**：`RunState.bufferUsed` 是布尔值，`absorbDamage` 只判断「本层是否已触发」；选择第二枚缓冲核心后每层仍只吸收一次，与「同类可叠加」的模块规则不一致。
- **规则（`types.ts` / `rules.ts`）**：`bufferUsed` 改为 `number`（本层已消耗的缓冲吸收次数，0 为未触发）。`absorbDamage`：`buffer = countModule(modules, 'buffer')`，当 `buffer === 0 || bufferUsed >= buffer` 时返回 1（正常受伤）；否则 `bufferUsed += 1` 并返回 `Math.max(0, 1 - buffer * bufferDamageReduction)`。于是 N 枚缓冲核心每层可吸收 N 次伤害（基础伤害 1，每枚抵消一次），第 N+1 次恢复正常 −1；`createRun` 初始化为 0，`advanceFloor` 进入新层重置为 0。哨兵、故障体与干扰区伤害都经 `applyDamage`，统一受益；`absorbed` 事件与表现不变。
- **续玩兼容（`resume.ts`）**：`normalizeRunState` 接受旧快照的布尔 `bufferUsed`（`true` → 1、`false` → 0）与新快照的非负整数（原样保留并拒绝负数 / 小数 / 字符串），返回时写回归一化后的值；旧存档可直接续玩。
- **规划器（`e2e/helpers.ts`）**：`stateKey` 直接纳入 `state.bufferUsed` 完整计数（此前布尔化 `? 1 : 0` 会把 1 与 2 合并）。
- **文案**：`MODULES.buffer` 描述改为「每扇区首次受到的伤害 −1；叠加每次多吸收 1 次」（英文 `First damage each sector −1; each stack absorbs once more`）；帮助页（`strings.ts` + `index.html`）与 README 模块表同步为「每扇区首次受到的伤害 −1（最低 0）；叠加选择时每层多吸收 1 次」/ 英文对应；`index.html` 静态回退文本同步。
- **测试**：`tests/rules.test.ts` 更新全部 `bufferUsed` 断言为数字，新增「stacks buffer core so each copy absorbs one more hit per floor」——2 枚缓冲核心连续落入两块干扰区先后吸收（`bufferUsed` 1 → 2，完整度 4/4），第三次受击正常 −1 且不再触发 `absorbed`；跨层重置用例改为 2 枚 / `bufferUsed: 2`。`tests/resume.test.ts` 新增「round-trips stacked buffer usage and normalizes legacy boolean snapshots」（2 枚吸收两次后的快照往返相等、旧布尔 `true` / `false` 归一化），并在非法值断言中补 `-1` / `1.5`。

### 为什么这样做

- 路线图推荐顺序第 2 项：A1 明确「同类可叠加」，但缓冲核心此前因布尔字段导致叠加无收益，是会误导玩家的真实规则缺陷。
- 选「每层多次吸收」而非「从模块池去重」：保持现有 `rollModuleChoices(seed, floorNumber)` 的确定性（每日同图与回放不受影响），也保留模块三选一里「再拿一枚缓冲核心」的选择价值；旧存档通过归一化布尔值无缝兼容，不提升快照版本号。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；21 个测试文件 / **219 项**单元测试全绿；覆盖率语句 94.28%、分支 90.02%、函数 96.82%、行 97.13%。
- `npm run build && npm run size`：`play.html` 249.7 KB（gzip 67.8 KB）；`dist/sw.js` 8 项预缓存（hash `4b4e65d162`）；体积预算 3/3 通过——JS 153.3 / 47.4 KB（96% / 91%）、CSS 45.8 / 9.0 KB（82% / 75%）、单文件 249.7 / 67.8 KB（96% / 92%），累计 gzip 124.2 KB。
- `npm run test:e2e`：**20 项**全部通过（52.7s），含每日 6 层、试炼、回放、PWA 离线、单文件离线、语言与移动端用例；规划器 `stateKey` 改为完整缓冲计数后每日规划仍正常。
- 浏览器实测（生产预览 4173，Playwright 脚本断言全部通过、控制台零报错）：用含 2 枚缓冲核心的续玩快照（7×5 测试图）恢复自由模式；HUD「本局记录 · 模块」显示「缓冲核心 ×2」；连续两次 `→` 落入干扰区，完整度保持 4/4（`bufferUsed` 1 → 2），保存的快照同步更新；第三次 `←` 返回干扰区，完整度降为 3/4、`bufferUsed` 保持 2；另用清层快照进入模块三选一，中文卡片显示「每扇区首次受到的伤害 −1；叠加每次多吸收 1 次」、英文卡片显示 `First damage each sector −1; each stack absorbs once more`；帮助页中英文描述更新，1280×800、英文与 390×844 均无横向溢出（`scrollWidth` 差值 0）。已运行 `.scratch/screens.mjs` 刷新 `docs/screenshots/`（gameplay / title / mobile 截图）。

### 下一步

- 按路线图推荐顺序：D6（TypeScript 7）仍被 `typescript-eslint` 阻塞；可从「其他小项」中挑选，例如设置弹窗关闭焦点恢复、`prefers-contrast` 与标题预览高对比、续玩校验补强（物品 / 敌人落点与数值边界），或继续新玩法迭代。

## 2026-12-24 · E6 第六张试炼「回声哨廊」 — 哨兵视线 × 分裂体 × 闸门

### 做了什么

- **新试炼（`src/core/trials.ts`）**：`TrialId` 新增 `'echo'`，`TRIALS` 末尾追加第 6 张 9×9 手作试炼「回声哨廊 / Echo Watch」（熔金 COPPER 主题，固定种子 7106）：
  ```
  #########
  #S.a#..s#
  #.#.#.#.#
  #.0.#.t.#
  #.#.#.#.#
  #...1...#
  #.#.#.#.#
  #..aq0tE#
  #########
  ```
  含 2 枚校验位（`a`）、3 扇闸门（`0` ×2、`1` ×1）、3 个哨兵（`s` 形态 0 在列 7 / 行 1，`t` 形态 1 在行 3 与行 7）与 1 个分裂体 `q`（形态 1）。
- **解法设计**：最短通关路线 12 步（0 原地翻转、0 失血、击破 2）：起点 `→ → ↓×6` 收集两枚校验位；`→` 击破分裂体 `q`（落点形态 1 匹配），其上方 / 下方是墙、右侧 `0` 闸门不能落子，因此只沿左侧裂变出 1 个形态 0 的故障体；接着 `→` 踩上 `0` 闸门（门格阻断 (6,7) 哨兵 `t` 的视线，因此击破分裂体那一手不会被射击），再 `→` 击破哨兵 `t`；最后一手 `→` 落到出口（出口开启后直接清层）。备选路线经 `1` 闸门与上侧走廊绕行（16 步）静态可解，但列 7 的 `s` 哨兵会在 (7,5) 等落点惩罚同形态玩家，行 3 的 `t` 哨兵封锁 (5,3) / (7,3)。分裂体、两个哨兵与闸门各自承担一条约束，且保持静态求解（把敌人视为障碍）零失血可解。
- **界面**：`styles.css` 的 `.trials-list` 桌面网格由 5 列改为 3 列（6 张卡片排成 2 行 × 3 列），移除等价的 ≤980px 覆写，≤600px 仍为 2 列 × 3 行；`src/content/strings.ts` 的 `title.trials.note` 与 `index.html` 静态说明由 5 张改为 6 张（中英文同步）。`renderTrials` 按 `TRIALS` 自动渲染 6 张卡片，续玩 / 回放 / 分享 / 成就无需额外改动。
- **测试**：`tests/trials.test.ts` 元数据用例改为 6 张（索引 1–6、id / 名称 / 英文名 / 种子唯一），新增「features sentinels and a splitting core in the sixth trial」——核对 9×9、`copper` 主题、敌人顺序 `sentinel:0 / sentinel:1 / splitter:1 / sentinel:1`、3 扇闸门、2 枚校验位，并用 `planFloorClear` 以真实规则通关：`enemiesSpawned` 仅触发一次且 `spawned.length === 1`、2 次击破、0 失血、0 翻转、到达 `floorClear`。E2E 试炼用例断言 `#trials-list .trial-card` 共 6 张并核对「回声哨廊」卡片名称。

### 为什么这样做

- 路线图推荐顺序第 2 项：现有 5 张试炼覆盖了闸门、干扰区 / 电容 / 故障体、传送门、压力板联动与综合机关，但尚未使用分裂体；新增第 6 张以哨兵视线与分裂体为核心，并利用「分裂体邻格是闸门 → 只裂变 1 个子体」的规则组合出新的解题手感。
- 地图先经 `.scratch` 临时脚本逐一验证静态可解性与 `planFloorClear` 规划结果（对比多个候选布局后选定本图）：必须同时满足生成器红线式的「静态零失血可解」与真实规则可通关，且不是单一路线——绕行路线存在但被哨兵惩罚，给玩家留出权衡空间。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；21 个测试文件 / **217 项**单元测试全绿；覆盖率语句 94.27%、分支 89.99%、函数 96.82%、行 97.13%。
- `npm run build && npm run size`：`play.html` 249.4 KB（gzip 67.7 KB）；`dist/sw.js` 8 项预缓存（hash `50a5803709`）；体积预算 3/3 通过——JS 153.1 / 47.3 KB（96% / 91%）、CSS 45.8 / 9.0 KB（82% / 75%）、单文件 249.4 / 67.7 KB（96% / 91%），累计 gzip 123.9 KB。
- `npm run test:e2e`：**20 项**全部通过（4.1m），含试炼用例（6 张卡片、「回声哨廊」卡片、试炼 01 通关与记录）以及每日 6 层、回放、PWA 离线、单文件离线、语言与移动端用例。
- 浏览器实测（生产预览 4173，Playwright 脚本全部断言通过、控制台零报错）：1280×800 标题页 6 张试炼卡片排成 3 列（列宽约 376.7px），`scrollWidth = 1280` 无横向溢出，「回声哨廊」卡片显示 `TRIAL 06` / 简介 / 「尚未通过」/「开始试炼」；点击进入游戏 HUD 为「试炼模式」「试炼 06 · 回声哨廊」「熔金 · COPPER」，棋盘 aria 为 `试炼 6「回声哨廊」棋盘…校验位 0/2`；按 12 步动作通关后弹出 `TRIAL CLEAR · 试炼完成`（+100、步数 12、原地翻转 0、击破敌人 2），结算页 `TRIAL 06 · 回声哨廊`、12 步 / 0 翻转、存档 `progress.trials.echo = { bestSteps: 12, bestFlips: 0 }`，返回标题卡片 `data-cleared="true"` 并显示「最少步数 12 · 最少翻转 0」；390×844 标题页 6 张卡片排成 2 列（162px），`scrollWidth = 390`，点击第 6 张进入游戏无横向溢出；英文（en-US）标题页说明为 `6 handcrafted maps · no modules · tracks best steps and flips`，卡片名 `Echo Watch`，桌面仍为 3 列无溢出。已运行 `.scratch/screens.mjs` 刷新 `docs/screenshots/`。

### 下一步

- 按路线图推荐顺序：D6（TypeScript 7）仍被 `typescript-eslint` 阻塞；下一个小目标建议做「叠加缓冲核心修复」（多次选择缓冲核心目前不产生额外收益，可改为每层多次吸收或从模块池去重），或从「其他小项」里取续玩校验补强 / 设置弹窗焦点恢复。

## 2026-12-24 · D7 教学层同步到 CLI 与平衡报告 — 统一楼层解析 `resolveFloor`

### 做了什么

- **统一解析**：`core/tutorial.ts` 新增 `resolveFloor(seed, floorNumber)`——第 1–2 层返回 `tutorialFloorFor` 的固定教学图，第 3 层起调用 `generateFloor(seed, floorNumber)`；`rules.ts` 的 `buildFloorFor` 改为直接复用（试炼模式仍直接 `generateFloor`），游戏、CLI 与模拟器从此共用同一套楼层解析。
- **楼层预览（`core/floor-view.ts` + `scripts/floor-view.ts`）**：`renderFloorView` 默认经 `resolveFloor` 取实际游玩楼层，第二行新增「来源」标注——教学层显示 `教学层 01 · 闸门与干扰区（每日 / 自由模式固定图，所有种子相同）`，生成层显示 `生成器`；新增 `raw?: boolean` 选项跳过教学层（标注 `生成器（跳过教学层）`），CLI 同步新增 `--raw` 参数与 `--help` 说明。
- **平衡模拟（`core/simulate.ts`）**：`runBalanceSimulation` 改用 `resolveFloor`，第 1–2 层为所有种子共享的固定教学图、第 3 层起按种子生成；`renderBalanceReport` 参数摘要增加教学层说明（按 `floors` 与 `TUTORIAL_FLOOR_COUNT` 生成 `第 1–2 层为…；第 3 层起按种子生成` 或单层 / 不足两层的文案），页脚注明基于 `core/tutorial`（第 1–2 层）、`core/generator` 与 `core/solver`。默认 30 种子 × 6 层基线更新：可解率 100%、兜底 0、失血样本 7.8%（原 8.3%）、平均步数 15.0 → 29.9（原 14.9 → 29.9）、平均翻转 0.0 → 1.3（原 0.2 → 1.3）、平均失血 0.00 → 0.27。
- **测试**：`tests/tutorial.test.ts` 新增 `resolveFloor` 用例（前两层返回教学图、所有种子相同、第 3 层起与 `generateFloor` 一致且随种子变化）；`tests/floor-view.test.ts` 新增第 1–2 层默认预览教学图与 `raw` 跳过教学层用例；`tests/simulate.test.ts` 更新为教学图实际配置（第 1 层内墙 11、闸门 2、干扰格 2、电容 2、校验位 2、数据核 2、步数 15、原地翻转 0；第 2 层内墙 13、闸门 1、干扰格 2、电容 2、故障体 1、校验位 2、数据核 1、步数 15、原地翻转 1）与报告说明断言。

### 为什么这样做

- 路线图推荐顺序第 2 项：游戏实际前两扇区是固定教学图，但 `npm run floor` 与 `npm run report` 直接调用 `generateFloor`，查看第 1–2 扇区得到的不是玩家实际玩的图，平衡报告前两层也与真实开局不符。抽出 `resolveFloor` 后三处共用同一解析，避免再次漂移；`--raw` 保留开发时直接观察生成器原图的能力。
- 模拟器默认即反映真实对局（含教学层），因此基线数字（失血样本占比、平均步数 / 翻转）随之小幅变化；报告显式注明前两层为固定教学图，避免把共享教学图误读为生成器多样性下降。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；21 个测试文件 / **216 项**单元测试全绿；覆盖率语句 94.15%、分支 89.91%、函数 96.42%、行 97.13%。
- `npm run build && npm run size`：`play.html` 249.1 KB（gzip 67.5 KB）；`dist/sw.js` 8 项预缓存（hash `07163e47ab`）；体积预算 3/3 通过——JS 152.7 / 47.1 KB（95% / 91%）、CSS 45.9 / 9.0 KB（82% / 75%）、单文件 249.1 / 67.5 KB（96% / 91%），累计 gzip 123.6 KB。
- `npm run test:e2e`：**20 项**全部通过（4.0m），每日 6 层、试炼、回放、PWA 离线、单文件离线、语言与移动端用例均保持通过。
- CLI 实测：`npm run floor -- --seed 123 --floor 1` 输出 `来源 教学层 01 · 闸门与干扰区…` 与教学图；`npm run floor -- --seed 123 --floor 1 --raw` 输出 `来源 生成器（跳过教学层）` 与生成器原图；`npm run report` 默认 30×6 与 `--seeds 3 --floors 4` 显示教学层说明、更新后的表格与页脚。此次未改界面 / 样式，未做额外的开发服务器视觉检查；E2E 已覆盖生产构建的真实浏览器流程。

### 下一步

- 按路线图推荐顺序：D6（TypeScript 7）仍被 `typescript-eslint` 阻塞；下一个小目标建议做「第六张试炼（哨兵 / 分裂体主题）」，或「叠加缓冲核心修复」（多次选择缓冲核心目前不产生额外收益）。

## 2026-12-24 · C5 语言切换一致性修复 — 覆盖层切换语言后的界面同步与种子保留

### 做了什么

- **帮助页 / 回放切换语言后返回界面不同步（真实 bug）**：此前 `toggleLanguage()` 只在 `screen === 'title' | 'game' | 'result'` 时刷新动态文案，在帮助页或回放中切换语言时只更新静态 `data-i18n` 标记；`closeHelp()` 与 `exitReplay()` 仅调用 `showScreen(...)` 切回原界面，导致 HUD（模式 / 扇区 / 主题 / 模块 / 翻转提示 / 棋盘 aria-label）、清层与模块三选一面板、回放控制条以及结算页标题 / 副标题 / 评级 / 统计 / 按钮停留在旧语言，与已切换的静态标签混杂。修复：抽出 `refreshGameView()` 统一处理游戏中（含回放帧 `updateGameUi` + `updateReplayControls`）与清层 / 模块面板刷新；`closeHelp()` 按来源调用 `refreshGameView()` 或 `showResult()`；`exitReplay()` 改为经 `showResult()` 重新渲染结算页（`recordResultIfNeeded()` 幂等）。仍处于显示中的进场横幅也会在刷新时按新语言重算文字（抽出 `floorBannerText(state)`）。
- **标题页切换语言清空已输入的自定义种子（真实 UX bug）**：`renderTitle()` 每次都会重置 `#seed-input`，而 `toggleLanguage()` 在标题页会调用 `renderTitle()`；把重置移到 `showTitle()`（只在进入标题页时清空），标题页切换语言或 `resumeRun()` 失败重绘都不再丢失输入。
- **剩余双语遗漏**：`ui/i18n.ts` 新增 `data-i18n-content` 处理，`index.html` 的 `<meta name="description">` 挂上 `doc.description` 键并随语言同步；棋盘画布的 `EXIT` / `LOCK` 硬编码改为 `fx.exit` / `fx.lock`（中文「出口 / 锁定」，并顺带把 `drawExit` 遮蔽 `t` 的时间参数改名为 `time`）；帮助页中文触屏说明补上「环境音」，`help.modes.title` 由「两种回路 / Two run types」改为「回路模式 / Run modes」（该小节实际列出每日、自由与教学扇区）。
- **测试**：`tests/strings.test.ts` 补充 `fx.exit / fx.lock / doc.description / help.controls.touchHtml / help.modes.title` 断言；`e2e/game.desktop.spec.ts` 的 `PARITY//01 language` 新增第 3 项用例「keeps overlays and typed seeds in sync when switching language mid-flow」——标题页输入种子后两次切换语言保留输入与 meta description 同步；在每日游戏打开帮助并切到中文，Esc 返回后 HUD 模式 / 扇区 / 主题 / 模块 / 翻转提示与棋盘 aria-label 均为中文；试炼通关后进入回放切到英文，控制条即时变为 `← Prev` / `Start · Trial` / `Step 1 / 11`，退出回放后结算页眉题、标题与四个按钮均为英文。E2E 共 **20 项**。

### 为什么这样做

- 路线图推荐顺序中的 D6（TypeScript 7）仍被 `typescript-eslint`（peer `typescript <6.1.0`）阻塞；按手册「有更紧急的真实 bug 可以先修 bug」，今天先修并行审计发现的两处真实的语言切换 bug 并补齐剩余双语缺口。它们直接影响中英双语玩家的日常体验（在帮助中切语言后 HUD / 结算页半中半英、误触语言按钮清空种子），而且修复范围集中、可以端到端验证。
- 刷新逻辑收敛到一个 `refreshGameView()` 并在 `closeHelp()` / `exitReplay()` 复用，避免今后再出现「返回时忘了刷新」的分支遗漏；`showResult()` 已有 `resultRecorded` 幂等保护，退出回放时重走它比手写局部刷新更可靠。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；21 个测试文件 / **214 项**单元测试全绿；覆盖率语句 94.14%、分支 89.88%、函数 96.41%、行 97.12%。
- `npm run build && npm run size`：`play.html` 249.1 KB（gzip 67.5 KB）；体积预算 3/3 通过——JS 152.7 / 47.1 KB（95% / 91%）、CSS 45.9 / 9.0 KB（82% / 75%）、单文件 249.1 / 67.5 KB（96% / 91%），累计 gzip 123.6 KB。
- `npm run test:e2e`：**20 项**全部通过（2.6m，含新增语言同步用例 8.6s）；既有每日 6 层、试炼、回放、PWA 离线、单文件离线、设置与移动端用例全部保持通过。
- 浏览器实测（开发服务器，Playwright 脚本 30 项断言全部通过、控制台零报错）：1280×800 英文起始 → 标题页输入 `abc123` 两次切换语言种子保留、meta description 同步中英文；每日开局后打开帮助切中文并 Esc 返回，HUD「每日回路 / 扇区 01 / 06 / 深空 · SPACE / 未装配 / 本扇区剩余翻转：3 次」与棋盘 aria-label 全部中文，截图确认画布锁定格显示「锁定」；试炼通关后在回放中切英文，控制条即时 `← Prev` / `Start · Trial` / `Step 1 / 11`，退出回放后结算页 `TRIAL 01 · Twin Gates` / `Trial cleared` / `Try again` / `Replay run` / `Copy result` / `Back to title` 全英文；390×844 触屏上下文标题页与游戏页 `scrollWidth = 390` 无横向溢出、种子保留、帮助返回后 HUD 切回英文且进场横幅同步为 `TUTORIAL 01 · Gates & Hazards`。

### 下一步

- 按路线图推荐顺序：D6 仍等待 `typescript-eslint` 支持 TypeScript 7；建议接下来做「教程层同步到 CLI 与平衡报告」（`floor-view.ts` / `simulate.ts` 仍直接调用 `generateFloor`，第 1–2 层显示的不是游戏实际使用的教学图），随后可考虑第六张哨兵 / 分裂体主题试炼与叠加缓冲核心修复（详见 `docs/ROADMAP.md` 推荐顺序）。

## 2026-12-24 · C4 PWA / 离线可玩 — 安装到桌面与 Service Worker 预缓存

### 做了什么

- **图标与 manifest**：用 Playwright 渲染脚本以新 0/1 印刷标生成 `icon-192.png`、`icon-512.png`、`icon-maskable-512.png`（更大安全边距）、`apple-touch-icon.png`（180），并重绘 `public/favicon.svg`；新增 `public/manifest.webmanifest`（名称 / 简介 / `lang: zh-CN` / 相对 `start_url` 与 `scope: './'` / `display: standalone` / `background_color` 与 `theme_color: #eaece4` / 4 个图标条目）。`index.html` head 增加 `<link rel="manifest">` 与 `<link rel="apple-touch-icon">`（相对路径适配 GitHub Pages 子路径）；Vite 自动把 `public/` 复制到 `dist/`。
- **Service Worker 生成 `scripts/make-sw.mjs`**：在 `make-standalone` 之后运行，扫描 `dist/`（排除 `sw.js`、`play.html`；当 `dist/index.html` 含 `standalone-build` 标记时也排除不再被引用的 `assets/`），以所有预缓存文件路径 + 内容的 SHA-256 前 10 位生成缓存名 `parity01-<hash>` 与列表 `['./', ...8 files]`（`index.html`、`manifest.webmanifest`、5 个图标）。生成的 `dist/sw.js`：install `cache.addAll` + `skipWaiting()`；activate 删除旧 `parity01-*` 缓存 + `clients.claim()`；fetch 忽略非 GET 与跨源，导航请求 network-first（成功时覆盖缓存 `index.html`，离线回退缓存 `index.html` / `./`），其余静态资源 cache-first 并在在线拿到后写入运行时缓存。`package.json` 的 `build` 追加 `&& node scripts/make-sw.mjs`。
- **注册（`src/main.ts`）**：`registerServiceWorker()` 仅在 `import.meta.env.PROD`、`'serviceWorker' in navigator` 且协议为 `http:` / `https:` 时，在 `load` 事件后注册 `./sw.js`，失败静默忽略；开发服务器不注册（避免缓存干扰），`file://` 打开单文件也不注册。
- **测试**：新增桌面 E2E「serves a web app manifest and keeps playing offline through the service worker」——校验 manifest / apple-touch-icon 链接、manifest 关键字段与全部图标可访问、`navigator.serviceWorker.ready` 且 `controller` 接管、`parity01-*` 缓存包含 `index.html` / manifest / 图标，随后 `context.setOffline(true)` 刷新页面仍显示标题页并进入每日第 1 扇区移动一步，最后恢复在线；E2E 共 19 项。

### 为什么这样做

- 路线图推荐顺序第二项 C4：项目已有单文件 `play.html` 可离线，但线上版本没有可安装性与断网刷新能力。加入 manifest + Service Worker 后，桌面 / 移动浏览器可以「安装应用」，首次打开后断网也能继续玩；同时保留单文件 `file://` 离线路径，两者互不依赖。
- 预缓存列表用 `make-sw` 在构建末尾自动生成而不是手写：`dist/index.html` 是内联单文件，缓存名带内容哈希可在每次发版后自动淘汰旧缓存；只缓存 8 个实际需要的文件（不含冗余 `assets/` 与 `play.html`），离线安装体积最小。
- 导航走 network-first 保证在线时总能拿到新版本，离线时回退缓存；图标资源 cache-first。仅在 http(s) 生产环境注册，避免 `vite dev` 的 HMR 被 SW 缓存，也避免 `file://` 单文件尝试注册。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；21 个测试文件 / **214 项**单元测试全绿；覆盖率语句 94.14%、分支 89.88%、函数 96.41%、行 97.12%。
- `npm run build && npm run size`：`play.html` 248.4 KB（gzip 67.4 KB）；`dist/sw.js` 生成 8 项预缓存（hash `0323437d2e`）；体积预算 3/3 通过——JS 152.0 / 46.9 KB（95% / 90%）、CSS 45.9 / 9.0 KB（82% / 75%）、单文件 248.4 / 67.4 KB（96% / 91%），累计 gzip 123.3 KB。
- `npm run test:e2e`：**19 项**全部通过（3.1m）；新 PWA 用例单独运行 4.0s 通过，完整套件确认 manifest / 图标 / SW 缓存与断网刷新均可工作，既有离线单文件、每日 6 层、试炼、回放、语言与移动端用例全部保持通过。

### 下一步

- 路线图只剩 **D6 升级 TypeScript 7**（等待 `typescript-eslint` 支持）；当前 `Unreleased` 已包含 14 项迭代，建议近期从 `develop` 切 `release/v0.5.0` 发版到 `main` 并触发 Release / Pages 更新。

## 2026-12-24 · C3 英文界面（第 3 步，C3 完成）— 结算页、回放、分享与浮字双语

### 做了什么

- **文案核心（`content/strings.ts`）**：新增约 120 个键——`result.*`（眉题、四种标题、八种副标题分支、评级标签 / 层芯片、新成就、试炼统计、统计表、种子 / 模块、按钮、复制提示）、`replay.*`（区域 / 滑块 aria、步数、valuetext、播放 / 暂停 / 重播、上一 / 下一步、退出、十一种步骤文案与五种动作）、`rating.detail`、`share.*`（试炼 / 每日 / 自由三种文本块）、`fx.*`（传送 / 联动开启 / 出口解锁 / 缓冲 / 击破 / 分裂 / 湮灭 / 抵消）与 `toast.copied / copyFailed`。
- **核心纯函数**：`formatGradeDetail(rating, lang = 'zh')`、`formatReplayFrame(frame, lang = 'zh')`（动作、扇区、装配模块、试炼文案全本地化；英文模块名取 `nameEn`）、`buildShareText(state, lang = 'zh')`（试炼 / 每日 / 自由、评级、每层评价、模块列表）均接受可选语言参数且默认中文，既有调用与单测不变；`formatModuleList` 传入 `lang`。
- **渲染器浮字**：`Renderer` 新增 `language` 字段与 `setLanguage(lang)`，八处 `particles.text` 改用 `t(this.language, 'fx.*')`；`App.applyLanguage()` 同步主棋盘与标题页预览两个渲染器；`stepPreview()` 现在也会调用 `previewRenderer.handleEvents(events, next)`，标题页演示通关时出现收集 / 传送 / 出口解锁等浮字与粒子。
- **结算页（`index.html` + `ui/app.ts`）**：静态标记加上 `result.*` 的 `data-i18n*`（评级标题、试炼统计标签、新纪录、最终得分、六项统计 dt、按钮），`showResult()` 全量改用 `t(lang, …)` 与 `localized()` 生成眉题 / 标题 / 副标题（试炼、每日、自由及各种失败 / 新纪录分支）、评级拆解与层芯片 title / aria、新成就（英文名称与描述）、种子与模块行（改用 DOM 构建而非 innerHTML）、「再试一次 / 再挑战 / 再来一局」与复制按钮；`handleCopy()` 复制当前语言文本并本地化 `Copied / Copy failed` 与 toast；`toggleLanguage()` 在结算页重新调用 `showResult()`，在回放中刷新 `updateReplayControls()`。
- **回放控制条**：`#replay-bar` 区域 / 滑块 aria 与上一步 / 下一步 / 退出按钮接入 `data-i18n*`；`updateReplayControls()` 输出 `Step X / N`、本地化步骤说明、valuetext、播放 / 暂停 / 重播文案与 aria。
- **测试**：`tests/rating.test.ts`、`tests/replay.test.ts`（含英文动作 / 模块 / 试炼帧）、`tests/share.test.ts`（新增英文试炼 / 自由 / 每日用例，使用独立 `makeFloor` 避免共享对象污染）、`tests/strings.test.ts` 补充英文断言；E2E `PARITY//01 language` 新增「英文试炼结算、复制战绩与回放控制条」用例（从标题页实时演示进入试炼 01、通关、核对 9 步 / 新纪录 / Spotless / 四个按钮 / 剪贴板文本 / 回放计数器与标签并步进一帧），E2E 共 18 项。

### 为什么这样做

- 路线图 C3 的最后一步：此前标题、游戏内与帮助已双语，但结算 / 回放 / 分享 / 浮字仍是中文，英文玩家通关后会掉回中文。这一步把剩余所有用户可见文案统一收进 `strings.ts` 并用可选 `lang` 参数保持全部既有中文函数签名与测试兼容。
- 结算页与回放是信息密度最高的界面（评级、统计、按钮、回放步骤），专门加了一条英文端到端用例，真实走「实时演示 → 试炼通关 → 复制 → 回放」验证而不是只测函数。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；21 个测试文件 / **214 项**单元测试全绿；覆盖率语句 94.14%、分支 89.88%、函数 96.41%、行 97.12%。
- `npm run build && npm run size`：`play.html` 248.0 KB（gzip 67.2 KB）；体积预算 3/3 通过——JS 151.9 / 46.8 KB（95% / 90%）、CSS 45.9 / 9.0 KB（82% / 75%）、单文件 248.0 / 67.2 KB（95% / 91%），累计 gzip 123.0 KB。
- `npm run test:e2e`：**18 项**全部通过（2.3m）；新用例验证英文清层 `Trial cleared` / `View results`、结算 `TRIAL 01 · Twin Gates` / `Trial cleared` / `Trial 01 cleared · 9 steps` / `best 9 steps` / `New best` / `NEW ACHIEVEMENTS` / `Spotless` / 四个英文按钮、复制文本 `PARITY//01 · Trial 01 · Twin Gates` 与按钮回退、回放 `Step 1 / 11` / `Start · Trial` → `Step 2 / 11` / `Move down · Sector 01` / `← Prev` / `Next →` / `Exit replay` / `Play`。
- 浏览器实测（开发服务器，英文）：试炼 01 结算页全部标签与按钮英文；结算页点 `#lang-btn` 即时切回中文（`试炼通过` / `TRIAL 01 · 双闸初试` / `再试一次` 等）再切回英文；回放控制条英文 `Step 1 / 11` / `Start · Trial` / `Play`，播放后切换为 `Pause` / `Pause replay`，截图确认回放条与纸面风格一致；控制台无报错。

### 下一步

- **C4 PWA / 离线可玩**：`manifest.webmanifest`、0/1 新图标、Service Worker 预缓存与离线 E2E；之后 **D6 升级 TypeScript 7**（等 typescript-eslint）或准备 `v0.5.0` 发布。

## 2026-12-23 · E5 视觉再设计 — 印刷海报风 + 标题页实时演示棋盘

### 做了什么

- **重新定方向**：先读了 `anthropics/skills` 的 `frontend-design`、`vercel-labs/agent-skills` 的 `web-design-guidelines` 以及 GitHub 上 `taste-skill` / `hallmark` 等反模板化规则，对照发现 E4 虽已统一字号，但仍踩中多数“AI 默认”特征：深色近黑 + 亮色强调、等宽小标签、全大写眉题、按钮 `→`、一模一样的圆角卡片、大标题 + 卡片栈首屏。这轮改为按题目本身（主机深处的 0/1 比特解谜）做**印刷海报 / 操作手册 + 真实游戏演示**的方向。
- **重写 `src/styles.css`**：
  - 配色：冷调浅纸底 `--paper #EAECE4` + 32px 淡墨网格；纸面 `--paper-2 #DFE3D7` / `--paper-3 #CBD1C1`；墨黑 `--ink #131713` / `--ink-soft #586058` / `--ink-faint #8A9288`；双强调色蓝 `--blue #1F3FE0` 与橙 `--flame #FF5A2B`；圆角统一 `2px`；仅棋盘预览框、游戏棋盘、清层 / 模块弹层、结算卡与对话框带硬边偏移阴影（`6–8px` `var(--ink)`），其余为 1.5–2px 墨线边框。
  - 双套语义值：纸面使用同色相深墨值（0 `#07857B`、1 `#BF650A`、危险 `#D22A52`、出口 `#4A8210`、传送门 `#6642D8`、联动 `#2857C7`），Canvas 保留亮色原值，暗色 NEXT 面板以 `--ink-panel / --on-ink` 与 `--zero-bright / --one-bright / --exit-bright` 显示亮色 0/1。
  - 字体：`--font-display`（Bahnschrift）负责字标、Logo 数字、大号分数与 NEXT 数字；新增 `--font-serif`（Songti SC / Noto Serif CJK SC / SimSun）负责中文标语、标题与卡片 / 弹窗标题；系统无衬线负责正文与控件；等宽只用于数值 / 种子 / 按键 / 代码。9 级字号 token 调整为 12 / 13 / 15 / 19 / 24 / 32 与 `--text-title` / `--text-num` / `--text-hero`。
  - 去模板化：`.mode-kicker` 装饰眉题全部隐藏（只保留 `#clear-kicker` / `#result-kicker` 做成带边框印章）；按钮 `.btn-arrow` 隐藏、主按钮改为墨黑实心块（hover 变蓝）、`btn-block` 居中；移除了规则条里的无意义 01/10/11 序号，改为彩色方块 + 三栏细线；帮助三步的 01/02/03 是真实顺序，改成蓝色 / 橙色 / 绿色大号 DIN 数字；结算统计改为印刷表格网格；`body` 网格、纸色 / 墨线 / 硬阴影替代一切渐变、模糊与发光。
  - 布局：`.title-inner` 改为网格区域 `hero | stage` / `modes` / `trials` / `foot`；每日 / 自由卡片并排（蓝色 / 橙色 8px 顶条），成就卡片横跨两列；≤980px 单列（hero → 实时演示 → 模式 → 试炼 → 页脚）；游戏页 HUD / 侧栏 / 弹层 / 结算 / 帮助 / 对话框全部按新风格重做；高对比模式整体反转为纯黑底白线亮色语义并保留棋盘滤镜。
- **标题页实时演示棋盘**：`index.html` 在 hero 与 modes 之间新增 `.hero-stage`（`#hero-board-canvas`、`.hero-live` 实时演示徽章、`.hero-cap` 说明与 `#hero-try` 「试玩这一关」按钮）；`App` 构造第二个 `Renderer` 绑定该画布，新增 `startPreview / stepPreview / restartPreview / stopPreview`：用 `createRun({ mode:'trial', trialId:'gates' })` 与 `solveFloor(...).path`（`down, wait, down, right×4, down×2`，9 步含翻转与出口解锁）按 620ms / 760ms 步进并循环，通关停 1.9s 重置；`showScreen` 非 title 时停表停渲染、`showTitle` / 构造时启动；`reducedMotion` 设置或系统偏好下只显示静态首帧；`#hero-try` 调 `startTrial('gates')`；切换语言时演示文案与 aria 随 `data-i18n*` 更新。新增 5 个 `title.preview.*` 双语键。
- **其他**：`render/theme.ts` 的 `FONT_DISPLAY` 回到 Bahnschrift / DIN 栈；`index.html` `theme-color` 改为 `#eaece4`；`styles.css` 补上 `--exit-bright`（模块三选一图标在黑底上可见）；`.lede` 宽度调至 36em 消除中文孤字换行。E2E 离线背景色断言更新为 `rgb(234, 236, 228)`，新增「starts the live demo trial from the title preview」用例（共 17 项）。用 Playwright 脚本重新生成 `docs/screenshots/` 5 张截图；README、`ARCHITECTURE.md`、`ROADMAP.md`（新增 E5）、`CHANGELOG.md`、`CLAUDE.md` 同步。

### 为什么这样做

- 用户两次反馈：字号混乱、设计“太 AI”“完全没有让人有兴趣”。前端设计 skill 的反面清单几乎逐条命中 E4：暗底亮字、等宽小标签、全大写眉题、`→` 按钮、相同圆角卡片、大标题 + 卡片栈。仅换配色救不了“模板感”，需要换的是**身份**：用有出版物质感的纸 / 墨 / 双色印刷语言替代暗色 SaaS，并让首屏出现只有这个游戏才有的东西——真正在自动游玩的棋盘。
- 实时演示使用现有 `Renderer` 与核心 `solveFloor`，几乎零新渲染代码，却把标题页从静态表单变成活的游戏画面；同时把 `#hero-try` 做成进入试炼 01 的最短路径。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；21 个测试文件 / **213 项**单元测试全绿；覆盖率语句 94.13%、分支 89.86%、函数 96.41%、行 97.11%。
- `npm run build && npm run size`：`play.html` 238.3 KB（gzip 65.6 KB）；体积预算 3/3 通过——JS 143.4 / 45.5 KB（90% / 88%）、CSS 45.9 / 9.0 KB（82% / 75%）、单文件 238.3 / 65.6 KB（92% / 89%），累计 gzip 120.1 KB。
- `npm run test:e2e`：**17 项**全部通过（1.1m）；新增实时演示用例确认画布可见且 > 200px、`实时演示` 徽章与 `试炼 01 · 双闸初试` 文案、点击 `#hero-try` 直接进入试炼 01（步数 0 / 翻转 3）；离线单文件新背景色、高对比滤镜、移动端无溢出与 NEXT 顺序、英语切换等全部通过。
- 浏览器实测（开发服务器）：1280×800 中文 / 英文标题页（网格纸底、Bahnschrift 字标、宋体标语、实时演示棋盘实际推进到第 6 步、蓝 / 橙顶条模式卡）、标题下半（成就双列、5 张试炼卡、页脚）；每日第 1 扇区游戏页（纸面 HUD、墨框棋盘 + 硬阴影、黑色 NEXT 面板亮色 0/1、纸面统计 / 图例）、清层印章卡、模块三选一（修正 `--exit-bright` 后亮绿图标可见）、结算页（印章眉题、宋体标题、蓝色大分数、表格化统计）、帮助页（三色大序号）、设置弹窗；390×844 中文顶栏单行 51px、英文两行 93px，标题页与游戏页 `scrollWidth = 390`，实时演示棋盘 330px 且 `next` 在棋盘上方，高对比模式黑底白线正常，`#hero-try` 进入试炼后 `previewActive = false` 且回到标题恢复；控制台无报错。

### 下一步

- 回到路线图：**C3 第 3 步**（结算页与回放 / 分享 / 评级 / 渲染器浮字本地化），随后 C4 PWA / D6 TypeScript 7。
- 若还想继续打磨视觉，可考虑为 `favicon.svg` / PWA 图标换成本轮 0/1 方块标记，并给标题页演示加可暂停/切换其它试炼的控件。

## 2026-12-23 · E4 视觉系统重做 — 统一字号层级，去掉模板化的“AI 味”界面

### 做了什么

- **重写 `src/styles.css`**：以“终端操作手册”为方向重建整套样式，保留全部类名、布局结构与 JS 状态类（`.is-*`、`body.reduce-motion`、`body.high-contrast`、`body.replay-active`、`body.is-scrolled` 等）。
  - **字号体系**：把原来 38 种零散字号（8 / 8.5 / 9 / 9.5 / 10 / 10.5 / 11 / 11.5 / 12 / 12.5 / 13 / 13.5 / 14 / 16 / 17 / 19–26 / 29–44 与 8 个不同的 clamp）收敛为 9 级 token：`--text-xs 12px`、`--text-sm 13px`、`--text-base 15px`、`--text-lg 18px`、`--text-xl 22px`、`--text-2xl 28px`、`--text-title clamp(28px,4vw,38px)`、`--text-num clamp(32px,4.6vw,44px)`、`--text-hero clamp(52px,8.4vw,104px)`；局部仅保留 logo 数字（em）、`kbd`（em）与移动端 logo 覆盖。现在样式表中除 3 个 em 与 1 个移动端 logo clamp 外，所有 `font-size` 都引用 token。
  - **字体角色**：`--font-display` 改为与 `--font-body` 相同的系统 UI 无衬线栈（标题不再混用窄体 + 宽字距）；`--font-mono` 只用于数值、种子、按键、代码与结算码；新增 `--font-logo`（Bahnschrift）仅用于 `.logo` 与 `.brand-text`；`render/theme.ts` 的 `FONT_DISPLAY` 同步为界面同款无衬线栈，画布数字 / 浮字与页面统一。
  - **配色与材质**：暖炭色背景 `--bg #121410`、扁平表面 `--surface #191c17` / `--surface-2 #22261f` / `--surface-3 #2c3128`、暖纸色文字 `--text #ece8dc` / `--muted #a8a497` / `--dim #777468`、细线 `--line` / `--line-strong`；语义色（0 / 1 / 危险 / 出口 / 传送门 / 联动）hex 与高对比覆盖保持不变。去掉全部玻璃模糊（13 处 `backdrop-filter`）、面板 / 按钮 / 徽章渐变、发光 `box-shadow` 与 `text-shadow`、CRT 扫描线（`body::after`）与氛围光（`body::before`）、巨型描边 `0/1` 背景字（`.title-bg` 隐藏）、卡片顶部渐变饰条与圆点光晕；胶囊按钮 / 标签改为 6–10px 小圆角，仅开关轨道与滚动条保留全圆。
  - **组件重做**：顶栏改为文字按钮 + 细线；主按钮改为暖纸色实心块（`#ece8dc` 底、深色字），次按钮 / 幽灵 / 危险均为透明底细边框；标题页规则条改为三段式细线表格，模式卡片内的统计项改为顶部细线行；日历 / 成就 / 试炼 / 侧栏图例 / 结算统计统一为扁平细线块；`.mode-kicker` 保持唯一的等宽小标签；`#ambient` 画布、`.title-bg`、`.scanlines` 在 CSS 中停用。CSS 由 50.0 KB 降到 44.4 KB。
- **停用旧版氛围背景动画（`ui/app.ts`）**：移除 `AmbientBackground` 的导入、字段、构造与 `applySettings` 调用，隐藏的 `#ambient` 画布不再在后台每帧重绘；`render/ambient.ts` 模块文件暂保留未删除。JS 由 144.6 KB 降到 141.3 KB。
- **测试、截图与文档**：离线 E2E 的 `body` 背景色断言从 `rgb(5, 8, 15)` 更新为 `rgb(18, 20, 16)`；用 Playwright 脚本按新样式重新生成 `docs/screenshots/` 的 title / gameplay / help / mobile-title / mobile-game 五张截图；README、`ARCHITECTURE.md`（新增“视觉系统与多语言”小节）、`ROADMAP.md`（新增 E4 并标记完成）、`CHANGELOG.md`（`[Unreleased]` 新增 `### Changed`）、`CLAUDE.md`（UI 约定改为新设计 token 与字体规则）同步。

### 为什么这样做

- 用户反馈：界面“各种大小不一的字看得很烦”“很多地方的设计太 AI 了”。审计后确认原样式表有 38 种字号、13 处毛玻璃、32 处阴影、11 处胶囊圆角，以及典型的深蓝底 + 霓虹渐变 + 扫描线 + 大写宽字距微标签组合。
- 直接用新设计系统重写样式表而不是继续叠加补丁：既彻底清掉零散字号与模板化装饰，又把 CSS 体积压小 11%；暖炭 / 纸白 / 细线的操作手册风格更贴合“主机深处的一枚比特”这一主题，也让界面与 Canvas 棋盘各自承担清晰的视觉角色（棋盘是唯一的彩色“屏幕”）。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；21 个测试文件 / **213 项**单元测试全绿；覆盖率语句 94.13%、分支 89.86%、函数 96.41%、行 97.11%。
- `npm run build && npm run size`：`play.html` 234.1 KB（gzip 64.6 KB）；体积预算 3/3 通过——JS 141.3 / 44.9 KB（88% / 86%）、CSS 44.4 / 8.6 KB（79% / 72%）、单文件 234.1 / 64.6 KB（90% / 87%），累计 gzip 118.1 KB。
- `npm run test:e2e`：**16 项**全部通过（32.9s）；离线单文件用例验证新背景色与棋盘移动，高对比 / 减少动态、移动端无横向溢出与 NEXT 卡片顺序、英语切换等全部通过。
- 浏览器实测（开发服务器）：1280×800 中文标题页（暖炭底、扁平卡片、纸白主按钮、三段式规则条）、每日第 1 扇区游戏页（HUD 12px 标签 / 15px 数值、NEXT 卡片、本局记录、图例统一 13px）、清层面板与模块三选一、结算页（S 评级徽章、新成就、统计网格、得分）、帮助页、设置弹窗；英文标题 / 游戏 / 模块面板同样正常；390×844 中文顶栏单行 57px、英文两行 99px，标题页与游戏页 `scrollWidth = 390`，设置弹窗 354×646 完整可见，触屏方向键与 Flip 键正常；控制台无报错（中途的 `AmbientBackground` 报错来自分步编辑时的 HMR 中间态，最终构建干净）。

### 下一步

- 回到路线图：**C3 第 3 步**（结算页、回放控制条与步骤文案、分享 / 评级文案、渲染器浮字），随后 C4 PWA / D6 TypeScript 7。
- 新截图已更新，可在 README 预览新视觉；如后续想换色或加纸纹质感，所有色值已集中到 `styles.css` 顶部的 token。

## 2026-12-23 · C3 英文界面（第 2 步）— 游戏界面、HUD、清层 / 模块与核心名称双语

### 做了什么

- **游戏界面静态文案（`index.html`）**：`#screen-game` 全部接入 `data-i18n*`——HUD 标签（得分 / 完整度 / 翻转 / 校验位）、退出按钮、棋盘 aria、模块面板（标题 / 说明 / 按键提示）、触屏方向键 aria 与「翻转」文字、NEXT 卡片（行动后翻转 / 当前 / 下一次落点 / 规则说明）、本局记录（数据核 / 电容格 / 击破敌人 / 步数 / 模块）、侧栏 11 条图例（`game.legend.*Html`）、形状编码说明（复用 `help.board.shapeNoteHtml`）、键盘提示（3 条含 `<kbd>` 的 HTML）。回放控制条暂留第 3 步。
- **游戏内动态文案（`ui/app.ts`）**：`updateGameUi` 全部走 `t()`（模式胶囊 `Daily Run` / `Trial` / `Replay · …`、扇区 / 试炼标签、主题 `${nameEn} · CODE`、完整度 aria、模块列表 `formatModuleList(state.modules, lang)`、剩余翻转、翻转按钮 aria、棋盘 `aria-label`）；`showClearOverlay` 拆为 `updateClearOverlayText` + 显示逻辑（试炼 / 终层 / 普通扇区标题、说明、下一步按钮与按键提示）；模块三选一选项名 / 描述 / aria；阻挡（闸门 / 联动闸门 / 敌人 / 翻转耗尽 / 墙）、出口锁定与解锁提示；种子非法与无法续玩 toast；`showFloorBanner` 使用英文教学标题与试炼名。
- **切换语言即时刷新**：`toggleLanguage()` 在游戏界面时用当前状态（或回放帧状态）刷新 HUD，并在 `floorClear` 时刷新清层文案；若模块三选一面板已打开则重建选项并保留面板状态。
- **核心内容英文**：`ModuleDef` 新增 `nameEn` / `descriptionEn`（Stabilizer / Pulse Capacitor / Data Greed / Hunter Protocol / Buffer Core），`formatModuleList(modules, lang = 'zh')` 支持英文与 `None`；`TutorialDef` 新增 `titleEn` / `briefEn`（Gates & Hazards / Flips & Glitches）；`SectorTheme` 新增 `nameEn`（Deep Space / Violet / Emerald / Copper）。
- **测试与文档**：`strings.ts` 新增约 80 个 `game.*` / `hint.*` / `toast.*` 键；更新 `modules` / `tutorial` / `sector-theme` / `strings` 测试补充英文字段与插值断言（仍为 213 项）；README、`ARCHITECTURE.md`、`ROADMAP.md`（C3 第 2 步完成，剩余第 3 步）、`CHANGELOG.md`、`CLAUDE.md` 同步。

### 为什么这样做

- 延续 C3 第 1 步的同一套机制，把从开局到清层、选模块、下一扇区的完整游玩路径变成可切换的双语体验；结算 / 回放 / 分享属于下一屏，放到第 3 步一起处理保证结果页整体一致。
- 内容实体继续用并列英文字段而非替换默认中文，既有中文测试与核心分享 / 回放（第 3 步再接入语言参数）保持兼容；`formatModuleList` 增加可选 `lang` 参数向后兼容。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；21 个测试文件 / **213 项**单元测试全绿；覆盖率语句 94.13%、分支 89.86%、函数 96.41%、行 97.11%。
- `npm run build && npm run size`：`play.html` 242.9 KB（gzip 67.2 KB）；体积预算 3/3 通过——JS 144.6 / 45.7 KB（90% / 88%）、CSS 50.0 / 10.4 KB（89% / 86%）、单文件 242.9 / 67.2 KB（93% / 91%）。
- `npm run test:e2e`：**16 项**全部通过（54.9s）；本地仍因 4174 端口遗留 preview 使用 `--bypass-lock` 启动 4173。
- 浏览器实测（开发服务器）：1280×800 英文每日第 1 扇区——HUD `Daily Run / Sector 01 / 06 / Deep Space · SPACE / Score / Integrity / Flips / Shards / Exit run`、NEXT 卡片、Run stats、Legend 11 条、键盘提示、棋盘 aria 全英文；通关后 `SECTOR CLEAR / Sector 01 cleared / Pick a module before the next sector · integrity +1 / Choose a module / Press Enter / Space to choose a module`；模块面板 `Equip a module` 与 `Hunter Protocol / Data Greed / Stabilizer` 名称与描述；面板打开时切中文再切回英文，面板保持打开且 HUD / 清层 / 模块文案即时往返；选模块后横幅 `TUTORIAL 02 · Flips & Glitches`、模块栏 `Hunter Protocol`；390×844 英文游戏页 `scrollWidth = 390`（HUD、NEXT、Flip 键、D-pad 正常），阻挡提示 `Wall ahead`，控制台无报错。

### 下一步

- **C3 第 3 步**：`#screen-result` 静态与动态文案、回放控制条与 `formatReplayFrame`、`core/rating.ts` 拆解与 `ui/share.ts` 文案、渲染器浮字（传送 / 联动开启 / 出口解锁 / 缓冲 / 击破 / 分裂 / 湮灭 / 抵消）、英文完整流程 E2E 与截图，完成后勾选 C3。

## 2026-12-23 · C3 英文界面（第 1 步）— i18n 引擎、语言切换与标题 / 帮助 / 弹窗双语

### 做了什么

- **多语言核心 `src/content/strings.ts`**：定义 `Language = 'zh' | 'en'`、`LanguagePreference = 'auto' | Language`，约 100 个文案键的 `STRINGS` 字典（`doc` / `topbar` / `toast` / `title` / `help` / `settings` / `confirm` 分组）；纯函数 `t(lang, key, vars?)`（`{name}` 占位符插值）、`resolveLanguage(preference, languages)`（`auto` 取首选语言：`zh*` → 中文、其余 → 英文、空列表 → 中文）、`htmlLang`（`zh-CN` / `en`）、`nextLanguage`、`localized(lang, zh, en)`、`isLanguagePreference`。
- **静态 DOM 应用 `src/ui/i18n.ts`**：`applyI18n(root, lang)` 遍历 `data-i18n`（textContent）、`data-i18n-html`（受控静态 HTML，用于含 `<b>` / `<code>` / `<kbd>` 的段落）、`data-i18n-aria`、`data-i18n-placeholder`、`data-i18n-title`。
- **设置与语言偏好**：`Settings` 新增 `language: 'auto' | 'zh' | 'en'`（默认 `'auto'`，`normalizeSave` 白名单校验并兼容旧存档）；`settings` 循环类型改为 `ToggleSetting = Exclude<keyof Settings, 'language'>`，避免把语言当布尔开关。`App` 构造时用 `navigator.languages` 解析 `auto`；新增顶栏 `#lang-btn`（中文界面显示 `EN`，英文界面显示 `中文`，带本地化 aria-label），`toggleLanguage()` 切换、持久化明确语言并重新 `applyLanguage()`（同步 `<html lang>`、`document.title`、data-i18n 文案、帮助按钮与音效按钮），标题页时重建 `renderTitle()`（日历 / 试炼 / 成就 / 续玩摘要）。
- **双语范围（第 1 步）**：`index.html` 的顶栏、标题页（英雄区、规则芯片、继续上局、每日 / 自由卡片、日历、成就、试炼、页脚提示）、帮助页全部说明（3 步、11 条棋盘图例、形状编码、两种回路、5 个模块、操作 / 触屏 / 回放）、设置弹窗 4 个开关与关闭按钮、退出确认弹窗；`App.renderTitle / renderTrials / renderDailyCalendar / renderAchievements / toggleSound / updateSoundButton / showScreen` 全部改用 `t()` 与 `localized()`；`TrialDef` 增加 `nameEn / briefEn`、`AchievementDef` 增加 `nameEn / descriptionEn`（中文原字段不变，既有调用与测试兼容）；`formatMonthDay` / `formatDayLabel` 增加 `lang` 参数（英文月份缩写 `Dec` / `Dec 19`，非法月份回退原数字）；标题页动态 aria-label 与日历状态文案本地化。
- **响应式**：390px 宽度下 4 个按钮在英文下会溢出，`@media (max-width: 600px)` 让 `.topbar` 可换行、`.top-actions` 右对齐，并略收紧移动端品牌 / 按钮字号与间距——中文保持单行（59px），英文自动折成两行（99px），两者 `scrollWidth = 390`。
- **测试与体积**：新增 `tests/strings.test.ts` 2 项；更新 `tests/progress.test.ts` / `storage.test.ts`（`language` 默认 / 合法 / 非法 / 往返）、`daily.test.ts`（英文月份）、`trials.test.ts` / `achievements.test.ts`（英文字段非空且唯一）；`vite.config.ts` 覆盖率采集纳入 `src/content/**`；Playwright 配置固定 `locale: 'zh-CN'` 保持既有中文断言，并新增 `PARITY//01 language`（`locale: 'en-US'`）用例验证默认英文、切中文持久化、再切英文持久化。因双语字典使 JS / 单文件超出原预算，显式上调 `scripts/size-budget.json` 至 JS 160 / 52 KB、CSS 56 / 12 KB、单文件 260 / 74 KB（为 C3 第 2–3 步留约 10% 余量）。README、`ARCHITECTURE.md`、`ROADMAP.md`（C3 标记 `[~]` 并列出剩余步骤）、`CHANGELOG.md`、`CLAUDE.md` 同步。

### 为什么这样做

- 路线图推荐顺序第一项 C3，并明确建议分 2–3 天：先把「字典 + 语言偏好 + 静态 / 动态切换机制 + 顶栏入口 + 从标题页可达的全部页面（标题、帮助、设置 / 退出确认）」做成完整可用的垂直切片，游戏内 HUD / 结算 / 核心内容名称在后续步骤沿用同一套机制接入，避免一次性改动过大。
- `auto` 作为默认偏好而不是在 `normalizeSave` 里读 `navigator`：保持 `core` 纯函数；`resolveLanguage` 由 `App` 调用并可在单测中直接验证。浏览器语言为 `zh*` 时中文，其余语言先用英文兜底；用户手动切换后持久化为明确 `zh` / `en`，不再随系统语言变化。
- 静态节点用 `data-i18n*` 而不是重写整页模板：保留现有 HTML 结构与可访问性属性；含内联 `<b>` / `<code>` / `<kbd>` 的说明用受控的 `data-i18n-html`，文案来自打包内的静态字典而非用户输入。动态内容通过 `t()` + `localized()`，英文月份放在 `core/daily.ts` 的纯函数参数中，保持确定性。
- 中英文内容实体（试炼 / 成就）先加并列的英文默认字段而不是把 `name` 改为对象：核心与分享 / 测试对中文字段的既有引用保持不变，UI 按当前语言选择，后续模块 / 教学 / 评级可沿用同一模式。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；21 个测试文件 / **213 项**单元测试全绿；覆盖率语句 94.13%、分支 89.85%、函数 96.41%、行 97.11%（`content/strings.ts` 语句 / 函数 / 行 100%、分支 95.45%）。
- `npm run build && npm run size`：`play.html` 231.2 KB（gzip 64.6 KB）；体积预算 3/3 通过——JS 135.7 / 43.5 KB（85% / 84%）、CSS 50.0 / 10.4 KB（89% / 86%）、单文件 231.2 / 64.6 KB（89% / 87%），累计 gzip 118.4 KB。
- `npm run test:e2e`：**16 项**全部通过（45.3s）；新增语言用例确认 `en-US` 浏览器首次打开为英文（`<html lang="en">`、Daily Run / Free Run、Twin Gates、`0 / 8 unlocked`、Settings / Ambient audio / Done、Learn the loop in three steps、Start today's run），点击 `#lang-btn` 切到中文并写入 `settings.language = 'zh'`、刷新保持，再切回英文持久化 `'en'` 并刷新保持；其余 15 项中文用例在 `locale: 'zh-CN'` 下全部保持通过。（本地 E2E 因端口 4174 存在其他会话遗留的 Vite preview 触发项目锁，使用 `--bypass-lock` 单独启动 4173 预览后运行，未动遗留进程。）
- 浏览器实测（开发服务器）：1280×800 中文标题页 / 英文标题页（动态续玩摘要 `Trial 05 · Zero-One Finale · Sector 01 / 01 · Score 0`、试炼 `Twin Gates`、成就 `First Stable`、日历 `No runs yet`、页脚提示、`Sound Off` / `Settings` / `How to play`）；设置弹窗英文 4 行（561px 高）与 `Done`；帮助页英文全部段落 / 图例 / 模块 / 操作、`<code>\</code>` 转义正确、无未翻译键残留；退出确认弹窗 `Abort this run?` / `Keep playing` / `Exit run`；390×844 中文顶栏单行 59px、英文顶栏两行 99px，均无横向溢出（`scrollWidth = 390`），英文帮助页无溢出；控制台无报错。游戏内与结算界面目前仍为中文（已写入文档与路线图剩余步骤）。

### 下一步

- **C3 第 2 步**：本地化 `#screen-game` 静态标记与 `app.ts` 动态文案（HUD 标签、提示 / toast、清层与模块选择、横幅、教学 / 主题名称），并为 `MODULES` / 教学 / 评级拆解 / 分享 / 回放步骤提供英文（沿用 `nameEn` 或 `Localized` 字段）。
- **C3 第 3 步**：结算页静态与动态文案、渲染器浮字、英文完整流程 E2E 与截图，完成后勾选 C3。
- 当前 `Unreleased` 包含 B4、D3、C2、A4、E1、D5、B5、A5、E2、E3、A6 与 C3 第 1 步共 12 项；v0.4.0 已发布，建议 C3 收尾后切 `release/v0.5.0`。

## 2026-12-23 · A6 手作教学层 — 每日 / 自由模式前两扇区固定教学图

### 做了什么

- **固定教学图 `src/core/tutorial.ts`**：新增 `TUTORIAL_FLOORS`（2 张 9×9 手作地图）、`TUTORIAL_FLOOR_COUNT`、`tutorialForFloor(floorNumber)` 与 `tutorialFloorFor(floorNumber)`（第 1–2 层每次构建一份全新的 `FloorState` 并将 `index` 设为层号，其余层返回 `null`）。
  - 第 1 扇区「闸门与干扰区」：起点在下中，出口在左上；2 扇闸门（0 / 1）+ 左下封闭干扰区口袋（`x` / `y` 两格，入口是校验位）+ 2 校验位 + 2 数据核 + 2 电容格，无敌人。最优清层 15 步、0 失血。
  - 第 2 扇区「翻转与故障体」：起点左上、出口左下；1 只故障体 + 2 扇闸门 + 2 格干扰区 + 2 校验位 + 2 数据核 + 2 电容格；最优解必须用一次原地翻转，按真实规则规划可在首回合用「原地翻转 → 同形态击破」无伤清层（15 步、1 次翻转、击破 1）。
- **共用解析器 `src/core/floor-map.ts`**：把原 `trials.ts` 内的 ASCII 地图 DSL 解析逻辑抽为 `buildFloorFromMap(map, { label, index })`，支持全部图块字符并保留原错误文案（`Trial "<id>" ...` 由 `label` 拼接）；`core/trials.ts` 的 `buildTrialFloor` 改为调用它，`core/tutorial.ts` 传 `label: "教学层 N"`。
- **规则接入 `src/core/rules.ts`**：新增 `buildFloorFor(mode, seed, floorNumber)`——每日 / 自由模式第 1–2 层取 `tutorialFloorFor`，第 3 层起（以及试炼模式的非首层路径）继续调用 `generateFloor(seed, floorNumber)`；`createRun` 与 `advanceFloor` 统一走该入口。生成器 `generator.ts` 本身未改动，30 种子 × 6 层零兜底质量测试不变。
- **界面与文档**：`App.showFloorBanner` 对每日 / 自由模式第 1–2 层显示 `TUTORIAL 01 · 闸门与干扰区` / `TUTORIAL 02 · 翻转与故障体`（试炼横幅与主题代码逻辑不变）；帮助页「两种回路」卡片补充「教学扇区」说明；README（玩法、两种模式、步数预算改为 15 枚 = 165 步、项目结构、平衡报告说明）、`docs/ARCHITECTURE.md`（数据模型、`advanceFloor` 取层、生成流程、横幅、测试清单）、`docs/ROADMAP.md`、`CHANGELOG.md`、`CLAUDE.md` 同步。
- **测试**：新增 `tests/tutorial.test.ts` 6 项（元数据与 9×9 边界 / 确定性新对象 / 教学元素 / 零失血可解且第 2 层最优路径含 `wait` / 真实规则规划无伤通关并击破故障体 / 每日与自由前两层替换为教学图、第 3 层等于 `generateFloor(seed, 3)` 且试炼不受影响）；更新 `tests/generator.test.ts`（前两层固定教学图、第 3 层起随日期种子变化）、`tests/resume.test.ts`（非法出口校验坐标由 `(1,1)` 改为 `(2,1)`，避开教学图出口）、`e2e/game.desktop.spec.ts`（每日 6 层校验位 `14/14` → `15/15`）。

### 为什么这样做

- 路线图推荐顺序中 C3 英文界面需要 2–3 天拆分，A6 规模适合单次会话；且今日早间 E3 已合入（PR #30），本次定时迭代继续完成下一项。
- 前两层固定为教学图，让新玩家依次认识「落点形态 → 闸门 → 干扰区」与「原地翻转 → 故障体同号击破」，不再在首层直接面对随机传送门与干扰；第 3 层起沿用原有种子派生（`deriveSeed(seed, "floor:<n>:<attempt>")`），既有第 3–6 层地图完全不变。
- 抽共用解析器而不是复制一份：试炼与教学层共用同一套图块 DSL，后续调整字符或校验时只需改一处；错误文案通过 `label` 参数保持兼容，原有试炼解析测试无需修改。
- 第 1 扇区的干扰区做成由校验位把守的封闭口袋：既能让玩家直观看到干扰区与「同号 −1」规则，又保证自由模式失败流程（`planGameOver`）在首层必然先拾取校验位再踩干扰区，从而仍得到正分并验证「新纪录」路径（`score 50`）。

### 怎么验证的

- `npm run check`：Prettier、ESLint（零警告）与类型检查通过；20 个测试文件 / **211 项**单元测试全绿；覆盖率语句 94.06%、分支 89.68%、函数 96.31%、行 97.08%（门槛 90 / 85 / 90 / 90）；生成器 30 种子 × 6 层零兜底全部可解保持通过。
- `npm run build` + `npm run size`：单文件 `play.html` 202.9 KB（gzip 54.5 KB，预算 220 / 62 KB，92% / 88%）；JS 112.3 / 34.2 KB（94% / 90%）、CSS 49.9 / 10.3 KB（89% / 86%），3/3 通过。
- `npm run test:e2e`：15 项全部通过（含每日 6 层通关与回放、自由模式首层失败结算与回放、移动端点击 / 翻转 / 滑动、`file://` 离线单文件）。
- 浏览器实测（生产构建 + 无头 Chromium）：1280×800 下第 1 / 2 层横幅分别显示 `TUTORIAL 01 · 闸门与干扰区` 与 `TUTORIAL 02 · 翻转与故障体`，帮助页包含「教学扇区」说明；390×844 下横幅与棋盘完整显示；两处横向溢出均为 0，控制台零报错；截图确认教学图图块、形状编码与图例渲染正常。

### 下一步

- 推荐顺序下一项：C3 英文界面（i18n，抽出 `src/content/strings.ts` 与顶栏语言切换，建议拆 2–3 天）；随后 C4 PWA / 离线可玩、D6 升级 TypeScript 7（等 typescript-eslint 支持）。

## 2026-12-23 · E3 可选环境音 — 低频 WebAudio pad，默认关闭

### 做了什么

- **环境音合成器 `src/audio/ambient-music.ts`**：新增 `AmbientMusic` 与纯函数 `ambientChord(theme)` / 常量 `AMBIENT_MASTER_GAIN = 0.05`、`AMBIENT_VOICE_GAINS = [0.55, 0.36, 0.28, 0.14]`。四组扇区主题各有独立低频四音和弦（深空 A1/E2/A2/E3、紫晶 B♭1/F2/B♭2/F3、翡翠 G1/D2/G2/D3、熔金 C2/G2/C3/G3），未知主题回退深空。
- **音色与生命周期**：使用**独立的 `AudioContext` 与主增益**（与 `Sfx` 完全分离，音效开关不影响环境音）；首次手势 `unlock()` 且仅当 `ambient` 已开启时创建上下文，搭建 420 Hz 低通滤波器、0.045 Hz / ±110 Hz 慢速扫频 LFO 与 4 个声部（正弦 / 三角主振荡器 + 一架失谐 ±5 音分的正弦副振荡器，汇入低通），主增益由 0 用 `setTargetAtTime` 淡入；`setEnabled(false)` 淡出并在 600ms 后挂起上下文，再次开启恢复并淡入；`setTheme` 以 0.8s 时间常数平滑滑向新和弦。所有 WebAudio 调用包在 try/catch 中，音频失败不影响游戏。
- **设置与存档**：`Settings` 新增 `ambient: boolean`，`defaultSave` 默认 `false`；`normalizeSave` 校验布尔值（非布尔 / 旧存档回退 `false`）；设置面板 `#settings-dialog` 在「音效」下新增「环境音」开关行（`#setting-ambient` / `#setting-ambient-label`），说明「默认关闭；与音效开关独立，首次操作后淡入」。
- **App 接入**：新增 `App.music = new AmbientMusic()` 与 `unlockAudio()`（同时调用 `sfx.unlock()` 与 `music.unlock()`），替换所有原 `sfx.unlock()` 调用点（按钮点击、`onActivity` 首次手势、设置项变更）；`applySettings` 同步 `music.setEnabled(ambient)`；`updateSetting` 开启环境音时调用 `unlockAudio()`；`updateGameUi` 调用 `music.setTheme(runTheme(state).id)`（试炼使用试炼主题），`showTitle` 恢复 `space`。
- **测试与文档**：新增 `tests/ambient-music.test.ts` 3 项（四组主题和弦长度 / 升序 / 频段 / 互异、未知主题回退、低音量与声部增益递减）；更新 `tests/progress.test.ts` 与 `tests/storage.test.ts` 的 `settings` 断言（含 `ambient` 默认值、合法值与非法值回退、读写往返）；桌面 E2E 设置面板用例扩展为四项开关（验证环境音默认关闭、与音效独立开启、保存与刷新保持、恢复默认）。README、`ARCHITECTURE.md`、`ROADMAP.md`、`CHANGELOG.md`、`CLAUDE.md` 同步。

### 为什么这样做

- 路线图推荐顺序第一项 E3：为长时间解谜提供可选的氛围层，但默认关闭、不打扰只想听提示音的玩家；因此环境音必须独立于音效开关（独立 `AudioContext`，互不静音），且遵守浏览器自动播放策略——`ambient` 保存为开启时也要等到首次手势才创建上下文并淡入。
- 用「一个和弦 + 慢 LFO + 失谐副振荡器」而非节拍：回合制解谜节奏由玩家决定，固定节拍容易与操作脱节；低频 pad 更耐听且资源占用低（8 个振荡器 + 1 个 LFO，全部为 WebAudio 原生节点，无定时器循环）。
- 和弦复用现有 `SectorThemeId`（`runTheme(state)` 已统一试炼与扇区主题），每层切换主题时平滑滑音，不新增额外配置状态；`ambient` 字段只加在 `Settings`，不改 `RunState`，旧存档与续玩快照无需迁移。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；19 个测试文件 / **205 项**单元测试全绿；覆盖率语句 94.01%、分支 89.7%、函数 96.23%、行 97.05%。
- `npm run build && npm run size`：`play.html` 201.8 KB（gzip 54.1 KB）；体积预算 3/3 通过——JS 111.6 / 33.9 KB（93% / 89%）、CSS 49.9 / 10.3 KB（89% / 86%）、单文件 201.8 / 54.1 KB（92% / 87%），累计 gzip 98.3 KB。
- `npm run test:e2e`：**15 项**全部通过（41.7s）；设置面板用例验证环境音默认未勾选、开启后与关闭的音效共存（`{ sound: false, ambient: true, ... }`）、刷新后保持开启、关闭并恢复默认；其余每日 6 层、试炼、回放、离线单文件等用例保持通过。
- 浏览器实测（开发服务器，检查 `window.__parityApp.music`）：桌面 1280×800 设置面板 4 行（高 544px，top 128 / bottom 672）；默认 `ambient=false`、无 AudioContext；勾选环境音后 `ctx.state = running`、4 声部、主增益从 0 淡入至 0.0493→0.05；随后关闭音效，`sfx.enabled=false` 而环境音仍 `running`；进入「零一终局」试炼（紫晶主题）后 `music.theme = violet`，声部频率在 1.6s 内滑向 `58.2 / 87.21 / 116.41 / 174.41`；关闭环境音后 900ms 内 `ctx.state = suspended`、增益 0.0003；保存 `ambient=true, sound=false` 刷新后，手势前 `ctx=null`（未自动播放），点击后创建上下文并淡入至 0.0499，`sfxEnabled` 保持 false。390×844 设置面板 354×561px（top 141 / bottom 703），无横向溢出（`scrollWidth = 390`），四行与开关显示正常；控制台无报错。

### 下一步

- 路线图推荐顺序更新为：**C3** 英文界面（i18n）→ **A6** 手作教学层 → **C4** PWA / 离线可玩 → **D6** 升级 TypeScript 7。
- 当前 `Unreleased` 包含 B4、D3、C2、A4、E1、D5、B5、A5、E2、E3 共 10 项；v0.4.0 已发布，体量已足够，建议近期切 `release/v0.5.0`。

## 2026-12-23 · E2 试炼模式（手作关卡） — 5 张固定小地图与本地最佳

### 做了什么

- **试炼核心 `src/core/trials.ts`**：定义 `TRIALS`（5 张手作小地图，各自带 `TrialId`、索引、名称、简介、固定种子、扇区主题与字符地图）——双闸初试 7×7（两扇闸门 + 一次翻转）、干扰回廊 7×7（干扰区 / 电容 / 校验位与故障体）、相位跃迁 7×7（传送门连跳）、联动闸室 9×9（压力板 + 联动闸门 + 校验位）、零一终局 9×9（综合机关 + 哨兵）；`buildTrialFloor(trial)` 地图 DSL 解析器支持全部图块字符（`S E # . 0 1 x y c d a m g h s t p q 2 3 4 5 L M K N k n`），校验尺寸、行宽、未知字符、起点 / 出口与至少一枚校验位；`trialFlipsUsed(state)` 统计本层消耗的原地翻转；`runTheme(state)` 为试炼返回试炼主题、其余模式走 `sectorThemeFor(floorNumber)`；`isTrialId` / `trialById` 查询辅助。
- **模式与规则**：`Mode` 新增 `'trial'`、`RunState` 新增 `trialId: TrialId | null`；`targetFloorsFor('trial') === 1`；`createRun({ mode: 'trial', trialId })` 用试炼种子与 `buildTrialFloor` 直接建局（单层目标、无强化模块），非法 `trialId` 回退第一张。
- **进度与存档**：`Progress.trials: Partial<Record<TrialId, TrialRecord>>`（`{ bestSteps, bestFlips }`），`applyRunResult` 仅试炼通关时按最小值更新；`normalizeSave` 按已知 `TrialId` 白名单逐项校验并兼容旧存档；`defaultSave` 增加 `trials: {}`。
- **续玩 / 回放 / 分享 / 成就**：`normalizeRunState` 接受 `trial` 模式（`trialId` 合法、`dayKey` 为 `null`、`targetFloors === 1`），旧快照缺 `trialId` 补 `null`；`isResumable` 试炼与自由模式始终可续；`replayRun` 传入 `trialId`，`formatReplayFrame` 为试炼输出「起点 · 试炼」「试炼完成」「试炼通过 · 结算」「试炼中断」；`buildShareText` 为试炼输出专属 3 行文案；`earnedAchievements` 的 `first-stable` 仅限每日通关（试炼通关不解锁），通用清层 / 击破类成就照常计入。
- **界面（`ui/app.ts` / `index.html` / `styles.css`）**：标题页底部新增「试炼模式」区域（`#trials-list`，5 张 `.trial-card`：`TRIAL 0N` + 名称、简介、本地最佳步数 / 翻转或「尚未通过」、开始试炼 / 再次挑战，已通关带 `data-cleared`）；新增 `beginRun` 统一开局、`startTrial(trialId)`；HUD 显示「试炼模式」胶囊（`.is-trial`）与 `试炼 0N · 名称`，棋盘 `aria-label` 为试炼名；清层面板 `TRIAL CLEAR · 试炼完成`；结算页新增 `#result-trial`（本次 / 最佳步数与翻转，刷新最佳加 `is-new` 与「新纪录」），隐藏评级、种子与模块区，主按钮「再试一次」；渲染器与 HUD 主题改用 `runTheme(state)`；移动端压缩顶栏间距与主题标签字号，修复 390px 下试炼标题溢出。
- **体积预算**：因试炼内容导致 JS / 单文件逼近原预算上限，在 `scripts/size-budget.json` 显式上调为 JS 120 / 38 KB、CSS 56 / 12 KB、单文件 `play.html` 220 / 62 KB（保留约 10% 余量）。
- **测试与文档**：新增 `tests/trials.test.ts` 12 项（元数据、全部图块解析与非法地图、建局、主题与翻转统计、5 关真实可通关、回放 / 分享、最佳成绩合并与归一化、续玩校验、成就边界）；更新 `tests/helpers.ts` / `progress.test.ts` / `storage.test.ts` / `sector-theme.test.ts`；E2E 新增试炼通关并记录最佳成绩的桌面用例（15 项）；README、`ARCHITECTURE.md`、`ROADMAP.md`、`CHANGELOG.md`、`CLAUDE.md` 同步。

### 为什么这样做

- 路线图推荐顺序第一项 E2：给游戏补一组不依赖随机生成、可反复刷最优解的手作关卡，既适合新玩家分步认识机关，也给老玩家「最少步数 / 最少翻转」的挑战目标。5 张图分别对应闸门、干扰区 / 电容 / 故障体、传送门、压力板联动与综合机制，难度递进。
- 试炼作为独立 `Mode` 而不是自由种子特例：单层目标、无模块、主题可单独指定，进度记录与分享 / 回放 / 续玩校验都有清晰的模式分支；`buildTrialFloor` 复用同一套规则状态，手作地图也要通过真实 `applyAction` 规划验证可通关。
- `runTheme(state)` 把「当前主题」从纯层号查找提升为状态驱动，避免渲染器与 UI 在试炼里各自判断；`trialFlipsUsed` 用初始翻转数减剩余翻转数，简单且不额外记录状态。
- 体积预算显式上调而不是压缩试炼内容：试炼新增的 5 张地图、解析器与卡片/结算 UI 属于真实功能增量；上调后三项仍保持约 10% 余量，继续由 CI 的 `build` 检查守门。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；18 个测试文件 / **202 项**单元测试全绿；覆盖率语句 94.01%、分支 89.68%、函数 96.23%、行 97.05%（`core/trials.ts` 语句 / 函数 / 行 100%、分支 97.95%）。
- `npm run build && npm run size`：`play.html` 198.8 KB（gzip 53.3 KB）；体积预算 3/3 通过——JS 109.1 / 33.1 KB（91% / 87%）、CSS 49.9 / 10.3 KB（89% / 86%）、单文件 198.8 / 53.3 KB（90% / 86%），累计 gzip 96.7 KB。
- `npm run test:e2e`：**15 项**全部通过（47.8s）；新增试炼用例用规划器打通「双闸初试」，核对 5 张卡片、HUD「试炼模式」「试炼 01 · 双闸初试」、`TRIAL CLEAR · 试炼完成`、结算 `#result-trial` 本次 / 最佳成绩与「新纪录」、种子与模块行隐藏、「再试一次」、存档 `progress.trials.gates` 与返回标题后的 `data-cleared` / 最佳文案 / 「再次挑战」；原每日 6 层、回放、存档、日历、设置与离线单文件用例全部保持通过。
- 浏览器实测（开发服务器）：1280×800 标题页试炼区 5 卡片无横向溢出（scrollWidth 1270 / 1280）；点击「双闸初试」进入试炼，HUD 显示「试炼模式」「试炼 01 · 双闸初试」「深空 · SPACE」，按真实动作序列 9 步 / 1 次翻转通关，弹出 `TRIAL CLEAR · 试炼完成`；结算页显示 `TRIAL 01 · 双闸初试`、「试炼通过」、本次 / 最佳 9 步 1 翻转与「新纪录」、得分 550，种子与模块区隐藏，按钮为「再试一次 / 重放本局 / 复制战绩 / 返回标题」；返回标题后卡片显示「最少步数 9 · 最少翻转 1」与「再次挑战」，存档 `progress.trials.gates = { bestSteps: 9, bestFlips: 1 }`；试炼 05「零一终局」紫晶主题棋盘渲染正常；390×844 标题页试炼卡片两列无横向溢出（scrollWidth 390，卡片宽 162px），试炼 05 游戏顶栏在样式微调后无溢出（主题标签右缘 345）；控制台无报错。

### 下一步

- 路线图推荐顺序更新为：**E3** 可选环境音 → **C3** 英文界面（i18n）→ **A6** 手作教学层 → **C4** PWA / 离线可玩 → **D6** 升级 TypeScript 7。
- 当前 `Unreleased` 包含 B4、D3、C2、A4、E1、D5、B5、A5、E2 共 9 项；v0.4.0 已发布，当前内容量足以切 `release/v0.5.0`，建议下次或近期择机发布。

## 2026-12-22 · A5 一次性压力板与联动闸门 — 踩下开关，永久开路

### 做了什么

- **新图块与事件（`core/types.ts`）**：`TileType` 新增 `plate` 压力板与 `shutter` 联动闸门；`Tile` 新增 `linkId`（1 起编号）、`pressed`（压力板已按下）、`open`（联动闸门已开启）；`BlockReason` 新增 `'shutter'`；`GameEvent` 新增 `platePressed { pos, linkId, opened: Pos[] }`。
- **规则（`core/rules.ts`）**：压力板与形态无关，落入（移动或原地翻转）即永久按下（一次性），把同 `linkId` 的全部联动闸门永久置为 `open=true` 并发出 `platePressed`；关闭的联动闸门像墙一样挡住玩家移动（`blocked: shutter`）与故障体寻路（`enemyPath`），并阻挡哨兵视线（`hasLineOfSight`），开启后可通行、可透视；分裂体子体不生成在联动闸门格（压力板可生成）。`previewMove` 新增 `pressesPlate` / `opensLinkId`；哨兵与故障体在开启闸门后恢复正常行为。
- **求解器（`core/solver.ts`）**：状态编码扩展为 `(格子, 形态, 校验位掩码, 剩余翻转, 联动闸门位掩码)`——每个不同 `linkId` 占 1 位（最多 2 组 → 状态 ×4）；关闭联动闸门在对应位未置位时不可进入；落在压力板（移动或原地翻转）置位同编号；初始 `pressed=true` 的压力板与 `open=true` 的闸门同样生效。生成器 30 种子 × 6 层仍 100% 可解且 0 兜底。
- **生成器（`core/generator.ts`）**：`floorParams.plates` 为第 3–5 层 1 组、第 6 层起 2 组（第 1–2 层不出现，前两层随机序列与每日开局保持稳定）。每组 1 块压力板（距起点 / 出口 ≥ 2、彼此间隔 ≥ 3）配 2 扇同编号联动闸门（优先贴墙 `wallNeighbors ≥ 2`，依次放宽到 ≥ 1 / 0；与压力板及其它闸门间隔 ≥ 2）；初始 `pressed=false` / `open=false`，放不下整层重试。
- **续玩、楼层视图与平衡报告**：`normalizeRunState` 校验压力板 / 联动闸门的 `linkId` 与 `pressed` / `open` 字段并拒绝串用；`floor-view.ts` 新增字符 `L/M` 压力板、`K/N` 关闭 / `k/n` 开启联动闸门及统计；`simulate.ts` 新增 `avgPlates` 列与兜底识别；`tests/helpers.ts` 地图 DSL 同步新字符。
- **渲染与音效**：`drawPlate`（圆角底座 + 内垫 + 向下箭头 + 编号，按下后点亮并带脉动）、`drawShutter`（关闭为三道水平卷帘叶片 + 编号圆徽，开启后叶片收起到上下边缘、保留虚线导轨与变暗徽章）；新语义色 `COLORS.linked` / CSS `--linked` `#9fc2ff`（高对比 `#d5e4ff`）。下一步会踩下未按下的压力板时，`drawHints` 用联动色描边压力板与同编号所有关闭闸门并用虚线相连；`platePressed` 事件在压力板与每扇开启的闸门处播放扩散环 / 粒子与「联动开启」飘字；`SfxName` 新增 `plate`（机械闷响 + 上行音阶）并映射 `platePressed`；`App.processUiEvents` 新增 `shutter` 阻挡提示「联动闸门关闭中 — 先找到同编号的压力板」。
- **图例与文档**：侧栏图例与帮助页新增「压力板 / 联动闸门」条目（`.glyph-plate` `▾` / `.glyph-shutter` `☰`）；README、`ARCHITECTURE.md`、`ROADMAP.md`、`CHANGELOG.md`、`CLAUDE.md` 同步。
- **E2E 规划器升级（`e2e/helpers.ts`）**：`stateKey` 记录每块压力板 / 每扇联动闸门的状态；原启发式在新增联动世界状态后导致每日第 6 层超过 40k 次展开无法通关；改为「玩家 + 出口 + 未收集校验位的最小生成树」下界，边权用考虑墙体、闸门开关与压力板的松弛最短路（BFS 距离场 + 最多 2 组联动的前缀递归），且收集校验位时启发式平滑下降。每日 6 层离线规划从 10–15 秒降到约 0.8 秒。

### 为什么这样做

- 路线图推荐顺序第一项 A5：增加一种「改变地图连通性」的解谜元素。把压力板做成一次性、形态无关的触发开关，玩家踩上就永久打开同编号联动闸门；关闭的闸门兼作障碍与哨兵视线遮挡，让「先绕去踩板还是硬闯」成为新的路线决策。
- 压力板不绑定形态，与出口、校验位一致作为「到达即结算」类图块，避免与闸门 / 干扰区 / 电容 / 传送门全都形态化的认知负担；编号 1 / 2 同时显示在板面与闸门上，配合下方配对圆点式的视觉语言。
- 求解器扩展位掩码而不是把闸门当成静态墙：保证生成器只产出确实可解的楼层；`pressed` / `open` 直接保存在图块上（与电容 `spent` 一致），续玩快照天然持久化，只需补字段校验。
- E2E 规划器的失败暴露了原启发式的问题：`剩余校验位数量 × 常数` 让「收集校验位」反而显著抬高启发值，形成局部极小；MST 在度量空间中对删点单调不增，配合墙体 / 联动感知的松弛距离，既保持可采纳性（下界）又平滑引导收集顺序。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；17 个测试文件 / **189 项**单元测试全绿；覆盖率语句 93.54%、分支 88.89%、函数 96.05%、行 96.77%（新增 13 项：规则 8、求解器 5，并更新生成器 / 续玩 / 楼层预览 / 模拟断言）。
- `npm run build && npm run size`：`play.html` 186.0 KB（gzip 50.2 KB）；体积预算 3/3 通过——JS 100.5 / 30.6 KB（91% / 90%）、CSS 47.0 / 9.9 KB（90% / 83%）、单文件 186.0 / 50.2 KB（93% / 90%），累计 gzip 90.8 KB。
- `npm run report`：30 种子 × 6 层 → 可解率 100%、兜底 0、失血样本 8.3%；第 1→6 层平均步数 14.9 → 29.9、平均翻转 0.2 → 1.3、平均失血 0.00 → 0.27；每层压力板数量精确为 0 / 0 / 1 / 1 / 1 / 2。`npm run floor -- --seed 123 --floor 4` 正确显示 `L` 压力板与 `K` 闸门并给出可解路径。
- `npm run test:e2e`：**14 项**全部通过（45.2s）；每日 6 层真实键盘通关在含压力板 / 联动闸门的新地图上完成，验证成就、回放、存档、日历、设置与离线单文件均不受影响。
- 浏览器实测（开发服务器，种子 7 自由模式第 6 层 11×11，2 组联动）：截图确认关闭闸门（三叶片 + 编号 2/1）与压力板（箭头 + 编号）；玩家移动到 (7,7) 时，下一步踩向 (8,7) 的 1 号压力板，画面用联动色描边压力板并用虚线连接同编号 (8,1) 与 (7,9) 两扇关闭闸门；实际执行右移后 `pressed=true`，该两扇闸门 `open=true` 并呈现收叶开启态，2 号闸门仍保持关闭；侧栏图例与帮助页新增条目渲染正常；1280×800 与 390×844 均无横向溢出，控制台无报错。

### 下一步

- 路线图推荐顺序更新为：**E2** 试炼模式 → **E3** 可选环境音 → **C3** 英文界面（i18n）→ **A6** 手作教学层 → **C4** PWA / 离线可玩。
- 当前 `Unreleased` 包含 B4、D3、C2、A4、E1、D5、B5、A5 共 8 项；v0.4.0 已发布，体量已足够，建议后续择机切 `release/v0.5.0`。

## 2026-12-22 · B5 成就系统 — 8 项本地成就与解锁展示

### 做了什么

- **成就核心 `src/core/achievements.ts`**：定义 8 项本地成就——`first-stable` 初次稳定（首次通关每日 6 扇区）、`flawless-floor` 一尘不染（零损伤清除一个扇区）、`zero-flip-floor` 零翻转（不消耗原地翻转清除一个扇区）、`hunter-20` 故障克星（累计击破 20 个敌人）、`streak-7` 七日不断（每日连续完成 7 天）、`deep-free` 深潜者（自由回路抵达第 7 扇区）、`grade-s` S 级回路（每日获得 S 评级）、`iron-run` 钢铁回路（每日 6 扇区全部无伤）；阈值集中在 `BALANCE.achievements`。`earnedAchievements(progress, state)` 为纯函数：零翻转清层按 `floorLog[].steps` 把 `actions` 切成每层片段并检查不含 `wait`（旧快照缺 `actions` 时跳过该层，避免误判）；提供 `isAchievementId` / `achievementById` 供归一化与界面查询。
- **存档扩展 `core/progress.ts`**：`Progress` 新增 `bestFreeFloor`、`totalKills` 与 `achievements: AchievementId[]`。`applyRunResult` 在原有成绩合并之外累计 `totalKills`（所有模式）与 `bestFreeFloor`（自由模式），随后调用 `earnedAchievements(next.progress, state)` 并把尚未拥有的成就按名册顺序幂等追加；`normalizeSave` 对计数取非负整数、对成就数组做白名单过滤与去重，旧存档缺失字段自动补 `0 / 0 / []`。
- **界面**：标题页自由模式卡片下方新增可折叠「成就」卡片（`#achievements`，摘要 `#achievements-meta` 显示「N / 8 已解锁」，展开为 `#achievements-list` 双列 8 项徽章：已解锁带 `is-unlocked` / `data-unlocked="true"` 并以黄绿高亮，未解锁保持暗色但仍展示名称与条件作为目标指引）；结算页在评级下方新增 `#result-achievements`，展示本局新解锁的成就徽章（`NEW ACHIEVEMENTS · 新解锁`）。`App.recordResultIfNeeded` 比较 `applyRunResult` 前后的成就集合得到 `newAchievements`，`renderAchievements` 在每次返回标题时重建卡片。
- **样式**：`.achievements-card` 玻璃卡片与折叠摘要、`.achievements-list` 双列网格、`.achievement-item` / `.achievement-glyph` / `.achievement-text` 的锁定与解锁状态，以及结算徽章 `.result-achievements` / `.achievement-chips` / `.achievement-chip`。
- **测试与文档**：新增 `tests/achievements.test.ts` 8 项；更新 `tests/progress.test.ts`（默认存档、归一化、成就字段白名单与旧存档兼容）与 `tests/storage.test.ts`（新字段读写往返）；E2E 每日通关补充新解锁徽章、存档 `achievements` / `totalKills` 与标题页成就卡片断言，旧版存档日历用例断言 0 / 8。README 新增「成就」小节并更新体积与测试计数；`ARCHITECTURE.md` 更新 `SaveData` 结构、成就模块、UI 与测试说明；ROADMAP 勾选 B5 并调整推荐顺序；CHANGELOG `[Unreleased]` 追加条目；`CLAUDE.md` 更新计数与已完成迭代。

### 为什么这样做

- 路线图推荐顺序第一项 B5：给每日与自由模式提供跨局的长期目标。成就条件全部从已有的纯函数状态推导，不新增规则状态：无伤 / 钢铁回路读取 `floorLog[].integrityLost`，S 级复用 `dailyRating`，累计类读取 `Progress` 计数。
- 零翻转清层没有直接改 `FloorRecord` 或规则代码：`floorLog[].steps` 记录的是该层清除时累计行动数，而 `actions` 按接受顺序记录全部行动（被阻挡的尝试不入日志），因此可以按步数切出每层动作片段判断是否含 `wait`；旧版本续玩快照缺少 `actions` 时跳过该层，不让缺失数据误触发成就。
- 阈值集中在 `BALANCE.achievements`，成就名册与判定在同一个纯函数模块中，方便单测与后续扩展（如新增成就只需加入 `ACHIEVEMENTS` 与 `earnedAchievements` 分支）。`applyRunResult` 幂等追加并用 `Set` 去重，重复提交同一结算结果不会产生重复 id；`normalizeSave` 只接受白名单 id，防止损坏存档显示不存在的成就。
- UI 分工：标题页展示完整成就列表（含未解锁条件，作为目标提示），结算页只展示本次新解锁的徽章，避免结算页信息过载；新解锁样式沿用出口 / 正向的黄绿色语义。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；17 个测试文件 / **176 项**单元测试全绿；覆盖率语句 93.24%、分支 89.25%、函数 95.83%、行 96.50%（`core/achievements.ts` 语句 / 函数 / 行 100%、分支 96.66%；`core/progress.ts` 语句 / 函数 / 行 100%、分支 98%）。
- `npm run build && npm run size`：`play.html` 178.2 KB（gzip 48.4 KB）；体积预算 3/3 通过——JS 94.3 / 29.1 KB（86% / 86%）、CSS 46.7 / 9.9 KB（90% / 82%）、单文件 178.2 / 48.4 KB（89% / 86%），累计 gzip 87.4 KB。
- `npm run test:e2e`：**14 项**全部通过（59.1s）；每日通关用例核对存档 `achievements` / `totalKills` 与 `applyRunResult(defaultSave(), finalState)` 一致、结算页新解锁徽章数量与 `first-stable` 可见，返回标题后成就卡片显示 N / 8、共 8 项且 `first-stable` 高亮 / `streak-7` 未解锁；旧版存档日历用例显示 0 / 8。
- 浏览器实测（开发服务器）：1280×800 标题页成就卡片折叠 / 展开（8 项双列、锁定暗色、6 项解锁高亮），结算页 6 枚新解锁徽章位于评级下方；390×844 标题页展开无横向溢出（`scrollWidth = 390 = innerWidth`），结算页 3 枚徽章排版正常；控制台无报错。

### 下一步

- 路线图推荐顺序更新为：**A5** 压力板 / 联动闸门 → **E2** 试炼模式 → **E3** 可选环境音 → **C3** 英文界面（i18n）→ **A6** 手作教学层。
- 当前 `Unreleased` 已累积 B4 回放、D3 楼层预览、C2 形状编码、A4 相位传送门、E1 扇区主题、D5 体积预算、B5 成就系统；v0.4.0 已发布，内容已相当丰富，建议后续择机切 `release/v0.5.0`。

## 2026-12-22 · D5 性能与体积预算 — `npm run size` 守护构建体积

### 做了什么

- **预算评估核心 `src/core/size-budget.ts`**：`evaluateSizeBudget(measurements, budgets)` 按预算配置顺序生成逐项结果（原始 / gzip 是否达标、超限差值所需字段、累计大小），对缺失测量、重复 id、非法限值抛出明确错误；`formatSizeReport(report)` 输出带显示宽度对齐的中文表格（条目 / 原始 / gzip / 结果与占比），超限时列出每项超出明细，末尾给出「N/M 项通过 · 累计 gzip」；`formatBytes` 以 B 或保留一位小数的 KB 格式化。
- **预算配置 `scripts/size-budget.json`**：JS 资源 110 KB 原始 / 34 KB gzip、CSS 资源 52 KB / 12 KB、单文件 `play.html` 200 KB / 56 KB（约为当前体积的 1.15–1.2 倍余量，可拦截引入大依赖或无意内联素材导致的膨胀）。
- **CLI `scripts/size-check.ts` + `npm run size`**：读取 `dist/assets/*.js`（合并多文件）、`dist/assets/*.css` 与 `dist/play.html`，用 `node:zlib` 的 `gzipSync` 计算 gzip 大小；支持 `--budget <文件>` 临时套用其他预算与 `-h/--help`；缺 `dist/`、缺产物、未知参数、预算文件不可读或内容非法均清晰报错并以退出码 1 结束；任意一项超出预算时输出明细并以退出码 1 结束。
- **CI 联动**：`.github/workflows/ci.yml` 的 `build` 检查在 `npm run build` 之后新增 `npm run size`，超出预算会直接让必需检查 `build` 失败而阻断合并；`package.json` 新增 `size` 脚本。
- **测试与文档**：新增 `tests/size-budget.test.ts` 5 项（字节格式化、全部通过摘要、原始与 gzip 同时超限、仅 gzip 超限、缺失 / 重复 / 非法预算报错）；README 新增「构建体积预算」小节并更新体积与项目结构；`ARCHITECTURE.md` 构建章节与测试说明同步；ROADMAP 勾选 D5 并更新推荐顺序；CHANGELOG `[Unreleased]` 追加条目；`CLAUDE.md` 更新命令与测试计数。

### 为什么这样做

- 路线图推荐顺序第一项 D5：项目一路新增功能与美术后，`play.html` 已从首发时的约 90 KB 增长到 170.6 KB；需要一个可重复、可进 CI 的体积守门员，防止某次改动无意引入大依赖、重复打包或内联大素材。
- 同时约束「原始大小 + gzip 大小」：原始大小防止把巨型未压缩文本藏进单文件，gzip 大小更接近真实网络传输成本；单文件 `play.html` 单独设预算，因为它才是离线分发与 Release 附件的主体。
- 纯函数放在 `core/`（`evaluateSizeBudget` / `formatSizeReport`）便于单测与覆盖率门槛，CLI 脚本只负责文件 IO、参数解析与退出码，与 `floor-view.ts` / `balance-report.ts` 的分工保持一致；`--budget` 覆盖参数让评审或实验性改动可以临时用更严格预算验证而不改仓库配置。
- 把 `npm run size` 接入 CI 的 `build` 任务而不只是文档里的本地命令：超预算时退出码 1 会失败必需检查，真正起到闸门作用。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；16 个测试文件 / **168 项**单元测试全绿；覆盖率语句 92.98%、分支 88.94%、函数 95.67%、行 96.39%（`core/size-budget.ts` 语句 / 函数 / 行 100%、分支 93.33%）。
- `npm run build && npm run size`：构建成功，`Standalone single-file build ready: dist/index.html, dist/play.html, play.html (170.6 KB)`；体积预算 **3/3 项通过**——JS 90.1 KB / gzip 27.9 KB（82% / 82%）、CSS 43.7 KB / gzip 9.5 KB（84% / 79%）、单文件 `play.html` 170.6 KB / gzip 46.7 KB（85% / 83%），累计 gzip 84.1 KB。
- CLI 实测：`--help` 正常；用 `.scratch/tight-budget.json` 把 JS 与单文件限值压到 1000 B 时，正确列出 4 条超限明细并以退出码 1 结束（1/3 项通过）；未知参数、缺少 `--budget` 取值、预算文件不存在均退出码 1；`play.html` 构建后无差异，确认本次改动不影响浏览器产物。
- 本项无界面 / 交互改动，未在本地重跑 E2E（CI 仍会运行 14 项，并新增 `build` 任务中的 `npm run size`）。

### 下一步

- 路线图推荐顺序更新为：**B5** 成就系统 → **A5** 压力板 / 联动闸门 → **E2** 试炼模式 → **E3** 可选环境音 → **C3** 英文界面（i18n）。
- 当前 `Unreleased` 包含 B4 操作回放、D3 楼层预览、C2 形状编码、A4 相位传送门、E1 扇区主题、D5 体积预算；v0.4.0 已发布，后续可择机切 `release/v0.5.0`。

## 2026-12-22 · E1 扇区主题变体与视觉打磨 — 每 3 层换一片「主机区域」

### 做了什么

- **扇区主题核心 `src/core/sector-theme.ts`**：`sectorThemeFor(floorNumber)` 每 3 层循环切换 4 组主题——`space` 深空 SPACE（点阵 `dots`）、`violet` 紫晶 VIOLET（斜纹 `diagonal`）、`emerald` 翡翠 EMERALD（菱形网格 `lattice`）、`copper` 熔金 COPPER（同心环 `rings`）；每组定义 `accent / accentRgb`、墙面（`wallFill / wallEdge / wallHighlight`）、`floorRgb`、`backdrop`、帧板渐变（`frameTop / frameBottom`）与 `texture`。非法层数（0 / 负数 / NaN / Infinity / 小数）安全钳制到第一档。
- **棋盘渲染 `render/renderer.ts`**：`draw()` 读取当前层主题——帧板改用主题渐变与强调色描边；新增 `drawFrameBraces` 沿圆角帧板四角绘制 HUD 风强调色角标；新增 `drawBackdropTexture` 在图块下方绘制主题色径向辉光、中心暗部纵深与程序化纹理（点阵圆点 / 45° 斜线 / 菱形交叉网格 / 同心环）；墙面与地板染色改用主题色板。所有语义色（0 青、1 琥珀、危险粉红、出口黄绿、传送门紫）仍固定读取 `render/theme.ts`，不随主题变化。
- **界面联动**：HUD 新增 `#game-theme` 主题标签（如「紫晶 · VIOLET」）；`App.updateGameUi` 同步 `body[data-sector-theme]`，`showTitle` 清除属性恢复默认；进场横幅追加主题代码（`SECTOR 04 / 06 · VIOLET`）。CSS 新增 `--theme-accent / --theme-accent-rgb` 与四档覆盖，驱动页面氛围光（`body::before` 双径向光斑）、`.board-wrap` 边框与辉光、`.theme-tag` 胶囊、`.floor-banner` 边框光晕与 `.panel-card h3` 强调条。
- **整体美术打磨**：`body::after` 在全页背景叠加极轻的 CRT 扫描线 + 暗角；自由模式卡片补齐顶边渐饰线（与每日卡片呼应）；侧栏面板增加内高光与柔和投影；技能/图例等既有玻璃质感保持。无任何图片素材与运行时依赖，仍全部由 Canvas 与 CSS 生成。
- **测试与文档**：新增 `tests/sector-theme.test.ts` 3 项；E2E 每日通关在每层循环中断言 `#game-theme` 与 `body[data-sector-theme]` 在第 3→4 层从「深空 · SPACE / space」切换为「紫晶 · VIOLET / violet」。README 新增「扇区主题与氛围」小节并更新体积与项目结构；`ARCHITECTURE.md` 渲染层新增「扇区主题」小节与测试说明；ROADMAP 勾选 E1 并调整推荐顺序；CHANGELOG `[Unreleased]` 追加条目；`CLAUDE.md` 更新测试计数与已完成迭代。

### 为什么这样做

- 用户提出「还是要点美工的，可以去 GitHub 看看有什么比较好的美术风格学习一下」。在 GitHub 上调研了几个零素材 / 程序化美术方向的开源项目：
  - **Solstice-Cipher**（`REXREUS/Solstice-Cipher`）：磨砂玻璃 HUD、选中时脉冲的霓虹边框、CRT 磷光扫描线与复古暗角、背景二进制矩阵——学习其「终端 + 光学」的克制霓虹语言与玻璃质感；
  - **circuit-breaker**（`fabioc-aloha/circuit-breaker`）：CRT 扫描线、色差闪光、电路迹背景与 reduced-effects 保留关键警告——学习其轻量 CSS/Canvas 特效分层与可访问性取舍；
  - **neon-survivors**（`holynova/neon-survivors`）：零外部资源、程序化模型与 Bloom / 清晰霓虹轮廓——印证「代码即美术」在轻量浏览器游戏里完全可行；
  - **Shattered Pixel Dungeon**（`00-Evan/shattered-pixel-dungeon`）与 **HyperRogue**：按区域 / 地带切换色板与视觉主题，为长线推进提供节奏感。
- 结合本项目定位，选择最能落地的组合：路线图 E1 的「每 3 层换主题」承载区域色板（Shattered PD / HyperRogue 思路），叠加程序化背景纹理、帧板 HUD 角标、主题联动玻璃面板与全页 CRT 扫描线/暗角（Solstice-Cipher / circuit-breaker 思路）。全部保持零素材、纯 Canvas + CSS，且 0 / 1 / 危险 / 出口的语义色不随主题改动，避免影响解谜可读性。
- 主题只改视觉、不碰 `core/` 规则与生成器；`sector-theme.ts` 放在纯函数核心中，让渲染层和 UI 共用同一份色板，也为后续 C3 主题化或 E2 手作关卡留出接口。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；15 个测试文件 / **163 项**单元测试全绿；覆盖率语句 92.71%、分支 88.80%、函数 95.28%、行 96.24%。
- `npm run build`：成功，`Standalone single-file build ready: dist/index.html, dist/play.html, play.html (170.6 KB)`（gzip 46.4 KB；常规 JS 约 90.1 KB gzip 27.8 KB、CSS 约 43.7 KB gzip 9.5 KB）。
- `npm run test:e2e`：**14 项**全部通过（44.1s）；每日 6 层真实键盘通关在每层检查主题标签与 `data-sector-theme`（1–3 层深空、4–6 层紫晶）。
- 浏览器实测（开发服务器）：标题页截图确认背景 CRT 扫描线、深空蓝氛围光与自由模式顶边饰线；种子 7 自由模式第 2 / 5 / 8 / 10 层截图确认四档主题——深空点阵、紫晶斜纹、翡翠菱形网格、熔金同心环——以及帧板四角标、墙面 / 地板染色、HUD 主题标签与面板标题强调条；390×844 移动端第 10 层无横向溢出（`scrollWidth = 390 = innerWidth`），头部模式胶囊、扇区、主题标签与退出按钮排版完整；控制台无报错。

### 下一步

- 路线图推荐顺序更新为：**D5** 性能与体积预算 → **B5** 成就系统 → **A5** 压力板 / 联动闸门 → **E2** 试炼模式 → **E3** 可选环境音。
- 当前 `Unreleased` 包含 B4 操作回放、D3 楼层预览、C2 形状编码、A4 相位传送门、E1 扇区主题；v0.4.0 已发布，后续可择机切 `release/v0.5.0`。

## 2026-12-22 · A4 相位传送门 — 同号踏入入口，直达配对出口

### 做了什么

- **新图块 `portal`（成对、单向）**：`TileType` 增加 `portal`，`Tile` 增加 `role: 'entry' | 'exit'` 与 `pairId`（从 1 起），入口带开启形态 `parity`（出口不带形态号）。`GameEvent` 新增 `teleport`（`from`、`to`、`parity`、`pairId`）。
- **规则（`core/rules.ts`）**：
  - 落点结算（移动与原地翻转共用）按新形态处理：落在入口传送门且 `tile.parity === player.parity` 时，找到同 `pairId` 的出口格；若出口格没有敌人，玩家移到出口格（形态不变、不额外耗步）并产生 `teleport` 事件；出口缺失或被敌人占据时留在入口格（入口格等同普通地板）。传送发生在常规落点效果之后、拾取与出口检查之前，所以传送后按最终所在格结算拾取（实测击败站在入口上的故障体后同回合传送、并在出口格拾取数据核）。
  - 错号落在入口格时等同地板站上去，之后原地翻转（`wait`）凑成同号即可触发传送；出口格可安全站立、不会反向传送。分裂体子体生成时排除传送门格；传送门不阻挡哨兵视线，故障体可正常走上传送门格。`previewMove` 新增 `teleports` 与 `teleportTo`（出口被占 / 无配对时 `teleports: false`）。
- **求解器（`core/solver.ts`）**：新增局部 `resolveLanding`，把踏入开启入口的移动落点改写为配对出口格（若出口被 `blockedByEnemy` 占据则按普通格处理），原地翻转分支同样处理（可站在入口上 `wait` 开启）。传送不引入新状态维度，掩码拾取与代价均按最终落点计算。
- **生成器（`core/generator.ts`）**：`FloorParams.portals`：第 1 层 0 对、第 2–5 层 1 对、第 6 层起 2 对。放置顺序在电容格之后、校验位之前（`used` 与 `type === 'floor'` 双重排除，后续物品 / 敌人不会占传送门格）：候选需距起点 ≥ 2、距出口格 ≥ 2、与已有传送门间隔 ≥ 2；入口随机、出口与入口优先相距 ≥ 4（退而求其次 3 / 2），入口形态随机；放不下返回 `null` 整层重试。第 1 层循环 0 次、不消耗 RNG，既有首层地图与手动 E2E 步骤保持不变。
- **存档校验（`core/resume.ts`）**：接受 `portal` 图块并要求合法 `role`、正整数 `pairId`（1–99），入口必须带形态号；非传送门图块若出现 `role` / `pairId` 一律拒绝。
- **表现**：
  - `renderer.ts` 新增 `drawPortal`：入口沿用 C2 的 0 圆 / 1 棱形状编码（圆环 / `chamferRectPath`），中心显示形态号，两条旋转涡弧暗示向内吸引；输出为紫色虚线环 + 四向向外箭头 + 中心点；下缘 1 / 2 个小圆点表示配对编号。开启时入口按新形态发紫光。
  - `drawHints`：`preview.teleports` 时入口描边改为紫色，并给配对出口加紫色描边、两端用虚线相连。
  - `handleEvents` 新增 `teleport`：玩家平滑坐标直接对齐出口，入口 / 出口两端紫色扩散环与粒子，出口飘「传送」字样；`sfx.ts` 新增 `teleport` 上滑提示音。
  - `theme.ts` 新增 `portal: '#b48cff'` / `portalRgb`；`styles.css` 新增 `--portal` / `--portal-rgb`（高对比 `#d0b8ff`）与 `.glyph-portal.in.z / .in.o / .out` 图例样本。侧栏与帮助页各新增「相位传送门」图例条目与说明，`next-rule` 文案补上传送门。
- **CLI / 报告**：`core/floor-view.ts` 新增 `2→3`（第 1 对）、`4→5`（第 2 对）字符、图例第三行与「传送门 N 对」统计；`core/simulate.ts` 新增 `avgPortals` 列。`tests/helpers.ts` DSL 支持 `2 / 3 / 4 / 5`。
- **测试**：`tests/rules.test.ts` 新增 7 项（同号传送只翻转一次、错号停在入口并可翻转开启、预览暴露 `teleports / teleportTo`、按对配对、出口被占取消、缺出口按普通格、分裂体不生在传送门格）；`tests/solver.test.ts` 新增 4 项（隔墙仅靠传送门连通且需 `wait`、同号直达、出口被敌占取消、无出口按普通地板）；`tests/resume.test.ts` 新增 2 项（传送门快照往返、非法 `role / pairId / 缺形态号 / 非传送门带字段` 拒绝）；生成器、楼层预览、模拟测试补充传送门数量 / 配对 / 统计 / 报告列断言。`tests/replay.test.ts` 的每日通关 / 失败铺路改用 `e2e/helpers.ts` 的敌人感知 A* 与 BFS 速死规划器——新地图让旧的「静态求解器反复重试」在 2026-12-22 第 6 层会掉血致死、2026-12-20 会卡在 `playing`，属于测试铺路脆弱而非规则问题。
- **文档**：README 棋盘元素新增传送门行并更新提示、形状编码、体积、测试计数与报告基线；`ARCHITECTURE.md` 同步数据模型、结算管线、生成 / 求解、ASCII 视图、渲染 / 音效、测试策略；ROADMAP 勾选 A4 并更新推荐顺序；CHANGELOG `[Unreleased]` 追加条目；CLAUDE.md 更新测试计数与已完成迭代。

### 为什么这样做

- 路线图推荐顺序第一项 A4。采用「单向入口 → 出口」而不是双向传送：路线图要求「入口与出口用不同标记」，单向让每个图块角色固定（入口显示形态号、出口是虚线箭头环），不会出现到达即被弹回的歧义；同时完全满足「落上传送门后按新形态结算并传送到配对门」。
- 入口按形态号开启：与闸门（同号才可通过）、电容格（同号充能）、干扰区（同号受伤）保持同一套「按新形态结算」语言；错号时入口格等同地板，原地翻转即可开启，给翻转次数资源增加一种用法。入口轮廓沿用 C2 的 0 圆 / 1 棱形状编码，不看颜色也能读出形态号。
- 求解器只改写落点格子，不增加状态维度，因此 0-1 BFS 的复杂度与生成器 48 次重试预算基本不变；30 种子 × 6 层继续零兜底 100% 可解。
- 传送门从第 2 层起出现：第 1 层不消耗随机数，既有每日首层、移动端 / 桌面手动按键 E2E 与文档示例都不受扰动；第 6 层 2 对给每日终层增加一点「先看配对再走位」的思考量。
- 出口被敌人占据时取消传送而不是踩进敌人格：规则上不存在「传送即击破」的模糊结算，求解器把初始敌人视为障碍时与规则行为一致（敌人格不可入，传送同样失败）。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；14 个测试文件 / **160 项**单元测试全绿；覆盖率语句 92.68%、分支 88.78%、函数 95.23%、行 96.22%（`rules.ts` 96.54% 语句、`solver.ts` 98.24%、`generator.ts` 90.12%、`floor-view.ts` 98.5%）。
- `npm run build`：成功，`Standalone single-file build ready: dist/index.html, dist/play.html, play.html (165.5 KB)`（gzip 45.3 KB；常规 JS 88.86 KB gzip 27.64 KB、CSS 43.06 KB gzip 9.38 KB）。
- `npm run report`（30 种子 × 6 层）：可解率 100%、兜底 0、失血样本 6.7%、平均失血 0.00→0.23、平均步数 14.9→28.0、平均翻转 0.2→1.4；第 2 层起传送门均值 1.0 / 1.0 / 1.0 / 1.0 / 2.0。`npm run floor -- --seed 123 --floor 4` 显示 `2` 在 (2,1)、`3` 在 (1,6) 且统计「传送门 1 对」，`--seed 1 --floor 1` 为 0 对。
- `npm run test:e2e`：**14 项**全部通过（1.1m）；每日 6 层真实键盘通关用例耗时 53.9s，实际经过第 5 / 6 层传送门并走到胜利结算。
- 浏览器实测（`.scratch/portal-shot.ts` 对生产构建 `dist/play.html`，Chromium；每日 2026-12-19 通关计划）：计划中第 5 层第 2 步（击败站在入口上的故障体后同回合传送到 (2,4) 并拾取出口格数据核）与第 6 层第 4 步（(2,7) 入口 → (7,6) 出口，2 对传送门同屏）触发传送；桌面 1280×800 与移动端 390×844 的步数分别 81→82、104→105，结算分数 4,150，帮助页含「相位传送门（入口 → 出口）」条目，两尺寸结算 / 帮助 / 游戏界面横向溢出均为 0，控制台零报错。截图确认：入口 0 为圆形紫环 + 形态号 0、入口 1 为切角方环 + 形态号 1、出口为紫色虚线环 + 四向外箭头、配对圆点 1 / 2 可辨；下一步传送时入口与出口同时紫色描边并有虚线相连；传送后出口出现「传送」飘字与紫色粒子；侧栏图例与帮助页图例新增条目排版正常，390px 下无溢出。

### 下一步

- 路线图推荐顺序更新为：**D5** 性能与体积预算 → **B5** 成就系统 → **A5** 压力板 / 联动闸门 → **E1** 扇区主题变体 → **E2** 试炼模式（手作关卡）。
- 当前 `Unreleased` 包含 B4 操作回放、D3 楼层预览、C2 形状编码、A4 相位传送门；v0.4.0 已发布，后续可择机切 `release/v0.5.0`。

## 2026-12-22 · C2 色弱友好图案编码 — 不靠颜色也能分辨形态

### 做了什么

- **统一形状语言（0 偏圆 / 1 偏棱）**：在保留 0 / 1 数字与青 / 琥珀配色的基础上，为四类按形态结算的元素增加与颜色无关的轮廓差异：
  - **闸门**：形态 0 为圆形舱门（半径 0.42 格，左右各一条水平闩线）；形态 1 为切角方棱门（`chamferRectPath` 切角 0.24 格，上下各一条竖直闩线）。
  - **干扰区**：形态 0 为圆角框 + `/` 斜纹；形态 1 为切角框 + `\` 斜纹；同时把条纹从 5.5% 线宽 / 0.11 透明度（未激活）与 0.24（激活）提高到 7.5% 线宽 / 0.22 与 0.4，远看也能分辨方向。危险激活仍是粉红边框 + `-1`，不改变形状。
  - **电容格**：形态 0 为圆形电池（半径 0.24 格），形态 1 为菱形电池（半对角 0.2 格）；已充能空壳分别保留小圆 / 小菱形轮廓并叠加斜线，空壳状态一眼可认。
  - **故障体**：形态 0 为圆环体（外圆 + 0.72 半径内环，不旋转）；形态 1 为旋转 8 角尖刺星（尖角比 0.8）。两者都保留故障条与形态数字。
- **渲染辅助**：`renderer.ts` 新增 `chamferRectPath`；`drawStatic` 用局部 `traceFrame()` 统一填充、斜纹裁剪与描边路径；`drawCapacitor` / `drawGate` / `drawEnemy` 按 `parity` 分支绘制轮廓。
- **图例同步**：侧栏图例与帮助页图例中闸门、干扰区、电容格、故障体四项改用 `.glyph-pair` 并排展示 0 / 1 两个形状样本（CSS 圆形、切角方框、`135deg` / `45deg` 斜纹、伪元素圆 / 菱形、`clip-path` 星形），条目文案加入形状提示，并在两处图例末尾新增「形状编码」说明段；帮助页四条元素说明补充形状句子。
- **文档**：README 棋盘元素后新增「形状编码（不依赖颜色）」说明并更新构建体积；`ARCHITECTURE.md` 渲染层补充形状编码细节；`ROADMAP.md` 勾选 C2 并更新推荐顺序；CHANGELOG `[Unreleased]` 追加条目；`CLAUDE.md` 更新已完成迭代（测试计数保持 148 项）。

### 为什么这样做

- 路线图推荐顺序第一项 C2：原有画布已用颜色与数字区分形态，但对色觉差异玩家或低饱和屏幕，青 / 琥珀两色容易混淆；数字虽能读，但在 13×13 深层小格子里不够快。统一成「0 = 圆 / `/`，1 = 棱 / `\`」后，靠轮廓与纹理就能瞬间分辨，同时数字和颜色继续保留，三种线索互相印证。
- 只改四类按形态结算的元素（闸门、干扰区、电容格、故障体）：哨兵与分裂体已有独特的类型轮廓（方形炮台 / 双叶圆形），且仍带数字；不额外改动它们以保持类型辨识度与本次范围收敛。
- 干扰区条纹方向是最省像素的纹理编码，但原透明度太低；提高对比度后 `/` 与 `\` 在地板背景上清晰可见。电容空壳加斜线避免「小圆 / 小菱形」被误认成未激活电池。
- 图例并排画两个形状样本，比只换颜色或只写文字更能直接教会玩家这套形状语言。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；14 个测试文件 / **148 项**单元测试全绿；覆盖率语句 92.36%、分支 88.50%、函数 95.00%、行 95.98%（本次为渲染层与图例样式改动，未新增单测）。
- `npm run build`：成功，`Standalone single-file build ready: dist/index.html, dist/play.html, play.html (159.4 KB)`（gzip 43.5 KB；常规 JS 约 82.3 KB gzip 25.6 KB、CSS 约 41.7 KB gzip 9.1 KB）。
- `npm run test:e2e`：**14 项**全部通过（43.7s）。
- 浏览器实测（开发服务器，种子 7 自由模式第 10 层 13×13）：截图确认圆形 0 闸门 / 切角 1 闸门、`/` 与 `\` 干扰区（激活粉红 1 与未激活青色 0 均清晰）、圆形 0 / 菱形 1 电容格、圆环 0 / 星形 1 故障体；把一对 0 / 1 电容标记为 `spent` 后，截图确认空壳圆 + 斜线与空壳菱形 + 斜线；侧栏图例、帮助页图例与形状编码说明在 800px 与 390×844 移动端宽度下均无横向溢出（`scrollWidth === innerWidth`）。

### 下一步

- 路线图推荐顺序更新为：**A4** 相位传送门 → **D5** 性能与体积预算 → **B5** 成就系统 → **A5** 压力板 / 联动闸门 → **E1** 扇区主题变体。
- 当前 `Unreleased` 包含 B4 操作回放、D3 楼层预览、C2 形状编码；v0.4.0 已发布，后续可择机切 `release/v0.5.0`。

## 2026-12-21 · D3 楼层可视化脚本 — `npm run floor` 终端看地图与可解性

### 做了什么

- **核心视图 `src/core/floor-view.ts`**：`renderFloorAscii(floor)` 把 `FloorState` 渲染为逐行 ASCII，字符与 `tests/helpers.ts` 的地图 DSL 完全一致（`S` 起点、`E` 出口、`#` 墙、`.` 地面、`0/1` 闸门、`x/y` 干扰区、`c/d` 电容格、`a` 校验位、`m` 数据核、`g/h` 故障体、`s/t` 哨兵、`p/q` 分裂体；成对字符前者形态 0、后者形态 1）；`void` 输出空格，已收集物品不显示。`formatPath(path)` 把动作序列转成 `↑ → ↓ ←`（原地翻转为 `·`），空路径输出「（无需移动）」。
- **预览渲染 `renderFloorView({ seed, floorNumber, budget? })`**：调用 `generateFloor` 与 `solveFloor`（默认预算 `BALANCE.generator.maxSolveHpLoss`），输出标题、种子与种子码、尺寸 / 预算、起点状态（形态 / 完整度 / 翻转次数 / 出口锁定所需校验位）、ASCII 地图、两行图例、图块与敌人统计，以及「可解 / 不可解」、最小失血、路径步数（移动 / 原地翻转分开计数）和方向序列。
- **CLI `scripts/floor-view.ts` + `npm run floor`**：只负责解析参数。`--seed` 接受非负 32 位整数或 1–7 位 36 进制种子码（十进制数字优先按数字解析）；`--floor` 为 1–999 的整数；默认种子 1 / 扇区 1；`-h / --help` 打印用法；缺少取值、未知参数、非法种子或越界扇区都输出用法并以退出码 1 结束。
- **测试**：新增 `tests/floor-view.test.ts` 6 项——全部字符往返渲染、`void` 与已收集物品、`formatPath` 箭头与空路径、4 层（种子 123）预览确定性与地图 / 统计 / 求解摘要一致性、10 层 13×13 与分裂体数量、预算为 -1 时的不可解输出分支。
- **文档**：README 质量命令与项目结构加入 `npm run floor`、`core/floor-view.ts`、`scripts/floor-view.ts`，新增「楼层预览脚本」小节；`ARCHITECTURE.md` 在「生成器与求解器」下新增「楼层可视化」小节并补充测试说明与覆盖率；`ROADMAP.md` 勾选 D3 并更新推荐顺序；CHANGELOG `[Unreleased]` 追加条目；`CLAUDE.md` 更新命令与测试计数。

### 为什么这样做

- 路线图推荐顺序第一项 D3：设计评审或调数值时，需要一个不打开浏览器的确定性视图，直接把种子 → 地图 → 可解性链路展示出来。
- 字符直接沿用测试地图 DSL：终端里看中的地图可以不改一个字符粘贴进 `makeFloor([...])` 复现；图例把容易混的 `x/y`、`c/d`、`g/h`、`s/t`、`p/q` 列清楚，并把闸门直接写作 `0/1`。
- 视图逻辑放在 `core/`（纯函数、可单测、进覆盖率门槛），CLI 脚本只做参数解析与输出，和 `balance-report.ts` 的分工保持一致；`renderFloorView` 同时展示移动与原地翻转步数，便于判断关卡是否依赖翻转资源。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；14 个测试文件 / **148 项**单元测试全绿；覆盖率语句 92.36%、分支 88.50%、函数 95.00%、行 95.98%（`core/floor-view.ts` 98.36% 语句 / 97.43% 分支）。
- `npm run build`：通过；`play.html` 内容未变化（新模块不被浏览器入口引用）。
- CLI 实测：`npm run floor -- --seed 123 --floor 4` 输出 11×11 地图、统计（闸门 4 · 干扰区 8 · 电容格 3 · 校验位 3 · 数据核 6 · 故障体 2 · 哨兵 1 · 分裂体 0）与「可解（最小失血 0 / 3 · 路径 31 步：移动 31 · 原地翻转 0）」及方向序列；`--seed 000003F` 输出与 `--seed 123` 逐字节相同；`--seed 1 --floor 10` 输出 13×13、分裂体 2、路径 34 步（原地翻转 1）；`--help` 正常；`--seed bad-seed`、`--floor 0`、`--floor 1000`、`--seed 4294967296`、`--seed` 缺值、未知参数均返回退出码 1。
- 本项无界面 / 输入改动，未在本地重跑 E2E（CI 仍会运行 14 项）。

### 下一步

- 路线图推荐顺序更新为：**C2** 色弱友好图案编码 → **A4** 相位传送门 → **D5** 性能与体积预算 → **B5** 成就系统 → **A5** 压力板 / 联动闸门。
- 当前 `Unreleased` 包含 B4 操作回放与 D3 楼层预览；v0.4.0 已发布，后续可择机切 `release/v0.5.0`。

## 2026-12-21 · B4 操作记录与回放 — 结算页逐步重看整局

### 做了什么

- **操作日志与模块选择**：`RunState` 新增 `actions: Action[]` 与 `modulePicks: (ModuleId | null)[]`。`applyAction` 在行动通过校验后（落点结算与清层 / 死亡分支之前）把动作追加到 `next.actions`，所以被阻挡的尝试不入日志，而清层与致命一击的那一手会被记录；`advanceFloor` 在层间推进时把本次实际生效的模块（未提供或不在三选一候选中为 `null`）追加到 `next.modulePicks`，索引 0 对应第 1 层清除后；终层进入 `won` 不追加。所有原状态保持不可变。`normalizeRunState` 校验两个字段（操作名白名单、`null` 或合法模块 id），旧版本快照缺失时补为空数组，续玩不受影响。
- **只读回放引擎 `src/core/replay.ts`**：`replayRun(source)` 用 `createRun({ mode, seed, dayKey })` 重建初始状态，按 `source.actions` 依次 `applyAction`，每当状态进入 `floorClear` 就按 `source.modulePicks[floorNumber - 1] ?? null` 调 `advanceFloor`，所有动作消费完后继续推进终层直到 `won`。返回 `ReplayFrame[]`（`kind: 'start' | 'action' | 'advance'`、`action`、`module`、`state`、`events`）；记录里已无法执行的动作会被跳过，结束后多余的动作被忽略。`formatReplayFrame(frame)` 输出中文步骤说明（起点 / 四个方向与原地翻转 / 清层 / 信号中断 / 进入扇区并装配模块 / 回路稳定 · 结算）。
- **结算页「重放本局」与回放视图**：结算页行动区新增 `#btn-watch-replay`（「重放本局」，位于「再来一局」之后）；`App.startReplay()` 计算帧序列并存进 `App.replay = { frames, index, playing, timer }`，复用游戏屏幕、棋盘、HUD 与渲染器，但完全不改 `this.state`、不调用 `persistActiveRun`、不写存档。模式胶囊显示「回放 · 每日回路 / 自由回路」并加 `.is-replay` 样式；棋盘下方 `#replay-bar` 显示步数计数（第 X / N 步）、当前步骤说明、进度滑块 `#replay-scrub`，以及上一步 / 播放-暂停（末帧为「重播」）/ 下一步 / 退出回放按钮；回放时隐藏触屏方向键与 `#btn-exit`。向前逐步时触发 `renderer.handleEvents` 与 `sfx.playEvents`，后退或拖动只切换状态；自动播放每 420ms 一步并在末帧停止。键盘：`← →` 上一步 / 下一步、`Space` 播放 / 暂停、`Enter` 或点按棋盘下一步、`Esc` / 顶部品牌退出回放回到结算页；打开帮助 / 设置会暂停自动播放，帮助页关闭后回到回放视图。
- **样式**：`.replay-bar` 玻璃卡片（桌面与 920px 以下单列），`.replay-btn` / `.replay-toggle` / `.replay-exit` 配色（退出用危险色、播放用出口黄绿），`body.replay-active .board-wrap` 把桌面棋盘从 `calc(100dvh - 238px)` 缩到 `calc(100dvh - 292px)`，让 1280×800 下回放控制条完整落在首屏内；`stopReplay()` 统一清掉残留的扇区横幅 `.show` 类。
- **文档与帮助**：`index.html` 帮助页「操作」补充回放说明；README 新增「回放」小节、操作表两行，更新测试计数与体积；`ARCHITECTURE.md` 补充数据模型、`core/replay.ts`、`advanceFloor` 记录规则、回放 UI 流程与测试说明；`ROADMAP.md` 勾选 B4 并调整推荐顺序；CHANGELOG `[Unreleased]` 追加条目；`CLAUDE.md` 更新测试计数。

### 为什么这样做

- 路线图推荐顺序第一项 B4：核心是确定性的，`applyAction` / `advanceFloor` 又都是纯函数，只要把「被接受的操作」与「每层实际选择的模块」记进 `RunState`，就能用同一套规则逐帧重建整局，不需要另存快照序列。选择在 `applyAction` 落点结算之前记录动作，是为了不遗漏清层与致命一击这两类会提前返回的分支。
- `modulePicks` 与 `actions` 分开记录：模块选择发生在两次行动之间（`advanceFloor`），显式记录每层是否真的选了模块、选了哪一个，比从 `modules` 长度反推更稳妥（快照里的 `modules` 可能来自更早的测试或旧存档）。
- 回放直接复用游戏屏幕的渲染器、HUD 与输入拦截，而不是新建独立的迷你播放器：棋盘绘制、粒子、音效与「下一次落点」提示自动保持一致，移动端布局也只需给控制条排一次 `order`。
- 回放期间只读：不调用 `persistActiveRun`、不碰 `resultRecorded`，退出回放只是切回已渲染好的结算页；`E2E` 直接断言 `parity01.run.v1` 为 `null` 且 `parity01.save.v1` 字节不变。
- 桌面回放缩小棋盘：默认棋盘按 `100dvh - 238px` 计算，加上约 100px 高的回放控制条会在 1280×800 下把按钮挤出首屏；`body.replay-active` 只影响回放视图，退出即恢复。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；13 个测试文件 / **142 项**单元测试全绿；覆盖率语句 92.05%、分支 88.09%、函数 94.51%、行 95.82%（`core/replay.ts` 100% 语句 / 96.15% 分支）。
- `npm run build`：成功，`Standalone single-file build ready: dist/index.html, dist/play.html, play.html (155.4 KB)`（gzip 42.9 KB）。
- `npm run test:e2e`：**14 项**全部通过（26.9s）。每日 6 层真实键盘通关用例在结算后进入「重放本局」：核对模式胶囊、`第 1 / 151 步` 与「起点 · 扇区 01」、按钮与 `← →` 步进、`Space` 自动播放 / 暂停、拖动滑块到末帧后 HUD 分数 4,185 / 步数 / 模块与真实终局一致、按钮变为「重播」；`Esc` 退出回放回到结算页，`parity01.run.v1` 为 `null` 且 `parity01.save.v1` 字节未变。自由模式失败结算用例也完成回放步进与退出回放验证。
- 浏览器实测（`.scratch/replay-shot.ts` 对生产构建 `dist/play.html`，Chromium）：桌面 1280×800 与移动端 390×844 均完成整局每日通关 → 结算 → 回放；桌面第 19 步显示「进入扇区 02 · 装配脉冲电容」、扇区 02、模块「脉冲电容」，末帧分数 4,185；两尺寸下结算页与回放页横向溢出均为 0，控制条（桌面 752px 宽、移动 358px 宽）与四个按钮（移动端单行宽 45–71px）完整可见，控制台零报错；回放时不再残留上一层的「SECTOR 06 / 06」横幅。截图确认桌面棋盘在回放时缩小后，步数 / 滑块 / 四个按钮全部落在 800px 首屏内；移动端 NEXT 卡片在棋盘上方、回放条紧随棋盘之后。

### 下一步

- 路线图推荐顺序更新为：**D3** 楼层可视化脚本 → **C2** 色弱友好图案编码 → **A4** 相位传送门 → **D5** 性能与体积预算 → **B5** 成就系统。
- 当前 `Unreleased` 仅有 B4 操作记录与回放；v0.4.0 已发布，后续可按需要切 `release/v0.5.0` 或继续累积。

## 2026-12-21 · C1 设置面板 — 音效、减少动态效果与高对比配色

### 做了什么

- **设置模型**：`core/progress.ts` 的 `Settings` 扩展为 `{ sound, reducedMotion, highContrast }`，默认 `true / false / false`；`normalizeSave` 为旧存档缺失字段补默认值，非布尔值回退默认。
- **设置面板**：顶栏新增「设置」按钮（`#settings-btn`），打开原生 `<dialog id="settings-dialog">`：三行开关（音效、减少动态效果、高对比配色），每行有标题与说明文字；支持点击整行切换、键盘 `Space` 切换与 `Esc` / 「完成」关闭；对话框打开时 `input.ts` 暂停游戏键盘输入。顶栏「音效 开 / 关」按钮与面板中的音效开关共享 `settings.sound`，即时同步；音效开启时播放点击反馈。
- **即时应用**：`App.applySettings()` 统一把设置同步到 `Sfx`、`body.reduce-motion` / `body.high-contrast` 类、`AmbientBackground.setForcedReducedMotion` 与 `Renderer.setForcedReducedMotion`。环境背景与渲染器都以「系统 `prefers-reduced-motion` || 用户强制」计算有效值，并监听系统偏好变化；环境背景的 rAF 循环现在可停止 / 恢复（`start` / `stop` / `syncMotion`），开启减少动态后立即停在当前帧并继续响应窗口尺寸变化。
- **样式**：`body.reduce-motion` 镜像系统减少动态的 CSS 规则（动画 / 过渡缩短、滚动改为瞬时）；`body.high-contrast` 覆盖主题变量（更黑背景、纯白文字、更亮且对比更高的 0 / 1 / 危险 / 出口色、更强边框），叠加棋盘 `filter: contrast(1.12) brightness(1.12) saturate(1.1)`、压暗环境背景 50% 与不透明顶栏按钮 / 对话框；设置面板开关用自绘 `.switch`（隐藏原生 checkbox、可见焦点环）。
- **文档**：README 新增「设置」小节；帮助页操作卡补充设置说明；`ARCHITECTURE.md` 更新 `Settings` 结构、UI 状态机（设置）、渲染 / 环境背景可访问性与测试说明；ROADMAP 勾选 C1 并更新推荐顺序；CHANGELOG `[Unreleased]` 追加条目；CLAUDE.md 更新测试计数。

### 为什么这样做

- 路线图推荐顺序第一项 C1：把音效、减少动态效果与高对比配色集中管理，且对旧存档零破坏。
- 用 `settings` 布尔值而不是三态 `system / on / off`：默认行为保持跟随系统，开关只表达「强制减少动态」，语义简单、UI 只需一个开关；与系统偏好取或保证系统级无障碍设置始终优先。
- 高对比以 CSS 变量 + 棋盘滤镜为主，不改动画布绘制代码，就能同时覆盖标题页、游戏 HUD、结算、帮助与对话框；减少动态通过可停止的 rAF 循环实现真正停帧，而非仅隐藏。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；12 个测试文件 / **132 项**单元测试全绿；覆盖率语句 91.43%、分支 87.07%、函数 94.30%、行 95.60%。
- `npm run build`：成功，`Standalone single-file build ready: dist/index.html, dist/play.html, play.html (146.9 KB)`。
- `npm run test:e2e`：**14 项**全部通过（42.2s）；新增「applies and persists display settings from the settings dialog」用例（三项开关即时生效、`body` 类名、棋盘滤镜、存档、刷新保持、关闭与恢复默认）。
- 浏览器实测（开发服务器）：桌面打开设置面板截图确认三行开关与说明排版；切换后 `body.className = "reduce-motion high-contrast"`、存档写入 `{ highContrast: true, reducedMotion: true, sound: true }`、棋盘滤镜生效；高对比标题页截图正常；375×812 移动端标题三按钮不换行、设置面板宽 339px 居中且无横向溢出；清空存档重载后恢复默认。

### 下一步

- 路线图推荐顺序更新为：**B4** 操作记录与回放 → **D3** 楼层可视化脚本 → **C2** 色弱友好图案编码 → **A4** 相位传送门 → **D5** 性能与体积预算。
- `Unreleased` 已累积 B2 每日记录日历、A3 分裂体、C1 设置面板，可择机切 `release/v0.4.0` 发布。

## 2026-12-21 · A3 分裂体（Splitter）— 击破后一分为二的深层敌人

### 做了什么

- **核心规则**：`EnemyKind` 增加 `splitter`；新增 `SpawnedEnemy` 与事件 `{ type: 'enemiesSpawned'; from; spawned }`；`BALANCE.score.splitterKill = 60`、`splitterKillValueFor(modules)`（猎手协议同样 +20）。击破分裂体（同号走入）后，按固定 `CARDINALS` 顺序（上、右、下、左）检查其相邻格，取前两个可落脚格（非 `wall / void / gate / exit`、无其他敌人、非当前玩家位置；玩家刚离开的旧格此时已空出，可以使用），依次生成形态 0、形态 1 的故障体，`id` 从 `max(3000, 现有最大 id) + 1` 递增；可落脚格不足时按顺序尽量生成，0 个则直接湮灭。`applyAction` 在行动开始时记录 `actingIds`，敌人阶段只处理这些「本回合开始前已存在」的敌人，因此新分裂出的故障体当回合不行动、下一回合才正常追击 / 攻击。分裂体本身在敌人阶段不移动也不攻击，并会像其他敌人一样挡住错号攻击与移动。
- **生成器**：`floorParams.splitters` 为第 7–9 层各 1 个、第 10 层起 2 个（`id` 从 3000 起，确定性出现）；放置条件与哨兵一致（距起点 ≥ 4，备用 3；与所有敌人间隔 ≥ 2；不占物品 / 特殊格）。第 1–6 层（每日回路）参数不变，已有每日种子与 E2E 计划不受影响；求解器继续把初始敌人视为静态障碍并验证可解性。
- **渲染与音效**：`drawSplitterBody` 绘制双叶圆形身体（两个随呼吸胀缩的圆形细胞核 + 形态数字 + 可击破发光 / 相邻准星框）；`handleEvents` 处理 `enemiesSpawned`：击破点扩散环与粒子、每个新故障体处对应形态色环与爆发、下方飘出「分裂 / 湮灭」字样并触发震屏；`sfx.ts` 新增 `split` 音效（两段上行三角波）并映射事件。
- **界面与数据兼容**：侧栏图例与帮助页新增分裂体条目（含 `.glyph-splitter.z/.o` 双圆点样式）；NEXT FORM 说明加入分裂体；`normalizeRunState` 接受 `splitter` 敌人；平衡模拟报告新增「分裂体」列与 `avgSplitters` 统计，兜底识别把 `params.splitters > 0` 计入。
- **测试**：`tests/helpers.ts` 新增地图字符 `p/q`（形态 0/1 分裂体）；`tests/rules.test.ts` 新增 6 项分裂体测试（不动/不攻击/错号阻挡、按上→右固定顺序分裂为先 0 后 1 且新故障体当回合不行动、下一回合正常命中/抵消、跳过墙并使用玩家旧格、四周封死时湮灭、仅一格可用时生成单只 + 猎手加成、不覆盖闸门 / 出口 / 墙）；`tests/generator.test.ts` 校验 7–10 层故障体 / 哨兵 / 分裂体数量与可解性；`tests/resume.test.ts` 与 `tests/simulate.test.ts` 同步。

### 为什么这样做

- 路线图推荐顺序第一项 A3：给 7 层以上的自由模式深层增加「击杀的代价」——分裂体本身没有直接威胁，但处理它会产生两只形态相反的故障体，玩家需要考虑击杀时机、站位（避免新故障体立刻贴身）或干脆绕开；每日 6 层不受影响，难度曲线保持平滑。
- 固定方向顺序 + 先 0 后 1 + 递增 id：分裂结果完全确定，便于单元测试与后续回放；新故障体当回合不行动（`actingIds` 快照）避免「刚击破就立刻被两只新敌人夹击」的不可读体验。
- 首版把分裂体定为固定不动，与哨兵（视线）、故障体（追击）形成三种清晰的行为类型；求解器无需扩展（它从不击破敌人），生成器只在深层加入即可保持 30 种子 × 6 层质量红线不变。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；12 个测试文件 / **131 项**单元测试全绿；覆盖率语句 91.43%、分支 86.88%、函数 94.30%、行 95.60%。
- `npm run build`：成功，`Standalone single-file build ready: dist/index.html, dist/play.html, play.html (140.5 KB)`。
- `npm run test:e2e`：**13 项**全部通过（26.0 秒）；每日 6 层、续玩、离线单文件、移动端等用例不受影响。
- 浏览器实测（开发服务器 + 调试句柄，自由模式 `seed=1` 第 7 层）：截图确认双叶分裂体渲染与可击破发光；玩家从 (3,6) 向下击破 (3,7) 的分裂体后，`kills=1`、`score=60`、完整度保持 4（新故障体未当回合行动），列表新增 `id 3001` 形态 0 于 (3,6) 与 `id 3002` 形态 1 于 (3,8)，与固定方向顺序一致。

### 下一步

- 路线图推荐顺序更新为：**C1** 设置面板 → **B4** 操作记录与回放 → **D3** 楼层可视化脚本 → **C2** 色弱友好图案编码 → **A4** 相位传送门。
- 当前 `Unreleased` 已包含 B2 日历与 A3 分裂体；后续累积到合适体量再切 `release/v0.4.0` 发布。

## 2026-12-20 · B2 每日记录日历

### 做了什么

- **纯函数**（`src/core/daily.ts`）：新增 `dayKeyFromNumber` / `shiftDayKey` 做日期键算术（沿用 UTC 天数），`dailyCalendar(dailyBest, today, days = 14)` 以 `today` 为最后一天返回 `DailyCalendarCell[]`（`dayKey / month / day / completed / score / isToday`）；窗口钳制 1–60 天（非法天数回退 14），仅接受有限非负分数视为已完成。
- **标题页 UI**：每日回路卡片在状态提示与主按钮之间新增原生 `<details id="daily-calendar">`，`summary` 左侧「每日记录 · 最近 14 天」、右侧 `#daily-calendar-meta` 显示「完成 N 天」或「尚无记录」；展开后 `<ol id="daily-calendar-grid">` 渲染 7 列 × 2 行共 14 格：日期 `M/D` + 最佳分数（已完成为黄绿，今天为青色描边；未完成显示 `—`，今天未完成显示「待挑战」）。每格写入 `data-day`、`data-completed`、`aria-current="date"` 与 `title` / `aria-label`（如「12月 18 日 · 1,200 分」「12月 19 日（今天） · 今日待挑战」）。`App.renderTitle()` 每次回到标题都会重建，通关后立即反映。
- **样式**（`src/styles.css`）：`.daily-calendar` 折叠条 + 7 列网格；桌面与 390px 窄屏自适应，格子文字超长省略。展开箭头旋转遵循 `prefers-reduced-motion` 全局降级。
- **测试**：`tests/daily.test.ts` 新增 4 项（共 123 项）；`e2e/game.desktop.spec.ts` 新增 1 项（预置 `dailyBest` 校验摘要「完成 2 天」、默认折叠、14 格、首格 / 今天 / 已完成 / 未完成 / 窗口外日期与 aria-label），并在完整每日通关后返回标题校验「完成 1 天」与今日格子显示分数；`e2e/game.mobile.spec.ts` 展开日历后仍无横向溢出。

### 为什么这样做

- 路线图推荐顺序第一项 B2：每日回路是核心仪式感，但此前标题页只能看到连胜与今日最佳，看不出最近是否断签、哪几天拿过多少分。14 天日历直接复用 `progress.dailyBest`（已保留最近 30 天），不新增存档字段，也不破坏旧存档。
- 用原生 `<details>` 而不是自绘弹层：默认收起不增加首屏负担，键盘与读屏原生可用；`<summary>` + `<ol>` 保持语义化。
- 日期只从 `today` 反推（不读 `Date.now()`），纯函数可单测，跨月 / 跨年由 `dayNumber` 的 UTC 天数运算保证。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；12 个测试文件 / **123 项**单元测试全绿；覆盖率语句 91.58%、分支 87.14%、函数 94.59%、行 95.37%。
- `npm run build`：成功，`Standalone single-file build ready: dist/index.html, dist/play.html, play.html (136.4 KB)`。
- `npm run test:e2e`：**13 项**全绿（新增 1 项桌面日历用例；首轮仅因多元素 `toBeHidden` 断言写法失败，改为断言网格容器后重跑通过）；完整每日通关与移动端标题溢出用例通过。
- 浏览器实测（`.scratch/calendar-shot.mjs` 对 `dist/play.html` 截图，Chromium）：1280×800 与 390×844 展开后均为 14 格、横向溢出 0（桌面格宽 56.8px / 移动 38.3px），已完成、未完成、今日描边与分数显示正常。

### 下一步

- 路线图推荐顺序更新为：**A3** 分裂体 → **C1** 设置面板 → **B4** 操作记录与回放 → **D3** 楼层可视化脚本 → **C2** 色弱友好图案编码。

## 2026-12-20 · v0.3.1 修复：直接打开 index.html 只有裸 HTML → 单文件离线可玩

### 背景

用户反馈「怎么回事一个 html」。复现确认：直接双击仓库根目录的 `index.html` 或解压 Release 后双击 `index.html` 时，浏览器在 `file://` 下以 CORS 拦截 `/src/main.ts`（源码入口）或 `./assets/*.js|css`（构建入口），页面只剩无样式的裸 HTML。仓库本身有 86 个跟踪文件、源码分层完整，但本地一键打开体验不合格。

### 做了什么

- **单文件内联构建**：新增 `scripts/make-standalone.mjs`，`npm run build` 改为 `tsc --noEmit && vite build && node scripts/make-standalone.mjs`。脚本读取 Vite 产物，移除 `#file-redirect`，内联 CSS（`<style>`）与 JS（`<script type="module">`，转义 `</script`）、把 `favicon.svg` 转为 base64 `data:` 图标、插入 `<meta name="standalone-build" content="true">`，并断言不再残留 `./assets/` 或 `./favicon.svg` 外部引用；同一份 HTML（约 133 KB，gzip 38 KB）写入 `dist/index.html`、`dist/play.html` 与仓库根目录 `play.html`。
- **根目录入口自动跳转**：源码 `index.html` 的 `<head>` 加入 `<script id="file-redirect">`，当 `location.protocol === 'file:'` 时 `location.replace('./play.html')`；Vite 开发与 `http(s)` 部署不受影响。
- **生成物管理**：`play.html` 加入 `.prettierignore`，`.gitattributes` 标记 `linguist-generated -diff`，并提交进仓库，用户 clone 后无需构建即可双击游玩；`CLAUDE.md` 要求改前端后重新构建并提交 `play.html`。
- **E2E**：新增 1 项桌面用例，通过 `file://` 打开 `dist/play.html`，校验 `standalone-build` 标记、深色背景样式、开局后 `ArrowUp` + `Space` 的步数 / 翻转 / 下一次形态、零控制台报错；再打开根目录 `index.html` 验证跳转到 `play.html`。共 12 项 E2E。
- **文档**：README 顶部新增「直接游玩（免安装）」三条路径（根目录 `play.html` / Release zip 解压后双击 `index.html` / 在线站点），说明 `index.html` 是开发入口；架构文档新增「构建与单文件离线版」小节；ROADMAP 增加 v0.3.1 小节；顺手清理 README 中重复的 `modules.ts` 行。

### 验证记录

- `npm run build`：成功，`Standalone single-file build ready: dist/index.html, dist/play.html, play.html (132.6 KB)`；`play.html` 中 `file-redirect` 0 处、`standalone-build` 1 处、无 `./assets/` / `./favicon.svg` 残留。
- 本地 `file://` 实测（Chromium）：`root index.html` 自动跳到 `play.html`、`play.html`、`dist/index.html`、`dist/play.html` 四种入口均加载完整样式（`rgb(5, 8, 15)`），可开局、移动与翻转（steps 2 / flips 2 / next 1），`localStorage` 续玩快照可写入；除根目录 index 跳转前的一次无效模块请求外，控制台零报错。
- `npx playwright test --project=desktop -g "offline from the single-file"`：1 项通过（8.5s）。

### 下一步

- 发布 v0.3.1（release/v0.3.1 → main → tag → Release zip 内含单文件 index.html / play.html → Pages 更新 → 回合并 develop），让 Release 附件与线上页脚同步为修复版。
- 后续路线图推荐顺序不变：**B2** 每日记录日历 → **A3** 分裂体 → **C1** 设置面板 → **B4** 操作记录与回放 → **D3** 楼层可视化脚本。

## 2026-12-19 · D2 平衡模拟报告

### 做了什么

- **纯函数模拟核心 `src/core/simulate.ts`**：
  - `runBalanceSimulation({ seeds, floors, baseSeed })`（钳制到 1–200 种子 / 1–12 层，默认 baseSeed `20261219`）对 `deriveSeed(baseSeed, "sim:<i>")` 逐层生成楼层并调用 `solveFloor`，按层聚合可解 / 不可解 / 兜底样本、静态失血样本与平均失血、平均步数、平均翻转次数（后三者按已解样本计）以及平均内墙 / 闸门 / 干扰格 / 电容 / 故障体 / 哨兵 / 校验位 / 数据核数量。
  - 兜底识别：楼层没有闸门、电容与敌人且物品 ≤ 2，但该层参数本应有结构或更多物品（覆盖第 1 层与高层，不会把合法少物品误判为兜底）。
  - `renderBalanceReport(report)` 生成 Markdown（参数摘要、汇总行、按层平均表）。
- **CLI `scripts/balance-report.ts`**：`npm run report` 默认 30 种子 × 6 层；支持 `--seeds`、`--floors`、`--base-seed`、`--out <file>`；非法数字参数给出用法并以退出码 1 结束；新增开发依赖 `tsx@4.23.16`，`tsconfig.json` 与 ESLint 纳入 `scripts/**/*.ts`。
- **测试**：新增 `tests/simulate.test.ts`（确定性、早期楼层 100% 可解且 0 兜底及按层配置、参数钳制、Markdown 结构与行数）；describe 级 30s 超时，样本量压到 2–3 种子并把种子 / 楼层上界钳制拆成两个轻量用例（`seeds: 9999, floors: 1` 与 `seeds: 1, floors: 99`），全套 simulate 测试约 0.6s。

### 为什么这样做

- 路线图 D2：在加入模块、哨兵之后，需要一把可重复的量尺观察「深度 × 难度」趋势。基线显示第 1→6 层平均步数 14.9 → 31.4、平均翻转 0.2 → 0.9、静态失血样本 3.3%、可解率 100%、兜底 0——生成器预算仍健康，且第 3–4 层就可以开始考虑新的压力来源。
- 把聚合与渲染放进 `core/` 而不是全部写在脚本里：可以享受同一套覆盖率门槛和单元测试，CLI 只负责参数解析与输出，未来做 D5 体积预算或更多模拟维度时可直接复用。

### 验证记录

- `npm run report -- --seeds 30 --floors 6`：180 样本，可解率 100.0%，兜底 0，失血样本 3.3%；输出 Markdown 表（第 1–6 层）正常。
- `npm run check`：格式、ESLint（零警告）、类型通过；12 个测试文件 / **119 项**单元测试全绿；覆盖率语句 91.48%、分支 87.00%、函数 94.48%、行 95.31%。
- 无生产代码与依赖变更（仅新增开发依赖 `tsx`），`npm run build` 产物不受影响。

### 下一步

- 路线图推荐顺序更新为：**B2** 每日记录日历 → **A3** 分裂体 → **C1** 设置面板 → **B4** 操作记录与回放 → **D3** 楼层可视化脚本。

## 2026-12-19 · B3 进行中的一局可续玩（Continue Run）

### 做了什么

- **纯校验核心 `src/core/resume.ts`**：
  - `normalizeRunState(raw)` 对 JSON 快照逐字段校验：`version === 1`、`mode`、`seed`、每日 `dayKey` 格式与 `targetFloors`、`floorNumber`、阶段只能是 `playing | floorClear`、全部计数器、`modules`（合法 `ModuleId`）、`bufferUsed`、`floorLog` 每条记录、`floor` 维度（5–25）、`tiles` 长度与类型 / 形态 / spent、玩家位置 / 形态 / 完整度 / 翻转次数（且不能在墙里）、敌人（类型、位置、唯一 id、不能压墙）、物品（类型、位置、唯一 id）、出口位置与图块类型、楼层 `turn / integrityLost / totals` 以及 `floor.index === floorNumber`。任一不符返回 `null`。
  - `isResumable(state, today)`：`playing | floorClear` 才可能可续；自由模式始终可续；每日模式仅 `dayKey === today`；已结束不可续。
- **存储层**：`save/storage.ts` 导出 `SAVE_STORAGE_KEY` / `RUN_STORAGE_KEY` 与 `loadRun` / `persistRun` / `clearRun`（独立键 `parity01.run.v1`）；`safeStorage` 导出复用；读取失败、损坏 JSON、结构不合法或存储不可用都安全返回 `null` / `false`。
- **写入时机（`ui/app.ts`）**：`App.persistActiveRun()` 在 `startRun`、每次有效 `handleAction`、`advanceFloor` 之后同步调用：`playing | floorClear` 写入快照；`gameOver / won` 立即清除。`recordResultIfNeeded` 与 `showResult` 也调用 `clearRun()` 兜底；确认框「退出本局」清除快照后回标题；取消则保留。
- **续玩界面与恢复**：标题页模式卡上方新增 `#resume-card`（`#resume-summary` 显示「模式 · 扇区 · 得分」，清层快照带「扇区已清除」），仅在存在可续快照时显示；隔天的每日快照或损坏快照会被清理并隐藏。`resumeRun()` 恢复 `state`、`renderer.attach`、HUD 与输入状态：`playing` 快照显示扇区横幅；`floorClear` 快照重新弹出清层面板（随后照常进入 `rollModuleChoices` 模块三选一并调用 `advanceFloor`）。每次状态变更都落盘，因此刷新不会丢步数、完整度、形态、模块、`floorLog` 或得分。
- **样式**：`.resume-card` 使用左侧青→黄绿渐变竖条与 `CONTINUE RUN` 小标题，桌面右对齐按钮、窄屏自动换行。
- **测试**：新增 `tests/resume.test.ts`（18 项：JSON 往返行为一致、`floorClear` 快照、各类非法字段拒绝、`isResumable` 规则），`tests/storage.test.ts` 新增续玩快照读写 / 清除 / 损坏 / 容错测试；E2E 新增 2 项桌面用例——行动中刷新显示「继续上局」并恢复 `steps / flips / next-target`，确认退出后卡片隐藏且 `parity01.run.v1` 清空；清层后刷新出现「扇区已清除」，「继续游戏」恢复清层面板，再选模块进入扇区 02。

### 为什么这样做

- 路线图推荐顺序第一项 B3：此前刷新页面会直接丢失整局，是轻量浏览器游戏最明显的体验缺口；续玩复用 `RunState` 的纯数据结构，不需要额外事件溯源。
- 选择「每次状态变更同步保存」而不是节流定时器：状态 JSON 只有几 KB，同步写入成本可忽略，却能在刷新 / 关闭标签页时保证最后一步不丢（尤其是死亡/清层的瞬间）。死亡与通关立即清除，避免续玩已结束的对局或绕过结算写入。
- 每日模式只允许当天续玩：隔天的每日存档若继续，会让 `dayKey` 与本地日期错位并影响连胜语义，因此 `renderTitle` 直接丢弃过期每日快照。
- 清层后不额外保存 `choosingModule` 标记：清层与模块三选一都可以从 `floorClear` 状态确定性重建（选项由 `seed + floorNumber` 生成），刷新后回到清层面板再选一次即可，不会重复加分。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；11 个测试文件 / **115 项**单元测试全绿；覆盖率语句 91.03%、分支 88.45%、函数 93.54%、行 95.05%。
- `npm run build`：成功，JS 71.68 KB（gzip 23.34 KB）、CSS 35.41 KB（gzip 7.85 KB）。
- `npm run test:e2e`：**11 项**全部通过（本机高负载下 2.6m；CI 上通常约 1 分钟）；新增 2 项续玩用例通过。
- 浏览器实测（开发服务器）：每日回路执行 `ArrowUp` + 两次 `Space`（steps 3、flips 1）后刷新，标题页出现「继续上局 / 每日回路 · 扇区 01 / 06 · 得分 0」，`parity01.run.v1` 中 `steps = 3`，截图布局正常。

### 下一步

- 路线图推荐顺序更新为：**D2** 平衡模拟报告 → **B2** 每日记录日历 → **A3** 分裂体 → **C1** 设置面板 → **B4** 操作记录与回放。
- 续玩快照与 `floorLog` 已具备做回放（B4）与调试用状态导入的基础。

## 2026-12-19 · B1 每日评级与战绩分享增强

### 做了什么

- **评级核心**：新增 `src/core/rating.ts`：
  - `parStepsFor(floors, shardsAvailable) = 20 × 层数 + 3 × 可用校验位数`（每日 6 层 14 枚 = 162 步）。
  - `dailyRating(state)` 仅对通关的每日回路返回 4 分制拆解：完整度（满 +2、≥半 +1、否则 0）、数据核收集率 ≥60%（+1，整数比较避免浮点误差）、步数 ≤ 预算（+1）；4 分 S、3 分 A、2 分 B、≤1 分 C。稳压器等提高完整度上限的模块按 `maxIntegrity` 计算。
  - `floorRating(record)` / `floorRatings(state)` 给出每层 S/A/B/C（无伤 +2、损 1 点 +1、本层数据核 ≥50% +1）；`formatGradeDetail` 输出 `完整度 +2/2 · 数据核 +1/1 · 步数 +1/1（≤162 步）`。
- **按层记录**：`FloorState` 增加 `integrityLost`（`applyDamage` 中随真实伤害累加，缓冲核心吸收时不计）；`RunState` 增加 `floorLog: FloorRecord[]`，在 `applyAction` 进入 `floorClear` 时追加本层 `steps = floor.turn`、`integrityLost`、已收集数据核与校验位及其总数。`createRun` 初始化空数组，`advanceFloor` 通过 `structuredClone` 保留。
- **结算与分享**：`index.html` 结算卡片新增 `#result-rating`（评级徽章 `.grade-badge`、拆解 `#result-grade-detail`、每层芯片 `#result-floor-grades`），S 用出口黄绿、A 青色、B 琥珀、C 灰蓝；`App.showResult` 只在 `dailyRating` 非空时显示并填充芯片（带每层 title / aria-label）。`buildShareText` 在每日通关时追加 `· 评级 X` 与 `每层评价 S · A · …` 行；自由模式与未通关不出现评级。结算 / 侧栏「击破故障体」文案统一为「击破敌人」。
- **稳定性修复**：`copyText` 对 `navigator.clipboard.writeText` 增加 800ms `Promise.race` 超时，超时或失败时回退 `execCommand('copy')`；Playwright 默认单测超时 120s → 180s。
- **测试**：新增 `tests/rating.test.ts`（10 项），`tests/rules.test.ts` 新增 4 项楼层记录与受损统计测试，`tests/share.test.ts` 增加评级行、每层评价与非每日 / 未通关不含评级的断言；E2E 每日通关用例核对徽章、`data-grade`、拆解文本、6 个评价芯片，并在自由模式失败用例确认评级区隐藏。

### 为什么这样做

- 路线图推荐顺序第一项 B1：每日回路需要可比较、可分享的「成绩表达」。用 4 分制把完整度、探索度与节奏各拆一项，规则透明（结算页直接列出得分拆解），且与模块系统自然衔接（稳压器按新上限判断是否满血）。
- 把每层数据写进确定性状态 `floorLog`，而不是在 UI 现算：分享文本、结算页、未来的回放 / 平衡报告都可以复用同一份纯数据。
- `copyText` 超时是 E2E 在并行 worker 下暴露的真实稳定性问题（剪贴板写入偶发挂起导致按钮一直停在「复制战绩」），加超时回退比在测试里绕过更合理。

### 验证记录

- `npm run check`：格式、ESLint（零警告）、类型通过；10 个测试文件 / **102 项**单元测试全绿；覆盖率语句 91.79%、分支 88.11%、函数 92.85%、行 94.40%。
- `npm run build`：成功，JS 67.45 KB（gzip 22.23 KB）、CSS 34.55 KB（gzip 7.73 KB）。
- `npm run test:e2e`：9 项通过（并行 2 worker，本机高负载下 1.7m；单跑每日用例 46.7s）；修复剪贴板挂起后全量稳定通过。
- 浏览器实测（开发服务器）：构造 S 级每日结算，截图确认 S 徽章、拆解文本与 `S A B A S S` 每层芯片渲染正常，HUD / 结算的「击破敌人」文案生效。

### 下一步

- 路线图推荐顺序更新为：**B3** 续玩存档 → **D2** 平衡模拟报告 → **B2** 每日记录日历 → **A3** 分裂体 → **C1** 设置面板。
- `floorLog` 已为 B3 的存档序列化做好结构准备（续玩校验需包含该字段）。

## 2026-12-19 · A2 哨兵（Sentinel）— 让战斗多出「视线」维度

### 做了什么

- **核心规则**：`EnemyKind` 增加 `sentinel`，`DamageSource` 统一为 `'static' | 'glitch' | 'sentinel'`；`core/rules.ts` 导出纯函数 `hasLineOfSight(floor, from, to)`（同行或同列、中间无 `wall` / `void` / `gate`，目标格本身不阻挡）。哨兵在敌人阶段不移动：若哨兵形态 === 玩家当前形态且有视线，经 `applyDamage(next, 'sentinel')` 造成 1 点伤害（缓冲核心照常吸收）；否则无事发生。以相同形态走入哨兵即击破 `+50`，猎手协议同样 `+20`（`sentinelKillValueFor`）；错号走入仍被挡下且不消耗回合。
- **生成器**：`floorParams.sentinels` 为第 4–6 层 1 个、第 7 层起 2 个（确定性出现，便于每日同图与「零兜底」质量测试）；`id` 从 2000 起、故障体保持 1000 起；距起点 ≥ 4、与所有敌人间隔 ≥ 2、不占物品/特殊格；求解器继续把所有敌人视为静态障碍并验证可解性，放不下时重试生成。
- **渲染**：`drawEnemy` 按类型分派；哨兵绘制为带十字刻度与镜环的方形炮台（可击破时与同号敌人一样发光，相邻可击破加准星框）。当哨兵能在你的下一次行动后命中（`parity === nextParity` 且有视线）时，绘制红色虚线预射线（带流动 dash）与闪烁警告环，让玩家在行动前就能看见威胁。受击震屏按来源区分（静态 9 / 敌人 8）。
- **界面与文档**：侧栏图例、帮助页新增哨兵条目与 `.glyph-sentinel` 样式；「形态不匹配」提示改为通用的「无法击破这个敌人」；NEXT FORM 说明、猎手协议文案（击破敌人 +20）、README、架构文档与路线图同步。
- **测试**：`tests/helpers.ts` 新增 ASCII 地图字符 `s/t`（形态 0/1 哨兵）；`tests/rules.test.ts` 新增 7 项哨兵测试；`tests/modules.test.ts` 补哨兵击破加成；`tests/generator.test.ts` 改为分别校验故障体与哨兵数量，并检查敌人 id 唯一。

### 为什么这样做

- 路线图推荐顺序第二项：故障体是「追逃」压力，哨兵提供「视线 + 形态」的静态威胁，且可以被墙或闸门遮挡——让闸门在战斗中也成为可利用的掩体。
- 采用按层数确定性放置而非随机概率：每日同图需要完全确定性，质量测试也能精确断言每层数量；4–6 层每天固定遇到 1 个哨兵，保证新内容在每日回路中可见。
- 预射线只根据 `nextParity` 与当前视线计算：因为任何有效行动后形态都会翻转为 `nextParity`，所以它精确表达「如果下一次行动后仍留在视线里就会挨打」，与「下一次落点」高亮体系一致。

### 验证记录

- `npm run check`：Prettier、ESLint（零警告）、`tsc --noEmit` 通过；9 个测试文件 / **87 项**单元测试全绿；覆盖率语句 91.94%、分支 87.80%、函数 95.09%、行 94.39%。
- `npm run build`：成功，JS 65.33 KB（gzip 21.50 KB）、CSS 32.40 KB（gzip 7.36 KB）、HTML 26.78 KB（gzip 6.67 KB）。
- `npm run test:e2e`：9 项全部通过（57.3 秒）；每日 6 层真实键盘通关（含第 4–6 层的哨兵）仍在超时内完成。
- 浏览器实测（开发服务器 + Playwright）：`seed=46` 自由模式第 4 层，哨兵位于 (5,4) 形态 1、玩家位于 (5,9) 形态 0，截图确认炮台外观与红色虚线预射线正确指向玩家，NEXT FORM 显示下一次落点 1。

### 下一步

- 路线图推荐顺序更新为：**B1** 每日评级与分享 → **B3** 续玩存档 → **D2** 平衡模拟报告 → **B2** 每日记录日历 → **A3** 分裂体。
- 哨兵的视线判定纯函数可直接被后续「每日评级」「回放」「平衡报告」复用。

## 2026-12-19 · A1 层间模块三选一 — 每层清除后的构筑选择

### 今天做了什么

- **核心模块系统**：新增 `src/core/modules.ts`，定义五种强化模块与确定性三选一：
  - `rollModuleChoices(seed, floorNumber)` 用 `deriveSeed(seed, "modules:<floorNumber>")` 生成独立 RNG，洗牌模块池后取前 3 个；同种子同日同层永远给出同一组选项。
  - 模块池与数值集中在 `balance.ts` 的 `BALANCE.modules`：**稳压器** 完整度上限 +1、**脉冲电容** 每扇区翻转次数 +1、**数据贪婪** 数据核额外 +10 分、**猎手协议** 击破故障体额外 +20 分、**缓冲核心** 每扇区首次受到的伤害 −1（最低 0）；提供 `maxIntegrityFor` / `startFlipsFor` / `moteValueFor` / `killValueFor` / `countModule` / `formatModuleList` 纯函数，同类模块可叠加。
- **规则接入**：`RunState` 新增 `modules: ModuleId[]` 与 `bufferUsed: boolean`；`applyAction` 的击破、数据核、干扰区与故障体伤害统一走模块加成（伤害经 `applyDamage` 处理，缓冲核心首次触发时消耗本层额度并产生新事件 `absorbed`）；`advanceFloor(state, moduleChoice?)` 校验所选模块属于本层给出的三选一后记录，并在生成下一层时套用上限、治疗上限与翻转次数，重置 `bufferUsed`；终层（每日第 6 层）不提供选择并忽略传入的 `moduleChoice`。求解器与生成器保持基础数值，不做改动（额外强化只会让关卡更容易）。
- **事件表现同步**：`GameEvent` 增加 `{ type: 'absorbed'; pos; source }`；`audio/sfx.ts` 新增 `buffer` 提示音并映射 `absorbed`；`render/renderer.ts` 在受击位置绘制青色光环、粒子与「缓冲」飘字（不震屏、不触发受击暗角）。
- **界面**：清层面板在非最终层显示「选择强化模块」，点击 / `Enter` / `Space` 后在棋盘内切换到三选一面板（按固定顺序列出编号、字形、名称与说明），默认聚焦第一个选项；支持 `← → ↑ ↓` 切换焦点、`Enter` 确认、数字键 `1–3` 直接选择与鼠标 / 触屏点选。侧栏「本局记录」新增模块行，结算页新增「模块 · …」，复制战绩文本在有模块时追加 `模块：…`；帮助页新增「强化模块」卡片并更新操作说明。
- **测试**：新增 `tests/modules.test.ts`（确定性、三选一不重复、跨种子/层变化、元数据、叠加效果、展示格式），`tests/rules.test.ts` 新增 12 项模块规则测试（含合法性校验、叠加、缓冲防致命一击与跨层重置、纯函数性），`tests/share.test.ts` 覆盖模块分享文本；单元测试由 61 项增至 **80 项**。
- **E2E**：`e2e/helpers.ts` 的 `buildDailyPlan(dayKey, pickIndices?)` 记录每层三选一候选与选择并在推进时应用；桌面每日通关用例新增模块面板断言，分别用方向键 + `Enter`、默认焦点 `Enter` 与数字键 `1/2/3` 完成三次选择，并核对 HUD 模块行、模块效果（脉冲电容后翻转 4 次）与结算页模块展示。

### 为什么这样做

- 路线图推荐顺序第一项 A1：在不增加单局时长的前提下给每日与自由模式带来构筑差异，让「三选一」成为每层清除后的稳定期待。
- 模块选择遵循「确定性 + 纯函数」红线：选项只由 `seed + floorNumber` 决定，RuleState 记录所有状态，未来可无缝接入续玩存档与回放；效果计算集中在 `core/modules.ts`，规则层不散落魔法数字。
- 缓冲核心采用「每层首次受到的伤害 −1（最低 0）」并在每层开始时重置；多枚叠加时按层数降低首次伤害（基础伤害为 1，因此一枚即可完全吸收一次），同时在规则层不改变 `previewMove` 的威胁提示，由 `absorbed` 事件给出明确反馈。
- 求解器与生成器仍按基础数值生成与校验，避免模块系统影响 30 种子 × 6 层「零兜底 + 全部可解」的生成器红线。

### 验证记录

- `npm run check`：Prettier、ESLint（零警告）、`tsc --noEmit` 全部通过；9 个测试文件 / **80 项**单元测试全绿；覆盖率语句 91.94%、分支 87.44%、函数 94.84%、行 94.12%（核心层 93.95 / 87.91 / 95.60 / 96.69；`core/modules.ts` 100%），高于 90 / 85 / 90 / 90 门槛；生成器质量测试（30 种子 × 6 层零兜底 + 可解）通过。
- `npm run build`：成功，产物 JS 63.17 KB（gzip 20.97 KB）、CSS 32.11 KB（gzip 7.32 KB）、HTML 25.93 KB（gzip 6.45 KB）。
- `npm run test:e2e`：**9 项全部通过**（33.0s；每日 6 层真实键盘用例 30.4s），覆盖模块三选一面板、三种键盘路径、HUD / 结算模块展示、连续天数与最佳分落盘、自由模式失败流程、帮助页、音效持久化与移动端触控。
- 浏览器实测（生产构建，Playwright 脚本）：桌面 1280×800 模块面板完整位于棋盘遮罩内且视口内（无横向溢出），`ArrowRight` + `Enter` 选中脉冲电容后 HUD 显示「脉冲电容」、进入扇区 02 且翻转次数为 4；移动端 390×844 触摸下三选一面板完整可见、无横向溢出，点选后进入下一扇区并更新 HUD；帮助页新增「强化模块」卡片在 390px 下无溢出。截图存于 `.scratch/`（未纳入版本库）。

### 过程中的问题与处理

- **E2E 规划器在模块加入后超时**：`planFloorClear` 的状态维度新增了 `bufferUsed` 与更高翻转上限，原 A*（权重 1.08、每步都先 `applyAction` 深拷贝）在本地单次规划一度需要 80 秒级，导致每日 E2E 用例超过 120 秒测试超时。处理：移动前先用纯函数 `previewMove` 剪枝，精简 `stateKey` 字符串拼接，改为加权 A*（权重 4），规划时间降到约 10–13 秒，整套 E2E 33 秒通过。
- **测试断言硬编码完整度**：模块可能改变 `maxIntegrity`（稳压器）或回复量，桌面用例的 `#result-integrity` 改为根据离线模拟的 `finalState` 计算期望值（`integrity/maxIntegrity`），避免与模块选择耦合。
- 运行期间遇到本机其他后台程序导致的环境卡顿（非代码问题），在系统空闲后复跑单项与全量 E2E 均稳定通过。

### 下一步

- 路线图推荐顺序更新为：**A2** 哨兵 → **B1** 每日评级与分享 → **B3** 续玩存档 → **D2** 平衡模拟报告 → **B2** 每日记录日历。
- A2 实现前可先评估 `absorbed` 事件与哨兵「视线」规则对 `previewMove` / 求解器保守假设的影响；模块系统可直接作为后续 B1 评级与 B5 成就的展示素材。

## 2026-12-19 · 工程基线 v0.2.0 — Git Flow、质量门禁、E2E 与首次正式发布

### 今天做了什么

- 建立 Git Flow：新增 `develop` 并设为默认分支，`main` 只保留稳定发布版本；`feature/* → develop`、`release/* → main`、`hotfix/* → main` 与回合并流程写入 `docs/GIT_FLOW.md`、`CONTRIBUTING.md`、PR 模板与 `CLAUDE.md`。
- 接入代码质量：ESLint 10 扁平配置 + Prettier 3；为满足 `typescript-eslint@8.76` 的 peer 范围（`>=4.8.4 <6.1.0`）把 TypeScript 由 7.1.2 固定到 6.0.3；`npm run check` 串联格式检查、Lint、类型检查与覆盖率单测。
- 单测与覆盖率：新增 `tests/storage.test.ts`、`tests/share.test.ts`，共 61 项；Vitest v8 覆盖率覆盖 `src/core/**`、`src/save/**`、`src/ui/share.ts`，门槛 90/85/90/90，实测语句 91.51%、分支 86.79%、函数 94.25%、行 93.84%（核心层 93.63/87.31/95.06/96.53）。
- Playwright E2E：`@playwright/test` 最终为 1.66.1，9 项测试分 `desktop`（1280×800）与 `mobile`（390×844 触摸）两个项目；`e2e/helpers.ts` 在 Node 侧导入纯函数核心，按固定日期种子用 A* / BFS 离线规划整局 6 层动作序列，再用真实键盘/触屏事件驱动生产构建。覆盖：每日 6 层完整通关（清层面板、结算、连胜与最佳分写入 `localStorage`、复制战绩、返回标题）、自定义种子校验、自由模式与退出确认、完整度归零结算、帮助页状态保持、音效开关持久化、移动端方向键/点按/滑动/翻转按钮与溢出检查。
- CI 拆分：`lint`、`unit`、`build`、`e2e` 四个必需检查 job，`e2e` 复用 `build` 上传的 `dist` 工件，失败时上传 Playwright 报告；`push` 仅触发 `main`/`develop`，PR 触发全部，避免 feature 分支重复跑两套。
- 机器人与仓库配置：CodeQL、Dependabot（npm + Actions 分组周更）、CodeRabbit 配置、Labeler、CODEOWNERS、Release 工作流与 `.github/release.yml`；启用漏洞警报、自动安全修复、私密漏洞报告；创建 `gameplay / balance / tests / ci / release / dependencies` 标签。
- 社区文件：`CONTRIBUTING.md`、`CODE_OF_CONDUCT.md`、`SECURITY.md`、`docs/GIT_FLOW.md`、PR 模板、Bug / 功能建议 Issue 表单、`.nvmrc`、README 徽章与工程章节。

### 过程中发现并处理的问题

- **真实键盘 `Esc` 被默认行为立刻关掉确认框**：E2E 桌面测试发现，`showModal()` 在 `keydown` 中打开对话框后，同一按键的浏览器默认行为会马上把它关闭；在 `src/ui/input.ts` 对已处理的 `Escape` 调用 `preventDefault()` 修复并回归。（通过 `window.dispatchEvent` 的合成事件无法发现这个问题。）
- **CI 的 `e2e` 在 Ubuntu 26.04 上失败**：Playwright 1.58.0 报 `does not support chromium on ubuntu26.04-x64`；升级到 `@playwright/test@1.66.1` 后本地 9 项与 CI 均通过（CI 用时约 56 秒）。
- **并行跑全量 E2E 超时**：本机默认 worker 过多导致 60 秒超时，统一限制 `workers: 2` 并把测试超时提升到 120 秒；每日 6 层真实按键测试本地约 60 秒。
- **Dependabot 第一个 PR（TypeScript 7.0.2）被 CI 拦下**：`npm ci` 因 typescript-eslint peer 冲突 `ERESOLVE` 失败，符合门禁预期；已在 PR #2 说明并关闭，`.github/dependabot.yml` 增加 TypeScript `semver-major` 忽略，路线图新增 D6 跟踪升级时机。
- **Labeler `startup_failure`**：2026-12-02 起 GitHub 默认禁止公开仓库使用 `pull_request_target` 触发工作流；`actions/labeler` 不检出 PR 代码，改用 `pull_request` 事件即可，无需放宽仓库权限设置（未修改默认只读工作流权限）。

### Git Flow 与发布记录

- PR #1 `feature/dev-infrastructure → develop`：`lint / unit / build / e2e` 与 CodeQL 全部通过后 squash 合并为 `41d976a`，远端分支自动删除。
- 分支保护：`main` 与 `develop` 禁止直接推送与强推/删除；必需检查 `lint`、`unit`、`build`、`e2e`（strict 同步基线）；需要解决对话；允许 0 个批准、squash + merge commit、auto-merge、合并后自动删除分支。
- PR #3 `release/v0.2.0 → main`：检查全绿后 merge commit 合并为 `119a172`；在 `main` 打附注标签 `v0.2.0` 并推送。
- Release 工作流成功：生成 GitHub Release `PARITY//01 v0.2.0`，附 `parity-01-v0.2.0.zip`（32,944 字节）与 `.github/release.yml` 分类说明；Deploy 工作流成功，线上页脚已显示 `v0.2.0`。
- PR #4 `main → develop` 回合并完成（`81d2c18`）。
- CodeRabbit：App 已安装并读取 `.coderabbit.yaml`；仓库少于 10 星时默认跳过自动审查，手动 `@coderabbitai review` 可触发，PR #1 上生成了变更讲评（合并后才完成，未产生行内评论）；后续在 PR 上继续观察。

### 下一步

- 路线图推荐顺序：**A1** 层间模块三选一 → **A2** 哨兵 → **B1** 每日评级与分享 → **B3** 续玩存档 → **D2** 平衡模拟报告。
- 每日迭代改为 Git Flow：`feature/daily-* → develop`（PR + auto-merge，CI 全绿才合入）；发版走 `release/* → main` + tag。

## 2026-12-19 · Day 1 — 从空文件夹到 v0.1.0

### 今天做了什么

- 从零搭建并完成《PARITY//01 · 零一回路》v0.1.0：一款每一步都在 `0` 与 `1` 之间翻转的回合制 Roguelike 解谜游戏。
- 完成纯函数核心（规则、每日、进度、RNG、生成器、求解器）、Canvas 渲染、WebAudio 音效、输入层、响应式界面与本地存档。
- 写齐 53 项测试、架构文档、路线图、截图，以及 CI / GitHub Pages 工作流。

### 关键决定

- **翻转次数成为资源**：最初「原地翻转」不限次数，但验证规则时发现闸门都能靠等待绕过——在棋盘染色网格上，只有原地翻转能改变形态相位。于是改为每扇区 3 次，闸门、干扰区、故障体、电容格才真正构成取舍。求解器同步新增「剩余翻转次数」维度。
- **生成器必须自证可解**：每张候选楼层都要通过 0-1 BFS 求解（校验位掩码 + 翻转次数 + 完整度损失预算）。质量测试覆盖 30 个种子 × 6 层，确保配置数量达标且没有落入兜底地图。
- **纯核心 + 事件流**：规则只返回 `{ state, events }`，Canvas 粒子、震屏、音效与 DOM 提示都消费同一份事件，规则层零 DOM 依赖，便于测试与后续回放。
- **零运行时依赖**：Vite + TypeScript + Canvas 2D + WebAudio；没有框架、字体、图片或音频文件，构建后 JS gzip 约 19 KB。
- **仅为开发期的调试句柄**：`main.ts` 在 `import.meta.env.DEV` 时挂载 `window.__parityApp`，生产构建会被移除；用于浏览器内自动化验证。

### 验证记录

- `npm run check`：类型检查通过，6 个测试文件 / 53 项测试全部通过。
- `npm run build`：成功，产物 JS 58.05 KB（gzip 19.37 KB）、CSS 29.48 KB（gzip 6.89 KB）。
- 浏览器实测（桌面 1280×800、1024×768 与移动端 375/390 宽度，控制台零报错）：
  - 每日回路用页面内 A* 规划并通过真实键盘事件逐手输入通关 6 层：3,895 分、14/14 校验位、6 次击破、133 步、完整度 4/4；结算页与 `localStorage` 写入连续 1 天、当日最佳 3,895。
  - 自由模式自定义种子 `ABC` → 种子码 `0000ABC`；故意触发完整度归零，760ms 后进入「信号中断」结算并刷新最高分。
  - 复制战绩、Esc/退出确认、清层面板继续、玩法页往返、非法种子 Toast、音效开关持久化、焦点停在顶栏按钮时按空格仍执行翻转。
  - 触屏：屏幕方向键、点按棋盘翻转、滑动移动均生效；390×844 下标题 / 游戏 / 结算布局完整。
- 截图：`docs/screenshots/`（标题、游戏、玩法、移动端标题与游戏画面）。

### 发布收尾（同日晚些时候）

- 通过 `gh auth login --web` 设备授权登录官方 GitHub CLI 后，创建公开仓库 <https://github.com/sijie-Z/parity-01> 并推送 `main`（首发提交 `f711a5d`）。
- 以 GitHub Actions 方式启用 GitHub Pages：在线试玩 <https://sijie-z.github.io/parity-01/>；CI（typecheck / test / build）与 Deploy 工作流首次运行均成功。
- 线上生产构建冒烟：桌面 1280×800（开局、移动、空格翻转）与移动端 390×844（点按开始、方向键移动、无横向溢出）均通过，控制台零报错，`window.__parityApp` 未出现在生产包中。
- 将工作流 Action 升级至当前主版本（`checkout@v7`、`setup-node@v7`、`configure-pages@v6`、`upload-pages-artifact@v5`、`deploy-pages@v5`），消除 Node 20 弃用警告。
- 每日定时任务：`mcp__scheduled-tasks__create_scheduled_task` 调用被 auto 模式的权限分类拦截，等待用户允许后创建（拟定 id `parity-01-daily-dev`，每天 10:17 本地时间；任务说明见 `CLAUDE.md`）。

### 下一步

- 按路线图推荐顺序：**A1** 层间模块三选一 → **A2** 哨兵 → **B1** 每日评级与分享 → **B3** 续玩存档 → **D1** 自动化 E2E。
- 在每日定时任务获批前，可由用户每天招呼一声，或手动触发迭代。
