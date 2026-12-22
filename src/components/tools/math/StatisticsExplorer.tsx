import React, { useCallback, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  ArrowUpDown,
  Download,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  HelpSteps,
  RangeSlider,
  SettingsPanel,
  SettingsToggle,
  ToolPanel,
} from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, downloadCSV } from '@utils';
import {
  DATASET_PRESETS,
  computeSummaryStats,
  formatStat,
  getNiceAxisDomain,
  parseNumberInput,
} from './StatisticsExplorer/statsLogic';
import {
  BoxPlotChart,
  DotPlotChart,
  HistogramChart,
  ScatterPlotChart,
  StemLeafChart,
} from './StatisticsExplorer/StatsCharts';
import type {
  ChartView,
  DistributionShape,
  StatsSettings,
  StdDevMode,
  SummaryStats,
} from './StatisticsExplorer/types';

const CHART_VIEWS: ChartView[] = ['all', 'dot', 'box', 'histogram', 'stem', 'scatter'];

const VIEW_LABELS: Record<ChartView, string> = {
  all: 'All',
  dot: 'Dot',
  box: 'Box',
  histogram: 'Histogram',
  stem: 'Stem-Leaf',
  scatter: 'Scatter',
};

const SHAPE_LABELS: Record<DistributionShape, string> = {
  empty: 'Empty',
  symmetric: 'Symmetric',
  rightSkewed: 'Right-Skewed',
  leftSkewed: 'Left-Skewed',
};

const DEFAULT_SETTINGS: StatsSettings = {
  chartView: 'all',
  binCount: 7,
  stdDevMode: 'sample',
  showOutlierFences: true,
  showFulcrum: true,
  compareEnabled: false,
  showTrendLine: true,
};

const DEFAULT_A = DATASET_PRESETS[1].valuesA;
const DEFAULT_B = DATASET_PRESETS[1].valuesB;

const HELP_CONTENT = (
  <HelpSteps
    titleId="statsexplorer.help.title"
    titleDefault="How to Use Statistics Explorer"
    steps={[
      {
        id: 'statsexplorer.help.step1',
        defaultMessage:
          'Pick a preset dataset, add single numbers, or paste a comma- or space-separated list.',
      },
      {
        id: 'statsexplorer.help.step2',
        defaultMessage:
          'Drag dots left or right on the Dot Plot to see how outliers pull the Mean fulcrum away from the Median.',
      },
      {
        id: 'statsexplorer.help.step3',
        defaultMessage:
          'Switch between All, Dot, Box, Histogram, and Stem-and-Leaf views from the header bar.',
      },
      {
        id: 'statsexplorer.help.step4',
        defaultMessage:
          'Open Settings to adjust histogram bins, toggle 1.5×IQR outlier fences, switch Sample vs Population Std Dev, or enable Dataset B comparison.',
      },
    ]}
  />
);

