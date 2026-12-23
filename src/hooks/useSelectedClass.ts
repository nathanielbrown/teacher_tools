import { useCallback, useMemo } from 'react';
import { useSettings } from '@contexts/SettingsContext';
import { navigateTo } from '@utils';
import { useLocalStorage } from './useLocalStorage';

export interface UseSelectedClassOptions {
  storageKey: string;
  fallbackClassId?: string;
}

/**
 * Shared hook for classroom tools that bind persisted state to a selected class roster
 * from `settings.classes`.
 */
export const useSelectedClass = ({
  storageKey,
  fallbackClassId = 'class-demo',
}: UseSelectedClassOptions) => {
  const { settings } = useSettings();
  const defaultClassId = settings.classes[0]?.id ?? fallbackClassId;
  const [selectedClassId, setSelectedClassId] = useLocalStorage<string>(
    storageKey,
    defaultClassId
  );

  const activeClass = useMemo(
    () => settings.classes.find((c) => c.id === selectedClassId) ?? settings.classes[0],
    [settings.classes, selectedClassId]
  );

  const activeClassId = activeClass?.id ?? defaultClassId;
  const students = useMemo(() => activeClass?.students ?? [], [activeClass]);

  const handleManageClasses = useCallback(() => {
    navigateTo('/config/classes');
  }, []);

  return {
    classes: settings.classes,
    selectedClassId,
    setSelectedClassId,
    activeClass,
    activeClassId,
    students,
    handleManageClasses,
  };
};
