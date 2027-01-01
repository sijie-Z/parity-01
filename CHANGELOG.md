# Changelog

本项目遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 风格，版本号采用语义化版本。

## [Unreleased]

### Added

- **回放倍速切换（路线图 C14）**：`core/replay.ts` 新增 `REPLAY_SPEEDS = [1, 2, 4]`、`ReplaySpeed`、`replayStepMs(speed)`（420 / 210 / 105 ms 每步）与 `nextReplaySpeed(speed)` 纯函数；`index.html` 回放控制条新增 `#replay-speed`「速度 N×」按钮（中英文 `replay.speed` / `replay.aria.speed`），`App.replay` 增加 `speed` 字段，`cycleReplaySpeed()` 切换倍速时若正在播放则立即重排 `scheduleReplayTick()` 定时器，保持当前帧与 `playing` 状态不变；`updateReplayControls()` 同步按钮文案与 aria-label，帮助页中英文回放说明补充倍速。单元测试新增「computes playback delays and cycles through replay speeds」（258 → **259 项**）；E2E 每日通关回放用例断言倍速按钮 `速度 1×` 与 `1× → 2× → 4× → 1×` 循环且不改变当前帧，英文回放用例断言 `Speed 1×`（31 项）；`play.html` 280.6 KB（体积预算 3/3 通过）。
- **新模块「共振器」（路线图 A14）**：新增第八种强化模块 `resonator`（共振器 / Resonator，`△`）：每击破一个敌人，本扇区翻转次数 +1（`BALANCE.modules.resonatorFlipBonus = 1`），故障体 / 哨兵 / 分裂体均生效，同类可叠加（2 枚每击破 +2 翻转），非击破行动不触发；新增纯函数 `resonatorFlipsFor(modules)`，规则层 `applyAction` 击破分支调用，`MODULE_IDS` / `MODULES` 与层间三选一（8 选 3）自动包含，旧存档 / 续玩 / 回放兼容，求解器与生成器仍按基础数值校验可解性。帮助页模块列表与 `help.modules.resonator.title / desc` 中英文新增第 8 项；`tests/modules.test.ts` 新增名册 / 叠加 / 展示断言、`tests/rules.test.ts` 新增「grants extra flips when destroying enemies with resonator」（击破 2 敌：无模块 2 翻转、1 枚 +2、2 枚 +4、原地翻转不触发）、`tests/replay.test.ts` 模块清单补全（单元测试 257 → **258 项**）；E2E 帮助页断言 8 个模块与共振器标题 / 说明（31 项）；`play.html` 279.4 KB（体积预算 3/3 通过）。

## [0.10.0] - 2027-01-03

### Added

- **读屏回合播报（路线图 C13）**：新增纯函数 `core/announce.ts`——`announceTurn(events, state, lang)` 把一回合的事件流整理成一句读屏文本（校验位 / 数据核 / 电容格得分、干扰区 / 故障体 / 哨兵三种伤害来源、缓冲核心吸收、按种类击破敌人、分裂体子体数量或湮灭、敌方攻击被抵消、传送、压力板联动、相位镜再翻转，附更新后的形态 / 剩余翻转 / 完整度 / 校验位状态行；阻挡与出口锁定交给板面提示，清层与致死回合省略状态行），`describeFloorEntry(state, module, lang)` 播报进入的教学层 / 扇区 / 试炼（含主题代码）与本次装配的模块。`enemyKilled` 事件新增 `kind: EnemyKind` 字段（由 `applyAction` 写入，渲染器与音效不读取）。`index.html` 新增 `#sr-announcer`（`role="status" aria-live="polite" aria-atomic="true"`，`.sr-only` 视觉隐藏），并移除每次移动都会改写的 `#next-card` 上的 `aria-live`；`App.beginRun` / `resumeRun` / `advance` 播报入场，`handleAction` 播报回合结果，`clearTimers` 清除待写播报。新增 `sr.*` 与 `unit.glitch / unit.glitchOne` 中英文文案；体积预算上调 JS 176 / 60 → 180 / 62 KB、单文件 280 / 80 → 288 / 82 KB。`tests/announce.test.ts` 新增 7 项（单元测试 250 → **257 项**）；E2E 新增「announces turn outcomes through a polite live region」（30 → **31 项**）；`play.html` 278.4 KB（体积预算 3/3 通过）。
- **成就进度显示（路线图 B8）**：`core/achievements.ts` 新增纯函数 `achievementProgress(id, progress)`，对 4 项累计型成就返回 `{ current, target }`（`hunter-20` 累计击破 / 20、`streak-7` 连续完成天数 / 7、`deep-free` 自由模式最高扇区 / 7、`trial-master` 已通关试炼数 / 8，超出阈值钳制到目标值、已解锁恒为满格），单局型成就返回 `null`。标题页成就卡片 `renderAchievements` 在累计型成就底部追加 `.achievement-meter`（进度轨 + 等宽 `current / target`，未解锁蓝色、已解锁出口绿），并把 `进度 current / target` 并入每项的 `aria-label` / `title`；`strings.ts` 新增 `title.achievements.progress` / `progressAria` 中英文。`tests/achievements.test.ts` 新增「reports numeric progress for threshold achievements and null for binary ones」（单元测试 249 → **250 项**）；E2E 每日通关用例补充成就进度条断言（`streak-7` 为 `1 / 7` 且填充 `14%`、`hunter-20` 与存活计数一致、单局成就无进度条；30 项）；`play.html` 274.1 KB（体积预算 3/3 通过）。
- **第八张试炼「棱镜回廊」（路线图 E10）**：`TRIALS` 新增 `prism`（棱镜回廊 / Prism Gallery，9×9，紫晶 VIOLET 主题，固定种子 7108）：三线镜像回廊由右侧竖廊相连，首行 3 扇闸门（`0 / 1 / 0`）与 2 面相位镜交替，中行「校验位 + 数据核 + 电容 + 闸门 1 + 相位镜」，底行「干扰区 + 闸门 1 + 相位镜 + 闸门 0 + 相位镜 + 电容 + 出口」。全图 6 面相位镜、7 扇闸门、1 块干扰区、无敌人、2 枚校验位、1 个数据核、2 个电容格；最优解 25 步、1 次原地翻转、0 失血、4 次 `inverted`、245 分；去掉全部相位镜后即使给 3 点失血预算也静态无解，必须理解「踩镜保持形态」才能连过交替闸门。标题页试炼说明改为 8 张（`title.trials.note` 中英文与 `index.html` 静态回退），`trial-master` 成就描述随 `TRIALS.length` 自动变为「通关全部 8 张试炼」。`.trials-list` 去掉 7 张时为奇数末张准备的 `:last-child:nth-child(odd)` 通栏规则：8 张卡片在桌面 4 列（4 × 2）、≤1099px 3 列（3 + 3 + 2）、≤600px 2 列（2 × 4）下都排满整行。`tests/trials.test.ts` 元数据更新为 8 张并新增「features three mirrored lanes with alternating gates in the eighth trial」（结构 / 去镜 3 失血预算无解 / 0 失血静态可解 / 真实规则 25 步 1 翻转 4 次 `inverted` 245 分通关），`trial-master` 集成用例改为 8 张（单元测试 248 → **249 项**）；E2E 试炼与对比度用例的卡片数改为 8 并断言「棱镜回廊」卡片（30 项）；`play.html` 272.1 KB（体积预算 3/3 通过）。
- **新模块「余能回收」（路线图 A13）**：新增第七种强化模块 `salvage`（余能回收 / Salvage Cell，`◇`）：清除扇区时每点未使用的翻转次数 +30 分（`BALANCE.modules.salvageFlipBonus = 30`），同类可叠加（2 枚每点 +60）；`salvageBonusFor(modules, unusedFlips)` 计算余能加分，`floorClearBonusFor(modules, floorNumber, unusedFlips)` 返回「基础清层分 `100 × 层号` + 余能回收」的合计，规则层 `floorClear` 事件的 `bonus` 与入账分数都是该合计，清层面板（实时清层、续玩恢复清层快照、切换语言 / 刷新）统一用同一函数显示真实入账分数。`MODULE_IDS` / `MODULES` 与层间三选一（7 选 3）自动包含，旧存档 / 续玩 / 回放兼容，求解器与生成器仍按基础数值校验可解性。帮助页模块列表与 `help.modules.salvage.title / desc` 中英文新增第 7 项；`tests/modules.test.ts` 新增 `salvageBonusFor` / `floorClearBonusFor` 断言、`tests/rules.test.ts` 新增「converts unused flips into bonus points on floor clear with salvage cell」（0 翻转 / 用掉 1 次翻转 / 叠加 2 枚，`floorClear` 事件 `bonus` 含余能加分）、`tests/replay.test.ts` 模块清单补齐（单元测试 247 → **248 项**）；E2E 帮助页断言 7 个模块与余能回收标题 / 说明（30 项）；`play.html` 271.8 KB（体积预算 3/3 通过）。
- **自由模式种子链接闭环（路线图 E9）**：自由模式结算页新增 `#btn-result-seed-link`「复制种子链接 / Copy seed link」按钮（复用标题页 `title.free.shareSeed` 文案与 `buildSeedLink`，放在种子行 `.result-seed-row` 右侧；仅自由模式结算显示，每日 / 试炼结算隐藏），点击复制带当前对局 7 位种子码的页面链接并提示 `toast.seedLinkCopied` / `toast.copyFailed`；`App.handleSeedLink` 与 `handleResultSeedLink` 共用 `copySeedLink(code)`。通过 URL `?seed=` 打开页面时 `applySharedSeed()` 记录 `sharedSeed`，此后 `showTitle()` 未带 `preserveSeed` 时把 `#seed-input` 恢复为该种子（而非清空），返回标题即可再开同一局；没有 `?seed=` 时仍按原逻辑清空。E2E 新增「copies a seed link from the free-run result and keeps the shared seed on return」（校验自由模式结算按钮可见与复制链接、切换语言就地更新文案、返回标题保留 `000003F`），并在每日 / 试炼结算用例断言按钮隐藏、自由模式失败结算用例断言按钮可见（E2E 29 → **30 项**）；单元测试 247 项不变；`play.html` 270.9 KB（体积预算 3/3 通过：JS 167.9 / 51.6 KB 95% / 86%、CSS 48.5 / 9.4 KB 87% / 78%、单文件 270.9 / 73.4 KB 97% / 92%）。