export const StatisticsExplorer: React.FC = () => {
  const intl = useIntl();
  const isMobile = useIsMobile();
  const { settings: appSettings } = useSettings();
  const soundTheme = appSettings.soundTheme;

  const [settings, setSettings] = useLocalStorage<StatsSettings>(
    'statsexplorer-settings',
    DEFAULT_SETTINGS
  );
  const [valuesA, setValuesA] = useLocalStorage<number[]>(
    'statsexplorer-data-a',
    DEFAULT_A
  );
  const [valuesB, setValuesB] = useLocalStorage<number[]>(
    'statsexplorer-data-b',
    DEFAULT_B
  );

  const [activeSet, setActiveSet] = useState<'A' | 'B'>('A');
  const [addInput, setAddInput] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [isConfigOpen, setIsConfigOpen] = useState(false);

  const currentValues = activeSet === 'A' ? valuesA : valuesB;
  const setCurrentValues = activeSet === 'A' ? setValuesA : setValuesB;

  const statsA = useMemo(
    () => computeSummaryStats(valuesA, settings.stdDevMode),
    [settings.stdDevMode, valuesA]
  );
  const statsB = useMemo(
    () =>
      settings.compareEnabled
        ? computeSummaryStats(valuesB, settings.stdDevMode)
        : null,
    [settings.compareEnabled, settings.stdDevMode, valuesB]
  );

  const domain = useMemo(
    () => getNiceAxisDomain(valuesA, settings.compareEnabled ? valuesB : []),
    [settings.compareEnabled, valuesA, valuesB]
  );

  const handleLoadPreset = useCallback(
    (presetId: string) => {
      const preset = DATASET_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setValuesA([...preset.valuesA]);
      setValuesB([...preset.valuesB]);
      audioEngine.playTick(soundTheme);
    },
    [setValuesA, setValuesB, soundTheme]
  );

  const handleAddValue = useCallback(() => {
    const parsed = parseNumberInput(addInput);
    if (parsed.length === 0) return;
    setCurrentValues((prev) => [...prev, ...parsed].slice(0, 200));
    setAddInput('');
    audioEngine.playTone(540, 0.05, 'sine', 0.07);
  }, [addInput, setCurrentValues]);

  const handleApplyBulk = useCallback(() => {
    const parsed = parseNumberInput(bulkText);
    if (parsed.length === 0) return;
    setCurrentValues(parsed.slice(0, 200));
    setIsBulkOpen(false);
    audioEngine.playTick(soundTheme);
  }, [bulkText, setCurrentValues, soundTheme]);

  const handleRemoveIndex = useCallback(
    (idx: number) => {
      setCurrentValues((prev) => prev.filter((_, i) => i !== idx));
      audioEngine.playTone(340, 0.05, 'sine', 0.06);
    },
    [setCurrentValues]
  );

  const handleUpdatePointA = useCallback(
    (idx: number, nextValue: number) => {
      setValuesA((prev) => {
        if (idx < 0 || idx >= prev.length || prev[idx] === nextValue) return prev;
        const copy = [...prev];
        copy[idx] = nextValue;
        return copy;
      });
    },
    [setValuesA]
  );

  const handleSort = useCallback(() => {
    setCurrentValues((prev) => [...prev].sort((a, b) => a - b));
    audioEngine.playTick(soundTheme);
  }, [setCurrentValues, soundTheme]);

  const handleClear = useCallback(() => {
    setCurrentValues([]);
    audioEngine.playTone(300, 0.06, 'sine', 0.06);
  }, [setCurrentValues]);

  const handleExportCsv = useCallback(() => {
    const maxLen = Math.max(valuesA.length, settings.compareEnabled ? valuesB.length : 0);
    if (maxLen === 0) return;
    const rows = Array.from({ length: maxLen }, (_, i) => {
      const base: Record<string, string | number> = {
        index: i + 1,
        datasetA: valuesA[i] ?? '',
      };
      if (settings.compareEnabled) {
        base.datasetB = valuesB[i] ?? '';
      }
      return base;
    });
    downloadCSV(rows, 'statistics-explorer.csv');
    audioEngine.playSuccess(soundTheme);
  }, [settings.compareEnabled, soundTheme, valuesA, valuesB]);

  const handleReset = useCallback(() => {
    setValuesA([...DEFAULT_A]);
    setValuesB([...DEFAULT_B]);
    setActiveSet('A');
    audioEngine.playTone(300, 0.06, 'sine', 0.06);
  }, [setValuesA, setValuesB]);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-0.5 bg-surface-muted p-1 rounded-xl border border-border overflow-x-auto max-w-[60vw]">
        {CHART_VIEWS.map((view) => (
          <button
            key={view}
            type="button"
            onClick={() => setSettings((prev) => ({ ...prev, chartView: view }))}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
              settings.chartView === view
                ? 'bg-primary text-white'
                : 'text-text-muted hover:text-text'
            }`}
          >
            <FormattedMessage
              id={`statsexplorer.chart.${view}`}
              defaultMessage={VIEW_LABELS[view]}
            />
          </button>
        ))}
      </div>
    ),
    [setSettings, settings.chartView]
  );

  useToolHeader({
    help: HELP_CONTENT,
    info: intl.formatMessage({
      id: 'tool.statsexplorer.info',
      defaultMessage:
        'Explore mean, median, mode, quartiles, IQR outliers, standard deviation, and distribution shape across synchronized Dot, Box, Histogram, and Stem-and-Leaf plots.',
    }),
    onReset: handleReset,
    hasConfig: true,
    onConfigToggle: () => setIsConfigOpen((prev) => !prev),
    actions: headerActions,
  });

  const showDot = settings.chartView === 'all' || settings.chartView === 'dot';
  const showBox = settings.chartView === 'all' || settings.chartView === 'box';
  const showHist =
    settings.chartView === 'all' || settings.chartView === 'histogram';
  const showStem =
    settings.chartView === 'all' || settings.chartView === 'stem';
  const showScatter =
    settings.chartView === 'all' || settings.chartView === 'scatter';

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 540 : 1200}
        padding={16}
        className="bg-surface text-text border-border"
      >
        <div className="flex-1 flex flex-col w-full h-full min-h-0 overflow-y-auto p-3 sm:p-5">
        <div className="w-full max-w-6xl mx-auto flex flex-col gap-4">
          {/* Presets & Data Editor */}
          <div className="bg-surface border border-border rounded-2xl p-3 sm:p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {DATASET_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleLoadPreset(preset.id)}
                    className="px-2.5 py-1 rounded-lg bg-surface-muted border border-border text-xs font-bold text-text hover:bg-primary hover:text-white hover:border-primary transition-colors"
                  >
                    <FormattedMessage
                      id={preset.labelKey}
                      defaultMessage={preset.labelDefault}
                    />
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setBulkText(currentValues.join(', '));
                    setIsBulkOpen((prev) => !prev);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-surface-muted border border-border text-xs font-bold text-text hover:bg-background"
                >
                  <FormattedMessage
                    id="statsexplorer.bulkEdit"
                    defaultMessage="Paste / Edit List"
                  />
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={valuesA.length === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-muted border border-border text-xs font-bold text-text hover:bg-background disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" />
                  <FormattedMessage
                    id="statsexplorer.exportCsv"
                    defaultMessage="CSV"
                  />
                </button>
              </div>
            </div>

            {(settings.compareEnabled || settings.chartView === 'scatter') && (
              <div className="flex items-center gap-1.5">
                {(['A', 'B'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveSet(key)}
                    className={`px-3 py-1 rounded-lg text-xs font-extrabold border transition-colors ${
                      activeSet === key
                        ? key === 'A'
                          ? 'bg-blue-500/20 border-blue-500 text-blue-700 dark:text-blue-300'
                          : 'bg-violet-500/20 border-violet-500 text-violet-700 dark:text-violet-300'
                        : 'bg-surface-muted border-border text-text-muted'
                    }`}
                  >
                    <FormattedMessage
                      id={`statsexplorer.dataset${key}`}
                      defaultMessage={`Dataset ${key}`}
                    />
                  </button>
                ))}
              </div>
            )}

            {isBulkOpen && (
              <div className="flex flex-col gap-2 bg-surface-muted border border-border rounded-xl p-3">
                <textarea
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  rows={2}
                  aria-label="Bulk dataset numbers"
                  placeholder="12, 15, 18, 22, 25..."
                  className="w-full px-3 py-2 rounded-lg bg-surface border border-border text-sm font-mono text-text"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsBulkOpen(false)}
                    className="px-3 py-1 rounded-lg bg-surface border border-border text-xs font-bold text-text"
                  >
                    <FormattedMessage
                      id="statsexplorer.cancel"
                      defaultMessage="Cancel"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyBulk}
                    className="px-3 py-1 rounded-lg bg-primary text-white text-xs font-bold"
                  >
                    <FormattedMessage
                      id="statsexplorer.apply"
                      defaultMessage="Apply"
                    />
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAddValue();
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={addInput}
                  onChange={(e) => setAddInput(e.target.value)}
                  placeholder={intl.formatMessage({
                    id: 'statsexplorer.addPlaceholder',
                    defaultMessage: 'Add value(s)...',
                  })}
                  aria-label="Add number"
                  className="w-36 px-3 py-1.5 rounded-xl bg-surface-muted border border-border text-sm font-bold text-text"
                />
                <button
                  type="submit"
                  aria-label="Add value"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold hover:opacity-90"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <FormattedMessage id="statsexplorer.add" defaultMessage="Add" />
                </button>
              </form>

              <button
                type="button"
                onClick={handleSort}
                disabled={currentValues.length < 2}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-surface-muted border border-border text-xs font-bold text-text hover:bg-background disabled:opacity-40"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <FormattedMessage id="statsexplorer.sort" defaultMessage="Sort" />
              </button>

              <button
                type="button"
                onClick={handleClear}
                disabled={currentValues.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-surface-muted border border-border text-xs font-bold text-text hover:bg-background disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <FormattedMessage id="statsexplorer.clear" defaultMessage="Clear" />
              </button>

              <div className="flex flex-wrap gap-1.5 flex-1 min-w-[200px]">
                {currentValues.map((val, idx) => (
                  <button
                    key={`${idx}-${val}`}
                    type="button"
                    onClick={() => handleRemoveIndex(idx)}
                    aria-label={`Remove ${val}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-muted border border-border text-xs font-bold font-mono text-text hover:bg-red-500/15 hover:border-red-500/40"
                  >
                    {val}
                    <X className="w-3 h-3 text-text-muted" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-4 items-start">
            {/* Synchronized Charts */}
            <div className="flex flex-col gap-4">
              {showDot && (
                <DotPlotChart
                  valuesA={valuesA}
                  statsA={statsA}
                  domain={domain}
                  showFulcrum={settings.showFulcrum}
                  onUpdatePointA={handleUpdatePointA}
                />
              )}
              {showBox && (
                <BoxPlotChart
                  statsA={statsA}
                  statsB={statsB}
                  compareEnabled={settings.compareEnabled}
                  showOutlierFences={settings.showOutlierFences}
                  domain={domain}
                />
              )}
              {showHist && (
                <HistogramChart
                  valuesA={valuesA}
                  valuesB={valuesB}
                  compareEnabled={settings.compareEnabled}
                  binCount={settings.binCount}
                  domain={domain}
                />
              )}
              {showStem && <StemLeafChart valuesA={valuesA} />}
              {showScatter && (
                <ScatterPlotChart
                  valuesX={valuesA}
                  valuesY={valuesB}
                  showTrendLine={settings.showTrendLine ?? true}
                />
              )}
            </div>

            {/* Summary Stats Panel */}
            <div className="flex flex-col gap-3">
              <SummaryCard
                title={intl.formatMessage({
                  id: 'statsexplorer.datasetA',
                  defaultMessage: 'Dataset A',
                })}
                accentClass="text-blue-700 dark:text-blue-300"
                stats={statsA}
                stdDevMode={settings.stdDevMode}
              />
              {settings.compareEnabled && (
                <SummaryCard
                  title={intl.formatMessage({
                    id: 'statsexplorer.datasetB',
                    defaultMessage: 'Dataset B',
                  })}
                  accentClass="text-violet-700 dark:text-violet-300"
                  stats={statsB}
                  stdDevMode={settings.stdDevMode}
                />
              )}
            </div>
          </div>
        </div>
        </div>
      </ToolPanel>

      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
      >
        <div className="flex flex-col gap-4">
          <RangeSlider
            label={intl.formatMessage({
              id: 'statsexplorer.settings.binCount',
              defaultMessage: 'Histogram Bins',
            })}
            value={settings.binCount}
            min={4}
            max={12}
            step={1}
            displayValue={String(settings.binCount)}
            onChange={(binCount) =>
              setSettings((prev) => ({ ...prev, binCount }))
            }
          />

          <div className="flex flex-col gap-1.5">
            <div className="text-xs font-bold text-text-muted">
              <FormattedMessage
                id="statsexplorer.settings.stdDevMode"
                defaultMessage="Standard Deviation Formula"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['sample', 'population'] as StdDevMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() =>
                    setSettings((prev) => ({ ...prev, stdDevMode: mode }))
                  }
                  className={`py-1.5 px-2 rounded-xl border text-xs font-bold transition-colors ${
                    settings.stdDevMode === mode
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-muted border-border text-text'
                  }`}
                >
                  <FormattedMessage
                    id={`statsexplorer.stdMode.${mode}`}
                    defaultMessage={
                      mode === 'sample' ? 'Sample (s, n−1)' : 'Population (σ, n)'
                    }
                  />
                </button>
              ))}
            </div>
          </div>

          <SettingsToggle
            label={intl.formatMessage({
              id: 'statsexplorer.settings.showOutlierFences',
              defaultMessage: '1.5×IQR Outlier Fences',
            })}
            isOn={settings.showOutlierFences}
            onToggle={() =>
              setSettings((prev) => ({
                ...prev,
                showOutlierFences: !prev.showOutlierFences,
              }))
            }
          />

          <SettingsToggle
            label={intl.formatMessage({
              id: 'statsexplorer.settings.showFulcrum',
              defaultMessage: 'Show Mean Fulcrum & Median',
            })}
            isOn={settings.showFulcrum}
            onToggle={() =>
              setSettings((prev) => ({
                ...prev,
                showFulcrum: !prev.showFulcrum,
              }))
            }
          />

          <SettingsToggle
            label={intl.formatMessage({
              id: 'statsexplorer.settings.compareEnabled',
              defaultMessage: 'Compare Dataset B',
            })}
            isOn={settings.compareEnabled}
            onToggle={() =>
              setSettings((prev) => {
                const nextCompare = !prev.compareEnabled;
                if (!nextCompare) setActiveSet('A');
                return { ...prev, compareEnabled: nextCompare };
              })
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'statsexplorer.settings.showTrendLine',
              defaultMessage: 'Show Line of Best Fit',
            })}
            isOn={settings.showTrendLine ?? true}
            onToggle={() =>
              setSettings((prev) => ({
                ...prev,
                showTrendLine: !(prev.showTrendLine ?? true),
              }))
            }
          />
        </div>
      </SettingsPanel>
    </div>
  );
};

