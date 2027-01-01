import type { ChartConfiguration } from 'chart.js';
import { useEffect, useRef } from 'preact/hooks';
import { Chart } from './chartSetup';

interface ChartCanvasProps {
  configuration: ChartConfiguration;
  ariaLabel: string;
}

export function ChartCanvas({ configuration, ariaLabel }: ChartCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const chart = new Chart(canvas, configuration);
    return () => chart.destroy();
  }, [configuration]);

  return (
    <div class="chart-scroll">
      <div class="chart-canvas-wrap">
        <canvas ref={canvasRef} role="img" aria-label={ariaLabel} />
      </div>
    </div>
  );
}
