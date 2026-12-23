import { useState, useEffect, useCallback } from 'react';
import { RotateCcw, Play } from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { navigateTo } from '@utils';
import { WHEEL_PALETTE } from '@data/palettes';
import { ClassPanel, SpinnerStage, HelpSteps } from '@shared';
import type { SpinnerMode } from '@shared';
import { useLocalStorage, useIsMobile } from '@hooks';

const HELP_CONTENT = <HelpSteps prefix="namepicker" stepCount={4} />;

export const NamePicker = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();
  const [selectedClassId, setSelectedClassId] = useLocalStorage<string>('name_picker_class_id', 'blank');
  const [students, setStudents] = useState<string[]>([]);
  const [mode, setMode] = useLocalStorage<SpinnerMode>('name_picker_mode', 'wheel');
  const [isClassPanelOpen, setIsClassPanelOpen] = useLocalStorage<boolean>(
    'name_picker_panel_open',
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [spinTrigger, setSpinTrigger] = useState(0);
  const [resetTrigger, setResetTrigger] = useState(0);

  // Sync students from settings initially or when class changes
  useEffect(() => {
    const cls = settings.classes.find((c) => c.id === selectedClassId);
    if (cls) {
      setStudents(cls.students);
    } else if (selectedClassId === 'blank') {
      setStudents([]);
    }
  }, [selectedClassId, settings.classes]);

  const removeWinner = (winnerName: string, dismiss: () => void) => {
    setStudents((prev) => prev.filter((s) => s !== winnerName));
    dismiss();
  };

  const reset = useCallback(() => {
    setResetTrigger((prev) => prev + 1);
  }, []);

  useToolHeader({
    hasConfig: true,
    onReset: reset,
    help: HELP_CONTENT,
    onConfigToggle: () => setIsClassPanelOpen((prev) => !prev),
  });

  const handleManageClasses = () => {
    navigateTo('/config/classes');
  };

  return (
    <div
      className="flex h-full w-full italic overflow-hidden transition-all duration-500 ease-in-out"
      style={{ gap: isClassPanelOpen && !isMobile ? '2rem' : '0' }}
    >
      <ClassPanel
        isOpen={isClassPanelOpen}
        onClose={() => setIsClassPanelOpen(false)}
        selectedClassId={selectedClassId}
        onClassChange={setSelectedClassId}
        students={students}
        onStudentsChange={setStudents}
        onManageClasses={handleManageClasses}
      >
        {isMobile && (
          <button
            type="button"
            onClick={() => {
              setIsClassPanelOpen(false);
              setSpinTrigger((prev) => prev + 1);
            }}
            disabled={students.length === 0}
            className="w-full py-5 bg-primary text-white rounded-3xl font-black text-xl uppercase tracking-[0.1em] active:scale-95 transition-all flex items-center justify-center gap-3 mt-4 italic border-4 border-white disabled:opacity-50"
          >
            <Play size={24} fill="currentColor" />
            <FormattedMessage id="namepicker.spin" defaultMessage="Spin" />
          </button>
        )}
      </ClassPanel>

      <SpinnerStage
        items={students}
        colors={WHEEL_PALETTE}
        mode={mode}
        onModeChange={(nextMode) => {
          setMode(nextMode);
        }}
        maxLabelChars={12}
        durationSec={4}
        spinTrigger={spinTrigger}
        resetTrigger={resetTrigger}
        emptyMessage={<FormattedMessage id="namepicker.no_names" defaultMessage="Add names to start" />}
        testIdPrefix="namepicker"
        renderWinnerActions={({ winner, dismiss }) => (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                dismiss();
              }}
              className="min-h-[44px] bg-dark-bg text-white px-6 sm:px-8 py-3 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-slate-800 transition-all active:scale-95 touch-manipulation"
            >
              <FormattedMessage id="namepicker.reset" defaultMessage="Try Again" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                removeWinner(winner, dismiss);
              }}
              className="min-h-[44px] bg-rose-500 text-white px-6 sm:px-8 py-3 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-rose-600 transition-all active:scale-95 flex items-center gap-2 touch-manipulation"
            >
              <RotateCcw size={14} className="rotate-45" />
              <FormattedMessage id="namepicker.remove_winner" defaultMessage="Remove Name" />
            </button>
          </>
        )}
      />
    </div>
  );
};
