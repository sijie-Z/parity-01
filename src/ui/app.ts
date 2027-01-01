import { AmbientMusic } from '../audio/ambient-music';
import { Sfx } from '../audio/sfx';
import {
  htmlLang,
  localized,
  nextLanguage,
  plural,
  resolveLanguage,
  t,
  type Language,
  type StringKey,
} from '../content/strings';
import { ACHIEVEMENTS, achievementById, achievementProgress, type AchievementId } from '../core/achievements';
import { announceTurn, describeFloorEntry } from '../core/announce';
import { BALANCE } from '../core/balance';
import { activeStreak, dailyCalendar, formatDayLabel, formatMonthDay, localDayKey } from '../core/daily';
import { hintForState } from '../core/hint';
import { floorClearBonusFor, formatModuleList, MODULES, rollModuleChoices } from '../core/modules';
import { applyRunResult, type Progress, type SaveData, type Settings } from '../core/progress';
import { dailyRating, floorRatings, formatGradeDetail } from '../core/rating';
import {
  formatReplayFrame,
  nextReplaySpeed,
  replayRun,
  replayStepMs,
  type ReplayFrame,
  type ReplaySpeed,
} from '../core/replay';
import { isResumable } from '../core/resume';
import { parseSeedCode, randomSeed, seedToCode } from '../core/rng';
import { advanceFloor, applyAction, createRun, flip } from '../core/rules';
import { solveFloor } from '../core/solver';
import { isTrialId, runTheme, TRIALS, trialById, trialFlipsUsed, type TrialId } from '../core/trials';
import { tutorialForFloor } from '../core/tutorial';
import type { Action, GameEvent, ModuleId, RunState } from '../core/types';
import { Renderer } from '../render/renderer';
import { clearRun, loadRun, loadSave, persistRun, persistSave } from '../save/storage';
import { byId, formatScore, pad2 } from './dom';
import { applyI18n } from './i18n';
import { installInput } from './input';
import { buildSeedLink, buildShareText, clearedFloors, copyText, sharedSeedFromSearch } from './share';

type Screen = 'title' | 'game' | 'result' | 'help';
type HelpOrigin = 'title' | 'game' | 'result';
type ToggleSetting = Exclude<keyof Settings, 'language'>;

const HINT_KEYS: Record<Action, StringKey> = {
  up: 'hint.suggest.up',
  down: 'hint.suggest.down',
  left: 'hint.suggest.left',
  right: 'hint.suggest.right',
  wait: 'hint.suggest.wait',
};

interface ReplaySession {
  frames: ReplayFrame[];
  index: number;
  playing: boolean;
  speed: ReplaySpeed;
  timer: number;
}

/** Owns screen routing, run lifecycle, persistence, and UI glue. Rules stay in core/. */
export class App {
  private save: SaveData;
  private language: Language = 'zh';
  private state: RunState | null = null;
  private screen: Screen = 'title';
  private helpOrigin: HelpOrigin = 'title';
  private resultRecorded = false;
  private resultNewBest = false;
  private newAchievements: AchievementId[] = [];
  private trialBestFlags: { steps: boolean; flips: boolean } | null = null;
  private replay: ReplaySession | null = null;

  private readonly sfx = new Sfx();
  private readonly music = new AmbientMusic();
  private readonly renderer: Renderer;
  private readonly previewRenderer: Renderer;

  private readonly screens: Record<Screen, HTMLElement> = {
    title: byId('screen-title'),
    game: byId('screen-game'),
    result: byId('screen-result'),
    help: byId('screen-help'),
  };

  private readonly brandBtn = byId<HTMLButtonElement>('brand-btn');
  private readonly langBtn = byId<HTMLButtonElement>('lang-btn');
  private readonly soundBtn = byId<HTMLButtonElement>('sound-btn');
  private readonly settingsBtn = byId<HTMLButtonElement>('settings-btn');
  private readonly helpBtn = byId<HTMLButtonElement>('help-btn');
  private readonly settingsDialog = byId<HTMLDialogElement>('settings-dialog');
  private settingsReturnFocus: HTMLElement | null = null;
  private readonly settingInputs: Record<ToggleSetting, HTMLInputElement> = {
    sound: byId<HTMLInputElement>('setting-sound'),
    ambient: byId<HTMLInputElement>('setting-ambient'),
    reducedMotion: byId<HTMLInputElement>('setting-reduced-motion'),
    highContrast: byId<HTMLInputElement>('setting-high-contrast'),
  };
  private readonly resumeCard = byId('resume-card');
  private readonly resumeSummary = byId('resume-summary');
  private readonly dailyCalendarMeta = byId('daily-calendar-meta');
  private readonly dailyCalendarGrid = byId('daily-calendar-grid');
  private readonly achievementsMeta = byId('achievements-meta');
  private readonly achievementsList = byId('achievements-list');
  private readonly trialsList = byId('trials-list');

  private readonly gameMode = byId('game-mode');
  private readonly gameSector = byId('game-sector');
  private readonly gameTheme = byId('game-theme');
  private readonly hudScore = byId('hud-score');
  private readonly hudIntegrity = byId('hud-integrity');
  private readonly hudFlips = byId('hud-flips');
  private readonly hudShards = byId('hud-shards');
  private readonly hudMotes = byId('hud-motes');
  private readonly hudCaps = byId('hud-caps');
  private readonly hudKills = byId('hud-kills');
  private readonly hudSteps = byId('hud-steps');
  private readonly hudModules = byId('hud-modules');

  private readonly nextCard = byId('next-card');
  private readonly nextCurrent = byId('next-current');
  private readonly nextTarget = byId('next-target');
  private readonly nextFlips = byId('next-flips');

  private readonly exitBtn = byId<HTMLButtonElement>('btn-exit');
  private readonly replayBar = byId('replay-bar');
  private readonly replayCounter = byId('replay-counter');
  private readonly replayLabel = byId('replay-label');
  private readonly replayScrub = byId<HTMLInputElement>('replay-scrub');
  private readonly replayPrev = byId<HTMLButtonElement>('replay-prev');
  private readonly replayNext = byId<HTMLButtonElement>('replay-next');
  private readonly replayToggle = byId<HTMLButtonElement>('replay-toggle');
  private readonly replaySpeed = byId<HTMLButtonElement>('replay-speed');
  private readonly replayExit = byId<HTMLButtonElement>('replay-exit');

  private readonly clearOverlay = byId('clear-overlay');
  private readonly clearPanel = byId('clear-panel');
  private readonly clearKicker = byId('clear-kicker');
  private readonly clearTitle = byId('clear-title');
  private readonly clearBonus = byId('clear-bonus');
  private readonly clearNote = byId('clear-note');
  private readonly clearKeyhint = byId('clear-keyhint');
  private readonly modulePanel = byId('module-panel');
  private readonly moduleOptions = byId('module-options');
  private readonly btnNextFloor = byId<HTMLButtonElement>('btn-next-floor');
  private readonly btnNextLabel = byId('btn-next-label');
  private readonly hintBtn = byId<HTMLButtonElement>('btn-hint');

  private readonly floorBanner = byId('floor-banner');
  private readonly boardHint = byId('board-hint');
  private readonly hintNote = byId('hint-note');
  private readonly hurtVignette = byId('hurt-vignette');
  private readonly touchControls = byId('touch-controls');
  private readonly waitButton = this.touchControls.querySelector<HTMLButtonElement>('[data-action="wait"]');
  private readonly toast = byId('toast');
  private readonly announcer = byId('sr-announcer');
  private readonly confirmDialog = byId<HTMLDialogElement>('confirm-dialog');
  private readonly board = byId('board');

  private pendingResultTimer = 0;
  private bannerTimer = 0;
  private hintTimer = 0;
  private announceTimer = 0;
  private hintBanner: { key: StringKey; tone: 'warn' | 'info'; sticky: boolean } | null = null;
  private toastTimer = 0;
  private copyTimer = 0;
  private previewTimer = 0;
  private previewState: RunState | null = null;
  private previewPath: Action[] = [];
  private previewIndex = 0;
  private previewActive = false;
  private choosingModule = false;
  private sharedSeed: string | null = null;

  constructor() {
    this.save = loadSave();
    this.language = resolveLanguage(
      this.save.settings.language,
      typeof navigator !== 'undefined' ? (navigator.languages ?? [navigator.language]) : [],
    );
    this.renderer = new Renderer(byId<HTMLCanvasElement>('board'));
    this.previewRenderer = new Renderer(byId<HTMLCanvasElement>('hero-board-canvas'));
    this.applySettings();
    this.bindEvents();
    this.applyLanguage();
    this.renderTitle();
    this.showScreen('title');
    this.startPreview();
    this.applySharedSeed();
  }

  // ---------------------------------------------------------------- events

