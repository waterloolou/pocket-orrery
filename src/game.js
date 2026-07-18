import { isConstraintMet, findFirstAlignedTick } from "./orbits.js";
import { LEVELS } from "./levels.js";

function tunableBodies(level) {
  return level.bodies.filter((b) => b.periodOptions);
}

function defaultPeriods(level) {
  const periods = {};
  for (const body of tunableBodies(level)) {
    periods[body.id] = body.periodOptions[0];
  }
  return periods;
}

export function createGameState(levelIndex = 0) {
  const level = LEVELS[levelIndex];
  return {
    levelIndex,
    level,
    selectedPeriods: defaultPeriods(level),
    attempts: 0,
    status: "setup", // "setup" | "won" | "searched-no-win"
    resultTick: null,
  };
}

export function setPeriod(state, bodyId, period) {
  if (state.status === "running") return state;
  const body = state.level.bodies.find((b) => b.id === bodyId);
  if (!body || !body.periodOptions || !body.periodOptions.includes(period)) return state;
  return {
    ...state,
    selectedPeriods: { ...state.selectedPeriods, [bodyId]: period },
    status: "setup",
    resultTick: null,
  };
}

// Assembles the {id: {parentId, radius, period}} map orbits.js expects,
// merging the level's fixed bodies with the player's chosen periods.
export function buildBodiesById(state) {
  const bodiesById = {};
  for (const body of state.level.bodies) {
    bodiesById[body.id] = {
      parentId: body.parentId,
      radius: body.radius,
      period: state.selectedPeriods[body.id] ?? 1,
    };
  }
  return bodiesById;
}

export function runSimulation(state) {
  const level = state.level;
  const bodiesById = buildBodiesById(state);
  const attempts = state.attempts + 1;

  let resultTick = null;
  if (level.searchMode === "exact") {
    const met = level.constraints.every((c) => isConstraintMet(bodiesById, c, level.tick));
    resultTick = met ? level.tick : null;
  } else {
    resultTick = findFirstAlignedTick(bodiesById, level.constraints, level.maxTick);
  }

  return {
    ...state,
    attempts,
    resultTick,
    status: resultTick !== null ? "won" : "searched-no-win",
  };
}

// 3 stars for solving it on the first try, fewer for more attempts.
export function starRating(state) {
  if (state.status !== "won") return 0;
  if (state.attempts <= 1) return 3;
  if (state.attempts === 2) return 2;
  return 1;
}

export function goToLevel(levelIndex) {
  if (levelIndex < 0 || levelIndex >= LEVELS.length) return null;
  return createGameState(levelIndex);
}

export function hasNextLevel(levelIndex) {
  return levelIndex + 1 < LEVELS.length;
}
