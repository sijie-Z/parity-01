# 架构设计

> 适用版本：v0.10.0（2027-01-03）

## 1. 目标与约束

PARITY//01 是一个「小但完整」的浏览器游戏，架构围绕五个目标：

1. **确定性**：同样的种子 + 同样的操作序列，永远得到完全相同的结果。每日回路与自定义种子都依赖这一点。
2. **纯核心**：规则、生成、计分、存档合并全部是可单测的纯 TypeScript，不引用 DOM、Canvas、时间或随机数。
3. **表现与规则解耦**：规则层只返回 `{ state, events }`；Canvas、粒子、震屏、音效、DOM 提示都消费事件流。
4. **零运行时依赖**：运行时只有浏览器 API；Vite、TypeScript、Vitest 都只是开发依赖。
5. **易扩展**：数值集中、内容边界清晰，方便每天做一个小而完整的增量。

非目标（至少 v0.1 阶段）：账号系统、后端服务、在线排行榜、实时对战、重型游戏引擎。

## 2. 分层与依赖方向

```mermaid
flowchart LR
  subgraph pure["core/ — 纯函数核心"]
    types --> grid
    rng --> daily
    rng --> generator
    balance --> generator
    rng --> modules
    balance --> modules
    grid --> solver
    grid --> rules
    balance --> rules
    daily --> rules
    generator --> rules
    generator --> tutorial
    tutorial --> rules
    floor-map --> tutorial
    modules --> rules
    daily --> progress
  end
  rules --> app
  progress --> app
  app --> renderer
  app --> sfx
  app --> save
  input --> app
  renderer --> theme
  renderer --> particles
  app --> ambient
```

- `core/` **不能**导入 `render/`、`ui/`、`audio/`、`save/`，也不能访问 `window` / `document`。
- `ui/app.ts` 是唯一的编排者：持有 `RunState`、当前屏幕、存档，并把用户输入转换成核心调用，再把结果分发给渲染器和音效。
- `render/renderer.ts` 只读取 `RunState` 与 `GameEvent`；它不修改状态。
- `save/storage.ts` 只负责 `localStorage` 的读写和异常兜底，数据结构与合并规则在 `core/progress.ts`。

## 3. 数据模型

核心类型在 `src/core/types.ts`：

- `Parity = 0 | 1`。
- `FloorState`：单个扇区的完整快照——扁平的 `tiles` 数组、玩家、敌人（故障体 / 哨兵 / 分裂体）、物品、出口位置、出口开关、回合数、本层完整度损失 `integrityLost`、总数统计。传送门是 `type: 'portal'` 的图块：`role: 'entry' | 'exit'` 区分入口与出口，`pairId`（从 1 起）把一对传送门配对，入口的 `parity` 是开启所需的形态号（出口不带形态号）。相位镜是 `type: 'inverter'` 的独立图块（无形态号、不承载物品或敌人）。
- `RunState`：整局快照——模式（`daily | free | trial`）、种子、每日日期键、试炼编号 `trialId: TrialId | null`（仅试炼模式非空）、当前层、目标层数（自由模式为 `null`，试炼为 `1`）、已选模块 `modules: ModuleId[]`、本层已消耗的缓冲吸收次数 `bufferUsed: number`（0 为本层未触发；旧快照的布尔值在 `normalizeRunState` 中归一化为 0 / 1）、已清除扇区记录 `floorLog: FloorRecord[]`（`floor`、`steps`、`integrityLost`、`motesCollected/motesTotal`、`shardsCollected/shardsTotal`）、操作日志 `actions: Action[]`（整局被接受的操作顺序；被阻挡的尝试不记录）、逐层模块选择 `modulePicks: (ModuleId | null)[]`（索引 0 对应第 1 层清除后实际装配的模块，未选择或非法选项记 `null`）、累计分数/步数/收集数、阶段 `playing | floorClear | gameOver | won`。
- `core/floor-map.ts`：试炼与教学层共用的 ASCII 地图 DSL 解析器 `buildFloorFromMap(map, { label, index })`，支持全部图块字符（`S/E/#/.`、`0/1`、`x/y`、`c/d`、`a/m`、`g/h`、`s/t`、`p/q`、`2/3/4/5`、`L/M/K/N/k/n`、`i` 相位镜），并校验行宽一致、最小尺寸、未知字符与至少一枚校验位。`core/tutorial.ts`：每日与自由模式前 2 个扇区的固定教学图 `TUTORIAL_FLOORS`（第 1 扇区「闸门与干扰区」、第 2 扇区「翻转与故障体」）、`tutorialForFloor(n)`、`tutorialFloorFor(n)`（第 1–2 层每次构建一份全新的 `FloorState` 并把 `index` 设为层号，其余层返回 `null`）与共用解析 `resolveFloor(seed, n)`（第 1–2 层取教学图，第 3 层起调用 `generateFloor(seed, n)`；规则层、`npm run floor` 与 `npm run report` 都经它取得「实际游玩」的楼层）。
- `core/trials.ts`：试炼模式内容与纯函数——`TRIALS` 定义 8 张手作小地图（`gates` 双闸初试、`hazards` 干扰回廊、`portal` 相位跃迁、`shutter` 联动闸室、`final` 零一终局、`echo` 回声哨廊、`mirror` 镜面回廊、`prism` 棱镜回廊），每张含名称、简介、固定种子、扇区主题与字符地图；`buildTrialFloor(trial)` 调用 `buildFloorFromMap` 解析地图生成 `FloorState`；`trialFlipsUsed(state)` 统计本层消耗的原地翻转次数；`runTheme(state)` 在试炼模式按试炼主题返回扇区主题，其余模式按 `sectorThemeFor(floorNumber)`。`createRun({ mode: 'trial', trialId })` 直接构建手作楼层（单层目标、无强化模块）。
- `ModuleId = 'stabilizer' | 'pulse' | 'greedy' | 'hunter' | 'buffer' | 'overclock' | 'salvage' | 'resonator'`；模块元数据、确定性三选一与效果计算集中在 `core/modules.ts`。
- `content/strings.ts`：纯数据与纯函数的多语言模块（不依赖 DOM）——`Language = 'zh' | 'en'`、`LanguagePreference = 'auto' | Language`、`STRINGS` 字典（按页面 / 功能分组）与 `t(lang, key, vars?)`（`{name}` 占位符插值）；`plural(lang, count, oneKey, manyKey)` 在 `count === 1` 时取单数键、其余取复数键（中文单位不变），配合 `unit.day / unit.step / unit.flip / unit.sector` 与 `unit.*One` 供英文模板的 `{dayUnit}` / `{stepsUnit}` / `{flipsUnit}` / `{sectorUnit}` 占位符使用；`resolveLanguage(pref, languages)` 在 `auto` 时取浏览器首选语言（`zh*` → `zh`，其余 → `en`，空列表 → `zh`）；`htmlLang`、`nextLanguage`、`localized(lang, zh, en)`、`isLanguagePreference`。双语内容字段：`TrialDef` 带 `nameEn / briefEn`、`AchievementDef` 带 `nameEn / descriptionEn`、`ModuleDef` 带 `nameEn / descriptionEn`（`formatModuleList(modules, lang = 'zh')` 按语言输出模块名与 `未装配 / None`）、`TutorialDef` 带 `titleEn / briefEn`、`SectorTheme` 带 `nameEn`；中文 `name / brief / description` 仍为默认字段（既有调用与测试不变）；`core/daily.ts` 的 `formatMonthDay(dayKey, lang = 'zh')` / `formatDayLabel(dayKey, lang = 'zh')` 在英文下输出 `Dec` / `Dec 19`；`core/rating.ts` 的 `formatGradeDetail(rating, lang = 'zh')`、`core/replay.ts` 的 `formatReplayFrame(frame, lang = 'zh')`、`ui/share.ts` 的 `buildShareText(state, lang = 'zh')` 与 `Renderer.setLanguage(lang)` 全部接受可选语言（默认中文，既有调用与测试不变），`formatModuleList` 同步接收 `lang`。**C3 范围（已全部完成）**：顶栏、标题页（含实时演示文案）、帮助页、设置 / 确认弹窗、游戏界面、结算页（标题 / 副标题 / 评级 / 层芯片 / 新成就 / 试炼记录 / 统计 / 按钮 / 复制提示）、回放控制条与逐帧步骤、分享文本、评级拆解与渲染器浮字（`fx.*`）均为双语；`strings.ts` 字典已扩展至约 345 个键。
- `Grade = 'S' | 'A' | 'B' | 'C'`；每日评级、每层评价与步数预算集中在 `core/rating.ts`（纯函数，不依赖 UI）。
- `core/resume.ts`：`normalizeRunState(raw)` 对 JSON 解析后的整局快照做逐字段校验（版本、模式与日期 / 试炼编号、计数、模块、楼层记录、操作日志 `actions` 与 `modulePicks`、棋盘尺寸与图块、玩家、敌人、物品、出口、阶段必须是 `playing | floorClear`），返回 `RunState` 或 `null`；全部整数使用 `Number.isSafeInteger` 安全整数边界，敌人 / 物品 id 必须为正安全整数且位置唯一。每日模式额外要求 `seed === seedForDay(dayKey)`、`targetFloors === BALANCE.dailyFloors`；棋盘上若某 `linkId` 同时存在已按下压力板（`pressed === true`）与仍关闭的联动闸门（`open !== true`，含缺省）则拒绝快照（未按下的压力板搭配初始开启闸门仍合法）；试炼要求 `seed === trialById(trialId).seed` 且 `floorNumber === 1`；`floorLog.length` 必须等于 `phase === 'floorClear' ? floorNumber : floorNumber - 1` 且条目 `floor` 从 1 连续；`bufferUsed ≤ buffer 模块数量`；`exitOpen === false` 且至少有一枚校验位时不允许全部已收集；`gate` / `static` / `capacitor` 必须携带 `parity`；校验位数量 ≤ `BALANCE.solver.maxShards`（16）、压力板不同 `linkId` ≤ `BALANCE.solver.maxPlateLinks`（8）；`player.flips` / `maxIntegrity` 不设 99 硬上限（仅要求安全非负整数，允许超频线圈 / 稳压器合法叠加）。落点校验：玩家不可站在关闭联动闸门上；敌人不可与玩家重叠，也不可落在墙 / void / 闸门 / 关闭联动闸门上（故障体可经过或停在出口格）；物品只可位于地面格，未收集物品不可与玩家重叠（已收集物品可留在玩家脚下）；`exitOpen` 为真时所有校验位必须已收集；`floor.shardsTotal` / `motesTotal` / `capacitorsTotal` 必须与棋盘实际数量一致。旧快照缺少 `actions` / `modulePicks` 时补为空数组，缺少 `trialId` 时补 `null`，旧布尔 `bufferUsed` 归一化为 0 / 1；`trial` 模式要求 `trialId` 为合法 `TrialId`、`dayKey` 为 `null` 且 `targetFloors === 1`，`daily` 模式要求 `trialId` 为 `null`。`isResumable(state, today)` 判定可续条件（自由模式与试炼始终可续，每日模式仅当天，且未结束）。
- `core/replay.ts`：`replayRun(source)` 只读重建整局——从 `source.mode / seed / dayKey / trialId` 调 `createRun`，按 `source.actions` 依次 `applyAction`，每当状态进入 `floorClear` 就按 `source.modulePicks[floorNumber - 1]` 调 `advanceFloor`（结束所有动作后继续推进终层直到 `won`），返回 `ReplayFrame[]`（`kind: 'start' | 'action' | 'advance'`、`action`、`module`、`state`、`events`）；被记录但已无法执行的动作会被跳过，结束后多余的动作被忽略。`formatReplayFrame(frame, lang = 'zh')` 输出回放控制条使用的步骤说明（试炼有专用文案；英文下动作 / 扇区 / 模块名均本地化）。全过程不修改源状态、不读写存档。
- `core/hint.ts`：`hintForState(state)` 仅对 `playing` 状态返回提示——静态失血预算为 `integrity - 1 + max(0, buffer 模块数量 - bufferUsed)`（缓冲核心剩余吸收可抵消等量静态伤害），并把 `overclockFlipsFor(modules)` 作为 `bonusFlipsPerCharge` 传给 `solveFloor`（超频线圈充能电容获得额外翻转）；用该模块感知求解的首步再用真实规则 `applyAction` 预演这一步（含敌人阶段、伤害与出口结算）：被阻挡或直接 `gameOver` 的步骤被跳过，直接 `floorClear` 则采纳；静态首选只要存活就沿用（即便移动中的敌人让后继局面对静态模型无解，例如故障体站到了未收集的校验位上）。当静态首选致死或静态求解被敌人挡住时，按 `up / right / down / left / wait` 尝试其余动作，候选需预演后存活、后继局面在剩余预算（同样的完整度 + 剩余缓冲核心换算，并叠加超频线圈选项）内仍可静态求解，且该路线开头两步经真实规则预演可存活（`FALLBACK_LOOKAHEAD = 2`）才被采纳；因此敌人挡在唯一通道且形态匹配时提示会建议击破，而无解残局返回 `action: null`（界面显示「没有找到安全的下一步」）。
- `Action = 'up' | 'down' | 'left' | 'right' | 'wait'`。
- `GameEvent`：`move`、`teleport`、`platePressed`、`inverted`、`wait`、`blocked`、`shard`、`mote`、`charge`、`exitOpen`、`hurt`、`absorbed`、`enemyKilled`（含 `kind: EnemyKind`，供读屏播报区分故障体 / 哨兵 / 分裂体）、`enemiesSpawned`、`enemyFizzle`、`enemyMove`、`exitLocked`、`floorClear`、`win`、`gameOver`。
- `core/announce.ts`：纯函数读屏播报器。`announceTurn(events, state, lang)` 把一回合事件流整理成一句文本——按事件顺序去重列出结果片段（校验位 `+50，剩 N`、数据核 / 电容格得分、干扰区 / 故障体 / 哨兵伤害、缓冲吸收、按种类击破敌人、分裂体子体数量或「无处分裂，湮灭」、敌方攻击被抵消、传送、压力板联动、相位镜再翻转），再附更新后的状态行（当前形态、下一次落点、剩余翻转、完整度、校验位）；`blocked` 与 `exitLocked` 回合返回空串（由 `#board-hint` 播报），清层 / 致死的回合只播报结果片段；英文首字母大写、`, ` 连接、句末补 `. `。`describeFloorEntry(state, module, lang)` 播报进入的教学层 / 扇区 / 试炼名（含主题代码）与本次装配的模块。
- `Transition = { state, events }`。

