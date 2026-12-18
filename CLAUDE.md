# CLAUDE.md — PARITY//01 项目工作手册

本文件写给之后接手这个仓库的 Claude 会话（包括每日自动迭代任务）。先读这里，再读 `docs/ROADMAP.md` 与 `docs/DEVLOG.md` 的最新条目。

## 项目速览

- **项目**：《PARITY//01 · 零一回路》——每一步都在 `0` 与 `1` 之间翻转的轻量回合制 Roguelike 解谜游戏。
- **目录**：`D:\Desktop\MyProjects\Game\01`（Git 仓库根目录 = 项目根目录）。**所有产出必须留在这个目录内**，不要写改目录外的文件。
- **技术栈**：Vite 8 + TypeScript 7 + Vitest 5 + Canvas 2D + WebAudio；零运行时依赖。Node ≥ 22.12。
- **远端**：`origin` → `git@github.com:sijie-Z/parity-01.git`（SSH），主分支 `main`。
- **在线地址**：https://sijie-z.github.io/parity-01/ （GitHub Pages，GitHub Actions 部署；推送到 `main` 后由 `deploy.yml` 自动发布）。
- **仓库**：https://github.com/sijie-Z/parity-01 （public）。
- **版本**：v0.1.0（2026-12-19 首发并上线）。

## 每日迭代流程（默认工作方式）

1. `git status` 与 `git log -5 --oneline` 确认工作区干净、远端同步。
2. 读 `docs/ROADMAP.md` 的「下一项候选 / 推荐顺序」与 `docs/DEVLOG.md` 最新条目。
3. **只挑一个**规模合适、一次会话能完成并验证的小目标。优先路线图推荐顺序；如果有更紧急的真实 bug，可以先修 bug。不要为了凑提交做空改动或只改日期。
4. 按下面的架构约定实现；规则 / 生成器 / 求解器改动必须补测试。
5. 运行 `npm run check` 与 `npm run build`；涉及界面改动时用浏览器实际跑一遍（可用 `.claude/launch.json` 里的 `parity-01` 预览，或 `npm run dev`）。
6. 更新文档：`CHANGELOG.md`（Unreleased 下写本次改动，如果发版再起版本号）、`docs/DEVLOG.md`（最上方追加当天条目）、`docs/ROADMAP.md`（勾选对应条目，必要时调整顺序）、README（若玩法或操作变化）。
7. `git status` 复核后只 `git add` 明确文件，写清晰的 commit message 并提交，然后推送：
   ```bash
   git push origin main
   ```
8. 用中文简洁汇报：今天完成了什么、验证结果、commit hash、是否推送成功、下一步建议。推送失败则保留本地 commit 并说明原因，不要循环重试。

### 常用命令

```bash
npm run dev        # Vite 开发服务器 http://127.0.0.1:5173
npm run check      # tsc --noEmit + vitest run
npm test           # 仅单元测试
npm run build      # 类型检查 + 生产构建（dist/）
npm run preview    # 预览生产构建（http://127.0.0.1:4173）
```

### GitHub 注意事项

- PATH 里的 `gh` 可能指向 npm 上的同名包（坏的包装）；官方 CLI 在 `C:\Program Files\GitHub CLI\gh.exe`，在 Git Bash 中写成 `"/c/Program Files/GitHub CLI/gh.exe"`。
- 普通提交推送走 SSH（`origin` 已是 SSH 地址）。若 `git push` 正常就不需要 `gh`。
- 所有 GitHub 写操作都在全局限流钩子（`D:\Programming\claude-tools\github-guard\github_guard.py`）管辖下：看到 `[github-guard]` 提示**不是故障**，按提示等待或聚合重试；**绝不绕过、不停用钩子、不拆会话规避**。网络失败最多重试 3 次并递增退避；禁止 force push；禁止用 Actions 刷量或做通用计算。
- 新建仓库、启用 Pages、改仓库设置等 API 操作需要 `gh auth login` 登录态；凭据问题交给用户处理，不要在本机四处搜索或搬运 token。
- 不要提交 `node_modules/`、`dist/`、`.scratch/`、`.claude/`；提交前看一眼 `git status` 与 `git diff --stat`。

