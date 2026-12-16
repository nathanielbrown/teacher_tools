import React, { useCallback } from 'react';
import { motion } from 'framer-motion';
import { FormattedMessage } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { useLocalStorage } from '@hooks';
import { audioEngine } from '@utils';
import { ToolPanel, HelpSteps } from '@shared';

interface ColumnState {
  upper: number;
  lower: number;
}

const COLUMNS = 10;

const COLUMN_CONFIG = [
  { label: '1,000,000,000', value: 1000000000, color: '#ef4444' },
  { label: '100,000,000', value: 100000000, color: '#facc15' },
  { label: '10,000,000', value: 10000000, color: '#3b82f6' },
  { label: '1,000,000', value: 1000000, color: '#f472b6' },
  { label: '100,000', value: 100000, color: '#22c55e' },
  { label: '10,000', value: 10000, color: '#ef4444' },
  { label: '1,000', value: 1000, color: '#facc15' },
  { label: '100', value: 100, color: '#3b82f6' },
  { label: '10', value: 10, color: '#f472b6' },
  { label: '1', value: 1, color: '#22c55e' },
];

const HELP_CONTENT = (
  <HelpSteps
    italic
    titleId="abacus.help.title"
    titleDefault="How to Use the Abacus"
    steps={[
      {
        id: 'abacus.help.step1',
        defaultMessage: 'Click beads to move them towards the center bar to count.',
        badgeClassName: 'bg-green-50 text-green-600',
      },
      {
        id: 'abacus.help.step2',
        defaultMessage: '<b>Heaven Beads</b> (top) are worth <b>5</b> each.',
        badgeClassName: 'bg-pink-50 text-pink-600',
      },
      {
        id: 'abacus.help.step3',
        defaultMessage: '<b>Earth Beads</b> (bottom) are worth <b>1</b> each.',
        badgeClassName: 'bg-blue-50 text-blue-600',
      },
      {
        id: 'abacus.help.step4',
        defaultMessage: 'Each column represents a different value, starting from 1s on the left up to 1,000,000,000s!',
        badgeClassName: 'bg-yellow-50 text-yellow-600',
      },
    ]}
  />
);

const createInitialColumns = (): ColumnState[] =>
  Array.from({ length: COLUMNS }, () => ({ upper: 0, lower: 0 }));

const AbacusRods: React.FC = () => (
  <div className="absolute inset-0 grid grid-cols-10 px-4 pointer-events-none">
    {Array.from({ length: COLUMNS }).map((_, i) => (
      <div key={i} className="flex justify-center h-full">
        <div className="w-3 h-full bg-gradient-to-r from-[#8b5e34] via-[#b08968] to-[#8b5e34]" />
      </div>
    ))}
  </div>
);

