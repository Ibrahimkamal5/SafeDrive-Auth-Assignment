import type { ChartOptions } from 'chart.js';

/** Colours the charts take from the SafeDrive design tokens (styles.css), for each theme. */
export interface ChartPalette {
  readonly primary: string;
  readonly primarySoft: string;
  readonly text: string;
  readonly muted: string;
  readonly grid: string;
  readonly surface: string;
}

const LIGHT: ChartPalette = {
  primary: '#2563eb',
  primarySoft: 'rgba(37, 99, 235, 0.12)',
  text: '#0f172a',
  muted: '#64748b',
  grid: '#e5e7eb',
  surface: '#ffffff',
};

const DARK: ChartPalette = {
  primary: '#3b82f6',
  primarySoft: 'rgba(59, 130, 246, 0.18)',
  text: '#e2e8f0',
  muted: '#94a3b8',
  grid: '#223049',
  surface: '#111a2e',
};

export function chartPalette(dark: boolean): ChartPalette {
  return dark ? DARK : LIGHT;
}

/** True when the user asked the operating system for less motion; the charts then draw without animation. */
export function prefersReducedMotion(): boolean {
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** Shared tooltip, font and animation settings, so every chart in the app looks and moves the same way. */
export function baseChartOptions(palette: ChartPalette): ChartOptions {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: prefersReducedMotion() ? false : { duration: 700, easing: 'easeOutQuart' },
    font: { family: "'Inter Variable', system-ui, sans-serif" },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: palette.surface,
        titleColor: palette.text,
        bodyColor: palette.text,
        borderColor: palette.grid,
        borderWidth: 1,
        padding: 10,
        displayColors: false,
      },
    },
  } as ChartOptions;
}
