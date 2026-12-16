import { useState, useCallback, useEffect } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { navigateTo } from '@utils';
import { STORAGE_KEYS } from '@data/storageKeys';
import type { WordList } from '@shared';

export const DEFAULT_WORD_LISTS: WordList[] = [
  { id: '1', name: 'Animals', words: ['LION', 'TIGER', 'ZEBRA', 'GIRAFFE', 'ELEPHANT'] },
];

export interface UseWordListsOptions {
  defaultLists?: WordList[];
  selectedListStorageKey?: string;
  defaultSelectedId?: string;
}

/**
 * Shared hook for tools that read/edit classroom word lists stored under `word_manager_lists`.
 */
export const useWordLists = (options: UseWordListsOptions = {}) => {
  const {
    defaultLists = DEFAULT_WORD_LISTS,
    selectedListStorageKey,
    defaultSelectedId,
  } = options;

  const [lists, setLists] = useLocalStorage<WordList[]>(STORAGE_KEYS.WORD_LISTS, defaultLists);

  const fallbackId = defaultSelectedId ?? lists[0]?.id ?? 'empty';
  const [storedSelectedId, setStoredSelectedId] = useLocalStorage<string>(
    selectedListStorageKey || '__unused_word_list_id__',
    fallbackId
  );
  const [localSelectedId, setLocalSelectedId] = useState<string>(fallbackId);

  const selectedListId = selectedListStorageKey ? storedSelectedId : localSelectedId;
  const setSelectedListId = selectedListStorageKey ? setStoredSelectedId : setLocalSelectedId;

  useEffect(() => {
    if (!selectedListId && lists.length > 0) {
      setSelectedListId(lists[0].id);
    }
  }, [selectedListId, lists, setSelectedListId]);

  const currentList = lists.find((l) => l.id === selectedListId) || lists[0];
  const words = currentList?.words ?? [];

  const handleWordsChange = useCallback(
    (newWords: string[]) => {
      setLists((prev) =>
        prev.map((l) => (l.id === selectedListId ? { ...l, words: newWords } : l))
      );
    },
    [selectedListId, setLists]
  );

  const handleManageLists = useCallback(() => {
    navigateTo('/config/wordmanager');
  }, []);

  return {
    lists,
    setLists,
    selectedListId,
    setSelectedListId,
    currentList,
    words,
    handleWordsChange,
    handleManageLists,
  };
};
