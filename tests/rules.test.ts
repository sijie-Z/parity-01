import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/core/balance';
import { MODULE_IDS, rollModuleChoices } from '../src/core/modules';
import {
  advanceFloor,
  applyAction,
  createRun,
  getValidDirections,
  hasLineOfSight,
  previewMove,
} from '../src/core/rules';
import type { Action, ModuleId, RunState } from '../src/core/types';
import { makeFloor, makeRun, play } from './helpers';

describe('movement and parity', () => {
  it('flips parity on every valid step and counts the turn', () => {
    const floor = makeFloor(['#####', '#S..#', '#...#', '#..E#', '#####']);
    const start = makeRun(floor);
    const first = applyAction(start, 'right');
    expect(first.state.floor.player.pos).toEqual({ x: 2, y: 1 });
    expect(first.state.floor.player.parity).toBe(1);
    expect(first.state.steps).toBe(1);
    expect(first.state.floor.turn).toBe(1);
    expect(first.events[0]).toMatchObject({ type: 'move', parity: 1 });

    const second = applyAction(first.state, 'left');
    expect(second.state.floor.player.pos).toEqual({ x: 1, y: 1 });
    expect(second.state.floor.player.parity).toBe(0);
    expect(second.state.steps).toBe(2);
  });

  it('does not consume a turn when blocked by a wall', () => {
    const floor = makeFloor(['#####', '#S..#', '#####']);
    const state = makeRun(floor);
    const result = applyAction(state, 'up');
    expect(result.state).toBe(state);
    expect(result.events).toEqual([{ type: 'blocked', reason: 'wall', dir: 'up' }]);
    expect(state.floor.player.parity).toBe(0);
    expect(state.steps).toBe(0);
  });

  it('never mutates the previous state', () => {
    const state = makeRun(makeFloor(['######', '#Sa.E#', '######']));
    const snapshot = structuredClone(state);
    applyAction(state, 'right');
    expect(state).toEqual(snapshot);
  });
});

describe('wait / flip tokens', () => {
  it('spends one flip token per wait and blocks when empty', () => {
    const state = makeRun(makeFloor(['#####', '#S..#', '#####'], { flips: 1 }));
    const waited = applyAction(state, 'wait');
    expect(waited.state.floor.player.parity).toBe(1);
    expect(waited.state.floor.player.flips).toBe(0);
    expect(waited.state.steps).toBe(1);
    expect(waited.events[0]).toEqual({ type: 'wait', parity: 1 });

    const blocked = applyAction(waited.state, 'wait');
    expect(blocked.state).toBe(waited.state);
    expect(blocked.events).toEqual([{ type: 'blocked', reason: 'flips' }]);
  });
});

describe('gates', () => {
  it('only lets the landing parity pass', () => {
    const floor = makeFloor(['#######', '#S0.E.#', '#######']);
    const state = makeRun(floor);

    const blocked = applyAction(state, 'right');
    expect(blocked.events).toEqual([{ type: 'blocked', reason: 'gate', dir: 'right' }]);
    expect(blocked.state.floor.player.pos).toEqual({ x: 1, y: 1 });

    const waited = applyAction(state, 'wait');
    const through = applyAction(waited.state, 'right');
    expect(through.state.floor.player.pos).toEqual({ x: 2, y: 1 });
    expect(through.state.floor.player.parity).toBe(0);
    expect(through.state.floor.player.flips).toBe(BALANCE.startFlips - 1);
    expect(through.events[0]).toMatchObject({ type: 'move', parity: 0 });
  });

  it('exposes gate blocking and valid directions in previews', () => {
    const floor = makeFloor(['#######', '#S0.E.#', '#######']);
    const state = makeRun(floor);
    expect(previewMove(floor, 'right')).toMatchObject({ valid: false, reason: 'gate', parity: 1 });
    // Up, down and left are border walls; right is a mismatched gate.
    expect(getValidDirections(state)).toEqual([]);
    const waited = applyAction(state, 'wait').state;
    expect(getValidDirections(waited)).toEqual(['right']);
  });
});

describe('static hazards and capacitors', () => {
  it('hurts only when landing parity matches the hazard', () => {
    const floor = makeFloor(['######', '#Sx.E#', '######']);
    const state = makeRun(floor);

    const safe = applyAction(state, 'right');
    expect(safe.state.floor.player.integrity).toBe(4);
    expect(safe.events.some((e) => e.type === 'hurt')).toBe(false);

    const waited = applyAction(state, 'wait');
    const hurt = applyAction(waited.state, 'right');
    expect(hurt.state.floor.player.integrity).toBe(3);
    expect(hurt.state.integrityLost).toBe(1);
    expect(hurt.events).toContainEqual({
      type: 'hurt',
      pos: { x: 2, y: 1 },
      amount: 1,
      source: 'static',
      remaining: 3,
    });
  });

  it('ends the run when integrity reaches zero', () => {
    const floor = makeFloor(['######', '#Sx.E#', '######'], { integrity: 1 });
    const state = makeRun(floor);
    const waited = applyAction(state, 'wait');
    const dead = applyAction(waited.state, 'right');
    expect(dead.state.floor.player.integrity).toBe(0);
    expect(dead.state.phase).toBe('gameOver');
    expect(dead.events.at(-1)).toEqual({ type: 'gameOver', floor: 1 });
  });

  it('charges an unspent capacitor once for score', () => {
    const floor = makeFloor(['#####', '#Sc.#', '#####']);
    const state = makeRun(floor);
    const waited = applyAction(state, 'wait');
    const charged = applyAction(waited.state, 'right');
    expect(charged.state.score).toBe(BALANCE.score.capacitor);
    expect(charged.state.capacitorsCharged).toBe(1);
    expect(charged.state.floor.tiles[1 * 5 + 2]!.spent).toBe(true);
    expect(charged.events.some((e) => e.type === 'charge')).toBe(true);

    const away = applyAction(charged.state, 'left');
    const back = applyAction(away.state, 'right');
    expect(back.state.score).toBe(BALANCE.score.capacitor);
    expect(back.state.capacitorsCharged).toBe(1);
  });
});

