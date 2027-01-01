# CLAUDE.md — PARITY//01 项目工作手册

本文件写给之后接手这个仓库的 Claude 会话（包括每日自动迭代任务）。先读这里，再读 `docs/ROADMAP.md` 与 `docs/DEVLOG.md` 的最新条目。

## 项目速览

- **项目**：《PARITY//01 · 零一回路》——每一步都在 `0` 与 `1` 之间翻转的轻量回合制 Roguelike 解谜游戏。
- **目录**：`D:\Desktop\MyProjects\Game\01`（Git 仓库根目录 = 项目根目录）。**所有产出必须留在这个目录内**，不要写改目录外的文件。
- **技术栈**：Vite 8 + TypeScript 6.0 + Vitest 5 + ESLint 10 + Prettier 3 + Playwright 1.66 + Canvas 2D + WebAudio；零运行时依赖。Node ≥ 22.12（见 `.nvmrc`）。
- **远端**：`origin` → `git@github.com:sijie-Z/parity-01.git`（SSH）；默认分支 `develop`（集成分支），`main` 只放稳定发布版本。
- **在线地址**：https://sijie-z.github.io/parity-01/ （GitHub Pages，GitHub Actions 部署；推送到 `main` 后由 `deploy.yml` 自动发布）。
- **仓库**：https://github.com/sijie-Z/parity-01 （public）。
- **版本**：v0.10.0（2027-01-03：B8 成就进度显示、E10 第八张试炼「棱镜回廊」、A13 新模块「余能回收」、E9 自由模式种子链接闭环、D12 测试夹具与覆盖补强；v0.9.0 为 A11 相位镜新图块、E7 标题页主行动与静态预览回退、E8 第七张试炼「镜面回廊」、C10 提示持续与回放滑块快捷键、D11 续玩快照校验补强、A12 提示与模块效果同步、C11 英文单复数与帮助页 CTA、C12 清层 / 模块弹层焦点陷阱；v0.8.0 为 B7 种子分享链接、A10 提示安全性修复、C9 交互细节修复、D10 续玩快照校验补强；v0.7.0 为 A8 新模块「超频线圈」、A9 提示下一步、B6 成就扩充至 10 项；v0.6.0 为 E6 第六张试炼「回声哨廊」、D7 教学层同步 CLI / 平衡报告、A7 叠加缓冲核心修复、C5 语言切换一致性修复、C6 设置弹窗焦点恢复、C7 对比度可访问性、C8 帮助 / 回放快捷键、D8 续玩快照校验补强、D9 求解器路径回放对照测试；v0.5.0 为 B4 操作回放、D3 楼层预览、C2 形状编码、A4 相位传送门、E1 扇区主题、D5 体积预算、B5 成就、A5 压力板、E2 试炼模式、E3 环境音、A6 教学层、C3 中英双语、E4/E5 视觉重做、C4 PWA；v0.4.0 为每日记录日历 B2 / 分裂体 A3 / 设置面板 C1；v0.3.1 单文件离线修复；v0.3.0 模块 / 哨兵 / 评级 / 续玩 / 平衡报告；v0.2.0 工程基线；v0.1.0 首发）。
- **分支保护**：`main` 与 `develop` 都禁止直接推送，PR 必须通过 `lint` / `unit` / `build` / `e2e` 四个必需检查（严格同步基线）才能合并。

## 每日迭代流程（默认工作方式，Git Flow）

1. `git status`、`git log -5 --oneline`，同步 `develop`：`git switch develop && git pull --ff-only origin develop`。
2. 读 `docs/ROADMAP.md` 的「下一项候选 / 推荐顺序」与 `docs/DEVLOG.md` 最新条目。
3. **只挑一个**规模合适、一次会话能完成并验证的小目标。优先路线图推荐顺序；如果有更紧急的真实 bug，可以先修 bug。不要为了凑提交做空改动或只改日期。
4. 从 `develop` 切短生命周期分支：`git switch -c feature/daily-<YYYYMMDD>-<topic>`。
5. 按下面的架构约定实现；规则 / 生成器 / 求解器改动必须补测试。涉及界面/交互时用浏览器实际验证（桌面 ~1280×800 与 ~390px 宽度）。
6. 运行 `npm run check`（格式检查 + ESLint + 类型检查 + 覆盖率单测）、`npm run build`，涉及界面/输入时再跑 `npm run test:e2e`。
7. 更新文档：`CHANGELOG.md`（`[Unreleased]` 下写本次改动，发版时才起版本号）、`docs/DEVLOG.md`（最上方追加当天条目）、`docs/ROADMAP.md`（勾选对应条目，必要时调整顺序）、README / `docs/ARCHITECTURE.md`（玩法、操作或结构变化时）。
8. `git status` 与 `git diff --stat` 复核后只 `git add` 明确文件，写清晰的 commit message 并提交，推送分支并开 PR 到 `develop`：
   ```bash
   git push -u origin feature/daily-<YYYYMMDD>-<topic>
   gh pr create --base develop --fill
   gh pr merge --auto --squash --delete-branch
   ```
   等待 `lint / unit / build / e2e` 全绿后由 auto-merge 合入 `develop`（若 auto-merge 不可用，等检查通过后手动 `gh pr merge --squash --delete-branch`）。**禁止直接 push 到 `develop` 或 `main`**。
9. 用中文简洁汇报：今天完成了什么、验证结果、PR / commit、CI 是否通过、下一步建议。推送或 CI 失败时保留分支并说明原因，不要循环重试。
10. **发布到 `main`** 只在需要稳定版本时进行（流程见 `docs/GIT_FLOW.md`）：从 `develop` 切 `release/x.y.z` → 升版本号、更新 CHANGELOG → PR 到 `main` → 检查全绿合并 → 在 `main` 打 `vX.Y.Z` 标签并推送（触发 Release 与 Pages）→ PR 把 `main` 回合并进 `develop`。不要绕过 PR 直接改 `main`。

### 常用命令

```bash
npm run dev            # Vite 开发服务器 http://127.0.0.1:5173
npm run check          # format:check + lint + typecheck + test:coverage
npm run format         # Prettier 自动格式化
npm run lint           # ESLint（--max-warnings=0）
npm run typecheck      # tsc --noEmit
npm test               # 仅单元测试（250 项）
npm run test:coverage  # 单元测试 + 覆盖率门槛（语句/函数/行 ≥90%，分支 ≥85%）
npm run build          # 类型检查 + 生产构建（dist/）
npm run test:e2e       # Playwright E2E（30 项；需先 build，首次 npx playwright install chromium）
npm run report         # 平衡模拟报告（30 种子 × 6 层；支持 --seeds/--floors/--base-seed/--out）
npm run floor          # 楼层 ASCII 预览与可解性（支持 --seed/--floor/--raw 或 --help）
npm run size           # 构建体积预算检查（先 build；支持 --budget <文件> 或 --help）
npm run preview        # 预览生产构建（http://127.0.0.1:4173）
```

### GitHub 注意事项

