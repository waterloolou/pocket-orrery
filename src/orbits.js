// Core orbital-mechanics engine. Pure math, no DOM — kept independently testable.
//
// Simplification (deliberate, like a real clockwork orrery): every body
// starts at phase0 = 0 ("12 o'clock") and moves at a constant angular rate
// determined by its period (ticks per full revolution). The only thing a
// player tunes per body is its period, chosen from a small discrete menu —
// so puzzles are about picking the right gear ratios, not free-form dragging.

export function angleAt(period, tick) {
  if (period <= 0) throw new Error(`angleAt: period must be positive, got ${period}`);
  return ((tick * 360) / period) % 360;
}

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

// Recursively resolves a body's absolute {x, y} at a given tick by walking
// up its parent chain. `bodiesById` is a Map/plain object of
// { [id]: { parentId, radius, period } }.
export function positionAt(bodiesById, bodyId, tick, _visited = new Set()) {
  const body = bodiesById[bodyId];
  if (!body) throw new Error(`positionAt: unknown body id "${bodyId}"`);
  if (body.parentId == null) return { x: 0, y: 0 };
  if (_visited.has(bodyId)) {
    throw new Error(`positionAt: circular parentId chain detected at "${bodyId}"`);
  }

  const parentPos = positionAt(bodiesById, body.parentId, tick, new Set(_visited).add(bodyId));
  const angle = toRadians(angleAt(body.period, tick));
  return {
    x: parentPos.x + body.radius * Math.cos(angle),
    y: parentPos.y + body.radius * Math.sin(angle),
  };
}

// Direction (degrees) from one body to another, as an observer at `fromId`
// would see it — the actual geometric bearing, not just each body's own
// orbital angle, so it stays correct for any pair in the system.
export function angleBetween(bodiesById, fromId, toId, tick) {
  const from = positionAt(bodiesById, fromId, tick);
  const to = positionAt(bodiesById, toId, tick);
  const deg = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

// Smallest circular difference between two angles, in [0, 180].
export function angularDifference(a, b) {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

// How close two sightlines from `observerId` are to pointing the *same*
// direction (0 = perfect conjunction).
export function conjunctionGap(bodiesById, observerId, idA, idB, tick) {
  const a = angleBetween(bodiesById, observerId, idA, tick);
  const b = angleBetween(bodiesById, observerId, idB, tick);
  return angularDifference(a, b);
}

// How close two sightlines are to pointing in *opposite* directions
// (0 = perfect opposition, 180 degrees apart).
export function oppositionGap(bodiesById, observerId, idA, idB, tick) {
  return Math.abs(180 - conjunctionGap(bodiesById, observerId, idA, idB, tick));
}

// A single alignment requirement. Two shapes:
//   - mode "fixed": does `observer`'s bearing to `target` match a fixed
//     targetAngleDeg (the single-body tutorial case)?
//   - mode "conjunction"/"opposition": do `observer`'s bearings to the two
//     `targets` point the same/opposite direction?
export function isConstraintMet(bodiesById, constraint, tick) {
  const { observer, mode, toleranceDeg } = constraint;

  if (mode === "fixed") {
    const bearing = angleBetween(bodiesById, observer, constraint.target, tick);
    return angularDifference(bearing, constraint.targetAngleDeg) <= toleranceDeg;
  }

  const [idA, idB] = constraint.targets;
  const gap =
    mode === "opposition"
      ? oppositionGap(bodiesById, observer, idA, idB, tick)
      : conjunctionGap(bodiesById, observer, idA, idB, tick);
  return gap <= toleranceDeg;
}

// Scans tick = 1..maxTick (tick 0 is the fixed start, never a real win) for
// the first tick where every constraint is met simultaneously.
export function findFirstAlignedTick(bodiesById, constraints, maxTick) {
  for (let tick = 1; tick <= maxTick; tick++) {
    if (constraints.every((c) => isConstraintMet(bodiesById, c, tick))) {
      return tick;
    }
  }
  return null;
}