describe('shards, exit and floor flow', () => {
  it('keeps the exit locked until every shard is collected', () => {
    const floor = makeFloor(['#######', '#S.Ea.#', '#######']);
    const state = makeRun(floor);

    const step1 = applyAction(state, 'right');
    const step2 = applyAction(step1.state, 'right');
    expect(step2.state.phase).toBe('playing');
    expect(step2.state.floor.player.pos).toEqual({ x: 3, y: 1 });
    expect(step2.events).toContainEqual({ type: 'exitLocked', pos: { x: 3, y: 1 } });

    const step3 = applyAction(step2.state, 'right');
    expect(step3.state.floor.exitOpen).toBe(true);
    expect(step3.state.shardsCollected).toBe(1);
    expect(step3.state.score).toBe(BALANCE.score.shard);
    expect(step3.events.some((e) => e.type === 'exitOpen')).toBe(true);

    const step4 = applyAction(step3.state, 'left');
    expect(step4.state.phase).toBe('floorClear');
    expect(step4.state.score).toBe(BALANCE.score.shard + BALANCE.score.floorClearPerFloor);
    expect(step4.events.at(-1)).toEqual({
      type: 'floorClear',
      floor: 1,
      bonus: BALANCE.score.floorClearPerFloor,
    });
  });

  it('opens the exit immediately when the last shard is collected', () => {
    const floor = makeFloor(['#######', '#Sa..E#', '#######']);
    const state = makeRun(floor);
    const first = applyAction(state, 'right');
    expect(first.state.floor.exitOpen).toBe(true);
    expect(first.events).toContainEqual({ type: 'shard', pos: { x: 2, y: 1 }, value: 50, remaining: 0 });
    expect(first.events.some((e) => e.type === 'exitOpen')).toBe(true);

    const { state: done, events } = play(first.state, ['right', 'right', 'right']);
    expect(done.phase).toBe('floorClear');
    expect(events.at(-1)?.type).toBe('floorClear');
  });

  it('collects motes for score', () => {
    const floor = makeFloor(['#####', '#Sm.#', '#####']);
    const result = applyAction(makeRun(floor), 'right');
    expect(result.state.score).toBe(BALANCE.score.mote);
    expect(result.state.motesCollected).toBe(1);
    expect(result.events).toContainEqual({ type: 'mote', pos: { x: 2, y: 1 }, value: BALANCE.score.mote });
  });

  it('ignores input once a floor is cleared', () => {
    const floor = makeFloor(['#####', '#SaE#', '#####']);
    const cleared = play(makeRun(floor), ['right', 'right']).state;
    expect(cleared.phase).toBe('floorClear');
    const ignored = applyAction(cleared, 'wait');
    expect(ignored.state).toBe(cleared);
    expect(ignored.events).toEqual([]);
  });
});

describe('glitches', () => {
  it('blocks a mismatched attack and dies to a matched landing', () => {
    const floor = makeFloor(['#####', '#Sg.#', '#####']);
    const state = makeRun(floor);

    const blocked = applyAction(state, 'right');
    expect(blocked.state).toBe(state);
    expect(blocked.events).toEqual([{ type: 'blocked', reason: 'enemy', dir: 'right' }]);

    const waited = applyAction(state, 'wait');
    expect(waited.state.floor.player.parity).toBe(1);
    // Adjacent glitch parity 0 vs player parity 1: fizzle.
    expect(waited.state.floor.player.integrity).toBe(4);
    expect(waited.events.some((e) => e.type === 'enemyFizzle')).toBe(true);

    const killed = applyAction(waited.state, 'right');
    expect(killed.state.floor.enemies).toHaveLength(0);
    expect(killed.state.kills).toBe(1);
    expect(killed.state.score).toBe(BALANCE.score.kill);
    expect(killed.state.floor.player.pos).toEqual({ x: 2, y: 1 });
    expect(killed.events.some((e) => e.type === 'enemyKilled')).toBe(true);
  });

  it('hits when adjacent and parities match, alternating with fizzles', () => {
    const floor = makeFloor(['#####', '#Sh.#', '#####'], { flips: 5 });
    const state = makeRun(floor);

    const hit = applyAction(state, 'wait');
    expect(hit.state.floor.player.integrity).toBe(3);
    expect(hit.events).toContainEqual({
      type: 'hurt',
      pos: { x: 1, y: 1 },
      amount: 1,
      source: 'glitch',
      remaining: 3,
    });

    const fizzle = applyAction(hit.state, 'wait');
    expect(fizzle.state.floor.player.integrity).toBe(3);
    expect(fizzle.events.some((e) => e.type === 'enemyFizzle')).toBe(true);

    const hitAgain = applyAction(fizzle.state, 'wait');
    expect(hitAgain.state.floor.player.integrity).toBe(2);
  });

  it('moves one step toward the player per turn, then attacks when adjacent', () => {
    const floor = makeFloor(['######', '#S.h.#', '######']);
    const state = makeRun(floor);

    const first = applyAction(state, 'wait');
    expect(first.state.floor.enemies[0]!.pos).toEqual({ x: 2, y: 1 });
    expect(first.state.floor.player.integrity).toBe(4);
    expect(first.events).toContainEqual({
      type: 'enemyMove',
      enemyId: 1000,
      from: { x: 3, y: 1 },
      to: { x: 2, y: 1 },
    });
  });

  it('cannot path through gates', () => {
    const floor = makeFloor(['######', '#S0h.#', '######']);
    const state = makeRun(floor);
    const result = applyAction(state, 'wait');
    expect(result.state.floor.enemies[0]!.pos).toEqual({ x: 3, y: 1 });
    expect(result.state.floor.player.integrity).toBe(4);
    expect(result.events.some((e) => e.type === 'enemyMove')).toBe(false);
  });

  it('can still attack a player standing on a gate tile', () => {
    const floor = makeFloor(['######', '#S0h.#', '######'], { flips: 4 });
    const state = makeRun(floor);
    const waited = applyAction(state, 'wait');
    const onGate = applyAction(waited.state, 'right');
    expect(onGate.state.floor.player.pos).toEqual({ x: 2, y: 1 });
    expect(onGate.state.floor.player.parity).toBe(0);
    expect(onGate.state.floor.player.integrity).toBe(4);

    const hit = applyAction(onGate.state, 'wait');
    expect(hit.state.floor.player.parity).toBe(1);
    expect(hit.state.floor.player.integrity).toBe(3);
  });

  it('ends the run when a glitch lands the final hit', () => {
    const floor = makeFloor(['#####', '#Sh.#', '#####'], { integrity: 1 });
    const result = applyAction(makeRun(floor), 'wait');
    expect(result.state.phase).toBe('gameOver');
    expect(result.state.floor.player.integrity).toBe(0);
    expect(result.events.at(-1)).toEqual({ type: 'gameOver', floor: 1 });
  });
});

describe('move previews', () => {
  it('flags kills, hazards, capacitors, and exits', () => {
    const hurt = makeFloor(['#####', '#Sy.#', '#####']);
    expect(previewMove(hurt, 'right')).toMatchObject({ valid: true, parity: 1, willHurt: true });

    const charge = makeFloor(['#####', '#Sd.#', '#####']);
    expect(previewMove(charge, 'right')).toMatchObject({ valid: true, parity: 1, willCharge: true });

    const exitFloor = makeFloor(['#######', '#Sa..E#', '#######']);
    // After shard pickup: S(1,1) -> shard(2,1) -> floor(3,1) -> floor(4,1); next right enters exit at (5,1).
    const state = play(makeRun(exitFloor), ['right', 'right', 'right']).state;
    expect(previewMove(state.floor, 'right')).toMatchObject({ valid: true, clearsFloor: true });
  });
});

