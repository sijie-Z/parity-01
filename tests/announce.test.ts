import { describe, expect, it } from 'vitest';
import { announceTurn, describeFloorEntry } from '../src/core/announce';
import { applyAction, createRun } from '../src/core/rules';
import { makeFloor, makeRun, play } from './helpers';

describe('turn announcements', () => {
  it('reads out plain moves as the updated status line and stays silent on blocked attempts', () => {
    const floor = makeFloor(['#####', '#S.E#', '#####']);
    const run = makeRun(floor);

    const moved = applyAction(run, 'right');
    expect(announceTurn(moved.events, moved.state, 'zh')).toBe(
      '当前形态 1，下一次落点 0，剩余翻转 3 次，完整度 4/4，校验位 0/0。',
    );
    expect(announceTurn(moved.events, moved.state, 'en')).toBe(
      'Parity 1, next landing 0, flips left 3, integrity 4/4, shards 0/0.',
    );

    const blocked = applyAction(run, 'up');
    expect(announceTurn(blocked.events, blocked.state, 'zh')).toBe('');
    expect(announceTurn(blocked.events, blocked.state, 'en')).toBe('');

    // Stepping onto the still-locked exit is announced by the board hint, not repeated here.
    const locked = applyAction(run, 'right');
    expect(locked.state.floor.exitOpen).toBe(false);
    const intoLocked = applyAction(locked.state, 'right');
    expect(intoLocked.events.map((event) => event.type)).toEqual(['move', 'exitLocked']);
    expect(announceTurn(intoLocked.events, intoLocked.state, 'zh')).toBe('');

    const waited = applyAction(run, 'wait');
    expect(announceTurn(waited.events, waited.state, 'zh')).toContain('剩余翻转 2 次');
  });

  it('lists shard, mote and capacitor pickups with their points', () => {
    const floor = makeFloor(['########', '#Samc.E#', '########']);
    const stepped = applyAction(makeRun(floor), 'right');
    expect(stepped.events.map((event) => event.type)).toEqual(['move', 'shard', 'exitOpen']);
    expect(announceTurn(stepped.events, stepped.state, 'zh')).toBe(
      '校验位 +50，剩 0。当前形态 1，下一次落点 0，剩余翻转 3 次，完整度 4/4，校验位 1/1。',
    );

    const toMote = applyAction(stepped.state, 'right');
    expect(toMote.events.map((event) => event.type)).toEqual(['move', 'mote']);
    expect(announceTurn(toMote.events, toMote.state, 'en')).toBe(
      'Data mote +25. Parity 0, next landing 1, flips left 3, integrity 4/4, shards 1/1.',
    );

    // After waiting the parity is 1; stepping right lands parity 0 on the parity-0 capacitor.
    const charged = play(makeRun(makeFloor(['#######', '#Sc..E#', '#######'])), ['wait', 'right']);
    const last = charged.events.slice(-2);
    expect(last.map((event) => event.type)).toEqual(['move', 'charge']);
    expect(announceTurn(last, charged.state, 'zh')).toBe(
      '电容格充能 +20。当前形态 0，下一次落点 1，剩余翻转 2 次，完整度 4/4，校验位 0/0。',
    );
  });

  it('names the damage source for hazards, glitches and sentinels and reports buffer absorbs', () => {
    const hazard = applyAction(makeRun(makeFloor(['#######', '#Sy.E.#', '#######'])), 'right');
    expect(hazard.events.map((event) => event.type)).toEqual(['move', 'hurt']);
    expect(announceTurn(hazard.events, hazard.state, 'zh')).toBe(
      '干扰区命中 −1。当前形态 1，下一次落点 0，剩余翻转 3 次，完整度 3/4，校验位 0/0。',
    );
    expect(announceTurn(hazard.events, hazard.state, 'en')).toBe(
      'Hazard hit −1. Parity 1, next landing 0, flips left 3, integrity 3/4, shards 0/0.',
    );

    const glitchFloor = ['#######', '#Sh.E.#', '#######'];
    const shot = applyAction(makeRun(makeFloor(glitchFloor)), 'wait');
    expect(shot.events.map((event) => event.type)).toEqual(['wait', 'hurt']);
    expect(announceTurn(shot.events, shot.state, 'zh')).toBe(
      '故障体攻击 −1。当前形态 1，下一次落点 0，剩余翻转 2 次，完整度 3/4，校验位 0/0。',
    );

    const sentinel = applyAction(makeRun(makeFloor(['####', '#S.#', '#t.#', '####'])), 'wait');
    expect(sentinel.events.map((event) => event.type)).toEqual(['wait', 'hurt']);
    expect(announceTurn(sentinel.events, sentinel.state, 'zh')).toBe(
      '哨兵射击 −1。当前形态 1，下一次落点 0，剩余翻转 2 次，完整度 3/4，校验位 0/0。',
    );

    const buffered = applyAction(
      makeRun(makeFloor(['#######', '#Sy.E.#', '#######']), { modules: ['buffer'] }),
      'right',
    );
    expect(buffered.events.map((event) => event.type)).toEqual(['move', 'absorbed']);
    expect(announceTurn(buffered.events, buffered.state, 'zh')).toBe(
      '缓冲核心吸收伤害。当前形态 1，下一次落点 0，剩余翻转 3 次，完整度 4/4，校验位 0/0。',
    );
    expect(announceTurn(buffered.events, buffered.state, 'en')).toMatch(/^Buffer core absorbed the hit\./);
  });

  it('names destroyed enemies by kind and describes splitter offspring', () => {
    const glitch = applyAction(makeRun(makeFloor(['#######', '#Sg.E.#', '#######'], { parity: 1 })), 'right');
    expect(glitch.events.map((event) => event.type)).toEqual(['enemyKilled', 'move']);
    expect(announceTurn(glitch.events, glitch.state, 'zh')).toContain('击破故障体。');
    expect(announceTurn(glitch.events, glitch.state, 'en')).toMatch(/^Glitch destroyed\./);

    const sentinel = applyAction(makeRun(makeFloor(['#St.E#'])), 'right');
    expect(sentinel.events.map((event) => event.type)).toEqual(['enemyKilled', 'move']);
    expect(announceTurn(sentinel.events, sentinel.state, 'zh')).toContain('击破哨兵。');

    const split = applyAction(makeRun(makeFloor(['#####', '#...#', '#.q.#', '#.S.#', '#####'])), 'up');
    expect(announceTurn(split.events, split.state, 'zh')).toBe(
      '击破分裂体，分裂出 2 只故障体。当前形态 1，下一次落点 0，剩余翻转 3 次，完整度 4/4，校验位 0/0。',
    );
    expect(announceTurn(split.events, split.state, 'en')).toMatch(
      /^Splitter destroyed, split into 2 glitches\./,
    );

    const one = applyAction(makeRun(makeFloor(['#####', '#.#.#', '#1q1#', '#.S.#', '#####'])), 'up');
    expect(one.events).toContainEqual({
      type: 'enemiesSpawned',
      from: { x: 2, y: 2 },
      spawned: [{ id: 3001, pos: { x: 2, y: 3 }, parity: 0 }],
    });
    expect(announceTurn(one.events, one.state, 'en')).toMatch(/^Splitter destroyed, split into 1 glitch\./);

    const sealed = play(makeRun(makeFloor(['#####', '#.#.#', '#1q1#', '#.1.#', '#.S.#', '#####'])), [
      'up',
      'wait',
      'up',
    ]);
    expect(sealed.events).toContainEqual({ type: 'enemiesSpawned', from: { x: 2, y: 2 }, spawned: [] });
    expect(announceTurn(sealed.events.slice(-2), sealed.state, 'zh')).toBe(
      '无处分裂，湮灭。当前形态 1，下一次落点 0，剩余翻转 2 次，完整度 4/4，校验位 0/0。',
    );
    expect(announceTurn(sealed.events.slice(-2), sealed.state, 'en')).toMatch(
      /^No room to split, annihilated\./,
    );
  });

  it('reports teleports, linked plates, phase mirrors and enemy fizzles', () => {
    const warp = applyAction(
      makeRun(makeFloor(['########', '#S2..3E#', '########'], { parity: 1 })),
      'right',
    );
    expect(warp.events.map((event) => event.type)).toContain('teleport');
    expect(announceTurn(warp.events, warp.state, 'zh')).toBe(
      '传送到配对出口。当前形态 0，下一次落点 1，剩余翻转 3 次，完整度 4/4，校验位 0/0。',
    );
    expect(announceTurn(warp.events, warp.state, 'en')).toMatch(/^Teleported to the paired exit\./);

    const plate = applyAction(makeRun(makeFloor(['######', '#SLK.#', '######'])), 'right');
    expect(plate.events.map((event) => event.type)).toContain('platePressed');
    expect(announceTurn(plate.events, plate.state, 'zh')).toContain('压力板 1 触发，联动闸门开启。');

    const mirror = applyAction(makeRun(makeFloor(['#######', '#SiE..#', '#######'])), 'right');
    expect(mirror.events.map((event) => event.type)).toEqual(['move', 'inverted']);
    expect(announceTurn(mirror.events, mirror.state, 'zh')).toContain('相位镜再翻转，形态 0。');

    const hit = applyAction(makeRun(makeFloor(['#######', '#Sh.E.#', '#######'])), 'wait');
    const fizzle = applyAction(hit.state, 'wait');
    expect(fizzle.events.map((event) => event.type)).toEqual(['wait', 'enemyFizzle']);
    expect(announceTurn(fizzle.events, fizzle.state, 'zh')).toBe(
      '敌方攻击被抵消。当前形态 0，下一次落点 1，剩余翻转 1 次，完整度 3/4，校验位 0/0。',
    );
  });

  it('omits the status line on the turn that clears the floor or ends the run', () => {
    const clear = play(makeRun(makeFloor(['#####', '#SaE#', '#####'])), ['right', 'right']);
    expect(clear.state.phase).toBe('floorClear');
    const lastEvents = clear.events.slice(-1);
    expect(lastEvents[0]!.type).toBe('floorClear');
    expect(announceTurn(lastEvents, clear.state, 'zh')).toBe('');

    const lethal = makeFloor(['#######', '#Sy.E.#', '#######'], { integrity: 1 });
    const dead = applyAction(makeRun(lethal), 'right');
    expect(dead.state.phase).toBe('gameOver');
    expect(announceTurn(dead.events, dead.state, 'zh')).toBe('干扰区命中 −1。');
    expect(announceTurn(dead.events, dead.state, 'en')).toBe('Hazard hit −1.');
  });
});

