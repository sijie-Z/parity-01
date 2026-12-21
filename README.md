<div align="center">

# PARITY//01 · 零一回路

**每一步，都翻转世界。**

一个每一步都会在 `0` 与 `1` 之间翻转的轻量回合制 Roguelike 解谜游戏。
Vite + TypeScript + Canvas 2D，零运行时依赖，浏览器即开即玩。

[![CI](https://github.com/sijie-Z/parity-01/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/sijie-Z/parity-01/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/sijie-Z/parity-01/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/sijie-Z/parity-01/actions/workflows/deploy.yml)
[![CodeQL](https://github.com/sijie-Z/parity-01/actions/workflows/codeql.yml/badge.svg?branch=develop)](https://github.com/sijie-Z/parity-01/actions/workflows/codeql.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-c9ff5e.svg)](LICENSE)

[在线试玩](https://sijie-z.github.io/parity-01/) · [玩法](#玩法) · [架构设计](docs/ARCHITECTURE.md) · [Git Flow](docs/GIT_FLOW.md) · [贡献指南](CONTRIBUTING.md) · [路线图](docs/ROADMAP.md) · [开发日志](docs/DEVLOG.md) · [更新日志](CHANGELOG.md)

![PARITY//01 标题页](docs/screenshots/title.png)

</div>

## 直接游玩（免安装）

- **本地离线**：直接双击仓库根目录的 **`play.html`**；或下载 [最新 Release](https://github.com/sijie-Z/parity-01/releases/latest) 的 zip 解压后双击 `index.html`（或 `play.html`）。它是自包含的单文件构建（JS、CSS、图标全部内联，约 155 KB），不联网也能完整游玩，进度保存在浏览器 `localStorage`。
- **在线**：打开 <https://sijie-z.github.io/parity-01/>。
- **注意**：根目录的 `index.html` 是 Vite 开发入口（源码入口），直接双击时会自动跳转到 `play.html`；不要在未构建的情况下只复制 `index.html` 到别处。离线分发请用 `play.html`、`dist/` 或 Release 附件。

## 游戏截图

| 桌面端                                     | 移动端                                              |
| ------------------------------------------ | --------------------------------------------------- |
| ![游戏画面](docs/screenshots/gameplay.png) | ![移动端游戏画面](docs/screenshots/mobile-game.png) |

## 这是什么

你是主机深处一枚迷路的比特 `01`。在这座逐渐失序的主机里，每次行动都会在 **0** 与 **1** 之间翻转，而棋盘上的一切都按你的「新形态」结算。

- **行动即翻转**：移动不消耗翻转次数，但每次行动后形态都会改变；闸门、干扰区、电容格、故障体、哨兵全部按行动后的「下一次落点」形态结算。
- **原地翻转是稀缺资源**：每个扇区只有 3 次原地翻转。形态不合时，是花一次翻转、绕一段路，还是硬吃 1 点伤害，由你决定。
- **每局很短，每天一张图**：每日回路固定 6 个扇区，同一天所有玩家共享同一颗种子；自由回路无限扇区，也可以输入 1–7 位种子复现好友的地图。

## 玩法

### 核心循环

1. 看侧栏的 **NEXT FORM**：确认「下一次落点」是 `0` 还是 `1`。
2. 移动到相邻格，或原地翻转（消耗 1 次翻转次数）。
3. 收集本扇区的全部校验位 `◆` 解锁出口，再踏入出口清除扇区。
4. 每清除一个扇区，从按种子给出的三个**强化模块**中三选一，带入下一扇区（同类可叠加）。
5. 完整度 `4/4` 归零则本局结束；每清除一层恢复 1 点完整度，翻转次数回满。
6. 每日回路通关 6 层即「回路稳定」；自由回路没有终点，尽量走得更深、拿更高分。

### 棋盘元素

| 元素               | 规则                                                                                                                                                                                                                                                        |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 玩家 `0` / `1`     | 行动后的形态决定本回合的一切结算。                                                                                                                                                                                                                          |
| 校验位 `◆`         | 每枚 +50 分；集齐本扇区全部校验位后立即解锁出口。                                                                                                                                                                                                           |
| 数据核 `✦`         | 可选收集品，每颗 +25 分。                                                                                                                                                                                                                                   |
| 出口 `EXIT / LOCK` | 锁定时只是普通地板；解锁后踏入即清除扇区。                                                                                                                                                                                                                  |
| 闸门 `0 / 1`       | 下一形态与门号相同才可通过；也会挡住故障体。                                                                                                                                                                                                                |
| 干扰区 `0 / 1`     | 以相同形态落入，完整度 −1；形态不同则安全。                                                                                                                                                                                                                 |
| 电容格 `0 / 1`     | 首次以相同形态落入 +20 分，之后变成空壳。                                                                                                                                                                                                                   |
| 故障体 `0 / 1`     | 以相同形态走入即击破 +40 分，形态不同则被弹开。它每回合朝你走一步；相邻时若你的当前形态与它相同，它会造成 1 点伤害，不同则攻击被抵消。                                                                                                                      |
| 哨兵 `0 / 1`       | 固定不动的炮台（第 4 扇区起出现，7 层起 2 个）。与你同行或同列且中间没有墙或闸门时，若你回合结束的形态与它相同，会被射击 −1 完整度；以相同形态走入即击破 +50 分。                                                                                           |
| 分裂体 `0 / 1`     | 固定不动的双叶核心（第 7 扇区起出现，10 层起 2 个）。以相同形态走入即击破 +60 分，但会立刻按「上、右、下、左」顺序在相邻空格分裂出两只形态相反的故障体（先 0 后 1，当回合不行动）；四周没有可落脚的格子（墙、闸门、出口、其他敌人、玩家都不行）时直接湮灭。 |

> 界面会实时提示：与「下一次落点」同号的闸门、电容格和可击破的敌人会变亮；会伤害你的干扰区会亮起红色 `-1` 警告；哨兵若能在你下次行动后命中你，会画出红色虚线预射线；可走的相邻格会描边。

### 强化模块

每清除一个扇区（每日模式最后第 6 扇区除外），在进入下一扇区前会按 `种子 + 扇区号` 确定性地给出三个模块，**三选一**，整局持续生效，同类模块可以叠加。已装配模块会显示在侧栏「本局记录」、结算页与复制战绩文本中。

| 模块         | 效果                              |
| ------------ | --------------------------------- |
| 稳压器 `▣`   | 完整度上限 +1                     |
| 脉冲电容 `◈` | 每扇区翻转次数 +1                 |
| 数据贪婪 `✦` | 每颗数据核额外 +10 分             |
| 猎手协议 `◎` | 击破敌人额外 +20 分               |
| 缓冲核心 `⬡` | 每扇区首次受到的伤害 −1（最低 0） |

### 计分

| 来源                   | 分数              |
| ---------------------- | ----------------- |
| 校验位                 | +50               |
| 数据核                 | +25               |
| 电容格（一次性）       | +20               |
| 击破故障体             | +40               |
| 击破哨兵               | +50               |
| 击破分裂体             | +60               |
| 清除第 N 扇区          | +100 × N          |
| 每日回路通关完整度奖励 | +100 × 剩余完整度 |

### 每日评级

每日回路通关后会给出 **S / A / B / C** 评级，结算页显示评级徽章、得分拆解与每扇区评价，分享文本同样包含评级。

整局评级（满分 4 分）：

- **完整度**：满完整度 +2；剩余完整度 ≥ 50% +1；否则 0。
- **数据核**：收集 ≥ 60% 的数据核 +1。
- **步数**：总步数 ≤ 预算（`20 × 扇区数 + 3 × 可用校验位数`，每日 6 层 14 枚为 162 步）+1。
- 4 分 **S** · 3 分 **A** · 2 分 **B** · ≤1 分 **C**。

每层评价（满分 3 分）：无伤 +2、损失 1 点完整度 +1；收集本层 ≥ 50% 数据核 +1。3 分 **S** · 2 分 **A** · 1 分 **B** · 0 分 **C**。

### 两种模式

- **每日回路**：按本地日期生成固定种子（`parity01:daily:<YYYY-MM-DD>`），共 6 个扇区。完成全部扇区会延续「连续完成」天数，并记录当日最佳分数；同一天可重复挑战刷新最佳。标题页每日卡片可展开「每日记录 · 最近 14 天」小方格日历：已通关显示当日最佳分数，未通关显示 `—`，今天以青色描边标示（尚未挑战显示「待挑战」）。
- **自由回路**：无限扇区，房间尺寸与敌人数量随深度增长。随机开局或输入 1–7 位种子；结算页会给出 7 位种子码，方便分享复现。

### 续玩

每次行动、清层与模块选择后，进行中的一局都会保存到 `localStorage`（键 `parity01.run.v1`）。刷新或重新打开页面后，标题页会出现 **继续上局**（显示模式、扇区与当前得分），点击即可回到离开时的状态；若在清层面板刷新，则恢复到该扇区的清层 / 模块选择界面。

- 自由回路始终可续；每日回路只在**当天**可续（隔天的每日存档会被丢弃）。
- 完成本局、在结算后返回标题，或在确认框中「退出本局」，都会清除续玩存档。
- 读取时会经过 `normalizeRunState` 的逐字段校验，损坏或结构不合法的数据安全回退为「没有可继续的回路」；旧版本快照缺少的回放日志字段会自动补为空数组。

### 回放

结算页的 **重放本局** 会用同一颗种子、记录下来的操作（`RunState.actions`）与每层模块选择（`RunState.modulePicks`）重新跑一遍确定性核心，在棋盘上逐步重现整局（只读，不写续玩快照，也不改动存档）：

- 棋盘下方出现回放控制条：步数计数（第 X / N 步）、当前动作说明（如「进入扇区 02 · 装配脉冲电容」「回路稳定 · 结算」）、进度滑块，以及上一步 / 播放-暂停（末帧变为重播）/ 下一步 / 退出回放。
- 键盘 `←` `→` 切换步骤、`Space` 播放 / 暂停、`Enter` 或点按棋盘下一步、`Esc` 退出回放；自动播放每步 420ms，并照常播放粒子与事件音效。
- 回放期间模式胶囊显示「回放 · 每日回路 / 自由回路」，隐藏触屏方向键与退出本局按钮；胜利与失败的对局都可以回放，失败局会停在致命的那一手。

### 设置

顶栏「设置」打开设置面板，三项开关立即生效并随存档保存（`settings`）：

- **音效**：移动、收集、击破与受击的 WebAudio 合成提示音；与顶栏「音效 开 / 关」按钮双向同步。
- **减少动态效果**：关闭震屏、环境背景漂移与界面过渡；系统 `prefers-reduced-motion` 始终生效。
- **高对比配色**：加深背景、提亮文字 / 形态色 / 边框，并增强棋盘对比度。

旧存档缺少新字段时由 `normalizeSave` 自动补默认值（音效开，其余关）。

### 操作

| 场景   | 操作                                                                                                                                                                             |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 键盘   | `↑` `↓` `←` `→` 或 `W` `A` `S` `D` 移动；`Space` / `.` / `E` 原地翻转；`Esc` 退出本局；`Enter` / `Space` 在清层面板继续；选择强化模块时用 `←` `→` + `Enter` 或数字键 `1` `2` `3` |
| 触屏   | 在棋盘上滑动移动；点按棋盘或按「翻转」键原地翻转；也可使用屏幕方向键；清层后点按「选择强化模块」与模块卡片                                                                       |
| 回放   | 结算页点「重放本局」；`←` `→` 上一步 / 下一步，`Space` 播放 / 暂停，`Enter` 或点按棋盘下一步，`Esc` 退出回放                                                                     |
| 结算页 | 「重放本局」逐步回看整局；「复制战绩」会把本局摘要（含评级与每层评价、已装配模块）复制到剪贴板                                                                                   |

设置、最高分、每日连胜与最佳成绩保存在浏览器 `localStorage`（键名 `parity01.save.v1`），进行中的一局保存在 `parity01.run.v1`，不经过任何服务器。

## 本地运行

需要 Node.js ≥ 22.12。

```bash
npm install
npm run dev       # http://127.0.0.1:5173
npm run build     # 类型检查 + 生产构建 → dist/ 与根目录 play.html（单文件离线版）
npm run preview   # 本地预览生产构建
```

`npm run build` 会先用 Vite 生成 `dist/index.html` 与 `assets/`，随后 `scripts/make-standalone.mjs` 把 JS、CSS 与图标内联，写出三份内容一致的单文件：`dist/index.html`、`dist/play.html` 与仓库根目录的 `play.html`。它们既能在 `file://` 下双击离线运行，也能直接部署到任意静态服务器。

质量检查（CI 在 PR 上强制要求 `lint / unit / build / e2e` 四个检查全部通过）：

```bash
npm run check          # Prettier 检查 + ESLint + tsc + 覆盖率单测（148 项）
npm run format         # 用 Prettier 自动格式化
npm run lint           # ESLint（--max-warnings=0）
npm run test:coverage  # 覆盖率门槛：语句/函数/行 ≥ 90%，分支 ≥ 85%
npm run build          # 类型检查 + 生产构建
npm run test:e2e       # 14 项 Playwright E2E（需先 build；首次 npx playwright install chromium）
npm run report         # 平衡模拟报告（默认 30 种子 × 6 层；支持 --seeds / --floors / --base-seed / --out）
npm run floor          # 楼层 ASCII 预览与可解性（默认 1 号种子第 1 层；支持 --seed / --floor）
```

生产构建体积：常规资源 JS 83.4 KB（gzip 26.3 KB）+ CSS 41.5 KB（gzip 9.0 KB）；同一次构建内联出的单文件 `play.html` 约 155 KB（gzip 43 KB）。无运行时依赖、无外部字体或图片请求。

### 平衡模拟报告

`npm run report` 调用纯函数模拟器 `core/simulate.ts`：用确定性种子批量生成楼层，并交给 `solveFloor` 统计可解率、兜底楼层、每层平均步数 / 翻转次数 / 静态失血率以及各类图块与敌人（故障体 / 哨兵 / 分裂体）数量。默认 30 种子 × 6 层的基线结果：可解率 100%，兜底 0，至少需损失 1 点完整度的样本 3.3%；第 1→6 层平均步数 14.9→31.4、平均使用翻转 0.2→0.9。该指标不含故障体 / 哨兵 / 分裂体的动态行为与模块加成，适合用来观察数值随深度的趋势。

### 楼层预览脚本

`npm run floor -- --seed 123 --floor 4` 调用 `core/floor-view.ts` 与 CLI `scripts/floor-view.ts`，在终端打印指定种子的 ASCII 楼层地图（字符与测试地图 DSL 一致）、图例、图块与敌人统计，以及 `solveFloor` 的可解性结果（最小失血、路径步数与方向序列）。`--seed` 支持非负 32 位整数或 1–7 位 36 进制种子码（`000003F` 等价于 `123`），`--floor` 为 1–999 的整数；两者默认均为 1。输出完全确定，方便设计评审、数值调试，或把地图直接复制进测试。

## 项目结构

```text
src/
  core/            纯函数规则引擎（无 DOM、无副作用、完全确定性）
    types.ts       RunState / FloorState / 事件与动作类型
    balance.ts     数值与楼层规模
    rng.ts         可复现随机数、种子编解码
    grid.ts        网格工具
    daily.ts       每日种子、连续天数、最近 14 天记录日历
    generator.ts   程序化楼层生成
    solver.ts      静态可解性求解器（0-1 代价搜索）
    modules.ts     强化模块池、确定性三选一与效果计算
    rating.ts      每日评级、每层评价与步数预算
    resume.ts      续玩快照校验与可续条件
    replay.ts      操作日志的只读逐帧重放与步骤文案
    simulate.ts    平衡模拟与报告渲染（确定性种子 × 楼层）
    floor-view.ts  ASCII 楼层预览与可解性输出（npm run floor）
    progress.ts    存档数据模型与结算合并
  render/          Canvas 2D 渲染
    renderer.ts    棋盘、实体、提示、粒子与震屏
    ambient.ts     标题页环境背景
    particles.ts   粒子系统
    theme.ts       调色板与字体
  ui/              界面与状态编排
    app.ts         页面状态机、运行生命周期、输入与存档胶水
    input.ts       键盘 / 触屏方向键 / 滑动与点按
    share.ts       战绩文本与剪贴板
    dom.ts         DOM 小工具
  audio/sfx.ts     WebAudio 实时合成的音效（无音频资源）
  save/storage.ts  localStorage 读写与容错（存档 + 续玩快照）
  styles.css       视觉系统与响应式布局
tests/             Vitest 单元测试（规则、模块、求解器、生成器质量、每日、进度、RNG、存档、战绩、评级、续玩、回放、模拟、楼层预览）
e2e/               Playwright E2E（桌面全流程与回放 + 移动端触控）
  helpers.ts       基于核心规则的确定性动作规划器（通关 / 失败路径）
scripts/           balance-report.ts（npm run report）、floor-view.ts（npm run floor）、make-standalone.mjs（内联单文件构建）
play.html          由 npm run build 生成的单文件离线版（直接双击即可游玩；已标记 generated）
.github/           CI / CodeQL / Release / Pages / Labeler 工作流、Dependabot、Issue 与 PR 模板
docs/              架构、Git Flow、路线图、开发日志、截图
```

## 设计原则

- **核心是纯的**：`core/` 不知道浏览器、Canvas 或时间的存在；同样的 `(state, action)` 永远得到同样的 `(nextState, events)`。这使每日同图、单元测试与结算页回放都成立。
- **生成器自带证明**：每张生成的楼层都要通过求解器校验——在 3 次翻转、最多损失 3 点完整度的预算内，存在一条避开所有初始敌人（故障体、哨兵、分裂体）、集齐校验位并抵达出口的路线。
- **事件驱动表现层**：规则只产出状态和事件流；Canvas、粒子、震屏、音效都消费同一份事件，不反向影响规则。
- **零运行时依赖**：没有框架、没有素材包、没有网络请求；音效由振荡器实时合成，界面使用系统字体。
- **为持续迭代留好接缝**：数值集中在 `balance.ts`，图块/敌人行为集中在 `rules.ts` 与 `renderer.ts`，新内容有清晰的扩展清单（见架构文档）。

更详细的分层、结算顺序、求解器与扩展指南见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 工程与协作

- **Git Flow**：`main` 只保留稳定发布版本，`develop` 是默认分支与日常集成分支；功能走 `feature/* → develop`，发版走 `release/* → main` 并打 `vX.Y.Z` 标签，紧急修复走 `hotfix/* → main`，发布后回合并到 `develop`。详见 [docs/GIT_FLOW.md](docs/GIT_FLOW.md)。
- **分支保护**：`main` 与 `develop` 均禁止直接推送；PR 必须通过 `lint`、`unit`、`build`、`e2e` 四个必需检查，且分支需与基线同步，CI 全绿才可合并。
- **CI**（`.github/workflows/ci.yml`）：Prettier 格式检查 + ESLint + 类型检查、Vitest 覆盖率单测、生产构建、Playwright E2E（桌面 1280×800 + 移动端 390×844）；E2E 直接对生产构建运行，并用核心规则离线规划真实键盘输入通关每日 6 层。
- **发布**：推送 `v*.*.*` 标签触发 `.github/workflows/release.yml`，测试、构建、打包 `dist` 并生成分类 Release Notes；合并到 `main` 自动部署 GitHub Pages。
- **机器人与自动化**：CodeRabbit（`.coderabbit.yaml`，中文审查与摘要）、Dependabot（每周分组更新 npm 与 Actions）、CodeQL（推送 / PR / 每周扫描）、Labeler（按路径自动打标签）。
- **社区文件**：PR 模板、Bug / 功能建议 Issue 表单、[CONTRIBUTING.md](CONTRIBUTING.md)、[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)、[SECURITY.md](SECURITY.md)、`.github/CODEOWNERS`、Issue 模板。

## 每日迭代

这个项目按「每天一个真实的小迭代」的节奏推进：每个迭代日从 [docs/ROADMAP.md](docs/ROADMAP.md) 取一个小目标，从 `develop` 切出 `feature/*` 分支，完成实现、测试、文档后通过 PR（CI 全绿、auto-merge）合入 `develop`；需要时再走 release 流程发布到 `main`。历史记录见 [docs/DEVLOG.md](docs/DEVLOG.md) 与 [CHANGELOG.md](CHANGELOG.md)。

## 许可证

[MIT](LICENSE) © 2026 sijie-Z
