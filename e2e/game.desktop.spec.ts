import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ACHIEVEMENTS } from '../src/core/achievements';
import { buildFloorFromMap } from '../src/core/floor-map';
import { formatModuleList } from '../src/core/modules';
import { applyRunResult, defaultSave } from '../src/core/progress';
import { dailyRating, floorRatings, formatGradeDetail } from '../src/core/rating';
import { parseSeedCode, seedToCode } from '../src/core/rng';
import { applyAction, createRun } from '../src/core/rules';
import { TRIALS } from '../src/core/trials';
import {
  buildDailyPlan,
  FIXED_DAY_KEY,
  FIXED_TIME,
  formatScore,
  planFloorClear,
  planGameOver,
  pressActions,
  readSave,
} from './helpers';

test.describe('PARITY//01 desktop flows', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(FIXED_TIME);
  });

  test('renders the title screen with working daily/free entries', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/PARITY\/\/01/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('#btn-daily-label')).toHaveText('开始今日回路');
    await expect(page.locator('#btn-daily')).toBeVisible();
    await expect(page.locator('#btn-hero-daily')).toBeVisible();
    await expect(page.locator('#btn-hero-daily-label')).toHaveText('开始今日回路');
    await expect(page.locator('#hero-streak')).toHaveText('0');
    await expect(page.locator('#hero-streak-unit')).toHaveText('天');
    await expect(page.locator('#hero-best')).toHaveText('--');
    await expect(page.locator('#seed-input')).toHaveValue('');
    await expect(page.locator('#screen-game')).toBeHidden();
    await expect(page.locator('#touch-controls')).toBeHidden();

    await page.click('#btn-hero-daily');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#game-mode')).toHaveText('每日回路');
  });

  test('starts the live demo trial from the title preview', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#hero-board-canvas')).toBeVisible();
    await expect(page.locator('.hero-live')).toHaveText('实时演示');
    await expect(page.locator('.hero-cap')).toContainText('试炼 01 · 双闸初试');
    const box = await page.locator('#hero-board-canvas').boundingBox();
    expect(box && box.width > 200 && box.height > 200).toBe(true);
    await page.click('#hero-try');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#game-mode')).toHaveText('试炼模式');
    await expect(page.locator('#game-sector')).toHaveText('试炼 01 · 双闸初试');
    await expect(page.locator('#hud-steps')).toHaveText('0');
    await expect(page.locator('#hud-flips')).toHaveText('3');
  });

  test('plays a handcrafted trial and records best steps and flips', async ({ page }) => {
    const trial = TRIALS[0]!;
    const run = createRun({ mode: 'trial', trialId: trial.id });
    const actions = planFloorClear(run);
    expect(actions).not.toBeNull();
    const expectedSteps = actions!.length;
    const expectedFlips = actions!.filter((action) => action === 'wait').length;

    await page.goto('/');
    const cards = page.locator('#trials-list .trial-card');
    await expect(cards).toHaveCount(8);
    await expect(page.locator('.trial-card[data-trial="echo"] b')).toHaveText('回声哨廊');
    await expect(page.locator('.trial-card[data-trial="mirror"] b')).toHaveText('镜面回廊');
    await expect(page.locator('.trial-card[data-trial="prism"] b')).toHaveText('棱镜回廊');
    const card = page.locator(`.trial-card[data-trial="${trial.id}"]`);
    await expect(card).toContainText('双闸初试');
    await expect(card).toContainText('尚未通过');
    await card.locator('.trial-btn').click();

    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#game-mode')).toHaveText('试炼模式');
    await expect(page.locator('#game-sector')).toHaveText('试炼 01 · 双闸初试');
    await expect(page.locator('#game-theme')).toHaveText('深空 · SPACE');
    await pressActions(page, actions!);

    await expect(page.locator('#clear-overlay')).toBeVisible();
    await expect(page.locator('#clear-kicker')).toHaveText('TRIAL CLEAR');
    await expect(page.locator('#clear-title')).toHaveText('试炼完成');
    await expect(page.locator('#btn-next-label')).toHaveText('查看结算');
    await page.click('#btn-next-floor');

    await expect(page.locator('#screen-result')).toBeVisible();
    await expect(page.locator('#result-kicker')).toHaveText('TRIAL 01 · 双闸初试');
    await expect(page.locator('#result-title')).toHaveText('试炼通过');
    await expect(page.locator('#result-rating')).toBeHidden();
    await expect(page.locator('#result-trial')).toBeVisible();
    await expect(page.locator('#trial-steps')).toHaveText(String(expectedSteps));
    await expect(page.locator('#trial-flips')).toHaveText(String(expectedFlips));
    await expect(page.locator('#trial-best-steps')).toHaveText(String(expectedSteps));
    await expect(page.locator('#trial-best-flips')).toHaveText(String(expectedFlips));
    await expect(page.locator('#trial-best-steps-new')).toBeVisible();
    await expect(page.locator('#trial-best-flips-new')).toBeVisible();
    await expect(page.locator('#result-seed')).toBeHidden();
    await expect(page.locator('#btn-result-seed-link')).toBeHidden();
    await expect(page.locator('#result-modules')).toBeHidden();
    await expect(page.locator('#btn-replay')).toHaveText('再试一次');

    const save = await readSave(page);
    expect(save?.progress.trials[trial.id]).toEqual({
      bestSteps: expectedSteps,
      bestFlips: expectedFlips,
    });

    await page.click('#btn-back');
    await expect(page.locator('#screen-title')).toBeVisible();
    await expect(card).toHaveAttribute('data-cleared', 'true');
    await expect(card).toContainText(`最少步数 ${expectedSteps} · 最少翻转 ${expectedFlips}`);
    await expect(card.locator('.trial-btn')).toHaveText('再次挑战');
  });

  test('toggles help with ? / H and drives replay from the keyboard', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#screen-title')).toBeVisible();

    // Shortcut letters typed into the seed field stay in the field.
    await page.locator('#seed-input').click();
    await page.keyboard.type('hr');
    await expect(page.locator('#seed-input')).toHaveValue('hr');
    await expect(page.locator('#screen-help')).toBeHidden();
    await page.locator('#seed-input').blur();

    // ? and H toggle the help screen from the title.
    await page.keyboard.press('Shift+Slash');
    await expect(page.locator('#screen-help')).toBeVisible();
    await page.keyboard.press('Shift+Slash');
    await expect(page.locator('#screen-title')).toBeVisible();
    await page.keyboard.press('KeyH');
    await expect(page.locator('#screen-help')).toBeVisible();
    await page.keyboard.press('KeyH');
    await expect(page.locator('#screen-title')).toBeVisible();

    // Clear the live-demo trial, opening and closing help mid-run.
    const trial = TRIALS[0]!;
    const run = createRun({ mode: 'trial', trialId: trial.id });
    const actions = planFloorClear(run);
    expect(actions).not.toBeNull();
    await page.click('#hero-try');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#game-sector')).toHaveText('试炼 01 · 双闸初试');
    await page.keyboard.press('KeyH');
    await expect(page.locator('#screen-help')).toBeVisible();
    await expect(page.locator('#help-start-btn')).toBeHidden();
    await page.keyboard.press('KeyH');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#game-sector')).toHaveText('试炼 01 · 双闸初试');
    await pressActions(page, actions!);
    await expect(page.locator('#clear-overlay')).toBeVisible();
    await page.click('#btn-next-floor');
    await expect(page.locator('#screen-result')).toBeVisible();

    // R opens the replay from the result screen; Home / End jump to its edges.
    const totalFrames = actions!.length + 2;
    await page.keyboard.press('KeyR');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#replay-bar')).toBeVisible();
    await expect(page.locator('#replay-counter')).toHaveText(`第 1 / ${totalFrames} 步`);
    await expect(page.locator('#replay-label')).toHaveText('起点 · 试炼');
    await page.keyboard.press('End');
    await expect(page.locator('#replay-counter')).toHaveText(`第 ${totalFrames} / ${totalFrames} 步`);
    await expect(page.locator('#replay-label')).toHaveText('试炼通过 · 结算');
    await expect(page.locator('#replay-next')).toBeDisabled();
    await page.keyboard.press('Home');
    await expect(page.locator('#replay-counter')).toHaveText(`第 1 / ${totalFrames} 步`);
    await expect(page.locator('#replay-prev')).toBeDisabled();
    await page.keyboard.press('End');
    await page.keyboard.press('Escape');
    await expect(page.locator('#screen-result')).toBeVisible();
    await expect(page.locator('#replay-bar')).toBeHidden();
  });

  test('traps Tab focus inside the clear and module dialogs', async ({ page }) => {
    const plan = buildDailyPlan(FIXED_DAY_KEY);
    await page.goto('/');
    await page.click('#btn-daily');
    await pressActions(page, plan.floors[0]!);

    await expect(page.locator('#clear-overlay')).toBeVisible();
    const nextButton = page.locator('#btn-next-floor');
    const clearHint = page.locator('#clear-keyhint');
    await expect(nextButton).toBeFocused();
    await expect(clearHint).toContainText('Tab');
    await expect(clearHint).toContainText('Esc');
    await page.keyboard.press('Tab');
    await expect(nextButton).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(nextButton).toBeFocused();
    // Even if focus is lost outside the panel, the next Tab returns it to the dialog.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('Tab');
    await expect(nextButton).toBeFocused();

    await page.keyboard.press('Enter');
    const clearPanel = page.locator('#clear-panel');
    const modulePanel = page.locator('#module-panel');
    const options = page.locator('#module-options .module-option');
    await expect(clearPanel).toBeHidden();
    await expect(modulePanel).toBeVisible();
    await expect(options).toHaveCount(3);
    await expect(options.nth(0)).toBeFocused();
    const moduleHint = modulePanel.locator('.clear-keyhint');
    await expect(moduleHint).toContainText('Tab');
    await expect(moduleHint).toContainText('Esc');

    await page.keyboard.press('Tab');
    await expect(options.nth(1)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(options.nth(2)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(options.nth(0)).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(options.nth(2)).toBeFocused();

    // Escape opens the exit confirmation while the module dialog stays underneath.
    await page.keyboard.press('Escape');
    await expect(page.locator('#confirm-dialog')).toBeVisible();
    await expect(modulePanel).toBeVisible();
    await page.click('#confirm-cancel');
    await expect(page.locator('#confirm-dialog')).toBeHidden();
    await expect(modulePanel).toBeVisible();
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.classList.contains('module-option'))).toBe(true);
  });

  test('clears the full daily run via real keyboard input and persists the streak', async ({ page }) => {
    const pickIndices = [1, 2, 0, 0, 1];
    const plan = buildDailyPlan(FIXED_DAY_KEY, pickIndices);
    expect(plan.floors).toHaveLength(6);
    expect(plan.choices).toHaveLength(5);
    expect(plan.picks).toHaveLength(5);

    await page.goto('/');
    await page.click('#btn-daily');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#game-mode')).toHaveText('每日回路');
    await expect(page.locator('#game-sector')).toHaveText('扇区 01 / 06');
    await expect(page.locator('#hud-modules')).toHaveText('未装配');

    for (let index = 0; index < plan.floors.length; index += 1) {
      const actions = plan.floors[index]!;
      const floorNumber = index + 1;
      await expect(page.locator('#game-sector')).toContainText(`扇区 0${floorNumber} / 06`);
      const earlyBand = floorNumber <= 3;
      await expect(page.locator('#game-theme')).toHaveText(earlyBand ? '深空 · SPACE' : '紫晶 · VIOLET');
      await expect(page.locator('body')).toHaveAttribute('data-sector-theme', earlyBand ? 'space' : 'violet');
      await pressActions(page, actions);

      const overlay = page.locator('#clear-overlay');
      await expect(overlay).toBeVisible();
      await expect(page.locator('#clear-title')).toHaveText(`扇区 0${floorNumber} 清除`);
      const finalFloor = floorNumber === 6;
      await expect(page.locator('#btn-next-label')).toHaveText(finalFloor ? '查看结算' : '选择强化模块');

      if (finalFloor) {
        await page.click('#btn-next-floor');
        continue;
      }

      await page.click('#btn-next-floor');
      await expect(page.locator('#clear-panel')).toBeHidden();
      await expect(page.locator('#module-panel')).toBeVisible();
      const options = page.locator('#module-options .module-option');
      await expect(options).toHaveCount(3);
      const offered = plan.choices[index]!;
      for (let optionIndex = 0; optionIndex < offered.length; optionIndex += 1) {
        await expect(options.nth(optionIndex)).toHaveAttribute('data-module', offered[optionIndex]!);
      }
      const pick = plan.picks[index]!;
      const pickPosition = offered.indexOf(pick);
      await expect(options.nth(0)).toBeFocused();

      if (index === 0) {
        // Keyboard path: arrow keys move focus, Enter activates the focused option.
        await page.keyboard.press('ArrowRight');
        await expect(options.nth(1)).toBeFocused();
        await page.keyboard.press('Enter');
      } else if (index === 3) {
        // Keyboard path: first option is focused by default.
        await page.keyboard.press('Enter');
      } else {
        // Keyboard path: number shortcut picks directly.
        await page.keyboard.press(`Digit${pickPosition + 1}`);
      }

      await expect(page.locator('#clear-overlay')).toBeHidden();
      await expect(page.locator('#hud-modules')).toHaveText(formatModuleList(plan.picks.slice(0, index + 1)));
      expect(pickPosition).toBe(pickIndices[index]);
    }

    const finalState = plan.finalState;
    const expectedScore = formatScore(finalState.score);
    await expect(page.locator('#screen-result')).toBeVisible();
    await expect(page.locator('#result-card')).toHaveClass(/is-win/);
    await expect(page.locator('#result-title')).toHaveText('回路稳定');
    await expect(page.locator('#result-kicker')).toHaveText(`DAILY RUN · ${FIXED_DAY_KEY}`);
    await expect(page.locator('#result-score')).toHaveText(expectedScore);
    await expect(page.locator('#result-floors')).toHaveText('6/6');
    await expect(page.locator('#result-modules')).toContainText(formatModuleList(finalState.modules));
    await expect(page.locator('#result-shards')).toHaveText('15/15');
    await expect(page.locator('#result-motes')).toHaveText(
      `${finalState.motesCollected}/${finalState.motesAvailable}`,
    );
    await expect(page.locator('#result-steps')).toHaveText(formatScore(finalState.steps));
    await expect(page.locator('#result-integrity')).toHaveText(
      `${Math.max(0, finalState.floor.player.integrity)}/${finalState.floor.player.maxIntegrity}`,
    );
    await expect(page.locator('#result-sub')).toContainText('连续完成 1 天');
    await expect(page.locator('#btn-replay')).toHaveText('再次挑战今日回路');
    await expect(page.locator('#btn-result-seed-link')).toBeHidden();

    const rating = dailyRating(finalState);
    expect(rating).not.toBeNull();
    await expect(page.locator('#result-rating')).toBeVisible();
    await expect(page.locator('#result-grade')).toHaveText(rating!.grade);
    await expect(page.locator('#result-grade')).toHaveAttribute('data-grade', rating!.grade);
    await expect(page.locator('#result-grade-label')).toHaveText(rating!.grade);
    await expect(page.locator('#result-grade-detail')).toHaveText(formatGradeDetail(rating!));
    const expectedFloorGrades = floorRatings(finalState).map((item) => item.grade);
    expect(expectedFloorGrades).toHaveLength(6);
    const gradeChips = page.locator('#result-floor-grades .grade-chip');
    await expect(gradeChips).toHaveCount(6);
    for (let index = 0; index < expectedFloorGrades.length; index += 1) {
      await expect(gradeChips.nth(index)).toHaveText(expectedFloorGrades[index]!);
    }

    const save = await readSave(page);
    const expectedProgress = applyRunResult(defaultSave(), finalState).progress;
    expect(save?.progress.dailyStreak).toBe(1);
    expect(save?.progress.lastDailyDay).toBe(FIXED_DAY_KEY);
    expect(save?.progress.dailyBest[FIXED_DAY_KEY]).toBe(finalState.score);
    expect(save?.progress.totalWins).toBe(1);
    expect(save?.progress.totalRuns).toBe(1);
    expect(save?.progress.totalKills).toBe(expectedProgress.totalKills);
    expect(save?.progress.achievements).toEqual(expectedProgress.achievements);
    expect(expectedProgress.achievements).toContain('first-stable');

    await expect(page.locator('#result-achievements')).toBeVisible();
    await expect(page.locator('#result-achievements .achievement-chip')).toHaveCount(
      expectedProgress.achievements.length,
    );
    await expect(page.locator('.achievement-chip[data-achievement="first-stable"]')).toBeVisible();

    // Replay the finished run: read-only, deterministic, and scrubbable to the final frame.
    const saveBeforeReplay = await page.evaluate(() => window.localStorage.getItem('parity01.save.v1'));
    const totalFrames = 1 + plan.floors.reduce((sum, floor) => sum + floor.length, 0) + 6;
    await page.click('#btn-watch-replay');
    await expect(page.locator('#screen-result')).toBeHidden();
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#replay-bar')).toBeVisible();
    await expect(page.locator('#game-mode')).toHaveText('回放 · 每日回路');
    await expect(page.locator('#replay-counter')).toHaveText(`第 1 / ${totalFrames} 步`);
    await expect(page.locator('#replay-label')).toHaveText('起点 · 扇区 01');
    await expect(page.locator('#hud-steps')).toHaveText('0');
    await expect(page.locator('#hud-score')).toHaveText('0');
    await expect(page.locator('#replay-prev')).toBeDisabled();
    await expect(page.locator('#replay-speed')).toHaveText('速度 1×');
    await expect(page.locator('#touch-controls')).toBeHidden();
    await expect(page.locator('#btn-exit')).toBeHidden();

    await page.click('#replay-next');
    await expect(page.locator('#replay-counter')).toHaveText(`第 2 / ${totalFrames} 步`);
    await expect(page.locator('#hud-steps')).toHaveText('1');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#replay-counter')).toHaveText(`第 1 / ${totalFrames} 步`);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#replay-counter')).toHaveText(`第 3 / ${totalFrames} 步`);
    await expect(page.locator('#replay-prev')).toBeEnabled();

    // Space starts auto-play; pressing it again pauses on a later frame.
    await page.keyboard.press('Space');
    await expect(page.locator('#replay-toggle')).toHaveText('暂停');
    await expect(page.locator('#replay-counter')).not.toHaveText(`第 3 / ${totalFrames} 步`, {
      timeout: 5_000,
    });
    await page.keyboard.press('Space');
    await expect(page.locator('#replay-toggle')).toHaveText('播放');
    const pausedCounter = await page.locator('#replay-counter').textContent();

    // Scrub to the final frame and confirm it matches the completed run.
    await page.locator('#replay-scrub').evaluate(
      (el, value) => {
        const input = el as HTMLInputElement;
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      },
      String(totalFrames - 1),
    );
    await expect(page.locator('#replay-counter')).toHaveText(`第 ${totalFrames} / ${totalFrames} 步`);
    await expect(page.locator('#replay-label')).toHaveText('回路稳定 · 结算');
    await expect(page.locator('#hud-score')).toHaveText(expectedScore);
    await expect(page.locator('#hud-steps')).toHaveText(String(finalState.steps));
    await expect(page.locator('#hud-modules')).toHaveText(formatModuleList(finalState.modules));
    await expect(page.locator('#replay-next')).toBeDisabled();
    await expect(page.locator('#replay-toggle')).toHaveText('重播');
    expect(pausedCounter).not.toBe(`第 ${totalFrames} / ${totalFrames} 步`);

    // Speed button cycles 1× → 2× → 4× → 1× without changing the current frame.
    const beforeSpeed = await page.locator('#replay-counter').textContent();
    await page.click('#replay-speed');
    await expect(page.locator('#replay-speed')).toHaveText('速度 2×');
    await expect(page.locator('#replay-counter')).toHaveText(beforeSpeed!);
    await page.click('#replay-speed');
    await expect(page.locator('#replay-speed')).toHaveText('速度 4×');
    await page.click('#replay-speed');
    await expect(page.locator('#replay-speed')).toHaveText('速度 1×');

    // Keyboard shortcuts keep working while the progress slider holds focus.
    await page.locator('#replay-scrub').focus();
    await page.keyboard.press('Home');
    await expect(page.locator('#replay-counter')).toHaveText(`第 1 / ${totalFrames} 步`);
    await page.keyboard.press('Space');
    await expect(page.locator('#replay-toggle')).toHaveText('暂停');
    await page.keyboard.press('Space');
    await expect(page.locator('#replay-toggle')).toHaveText('播放');
    await page.keyboard.press('End');
    await expect(page.locator('#replay-counter')).toHaveText(`第 ${totalFrames} / ${totalFrames} 步`);

    await page.keyboard.press('Escape');
    await expect(page.locator('#screen-result')).toBeVisible();
    await expect(page.locator('#replay-bar')).toBeHidden();
    await expect(page.locator('#screen-game')).toBeHidden();
    expect(await page.evaluate(() => window.localStorage.getItem('parity01.run.v1'))).toBeNull();
    expect(await page.evaluate(() => window.localStorage.getItem('parity01.save.v1'))).toBe(saveBeforeReplay);

    await page.click('#btn-copy');
    await expect(page.locator('#btn-copy')).toHaveText('已复制');
    await expect(page.locator('#toast')).toContainText('已复制');

    await page.click('#btn-back');
    await expect(page.locator('#screen-title')).toBeVisible();
    await expect(page.locator('#toast')).not.toHaveClass(/show/);
    await expect(page.locator('#daily-streak')).toHaveText('1');
    await expect(page.locator('#daily-best')).toHaveText(expectedScore);
    await expect(page.locator('#daily-state')).toBeVisible();
    await expect(page.locator('#btn-daily-label')).toHaveText('再次挑战今日回路');
    await expect(page.locator('#daily-calendar-meta')).toHaveText('完成 1 天');
    await page.locator('#daily-calendar summary').click();
    const todayCell = page.locator(`.calendar-cell[data-day="${FIXED_DAY_KEY}"]`);
    await expect(todayCell).toHaveAttribute('data-completed', 'true');
    await expect(todayCell).toHaveAttribute('aria-current', 'date');
    await expect(todayCell).toContainText(expectedScore);
    await expect(page.locator('#achievements-meta')).toHaveText(
      `${expectedProgress.achievements.length} / ${ACHIEVEMENTS.length} 已解锁`,
    );
    await page.locator('#achievements summary').click();
    await expect(page.locator('#achievements-list .achievement-item')).toHaveCount(ACHIEVEMENTS.length);
    await expect(page.locator('.achievement-item[data-achievement="first-stable"]')).toHaveClass(
      /is-unlocked/,
    );
    await expect(page.locator('.achievement-item[data-achievement="streak-7"]')).not.toHaveClass(
      /is-unlocked/,
    );
    // Numeric achievements show a live meter; the daily win just earned a 1 / 7 streak step.
    const streakRow = page.locator('.achievement-item[data-achievement="streak-7"]');
    await expect(streakRow.locator('.achievement-meter-count')).toHaveText('1 / 7');
    await expect(streakRow.locator('.achievement-meter-fill')).toHaveAttribute('style', /width: 14%/);
    const hunterRow = page.locator('.achievement-item[data-achievement="hunter-20"]');
    await expect(hunterRow.locator('.achievement-meter-count')).toHaveText(
      `${expectedProgress.totalKills} / 20`,
    );
    // Single-run feats stay text-only.
    await expect(
      page.locator('.achievement-item[data-achievement="first-stable"] .achievement-meter'),
    ).toHaveCount(0);
  });

  test('suggests a safe next move from the hint button', async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-daily');
    await expect(page.locator('#screen-game')).toBeVisible();
    const hintButton = page.locator('#btn-hint');
    await expect(hintButton).toBeVisible();
    await expect(hintButton).toBeEnabled();
    await expect(hintButton).toHaveText('提示下一步');

    await hintButton.click();
    await expect(page.locator('#board-hint')).toHaveText('提示：向上移动');
    await expect(page.locator('#board-hint')).toHaveClass(/show/);
    await expect(page.locator('#board-hint')).toHaveClass(/is-info/);
    const hintNote = page.locator('#hint-note');
    await expect(hintNote).toBeVisible();
    await expect(hintNote).toHaveText('提示：向上移动');
    await expect(hintNote).toHaveClass(/is-info/);

    // The board flash fades after a moment, but the hint stays listed under the button.
    await expect(page.locator('#board-hint')).not.toHaveClass(/show/, { timeout: 5_000 });
    await expect(hintNote).toBeVisible();
    await expect(hintNote).toHaveText('提示：向上移动');

    // Switching language updates both the faded board flash and the persistent hint in place.
    await page.click('#lang-btn');
    await expect(hintNote).toHaveText('Hint: move up');
    await expect(page.locator('#board-hint')).toHaveText('Hint: move up');
    await page.click('#lang-btn');
    await expect(hintNote).toHaveText('提示：向上移动');

    await page.keyboard.press('ArrowUp');
    await expect(page.locator('#hud-steps')).toHaveText('1');
    await expect(page.locator('#board-hint')).not.toHaveClass(/show/);
    await expect(hintNote).toBeHidden();

    await hintButton.click();
    await expect(page.locator('#board-hint')).toHaveText('提示：向上移动');
    await expect(hintNote).toHaveText('提示：向上移动');
    await expect(page.locator('#screen-game')).toBeVisible();
  });

  test('keeps the hint away from a lethal sentinel shot', async ({ page }) => {
    const floor = buildFloorFromMap(
      ['#######', '#S....#', '#.###.#', '#t..a.#', '#.###.#', '#....E#', '#######'],
      { label: 'hint safety', index: 1 },
    );
    floor.player.integrity = 1;
    floor.player.flips = 0;
    let state = {
      ...createRun({ mode: 'free', seed: 123 }),
      floor,
      floorNumber: 1,
      shardsAvailable: floor.shardsTotal,
      motesAvailable: floor.motesTotal,
    };
    // Six steps down the static route leave the seventh step (left) inside the sentinel's row,
    // where the old hint sent the player; the real-rules rehearsal now refuses that dead end.
    for (const action of ['right', 'right', 'right', 'right', 'down', 'down'] as const) {
      state = applyAction(state, action).state;
    }
    expect(state.phase).toBe('playing');
    await page.addInitScript((snapshot) => {
      window.localStorage.setItem('parity01.run.v1', JSON.stringify(snapshot));
    }, state);
    await page.goto('/');
    await page.click('#btn-resume');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#hud-integrity')).toHaveAttribute('aria-label', '完整度 1 / 4');
    await page.click('#btn-hint');
    await expect(page.locator('#board-hint')).toHaveText('没有找到安全的下一步');
    await expect(page.locator('#board-hint')).not.toHaveClass(/is-info/);
    await expect(page.locator('#hint-note')).toHaveText('没有找到安全的下一步');
    await expect(page.locator('#hint-note')).not.toHaveClass(/is-info/);
    // Stepping up instead of the static solver's lethal left keeps the run alive.
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('#hud-steps')).toHaveText('7');
    await expect(page.locator('#hud-integrity')).toHaveAttribute('aria-label', '完整度 1 / 4');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#screen-result')).toBeHidden();
  });

  test('announces turn outcomes through a polite live region', async ({ page }) => {
    // The NEXT card updates on every move, so it must not be a live region; the announcer carries events.
    await page.goto('/');
    await expect(page.locator('#next-card')).not.toHaveAttribute('aria-live', /.*/);
    await expect(page.locator('#sr-announcer')).toHaveAttribute('aria-live', 'polite');
    await expect(page.locator('#sr-announcer')).toHaveAttribute('role', 'status');

    await page.click('#btn-daily');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#sr-announcer')).toHaveText(
      '进入闸门与干扰区 · SPACE。剩余翻转 3 次，完整度 4/4。',
    );

    // A blocked attempt stays with the board hint instead of repeating a status line.
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('#board-hint')).toHaveText('前面是墙');
    await expect(page.locator('#sr-announcer')).toHaveText(
      '进入闸门与干扰区 · SPACE。剩余翻转 3 次，完整度 4/4。',
    );

    // A plain move speaks the updated status line.
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('#sr-announcer')).toHaveText(
      '当前形态 1，下一次落点 0，剩余翻转 3 次，完整度 4/4，校验位 0/2。',
    );

    // A resume snapshot lands a matching hazard: the damage source and new integrity are spoken.
    const hazardFloor = buildFloorFromMap(['#######', '#Sy.aE#', '#.....#', '#....y#', '#######'], {
      label: 'announce',
      index: 1,
    });
    const snapshot = {
      ...createRun({ mode: 'free', seed: 123 }),
      floor: hazardFloor,
      floorNumber: 1,
      shardsAvailable: hazardFloor.shardsTotal,
      motesAvailable: hazardFloor.motesTotal,
    };
    await page.addInitScript((state) => {
      window.localStorage.setItem('parity01.run.v1', JSON.stringify(state));
    }, snapshot);
    await page.goto('/');
    await page.click('#btn-resume');
    await expect(page.locator('#screen-game')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#sr-announcer')).toHaveText(
      '干扰区命中 −1。当前形态 1，下一次落点 0，剩余翻转 3 次，完整度 3/4，校验位 0/1。',
    );

    // Switching language speaks the following turn in English.
    await page.click('#lang-btn');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#sr-announcer')).toHaveText(
      'Parity 0, next landing 1, flips left 3, integrity 3/4, shards 0/1.',
    );
  });

  test('loads a shared seed from the URL and copies seed links', async ({ page }) => {
    await page.goto('/?seed=000003f');
    await expect(page.locator('#screen-title')).toBeVisible();
    await expect(page.locator('#seed-input')).toHaveValue('000003F');
    await expect(page.locator('#toast')).toContainText('已载入分享的种子');

    await page.click('#btn-free');
    await expect(page.locator('#screen-game')).toBeVisible();
    const run = await page.evaluate(
      () =>
        JSON.parse(window.localStorage.getItem('parity01.run.v1') ?? 'null') as {
          seed: number;
          mode: string;
        },
    );
    expect(run.mode).toBe('free');
    expect(run.seed).toBe(123);

    await page.goto('/');
    await expect(page.locator('#seed-input')).toHaveValue('');
    await page.click('#btn-seed-link');
    await expect(page.locator('#toast')).toContainText('种子链接已复制');
    const generated = await page.locator('#seed-input').inputValue();
    expect(generated).toMatch(/^[0-9A-Z]{7}$/);
    const generatedClip = await page.evaluate(() => navigator.clipboard.readText());
    expect(generatedClip).toContain(`?seed=${generated}`);

    await page.fill('#seed-input', 'abc');
    await page.click('#btn-seed-link');
    const canonical = seedToCode(parseSeedCode('abc')!);
    await expect(page.locator('#seed-input')).toHaveValue(canonical);
    const canonicalClip = await page.evaluate(() => navigator.clipboard.readText());
    expect(canonicalClip).toContain(`?seed=${canonical}`);

    await page.fill('#seed-input', '?!');
    await page.click('#btn-seed-link');
    await expect(page.locator('#toast')).toContainText('种子需为 1–7 位字母或数字');
  });

  test('copies a seed link from the free-run result and keeps the shared seed on return', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const seed = parseSeedCode('000003F')!;
    const actions = planGameOver(createRun({ mode: 'free', seed }));
    expect(actions).not.toBeNull();

    await page.goto('/?seed=000003f');
    await expect(page.locator('#seed-input')).toHaveValue('000003F');
    await page.click('#btn-free');
    await expect(page.locator('#screen-game')).toBeVisible();
    await pressActions(page, actions!);
    await expect(page.locator('#screen-result')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('#result-kicker')).toHaveText('FREE RUN · 000003F');
    await expect(page.locator('#result-seed')).toHaveText('种子 · 000003F');

    const seedLink = page.locator('#btn-result-seed-link');
    await expect(seedLink).toBeVisible();
    await expect(seedLink).toHaveText('复制种子链接');
    await page.click('#btn-result-seed-link');
    await expect(page.locator('#toast')).toContainText('种子链接已复制');
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toContain('?seed=000003F');

    // Switching language re-labels the button in place.
    await page.click('#lang-btn');
    await expect(seedLink).toHaveText('Copy seed link');
    await page.click('#lang-btn');
    await expect(seedLink).toHaveText('复制种子链接');

    await page.click('#btn-back');
    await expect(page.locator('#screen-title')).toBeVisible();
    await expect(page.locator('#seed-input')).toHaveValue('000003F');
  });

  test('honours prefers-contrast preferences and keeps helper text readable', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#trials-list .trial-card')).toHaveCount(8);
    await expect(page.locator('body')).not.toHaveClass(/high-contrast/);

    const ratios = await page.evaluate(() => {
      const parse = (value: string): [number, number, number] => {
        const nums = value.match(/\d+(\.\d+)?/g)!.map(Number);
        return [nums[0]!, nums[1]!, nums[2]!];
      };
      const luminance = ([r, g, b]: [number, number, number]): number => {
        const channel = (v: number): number => {
          const c = v / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
      };
      const contrast = (fg: string, bg: string): number => {
        const l1 = luminance(parse(fg));
        const l2 = luminance(parse(bg));
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };
      const bodyBg = getComputedStyle(document.body).backgroundColor;
      const soft = getComputedStyle(document.querySelector('.trials-note')!).color;
      const faint = getComputedStyle(document.querySelector('.trial-best.is-empty')!).color;
      return { soft: contrast(soft, bodyBg), faint: contrast(faint, bodyBg) };
    });
    expect(ratios.soft).toBeGreaterThanOrEqual(4.5);
    expect(ratios.faint).toBeGreaterThanOrEqual(4.5);

    await page.emulateMedia({ contrast: 'more' });
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
    await expect(page.locator('.trials-note')).toHaveCSS('color', 'rgb(214, 216, 204)');
    const boardFilter = await page.locator('#board').evaluate((el) => getComputedStyle(el).filter);
    expect(boardFilter).not.toBe('none');
    const previewFilter = await page
      .locator('#hero-board-canvas')
      .evaluate((el) => getComputedStyle(el).filter);
    expect(previewFilter).not.toBe('none');

    await page.emulateMedia({ contrast: 'no-preference' });
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(234, 236, 228)');
  });

  test('shows the last 14 days of daily results in the title calendar', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem(
        'parity01.save.v1',
        JSON.stringify({
          version: 1,
          settings: { sound: true },
          progress: {
            bestFree: 0,
            dailyStreak: 1,
            lastDailyDay: '2026-12-18',
            dailyBest: { '2026-12-18': 1200, '2026-12-15': 860, '2026-12-05': 400 },
            totalRuns: 3,
            totalWins: 2,
          },
        }),
      );
    });
    await page.goto('/');

    await expect(page.locator('#achievements-meta')).toHaveText(`0 / ${ACHIEVEMENTS.length} 已解锁`);
    const calendar = page.locator('#daily-calendar');
    await expect(page.locator('#daily-calendar-meta')).toHaveText('完成 2 天');
    const cells = page.locator('#daily-calendar-grid .calendar-cell');
    await expect(page.locator('#daily-calendar-grid')).toBeHidden();
    await calendar.locator('summary').click();
    await expect(calendar).toHaveAttribute('open', '');
    await expect(cells).toHaveCount(14);
    await expect(cells.first()).toHaveAttribute('data-day', '2026-12-06');
    await expect(cells.first()).toContainText('—');
    await expect(cells.last()).toHaveAttribute('data-day', FIXED_DAY_KEY);
    await expect(cells.last()).toHaveAttribute('aria-current', 'date');
    await expect(cells.last()).toContainText('待挑战');

    const yesterday = page.locator('.calendar-cell[data-day="2026-12-18"]');
    await expect(yesterday).toHaveAttribute('data-completed', 'true');
    await expect(yesterday).toContainText('1,200');
    await expect(yesterday).toHaveAttribute('aria-label', /12月 18 日 · 1,200 分/);
    const dec15 = page.locator('.calendar-cell[data-day="2026-12-15"]');
    await expect(dec15).toHaveAttribute('data-completed', 'true');
    await expect(dec15).toContainText('860');
    const dec17 = page.locator('.calendar-cell[data-day="2026-12-17"]');
    expect(await dec17.getAttribute('data-completed')).toBeNull();
    await expect(dec17).toContainText('—');
    await expect(page.locator('.calendar-cell[data-day="2026-12-05"]')).toHaveCount(0);
  });

  test('persists an in-progress run across reload and resumes it from the title', async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-daily');
    await expect(page.locator('#screen-game')).toBeVisible();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Space');
    await expect(page.locator('#hud-steps')).toHaveText('2');
    await expect(page.locator('#hud-flips')).toHaveText('2');
    await expect(page.locator('#next-target')).toHaveText('1');

    const storedBefore = await page.evaluate(() => window.localStorage.getItem('parity01.run.v1'));
    expect(storedBefore).toContain('"mode":"daily"');

    await page.reload();
    await expect(page.locator('#screen-title')).toBeVisible();
    await expect(page.locator('#resume-card')).toBeVisible();
    await expect(page.locator('#resume-summary')).toContainText('每日回路');
    await expect(page.locator('#resume-summary')).toContainText('扇区 01 / 06');
    await expect(page.locator('#resume-summary')).toContainText('得分 0');

    await page.click('#btn-resume');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#game-mode')).toHaveText('每日回路');
    await expect(page.locator('#hud-steps')).toHaveText('2');
    await expect(page.locator('#hud-flips')).toHaveText('2');
    await expect(page.locator('#next-target')).toHaveText('1');

    // Exiting the run clears the saved snapshot so the title stops offering it.
    await page.keyboard.press('Escape');
    await expect(page.locator('#confirm-dialog')).toBeVisible();
    await page.click('#confirm-ok');
    await expect(page.locator('#screen-title')).toBeVisible();
    await expect(page.locator('#resume-card')).toBeHidden();
    const storedAfter = await page.evaluate(() => window.localStorage.getItem('parity01.run.v1'));
    expect(storedAfter).toBeNull();
  });

  test('resumes a cleared floor at the module draft after reload', async ({ page }) => {
    const plan = planFloorClear(createRun({ mode: 'daily', dayKey: FIXED_DAY_KEY }));
    expect(plan).not.toBeNull();

    await page.goto('/');
    await page.click('#btn-daily');
    await pressActions(page, plan!);
    await expect(page.locator('#clear-overlay')).toBeVisible();
    await expect(page.locator('#clear-title')).toHaveText('扇区 01 清除');

    await page.reload();
    await expect(page.locator('#screen-title')).toBeVisible();
    await expect(page.locator('#resume-card')).toBeVisible();
    await expect(page.locator('#resume-summary')).toContainText('扇区已清除');

    await page.click('#btn-resume');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#clear-overlay')).toBeVisible();
    await expect(page.locator('#clear-title')).toHaveText('扇区 01 清除');
    await expect(page.locator('#btn-next-label')).toHaveText('选择强化模块');

    await page.click('#btn-next-floor');
    await expect(page.locator('#module-panel')).toBeVisible();
    await page.keyboard.press('Digit1');
    await expect(page.locator('#clear-overlay')).toBeHidden();
    await expect(page.locator('#game-sector')).toContainText('扇区 02 / 06');
    await expect(page.locator('#hud-steps')).toHaveText(String(plan!.length));
    await expect(page.locator('#hud-modules')).not.toHaveText('未装配');
  });

  test('serves a web app manifest and keeps playing offline through the service worker', async ({
    page,
    context,
  }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', './manifest.webmanifest');
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
      'href',
      './apple-touch-icon.png',
    );
    const manifest = await (await page.request.get('/manifest.webmanifest')).json();
    expect(manifest.name).toContain('PARITY//01');
    expect(manifest.display).toBe('standalone');
    expect(manifest.background_color).toBe('#eaece4');
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
    for (const icon of manifest.icons) {
      const response = await page.request.get(new URL(icon.src, page.url()).pathname);
      expect(response.ok()).toBe(true);
    }

    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, {
      timeout: 15_000,
    });
    const cached = await page.evaluate(async () => {
      const keys = await caches.keys();
      const cacheName = keys.find((key) => key.startsWith('parity01-'));
      if (!cacheName) return [];
      const cache = await caches.open(cacheName);
      return (await cache.keys()).map((request) => new URL(request.url).pathname);
    });
    expect(cached.some((path) => path.endsWith('/index.html'))).toBe(true);
    expect(cached.some((path) => path.endsWith('/manifest.webmanifest'))).toBe(true);
    expect(cached.some((path) => path.endsWith('/icon-192.png'))).toBe(true);

    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('#screen-title')).toBeVisible();
      await expect(page.locator('#btn-daily')).toBeVisible();
      await page.click('#btn-daily');
      await expect(page.locator('#screen-game')).toBeVisible();
      await page.keyboard.press('ArrowUp');
      await expect(page.locator('#hud-steps')).toHaveText('1');
    } finally {
      await context.setOffline(false);
    }
  });

  test('runs offline from the single-file build opened via file://', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });

    await page.goto(pathToFileURL(resolve('dist/play.html')).href);
    await expect(page.locator('meta[name="standalone-build"]')).toHaveCount(1);
    await expect(page.locator('#screen-title')).toBeVisible();
    await expect(page.locator('#btn-daily-label')).toHaveText('开始今日回路');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
      'rgb(234, 236, 228)',
    );

    await page.click('#btn-daily');
    await expect(page.locator('#screen-game')).toBeVisible();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Space');
    await expect(page.locator('#hud-steps')).toHaveText('2');
    await expect(page.locator('#hud-flips')).toHaveText('2');
    await expect(page.locator('#next-target')).toHaveText('1');
    expect(errors).toEqual([]);

    // Opening the Vite source entry via file:// forwards to the standalone play.html.
    await page.goto(pathToFileURL(resolve('index.html')).href);
    await expect(page.locator('meta[name="standalone-build"]')).toHaveCount(1);
    await expect(page.locator('#screen-title')).toBeVisible();
    expect(page.url()).toContain('play.html');
  });

  test('validates custom seeds, starts a free run, and guards exit with a dialog', async ({ page }) => {
    await page.goto('/');

    await page.fill('#seed-input', '!!');
    await page.click('#btn-free');
    await expect(page.locator('#toast')).toContainText('种子需为 1–7 位字母或数字');
    await expect(page.locator('#screen-title')).toBeVisible();
    await expect(page.locator('#seed-input')).toBeFocused();

    await page.fill('#seed-input', 'ABC');
    await page.click('#btn-free');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#game-mode')).toHaveText('自由回路');
    await expect(page.locator('#game-sector')).toHaveText('扇区 01');

    await page.keyboard.press('ArrowUp');
    await expect(page.locator('#hud-steps')).toHaveText('1');
    await expect(page.locator('#next-target')).toHaveText('0');

    await page.keyboard.press('Space');
    await expect(page.locator('#hud-flips')).toHaveText('2');
    await expect(page.locator('#hud-steps')).toHaveText('2');
    await expect(page.locator('#next-target')).toHaveText('1');

    await page.keyboard.press('Escape');
    await expect(page.locator('#confirm-dialog')).toBeVisible();
    await page.click('#confirm-cancel');
    await expect(page.locator('#confirm-dialog')).toBeHidden();
    await expect(page.locator('#screen-game')).toBeVisible();

    await page.click('#btn-exit');
    await expect(page.locator('#confirm-dialog')).toBeVisible();
    await page.click('#confirm-ok');
    await expect(page.locator('#confirm-dialog')).toBeHidden();
    await expect(page.locator('#screen-title')).toBeVisible();
    await expect(page.locator('#seed-input')).toHaveValue('');
  });

  test('ends a free run on zero integrity and records the best score', async ({ page }) => {
    const seed = parseSeedCode('ABC')!;
    const actions = planGameOver(createRun({ mode: 'free', seed }));
    expect(actions).not.toBeNull();

    await page.goto('/');
    await page.fill('#seed-input', 'ABC');
    await page.click('#btn-free');
    await expect(page.locator('#screen-game')).toBeVisible();
    await pressActions(page, actions!);

    await expect(page.locator('#screen-result')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('#result-card')).toHaveClass(/is-loss/);
    await expect(page.locator('#result-title')).toHaveText('信号中断');
    await expect(page.locator('#result-kicker')).toHaveText('FREE RUN · 0000ABC');
    await expect(page.locator('#result-integrity')).toHaveText('0/4');
    await expect(page.locator('#result-floors')).toHaveText('0');
    await expect(page.locator('#result-sub')).toContainText('新纪录');
    await expect(page.locator('#result-rating')).toBeHidden();
    await expect(page.locator('#btn-replay')).toHaveText('再来一局');
    await expect(page.locator('#btn-result-seed-link')).toBeVisible();
    await expect(page.locator('#btn-result-seed-link')).toHaveText('复制种子链接');

    const save = await readSave(page);
    expect(save?.progress.bestFree).toBeGreaterThan(0);
    expect(save?.progress.totalRuns).toBe(1);
    expect(save?.progress.dailyStreak).toBe(0);

    const firstBest = save!.progress.bestFree;

    // The lost run can be replayed too; it ends on the fatal action without advancing a floor.
    await page.click('#btn-watch-replay');
    await expect(page.locator('#replay-bar')).toBeVisible();
    await expect(page.locator('#game-mode')).toHaveText('回放 · 自由回路');
    await expect(page.locator('#replay-counter')).toHaveText(`第 1 / ${actions!.length + 1} 步`);
    await page.click('#replay-next');
    await expect(page.locator('#replay-counter')).toHaveText(`第 2 / ${actions!.length + 1} 步`);
    await page.click('#replay-exit');
    await expect(page.locator('#screen-result')).toBeVisible();
    await expect(page.locator('#replay-bar')).toBeHidden();

    await page.click('#btn-replay');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#game-mode')).toHaveText('自由回路');
    await expect(page.locator('#hud-score')).toHaveText('0');
    expect(firstBest).toBeGreaterThan(0);
  });

  test('keeps typed seeds across help and clears stale toasts on navigation', async ({ page }) => {
    await page.goto('/');
    await page.fill('#seed-input', 'abc123');
    await page.click('#help-btn');
    await expect(page.locator('#screen-help')).toBeVisible();
    await page.click('#help-back-btn');
    await expect(page.locator('#screen-title')).toBeVisible();
    await expect(page.locator('#seed-input')).toHaveValue('abc123');

    await page.keyboard.press('KeyH');
    await expect(page.locator('#screen-help')).toBeVisible();
    await page.keyboard.press('KeyH');
    await expect(page.locator('#screen-title')).toBeVisible();
    await expect(page.locator('#seed-input')).toHaveValue('abc123');

    await page.click('#sound-btn');
    await expect(page.locator('#toast')).toHaveClass(/show/);
    await page.click('#btn-daily');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#toast')).not.toHaveClass(/show/);
  });

  test('help screen keeps run state when opened from a game', async ({ page }) => {
    await page.goto('/');

    await page.click('#help-btn');
    await expect(page.locator('#screen-help')).toBeVisible();
    await expect(page.locator('#help-start-btn')).toBeVisible();
    await expect(page.locator('#help-btn')).toHaveText('关闭玩法');
    await expect(page.locator('.glyph-module')).toHaveCount(8);
    await expect(page.locator('[data-i18n="help.modules.overclock.title"]')).toHaveText('超频线圈');
    await expect(page.locator('[data-i18n="help.modules.overclock.desc"]')).toHaveText(
      '每充能一个电容格，本扇区翻转次数 +1。',
    );
    await expect(page.locator('[data-i18n="help.modules.salvage.title"]')).toHaveText('余能回收');
    await expect(page.locator('[data-i18n="help.modules.salvage.desc"]')).toHaveText(
      '清层时每点未使用的翻转 +30 分。',
    );
    await expect(page.locator('[data-i18n="help.modules.resonator.title"]')).toHaveText('共振器');
    await expect(page.locator('[data-i18n="help.modules.resonator.desc"]')).toHaveText(
      '每击破一个敌人，本扇区翻转次数 +1。',
    );
    await page.click('#help-back-btn');
    await expect(page.locator('#screen-title')).toBeVisible();

    await page.click('#btn-daily');
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('#hud-steps')).toHaveText('1');
    await page.click('#help-btn');
    await expect(page.locator('#screen-help')).toBeVisible();
    await expect(page.locator('#help-start-btn')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#hud-steps')).toHaveText('1');
    await expect(page.locator('#hud-flips')).toHaveText('3');
  });

  test('mutes and restores sound with persistence', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#sound-btn')).toHaveText('音效 开');
    await page.click('#sound-btn');
    await expect(page.locator('#sound-btn')).toHaveText('音效 关');
    await expect(page.locator('#sound-btn')).toHaveAttribute('aria-pressed', 'false');
    expect((await readSave(page))?.settings.sound).toBe(false);

    await page.reload();
    await expect(page.locator('#sound-btn')).toHaveText('音效 关');
    await page.click('#sound-btn');
    await expect(page.locator('#sound-btn')).toHaveText('音效 开');
    expect((await readSave(page))?.settings.sound).toBe(true);
  });

  test('applies and persists audio and display settings from the settings dialog', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#settings-dialog')).not.toBeVisible();
    await page.click('#settings-btn');
    await expect(page.locator('#settings-dialog')).toBeVisible();
    await expect(page.locator('#setting-sound')).toBeChecked();
    await expect(page.locator('#setting-ambient')).not.toBeChecked();
    await expect(page.locator('#setting-reduced-motion')).not.toBeChecked();
    await expect(page.locator('#setting-high-contrast')).not.toBeChecked();

    await page.locator('#setting-ambient-label').click();
    await page.locator('#setting-reduced-motion-label').click();
    await page.locator('#setting-high-contrast-label').click();
    await page.locator('#setting-sound-label').click();
    await expect(page.locator('#setting-ambient')).toBeChecked();
    await expect(page.locator('#setting-reduced-motion')).toBeChecked();
    await expect(page.locator('#setting-high-contrast')).toBeChecked();
    await expect(page.locator('#setting-sound')).not.toBeChecked();
    await expect(page.locator('body')).toHaveClass(/reduce-motion/);
    await expect(page.locator('body')).toHaveClass(/high-contrast/);
    await expect(page.locator('#sound-btn')).toHaveText('音效 关');
    expect((await readSave(page))?.settings).toEqual({
      sound: false,
      ambient: true,
      reducedMotion: true,
      highContrast: true,
      language: 'auto',
    });
    const filter = await page.locator('#board').evaluate((el) => getComputedStyle(el).filter);
    expect(filter).not.toBe('none');
    const previewFilter = await page
      .locator('#hero-board-canvas')
      .evaluate((el) => getComputedStyle(el).filter);
    expect(previewFilter).not.toBe('none');

    await page.click('#settings-close');
    await expect(page.locator('#settings-dialog')).not.toBeVisible();
    await expect(page.locator('#settings-btn')).toBeFocused();

    await page.reload();
    await expect(page.locator('body')).toHaveClass(/reduce-motion/);
    await expect(page.locator('body')).toHaveClass(/high-contrast/);
    await expect(page.locator('#sound-btn')).toHaveText('音效 关');
    await page.click('#settings-btn');
    await expect(page.locator('#setting-ambient')).toBeChecked();
    await expect(page.locator('#setting-reduced-motion')).toBeChecked();
    await expect(page.locator('#setting-high-contrast')).toBeChecked();
    await expect(page.locator('#setting-sound')).not.toBeChecked();

    await page.locator('#setting-ambient-label').click();
    await page.locator('#setting-reduced-motion-label').click();
    await page.locator('#setting-high-contrast-label').click();
    await page.locator('#setting-sound-label').click();
    await expect(page.locator('body')).not.toHaveClass(/reduce-motion/);
    await expect(page.locator('body')).not.toHaveClass(/high-contrast/);
    await expect(page.locator('#sound-btn')).toHaveText('音效 开');
    await page.keyboard.press('Escape');
    await expect(page.locator('#settings-dialog')).not.toBeVisible();
    await expect(page.locator('#settings-btn')).toBeFocused();
    expect((await readSave(page))?.settings).toEqual({
      sound: true,
      ambient: false,
      reducedMotion: false,
      highContrast: false,
      language: 'auto',
    });
  });
});