所有状态都是可 `structuredClone` 的普通对象/数组，方便测试、未来做存档续玩与回放。

### 关键不变量

- 玩家形态只会在**有效行动**后翻转；被阻挡的行动不消耗回合、不消耗翻转次数、不改变状态引用。
- `player.flips` 每层从 `startFlipsFor(state.modules)` 开始（基础 `BALANCE.startFlips` = 3，每个脉冲电容 +1），原地翻转 −1，最小为 0。
- 玩家完整度上限为 `maxIntegrityFor(state.modules)`（基础 4，每个稳压器 +1）；每层清除后的治疗以新上限为封顶。
- 模块选择只在层间发生：`advanceFloor(state, moduleChoice?)` 只接受 `rollModuleChoices(state.seed, state.floorNumber)` 给出的三个模块之一；未提供的选项被忽略，每日终层不产生选择。`bufferUsed` 在每次进入新层时重置为 0。
- 棋盘是棋盘染色网格且每次移动必翻转形态，因此只有「原地翻转」能改变玩家相对于格色的相位——这正是翻转次数成为资源的原因。
- 出口只有在 `remainingShards === 0` 时打开；`floorClear` 只在「出口已开且玩家踏入」时进入。
- 相位传送门单向成对：落点（移动或原地翻转）的形态与入口的 `parity` 相同时，玩家立刻被移到同 `pairId` 的出口格；形态不变、不额外消耗步数。形态不同则停在入口格上（入口格等同普通地板），之后原地翻转凑成同号也能开启。出口格是安全落点，不再反向传送；若出口格被敌人占据（例如故障体走入），传送取消、玩家留在入口格。传送门不阻挡哨兵视线，故障体与分裂体可以正常经过/落在传送门格上（分裂体子体不会生在传送门或联动闸门格）。
- 相位镜（`inverter`）：落点结算后若玩家最终所在格是相位镜（含在其上原地翻转），`player.parity` 再翻转一次并产生 `inverted` 事件（`parity` 为最终形态）——踏上镜面的一步形态与行动前相同、镜面上的原地翻转被抵消；敌人阶段与后续行动都使用翻转后的最终形态。`previewMove.willInvert` 标出下一步会落入镜面。
- 敌人按 `id` 顺序依次行动。故障体（`glitch`）每回合 BFS 向玩家走一步，不能穿过墙与闸门，但玩家站在闸门上时仍可被相邻故障体攻击；哨兵（`sentinel`）固定不动，只沿无遮挡（墙、void、闸门与关闭的联动闸门会阻挡，开启的联动闸门不阻挡）的同行 / 同列射击；分裂体（`splitter`）固定不动，被击破时分裂出两只形态相反的故障体。每个敌人阶段只处理本回合行动开始前已存在的敌人（`actingIds`），分裂出的新故障体下一回合才行动。

## 4. 回合结算管线（`applyAction`）

一次有效行动的固定顺序：

1. **校验阶段**：`wait` 检查 `flips > 0`；方向行动用 `previewMove` 检查墙、闸门（按新形态）、目标格故障体（新形态不同则被弹开）。失败时只返回 `blocked` 事件，原状态不变。
2. **玩家阶段**：新形态 `nextParity = 1 - parity`。方向行动先处理击破（同形态走入敌人 → 移除、`kills+1`、故障体 `+killValueFor(modules)`、哨兵 `+sentinelKillValueFor(modules)`、分裂体 `+splitterKillValueFor(modules)`；基础分 40 / 50 / 60，每个猎手协议 +20），再移动；`wait` 扣 1 次翻转。`steps` 与 `turn` 递增，产生 `move` / `wait` 事件。
   - **分裂体分裂**：击破分裂体并完成移动后，按固定方向顺序 `CARDINALS`（上、右、下、左）检查其相邻格，取前两个可落脚格（非 `wall / void / gate / portal / shutter / exit`、无其他敌人、非玩家当前位置；玩家刚离开的旧格此时已空出，可使用），依次生成形态 0、形态 1 的故障体，`id` 从 `max(3000, 现有最大 id) + 1` 递增；可用格不足 2 个时按顺序尽量生成，0 个则直接湮灭。随后产生 `enemiesSpawned` 事件（含 `from` 与实际 `spawned` 列表）。
3. **落点图块**：按新形态结算。
   - 干扰区同号：经统一伤害函数 `applyDamage` 结算。若拥有缓冲核心且本层已消耗次数 `bufferUsed` 小于缓冲核心数量，本次伤害被完全吸收（`bufferUsed` +1，产生 `absorbed`）并将完整度损失压低到 0——叠加 N 个缓冲核心每层可吸收 N 次伤害；额度用尽后完整度 −1，产生 `hurt`；归零则立即 `gameOver` 并返回（不再有敌人阶段）。
   - 电容格同号且未充能：充能、`+20`，产生 `charge`。
   - 相位传送门入口且新形态与入口 `parity` 相同：若同 `pairId` 的出口格没有敌人，移动玩家到出口格并产生 `teleport` 事件（含 `from`、`to`、`parity`、`pairId`）；出口缺失或被占时保持原位。随后继续按最终所在格结算拾取与出口检查。
   - 相位镜：落点最终所在格（移动落点或原地翻转所在格）为 `inverter` 时，玩家形态再翻转一次并产生 `inverted` 事件（`pos`、最终 `parity`）；拾取、出口与敌人阶段都使用翻转后的最终形态。
4. **拾取**：校验位 `+50`、剩余数减一；归零时打开出口并产生 `exitOpen`。数据核 `+moteValueFor(modules)`（基础 25，每个数据贪婪 +10）。
5. **出口**：站在出口且已开 → `floorClear`，加 `100 × floorNumber` 分，并向 `next.floorLog` 追加本层记录（`steps = floor.turn`、`integrityLost = floor.integrityLost`、本层已收集的数据核 / 校验位数与总数），随后返回。出口未开时，方向行动踏入会产生 `exitLocked`。
6. **敌人阶段**（仅处理 `actingIds` 中的敌人，即本回合行动前已存在的敌人）：
   - **分裂体**：不移动也不攻击，直接跳过。
   - **哨兵**：不移动。若哨兵形态 === 玩家当前形态，且 `hasLineOfSight(floor, 哨兵, 玩家)`（同行或同列，中间无墙 / void / 闸门 / 关闭的联动闸门，开启的联动闸门不阻挡；目标格不阻挡）→ 走 `applyDamage(next, 'sentinel')`；否则无事发生。
   - **故障体**：对每个存活故障体做 BFS（墙、`gate` 阻挡；玩家所在格始终视为可达目标，其他敌人视为占位）。
   - 路径长度为 1（相邻）：若故障体形态 === 玩家当前形态 → 走 `applyDamage(next, 'glitch')`（缓冲核心同样按剩余吸收次数吸收本次伤害，否则玩家 −1 完整度，归零则 `gameOver`）；否则 `enemyFizzle`。
   - 路径长度 > 1：沿路径走一步，产生 `enemyMove`。
   - 路径不存在：原地不动。
7. 返回 `{ state, events }`。`state` 是深拷贝，输入状态永不被修改；通过校验的行动会在落点结算前追加到 `next.actions`（因此致命一击与清层的那一手也会被记录）。

`advanceFloor(state, moduleChoice?)` 只接受 `phase === 'floorClear'`：

- 若达到 `targetFloors`（每日模式第 6 层）：阶段变为 `won`，加 `100 × 剩余完整度`，产生 `win`；此分支忽略 `moduleChoice`，也不追加 `modulePicks`。
- 否则若提供 `moduleChoice` 且它属于本层 `rollModuleChoices(seed, floorNumber)` 的结果，则追加到 `next.modules`（同类可叠加）；随后向 `next.modulePicks` 追加本次实际生效的模块（未提供或不在候选中记 `null`）。
- 生成下一层（`buildFloorFor(mode, seed, floorNumber)`）：每日 / 自由模式经 `resolveFloor` 取层（第 1–2 层为 `tutorialFloorFor` 的固定教学图，第 3 层起调用 `generateFloor(seed, floorNumber)`；试炼模式的非首层兜底路径直接调用 `generateFloor`）；随后继承完整度并恢复 1 点（不超过 `maxIntegrityFor(modules)`），翻转次数设为 `startFlipsFor(modules)`，完整度上限为 `maxIntegrityFor(modules)`，玩家形态重置为 0，`bufferUsed` 重置为 0，累计可用校验位/数据核总数。`createRun` 同样使用 `buildFloorFor(mode, seed, 1)`，因此每日与自由模式的第 1 扇区始终是同一张教学图。

### 强化模块（`core/modules.ts`）

- `rollModuleChoices(seed, floorNumber)` 以 `deriveSeed(seed, "modules:<floorNumber>")` 建立独立 RNG，洗牌 `MODULE_IDS` 后取 `BALANCE.modules.choicesPerFloor`（3）个，因此清层后给出的三选一完全由种子与当前层号决定。
- 模块效果全部由纯函数计算，数值集中在 `BALANCE.modules`：稳压器（`maxIntegrityFor`）、脉冲电容（`startFlipsFor`）、数据贪婪（`moteValueFor`）、猎手协议（`killValueFor`）、缓冲核心（规则层 `absorbDamage`：每层可吸收次数等于缓冲核心数量，`bufferUsed` 每次触发 +1，伤害按 `1 − 数量 × bufferDamageReduction` 降至最低 0，因此一枚即可完全吸收一次，叠加 N 枚每层可吸收 N 次）、超频线圈（`overclockFlipsFor`：每次充能电容格时 `player.flips += 数量 × overclockFlipBonus`，重踩已充能电容不触发）、余能回收（`salvageBonusFor` / `floorClearBonusFor`：清层时按 `剩余翻转次数 × 数量 × salvageFlipBonus` 计入清层奖励，`floorClear` 事件的 `bonus` 为「基础清层分 + 余能回收」合计，清层面板显示该合计）、共振器（`resonatorFlipsFor`：规则层 `applyAction` 击破敌人分支执行 `player.flips += 数量 × resonatorFlipBonus`，三类敌人均生效，非击破行动不触发）。
- 求解器与生成器仍只按基础数值校验可解性（额外强化只会让关卡更容易），因此生成器质量红线不依赖模块状态。
- `formatModuleList(modules)` 负责把已选模块（含叠加次数）格式化为界面与分享文本使用的文案。

`previewMove(floor, dir)` 与结算共享同一套判定，并额外给出 `kills / willHurt / willCharge / clearsFloor / teleports / pressesPlate / willInvert`，供 UI 描边提示与测试使用。

## 5. 生成器与求解器

### 生成流程（`core/generator.ts`）

对每层用 `deriveSeed(runSeed, "floor:<n>:<attempt>")` 派生独立 RNG，失败则 `attempt + 1` 重试，最多 48 次，最后有确定性的兜底空房间。`generateFloor(seed, n)` 负责每日 / 自由模式第 3 层起的实际楼层；第 1–2 层由 `core/tutorial.ts` 的固定教学图覆盖，不经过随机生成。`npm run report` / `npm run floor` 经 `resolveFloor` 与游戏使用同一套楼层（`npm run floor -- --raw` 可跳过教学层）。

1. **尺寸与预算**：1–2 层 9×9，3–6 层 11×11，7 层起 13×13；墙密度、闸门、干扰区、电容格、数据核、校验位（1/2/3 枚）与故障体数量随层数增长。
2. **墙体**：随机 2–4 格直线墙簇，避开起点周围；洪泛清理不可达孤岛，保证主区域连通且面积足够。
3. **出口**：放在距起点最远的一批可达地格中。
4. **闸门**：优先放在贴墙位置，形态随机。
5. **干扰区**：2–3 格连通小片，同片同形态，避开起点 2 格内与出口邻格。
6. **电容格**：彼此尽量分散，形态随机，`spent=false`。
7. **相位传送门**：第 2–5 层 1 对、第 6 层起 2 对（第 1 层不出现）。入口与出口都在距起点 ≥ 2、距出口格 ≥ 2 的空地上，且与已有传送门保持 ≥ 2 格间隔；优先让入口与出口相距 ≥ 4（退而求其次 3 或 2），入口形态随机。放不下时整层重试（计入 `maxAttempts`）。
8. **压力板与联动闸门**：第 3–5 层 1 组、第 6 层起 2 组（第 1–2 层不出现）。每组由 1 块压力板与 2 扇同编号联动闸门组成：压力板距起点 / 出口 ≥ 2、彼此间隔 ≥ 3、与已有闸门间隔 ≥ 2；闸门优先贴墙（`wallNeighbors ≥ 2`，依次放宽到 ≥ 1 / 0），与压力板及其它闸门间隔 ≥ 2；初始 `pressed=false` / `open=false`，放不下时整层重试。
9. **相位镜**：第 3–6 层 1 面、第 7 层起 2 面（第 1–2 层不出现）。在距起点 / 出口 ≥ 2、彼此间隔 ≥ 3 的未占用地面中优先选开放格（`wallNeighbors ≤ 1`），放不下时整层重试；不携带形态号、物品或敌人。
10. **校验位**：以「起点、出口、已放置校验位」为锚点，按 `2 × 最近锚点距离 + 距起点距离` 排序，在前 25% 中随机选取，保证分散。
11. **数据核**与**敌人**：故障体距起点 ≥ 4、彼此间隔 ≥ 2，形态交替分布；哨兵在第 4–6 层各 1 个、第 7 层起 2 个（`id` 从 2000 起）；分裂体在第 7–9 层各 1 个、第 10 层起 2 个（`id` 从 3000 起）。三类敌人均距起点 ≥ 4（退而求其次 ≥ 3）且彼此间隔 ≥ 2，不占用任何物品 / 特殊格。
12. **可解性校验**：交给 `solveFloor`。

