import { BALANCE } from '../core/balance';
import { formatModuleList } from '../core/modules';
import { dailyRating, floorRatings } from '../core/rating';
import { seedToCode } from '../core/rng';
import { TRIALS, trialById } from '../core/trials';
import type { RunState } from '../core/types';

export function clearedFloors(state: RunState): number {
  if (state.phase === 'won' || state.phase === 'floorClear') return state.floorNumber;
  return Math.max(0, state.floorNumber - 1);
}

export function buildShareText(state: RunState): string {
  const integrity = Math.max(0, state.floor.player.integrity);
  if (state.mode === 'trial') {
    const trial = trialById(state.trialId ?? TRIALS[0]!.id);
    const flipsUsed = Math.max(0, BALANCE.startFlips - state.floor.player.flips);
    return [
      `PARITY//01 · 试炼 ${String(trial.index).padStart(2, '0')} · ${trial.name}`,
      `${state.phase === 'won' ? '试炼通过' : '试炼中断'} · 步数 ${state.steps} · 原地翻转 ${flipsUsed}`,
      `校验位 ${state.shardsCollected}/${state.shardsAvailable} · 数据核 ${state.motesCollected}/${state.motesAvailable} · 完整度 ${integrity}/${state.floor.player.maxIntegrity}`,
    ].join('\n');
  }
  const daily = state.mode === 'daily';
  const modeLine = daily ? `PARITY//01 · 每日回路 ${state.dayKey ?? ''}`.trim() : `PARITY//01 · 自由回路`;
  const outcome = state.phase === 'won' ? '回路稳定' : '信号中断';
  const cleared = clearedFloors(state);
  const floorProgress = state.targetFloors !== null ? `${cleared}/${state.targetFloors}` : `${cleared}`;
  const rating = dailyRating(state);
  const lines = [
    modeLine,
    `${outcome} · 得分 ${state.score}${rating ? ` · 评级 ${rating.grade}` : ''}`,
    `扇区 ${floorProgress} · 校验位 ${state.shardsCollected}/${state.shardsAvailable} · 数据核 ${state.motesCollected}/${state.motesAvailable}`,
    `击破 ${state.kills} · 步数 ${state.steps} · 完整度 ${integrity}/${state.floor.player.maxIntegrity} · 种子 ${seedToCode(state.seed)}`,
  ];
  if (rating) {
    const grades = floorRatings(state);
    if (grades.length > 0) {
      lines.push(`每层评价 ${grades.map((item) => item.grade).join(' · ')}`);
    }
  }
  if (state.modules.length > 0) lines.push(`模块：${formatModuleList(state.modules)}`);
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