  private bindEvents(): void {
    this.brandBtn.addEventListener('click', () => this.handleBrand());
    this.langBtn.addEventListener('click', () => this.toggleLanguage());
    this.soundBtn.addEventListener('click', () => this.toggleSound());
    this.settingsBtn.addEventListener('click', () => this.openSettings());
    this.helpBtn.addEventListener('click', () => this.handleHelpButton());
    this.hintBtn.addEventListener('click', () => this.handleHintRequest());
    this.settingsDialog.addEventListener('close', () => {
      const target = this.settingsReturnFocus;
      this.settingsReturnFocus = null;
      if (target && target.isConnected) target.focus({ preventScroll: true });
      else this.settingsBtn.focus({ preventScroll: true });
    });
    for (const key of Object.keys(this.settingInputs) as ToggleSetting[]) {
      this.settingInputs[key].addEventListener('change', () => {
        this.updateSetting(key, this.settingInputs[key].checked);
      });
    }

    const startDaily = (): void => {
      this.unlockAudio();
      this.sfx.play('click');
      this.startRun('daily');
    };
    byId<HTMLButtonElement>('btn-daily').addEventListener('click', startDaily);
    byId<HTMLButtonElement>('btn-hero-daily').addEventListener('click', startDaily);

    byId<HTMLButtonElement>('btn-resume').addEventListener('click', () => {
      this.unlockAudio();
      this.sfx.play('click');
      this.resumeRun();
    });

    byId<HTMLButtonElement>('hero-try').addEventListener('click', () => {
      this.unlockAudio();
      this.sfx.play('click');
      this.startTrial('gates');
    });

    byId<HTMLFormElement>('seed-form').addEventListener('submit', (event) => {
      event.preventDefault();
      this.handleFreeSubmit();
    });

    byId<HTMLButtonElement>('btn-seed-link').addEventListener('click', () => {
      void this.handleSeedLink();
    });

    this.trialsList.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target?.closest<HTMLButtonElement>('[data-trial]');
      const id = button?.dataset.trial;
      if (!id || !isTrialId(id)) return;
      this.unlockAudio();
      this.sfx.play('click');
      this.startTrial(id);
    });

    this.exitBtn.addEventListener('click', () => this.openConfirmExit());
    this.btnNextFloor.addEventListener('click', () => this.handleNext());
    this.moduleOptions.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target?.closest<HTMLButtonElement>('[data-module]');
      const id = button?.dataset.module as ModuleId | undefined;
      if (id) this.chooseModule(id);
    });
    this.moduleOptions.addEventListener('keydown', (event) => this.handleModuleKeys(event));
    document.addEventListener('keydown', (event) => this.handleOverlayTab(event));

    byId<HTMLButtonElement>('btn-replay').addEventListener('click', () => this.handleReplay());
    byId<HTMLButtonElement>('btn-watch-replay').addEventListener('click', () => this.startReplay());
    this.replayPrev.addEventListener('click', () => this.stepReplay(-1));
    this.replayNext.addEventListener('click', () => this.stepReplay(1));
    this.replayToggle.addEventListener('click', () => this.toggleReplayPlayback());
    this.replaySpeed.addEventListener('click', () => this.cycleReplaySpeed());
    this.replayExit.addEventListener('click', () => this.exitReplay());
    this.replayScrub.addEventListener('input', () => this.scrubReplay(Number(this.replayScrub.value)));
    byId<HTMLButtonElement>('btn-copy').addEventListener('click', () => {
      void this.handleCopy();
    });
    byId<HTMLButtonElement>('btn-result-seed-link').addEventListener('click', () => {
      void this.handleResultSeedLink();
    });
    byId<HTMLButtonElement>('btn-back').addEventListener('click', () => this.showTitle());

    byId<HTMLButtonElement>('help-back-btn').addEventListener('click', () => this.closeHelp());
    byId<HTMLButtonElement>('help-start-btn').addEventListener('click', () => {
      this.unlockAudio();
      this.startRun('daily');
    });

    this.confirmDialog.addEventListener('close', () => {
      if (this.confirmDialog.returnValue === 'confirm') {
        clearRun();
        this.showTitle();
      }
    });

    this.hurtVignette.addEventListener('animationend', () => {
      this.hurtVignette.classList.remove('active');
    });

    const syncScrollState = (): void => {
      document.body.classList.toggle('is-scrolled', window.scrollY > 8);
    };
    window.addEventListener('scroll', syncScrollState, { passive: true });
    syncScrollState();

    installInput({
      canvas: this.board,
      touchRoot: this.touchControls,
      handlers: {
        onAction: (action) => this.handleAction(action),
        onSpace: () => this.handleSpace(),
        onEnter: () => this.handleEnter(),
        onEscape: () => this.handleEscape(),
        onHelp: () => this.handleHelpShortcut(),
        onReplay: () => this.handleReplayShortcut(),
        onJump: (edge) => this.handleReplayJump(edge),
        onTap: () => this.handleTap(),
        onActivity: () => {
          this.unlockAudio();
        },
        isGameplayActive: () =>
          this.screen === 'game' && (this.replay !== null || this.state?.phase === 'playing'),
      },
    });
  }

  private handleBrand(): void {
    if (this.screen === 'help') {
      this.closeHelp();
      return;
    }
    if (this.replay) {
      this.exitReplay();
      return;
    }
    if (this.screen === 'game' && this.state) {
      this.openConfirmExit();
    } else if (this.screen === 'result') {
      this.showTitle();
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  private handleHelpButton(): void {
    if (this.screen === 'help') {
      this.closeHelp();
    } else {
      this.openHelp(this.screen);
    }
  }

  private openHelp(origin: HelpOrigin): void {
    this.pauseReplay();
    this.helpOrigin = origin;
    byId('help-start-btn').hidden = origin !== 'title';
    this.showScreen('help');
    this.blurActive();
  }

  private closeHelp(): void {
    const origin = this.helpOrigin;
    this.blurActive();
    if (origin === 'game' && this.state) {
      this.showScreen('game');
      this.refreshGameView();
    } else if (origin === 'result' && this.state) {
      this.showResult();
    } else {
      this.showTitle({ preserveSeed: true });
    }
  }

  private unlockAudio(): void {
    this.sfx.unlock();
    this.music.unlock();
  }

  private toggleLanguage(): void {
    const next = nextLanguage(this.language);
    this.language = next;
    if (this.save.settings.language !== next) {
      this.save = { ...this.save, settings: { ...this.save.settings, language: next } };
      persistSave(this.save);
    }
    this.applyLanguage();
    if (this.screen === 'title') this.renderTitle();
    else if (this.screen === 'game' && this.state) this.refreshGameView();
    else if (this.screen === 'result' && this.state) this.showResult();
  }

  /** Re-renders language-dependent game text after a language change or returning from help. */
  private refreshGameView(): void {
    const state = this.state;
    if (!state) return;
    this.renderHint();
    if (this.replay) {
      this.updateGameUi(this.replay.frames[this.replay.index]!.state);
      this.updateReplayControls();
      return;
    }
    this.updateGameUi(state);
    if (this.floorBanner.classList.contains('show')) {
      this.floorBanner.textContent = this.floorBannerText(state);
    }
    if (state.phase === 'floorClear') {
      this.updateClearOverlayText(
        state,
        floorClearBonusFor(state.modules, state.floorNumber, state.floor.player.flips),
      );
      if (this.choosingModule) this.openModulePicker();
    }
  }

  private applyLanguage(): void {
    const lang = this.language;
    document.documentElement.lang = htmlLang(lang);
    document.title = t(lang, 'doc.title');
    applyI18n(document, lang);
    this.langBtn.textContent = t(lang, lang === 'zh' ? 'topbar.langToEn' : 'topbar.langToZh');
    this.langBtn.setAttribute(
      'aria-label',
      t(lang, lang === 'zh' ? 'topbar.langAriaToEn' : 'topbar.langAriaToZh'),
    );
    this.helpBtn.textContent = t(lang, this.screen === 'help' ? 'topbar.closeHelp' : 'topbar.help');
    this.renderer.setLanguage(lang);
    this.previewRenderer.setLanguage(lang);
    this.updateSoundButton();
    this.renderHelpCta();
  }

  /** Keeps the help screen's daily CTA in step with whether today's run is already complete. */
  private renderHelpCta(): void {
    const doneToday = this.save.progress.lastDailyDay === localDayKey();
    byId('help-start-label').textContent = t(
      this.language,
      doneToday ? 'title.daily.again' : 'title.daily.start',
    );
  }

  private toggleSound(): void {
    const next = !this.save.settings.sound;
    this.updateSetting('sound', next);
    this.showToast(t(this.language, next ? 'toast.soundOn' : 'toast.soundOff'));
  }

  private applySettings(): void {
    const { sound, ambient, reducedMotion, highContrast } = this.save.settings;
    this.sfx.setEnabled(sound);
    this.music.setEnabled(ambient);
    document.body.classList.toggle('reduce-motion', reducedMotion);
    document.body.classList.toggle('high-contrast', highContrast);
    this.renderer.setForcedReducedMotion(reducedMotion);
    this.previewRenderer.setForcedReducedMotion(reducedMotion);
    this.updateSoundButton();
  }

  private openSettings(): void {
    this.pauseReplay();
    for (const key of Object.keys(this.settingInputs) as ToggleSetting[]) {
      this.settingInputs[key].checked = this.save.settings[key];
    }
    const active = document.activeElement;
    this.settingsReturnFocus =
      active instanceof HTMLElement && active !== document.body ? active : this.settingsBtn;
    this.settingsDialog.showModal();
  }

  private updateSetting(key: ToggleSetting, value: boolean): void {
    if (this.save.settings[key] === value) return;
    this.save = { ...this.save, settings: { ...this.save.settings, [key]: value } };
    persistSave(this.save);
    this.applySettings();
    if (key === 'sound' && value) {
      this.unlockAudio();
      this.sfx.play('click');
    }
    if (key === 'ambient' && value) {
      this.unlockAudio();
    }
    if (key === 'reducedMotion' && this.screen === 'title') {
      this.startPreview();
    }
  }

  private updateSoundButton(): void {
    const on = this.save.settings.sound;
    this.soundBtn.textContent = t(this.language, on ? 'topbar.soundOn' : 'topbar.soundOff');
    this.soundBtn.setAttribute('aria-pressed', String(on));
    this.soundBtn.classList.toggle('is-off', !on);
  }

  private showScreen(screen: Screen): void {
    this.screen = screen;
    if (screen !== 'title') this.stopPreview();
    document.body.dataset.screen = screen;
    for (const name of Object.keys(this.screens) as Screen[]) {
      this.screens[name].hidden = name !== screen;
    }
    this.helpBtn.textContent = t(this.language, screen === 'help' ? 'topbar.closeHelp' : 'topbar.help');
    window.scrollTo(0, 0);
  }

  private blurActive(): void {
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
  }

  // ---------------------------------------------------------------- preview

  private startPreview(): void {
    this.stopPreview();
    this.previewActive = true;
    const initial = createRun({ mode: 'trial', trialId: 'gates' });
    this.previewState = initial;
    this.previewPath = solveFloor(initial.floor, BALANCE.generator.maxSolveHpLoss).path;
    this.previewIndex = 0;
    this.previewRenderer.setForcedReducedMotion(this.save.settings.reducedMotion);
    this.previewRenderer.attach(initial);
    if (this.save.settings.reducedMotion) return;
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    this.previewTimer = window.setTimeout(() => this.stepPreview(), 900);
  }

  private stepPreview(): void {
    const state = this.previewState;
    if (!this.previewActive || !state) return;
    if (state.phase !== 'playing' || this.previewIndex >= this.previewPath.length) {
      this.restartPreview();
      return;
    }
    const action = this.previewPath[this.previewIndex]!;
    this.previewIndex += 1;
    const { state: next, events } = applyAction(state, action);
    this.previewState = next;
    this.previewRenderer.update(next);
    this.previewRenderer.handleEvents(events, next);
    const delay = next.phase === 'floorClear' ? 1900 : action === 'wait' ? 760 : 620;
    this.previewTimer = window.setTimeout(() => {
      if (next.phase === 'floorClear') this.restartPreview();
      else this.stepPreview();
    }, delay);
  }

  private restartPreview(): void {
    if (!this.previewActive) return;
    const initial = createRun({ mode: 'trial', trialId: 'gates' });
    this.previewState = initial;
    this.previewIndex = 0;
    this.previewRenderer.attach(initial);
    this.previewTimer = window.setTimeout(() => this.stepPreview(), 900);
  }

  private stopPreview(): void {
    this.previewActive = false;
    window.clearTimeout(this.previewTimer);
    this.previewTimer = 0;
    this.previewRenderer.stop();
  }

  // ----------------------------------------------------------------- title

  private renderTitle(): void {
    const today = localDayKey();
    const lang = this.language;
    const badge = formatMonthDay(today, lang);
    const progress = this.save.progress;

    byId('daily-date-month').textContent = badge.month;
    byId('daily-date-day').textContent = badge.day;
    const streak = activeStreak(progress.lastDailyDay, today, progress.dailyStreak);
    const streakUnit = plural(lang, streak, 'unit.dayOne', 'unit.day');
    byId('daily-streak').textContent = String(streak);
    byId('hero-streak').textContent = String(streak);
    byId('daily-streak-unit').textContent = streakUnit;
    byId('hero-streak-unit').textContent = streakUnit;

    const todayBest = progress.dailyBest[today];
    const bestText = todayBest !== undefined ? formatScore(todayBest) : '--';
    byId('daily-best').textContent = bestText;
    byId('hero-best').textContent = bestText;

    const doneToday = progress.lastDailyDay === today;
    byId('daily-state').hidden = !doneToday;
    const dailyLabel = t(lang, doneToday ? 'title.daily.again' : 'title.daily.start');
    byId('btn-daily-label').textContent = dailyLabel;
    byId('btn-hero-daily-label').textContent = dailyLabel;
    this.renderHelpCta();

    byId('free-best').textContent = formatScore(progress.bestFree);
    byId('total-runs').textContent = String(progress.totalRuns);

    this.renderDailyCalendar(today, progress.dailyBest);
    this.renderAchievements(progress);
    this.renderTrials(progress);

    const saved = loadRun();
    const resumable = saved !== null && isResumable(saved, today);
    if (saved !== null && !resumable) clearRun();
    this.resumeCard.hidden = !resumable;
    if (saved && resumable) {
      const trial = saved.mode === 'trial' && saved.trialId ? trialById(saved.trialId) : null;
      const modeLabel = trial
        ? t(lang, 'title.resume.trial', {
            index: pad2(trial.index),
            name: localized(lang, trial.name, trial.nameEn),
          })
        : t(lang, saved.mode === 'daily' ? 'title.resume.daily' : 'title.resume.free');
      const sectorLabel =
        saved.targetFloors !== null
          ? t(lang, 'title.resume.sector', {
              floor: pad2(saved.floorNumber),
              total: pad2(saved.targetFloors),
            })
          : t(lang, 'title.resume.sectorOpen', { floor: pad2(saved.floorNumber) });
      const suffix = saved.phase === 'floorClear' ? t(lang, 'title.resume.cleared') : '';
      this.resumeSummary.textContent = t(lang, 'title.resume.summary', {
        mode: modeLabel,
        sector: sectorLabel,
        suffix,
        score: formatScore(saved.score),
      });
    }
  }

  private renderTrials(progress: Progress): void {
    const lang = this.language;
    this.trialsList.replaceChildren(
      ...TRIALS.map((trial) => {
        const record = progress.trials[trial.id];
        const trialName = localized(lang, trial.name, trial.nameEn);
        const item = document.createElement('li');
        item.className = record ? 'trial-card is-cleared' : 'trial-card';
        item.dataset.trial = trial.id;
        if (record) item.dataset.cleared = 'true';
        const head = document.createElement('div');
        head.className = 'trial-head';
        const no = document.createElement('span');
        no.className = 'trial-no';
        no.textContent = `TRIAL ${pad2(trial.index)}`;
        const name = document.createElement('b');
        name.textContent = trialName;
        head.append(no, name);
        const brief = document.createElement('p');
        brief.className = 'trial-brief';
        brief.textContent = localized(lang, trial.brief, trial.briefEn);
        const best = document.createElement('p');
        best.className = record ? 'trial-best' : 'trial-best is-empty';
        best.textContent = record
          ? t(lang, 'title.trials.best', {
              steps: record.bestSteps,
              flips: record.bestFlips,
              stepsUnit: plural(lang, record.bestSteps, 'unit.stepOne', 'unit.step'),
              flipsUnit: plural(lang, record.bestFlips, 'unit.flipOne', 'unit.flip'),
            })
          : t(lang, 'title.trials.empty');
        best.title = record
          ? t(lang, 'title.trials.bestTitle', { steps: record.bestSteps, flips: record.bestFlips })
          : t(lang, 'title.trials.emptyTitle');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = record ? 'btn btn-ghost trial-btn' : 'btn btn-secondary trial-btn';
        button.dataset.trial = trial.id;
        const action = t(lang, record ? 'title.trials.again' : 'title.trials.start');
        button.textContent = action;
        button.setAttribute(
          'aria-label',
          t(lang, 'title.trials.buttonAria', { index: trial.index, name: trialName, action }),
        );
        item.append(head, brief, best, button);
        return item;
      }),
    );
  }

  private renderDailyCalendar(today: string, dailyBest: Record<string, number>): void {
    const lang = this.language;
    const cells = dailyCalendar(dailyBest, today);
    const completedCount = cells.filter((cell) => cell.completed).length;
    this.dailyCalendarMeta.textContent =
      completedCount > 0
        ? t(lang, 'title.calendar.days', {
            count: completedCount,
            dayUnit: plural(lang, completedCount, 'unit.dayOne', 'unit.day'),
          })
        : t(lang, 'title.calendar.none');
    this.dailyCalendarGrid.replaceChildren(
      ...cells.map((cell) => {
        const item = document.createElement('li');
        item.className = 'calendar-cell';
        item.classList.toggle('is-completed', cell.completed);
        item.classList.toggle('is-today', cell.isToday);
        item.dataset.day = cell.dayKey;
        if (cell.completed) item.dataset.completed = 'true';
        if (cell.isToday) item.setAttribute('aria-current', 'date');
        const valueText =
          cell.score !== null
            ? formatScore(cell.score)
            : cell.isToday
              ? t(lang, 'title.calendar.pending')
              : '—';
        const statusText =
          cell.score !== null
            ? t(lang, 'title.calendar.score', { score: valueText })
            : cell.isToday
              ? t(lang, 'title.calendar.todayPending')
              : t(lang, 'title.calendar.incomplete');
        const label = t(lang, 'title.calendar.label', {
          date: formatDayLabel(cell.dayKey, lang),
          today: cell.isToday ? t(lang, 'title.calendar.todaySuffix') : '',
          status: statusText,
        });
        item.setAttribute('aria-label', label);
        item.title = label;
        const date = document.createElement('span');
        date.className = 'calendar-date';
        date.textContent = `${cell.month}/${cell.day}`;
        const value = document.createElement('span');
        value.className = 'calendar-value';
        value.textContent = valueText;
        item.append(date, value);
        return item;
      }),
    );
  }

  private renderAchievements(progress: Progress): void {
    const lang = this.language;
    const unlocked = new Set(progress.achievements);
    const unlockedCount = ACHIEVEMENTS.filter((item) => unlocked.has(item.id)).length;
    this.achievementsMeta.textContent = t(lang, 'title.achievements.meta', {
      unlocked: unlockedCount,
      total: ACHIEVEMENTS.length,
    });
    this.achievementsList.replaceChildren(
      ...ACHIEVEMENTS.map((achievement) => {
        const isUnlocked = unlocked.has(achievement.id);
        const item = document.createElement('li');
        item.className = isUnlocked ? 'achievement-item is-unlocked' : 'achievement-item';
        item.dataset.achievement = achievement.id;
        if (isUnlocked) item.dataset.unlocked = 'true';
        const nameText = localized(lang, achievement.name, achievement.nameEn);
        const descText = localized(lang, achievement.description, achievement.descriptionEn);
        const label = t(lang, 'title.achievements.label', {
          state: t(lang, isUnlocked ? 'title.achievements.unlocked' : 'title.achievements.locked'),
          name: nameText,
          description: descText,
        });
        const meter = achievementProgress(achievement.id, progress);
        const progressLabel = meter
          ? t(lang, 'title.achievements.progressAria', { current: meter.current, target: meter.target })
          : '';
        item.setAttribute('aria-label', meter ? `${label} · ${progressLabel}` : label);
        item.title = meter ? `${label} · ${progressLabel}` : label;
        const glyph = document.createElement('span');
        glyph.className = 'achievement-glyph';
        glyph.setAttribute('aria-hidden', 'true');
        glyph.textContent = achievement.glyph;
        const text = document.createElement('span');
        text.className = 'achievement-text';
        const name = document.createElement('b');
        name.textContent = nameText;
        const desc = document.createElement('small');
        desc.textContent = descText;
        text.append(name, desc);
        if (meter) {
          const meterRow = document.createElement('span');
          meterRow.className = 'achievement-meter';
          const track = document.createElement('span');
          track.className = 'achievement-meter-track';
          track.setAttribute('aria-hidden', 'true');
          const fill = document.createElement('i');
          fill.className = 'achievement-meter-fill';
          fill.style.width = `${Math.round((meter.current / meter.target) * 100)}%`;
          track.append(fill);
          const count = document.createElement('span');
          count.className = 'achievement-meter-count';
          count.textContent = t(lang, 'title.achievements.progress', {
            current: meter.current,
            target: meter.target,
          });
          meterRow.append(track, count);
          text.append(meterRow);
        }
        item.append(glyph, text);
        return item;
      }),
    );
  }

  private resumeRun(): void {
    const saved = loadRun();
    const today = localDayKey();
    if (!saved || !isResumable(saved, today)) {
      clearRun();
      this.renderTitle();
      this.showToast(t(this.language, 'toast.noResume'));
      return;
    }
    this.clearTimers();
    this.stopReplay();
    this.state = saved;
    this.resultRecorded = false;
    this.resultNewBest = false;
    this.newAchievements = [];
    this.trialBestFlags = null;
    this.clearHurt();
    this.hideClearOverlay();
    this.hideHint();
    this.showScreen('game');
    this.renderer.attach(saved);
    this.updateGameUi();
    this.blurActive();
    if (saved.phase === 'floorClear') {
      this.showClearOverlay(
        saved,
        floorClearBonusFor(saved.modules, saved.floorNumber, saved.floor.player.flips),
      );
    } else {
      this.showFloorBanner();
      this.announce(describeFloorEntry(saved, null, this.language));
    }
  }

  private persistActiveRun(): void {
    const state = this.state;
    if (!state) return;
    if (state.phase === 'playing' || state.phase === 'floorClear') persistRun(state);
    else clearRun();
  }

  private applySharedSeed(): void {
    const code = sharedSeedFromSearch(window.location.search);
    if (!code) return;
    this.sharedSeed = code;
    byId<HTMLInputElement>('seed-input').value = code;
    this.showToast(t(this.language, 'toast.seedLoaded'));
  }

  private async copySeedLink(code: string): Promise<void> {
    const ok = await copyText(buildSeedLink(window.location.href, code));
    this.showToast(t(this.language, ok ? 'toast.seedLinkCopied' : 'toast.copyFailed'));
  }

  private async handleSeedLink(): Promise<void> {
    const input = byId<HTMLInputElement>('seed-input');
    const raw = input.value.trim();
    let code: string;
    if (raw.length === 0) {
      code = seedToCode(randomSeed());
      input.value = code;
    } else {
      const seed = parseSeedCode(raw);
      if (seed === null) {
        this.showToast(t(this.language, 'toast.badSeed'));
        input.focus();
        return;
      }
      code = seedToCode(seed);
      input.value = code;
    }
    await this.copySeedLink(code);
  }

  private async handleResultSeedLink(): Promise<void> {
    const state = this.state;
    if (!state || state.mode !== 'free') return;
    await this.copySeedLink(seedToCode(state.seed));
  }

  private handleFreeSubmit(): void {
    const input = byId<HTMLInputElement>('seed-input');
    const raw = input.value.trim();
    let seed: number;
    if (raw.length === 0) {
      seed = randomSeed();
    } else {
      const parsed = parseSeedCode(raw);
      if (parsed === null) {
        this.showToast(t(this.language, 'toast.badSeed'));
        input.focus();
        input.select();
        return;
      }
      seed = parsed;
    }
    this.unlockAudio();
    this.sfx.play('click');
    this.startRun('free', seed);
  }

  // ------------------------------------------------------------- run flow

  private startRun(mode: 'daily' | 'free', seed?: number): void {
    this.beginRun(createRun({ mode, seed, dayKey: localDayKey() }));
  }

  private startTrial(trialId: TrialId): void {
    this.beginRun(createRun({ mode: 'trial', trialId }));
  }

  private beginRun(state: RunState): void {
    this.clearTimers();
    this.stopReplay();
    this.state = state;
    persistRun(state);
    this.resultRecorded = false;
    this.resultNewBest = false;
    this.newAchievements = [];
    this.trialBestFlags = null;
    this.clearHurt();
    this.hideClearOverlay();
    this.hideHint();
    this.showScreen('game');
    this.renderer.attach(state);
    this.updateGameUi();
    this.showFloorBanner();
    this.announce(describeFloorEntry(state, null, this.language));
    this.blurActive();
  }

  private handleAction(action: Action): void {
    if (this.replay) {
      if (action === 'left') this.stepReplay(-1);
      else if (action === 'right') this.stepReplay(1);
      return;
    }
    if (this.screen !== 'game' || !this.state) return;
    if (this.state.phase !== 'playing') return;

    const previous = this.state;
    const { state, events } = applyAction(previous, action);
    this.state = state;
    this.persistActiveRun();
    this.sfx.playEvents(events);
    this.renderer.update(state);
    this.renderer.handleEvents(events, state);
    this.updateGameUi();
    this.hideHint();
    this.processUiEvents(events, state);
    this.announce(announceTurn(events, state, this.language));
  }

  private processUiEvents(events: readonly GameEvent[], state: RunState): void {
    for (const event of events) {
      switch (event.type) {
        case 'blocked':
          if (event.reason === 'gate') this.showHint('hint.gate');
          else if (event.reason === 'shutter') this.showHint('hint.shutter');
          else if (event.reason === 'enemy') this.showHint('hint.enemy');
          else if (event.reason === 'flips') this.showHint('hint.flips');
          else if (event.reason === 'wall') this.showHint('hint.wall');
          break;
        case 'exitLocked':
          this.showHint('hint.exitLocked');
          break;
        case 'exitOpen':
          this.showHint('hint.exitOpen', 'info');
          break;
        case 'hurt':
          this.flashHurt();
          break;
        case 'floorClear':
          this.showClearOverlay(state, event.bonus);
          break;
        case 'gameOver':
          this.scheduleResult();
          break;
        default:
          break;
      }
    }
  }

  private updateClearOverlayText(state: RunState, bonus: number): void {
    const lang = this.language;
    const finalFloor = state.targetFloors !== null && state.floorNumber >= state.targetFloors;
    const trial = state.mode === 'trial' && state.trialId ? trialById(state.trialId) : null;
    const player = state.floor.player;
    this.clearKicker.textContent = trial ? 'TRIAL CLEAR' : finalFloor ? 'FINAL SECTOR CLEAR' : 'SECTOR CLEAR';
    this.clearTitle.textContent = trial
      ? t(lang, 'game.clear.trialTitle')
      : t(lang, 'game.clear.sectorTitle', { floor: pad2(state.floorNumber) });
    this.clearBonus.textContent = `+${formatScore(bonus)}`;
    this.clearNote.textContent = trial
      ? t(lang, 'game.clear.trialNote', { steps: state.steps, flips: trialFlipsUsed(state) })
      : finalFloor
        ? t(lang, 'game.clear.finalNote', {
            integrity: Math.max(0, player.integrity),
            max: player.maxIntegrity,
          })
        : t(lang, 'game.clear.nextNote', { heal: BALANCE.healOnFloorClear });
    this.btnNextLabel.textContent = t(lang, finalFloor ? 'game.clear.viewResult' : 'game.clear.chooseModule');
    this.clearKeyhint.textContent = t(lang, finalFloor ? 'game.clear.keyResult' : 'game.clear.keyModule');
  }

  private showClearOverlay(state: RunState, bonus: number): void {
    this.updateClearOverlayText(state, bonus);
    this.choosingModule = false;
    this.clearPanel.hidden = false;
    this.modulePanel.hidden = true;
    this.clearOverlay.hidden = false;
    this.btnNextFloor.focus({ preventScroll: true });
  }

  private hideClearOverlay(): void {
    this.clearOverlay.hidden = true;
    this.clearPanel.hidden = false;
    this.modulePanel.hidden = true;
    this.choosingModule = false;
  }

  private handleNext(): void {
    if (this.screen !== 'game' || !this.state || this.state.phase !== 'floorClear' || this.choosingModule) {
      return;
    }
    const finalFloor = this.state.targetFloors !== null && this.state.floorNumber >= this.state.targetFloors;
    if (finalFloor) this.advance();
    else this.openModulePicker();
  }

  private openModulePicker(): void {
    const state = this.state;
    if (!state || state.phase !== 'floorClear') return;
    const lang = this.language;
    const choices = rollModuleChoices(state.seed, state.floorNumber);
    this.moduleOptions.replaceChildren();
    choices.forEach((id, index) => {
      const def = MODULES[id];
      const nameText = localized(lang, def.name, def.nameEn);
      const descText = localized(lang, def.description, def.descriptionEn);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'module-option';
      button.dataset.module = id;
      button.setAttribute(
        'aria-label',
        t(lang, 'game.module.optionAria', { index: index + 1, name: nameText, description: descText }),
      );
      const key = document.createElement('span');
      key.className = 'module-key';
      key.setAttribute('aria-hidden', 'true');
      key.textContent = String(index + 1);
      const glyph = document.createElement('span');
      glyph.className = 'module-glyph';
      glyph.setAttribute('aria-hidden', 'true');
      glyph.textContent = def.glyph;
      const info = document.createElement('span');
      info.className = 'module-info';
      const name = document.createElement('b');
      name.textContent = nameText;
      const desc = document.createElement('small');
      desc.textContent = descText;
      info.append(name, desc);
      button.append(key, glyph, info);
      this.moduleOptions.append(button);
    });
    this.choosingModule = true;
    this.clearPanel.hidden = true;
    this.modulePanel.hidden = false;
    this.moduleOptions.querySelector<HTMLButtonElement>('.module-option')?.focus({ preventScroll: true });
  }

  private handleOverlayTab(event: KeyboardEvent): void {
    if (event.key !== 'Tab' || event.defaultPrevented) return;
    if (this.confirmDialog.open || this.settingsDialog.open) return;
    if (this.screen !== 'game' || this.clearOverlay.hidden) return;
    const panel = !this.clearPanel.hidden
      ? this.clearPanel
      : !this.modulePanel.hidden
        ? this.modulePanel
        : null;
    if (!panel) return;
    const focusables = Array.from(
      panel.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (focusables.length === 0) {
      event.preventDefault();
      return;
    }
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const index = active ? focusables.indexOf(active) : -1;
    const nextIndex = event.shiftKey
      ? index <= 0
        ? focusables.length - 1
        : index - 1
      : index === -1 || index === focusables.length - 1
        ? 0
        : index + 1;
    event.preventDefault();
    focusables[nextIndex]!.focus({ preventScroll: true });
  }

  private handleModuleKeys(event: KeyboardEvent): void {
    if (!this.choosingModule) return;
    const buttons = Array.from(this.moduleOptions.querySelectorAll<HTMLButtonElement>('.module-option'));
    if (buttons.length === 0) return;
    const digitMatch = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
    if (digitMatch) {
      const target = buttons[Number(digitMatch[1]) - 1];
      if (target) {
        event.preventDefault();
        this.chooseModule(target.dataset.module as ModuleId);
      }
      return;
    }
    const step =
      event.code === 'ArrowRight' || event.code === 'ArrowDown'
        ? 1
        : event.code === 'ArrowLeft' || event.code === 'ArrowUp'
          ? -1
          : 0;
    if (step === 0) return;
    const current = buttons.findIndex((button) => button === document.activeElement);
    if (current < 0) return;
    event.preventDefault();
    buttons[(current + step + buttons.length) % buttons.length]!.focus();
  }

  private chooseModule(moduleId: ModuleId): void {
    if (this.screen !== 'game' || !this.state || this.state.phase !== 'floorClear' || !this.choosingModule) {
      return;
    }
    this.sfx.play('click');
    this.advance(moduleId);
  }

  private advance(moduleChoice?: ModuleId): void {
    if (this.screen !== 'game' || !this.state || this.state.phase !== 'floorClear') return;
    const previous = this.state;
    const { state, events } = advanceFloor(previous, moduleChoice);
    this.state = state;
    this.persistActiveRun();
    this.sfx.playEvents(events);
    this.hideClearOverlay();
    this.blurActive();
    this.renderer.update(state);
    this.renderer.handleEvents(events, state);
    this.updateGameUi();

    if (state.phase === 'won') {
      this.recordResultIfNeeded();
      this.showResult();
      return;
    }
    this.hideHint();
    this.showFloorBanner();
    const equipped = state.modules.length > previous.modules.length ? state.modules.at(-1) : undefined;
    this.announce(describeFloorEntry(state, equipped ?? null, this.language));
  }

  private scheduleResult(): void {
    const captured = this.state;
    if (!captured) return;
    window.clearTimeout(this.pendingResultTimer);
    this.pendingResultTimer = window.setTimeout(() => {
      if (this.state !== captured || captured.phase !== 'gameOver') return;
      if (this.confirmDialog.open) {
        this.scheduleResult();
        return;
      }
      this.recordResultIfNeeded();
      this.showResult();
    }, 760);
  }

  private recordResultIfNeeded(): void {
    if (this.resultRecorded || !this.state) return;
    const state = this.state;
    if (state.mode === 'free' && state.phase === 'gameOver' && state.score > this.save.progress.bestFree) {
      this.resultNewBest = true;
    }
    let trialFlags: { steps: boolean; flips: boolean } | null = null;
    if (state.mode === 'trial' && state.phase === 'won' && state.trialId) {
      const previous = this.save.progress.trials[state.trialId];
      const flips = trialFlipsUsed(state);
      trialFlags = {
        steps: previous === undefined || state.steps < previous.bestSteps,
        flips: previous === undefined || flips < previous.bestFlips,
      };
    }
    const previouslyUnlocked = new Set(this.save.progress.achievements);
    this.save = applyRunResult(this.save, state);
    this.trialBestFlags = trialFlags;
    this.newAchievements = this.save.progress.achievements.filter((id) => !previouslyUnlocked.has(id));
    persistSave(this.save);
    clearRun();
    this.resultRecorded = true;
  }

  // ------------------------------------------------------------- game HUD

  private updateGameUi(state: RunState | null = this.state): void {
    if (!state) return;
    const floor = state.floor;
    const player = floor.player;
    const nextParity = flip(player.parity);
    const daily = state.mode === 'daily';
    const trial = state.mode === 'trial' && state.trialId ? trialById(state.trialId) : null;
    const lang = this.language;

    const modeName = daily
      ? t(lang, 'title.daily.name')
      : trial
        ? t(lang, 'game.mode.trialShort')
        : t(lang, 'title.free.name');
    this.gameMode.textContent = this.replay
      ? t(lang, 'game.mode.replay', { mode: modeName })
      : trial
        ? t(lang, 'game.mode.trial')
        : modeName;
    this.gameMode.classList.toggle('is-free', state.mode === 'free');
    this.gameMode.classList.toggle('is-trial', trial !== null);
    this.gameMode.classList.toggle('is-replay', this.replay !== null);
    this.gameSector.textContent = trial
      ? t(lang, 'title.resume.trial', {
          index: pad2(trial.index),
          name: localized(lang, trial.name, trial.nameEn),
        })
      : daily
        ? t(lang, 'title.resume.sector', {
            floor: pad2(state.floorNumber),
            total: pad2(state.targetFloors ?? BALANCE.dailyFloors),
          })
        : t(lang, 'title.resume.sectorOpen', { floor: pad2(state.floorNumber) });
    const theme = runTheme(state);
    this.gameTheme.textContent = `${localized(lang, theme.name, theme.nameEn)} · ${theme.code}`;
    document.body.dataset.sectorTheme = theme.id;
    this.music.setTheme(theme.id);
    this.hudScore.textContent = formatScore(state.score);

    this.hudIntegrity.replaceChildren();
    for (let i = 0; i < player.maxIntegrity; i += 1) {
      const pip = document.createElement('i');
      pip.className = i < player.integrity ? 'pip on' : 'pip';
      this.hudIntegrity.appendChild(pip);
    }
    this.hudIntegrity.classList.toggle('is-low', player.integrity <= 1);
    this.hudIntegrity.setAttribute(
      'aria-label',
      t(lang, 'game.hud.integrityAria', {
        value: Math.max(0, player.integrity),
        max: player.maxIntegrity,
      }),
    );

    this.hudFlips.textContent = String(player.flips);
    this.hudFlips.classList.toggle('is-empty', player.flips <= 0);

    const collectedHere = floor.items.filter((item) => item.kind === 'shard' && item.collected).length;
    this.hudShards.textContent = `${collectedHere}/${floor.shardsTotal}`;
    this.hudShards.classList.toggle('is-open', floor.exitOpen);

    this.hudMotes.textContent = String(state.motesCollected);
    this.hudCaps.textContent = String(state.capacitorsCharged);
    this.hudKills.textContent = String(state.kills);
    this.hudSteps.textContent = String(state.steps);
    this.hudModules.textContent = formatModuleList(state.modules, lang);
    this.hudModules.classList.toggle('is-empty', state.modules.length === 0);

    this.nextCard.classList.toggle('is-zero', nextParity === 0);
    this.nextCard.classList.toggle('is-one', nextParity === 1);
    this.nextCurrent.textContent = String(player.parity);
    this.nextCurrent.dataset.parity = String(player.parity);
    this.nextTarget.textContent = String(nextParity);
    this.nextTarget.dataset.parity = String(nextParity);
    this.nextFlips.textContent =
      player.flips > 0
        ? t(lang, 'game.next.flipsLeft', { flips: player.flips })
        : t(lang, 'game.next.flipsNone');
    this.nextFlips.classList.toggle('is-empty', player.flips <= 0);

    if (this.waitButton) {
      this.waitButton.disabled = state.phase !== 'playing' || player.flips <= 0;
      this.waitButton.setAttribute(
        'aria-label',
        t(lang, player.flips > 0 ? 'game.touch.flipAria' : 'game.touch.flipAriaEmpty'),
      );
    }
    this.hintBtn.disabled = this.replay !== null || state.phase !== 'playing';

    const boardLabel = trial
      ? t(lang, 'game.boardTrial', {
          index: trial.index,
          name: localized(lang, trial.name, trial.nameEn),
        })
      : t(lang, 'game.boardFloor', { floor: state.floorNumber });
    this.board.setAttribute(
      'aria-label',
      t(lang, 'game.boardState', {
        board: boardLabel,
        parity: player.parity,
        next: nextParity,
        flips: player.flips,
        integrity: Math.max(0, player.integrity),
        max: player.maxIntegrity,
        shards: `${collectedHere}/${floor.shardsTotal}`,
      }),
    );
  }

  // --------------------------------------------------------------- result

  private showResult(): void {
    const state = this.state;
    if (!state) return;
    this.recordResultIfNeeded();
    clearRun();
    this.clearTimers();
    this.stopReplay();
    this.renderer.stop();
    this.hideClearOverlay();
    this.hideHint();
    this.blurActive();

    const daily = state.mode === 'daily';
    const trial = state.mode === 'trial' && state.trialId ? trialById(state.trialId) : null;
    const lang = this.language;
    const won = state.phase === 'won';
    const progress = this.save.progress;
    const cleared = clearedFloors(state);

    const card = byId('result-card');
    card.classList.toggle('is-win', won);
    card.classList.toggle('is-loss', !won);

    byId('result-kicker').textContent = trial
      ? t(lang, 'result.trialKicker', {
          index: pad2(trial.index),
          name: localized(lang, trial.name, trial.nameEn),
        })
      : daily
        ? t(lang, 'result.dailyKicker', { day: state.dayKey ?? '' }).trim()
        : t(lang, 'result.freeKicker', { seed: seedToCode(state.seed) });
    byId('result-title').textContent = t(
      lang,
      won
        ? trial
          ? 'result.title.trialWin'
          : 'result.title.win'
        : trial
          ? 'result.title.trialLoss'
          : 'result.title.loss',
    );

    let subtitle: string;
    if (trial) {
      const flips = trialFlipsUsed(state);
      const stepsUnit = plural(lang, state.steps, 'unit.stepOne', 'unit.step');
      const flipsUnit = plural(lang, flips, 'unit.flipOne', 'unit.flip');
      if (won) {
        const record = progress.trials[trial.id];
        subtitle = record
          ? t(lang, 'result.sub.trialWinBest', {
              index: pad2(trial.index),
              steps: state.steps,
              flips,
              bestSteps: record.bestSteps,
              bestFlips: record.bestFlips,
              stepsUnit,
              flipsUnit,
              bestStepsUnit: plural(lang, record.bestSteps, 'unit.stepOne', 'unit.step'),
              bestFlipsUnit: plural(lang, record.bestFlips, 'unit.flipOne', 'unit.flip'),
            })
          : t(lang, 'result.sub.trialWin', {
              index: pad2(trial.index),
              steps: state.steps,
              flips,
              stepsUnit,
              flipsUnit,
            });
      } else {
        subtitle = t(lang, 'result.sub.trialLoss', { steps: state.steps, flips, stepsUnit, flipsUnit });
      }
    } else if (daily && won) {
      const best = progress.dailyBest[state.dayKey ?? ''] ?? state.score;
      subtitle = t(lang, 'result.sub.dailyWin', {
        streak: progress.dailyStreak,
        best: formatScore(best),
        dayUnit: plural(lang, progress.dailyStreak, 'unit.dayOne', 'unit.day'),
      });
    } else if (daily) {
      const alreadyDone = state.dayKey !== null && progress.lastDailyDay === state.dayKey;
      subtitle = alreadyDone
        ? t(lang, 'result.sub.dailyDone', { floor: pad2(state.floorNumber) })
        : t(lang, 'result.sub.dailyLoss', {
            floor: pad2(state.floorNumber),
            cleared,
            sectorUnit: plural(lang, cleared, 'unit.sectorOne', 'unit.sector'),
          });
    } else {
      subtitle = this.resultNewBest
        ? t(lang, 'result.sub.freeBest', { floor: pad2(state.floorNumber), cleared })
        : t(lang, 'result.sub.free', {
            floor: pad2(state.floorNumber),
            cleared,
            best: formatScore(progress.bestFree),
          });
    }
    byId('result-sub').textContent = subtitle;

    const rating = dailyRating(state);
    const ratingBox = byId('result-rating');
    if (rating) {
      const badge = byId('result-grade');
      badge.textContent = rating.grade;
      badge.dataset.grade = rating.grade;
      byId('result-grade-label').textContent = rating.grade;
      byId('result-grade-detail').textContent = formatGradeDetail(rating, lang);
      const floorGrades = byId('result-floor-grades');
      floorGrades.replaceChildren();
      const label = document.createElement('span');
      label.textContent = t(lang, 'result.floorsLabel');
      floorGrades.append(label);
      floorRatings(state).forEach((item, index) => {
        const chip = document.createElement('span');
        chip.className = 'grade-chip';
        chip.dataset.grade = item.grade;
        chip.textContent = item.grade;
        chip.title = t(lang, 'result.floorChipTitle', {
          floor: pad2(index + 1),
          grade: item.grade,
          points: item.points,
        });
        chip.setAttribute(
          'aria-label',
          t(lang, 'result.floorChipAria', { floor: index + 1, grade: item.grade }),
        );
        floorGrades.append(chip);
      });
      ratingBox.hidden = false;
    } else {
      ratingBox.hidden = true;
    }

    const resultAchievements = byId('result-achievements');
    resultAchievements.replaceChildren();
    resultAchievements.hidden = this.newAchievements.length === 0;
    if (this.newAchievements.length > 0) {
      const kicker = document.createElement('p');
      kicker.className = 'achievements-kicker';
      kicker.textContent = t(lang, 'result.achievementsKicker');
      const list = document.createElement('div');
      list.className = 'achievement-chips';
      for (const id of this.newAchievements) {
        const def = achievementById(id);
        const defName = localized(lang, def.name, def.nameEn);
        const defDesc = localized(lang, def.description, def.descriptionEn);
        const chip = document.createElement('span');
        chip.className = 'achievement-chip';
        chip.dataset.achievement = def.id;
        chip.title = defDesc;
        chip.setAttribute(
          'aria-label',
          t(lang, 'result.achievementAria', { name: defName, description: defDesc }),
        );
        const glyph = document.createElement('i');
        glyph.setAttribute('aria-hidden', 'true');
        glyph.textContent = def.glyph;
        const name = document.createElement('b');
        name.textContent = defName;
        chip.append(glyph, name);
        list.append(chip);
      }
      resultAchievements.append(kicker, list);
    }

    const trialBox = byId('result-trial');
    trialBox.hidden = trial === null;
    if (trial) {
      const flips = trialFlipsUsed(state);
      const record = progress.trials[trial.id];
      byId('trial-steps').textContent = formatScore(state.steps);
      byId('trial-flips').textContent = String(flips);
      byId('trial-best-steps').textContent = record ? formatScore(record.bestSteps) : '—';
      byId('trial-best-flips').textContent = record ? String(record.bestFlips) : '—';
      const stepsNew = this.trialBestFlags?.steps ?? false;
      const flipsNew = this.trialBestFlags?.flips ?? false;
      byId('trial-best-steps-new').hidden = !stepsNew;
      byId('trial-best-flips-new').hidden = !flipsNew;
      trialBox.classList.toggle('is-new', stepsNew || flipsNew);
    }

    byId('result-score').textContent = formatScore(state.score);
    byId('result-floors').textContent =
      state.targetFloors !== null ? `${cleared}/${state.targetFloors}` : String(cleared);
    byId('result-shards').textContent = `${state.shardsCollected}/${state.shardsAvailable}`;
    byId('result-motes').textContent = `${state.motesCollected}/${state.motesAvailable}`;
    byId('result-kills').textContent = String(state.kills);
    byId('result-steps').textContent = formatScore(state.steps);
    byId('result-integrity').textContent =
      `${Math.max(0, state.floor.player.integrity)}/${state.floor.player.maxIntegrity}`;
    const resultSeed = byId('result-seed');
    const seedCode = document.createElement('b');
    seedCode.textContent = seedToCode(state.seed);
    resultSeed.replaceChildren(`${t(lang, 'result.seed')} · `, seedCode);
    resultSeed.hidden = trial !== null;
    const resultSeedLink = byId<HTMLButtonElement>('btn-result-seed-link');
    resultSeedLink.hidden = state.mode !== 'free';
    resultSeedLink.textContent = t(lang, 'title.free.shareSeed');
    const resultModules = byId('result-modules');
    const moduleName = document.createElement('b');
    moduleName.textContent = formatModuleList(state.modules, lang);
    resultModules.replaceChildren(`${t(lang, 'result.modulesLabel')} · `, moduleName);
    resultModules.hidden = trial !== null;
    byId('btn-replay').textContent = t(
      lang,
      trial ? 'result.btn.trialAgain' : daily ? 'result.btn.dailyAgain' : 'result.btn.freeAgain',
    );
    byId('btn-copy').textContent = t(lang, 'result.btn.copy');

    this.showScreen('result');
  }

  private handleReplay(): void {
    if (!this.state) return;
    if (this.state.mode === 'daily') this.startRun('daily');
    else if (this.state.mode === 'trial' && this.state.trialId) this.startTrial(this.state.trialId);
    else this.startRun('free');
  }

  // --------------------------------------------------------------- replay

  private startReplay(): void {
    const state = this.state;
    if (!state || this.screen !== 'result') return;
    this.unlockAudio();
    this.sfx.play('click');
    this.clearTimers();
    this.stopReplay();
    const frames = replayRun(state);
    this.replay = { frames, index: 0, playing: false, speed: 1, timer: 0 };
    document.body.classList.add('replay-active');
    this.replayBar.hidden = false;
    this.touchControls.hidden = true;
    this.exitBtn.hidden = true;
    this.hideClearOverlay();
    this.hideHint();
    this.clearHurt();
    this.showScreen('game');
    this.renderer.attach(frames[0]!.state);
    this.showReplayFrame(0);
    this.blurActive();
  }

  private showReplayFrame(index: number): void {
    const replay = this.replay;
    if (!replay) return;
    const clamped = Math.max(0, Math.min(replay.frames.length - 1, Math.trunc(index)));
    const previous = replay.index;
    replay.index = clamped;
    const frame = replay.frames[clamped]!;
    this.renderer.update(frame.state);
    if (clamped === previous + 1 && frame.events.length > 0) {
      this.renderer.handleEvents(frame.events, frame.state);
      this.sfx.playEvents(frame.events);
    }
    this.updateGameUi(frame.state);
    this.updateReplayControls();
  }

  private updateReplayControls(): void {
    const replay = this.replay;
    if (!replay) return;
    const lang = this.language;
    const total = replay.frames.length;
    const frame = replay.frames[replay.index]!;
    const label = formatReplayFrame(frame, lang);
    const position = t(lang, 'replay.counter', { index: replay.index + 1, total });
    this.replayCounter.textContent = position;
    this.replayLabel.textContent = label;
    this.replayScrub.max = String(total - 1);
    this.replayScrub.value = String(replay.index);
    this.replayScrub.setAttribute('aria-valuetext', t(lang, 'replay.valuetext', { position, label }));
    this.replayPrev.disabled = replay.index <= 0;
    this.replayNext.disabled = replay.index >= total - 1;
    const atEnd = replay.index >= total - 1;
    this.replayToggle.textContent = t(
      lang,
      replay.playing ? 'replay.pause' : atEnd ? 'replay.restart' : 'replay.play',
    );
    this.replayToggle.setAttribute(
      'aria-label',
      t(lang, replay.playing ? 'replay.aria.pause' : atEnd ? 'replay.aria.restart' : 'replay.aria.play'),
    );
    this.replaySpeed.textContent = t(lang, 'replay.speed', { speed: replay.speed });
    this.replaySpeed.setAttribute('aria-label', t(lang, 'replay.aria.speed', { speed: replay.speed }));
  }

  private pauseReplay(): void {
    const replay = this.replay;
    if (!replay) return;
    window.clearTimeout(replay.timer);
    replay.timer = 0;
    if (!replay.playing) return;
    replay.playing = false;
    this.updateReplayControls();
  }

  private stepReplay(delta: number): void {
    const replay = this.replay;
    if (!replay) return;
    this.pauseReplay();
    const next = replay.index + delta;
    if (next < 0 || next >= replay.frames.length) return;
    this.showReplayFrame(next);
  }

  private scrubReplay(value: number): void {
    const replay = this.replay;
    if (!replay || !Number.isFinite(value)) return;
    this.pauseReplay();
    this.showReplayFrame(value);
  }

  private toggleReplayPlayback(): void {
    const replay = this.replay;
    if (!replay) return;
    if (replay.playing) {
      this.pauseReplay();
      return;
    }
    if (replay.frames.length <= 1) return;
    if (replay.index >= replay.frames.length - 1) this.showReplayFrame(0);
    replay.playing = true;
    this.updateReplayControls();
    this.scheduleReplayTick();
  }

  private cycleReplaySpeed(): void {
    const replay = this.replay;
    if (!replay) return;
    this.unlockAudio();
    this.sfx.play('click');
    replay.speed = nextReplaySpeed(replay.speed);
    this.updateReplayControls();
    if (replay.playing) this.scheduleReplayTick();
  }

  private scheduleReplayTick(): void {
    const replay = this.replay;
    if (!replay?.playing) return;
    window.clearTimeout(replay.timer);
    replay.timer = window.setTimeout(() => {
      if (this.replay !== replay || !replay.playing) return;
      if (replay.index >= replay.frames.length - 1) {
        this.pauseReplay();
        return;
      }
      this.showReplayFrame(replay.index + 1);
      if (replay.index >= replay.frames.length - 1) this.pauseReplay();
      else this.scheduleReplayTick();
    }, replayStepMs(replay.speed));
  }

  private exitReplay(): void {
    if (!this.replay) return;
    this.stopReplay();
    this.renderer.stop();
    this.hideClearOverlay();
    this.hideHint();
    this.clearHurt();
    if (this.state) {
      this.showResult();
      return;
    }
    this.showScreen('result');
    this.blurActive();
  }

  private stopReplay(): void {
    if (this.replay) {
      window.clearTimeout(this.replay.timer);
      this.replay = null;
    }
    document.body.classList.remove('replay-active');
    this.replayBar.hidden = true;
    this.touchControls.hidden = false;
    this.exitBtn.hidden = false;
    this.floorBanner.classList.remove('show');
  }

  private async handleCopy(): Promise<void> {
    const state = this.state;
    if (!state) return;
    const lang = this.language;
    const button = byId<HTMLButtonElement>('btn-copy');
    const ok = await copyText(buildShareText(state, lang));
    window.clearTimeout(this.copyTimer);
    if (ok) {
      button.textContent = t(lang, 'result.copy.done');
      this.showToast(t(lang, 'toast.copied'));
    } else {
      button.textContent = t(lang, 'result.copy.fail');
      this.showToast(t(lang, 'toast.copyFailed'));
    }
    this.copyTimer = window.setTimeout(() => {
      button.textContent = t(this.language, 'result.btn.copy');
    }, 1600);
  }

  // ------------------------------------------------------- keyboard / misc

  private handleSpace(): void {
    if (this.confirmDialog.open) return;
    if (this.replay) {
      this.toggleReplayPlayback();
      return;
    }
    if (this.screen !== 'game' || !this.state) return;
    if (this.state.phase === 'floorClear') this.handleNext();
    else if (this.state.phase === 'playing') this.handleAction('wait');
  }

  private handleEnter(): void {
    if (this.confirmDialog.open) return;
    if (this.replay) {
      this.stepReplay(1);
      return;
    }
    if (this.screen === 'game' && this.state?.phase === 'floorClear') this.handleNext();
  }

  private handleTap(): void {
    if (this.confirmDialog.open) return;
    if (this.replay) {
      this.stepReplay(1);
      return;
    }
    if (this.screen === 'game' && this.state?.phase === 'playing') this.handleAction('wait');
  }

  private handleHintRequest(): void {
    const state = this.state;
    if (!state || this.screen !== 'game' || this.replay || state.phase !== 'playing') return;
    this.unlockAudio();
    this.sfx.play('click');
    const hint = hintForState(state);
    if (hint.action) this.showHint(HINT_KEYS[hint.action], 'info', true);
    else this.showHint('hint.suggest.none', 'warn', true);
  }

  private handleHelpShortcut(): void {
    if (this.confirmDialog.open || this.settingsDialog.open) return;
    this.handleHelpButton();
  }

  private handleReplayShortcut(): void {
    if (this.confirmDialog.open || this.screen !== 'result' || this.replay) return;
    this.startReplay();
  }

  private handleReplayJump(edge: 'start' | 'end'): boolean {
    const replay = this.replay;
    if (!replay) return false;
    this.scrubReplay(edge === 'start' ? 0 : replay.frames.length - 1);
    return true;
  }

  private handleEscape(): void {
    if (this.confirmDialog.open) return;
    if (this.screen === 'help') {
      this.closeHelp();
    } else if (this.replay) {
      this.exitReplay();
    } else if (this.screen === 'game' && this.state) {
      this.openConfirmExit();
    } else if (this.screen === 'result') {
      this.showTitle();
    }
  }

  private openConfirmExit(): void {
    if (!this.state || this.confirmDialog.open) return;
    if (this.state.phase !== 'playing' && this.state.phase !== 'floorClear') return;
    this.confirmDialog.returnValue = 'cancel';
    this.confirmDialog.showModal();
  }

  private showTitle(options: { preserveSeed?: boolean } = {}): void {
    this.clearTimers();
    this.stopReplay();
    this.state = null;
    this.resultRecorded = false;
    this.resultNewBest = false;
    this.newAchievements = [];
    this.trialBestFlags = null;
    delete document.body.dataset.sectorTheme;
    this.music.setTheme('space');
    this.renderer.stop();
    this.hideClearOverlay();
    this.hideHint();
    this.clearHurt();
    if (!options.preserveSeed) byId<HTMLInputElement>('seed-input').value = this.sharedSeed ?? '';
    this.renderTitle();
    this.showScreen('title');
    this.startPreview();
    this.blurActive();
  }

  private floorBannerText(state: RunState): string {
    const progress = state.targetFloors !== null ? ` / ${pad2(state.targetFloors)}` : '';
    const theme = runTheme(state);
    const tutorial = state.mode === 'trial' ? null : tutorialForFloor(state.floorNumber);
    if (tutorial) {
      return `TUTORIAL ${pad2(tutorial.floor)} · ${localized(this.language, tutorial.title, tutorial.titleEn)}`;
    }
    if (state.mode === 'trial' && state.trialId) {
      const trial = trialById(state.trialId);
      return `TRIAL ${pad2(trial.index)} · ${localized(this.language, trial.name, trial.nameEn)}`;
    }
    return `SECTOR ${pad2(state.floorNumber)}${progress} · ${theme.code}`;
  }

  private showFloorBanner(): void {
    const state = this.state;
    if (!state) return;
    this.floorBanner.textContent = this.floorBannerText(state);
    this.floorBanner.classList.remove('show');
    void this.floorBanner.offsetWidth;
    this.floorBanner.classList.add('show');
    window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => this.floorBanner.classList.remove('show'), 1500);
  }

  private showHint(key: StringKey, tone: 'warn' | 'info' = 'warn', sticky = false): void {
    window.clearTimeout(this.hintTimer);
    this.hintBanner = { key, tone, sticky };
    this.boardHint.classList.remove('show');
    this.renderHint();
    void this.boardHint.offsetWidth;
    this.boardHint.classList.add('show');
    this.hintTimer = window.setTimeout(() => {
      this.boardHint.classList.remove('show');
      this.hintTimer = 0;
      if (!sticky) this.hideHint();
    }, 2000);
  }

  /** Re-renders the active hint in the current language; sticky hints stay listed under the button. */
  private renderHint(): void {
    const hint = this.hintBanner;
    if (!hint) return;
    const text = t(this.language, hint.key);
    this.boardHint.textContent = text;
    this.boardHint.classList.toggle('is-info', hint.tone === 'info');
    this.hintNote.textContent = hint.sticky ? text : '';
    this.hintNote.classList.toggle('is-info', hint.tone === 'info');
    this.hintNote.hidden = !hint.sticky;
  }

  private hideHint(): void {
    window.clearTimeout(this.hintTimer);
    this.hintTimer = 0;
    this.hintBanner = null;
    this.boardHint.classList.remove('show');
    this.boardHint.textContent = '';
    this.boardHint.classList.remove('is-info');
    this.hintNote.textContent = '';
    this.hintNote.hidden = true;
  }

  /** Writes a sentence into the polite live region; an empty message is ignored. */
  private announce(message: string): void {
    if (!message) return;
    window.clearTimeout(this.announceTimer);
    this.announcer.textContent = '';
    this.announceTimer = window.setTimeout(() => {
      this.announcer.textContent = message;
      this.announceTimer = 0;
    }, 30);
  }

  private clearAnnouncer(): void {
    window.clearTimeout(this.announceTimer);
    this.announceTimer = 0;
    this.announcer.textContent = '';
  }

  private showToast(text: string): void {
    this.toast.textContent = text;
    this.toast.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toast.classList.remove('show'), 2200);
  }

  private hideToast(): void {
    window.clearTimeout(this.toastTimer);
    this.toastTimer = 0;
    this.toast.classList.remove('show');
  }

  private flashHurt(): void {
    this.hurtVignette.classList.remove('active');
    void this.hurtVignette.offsetWidth;
    this.hurtVignette.classList.add('active');
  }

  private clearHurt(): void {
    this.hurtVignette.classList.remove('active');
  }

  private clearTimers(): void {
    window.clearTimeout(this.pendingResultTimer);
    window.clearTimeout(this.bannerTimer);
    this.hideToast();
    this.hideHint();
    this.clearAnnouncer();
    window.clearTimeout(this.copyTimer);
    this.pendingResultTimer = 0;
    this.bannerTimer = 0;
    this.copyTimer = 0;
  }
}
