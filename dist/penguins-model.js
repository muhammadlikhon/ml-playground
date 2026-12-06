import { penguinRecords, penguinPracticeOrder } from "./penguins-data.js";
import { fitKnn, fitScaler } from "./models.js";

export const species = ["Adélie", "Chinstrap", "Gentoo"];
export const features = ["Bill length", "Bill depth", "Flipper length", "Body mass"];
export const units = ["mm", "mm", "mm", "g"];
export const rows = penguinRecords.map(([id, label, values, training]) => ({ id, label, values, training }));
export const training = rows.filter((row) => row.training);
const byId = new Map(rows.map((row) => [row.id, row]));
const practice = penguinPracticeOrder.map((id) => byId.get(id));
export const practiceSize = practice.length;

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export const billMedian = median(training.map((row) => row.values[0]));
const predict = fitKnn(training, 3, fitScaler(training));
const original = practice.map((row) => ({
  row,
  original: predict(row.values).predicted,
}));

export function compareMeasurements(hiddenCount) {
  const cases = original.map(({ row, original: baseline }, i) => {
    const hidden = i < hiddenCount;
    const [billLength, ...otherMeasurements] = row.values;
    const filled = hidden ? predict([billMedian, ...otherMeasurements]).predicted : baseline;
    return { row, hidden, billLength, original: baseline, filled, changed: baseline !== filled };
  });
  return {
    originalCorrect: cases.filter(({ row, original: baseline }) => row.label === baseline).length,
    filledCorrect: cases.filter(({ row, filled }) => row.label === filled).length,
    affected: cases.filter(({ hidden }) => hidden).sort((a, b) => Number(b.changed) - Number(a.changed)),
  };
}