### Changed

- **测试夹具与覆盖补强（路线图 D12）**：`tests/rating.test.ts` / `tests/share.test.ts` 的每日夹具从教学层之前的 14 校验位 / 33 数据核更新为真实每日配置 15 校验位 / 29 数据核（逐层 2/2、2/1、2/5、3/6、3/7、3/8），步数预算改为 `parStepsFor(6, 15) === 165`；评级测试新增按 3 个日期核对真实每日总数与 par 的用例，边界改为 18 枚数据核 / 165 步保持 S、17 枚 / 166 步降为 A，拆解文本同步为 `≤165 步 / steps`；分享夹具逐层合计与总数字段一致。`tests/generator.test.ts` 结构检查 8 → 12 层，新增相位镜不变量（距起点步数 ≥ 2、与起点 / 出口曼哈顿距离 ≥ 2、彼此间隔 ≥ 3、无 `parity`），深层分裂体 / 相位镜数量与可解性覆盖延伸到 11–12 层并断言其参数。`tests/trials.test.ts` 新增 7 张试炼逐张真实规则通关并 `applyRunResult` 后解锁 `trial-master` 的集成测试。`docs/ARCHITECTURE.md` / `README.md` 同步分裂体阻挡格（含传送门与联动闸门）与哨兵视线（关闭的联动闸门阻挡、开启的联动闸门不阻挡）描述。单元测试 245 → **247 项**；无运行时代码变化，`play.html` 270.0 KB 不变（体积预算 3/3 通过）。

## [0.9.0] - 2026-12-30

### Added

- **第七张试炼「镜面回廊」（路线图 E8）**：`TRIALS` 新增 `mirror`（镜面回廊 / Mirror Gallery，9×9，紫晶 VIOLET 主题，固定种子 7107）：4 面相位镜（`i`）与 4 扇交替闸门（`0 / 1 / 0 / 1`）排成 16 步 S 形回廊，配 2 枚校验位、1 个数据核（左下壁龛）、1 个电容格（右上画廊，可选 +20 分）与 1 块干扰区（西侧画廊，误入按形态受击）。最优解 16 步、0 原地翻转、0 失血、4 次 `inverted`（200 分）；去掉全部相位镜后静态不可解，必须理解「踩镜保持形态」才能对准闸门。标题页试炼网格改为桌面 4 列（4 + 3 两行）、≤1099px 3 列、≤600px 2 列，3 列 / 2 列布局下奇数末张卡片通栏显示；试炼说明同步为 7 张（`trial-master` 成就描述随 `TRIALS.length` 自动变为「通关全部 7 张试炼」）。`tests/trials.test.ts` 更新为 7 张并新增第 7 张结构 / 去镜无解 / 真实规则 16 步通关用例（单元测试共 **238 项**）；E2E 试炼与偏好对比度用例更新为 7 张卡片并断言「镜面回廊」（27 项）；`play.html` 265.4 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。
- **标题页首屏主行动 CTA（路线图 E7）**：标题页 hero 新增 `#btn-hero-daily`「开始今日回路」主按钮（与 `#btn-daily` 共用 `startRun('daily')` 逻辑，文案随今日是否已通关同步），旁边实时显示 `#hero-streak` 连续天数与 `#hero-best` 今日最佳；桌面 1280×800 首屏即可直接开局，≤600px 按钮全宽并单独显示状态行；规则 chip 收紧内边距后在 1280 宽度单行显示。E2E 标题页用例新增 hero CTA / 状态断言并点击进入每日回路（E2E 27 项）；`play.html` 264.8 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。

### Fixed

- **清层 / 模块弹层焦点陷阱与 `aria-modal` 一致性（路线图 C12）**：`App.handleOverlayTab` 在游戏页 `#clear-overlay` 可见且无顶层 `<dialog>` 时拦截 `Tab` / `Shift+Tab`，让焦点在当前可见弹层内循环（清层单按钮保持、模块三选一在 3 个选项间循环、焦点在弹层外时拉回首个 / 末个）；`game.clear.keyResult` / `game.clear.keyModule` / `game.module.keyhint` 中英文补充「Tab 循环焦点 · Esc 退出本局」说明，Esc 仍打开退出确认且弹层保留。体积预算显式上调：JS 168/56 → 176/60 KB、单文件 272/78 → 280/80 KB。E2E 新增「traps Tab focus inside the clear and module dialogs」（E2E 共 **29 项**）；单元测试 245 项；`play.html` 270.0 KB（体积预算 3/3 通过）。
- **英文单复数与帮助页 CTA 文案同步（路线图 C11）**：`content/strings.ts` 新增 `plural(lang, count, oneKey, manyKey)` 与单位键 `unit.day / unit.step / unit.flip / unit.sector`（及 `unit.*One` 单数变体），英文模板改用占位符（`{dayUnit}` / `{stepsUnit}` / `{flipsUnit}` / `{sectorUnit}`）：标题页连续完成天数（`Streak 1 day`）、日历摘要（`1 day completed`）、试炼最佳成绩（`Best 1 step · 0 flips` / `Best 9 steps · 1 flip`）、结算副标题（试炼 `Trial 01 cleared · 9 steps · 1 flip · best 9 steps · 1 flip`、每日 `streak 1 day`、失败 `1 sector cleared`）与复制战绩文本在数量为 1 时输出单数，0 与其他数量保持复数，中文模板不变。帮助页 `#help-start-btn` 文案改为 `#help-start-label`，由新增的 `App.renderHelpCta()`（`applyLanguage()` 与 `renderTitle()` 调用）按今日是否已通关与当前语言同步，今日已通关时显示「再次挑战今日回路 / Replay today's run」与标题页入口一致。`tests/strings.test.ts` 新增单复数用例并扩展 `tests/share.test.ts`（单元测试共 **245 项**）；E2E 新增「uses singular English counts and mirrors the daily CTA inside help」并强化英文试炼结算 / 复制战绩单数断言（E2E 共 **28 项**）；`play.html` 269.0 KB（体积预算 3/3 通过）。
- **提示与模块效果同步：超频线圈与缓冲核心（路线图 A12）**：`core/solver.ts` 新增可选 `SolveOptions.bonusFlipsPerCharge`——启用时用未消耗电容位掩码（上限 `BALANCE.solver.maxCapacitors = 8`）跟踪一次性充能，在移动 / 原地翻转落入同号电容格时增加额外翻转；未传选项时状态空间与既有行为不变，生成器预算不受影响。`core/hint.ts` 的静态预算计入未消耗缓冲核心剩余吸收（`integrity - 1 + remainingBuffers`），并将 `overclockFlipsFor(modules)` 传入求解器，让拥有模块时的提示能识别「充能电容补翻转」「用缓冲吸收吃下干扰区」的可行路线。`tests/hint.test.ts` 新增 2 项、`tests/solver.test.ts` 新增 1 项（单元测试共 **244 项**）；E2E 27 项不变；`play.html` 267.6 KB（体积预算 3/3 通过）。
- **续玩快照校验补强：每日目标层数、楼层记录与模块 / 求解器边界（路线图 D11）**：`normalizeRunState` 每日模式固定 `targetFloors === BALANCE.dailyFloors`；试炼校验 `seed === trialById(trialId).seed` 且 `floorNumber === 1`；`floorLog.length` 必须等于 `phase === 'floorClear' ? floorNumber : floorNumber - 1` 且楼层号从 1 连续递增；`bufferUsed ≤ buffer 模块数量`；`exitOpen === false` 且至少 1 枚校验位全部收集时拒绝；移除 `player.flips` / `maxIntegrity` 的 99 硬上限以支持超频线圈 / 稳压器叠加；`gate` / `static` / `capacitor` 必须带 `parity`；校验位数量 ≤ 16、不同压力板 `linkId` ≤ 8。`BALANCE.solver` 新增 `maxShards / maxPlateLinks / maxStates`，`core/solver.ts` 在位移位掩码与状态数组分配前做安全上限检查，超限直接返回无解而不抛错或回绕。`tests/resume.test.ts` 新增 2 项并修正 floorLog / 旧布尔缓冲夹具、`tests/solver.test.ts` 新增优雅拒绝用例（单元测试共 **241 项**）；E2E 27 项不变；`play.html` 266.9 KB（体积预算 3/3 通过）。
- **提示持续显示与回放滑块快捷键（路线图 C10）**：`#btn-hint` 的下一步提示此前复用临时信息条的 2 秒定时器，点击后 2 秒即消失（与「行动后隐藏」的设计不符）；现在棋盘信息条仍短暂闪现 2 秒，同时在侧栏「本局记录」按钮下方新增 `#hint-note` 持续显示提示，直到下一次行动才隐藏，切换语言或经帮助页返回时按当前语言即时刷新（提示状态改存文案键 `hintBanner`，不再存已翻译字符串）。`ui/input.ts` 的 `isTypingTarget` 只把文本类输入（text / textarea / select / contenteditable）视为输入目标，进度滑块 `#replay-scrub`（`input[type=range]`）与复选框、按钮不再吞掉键盘事件——拖动回放滑块后 `Space` / `←` `→` / `Home` / `End` / `Esc` / `H` 继续按帮助页说明工作。E2E 扩展「suggests a safe next move from the hint button」（等待信息条淡出后提示仍可见、切换语言即时更新、行动后隐藏并清除、再次点击重新显示、无解残局同步显示警示样式 `#hint-note`）与每日通关回放用例（滑块聚焦时 `Home` / `Space` / `End` / `Esc` 仍生效；共 27 项）；单元测试 238 项；`play.html` 266.3 KB（体积预算 3/3 通过）。
- **源码入口 `index.html` 静态预览回退（路线图 E7）**：`file-redirect` 在 `file:` 或「存在 `/src/main.ts` 但缺少 Vite 的 `/@vite/client`」时自动跳转到同目录的单文件离线版 `play.html`，修复以静态预览 / 非 Vite 服务器打开源码入口时显示裸 HTML 的问题；Vite 开发服务器与生产 `dist/index.html` 不受影响。浏览器实测静态 HTTP 预览（4199）自动跳转且样式 / 画布正常，dev（5173）保持不跳转。
- **新图块「相位镜」（路线图 A11）**：`TileType` 新增 `inverter`（地图 DSL 字符 `i`）。落入相位镜（或在其上原地翻转）时，先按行动后的形态完成落点结算，随后形态再翻转一次并产生 `inverted` 事件——踏上镜面的一步形态与行动前相同、镜面上的原地翻转被抵消，敌人阶段按翻转后的最终形态结算；`previewMove` 新增 `willInvert`。求解器同步更新落点 / 原地翻转后的形态位（不增加状态维度）；生成器第 3–6 层各放 1 面、第 7 层起 2 面（距起点 / 出口 ≥ 2、彼此间隔 ≥ 3，优先开放格）。渲染新增镜面图块、预览描边、「反相 / Mirror」浮字与 `invert` 音效；图例、帮助页与 NEXT 规则说明同步中英文；`--mirror` / `.glyph-mirror` 含高对比配色。`tests/rules.test.ts` 新增 3 项、`tests/solver.test.ts` 与 `tests/resume.test.ts` 各新增 1 项，并更新生成器 / 试炼 / 楼层预览 / 平衡模拟测试（单元测试共 **237 项**）；E2E 27 项全部通过；`npm run report` 基线更新为失血样本 8.9%、平均步数 15.0→29.2、平均翻转 0.0→1.4；`play.html` 263.2 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。