### 求解器（`core/solver.ts`）

状态空间为 `(格子, 形态, 已收集校验位掩码, 剩余翻转次数, 联动闸门位掩码)`（每个不同的压力板 `linkId` 占 1 位，最多 2 组 → 状态数 ×4）。代价只计「完整度损失」（进入或停在同号干扰区 +1），使用按代价分层的 0-1 BFS：

- 方向移动：受墙、闸门（新形态）、关闭的联动闸门（对应位未置位且非初始开启）与敌人初始位置（保守视为障碍）阻挡；踏入开启的入口传送门时落点改写为配对出口格（若出口被敌人占据则按普通格处理）；落在未按下的压力板上会把同编号联动位置位；落在相位镜上则在落点结算后再次翻转形态位。
- 原地翻转：仅当 `flipsLeft > 0`；在入口传送门上翻转凑成同号同样会触发传送，在未按下的压力板上原地翻转也会按下它，在相位镜上原地翻转则抵消这次翻转（形态位回到行动前，仍消耗一次翻转）。
- 目标：在出口格且校验位掩码全满，总代价 ≤ `budget`。

传送只改写落点格子，相位镜只更新形态位，都不增加状态维度；压力板联动位掩码扩展了状态编码，使求解器必须规划「先踩压力板、再穿过联动闸门」的路线。`solveFloor` 在位移位掩码前检查校验位 / 压力板数量，并在 `Int32Array(totalStates)` 分配前检查状态空间上限（`BALANCE.solver.maxShards = 16`、`maxPlateLinks = 8`、`maxStates = 4_000_000`）；超限（含 31+ 校验位或超大 `flips`）直接返回 `{ solved: false, minHpLoss: null, path: [] }`，不抛错、不回绕；生成器与正常楼层远低于这些上限。可选第 4 参数 `SolveOptions.bonusFlipsPerCharge`（供提示层使用，生成器 / 模拟不传）：启用时额外收集未消耗电容格（上限 `BALANCE.solver.maxCapacitors = 8`）并以电容位掩码跟踪一次性充能，移动或原地翻转落入同号未充能电容时增加 `bonusFlipsPerCharge` 翻转；`flipStates` 扩展为 `startFlips + bonus * 未消耗电容数 + 1`，未传选项时 `capStates = 1`，不改变原有状态空间与行为。

生成时 `budget = 3`，即保证存在一条**不需要击破敌人、最多损失 3 点完整度、不超过 3 次翻转**的静态路线（求解器不模拟哨兵视线，实际游玩时哨兵是额外的动态压力）。测试用 30 个种子 × 前 6 层验证：每层配置数量达标、且全部可解，因此正常流程不会落入兜底地图。

### 平衡模拟（`core/simulate.ts` + `scripts/balance-report.ts`）

- `runBalanceSimulation({ seeds, floors, baseSeed })`（参数钳制为 seeds 1–200、floors 1–12）对每个 `seed = deriveSeed(baseSeed, "sim:<i>")` 经 `resolveFloor` 取第 1–floors 层（第 1–2 层为固定教学图，第 3 层起按种子生成）并调用 `solveFloor`，按层聚合：内墙 / 闸门 / 干扰格 / 电容 / 传送门对数 / 压力板 / 相位镜 / 故障体 / 哨兵 / 分裂体 / 校验位 / 数据核的平均数量、可解数、静态失血样本占比、平均失血、平均步数与平均翻转次数（平均步数 / 翻转按已解样本计）。
- 通过「空房间缺配」特征识别兜底楼层（`gates = capacitors = enemies = 0` 且物品 ≤ 2，而该层参数本应有结构 / 更多物品），报告兜底数量。
- `renderBalanceReport(report)` 输出纯 Markdown（标题、参数摘要、汇总与每层表格），不写文件；参数摘要会注明前两层为所有种子共享的固定教学图。`scripts/balance-report.ts` 只做 CLI 参数解析（`--seeds`、`--floors`、`--base-seed`、`--out`），默认输出到 stdout。基线（A11 后）：30 种子 × 6 层 → 可解率 100%、兜底 0、失血样本 8.9%，平均步数 15.0 → 29.2、平均翻转 0.0 → 1.4、平均失血 0.00 → 0.23。

### 楼层可视化（`core/floor-view.ts` + `scripts/floor-view.ts`）

- `renderFloorAscii(floor)` 把 `FloorState` 渲染为逐行 ASCII，字符与 `tests/helpers.ts` 地图 DSL 一致：`S` 起点、`E` 出口、`#` 墙、`.` 地面、`0/1` 闸门、`x/y` 干扰区、`c/d` 电容格、`a` 校验位、`m` 数据核、`g/h` 故障体、`s/t` 哨兵、`p/q` 分裂体（成对字符前者形态 0、后者形态 1）、`2→3` 与 `4→5` 传送门（前者入口、后者配对出口，第 1/2 对）、`L/M` 压力板（编号 1/2）、`K/N` 关闭联动闸门、`k/n` 开启联动闸门（编号 1/2）、`i` 相位镜；`void` 输出空格，已收集物品不显示。
- `renderFloorView({ seed, floorNumber, budget?, raw? })` 默认经 `resolveFloor` 取实际游玩楼层（第 1–2 层为教学图，并在「来源」一行标注教学层编号与名称；第 3 层起为生成器）再调用 `solveFloor`（默认预算 `BALANCE.generator.maxSolveHpLoss`），输出标题、来源 / 种子与种子码、尺寸 / 预算、起点状态、ASCII 地图、图例、图块与敌人统计（含传送门对数、压力板与联动闸门数量、相位镜数量），以及「可解 / 不可解」、最小失血、路径步数（移动 / 原地翻转）与方向序列（`↑ → ↓ ←`，原地翻转为 `·`）；`raw: true` 跳过教学层，强制预览 `generateFloor` 原图。
- `scripts/floor-view.ts`（`npm run floor -- --seed 123 --floor 4`）只负责参数解析：`--seed` 接受非负 32 位整数或 1–7 位 36 进制种子码，`--floor` 为 1–999 的整数（默认均为 1），`--raw` 跳过教学层；`--help` 打印用法，非法参数输出用法并以退出码 1 结束。

## 6. 渲染层

`render/renderer.ts` 是单个 Canvas 2D 类：

- **尺寸**：容器为正方形，`ResizeObserver` 触发重设 canvas 像素尺寸（DPR 上限 2）与棋盘几何；格子尺寸由可用空间自动计算，支持 9/11/13 尺寸。
- **平滑**：玩家与故障体保存平滑坐标，每帧以 `1 - e^(-24·dt)` 插值到逻辑位置；新层淡入 0.36 秒。
- **棋盘图块**：地面使用极低透明度的棋盘染色（帮助判断格色/相位），墙、闸门、干扰区、电容格、传送门、出口与物品均为程序化矢量绘制。**形状编码**：形态 0 偏圆、形态 1 偏棱，不依赖颜色也可区分——闸门 0 为圆形舱门 + 左右闩线、1 为切角方门（`chamferRectPath`）+ 上下闩线；干扰区 0 为圆角框 + `/` 斜纹、1 为切角框 + `\` 斜纹；电容格 0 为圆形电池、1 为菱形电池（已充能空壳保留对应轮廓并加斜线）；故障体 0 为圆环体、1 为旋转 8 角尖刺星（尖角比 0.8）；传送门入口沿用形态轮廓（0 圆形、1 切角）并在中心显示形态号与旋转涡弧，出口是紫色（`COLORS.portal` / CSS `--portal` `#b48cff`）虚线环 + 四向向外箭头与中心点，下缘小圆点表示配对编号（1 个 / 2 个）。压力板（`drawPlate`）为圆角底座 + 内垫 + 向下箭头与编号数字，按下后内垫与箭头点亮并带轻微脉动；联动闸门（`drawShutter`）关闭时画三道水平卷帘叶片 + 编号圆徽，开启后叶片收起到上下边缘、保留虚线导轨与变暗的编号徽章（联动色 `COLORS.linked` / CSS `--linked` `#9fc2ff`，高对比 `#d5e4ff`）；相位镜（`drawMirror`）为切角镜框 + 虚线镜轴 + 上下对向交换箭头（镜面色 `COLORS.mirror` / CSS `--mirror` `#f78be0`，高对比 `#ffb3e6`）。
- **「下一次落点」高亮**：绘制层直接读取 `previewMove`、`flip(player.parity)` 与 `hasLineOfSight`。同号的闸门/电容/敌人发亮；同号干扰区变为危险红框并显示 `-1`；可走的相邻格描边；相邻且可击破的敌人显示准星框；若下一步会踏入开启的入口传送门（`preview.teleports`），入口与配对出口同时用紫色描边并用虚线相连；若下一步会踩下未按下的压力板（`preview.pressesPlate`），压力板与同编号（`preview.opensLinkId`）所有仍关闭的联动闸门同时用联动色描边并用虚线相连；若下一步会落入相位镜（`preview.willInvert`），镜面用镜面色描边。哨兵绘制为带十字刻度与镜环的方形炮台，当它能在你的下一次行动后命中时（形态相同且有视线），会向玩家画出一条红色虚线预射线并闪烁警告环；分裂体绘制为双叶核心（两个随呼吸胀缩的圆形细胞核，暗示被击破后会一分为二），`enemiesSpawned` 事件触发「分裂 / 湮灭」飘字、扩散环与粒子，并播放分裂音效。`teleport` 事件会把玩家的平滑坐标直接对齐到出口格，并在入口 / 出口两端播放紫色扩散环与粒子、显示「传送」飘字；`platePressed` 事件在压力板与每扇开启的联动闸门处播放联动色扩散环与粒子，并显示「联动开启」飘字；`inverted` 事件在相位镜处播放镜面色扩散环与粒子、显示「反相 / Mirror」飘字并播放 `invert` 音效。
- **粒子**：`ParticleSystem` 用格子坐标保存 `dot / ring / text` 三类粒子，绘制时换算为像素；`handleEvents` 按事件类型触发爆发、文字与震屏。
- **可访问性**：`prefers-reduced-motion` 或设置面板的「减少动态效果」会关闭震屏、缩小发光并减少/取消 CSS 动画（`Renderer.setForcedReducedMotion` 与系统偏好取或，可运行时切换）；高对比配色通过 `body.high-contrast` 覆盖主题变量并增强棋盘对比度；棋盘带随状态更新的 `aria-label`，HUD 数值同步到 DOM；设置弹窗关闭后焦点恢复到触发按钮（默认顶栏「设置」）。
- 所有语义色、字体栈集中在 `render/theme.ts`，与 `styles.css` 中的 CSS 变量保持一致（0 青色、1 琥珀色、危险粉红、出口黄绿、传送门紫色 `#b48cff` / 高对比 `#d0b8ff`、联动蓝 `#9fc2ff` / 高对比 `#d5e4ff`、相位镜粉紫 `#f78be0` / 高对比 `#ffb3e6`）；Canvas 文字回到 `--font-display`（Bahnschrift / DIN）与 `--font-mono`，与印刷海报风字标一致。`Renderer` 实例被复用两次：主棋盘 `#board` 与标题页实时演示棋盘 `#hero-board-canvas`。

### 视觉系统与多语言

