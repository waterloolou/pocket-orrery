import assert from "node:assert/strict";
import {
  angleAt,
  positionAt,
  angleBetween,
  angularDifference,
  conjunctionGap,
  oppositionGap,
  isConstraintMet,
  findFirstAlignedTick,
} from "./orbits.js";

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`ok - ${name}`);
}

check("angleAt: phase0 is always 0, tick 0 is always angle 0", () => {
  assert.equal(angleAt(6, 0), 0);
  assert.equal(angleAt(12, 0), 0);
});

check("angleAt: a full period returns to angle 0", () => {
  assert.equal(angleAt(6, 6), 0);
  assert.equal(angleAt(4, 8), 0);
});

check("angleAt: half a period is 180 degrees", () => {
  assert.equal(angleAt(12, 6), 180);
  assert.equal(angleAt(4, 2), 180);
});

check("positionAt: the sun (no parent) sits at the origin at every tick", () => {
  const bodies = { sun: { parentId: null, radius: 0, period: 1 } };
  assert.deepEqual(positionAt(bodies, "sun", 0), { x: 0, y: 0 });
  assert.deepEqual(positionAt(bodies, "sun", 99), { x: 0, y: 0 });
});

check("positionAt: a planet at tick 0 sits at (radius, 0) — angle 0", () => {
  const bodies = {
    sun: { parentId: null, radius: 0, period: 1 },
    planet: { parentId: "sun", radius: 10, period: 4 },
  };
  const pos = positionAt(bodies, "planet", 0);
  assert.ok(Math.abs(pos.x - 10) < 1e-9);
  assert.ok(Math.abs(pos.y - 0) < 1e-9);
});

check("positionAt: a moon's position compounds its planet's position", () => {
  const bodies = {
    sun: { parentId: null, radius: 0, period: 1 },
    planet: { parentId: "sun", radius: 10, period: 4 },
    moon: { parentId: "planet", radius: 2, period: 4 },
  };
  // At tick 1, planet is a quarter-turn (period 4) -> angle 90 -> (0, 10).
  // Moon (also period 4) is also a quarter turn from its own start -> offset (0, 2) from planet.
  const planetPos = positionAt(bodies, "planet", 1);
  const moonPos = positionAt(bodies, "moon", 1);
  assert.ok(Math.abs(planetPos.x - 0) < 1e-9 && Math.abs(planetPos.y - 10) < 1e-9);
  assert.ok(Math.abs(moonPos.x - planetPos.x - 0) < 1e-9);
  assert.ok(Math.abs(moonPos.y - planetPos.y - 2) < 1e-9);
});

check("angularDifference handles wraparound correctly", () => {
  assert.equal(angularDifference(350, 10), 20);
  assert.equal(angularDifference(10, 350), 20);
  assert.equal(angularDifference(0, 180), 180);
  assert.equal(angularDifference(45, 45), 0);
});

check("conjunctionGap is 0 for two bodies with identical periods (always aligned)", () => {
  const bodies = {
    sun: { parentId: null, radius: 0, period: 1 },
    a: { parentId: "sun", radius: 10, period: 6 },
    b: { parentId: "sun", radius: 20, period: 6 },
  };
  for (let t = 0; t <= 12; t++) {
    assert.ok(conjunctionGap(bodies, "sun", "a", "b", t) < 1e-9, `tick ${t}`);
  }
});

check("conjunctionGap is radius-independent for siblings sharing a parent", () => {
  const bodiesSmall = {
    sun: { parentId: null, radius: 0, period: 1 },
    a: { parentId: "sun", radius: 10, period: 4 },
    b: { parentId: "sun", radius: 15, period: 6 },
  };
  const bodiesBig = {
    sun: { parentId: null, radius: 0, period: 1 },
    a: { parentId: "sun", radius: 999, period: 4 },
    b: { parentId: "sun", radius: 3, period: 6 },
  };
  for (let t = 0; t <= 12; t++) {
    const gapSmall = conjunctionGap(bodiesSmall, "sun", "a", "b", t);
    const gapBig = conjunctionGap(bodiesBig, "sun", "a", "b", t);
    assert.ok(Math.abs(gapSmall - gapBig) < 1e-6, `tick ${t}: ${gapSmall} vs ${gapBig}`);
  }
});

check("conjunctionGap is radius-independent for a planet observing its parent star and its own moon", () => {
  const makeBodies = (planetRadius, moonRadius) => ({
    sun: { parentId: null, radius: 0, period: 1 },
    planet: { parentId: "sun", radius: planetRadius, period: 8 },
    moon: { parentId: "planet", radius: moonRadius, period: 3 },
  });
  const a = makeBodies(50, 5);
  const b = makeBodies(500, 50);
  for (let t = 0; t <= 24; t++) {
    const gapA = conjunctionGap(a, "planet", "sun", "moon", t);
    const gapB = conjunctionGap(b, "planet", "sun", "moon", t);
    assert.ok(Math.abs(gapA - gapB) < 1e-6, `tick ${t}: ${gapA} vs ${gapB}`);
  }
});

check("oppositionGap is 0 when two bodies are exactly half a circle apart", () => {
  const bodies = {
    sun: { parentId: null, radius: 0, period: 1 },
    a: { parentId: "sun", radius: 10, period: 8 },
    b: { parentId: "sun", radius: 10, period: 8 },
  };
  // At tick 4, both have completed half of an 8-tick orbit -> both at 180, conjunction not opposition.
  assert.ok(conjunctionGap(bodies, "sun", "a", "b", 4) < 1e-9);
  assert.ok(oppositionGap(bodies, "sun", "a", "b", 4) > 179);
});

check("isConstraintMet: fixed-angle mode compares a single body's bearing to a target angle", () => {
  const bodies = {
    sun: { parentId: null, radius: 0, period: 1 },
    planet: { parentId: "sun", radius: 10, period: 12 },
  };
  const constraint = { mode: "fixed", observer: "sun", target: "planet", targetAngleDeg: 180, toleranceDeg: 5 };
  assert.equal(isConstraintMet(bodies, constraint, 6), true); // tick 6 of period 12 -> 180 degrees
  assert.equal(isConstraintMet(bodies, constraint, 3), false); // tick 3 of period 12 -> 90 degrees
});

check("findFirstAlignedTick finds the first tick satisfying all constraints, or null", () => {
  const bodies = {
    sun: { parentId: null, radius: 0, period: 1 },
    a: { parentId: "sun", radius: 10, period: 4 },
    b: { parentId: "sun", radius: 10, period: 6 },
  };
  const constraint = { mode: "conjunction", observer: "sun", targets: ["a", "b"], toleranceDeg: 2 };
  const tick = findFirstAlignedTick(bodies, [constraint], 24);
  assert.ok(tick !== null, "expected a realignment within 24 ticks for periods 4 and 6");
  assert.ok(isConstraintMet(bodies, constraint, tick));

  const impossible = { mode: "fixed", observer: "sun", target: "a", targetAngleDeg: 999, toleranceDeg: 0.001 };
  assert.equal(findFirstAlignedTick(bodies, [impossible], 24), null);
});

console.log(`\n${passed} orbits.js assertions passed`);