## [0.8.0] - 2026-12-27

### Added

- **种子分享链接（路线图 B7）**：`ui/share.ts` 新增 `sharedSeedFromSearch(search)`（读取 `?seed=` 并规范为 7 位种子码，缺失 / 非法返回 `null`）与 `buildSeedLink(href, seedCode)`（写入 `seed` 参数、保留其他查询参数并清除 hash）。标题页自由回路卡片新增「复制种子链接 / Copy seed link」按钮 `#btn-seed-link`：输入框有合法种子时规范为 7 位码并复制链接，为空时生成随机种子填入并复制，非法输入提示 `toast.badSeed`；启动时若 URL 带合法 `?seed=` 自动填入 `#seed-input` 并提示 `toast.seedLoaded`；`title.free.seedNote` 中英文与静态文本说明支持 `?seed=` 链接。`tests/share.test.ts` 新增解析 / 生成链接用例（单元测试共 **228 项**）；E2E 新增「loads a shared seed from the URL and copies seed links」（24 项）；`play.html` 258.0 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。

### Fixed

- **续玩快照校验补强：每日种子绑定与压力板 / 联动闸门一致性（路线图 D10）**：`normalizeRunState` 对每日模式校验 `seed === seedForDay(dayKey)`（篡改种子或日期错配的每日快照被拒绝，避免续玩与回放的后续楼层生成分歧）；棋盘校验中若某 `linkId` 同时存在已按下压力板（`pressed === true`）与仍关闭的联动闸门（`open !== true`，含缺省）则拒绝快照（正常游玩踩板会立即开启同编号全部闸门，未按下的压力板搭配初始开启闸门仍合法）。`tests/resume.test.ts` 新增压力板 / 闸门一致性用例并扩展每日元数据断言（单元测试共 **232 项**）；E2E 27 项不变；`play.html` 258.8 KB（体积预算 3/3 通过）。
- **交互细节修复：toast 残留、标题页帮助返回种子保留与窄屏英文提示换行（路线图 C9）**：`App.clearTimers()` 通过新增的 `hideToast()` 在清除定时器的同时移除 `.show` 类并归零计时，切换音效后立即开局或结算页复制战绩后返回标题 / 重玩不再留下永久 toast；标题页打开帮助再关闭改走 `showTitle({ preserveSeed: true })`，保留已输入的 `#seed-input`；`.board-hint` 移除 `nowrap` / 省略号截断，改为限制在棋盘框 92% 宽内居中自动换行，390px 下英文长提示完整可读。E2E 新增桌面「keeps typed seeds across help and clears stale toasts on navigation」与移动端「wraps long English board hints instead of truncating at 390px」（E2E 共 **27 项**）；`play.html` 258.7 KB（体积预算 3/3 通过）。
- **提示下一步不再推荐会立即致死的走法（路线图 A10）**：`core/hint.ts` 的 `hintForState(state)` 会用真实规则 `applyAction` 预演静态求解器给出的首步（含敌人阶段、伤害与出口结算）：被阻挡或直接结束本局的步骤被跳过，直接清层则采纳；静态首选只要存活就保持原行为（即使移动中的敌人让后继局面对静态模型无解）。当静态首选致死或静态求解被敌人挡住时，按 `up / right / down / left / wait` 尝试其余动作，候选需预演后存活、后继局面在剩余完整度内仍可静态求解，且该路线开头两步经真实规则预演可存活（`FALLBACK_LOOKAHEAD = 2`）才被采纳——因此敌人挡在唯一通道且形态匹配时提示会建议击破，而 1 点完整度、0 次翻转的哨兵残局会返回「没有找到安全的下一步」而不是致死一步。`tests/hint.test.ts` 新增 3 项用例（单元测试共 **231 项**）；E2E 新增「keeps the hint away from a lethal sentinel shot」（25 项）；`play.html` 258.5 KB（体积预算 3/3 通过）。

## [0.7.0] - 2026-12-26

### Added

- **成就扩充：试炼大师与电容专家（路线图 B6）**：成就总数 8 → 10——新增 `trial-master`「试炼大师 / Trial Master」（通关全部 6 张试炼，检查 `progress.trials` 覆盖 `TRIALS` 每张；`applyRunResult` 先写入本局记录再判定）与 `capacitor-6`「电容专家 / Capacitor Expert」（单局充能 6 个电容格，`BALANCE.achievements.capacitorCharges = 6`），字形 `✪` / `↻`，标题页 / 结算页计数与白名单自动适配，旧存档兼容。`tests/achievements.test.ts` 更新 10 项元数据并新增两项阈值与 `applyRunResult` 联动用例（单元测试共 **227 项**）；E2E 中英文断言改为动态 `${ACHIEVEMENTS.length}`（23 项）；`play.html` 256.0 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。
- **提示下一步（路线图 A9）**：新增纯函数 `core/hint.ts` 的 `hintForState(state)`——仅 `playing` 阶段可用，以当前完整度可承受的静态失血（`integrity - 1`）调用 `solveFloor`，返回求解路径的第一步与 `solvable`；敌人视为障碍，不推荐致死路线。游戏侧栏「本局记录」新增「提示下一步」按钮 `#btn-hint`（`game.hint.button` / `game.hint.title`），点击经 `#board-hint` 信息条显示「提示：向上 / 向下 / 向左 / 向右移动 / 原地翻转」或「没有找到安全的下一步」（`hint.suggest.*` 中英文），行动后自动隐藏，清层 / 回放期间禁用。新增 `tests/hint.test.ts` 4 项（单元测试共 **226 项**）与桌面 E2E「suggests a safe next move from the hint button」（E2E 共 **23 项**）。体积预算显式上调：JS 160/52 → 168/56 KB、单文件 260/74 → 272/78 KB（`play.html` 255.4 KB，预算 3/3 通过）；刷新 `docs/screenshots/`。
- **新模块「超频线圈」（路线图 A8）**：新增第六种强化模块 `overclock`（超频线圈 / Overclock Coil，`◉`）：每充能一个电容格，本扇区翻转次数 +1；数值集中在 `BALANCE.modules.overclockFlipBonus`，同类可叠加（2 枚每充能 +2 翻转），已充能电容重踩不重复触发；规则层电容充能分支经 `overclockFlipsFor(modules)` 结算。帮助页模块列表与 `help.modules.overclock.*` 文案（中英文）新增第 6 项；`MODULE_IDS` / `MODULES` 与层间三选一（6 选 3）自动包含，旧存档 / 续玩 / 回放兼容。单元测试 **222 项**（新增规则充能增翻转用例与模块名册 / 叠加 / 展示断言）；E2E 帮助页断言 6 个模块条目与超频线圈文案（22 项）；`play.html` 253.5 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。

## [0.6.0] - 2026-12-25

### Added

- **帮助 / 回放快捷键（路线图 C8）**：新增全局快捷键 `?`（`Shift+/`）与 `H` 打开 / 关闭帮助（标题、游戏、回放、结算与帮助页通用；输入框聚焦与对话框打开时不触发）；结算页按 `R` 进入只读回放；回放中新增 `Home` / `End` 跳到首帧 / 末帧。`ui/input.ts` 新增 `onHelp` / `onReplay` / `onJump` 处理器，`App` 对应 `handleHelpShortcut` / `handleReplayShortcut` / `handleReplayJump`；帮助页「操作」与「回放」说明中英文同步（`help.controls.keysHtml` / `replayHtml`）并更新 `index.html` 静态回退文本。新增桌面 E2E「toggles help with ? / H and drives replay from the keyboard」（E2E 共 **22 项**）；`play.html` 252.6 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。
- **第六张试炼「回声哨廊」（路线图 E6）**：新增 9×9 手作试炼 `echo`（回声哨廊 / Echo Watch，熔金 COPPER 主题，固定种子 7106，2 枚校验位、3 扇闸门、3 个哨兵 `s` / `t` 与 1 个分裂体 `q`）。最短通关路线 12 步（0 翻转、0 失血、击破 2）：集齐校验位后穿过 `q` 与闸门 0，依次击破分裂体与哨兵 `t`；分裂体右侧被闸门挡住，只沿左侧裂变出 1 个形态 0 的故障体，追赶不及；经闸门 1 绕行右侧走廊的备选路线（16 步）会被哨兵视线惩罚，静态求解仍可零失血绕过所有敌人。标题页试炼卡片网格改为桌面 3 列 × 2 行 / ≤600px 2 列 × 3 行，`title.trials.note` 与静态说明更新为 6 张；`tests/trials.test.ts` 更新为 6 张并新增第 6 张结构 / 裂变数量 / 零伤 2 击杀通关用例，E2E 试炼用例断言 6 张卡片与「回声哨廊」卡片（单元测试共 **217 项**、E2E 20 项）；`play.html` 249.4 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。

