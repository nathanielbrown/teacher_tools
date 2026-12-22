export type ChartView = 'all' | 'dot' | 'box' | 'histogram' | 'stem' | 'scatter';

export type StdDevMode = 'sample' | 'population';

export type DistributionShape = 'empty' | 'symmetric' | 'rightSkewed' | 'leftSkewed';

export interface StatsSettings {
  chartView: ChartView;
  binCount: number;
  stdDevMode: StdDevMode;
  showOutlierFences: boolean;
  showFulcrum: boolean;
  compareEnabled: boolean;
  showTrendLine: boolean;
}

export interface RegressionResult {
  n: number;
  slope: number;
  intercept: number;
  r: number;
  rSquared: number;
}

export interface DatasetPreset {
  id: string;
  labelKey: string;
  labelDefault: string;
  valuesA: number[];
  valuesB: number[];
}

export interface SummaryStats {
  count: number;
  sorted: number[];
  min: number;
  max: number;
  sum: number;
  mean: number;
  median: number;
  modes: number[];
  range: number;
  q1: number;
  q3: number;
  iqr: number;
  lowerFence: number;
  upperFence: number;
  outliers: number[];
  whiskerMin: number;
  whiskerMax: number;
  variance: number;
  stdDev: number;
  shape: DistributionShape;
}

export interface HistogramBin {
  start: number;
  end: number;
  count: number;
  label: string;
}

export interface StemLeafRow {
  stem: number;
  leaves: number[];
}