- **设计 token（`styles.css` `:root`）**：冷调浅纸底 `--paper: #eaece4`（`body` 叠加 32px 淡墨网格）、次级纸面 `--paper-2: #dfe3d7` / `--paper-3: #cbd1c1`、墨黑 `--ink: #131713`、`--ink-soft: #4b544b`、`--ink-faint: #5a635a`（两者在 `--paper` / `--paper-2` 上对比度均 ≥ 4.5:1，满足 WCAG AA）、细线 `--line` / `--line-strong`、双强调色蓝 `--blue: #1f3fe0` 与橙 `--flame: #ff5a2b`；圆角统一为 `--radius: 2px`（仅开关轨道与滚动条为全圆）。棋盘预览、清层 / 模块弹层、结算卡与对话框使用 `6–8px` 硬边偏移阴影 `box-shadow: Npx Npx 0 var(--ink)`，其余元素为 1.5–2px 墨线边框，无模糊阴影、渐变或玻璃效果。主按钮为墨黑实心底 + 纸色字（hover 变蓝），次按钮为透明底墨线框，幽灵按钮为下划线文字；`.btn-arrow` 隐藏。
- **双套语义值**：纸面文字 / 线框使用同色相深墨值（`--zero: #07857b`、`--one: #bf650a`、`--danger: #d22a52`、`--exit: #4a8210`、`--portal: #6642d8`、`--linked: #2857c7`）以保证浅底对比度；Canvas 内部仍用亮色原值，暗色 NEXT 面板通过 `--ink-panel / --on-ink` 与 `--zero-bright / --one-bright / --exit-bright` 保持亮色 0/1。
- **字体与字号**：`--font-display`（Bahnschrift / DIN）用于品牌字标、Logo 数字、大号分数与 NEXT 数字；`--font-serif`（Songti SC / Noto Serif CJK SC / SimSun）用于中文标题、标语、卡片与弹窗标题；`--font-body`（Segoe UI / PingFang SC / Microsoft YaHei）用于正文与控件；`--font-mono`（Cascadia Mono / Consolas）只用于数值、种子、按键与代码。字号仍为 9 级 token：`--text-xs 12px`、`--text-sm 13px`、`--text-base 15px`、`--text-lg 19px`、`--text-xl 24px`、`--text-2xl 32px`、`--text-title clamp(30px, 4.4vw, 46px)`、`--text-num clamp(32px, 4.8vw, 46px)`、`--text-hero clamp(54px, 9vw, 112px)`；局部仅允许 logo 数字 / `kbd` 的 `em` 与移动端 logo 覆盖。装饰性 `mode-kicker` 眉题全部隐藏，只保留 `#clear-kicker` / `#result-kicker` 作为带边框的印章式标签；`01/02/03` 编号只出现在真正有顺序的帮助三步上。
- **标题页实时演示**：`.hero` 与 `.hero-stage` 组成标题页首屏两栏，`App` 构造第二个 `Renderer` 绑定 `#hero-board-canvas`；`startPreview()` 用 `createRun({ mode: 'trial', trialId: 'gates' })` 与 `solveFloor(...).path`（9 步：下、原地翻转、下、右×4、下×2）启动循环，每 620ms（原地翻转 760ms）`applyAction` + `renderer.update`，通关停 1.9s 后重置重播；`showScreen()` 离开标题页时 `stopPreview()` 清定时器并停渲染，`showTitle()` / 构造时重新启动；`reducedMotion` 设置或系统偏好下不排定时器，只显示静态首帧；`#hero-try` 直接 `startTrial('gates')`。演示使用独立 `RunState`，不读写存档与续玩快照。
- **扇区主题与氛围**：`render/ambient.ts` 保留模块但 `App` 不再实例化，`#ambient` 画布、旧 `.title-bg` 与 `.scanlines` 停用（无后台动画开销），`body::before` / `body::after` 移除。`body[data-sector-theme]` 仍切换 `--theme-accent / --theme-accent-rgb`，在纸面只用于 `.theme-tag::before` 小色块；棋盘内部（墙面 / 地板 / 纹理 / 帧板）仍由 Canvas 按扇区主题绘制。`body.high-contrast` 与 `@media (prefers-contrast: more)` 将整套变量反转为纯黑底 / 白墨线 / 亮色语义，去掉背景网格，并为 `#board` 与 `#hero-board-canvas` 加上 `filter: contrast(1.12) brightness(1.12) saturate(1.1)`；`.dialog` 在两种模式下均为黑底。
- **可访问性与响应式**：`prefers-reduced-motion` 或 `body.reduce-motion` 将动画 / 过渡压到近零；`#screen-game` 在 ≤920px 时改为单列并借 `order` 把 NEXT 卡片置于棋盘上方（移动端 E2E 断言此顺序）；≤980px 标题页改为单列（hero → 实时演示 → 模式 → 试炼 → 页脚）；≤600px 时英文顶栏自动换两行、中文保持单行，棋盘与面板均为全宽无横向溢出；离线 E2E 断言 `body` 背景色为 `rgb(234, 236, 228)`。
- **多语言**：见 `content/strings.ts` 与 UI「语言」段落。

### 扇区主题（`core/sector-theme.ts`）

- `sectorThemeFor(floorNumber)` 每 3 层循环切换 4 组主题：`space` 深空 SPACE（点阵）→ `violet` 紫晶 VIOLET（斜纹）→ `emerald` 翡翠 EMERALD（菱形网格）→ `copper` 熔金 COPPER（同心环）；非法层数钳制到第一档；`sectorThemeById(id)` 按 id 查询（未知 id 回退第一档）。每组主题包含 `accent / accentRgb`、`wallFill / wallEdge / wallHighlight`、`floorRgb`、`backdrop`、`frameTop / frameBottom` 与 `texture`。
- `runTheme(state)`（`core/trials.ts`）是渲染器与界面共用的主题选择入口：试炼模式使用试炼定义的主题，每日 / 自由模式使用 `sectorThemeFor(floorNumber)`。
- `Renderer.draw()` 读取当前主题（`runTheme(state)`）：帧板渐变与强调色描边、`drawFrameBraces` 在圆角帧板四角绘制强调色 HUD 角标、`drawBackdropTexture` 绘制主题色径向辉光 + 暗部纵深 + 程序化背景纹理（点阵 / 斜纹 / 菱形网格 / 同心环，位于图块下方）、墙面与地板染色改用主题色板。`render/theme.ts` 的 0 / 1 / 危险 / 出口 / 传送门语义色保持不变。
- `App.updateGameUi` 把主题名写入 HUD 的 `#game-theme`（如「紫晶 · VIOLET」）并设置 `body[data-sector-theme]`；CSS 据此切换 `--theme-accent / --theme-accent-rgb`，用于 `.theme-tag::before` 小色块。`showFloorBanner` 在横幅显示当前扇区；每日 / 自由模式第 1–2 层改为 `TUTORIAL 01 · 闸门与干扰区` / `TUTORIAL 02 · 翻转与故障体`，试炼显示 `TRIAL 0N · 名称`，其余在横幅末尾追加主题代码；`showTitle` 移除 `data-sector-theme` 恢复默认深空蓝。

### 构建与单文件离线版

- `npm run build` 依次执行 `tsc --noEmit` → `vite build` → `node scripts/make-standalone.mjs` → `node scripts/make-sw.mjs`。
- Vite 先生成 `dist/index.html` 与 `dist/assets/*`，并把 `public/` 下的 `favicon.svg`、`icon-192.png`、`icon-512.png`、`icon-maskable-512.png`、`apple-touch-icon.png` 与 `manifest.webmanifest` 复制到 `dist/`；随后 `make-standalone.mjs`：移除 `#file-redirect` 脚本 → 把构建后的 CSS 内联为 `<style>`、JS 内联为 `<script type="module">`（转义 `</script`）→ 把 `favicon.svg` 转成 base64 `data:` 图标 → 插入 `<meta name="standalone-build" content="true">` → 断言产物中不再残留 `./assets/` 或 `./favicon.svg` 引用。
- **PWA / 离线**：`manifest.webmanifest` 声明中文名称 / 简介、`start_url: './'`、`scope: './'`、`display: 'standalone'`、`background_color` 与 `theme_color: '#eaece4'`，以及 SVG + 192 / 512 / maskable 512 PNG 图标；`index.html` 用相对路径引用 manifest、favicon 与 apple-touch-icon，适配 GitHub Pages 子路径。`scripts/make-sw.mjs` 在单文件构建之后扫描 `dist/`（排除 `sw.js` 与 `play.html`，以及单文件模式下不再被引用的 `assets/`），以文件内容 SHA-256 前 10 位生成缓存名 `parity01-<hash>` 与 8 项预缓存列表（`./`、`index.html`、`manifest.webmanifest`、图标）；install 阶段 `cache.addAll` + `skipWaiting()`，activate 清理旧 `parity01-*` 缓存并 `clients.claim()`；fetch 阶段对非 GET / 跨源请求直接放行，导航请求走 network-first（成功时覆盖缓存 `index.html`，离线时回退缓存的 `index.html`），其余静态资源 cache-first 并在在线获取后写入运行时缓存。`src/main.ts` 仅在 `import.meta.env.PROD`、存在 `navigator.serviceWorker` 且协议为 http(s) 时于 `load` 后注册 `./sw.js`，失败静默忽略；开发服务器与单文件 `file://` 打开不注册，离线单文件仍靠内联产物本身工作。
- 同一份内联 HTML 写入三处：`dist/index.html`（GitHub Pages / 静态托管 / Release zip）、`dist/play.html` 与仓库根目录 `play.html`（直接双击离线运行）。根目录 `play.html` 标记为 `linguist-generated` 且被 Prettier 忽略，由每次 `npm run build` 覆盖更新。
- 根目录 `index.html` 是 Vite 源码入口（`<script type="module" src="/src/main.ts">`），在 `file://` 下浏览器会以 CORS 拦截模块脚本与样式；因此它包含一段 `id="file-redirect"` 的内联脚本：`location.protocol === 'file:'` 时直接跳转到 `./play.html`；http(s) 下在 `DOMContentLoaded` 检测到源码 `/src/main.ts` 脚本存在但缺少 Vite 注入的 `/@vite/client` 时同样跳转到 `./play.html`（防止被普通静态预览 / 非 Vite 静态服务器直接打开时显示裸 HTML）。Vite 开发服务器与生产 `dist/index.html`（脚本已哈希）不受影响；单文件产物会移除该脚本，避免自我跳转循环。
- `file://` 下 Chromium 仍允许 `localStorage`，续玩与存档可用；`navigator.clipboard` 不可用时 `copyText` 自动回退到 `execCommand('copy')`。
- **体积预算**：`core/size-budget.ts` 提供纯函数 `evaluateSizeBudget` / `formatSizeReport` / `formatBytes`；`scripts/size-check.ts`（`npm run size`，可选 `--budget <文件>`）读取 `dist/assets/*.js`、`*.css` 与 `dist/play.html` 的原始 / gzip 大小，对照 `scripts/size-budget.json` 的预算（JS 180 / 62 KB、CSS 56 / 12 KB、单文件 288 / 82 KB；C3 第 1 步双语字典后上调，A9 提示下一步后再次上调，C12 焦点陷阱与提示说明后再次上调，C13 读屏播报文案后再次上调），输出含占比的表格，超限时列出差值并以退出码 1 结束。CI 的 `build` 检查在 `npm run build` 后运行 `npm run size`，预算超限会阻断合并。

## 7. UI 状态机与输入

`ui/app.ts` 管理四个屏幕：`title`、`game`、`result`、`help`。

