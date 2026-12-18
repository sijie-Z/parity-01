<!-- 感谢你的贡献！请先阅读 CONTRIBUTING.md 与 docs/GIT_FLOW.md。 -->

## 变更说明

<!-- 做了什么？为什么这样做？ -->

## 变更类型

- [ ] `feat` 新内容 / 新玩法
- [ ] `fix` 缺陷修复
- [ ] `balance` 平衡与数值
- [ ] `docs` 文档 / 截图
- [ ] `test` 测试
- [ ] `ci` / `chore` 工程与基建

## 关联 Issue

<!-- 例如：Closes #12；没有可留空 -->

## 验证

- [ ] `npm run check`（格式检查、Lint、类型检查、覆盖率单测）
- [ ] `npm run build`
- [ ] `npm run test:e2e`（界面 / 交互变更时必跑）
- [ ] 已在浏览器中实际验证桌面 1280×800 与约 390px 宽度（界面改动）
- [ ] 规则 / 生成器 / 求解器变更已补测试，核心覆盖率门槛未降低

## Git Flow 检查

- [ ] 目标分支正确：`feature/* → develop`、`release/* → main`、`hotfix/* → main`；回合并 PR 为 `main → develop`
- [ ] 发布类 PR 已更新版本号、`CHANGELOG.md`、`docs/DEVLOG.md`、`docs/ROADMAP.md`
- [ ] 不包含 `dist/`、`coverage/`、`playwright-report/`、`test-results/`、`.scratch/` 或任何密钥

## 截图 / 补充说明

<!-- 界面改动请附前后对比；其他补充写在这里 -->
