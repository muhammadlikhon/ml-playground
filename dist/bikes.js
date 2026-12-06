import { compareBikeModels, evaluationCount, evaluationYear, trainingCount, trainingYear } from "./bikes-model.js";
import { mountBikeChart, series } from "./bikes-chart.js";

export const bikeSource = "https://doi.org/10.24432/C5W894";
const progressKey = "bike-playground-comparison-v1";
const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
const monthFormat = new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" });
const numberFormat = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });
const months = Array.from({ length: 12 }, (_, i) => {
  const value = String(i + 1).padStart(2, "0");
  return { value, label: monthFormat.format(new Date(`${evaluationYear}-${value}-01`)) };
});
const formatDate = (date) => dateFormat.format(new Date(date));
const formatNumber = (number) => numberFormat.format(number);

export function savedBikeComparison() {
  try {
    const saved = JSON.parse(localStorage.getItem(progressKey));
    return typeof saved?.date === "string" ? saved : null;
  } catch {
    return null;
  }
}

function saveProgress(month, date) {
  try {
    localStorage.setItem(progressKey, JSON.stringify({ month, date }));
  } catch {
    // The interactive comparison works when browser storage is unavailable.
  }
}

function dayDetails(day) {
  return `<div class="prediction-head">
    <h3>${formatDate(day.date)}</h3>
    <span class="bike-day-type">${day.workday ? "Working day" : "Weekend or holiday"}</span>
  </div>
  <p class="caption">Scaled temperature <strong>${day.temperature.toFixed(3)}</strong></p>
  <dl class="bike-values">
    <div><dt>Actual rentals</dt><dd>${formatNumber(day.actual)}</dd></div>
    <div><dt>Median prediction</dt><dd>${formatNumber(day.baseline)}</dd><dd class="daily-error">${formatNumber(day.baselineError)} rentals off</dd></div>
    <div><dt>Linear prediction</dt><dd>${formatNumber(day.model)}</dd><dd class="daily-error">${formatNumber(day.modelError)} rentals off</dd></div>
  </dl>`;
}

