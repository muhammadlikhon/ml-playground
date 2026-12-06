import { mountPlot } from "./plot.js";
import {
  billMedian, compareMeasurements, features, practiceSize, rows, species, training, units,
} from "./penguins-model.js";

const publicSource = "https://allisonhorst.github.io/palmerpenguins/";
const colors = ["#185d7d", "#8b4db4", "#c35a32"];
const plotConfig = {
  axes: [[30, 60, 5], [12, 22, 2], [170, 240, 10], [2500, 6500, 1000]],
  features, species, colors, units, dataset: "Palmer Penguins",
};
const missing = rows.filter((row) => row.values.includes(null));
const progressKey = "penguins-playground-mask-v1";
const defaultCount = 20;
const billFormat = (value) => `${value.toFixed(1)} mm`;

export function savedPenguinCount() {
  try {
    const saved = JSON.parse(localStorage.getItem(progressKey));
    return Number.isInteger(saved) && saved >= 0 && saved <= practiceSize ? saved : null;
  } catch {
    return null;
  }
}

function rememberCount(count) {
  try {
    localStorage.setItem(progressKey, JSON.stringify(count));
  } catch {
    // A private browsing session can still run the experiment without storage.
  }
}

function datasetTable(data) {
  return `<table>
    <thead><tr><th scope="col">Penguin</th><th scope="col">Species</th>
      ${features.map((name, i) => `<th scope="col">${name} (${units[i]})</th>`).join("")}
      <th scope="col">Set</th>
    </tr></thead>
    <tbody>${data.map(({ id, label, values, training: isTraining }) => `<tr>
      <td>#${id}</td><td>${species[label]}</td>
      ${values.map((value, i) => `<td>${value === null ? '<span class="missing-value">Missing</span>' : value.toFixed(i < 2 ? 1 : 0)}</td>`).join("")}
      <td>${values.includes(null) ? "Source only" : isTraining ? "Training" : "Practice"}</td>
    </tr>`).join("")}</tbody>
  </table>`;
}

function score(correct) {
  return `${(correct / practiceSize * 100).toFixed(1)}%`;
}

function exampleDetail(item) {
  return `<div class="prediction-head">
    <h3>Penguin #${item.row.id}</h3>
    <span class="result-pill ${item.changed ? "changed-result" : "same-result"}">${item.changed ? "Prediction changed" : "Same prediction"}</span>
  </div>
  <p class="caption">Actual species <strong>${species[item.row.label]}</strong></p>
  <dl class="penguin-pair">
    <div>
      <dt>Original measurement</dt>
      <dd>${billFormat(item.billLength)}</dd>
      <dt>Original prediction</dt>
      <dd>${species[item.original]}</dd>
    </div>
    <div>
      <dt>Median replacement</dt>
      <dd>${billFormat(billMedian)}</dd>
      <dt>Prediction after filling</dt>
      <dd>${species[item.filled]}</dd>
    </div>
  </dl>`;
}

