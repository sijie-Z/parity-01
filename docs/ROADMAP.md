# 路线图

> 每个迭代日从下面取**一个小目标**，做成一个内聚、可验证的 commit。
> 单个条目应能在一次 20–40 分钟的会话内完成；大功能先拆成小步再逐日推进。
> 状态：`[x]` 已完成 · `[ ]` 待做 · `[~]` 进行中（若标记进行中，请在 DEVLOG 写明剩余步骤）。

## v0.11.0 — 开发中

- [x] **C14 回放倍速切换**（2027-01-02 完成）
  - `core/replay.ts` 新增 `REPLAY_SPEEDS` / `ReplaySpeed` / `replayStepMs` / `nextReplaySpeed` 纯函数（1× / 2× / 4× 对应 420 / 210 / 105 ms 每步）；回放控制条新增 `#replay-speed`「速度 N×」按钮与中英文 `replay.speed` / `replay.aria.speed` 文案，帮助页回放说明同步。
  - `App.replay` 增加 `speed` 字段；`cycleReplaySpeed()` 在播放中切换倍速立即重排定时器，保持当前帧与播放状态；`updateReplayControls()` 同步按钮文本与 aria-label。
  - 验收：`tests/replay.test.ts` 新增倍速用例（单元测试 259 项）；E2E 每日通关回放用例断言倍速循环与当前帧不变、英文用例断言 `Speed 1×`（31 项）；浏览器实测 1280×800 与 390×844 中英文倍速按钮、4× 播放与播放中切换、零溢出零报错；`play.html` 280.6 KB（体积预算 3/3 通过）；未刷新截图。

- [x] **A14 新模块「共振器」**（2027-01-04 完成）
  - `ModuleId` 新增 `'resonator'`（共振器 / Resonator，`△`），`BALANCE.modules.resonatorFlipBonus = 1`，新增纯函数 `resonatorFlipsFor(modules)`（同类叠加）；`applyAction` 击破分支执行 `player.flips += resonatorFlipsFor(next.modules)`，三类敌人均生效，非击破行动不触发；模块池 8 选 3，旧存档 / 续玩 / 回放兼容。
  - 帮助页模块列表与 `help.modules.resonator.*` 中英文新增第 8 项。
  - 验收：`tests/modules.test.ts` / `tests/rules.test.ts` 新增用例、`tests/replay.test.ts` 模块清单补全（单元测试 258 项）、E2E 帮助页断言 8 个模块与共振器文案（31 项）；浏览器实测 1280×800 与 390×844 中英文帮助页 8 项无溢出、自由回路选到共振器后 HUD 显示正常、控制台零报错；`play.html` 279.4 KB（体积预算 3/3 通过）；未刷新截图。

- [x] **C13 读屏回合播报**（2027-01-01 完成）
  - `core/announce.ts` 新增纯函数 `announceTurn(events, state, lang)`（本回合结果片段去重拼接 + 更新后的形态 / 下一次落点 / 剩余翻转 / 完整度 / 校验位状态行；`blocked` 与 `exitLocked` 回合交由 `#board-hint` 播报而返回空串；清层 / 致死回合只播报结果不附状态行；英文首字母大写与 `, ` / `. ` 标点）与 `describeFloorEntry(state, module, lang)`（进入教学层 / 扇区 NN / 试炼名 + 主题代码 + 本次装配模块）。
  - `enemyKilled` 事件新增 `kind: EnemyKind`（`applyAction` 写入 `victim.kind`）；`index.html` 新增 `<div id="sr-announcer" class="sr-only" role="status" aria-live="polite" aria-atomic="true">` 并移除 `#next-card` 的 `aria-live`；`App.announce()` 清空后延迟 30ms 写入以重读相同文本，`beginRun` / `resumeRun` / `advance` 播报入场、`handleAction` 播报回合，`clearTimers` 清除待写定时器；新增 `sr.*` 24 个文案键 + `unit.glitch / unit.glitchOne`。
  - 体积预算显式上调：JS 176 / 60 → 180 / 62 KB、单文件 280 / 80 → 288 / 82 KB（CSS 不变）。
  - 验收：`tests/announce.test.ts` 新增 7 项（单元测试 250 → **257 项**）；E2E 新增「announces turn outcomes through a polite live region」（30 → **31 项**）；浏览器实测 1280×800 与 390×844 中英文播报、撞墙静音、英文切换与干扰区命中文本正确，横向溢出 0、控制台零报错；`play.html` 278.4 KB（体积预算 3/3 通过：JS 97% / 86%、单文件 97% / 92%）；无可见界面变化，未刷新截图。

- [x] 单元测试 257 项（含 C13 读屏播报 7 项）、Playwright E2E 31 项、覆盖率语句 94.89% / 分支 91.07% / 函数 97.20% / 行 97.36%，`play.html` 278.4 KB（体积预算 3/3 通过：JS 180/62 KB、单文件 288/82 KB）

## v0.10.0 — 成就进度、第八张试炼、余能回收与种子链接闭环（2027-01-03 发布）

- [x] 单元测试 250 项、Playwright E2E 30 项、覆盖率门槛维持 90/85/90/90，`play.html` 约 274 KB（体积预算 3/3 通过：JS 176/60 KB、单文件 280/80 KB）

- [x] **B8 成就进度显示**（2027-01-03 完成）
  - `core/achievements.ts` 新增 `achievementProgress(id, progress)`：累计型成就 `hunter-20` / `streak-7` / `deep-free` / `trial-master` 返回 `{ current, target }`（超出阈值钳制、已解锁恒满格），其余单局型成就返回 `null`。
  - 标题页成就卡片 `renderAchievements` 为累计型成就追加 `.achievement-meter`（进度轨 + 等宽 `current / target`，未解锁蓝 / 已解锁出口绿），`aria-label` 与 `title` 追加「进度 current / target」（`title.achievements.progress` / `progressAria` 中英文）。
  - 验收：`tests/achievements.test.ts` 新增进度用例（单元测试 250 项）；E2E 每日通关用例断言 `streak-7` 进度 `1 / 7`（14%）、`hunter-20` 与存活计数一致、单局成就无进度条（30 项）；浏览器实测 1280×800 与 390×844 中英文进度条显示与零溢出、控制台零报错；`play.html` 274.1 KB（体积预算 3/3 通过）；未刷新截图。

- [x] **E10 第八张试炼「棱镜回廊」（三线回廊 + 6 面相位镜 + 7 扇交替闸门）**（2027-01-02 完成）
  - `TRIALS` 新增 `prism`（棱镜回廊 / Prism Gallery，9×9，紫晶 VIOLET 主题，固定种子 7108）：首行 `0 / 1 / 0` 三扇闸门与 2 面相位镜交替，右侧竖廊连通三行；中行「校验位 + 数据核 + 电容 + 闸门 1 + 相位镜」，底行「闸门 1 + 相位镜 + 闸门 0 + 相位镜 + 电容 + 出口」；全图 6 面相位镜、7 扇闸门、1 块干扰区、无敌人、2 枚校验位、1 个数据核、2 个电容格。
  - 最优解 25 步、1 次原地翻转、0 失血、4 次 `inverted`、245 分；`solveFloor(floor, 0)` 可解，去掉全部相位镜后 3 点失血预算亦静态无解。
  - 标题页说明改为 8 张（`title.trials.note` 中英文与 `index.html` 静态文本），`trial-master` 描述自动变为「通关全部 8 张试炼」；删除 7 张时遗留的 `.trial-card:last-child:nth-child(odd)` 通栏规则（8 张在桌面 4 列 4 × 2、≤1099px 3 列 3 + 3 + 2、≤600px 2 列 2 × 4 下均排满整行）。
  - 验收：`tests/trials.test.ts` 元数据更新为 8 张并新增第 8 张结构 / 去镜无解 / 真实规则通关用例、`trial-master` 集成用例改为 8 张（单元测试 249 项）；E2E 试炼与对比度用例卡片数改为 8 并断言「棱镜回廊」卡片（30 项）；浏览器实测 1280×800 与 390×844 中英文 8 张卡片、新试炼 25 步通关与结算、零溢出零报错；`play.html` 272.1 KB（体积预算 3/3 通过）；未刷新截图。

- [x] **A13 新模块「余能回收」**（2027-01-01 完成）
  - 新增第七种强化模块 `salvage`（余能回收 / Salvage Cell，`◇`）：清除扇区时每点未使用的翻转次数 +30 分（`BALANCE.modules.salvageFlipBonus = 30`），同类可叠加；新增 `salvageBonusFor(modules, unusedFlips)` 与 `floorClearBonusFor(modules, floorNumber, unusedFlips)`（基础清层分 + 余能），规则层 `floorClear` 事件 `bonus` 与清层浮层（实时 / 续玩恢复 / 切换语言）统一显示合计。
  - `MODULE_IDS` / `MODULES` 与三选一（7 选 3）自动包含，旧存档 / 续玩 / 回放兼容，求解器与生成器仍按基础数值校验可解性；帮助页模块列表与 `help.modules.salvage.*` 中英文新增第 7 项。
  - 验收：`tests/modules.test.ts` / `tests/rules.test.ts` 新增用例、`tests/replay.test.ts` 模块清单补全（单元测试 248 项）、E2E 帮助页断言 7 个模块与余能回收文案（30 项）；浏览器实测 1280×800 与 390×844 中英文帮助页 7 项无溢出、自由回路选到余能回收后清层浮层 `+260`（200 基础 + 2 剩余翻转 × 30）、控制台零报错；`play.html` 271.8 KB（体积预算 3/3 通过：JS 96% / 86%、单文件 97% / 92%）；未刷新截图。

- [x] **E9 自由模式种子链接闭环**（2026-12-31 完成）
  - 自由模式结算页新增 `#btn-result-seed-link`「复制种子链接 / Copy seed link」按钮（`.result-seed-row` 种子行右侧，复用 `title.free.shareSeed` 文案、`.seed-link-btn` 样式与 `buildSeedLink`）：仅 `state.mode === 'free'` 显示（每日 / 试炼结算隐藏），`showResult()` 按当前语言同步文案；点击经新增的 `App.copySeedLink(code)` 复制带本局 7 位种子码的页面链接并提示 `toast.seedLinkCopied` / `toast.copyFailed`，标题页 `handleSeedLink()` 共用该方法。
  - `App` 新增 `sharedSeed`：`applySharedSeed()` 解析 URL `?seed=` 成功时记录规范 7 位码；`showTitle()` 未带 `preserveSeed` 时把 `#seed-input` 恢复为该种子（没有 `?seed=` 时仍清空），通过分享链接进入的玩家返回标题后可立即再开同一局。
  - 验收：E2E 新增「copies a seed link from the free-run result and keeps the shared seed on return」（自由模式失败结算按钮可见、复制 `?seed=000003F` 链接、切换语言按钮文案就地更新、返回标题输入框保留 `000003F`），每日通关与试炼结算用例补充按钮隐藏、自由模式失败结算用例补充按钮可见断言（E2E 29 → **30 项**）；单元测试 247 项不变；浏览器实测 1280×800 与 390×844 中英文布局正常（按钮与种子行同行、不压模块行、无横向溢出）、控制台零报错；`play.html` 270.9 KB（体积预算 3/3 通过：JS 95% / 86%、单文件 97% / 92%）；未刷新截图。

- [x] **D12 测试夹具与覆盖补强**（2026-12-31 完成）
  - `tests/rating.test.ts` / `tests/share.test.ts` 的每日夹具从教学层之前的 14 校验位 / 33 数据核更新为真实每日配置 15 校验位 / 29 数据核（逐层 2/2、2/1、2/5、3/6、3/7、3/8），步数预算改为 `parStepsFor(6, 15) === 165`；新增按 3 个日期核对真实每日总数 / par 的用例，评级边界改为 18 枚数据核与 165 步仍为 S、17 枚与 166 步降为 A，拆解文本同步为 `≤165 步 / steps`；分享夹具逐层合计与总数字段一致（15 / 29）。
  - `tests/generator.test.ts` 结构检查 8 → 12 层，新增相位镜不变量（距起点步数 ≥ 2、与起点 / 出口曼哈顿距离 ≥ 2、彼此间隔 ≥ 3、无 `parity`），深层分裂体 / 相位镜数量与可解性覆盖 7–10 → 7–12 层，并断言 11–12 层参数（13×13、2 组压力板 / 传送门 / 相位镜 / 哨兵 / 分裂体、6 个故障体、3 枚校验位）。
  - `tests/trials.test.ts` 新增「unlocks trial-master after clearing all seven trials under real rules」：7 张试炼逐张经真实规则规划通关并 `applyRunResult`，前 6 张不解锁、第 7 张后写入全部记录并解锁 `trial-master`。
  - 文档：`docs/ARCHITECTURE.md` / `README.md` 同步分裂体分裂格排除 `portal` 与 `shutter`（开启 / 关闭均不可落子）以及哨兵视线被关闭的联动闸门阻挡、开启的联动闸门不阻挡。
  - 验收：单元测试 245 → **247 项**（22 个文件），覆盖率语句 94.71%、分支 90.81%、函数 97.06%、行 97.26%；`npm run check`、`npm run build`、`npm run size` 3/3 通过，`play.html` 270.0 KB 不变（无运行时代码改动）；无界面变化，未重跑 E2E / 未刷新截图。

