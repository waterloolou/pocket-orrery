import { LEVELS } from "./levels.js";
import { renderOrreryDiagram } from "./orrery-render.js";
import {
  createGameState,
  setPeriod,
  buildBodiesById,
  runSimulation,
  starRating,
  goToLevel,
  hasNextLevel,
} from "./game.js";

let state = createGameState(0);
let displayTick = 0;
let animating = false;
let animationTimer = null;

const root = document.getElementById("game-root");

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[c]);
}

function progressDots() {
  return LEVELS.map((_, i) => `<span class="${i < state.levelIndex ? "done" : i === state.levelIndex ? "current" : ""}"></span>`).join("");
}

function periodStepper(body) {
  const options = body.periodOptions;
  const current = state.selectedPeriods[body.id];
  const index = options.indexOf(current);
  const disabled = animating ? "disabled" : "";
  return `
    <div class="period-control">
      <span class="body-swatch" style="background:${body.color}"></span>
      <span class="body-name">${escapeHtml(body.name)}</span>
      <button type="button" class="stepper-btn" data-step-body="${body.id}" data-step-dir="-1" ${disabled} ${index <= 0 ? "disabled" : ""}>−</button>
      <span class="period-value">${current}</span>
      <button type="button" class="stepper-btn" data-step-body="${body.id}" data-step-dir="1" ${disabled} ${index >= options.length - 1 ? "disabled" : ""}>+</button>
    </div>
  `;
}

function render() {
  const level = state.level;
  const bodiesById = buildBodiesById(state);
  const tunable = level.bodies.filter((b) => b.periodOptions);

  let banner = "";
  if (!animating && state.status === "won") {
    const stars = starRating(state);
    const isLast = !hasNextLevel(state.levelIndex);
    banner = `
      <div class="banner won">
        <h2>Aligned!</h2>
        <p>Solved at tick ${state.resultTick} in ${state.attempts} attempt${state.attempts === 1 ? "" : "s"}. ${"★".repeat(stars)}${"☆".repeat(3 - stars)}</p>
        ${isLast
          ? `<p><strong>You've cleared every level.</strong></p><button type="button" class="secondary" data-retry-level>Play Level 1 again</button>`
          : `<button type="button" class="primary" data-next-level>Next level</button>`}
      </div>
    `;
  } else if (!animating && state.status === "searched-no-win") {
    const windowText = level.searchMode === "exact" ? `tick ${level.tick}` : `the ${level.maxTick}-tick window`;
    banner = `
      <div class="banner missed">
        <h2>No alignment</h2>
        <p>Nothing lined up within ${windowText} with those periods. Adjust and try again.</p>
      </div>
    `;
  }

  root.innerHTML = `
    <section class="panel">
      <div class="level-heading">
        <h2>Level ${state.levelIndex + 1}: ${escapeHtml(level.name)}</h2>
        <div class="hud">
          <span>Attempts: <strong>${state.attempts}</strong></span>
          <span>Tick: <strong>${displayTick}</strong></span>
        </div>
      </div>
      <p class="intro-text">${escapeHtml(level.intro)}</p>
      <div class="progress-dots">${progressDots()}</div>
    </section>

    <section class="panel orrery-panel">
      <div class="orrery-stage">${renderOrreryDiagram(level, bodiesById, displayTick)}</div>
    </section>

    ${banner}

    <section class="panel">
      <h3>Set periods</h3>
      <div class="period-controls">
        ${tunable.map(periodStepper).join("")}
      </div>
      <div class="actions-row">
        <button type="button" class="primary" data-run ${animating ? "disabled" : ""}>
          ${animating ? "Running…" : "Run simulation"}
        </button>
      </div>
    </section>
  `;
}

function stopAnimation() {
  if (animationTimer) clearInterval(animationTimer);
  animationTimer = null;
  animating = false;
}

function runClicked() {
  if (animating) return;
  const result = runSimulation(state);
  const level = state.level;
  const targetTick = result.status === "won" ? result.resultTick : level.searchMode === "exact" ? level.tick : level.maxTick;

  animating = true;
  displayTick = 0;
  render();

  animationTimer = setInterval(() => {
    displayTick++;
    if (displayTick >= targetTick) {
      stopAnimation();
      state = result;
      render();
    } else {
      render();
    }
  }, 90);
}

root.addEventListener("click", (event) => {
  const stepBtn = event.target.closest("[data-step-body]");
  if (stepBtn) {
    const bodyId = stepBtn.dataset.stepBody;
    const dir = Number(stepBtn.dataset.stepDir);
    const body = state.level.bodies.find((b) => b.id === bodyId);
    const options = body.periodOptions;
    const currentIndex = options.indexOf(state.selectedPeriods[bodyId]);
    const nextIndex = currentIndex + dir;
    if (nextIndex >= 0 && nextIndex < options.length) {
      state = setPeriod(state, bodyId, options[nextIndex]);
      displayTick = 0;
      render();
    }
    return;
  }

  if (event.target.closest("[data-run]")) {
    runClicked();
    return;
  }

  if (event.target.closest("[data-next-level]")) {
    const next = goToLevel(state.levelIndex + 1);
    if (next) {
      state = next;
      displayTick = 0;
      render();
    }
    return;
  }

  if (event.target.closest("[data-retry-level]")) {
    const isLastAndWon = state.status === "won" && !hasNextLevel(state.levelIndex);
    state = goToLevel(isLastAndWon ? 0 : state.levelIndex);
    displayTick = 0;
    render();
  }
});

render();
