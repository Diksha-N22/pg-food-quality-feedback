"use client";

import { useEffect, useRef } from "react";
import type { Chart, ChartConfiguration } from "chart.js";

const BRAND = "#0f8f68";
const BRAND_LIGHT = "rgba(15, 143, 104, 0.14)";
const NAVY = "#1d3a5c";
const RED = "#e11d48";
const AMBER = "#f59e0b";

function useChart(config: ChartConfiguration, height: number) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);
  const serialized = JSON.stringify(config);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { Chart: ChartCtor, registerables } = await import("chart.js");
      ChartCtor.register(...registerables);
      if (cancelled || !canvasRef.current) return;
      chartRef.current?.destroy();
      chartRef.current = new ChartCtor(canvasRef.current, config);
    })();

    return () => {
      cancelled = true;
      chartRef.current?.destroy();
      chartRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serialized]);

  return (
    <div className="relative w-full" style={{ height }}>
      <canvas ref={canvasRef} />
    </div>
  );
}

const baseOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      display: false,
      labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, font: { size: 11 } },
    },
    tooltip: {
      backgroundColor: "#0a1727",
      padding: 10,
      cornerRadius: 8,
      titleFont: { size: 11 },
      bodyFont: { size: 11 },
    },
  },
  scales: {
    x: {
      grid: { display: false },
      border: { display: false },
      ticks: { color: "#7f9dc0", font: { size: 10 } },
    },
    y: {
      beginAtZero: true,
      grid: { color: "rgba(15, 33, 54, 0.07)" },
      border: { display: false },
      ticks: { color: "#7f9dc0", font: { size: 10 } },
    },
  },
} satisfies ChartConfiguration["options"];

export function SentimentDoughnut({
  positive,
  negative,
  neutral,
  height = 220,
}: {
  positive: number;
  negative: number;
  neutral: number;
  height?: number;
}) {
  const total = positive + negative + neutral;
  const config: ChartConfiguration<"doughnut"> = {
    type: "doughnut",
    data: {
      labels: ["Positive", "Negative", "Neutral"],
      datasets: [
        {
          data: total === 0 ? [1] : [positive, negative, neutral],
          backgroundColor: total === 0 ? ["#e2e8f0"] : [BRAND, RED, AMBER],
          borderWidth: 0,
          hoverOffset: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "68%",
      plugins: {
        legend: {
          position: "bottom",
          labels: { usePointStyle: true, pointStyle: "circle", boxWidth: 8, font: { size: 11 }, color: "#152c47" },
        },
        tooltip: {
          backgroundColor: "#0a1727",
          callbacks: {
            label: (context) =>
              total === 0 ? " No feedback yet" : ` ${context.label}: ${context.parsed} (${Math.round((Number(context.parsed) / total) * 100)}%)`,
          },
        },
      },
    },
  };
  return useChart(config, height);
}

export function MealRatingChart({
  rows,
  height = 260,
}: {
  rows: { label: string; taste: number; freshness: number; overall: number }[];
  height?: number;
}) {
  const config: ChartConfiguration<"bar"> = {
    type: "bar",
    data: {
      labels: rows.map((row) => row.label),
      datasets: [
        {
          label: "Overall",
          data: rows.map((row) => row.overall),
          backgroundColor: BRAND,
          borderRadius: 6,
          maxBarThickness: 22,
        },
        {
          label: "Taste",
          data: rows.map((row) => row.taste),
          backgroundColor: NAVY,
          borderRadius: 6,
          maxBarThickness: 22,
        },
        {
          label: "Freshness",
          data: rows.map((row) => row.freshness),
          backgroundColor: "#7f9dc0",
          borderRadius: 6,
          maxBarThickness: 22,
        },
      ],
    },
    options: {
      ...baseOptions,
      scales: {
        ...baseOptions.scales,
        y: { ...baseOptions.scales?.y, beginAtZero: true, max: 5, ticks: { stepSize: 1, color: "#7f9dc0", font: { size: 10 } } },
      },
      plugins: {
        ...baseOptions.plugins,
        legend: { ...baseOptions.plugins?.legend, display: true, position: "bottom" },
      },
    },
  };
  return useChart(config, height);
}

export function SentimentTrendChart({
  labels,
  positive,
  negative,
  neutral,
  height = 280,
}: {
  labels: string[];
  positive: number[];
  negative: number[];
  neutral: number[];
  height?: number;
}) {
  const config: ChartConfiguration<"bar"> = {
    type: "bar",
    data: {
      labels,
      datasets: [
        { label: "Positive", data: positive, backgroundColor: BRAND, borderRadius: 5, stack: "sentiment", maxBarThickness: 30 },
        { label: "Negative", data: negative, backgroundColor: RED, borderRadius: 5, stack: "sentiment", maxBarThickness: 30 },
        { label: "Neutral", data: neutral, backgroundColor: AMBER, borderRadius: 5, stack: "sentiment", maxBarThickness: 30 },
      ],
    },
    options: {
      ...baseOptions,
      scales: {
        ...baseOptions.scales,
        x: { ...baseOptions.scales?.x, stacked: true },
        y: { ...baseOptions.scales?.y, stacked: true, ticks: { stepSize: 1, color: "#7f9dc0", font: { size: 10 } } },
      },
      plugins: {
        ...baseOptions.plugins,
        legend: { ...baseOptions.plugins?.legend, display: true, position: "bottom" },
      },
    },
  };
  return useChart(config, height);
}

export function RatingTrendChart({
  labels,
  average,
  height = 240,
}: {
  labels: string[];
  average: number[];
  height?: number;
}) {
  const config: ChartConfiguration<"line"> = {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Average rating",
          data: average,
          borderColor: BRAND,
          backgroundColor: BRAND_LIGHT,
          fill: true,
          tension: 0.35,
          borderWidth: 2,
          pointRadius: 2.5,
          pointBackgroundColor: BRAND,
        },
      ],
    },
    options: {
      ...baseOptions,
      scales: {
        ...baseOptions.scales,
        y: { ...baseOptions.scales?.y, beginAtZero: true, max: 5, ticks: { stepSize: 1, color: "#7f9dc0", font: { size: 10 } } },
      },
    },
  };
  return useChart(config, height);
}