## v0.9.0 — 相位镜、第七张试炼与体验打磨（2026-12-30 发布）

- [x] **C12** 清层 / 模块弹层焦点陷阱与 `aria-modal` 一致性（2026-12-30 完成）
  - `App.handleOverlayTab` 监听 document `keydown`：当处于游戏页、`#clear-overlay` 可见且无顶层 `<dialog>` 打开时，拦截 `Tab` / `Shift+Tab`，在当前可见弹层（`#clear-panel` 或 `#module-panel`）的可聚焦控件间循环（清层单按钮保持焦点；模块三选一在 3 个选项间循环；焦点丢失在弹层外时拉回首个 / 末个）；`openModulePicker` 仍默认聚焦首个选项。
  - `game.clear.keyResult` / `game.clear.keyModule` / `game.module.keyhint` 中英文补充「Tab 循环焦点 · Esc 退出本局」说明，`index.html` 静态回退文本同步；Esc 仍打开退出确认且弹层保持在下方。
  - 体积预算显式上调：JS 168/56 → 176/60 KB、单文件 272/78 → 280/80 KB（C12 后 JS 95% / 86%、单文件 96% / 92%）。
  - 验收：E2E 新增「traps Tab focus inside the clear and module dialogs」（清层单按钮 Tab/Shift+Tab 保持、焦点丢失后 Tab 拉回、模块三选一 Tab 0→1→2→0 与 Shift+Tab 反向、Esc 打开退出确认后取消仍留在模块弹层；E2E 29 项）；单元测试 245 项；浏览器实测 1280×800 与 390×844 中英文提示完整位于弹层内、无横向溢出、控制台零报错；`play.html` 270.0 KB（体积预算 3/3 通过）；未刷新截图。

- [x] **A12** 提示与模块效果同步：超频线圈与缓冲核心（2026-12-29 完成）
  - `core/solver.ts` 新增 `SolveOptions.bonusFlipsPerCharge`（可选）：`bonusFlipsPerCharge > 0` 时收集未消耗电容格并用电容位掩码（上限 `BALANCE.solver.maxCapacitors = 8`）跟踪一次性充能，移动 / 原地翻转落入同号电容时增加额外翻转，`flipStates` 上限为 `startFlips + bonus * 未消耗电容数`；未传选项时状态空间与旧行为完全一致，生成器预算不受影响。
  - `core/hint.ts` 的 `staticBudget(state)` 把未消耗的缓冲核心剩余吸收数计入静态失血预算（`integrity - 1 + max(0, buffer 数量 - bufferUsed)`），并调用 `solveForState(state)` 将 `overclockFlipsFor(modules)` 传给求解器；首选与备选路径都使用模块感知求解。
  - 验收：`tests/hint.test.ts` 新增「counts Overclock Coil flips earned by charging capacitors」（`#S..d1aE#` 0 翻转：无模块无提示，超频线圈提示向右并逐步跟随 7 步清层）与「counts remaining Buffer Core absorbs as survivable static damage」（1 点完整度 + 缓冲核心提示向右并清层、叠加缓冲已消耗 / 剩余区分），`tests/solver.test.ts` 新增超频线圈求解与真实规则回放用例；单元测试 244 项、E2E 27 项；浏览器实测预置超频快照提示「向右移动」、充能后翻转 0→1、提示「原地翻转」、7 步清层；缓冲核心 1 完整度提示「向右移动」并 5 步清层，无模块同图提示「没有找到安全的下一步」，控制台零报错；`play.html` 267.6 KB（体积预算 3/3 通过：JS 98% / 91%）；无界面变化未刷新截图。

- [x] **D11** 续玩快照校验补强：每日目标层数、楼层记录与模块 / 求解器边界（2026-12-29 完成）
  - `normalizeRunState`：每日 `targetFloors` 固定为 `BALANCE.dailyFloors`（6）；试炼校验 `seed === trialById(trialId).seed` 且 `floorNumber === 1`；`floorLog.length` 必须等于 `phase === 'floorClear' ? floorNumber : floorNumber - 1` 且每条 `floor` 从 1 连续递增；`bufferUsed ≤ buffer 模块数量`；`exitOpen === false` 且至少 1 枚校验位全部收集时拒绝（真实规则在最后一枚校验位拾取后立即开出口）；移除 `player.flips` 与 `maxIntegrity` 的 99 硬上限（超频线圈 / 稳压器可叠加，改用安全非负整数边界）；`gate` / `static` / `capacitor` 必须携带 `parity`；校验位数量 ≤ `BALANCE.solver.maxShards`（16）、压力板不同 `linkId` ≤ `maxPlateLinks`（8）。
  - `BALANCE.solver` 新增 `maxShards / maxPlateLinks / maxStates`（16 / 8 / 4,000,000）；`core/solver.ts` 在 `1 << n` 位掩码与 `Int32Array(totalStates)` 分配前做上限检查，超限（含 31+ 校验位或超大 `flips` 导致状态爆炸）直接返回 `{ solved: false, minHpLoss: null, path: [] }`，不再抛错或位掩码回绕。
  - 验收：`tests/resume.test.ts` 新增「enforces daily target floors, trial seed/floor, floor log sequencing and exit invariants」「requires parity on parity tiles and caps shard / plate bitmasks」并修正 `floorLog` / 旧布尔缓冲夹具；`tests/solver.test.ts` 新增超大校验位与翻转数的优雅拒绝用例；单元测试 241 项、E2E 27 项；浏览器实测合法每日 / 高翻转（150）快照显示继续卡片并可进入，`targetFloors: 3` / 锁定出口但全校验位已收集 / `floorLog` 长度不符的快照被拒，控制台零报错、无横向溢出；`play.html` 266.9 KB（体积预算 3/3 通过：JS 98% / 91%）；无界面变化未刷新截图。

- [x] **C10** 交互细节修复：提示持续显示、语言同步与回放滑块快捷键（2026-12-29 完成）
  - `#btn-hint` 的下一步提示此前复用临时信息条的 2 秒定时器，点击后 2 秒即消失，与 A9「行动后隐藏」的设计不符。`App.showHint(key, tone, sticky)` 改为接收 `StringKey` 并把当前提示存入 `hintBanner`：棋盘 `#board-hint` 仍短暂闪现 2 秒（阻塞 / 出口警告行为不变），侧栏「本局记录」按钮下方新增 `#hint-note`（`hidden` 默认隐藏，警示态危险色左边框 / 信息态蓝色左边框）持续显示提示直到下一次行动；`hideHint()` 同时清除两者，`clearTimers()` 改走 `hideHint()`。`renderHint()` 在 `refreshGameView()` 开头调用，切换语言或经帮助页往返后信息条与侧栏提示按新语言即时刷新。
  - `ui/input.ts` 的 `isTypingTarget` 只把文本类输入（`INPUT` 中除 checkbox / radio / range / button / submit / reset / color / file 外、`TEXTAREA`、`SELECT`、`contenteditable`）视为输入目标，回放进度滑块 `#replay-scrub` 聚焦时 `Space` / `←` `→` / `Home` / `End` / `Esc` / `H` 仍按帮助页说明工作（此前全部被提前放行给浏览器）。
  - 验收：E2E 扩展「suggests a safe next move from the hint button」（等待棋盘信息条淡出后侧栏提示仍可见、切换语言同步、行动后隐藏、再点重新显示）与无解残局提示的 `#hint-note` 断言；每日通关回放用例追加滑块聚焦时 `Home` / `Space` / `End` / `Esc` 断言（E2E 27 项）；单元测试 238 项、`npm run check` 全绿；`play.html` 266.3 KB（gzip 72.2 KB，预算 3/3 通过：JS 163.9 / 50.6 KB、CSS 48.4 / 9.3 KB、单文件 266.3 / 72.2 KB）；浏览器实测 1280×800 中 / 英文与 390×844 触屏提示淡出后仍可见、高对比样式正常、回放滑块聚焦快捷键有效、无横向溢出、控制台零报错；未刷新 `docs/screenshots/`（瞬态 / 局部提示不在既有截图取景内）。

- [x] **A11** 相位镜（Phase Mirror）新图块（2026-12-28 完成）
  - `TileType` 新增 `inverter`，ASCII 地图 DSL 新增 `i`；落入相位镜（或在其上原地翻转）时，先按行动后的形态完成落点结算，随后形态再翻转一次并产生 `inverted` 事件——因此踏上镜面的一步形态与行动前相同、在镜面上的原地翻转被抵消，敌人阶段使用翻转后的最终形态；`previewMove` 新增 `willInvert`。求解器在落点 / 原地翻转后同步更新形态位（不增加状态维度）；生成器第 3–6 层各放 1 面、第 7 层起 2 面（距起点 / 出口 ≥ 2、彼此间隔 ≥ 3，优先开放格 `wallNeighbors ≤ 1`）。
  - 渲染：`render/theme.ts` 新增 `mirror` 色（`#f78be0`，高对比 `#ffb3e6`），`drawMirror` 绘制切角镜面 + 虚线镜轴 + 对向交换箭头；`preview.willInvert` 以镜面色描边下一步；`inverted` 事件触发扩散环、粒子与「反相 / Mirror」浮字，`audio/sfx.ts` 新增 `invert` 双音镜像音效。图例、帮助页（中英文）与 `game.next.ruleHtml` 新增相位镜说明，`styles.css` 新增 `--mirror` 与 `.glyph-mirror`（高对比同步）。
  - 验收：`tests/rules.test.ts` 新增 3 项（落点取消翻转与预览 `willInvert` / 镜面原地翻转抵消但仍耗次数 / 敌人阶段按镜后形态结算）、`tests/solver.test.ts` 新增相位镜替代翻转通过闸门并用真实规则回放清层的用例、`tests/resume.test.ts` 新增相位镜快照往返与物品不可压镜面的用例、`tests/trials.test.ts` 全字符解析补 `i`、生成器 / 平衡模拟 / 楼层预览测试更新相位镜数量与统计，单元测试 237 项；E2E 27 项全部通过；浏览器实测 1280×800 与 390×844 中英文图例 / 帮助无溢出、走上相位镜后「当前」保持 0 且步数 +1、下一步通过闸门 1 后变为 1、`反相` 浮字与紫色描边正常、控制台零报错；`npm run report` 新基线：可解率 100%、兜底 0、失血样本 8.9%、平均步数 15.0→29.2、平均翻转 0.0→1.4、平均失血 0.00→0.23；`play.html` 263.2 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。

- [x] **E7** 标题页首屏主行动与源码入口静态预览回退（2026-12-28 完成）
  - 标题页 hero 新增 `#btn-hero-daily`「开始今日回路」主 CTA（与 `#btn-daily` 共用 `startRun('daily')` 启动逻辑，文案由 `renderTitle` 同步为「再次挑战今日回路」），旁边实时镜像今日状态（`#hero-streak` 连续天数、`#hero-best` 今日最佳）；桌面 1280×800 首屏即可直接开局，≤600px 按钮全宽并单独显示状态行；规则 chip 收紧内边距后在 1280 宽度单行显示。
  - 源码入口 `index.html` 的 `file-redirect` 增强：除 `file:` 外，在 DOMContentLoaded 检测到源码 `/src/main.ts` 脚本但缺少 Vite 的 `/@vite/client`（即被静态服务器 / 非 Vite 预览直接打开）时跳到同目录的单文件离线版 `play.html`，不再显示裸 HTML；Vite 开发服务器与生产 `dist/index.html` 不受影响。
  - 验收：E2E 标题页用例新增 `#btn-hero-daily` / `#hero-streak` / `#hero-best` 断言并点击 hero CTA 进入每日回路（E2E 27 项）；单元测试 237 项；浏览器实测 dev（5173）保持不跳转、静态 HTTP 预览（4199）自动跳 `play.html` 且样式 / 画布 / hero CTA 正常，1280×800 与 390×844 无横向溢出、控制台零报错；`play.html` 264.8 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。