### Fixed

- **续玩快照校验补强（路线图 D8）**：`normalizeRunState` 全部整数改用 `Number.isSafeInteger` 安全整数边界；敌人 / 物品 id 必须为正安全整数且位置唯一（不同敌人不可重叠，不同物品不可重叠）；敌人不可与玩家重叠，也不可落在墙 / void / 闸门 / 关闭联动闸门上（故障体仍可经过或停在出口格）；物品只可位于地面格，未收集物品不可与玩家重叠（已收集物品可留在玩家脚下）；玩家不可站在关闭联动闸门上；`exitOpen` 为真时校验位必须全部收集；`shardsTotal` / `motesTotal` / `capacitorsTotal` 必须与棋盘实际数量一致。新增对应单测（单元测试共 **220 项**）；`play.html` 251.4 KB（体积预算 3/3 通过）。
- **设置弹窗关闭焦点恢复（路线图 C6）**：`App.openSettings()` 记录打开前的焦点元素（默认回退 `#settings-btn`）并移除打开前的 `blurActive()`；对话框 `close` 事件不再把焦点清空到 `body`，而是恢复到触发按钮（元素断开时回退 `#settings-btn`），点击「完成」与 `Esc` 关闭后键盘焦点都回到顶栏「设置」按钮，游戏页关闭后 `Space` 仍正常原地翻转而不会重新打开弹窗。E2E 设置用例新增焦点断言（E2E 20 项）；`play.html` 250.0 KB（体积预算 3/3 通过）。
- **叠加缓冲核心修复（路线图 A7）**：`RunState.bufferUsed` 由布尔值改为本层已消耗的缓冲吸收次数（`number`），规则层 `absorbDamage` 在 `bufferUsed` 小于缓冲核心数量时吸收本次伤害并递增计数，因此叠加 N 枚缓冲核心每层可吸收 N 次伤害（此前多次选择缓冲核心不会产生额外收益），额度用尽后恢复正常受伤，进入新层时重置为 0。`normalizeRunState` 兼容旧续玩快照：布尔 `true` → 1、`false` → 0，新快照校验为非负整数并原样保留；`e2e/helpers.ts` 状态键纳入完整计数。`MODULES.buffer`、帮助页（中英文）、README 与架构文档描述更新为「叠加每次多吸收 1 次」。新增叠加缓冲规则用例与续玩计数往返 / 旧布尔快照归一化用例（单元测试共 **219 项**）；`play.html` 249.7 KB（体积预算 3/3 通过）。
- **语言切换一致性修复（路线图 C5）**：在帮助页或回放中切换语言后，返回原界面时动态文案不再停留在旧语言——`closeHelp()` 会按新语言刷新所返回的游戏 HUD / 清层面板 / 模块三选一面板、重建回放帧或重新渲染结算页；`exitReplay()` 改为经 `showResult()` 重新渲染结算页，回放条上的控制文案切换时即时更新。语言刷新统一走新的 `refreshGameView()`，并同步刷新仍可见的进场横幅。标题页切换语言不再清空已输入的自定义种子（重置移入 `showTitle()`）。
- **剩余双语遗漏**：`<meta name="description">` 随语言同步（`applyI18n` 新增 `data-i18n-content` 与 `doc.description` 文案）；棋盘画布上的出口 / 锁定标签改用 `fx.exit` / `fx.lock`（中文「出口 / 锁定」，英文 `EXIT / LOCK`）；帮助页中文触屏说明补上「环境音」，模式小节标题改为「回路模式 / Run modes」。新增 E2E「帮助页 / 回放中切换语言后返回界面与种子输入同步」（E2E 共 **20 项**）与字符串断言（单元测试 214 项通过）。

### Changed

- **求解器路径回放对照测试（路线图 D9）**：`tests/solver.test.ts` 新增对照用例，将 `solveFloor` 对 4 个种子 × 5 个生成扇区（3 / 4 / 6 / 8 / 10）、2 张教学图与 6 张试炼（清空动态敌人后的静态模型）返回的路径交给真实 `applyAction` 逐步执行，校验到达 `floorClear`、`integrityLost === minHpLoss`、`steps === path.length`、`shardsCollected === shardsTotal` 且 `floorLog[0]` 一致（单元测试共 **221 项**）。
- **对比度可访问性（路线图 C7）**：`styles.css` 新增 `@media (prefers-contrast: more)`，系统高对比偏好下无需开启设置开关即自动套用黑底白字高对比变量、移除网格背景，并为游戏棋盘 `#board` 与标题页演示棋盘 `#hero-board-canvas` 加上对比度滤镜；`body.high-contrast` 的滤镜选择器同步扩展覆盖 `#hero-board-canvas`，设置里的「高对比配色」在标题页演示棋盘同样生效。纸面辅助文字 `--ink-soft` 加深为 `#4b544b`、`--ink-faint` 加深为 `#5a635a`，在 `--paper` / `--paper-2` 上对比度均 ≥ 4.5:1（WCAG AA）。设置面板「高对比配色」说明（中英文）注明系统的高对比偏好始终生效。E2E 新增 prefers-contrast 与辅助文字对比度用例并补充演示棋盘滤镜断言（E2E 共 **21 项**）；`play.html` 250.8 KB（体积预算 3/3 通过）；刷新 `docs/screenshots/`。
- **教学层同步到 CLI 与平衡报告（路线图 D7）**：新增 `core/tutorial.ts` 的 `resolveFloor(seed, floorNumber)`（第 1–2 层返回固定教学图、第 3 层起调用 `generateFloor`），`rules.ts` 的 `buildFloorFor`、`core/floor-view.ts` 与 `core/simulate.ts` 共用同一楼层解析。`npm run floor` 默认展示每日 / 自由模式实际游玩的楼层，第 1–2 扇区在「来源」一行标注「教学层 01 · 闸门与干扰区」/「教学层 02 · 翻转与故障体（每日 / 自由模式固定图，所有种子相同）」，并新增 `--raw` 跳过教学层强制预览生成器原图；`npm run report` 的第 1–2 层改按固定教学图统计并在参数摘要中注明（第 3 层起仍按种子生成），默认 30 种子 × 6 层基线失血样本 8.3% → 7.8%、平均步数 14.9 → 15.0 → 29.9、平均翻转 0.2 → 0.0 → 1.3。新增 `resolveFloor`、教学层楼层预览与 `raw` 跳过用例并更新模拟断言（单元测试共 **216 项**）；`play.html` 249.1 KB（体积预算 3/3 通过）。

## [0.5.0] - 2026-12-24

### Added

