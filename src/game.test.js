import assert from "node:assert/strict";
import { LEVELS } from "./levels.js";
import {
  createGameState,
  setPeriod,
  runSimulation,
  starRating,
  goToLevel,
  hasNextLevel,
} from "./game.js";

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`ok - ${name}`);
}

check("new game state defaults every tunable body to its first period option", () => {
  const state = createGameState(0);
  const cobalt = state.level.bodies.find((b) => b.id === "cobalt");
  assert.equal(state.selectedPeriods.cobalt, cobalt.periodOptions[0]);
  assert.equal(state.status, "setup");
});

check("setPeriod rejects a period not in the body's menu", () => {
  let state = createGameState(0);
  const before = state.selectedPeriods.cobalt;
  state = setPeriod(state, "cobalt", 999);
  assert.equal(state.selectedPeriods.cobalt, before);
});

check("setPeriod accepts a valid option and resets status to setup", () => {
  let state = createGameState(0);
  state = setPeriod(state, "cobalt", 12);
  assert.equal(state.selectedPeriods.cobalt, 12);
  assert.equal(state.status, "setup");
});

check("level 1 is solvable: period 12 hits the tick-6 target exactly", () => {
  let state = createGameState(0);
  state = setPeriod(state, "cobalt", 12);
  state = runSimulation(state);
  assert.equal(state.status, "won");
  assert.equal(state.resultTick, 6);
  assert.equal(starRating(state), 3);
});

check("level 1: a wrong period does not win", () => {
  let state = createGameState(0);
  state = setPeriod(state, "cobalt", 3); // angle@tick6 = 0, not 180
  state = runSimulation(state);
  assert.equal(state.status, "searched-no-win");
  assert.equal(state.resultTick, null);
  assert.equal(starRating(state), 0);
});

check("star rating drops with more attempts, but only once won", () => {
  let state = createGameState(0);
  state = setPeriod(state, "cobalt", 3);
  state = runSimulation(state); // attempt 1, miss
  state = setPeriod(state, "cobalt", 8);
  state = runSimulation(state); // attempt 2, still a miss (angle@tick6 = 270)
  state = setPeriod(state, "cobalt", 12);
  state = runSimulation(state); // attempt 3, hit
  assert.equal(state.status, "won");
  assert.equal(state.attempts, 3);
  assert.equal(starRating(state), 1);
});

check("no level is solved by its own defaults — the player must actually change at least one period", () => {
  for (let i = 0; i < LEVELS.length; i++) {
    const state = createGameState(i);
    const result = runSimulation(state);
    assert.notEqual(
      result.status,
      "won",
      `level ${i + 1} ("${state.level.name}") is solved by its default periods with zero player input — the puzzle is a no-op`
    );
  }
});

check("no multi-body level is solved by a blind uniform-index heuristic (always-first, always-last, always-second option)", () => {
  // A player who never reasons about the *cross-body* geometry, and just
  // picks the same relative menu slot for every dial, should not be able to
  // clear a level. Only meaningful with 2+ tunable bodies — with a single
  // dial there's no cross-body coordination to blindly ignore, just a plain
  // guess, which single-dial levels are already designed to allow sometimes.
  for (let i = 0; i < LEVELS.length; i++) {
    const level = LEVELS[i];
    const tunable = level.bodies.filter((b) => b.periodOptions);
    if (tunable.length < 2) continue;
    const heuristics = { first: 0, last: -1, second: 1 };
    for (const [name, indexOffset] of Object.entries(heuristics)) {
      let state = createGameState(i);
      let skip = false;
      for (const body of tunable) {
        const options = body.periodOptions;
        const index = indexOffset === -1 ? options.length - 1 : indexOffset;
        if (index >= options.length) { skip = true; break; }
        state = setPeriod(state, body.id, options[index]);
      }
      if (skip) continue;
      const result = runSimulation(state);
      assert.notEqual(
        result.status,
        "won",
        `level ${i + 1} ("${level.name}") is solved by the "${name}" blind heuristic (same menu slot for every dial)`
      );
    }
  }
});

check("no multi-body level is solved by a blind uniform-VALUE heuristic (always the numerically smallest/largest period, regardless of menu order)", () => {
  // A distinct blind strategy from the index-based one above: a player
  // reading the displayed numbers (not menu position) and always dialing to
  // the smallest or largest visible number for every body. Menu order
  // shouldn't matter to this check, only the numeric values themselves.
  for (let i = 0; i < LEVELS.length; i++) {
    const level = LEVELS[i];
    const tunable = level.bodies.filter((b) => b.periodOptions);
    if (tunable.length < 2) continue;
    for (const pick of ["smallest", "largest"]) {
      let state = createGameState(i);
      for (const body of tunable) {
        const sorted = [...body.periodOptions].sort((a, b) => a - b);
        const value = pick === "smallest" ? sorted[0] : sorted[sorted.length - 1];
        state = setPeriod(state, body.id, value);
      }
      const result = runSimulation(state);
      assert.notEqual(
        result.status,
        "won",
        `level ${i + 1} ("${level.name}") is solved by always picking the ${pick} numeric period for every dial`
      );
    }
  }
});

check("every level ships at least one solvable period combination (brute-forced from its own menus)", () => {
  for (let i = 0; i < LEVELS.length; i++) {
    const level = LEVELS[i];
    const tunable = level.bodies.filter((b) => b.periodOptions);

    function tryCombos(index, state) {
      if (index === tunable.length) {
        const result = runSimulation(state);
        return result.status === "won";
      }
      const body = tunable[index];
      for (const period of body.periodOptions) {
        const next = setPeriod(state, body.id, period);
        if (tryCombos(index + 1, next)) return true;
      }
      return false;
    }

    const solvable = tryCombos(0, createGameState(i));
    assert.ok(solvable, `level ${i + 1} ("${level.name}") has no solvable period combination in its own menus`);
  }
});

check("runSimulation is a no-op read of the current periods, not stateful — rerunning with the same periods gives the same result", () => {
  let state = createGameState(1);
  state = setPeriod(state, "ember", 4);
  state = setPeriod(state, "umbra", 6);
  const first = runSimulation(state);
  const second = runSimulation({ ...state, attempts: 0 });
  assert.equal(first.status, second.status);
  assert.equal(first.resultTick, second.resultTick);
});

check("goToLevel resets to a fresh setup state; hasNextLevel is correct at the boundary", () => {
  let state = createGameState(0);
  state = setPeriod(state, "cobalt", 12);
  state = runSimulation(state);
  assert.equal(state.status, "won");

  const next = goToLevel(1);
  assert.equal(next.status, "setup");
  assert.equal(next.attempts, 0);

  assert.equal(hasNextLevel(LEVELS.length - 2), true);
  assert.equal(hasNextLevel(LEVELS.length - 1), false);
  assert.equal(goToLevel(LEVELS.length), null);
  assert.equal(goToLevel(-1), null);
});

console.log(`\n${passed} game.js assertions passed`);
