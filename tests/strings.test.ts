import { describe, expect, it } from 'vitest';
import {
  htmlLang,
  isLanguagePreference,
  localized,
  nextLanguage,
  resolveLanguage,
  t,
} from '../src/content/strings';

describe('i18n strings', () => {
  it('resolves auto preferences from the browser language and honours explicit choices', () => {
    expect(resolveLanguage('auto', ['zh-CN', 'en'])).toBe('zh');
    expect(resolveLanguage('auto', ['zh-TW'])).toBe('zh');
    expect(resolveLanguage('auto', ['en-US'])).toBe('en');
    expect(resolveLanguage('auto', ['fr-FR'])).toBe('en');
    expect(resolveLanguage('auto', [])).toBe('zh');
    expect(resolveLanguage('zh', ['en-US'])).toBe('zh');
    expect(resolveLanguage('en', ['zh-CN'])).toBe('en');
    expect(htmlLang('zh')).toBe('zh-CN');
    expect(htmlLang('en')).toBe('en');
    expect(nextLanguage('zh')).toBe('en');
    expect(nextLanguage('en')).toBe('zh');
    expect(localized('zh', '中文', 'English')).toBe('中文');
    expect(localized('en', '中文', 'English')).toBe('English');
  });

  it('validates language preferences and fills placeholders', () => {
    expect(isLanguagePreference('auto')).toBe(true);
    expect(isLanguagePreference('zh')).toBe(true);
    expect(isLanguagePreference('en')).toBe(true);
    expect(isLanguagePreference('fr')).toBe(false);
    expect(isLanguagePreference(null)).toBe(false);

    expect(t('zh', 'title.resume.trial', { index: '01', name: '双闸初试' })).toBe('试炼 01 · 双闸初试');
    expect(t('en', 'title.resume.trial', { index: '01', name: 'Twin Gates' })).toBe('Trial 01 · Twin Gates');
    expect(t('en', 'title.calendar.days', { count: 3 })).toBe('3 days completed');
    expect(t('zh', 'title.calendar.days', { count: 3 })).toBe('完成 3 天');
    expect(t('en', 'title.calendar.label', { date: 'Dec 19', today: '', status: 'Pending' })).toBe(
      'Dec 19 · Pending',
    );
    expect(t('zh', 'title.daily.name')).toBe('每日回路');
    expect(
      t('en', 'game.boardState', {
        board: 'Sector 1 board',
        parity: 0,
        next: 1,
        flips: 3,
        integrity: 4,
        max: 4,
        shards: '0/2',
      }),
    ).toBe(
      'Sector 1 board. Current parity 0, next landing parity 1, flips left 3, integrity 4/4, shards 0/2.',
    );
    expect(t('zh', 'game.clear.trialNote', { steps: 9, flips: 1 })).toBe(
      '步数 9 · 原地翻转 1 将记录为本地最佳',
    );
    expect(
      t('en', 'game.module.optionAria', {
        index: 2,
        name: 'Pulse Capacitor',
        description: '+1 flip per sector',
      }),
    ).toBe('Module 2: Pulse Capacitor, +1 flip per sector');
    expect(t('en', 'game.next.flipsLeft', { flips: 2 })).toBe('Flips left this sector: 2');
    expect(t('zh', 'replay.counter', { index: 2, total: 10 })).toBe('第 2 / 10 步');
    expect(t('en', 'replay.counter', { index: 2, total: 10 })).toBe('Step 2 / 10');
    expect(t('en', 'result.sub.dailyWin', { streak: 3, best: '1,640' })).toBe(
      "Daily Run complete · streak 3 days · today's best 1,640",
    );
    expect(t('zh', 'rating.detail', { integrity: 2, collection: 1, pace: 0, par: 154 })).toBe(
      '完整度 +2/2 · 数据核 +1/1 · 步数 +0/1（≤154 步）',
    );
    expect(t('en', 'fx.split')).toBe('Split');
    expect(t('zh', 'fx.mirror')).toBe('反相');
    expect(t('en', 'fx.mirror')).toBe('Mirror');
    expect(t('zh', 'fx.exit')).toBe('出口');
    expect(t('en', 'fx.exit')).toBe('EXIT');
    expect(t('zh', 'fx.lock')).toBe('锁定');
    expect(t('en', 'fx.lock')).toBe('LOCK');
    expect(t('zh', 'doc.description')).toContain('零一回路');
    expect(t('en', 'doc.description')).toContain('Zero-One Circuit');
    expect(t('zh', 'help.controls.touchHtml')).toContain('环境音');
    expect(t('en', 'help.controls.touchHtml')).toContain('ambient audio');
    expect(t('zh', 'help.modes.title')).toBe('回路模式');
    expect(t('en', 'help.modes.title')).toBe('Run modes');
  });
});
