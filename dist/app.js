import { colors, features, species, models, rows, practice, train, evaluate, finalTest } from "./models.js";
import { mountPlot } from "./plot.js";
import { mountPenguinLesson, savedPenguinCount } from "./penguins.js";
import { bikeSource, mountBikeLesson, savedBikeComparison } from "./bikes.js";
import { readLessonPath, recordLessonInspection, rememberLessonVisit, renderLearningPath } from "./learning-path.js";

const additionalLessons = {
  penguins: { title: "Palmer Penguins", source: "https://allisonhorst.github.io/palmerpenguins/", mount: mountPenguinLesson },
  bikes: { title: "Bike Sharing", source: bikeSource, mount: mountBikeLesson },
};

const steps = [
  ["explore", "Explore the data"],
  ["train", "Train a model"],
  ["experiment", "Change a setting"],
  ["compare", "Compare models"],
  ["challenge", "Final challenge"],
];
const stageIds = steps.map(([id]) => id);
const modelIds = Object.keys(models);
const validK = [1, 3, 5, 7, 9, 11, 13, 15];
const storageKey = "iris-playground-lesson-v1";
const view = document.querySelector("#view");
const rail = document.querySelector("#navigation");
const defaultExample = 107;
const experimentExample = 86;
const visibleRows = rows.filter((row) => row.split !== "test");
const byId = (id) => document.getElementById(id);
const pct = (fraction) => `${(fraction * 100).toFixed(1)}%`;
const score = ({ correct, total }) => `${correct}/${total} · ${pct(correct / total)}`;

function readProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey)) || {};
    const submitted = saved.submitted;
    return {
      done: new Set(Array.isArray(saved.done) ? saved.done.filter((id) => stageIds.includes(id)) : []),
      k: validK.includes(saved.k) ? saved.k : 3,
      submitted: modelIds.includes(submitted?.model) && validK.includes(submitted?.k) &&
        typeof submitted?.reason === "string" ? submitted : null,
    };
  } catch {
    return { done: new Set(), k: 3, submitted: null };
  }
}

const progress = readProgress();
let plot;
let trained = false;
let compared = false;
let selectedComparison = "knn";

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ ...progress, done: [...progress.done] }));
  } catch {
    // The lesson can run without browser storage.
  }
}

function markDone(id) {
  if (progress.done.has(id)) {
    persist();
    return;
  }
  progress.done.add(id);
  persist();
  updateRail(idForHash());
}

function idForHash() {
  const requested = location.hash.slice(1);
  return Object.hasOwn(additionalLessons, requested) || stageIds.includes(requested) ? requested : "path";
}

function updateRail(current) {
  rail.innerHTML = `
    <p class="rail-label">Iris lab</p>
    <nav aria-label="Lesson steps">
      <ol class="steps">${steps.map(([id, label], i) => `
        <li><a class="step-link" href="#${id}" ${id === current ? 'aria-current="step"' : ""}>
          <span class="step-number ${progress.done.has(id) ? "complete" : ""}" aria-hidden="true">${progress.done.has(id) ? "✓" : i + 1}</span>
          <span>${label}</span>
        </a></li>`).join("")}
      </ol>
    </nav>
    <div class="rail-progress">
      <div>${progress.done.size} of 5 steps completed</div>
      <progress aria-label="Lesson progress" value="${progress.done.size}" max="5"></progress>
    </div>`;
}

function footer(id) {
  const i = stageIds.indexOf(id);
  const back = i ? `<a class="button button-secondary" href="#${stageIds[i - 1]}">Back</a>` : "<span></span>";
  const next = i < steps.length - 1
    ? `<a class="button" data-leave="${id}" href="#${stageIds[i + 1]}">${steps[i + 1][1]}</a>`
    : `<a class="button button-secondary" href="#explore">Review the lesson</a>`;
  return `<nav class="nav-footer" aria-label="Previous and next steps">${back}${next}</nav>`;
}

function sectionHead(id, title, intro) {
  return `<header class="section-head">
    <span class="eyebrow">Iris lab · Step ${stageIds.indexOf(id) + 1} of ${steps.length}</span>
    <h1>${title}</h1>
    <p>${intro}</p>
  </header>`;
}

