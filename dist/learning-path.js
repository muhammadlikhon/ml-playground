const lessons = [
  {
    id: "iris", title: "Iris classification", topic: "Classification",
    start: "explore", review: "challenge", image: "iris",
    description: "Predict a flower’s species, inspect mistakes, and test your model on held-out examples.",
  },
  {
    id: "penguins", title: "Palmer Penguins", topic: "Data preparation",
    start: "penguins", review: "penguins", image: "penguins",
    description: "Fill missing measurements with the training median and see which predictions change.",
  },
  {
    id: "bikes", title: "Bike Sharing", topic: "Regression",
    start: "bikes", review: "bikes", image: "bike",
    description: "Predict daily bike rentals and compare your model’s average error with a baseline.",
  },
];
const namespace = "ml-playground-path-v1";
const session = new Map();

function read(key) {
  try {
    return localStorage.getItem(key) ?? session.get(key);
  } catch {
    return session.get(key);
  }
}

function save(key, value) {
  session.set(key, value);
  try {
    if (localStorage.getItem(key) !== value) localStorage.setItem(key, value);
  } catch {
    // The same session still tracks visits when storage is unavailable.
  }
}

export function rememberLessonVisit(lesson, route) {
  save(`${namespace}:${lesson}:route`, route);
}

export function recordLessonInspection(lesson) {
  save(`${namespace}:${lesson}:complete`, "1");
}

export function readLessonPath({ irisComplete, irisFallback, irisSteps, penguinsStarted, bikeRun }) {
  const irisVisit = read(`${namespace}:iris:route`);
  const irisResume = irisSteps.includes(irisVisit) ? irisVisit : irisFallback;
  const penguinVisit = read(`${namespace}:penguins:route`) === "penguins";
  const bikeVisit = read(`${namespace}:bikes:route`) === "bikes";
  // The previous Bike Sharing UI only saved a non-first day after an explicit selection.
  const priorBikeInspection = bikeRun && /^2012-\d{2}-(?:0[2-9]|[12]\d|3[01])$/.test(bikeRun.date);

  const progress = {
    iris: { started: Boolean(irisResume), complete: irisComplete, resume: irisResume },
    penguins: {
      started: penguinVisit || penguinsStarted,
      complete: read(`${namespace}:penguins:complete`) === "1",
    },
    bikes: {
      started: bikeVisit || Boolean(bikeRun),
      complete: read(`${namespace}:bikes:complete`) === "1" || Boolean(priorBikeInspection),
    },
  };
  return lessons.map((lesson) => {
    const { started, complete, resume } = progress[lesson.id];
    return {
      ...lesson, complete,
      status: complete ? "Complete" : started ? "In progress" : "Ready to start",
      action: complete ? "Review lesson" : started ? "Resume lesson" : "Start lesson",
      link: complete ? lesson.review : resume || lesson.start,
      mainAction: started ? "Resume learning" : "Start learning",
    };
  });
}

export function renderLearningPath(view, progress) {
  const completed = progress.filter((lesson) => lesson.complete).length;
  const next = progress.find((lesson) => !lesson.complete);
  const total = progress.length;
  const progressText = `${completed} of ${total} lessons complete`;
  view.innerHTML = `
    <section class="path-hero" aria-labelledby="path-title">
      <div class="path-intro">
        <p class="path-eyebrow">Learning Path</p>
        <h1 id="path-title">Learn machine learning by doing.</h1>
        <p class="path-intro-copy">Work with real data in three interactive labs. Train a model, change the inputs, and see how the predictions respond.</p>
        ${next ? `<a class="button path-start" href="#${next.link}">${next.mainAction}</a>` : ""}
      </div>
      <div class="path-progress">
        <h2>Your progress</h2>
        <p class="path-progress-count">${progressText}</p>
        <progress class="path-meter" value="${completed}" max="${total}" aria-label="Learning Path progress" aria-valuetext="${progressText}"></progress>
        <p class="path-progress-note">Progress is saved in this browser.</p>
      </div>
    </section>
    <section class="path-curriculum" aria-labelledby="path-lessons">
      <h2 id="path-lessons">The lessons</h2>
      <ol class="path-lessons">
        ${progress.map((lesson, i) => `
          <li class="path-lesson card">
            <div class="path-lesson-image path-image-${lesson.image}">
              <span class="path-position">Lesson ${i + 1}</span>
            </div>
            <div class="path-lesson-body">
              <span class="path-topic">${lesson.topic}</span>
              <h3>${lesson.title}</h3>
              <p>${lesson.description}</p>
              <div class="path-lesson-actions">
                <a class="button button-secondary" href="#${lesson.link}" aria-label="${lesson.action}: ${lesson.title}">${lesson.action}</a>
                <span class="path-status ${lesson.complete ? "path-complete" : ""}">${lesson.status}</span>
              </div>
            </div>
          </li>`).join("")}
      </ol>
    </section>`;
}