- **PWA 与离线可玩（路线图 C4）**：`public/` 新增 `manifest.webmanifest`（`PARITY//01 · 零一回路`、`short_name: PARITY//01`、相对 `start_url / scope: './'`、`display: standalone`、`background_color / theme_color: #eaece4`、SVG + 192 + 512 + maskable 512 图标）以及全新的 0/1 印刷标 `favicon.svg` 与 `icon-192.png` / `icon-512.png` / `icon-maskable-512.png` / `apple-touch-icon.png`；`index.html` 增加 manifest 与 apple-touch-icon 链接。`scripts/make-sw.mjs` 在单文件构建后扫描 `dist/`（排除 `sw.js`、`play.html` 及单文件模式不再引用的 `assets/`），按内容哈希生成 `parity01-<hash>` 缓存与 8 项预缓存列表（`./`、`index.html`、manifest、图标）的 `dist/sw.js`：install 预缓存并 `skipWaiting`，activate 清理旧缓存并 `clients.claim`，导航请求 network-first 回退缓存 `index.html`，静态资源 cache-first；`npm run build` 追加该步骤。`src/main.ts` 仅在生产环境 http(s) 下注册 `./sw.js`（开发与 `file://` 单文件不注册、失败静默）。新增桌面 E2E「manifest + Service Worker 断网刷新仍可游玩」（E2E 共 **19 项**）；单元测试 214 项通过；`play.html` 248.4 KB（体积预算 3/3 通过）。
- **结算页、回放与分享文案双语（路线图 C3 第 3 步，C3 完成）**：结算页全部静态标记接入 `data-i18n*`（今日评级 / 本次步数 / 本次翻转 / 最少步数 / 最少翻转 / 新纪录 / 最终得分 / 六项统计标签 / 重放本局 / 复制战绩 / 返回标题），`App.showResult()` 经 `t()` 生成标题（Trial cleared / Run stable / Trial aborted / Signal lost）、副标题、评级拆解、每层芯片 title / aria、新成就徽章（名称与描述取 `nameEn / descriptionEn`）、试炼最佳记录、种子与模块行及「再试一次 / 再来一局」按钮；结算页切换语言会即时重新渲染。回放控制条静态标签与 `updateReplayControls()`（`Step X / N`、`Start · Trial`、播放 / 暂停 / 重播与 aria）本地化，`formatReplayFrame(frame, lang = 'zh')` 支持英文动作 / 扇区 / 模块名，回放中切换语言即时刷新。`formatGradeDetail(rating, lang = 'zh')` 与 `buildShareText(state, lang = 'zh')`、`formatModuleList(modules, lang)` 支持英文；复制战绩按钮 `Copied / Copy failed` 与 toast 双语。`Renderer.setLanguage(lang)` 本地化八种棋盘浮字（`fx.teleport / linked / exitOpen / buffer / kill / split / fizzle / block`），标题页实时演示步进时也会触发粒子与浮字。新增约 120 个 `result.* / replay.* / rating.* / share.* / fx.*` 文案键；单元测试共 **214 项**，E2E 增至 **18 项**（新增英文试炼结算 / 复制 / 回放控制条用例）；`play.html` 248.0 KB（体积预算 3/3 通过）。
- **游戏界面双语（路线图 C3 第 2 步）**：`#screen-game` 静态文案全部接入 `data-i18n*`（HUD 标签、退出按钮、模块面板、触屏方向键 aria、NEXT 卡片、本局记录、侧栏 11 条图例与形状编码、键盘提示）；`App` 的游戏内动态文案全部走 `t()`——`updateGameUi`（模式 / 扇区 / 主题 / 完整度 aria / 翻转 / 模块列表 / 棋盘 `aria-label`）、清层面板（拆出 `updateClearOverlayText`）、模块三选一选项与 aria、阻挡 / 出口锁定 / 解锁提示、种子与无法续玩 toast、教学 / 试炼横幅。游戏中切换语言会即时刷新 HUD、清层与模块面板文案。`ModuleDef` 新增 `nameEn` / `descriptionEn`、`formatModuleList(modules, lang = 'zh')`，`TutorialDef` 新增 `titleEn` / `briefEn`，`SectorTheme` 新增 `nameEn`（深空 Deep Space / 紫晶 Violet / 翡翠 Emerald / 熔金 Copper）。`play.html` 242.9 KB（体积预算 3/3 通过：JS 90% / 88%、CSS 89% / 86%、单文件 93% / 91%）；现有单元测试补充英文字段与插值断言（共 213 项），E2E 16 项。结算页、回放控制条与步骤文案、分享 / 评级文案、渲染器浮字留待 C3 第 3 步。
- **英文界面与语言切换（路线图 C3 第 1 步）**：新增 `src/content/strings.ts`（zh / en 字典、带 `{var}` 插值的 `t()`、`resolveLanguage` / `htmlLang` / `nextLanguage` / `localized` / `isLanguagePreference`）与 `src/ui/i18n.ts`（把 `data-i18n` / `data-i18n-html` / `data-i18n-aria` / `data-i18n-placeholder` / `data-i18n-title` 应用到当前语言）。`Settings` 新增 `language: 'auto' | 'zh' | 'en'`（默认 `auto`：按 `navigator.languages` 自动选择，`zh*` 用中文、其余默认英文；`normalizeSave` 校验并兼容旧存档）。顶栏新增语言按钮 `#lang-btn`（中文界面显示 `EN`，英文界面显示 `中文`），切换后持久化明确语言并同步 `<html lang>`、`document.title`、静态文案与标题页动态内容。
- **双语范围（第 1 步）**：顶栏、标题页（含 14 天日历日期与 aria-label、试炼卡片、成就卡片、继续上局摘要）、帮助页全部说明、设置与退出确认弹窗、音效开关提示；`TrialDef` 新增 `nameEn` / `briefEn`、`AchievementDef` 新增 `nameEn` / `descriptionEn`，`formatMonthDay` / `formatDayLabel` 支持英文月份缩写。移动端英文顶栏自动折成两行（中文仍单行）避免横向溢出。游戏内 HUD / 提示 / 清层与模块选择、结算页、分享与回放文案、核心模块 / 评级 / 教学名称仍为中文，留待 C3 第 2–3 步。
- **体积预算与测试**：为容纳 zh / en 双语字典，`scripts/size-budget.json` 显式上调至 JS 160 / 52 KB、CSS 56 / 12 KB、单文件 `play.html` 260 / 74 KB（当前约 85% / 89% / 89% 与 84% / 86% / 87%）。新增 `tests/strings.test.ts` 2 项（语言解析、插值与偏好校验），更新进度 / 存档 / 每日 / 试炼 / 成就断言；覆盖率采集纳入 `src/content/**`；Playwright 配置固定 `locale: 'zh-CN'` 并为非中文浏览器新增语言默认与切换持久化用例（E2E 16 项）；单元测试共 **213 项**。
- **手作教学层（路线图 A6）**：每日与自由模式的前 2 个扇区改为固定 9×9 教学图，第 3 扇区起才按种子程序化生成——第 1 扇区「闸门与干扰区」引入落点形态、闸门、干扰区与校验位（无敌人），第 2 扇区「翻转与故障体」练习原地翻转并首次面对故障体（以相同形态走入击破）。新增 `src/core/tutorial.ts`（`TUTORIAL_FLOORS`、`tutorialForFloor`、`tutorialFloorFor`），并抽出 `src/core/floor-map.ts` 的 `buildFloorFromMap` 作为试炼与教学层共用的地图 DSL 解析器；`createRun` 与 `advanceFloor` 经 `buildFloorFor` 取层，试炼模式不受影响。两张教学图均零失血可解，且第 2 层最优路径必须使用一次原地翻转；进场横幅对教学层显示 `TUTORIAL 01 · 闸门与干扰区` / `TUTORIAL 02 · 翻转与故障体`；帮助页、README 与架构文档同步说明。
- **测试与文档**：新增 `tests/tutorial.test.ts` 6 项；更新生成器（前两层固定教学图、第 3 层起按种子生成）、续玩（出口校验坐标避开教学图出口）与桌面 E2E（每日 6 层校验位总数 `15/15`）；单元测试共 **211 项**，E2E 15 项。
- **可选环境音（路线图 E3）**：新增 `src/audio/ambient-music.ts`——`AmbientMusic` 使用独立 `AudioContext` 与主增益合成的低频氛围音垫（4 声部 × 正弦 / 三角主振荡器 + 失谐 ±5 音分副振荡器、420 Hz 低通、0.045 Hz 慢速扫频 LFO），并导出纯函数 `ambientChord(theme)` 为四组扇区主题提供不同和弦（深空 A / 紫晶 B♭ / 翡翠 G / 熔金 C，30–220 Hz）。默认关闭，与音效开关互不影响；首次用户手势后创建上下文并淡入至低音量（0.05），关闭时 0.6s 淡出并挂起上下文；随扇区 / 试炼主题 0.8s 平滑滑向新和弦，返回标题恢复深空。
- **设置与存档**：`Settings` 新增 `ambient: boolean`（默认 `false`，`normalizeSave` 校验非布尔值并兼容旧存档）；设置面板新增「环境音」开关行；`App.unlockAudio()` 统一在首次手势与各按钮点击时解锁音效与环境音，`applySettings` 同步 `AmbientMusic.setEnabled`，`updateGameUi` / `showTitle` 同步主题和弦。
- **测试**：新增 `tests/ambient-music.test.ts` 3 项；更新进度 / 存档设置归一化断言与桌面设置面板 E2E（验证环境音默认关闭、可与音效独立开关并持久化）；单元测试共 **205 项**，E2E 15 项。
- **试炼模式（路线图 E2）**：新增 `src/core/trials.ts`——5 张手作小地图（双闸初试 7×7、干扰回廊 7×7、相位跃迁 7×7、联动闸室 9×9、零一终局 9×9），自带地图 DSL 解析器（支持全部图块字符并校验地图）与各自固定种子 / 扇区主题。`Mode` 新增 `'trial'`，`RunState` 新增 `trialId`；`createRun({ mode: 'trial', trialId })` 直接构建手作楼层（单层目标、无强化模块）；`trialFlipsUsed` 统计原地翻转，`runTheme` 按试炼主题（或楼层扇区）选择色板。
- **成绩记录与界面**：`Progress` 新增 `trials: Partial<Record<TrialId, TrialRecord>>`，仅通关时按最少值更新 `bestSteps` / `bestFlips`，`normalizeSave` 逐字段校验并兼容旧存档。标题页底部新增「试炼模式」区域（5 张卡片：名称、简介、本地最佳成绩、开始试炼 / 再次挑战）；游戏 HUD 显示「试炼模式」胶囊与 `试炼 0N · 名称`，清层横幅为 `TRIAL CLEAR · 试炼完成`；结算页新增 `#result-trial`（本次 / 最少步数与翻转 +「新纪录」标记）、隐藏种子与模块行、按钮变为「再试一次」。
- **流程适配**：试炼支持刷新续玩（`normalizeRunState` 校验 `trial` / `trialId`，旧快照缺少 `trialId` 按 `null` 兼容）、只读回放（`replayRun` 传入 `trialId`，步骤文案含「起点 · 试炼」「试炼完成」「试炼通过 · 结算」「试炼中断」）与战绩分享；成就判定中 `first-stable` 仅限每日通关（试炼不计入），无伤 / 零翻转清层等通用成就正常计入。
- **体积预算**：因试炼模式新增内容，显式上调 `scripts/size-budget.json` 至 JS 120 / 38 KB、CSS 56 / 12 KB、单文件 `play.html` 220 / 62 KB；当前 198.8 KB（gzip 53.3 KB），三项约 90% / 89% / 90%。
- **测试**：新增 `tests/trials.test.ts` 12 项（元数据、全部图块解析与异常地图、建局、主题与翻转统计、5 关真实可通关、回放 / 分享、最佳成绩合并与归一化、续玩校验、成就边界）；单元测试共 **202 项**；Playwright 新增试炼通关并记录最佳步数 / 翻转的桌面 E2E（共 15 项）。
- **一次性压力板与联动闸门（路线图 A5）**：新增 `plate` 压力板与 `shutter` 联动闸门图块（`Tile.linkId`、`pressed` / `open`）。落入压力板（移动或原地翻转皆可）即永久按下并永久升起同编号的全部联动闸门；关闭的联动闸门挡住玩家与故障体并阻挡哨兵视线，开启后可通行、可透视。压力板与闸门按编号配对：第 3–5 层 1 组（1 块压力板 + 2 扇闸门）、第 6 层起 2 组，第 1–2 层不变。
- **规则、求解器与生成器**：`previewMove` 新增 `pressesPlate` / `opensLinkId` 与 `blocked` 原因 `shutter`；新增 `platePressed` 事件；`solveFloor` 状态编码加入联动闸门位掩码（最多 ×4 状态）并处理移动 / 原地翻转触发；生成器在贴墙位置放置闸门并校验 30 种子 × 6 层零兜底全部可解。
- **表现与同步**：压力板绘制为圆角底座 + 内垫 + 向下箭头与编号（按下后点亮脉动），联动闸门关闭时绘制三道卷帘叶片 + 编号圆徽、开启后叶片收起留虚线导轨；下一步将踩下未按下的压力板时，压力板与同编号关闭闸门以联动色（`COLORS.linked` / `--linked` `#9fc2ff`）描边并用虚线相连；新增 `plate` 音效与「联动开启」飘字 / 粒子；图例、帮助页、README、架构文档、`npm run floor`（`L/M/K/N/k/n` 字符与压力板 / 联动闸门统计）、`npm run report`（压力板列）同步。
- **测试**：`tests/rules.test.ts` 新增 8 项压力板 / 联动闸门规则测试，`tests/solver.test.ts` 新增 5 项求解器测试，生成器 / 续玩 / 楼层预览 / 模拟测试补充配对、字段校验、字符与报告列断言；单元测试共 **189 项**；E2E 规划器 `stateKey` 同步记录压力板 / 闸门状态（共 14 项）。
- **成就系统（路线图 B5）**：新增 `src/core/achievements.ts`，提供 8 项本地成就（初次稳定、一尘不染、零翻转、故障克星、七日不断、深潜者、S 级回路、钢铁回路）与纯函数 `earnedAchievements(progress, state)`；阈值集中在 `BALANCE.achievements`（累计击破 20、连续 7 天、自由第 7 扇区）。零翻转清层按 `floorLog[].steps` 把 `actions` 切分为每层片段并检查不含 `wait`；钢铁回路要求每日 6 层全部无伤。
- **存档与界面**：`Progress` 新增 `bestFreeFloor`、`totalKills`、`achievements`；`applyRunResult` 累计计数并幂等追加新解锁成就，`normalizeSave` 对成就 id 做白名单过滤去重并兼容旧存档。标题页新增可折叠「成就」卡片（`#achievements`，摘要显示 N / 8 已解锁，展开为 8 项徽章，已解锁高亮），结算页在评级下方展示本局新解锁徽章（`#result-achievements`）。
- **测试**：新增 `tests/achievements.test.ts` 8 项，`tests/progress.test.ts` 与 `tests/storage.test.ts` 覆盖新字段归一化与读写往返；单元测试共 **176 项**；Playwright 每日通关用例补充新解锁徽章、存档 `achievements` / `totalKills` 与标题页成就卡片断言（旧存档兼容显示 0 / 8），共 14 项。
- **构建体积预算（路线图 D5）**：新增 `src/core/size-budget.ts`（`evaluateSizeBudget` / `formatSizeReport` / `formatBytes`）、CLI `scripts/size-check.ts` 与预算配置 `scripts/size-budget.json`。`npm run size`（支持 `--budget <文件>` 临时覆盖）测量 `dist/assets/*.js`、`*.css` 与 `dist/play.html` 的原始大小与 gzip 大小，按预算逐项显示占比，超出时列出差值并以退出码 1 结束；CI 的 `build` 检查在 `npm run build` 后自动运行 `npm run size`，超限会阻断合并。
- **体积基线**：JS 94.3 KB / gzip 29.1 KB（预算 110 / 34 KB，86% / 86%）、CSS 46.7 KB / gzip 9.9 KB（预算 52 / 12 KB，90% / 82%）、单文件 `play.html` 178.2 KB / gzip 48.4 KB（预算 200 / 56 KB，89% / 86%）；累计 gzip 87.4 KB（随 B5 成就系统更新）。
- **测试**：新增 `tests/size-budget.test.ts` 5 项（字节格式化、通过摘要、原始与 gzip 双超限、仅 gzip 超限、缺失 / 重复测量与非法预算报错）；单元测试共 **168 项**。
- **扇区主题变体与视觉打磨（路线图 E1）**：新增 `src/core/sector-theme.ts`，每 3 层循环切换 4 组扇区主题——深空 SPACE（点阵）、紫晶 VIOLET（斜纹）、翡翠 EMERALD（菱形网格）、熔金 COPPER（同心环）。棋盘帧板渐变、四角强调色角标、主题色氛围辉光与背景纹理、墙面 / 地板染色随主题变化，0 / 1 / 危险 / 出口 / 传送门语义色保持不变。
- **主题联动 UI**：游戏 HUD 新增主题标签（`#game-theme`，如「紫晶 · VIOLET」），进场横幅追加主题代码；`body[data-sector-theme]` 驱动 `--theme-accent`，用于页面氛围光（`body::before`）、棋盘外框描边与辉光、主题标签、横幅与侧栏面板标题强调条；标题页恢复默认深空蓝。全页背景新增轻微 CRT 扫描线纹理（`body::after`），自由模式卡片补齐顶边渐饰线，面板增加内高光与投影。
- **测试**：新增 `tests/sector-theme.test.ts` 3 项（每 3 层切换与 4 档循环、非法层数钳制、色板互异与 RGB 一致性）；单元测试共 **163 项**；E2E 每日通关用例补充第 1–3 层「深空 · SPACE」→ 第 4–6 层「紫晶 · VIOLET」及 `data-sector-theme` 断言（共 14 项）。
- **相位传送门（路线图 A4）**：新增成对单向图块 `portal`（`Tile.role: 'entry' | 'exit'`、`pairId`，入口带开启形态 `parity`）。落入（移动或原地翻转）后的新形态与入口同号时立刻传送到同对出口格，形态不变、不额外耗步，产生 `teleport` 事件；错号停在入口格（等同地板），原地翻转凑成同号也可开启；出口格可安全站立、不再反向传送；出口被敌人占据时传送取消。传送后继续按最终所在格结算拾取与出口。分裂体子体不会生在传送门格；传送门不阻挡哨兵视线。`previewMove` 新增 `teleports` / `teleportTo`。
- **传送门生成与求解**：第 2–5 层 1 对、第 6 层起 2 对（第 1 层不出现）；入口 / 出口距起点与出口格 ≥ 2、与其他传送门间隔 ≥ 2，入口与出口优先相距 ≥ 4（退而求其次 3 / 2），入口形态随机，放不下则整层重试。`solveFloor` 把踏入开启入口的落点改写为配对出口（原地翻转同样处理），不新增状态维度；30 种子 × 6 层零兜底全部可解。
- **传送门表现与同步**：入口沿用 0 圆 / 1 棱形状编码（显示形态号与旋转涡弧），出口为紫色虚线环 + 四向向外箭头与中心点，下缘圆点表示配对编号；下一步会传送时入口与出口同时紫色描边并以虚线相连；`teleport` 事件带紫色扩散环、粒子、「传送」飘字与 `teleport` 音效。`--portal` / `--portal-rgb` 主题变量与 `COLORS.portal` 同步（含高对比配色）。侧栏与帮助页图例、README、`npm run floor`（`2→3`、`4→5` 与「传送门 N 对」统计）、`npm run report`（新增传送门列）与续玩校验（`role` / `pairId` / 入口形态号）同步。
- **测试**：`tests/rules.test.ts` 新增 7 项传送门规则测试，`tests/solver.test.ts` 新增 4 项求解器测试，`tests/resume.test.ts` 新增传送门快照往返与非法字段用例，生成器 / 楼层预览 / 模拟测试补充传送门数量、配对与报告列断言；`tests/replay.test.ts` 的每日通关 / 失败铺路改用 `e2e/helpers.ts` 的敌人感知 A* 与 BFS 速死规划器；单元测试共 **160 项**。平衡基线更新：可解率 100%、兜底 0、失血样本 6.7%、第 1→6 层平均步数 14.9→28.0、平均翻转 0.2→1.4、平均失血 0.00→0.23。
- **色弱友好图案编码（路线图 C2）**：闸门、干扰区、电容格、故障体在 0/1 数字与颜色之外新增形状编码，形态 0 偏圆、形态 1 偏棱——闸门 0 为圆形舱门（左右闩线）、1 为切角方棱门（上下闩线）；干扰区 0 为圆角框 + `/` 斜纹、1 为切角框 + `\` 斜纹（条纹对比度提高）；电容格 0 为圆形电池、1 为菱形电池，已充能空壳保留对应轮廓并加斜线；故障体 0 为圆环体、1 为旋转 8 角尖刺星。侧栏图例与帮助页图例并排展示 0 / 1 两种形状样本并新增「形状编码」说明，帮助页逐条解释各元素形状差异；README 与架构文档同步。
- **楼层可视化脚本（路线图 D3）**：新增纯函数模块 `src/core/floor-view.ts`（`renderFloorAscii` / `formatPath` / `renderFloorView`）与 CLI `scripts/floor-view.ts`，`npm run floor -- --seed 123 --floor 4` 在终端打印指定种子的 ASCII 楼层地图（字符与测试地图 DSL 一致）、图例、图块与敌人统计，以及 `solveFloor` 的可解性结果（可解 / 不可解、最小失血、路径步数：移动 / 原地翻转、方向序列）。`--seed` 支持非负 32 位整数或 1–7 位 36 进制种子码（`000003F` ≡ `123`），`--floor` 为 1–999 的整数（默认种子 1 / 扇区 1）；`--help` 打印用法，非法参数退出码 1。
- **测试**：新增 `tests/floor-view.test.ts` 6 项（全部字符渲染、空洞与已收集物品、路径箭头、4 层预览确定性与统计、10 层 13×13 与分裂体统计、不可解预算分支）；单元测试共 **148 项**。
- **操作记录与回放（路线图 B4）**：`RunState` 新增 `actions: Action[]`（按顺序记录整局所有被接受的操作，被阻挡的尝试不记录；清层与致命一击的那一手也会记录）与 `modulePicks: (ModuleId | null)[]`（索引 0 对应第 1 层清除后实际装配的模块，未选择或非法选项记 `null`，终层胜利不追加）。`applyAction` 与 `advanceFloor` 自动维护这两个字段，输入状态保持不可变。
- **只读回放引擎**：新增纯函数模块 `src/core/replay.ts`——`replayRun(run)` 从种子、`actions` 与 `modulePicks` 重新运行 `createRun` → `applyAction` → `advanceFloor`，逐帧返回 `{ kind: 'start' | 'action' | 'advance', action, module, state, events }`，跳过已失效动作并忽略结束后多余动作；`formatReplayFrame(frame)` 输出中文步骤说明（起点 / 移动 / 原地翻转 / 进入扇区并装配模块 / 清层 / 信号中断 / 回路稳定）。不修改源状态、不读写存档。
- **结算页「重放本局」**：结算页新增「重放本局」按钮（`#btn-watch-replay`），只读复用棋盘、HUD 与渲染器逐步重现整局。回放视图的模式胶囊显示「回放 · 每日回路 / 自由回路」，棋盘下方 `#replay-bar` 提供步数计数（第 X / N 步）、当前步骤说明、进度滑块、上一步 / 播放-暂停（末帧变为「重播」）/ 下一步 / 退出回放；键盘 `← →` 切换步骤、`Space` 播放 / 暂停、`Enter` 或点按棋盘下一步、`Esc` 退出回放；自动播放每步 420ms 并播放对应粒子与事件音效；回放期间隐藏触屏方向键与退出本局按钮，不写 `parity01.run.v1` 也不改动存档。打开帮助 / 设置会暂停自动播放。
- **续玩兼容**：`normalizeRunState` 校验 `actions`（仅合法操作名）与 `modulePicks`（`null` 或合法模块 id）；旧版本快照缺少这两个字段时按空数组补齐，不影响续玩。
- **文档与帮助**：帮助页「操作」、README 新增「回放」小节与操作表行，并同步更新构建体积与测试计数；架构文档补充数据模型、回放流程与测试说明。
- **测试**：新增 `tests/replay.test.ts`（9 项：操作日志记录、模块选择记录、完整每日通关逐帧重放并与终态一致、失败局重放、自由模式进行中重放、跳过失效动作与忽略多余动作、步骤文案），`tests/resume.test.ts` 补充回放日志校验与旧快照兼容；单元测试共 **142 项**。Playwright 桌面 E2E 在每日 6 层通关中补充回放验证（步进、键盘、自动播放暂停、滑块到末帧的分数 / 步数 / 模块一致、只读不改存档），失败结算用例补充回放验证（共 14 项）。