- **标题页实时演示**：`App` 创建第二个 `Renderer`（`#hero-board-canvas`，外层 `.hero-board` 为 1:1 画框），`startPreview()` 用 `createRun({ mode: 'trial', trialId: 'gates' })` 与 `solveFloor(...).path` 得到 9 步自动通关路径并定时 `applyAction` / `renderer.update`，通关停顿后重置循环；`showScreen()` 离开标题页或打开帮助时 `stopPreview()` 清定时器并停渲染，`showTitle()` 与构造时重新启动；`reducedMotion` 或系统 `prefers-reduced-motion` 下只渲染静态首帧；`#hero-try`（「试玩这一关 / Play this trial」）直接调用 `startTrial('gates')`。演示状态独立于当前对局，不写存档或续玩快照。标题页 hero 另提供首屏主行动按钮 `#btn-hero-daily`（与 `#btn-daily` 共用 `startRun('daily')` 逻辑；`renderTitle()` 同步文案与 `#hero-streak` / `#hero-best` 今日状态），让 1280×800 首屏即可直接开局。
- **种子链接**：`App` 构造时调用 `applySharedSeed()`，经 `ui/share.ts` 的 `sharedSeedFromSearch(window.location.search)` 解析 `?seed=`（规范为 7 位种子码，非法 / 缺失忽略），命中时记录 `App.sharedSeed`、填入 `#seed-input` 并 `showToast('toast.seedLoaded')`；此后 `showTitle()` 未带 `preserveSeed` 时把 `#seed-input` 恢复为该种子（没有 `?seed=` 时仍清空）。标题页 `#btn-seed-link` 调用 `handleSeedLink()`：输入为空时用 `randomSeed()` 生成种子码填入，非空时经 `parseSeedCode` 校验（非法则提示 `toast.badSeed` 并聚焦输入框）并写入规范码；自由模式结算页的 `#btn-result-seed-link`（位于 `.result-seed-row` 种子行右侧，仅 `state.mode === 'free'` 显示，每日 / 试炼结算隐藏，`showResult()` 按当前语言写入 `title.free.shareSeed` 文案）调用 `handleResultSeedLink()` 使用 `state.seed` 的种子码；两者共用 `copySeedLink(code)`，以 `buildSeedLink(window.location.href, code)` 生成保留其他 query 参数、清除 hash 的链接交给 `copyText`，并提示 `toast.seedLinkCopied` / `toast.copyFailed`。
- **开始**：`startRun('daily' | 'free')` 与 `startTrial(trialId)` 都经 `beginRun` 创建 `RunState` → 立即写入续玩快照 → 显示 game → `renderer.attach` → 更新 HUD → 显示扇区横幅。标题页、重玩、帮助页 CTA 都走这一入口。
- **试炼**：标题页 `#trials-list` 由 `renderTrials(progress)` 渲染 8 张 `.trial-card` 卡片（`TRIAL 0N`、名称、简介、本地最佳「最少步数 / 最少翻转」或「尚未通过」、按钮「开始试炼 / 再次挑战」，已通关卡片带 `data-cleared="true"` / `is-cleared`）；卡片网格桌面 4 列（8 张排成 4 × 2 两整行），≤1099px 3 列（3 + 3 + 2）、≤600px 2 列（2 × 4 整行）；点击 `[data-trial]` 调用 `startTrial` 并以 `createRun({ mode: 'trial', trialId })` 开局（单层、无模块）。游戏 HUD 显示「试炼模式」胶囊与「试炼 0N · 名称」，棋盘 `aria-label` 为 `试炼 N「名称」棋盘`，主题取试炼定义。清层后弹出 `TRIAL CLEAR · 试炼完成` 面板（显示本次步数与翻转，按钮「查看结算」），`advanceFloor` 进入 `won`。结算页 `showResult` 使用 `TRIAL 0N · 名称` 眉题与「试炼通过 / 试炼中断」标题，隐藏评级、种子与模块区，展示 `#result-trial`（本次步数 / 翻转与历史最佳步数 / 翻转，刷新最佳时加 `is-new` 与「新纪录」），主按钮为「再试一次」重新开始同一试炼（回放与分享同样适配试炼文案）。试炼通关不计入 `first-stable`。
- **游戏中**：`handleAction` 调 `applyAction` → `persistActiveRun()`（`playing | floorClear` 写入 `parity01.run.v1`，`gameOver / won` 则清除）→ 播放事件音效 → `renderer.update` + `renderer.handleEvents` → 更新 HUD → `processUiEvents` 处理提示、受击暗角、清层面板与结算调度。
- **续玩**：`renderTitle` 调 `loadRun()`，当 `saved && isResumable(saved, today)` 时显示 `#resume-card` 与摘要（模式 · 扇区 · 得分，试炼显示「试炼 0N · 名称」；清层快照标注「扇区已清除」），否则隐藏并清理过期/无效快照（隔天的每日存档会被丢弃）。点击「继续游戏」进入 `resumeRun()`：恢复 `state`、`renderer.attach`、HUD，若快照阶段为 `floorClear` 则重新弹出清层面板并照常进入模块三选一；若为 `playing` 则显示扇区横幅。
- **清层**：`floorClear` 事件弹出棋盘内面板并聚焦主按钮；非最终层主按钮为「选择强化模块」，按钮 / `Space` / `Enter` 切到三选一面板（`rollModuleChoices` 生成的 3 个真实 `<button>`，默认聚焦第一个；`← → ↑ ↓` 移动焦点、`Enter` 激活、数字键 `1–3` 直接选择、也可鼠标 / 触屏点选），选定后调用 `advanceFloor(state, moduleId)` 并进入下一层。最终层保持「查看结算」，`advanceFloor` 后进入 `won` 并展示结算。侧栏「本局记录」与结算页展示已装配模块。`#clear-panel` / `#module-panel` 声明 `role="dialog" aria-modal="true"`；`App.handleOverlayTab` 在游戏页 `#clear-overlay` 可见且无顶层 `<dialog>` 打开时拦截 `Tab` / `Shift+Tab` 并在当前可见弹层内循环焦点（清层单按钮保持、模块三选一在 3 个选项间循环、焦点丢失到弹层外时拉回首个 / 末个），Esc 仍打开退出确认且弹层保留；`game.clear.keyResult` / `game.clear.keyModule` / `game.module.keyhint` 说明 Tab 循环与 Esc 退出。
- **失败**：`gameOver` 后延迟 760ms 展示结算，让受击粒子与震屏播完；若此时确认弹窗打开则顺延。
- **结算**：`recordResultIfNeeded` 只执行一次，合并进度并写入 `localStorage`，随后停止渲染循环。每日通关时调用 `dailyRating(state)` 渲染评级徽章、得分拆解 `formatGradeDetail` 与 `floorRatings(state)` 的每层评价芯片；自由模式或未通关时不显示评级区。试炼结算在 `recordResultIfNeeded` 中比较本次步数 / 翻转与旧记录以标记 `trialBestFlags` 新纪录。复制战绩文本同步包含 `评级 X` 与 `每层评价 …` 行（试炼输出专属 3 行文本）。`copyText` 对 `navigator.clipboard.writeText` 设置 800ms 超时，超时或失败时退回 `execCommand('copy')`，避免按钮卡在未响应状态。
- **回放**：结算页「重放本局」（`#btn-watch-replay`）调用 `replayRun(state)` 得到帧序列，`App.replay` 持有 `{ frames, index, playing, speed, timer }`，只读复用棋盘、HUD 与渲染器（不改 `this.state`、不调用 `persistActiveRun`、不写任何存档）。回放视图显示「回放 · 模式」胶囊、`#replay-bar`（步数计数 `#replay-counter`、步骤说明 `#replay-label`、进度滑块 `#replay-scrub`、`#replay-prev` / `#replay-toggle` / `#replay-next` / `#replay-speed` / `#replay-exit`），并隐藏触屏方向键与 `#btn-exit`；`body.replay-active` 会略微缩小桌面棋盘，使控制条在 1280×800 内完整可见。`#replay-speed` 使用 `core/replay.ts` 的 `REPLAY_SPEEDS` / `nextReplaySpeed` / `replayStepMs` 在 1× / 2× / 4× 间循环（420 / 210 / 105 ms 每步），播放中切换立即重排定时器而保持当前帧与 `playing` 状态；向前逐步时调用 `renderer.update` + `handleEvents` + `sfx.playEvents`，后退或拖动时只切换状态；自动播放每 420ms 一步，末帧停止并把按钮文案换成「重播」（再按从头播放）。键盘：`←` `→` 上一步 / 下一步，`Space` 播放 / 暂停，`Enter` 或点按棋盘下一步，`Esc` / 顶部品牌退出回放并回到结算页；打开帮助或设置会暂停自动播放；结算页按 `R` 也可直接进入回放，`Home` / `End` 跳到首帧 / 末帧。进度滑块 `#replay-scrub` 是 `input[type=range]`，输入层不把它当作文本输入框（见输入层），因此拖动滑块后焦点留在滑块上时上述快捷键仍然生效（方向键 / `Home` / `End` 由回放处理器接管并 `preventDefault()`）。
- **提示**：游戏侧栏「本局记录」卡片内的「提示下一步」按钮（`#btn-hint`，中英文 `game.hint.button` / title）点击后调用 `hintForState(state)`（先用真实规则预演静态首选首步，含敌人阶段，不会给出会立即致死的方向；首选致死或静态无解时会尝试其它动作，后继需仍可静态求解且路线开头两步可存活）。`App.showHint(key, tone, sticky)` 接收文案键 `StringKey` 并把当前提示存入 `hintBanner`：点击提示按钮时（`sticky: true`）棋盘 `#board-hint` 信息条短暂闪现 2 秒，同时侧栏按钮下方 `#hint-note`（`hidden` 默认隐藏，警示态危险色左边框 / 信息态蓝色左边框 `is-info`）持续显示「提示：向上 / 向下 / 向左 / 向右移动 / 原地翻转」或「没有找到安全的下一步」，直到下一次行动才隐藏（`handleAction`、清层推进、进入结算 / 回放、返回标题与重开都经 `hideHint()` 同时清除两者；`clearTimers()` 也调用 `hideHint()`）。阻塞 / 出口锁定 / 出口解锁等临时警告仍只用 2 秒的 `#board-hint` 信息条，2 秒后清空状态。`renderHint()` 按当前语言重新渲染 `hintBanner`，`refreshGameView()` 开头调用它，因此在游戏中切换语言、帮助页内切换语言后返回或经帮助页往返时，已淡出的棋盘信息条文本与侧栏持续提示都会即时换成新语言；`updateGameUi` 中按钮在 `replay !== null || phase !== 'playing'` 时禁用。`#board-hint` 采用 `width: max-content; max-width: 92%` 居中自动换行（`line-height: 1.45; overflow-wrap: break-word`），不再使用 `nowrap` + 省略号截断，窄屏下英文长提示完整显示。
- **读屏播报**：`index.html` 的 `#sr-announcer`（`.sr-only`、`role="status" aria-live="polite" aria-atomic="true"`）是唯一的回合实时区域；`#next-card` 每次移动都改写形态，已移除 `aria-live`。`App.announce(message)` 先清空文本并延迟 30ms 写入（连续两次相同文本也会重读），空消息忽略；`beginRun`、`resumeRun`（非清层快照）、`advance`（带本次装配的模块）播报 `describeFloorEntry`，`handleAction` 播报 `announceTurn`，`clearTimers()` 经 `clearAnnouncer()` 取消待写定时器并清空文本。
- **瞬时反馈**：`showToast(text)` 显示 2.2 秒；`hideToast()` 清除 `toastTimer` 并移除 `.show`，`clearTimers()` 会调用它，因此开始对局、进入结算 / 回放、返回标题或重开时旧 toast 不会残留（此前只清定时器不移除 `.show`，会留下永久 toast）。
- **帮助**：记录来源屏幕，关闭后原路返回（游戏进度保持不变）；从标题页打开帮助再关闭时走 `showTitle({ preserveSeed: true })`，保留 `#seed-input` 已输入的种子；从游戏 / 结算 / 退出确认返回标题时重置输入（页面通过 `?seed=` 链接打开时恢复为分享种子，否则清空）。顶栏「玩法」按钮、`Esc` 与全局快捷键 `?` / `H` 均可打开 / 关闭帮助（输入框聚焦或对话框打开时不触发）。
- **设置**：顶栏「设置」打开原生 `<dialog>` 面板，四项开关（音效 `sound`、环境音 `ambient`、减少动态效果 `reducedMotion`、高对比配色 `highContrast`）改动后立即写入存档并调用 `App.applySettings()`：同步 `Sfx`、`AmbientMusic`、`body.reduce-motion` / `body.high-contrast` 类与 `Renderer` 的强制减少动态状态；顶栏「音效 开 / 关」按钮与其共享同一份 `settings.sound`。`App.unlockAudio()` 在首次用户手势（`installInput` 的 `onActivity`、各按钮点击、开启环境音时）同时调用 `sfx.unlock()` 与 `music.unlock()`；`music.unlock()` 仅在 `ambient` 已开启时创建音频上下文并淡入，因此默认关闭时不会产生 AudioContext。对话框打开时全局键盘输入暂停，`Esc` 原生关闭；`App.openSettings()` 记录打开前的焦点元素（默认 `#settings-btn`）且不预先 blur，`close` 事件把焦点恢复到该元素（断开时回退 `#settings-btn`），因此「完成」与 `Esc` 关闭后键盘焦点回到顶栏按钮。
- **语言（C3 完成，C5 修复叠加层同步）**：`App` 以 `resolveLanguage(save.settings.language, navigator.languages)` 得到当前语言；`applyLanguage()` 同步 `<html lang>`（`zh-CN` / `en`）、`document.title`、`applyI18n(document, lang)`（`ui/i18n.ts` 遍历 `data-i18n` / `data-i18n-html` / `data-i18n-aria` / `data-i18n-placeholder` / `data-i18n-title` / `data-i18n-content`，其中 `data-i18n-content` 用于 `<meta name="description">` 的 `doc.description`）、`#lang-btn` 文案与 aria-label、`#help-btn`、音效按钮、两个 `Renderer` 的 `setLanguage(lang)` 与 `renderHelpCta()`（按今日是否已通关把帮助页 `#help-start-label` 设为 `title.daily.start / again`，在 `renderTitle()` 中也会调用，因此帮助页 CTA 与标题页每日入口始终一致）；`renderTitle()` 另按 `plural(lang, streak, 'unit.dayOne', 'unit.day')` 更新 `#hero-streak-unit` / `#daily-streak-unit`，日历摘要、试炼最佳成绩、结算副标题与 `buildShareText` 的英文单位同样经 `plural()` 取单复数。顶栏 `#lang-btn` 调用 `toggleLanguage()`：切换 `zh ↔ en`、把明确语言写入 `settings.language` 并持久化、重新应用界面；标题页重新 `renderTitle()`（不再清空 `#seed-input`，重置只在非 `preserveSeed` 的 `showTitle()` 进入标题页时发生），游戏中经 `refreshGameView()` 刷新 `updateGameUi()` / 清层文案 / 已打开的模块三选一面板 / 仍在显示的进场横幅（回放中同步 `updateReplayControls()`），结算页重新 `showResult()` 重建标题、副标题、评级拆解、层芯片、新成就、试炼记录、统计、种子 / 模块行与按钮。在帮助页或回放中切换语言时，`closeHelp()` 会按来源调用 `refreshGameView()` 或 `showResult()`，`exitReplay()` 也经 `showResult()` 重新渲染结算页，保证返回后的动态文案与静态标记语言一致。`showResult()`、`updateReplayControls()` 与 `handleCopy()` 全部经 `t(lang, ...)` 生成文案，`buildShareText(state, lang)`、`formatGradeDetail(rating, lang)`、`formatReplayFrame(frame, lang)` 按当前语言输出；棋盘浮字与出口 / 锁定标签由 `Renderer.setLanguage` 切换 `fx.*` 文案。Playwright 默认 `locale: 'zh-CN'` 保持既有中文断言，另以 `locale: 'en-US'` 验证自动英文、切换持久化、英文试炼结算 / 复制战绩 / 回放控制条全流程，以及帮助页 / 回放中切换语言后的界面同步与种子保留。
- **退出**：游戏中点击品牌、退出按钮或按 `Esc` 打开原生 `<dialog>` 确认；确认后清除续玩快照并返回标题（取消则继续游戏）。

输入层 `ui/input.ts`：

