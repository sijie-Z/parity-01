import { localized, plural, t, type Language } from '../content/strings';
import { MODULES } from './modules';
import { runTheme, trialById } from './trials';
import { tutorialForFloor } from './tutorial';
import type { GameEvent, ModuleId, RunState } from './types';

const HURT_KEYS = {
  static: 'sr.hurt.static',
  glitch: 'sr.hurt.glitch',
  sentinel: 'sr.hurt.sentinel',
} as const;

const KILL_KEYS = {
  glitch: 'sr.kill.glitch',
  sentinel: 'sr.kill.sentinel',
  splitter: 'sr.kill.splitter',
} as const;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function statusLine(state: RunState, lang: Language): string {
  const floor = state.floor;
  const player = floor.player;
  const collected = floor.items.filter((item) => item.kind === 'shard' && item.collected).length;
  return t(lang, 'sr.status', {
    parity: player.parity,
    next: player.parity === 0 ? 1 : 0,
    flips: player.flips,
    integrity: Math.max(0, player.integrity),
    max: player.maxIntegrity,
    shards: `${collected}/${floor.shardsTotal}`,
  });
}

/**
 * One spoken sentence for a turn: what the action changed (pickups, damage, kills, teleports...)
 * followed by the updated parity / flips / integrity / shards line. Blocked attempts and locked
 * exits return '' because the board hint already announces them; turns that end the floor or run
 * skip the status line since the clear dialog or result screen takes over.
 */
export function announceTurn(events: readonly GameEvent[], state: RunState, lang: Language): string {
  if (events.some((event) => event.type === 'blocked' || event.type === 'exitLocked')) return '';
  const outcomes: string[] = [];
  const add = (fragment: string): void => {
    if (!outcomes.includes(fragment)) outcomes.push(fragment);
  };
  for (const event of events) {
    switch (event.type) {
      case 'shard':
        add(t(lang, 'sr.shard', { value: event.value, remaining: event.remaining }));
        break;
      case 'mote':
        add(t(lang, 'sr.mote', { value: event.value }));
        break;
      case 'charge':
        add(t(lang, 'sr.charge', { value: event.value }));
        break;
      case 'hurt':
        add(t(lang, HURT_KEYS[event.source], { amount: event.amount }));
        break;
      case 'absorbed':
        add(t(lang, 'sr.absorbed'));
        break;
      case 'enemyKilled':
        add(t(lang, KILL_KEYS[event.kind]));
        break;
      case 'enemiesSpawned':
        add(
          event.spawned.length > 0
            ? t(lang, 'sr.split', {
                count: event.spawned.length,
                glitchUnit: plural(lang, event.spawned.length, 'unit.glitchOne', 'unit.glitch'),
              })
            : t(lang, 'sr.annihilate'),
        );
        break;
      case 'enemyFizzle':
        add(t(lang, 'sr.fizzle'));
        break;
      case 'teleport':
        add(t(lang, 'sr.teleport'));
        break;
      case 'platePressed':
        add(t(lang, 'sr.plate', { linkId: event.linkId }));
        break;
      case 'inverted':
        add(t(lang, 'sr.inverted', { parity: event.parity }));
        break;
      default:
        break;
    }
  }
  const outcome =
    outcomes.length > 0 ? (lang === 'zh' ? outcomes.join('，') : capitalize(outcomes.join(', '))) : '';
  const status = state.phase === 'playing' ? statusLine(state, lang) : '';
  if (!outcome) return status;
  if (!status) return outcome + localized(lang, '。', '.');
  return outcome + localized(lang, '。', '. ') + status;
}

/** Spoken heading for entering a floor (fresh run, resume, or the advance after a module pick). */
export function describeFloorEntry(state: RunState, module: ModuleId | null, lang: Language): string {
  const theme = runTheme(state).code;
  let where: string;
  if (state.mode === 'trial' && state.trialId) {
    const trial = trialById(state.trialId);
    where = `${localized(lang, trial.name, trial.nameEn)} · ${theme}`;
  } else {
    const tutorial = tutorialForFloor(state.floorNumber);
    where = tutorial
      ? `${localized(lang, tutorial.title, tutorial.titleEn)} · ${theme}`
      : t(lang, 'title.resume.sectorOpen', { floor: pad2(state.floorNumber) }) + ` · ${theme}`;
  }
  const suffix = module
    ? localized(lang, '，', ', ') + localized(lang, MODULES[module].name, MODULES[module].nameEn)
    : '';
  const player = state.floor.player;
  return t(lang, 'sr.enter', {
    where: where + suffix,
    flips: player.flips,
    integrity: Math.max(0, player.integrity),
    max: player.maxIntegrity,
  });
}
