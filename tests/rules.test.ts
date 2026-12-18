import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/core/balance';
import {
  advanceFloor,
  applyAction,
  createRun,
  getValidDirections,
  previewMove,
} from '../src/core/rules';
import type { RunState } from '../src/core/types';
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
    expect(won.events).toEqual([
      { type: 'win', floor: 6, bonus: 3 * BALANCE.score.winIntegrityBonus },
    ]);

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
