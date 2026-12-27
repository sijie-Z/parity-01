import { expect, test } from '@playwright/test';
import { buildFloorFromMap } from '../src/core/floor-map';
import { createRun } from '../src/core/rules';
import { FIXED_TIME } from './helpers';

test.describe('PARITY//01 mobile flows', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(FIXED_TIME);
  });

  test('shows a responsive title screen without horizontal overflow', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#btn-daily')).toBeVisible();
    await expect(page.locator('#seed-form')).toBeVisible();
    await page.locator('#daily-calendar summary').tap();
    await expect(page.locator('#daily-calendar-grid .calendar-cell')).toHaveCount(14);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('moves with the D-pad, taps to flip, and uses the wait button', async ({ page }) => {
    await page.goto('/');
    await page.tap('#btn-daily');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#touch-controls')).toBeVisible();
    await expect(page.locator('#next-card')).toBeVisible();
    await expect(page.locator('#hud-steps')).toHaveText('0');
    await expect(page.locator('#hud-flips')).toHaveText('3');

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    await page.locator('.dpad-up').tap();
    await expect(page.locator('#hud-steps')).toHaveText('1');
    await expect(page.locator('#next-target')).toHaveText('0');

    // Tapping the board flips in place.
    await page.locator('#board').tap({ position: { x: 150, y: 150 } });
    await expect(page.locator('#hud-steps')).toHaveText('2');
    await expect(page.locator('#hud-flips')).toHaveText('2');
    await expect(page.locator('#next-target')).toHaveText('1');

    // The dedicated WAIT button also spends a flip.
    await page.locator('[data-action="wait"]').tap();
    await expect(page.locator('#hud-steps')).toHaveText('3');
    await expect(page.locator('#hud-flips')).toHaveText('1');

    // Swipe right on the board issues a move, not a flip.
    await page.evaluate(() => {
      const board = document.getElementById('board');
      if (!board) throw new Error('board missing');
      const rect = board.getBoundingClientRect();
      const make = (type: string, x: number, y: number): PointerEvent =>
        new PointerEvent(type, {
          pointerId: 9,
          pointerType: 'touch',
          isPrimary: true,
          clientX: x,
          clientY: y,
          bubbles: true,
          cancelable: true,
          button: 0,
        });
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      board.dispatchEvent(make('pointerdown', centerX - 60, centerY));
      board.dispatchEvent(make('pointerup', centerX + 40, centerY + 4));
    });
    await expect(page.locator('#hud-steps')).toHaveText('4');
    await expect(page.locator('#hud-flips')).toHaveText('1');

    // Use the last flip; the wait button becomes disabled.
    await page.locator('[data-action="wait"]').tap();
    await expect(page.locator('#hud-flips')).toHaveText('0');
    await expect(page.locator('[data-action="wait"]')).toBeDisabled();
    await expect(page.locator('#next-flips')).toContainText('已用完');

    // The next-card sits above the board and the layout still fits horizontally.
    const order = await page.evaluate(() => {
      const next = document.getElementById('next-card')?.getBoundingClientRect();
      const board = document.getElementById('board-wrap')?.getBoundingClientRect();
      return next && board ? next.top < board.top : false;
    });
    expect(order).toBe(true);
  });

  test('wraps long English board hints instead of truncating at 390px', async ({ page }) => {
    const floor = buildFloorFromMap(
      ['#######', '#ES..a#', '#.###.#', '#.#...#', '#.#.#.#', '#...#.#', '#######'],
      { label: 'mobile hint', index: 1 },
    );
    const state = {
      ...createRun({ mode: 'free', seed: 123 }),
      floor,
      floorNumber: 1,
      shardsAvailable: floor.shardsTotal,
      motesAvailable: floor.motesTotal,
    };
    await page.addInitScript((snapshot) => {
      window.localStorage.setItem('parity01.run.v1', JSON.stringify(snapshot));
    }, state);
    await page.goto('/');
    await page.click('#lang-btn');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.locator('#btn-resume').tap();
    await expect(page.locator('#screen-game')).toBeVisible();
    await page.locator('.dpad-left').tap();

    const hint = page.locator('#board-hint');
    await expect(hint).toHaveText('Exit is locked — collect every shard in this sector first');
    await expect(hint).toHaveClass(/show/);
    const metrics = await hint.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const wrap = el.closest('.board-wrap')?.getBoundingClientRect();
      const style = getComputedStyle(el);
      return {
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        height: rect.height,
        lineHeight: Number.parseFloat(style.lineHeight),
        whiteSpace: style.whiteSpace,
        left: rect.left,
        right: rect.right,
        wrapLeft: wrap?.left ?? 0,
        wrapRight: wrap?.right ?? 0,
      };
    });
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
    expect(metrics.height).toBeGreaterThan(metrics.lineHeight * 1.5);
    expect(metrics.left).toBeGreaterThanOrEqual(metrics.wrapLeft - 1);
    expect(metrics.right).toBeLessThanOrEqual(metrics.wrapRight + 1);
    expect(metrics.whiteSpace).not.toBe('nowrap');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('shows the mobile result layout after exiting through the dialog', async ({ page }) => {
    await page.goto('/');
    await page.tap('#btn-daily');
    await expect(page.locator('#screen-game')).toBeVisible();
    await page.tap('#btn-exit');
    await expect(page.locator('#confirm-dialog')).toBeVisible();
    await page.tap('#confirm-ok');
    await expect(page.locator('#screen-title')).toBeVisible();
    await expect(page.locator('#help-btn')).toHaveText('玩法');
  });
});
