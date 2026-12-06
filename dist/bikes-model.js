import { bikeDays } from "./bikes-data.js";

const rows = bikeDays.map(([date, temperature, workday, actual]) => ({
  date, temperature, workday, actual,
}));
export const trainingYear = "2011";
export const evaluationYear = "2012";
const training = rows.filter(({ date }) => date.startsWith(trainingYear));
const evaluation = rows.filter(({ date }) => date.startsWith(evaluationYear));
export const trainingCount = training.length;
export const evaluationCount = evaluation.length;

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function fitLinearRegression(data) {
  const meanTemperature = mean(data.map(({ temperature }) => temperature));
  const meanWorkday = mean(data.map(({ workday }) => workday));
  const meanRentals = mean(data.map(({ actual }) => actual));
  let temperatureSquared = 0;
  let workdaySquared = 0;
  let temperatureWorkday = 0;
  let temperatureRentals = 0;
  let workdayRentals = 0;

  // Center the inputs and solve the two least-squares equations for the slopes.
  for (const { temperature, workday, actual } of data) {
    const t = temperature - meanTemperature;
    const w = workday - meanWorkday;
    const r = actual - meanRentals;
    temperatureSquared += t * t;
    workdaySquared += w * w;
    temperatureWorkday += t * w;
    temperatureRentals += t * r;
    workdayRentals += w * r;
  }
  const determinant = temperatureSquared * workdaySquared - temperatureWorkday ** 2;
  const temperatureSlope = (temperatureRentals * workdaySquared - workdayRentals * temperatureWorkday) / determinant;
  const workdaySlope = (workdayRentals * temperatureSquared - temperatureRentals * temperatureWorkday) / determinant;
  const intercept = meanRentals - temperatureSlope * meanTemperature - workdaySlope * meanWorkday;
  return ({ temperature, workday }) => intercept + temperatureSlope * temperature + workdaySlope * workday;
}

export function compareBikeModels() {
  const baseline = median(training.map(({ actual }) => actual));
  const predict = fitLinearRegression(training);
  const days = evaluation.map((day) => {
    const model = Math.round(predict(day));
    return {
      ...day,
      baseline,
      model,
      baselineError: Math.abs(baseline - day.actual),
      modelError: Math.abs(model - day.actual),
    };
  });
  return {
    days,
    baseline,
    baselineMae: mean(days.map(({ baselineError }) => baselineError)),
    modelMae: mean(days.map(({ modelError }) => modelError)),
  };
}