test.describe('PARITY//01 language', () => {
  test.use({ locale: 'en-US' });

  test('defaults to English for non-Chinese browsers and persists language toggles', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.daily-card h2')).toHaveText('Daily Run');
    await expect(page.locator('.free-card h2')).toHaveText('Free Run');
    await expect(page.locator('#lang-btn')).toHaveText('中文');
    await expect(page.locator('#sound-btn')).toHaveText('Sound On');
    await expect(page.locator('#help-btn')).toHaveText('How to play');
    await expect(page.locator('.achievements-title')).toHaveText('Achievements');
    await expect(page.locator('#achievements-meta')).toHaveText(`0 / ${ACHIEVEMENTS.length} unlocked`);
    await expect(page.locator('#hero-streak-unit')).toHaveText('days');
    await expect(page.locator('.trial-card[data-trial="gates"] b')).toHaveText('Twin Gates');
    await expect(page.locator('#seed-input')).toHaveAttribute('placeholder', 'Custom seed (optional)');
    await expect(page.locator('#daily-calendar-meta')).toHaveText('No runs yet');
    await expect(page.locator('.title-foot span').last()).toHaveText(
      'Arrows or WASD to move · Space to flip · touch swipe supported',
    );

    await page.click('#settings-btn');
    await expect(page.locator('#settings-title')).toHaveText('Settings');
    await expect(page.locator('#setting-ambient-label')).toHaveText('Ambient audio');
    await expect(page.locator('#setting-high-contrast-label')).toHaveText('High contrast');
    await expect(page.locator('#settings-close')).toHaveText('Done');
    await page.click('#settings-close');

    await page.click('#help-btn');
    await expect(page.locator('#help-title')).toHaveText('Learn the loop in three steps');
    await expect(page.locator('#help-start-btn')).toContainText("Start today's run");
    await expect(page.locator('#help-btn')).toHaveText('Close help');
    await page.click('#help-back-btn');
    await expect(page.locator('#screen-title')).toBeVisible();

    await page.click('#lang-btn');
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    await expect(page.locator('.daily-card h2')).toHaveText('每日回路');
    await expect(page.locator('#lang-btn')).toHaveText('EN');
    await expect(page.locator('#settings-btn')).toHaveText('设置');
    await expect(page.locator('#help-btn')).toHaveText('玩法');
    await expect(page.locator('.trial-card[data-trial="gates"] b')).toHaveText('双闸初试');
    await expect(page.locator('#achievements-meta')).toHaveText(`0 / ${ACHIEVEMENTS.length} 已解锁`);
    expect((await readSave(page))?.settings.language).toBe('zh');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    await expect(page.locator('.daily-card h2')).toHaveText('每日回路');

    await page.click('#lang-btn');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#lang-btn')).toHaveText('中文');
    expect((await readSave(page))?.settings.language).toBe('en');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.daily-card h2')).toHaveText('Daily Run');
  });

  test('uses singular English counts and mirrors the daily CTA inside help', async ({ page }) => {
    await page.clock.setFixedTime(FIXED_TIME);
    await page.addInitScript((day) => {
      window.localStorage.setItem(
        'parity01.save.v1',
        JSON.stringify({
          version: 1,
          settings: { sound: true },
          progress: {
            bestFree: 0,
            dailyStreak: 1,
            lastDailyDay: day,
            dailyBest: { [day]: 1200 },
            totalRuns: 1,
            totalWins: 1,
            trials: {
              gates: { bestSteps: 1, bestFlips: 0 },
              hazards: { bestSteps: 9, bestFlips: 1 },
            },
          },
        }),
      );
    }, FIXED_DAY_KEY);
    await page.goto('/');

    await expect(page.locator('#hero-streak')).toHaveText('1');
    await expect(page.locator('#hero-streak-unit')).toHaveText('day');
    await expect(page.locator('#daily-streak')).toHaveText('1');
    await expect(page.locator('#daily-streak-unit')).toHaveText('day');
    await expect(page.locator('#daily-calendar-meta')).toHaveText('1 day completed');
    await expect(page.locator('#btn-daily-label')).toHaveText("Replay today's run");
    await expect(page.locator('#btn-hero-daily-label')).toHaveText("Replay today's run");
    await expect(page.locator('.trial-card[data-trial="gates"] .trial-best')).toHaveText(
      'Best 1 step · 0 flips',
    );
    await expect(page.locator('.trial-card[data-trial="hazards"] .trial-best')).toHaveText(
      'Best 9 steps · 1 flip',
    );

    await page.click('#help-btn');
    await expect(page.locator('#help-start-btn')).toContainText("Replay today's run");
    await page.click('#lang-btn');
    await expect(page.locator('#help-start-label')).toHaveText('再次挑战今日回路');
    await page.click('#lang-btn');
    await expect(page.locator('#help-start-label')).toHaveText("Replay today's run");
    await page.click('#help-back-btn');
    await expect(page.locator('#screen-title')).toBeVisible();
    await expect(page.locator('#hero-streak-unit')).toHaveText('day');
  });

  test('shows English result, share copy and replay controls for a trial', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/');
    const run = createRun({ mode: 'trial', trialId: TRIALS[0]!.id });
    const actions = planFloorClear(run)!;

    await page.click('#hero-try');
    await expect(page.locator('#screen-game')).toBeVisible();
    await pressActions(page, actions);
    await expect(page.locator('#clear-overlay')).toBeVisible();
    await expect(page.locator('#clear-title')).toHaveText('Trial cleared');
    await expect(page.locator('#btn-next-label')).toHaveText('View results');
    await page.click('#btn-next-floor');

    await expect(page.locator('#screen-result')).toBeVisible();
    await expect(page.locator('#result-kicker')).toHaveText('TRIAL 01 · Twin Gates');
    await expect(page.locator('#result-title')).toHaveText('Trial cleared');
    await expect(page.locator('#result-sub')).toHaveText(
      'Trial 01 cleared · 9 steps · 1 flip · best 9 steps · 1 flip',
    );
    await expect(page.locator('#trial-steps')).toHaveText('9');
    await expect(page.locator('#trial-best-steps')).toHaveText('9');
    await expect(page.locator('#trial-best-steps-new')).toHaveText('New best');
    await expect(page.locator('.trial-stat span').first()).toHaveText('Steps');
    await expect(page.locator('.result-score span')).toHaveText('Final score');
    await expect(page.locator('.result-stats dt').first()).toHaveText('Sectors cleared');
    await expect(page.locator('.achievements-kicker')).toHaveText('NEW ACHIEVEMENTS');
    await expect(page.locator('.achievement-chip b').first()).toHaveText('Spotless');
    await expect(page.locator('#btn-replay')).toHaveText('Try again');
    await expect(page.locator('#btn-watch-replay')).toHaveText('Replay run');
    await expect(page.locator('#btn-copy')).toHaveText('Copy result');
    await expect(page.locator('#btn-back')).toHaveText('Back to title');

    await page.click('#btn-copy');
    await expect(page.locator('#btn-copy')).toHaveText('Copied');
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toContain('PARITY//01 · Trial 01 · Twin Gates');
    expect(clip).toContain('Trial cleared · 9 steps · 1 flip');
    await expect(page.locator('#btn-copy')).toHaveText('Copy result', { timeout: 3500 });

    await page.click('#btn-watch-replay');
    await expect(page.locator('#replay-bar')).toBeVisible();
    await expect(page.locator('#replay-counter')).toHaveText('Step 1 / 11');
    await expect(page.locator('#replay-label')).toHaveText('Start · Trial');
    await expect(page.locator('#replay-prev')).toHaveText('← Prev');
    await expect(page.locator('#replay-next')).toHaveText('Next →');
    await expect(page.locator('#replay-exit')).toHaveText('Exit replay');
    await expect(page.locator('#replay-toggle')).toHaveText('Play');
    await expect(page.locator('#replay-speed')).toHaveText('Speed 1×');
    await page.click('#replay-next');
    await expect(page.locator('#replay-counter')).toHaveText('Step 2 / 11');
    await expect(page.locator('#replay-label')).toHaveText('Move down · Sector 01');
    await page.click('#replay-exit');
    await expect(page.locator('#screen-result')).toBeVisible();
    await expect(page.locator('#result-title')).toHaveText('Trial cleared');
  });

  test('keeps overlays and typed seeds in sync when switching language mid-flow', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    await page.fill('#seed-input', 'abc123');
    await page.click('#lang-btn');
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    await expect(page.locator('#seed-input')).toHaveValue('abc123');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /零一回路/);
    await page.click('#lang-btn');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#seed-input')).toHaveValue('abc123');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Zero-One Circuit/);

    // Toggling language inside help refreshes the HUD of the run underneath once help closes.
    await page.click('#btn-daily');
    await expect(page.locator('#game-mode')).toHaveText('Daily Run');
    await page.click('#help-btn');
    await expect(page.locator('#screen-help')).toBeVisible();
    await page.click('#lang-btn');
    await expect(page.locator('#help-title')).toHaveText('三步读懂回路');
    await expect(page.locator('#help-btn')).toHaveText('关闭玩法');
    await page.keyboard.press('Escape');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#game-mode')).toHaveText('每日回路');
    await expect(page.locator('#game-sector')).toHaveText('扇区 01 / 06');
    await expect(page.locator('#game-theme')).toHaveText('深空 · SPACE');
    await expect(page.locator('#hud-modules')).toHaveText('未装配');
    await expect(page.locator('#next-flips')).toHaveText('本扇区剩余翻转：3 次');
    await expect(page.locator('#board')).toHaveAttribute('aria-label', /第 1 扇区棋盘/);

    // Toggling language inside the replay bar refreshes its controls, and leaving replay re-renders the result.
    await page.goto('/');
    const run = createRun({ mode: 'trial', trialId: TRIALS[0]!.id });
    const actions = planFloorClear(run)!;
    await page.click('#hero-try');
    await pressActions(page, actions);
    await expect(page.locator('#clear-overlay')).toBeVisible();
    await page.click('#btn-next-floor');
    await expect(page.locator('#screen-result')).toBeVisible();
    await expect(page.locator('#result-title')).toHaveText('试炼通过');
    await page.click('#btn-watch-replay');
    await expect(page.locator('#replay-label')).toHaveText('起点 · 试炼');
    await page.click('#lang-btn');
    await expect(page.locator('#replay-prev')).toHaveText('← Prev');
    await expect(page.locator('#replay-label')).toHaveText('Start · Trial');
    await page.click('#replay-exit');
    await expect(page.locator('#screen-result')).toBeVisible();
    await expect(page.locator('#result-kicker')).toHaveText('TRIAL 01 · Twin Gates');
    await expect(page.locator('#result-title')).toHaveText('Trial cleared');
    await expect(page.locator('#btn-replay')).toHaveText('Try again');
    await expect(page.locator('#btn-watch-replay')).toHaveText('Replay run');
    await expect(page.locator('#btn-copy')).toHaveText('Copy result');
    await expect(page.locator('#btn-back')).toHaveText('Back to title');
  });
});
