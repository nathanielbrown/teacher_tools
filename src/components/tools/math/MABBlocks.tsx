import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trash2, MousePointer2, Scissors } from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { useLocalStorage, useIsMobile } from '@hooks';
import { audioEngine } from '@utils';
import { ToolPanel, HelpSteps } from '@shared';

const UNIT_SIZE = 15;
const FLAT_SIZE = 10 * UNIT_SIZE + 9;
const LONG_W = UNIT_SIZE;
const LONG_H = 10 * UNIT_SIZE + 9;

type BlockTypeId = 'flat' | 'long' | 'unit';

interface BlockTypeConfig {
  id: BlockTypeId;
  name: string;
  value: number;
  color: string;
  ratio: number;
  cols: number;
  width: number;
  height: number;
  gap: number;
  colOffsetUnits: number;
}

interface MABBlock {
  id: string;
  typeId: BlockTypeId;
  x: number;
  y: number;
  value: number;
  color: string;
}

const BLOCK_TYPES: readonly BlockTypeConfig[] = [
  {
    id: 'flat',
    name: '100s',
    value: 100,
    color: '#3b82f6',
    ratio: 3,
    cols: 2,
    width: FLAT_SIZE,
    height: FLAT_SIZE,
    gap: 20,
    colOffsetUnits: 0,
  },
  {
    id: 'long',
    name: '10s',
    value: 10,
    color: '#22c55e',
    ratio: 2,
    cols: 5,
    width: LONG_W,
    height: LONG_H,
    gap: 10,
    colOffsetUnits: 3,
  },
  {
    id: 'unit',
    name: '1s',
    value: 1,
    color: '#f59e0b',
    ratio: 1,
    cols: 5,
    width: UNIT_SIZE,
    height: UNIT_SIZE,
    gap: 5,
    colOffsetUnits: 5,
  },
];

const HELP_CONTENT = (
  <HelpSteps
    titleId="mabblocks.help.title"
    titleDefault="MAB Blocks"
    steps={[
      {
        id: 'mabblocks.help.step1',
        defaultMessage: 'Click a <b>Block</b> to add it.',
      },
      {
        id: 'mabblocks.help.step2',
        defaultMessage: '<b>Move</b> blocks to the right place.',
      },
      {
        id: 'mabblocks.help.step3',
        defaultMessage: 'Use <b>Cut</b> to break blocks apart.',
        badgeClassName: 'bg-purple-50 text-purple-600',
      },
    ]}
  />
);

const getBlockGridPosition = (
  typeId: BlockTypeId,
  index: number,
  stageWidth: number
): { x: number; y: number } => {
  const config = BLOCK_TYPES.find((t) => t.id === typeId) ?? BLOCK_TYPES[2];
  const unitWidth = stageWidth / 6;
  const colWidth = unitWidth * config.ratio;
  const colStart = unitWidth * config.colOffsetUnits;
  const marginX = (colWidth - (config.cols * config.width + (config.cols - 1) * config.gap)) / 2;

  return {
    x: colStart + marginX + (index % config.cols) * (config.width + config.gap) + config.width / 2,
    y: 80 + Math.floor(index / config.cols) * (config.height + config.gap) + config.height / 2,
  };
};

const regroupBlocksLayout = (currentBlocks: MABBlock[], stageWidth: number): MABBlock[] => {
  const typeCounters: Record<BlockTypeId, number> = { flat: 0, long: 0, unit: 0 };

  return currentBlocks.map((block) => {
    const idx = typeCounters[block.typeId]++;
    const pos = getBlockGridPosition(block.typeId, idx, stageWidth);
    return { ...block, x: pos.x, y: pos.y };
  });
};

const getLogicalPointerPos = (
  e: React.PointerEvent,
  container: HTMLDivElement | null
): { x: number; y: number } | null => {
  if (!container) return null;
  const rect = container.getBoundingClientRect();
  if (!rect.width || !container.offsetWidth) return null;
  const scale = rect.width / container.offsetWidth;
  return {
    x: (e.clientX - rect.left) / scale,
    y: (e.clientY - rect.top) / scale,
  };
};