- [x] **E8** 第七张试炼「镜面回廊」（相位镜 + 交替闸门）（2026-12-28 完成）
  - `TRIALS` 新增 `mirror`（镜面回廊 / Mirror Gallery，9×9，紫晶 VIOLET 主题，固定种子 7107），9×9 地图含 4 面相位镜（`i`）与 4 扇交替闸门（`0 / 1 / 0 / 1`）排成 S 形回廊，2 枚校验位分别在 (5,1)/(5,7)，另有 1 个电容格（右上画廊 (6,1)，可选 +20 分）、1 个数据核（左下壁龛 (1,7)，可选 +25 分）与 1 块干扰区（西侧画廊 (1,4)，从 F 侧误入按形态受击）。
  - 最优解 16 步、0 原地翻转、0 失血、触发 4 次 `inverted`、得分 200：每面相位镜保持当前形态，使下一格落点恰好对准随后的闸门（否则必须以原地翻转补足）；右上画廊是 4 步保奇偶的诱饵（绕行仍以错误形态到达闸门 1 被挡），西侧画廊从 J 侧进入同样保奇偶。去掉全部 `i` 后静态求解不可解，验证相位镜为通关必需。
  - 标题页试炼网格改为桌面 4 列（4 + 3 两行）、≤1099px 3 列、≤600px 2 列，3 列 / 2 列布局下奇数末张卡片 `grid-column: 1 / -1` 通栏；`title.trials.note` 与 `index.html` 静态说明改为 7 张；`trial-master` 成就描述随 `TRIALS.length` 自动更新为 7 张。
  - 验收：`tests/trials.test.ts` 更新为 7 张并新增「features phase mirrors and alternating gates in the seventh trial」（4 面相位镜 / 4 扇闸门 / 无敌人 / 2 校验位 / 1 数据核 / 1 电容，去掉 `i` 后静态无解，`solveFloor(floor, 0)` 可解，真实规则规划 16 步 0 翻转 0 失血 4 次 `inverted` 通关 200 分），单元测试 238 项；E2E 试炼 / 偏好对比度用例更新为 7 张卡片并断言「镜面回廊」（E2E 27 项）；浏览器实测 1280×800（4 列）、900×800（3 列 + 末张通栏）、390×844（2 列 + 末张通栏）中英文无横向溢出，点击试炼 07 进入「试炼 07 · 镜面回廊」/「紫晶 · VIOLET」，踏上镜面后当前形态保持 0、16 步通关完整度 4/4 翻转 0、结算新纪录 16 步 / 0 翻转并写入存档、返回标题卡片已通关且显示最佳成绩，控制台零报错；`play.html` 265.4 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。

- [x] 单元测试 245 项、Playwright E2E 29 项、覆盖率门槛维持 90/85/90/90，`play.html` 约 270 KB（体积预算 3/3 通过：JS 176/60 KB、单文件 280/80 KB）

## v0.8.0 — 种子分享链接、提示安全与交互打磨（2026-12-27 发布）

- [x] **B7** 种子分享链接（2026-12-27 完成）
  - `ui/share.ts` 新增纯函数 `sharedSeedFromSearch(search)`（解析 `?seed=` 并规范为 7 位种子码，缺失 / 非法返回 `null`）与 `buildSeedLink(href, seedCode)`（写入 `seed` 查询参数、保留其他参数并清除 hash）。
  - 标题页自由回路卡片新增「复制种子链接 / Copy seed link」按钮 `#btn-seed-link`（`title.free.shareSeed / shareSeedTitle` 中英文）：输入框有合法种子时规范为 7 位码并复制链接；为空时用 `randomSeed()` 生成随机种子填入并复制；非法输入提示 `toast.badSeed`；复制结果提示 `toast.seedLinkCopied` / `toast.copyFailed`。启动时若 URL 带合法 `?seed=`（不区分大小写）自动填入 `#seed-input` 并提示 `toast.seedLoaded`。
  - `title.free.seedNote` 中英文与 `index.html` 静态文本更新说明支持 `?seed=` 链接；`seed-share-row` 行内布局在桌面与 390px 下换行正常。
  - 验收：`tests/share.test.ts` 新增解析 / 生成链接用例（单元测试 228 项）；E2E 新增「loads a shared seed from the URL and copies seed links」（24 项）；浏览器实测 `/?seed=3f` 填入 `000003F` 并提示、点击复制得到 `?seed=000003F`、空输入生成随机 7 位码并复制链接、英文 / 390×844 无溢出、控制台零报错；`play.html` 258.0 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。

- [x] **A10** 提示安全性修复：用真实规则预演首步（2026-12-27 完成）
  - `core/hint.ts` 的 `hintForState(state)` 先调用 `solveFloor` 取得静态首选首步，再用真实规则 `applyAction` 预演这一步（含敌人阶段、伤害与出口结算）：被阻挡或直接 `gameOver` 的步骤被跳过，直接 `floorClear` 则采纳；静态首选只要存活就保持原行为（即便移动中的敌人让后继局面对静态模型无解）。当静态首选致死或静态求解被敌人挡住时，按 `up / right / down / left / wait` 尝试其余动作，候选需预演后存活、后继局面在剩余完整度（`integrity - 1`）内仍可静态求解，且该路线开头两步经真实规则预演可存活（`FALLBACK_LOOKAHEAD = 2`）才被采纳——敌人挡在唯一通道且形态匹配时提示会建议击破，而 1 点完整度、0 次翻转的哨兵残局返回 `action: null`（界面显示「没有找到安全的下一步」）而不是致死一步。
  - 验收：`tests/hint.test.ts` 新增 3 项（敌人阶段致死的首步被拒绝且逐步跟随提示 6 步保持存活并停在残局、击破挡路敌人重新打开路线、踏入已解锁出口的最后一步），单元测试 231 项；E2E 新增「keeps the hint away from a lethal sentinel shot」（25 项）；浏览器实测预置残局快照续玩后提示为「没有找到安全的下一步」、按 `ArrowUp` 后步数 7 且完整度 1/4、正常每日 / 英文 / 390×844 提示正常、无溢出、控制台零报错；`play.html` 258.5 KB（体积预算 3/3 通过）；无界面 / 视觉变化，未刷新 `docs/screenshots/`。

- [x] **C9** 交互细节修复：toast 清除、标题种子保留与提示条换行（2026-12-27 完成）
  - `App.clearTimers()` 通过新增的 `hideToast()` 同时清除 toast 定时器、归零计时并移除 `.show` 类（此前只清定时器不移除 `.show`：切换音效后 2.2 秒内开始对局，或结算页复制战绩后立即返回标题 / 重玩，toast 会永久残留到下一次提示）。
  - 标题页打开帮助再关闭时 `closeHelp()` 改走 `showTitle({ preserveSeed: true })`，保留已输入的 `#seed-input`（与 C5 切换语言保留种子一致）；从游戏 / 结算 / 退出确认返回标题仍按原逻辑重置种子输入。
  - `.board-hint` 移除 `white-space: nowrap` / `overflow: hidden` / `text-overflow: ellipsis`，改为 `width: max-content` + `max-width: 92%` + 居中自动换行（`line-height: 1.45`、`overflow-wrap: break-word`），390px 下英文长提示（`hint.exitLocked` / `hint.shutter` 等）完整显示且不超出棋盘框。
  - 验收：E2E 新增桌面「keeps typed seeds across help and clears stale toasts on navigation」与移动端「wraps long English board hints instead of truncating at 390px」（共 27 项），每日通关用例补充结算复制后返回标题 toast 隐藏断言；浏览器实测 1280×800 桌面英文长提示单行 336px 位于棋盘框内、390×844 换行为两行（高 55.7px，`scrollWidth === clientWidth`）且不超出棋盘框，中英文控制台零报错、无横向溢出；`play.html` 258.7 KB（体积预算 3/3 通过）。瞬态提示条不在既有 `docs/screenshots/` 截图中，未刷新截图。

- [x] **D10** 续玩快照校验补强：每日种子绑定与联动闸门一致性（2026-12-27 完成）
  - `normalizeRunState` 对每日模式校验 `seed === seedForDay(dayKey)`：篡改种子或日期错配的每日快照会被拒绝，避免续玩时 `advanceFloor` 按快照种子生成后续楼层、而 `replayRun` 按 `dayKey` 经 `createRun`（取 `seedForDay`）重建产生分歧。
  - 棋盘校验收集已按下压力板的 `linkId` 与仍关闭（`open !== true`，含缺省）的联动闸门 `linkId`；同一编号同时存在两者时拒绝快照——合法游玩中踩下压力板会立即开启同编号全部闸门，而求解器把按下位视为开启、真实规则只在重新踩板时开启，损坏快照会让提示承诺不可通行路线。未按下的压力板搭配初始开启闸门（地图 `k / n`）仍合法；按下压力板且同编号闸门全部打开的快照正常接受。
  - 验收：`tests/resume.test.ts` 新增「rejects pressed plates whose linked shutters are still closed」并扩展每日元数据断言（错误种子 / 换日但不换种子拒绝，匹配 `seedForDay` 的每日快照接受），单元测试 232 项、E2E 27 项；浏览器实测合法每日 / 压力板快照显示「继续上局」并可进入，篡改每日种子或「按下压力板 + 同编号关闭闸门」快照不显示继续卡片、控制台零报错；`play.html` 258.8 KB（体积预算 3/3 通过）；无界面变化，未刷新截图。
- [x] 单元测试 232 项、Playwright E2E 27 项、覆盖率门槛维持 90/85/90/90，`play.html` 约 259 KB（体积预算 3/3 通过）

## v0.7.0 — 超频线圈、提示下一步与成就扩充（2026-12-26 发布）

- [x] **A8** 新模块「超频线圈」（2026-12-26 完成）
  - 新增第六种强化模块 `overclock`（超频线圈 / Overclock Coil，字形 `◉`）：每充能一个电容格，本扇区翻转次数 +1；规则层 `applyAction` 在电容充能分支调用 `overclockFlipsFor(modules)`，数值集中在 `BALANCE.modules.overclockFlipBonus = 1`，同类可叠加（2 枚每充能 +2 翻转），已充能的电容格重踩不再触发。
  - 帮助页模块列表与 `help.modules.overclock.*`（中英文）新增第 6 项；`MODULE_IDS` / `MODULES` 与层间三选一（6 选 3）自动包含新模块，旧存档 / 续玩与回放兼容（白名单基于 `MODULE_IDS`）。
  - 验收：`tests/modules.test.ts` 更新模块名册 / 叠加 / 展示格式断言，`tests/rules.test.ts` 新增充能增翻转与叠加 / 重踩不重复触发用例，`tests/replay.test.ts` 模块清单补全；单元测试 222 项；E2E 帮助页断言 6 个模块条目与超频线圈文案（22 项）；浏览器实测续玩「超频线圈」快照两次充能翻转 3 → 4 → 5、得分 0 → 20 → 40，模块三选一可选超频线圈并进入扇区 02，中英文 / 390×844 帮助页无溢出、控制台零报错；`play.html` 253.5 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。

- [x] **A9** 提示下一步（2026-12-26 完成）
  - 新增纯函数 `core/hint.ts` 的 `hintForState(state)`：仅 `playing` 阶段可用，以当前完整度可承受的静态失血（`integrity - 1`）调用 `solveFloor`，返回静态求解路径的第一步（`up / down / left / right / wait`）与 `solvable`；无法在安全预算内求解时返回空提示；求解器将敌人视为障碍，因此提示不会建议穿过敌人或致死路线。
  - 游戏侧栏「本局记录」卡片新增「提示下一步」按钮 `#btn-hint`（中英文文案与 `title` 提示）：点击后通过 `#board-hint` 信息条显示「提示：向上 / 向下 / 向左 / 向右移动 / 原地翻转」或「没有找到安全的下一步」；行动后自动隐藏旧提示；结算 / 清层面板 / 回放期间按钮禁用；`game.hint.*` / `hint.suggest.*` 文案中英文同步。
  - 体积预算显式上调：`scripts/size-budget.json` 的 JS 160/52 → 168/56 KB、单文件 260/74 → 272/78 KB（CSS 不变），当前 `play.html` 255.4 KB（94% / 89%）。
  - 验收：新增 `tests/hint.test.ts` 4 项（当前状态求解首步与推进后重算、闸门需先原地翻转、剩余翻转 / 完整度约束不推荐致死路线、敌人封路与非 playing 阶段无提示），单元测试 226 项；E2E 新增「suggests a safe next move from the hint button」（23 项）；桌面 / 英文 / 390×844 浏览器实测按钮与提示文案正确、行动后隐藏、无横向溢出、控制台零报错；刷新 `docs/screenshots/`；`play.html` 255.4 KB（体积预算 3/3 通过）。

- [x] **B6** 成就扩充：试炼大师与电容专家（2026-12-26 完成）
  - 成就总数 8 → 10：新增 `trial-master`「试炼大师 / Trial Master」（通关全部 6 张试炼，检查 `progress.trials` 覆盖 `TRIALS` 每张）与 `capacitor-6`「电容专家 / Capacitor Expert」（单局充能 6 个电容格，`state.capacitorsCharged >= BALANCE.achievements.capacitorCharges = 6`）；字形 `✪` / `↻`，中英文名称与描述，`BALANCE.achievements.capacitorCharges` 集中阈值；`applyRunResult` 先写入试炼记录再判定成就。
  - `index.html` 静态回退文案改为 `0 / 10 已解锁`；标题页 / 结算页动态计数与白名单（`isAchievementId`）自动适配，旧存档兼容（旧已解锁 id 保留）。
  - 验收：`tests/achievements.test.ts` 更新 10 项元数据断言并新增 `trial-master` / `capacitor-6` 阈值与 `applyRunResult` 联动用例（单元测试 227 项）；E2E 英文 / 中文断言改为 `0 / ${ACHIEVEMENTS.length}`（23 项）；浏览器实测标题页成就卡片 10 项（`试炼大师 / 通关全部 6 张试炼`、`电容专家 / 单局充能 6 个电容格`），预置解锁存档显示 `2 / 10 已解锁` 与 `is-unlocked`，中英文 / 390×844 无溢出、控制台零报错；`play.html` 256.0 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。
- [x] 单元测试 227 项、Playwright E2E 23 项、覆盖率门槛维持 90/85/90/90，`play.html` 约 256 KB（体积预算 3/3 通过）