export function CategoryBarChart({
  labels,
  values,
  height = 260,
}: {
  labels: string[];
  values: number[];
  height?: number;
}) {
  const config: ChartConfiguration<"bar"> = {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Reports",
          data: values,
          backgroundColor: labels.map((_, index) => (index === 0 ? NAVY : "#7f9dc0")),
          borderRadius: 6,
          maxBarThickness: 18,
        },
      ],
    },
    options: {
      ...baseOptions,
      indexAxis: "y",
      scales: {
        x: { ...baseOptions.scales?.y, beginAtZero: true, ticks: { stepSize: 1, color: "#7f9dc0", font: { size: 10 } } },
        y: { grid: { display: false }, border: { display: false }, ticks: { color: "#152c47", font: { size: 10 } } },
      },
    },
  };
  return useChart(config, height);
}

export function ParameterRadar({
  taste,
  freshness,
  quantity,
  cleanliness,
  height = 260,
}: {
  taste: number;
  freshness: number;
  quantity: number;
  cleanliness: number;
  height?: number;
}) {
  const config: ChartConfiguration<"radar"> = {
    type: "radar",
    data: {
      labels: ["Taste", "Freshness", "Quantity", "Cleanliness"],
      datasets: [
        {
          label: "Average score",
          data: [taste, freshness, quantity, cleanliness],
          borderColor: BRAND,
          backgroundColor: BRAND_LIGHT,
          pointBackgroundColor: BRAND,
          borderWidth: 2,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        r: {
          min: 0,
          max: 5,
          ticks: { display: false, stepSize: 1 },
          grid: { color: "rgba(15, 33, 54, 0.09)" },
          angleLines: { color: "rgba(15, 33, 54, 0.09)" },
          pointLabels: { color: "#152c47", font: { size: 11 } },
        },
      },
    },
  };
  return useChart(config, height);
}
