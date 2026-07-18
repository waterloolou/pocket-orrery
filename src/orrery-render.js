// Renders a top-down orrery diagram (sun, orbit rings, bodies) as an SVG
// string for a given tick. Pure templating — no DOM dependency.

import { positionAt } from "./orbits.js";

const VIEWBOX_SIZE = 300; // -150..150 on each axis

export function renderOrreryDiagram(level, bodiesById, tick) {
  const half = VIEWBOX_SIZE / 2;

  const rings = level.bodies
    .filter((b) => b.radius > 0)
    .map((b) => `<circle cx="0" cy="0" r="${b.radius}" fill="none" stroke="currentColor" stroke-opacity="0.25" stroke-dasharray="4 4" />`)
    .join("");

  const bodyMarkup = level.bodies
    .map((b) => {
      const pos = positionAt(bodiesById, b.id, tick);
      const r = b.parentId == null ? 14 : 8;
      return `
        <g transform="translate(${pos.x.toFixed(2)}, ${pos.y.toFixed(2)})">
          <circle r="${r}" fill="${b.color}" />
          <text y="${r + 12}" text-anchor="middle" font-size="9" fill="currentColor" class="body-label">${b.name}</text>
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
