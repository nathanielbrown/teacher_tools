import React, { useCallback, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  AlertTriangle,
  ArrowUpDown,
  Download,
  Lock,
  Move,
  Plus,
  Shuffle,
  Trash2,
  Unlock,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import {
  ClassHeaderSelect,
  HelpSteps,
  SettingsPanel,
  SettingsToggle,
  ToolPanel,
} from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, downloadCSV, navigateTo } from '@utils';
import { ClassroomMap } from './SeatingPlan/ClassroomMap';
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
  seatStudentsInOrder,
  shuffleSeating,
  swapSeatStudents,
} from './SeatingPlan/layout';
import type {
  ClassSeatingPlan,
  RoomPreset,
  RuleKind,
  SeatingPlanStore,
  TableKind,
} from './SeatingPlan/types';

const HELP_CONTENT = (
  <HelpSteps
    titleId="seatingplan.help.title"
    titleDefault="How to Use Seating Plan"
    steps={[
      {
        id: 'seatingplan.help.step1',
        defaultMessage:
          'Pick a <b>Class</b> in the top bar and a room layout like <b>Rows</b>, <b>Pairs</b>, or <b>Groups</b>.',
      },
      {
        id: 'seatingplan.help.step2',
        defaultMessage:
          'Tap two <b>seats</b> to swap students, or lock a seat to keep a student in place.',
      },
      {
        id: 'seatingplan.help.step3',
        defaultMessage:
          'Click <b>Edit Desks</b> to drag tables or add 1-seat, 2-seat, and 4-seat tables.',
      },
      {
        id: 'seatingplan.help.step4',
        defaultMessage:
          'Open <b>Settings</b> to add keep-apart or sit-together rules before shuffling.',
      },
    ]}
  />
);

const PRESET_LABELS: Record<RoomPreset, { id: string; defaultMessage: string }> = {
  rows: { id: 'seatingplan.preset.rows', defaultMessage: 'Rows' },
  pairs: { id: 'seatingplan.preset.pairs', defaultMessage: 'Pairs' },
  groups: { id: 'seatingplan.preset.groups', defaultMessage: 'Groups' },
};

