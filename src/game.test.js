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

// Comprehensive guard against blind, non-reasoning strategies. Three rounds
// of review kept finding a NEW way to "solve" a level without any real
// cross-body geometric reasoning — index diagonals, value ranks, divisor-of-
// tick filters, all-dials-equal — so this consolidates every pattern found
// (plus a fully general check) into one place instead of the piecemeal
// per-heuristic tests that kept missing the next one.
function bruteForceWinners(levelIndex) {
  const level = LEVELS[levelIndex];
  const tunable = level.bodies.filter((b) => b.periodOptions);
  const ids = tunable.map((b) => b.id);
  const winners = [];
  function go(index, picks) {
    if (index === tunable.length) {
      let state = createGameState(levelIndex);
      for (const id of ids) state = setPeriod(state, id, picks[id]);
      if (runSimulation(state).status === "won") winners.push({ ...picks });
      return;
    }
    const body = tunable[index];
    for (const period of body.periodOptions) {
      go(index + 1, { ...picks, [body.id]: period });
    }
  }
  go(0, {});
  return { ids, tunable, winners };
}

check("no multi-body level is solved by any blind uniform-index heuristic (any single index picked for every dial)", () => {
  for (let i = 0; i < LEVELS.length; i++) {
    const { ids, tunable, winners } = bruteForceWinners(i);
    if (tunable.length < 2) continue;
    const minLen = Math.min(...tunable.map((b) => b.periodOptions.length));
    for (let index = 0; index < minLen; index++) {
      const combo = {};
      for (const body of tunable) combo[body.id] = body.periodOptions[index];
      const hit = winners.some((w) => ids.every((id) => w[id] === combo[id]));
      assert.equal(hit, false, `level ${i + 1} ("${LEVELS[i].name}") is solved by picking index ${index} for every dial`);
    }
  }
});

check("no multi-body level is solved by any blind uniform-value-rank heuristic (Nth-smallest for every dial) or by setting every dial to the same number", () => {
  for (let i = 0; i < LEVELS.length; i++) {
    const { ids, tunable, winners } = bruteForceWinners(i);
    if (tunable.length < 2) continue;
    const sorted = {};
    for (const body of tunable) sorted[body.id] = [...body.periodOptions].sort((a, b) => a - b);
    const minLen = Math.min(...tunable.map((b) => b.periodOptions.length));
    for (let rank = 0; rank < minLen; rank++) {
      const combo = {};
      for (const body of tunable) combo[body.id] = sorted[body.id][rank];
      const hit = winners.some((w) => ids.every((id) => w[id] === combo[id]));
      assert.equal(hit, false, `level ${i + 1} ("${LEVELS[i].name}") is solved by picking value-rank ${rank} for every dial`);
    }
    const allEqualHit = winners.some((w) => ids.every((id) => w[id] === w[ids[0]]));
    assert.equal(allEqualHit, false, `level ${i + 1} ("${LEVELS[i].name}") is solved by setting every dial to the same number`);
  }
});

check("no multi-body level's solution is fully explained by independent per-body filters (cross-body reasoning is genuinely required)", () => {
  // The fully general check: if the winning set equals the cartesian
  // product of each body's own independently-appearing winning values, the
  // level is solvable one dial at a time with zero regard for how bodies
  // relate to each other -- whatever the per-body rule happens to be
  // (divisibility, parity, anything). Subsumes the "divides the tick"
  // exploit and any other independent-per-body rule, known or not.
  for (let i = 0; i < LEVELS.length; i++) {
    const { ids, tunable, winners } = bruteForceWinners(i);
    // A single unique global solution is trivially "decomposable" (1 = 1x1)
    // without that meaning anything about ease of discovery -- this check
    // only means something when there are 2+ winners to compare pairings.
    if (tunable.length < 2 || winners.length < 2) continue;
    const observedPerBody = {};
    for (const id of ids) observedPerBody[id] = new Set(winners.map((w) => w[id]));
    const productSize = ids.reduce((acc, id) => acc * observedPerBody[id].size, 1);
    assert.notEqual(
      productSize,
      winners.length,
      `level ${i + 1} ("${LEVELS[i].name}") is fully decomposable into independent per-body filters -- no cross-body reasoning needed`
    );
  }
});

check("every level ships at least one solvable period combination (brute-forced from its own menus)", () => {
  for (let i = 0; i < LEVELS.length; i++) {
    const { winners } = bruteForceWinners(i);
    assert.ok(winners.length > 0, `level ${i + 1} ("${LEVELS[i].name}") has no solvable period combination in its own menus`);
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