## v0.5.0 — 中英双语、印刷海报风视觉、PWA 与内容扩充（2026-12-24 发布）

- [x] **B4** 操作记录与回放：结算页只读逐帧重放（步进 / 自动播放 / 滑块 / 键盘）
- [x] **D3** 楼层预览 CLI：`npm run floor` 输出 ASCII 地图、图例、统计与静态可解性
- [x] **C2** 色弱友好形状编码：0 偏圆 / 1 偏棱的闸门、干扰区、电容与故障体轮廓
- [x] **A4** 相位传送门：成对单向传送（入口同号即传送到配对出口）
- [x] **E1** 扇区主题变体：每 3 层切换深空 / 紫晶 / 翡翠 / 熔金主题与纹理
- [x] **D5** 构建体积预算：`npm run size` + CI `build` 检查守门
- [x] **B5** 成就系统：8 项本地成就与标题 / 结算展示
- [x] **A5** 压力板 / 联动闸门：踩下压力板永久开启同编号联动闸门
- [x] **E2** 试炼模式：5 张手作小地图与本地最佳步数 / 翻转记录
- [x] **E3** 可选环境音：独立 AudioContext 的低频 WebAudio pad
- [x] **A6** 手作教学层：每日 / 自由模式前 2 扇区固定教学图
- [x] **C3** 中英双语界面：自动语言检测、顶栏切换、全部界面 / 回放 / 分享 / 浮字双语
- [x] **E4 / E5** 视觉重做：9 级字号 token、冷纸 + 墨线 + 蓝橙双色印刷海报风、标题页实时演示棋盘
- [x] **C4** PWA / 离线可玩：manifest、0/1 应用图标与 Service Worker 预缓存
- [x] 单元测试 214 项、Playwright E2E 19 项、覆盖率门槛维持 90/85/90/90，`play.html` 约 248 KB（体积预算 3/3 通过）

## v0.6.0 — 第六张试炼、可访问性与键盘操作打磨、校验与测试补强（2026-12-25 发布）

- [x] **C5** 语言切换一致性修复（2026-12-24 完成）
  - 修复在帮助页 / 回放中切换语言后，返回游戏或结算页时动态文案仍是旧语言的问题：`closeHelp()` 刷新游戏视图（HUD / 清层 / 模块三选一 / 回放帧）或重新渲染结算页；`exitReplay()` 经 `showResult()` 重建结算页；新增 `refreshGameView()` 统一语言刷新并同步仍在显示的进场横幅。
  - 标题页切换语言不再清空已输入的自定义种子（重置移入 `showTitle()`）；`<meta name="description">` 随语言更新（`applyI18n` 新增 `data-i18n-content`）；画布出口 / 锁定标签改用 `fx.exit` / `fx.lock`；帮助页中文触屏说明补上「环境音」，模式小节标题改为「回路模式 / Run modes」。
  - 验收：字符串单测补充断言（单元测试 214 项）、新增 E2E「帮助页 / 回放中切换语言后返回界面与种子输入同步」（E2E 20 项）；桌面 1280×800 与 390×844 浏览器实测通过、控制台零报错；`play.html` 249.1 KB（体积预算 3/3 通过）。
- [x] **D7** 教学层同步到 CLI 与平衡报告（2026-12-24 完成）
  - 新增 `core/tutorial.ts` 的 `resolveFloor(seed, floorNumber)`（第 1–2 层固定教学图、第 3 层起 `generateFloor`），`rules.ts` 的 `buildFloorFor`、`core/floor-view.ts` 与 `core/simulate.ts` 共用同一解析；`npm run floor` 默认展示实际游玩楼层并在「来源」标注教学层编号与名称，新增 `raw` 选项 / CLI `--raw` 跳过教学层；`npm run report` 第 1–2 层改按固定教学图统计并在报告中注明（基线失血样本 8.3% → 7.8%、平均步数 15.0 → 29.9、平均翻转 0.0 → 1.3）。
  - 验收：`tests/tutorial.test.ts` / `tests/floor-view.test.ts` 新增用例、`tests/simulate.test.ts` 更新断言，单元测试 216 项；`npm run floor` / `npm run report` CLI 实测；E2E 20 项通过；`play.html` 249.1 KB（体积预算 3/3 通过）。
- [x] **E6** 第六张试炼「回声哨廊」：哨兵 / 分裂体主题（2026-12-24 完成）
  - 新增 9×9 手作试炼 `echo`（回声哨廊 / Echo Watch，熔金 COPPER 主题，固定种子 7106）：2 枚校验位、3 扇闸门、3 个哨兵（`s` 与 `t`）与 1 个分裂体 `q`。最短通关路线 12 步（0 翻转、0 失血、击破 2）：集齐校验位后穿过 `q` 与闸门 0，依次击破分裂体与哨兵 `t`，分裂体因右侧闸门阻挡只裂变出 1 个故障体；经闸门 1 绕行右侧走廊的备选路线会被哨兵视线惩罚，静态求解仍可在零失血下绕过所有敌人（16 步）。
  - 标题页试炼卡片网格桌面 3 列 × 2 行 / ≤600px 2 列 × 3 行，`title.trials.note` 与静态说明更新为 6 张；`tests/trials.test.ts` 更新为 6 张并新增第 6 张结构 / 裂变数量 / 零伤 2 击杀通关用例，E2E 更新为 6 张卡片并断言「回声哨廊」卡片；刷新 `docs/screenshots/`；`play.html` 249.4 KB（体积预算 3/3 通过）；单元测试 217 项、E2E 20 项。
- [x] **A7** 叠加缓冲核心修复（2026-12-24 完成）
  - `RunState.bufferUsed` 由布尔值改为本层已消耗的缓冲吸收次数 `number`；规则层 `absorbDamage` 在 `bufferUsed < 缓冲核心数量` 时吸收本次伤害并 `bufferUsed += 1`，因此叠加 N 枚缓冲核心每层可吸收 N 次伤害（原实现第二次选择缓冲核心不产生额外收益），超过后恢复正常受伤；进入新层时重置为 0。
  - `normalizeRunState` 兼容旧续玩快照：布尔 `true` → 1、`false` → 0，新快照校验为非负整数并原样保留；`e2e/helpers.ts` 规划器 `stateKey` 纳入完整计数。模块卡 / 帮助页（中英文）、README 与架构文档的描述更新为「叠加每次多吸收 1 次」。
  - 验收：`tests/rules.test.ts` 新增叠加缓冲用例（2 枚吸收前两次伤害、第三次正常受伤），`tests/resume.test.ts` 新增缓冲计数往返与旧布尔快照归一化用例；单元测试 219 项；浏览器实测续玩 2 枚缓冲核心：两次受击完整度保持 4/4（`bufferUsed` 1 → 2），第三次受击 3/4，HUD 显示「缓冲核心 ×2」，模块三选一与帮助页中英文描述更新、桌面与 390px 无溢出；`play.html` 249.7 KB（体积预算 3/3 通过）；E2E 20 项。
- [x] **C6** 设置弹窗关闭焦点恢复（2026-12-24 完成）
  - `App.openSettings()` 打开前记录当前焦点元素（默认回退 `#settings-btn`），移除打开前的 `blurActive()`，由原生 `<dialog>.showModal()` 把焦点移入对话框（首个开关 `#setting-sound`）；`close` 事件不再把焦点清到 `body`，改为恢复到触发元素（若已断开则回退 `#settings-btn`），点击「完成」与 `Esc` 关闭均生效。
  - 验收：E2E 设置用例新增两处 `toBeFocused()` 断言（点击「完成」与 `Esc` 后焦点回到 `#settings-btn`）；浏览器实测键盘 Enter 打开 → Esc 关闭、点「完成」关闭、游戏页打开 → Esc 关闭后焦点均回到 `#settings-btn`（英文与 390×844 同样成立），其后游戏页 `Space` 仍正常原地翻转（翻转 3 → 2）而不会重新打开设置；无横向溢出、控制台零报错；`play.html` 250.0 KB（体积预算 3/3 通过）；单元测试 219 项、E2E 20 项。
- [x] **C7** 对比度可访问性：系统高对比偏好、标题预览高对比与辅助文字（2026-12-25 完成）
  - `styles.css` 新增 `@media (prefers-contrast: more)`：无 `body.high-contrast` 类也自动套用高对比变量（纯黑底 / 白墨线 / 亮色语义）、去掉背景网格、把 `.dialog` 设为黑底，并为 `#board` 与 `#hero-board-canvas` 加上 `contrast(1.12) brightness(1.12) saturate(1.1)` 滤镜；`body.high-contrast #board` 选择器扩展为同时覆盖 `#hero-board-canvas`，使设置里的「高对比配色」在标题页演示棋盘同样生效。
  - 纸面辅助文字 `--ink-soft` 由 `#586058` 加深为 `#4b544b`（在 `--paper` 6.60:1 / `--paper-2` 6.03:1），`--ink-faint` 由 `#8a9288` 加深为 `#5a635a`（5.23:1 / 4.78:1），均达到 WCAG AA 4.5:1；设置面板「高对比配色」说明与帮助页同步注明「系统的高对比偏好始终生效」（中英文）。
  - 验收：E2E 新增「honours prefers-contrast preferences and keeps helper text readable」（`page.emulateMedia({ contrast: 'more' })` 下黑底、双棋盘滤镜、辅助文字对比度 ≥ 4.5:1），设置用例补充演示棋盘滤镜断言（E2E 21 项）；桌面 1280×800、英文、390×844（普通与 `contrast: more`）浏览器实测无横向溢出、控制台零报错；刷新 `docs/screenshots/`；`play.html` 250.8 KB（体积预算 3/3 通过）。
- [x] **D8** 续玩快照校验补强（2026-12-25 完成）
  - `core/resume.ts` 的 `normalizeRunState` 补强物品 / 敌人落点与数值边界：所有整数改用 `Number.isSafeInteger`；敌人 / 物品 id 必须为正安全整数且位置唯一；敌人不可与玩家重叠，也不可落在墙 / void / 闸门 / 关闭联动闸门上（故障体可经过出口格）；物品只可位于地面格，未收集物品不可与玩家重叠；玩家不可站在关闭联动闸门上；`exitOpen` 为真时校验位必须全部收集；`shardsTotal` / `motesTotal` / `capacitorsTotal` 必须与棋盘实际数量一致。
  - 验收：`tests/resume.test.ts` 新增「rejects invalid enemy and item placements, totals and out-of-range integers」覆盖上述拒绝与合法例外；单元测试 220 项；浏览器实测含玩家重叠敌人的损坏快照不显示「继续上局」，合法快照仍正常恢复（1280×800 与 390×844、无横向溢出、控制台零报错）；`play.html` 251.4 KB（体积预算 3/3 通过）；E2E 21 项。
- [x] **C8** 帮助 / 回放快捷键（2026-12-25 完成）
  - `ui/input.ts` 新增 `onHelp` / `onReplay` / `onJump`：`KeyH` 或 `Shift+/`（`?`）在任意界面（标题、游戏、回放、结算、帮助）切换帮助（输入框聚焦与 `dialog[open]` 时不触发）；结算页按 `KeyR` 进入只读回放；回放中 `Home` / `End` 跳到首帧 / 末帧（`onJump` 返回是否消费以决定是否阻止默认滚动）。
  - `App` 新增 `handleHelpShortcut` / `handleReplayShortcut` / `handleReplayJump`；帮助页「操作」与「回放」说明同步更新中英文（`help.controls.keysHtml` / `replayHtml`）与 `index.html` 静态回退文本。
  - 验收：E2E 新增「toggles help with ? / H and drives replay from the keyboard」（种子输入框键入 `hr?` 不触发快捷键；标题与游戏中 `?` / `H` 开关帮助且保持进度；打通双闸初试后结算页 `R` 进入回放、`End` / `Home` 跳到末帧 / 首帧、`Esc` 退出；E2E 22 项）；桌面 1280×800、英文与 390×844 浏览器实测帮助页无横向溢出、控制台零报错；刷新 `docs/screenshots/`；`play.html` 252.6 KB（体积预算 3/3 通过）；单元测试 220 项。
- [x] **D9** 求解器路径回放对照测试（2026-12-25 完成）
  - `tests/solver.test.ts` 新增「replays solver paths under real rules with matching cost and steps」：对 4 种子（1 / 42 / 123 / 20261225）× 5 个生成扇区（3 / 4 / 6 / 8 / 10）+ 2 张教学图 + 6 张试炼共 28 个样本，清空动态敌人后把 `solveFloor` 返回的路径交给真实 `applyAction` 逐步执行，断言到达 `floorClear`、`integrityLost === minHpLoss`、`steps === path.length`、`shardsCollected === shardsTotal` 与 `floorLog[0]` 一致；单元测试 221 项。
- [x] 单元测试 221 项、Playwright E2E 22 项、覆盖率门槛维持 90/85/90/90，`play.html` 约 253 KB（体积预算 3/3 通过）

## v0.4.0 — 每日日历、分裂体与设置面板（2026-12-21 发布）