interface SummaryCardProps {
  title: string;
  accentClass: string;
  stats: SummaryStats | null;
  stdDevMode: StdDevMode;
}

const SummaryCard: React.FC<SummaryCardProps> = ({
  title,
  accentClass,
  stats,
  stdDevMode,
}) => (
  <div className="bg-surface border border-border rounded-2xl p-4 flex flex-col gap-3">
    <div className="flex items-center justify-between gap-2">
      <h3 className={`text-sm font-black ${accentClass}`}>{title}</h3>
      {stats && (
        <span className="px-2 py-0.5 rounded-full bg-surface-muted border border-border text-[10px] font-extrabold text-text">
          <FormattedMessage
            id={`statsexplorer.shape.${stats.shape}`}
            defaultMessage={SHAPE_LABELS[stats.shape]}
          />
        </span>
      )}
    </div>

    {!stats ? (
      <div className="text-xs text-text-muted py-3 text-center">
        <FormattedMessage
          id="statsexplorer.emptyData"
          defaultMessage="Add at least one number to see plots and statistics."
        />
      </div>
    ) : (
      <>
        <div className="grid grid-cols-2 gap-2">
          <MetricTile label="Mean" labelId="statsexplorer.stat.mean" value={formatStat(stats.mean)} />
          <MetricTile label="Median" labelId="statsexplorer.stat.median" value={formatStat(stats.median)} />
          <MetricTile
            label="Mode"
            labelId="statsexplorer.stat.mode"
            value={
              stats.modes.length === 0
                ? '—'
                : stats.modes.map((m) => formatStat(m)).join(', ')
            }
          />
          <MetricTile
            label={stdDevMode === 'sample' ? 'Std Dev (s)' : 'Std Dev (σ)'}
            labelId={stdDevMode === 'sample' ? 'statsexplorer.stat.stdSample' : 'statsexplorer.stat.stdPop'}
            value={formatStat(stats.stdDev)}
          />
        </div>

        <div className="bg-surface-muted border border-border rounded-xl p-3 flex flex-col gap-1.5 text-xs">
          <StatRow labelId="statsexplorer.stat.count" label="Count (n)" value={String(stats.count)} />
          <StatRow labelId="statsexplorer.stat.minMax" label="Min / Max" value={`${formatStat(stats.min)} / ${formatStat(stats.max)}`} />
          <StatRow labelId="statsexplorer.stat.range" label="Range" value={formatStat(stats.range)} />
          <StatRow labelId="statsexplorer.stat.q1q3" label="Q1 / Q3" value={`${formatStat(stats.q1)} / ${formatStat(stats.q3)}`} />
          <StatRow labelId="statsexplorer.stat.iqr" label="IQR" value={formatStat(stats.iqr)} />
          <StatRow
            labelId="statsexplorer.stat.outliers"
            label="Outliers"
            value={
              stats.outliers.length === 0
                ? 'None'
                : stats.outliers.map((o) => formatStat(o)).join(', ')
            }
            highlight={stats.outliers.length > 0}
          />
        </div>
      </>
    )}
  </div>
);

const MetricTile: React.FC<{ labelId: string; label: string; value: string }> = ({
  labelId,
  label,
  value,
}) => (
  <div className="bg-surface-muted border border-border rounded-xl p-2 text-center">
    <div className="text-[10px] font-bold text-text-muted">
      <FormattedMessage id={labelId} defaultMessage={label} />
    </div>
    <div className="text-base font-black text-text tabular-nums truncate">
      {value}
    </div>
  </div>
);

const StatRow: React.FC<{
  labelId: string;
  label: string;
  value: string;
  highlight?: boolean;
}> = ({ labelId, label, value, highlight }) => (
  <div className="flex items-center justify-between gap-2">
    <span className="font-bold text-text-muted">
      <FormattedMessage id={labelId} defaultMessage={label} />
    </span>
    <span
      className={`font-black font-mono text-right ${
        highlight ? 'text-red-600 dark:text-red-400' : 'text-text'
      }`}
    >
      {value}
    </span>
  </div>
);
