import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  AlertTriangle,
  ArrowUpDown,
  Download,
  ImageDown,
  LayoutGrid,
  Move,
  Plus,
  Printer,
  Shuffle,
  Trash2,
  Undo2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  ClassHeaderSelect,
  HelpSteps,
  SettingsSection,
  SettingsToggle,
  ToolShell,
} from '@shared';
import { useHeader } from '@contexts/HeaderContext';
import { useLocalStorage, useSelectedClass } from '@hooks';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, downloadCSV, navigateTo } from '@utils';
import { ClassroomMap } from './SeatingPlan/ClassroomMap';
import { exportSeatingPlanPng, printSeatingPlan } from './SeatingPlan/exportImage';
import {
  ROOM_PRESETS,
  buildSeatingExportRows,
  createInitialPlan,
  createTable,
  generatePresetTables,
  getAllSeats,
  getRuleViolations,
  getUnseatedStudents,
  normalizeStoredPlan,
  rotateTable,
  seatStudentsInOrder,
  shuffleSeating,
  swapSeatStudents,
  tidyTables,
} from './SeatingPlan/layout';
import type {
  ClassSeatingPlan,
  RoomPreset,
  RuleKind,
  SeatingPlanStore,
  TableKind,
} from './SeatingPlan/types';

const HELP_CONTENT = <HelpSteps prefix="seatingplan" stepCount={4} />;

const MAX_UNDO_STEPS = 20;

const PRESET_LABELS: Record<RoomPreset, { id: string; defaultMessage: string }> = {
  rows: { id: 'seatingplan.preset.rows', defaultMessage: 'Rows' },
  pairs: { id: 'seatingplan.preset.pairs', defaultMessage: 'Pairs' },
  groups: { id: 'seatingplan.preset.groups', defaultMessage: 'Groups' },
  groups6: { id: 'seatingplan.preset.groups6', defaultMessage: 'Groups 6' },
  ushape: { id: 'seatingplan.preset.ushape', defaultMessage: 'U-Shape' },
};

