export type Language = 'zh' | 'en';
export type LanguagePreference = 'auto' | Language;

const STRINGS = {
  'doc.title': { zh: 'PARITY//01 · 零一回路', en: 'PARITY//01 · Zero-One Circuit' },
  'doc.description': {
    zh: 'PARITY//01 零一回路：每一步都在 0 与 1 之间翻转的轻量回合制 Roguelike 解谜游戏。每日回路与自由模式。',
    en: 'PARITY//01 Zero-One Circuit — a lightweight turn-based roguelike puzzle where every step flips you between 0 and 1. Daily runs, free runs and trials.',
  },

  'topbar.brand': { zh: 'PARITY 01 · 返回标题', en: 'PARITY 01 · Back to title' },
  'topbar.soundOn': { zh: '音效 开', en: 'Sound On' },
  'topbar.soundOff': { zh: '音效 关', en: 'Sound Off' },
  'topbar.settings': { zh: '设置', en: 'Settings' },
  'topbar.help': { zh: '玩法', en: 'How to play' },
  'topbar.closeHelp': { zh: '关闭玩法', en: 'Close help' },
  'topbar.langToEn': { zh: 'EN', en: 'EN' },
  'topbar.langToZh': { zh: '中文', en: '中文' },
  'topbar.langAriaToEn': { zh: '切换到英文', en: 'Switch to English' },
  'topbar.langAriaToZh': { zh: '切换到中文', en: 'Switch to Chinese' },

  'toast.soundOn': { zh: '音效已开启', en: 'Sound effects on' },
  'toast.soundOff': { zh: '音效已关闭', en: 'Sound effects off' },

  'title.logoSub': { zh: '零一回路', en: 'ZERO-ONE CIRCUIT' },
  'title.tagline': { zh: '每一步，都翻转世界。', en: 'Every step flips the world.' },
  'title.ledeHtml': {
    zh: '你是主机深处一枚迷路的比特。每次行动都会在 <b class="z">0</b> 与 <b class="o">1</b> 之间翻转——看准下一次形态，穿过闸门、避开干扰、击破故障体，带着校验位抵达出口。',
    en: 'You are a stray bit deep inside the mainframe. Every action flips you between <b class="z">0</b> and <b class="o">1</b> — read your next parity, slip through gates, dodge hazards, break glitches, and reach the exit with every shard.',
  },
  'title.rulesAria': { zh: '核心规则', en: 'Core rules' },
  'title.rule1': { zh: '行动即翻转', en: 'Every action flips' },
  'title.rule2': { zh: '落点按新形态结算', en: 'Resolve tiles with your new parity' },
  'title.rule3': { zh: '集齐校验位，解锁出口', en: 'Collect all shards to unlock the exit' },

  'title.modesAria': { zh: '选择模式', en: 'Choose a mode' },
  'title.preview.aria': { zh: '实时演示', en: 'Live preview' },
  'title.preview.canvasAria': {
    zh: '试炼「双闸初试」实时演示棋盘',
    en: 'Live demo board of the Twin Gates trial',
  },
  'title.preview.live': { zh: '实时演示', en: 'Live demo' },
  'title.preview.caption': { zh: '试炼 01 · 双闸初试', en: 'Trial 01 · Twin Gates' },
  'title.preview.try': { zh: '试玩这一关', en: 'Play this trial' },
  'title.resume.title': { zh: '继续上局', en: 'Continue run' },
  'title.resume.button': { zh: '继续游戏', en: 'Resume game' },
  'title.resume.daily': { zh: '每日回路', en: 'Daily Run' },
  'title.resume.free': { zh: '自由回路', en: 'Free Run' },
  'title.resume.trial': { zh: '试炼 {index} · {name}', en: 'Trial {index} · {name}' },
  'title.resume.sector': { zh: '扇区 {floor} / {total}', en: 'Sector {floor} / {total}' },
  'title.resume.sectorOpen': { zh: '扇区 {floor}', en: 'Sector {floor}' },
  'title.resume.cleared': { zh: ' · 扇区已清除', en: ' · sector cleared' },
  'title.resume.summary': {
    zh: '{mode} · {sector}{suffix} · 得分 {score}',
    en: '{mode} · {sector}{suffix} · Score {score}',
  },

  'title.daily.name': { zh: '每日回路', en: 'Daily Run' },
  'title.daily.desc': {
    zh: '每天同一颗种子，6 个扇区，同图竞技。',
    en: 'One seed per day, six sectors — everyone plays the same map.',
  },
  'title.daily.streak': { zh: '连续完成', en: 'Streak' },
  'title.daily.best': { zh: '今日最佳', en: "Today's best" },
  'title.daily.done': {
    zh: '今日回路已稳定 · 可再次挑战刷新分数',
    en: "Today's run is stable · replay to improve your score",
  },
  'title.daily.start': { zh: '开始今日回路', en: "Start today's run" },
  'title.daily.again': { zh: '再次挑战今日回路', en: "Replay today's run" },
  'title.calendar.title': { zh: '每日记录 · 最近 14 天', en: 'Daily history · last 14 days' },
  'title.calendar.aria': {
    zh: '最近 14 天每日回路记录',
    en: 'Daily run history for the last 14 days',
  },
  'title.calendar.none': { zh: '尚无记录', en: 'No runs yet' },
  'title.calendar.days': { zh: '完成 {count} 天', en: '{count} {dayUnit} completed' },
  'title.calendar.pending': { zh: '待挑战', en: 'Pending' },
  'title.calendar.score': { zh: '{score} 分', en: '{score} pts' },
  'title.calendar.todayPending': { zh: '今日待挑战', en: 'Today: pending' },
  'title.calendar.incomplete': { zh: '未完成', en: 'Incomplete' },
  'title.calendar.todaySuffix': { zh: '（今天）', en: ' (today)' },
  'title.calendar.label': { zh: '{date}{today} · {status}', en: '{date}{today} · {status}' },

  'title.free.name': { zh: '自由回路', en: 'Free Run' },
  'title.free.tag': { zh: '无限扇区', en: 'Endless' },
  'title.free.desc': {
    zh: '随机种子，越走越深，看看你能撑到第几扇区。',
    en: 'A random seed, deeper and deeper — see how far you can go.',
  },
  'title.free.best': { zh: '历史最高分', en: 'Best score' },
  'title.free.runs': { zh: '已运行', en: 'Total runs' },
  'title.free.runsUnit': { zh: '次', en: '' },
  'title.free.seedLabel': { zh: '自定义种子', en: 'Custom seed' },
  'title.free.seedPlaceholder': { zh: '自定义种子（可选）', en: 'Custom seed (optional)' },
  'title.free.start': { zh: '开始自由回路', en: 'Start free run' },
  'title.free.seedNote': {
    zh: '输入好友分享的 1–7 位种子，或打开带 ?seed= 的链接，即可复现同一局地图。',
    en: 'Enter a 1–7 character seed from a friend, or open a link with ?seed=, to replay the same map.',
  },
  'title.free.shareSeed': { zh: '复制种子链接', en: 'Copy seed link' },
  'title.free.shareSeedTitle': {
    zh: '复制带当前种子的链接；输入框为空时生成一个随机种子',
    en: 'Copy a link with this seed; generates a random seed when the field is empty',
  },

  'title.achievements.title': { zh: '成就', en: 'Achievements' },
  'title.achievements.aria': { zh: '成就列表', en: 'Achievements list' },
  'title.achievements.meta': {
    zh: '{unlocked} / {total} 已解锁',
    en: '{unlocked} / {total} unlocked',
  },
  'title.achievements.unlocked': { zh: '已解锁', en: 'Unlocked' },
  'title.achievements.locked': { zh: '未解锁', en: 'Locked' },
  'title.achievements.label': {
    zh: '{state}：{name} — {description}',
    en: '{state}: {name} — {description}',
  },
  'title.achievements.progress': { zh: '{current} / {target}', en: '{current} / {target}' },
  'title.achievements.progressAria': {
    zh: '进度 {current} / {target}',
    en: 'Progress {current} / {target}',
  },

  'title.trials.name': { zh: '试炼模式', en: 'Trials' },
  'title.trials.note': {
    zh: '8 张手作小地图 · 无强化模块 · 记录最少步数与最少翻转',
    en: '8 handcrafted maps · no modules · tracks best steps and flips',
  },
  'title.trials.aria': { zh: '试炼关卡', en: 'Trial maps' },
  'title.trials.best': {
    zh: '最少步数 {steps} · 最少翻转 {flips}',
    en: 'Best {steps} {stepsUnit} · {flips} {flipsUnit}',
  },
  'title.trials.empty': { zh: '尚未通过 · 暂无记录', en: 'Not cleared · no record yet' },
  'title.trials.bestTitle': {
    zh: '本地最佳：{steps} 步 · {flips} 次原地翻转',
    en: 'Local best: steps {steps} · in-place flips {flips}',
  },
  'title.trials.emptyTitle': {
    zh: '通过试炼后记录最少步数与最少翻转次数',
    en: 'Clear the trial to record your best steps and flips',
  },
  'title.trials.start': { zh: '开始试炼', en: 'Start trial' },
  'title.trials.again': { zh: '再次挑战', en: 'Try again' },
  'title.trials.buttonAria': {
    zh: '试炼 {index}：{name} — {action}',
    en: 'Trial {index}: {name} — {action}',
  },

  'title.foot.hint': {
    zh: '方向键或 WASD 移动 · 空格原地翻转 · 支持触屏滑动',
    en: 'Arrows or WASD to move · Space to flip · touch swipe supported',
  },

  'help.title': { zh: '三步读懂回路', en: 'Learn the loop in three steps' },
  'help.lede': {
    zh: '回合制、无时间压力。每一手都可以慢慢想。',
    en: 'Turn-based, no timer. Take your time with every move.',
  },
  'help.step1.title': { zh: '行动即翻转', en: 'Every action flips' },
  'help.step1.bodyHtml': {
    zh: '每次移动或原地翻转，形态都在 <b class="z">0</b> ↔ <b class="o">1</b> 互换。所有结算都用你<strong>行动后的新形态</strong>，也就是棋盘侧栏的「下一次落点」。',
    en: 'Every move or in-place flip swaps your parity between <b class="z">0</b> ↔ <b class="o">1</b>. All tiles resolve with your <strong>new parity after the action</strong> — shown as "Next landing" in the sidebar.',
  },
  'help.step2.title': { zh: '翻转次数是资源', en: 'Flips are a resource' },
  'help.step2.bodyHtml': {
    zh: '棋盘上<b>移动</b>不耗次数；<b>原地翻转</b>每次消耗 1 次（每扇区只有 3 次）。形态不对时，是花一次翻转、绕一段路，还是干脆卖 1 点完整度，由你决定。',
    en: 'Moving costs no flips; an <b>in-place flip</b> costs 1 (you only get 3 per sector). When your parity is wrong, choose: spend a flip, take a detour, or trade 1 integrity for it.',
  },
  'help.step3.title': { zh: '集齐校验位，抵达出口', en: 'Collect shards, reach the exit' },
  'help.step3.bodyHtml': {
    zh: '收集本扇区全部校验位后出口解锁，踏入即清除扇区。完整度归零则回路中断；每清一层恢复 1 点完整度，翻转次数回满。清除扇区后还可以从三个强化模块中选一个带进下一层。',
    en: 'Collect every shard in the sector to unlock the exit; step on it to clear the sector. If integrity hits zero the run ends. Clearing a sector restores 1 integrity and refills flips. After each clear, pick one of three modules to carry forward.',
  },

  'help.board.title': { zh: '棋盘上的东西', en: 'On the board' },
  'help.board.shard.title': { zh: '校验位', en: 'Shard' },
  'help.board.shard.desc': {
    zh: '本扇区必须全部收集，每枚 +50 分；最后一枚入手时出口立刻解锁。',
    en: 'Collect all of them in the sector; +50 points each. The exit unlocks when you grab the last one.',
  },
  'help.board.exit.title': { zh: '出口', en: 'Exit' },
  'help.board.exit.desc': {
    zh: '锁定时只是普通地板；解锁后踏入即完成本扇区，并获得 100 × 扇区号 的分数。',
    en: 'Plain floor while locked. Once unlocked, stepping on it clears the sector and awards 100 × sector number.',
  },
  'help.board.gate.title': { zh: '闸门 0 / 1', en: 'Gate 0 / 1' },
  'help.board.gate.desc': {
    zh: '下一形态与门号相同才可通过；门号不同会被挡下（不消耗回合）。闸门也会挡住故障体。形状上形态 0 是圆环门，形态 1 是方棱门。',
    en: 'Pass only when your next parity matches the gate. A mismatch blocks you without spending a turn. Gates also block glitches. Shape-wise, 0 is a round hatch and 1 is an angular door.',
  },
  'help.board.static.title': { zh: '干扰区 0 / 1', en: 'Hazard 0 / 1' },
  'help.board.static.descHtml': {
    zh: '以相同形态落入 −1 完整度；形态不同则安全。站在干扰区上原地翻转也可能被电。形态 0 是 <code>/</code> 斜纹，形态 1 是 <code>\\</code> 斜纹。',
    en: 'Landing with matching parity costs 1 integrity; the other parity is safe. Flipping in place on a hazard can also shock you. Shape-wise, 0 uses <code>/</code> stripes and 1 uses <code>\\</code> stripes.',
  },
  'help.board.cap.title': { zh: '电容格 0 / 1', en: 'Capacitor 0 / 1' },
  'help.board.cap.desc': {
    zh: '首次以相同形态落入 +20 分，之后变成空壳。侧栏会标出当前可充能的电容。形态 0 是圆形电池，形态 1 是菱形电池。',
    en: 'First matching landing scores +20; afterwards it is an empty shell. The sidebar marks capacitors you can charge now. Shape-wise, 0 is a round cell and 1 is a diamond cell.',
  },
  'help.board.portal.title': { zh: '相位传送门（入口 → 出口）', en: 'Phase portal (entry → exit)' },
  'help.board.portal.desc': {
    zh: '成对出现，入口显示形态号（圆 0 · 棱 1），出口是紫色虚线箭头环。以与入口相同的形态踏入，会立即传送到配对的出口（不改变形态、不多耗步数）；形态不同则停在入口格上，原地翻转凑成同号也能开启。出口格可以安全站立。第 2 扇区起出现，第 6 扇区起 2 对。',
    en: 'Found in pairs. Entries show a parity number (round 0 · angular 1); exits are violet dashed arrow rings. Enter with matching parity to teleport straight to the paired exit (parity stays, no extra step). With the wrong parity you stay on the entry and can flip in place to open it. Exits are safe to stand on. Appears from sector 2; two pairs from sector 6.',
  },
  'help.board.plate.title': { zh: '压力板 / 联动闸门 1 / 2', en: 'Plate / linked shutter 1 / 2' },
  'help.board.plate.desc': {
    zh: '压力板按编号与联动闸门配对，板面与闸门上的数字表示编号。落入压力板即永久按下，同编号的全部联动闸门随之永久升起；关闭的联动闸门像墙一样挡住玩家与故障体、阻挡哨兵视线，升起后可正常通行。第 3 扇区起出现，第 6 扇区起 2 组。下一步会踩到压力板时，棋盘会以同色虚线标出将被开启的闸门。',
    en: 'Plates pair with shutters by number, shown on both. Stepping on a plate presses it permanently and raises every shutter with the same number. Closed shutters block you, glitches and sentinel sight like walls; raised ones are passable. Appears from sector 3; two pairs from sector 6. When your next step presses a plate, the board links the shutters it will open with matching dashed lines.',
  },
  'help.board.mirror.title': { zh: '相位镜', en: 'Phase mirror' },
  'help.board.mirror.desc': {
    zh: '落入相位镜时，先按行动后的形态完成落点结算，随后形态再翻转一次——因此走到镜面上的这一步，形态与行动前相同；在镜面上原地翻转也会被抵消。借助它可以不消耗翻转次数，改变后续路线的形态节奏。第 3 扇区起出现，第 7 扇区起 2 面。',
    en: 'Landing on a phase mirror resolves the tile as usual, then flips your parity once more — so the step onto it leaves your form unchanged, and flipping in place on it is cancelled too. Use it to shift the parity rhythm of later moves without spending a flip. Appears from sector 3; two mirrors from sector 7.',
  },
  'help.board.glitch.title': { zh: '故障体 0 / 1', en: 'Glitch 0 / 1' },
  'help.board.glitch.desc': {
    zh: '以相同形态走入即击破 +40 分；形态不同则会被弹开。它每回合朝你走一步，相邻时若你的当前形态与它相同就会被攻击 −1 完整度，不同则攻击抵消。形态 0 是圆环体，形态 1 是带尖刺的星形。',
    en: 'Walk in with matching parity to destroy it for +40; otherwise you are deflected. Each turn it steps toward you; if adjacent and your current parity matches, it attacks for −1 integrity, otherwise the attack cancels. Shape-wise, 0 is a ring and 1 is a spiky star.',
  },
  'help.board.sentinel.title': { zh: '哨兵 0 / 1', en: 'Sentinel 0 / 1' },
  'help.board.sentinel.desc': {
    zh: '固定不动的炮台。与你同行或同列且中间没有墙或闸门时，若你回合结束的形态与它相同，它会射击造成 −1 完整度；以相同形态走入可击破 +50 分。第 4 扇区起出现，行动前会显示红色预射线。',
    en: 'A stationary turret. In the same row or column with no wall or shutter between you, it fires for −1 integrity if your parity after the turn matches it. Walk in with matching parity to destroy it for +50. Appears from sector 4; a red pre-ray shows before you act.',
  },
  'help.board.splitter.title': { zh: '分裂体 0 / 1', en: 'Splitter 0 / 1' },
  'help.board.splitter.desc': {
    zh: '固定不动的双叶核心。以相同形态走入即可击破 +60 分，但它会立刻按「上、右、下、左」顺序在相邻空格分裂出两只故障体（先 0 后 1，当回合不行动）；四周没有可落脚的格子时直接湮灭。第 7 扇区起出现（自由模式深层）。',
    en: 'A stationary twin-lobe core. Walk in with matching parity to destroy it for +60, but it immediately splits into two glitches (0 then 1, in up/right/down/left order, skipping occupied cells; they do not act this turn). With no free adjacent cell it vanishes. Appears from sector 7 (deep free runs).',
  },
  'help.board.mote.title': { zh: '数据核', en: 'Data mote' },
  'help.board.mote.desc': { zh: '可选收集品，每颗 +25 分。', en: 'Optional pickup, +25 points each.' },
  'help.board.shapeNoteHtml': {
    zh: '<b>形状编码</b>：不看颜色也能分辨形态——0 偏圆（圆环 / 圆形 / <code>/</code> 斜纹），1 偏棱（方棱 / 菱形 / 星形 / <code>\\</code> 斜纹）。',
    en: '<b>Shape coding</b>: Read parity without color — 0 is rounded (ring / circle / <code>/</code> stripes), 1 is angular (door / diamond / star / <code>\\</code> stripes).',
  },

  'help.modes.title': { zh: '回路模式', en: 'Run modes' },
  'help.modes.dailyHtml': {
    zh: '<b>每日回路</b>：按本地日期生成固定种子，共 6 个扇区。同一天所有玩家拿到同一张地图；完成全部扇区可延续连续完成天数。',
    en: '<b>Daily Run</b>: a fixed seed from your local date, six sectors. Everyone gets the same maps that day; clearing all sectors extends your streak.',
  },
  'help.modes.freeHtml': {
    zh: '<b>自由回路</b>：无限扇区，越深越难，挑战最高分。可以留空随机开局，也可以输入 1–7 位种子复现好友的地图。',
    en: "<b>Free Run</b>: endless sectors that get harder as you go. Leave the seed empty for a random run, or enter a 1–7 character seed to replay a friend's map.",
  },
  'help.modes.tutorialHtml': {
    zh: '<b>教学扇区</b>：每日与自由模式的前 2 个扇区是固定教学图——第 1 扇区认识闸门与干扰区，第 2 扇区练习原地翻转并首次面对故障体；第 3 扇区起再按种子生成。',
    en: '<b>Tutorial sectors</b>: the first two sectors of Daily and Free runs are fixed tutorial maps — sector 1 introduces gates and hazards, sector 2 practices in-place flips and your first glitch. Generated floors start at sector 3.',
  },

  'help.modules.title': { zh: '强化模块', en: 'Modules' },
  'help.modules.introHtml': {
    zh: '每清除一个扇区，在进入下一扇区前会按本局种子与扇区号给出三个模块，<b>三选一</b>，整局持续生效，同类模块可以叠加。',
    en: 'After each cleared sector, three modules are offered based on the run seed and sector number. Pick <b>one of three</b>; it lasts the whole run, and duplicates stack.',
  },
  'help.modules.stabilizer.title': { zh: '稳压器', en: 'Stabilizer' },
  'help.modules.stabilizer.desc': { zh: '完整度上限 +1。', en: 'Max integrity +1.' },
  'help.modules.pulse.title': { zh: '脉冲电容', en: 'Pulse Capacitor' },
  'help.modules.pulse.desc': { zh: '每扇区翻转次数 +1。', en: '+1 flip per sector.' },
  'help.modules.greedy.title': { zh: '数据贪婪', en: 'Data Greed' },
  'help.modules.greedy.desc': { zh: '每颗数据核额外 +10 分。', en: '+10 points per data mote.' },
  'help.modules.hunter.title': { zh: '猎手协议', en: 'Hunter Protocol' },
  'help.modules.hunter.desc': { zh: '击破敌人额外 +20 分。', en: '+20 points per enemy destroyed.' },
  'help.modules.buffer.title': { zh: '缓冲核心', en: 'Buffer Core' },
  'help.modules.buffer.desc': {
    zh: '每扇区首次受到的伤害 −1（最低 0）；叠加选择时每层多吸收 1 次。',
    en: 'The first damage each sector is reduced by 1 (minimum 0); each extra stack absorbs one more hit per sector.',
  },
  'help.modules.overclock.title': { zh: '超频线圈', en: 'Overclock Coil' },
  'help.modules.overclock.desc': {
    zh: '每充能一个电容格，本扇区翻转次数 +1。',
    en: 'Each capacitor charged grants +1 flip this sector.',
  },
  'help.modules.salvage.title': { zh: '余能回收', en: 'Salvage Cell' },
  'help.modules.salvage.desc': {
    zh: '清层时每点未使用的翻转 +30 分。',
    en: '+30 points per unused flip when a sector is cleared.',
  },
  'help.modules.resonator.title': { zh: '共振器', en: 'Resonator' },
  'help.modules.resonator.desc': {
    zh: '每击破一个敌人，本扇区翻转次数 +1。',
    en: '+1 flip each time an enemy is destroyed this sector.',
  },

  'help.controls.title': { zh: '操作', en: 'Controls' },
  'help.controls.keysHtml': {
    zh: '<kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> 或 <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 移动；<kbd>Space</kbd> / <kbd>.</kbd> / <kbd>E</kbd> 原地翻转；<kbd>Esc</kbd> 退出本局；<kbd>?</kbd> / <kbd>H</kbd> 打开或关闭帮助。选择强化模块时可用 <kbd>←</kbd> <kbd>→</kbd> 与 <kbd>Enter</kbd>，或直接按 <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>。',
    en: '<kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> or <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to move; <kbd>Space</kbd> / <kbd>.</kbd> / <kbd>E</kbd> to flip in place; <kbd>Esc</kbd> to exit the run; <kbd>?</kbd> / <kbd>H</kbd> toggles help. In the module draft, use <kbd>←</kbd> <kbd>→</kbd> and <kbd>Enter</kbd>, or press <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> directly.',
  },
  'help.controls.touchHtml': {
    zh: '触屏设备：在棋盘上滑动移动，点按棋盘或「翻转」键原地翻转，也可使用屏幕方向键。进度与设置保存在浏览器本地；顶栏「设置」可开关音效、环境音、减少动态效果与高对比配色。',
    en: 'Touch: swipe on the board to move, tap the board or the Flip button to flip in place, or use the on-screen D-pad. Progress and settings stay in your browser; Settings in the top bar toggles sound effects, ambient audio, reduced motion and high contrast.',
  },
  'help.controls.replayHtml': {
    zh: '结算页的「重放本局」会用同一颗种子与记录下来的操作逐步重现整局（也可在结算页按 <kbd>R</kbd> 进入）：<kbd>←</kbd> <kbd>→</kbd> 切换步骤，<kbd>Home</kbd> / <kbd>End</kbd> 跳到起点 / 终点，<kbd>Space</kbd> 播放 / 暂停，速度按钮在 <kbd>1× / 2× / 4×</kbd> 间切换，<kbd>Esc</kbd> 退出回放。回放只读，不影响存档。',
    en: '"Replay run" on the result screen rebuilds the whole run from the same seed and recorded actions (or press <kbd>R</kbd> on the result screen): <kbd>←</kbd> <kbd>→</kbd> step through, <kbd>Home</kbd> / <kbd>End</kbd> jump to the start / end, <kbd>Space</kbd> plays / pauses, the speed button cycles <kbd>1× / 2× / 4×</kbd>, <kbd>Esc</kbd> exits replay. Replay is read-only and never touches your save.',
  },
  'help.back': { zh: '← 返回', en: '← Back' },

  'game.aria': { zh: '游戏进行中', en: 'Game in progress' },
  'game.mode.trial': { zh: '试炼模式', en: 'Trial' },
  'game.mode.trialShort': { zh: '试炼', en: 'Trial' },
  'game.mode.replay': { zh: '回放 · {mode}', en: 'Replay · {mode}' },
  'game.exit': { zh: '退出本局', en: 'Exit run' },
  'game.boardAria': { zh: '零一回路游戏棋盘', en: 'PARITY//01 game board' },
  'game.boardTrial': { zh: '试炼 {index}「{name}」棋盘', en: 'Trial {index} {name} board' },
  'game.boardFloor': { zh: '第 {floor} 扇区棋盘', en: 'Sector {floor} board' },
  'game.boardState': {
    zh: '{board}。当前形态 {parity}，下一次落点形态 {next}，剩余翻转 {flips} 次，完整度 {integrity}/{max}，校验位 {shards}。',
    en: '{board}. Current parity {parity}, next landing parity {next}, flips left {flips}, integrity {integrity}/{max}, shards {shards}.',
  },
  'game.hud.score': { zh: '得分', en: 'Score' },
  'game.hud.integrity': { zh: '完整度', en: 'Integrity' },
  'game.hud.integrityAria': { zh: '完整度 {value} / {max}', en: 'Integrity {value} / {max}' },
  'game.hud.flips': { zh: '翻转', en: 'Flips' },
  'game.hud.flipsTitle': {
    zh: '本扇区剩余的原地翻转次数',
    en: 'Remaining in-place flips this sector',
  },
  'game.hud.shards': { zh: '校验位', en: 'Shards' },

  'game.clear.sectorTitle': { zh: '扇区 {floor} 清除', en: 'Sector {floor} cleared' },
  'game.clear.trialTitle': { zh: '试炼完成', en: 'Trial cleared' },
  'game.clear.trialNote': {
    zh: '步数 {steps} · 原地翻转 {flips} 将记录为本地最佳',
    en: 'Steps {steps} · in-place flips {flips} saved as your local best',
  },
  'game.clear.finalNote': {
    zh: '完整度 {integrity}/{max} 将计入结算奖励',
    en: 'Integrity {integrity}/{max} counts toward the final bonus',
  },
  'game.clear.nextNote': {
    zh: '进入下一扇区前选择一个强化模块 · 完整度 +{heal}',
    en: 'Pick a module before the next sector · integrity +{heal}',
  },
  'game.clear.viewResult': { zh: '查看结算', en: 'View results' },
  'game.clear.chooseModule': { zh: '选择强化模块', en: 'Choose a module' },
  'game.clear.keyResult': {
    zh: '按 Enter / 空格查看结算 · Tab 循环焦点 · Esc 退出本局',
    en: 'Enter / Space for results · Tab cycles focus · Esc exits the run',
  },
  'game.clear.keyModule': {
    zh: '按 Enter / 空格选择模块 · Tab 循环焦点 · Esc 退出本局',
    en: 'Enter / Space to choose a module · Tab cycles focus · Esc exits the run',
  },

  'game.module.title': { zh: '装配一个强化模块', en: 'Equip a module' },
  'game.module.note': {
    zh: '三选一，本局持续生效 · 按 1 / 2 / 3 或 ← → 选择',
    en: 'Pick one of three, lasts the whole run · press 1 / 2 / 3 or ← →',
  },
  'game.module.keyhint': {
    zh: '← → 切换 · Enter 确认 · 数字键 1–3 · Tab 循环焦点 · Esc 退出本局',
    en: '← → to move · Enter to confirm · 1–3 to pick · Tab cycles focus · Esc exits the run',
  },
  'game.module.optionAria': {
    zh: '模块 {index}：{name}，{description}',
    en: 'Module {index}: {name}, {description}',
  },

  'game.touch.aria': { zh: '触屏方向控制', en: 'Touch direction controls' },
  'game.touch.up': { zh: '向上移动', en: 'Move up' },
  'game.touch.down': { zh: '向下移动', en: 'Move down' },
  'game.touch.left': { zh: '向左移动', en: 'Move left' },
  'game.touch.right': { zh: '向右移动', en: 'Move right' },
  'game.touch.flip': { zh: '翻转', en: 'Flip' },
  'game.touch.flipAria': { zh: '原地翻转，消耗 1 次翻转次数', en: 'Flip in place, costs 1 flip' },
  'game.touch.flipAriaEmpty': { zh: '翻转次数已用完', en: 'No flips left' },

  'game.panel.aria': { zh: '状态与图例', en: 'Status and legend' },
  'game.next.note': { zh: '行动后翻转', en: 'Flips after acting' },
  'game.next.current': { zh: '当前', en: 'Now' },
  'game.next.target': { zh: '下一次落点', en: 'Next landing' },
  'game.next.ruleHtml': {
    zh: '闸门、干扰区、电容格、传送门、故障体、哨兵、分裂体都按<b>下一次落点</b>的形态结算；落入相位镜后形态还会再翻转一次。',
    en: 'Gates, hazards, capacitors, portals, glitches, sentinels and splitters all resolve with your <b>next landing</b> parity; a phase mirror flips your parity once more after landing.',
  },
  'game.next.flipsLeft': {
    zh: '本扇区剩余翻转：{flips} 次',
    en: 'Flips left this sector: {flips}',
  },
  'game.next.flipsNone': { zh: '本扇区翻转次数已用完', en: 'No flips left this sector' },
  'game.details.title': { zh: '本局记录', en: 'Run stats' },
  'game.details.motes': { zh: '数据核', en: 'Motes' },
  'game.details.caps': { zh: '电容格', en: 'Capacitors' },
  'game.details.kills': { zh: '击破敌人', en: 'Kills' },
  'game.details.steps': { zh: '步数', en: 'Steps' },
  'game.details.modules': { zh: '模块', en: 'Modules' },
  'game.legend.title': { zh: '图例', en: 'Legend' },
  'game.legend.shardHtml': {
    zh: '<b>校验位</b>：集齐后解锁出口，+50 分',
    en: '<b>Shard</b>: collect all to unlock the exit, +50 pts',
  },
  'game.legend.exitHtml': {
    zh: '<b>出口</b>：解锁后踏入即清除扇区',
    en: '<b>Exit</b>: step in once unlocked to clear the sector',
  },
  'game.legend.gateHtml': {
    zh: '<b>闸门 0 / 1</b>：下一形态同号才可通过（圆环 0 · 方棱 1）',
    en: '<b>Gate 0 / 1</b>: pass with matching next parity (round 0 · angular 1)',
  },
  'game.legend.staticHtml': {
    zh: '<b>干扰区 0 / 1</b>：同号落入 −1 完整度（/ 斜纹 0 · \\ 斜纹 1）',
    en: '<b>Hazard 0 / 1</b>: matching landing −1 integrity (/ stripes 0 · \\ stripes 1)',
  },
  'game.legend.capHtml': {
    zh: '<b>电容格 0 / 1</b>：首次同号落入 +20 分（圆 0 · 菱 1）',
    en: '<b>Capacitor 0 / 1</b>: first matching landing +20 pts (round 0 · diamond 1)',
  },
  'game.legend.portalHtml': {
    zh: '<b>相位传送门</b>：同号踏入入口（圆 0 · 棱 1）即传送到配对出口（虚线箭头环）',
    en: '<b>Phase portal</b>: matching entry parity (round 0 · angular 1) teleports to its exit (dashed ring)',
  },
  'game.legend.plateHtml': {
    zh: '<b>压力板 / 联动闸门</b>：落入压力板即永久开启同编号闸门（数字 1 / 2 对应）',
    en: '<b>Plate / linked shutter</b>: stepping on a plate permanently opens shutters with the same number (1 / 2)',
  },
  'game.legend.mirrorHtml': {
    zh: '<b>相位镜</b>：落入后形态再翻转一次（本步形态不变）',
    en: '<b>Phase mirror</b>: flips parity once more on landing (your form stays the same this step)',
  },
  'game.legend.glitchHtml': {
    zh: '<b>故障体 0 / 1</b>：同号走入击破；相邻且形态相同时会反击（圆环 0 · 星形 1）',
    en: '<b>Glitch 0 / 1</b>: matching hit destroys; adjacent at matching parity it strikes back (ring 0 · star 1)',
  },
  'game.legend.sentinelHtml': {
    zh: '<b>哨兵 0 / 1</b>：不动；同行/列无遮挡且同号时射击 −1；同号走入击破 +50',
    en: '<b>Sentinel 0 / 1</b>: stationary; fires in line of sight at matching parity for −1; matching hit +50',
  },
  'game.legend.splitterHtml': {
    zh: '<b>分裂体 0 / 1</b>：不动；同号击破 +60，并在相邻空格分裂出 0 与 1 故障体',
    en: '<b>Splitter 0 / 1</b>: stationary; matching hit +60, splits into 0 and 1 glitches in free adjacent cells',
  },
  'game.legend.moteHtml': {
    zh: '<b>数据核</b>：+25 分，可选收集',
    en: '<b>Data mote</b>: +25 pts, optional pickup',
  },
  'game.hints.aria': { zh: '键盘操作', en: 'Keyboard controls' },
  'game.hints.moveHtml': {
    zh: '<kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> / <kbd>WASD</kbd> 移动',
    en: '<kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> / <kbd>WASD</kbd> to move',
  },
  'game.hints.flipHtml': {
    zh: '<kbd>Space</kbd> 原地翻转（消耗 1 次）',
    en: '<kbd>Space</kbd> flip in place (costs 1)',
  },
  'game.hints.exitHtml': {
    zh: '<kbd>Esc</kbd> 退出本局',
    en: '<kbd>Esc</kbd> exit run',
  },

  'toast.noResume': { zh: '没有可继续的回路', en: 'No resumable run' },
  'toast.badSeed': { zh: '种子需为 1–7 位字母或数字', en: 'Seed must be 1–7 letters or digits' },
  'toast.seedLoaded': {
    zh: '已载入分享的种子，点击「开始自由回路」复现同一局',
    en: 'Shared seed loaded — start a Free Run to replay it',
  },
  'toast.seedLinkCopied': { zh: '种子链接已复制', en: 'Seed link copied' },
  'hint.gate': {
    zh: '闸门只认相同形态的落点 — 先看「下一次」',
    en: 'Gates only accept matching parity — check "Next" first',
  },
  'hint.shutter': {
    zh: '联动闸门关闭中 — 先找到同编号的压力板',
    en: 'Linked shutter is closed — find the plate with the same number',
  },
  'hint.enemy': { zh: '形态不匹配，无法击破这个敌人', en: 'Parity mismatch — cannot destroy this enemy' },
  'hint.flips': {
    zh: '翻转次数已用完，只能靠走位调整形态',
    en: 'Out of flips — adjust parity by moving instead',
  },
  'hint.wall': { zh: '前面是墙', en: 'Wall ahead' },
  'hint.exitLocked': {
    zh: '出口被锁住了 — 先集齐本扇区所有校验位',
    en: 'Exit is locked — collect every shard in this sector first',
  },
  'hint.exitOpen': { zh: '出口已解锁，前往出口', en: 'Exit unlocked — head for the exit' },
  'hint.suggest.up': { zh: '提示：向上移动', en: 'Hint: move up' },
  'hint.suggest.down': { zh: '提示：向下移动', en: 'Hint: move down' },
  'hint.suggest.left': { zh: '提示：向左移动', en: 'Hint: move left' },
  'hint.suggest.right': { zh: '提示：向右移动', en: 'Hint: move right' },
  'hint.suggest.wait': { zh: '提示：原地翻转', en: 'Hint: flip in place' },
  'hint.suggest.none': { zh: '没有找到安全的下一步', en: 'No safe next move found' },
  'game.hint.button': { zh: '提示下一步', en: 'Hint' },
  'game.hint.title': {
    zh: '根据当前局面给出一个可行的下一步',
    en: 'Suggests a valid next move for the current board',
  },

  'settings.title': { zh: '设置', en: 'Settings' },
  'settings.text': {
    zh: '调整会立即生效，并保存在本机浏览器中。',
    en: 'Changes apply immediately and are saved in this browser.',
  },
  'settings.sound.title': { zh: '音效', en: 'Sound effects' },
  'settings.sound.desc': {
    zh: '移动、收集、击破与受击的合成提示音。',
    en: 'Synthesized cues for moving, pickups, kills and damage.',
  },
  'settings.ambient.title': { zh: '环境音', en: 'Ambient audio' },
  'settings.ambient.desc': {
    zh: '低频合成氛围音垫，默认关闭；与音效开关独立，首次操作后淡入。',
    en: 'A low-frequency synth pad, off by default. Independent of sound effects; fades in after your first interaction.',
  },
  'settings.reducedMotion.title': { zh: '减少动态效果', en: 'Reduce motion' },
  'settings.reducedMotion.desc': {
    zh: '关闭震屏、环境背景漂移与界面过渡；系统偏好始终生效。',
    en: 'Turns off screen shake, drifting background and UI transitions. System preferences always apply.',
  },
  'settings.highContrast.title': { zh: '高对比配色', en: 'High contrast' },
  'settings.highContrast.desc': {
    zh: '加深背景、提亮形态色与边框，弱光或强光下更易辨认；系统的高对比偏好始终生效。',
    en: 'Darker backdrop, brighter parity colors and borders for low or harsh light. System contrast preferences always apply.',
  },
  'settings.close': { zh: '完成', en: 'Done' },

  'confirm.title': { zh: '退出当前回路？', en: 'Abort this run?' },
  'confirm.text': { zh: '本局进度不会保存。', en: 'Progress in this run will not be saved.' },
  'confirm.cancel': { zh: '继续游戏', en: 'Keep playing' },
  'confirm.ok': { zh: '退出本局', en: 'Exit run' },

  'result.trialKicker': { zh: 'TRIAL {index} · {name}', en: 'TRIAL {index} · {name}' },
  'result.dailyKicker': { zh: 'DAILY RUN · {day}', en: 'DAILY RUN · {day}' },
  'result.freeKicker': { zh: 'FREE RUN · {seed}', en: 'FREE RUN · {seed}' },
  'result.title.trialWin': { zh: '试炼通过', en: 'Trial cleared' },
  'result.title.win': { zh: '回路稳定', en: 'Run stable' },
  'result.title.trialLoss': { zh: '试炼中断', en: 'Trial aborted' },
  'result.title.loss': { zh: '信号中断', en: 'Signal lost' },
  'result.sub.trialWinBest': {
    zh: '试炼 {index} 完成 · 本次 {steps} 步 · {flips} 次翻转 · 最少步数 {bestSteps} · 最少翻转 {bestFlips}',
    en: 'Trial {index} cleared · {steps} {stepsUnit} · {flips} {flipsUnit} · best {bestSteps} {bestStepsUnit} · {bestFlips} {bestFlipsUnit}',
  },
  'result.sub.trialWin': {
    zh: '试炼 {index} 完成 · 本次 {steps} 步 · {flips} 次翻转',
    en: 'Trial {index} cleared · {steps} {stepsUnit} · {flips} {flipsUnit}',
  },
  'result.sub.trialLoss': {
    zh: '试炼中断 · 本次 {steps} 步 · {flips} 次翻转 · 可再次挑战',
    en: 'Trial aborted · {steps} {stepsUnit} · {flips} {flipsUnit} · try again anytime',
  },
  'result.sub.dailyWin': {
    zh: '今日回路已完成 · 连续完成 {streak} 天 · 今日最佳 {best}',
    en: "Daily Run complete · streak {streak} {dayUnit} · today's best {best}",
  },
  'result.sub.dailyDone': {
    zh: '今日已完成过结算 · 本次止步于扇区 {floor}',
    en: 'Already scored today · stopped at sector {floor}',
  },
  'result.sub.dailyLoss': {
    zh: '止步于扇区 {floor} · 清除 {cleared} 个扇区 · 今日回路仍可重试',
    en: 'Stopped at sector {floor} · {cleared} {sectorUnit} cleared · Daily Run can be retried',
  },
  'result.sub.freeBest': {
    zh: '止步于扇区 {floor} · 清除 {cleared} 层 · 新纪录！',
    en: 'Stopped at sector {floor} · {cleared} cleared · New best!',
  },
  'result.sub.free': {
    zh: '止步于扇区 {floor} · 清除 {cleared} 层 · 历史最高 {best}',
    en: 'Stopped at sector {floor} · {cleared} cleared · best {best}',
  },
  'result.ratingTitle': { zh: '今日评级', en: 'Daily rating' },
  'result.floorsLabel': { zh: '每层评价', en: 'By sector' },
  'result.floorChipTitle': {
    zh: '扇区 {floor}：{grade}（{points}/3）',
    en: 'Sector {floor}: {grade} ({points}/3)',
  },
  'result.floorChipAria': { zh: '扇区 {floor} 评价 {grade}', en: 'Sector {floor} grade {grade}' },
  'result.achievementsKicker': { zh: 'NEW ACHIEVEMENTS · 新解锁', en: 'NEW ACHIEVEMENTS' },
  'result.achievementAria': {
    zh: '新成就：{name} — {description}',
    en: 'New achievement: {name} — {description}',
  },
  'result.stepNow': { zh: '本次步数', en: 'Steps' },
  'result.flipNow': { zh: '本次翻转', en: 'Flips' },
  'result.bestSteps': { zh: '最少步数', en: 'Best steps' },
  'result.bestFlips': { zh: '最少翻转', en: 'Best flips' },
  'result.newRecord': { zh: '新纪录', en: 'New best' },
  'result.finalScore': { zh: '最终得分', en: 'Final score' },
  'result.stat.floors': { zh: '清除扇区', en: 'Sectors cleared' },
  'result.stat.shards': { zh: '校验位', en: 'Shards' },
  'result.stat.motes': { zh: '数据核', en: 'Motes' },
  'result.stat.kills': { zh: '击破敌人', en: 'Kills' },
  'result.stat.steps': { zh: '步数', en: 'Steps' },
  'result.stat.integrity': { zh: '剩余完整度', en: 'Integrity left' },
  'result.seed': { zh: '种子', en: 'Seed' },
  'result.modulesLabel': { zh: '模块', en: 'Modules' },
  'result.btn.trialAgain': { zh: '再试一次', en: 'Try again' },
  'result.btn.dailyAgain': { zh: '再次挑战今日回路', en: "Replay today's run" },
  'result.btn.freeAgain': { zh: '再来一局', en: 'Play again' },
  'result.btn.replay': { zh: '重放本局', en: 'Replay run' },
  'result.btn.copy': { zh: '复制战绩', en: 'Copy result' },
  'result.btn.back': { zh: '返回标题', en: 'Back to title' },
  'result.copy.done': { zh: '已复制', en: 'Copied' },
  'result.copy.fail': { zh: '复制失败', en: 'Copy failed' },
  'toast.copied': { zh: '战绩已复制到剪贴板', en: 'Result copied to clipboard' },
  'toast.copyFailed': {
    zh: '复制失败，请手动记录本页信息',
    en: 'Copy failed — please copy the details manually',
  },

  'replay.regionAria': { zh: '本局回放控制', en: 'Replay controls' },
  'replay.scrubAria': { zh: '回放进度', en: 'Replay progress' },
  'replay.counter': { zh: '第 {index} / {total} 步', en: 'Step {index} / {total}' },
  'replay.valuetext': { zh: '{position}：{label}', en: '{position}: {label}' },
  'replay.prev': { zh: '← 上一步', en: '← Prev' },
  'replay.next': { zh: '下一步 →', en: 'Next →' },
  'replay.play': { zh: '播放', en: 'Play' },
  'replay.pause': { zh: '暂停', en: 'Pause' },
  'replay.restart': { zh: '重播', en: 'Replay' },
  'replay.exit': { zh: '退出回放', en: 'Exit replay' },
  'replay.speed': { zh: '速度 {speed}×', en: 'Speed {speed}×' },
  'replay.aria.speed': { zh: '切换回放速度，当前 {speed} 倍', en: 'Change replay speed, currently {speed}×' },
  'replay.aria.play': { zh: '播放回放', en: 'Play replay' },
  'replay.aria.pause': { zh: '暂停回放', en: 'Pause replay' },
  'replay.aria.restart': { zh: '从头重播', en: 'Replay from start' },
  'replay.startTrial': { zh: '起点 · 试炼', en: 'Start · Trial' },
  'replay.startFloor': { zh: '起点 · 扇区 {floor}', en: 'Start · Sector {floor}' },
  'replay.wonTrial': { zh: '试炼通过 · 结算', en: 'Trial cleared · Results' },
  'replay.won': { zh: '回路稳定 · 结算', en: 'Run stable · Results' },
  'replay.enterFloor': { zh: '进入扇区 {floor}', en: 'Enter sector {floor}' },
  'replay.moduleSuffix': { zh: ' · 装配{module}', en: ' · {module} equipped' },
  'replay.lossTrial': { zh: '{action} · 试炼中断', en: '{action} · Trial aborted' },
  'replay.loss': { zh: '{action} · 信号中断', en: '{action} · Signal lost' },
  'replay.clearTrial': { zh: '{action} · 试炼完成', en: '{action} · Trial cleared' },
  'replay.clearFloor': { zh: '{action} · 扇区 {floor} 清除', en: '{action} · Sector {floor} cleared' },
  'replay.actionFloor': { zh: '{action} · 扇区 {floor}', en: '{action} · Sector {floor}' },
  'replay.act.up': { zh: '向上移动', en: 'Move up' },
  'replay.act.down': { zh: '向下移动', en: 'Move down' },
  'replay.act.left': { zh: '向左移动', en: 'Move left' },
  'replay.act.right': { zh: '向右移动', en: 'Move right' },
  'replay.act.wait': { zh: '原地翻转', en: 'Flip in place' },

  'rating.detail': {
    zh: '完整度 +{integrity}/2 · 数据核 +{collection}/1 · 步数 +{pace}/1（≤{par} 步）',
    en: 'Integrity +{integrity}/2 · Motes +{collection}/1 · Pace +{pace}/1 (≤{par} steps)',
  },

  'share.trialHeader': {
    zh: 'PARITY//01 · 试炼 {index} · {name}',
    en: 'PARITY//01 · Trial {index} · {name}',
  },
  'share.dailyHeader': { zh: 'PARITY//01 · 每日回路 {day}', en: 'PARITY//01 · Daily Run {day}' },
  'share.freeHeader': { zh: 'PARITY//01 · 自由回路', en: 'PARITY//01 · Free Run' },
  'share.outcome': { zh: '{outcome} · 得分 {score}', en: '{outcome} · Score {score}' },
  'share.outcomeGraded': {
    zh: '{outcome} · 得分 {score} · 评级 {grade}',
    en: '{outcome} · Score {score} · Grade {grade}',
  },
  'share.progress': {
    zh: '扇区 {floors} · 校验位 {shards}/{shardsTotal} · 数据核 {motes}/{motesTotal}',
    en: 'Sectors {floors} · Shards {shards}/{shardsTotal} · Motes {motes}/{motesTotal}',
  },
  'share.combat': {
    zh: '击破 {kills} · 步数 {steps} · 完整度 {integrity}/{max} · 种子 {seed}',
    en: 'Kills {kills} · Steps {steps} · Integrity {integrity}/{max} · Seed {seed}',
  },
  'share.floorGrades': { zh: '每层评价 {grades}', en: 'Sector grades {grades}' },
  'share.modules': { zh: '模块：{modules}', en: 'Modules: {modules}' },
  'share.trialStatus': {
    zh: '{outcome} · 步数 {steps} · 原地翻转 {flips}',
    en: '{outcome} · {steps} {stepsUnit} · {flips} {flipsUnit}',
  },
  'share.trialStats': {
    zh: '校验位 {shards}/{shardsTotal} · 数据核 {motes}/{motesTotal} · 完整度 {integrity}/{max}',
    en: 'Shards {shards}/{shardsTotal} · Motes {motes}/{motesTotal} · Integrity {integrity}/{max}',
  },

  'unit.day': { zh: '天', en: 'days' },
  'unit.dayOne': { zh: '天', en: 'day' },
  'unit.step': { zh: '步', en: 'steps' },
  'unit.stepOne': { zh: '步', en: 'step' },
  'unit.flip': { zh: '次翻转', en: 'flips' },
  'unit.flipOne': { zh: '次翻转', en: 'flip' },
  'unit.sector': { zh: '个扇区', en: 'sectors' },
  'unit.sectorOne': { zh: '个扇区', en: 'sector' },
  'unit.glitch': { zh: '只故障体', en: 'glitches' },
  'unit.glitchOne': { zh: '只故障体', en: 'glitch' },

  'sr.status': {
    zh: '当前形态 {parity}，下一次落点 {next}，剩余翻转 {flips} 次，完整度 {integrity}/{max}，校验位 {shards}。',
    en: 'Parity {parity}, next landing {next}, flips left {flips}, integrity {integrity}/{max}, shards {shards}.',
  },
  'sr.shard': { zh: '校验位 +{value}，剩 {remaining}', en: 'shard +{value}, {remaining} left' },
  'sr.mote': { zh: '数据核 +{value}', en: 'data mote +{value}' },
  'sr.charge': { zh: '电容格充能 +{value}', en: 'capacitor charged +{value}' },
  'sr.hurt.static': { zh: '干扰区命中 −{amount}', en: 'hazard hit −{amount}' },
  'sr.hurt.glitch': { zh: '故障体攻击 −{amount}', en: 'glitch hit −{amount}' },
  'sr.hurt.sentinel': { zh: '哨兵射击 −{amount}', en: 'sentinel shot −{amount}' },
  'sr.absorbed': { zh: '缓冲核心吸收伤害', en: 'buffer core absorbed the hit' },
  'sr.kill.glitch': { zh: '击破故障体', en: 'glitch destroyed' },
  'sr.kill.sentinel': { zh: '击破哨兵', en: 'sentinel destroyed' },
  'sr.kill.splitter': { zh: '击破分裂体', en: 'splitter destroyed' },
  'sr.split': { zh: '分裂出 {count} {glitchUnit}', en: 'split into {count} {glitchUnit}' },
  'sr.annihilate': { zh: '无处分裂，湮灭', en: 'no room to split, annihilated' },
  'sr.fizzle': { zh: '敌方攻击被抵消', en: 'enemy attack blocked' },
  'sr.teleport': { zh: '传送到配对出口', en: 'teleported to the paired exit' },
  'sr.plate': {
    zh: '压力板 {linkId} 触发，联动闸门开启',
    en: 'plate {linkId} pressed, linked shutters open',
  },
  'sr.inverted': { zh: '相位镜再翻转，形态 {parity}', en: 'phase mirror flips parity to {parity}' },
  'sr.enter': {
    zh: '进入{where}。剩余翻转 {flips} 次，完整度 {integrity}/{max}。',
    en: 'Entered {where}. Flips left {flips}, integrity {integrity}/{max}.',
  },

  'fx.teleport': { zh: '传送', en: 'Warp' },
  'fx.linked': { zh: '联动开启', en: 'Open' },
  'fx.mirror': { zh: '反相', en: 'Mirror' },
  'fx.exitOpen': { zh: '出口解锁', en: 'Exit open' },
  'fx.buffer': { zh: '缓冲', en: 'Buffer' },
  'fx.kill': { zh: '击破', en: 'Break' },
  'fx.split': { zh: '分裂', en: 'Split' },
  'fx.fizzle': { zh: '湮灭', en: 'Fizzle' },
  'fx.block': { zh: '抵消', en: 'Block' },
  'fx.exit': { zh: '出口', en: 'EXIT' },
  'fx.lock': { zh: '锁定', en: 'LOCK' },
} as const satisfies Record<string, Record<Language, string>>;