function rowLabel(row) {
  return `Flower #${row.id} · ${species[row.label]}`;
}

function examplePicker(id, selected) {
  return `<label for="${id}">Practice flower
    <select id="${id}">${practice.map((row) => `<option value="${row.id}" ${row.id === selected ? "selected" : ""}>${rowLabel(row)}</option>`).join("")}</select>
  </label>`;
}

function findPractice(id) {
  return practice.find((row) => row.id === Number(id));
}

function flowerValues(row) {
  return `<dl class="flower-values">${row.values.map((value, j) =>
    `<div><dt>${features[j]}</dt><dd>${value.toFixed(1)} cm</dd></div>`
  ).join("")}</dl>`;
}

function bars(values, total, asPercent = false) {
  return `<div class="votes">${values.map((amount, i) =>
    `<div class="vote" style="--dot:${colors[i]};--size:${amount / total * 100}%">
      <span class="vote-name">${species[i]}</span><span class="vote-bar" aria-hidden="true"><i></i></span>
      <strong>${asPercent ? `${Math.round(amount * 100)}%` : amount}</strong>
    </div>`
  ).join("")}</div>`;
}

function predictionDetail(row, result) {
  const prediction = species[result.predicted];
  const matches = result.predicted === row.label;
  let explanation;
  if (result.neighbors) {
    explanation = `<h3>Training flower votes</h3>
      ${bars(result.votes, result.neighbors.length)}
      <div class="scroll-table"><table><thead><tr><th scope="col">Neighbor</th><th scope="col">Species</th><th scope="col">Scaled distance</th></tr></thead>
      <tbody>${result.neighbors.map(({ row: neighbor, distance }) => `
        <tr><td>#${neighbor.id}</td><td>${species[neighbor.label]}</td><td>${distance.toFixed(2)}</td></tr>`).join("")}</tbody></table></div>
      <p class="caption">Distance combines all four measurements after putting them on comparable scales. If vote counts tie, the closest neighbor among the tied species breaks the tie.</p>`;
  } else if (result.rules) {
    explanation = `<h3>Questions the tree asked</h3><ol class="detail-list">
      ${result.rules.map((rule) => `<li>Is ${features[rule.feature].toLowerCase()} at most ${rule.threshold.toFixed(2)} cm? <strong>${rule.goesLeft ? "Yes" : "No"}</strong> (${rule.value.toFixed(1)} cm)</li>`).join("")}
      </ol><p>The flowers that reached the same endpoint have these species counts.</p>
      ${bars(result.counts, result.counts.reduce((a, b) => a + b, 0))}`;
  } else {
    explanation = `<h3>Model estimates by species</h3>
      ${bars(result.probabilities, 1, true)}
      <p class="caption">The model predicts the species with the highest estimated probability.</p>`;
  }
  return `<div class="prediction-head"><h3>Flower #${row.id}</h3>
    <span class="result-pill ${matches ? "" : "wrong"}">${matches ? "Correct prediction" : "Misclassified"}</span></div>
    <p class="caption">Actual <strong>${species[row.label]}</strong> · Predicted <strong>${prediction}</strong></p>
    ${flowerValues(row)}${explanation}`;
}

function renderExplore() {
  view.innerHTML = `
    <section class="hero">
      <div class="hero-content">
        <span class="eyebrow">Classification · Beginner</span>
        <h1>Iris classification</h1>
        <p>Can four flower measurements tell us which species an iris belongs to?</p>
        <ul class="hero-meta"><li>150 flowers</li><li>4 measurements</li><li>3 species</li></ul>
      </div>
    </section>
    <div class="explore-grid">
      <section class="card">
        <div class="card-head">
          <div><h2>Explore the flowers</h2><p>Each dot is a flower. Which species overlap?</p></div>
          <select id="feature-pair" aria-label="Measurements to plot">
            <option value="2,3">Petal measurements</option>
            <option value="0,1">Sepal measurements</option>
          </select>
        </div>
        <div class="legend" aria-label="Species to display">
          ${species.map((name, i) => `<label style="--dot:${colors[i]}"><input type="checkbox" checked>${name}</label>`).join("")}
        </div>
        <div id="scatter" class="plot">
          <canvas role="img" aria-label="Scatterplot of Iris flowers"></canvas>
          <div class="plot-empty" hidden>Select a species to show its flowers.</div>
          <div class="plot-tip" hidden></div>
        </div>
        <p class="caption">Shows the 120 training and practice flowers. The final 30 are held out for the challenge.</p>
      </section>
      <section class="card">
        <h2>Features and labels</h2>
        <p>A <strong>feature</strong> is a measurement the model can use. In this lab, it uses all four.</p>
        <ul class="feature-list">
          ${features.map((label) => `<li><span class="mini-mark" aria-hidden="true"></span>${label}</li>`).join("")}
        </ul>
        <div class="definition">The <strong>label</strong> is the species we want the model to predict.</div>
      </section>
    </div>
    <details class="card data-disclosure">
      <summary>View the dataset table</summary>
      <div class="data-inner">
        <p class="caption">Measurements are in centimeters. Each row represents one flower.</p>
        <div class="scroll-table" tabindex="0" aria-label="Scrollable Iris data">
          <table><thead><tr><th scope="col">Flower</th>${features.map((name) => `<th scope="col">${name}</th>`).join("")}<th scope="col">Species</th><th scope="col">Set</th></tr></thead>
          <tbody>${visibleRows.map((row) => `<tr><td>#${row.id}</td>${row.values.map((value) => `<td>${value.toFixed(1)}</td>`).join("")}<td>${species[row.label]}</td><td>${row.split === "train" ? "Training" : "Practice"}</td></tr>`).join("")}</tbody></table>
        </div>
      </div>
    </details>
    ${footer("explore")}`;
  const filters = [...view.querySelectorAll(".legend input")];
  const pair = byId("feature-pair");
  plot = mountPlot(byId("scatter"), visibleRows, filters, () => pair.value.split(",").map(Number));
  for (const input of [...filters, pair]) {
    input.addEventListener("change", () => {
      plot.draw();
      markDone("explore");
    });
  }
  const disclosure = view.querySelector(".data-disclosure");
  disclosure.addEventListener("toggle", () => {
    if (disclosure.open) markDone("explore");
  });
}

function renderTrain() {
  view.innerHTML = `
    ${sectionHead("train", "Train your first model", "K-Nearest Neighbors gives an unknown flower the most common species among its closest training flowers.")}
    <div class="working-grid">
      <section class="card form-stack">
        <div><h2>K-Nearest Neighbors</h2><p>Start with <strong>k = 3</strong>. Each prediction uses three votes.</p></div>
        <div class="split-row" aria-label="Dataset partition">
          <span><strong>90 training</strong><small>Learn from these</small></span>
          <span><strong>30 practice</strong><small>Experiment with these</small></span>
          <span><strong>30 test</strong><small>Check your final choice</small></span>
        </div>
        ${examplePicker("train-example", defaultExample)}
        <button class="button" id="fit-knn">${trained ? "Show prediction" : "Train KNN"}</button>
      </section>
      <section class="card" id="training-output" aria-live="polite">
        <h2>Examine a prediction</h2>
        <p>Train the model to see the neighbors that voted on your selected flower.</p>
      </section>
    </div>
    ${footer("train")}`;
  function show() {
    const row = findPractice(byId("train-example").value);
    byId("training-output").innerHTML = predictionDetail(row, train("knn", 3)(row.values));
  }
  byId("fit-knn").addEventListener("click", () => {
    trained = true;
    show();
    byId("fit-knn").textContent = "Show prediction";
    markDone("train");
  });
  byId("train-example").addEventListener("change", () => { if (trained) show(); });
  if (trained) show();
}

function renderExperiment() {
  const initialK = progress.k === 3 ? 5 : progress.k;
  view.innerHTML = `
    ${sectionHead("experiment", "Change the number of neighbors", "A larger k gives more training flowers a vote. Before you run it, guess how that might change the prediction for flower #86.")}
    <div class="working-grid">
      <section class="card form-stack">
        <div><h2>Choose a new k</h2><p>Compare with the same baseline model at <strong>k = 3</strong>.</p></div>
        <label for="k-control">Neighbors per prediction</label>
        <div class="k-display">
          <input id="k-control" type="range" min="1" max="15" step="2" value="${initialK}">
          <output id="k-value" for="k-control">${initialK}</output>
        </div>
        ${examplePicker("experiment-example", experimentExample)}
        <button class="button" id="run-experiment">Run experiment</button>
        <p class="caption" id="settings-status" role="status">Active KNN setting for model comparisons is k = ${progress.k}.</p>
      </section>
      <div class="stack">
        <section class="card">
          <h2>What changed?</h2>
          <div id="experiment-summary" aria-live="polite"><p>Run an experiment to compare the scores and identify practice flowers whose predictions changed.</p></div>
        </section>
        <section class="card" id="experiment-detail" hidden></section>
      </div>
    </div>
    ${footer("experiment")}`;
  const control = byId("k-control");
  const picker = byId("experiment-example");
  let active;
  function showDetail() {
    if (active === undefined) return;
    const row = findPractice(picker.value);
    const result = train("knn", active)(row.values);
    const baseline = train("knn", 3)(row.values);
    const detail = byId("experiment-detail");
    detail.hidden = false;
    detail.innerHTML = `<div class="alert">With k = 3, this flower was predicted as <strong>${species[baseline.predicted]}</strong>. Here is the prediction with k = ${active}.</div><div class="js-result">${predictionDetail(row, result)}</div>`;
  }
  control.addEventListener("input", () => { byId("k-value").textContent = control.value; });
  picker.addEventListener("change", showDetail);
  byId("run-experiment").addEventListener("click", () => {
    active = Number(control.value);
    progress.k = active;
    const baseline = evaluate(train("knn", 3));
    const current = evaluate(train("knn", active));
    const changed = current.results.filter((item, i) => item.predicted !== baseline.results[i].predicted);
    byId("settings-status").textContent = `Active KNN setting for model comparisons is k = ${active}.`;
    byId("experiment-summary").innerHTML = `
      <div class="split-row">
        <span><strong>Baseline k = 3</strong><strong>${score(baseline)}</strong></span>
        <span><strong>New k = ${active}</strong><strong>${score(current)}</strong></span>
      </div>
      <p><strong>${changed.length} of ${current.total}</strong> practice predictions changed.</p>
      ${changed.length ? `<div class="changed">${changed.map(({ row }) => `<button type="button" data-id="${row.id}">Inspect #${row.id}</button>`).join("")}</div>` : ""}`;
    byId("experiment-summary").querySelectorAll("[data-id]").forEach((button) => {
      button.addEventListener("click", () => {
        picker.value = button.dataset.id;
        showDetail();
      });
    });
    showDetail();
    markDone("experiment");
  });
}