## 架构约定（改动前先读 `docs/ARCHITECTURE.md`）

- **`src/core/` 是纯函数核心**：禁止导入 `render/`、`ui/`、`audio/`、`save/`，禁止访问 `window` / `document` / 真实时间 / `Math.random`。随机性一律走 `core/rng.ts` 的种子 RNG。
- **规则变更的同步清单**：
  - `types.ts` 类型 → `rules.ts`（`previewMove`、`applyAction`、`advanceFloor`、`resolveEnemyPhase`）→ `solver.ts`（若改变可达性 / 代价 / 状态维度）→ `generator.ts`（放置与预算）→ `renderer.ts`（绘制与提示）→ `ui/app.ts`（提示文案、面板）→ `index.html` / `styles.css`（图例、帮助）→ `tests/`。
  - `applyAction` 必须是纯的：不修改入参，返回新状态与事件流；被阻挡时保持状态引用不变。
  - 新增事件类型时同步 `audio/sfx.ts` 的 `playEvents` 与 `renderer.ts` 的 `handleEvents`。
- **生成器红线**：`tests/generator.test.ts` 的「30 种子 × 6 层零兜底 + 全部可解」测试必须一直通过。若调整数值或放置逻辑，保持或加强该测试；`BALANCE.generator.maxSolveHpLoss` 预算与 `solveFloor` 判定不要放宽到失去意义。
- **事件驱动表现**：渲染器与音效只消费状态和事件，不反向写规则状态；DOM 覆盖层由 `ui/app.ts` 管理。
- **数值集中**：分数、初始完整度 / 翻转次数、生成参数放 `core/balance.ts`；不要在规则或 UI 里散落魔法数字。
- **UI 约定**：中文界面，语气简洁克制；0 = 青色 `#3ff2d2`、1 = 琥珀 `#ffb454`、危险 = 粉红 `#ff4d7a`、出口 / 正向 = 黄绿 `#c9ff5e`；颜色定义同时存在于 `render/theme.ts` 与 `styles.css`，改色要两边一致。
- **可访问性与响应式**：保留键盘可达、`aria-label`、`prefers-reduced-motion` 支持；界面改动后在 1280×800 与 ~390px 宽度都检查。
- **依赖纪律**：默认不新增运行时依赖；确实需要开发依赖（例如 E2E 用的 playwright）时先评估体积与必要性，并说明理由。
- **调试句柄**：`window.__parityApp` 只在 `import.meta.env.DEV` 下挂载，用于开发期浏览器验证；不要在生产路径依赖它。
- **文档同步**：玩法、计分、操作、图块、项目结构变化时同步 README 与 `docs/ARCHITECTURE.md`；必要时更新 `docs/screenshots/` 截图。

## 操作纪律

- **文件范围**：只在 `D:\Desktop\MyProjects\Game\01` 内创建 / 修改文件；草稿、临时脚本、测试输出放 `.scratch/`（已 gitignore）。
- **删除操作**：不要执行 `rm` / 删除文件（包括临时产物）；如确需清理，先向用户列出清单并征得明确同意。覆盖已有文件前先读内容。
- **Git**：不 force push，不重写已推送历史，不提交机密或 `localStorage` 内容；一次迭代一个内聚 commit。
- **诚实汇报**：测试没过就说没过并说明原因；不要声称做了未验证的事（例如没有实际打开浏览器就不要说「已在浏览器验证」）；阻塞项写进汇报与 DEVLOG。

## 已完成迭代

- 2026-12-19：v0.1.0 首发；创建公开仓库、启用 GitHub Pages 并上线（D4 完成）。详见 `docs/DEVLOG.md` 与 `CHANGELOG.md`。
