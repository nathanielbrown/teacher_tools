import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Lock, RotateCw, Trash2, Unlock, UserX } from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import { TOOL_PALETTE } from '@data/palettes';
import { clampTablePosition, getAllSeats, getTableSize } from './layout';
import type { RoomTable, Seat, SeatingRule, TableKind, TableRotation } from './types';

interface ClassroomMapProps {
  tables: RoomTable[];
  rules: SeatingRule[];
  frontAtTop: boolean;
  snapToGrid: boolean;
  isEditingRoom: boolean;
  selectedSeatId: string | null;
  selectedTableId: string | null;
  draggingUnseated: string | null;
  violatingStudents: Set<string>;
  onSeatClick: (seatId: string) => void;
  onSwapSeats: (seatIdA: string, seatIdB: string) => void;
  onDropUnseated: (seatId: string, student: string) => void;
  onToggleLock: (seatId: string) => void;
  onUnseat: (seatId: string) => void;
  onTableClick: (tableId: string) => void;
  onTableDragStart: () => void;
  onMoveTable: (tableId: string, x: number, y: number) => void;
  onRotateTable: (tableId: string) => void;
  onDeleteTable: (tableId: string) => void;
  onClearSelection: () => void;
}

interface TableDragState {
  tableId: string;
  offsetX: number;
  offsetY: number;
  startClientX: number;
  startClientY: number;
  hasMoved: boolean;
}

interface SeatDragState {
  sourceSeatId: string;
  studentName: string;
  startClientX: number;
  startClientY: number;
  currentClientX: number;
  currentClientY: number;
  active: boolean;
  hoverSeatId: string | null;
}

const getSeatGridClass = (kind: TableKind, rotation: TableRotation): string => {
  if (kind === 'pair') {
    return rotation === 90 ? 'grid-cols-1 grid-rows-2' : 'grid-cols-2 grid-rows-1';
  }
  if (kind === 'group4') {
    return 'grid-cols-2 grid-rows-2';
  }
  return rotation === 90 ? 'grid-cols-2 grid-rows-3' : 'grid-cols-3 grid-rows-2';
};

