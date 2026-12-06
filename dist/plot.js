import { colors, features, species } from "./models.js";

const irisAxes = [
  [4, 8, 1],
  [1.5, 4.5, .5],
  [0, 7.5, 1.5],
  [0, 3, .5],
];

const irisPlot = {
  axes: irisAxes, features, species, colors, units: ["cm", "cm", "cm", "cm"], dataset: "Iris",
};

export function mountPlot(host, data, filters, getPair, config = irisPlot) {
  const { axes, features, species, colors, units, dataset } = config;
  const canvas = host.querySelector("canvas");
  const tooltip = host.querySelector(".plot-tip");
  const empty = host.querySelector(".plot-empty");
  const context = canvas.getContext("2d");
  let points = [];

  function draw() {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (width === 0 || height === 0) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    const [xFeature, yFeature] = getPair();
    const [xmin, xmax, xstep] = axes[xFeature];
    const [ymin, ymax, ystep] = axes[yFeature];
    const left = 49;
    const right = width - 14;
    const top = 12;
    const bottom = height - 43;
    const x = (value) => left + (value - xmin) / (xmax - xmin) * (right - left);
    const y = (value) => bottom - (value - ymin) / (ymax - ymin) * (bottom - top);

    function line(x1, y1, x2, y2, color) {
      context.strokeStyle = color;
      context.beginPath();
      context.moveTo(x1, y1);
      context.lineTo(x2, y2);
      context.stroke();
    }
    context.font = "12px system-ui, sans-serif";
    context.fillStyle = "#625973";
    context.textAlign = "center";
    for (let value = xmin; value <= xmax; value += xstep) {
      line(x(value), top, x(value), bottom, "#eee9f4");
      context.fillText(String(value), x(value), bottom + 17);
    }
    context.textAlign = "right";
    for (let value = ymin; value <= ymax; value += ystep) {
      line(left, y(value), right, y(value), "#eee9f4");
      context.fillText(String(value), left - 7, y(value) + 4);
    }
    line(left, bottom, right, bottom, "#c8bfd5");
    line(left, bottom, left, top, "#c8bfd5");
    context.font = "600 12px system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText(`${features[xFeature]} (${units[xFeature]})`, (left + right) / 2, height - 4);
    context.save();
    context.translate(12, (top + bottom) / 2);
    context.rotate(-Math.PI / 2);
    context.fillText(`${features[yFeature]} (${units[yFeature]})`, 0, 0);
    context.restore();

    points = data.filter((row) => filters[row.label].checked && row.values[xFeature] != null && row.values[yFeature] != null).map((row) => ({
      row, x: x(row.values[xFeature]), y: y(row.values[yFeature]),
    }));
    for (const point of points) {
      context.fillStyle = colors[point.row.label];
      context.strokeStyle = "#fff";
      context.globalAlpha = .83;
      context.beginPath();
      context.arc(point.x, point.y, 4.7, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    }
    context.globalAlpha = 1;
    empty.hidden = points.length > 0;
    tooltip.hidden = true;
    canvas.setAttribute("aria-label", `Scatterplot of ${points.length} ${dataset} rows, ${features[xFeature]} by ${features[yFeature]}. Measurements are available in the data table.`);
  }

  function getPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;
    return points.reduce((best, point) => {
      const distance = Math.hypot(point.x - mouseX, point.y - mouseY);
      return distance < 10 && (!best || distance < best.distance) ? { point, distance } : best;
    }, null)?.point;
  }

  function showTooltip(event) {
    const point = getPoint(event);
    tooltip.hidden = !point;
    if (!point) return;
    const [xFeature, yFeature] = getPair();
    const { row } = point;
    const sameUnit = units[xFeature] === units[yFeature];
    const xValue = sameUnit ? row.values[xFeature] : `${row.values[xFeature]} ${units[xFeature]}`;
    tooltip.textContent = `#${row.id} · ${species[row.label]} · ${xValue} × ${row.values[yFeature]} ${units[yFeature]}`;
    tooltip.style.left = `${Math.max(0, Math.min(point.x + 8, host.clientWidth - tooltip.offsetWidth))}px`;
    tooltip.style.top = `${Math.max(0, point.y - 34)}px`;
  }

  canvas.addEventListener("pointermove", showTooltip);
  canvas.addEventListener("pointerdown", showTooltip);
  canvas.addEventListener("pointerleave", () => { tooltip.hidden = true; });
  const resize = new ResizeObserver(draw);
  resize.observe(host);
  draw();
  return { draw, dispose: () => resize.disconnect() };
}