describe('advancing floors', () => {
  it('generates the next floor, heals one integrity, and refills flips', () => {
    const floor = makeFloor(['#####', '#SaE#', '#####'], { index: 1 });
    const run = makeRun(floor, { phase: 'floorClear', floorNumber: 1, score: 500 });
    run.floor.player.integrity = 2;
    run.floor.player.flips = 1;

    const result = advanceFloor(run);
    expect(result.events).toEqual([]);
    expect(result.state.phase).toBe('playing');
    expect(result.state.floorNumber).toBe(2);
    expect(result.state.floor.index).toBe(2);
    expect(result.state.floor.player).toMatchObject({
      parity: 0,
      integrity: 3,
      maxIntegrity: BALANCE.maxIntegrity,
      flips: BALANCE.startFlips,
    });
    expect(result.state.score).toBe(500);
    expect(result.state.shardsAvailable).toBe(run.shardsAvailable + result.state.floor.shardsTotal);
    expect(result.state.motesAvailable).toBe(run.motesAvailable + result.state.floor.motesTotal);
  });

  it('does not heal beyond max integrity', () => {
    const floor = makeFloor(['#####', '#SaE#', '#####'], { index: 1 });
    const run = makeRun(floor, { phase: 'floorClear', floorNumber: 1 });
    expect(run.floor.player.integrity).toBe(BALANCE.maxIntegrity);
    const result = advanceFloor(run);
    expect(result.state.floor.player.integrity).toBe(BALANCE.maxIntegrity);
  });

  it('wins a daily run after the final floor and awards an integrity bonus', () => {
    const floor = makeFloor(['#####', '#SaE#', '#####'], { index: 6 });
    const run = makeRun(floor, {
      mode: 'daily',
      dayKey: '2026-12-19',
      targetFloors: 6,
      floorNumber: 6,
      phase: 'floorClear',
      score: 1000,
    });
    run.floor.player.integrity = 3;

    const won = advanceFloor(run);
    expect(won.state.phase).toBe('won');
    expect(won.state.score).toBe(1000 + 3 * BALANCE.score.winIntegrityBonus);
    expect(won.events).toEqual([{ type: 'win', floor: 6, bonus: 3 * BALANCE.score.winIntegrityBonus }]);

    const after = applyAction(won.state, 'right');
    expect(after.state).toBe(won.state);
    expect(after.events).toEqual([]);
    expect(advanceFloor(won.state).state).toBe(won.state);
  });

  it('continues a daily run before the final floor', () => {
    const floor = makeFloor(['#####', '#SaE#', '#####'], { index: 5 });
    const run = makeRun(floor, {
      mode: 'daily',
      dayKey: '2026-12-19',
      targetFloors: 6,
      floorNumber: 5,
      phase: 'floorClear',
    });
    const next = advanceFloor(run);
    expect(next.state.phase).toBe('playing');
    expect(next.state.floorNumber).toBe(6);
  });

  it('only advances when a floor is cleared', () => {
    const state = makeRun(makeFloor(['#####', '#SaE#', '#####']));
    expect(advanceFloor(state).state).toBe(state);
  });
});