export const ClassroomMap: React.FC<ClassroomMapProps> = ({
  tables,
  rules,
  frontAtTop,
  snapToGrid,
  isEditingRoom,
  selectedSeatId,
  selectedTableId,
  draggingUnseated,
  violatingStudents,
  onSeatClick,
  onSwapSeats,
  onDropUnseated,
  onToggleLock,
  onUnseat,
  onTableClick,
  onTableDragStart,
  onMoveTable,
  onRotateTable,
  onDeleteTable,
  onClearSelection,
}) => {
  const roomRef = useRef<HTMLDivElement>(null);
  const suppressClickRef = useRef(false);
  const [tableDrag, setTableDrag] = useState<TableDragState | null>(null);
  const [seatDrag, setSeatDrag] = useState<SeatDragState | null>(null);
  const [unseatedHoverSeatId, setUnseatedHoverSeatId] = useState<string | null>(null);

  const displayY = (y: number): number => (frontAtTop ? y : 100 - y);

  const allSeatRefs = useMemo(() => getAllSeats(tables), [tables]);

  const unlockedSeatIds = useMemo(() => {
    const set = new Set<string>();
    for (const ref of allSeatRefs) {
      if (!ref.seat.locked) set.add(ref.seat.id);
    }
    return set;
  }, [allSeatRefs]);

  const violationsByStudent = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const r of rules) {
      if (!violatingStudents.has(r.studentA) || !violatingStudents.has(r.studentB)) continue;
      const symbol = r.kind === 'apart' ? '≠' : '+';
      const label = `${r.studentA} ${symbol} ${r.studentB}`;
      map.set(r.studentA, [...(map.get(r.studentA) ?? []), label]);
      map.set(r.studentB, [...(map.get(r.studentB) ?? []), label]);
    }
    return map;
  }, [rules, violatingStudents]);

  const seatCount = allSeatRefs.length;
  const nameSizeClass =
    seatCount >= 30
      ? 'text-[11px] sm:text-xs'
      : seatCount >= 22
        ? 'text-xs sm:text-[13px]'
        : 'text-xs sm:text-sm';

  const getRoomPercent = (
    clientX: number,
    clientY: number
  ): { x: number; y: number } | null => {
    const rect = roomRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    const rawX = ((clientX - rect.left) / rect.width) * 100;
    const rawDisplayY = ((clientY - rect.top) / rect.height) * 100;
    const rawY = frontAtTop ? rawDisplayY : 100 - rawDisplayY;
    return { x: rawX, y: rawY };
  };

  const findSeatIdAtPoint = (clientX: number, clientY: number): string | null => {
    const room = roomRef.current;
    if (!room) return null;
    const seatNodes = room.querySelectorAll<HTMLElement>('[data-seat-id]');
    for (const node of seatNodes) {
      const rect = node.getBoundingClientRect();
      if (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      ) {
        return node.dataset.seatId ?? null;
      }
    }
    return null;
  };

  // Global pointer tracking for student seat-to-seat drag
  useEffect(() => {
    if (!seatDrag) return;

    const handleMove = (e: PointerEvent) => {
      setSeatDrag((prev) => {
        if (!prev) return null;
        const dist = Math.hypot(
          e.clientX - prev.startClientX,
          e.clientY - prev.startClientY
        );
        const active = prev.active || dist >= 8;
        if (!active) return prev;
        const hovered = findSeatIdAtPoint(e.clientX, e.clientY);
        const validHover =
          hovered && hovered !== prev.sourceSeatId && unlockedSeatIds.has(hovered)
            ? hovered
            : null;
        return {
          ...prev,
          active: true,
          currentClientX: e.clientX,
          currentClientY: e.clientY,
          hoverSeatId: validHover,
        };
      });
    };

    const handleUp = (e: PointerEvent) => {
      setSeatDrag((prev) => {
        if (!prev) return null;
        if (prev.active) {
          suppressClickRef.current = true;
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 0);
          const hovered = findSeatIdAtPoint(e.clientX, e.clientY);
          if (hovered && hovered !== prev.sourceSeatId && unlockedSeatIds.has(hovered)) {
            onSwapSeats(prev.sourceSeatId, hovered);
          }
        }
        return null;
      });
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [seatDrag, unlockedSeatIds, onSwapSeats]);

  // Global pointer tracking for dragging an unseated student onto a desk
  useEffect(() => {
    if (!draggingUnseated) {
      setUnseatedHoverSeatId(null);
      return;
    }

    const handleMove = (e: PointerEvent) => {
      const hovered = findSeatIdAtPoint(e.clientX, e.clientY);
      setUnseatedHoverSeatId(hovered && unlockedSeatIds.has(hovered) ? hovered : null);
    };

    const handleUp = (e: PointerEvent) => {
      const hovered = findSeatIdAtPoint(e.clientX, e.clientY);
      if (hovered && unlockedSeatIds.has(hovered)) {
        onDropUnseated(hovered, draggingUnseated);
      }
      setUnseatedHoverSeatId(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [draggingUnseated, unlockedSeatIds, onDropUnseated]);

  const handleTablePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    table: RoomTable
  ) => {
    if (!isEditingRoom) return;
    e.preventDefault();
    e.stopPropagation();
    onTableClick(table.id);
    const pt = getRoomPercent(e.clientX, e.clientY);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setTableDrag({
      tableId: table.id,
      offsetX: pt ? table.x - pt.x : 0,
      offsetY: pt ? table.y - pt.y : 0,
      startClientX: e.clientX,
      startClientY: e.clientY,
      hasMoved: false,
    });
  };

  const handleTablePointerMove = (
    e: React.PointerEvent<HTMLDivElement>,
    table: RoomTable
  ) => {
    if (!isEditingRoom || !tableDrag || tableDrag.tableId !== table.id) return;
    let moved = tableDrag.hasMoved;
    if (!moved) {
      if (
        Math.hypot(
          e.clientX - tableDrag.startClientX,
          e.clientY - tableDrag.startClientY
        ) < 6
      ) {
        return;
      }
      moved = true;
      onTableDragStart();
      setTableDrag((prev) => (prev ? { ...prev, hasMoved: true } : prev));
    }
    const pt = getRoomPercent(e.clientX, e.clientY);
    if (!pt) return;
    const next = clampTablePosition(
      pt.x + tableDrag.offsetX,
      pt.y + tableDrag.offsetY,
      table.kind,
      snapToGrid,
      table.rotation ?? 0
    );
    onMoveTable(table.id, next.x, next.y);
  };

  const handleTablePointerEnd = (
    e: React.PointerEvent<HTMLDivElement>,
    tableId: string
  ) => {
    if (!tableDrag || tableDrag.tableId !== tableId) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    setTableDrag(null);
  };

  const handleSeatPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    seat: Seat
  ) => {
    if (isEditingRoom || seat.locked || !seat.student || draggingUnseated) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    // Do NOT call preventDefault() so normal click/tap events still fire cleanly.
    setSeatDrag({
      sourceSeatId: seat.id,
      studentName: seat.student,
      startClientX: e.clientX,
      startClientY: e.clientY,
      currentClientX: e.clientX,
      currentClientY: e.clientY,
      active: false,
      hoverSeatId: null,
    });
  };

  const renderSeatButton = (seat: Seat) => {
    const isSelected = !isEditingRoom && seat.id === selectedSeatId;
    const isDragSource = seatDrag?.active && seatDrag.sourceSeatId === seat.id;
    const isDropTarget =
      (seatDrag?.active && seatDrag.hoverSeatId === seat.id) ||
      unseatedHoverSeatId === seat.id;
    const violationList = seat.student ? violationsByStudent.get(seat.student) : undefined;
    const hasViolation = Boolean(violationList && violationList.length > 0);

    let cardStyle = 'bg-surface border-border text-text hover:border-primary/50';
    if (!seat.student) {
      cardStyle =
        'bg-surface/60 border-dashed border-border text-text/40 hover:border-primary/50';
    }
    if (seat.locked) {
      cardStyle = 'bg-amber-500/10 border-amber-500/75 text-text';
    }
    if (hasViolation) {
      cardStyle = 'bg-rose-500/10 border-rose-500 text-text';
    }
    if (isSelected) {
      cardStyle = 'bg-primary/10 border-primary text-primary';
    }
    if (isDropTarget) {
      cardStyle = 'bg-primary/15 border-primary border-dashed text-primary';
    }

    return (
      <div key={seat.id} className="relative w-full h-full min-w-0 min-h-0">
        {/* Chair cue pip facing the seated side */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute left-1/2 -translate-x-1/2 w-5 h-1 rounded-full bg-text/20 ${
            frontAtTop ? '-bottom-1' : '-top-1'
          }`}
        />

        <button
          type="button"
          data-testid={`seat-${seat.id}`}
          data-seat-id={seat.id}
          title={violationList ? violationList.join(' • ') : undefined}
          onPointerDown={(e) => handleSeatPointerDown(e, seat)}
          onClick={(e) => {
            e.stopPropagation();
            if (isEditingRoom || suppressClickRef.current) return;
            onSeatClick(seat.id);
          }}
          className={`relative w-full h-full px-1.5 py-1 rounded-xl border-2 flex items-center justify-center text-center transition-colors ${
            isEditingRoom ? 'pointer-events-none' : 'cursor-pointer touch-none'
          } ${isDragSource ? 'opacity-40' : ''} ${cardStyle}`}
        >
          <span className="absolute top-0.5 left-1.5 text-[9px] font-black text-text/35 tabular-nums pointer-events-none leading-none">
            {seat.label}
          </span>
          {seat.locked && (
            <span
              className="absolute top-0.5 right-1 text-amber-500 pointer-events-none"
              aria-label="Locked"
            >
              <Lock size={10} />
            </span>
          )}
          {!seat.locked && hasViolation && (
            <span
              className="absolute top-0.5 right-1 text-rose-500 pointer-events-none"
              aria-label="Rule conflict"
            >
              <AlertTriangle size={10} />
            </span>
          )}
          {seat.student ? (
            <span
              className={`${nameSizeClass} font-black leading-tight text-center break-words line-clamp-2 w-full px-0.5`}
            >
              {seat.student}
            </span>
          ) : (
            <span className="text-[11px] font-bold text-text/40 text-center">
              <FormattedMessage
                id="seatingplan.room.empty_seat"
                defaultMessage="Empty"
              />
            </span>
          )}
        </button>
      </div>
    );
  };

  // Compute inline floating popover anchor
  const selectedSeatAnchor = useMemo(() => {
    if (isEditingRoom || !selectedSeatId || seatDrag?.active) return null;
    const ref = allSeatRefs.find((r) => r.seat.id === selectedSeatId);
    if (!ref) return null;
    const { table, seat } = ref;
    const y = displayY(table.y);
    const { h } = getTableSize(table.kind, table.rotation ?? 0);
    const placeBelow = y < 28;
    const anchorY = placeBelow ? Math.min(96, y + h / 2 + 1.5) : Math.max(4, y - h / 2 - 1.5);
    const clampedX = Math.max(16, Math.min(84, table.x));
    return { seat, left: clampedX, top: anchorY, placeBelow };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditingRoom, selectedSeatId, seatDrag?.active, allSeatRefs, frontAtTop]);

  const selectedTableAnchor = useMemo(() => {
    if (!isEditingRoom || !selectedTableId || tableDrag?.hasMoved) return null;
    const tableIdx = tables.findIndex((t) => t.id === selectedTableId);
    if (tableIdx === -1) return null;
    const table = tables[tableIdx];
    const y = displayY(table.y);
    const { h } = getTableSize(table.kind, table.rotation ?? 0);
    const placeBelow = y < 28;
    const anchorY = placeBelow ? Math.min(96, y + h / 2 + 1.5) : Math.max(4, y - h / 2 - 1.5);
    const clampedX = Math.max(18, Math.min(82, table.x));
    return { table, tableIdx, left: clampedX, top: anchorY, placeBelow };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditingRoom, selectedTableId, tableDrag?.hasMoved, tables, frontAtTop]);

  // Pointer ghost position inside the room container
  const dragGhostPos = useMemo(() => {
    if (!seatDrag?.active || !roomRef.current) return null;
    const rect = roomRef.current.getBoundingClientRect();
    return {
      x: seatDrag.currentClientX - rect.left,
      y: seatDrag.currentClientY - rect.top,
    };
  }, [seatDrag]);

  return (
    <div
      ref={roomRef}
      data-testid="classroom-map"
      onClick={() => onClearSelection()}
      className="relative w-full h-full min-h-[340px] select-none"
    >
      {/* Clipped floor layer */}
      <div className="absolute inset-0 rounded-2xl border-2 border-border bg-surface-muted/40 overflow-hidden">
        {/* Dot Grid */}
        <svg
          className={`absolute inset-0 w-full h-full pointer-events-none transition-opacity ${
            isEditingRoom ? 'opacity-50' : 'opacity-20'
          }`}
          aria-hidden="true"
        >
          <defs>
            <pattern
              id="seating-grid-pattern"
              width="32"
              height="32"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="16" cy="16" r="1.5" className="fill-text/30" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#seating-grid-pattern)" />
        </svg>

        {/* Full-Width Whiteboard Wall Strip */}
        <div
          className={`absolute left-1/2 -translate-x-1/2 w-[56%] max-w-[460px] z-10 pointer-events-none ${
            frontAtTop ? 'top-2' : 'bottom-2'
          }`}
        >
          <div className="relative px-4 py-1.5 rounded-xl bg-surface border-2 border-primary/40 flex items-center justify-center">
            <span
              aria-hidden="true"
              className="hidden sm:flex items-center gap-1 absolute left-3"
            >
              <span className="w-3 h-1 rounded-full bg-rose-500/75" />
              <span className="w-3 h-1 rounded-full bg-blue-500/75" />
              <span className="w-3 h-1 rounded-full bg-emerald-500/75" />
            </span>
            <span className="text-[10px] font-black uppercase tracking-widest text-text/70 whitespace-nowrap">
              <FormattedMessage
                id="seatingplan.room.front_board"
                defaultMessage="Front / Whiteboard"
              />
            </span>
          </div>
        </div>

        {/* Tables */}
        {tables.map((table, tableIdx) => {
          const rotation: TableRotation = table.rotation === 90 ? 90 : 0;
          const { w, h } = getTableSize(table.kind, rotation);
          const isTableSelected = isEditingRoom && table.id === selectedTableId;
          const isDragging = tableDrag?.tableId === table.id;
          const isMulti = table.kind !== 'single';
          const accent = TOOL_PALETTE[tableIdx % TOOL_PALETTE.length];

          return (
            <div
              key={table.id}
              data-testid={`table-${table.id}`}
              onPointerDown={(e) => handleTablePointerDown(e, table)}
              onPointerMove={(e) => handleTablePointerMove(e, table)}
              onPointerUp={(e) => handleTablePointerEnd(e, table.id)}
              onPointerCancel={(e) => handleTablePointerEnd(e, table.id)}
              onClick={(e) => {
                if (isEditingRoom) {
                  e.stopPropagation();
                  onTableClick(table.id);
                }
              }}
              style={{
                left: `${table.x}%`,
                top: `${displayY(table.y)}%`,
                width: `${w}%`,
                height: `${h}%`,
                transform: 'translate(-50%, -50%)',
                zIndex: isDragging ? 40 : isTableSelected ? 30 : 20,
                ...(isMulti && !isTableSelected
                  ? {
                      backgroundColor: `${accent}14`,
                      borderColor: `${accent}66`,
                    }
                  : {}),
              }}
              className={`absolute ${isEditingRoom ? 'touch-none cursor-grab active:cursor-grabbing' : ''} ${
                isMulti
                  ? `p-1 sm:p-1.5 rounded-2xl border-2 grid gap-1 ${getSeatGridClass(table.kind, rotation)} ${
                      isTableSelected ? 'bg-primary/10 border-primary' : ''
                    }`
                  : isTableSelected
                    ? 'ring-2 ring-primary rounded-xl'
                    : ''
              }`}
            >
              {isMulti && (
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: accent }}
                  className="pointer-events-none absolute -top-2.5 left-2.5 px-1.5 py-0.5 rounded-md text-[9px] font-black leading-none text-white tracking-wider"
                >
                  T{tableIdx + 1}
                </span>
              )}
              {table.seats.map((seat) => renderSeatButton(seat))}
            </div>
          );
        })}
      </div>

      {/* Inline Seat Action Popover (Normal Mode) */}
      {selectedSeatAnchor && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            left: `${selectedSeatAnchor.left}%`,
            top: `${selectedSeatAnchor.top}%`,
            transform: selectedSeatAnchor.placeBelow
              ? 'translate(-50%, 0%)'
              : 'translate(-50%, -100%)',
          }}
          className="absolute z-50 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-surface border-2 border-primary/50 text-xs font-bold whitespace-nowrap"
        >
          <span className="text-text font-black mr-1 max-w-[140px] truncate">
            #{selectedSeatAnchor.seat.label}{' '}
            {selectedSeatAnchor.seat.student ?? (
              <FormattedMessage
                id="seatingplan.room.empty_seat"
                defaultMessage="Empty"
              />
            )}
          </span>
          {selectedSeatAnchor.seat.student && (
            <>
              <button
                type="button"
                onClick={() => onToggleLock(selectedSeatAnchor.seat.id)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-muted border border-border text-[11px] font-black text-text hover:border-amber-500/60"
              >
                {selectedSeatAnchor.seat.locked ? (
                  <>
                    <Unlock size={12} />
                    <FormattedMessage
                      id="seatingplan.action.unlock"
                      defaultMessage="Unlock"
                    />
                  </>
                ) : (
                  <>
                    <Lock size={12} />
                    <FormattedMessage
                      id="seatingplan.action.lock"
                      defaultMessage="Lock"
                    />
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onUnseat(selectedSeatAnchor.seat.id)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-muted border border-border text-[11px] font-black text-text hover:border-rose-400 hover:text-rose-500"
              >
                <UserX size={12} />
                <FormattedMessage
                  id="seatingplan.action.unseat"
                  defaultMessage="Unseat"
                />
              </button>
            </>
          )}
        </div>
      )}

      {/* Inline Table Action Popover (Edit Mode) */}
      {selectedTableAnchor && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            left: `${selectedTableAnchor.left}%`,
            top: `${selectedTableAnchor.top}%`,
            transform: selectedTableAnchor.placeBelow
              ? 'translate(-50%, 0%)'
              : 'translate(-50%, -100%)',
          }}
          className="absolute z-50 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-surface border-2 border-primary/50 text-xs font-bold whitespace-nowrap"
        >
          <span className="text-text font-black mr-1">
            T{selectedTableAnchor.tableIdx + 1} • #
            {selectedTableAnchor.table.seats.map((s) => s.label).join(', ')}
          </span>
          {(selectedTableAnchor.table.kind === 'pair' ||
            selectedTableAnchor.table.kind === 'group6') && (
            <button
              type="button"
              onClick={() => onRotateTable(selectedTableAnchor.table.id)}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-muted border border-border text-[11px] font-black text-text hover:border-primary/50"
            >
              <RotateCw size={12} />
              <FormattedMessage
                id="seatingplan.action.rotate"
                defaultMessage="Rotate"
              />
            </button>
          )}
          <button
            type="button"
            onClick={() => onDeleteTable(selectedTableAnchor.table.id)}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-muted border border-border text-[11px] font-black text-rose-500 hover:border-rose-400"
          >
            <Trash2 size={12} />
            {selectedTableAnchor.table.kind === 'single' ? (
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
      )}

      {/* Dragging Student Ghost Pill */}
      {seatDrag?.active && dragGhostPos && (
        <div
          aria-hidden="true"
          style={{
            left: dragGhostPos.x,
            top: dragGhostPos.y,
            transform: 'translate(-50%, -50%)',
          }}
          className="pointer-events-none absolute z-50 px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-black whitespace-nowrap border-2 border-white/60"
        >
          {seatDrag.studentName}
        </div>
      )}
    </div>
  );
};