- [x] **B2** 每日记录日历：标题页每日卡片可展开最近 14 天（7×2）记录日历
- [x] **A3** 分裂体：同号击破 +60，按上 / 右 / 下 / 左分裂为先 0 后 1 的故障体；第 7–9 层 1 个、第 10 层起 2 个
- [x] **C1** 设置面板：顶栏「设置」集中管理音效、减少动态效果与高对比配色，持久化并兼容旧存档
- [x] 单元测试 132 项、Playwright E2E 14 项、覆盖率门槛维持 90/85/90/90

## v0.3.1 — 单文件离线可玩修复（2026-12-20 发布）

- [x] `npm run build` 追加 `scripts/make-standalone.mjs`，把 JS / CSS / 图标内联为单文件 `play.html`（同时写入 `dist/index.html`、`dist/play.html` 与根目录 `play.html`）
- [x] 根目录 `index.html` 在 `file://` 下自动跳转到 `play.html`；Release zip 解压后双击 `index.html` / `play.html` 即可离线游玩
- [x] Playwright E2E 新增 `file://` 离线运行用例（共 12 项）；README 增加「直接游玩（免安装）」说明

## v0.3.0 — 玩法与每日体验扩充（2026-12-19 发布）

- [x] **A1** 层间强化模块三选一（`core/modules.ts`、模块面板、五种模块与叠加）
- [x] **A2** 哨兵「视线」敌人（`sentinel`、`hasLineOfSight`、炮台与红色预射线）
- [x] **B1** 每日评级与战绩分享增强（`core/rating.ts`、评级徽章、每层评价芯片、分享文本）
- [x] **B3** 进行中的一局可续玩（`core/resume.ts`、`parity01.run.v1`、标题页「继续上局」）
- [x] **D2** 平衡模拟报告（`core/simulate.ts`、`npm run report`）
- [x] 单元测试 119 项、Playwright E2E 11 项、覆盖率门槛维持 90/85/90/90

## v0.2.0 — 工程基线（2026-12-19）

- [x] Git Flow：`develop` 默认集成分支、`main` 稳定发布分支，`feature/* → develop`、`release/* → main`、`hotfix/* → main` 与回合并流程（[docs/GIT_FLOW.md](GIT_FLOW.md)）
- [x] 分支保护：`main` / `develop` 禁止直接推送；PR 必须通过 `lint`、`unit`、`build`、`e2e` 四个必需检查（严格同步基线）；开启 squash、merge commit、auto-merge 与合并后删分支
- [x] ESLint 10 扁平配置 + Prettier 3（`format:check` 与 `lint --max-warnings=0`）；TypeScript 固定 6.0.3 以兼容 typescript-eslint
- [x] Vitest v8 覆盖率门槛（语句/函数/行 ≥ 90%，分支 ≥ 85%）与存档/战绩测试（共 61 项单元测试）
- [x] Playwright 1.66 E2E 9 项（桌面 + 移动端，生产构建）；CI 拆分 `lint / unit / build / e2e` 并上传覆盖率、构建与 Playwright 报告
- [x] 发布自动化：`v*.*.*` 标签触发测试、构建、zip 打包与分类 Release Notes（`.github/workflows/release.yml` + `.github/release.yml`）
- [x] 仓库机器人：CodeQL、Dependabot（npm + Actions 分组周更）、CodeRabbit 配置、Labeler、CODEOWNERS
- [x] 社区文件：CONTRIBUTING、CODE_OF_CONDUCT、SECURITY、PR 模板、Bug / 功能 Issue 表单、`.nvmrc`
- [x] 修复真实键盘 `Esc` 打开退出确认框时被浏览器默认行为立即关闭的问题（由 E2E 发现）

## v0.1.0 — 可玩首发（2026-12-19）

- [x] 核心规则引擎：行动翻转、翻转次数资源、闸门 / 干扰区 / 电容格 / 校验位 / 出口 / 故障体
- [x] 确定性程序化生成器 + 0-1 BFS 求解器校验（3 次翻转、≤3 点完整度损失内可解）
- [x] 每日回路（本地日期种子、6 扇区、连续完成天数、当日最佳）与自由回路（无限层、自定义种子）
- [x] Canvas 2D 渲染：棋盘染色、下一次落点高亮、平滑移动、粒子、震屏、受击暗角、减少动态偏好
- [x] WebAudio 合成音效（无音频资源）
- [x] 键盘、触屏滑动 / 点按、屏幕方向键；响应式桌面与移动端布局
- [x] 帮助页、退出确认、清层面板、结算页、复制战绩
- [x] localStorage 存档与损坏数据归一化
- [x] 53 项 Vitest 测试（规则、求解器、生成器质量、每日、进度、RNG）
- [x] 文档（README、架构、路线图、开发日志、更新日志）与 CI / Pages 工作流
- [x] 创建 GitHub 仓库、首次推送、启用 GitHub Pages（2026-12-19：<https://github.com/sijie-Z/parity-01> · <https://sijie-z.github.io/parity-01/>）

## 下一项候选

### A. 玩法深度

- [x] **A1 层间模块三选一**（2026-12-19 完成；缓冲核心叠加于 2026-12-24 由 A7 修复）
  - 每层清除后、进入下一层前，从模块池按种子提供 3 选 1；`RunState.modules` 记录已选模块；`bufferUsed` 记录本层缓冲核心已消耗的吸收次数（0 为未触发）。
  - 初始池（数值集中在 `balance.ts` 的 `BALANCE.modules`）：`稳压器` 最大完整度 +1；`脉冲电容` 每层翻转次数 +1；`数据贪婪` 数据核 +10 分；`猎手协议` 击破故障体额外 +20 分；`缓冲核心` 每层首次受到的伤害 −1（最低 0）。同类可叠加。
  - 已实现：`core/modules.ts` 确定性三选一与效果函数；清层面板键盘 / 触屏可操作（`← →` + `Enter`、数字键、点选）；HUD / 结算 / 分享文本展示；规则、求解器与生成器仍按基础数值校验可解性；新增 `tests/modules.test.ts` 与规则测试。
- [x] **A2 新敌人：哨兵（Sentinel）**（2026-12-19 完成）
  - `EnemyKind` 增加 `sentinel`；`hasLineOfSight` 判定同行/同列且中间无墙、void、闸门；哨兵固定不动，玩家行动后形态与它相同且有视线时 −1 完整度（经缓冲核心结算，来源 `sentinel`）；以相同形态走入击破 +50 分，猎手协议对哨兵同样 +20。
  - 生成：第 4–6 层各 1 个、第 7 层起 2 个（确定性出现而非概率，便于每日同图与质量测试）；距起点 ≥ 4、与所有敌人间隔 ≥ 2，不占物品/特殊格；求解器仍把敌人视为静态障碍并保证可解。
  - 表现：方形炮台 + 十字刻度 + 镜环，可击破时发光，相邻可击破加准星框；若下一次行动后会被命中，向玩家画红色虚线预射线与闪烁警告环；图例、帮助页、README 已同步。
- [x] **A3 新敌人：分裂体（Splitter）**（2026-12-21 完成）
  - 固定不动的双叶核心；同号走入击破 +60 分（猎手协议同样 +20）。击破后按固定方向顺序（上、右、下、左）扫描相邻格，取前两个可落脚格（非墙 / void / 闸门 / 出口、没有其他敌人、不是玩家）依次生成形态 0、1 的故障体，id 从 `max(3000, 现有最大 id) + 1` 递增；可落脚的格子不足时按顺序尽量生成，一个都没有则直接湮灭。当回合新生成的故障体不参与敌人阶段，下一回合才正常行动。
  - 生成：第 7–9 层各 1 个、第 10 层起 2 个（id 从 3000 起），距起点 ≥ 4（备用 3）、与所有敌人间隔 ≥ 2；第 1–6 层（每日回路）完全不受影响；求解器仍把初始敌人视为静态障碍并保证可解。
  - 表现：新增双叶圆形身体（随呼吸胀缩的细胞核）与 `enemiesSpawned` 事件（「分裂 / 湮灭」飘字、扩散环、粒子、`split` 音效）；图例、帮助页、README、平衡模拟报告（新增分裂体列）同步。
  - 验收：`tests/rules.test.ts` 新增 6 项分裂体规则测试，`tests/generator.test.ts` 新增深层（7–10 层）分裂体数量与可解性用例，续玩校验接受 `splitter`，单元测试共 131 项。
- [x] **A4 新图块：相位传送门（成对）**（2026-12-22 完成）
  - 成对单向传送门：`portal` 图块带 `role: 'entry' | 'exit'` 与 `pairId`（从 1 起），入口带开启形态 `parity`。落入（移动或原地翻转）后的新形态与入口同号时立刻传送到同对出口格，形态不变、不额外耗步，产生 `teleport` 事件；错号则停在入口格上（等同普通地板），原地翻转凑成同号也可开启；出口格可安全站立、不再反向传送；出口被敌人占据（如故障体走入）时传送取消。传送后继续按最终所在格结算拾取与出口。分裂体子体不会生在传送门格，传送门不阻挡哨兵视线。
  - 生成：第 2–5 层 1 对、第 6 层起 2 对（第 1 层保持无传送门，保留首层体验与既有手动 E2E 步骤）；入口 / 出口距起点与出口格 ≥ 2、与其他传送门间隔 ≥ 2，入口与出口优先相距 ≥ 4（退而求其次 3 / 2），入口形态随机；放不下则整层重试。求解器把踏入开启入口的落点改写为配对出口（原地翻转同样处理），不新增状态维度。
  - 表现：入口沿用 0 圆 / 1 棱形状编码，中心显示形态号与旋转涡弧；出口为紫色虚线环 + 四向向外箭头与中心点，下缘圆点表示配对编号。`previewMove` 暴露 `teleports` / `teleportTo`，下一步会传送时入口与出口同时紫色描边并用虚线相连；`teleport` 事件触发紫色扩散环、粒子、「传送」飘字与 `teleport` 音效。侧栏 / 帮助页图例、ASCII 楼层预览（`2→3`、`4→5` 与「传送门 N 对」统计）、平衡报告（新增传送门列）、README 与续玩校验同步。
  - 验收：单元测试共 **160 项**（新增 12 项：规则 7、求解器 4、续玩 1；生成器 / 预览 / 模拟测试补充传送门断言）；30 种子 × 6 层零兜底全部可解（平衡基线：可解率 100%、失血样本 6.7%、平均步数 14.9→28.0、平均翻转 0.2→1.4）；E2E 14 项通过；桌面 1280×800 与 390×844 浏览器实测传送提示、传送动画与图例，无横向溢出、控制台零报错。
- [x] **A5 新图块：一次性压力板 / 联动闸门**（2026-12-22 完成）
  - 新增 `plate` 压力板与 `shutter` 联动闸门（`Tile.linkId`、`pressed` / `open`）：落入压力板（移动或原地翻转）即永久按下，同编号全部联动闸门永久升起；关闭时挡住玩家与故障体并阻挡哨兵视线，升起后可通行、可透视。第 3–5 层 1 组（1 板 + 2 闸门），第 6 层起 2 组，第 1–2 层不变。
  - 求解器状态加入联动位掩码并支持原地翻转触发；生成器保证每组配齐并保持 30 种子 × 6 层零兜底全部可解；渲染为圆角压力垫（按下点亮）+ 卷帘闸门（开启收叶），下一步将触发时以联动色虚线连接待开启闸门；新增 `platePressed` 事件与 `plate` 音效；图例 / 帮助页 / README / `npm run floor`（`L/M/K/N/k/n` 与统计）/ `npm run report`（压力板列）同步。单元测试共 189 项。
- [x] **A6 手作教学层**（2026-12-23 完成）
  - 每日与自由模式前 2 个扇区改为固定 9×9 教学图（`src/core/tutorial.ts`）：第 1 扇区「闸门与干扰区」（闸门、干扰区与校验位，无敌人），第 2 扇区「翻转与故障体」（闸门、干扰区与 1 只故障体，最优路径需原地翻转）；第 3 扇区起沿用原种子生成器（`generateFloor(seed, n)` 不变，30 种子 × 6 层生成器质量测试照常通过）。
  - 抽出共用地图 DSL 解析器 `src/core/floor-map.ts`（`buildFloorFromMap`），试炼与教学层共用；`createRun` / `advanceFloor` 经 `buildFloorFor` 取层，试炼不受影响；进场横幅显示 `TUTORIAL 01 · 闸门与干扰区` / `TUTORIAL 02 · 翻转与故障体`；帮助页 / README / 架构文档同步。
  - 验收：`tests/tutorial.test.ts` 6 项（结构、确定性新对象、教学元素、零失血可解且第 2 层需要翻转、真实规则规划无伤通关、每日 / 自由第 3 层起按种子生成）；单元测试共 211 项、E2E 15 项（每日 6 层校验位 `15/15`）；桌面 1280×800 与 390×844 浏览器实测横幅、帮助页文案、无横向溢出、控制台零报错；`play.html` 202.9 KB（预算 92%）。
