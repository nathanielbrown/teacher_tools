import React, { useMemo } from 'react';
import { BookOpen } from 'lucide-react';
import { useIntl, FormattedMessage } from 'react-intl';
import { ListManagerPanel } from './ListManagerPanel';

export interface WordList {
  id: string;
  name: string;
  words: string[];
}

interface WordPanelProps {
  isOpen: boolean;
  onClose: () => void;
  selectedListId: string;
  onListChange: (id: string) => void;
  lists: WordList[];
  onWordsChange: (words: string[]) => void;
  onManageLists?: () => void;
  manageListsLabel?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

/**
 * WordPanel provides a consistent sidebar for selecting and editing word lists.
 */
export const WordPanel: React.FC<WordPanelProps> = ({
  isOpen,
  onClose,
  selectedListId,
  onListChange,
  lists,
  onWordsChange,
  onManageLists,
  manageListsLabel,
  className = '',
  children,
}) => {
  const intl = useIntl();

  const displayLists = useMemo(() => {
    const nextLists = [...lists];
    const hasEmptyList = nextLists.some(
      (l) => l.id === 'empty' || l.name === 'Empty' || l.name === '(Empty)'
    );
    if (!hasEmptyList) {
      nextLists.push({ id: 'empty', name: 'Empty', words: [] });
    }
    return nextLists;
  }, [lists]);

  const currentList = displayLists.find((l) => l.id === selectedListId) || displayLists[0];
  const words = currentList?.words || [];

  return (
    <ListManagerPanel
      isOpen={isOpen}
      onClose={onClose}
      icon={BookOpen}
      title={<FormattedMessage id="wordpanel.title" defaultMessage="Word Manager" />}
      selectLabel={<FormattedMessage id="wordpanel.label.select" defaultMessage="Load List" />}
      selectedId={selectedListId}
      onSelectChange={onListChange}
      options={displayLists}
      onManage={onManageLists}
      manageLabel={
        manageListsLabel || (
          <FormattedMessage id="wordpanel.link.manage" defaultMessage="Manage Lists" />
        )
      }
      sortLabel={<FormattedMessage id="wordpanel.button.sort" defaultMessage="Sort A-Z" />}
      shuffleLabel={<FormattedMessage id="wordpanel.button.shuffle" defaultMessage="Shuffle" />}
      itemsLabel={<FormattedMessage id="wordpanel.label.words" defaultMessage="Words" />}
      items={words}
      onItemsChange={onWordsChange}
      placeholder={intl.formatMessage({
        id: 'wordpanel.placeholder.words',
        defaultMessage: 'Enter words...',
      })}
      className={`h-fit lg:h-full ${className}`}
    >
      {children}
    </ListManagerPanel>
  );
};
