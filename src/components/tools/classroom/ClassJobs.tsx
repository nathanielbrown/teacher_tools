import React, { useCallback, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  Download,
  Plus,
  RotateCcw,
  RotateCw,
  Shuffle,
  Trash2,
  Users,
} from 'lucide-react';
import {
  ClassHeaderSelect,
  HelpSteps,
  SettingsPanel,
  ToolPanel,
} from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, downloadCSV, navigateTo } from '@utils';
import {
  JOB_EMOJIS,
  assignJobsByOffset,
  buildJobsExportRows,
  createDefaultJobsPlan,
  getUpNextStudents,
  rotateJobsPlan,
  shuffleJobsPlan,
  syncJobsWithStudents,
} from './ClassJobs/roster';
import type { ClassJobsPlan, ClassJobsStore } from './ClassJobs/types';

const HELP_CONTENT = (
  <HelpSteps
    titleId="classjobs.help.title"
    titleDefault="How to Use Class Jobs"
    steps={[
      {
        id: 'classjobs.help.step1',
        defaultMessage: 'Select a <b>Class</b> from the top bar.',
      },
      {
        id: 'classjobs.help.step2',
        defaultMessage: 'Click <b>Rotate Jobs</b> to move every helper fairly to the next students.',
      },
      {
        id: 'classjobs.help.step3',
        defaultMessage: 'Use the menu on any card to swap a student if someone is away.',
      },
      {
        id: 'classjobs.help.step4',
        defaultMessage: 'Open <b>Settings</b> to add or remove classroom jobs.',
      },
    ]}
  />
);