- [x] **A7 叠加缓冲核心修复**（2026-12-24 完成）
  - `RunState.bufferUsed` 由布尔值改为本层已消耗的缓冲吸收次数 `number`；`absorbDamage` 在 `bufferUsed < 缓冲核心数量` 时吸收本次伤害并 `bufferUsed += 1`，叠加 N 枚缓冲核心每层可吸收 N 次伤害（原实现第二次选择缓冲核心不产生额外收益），超出后恢复正常受伤；进入新层重置为 0。
  - `normalizeRunState` 兼容旧续玩快照（布尔 `true` → 1 / `false` → 0，新快照校验非负整数并保留）；`e2e/helpers.ts` 状态键纳入完整计数；模块卡 / 帮助页 / README / 架构文档描述更新为「叠加每次多吸收 1 次」。
  - 验收：`tests/rules.test.ts` 新增叠加缓冲用例（2 枚吸收前两次伤害、第三次正常受伤），`tests/resume.test.ts` 新增计数往返与旧布尔快照归一化用例；单元测试 219 项；浏览器实测续玩 2 枚缓冲核心两次受击完整度保持 4/4（`bufferUsed` 1 → 2）、第三次 3/4、HUD 显示「缓冲核心 ×2」、模块三选一与帮助页中英文描述更新且桌面 / 390px 无溢出；`play.html` 249.7 KB（体积预算 3/3 通过）；E2E 20 项。
- [x] **A8 新模块：超频线圈**（2026-12-26 完成）
  - 新增第六种强化模块 `overclock`（超频线圈 / Overclock Coil，字形 `◉`）：每充能一个电容格，本扇区翻转次数 +1；`BALANCE.modules.overclockFlipBonus = 1`，`overclockFlipsFor(modules)` 计算叠加加成，规则层电容充能分支调用；已充能电容重踩不重复触发。
  - 帮助页模块列表与 `help.modules.overclock.*` 中英文文案新增第 6 项；`MODULE_IDS` / `MODULES` 与层间三选一（6 选 3）自动包含，旧存档 / 续玩 / 回放兼容。
  - 验收：单元测试 222 项（模块名册 / 叠加 / 展示断言 + 规则充能增翻转用例）；E2E 帮助页断言 6 个模块条目与超频线圈文案（22 项）；浏览器实测续玩快照两次充能翻转 3 → 4 → 5、得分 0 → 20 → 40，模块三选一可选超频线圈并进入扇区 02，中英文 / 390×844 无溢出、控制台零报错；`play.html` 253.5 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。

- [x] **A9 提示下一步**（2026-12-26 完成）
  - 新增 `core/hint.ts` 的 `hintForState(state)`：以 `integrity - 1` 为静态失血预算调用 `solveFloor`，返回求解路径首步或空提示；侧栏「本局记录」新增 `#btn-hint`「提示下一步」按钮，经 `#board-hint` 信息条显示方向 / 原地翻转 / 无安全路线，行动后隐藏，清层 / 回放期间禁用。
  - 验收：`tests/hint.test.ts` 4 项，单元测试 226 项；E2E 新增提示按钮用例（23 项）；体积预算上调至 JS 168/56 KB、单文件 272/78 KB；浏览器实测中英文 / 390×844 正常、无溢出、控制台零报错；`play.html` 255.4 KB（预算 3/3 通过）；刷新 `docs/screenshots/`。

- [x] **A10 提示安全性修复**（2026-12-27 完成）
  - `hintForState(state)` 用真实规则 `applyAction` 预演静态首选首步（含敌人阶段），拒绝会立即致死 / 被阻挡的走法；首选致死或静态求解被敌人挡住时按 `up / right / down / left / wait` 尝试其它动作（后继在剩余完整度内可静态求解且路线开头两步经真实规则预演可存活，`FALLBACK_LOOKAHEAD = 2`），因此可提示击破挡路敌人；无解残局返回空提示。
  - 验收：`tests/hint.test.ts` 新增 3 项（单元测试 231 项）；E2E 新增哨兵残局提示用例（25 项）；浏览器实测残局提示「没有找到安全的下一步」且安全走法保持存活，正常每日 / 英文 / 390×844 回归通过；`play.html` 258.5 KB（体积预算 3/3 通过）。

### B. 每日与元进程

- [x] **B1 每日评级与战绩分享增强**（2026-12-19 完成）
  - 新增 `core/rating.ts`：`dailyRating` 按完整度（满 2 / ≥半 1 / 否则 0）、数据核（≥60% +1）、步数（≤ `20×层数 + 3×可用校验位` +1）给出 4 分制 S/A/B/C；`floorRating` 按每层受损（0 伤 +2 / 1 伤 +1）与 ≥50% 数据核（+1）给出每层 S/A/B/C；`formatGradeDetail` 输出拆解文本。
  - `FloorState` 新增 `integrityLost`、`RunState` 新增 `floorLog: FloorRecord[]`，清层时记录每层步数、受损、数据核与校验位；缓冲吸收不计受损。
  - 结算页新增评级徽章（S 黄绿 / A 青 / B 琥珀 / C 灰蓝）、得分拆解与每层评价芯片；分享文本加入 `评级 X` 与 `每层评价 …` 行；自由模式与未通关不显示评级。
  - 顺带：`copyText` 为异步剪贴板写入加 800ms 超时回退 `execCommand`，修复并行 E2E 下按钮可能卡住的问题；文案「击破故障体」统一为「击破敌人」。
- [x] **B2 每日记录日历**（2026-12-20 完成）
  - 标题页每日卡片展开最近 14 天的小方格日历（7×2，完成显示当日最佳分数 / 未完成 `—` / 今天描边并显示「待挑战」），读取 `progress.dailyBest`；摘要行显示「完成 N 天」。
  - 已实现：`core/daily.ts` 的 `dailyCalendar(dailyBest, today, days = 14)`、`dayKeyFromNumber`、`shiftDayKey`（跨月 / 跨年、窗口 1–60 天钳制、非法分数忽略）；原生 `<details id="daily-calendar">` + 语义化 `<ol>`，每格带 `data-day` / `data-completed` / `aria-current="date"` 与完整 `aria-label`；`tests/daily.test.ts` 4 项、桌面 E2E 1 项，移动端展开后无横向溢出。
- [x] **B3 进行中的一局可续玩**（2026-12-19 完成）
  - `src/save/storage.ts` 新增 `loadRun` / `persistRun` / `clearRun`（键 `parity01.run.v1`）；`App.persistActiveRun()` 在开始、每次有效行动与 `advanceFloor` 后同步保存 `playing | floorClear` 快照，`gameOver / won`、进入结算、确认退出时清除；不破坏每日最佳与连胜写入流程。
  - 新增 `src/core/resume.ts`：`normalizeRunState` 对 JSON 快照做逐字段校验（版本 / 模式 / 日期 / 计数 / 模块 / `floorLog` / 棋盘与图块 / 玩家 / 敌人 / 物品 / 出口 / 阶段），损坏数据安全返回 `null`；`isResumable` 规定自由模式始终可续、每日仅当天可续、已结束不可续。
  - 标题页新增「继续上局」卡片（模式 · 扇区 · 得分；清层快照标注「扇区已清除」），点击恢复完整状态；清层后刷新会回到清层 / 模块选择面板；隔天的每日快照会被丢弃并清理。
  - 验收：刷新不丢进度；退出确认清除快照；`tests/resume.test.ts` 与 `tests/storage.test.ts` 覆盖校验与读写；Playwright 新增 2 项续玩 E2E（行动中刷新恢复、清层后刷新恢复并选模块进入下一层）。
- [x] **B4 操作记录与回放（确定性的展示）**（2026-12-21 完成）
  - `RunState` 新增 `actions: Action[]`（整局被接受的操作顺序，被阻挡的尝试不入日志）与 `modulePicks: (ModuleId | null)[]`（索引 0 对应第 1 层清除后实际装配的模块；未选择或非法选项记 `null`，终层胜利不追加）。`applyAction` 在行动通过校验后追加，因此清层与致命一击的那一手也会记录；`advanceFloor` 记录有效选择；输入状态保持不可变。`normalizeRunState` 校验两个新字段，旧版本快照缺少时补为空数组。
  - 新增纯函数 `src/core/replay.ts`：`replayRun(run)` 从 `mode / seed / dayKey` 调 `createRun`，按 `actions` 依次 `applyAction`，遇到 `floorClear` 按 `modulePicks[floorNumber - 1]` 调 `advanceFloor`（结束所有动作后继续推进终层直到 `won`），返回帧序列 `{ kind: 'start' | 'action' | 'advance', action, module, state, events }`；跳过已失效动作、忽略结束后多余动作；`formatReplayFrame(frame)` 输出中文步骤文案（起点 / 移动 / 原地翻转 / 进入扇区并装配模块 / 清层 / 信号中断 / 回路稳定）。
  - 结算页新增「重放本局」按钮（`#btn-watch-replay`）进入只读回放视图：复用棋盘、HUD 与渲染器，模式胶囊显示「回放 · 每日回路 / 自由回路」；棋盘下方 `#replay-bar` 提供步数计数（第 X / N 步）、当前步骤说明、进度滑块 `#replay-scrub`、上一步 / 播放-暂停（末帧变为「重播」）/ 下一步 / 退出回放。键盘 `← →` 上一步 / 下一步、`Space` 播放 / 暂停、`Enter` 或点按棋盘下一步、`Esc` / 顶部品牌退出回放；自动播放每 420ms 一步并触发对应粒子与音效；回放期间隐藏触屏方向键与退出本局按钮，不改动 `this.state`，不写 `parity01.run.v1` 或存档；打开帮助 / 设置自动暂停。桌面回放时 `body.replay-active` 略微缩小棋盘，1280×800 下控制条完整可见。
  - 验收：新增 `tests/replay.test.ts`（9 项）与 `tests/resume.test.ts` 回放日志 / 旧快照兼容用例，单元测试共 **142 项**；Playwright 桌面 E2E 在每日 6 层通关与自由模式失败结算中验证回放（步进、键盘、自动播放与暂停、拖动到末帧后分数 / 步数 / 模块与终局一致、只读不改存档），共 14 项。
- [x] **B5 成就系统**（2026-12-22 完成）
  - 新增 `core/achievements.ts`：8 项本地成就（初次稳定、一尘不染、零翻转、故障克星、七日不断、深潜者、S 级回路、钢铁回路）与纯函数 `earnedAchievements(progress, state)`；阈值集中在 `BALANCE.achievements`（累计击破 20、连续 7 天、自由第 7 扇区）。零翻转清层按 `floorLog[].steps` 切分 `actions` 统计；`applyRunResult` 累计 `totalKills` / `bestFreeFloor` 并去重追加新成就。
  - 存档 `Progress` 新增 `bestFreeFloor` / `totalKills` / `achievements`，`normalizeSave` 白名单过滤去重并兼容旧存档；标题页新增可折叠成就卡片（`#achievements`，显示 N/8 已解锁与 8 项徽章），结算页在评级下方展示本局新解锁徽章（`#result-achievements`）。`tests/achievements.test.ts` 8 项，单元测试共 176 项。

- [x] **B6 成就扩充：试炼大师与电容专家**（2026-12-26 完成）
  - 新增 `trial-master`（通关全部 6 张试炼）与 `capacitor-6`（单局充能 6 个电容格）两项成就，成就总数 10；阈值 `BALANCE.achievements.capacitorCharges = 6`；标题 / 结算动态计数与旧存档兼容。
  - 验收：`tests/achievements.test.ts` 更新至 10 项并新增两项条件与 `applyRunResult` 联动用例（单元测试 227 项）；E2E 断言改为动态 `ACHIEVEMENTS.length`（23 项）；浏览器实测中英文 / 390×844 成就卡片 10 项、预置解锁显示 `2 / 10 已解锁`；`play.html` 256.0 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。

- [x] **B7 种子分享链接**（2026-12-27 完成）
  - `ui/share.ts` 的 `sharedSeedFromSearch` / `buildSeedLink` 解析与生成 `?seed=CODE` 链接；标题页 `#btn-seed-link` 复制种子链接（空输入生成随机种子，非法输入提示），启动时读取 URL 的 `seed` 参数自动填入并提示。
  - 验收：`tests/share.test.ts` 新增解析 / 构建用例（单元测试 228 项）；E2E 新增 URL 种子加载与复制链接用例（24 项）；浏览器实测中英文 / 390×844 无溢出、控制台零报错；`play.html` 258.0 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。

### C. 体验与可访问性

- [x] **C10 交互细节修复：提示持续显示、语言同步与回放滑块快捷键**（2026-12-29 完成）
  - 提示按钮改为侧栏 `#hint-note` 持续显示直到下次行动（棋盘 `#board-hint` 仍闪现 2 秒），切换语言 / 帮助页往返同步刷新；`isTypingTarget` 不再把 `input[type=range]` / 复选框当成输入框，回放滑块聚焦时 `Space` / `←` `→` / `Home` / `End` / `Esc` / `H` 正常。E2E 27 项扩充断言、单元测试 238 项；`play.html` 266.3 KB（预算 3/3 通过）。
