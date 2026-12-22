import React, { useCallback, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Clock,
  Compass,
  Database,
  Download,
  Flame,
  Gamepad2,
  Layers,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { MAIN_TABS, tools } from '@data/tools';
import type { Tool } from '@data/tools';
import { HelpSteps, ModalDialog, ThemeIcon } from '@shared';
import {
  calculateStorageSummary,
  calculateStreak,
  downloadCSV,
  formatDurationShort,
  getLastNDaysActivity,
  getLocalDateKey,
  getUsageStats,
  navigateTo,
  readClassroomSnapshot,
  resetUsageStats,
} from '@utils';
import type { StatsCsvRow, ToolUsageEntry } from '@utils';

export const StatsDashboard: React.FC<StatsDashboardProps> = ({
  preActions,
  onOpenWordManager,
}) => {
  const { settings } = useSettings();
  const intl = useIntl();
  const isEarlyYears = settings.theme === 'early-years';

  const [refreshTick, setRefreshTick] = useState(0);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  const handleOpenResetModal = useCallback(() => {
    setIsResetModalOpen(true);
  }, []);

  const handleConfirmReset = useCallback(() => {
    resetUsageStats();
    setIsResetModalOpen(false);
    setRefreshTick((prev) => prev + 1);
  }, []);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-4">
        {preActions}
      </div>
    ),
    [preActions]
  );

  useToolHeader({
    help: STATS_HELP,
    onReset: handleOpenResetModal,
    actions: headerActions,
  });

  const dashboardData = useMemo(() => {
    // refreshTick intentionally invalidates memoized localStorage snapshots after reset
    void refreshTick;

    const toolMap = new Map<string, Tool>();
    for (const tool of tools) {
      if (!tool.hidden && !toolMap.has(tool.id)) {
        toolMap.set(tool.id, tool);
      }
    }
    const uniqueTools = Array.from(toolMap.values());

    const usageStats = getUsageStats();
    const snapshot = readClassroomSnapshot();
    const storageSummary = calculateStorageSummary();

    const trackedEntries: TrackedToolItem[] = Object.entries(usageStats.tools)
      .map(([id, entry]) => {
        const tool = toolMap.get(id);
        return tool && entry.visits > 0 ? { tool, entry } : null;
      })
      .filter((item): item is TrackedToolItem => item !== null)
      .sort((a, b) => b.entry.visits - a.entry.visits || b.entry.totalSeconds - a.entry.totalSeconds);

    const topTools = trackedEntries.slice(0, 5);
    const maxTopVisits = topTools[0]?.entry.visits ?? 1;

    const last7Days = getLastNDaysActivity(usageStats, 7);
    const maxDayVisits = Math.max(1, ...last7Days.map((day) => day.visits));
    const todayKey = getLocalDateKey();
    const todayVisits = last7Days[last7Days.length - 1]?.visits ?? 0;
    const streakDays = calculateStreak(usageStats);

    const areaStats: AreaStatItem[] = MAIN_TABS.map((tab) => {
      const sectionToolsMap = new Map<string, Tool>();
      for (const tool of tools) {
        if (!tool.hidden && tool.mainSection === tab.id && !sectionToolsMap.has(tool.id)) {
          sectionToolsMap.set(tool.id, tool);
        }
      }
      const sectionTools = Array.from(sectionToolsMap.values());
      const exploredCount = sectionTools.filter(
        (tool) => (usageStats.tools[tool.id]?.visits ?? 0) > 0
      ).length;
      const totalVisits = sectionTools.reduce(
        (sum, tool) => sum + (usageStats.tools[tool.id]?.visits ?? 0),
        0
      );

      return {
        id: tab.id,
        labelId: tab.labelId,
        color: tab.color,
        totalTools: sectionTools.length,
        exploredCount,
        totalVisits,
      };
    });

    const totalStudents = settings.classes.reduce((sum, cls) => sum + cls.students.length, 0);

    return {
      uniqueToolsCount: uniqueTools.length,
      usedToolsCount: trackedEntries.length,
      usageStats,
      trackedEntries,
      topTools,
      maxTopVisits,
      last7Days,
      maxDayVisits,
      todayKey,
      todayVisits,
      streakDays,
      areaStats,
      snapshot,
      storageSummary,
      classCount: settings.classes.length,
      totalStudents,
    };
  }, [refreshTick, settings.classes]);

  const handleExportCsv = useCallback(() => {
    if (dashboardData.trackedEntries.length === 0) return;

    const rows: StatsCsvRow[] = dashboardData.trackedEntries.map(({ tool, entry }) => ({
      toolId: tool.id,
      toolName: intl.formatMessage({ id: `tool.${tool.id}.name`, defaultMessage: tool.name }),
      area: tool.mainSection,
      visits: entry.visits,
      minutes: Math.round((entry.totalSeconds / 60) * 10) / 10,
      lastUsed: entry.lastUsed,
    }));

    downloadCSV(rows, `classrex_stats_${getLocalDateKey()}.csv`);
  }, [dashboardData.trackedEntries, intl]);

  const handleOpenTool = useCallback((tool: Tool) => {
    const tabPath = tool.mainSection.replace(/\s+/g, '');
    navigateTo(`/${tabPath}/${tool.id}`);
  }, []);

  const marblePercent = Math.min(
    100,
    Math.round((dashboardData.snapshot.marbleCount / dashboardData.snapshot.marbleTarget) * 100)
  );

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-6">
      {/* Overview KPI Cards */}
      <section aria-label={intl.formatMessage({ id: 'config.tabs.stats', defaultMessage: 'Stats' })}>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          <KpiCard
            icon={<Compass size={20} />}
            iconBgClass="bg-primary/10 text-primary"
            label={<FormattedMessage id="config.stats.kpi.tools_used" defaultMessage="Tools Used" />}
            value={`${dashboardData.usedToolsCount}`}
            subtitle={
              <FormattedMessage
                id="config.stats.kpi.tools_of"
                defaultMessage="of {total} tools"
                values={{ total: dashboardData.uniqueToolsCount }}
              />
            }
          />
          <KpiCard
            icon={<BarChart3 size={20} />}
            iconBgClass="bg-secondary/10 text-secondary"
            label={<FormattedMessage id="config.stats.kpi.total_opens" defaultMessage="Total Opens" />}
            value={`${dashboardData.usageStats.totalVisits}`}
            subtitle={
              <FormattedMessage
                id="config.stats.activity.today"
                defaultMessage="Today: {count}"
                values={{ count: dashboardData.todayVisits }}
              />
            }
          />
          <KpiCard
            icon={<Clock size={20} />}
            iconBgClass="bg-accent/10 text-accent"
            label={<FormattedMessage id="config.stats.kpi.time_used" defaultMessage="Time Used" />}
            value={formatDurationShort(dashboardData.usageStats.totalSeconds)}
            subtitle={
              <FormattedMessage
                id="config.stats.activity.streak"
                defaultMessage="Streak: {days}d"
                values={{ days: dashboardData.streakDays }}
              />
            }
          />
          <KpiCard
            icon={<Users size={20} />}
            iconBgClass="bg-info-bg text-info"
            label={<FormattedMessage id="config.stats.kpi.classes" defaultMessage="Classes" />}
            value={`${dashboardData.classCount}`}
            subtitle={
              <FormattedMessage
                id="config.stats.kpi.students_count"
                defaultMessage="{count} students"
                values={{ count: dashboardData.totalStudents }}
              />
            }
          />
        </div>
      </section>

      {/* Last 7 Days Activity */}
      <section className="glass-card p-5 md:p-6 rounded-[2rem] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Activity size={20} className="text-primary" />
            <h3 className="text-lg font-black text-text tracking-tight">
              <FormattedMessage id="config.stats.activity.title" defaultMessage="Last 7 Days" />
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-info-bg text-info text-xs font-bold">
              <FormattedMessage
                id="config.stats.activity.today"
                defaultMessage="Today: {count}"
                values={{ count: dashboardData.todayVisits }}
              />
            </span>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-warning-bg text-warning text-xs font-bold">
              <Flame size={13} />
              <FormattedMessage
                id="config.stats.activity.streak"
                defaultMessage="Streak: {days}d"
                values={{ days: dashboardData.streakDays }}
              />
            </span>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={dashboardData.trackedEntries.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface border border-border text-text text-xs font-bold hover:border-primary/40 transition-all active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
            >
              <Download size={14} />
              <span>
                <FormattedMessage id="config.stats.activity.export_csv" defaultMessage="Export CSV" />
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-40 pt-4">
          {dashboardData.last7Days.map((day) => {
            const isToday = day.dateKey === dashboardData.todayKey;
            const heightPercent =
              day.visits > 0 ? Math.max(12, Math.round((day.visits / dashboardData.maxDayVisits) * 100)) : 6;
            const weekdayLabel = intl.formatDate(day.date, { weekday: 'short' });

            return (
              <div key={day.dateKey} className="flex flex-col items-center justify-end h-full gap-1.5">
                <span className="text-[11px] font-bold tabular-nums text-text/70">
                  {day.visits}
                </span>
                <div className="w-full flex-1 flex items-end justify-center">
                  <div
                    className={`w-full max-w-[3rem] rounded-xl transition-all duration-500 ${
                      day.visits === 0
                        ? 'bg-surface-muted'
                        : isToday
                          ? 'bg-primary'
                          : 'bg-primary/60'
                    }`}
                    style={{ height: `${heightPercent}%` }}
                    title={`${weekdayLabel}: ${day.visits}`}
                  />
                </div>
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    isToday ? 'text-primary' : 'text-text/60'
                  }`}
                >
                  {weekdayLabel}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Most Used Tools & By Area */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="glass-card p-5 md:p-6 rounded-[2rem] space-y-4">
          <div className="flex items-center gap-2.5">
            <Sparkles size={20} className="text-primary" />
            <h3 className="text-lg font-black text-text tracking-tight">
              <FormattedMessage id="config.stats.top_tools.title" defaultMessage="Most Used Tools" />
            </h3>
          </div>

          {dashboardData.topTools.length === 0 ? (
            <div className="bg-surface/70 border border-dashed border-border rounded-2xl p-8 text-center text-sm font-medium text-text/60">
              <FormattedMessage
                id="config.stats.top_tools.empty"
                defaultMessage="Open any tool to start seeing your favourites here."
              />
            </div>
          ) : (
            <div className="space-y-3">
              {dashboardData.topTools.map(({ tool, entry }) => {
                const fillPercent = Math.max(
                  8,
                  Math.round((entry.visits / dashboardData.maxTopVisits) * 100)
                );
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => handleOpenTool(tool)}
                    className="w-full text-left bg-surface border border-border hover:border-primary/40 rounded-2xl p-3.5 transition-all active:scale-[0.99] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${tool.color}18`, color: tool.color }}
                        >
                          <ThemeIcon
                            isEarlyYears={isEarlyYears}
                            emoji={tool.emoji}
                            icon={tool.icon}
                            iconSize={18}
                          />
                        </div>
                        <span className="font-bold text-sm text-text truncate">
                          {intl.formatMessage({
                            id: `tool.${tool.id}.name`,
                            defaultMessage: tool.name,
                          })}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-bold text-text/70 shrink-0 tabular-nums">
                        <span>
                          <FormattedMessage
                            id="config.stats.top_tools.opens"
                            defaultMessage="{count} opens"
                            values={{ count: entry.visits }}
                          />
                        </span>
                        <span className="text-text/40">·</span>
                        <span>{formatDurationShort(entry.totalSeconds)}</span>
                      </div>
                    </div>
                    <div className="h-2 w-full bg-surface-muted rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-500"
                        style={{ width: `${fillPercent}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="glass-card p-5 md:p-6 rounded-[2rem] space-y-4">
          <div className="flex items-center gap-2.5">
            <Layers size={20} className="text-secondary" />
            <h3 className="text-lg font-black text-text tracking-tight">
              <FormattedMessage id="config.stats.by_area.title" defaultMessage="By Area" />
            </h3>
          </div>

          <div className="space-y-4">
            {dashboardData.areaStats.map((area) => {
              const exploredPercent =
                area.totalTools > 0
                  ? Math.round((area.exploredCount / area.totalTools) * 100)
                  : 0;
              const barColorClass =
                area.color === 'secondary'
                  ? 'bg-secondary'
                  : area.color === 'accent'
                    ? 'bg-accent'
                    : 'bg-primary';

              return (
                <div
                  key={area.id}
                  className="bg-surface border border-border rounded-2xl p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-sm text-text">
                      {intl.formatMessage({ id: area.labelId, defaultMessage: area.id })}
                    </span>
                    <div className="flex items-center gap-2 text-xs font-bold text-text/70 tabular-nums">
                      <span>
                        <FormattedMessage
                          id="config.stats.by_area.explored"
                          defaultMessage="{used} / {total} explored"
                          values={{ used: area.exploredCount, total: area.totalTools }}
                        />
                      </span>
                      <span className="text-text/40">·</span>
                      <span>
                        <FormattedMessage
                          id="config.stats.top_tools.opens"
                          defaultMessage="{count} opens"
                          values={{ count: area.totalVisits }}
                        />
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full bg-surface-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barColorClass}`}
                      style={{ width: `${exploredPercent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Classroom Snapshot & Game Records */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="glass-card p-5 md:p-6 rounded-[2rem] space-y-4">
          <div className="flex items-center gap-2.5">
            <Star size={20} className="text-accent" />
            <h3 className="text-lg font-black text-text tracking-tight">
              <FormattedMessage id="config.stats.snapshot.title" defaultMessage="Classroom Snapshot" />
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => navigateTo('/TeacherTools/starchart')}
              className="bg-surface border border-border hover:border-primary/40 rounded-2xl p-4 text-left transition-all active:scale-[0.99] space-y-1.5"
            >
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text/60">
                <Star size={14} className="text-accent" />
                <span>
                  <FormattedMessage id="config.stats.snapshot.star_chart" defaultMessage="Star Chart" />
                </span>
              </div>
              <div className="text-sm font-black text-text">
                <FormattedMessage
                  id="config.stats.snapshot.stars_badges"
                  defaultMessage="{stars} stars · {badges} badges"
                  values={{
                    stars: dashboardData.snapshot.totalStars,
                    badges: dashboardData.snapshot.totalBadges,
                  }}
                />
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('/TeacherTools/marblejar')}
              className="bg-surface border border-border hover:border-primary/40 rounded-2xl p-4 text-left transition-all active:scale-[0.99] space-y-2"
            >
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text/60">
                <Sparkles size={14} className="text-primary" />
                <span>
                  <FormattedMessage id="config.stats.snapshot.marble_jar" defaultMessage="Marble Jar" />
                </span>
              </div>
              <div className="text-sm font-black text-text">
                <FormattedMessage
                  id="config.stats.snapshot.marbles_goal"
                  defaultMessage="{count} / {target} marbles"
                  values={{
                    count: dashboardData.snapshot.marbleCount,
                    target: dashboardData.snapshot.marbleTarget,
                  }}
                />
              </div>
              <div className="h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${marblePercent}%` }}
                />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                if (onOpenWordManager) {
                  onOpenWordManager();
                } else {
                  navigateTo('/config/wordmanager');
                }
              }}
              className="bg-surface border border-border hover:border-primary/40 rounded-2xl p-4 text-left transition-all active:scale-[0.99] space-y-1.5"
            >
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text/60">
                <BookOpen size={14} className="text-secondary" />
                <span>
                  <FormattedMessage id="config.stats.snapshot.word_lists" defaultMessage="Word Lists" />
                </span>
              </div>
              <div className="text-sm font-black text-text">
                <FormattedMessage
                  id="config.stats.snapshot.lists_words"
                  defaultMessage="{lists} lists · {words} words"
                  values={{
                    lists: dashboardData.snapshot.wordListCount,
                    words: dashboardData.snapshot.totalWords,
                  }}
                />
              </div>
            </button>

            <div className="bg-surface border border-border rounded-2xl p-4 text-left space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text/60">
                <Database size={14} className="text-info" />
                <span>
                  <FormattedMessage id="config.stats.snapshot.saved_data" defaultMessage="Saved Data" />
                </span>
              </div>
              <div className="text-sm font-black text-text">
                <FormattedMessage
                  id="config.stats.snapshot.items_count"
                  defaultMessage="{size} KB · {count} items"
                  values={{
                    size: (dashboardData.storageSummary.totalBytes / 1024).toFixed(1),
                    count: dashboardData.storageSummary.keyCount,
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        <section className="glass-card p-5 md:p-6 rounded-[2rem] space-y-4">
          <div className="flex items-center gap-2.5">
            <Award size={20} className="text-secondary" />
            <h3 className="text-lg font-black text-text tracking-tight">
              <FormattedMessage id="config.stats.records.title" defaultMessage="Game & Lab Records" />
            </h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <RecordTile
              label={<FormattedMessage id="config.stats.records.classrex" defaultMessage="ClassRex Best" />}
              value={dashboardData.snapshot.classRexBest > 0 ? `${dashboardData.snapshot.classRexBest}` : '—'}
              onClick={() => navigateTo('/StudentTools/classrex')}
            />
            <RecordTile
              label={<FormattedMessage id="config.stats.records.simon" defaultMessage="Simon Best" />}
              value={dashboardData.snapshot.simonBest > 0 ? `${dashboardData.snapshot.simonBest}` : '—'}
              onClick={() => navigateTo('/StudentTools/simongame')}
            />
            <RecordTile
              label={<FormattedMessage id="config.stats.records.binary" defaultMessage="Binary Best" />}
              value={dashboardData.snapshot.binaryBest > 0 ? `${dashboardData.snapshot.binaryBest}` : '—'}
              onClick={() => navigateTo('/StudentTools/binarynumbers')}
            />
            <RecordTile
              label={<FormattedMessage id="config.stats.records.reaction" defaultMessage="Fastest Reaction" />}
              value={
                dashboardData.snapshot.reactionBestMs !== null
                  ? `${Math.round(dashboardData.snapshot.reactionBestMs)} ms`
                  : '—'
              }
              onClick={() => navigateTo('/StudentTools/reactiontime')}
            />
            <RecordTile
              label={<FormattedMessage id="config.stats.records.gears" defaultMessage="Gear Challenges" />}
              value={
                <FormattedMessage
                  id="config.stats.records.done_count"
                  defaultMessage="{count} done"
                  values={{ count: dashboardData.snapshot.gearChallengesDone }}
                />
              }
              onClick={() => navigateTo('/StudentTools/gearsimulator')}
            />
            <RecordTile
              label={<FormattedMessage id="config.stats.records.pulleys" defaultMessage="Pulley Challenges" />}
              value={
                <FormattedMessage
                  id="config.stats.records.done_count"
                  defaultMessage="{count} done"
                  values={{ count: dashboardData.snapshot.pulleyChallengesDone }}
                />
              }
              onClick={() => navigateTo('/StudentTools/pulleysimulator')}
            />
          </div>
        </section>
      </div>

      {/* Reset Stats Confirmation Modal */}
      <ModalDialog
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        title={<FormattedMessage id="config.stats.reset.title" defaultMessage="Reset Usage Stats?" />}
      >
        <div className="space-y-5">
          <p className="text-sm font-medium text-text/80 leading-relaxed">
            <FormattedMessage
              id="config.stats.reset.body"
              defaultMessage="This clears your tool open counts and activity history. Your classes, word lists, star charts, and settings will stay safe."
            />
          </p>
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsResetModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-border bg-surface text-text text-sm font-bold hover:bg-surface-muted transition-all active:scale-95"
            >
              <FormattedMessage id="config.stats.reset.cancel" defaultMessage="Cancel" />
            </button>
            <button
              type="button"
              onClick={handleConfirmReset}
              className="px-4 py-2.5 rounded-xl bg-caution-bg text-caution border border-caution-border text-sm font-bold transition-all active:scale-95"
            >
              <FormattedMessage id="config.stats.reset.confirm" defaultMessage="Reset Stats" />
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
};

interface KpiCardProps {
  icon: React.ReactNode;
  iconBgClass: string;
  label: React.ReactNode;
  value: string;
  subtitle: React.ReactNode;
}

const KpiCard: React.FC<KpiCardProps> = ({ icon, iconBgClass, label, value, subtitle }) => (
  <article className="glass-card p-4 md:p-5 rounded-[1.75rem] space-y-2">
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-bold uppercase tracking-wider text-text/60">{label}</span>
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconBgClass}`}>
        {icon}
      </div>
    </div>
    <div className="text-2xl md:text-3xl font-black text-text tabular-nums tracking-tight">{value}</div>
    <div className="text-xs font-semibold text-text/60">{subtitle}</div>
  </article>
);

interface RecordTileProps {
  label: React.ReactNode;
  value: React.ReactNode;
  onClick: () => void;
}

const RecordTile: React.FC<RecordTileProps> = ({ label, value, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="bg-surface border border-border hover:border-primary/40 rounded-2xl p-3.5 text-left transition-all active:scale-[0.99] space-y-1.5"
  >
    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-text/60">
      <Gamepad2 size={13} className="text-secondary shrink-0" />
      <span className="truncate">{label}</span>
    </div>
    <div className="text-lg font-black text-text tabular-nums">{value}</div>
  </button>
);

const STATS_HELP = (
  <HelpSteps
    titleId="config.stats.help.title"
    titleDefault="How to Use Stats"
    steps={[
      {
        id: 'config.stats.help.step1',
        defaultMessage: 'See how many <b>tools</b> you have tried and how often you open them.',
      },
      {
        id: 'config.stats.help.step2',
        defaultMessage: 'Click any <b>tool</b> or <b>classroom card</b> to jump straight to it.',
      },
      {
        id: 'config.stats.help.step3',
        defaultMessage: 'Use <b>Export CSV</b> to save a table of your tool activity.',
      },
      {
        id: 'config.stats.help.step4',
        defaultMessage: 'All stats stay private on this device. Use <b>Reset</b> to clear activity counts.',
      },
    ]}
  />
);

interface StatsDashboardProps {
  preActions?: React.ReactNode;
  onOpenWordManager?: () => void;
}

interface TrackedToolItem {
  tool: Tool;
  entry: ToolUsageEntry;
}

interface AreaStatItem {
  id: string;
  labelId: string;
  color: 'primary' | 'secondary' | 'accent';
  totalTools: number;
  exploredCount: number;
  totalVisits: number;
}