describe('floor entry descriptions', () => {
  it('names tutorial floors, sectors and trials in both languages', () => {
    const free = createRun({ mode: 'free', seed: 42 });
    expect(describeFloorEntry(free, null, 'zh')).toBe(
      '进入闸门与干扰区 · SPACE。剩余翻转 3 次，完整度 4/4。',
    );
    expect(describeFloorEntry(free, null, 'en')).toBe(
      'Entered Gates & Hazards · SPACE. Flips left 3, integrity 4/4.',
    );

    const sector = { ...free, floorNumber: 5 };
    expect(describeFloorEntry(sector, 'pulse', 'zh')).toBe(
      '进入扇区 05 · VIOLET，脉冲电容。剩余翻转 3 次，完整度 4/4。',
    );
    expect(describeFloorEntry(sector, 'pulse', 'en')).toBe(
      'Entered Sector 05 · VIOLET, Pulse Capacitor. Flips left 3, integrity 4/4.',
    );

    const trial = createRun({ mode: 'trial', trialId: 'prism' });
    expect(describeFloorEntry(trial, null, 'zh')).toBe('进入棱镜回廊 · VIOLET。剩余翻转 3 次，完整度 4/4。');
    expect(describeFloorEntry(trial, null, 'en')).toBe(
      'Entered Prism Gallery · VIOLET. Flips left 3, integrity 4/4.',
    );
  });
});
