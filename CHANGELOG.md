# Changelog

本项目遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 风格，版本号采用语义化版本。

## [Unreleased]

## [0.2.0] - 2026-12-19

### Added

- **Git Flow**：`develop` 设为默认集成分支，`main` 只保留稳定发布版本；新增 [docs/GIT_FLOW.md](docs/GIT_FLOW.md)、PR 模板与 Issue 表单。`main` 与 `develop` 开启分支保护：禁止直接推送，PR 必须通过 `lint`、`unit`、`build`、`e2e` 四个必需检查（严格同步基线）才可合并，开启 squash、merge commit、auto-merge 与合并后删除分支。
- **代码质量**：ESLint 10 扁平配置（TypeScript ESLint、零警告）+ Prettier 3（`format` / `format:check`），新增 `lint` 脚本；`npm run check` 现在依次执行格式检查、Lint、类型检查与覆盖率单测。
- **覆盖率门禁**：Vitest v8 覆盖率，范围含 `src/core/**`、`src/save/**` 与 `src/ui/share.ts`，阈值语句/函数/行 ≥ 90%、分支 ≥ 85%。新增 `tests/storage.test.ts` 与 `tests/share.test.ts`，单元测试共 **61 项**。
- **Playwright E2E**：`@playwright/test` 1.66.1（支持 GitHub 当前的 Ubuntu 26.04 runner），`playwright.config.ts` 定义 `desktop`（1280×800）与 `mobile`（390×844 触摸）两个项目；`e2e/helpers.ts` 在 Node 侧导入核心规则，按固定日期种子离线规划整局 6 层动作序列；9 项测试覆盖每日 6 层真实键盘通关（清层面板、结算、连胜与最佳分落盘、复制战绩、返回标题）、自定义种子校验、自由模式与退出确认、完整度归零结算、帮助页状态保持、音效开关持久化，以及移动端方向键/点按/滑动/翻转按钮与布局溢出检查。
- **CI 升级**：`.github/workflows/ci.yml` 拆分为 `lint`、`unit`、`build`、`e2e` 四个并行/依赖 job，支持 `main`、`develop`、`feature/**`、`release/**`、`hotfix/**` 与 PR 触发；上传覆盖率报告、生产构建工件（供 `e2e` 复用）与失败时的 Playwright 报告。
- **发布自动化**：`.github/workflows/release.yml` 在推送 `v*.*.*` 标签时跑测试、构建、打包 `parity-01-<tag>.zip` 并创建 GitHub Release；`.github/release.yml` 按 PR 标签分类生成发布说明。
- **仓库机器人**：CodeQL（推送 / PR / 每周扫描，`github/codeql-action@v4`）、Dependabot（npm 与 GitHub Actions 每周分组更新）、CodeRabbit 配置（`.coderabbit.yaml`，中文审查与核心/渲染/E2E 路径指令）、Labeler（按路径自动打标）与 CODEOWNERS。
- **社区与文档**：`CONTRIBUTING.md`、`CODE_OF_CONDUCT.md`、`SECURITY.md`、`docs/GIT_FLOW.md`、`.github/pull_request_template.md`、Bug / 功能建议 Issue 表单、`.nvmrc`；README 增加 CI / Deploy / CodeQL / 许可证徽章与「工程与协作」章节。

### Changed

- TypeScript 由 7.1.2 固定为 6.0.3（`typescript-eslint` 当前 peer 范围要求 `< 6.1.0`），现有代码在 TS 6 下类型检查与构建全部通过。
- 仓库默认分支由 `main` 改为 `develop`；`main` 仅通过 `release/*` 或 `hotfix/*` PR 更新。
- 工作流中的 `lint`、`unit`、`build`、`e2e` 作业名成为分支保护的必需状态检查；本地 `npm run check` 与 CI 的 `lint` + `unit` 对齐。

### Fixed

- 修复真实键盘按 `Esc` 打开「退出当前回路？」确认框时，同一按键的浏览器默认行为立刻把对话框关闭的问题（`src/ui/input.ts` 对已处理的 `Escape` 调用 `preventDefault`）；由新增的 Playwright 桌面测试发现并回归覆盖。

## [0.1.0] - 2026-12-19

### Added

- 游戏《PARITY//01 · 零一回路》首发可玩版本：每一步都在 0 与 1 之间翻转的回合制 Roguelike 解谜。
- 每日回路：按本地日期生成固定种子，6 个扇区，记录连续完成天数、当日最佳与历史最佳。
- 自由回路：无限扇区、难度随深度增长（房间 9→11→13、校验位 1→2→3、故障体最多 7 个），支持随机或 1–7 位自定义种子。
- 完整图块与规则：校验位、数据核、出口（锁定/解锁）、0/1 闸门、0/1 干扰区、0/1 电容格、0/1 故障体（追踪、反击、抵消、被闸门阻挡）。
- 每扇区 3 次「原地翻转」资源；每清一层恢复 1 点完整度并回满翻转次数。
- 计分系统：校验位 +50、数据核 +25、电容格 +20、击破故障体 +40、清层 +100×层数、每日通关完整度奖励 +100×完整度。
- 确定性程序化楼层生成器与 0-1 BFS 可解性求解器（保守避开故障体，≤3 点完整度损失）。
- Canvas 2D 渲染：棋盘染色、下一次落点高亮、可走相邻格描边、平滑移动、粒子、飘字、震屏、受击暗角、减少动态偏好。
- WebAudio 实时合成音效（16 种提示音），无任何音频素材。
- 键盘（方向键/WASD、空格/./E 翻转、Esc 退出、Enter/空格继续）、触屏滑动/点按/方向键；桌面与移动端响应式布局。
- 标题页、游戏页、清层面板、结算页、帮助页、退出确认对话框、Toast 与战绩复制。
- localStorage 存档（设置、最高分、每日连胜、最近 30 天每日最佳、总场次）与损坏数据归一化。
- 53 项 Vitest 单元测试，包含 30 种子 × 6 层的生成器「零兜底」质量测试。
- 文档：README、架构设计、路线图、开发日志、更新日志、README 截图（桌面端与移动端）。
- GitHub Actions：CI（类型检查、测试、构建）与 GitHub Pages 部署工作流。

### Changed

- 设计过程中将「原地翻转」从无限次改为每扇区 3 次，避免闸门与形态管理被无限等待绕过，并同步更新求解器（状态空间新增剩余翻转次数）。

### Notes

- 生产构建体积：JS 约 58 KB（gzip ≈ 19 KB）、CSS 约 29 KB（gzip ≈ 7 KB），零运行时依赖。
- 首次完整通关验证：2026-12-19 每日回路 6/6 扇区、3,895 分、14/14 校验位、完整度 4/4、连续完成 1 天。