export const Abacus = () => {
  const { settings } = useSettings();

  const [columnStates, setColumnStates] = useLocalStorage<ColumnState[]>(
    'abacus_value',
    createInitialColumns()
  );

  const resetAbacus = useCallback(() => {
    setColumnStates(createInitialColumns());
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme, setColumnStates]);

  useToolHeader({
    onReset: resetAbacus,
    hasConfig: false,
    help: HELP_CONTENT,
  });

  const handleUpperClick = (colIdx: number, beadIdx: number) => {
    setColumnStates((prev) =>
      prev.map((s, i) => {
        if (i !== colIdx) return s;
        if (beadIdx === 1) {
          return { ...s, upper: s.upper >= 1 ? 0 : 1 };
        }
        return { ...s, upper: s.upper === 2 ? 0 : 2 };
      })
    );
    audioEngine.playTick(settings.soundTheme);
  };

  const handleLowerClick = (colIdx: number, beadIdx: number) => {
    setColumnStates((prev) =>
      prev.map((s, i) => {
        if (i !== colIdx) return s;
        const clickedCount = beadIdx + 1;
        return { ...s, lower: s.lower === clickedCount ? clickedCount - 1 : clickedCount };
      })
    );
    audioEngine.playTick(settings.soundTheme);
  };

  const totalValue = columnStates.reduce(
    (acc, state, idx) => acc + (state.upper * 5 + state.lower) * COLUMN_CONFIG[idx].value,
    0
  );

  return (
    <ToolPanel className="italic" baseWidth={1200} baseHeight={750} alignTop={false}>
      <div className="w-full max-w-[95%] lg:max-w-3xl flex flex-col items-center gap-0 relative z-10">
        {/* Place Value Labels Row */}
        <div className="w-full grid grid-cols-10 px-[18px] lg:px-[24px] h-64 md:h-40">
          {COLUMN_CONFIG.map((conf, idx) => (
            <div key={idx} className="relative flex flex-col items-center justify-end h-full pb-1">
              <span className="absolute bottom-0 left-1/2 transform -rotate-90 transition-transform origin-left whitespace-nowrap text-[32px] md:text-[20px] font-black text-neutral-400 uppercase tracking-tighter">
                {conf.label}
              </span>
            </div>
          ))}
        </div>

        {/* The Abacus Frame */}
        <div className="w-full aspect-[16/4] relative bg-[#fcf6eb] rounded-[3rem] p-4 lg:p-6 border-[10px] lg:border-[14px] border-[#dcb07a] overflow-hidden group/abacus">
          <div
            className="absolute inset-0 pointer-events-none opacity-[0.06]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(90deg, rgba(139, 94, 52, 0.25) 0px, rgba(139, 94, 52, 0.25) 2px, transparent 2px, transparent 14px), repeating-linear-gradient(0deg, rgba(176, 137, 104, 0.2) 0px, rgba(176, 137, 104, 0.2) 1px, transparent 1px, transparent 24px)',
            }}
          />

          <div className="absolute inset-0 flex flex-col">
            {/* Heaven Deck */}
            <div className="h-[35%] w-full relative border-b-[12px] border-[#dcb07a] flex">
              <AbacusRods />

              <div className="flex-1 grid grid-cols-10 px-4 relative z-10">
                {columnStates.map((state, colIdx) => (
                  <div key={colIdx} className="relative flex flex-col items-center h-full">
                    {[0, 1].map((beadIdx) => {
                      let pos = beadIdx === 0 ? 0 : 1;
                      if (state.upper === 1 && beadIdx === 1) pos = 3;
                      if (state.upper === 2) pos = beadIdx === 0 ? 2 : 3;

                      return (
                        <motion.button
                          key={beadIdx}
                          onClick={() => handleUpperClick(colIdx, beadIdx)}
                          className="absolute w-[90%] h-[24%] rounded-full border-y-4 border-white/40 active:scale-95 transition-all overflow-hidden hover:brightness-110"
                          style={{
                            backgroundColor: COLUMN_CONFIG[colIdx].color,
                            top: `${pos * 23}%`,
                          }}
                          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        >
                          <div className="w-full h-full bg-gradient-to-br from-white/40 via-transparent to-black/40" />
                        </motion.button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Earth Deck */}
            <div className="flex-1 w-full relative flex">
              <AbacusRods />

              <div className="flex-1 grid grid-cols-10 px-4 relative z-10">
                {columnStates.map((state, colIdx) => (
                  <div key={colIdx} className="relative flex flex-col items-center h-full">
                    {[0, 1, 2, 3, 4].map((beadIdx) => {
                      const isActive = beadIdx < state.lower;
                      const pos = isActive ? beadIdx : 3 + beadIdx;

                      return (
                        <motion.button
                          key={beadIdx}
                          onClick={() => handleLowerClick(colIdx, beadIdx)}
                          className="absolute w-[90%] h-[12%] rounded-full border-y-4 border-white/40 active:scale-95 transition-all overflow-hidden hover:brightness-110"
                          style={{
                            backgroundColor: COLUMN_CONFIG[colIdx].color,
                            top: `${pos * 11}%`,
                          }}
                          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        >
                          <div className="w-full h-full bg-gradient-to-br from-white/40 via-transparent to-black/40" />
                        </motion.button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Console / Value Readout */}
        <div className="w-full grid grid-cols-10 px-[18px] lg:px-[24px] pt-1">
          {columnStates.map((state, idx) => {
            const count = state.upper * 5 + state.lower;
            return (
              <div key={idx} className="flex flex-col items-center">
                <motion.div
                  animate={{
                    scale: count > 0 ? 1.2 : 1,
                    color: count > 0 ? COLUMN_CONFIG[idx].color : '#e2e8f0',
                  }}
                  className="text-4xl md:text-5xl font-black tabular-nums italic"
                >
                  {count}
                </motion.div>
              </div>
            );
          })}
        </div>

        {/* Total Aggregator */}
        <div className="mt-8 lg:mt-12">
          <div className="px-12 py-4 md:px-16 md:py-6 bg-surface rounded-[2.5rem] border-4 border-border relative overflow-hidden group">
            <div className="tool-grid-bg opacity-10 pointer-events-none" />
            <div className="flex flex-col items-center relative z-10">
              <span className="text-xs md:text-sm font-black text-primary uppercase tracking-[0.5em] mb-2">
                <FormattedMessage id="abacus.total" defaultMessage="Total" />
              </span>
              <span className="text-5xl md:text-6xl lg:text-7xl font-black text-text tabular-nums tracking-tighter leading-none italic">
                {totalValue.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-primary/5 rounded-full blur-[120px] opacity-40 -z-10 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-caution-bg rounded-full blur-[120px] opacity-40 -z-10 pointer-events-none" />
    </ToolPanel>
  );
};