### Changed

- **视觉再设计：印刷海报风与标题页实时演示棋盘（路线图 E5）**：把界面从暗色操作手册改为冷调浅纸底 `#EAECE4`（叠加 32px 淡墨网格）、墨黑 2px 边框、蓝 `#1F3FE0` / 橙 `#FF5A2B` 双强调色、纸色实心主按钮与硬边偏移阴影（仅画框 / 弹层 / 结算卡 / 对话框）；中文标题与标语改用宋体栈（Songti / SimSun）、`Bahnschrift` 保留给品牌字标与数字、系统无衬线负责正文与控件；移除装饰性眉题（`.mode-kicker` 除清层 / 结算印章外全部隐藏）、按钮 `→` 箭头、规则条序号与圆角卡片套件，结算统计改为印刷表格。纸面语义色改为同色相深墨值（0 `#07857B`、1 `#BF650A`、危险 `#D22A52`、出口 `#4A8210`、传送门 `#6642D8`、联动 `#2857C7`），暗色 NEXT 面板使用 `--zero-bright / --one-bright` 亮色原值，高对比模式整体反转为黑底白线。标题页新增**实时演示棋盘**：`App` 用第二个 `Renderer` 绑定 `#hero-board-canvas`，以真实规则按 `solveFloor` 求出的 9 步路径循环演示试炼 01「双闸初试」，离开标题页 / 打开帮助即停，减少动态效果下只显示静态首帧；「试玩这一关 / Play this trial」按钮直接开局该试炼（新增 `title.preview.*` 中英文案）。`FONT_DISPLAY` 回到 Bahnschrift；CSS 45.9 KB、JS 143.4 KB、`play.html` 238.3 KB（预算 3/3 通过），刷新 `docs/screenshots/` 5 张截图；离线 E2E 背景色断言更新为 `rgb(234, 236, 228)`，新增实时演示入口 E2E（共 17 项）；单元测试 213 项通过。
- **视觉系统重做（去模板化与统一字体层级）**：重写 `src/styles.css`，把原先 38 种零散字号（8px–58px 之间大量 8.5 / 9.5 / 10.5 / 11.5 / 12.5 / 13.5px 及 8 个不同 clamp）收敛为 9 级 token——`--text-xs 12px`、`--text-sm 13px`、`--text-base 15px`、`--text-lg 18px`、`--text-xl 22px`、`--text-2xl 28px` 与 `--text-title` / `--text-num` / `--text-hero` 三个视口收敛展示字号；正文与标题统一为系统 UI 无衬线字（`--font-display` 与 `--font-body` 同栈），等宽字体只用于数值 / 种子 / 按键，Bahnschrift 仅用于品牌字标与 `.logo`，Canvas 字体栈（`render/theme.ts` 的 `FONT_DISPLAY`）同步。配色改为暖炭色底 `#121410` + 扁平表面 `#191c17` / `#22261f` + 1px 细线 + 暖纸色文字 `#ece8dc`，主按钮改为暖纸色实心块；移除玻璃模糊 `backdrop-filter`、面板 / 按钮渐变与发光阴影、CRT 扫描线、巨型描边 `0/1` 背景字、胶囊按钮 / 标签与多余的卡片饰条，卡片内统计行改为细线分隔。语义色（0 / 1 / 危险 / 出口 / 传送门 / 联动）与高对比、减少动态模式保持不变。`render/ambient.ts` 不再由 `App` 实例化（`#ambient` 隐藏、无后台动画），扇区主题强调色仅用于棋盘外框、主题标签与面板标题竖条。CSS 50.0 → 44.4 KB，JS 144.6 → 141.3 KB，`play.html` 234.1 KB（预算 3/3 通过）；刷新 `docs/screenshots/` 5 张截图，更新离线 E2E 的 `body` 背景色断言；单元测试 213 项、E2E 16 项通过。