export const SeatingPlan: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile(1024);

  const defaultClassId = settings.classes[0]?.id ?? 'class-demo';
  const [selectedClassId, setSelectedClassId] = useLocalStorage<string>(
    'seating_plan_class_id',
    defaultClassId
  );
  const [plansByClass, setPlansByClass] = useLocalStorage<SeatingPlanStore>(
    'seating_plan_store',
    {}
  );

  const [isEditingRoom, setIsEditingRoom] = useState(false);
  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(null);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [selectedUnseated, setSelectedUnseated] = useState<string | null>(null);
  const [ruleStudentA, setRuleStudentA] = useState('');
  const [ruleStudentB, setRuleStudentB] = useState('');
  const [ruleKind, setRuleKind] = useState<RuleKind>('apart');

  const activeClass = useMemo(
    () =>
      settings.classes.find((c) => c.id === selectedClassId) ??
      settings.classes[0],
    [settings.classes, selectedClassId]
  );

  const activeClassId = activeClass?.id ?? defaultClassId;
  const students = useMemo(() => activeClass?.students ?? [], [activeClass]);

  const activePlan = useMemo<ClassSeatingPlan>(
    () => normalizeStoredPlan(plansByClass[activeClassId], students),
    [plansByClass, activeClassId, students]
  );

  const updateActivePlan = useCallback(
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

  const selectedSeatRef = useMemo(
    () => allSeats.find((r) => r.seat.id === selectedSeatId) ?? null,
    [allSeats, selectedSeatId]
  );

  const selectedTable = useMemo(
    () => activePlan.tables.find((t) => t.id === selectedTableId) ?? null,
    [activePlan.tables, selectedTableId]
  );

  const handleClassChange = useCallback(
    (classId: string) => {
      setSelectedClassId(classId);
      setSelectedSeatId(null);
      setSelectedTableId(null);
      setSelectedUnseated(null);
    },
    [setSelectedClassId]
  );

  const handleReset = useCallback(() => {
    updateActivePlan(() => createInitialPlan(students, 'rows'));
    setIsEditingRoom(false);
    setSelectedSeatId(null);
    setSelectedTableId(null);
    setSelectedUnseated(null);
    audioEngine.playTick(settings.soundTheme);
  }, [updateActivePlan, students, settings.soundTheme]);

  const headerActions = useMemo(
    () => (
      <ClassHeaderSelect
        selectedClassId={activeClassId}
        onChange={handleClassChange}
      />
    ),
    [activeClassId, handleClassChange]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  const handlePresetChange = (preset: RoomPreset) => {
    updateActivePlan((plan) => {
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
    updateActivePlan((plan) => ({
      ...plan,
      tables: shuffleSeating(plan.tables, students, plan.rules),
    }));
    setSelectedSeatId(null);
    setSelectedUnseated(null);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleSeatClick = useCallback(
    (seatId: string) => {
      if (selectedUnseated) {
        const target = allSeats.find((r) => r.seat.id === seatId);
        if (target && !target.seat.locked) {
          updateActivePlan((plan) => ({
            ...plan,
            tables: plan.tables.map((t) => ({
              ...t,
              seats: t.seats.map((s) =>
                s.id === seatId ? { ...s, student: selectedUnseated } : s
              ),
            })),
          }));
          setSelectedUnseated(null);
          setSelectedSeatId(null);
          audioEngine.playTick(settings.soundTheme);
        }
        return;
      }

      if (selectedSeatId && selectedSeatId !== seatId) {
        updateActivePlan((plan) => ({
          ...plan,
          tables: swapSeatStudents(plan.tables, selectedSeatId, seatId),
        }));
        setSelectedSeatId(null);
        audioEngine.playTick(settings.soundTheme);
        return;
      }

      setSelectedSeatId((prev) => (prev === seatId ? null : seatId));
    },
    [selectedUnseated, allSeats, selectedSeatId, updateActivePlan, settings.soundTheme]
  );

  const handleMoveTable = useCallback(
    (tableId: string, x: number, y: number) => {
      updateActivePlan((plan) => ({
        ...plan,
        tables: plan.tables.map((t) =>
          t.id === tableId ? { ...t, x, y } : t
        ),
      }));
    },
    [updateActivePlan]
  );

  const handleToggleLock = (seatId: string) => {
    updateActivePlan((plan) => ({
      ...plan,
      tables: plan.tables.map((t) => ({
        ...t,
        seats: t.seats.map((s) =>
          s.id === seatId ? { ...s, locked: !s.locked } : s
        ),
      })),
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleUnseat = (seatId: string) => {
    updateActivePlan((plan) => ({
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
  };

  const handleAddTable = (kind: TableKind) => {
    const nextSeatNum = allSeats.length + 1;
    const newTable = createTable(kind, nextSeatNum, activePlan.tables.length);
    updateActivePlan((plan) => ({
      ...plan,
      tables: [...plan.tables, newTable],
    }));
    setIsEditingRoom(true);
    setSelectedTableId(newTable.id);
    setSelectedSeatId(null);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleDeleteTable = (tableId: string) => {
    updateActivePlan((plan) => ({
      ...plan,
      tables: plan.tables.filter((t) => t.id !== tableId),
    }));
    setSelectedTableId(null);
    setSelectedSeatId(null);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleSeatAll = () => {
    updateActivePlan((plan) => {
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

    updateActivePlan((plan) => ({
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
    updateActivePlan((plan) => ({
      ...plan,
      rules: plan.rules.filter((r) => r.id !== ruleId),
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleExportCsv = () => {
    const rows = buildSeatingExportRows(activePlan.tables);
    downloadCSV(
      rows,
      `seating-plan-${(activeClass?.name || 'class').toLowerCase()}.csv`
    );
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'seatingplan.settings.title',
          defaultMessage: 'Settings',
        })}
      >
        <div className="space-y-6">
          {/* Seating Rules */}
          <div className="space-y-3">
            <span className="text-[10px] font-black uppercase tracking-widest text-text/50 block">
              <FormattedMessage
                id="seatingplan.settings.rules"
                defaultMessage="Seating Rules"
              />
            </span>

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
          </div>

          {/* Room Toggles */}
          <div className="space-y-3">
            <SettingsToggle
              label={
                <FormattedMessage
                  id="seatingplan.settings.board_top"
                  defaultMessage="Board at Top"
                />
              }
              isOn={activePlan.frontAtTop}
              onToggle={() =>
                updateActivePlan((p) => ({ ...p, frontAtTop: !p.frontAtTop }))
              }
            />
            <SettingsToggle
              label={
                <FormattedMessage
                  id="seatingplan.settings.snap_grid"
                  defaultMessage="Snap to Grid"
                />
              }
              isOn={activePlan.snapToGrid}
              onToggle={() =>
                updateActivePlan((p) => ({ ...p, snapToGrid: !p.snapToGrid }))
              }
            />
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border-2 border-border bg-surface text-xs font-black uppercase tracking-wider text-text hover:border-primary/40 transition-all"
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
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border-2 border-border bg-surface text-xs font-black uppercase tracking-wider text-text/80 hover:border-primary/40 transition-all"
            >
              <Users size={15} />
              <FormattedMessage
                id="seatingplan.action.manage_classes"
                defaultMessage="Manage Classes"
              />
            </button>
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 540 : 1140}
        padding={isMobile ? 12 : 24}
        className="p-3 sm:p-5 bg-surface text-text border-border"
      >
        <div className="w-full h-full flex flex-col gap-3 min-h-0">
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

            <div className="flex flex-wrap items-center gap-2">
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

              {isEditingRoom && (
                <>
                  <button
                    type="button"
                    onClick={() => handleAddTable('single')}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border-2 border-primary/40 bg-primary/10 text-primary text-xs font-black uppercase tracking-wider transition-all active:scale-95"
                  >
                    <Plus size={14} />
                    <FormattedMessage
                      id="seatingplan.action.add_desk"
                      defaultMessage="1 Seat"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddTable('pair')}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border-2 border-primary/40 bg-primary/10 text-primary text-xs font-black uppercase tracking-wider transition-all active:scale-95"
                  >
                    <Plus size={14} />
                    <FormattedMessage
                      id="seatingplan.action.add_pair"
                      defaultMessage="Pair (2)"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddTable('group4')}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border-2 border-primary/40 bg-primary/10 text-primary text-xs font-black uppercase tracking-wider transition-all active:scale-95"
                  >
                    <Plus size={14} />
                    <FormattedMessage
                      id="seatingplan.action.add_group4"
                      defaultMessage="Group (4)"
                    />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() =>
                  updateActivePlan((p) => ({ ...p, frontAtTop: !p.frontAtTop }))
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-border bg-surface-muted text-xs font-black text-text/75 hover:border-primary/40 transition-all"
              >
                <ArrowUpDown size={14} />
                <FormattedMessage
                  id="seatingplan.action.flip_view"
                  defaultMessage="Flip View"
                />
              </button>
            </div>
          </div>

          {/* Context / Selection Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface-muted border border-border text-xs font-bold shrink-0">
            {isEditingRoom && selectedTable ? (
              <div className="flex flex-wrap items-center gap-2 w-full justify-between">
                <span className="text-text font-black">
                  #{selectedTable.seats.map((s) => s.label).join(', ')}
                </span>
                <button
                  type="button"
                  onClick={() => handleDeleteTable(selectedTable.id)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface border border-border text-xs font-black text-rose-500 hover:border-rose-400"
                >
                  <Trash2 size={13} />
                  {selectedTable.kind === 'single' ? (
                    <FormattedMessage
                      id="seatingplan.action.delete_desk"
                      defaultMessage="Delete Desk"
                    />
                  ) : (
                    <FormattedMessage
                      id="seatingplan.action.delete_table"
                      defaultMessage="Delete Table"
                    />
                  )}
                </button>
              </div>
            ) : !isEditingRoom && selectedSeatRef ? (
              <div className="flex flex-wrap items-center gap-2 w-full justify-between">
                <span className="text-text font-black">
                  #{selectedSeatRef.seat.label}{' '}
                  {selectedSeatRef.seat.student ?? (
                    <FormattedMessage
                      id="seatingplan.room.empty_seat"
                      defaultMessage="Empty"
                    />
                  )}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedSeatRef.seat.student && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleToggleLock(selectedSeatRef.seat.id)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface border border-border text-xs font-black hover:border-primary/40"
                      >
                        {selectedSeatRef.seat.locked ? (
                          <>
                            <Unlock size={13} />
                            <FormattedMessage
                              id="seatingplan.action.unlock"
                              defaultMessage="Unlock"
                            />
                          </>
                        ) : (
                          <>
                            <Lock size={13} />
                            <FormattedMessage
                              id="seatingplan.action.lock"
                              defaultMessage="Lock"
                            />
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUnseat(selectedSeatRef.seat.id)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface border border-border text-xs font-black hover:border-rose-300 hover:text-rose-500"
                      >
                        <UserX size={13} />
                        <FormattedMessage
                          id="seatingplan.action.unseat"
                          defaultMessage="Unseat"
                        />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                <span className="text-text/65">
                  {isEditingRoom ? (
                    <FormattedMessage
                      id="seatingplan.room.edit_hint"
                      defaultMessage="Drag desks to arrange the room, or add 1, 2, or 4-seat tables."
                    />
                  ) : selectedUnseated ? (
                    <FormattedMessage
                      id="seatingplan.room.place_hint"
                      defaultMessage="Tap any unlocked desk to place {name}."
                      values={{ name: selectedUnseated }}
                    />
                  ) : (
                    <FormattedMessage
                      id="seatingplan.room.select_hint"
                      defaultMessage="Tap two seats to swap students, or tap one to lock or unseat."
                    />
                  )}
                </span>
                {violations.length > 0 && (
                  <span
                    data-testid="seating-rule-warning"
                    className="flex items-center gap-1 text-rose-500 font-black"
                  >
                    <AlertTriangle size={14} />
                    <FormattedMessage
                      id="seatingplan.room.rule_warning"
                      defaultMessage="{count} rule conflict"
                      values={{ count: violations.length }}
                    />
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Floor Plan */}
          <div className="flex-1 min-h-0 w-full">
            <ClassroomMap
              tables={activePlan.tables}
              frontAtTop={activePlan.frontAtTop}
              snapToGrid={activePlan.snapToGrid}
              isEditingRoom={isEditingRoom}
              selectedSeatId={selectedSeatId}
              selectedTableId={selectedTableId}
              violatingStudents={violatingStudents}
              onSeatClick={handleSeatClick}
              onTableClick={setSelectedTableId}
              onMoveTable={handleMoveTable}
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
                      onClick={() =>
                        setSelectedUnseated((prev) =>
                          prev === student ? null : student
                        )
                      }
                      className={`px-2.5 py-1 rounded-xl border text-xs font-bold transition-all ${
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
      </ToolPanel>
    </div>
  );
};