describe('inter-floor modules', () => {
  const clearedFloor = (index = 1): ReturnType<typeof makeFloor> =>
    makeFloor(['#####', '#SaE#', '#####'], { index });

  function runOffering(target: ModuleId, overrides: Partial<RunState> = {}): RunState {
    for (let seed = 1; seed < 1000; seed += 1) {
      if (rollModuleChoices(seed, 1).includes(target)) {
        return makeRun(clearedFloor(), { seed, phase: 'floorClear', floorNumber: 1, ...overrides });
      }
    }
    throw new Error(`no seed offers ${target}`);
  }

  it('creates runs with no modules and an unused buffer', () => {
    const run = createRun({ mode: 'free', seed: 42 });
    expect(run.modules).toEqual([]);
    expect(run.bufferUsed).toBe(0);
  });

  it('records an offered module, resets the buffer, and keeps pulse flips on later floors', () => {
    const run = runOffering('pulse', { bufferUsed: 1 });
    const snapshot = structuredClone(run);

    const result = advanceFloor(run, 'pulse');
    expect(result.state.modules).toEqual(['pulse']);
    expect(result.state.floorNumber).toBe(2);
    expect(result.state.bufferUsed).toBe(0);
    expect(result.state.floor.player.flips).toBe(BALANCE.startFlips + 1);
    expect(run).toEqual(snapshot);

    const clearedNext: RunState = { ...result.state, phase: 'floorClear' };
    const following = advanceFloor(clearedNext);
    expect(following.state.floor.player.flips).toBe(BALANCE.startFlips + 1);
    expect(following.state.modules).toEqual(['pulse']);
  });

  it('ignores modules that were not offered', () => {
    const run = runOffering('pulse');
    const offered = rollModuleChoices(run.seed, run.floorNumber);
    const notOffered = MODULE_IDS.find((id) => !offered.includes(id))!;
    const result = advanceFloor(run, notOffered);
    expect(result.state.modules).toEqual([]);
    expect(result.state.floor.player.flips).toBe(BALANCE.startFlips);
  });

  it('ignores module choices on the final daily floor', () => {
    const run = makeRun(clearedFloor(6), {
      mode: 'daily',
      dayKey: '2026-12-19',
      targetFloors: 6,
      floorNumber: 6,
      phase: 'floorClear',
    });
    const result = advanceFloor(run, 'pulse');
    expect(result.state.phase).toBe('won');
    expect(result.state.modules).toEqual([]);
  });

  it('raises max integrity with stabilizer and heals up to the new cap', () => {
    const full = advanceFloor(runOffering('stabilizer'), 'stabilizer').state;
    expect(full.floor.player.maxIntegrity).toBe(BALANCE.maxIntegrity + 1);
    expect(full.floor.player.integrity).toBe(BALANCE.maxIntegrity + 1);

    const hurt = runOffering('stabilizer');
    hurt.floor.player.integrity = 2;
    const healed = advanceFloor(hurt, 'stabilizer').state;
    expect(healed.floor.player.maxIntegrity).toBe(BALANCE.maxIntegrity + 1);
    expect(healed.floor.player.integrity).toBe(3);
  });

  it('stacks pulse and stabilizer across floors', () => {
    const run = runOffering('stabilizer', { modules: ['pulse', 'pulse'] });
    const result = advanceFloor(run, 'stabilizer');
    expect(result.state.modules).toEqual(['pulse', 'pulse', 'stabilizer']);
    expect(result.state.floor.player.flips).toBe(BALANCE.startFlips + 2);
    expect(result.state.floor.player.maxIntegrity).toBe(BALANCE.maxIntegrity + 1);
  });

  it('adds extra score for motes with data greed', () => {
    const floor = makeFloor(['#####', '#Sm.#', '#####']);
    const single = applyAction(makeRun(floor, { modules: ['greedy'] }), 'right');
    expect(single.state.score).toBe(BALANCE.score.mote + 10);
    expect(single.events).toContainEqual({
      type: 'mote',
      pos: { x: 2, y: 1 },
      value: BALANCE.score.mote + 10,
    });

    const stacked = applyAction(makeRun(floor, { modules: ['greedy', 'greedy'] }), 'right');
    expect(stacked.state.score).toBe(BALANCE.score.mote + 20);
  });

  it('adds extra score for kills with hunter protocol', () => {
    const floor = makeFloor(['#####', '#Sg.#', '#####']);
    const single = play(makeRun(floor, { modules: ['hunter'] }), ['wait', 'right']);
    expect(single.state.kills).toBe(1);
    expect(single.state.score).toBe(BALANCE.score.kill + 20);

    const stacked = play(makeRun(floor, { modules: ['hunter', 'hunter'] }), ['wait', 'right']);
    expect(stacked.state.score).toBe(BALANCE.score.kill + 40);
  });

  it('grants extra flips when charging capacitors with overclock coil', () => {
    const floor = makeFloor(['#######', '#Sdc.E#', '#######']);
    const plain = play(makeRun(floor), ['right', 'right']);
    expect(plain.state.capacitorsCharged).toBe(2);
    expect(plain.state.floor.player.flips).toBe(BALANCE.startFlips);

    const single = play(makeRun(floor, { modules: ['overclock'] }), ['right', 'right']);
    expect(single.state.floor.player.flips).toBe(BALANCE.startFlips + 2);

    const stacked = play(makeRun(floor, { modules: ['overclock', 'overclock'] }), ['right', 'right']);
    expect(stacked.state.floor.player.flips).toBe(BALANCE.startFlips + 4);

    const revisit = play(single.state, ['left']);
    expect(revisit.state.floor.player.flips).toBe(BALANCE.startFlips + 2);
  });

  it('grants extra flips when destroying enemies with resonator', () => {
    // Wait between the two parity-1 glitches so the second one cannot close in and attack.
    const floor = makeFloor(['#######', '#Sh.h.#', '#######']);
    const actions: Action[] = ['right', 'wait', 'right'];
    const plain = play(makeRun(floor), actions);
    expect(plain.state.kills).toBe(2);
    expect(plain.state.floor.player.flips).toBe(BALANCE.startFlips - 1);

    const single = play(makeRun(floor, { modules: ['resonator'] }), actions);
    expect(single.state.kills).toBe(2);
    expect(single.state.floor.player.flips).toBe(BALANCE.startFlips + 1);

    const stacked = play(makeRun(floor, { modules: ['resonator', 'resonator'] }), actions);
    expect(stacked.state.floor.player.flips).toBe(BALANCE.startFlips + 3);

    // Non-kill moves do not grant flips.
    const afterKills = play(single.state, ['wait']);
    expect(afterKills.state.floor.player.flips).toBe(BALANCE.startFlips);
  });

  it('converts unused flips into bonus points on floor clear with salvage cell', () => {
    const floor = makeFloor(['#####', '#SaE#', '#####']);
    const plain = play(makeRun(floor), ['right', 'right']);
    expect(plain.state.phase).toBe('floorClear');
    expect(plain.state.score).toBe(BALANCE.score.shard + BALANCE.score.floorClearPerFloor);

    const salvaged = play(makeRun(floor, { modules: ['salvage'] }), ['right', 'right']);
    expect(salvaged.state.floor.player.flips).toBe(BALANCE.startFlips);
    expect(salvaged.state.score).toBe(
      BALANCE.score.shard + BALANCE.score.floorClearPerFloor + BALANCE.startFlips * 30,
    );
    expect(salvaged.events.at(-1)).toEqual({
      type: 'floorClear',
      floor: 1,
      bonus: BALANCE.score.floorClearPerFloor + BALANCE.startFlips * 30,
    });

    const spent = play(makeRun(floor, { modules: ['salvage'] }), ['wait', 'right', 'right']);
    expect(spent.state.floor.player.flips).toBe(BALANCE.startFlips - 1);
    expect(spent.state.score).toBe(
      BALANCE.score.shard + BALANCE.score.floorClearPerFloor + (BALANCE.startFlips - 1) * 30,
    );

    const stacked = play(makeRun(floor, { modules: ['salvage', 'salvage'] }), ['right', 'right']);
    expect(stacked.state.score).toBe(
      BALANCE.score.shard +
        BALANCE.score.floorClearPerFloor +
        BALANCE.startFlips * 2 * BALANCE.modules.salvageFlipBonus,
    );
  });

  it('absorbs the first static hit of a floor with buffer core, then takes damage normally', () => {
    const floor = makeFloor(['######', '#Sy.E#', '######']);
    const first = applyAction(makeRun(floor, { modules: ['buffer'] }), 'right');
    expect(first.state.floor.player.integrity).toBe(BALANCE.startIntegrity);
    expect(first.state.integrityLost).toBe(0);
    expect(first.state.bufferUsed).toBe(1);
    expect(first.events).toContainEqual({ type: 'absorbed', pos: { x: 2, y: 1 }, source: 'static' });
    expect(first.events.some((event) => event.type === 'hurt')).toBe(false);

    const second = play(first.state, ['left', 'right']);
    expect(second.state.floor.player.integrity).toBe(BALANCE.startIntegrity - 1);
    expect(second.state.integrityLost).toBe(1);
    expect(second.events).toContainEqual({
      type: 'hurt',
      pos: { x: 2, y: 1 },
      amount: 1,
      source: 'static',
      remaining: BALANCE.startIntegrity - 1,
    });
    expect(second.events.some((event) => event.type === 'absorbed')).toBe(false);
  });

  it('stacks buffer core so each copy absorbs one more hit per floor', () => {
    const floor = makeFloor(['#######', '#Syx.E#', '#######']);
    const run = makeRun(floor, { modules: ['buffer', 'buffer'] });

    const first = applyAction(run, 'right');
    expect(first.state.floor.player.integrity).toBe(BALANCE.startIntegrity);
    expect(first.state.bufferUsed).toBe(1);
    expect(first.events).toContainEqual({ type: 'absorbed', pos: { x: 2, y: 1 }, source: 'static' });

    const second = applyAction(first.state, 'right');
    expect(second.state.floor.player.integrity).toBe(BALANCE.startIntegrity);
    expect(second.state.bufferUsed).toBe(2);
    expect(second.events).toContainEqual({ type: 'absorbed', pos: { x: 3, y: 1 }, source: 'static' });

    const third = applyAction(second.state, 'left');
    expect(third.state.floor.player.integrity).toBe(BALANCE.startIntegrity - 1);
    expect(third.state.bufferUsed).toBe(2);
    expect(third.events).toContainEqual({
      type: 'hurt',
      pos: { x: 2, y: 1 },
      amount: 1,
      source: 'static',
      remaining: BALANCE.startIntegrity - 1,
    });
    expect(third.events.some((event) => event.type === 'absorbed')).toBe(false);
  });

  it('absorbs a glitch hit with buffer core and can prevent a lethal first hit', () => {
    const floor = makeFloor(['#####', '#Sh.#', '#####'], { integrity: 1, flips: 5 });
    const hit = applyAction(makeRun(floor, { modules: ['buffer'] }), 'wait');
    expect(hit.state.floor.player.integrity).toBe(1);
    expect(hit.state.phase).toBe('playing');
    expect(hit.state.bufferUsed).toBe(1);
    expect(hit.events).toContainEqual({ type: 'absorbed', pos: { x: 1, y: 1 }, source: 'glitch' });
    expect(hit.events.some((event) => event.type === 'hurt')).toBe(false);

    const later = play(hit.state, ['wait', 'wait']);
    expect(later.state.floor.player.integrity).toBe(0);
    expect(later.state.phase).toBe('gameOver');
    expect(later.events.at(-1)).toEqual({ type: 'gameOver', floor: 1 });
  });

  it('does not absorb damage without buffer core', () => {
    const floor = makeFloor(['######', '#Sy.E#', '######']);
    const hit = applyAction(makeRun(floor), 'right');
    expect(hit.state.floor.player.integrity).toBe(BALANCE.startIntegrity - 1);
    expect(hit.state.bufferUsed).toBe(0);
    expect(hit.events.some((event) => event.type === 'absorbed')).toBe(false);
  });

  it('resets the buffer between floors', () => {
    const run = makeRun(clearedFloor(1), {
      phase: 'floorClear',
      floorNumber: 1,
      modules: ['buffer', 'buffer'],
      bufferUsed: 2,
    });
    const next = advanceFloor(run).state;
    expect(next.bufferUsed).toBe(0);
  });
});