export type StringKey = keyof typeof STRINGS;

export function isLanguagePreference(value: unknown): value is LanguagePreference {
  return value === 'auto' || value === 'zh' || value === 'en';
}

export function htmlLang(lang: Language): 'zh-CN' | 'en' {
  return lang === 'zh' ? 'zh-CN' : 'en';
}

export function nextLanguage(lang: Language): Language {
  return lang === 'zh' ? 'en' : 'zh';
}

/** Resolves a stored preference; "auto" follows the browser's primary language. */
export function resolveLanguage(preference: LanguagePreference, languages: readonly string[] = []): Language {
  if (preference !== 'auto') return preference;
  const primary = (languages[0] ?? '').toLowerCase();
  if (!primary) return 'zh';
  return primary.startsWith('zh') ? 'zh' : 'en';
}

export function localized(lang: Language, zh: string, en: string): string {
  return lang === 'zh' ? zh : en;
}

/** Picks the singular form for a count of one and the plural form otherwise (zh units are invariant). */
export function plural(lang: Language, count: number, oneKey: StringKey, manyKey: StringKey): string {
  return t(lang, count === 1 ? oneKey : manyKey);
}

/** Looks up a UI string and fills {name} placeholders from vars. */
export function t(lang: Language, key: StringKey, vars?: Record<string, string | number>): string {
  const template: string = STRINGS[key][lang];
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}
