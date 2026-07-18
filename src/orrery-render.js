// Renders a top-down orrery diagram (sun, orbit rings, bodies) as an SVG
// string for a given tick. Pure templating — no DOM dependency.

import { positionAt } from "./orbits.js";

const VIEWBOX_SIZE = 300; // -150..150 on each axis

// Bodies within this many SVG units of each other are considered "clustered"
// for label placement — which happens whenever a puzzle's win condition is
// bodies sharing a bearing, so it's the common case at a win state, not an
// edge case.
const CLUSTER_THRESHOLD = 26;
const LABEL_LINE_HEIGHT = 13;

export function renderOrreryDiagram(level, bodiesById, tick) {
  const half = VIEWBOX_SIZE / 2;

  const rings = level.bodies
    .filter((b) => b.radius > 0)
    .map((b) => `<circle cx="0" cy="0" r="${b.radius}" fill="none" stroke="currentColor" stroke-opacity="0.25" stroke-dasharray="4 4" />`)
    .join("");

  const positioned = level.bodies.map((b) => ({ ...b, pos: positionAt(bodiesById, b.id, tick) }));

  // Stagger labels vertically within a cluster so bodies that land on (or
  // near) the same point — the whole point of an alignment puzzle — don't
  // render their names on top of each other.
  const labelOffset = new Map();
  const assigned = new Set();
  for (const body of positioned) {
    if (assigned.has(body.id)) continue;
    const cluster = positioned.filter(
      (other) => !assigned.has(other.id) && Math.hypot(other.pos.x - body.pos.x, other.pos.y - body.pos.y) < CLUSTER_THRESHOLD
    );
    cluster.forEach((member, index) => {
      labelOffset.set(member.id, index * LABEL_LINE_HEIGHT);
      assigned.add(member.id);
    });
  }

  const bodyMarkup = positioned
    .map((b) => {
      const r = b.parentId == null ? 14 : 8;
      const extra = labelOffset.get(b.id) ?? 0;
      return `
        <g transform="translate(${b.pos.x.toFixed(2)}, ${b.pos.y.toFixed(2)})">
          <circle r="${r}" fill="${b.color}" stroke="var(--border, #999)" stroke-width="1.5" />
          <text y="${r + 12 + extra}" text-anchor="middle" font-size="9" fill="currentColor" class="body-label">${b.name}</text>
        </g>
      `;
    })
    .join("");

  return `
    <svg viewBox="${-half} ${-half} ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}" xmlns="http://www.w3.org/2000/svg" class="orrery-svg">
      <g color="var(--muted, #888)">${rings}</g>
      ${bodyMarkup}
    </svg>
  `;
}
