import { irisRows } from "./iris-data.js";

export const species = ["Setosa", "Versicolor", "Virginica"];
export const features = ["Sepal length", "Sepal width", "Petal length", "Petal width"];
export const colors = ["#8051c8", "#137e68", "#ca536b"];
export const models = {
  knn: { name: "K-Nearest Neighbors", description: "Finds the closest training flowers and uses their species votes." },
  tree: { name: "Decision Tree", description: "Asks a series of questions about flower measurements." },
  logistic: { name: "Logistic Regression", description: "Combines the measurements into a score for each species." },
};
export const rows = irisRows.map(([id, sl, sw, pl, pw, label, split]) => ({
  id, values: [sl, sw, pl, pw], label, split,
}));
export const training = rows.filter((row) => row.split === "train");
export const practice = rows.filter((row) => row.split === "practice");
const test = rows.filter((row) => row.split === "test");

export function fitScaler(data) {
  const mean = data[0].values.map((_, j) =>
    data.reduce((sum, row) => sum + row.values[j], 0) / data.length
  );
  const scale = mean.map((average, j) => {
    const variance = data.reduce((sum, row) => sum + (row.values[j] - average) ** 2, 0) / data.length;
    return Math.sqrt(variance) || 1;
  });
  return (values) => values.map((value, j) => (value - mean[j]) / scale[j]);
}

function classCounts(data) {
  const counts = [0, 0, 0];
  for (const row of data) counts[row.label]++;
  return counts;
}

function argmax(values, order = values.map((_, i) => i)) {
  return order.reduce((best, candidate) => values[candidate] > values[best] ? candidate : best);
}

export function fitKnn(data, k, standardize) {
  const fitted = data.map((row) => ({ row, values: standardize(row.values) }));
  return (values) => {
    const target = standardize(values);
    const neighbors = fitted.map(({ row, values: input }) => ({
      row,
      distance: Math.sqrt(target.reduce((sum, value, j) => sum + (value - input[j]) ** 2, 0)),
    })).sort((a, b) => a.distance - b.distance || a.row.id - b.row.id).slice(0, k);
    const votes = classCounts(neighbors.map(({ row }) => row));
    // If top vote totals tie, prefer the class of the closest voter among them.
    const predicted = argmax(votes, neighbors.map(({ row }) => row.label));
    return { predicted, neighbors, votes };
  };
}

function gini(data) {
  return 1 - classCounts(data).reduce((sum, count) => sum + (count / data.length) ** 2, 0);
}

function growTree(data, depth) {
  const counts = classCounts(data);
  const predicted = argmax(counts);
  if (depth === 3 || counts[predicted] === data.length) return { predicted, counts };
  let best = null;
  features.forEach((_, feature) => {
    const unique = [...new Set(data.map((row) => row.values[feature]))].sort((a, b) => a - b);
    for (let i = 1; i < unique.length; i++) {
      const threshold = (unique[i - 1] + unique[i]) / 2;
      const left = data.filter((row) => row.values[feature] <= threshold);
      const right = data.filter((row) => row.values[feature] > threshold);
      const impurity = (left.length * gini(left) + right.length * gini(right)) / data.length;
      if (!best || impurity < best.impurity - 1e-12) {
        best = { feature, threshold, left, right, impurity };
      }
    }
  });
  if (!best) return { predicted, counts };
  return {
    feature: best.feature,
    threshold: best.threshold,
    left: growTree(best.left, depth + 1),
    right: growTree(best.right, depth + 1),
  };
}

function fitTree(data) {
  const root = growTree(data, 0);
  return (values) => {
    let node = root;
    const rules = [];
    while (node.feature !== undefined) {
      const value = values[node.feature];
      const goesLeft = value <= node.threshold;
      rules.push({ feature: node.feature, threshold: node.threshold, value, goesLeft });
      node = goesLeft ? node.left : node.right;
    }
    return { predicted: node.predicted, rules, counts: node.counts };
  };
}

function dot(a, b) {
  return a.reduce((sum, value, i) => sum + value * b[i], 0);
}

function classProbabilities(weights, input) {
  const scores = weights.map((weight) => dot(weight, input));
  const high = Math.max(...scores);
  const exp = scores.map((score) => Math.exp(score - high));
  const sum = exp.reduce((total, item) => total + item, 0);
  return exp.map((value) => value / sum);
}

function fitLogistic(data, standardize) {
  const examples = data.map(({ values, label }) => ({ input: [1, ...standardize(values)], label }));
  const zeros = () => Array.from({ length: 3 }, () => Array(5).fill(0));
  const weights = zeros();
  const learningRate = 0.3;
  const penalty = 0.015;
  for (let epoch = 0; epoch < 600; epoch++) {
    const gradients = zeros();
    for (const { input, label } of examples) {
      const probabilities = classProbabilities(weights, input);
      probabilities.forEach((probability, c) => {
        const error = probability - Number(c === label);
        input.forEach((value, j) => { gradients[c][j] += error * value; });
      });
    }
    weights.forEach((weight, c) => weight.forEach((value, j) => {
      const regularization = j === 0 ? 0 : penalty * value;
      weight[j] -= learningRate * (gradients[c][j] / examples.length + regularization);
    }));
  }
  return (values) => {
    const probabilities = classProbabilities(weights, [1, ...standardize(values)]);
    return { predicted: argmax(probabilities), probabilities };
  };
}

const cache = new Map();

export function train(model, k) {
  const key = model === "knn" ? `knn-${k}` : model;
  if (cache.has(key)) return cache.get(key);
  const standardize = fitScaler(training);
  const fit = {
    knn: () => fitKnn(training, k, standardize),
    tree: () => fitTree(training),
    logistic: () => fitLogistic(training, standardize),
  };
  const predict = fit[model]();
  cache.set(key, predict);
  return predict;
}

export function evaluate(predict, data = practice) {
  const results = data.map((row) => ({ row, ...predict(row.values) }));
  const matrix = Array.from({ length: 3 }, () => [0, 0, 0]);
  let correct = 0;
  for (const { row, predicted } of results) {
    matrix[row.label][predicted]++;
    if (row.label === predicted) correct++;
  }
  return { results, matrix, correct, total: data.length };
}

export function finalTest(model, k) {
  return evaluate(train(model, k), test);
}
