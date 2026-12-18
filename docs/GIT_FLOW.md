# Git Flow 与发布流程

本项目采用 Git Flow：`main` 只存放稳定发布版本，`develop` 是默认分支与日常集成分支，所有改动经由短生命周期分支与 Pull Request 合入，并由分支保护强制要求 CI 全绿。

## 分支职责

| 分支                | 来源             | 合并目标                                       | 用途                                                                            |
| ------------------- | ---------------- | ---------------------------------------------- | ------------------------------------------------------------------------------- |
| `main`              | —                | —                                              | 稳定版本；每个合并提交对应一个 `vX.Y.Z` 标签与 GitHub Release，并自动部署 Pages |
| `develop`           | `main`（初始化） | —                                              | 默认分支；下一个版本的所有已完成功能在这里集成                                  |
| `feature/<topic>`   | `develop`        | `develop`（squash）                            | 新功能、增强、文档、工程改造                                                    |
| `release/<version>` | `develop`        | `main`（merge commit），随后回合并到 `develop` | 版本号、CHANGELOG、发布前修整                                                   |
| `hotfix/<version>`  | `main`           | `main`（merge commit），随后回合并到 `develop` | 线上紧急修复                                                                    |

```mermaid
gitGraph
  commit id: "v0.1.0"
  branch develop
  checkout develop
  commit id: "init"
  branch feature/dev-infra
  commit id: "ci + e2e"
  checkout develop
  merge feature/dev-infra id: "PR #1"
  branch release/v0.2.0
  commit id: "0.2.0"
  checkout main
  merge release/v0.2.0 id: "v0.2.0" tag: "v0.2.0"
  checkout develop
  merge main id: "back-merge"
```

## 分支保护（`main` 与 `develop`）

两个分支都启用了分支保护：

- **禁止直接推送**（包括管理员），所有改动必须经过 PR。
- **必需状态检查**（严格模式：分支必须与基线同步）：
  - `lint`：Prettier 格式检查 + ESLint（零警告）+ `tsc --noEmit`
  - `unit`：Vitest 全量单元测试 + 覆盖率门槛（语句/函数/行 ≥ 90%，分支 ≥ 85%）
  - `build`：生产构建（上传 `dist` 工件）
  - `e2e`：Playwright 桌面 + 移动端，针对 `build` 产物
- 要求线性/合并历史均可；禁止强推与删除分支；合并后自动删除源分支。
- 要求 0 个批准（单人维护），但 PR 与 CI 不可绕过；对话必须解决后才能合并。
- 仓库开启 squash merge、merge commit 与 auto-merge，关闭 rebase merge（回合并需要保留合并关系）。

> 注：CodeQL 与 Labeler 也会出现在 PR 上，但不作为合并的必需检查，避免第三方或安全扫描暂时不可用时阻塞开发。

## 日常功能开发

```bash
git switch develop
git pull --ff-only origin develop
git switch -c feature/short-topic
# …实现、测试、更新文档…
npm run check
npm run build
npm run test:e2e   # 涉及界面/交互时

git add <明确文件>
git commit -m "feat: describe what and why"
git push -u origin feature/short-topic

gh pr create --base develop --fill
gh pr merge --auto --squash --delete-branch
```

- 等待 `lint / unit / build / e2e` 全绿后由 auto-merge 合并（或手动 `gh pr merge --squash --delete-branch`）。
- CodeRabbit 会自动审查 PR；可处理的评论应解决后再合并。
- PR 标签由 Labeler 自动添加，Release Notes 会按标签分类。

## 发布稳定版本（`release/* → main`）

1. **切出 release 分支**（从最新 `develop`）：
   ```bash
   git switch develop
   git pull --ff-only origin develop
   git switch -c release/v0.2.0
   npm version 0.2.0 --no-git-tag-version
   ```
2. **更新发布内容**：在 `CHANGELOG.md` 顶部把 `[Unreleased]` 改为 `[0.2.0] - YYYY-MM-DD`（并新建空的 `[Unreleased]`），同步 `docs/DEVLOG.md`、`docs/ROADMAP.md`，必要时更新 README / 截图。
3. **本地验证**：`npm run check && npm run build && npm run test:e2e`。
4. **提交并通过 PR 合入 `main`**：
   ```bash
   git add package.json package-lock.json CHANGELOG.md docs README.md
   git commit -m "chore(release): v0.2.0"
   git push -u origin release/v0.2.0
   gh pr create --base main --title "chore(release): v0.2.0" --fill
   ```
   等待 `lint / unit / build / e2e` 全部通过后合并（merge commit）。
5. **打标签并推送**（在 `main` 最新提交上）：
   ```bash
   git switch main
   git pull --ff-only origin main
   git tag -a v0.2.0 -m "PARITY//01 v0.2.0"
   git push origin v0.2.0
   ```
   推送标签会触发 `Release` 工作流：测试 → 构建 → 打包 `parity-01-v0.2.0.zip` → 用 `.github/release.yml` 的分类生成 GitHub Release。合并到 `main` 会触发 `Deploy to GitHub Pages`。
6. **回合并到 `develop`**：
   ```bash
   gh pr create --base develop --head main --title "chore: back-merge v0.2.0 into develop" --fill
   ```
   等待检查通过并合并（merge commit），然后删除 `release/v0.2.0` 分支。
7. **验证**：GitHub Release 页面与附件、Pages 线上地址 <https://sijie-z.github.io/parity-01/>、`package.json` 版本与标签一致。

## 紧急修复（`hotfix/* → main`）

1. 从 `main` 切 `hotfix/x.y.z`（通常是 patch 版本号）。
2. 修复并补测试，更新 CHANGELOG 的 patch 条目与版本号。
3. 开 PR 到 `main`，必需检查通过后合并。
4. 在 `main` 打标签并推送（触发 Release 与 Pages 部署）。
5. 开 PR 把 `main` 回合并到 `develop`。

## 每日迭代任务的 Git 做法

每日自动迭代（或人工小步推进）按同一套 Git Flow：

1. 从最新 `develop` 切 `feature/daily-<日期>-<主题>`。
2. 完成一个小目标，`npm run check`，涉及界面时再跑 `npm run build && npm run test:e2e`。
3. 更新 `CHANGELOG.md`（`[Unreleased]`）、`docs/DEVLOG.md`、`docs/ROADMAP.md`。
4. 提交并推送 feature 分支，开 PR 到 `develop`，启用 auto-merge（squash + 删除分支）；CI 全绿后自动合入。
5. 需要发版时再走上面的 `release/* → main` 流程。

## 常见问题

- **推送被拒（protected branch hook）**：分支保护禁止直接推送到 `main`/`develop`，请改用 feature 分支 + PR。
- **PR 缺少某些检查**：确认 `ci.yml` 中的 job 名称仍为 `lint`、`unit`、`build`、`e2e`；改名需要同步更新分支保护设置。
- **CodeQL / CodeRabbit 红灯**：它们不是必需检查，不阻塞合并，但应尽快处理真实问题。
- **Release Notes 分类不对**：检查 PR 是否带有 `enhancement` / `gameplay` / `bug` / `balance` / `ci` / `tests` / `dependencies` / `documentation` 标签（Labeler 会按路径自动补充部分标签）。