describe('sentinels', () => {
  it('checks line of sight along rows and columns, blocked only by walls and gates', () => {
    const clear = makeFloor(['#######', '#S.c.t#', '#######']);
    expect(hasLineOfSight(clear, { x: 1, y: 1 }, { x: 5, y: 1 })).toBe(true);
    expect(hasLineOfSight(clear, { x: 2, y: 1 }, { x: 2, y: 1 })).toBe(false);

    const diagonal = makeFloor(['#####', '#S..#', '#...#', '#..t#', '#####']);
    expect(hasLineOfSight(diagonal, { x: 1, y: 1 }, { x: 3, y: 3 })).toBe(false);

    const gateBlocked = makeFloor(['#######', '#S.0.t#', '#######']);
    expect(hasLineOfSight(gateBlocked, { x: 1, y: 1 }, { x: 5, y: 1 })).toBe(false);

    const wallBlocked = makeFloor(['#######', '#S.#.t#', '#######']);
    expect(hasLineOfSight(wallBlocked, { x: 1, y: 1 }, { x: 5, y: 1 })).toBe(false);

    const column = makeFloor(['####', '#S.#', '#t.#', '####']);
    expect(hasLineOfSight(column, { x: 1, y: 1 }, { x: 1, y: 2 })).toBe(true);
  });

  it('shoots along an open row when player parity matches, and stays put', () => {
    const floor = makeFloor(['#S..t#']);
    const state = makeRun(floor);
    const hit = applyAction(state, 'wait');
    expect(hit.state.floor.player.parity).toBe(1);
    expect(hit.state.floor.player.integrity).toBe(3);
    expect(hit.state.floor.enemies[0]!.pos).toEqual({ x: 4, y: 0 });
    expect(hit.events).toContainEqual({
      type: 'hurt',
      pos: { x: 1, y: 0 },
      amount: 1,
      source: 'sentinel',
      remaining: 3,
    });
  });

  it('does not shoot when player parity differs', () => {
    const floor = makeFloor(['#S..s#']);
    const waited = applyAction(makeRun(floor), 'wait');
    expect(waited.state.floor.player.parity).toBe(1);
    expect(waited.state.floor.player.integrity).toBe(4);
    expect(waited.events.some((event) => event.type === 'hurt')).toBe(false);

    const next = applyAction(waited.state, 'wait');
    expect(next.state.floor.player.parity).toBe(0);
    expect(next.state.floor.player.integrity).toBe(3);
    expect(next.events.some((event) => event.type === 'hurt' && event.source === 'sentinel')).toBe(true);
  });

  it('does not shoot through walls or gates, and ignores diagonal sentinels', () => {
    const wallBlocked = applyAction(makeRun(makeFloor(['#S.#t#'])), 'wait');
    expect(wallBlocked.state.floor.player.integrity).toBe(4);

    const gateBlocked = applyAction(makeRun(makeFloor(['#S.1t#'])), 'wait');
    expect(gateBlocked.state.floor.player.integrity).toBe(4);

    const diagonal = applyAction(makeRun(makeFloor(['####', '#S.#', '#.t#', '####'])), 'wait');
    expect(diagonal.state.floor.player.integrity).toBe(4);

    const column = applyAction(makeRun(makeFloor(['####', '#S.#', '#t.#', '####'])), 'wait');
    expect(column.state.floor.player.integrity).toBe(3);
  });

  it('is defeated by walking into it with matching parity for +50 points', () => {
    const floor = makeFloor(['#St.#']);
    const killed = applyAction(makeRun(floor), 'right');
    expect(killed.state.floor.player.pos).toEqual({ x: 2, y: 0 });
    expect(killed.state.floor.player.integrity).toBe(4);
    expect(killed.state.floor.enemies).toHaveLength(0);
    expect(killed.state.kills).toBe(1);
    expect(killed.state.score).toBe(BALANCE.score.sentinelKill);
    expect(killed.events.some((event) => event.type === 'enemyKilled')).toBe(true);
  });

  it('blocks a mismatched attack and receives the hunter protocol bonus', () => {
    const blocked = applyAction(makeRun(makeFloor(['#Ss.#'])), 'right');
    expect(blocked.events).toEqual([{ type: 'blocked', reason: 'enemy', dir: 'right' }]);

    const hunter = applyAction(makeRun(makeFloor(['#St.#']), { modules: ['hunter'] }), 'right');
    expect(hunter.state.score).toBe(BALANCE.score.sentinelKill + BALANCE.modules.hunterKillBonus);
  });

  it('lets buffer core absorb a sentinel shot once per floor', () => {
    const floor = makeFloor(['#S..t#'], { flips: 5 });
    const state = makeRun(floor, { modules: ['buffer'] });
    const absorbed = applyAction(state, 'wait');
    expect(absorbed.state.floor.player.integrity).toBe(4);
    expect(absorbed.state.bufferUsed).toBe(1);
    expect(absorbed.events).toContainEqual({ type: 'absorbed', pos: { x: 1, y: 0 }, source: 'sentinel' });

    const second = applyAction(applyAction(absorbed.state, 'wait').state, 'wait');
    expect(second.state.floor.player.integrity).toBe(3);
    expect(second.events.some((event) => event.type === 'hurt' && event.source === 'sentinel')).toBe(true);
  });
});

describe('floor log and per-floor stats', () => {
  it('records steps, collected motes, shards, and a clean integrity loss on floor clear', () => {
    const cleared = play(makeRun(makeFloor(['#SmaE#'])), ['right', 'right', 'right']).state;
    expect(cleared.phase).toBe('floorClear');
    expect(cleared.floor.integrityLost).toBe(0);
    expect(cleared.floorLog).toEqual([
      {
        floor: 1,
        steps: 3,
        integrityLost: 0,
        motesCollected: 1,
        motesTotal: 1,
        shardsCollected: 1,
        shardsTotal: 1,
      },
    ]);
  });

  it('tracks integrity lost inside the floor record', () => {
    const cleared = play(makeRun(makeFloor(['#SyaE#'])), ['right', 'right', 'right']).state;
    expect(cleared.phase).toBe('floorClear');
    expect(cleared.floor.player.integrity).toBe(3);
    expect(cleared.floor.integrityLost).toBe(1);
    expect(cleared.floorLog[0]).toMatchObject({ floor: 1, steps: 3, integrityLost: 1 });
  });

  it('does not count damage absorbed by buffer core as integrity lost', () => {
    const run = makeRun(makeFloor(['#SyaE#']), { modules: ['buffer'] });
    const cleared = play(run, ['right', 'right', 'right']).state;
    expect(cleared.floor.player.integrity).toBe(4);
    expect(cleared.integrityLost).toBe(0);
    expect(cleared.floorLog[0]).toMatchObject({ integrityLost: 0, steps: 3 });
  });

  it('keeps the floor log across floors and resets the per-floor counter', () => {
    const cleared = play(makeRun(makeFloor(['#SmaE#'])), ['right', 'right', 'right']).state;
    const next = advanceFloor(cleared).state;
    expect(next.floorLog).toHaveLength(1);
    expect(next.floorLog[0]!.floor).toBe(1);
    expect(next.floorNumber).toBe(2);
    expect(next.floor.integrityLost).toBe(0);
  });
});