const Unit = ({ color, size = UNIT_SIZE }: { color: string; size?: number }) => (
  <div
    className="relative rounded-[2px] border border-black/10"
    style={{
      width: size,
      height: size,
      backgroundColor: color,
      backgroundImage: 'linear-gradient(135deg, rgba(255,255,255,0.4) 0%, rgba(0,0,0,0.1) 100%)',
    }}
  >
    <div className="absolute inset-[1px] border border-white/20 rounded-[1px]" />
  </div>
);

const renderBlockVisual = (typeId: BlockTypeId, color: string) => {
  if (typeId === 'unit') return <Unit color={color} />;
  if (typeId === 'long') {
    return (
      <div className="flex flex-col gap-[1px] bg-black/5 rounded-sm overflow-hidden">
        {Array.from({ length: 10 }).map((_, i) => (
          <Unit key={i} color={color} />
        ))}
      </div>
    );
  }
  if (typeId === 'flat') {
    return (
      <div className="grid grid-cols-10 gap-[1px] bg-black/5 rounded-sm overflow-hidden">
        {Array.from({ length: 100 }).map((_, i) => (
          <Unit key={i} color={color} />
        ))}
      </div>
    );
  }
  return null;
};

export const MABBlocks = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();
  const [blocks, setBlocks] = useLocalStorage<MABBlock[]>('mabblocks_blocks', []);
  const [mode, setMode] = useState<'move' | 'cut'>('move');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const blockIdCounter = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (blocks.length > 0) {
      const maxId = Math.max(
        ...blocks.map((b) => {
          const idMatch = b.id.match(/block-(\d+)/);
          return idMatch ? parseInt(idMatch[1], 10) : 0;
        })
      );
      blockIdCounter.current = maxId + 1;
    }
  }, [blocks]);

  const splitBlock = (block: MABBlock) => {
    if (block.typeId === 'unit') return;
    const isFlat = block.typeId === 'flat';
    const newTypeId: BlockTypeId = isFlat ? 'long' : 'unit';
    const newType = BLOCK_TYPES.find((t) => t.id === newTypeId);
    if (!newType) return;

    const newBlocks: MABBlock[] = Array.from({ length: 10 }).map((_, i) => ({
      id: `block-${blockIdCounter.current++}`,
      typeId: newTypeId,
      x: isFlat ? block.x - 72 + i * 16 : block.x,
      y: isFlat ? block.y : block.y - 72 + i * 16,
      value: newType.value,
      color: newType.color,
    }));
    setBlocks((prev) => [...prev.filter((b) => b.id !== block.id), ...newBlocks]);
    audioEngine.playTick(settings.soundTheme);
  };

  const handlePointerDown = (e: React.PointerEvent, block: MABBlock) => {
    e.stopPropagation();
    setSelectedId(block.id);
    if (mode === 'cut') {
      splitBlock(block);
      return;
    }
    const pos = getLogicalPointerPos(e, containerRef.current);
    if (!pos) return;

    setDraggingId(block.id);
    setDragOffset({
      x: block.x - pos.x,
      y: block.y - pos.y,
    });

    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingId) return;
    const pos = getLogicalPointerPos(e, containerRef.current);
    if (!pos) return;

    setBlocks((prev) =>
      prev.map((b) =>
        b.id === draggingId
          ? {
              ...b,
              x: pos.x + dragOffset.x,
              y: pos.y + dragOffset.y,
            }
          : b
      )
    );
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (draggingId) {
      setDraggingId(null);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture was already lost
      }
    }
  };

  const addBlock = (type: BlockTypeConfig) => {
    if (!containerRef.current) return;
    const stageWidth = containerRef.current.offsetWidth;
    const existingOfType = blocks.filter((b) => b.typeId === type.id).length;
    const { x, y } = getBlockGridPosition(type.id, existingOfType, stageWidth);

    const newBlock: MABBlock = {
      id: `block-${blockIdCounter.current++}`,
      typeId: type.id,
      x,
      y,
      value: type.value,
      color: type.color,
    };
    setBlocks((prev) => [...prev, newBlock]);
    audioEngine.playTick(settings.soundTheme);
  };

  const regroupBlocks = () => {
    const stageWidth = containerRef.current?.offsetWidth;
    if (!stageWidth) return;
    setBlocks((prev) => regroupBlocksLayout(prev, stageWidth));
    audioEngine.playTick(settings.soundTheme);
  };

  const mergeAndSort = () => {
    let remaining = blocks.reduce((acc, b) => acc + b.value, 0);
    const nextBlocks: MABBlock[] = [];

    for (const type of BLOCK_TYPES) {
      const count = Math.floor(remaining / type.value);
      remaining %= type.value;
      for (let i = 0; i < count; i++) {
        nextBlocks.push({
          id: `block-${blockIdCounter.current++}`,
          typeId: type.id,
          x: 0,
          y: 0,
          value: type.value,
          color: type.color,
        });
      }
    }

    const stageWidth = containerRef.current?.offsetWidth;
    setBlocks(stageWidth ? regroupBlocksLayout(nextBlocks, stageWidth) : nextBlocks);
    audioEngine.playTick(settings.soundTheme);
  };

  const removeBlock = (id: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
    audioEngine.playTick(settings.soundTheme);
  };

  const resetBlocks = useCallback(() => {
    setBlocks([]);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme, setBlocks]);

  useToolHeader({
    onReset: resetBlocks,
    help: HELP_CONTENT,
  });

  const totalValue = blocks.reduce((acc, b) => acc + b.value, 0);
  const counts: Record<BlockTypeId, number> = {
    flat: blocks.filter((b) => b.typeId === 'flat').length,
    long: blocks.filter((b) => b.typeId === 'long').length,
    unit: blocks.filter((b) => b.typeId === 'unit').length,
  };

  return (
    <ToolPanel alignTop fluid baseWidth={isMobile ? 500 : 1200} baseHeight={800}>
      <div className="flex flex-col lg:flex-row w-full h-full min-h-0 gap-4 lg:gap-8 p-3 sm:p-6 lg:p-8 overflow-y-auto lg:overflow-hidden">
        {/* Sidebar Bank */}
        <div className="w-full lg:w-[180px] shrink-0 flex flex-col gap-3 lg:gap-4">
          <div className="grid grid-cols-3 lg:flex lg:flex-col gap-2">
            {BLOCK_TYPES.map((type) => (
              <button
                key={type.id}
                onClick={() => addBlock(type)}
                className="w-full h-24 lg:h-48 bg-surface rounded-2xl border-4 border-white flex flex-col items-center justify-center gap-1 lg:gap-2 hover:scale-105 active:scale-95 transition-all group overflow-hidden p-1"
              >
                <div className="flex items-center justify-center h-14 lg:h-40 scale-50 lg:scale-100">
                  {renderBlockVisual(type.id, type.color)}
                </div>
                <span className="text-[10px] font-black text-text uppercase tracking-widest">
                  {type.name}
                </span>
              </button>
            ))}
          </div>

          {/* Controls */}
          <div className="flex flex-wrap lg:flex-col gap-2">
            <div className="flex bg-slate-100/50 p-1 rounded-xl flex-1 lg:flex-none">
              <button
                onClick={() => setMode('move')}
                className={`flex-1 min-h-[36px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg font-black text-[10px] uppercase tracking-widest transition-all ${
                  mode === 'move' ? 'bg-surface text-primary' : 'text-neutral-400 hover:text-slate-600'
                }`}
              >
                <MousePointer2 size={14} />
                <FormattedMessage id="mabblocks.mode.move" defaultMessage="Move" />
              </button>
              <button
                onClick={() => setMode('cut')}
                className={`flex-1 min-h-[36px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg font-black text-[10px] uppercase tracking-widest transition-all ${
                  mode === 'cut' ? 'bg-surface text-caution' : 'text-neutral-400 hover:text-slate-600'
                }`}
              >
                <Scissors size={14} />
                <FormattedMessage id="mabblocks.mode.cut" defaultMessage="Cut" />
              </button>
            </div>

            <button
              onClick={regroupBlocks}
              className="min-h-[36px] px-3 py-2 lg:w-full bg-surface border-2 border-border text-neutral-400 rounded-xl font-black text-[10px] uppercase tracking-widest hover:border-primary/20 hover:text-primary transition-all"
            >
              <FormattedMessage id="mabblocks.action.sort" defaultMessage="Sort" />
            </button>
            <button
              onClick={mergeAndSort}
              className="min-h-[36px] px-3 py-2 lg:w-full bg-surface border-2 border-border text-neutral-400 rounded-xl font-black text-[10px] uppercase tracking-widest hover:border-success-border hover:text-success transition-all"
            >
              <FormattedMessage id="mabblocks.action.mergesort" defaultMessage="Merge + Sort" />
            </button>
            <button
              onClick={resetBlocks}
              className="min-h-[36px] px-3 py-2 lg:w-full bg-surface border-2 border-border text-neutral-400 rounded-xl font-black text-[10px] uppercase tracking-widest hover:border-caution-border hover:text-caution transition-all"
            >
              <FormattedMessage id="mabblocks.action.clear" defaultMessage="Reset" />
            </button>
            {selectedId && (
              <button
                type="button"
                onClick={() => {
                  removeBlock(selectedId);
                  setSelectedId(null);
                }}
                className="min-h-[36px] px-3 py-2 lg:w-full bg-caution-bg border-2 border-caution-border text-caution rounded-xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-1"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>

          <div className="hidden lg:flex mt-auto p-4 bg-primary/5 rounded-2xl text-primary flex-col items-center gap-0 border-4 border-white">
            <span className="text-[9px] font-black uppercase tracking-widest opacity-60">Total</span>
            <div className="text-3xl font-black tabular-nums">{totalValue}</div>
          </div>
        </div>

        {/* Assembly Stage */}
        <div
          className="flex-1 min-h-[340px] flex flex-col bg-surface/50 backdrop-blur-sm rounded-card border-4 border-white overflow-hidden relative"
          onPointerDown={() => setSelectedId(null)}
        >
          <div className="flex-1 flex relative">
            {BLOCK_TYPES.map((col) => (
              <div
                key={col.id}
                className="flex flex-col border-r last:border-r-0 border-black/5 relative"
                style={{ flex: col.ratio }}
              >
                <div className="py-3 lg:py-4 text-center border-b border-black/5 relative z-10">
                  <h4 className="text-sm lg:text-lg font-black text-text uppercase tracking-widest">
                    {col.name}
                  </h4>
                </div>
              </div>
            ))}

            <div ref={containerRef} className="absolute inset-0 z-20 overflow-hidden">
              <AnimatePresence>
                {blocks.map((block) => {
                  const isSelected = selectedId === block.id;
                  return (
                    <motion.div
                      key={block.id}
                      onPointerDown={(e) => handlePointerDown(e, block)}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                      initial={{ scale: 0 }}
                      animate={{ scale: draggingId === block.id ? 1.05 : 1 }}
                      exit={{ scale: 0 }}
                      className={`absolute ${mode === 'move' ? 'cursor-move' : 'cursor-pointer'} pointer-events-auto group touch-none min-w-[44px] min-h-[44px] flex items-center justify-center`}
                      style={{
                        left: block.x,
                        top: block.y,
                        x: '-50%',
                        y: '-50%',
                        zIndex: draggingId === block.id ? 50 : isSelected ? 40 : 1,
                      }}
                    >
                      <div className={`relative ${isSelected ? 'ring-2 ring-primary rounded-sm' : ''}`}>
                        {renderBlockVisual(block.typeId, block.color)}
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            removeBlock(block.id);
                            if (isSelected) setSelectedId(null);
                          }}
                          className={`absolute bg-rose-500 text-white rounded-full flex items-center justify-center transition-all border-2 border-white z-10 ${
                            isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                          style={{
                            width: '28px',
                            height: '28px',
                            top: '-22px',
                            right: '-22px',
                          }}
                          aria-label="Remove block"
                        >
                          <Trash2 size={13} strokeWidth={3} />
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>

            {blocks.length === 0 && (
              <div className="absolute inset-0 flex flex-col items-center justify-center opacity-10 pointer-events-none">
                <MousePointer2 size={80} strokeWidth={1} className="mb-4" />
                <p className="text-sm font-black uppercase tracking-widest">
                  <FormattedMessage id="mabblocks.status.empty" defaultMessage="Add some blocks" />
                </p>
              </div>
            )}
          </div>

          {/* Color-coded Total Bar */}
          <div className="h-20 bg-surface-muted flex border-t-4 border-white">
            {BLOCK_TYPES.map((type) => (
              <div
                key={type.id}
                className="flex items-center justify-center gap-2 transition-all duration-500"
                style={{ flex: type.ratio, backgroundColor: `${type.color}20`, color: type.color }}
              >
                <span className="text-2xl font-black tabular-nums">{counts[type.id] * type.value}</span>
                <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">
                  in {type.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ToolPanel>
  );
};