export const ClassJobs: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile(1024);

  const defaultClassId = settings.classes[0]?.id ?? 'class-demo';
  const [selectedClassId, setSelectedClassId] = useLocalStorage<string>(
    'class_jobs_class_id',
    defaultClassId
  );
  const [plansByClass, setPlansByClass] = useLocalStorage<ClassJobsStore>(
    'class_jobs_store',
    {}
  );
  const [newJobTitle, setNewJobTitle] = useState('');
  const [newJobEmoji, setNewJobEmoji] = useState<string>(JOB_EMOJIS[0]);

  const activeClass = useMemo(
    () =>
      settings.classes.find((c) => c.id === selectedClassId) ??
      settings.classes[0],
    [settings.classes, selectedClassId]
  );

  const activeClassId = activeClass?.id ?? defaultClassId;
  const students = useMemo(() => activeClass?.students ?? [], [activeClass]);

  const activePlan = useMemo<ClassJobsPlan>(() => {
    const existing = plansByClass[activeClassId];
    if (!existing) {
      return createDefaultJobsPlan(students);
    }
    return syncJobsWithStudents(existing, students);
  }, [plansByClass, activeClassId, students]);

  const updateActivePlan = useCallback(
    (updater: (plan: ClassJobsPlan) => ClassJobsPlan) => {
      setPlansByClass((prev) => {
        const current = prev[activeClassId]
          ? syncJobsWithStudents(prev[activeClassId], students)
          : createDefaultJobsPlan(students);
        return {
          ...prev,
          [activeClassId]: updater(current),
        };
      });
    },
    [setPlansByClass, activeClassId, students]
  );

  const handleReset = useCallback(() => {
    updateActivePlan(() => createDefaultJobsPlan(students));
    audioEngine.playTick(settings.soundTheme);
  }, [updateActivePlan, students, settings.soundTheme]);

  const headerActions = useMemo(
    () => (
      <ClassHeaderSelect
        selectedClassId={activeClassId}
        onChange={setSelectedClassId}
      />
    ),
    [activeClassId, setSelectedClassId]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  const handleRotate = () => {
    updateActivePlan((plan) => rotateJobsPlan(plan, students));
    audioEngine.playSuccess(settings.soundTheme);
  };

  const handleShuffle = () => {
    updateActivePlan((plan) => shuffleJobsPlan(plan, students));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleAssignStudent = (jobId: string, student: string) => {
    updateActivePlan((plan) => ({
      ...plan,
      jobs: plan.jobs.map((j) =>
        j.id === jobId ? { ...j, student: student || null } : j
      ),
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleAddJob = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newJobTitle.trim();
    if (!trimmed) return;

    updateActivePlan((plan) => {
      const nextJobs = [
        ...plan.jobs,
        {
          id: `job-${Date.now()}`,
          title: trimmed,
          emoji: newJobEmoji,
          student:
            students.length > 0
              ? students[(plan.rotationOffset + plan.jobs.length) % students.length]
              : null,
        },
      ];
      return { ...plan, jobs: nextJobs };
    });
    setNewJobTitle('');
    audioEngine.playTick(settings.soundTheme);
  };

  const handleDeleteJob = (jobId: string) => {
    updateActivePlan((plan) => ({
      ...plan,
      jobs: plan.jobs.filter((j) => j.id !== jobId),
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleRestoreDefaults = () => {
    updateActivePlan((plan) => {
      const fresh = createDefaultJobsPlan(students);
      return {
        rotationOffset: plan.rotationOffset,
        jobs: assignJobsByOffset(fresh.jobs, students, plan.rotationOffset),
      };
    });
    audioEngine.playTick(settings.soundTheme);
  };

  const handleExportCsv = () => {
    downloadCSV(
      buildJobsExportRows(activePlan.jobs),
      `class-jobs-${(activeClass?.name || 'class').toLowerCase()}.csv`
    );
  };

  const upNext = useMemo(
    () => getUpNextStudents(activePlan, students),
    [activePlan, students]
  );

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({ id: 'classjobs.settings.title', defaultMessage: 'Settings' })}
      >
        <div className="space-y-6">
          <form onSubmit={handleAddJob} className="space-y-2.5">
            <span className="text-[10px] font-black uppercase tracking-widest text-text/50 block">
              <FormattedMessage id="classjobs.settings.add_job" defaultMessage="Add New Job" />
            </span>
            <div className="flex flex-wrap gap-1.5">
              {JOB_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setNewJobEmoji(emoji)}
                  className={`w-8 h-8 rounded-xl border-2 text-base flex items-center justify-center ${
                    newJobEmoji === emoji
                      ? 'border-primary bg-primary/10'
                      : 'border-border bg-surface'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newJobTitle}
                onChange={(e) => setNewJobTitle(e.target.value)}
                maxLength={28}
                placeholder={intl.formatMessage({
                  id: 'classjobs.settings.job_placeholder',
                  defaultMessage: 'Job name...',
                })}
                className="flex-1 px-3 py-2 rounded-xl bg-surface border-2 border-border focus:border-primary text-xs font-bold text-text outline-none"
              />
              <button
                type="submit"
                disabled={!newJobTitle.trim()}
                aria-label={intl.formatMessage({ id: 'classjobs.action.add', defaultMessage: 'Add' })}
                className="px-3 py-2 rounded-xl bg-primary text-white text-xs font-black disabled:opacity-40"
              >
                <Plus size={15} />
              </button>
            </div>
          </form>

          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-text/50 block">
              <FormattedMessage id="classjobs.settings.job_list" defaultMessage="Jobs" />
            </span>
            <div className="space-y-1.5">
              {activePlan.jobs.map((job) => (
                <div
                  key={job.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface border border-border text-xs font-bold text-text"
                >
                  <span className="truncate">
                    {job.emoji} {job.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteJob(job.id)}
                    aria-label={`Remove ${job.title}`}
                    className="p-1 text-text/50 hover:text-rose-500 shrink-0"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleRestoreDefaults}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-border bg-surface text-xs font-black uppercase tracking-wider text-text hover:border-primary/40"
            >
              <RotateCcw size={14} />
              <FormattedMessage id="classjobs.action.restore" defaultMessage="Default Jobs" />
            </button>
            <button
              type="button"
              onClick={() => navigateTo('/config/classes')}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-border bg-surface text-xs font-black uppercase tracking-wider text-text/80 hover:border-primary/40"
            >
              <Users size={14} />
              <FormattedMessage id="classjobs.action.manage_classes" defaultMessage="Manage Classes" />
            </button>
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 540 : 1140}
        padding={isMobile ? 12 : 24}
        className="p-4 sm:p-6 bg-surface text-text border-border"
      >
        <div className="w-full h-full flex flex-col gap-4 min-h-0">
          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRotate}
                className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-primary text-white text-xs font-black uppercase tracking-wider transition-all active:scale-95"
              >
                <RotateCw size={15} />
                <FormattedMessage id="classjobs.action.rotate" defaultMessage="Rotate Jobs" />
              </button>
              <button
                type="button"
                onClick={handleShuffle}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl border-2 border-border bg-surface-muted text-xs font-black uppercase tracking-wider text-text hover:border-primary/40 transition-all active:scale-95"
              >
                <Shuffle size={15} />
                <FormattedMessage id="classjobs.action.shuffle" defaultMessage="Shuffle" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl border-2 border-border bg-surface-muted text-xs font-black uppercase tracking-wider text-text/80 hover:border-primary/40 transition-all"
            >
              <Download size={15} />
              <FormattedMessage id="classjobs.action.export" defaultMessage="Export CSV" />
            </button>
          </div>

          {/* Jobs Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {activePlan.jobs.map((job) => (
                <div
                  key={job.id}
                  data-testid={`job-card-${job.id}`}
                  className="p-4 rounded-2xl border-2 border-border bg-surface-muted flex flex-col justify-between gap-3 text-center"
                >
                  <div className="flex items-center justify-center gap-2">
                    <span className="text-2xl leading-none" aria-hidden="true">
                      {job.emoji}
                    </span>
                    <span className="text-xs font-black uppercase tracking-wider text-text/70">
                      {job.title}
                    </span>
                  </div>

                  <div className="py-2 px-2 rounded-xl bg-surface border border-border">
                    <span
                      data-testid={`job-student-${job.id}`}
                      className="text-base sm:text-lg font-black text-primary break-words"
                    >
                      {job.student ?? (
                        <FormattedMessage
                          id="classjobs.card.unassigned"
                          defaultMessage="Open"
                        />
                      )}
                    </span>
                  </div>

                  {students.length > 0 && (
                    <select
                      value={job.student ?? ''}
                      onChange={(e) => handleAssignStudent(job.id, e.target.value)}
                      aria-label={`Assign ${job.title}`}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-surface border border-border text-xs font-bold text-text/80 outline-none cursor-pointer"
                    >
                      <option value="">
                        {intl.formatMessage({ id: 'classjobs.card.unassigned', defaultMessage: 'Open' })}
                      </option>
                      {students.map((student) => (
                        <option key={student} value={student}>
                          {student}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Up Next Queue */}
          {upNext.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-surface-muted border-2 border-border shrink-0">
              <span className="text-[10px] font-black uppercase tracking-widest text-text/55">
                <FormattedMessage id="classjobs.up_next" defaultMessage="Up Next:" />
              </span>
              {upNext.map((student) => (
                <span
                  key={student}
                  className="px-2.5 py-1 rounded-xl bg-surface border border-border text-xs font-bold text-text/85"
                >
                  {student}
                </span>
              ))}
            </div>
          )}
        </div>
      </ToolPanel>
    </div>
  );
};