- [x] **C11 英文单复数与帮助页 CTA 文案同步**（2026-12-30 完成）
  - `content/strings.ts` 新增 `plural(lang, count, oneKey, manyKey)`（`count === 1` 取单数键，其余取复数键；中文单位不变）与单位键 `unit.day / unit.step / unit.flip / unit.sector`（及 `unit.*One` 单数变体）；英文模板改用占位符：`title.calendar.days`（`{count} {dayUnit} completed`）、`result.sub.dailyWin`（`streak {streak} {dayUnit}`）、`title.trials.best`（`Best {steps} {stepsUnit} · {flips} {flipsUnit}`）、`result.sub.trialWinBest / trialWin / trialLoss`、`result.sub.dailyLoss`（`{cleared} {sectorUnit} cleared`）与 `share.trialStatus`，数量为 1 时输出单数、0 与其他数量保持复数，中文模板不变。
  - `ui/app.ts` 的 `renderTitle()` 按 `plural` 更新 `#hero-streak-unit` / `#daily-streak-unit`；日历摘要、试炼最佳成绩、结算副标题与 `ui/share.ts` 的 `buildShareText` 传入对应单位；帮助页 `#help-start-btn` 文案改为 `#help-start-label`，新增 `App.renderHelpCta()`（在 `applyLanguage()` 与 `renderTitle()` 调用），今日已通关时与标题页入口一致显示 `title.daily.again`（再次挑战今日回路 / Replay today's run）。
  - 验收：`tests/strings.test.ts` 新增「uses singular English units for a count of one」、`tests/share.test.ts` 补单数翻转用例（单元测试 245 项）；E2E 新增「uses singular English counts and mirrors the daily CTA inside help」并强化英文试炼结算 / 复制战绩单数断言（E2E 28 项）；浏览器实测 1280×800 中英文与 390×844 英文的单数单位、帮助页 CTA 与语言切换同步、无横向溢出、控制台零报错；`play.html` 269.0 KB（体积预算 3/3 通过：JS 166.5 KB 99%）；未刷新截图。
- [ ] **C1 设置面板**（2026-12-21 完成）
  - 顶栏「设置」打开原生 `<dialog>` 面板：音效、减少动态效果、高对比配色三项开关；即时生效并持久化到 `settings`（`sound` / `reducedMotion` / `highContrast`），`normalizeSave` 为旧存档补默认值并拒绝非布尔值；顶栏「音效 开 / 关」按钮与设置面板双向同步。
  - `AmbientBackground` 与 `Renderer` 支持运行时强制减少动态效果（与系统 `prefers-reduced-motion` 取或），开启后停止背景漂移、震屏与界面过渡；高对比通过 `body.high-contrast` 覆盖主题变量并增强棋盘对比度。
  - 验收：单元测试 132 项、E2E 14 项（新增设置面板持久化用例），桌面与 390px 宽移动端面板无溢出。
- [x] **C2 色弱友好图案编码**（2026-12-22 完成）
  - 闸门、干扰区、电容格、故障体在 0/1 数字与颜色之外增加轮廓 / 纹理差异：形态 0 偏圆（圆形闸门舱门 + 左右闩线、`/` 斜纹 + 圆角框、圆形电池、圆环体），形态 1 偏棱（切角方棱门 + 上下闩线、`\` 斜纹 + 切角框、菱形电池、旋转 8 角尖刺星）；已充能电容空壳保留圆 / 菱轮廓并以斜线标记。
  - 侧栏图例与帮助页图例并排展示 0 / 1 两种形状（`.glyph-pair` + CSS 形状样本），并新增「形状编码」说明；帮助页逐条解释四种元素的形状差异。干扰区条纹对比度提高，低饱和或色觉差异下也能辨认。
- [x] **C3 英文界面（i18n）**（2026-12-24 完成全部 3 步）
  - **第 1 步（已完成）**：新增 `src/content/strings.ts`（zh / en 字典、`t()` 插值、`resolveLanguage` / `htmlLang` / `nextLanguage` / `localized` / `isLanguagePreference`）与 `src/ui/i18n.ts`（`data-i18n` / `data-i18n-html` / `data-i18n-aria` / `data-i18n-placeholder` / `data-i18n-title`）；`Settings.language: 'auto' | 'zh' | 'en'`（默认 `auto`，按 `navigator.languages` 自动判断，旧存档兼容）；顶栏新增 `#lang-btn` 切换并持久化 `zh` / `en`，同步 `<html lang>`、`document.title`、静态 DOM 与标题页动态内容；`trials` / `achievements` 增加英文名称 / 简介字段，`formatMonthDay` / `formatDayLabel` 支持英文月份。已双语范围：顶栏、标题页（含日历、试炼、成就、继续上局）、帮助页、设置 / 退出确认弹窗、音效提示；移动端英文顶栏自动换行避免溢出。`tests/strings.test.ts` 2 项，单元测试共 213 项、E2E 16 项（新增 `locale: 'en-US'` 语言切换与持久化用例）；体积预算显式上调至 JS 160/52 KB、单文件 260/74 KB。
  - **第 2 步（已完成）**：游戏界面本地化——`#screen-game` 静态标记全部接入 `data-i18n*`（HUD 标签、退出按钮、模块面板、触屏方向键 aria、NEXT 卡片、本局记录、侧栏 11 条图例与形状编码、键盘提示）；`App` 的游戏内动态文案走 `t()`（模式 / 扇区 / 主题 / 完整度 aria / 翻转 / 模块列表 / 棋盘 aria-label、清层面板与模块三选一、阻挡与出口提示、种子 / 续玩 toast、教学与试炼横幅），切换语言时在游戏中即时刷新 HUD、清层与模块面板；`ModuleDef` 新增 `nameEn` / `descriptionEn` 与 `formatModuleList(modules, lang)`、`TutorialDef` 新增 `titleEn` / `briefEn`、`SectorTheme` 新增 `nameEn`。`play.html` 242.9 KB（预算 3/3 通过，JS 90% / 单文件 93%）；单元测试 213 项、E2E 16 项。
  - **第 3 步（已完成）**：结算页静态与动态文案（`data-i18n*` + `showResult` 全量 `t()`，含评级标题 / 层芯片 / 新成就 / 试炼统计 / 统计表 / 种子与模块行 / 按钮），`toggleLanguage` 在结算页重新渲染、回放中刷新控制条；回放控制条静态标签与 `updateReplayControls`（步数、步骤、播放 / 暂停 / 重播与 aria）；`formatReplayFrame(frame, lang)`、`formatGradeDetail(rating, lang)`、`buildShareText(state, lang)` 与 `formatModuleList(modules, lang)` 英文化；`Renderer.setLanguage(lang)` 本地化八种浮字（`fx.*`），标题页预览步进时也会触发粒子 / 浮字；复制战绩按钮与 toast 双语。新增约 120 个文案键、英文单测断言与「英文试炼结算 / 复制 / 回放」E2E（单元测试 214 项、E2E 18 项）；`play.html` 248.0 KB（体积预算 3/3 通过，JS 95% / 单文件 95%）。
- [x] **C4 PWA / 离线可玩**（2026-12-24 完成）
  - `public/` 新增 `manifest.webmanifest`（名称 / 简介 / `start_url: './'` / `scope: './'` / `display: 'standalone'` / `theme_color: '#eaece4'` / SVG + 192 + 512 + maskable 512 + apple-touch-icon 图标）与新 0/1 印刷标 `favicon.svg`（Playwright 渲染生成 192 / 512 / maskable 512 / 180 PNG）；`index.html` 引用 manifest 与 apple-touch-icon；`package.json` 的 `build` 追加 `node scripts/make-sw.mjs`，扫描 `dist/`（排除 `sw.js`、`play.html` 与单文件模式下不再引用的 `assets/`）生成带内容哈希缓存名 `parity01-<hash>` 的 `dist/sw.js`（8 项预缓存：`./`、`index.html`、manifest、图标；install `addAll + skipWaiting`，activate 清旧缓存 + `clients.claim`，导航 network-first 回退缓存 `index.html`，静态资源 cache-first）；`src/main.ts` 仅在生产 http(s) 下注册 `./sw.js`，开发与 `file://` 单文件不注册。
  - 新增 E2E「serves a web app manifest and keeps playing offline through the service worker」（校验 manifest 字段与图标、SW 接管与缓存内容、断网刷新后仍可开局移动；E2E 共 19 项）；`play.html` 248.4 KB（预算 3/3 通过），单元测试 214 项通过。
- [x] **C6 设置弹窗关闭焦点恢复**（2026-12-24 完成）
  - `App.openSettings()` 记录打开前的焦点元素（默认 `#settings-btn`）并移除打开前的 `blurActive()`；对话框 `close` 事件改为把焦点恢复到触发元素（断开时回退 `#settings-btn`），不再清空到 `body`。
  - 验收：E2E 设置用例新增点击「完成」与 `Esc` 后 `#settings-btn` 获得焦点的断言；桌面 / 英文 / 390×844 浏览器实测焦点恢复、游戏页 `Space` 仍正常翻转且不会重开弹窗；无横向溢出、控制台零报错；`play.html` 250.0 KB（体积预算 3/3 通过）；单元测试 219 项、E2E 20 项。
- [x] **C7 对比度可访问性：系统高对比偏好、标题预览高对比与辅助文字**（2026-12-25 完成）
  - `styles.css` 新增 `@media (prefers-contrast: more)` 高对比变量 / 去网格 / 黑底对话框 / 双棋盘滤镜；`body.high-contrast` 滤镜选择器同步覆盖 `#hero-board-canvas`；`--ink-soft` → `#4b544b`、`--ink-faint` → `#5a635a`（`--paper` / `--paper-2` 上均 ≥ 4.5:1）；设置面板说明中英文注明系统偏好始终生效。
  - 验收：E2E 新增 prefers-contrast 与辅助文字对比度用例（共 21 项），设置用例补充演示棋盘滤镜断言；桌面 / 英文 / 390×844（普通与 `contrast: more`）浏览器实测无横向溢出、控制台零报错；刷新 `docs/screenshots/`；`play.html` 250.8 KB（体积预算 3/3 通过）；单元测试 219 项。
- [x] **D8 续玩快照校验补强**（2026-12-25 完成）
  - `normalizeRunState` 全部整数改为安全整数边界；敌人 / 物品 id 必须为正安全整数且位置唯一；敌人不可压玩家或落在墙 / void / 闸门 / 关闭联动闸门；物品必须在地面格且未收集时不压玩家；玩家不可站在关闭联动闸门上；`exitOpen` 为真时校验位须全部收集；楼层 `shardsTotal` / `motesTotal` / `capacitorsTotal` 与棋盘实际数量一致。
  - 验收：`tests/resume.test.ts` 新增放置 / 总数 / 边界用例，单元测试 220 项；浏览器实测损坏快照不显示续玩卡片、合法快照正常恢复；`play.html` 251.4 KB（体积预算 3/3 通过）；E2E 21 项。
- [x] **C8 帮助 / 回放快捷键**（2026-12-25 完成）
  - `ui/input.ts` 新增 `onHelp` / `onReplay` / `onJump`：`?` / `H` 开关帮助（输入框 / 对话框打开时不触发），结算页 `R` 进入回放，回放中 `Home` / `End` 跳到首帧 / 末帧；帮助页操作与回放说明中英文同步。
  - 验收：E2E 新增快捷键用例（共 22 项）；桌面 / 英文 / 390×844 浏览器实测帮助页无溢出、控制台零报错；刷新 `docs/screenshots/`；`play.html` 252.6 KB（体积预算 3/3 通过）；单元测试 220 项。
- [x] **D9 求解器路径回放对照测试**（2026-12-25 完成）
  - `tests/solver.test.ts` 新增求解器路径经真实规则回放的对照测试（28 个样本：4 种子 × 扇区 3/4/6/8/10、2 张教学图、6 张试炼；清空动态敌人后校验 `floorClear` / 失血 / 步数 / 校验位 / `floorLog` 一致）；单元测试 221 项。

### D. 工程与质量

- [x] **D12 测试夹具与覆盖补强**（2026-12-31 完成）
  - 每日夹具改为真实 15 校验位 / 29 数据核与 `parStepsFor(6, 15) === 165`；生成器结构检查扩展到 12 层并新增相位镜距起点 / 出口 ≥ 2、步距 ≥ 2 与彼此间隔 ≥ 3 不变量；7 张试炼真实通关经 `applyRunResult` 解锁 `trial-master`；同步 `docs/ARCHITECTURE.md` / `README.md` 分裂体阻挡格（含传送门与联动闸门）与哨兵视线（关闭联动闸门阻挡）描述；单元测试 247 项。
- [x] **D1 自动化 E2E（Playwright）**（2026-12-19 完成）
  - `e2e/` 9 项测试：Node 侧基于核心规则离线规划整局 6 层动作序列，用真实键盘事件驱动生产构建通关；覆盖自由模式自定义种子、失败结算、帮助页、音效持久化、退出确认、移动端方向键/点按/滑动/翻转按钮与布局溢出检查。CI 的 `e2e` 为必需检查。
- [x] **D2 平衡模拟报告**（2026-12-19 完成）
  - 新增纯函数 `src/core/simulate.ts`（`runBalanceSimulation` / `renderBalanceReport`）与 CLI `scripts/balance-report.ts`，`npm run report` 默认 30 种子 × 6 层，支持 `--seeds`、`--floors`、`--base-seed`、`--out`；按层统计内墙 / 闸门 / 干扰格 / 电容 / 故障体 / 哨兵 / 校验位 / 数据核均值、可解率、静态失血样本、平均失血 / 步数 / 翻转，并识别兜底楼层。
  - 基线结果（baseSeed 20261219，30 × 6 = 180 样本）：可解率 100%，兜底 0，失血样本 3.3%；第 1→6 层平均步数 14.9 → 31.4，平均翻转 0.2 → 0.9，平均内墙 6.1 → 14.4。`tests/simulate.test.ts` 4 项覆盖确定性与报告结构。