describe('splitters', () => {
  it('stays put, never attacks, and blocks a mismatched attack', () => {
    const floor = makeFloor(['#####', '#Sq.#', '#####']);
    const waited = applyAction(makeRun(floor), 'wait');
    expect(waited.state.floor.player.parity).toBe(1);
    expect(waited.state.floor.player.integrity).toBe(4);
    expect(waited.state.floor.enemies[0]!.pos).toEqual({ x: 2, y: 1 });
    expect(waited.events.some((event) => event.type === 'hurt')).toBe(false);
    expect(waited.events.some((event) => event.type === 'enemyFizzle')).toBe(false);
    expect(waited.events.some((event) => event.type === 'enemyMove')).toBe(false);

    const mismatched = makeFloor(['#####', '#Sp.#', '#####']);
    const blocked = applyAction(makeRun(mismatched), 'right');
    expect(blocked.events).toEqual([{ type: 'blocked', reason: 'enemy', dir: 'right' }]);
  });

  it('splits into two opposite-parity glitches in fixed up/right order; children wait a turn', () => {
    const floor = makeFloor(['#####', '#...#', '#.q.#', '#.S.#', '#####']);
    const result = applyAction(makeRun(floor), 'up');

    expect(result.state.floor.player.pos).toEqual({ x: 2, y: 2 });
    expect(result.state.floor.player.parity).toBe(1);
    expect(result.state.kills).toBe(1);
    expect(result.state.score).toBe(BALANCE.score.splitterKill);
    expect(result.state.floor.enemies).toEqual([
      { id: 3001, kind: 'glitch', pos: { x: 2, y: 1 }, parity: 0 },
      { id: 3002, kind: 'glitch', pos: { x: 3, y: 2 }, parity: 1 },
    ]);
    expect(result.events).toContainEqual({
      type: 'enemiesSpawned',
      from: { x: 2, y: 2 },
      spawned: [
        { id: 3001, pos: { x: 2, y: 1 }, parity: 0 },
        { id: 3002, pos: { x: 3, y: 2 }, parity: 1 },
      ],
    });
    // The parity-1 child is adjacent to the parity-1 player, yet does not act on its spawn turn.
    expect(result.state.floor.player.integrity).toBe(4);

    // On the following turn both children act: the matching parity-0 glitch hits, the other fizzles.
    const next = applyAction(result.state, 'wait');
    expect(next.state.floor.player.parity).toBe(0);
    expect(next.state.floor.player.integrity).toBe(3);
    expect(next.events).toContainEqual({
      type: 'hurt',
      pos: { x: 2, y: 2 },
      amount: 1,
      source: 'glitch',
      remaining: 3,
    });
    expect(next.events.some((event) => event.type === 'enemyFizzle')).toBe(true);
  });

  it('skips walls and uses the player-vacated cell as the second slot', () => {
    const floor = makeFloor(['#####', '#.#.#', '#.q.#', '#.S.#', '#####']);
    const result = applyAction(makeRun(floor), 'up');
    expect(result.state.floor.enemies).toEqual([
      { id: 3001, kind: 'glitch', pos: { x: 3, y: 2 }, parity: 0 },
      { id: 3002, kind: 'glitch', pos: { x: 2, y: 3 }, parity: 1 },
    ]);
  });

  it('annihilates when no adjacent tile can host a child', () => {
    const floor = makeFloor(['#####', '#.#.#', '#1q1#', '#.1.#', '#.S.#', '#####']);
    const result = play(makeRun(floor), ['up', 'wait', 'up']);
    expect(result.state.floor.player.pos).toEqual({ x: 2, y: 2 });
    expect(result.state.floor.player.integrity).toBe(4);
    expect(result.state.kills).toBe(1);
    expect(result.state.score).toBe(BALANCE.score.splitterKill);
    expect(result.state.floor.enemies).toHaveLength(0);
    expect(result.events).toContainEqual({
      type: 'enemiesSpawned',
      from: { x: 2, y: 2 },
      spawned: [],
    });
  });

  it('spawns a single parity-0 child when only one slot is free, and applies the hunter bonus', () => {
    const floor = makeFloor(['#####', '#.#.#', '#1q1#', '#.S.#', '#####']);
    const result = applyAction(makeRun(floor, { modules: ['hunter'] }), 'up');
    expect(result.state.score).toBe(BALANCE.score.splitterKill + BALANCE.modules.hunterKillBonus);
    expect(result.state.floor.enemies).toEqual([
      { id: 3001, kind: 'glitch', pos: { x: 2, y: 3 }, parity: 0 },
    ]);
    expect(result.events).toContainEqual({
      type: 'enemiesSpawned',
      from: { x: 2, y: 2 },
      spawned: [{ id: 3001, pos: { x: 2, y: 3 }, parity: 0 }],
    });
  });

  it('never spawns onto gates, exits, other enemies, or walls', () => {
    // Splitter in a pocket: up/left walls, right gate, player below. Only the vacated cell is legal.
    const pocket = makeFloor(['#####', '#.#.#', '##q1#', '#.S.#', '#####']);
    const first = applyAction(makeRun(pocket), 'up');
    expect(first.state.floor.player.pos).toEqual({ x: 2, y: 2 });
    expect(first.state.floor.enemies).toEqual([{ id: 3001, kind: 'glitch', pos: { x: 2, y: 3 }, parity: 0 }]);

    // Exit directly above the splitter is skipped: only the vacated cell receives a child.
    const exitUp = makeFloor(['#####', '##E.#', '##q1#', '#.S.#', '#####']);
    const second = applyAction(makeRun(exitUp), 'up');
    expect(second.state.floor.enemies).toEqual([
      { id: 3001, kind: 'glitch', pos: { x: 2, y: 3 }, parity: 0 },
    ]);
  });
});