- 键盘：方向键/WASD 仅在「游戏进行中」被拦截，标题与帮助页保留正常滚动；`Space` / `.` / `E` 在游戏进行中始终是原地翻转（即使焦点停留在顶栏按钮上也不会误触按钮）；`Enter` / `Space` 在清层面板可继续；`Esc` 退出/返回。全局快捷键 `onHelp` / `onReplay` / `onJump`：`KeyH` 或 `Shift+/`（`?`）切换帮助，`KeyR` 仅由结算页消费进入回放，`Home` / `End` 仅在回放中消费并跳到首 / 末帧（`onJump` 返回是否被消费，以决定是否阻止默认滚动）；`isTypingTarget` 只把文本类输入（`INPUT` 中除 checkbox / radio / range / button / submit / reset / color / file 外、`TEXTAREA`、`SELECT`、`contenteditable`）视为输入目标，因此回放进度滑块 `#replay-scrub` 聚焦时快捷键仍然生效；输入框聚焦（`isTypingTarget`）与 `dialog[open]` 时不触发。
- 触屏：`data-action` 方向键按钮、棋盘指针滑动（阈值 22px）与短按点按（< 450ms → 原地翻转）。`pointerdown` 首次交互同时解锁 WebAudio。

## 8. 音效

`audio/sfx.ts` 是纯 WebAudio 合成器：首次用户手势时创建 `AudioContext` 与主增益；每个音效由若干振荡器 + 指数包络组成（移动按新形态使用不同音高、校验位琶音、受击下滑锯齿波、通关六音上行等）。`playEvents` 把事件映射到音效并对同名音效做 24ms 节流与每次最多 2 次触发；`absorbed` 事件映射到 `buffer` 缓冲提示音，`teleport` 事件映射到上滑的 `teleport` 传送提示音，`platePressed` 事件映射到带机械闷响与上行音阶的 `plate` 提示音。任何音频异常都被吞掉，不影响游戏。

`audio/ambient-music.ts` 是可选环境音（`AmbientMusic`），使用**独立的 `AudioContext` 与主增益**，因此与音效开关互不影响（关闭音效时环境音照常播放，反之亦然）。`ambientChord(theme)` 为四组扇区主题提供不同的低频四音和弦（深空 A 小调 / 紫晶 B♭ / 翡翠 G / 熔金 C，均在 30–220 Hz），未知主题回退深空；`AMBIENT_VOICE_GAINS` 按低频加权、`AMBIENT_MASTER_GAIN = 0.05` 保持低音量。首次解锁（`unlock()`）时创建上下文、低通滤波器（420 Hz）与 0.045 Hz / ±110 Hz 的慢速扫频 LFO，每个和弦音由主振荡器（正弦 / 三角交替）与一架失谐 ±5 音分的正弦副振荡器组成，主增益从 0 用 `setTargetAtTime` 淡入；`setTheme` 以 0.8s 时间常数平滑滑向新和弦；`setEnabled(false)` 淡出并在 600ms 后挂起上下文，再次开启时恢复并淡入。默认存档 `ambient: false`，旧存档缺省为关。

## 9. 存档与进度

`SaveData`（`core/progress.ts`）：

```ts
{
  version: 1,
  settings: { sound: boolean, ambient: boolean, reducedMotion: boolean, highContrast: boolean, language: 'auto' | 'zh' | 'en' },
  progress: {
    bestFree: number,
    bestFreeFloor: number, // 自由回路到达过的最深扇区
    dailyStreak: number,
    lastDailyDay: string | null,
    dailyBest: Record<string, number>, // 最多保留最近 30 天
    totalRuns: number,
    totalWins: number,
    totalKills: number, // 所有对局累计击破敌人数
    trials: Partial<Record<TrialId, { bestSteps: number, bestFlips: number }>>, // 每张试炼的本地最佳
    achievements: AchievementId[] // 已解锁成就 id（按解锁顺序、去重）
  }
}
```

- `applyRunResult` 是纯函数：自由模式取最高分并更新 `bestFreeFloor`；每日模式仅通关时更新连胜与当日最佳；试炼模式仅通关时把本次步数与原地翻转次数 `trialFlipsUsed(state)` 与旧记录取最小值写入 `progress.trials[trialId]`；所有模式累计 `totalKills`；随后用更新后的进度调用 `earnedAchievements(progress, state)`，把尚未拥有的成就按名册顺序追加到 `achievements`。失败只增加 `totalRuns` 与计数类进度。
- 连胜规则（`core/daily.ts`）：同日重复通关不重复计数；上次完成日是昨天则 +1；否则重置为 1。标题页显示「有效连胜」——上次完成日早于昨天则显示 0。
- 每日记录日历（`core/daily.ts`）：`dailyCalendar(dailyBest, today, days = 14)` 以 `today` 为最后一天生成 `DailyCalendarCell[]`（`dayKey / month / day / completed / score / isToday`）；`dayKeyFromNumber` / `shiftDayKey` 用 UTC 天数做日期键换算，窗口钳制 1–60 天（非法天数回退 14），只有有限非负分数视为已完成。标题页 `#daily-calendar` 是原生 `<details>`，摘要行 `#daily-calendar-meta` 显示「完成 N 天」或「尚无记录」；展开后 `<ol id="daily-calendar-grid">` 渲染 7×2 小方格，每个 `li.calendar-cell` 带 `data-day`、`data-completed`、`is-today`（`aria-current="date"`）与完整 `aria-label`，`App.renderTitle()` 每次返回标题时重建。
- 成就系统（`core/achievements.ts`）：`ACHIEVEMENTS` 定义 10 项成就（`first-stable` 初次稳定、`flawless-floor` 一尘不染、`zero-flip-floor` 零翻转、`hunter-20` 故障克星、`streak-7` 七日不断、`deep-free` 深潜者、`grade-s` S 级回路、`iron-run` 钢铁回路、`trial-master` 试炼大师、`capacitor-6` 电容专家），阈值集中在 `BALANCE.achievements`（累计击破 20、连续 7 天、自由第 7 扇区、单局充能电容 6）。`earnedAchievements(progress, state)` 是纯函数：每日通关判定 `state.mode === 'daily' && state.phase === 'won'`（试炼通关不计入 `first-stable`）；无伤 / 钢铁回路读取 `floorLog[].integrityLost`；零翻转按 `floorLog[].steps` 把 `actions` 切成每层片段并检查不含 `wait`（旧快照缺少 actions 时跳过该层）；积累类读取 `totalKills / dailyStreak / bestFreeFloor`；`trial-master` 检查 `TRIALS` 每张试炼都在 `progress.trials` 中有记录（`applyRunResult` 先写入本局试炼记录再判定）；`capacitor-6` 检查 `state.capacitorsCharged >= BALANCE.achievements.capacitorCharges`；S 级调用 `dailyRating`（非每日返回 `null`）。`App.recordResultIfNeeded` 比较 `applyRunResult` 前后的成就集合得到 `newAchievements`：结算页在评级下方渲染 `#result-achievements` 新解锁徽章，标题页 `#achievements` 折叠卡片由 `renderAchievements` 渲染全部 10 项与解锁数，已解锁项带 `is-unlocked` 与 `data-unlocked="true"`。`achievementProgress(id, progress)` 为 4 项累计型成就（`hunter-20` / `streak-7` / `deep-free` / `trial-master`）返回 `{ current, target }`（钳制在目标值内，已解锁恒为满格），其余单局成就返回 `null`；`renderAchievements` 据此在卡片底部追加 `.achievement-meter`（进度轨 + 等宽数字 `current / target`），并把 `进度 current / target` 并入 `aria-label` / `title`（`title.achievements.progress` / `progressAria` 中英文）。
- `normalizeSave` 对未知/损坏数据做逐字段校验与回退；`settings` 的 `sound` / `ambient` / `reducedMotion` / `highContrast` 缺省分别为 `true / false / false / false`，`language` 缺省 `'auto'`（旧存档缺失字段自动补齐，非布尔值 / 非 `auto|zh|en` 回退默认）；`progress` 的 `bestFreeFloor` / `totalKills` 取非负整数，`trials` 仅保留合法 `TrialId` 键与 `{ bestSteps, bestFlips }` 非负整数记录（旧存档缺失时为 `{}`），`achievements` 经 `isAchievementId` 白名单过滤并去重（旧存档缺失时为空数组）；`save/storage.ts` 捕获 `localStorage` 不可用与 JSON 解析错误，始终返回可用存档。

### 续玩快照（`parity01.run.v1`）

- `save/storage.ts` 同时导出 `loadRun` / `persistRun` / `clearRun`（键 `parity01.run.v1`），每次行动、清层与 `advanceFloor` 之后由 `App.persistActiveRun()` 覆盖写入当前 `RunState`（JSON）；`gameOver / won`、进入结算、确认退出时清除。每次写入都同步完成，状态 JSON 只有几 KB；不保留历史多局。
- 读取时经 `normalizeRunState` 校验，任一字段不合法（含每日种子未绑定 `dayKey` / `targetFloors` 非 6、试炼种子或层号不符、`floorLog` 长度 / 连续性错误、`exitOpen` 与校验位矛盾、`bufferUsed` 超限、已按下压力板与同编号关闭联动闸门、闸门 / 干扰区 / 电容格缺 `parity`、校验位 / 压力板位掩码超限、敌人 / 物品落点、重复位置、总数不一致、超出安全整数范围）、JSON 损坏或 `localStorage` 不可用都返回 `null`，标题页按「没有可继续的回路」处理（不显示继续卡片，也不会恢复该快照）。
- 续玩条件由 `isResumable(state, today)` 决定：阶段必须为 `playing` 或 `floorClear`；自由模式与试炼始终可续；每日模式仅当 `state.dayKey === today`。
- 清层后刷新不会丢失已获得的分数与 `floorLog`：快照阶段为 `floorClear`，恢复后重新打开清层 / 模块选择面板（模块选项由 `seed + floorNumber` 确定性给出）。

## 10. 测试策略

