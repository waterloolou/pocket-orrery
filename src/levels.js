// Level definitions. Every body starts at phase0 = 0 ("12 o'clock") — the
// only thing a player tunes is each body's period (ticks per revolution),
// chosen from that body's periodOptions menu. `constraints` (see
// src/orbits.js) define what "aligned" means for the level; `searchMode`
// says whether that's checked at one exact tick or scanned across a window.
export const LEVELS = [
  {
    id: 1,
    name: "First Orbit",
    intro:
      "Cobalt orbits the sun. Pick a period so that by tick 6, Cobalt has swung all the way around to the far side — 180 degrees from where it started.",
    bodies: [
      { id: "sun", name: "Sol", parentId: null, radius: 0, color: "#facc15" },
      { id: "cobalt", name: "Cobalt", parentId: "sun", radius: 60, color: "#60a5fa", periodOptions: [3, 4, 6, 8, 12, 16] },
    ],
    searchMode: "exact",
    tick: 6,
    constraints: [{ mode: "fixed", observer: "sun", target: "cobalt", targetAngleDeg: 180, toleranceDeg: 8 }],
  },
  {
    id: 2,
    name: "Conjunction",
    intro:
      "Ember and Umbra both start lined up with the sun. Pick periods for each so that, at tick 6, they've swung back into alignment with each other — a conjunction.",
    bodies: [
      { id: "sun", name: "Sol", parentId: null, radius: 0, color: "#facc15" },
      { id: "ember", name: "Ember", parentId: "sun", radius: 70, color: "#fb7185", periodOptions: [3, 4, 5, 6] },
      { id: "umbra", name: "Umbra", parentId: "sun", radius: 105, color: "#a78bfa", periodOptions: [10, 8, 9, 12] },
    ],
    searchMode: "exact",
    tick: 6,
    constraints: [{ mode: "conjunction", observer: "sun", targets: ["ember", "umbra"], toleranceDeg: 6 }],
  },
  {
    id: 3,
    name: "Eclipse",
    intro:
      "Glint circles Cobalt, which circles the sun. Tune both periods so that, as seen from Cobalt at tick 10, Glint swings directly in front of the sun — an eclipse.",
    bodies: [
      { id: "sun", name: "Sol", parentId: null, radius: 0, color: "#facc15" },
      { id: "cobalt", name: "Cobalt", parentId: "sun", radius: 80, color: "#60a5fa", periodOptions: [5, 6, 9, 12] },
      { id: "glint", name: "Glint", parentId: "cobalt", radius: 20, color: "#e5e7eb", periodOptions: [2, 3, 4, 7, 8] },
    ],
    searchMode: "exact",
    tick: 10,
    constraints: [{ mode: "conjunction", observer: "cobalt", targets: ["sun", "glint"], toleranceDeg: 6 }],
  },
  {
    id: 4,
    name: "Triple Alignment",
    intro:
      "At tick 21, Ember and Umbra must be in conjunction with each other as seen from the sun, at the very same moment Ash sits in full opposition across Ember — two alignments, one instant.",
    bodies: [
      { id: "sun", name: "Sol", parentId: null, radius: 0, color: "#facc15" },
      { id: "ember", name: "Ember", parentId: "sun", radius: 70, color: "#fb7185", periodOptions: [7, 14, 13, 4] },
      { id: "umbra", name: "Umbra", parentId: "sun", radius: 110, color: "#a78bfa", periodOptions: [6, 10, 17, 21] },
      { id: "ash", name: "Ash", parentId: "ember", radius: 18, color: "#e5e7eb", periodOptions: [3, 2, 4] },
    ],
    searchMode: "exact",
    tick: 21,
    constraints: [
      { mode: "conjunction", observer: "sun", targets: ["ember", "umbra"], toleranceDeg: 6 },
      { mode: "opposition", observer: "ember", targets: ["sun", "ash"], toleranceDeg: 6 },
    ],
  },
];