## [0.4.0] - 2026-12-21

### Added

- **设置面板（路线图 C1）**：顶栏新增「设置」按钮与模态面板，集中管理「音效」「减少动态效果」「高对比配色」三项开关，切换立即生效并持久化到 `settings`（`sound` / `reducedMotion` / `highContrast`）；`normalizeSave` 兼容缺少新字段的旧存档并拒绝非布尔值；顶栏「音效 开 / 关」按钮与设置面板双向同步。
- **减少动态效果与高对比配色**：`AmbientBackground` 与 `Renderer` 支持运行时强制减少动态效果（与系统 `prefers-reduced-motion` 取或），开启后立即停止背景漂移、震屏与界面过渡；高对比模式通过 `body.high-contrast` 加深背景、提亮文字 / 形态色 / 边框并增强棋盘对比度。
- **测试**：`tests/progress.test.ts` 新增设置默认值与非法值归一化用例、`tests/storage.test.ts` 覆盖新字段往返；单元测试共 **132 项**；Playwright 桌面 E2E 新增设置面板即时生效、持久化与关闭用例（共 14 项）。
- **分裂体（路线图 A3）**：新增 `splitter` 敌人（固定不动的双叶核心，第 7–9 层各 1 个、第 10 层起 2 个，`id` 从 3000 起）。以相同形态走入击破 +60 分（猎手协议同样 +20）；击破后按「上、右、下、左」固定顺序在相邻可落脚格生成两只形态相反的故障体（先 0 后 1，`id` 从 `max(3000, 现有最大 id) + 1` 递增），可用格不足时尽量生成、0 个则直接湮灭；可落脚格排除墙、void、闸门、出口、其他敌人与玩家（玩家刚离开的旧格可以使用）。新生成的故障体当回合不行动，下一回合才进入敌人阶段。
- **分裂体表现与统计**：新增 `enemiesSpawned` 事件与 `split` 音效；渲染器绘制双叶圆形身体、击破后触发「分裂 / 湮灭」飘字、扩散环与粒子；侧栏图例、帮助页、README、`npm run report`（新增分裂体列）同步。
- **测试**：`tests/rules.test.ts` 新增 6 项分裂体测试、`tests/generator.test.ts` 新增深层 7–10 层敌人数量与可解性用例、`tests/resume.test.ts` 验证续玩快照接受 `splitter`、`tests/simulate.test.ts` 验证分裂体均值；单元测试共 **131 项**，E2E 13 项。
- **每日记录日历（路线图 B2）**：标题页每日回路卡片新增「每日记录 · 最近 14 天」可折叠小方格日历，读取 `progress.dailyBest` 以 7×2 网格显示最近 14 天（含今天）的完成情况——已通关显示当日最佳分数（黄绿高亮），未通关显示 `—`，今天以青色描边标示（尚未挑战显示「待挑战」），摘要行显示「完成 N 天」。新增纯函数 `dailyCalendar(dailyBest, today, days)`、`dayKeyFromNumber` 与 `shiftDayKey`（`src/core/daily.ts`），支持跨月 / 跨年与 1–60 天窗口钳制；每个格子带 `data-day`、`data-completed`、`aria-current="date"` 与「日期 · 分数 / 未完成」的 `aria-label`。
- **测试**：`tests/daily.test.ts` 新增 4 项（日期换算、14 天窗口、跨年与钳制、非法分数），单元测试共 **123 项**；Playwright 桌面 E2E 新增「标题页 14 天日历」用例（共 13 项），并在每日通关返回标题与移动端展开日历无横向溢出中一并校验。

