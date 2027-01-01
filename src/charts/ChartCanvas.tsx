import type { Chart as ChartInstance, ChartConfiguration } from 'chart.js';
import { useEffect, useRef } from 'preact/hooks';

interface ChartCanvasProps {
  configuration: ChartConfiguration;
  ariaLabel: string;
}

export function ChartCanvas({ configuration, ariaLabel }: ChartCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    let chart: ChartInstance | null = null;

    void import('./chartSetup')
      .then(({ Chart }) => {
        if (cancelled) return;
        chart = new Chart(canvas, configuration);
      })
      .catch((error: unknown) => {
        console.error('[LinguaVault] 無法載入圖表模組', error);
      });

    return () => {
      cancelled = true;
      chart?.destroy();
      chart = null;
    };
  }, [configuration]);

  return (
    <div class="chart-scroll">
      <div class="chart-canvas-wrap">
        <canvas ref={canvasRef} role="img" aria-label={ariaLabel} />
      </div>
    </div>
  );
}