export function mountBikeLesson(view, rail, onInspect) {
  rail.innerHTML = `
    <p class="rail-label">Bike Sharing lab</p>
    <nav aria-label="Lesson sections">
      <ol class="steps">
        <li><button class="step-link section-jump" data-section="bike-setup"><span class="step-number" aria-hidden="true">1</span>Explore the models</button></li>
        <li><button class="step-link section-jump" data-section="bike-results"><span class="step-number" aria-hidden="true">2</span>Compare predictions</button></li>
        <li><button class="step-link section-jump" data-section="bike-inspection" id="bike-inspection-link" hidden><span class="step-number" aria-hidden="true">3</span>Inspect a day</button></li>
      </ol>
    </nav>`;
  view.innerHTML = `
    <section class="hero bike-hero">
      <div class="hero-content">
        <span class="eyebrow">Regression · Beginner</span>
        <h1>Bike Sharing</h1>
        <p>Can temperature and the type of day help us predict how many bikes people will rent?</p>
        <ul class="hero-meta"><li>${trainingCount + evaluationCount} days</li><li>Capital Bikeshare</li></ul>
      </div>
    </section>
    <div class="bike-layout bike-section" id="bike-setup">
      <section class="card bike-methods" aria-labelledby="bike-setup-heading">
        <h2 id="bike-setup-heading" tabindex="-1">Two ways to predict rentals</h2>
        <div class="bike-method"><span class="bike-method-mark median-mark" aria-hidden="true"></span>
          <div><h3>Median baseline</h3><p>Predict the same number every day using the middle rental count from the training year.</p></div>
        </div>
        <div class="bike-method"><span class="bike-method-mark linear-mark" aria-hidden="true"></span>
          <div><h3>Linear regression</h3><p>Learn how to estimate daily rentals from temperature and whether the day is a working day.</p></div>
        </div>
        <p class="caption">The dataset records temperature on a 0–1 scale.</p>
      </section>
      <section class="card bike-split" aria-labelledby="bikes-split-heading">
        <h2 id="bikes-split-heading">From earlier to later dates</h2>
        <div class="bike-years">
          <div><strong>${trainingYear}</strong><span>Train on ${trainingCount} days</span></div>
          <div><strong>${evaluationYear}</strong><span>Evaluate on ${evaluationCount} days</span></div>
        </div>
        <p class="caption">Both methods estimate rentals for the same later dates. The regression uses the weather recorded on those days.</p>
        <button class="button" type="button" id="run-bike-comparison">Run comparison</button>
      </section>
    </div>
    <section class="bike-section card" id="bike-results" aria-labelledby="bike-results-heading">
      <h2 id="bike-results-heading" tabindex="-1">Compare errors</h2>
      <p class="caption">Mean absolute error (MAE) is how far the predictions were off per day, on average. Lower is better.</p>
      <p class="bike-awaiting caption" id="bikes-awaiting">Run the comparison to see the results for ${evaluationYear}.</p>
      <div id="bike-scores" aria-live="polite" hidden></div>
    </section>
    <div id="bike-observations" hidden>
      <section class="bike-section card" aria-labelledby="bike-chart-heading">
        <div class="card-head">
          <div><h2 id="bike-chart-heading">Daily rentals in ${evaluationYear}</h2><p>Select a day on the chart or use the day picker.</p></div>
          <label class="bike-field" for="bike-month">Date range
            <select id="bike-month">
              <option value="">All of ${evaluationYear}</option>
              ${months.map(({ value, label }) => `<option value="${value}">${label}</option>`).join("")}
            </select>
          </label>
        </div>
        <div class="legend bike-legend" aria-label="Chart series">
          ${series.map(({ key, label, color }) => `<label style="--dot:${color}"><input type="checkbox" data-series="${key}" checked>${label}</label>`).join("")}
        </div>
        <div class="bike-plot">
          <canvas id="bikes-canvas" role="img" aria-label="Daily rentals chart"></canvas>
        </div>
      </section>
      <section class="bike-section card" id="bike-inspection" aria-labelledby="bike-inspection-heading">
        <div class="card-head">
          <div><h2 id="bike-inspection-heading" tabindex="-1">Inspect a day</h2><p>Find a day when the model with the lower MAE still missed badly.</p></div>
          <button class="button button-secondary" type="button" id="largest-bike-miss">Find largest model miss</button>
        </div>
        <label class="bike-field bike-day-picker" for="bike-day">Evaluation day<select id="bike-day"></select></label>
        <div id="bike-day-detail" aria-live="polite"></div>
      </section>
    </div>
    <p class="bike-credit caption">Data from Hadi Fanaee-T, <a href="${bikeSource}" target="_blank" rel="noopener">UCI Bike Sharing</a>. The lesson uses four fields from the daily records. <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.</p>`;

  const find = (id) => view.querySelector(`#${id}`);
  const monthPicker = find("bike-month");
  const dayPicker = find("bike-day");
  const seriesControls = [...view.querySelectorAll("[data-series]")];
  let comparison;
  let chart;
  let visibleDays = [];

  function selectDate(date) {
    const day = visibleDays.find((item) => item.date === date);
    if (!day) return;
    dayPicker.value = day.date;
    find("bike-day-detail").innerHTML = dayDetails(day);
    chart?.draw();
    saveProgress(monthPicker.value, day.date);
  }

  function inspectDate(date) {
    selectDate(date);
    onInspect();
  }

  function setDateRange(preferredDate) {
    const month = monthPicker.value;
    visibleDays = month
      ? comparison.days.filter(({ date }) => date.slice(5, 7) === month)
      : comparison.days;
    dayPicker.innerHTML = visibleDays.map(({ date }) =>
      `<option value="${date}">${formatDate(date)}</option>`
    ).join("");
    const selected = visibleDays.find(({ date }) => date === preferredDate) ?? visibleDays[0];
    selectDate(selected.date);
  }

  function runComparison(preferred) {
    comparison = compareBikeModels();
    const { baseline, baselineMae, modelMae } = comparison;
    find("bike-scores").innerHTML = `
      <div class="bike-scores">
        <div><h3>Median baseline</h3><strong>${formatNumber(baselineMae)}</strong><span>rentals per day off on average</span></div>
        <div><h3>Linear regression</h3><strong>${formatNumber(modelMae)}</strong><span>rentals per day off on average</span></div>
      </div>
      <p class="caption">The baseline predicts <strong>${formatNumber(baseline)} rentals</strong> every day. Scores cover all ${evaluationCount} evaluation days.</p>`;
    find("bikes-awaiting").hidden = true;
    find("bike-scores").hidden = false;
    find("bike-observations").hidden = false;
    rail.querySelector("#bike-inspection-link").hidden = false;
    monthPicker.value = months.some(({ value }) => value === preferred?.month) ? preferred.month : "";
    setDateRange(preferred?.date);
    if (!chart) {
      chart = mountBikeChart(find("bikes-canvas"), {
        getDays: () => visibleDays,
        getSelected: () => dayPicker.value,
        getVisibleSeries: () => new Set(seriesControls.filter((input) => input.checked).map((input) => input.dataset.series)),
        selectDate: inspectDate,
      });
    }
  }

  for (const link of rail.querySelectorAll("[data-section]")) {
    link.addEventListener("click", () => {
      const section = find(link.dataset.section);
      section.scrollIntoView({ block: "start" });
      section.querySelector("h2").focus({ preventScroll: true });
      if (section.id === "bike-inspection") onInspect();
    });
  }
  find("run-bike-comparison").addEventListener("click", () => {
    runComparison({ month: monthPicker.value, date: dayPicker.value });
    find("bike-results").scrollIntoView({ block: "start" });
    find("bike-results-heading").focus({ preventScroll: true });
  });
  monthPicker.addEventListener("change", () => setDateRange(dayPicker.value));
  dayPicker.addEventListener("change", () => inspectDate(dayPicker.value));
  seriesControls.forEach((input) => input.addEventListener("change", () => chart?.draw()));
  find("largest-bike-miss").addEventListener("click", () => {
    const largest = visibleDays.reduce((worst, day) => day.modelError > worst.modelError ? day : worst);
    inspectDate(largest.date);
  });
  const saved = savedBikeComparison();
  if (saved) runComparison(saved);
  return { dispose: () => chart?.dispose() };
}
