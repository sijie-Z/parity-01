export type Language = 'zh' | 'en';
export type LanguagePreference = 'auto' | Language;

const STRINGS = {
  'doc.title': { zh: 'PARITY//01 · 零一回路', en: 'PARITY//01 · Zero-One Circuit' },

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
  'title.daily.daysUnit': { zh: '天', en: 'days' },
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
  'title.calendar.days': { zh: '完成 {count} 天', en: '{count} days completed' },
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
    zh: '输入好友分享的 1–7 位种子，可复现同一局地图。',
    en: 'Enter a 1–7 character seed shared by a friend to replay the same map.',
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

  'title.trials.name': { zh: '试炼模式', en: 'Trials' },
  'title.trials.note': {
    zh: '5 张手作小地图 · 无强化模块 · 记录最少步数与最少翻转',
    en: '5 handcrafted maps · no modules · tracks best steps and flips',
  },
  'title.trials.aria': { zh: '试炼关卡', en: 'Trial maps' },
  'title.trials.best': {
    zh: '最少步数 {steps} · 最少翻转 {flips}',
    en: 'Best {steps} steps · flips {flips}',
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

  'help.modes.title': { zh: '两种回路', en: 'Two run types' },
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
    zh: '每扇区首次受到的伤害 −1（最低 0）。',
    en: 'The first damage each sector is reduced by 1 (minimum 0).',
  },

  'help.controls.title': { zh: '操作', en: 'Controls' },
  'help.controls.keysHtml': {
    zh: '<kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> 或 <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 移动；<kbd>Space</kbd> / <kbd>.</kbd> / <kbd>E</kbd> 原地翻转；<kbd>Esc</kbd> 退出本局。选择强化模块时可用 <kbd>←</kbd> <kbd>→</kbd> 与 <kbd>Enter</kbd>，或直接按 <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>。',
    en: '<kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> or <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to move; <kbd>Space</kbd> / <kbd>.</kbd> / <kbd>E</kbd> to flip in place; <kbd>Esc</kbd> to exit the run. In the module draft, use <kbd>←</kbd> <kbd>→</kbd> and <kbd>Enter</kbd>, or press <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> directly.',
  },
  'help.controls.touchHtml': {
    zh: '触屏设备：在棋盘上滑动移动，点按棋盘或「翻转」键原地翻转，也可使用屏幕方向键。进度与设置保存在浏览器本地；顶栏「设置」可开关音效、减少动态效果与高对比配色。',
    en: 'Touch: swipe on the board to move, tap the board or the Flip button to flip in place, or use the on-screen D-pad. Progress and settings stay in your browser; Settings in the top bar toggles sound effects, ambient audio, reduced motion and high contrast.',
  },
  'help.controls.replayHtml': {
    zh: '结算页的「重放本局」会用同一颗种子与记录下来的操作逐步重现整局：<kbd>←</kbd> <kbd>→</kbd> 切换步骤，<kbd>Space</kbd> 播放 / 暂停，<kbd>Esc</kbd> 退出回放。回放只读，不影响存档。',
    en: '"Replay run" on the result screen rebuilds the whole run from the same seed and recorded actions: <kbd>←</kbd> <kbd>→</kbd> step through, <kbd>Space</kbd> plays / pauses, <kbd>Esc</kbd> exits replay. Replay is read-only and never touches your save.',
  },
  'help.back': { zh: '← 返回', en: '← Back' },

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
    zh: '加深背景、提亮形态色与边框，弱光或强光下更易辨认。',
    en: 'Darker backdrop, brighter parity colors and borders for low or harsh light.',
  },
  'settings.close': { zh: '完成', en: 'Done' },

  'confirm.title': { zh: '退出当前回路？', en: 'Abort this run?' },
  'confirm.text': { zh: '本局进度不会保存。', en: 'Progress in this run will not be saved.' },
  'confirm.cancel': { zh: '继续游戏', en: 'Keep playing' },
  'confirm.ok': { zh: '退出本局', en: 'Exit run' },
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

/** Looks up a UI string and fills {name} placeholders from vars. */
export function t(lang: Language, key: StringKey, vars?: Record<string, string | number>): string {
  const template: string = STRINGS[key][lang];
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}
