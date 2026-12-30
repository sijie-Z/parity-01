import { localized, plural, t, type Language } from '../content/strings';
import { BALANCE } from '../core/balance';
import { formatModuleList } from '../core/modules';
import { dailyRating, floorRatings } from '../core/rating';
import { parseSeedCode, seedToCode } from '../core/rng';
import { TRIALS, trialById } from '../core/trials';
import type { RunState } from '../core/types';

export function clearedFloors(state: RunState): number {
  if (state.phase === 'won' || state.phase === 'floorClear') return state.floorNumber;
  return Math.max(0, state.floorNumber - 1);
}

/** Reads a valid \`seed\` query parameter and returns its canonical 7-character seed code. */
export function sharedSeedFromSearch(search: string): string | null {
  const raw = new URLSearchParams(search).get('seed');
  if (!raw) return null;
  const seed = parseSeedCode(raw);
  return seed === null ? null : seedToCode(seed);
}

/** Builds a link that carries the given seed code as a \`seed\` query parameter. */
export function buildSeedLink(href: string, seedCode: string): string {
  const url = new URL(href);
  url.searchParams.set('seed', seedCode);
  url.hash = '';
  return url.toString();
}

export function buildShareText(state: RunState, lang: Language = 'zh'): string {
  const integrity = Math.max(0, state.floor.player.integrity);
  const maxIntegrity = state.floor.player.maxIntegrity;
  if (state.mode === 'trial') {
    const trial = trialById(state.trialId ?? TRIALS[0]!.id);
    const flipsUsed = Math.max(0, BALANCE.startFlips - state.floor.player.flips);
    return [
      t(lang, 'share.trialHeader', {
        index: String(trial.index).padStart(2, '0'),
        name: localized(lang, trial.name, trial.nameEn),
      }),
      t(lang, 'share.trialStatus', {
        outcome: t(lang, state.phase === 'won' ? 'result.title.trialWin' : 'result.title.trialLoss'),
        steps: state.steps,
        flips: flipsUsed,
        stepsUnit: plural(lang, state.steps, 'unit.stepOne', 'unit.step'),
        flipsUnit: plural(lang, flipsUsed, 'unit.flipOne', 'unit.flip'),
      }),
      t(lang, 'share.trialStats', {
        shards: state.shardsCollected,
        shardsTotal: state.shardsAvailable,
        motes: state.motesCollected,
        motesTotal: state.motesAvailable,
        integrity,
        max: maxIntegrity,
      }),
    ].join('\n');
  }
  const daily = state.mode === 'daily';
  const modeLine = daily
    ? t(lang, 'share.dailyHeader', { day: state.dayKey ?? '' }).trim()
    : t(lang, 'share.freeHeader');
  const outcome = t(lang, state.phase === 'won' ? 'result.title.win' : 'result.title.loss');
  const cleared = clearedFloors(state);
  const floorProgress = state.targetFloors !== null ? `${cleared}/${state.targetFloors}` : `${cleared}`;
  const rating = dailyRating(state);
  const lines = [
    modeLine,
    rating
      ? t(lang, 'share.outcomeGraded', { outcome, score: state.score, grade: rating.grade })
      : t(lang, 'share.outcome', { outcome, score: state.score }),
    t(lang, 'share.progress', {
      floors: floorProgress,
      shards: state.shardsCollected,
      shardsTotal: state.shardsAvailable,
      motes: state.motesCollected,
      motesTotal: state.motesAvailable,
    }),
    t(lang, 'share.combat', {
      kills: state.kills,
      steps: state.steps,
      integrity,
      max: maxIntegrity,
      seed: seedToCode(state.seed),
    }),
  ];
  if (rating) {
    const grades = floorRatings(state);
    if (grades.length > 0) {
      lines.push(t(lang, 'share.floorGrades', { grades: grades.map((item) => item.grade).join(' · ') }));
    }
  }
  if (state.modules.length > 0) {
    lines.push(t(lang, 'share.modules', { modules: formatModuleList(state.modules, lang) }));
  }
  return lines.join('\n');
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      const wrote = await Promise.race([
        navigator.clipboard.writeText(text).then(() => true),
        new Promise<boolean>((resolve) => {
          window.setTimeout(() => resolve(false), 800);
        }),
      ]);
      if (wrote) return true;
    }
  } catch {
    // Fall through to the legacy path.
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}