describe('phase portals', () => {
  it('teleports from an active entry to its paired exit and flips parity only once', () => {
    const floor = makeFloor(['#######', '#S2..3#', '#######'], { parity: 1 });
    const result = applyAction(makeRun(floor), 'right');

    expect(result.state.floor.player.pos).toEqual({ x: 5, y: 1 });
    expect(result.state.floor.player.parity).toBe(0);
    expect(result.state.steps).toBe(1);
    expect(result.state.floor.turn).toBe(1);
    expect(result.events).toEqual([
      { type: 'move', from: { x: 1, y: 1 }, to: { x: 2, y: 1 }, parity: 0 },
      { type: 'teleport', from: { x: 2, y: 1 }, to: { x: 5, y: 1 }, parity: 0, pairId: 1 },
    ]);

    // The exit door is an ordinary safe landing tile.
    const steppedOff = applyAction(result.state, 'left');
    expect(steppedOff.state.floor.player.pos).toEqual({ x: 4, y: 1 });
    expect(steppedOff.state.floor.player.parity).toBe(1);
    expect(steppedOff.events.some((event) => event.type === 'teleport')).toBe(false);
  });

  it('keeps a mismatched entry closed; waiting on it can open and teleport', () => {
    const floor = makeFloor(['#######', '#S2..3#', '#######']);
    expect(previewMove(floor, 'right')).toMatchObject({ valid: true, teleports: false });

    const mismatch = applyAction(makeRun(floor), 'right');
    expect(mismatch.state.floor.player.pos).toEqual({ x: 2, y: 1 });
    expect(mismatch.state.floor.player.parity).toBe(1);
    expect(mismatch.events.some((event) => event.type === 'teleport')).toBe(false);

    const waited = applyAction(mismatch.state, 'wait');
    expect(waited.state.floor.player.pos).toEqual({ x: 5, y: 1 });
    expect(waited.state.floor.player.parity).toBe(0);
    expect(waited.state.floor.player.flips).toBe(BALANCE.startFlips - 1);
    expect(waited.events).toEqual([
      { type: 'wait', parity: 0 },
      { type: 'teleport', from: { x: 2, y: 1 }, to: { x: 5, y: 1 }, parity: 0, pairId: 1 },
    ]);
  });

  it('exposes the paired destination in move previews', () => {
    const floor = makeFloor(['#######', '#S2..3#', '#######'], { parity: 1 });
    expect(previewMove(floor, 'right')).toMatchObject({
      valid: true,
      to: { x: 2, y: 1 },
      teleports: true,
      teleportTo: { x: 5, y: 1 },
    });
    expect(getValidDirections(makeRun(floor))).toEqual(['right']);
  });

  it('routes each pair to its own exit', () => {
    const floor = makeFloor(['#######', '#S4..5#', '#.2.3.#', '#######'], { parity: 1 });
    const result = applyAction(makeRun(floor), 'right');
    expect(result.state.floor.player.pos).toEqual({ x: 5, y: 1 });
    expect(result.events).toContainEqual({
      type: 'teleport',
      from: { x: 2, y: 1 },
      to: { x: 5, y: 1 },
      parity: 0,
      pairId: 2,
    });
  });

  it('cancels the teleport when an enemy occupies the paired exit', () => {
    const floor = makeFloor(['#######', '#S2..3#', '#######'], { parity: 1 });
    floor.enemies.push({ id: 9000, kind: 'splitter', pos: { x: 5, y: 1 }, parity: 0 });
    expect(previewMove(floor, 'right')).toMatchObject({ valid: true, teleports: false });

    const result = applyAction(makeRun(floor), 'right');
    expect(result.state.floor.player.pos).toEqual({ x: 2, y: 1 });
    expect(result.state.floor.player.parity).toBe(0);
    expect(result.events.some((event) => event.type === 'teleport')).toBe(false);
  });

  it('treats an entry without a paired exit as an ordinary tile', () => {
    const floor = makeFloor(['######', '#S2.E#', '######'], { parity: 1 });
    expect(previewMove(floor, 'right')).toMatchObject({ valid: true, teleports: false });
    const result = applyAction(makeRun(floor), 'right');
    expect(result.state.floor.player.pos).toEqual({ x: 2, y: 1 });
    expect(result.events.some((event) => event.type === 'teleport')).toBe(false);
  });

  it('never lets splitter children spawn onto portal tiles', () => {
    const floor = makeFloor(['#####', '#.2.#', '#.q.#', '#.S.#', '#####']);
    const result = applyAction(makeRun(floor), 'up');
    expect(result.state.floor.enemies).toEqual([
      { id: 3001, kind: 'glitch', pos: { x: 3, y: 2 }, parity: 0 },
      { id: 3002, kind: 'glitch', pos: { x: 2, y: 3 }, parity: 1 },
    ]);
  });
});

describe('phase mirrors', () => {
  it('cancels the parity flip on landing and exposes willInvert in previews', () => {
    const floor = makeFloor(['#######', '#Si1.E#', '#a....#', '#.....#', '#######']);
    const state = makeRun(floor);
    const preview = previewMove(floor, 'right');
    expect(preview).toMatchObject({ valid: true, parity: 1, willInvert: true });

    const landed = applyAction(state, 'right');
    expect(landed.state.floor.player.pos).toEqual({ x: 2, y: 1 });
    expect(landed.state.floor.player.parity).toBe(0);
    expect(landed.events).toContainEqual({ type: 'inverted', pos: { x: 2, y: 1 }, parity: 0 });

    // With the flip mirrored away, the next landing parity is 1 and the gate-1 corridor opens.
    const through = applyAction(landed.state, 'right');
    expect(through.state.floor.player.pos).toEqual({ x: 3, y: 1 });
    expect(through.state.floor.player.parity).toBe(1);

    const plain = makeFloor(['#######', '#S.1.E#', '#a....#', '#.....#', '#######']);
    const plainStep = applyAction(makeRun(plain), 'right');
    expect(plainStep.state.floor.player.parity).toBe(1);
    const blocked = applyAction(plainStep.state, 'right');
    expect(blocked.events[0]).toMatchObject({ type: 'blocked', reason: 'gate', dir: 'right' });
  });

  it('cancels in-place flips on a mirror while still spending a flip', () => {
    const floor = makeFloor(['#######', '#Si.E.#', '#.....#', '#.....#', '#######']);
    const landed = applyAction(makeRun(floor), 'right').state;
    expect(landed.floor.player.parity).toBe(0);

    const waited = applyAction(landed, 'wait');
    expect(waited.state.floor.player.parity).toBe(0);
    expect(waited.state.floor.player.flips).toBe(BALANCE.startFlips - 1);
    expect(waited.state.steps).toBe(2);
    expect(waited.events).toContainEqual({ type: 'wait', parity: 1 });
    expect(waited.events).toContainEqual({ type: 'inverted', pos: { x: 2, y: 1 }, parity: 0 });
  });

  it('resolves the enemy phase with the post-mirror parity', () => {
    const floor = makeFloor(['#######', '#Si..s#', '#a....#', '#.....#', '#######']);
    const result = applyAction(makeRun(floor), 'right');
    expect(result.state.floor.player.parity).toBe(0);
    expect(result.state.floor.player.integrity).toBe(BALANCE.startIntegrity - 1);
    expect(result.events).toContainEqual({
      type: 'hurt',
      pos: { x: 2, y: 1 },
      amount: 1,
      source: 'sentinel',
      remaining: BALANCE.startIntegrity - 1,
    });
  });
});

