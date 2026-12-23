import React from 'react';
import { Check, Lock, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  BadgeItem,
  PreviewItem,
  SHOP_CATEGORIES,
  SHOP_CATEGORY_ORDER,
  ShopCategory,
  StyleItem,
  StudentCustomization,
  isBadgeItem,
  isCustomizationItemActive,
  isCustomizationItemOwned,
} from './shopData';

interface ShopItemCardProps {
  category: ShopCategory;
  item: BadgeItem | StyleItem;
  isOwned: boolean;
  isActive: boolean;
  isAffordable: boolean;
  isPreviewed: boolean;
  onClick: () => void;
}

const getCardVisualConfig = (
  category: ShopCategory,
  item: BadgeItem | StyleItem,
  isOwned: boolean,
  isActive: boolean,
  isAffordable: boolean,
  isPreviewed: boolean
): { className: string; style?: React.CSSProperties } => {
  if (category === 'badges') {
    const stateClass = isActive
      ? 'border-info bg-info-bg'
      : isOwned
        ? 'border-neutral-300 bg-surface hover:border-neutral-900 active:scale-95'
        : isPreviewed
          ? 'border-info bg-info-bg animate-pulse-soft'
          : isAffordable
            ? 'border-success bg-success-bg/40 hover:border-success active:scale-95'
            : 'border-border bg-surface-muted opacity-80';
    return {
      className: `w-[64px] lg:w-full border-[3px] ${stateClass}`,
    };
  }

  const styleItem = item as StyleItem;

  if (category === 'backgrounds') {
    const stateClass = isActive
      ? 'border-info'
      : isOwned
        ? 'border-neutral-300 bg-surface hover:border-neutral-900 active:scale-95'
        : isPreviewed
          ? 'border-info animate-pulse-soft'
          : isAffordable
            ? 'border-success hover:border-success active:scale-95'
            : 'border-border opacity-80';
    return {
      className: `w-[70px] lg:w-full border-[3px] ${stateClass}`,
      style: {
        ...styleItem.style,
        color: styleItem.style.color || 'var(--color-text)',
        borderColor:
          isActive || isPreviewed
            ? 'var(--color-info-text)'
            : isOwned
              ? 'var(--color-neutral-300)'
              : 'var(--color-neutral-200)',
      },
    };
  }

  if (category === 'borders') {
    const stateClass =
      isActive || isPreviewed
        ? 'border-[4px]'
        : isOwned
          ? 'border-[3px] border-neutral-300 hover:border-neutral-900 active:scale-95'
          : isAffordable
            ? 'border-[3px] border-border hover:border-success active:scale-95'
            : 'opacity-80 border-[3px] border-border';
    return {
      className: `w-[70px] lg:w-full bg-surface ${stateClass}`,
      style: {
        ...styleItem.style,
        borderStyle: styleItem.style.borderStyle,
        borderColor:
          isActive || isPreviewed
            ? 'var(--color-info-text)'
            : isOwned
              ? 'var(--color-neutral-300)'
              : styleItem.style.borderColor,
      },
    };
  }

  // Text style items
  const stateClass = isActive
    ? 'border-info'
    : isOwned
      ? 'border-neutral-300 hover:border-neutral-900 active:scale-95'
      : isPreviewed
        ? 'border-info animate-pulse-soft'
        : isAffordable
          ? 'border-success hover:border-success active:scale-95'
          : 'border-border opacity-80';
  return {
    className: `w-[70px] lg:w-full border-[3px] bg-surface ${stateClass}`,
    style: {
      borderColor:
        isActive || isPreviewed
          ? 'var(--color-info-text)'
          : isOwned
            ? 'var(--color-neutral-300)'
            : 'var(--color-neutral-200)',
    },
  };
};

const ShopItemCard: React.FC<ShopItemCardProps> = ({
  category,
  item,
  isOwned,
  isActive,
  isAffordable,
  isPreviewed,
  onClick,
}) => {
  const { className: visualClass, style } = getCardVisualConfig(
    category,
    item,
    isOwned,
    isActive,
    isAffordable,
    isPreviewed
  );

  const statusTextSize = 'text-[10px]';

  return (
    <button
      onClick={onClick}
      className={`h-[64px] lg:h-[70px] shrink-0 rounded-[var(--radius-inner)] flex flex-col items-center justify-center p-1 transition-all select-none relative ${visualClass}`}
      style={style}
    >
      {isBadgeItem(item) ? (
        <span className="text-xl mb-0.5">{item.emoji}</span>
      ) : category === 'text' ? (
        <span
          className="text-[10px] font-black mb-0.5 truncate max-w-full"
          style={item.style}
        >
          {item.name}
        </span>
      ) : (
        <span
          className={`text-[10px] font-black uppercase tracking-wider mb-0.5 truncate max-w-full ${
            category === 'borders' ? 'text-text' : ''
          }`}
        >
          {item.name}
        </span>
      )}

      {isActive ? (
        <span
          className={`${statusTextSize} font-black text-info uppercase tracking-wider flex items-center gap-0.5`}
        >
          <Check size={6} strokeWidth={4} />{' '}
          <FormattedMessage id="starchart.shop.item.active" defaultMessage="Active" />
        </span>
      ) : isOwned ? (
        <span className={`${statusTextSize} font-black text-neutral-500 uppercase tracking-wider`}>
          <FormattedMessage id="starchart.shop.item.equip" defaultMessage="Equip" />
        </span>
      ) : isPreviewed ? (
        <span
          className={`${statusTextSize} font-black text-info uppercase tracking-widest ${
            category === 'badges' ? 'animate-pulse' : ''
          }`}
        >
          <FormattedMessage id="starchart.shop.item.buy" defaultMessage="Buy!" />
        </span>
      ) : (
        <span
          className={`${statusTextSize} font-black uppercase tracking-widest flex items-center gap-0.5 ${
            isAffordable ? 'text-success' : 'text-text'
          }`}
        >
          ⭐ {item.cost}
        </span>
      )}

      {!isOwned && !isAffordable && (
        <span className="absolute top-1 right-1 text-[8px] text-neutral-400">
          <Lock size={6} />
        </span>
      )}
    </button>
  );
};

