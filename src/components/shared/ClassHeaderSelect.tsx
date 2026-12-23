import React from 'react';
import { Users } from 'lucide-react';
import { useSettings } from '../../contexts/SettingsContext';
import { audioEngine } from '../../utils/audio';

interface ClassHeaderSelectProps {
  selectedClassId: string;
  onChange: (classId: string) => void;
  className?: string;
}

/**
 * Compact header dropdown for switching between saved classes in classroom tools.
 */
export const ClassHeaderSelect: React.FC<ClassHeaderSelectProps> = ({
  selectedClassId,
  onChange,
  className = '',
}) => {
  const { settings } = useSettings();

  return (
    <div
      className={`flex items-center gap-2 bg-surface px-3 py-1.5 rounded-xl border-2 border-border ${className}`}
    >
      <Users size={14} className="text-primary shrink-0" />
      <select
        value={selectedClassId}
        onChange={(e) => {
          onChange(e.target.value);
          audioEngine.playTick(settings.soundTheme);
        }}
        className="bg-transparent text-base sm:text-xs font-black uppercase tracking-wider text-text outline-none cursor-pointer pr-1 max-w-[130px] sm:max-w-[190px] truncate"
      >
        {settings.classes.map((cls) => (
          <option key={cls.id} value={cls.id}>
            {cls.name}
          </option>
        ))}
      </select>
    </div>
  );
};