export const SeatingPlan: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const { setIsConfigOpen } = useHeader();
  const { activeClass, activeClassId, setSelectedClassId, students } = useSelectedClass({
    storageKey: 'seating_plan_class_id',
  });
  const [plansByClass, setPlansByClass] = useLocalStorage<SeatingPlanStore>(
    'seating_plan_store',
    {}
  );

  const [isEditingRoom, setIsEditingRoom] = useState(false);
  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(null);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [selectedUnseated, setSelectedUnseated] = useState<string | null>(null);
  const [draggingUnseated, setDraggingUnseated] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<ClassSeatingPlan[]>([]);
  const [ruleStudentA, setRuleStudentA] = useState('');
  const [ruleStudentB, setRuleStudentB] = useState('');
  const [ruleKind, setRuleKind] = useState<RuleKind>('apart');

  const activePlan = useMemo<ClassSeatingPlan>(
    () => normalizeStoredPlan(plansByClass[activeClassId], students),
    [plansByClass, activeClassId, students]
  );

  // Clear temporary drag indicator on pointerup/cancel
  useEffect(() => {
    if (!draggingUnseated) return;
    const clearDrag = () => setDraggingUnseated(null);
    window.addEventListener('pointerup', clearDrag);
    window.addEventListener('pointercancel', clearDrag);
    return () => {
      window.removeEventListener('pointerup', clearDrag);
      window.removeEventListener('pointercancel', clearDrag);
    };
  }, [draggingUnseated]);

  const updateActivePlanRaw = useCallback(
    (updater: (plan: ClassSeatingPlan) => ClassSeatingPlan) => {
      setPlansByClass((prev) => {
        const current = normalizeStoredPlan(prev[activeClassId], students);
        return {
          ...prev,
          [activeClassId]: updater(current),
        };
      });
    },
    [setPlansByClass, activeClassId, students]
  );

  const pushUndoSnapshot = useCallback(
    (snapshot: ClassSeatingPlan) => {
      setUndoStack((prev) => [...prev.slice(-(MAX_UNDO_STEPS - 1)), snapshot]);
    },
    []
  );

  const commitPlanUpdate = useCallback(
    (updater: (plan: ClassSeatingPlan) => ClassSeatingPlan) => {
      pushUndoSnapshot(activePlan);
      updateActivePlanRaw(updater);
    },
    [activePlan, pushUndoSnapshot, updateActivePlanRaw]
  );

  const allSeats = useMemo(
    () => getAllSeats(activePlan.tables),
    [activePlan.tables]
  );

  const unseatedStudents = useMemo(
    () => getUnseatedStudents(activePlan.tables, students),
    [activePlan.tables, students]
  );

  const violations = useMemo(
    () => getRuleViolations(activePlan.tables, activePlan.rules),
    [activePlan.tables, activePlan.rules]
  );

  const violatingStudents = useMemo(() => {
    const set = new Set<string>();
    violations.forEach((v) => {
      set.add(v.studentA);
      set.add(v.studentB);
    });
    return set;
  }, [violations]);

  const handleClassChange = useCallback(
    (classId: string) => {
      setSelectedClassId(classId);
      setSelectedSeatId(null);
      setSelectedTableId(null);
      setSelectedUnseated(null);
      setDraggingUnseated(null);
      setUndoStack([]);
    },
    [setSelectedClassId]
  );

  const handleReset = useCallback(() => {
    commitPlanUpdate(() => createInitialPlan(students, 'rows'));
    setIsEditingRoom(false);
    setSelectedSeatId(null);
    setSelectedTableId(null);
    setSelectedUnseated(null);
    setDraggingUnseated(null);
    audioEngine.playTick(settings.soundTheme);
  }, [commitPlanUpdate, students, settings.soundTheme]);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      updateActivePlanRaw(() => previous);
      return prev.slice(0, -1);
    });
    setSelectedSeatId(null);
    setSelectedTableId(null);
    setSelectedUnseated(null);
    audioEngine.playTick(settings.soundTheme);
  }, [updateActivePlanRaw, settings.soundTheme]);

  const headerActions = useMemo(
    () => (
      <ClassHeaderSelect
        selectedClassId={activeClassId}
        onChange={handleClassChange}
      />
    ),
    [activeClassId, handleClassChange]
  );

  const handlePresetChange = (preset: RoomPreset) => {
    commitPlanUpdate((plan) => {
      const seatCount = Math.max(students.length, getAllSeats(plan.tables).length);
      const nextTables = seatStudentsInOrder(
        generatePresetTables(preset, seatCount),
        students
      );
      return { ...plan, preset, tables: nextTables };
    });
    setSelectedSeatId(null);
    setSelectedTableId(null);
    setSelectedUnseated(null);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleShuffle = () => {
    commitPlanUpdate((plan) => ({
      ...plan,
      tables: shuffleSeating(plan.tables, students, plan.rules),
    }));
    setSelectedSeatId(null);
    setSelectedUnseated(null);
    audioEngine.playTick(settings.soundTheme);
  };

  const handlePlaceUnseated = useCallback(
    (seatId: string, student: string) => {
      const target = allSeats.find((r) => r.seat.id === seatId);
      if (!target || target.seat.locked) return;
      commitPlanUpdate((plan) => ({
        ...plan,
        tables: plan.tables.map((t) => ({
          ...t,
          seats: t.seats.map((s) => (s.id === seatId ? { ...s, student } : s)),
        })),
      }));
      setSelectedUnseated(null);
      setDraggingUnseated(null);
      setSelectedSeatId(null);
      audioEngine.playTick(settings.soundTheme);
    },
    [allSeats, commitPlanUpdate, settings.soundTheme]
  );

  const handleSwapSeats = useCallback(
    (seatIdA: string, seatIdB: string) => {
      if (seatIdA === seatIdB) return;
      commitPlanUpdate((plan) => ({
        ...plan,
        tables: swapSeatStudents(plan.tables, seatIdA, seatIdB),
      }));
      setSelectedSeatId(null);
      audioEngine.playTick(settings.soundTheme);
    },
    [commitPlanUpdate, settings.soundTheme]
  );

  const handleSeatClick = useCallback(
    (seatId: string) => {
      if (selectedUnseated) {
        handlePlaceUnseated(seatId, selectedUnseated);
        return;
      }

      if (selectedSeatId && selectedSeatId !== seatId) {
        handleSwapSeats(selectedSeatId, seatId);
        return;
      }

      setSelectedSeatId((prev) => (prev === seatId ? null : seatId));
    },
    [selectedUnseated, handlePlaceUnseated, selectedSeatId, handleSwapSeats]
  );

  const handleTableDragStart = useCallback(() => {
    pushUndoSnapshot(activePlan);
  }, [activePlan, pushUndoSnapshot]);

  const handleMoveTable = useCallback(
    (tableId: string, x: number, y: number) => {
      updateActivePlanRaw((plan) => ({
        ...plan,
        preset: 'custom',
        tables: plan.tables.map((t) =>
          t.id === tableId ? { ...t, x, y } : t
        ),
      }));
    },
    [updateActivePlanRaw]
  );

  const handleRotateTable = useCallback(
    (tableId: string) => {
      commitPlanUpdate((plan) => ({
        ...plan,
        preset: 'custom',
        tables: plan.tables.map((t) =>
          t.id === tableId ? rotateTable(t, plan.snapToGrid) : t
        ),
      }));
      audioEngine.playTick(settings.soundTheme);
    },
    [commitPlanUpdate, settings.soundTheme]
  );

  const handleToggleLock = useCallback(
    (seatId: string) => {
      commitPlanUpdate((plan) => ({
        ...plan,
        tables: plan.tables.map((t) => ({
          ...t,
          seats: t.seats.map((s) =>
            s.id === seatId ? { ...s, locked: !s.locked } : s
          ),
        })),
      }));
      audioEngine.playTick(settings.soundTheme);
    },
    [commitPlanUpdate, settings.soundTheme]
  );

  const handleUnseat = useCallback(
    (seatId: string) => {
      commitPlanUpdate((plan) => ({
        ...plan,
        tables: plan.tables.map((t) => ({
          ...t,
          seats: t.seats.map((s) =>
            s.id === seatId ? { ...s, student: null, locked: false } : s
          ),
        })),
      }));
      setSelectedSeatId(null);
      audioEngine.playTick(settings.soundTheme);
    },
    [commitPlanUpdate, settings.soundTheme]
  );

  const handleAddTable = (kind: TableKind) => {
    const nextSeatNum = allSeats.length + 1;
    const newTable = createTable(kind, nextSeatNum, activePlan.tables);
    commitPlanUpdate((plan) => ({
      ...plan,
      preset: 'custom',
      tables: [...plan.tables, newTable],
    }));
    setIsEditingRoom(true);
    setSelectedTableId(newTable.id);
    setSelectedSeatId(null);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleDeleteTable = useCallback(
    (tableId: string) => {
      commitPlanUpdate((plan) => ({
        ...plan,
        preset: 'custom',
        tables: plan.tables.filter((t) => t.id !== tableId),
      }));
      setSelectedTableId(null);
      setSelectedSeatId(null);
      audioEngine.playTick(settings.soundTheme);
    },
    [commitPlanUpdate, settings.soundTheme]
  );

  const handleTidyTables = () => {
    commitPlanUpdate((plan) => ({
      ...plan,
      preset: 'custom',
      tables: tidyTables(plan.tables),
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleSeatAll = () => {
    commitPlanUpdate((plan) => {
      const seatedSet = new Set<string>();
      plan.tables.forEach((t) =>
        t.seats.forEach((s) => {
          if (s.student) seatedSet.add(s.student);
        })
      );
      const remaining = students.filter((s) => !seatedSet.has(s));
      let cursor = 0;
      const nextTables = plan.tables.map((t) => ({
        ...t,
        seats: t.seats.map((s) => {
          if (s.student || s.locked) return s;
          const nextStudent = remaining[cursor] ?? null;
          if (nextStudent !== null) cursor += 1;
          return { ...s, student: nextStudent };
        }),
      }));
      return { ...plan, tables: nextTables };
    });
    setSelectedUnseated(null);
    audioEngine.playTick(settings.soundTheme);
  };

  const effectiveStudentA = ruleStudentA || students[0] || '';
  const effectiveStudentB =
    ruleStudentB || students.find((s) => s !== effectiveStudentA) || '';

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveStudentA || !effectiveStudentB) return;
    if (effectiveStudentA === effectiveStudentB) return;

    const alreadyExists = activePlan.rules.some(
      (r) =>
        (r.studentA === effectiveStudentA && r.studentB === effectiveStudentB) ||
        (r.studentA === effectiveStudentB && r.studentB === effectiveStudentA)
    );
    if (alreadyExists) return;

    commitPlanUpdate((plan) => ({
      ...plan,
      rules: [
        ...plan.rules,
        {
          id: `rule-${Date.now()}`,
          kind: ruleKind,
          studentA: effectiveStudentA,
          studentB: effectiveStudentB,
        },
      ],
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleDeleteRule = (ruleId: string) => {
    commitPlanUpdate((plan) => ({
      ...plan,
      rules: plan.rules.filter((r) => r.id !== ruleId),
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const getExportLabels = () => ({
    frontBoard: intl.formatMessage({
      id: 'seatingplan.room.front_board',
      defaultMessage: 'Front / Whiteboard',
    }),
    viewLabel: activePlan.frontAtTop
      ? intl.formatMessage({
          id: 'seatingplan.view.student',
          defaultMessage: 'Student View',
        })
      : intl.formatMessage({
          id: 'seatingplan.view.teacher',
          defaultMessage: 'Teacher View',
        }),
    emptySeat: intl.formatMessage({
      id: 'seatingplan.room.empty_seat',
      defaultMessage: 'Empty',
    }),
  });

  const handleExportCsv = () => {
    const rows = buildSeatingExportRows(activePlan.tables);
    downloadCSV(
      rows,
      `seating-plan-${(activeClass?.name || 'class').toLowerCase()}.csv`
    );
  };

  const handleExportPng = () => {
    exportSeatingPlanPng(
      activePlan,
      activeClass?.name || 'Seating Plan',
      getExportLabels()
    );
  };

  const handlePrintChart = () => {
    printSeatingPlan(
      activePlan,
      activeClass?.name || 'Seating Plan',
      getExportLabels()
    );
  };

  const handleClearSelection = useCallback(() => {
    setSelectedSeatId(null);
    setSelectedTableId(null);
  }, []);

  const conflictSummary = useMemo(() => {
    if (violations.length === 0) return '';
    return violations
      .slice(0, 3)
      .map((v) => `${v.studentA} ${v.kind === 'apart' ? '≠' : '+'} ${v.studentB}`)
      .join(', ');
  }, [violations]);

  return (
    <ToolShell
      help={HELP_CONTENT}
      onReset={handleReset}
      actions={headerActions}
      settingsTitle={intl.formatMessage({
        id: 'seatingplan.settings.title',
        defaultMessage: 'Settings',
      })}
      mobileBaseWidth={540}
      desktopBaseWidth={1280}
      padding={16}
      settings={
        <div className="space-y-6">
          {/* Seating Rules */}
          <SettingsSection
            label={
              <FormattedMessage
                id="seatingplan.settings.rules"
                defaultMessage="Seating Rules"
              />
            }
            className="space-y-3"
          >
            {students.length >= 2 && (
              <form onSubmit={handleAddRule} className="space-y-2">
                <select
                  value={effectiveStudentA}
                  onChange={(e) => setRuleStudentA(e.target.value)}
                  aria-label="Student A"
                  className="w-full px-3 py-2 rounded-xl bg-surface border-2 border-border text-xs font-bold text-text outline-none"
                >
                  {students.map((s) => (
                    <option key={`a-${s}`} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-2 gap-1.5">
                  {(['apart', 'together'] as RuleKind[]).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setRuleKind(kind)}
                      className={`py-1.5 px-2 rounded-xl border-2 text-[10px] font-black uppercase tracking-wider transition-all ${
                        ruleKind === kind
                          ? 'bg-primary text-white border-primary'
                          : 'bg-surface text-text/75 border-border'
                      }`}
                    >
                      {kind === 'apart' ? (
                        <FormattedMessage
                          id="seatingplan.settings.apart"
                          defaultMessage="Keep Apart"
                        />
                      ) : (
                        <FormattedMessage
                          id="seatingplan.settings.together"
                          defaultMessage="Sit Together"
                        />
                      )}
                    </button>
                  ))}
                </div>

                <select
                  value={effectiveStudentB}
                  onChange={(e) => setRuleStudentB(e.target.value)}
                  aria-label="Student B"
                  className="w-full px-3 py-2 rounded-xl bg-surface border-2 border-border text-xs font-bold text-text outline-none"
                >
                  {students.map((s) => (
                    <option key={`b-${s}`} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  disabled={effectiveStudentA === effectiveStudentB}
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-primary text-white text-xs font-black uppercase tracking-wider disabled:opacity-40 transition-all active:scale-95"
                >
                  <Plus size={14} />
                  <FormattedMessage
                    id="seatingplan.action.add_rule"
                    defaultMessage="Add Rule"
                  />
                </button>
              </form>
            )}

            {activePlan.rules.length === 0 ? (
              <p className="text-xs font-bold text-text/50">
                <FormattedMessage
                  id="seatingplan.settings.no_rules"
                  defaultMessage="No rules yet."
                />
              </p>
            ) : (
              <div className="space-y-1.5">
                {activePlan.rules.map((rule) => {
                  const isViolated = violations.some((v) => v.id === rule.id);
                  return (
                    <div
                      key={rule.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-bold ${
                        isViolated
                          ? 'bg-rose-500/10 border-rose-500 text-text'
                          : 'bg-surface border-border text-text'
                      }`}
                    >
                      <div className="min-w-0 truncate">
                        <span>{rule.studentA}</span>
                        <span className="mx-1 text-[10px] uppercase text-primary font-black">
                          {rule.kind === 'apart' ? '≠' : '+'}
                        </span>
                        <span>{rule.studentB}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteRule(rule.id)}
                        aria-label="Delete rule"
                        className="p-1 text-text/50 hover:text-rose-500 shrink-0"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </SettingsSection>

          {/* Grid Option */}
          <div className="space-y-3">
            <SettingsToggle
              label={
                <FormattedMessage
                  id="seatingplan.settings.snap_grid"
                  defaultMessage="Snap to Grid"
                />
              }
              isOn={activePlan.snapToGrid}
              onToggle={() =>
                updateActivePlanRaw((p) => ({ ...p, snapToGrid: !p.snapToGrid }))
              }
            />
          </div>

          {/* Export & Class Management */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleExportPng}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-border bg-surface text-xs font-black uppercase tracking-wider text-text hover:border-primary/40 transition-all"
            >
              <ImageDown size={15} />
              <FormattedMessage
                id="seatingplan.action.export_png"
                defaultMessage="Export PNG"
              />
            </button>

            <button
              type="button"
              onClick={handlePrintChart}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-border bg-surface text-xs font-black uppercase tracking-wider text-text hover:border-primary/40 transition-all"
            >
              <Printer size={15} />
              <FormattedMessage
                id="seatingplan.action.print"
                defaultMessage="Print Chart"
              />
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-border bg-surface text-xs font-black uppercase tracking-wider text-text hover:border-primary/40 transition-all"
            >
              <Download size={15} />
              <FormattedMessage
                id="seatingplan.action.export"
                defaultMessage="Export CSV"
              />
            </button>

            <button
              type="button"
              onClick={() => navigateTo('/config/classes')}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-border bg-surface text-xs font-black uppercase tracking-wider text-text/80 hover:border-primary/40 transition-all"
            >
              <Users size={15} />
              <FormattedMessage
                id="seatingplan.action.manage_classes"
                defaultMessage="Manage Classes"
              />
            </button>
          </div>
        </div>
      }
    >
      <div className="w-full h-full flex flex-col gap-2.5 min-h-0">
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {ROOM_PRESETS.map((preset) => {
              const active = activePlan.preset === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handlePresetChange(preset)}
                  className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black transition-all ${
                    active
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-muted text-text/75 border-border hover:border-primary/40'
                  }`}
                >
                  <FormattedMessage {...PRESET_LABELS[preset]} />
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleShuffle}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary text-white text-xs font-black uppercase tracking-wider transition-all active:scale-95"
            >
              <Shuffle size={14} />
              <FormattedMessage
                id="seatingplan.action.shuffle"
                defaultMessage="Shuffle"
              />
            </button>

            <button
              type="button"
              onClick={() => {
                setIsEditingRoom((prev) => !prev);
                setSelectedSeatId(null);
                setSelectedTableId(null);
                setSelectedUnseated(null);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 text-xs font-black uppercase tracking-wider transition-all ${
                isEditingRoom
                  ? 'bg-amber-500/15 border-amber-500 text-amber-600'
                  : 'bg-surface-muted border-border text-text/80 hover:border-primary/40'
              }`}
            >
              <Move size={14} />
              {isEditingRoom ? (
                <FormattedMessage
                  id="seatingplan.action.done_editing"
                  defaultMessage="Done"
                />
              ) : (
                <FormattedMessage
                  id="seatingplan.action.edit_desks"
                  defaultMessage="Edit Desks"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                updateActivePlanRaw((p) => ({ ...p, frontAtTop: !p.frontAtTop }))
              }
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-border bg-surface-muted text-xs font-black text-text/80 hover:border-primary/40 transition-all"
            >
              <ArrowUpDown size={14} />
              {activePlan.frontAtTop ? (
                <FormattedMessage
                  id="seatingplan.view.student"
                  defaultMessage="Student View"
                />
              ) : (
                <FormattedMessage
                  id="seatingplan.view.teacher"
                  defaultMessage="Teacher View"
                />
              )}
            </button>

            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              aria-label={intl.formatMessage({
                id: 'seatingplan.action.undo',
                defaultMessage: 'Undo',
              })}
              title={intl.formatMessage({
                id: 'seatingplan.action.undo',
                defaultMessage: 'Undo',
              })}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border-2 border-border bg-surface-muted text-xs font-black text-text/80 hover:border-primary/40 disabled:opacity-40 disabled:pointer-events-none transition-all"
            >
              <Undo2 size={14} />
              <FormattedMessage
                id="seatingplan.action.undo"
                defaultMessage="Undo"
              />
            </button>
          </div>
        </div>

        {/* Edit Mode Furniture Strip */}
        {isEditingRoom && (
          <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/40 shrink-0">
            <button
              type="button"
              onClick={() => handleAddTable('single')}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-primary/40 bg-surface text-primary text-xs font-black uppercase tracking-wider transition-all active:scale-95"
            >
              <Plus size={13} />
              <FormattedMessage
                id="seatingplan.action.add_desk"
                defaultMessage="1 Seat"
              />
            </button>
            <button
              type="button"
              onClick={() => handleAddTable('pair')}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-primary/40 bg-surface text-primary text-xs font-black uppercase tracking-wider transition-all active:scale-95"
            >
              <Plus size={13} />
              <FormattedMessage
                id="seatingplan.action.add_pair"
                defaultMessage="Pair (2)"
              />
            </button>
            <button
              type="button"
              onClick={() => handleAddTable('group4')}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-primary/40 bg-surface text-primary text-xs font-black uppercase tracking-wider transition-all active:scale-95"
            >
              <Plus size={13} />
              <FormattedMessage
                id="seatingplan.action.add_group4"
                defaultMessage="Group (4)"
              />
            </button>
            <button
              type="button"
              onClick={() => handleAddTable('group6')}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-primary/40 bg-surface text-primary text-xs font-black uppercase tracking-wider transition-all active:scale-95"
            >
              <Plus size={13} />
              <FormattedMessage
                id="seatingplan.action.add_group6"
                defaultMessage="Group (6)"
              />
            </button>
            <button
              type="button"
              onClick={handleTidyTables}
              className="ml-auto flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border bg-surface text-text text-xs font-black uppercase tracking-wider hover:border-primary/50 transition-all active:scale-95"
            >
              <LayoutGrid size={13} />
              <FormattedMessage
                id="seatingplan.action.tidy"
                defaultMessage="Tidy"
              />
            </button>
          </div>
        )}

        {/* Contextual Banner (only shown when placing a student or when rules conflict) */}
        {(selectedUnseated || violations.length > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-surface-muted border border-border text-xs font-bold shrink-0">
            {selectedUnseated ? (
              <div className="flex items-center gap-2 text-text">
                <span>
                  <FormattedMessage
                    id="seatingplan.room.place_hint"
                    defaultMessage="Tap any unlocked desk to place {name}."
                    values={{ name: selectedUnseated }}
                  />
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedUnseated(null)}
                  aria-label="Cancel placement"
                  className="p-0.5 rounded-md text-text/60 hover:text-text"
                >
                  <X size={13} />
                </button>
              </div>
            ) : (
              <span />
            )}

            {violations.length > 0 && (
              <button
                type="button"
                data-testid="seating-rule-warning"
                onClick={() => setIsConfigOpen(true)}
                className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-500 font-black hover:border-rose-500 transition-colors"
              >
                <AlertTriangle size={13} />
                <FormattedMessage
                  id="seatingplan.room.rule_warning"
                  defaultMessage="{count} rule conflict"
                  values={{ count: violations.length }}
                />
                {conflictSummary && (
                  <span className="hidden sm:inline text-rose-500/80 font-bold">
                    ({conflictSummary})
                  </span>
                )}
              </button>
            )}
          </div>
        )}

        {/* Floor Plan */}
        <div className="flex-1 min-h-0 w-full">
          <ClassroomMap
            tables={activePlan.tables}
            rules={activePlan.rules}
            frontAtTop={activePlan.frontAtTop}
            snapToGrid={activePlan.snapToGrid}
            isEditingRoom={isEditingRoom}
            selectedSeatId={selectedSeatId}
            selectedTableId={selectedTableId}
            draggingUnseated={draggingUnseated}
            violatingStudents={violatingStudents}
            onSeatClick={handleSeatClick}
            onSwapSeats={handleSwapSeats}
            onDropUnseated={handlePlaceUnseated}
            onToggleLock={handleToggleLock}
            onUnseat={handleUnseat}
            onTableClick={setSelectedTableId}
            onTableDragStart={handleTableDragStart}
            onMoveTable={handleMoveTable}
            onRotateTable={handleRotateTable}
            onDeleteTable={handleDeleteTable}
            onClearSelection={handleClearSelection}
          />
        </div>

        {/* Unseated Students Tray */}
        {unseatedStudents.length > 0 && (
          <div
            data-testid="unseated-tray"
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-surface-muted border-2 border-border shrink-0"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-text/55 mr-1">
                <FormattedMessage
                  id="seatingplan.room.unseated"
                  defaultMessage="Unseated:"
                />
              </span>
              {unseatedStudents.map((student) => {
                const isPicked = selectedUnseated === student;
                return (
                  <button
                    key={student}
                    type="button"
                    onPointerDown={() => {
                      if (!isEditingRoom) setDraggingUnseated(student);
                    }}
                    onClick={() =>
                      setSelectedUnseated((prev) =>
                        prev === student ? null : student
                      )
                    }
                    className={`px-2.5 py-1 rounded-xl border text-xs font-bold transition-all cursor-grab active:cursor-grabbing ${
                      isPicked
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface border-border text-text hover:border-primary/40'
                    }`}
                  >
                    {student}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={handleSeatAll}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-black uppercase tracking-wider shrink-0"
            >
              <UserCheck size={14} />
              <FormattedMessage
                id="seatingplan.action.seat_all"
                defaultMessage="Seat All"
              />
            </button>
          </div>
        )}
      </div>
    </ToolShell>
  );
};
