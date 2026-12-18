# 开发日志

> 每次迭代追加一条（新条目放在最上方），记录：做了什么、为什么这样做、怎么验证的、下一步。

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