interface ShopPanelProps {
  selectedStudent: string;
  activeCustomization: StudentCustomization;
  shopTab: ShopCategory;
  previewItem: PreviewItem | null;
  isMobile: boolean;
  isWideDesktop: boolean;
  onTabChange: (tab: ShopCategory) => void;
  onItemClick: (category: ShopCategory, itemId: string, cost: number) => void;
  onClose?: () => void;
}

/**
 * Interactive reward shop drawer allowing students to preview, buy, and equip styles and badges.
 */
export const ShopPanel: React.FC<ShopPanelProps> = ({
  selectedStudent,
  activeCustomization,
  shopTab,
  previewItem,
  isMobile,
  isWideDesktop,
  onTabChange,
  onItemClick,
  onClose,
}) => {
  const intl = useIntl();
  const activeDescriptor = SHOP_CATEGORIES[shopTab];
  const desktopWidth = isWideDesktop ? 350 : 320;

  return (
    <motion.div
      initial={isMobile ? { y: 40, opacity: 0 } : { width: 0, opacity: 0 }}
      animate={isMobile ? { y: 0, opacity: 1 } : { width: desktopWidth, opacity: 1 }}
      exit={isMobile ? { y: 40, opacity: 0 } : { width: 0, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      className="fixed inset-x-3 bottom-3 z-[90] max-h-[65vh] lg:static lg:inset-auto lg:z-auto lg:max-h-none bg-surface lg:bg-background border-[3px] border-border rounded-[var(--radius-main)] p-4 flex flex-col gap-4 shrink-0 order-2 lg:order-1 lg:h-full overflow-hidden justify-start"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 lg:mb-1">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 shrink-0 rounded-[var(--radius-inner)] bg-accent border-[3px] border-border flex items-center justify-center text-xl">
              🛒
            </span>
            <div className="font-['Outfit'] leading-tight min-w-0">
              <p className="text-[10px] font-black uppercase tracking-wider text-neutral-400">
                <FormattedMessage id="starchart.shop.shopping_for" defaultMessage="Shopping For" />
              </p>
              <p className="text-xs font-black text-info uppercase tracking-widest mt-0.5 truncate">
                {selectedStudent}{' '}
                <span className="text-text font-bold ml-1">
                  ({activeCustomization.stars} ⭐{' '}
                  <FormattedMessage id="starchart.shop.available" defaultMessage="Available" />)
                </span>
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-surface-muted border-2 border-border text-text/60 hover:text-caution active:scale-90 shrink-0"
            >
              <X size={18} strokeWidth={3} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap lg:grid lg:grid-cols-2 gap-1.5 bg-neutral-200/50 p-1.5 rounded-[var(--radius-card)] border-[3px] border-border self-start sm:self-auto w-full">
          {SHOP_CATEGORY_ORDER.map((tab) => {
            const descriptor = SHOP_CATEGORIES[tab];
            const isTabActive = shopTab === tab;
            return (
              <button
                key={tab}
                onClick={() => onTabChange(tab)}
                className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-[var(--radius-inner)] transition-all ${
                  isTabActive
                    ? 'bg-neutral-900 text-white'
                    : 'text-text/80 hover:text-neutral-900 hover:bg-neutral-300/50'
                }`}
              >
                {intl.formatMessage({
                  id: descriptor.labelId,
                  defaultMessage: descriptor.defaultLabel,
                })}
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-[148px] lg:h-auto lg:flex-1 overflow-x-auto lg:overflow-y-auto overflow-y-hidden lg:overflow-x-hidden p-1 custom-scrollbar">
        <div className="grid grid-rows-2 lg:grid-rows-none grid-flow-col lg:grid-flow-row lg:grid-cols-3 gap-2.5 h-full lg:h-auto">
          {activeDescriptor.items.map((item) => {
            const isOwned = isCustomizationItemOwned(activeCustomization, shopTab, item.id);
            const isActive = isCustomizationItemActive(activeCustomization, shopTab, item.id);
            const isAffordable = activeCustomization.stars >= item.cost;
            const isPreviewed = previewItem?.category === shopTab && previewItem?.id === item.id;

            return (
              <ShopItemCard
                key={item.id}
                category={shopTab}
                item={item}
                isOwned={isOwned}
                isActive={isActive}
                isAffordable={isAffordable}
                isPreviewed={isPreviewed}
                onClick={() => onItemClick(shopTab, item.id, item.cost)}
              />
            );
          })}
        </div>
      </div>
    </motion.div>
  );
};