- PATH 里的 `gh` 可能指向 npm 上的同名包（坏的包装）；官方 CLI 在 `C:\Program Files\GitHub CLI\gh.exe`，在 Git Bash 中写成 `"/c/Program Files/GitHub CLI/gh.exe"`（或把官方目录放到 PATH 前面）。需要时设别名 `GH="/c/Program Files/GitHub CLI/gh.exe"`。
- 官方 `gh` 已登录 sijie-Z（keyring，scopes：gist / read:org / repo）；普通提交推送走 SSH。
- 所有 GitHub 写操作都在全局限流钩子（`D:\Programming\claude-tools\github-guard\github_guard.py`）管辖下：看到 `[github-guard]` 提示**不是故障**，按提示等待或聚合重试；**绝不绕过、不停用钩子、不拆会话规避**。网络失败最多重试 3 次并递增退避；禁止 force push；禁止用 Actions 刷量或做通用计算。
- 分支保护禁止直接推送 `develop` / `main`；每日迭代和功能改动都走 `feature/*` 分支 + PR + auto-merge。
- 不要提交 `node_modules/`、`dist/`、`coverage/`、`playwright-report/`、`test-results/`、`.scratch/`、`.claude/`；提交前看一眼 `git status` 与 `git diff --stat`。
- 仓库机器人：CodeRabbit（`.coderabbit.yaml`）、Dependabot（`.github/dependabot.yml`）、CodeQL（`.github/workflows/codeql.yml`）、Labeler（`.github/workflows/labeler.yml`）、Release（`.github/workflows/release.yml`）。发布说明按 `.github/release.yml` 的标签分类生成。

## 架构约定（改动前先读 `docs/ARCHITECTURE.md`）

- **`src/core/` 是纯函数核心**：禁止导入 `render/`、`ui/`、`audio/`、`save/`，禁止访问 `window` / `document` / 真实时间 / `Math.random`。随机性一律走 `core/rng.ts` 的种子 RNG。
- **规则变更的同步清单**：
  - `types.ts` 类型 → `rules.ts`（`previewMove`、`applyAction`、`advanceFloor`、`resolveEnemyPhase`）→ `solver.ts`（若改变可达性 / 代价 / 状态维度）→ `generator.ts`（放置与预算）→ `renderer.ts`（绘制与提示）→ `ui/app.ts`（提示文案、面板）→ `index.html` / `styles.css`（图例、帮助）→ `tests/`。
  - `applyAction` 必须是纯的：不修改入参，返回新状态与事件流；被阻挡时保持状态引用不变。
  - 新增事件类型时同步 `audio/sfx.ts` 的 `playEvents` 与 `renderer.ts` 的 `handleEvents`。
- **生成器红线**：`tests/generator.test.ts` 的「30 种子 × 6 层零兜底 + 全部可解」测试必须一直通过。若调整数值或放置逻辑，保持或加强该测试；`BALANCE.generator.maxSolveHpLoss` 预算与 `solveFloor` 判定不要放宽到失去意义。
- **事件驱动表现**：渲染器与音效只消费状态和事件，不反向写规则状态；DOM 覆盖层由 `ui/app.ts` 管理。
- **数值集中**：分数、初始完整度 / 翻转次数、生成参数放 `core/balance.ts`；不要在规则或 UI 里散落魔法数字。
- **UI 约定**：中文界面，语气简洁克制；视觉为“印刷海报 / 操作手册”风格——冷调浅纸底 `--paper #EAECE4`（32px 淡墨网格）+ 墨黑 `--ink #131713` 2px 边框 + 蓝 `#1F3FE0` / 橙 `#FF5A2B` 双强调色 + 纸色实心主按钮，仅画框 / 弹层 / 结算卡 / 对话框用 `box-shadow: Npx Npx 0 var(--ink)` 硬边阴影；禁用玻璃模糊 / 渐变 / 发光 / CRT 扫描线 / 胶囊按钮 / 装饰性眉题 / 按钮箭头。字体三角色：`--font-display`（Bahnschrift）用于字标与数字、`--font-serif`（Songti / SimSun）用于中文标题与标语、`--font-body` 用于正文控件，等宽只用于数值 / 种子 / 按键；字号只能用 9 级 token（`--text-xs/sm/base/lg/xl/2xl` 与 `--text-title/num/hero`）。纸面语义色用深墨值（`styles.css` 顶部：0 `#07857B`、1 `#BF650A`、危险 `#D22A52`、出口 `#4A8210`、传送门 `#6642D8`、联动 `#2857C7`），棋盘画布与暗色 NEXT 面板保留亮色原值（0 `#3ff2d2`、1 `#ffb454`、出口 `#c9ff5e`）；`render/theme.ts` 与 `styles.css` 语义 hex 需同步。标题页实时演示棋盘（`#hero-board-canvas`，`App.previewRenderer`）用真实规则循环播放试炼 01，改动相关玩法 / 渲染时确保它仍能运行或静态降级。`render/ambient.ts` 已停用（App 不再实例化）。
- **可访问性与响应式**：保留键盘可达、`aria-label`、`prefers-reduced-motion` 支持；界面改动后在 1280×800 与 ~390px 宽度都检查。
- **依赖纪律**：默认不新增运行时依赖；新增开发依赖时说明理由，并确认 `npm run check`、`npm run build`、`npm run test:e2e` 都通过。
- **文案与代码风格**：Prettier 统一格式（单引号、110 列、尾随逗号），ESLint 零警告；提交前 `npm run format`。测试的固定点：核心覆盖率门槛不可降低，生成器质量测试不可放松。
- **调试句柄**：`window.__parityApp` 只在 `import.meta.env.DEV` 下挂载；E2E 走生产构建与真实用户输入，不依赖该句柄。
- **文档同步**：玩法、计分、操作、图块、项目结构变化时同步 README 与 `docs/ARCHITECTURE.md`；必要时更新 `docs/screenshots/` 截图。
- **单文件离线版**：`npm run build` 会调用 `scripts/make-standalone.mjs` 生成 `dist/index.html`、`dist/play.html` 与根目录 `play.html`（内联 JS/CSS 的单文件离线构建），随后调用 `scripts/make-sw.mjs` 生成 `dist/sw.js`（PWA 预缓存；`public/` 的 manifest、图标与 favicon 由 Vite 复制到 `dist/`）。修改 `src/`、`index.html`、`styles.css` 后务必重新 `npm run build` 并提交更新后的 `play.html`；不要手工编辑 `play.html` 或 `dist/sw.js`。根目录 `index.html` 仍是 Vite 源码入口，`file://` 下会自动跳转到 `play.html`。

## 操作纪律

- **文件范围**：只在 `D:\Desktop\MyProjects\Game\01` 内创建 / 修改文件；草稿、临时脚本、测试输出放 `.scratch/`（已 gitignore）。
- **删除操作**：不要执行 `rm` / 删除文件（包括临时产物）；如确需清理，先向用户列出清单并征得明确同意。覆盖已有文件前先读内容。
- **Git**：不 force push，不重写已推送历史，不提交机密或 `localStorage` 内容；一次迭代一个内聚 commit；不直接推送 `develop` / `main`（走 feature 分支 + PR + auto-merge，规则见 `docs/GIT_FLOW.md`）。
- **诚实汇报**：测试没过就说没过并说明原因；不要声称做了未验证的事（例如没有实际打开浏览器就不要说「已在浏览器验证」）；阻塞项写进汇报与 DEVLOG。

