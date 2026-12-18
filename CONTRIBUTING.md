# 贡献指南

感谢愿意为 **PARITY//01 · 零一回路** 出力！这是一个轻量的浏览器小游戏，我们希望每一次改动都小而完整、可测试、可回滚。

- 在线试玩：<https://sijie-z.github.io/parity-01/>
- 架构说明：[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- 分支模型与发布流程：[docs/GIT_FLOW.md](docs/GIT_FLOW.md)
- 路线图：[docs/ROADMAP.md](docs/ROADMAP.md)

## 开发环境

需要 Node.js ≥ 22.12（推荐使用 `.nvmrc` 里的 Node 22）与 npm。

```bash
npm ci            # 安装依赖（严格按 package-lock.json）
npm run dev       # 本地开发 http://127.0.0.1:5173
```

### 常用命令

| 命令                                 | 作用                                                                               |
| ------------------------------------ | ---------------------------------------------------------------------------------- |
| `npm run dev`                        | 启动 Vite 开发服务器                                                               |
| `npm run format`                     | 用 Prettier 格式化全部文件                                                         |
| `npm run format:check`               | 检查格式（CI 必过）                                                                |
| `npm run lint`                       | ESLint（`--max-warnings=0`）                                                       |
| `npm run typecheck`                  | `tsc --noEmit`                                                                     |
| `npm test` / `npm run test:coverage` | Vitest 单元测试 / 带覆盖率门槛                                                     |
| `npm run build`                      | 类型检查 + 生产构建到 `dist/`                                                      |
| `npm run test:e2e`                   | Playwright E2E（需先 `npm run build`，首次还要 `npx playwright install chromium`） |
| `npm run check`                      | 格式检查 + Lint + 类型检查 + 覆盖率单测（提交前必跑）                              |
| `npm run preview`                    | 本地预览生产构建                                                                   |

## 分支模型（Git Flow）

```
main        ●────────────●───────────────●  (稳定版本 + tag，仅接受 release/* / hotfix/* PR)
             \          /                 \
develop      ●──●──●──●────●──●──●──●──────●  (集成分支，默认分支，仅接受 feature/* 等 PR)
                 \    /       \    /
feature/*         ●──●         ●──●
```

- `main`：**只保留稳定发布版本**，每次合并都对应 `vX.Y.Z` 标签与 GitHub Release，并自动部署 GitHub Pages。
- `develop`：**默认分支与日常集成分支**，所有功能 PR 合入这里。
- `feature/<topic>`：从 `develop` 切出，完成后开 PR 回 `develop`（squash 合并）。
- `release/<version>`：从 `develop` 切出，做版本号、CHANGELOG 与发布前修整；PR 到 `main`，合并后打 tag，再回合并到 `develop`。
- `hotfix/<version>`：从 `main` 切出修紧急问题；PR 到 `main`，打 tag 后回合并到 `develop`。

详细步骤与检查清单见 [docs/GIT_FLOW.md](docs/GIT_FLOW.md)。

### 合并门禁

`main` 与 `develop` 均开启分支保护：**禁止直接推送**，PR 必须通过以下必需检查后才能合并：

- `lint`（Prettier 检查、ESLint、TypeScript 类型检查）
- `unit`（Vitest 全量单元测试 + 覆盖率门槛：语句/函数/行 ≥ 90%，分支 ≥ 85%）
- `build`（生产构建）
- `e2e`（Playwright 桌面端 + 移动端，针对生产构建）

另外要求分支与最新基线同步（strict）、禁止强推与删除分支、合并后自动删除源分支。单人维护下批准数要求为 0，但 PR 与 CI 不可绕过。

## 提交与 PR 约定

- Commit message 用 Conventional Commits 风格前缀：`feat:`、`fix:`、`balance:`、`docs:`、`test:`、`chore:`、`ci:`、`refactor:`，正文说明**做了什么与为什么**。
- PR 标题同样遵循上述前缀；填写 PR 模板中的变更说明、验证与 Git Flow 清单。
- 涉及规则、生成器、求解器的改动必须补测试；界面改动附截图（桌面 1280×800 与约 390px 宽度）；保持 `src/core/` 纯函数与确定性（详见架构文档）。
- 文案使用中文；颜色与字体集中在 `src/render/theme.ts` 与 `src/styles.css`，改动需两处一致。
- 不提交 `dist/`、`coverage/`、`playwright-report/`、`test-results/`、`.scratch/` 或任何密钥。

## 仓库机器人

| 机器人 / 自动化            | 作用                                                                      | 配置                                                                                                                                             |
| -------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **CodeRabbit**             | 对 PR 做中文自动代码审查与摘要                                            | [`.coderabbit.yaml`](.coderabbit.yaml)。App 已安装并读取仓库配置；仓库少于 10 星时默认跳过自动审查，可在 PR 评论 `@coderabbitai review` 手动触发 |
| **Dependabot**             | 每周一（Asia/Shanghai）分组更新 npm 与 GitHub Actions 依赖                | [`.github/dependabot.yml`](.github/dependabot.yml)                                                                                               |
| **CodeQL**                 | 对 `main`/`develop` 的推送、PR 与每周一扫描 JavaScript/TypeScript         | [`.github/workflows/codeql.yml`](.github/workflows/codeql.yml)                                                                                   |
| **Labeler**                | 按改动路径自动给 PR 打 `gameplay` / `tests` / `ci` / `documentation` 标签 | [`.github/labeler.yml`](.github/labeler.yml)                                                                                                     |
| **Release**                | 推送 `v*.*.*` 标签时测试、构建、打包 zip 并生成分类 Release Notes         | [`.github/workflows/release.yml`](.github/workflows/release.yml) + [`.github/release.yml`](.github/release.yml)                                  |
| **Deploy to GitHub Pages** | `main` 更新后部署在线试玩                                                 | [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)                                                                                   |

## 发布流程（维护者）

1. 从 `develop` 切 `release/x.y.z`，更新 `package.json`（及 lockfile）版本号、`CHANGELOG.md`，必要时更新文档/截图。
2. 开 PR `release/x.y.z → main`，等待必需检查全部通过后合并。
3. 在 `main` 最新提交打附注标签 `vX.Y.Z` 并推送；Release 工作流自动创建 GitHub Release，Deploy 工作流更新 Pages。
4. 开 PR 把 `main` 回合并进 `develop`，删除 release 分支。
5. 验证线上地址与 Release 附件。

## 问题反馈

- Bug 与功能建议请使用 Issue 模板；安全问题请按 [SECURITY.md](SECURITY.md) 私下报告。
- 参与本项目即表示同意遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。
