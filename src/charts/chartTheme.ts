export interface ChartTheme {
  text: string;
  muted: string;
  faint: string;
  grid: string;
  surface: string;
  primary: string;
  accent: string;
}

const FALLBACK: ChartTheme = {
  text: '#171c2e',
  muted: '#5d6478',
  faint: '#878da0',
  grid: '#e2e5ef',
  surface: '#ffffff',
  primary: '#4f46e5',
  accent: '#0d9488',
};

function cssVar(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

export function readChartTheme(): ChartTheme {
  return {
    text: cssVar('--text', FALLBACK.text),
    muted: cssVar('--text-muted', FALLBACK.muted),
    faint: cssVar('--text-faint', FALLBACK.faint),
    grid: cssVar('--border', FALLBACK.grid),
    surface: cssVar('--surface', FALLBACK.surface),
    primary: cssVar('--primary', FALLBACK.primary),
    accent: cssVar('--accent', FALLBACK.accent),
  };
}

export function pieColor(index: number): string {
  const hue = (index * 137.508 + 220) % 360;
  return `hsl(${hue.toFixed(1)} 62% 56%)`;
}