export function mountPenguinLesson(view, rail, onInspect) {
  const previousCount = savedPenguinCount();
  const count = previousCount ?? defaultCount;
  rail.innerHTML = `
    <p class="rail-label">Penguins lab</p>
    <nav aria-label="Lesson sections">
      <ol class="steps">
        <li><button class="step-link section-jump" data-section="penguin-data"><span class="step-number" aria-hidden="true">1</span>Explore the data</button></li>
        <li><button class="step-link section-jump" data-section="penguin-experiment"><span class="step-number" aria-hidden="true">2</span>Run the experiment</button></li>
        <li><button class="step-link section-jump" data-section="penguin-results"><span class="step-number" aria-hidden="true">3</span>Inspect predictions</button></li>
      </ol>
    </nav>`;

  view.innerHTML = `
    <section class="hero penguins-hero">
      <div class="hero-content">
        <span class="eyebrow">Data preparation · Beginner</span>
        <h1>Palmer Penguins</h1>
        <p>Can you predict a penguin’s species when one of its measurements is missing?</p>
        <ul class="hero-meta"><li>${rows.length} penguins</li><li>4 measurements</li><li>3 species</li></ul>
      </div>
    </section>
    <section id="penguin-data" class="penguin-section" aria-labelledby="penguin-data-heading">
      <div class="explore-grid">
        <div class="card">
          <div class="card-head">
            <div><h2 id="penguin-data-heading" tabindex="-1">Explore the penguins</h2><p>Which species have similar bills?</p></div>
            <select id="penguin-feature-pair" aria-label="Penguin measurements to plot">
              <option value="0,1">Bill measurements</option>
              <option value="2,3">Flipper and body mass</option>
            </select>
          </div>
          <div class="legend" aria-label="Species to display">${species.map((name, i) =>
            `<label style="--dot:${colors[i]}"><input type="checkbox" checked>${name}</label>`).join("")}
          </div>
          <div id="penguin-scatter" class="plot">
            <canvas role="img" aria-label="Scatterplot of Palmer Penguins"></canvas>
            <div class="plot-empty" hidden>Select a species to show its penguins.</div>
            <div class="plot-tip" hidden></div>
          </div>
          <p class="caption">The chart plots ${rows.length - missing.length} penguins with recorded measurements. The table includes all ${rows.length}.</p>
        </div>
        <div class="card">
          <h2>Find the gaps</h2>
          <p>${missing.length} penguins in the source data are missing all four body measurements. You can find them in the table.</p>
          <div class="definition penguin-definition"><strong>Imputation</strong> means filling in a missing value with an estimate. Here you’ll use the middle bill length from the training penguins.</div>
        </div>
      </div>
      <details class="card data-disclosure">
        <summary>View the penguin dataset table</summary>
        <div class="data-inner">
          <label class="inline-check"><input type="checkbox" id="missing-only"> Show only penguins with missing measurements</label>
          <div id="penguin-table" class="scroll-table" tabindex="0" aria-label="Scrollable Palmer Penguins data">${datasetTable(rows)}</div>
          <p class="caption">Source-only rows have no body measurements, so the experiment uses the ${rows.length - missing.length} measured penguins. <a href="${publicSource}" target="_blank" rel="noopener">Palmer Penguins dataset</a></p>
        </div>
      </details>
    </section>
    <section class="card penguin-section experiment-card" id="penguin-experiment" aria-labelledby="penguin-experiment-heading">
      <div class="penguin-experiment-grid">
        <div>
          <h2 id="penguin-experiment-heading" tabindex="-1">Hide a measurement</h2>
          <p>The app uses one K-Nearest Neighbors model trained on ${training.length} penguins. Compare its predictions with the real bill lengths and with some bill lengths replaced by the training median.</p>
          <div class="alert penguin-alert">The app creates these missing values for the exercise. The other three measurements stay available for each practice penguin.</div>
        </div>
        <form class="form-stack penguin-controls" id="penguin-controls">
          <label for="hidden-penguins">Penguins with hidden bill lengths</label>
          <div class="k-display">
            <input id="hidden-penguins" type="range" min="0" max="${practiceSize}" step="1" value="${count}">
            <output id="hide-count" for="hidden-penguins">${count} of ${practiceSize}</output>
          </div>
          <button class="button" type="submit">Run experiment</button>
        </form>
      </div>
    </section>
    <section class="penguin-section" id="penguin-results" aria-labelledby="penguin-results-heading">
      <div class="card">
        <div class="card-head"><h2 id="penguin-results-heading" tabindex="-1">Compare predictions</h2><span id="run-caption" class="caption"></span></div>
        <div id="penguin-score" aria-live="polite"><p class="caption">Run the experiment to compare accuracy and find out which predictions change.</p></div>
      </div>
      <div id="penguin-inspection" class="results-layout" hidden>
        <div class="card">
          <h2>Penguins with hidden bill lengths</h2>
          <p class="caption">Select a penguin to see both predictions.</p>
          <div class="scroll-table affected-table" tabindex="0" aria-label="Scrollable list of affected penguins">
            <table>
              <thead><tr><th scope="col">Penguin</th><th scope="col">Prediction</th></tr></thead>
              <tbody id="penguin-cases"></tbody>
            </table>
          </div>
        </div>
        <div class="card" id="penguin-detail" aria-live="polite"></div>
      </div>
    </section>`;

  const find = (id) => view.querySelector(`#${id}`);
  const filters = [...view.querySelectorAll(".legend input")];
  const pair = find("penguin-feature-pair");
  const plot = mountPlot(find("penguin-scatter"), rows, filters, () => pair.value.split(",").map(Number), plotConfig);
  for (const input of [...filters, pair]) input.addEventListener("change", plot.draw);
  find("missing-only").addEventListener("change", (event) => {
    find("penguin-table").innerHTML = datasetTable(event.target.checked ? missing : rows);
  });
  rail.querySelectorAll("[data-section]").forEach((link) => {
    link.addEventListener("click", () => {
      const section = find(link.dataset.section);
      section.scrollIntoView({ block: "start" });
      section.querySelector("h2").focus({ preventScroll: true });
    });
  });

  const slider = find("hidden-penguins");
  const inspection = find("penguin-inspection");
  const caseList = find("penguin-cases");

  function runExperiment(hiddenCount) {
    const result = compareMeasurements(hiddenCount);
    const changed = result.affected.filter((item) => item.changed).length;
    find("run-caption").textContent = `${hiddenCount} of ${practiceSize} bill lengths hidden`;
    find("penguin-score").innerHTML = `
      <div class="penguin-scores">
        <div><span>Original accuracy</span><strong>${score(result.originalCorrect)}</strong><small>${result.originalCorrect} of ${practiceSize} correct</small></div>
        <div><span>Accuracy after filling</span><strong>${score(result.filledCorrect)}</strong><small>${result.filledCorrect} of ${practiceSize} correct</small></div>
        <div><span>Predictions that changed</span><strong>${changed}</strong><small>${hiddenCount ? `of ${hiddenCount} penguins with hidden bill lengths` : "No bill lengths were hidden"}</small></div>
      </div>
      ${hiddenCount ? `<p class="caption">Missing bill lengths were filled with <strong>${billFormat(billMedian)}</strong>, the median from the ${training.length} training penguins.</p>` : ""}`;
    inspection.hidden = result.affected.length === 0;
    caseList.innerHTML = result.affected.map((item) => `<tr>
      <td><button type="button" class="text-button" data-penguin="${item.row.id}" aria-pressed="false">Penguin #${item.row.id}</button></td>
      <td>${item.changed ? "Changed" : "Same"}</td>
    </tr>`).join("");
    const buttons = [...caseList.querySelectorAll("button")];
    function showCase(index) {
      buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
      find("penguin-detail").innerHTML = exampleDetail(result.affected[index]);
    }
    buttons.forEach((button, i) => button.addEventListener("click", () => {
      showCase(i);
      onInspect();
    }));
    if (buttons.length) showCase(0);
  }

  slider.addEventListener("input", () => {
    find("hide-count").textContent = `${slider.value} of ${practiceSize}`;
  });
  find("penguin-controls").addEventListener("submit", (event) => {
    event.preventDefault();
    const current = Number(slider.value);
    runExperiment(current);
    rememberCount(current);
    find("penguin-results").scrollIntoView({ block: "start" });
  });
  if (previousCount !== null) runExperiment(previousCount);
  return plot;
}
