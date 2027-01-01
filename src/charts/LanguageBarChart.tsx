import type { ChartConfiguration, ChartOptions } from 'chart.js';
import { useMemo } from 'preact/hooks';
import type { LanguageCount } from '../db/dashboard';
import { ChartCanvas } from './ChartCanvas';
import { readChartTheme } from './chartTheme';

interface LanguageBarChartProps {
  languageStats: LanguageCount[];
  metric: 'entry' | 'grammar';
  theme: 'light' | 'dark';
}

export function LanguageBarChart({ languageStats, metric, theme }: LanguageBarChartProps) {
  const configuration = useMemo<ChartConfiguration<'bar'>>(() => {
    const colors = readChartTheme();
    const isEntry = metric === 'entry';
    const datasetLabel = isEntry ? '詞條數' : '語法數';
    const options: ChartOptions<'bar'> = {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: colors.surface,
          titleColor: colors.text,
          bodyColor: colors.text,
          borderColor: colors.grid,
          borderWidth: 1,
          displayColors: false,
          callbacks: {
            label: (context) => `${datasetLabel}：${context.parsed.y}`,
          },
        },
      },
      scales: {
        x: {
          ticks: {
            color: colors.muted,
            autoSkip: false,
            maxRotation: 45,
            minRotation: 45,
            font: { size: 10 },
          },
          grid: { display: false },
          border: { color: colors.grid },
        },
        y: {
          beginAtZero: true,
          ticks: {
            color: colors.muted,
            precision: 0,
            font: { size: 11 },
          },
          grid: { color: colors.grid },
          border: { display: false },
        },
      },
    };

    return {
      type: 'bar',
      data: {
        labels: languageStats.map((stat) => stat.language.name),
        datasets: [
          {
            label: datasetLabel,
            data: languageStats.map((stat) =>
              isEntry ? stat.entryCount : stat.grammarCount,
            ),
            backgroundColor: isEntry ? colors.primary : colors.accent,
            borderRadius: 6,
            maxBarThickness: 26,
          },
        ],
      },
      options,
    };
  }, [languageStats, metric, theme]);

  const label = metric === 'entry' ? '詞條' : '語法';

  return (
    <ChartCanvas
      configuration={configuration}
      ariaLabel={`各語言${label}量長條圖，共 ${languageStats.length} 種語言`}
    />
  );
}
