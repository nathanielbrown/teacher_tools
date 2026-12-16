import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { AnimatePresence } from 'framer-motion';
import { FormattedMessage, useIntl } from 'react-intl';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { useIsMobile, useLocalStorage } from '@hooks';
import { audioEngine } from '@utils';
import { ToolPanel, HelpSteps, ClassHeaderSelect, PaginationBar } from '@shared';
import {
  ActiveStyleKey,
  BACKGROUNDS,
  BADGES,
  BORDERS,
  DEFAULT_CUSTOMIZATION,
  MAX_ACTIVE_BADGES,
  PreviewItem,
  SHOP_CATEGORIES,
  ShopCategory,
  StarChartState,
  StudentCustomization,
  TEXT_STYLES,
  isCustomizationItemOwned,
  normalizeCustomization,
} from './StarChart/shopData';
import { StudentCard } from './StarChart/StudentCard';
import { ShopPanel } from './StarChart/ShopPanel';

const STRONG_FORMAT = {
  strong: (chunks: React.ReactNode) => <strong>{chunks}</strong>,
};

export const StarChart: React.FC = () => {
  const { settings } = useSettings();
  const intl = useIntl();
  const isMobile = useIsMobile(1024);
  const isBelowXl = useIsMobile(1280);
  const isWideDesktop = !isBelowXl;

  const [selectedClassId, setSelectedClassId] = useLocalStorage<string>(
    'star_chart_active_class_id',
    settings.classes[0]?.id || 'blank'
  );
  const [customizations, setCustomizations] = useLocalStorage<StarChartState>(
    'star_chart_customizations',
    {}
  );

  const [selectedStudent, setSelectedStudent] = useState<string | null>(null);
  const [shopTab, setShopTab] = useState<ShopCategory>('badges');
  const [previewItem, setPreviewItem] = useState<PreviewItem | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(12);
  const gridContainerRef = useRef<HTMLDivElement>(null);

  const activeClass = useMemo(
    () => settings.classes.find((c) => c.id === selectedClassId) || null,
    [settings.classes, selectedClassId]
  );

  const studentsList = useMemo(() => {
    const list = activeClass?.students || [];
    return [...list].sort((a, b) => a.localeCompare(b));
  }, [activeClass]);

  const totalPages = Math.ceil(studentsList.length / itemsPerPage) || 1;
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * itemsPerPage;

  const paginatedStudents = useMemo(
    () => studentsList.slice(startIndex, startIndex + itemsPerPage),
    [studentsList, startIndex, itemsPerPage]
  );

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [studentsList.length, totalPages, currentPage]);

  const updateItemsPerPage = useCallback(() => {
    if (!gridContainerRef.current) return;
    const containerHeight = gridContainerRef.current.clientHeight - 20;
    const cardHeight = isMobile ? 118 : 85;
    const columns = isMobile ? 2 : 4;
    const gap = 14;
    const maxRows = Math.max(1, Math.floor((containerHeight + gap) / (cardHeight + gap)));
    setItemsPerPage(maxRows * columns);
  }, [isMobile]);

  useEffect(() => {
    updateItemsPerPage();

    const resizeObserver = new ResizeObserver(updateItemsPerPage);
    if (gridContainerRef.current) {
      resizeObserver.observe(gridContainerRef.current);
    }

    window.addEventListener('resize', updateItemsPerPage);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateItemsPerPage);
    };
  }, [updateItemsPerPage, selectedClassId, studentsList.length]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedClassId]);

  const getCustomization = useCallback(
    (studentName: string): StudentCustomization => {
      const classData = customizations[selectedClassId];
      return normalizeCustomization(classData?.[studentName]);
    },
    [customizations, selectedClassId]
  );

  const updateStudentCustomization = useCallback(
    (studentName: string, updater: (current: StudentCustomization) => StudentCustomization) => {
      setCustomizations((prev) => {
        const classData = prev[selectedClassId] ? { ...prev[selectedClassId] } : {};
        const current = normalizeCustomization(classData[studentName]);
        classData[studentName] = updater(current);
        return { ...prev, [selectedClassId]: classData };
      });
    },
    [selectedClassId, setCustomizations]
  );

  const handleRemoveBadge = useCallback(
    (studentName: string, emoji: string) => {
      updateStudentCustomization(studentName, (current) => ({
        ...current,
        activeBadges: (current.activeBadges || []).filter((e) => e !== emoji),
      }));
      audioEngine.playTick(settings.soundTheme);
    },
    [updateStudentCustomization, settings.soundTheme]
  );

  const handleAdjustStars = useCallback(
    (studentName: string, delta: number) => {
      updateStudentCustomization(studentName, (current) => {
        const baseTotal = current.totalStars ?? current.stars;
        return {
          ...current,
          stars: delta > 0 ? current.stars + delta : Math.max(0, current.stars + delta),
          totalStars: delta > 0 ? baseTotal + delta : Math.max(0, baseTotal + delta),
        };
      });
      audioEngine.playTick(settings.soundTheme);
    },
    [updateStudentCustomization, settings.soundTheme]
  );

  const triggerResetClass = useCallback(() => {
    if (selectedClassId === 'blank' || studentsList.length === 0) return;
    if (
      typeof window.confirm === 'function' &&
      !window.confirm(
        'Are you sure you want to reset all stars and customizations for this class?'
      )
    ) {
      return;
    }
    setCustomizations((prev) => {
      const classData = { ...prev[selectedClassId] };
      studentsList.forEach((student) => {
        classData[student] = { ...DEFAULT_CUSTOMIZATION };
      });
      return { ...prev, [selectedClassId]: classData };
    });
    setSelectedStudent(null);
    setPreviewItem(null);
    audioEngine.playTick(settings.soundTheme);
  }, [selectedClassId, studentsList, setCustomizations, settings.soundTheme]);

  const playRewardSuccessSound = useCallback(() => {
    audioEngine.playTone(523.25, 0.08, 'sine', 0.2);
    setTimeout(() => audioEngine.playTone(659.25, 0.08, 'sine', 0.2), 80);
    setTimeout(() => audioEngine.playTone(783.99, 0.15, 'sine', 0.2), 160);
  }, []);

  const handleClassChange = useCallback(
    (classId: string) => {
      setSelectedClassId(classId);
      setSelectedStudent(null);
      setPreviewItem(null);
    },
    [setSelectedClassId]
  );

  const headerInfo = useMemo(
    () => (
      <div className="space-y-4 font-['Outfit'] text-text">
        <h3 className="text-lg font-black uppercase tracking-tight italic">
          <FormattedMessage id="starchart.info.title" defaultMessage="Tool Information" />
        </h3>
        <p className="text-xs font-semibold leading-relaxed">
          <FormattedMessage
            id="starchart.info.context"
            defaultMessage="The Star Chart is a powerful visual rewards engine designed to gamify good behavior and goal achievement. By earning stars, children practice simple financial literacy and spending decisions in a controlled, supportive environment. The customization element gives students deep ownership and pride over their digital identity inside the classroom."
          />
        </p>
        <h3 className="text-lg font-black uppercase tracking-tight italic">
          <FormattedMessage id="starchart.info.about_title" defaultMessage="About" />
        </h3>
        <p className="text-xs font-semibold leading-relaxed">
          <FormattedMessage
            id="starchart.info.about"
            defaultMessage="By default, every student begins with 0 stars, a plain white card background, standard dark outline borders, and zero emoji badges. All items in the store can be unlocked with stars."
          />
        </p>
      </div>
    ),
    []
  );

  const helpContent = useMemo(
    () => (
      <HelpSteps
        italic
        titleId="starchart.help.title"
        titleDefault="How to use Star Chart:"
        steps={[
          {
            id: 'starchart.help.step1',
            content: (
              <FormattedMessage
                id="starchart.help.step1"
                defaultMessage="<strong>Award Stars:</strong> Click the small plus (+ ⭐) or minus (- ⭐) buttons on any student card to award stars."
                values={STRONG_FORMAT}
              />
            ),
          },
          {
            id: 'starchart.help.step2',
            content: (
              <FormattedMessage
                id="starchart.help.step2"
                defaultMessage="<strong>Select a Student:</strong> Click on a student's name card to select them for shopping. Their card will highlight."
                values={STRONG_FORMAT}
              />
            ),
          },
          {
            id: 'starchart.help.step3',
            content: (
              <FormattedMessage
                id="starchart.help.step3"
                defaultMessage="<strong>Preview Items:</strong> Tap any affordable item in the shop at the bottom. It temporarily applies to the student's card."
                values={STRONG_FORMAT}
              />
            ),
          },
          {
            id: 'starchart.help.step4',
            content: (
              <FormattedMessage
                id="starchart.help.step4"
                defaultMessage="<strong>Confirm Buy:</strong> Tap the same item a second time to purchase it! Stars will be deducted immediately. There are no refunds."
                values={STRONG_FORMAT}
              />
            ),
          },
        ]}
      />
    ),
    []
  );

  const headerActions = useMemo(
    () => (
      <ClassHeaderSelect
        selectedClassId={selectedClassId}
        onChange={handleClassChange}
      />
    ),
    [selectedClassId, handleClassChange]
  );

  useToolHeader({
    info: headerInfo,
    help: helpContent,
    actions: headerActions,
    onReset: triggerResetClass,
  });

  const handleItemClick = useCallback(
    (category: ShopCategory, itemId: string, cost: number) => {
      if (!selectedStudent) return;
      const currentCustom = getCustomization(selectedStudent);
      const isOwned = isCustomizationItemOwned(currentCustom, category, itemId);

      if (isOwned) {
        updateStudentCustomization(selectedStudent, (current) => {
          if (category === 'badges') {
            const badge = BADGES.find((b) => b.id === itemId);
            if (!badge) return current;
            const activeBadges = current.activeBadges || [];
            if (activeBadges.includes(badge.emoji)) {
              return { ...current, activeBadges: activeBadges.filter((e) => e !== badge.emoji) };
            }
            const nextBadges =
              activeBadges.length < MAX_ACTIVE_BADGES
                ? [...activeBadges, badge.emoji]
                : [...activeBadges.slice(1), badge.emoji];
            return { ...current, activeBadges: nextBadges };
          }

          const activeKey = SHOP_CATEGORIES[category].activeKey as ActiveStyleKey;
          return {
            ...current,
            [activeKey]: current[activeKey] === itemId ? 'default' : itemId,
          };
        });

        audioEngine.playTick(settings.soundTheme);
        return;
      }

      if (currentCustom.stars < cost) {
        audioEngine.playTick(settings.soundTheme);
        return;
      }

      if (previewItem && previewItem.category === category && previewItem.id === itemId) {
        updateStudentCustomization(selectedStudent, (current) => {
          const nextStars = Math.max(0, current.stars - cost);

          if (category === 'badges') {
            const badge = BADGES.find((b) => b.id === itemId);
            if (!badge) return { ...current, stars: nextStars };
            const ownedBadges = current.ownedBadges.includes(badge.emoji)
              ? current.ownedBadges
              : [...current.ownedBadges, badge.emoji];
            const activeBadges = current.activeBadges || [];
            let nextActive = activeBadges;
            if (!activeBadges.includes(badge.emoji)) {
              nextActive =
                activeBadges.length < MAX_ACTIVE_BADGES
                  ? [...activeBadges, badge.emoji]
                  : [...activeBadges.slice(1), badge.emoji];
            }
            return { ...current, stars: nextStars, ownedBadges, activeBadges: nextActive };
          }

          const { ownedKey } = SHOP_CATEGORIES[category];
          const activeKey = SHOP_CATEGORIES[category].activeKey as ActiveStyleKey;
          const ownedList = current[ownedKey] ?? ['default'];
          return {
            ...current,
            stars: nextStars,
            [ownedKey]: ownedList.includes(itemId) ? ownedList : [...ownedList, itemId],
            [activeKey]: itemId,
          };
        });

        setPreviewItem(null);
        playRewardSuccessSound();
      } else {
        setPreviewItem({ category, id: itemId });
        audioEngine.playTick(settings.soundTheme);
      }
    },
    [
      selectedStudent,
      getCustomization,
      updateStudentCustomization,
      previewItem,
      playRewardSuccessSound,
      settings.soundTheme,
    ]
  );

  const getRenderStyles = (studentName: string) => {
    const custom = getCustomization(studentName);
    let bgId = custom.backgroundStyle;
    let borderId = custom.borderStyle;
    let textId = custom.textStyle;

    if (selectedStudent === studentName && previewItem) {
      if (previewItem.category === 'backgrounds') bgId = previewItem.id;
      if (previewItem.category === 'borders') borderId = previewItem.id;
      if (previewItem.category === 'text') textId = previewItem.id;
    }

    const bgObj = BACKGROUNDS.find((b) => b.id === bgId) || BACKGROUNDS[0];
    const borderObj = BORDERS.find((b) => b.id === borderId) || BORDERS[0];
    const textObj = TEXT_STYLES.find((t) => t.id === textId) || TEXT_STYLES[0];

    const cardStyles: React.CSSProperties = {
      ...bgObj.style,
      ...borderObj.style,
    };

    const textStyles: React.CSSProperties = {
      ...textObj.style,
    };

    let displayBadges = custom.activeBadges ? [...custom.activeBadges] : [...custom.ownedBadges];
    if (selectedStudent === studentName && previewItem?.category === 'badges') {
      const previewBadge = BADGES.find((b) => b.id === previewItem.id);
      if (previewBadge && !displayBadges.includes(previewBadge.emoji)) {
        displayBadges =
          displayBadges.length < MAX_ACTIVE_BADGES
            ? [...displayBadges, previewBadge.emoji]
            : [...displayBadges.slice(1), previewBadge.emoji];
      }
    }

    return { cardStyles, textStyles, displayBadges };
  };

  const activeCustom = selectedStudent ? getCustomization(selectedStudent) : null;

  return (
    <div className="flex flex-col lg:flex-row h-full w-full italic overflow-hidden transition-all duration-500 ease-in-out gap-6 font-['Outfit'] select-none relative">
      <div className="flex-1 flex flex-col lg:flex-row h-full overflow-hidden gap-4">
        <ToolPanel
          alignTop={true}
          className="flex-1 p-4 flex flex-col relative overflow-hidden h-full order-1 lg:order-2"
          fluid={true}
          baseWidth={isMobile ? 450 : 900}
          baseHeight={800}
        >
          {selectedClassId === 'blank' || studentsList.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
              <div className="w-16 h-16 bg-surface-muted border-4 border-neutral-900 rounded-full flex items-center justify-center text-3xl mb-4">
                ⭐
              </div>
              <h3 className="text-lg font-black text-text uppercase tracking-wider mb-2">
                <FormattedMessage
                  id="starchart.board.empty.title"
                  defaultMessage="Ready to award stars?"
                />
              </h3>
              <p className="text-xs text-neutral-500 font-bold max-w-sm">
                <FormattedMessage
                  id="starchart.board.empty.desc"
                  defaultMessage="Please load a class with student names from the Class selector at the top to start tracking rewards!"
                />
              </p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between h-full overflow-hidden">
              <div ref={gridContainerRef} className="flex-1 w-full overflow-hidden">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 p-2.5">
                  {paginatedStudents.map((student) => {
                    const custom = getCustomization(student);
                    const { cardStyles, textStyles, displayBadges } = getRenderStyles(student);

                    return (
                      <StudentCard
                        key={student}
                        student={student}
                        customization={custom}
                        isSelected={selectedStudent === student}
                        isMobile={isMobile}
                        cardStyles={cardStyles}
                        textStyles={textStyles}
                        displayBadges={displayBadges}
                        onSelect={() => {
                          setSelectedStudent((prev) => (prev === student ? null : student));
                          setPreviewItem(null);
                          audioEngine.playTick(settings.soundTheme);
                        }}
                        onAdjustStars={(delta) => handleAdjustStars(student, delta)}
                        onRemoveBadge={(emoji) => handleRemoveBadge(student, emoji)}
                      />
                    );
                  })}
                </div>
              </div>

              <PaginationBar
                currentPage={safeCurrentPage}
                totalPages={totalPages}
                onPageChange={(page) => {
                  setCurrentPage(page);
                  audioEngine.playTick(settings.soundTheme);
                }}
                label={intl.formatMessage(
                  {
                    id: 'starchart.pagination.page',
                    defaultMessage: 'Page {currentPage} of {totalPages}',
                  },
                  { currentPage: safeCurrentPage, totalPages }
                )}
                className="pt-3 border-t-2 border-border mt-2 select-none"
              />
            </div>
          )}
        </ToolPanel>

        <AnimatePresence>
          {selectedClassId !== 'blank' &&
            studentsList.length > 0 &&
            selectedStudent &&
            activeCustom && (
              <ShopPanel
                selectedStudent={selectedStudent}
                activeCustomization={activeCustom}
                shopTab={shopTab}
                previewItem={previewItem}
                isMobile={isMobile}
                isWideDesktop={isWideDesktop}
                onTabChange={(tab) => {
                  setShopTab(tab);
                  setPreviewItem(null);
                  audioEngine.playTick(settings.soundTheme);
                }}
                onItemClick={handleItemClick}
              />
            )}
        </AnimatePresence>
      </div>
    </div>
  );
};