function matrixHTML(result, selected = null, clickable = false) {
  return `<div class="scroll-table"><table class="matrix">
    <thead><tr><th scope="col">Actual</th>${species.map((name) => `<th scope="col">${name}</th>`).join("")}</tr></thead>
    <tbody>${result.matrix.map((counts, actual) => `<tr><th scope="row">${species[actual]}</th>
      ${counts.map((count, predicted) => `<td>${clickable
        ? `<button type="button" class="${actual === predicted ? "good" : count ? "bad" : ""}"
          data-actual="${actual}" data-predicted="${predicted}" ${count ? "" : "disabled"}
          aria-label="${count} flowers, actual ${species[actual]}, predicted ${species[predicted]}"
          aria-pressed="${selected?.[0] === actual && selected?.[1] === predicted}">${count}</button>`
        : count}</td>`).join("")}</tr>`).join("")}</tbody>
  </table></div>`;
}

function resultMap(k) {
  return Object.fromEntries(modelIds.map((id) => [id, evaluate(train(id, k))]));
}

function renderCompare() {
  view.innerHTML = `
    ${sectionHead("compare", "Compare the models", "All three models learn from the same 90 flowers and predict the species of the same 30 practice flowers.")}
    <section class="card">
      <div class="card-head"><div><h2>Practice results</h2><p>KNN uses k = ${progress.k}. One correct prediction changes accuracy by about 3.3 percentage points.</p></div>
      <button id="run-comparison" class="button">${compared ? "Run again" : "Run all three models"}</button></div>
      <div class="js-result" id="comparison-output"></div>
    </section>
    <div class="results-layout" id="comparison-detail" hidden>
      <section class="card" id="matrix-panel"></section>
      <section class="card stack" id="mistake-panel"></section>
    </div>
    ${footer("compare")}`;
  const output = byId("comparison-output");
  const matrix = byId("matrix-panel");
  const details = byId("mistake-panel");
  let results;
  let selectedCell;
  let selectedFlower;

  function renderFlower() {
    const data = results[selectedComparison].results.filter(({ row, predicted }) =>
      row.label === selectedCell[0] && predicted === selectedCell[1]
    );
    if (!selectedFlower || !data.some(({ row }) => row.id === selectedFlower)) selectedFlower = data[0].row.id;
    const item = data.find(({ row }) => row.id === selectedFlower);
    details.innerHTML = `
      <label class="field" for="matrix-flower">Flowers in this cell
        <select id="matrix-flower">${data.map(({ row }) => `<option value="${row.id}" ${row.id === selectedFlower ? "selected" : ""}>Flower #${row.id}</option>`).join("")}</select>
      </label>
      <div id="matrix-flower-detail" aria-live="polite">${predictionDetail(item.row, item)}</div>`;
    byId("matrix-flower").addEventListener("change", (event) => {
      selectedFlower = Number(event.target.value);
      const result = data.find(({ row }) => row.id === selectedFlower);
      byId("matrix-flower-detail").innerHTML = predictionDetail(result.row, result);
    });
  }

  function chooseCell(actual, predicted, focus = false) {
    selectedCell = [actual, predicted];
    matrix.innerHTML = `<h2>${models[selectedComparison].name} confusion matrix</h2>
      <p class="caption">Rows show the actual species. Columns show the predicted species. Select a cell to see the flowers in it.</p>
      ${matrixHTML(results[selectedComparison], selectedCell, true)}`;
    matrix.querySelectorAll("button").forEach((button) => {
      button.addEventListener("click", () => chooseCell(Number(button.dataset.actual), Number(button.dataset.predicted), true));
    });
    if (focus) matrix.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    renderFlower();
  }

  function chooseModel(id) {
    selectedComparison = id;
    selectedFlower = undefined;
    output.querySelectorAll(".model-row").forEach((item) => {
      item.setAttribute("aria-current", String(item.dataset.model === id));
    });
    const miss = results[id].results.find(({ row, predicted }) => row.label !== predicted);
    const first = miss ?? results[id].results[0];
    chooseCell(first.row.label, first.predicted);
  }

  function run() {
    results = resultMap(progress.k);
    output.innerHTML = `<div class="scroll-table"><table>
      <thead><tr><th scope="col">Model</th><th scope="col">Practice accuracy</th></tr></thead>
      <tbody>${modelIds.map((id) => `<tr class="model-row" data-model="${id}"><td>
        <button class="text-button" type="button">${models[id].name}</button>
        <small>${models[id].description}</small>
      </td><td class="accuracy">${score(results[id])}</td></tr>`).join("")}</tbody></table></div>`;
    output.querySelectorAll(".model-row button").forEach((button) => {
      button.addEventListener("click", () => chooseModel(button.closest("tr").dataset.model));
    });
    byId("comparison-detail").hidden = false;
    chooseModel(selectedComparison);
    compared = true;
    byId("run-comparison").textContent = "Run again";
    markDone("compare");
  }
  byId("run-comparison").addEventListener("click", run);
  if (compared) run();
}

function renderChallenge() {
  if (progress.submitted) {
    const { model, k, reason } = progress.submitted;
    const metrics = finalTest(model, k);
    const original = evaluate(train(model, k));
    view.innerHTML = `
      ${sectionHead("challenge", "Your test result", "You selected a model using the practice flowers and evaluated it on 30 held-out flowers.")}
      <div class="working-grid">
        <section class="card">
          <h2>${models[model].name}${model === "knn" ? ` · k = ${k}` : ""}</h2>
          <div class="test-score"><strong>${pct(metrics.correct / metrics.total)}</strong><span>${metrics.correct} of ${metrics.total} test predictions correct</span></div>
          <p>Practice accuracy was <strong>${score(original)}</strong>. Scores can differ because the sets contain different flowers.</p>
          <h3>Your reason</h3>
          <p class="reflection" id="submitted-reason"></p>
        </section>
        <section class="card">
          <h2>Test confusion matrix</h2>
          <p class="caption">Rows are actual species. Columns are predicted species.</p>
          ${matrixHTML(metrics)}
        </section>
      </div>
      ${footer("challenge")}`;
    byId("submitted-reason").textContent = reason;
    return;
  }
  const practiceScores = resultMap(progress.k);
  view.innerHTML = `
    ${sectionHead("challenge", "Choose your final model", "Use the practice results to pick one model and explain your choice. Then see how it does on the held-out flowers.")}
    <div class="working-grid">
      <section class="card">
        <h2>Commit to one model</h2>
        <form id="challenge-form" class="form-stack">
          <fieldset class="challenge-options">
            <legend class="caption">Practice scores</legend>
            ${modelIds.map((id) => `<label class="model-option"><input type="radio" name="model" value="${id}" required>
              <span>${models[id].name}${id === "knn" ? ` · k = ${progress.k}` : ""}

              <small>${score(practiceScores[id])}</small></span>
            </label>`).join("")}
          </fieldset>
          <label for="reason">Why did you choose it?
            <textarea id="reason" name="reason" placeholder="Use a score or an observed mistake to support your choice." maxlength="360" required></textarea>
          </label>
          <button class="button" type="submit">Reveal test score</button>
        </form>
      </section>
      <aside class="card">
        <h2>What the test tells you</h2>
        <p>The final 30 flowers played no role in training or choosing your model. Their results give you a fresh comparison with the practice score.</p>
        <p class="alert">The app records one final choice in this browser. Your submitted explanation stays here.</p>
      </aside>
    </div>
    ${footer("challenge")}`;
  const form = byId("challenge-form");
  const reasonField = byId("reason");
  reasonField.addEventListener("input", () => reasonField.setCustomValidity(""));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const reason = reasonField.value.trim();
    if (!reason) {
      reasonField.setCustomValidity("Enter a reason for your choice.");
      reasonField.reportValidity();
      return;
    }
    progress.submitted = { model: data.get("model"), k: progress.k, reason };
    markDone("challenge");
    render("challenge", true);
  });
}

const renderers = {
  explore: renderExplore, train: renderTrain, experiment: renderExperiment,
  compare: renderCompare, challenge: renderChallenge,
};

function render(id, focus = false) {
  plot?.dispose();
  plot = undefined;
  const isPath = id === "path";
  byId("site-layout").classList.toggle("layout-path", isPath);
  byId("lesson-rail").hidden = isPath;
  byId("lesson-links").hidden = isPath;

  if (isPath) {
    document.title = "ML Playground | Learning Path";
    renderLearningPath(view, readLessonPath({
      irisComplete: Boolean(progress.submitted),
      irisFallback: progress.done.size ? (stageIds.find((stage) => !progress.done.has(stage)) ?? "challenge") : null,
      irisSteps: stageIds,
      penguinsStarted: savedPenguinCount() !== null,
      bikeRun: savedBikeComparison(),
    }));
  } else {
    const lesson = additionalLessons[id];
    rememberLessonVisit(lesson ? id : "iris", id);
    byId("lesson-picker").value = lesson ? id : "explore";
    byId("dataset-source").href = lesson?.source ?? "https://doi.org/10.24432/C56C76";
    document.title = `ML Playground | ${lesson?.title ?? "Iris Classification"}`;
    if (lesson) {
      plot = lesson.mount(view, rail, () => recordLessonInspection(id));
    } else {
      updateRail(id);
      renderers[id]();
      view.querySelector("[data-leave]")?.addEventListener("click", (event) => {
        if (event.currentTarget.dataset.leave === "explore") markDone("explore");
      });
    }
  }
  if (focus) {
    const heading = view.querySelector("h1");
    heading.tabIndex = -1;
    window.scrollTo(0, 0);
    heading.focus({ preventScroll: true });
  }
}

byId("lesson-picker").addEventListener("change", (event) => {
  location.hash = event.target.value;
});
document.querySelector(".skip-link").addEventListener("click", (event) => {
  event.preventDefault();
  byId("lesson").focus();
});
window.addEventListener("hashchange", () => {
  if (location.hash === "#lesson") return;
  render(idForHash(), true);
});
render(idForHash());