describe('pressure plates and linked shutters', () => {
  it('blocks movement and sight through a closed shutter', () => {
    const floor = makeFloor(['######', '#SK.E#', '######']);
    const state = makeRun(floor);
    expect(previewMove(floor, 'right')).toMatchObject({ valid: false, reason: 'shutter' });
    const blocked = applyAction(state, 'right');
    expect(blocked.state).toBe(state);
    expect(blocked.events).toEqual([{ type: 'blocked', reason: 'shutter', dir: 'right' }]);
    expect(state.steps).toBe(0);

    const corridor = makeFloor(['#######', '#S.K.E#', '#######']);
    expect(hasLineOfSight(corridor, { x: 1, y: 1 }, { x: 5, y: 1 })).toBe(false);
  });

  it('presses a plate once and opens every shutter sharing its link id', () => {
    const floor = makeFloor(['#########', '#SLK.MN.#', '#.K...E.#', '#########']);
    const step = applyAction(makeRun(floor), 'right');
    expect(step.state.floor.player.pos).toEqual({ x: 2, y: 1 });
    expect(step.state.floor.tiles[1 * 9 + 2]).toMatchObject({ type: 'plate', pressed: true });
    expect(step.state.floor.tiles[1 * 9 + 3]).toMatchObject({ type: 'shutter', linkId: 1, open: true });
    expect(step.state.floor.tiles[2 * 9 + 2]).toMatchObject({ type: 'shutter', linkId: 1, open: true });
    expect(step.state.floor.tiles[1 * 9 + 6]).toMatchObject({ type: 'shutter', linkId: 2, open: false });
    expect(step.events).toContainEqual({
      type: 'platePressed',
      pos: { x: 2, y: 1 },
      linkId: 1,
      opened: [
        { x: 3, y: 1 },
        { x: 2, y: 2 },
      ],
    });

    const through = applyAction(step.state, 'right');
    expect(through.state.floor.player.pos).toEqual({ x: 3, y: 1 });
    expect(through.events.some((event) => event.type === 'platePressed')).toBe(false);

    const back = applyAction(through.state, 'left');
    expect(back.state.floor.player.pos).toEqual({ x: 2, y: 1 });
    expect(back.state.floor.tiles[1 * 9 + 2]).toMatchObject({ pressed: true });
    expect(back.events.some((event) => event.type === 'platePressed')).toBe(false);
  });

  it('exposes plate presses and link ids in move previews', () => {
    const floor = makeFloor(['#######', '#SLK.E#', '#######']);
    expect(previewMove(floor, 'right')).toMatchObject({
      valid: true,
      pressesPlate: true,
      opensLinkId: 1,
    });
    const pressed = applyAction(makeRun(floor), 'right').state;
    expect(previewMove(pressed.floor, 'right')).toMatchObject({
      valid: true,
      pressesPlate: false,
    });
    expect(previewMove(pressed.floor, 'right').opensLinkId).toBeUndefined();

    const back = applyAction(pressed, 'left');
    expect(back.state.floor.player.pos).toEqual({ x: 1, y: 1 });
    const previewPressedPlate = previewMove(back.state.floor, 'right');
    expect(previewPressedPlate).toMatchObject({ valid: true, pressesPlate: false });
    expect(previewPressedPlate.opensLinkId).toBeUndefined();
  });

  it('presses an unpressed plate when waiting on it', () => {
    const floor = makeFloor(['#######', '#S.K.E#', '#######']);
    floor.tiles[1 * 7 + 1] = { type: 'plate', linkId: 1, pressed: false };
    const waited = applyAction(makeRun(floor), 'wait');
    expect(waited.state.floor.tiles[1 * 7 + 1]).toMatchObject({ type: 'plate', pressed: true });
    expect(waited.state.floor.tiles[1 * 7 + 3]).toMatchObject({ type: 'shutter', open: true });
    expect(waited.events).toContainEqual({
      type: 'platePressed',
      pos: { x: 1, y: 1 },
      linkId: 1,
      opened: [{ x: 3, y: 1 }],
    });
    const again = applyAction(waited.state, 'wait');
    expect(again.events.some((event) => event.type === 'platePressed')).toBe(false);
  });

  it('reports an empty opening list when a plate has no linked shutters', () => {
    const floor = makeFloor(['########', '#SL.N.E#', '########']);
    const result = applyAction(makeRun(floor), 'right');
    expect(result.state.floor.tiles[1 * 8 + 2]).toMatchObject({ type: 'plate', pressed: true });
    expect(result.state.floor.tiles[1 * 8 + 4]).toMatchObject({
      type: 'shutter',
      linkId: 2,
      open: false,
    });
    expect(result.events).toContainEqual({
      type: 'platePressed',
      pos: { x: 2, y: 1 },
      linkId: 1,
      opened: [],
    });
  });

  it('blocks sentinel sight through a closed shutter and fires through an open one', () => {
    const closed = makeFloor(['#######', '#t.K.S#', '#######']);
    expect(hasLineOfSight(closed, { x: 1, y: 1 }, { x: 5, y: 1 })).toBe(false);
    const open = makeFloor(['#######', '#t.k.S#', '#######']);
    expect(hasLineOfSight(open, { x: 1, y: 1 }, { x: 5, y: 1 })).toBe(true);

    const blocked = applyAction(makeRun(closed), 'wait');
    expect(blocked.events.some((event) => event.type === 'hurt' && event.source === 'sentinel')).toBe(false);
    const hit = applyAction(makeRun(open), 'wait');
    expect(hit.events).toContainEqual({
      type: 'hurt',
      pos: { x: 5, y: 1 },
      amount: 1,
      source: 'sentinel',
      remaining: 3,
    });
  });

  it('blocks glitches with a closed shutter and lets them pass an open one', () => {
    const closed = makeFloor(['#######', '#S.K.g#', '#######']);
    const stuck = applyAction(makeRun(closed), 'wait');
    expect(stuck.state.floor.enemies[0]!.pos).toEqual({ x: 5, y: 1 });

    const open = makeFloor(['#######', '#S.k.g#', '#######']);
    const moved = applyAction(makeRun(open), 'wait');
    expect(moved.state.floor.enemies[0]!.pos).toEqual({ x: 4, y: 1 });
  });

  it('never lets splitter children spawn onto linked shutters', () => {
    const floor = makeFloor(['#####', '#.K.#', '#.q.#', '#.S.#', '#####']);
    const result = applyAction(makeRun(floor), 'up');
    expect(result.state.floor.enemies).toEqual([
      { id: 3001, kind: 'glitch', pos: { x: 3, y: 2 }, parity: 0 },
      { id: 3002, kind: 'glitch', pos: { x: 2, y: 3 }, parity: 1 },
    ]);
  });
});

describe('daily run creation', () => {
  it('creates a playable daily run with shared counters', () => {
    const run: RunState = createRun({ mode: 'daily', dayKey: '2026-12-19' });
    expect(run.phase).toBe('playing');
    expect(run.floorNumber).toBe(1);
    expect(run.shardsAvailable).toBe(run.floor.shardsTotal);
    expect(run.motesAvailable).toBe(run.floor.motesTotal);
    expect(run.floor.player.flips).toBe(BALANCE.startFlips);
  });
});
