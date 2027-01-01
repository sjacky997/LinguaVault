import type { ChartConfiguration, ChartOptions } from 'chart.js';
import { useMemo } from 'preact/hooks';
import type { PosCount } from '../db/dashboard';
import { ChartCanvas } from './ChartCanvas';
import { pieColor, readChartTheme } from './chartTheme';

interface PosPieChartProps {
  distribution: PosCount[];
  theme: 'light' | 'dark';
}

export function PosPieChart({ distribution, theme }: PosPieChartProps) {
  const configuration = useMemo<ChartConfiguration<'pie'>>(() => {
    const colors = readChartTheme();
    const options: ChartOptions<'pie'> = {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: colors.muted,
            boxWidth: 10,
            padding: 12,
            font: { size: 11 },
          },
        },
        tooltip: {
          backgroundColor: colors.surface,
          titleColor: colors.text,
          bodyColor: colors.text,
          borderColor: colors.grid,
          borderWidth: 1,
          callbacks: {
            label: (context) => {
              const label = context.label || '';
              return ` ${label}：${context.parsed}`;
            },
          },
        },
      },
    };

    return {
      type: 'pie',
      data: {
        labels: distribution.map((item) => item.pos),
        datasets: [
          {
            data: distribution.map((item) => item.count),
            backgroundColor: distribution.map((_, index) => pieColor(index)),
            borderColor: colors.surface,
            borderWidth: 2,
          },
        ],
      },
      options,
    };
  }, [distribution, theme]);

  return (
    <ChartCanvas
      configuration={configuration}
      ariaLabel={`詞性分佈圓餅圖，共 ${distribution.length} 類`}
    />
  );
}