- [x] **D3 楼层可视化脚本**（2026-12-21 完成）
  - `npm run floor -- --seed 123 --floor 4` 在终端打印 ASCII 地图、图例、图块与敌人统计；`--seed` 支持数字或 1–7 位 36 进制种子码，`--floor` 取 1–999（默认种子 1 / 扇区 1），`--help` 打印用法，非法参数退出码 1。
  - 纯函数 `core/floor-view.ts`（`renderFloorAscii` / `formatPath` / `renderFloorView`）调用 `generateFloor` 与 `solveFloor`，输出可解性、最小失血、路径步数（移动 / 原地翻转）与方向序列；字符沿用测试地图 DSL。`tests/floor-view.test.ts` 6 项，单元测试共 148 项。
- [x] **D4 发布在线试玩**（2026-12-19 完成）
  - 仓库 <https://github.com/sijie-Z/parity-01>；GitHub Actions 方式部署 Pages：<https://sijie-z.github.io/parity-01/>；CI 与 Deploy 工作流通过，线上桌面 / 移动端冒烟通过。
- [x] **D5 性能与体积预算**（2026-12-22 完成）
  - 新增纯函数 `src/core/size-budget.ts`（`evaluateSizeBudget` / `formatSizeReport` / `formatBytes`）、CLI `scripts/size-check.ts` 与预算配置 `scripts/size-budget.json`：`npm run size`（支持 `--budget <文件>` 临时覆盖）检查 `dist/assets/*.js`、`*.css` 与 `dist/play.html` 的原始 / gzip 大小，逐项显示占比，超出时列出差值并以退出码 1 结束。
  - 预算基线：JS 110 KB / gzip 34 KB、CSS 52 KB / 12 KB、单文件 `play.html` 200 KB / gzip 56 KB（后续 E2 试炼模式新增内容后已在 PR 中显式上调为 120/38、56/12、220/62 KB）。当前三项为 90.1 / 27.9 KB（82% / 82%）、43.7 / 9.5 KB（84% / 79%）、170.6 / 46.7 KB（85% / 83%），全部在预算内。CI `build` 检查在构建后自动运行 `npm run size`，超限即阻断合并；`tests/size-budget.test.ts` 5 项，单元测试共 168 项。
- [ ] **D6 升级 TypeScript 7**
  - 等待 `typescript-eslint` 发布支持 TypeScript 7 的版本后，将 `typescript` 升到 7.x、移除 `.github/dependabot.yml` 中的 TypeScript semver-major ignore，并复跑 `npm run check`、`npm run build`、`npm run test:e2e`。
- [x] **D7 教学层同步到 CLI 与平衡报告**（2026-12-24 完成）
  - `core/tutorial.ts` 新增 `resolveFloor(seed, floorNumber)` 统一楼层解析（第 1–2 层固定教学图、第 3 层起 `generateFloor`），`rules.ts` / `core/floor-view.ts` / `core/simulate.ts` 共用。`renderFloorView` 默认渲染实际游玩楼层并在「来源」标注教学层编号与名称，新增 `raw` 选项与 CLI `--raw`；`runBalanceSimulation` 第 1–2 层改按教学图统计并在报告中注明。默认 30 种子 × 6 层基线：可解率 100%、兜底 0、失血样本 7.8%、平均步数 15.0 → 29.9、平均翻转 0.0 → 1.3。`tests/tutorial.test.ts` / `tests/floor-view.test.ts` 新增用例、`tests/simulate.test.ts` 更新断言，单元测试 216 项。
- [x] **D10 续玩快照校验补强**（2026-12-27 完成）

### E. 内容与氛围

- [x] **E9 自由模式种子链接闭环**（2026-12-31 完成）
  - 自由模式结算页 `#btn-result-seed-link`「复制种子链接」复用 `buildSeedLink` 复制带本局种子码的链接（仅自由模式显示，每日 / 试炼隐藏）；`sharedSeed` 记录 URL `?seed=` 带入的种子，`showTitle()` 重置输入框时恢复为该种子而非清空。全部细节见上方 v0.10.0 段与 `docs/DEVLOG.md`（2026-12-31 · E9）。
- [x] **E1 扇区主题变体**（2026-12-22 完成）
  - 每 3 层循环切换 4 组扇区主题：深空 SPACE（点阵）、紫晶 VIOLET（斜纹）、翡翠 EMERALD（菱形网格）、熔金 COPPER（同心环）；`core/sector-theme.ts` 定义强调色 / 墙面 / 地板 / 背板 / 边框色板与背景纹理，棋盘帧板、圆角角标、背板纹理与墙面 / 地板染色随主题变化，0 / 1 / 危险 / 出口语义色保持不变。
  - UI 联动：HUD 新增主题标签（`深空 · SPACE`）、进场横幅追加主题代码、`body[data-sector-theme]` 驱动页面氛围光 / 棋盘外框辉光 / 面板标题强调条；全页加入轻微 CRT 扫描线与暗角、标题页与自由模式卡片顶边饰线等视觉打磨。`tests/sector-theme.test.ts` 3 项，单元测试共 163 项。
- [x] **E2 试炼模式（手作关卡）**（2026-12-23 完成）
  - 新增 `core/trials.ts`：5 张手作小地图（双闸初试 7×7、干扰回廊 7×7、相位跃迁 7×7、联动闸室 9×9、零一终局 9×9），自带地图 DSL 解析与校验，各自使用固定种子与扇区主题；`Mode` 新增 `'trial'`、`RunState.trialId`，`createRun({ mode: 'trial', trialId })` 直接构建手作楼层（单层目标、无强化模块）。
  - `Progress.trials` 记录每张试炼的 `bestSteps` / `bestFlips`（仅通关更新并取最小值，`normalizeSave` 校验并兼容旧存档）；标题页新增 5 卡片「试炼模式」入口（本地最佳 / 开始试炼 / 再次挑战），游戏 HUD 显示试炼胶囊与 `试炼 0N · 名称`，清层面板 `TRIAL CLEAR · 试炼完成`，结算页 `#result-trial` 展示本次 / 最佳步数与翻转及「新纪录」，隐藏种子与模块行；续玩、回放、分享与成就判定同步适配。
  - 为容纳试炼内容显式上调体积预算至 JS 120/38 KB、CSS 56/12 KB、单文件 220/62 KB；`tests/trials.test.ts` 12 项，单元测试共 202 项，E2E 15 项（新增试炼通关与记录持久化用例）。
- [x] **E3 可选环境音**（2026-12-23 完成）
  - 新增 `audio/ambient-music.ts`（`AmbientMusic` 与纯函数 `ambientChord`）：使用独立 `AudioContext` 与主增益的低频 WebAudio pad（4 声部 × 主 / 失谐副振荡器、420 Hz 低通与 0.045 Hz 慢速扫频 LFO），默认关闭，与音效开关完全分离；首次用户手势后创建上下文并淡入，关闭时淡出并在 600ms 后挂起，随扇区 / 试炼主题平滑切换和弦（深空 / 紫晶 / 翡翠 / 熔金）。
  - `Settings` 新增 `ambient: boolean`（默认 `false`，`normalizeSave` 校验并兼容旧存档）；设置面板新增「环境音」开关；`App.unlockAudio()` 在首次手势 / 各按钮 / 开启环境音时同时解锁音效与环境音；`updateGameUi` 同步 `music.setTheme(runTheme(state).id)`，返回标题恢复深空。
  - `tests/ambient-music.test.ts` 3 项（四组主题和弦、未知主题回退、音量配置），更新进度 / 存档与设置面板 E2E（共 205 项单测、15 项 E2E）；`play.html` 201.8 KB。
- [x] **E4 视觉系统重做（字体层级与去 AI 化）**（2026-12-23 完成）
  - 重写 `src/styles.css`：字号从 38 种零散值收敛为 9 级 token（12 / 13 / 15 / 18 / 22 / 28 + `--text-title` / `--text-num` / `--text-hero`），正文与标题统一系统无衬线、等宽只留给数值 / 种子 / 按键、Bahnschrift 只做品牌字标；去掉玻璃模糊、渐变压光、发光阴影、CRT 扫描线、巨型描边 0/1 背景字与胶囊按钮，改为暖炭色底 + 扁平表面 + 1px 细线 + 暖纸色主按钮的“终端操作手册”风格。
  - `render/ambient.ts` 不再由 `App` 实例化、`#ambient` / `.title-bg` / `.scanlines` 停用；扇区主题只保留棋盘外框 / 主题标签 / 面板标题竖条等少量强调色细节；高对比模式与减少动态继续保留；`theme.ts` 的画布字体栈与界面统一。CSS 50.0 → 44.4 KB，`play.html` 234.1 KB（预算 3/3 通过），刷新 `docs/screenshots/` 5 张截图；单元测试 213 项、E2E 16 项通过。
- [x] **E5 视觉再设计：印刷海报风 + 实时演示棋盘**（2026-12-23 完成）
  - 用户反馈 E4 仍偏模板化、缺吸引力：改为冷调浅纸底 `#EAECE4` + 32px 细网格、墨黑 2px 边框、蓝 `#1F3FE0` / 橙 `#FF5A2B` 双强调色、纸色素面主按钮与硬边偏移阴影，中文标题与标语改用宋体（Songti / SimSun）、Bahnschrift 保留给字标与数字；去掉全部等宽微标签 / 眉题、按钮 `→` 箭头与圆角卡片套件，统计区改为印刷表格样式；纸面语义色改为同色相深墨值，暗色 NEXT 面板保留亮色 0/1。
  - 标题页新增**实时演示棋盘** `#hero-board-canvas`：`App` 用第二个 `Renderer` 按真实规则与 `solveFloor` 路径循环演示试炼 01「双闸初试」（9 步、含原地翻转与出口解锁），离开标题页 / 打开帮助即停止，减少动态效果或系统偏好下只显示静态首帧；「试玩这一关 / Play this trial」按钮直接进入该试炼（新增双语 `title.preview.*` 文案）。`theme.ts` `FONT_DISPLAY` 回到 Bahnschrift；E2E 新增实时演示入口用例（共 17 项）；刷新 `docs/screenshots/` 5 张截图与离线背景色断言（`rgb(234, 236, 228)`）；CSS 45.9 KB、JS 143.4 KB、`play.html` 238.3 KB，预算 3/3 通过。
- [x] **E6 第六张试炼「回声哨廊」（哨兵 / 分裂体主题）**（2026-12-24 完成）
  - 新增 9×9 固定试炼 `echo`（回声哨廊 / Echo Watch，熔金 COPPER 主题，固定种子 7106）：`TRIALS` 第 6 项，含 2 枚校验位、3 扇闸门（`0/1/0`）、3 个哨兵（`s` 与 `t`）与 1 个分裂体 `q`。
  - 最短通关路线 12 步（0 翻转、0 失血、击破 2）：集齐两枚校验位后穿过 `q` 与闸门 0，依次击破分裂体与哨兵 `t`；分裂体右侧被闸门挡住，只沿左侧裂变出 1 个形态 0 的故障体（当回合不行动，追赶不及）。经闸门 1 的绕行路线（16 步）会被哨兵 `s`（列 7，形态 0）与 `t`（行 3，形态 1）的视线惩罚；静态求解仍可零失血绕过所有敌人（16 步）。
  - 标题页试炼卡片网格改为桌面 3 列 × 2 行 / ≤600px 2 列 × 3 行；`title.trials.note` 与 `index.html` 静态说明更新为 6 张；`tests/trials.test.ts` 更新为 6 张并新增第 6 张结构 / 裂变数量 / 零伤 2 击杀通关用例；E2E 试炼用例断言 6 张卡片并核对「回声哨廊」卡片；刷新 `docs/screenshots/`；`play.html` 249.4 KB（体积预算 3/3 通过）；单元测试 217 项、E2E 20 项。

## 推荐顺序（接下来 5 天）

1. **为 v0.11.0 挑选新的玩法 / 体验迭代** —— C13、A14、C14（回放倍速切换）已完成；可继续新增规模合适的内聚条目（例如新图块 / 可访问性或交互细节打磨），并在实现前登记到下方候选列表
2. **D6 升级 TypeScript 7** —— 仍被 `typescript-eslint` 阻塞（当前 8.76.0 的 peer 为 `typescript >=4.8.4 <6.1.0`，TypeScript 最新为 7.1.2），解除阻塞后再安排升级
3. **评估发布 v0.11.0** —— v0.10.0 已发布；C13 读屏播报可在 v0.11.0 中发布，或继续收集 1–2 个新迭代后按 `docs/GIT_FLOW.md` 从 `release/v0.11.0` 发版

## 明确不做

- 账号、后端、全球排行榜、任何形式的遥测或广告。
- 实时多人、服务端权威逻辑。
- 重框架（React/Vue/游戏引擎）与运行时依赖，除非有无法替代的理由并经用户确认。
- 任何破坏确定性的「真随机」规则（表现层粒子除外）。
