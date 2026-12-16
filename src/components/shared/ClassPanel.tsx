import React, { useMemo } from 'react';
import { Users2 } from 'lucide-react';
import { useSettings } from '../../contexts/SettingsContext';
import { useIntl, FormattedMessage } from 'react-intl';
import { ListManagerPanel } from './ListManagerPanel';

interface ClassPanelProps {
  isOpen: boolean;
  onClose: () => void;
  selectedClassId: string;
  onClassChange: (id: string) => void;
  students: string[];
  onStudentsChange: (students: string[]) => void;
  onManageClasses: () => void;
  className?: string;
  children?: React.ReactNode;
  hideClose?: boolean;
}

/**
 * ClassPanel provides a consistent sidebar for selecting and editing class rosters.
 */
export const ClassPanel: React.FC<ClassPanelProps> = ({
  isOpen,
  onClose,
  selectedClassId,
  onClassChange,
  students,
  onStudentsChange,
  onManageClasses,
  className = '',
  children,
  hideClose = false,
}) => {
  const { settings } = useSettings();
  const intl = useIntl();

  const options = useMemo(
    () => [
      { id: 'blank', name: intl.formatMessage({ id: 'classpanel.option.blank', defaultMessage: '(Blank)' }) },
      ...settings.classes.map((c) => ({ id: c.id, name: c.name })),
    ],
    [intl, settings.classes]
  );

  return (
    <ListManagerPanel
      isOpen={isOpen}
      onClose={onClose}
      hideClose={hideClose}
      icon={Users2}
      title={<FormattedMessage id="classpanel.title" defaultMessage="Class Manager" />}
      selectLabel={<FormattedMessage id="classpanel.label.select" defaultMessage="Load Class" />}
      selectedId={selectedClassId}
      onSelectChange={onClassChange}
      options={options}
      onManage={onManageClasses}
      manageLabel={<FormattedMessage id="classpanel.link.manage_short" defaultMessage="Add/Remove Classes" />}
      sortLabel={<FormattedMessage id="classpanel.button.sort" defaultMessage="Sort A-Z" />}
      shuffleLabel={<FormattedMessage id="classpanel.button.shuffle" defaultMessage="Shuffle" />}
      itemsLabel={<FormattedMessage id="classpanel.label.students" defaultMessage="Students" />}
      items={students}
      onItemsChange={onStudentsChange}
      placeholder={intl.formatMessage({
        id: 'classpanel.placeholder.students_list',
        defaultMessage: 'Enter names here (one per line)...',
      })}
      uppercaseTextarea
      className={className}
    >
      {children}
    </ListManagerPanel>
  );
};
