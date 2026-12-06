export const series = [
  { key: "actual", label: "Actual rentals", color: "#105d51", width: 2 },
  { key: "model", label: "Linear regression", color: "#7945b8", width: 1.7 },
  { key: "baseline", label: "Median baseline", color: "#a45b1c", width: 1.6, dashed: true },
];

const dateFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
const numberFormat = new Intl.NumberFormat("en");

export function mountBikeChart(canvas, { getDays, getSelected, getVisibleSeries, selectDate }) {
  const context = canvas.getContext("2d");
  let plot;

  function draw() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const days = getDays();
    if (!width || !height || !days.length) return;
    const shown = series.filter(({ key }) => getVisibleSeries().has(key));
    const step = 2500;
    const topValue = Math.ceil(Math.max(...days.flatMap((day) => series.map(({ key }) => day[key]))) / step) * step;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);

    const left = 55;
    const right = width - 19;
    const top = 16;
    const bottom = height - 32;
    const x = (i) => left + i * (right - left) / (days.length - 1);
    const y = (value) => bottom - value * (bottom - top) / topValue;
    plot = { left, right, top, bottom };

    context.font = "12px system-ui, sans-serif";
    context.textBaseline = "middle";
    context.textAlign = "right";
    context.fillStyle = "#625973";
    for (let value = 0; value <= topValue; value += step) {
      context.strokeStyle = "#ebe7f1";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(left, y(value));
      context.lineTo(right, y(value));
      context.stroke();
      context.fillText(numberFormat.format(value), left - 8, y(value));
    }

    const tickCount = width < 470 ? 4 : 7;
    context.textAlign = "center";
    for (let i = 0; i < tickCount; i++) {
      const index = Math.round(i * (days.length - 1) / (tickCount - 1));
      const tick = dateFormat.format(new Date(days[index].date));
      const margin = context.measureText(tick).width / 2;
      context.fillText(tick, Math.max(margin, Math.min(x(index), width - margin)), bottom + 16);
    }

    for (const { key, color, width: lineWidth, dashed } of shown) {
      context.strokeStyle = color;
      context.lineWidth = lineWidth;
      context.setLineDash(dashed ? [6, 4] : []);
      context.beginPath();
      context.moveTo(x(0), y(days[0][key]));
      for (let i = 1; i < days.length; i++) context.lineTo(x(i), y(days[i][key]));
      context.stroke();
    }
    context.setLineDash([]);

    const selected = days.findIndex(({ date }) => date === getSelected());
    if (shown.length && selected >= 0) {
      context.strokeStyle = "#7e708f";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(x(selected), top);
      context.lineTo(x(selected), bottom);
      context.stroke();
      for (const { key, color } of shown) {
        context.fillStyle = color;
        context.strokeStyle = "#fff";
        context.beginPath();
        context.arc(x(selected), y(days[selected][key]), 4, 0, Math.PI * 2);
        context.fill();
        context.stroke();
      }
    }

    canvas.setAttribute("aria-label", shown.length
      ? `Daily rentals chart from ${days[0].date} to ${days.at(-1).date}. Showing ${shown.map(({ label }) => label).join(", ")}. Use the day selector to inspect values.`
      : "Daily rentals chart. Select a series to show its values.");
  }

  function handleClick(event) {
    if (!plot) return;
    const rect = canvas.getBoundingClientRect();
    const posX = event.clientX - rect.left;
    const posY = event.clientY - rect.top;
    const { left, right, top, bottom } = plot;
    if (posX < left || posX > right || posY < top || posY > bottom) return;
    const days = getDays();
    const index = Math.round((posX - left) / (right - left) * (days.length - 1));
    selectDate(days[index].date);
  }

  canvas.addEventListener("click", handleClick);
  const observer = new ResizeObserver(draw);
  observer.observe(canvas);
  draw();
  return {
    draw,
    dispose() {
      observer.disconnect();
      canvas.removeEventListener("click", handleClick);
    },
  };
}