- `tests/rng.test.ts`：确定性、范围、洗牌不修改入参、种子码往返。
- `tests/daily.test.ts`：日期键、跨月/跨年相邻判断、连胜与有效连胜、14 天记录日历（窗口、跨月 / 跨年、窗口钳制、零分保留、非法分数忽略）。
- `tests/solver.test.ts`：寻路、故障体阻挡、伤害预算、翻转次数上限、相位传送门（仅同号开启、原地翻转开启、出口被敌人占据时取消、无配对出口时按普通地板）、相位镜（无需翻转地抵消首步翻转穿过闸门并用真实规则回放清层；去掉镜面后同图无解）、压力板与联动闸门（先踩压力板开启闸门、绕路踩板、两组编号相互独立、初始开启闸门与初始按下压力板）、求解器路径经真实规则回放对照（29 个样本：4 个种子 × 扇区 3/4/6/8/10、2 张教学图、7 张试炼；清空动态敌人后校验 `floorClear` / 失血 / 步数 / 校验位 / `floorLog` 一致，生成的 3/4/6/8/10 层现已包含相位镜）、超频线圈 `bonusFlipsPerCharge` 建模（0 翻转 `#S..d1aE#` 充能电容获得翻转并回放清层）、校验位 79 枚或 `flips: 1_000_000` 时优雅返回无解而不抛错或分配巨量状态数组。
- `tests/generator.test.ts`：参数随深度增长（含 11–12 层的 13×13 尺寸、2 组压力板 / 传送门 / 相位镜 / 哨兵 / 分裂体、6 个故障体与 3 枚校验位，以及各层传送门对数、压力板组数与相位镜数量）、确定性、结构约束（含传送门成对、形态号与间隔；每组 1 块压力板 + 2 扇同编号联动闸门且初始未按下 / 关闭；相位镜数量与参数一致、无 `parity`、距起点步数 ≥ 2、与起点 / 出口曼哈顿距离 ≥ 2 且彼此曼哈顿间隔 ≥ 3）、5 个种子 × 12 层可解性、10 个种子 × 7–12 层深层分裂体 / 相位镜 / 传送门 / 压力板数量与可解性、30 个种子 × 6 层「零兜底」质量测试、每日 / 自由模式前两层固定教学图且第 3 层起按种子生成。
- `tests/hint.test.ts`：`hintForState` 返回当前状态静态求解首步并随前进重算（每日 + 生成扇区样本）、闸门需先原地翻转时提示 `wait`、利用剩余翻转 / 完整度避免致死静态路线（可等待绕开伤害 / 无翻转只能硬吃 / 仅剩 1 完整度时不提示）、敌人封路与非 `playing` 阶段无提示、敌人阶段会致死的首步被拒绝（只剩 1 点完整度与 0 次翻转的哨兵残局返回空提示，逐步跟随提示 6 步保持存活并停在该残局）、可击破挡路敌人以重新打开路线、踏入已解锁出口的最后一步仍被提示、超频线圈充能电容获得额外翻转（0 翻转 `#S..d1aE#` 无模块无提示 / 超频线圈逐步跟随 7 步清层）、缓冲核心剩余吸收折算静态伤害（1 完整度 + 缓冲核心清层且完整度不变，叠加缓冲剩余 1 次可提示 / 2 次用尽后无提示）。
- `tests/modules.test.ts`：三选一确定性、选项不重复且随种子/层变化、八类模块元数据、效果叠加（含超频线圈 / 共振器翻转加成与余能回收清层加分、负剩余翻转为 0）、展示格式（含中英文超频线圈 / 余能回收 / 共振器）。
- `tests/rules.test.ts`：移动/翻转/阻挡、闸门、干扰区与死亡、电容一次性、相位传送门（同号传送且只翻转一次、错号停在入口、原地翻转开启、按对配对、出口被占取消、无出口按普通格、分裂体不在传送门格生成）、相位镜（落点取消翻转并暴露 `willInvert`、下一步通过闸门 1、普通地面同图被挡、镜面原地翻转抵消但仍耗次数、敌人阶段按镜后形态结算）、校验位与出口锁、故障体击破/反击/抵消/移动/被闸门阻挡、哨兵（视线判定、同行/同列射击、墙与闸门遮挡、斜向不命中、同号击破 +50、猎手加成、缓冲核心吸收）、分裂体（固定不动与错号阻挡、按上/右/下/左顺序分裂为先 0 后 1 两只故障体、新分裂故障体当回合不行动、旧格可作分裂位、无空格湮灭、单空格只生成一只、跳过墙 / 闸门 / 出口、猎手加成）、压力板与联动闸门（关闭拦路且阻挡视线、`blocked` 原因为 `shutter`、落入或原地翻转按下压力板并开启同编号全部闸门、预览 `pressesPlate` / `opensLinkId`、已按下不重复触发、无对应闸门时开启列表为空、哨兵视线与射击、故障体寻路、分裂体不生成在联动闸门上）、预览、层间推进与每日胜利，以及层间模块（记录合法选项、忽略未提供选项与终层选择、七类效果与叠加（含超频线圈充能电容 +1 翻转与叠加、余能回收按剩余翻转为清层奖励加分：0 翻转 / 用掉翻转 / 叠加 2 枚）、缓冲吸收与防致命一击、叠加缓冲每层多次吸收（2 枚吸收前两次伤害、第三次正常受伤）、跨层重置）。`tests/helpers.ts` 提供 ASCII 地图 DSL（`# . S E 0 1 x y c d a m g h s t p q 2 3 4 5 i L M K N k n`，`s/t` 为形态 0/1 哨兵，`p/q` 为形态 0/1 分裂体，`2/3` 与 `4/5` 为第 1/2 对传送门入口 / 出口，`i` 为相位镜，`L/M` 为编号 1/2 压力板，`K/N` 为关闭、`k/n` 为开启的编号 1/2 联动闸门）。
- `tests/progress.test.ts`：自由/每日成绩合并、连胜与断签、最佳分保护、30 天裁剪、损坏存档归一化、设置项默认值（含 `ambient`）与非法值回退、成就进度字段（`totalKills` / `bestFreeFloor` 取整与回退、成就白名单过滤去重、旧存档兼容）。
- `tests/storage.test.ts`：存档与续玩快照的读写往返、清除、损坏 JSON 回退、局部字段归一化、存储抛错时不崩溃。
- `tests/rating.test.ts`：步数预算（真实每日 `parStepsFor(6, 15) === 165`）、按 3 个日期核对真实每日总数（15 校验位 / 29 数据核，逐层 2/2、2/1、2/5、3/6、3/7、3/8）与步数预算、仅对通关每日返回评级、S/A/B/C 各档边界（完整度、数据核比例 18 枚为 S / 17 枚降为 A、步数 165 为 S / 166 降为 A）、稳压器扩展完整度上限、得分拆解文本（`≤165 步 / steps`）、每层评价与无数据核楼层。
- `tests/resume.test.ts`：真实自由 / 每日快照的 JSON 往返与行为一致性、`floorClear` 快照（含模块与楼层记录，含两层连续历史）、操作日志与 `modulePicks` 往返、旧快照缺少回放字段时补空数组、相位镜快照往返与物品不可压镜面、传送门图块快照往返与非法 `role` / `pairId` / 缺失入口形态号拒绝、压力板与联动闸门快照往返及非法 `linkId` / `pressed` / `open` 拒绝、已按下压力板与同编号仍关闭闸门（含 `open` 缺省）拒绝而按下压力板且同编号闸门全开 / 未按板搭配初始开启闸门接受、每日快照种子必须等于 `seedForDay(dayKey)`（篡改种子或换日不换种子拒绝）、每日 `targetFloors` 必须为 6、试炼种子 / 层号不匹配拒绝、`floorLog` 长度与楼层号连续校验、锁定出口但全校验位已收集拒绝、`bufferUsed` 超过缓冲核心数量拒绝、`gate` / `static` / `capacitor` 缺 `parity` 拒绝、校验位 >16 或不同压力板 `linkId` >8 拒绝、`flips` / `maxIntegrity` 超过 99 的合法深层快照接受、缓冲吸收次数往返与旧布尔快照归一化（`true` → 1 / `false` → 0，无缓冲模块时拒绝 `true`）、拒绝非对象 / 版本 / 模式 / 日期 / 阶段 / 计数 / 模块 / 图块 / 玩家 / 敌人 / 物品 / 出口 / 非法 `actions` 与 `modulePicks` 等字段、敌人与物品落点 / 重复位置 / 玩家重叠 / 总数一致性 / 出口开启与安全整数边界（含敌人可停在出口、已收集物品可留在玩家脚下的合法例外），以及 `isResumable` 的同日、隔日与已结束规则。
- `tests/replay.test.ts`：操作日志按顺序记录被接受的动作并跳过被阻挡的尝试、记录清层与致命一击的那一手、`advanceFloor` 记录有效 / 无效 / 未提供的模块选择且终层不追加、完整每日通关逐帧重放与终态深度一致且不修改源状态、失败局重放至 `gameOver` 帧、自由模式进行中重放、跳过已失效动作并忽略结束后多余动作、`formatReplayFrame` 的全部文案分支；通关 / 失败局的铺路复用 `e2e/helpers.ts` 中考虑敌人动态的 A* 规划器与 BFS 速死规划器（不再依赖静态求解器碰运气）。
- `tests/share.test.ts`：各阶段清除层数、每日（真实每日 15 校验位 / 29 数据核，逐层合计 2/2、2/1、2/5、3/6、3/7、3/8）/ 自由模式战绩分享文本与种子码、评级与每层评价行（未通关 / 自由模式不出现）、已装配模块行、种子分享链接的解析与构建（`sharedSeedFromSearch` 空 / 非法 / 大小写与 7 位填充、`buildSeedLink` 保留其他参数并清除 hash）。
- `tests/simulate.test.ts`：确定性、早期楼层 100% 可解且 0 兜底、第 1–2 层为固定教学图的实际配置（内墙 / 闸门 / 干扰格 / 电容 / 校验位 / 数据核 / 步数 / 原地翻转 / 相位镜 0）、第 3 层起按层平均配置（闸门 / 传送门 / 压力板 / 相位镜 / 故障体 / 哨兵 / 分裂体 / 校验位）与深层分裂体 / 相位镜均值、参数钳制、Markdown 报告结构（含教学层说明、相位镜与压力板列）与行数（describe 级超时 30s）。
- `tests/floor-view.test.ts`：全部地图字符渲染（含 `2/3/4/5` 传送门、`i` 相位镜与 `L/M/K/N/k/n` 压力板 / 联动闸门）、`void` 与已收集物品、路径箭头格式、第 1–2 层默认预览教学图且 `raw` 跳过教学层、4 层预览的确定性与统计、10 层 13×13 与分裂体 / 传送门 / 压力板 / 联动闸门 / 相位镜数量、预算不足时的不可解输出。
- `tests/sector-theme.test.ts`：每 3 层切换主题与 4 档循环（1–12 层及 13/16/19/22 层）、非法层数（0 / 负数 / NaN / Infinity / 小数）钳制、四组色板与纹理互异且 `accent` 与 `accentRgb` 一致。
- `tests/ambient-music.test.ts`：四组扇区主题各有独立低频和弦（长度与声部增益一致、升序、30–220 Hz）、未知主题回退深空、主增益保持低音量且声部增益由低到高递减。
- `tests/strings.test.ts`：`resolveLanguage` 对 `auto`（zh-CN / zh-TW / en-US / fr-FR / 空列表）与显式 `zh` / `en` 的选择、`htmlLang` / `nextLanguage` / `localized`、`isLanguagePreference` 白名单、`t()` 占位符插值（中英文数量 / 试炼 / 日历文案）、`plural()` 与英文单数单位（`1 day completed`、`streak 1 day`、`Best 1 step · 0 flips`、`Best 9 steps · 1 flip`、`Trial 01 cleared · 9 steps · 1 flip …`、`1 sector cleared`）以及 `doc.description` / `fx.exit` / `fx.lock` / `fx.mirror` / 帮助页触屏与模式标题文案。
- `tests/size-budget.test.ts`：字节格式化、全部通过时的统计与报告文案、原始与 gzip 同时超限时逐项差值、仅 gzip 超限、缺失 / 重复测量与非法预算限值的报错。
- `tests/achievements.test.ts`：10 项成就元数据唯一且字段完整、每日通关与 S 评级条件、无伤清层与钢铁回路（逐层受损检查）、按 `floorLog.steps` 切分 `actions` 判定零翻转清层（含旧快照缺 actions）、累计计数器阈值（19/20 击破、6/7 天、6/7 层）、`applyRunResult` 累计计数并幂等追加新成就、连续 7 天每日通关解锁 `streak-7`、全部试炼记录解锁 `trial-master`（含经 `applyRunResult` 写入最后一张试炼后解锁）与单局充能电容达阈值解锁 `capacitor-6`、`achievementProgress` 对 4 项累计成就返回钳制后的 `{ current, target }`（超出阈值钳到目标、已解锁恒满格）、单局成就返回 `null`。
- `tests/tutorial.test.ts`：两张教学图的元数据与 9×9 结构、每次构建返回全新确定性楼层、第 1 层闸门 + 干扰区（无敌人）与第 2 层闸门 + 干扰区 + 故障体、零失血可解且第 2 层最优路径需要原地翻转、按真实规则与敌人动态均可无伤通关、`resolveFloor` 前两层返回教学图且第 3 层起与 `generateFloor` 一致、每日 / 自由模式第 1–2 层被教学图替换且第 3 层起与 `generateFloor(seed, 3)` 一致、试炼模式不受影响。
- `tests/announce.test.ts`：`announceTurn` 对纯移动输出状态行、阻挡与锁定出口返回空串、校验位 / 数据核 / 电容格得分、干扰区 / 故障体 / 哨兵伤害来源与缓冲吸收、击破种类与分裂体 2 / 1 / 0 只子体、传送 / 压力板 / 相位镜 / 抵消、清层与致死回合省略状态行、重复片段去重，以及 `describeFloorEntry` 对教学层 / 扇区 / 试炼与模块的中英文播报。
- `tests/trials.test.ts`：试炼元数据唯一 / 查询 / 索引（`targetFloorsFor('trial') === 1`）、地图解析的确定性结构、全部图块字符解析与非法地图（过小 / 行宽不一 / 未知字符 / 缺起点 / 缺出口 / 无校验位）报错、第 6 张「回声哨廊」的 9×9 结构 / 哨兵与分裂体配置 / 3 扇闸门 / 击破分裂体后受闸门限制只裂变 1 个故障体 / 零伤 2 击杀通关、第 7 张「镜面回廊」的 9×9 结构（4 面相位镜 / 4 扇闸门 / 无敌人 / 2 校验位 / 1 数据核 / 1 电容）/ 去掉相位镜后静态无解 / 零失血可解且真实规则规划 16 步 0 翻转 4 次 `inverted` 通关（200 分）、第 8 张「棱镜回廊」的 9×9 三线回廊结构（6 面相位镜 / 7 扇闸门 / 1 块干扰区 / 无敌人 / 2 校验位 / 1 数据核 / 2 电容）/ 去掉相位镜后 3 失血预算静态无解 / 零失血可解且真实规则规划 25 步 1 次翻转 4 次 `inverted` 通关（245 分）、`createRun` 试炼字段与非法 `trialId` 回退、`runTheme` 与 `trialFlipsUsed`、8 张试炼按真实规则规划均可通关、试炼回放文案、失败局重放与分享文本、`applyRunResult` 仅通关记录并保留最小步数 / 翻转、`normalizeSave` 对 `trials` 字段白名单过滤与旧存档兼容、试炼续玩快照往返与非法 `mode / trialId / dayKey / targetFloors` 拒绝、旧自由快照缺 `trialId` 兼容、试炼通关不解锁 `first-stable` / `grade-s`、8 张试炼逐张经真实规则规划通关并 `applyRunResult` 后解锁 `trial-master`（前 7 张不解锁）。

当前共 **259 项单元测试**，覆盖率门槛写在 `vite.config.ts`：包含 `src/core/**`（不含纯类型文件）、`src/save/**`、`src/content/**` 与 `src/ui/share.ts`，要求语句 / 函数 / 行 ≥ 90%、分支 ≥ 85%（最近全量运行实测语句 94.91%、分支 91.07%、函数 97.23%、行 97.37%）。

### E2E（Playwright）

`e2e/` 对**生产构建**（`vite preview`）运行 31 项测试，分 `desktop`（1280×800）与 `mobile`（390×844，触摸）两个项目（均固定 `locale: 'zh-CN'`，另有一组 `en-US` 语言用例）：