## 已完成迭代

- 2026-12-19：v0.1.0 首发；创建公开仓库、启用 GitHub Pages 并上线（D4 完成）。
- 2026-12-19：v0.2.0 工程基线 —— Git Flow（`develop` / `main` / 保护规则）、ESLint + Prettier、覆盖率门槛、Playwright E2E、CI 拆分 `lint/unit/build/e2e`、CodeQL / Dependabot / CodeRabbit / Labeler / Release 自动化、社区文件与模板。详见 `docs/DEVLOG.md` 与 `CHANGELOG.md`。
- 2026-12-19：A1 层间模块三选一 —— 每层清除后按 `seed + floorNumber` 确定性三选一强化模块（稳压器 / 脉冲电容 / 数据贪婪 / 猎手协议 / 缓冲核心），新增 `core/modules.ts`、`absorbed` 事件与模块选择面板；单元测试 80 项。
- 2026-12-19：A2 哨兵 —— 新增 `sentinel` 敌人（`EnemyKind` / `hasLineOfSight`），第 4–6 层各 1 个、第 7 层起 2 个；同号视线射击、同号走入击破 +50（吃猎手协议加成）、缓冲核心可吸收；渲染器炮台 + 红色预射线；单元测试 87 项。
- 2026-12-19：B1 每日评级与分享 —— 新增 `core/rating.ts`（`dailyRating` / `floorRating` / `floorRatings` / `formatGradeDetail` / `parStepsFor`），`RunState.floorLog` 与 `FloorState.integrityLost` 记录每层数据；结算页评级徽章 + 拆解 + 每层芯片，分享文本含评级与每层评价；`copyText` 加 800ms 超时回退；单元测试 102 项。
- 2026-12-19：B3 续玩存档 —— 新增 `core/resume.ts`（`normalizeRunState` / `isResumable`）与 `save/storage.ts` 的 `loadRun` / `persistRun` / `clearRun`（键 `parity01.run.v1`）；标题页「继续上局」卡片、`App.persistActiveRun` / `resumeRun`；清层刷新可回到清层面板并选择模块；每日仅当天可续；单元测试 115 项、E2E 11 项。
- 2026-12-19：D2 平衡模拟报告 —— 新增 `core/simulate.ts`（`runBalanceSimulation` / `renderBalanceReport`）与 `scripts/balance-report.ts`（`npm run report`、`tsx` 开发依赖）；30 种子 × 6 层基线可解率 100%、兜底 0、失血样本 3.3%；单元测试 119 项。
- 2026-12-20：v0.3.1 单文件离线修复 —— `scripts/make-standalone.mjs` 内联构建 `play.html`（同时写入 `dist/index.html`、`dist/play.html` 与根目录 `play.html`）；根目录 `index.html` 在 `file://` 下跳转到 `play.html`；E2E 新增 `file://` 离线用例（共 12 项）。
- 2026-12-20：B2 每日记录日历 —— `core/daily.ts` 新增 `dailyCalendar` / `dayKeyFromNumber` / `shiftDayKey`；标题页每日卡片可展开最近 14 天（7×2）记录日历（完成分数 / 未完成 / 今日待挑战）；单元测试 123 项、E2E 13 项。
- 2026-12-21：A3 分裂体 —— 新增 `splitter` 敌人（固定不动，同号击破 +60，按上/右/下/左顺序分裂出先 0 后 1 的故障体，新故障体当回合不行动，无空格湮灭；第 7–9 层 1 个、10 层起 2 个）；新增 `enemiesSpawned` 事件与 `split` 音效、双叶渲染；单元测试 131 项。
- 2026-12-21：C1 设置面板 —— 顶栏「设置」原生 `<dialog>`（音效 / 减少动态效果 / 高对比配色）；`Settings` 新增 `reducedMotion` 与 `highContrast`（`normalizeSave` 兼容旧存档）；`AmbientBackground` / `Renderer` 支持运行时强制减少动态；`body.reduce-motion` / `body.high-contrast` 样式；单元测试 132 项、E2E 14 项。
- 2026-12-21：B4 操作记录与回放 —— `RunState` 新增 `actions: Action[]` 与 `modulePicks: (ModuleId | null)[]`（`applyAction` / `advanceFloor` 自动记录，`normalizeRunState` 兼容旧快照）；新增纯函数 `core/replay.ts`（`replayRun` / `formatReplayFrame`）；结算页「重放本局」进入只读回放视图（棋盘下方 `#replay-bar`：步数计数、步骤说明、进度滑块、上一步 / 播放-暂停 / 下一步 / 退出回放，键盘 `← →`、`Space`、`Enter`、`Esc`）；单元测试 142 项、E2E 14 项（每日通关与失败结算含回放断言）。
- 2026-12-21：D3 楼层可视化脚本 —— 新增 `core/floor-view.ts`（`renderFloorAscii` / `formatPath` / `renderFloorView`）与 `scripts/floor-view.ts`，`npm run floor -- --seed 123 --floor 4` 输出 ASCII 地图、图例、统计与静态可解性（最小失血 / 步数 / 方向序列）；`--seed` 支持数字或种子码，`--floor` 1–999；单元测试 148 项。
- 2026-12-22：C2 色弱友好图案编码 —— 棋盘上闸门 / 干扰区 / 电容格 / 故障体增加与颜色无关的形态轮廓编码（0 偏圆、1 偏棱：圆形与切角闸门、`/` 与 `\` 斜纹、圆形与菱形电容、圆环与尖刺星故障体）；侧栏与帮助页图例改为并排展示 0 / 1 形状样本并加「形状编码」说明；`play.html` 159.4 KB；单元测试 148 项、E2E 14 项。
- 2026-12-22：A4 相位传送门 —— 新增成对单向 `portal` 图块（`role: 'entry' | 'exit'`、`pairId`，入口带开启形态 `parity`）：落入后新形态与入口同号即传送到配对出口格（`teleport` 事件、形态不变、不额外耗步），错号停在入口格、原地翻转凑成同号也能开启，出口被敌人占据时取消；第 2–5 层 1 对、第 6 层起 2 对（第 1 层不变）；求解器落点改写但不增状态维度；入口 0 圆 / 1 棱 + 旋转涡弧、出口紫色虚线环 + 向外箭头 + 配对圆点，传送提示虚线、粒子与 `teleport` 音效；`npm run floor` 新增 `2→3`/`4→5` 与传送门统计、`npm run report` 新增传送门列；`play.html` 165.5 KB；单元测试 160 项、E2E 14 项。
- 2026-12-22：E1 扇区主题变体与视觉打磨 —— 新增 `core/sector-theme.ts`（每 3 层循环：深空点阵 / 紫晶斜纹 / 翡翠菱形网格 / 熔金同心环）；棋盘帧板与角标、背景纹理、墙面 / 地板染色随主题变化，HUD 主题标签 `#game-theme`、横幅主题代码、`body[data-sector-theme]` 驱动氛围光与面板强调条；全页 CRT 扫描线、面板高光与自由模式卡片饰线；`play.html` 170.6 KB；单元测试 163 项、E2E 14 项。
- 2026-12-22：D5 性能与体积预算 —— 新增 `core/size-budget.ts`（`evaluateSizeBudget` / `formatSizeReport` / `formatBytes`）、`scripts/size-check.ts` 与 `scripts/size-budget.json`；`npm run size` 检查 JS / CSS / `play.html` 的原始与 gzip 大小（预算 110/34、52/12、200/56 KB，当前均在 82% 以下或附近），超限退出码 1；CI `build` 检查自动运行 `npm run size`；单元测试 168 项。
- 2026-12-22：B5 成就系统 —— 新增 `core/achievements.ts`（8 项成就：初次稳定 / 一尘不染 / 零翻转 / 故障克星 / 七日不断 / 深潜者 / S 级回路 / 钢铁回路）与 `earnedAchievements`；`Progress` 新增 `bestFreeFloor` / `totalKills` / `achievements`（`normalizeSave` 白名单过滤去重并兼容旧存档）；标题页可折叠成就卡片 `#achievements`、结算页新解锁徽章 `#result-achievements`；`play.html` 178.2 KB；单元测试 176 项、E2E 14 项。
- 2026-12-22：A5 压力板 / 联动闸门 —— 新增 `plate` 与 `shutter` 图块（`linkId` / `pressed` / `open`）：落入压力板（含原地翻转）永久开启同编号全部联动闸门；关闭时挡玩家 / 故障体 / 哨兵视线；第 3–5 层 1 组、第 6 层起 2 组；求解器状态加入联动位掩码；`platePressed` 事件与 `plate` 音效，联动色 `#9fc2ff`；`npm run floor` 新字符 `L/M/K/N/k/n`、`npm run report` 压力板列；`play.html` 186.0 KB；单元测试 189 项、E2E 14 项。
- 2026-12-23：E2 试炼模式 —— 新增 `core/trials.ts`：5 张手作小地图（双闸初试 / 干扰回廊 / 相位跃迁 / 联动闸室 / 零一终局）与地图 DSL 解析器；`Mode` 新增 `'trial'`、`RunState.trialId`；`Progress.trials` 记录 `bestSteps` / `bestFlips`（`normalizeSave` 兼容旧存档）；标题页 5 卡片试炼入口、`#result-trial` 结算块与「新纪录」，续玩 / 回放 / 分享 / 成就适配；体积预算上调至 120/38、56/12、220/62 KB（`play.html` 198.8 KB）；单元测试 202 项、E2E 15 项。
- 2026-12-23：E3 可选环境音 —— 新增 `audio/ambient-music.ts`（`AmbientMusic` 独立 AudioContext 的低频 pad + `ambientChord` 按扇区主题切换和弦）；`Settings.ambient` 默认关闭并兼容旧存档；设置面板新增「环境音」开关（与音效独立）；首次手势后淡入、关闭淡出挂起、随 `runTheme` 平滑换和弦；`play.html` 201.8 KB；单元测试 205 项、E2E 15 项。
- 2026-12-23：A6 手作教学层 —— 新增 `core/tutorial.ts`（每日 / 自由模式前 2 扇区固定 9×9 教学图「闸门与干扰区」「翻转与故障体」）与共用 `core/floor-map.ts` 地图 DSL 解析器；`createRun` / `advanceFloor` 经 `buildFloorFor` 取层，第 3 扇区起沿用种子生成器；教学层横幅 `TUTORIAL 01/02 · 名称`；帮助页同步说明；`play.html` 202.9 KB；单元测试 211 项、E2E 15 项。
- 2026-12-23：E4 视觉系统重做 —— 重写 `styles.css`：38 种零散字号收敛为 9 级 token，暖炭底 + 扁平表面 + 细线 + 暖纸色主按钮的“终端操作手册”风格；移除玻璃模糊 / 渐变 / 发光 / CRT 扫描线 / 描边背景字 / 胶囊按钮，停用 `ambient.ts` 的后台动画并统一画布字体；扇区主题仅保留外框 / 标签 / 标题竖条强调色；刷新 `docs/screenshots/`；CSS 44.4 KB、JS 141.3 KB、`play.html` 234.1 KB；单元测试 213 项、E2E 16 项。
- 2026-12-23：E5 视觉再设计 —— 用户反馈 E4 仍偏模板化：改为冷调浅纸底 `#EAECE4` + 网格 + 墨黑 2px 边框 + 蓝 / 橙双强调色 + 纸色主按钮 + 硬边阴影的“印刷海报 / 操作手册”风格；中文标题用宋体、Bahnschrift 留给字标数字；隐藏装饰眉题与按钮箭头；标题页新增**实时演示棋盘**（第二 `Renderer` + `solveFloor` 路径循环演示试炼 01，可一键进入，减少动态下静态）；纸面语义色改深墨值，暗色 NEXT 面板保留亮色；E2E 新增实时演示用例（17 项）；CSS 45.9 KB、JS 143.4 KB、`play.html` 238.3 KB；刷新截图与背景色断言；单元测试 213 项。
- 2026-12-24：C3 第 3 步（C3 完成）—— 结算页静态 + 动态文案、回放控制条与 `formatReplayFrame(frame, lang)`、`formatGradeDetail(rating, lang)`、`buildShareText(state, lang)`、`Renderer.setLanguage` 八种浮字全部双语；结算页 / 回放中切语言即时刷新；标题页预览步进触发粒子浮字；新增约 120 个文案键；单元测试 214 项、E2E 18 项（英文试炼结算 / 复制 / 回放用例）；`play.html` 248.0 KB（预算 3/3 通过）。
- 2026-12-24：C4 PWA / 离线可玩 —— `public/manifest.webmanifest` + 新 0/1 图标（SVG / 192 / 512 / maskable 512 / apple-touch-icon）；`scripts/make-sw.mjs` 生成 `dist/sw.js`（`parity01-<hash>` 预缓存 8 项、导航 network-first 回退、静态资源 cache-first、旧缓存清理）；`main.ts` 仅生产 http(s) 注册；E2E 新增 manifest + 断网刷新用例（共 19 项）；`play.html` 248.4 KB；单元测试 214 项。
- 2026-12-24：C5 语言切换一致性修复 —— 在帮助页 / 回放中切换语言后，`closeHelp()` / `exitReplay()` 按新语言刷新所返回的游戏 HUD / 清层与模块面板 / 回放条 / 结算页（统一走 `refreshGameView()`，`exitReplay()` 经 `showResult()`），并同步仍在显示的进场横幅；标题页切换语言不再清空已输入的自定义种子（重置移入 `showTitle()`）；`<meta name="description">` 随语言同步（`applyI18n` 新增 `data-i18n-content`、`doc.description`）；画布出口 / 锁定标签改用 `fx.exit` / `fx.lock`；帮助页中文触屏说明补上「环境音」、模式小节标题改为「回路模式 / Run modes」；E2E 新增语言切换同步用例（共 20 项）、字符串单测补断言（单元测试 214 项）；`play.html` 249.1 KB。
- 2026-12-24：D7 教学层同步到 CLI 与平衡报告 —— 新增 `core/tutorial.ts` 的 `resolveFloor(seed, floorNumber)`（第 1–2 层固定教学图、第 3 层起 `generateFloor`），`rules.ts` 的 `buildFloorFor`、`core/floor-view.ts` 与 `core/simulate.ts` 共用；`npm run floor` 默认展示实际游玩楼层并在「来源」标注教学层编号与名称，新增 `raw` 选项与 CLI `--raw` 跳过教学层；`runBalanceSimulation` 第 1–2 层改按教学图统计，报告注明前两层为固定教学图（基线失血样本 7.8%、平均步数 15.0→29.9、平均翻转 0.0→1.3）；单元测试 216 项、E2E 20 项；`play.html` 249.1 KB。
- 2026-12-24：E6 第六张试炼「回声哨廊」—— 新增 9×9 试炼 `echo`（回声哨廊 / Echo Watch，熔金主题，种子 7106，3 哨兵 + 分裂体 `q` + 3 扇闸门 + 2 校验位）；最短 12 步（0 翻转、0 失血、击破分裂体与哨兵 `t`，分裂体被闸门挡住只裂变 1 个故障体），经闸门 1 的绕行路线 16 步且受哨兵视线威胁；标题页试炼卡片网格改为桌面 3 列 × 2 行 / 手机 2 列 × 3 行，说明更新为 6 张；单元测试 217 项、E2E 20 项；`play.html` 249.4 KB。
- 2026-12-24：A7 叠加缓冲核心修复 —— `RunState.bufferUsed` 由布尔值改为本层已消耗的吸收次数 `number`，`absorbDamage` 在 `bufferUsed < 缓冲核心数量` 时吸收伤害并递增，叠加 N 枚每层可吸收 N 次（此前多次选缓冲核心无额外收益），进入新层重置为 0；`normalizeRunState` 兼容旧布尔快照（`true` → 1 / `false` → 0）；`e2e/helpers.ts` 状态键纳入计数；模块卡 / 帮助页 / README / 架构文档描述更新；单元测试 219 项（新增叠加缓冲、续玩往返用例）、E2E 20 项；`play.html` 249.7 KB。
- 2026-12-24：C6 设置弹窗关闭焦点恢复 —— `App.openSettings()` 记录触发元素（默认 `#settings-btn`）并移除打开前的 `blurActive()`；对话框 `close` 事件改为恢复焦点到触发元素（断开时回退 `#settings-btn`），「完成」与 `Esc` 关闭后焦点回到顶栏「设置」按钮，游戏页关闭后 `Space` 仍正常原地翻转；E2E 设置用例新增焦点断言（共 20 项）；单元测试 219 项；`play.html` 250.0 KB。
- 2026-12-25：C7 对比度可访问性 —— `styles.css` 新增 `@media (prefers-contrast: more)`（无 `body.high-contrast` 类也自动黑底白字、去网格、`.dialog` 黑底、`#board` 与 `#hero-board-canvas` 加对比度滤镜）；`body.high-contrast #board` 扩展覆盖 `#hero-board-canvas`；纸面辅助文字 `--ink-soft` → `#4b544b`、`--ink-faint` → `#5a635a`（在 `--paper` / `--paper-2` 上 ≥ 4.5:1，WCAG AA）；设置面板高对比说明中英文注明系统偏好始终生效；E2E 新增 prefers-contrast 与辅助文字对比度用例（共 21 项）；单元测试 219 项；`play.html` 250.8 KB；刷新 `docs/screenshots/`。
- 2026-12-25：D8 续玩快照校验补强 —— `normalizeRunState` 全部整数改为 `Number.isSafeInteger`；敌人 / 物品 id 必须为正安全整数且位置唯一；敌人不可与玩家重叠或落在墙 / void / 闸门 / 关闭联动闸门（可停在出口）；物品必须位于地面格且未收集时不压玩家；玩家不可站在关闭联动闸门；`exitOpen` 为真时校验位须全收集；`shardsTotal / motesTotal / capacitorsTotal` 与棋盘实际数量一致；单元测试 220 项（新增放置 / 总数 / 边界用例）、E2E 21 项；`play.html` 251.4 KB。
- 2026-12-25：C8 帮助 / 回放快捷键 —— `ui/input.ts` 新增 `onHelp` / `onReplay` / `onJump`：`?`（`Shift+/`）与 `H` 开关帮助（输入框 / 对话框打开时不触发），结算页 `R` 进入回放，回放中 `Home` / `End` 跳到首帧 / 末帧；帮助页操作与回放说明中英文更新；E2E 新增快捷键用例（共 22 项）；单元测试 220 项；`play.html` 252.6 KB；刷新 `docs/screenshots/`。
- 2026-12-25：D9 求解器路径回放对照测试 —— `tests/solver.test.ts` 新增「replays solver paths under real rules with matching cost and steps」：清空动态敌人后，将 `solveFloor` 在 4 种子 × 扇区 3/4/6/8/10、2 张教学图与 6 张试炼（共 28 样本）返回的路径交给真实 `applyAction` 执行，断言 `floorClear`、`integrityLost === minHpLoss`、`steps === path.length`、`shardsCollected === shardsTotal` 与 `floorLog[0]` 一致；单元测试 221 项；未改运行时代码 / `play.html`。
- 2026-12-26：A8 新模块「超频线圈」—— 新增第六种强化模块 `overclock`（超频线圈 / Overclock Coil，`◉`）：每充能一个电容格本扇区翻转次数 +1，`BALANCE.modules.overclockFlipBonus = 1`、`overclockFlipsFor(modules)` 支持叠加；帮助页模块列表与文案（中英文）新增第 6 项；`MODULE_IDS` / `MODULES` 与三选一（6 选 3）自动包含，旧存档兼容；单元测试 222 项（模块名册 / 叠加 / 展示与规则充能增翻转用例）、E2E 帮助页断言 6 个模块（22 项）；`play.html` 253.5 KB（预算 3/3 通过）；刷新 `docs/screenshots/`。
- 2026-12-26：A9 提示下一步 —— 新增 `core/hint.ts` 的 `hintForState(state)`（以 `integrity - 1` 为静态失血预算调用 `solveFloor`，返回首步或空提示）；侧栏「本局记录」新增 `#btn-hint`「提示下一步」按钮，经 `#board-hint` 信息条显示方向 / 原地翻转 / 无安全路线，行动后隐藏，清层 / 回放期间禁用；`hint.suggest.*` / `game.hint.*` 中英文文案；体积预算显式上调至 JS 168/56 KB、单文件 272/78 KB（当前 94% / 89%）；单元测试 226 项（新增 `tests/hint.test.ts` 4 项）、E2E 新增提示按钮用例（23 项）；`play.html` 255.4 KB（预算 3/3 通过）；刷新 `docs/screenshots/`。
- 2026-12-26：B6 成就扩充：试炼大师与电容专家 —— 新增 `trial-master`（通关全部 6 张试炼）与 `capacitor-6`（单局充能 6 个电容格，`BALANCE.achievements.capacitorCharges = 6`），成就 8 → 10；`index.html` 回退 `0 / 10 已解锁`；单元测试 227 项（元数据 10 项 + 两项条件与 `applyRunResult` 联动）、E2E 中英文断言改为动态 `ACHIEVEMENTS.length`（23 项）；`play.html` 256.0 KB（预算 3/3 通过）；刷新 `docs/screenshots/`。
- 2026-12-27：B7 种子分享链接 —— `ui/share.ts` 新增 `sharedSeedFromSearch` / `buildSeedLink`；标题页新增 `#btn-seed-link`「复制种子链接」（规范当前种子 / 空输入生成随机种子 / 非法提示），启动时读取 URL `?seed=` 自动填入并提示；`seed-note` 中英文与 `seed-share-row` 布局更新；单元测试 228 项、E2E 新增 URL 种子 / 复制链接用例（24 项）；`play.html` 258.0 KB（预算 3/3 通过）；刷新 `docs/screenshots/`。
- 2026-12-27：A10 提示安全性修复 —— `hintForState(state)` 用真实规则 `applyAction` 预演静态首选首步（含敌人阶段），跳过会立即致死 / 被阻挡的走法、直接清层则采纳；静态首选存活即沿用（100 个生成局面与 6 张试炼行为不变）；首选致死或静态无解时按 `up / right / down / left / wait` 尝试备选（后继在剩余完整度内可静态求解且路线开头两步经真实规则预演可存活，`FALLBACK_LOOKAHEAD = 2`），可提示击破挡路敌人，无解残局返回空提示「没有找到安全的下一步」；单元测试 231 项（`tests/hint.test.ts` 新增 3 项）、E2E 新增哨兵残局提示用例（25 项）；`play.html` 258.5 KB（预算 3/3 通过）；无视觉变化未刷新截图；路线图登记后续候选 C9 / D10。
- 2026-12-27：C9 交互细节修复 —— `App.clearTimers()` 经新增 `hideToast()` 同时清除 toast 定时器、归零计时并移除 `.show`（修复开局 / 返回标题后 toast 永久残留）；标题页帮助返回改走 `showTitle({ preserveSeed: true })` 保留已输入种子；`.board-hint` 改为 `width: max-content; max-width: 92%` 居中自动换行，390px 英文长提示不再被省略号截断；桌面 E2E 新增种子 / toast 用例、每日通关补充 toast 断言、移动端 E2E 新增英文长提示换行用例（共 27 项）；单元测试 231 项；`play.html` 258.7 KB（预算 3/3 通过）；未刷新截图（瞬态提示条不在既有截图内）。
- 2026-12-27：D10 续玩快照校验补强 —— `normalizeRunState` 校验每日快照 `seed === seedForDay(dayKey)`；棋盘上同一 `linkId` 同时存在已按下压力板与仍关闭（`open !== true`）联动闸门时拒绝快照（未按板搭配初始开启闸门、按下且全开均合法）；`tests/resume.test.ts` 新增压力板 / 闸门一致性用例并扩展每日元数据断言（单元测试 232 项）、E2E 27 项；浏览器实测合法每日 / 压力板快照可续玩、篡改种子或按下压力板 + 关闭闸门快照被拒、控制台零报错；`play.html` 258.8 KB（预算 3/3 通过）；无界面变化未刷新截图。
- 2026-12-28：A11 新图块「相位镜」—— 新增 `inverter` 图块（地图 DSL `i`）：落点结算后形态再翻转一次并产生 `inverted` 事件（踏上镜面一步形态不变、镜面原地翻转被抵消，敌人阶段按最终形态），`previewMove.willInvert`；求解器同步更新形态位、生成器第 3–6 层 1 面 / 第 7 层起 2 面（30 种子 × 6 层仍零兜底可解）；渲染镜面 + 镜面色描边 + 「反相 / Mirror」浮字与 `invert` 音效；图例 / 帮助 / NEXT 规则中英文与高对比配色；`tests/rules.test.ts` 新增 3 项、`solver.test.ts` / `resume.test.ts` 各新增 1 项并更新生成器 / 试炼 / 楼层预览 / 平衡模拟测试（单元测试 237 项）、E2E 27 项；`npm run report` 新基线失血样本 8.9%、平均步数 15.0→29.2、平均翻转 0.0→1.4；浏览器实测 1280×800 / 390×844 中英文无溢出、走上相位镜「当前」保持 0、通过闸门 1 后变为 1、控制台零报错；`play.html` 263.2 KB（预算 3/3 通过）；刷新 `docs/screenshots/`。
- 2026-12-28：E7 标题页首屏主行动与静态预览回退 —— hero 新增 `#btn-hero-daily`「开始今日回路」主 CTA（与 `#btn-daily` 共用启动逻辑，文案随今日是否通关同步）与 `#hero-streak` / `#hero-best` 今日状态，桌面 1280×800 首屏可直接开局、≤600px 全宽按钮；`index.html` 的 `file-redirect` 在 `file:` 或「有 `/src/main.ts` 无 `/@vite/client`」时跳转 `play.html`，修复静态预览裸 HTML；E2E 标题页用例补 hero CTA 断言并点击进入每日回路（27 项）；浏览器实测 dev 5173 不跳转、静态 HTTP 预览自动跳 `play.html`、无溢出零报错；单元测试 237 项、`play.html` 264.8 KB（预算 3/3 通过）；刷新 `docs/screenshots/`。
- 2026-12-28：E8 第七张试炼「镜面回廊」 —— `TRIALS` 新增 `mirror`（镜面回廊 / Mirror Gallery，9×9，紫晶主题，种子 7107）：4 面相位镜与 4 扇交替闸门（`0/1/0/1`）排成 16 步 S 形回廊，2 校验位 + 可选电容格 / 数据核 + 西侧干扰区；最优解 16 步、0 翻转、0 失血、4 次 `inverted`、200 分，去掉 `i` 后静态无解；标题页试炼网格改为桌面 4 列 / ≤1099px 3 列 / ≤600px 2 列，奇数末张卡片在 3 / 2 列布局下通栏，说明与 `trial-master` 描述更新为 7 张；`tests/trials.test.ts` 更新为 7 张并新增第 7 张结构 / 去镜无解 / 真实规则通关用例（单元测试 238 项）、E2E 更新卡片数与断言（27 项）；浏览器实测 1280×800 / 900×800 / 390×844 中英文无溢出、踏上镜面形态保持 0、16 步通关新纪录写入存档、控制台零报错；`play.html` 265.4 KB（预算 3/3 通过）；刷新 `docs/screenshots/`。
- 2026-12-29：C10 交互细节修复 —— `#btn-hint` 提示改为 `hintBanner` 状态 + 侧栏 `#hint-note` 持续显示直到下次行动（棋盘 `#board-hint` 仍闪现 2 秒），阻塞 / 出口警告仍 2 秒自动清除，`refreshGameView()` 经 `renderHint()` 在切换语言 / 帮助页往返后同步刷新中英文与警示样式；`ui/input.ts` 的 `isTypingTarget` 只把文本类输入视为输入目标，`#replay-scrub`（range）聚焦时 `Space` / `←` `→` / `Home` / `End` / `Esc` / `H` 恢复正常；E2E 扩展提示用例与每日回放用例断言（27 项）、单元测试 238 项；浏览器实测 1280×800 中英文与 390×844 触屏无溢出零报错、高对比样式正常、回放滑块聚焦快捷键有效；`play.html` 266.3 KB（预算 3/3 通过：JS 163.9 KB 98%）；未刷新截图；ROADMAP 登记后续候选 A12 / C11 / C12 / D11 / D12 / E9。
- 2026-12-29：D11 续玩快照校验补强 —— `normalizeRunState` 固定每日 `targetFloors === 6`、试炼 `seed === trialById(trialId).seed` 且 `floorNumber === 1`，校验 `floorLog.length`（playing = floorNumber-1 / floorClear = floorNumber）与楼层号连续、`bufferUsed ≤ buffer 模块数量`、锁定出口但全校验位已收集拒绝、`gate/static/capacitor` 必带 `parity`、校验位 ≤16 / 不同压力板 linkId ≤8，并移除 `flips` / `maxIntegrity` 的 99 硬上限；`BALANCE.solver` 新增 `maxShards / maxPlateLinks / maxStates`，`solveFloor` 在位移位与分配前做上限检查并优雅返回无解；`tests/resume.test.ts` 新增 2 项、`tests/solver.test.ts` 新增优雅拒绝用例（单元测试 241 项）、E2E 27 项；浏览器实测合法每日 / 高翻转快照可续玩、三类篡改快照被拒、控制台零报错；`play.html` 266.9 KB（预算 3/3 通过）；无界面变化未刷新截图。
- 2026-12-29：A12 提示与模块效果同步 —— `solveFloor` 新增可选 `SolveOptions.bonusFlipsPerCharge`（未消耗电容位掩码、上限 `BALANCE.solver.maxCapacitors = 8`，移动 / 原地翻转落入同号电容时加翻转；未传选项时状态空间不变）；`hint.ts` 把未消耗缓冲核心剩余吸收计入静态预算（`integrity - 1 + remainingBuffers`）并传入 `overclockFlipsFor(modules)`；`tests/hint.test.ts` 新增超频线圈 / 缓冲核心用例 2 项、`tests/solver.test.ts` 新增 1 项（单元测试 244 项）、E2E 27 项；浏览器实测超频 0 翻转提示向右 → 充能翻转 0→1 → 原地翻转 → 7 步清层，缓冲核心 1 完整度提示向右并 5 步清层且保持 1/4，无模块同图提示无安全下一步，控制台零报错；`play.html` 267.6 KB（预算 3/3 通过：JS 98%）；无界面变化未刷新截图。
- 2026-12-30：C11 英文单复数与帮助页 CTA 文案同步 —— `strings.ts` 新增 `plural(lang, count, oneKey, manyKey)` 与单位键 `unit.day / unit.step / unit.flip / unit.sector`（及 `unit.*One`），英文模板改为 `{dayUnit}` / `{stepsUnit}` / `{flipsUnit}` / `{sectorUnit}` 占位符（连续天数、日历摘要、试炼最佳、结算副标题、分享文本在数量 1 时单数，0 与其余复数，中文不变）；`renderTitle()` 更新 `#hero-streak-unit` / `#daily-streak-unit`；帮助页 `#help-start-btn` 文案改为 `#help-start-label`，新增 `App.renderHelpCta()` 在 `applyLanguage()` / `renderTitle()` 按今日是否已通关同步 `title.daily.start / again`；`tests/strings.test.ts` 新增单复数用例、`tests/share.test.ts` 补单数翻转用例（单元测试 245 项）、E2E 新增英文单数与帮助页 CTA 用例并强化英文试炼结算 / 复制战绩单数断言（28 项）；浏览器实测 1280×800 中英文与 390×844 英文单数、帮助页 CTA 切换、零溢出零报错；`play.html` 269.0 KB（预算 3/3 通过：JS 99%）；未刷新截图。
- 2026-12-30：C12 清层 / 模块弹层焦点陷阱 —— `App.handleOverlayTab` 在游戏页 `#clear-overlay` 可见且无顶层 `<dialog>` 时拦截 Tab / Shift+Tab，在当前可见弹层内循环焦点（清层单按钮保持、模块三选一 3 选项循环、弹层外焦点拉回首个 / 末个）；`game.clear.keyResult` / `game.clear.keyModule` / `game.module.keyhint` 中英文补充「Tab 循环焦点 · Esc 退出本局」，Esc 仍打开退出确认且弹层保留；体积预算显式上调 JS 168/56 → 176/60 KB、单文件 272/78 → 280/80 KB；E2E 新增「traps Tab focus inside the clear and module dialogs」（29 项）、单元测试 245 项；浏览器实测 1280×800 / 390×844 中英文弹层提示在面板内、Tab 循环正常、无溢出零报错；`play.html` 270.0 KB（预算 3/3 通过：JS 95% / 86%）；未刷新截图。
- 2026-12-31：D12 测试夹具与覆盖补强 —— `tests/rating.test.ts` / `tests/share.test.ts` 每日夹具改为真实 15 校验位 / 29 数据核（逐层 2/2、2/1、2/5、3/6、3/7、3/8）与 `parStepsFor(6, 15) === 165`，新增按 3 个日期核对真实每日总数与 par 的用例、S/A 边界改为 18 枚 / 165 步与 17 枚 / 166 步、拆解文本同步 `≤165`；`tests/generator.test.ts` 结构检查扩展到 12 层并新增相位镜距起点步距 ≥ 2、与起点 / 出口曼哈顿距离 ≥ 2、彼此间隔 ≥ 3、无 `parity` 不变量，深层数量与可解性覆盖 7–12 层，断言 11–12 层参数；`tests/trials.test.ts` 新增 7 张试炼逐张真实规则通关并 `applyRunResult` 解锁 `trial-master`（前 6 张不解锁）；`docs/ARCHITECTURE.md` / `README.md` 同步分裂体分裂格排除 `portal` / `shutter` 与哨兵视线被关闭联动闸门阻挡；单元测试 247 项（覆盖率 94.71 / 90.81 / 97.06 / 97.26）、E2E 29 项不变；仅测试与文档改动，`play.html` 270.0 KB 不变（预算 3/3 通过）；未重跑 E2E、未刷新截图。
- 2026-12-31：E9 自由模式种子链接闭环 —— 自由模式结算页 `#result-card` 种子行改为 `.result-seed-row` 并新增 `#btn-result-seed-link`「复制种子链接」（复用 `title.free.shareSeed` 文案、`.seed-link-btn` 样式与 `buildSeedLink`；仅 `mode === 'free'` 显示，每日 / 试炼结算隐藏，`showResult()` 按当前语言写入文案）；新增 `App.copySeedLink(code)` 供标题页 `handleSeedLink()` 与 `handleResultSeedLink()` 共用；`App.sharedSeed` 记录 URL `?seed=` 带入的规范种子码，`showTitle()` 未带 `preserveSeed` 时把 `#seed-input` 恢复为该种子（没有 `?seed=` 仍清空）；E2E 新增「copies a seed link from the free-run result and keeps the shared seed on return」并在每日 / 试炼结算断言按钮隐藏、自由模式失败结算断言按钮可见（E2E 30 项）、单元测试 247 项；浏览器实测 1280×800 / 390×844 中英文布局与剪贴板正常、返回标题保留 `000003F`、零报错；`play.html` 270.9 KB（预算 3/3 通过：JS 95% / 86%、单文件 97% / 92%）；未刷新截图。
- 2027-01-01：A13 新模块「余能回收」—— 新增第七种强化模块 `salvage`（余能回收 / Salvage Cell，`◇`）：清除扇区时每点未使用的翻转次数 +30 分，`BALANCE.modules.salvageFlipBonus = 30`、`salvageBonusFor` / `floorClearBonusFor` 支持叠加；`floorClear` 事件的 `bonus` 改为「基础清层分 + 余能回收」合计，清层面板（实时 / 续玩恢复 / 切换语言）统一用 `floorClearBonusFor` 显示真实入账分数；`MODULE_IDS` / `MODULES` 与三选一（7 选 3）自动包含，规则 / 求解器 / 生成器 / 存档结构不变；帮助页模块列表与 `help.modules.salvage.*` 中英文新增第 7 项；`tests/modules.test.ts` / `tests/rules.test.ts` 新增用例、`tests/replay.test.ts` 模块清单补全（单元测试 248 项）、E2E 帮助页断言 7 个模块与余能回收文案（30 项）；浏览器实测 1280×800 与 390×844 中英文帮助页 7 项无溢出、自由回路选到余能回收后清层浮层 +260（200 基础 + 2 剩余翻转 × 30）、控制台零报错；`play.html` 271.8 KB（预算 3/3 通过：JS 96% / 86%、单文件 97% / 92%）；未刷新截图。
- 2027-01-02：E10 第八张试炼「棱镜回廊」 —— `TRIALS` 新增 `prism`（棱镜回廊 / Prism Gallery，9×9，紫晶主题，种子 7108）：三线镜像回廊由右侧竖廊相连，6 面相位镜与 7 扇交替闸门（`0/1/0` 首行 + 中行 `1` + 底行 `1/0`）、1 块干扰区、2 校验位、1 数据核、2 电容，无敌人；最优解 25 步、1 次翻转、0 失血、4 次 `inverted`、245 分，去掉相位镜后 3 血预算亦静态无解；标题页说明改为 8 张、`trial-master` 描述自动变为「通关全部 8 张试炼」，删除 `.trial-card:last-child:nth-child(odd)` 通栏规则（8 张在 4 / 3 / 2 列均排满整行）；`tests/trials.test.ts` 新增第 8 张结构 / 去镜无解 / 真实规则通关用例并更新元数据与 `trial-master` 用例（单元测试 249 项）、E2E 卡片数改为 8 并断言「棱镜回廊」（30 项）；浏览器实测 1280×800 与 390×844 中英文 8 张卡片、新试炼 25 步通关与结算、零溢出零报错；`play.html` 272.1 KB（预算 3/3 通过：JS 96% / 87%、单文件 97% / 92%）；未刷新截图。
- 2027-01-01：C13 读屏回合播报 —— 新增 `core/announce.ts`（`announceTurn` 把一回合事件整理成结果 + 状态行一句读屏文本，`describeFloorEntry` 播报进入的教学层 / 扇区 / 试炼与模块）、`enemyKilled` 事件新增 `kind`、`index.html` 新增视觉隐藏的 `#sr-announcer`（`role="status" aria-live="polite" aria-atomic="true"`）并移除 `#next-card` 的 `aria-live`、`App.announce` / `clearAnnouncer` 在开局 / 续玩 / 选模块 / 行动时播报；体积预算上调至 JS 180/62 KB、单文件 288/82 KB；`tests/announce.test.ts` 7 项（单元测试 250 → 257 项）、E2E 新增读屏播报用例（30 → 31 项）；`play.html` 278.4 KB（预算 3/3 通过）；无可见界面变化未刷新截图。
- 2027-01-03：B8 成就进度显示 —— `core/achievements.ts` 新增纯函数 `achievementProgress(id, progress)`：4 项累计型成就（`hunter-20` / `streak-7` / `deep-free` / `trial-master`）返回钳制后的 `{ current, target }`（超出阈值钳到目标、已解锁恒满格），单局型成就返回 `null`；`renderAchievements` 为累计型成就追加 `.achievement-meter`（进度轨 + 等宽 `current / target`，未解锁蓝 / 已解锁出口绿）并把「进度 current / target」并入 `aria-label` / `title`（`title.achievements.progress` / `progressAria` 中英文）；`tests/achievements.test.ts` 新增进度用例（单元测试 250 项）、E2E 每日通关成就用例断言进度条（30 项）；浏览器实测 1280×800 与 390×844 中英文进度条与零溢出、控制台零报错；`play.html` 274.1 KB（预算 3/3 通过：JS 97% / 87%、单文件 98% / 93%）；未刷新截图。
- 2027-01-04：A14 新模块「共振器」—— 新增第八种强化模块 `resonator`（共振器 / Resonator，`△`）：每击破一个敌人本扇区翻转次数 +1（`BALANCE.modules.resonatorFlipBonus = 1`、`resonatorFlipsFor` 支持叠加），故障体 / 哨兵 / 分裂体均生效，非击破行动不触发；`applyAction` 击破分支调用，模块池 8 选 3、旧存档 / 续玩 / 回放兼容，帮助页中英文新增第 8 项；`tests/modules.test.ts` / `tests/rules.test.ts` 新增用例、`tests/replay.test.ts` 模块清单补全（单元测试 258 项）、E2E 帮助页断言 8 个模块与共振器文案（31 项）；浏览器实测 1280×800 与 390×844 中英文帮助页 8 项无溢出、自由回路选到共振器后 HUD 显示正常、零报错；`play.html` 279.4 KB（预算 3/3 通过：JS 97% / 86%、单文件 97% / 92%）；未刷新截图。
- 2027-01-02：C14 回放倍速切换 —— `core/replay.ts` 新增 `REPLAY_SPEEDS` / `ReplaySpeed` / `replayStepMs` / `nextReplaySpeed` 纯函数（1× / 2× / 4× 对应 420 / 210 / 105 ms 每步）；回放控制条新增 `#replay-speed`「速度 N×」按钮（`replay.speed` / `replay.aria.speed` 中英文），`App.replay` 增加 `speed`，`cycleReplaySpeed()` 播放中切换立即重排定时器而保持当前帧与播放状态，`updateReplayControls()` 同步文案与 aria-label，帮助页中英文补充倍速；`tests/replay.test.ts` 新增倍速用例（单元测试 259 项）、E2E 回放用例断言倍速循环与英文 `Speed 1×`（31 项）；浏览器实测 1280×800 与 390×844 中英文倍速按钮、4× 播放与播放中切换、零溢出零报错；`play.html` 280.6 KB（预算 3/3 通过：JS 98% / 87%、单文件 97% / 92%）；未刷新截图。
