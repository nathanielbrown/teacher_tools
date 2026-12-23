import React, { useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import { clampTablePosition } from './layout';
import type { RoomTable, Seat } from './types';

interface ClassroomMapProps {
  tables: RoomTable[];
  frontAtTop: boolean;
  snapToGrid: boolean;
  isEditingRoom: boolean;
  selectedSeatId: string | null;
  selectedTableId: string | null;
  violatingStudents: Set<string>;
  onSeatClick: (seatId: string) => void;
  onTableClick: (tableId: string) => void;
  onMoveTable: (tableId: string, x: number, y: number) => void;
}

interface TableDragState {
  tableId: string;
  offsetX: number;
  offsetY: number;
  startClientX: number;
  startClientY: number;
  hasMoved: boolean;
}

export const ClassroomMap: React.FC<ClassroomMapProps> = ({
  tables,
  frontAtTop,
  snapToGrid,
  isEditingRoom,
  selectedSeatId,
  selectedTableId,
  violatingStudents,
  onSeatClick,
  onTableClick,
  onMoveTable,
}) => {
  const roomRef = useRef<HTMLDivElement>(null);
  const [dragState, setDragState] = useState<TableDragState | null>(null);

  const displayY = (y: number): number =>
    frontAtTop ? y : Math.max(10, Math.min(84, 106 - y));

  const getRoomPercent = (
    clientX: number,
    clientY: number
  ): { x: number; y: number } | null => {
    const rect = roomRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    const rawX = ((clientX - rect.left) / rect.width) * 100;
    const rawDisplayY = ((clientY - rect.top) / rect.height) * 100;
    const rawY = frontAtTop ? rawDisplayY : 106 - rawDisplayY;
    return { x: rawX, y: rawY };
  };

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
    setDragState({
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
    if (!isEditingRoom || !dragState || dragState.tableId !== table.id) return;
    if (!dragState.hasMoved) {
      if (Math.hypot(e.clientX - dragState.startClientX, e.clientY - dragState.startClientY) < 6) {
        return;
      }
      setDragState((prev) => (prev ? { ...prev, hasMoved: true } : prev));
    }
    const pt = getRoomPercent(e.clientX, e.clientY);
    if (!pt) return;
    const next = clampTablePosition(
      pt.x + dragState.offsetX,
      pt.y + dragState.offsetY,
      table.kind,
      snapToGrid
    );
    onMoveTable(table.id, next.x, next.y);
  };

  const handleTablePointerEnd = (
    e: React.PointerEvent<HTMLDivElement>,
    tableId: string
  ) => {
    if (!dragState || dragState.tableId !== tableId) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    setDragState(null);
  };

  const renderSeatButton = (table: RoomTable, seat: Seat) => {
    const isSelected = !isEditingRoom && seat.id === selectedSeatId;
    const hasViolation = Boolean(
      seat.student && violatingStudents.has(seat.student)
    );

    let cardStyle =
      'bg-surface border-border text-text hover:border-primary/50';
    if (!seat.student) {
      cardStyle =
        'bg-surface/65 border-dashed border-border text-text/40 hover:border-primary/50';
    }
    if (hasViolation) {
      cardStyle = 'bg-rose-500/10 border-rose-500 text-text';
    }
    if (isSelected) {
      cardStyle = 'bg-primary/10 border-primary text-primary';
    }

    const heightClass =
      table.kind === 'group4'
        ? 'min-h-[44px] sm:min-h-[54px]'
        : 'min-h-[50px] sm:min-h-[60px]';

    return (
      <button
        key={seat.id}
        type="button"
        data-testid={`seat-${seat.id}`}
        onClick={() => {
          if (!isEditingRoom) {
            onSeatClick(seat.id);
          }
        }}
        className={`relative w-full ${heightClass} px-2 py-1.5 rounded-xl border-2 flex items-center justify-center text-center transition-colors ${
          isEditingRoom ? 'pointer-events-none' : 'cursor-pointer'
        } ${cardStyle}`}
      >
        <span className="absolute top-0.5 left-1.5 text-[9px] font-black text-text/35 tabular-nums pointer-events-none">
          {seat.label}
        </span>
        {seat.locked && (
          <Lock
            size={10}
            className="absolute top-1 right-1.5 text-amber-500 pointer-events-none"
            aria-label="Locked"
          />
        )}
        {seat.student ? (
          <span className="text-sm sm:text-base font-black leading-tight text-center break-words line-clamp-2 w-full">
            {seat.student}
          </span>
        ) : (
          <span className="text-xs font-bold text-text/40 text-center">
            <FormattedMessage
              id="seatingplan.room.empty_seat"
              defaultMessage="Empty"
            />
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      ref={roomRef}
      data-testid="classroom-map"
      className="relative w-full h-full min-h-[320px] rounded-2xl border-2 border-border bg-surface-muted/40 overflow-hidden select-none"
    >
      {/* Alignment Grid in Edit Mode */}
      {isEditingRoom && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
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
      )}

      {/* Whiteboard / Front of Room Indicator */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 z-10 pointer-events-none ${
          frontAtTop ? 'top-2.5' : 'bottom-2.5'
        }`}
      >
        <div className="px-5 py-1 rounded-xl bg-surface border-2 border-border text-[10px] font-black uppercase tracking-widest text-text/70 whitespace-nowrap">
          <FormattedMessage
            id="seatingplan.room.front_board"
            defaultMessage="Front / Whiteboard"
          />
        </div>
      </div>

      {/* Tables */}
      {tables.map((table) => {
        const isTableSelected = isEditingRoom && table.id === selectedTableId;
        const isDragging = dragState?.tableId === table.id;
        const isMulti = table.kind === 'pair' || table.kind === 'group4';

        return (
          <div
            key={table.id}
            data-testid={`table-${table.id}`}
            onPointerDown={(e) => handleTablePointerDown(e, table)}
            onPointerMove={(e) => handleTablePointerMove(e, table)}
            onPointerUp={(e) => handleTablePointerEnd(e, table.id)}
            onPointerCancel={(e) => handleTablePointerEnd(e, table.id)}
            style={{
              left: `${table.x}%`,
              top: `${displayY(table.y)}%`,
              transform: 'translate(-50%, -50%)',
              zIndex: isDragging ? 40 : isTableSelected ? 30 : 20,
            }}
            className={`absolute touch-none ${
              isMulti
                ? `w-[29%] min-w-[148px] max-w-[304px] p-1.5 rounded-2xl border-2 grid grid-cols-2 gap-1.5 ${
                    isTableSelected
                      ? 'bg-primary/10 border-primary'
                      : 'bg-surface-muted/90 border-border'
                  }`
                : `w-[15%] min-w-[74px] max-w-[156px] ${
                    isTableSelected ? 'ring-2 ring-primary rounded-xl' : ''
                  }`
            } ${
              isEditingRoom ? 'cursor-grab active:cursor-grabbing' : ''
            }`}
          >
            {table.seats.map((seat) => renderSeatButton(table, seat))}
          </div>
        );
      })}
    </div>
  );
};