- `e2e/helpers.ts`：在 Node 侧直接导入纯函数核心，以固定日期的每日种子运行加权 A* 规划器得到整局 6 层的动作序列（以及用于失败流程的 BFS「速死」序列）；`buildDailyPlan(dayKey, pickIndices?)` 同时记录每层三选一候选、按指定位置选择模块并调用 `advanceFloor(state, pick)`。规划器在行动前用 `previewMove` 剪枝、使用精简状态键与启发式（玩家 + 出口 + 剩余校验位的最小生成树下界，边权为考虑墙体 / 闸门 / 压力板联动的松弛最短路），将带模块的整局规划控制在约 1 秒；不依赖浏览器内的 DEV 调试钩子，也不在运行时搜索。`stateKey` 包含 `bufferUsed` 与每块压力板 / 联动闸门的按下 / 开启状态，确保缓冲消耗或联动世界状态不同时不会被错误合并。
- `e2e/game.desktop.spec.ts`：固定时钟 `page.clock.setFixedTime` 让每日种子可复现；标题页用例校验 `#btn-daily` / `#btn-hero-daily` 文案与 `#hero-streak` / `#hero-best` 初始状态，并点击 hero CTA 进入每日回路；新增清层 / 模块弹层键盘焦点用例（清层单按钮 Tab / Shift+Tab 保持焦点、主动 blur 后 Tab 拉回；模块三选一 Tab 0→1→2→0 与 Shift+Tab 反向；提示含 Tab / Esc；Esc 打开退出确认、取消后仍在模块弹层且 Tab 聚焦 `.module-option`）；帮助页用例核对 7 个模块条目（含「余能回收 / Salvage Cell」标题与说明）；用真实键盘事件逐手输入通关 6 层（前两层为固定教学图，第 3–6 层由当日种子生成），核对清层面板、三选一面板（选项顺序与 `data-module` 一致）、方向键 + `Enter` / 默认焦点 `Enter` / 数字键三种键盘选择路径、HUD 模块行、HUD 主题标签（第 1–3 层「深空 · SPACE」、第 4–6 层「紫晶 · VIOLET」及对应 `data-sector-theme`）、结算分数/步数/完整度/模块/评级徽章与每层芯片、新解锁成就徽章（`#result-achievements` 与存档 `achievements` / `totalKills` 对照 `applyRunResult` 预期）、`localStorage` 连胜与最佳分、复制战绩、返回标题与日历「完成 1 天」/ 今日格子，并展开标题页「成就」卡片核对解锁数、项目总数与已解锁 / 未解锁样式；并在结算后进入「重放本局」：校验回放视图（模式胶囊、步数计数、起点 / 清层 / 模块装配 / 通关文案）、按钮与 `← →` 步进、`Space` 自动播放与暂停、拖动滑块到末帧后 HUD 分数 / 步数 / 模块与真实终局一致、滑块聚焦时 `Home` / `Space` / `End` / `Esc` 仍驱动回放，退出回放后不留下 `parity01.run.v1` 且存档字节不变；另有一项试炼用例（用规划器打通「双闸初试」，核对 8 张试炼卡片与「回声哨廊」「镜面回廊」「棱镜回廊」卡片、HUD「试炼模式」/「试炼 01 · 双闸初试」、`TRIAL CLEAR`、结算 `#result-trial` 本次 / 最佳成绩与新纪录、种子与模块隐藏、「再试一次」、存档 `progress.trials.gates` 与返回标题后卡片的 `data-cleared` / 最佳文案 / 「再次挑战」）。另外覆盖标题页 14 天日历（预置旧版存档 `dailyBest` → 默认折叠、摘要、14 格、完成 / 未完成 / 今天 / 窗口外日期与 aria-label，且缺少成就字段时显示 0 / 10）、自定义种子校验、自由模式开局与退出确认、完整度归零结算（含失败局回放：步数计数与退出回放）、帮助页状态保持、音效开关持久化、设置面板（四项开关即时生效、环境音与音效开关互不影响、`body` 类名与游戏 / 演示棋盘对比度滤镜、存档写入、刷新后保持、关闭 / Esc 后焦点回到「设置」按钮并恢复默认）、`prefers-contrast: more` 媒体偏好（无 `body.high-contrast` 类时同样切换黑底白字并给两块棋盘加滤镜，且校验 `--ink-soft` / `--ink-faint` 辅助文字在纸面上的对比度 ≥ 4.5:1），以及续玩流程（行动中刷新 → 标题「继续上局」→ 恢复 HUD 与形态 → 确认退出后清除快照；清层后刷新 → 恢复清层面板 → 选择模块进入下一层）；并通过 `file://` 直接打开 `dist/play.html` 验证单文件离线版（样式已加载、可开局移动 / 翻转、控制台零报错），再打开根目录 `index.html` 验证自动跳转到 `play.html`；另有标题页实时演示用例（`#hero-board-canvas` 可见且尺寸 > 200px、`实时演示` 徽章与 `试炼 01 · 双闸初试` 说明，点击 `#hero-try` 进入试炼 01 且步数 0 / 翻转 3）；以及 PWA 用例（manifest / apple-touch-icon 链接、manifest 字段与全部图标可访问、等待 Service Worker 就绪并接管、检查 `parity01-*` 缓存包含 `index.html` / manifest / 图标，随后 `context.setOffline(true)` 刷新仍能打开标题页并进入每日第 1 扇区移动一步）；以及快捷键用例（种子输入框打字不触发快捷键；标题与游戏中 `?` / `H` 开关帮助并保持棋盘状态；打通试炼 01 后在结算页按 `R` 进入回放、`End` / `Home` 跳到末帧 / 首帧、`Esc` 退出）；以及提示用例（每日第 1 扇区点击 `#btn-hint` 显示 `提示：向上移动` 信息条与 `#hint-note` 持续提示，等待棋盘信息条淡出后侧栏提示仍可见，切换语言两者同步更新为 `Hint: move up` 再切回中文，行动后提示隐藏并可再次点击显示；并预置停在哨兵射击线前的续玩快照，点击 `#btn-hint` 显示 `没有找到安全的下一步`（信息条与 `#hint-note` 均为警示样式）而非致死的 `提示：向左移动`，按 `ArrowUp` 后步数 7、完整度 1/4 且未进入结算）；以及种子链接用例（打开 `/?seed=000003f` 自动填入 `000003F` 并提示已载入，开始自由回路使用种子 123；空输入点击「复制种子链接」生成随机 7 位码并复制带 `?seed=` 的链接，输入 `abc` 规范为规范种子码，非法输入提示错误）；以及自由模式种子链接闭环用例「copies a seed link from the free-run result and keeps the shared seed on return」（打开 `/?seed=000003f` 开始自由回路并走到完整度归零，结算页种子行显示 `种子 · 000003F` 且 `#btn-result-seed-link` 可见，点击后 toast「种子链接已复制」且剪贴板含 `?seed=000003F`，切换语言按钮变为 `Copy seed link` 再切回中文，返回标题后 `#seed-input` 保留 `000003F`；每日通关与试炼结算用例断言 `#btn-result-seed-link` 隐藏，自由模式失败结算用例断言其可见）；以及交互细节用例（标题页输入种子后经按钮与 `H` 开关帮助仍保留输入；切换音效出现 toast 后立即开始每日回路，toast 隐藏且不残留；每日通关用例在复制战绩并返回标题后断言 toast 隐藏）；以及读屏播报用例「announces turn outcomes through a polite live region」（`#next-card` 无 `aria-live`、`#sr-announcer` 为 `role=status` `aria-live=polite`、开局入场播报、普通移动状态行、撞墙后保持上一次播报、续玩干扰区快照命中播报 `干扰区命中 −1…`、切换英文后下一回合播报英文状态行）。
- `e2e/game.mobile.spec.ts`：验证无横向溢出（含展开 14 天日历后 14 格可见）、NEXT 卡片位于棋盘上方，方向键、点按棋盘、翻转按钮与滑动输入的组合，以及翻转次数耗尽后的禁用状态与退出弹窗；另覆盖英文长提示换行（预置出口锁定残局快照，英文 `Exit is locked — collect every shard in this sector first` 在 390px 下折成两行、`scrollWidth === clientWidth`、完整位于棋盘框内、页面无横向溢出）。
- `PARITY//01 language`（`e2e/game.desktop.spec.ts`，`locale: 'en-US'`）：非中文浏览器首次打开默认英文（`<html lang="en">`、标题页 / 试炼 / 成就 / 设置弹窗 / 帮助页文案与占位符、`#hero-streak-unit` 复数 `days`）、点击 `#lang-btn` 切到中文并持久化 `settings.language = 'zh'`、刷新保持中文；再切回英文持久化 `'en'` 并刷新保持。第二项用例从标题页实时演示进入试炼 01 并通关，核对英文清层 / 结算页（`TRIAL 01 · Twin Gates`、`Trial cleared`、副标题 `Trial 01 cleared · 9 steps · 1 flip · best 9 steps · 1 flip`、试炼统计标签、`New best`、`Spotless` 新成就、四个英文按钮）、复制战绩英文文本（含 `1 flip`）与按钮回退、以及英文回放控制条（`Step 1 / 11`、`Start · Trial`、`Move down · Sector 01`、Prev / Next / Exit replay / Play-Pause）。第三项用例覆盖语言切换一致性：标题页输入种子后切换语言不丢失输入且 `<meta name="description">` 同步；在每日游戏的帮助页中切到中文后返回，HUD 模式 / 扇区 / 主题 / 模块 / 翻转提示与棋盘 `aria-label` 全部刷新为中文；在试炼回放中切到英文时控制条即时更新（`← Prev`、`Start · Trial`），退出回放后结算页标题 / 眉题与四个按钮均为英文。第四项用例预置今日已通关且 `dailyStreak = 1`、试炼记录 `gates { 1, 0 }` / `hazards { 9, 1 }` 的存档：标题页显示 `Streak 1 day`、`1 day completed`、`Replay today's run`（主 CTA 与 `#btn-daily-label` 一致）、`Best 1 step · 0 flips` 与 `Best 9 steps · 1 flip`；打开帮助页 CTA 为 `Replay today's run`，切换语言后 `#help-start-label` 变为「再次挑战今日回路」，切回英文恢复，返回标题后单数单位保持。

CI（`.github/workflows/ci.yml`）把 `lint`（格式 + ESLint + 类型）、`unit`（覆盖率）、`build`（构建后运行 `npm run size` 做体积预算检查）、`e2e` 拆成 4 个必需检查；`e2e` 复用 `build` 上传的 `dist` 工件，失败时上传 Playwright 报告。本地对应命令：`npm run check`、`npm run build`、`npm run test:e2e`。

## 11. 扩展指南

### 新增一种图块

1. `core/types.ts` 的 `TileType` 增加类型；若需要，在 `Tile` 增加字段。
2. `core/rules.ts`：在 `previewMove` 与 `applyAction` 的落点结算中加入规则；确保 `advanceFloor`/克隆逻辑兼容。
3. `core/solver.ts`：同步移动成本、阻挡与能力变化（若引入新的状态维度，扩展状态编码）。
4. `core/generator.ts`：放置逻辑与数量参数；保证 `solveFloor` 通过。
5. `render/renderer.ts`：`drawTile` 与 `drawHints`；`ui/app.ts` 的提示文案；`index.html` 图例与帮助页。
6. 测试：`helpers.ts` 增加地图字符，补规则、求解器与生成器测试。

### 新增一种敌人

1. `types.ts` 扩展 `EnemyKind`（如需要增加字段）。
2. `rules.ts` 的 `resolveEnemyPhase` 与 `previewMove` 增加行为；保持按 `id` 顺序结算。
3. `solver.ts`/`generator.ts` 的保守假设需更新（目前把所有故障体当成静止障碍）。
4. `renderer.ts` 增加外观与事件表现；`sfx.ts` 可增加音效；补测试。

### 局间强化 / 模块

已实现（见 4.1「强化模块」）：`RunState` 持有 `modules: ModuleId[]` 与 `bufferUsed`（本层已消耗的缓冲吸收次数），`balance.ts` 集中数值，`core/modules.ts` 提供 `MODULES`、`rollModuleChoices` 与各效果函数，`advanceFloor` 接受可选的层间选择，`solver/generator` 仍按基础值验证可解性，UI 在 `floorClear` 与下一层之间插入三选一面板。新增模块时：

1. `types.ts` 的 `ModuleId` 增加 id；`balance.ts` 的 `BALANCE.modules` 增加对应数值。
2. `core/modules.ts`：在 `MODULE_IDS`、`MODULES` 与相应效果函数中加入新模块（须为纯函数，读取 `modules` 数组）。
3. `core/rules.ts`：在 `applyAction`（伤害、拾取、击破等）或 `advanceFloor`（生成下一层时）消费新效果；需要新事件时同步 `GameEvent`、`sfx.ts` 与 `renderer.ts`。
4. `index.html` 帮助页与测试：`tests/modules.test.ts`、`tests/rules.test.ts`；若影响搜索状态，记得同步 `e2e/helpers.ts` 的 `stateKey`。

### 新屏幕 / 新流程

优先在 `ui/app.ts` 扩展 `Screen` 联合类型与 `showScreen`，保持「核心纯函数 → 事件 → 表现」的边界；不要在 `core/` 引入 DOM。

## 12. 已知权衡与后续方向

- 续玩快照只保留最近一局（`parity01.run.v1`），开始新局会覆盖；每日快照仅当天有效；不保存历史多局或撤销栈。
- 每日种子按**本地日期**生成，不同时区玩家在各自日历日拿到各自的图。
- 生成器保证的是静态可解性（故障体按初始位置阻挡），不保证存在「零伤害」路线；故障体是动态压力来源。
- Canvas 无离屏缓存；当前棋盘规模下每帧绘制开销可忽略，若未来图块更复杂可缓存静态层。
- 没有后端与遥测；所有统计都在本地浏览器。