## [0.3.1] - 2026-12-20

### Added

- **单文件离线版 `play.html`**：`npm run build` 在 Vite 构建后运行 `scripts/make-standalone.mjs`，移除 `#file-redirect`、把构建后的 JS / CSS 与 base64 图标内联为约 133 KB（gzip 38 KB）的自包含 HTML，同时写出 `dist/index.html`、`dist/play.html` 与仓库根目录 `play.html`。可直接双击离线游玩，存档写入 `localStorage`；Release zip 解压后双击 `index.html` 或 `play.html` 同样可用。

### Fixed

- **修复直接打开 `index.html` 只有无样式裸 HTML 的问题**：根目录 `index.html` 是 Vite 源码入口，`file://` 下浏览器会拦截 `/src/main.ts` 模块脚本与样式；现在它在 `file://` 下自动跳转到 `play.html`。`dist/index.html` 在构建后已是内联单文件，不再依赖外部资源加载。
- 清理 README 项目结构中重复的 `modules.ts` 行。

### Changed

- `npm run build` 现在包含 `node scripts/make-standalone.mjs`；根目录 `play.html` 视为生成物（`.gitattributes` 标记 `linguist-generated -diff`，`.prettierignore` 忽略），每次构建自动更新。
- Playwright E2E 新增 1 项（共 12 项）：通过 `file://` 打开 `dist/play.html` 验证离线可玩与零控制台报错，并验证根目录 `index.html` 自动跳转到 `play.html`。
- Playwright 默认单测超时 180s → 300s，降低本机高负载时每日 6 层真实键盘用例的偶发超时（CI 上通常约 1 分钟）。

## [0.3.0] - 2026-12-19

### Added

- **平衡模拟报告（路线图 D2）**：新增纯函数 `src/core/simulate.ts`（`runBalanceSimulation`、`renderBalanceReport`）与 CLI `scripts/balance-report.ts`；`npm run report` 默认对 30 个确定性种子 × 6 层（`--seeds` / `--floors` / `--base-seed` 可调，`--out` 可写入文件）统计每层平均内墙 / 闸门 / 干扰格 / 电容 / 故障体 / 哨兵 / 校验位 / 数据核、可解率、静态失血样本占比、平均失血 / 步数 / 翻转，并识别兜底楼层。基线结果：180 样本可解率 100%、兜底 0、失血样本 3.3%，平均步数 14.9 → 31.4、平均翻转 0.2 → 0.9。
- **测试**：新增 `tests/simulate.test.ts`（4 项：确定性、早期楼层可解且 0 兜底与按层平均配置、参数钳制、Markdown 报告结构与行数；describe 级 30s 超时），单元测试共 **119 项**。
- **续玩存档（路线图 B3）**：新增 `src/core/resume.ts`（`normalizeRunState` 逐字段校验版本、模式、日期、计数、模块、楼层记录、棋盘/图块、玩家、敌人、物品、出口与阶段；`isResumable` 判定自由模式始终可续、每日模式仅当天、已结束不可续）。`save/storage.ts` 新增 `loadRun` / `persistRun` / `clearRun`（独立键 `parity01.run.v1`）。开始新局、每次有效行动与进入下一层后同步保存快照；`gameOver / won`、进入结算或确认退出时清除。
- **标题页「继续上局」**：`#resume-card` 显示模式、扇区与当前得分（清层快照标注「扇区已清除」），点击恢复完整状态（含 HUD、形态与棋盘）；清层后刷新会重新打开清层面板并照常选择强化模块；隔天的每日快照会被清理。
- **测试**：新增 `tests/resume.test.ts`（校验、往返行为一致、`isResumable` 规则），`tests/storage.test.ts` 增加续玩快照读写 / 清除 / 容错测试（共 115 项单元测试）；Playwright 新增 2 项 E2E（行动中刷新恢复并经退出确认清除快照；清层后刷新恢复面板并选模块进入下一层），E2E 共 11 项。
- **每日评级（路线图 B1）**：新增纯函数 `src/core/rating.ts`。每日通关按「完整度（满 +2 / ≥半 +1）、数据核 ≥60%（+1）、步数 ≤ 预算（+1，预算 = `20 × 层数 + 3 × 可用校验位数`，每日 6 层 14 枚为 162 步）」给出 S/A/B/C；每层按「无伤 +2 / 损 1 点 +1、本层数据核 ≥50% +1」给出 S/A/B/C；`formatGradeDetail` 输出得分拆解。
- **按层统计**：`FloorState` 新增 `integrityLost`，`RunState` 新增 `floorLog: FloorRecord[]`；清层时记录每层步数、完整度损失、数据核与校验位收集数；缓冲核心吸收的伤害不计入损失。清层时同步追加记录，跨层保留。
- **评级展示与分享**：结算页在每日通关时显示评级徽章（S / A / B / C 分色）、拆解文本与每层评价芯片；「复制战绩」文本加入 `评级 X` 与 `每层评价 …` 行；自由模式与未通关不显示评级。结算与侧栏文案「击破故障体」统一为「击破敌人」。
- **测试**：新增 `tests/rating.test.ts`（10 项），`tests/rules.test.ts` 新增 4 项楼层记录/受损统计测试，`tests/share.test.ts` 增加评级与每层评价行断言，桌面 E2E 核对评级徽章、拆解与 6 个评价芯片（共 102 项单元测试）。
- **哨兵（路线图 A2）**：新增固定不动的炮台敌人 `sentinel`。与你同行或同列且中间没有墙 / void / 闸门时，若你回合结束的形态与它相同，被射击 −1 完整度（`hurt` / `absorbed` 事件支持 `source: 'sentinel'`，缓冲核心同样可吸收）；以相同形态走入即击破 +50 分，猎手协议同样 +20。第 4–6 层各 1 个、第 7 层起 2 个，确定性放置且距起点 ≥ 4、与其他敌人间隔 ≥ 2。
- **哨兵表现**：Canvas 绘制方形炮台、十字刻度与镜环；可击破时发光、相邻可击破显示准星框；当哨兵能在你的下一次行动后命中时绘制红色虚线预射线与闪烁警告环。图例、帮助页与 README 同步更新。
- **测试**：`tests/rules.test.ts` 新增 7 项哨兵规则测试（视线工具、同行/同列射击、形态不匹配不射击、墙/闸门/斜向遮挡、同号击破与猎手加成、错号阻挡、缓冲吸收），`tests/modules.test.ts` 补充哨兵击破加成，`tests/generator.test.ts` 更新为分别校验故障体与哨兵数量（共 87 项单元测试）。

- **层间强化模块（路线图 A1）**：每清除一个扇区、进入下一扇区前，按 `seed + floorNumber` 确定性给出三个模块并三选一；整局持续生效，同类可叠加。`RunState` 新增 `modules`（已选模块）与 `bufferUsed`（本层缓冲核心是否已触发）。初始模块池（数值集中在 `core/balance.ts` 的 `BALANCE.modules`）：**稳压器**（完整度上限 +1）、**脉冲电容**（每扇区翻转次数 +1）、**数据贪婪**（每颗数据核额外 +10 分）、**猎手协议**（击破敌人额外 +20 分）、**缓冲核心**（每扇区首次受到的伤害 −1，最低 0）。新增纯函数模块 `src/core/modules.ts`（`MODULES`、`rollModuleChoices`、`maxIntegrityFor` / `startFlipsFor` / `moteValueFor` / `killValueFor` / `sentinelKillValueFor`、`formatModuleList`）；`advanceFloor(state, moduleChoice?)` 接受本层给出的三选一结果，求解器与生成器仍按基础数值校验可解性。
- **模块选择界面与展示**：清层面板在非最终层变为「选择强化模块」，棋盘内弹出三选一面板，支持鼠标 / 触屏点选、`← →` 切换焦点、`Enter` 确认与数字键 `1–3` 直接选择；游戏侧栏「本局记录」显示已装配模块，结算页与「复制战绩」文本同步展示；帮助页新增「强化模块」说明与图例。缓冲核心触发时新增 `absorbed` 事件，渲染器显示青色「缓冲」环与飘字、音效新增 `buffer` 提示音（`sfx.ts` 与 `renderer.ts` 已同步）。
- **测试**：新增 `tests/modules.test.ts` 与 `tests/rules.test.ts` 的模块规则用例（五类模块效果、叠加、未提供选项忽略、缓冲跨层重置与防致命一击、终层忽略选择、分享文本展示模块）。

### Changed

- 新增开发依赖 `tsx`（运行 TypeScript 脚本）；`tsconfig.json` 与 ESLint 纳入 `scripts/**/*.ts`；`package.json` 新增 `report` 脚本。
- `copyText` 为 `navigator.clipboard.writeText` 增加 800ms 超时，超时或失败时回退到 `execCommand('copy')`，避免复制按钮在剪贴板挂起时卡住（并行 E2E 暴露的稳定性问题）。
- Playwright 默认单测超时由 120s 调整为 180s，降低本地高负载时每日 6 层真实键盘用例的偶发超时。
- `hasLineOfSight(floor, from, to)` 作为纯函数从 `core/rules.ts` 导出，规则与渲染器共用同一判定。
- E2E 离线规划器 `e2e/helpers.ts` 支持模块流程：`buildDailyPlan` 返回每层三选一候选与选择，并在结算前应用对应模块；同时优化搜索（移动前用 `previewMove` 剪枝、精简状态键、加权 A*），让 6 层每日关卡在超时内稳定规划。桌面 E2E 通过方向键 + `Enter`、默认焦点 `Enter` 与数字键三种键盘路径完成模块选择，并核对 HUD、结算页的模块展示与最终分数。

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
